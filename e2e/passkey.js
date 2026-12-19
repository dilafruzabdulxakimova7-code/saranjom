// Passkey end to end: Chromium virtual authenticator (stands in for fingerprint / face / PIN), local server only.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://localhost:8765';
const OUT = path.join(__dirname, 'out', 'passkey');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

(async () => {
  const browser = await chromium.launch();
  const width = 360;
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|409)/.test(m.text())) errors.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const count = async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials.length;
  const go = async (hash) => { await page.goto(`${BASE}/#${hash}`); await page.waitForSelector('#main h1'); await page.waitForTimeout(400); };
  const overflow = () => page.evaluate((w) => document.documentElement.scrollWidth - w, width);
  const logout = async () => { await ctx.clearCookies(); await page.reload(); };
  const toastText = async () => { await page.waitForSelector('.toast'); return page.locator('.toast').last().textContent(); };
  const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));

  await go('/login');
  await page.fill('input[name="login"]', 'malika@saranjom.uz');
  await page.fill('input[name="password"]', 'Saranjom-2026');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'));
  await go('/account?s=security');
  const form = page.locator('form[data-form="passkey"]');
  check('account page offers to add this device', (await form.count()) === 1);
  check('device name is prefilled', (await form.locator('input[name="name"]').inputValue()).includes('Chrome'));

  await form.locator('input[name="password"]').fill('Notogri-Parol-1');
  await form.locator('button[type="submit"]').click();
  await form.locator('.form-err:not([hidden])').waitFor();
  check('wrong password is refused, nothing created', (await count()) === 0);

  await form.locator('input[name="password"]').fill('Saranjom-2026');
  await form.locator('button[type="submit"]').click();
  await page.waitForSelector('[data-act="passkey-delete"]');
  check('passkey added', (await count()) === 1);
  check('account page: no overflow at 360', (await overflow()) <= 0, `(${await overflow()})`);
  await page.locator('[data-act="passkey-delete"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(OUT, 'account_360.png') });

  await clearToasts();
  await page.locator('form[data-form="passkey"] input[name="password"]').fill('Saranjom-2026');
  await page.locator('form[data-form="passkey"] button[type="submit"]').click();
  check('same device cannot be added twice', /allaqachon/.test(await toastText()) && (await count()) === 1);

  await logout();
  await go('/login');
  check('login offers passkey', (await page.locator('[data-act="passkey-login"]').count()) === 1 && (await overflow()) <= 0);
  await page.screenshot({ path: path.join(OUT, 'login_360.png'), fullPage: true });
  await page.click('[data-act="passkey-login"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'));
  const me = await page.evaluate(() => fetch('/api/auth/me').then((r) => r.json()));
  check('signed in with the passkey, no password typed', me.user && me.user.email === 'malika@saranjom.uz');

  await logout();
  await go('/login');
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
  await clearToasts();
  await page.click('[data-act="passkey-login"]');
  const refused = await toastText();
  check('failed fingerprint or PIN does not sign in', (await page.evaluate(() => location.hash)).startsWith('#/login'), `(${refused})`);
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });

  await page.click('[data-act="passkey-login"]');
  await page.waitForFunction(() => location.hash.startsWith('#/customer'));
  await go('/account?s=security');
  await page.click('[data-act="passkey-delete"]');
  await page.locator('dialog button, .modal button, .sheet button').filter({ hasText: "O'chirish" }).last().click();
  await page.waitForFunction(() => !document.querySelector('[data-act="passkey-delete"]'));
  check('passkey removed from the account', true);
  await logout();
  await go('/login');
  await page.click('[data-act="passkey-login"]');
  await page.locator('form[data-form="login"] .form-err:not([hidden])').waitFor();
  check('removed passkey no longer signs in', (await page.evaluate(() => location.hash)).startsWith('#/login'));
  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 250));

  const old = await browser.newContext();
  await old.addInitScript(() => { delete window.PublicKeyCredential; });
  const plain = await old.newPage();
  await plain.goto(`${BASE}/#/login`);
  await plain.waitForSelector('form[data-form="login"]');
  check('browser without WebAuthn shows no passkey button', (await plain.locator('[data-act="passkey-login"]').count()) === 0);
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
