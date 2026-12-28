import { expect } from 'chai';
import { addFromExtensionPage, clickCheckbox, openPage, saveCase, setup, teardown } from '../../test-utils.mjs';

/** What Chrome lists behind the Errors button on the extension's card at chrome://extensions. */
async function errorsPage() {
  const page = await global.browser.newPage();
  await page.goto('chrome://extensions');
  const { manifestErrors, runtimeErrors } = await page.evaluate((id) => chrome.developerPrivate.getExtensionInfo(id), new URL(global.url).host);
  await page.close();
  return [...manifestErrors, ...runtimeErrors].map(({ message, contextUrl }) => `${message} ${contextUrl || ''}`);
}

describe('Chrome’s Errors page', () => {
  // Chrome reports some problems only when a screen reader, or another program that reads the page, is in use
  before(() => setup(['--force-renderer-accessibility']));
  after(teardown);

  it('stays empty after using every page', async () => {
    const extensions = await global.browser.newPage();
    await extensions.goto('chrome://extensions');
    // Chrome keeps this list only in developer mode, and checks the manifest again when it reloads the extension
    await extensions.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
    const { host } = new URL(global.url);
    await extensions.evaluate((id) => chrome.developerPrivate.reload(id, { failQuietly: true }), host);
    await extensions.waitForFunction(async (id) => (await chrome.developerPrivate.getExtensionInfo(id)).state === 'ENABLED', { polling: 50 }, host);

    await saveCase({ counts: [], settings: {} });
    const popup = await openPage('popup.html');
    await clickCheckbox(popup);
    await addFromExtensionPage(popup, 'practice/9101-5-12-cncr.html');
    for (const name of ['manage-counts.html', 'disclaimer.html', 'practice.html', 'guide.html']) await openPage(name);

    const petitions = await openPage('filings.html');
    // Chrome warns about this one a little later, too late to be on the list below
    await petitions.evaluate(() => {
      const settings = document.querySelector('#exampleModal');
      new MutationObserver(() => {
        if (settings.ariaHidden === 'true' && settings.contains(document.activeElement)) window.hidWhereTheFocusIs = true;
      }).observe(settings, { attributeFilter: ['aria-hidden'] });
    });
    // The window and the gray behind it fade in and out, and clicks are ignored until that's over
    const settled = (isOpen) => petitions.waitForFunction((isOpen) => {
      const { opacity } = getComputedStyle(document.querySelector('#exampleModal'));
      return !document.getAnimations().length && opacity === (isOpen ? '1' : '0') && isOpen === Boolean(document.querySelector('.modal-backdrop'));
    }, { polling: 50 }, isOpen);
    for (const close of [
      () => petitions.click('#exampleModal .modal-footer [data-dismiss=modal]'),
      () => petitions.keyboard.press('Escape'),
    ]) {
      await petitions.click('[data-target="#exampleModal"]');
      await settled(true);
      await petitions.focus('#exampleModal input.form-control');
      await close();
      await settled(false);
    }
    expect(await petitions.evaluate(() => window.hidWhereTheFocusIs), 'the Settings window closed with the focus still in it').to.equal(undefined);
    expect(await errorsPage()).to.deep.equal([]);
  });
});
