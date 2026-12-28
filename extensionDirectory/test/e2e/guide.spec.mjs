import { expect } from 'chai';
import { readdirSync, readFileSync } from 'fs';
import { openPage, setup, teardown } from '../../test-utils.mjs';

const folder = new URL('../../../guide/', import.meta.url);
const names = readdirSync(folder).filter((file) => file.endsWith('.md') && file !== 'Contents.md').map((file) => file.slice(0, -3));
const picture = readFileSync(new URL('images/logo.png', folder));
const terms = 'https://codeforbtv.github.io/expunge-vt/extensionDirectory/static/disclaimer.html';

/** Opens the guide and waits for its pages. */
async function openGuide(guide, address = 'guide.html') {
  const page = await openPage(address, { guide });
  await page.waitForSelector('.guide__menu [aria-current]', { polling: 50 });
  return page;
}
const shown = (page) => page.$$eval('article', (all) => all.filter((article) => article.checkVisibility()).map(({ id }) => id));
const note = (page) => page.$$eval('.guide__own-copy', (notes) => notes.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));

describe('the guide', () => {
  before(setup);
  after(teardown);
  afterEach(async () => {
    for (const open of (await global.browser.pages()).slice(1)) await open.close();
  });

  it('shows what is on GitHub now, with its pictures', async () => {
    const page = await openGuide({
      'Contents.md': '# Contents\n\n- [Start Here](README.md)\n- [Added](Added-Today.md)',
      'README.md': '# Changed today\n\n![A picture](images/new.png)',
      'Added-Today.md': '# Added today',
      'images/new.png': picture,
    });
    expect(await page.$$eval('article h1', (all) => all.map((el) => el.textContent))).to.deep.equal(['Changed today', 'Added today']);
    expect(await page.$eval('article img', async (img) => { await img.decode(); return img.naturalWidth; })).to.be.above(0);
    expect(await note(page)).to.deep.equal([]);
    expect(page.errors).to.deep.equal([]);
  });

  it('shows its own copy, and says so, if GitHub can’t be reached or something there is broken', async () => {
    const { version } = JSON.parse(readFileSync(new URL('../../static/manifest.json', import.meta.url)));
    for (const online of [undefined, {}, { 'Contents.md': 'Oops' }, { 'Contents.md': '- [Gone](Gone.md)' }]) {
      const page = await openGuide(online);
      expect(await page.$$eval('article', (all) => all.map(({ id }) => id))).to.have.members(names);
      expect(await note(page)).to.deep.equal([`The latest guide couldn’t be reached, so this is the copy that came with version ${version}.`]);
      expect(page.errors).to.deep.equal([]);
      await page.close();
    }
  });

  it('has no page without a title, or missing from the menu, and no broken link or picture', async () => {
    const page = await openGuide();
    const found = await page.evaluate(async () => {
      const pictures = [...document.querySelectorAll('article img')];
      await Promise.all(pictures.map((img) => img.decode().catch(() => {})));
      const links = [...document.querySelectorAll('.guide__menu a, article a')];
      const goesSomewhere = (link) => {
        const href = link.getAttribute('href') || '';
        if (href.startsWith('#')) return document.getElementById(decodeURIComponent(href.slice(1)));
        return href.startsWith('https://') && link.target === '_blank';
      };
      return {
        noTitle: [...document.querySelectorAll('article')].filter((page) => page.querySelectorAll('h1').length !== 1).map(({ id }) => id),
        brokenLinks: links.filter((link) => !goesSomewhere(link)).map((link) => link.outerHTML),
        brokenPictures: pictures.filter((img) => !img.naturalWidth || !img.alt).map((img) => img.outerHTML),
        pictures: [...new Set(pictures.map((img) => img.src.split('/').at(-1)))].sort(),
      };
    });
    expect(found).to.deep.equal({ noTitle: [], brokenLinks: [], brokenPictures: [], pictures: readdirSync(new URL('images', folder)).sort() });
  });

  it('has the sample petitions and the practice dockets one click away', async () => {
    const page = await openGuide();
    const buttons = await page.$$eval('.header-bar__controls a', (all) => all.map((a) => [a.innerText.trim(), a.getAttribute('href'), a.target]));
    expect(buttons).to.deep.equal([['Sample petitions', 'filings.html?sample', '_blank'], ['Practice dockets', 'practice.html', '_blank']]);
    for (const [[, href], heading] of [[buttons[0], 'Sample filings for Avery Samplewood'], [buttons[1], 'Practice dockets']]) {
      const opened = await openPage(href);
      expect(await opened.$eval('h1', (h1) => h1.textContent.trim())).to.equal(heading);
      expect(opened.errors).to.deep.equal([]);
      await opened.close();
    }
  });

  it('ends every page with the disclaimer and the terms', async () => {
    const page = await openGuide();
    const endings = await page.$$eval('article', (all) => all.map((page) => ({
      text: page.lastElementChild.textContent, link: page.lastElementChild.querySelector('a')?.href,
    })));
    expect(endings).to.have.length(names.length);
    for (const { text, link } of endings) {
      expect(text).to.contain('not legal advice').and.to.equal(endings[0].text);
      expect(link).to.equal(terms);
    }
  });

  it('opens the page or section that a link points to, and Back returns', async () => {
    const page = await openGuide(undefined, 'guide.html#Using-ExpungeVT/e-mail-consent');
    expect(await shown(page)).to.deep.equal(['Using-ExpungeVT']);

    await page.click('.guide__menu a[href="#Which-Petition"]');
    expect(await shown(page)).to.deep.equal(['Which-Petition']);
    expect(await page.title()).to.equal('Which Petition | ExpungeVT');
    expect(await page.$$eval('[aria-current]', (links) => links.map((link) => link.textContent))).to.deep.equal(['Which Petition']);

    await page.goBack();
    expect(await shown(page)).to.deep.equal(['Using-ExpungeVT']);
  });

  it('lets nothing in the text run, load from elsewhere or pose as part of the extension', async () => {
    const run = 'window.ran=true';
    const page = await openPage('guide.html', { guide: {
      'Contents.md': `# Contents\n\n- [Start](README.md)\n- [Trick](javascript:${run})\n\n<script>${run}</script>`,
      'README.md': [
        '# Title',
        `<script>${run}</script><img src="x" onerror="${run}"><svg onload="${run}"></svg><iframe src="https://example.com"></iframe>`,
        `<a href="https://example.com/ok" onclick="${run}" id="filing-app" class="plate">ok</a>`,
        `[script](javascript:${run}) [data](data:text/html,hi) [plain](http://example.com) [page](popup.html) [missing](Missing.md)`,
        '![track](https://example.com/track.png) ![up](images/../../popup.html) ![mine](images/mine.png)',
        '<form action="https://example.com"><input name="password"><button>Sign in</button></form><style>body { display: none }</style>',
        `<div id="filing-app" style="position: fixed">box</div>`,
      ].join('\n\n'),
      'images/mine.png': picture,
    } });
    const asked = [];
    page.on('request', (request) => asked.push(request.url()));
    await page.waitForSelector('article h1', { polling: 50 });
    const result = await page.evaluate(() => {
      const text = [...document.querySelectorAll('.guide__menu *, article *')];
      return {
        ran: window.ran,
        elements: [...new Set(text.map((el) => el.localName))].sort(),
        attributes: [...new Set(text.flatMap((el) => el.getAttributeNames()))].sort(),
        links: text.filter((el) => el.localName === 'a').map((el) => [el.textContent, el.getAttribute('href')]),
        pictures: text.filter((el) => el.localName === 'img').map((el) => el.alt),
      };
    });
    expect(result).to.deep.equal({
      elements: ['a', 'h1', 'img', 'li', 'p', 'ul'],
      attributes: ['alt', 'aria-current', 'href', 'rel', 'src', 'target'],
      links: [
        ['Start', '#README'], ['Trick', null], ['ok', 'https://example.com/ok'],
        ['script', null], ['data', null], ['plain', null], ['page', null], ['missing', null],
      ],
      pictures: ['mine'],
    });
    expect(asked.filter((url) => url.includes('example.com'))).to.deep.equal([]);
    expect(page.errors).to.deep.equal([]);
  });
});
