
import Gumshoe from 'gumshoejs';
import dayjs from 'dayjs';
import SmoothScroll from 'smooth-scroll';
import { toRaw } from 'vue';

import saveAllCountsToHtml from './saveFile';
import { ageAt } from './eligibility.mjs';
import {
  filingLabel,
  filingTitle,
  isFileable,
  isStipulated,
  updateSavedCase,
} from './filing-types.mjs';
import { defaultSettings, useDataStore } from './store.mjs';

let duration = require('dayjs/plugin/duration');
dayjs.extend(duration);

export function autoExpand(field) {
  if (field === undefined) return;
  if (field.style === undefined) return;
  if (!field.offsetParent) return; // hidden, so there's nothing to measure yet
  // Reset field height

  field.style.height = 'inherit';
  // Get the computed styles for the element
  let computed = window.getComputedStyle(field);

  // Calculate the height
  let height =
    parseInt(computed.getPropertyValue('border-top-width'), 5) +
    parseInt(computed.getPropertyValue('padding-top'), 5) +
    field.scrollHeight +
    parseInt(computed.getPropertyValue('padding-bottom'), 5) +
    parseInt(computed.getPropertyValue('border-bottom-width'), 5) -
    8;

  field.style.height = height + 'px';
}

/**
 * A count's case number as the court writes it. Older ones end with the county's code
 * ("123-4-12 Cncr"). Newer ones ("21-CR-01234") don't. If the docket had some other ending, keep it.
 */
export function caseNumber({ docketNum, county, docketCounty }) {
  if (/-cr-/i.test(docketNum)) return docketNum;
  const unusual = docketCounty && !countyNameFromCountyCode(docketCounty) ? docketCounty : '';
  return [docketNum, unusual || countyCodeFromCounty(county)].filter(Boolean).join(' ');
}

export function clearAll() {
  chrome.storage.local.remove(['counts', 'responses'], function () {
    document.location.reload();
  });
}

export function confirmDeleteCount(vueApp, event, countId) {
  event.stopPropagation();
  if (vueApp.saved.counts.length > 1) {
    let currentCount = vueApp.saved.counts.filter(
      (count) => count.uid === countId
    )[0];
    if (
      confirm(
        `Are you sure that you would like to delete the count \"${currentCount.description}\"?`
      )
    ) {
      deleteCount(vueApp, countId);
    }
    return;
  }
  if (
    confirm(
      'Are you sure that you would like to delete the last count, this will clear all petitioner information.'
    )
  ) {
    clearAll();
  }
}

export function confirmClearData(vueApp) {
  if (confirm('Are you sure you want to clear all data for this petitioner?')) {
    clearAll();
  }
}

export function countyCodeFromCounty(county) {
  let countyCodes = {
    Addison: 'Ancr',
    Bennington: 'Bncr',
    Caledonia: 'Cacr',
    Chittenden: 'Cncr',
    Essex: 'Excr',
    Franklin: 'Frcr',
    'Grand Isle': 'Gicr',
    Lamoille: 'Lecr',
    Orange: 'Oecr',
    Orleans: 'Oscr',
    Rutland: 'Rdcr',
    Washington: 'Wncr',
    Windham: 'Wmcr',
    Windsor: 'Wrcr',
  };
  return countyCodes[county];
}

export function countyNameFromCountyCode(countyCode) {
  counties = {
    Ancr: 'Addison',
    Bncr: 'Bennington',
    Cacr: 'Caledonia',
    Cncr: 'Chittenden',
    Excr: 'Essex',
    Frcr: 'Franklin',
    Gicr: 'Grand Isle',
    Lecr: 'Lamoille',
    Oecr: 'Orange',
    Oscr: 'Orleans',
    Rdcr: 'Rutland',
    Wncr: 'Washington',
    Wmcr: 'Windham',
    Wrcr: 'Windsor',
  };
  return counties[countyCode];
}

