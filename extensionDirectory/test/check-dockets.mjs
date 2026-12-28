/*
 * Checks dockets saved from the court portal. Nothing leaves this computer.
 *
 *   npm run check-dockets                         every docket in sampleDocketHTML/unchecked
 *   npm run check-dockets -- path/to/docket.html  just that one
 *
 * For each docket it prints what the extension reads, then two lists to look into:
 *  - READING: the extension's reading disagrees with a second reading of the page's plain text
 *  - PRIVACY: text that might still say who the case is about. It can't catch everything. That's one
 *    reason these files stay in unchecked/, and the public samples are invented (practice/cases.mjs).
 */
import { existsSync, readdirSync, readFileSync } from 'fs';
import { basename, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { addDocket, clearCase, openPage, savedCase, setup, teardown } from '../test-utils.mjs';

const unchecked = fileURLToPath(new URL('../../sampleDocketHTML/unchecked', import.meta.url));
const given = process.argv.slice(2).map((file) => resolve(process.env.INIT_CWD || '.', file));
const files = given.length
  ? given
  : existsSync(unchecked)
  ? readdirSync(unchecked).filter((name) => name.endsWith('.html')).map((name) => join(unchecked, name))
  : [];

const oneLine = (text) => (text || '').replace(/\s+/g, ' ').trim();

/** The page's text by section, one entry per line. */
async function readText(html) {
  const page = await global.browser.newPage();
  await page.setJavaScriptEnabled(false);
  await page.setRequestInterception(true);
  page.on('request', (request) => (request.url().startsWith('data:') || request.url() === 'about:blank' ? request.continue() : request.abort()));
  await page.setContent(html, { waitUntil: 'domcontentloaded' });
  const sections = await page.evaluate(() => {
    const docket = document.querySelector('#roa-content');
    if (!docket) return null;
    const lines = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const found = [];
      while (walker.nextNode()) {
        const text = walker.currentNode.nodeValue.replace(/\s+/g, ' ').trim();
        if (text && !walker.currentNode.parentElement.closest('style, script')) found.push(text);
      }
      return found;
    };
    const section = (title) => {
      const heading = docket.querySelector(`[data-header-text="${title}"]`);
      return heading ? lines(heading.parentElement) : [];
    };
    return { charges: section('Case Information'), outcomes: section('Dispositions'), everything: lines(document.body) };
  });
  await page.close();
  return sections;
}

/** Compares what the extension saved with the plain text. The text has "1. CHARGE" and then the outcome. */
function readingProblems(counts, { charges, outcomes }) {
  const problems = [];
  const listed = new Set(charges.filter((line) => /^\d+\.$/.test(line)).map((line) => parseInt(line, 10)));
  if (listed.size !== counts.length) problems.push(`the page lists ${listed.size} counts and the extension read ${counts.length}`);
  for (const count of counts) {
    const label = `count ${count.countNum}`;
    for (const [field, value] of Object.entries({
      description: count.description, statute: count.titleNum && count.sectionNum, class: count.offenseClass,
      'offense date': count.allegedOffenseDate, 'filed date': count.arrestCitationDate,
    })) if (!value) problems.push(`${label} has no ${field}`);

    const after = outcomes.flatMap((line, i) =>
      parseInt(line, 10) === count.countNum && oneLine(line).endsWith(oneLine(count.description)) ? [outcomes[i + 1] || ''] : []);
    const read = oneLine(count.offenseDisposition).replace(/^Plea: /, '').replace(/ ?\(Deferred Sentence\)$/, '');
    if (read && !after.includes(read)) problems.push(`${label} was read as "${read}", which the text doesn't show for it`);
    if (!read && after.length) problems.push(`${label} was read as pending, but the text shows: ${[...new Set(after)].join(' / ')}`);
    if (read && !count.dispositionDate) problems.push(`${label} has an outcome but no date`);
  }
  return problems;
}

