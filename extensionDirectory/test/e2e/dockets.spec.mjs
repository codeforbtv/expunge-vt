import { expect } from 'chai';
import { addDocket, clearCase, openPage, saveCase, savedCase, setup, teardown } from '../../test-utils.mjs';
import { docketPage } from '../../practice/docket-page.mjs';

const person = { caseNumber: '24-CR-01234', county: 'Windsor', name: 'Testperson, Frankie', dob: '04/24/1990' };
const charge = (extra) => ({ description: 'RETAIL THEFT', statute: '13 VSA 2575', degree: 'MIS', offenseDate: '02/19/2019', filedDate: '02/22/2019', ...extra });

describe('reading a docket', () => {
  before(setup);
  after(teardown);

  async function read(docket) {
    await saveCase({ counts: [] });
    const popup = await openPage('popup.html');
    await clearCase(popup);
    await addDocket(docketPage({ ...person, ...docket }));
    const { counts } = await savedCase(popup);
    await popup.close();
    return counts;
  }

  it('reads the person, the case and each charge', async () => {
    const saved = await read({ counts: [charge({ statute: '7 VSA 657 (a)' })] });
    expect(saved).to.include({ defName: 'Frankie Testperson', defDOB: '1990-04-24' });
    expect(saved.counts[0]).to.include({
      countNum: 1, county: 'Windsor', docketNum: '24-CR-01234', titleNum: '7', sectionNum: '657(a)', offenseClass: 'mis',
      allegedOffenseDate: '2019-02-19', arrestCitationDate: '2019-02-22',
    });
  });

  it('gives each count its own outcome when the court lists several under one entry', async () => {
    const { counts } = await read({
      counts: [charge(), charge(), charge(), charge()],
      dispositions: [{ date: '08/27/2020', counts: { 1: 'Guilty', 2: 'Dismissed by State', 3: 'Dismissed by State With Prejudice', 4: 'Guilty' } }],
      pleas: [{ date: '08/27/2020', counts: { 1: 'Guilty', 4: 'Nolo Contendere' } }],
    });
    expect(counts.map((c) => c.offenseDisposition)).to.deep.equal(['Plea: Guilty', 'Dismissed by State', 'Dismissed by State With Prejudice', 'Plea: Nolo Contendere']);
    expect(counts.map((c) => c.isDismissed)).to.deep.equal([false, true, true, false]);
    expect(counts.map((c) => c.dispositionDate)).to.deep.equal(Array(4).fill('2020-08-27'));
  });

  it('reads a docket with more than nine counts', async () => {
    const { counts } = await read({
      counts: Array.from({ length: 12 }, () => charge()),
      dispositions: [{ date: '08/27/2020', counts: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, i === 11 ? 'Not Guilty' : 'Guilty'])) }],
    });
    expect(counts).to.have.length(12);
    expect(counts.map((c) => c.isDismissed)).to.deep.equal([...Array(11).fill(false), true]);
  });

  it('uses the latest outcome if a count has more than one, in either order', async () => {
    const early = { date: '01/10/2020', counts: { 1: 'Guilty' } };
    const late = { date: '06/08/2022', counts: { 1: 'Dismissed by State' } };
    for (const dispositions of [[early, late], [late, early]]) {
      const { counts } = await read({ counts: [charge()], dispositions });
      expect(counts[0]).to.include({ offenseDisposition: 'Dismissed by State', dispositionDate: '2022-06-08', isDismissed: true });
    }
  });

  it('notices a deferred sentence', async () => {
    const { counts } = await read({
      counts: [charge(), charge()],
      sentences: [{ date: '11/05/2020', kind: 'Deferred Sentence', counts: [1] }],
      dispositions: [{ date: '11/05/2020', counts: { 1: 'Guilty', 2: 'Dismissed by State' } }],
      pleas: [{ date: '11/05/2020', counts: { 1: 'Guilty' } }],
    });
    expect(counts.map((c) => c.offenseDisposition)).to.deep.equal(['Plea: Guilty (Deferred Sentence)', 'Dismissed by State']);
  });

  it('knows a paid balance or a credit from money still owed', async () => {
    const owes = async (balance) => (await read({ counts: [charge()], balance })).counts[0].outstandingPayment;
    expect(await owes('1,147.00')).to.equal(true);
    expect(await owes('0.00')).to.equal(false);
    expect(await owes('(50.00)')).to.equal(false);
  });

  it('reads old and new styles of case number, and finds the county when the ending is unusual', async () => {
    const written = {
      '9455-7-12 Cncr': '9455-7-12 Chittenden', '12-1-99 Gicr': '12-1-99 Grand Isle', '21-CR-01234': '21-CR-01234 Windsor',
      '9455-7-12 WrCr': '9455-7-12 Windsor', '99-4-08 Wrcs': '99-4-08 Windsor',
    };
    for (const [caseNumber, expected] of Object.entries(written)) {
      const { counts } = await read({ caseNumber, counts: [charge()] });
      expect(`${counts[0].docketNum} ${counts[0].county}`, caseNumber).to.equal(expected);
    }
  });

  it('adds a second docket for the same person, skips what is already loaded, and says so', async () => {
    await saveCase({ counts: [] });
    const popup = await openPage('popup.html');
    const said = [];
    popup.on('dialog', (dialog) => { said.push(dialog.message()); dialog.accept(); });
    await clearCase(popup);
    const loaded = async () => (await savedCase(popup)).counts.counts.map((c) => `${c.docketNum} ${c.description}`);
    const [theft, trespass] = [charge(), charge({ description: 'TRESPASS' })];

    await addDocket(docketPage({ ...person, counts: [theft] }));
    expect(said).to.deep.equal([]);
    await addDocket(docketPage({ ...person, counts: [theft] }), { expectAdd: false });
    expect(said.splice(0)).to.deep.equal(['This docket is already loaded, so nothing was added.']);
    expect(await loaded()).to.deep.equal(['24-CR-01234 RETAIL THEFT']);

    await addDocket(docketPage({ ...person, counts: [theft, trespass] })); // a charge was added since
    expect(said.splice(0)).to.deep.equal(['Already loaded: 1 of this docket’s 2 counts. The rest were added.']);
    await addDocket(docketPage({ ...person, caseNumber: '55-2-14 Cncr', county: 'Chittenden', counts: [theft] }));
    expect(said).to.deep.equal([]);
    expect(await loaded()).to.deep.equal(['24-CR-01234 RETAIL THEFT', '24-CR-01234 TRESPASS', '55-2-14 RETAIL THEFT']);
    await popup.close();
  });

  it('says why it added nothing from a page with no docket, or a docket with no charges', async () => {
    await saveCase({ counts: [] });
    const popup = await openPage('popup.html');
    const said = [];
    popup.on('dialog', (dialog) => { said.push(dialog.message()); dialog.accept(); });
    await clearCase(popup);

    const overThePage = await addDocket('<h1>Search results</h1>', { expectAdd: false });
    expect(overThePage.join()).to.contain('ExpungeVT can’t find a docket on this page.');
    const noCharges = docketPage({ ...person, counts: [charge()] }).replace(/<tbody>[^]*?<\/tbody>/, '<tbody></tbody>');
    expect(await addDocket(noCharges, { expectAdd: false })).to.deep.equal([]);
    expect(said).to.deep.equal(['ExpungeVT found no criminal charges on this docket, so there’s nothing to add.']);
    expect((await savedCase(popup)).counts).to.equal(undefined);
    expect(popup.errors).to.deep.equal([]);
    await popup.close();
  });
});
