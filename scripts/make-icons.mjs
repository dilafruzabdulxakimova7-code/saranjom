// Renders apps/web/public/icons/icon.svg into the PNG sizes the PWA needs.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const dir = new URL('../apps/web/public/icons/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', dir), 'utf8');
const square = svg.replace('rx="13"', 'rx="0"'); // iOS and Android masks round the corners themselves

const browser = await chromium.launch();
const page = await browser.newPage();
async function render(name, size, source, padding = 0) {
  await page.setViewportSize({ width: size, height: size });
  const inner = size - padding * 2;
  await page.setContent(
    `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${padding ? '#0b4f3c' : 'transparent'}">
     <div style="width:${inner}px;height:${inner}px">${source.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body>`,
  );
  await page.screenshot({ path: new URL(name, dir).pathname.replace(/^\/([A-Za-z]:)/, '$1'), omitBackground: true });
}
await render('icon-192.png', 192, svg);
await render('icon-512.png', 512, svg);
await render('maskable-512.png', 512, square, 52);
await render('apple-touch-icon.png', 180, square);
await browser.close();
console.log('icons written');
