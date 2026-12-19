// Yon panelni yig'ish: joylashuv, faol bo'lim belgisi, maslahat yozuvi, planshet va past ekran.
// Ishga tushirish: demo server 8765-portda; `node sidebar.js`
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs'), path = require('path');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const PW = process.env.DEMO_PW || 'Saranjom-2026';
const OUT = path.join(__dirname, 'out', 'sidebar');
fs.mkdirSync(OUT, { recursive: true });

const ROLES = { customer: ['jasur@saranjom.uz', '/customer/documents'], cleaner: ['nodira@saranjom.uz', '/cleaner/documents'], admin: ['admin@saranjom.uz', '/admin/settings'] };
let passed = 0, failed = 0;
const check = (name, ok, info = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : info}`); };

const state = (page) => page.evaluate(() => {
  const box = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const nav = document.querySelector('.side-nav'), on = nav.querySelector('a.on'), nr = nav.getBoundingClientRect(), or = on?.getBoundingClientRect();
  return {
    side: box('.side'), main: box('#main'), pill: box('.side-pill'), on: box('.side-nav a.on'), avatar: box('.side-user .avatar'), out: box('.side .out'),
    activeVisible: !!on && or.top >= nr.top - 1 && or.bottom <= nr.bottom + 1,
    labelShown: getComputedStyle(document.querySelector('.side-nav a span')).opacity !== '0',
    overflowX: document.documentElement.scrollWidth - innerWidth, vh: innerHeight,
  };
});
const aligned = (s) => s.pill && s.on && Math.abs(s.pill.t - s.on.t) <= 2 && Math.abs(s.pill.h - s.on.h) <= 2;
const settle = (page) => page.waitForTimeout(800);
const tipFor = async (page) => {
  await page.mouse.move(600, 300);
  await page.locator('.side-nav a.on').hover();               // ko'rinib turgan band: hover o'zi skroll qilmasin
  await page.waitForTimeout(150);
  return page.evaluate(() => { const tip = document.querySelector('.side-tip'); if (!tip) return null; const r = tip.getBoundingClientRect(), s = document.querySelector('.side').getBoundingClientRect(); return { text: tip.textContent, clear: r.left >= s.right && r.right <= innerWidth }; });
};

(async () => {
  const browser = await chromium.launch();
  for (const [role, [login, route]] of Object.entries(ROLES)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await ctx.request.post(`${BASE}/api/auth/login`, { headers: { 'X-Requested-With': 'fetch' }, data: { login, password: PW } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/#${route}`);
    await page.waitForSelector('.side-nav a.on');
    await settle(page);

    let s = await state(page);
    check(`${role}: wide by default on a desktop`, s.side.w > 200 && s.labelShown && aligned(s), JSON.stringify([s.side.w, s.pill, s.on]));

    await page.click('.side-toggle');
    await settle(page);
    s = await state(page);
    check(`${role}: collapses to a narrow rail`, s.side.w < 90 && !s.labelShown && s.main.l >= s.side.r && s.overflowX <= 0, JSON.stringify([s.side.w, s.main.l, s.side.r, s.overflowX]));
    check(`${role}: active marker follows after collapsing`, aligned(s), JSON.stringify([s.pill, s.on]));
    let tip = await tipFor(page);
    check(`${role}: the collapsed rail shows a name on hover`, !!tip?.text && tip.clear, JSON.stringify(tip));
    await page.screenshot({ path: path.join(OUT, `${role}_rail.png`) });

    await page.reload();
    await page.waitForSelector('.side-nav a.on');
    await settle(page);
    s = await state(page);
    check(`${role}: stays collapsed after reload`, s.side.w < 90 && aligned(s), String(s.side.w));

    await page.click('.side-toggle');
    await settle(page);
    s = await state(page);
    check(`${role}: expands again with the marker in place`, s.side.w > 200 && s.labelShown && aligned(s), JSON.stringify([s.side.w, s.pill, s.on]));

    // kompyuterda "keng" tanlagan odam planshet o'lchamiga o'tadi
    await page.setViewportSize({ width: 1000, height: 700 });
    await settle(page);
    s = await state(page);
    check(`${role}: tablet width gets the rail`, s.side.w < 90 && !s.labelShown && s.main.l >= s.side.r && s.overflowX <= 0 && aligned(s), JSON.stringify([s.side.w, s.overflowX, s.pill, s.on]));
    check(`${role}: shrinking the window keeps the current page in view`, s.activeVisible, JSON.stringify([s.on, s.side]));
    check(`${role}: the avatar is centred in the rail`, Math.abs((s.avatar.l + s.avatar.r) / 2 - (s.side.l + s.side.r) / 2) <= 2, JSON.stringify([s.avatar, s.side]));
    tip = await tipFor(page);
    check(`${role}: tablet rail shows a name on hover`, !!tip?.text && tip.clear, JSON.stringify(tip));
    await page.screenshot({ path: path.join(OUT, `${role}_tablet.png`) });

    await page.setViewportSize({ width: 1280, height: 900 });
    await settle(page);
    s = await state(page);
    check(`${role}: back on the desktop it is wide again`, s.side.w > 200 && s.labelShown && aligned(s), String(s.side.w));

    // past ekran: faol bo'lim va "Chiqish" ko'rinib turadi
    for (const [w, h] of [[1280, 500], [900, 500]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.reload();
      await page.waitForSelector('.side-nav a.on');
      await settle(page);
      s = await state(page);
      check(`${role}: ${w}x${h} keeps the current page and sign-out in view`, s.activeVisible && s.out.b <= s.vh && s.out.t >= 0 && aligned(s), JSON.stringify([s.activeVisible, s.out, s.vh, s.pill, s.on]));
    }
    await page.screenshot({ path: path.join(OUT, `${role}_short.png`) });
    check(`${role}: no errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${passed}/${passed + failed} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
