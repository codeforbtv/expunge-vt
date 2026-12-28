import { expect } from 'chai';
import { addDocket, clearCase, loadCaseFile, openPage, saveCase, saveCaseFile, savedCase, setup, teardown } from '../../test-utils.mjs';
import { docketPage } from '../../practice/docket-page.mjs';

/*
 * Dockets, case files and the online message come from outside the extension. If one has HTML in it,
 * every page must show it as the text it is, and none of it may run.
 */
const html = (word) => `${word}<b class="smuggled">BOLD</b><img class="smuggled" src="x" onerror="window.ran = true">`;
const escaped = (text) => text.replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Everything on the page that could be read: its text and what is typed in its boxes. */
const readable = (page) => page.evaluate(() =>
  [document.body.textContent, ...[...document.querySelectorAll('input, textarea')].map(({ value }) => value)].join('\n'));

async function expectPlainText(page, words) {
  expect(await page.evaluate(() => ({ smuggled: document.querySelectorAll('.smuggled').length, ran: window.ran })), page.url())
    .to.deep.equal({ smuggled: 0 });
  const shown = await readable(page);
  words.forEach((word) => expect(shown, page.url()).to.contain(html(word)));
  expect(page.errors).to.deep.equal([]);
}

describe('text from outside', () => {
  before(setup);
  after(teardown);
  afterEach(async () => {
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
  });

  const everywhere = {
    person: { defName: html('NAME'), defAddress: `${html('STREET')}\nSampletown, VT`, defEmail: html('EMAIL') },
    counts: [{
      uid: html('ID'), guid: 'a', county: 'Windsor', docketNum: '101-1-20', docketSheetNum: html('SHEET'), docketCounty: 'Wrcr',
      description: html('CHARGE'), titleNum: html('TITLE'), sectionNum: html('SECTION'), offenseClass: 'mis', filingType: 'SCAdult',
      allegedOffenseDate: '2019-02-19', arrestCitationDate: '2019-02-22', dispositionDate: '2020-08-27',
      offenseDisposition: html('OUTCOME'), isDismissed: false, url: 'javascript:window.ran = true',
    }],
    responses: { phone: html('PHONE'), 'SCAdult-Windsor-101-1-20': html('REASON'), 'NoA-Windsor-101-1-20-feeForm': true },
    settings: { attorney: html('ATTORNEY'), attorneyAddress: html('OFFICE'), attorneyPhone: html('LINE'), customNote: html('NOTE'), forVla: false, footer1: html('FOOTER') },
  };

  it('stays text on every page, whatever a case holds', async () => {
    await saveCase(everywhere);
    await expectPlainText(await openPage('popup.html'), ['NAME', 'STREET', 'EMAIL', 'CHARGE', 'OUTCOME']);
    await expectPlainText(await openPage('manage-counts.html'), ['NAME', 'STREET', 'CHARGE', 'SHEET', 'OUTCOME']);
    // the client signs the petition in the first role, and the attorney does in the second
    for (const [role, signer] of [['AttyConsult', 'EMAIL'], ['AttyAppear', 'LINE']]) {
      await saveCase({ ...everywhere, settings: { ...everywhere.settings, role } });
      const words = ['NAME', 'STREET', 'CHARGE', 'OUTCOME', 'PHONE', 'REASON', 'ATTORNEY', 'OFFICE', 'NOTE', 'FOOTER', signer];
      await expectPlainText(await openPage('filings.html'), words);
    }
  });

  it('stays text on the way from a docket to the petitions', async () => {
    await saveCase({ counts: [] });
    const popup = await openPage('popup.html');
    await clearCase(popup);
    const live = '<script>window.ran = true</script><img src="x" onerror="window.ran = true">';
    await addDocket(docketPage({
      caseNumber: '9101-1-20 Wrcr', county: 'Windsor', name: `Sample, ${escaped(html('NAME'))}`, dob: '04/29/1990',
      counts: [{ description: escaped(html('CHARGE')) + live, statute: '13 VSA 2575', degree: 'MIS', offenseDate: '02/19/2019', filedDate: '02/22/2019' }],
      dispositions: [{ date: '08/27/2020', counts: { 1: escaped(html('OUTCOME')) } }],
    }));
    await expectPlainText(popup, ['NAME', 'CHARGE', 'OUTCOME']);
    await expectPlainText(await openPage('filings.html'), ['NAME', 'CHARGE']);
  });

  it('comes back from a case file unchanged, without a link that could run something', async () => {
    await saveCase(everywhere);
    const before = await savedCase(await openPage('disclaimer.html'));
    const file = await saveCaseFile(await openPage('filings.html'));
    expect(file.html).to.not.contain('smuggled');
    expect(file.html.match(/(src|href)="https?:[^"]*/g), 'only links to the store').to.deep.equal(['href="https://chromewebstore.google.com/detail/expungevt/bndjmgbfmpnnhbnogclggdbnmfijfnho']);

    const popup = await openPage('popup.html');
    await clearCase(popup);
    await loadCaseFile(file);
    expect(await savedCase(popup)).to.deep.equal(before);
    await expectPlainText(popup, ['NAME', 'CHARGE']);
    expect(await popup.$eval('.card-header__description a', (link) => link.hasAttribute('href'))).to.equal(false);
  });

  it('leaves the open case alone if a case file is damaged', async () => {
    await saveCase(everywhere);
    const file = await saveCaseFile(await openPage('filings.html'));
    const popup = await openPage('popup.html');
    const before = await savedCase(popup);
    const warnings = [];
    popup.on('dialog', (dialog) => { warnings.push(dialog.message()); dialog.accept(); });
    for (const damage of [(data) => data.slice(0, data.length / 2), () => '', () => Buffer.from('{"saved":{"counts":"none"}}').toString('base64')]) {
      await loadCaseFile({ ...file, html: file.html.replace(/(<p id="roa-content"[^>]*>)([^<]*)/, (_, tag, data) => tag + damage(data)) }, { expectLoad: false });
    }
    expect(warnings).to.deep.equal(Array(3).fill('ExpungeVT can’t read this case file. It may be damaged or incomplete.'));
    expect(await savedCase(popup)).to.deep.equal(before);
  });

  it('stays text in the message read from the web, where only plain addresses become links', async () => {
    const nextYear = `${new Date().getFullYear() + 1}-01-01`;
    const online = {
      expungeHeadline: `<span style="color: green">Write to <a href="javascript:window.ran = true">us@example.com</a></span> <script>window.ran = true</script>`,
      notices: [{ text: `${html('NOTICE')} https://example.com/clinic`, lastDay: nextYear }],
    };
    await saveCase({ counts: [] });
    const popup = await openPage('popup.html', { online });
    await popup.waitForSelector('#introText', { polling: 50 });
    expect(await popup.evaluate(() => ({ smuggled: document.querySelectorAll('.smuggled').length, ran: window.ran }))).to.deep.equal({ smuggled: 0 });
    expect(await popup.$$eval('#introText a', (links) => links.map((link) => link.getAttribute('href')))).to.deep.equal(['mailto:us@example.com', 'https://example.com/clinic']);
    expect(popup.errors).to.deep.equal([]);
  });
});
