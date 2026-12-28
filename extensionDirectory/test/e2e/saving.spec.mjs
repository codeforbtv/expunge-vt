import { expect } from 'chai';
import { addDocket, clearCase, loadCaseFile, openPage, saveCase, saveCaseFile, savedCase, setup, teardown } from '../../test-utils.mjs';
import { docketPage } from '../../practice/docket-page.mjs';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const count = (extra) => ({
  uid: 'a', guid: 'a', county: 'Windsor', docketNum: '101-1-20', docketSheetNum: '101-1-20 Wrcr', description: 'RETAIL THEFT',
  titleNum: '13', sectionNum: '2575', offenseClass: 'mis', filingType: 'SCAdult', dispositionDate: '2020-08-27', isDismissed: false, ...extra,
});

/** Opens a page that works with storage as on a busy computer: what it reads and what it clears arrive late. */
const openSlowPage = (name, ms) => openPage(name, {
  before: (ms) => {
    const { local } = chrome.storage;
    const [get, remove] = [local.get.bind(local), local.remove.bind(local)];
    const late = (action) => setTimeout(action, ms);
    local.get = (...args) => {
      const done = typeof args.at(-1) === 'function' && args.pop();
      const answer = get(...args).then((saved) => new Promise((resolve) => late(() => resolve(saved))));
      return done ? void answer.then(done) : answer;
    };
    local.remove = (...args) => void late(() => remove(...args));
  },
  beforeArg: ms,
});

describe('saving', () => {
  before(setup);
  after(teardown);
  afterEach(async () => {
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
  });

  it('keeps what is typed in the popup, however slowly storage answers', async () => {
    await saveCase({ counts: [count()] });
    const popup = await openSlowPage('popup.html', 80);
    const date = await popup.waitForSelector('.sentence-completed input');
    await date.focus();
    await popup.keyboard.type('06092021', { delay: 30 });
    await wait(300);
    expect(await date.evaluate((input) => input.value)).to.equal('2021-06-09');
    expect((await savedCase(popup)).counts.counts[0].sentenceCompletedDate).to.equal('2021-06-09');
  });

  it('replaces the open case with a case file while its petitions are open in another tab', async () => {
    await saveCase({ person: { defName: 'Second Samplewood' }, counts: [count({ description: 'PETIT LARCENY' })] });
    const file = await saveCaseFile(await openPage('filings.html'));

    await saveCase({ counts: [count()], responses: { phone: '555-0100' } });
    const petitions = await openSlowPage('filings.html', 50);
    const popup = await openPage('popup.html');
    await loadCaseFile(file);
    await wait(300);
    const { counts, responses } = await savedCase(popup);
    expect(counts).to.include({ defName: 'Second Samplewood' });
    expect(responses, 'nothing typed on the first case').to.deep.equal({});
    for (const page of [popup, petitions]) {
      expect(await page.evaluate(() => document.body.innerText), page.url()).to.contain('PETIT LARCENY').and.not.contain('RETAIL THEFT');
    }
  });

  it('keeps a docket added right after clearing, while an old petition is open in another tab', async () => {
    await saveCase({ counts: [count()] });
    const petitions = await openSlowPage('filings.html', 1000);
    const popup = await openPage('popup.html');
    await clearCase(popup);
    await addDocket(docketPage({
      caseNumber: '9101-1-20 Wrcr', county: 'Windsor', name: 'Samplewood, Avery', dob: '03/14/1986',
      counts: [{ description: 'PETIT LARCENY', statute: '13 VSA 2502', degree: 'MIS', offenseDate: '02/19/2019', filedDate: '02/22/2019' }],
      dispositions: [{ date: '08/27/2020', counts: { 1: 'Plea: Guilty' } }],
    }));
    await wait(1300);
    expect((await savedCase(popup)).counts.counts.map(({ description }) => description)).to.deep.equal(['PETIT LARCENY']);
    for (const page of [popup, petitions]) {
      expect(await page.evaluate(() => document.body.innerText), page.url()).to.contain('PETIT LARCENY').and.not.contain('RETAIL THEFT');
    }
  });
});