/**
 * Turns the counts into the documents to print, grouped by county. Every docket gets its own
 * notice of appearance, a fee waiver if one was asked for, and one petition for each type of
 * relief. A petition lists all of its docket's counts of that type. Dockets are never combined.
 *
 * @param {object[]} counts     The petitioner's counts
 * @param {object}   responses  What was typed or chosen on the documents
 */
export function createFilingsFromCounts(counts, responses) {
  const toFile = counts.filter((count) => isFileable(count.filingType));
  return groupBy(toFile, 'county').map((countyCounts) => ({
    county: countyCounts[0].county,
    filings: groupBy(countyCounts, 'docketNum')
      .sort((a, b) => (a[0].docketNum > b[0].docketNum ? 1 : -1))
      .flatMap((docketCounts) => filingsForDocket(docketCounts, responses)),
  }));
}

function filingsForDocket(counts, responses) {
  const noa = makeFilingObject(counts, 'NoA');
  const feeWaiver = responses[noa.id + '-feeForm']
    ? [
        makeFilingObject(counts, 'feeWaiver'),
        makeFilingObject(counts, 'feeWaiverAffidavit'),
      ]
    : [];
  const petitions = groupBy(counts, 'filingType').map((sameType) =>
    makeFilingObject(sameType, sameType[0].filingType)
  );
  return [noa, ...feeWaiver, ...petitions];
}

export function csvData(vueApp) {
  return vueApp.saved.counts.map(function (count) {
    return {
      Petitioner_Name: vueApp.petitioner['name'],
      Petitioner_DOB: vueApp.petitioner.dob,
      Petitioner_Address: vueApp.petitioner.addressString,
      Petitioner_Phone: vueApp.responses.phone,
      County: count.county,
      Docket_Sheet_Number: count.docketSheetNum,
      Count_Docket_Number: count.docketNum,
      Filing_Type: filingLabel(count.filingType),
      Count_Description: count.description,
      Count_Statute_Title: count.titleNum,
      Count_Statute_Section: count.sectionNum,
      Offense_Class: offenseAbbreviationToFull(count.offenseClass),
      Offense_Disposition: count.offenseDisposition,
      Offense_Disposition_Date: count.dispositionDate,
    };
  });
}

function csvFilename(petitioner) {
  let date = new Date();
  return slugify(
    'filings for ' + petitioner.name + ' ' + date.toDateString() + '.csv'
  );
}

/** Announcements that are still current. Without a readable last day one never shows, so none can linger. */
export function currentNotices(notices = []) {
  return notices.filter(
    ({ lastDay }) => lastDay && dayjs(lastDay).endOf('day') >= dayjs()
  );
}

export function dateFormatSimple(value) {
  if (!value) return '';
  return dayjs(value).format('MM/DD/YYYY');
}

export function deleteCount(vueApp, countId) {
  index = vueApp.saved.counts.findIndex((x) => x.uid === countId);
  vueApp.saved.counts.splice(index, 1);
}

/** Shows what another open page has saved. */
export function detectChangesInChromeStorage(app) {
  // settings are kept in localStorage, which only tells the other tabs when it changes
  window.addEventListener('storage', function (event) {
    if (event.key === 'localExpungeVTSettings') loadSettings(app);
  });
  chrome.storage.onChanged.addListener(function ({ counts, responses }) {
    if (!counts && !responses) return;
    if (counts && !counts.newValue) {
      document.location.reload(); // the case was cleared
      return;
    }
    // Only the page in front saves (see saveCounts), so there the change is its own. Loading it
    // again could put an older value back over what has been typed since.
    if (!document.hasFocus()) app.loadAll();
  });
}

/**
 * Replaces console.log() statements with a wrapper that prevents the extension from logging
 * to the console unless it was installed by a developer. This will keep the console clean; a
 * practice recommended for chrome extensions.
 *
 * @param {any} data Data to log to the console
 * @todo find a way to make this reusuable, then delete the duplicate fn() in popup.js
 */
export function devLog(data) {
  // see https://developer.chrome.com/extensions/management#method-getSelf
  chrome.management.getSelf(function (self) {
    if (this.installType == 'development') {
      console.log(data);
    }
  });
}

