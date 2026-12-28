# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

ExpungeVT is a **Manifest V3 Chrome extension** used by Vermont attorneys generally (built in collaboration with Vermont Legal Aid) to auto-generate printable criminal-record expungement/sealing petitions. It scrapes case data from Vermont court docket pages, lets the attorney correct/enter data, then renders print-ready petitions grouped by county (and optionally by docket).

**All extension code lives in [extensionDirectory/](extensionDirectory/).** Run every command below from that folder, not the repo root.

## Commands

```bash
cd extensionDirectory

# Install — plain `npm install` HANGS: the puppeteer devDep downloads Chromium
# (~150MB) and stalls behind proxies. For build-only work, skip it:
PUPPETEER_SKIP_DOWNLOAD=true npm install

# Build → outputs the unpacked extension into build/
npm run build            # runs `node build.js` (esbuild). Won't hang; puppeteer isn't a runtime dep.

# Format
npm run pretty-up        # prettier --write over js/html/css
npm run pretty-check

# Tests — unit tests plus puppeteer e2e, which loads build/ into headless Chrome
npm test                 # requires a prior `npm run build` AND puppeteer's Chromium installed
                         # (or set PUPPETEER_EXECUTABLE_PATH to a Chrome for Testing)
npm run test:unit        # just the petition list and waiting periods; no browser or build needed
# The browser tests never reach GitHub: openPage in test-utils.mjs answers for it, or refuses
# Read dockets with the built extension: lists what it found, misreadings and leftover personal details
npm run check-dockets -- ../sampleDocketHTML/unchecked/*.html
# Single test (mocha --grep):
node ./node_modules/mocha/bin/mocha.js --require mocha-fixtures.mjs --config .mocharc.js test/e2e/html-sample.spec.mjs --grep "checkbox"
```

- Node **22.12 or newer** (per README).
- There is **no watch mode** — `build:watch` is a TODO stub. Re-run `npm run build` after each change, then click reload on the extension card at `chrome://extensions`.
- To load in Chrome: `chrome://extensions` → Developer mode → **Load unpacked** → select `extensionDirectory/build/`.

## Build system

- The real bundler is **esbuild**, configured inline in [build.js](extensionDirectory/build.js). `webpack.config.js` is legacy/unused — ignore it.
- Entry points bundled: `background.js`, `store.mjs`, `index.js`, `manage-counts.js`, `payload.js`, `filings.js`, `saveFile.js`, `guide.js`.
- It empties `build/` first, except `node_modules`. After `static/`, it writes the practice dockets ([practice/pages.mjs](extensionDirectory/practice/pages.mjs)), then copies [guide/](guide/) and `package-lock.json`, so the packages that ship are the versions in the lock file.
- Source of truth vs. generated output:
  - Edit source in `extensionDirectory/` and static assets (manifest, `*.html`, images) in [extensionDirectory/static/](extensionDirectory/static/).
  - **Never edit `extensionDirectory/build/`** — it is regenerated on every build (esbuild bundles + `static/` is copied in).
- `build.js` also fires `npm install --omit=dev` inside `build/` as a fire-and-forget post-step to populate production deps.

## Architecture — the data flow

This is a plain-JS extension where **Vue 3 is used only as a templating engine** (do not treat it as a typical Vue SPA). State lives in **two layers**: a Pinia store ([store.mjs](extensionDirectory/store.mjs), `useDataStore`) and `chrome.storage.local` — keep them in mind together when tracing data. Every change is saved as it's typed, but only by the page in front. The others then load it (`detectChangesInChromeStorage` in [utils.js](extensionDirectory/utils.js)). The page in front must never reload its own saves, because an older value can land on top of what was typed since. [saving.spec.mjs](extensionDirectory/test/e2e/saving.spec.mjs) tests this.

1. **[background.js](extensionDirectory/background.js)** — the MV3 service worker. Uses `declarativeContent` to decide which pages show the extension icon (the VT court portals, the demo site, local files, new tabs). Clears `chrome.storage.local` on browser startup.

