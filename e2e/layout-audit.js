// Matn o'z maydonidan chiqib ketishi va bloklarning bir-biriga o'tib ketishini topadi (har rol, har sahifa, har til, har kenglik).
//   WIDTHS=360,768,1280 LANGS=uz,ru,en ROLES=admin,customer node layout-audit.js
// Tekshiruvlar:
//   spill   — matn qatori o'zini o'rab turgan "quti" (fon/chiziq/soya bor element) chegarasidan chiqqan yoki kesilgan
//   overlap — ikki xil elementning matni bir-biriga tushgan
//   siblings — bir ota ichidagi oddiy oqimdagi bloklar bir-birini bosgan
//   controls — tugma/maydonlar bir-birini bosgan
//   hidden  — (telefon) sahifa oxiridagi matn pastki menyu tagida qolgan
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, 'out', 'layout');
const WIDTHS = (process.env.WIDTHS || '320,360,390,430,768,1024,1280,1920').split(',').map(Number);
const LANGS = (process.env.LANGS || 'uz,ru,en').split(',');
const ONLY = process.env.ROLES ? process.env.ROLES.split(',') : null;
const PASSWORD = 'Saranjom-2026';
const EXTRA = (process.env.PAGES || '').split(',').filter(Boolean);

const ROLES = {
  anon: { login: null, pages: ['/', '/services', '/login', '/register', '/register?role=cleaner', '/forgot', '/terms', '/privacy', '/app', '/demo', '/order'] },
  customer: { login: 'malika@saranjom.uz', pages: ['/customer', '/order', '/customer/bookings', '/customer/bookings/:first', '/customer/addresses', '/customer/payments', '/customer/documents', '/doc/contract/:first', '/doc/act/:done', '/chat', '/notifications', '/account', '/account?s=security', '/account?s=notifications', '/account?s=appearance', '/account?s=app', '/account?s=privacy'] },
  cleaner: { login: 'nodira@saranjom.uz', pages: ['/cleaner', '/cleaner/offers', '/cleaner/jobs', '/cleaner/jobs/:first', '/cleaner/schedule', '/cleaner/earnings', '/cleaner/payouts', '/cleaner/profile', '/cleaner/reviews', '/cleaner/documents', '/doc/partner', '/doc/act/:done', '/notifications', '/account', '/account?s=cleaner'] },
  applicant: { login: 'dilnoza@saranjom.uz', pages: ['/cleaner', '/cleaner/profile'] },
  admin: { login: 'admin@saranjom.uz', pages: ['/admin', '/admin/analytics', '/admin/map', '/admin/bookings', '/admin/cleaners', '/admin/users', '/admin/catalog', '/admin/payments', '/admin/payouts', '/admin/contracts', '/doc/contract/34', '/admin/complaints', '/admin/reviews', '/admin/messages', '/admin/audit', '/admin/settings', '/admin/settings?s=booking', '/admin/settings?s=commission', '/admin/settings?s=contracts', '/admin/settings?s=map', '/admin/settings?s=content', '/admin/settings?s=system', '/chat', '/account'] },
};