/** The address of a count's docket, if it opens a page. A case file could have anything there. */
export function docketLink(url) {
  return /^(https?|file|chrome-extension):/i.test(url) ? url : undefined;
}

export function getError() {
  return 'TOOD: getError should work :('; // TODO: The code below explodes, so just no-op for now
  // return new Error().stack
  //   .split('\n')[1]
  //   .split('filings.js')[1]
  //   .replace(')', '')
}

export function getNextNotaryDate() {
  let currentDate = dayjs();
  let janThisYear = dayjs(currentDate.format('YYYY') + '-01-31');

  if (currentDate.isBefore(janThisYear) && isOdd(currentDate)) {
    return janThisYear.format('MMMM DD, YYYY');
  } else if (!isOdd(currentDate)) {
    return dayjs(janThisYear).add(1, 'years').format('MMMM DD, YYYY');
  } else if (currentDate.isAfter(janThisYear) && isOdd(currentDate)) {
    return dayjs(janThisYear).add(2, 'years').format('MMMM DD, YYYY');
  }
  function isOdd(num) {
    let numInt = parseInt(num.format('YYYY'));
    return numInt % 2;
  }
}

/** Splits counts into arrays that share the same value, in the order each value first appears. */
function groupBy(counts, key) {
  const groups = new Map();
  counts.forEach((count) => {
    if (!groups.has(count[key])) groups.set(count[key], []);
    groups.get(count[key]).push(count);
  });
  return [...groups.values()];
}


export function handlePrintMacro(app) {
  $(document).on('keydown', function (e) {
    if (
      (e.ctrlKey || e.metaKey) &&
      (e.key == 'p' || e.charCode == 16 || e.charCode == 112 || e.keyCode == 80)
    ) {
      e.cancelBubble = true;
      e.preventDefault();
      e.stopImmediatePropagation();
      app.printDocument();
    }
  });
}

// TODO: implement or delete
export function initAfterFilingRefresh() {
  setInitialExpandForTextAreas();
  initScrollDetection();
}

export function initAfterVue() {
  //sets intital height of all text areas to show all text.
  document.addEventListener('DOMContentLoaded', () => {
    initScrollDetection();
    setInitialExpandForTextAreas();
    initTextAreaAutoExpand();
    initSmoothScroll();
  });
}

let scrollSpy;
export function initScrollDetection() {
  if (scrollSpy) {
    // the documents changed: find them again
    scrollSpy.setup();
    scrollSpy.detect();
    return;
  }
  // nothing to follow until there are documents
  if (!document.querySelector('#filing-nav')) return;

  // initates the scrollspy for the filing-nav module.
  // see: https://www.npmjs.com/package/gumshoejs#nested-navigation
  scrollSpy = new Gumshoe('#filing-nav a', {
    nested: true,
    nestedClass: 'active-parent',
    offset: 350, // how far from the top of the window a document can start and still be the current one
    reflow: true, // will update when the navigation chages (eg, user adds/changes a petition, or consolidates petitions/NOAs)
  });
}

export function initSmoothScroll() {
  let scroll = new SmoothScroll('a[href*="#"]', {
    offset: 150,
    durationMax: 300,
  });
}

export function initTextAreaAutoExpand() {
  document.addEventListener(
    'input',
    function (event) {
      if (event.target.tagName.toLowerCase() !== 'textarea') return;
      autoExpand(event.target);
    },
    false
  );
}

export function loadAll(vueApp, callback) {
  if (callback === undefined) {
    callback = function () {};
  }
  loadSettings(vueApp);

  chrome.storage.local.get(function (result) {
    //test if we have any data
    devLog('loading all');
    devLog(JSON.stringify(result));
    updateSavedCase(result.counts, result.responses);
    if (result.counts !== undefined) {
      devLog(result.counts);
      vueApp.saved = result.counts;
    }

    if (result.responses !== undefined) {
      vueApp.responses = result.responses;
    }

    callback();
    //this.$nextTick(function () {
    //call any vanilla js functions that need to run after vue is all done setting up.
    //initAfterVue();
    //});
  });
}

