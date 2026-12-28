import { expect } from 'chai';
import { ageAt, earliestFilingDate, isDate, isDui, laterCounts, petitionNotes, waitingPeriod } from '../../eligibility.mjs';

const count = (extra) => ({
  uid: 'a',
  description: 'RETAIL THEFT',
  county: 'Chittenden',
  docketNum: '100-1-20',
  titleNum: '13',
  sectionNum: '2575',
  offenseClass: 'mis',
  allegedOffenseDate: '2020-01-05',
  arrestCitationDate: '2020-01-20',
  dispositionDate: '2020-03-02',
  offenseDisposition: 'Plea: Guilty',
  isDismissed: false,
  sentenceCompletedDate: '2021-03-02',
  filingType: 'SCAdult',
  ...extra,
});
const today = '2026-12-27';
const notes = (counts, dob = '1980-06-10', all, role) => petitionNotes(counts, dob, all, role, today).join('\n');

describe('waiting periods', () => {
  const dui = { titleNum: '23', sectionNum: '1201(a)(2)' };
  [
    ['a misdemeanor waits 3 years', {}, '2024-03-02'],
    ['a felony waits 7 years', { offenseClass: 'fel' }, '2028-03-02'],
    ['a misdemeanor DUI waits 10 years', dui, '2031-03-02'],
    ['a felony DUI has none, because it cannot be sealed', { ...dui, offenseClass: 'fel' }, undefined],
    ['ages 18 to 21 wait 30 days', { filingType: 'S1821' }, '2021-04-01'],
    ['under 25 waits 2 years', { filingType: 'SC' }, '2023-03-02'],
    ['diversion waits 2 years', { filingType: 'ExDiv' }, '2023-03-02'],
    ['a non-conviction has none', { filingType: 'SNC' }, undefined],
    ['none without a completion date', { sentenceCompletedDate: '' }, undefined],
    ['none without misdemeanor or felony', { offenseClass: '' }, undefined],
  ].forEach(([name, extra, expected]) => {
    it(name, () => expect(earliestFilingDate(count(extra))).to.equal(expected));
  });

  it('is the same for a stipulated petition', () => {
    expect(waitingPeriod(count({ filingType: 'StipSCAdult' }))).to.deep.equal(waitingPeriod(count()));
  });
});

describe('ages and dates', () => {
  it('counts whole years and never rounds up', () => {
    expect(ageAt('2005-06-09', '1980-06-10')).to.equal(24);
    expect(ageAt('2005-06-10', '1980-06-10')).to.equal(25);
  });
  it('gives no age when a date is missing or unreadable', () => {
    expect(ageAt('Invalid Date', '1980-06-10')).to.equal(undefined);
    expect(ageAt('2005-06-10', '')).to.equal(undefined);
    expect(isDate(undefined)).to.equal(false);
  });
  it('recognizes a DUI by its statute', () => {
    expect(isDui({ titleNum: '23', sectionNum: '1201(a)(2)' })).to.equal(true);
    expect(isDui({ titleNum: '13', sectionNum: '1201' })).to.equal(false); // burglary
    expect(isDui({ titleNum: '23', sectionNum: '12010' })).to.equal(false);
    expect(isDui({})).to.equal(false);
  });
});

