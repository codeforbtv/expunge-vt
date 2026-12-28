import { expect } from 'chai';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import puppeteer from 'puppeteer';

// The tests use the built extension, so run `npm run build` first
const extensionDir = fileURLToPath(new URL('./build', import.meta.url));
const popup = 'popup.html';

// Selectors
const addEdit = '::-p-text(Add/Edit)';
const checkbox = '.checkmark';
const code4btvLogo = '#code4btv';
const legalAidLogo = '#legal-aid';
const actLogo = '.act-image';
const name = '//label[contains(.,"Name")]/input';
const viewPetitions = '::-p-text(View Petitions)';

export async function setup(args = []) {
    global.browser = await puppeteer.launch({
        headless: 'new',
        args: [
            `--disable-extensions-except=${extensionDir}`,
            `--load-extension=${extensionDir}`,
            ...args
        ]
    });

    const extension = await global.browser.waitForTarget(
        target => target.type() === 'service_worker'
    );

    global.url = extension.url().match(/([^\/]*\/){1,3}/)[0];

    // Puppeteer 20 numbers the messages to each page separately, so a late error from a page that just
    // closed can be taken for the browser's. Start the browser's own numbers past any page's.
    await Promise.all(Array.from({ length: 3000 }, () => global.browser.version()));
}

export async function teardown() {
    await global.browser.close();

    global.browser = undefined;
    global.url = undefined;
}

export async function actLogoHasDimensions(page) {
    await imageHasDimensions(page, actLogo);
}

export async function clickAddEdit(page) {
    let selector = await page.waitForSelector(addEdit);
    const currentTarget = await page.target();
    await selector.click();
    const nextTarget = await global.browser.waitForTarget(target => target.opener() === currentTarget);
    return nextTarget.page();
}

export async function clickCheckbox(page) {
    let selector = await page.waitForSelector(checkbox);
    await selector.click();
}

export async function code4btvLogoHasDimensions(page) {
    await imageHasDimensions(page, code4btvLogo);
}

export async function clickViewPetitions(page) {
    let selector = await page.waitForSelector(viewPetitions);
    await selector.click();
}

export async function legalAidLogoHasDimensions(page) {
    await imageHasDimensions(page, legalAidLogo);
}

export async function imageHasDimensions(page, selector) {
    let { height, width } = await page.evaluate(async (selector) => {
        let result = document.querySelector(selector);
        await result.decode(); // wait for it to load
        return {
            height: result.naturalHeight,
            width: result.naturalWidth
        }
    }, selector);
    expect(height).to.be.above(0);
    expect(width).to.be.above(0);
}

export async function replaceTextInName(page, str) {
    await page.goto(`https://developer.mozilla.org`)
    let [selector] = await page.$x(name);
    // let currentValue = await page.evaluate(x => return x.value, selector);
    await selector.click();
    for (let characters = 0; characters < currentValue; characters++) {
        await page.keyboard.press('Backspace');
    }
    await page.keyboard.type(str);
}

export async function openPopupInNewPage(browser) {
    let page = await browser.newPage();
    await page.goto(`${global.url}/${popup}`, {
        waitUntil: 'domcontentloaded',
    });
    return page;
}

/**
 * Opens one of the extension's pages and switches to it. Errors on the page are collected in
 * page.errors. With several open, use page.bringToFront() to switch: only the front one saves.
 * GitHub can't be reached from the page, except for what is given here.
 * @param {object} online      The online file, adminConfig.json
 * @param {object} guide       The files in the guide folder, by name
 * @param {function} before    Runs in the page before its own scripts, with beforeArg
 */
export async function openPage(name, { online, guide, before, beforeArg } = {}) {
    const page = await global.browser.newPage();
    page.errors = [];
    page.on('pageerror', (error) => page.errors.push(error.message));
    if (before) await page.evaluateOnNewDocument(before, beforeArg);
    await page.setRequestInterception(true);
    page.on('request', (request) => {
        const { host, pathname } = new URL(request.url());
        if (host !== 'raw.githubusercontent.com') return request.continue();
        const [files, file] = pathname.endsWith('/config/adminConfig.json')
            ? [online && { config: JSON.stringify(online) }, 'config']
            : [guide, pathname.split('/guide/')[1]];
        if (!files) return request.abort();
        const headers = { 'access-control-allow-origin': '*' };
        request.respond({ status: file in files ? 200 : 404, headers, body: files[file] ?? '' });
    });
    await page.setViewport({ width: 1400, height: 1000 });
    await page.goto(`${global.url}/${name}`, { waitUntil: 'load' });
    // checked on a timer, because a page that isn't in front doesn't draw
    await page.waitForFunction(() => document.querySelector('#filing-app, main').children.length > 0, { polling: 50 });
    await page.bringToFront();
    return page;
}