export function loadSettings(vueApp) {
  const { footer1, footer2, ...savedSettings } = JSON.parse(
    localStorage.getItem('localExpungeVTSettings') || '{}'
  );
  // Before version 6 the footer was two lines, with dashes around each
  if (footer1 !== undefined && savedSettings.footer === undefined) {
    savedSettings.footer = [footer1, footer2]
      .map((line) => (line || '').replace(/^[\s-]+|[\s-]+$/g, ''))
      .filter(Boolean)
      .join(' | ');
  }
  // start from the defaults, so a setting added since the last visit has a value
  vueApp.settings = { ...defaultSettings(), ...savedSettings };
}

/**
 * The letter's wording, the courts' phone numbers and the first screen's messages are read online, so
 * they can change without a new version. The extension has a copy of what the letter needs, used first,
 * so nothing is missing from a letter while the online file is on its way or if it can't be reached.
 */
export async function loadOnlineFile() {
  const store = useDataStore();
  const online = 'https://raw.githubusercontent.com/codeforbtv/expungeVT-admin/master/config/adminConfig.json';
  for (const address of ['online-copy.json', online]) {
    try {
      const data = await (await fetch(address)).json();
      // on top of what's there, so a part that's missing from the online file still has the copy's
      store.countiesContact = { ...store.countiesContact, ...data.countyContacts };
      store.roleCoverLetterText = { ...store.roleCoverLetterText, ...data.roleText };
      store.stipDef = data.stipDefinition || store.stipDef;
      store.popupHeadline = data.expungeHeadline;
      store.notices = currentNotices(data.notices);
    } catch (error) {
      devLog(error);
    }
  }
}

export function linesBreaksFromArray(array) {
  let string = '';
  let delimiter = '\r\n';
  let i;
  for (i = 0; i < array.length; i++) {
    if (i > 0) {
      string += delimiter;
    }
    string += array[i];
  }
  return string;
}

export function lowercase(value) {
  if (!value) return '';
  value = value.toString();
  return value.charAt(0).toLowerCase() + value.slice(1);
}

/**
 * Describes one document to print.
 * @param {object[]} counts  The counts it covers. All of them are on the same docket.
 * @param {string}   type    A code from filing-types.mjs, or 'NoA', 'feeWaiver', 'feeWaiverAffidavit'
 */
function makeFilingObject(counts, type) {
  const { county, docketNum } = counts[0];
  return {
    id: type + '-' + county + '-' + docketNum,
    type: type,
    title: filingTitle(type),
    label: filingLabel(type),
    county: county,
    docketNum: docketNum,
    caseNum: caseNumber(counts[0]),
    multipleCounts: counts.length > 1,
    numCountsString: pluralize('Count', counts.length),
    isStipulated: isStipulated(type),
    counts: counts,
  };
}

export function maxDate() {
  let date = dayjs().format("YYYY-MM-DD");
  return date;
}

function offenseAbbreviationToFull(offenseClass) {
  switch (offenseClass) {
    case 'mis':
      return 'Misdemeanor';
    case 'fel':
      return 'Felony';
    default:
      return '';
  }
}

export function openManagePage() {
  chrome.tabs.query(
    {
      active: true,
      currentWindow: true,
    },
    (tabs) => {
      let index = tabs[0].index;
      chrome.tabs.create({
        url: chrome.runtime.getURL('./manage-counts.html'),
        index: index + 1,
      });
    }
  );
}

export function pluralize(word, num) {
  let phrase = num + ' ' + word;
  if (num !== 1) return phrase + 's';
  return phrase;
}

