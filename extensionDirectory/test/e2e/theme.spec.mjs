import { expect } from 'chai';
import { openPage, saveCase, setup, teardown } from '../../test-utils.mjs';

const count = {
  uid: 'a', guid: 'a', county: 'Windsor', docketNum: '9101-1-20', docketSheetNum: '9101-1-20 Wrcr', description: 'RETAIL THEFT',
  titleNum: '13', sectionNum: '2575', offenseClass: 'mis', offenseDisposition: 'Plea: Guilty', filingType: 'SCAdult',
  dispositionDate: '2020-08-27', isDismissed: false,
};
const pages = ['popup.html', 'filings.html', 'manage-counts.html', 'disclaimer.html', 'practice.html', 'guide.html'];

const mode = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const choose = (choice) => {
  if (location.protocol === 'chrome-extension:') localStorage.setItem('expungeVTTheme', choice);
};

/** Text that is hard to read against what's behind it: under 4.5 to 1, or 3 to 1 if it's large. Runs in the page. */
function hardToRead() {
  const parts = (color) => color.match(/[\d.]+/g).map(Number);
  const light = (color) =>
    parts(color).slice(0, 3).map((n) => (n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
      .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
  const behind = (el) => {
    while (el) {
      const { backgroundColor } = getComputedStyle(el);
      if ((parts(backgroundColor)[3] ?? 1) === 1) return backgroundColor;
      el = el.parentElement;
    }
    return 'rgb(255, 255, 255)';
  };
  return [...document.body.querySelectorAll('*')].filter((el) => {
    const words = [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
    if (!words || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || el.closest('option, :disabled')) return false;
    // The letters above a petition lie outside it, on the page's own background
    const under = el.closest('.document-meta-data') ? document.body : el;
    const { color, fontSize, fontWeight } = getComputedStyle(el);
    const [a, b] = [light(color), light(behind(under))].sort((x, y) => y - x);
    const large = parseFloat(fontSize) >= (fontWeight >= 700 ? 18.6 : 24);
    return (a + 0.05) / (b + 0.05) < (large ? 3 : 4.5);
  }).map((el) => `${el.className || el.tagName}: ${el.textContent.trim().slice(0, 40)}`);
}

describe('dark and light mode', () => {
  before(setup);
  after(teardown);
  beforeEach(async () => {
    await saveCase({ counts: [count], settings: { termsChecked: true } });
    const page = await openPage('disclaimer.html');
    await page.evaluate(() => localStorage.removeItem('expungeVTTheme'));
    await page.close();
  });
  afterEach(async () => {
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
  });

  it('starts out light, even on a computer in dark mode, and remembers what is chosen', async () => {
    const popup = await openPage('popup.html');
    await popup.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await popup.reload();
    expect(await mode(popup)).to.equal('light');

    await popup.click('.theme-switch');
    expect(await mode(popup)).to.equal('dark');
    await popup.reload();
    expect(await mode(popup)).to.equal('dark');
  });

  it('has a switch on every page that changes the other open pages too', async () => {
    const popup = await openPage('popup.html', { before: choose, beforeArg: 'light' });
    for (const name of pages) {
      const page = await openPage(name);
      const [before, now] = [await mode(popup), await mode(page)];
      expect(now, `${name} opens in the mode that was chosen`).to.equal(before);
      await page.click('.theme-switch');
      expect(await mode(page), `${name}'s switch`).to.not.equal(before);
      await popup.waitForFunction((before) => document.documentElement.dataset.theme !== before, { polling: 50, timeout: 3000 }, before);
      await page.close();
    }
  });

  for (const choice of ['light', 'dark']) {
    it(`is easy to read on every page in ${choice} mode`, async () => {
      for (const name of pages) {
        const page = await openPage(name, { before: choose, beforeArg: choice });
        expect(await mode(page)).to.equal(choice);
        expect(await page.evaluate(hardToRead), name).to.deep.equal([]);
        for (const guidePage of await page.$$eval('.guide article', (all) => all.map(({ id }) => id))) {
          await page.goto(`${page.url().split('#')[0]}#${guidePage}`);
          expect(await page.evaluate(hardToRead), guidePage).to.deep.equal([]);
        }
      }
      await saveCase({ counts: [], settings: { termsChecked: true } });
      const firstScreen = await openPage('popup.html', { before: choose, beforeArg: choice });
      expect(await firstScreen.evaluate(hardToRead), 'the first screen').to.deep.equal([]);
    });
  }

  it('keeps petitions white, and prints the same in both modes', async () => {
    const prints = [];
    for (const choice of ['light', 'dark']) {
      const page = await openPage('filings.html', { before: choose, beforeArg: choice });
      const paper = await page.$eval('.all-filings .page', (el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).colorScheme]);
      expect(paper).to.deep.equal(['rgb(255, 255, 255)', 'light']);
      await page.emulateMediaType('print');
      const petition = (await page.$$('.all-filings .page')).at(-1);
      prints.push(await petition.screenshot({ encoding: 'base64' }));
    }
    expect(prints[0] === prints[1], 'the same picture').to.equal(true);
  });
});

describe('the logo and the guide', () => {
  before(setup);
  after(teardown);
  afterEach(async () => {
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
  });
  const sources = (page) => page.$$eval('img', (images) => images.filter((image) => image.naturalWidth).map((image) => image.src.split('/').at(-1)));
  const guide = 'a[href="guide.html"][target="_blank"]';

  it('shows our partners’ logos, linked to their sites, on the first screen only', async () => {
    await saveCase({ counts: [] });
    const first = await openPage('popup.html');
    expect(await sources(first)).to.have.length(3);
    expect(await first.$$eval('img', (logos) => logos.map((logo) => logo.closest('a[target="_blank"]')?.href))).to.deep.equal([
      'https://codeforbtv.org/', 'https://www.vtlegalaid.org/', 'https://www.civictechnologists.org/',
    ]);
    await saveCase({ counts: [count] });
    const popup = await openPage('popup.html');
    expect(await sources(popup)).to.deep.equal(['logo-48.svg']);
  });

  it('has our logo on the terms, and at the top of the petitions page but not on a petition', async () => {
    expect(await sources(await openPage('disclaimer.html'))).to.deep.equal(['logo.svg']);
    const page = await openPage('filings.html');
    expect(await page.$$eval('.header-bar img', (images) => images.length)).to.equal(1);
    expect(await page.$$eval('.all-filings img', (images) => images.length)).to.equal(0);
  });

  it('links to the guide from both popup screens and from each page’s bar', async () => {
    for (const name of ['popup.html', 'filings.html', 'manage-counts.html']) {
      expect(await (await openPage(name)).$$(guide), name).to.have.length(1);
    }
    await saveCase({ counts: [] });
    expect(await (await openPage('popup.html')).$$(guide), 'the first screen').to.have.length(1);
  });

  it('has an icon on every button in the bar', async () => {
    await saveCase({ counts: [count] });
    for (const name of ['filings.html', 'manage-counts.html']) {
      const page = await openPage(name);
      const plain = await page.$$eval('.header-bar .plate', (buttons) => buttons.filter((button) => !button.querySelector('i.fas')).map((button) => button.textContent));
      expect(plain, name).to.deep.equal([]);
    }
  });
});
