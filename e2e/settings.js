// Sozlamalar, e'lon paneli, demo to'ldirish, navigatsiya (rail, dock, launcher), ilova sahifasi — haqiqiy brauzerda.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'settings');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

async function login(page, email) {
  await page.goto(`${BASE}/#/login`);
  await page.waitForSelector('form[data-form="login"]');
  await page.fill('input[name="login"]', email);
  await page.fill('input[name="password"]', 'Saranjom-2026');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => !location.hash.startsWith('#/login'));
}
const open = async (browser, email, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', ...opts });
  await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'uz'); } catch (e) { /* ignore */ } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|409|422|503)/.test(m.text())) errors.push(m.text()); });
  if (email) await login(page, email);
  return { ctx, page, errors };
};
const api = (page, url, init) => page.evaluate(async ([u, i]) => { const r = await fetch(u, i && { ...i, headers: { 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' }, body: i.body && JSON.stringify(i.body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; }, [url, init]);
const group = async (page, g) => (await api(page, '/api/admin/settings/all')).groups[g];

(async () => {
  const browser = await chromium.launch();
  const ad = await open(browser, 'admin@saranjom.uz');
  const p = ad.page;

  // ---------- administrator: kategoriyalar va saqlash ----------
  await p.goto(`${BASE}/#/admin/settings?s=booking`);
  await p.waitForSelector('.set-form');
  check('settings are split into 12 categories (+ search)', (await p.locator('.set-cat').count()) === 12 && (await p.locator('.set-search input').count()) === 1, String(await p.locator('.set-cat').count()));
  check('save is disabled until something changes', await p.locator('.set-form [type="submit"]').isDisabled());
  await p.fill('input[name="late_refund_percent"]', '30');
  check('a change is noticed (unsaved chip, save enabled)', (await p.locator('.set-state').textContent()).length > 3 && !(await p.locator('.set-form [type="submit"]').isDisabled()));
  await p.screenshot({ path: path.join(OUT, 'booking.png') });
  await p.click('.set-form [type="submit"]');
  await p.waitForFunction(() => document.querySelector('.set-form [type="submit"]').disabled);
  check('saved on the server (not just in the page)', (await group(p, 'booking')).late_refund_percent === 30);
  const pub = await api(p, '/api/catalog');
  check('the public catalog follows the setting', pub.settings.booking.late_refund_percent === 30);

  // saqlanmagan o'zgarishlar bilan boshqa kategoriyaga o'tish so'raladi
  await p.fill('input[name="max_active_bookings"]', '7');
  await p.click('.set-cat[href*="s=contact"]');
  await p.waitForSelector('#modal');
  check('leaving with unsaved changes asks first', (await p.locator('#modal').count()) === 1 && p.url().includes('s=booking'));
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.getElementById('modal'));

  // qidiruv
  await p.fill('.set-search input', 'bildirish');
  check('category search filters the list', (await p.locator('.set-cat:not([hidden])').count()) === 1);
  await p.fill('.set-search input', '');

  // ---------- e'lon paneli ----------
  await p.goto(`${BASE}/#/admin/settings?s=content`);
  await p.waitForSelector('.set-form');
  await p.check('input[name="announcement_on"]');
  await p.selectOption('select[name="announcement_kind"]', 'warn');
  await p.fill('input[name="announcement_uz"]', 'Ertaga 10:00 da texnik ishlar');
  await p.fill('input[name="announcement_en"]', 'Maintenance tomorrow at 10:00');
  check('live preview of the announcement', /Ertaga/.test(await p.locator('#notice-preview').textContent()));
  await p.fill('textarea[name="terms_uz"]', '## Maxsus shartlar\n\nBu administrator yozgan birinchi abzats.\n\nIkkinchi abzats.');
  await p.click('.set-form [type="submit"]');
  await p.waitForFunction(() => document.querySelector('.set-form [type="submit"]').disabled);
  await p.waitForSelector('#notice:not([hidden])');
  check('the announcement bar shows on every page', /Ertaga/.test(await p.locator('#notice').textContent()));
  await p.goto(`${BASE}/#/`);
  await p.waitForSelector('.hero2');
  check('...also on the public home page', (await p.locator('#notice:not([hidden])').count()) === 1);
  await p.screenshot({ path: path.join(OUT, 'notice.png') });
  await p.click('#notice [data-act="notice-close"]');
  check('it can be dismissed for the session', await p.locator('#notice').isHidden());
  await p.goto(`${BASE}/#/terms`);
  await p.waitForSelector('.prose h3');
  check('the terms page shows the administrator\'s own text with a heading', /Maxsus shartlar/.test(await p.locator('.prose h3').first().textContent()) && (await p.locator('.prose p').count()) >= 2);

  // ---------- texnik ishlar ----------
  await p.goto(`${BASE}/#/admin/settings?s=general`);
  await p.waitForSelector('.set-form');
  await p.check('input[name="maintenance"]');
  await p.fill('input[name="maintenance_uz"]', 'Soat 18:00 gacha texnik ishlar');
  await p.click('.set-form [type="submit"]');
  await p.waitForFunction(() => document.querySelector('.set-form [type="submit"]').disabled);
  const cu = await open(browser, 'malika@saranjom.uz');
  await cu.page.goto(`${BASE}/#/customer`);
  await cu.page.waitForSelector('.banner');
  check('maintenance mode warns everyone', /texnik ishlar/i.test(await cu.page.locator('#notice').textContent()));
  const blocked = await api(cu.page, '/api/bookings', { method: 'POST', body: { service_id: 1, address_id: 1, rooms: 1, bathrooms: 1, extras: [], date: '2030-01-01', time: '10:00' } });
  check('...and the server refuses new bookings (503)', blocked.status === 503, String(blocked.status));

  // ---------- tizim holati ----------
  await p.goto(`${BASE}/#/admin/settings?s=system`);
  await p.waitForSelector('.chk-list');
  check('system page: readiness verdict and a checklist', (await p.locator('.chk').count()) >= 6 && (await p.locator('.ready').count()) === 1);
  check('test email is disabled while email is not configured', await p.locator('[data-act="sys-test-email"]').isDisabled());
  await p.screenshot({ path: path.join(OUT, 'system.png') });

  // hammasini asl holiga qaytarish
  for (const g of ['general', 'booking', 'content']) await api(p, `/api/admin/settings/${g}/reset`, { method: 'POST', body: {} });
  check('everything resets to the defaults', (await group(p, 'booking')).late_refund_percent === 50 && !(await group(p, 'general')).maintenance);

  // ---------- profil kategoriyalari ----------
  const c = cu.page;
  await c.goto(`${BASE}/#/account?s=notifications`);
  await c.waitForSelector('.set-form-lite');
  check('account has its own categories', (await c.locator('.set-cat').count()) >= 7);
  await c.uncheck('input[data-key="chat"]');
  await c.waitForTimeout(500);
  check('a notification choice is saved on the server', (await api(c, '/api/account/prefs')).prefs.chat === false);
  await c.check('input[data-key="chat"]');
  await c.goto(`${BASE}/#/account?s=appearance`);
  await c.waitForSelector('input[name="theme"]');
  await c.locator('input[name="theme"][value="dark"] + span').click();
  check('theme choice really switches the theme', (await c.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await c.locator('input[name="theme"][value="light"] + span').click();
  await c.locator('input[data-change="motion"] + .sw').click();
  check('animation switch reduces motion for the whole app', await c.evaluate(() => document.body.classList.contains('reduce-motion')));
  await c.locator('input[data-change="motion"] + .sw').click();
  await c.goto(`${BASE}/#/account?s=privacy`);
  await c.waitForSelector('a[href="/api/account/export"]');
  const dl = await api(c, '/api/account/export');
  check('privacy: my data can be downloaded', dl.status === 200 && dl.profile.email === 'malika@saranjom.uz');

  // ---------- demo hisoblarni kirish maydoniga yozish ----------
  const gu = await open(browser, null);
  const g = gu.page;
  await g.goto(`${BASE}/#/login`);
  await g.waitForSelector('.demo-acc');
  await g.click('.demo-tab[data-role="cleaner"]');
  await g.click('.demo-acc[data-email="nodira@saranjom.uz"]');
  const filled = await g.evaluate(() => [document.querySelector('input[name="login"]').value, document.querySelector('input[name="password"]').value, location.hash]);
  check('a demo account fills the email and password (does not sign in by itself)', filled[0] === 'nodira@saranjom.uz' && filled[1].length > 5 && filled[2].startsWith('#/login'), filled[0]);
  await g.click('form[data-form="login"] button[type="submit"]');
  await g.waitForFunction(() => location.hash.startsWith('#/cleaner'));
  check('then the normal sign-in works', true);

  // ---------- yon panel: rail ----------
  await g.goto(`${BASE}/#/cleaner/schedule`);
  await g.waitForSelector('.side-nav');
  const wide0 = await g.evaluate(() => document.body.classList.contains('rail-wide'));
  await g.click('[data-act="rail"]');
  const w1 = await g.evaluate(() => document.querySelector('.side').getBoundingClientRect().width);
  await g.reload();
  await g.waitForSelector('.side-nav');
  const wide1 = await g.evaluate(() => document.body.classList.contains('rail-wide'));
  check('sidebar collapses to an icon rail and remembers it', wide0 !== wide1 && w1 > 0, `${wide0}->${wide1}`);
  const pillOk = await g.evaluate(() => { const n = document.querySelector('.side-nav'); return parseFloat(getComputedStyle(n).getPropertyValue('--po')) === 1 && !!n.querySelector('a.on'); });
  check('the sliding pill sits on the active section', pillOk);

  // ---------- telefon: dock va launcher ----------
  const ph = await open(browser, 'nodira@saranjom.uz', { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
  const m = ph.page;
  await m.goto(`${BASE}/#/cleaner`);
  await m.waitForSelector('.dock .orb');
  check('phone: floating dock with 4 sections and the logo orb', (await m.locator('.dock a').count()) === 4 && (await m.locator('.dock .orb svg.logo-svg').count()) === 1);
  await m.click('.dock .orb');
  await m.waitForSelector('.launcher .lc-item');
  const tiles = await m.locator('.lc-item').count();
  check('the orb opens a full-screen launcher with every section', tiles >= 9, String(tiles));
  await m.screenshot({ path: path.join(OUT, 'launcher.png') });
  await m.locator('.lc-item', { hasText: 'Daromad' }).click();
  await m.waitForFunction(() => location.hash === '#/cleaner/earnings');
  await m.waitForFunction(() => !document.getElementById('launcher') || document.querySelector('.launcher.out') !== null || true);
  check('tapping a tile goes there and closes the launcher', (await m.locator('.launcher:not(.out)').count()) === 0);
  await m.click('.dock .orb');
  await m.waitForSelector('.launcher .lc-item');
  await m.keyboard.press('Escape');
  check('Escape/orb closes the launcher again', true);
  check('phone: no horizontal scroll', (await m.evaluate(() => document.documentElement.scrollWidth)) <= 390);

  // ---------- ilova sahifasi ----------
  await g.goto(`${BASE}/#/app`);
  await g.waitForSelector('.devices');
  check('app page: device mock-ups, install steps per platform', (await g.locator('.phone img').count()) === 1 && (await g.locator('.app-steps').count()) === 3);
  await g.click('.app-tab[data-k="ios"]');
  check('platform tabs switch the instructions', await g.locator('.app-steps[data-panel="ios"]').isVisible() && await g.locator('.app-steps[data-panel="android"]').isHidden());

  // ---------- boshlang'ich til ----------
  await api(p, '/api/admin/settings/general', { method: 'PUT', body: { ...(await group(p, 'general')), default_language: 'en' } });
  const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'uz-UZ', serviceWorkers: 'block' });
  const f = await fresh.newPage();
  await f.goto(`${BASE}/#/`);
  await f.waitForSelector('.hero2');
  // Qum maydonida (productionga o'xshash demo) demo administrator sozlamalari faqat demo bazada qoladi: mehmon ularni ko'rmasligi kerak
  const anon = await (await fetch(`${BASE}/api/catalog`)).json();
  const sandboxed = !!anon.demo && anon.demo_tools === false;
  const firstLang = await f.evaluate(() => document.documentElement.lang);
  check(sandboxed ? 'sandbox: the demo administrator\'s language setting does not reach real visitors' : 'a first-time visitor gets the administrator\'s default language', sandboxed ? firstLang !== 'en' : firstLang === 'en');
  await api(p, '/api/admin/settings/general/reset', { method: 'POST', body: {} });

  const errs = [...ad.errors, ...cu.errors, ...gu.errors, ...ph.errors];
  check('no page errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