describe('on-screen notes', () => {
  it('says when it is too early, but not on a stipulated petition', () => {
    const early = { sentenceCompletedDate: '2025-06-01' };
    expect(notes([count(early)])).to.include('ends 06/01/2028 (13 V.S.A. § 7602(c))');
    expect(notes([count({ ...early, filingType: 'StipSCAdult' })])).to.not.include('Too early');
  });
  it('allows filing on the day the wait ends', () => {
    expect(notes([count({ sentenceCompletedDate: '2023-12-27' })])).to.not.include('Too early');
    expect(notes([count({ sentenceCompletedDate: '2023-12-28' })])).to.include('Too early');
  });
  it('asks for what it needs to check the wait', () => {
    expect(notes([count({ sentenceCompletedDate: '' })])).to.include('Add the date the sentence was completed');
    expect(notes([count({ offenseClass: undefined })])).to.include('Choose misdemeanor or felony');
  });
  it('checks the age limits', () => {
    expect(notes([count({ filingType: 'S1821' })], '1998-01-06')).to.not.include('Age at the offense'); // the day before 22
    expect(notes([count({ filingType: 'S1821' })], '1998-01-05')).to.include('Age at the offense was 22');
    expect(notes([count({ filingType: 'SC' })], '1995-01-06')).to.not.include('Age at the offense'); // the day before 25
    expect(notes([count({ filingType: 'SC' })], '1995-01-05')).to.include('Age at the offense was 25');
  });
  it('points out a petition that does not match how the case ended', () => {
    expect(notes([count({ isDismissed: true })])).to.include('marked dismissed');
    expect(notes([count({ filingType: 'SNC' })])).to.include('not marked dismissed');
    expect(notes([count({ filingType: 'SNC', isDismissed: true })])).to.not.include('marked dismissed');
  });
  it('mentions prior law only for older records, and never for a DUI', () => {
    const mention = 'may also be eligible for expungement under the prior law';
    expect(notes([count()])).to.include(mention);
    expect(notes([count({ filingType: 'SNC', isDismissed: true })])).to.include(mention);
    expect(notes([count({ dispositionDate: '2025-07-01' })])).to.not.include(mention);
    expect(notes([count({ titleNum: '23', sectionNum: '1201(a)(1)' })])).to.not.include(mention);
    expect(notes([count({ filingType: 'ExNCrim' })])).to.not.include(mention);
  });
  it('tells an attorney how to draft a prior-law petition, and refers everyone else to one', () => {
    for (const role of ['AttyConsult', 'AttyAppear']) {
      expect(notes([count()], undefined, undefined, role)).to.include('Offer prior-law expungement').and.not.include('can advise');
    }
    for (const role of ['AdminAssist', 'StateAtty']) {
      expect(notes([count()], undefined, undefined, role)).to.include('can advise').and.not.include('Offer prior-law expungement');
    }
  });
  it('explains the risk on a prior-law petition', () => {
    expect(notes([count({ filingType: 'ExC' })])).to.include('§ 7605');
  });
  it('mentions the DUI filing fee only on the petition that has one', () => {
    const dui = { titleNum: '23', sectionNum: '1201(a)(2)' };
    expect(notes([count(dui)])).to.include('$90 filing fee');
    expect(notes([count({ ...dui, filingType: 'StipSCAdult' })])).to.include('$90 filing fee');
    for (const filingType of ['S1821', 'SC', 'SNC']) {
      expect(notes([count({ ...dui, filingType })])).to.not.include('$90');
    }
    expect(notes([count()])).to.not.include('$90');
  });
  it('names the count when there is more than one', () => {
    const two = [count(), count({ uid: 'b', description: 'TRESPASS', sentenceCompletedDate: '' })];
    expect(notes(two)).to.include('TRESPASS: Add the date the sentence was completed');
  });
  it('flags counts from different incidents and pending charges', () => {
    const other = count({ uid: 'b', allegedOffenseDate: '2020-02-01' });
    expect(notes([count(), other])).to.include('different dates');
    const pending = count({ uid: 'c', docketNum: '9-9-26', dispositionDate: '', offenseDisposition: undefined });
    expect(notes([count()], '1980-06-10', [count(), pending])).to.include('pending (13 V.S.A. § 7604)');
  });
});

describe('later charges and convictions', () => {
  const first = count();
  const numbers = (list) => list.map((c) => c.uid);
  it('leaves out the petition itself and its companion counts', () => {
    const companion = count({ uid: 'b' });
    expect(laterCounts([first], [first, companion])).to.deep.equal([]);
  });
  it('lists other dockets charged or decided after the offense, oldest first', () => {
    const later = count({ uid: 'c', docketNum: '7-7-22', allegedOffenseDate: '2022-07-01', arrestCitationDate: '2022-07-02', dispositionDate: '2022-09-01' });
    const chargedLater = count({ uid: 'd', docketNum: '5-5-20', allegedOffenseDate: '2019-12-01' });
    const before = count({ uid: 'e', docketNum: '3-3-18', allegedOffenseDate: '2018-03-01', arrestCitationDate: '2018-03-02', dispositionDate: '2018-05-01' });
    expect(numbers(laterCounts([first], [later, before, first, chargedLater]))).to.deep.equal(['d', 'c']);
  });
  it('lists a later conviction on an older charge, but not a later dismissal of one', () => {
    const older = { docketNum: '3-3-18', allegedOffenseDate: '2018-03-01', arrestCitationDate: '2018-03-02', dispositionDate: '2021-05-01' };
    const convicted = count({ uid: 'h', ...older });
    const dismissed = count({ uid: 'i', ...older, isDismissed: true, offenseDisposition: 'Dismissed by State' });
    expect(numbers(laterCounts([first], [convicted, dismissed, first]))).to.deep.equal(['h']);
  });
  it('keeps docket order for charges from the same day', () => {
    const sameDay = ['j', 'k', 'l'].map((uid) => count({ uid, docketNum: `${uid}-7-22`, allegedOffenseDate: '2022-07-01' }));
    expect(numbers(laterCounts([first], [first, ...sameDay]))).to.deep.equal(['j', 'k', 'l']);
  });
  it('lists a later offense added to the same docket', () => {
    const added = count({ uid: 'f', allegedOffenseDate: '2020-02-14' });
    expect(numbers(laterCounts([first], [first, added]))).to.deep.equal(['f']);
  });
  it('does not mistake the same docket number in another county for the same docket', () => {
    const elsewhere = count({ uid: 'g', county: 'Essex' });
    expect(numbers(laterCounts([first], [first, elsewhere]))).to.deep.equal(['g']);
  });
  it('lists nothing when the offense date is unknown', () => {
    expect(laterCounts([count({ allegedOffenseDate: 'Invalid Date' })], [first])).to.deep.equal([]);
  });
});
