/*
 * Date and age rules for the petitions in filing-types.mjs. They feed the notes shown on screen
 * beside each petition. The notes never print and never block a petition: the attorney decides.
 */
import dayjs from 'dayjs';
import { findType } from './filing-types.mjs';

const lawChanged = '2025-07-01'; // Act 60 of 2025 took effect
const readable = (date) => dayjs(date).format('MM/DD/YYYY');

/** Dates are kept as YYYY-MM-DD. Older case files can also hold '' or 'Invalid Date'. */
export function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && dayjs(value).isValid();
}

/** Age in whole years on a date, or undefined if either date is missing. */
export function ageAt(date, dob) {
  if (!isDate(date) || !isDate(dob)) return undefined;
  return dayjs(date).diff(dob, 'year');
}

export function isMotorVehicleOffense(count) {
  return String(count.titleNum || '').trim() === '23';
}

export function isDui(count) {
  return isMotorVehicleOffense(count) && /^1201\b/.test(String(count.sectionNum || '').trim());
}

/** How long after the sentence is completed a petition can be filed, and the statute that says so. */
export function waitingPeriod(count) {
  const misdemeanor = count.offenseClass === 'mis';
  const felony = count.offenseClass === 'fel';
  switch (findType(count.filingType)?.base) {
    case 'SCAdult':
      if (isDui(count)) return misdemeanor ? { amount: 10, unit: 'year', cite: '13 V.S.A. § 7602(e)' } : undefined;
      if (misdemeanor) return { amount: 3, unit: 'year', cite: '13 V.S.A. § 7602(c)' };
      if (felony) return { amount: 7, unit: 'year', cite: '13 V.S.A. § 7602(d)' };
      return undefined;
    case 'S1821':
      return { amount: 30, unit: 'day', cite: '13 V.S.A. § 7609(a)' };
    case 'SC':
      return { amount: 2, unit: 'year', cite: '33 V.S.A. § 5119(g)' };
    case 'ExDiv':
      return { amount: 2, unit: 'year', cite: '3 V.S.A. § 164(f)(5)' };
    case 'ExC':
      return { amount: 5, unit: 'year', cite: 'former 13 V.S.A. § 7602(b)' };
    default:
      return undefined;
  }
}

/** The first day the waiting period is over, or undefined if it can't be worked out. */
export function earliestFilingDate(count) {
  const wait = waitingPeriod(count);
  if (!wait || !isDate(count.sentenceCompletedDate)) return undefined;
  return dayjs(count.sentenceCompletedDate).add(wait.amount, wait.unit).format('YYYY-MM-DD');
}

function notesForCount(type, count, dob, today) {
  const notes = [];
  const wait = waitingPeriod(count);
  const age = ageAt(count.allegedOffenseDate, dob);

  if (type.base === 'SCAdult' && !['mis', 'fel'].includes(count.offenseClass)) {
    notes.push('Choose misdemeanor or felony under Add/Edit Counts, so the waiting period can be checked.');
  }
  if (type.base === 'SCAdult' && count.offenseClass === 'fel' && isDui(count)) {
    notes.push('A felony DUI is not on the list of crimes that can be sealed (13 V.S.A. § 7601(4)).');
  }

  if (wait && !isDate(count.sentenceCompletedDate)) {
    notes.push(
      `Add the date ${type.base === 'ExDiv' ? 'diversion' : 'the sentence'} was completed. The waiting period runs from it.`
    );
  } else if (wait && !type.stipulated && earliestFilingDate(count) > today) {
    notes.push(
      `Too early to file. The wait is ${wait.amount} ${wait.unit}s from completion and ends ` +
        `${readable(earliestFilingDate(count))} (${wait.cite}).`
    );
  }

  if (['S1821', 'SC'].includes(type.base)) {
    if (age === undefined) {
      notes.push('Add the offense date and date of birth, so the age limit can be checked.');
    } else if (type.base === 'S1821' && (age < 18 || age > 21)) {
      notes.push(`Age at the offense was ${age}. This petition is for ages 18 to 21.`);
    } else if (type.base === 'SC' && age >= 25) {
      notes.push(`Age at the offense was ${age}. This petition is for offenses before age 25.`);
    }
  }

  if (type.convicted && type.base !== 'ExDef' && count.isDismissed) {
    notes.push('This count is marked dismissed. A non-conviction petition may be the right one.');
  }
  if (type.base !== 'ExDef' && /deferred/i.test(count.offenseDisposition)) {
    notes.push(
      'The docket shows a deferred sentence. Once it is successfully completed, the record can be expunged rather than sealed (13 V.S.A. § 7041(e)).'
    );
  }
  if (!type.convicted && type.base !== 'ExDiv' && count.offenseDisposition && !count.isDismissed) {
    notes.push('This count is not marked dismissed. Check that it did not end in a conviction.');
  }
  if (
    type.base === 'SNC' &&
    isDate(count.dispositionDate) &&
    dayjs(today).diff(count.dispositionDate, 'day') <= 60
  ) {
    notes.push(
      'Decided in the last 60 days. The court is supposed to seal this on its own unless a party objects (13 V.S.A. § 7603(a)).'
    );
  }
  if (type.priorLaw && isDui(count)) {
    notes.push('The prior law allowed a DUI to be sealed, but not expunged.');
  }
  if (type.priorLaw && isDate(count.dispositionDate) && count.dispositionDate >= lawChanged) {
    notes.push('This was decided on or after July 1, 2025, when the prior law had already ended.');
  }
  return notes;
}