2. **[payload.js](extensionDirectory/payload.js)** — injected into the docket page as a content script. Reads the raw docket HTML (`#roa-content`) based on `window.location.hostname`, wraps it in a `docketData` object, and `chrome.runtime.sendMessage`s it back. It's a dumb grabber — parsing happens elsewhere.

3. **[popup.js](extensionDirectory/popup.js)** — the brain. Listens for the payload message, parses raw docket HTML into `PetitionerInfo` + count objects (`getOdysseyPetitionerInfo`), **merges** with previously-saved counts (dedupes by count `uid`, prompts to confirm on defendant-name mismatch), and persists the result to `chrome.storage.local` under `counts`/`responses`.

4. **Three UI surfaces** for the case, each its own bundle that mounts a Vue app reading from Pinia + `chrome.storage`:
   - **Popup** — [index.js](extensionDirectory/index.js) → `popup.js` + [components/popup.vue](extensionDirectory/components/popup.vue). Dashboard, terms acceptance, preparer/settings.
   - **Manage Counts** — [manage-counts.js](extensionDirectory/manage-counts.js) → [components/manage-counts.vue](extensionDirectory/components/manage-counts.vue). Editable form over the parsed data.
   - **Petitions/Filings** — [filings.js](extensionDirectory/filings.js) → [components/filings.vue](extensionDirectory/components/filings.vue). Print view of petitions grouped by county/docket, with a side-nav.

   The **Guide** button opens a page of its own, which never touches the case: [guide.js](extensionDirectory/guide.js) → [components/guide.vue](extensionDirectory/components/guide.vue).

   Every page shares one look: [theme.css](extensionDirectory/static/theme.css) (colors, fonts, the bar, buttons) and [theme.js](extensionDirectory/static/theme.js) (light or dark; light until someone switches). `theme.css` loads last. Petitions (`.page`) stay white on screen in both modes, and nothing about the mode may change what prints. [theme.spec.mjs](extensionDirectory/test/e2e/theme.spec.mjs) tests this.

5. **Save/Load case files** — [saveFile.js](extensionDirectory/saveFile.js) serializes all data into a **Base64-obfuscated, self-contained HTML file** (title `ExpungeVT Case Record`) the user downloads. Re-opening that file in Chrome routes through the `expungeVtRecord` branch in `payload.js`/`popup.js` to restore state. This is why the `downloads` permission exists and why `payload.js` handles the `file://` case.

## Domain concepts

