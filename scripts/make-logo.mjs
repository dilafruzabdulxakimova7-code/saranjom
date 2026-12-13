// Builds the SARANJOM logo system from one definition: SVG variants, PNG exports, favicons and app icons.
// Usage: node scripts/make-logo.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sharp = createRequire(path.join(root, 'package.json'))('sharp');
const pub = path.join(root, 'apps/web/public');
const brand = path.join(pub, 'brand');

const EMERALD = '#073E37';
const FOREST = '#0B5145';
const MINT = '#DDF3E9';
const GOLD = '#D9B75D';
const WHITE = '#FAF9F5';

/**
 * The mark is one stroke: it starts as a gable roof (home), turns down into the spine of an S and
 * finishes as a sweep (cleaning). The gold spark is what a finished surface does. 64 x 64 grid.
 */
export const MARK_STROKE = 'M45 24.5 31.5 14 18.5 24.2v2.1c0 4.3 3.9 5.9 13.4 7.6 9.7 1.7 13.6 4.2 13.6 8.9 0 5.400-5.800 8.700-13.600 8.700-6.700 0-11.700-2.100-14.900-6';
export const MARK_SPARK = 'M50 8.500c.700 4.200 2.300 5.800 6.500 6.500-4.200.700-5.800 2.300-6.500 6.500-.700-4.200-2.300-5.800-6.500-6.500 4.200-.700 5.800-2.300 6.500-6.500Z';

/** Geometric letters drawn for this wordmark, each in a box 20 units tall. [advance width, path] */
const LETTERS = {
  S: [16, 'M14 4.800C12.400 2.900 10.400 2 8 2 4.600 2 2.400 3.700 2.400 6.300c0 2.500 2.300 3.400 5.600 4.100 3.800.800 5.800 1.900 5.800 4.100 0 2.200-2.200 3.500-5.800 3.500-2.800 0-4.900-.900-6.300-2.700'],
  A: [17, 'M1.600 18 8.500 2l6.900 16M4.400 12.200h8.200'],
  R: [16, 'M2.400 18V2H9c3 0 4.800 1.700 4.800 4.400S12 10.800 9 10.800H2.400M8.600 10.800 14 18'],
  N: [17, 'M2.400 18V2l12.200 16V2'],
  J: [14, 'M11.600 2v11.200c0 3-1.900 4.800-4.800 4.800-2.100 0-3.700-.9-4.600-2.600'],
  O: [19, 'M9.500 2c4.300 0 7.300 3.300 7.300 8s-3 8-7.300 8-7.300-3.300-7.300-8 3-8 7.300-8Z'],
  M: [19, 'M2.400 18V2l7.100 10.500L16.600 2v16'],
};
const TRACKING = 4.2;

export function wordmarkPaths(word = 'SARANJOM') {
  let x = 0;
  const parts = [];
  for (const letter of word) {
    const [width, d] = LETTERS[letter];
    parts.push({ x, d });
    x += width + TRACKING;
  }
  return { parts, width: x - TRACKING };
}

const wordmark = (color, x, y, scale) => {
  const { parts } = wordmarkPaths();
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">${parts
    .map((p) => `<path transform="translate(${p.x.toFixed(1)} 0)" d="${p.d}"/>`)
    .join('')}</g>`;
};

const glyph = (stroke, spark, width = 6.4) =>
  `<path d="${MARK_STROKE}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/><path d="${MARK_SPARK}" fill="${spark}"/>`;

const tile = (bg, stroke, spark, radius = 18) => `<rect width="64" height="64" rx="${radius}" fill="${bg}"/>${glyph(stroke, spark)}`;

const svg = (w, h, body, label = 'SARANJOM') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">${body}</svg>\n`;

const WORD_WIDTH = wordmarkPaths().width;
const horizontal = (tileBg, stroke, spark, text) => {
  const scale = 1.45;
  const w = Math.ceil(64 + 16 + WORD_WIDTH * scale + 2);
  return svg(w, 64, tile(tileBg, stroke, spark) + wordmark(text, 80, 17.5, scale));
};
const stacked = (tileBg, stroke, spark, text) => {
  const scale = 1.2;
  const w = Math.ceil(WORD_WIDTH * scale + 16);
  return svg(w, 128, `<g transform="translate(${(w - 88) / 2} 0) scale(1.375)">${tile(tileBg, stroke, spark)}</g>` + wordmark(text, 8, 102, scale));
};

