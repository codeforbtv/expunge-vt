import './popup.css';
import './first-screen.css';
import $ from 'jquery';
import dayjs from 'dayjs';
import { createApp } from 'vue';
import { createPinia } from 'pinia';

import PopupApp from './components/popup.vue';

let loadedMessage;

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
function countyCodeFromCounty(county) {
  countyCodes = {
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

initListeners();

function initListeners() {
  // Listen to messages from the payload.js script and write to popout.html
  chrome.runtime.onMessage.addListener(function (rawDocketData) {
    let parsedData;

    switch (rawDocketData.domain) {
      // ODYSSEY
      case 'portal.vtcourts.gov':
      case 'publicportal.courts.vt.gov': {
        parsedData = getOdysseyPetitionerInfo(rawDocketData);
        setParsedCounts();
        break;
      }
      // The practice dockets, the sample docket on the web, and dockets saved to a file
      case 'practice':
      case 'htmlpreview.github.io':
      case 'localhost': {
        parsedData = getOdysseyPetitionerInfo(rawDocketData);
        setParsedCounts();
        break;
      }
      case 'expungeVtRecord': {
        // Read it first, so a damaged file doesn't cost them the case that's open
        parsedData = readCaseFile(rawDocketData.rawDocket);
        if (!parsedData) {
          alert('ExpungeVT can’t read this case file. It may be damaged or incomplete.');
          break;
        }

        saveAndShow({ counts: parsedData.saved, responses: parsedData.responses || {} });
        break;
      }
      default: {
        // TODO: handle default case
      }
    }

    function setParsedCounts() {
      if (!parsedData) return; // getOdysseyPetitionerInfo has said why
      if (!parsedData.counts.length) {
        alert('ExpungeVT found no criminal charges on this docket, so there’s nothing to add.');
        return;
      }
      chrome.storage.local.get('counts', function (result) {
        combinedData = appendDataWithConfirmation(parsedData, result.counts);
        saveAndShow({ counts: combinedData });
      });
    }

    function saveAndShow(data) {
      chrome.storage.local.set(data, () => popup.loadAll());
    }
  });

  //prevents the select in the petition cards from opening the accordion.
  $('body').on('click', 'select.petitionSelect', function (event) {
    event.stopPropagation();
  });
}

/**
 * @param {string} encoded The data from a case file (see saveFile.js)
 * @returns {object} The saved case, or undefined if this isn't one
 */
function readCaseFile(encoded) {
  try {
    const caseFile = JSON.parse(Base64.decode(encoded));
    const { counts } = caseFile.saved;
    if (counts.every((count) => count instanceof Object)) return caseFile;
  } catch (error) {
    devLog(error);
  }
}

/**
 * Combines newly parsed docket info with previously parsed data. Also
 * displays a confirmation to user if the defendant's name does not match.
 * @param {PetitionerInfo} newData An object of data parsed from a docket
 * @param {PetitionerInfo} oldData Previously parsed data
 */
function appendDataWithConfirmation(newData, oldData) {
  //if there is no old data, then the new data is what we'll use
  if (oldData === undefined) {
    return newData;
  }
  //if the petitioner is not the same, we'll use the old data
  if (!isSamePetitioner()) {
    return oldData;
  }

  const added = newData.counts.filter(
    ({ uid }) => !oldData.counts.some((count) => count.uid === uid)
  );
  const total = newData.counts.length;
  if (!added.length) {
    alert('This docket is already loaded, so nothing was added.');
  } else if (added.length < total) {
    alert(
      `Already loaded: ${total - added.length} of this docket’s ${total} counts. The rest were added.`
    );
  }

  return { ...oldData, counts: [...oldData.counts, ...added] };

  function isSamePetitioner() {
    let oldName = oldData['defName'];
    let newName = newData['defName'];
    if (oldName != newName) {
      return confirm(
        `"The name on the counts you are trying to add is ${newName}, which is not the same as ${oldName}. Are you sure you want to continue?`
      );
    }
    return true;
  }
}

/**
 * This info is parsed out of the docket pages.
 */
class PetitionerInfo {
  constructor(name, dob, address = '', counts = [], feeWaivers = {}) {
    this.defName = name; // defendent's name
    this.defDOB = dob; // defendent's date of birth
    this.defAddress = address; // defendent's address (optional)
    this.counts = counts; // an array of petitioner counts (see class below)
    this.feeWaivers = feeWaivers; // add place to save docket level info
  }
}

/**
 * Each count should contain these properties
 */
class PetitionerCount {
  constructor(
    allegedOffenseDate,
    arrestCitationDate,
    countNum,
    county,
    description,
    dispositionDate,
    docketCounty,
    docketNum,
    docketSheetNum,
    filingType,
    guid,
    isDismissed,
    offenseClass,
    offenseDisposition,
    outstandingPayment,
    sectionNum,
    titleNum,
    uid
  ) {
    // uid is unique, but consisten for a given docket count
    this.uid = uid; // eg: "1899-5-12_Cncr_Count1_DUI_#2-INFLUENCE_Dismissed_by_state"

    // guid is a globally unique string
    this.guid = guid; // eg: "3abef45f-187d-b0e4-9e2c-969c158acded"

    // a letiety of docket info
    this.docketSheetNum = docketSheetNum; // eg: "1899-5-12 Cncr"
    this.docketCounty = docketCounty; // eg: "Cncr"
    this.docketNum = docketNum; // eg: "1899-5-12"
    this.county = county; // eg: "Chittenden"

    // the count's number within the docket (usually not unique across dockets)
    this.countNum = countNum; // eg: "1"

    // the plain-english description of the offense
    this.description = description; // eg: "DUI #1-INFLUENCE"

    // some info about the disposition
    this.dispositionDate = dispositionDate; // eg: "2012-06-27"
    this.offenseDisposition = offenseDisposition; // eg: "Dismissed by state"

    // section and title of statutue
    this.sectionNum = sectionNum; // eg: "1201(a)(2)"
    this.titleNum = titleNum; // eg: "23"

    // other fields
    this.allegedOffenseDate = allegedOffenseDate; // eg: "2012-05-12"
    this.arrestCitationDate = arrestCitationDate; // eg: "2012-05-12"
    this.isDismissed = isDismissed; // eg: true
    this.filingType = filingType; // eg: "X"
    this.offenseClass = offenseClass; // eg: "mis"
    this.outstandingPayment = outstandingPayment; // eg: false
  }
}

/**
 * Parses Odyssey docket data and returns object with parsed data.
 * @param {object} docketData All the Odyssey docket info collected by payload.js
 */
function getOdysseyPetitionerInfo(docketData) {
  try {
    const docket = $($.parseHTML(docketData.rawDocket));
    const partyInfo = docket
      .find('#party-info')
      .parent()
      .find('.roa-section-content')
      .find('td')
      .filter(function () {
        return $(this).find(":contains('Defendant')").length > 0;
      })
      .next();

    let currentDocket = new PetitionerInfo();

    // parse address
    let addressArray = partyInfo
      .find("[ng-if='::party.Addresses.length']")
      .find('.ng-binding')
      .map(function () {
        return $(this).text().trim();
      })
      .get();

    addressArray.forEach(function (line, index) {
      if (index < addressArray.length - 3) {
        currentDocket.defAddress += line;
        currentDocket.defAddress += '\n';
      } else if (index === addressArray.length - 3) {
        currentDocket.defAddress += line;
      } else if (index === addressArray.length - 2) {
        currentDocket.defAddress += ' ' + line;
      } else if (index === addressArray.length - 1) {
        currentDocket.defAddress += '  ' + line;
      }
    });

    // get name from page and reformat it if necessary
    // Note: it would be more durable to parse the fname, lname and any titles (Jr, III, etc) - possible refactor.
    const rawName = $('.ng-binding.roa-text-bold', partyInfo).first().text().trim();
    currentDocket.defName = formatPetitionersName(rawName);

    currentDocket.defDOB = partyInfo
      .find("[label='DOB:'] .roa-value")
      .text()
      .trim();
    currentDocket.defDOB = formatDate(
      partyInfo.find("[label='DOB:'] .roa-value").text().trim()
    );
    currentDocket.counts = getOdysseyCountInfo(docket, docketData.url);
    return currentDocket;
  } catch (err) {
    alert('Petitioner Info Error: ' + err);
  }
}

/**
 * A helper method to format names as "Firstname Lastname"
 * @param {string} fullTextName A person's name which may, or may not, be formatted as "Lastname, Firstname"
 */
function formatPetitionersName(fullTextName) {
  const commaIndex = fullTextName.indexOf(',');
  if (commaIndex == -1) {
    return fullTextName;
  } else {
    const lname = fullTextName.substring(0, commaIndex);
    const fname = fullTextName.substring(commaIndex + 1);
    return `${fname.trim()} ${lname.trim()}`;
  }
}

/**
 * Function to parse out the criminal counts visible on a docket
 * @param {jQuery obj} docket The Odyssey dom parsed as a jQuery object
 * @param {string} docketUrl The url of this count's docket
 * @returns {array} An array of criminal count objects
 */
function getOdysseyCountInfo(docket, docketUrl) {
  // grab the offense table from docket
  const caseOffenseTable = docket
    .find('[data-header-text="Case Information"]')
    .parent()
    .find('.roa-section-content .roa-table');

  // parse docket number & county (eg, "1899-5-12 Cncr")
  const caseNumSpans = docket.find('#roa-header span').get();
  const isCaseNumberSpan = caseNumSpans[1].textContent.trim().includes('Case');
  let docketSheetNum = isCaseNumberSpan
    ? caseNumSpans[2].textContent.trim()
    : null;
  let [docketNum, docketCounty] = isCaseNumberSpan
    ? docketSheetNum.split(/\s+/)
    : [null, null];
  let county = countyNameFromCountyCode(docketCounty);

  // newer case numbers have no county code, and a few older ones end in an unusual one
  if (!county) {
    const countyTitle = docket.find('#roa-header div').get();
    county = countyTitle[0].textContent.trim().replace(' Unit', '');
  }
  if (typeof docketCounty === 'undefined') {
    docketSheetNum = docketNum + ' ' + countyCodeFromCounty(county);
  }
  // parse each offense
  let offenseArray = [];
  caseOffenseTable.find(' tbody > tr').each(function (i) {
    const jqRow = $(this);

    // skip empty table rows
    if (jqRow.children.length == 0) {
      return;
    }
    // skip mobile-only 'hide-gt-sm' rows
    else if (jqRow.hasClass('hide-gt-sm')) {
      return;
    }
    // parse the '.hide-xs.hide-sm' row, and the row immedately following it
    else if (jqRow.hasClass('hide-xs') && jqRow.hasClass('hide-sm')) {
      const countNum = parseInt(jqRow.find('td:first').text().trim(), 10); // force parse '1.' as number 1
      const description = jqRow.find('td:nth-child(2)').text().trim();
      // The other columns hold a label (for phones) and then the value
      const column = (n) => jqRow.find(`td:nth-child(${n}) .roa-inline div:last`).text().trim();
      const statute = column(4);
      // eg: "13 VSA 1026(a)(1)". Some have a space before the subsection: "7 VSA 657 (a)"
      const [titleNum, , ...section] = statute.split(/\s+/);
      const degree = column(5);
      const offenseDate = column(6);
      const filedDate = column(7);
      const offenseData = jqRow.next().text().trim(); // TODO: parse further (if necessary)
      offenseArray.push({
        countNum: countNum,
        county: county,
        docketCounty: docketCounty,
        docketNum: docketNum,
        docketSheetNum: docketSheetNum,
        offenseClass: degree.toLocaleLowerCase(),
        allegedOffenseDate: formatDate(offenseDate),
        arrestCitationDate: formatDate(filedDate),
        description: description,
        filingType: 'X',
        titleNum: titleNum,
        sectionNum: section.join(''),
        unparsedOffenseData: offenseData,
        url: docketUrl,
      });
    }
  });

  // grab the disposition section from docket
  const dispositionDivs = docket
    .find('[data-header-text="Dispositions"]')
    .parent()
    .find('.roa-section-content md-content > div');

  // parse each plea event and add to offenseArray
  dispositionDivs.find('.roa-event-plea-event').each(function () {
    const date = eventDate($(this));
    decisionsIn($(this)).forEach(({ countNum, decision }) => {
      const offense = offenseArray.find((o) => o.countNum === countNum);
      if (!offense || isOlder(date, offense.plea?.date)) return;
      offense.plea = { decision, date };
    });
  });

  // parse each disposition event and add to offenseArray
  dispositionDivs.find('.roa-event-criminal-disposition-event').each(function () {
    const date = eventDate($(this));
    decisionsIn($(this)).forEach(({ countNum, decision }) => {
      const offense = offenseArray.find((o) => o.countNum === countNum);
      if (!offense || isOlder(date, offense.dispositionDate)) return;

      // Say how the person pled if the count ended in a conviction. Nolo is not an admission, but it convicts.
      const convicted = /guilty|nolo/i.test(decision) && !/not guilty|jury/i.test(decision);
      offense.offenseDisposition =
        convicted && offense.plea ? 'Plea: ' + offense.plea.decision : decision;
      offense.dispositionDate = date;
      offense.isDismissed = isDismissed(decision);
    });
  });

  // A deferred sentence is listed on its own, and it changes what can be filed
  dispositionDivs.find('.roa-event-sentence-event').each(function () {
    if (!/deferred/i.test($(this).find('.roa-event-content .roa-text-bold').text())) return;
    $(this)
      .find('.roa-event-content > div > div > .roa-pad-bottom > .roa-indent')
      .each(function () {
        const countNum = parseInt($(this).text().trim(), 10);
        const offense = offenseArray.find((o) => o.countNum === countNum);
        if (!offense || /deferred/i.test(offense.offenseDisposition)) return;
        offense.offenseDisposition = [offense.offenseDisposition, '(Deferred Sentence)']
          .filter(Boolean)
          .join(' ');
      });
  });

  // parse Financial Information (if present)
  const feeDiv = docket
    .find('[data-header-text="Financial Information"]')
    .parent()
    .find('.roa-finance-case-fees');
  if (feeDiv.length == 1) {
    // The last line is the balance. A credit is shown as a negative or in parentheses.
    const lastLine = feeDiv.find('div.roa-finance-row.roa-text-bold:last');
    const balance = /^Balance Due/.test(lastLine.text().trim())
      ? parseFloat(lastLine.children().last().text().replace(/[$,\s]/g, ''))
      : 0;
    offenseArray.forEach((offense) => {
      offense.outstandingPayment = balance > 0;
    });
  }

  // generate uid & guids for each offense
  offenseArray.map((offense) => {
    offense.uid = generateCountUID(offense);
    offense.guid = guid();
  });

  // return parsed offenses
  devLog('Parsed Offenses: ');
  devLog(offenseArray);
  return offenseArray;
}

/** The date of an entry in the docket's Dispositions section, as YYYY-MM-DD. */
function eventDate(event) {
  return formatDate(event.find('.roa-event-date-col').text().trim());
}

/** True if a count already has a later date than this one. The docket can list the newest first. */
function isOlder(date, existingDate) {
  return Boolean(date && existingDate && date < existingDate);
}

/**
 * What a plea or disposition entry says about each count. The court often lists several counts
 * under one entry.
 * @param {jQuery obj} event
 * @returns {array} eg: [{ countNum: 1, decision: 'Dismissed by State' }, { countNum: 2, decision: 'Guilty' }]
 */
function decisionsIn(event) {
  return event
    .find('.roa-event-content > div > div')
    .map(function () {
      // One line names the charge ("1. DUI #1-INFLUENCE") and the line after it has the decision
      const charge = $(this)
        .children()
        .filter((i, line) => $(line).find('*').addBack().is('.roa-outdent-first-line'))
        .first();
      return {
        countNum: parseInt(charge.text().trim(), 10),
        decision: charge.next().text().trim(),
      };
    })
    .get();
}

/**
 * Replaces console.log() statements with a wrapper that prevents the extension from logging
 * to the console unless it was installed by a developer. This will keep the console clean; a
 * practice recommended for chrome extensions.
 *
 * @param {any} data Data to log to the console
 */
function devLog(data) {
  // see https://developer.chrome.com/extensions/management#method-getSelf
  chrome.management.getSelf(function (self) {
    if (self.installType == 'development') {
      console.log(data);
    }
  });
}

/**
 * A helper function to convert dates into a standard format
 * used consistently throughout this extension.
 * @param {string} date A date in the format 'MM/DD/YYYY'
 */
function formatDate(date) {
  const parsed = dayjs(date, 'MM/DD/YYYY');
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
}

/**
 * Determines whether a count ended without a conviction
 * @param {string} offenseDisposition The text of the disposition decision
 */
function isDismissed(offenseDisposition) {
  return /^(dismissed|acquit|not guilty)|no probable cause/i.test(
    offenseDisposition.trim()
  );
}

function isFelOrMisd(element) {
  if (element === 'mis' || element === 'fel') {
    return element;
  }
  return false;
}

function nthIndex(str, subStr, n) {
  let L = str.length,
    i = -1;
  while (n-- && i++ < L) {
    i = str.indexOf(subStr, i);
    if (i < 0) break;
  }
  return i;
}

/**
 * Helper function to clean up the disposition text, if possible
 * @param {string} text The text to try to replace
 */
function beautifyDisposition(text) {
  switch (text.trim()) {
    // replace empty disposition strings with 'pending'
    case '':
      return 'Pending';

    // was a common truncation on VCOL
    case 'Plea guilty by wai':
      return 'Plea guilty by waiver';

    // otherwise return the trimmed original text
    default:
      return text;
  }
}

/**
 * The uid combined key that is unique, and consistent, for each count.
 *  (eg: "1899-5-12_Cncr_Count1_DUI_#2-INFLUENCE_Dismissed_by_state")
 * @param {PetitionerCount} offense  An object of type PetitionerCount
 * @returns string
 */
function generateCountUID(offense) {
  let dispo = '';
  offense.offenseDisposition
    ? (dispo = beautifyDisposition(offense.offenseDisposition))
    : 'No Disposition';
  const uid =
    offense.docketSheetNum +
    `_Count${offense.countNum}_` +
    `${offense.description}_` +
    dispo;
  return uid.split(' ').join('_');
}

/**
 * Generates a unique string (eg "8179fe60-1162-8d63-7fda-eda81e2bc3fa")
 * @returns string
 */
function guid() {
  function s4() {
    return Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  }
  return (
    s4() +
    s4() +
    '-' +
    s4() +
    '-' +
    s4() +
    '-' +
    s4() +
    '-' +
    s4() +
    s4() +
    s4()
  );
}

let Base64 = {
  _keyStr:
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef' + 'ghijklmnopqrstuvwxyz0123456789+/=',
  encode: function (e) {
    let t = '';
    let n, r, i, s, o, u, a;
    let f = 0;
    e = Base64._utf8_encode(e);
    while (f < e.length) {
      n = e.charCodeAt(f++);
      r = e.charCodeAt(f++);
      i = e.charCodeAt(f++);
      s = n >> 2;
      o = ((n & 3) << 4) | (r >> 4);
      u = ((r & 15) << 2) | (i >> 6);
      a = i & 63;
      if (isNaN(r)) {
        u = a = 64;
      } else if (isNaN(i)) {
        a = 64;
      }
      t =
        t +
        this._keyStr.charAt(s) +
        this._keyStr.charAt(o) +
        this._keyStr.charAt(u) +
        this._keyStr.charAt(a);
    }
    return t;
  },
  decode: function (e) {
    let t = '';
    let n, r, i;
    let s, o, u, a;
    let f = 0;
    e = e.replace(/[^A-Za-z0-9\+\/\=]/g, '');
    while (f < e.length) {
      s = this._keyStr.indexOf(e.charAt(f++));
      o = this._keyStr.indexOf(e.charAt(f++));
      u = this._keyStr.indexOf(e.charAt(f++));
      a = this._keyStr.indexOf(e.charAt(f++));
      n = (s << 2) | (o >> 4);
      r = ((o & 15) << 4) | (u >> 2);
      i = ((u & 3) << 6) | a;
      t = t + String.fromCharCode(n);
      if (u != 64) {
        t = t + String.fromCharCode(r);
      }
      if (a != 64) {
        t = t + String.fromCharCode(i);
      }
    }
    t = Base64._utf8_decode(t);
    return t;
  },
  _utf8_encode: function (e) {
    e = e.replace(/\r\n/g, '\n');
    let t = '';
    for (let n = 0; n < e.length; n++) {
      let r = e.charCodeAt(n);
      if (r < 128) {
        t += String.fromCharCode(r);
      } else if (r > 127 && r < 2048) {
        t += String.fromCharCode((r >> 6) | 192);
        t += String.fromCharCode((r & 63) | 128);
      } else {
        t += String.fromCharCode((r >> 12) | 224);
        t += String.fromCharCode(((r >> 6) & 63) | 128);
        t += String.fromCharCode((r & 63) | 128);
      }
    }
    return t;
  },
  _utf8_decode: function (e) {
    let t = '';
    let n = 0;
    let r = (c1 = c2 = 0);
    while (n < e.length) {
      r = e.charCodeAt(n);
      if (r < 128) {
        t += String.fromCharCode(r);
        n++;
      } else if (r > 191 && r < 224) {
        c2 = e.charCodeAt(n + 1);
        t += String.fromCharCode(((r & 31) << 6) | (c2 & 63));
        n += 2;
      } else {
        c2 = e.charCodeAt(n + 1);
        c3 = e.charCodeAt(n + 2);
        t += String.fromCharCode(
          ((r & 15) << 12) | ((c2 & 63) << 6) | (c3 & 63)
        );
        n += 3;
      }
    }
    return t;
  },
};

//Vue app
const app = createApp(PopupApp)
const pinia = createPinia()
app.use(pinia)
const popup = app.mount('#filing-app');
