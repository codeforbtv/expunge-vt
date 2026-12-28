/*
 * Every petition the extension can print is listed here, once. The filing menus, petition
 * titles, citations, checkout sheet and CSV all read this list, so a type can't be offered in
 * one place and missing from another. test/unit/filing-types.spec.mjs checks every entry.
 *
 *  - code:      saved on each count and in case files. Don't rename one, or older case files stop
 *               matching. No hyphens: filing ids are built as "code-county-docket".
 *  - label:     wording in the filing menus, the petition page's side menu and the CSV
 *  - relief:    'seal' or 'expunge'. The printed title follows from it, as on the court's forms
 *  - cite:      the statute the petition is filed under
 *  - convicted: whether the petition is about a conviction
 *  - checkout:  heading on the client checkout sheet
 *  - priorLaw:  offered only when the prior-law setting is on
 *
 * Each type also has a stipulated version, whose code starts with "Stip".
 */
export const petitionTypes = [
  {
    code: 'SCAdult',
    label: 'Seal Conviction',
    relief: 'seal',
    cite: '13 V.S.A. § 7602(a)(2)',
    convicted: true,
    checkout: 'Petitions drafted to SEAL convictions:',
  },
  {
    code: 'S1821',
    label: 'Seal Conviction, Age 18-21',
    relief: 'seal',
    cite: '13 V.S.A. § 7609',
    convicted: true,
    checkout: 'Petitions drafted to SEAL convictions from ages 18 to 21:',
  },
  {
    code: 'SC',
    label: 'Seal Conviction, Under 25',
    relief: 'seal',
    cite: '33 V.S.A. § 5119(g)',
    convicted: true,
    checkout: 'Petitions drafted to SEAL convictions from before age 25:',
  },
  {
    code: 'SNC',
    label: 'Seal Non-Conviction',
    relief: 'seal',
    cite: '13 V.S.A. § 7603(g)',
    convicted: false,
    checkout: 'Petitions drafted to SEAL charges that did not end in conviction:',
  },
  {
    code: 'ExNCrim',
    label: 'Expunge, No Longer a Crime',
    relief: 'expunge',
    cite: '13 V.S.A. § 7602(a)(1)',
    convicted: true,
    checkout: 'Petitions drafted to EXPUNGE conduct that is no longer a crime:',
  },
  {
    code: 'ExDef',
    label: 'Expunge Deferred Sentence',
    relief: 'expunge',
    cite: '13 V.S.A. § 7041(e)',
    convicted: true,
    checkout: 'Petitions drafted to EXPUNGE deferred sentences:',
  },
  {
    code: 'ExDiv',
    label: 'Expunge After Diversion',
    relief: 'expunge',
    cite: '3 V.S.A. § 164(f)',
    convicted: false,
    checkout: 'Petitions drafted to EXPUNGE charges after diversion:',
  },
  {
    code: 'ExC',
    label: 'Expunge Conviction (prior law)',
    relief: 'expunge',
    cite: '13 V.S.A. § 7602 as it read before July 1, 2025',
    convicted: true,
    priorLaw: true,
    checkout: 'Petitions drafted to EXPUNGE convictions under prior law:',
  },
  {
    code: 'ExNC',
    label: 'Expunge Non-Conviction (prior law)',
    relief: 'expunge',
    cite: '13 V.S.A. § 7603 as it read before July 1, 2025',
    convicted: false,
    priorLaw: true,
    checkout:
      'Petitions drafted to EXPUNGE charges that did not end in conviction, under prior law:',
  },
];

// Documents that go with petitions. These are never chosen from a menu.
const otherDocuments = {
  NoA: 'Notice of Appearance',
  feeWaiver: 'Motion to Waive Legal Financial Obligations',
  feeWaiverAffidavit:
    "Petitioner's Sworn Statement in Support of Motion to Waive Legal Financial Obligations",
};

// Types that Act 60 of 2025 folded into another one. Older case files still contain them.
const replacedCodes = {
  SDui: 'SCAdult',
  NegOp: 'SCAdult',
  StipSDui: 'StipSCAdult',
  StipNegOp: 'StipSCAdult',
};

const byCode = new Map(
  petitionTypes.flatMap((type) => [
    [type.code, { ...type, base: type.code, stipulated: false }],
    [
      'Stip' + type.code,
      {
        ...type,
        code: 'Stip' + type.code,
        base: type.code,
        label: '(Stip) ' + type.label,
        stipulated: true,
      },
    ],
  ])
);

/** Everything known about a petition type, or undefined if the code isn't a petition. */
export function findType(code) {
  return byCode.get(code);
}

/** True if choosing this code produces a petition. 'X' (no filing) and '' (not chosen) don't. */
export function isFileable(code) {
  return byCode.has(code);
}

export function isStipulated(code) {
  return Boolean(byCode.get(code)?.stipulated);
}

/** The title printed at the top of a document. */
export function filingTitle(code) {
  const type = byCode.get(code);
  if (!type) return otherDocuments[code] || '';
  const verb = type.relief === 'seal' ? 'Seal' : 'Expunge';
  return `${type.stipulated ? 'Stipulated ' : ''}Petition to ${verb} Criminal History`;
}

/** The short name used on screen and in the CSV. */
export function filingLabel(code) {
  if (code === 'X') return 'No Filing';
  return byCode.get(code)?.label || otherDocuments[code] || '';
}

/**
 * The groups shown in a filing menu.
 * @param {boolean} allowPriorLaw  The prior-law setting
 * @param {string} current         The count's current choice. It's always offered, so a case saved
 *                                 with a prior-law petition doesn't lose it when the setting is off.
 */
export function menuGroups(allowPriorLaw, current) {
  const offered = [...byCode.values()].filter(
    (type) => !type.priorLaw || allowPriorLaw || type.code === current
  );
  const group = (heading, belongs) => ({ heading, options: offered.filter(belongs) });
  return [
    group('Seal', (type) => !type.stipulated && type.relief === 'seal'),
    group('Expunge', (type) => !type.stipulated && type.relief === 'expunge' && !type.priorLaw),
    group('Expunge under prior law', (type) => !type.stipulated && type.priorLaw),
    group('Stipulated', (type) => type.stipulated),
  ].filter(({ options }) => options.length > 0);
}

/**
 * Brings a saved case up to date with the types above: counts saved with a replaced type get the
 * new one, and what was typed on their petitions moves with them.
 */
export function updateSavedCase(saved, responses) {
  (saved?.counts || []).forEach((count) => {
    count.filingType = replacedCodes[count.filingType] || count.filingType;
  });
  Object.keys(responses || {}).forEach((key) => {
    const [code] = key.split('-', 1);
    if (!replacedCodes[code]) return;
    const newKey = replacedCodes[code] + key.slice(code.length);
    responses[newKey] = [responses[newKey], responses[key]].filter(Boolean).join('\n\n');
    delete responses[key];
  });
}
