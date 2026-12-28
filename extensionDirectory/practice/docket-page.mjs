/*
 * Builds a made-up docket page with the parts of the court portal's page that the extension reads,
 * nested and labeled the way the portal does it (checked against live pages in December 2026).
 * The practice dockets and the tests both use it. Its styles are in static/practice/docket.css.
 */
const idFor = (title) => title.toLowerCase().replace(/ /g, '-');

const section = (title, content, headerId = '') => `
  <section id="${idFor(title)}"><md-card>
    <md-toolbar class="roa-section-header" data-header-text="${title}" ${headerId && `id="${headerId}"`}><h1>${title}</h1></md-toolbar>
    <md-card-content class="roa-section-content">${content}</md-card-content>
  </md-card></section>`;

// The portal has a space between the label and the value. Version 5.1.3 can't read the dates without it.
const column = (label, value) => `
  <td><roa-charge-data-column label="${label}"><div class="roa-inline">
    <div class="roa-text-bold hide-gt-sm">${label}</div>
    <div>${value}</div>
  </div></roa-charge-data-column></td>`;

const event = (kind, date, content) => `
  <div class="roa-pad-bottom roa-event-${kind}-event"><ng-include><div class="roa-event-row">
    <div class="roa-event-date-col"><div><span>${date}</span></div></div>
    <div class="roa-event-content"><div>${content}</div></div>
  </div></ng-include></div>`;

const labeled = (label, value) => `<div label="${label}"><span class="roa-label">${label}</span> <span class="roa-value">${value}</span></div>`;

const addressLines = ([street, town, state, zip]) => `
  <div ng-if="::party.Addresses.length"><div class="ng-binding">${street}</div>
  <div><span class="ng-binding">${town},</span> <span class="ng-binding">${state}</span> <span class="ng-binding">${zip}</span></div></div>`;

/**
 * name:         'Last, First'
 * address:      ['100 Sample Street', 'Sampletown', 'VT', '05000']
 * counts:       [{ description, statute, degree, offenseDate, filedDate }]
 * pleas:        [{ date, counts: { 1: 'Guilty' } }]
 * dispositions: [{ date, counts: { 1: 'Guilty', 2: 'Dismissed by State' } }], one entry each
 * sentences:    [{ date, kind: 'Deferred Sentence', counts: [1], terms }]
 * events:       [[date, title, note, link to a PDF]], oldest first. The portal lists the newest first.
 * assessed, balance: '0.00'
 *
 * head and above are more HTML, for the page's <head> and for above the docket.
 */
export function docketPage(
  { caseNumber, county, name, dob, address, counts, pleas = [], dispositions = [], sentences = [], events = [], assessed, balance },
  { head = '', above = '' } = {}
) {
  const charge = (n) => `${n}. ${counts[n - 1].description}`;
  const rows = counts.map((count, i) => `
    <tr class="hide-xs hide-sm">
      <td><span>${i + 1}.</span></td><td><div><span>${count.description}</span></div></td><td></td>
      ${column('Statute', count.statute)}${column('Degree', count.degree)}
      ${column('Offense Date', count.offenseDate)}${column('Filed Date', count.filedDate)}
    </tr>
    <tr class="hide-gt-sm"><td>${i + 1}.</td><td>${count.description}</td></tr>`);
  const outcomes = [
    ...sentences.map((s) => event('sentence', s.date, `
      <span class="roa-text-bold"><span>${s.kind || 'Sentence'}</span></span>
      <div>${s.counts.map((n) => `<div class="roa-pad-bottom"><div class="roa-indent"><div>${charge(n)}</div></div></div>`).join('')}</div>
      ${s.terms ? `<p class="roa-indent-3">${s.terms}</p>` : ''}`)),
    ...dispositions.map((d) => event('criminal-disposition', d.date, `
      <span class="roa-text-bold">Disposition</span>
      ${Object.entries(d.counts).map(([n, decision]) => `<div>
        <div class="roa-indent"><div class="roa-outdent-first-line">${charge(n)}</div></div>
        <div class="roa-indent-3">${decision}</div></div>`).join('')}`)),
    ...pleas.map((p) => event('plea', p.date, `
      <span class="roa-text-bold">Plea</span>
      ${Object.entries(p.counts).map(([n, decision]) => `<div>
        <div>${name}</div><div class="roa-outdent-first-line">${charge(n)}</div>
        <div class="roa-indent-2">${decision}</div></div>`).join('')}`)),
  ];
  const decided = dispositions.map(({ date }) => date).pop();
  const filed = counts[0].filedDate;

  const sections = [
    section('Case Summary', `
      <div id="roa-header"><div>${county} Unit</div><div class="roa-header-title">Case Summary</div>
      <div><span></span><span>Case No.</span><span> ${caseNumber} </span></div></div>
      <div class="roa-caption"><div class="roa-text-bold">State vs. ${name}</div><div>§<br>§</div>
      <div>${labeled('Location:', `${county} Unit`)}${labeled('Filed on:', filed)}</div></div>`),
    section('Case Information', `
      <table class="roa-table"><thead><tr><th colspan="2">Offense</th><th></th><th>Statute</th><th>Degree</th><th>Offense Date</th><th>Filed Date</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>
      <div class="roa-case-status">${labeled('Case Type:', counts.some(({ degree }) => degree === 'FEL') ? 'Felony' : 'Misdemeanor')}
      ${labeled('Case Status:', decided ? `${decided} Disposed` : `${filed} Open`)}</div>`),
    section('Party Information', `<table><tbody>
      <tr class="roa-party-row"><td class="roa-text-bold"><div>Plaintiff</div></td><td><table><tbody><tr><td class="ng-binding roa-text-bold">State of Vermont</td></tr></tbody></table></td></tr>
      <tr class="roa-party-row"><td class="roa-text-bold"><div>Defendant</div></td><td>
        <table><tbody><tr><td class="ng-binding roa-text-bold">${name}</td></tr></tbody></table>
        ${address ? addressLines(address) : ''}${labeled('DOB:', dob)}</td></tr>
      </tbody></table>`, 'party-info'),
    events.length && section('Case Events', `<md-content>${[...events].reverse().map(([date, title, note, pdf]) => event('info', date, `
      ${pdf ? `<a class="roa-pdf" href="${pdf}" target="_blank">PDF</a>` : ''}<div>${title}</div>${note ? `<div class="roa-indent roa-note">${note}</div>` : ''}`)).join('')}</md-content>`),
    section('Dispositions', `<md-content>${outcomes.map((e) => `<div>${e}</div>`).join('')}</md-content>`),
    balance !== undefined && section('Financial Information', `
      <div class="roa-finance-case-fees">
        ${assessed ? `<div class="roa-finance-row"><div>Total Charges</div><div class="roa-text-right"><span>${assessed}</span></div></div>` : ''}
        <div class="roa-finance-row roa-text-bold"><div>Balance Due as of 01/02/2026</div><div class="roa-text-right"><span>${balance}</span></div></div>
      </div>`),
  ].filter(Boolean);
  const titles = sections.map((html) => html.match(/data-header-text="([^"]+)"/)[1]);

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${caseNumber}</title>${head}</head><body>${above}
  <nav class="roa-menu">${titles.map((title) => `<a href="#${idFor(title)}">${title}</a>`).join('')}</nav>
  <div class="roa-top-bar">${county} Unit: <span>${caseNumber}</span></div>
  <md-content id="roa-content">${sections.join('')}</md-content></body></html>`;
}