/** Puts a case straight into storage, as if it had been loaded and edited earlier. */
export async function saveCase({ person = {}, counts, responses = {}, settings = {} }) {
    const page = await openPage('disclaimer.html');
    const petitioner = {
        defName: 'Avery Samplewood',
        defDOB: '1986-03-14',
        defAddress: '100 Practice Lane\nSampletown, VT 05000',
        defEmail: 'avery@example.com',
        ...person,
    };
    await page.evaluate(async (saved, responses, settings) => {
        localStorage.setItem('localExpungeVTSettings', JSON.stringify(settings));
        await chrome.storage.local.clear();
        await chrome.storage.local.set({ counts: saved, responses });
    }, { ...petitioner, counts }, responses, settings);
    await page.close();
}

/** Empties the storage while the popup has a case open. The popup reloads itself, which this waits for. */
export async function clearCase(popup) {
    await Promise.all([popup.waitForNavigation(), popup.evaluate(() => void chrome.storage.local.clear())]);
}

export async function savedCase(page) {
    return page.evaluate(() => chrome.storage.local.get());
}

/** Runs the extension's own payload.js in an open page and returns the message it would send. */
async function runPayload(page) {
    await page.evaluate(() => {
        window.chrome = { runtime: { sendMessage: (data) => (window.sent = data) } };
    });
    await page.evaluate(readFileSync(`${extensionDir}/payload.js`, 'utf8'));
    return page.evaluate(() => window.sent);
}

/** Has another page send the message, since a page can't message itself, and waits for the open popup to save it. */
async function sendToPopup(message, savedLast, wait = 3000) {
    const sender = await openPage('disclaimer.html');
    await sender.evaluate((message, savedLast, wait) => new Promise((resolve) => {
        chrome.storage.onChanged.addListener((changes) => changes[savedLast]?.newValue && resolve());
        setTimeout(resolve, wait);
        chrome.runtime.sendMessage(message, () => void chrome.runtime.lastError);
    }), message, savedLast, wait);
    await sender.close();
}

/**
 * Loads a saved docket the way "Add From Page" does, with the popup already open. The page is served
 * offline as if it were the portal, payload.js reads it, and the popup parses what payload.js sends.
 * Returns the messages shown over the portal, if any. Say expectAdd: false for a page that adds nothing,
 * so this doesn't wait for it to be saved.
 */
export async function addDocket(html, { expectAdd = true } = {}) {
    const portal = await global.browser.newPage();
    const said = [];
    portal.on('dialog', (dialog) => { said.push(dialog.message()); dialog.accept(); });
    await portal.setRequestInterception(true);
    portal.on('request', (request) =>
        request.url() === 'https://portal.vtcourts.gov/docket'
            ? request.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
            : request.abort()
    );
    await portal.goto('https://portal.vtcourts.gov/docket', { waitUntil: 'domcontentloaded' });
    const message = await runPayload(portal);
    await portal.close();
    if (message) await sendToPopup(message, 'counts', expectAdd ? 3000 : 300);
    return said;
}

/**
 * Clicks Add From Page while one of the extension's own pages, such as a practice docket, is the
 * tab in front. The popup is in a tab of its own here, so it's told which tab that is.
 */
export async function addFromExtensionPage(popup, name) {
    const page = await global.browser.newPage();
    await page.goto(`${global.url}/${name}`, { waitUntil: 'load' });
    const tab = await page.evaluate(() => chrome.tabs.getCurrent());
    await popup.bringToFront();
    await popup.evaluate((tab) => {
        chrome.tabs.query = async () => [tab];
        window.added = new Promise((resolve) => {
            chrome.storage.onChanged.addListener((changes) => changes.counts?.newValue && resolve());
            setTimeout(resolve, 3000);
        });
    }, tab);
    await (await popup.waitForSelector('::-p-xpath(//button[contains(., "Add From Page")])')).click();
    await popup.evaluate(() => window.added);
    await page.close();
}

/** Clicks the Save button and returns the file it would have downloaded. */
export async function saveCaseFile(page) {
    await page.evaluate(() => {
        chrome.downloads.download = ({ url, filename }) => {
            window.download = fetch(url).then((file) => file.text()).then((html) => ({ filename, html }));
        };
    });
    await (await page.waitForSelector('::-p-xpath(//button[normalize-space()="Save"])')).click();
    return page.evaluate(() => window.download);
}

/**
 * Opens a case file from the disk and loads it the way "Load Case File" does, with the popup already open.
 * Say expectLoad: false for a file that the popup should turn down, so this doesn't wait for it to be saved.
 */
export async function loadCaseFile({ filename, html }, { expectLoad = true } = {}) {
    const folder = mkdtempSync(join(tmpdir(), 'expungevt-test-'));
    try {
        writeFileSync(join(folder, filename), html);
        const page = await global.browser.newPage();
        await page.goto(pathToFileURL(join(folder, filename)).href, { waitUntil: 'domcontentloaded' });
        const message = await runPayload(page);
        await page.close();
        await sendToPopup(message, 'responses', expectLoad ? 3000 : 300);
    } finally {
        rmSync(folder, { recursive: true });
    }
}