const probe = (root) => {
  const scope = root ? document.querySelector(root) : document.body;
  if (!scope) return { issues: [], missing: true };
  const issues = [];
  const tag = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && (el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true);
  };
  const fixedRoot = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return p; return null; };
  const closedDetails = (el) => { const d = el.closest('details:not([open])'); return !!d && !el.closest('summary'); };
  // skroll/kesish konteynerida ko'rinmay qolgan qism ustma-ust tushish hisobiga kirmaydi
  const clip = (el, r) => {
    let left = r.left, top = r.top, right = r.right, bottom = r.bottom;
    for (let p = el; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const st = getComputedStyle(p);
      if (st.overflowX === 'visible' && st.overflowY === 'visible') continue;
      const b = p.getBoundingClientRect();
      if (st.overflowX !== 'visible') { left = Math.max(left, b.left); right = Math.min(right, b.right); }
      if (st.overflowY !== 'visible') { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
    }
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  };
  // faqat ekran o'quvchi uchun yashirilgan (clip-path: inset(50%)) qism
  const srOnly = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).clipPath === 'inset(50%)') return true; return false; };
  const skipped = (el) => closedDetails(el) || srOnly(el) || !!el.closest('[aria-hidden="true"], .map-marks, .sr-only, [hidden], svg, script, style, noscript, template, .toast, #toast, .tooltip, .hide-visually, option, textarea, input, select');
  const alpha = (c) => { const m = c.match(/[\d.]+/g) || []; return m.length === 4 ? +m[3] : (m.length === 3 ? 1 : 0); };
  const isBox = (el) => {
    const s = getComputedStyle(el);
    if (alpha(s.backgroundColor) > 0.08 || s.backgroundImage !== 'none') return true;
    if (['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(s['border' + d + 'Width']) > 0 && s['border' + d + 'Style'] !== 'none' && alpha(s['border' + d + 'Color']) > 0.05)) return true;
    return s.boxShadow !== 'none' && /BUTTON|A|LABEL/.test(el.tagName);
  };
  const scroller = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return p; } return null; };
  const lines = [];                         // {el, r}
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || skipped(el) || !visible(el)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) lines.push({ el, r, c: clip(el, r), text: n.textContent.trim().slice(0, 28) });
  }
  // 1) spill
  const seen = new Set();
  for (const { el, r, text } of lines) {
    let box = el; while (box && box !== document.body && !isBox(box)) box = box.parentElement;
    if (!box || box === document.body || box === document.documentElement) continue;
    const b = box.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    if (er.width <= 2 || er.height <= 2) continue;                    // ko'rinmas (clip) matn
    let scrolled = false;                                              // matn skroll qilinadigan konteyner ichida: chegara tekshirilmaydi
    for (let p = el; p && p !== box.parentElement; p = p.parentElement) { const st = getComputedStyle(p); if (/auto|scroll/.test(st.overflowX + st.overflowY)) { scrolled = true; break; } }
    if (scrolled) continue;
    const dx = Math.max(b.left - r.left, r.right - b.right, 0), dy = Math.max(b.top - r.top, r.bottom - b.bottom, 0);
    if (dx > 1.5 || dy > 2.5) {
      const k = tag(box) + '|' + text; if (seen.has(k)) continue; seen.add(k);
      issues.push({ kind: 'spill', msg: `"${text}" ${dx > 1.5 ? 'x+' + Math.round(dx) : ''}${dy > 2.5 ? ' y+' + Math.round(dy) : ''} in ${tag(box)}` });
    }
  }
  // 2) overlap of text lines from different elements
  const inter = (a, b) => { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 0 && h > 0 ? w * h : 0; };
  const shown = lines.filter((l) => l.c.width > 1 && l.c.height > 1).sort((a, b) => a.c.top - b.c.top);
  const oseen = new Set();
  for (let i = 0; i < shown.length; i++) {
    for (let j = i + 1; j < shown.length && shown[j].c.top < shown[i].c.bottom; j++) {
      const a = shown[i], b = shown[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (fixedRoot(a.el) !== fixedRoot(b.el)) continue;           // qotirilgan panel (menyu, sarlavha) ostidan skroll qilinadigan kontent — oddiy holat
      const area = inter(a.c, b.c), min = Math.min(a.c.width * a.c.height, b.c.width * b.c.height);
      if (area > 6 && area > 0.2 * min) {
        const k = a.text + '|' + b.text; if (oseen.has(k)) continue; oseen.add(k);
        issues.push({ kind: 'overlap', msg: `"${a.text}" (${tag(a.el)}) x "${b.text}" (${tag(b.el)})` });
      }
    }
  }
  // 3) in-flow siblings overlapping
  const flow = (el) => { const p = getComputedStyle(el).position; return p === 'static' || p === 'relative'; };
  for (const parent of scope.querySelectorAll('*')) {
    if (skipped(parent) || !visible(parent)) continue;
    const kids = [...parent.children].filter((k) => visible(k) && flow(k) && !skipped(k) && !/^(contents|inline)$/.test(getComputedStyle(k).display) && !k.matches('label.chk input, .switch2 input'));
    if (kids.length < 2 || kids.length > 60) continue;
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 3 && h > 3 && !seen.has('s' + tag(kids[i]) + tag(kids[j]))) {
        seen.add('s' + tag(kids[i]) + tag(kids[j]));
        issues.push({ kind: 'siblings', msg: `${tag(kids[i])} x ${tag(kids[j])} (${Math.round(w)}x${Math.round(h)}px) in ${tag(parent)}` });
      }
    }
  }
  // 4) controls overlapping
  const controls = [...scope.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button]')].filter((el) => visible(el) && !el.closest('.sr-only, .map-marks') && !(el.type === 'checkbox' || el.type === 'radio'));
  for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
    const A = controls[i], B = controls[j];
    if (A.contains(B) || B.contains(A) || fixedRoot(A) !== fixedRoot(B)) continue;
    if ((getComputedStyle(A).position === 'absolute' && A.parentElement.contains(B)) || (getComputedStyle(B).position === 'absolute' && B.parentElement.contains(A))) continue;   // maydon ichidagi tugma (ko'z, tozalash)
    // bir necha qatorga bo'lingan havolaning har qatori alohida solishtiriladi
    const ra = [...A.getClientRects()].map((r) => clip(A, r)), rb = [...B.getClientRects()].map((r) => clip(B, r));
    let area = 0, min = Infinity;
    for (const a of ra) for (const b of rb) { const v = inter(a, b); if (v > area) { area = v; min = Math.min(a.width * a.height, b.width * b.height); } }
    if (area > 20 && area > 0.15 * min) { const k = 'c' + tag(A) + tag(B); if (!seen.has(k)) { seen.add(k); issues.push({ kind: 'controls', msg: `${tag(A)} "${(A.textContent || A.name || '').trim().slice(0, 16)}" x ${tag(B)} "${(B.textContent || B.name || '').trim().slice(0, 16)}"` }); } }
  }
  return { issues };
};

