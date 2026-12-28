import { expect } from 'chai';
import { readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { readPages, toWiki } from '../../../.github/guide-to-wiki.mjs';

const folder = new URL('../../../guide/', import.meta.url);
const guide = readPages(fileURLToPath(folder));
const wiki = toWiki(guide);

describe('the copy of the guide on the GitHub wiki', () => {
  it('has a first page, a menu, every other page, and a note on where to make changes', () => {
    const others = Object.keys(guide).filter((name) => !['README', 'Contents'].includes(name));
    expect(wiki).to.have.all.keys('Home', '_Sidebar', '_Footer', ...others);
    expect(wiki._Footer).to.contain('/tree/master/guide').and.to.contain('replaced');
    for (const name of others) expect(wiki[name].split('\n')[0], 'the name twice').to.not.equal(`# ${name.replace(/-/g, ' ')}`);
  });

  it('links only to the web, to its own pages, and to headings that are there', () => {
    // The name GitHub gives a heading
    const anchors = (text) => Array.from(text.matchAll(/^#+ (.+)$/gm), ([, heading]) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-'));
    const own = 'https://github.com/codeforbtv/expunge-vt/wiki/';
    let checked = 0;
    for (const [name, text] of Object.entries(wiki)) {
      for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) {
        if (href.startsWith('https://') && !href.startsWith(own)) continue;
        const [page, section] = href.startsWith('#') ? [name, href.slice(1)] : href.replace(own, '').split('#');
        expect(wiki, `${href} on ${name}`).to.have.property(page);
        if (section) expect(anchors(wiki[page]), `${href} on ${name}`).to.include(section);
        checked++;
      }
    }
    expect(checked).to.be.above(20);
  });

  it('shows the pictures from the guide folder', () => {
    const used = Object.values(wiki).flatMap((text) => Array.from(text.matchAll(/src="([^"]+)"/g), ([, src]) => src));
    for (const src of used) expect(src).to.match(/^https:\/\/raw\.githubusercontent\.com\/codeforbtv\/expunge-vt\/master\/guide\/images\//);
    expect(new Set(used.map((src) => src.split('/').at(-1)))).to.deep.equal(new Set(readdirSync(new URL('images', folder))));
  });
});
