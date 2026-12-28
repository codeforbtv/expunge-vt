/*
 * Zips build/ for testers, or for the Chrome Web Store when the manifest has no "version_name".
 * Run `npm run build` first. build/node_modules is over 100 MB, so this includes only the files
 * that the pages load from it, each package's license, and any fonts its stylesheets point to.
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const here = fileURLToPath(new URL('.', import.meta.url));
const build = path.join(here, 'build');
const { version, version_name: testName } = JSON.parse(fs.readFileSync(path.join(build, 'manifest.json'), 'utf8'));
const folder = `ExpungeVT ${testName || version}`.replace(/\s+/g, '-');
const zip = path.join(here, '..', `${folder}.zip`);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'expungevt-zip-'));

const include = (file) => fs.cpSync(path.join(build, file), path.join(temp, folder, file), { recursive: true });
const read = (file) => fs.readFileSync(path.join(build, file), 'utf8');

const ownFiles = fs.readdirSync(build).filter((file) => file !== 'node_modules' && file !== '.DS_Store');
ownFiles.forEach(include);

const pages = ownFiles.filter((file) => file.endsWith('.html'));
const loaded = new Set(pages.flatMap((page) => read(page).match(/node_modules\/[^"'?#]+/g) || []));
for (const file of loaded) {
  include(file);
  if (file.endsWith('.css')) {
    for (const [, url] of read(file).matchAll(/url\(["']?(?!data:)([^"')?#]+)/g)) include(path.join(path.dirname(file), url));
  }
  const [packageFolder] = file.match(/^node_modules\/(@[^/]+\/)?[^/]+/);
  fs.readdirSync(path.join(build, packageFolder))
    .filter((entry) => /^licen[cs]e/i.test(entry))
    .forEach((entry) => include(path.join(packageFolder, entry)));
}

fs.rmSync(zip, { force: true });
// Testers unzip a folder and load it. The store wants manifest.json at the top, not in a folder.
const [from, contents] = testName ? [temp, folder] : [path.join(temp, folder), '.'];
execFileSync('zip', ['-qrX', zip, contents, '-x', '*.DS_Store'], { cwd: from });
fs.rmSync(temp, { recursive: true });
console.log(`${path.basename(zip)}: ${(fs.statSync(zip).size / 1024 / 1024).toFixed(1)} MB`);
