/*
 * Turns the made-up people in cases.mjs into pages: practice.html, which lists them, and one page
 * per docket in practice/. build.js runs this after it copies static/. Styles are in static/practice/.
 *
 * `npm run make-sample` writes the first docket to sampleDocketHTML/sample1.html as well. That one is
 * for the web: README.md links to it, and "Add From Page" reads it there.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { pathToFileURL } from 'url';
import { findType } from '../filing-types.mjs';
import { people } from './cases.mjs';
import { docketPage } from './docket-page.mjs';

/** '9101-5-12 Cncr' is at practice/9101-5-12-cncr.html */
export const practicePage = ({ caseNumber }) => `practice/${caseNumber.toLowerCase().replace(' ', '-')}.html`;
const oldSheetPage = (docket) => practicePage(docket).replace('.html', '-old-docket-sheet.html');

const firstLast = (name) => name.split(', ').reverse().join(' ');
const slashes = (date) => date.replace(/(\d+)-(\d+)-(\d+)/, '$2/$3/$1');

const statuteChapters = {
  '3-164': '007',
  '13-7041': '221',
  '18-4230a': '084',
  '32-1431': '017',
};
const act167 = 'https://legislature.vermont.gov/Documents/2020/Docs/ACTS/ACT167/ACT167%20As%20Enacted.pdf';

/** Links each citation to the Legislature's site. "former 13 V.S.A. § 7603(e)" isn't there any more, so it stays plain. */
export function linkLaw(text) {
  const link = (href, cite) => `<a href="${href}" target="_blank">${cite}</a>`;
  return text
    .replace(/(former )?(\d+) V\.S\.A\. § (\d+)([a-z]?)((?:\(\w+\))*)/g, (cite, former, title, section, letter) => {
      if (former) return cite;
      const chapter = title === '13' && /^76/.test(section) ? '230' : statuteChapters[`${title}-${section}${letter}`];
      if (!chapter) throw new Error(`Add the chapter that ${cite} is in to pages.mjs`);
      return link(`https://legislature.vermont.gov/statutes/section/${title.padStart(2, '0')}/${chapter}/${section.padStart(5, '0')}${letter}`, cite);
    })
    .replace('Act 167 of 2020, § 31', (cite) => link(act167, cite));
}

const bar = (content) => `
  <aside class="practice-bar">${content}
  </aside>`;

const intro = ({ name }) =>
  `<p><b>Practice docket.</b> ${firstLast(name)} is made up. Click the ExpungeVT icon at the top of Chrome, then <b>Add From Page</b>.</p>`;

function practiceBar(person, docket) {
  const others = person.dockets.filter((other) => other !== docket);
  return bar(`
    <img src="/images/logo-48.svg" alt="">
    ${intro(person)}
    ${others.map((other) => `<a href="/${practicePage(other)}">${person.name.split(', ')[1]}’s other docket</a>`).join('')}
    <a href="/practice.html">All practice dockets</a>`);
}

/** The case as docketPage() wants it. The old system's sheet goes with "Conversion Open", as on the portal. */
function docketFor(person, docket) {
  const events = docket.events.map(([date, title, note]) =>
    title === 'Conversion Open'
      ? [date, title, `Docket # ${docket.caseNumber} Case Name State vs. ${person.name} VTADS Module cr`, `/${oldSheetPage(docket)}`]
      : [date, title, note]
  );
  const address = [`${100 + people.indexOf(person)} Practice Lane`, 'Sampletown', 'VT', '05000'];
  return { ...person, ...docket, events, address };
}

