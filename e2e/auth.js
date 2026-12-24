// Login / register / reset in a real browser (server started with REQUIRE_EMAIL_CODE=1, no real email).
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'shots_p5');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

async function open(browser, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: width < 700, hasTouch: width < 700, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|409|422|429|401)/.test(m.text())) errors.push(m.text()); });
  return { ctx, page, errors, width };
}
const go = async (s, hash) => { await s.page.goto(`${BASE}/#${hash}`); await s.page.waitForSelector('#main h1'); await s.page.waitForTimeout(400); };
const overflow = (s) => s.page.evaluate((w) => document.documentElement.scrollWidth - w, s.width);
const code = async (s) => ((await s.page.locator('.info-box, #reset-note').filter({ hasText: /\d{6}/ }).first().textContent()).match(/\d{6}/) || [])[0];

(async () => {
  const browser = await chromium.launch();
  for (const [theme, width] of [['light', 320], ['light', 360], ['light', 1280], ['dark', 360], ['dark', 1280]]) {
    const s = await open(browser, width);
    await s.ctx.addInitScript((th) => localStorage.setItem('theme', th), theme);
    for (const p of ['/login', '/register', '/forgot']) {
      await go(s, p);
      const o = await overflow(s);
      check(`${p} ${theme} ${width}: no overflow, one h1, photo panel adapts (benefits only on wide screens)`,
        o <= 0 && (await s.page.locator('#main h1:visible').count()) === 1 && (await s.page.locator('.auth-side').isVisible()) && (await s.page.locator('.auth-points:visible').count() > 0) === width >= 900, `(${o})`);
      await s.page.screenshot({ path: path.join(OUT, `${p.slice(1)}_${theme}_${width}.png`), fullPage: true });
    }
    check(`${theme} ${width}: no errors`, s.errors.length === 0, s.errors.join(' | ').slice(0, 200));
    await s.ctx.close();
  }

  const s = await open(browser, 360);
  const { page } = s;
  await go(s, '/login');
  const pw = page.locator('input[name="password"]');
  await pw.fill('secret');
  await page.click('.pw-toggle');
  check('show password', (await pw.getAttribute('type')) === 'text' && (await page.locator('.pw-toggle').getAttribute('aria-pressed')) === 'true');
  await page.click('.pw-toggle');
  check('hide password', (await pw.getAttribute('type')) === 'password');

  await page.fill('input[name="login"]', 'malika@saranjom.uz');
  await pw.fill('Saranjom-2026');
  await page.uncheck('input[name="remember"]');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'));
  let cookie = (await s.ctx.cookies()).find((c) => c.name === 'access_token');
  check('without "remember me" the cookie ends with the browser', cookie && cookie.expires === -1 && cookie.httpOnly);
  await s.ctx.clearCookies();

  await page.reload();
  await go(s, '/register');
  const email = `brauzer${Date.now()}@t.uz`;
  await page.fill('input[name="full_name"]', 'Brauzer Sinov');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', 'ab');
  check('rules start unmet', (await page.locator('.pw-rules li.ok').count()) === 1);
  await page.fill('input[name="password"]', 'Uzun-Parol-77');
  check('rules turn green', (await page.locator('.pw-rules li.ok').count()) === 4);
  await page.fill('input[name="password2"]', 'Uzun-Parol-78');
  await page.check('input[name="accept_terms"]');
  await page.click('form[data-form="register"] button[type="submit"]');
  await page.waitForSelector('.field-err');
  check('mismatched confirmation is shown under the field', (await page.locator('.field-err').textContent()).length > 3 && (await page.locator('.verify').isHidden()));

  await page.fill('input[name="password2"]', 'Uzun-Parol-77');
  await page.click('form[data-form="register"] button[type="submit"]');
  await page.waitForSelector('.verify:not([hidden])');
  const first = await code(s);
  check('code step appears', !!first && (await overflow(s)) <= 0);
  await page.screenshot({ path: path.join(OUT, 'register_code_360.png'), fullPage: true });

  await page.click('[data-act="signup-resend"]');
  await page.waitForSelector('.form-err:not([hidden])');
  check('quick resend is refused with a message', (await page.locator('.form-err').textContent()).length > 3);

  await page.fill('input[name="email"]', `x${email}`);
  await page.locator('input[name="full_name"]').focus();
  check('changing the email closes the code step', await page.locator('.verify').isHidden());
  await page.fill('input[name="email"]', email);
  await page.locator('input[name="full_name"]').focus();
  const second = `z${email}`;
  await page.fill('input[name="email"]', second);
  await page.click('form[data-form="register"] button[type="submit"]');
  await page.waitForSelector('.verify:not([hidden])');
  const good = await code(s);
  await page.fill('input[name="code"]', good === '000000' ? '111111' : '000000');
  await page.click('form[data-form="register"] button[type="submit"]');
  await page.waitForSelector('.form-err:not([hidden])');
  check('wrong code is refused', (await page.evaluate(() => location.hash)).startsWith('#/register'));
  await page.fill('input[name="code"]', good);
  await page.click('form[data-form="register"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'));
  check('right code signs the new user in', true);
  const me = await page.evaluate(() => fetch('/api/auth/me').then((r) => r.json()));
  check('new account is email verified', me.user.email === second && me.user.email_verified === true);

  await go(s, '/account?s=devices');
  check('session list names the device', /Chrome/.test(await page.locator('.sess').first().evaluate((el) => el.closest('.card').textContent)) || /Shu qurilma/.test(await page.locator('#main').textContent()));
  await go(s, '/account?s=security');
  const form = page.locator('form[data-form="password"]');
  await form.locator('input[name="current"]').fill('Uzun-Parol-77');
  await form.locator('input[name="new"]').fill('Yangi-Parol-88');
  await form.locator('input[name="new2"]').fill('Yangi-Parol-89');
  await form.locator('button[type="submit"]').click();
  await form.locator('.field-err').waitFor();
  check('password change also asks to repeat', true);
  await form.locator('input[name="new2"]').fill('Yangi-Parol-88');
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('form[data-form="password"] input[name="new"]').value === '', null, { timeout: 8000 }).catch(() => {});
  check('password changed', (await form.locator('input[name="new"]').inputValue()) === '', `(${await page.locator('.toast').last().textContent().catch(() => '')})`);
  check('account page: no overflow', (await overflow(s)) <= 0, `(${await overflow(s)})`);
  await s.ctx.clearCookies();

  await page.reload();
  await go(s, '/forgot');
  await page.fill('form[data-form="forgot"] input[name="email"]', second);
  await page.click('form[data-form="forgot"] button[type="submit"]');
  await page.waitForSelector('form[data-form="reset"]:not([hidden])');
  const reset = await code(s);
  await page.fill('form[data-form="reset"] input[name="code"]', reset);
  await page.fill('form[data-form="reset"] input[name="password"]', 'Tiklangan-Parol-9');
  await page.fill('form[data-form="reset"] input[name="password2"]', 'Tiklangan-Parol-9');
  await page.click('form[data-form="reset"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/login'));
  await page.evaluate(() => sessionStorage.removeItem('next'));          // chiqib ketilgan sahifa (hisob sozlamalari) eslab qolinadi; bu qadam yangi kirishni tekshiradi
  await page.fill('input[name="login"]', second);
  await page.fill('input[name="password"]', 'Tiklangan-Parol-9');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'));
  check('reset password works for login', true);
  cookie = (await s.ctx.cookies()).find((c) => c.name === 'access_token');
  check('with "remember me" the cookie is kept', cookie.expires > Date.now() / 1000 + 6 * 86400);

  await s.ctx.clearCookies();
  await page.reload();
  await go(s, '/register');
  await page.selectOption('#header .lang', 'ru');
  await page.waitForTimeout(700);
  const ru = await page.locator('#main').textContent();
  check('register page in Russian', /Повторите пароль/.test(ru) && /Заглавная буква/.test(ru) && !/Parol|takrorlang/i.test(ru));
  check('no errors in flows', s.errors.length === 0, s.errors.join(' | ').slice(0, 200));
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
