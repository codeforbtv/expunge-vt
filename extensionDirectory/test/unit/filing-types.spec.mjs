import { expect } from 'chai';
import {
  petitionTypes,
  filingLabel,
  filingTitle,
  findType,
  isFileable,
  isStipulated,
  menuGroups,
  updateSavedCase,
} from '../../filing-types.mjs';

const codes = petitionTypes.flatMap(({ code }) => [code, 'Stip' + code]);
const offered = (allowPriorLaw, current) =>
  menuGroups(allowPriorLaw, current).flatMap(({ options }) => options.map(({ code }) => code));

describe('petition types', () => {
  codes.forEach((code) => {
    it(`${code} has everything a petition needs`, () => {
      const type = findType(code);
      expect(code).to.not.include('-'); // filing ids are split on the hyphen
      expect(isFileable(code)).to.equal(true);
      expect(type.cite).to.match(/V\.S\.A\. § \d+/);
      expect(type.checkout).to.include(type.relief === 'seal' ? 'SEAL' : 'EXPUNGE');
      expect(filingTitle(code)).to.equal(
        (isStipulated(code) ? 'Stipulated ' : '') +
          (type.relief === 'seal'
            ? 'Petition to Seal Criminal History'
            : 'Petition to Expunge Criminal History')
      );
      expect(filingLabel(code).startsWith('(Stip) ')).to.equal(code.startsWith('Stip'));
    });
  });

  it('offers every type exactly once when prior law is on', () => {
    expect(offered(true).sort()).to.deep.equal([...codes].sort());
  });

  it('leaves prior-law types out unless the setting is on', () => {
    expect(offered(false)).to.not.include.members(['ExC']);
    expect(offered(false).filter((code) => findType(code).priorLaw)).to.deep.equal([]);
  });

  it('still offers a prior-law type to a count that already has it', () => {
    expect(offered(false, 'ExNC').filter((code) => findType(code).priorLaw)).to.deep.equal(['ExNC']);
  });

  it('does not offer separate DUI or negligent operation petitions', () => {
    ['SDui', 'NegOp', 'StipSDui', 'StipNegOp'].forEach((code) => {
      expect(isFileable(code)).to.equal(false);
      expect(offered(true)).to.not.include(code);
    });
  });

  it('treats no filing and not chosen as no petition', () => {
    ['X', '', undefined, 'nonsense'].forEach((code) => expect(isFileable(code)).to.equal(false));
    expect(filingLabel('X')).to.equal('No Filing');
  });
});

describe('case files saved before Act 60', () => {
  it('turns DUI and negligent operation petitions into Seal Conviction', () => {
    const saved = {
      counts: ['SDui', 'StipSDui', 'NegOp', 'StipNegOp', 'ExC', 'X'].map((filingType) => ({ filingType })),
    };
    updateSavedCase(saved, {});
    expect(saved.counts.map((count) => count.filingType)).to.deep.equal([
      'SCAdult',
      'StipSCAdult',
      'SCAdult',
      'StipSCAdult',
      'ExC',
      'X',
    ]);
  });

  it('keeps what was typed on those petitions, joining it if two become one', () => {
    const responses = {
      phone: '802-555-0100',
      'SDui-Grand Isle-12-3-11': 'DUI reasons',
      'NegOp-Grand Isle-12-3-11': 'Neg op reasons',
      'ExC-Essex-9-9-09': 'Untouched',
    };
    updateSavedCase({ counts: [] }, responses);
    expect(responses).to.deep.equal({
      phone: '802-555-0100',
      'SCAdult-Grand Isle-12-3-11': 'DUI reasons\n\nNeg op reasons',
      'ExC-Essex-9-9-09': 'Untouched',
    });
  });

  it('copes with nothing saved yet', () => {
    expect(() => updateSavedCase(undefined, undefined)).to.not.throw();
  });
});