const lookFor = {
  'phone number': /\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g,
  email: /[\w.+-]+@[\w.-]+\w/g,
  'web address': /\bhttps?:\/\/\S+/g,
  'street address': /\b\d+[A-Z]? (?:[NSEW]\.? )?[A-Z][\w']+(?: [A-Z][\w']+)? (?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Way|Court|Ct|Circle|Hill|Terrace|Place|Pl|Highway|Hwy)\b/g,
  'police agency': /\b(?:[A-Z][\w.]+ )+(?:PD|Police(?: Department)?|Sheriff(?:'s)?(?: Department)?|Barracks)\b|\bVSP\b/g,
  town: /\b(?:Barre|Montpelier|Burlington|South Burlington|Winooski|Colchester|Essex Junction|Milton|Shelburne|Williston|St\.? Albans|Swanton|Newport|St\.? Johnsbury|Lyndon(?:ville)?|Hardwick|Morrisville|Stowe|Middlebury|Vergennes|Brandon|Castleton|Fair Haven|Springfield|White River Junction|Hartford|Randolph|Brattleboro|Bellows Falls|Manchester|Northfield|Waterbury)\b/g,
  'case number the court could have used': /(?<![\w-])(?:\d{1,5}-\d{1,2}-\d{2}(?: [A-Z][A-Za-z]{2,3})?\b(?!-)|\d{2}-?(?:[A-Z]{2,3}|[a-z]{2})-?\d{3,6}\b)/g,
  'day the page was saved, which gives away how far the dates were moved': /\b[Aa]s of \d{1,2}\/\d{1,2}\/\d{4}\b/g,
  'ID number': /\b(?=(?:[\w-]*\d){5})[\w-]+\b/g,
};
// Not a problem: the made-up values from docket-scrub-instructions.md, and offense codes like 13V7559E
const fine = [
  /^[^0-8]*$/, /^802-555-01\d\d$/, /^person@example\.com$/, /^100 Sample Street$/, /^Sample Police Department$/i,
  /^9\d{3}-\d{1,2}-\d\d( \w+)?$/, /^\d\d-?[a-z]{2,3}-?9\d{4}$/i, /^as of 01\/02\/2026$/i, /^\d{4}-\d\d-\d\d$/, /^\d{1,2}V\d+\w*$/,
];

function privacyProblems(html, { everything }, counts) {
  const text = everything.join('\n');
  const statutes = counts.map((count) => count.sectionNum);
  const already = new Set();
  const found = Object.entries(lookFor).flatMap(([kind, pattern]) => {
    const hits = [...new Set(text.match(pattern) || [])].filter(
      (hit) => !fine.some((ok) => ok.test(hit)) && !statutes.includes(hit) && !already.has(hit)
    );
    hits.forEach((hit) => already.add(hit));
    return hits.length ? [`${kind}: ${hits.join(', ')}`] : [];
  });
  if (/<script|<iframe|<img|<!--/i.test(html)) found.push('scripts, pictures or hidden comments are still in the file');
  return found;
}

function namesIn({ everything }) {
  const names = everything.join('\n').match(/\b[A-Z][\w'’-]+, [A-Z][\w'’-]+(?: [A-Z][\w.'’-]*)*/g) || [];
  return [...new Set(names)].sort();
}

if (!files.length) {
  console.log('No dockets to check. Put saved dockets in sampleDocketHTML/unchecked, or name a file.');
  process.exit(1);
}

let toLookInto = 0;
let countsRead = 0;
await setup();
try {
  const popup = await openPage('popup.html');
  popup.on('dialog', (dialog) => dialog.accept());
  for (const file of files) {
    console.log(`\n${basename(file)}`);
    const html = readFileSync(file, 'utf8');
    const text = await readText(html);
    if (!text) {
      console.log('  READING  this page has no docket on it (nothing with the id "roa-content")');
      toLookInto++;
      continue;
    }
    if ((await savedCase(popup)).counts) await clearCase(popup);
    await addDocket(html);
    const { counts: person } = await savedCase(popup);
    const counts = person?.counts || [];
    countsRead += counts.length;
    console.log(`  ${person?.defName}, born ${person?.defDOB}${person?.defAddress ? '' : ', no address on the docket'}`);
    counts.forEach((c) =>
      console.log(
        `  ${c.countNum}. ${c.docketNum} ${c.county} | ${c.description} | ${c.titleNum} V.S.A. § ${c.sectionNum} ${c.offenseClass} | ` +
          `offense ${c.allegedOffenseDate} | ${c.offenseDisposition || 'pending'} ${c.dispositionDate || ''}${c.outstandingPayment ? ' | money owed' : ''}`
      )
    );
    const problems = [
      ...(counts.length ? readingProblems(counts, text) : ['the extension could not read this docket']).map((p) => `READING  ${p}`),
      ...privacyProblems(html, text, counts).map((p) => `PRIVACY  ${p}`),
    ];
    problems.forEach((problem) => console.log(`  ${problem}`));
    console.log(`  names    ${namesIn(text).join(' | ') || 'none'}`);
    toLookInto += problems.length;
  }
  if (popup.errors.length) console.log('\nErrors in the extension:', popup.errors);
} finally {
  await teardown();
}
console.log(`\n${files.length} dockets, ${countsRead} counts read. ${toLookInto ? `${toLookInto} things to look into, listed above.` : 'Nothing to look into.'}`);
process.exitCode = toLookInto ? 1 : 0;
