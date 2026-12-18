// Role dashboards: favourites, availability, chart, report download. Throwaway local server only.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'shots_p4');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

async function login(browser, email, width, theme = 'light') {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: width < 700, hasTouch: width < 700, acceptDownloads: true });
  await ctx.addInitScript((th) => localStorage.setItem('theme', th), theme);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${BASE}/#/login`);
  await page.fill('form[data-form="login"] input[name="login"]', email);
  await page.fill('input[name="password"]', 'Saranjom-2026');
  await page.click('#main form button[type="submit"]');
  await page.waitForFunction(() => !location.hash.startsWith('#/login'));
  return { ctx, page, errors, width };
}
const go = async (s, hash) => { await s.page.goto(`${BASE}/#${hash}`); await s.page.waitForSelector('#main h1'); await s.page.waitForTimeout(500); };
const overflow = (s) => s.page.evaluate((w) => document.documentElement.scrollWidth - w, s.width);

(async () => {
  const browser = await chromium.launch();
  for (const [theme, width] of [['light', 360], ['dark', 360], ['light', 1280], ['dark', 1280], ['light', 320]]) {
    const tag = `${theme}_${width}`;
    for (const [role, email, home] of [['customer', 'malika@saranjom.uz', '/customer'], ['cleaner', 'nodira@saranjom.uz', '/cleaner'], ['admin', 'admin@saranjom.uz', '/admin']]) {
      const s = await login(browser, email, width, theme);
      await go(s, home);
      const o = await overflow(s);
      check(`${role} ${tag}: banner, one h1, no overflow`, (await s.page.locator(`.banner.${role}`).count()) === 1 && (await s.page.locator('#main h1').count()) === 1 && o <= 0, `(${o})`);
      await s.page.screenshot({ path: path.join(OUT, `dash_${role}_${tag}.png`), fullPage: true });
      if (tag === 'light_360') {
        if (role === 'customer') {
          const last = s.page.locator('.qtile .fav').last();
          const id = await last.getAttribute('data-id');
          const before = await last.getAttribute('aria-pressed');
          await last.click();
          await s.page.waitForTimeout(600);
          check('favorite toggles', (await s.page.locator(`.fav[data-id="${id}"]`).getAttribute('aria-pressed')) !== before);
          await s.page.reload(); await s.page.waitForSelector('.qtile');
          check('favorite persists and sorts first', (await s.page.locator('.qtile .fav').first().getAttribute('aria-pressed')) === 'true');
          await go(s, '/services');
          check('services page shows hearts to a customer', (await s.page.locator('.card.svc .fav.on').count()) >= 1 && (await overflow(s)) <= 0);
        }
        if (role === 'cleaner') {
          const box = s.page.locator('input[data-change="avail"]');
          const was = await box.isChecked();
          await box.click(); await s.page.waitForTimeout(600);
          await s.page.reload(); await s.page.waitForSelector('.banner');
          check('availability switch is saved', (await box.isChecked()) !== was);
          await box.click(); await s.page.waitForTimeout(400);
          check('six month chart with table', (await s.page.locator('.chart .col').count()) === 6 && (await s.page.locator('table.sr-only tr').count()) === 6);
        }
        if (role === 'admin') {
          const [dl] = await Promise.all([s.page.waitForEvent('download'), s.page.click('form[data-form="adm-report"] button[type="submit"]')]);
          const file = path.join(OUT, dl.suggestedFilename());
          await dl.saveAs(file);
          const text = fs.readFileSync(file, 'utf8');
          check('report downloads', /saranjom-buyurtmalar-.*\.csv$/.test(file) && text.includes('id,scheduled_at,status'), `(${text.split('\n').length - 2} rows)`);
          check('page stays usable after download', (await s.page.locator('.banner.admin').count()) === 1);
        }
      }
      check(`${role} ${tag}: no console errors`, s.errors.length === 0, s.errors.join(' | ').slice(0, 200));
      await s.ctx.close();
    }
  }
  const anon = await browser.newPage();
  await anon.goto(`${BASE}/#/services`); await anon.waitForSelector('.card.svc');
  check('guest sees no hearts', (await anon.locator('.fav').count()) === 0);
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
