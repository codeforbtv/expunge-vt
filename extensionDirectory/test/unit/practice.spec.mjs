import { expect } from 'chai';
import dayjs from 'dayjs';
import { readFileSync } from 'fs';
import { isFileable } from '../../filing-types.mjs';
import { people } from '../../practice/cases.mjs';
import { linkLaw, webSample } from '../../practice/pages.mjs';

const dockets = people.flatMap(({ dockets }) => dockets);
const iso = (date) => date.replace(/(\d+)\/(\d+)\/(\d+)/, (_, m, d, y) => `${y.padStart(4, '20')}-${m}-${d}`);

describe('practice dockets', () => {
  it('has a case number the courts have not reached, and a suggestion for every count', () => {
    dockets.forEach(({ caseNumber, counts, file }) => {
      expect(caseNumber).to.match(/^9\d{3}-\d{1,2}-\d\d \w{4}$|^\d\d-CR-9\d{4}$/);
      expect(file, caseNumber).to.have.length(counts.length);
      expect(file.every((code) => code === 'X' || isFileable(code)), caseNumber).to.equal(true);
    });
  });

  it('keeps events in order, on days the court is open, and shows when the sentence was completed', () => {
    dockets.forEach(({ caseNumber, events, oldSheet = [], completed }) => {
      const lists = [events, oldSheet].map((entries) => entries.map(([date]) => iso(date)));
      lists.forEach((dates) => {
        expect(dates, caseNumber).to.deep.equal([...dates].sort());
        dates.forEach((date) => expect(dayjs(date).day(), `${caseNumber} ${date}`).to.be.within(1, 5));
      });
      if (completed) expect(lists.flat(), caseNumber).to.include(completed);
    });
  });

  it('links each citation in the lessons, except to law that is no longer on the books', () => {
    people.forEach(({ lesson }) => lesson.forEach(linkLaw)); // throws if it can't place one
    expect(linkLaw('(32 V.S.A. § 1431(e))')).to.contain('href="https://legislature.vermont.gov/statutes/section/32/017/01431"');
    expect(linkLaw('(former 13 V.S.A. § 7603(e))')).to.equal('(former 13 V.S.A. § 7603(e))');
  });

  it('matches the sample docket on the web (if not, run `npm run make-sample`)', () => {
    expect(readFileSync(new URL('../../../sampleDocketHTML/sample1.html', import.meta.url), 'utf8')).to.equal(webSample());
  });

  it('has a space between a label and its date, as the portal does, so version 5.1.3 can read the sample too', () => {
    const text = webSample().replace(/<[^>]+>/g, '');
    expect(text).to.match(/Offense Date\s+\d\d\/\d\d\/\d{4}/).and.not.match(/Date\d/);
  });
});
