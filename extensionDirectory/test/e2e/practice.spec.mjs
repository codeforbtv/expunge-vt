import { expect } from 'chai';
import { petitionNotes } from '../../eligibility.mjs';
import { people } from '../../practice/cases.mjs';
import { practicePage, webSample } from '../../practice/pages.mjs';
import { addDocket, addFromExtensionPage, clearCase, openPage, saveCase, savedCase, setup, teardown } from '../../test-utils.mjs';

const iso = (date) => date.replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2');

/** What the extension should read from a docket, count by count. */
const expected = ({ caseNumber, county, counts, pleas = [], dispositions = [], sentences = [], balance }) =>
  counts.map((count, i) => {
    const n = i + 1;
    const decision = dispositions.map((d) => d.counts[n]).find(Boolean);
    const plea = pleas.map((p) => p.counts[n]).find(Boolean);
    const deferred = sentences.some((s) => s.kind === 'Deferred Sentence' && s.counts.includes(n));
    const [titleNum, , sectionNum] = count.statute.split(' ');
    return {
      countNum: n,
      docketNum: caseNumber.split(' ')[0],
      county,
      description: count.description,
      titleNum,
      sectionNum,
      offenseClass: count.degree.toLowerCase(),
      allegedOffenseDate: iso(count.offenseDate),
      arrestCitationDate: iso(count.filedDate),
      ...(decision && {
        offenseDisposition: (decision === 'Guilty' ? `Plea: ${plea}` : decision) + (deferred ? ' (Deferred Sentence)' : ''),
        dispositionDate: iso(dispositions[0].date),
        isDismissed: decision.startsWith('Dismissed'),
      }),
      ...(balance && { outstandingPayment: parseFloat(balance) > 0 }),
    };
  });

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
      const facts = person.dockets.flatMap(expected);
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
    expected(people[0].dockets[0]).forEach((fact, i) => expect(saved.counts[i]).to.include(fact));
    await popup.close();
  });
});
