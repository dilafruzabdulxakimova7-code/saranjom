// Kirish oynasidagi tayyor demo hisoblar: tanlasa maydonlar to'ladi, «Kirish» bosilsa kirib ketadi (har rol uchun).
// Productionga o'xshash rejimda ham, lokal demo rejimda ham ishlaydi:
//   APP_ENV=production DEMO_MODE=1 COOKIE_SECURE=0 ... uvicorn app.main:app --port 8765     (qum maydoni)
//   PLAYWRIGHT_PATH=... node demo-login.js
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'demo-login');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const ROLES = [
  ['customer', 'malika@saranjom.uz', '#/customer', 'Mijoz'],
  ['cleaner', 'nodira@saranjom.uz', '#/cleaner', 'Tozalovchi'],
  ['admin', 'admin@saranjom.uz', '#/admin', 'Administrator'],
];

(async () => {
  // Qum maydoni (productionga o'xshash: APP_ENV=production DEMO_MODE=1) yoki lokal dev demo: ba'zi tekshiruvlar faqat qum maydoniga tegishli
  const anon = await (await fetch(`${BASE}/api/catalog`)).json();
  const SANDBOX = !!anon.demo && anon.demo_tools === false;
  console.log(SANDBOX ? 'mode: sandbox (production-like)' : 'mode: local development demo');
  const browser = await chromium.launch();
  const errors = [];
  const fresh = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
    await ctx.addCookies([{ name: 'lang', value: opts.lang || 'uz', url: BASE }]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|409|429)|tile\.openstreetmap|ERR_/.test(m.text())) errors.push(m.text()); });
    return { ctx, page };
  };

  // 1) kirish oynasida ro'yxat, tablar, birinchi ekranda ko'rinishi
  let { ctx, page } = await fresh();
  await page.goto(`${BASE}/#/login`);
  await page.waitForSelector('.demo-pick');
  const picker = await page.evaluate(() => {
    const r = document.querySelector('.demo-pick').getBoundingClientRect();
    return { tabs: document.querySelectorAll('.demo-tab').length, accounts: document.querySelectorAll('.demo-acc').length, top: r.top, bottom: r.bottom, vh: innerHeight };
  });
  check('the login page lists the demo accounts above the fold', picker.tabs === 3 && picker.accounts === 11 && picker.bottom <= picker.vh, JSON.stringify(picker));
  await page.screenshot({ path: path.join(OUT, 'login_desktop.png') });
  await page.click('.demo-tab[data-role="cleaner"]');
  check('switching the tab shows the cleaners', await page.locator('.demo-list[data-role="cleaner"]').isVisible() && !(await page.locator('.demo-list[data-role="customer"]').isVisible()));
  await ctx.close();

  // 2) har rol: tanlash -> maydonlar to'ladi -> «Kirish» -> kirib ketadi
  for (const [role, email, hash] of ROLES) {
    ({ ctx, page } = await fresh());
    await page.goto(`${BASE}/#/login`);
    await page.waitForSelector('.demo-pick');
    await page.click(`.demo-tab[data-role="${role}"]`);
    await page.click(`.demo-acc[data-email="${email}"]`);
    const filled = await page.evaluate(() => ({ login: document.querySelector('input[name="login"]').value, pw: document.querySelector('input[name="password"]').value.length, hash: location.hash,
      status: document.querySelector('.demo-status').textContent, focused: document.activeElement?.type === 'submit' }));
    check(`${role}: picking an account fills the fields, it does not sign in by itself`, filled.login === email && filled.pw >= 8 && filled.hash.startsWith('#/login') && filled.focused && filled.status.length > 10, JSON.stringify(filled));
    await page.click('form[data-form="login"] button[type="submit"]');
    await page.waitForFunction((h) => location.hash.startsWith(h), hash, { timeout: 10000 });
    const me = await (await ctx.request.get(`${BASE}/api/auth/me`)).json();
    const cat = await page.evaluate(async () => { const m = await import('/js/core.js'); const c = await m.loadCatalog(); return { sandbox: c.sandbox, testCard: c.payments.test_card, tools: c.demo_tools }; });
    check(`${role}: after signing in the page uses the demo catalog, not the one it loaded as a guest`, cat.sandbox === SANDBOX && cat.testCard === true && cat.tools === true, JSON.stringify(cat));
    check(`${role}: pressing Kirish signs in`, me.user && me.user.email === email && me.user.is_demo === true && me.user.role === role, JSON.stringify(me.user && { e: me.user.email, d: me.user.is_demo }));
    await page.waitForSelector('.side-nav a.on');
    await page.screenshot({ path: path.join(OUT, `${role}_after_login.png`) });
    await ctx.close();
  }

  // 3) demo administrator faqat demo ma'lumotni ko'radi; to'lov kartasi demo uchun yoqilgan
  ({ ctx, page } = await fresh());
  await page.goto(`${BASE}/#/login?demo=admin@saranjom.uz`);
  await page.waitForSelector('.demo-acc.on');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/admin'));
  const users = await (await ctx.request.get(`${BASE}/api/admin/users`)).json();
  if (SANDBOX) check('the demo admin sees only demo accounts', users.items.length >= 10 && users.items.every((u) => u.email.endsWith('@saranjom.uz')), String(users.items.length));
  else check('the demo admin sees the demo accounts', users.items.length >= 10, String(users.items.length));
  const system = await (await ctx.request.get(`${BASE}/api/admin/system`)).json();
  check('the demo admin cannot see the real server address or secrets', !JSON.stringify(system).match(/SECRET|SERVICE_KEY|password/i), '');
  await ctx.close();

  // 4) ketma-ket ko'p kirish va noto'g'ri parol demo'ni bloklamaydi
  ({ ctx, page } = await fresh());
  let ok = 0;
  for (let i = 0; i < 12; i++) {
    const r = await ctx.request.post(`${BASE}/api/auth/login`, { headers: { 'X-Requested-With': 'fetch' }, data: { login: ROLES[i % 3][1], password: 'Saranjom-2026' } });
    ok += r.ok() ? 1 : 0;
  }
  if (SANDBOX) for (let i = 0; i < 12; i++) await ctx.request.post(`${BASE}/api/auth/login`, { headers: { 'X-Requested-With': 'fetch' }, data: { login: 'malika@saranjom.uz', password: `noto'g'ri-${i}-Parol` } });          // oddiy serverda bu IP ni to'sadi (to'g'ri himoya), keyingi qadamlarni buzmaslik uchun faqat qum maydonida
  const after = await ctx.request.post(`${BASE}/api/auth/login`, { headers: { 'X-Requested-With': 'fetch' }, data: { login: 'jasur@saranjom.uz', password: 'Saranjom-2026' } });
  if (SANDBOX) check('twelve demo sign-ins and twelve wrong passwords later the demo still opens', ok === 12 && after.ok(), `${ok}/12, after=${after.status()}`);
  else check('twelve demo sign-ins in a row work', ok === 12 && after.ok(), `${ok}/12, after=${after.status()}`);
  await ctx.close();

  // 5) telefon: tanlash va kirish
  ({ ctx, page } = await fresh({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await page.goto(`${BASE}/#/login`);
  await page.waitForSelector('.demo-pick');
  const phone = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, tabH: Math.min(...[...document.querySelectorAll('.demo-tab, .demo-acc')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().height)) }));
  check('phone: nothing overflows and the buttons are easy to tap', phone.over <= 0 && phone.tabH >= 40, JSON.stringify(phone));
  await page.tap('.demo-acc[data-email="malika@saranjom.uz"]');
  await page.tap('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'), null, { timeout: 10000 });
  check('phone: the demo customer signs in', true);
  await page.screenshot({ path: path.join(OUT, 'phone_after_login.png') });
  await ctx.close();

  check('no errors in the browser', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error(e.message); process.exit(1); });
