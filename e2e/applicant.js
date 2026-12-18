// Applicant flow end to end in a real browser against the throwaway local server.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'shots_p4');
const PASSWORD = 'Saranjom-2026';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

async function login(browser, email, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: width < 700, hasTouch: width < 700 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/403/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${BASE}/#/login`);
  await page.fill('form[data-form="login"] input[name="login"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('#main form button[type="submit"]');
  await page.waitForFunction(() => !location.hash.startsWith('#/login'));
  return { ctx, page, errors, width };
}

const go = async (s, hash) => { await s.page.goto(`${BASE}/#${hash}`); await s.page.waitForSelector('#main h1'); await s.page.waitForTimeout(450); };
const overflow = (s) => s.page.evaluate((w) => document.documentElement.scrollWidth - w, s.width);
const shot = (s, name) => s.page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });

(async () => {
  const browser = await chromium.launch();
  const worker = await login(browser, 'dilnoza@saranjom.uz', 360);
  await go(worker, '/cleaner');
  check('pending: four step checklist', (await worker.page.locator('.checklist li').count()) === 4);
  check('pending: no reapply button', (await worker.page.locator('[data-act="reapply"]').count()) === 0);
  check('pending home: no overflow at 360', (await overflow(worker)) <= 0, `(${await overflow(worker)})`);
  await shot(worker, 'applicant_pending_360');

  await go(worker, '/cleaner/profile');
  // a large noisy photo (what a phone camera produces) must be shrunk before upload
  const big = await worker.page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3200; c.height = 2400;
    const g = c.getContext('2d'); const d = g.createImageData(c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    const url = c.toDataURL('image/jpeg', 0.95);
    return url.slice(url.indexOf(',') + 1);
  });
  const buffer = Buffer.from(big, 'base64');
  await worker.page.setInputFiles('input[data-kind="id_card"]', { name: 'id.jpg', mimeType: 'image/jpeg', buffer });
  await worker.page.waitForSelector('[data-act="doc-delete"][data-kind="id_card"]', { timeout: 30000 });
  const list = await worker.page.evaluate(() => fetch('/api/cleaner/documents').then((r) => r.json()));
  check('upload saved', list.items.length === 1 && list.items[0].mime === 'image/jpeg');
  check('large photo shrunk in the browser', list.items[0].size < buffer.length, `(${buffer.length} -> ${list.items[0].size})`);

  await worker.page.setInputFiles('input[data-kind="reference"]', { name: 'ref.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%test\n') });
  await worker.page.waitForSelector('[data-act="doc-delete"][data-kind="reference"]');
  await worker.page.setInputFiles('input[data-kind="photo"]', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('<html>not an image</html>') });
  await worker.page.waitForTimeout(900);
  check('fake image is refused with a message', (await worker.page.locator('.toast').last().textContent()).includes('JPG') && (await worker.page.locator('[data-act="doc-delete"][data-kind="photo"]').count()) === 0);
  check('profile: no overflow at 360', (await overflow(worker)) <= 0, `(${await overflow(worker)})`);
  await shot(worker, 'applicant_profile_360');

  await worker.page.click('[data-act="doc-delete"][data-kind="reference"]');
  await worker.page.locator('dialog button, .modal button, .sheet button').filter({ hasText: "O'chirish" }).last().click();
  await worker.page.waitForFunction(() => !document.querySelector('[data-act="doc-delete"][data-kind="reference"]'));
  check('delete removes the document', true);

  await go(worker, '/cleaner');
  check('after upload: document step is done', (await worker.page.locator('.checklist li.done').count()) === 2);

  const admin = await login(browser, 'admin@saranjom.uz', 1280);
  await go(admin, '/admin/cleaners?status=pending');
  const card = admin.page.locator('.card', { hasText: 'dilnoza@saranjom.uz' });
  const chip = card.locator('a.chip').first();
  check('admin sees the document chip', (await chip.count()) === 1, `(${await chip.textContent().catch(() => '')})`);
  const [popup] = await Promise.all([admin.ctx.waitForEvent('page'), chip.click()]);
  await popup.waitForLoadState();
  const res = await admin.page.evaluate(async (href) => { const r = await fetch(href); return [r.status, r.headers.get('content-type')]; }, await chip.getAttribute('href'));
  check('admin can open it', res[0] === 200 && res[1] === 'image/jpeg', JSON.stringify(res));
  await popup.close();
  await shot(admin, 'admin_pending_1280');

  await card.locator('[data-act="cl-reject"]').click();
  await admin.page.fill('form[data-form="reject"] input[name="reason"]', 'Hujjat aniq ko‘rinmayapti');
  await admin.page.click('form[data-form="reject"] button[type="submit"]');
  await admin.page.waitForTimeout(700);

  await go(worker, '/cleaner/profile');
  await go(worker, '/cleaner');
  check('rejected: reason and reapply shown', (await worker.page.locator('[data-act="reapply"]').count()) === 1 && (await worker.page.locator('#main').textContent()).includes('Hujjat aniq'));
  check('rejected: no overflow at 360', (await overflow(worker)) <= 0, `(${await overflow(worker)})`);
  await shot(worker, 'applicant_rejected_360');
  await worker.page.click('[data-act="reapply"]');
  await worker.page.waitForFunction(() => !document.querySelector('[data-act="reapply"]'));
  check('reapply returns to pending', (await worker.page.locator('.checklist li').count()) === 4 && (await worker.page.locator('.checklist li.bad').count()) === 0);

  check('no page errors (worker)', worker.errors.filter((e) => !/415/.test(e)).length === 0, worker.errors.join(' | ').slice(0, 300));
  check('no page errors (admin)', admin.errors.length === 0, admin.errors.join(' | ').slice(0, 300));
  await browser.close();
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
})();
