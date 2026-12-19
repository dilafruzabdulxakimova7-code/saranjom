// Live checklist + photo report end to end (local throwaway server, demo data).
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'progress');
fs.mkdirSync(OUT, { recursive: true });
const before = path.join(__dirname, '..', 'frontend', 'img', 'process-before-960.webp'), after = path.join(__dirname, '..', 'frontend', 'img', 'process-after-960.webp');
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

async function login(browser, email, width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600, serviceWorkers: process.env.BLOCK_SW ? 'block' : 'allow' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|409)/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${BASE}/#/login`);
  await page.waitForSelector('form[data-form="login"]');
  await page.fill('input[name="login"]', email);
  await page.fill('input[name="password"]', 'Saranjom-2026');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => !location.hash.startsWith('#/login'));
  return { ctx, page, errors };
}
const api = (page, url) => page.evaluate((u) => fetch(u).then((r) => r.json().then((j) => ({ status: r.status, ...j }))), url);

(async () => {
  const browser = await chromium.launch();
  const cl = await login(browser, 'nodira@saranjom.uz');
  const jobs = (await api(cl.page, '/api/bookings?group=active')).items;
  const job = jobs.find((j) => j.status === 'in_progress') || jobs.find((j) => j.status === 'accepted') || jobs[0];
  check('cleaner has a job to work on', !!job, job ? `#${job.id} ${job.status}` : '');
  const id = job.id;

  // the customer who owns it
  let cu = null, cuEmail = null;
  for (const email of ['malika@saranjom.uz', 'aziz@saranjom.uz']) {
    const c = await login(browser, email);
    if ((await api(c.page, `/api/bookings/${id}`)).status === 200) { cu = c; cuEmail = email; break; }
    await c.ctx.close();
  }
  check('found the booking customer', !!cu);

  // sinov takrorlanuvchan bo'lishi uchun: oldingi ishga tushirishdan qolgan belgilar va suratlar tozalanadi
  {
    const cur = (await api(cl.page, `/api/bookings/${id}`)).booking;
    for (const k of (cur.tasks || []).filter((x) => x.done)) await cl.page.evaluate(([u]) => fetch(u, { method: 'POST', headers: { 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' }, body: JSON.stringify({ done: false }) }), [`/api/bookings/${id}/tasks/${encodeURIComponent(k.key)}`]);
  }
  for (const ph of (await api(cl.page, `/api/bookings/${id}`)).booking.photos || []) await cl.page.evaluate(([u]) => fetch(u, { method: 'DELETE', headers: { 'X-Requested-With': 'fetch' } }), [`/api/bookings/${id}/photos/${ph.id}`]);

  // ---- cleaner page
  await cl.page.goto(`${BASE}/#/cleaner/jobs/${id}`);
  await cl.page.waitForSelector('#live-card');
  await cl.page.waitForTimeout(700);                                  // sahifa almashish animatsiyasi tugasin
  check('cleaner sees tracker and live checklist', (await cl.page.locator('#tracker .track li').count()) === 5 && (await cl.page.locator('#live-card input[type=checkbox]').count()) >= 5);
  if (job.status === 'accepted') {
    await cl.page.click('[data-act="job-start"]');
    await cl.page.waitForSelector('#live-card .live-pill');
    check('start button works and the live badge appears', true);
    await cl.page.waitForTimeout(400);
  }
  const interactive = true;
  check('checkboxes are enabled while the job runs', interactive ? (await cl.page.locator('#live-card input:not([disabled])').count()) > 0 : true);
  const startRing = (await cl.page.locator('#live-card .ring b').textContent()).trim();
  // Ro'yxat sahifaning o'rtasida, sticky sarlavhadan pastda turadigan qilib aylantiriladi; bosganda sahifa sakramasligi kerak
  await cl.page.evaluate(() => { const top = document.getElementById('live-card').getBoundingClientRect().top + scrollY; window.scrollTo({ top: Math.max(0, top - 140), behavior: 'instant' }); });
  const scrollable = await cl.page.evaluate(() => scrollY > 50);
  const scrollBefore = await cl.page.evaluate(() => Math.round(scrollY));
  const total = +startRing.split('/')[1];
  // Haqiqiy sichqoncha bosishi: Playwright'ning o'z "ko'rinishga aylantirish"i sahifani siljitmasligi uchun nuqtaga bosiladi
  const press = async (n) => {
    await cl.page.waitForFunction((k) => { const r = document.querySelectorAll('#live-card .task')[k].getBoundingClientRect(); return r.top > 70 && r.bottom < innerHeight; }, n);
    const box = await cl.page.locator('#live-card .task').nth(n).boundingBox();
    await cl.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await press(0);
  await cl.page.waitForTimeout(350);
  await press(1);
  await cl.page.waitForFunction((n) => document.querySelector('#live-card .ring b').textContent.trim().startsWith(String(n)), +startRing.split('/')[0] + 2 > total ? total : +startRing.split('/')[0] + 2).catch(() => {});
  const ringNow = (await cl.page.locator('#live-card .ring b').textContent()).trim();
  check('ticking updates progress in place', ringNow !== startRing, `${startRing} -> ${ringNow}`);
  check('page did not jump to the top', !scrollable || Math.abs((await cl.page.evaluate(() => Math.round(scrollY))) - scrollBefore) <= 4, `${scrollBefore} -> ${await cl.page.evaluate(() => Math.round(scrollY))}`);

  // photos
  await cl.page.locator('input[data-kind="before"]').setInputFiles(before);
  await cl.page.waitForSelector('#photos-card .thumbs img');
  await cl.page.locator('input[data-kind="after"]').setInputFiles(after);
  await cl.page.waitForSelector('#photos-card .compare');
  check('before and after photos uploaded, comparison slider built from them', (await cl.page.locator('#photos-card .thumb').count()) >= 2);
  await cl.page.waitForFunction(() => [...document.querySelectorAll('#photos-card .thumb img')].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  const loaded = await cl.page.evaluate(() => [...document.querySelectorAll('#photos-card .thumb img')].every((i) => i.complete && i.naturalWidth > 0));
  check('thumbnails really load (authenticated image route)', loaded);
  await cl.page.screenshot({ path: path.join(OUT, 'cleaner_job_1280.png'), fullPage: true });

  // ---- customer page
  await cu.page.goto(`${BASE}/#/customer/bookings/${id}`);
  await cu.page.waitForFunction((i) => location.hash.endsWith(`/bookings/${i}`) && document.querySelector('#live-card') && !document.querySelector('.kpi'), id);
  await cu.page.waitForTimeout(500);
  const custRing = (await cu.page.locator('#live-card .ring b').textContent()).trim();
  check('customer sees the same progress', custRing === ringNow, `${custRing}`);
  check('customer checklist is read-only', (await cu.page.locator('#live-card input:not([disabled])').count()) === 0);
  check('customer sees the photo report and comparison', (await cu.page.locator('#photos-card .compare').count()) === 1 && (await cu.page.locator('#photos-card .thumb').count()) >= 2);
  check('customer tracker marks the job as running', (await cu.page.locator('#tracker li.done').count()) >= 3);
  await cu.page.screenshot({ path: path.join(OUT, 'customer_booking_1280.png'), fullPage: true });
  // live: cleaner ticks one more, customer's page refreshes by itself
  await cl.page.locator('#live-card .task').nth(2).click();
  await cl.page.waitForTimeout(500);
  const expected = (await cl.page.locator('#live-card .ring b').textContent()).trim();
  await cu.page.waitForFunction((v) => document.querySelector('#live-card .ring b')?.textContent.trim() === v, expected, { timeout: 20000 }).catch(() => {});
  check('customer page updates by itself (live)', (await cu.page.locator('#live-card .ring b').textContent()).trim() === expected, expected);

  // strangers cannot open the photos
  const photoId = await cu.page.evaluate(() => document.querySelector('#photos-card .thumb button').dataset.src);
  const other = await login(browser, ['malika@saranjom.uz', 'aziz@saranjom.uz'].find((e) => e !== cuEmail));
  const mine = await cu.page.evaluate((u) => fetch(u).then((r) => r.status), photoId);
  const theirs = await other.page.evaluate((u) => fetch(u).then((r) => r.status), photoId);
  check('owner opens the photo, another customer gets 404', mine === 200 && theirs === 404, `${mine}/${theirs}`);

  // receipt and rebook
  await cu.page.click('[data-act="receipt-open"]');
  await cu.page.waitForSelector('.receipt');
  check('receipt opens with a print button', (await cu.page.locator('.receipt [data-act="print"]').count()) === 1 && /SARANJOM/.test(await cu.page.locator('.receipt').textContent()));
  await cu.page.screenshot({ path: path.join(OUT, 'receipt.png') });
  await cu.page.click('.modal-x');
  const done = (await api(cu.page, '/api/bookings?group=past')).items.find((b) => b.status === 'completed');
  if (done) {
    await cu.page.goto(`${BASE}/#/customer/bookings/${done.id}`);
    await cu.page.waitForSelector('[data-act="rebook"]');
    await cu.page.click('[data-act="rebook"]');
    await cu.page.waitForFunction(() => location.hash.startsWith('#/order'));
    await cu.page.waitForSelector('#wiz');
    const wiz = await cu.page.evaluate(() => JSON.parse(sessionStorage.getItem('wiz')));
    check('rebook opens the order wizard with the same choices', wiz.service_id === done.service_id && wiz.rooms === done.rooms && wiz.bathrooms === done.bathrooms, JSON.stringify([wiz.service_id, wiz.rooms, wiz.bathrooms]));
  }

  // finishing warns about what is missing
  await cl.page.goto(`${BASE}/#/cleaner/jobs/${id}`);
  await cl.page.waitForSelector('[data-act="job-complete"]');
  await cl.page.click('[data-act="job-complete"]');
  await cl.page.waitForSelector('#modal form[data-form="complete"]');
  check('finish dialog warns about unticked items', (await cl.page.locator('#modal .warn-box').count()) === 1);
  await cl.page.click('#modal [data-act="modal-close"]');

  // phone width
  const mob = await login(browser, 'nodira@saranjom.uz', 360);
  await mob.page.goto(`${BASE}/#/cleaner/jobs/${id}`);
  await mob.page.waitForSelector('#live-card');
  await mob.page.waitForTimeout(600);
  check('job page has no horizontal scroll at 360', (await mob.page.evaluate(() => document.documentElement.scrollWidth)) <= 360, String(await mob.page.evaluate(() => document.documentElement.scrollWidth)));
  await mob.page.screenshot({ path: path.join(OUT, 'cleaner_job_360.png'), fullPage: true });

  // delete a photo
  await cl.page.goto(`${BASE}/#/cleaner/jobs/${id}`);
  await cl.page.waitForSelector('.thumb-x');
  const n0 = await cl.page.locator('#photos-card .thumb').count();
  await cl.page.locator('.thumb-x').first().click();
  await cl.page.waitForFunction((n) => document.querySelectorAll('#photos-card .thumb').length === n, n0 - 1);
  check('photo can be removed', true);

  const errs = [...cl.errors, ...cu.errors, ...mob.errors, ...other.errors];
  check('no page errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
