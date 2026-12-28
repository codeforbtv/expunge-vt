# Turning a real docket into a test docket

**These are for testing on your own computer. Never commit, share or publish one, even after scrubbing.** The gaps between the dates, the dollar amounts and the mix of charges are still real, so someone with a portal login could work out whose case it is. The samples that the public sees are invented from scratch, in [cases.mjs](../extensionDirectory/practice/cases.mjs).

## For the person at the keyboard

1. Log in to the [Vermont Judiciary portal](https://portal.vtcourts.gov/Portal) and open a docket. Use the icon at its top right to open it in its own tab.
2. Give this whole file to Claude in that browser and tell it which tabs to do.
3. Move the files it downloads into `sampleDocketHTML/unchecked/`, and leave them there. Git ignores that folder. The rest of this repository is public.
4. In `extensionDirectory`, run `npm run check-dockets` to compare what the extension reads with what each page says. It also lists anything the scrubbing may have missed.

Claude sees the real docket while it does this. Use public dockets only, never one that is sealed, expunged, juvenile or confidential.

**Dockets worth having**, a few from each line if you can:

- a misdemeanor plea with a sentence or probation, and a felony one
- a conviction with other counts dismissed in the same deal
- everything dismissed, and an acquittal
- a DUI, a deferred sentence, and a case that went to diversion
- a docket with 10 or more counts, or an amended charge
- fines or restitution still owed
- one person with cases in two or more counties
- old case numbers (`123-4-12 Cncr`) and new ones (`21-CR-01234`)

---

## For Claude

Make a copy of each open docket that tells nobody who the case is about, but that still looks like the portal and that a docket-reading Chrome extension still reads as a real docket.

- Work only on the dockets already open. Don't log in, search the portal or open other cases.
- If a docket is marked sealed, expunged, juvenile or confidential, stop and say so.
- Never put a real name, number, address or date in the file, its name or your summary. The same goes for the two numbers you pick below.

### Change these, everywhere they appear

| What | Change it to |
| --- | --- |
| Defendant's name, nicknames and aliases, including in the case title and event notes | One made-up name, the same on all of that person's dockets |
| Prosecutors, defense attorneys, judges, clerks, officers, probation staff | A different made-up name for each |
| Victims, witnesses, family, employers, businesses, schools | A made-up name, or cut the sentence |
| **Every** date, including date of birth | Moved earlier by the same number of days (see below). The exception is "Balance Due as of", which shows today's date and gets a fixed one |
| Case numbers, including related cases | A random number in the same style, in the 9000s or 90000s. Anyone can look up a real one, and the court never gets that high, so it can't be a stranger's case either |
| County, court code, towns, street addresses | A different county and code (see below); made-up street and town |
| Phone, email, driver's license, police control number, ticket, warrant, receipt and other ID numbers | Made-up values |
| Police agencies | Sample Police Department |
| Race, gender, height, weight | Not listed |
| Anything else in the notes that could point to one person (health, immigration, an unusual event) | Cut it. If the charges alone could (many counts of something rare, a case in the news), say so in your summary |

### Dates

Pick one number between 200 and 900 for each person, not close to 365 or 730. Move **every** date on **all** of that person's dockets earlier by that many days, date of birth included. The gaps between offense, plea, disposition and sentence, and the person's age at the time, then stay true. The extension's rules depend on both.

### Counties

Pick a second number, from 1 to 13, for each person: how many places down the list of counties to move. Pick it at random, not from the first number, or the county would give the dates away.

### Leave these exactly as they are

- Charge names, statutes, `MIS`/`FEL`, count numbers and dollar amounts
- Plea and disposition wording ("Dismissed by State", "Plea Guilty by Waiver")
- Notes about sentence, probation, deferred sentence, diversion, restitution, sealing or expungement. Change only the names, dates and numbers inside them
- The page's look, layout, section titles and labels

### Steps

1. If the docket has a button to show all of its data, click it, so nothing is missing.
2. Read the page. In the script below, fill in `daysEarlier`, `countiesDown` and `swap`. List first, middle and last names separately, and suffixes like IV, so they are caught in any order. The script changes dates, case numbers, counties, addresses, phones, emails and ID numbers by itself, but not a date without a year ("NOH 8/15"). Add those to `swap` too.
3. Run it with `save: false`. It returns all the text left in the copy. Read every line. Add anything that could still identify someone to `swap`, and run it again until nothing is left.
4. Run it with `save: true` to download the file.
5. Finish with the file names and one line each on what kind of case it is, with no real details.

If the page doesn't match what the script expects, adjust the script but keep to the rules above. If you were given a saved page instead of a tab, follow the same rules. Keep only the docket (`#roa-content`), the top bar (`#roa-toolbar`), the side menu (`.roa-sidenav`) and the page's styling.

```js
(() => {
  const settings = {
    save: false, // false: show what's left. true: download the file.
    file: 'person-a-1', // person-a-1, person-a-2, person-b-1. No real name, number or date.
    daysEarlier: 0, // one number per person, 200 to 900
    countiesDown: 0, // another number per person, 1 to 13, picked separately
    swap: {
      // 'real text': 'made-up text'. Use the same list for all of this person's dockets.
      // An empty made-up text cuts the real text out.
    },
  };

  const { save, file, daysEarlier, countiesDown, swap } = settings;
  if (!(daysEarlier >= 200 && daysEarlier <= 900)) return 'Set daysEarlier to a number from 200 to 900.';
  if (!(countiesDown >= 1 && countiesDown <= 13)) return 'Set countiesDown to a number from 1 to 13.';

  const find = (doc) =>
    doc.getElementById('roa-content') ||
    [...doc.querySelectorAll('iframe')]
      .map((frame) => (frame.contentDocument ? find(frame.contentDocument) : null))
      .find(Boolean);
  const docket = find(document);
  if (!docket) return 'No docket on this page. Open the docket in its own tab first.';

  // Copy the docket with its top bar and side menu, so it still looks like the portal. Leave out the rest of
  // the page, and drop links, scripts, pictures and comments.
  const portal = docket.ownerDocument;
  const page = document.implementation.createHTMLDocument('Sample docket');
  page.documentElement.className = portal.documentElement.className;
  const copy = page.importNode(portal.body, true);
  page.body.replaceWith(copy);
  const parts = [...copy.querySelectorAll('#roa-content, #roa-toolbar, .roa-sidenav')];
  copy.querySelectorAll('*').forEach((el) => parts.some((part) => part.contains(el) || el.contains(part)) || el.remove());
  copy
    .querySelectorAll('script, style, link, iframe, object, svg, img, noscript, template, input, md-menu')
    .forEach((el) => el.remove());
  // Keep only what the look depends on and what the extension reads
  const keep = /^(id|class|style|colspan|(layout|flex)[a-z-]*|label|ng-if|data-header-text)$/;
  [copy, ...copy.querySelectorAll('*')].forEach((el) =>
    [...el.attributes].forEach((a) => keep.test(a.name) || el.removeAttribute(a.name))
  );
  const nodes = (type) => {
    const walker = document.createTreeWalker(copy, type);
    const found = [];
    while (walker.nextNode()) found.push(walker.currentNode);
    return found;
  };
  nodes(NodeFilter.SHOW_COMMENT).forEach((comment) => comment.remove());

  // Fields with a known place on the page
  const fill = (selector, text) => copy.querySelectorAll(selector).forEach((el) => (el.textContent = text));
  copy.querySelectorAll('[ng-if^="::party."]').forEach((el) => {
    if (!/Address|DateOfBirth|DriversLicense/.test(el.getAttribute('ng-if'))) el.textContent = 'Not listed';
  });
  fill('[ng-if="::address.AddressLine1"]', '100 Sample Street');
  fill('[ng-if="::address.AddressLine2"], [ng-if="::address.AddressLine3"]', 'Apt 1');
  fill('[ng-if="::address.City"]', 'Sampletown,');
  fill('[label="Agency:"] .roa-value', 'Sample Police Department');
  fill('[label="Control #:"] .roa-value', '99999999');

  // Dates, case numbers, counties and other numbers, wherever they turn up
  const codes = { Addison: 'An', Bennington: 'Bn', Caledonia: 'Ca', Chittenden: 'Cn', Essex: 'Ex', Franklin: 'Fr', 'Grand Isle': 'Gi',
    Lamoille: 'Le', Orange: 'Oe', Orleans: 'Os', Rutland: 'Rd', Washington: 'Wn', Windham: 'Wm', Windsor: 'Wr' };
  const counties = Object.keys(codes);
  const newCounty = (name) => counties[(counties.indexOf(name) + countiesDown) % 14];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const two = (n) => String(n).padStart(2, '0');
  // Random, and higher than the court ever reaches in a year. The same case gets the same number throughout the page.
  const madeUp = new Map();
  const newNumber = (real, lowest) => {
    if (!madeUp.has(real)) madeUp.set(real, lowest + Math.floor((Math.random() * lowest) / 9));
    return madeUp.get(real);
  };
  const century = (y) => (y.length === 4 ? +y : +y > 30 ? 1900 + +y : 2000 + +y);
  const earlier = (y, m, d) => {
    const t = new Date(Date.UTC(century(String(y)), m - 1, d - daysEarlier));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  };
  const patterns = [
    // The balance line shows the day the page was saved. Moved like the rest, it would give away how far they moved.
    ['([Aa]s of\\s+)\\d{1,2}\\/\\d{1,2}\\/\\d{4}\\b', (asOf) => `${asOf}01/02/2026`],
    // 2012-01-05 also looks like an old case number, so this goes first. A case number has a court code after it.
    [`((?:19|20)\\d{2})-(\\d{2})-(\\d{2})\\b(?!\\s+(?:${Object.values(codes).join('|')})[A-Za-z]{1,2}\\b)`, (y, m, d) => {
      const t = earlier(y, +m, +d);
      return `${t.y}-${two(t.m)}-${two(t.d)}`;
    }],
    [`(\\d{1,5})-(\\d{1,2})-(\\d{2})(?:(\\s+)(${Object.values(codes).join('|')})([A-Za-z]{1,2}))?\\b(?!-)`, (n, m, y, gap, code, court) => {
      const t = earlier(y, +m, 15);
      const county = counties.find((name) => codes[name] === code);
      return `${newNumber(`${n}-${m}-${y}`, 9000)}-${t.m}-${two(t.y % 100)}` + (code ? gap + codes[newCounty(county)] + court : '');
    }],
    // 21-CR-01234, or 21cr01234 as clerks sometimes type it
    ['(\\d{2})(-?)([A-Z]{2,3}|[a-z]{2})(-?)(\\d{3,6})\\b', (y, dash, kind, dash2, n) =>
      two(earlier(y, 7, 1).y % 100) + dash + kind + dash2 + newNumber(`${y}-${kind.toUpperCase()}-${+n}`, 90000)],
    ['(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4}|\\d{2})\\b', (m, d, y) => {
      const t = earlier(y, +m, +d);
      return `${two(t.m)}/${two(t.d)}/${y.length === 4 ? t.y : two(t.y % 100)}`;
    }],
    [`(${months.map((m) => m.slice(0, 3)).join('|')})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, (m, d, y) => {
      const t = earlier(y, months.findIndex((name) => name.startsWith(m)) + 1, +d);
      return `${months[t.m - 1]} ${t.d}, ${t.y}`;
    }],
    [`(${counties.join('|')})\\b`, (name) => newCounty(name)],
  ];
  const cleanNumbers = (text) =>
    patterns
      .reduce(
        (parts, [source, change]) =>
          // text already changed sits in an array, so no later pattern touches it again
          parts.flatMap((part) => {
            if (Array.isArray(part)) return [part];
            const out = [];
            let from = 0;
            for (const hit of part.matchAll(new RegExp(`(?<![\\w-])${source}`, 'g'))) {
              out.push(part.slice(from, hit.index), [change(...hit.slice(1))]);
              from = hit.index + hit[0].length;
            }
            return [...out, part.slice(from)];
          }),
        [text]
      )
      .map((part) =>
        Array.isArray(part)
          ? part[0]
          : part
              .replace(/[\w.+-]+@[\w.-]+\w/g, 'person@example.com')
              .replace(/\(?\b\d{3}\)?[ .-]?\d{3}[ .-]\d{4}\b/g, '802-555-0100')
              .replace(/\b(?=(?:[\w-]*\d){5})[\w-]+\b/g, (id) => id.replace(/\d/g, '9'))
      )
      .join('');

  // Names and anything else in the swap list
  const swaps = Object.entries(swap).sort((a, b) => b[0].length - a[0].length);
  const escaped = (s) => s.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const swapNames = (text) =>
    swaps.reduce(
      (t, [real, madeUp]) =>
        t.replace(new RegExp(`(?<!\\w)${escaped(real)}(?!\\w)`, 'gi'), (hit) => (/^[^a-z]*[A-Z]{2}[^a-z]*$/.test(hit) ? madeUp.toUpperCase() : madeUp)),
      text
    );
  // A county heading stays a county, even if somebody's last name is Franklin.
  const heading = new RegExp(`^\\s*(${counties.join('|')})( Unit)?:?\\s*$`);
  const clean = (text) => cleanNumbers(heading.test(text) ? text : swapNames(text));

  nodes(NodeFilter.SHOW_TEXT).forEach((node) => (node.nodeValue = clean(node.nodeValue)));
  copy.querySelectorAll('[label]').forEach((el) => el.setAttribute('label', clean(el.getAttribute('label'))));

  // Checks: every name in the party list has a swap, and no real text is left
  const covered = (word) => swaps.some(([real]) => new RegExp(`(?<!\\w)${escaped(word)}(?!\\w)`, 'i').test(real));
  const names = [...docket.querySelectorAll('.roa-party-row .roa-text-bold')]
    .filter((el) => !el.querySelector('.roa-text-bold') && el.textContent.includes(','))
    .flatMap((el) => el.textContent.match(/[A-Za-z'’-]{3,}/g) || []);
  const missing = [...new Set(names)].filter((word) => !covered(word));
  if (missing.length) return 'Add these names to swap: ' + missing.join(', ');
  const everything = copy.outerHTML.replace(/\s+/g, ' ').toLowerCase();
  const left = swaps.map(([real]) => real.trim()).filter((real) => real.length > 2 && everything.includes(real.toLowerCase()));
  if (left.length) return 'Still in the copy, maybe inside another word: ' + left.join(', ');

  if (!save) {
    const text = nodes(NodeFilter.SHOW_TEXT).map((node) => node.nodeValue.replace(/\s+/g, ' ').trim()).filter(Boolean);
    return [...new Set(text)].join('\n');
  }
  // The styling this docket uses. Its icons come from a font that isn't copied, so hide them.
  const isUsed = (selector) => {
    try {
      return Boolean(page.querySelector(selector.replace(/::?(?!not\b)[\w-]+(\([^()]*\))?/g, '')));
    } catch {
      return true;
    }
  };
  const usedRules = (rules) =>
    [...rules]
      .map((rule) => {
        if (rule.selectorText) return isUsed(rule.selectorText) ? rule.cssText : '';
        return rule.media ? `@media ${rule.media.mediaText} {\n${usedRules(rule.cssRules)}\n}` : '';
      })
      .filter(Boolean)
      .join('\n');
  const styling = [...portal.styleSheets].map((sheet) => {
    try {
      return usedRules(sheet.cssRules);
    } catch {
      return ''; // added by another extension
    }
  });
  const style = page.createElement('style');
  style.textContent = [...styling, 'md-icon { visibility: hidden; }'].join('\n').replace(/url\([^)]*\)/g, 'none');
  const charset = page.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  page.head.prepend(charset);
  page.head.append(style);

  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`<!DOCTYPE html>\n${page.documentElement.outerHTML}\n`], { type: 'text/html' }));
  link.download = `${file}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  return `Saved ${file}.html`;
})();
```
