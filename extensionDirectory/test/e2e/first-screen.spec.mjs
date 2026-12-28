import { expect } from 'chai';
import dayjs from 'dayjs';
import { readFileSync } from 'fs';
import { openPage, saveCase, setup, teardown } from '../../test-utils.mjs';

const manifest = JSON.parse(readFileSync(new URL('../../static/manifest.json', import.meta.url), 'utf8'));
const day = (n) => dayjs().add(n, 'day').format('YYYY-MM-DD');
const text = (page, selector) => page.$eval(selector, (el) => el.innerText.trim());

describe('the first screen', () => {
  before(setup);
  after(teardown);
  beforeEach(() => saveCase({ counts: [] }));
  afterEach(async () => {
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
  });

  it('shows the edition as a Roman numeral, its tagline and the full version', async () => {
    const popup = await openPage('popup.html');
    expect(await text(popup, '.dawn__title')).to.match(/^ExpungeVT\s+[IVX]+$/);
    expect(await text(popup, '.dawn__tagline')).to.match(new RegExp(`^${manifest.description.split(':')[0]}$`, 'i'));
    expect(await text(popup, '.dawn__version')).to.contain(`Version ${manifest.version}`);
    for (const [version, numeral] of Object.entries({ '6.0': 'VI', '9.1.2': 'IX', '14.0': 'XIV', '39.0': 'XXXIX' })) {
      const page = await openPage('popup.html', {
        before: (version) => {
          const { getManifest } = chrome.runtime;
          chrome.runtime.getManifest = () => ({ ...getManifest(), version });
        },
        beforeArg: version,
      });
      expect(await text(page, '.dawn__numeral')).to.equal(numeral);
    }
  });

  it('links to what is new, right under the name, in the guide', async () => {
    const popup = await openPage('popup.html');
    const link = await popup.$eval('.dawn__version a', (a) => [a.getAttribute('href'), a.target]);
    expect(link).to.deep.equal(['guide.html#Whats-New', '_blank']);
    expect(readFileSync(new URL('../../../guide/Contents.md', import.meta.url), 'utf8')).to.contain('(Whats-New.md)');
  });

  it('opens nothing until the terms are accepted', async () => {
    const popup = await openPage('popup.html');
    const disabled = () => popup.$$eval('.first-screen__actions button', (buttons) => buttons.map((button) => button.disabled));
    expect(await disabled()).to.deep.equal([true, true, true]);
    await popup.click('.checkmark');
    expect(await disabled()).to.deep.equal([false, false, false]);
  });

  it('shows an announcement through its last day, and never one without a readable date', async () => {
    const online = {
      expungeHeadline: 'Welcome',
      notices: [
        { text: 'TODAY', lastDay: day(0) },
        { text: 'NEXT WEEK', lastDay: day(7) },
        { text: 'YESTERDAY', lastDay: day(-1) },
        { text: 'NO DATE' },
        { text: 'UNREADABLE', lastDay: 'soon' },
      ],
    };
    const popup = await openPage('popup.html', { online });
    await popup.waitForSelector('#introText', { polling: 50 });
    expect((await text(popup, '#introText')).split(/\s*\n\s*/)).to.deep.equal(['Welcome', 'TODAY', 'NEXT WEEK']);
  });

  it('fits in the 600 pixels Chrome gives a popup, with a two-line message', async () => {
    const online = { expungeHeadline: 'Welcome to the latest edition! Now working for more attorneys and more Vermonters! Contact someone@example.com', notices: [] };
    const popup = await openPage('popup.html', { online });
    await popup.setViewport({ width: 475, height: 600 });
    await popup.waitForSelector('#introText', { polling: 50 });
    expect(await popup.$eval('#coverDiv', (screen) => screen.getBoundingClientRect().bottom)).to.be.at.most(600);
  });
});
