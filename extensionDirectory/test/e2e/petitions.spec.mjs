import { expect } from 'chai';
import { clearCase, loadCaseFile, openPage, saveCase, saveCaseFile, savedCase, setup, teardown } from '../../test-utils.mjs';
import { filingLabel, filingTitle, findType, petitionTypes } from '../../filing-types.mjs';

const allCodes = petitionTypes.flatMap(({ code }) => [code, 'Stip' + code]);

let nextId = 1;
const count = (extra) => {
  const id = `count-${nextId++}`;
  return {
    uid: id, guid: id, county: 'Windsor', docketNum: '101-1-20', docketSheetNum: '101-1-20 Wrcr',
    description: 'RETAIL THEFT', titleNum: '13', sectionNum: '2575', offenseClass: 'mis', filingType: 'SCAdult',
    allegedOffenseDate: '2019-02-19', arrestCitationDate: '2019-02-22', dispositionDate: '2020-08-27',
    offenseDisposition: 'Plea: Guilty', isDismissed: false, ...extra,
  };
};

const text = (page, selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
// Filing ids start with a capital letter but can hold spaces ("Grand Isle"), so don't use "#id"
const petition = (code, docket = '101-1-20', county = 'Windsor') => `[id="${code}-${county}-${docket}"]`;
const petitionIds = (page) =>
  page.$$eval('.all-filings article', (articles) => articles.map((a) => a.id).filter((id) => !id.startsWith('NoA-')));

/** What someone would read on the printed page: everything that isn't hidden in print. */
async function printed(page, selector) {
  await page.emulateMediaType('print');
  const result = await text(page, selector);
  await page.emulateMediaType('screen');
  return result;
}
const title = (page, selector) => page.$eval(`${selector} .filing-title`, (el) => el.textContent);
const saved = async (page, check) => {
  for (let i = 0; i < 40; i++) {
    if (check(await savedCase(page))) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('This was not saved: ' + check);
};

describe('petitions', () => {
  let page;
  before(setup);
  after(teardown);
  afterEach(async () => {
    const errors = page?.errors;
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
    page = undefined;
    expect(errors || []).to.deep.equal([]);
  });

  async function petitionsFor(saved) {
    await saveCase(saved);
    page = await openPage('filings.html');
    return page;
  }

  it('prints every kind with its own title and statute, and lists it on the checkout sheet', async () => {
    const counts = allCodes.map((code, i) =>
      count({ filingType: code, docketNum: `${200 + i}-1-20`, description: `CHARGE ${code}` }));
    await petitionsFor({ counts });
    const checkout = await printed(page, '#client-checkout');
    for (const [i, code] of allCodes.entries()) {
      const shown = await printed(page, petition(code, `${200 + i}-1-20`));
      expect(await title(page, petition(code, `${200 + i}-1-20`))).to.equal(filingTitle(code));
      expect(shown.replace(/\u00a0/g, ' '), code).to.contain(`pursuant to ${findType(code).cite}.`);
      expect(shown, code).to.contain(`CHARGE ${code}`);
      // A plain space would let a line end between "§" and its number
      const typed = await page.$eval(`${petition(code, `${200 + i}-1-20`)} .filing-document`, (el) => el.textContent);
      expect(typed, code).to.not.match(/§ \d/);
      expect(checkout, code).to.contain(findType(code).checkout);
      expect(checkout, code).to.contain(`CHARGE ${code}`);
    }
    const menu = await text(page, '#filing-nav');
    for (const code of allCodes) expect(menu).to.contain(filingLabel(code));
  });

  it('gives each docket its own petition, and puts its offenses of the same kind together', async () => {
    await petitionsFor({
      counts: [
        count({ description: 'FIRST' }),
        count({ description: 'SECOND' }),
        count({ description: 'DROPPED', filingType: 'SNC', isDismissed: true, offenseDisposition: 'Dismissed by State' }),
        count({ description: 'RELATED CASE', docketNum: '102-1-20' }),
        count({ description: 'OTHER COUNTY', county: 'Grand Isle' }),
        count({ description: 'NOT FILED', docketNum: '103-1-20', filingType: 'X' }),
      ],
    });
    expect(await petitionIds(page)).to.have.members([
      'SCAdult-Windsor-101-1-20', 'SNC-Windsor-101-1-20', 'SCAdult-Windsor-102-1-20', 'SCAdult-Grand Isle-101-1-20',
    ]);
    const first = await printed(page, petition('SCAdult'));
    expect(first).to.contain('1. FIRST').and.contain('2. SECOND');
    const charges = await printed(page, `${petition('SCAdult')} .form-table`);
    expect(charges).to.not.contain('DROPPED').and.not.contain('RELATED CASE');
    expect(await printed(page, '#client-checkout')).to.contain('NO ACTION TAKEN: NOT FILED');
  });

  it('writes case numbers the way the court does, old style and new', async () => {
    await petitionsFor({
      counts: [
        count({ docketCounty: 'Wrcr' }),
        count({ docketNum: '99-4-08', docketSheetNum: '99-4-08 Wrcs', docketCounty: 'Wrcs' }),
        count({ docketNum: '21-CR-01234', docketSheetNum: '21-CR-01234 Wrcr', filingType: 'SNC', isDismissed: true }),
      ],
    });
    const caseNumbers = await page.$$eval('.docket-number__number', (els) => els.map((el) => el.textContent.trim()));
    expect([...new Set(caseNumbers)]).to.have.members(['101-1-20 Wrcr', '99-4-08 Wrcs', '21-CR-01234']);
    expect(await printed(page, '#client-checkout')).to.contain('101-1-20 Wrcr').and.contain('21-CR-01234').and.not.contain('21-CR-01234 Wrcr');
  });

  it('lists later charges unless that petition has them turned off, and remembers', async () => {
    await petitionsFor({
      counts: [count(), count({ description: 'LATER CHARGE', docketNum: '900-9-22', allegedOffenseDate: '2022-09-01', arrestCitationDate: '2022-09-02', dispositionDate: '2023-01-01' })],
    });
    const [older, newer] = [petition('SCAdult'), petition('SCAdult', '900-9-22')];
    const heading = 'New charges or convictions since';
    expect(await printed(page, older)).to.contain(heading).and.contain('LATER CHARGE 09/01/2022');
    expect(await printed(page, newer)).to.contain(heading);

    await page.click(`${older} .court-form__option input`);
    expect(await printed(page, older)).to.not.contain(heading).and.not.contain('LATER CHARGE');
    expect(await printed(page, older)).to.not.contain('Show later charges');
    expect(await printed(page, newer)).to.contain(heading);

    await saved(page, ({ responses }) => responses['SCAdult-Windsor-101-1-20-hideLater'] === true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector(older);
    expect(await printed(page, older)).to.not.contain(heading);
    expect(await printed(page, newer)).to.contain(heading);
  });

  it('prints and keeps what is typed on a petition', async () => {
    await petitionsFor({ counts: [count()] });
    const box = petition('SCAdult');
    await page.click(`${box} .count-item__textarea`, { clickCount: 3 });
    await page.keyboard.type('PETIT LARCENY');
    await page.type(`${box} li > .write-in textarea`, 'Steady work since 2020.');
    const shown = await printed(page, box);
    expect(shown).to.contain('PETIT LARCENY').and.contain('Steady work since 2020.');
    expect(shown).to.not.contain('RETAIL THEFT');

    await saved(page, ({ counts, responses }) =>
      counts.counts[0].description === 'PETIT LARCENY' && responses['SCAdult-Windsor-101-1-20'] === 'Steady work since 2020.');
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector(box);
    expect(await printed(page, box)).to.contain('PETIT LARCENY').and.contain('Steady work since 2020.');
  });

  it('saves a case to a file and brings all of it back', async () => {
    await petitionsFor({ counts: [count({ sentenceCompletedDate: '2021-03-15' }), count({ docketNum: '900-9-22', allegedOffenseDate: '2022-09-01', filingType: 'StipSCAdult' })] });
    const box = petition('SCAdult');
    await page.type(`${box} li > .write-in textarea`, 'Steady work since 2020 – “no new charges” (§ 7602).');
    await page.click(`${box} .court-form__option input`);
    await saved(page, ({ responses }) => responses['SCAdult-Windsor-101-1-20-hideLater'] === true);
    const before = await savedCase(page);
    const file = await saveCaseFile(page);
    expect(file.filename).to.match(/^\d{4}-\d\d-\d\d-AS\.html$/);
    expect(file.html).to.not.contain('Samplewood');
    await page.close();

    const popup = await openPage('popup.html');
    await clearCase(popup);
    await loadCaseFile(file);
    expect(await savedCase(popup)).to.deep.equal(before);
    page = await openPage('filings.html');
    expect(await petitionIds(page)).to.have.members(['SCAdult-Windsor-101-1-20', 'StipSCAdult-Windsor-900-9-22']);
    expect(await printed(page, box)).to.contain('no new charges” (§ 7602)').and.contain('03/15/2021').and.not.contain('New charges or convictions since');
  });

  it('warns about prior law on screen, and never in print', async () => {
    await petitionsFor({ counts: [count(), count({ docketNum: '102-1-20', filingType: 'ExC' })] });
    expect(await text(page, `${petition('SCAdult')} .filing-notes`)).to.contain('may also be eligible for expungement under the prior law');
    expect(await text(page, `${petition('ExC', '102-1-20')} .filing-notes`)).to.contain('The court may decide that law no longer applies');
    await page.emulateMediaType('print');
    const visible = await page.$$eval('.filing-notes', (notes) => notes.filter((note) => note.getClientRects().length > 0).length);
    await page.emulateMediaType('screen');
    expect(visible).to.equal(0);
    expect(await printed(page, '#filing-app')).to.not.contain('Check before filing').and.not.contain('unsettled');
  });

  it('turns old Seal DUI and Seal Neg Op choices into Seal Conviction', async () => {
    await petitionsFor({
      counts: [
        count({ filingType: 'SDui', titleNum: '23', sectionNum: '1201', description: 'DUI #1' }),
        count({ filingType: 'StipNegOp', titleNum: '23', sectionNum: '1091', description: 'NEGLIGENT OPERATION', docketNum: '102-1-20' }),
      ],
      responses: { 'SDui-Windsor-101-1-20': 'Typed before the update.' },
    });
    expect(await petitionIds(page)).to.have.members(['SCAdult-Windsor-101-1-20', 'StipSCAdult-Windsor-102-1-20']);
    expect(await printed(page, petition('SCAdult'))).to.contain('DUI #1').and.contain('Typed before the update.');
  });

  it('words the petition for someone filing alone', async () => {
    await petitionsFor({ counts: [count()] });
    const shown = await printed(page, petition('SCAdult'));
    expect(shown).to.contain('I was convicted').and.contain('Signature of Defendant').and.contain('Documents from Other Parties');
    expect(shown).to.not.contain('through counsel');
  });

  it('words the petition for a lawyer who is appearing', async () => {
    await petitionsFor({
      counts: [count()],
      settings: { role: 'AttyAppear', attorney: 'Ada Counsel', attorneyAddress: '1 Main St\nBarre, VT', attorneyPhone: '802-555-0100' },
    });
    const shown = await printed(page, petition('SCAdult'));
    expect(shown).to.contain('through counsel Ada Counsel').and.contain('Defendant was convicted').and.contain('Signature of Attorney for Defendant');
    expect(shown).to.not.contain('I was convicted').and.not.contain('Documents from Other Parties');
  });

  it('adds the fee waiver and sworn statement for one docket when asked', async () => {
    await petitionsFor({ counts: [count(), count({ docketNum: '102-1-20' })] });
    await page.click(`${petition('NoA')} .fee-check-box input[type=checkbox]`);
    await page.waitForSelector(petition('feeWaiver'));
    expect(await title(page, petition('feeWaiver'))).to.equal('Motion to Waive Legal Financial Obligations');
    expect(await page.$(petition('feeWaiverAffidavit'))).to.not.equal(null);
    expect(await page.$(petition('feeWaiver', '102-1-20'))).to.equal(null);

    const motion = () => printed(page, petition('feeWaiver'));
    expect(await motion()).to.contain('moves the Court to waive the legal financial obligations associated with');
    const [fine, surcharge] = await page.$$(`${petition('NoA')} .fee-row input`);
    await fine.type('250');
    expect(await motion()).to.contain('moves the Court to suspend the fines associated with').and.contain('fined Petitioner $250.00');
    await surcharge.type('47');
    expect(await motion()).to.contain('moves the Court to waive surcharges and suspend the fines associated with');
  });

  it('uses the declaration that replaces a notary, and adds notary blocks only when asked', async () => {
    const statement = (docket, county) => printed(page, petition('feeWaiverAffidavit', docket, county));
    // 4 V.S.A. § 27b(a), word for word. A notary isn't needed only if these are the words.
    const declaration =
      'I declare that the above statement is true and accurate to the best of my knowledge and belief. I understand that if the above statement is false, I will be subject to the penalty of perjury or to other sanctions in the discretion of the court.';
    const [windsor, orange] = [['101-1-20', 'Windsor'], ['102-1-20', 'Orange']];
    const box = '::-p-xpath(//*[@id="filing-nav"]//label[contains(., "Notarize fee affidavits")]/input)';

    await petitionsFor({ counts: [count(), count({ county: 'Orange', docketNum: '102-1-20' })] });
    expect(await page.$(box)).to.equal(null); // nothing to notarize yet
    for (const place of [windsor, orange]) {
      await page.click(`${petition('NoA', ...place)} .fee-check-box input[type=checkbox]`);
      await page.waitForSelector(petition('feeWaiverAffidavit', ...place));
      expect(await statement(...place)).to.contain(declaration).and.not.contain('Notary Public');
    }

    await (await page.waitForSelector(box)).click();
    for (const place of [windsor, orange]) expect(await statement(...place)).to.contain(declaration).and.contain('Notary Public');
    await saved(page, ({ responses }) => responses.notarizeFees === true);
  });

  it("keeps a client's answer about e-mail with their case", async () => {
    const box = '::-p-xpath(//*[@id="filing-nav"]//label[contains(., "E-mail consent")]/input)';
    const answer = async () => ({
      notice: (await printed(page, petition('NoA'))).includes('acceptance of all electronic filings'),
      petition: (await printed(page, petition('SCAdult'))).match(/X ?(YES|NO)/)[1],
    });
    await petitionsFor({ counts: [count()] });
    expect(await answer()).to.deep.equal({ notice: true, petition: 'YES' });
    await (await page.waitForSelector(box)).click();
    expect(await answer()).to.deep.equal({ notice: false, petition: 'NO' });
    await saved(page, ({ responses }) => responses.emailConsent === false);

    // the boxes on the petition are the same question
    await page.click(`${petition('SCAdult')} .court-form__yes-no .check-box`);
    expect(await answer()).to.deep.equal({ notice: true, petition: 'YES' });
    await page.click(`${petition('SCAdult')} .court-form__yes-no .check-box:last-child`);
    expect(await answer()).to.deep.equal({ notice: false, petition: 'NO' });
    await saved(page, ({ responses }) => responses.emailConsent === false);
    const file = await saveCaseFile(page);

    // the next client hasn't answered yet
    await page.close();
    await petitionsFor({ counts: [count()] });
    expect(await answer()).to.deep.equal({ notice: true, petition: 'YES' });

    // and the first one's answer comes back with their case
    await page.close();
    await openPage('popup.html');
    await loadCaseFile(file);
    page = await openPage('filings.html');
    expect(await answer()).to.deep.equal({ notice: false, petition: 'NO' });

    // a lawyer who has appeared gets the papers, so nobody is asked
    await page.close();
    await petitionsFor({ counts: [count()], settings: { role: 'AttyAppear' } });
    expect(await page.$(box)).to.equal(null);
  });

  it("says who represents the client, and the court's phone number, with or without the online file", async () => {
    const open = async (role, wording, online) => {
      await saveCase({ counts: [count({ filingType: 'StipSCAdult' })], settings: { role } });
      page = await openPage('filings.html', { online });
      await page.waitForFunction((wording) => document.querySelector('#clinic-checkout').textContent.includes(wording), { polling: 50 }, wording);
    };
    for (const [role, wording] of [
      ['AttyConsult', 'they will NOT enter an appearance'], ['AttyAppear', 'will enter an appearance in your action'],
      ['AdminAssist', 'The person(s) assisting are not attorneys'], ['StateAtty', 'We won’t be able to provide legal advice on other issues'],
    ]) {
      await open(role, wording);
      expect(await printed(page, '#clinic-checkout')).to.contain('1 petition for Windsor County (Court phone number: 802-295-8865)');
      expect(await printed(page, '#client-checkout')).to.contain('This symbol indicates that we prepared a \'stipulated\' petition');
    }
    await open('AttyConsult', 'NEW WORDING', {
      roleText: { attyConsult: 'NEW WORDING' }, countyContacts: { Windsor: 'NEW NUMBER' }, stipDefinition: 'NEW MEANING',
    });
    expect(await printed(page, '#clinic-checkout')).to.contain('Windsor County (NEW NUMBER)').and.not.contain('they will NOT enter');
    expect(await printed(page, '#client-checkout')).to.contain('NEW MEANING');

    // a mistake in the online file can't leave a hole in the letter
    await open('AttyConsult', 'NEW WORDING', { roleText: { attyConsult: 'NEW WORDING' } });
    expect(await printed(page, '#clinic-checkout')).to.contain('Windsor County (Court phone number: 802-295-8865)');
    expect(await printed(page, '#client-checkout')).to.contain('This symbol indicates');
  });

  it('leaves out a logo that can’t be loaded, and says so on screen only', async () => {
    const problem = 'Your logo couldn’t be loaded';
    for (const [logoUrl, loads] of [['images/logo-48.svg', true], ['images/no-such-logo.png', false]]) {
      await petitionsFor({ counts: [count()], settings: { logoUrl } });
      await page.waitForFunction(() => document.querySelector('.custom-logo').complete, { polling: 50 });
      expect(await page.$eval('.custom-logo', (logo) => logo.checkVisibility()), logoUrl).to.equal(loads);
      expect((await text(page, '#clinic-checkout')).includes(problem), 'on screen').to.equal(!loads);
      expect(await printed(page, '#clinic-checkout')).to.not.contain(problem);
      await page.close();
    }
  });

  it('goes to the document that each link in the left menu names, and marks the one in view', async () => {
    await petitionsFor({ counts: [count(), count({ county: 'Grand Isle', docketNum: '102-1-20' })] });
    const leadsTo = (link) => page.waitForFunction((link) => {
      const document_ = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      const { top } = document_.getBoundingClientRect();
      const marked = document.querySelector('#filing-nav .active > a');
      return document_.querySelector('.filing-document') && top > 60 && top < 350 && link.closest('li').contains(marked);
    }, { polling: 50, timeout: 3000 }, link);

    const links = await page.$$('#filing-nav a');
    await leadsTo(links[0]); // it opens at the letter
    for (const link of links.reverse()) {
      await link.click();
      await leadsTo(link).catch(async () => {
        throw new Error(`"${await link.evaluate((el) => el.textContent)}" in the left menu doesn't go to its document`);
      });
    }
  });

  it('has a latest date, today, on every date box', async () => {
    await saveCase({ counts: [count()] });
    const today = new Date().toLocaleDateString('en-CA'); // 2026-12-28
    for (const name of ['popup.html', 'manage-counts.html', 'filings.html']) {
      page = await openPage(name);
      const latest = await page.$$eval('input[type=date]', (boxes) => boxes.map((box) => box.max));
      expect(new Set(latest), name).to.deep.equal(new Set([today]));
    }
  });

  it("counts only the petitions in the client's letter", async () => {
    await petitionsFor({ counts: [count()] });
    await page.click(`${petition('NoA')} .fee-check-box input[type=checkbox]`);
    await page.waitForSelector(petition('feeWaiver'));
    expect(await text(page, '#extra-documents')).to.contain('1 petition for Windsor County').and.contain('One fee waiver');
  });

  it('carries a date typed on the edit page to an open petition', async () => {
    await petitionsFor({ counts: [count()] });
    expect(await text(page, `${petition('SCAdult')} .filing-notes`)).to.contain('Add the date the sentence was completed');
    const edit = await openPage('manage-counts.html');
    const field = '::-p-xpath(//label[contains(., "Sentence Completed")]/input)';
    await (await edit.waitForSelector(field)).type('03152021');
    await saved(edit, ({ counts }) => counts.counts[0].sentenceCompletedDate === '2021-03-15');
    expect(edit.errors).to.deep.equal([]);

    // the petition is in the background now, as it would be in another tab
    await page.waitForFunction((selector) => document.querySelector(selector).textContent.includes('03/15/2021'), { polling: 50, timeout: 5000 }, petition('SCAdult'));
    expect(await printed(page, petition('SCAdult'))).to.match(/X ?Yes – Date of Completion: ?03\/15\/2021/);
  });

  it('shows the age at completion beside that date in the popup, once it is filled in', async () => {
    await saveCase({ person: { defDOB: '1990-06-10' }, counts: [count()] });
    page = await openPage('popup.html');
    const date = await page.waitForSelector('.sentence-completed input');
    const shown = () => page.$eval('.sentence-completed span', (el) => el.textContent);
    await date.focus();
    await page.keyboard.type('0609202'); // three digits into the year
    expect(await shown()).to.equal('');
    await page.keyboard.type('1');
    await saved(page, ({ counts }) => counts.counts[0].sentenceCompletedDate === '2021-06-09');
    expect(await shown()).to.equal('(30 yo)'); // the day before turning 31
  });

  it('prints that a conviction came from a plea under the prior law only when that is checked', async () => {
    await petitionsFor({ counts: [count({ filingType: 'ExC' })] });
    const plea = 'The conviction came from a plea entered while the prior law was in effect.';
    expect(await text(page, petition('ExC'))).to.contain(plea);
    expect(await printed(page, petition('ExC'))).to.not.contain(plea);
    const box = await page.waitForSelector(`::-p-xpath(//*[@id="ExC-Windsor-101-1-20"]//*[@role="checkbox"][contains(., "came from a plea")])`);
    await box.click();
    expect(await printed(page, petition('ExC'))).to.contain(plea);
  });

  it('hides prior-law choices until the setting is on, then shows them in an open popup', async () => {
    await saveCase({ counts: [count()] });
    const popup = await openPage('popup.html');
    const choices = () => popup.$eval('select.petitionSelect', (menu) => [...menu.options].map((option) => option.value));
    await popup.waitForSelector('select.petitionSelect');
    expect(await choices()).to.include('ExNCrim').and.not.include('ExC').and.not.include('StipExNC');

    page = await openPage('filings.html');
    await page.click('[data-target="#exampleModal"]');
    const setting = await page.waitForSelector('.prior-law-option input', { visible: true });
    await new Promise((resolve) => setTimeout(resolve, 400)); // the window slides in
    await setting.click();
    await popup.waitForFunction(() => document.querySelector('select.petitionSelect option[value=ExC]'), { polling: 50, timeout: 5000 });
    expect(await choices()).to.include.members(['ExC', 'ExNC', 'StipExC', 'StipExNC']);
    expect(popup.errors).to.deep.equal([]);
  });
});
