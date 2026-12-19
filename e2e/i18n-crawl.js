// Visits every page of every role in a chosen language and reports UI text that is still in Uzbek.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const LANG = process.argv[2] || 'en';
const WIDTH = +(process.argv[3] || 1280);
const USERS = { anon: null, customer: 'malika@saranjom.uz', cleaner: 'nodira@saranjom.uz', admin: 'admin@saranjom.uz', applicant: 'dilnoza@saranjom.uz' };
const PAGES = {
  anon: ['/', '/services', '/login', '/register', '/register?role=cleaner', '/forgot', '/terms', '/order', '/order?service=1', '/demo', '/privacy'],
  customer: ['/customer', '/order?service=2', '/customer/bookings', '/customer/bookings?g=past', '/customer/bookings/:first', '/customer/addresses', '/customer/payments', '/customer/documents', '/doc/contract/:first', '/chat', '/notifications', '/account'],
  cleaner: ['/cleaner', '/cleaner/offers', '/cleaner/jobs', '/cleaner/jobs?g=past', '/cleaner/jobs/:first', '/cleaner/schedule', '/cleaner/earnings', '/cleaner/profile', '/cleaner/reviews', '/cleaner/payouts', '/cleaner/documents', '/doc/partner', '/notifications', '/account', '/chat'],
  applicant: ['/cleaner', '/cleaner/profile'],
  admin: ['/admin', '/admin/analytics', '/admin/analytics?d=7', '/admin/bookings', '/admin/bookings/:first', '/admin/cleaners', '/admin/users', '/admin/catalog', '/admin/catalog?k=extras', '/admin/catalog?k=areas', '/admin/settings', '/admin/complaints', '/admin/reviews', '/admin/payments', '/admin/messages', '/admin/audit', '/admin/map', '/admin/payouts', '/admin/contracts', '/admin/settings?s=map', '/admin/settings?s=contracts', '/chat', '/account'],
};
// words that only appear in Uzbek UI text (demo data such as names and comments is filtered below)
const UZ = /\b(va|uchun|bilan|yo'q|kerak|bo'lsa|qilish|tanlang|buyurtma\w*|tozalovchi\w*|xizmat\w*|narx\w*|mijoz\w*|manzil\w*|kiriting|yuborish|saqlash|bekor|tasdiq\w*|ro'yxat\w*|sozlam\w*|hisob\w*|kutilmoqda|bajarildi|yakunlandi|tuman\w*|hudud\w*|parol\w*|telefon)\b|[a-z][ʻ'’][a-z]/i;
const DEMO_OK = /(O.zbekcha|Mirzo Ulug|Ko'chish oldidan|Ta.mirdan keyin|Yangi boshlovchiman|Oshxona shkaflarining|Korxona uchun|ko'chasi|Domofon|Yaxshi, lekin|vaqtida|ta'mirdan|Besh yillik|Ofis va kvartiralar|Juda toza|ish tashlab|ma'lumot yo'q ekan)/i;
(async () => {
  const browser = await chromium.launch();
  const dictSrc = await (await fetch(`${BASE}/js/i18n-ru.js`)).text();
  const keys = Object.keys(JSON.parse(dictSrc.slice(dictSrc.indexOf('{'), dictSrc.lastIndexOf('}') + 1)));
  const target = JSON.parse((t => t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1))(await (await fetch(`${BASE}/js/i18n-${LANG}.js`)).text()));
  const keySet = new Set(keys.filter((k) => k.length > 3 && (target[k] ?? k) !== k));
  let strong = 0, weak = 0, pages = 0;
  for (const [role, list] of Object.entries(PAGES)) {
    const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 } });
    await ctx.addInitScript((l) => { try { localStorage.setItem('lang', l); } catch (e) { /* ignore */ } document.cookie = `lang=${l}; path=/`; }, LANG);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (USERS[role]) {
      await page.goto(`${BASE}/#/login`);
      await page.waitForSelector('form[data-form="login"]');
      await page.fill('input[name="login"]', USERS[role]);
      await page.fill('input[name="password"]', 'Saranjom-2026');
      await page.click('form[data-form="login"] button[type="submit"]');
      await page.waitForFunction(() => !location.hash.startsWith('#/login'));
    }
    for (let p of list) {
      if (p.includes(':first')) {
        const id = await page.evaluate(async (path) => { const r = await fetch(path.startsWith('/admin') ? '/api/bookings?limit=1' : '/api/bookings').then((x) => x.json()); return (r.items && r.items[0] && r.items[0].id) || ''; }, p);
        p = p.replace(':first', id);
      }
      await page.goto(`${BASE}/#${p}`);
      await page.waitForSelector('#main h1, #main h2, #main .empty, #main form', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(350);
      pages++;
      const found = await page.evaluate(([keysArr, uzSrc, okSrc]) => {
        const keySet = new Set(keysArr), uz = new RegExp(uzSrc, 'i'), ok = new RegExp(okSrc, 'i');
        const out = { strong: [], weak: [] };
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const attrs = [...document.querySelectorAll('[placeholder],[aria-label],[title],[alt]')].flatMap((el) => ['placeholder', 'aria-label', 'title', 'alt'].map((a) => el.getAttribute(a)).filter(Boolean));
        const texts = [];
        while (walker.nextNode()) { const n = walker.currentNode; if (n.parentElement && !/SCRIPT|STYLE|NOSCRIPT/.test(n.parentElement.tagName)) texts.push(n.textContent.trim()); }
        for (const s of [...texts, ...attrs]) {
          if (!s || s.length < 3) continue;
          if (keySet.has(s)) out.strong.push(s);
          else if (uz.test(s) && !ok.test(s) && !/@/.test(s)) out.weak.push(s.slice(0, 90));
        }
        return out;
      }, [[...keySet], UZ.source, DEMO_OK.source]);
      const s = [...new Set(found.strong)], w = [...new Set(found.weak)];
      if (LANG !== 'uz' && (s.length || w.length)) console.log(`${role} ${p}\n   STRONG: ${JSON.stringify(s)}\n   weak: ${JSON.stringify(w.slice(0, 6))}`);
      strong += s.length; weak += w.length;
    }
    if (errors.length) console.log(role, 'PAGE ERRORS', errors.slice(0, 3));
    await ctx.close();
  }
  console.log(`lang=${LANG} width=${WIDTH}: ${pages} pages, strong=${strong}, weak=${weak}`);
  await browser.close();
})();
