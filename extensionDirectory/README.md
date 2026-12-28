# Developer Quickstart Guide

## Application Structure

From the user's perspective this extension can be divided as follows:

- **Extention Popup**: the popup shown when the user clicks on the extension icon in the browser.
- **Manage Counts Page**: an edit page offering the user a web form where they can manually edit the information used by the extension
- **Petition Page**: a read-only page that provides the user with a print-view of the petitions to be printed and a side navigation with summary information and links to each section
  - **Save**: downloads the case as a file that "Load Case File" can open later
  - **Settings**: allows user to set the preparer information and toggle the VLA logo & footer

## File Structure

From the developer's perspective all code for the chrome extension itself is found in `/extensionDirectory/`:

**Chrome Extention Boilerplate**

The following files are part of any extension. The `manifest.json` is effectively a configuration file for the extention, but generally these files aren't used much:

```
├── extensionDirectory
│   ├── manifest.json
│   ├── node_modules
│   ├── package-lock.json
│   ├── package.json
│   ├── images/
│   ├── background.js
│   ├── payload.js
│   ├── ...
```

**Chrome Extension "meat"**

These map to the 3 primary pieces of [Application Structure](#application-structure)

- popup.html/js/css runs the extension popup
- manage-counts.html runs the Manage Counts page
- filings.html/js/css runs the Petition page

```
├── extensionDirectory
│   ├── ...
│   ├── popup.css
│   ├── popup.html
│   ├── popup.js
│   ├── manage-counts.html
│   ├── filings.css
│   ├── filings.html
│   ├── filings.js
│   ├── ...
```

**Supporting Files**

The remaining files have various purposes:

- `components.js` holds the vue components (used only for rendering purposes)
- `csv.js` some helper functions for letting users download a csv
- `disclaimer.html` holds the Terms & Conditions
- `theme.css` and `theme.js` give every page the same look, in light or dark
- `guide.html/js/css` and `guide-text.mjs` show [the guide](#the-guide)
- `online-copy.json` is a copy of what the client's letter needs from [the online file](#the-online-file)

```
│   ├── ...
│   ├── components.js
│   ├── csv.js
│   ├── disclaimer.html
│   ├── guide.html
│   ├── online-copy.json
│   ├── theme.css
│   └── theme.js
```

## Supporting Libraries

- **Vue.js**: used as templating engine only - do not confuse this project with a typical vue app! We're just using vue to make the rendering a little cleaner.
- **Gumshoe & Smooth Scroll**: Just a couple packages to help with the navigation links on the Manage Counts page.
- **Bootstrap**: BS4 as a quick way to make things a little more pretty.

# Deploying this Chrome Extension

## Sharing a test version

1. Set `version_name` in `static/manifest.json`, for example `"Act 60 test 1.1"`. Chrome shows it on the extension's card in place of the version number.
2. Run `npm run build`, then `npm run zip`. It makes `ExpungeVT-<version_name>.zip` in the main folder of this repo.
3. Testers unzip it, then use **Load unpacked** on the folder. They should turn off the Chrome Store version while testing.

Before releasing, remove `version_name` and bump the version as described below.

## Publishing to the Chrome Store
[The docs explain this](https://developer.chrome.com/docs/webstore/publish/). After you've done this once though, this all you'll need to do the next time.

**Google's review can take a long time.** [Most take a few days, but some take a few weeks](https://developer.chrome.com/docs/webstore/review-process), and it's slower when a release asks for a new permission or changes a lot of code. So:

* Submit well before anyone needs it.
* Avoid new permissions. Besides the wait, [some turn the extension off for each user until they accept](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings).
* Put what you can in [the guide](#the-guide) and [the online file](#the-online-file). They're read from GitHub, so a change there is live in minutes and never waits for the store.

**Log in**

1. Go to the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Switch to the group publisher account (see below)
3. Click through to the ExpungeVT item

**Version bump**

1. Note the current version published in the developer dashboard
2. Pick the next appropriate [semantic version](https://semver.org/) (major.minor.bug), and put it in `static/manifest.json` and `package.json`
3. Remove `version_name` from `static/manifest.json`
4. Commit

**Pem key**

**Create your item's zip file** 
```
$ cd expunge-vt/extensionDirectory
$ npm run build
$ npm test
$ npm run zip
```
It makes `ExpungeVT-<version>.zip` in the main folder of this repo.

**Upload the zip file**

In the Developer Dashboard, click the 'Package' nav link on the left and pick out your zip file.

**Update the store page**

Its description and pictures have to be put in by hand. Copy them from [our record of the page](../logo/chrome-web-store/store-page.md), and keep that record up to date.

**Update the guide**

Check that it still matches, starting with the note at the top of its first page. Then say what changed in [What's New](../guide/Whats-New.md), which the first screen links to.

## The guide

The Guide button shows the Markdown files in [`guide/`](../guide/README.md). The extension reads them from this repo's `master` branch, so **a change is live a few minutes after it's committed to `master`**, with no new release. You can edit them right on GitHub.

* To add a page, list it in `Contents.md`, which is the menu.
* Every version from 6.0 on shows the same guide. If something needs a newer version, say which.
* Take pictures from the practice dockets, never a real case.
* Each release includes a copy, shown when GitHub can't be reached.
* The same pages are on [the project's website](https://codeforbtv.github.io/expunge-vt/guide/) and [the wiki](https://github.com/codeforbtv/expunge-vt/wiki). GitHub updates both by itself. Don't edit the wiki, because [the next update](../.github/workflows/guide-to-wiki.yml) replaces it.

## The online file

The first screen's message, dated announcements, the wording of the client's letter and the courts' phone numbers come from [`config/adminConfig.json`](https://github.com/codeforbtv/expungeVT-admin/blob/master/config/adminConfig.json) in another repo. A change there reaches everyone the next time they open the extension. If it changes the letter or a phone number, make the same change in `static/online-copy.json`, which is used when the online file can't be reached.

## Logo

Every size is made from a few drawings:

* `static/images/logo.svg`, with simpler ones for small sizes: `logo-48.svg`, `logo-32.svg` and `logo-16.svg`
* `static/images/letterhead.svg`: the plain scales and name on the client's cover letter, used when no other logo is set
* `../logo/expungevt-vi-*.svg`: the name with its edition number, for light and dark backgrounds

After changing one, run `npm run make-logos`. It takes a few seconds and updates:

* `static/images/icon_*.png`: the icons the extension uses
* `../logo/`: the logo from 16 to 1024 pixels, plus an SVG that works at any size, and pictures of the lettering
* `../logo/chrome-web-store/`: the store listing's icon and its two promo images, at [the sizes Google asks for](https://developer.chrome.com/docs/webstore/images)

The logo has two colors: `#FF6B3D` for the sun and `#1F2A37` for the scales. On a dark background its outlines are cream, `#FFF1DC`. The name is set in Alfa Slab One and the edition number in Black Ops One. Both fonts are in `static/fonts/` with their licenses.

The edition number comes from the version in `static/manifest.json` (6.0 is VI), and the tagline under it is the start of the manifest's `description`, up to the colon.

## Practice dockets

The people and cases are made up, in `practice/cases.mjs`, and each has a lesson on what to file and why. `npm run build` turns them into pages. To add one, copy an existing entry. The unit tests check that its case number is one the courts haven't reached, that its events are in order, and that every statute it cites can be linked.

`npm run make-sample` writes the first docket to `../sampleDocketHTML/sample1.html`, which the project's website links to.

The guide's **Sample petitions** button opens `filings.html?sample`: the first person's case, with the suggested petitions chosen. Nothing done on that page is saved, so it can't touch a case that's open.

## Tests

Run `npm run build` first, then `npm test`. The browser tests need a [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/). If Puppeteer's own didn't install, set `PUPPETEER_EXECUTABLE_PATH` to another one. Regular Chrome no longer loads extensions from the command line.

### Security alerts

GitHub lists known problems in the packages under [Security → Dependabot](https://github.com/codeforbtv/expunge-vt/security/dependabot). `npm audit --omit=dev` checks only what users install. `npm audit` adds the build and test tools.

`overrides` and `resolutions` in `package.json` move two packages that mocha uses, `glob` and `minimatch`, to fixed versions. Delete both once mocha asks for `glob` 14.0.6 and `minimatch` 11.0.8, or newer, by itself.

## The 'ExpungeVT' publisher account
This extension is deployed under a '[group publisher](https://developer.chrome.com/docs/webstore/group-publishers/)' account which provides a group account where we can grant new developers permission to publish changes to the chrome store. 

### How to add someone to the publisher account
_TODO_ - I forget how to do this. Next time we go through [the instructions](https://developer.chrome.com/docs/webstore/group-publishers/), let's document it here.

### Switching to the publisher acct
Simple, but hard to find: check the [top-right corner for a dropdown](https://developer.chrome.com/docs/webstore/group-publishers/) and switch from your user name to  `expungevt`. If it's not there, then you'll need to be added to the group.

## Next Steps

* Publish to the Chrome Web Store from GitHub instead of uploading a zip by hand, so every release can be traced to its branch and commit. The store's API (version 2) can upload and publish from a GitHub Action using a [service account](https://developer.chrome.com/docs/webstore/service-accounts).
* npm run build:watch works
* Fix images in components/popup.vue
* Create a eseparate components/filings.vue and somehow get filings.js to use the right app (filings Or popup) based on... presence of a div??
* Move shared code between components/popup.vue and components/filings.vue so its imported instead of duplicated
