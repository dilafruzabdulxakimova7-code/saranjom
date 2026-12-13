// Screenshots every page for every role at several widths and measures UI problems.
/* global document, window, getComputedStyle -- the callbacks below run inside the browser page */
// Needs: local Supabase with demo data (scripts/seed-demo.mjs), API on :4000, built site on :3000.
// Usage: node scripts/ui-audit.mjs <outDir> [--widths=390,768,1440] [--roles=guest,customer,cleaner,admin]
//        [--lang=uz] [--routes=file.json] [--click]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const { chromium } = require('@playwright/test');
const pg = require('pg');

const args = process.argv.slice(2);
const out = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'ui-audit');
const flag = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const widths = flag('widths', '390,768,1440').split(',').map(Number);
const lang = flag('lang', 'uz');
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const roles = flag('roles', 'guest,customer,cleaner,admin').split(',');
const click = args.includes('--click');
const routes = JSON.parse(readFileSync(path.resolve(root, flag('routes', 'scripts/ui-routes.json')), 'utf8'));

const databaseUrl = /^DATABASE_URL=(.+)$/m.exec(readFileSync(path.join(root, 'apps/api/.env'), 'utf8'))[1].trim();
if (!/127\.0\.0\.1|localhost/.test(databaseUrl)) throw new Error('The UI audit runs only against a local database.');
const db = new pg.Pool({ connectionString: databaseUrl, max: 1 });
const first = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.id ?? '';
const byEmail = (column, email) =>
  first(`select b.id from public.bookings b join auth.users u on u.id = b.${column} where u.email = $1
         order by (b.status = 'in_progress') desc, b.created_at desc limit 1`, [email]);
const ids = {
  customerBooking: await byEmail('customer_id', 'demo.mijoz@saranjom.test'),
  cleanerBooking: await byEmail('cleaner_id', 'demo.tozalovchi@saranjom.test'),
  anyBooking: await byEmail('customer_id', 'demo.mijoz@saranjom.test'),
};
await db.end();

const ACCOUNTS = { customer: 'demo.mijoz@saranjom.test', cleaner: 'demo.tozalovchi@saranjom.test', admin: 'demo.admin@saranjom.test' };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const report = [];

async function session(role) {
  if (role === 'guest') return undefined;
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await page.goto(`/${lang}/login/`);
  await page.locator('input[type=email]').fill(ACCOUNTS[role]);
  await page.locator('input[type=password]').fill('Demo-pass-123');
  await page.locator('main button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 });
  await page.waitForTimeout(800);
  const state = await context.storageState();
  await context.close();
  return state;
}

/** Problems measured inside the page. */
const measure = (mobile) => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.sr-only');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.value || '').trim();
  const all = (q) => [...document.querySelectorAll(q)].filter(visible);
  const describe = (el) => `${el.tagName.toLowerCase()} "${name(el).slice(0, 40)}" ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`;
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    smallTargets: mobile
      ? all('a[href], button, input:not([type=hidden]), select, summary')
          .filter((el) => !el.closest('p, li > span') && !(el.type === 'checkbox' || el.type === 'radio'))
          .filter((el) => el.getBoundingClientRect().height < 40 || el.getBoundingClientRect().width < 40)
          .map(describe)
      : [],
    unnamed: all('button, a[href]').filter((el) => !name(el) && !el.querySelector('img[alt]:not([alt=""]), svg[aria-label]')).map(describe),
    unlabelled: all('input:not([type=hidden]), select, textarea')
      .filter((el) => !el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby'))
      .map(describe),
    noAlt: [...document.images].filter((img) => !img.hasAttribute('alt')).length,
    brokenImages: [...document.images].filter((img) => img.complete && img.naturalWidth === 0 && visible(img)).length,
    h1: document.querySelectorAll('h1').length,
    mainText: document.querySelector('main')?.innerText.trim().length ?? 0,
  };
};

async function open(context, route) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`exception: ${error.message}`));
  page.on('console', (message) => message.type() === 'error' && errors.push(`console: ${message.text().slice(0, 200)}`));
  page.on('response', (response) => response.status() >= 400 && errors.push(`http ${response.status()} ${response.url().slice(0, 120)}`));
  await page.goto(`/${lang}${route}`);
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);
  return { page, errors };
}

