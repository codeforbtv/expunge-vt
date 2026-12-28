import { expect } from 'chai';
import { petitionNotes } from '../../eligibility.mjs';
import { countsOn, iso, people, sampleCase } from '../../practice/cases.mjs';
import { practicePage, webSample } from '../../practice/pages.mjs';
import { addDocket, addFromExtensionPage, clearCase, openPage, saveCase, savedCase, setup, teardown } from '../../test-utils.mjs';

describe('practice dockets', () => {
  before(setup);
  after(teardown);

  async function freshPopup() {
    await saveCase({ counts: [], settings: { termsChecked: true } });
    const popup = await openPage('popup.html');
    await clearCase(popup);
    return popup;
  }

  for (const person of people) {
    it(`reads ${person.name}, and the suggested petitions fit`, async () => {
      const popup = await freshPopup();
      for (const docket of person.dockets) await addFromExtensionPage(popup, practicePage(docket));
      const { counts: saved } = await savedCase(popup);
      expect(saved).to.include({ defName: person.name.split(', ').reverse().join(' '), defDOB: iso(person.dob) });
      expect(saved.defAddress).to.match(/^\d+ Practice Lane\nSampletown, VT  05000$/);
      const facts = person.dockets.flatMap(countsOn);
      expect(saved.counts).to.have.length(facts.length);
      facts.forEach((fact, i) => expect(saved.counts[i]).to.include(fact));
      expect(popup.errors).to.deep.equal([]);
      await popup.close();

      const suggested = person.dockets.flatMap(({ file, completed }) => file.map((filingType) => ({ filingType, sentenceCompletedDate: completed })));
      const counts = saved.counts.map((count, i) => ({ ...count, ...suggested[i] }));
      await saveCase({ person: saved, counts, settings: { termsChecked: true } });
      const page = await openPage('filings.html');
      const petitions = Map.groupBy(counts.filter(({ filingType }) => filingType !== 'X'), (c) => `${c.filingType}-${c.county}-${c.docketNum}`);
      const shown = await page.$$eval('.all-filings article', (articles) => articles.map(({ id }) => id).filter((id) => !id.startsWith('NoA-')));
      expect(shown).to.have.members([...petitions.keys()]);
      expect(page.errors).to.deep.equal([]);
      await page.close();

      for (const [id, filed] of petitions) {
        const notes = petitionNotes(filed, saved.defDOB, counts, 'AttyConsult').join('\n');
        expect(notes, id).to.not.match(/Too early|Add the|Age at|marked dismissed|expunged rather than sealed|Choose misdemeanor/);
      }
    });
  }

  it('shows the sample petitions without touching the case that is open', async () => {
    const mine = { uid: 'a', guid: 'a', county: 'Windsor', docketNum: '9101-1-20', docketSheetNum: '9101-1-20 Wrcr', description: 'RETAIL THEFT', filingType: 'SCAdult' };
    const settings = { termsChecked: true, attorney: 'Pat Example', customNote: 'Only for Frankie' };
    await saveCase({ person: { defName: 'Frankie Testperson' }, counts: [mine], settings });
    const sample = await openPage('filings.html?sample');
    const before = [await savedCase(sample), await sample.evaluate(() => localStorage.getItem('localExpungeVTSettings'))];

    // The office's name is on it, and nothing from the case that's open
    const text = await sample.$eval('body', (body) => body.innerText);
    expect(text).to.contain('Sample filings for Avery Samplewood').and.to.contain('This case isn’t loaded in ExpungeVT').and.to.contain('Pat Example');
    expect(text).to.not.match(/Frankie|9101-1-20/);
    expect(await sample.$$eval('textarea', (all) => all.map((el) => el.value).join())).to.not.contain('Frankie');
    const petitions = people[0].dockets.flatMap(({ file }) => new Set(file).size).reduce((a, b) => a + b);
    const ids = await sample.$$eval('.all-filings article', (articles) => articles.map(({ id }) => id));
    expect(ids.filter((id) => !id.startsWith('NoA-'))).to.have.length(petitions);

    // Typing, or clearing the real case from another tab, changes nothing here or there
    await sample.bringToFront();
    await sample.type('[placeholder="Petitioner Phone Number"]', '999');
    await sample.type('.count-item__textarea, .court-form textarea', 'CHANGED');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect([await savedCase(sample), await sample.evaluate(() => localStorage.getItem('localExpungeVTSettings'))]).to.deep.equal(before);
    expect(await sample.$$eval('.header-bar__controls .plate--button', (all) => all.map((el) => el.innerText.trim()))).to.deep.equal(['Print All', 'Guide']);
    expect(sample.errors).to.deep.equal([]);
    await sample.close();
  });

  it('has the same counts in the sample as Add From Page reads', async () => {
    const popup = await freshPopup();
    for (const docket of people[0].dockets) await addFromExtensionPage(popup, practicePage(docket));
    const { counts: read } = await savedCase(popup);
    const { saved } = sampleCase();
    expect(saved).to.include({ defName: read.defName, defDOB: read.defDOB, defAddress: read.defAddress });
    saved.counts.forEach(({ uid, guid, filingType, sentenceCompletedDate, ...count }, i) => expect(read.counts[i]).to.include(count));
    expect(saved.counts).to.have.length(read.counts.length);
    await popup.close();
  });

  it('says so when the page in front has no docket on it', async () => {
    const popup = await freshPopup();
    const message = new Promise((resolve) => popup.on('dialog', (dialog) => dialog.accept().then(() => resolve(dialog.message()))));
    await addFromExtensionPage(popup, 'practice.html');
    expect(await message).to.contain('Open a docket in this tab first');
    await popup.close();
  });

  it('reads the sample docket on the web', async () => {
    const popup = await freshPopup();
    await addDocket(webSample());
    const { counts: saved } = await savedCase(popup);
    countsOn(people[0].dockets[0]).forEach((fact, i) => expect(saved.counts[i]).to.include(fact));
    await popup.close();
  });
});