/** Text as HTML: its line breaks are kept, and anything in it that looks like HTML shows as typed. */
export function nl2br(rawStr) {
  let breakTag = '<br>';
  const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const text = (rawStr + '').replace(/[&<>"]/g, (character) => escaped[character]);
  return text.replace(
    /([^>\r\n]?)(\r\n|\n\r|\r|\n)/g,
    '$1' + breakTag + '$2'
  );
}

export function openPetitionsPage() {
  chrome.tabs.query(
    {
      active: true,
      currentWindow: true,
    },
    (tabs) => {
      let index = tabs[0].index;
      chrome.tabs.create({
        url: chrome.runtime.getURL('./filings.html'),
        index: index + 1,
      });
    }
  );
}

export function saveCounts(counts) {
  if (document.hasFocus()) {
    chrome.storage.local.set({
      counts: counts,
    });
  }
}

export function saveHtml(vueApp) {
  let dataPojo = {
    saved: vueApp.saved,
    responses: vueApp.responses,
  };
  saveAllCountsToHtml(JSON.stringify(dataPojo));
}

export function saveResponses(responses) {
  devLog('save responses' + getError());
  if (document.hasFocus()) {
    chrome.storage.local.set({
      responses: responses,
    });
  }
}

export function saveSettings(settings) {
  settingString = JSON.stringify(settings);
  if (document.hasFocus()) {
    localStorage.setItem('localExpungeVTSettings', settingString);
  }
}

export function setInitialExpandForTextAreas() {
  //sets the default size for all text areas based on their content.
  //call this after vue has initialized and displayed
  let textAreas = document.getElementsByTagName('textarea');
  for (let index in textAreas) {
    let textArea = textAreas[index];
    if (textArea === undefined) return;
    autoExpand(textArea);
  }
}

export function sinceNow(value) {
  if (!value) return '';

  let fromTime = dayjs(value).diff(dayjs(), 'milliseconds');
  let duration = dayjs.duration(fromTime);
  let years = duration.years() / -1;
  let months = duration.months() / -1;
  let days = duration.days() / -1;
  if (years > 0) {
    let Ys = years == 1 ? years + 'y ' : years + 'y ';
    let Ms = months == 1 ? months + 'm ' : months + 'm ';
    return Ys + Ms;
  } else {
    if (months > 0) return months == 1 ? months + 'm ' : months + 'm ';
    else return days == 1 ? days + 'd ' : days + 'd ';
  }
}

export function slugify(string) {
  return string.replace(/\s+/g, '-').toLowerCase();
}

export function stringAgeInYearsAtDate(date, dob) {
  const age = ageAt(date, dob);
  return age === undefined ? '' : age + ' yo';
}

export function toCountyCode(value) {
  if (!value) return '';
  return countyCodeFromCounty(value);
}

export function proSeFromRole(preparerRole) {
  if (preparerRole == 'AttyAppear') {
    return false;
  } else {
    return true;
  }
}

/**
 * A computed value for any component with `responses`: does the client agree to get papers by
 * e-mail? Yes, until someone says no. It's kept with the case, so it never carries over to the
 * next client.
 */
export const emailConsent = {
  get() {
    return this.responses.emailConsent ?? true;
  },
  set(answer) {
    this.responses.emailConsent = Boolean(answer);
  },
};

/** 6 is "VI". Good up to 39, which is a lot of versions. */
export function romanNumeral(number) {
  const steps = { X: 10, IX: 9, V: 5, IV: 4, I: 1 };
  let numeral = '';
  for (const [letters, value] of Object.entries(steps)) {
    while (number >= value) {
      numeral += letters;
      number -= value;
    }
  }
  return numeral;
}

/**
 * Splits text into plain parts and links, so a page can show it without treating any of it as HTML.
 * Email and https addresses become links. HTML tags are dropped.
 * @returns {array} eg: [{ text: 'Contact ' }, { text: 'a@b.org', href: 'mailto:a@b.org' }]
 */
export function textWithLinks(source) {
  const { textContent } = new DOMParser().parseFromString(source || '', 'text/html').body;
  const addresses = /(https:\/\/[^\s<>"]*[\w/]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/;
  return textContent.split(addresses).map((text, i) => {
    if (i % 2 === 0) return { text };
    return { text, href: text.startsWith('https:') ? text : `mailto:${text}` };
  });
}

export function todayDate() {
  date = dayjs().format('MMMM D[, ]YYYY');
  return date;
}

export function uppercase(value) {
  if (!value) return '';
  value = value.toString();
  return value.charAt(0).toUpperCase() + value.slice(1);
}
