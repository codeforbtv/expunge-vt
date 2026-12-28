/*
 * Copies the guide to this repo's Wiki tab, for people who look for it there. The workflow in
 * workflows/guide-to-wiki.yml runs this whenever guide/ changes on master:
 *
 *   node .github/guide-to-wiki.mjs <guide folder> <wiki folder>
 *
 * The guide folder is the original, and the one the extension reads. The wiki is only a copy, so every
 * page there is replaced each time.
 */
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { pathToFileURL } from 'url';

const repo = 'https://github.com/codeforbtv/expunge-vt';
const pictures = 'https://raw.githubusercontent.com/codeforbtv/expunge-vt/master/guide/images/';

const footer = `This is a copy of [the guide folder](${repo}/tree/master/guide). Make changes there. Anything changed here is replaced.\n`;

/** The wiki has its own names for its first page and its menu. */
const wikiName = (page) => ({ README: 'Home', Contents: '_Sidebar' }[page] || page);

/** Takes the guide's pages, as { name: text }, and returns the wiki's. */
export function toWiki(guide) {
  const pages = Object.entries(guide).map(([name, text]) => {
    const converted = text
      .replace(/\]\(([\w-]+)\.md(#[^)]*)?\)/g, (link, page, section = '') => `](${repo}/wiki/${wikiName(page)}${section})`)
      .replace(/src="images\//g, `src="${pictures}`);
    // A wiki page has its name at the top already, so a heading that only repeats it goes
    const heading = `# ${name.replace(/-/g, ' ')}\n`;
    return [wikiName(name), converted.startsWith(heading) ? converted.slice(heading.length).trimStart() : converted];
  });
  return { ...Object.fromEntries(pages), _Footer: footer };
}

/** Reads every page in a folder. */
export const readPages = (folder) =>
  Object.fromEntries(
    readdirSync(folder)
      .filter((file) => file.endsWith('.md'))
      .map((file) => [file.slice(0, -3), readFileSync(join(folder, file), 'utf8')])
  );

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [guide, wiki] = process.argv.slice(2);
  for (const name of Object.keys(readPages(wiki))) rmSync(join(wiki, `${name}.md`));
  for (const [name, text] of Object.entries(toWiki(readPages(guide)))) writeFileSync(join(wiki, `${name}.md`), text);
}
