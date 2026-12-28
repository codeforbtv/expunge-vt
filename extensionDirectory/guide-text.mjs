import DOMPurify from 'dompurify';
import { marked } from 'marked';

/*
 * The guide is the Markdown files in the project's guide/ folder. The extension reads them from
 * GitHub, so a change is live a few minutes after it's committed to master, with no new release.
 * Each release has a copy of its own too, for when GitHub can't be reached.
 */
const latest =
  'https://raw.githubusercontent.com/codeforbtv/expunge-vt/master/guide/';

/** Reads the menu and every page, all from the same place so they match. */
export async function readGuide() {
  try {
    // A firewall can leave a request waiting for good, hence the time limit
    return await readFrom(latest, {
      cache: 'no-cache',
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    return { ...(await readFrom('guide/')), isOwnCopy: true };
  }
}

async function readFrom(folder, options) {
  const read = async (name) => {
    const response = await fetch(`${folder}${name}.md`, options);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    return response.text();
  };
  const menu = await read('Contents');
  const names = Array.from(
    menu.matchAll(/\]\(([\w-]+)\.md\)/g),
    ([, name]) => name
  );
  if (!names.length) throw new Error('No pages in the menu');
  const texts = await Promise.all(names.map(read));
  return {
    folder,
    menu,
    pages: new Map(names.map((name, i) => [name, texts[i]])),
  };
}

/**
 * Turns the text of a page into elements. It comes from outside the extension, so nothing gets
 * through except these elements, links to the web or to another page, and the guide's own pictures.
 */
export function toElements(text, { folder, pages }, name) {
  const page = DOMPurify.sanitize(marked.parse(text), {
    ALLOWED_TAGS:
      'h1 h2 h3 h4 p a ul ol li strong em del code pre blockquote table thead tbody tr th td img br hr'.split(
        ' '
      ),
    ALLOWED_ATTR: ['href', 'src', 'alt', 'width', 'align', 'start'],
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });

  for (const heading of page.querySelectorAll('h2, h3, h4')) {
    heading.id = `${name}/${anchor(heading.textContent)}`;
  }
  for (const link of page.querySelectorAll('a')) {
    const href = link.getAttribute('href') || '';
    const [, file, section] = href.match(/^(?:([\w-]+)\.md)?(?:#(.+))?$/) || [];
    if (href.startsWith('https://')) {
      link.target = '_blank';
      link.rel = 'noopener';
    } else if (pages.has(file) || (section && !file)) {
      link.href = `#${file || name}${section ? `/${section}` : ''}`;
    } else {
      link.removeAttribute('href');
    }
  }
  for (const picture of page.querySelectorAll('img')) {
    const src = picture.getAttribute('src') || '';
    if (/^images\/[\w-]+\.\w+$/.test(src)) picture.src = folder + src;
    else picture.remove();
  }
  return page;
}

/** The name GitHub gives a heading, so a link to it works there and here. */
function anchor(heading) {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}