const files = {
  'logo-primary.svg': stacked(EMERALD, WHITE, GOLD, EMERALD),
  'mark.svg': svg(64, 64, tile(EMERALD, WHITE, GOLD)),
  'logo-horizontal.svg': horizontal(EMERALD, WHITE, GOLD, EMERALD),
  'logo-light-bg.svg': horizontal(EMERALD, WHITE, GOLD, EMERALD),
  'logo-dark-bg.svg': horizontal(MINT, EMERALD, '#B8922F', WHITE),
  'logo-mono.svg': svg(Math.ceil(80 + WORD_WIDTH * 1.45 + 2), 64, `<g>${glyph(EMERALD, EMERALD)}</g>` + wordmark(EMERALD, 80, 17.5, 1.45)),
  'mark-mono.svg': svg(64, 64, glyph(EMERALD, EMERALD)),
  'social-icon.svg': svg(64, 64, tile(FOREST, WHITE, GOLD, 0)),
};

await mkdir(brand, { recursive: true });
await mkdir(path.join(pub, 'icons'), { recursive: true });
for (const [name, content] of Object.entries(files)) await writeFile(path.join(brand, name), content);

const png = (source, size, file) => sharp(Buffer.from(source), { density: 576 }).resize(size).png().toFile(file);

for (const name of ['logo-primary', 'logo-horizontal', 'logo-dark-bg', 'logo-mono']) await png(files[`${name}.svg`], 1200, path.join(brand, `${name}.png`));
await png(files['mark.svg'], 512, path.join(brand, 'mark.png'));
await png(files['social-icon.svg'], 1024, path.join(brand, 'social-icon.png'));

const favicon = svg(64, 64, tile(EMERALD, WHITE, GOLD, 16));
await writeFile(path.join(pub, 'icons/icon.svg'), favicon);
await png(favicon, 32, path.join(pub, 'icons/favicon-32.png'));
await png(favicon, 192, path.join(pub, 'icons/icon-192.png'));
await png(favicon, 512, path.join(pub, 'icons/icon-512.png'));
// Maskable and Apple icons are full-bleed squares with the glyph inside the safe zone.
const bleed = svg(64, 64, `<rect width="64" height="64" fill="${EMERALD}"/><g transform="translate(32 32) scale(.74) translate(-33.500 -31)">${glyph(WHITE, GOLD)}</g>`);
await png(bleed, 512, path.join(pub, 'icons/maskable-512.png'));
await png(bleed, 180, path.join(pub, 'icons/apple-touch-icon.png'));

// Social sharing card.
const og = svg(1200, 630, `<rect width="1200" height="630" fill="${EMERALD}"/><g transform="translate(480 120) scale(3.75)">${tile(MINT, EMERALD, '#B8922F')}</g>${wordmark(WHITE, (1200 - WORD_WIDTH * 4.2) / 2, 440, 4.2)}`);
await png(og, 1200, path.join(brand, 'og-image.png'));

// The React components use the same geometry.
await writeFile(
  path.join(root, 'apps/web/src/components/layout/logo-paths.ts'),
  `// Generated by scripts/make-logo.mjs. Do not edit by hand.\nexport const MARK_STROKE = ${JSON.stringify(MARK_STROKE)};\nexport const MARK_SPARK = ${JSON.stringify(MARK_SPARK)};\nexport const WORDMARK = ${JSON.stringify(wordmarkPaths())};\n`,
);

// A preview sheet to check the variants by eye.
const names = ['logo-light-bg', 'logo-dark-bg', 'logo-primary', 'logo-mono'];
const layers = [{ input: await sharp(Buffer.from(svg(640, 180, `<rect width="640" height="180" fill="${EMERALD}"/>`))).png().toBuffer(), left: 640, top: 0 }];
const place = [[40, 40], [680, 40], [200, 200], [680, 250]];
for (const [i, n] of names.entries()) {
  layers.push({ input: await sharp(Buffer.from(files[`${n}.svg`]), { density: 144 }).resize({ width: i === 2 ? 240 : 480 }).png().toBuffer(), left: place[i][0], top: place[i][1] });
}
let x = 40;
for (const size of [128, 64, 32, 16]) {
  layers.push({ input: await sharp(Buffer.from(favicon), { density: 576 }).resize(size).png().toBuffer(), left: x, top: 500 });
  x += size + 30;
}
layers.push({ input: await sharp(Buffer.from(bleed), { density: 576 }).resize(128).png().toBuffer(), left: 480, top: 500 });
layers.push({ input: await sharp(Buffer.from(og), { density: 72 }).resize(480).png().toBuffer(), left: 680, top: 400 });
const preview = process.argv[2];
if (preview) await sharp({ create: { width: 1280, height: 660, channels: 3, background: WHITE } }).composite(layers).png().toFile(preview);
console.log('logo files written');