/** Scroll through once so lazy images and scroll reveals are shown in full-page screenshots. */
const scrollThrough = (page) =>
  page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 400));
  });

/** Clicks every button once on a fresh page and reports the ones with no visible effect. */
async function deadButtons(context, route) {
  const dead = [];
  const probe = await open(context, route);
  const count = await probe.page.locator('main button:visible:enabled, header button:visible:enabled').count();
  await probe.page.close();
  for (let i = 0; i < Math.min(count, 40); i++) {
    const { page } = await open(context, route);
    const button = page.locator('main button:visible:enabled, header button:visible:enabled').nth(i);
    const label = ((await button.getAttribute('aria-label').catch(() => null)) ?? (await button.innerText().catch(() => ''))).trim().slice(0, 40);
    const skip = /chiqish|выйти/i.test(label) || (await button.getAttribute('type').catch(() => null)) === 'submit' || (await button.getAttribute('aria-pressed').catch(() => null)) === 'true';
    if (!skip) {
      const before = await page.evaluate(() => document.body.innerHTML);
      const url = page.url();
      let requested = false;
      page.on('request', () => (requested = true));
      let chooser = false;
      page.once('filechooser', () => (chooser = true));
      await button.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(600);
      if (!requested && !chooser && page.url() === url && (await page.evaluate(() => document.body.innerHTML)) === before) dead.push(label || `#${i}`);
    }
    await page.close();
  }
  return { checked: count, dead };
}

for (const role of roles) {
  const storageState = await session(role);
  for (const [name, template] of routes[role]) {
    const route = template.replace(/\{(\w+)\}/g, (_, key) => ids[key]);
    for (const width of widths) {
      const mobile = width < 700;
      const context = await browser.newContext({
        baseURL: base, storageState, viewport: { width, height: mobile ? 844 : 900 }, hasTouch: mobile, isMobile: mobile,
        locale: 'uz-UZ', timezoneId: 'Asia/Tashkent', reducedMotion: 'reduce', serviceWorkers: 'block',
      });
      const { page, errors } = await open(context, route);
      await scrollThrough(page);
      const result = await page.evaluate(measure, mobile);
      await page.screenshot({ path: path.join(out, `${role}-${name}-${width}.jpg`), fullPage: true, type: 'jpeg', quality: 72 });
      report.push({ role, name, route, width, ...result, errors });
      await context.close();
    }
    if (click) {
      const context = await browser.newContext({ baseURL: base, storageState, viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
      report.push({ role, name, route, buttons: await deadButtons(context, route) });
      await context.close();
    }
    console.log(`${role} ${name}`);
  }
}
await browser.close();
writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));

const pages = report.filter((r) => r.width);
const list = (title, items) => console.log(`\n${title}: ${items.length}${items.length ? `\n  ${items.slice(0, 25).join('\n  ')}` : ''}`);
console.log(`\n${pages.length} screenshots`);
list('Horizontal overflow', pages.filter((r) => r.overflow > 1).map((r) => `${r.role}/${r.name}@${r.width} +${r.overflow}px`));
list('Browser and network errors', [...new Set(pages.flatMap((r) => r.errors.map((e) => `${r.role}/${r.name}: ${e}`)))]);
list('Unnamed controls', [...new Set(pages.flatMap((r) => r.unnamed.map((e) => `${r.role}/${r.name}: ${e}`)))]);
list('Unlabelled fields', [...new Set(pages.flatMap((r) => r.unlabelled.map((e) => `${r.role}/${r.name}: ${e}`)))]);
list('Missing alt or broken images', pages.filter((r) => r.noAlt || r.brokenImages).map((r) => `${r.role}/${r.name}@${r.width}`));
list('Not exactly one h1', pages.filter((r) => r.h1 !== 1 && r.width === widths[0]).map((r) => `${r.role}/${r.name}: ${r.h1}`));
list('Small touch targets (mobile)', [...new Set(pages.flatMap((r) => r.smallTargets.map((e) => `${r.name}: ${e}`)))]);
if (click) list('Buttons with no visible effect', report.filter((r) => r.buttons?.dead.length).map((r) => `${r.role}/${r.name}: ${r.buttons.dead.join(', ')}`));