// sahifa pastiga skroll: oxirgi matn pastki menyu tagida qolmasligi kerak
const bottomProbe = () => {
  const dock = document.querySelector('.dock, #dock, .tabbar');
  const d = dock && getComputedStyle(dock).position === 'fixed' ? dock.getBoundingClientRect() : null;
  window.scrollTo(0, document.documentElement.scrollHeight);
  const main = document.getElementById('main') || document.body;
  let last = 0;
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement || n.parentElement.closest('.sr-only,[aria-hidden="true"],[hidden],script,style')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.height > 1 && r.bottom > last && r.bottom <= window.innerHeight + 4) last = r.bottom;
  }
  return d && d.top > 0 && last > d.top + 2 ? { kind: 'hidden', msg: `matn pastki menyu tagida: ${Math.round(last)} > ${Math.round(d.top)}` } : null;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const report = new Map();           // "role path" -> Map(issue -> Set(width|lang))
  let checked = 0;
  for (const [role, spec] of Object.entries(ROLES)) {
    if (ONLY && !ONLY.includes(role)) continue;
    const auth = await browser.newContext();
    if (spec.login) {
      const r = await auth.request.post(`${BASE}/api/auth/login`, { headers: { 'X-Requested-With': 'fetch' }, data: { login: spec.login, password: PASSWORD } });
      if (!r.ok()) { console.log(role, 'login failed', r.status()); continue; }
    }
    const state = await auth.storageState();
    let first = null, done = null;
    if (role === 'customer' || role === 'cleaner') { const r = await (await auth.request.get(`${BASE}/api/bookings`)).json(); const items = r.items || r; first = items[0]?.id; done = items.find((b) => b.status === 'completed')?.id; }
    await auth.close();
    const pages = [...spec.pages, ...(role === 'admin' ? EXTRA : [])];
    for (const lang of LANGS) for (const width of WIDTHS) {
      const mobile = width <= 430;
      const ctx = await browser.newContext({ storageState: state, viewport: { width, height: mobile ? 800 : 900 }, isMobile: mobile, hasTouch: mobile || width === 768, serviceWorkers: 'block', reducedMotion: 'reduce' });
      await ctx.addCookies([{ name: 'lang', value: lang, url: BASE }]);
      await ctx.addInitScript((l) => { try { localStorage.setItem('lang', l); } catch (e) { /* ignore */ } }, lang);
      const page = await ctx.newPage();
      for (const p of pages) {
        const route = p.replace(':first', first).replace(':done', done);
        await page.goto(`${BASE}/#${route}`);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(450);
        let res = await page.evaluate(probe, null);
        if (mobile) { await page.evaluate(() => window.scrollTo(0, 0)); const h = await page.evaluate(bottomProbe); if (h) res.issues.push(h); }
        checked++;
        for (const it of res.issues) {
          const key = `${role} ${p}`; if (!report.has(key)) report.set(key, new Map());
          const m = report.get(key); const k = `${it.kind}: ${it.msg}`;
          if (!m.has(k)) m.set(k, new Set()); m.get(k).add(`${width}${lang === 'uz' ? '' : lang}`);
        }
        if (res.issues.length && process.env.SHOTS) await page.screenshot({ path: path.join(OUT, `${role}_${p.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}_${width}_${lang}.png`), fullPage: true });
      }
      await ctx.close();
    }
  }
  await browser.close();
  let total = 0;
  for (const [key, m] of report) {
    console.log(`\n# ${key}`);
    for (const [k, w] of m) { total++; console.log(`  [${[...w].join(' ')}] ${k}`); }
  }
  console.log(`\nchecked ${checked} page-views; distinct findings: ${total}`);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify([...report].map(([k, m]) => [k, [...m].map(([i, w]) => [i, [...w]])]), null, 1));
  process.exit(0);
})();
