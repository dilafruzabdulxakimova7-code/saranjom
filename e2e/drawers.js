// Batafsil panellari (drawer): har rolda ko'rsatkich/diagramma/qator bosilganda ma'lumot chiqishi, klaviatura va fokus.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'drawers');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

async function open(browser, email, width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600 });
  await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'uz'); } catch (e) { /* ignore */ } });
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
const drawer = (p) => p.locator('#drawer .drawer');
const waitBody = async (p) => { await p.waitForSelector('#drawer.in .dr-body > *:not(.dr-skel)'); await p.waitForTimeout(600); };

(async () => {
  const browser = await chromium.launch();

  // ---------------- admin ----------------
  const ad = await open(browser, 'admin@saranjom.uz');
  const p = ad.page;
  await p.goto(`${BASE}/#/admin`);
  await p.waitForSelector('.kpi2.drill');
  const cards = await p.locator('.kpi2.drill').count();
  check('admin dashboard: 8 KPI cards are clickable', cards === 8, String(cards));
  await p.locator('.kpi2.drill[data-arg="completed"]').click();
  await waitBody(p);
  check('KPI opens a side drawer with the completed bookings', (await drawer(p).locator('.dr-row').count()) >= 3 && /Bajarilgan/.test(await drawer(p).locator('h3').textContent()));
  check('the page behind is inert and focus moved into the drawer', (await p.evaluate(() => document.getElementById('main').inert && !!document.activeElement.closest('#drawer'))));
  await p.screenshot({ path: path.join(OUT, 'admin_kpi.png') });
  await p.locator('#drawer .dr-row').first().click();
  await waitBody(p);
  check('a row opens the booking inside the same drawer (with back button)', (await drawer(p).locator('.dr-kv').count()) >= 1 && (await p.locator('.dr-back:not([hidden])').count()) === 1);
  check('booking drawer shows price split for the admin', /Komissiya/.test(await drawer(p).textContent()));
  await p.screenshot({ path: path.join(OUT, 'admin_booking.png') });
  await p.click('.dr-back');
  await waitBody(p);
  check('back returns to the list', (await drawer(p).locator('.dr-row').count()) >= 3);
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.getElementById('drawer'));
  check('Escape closes it and the page is usable again', await p.evaluate(() => !document.getElementById('main').inert));
  await p.locator('.kpi2.drill[data-arg="revenue"]').click();
  await waitBody(p);
  check('revenue drawer has chart, services and top cleaners', (await drawer(p).locator('svg.chart2').count()) === 1 && (await drawer(p).locator('.dr-bars li').count()) >= 1);
  await p.screenshot({ path: path.join(OUT, 'admin_revenue.png') });
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.getElementById('drawer'));
  await p.locator('.chart .col[data-drawer="day"]').nth(7).click();
  await waitBody(p);
  check('a chart column opens that day', (await drawer(p).locator('h3').textContent()).match(/\d\d\.\d\d\.\d{4}/) !== null);
  await p.keyboard.press('Escape');

  await p.goto(`${BASE}/#/admin/users`);
  await p.waitForSelector('.link-btn[data-drawer="user"]');
  await p.locator('.link-btn[data-drawer="user"]').nth(2).click();
  await waitBody(p);
  check('a person opens their profile drawer with stats, bookings and actions', (await drawer(p).locator('.dr-stat').count()) >= 3 && (await drawer(p).locator('[data-act="usr-block"]').count()) === 1);
  await p.keyboard.press('Escape');

  await p.goto(`${BASE}/#/admin/analytics?d=90`);
  await p.waitForSelector('.heat td[data-drawer="slot"]');
  await p.locator('.heat td[data-drawer="slot"]').first().click();
  await waitBody(p);
  check('a heat-map cell lists exactly those bookings', (await drawer(p).locator('.dr-row').count()) >= 1);
  await p.keyboard.press('Escape');
  await p.locator('.kpi2.drill[data-arg="completed"]').click();
  await waitBody(p);
  check('analytics KPI explains how it is calculated and lists the bookings', /Qanday|Davrda|Bajarilgan/.test(await drawer(p).textContent()) && (await drawer(p).locator('.dr-note').count()) === 1);
  await p.keyboard.press('Escape');
  await p.locator('.funnel li[data-drawer]').nth(2).click();
  await waitBody(p);
  check('a funnel step lists its bookings', (await drawer(p).locator('.dr-row').count()) >= 1);
  await p.keyboard.press('Escape');
  await p.locator('.leaders li[data-drawer]').first().focus();
  await p.keyboard.press('Enter');
  await waitBody(p);
  check('leaderboard rows open by keyboard (Enter)', (await drawer(p).locator('.dr-stat').count()) >= 3);
  await p.keyboard.press('Escape');

  // ---------------- admin: qolgan bo'limlar ----------------
  await p.goto(`${BASE}/#/admin/payments`);
  await p.waitForSelector('#pay-tbl tbody tr');
  await p.waitForTimeout(500);
  check('payments: summary boxes above the table', (await p.locator('.sumbar .dr-stat').count()) >= 3);
  const rowsAll = await p.locator('#pay-tbl tbody tr:not([hidden])').count();
  await p.fill('input[data-target="pay-tbl"]', 'zzzz-yo\'q');
  check('payments: live filter hides non-matching rows', (await p.locator('#pay-tbl tbody tr:not([hidden])').count()) === 0 && rowsAll > 0);
  await p.fill('input[data-target="pay-tbl"]', '');
  check('payments: clearing the filter brings every row back', (await p.locator('#pay-tbl tbody tr:not([hidden])').count()) === rowsAll);
  await p.locator('#pay-tbl tbody tr').first().click();
  await waitBody(p);
  check('payments: a row opens the booking drawer', (await drawer(p).locator('.dr-kv').count()) >= 1 && /Komissiya/.test(await drawer(p).textContent()));
  await p.keyboard.press('Escape');
  await p.goto(`${BASE}/#/admin/audit`);
  await p.waitForSelector('#audit-tbl tbody tr');
  const auditObj = p.locator('#audit-tbl .link-btn[data-drawer]').first();
  if (await auditObj.count()) { await auditObj.click(); await waitBody(p); check('audit: an object opens its drawer', (await drawer(p).locator('.dr-body').count()) === 1); await p.keyboard.press('Escape'); }
  await p.goto(`${BASE}/#/admin/cleaners`);
  await p.waitForSelector('.link-btn[data-drawer="user"]');
  await p.locator('.link-btn[data-drawer="user"]').first().click();
  await waitBody(p);
  check('cleaners: a name opens the profile drawer', (await drawer(p).locator('.dr-stat').count()) >= 3);
  await p.keyboard.press('Escape');

  // ---------------- cleaner ----------------
  const cl = await open(browser, 'nodira@saranjom.uz');
  await cl.page.goto(`${BASE}/#/cleaner`);
  await cl.page.waitForSelector('.level-card');
  await cl.page.locator('.level-card').click();
  await waitBody(cl.page);
  check('level card opens the ladder with thresholds', (await drawer(cl.page).locator('.dr-ladder li').count()) === 5);
  await cl.page.screenshot({ path: path.join(OUT, 'cleaner_level.png') });
  await cl.page.keyboard.press('Escape');
  await cl.page.locator('.kpi.drill[data-drawer="earn"]').click();
  await waitBody(cl.page);
  check('earnings card lists this month\'s jobs', (await drawer(cl.page).locator('.dr-stat').count()) === 3);
  await cl.page.keyboard.press('Escape');
  await cl.page.locator('.dist li[data-drawer]').first().click();
  await waitBody(cl.page);
  check('rating row opens the reviews with that rating', (await drawer(cl.page).locator('h3').textContent()).includes('Baholar'));
  await cl.page.keyboard.press('Escape');
  await cl.page.goto(`${BASE}/#/cleaner/schedule`);
  await cl.page.waitForSelector('.sched-job');
  await cl.page.locator('.sched-job').first().click();
  await waitBody(cl.page);
  check('a schedule card previews the job without leaving the page', cl.page.url().includes('/cleaner/schedule') && (await drawer(cl.page).locator('.dr-kv').count()) === 1 && /ulushingiz/.test(await drawer(cl.page).textContent()));
  check('cleaner never sees the customer price in the drawer', !/Komissiya/.test(await drawer(cl.page).textContent()));
  await cl.page.keyboard.press('Escape');

  // ---------------- customer, phone width ----------------
  const cu = await open(browser, 'malika@saranjom.uz', 390);
  await cu.page.goto(`${BASE}/#/customer`);
  await cu.page.waitForSelector('.kpi.drill');
  await cu.page.locator('.kpi.drill[data-arg="spent"]').click();
  await waitBody(cu.page);
  await cu.page.waitForFunction(() => getComputedStyle(document.querySelector('#drawer .drawer')).transform === 'none');
  const box = await drawer(cu.page).boundingBox();
  check('on a phone the drawer is a bottom sheet', box.width <= 392 && box.y > 60 && box.y < 400, JSON.stringify([Math.round(box.width), Math.round(box.y)]));
  await cu.page.screenshot({ path: path.join(OUT, 'customer_sheet.png') });
  await cu.page.click('[data-act="drawer-close"]');
  await cu.page.waitForFunction(() => !document.getElementById('drawer'));
  await cu.page.locator('.chart .col[data-drawer="cstat"]').last().click();
  await waitBody(cu.page);
  check('a month bar lists that month\'s bookings', /\d\d\.\d{4}/.test(await drawer(cu.page).locator('h3').textContent()));
  check('no horizontal scroll with the drawer open', (await cu.page.evaluate(() => document.documentElement.scrollWidth)) <= 390);

  const errs = [...ad.errors, ...cl.errors, ...cu.errors];
  check('no page errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