- **Odyssey** = the VT Judiciary Public Portal (Tyler Technologies). Two live hostnames handled: `portal.vtcourts.gov` and `publicportal.courts.vt.gov`. `htmlpreview.github.io`/`localhost` are the demo/dev paths that reuse the Odyssey parser. Older "VCOL" references are legacy.
- **Counties**: petitions are organized by Vermont's 14 counties, each with a court code (e.g. `Ancr`=Addison, `Cncr`=Chittenden). The county-code ↔ county-name maps live in [popup.js](extensionDirectory/popup.js).
- **Counts / dockets**: a docket contains counts; counts carry a `uid` used for dedup when merging multiple scrapes for the same petitioner. Each docket gets its own petition, never combined with another. Counts on one docket that ask for the same relief share a petition.
- **Practice dockets**: made-up people and cases in [practice/cases.mjs](extensionDirectory/practice/cases.mjs), shown by the extension's own `practice.html`. Chrome won't run `payload.js` on extension pages, so `addDocketCounts` in popup.vue reads them itself. The guide's **Sample petitions** button opens `filings.html?sample`, which shows the first person's petitions and must never save anything.
- **Online file**: every installed copy, including old versions, reads `config/adminConfig.json` from the `master` branch of the public repo `codeforbtv/expungeVT-admin` as soon as it opens. It holds the first screen's message, dated announcements, letter text and court phone numbers. A push there goes live for everyone at once. The letter falls back on the copy in [online-copy.json](extensionDirectory/static/online-copy.json), so update that too when the wording or a number changes.
- **Guide**: the instructions for users are the Markdown files in [guide/](guide/), listed in `Contents.md`. The extension reads them from this repo's `master` branch ([guide-text.mjs](extensionDirectory/guide-text.mjs)), so **a change merged to `master` goes live for everyone within minutes, with no store release**. Each release carries a copy for when GitHub can't be reached. Every version from 6.0 on reads the same guide, so say so if something needs a newer one. Its law pages say when they were last checked. Only made-up cases go in its pictures. [guide-to-wiki.yml](.github/workflows/guide-to-wiki.yml) copies it to the GitHub wiki on every change, so never edit the wiki itself.
- **Text from outside** (dockets, case files, the online file, the guide) must never be treated as HTML or as a link without a check. [outside-text.spec.mjs](extensionDirectory/test/e2e/outside-text.spec.mjs) and [guide.spec.mjs](extensionDirectory/test/e2e/guide.spec.mjs) test this on every page.
- **Settings or case?** Settings belong to the office and carry over to every client (`settings`, in `localStorage`). Anything a client decides, such as e-mail consent, belongs to the case (`responses`), so it's saved with it and never reaches the next client.
- **The fee waiver's sworn statement** ends with the exact words of 4 V.S.A. § 27b, which replace a notary. Don't reword it.
- **Petition types** are listed once, in [filing-types.mjs](extensionDirectory/filing-types.mjs): codes, menu labels, titles, statutes, checkout headings. Menus, petitions and the checkout sheet all read it. Never rename a code, because saved case files contain them.
- **Act 60 of 2025** made sealing the usual relief as of July 1, 2025. Waiting periods and the on-screen notes are in [eligibility.mjs](extensionDirectory/eligibility.mjs). Expungement under the prior law is offered only when a setting is turned on (`allowPriorLaw`, off by default), and the notes about it must never print.
- **Petitions** all use [petition-body.vue](extensionDirectory/components/filings/petition-body.vue), which follows the court's forms 200-00129 and 200-00130.
- **Printed margins** are part of the page (`.page-top`, `.page-bottom` and the padding in [filings.css](extensionDirectory/static/filings.css)), and `@page` has none. That's what keeps Chrome's own date, web address and page number off a filing, unless someone's Chrome remembers Custom margins (the guide says what to do). [printing.spec.mjs](extensionDirectory/test/e2e/printing.spec.mjs) tests this.
- Test dockets live in [sampleDocketHTML/](sampleDocketHTML/). `unchecked/` is ignored by git and may hold real people's information: never commit, upload or quote it. Public samples are invented, never scrubbed from a real case. `sample1.html` is generated from the practice dockets (`npm run make-sample`).
- [clinicDocs/](clinicDocs/) holds the court's blank forms, current and historical (reference only, unused by code). Its [README](clinicDocs/README.md) says what each one is.

## Release / gotchas

- A release requires bumping the version in **both** [extensionDirectory/package.json](extensionDirectory/package.json) and [extensionDirectory/static/manifest.json](extensionDirectory/static/manifest.json) (currently 6.0, shown to users as "VI"), then `npm run build` and `npm run zip` for the Chrome Web Store (see [extensionDirectory/README.md](extensionDirectory/README.md)).
- The store page's text and pictures can only be changed by hand. [store-page.md](logo/chrome-web-store/store-page.md) is the record of what it says.
- `externally_connectable` in the manifest lists only our own store ID. That shuts out every website and other extension without the warning Chrome gives for an empty list.
- `version_name` in the manifest marks a test version (Chrome shows it instead of the number). Remove it when releasing. See [extensionDirectory/README.md](extensionDirectory/README.md) for sharing a test version.
- [filings.vue](extensionDirectory/components/filings.vue) and [manage-counts.vue](extensionDirectory/components/manage-counts.vue) have CRLF line endings. Keep them, or the whole file shows up as changed.
- **Everything on `master` is on the public GitHub Pages site**, the root [README.md](README.md) and the guide included — keep it public-appropriate.