/**
 * Notes for the attorney about one petition. On screen only.
 * @param {object[]} counts     The counts on the petition
 * @param {string}   dob        The petitioner's date of birth
 * @param {object[]} allCounts  Every count loaded for the petitioner
 * @param {string}   role       The preparer's role in the settings
 * @param {string}   today
 * @returns {string[]}
 */
export function petitionNotes(counts, dob, allCounts = counts, role, today = dayjs().format('YYYY-MM-DD')) {
  const type = findType(counts[0]?.filingType);
  if (!type) return [];

  const notes = counts.flatMap((count) =>
    notesForCount(type, count, dob, today).map((note) =>
      counts.length > 1 ? `${count.description}: ${note}` : note
    )
  );

  const offenseDates = new Set(counts.map((count) => count.allegedOffenseDate).filter(isDate));
  if (['SCAdult', 'S1821', 'ExNCrim', 'ExC'].includes(type.base) && offenseDates.size > 1) {
    notes.push(
      "These offenses have different dates. The court's form says offenses on one petition must relate to the same incident."
    );
  }
  if (type.base !== 'ExDef' && allCounts.some((c) => !isDate(c.dispositionDate) && !c.offenseDisposition)) {
    notes.push(
      'A loaded count has no disposition. The court cannot act on a petition while a charge is pending (13 V.S.A. § 7604).'
    );
  }
  // The fee is only for petitions under § 7602. The two by age, § 7609 and 33 V.S.A. § 5119(g), have none.
  if (type.base === 'SCAdult' && counts.some(isDui)) {
    notes.push('Sealing a DUI has a $90 filing fee (32 V.S.A. § 1431(e)).');
  }
  if (type.base === 'ExDef') {
    notes.push(
      'The court is supposed to expunge this on its own when probation ends (13 V.S.A. § 7041(e)). File this if it did not.'
    );
  }
  if (type.base === 'ExDiv') {
    notes.push(
      'If diversion was completed on or after July 1, 2002, the court is supposed to expunge this on its own after two years (3 V.S.A. § 164(f)). File this if it did not, or if diversion was completed earlier.'
    );
  }

  const mayQualifyUnderPriorLaw = (count) =>
    isDate(count.dispositionDate) && count.dispositionDate < lawChanged && !isDui(count);
  if (type.relief === 'seal' && counts.some(mayQualifyUnderPriorLaw)) {
    const next = ['AttyConsult', 'AttyAppear'].includes(role)
      ? 'To draft that petition, turn on "Offer prior-law expungement" in Settings, then choose it under Add/Edit Counts.'
      : 'An attorney who takes these cases can advise.';
    notes.push(
      `This record is from before July 1, 2025, so it may also be eligible for expungement under the prior law. Whether that law still applies is unsettled. ${next}`
    );
  }
  if (type.priorLaw) {
    notes.push(
      'This petition relies on the law before July 1, 2025. The court may decide that law no longer applies. After a denial, another petition has to wait 2 years unless the court allows it sooner (13 V.S.A. § 7605).'
    );
  }
  return notes;
}

/**
 * The court's form asks for "any new charges or convictions you have received since the date of the
 * offense." On other dockets that means charged later, or convicted later of an older charge. On
 * this docket it means a later offense that was added to it.
 */
export function laterCounts(counts, allCounts) {
  const firstOffense = counts.map((count) => count.allegedOffenseDate).filter(isDate).sort()[0];
  if (!firstOffense) return [];
  const isLater = (date) => isDate(date) && date > firstOffense;
  const sameDocket = (count) => count.docketNum === counts[0].docketNum && count.county === counts[0].county;
  const offenseOrCharge = (count) =>
    isDate(count.allegedOffenseDate) ? count.allegedOffenseDate : count.arrestCitationDate || '';

  return allCounts
    .filter((count) => !counts.includes(count))
    .filter((count) =>
      sameDocket(count)
        ? isLater(count.allegedOffenseDate)
        : isLater(count.allegedOffenseDate) ||
          isLater(count.arrestCitationDate) ||
          (!count.isDismissed && isLater(count.dispositionDate))
    )
    .sort((a, b) => offenseOrCharge(a).localeCompare(offenseOrCharge(b)));
}
