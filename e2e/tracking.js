// Xarita va joylashuv, manzil nuqtasi, hujjat chop etish, hamkorlik shartnomasi va hisob-kitob — brauzerda uchdan-uchga.
// Faqat lokal demo server (SEED_DEMO=1, DEMO_MODE=1). Ma'lumot qo'shadi: demo bazadan boshqasida ishlatmang.
//   PLAYWRIGHT_PATH=... node tracking.js
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'tracking');
const PASSWORD = 'Saranjom-2026';
const H = { 'X-Requested-With': 'fetch' };
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const signIn = async (email, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
    const r = await ctx.request.post(`${BASE}/api/auth/login`, { headers: H, data: { login: email, password: PASSWORD } });
    if (!r.ok()) throw new Error(`${email}: login ${r.status()}`);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${email}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|409)|tile\.openstreetmap|ERR_/.test(m.text())) errors.push(`${email}: ${m.text()}`); });
    const open = async (route, selector) => { await page.goto(`${BASE}/#${route}`); await page.waitForSelector(selector, { timeout: 10000 }); };
    return { ctx, page, open };
  };
  const tracking = async (who, id) => (await (await who.ctx.request.get(`${BASE}/api/bookings/${id}/tracking`)).json()).tracking;
  const markerAt = (page) => page.evaluate(() => document.querySelector('#track-card .map-mark.cleaner')?.style.transform || '');

  const customer = await signIn('jasur@saranjom.uz');
  const cleaner = await signIn('sardor@saranjom.uz');
  const admin = await signIn('admin@saranjom.uz');
  const list = await (await customer.ctx.request.get(`${BASE}/api/bookings`)).json();
  const live = (list.items || list).find((b) => b.status === 'accepted');
  if (!live) throw new Error("jasur@ uchun faol demo buyurtma yo'q: serverni qayta ishga tushiring");

  // 1) demo yurish: mijoz va admin xaritasida ko'rinadi
  await customer.open(`/customer/bookings/${live.id}`, '#track-card .map-mark.home .map-pin');
  await cleaner.open(`/cleaner/jobs/${live.id}`, '[data-act="share-demo"]');
  await cleaner.page.click('[data-act="share-demo"]');
  await cleaner.page.waitForSelector('#share-pill');
  check('the cleaner sees that sharing is on', await cleaner.page.locator('#share-pill').isVisible());
  await customer.page.waitForSelector('#track-card .map-mark.cleaner:not(.stale) .map-pin', { timeout: 15000 });
  const first = await markerAt(customer.page), d1 = (await tracking(customer, live.id)).distance_m;
  await customer.page.waitForTimeout(11000);
  const second = await markerAt(customer.page), d2 = (await tracking(customer, live.id)).distance_m;
  check('the marker moves on the customer map', first !== second && d2 < d1, `${d1} m -> ${d2} m`);
  check('the customer sees distance and time', /\d/.test(await customer.page.locator('#track-card .track-status').textContent()) && /\d/.test(await customer.page.locator('#track-card .track-eta').textContent()));
  await customer.page.screenshot({ path: path.join(OUT, 'customer_live.png') });
  await admin.open('/admin/map', '#map-cleaners .map-item');
  check('the admin map lists the cleaner and shows the marker', (await admin.page.locator('#admin-map .map-mark.cleaner').count()) === 1 && (await admin.page.locator('#admin-map .map-mark.job').count()) >= 3);
  await admin.page.locator('[data-act="map-filter"][data-k="pending"]').click();
  check('the status filter narrows the map', (await admin.page.locator('#admin-map .map-mark.job:not(.pending)').count()) === 0 && (await admin.page.locator('#admin-map .map-mark.job.pending').count()) >= 1);
  await admin.page.locator('[data-act="map-filter"][data-k="all"]').click();
  await admin.page.screenshot({ path: path.join(OUT, 'admin_map.png') });

  // 2) boshqa sahifaga o'tsa ham davom etadi, to'xtatsa mijozda yo'qoladi
  await cleaner.page.goto(`${BASE}/#/cleaner/earnings`);
  await cleaner.page.waitForTimeout(800);
  check('sharing survives moving to another page', await cleaner.page.locator('#share-pill').isVisible());
  await cleaner.page.locator('#share-pill [data-act="share-stop"]').click();
  await cleaner.page.waitForSelector('#share-pill', { state: 'detached' });
  await customer.page.waitForSelector('#track-card .map-mark.cleaner', { state: 'detached', timeout: 12000 });
  check('stopping removes the cleaner from the customer map', (await tracking(customer, live.id)).location === null);

  // 3) haqiqiy (brauzer) joylashuvi
  await cleaner.ctx.grantPermissions(['geolocation'], { origin: BASE });
  await cleaner.ctx.setGeolocation({ latitude: 41.2995, longitude: 69.2101, accuracy: 12 });
  await cleaner.open(`/cleaner/jobs/${live.id}`, '[data-act="share-start"]');
  await cleaner.page.click('[data-act="share-start"]');
  await cleaner.page.waitForFunction(() => !!document.getElementById('share-pill'));
  await cleaner.page.waitForTimeout(2500);
  const real = (await tracking(customer, live.id)).location;
  check('the browser position reaches the server', !!real && real.source !== 'demo' && Math.abs(real.lat - 41.2995) < 0.001, JSON.stringify(real && { lat: real.lat, source: real.source }));

  // 4) chiqish ulashishni to'xtatadi
  await cleaner.page.locator('[data-act="logout"]').first().click();
  await cleaner.page.waitForTimeout(1500);
  check('signing out stops sharing', (await cleaner.page.locator('#share-pill').count()) === 0);

  // 5) manzil nuqtasi
  const label = `E2E ${Date.now() % 100000}`;
  await customer.open('/customer/addresses', '[data-act="addr-edit"]');
  await customer.page.locator('button.btn[data-act="addr-edit"][data-id="0"]').click();
  await customer.page.waitForSelector('#modal .map-box.pick.map');
  await customer.page.fill('#modal input[name="label"]', label);
  await customer.page.fill('#modal input[name="street"]', "Namuna ko'chasi, 1-uy");
  await customer.page.locator('#modal .map-box.pick').scrollIntoViewIfNeeded();
  await customer.page.locator('#modal .map-box.pick').click({ position: { x: 90, y: 110 } });
  const picked = await customer.page.inputValue('#modal input[name="lat"]');
  check('tapping the map fills the address point', /^4\d\.\d+/.test(picked), picked);
  await customer.page.waitForTimeout(1500);                                  // xarita rasmlari yuklansin
  await customer.page.screenshot({ path: path.join(OUT, 'pin_picker.png') });
  await customer.page.click('#modal button[type="submit"]');
  const card = customer.page.locator('.row-card', { hasText: label });
  await card.waitFor();
  check('the saved address shows that it is pinned', (await card.locator('.pinned').count()) === 1);
  await card.locator('[data-act="addr-del"]').click();
  await customer.page.locator('#modal [data-c="1"]').click();
  await card.waitFor({ state: 'detached' });

  // 6) shartnomani chop etish: faqat hujjat qoladi
  await customer.open(`/doc/contract/${live.id}`, 'article.doc');
  await customer.page.emulateMedia({ media: 'print' });
  const printed = await customer.page.evaluate(() => {
    const shown = (s) => { const el = document.querySelector(s); return !!el && el.checkVisibility(); };
    return { doc: shown('article.doc'), header: shown('#header'), side: shown('#side'), tabs: shown('#tabs'), button: shown('[data-act="print"]') };
  });
  check('printing shows only the document', printed.doc && !printed.header && !printed.side && !printed.tabs && !printed.button, JSON.stringify(printed));
  await customer.page.screenshot({ path: path.join(OUT, 'contract_print.png'), fullPage: true });
  await customer.page.emulateMedia({ media: 'screen' });

  // 7) hamkorlik shartnomasi (hali imzolanmagan bo'lsa)
  const marina = await signIn('marina@saranjom.uz');
  await marina.open('/doc/partner', 'article.doc');
  if (await marina.page.locator('form[data-form="sign-partner"]').count()) {
    await marina.page.check('form[data-form="sign-partner"] input[name="accept"]');
    await marina.page.click('form[data-form="sign-partner"] button[type="submit"]');
    await marina.page.waitForSelector('article.doc .signed');
  }
  check('the partnership agreement is accepted', (await marina.page.locator('article.doc .signed').count()) === 1);

  // 8) hisob-kitobni qayd etish
  await admin.open('/admin/payouts', '#main .tbl th.num');
  const due = admin.page.locator('[data-act="settle-open"]');
  if (await due.count()) {
    const before = await (await admin.ctx.request.get(`${BASE}/api/admin/payouts`)).json();
    await due.first().click();
    await admin.page.waitForSelector('#modal form[data-form="settle"]');
    await admin.page.click('#modal form[data-form="settle"] button[type="submit"]');
    await admin.page.waitForSelector('#modal form[data-form="settle"]', { state: 'detached' });
    const after = await (await admin.ctx.request.get(`${BASE}/api/admin/payouts`)).json();
    check('the settlement is recorded', after.settlements.length === before.settlements.length + 1, `${before.settlements.length} -> ${after.settlements.length}`);
  } else check('the settlement is recorded', true, "(qoldiq yo'q, o'tkazib yuborildi)");

  check('no errors in the browser', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e.message); process.exit(1); });
