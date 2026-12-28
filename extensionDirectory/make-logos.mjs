/*
 * Makes every picture of the logo from its drawings: the extension's icons in static/images/, and the
 * set in ../logo/ for everything else. Run `npm run make-logos` after changing a drawing.
 */
import fs from 'fs';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer';

const images = new URL('./static/images/', import.meta.url);
const logos = new URL('../logo/', import.meta.url);
const store = new URL('./chrome-web-store/', logos);
const samples = new URL('./samples/', logos);
const steel = '#1F2A37';

const picture = (drawing, size) =>
  `<img ${size} src="data:image/svg+xml;base64,${fs
    .readFileSync(drawing)
    .toString('base64')}">`;
// Small sizes have simpler drawings, so they stay readable
const logo = (size) =>
  new URL(
    [16, 32, 48].includes(size) ? `logo-${size}.svg` : 'logo.svg',
    images
  );
const square = (to, size, logoSize = size) => ({
  to,
  width: size,
  height: size,
  html: picture(logo(size), `width="${logoSize}"`),
});
const lettering = (name, width) => {
  const drawing = new URL(
    `${name}.svg`,
    name.endsWith('letterhead') ? images : logos
  );
  const [, , w, h] = /viewBox="([^"]+)"/
    .exec(fs.readFileSync(drawing, 'utf8'))[1]
    .split(' ');
  const to = new URL(
    `${name.endsWith('letterhead') ? 'expungevt-' : ''}${name}.png`,
    logos
  );
  return {
    to,
    width,
    height: Math.round((width * h) / w),
    html: picture(drawing, `width="${width}"`),
  };
};
// The store's banners: the lettering on steel, with beams of light rising from its sun
const banner = (name, width, height, drawing, size, [sunX, horizon]) => ({
  to: new URL(name, store),
  width,
  height,
  html: `<div style="position: absolute; inset: 0; background: ${steel}"></div>
    <div style="position: absolute; inset: 0 0 auto; height: ${horizon}px; opacity: .14;
      -webkit-mask-image: radial-gradient(circle at ${sunX}px 100%, #000 30%, transparent 85%);
      background: repeating-conic-gradient(from -5deg at ${sunX}px 100%, #FF6B3D 0 10deg, transparent 0 20deg)"></div>
    <div style="position: relative">${picture(
      new URL(drawing, logos),
      size
    )}</div>`,
});

fs.mkdirSync(store, { recursive: true });
fs.copyFileSync(
  new URL('logo.svg', images),
  new URL('expungevt-logo.svg', logos)
);
fs.copyFileSync(
  new URL('letterhead.svg', images),
  new URL('expungevt-letterhead.svg', logos)
);

const pictures = [
  ...[16, 32, 48].map((size) =>
    square(new URL(`icon_${size}x.png`, images), size)
  ),
  ...[16, 32, 48, 64, 128, 256, 512, 1024].map((size) =>
    square(new URL(`expungevt-logo-${size}.png`, logos), size)
  ),
  // The store asks for clear space around the 128 icon
  square(new URL('icon_128x.png', images), 128, 116),
  square(new URL('store-icon-128x128.png', store), 128, 116),
  ...['expungevt-vi-on-light', 'expungevt-vi-on-dark'].map((name) =>
    lettering(name, 1200)
  ),
  ...['expungevt-vi-wide-on-light', 'expungevt-vi-wide-on-dark'].map((name) =>
    lettering(name, 1600)
  ),
  lettering('letterhead', 1200),
  // Ideas that aren't in use
  ...fs
    .readdirSync(samples)
    .filter((name) => name.endsWith('.svg'))
    .map((name) => ({
      to: new URL(name.replace('.svg', '.png'), samples),
      width: 1024,
      height: 1024,
      html: picture(new URL(name, samples), 'width="1024"'),
    })),
  banner(
    'small-promo-440x280.png',
    440,
    280,
    'expungevt-vi-on-dark.svg',
    'height="262"',
    [220, 183]
  ),
  banner(
    'marquee-promo-1400x560.png',
    1400,
    560,
    'expungevt-vi-wide-on-dark.svg',
    'width="1200"',
    [247, 396]
  ),
];

const browser = await puppeteer.launch({ headless: 'new' });
const page = await browser.newPage();
for (const { to, width, height, html } of pictures) {
  await page.setViewport({ width, height });
  await page.setContent(
    `<body style="margin: 0; height: 100vh; display: grid; place-items: center">${html}</body>`
  );
  await page.screenshot({ path: fileURLToPath(to), omitBackground: true });
}
await browser.close();
console.log(`Made ${pictures.length} pictures`);