const oldSheet = (person, { caseNumber, county, oldSheet: entries }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${caseNumber}, old docket sheet</title>
<link rel="icon" href="/images/icon_32x.png"><link rel="stylesheet" href="/practice/docket.css"></head><body class="old-sheet">${bar(`
    <img src="/images/logo-48.svg" alt="">
    <p><b>The old docket sheet.</b> On the portal, this opens as a PDF. Check it for unpaid fees and for when the sentence was completed.</p>
    <a href="/${practicePage({ caseNumber })}">Back to the docket</a>`)}
  <main>
    <h1>Vermont Superior Court<br>${county} Unit, Criminal Division</h1>
    <p>Docket No. ${caseNumber}</p>
    <p>State vs. ${person.name}</p>
    <table>${entries.map(([date, text]) => `
      <tr><td>${date}</td><td>${text}</td></tr>`).join('')}
    </table>
  </main>
</body></html>`;

function answerKey({ dockets }) {
  const rows = dockets.flatMap(({ caseNumber, counts, file, completed }) =>
    counts.map(({ description }, i) => {
      const petition = findType(file[i]);
      const needsDate = petition && petition.base !== 'SNC';
      return [caseNumber, `${i + 1}. ${description}`, petition?.label || 'No Filing', needsDate ? slashes(completed) : ''];
    })
  );
  // Leave out a column that would say the same thing in every row
  const columns = ['Docket', 'Count', 'Petition', 'Completed'].map((title, i) => ({ title, i }))
    .filter(({ title, i }) => (title !== 'Docket' || dockets.length > 1) && rows.some((row) => row[i]));
  return `<table>
          <tr>${columns.map(({ title }) => `<th>${title}</th>`).join('')}</tr>${rows.map((row) => `
          <tr>${columns.map(({ i }) => `<td>${row[i]}</td>`).join('')}</tr>`).join('')}
        </table>`;
}

const personCard = (person) => `
    <article class="plate">
      <h2>${person.situation}</h2>
      <p>${firstLast(person.name)}</p>
      <ul>${person.dockets.map((docket) => `
        <li><a href="/${practicePage(docket)}" target="_blank">${docket.caseNumber}</a> ${docket.county}</li>`).join('')}
      </ul>
      <details><summary>What to file, and why</summary>
        ${answerKey(person)}
        ${person.lesson.map((paragraph) => `<p>${linkLaw(paragraph)}</p>`).join('\n        ')}
      </details>
    </article>`;

const [themeSwitch] = readFileSync(new URL('../components/theme-switch.vue', import.meta.url), 'utf8').match(/<button.*<\/button>/s);

const listPage = () => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>ExpungeVT practice dockets</title>
<meta name="viewport" content="width=device-width">
<link rel="icon" href="/images/icon_32x.png"><script src="/theme.js"></script>
<link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/practice/list.css"></head><body>
  <header class="banner">
    <img src="/images/logo.svg" alt="" height="130">
    <h1>Practice dockets</h1>
    <p>Made-up people and cases, for trying ExpungeVT without a portal login</p>
    ${themeSwitch}
  </header>
  <main>
    <ol class="steps">
      <li>Open a docket below.</li>
      <li>Click the ExpungeVT icon at the top of Chrome, then <b>Add From Page</b>. If you don’t see the icon, click the puzzle piece and pin ExpungeVT.</li>
      <li>If the person has another docket, add it the same way.</li>
      <li>Choose a petition for each count, and type in the date the sentence was completed. Look for it in the docket’s Case Events, or in the PDF beside “Conversion Open” on an older case.</li>
      <li>Click <b>Petitions</b> to see what will print.</li>
      <li>Click <b>Clear All</b> before you start on someone else, and always before a real client.</li>
    </ol>
    <div class="people">${people.map(personCard).join('')}
    </div>
    <footer>
      <p>Have a login? Real dockets work the same way on the <a href="https://portal.vtcourts.gov/Portal" target="_blank">Vermont Judiciary Public Portal</a>.</p>
      <p>The suggestions here are for practice. They aren’t legal advice, and the law changes. The <a href="/disclaimer.html" target="_blank">Terms &amp; Conditions</a> cover these pages too.</p>
    </footer>
  </main>
</body></html>`;

export function writePracticePages(folder) {
  const write = (name, html) => writeFileSync(join(folder, name), html);
  mkdirSync(join(folder, 'practice'), { recursive: true });
  write('practice.html', listPage());
  for (const person of people) {
    for (const docket of person.dockets) {
      const head = '<link rel="icon" href="/images/icon_32x.png"><link rel="stylesheet" href="/practice/docket.css">';
      write(practicePage(docket), docketPage(docketFor(person, docket), { head, above: practiceBar(person, docket) }));
      if (docket.oldSheet) write(oldSheetPage(docket), oldSheet(person, docket));
    }
  }
}

/** The first docket as one file that needs nothing else, for sampleDocketHTML/ */
export function webSample() {
  const [person] = people;
  const styles = readFileSync(new URL('../static/practice/docket.css', import.meta.url), 'utf8');
  return docketPage(docketFor(person, person.dockets[0]), { head: `<style>${styles}</style>`, above: bar(intro(person)) });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  writeFileSync(new URL('../../sampleDocketHTML/sample1.html', import.meta.url), webSample());
}
