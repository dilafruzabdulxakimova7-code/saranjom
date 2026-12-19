// UI audit: every page, every role, required widths. Read-only against a local throwaway server.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const OUT = process.env.OUT || path.join(__dirname, 'out', 'shots_before');
const WIDTHS = (process.env.WIDTHS || '320,360,390,430,768,1024,1280,1440,1920').split(',').map(Number);
const SHOT_AT = new Set([360, 768, 1440]);
const PASSWORD = 'Saranjom-2026';
const THEME = process.env.THEME || 'light';
const UILANG = process.env.UILANG || 'uz';
const ROLES = {
  anon: { login: null, pages: ['/', '/services', '/login', '/register', '/register?role=cleaner', '/forgot', '/terms', '/order', '/order?service=2', '/demo'] },
  customer: { login: 'malika@saranjom.uz', pages: ['/customer', '/order', '/order?service=2', '/customer/bookings', '/customer/bookings/:first', '/customer/addresses', '/customer/payments', '/customer/documents', '/chat', '/notifications', '/account'] },
  cleaner: { login: 'nodira@saranjom.uz', pages: ['/cleaner', '/cleaner/offers', '/cleaner/jobs', '/cleaner/jobs/:first', '/cleaner/schedule', '/cleaner/earnings', '/cleaner/profile', '/cleaner/reviews', '/cleaner/payouts', '/cleaner/documents', '/doc/partner', '/notifications', '/account'] },
  applicant: { login: 'dilnoza@saranjom.uz', pages: ['/cleaner', '/cleaner/offers', '/cleaner/profile'] },
  admin: { login: 'admin@saranjom.uz', pages: ['/admin', '/admin/analytics', '/admin/bookings', '/admin/cleaners', '/admin/users', '/admin/catalog', '/admin/settings', '/admin/complaints', '/admin/reviews', '/admin/payments', '/admin/messages', '/admin/audit', '/admin/map', '/admin/payouts', '/admin/contracts', '/chat', '/account'] },
};

const probe = (vw) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const tag = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  const all = [...document.body.querySelectorAll('*')].filter(vis);
  const scrolls = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
  const offenders = all.filter((el) => el.getBoundingClientRect().right > vw + 1 && !scrolls(el)).map(tag);
  const controls = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button]')].filter(vis);
  const inline = (el) => el.tagName === 'A' && getComputedStyle(el).display === 'inline';
  const small = controls.filter((el) => { if (inline(el) || el.type === 'checkbox' || el.type === 'radio') return false; const r = el.getBoundingClientRect(); return r.height < 40 || r.width < 40; }).map(tag);
  const smallFont = controls.filter((el) => /INPUT|SELECT|TEXTAREA/.test(el.tagName) && parseFloat(getComputedStyle(el).fontSize) < 16).map(tag);
  const unnamed = controls.filter((el) => {
    if (/INPUT|SELECT|TEXTAREA/.test(el.tagName)) return !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !/submit|button/.test(el.type);
    return !el.textContent.trim() && !el.getAttribute('aria-label') && !el.getAttribute('title');
  }).map((el) => tag(el) + (el.name ? `[name=${el.name}]` : '') + (el.placeholder ? `[ph]` : ''));
  const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const lowContrast = [];
  for (const el of all) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    let bg = null, image = false;
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.backgroundImage !== 'none') { image = true; break; }
      const c = parse(s.backgroundColor);
      if (c.length === 3 || c[3] > 0.95) { bg = c; break; }
      if (c[3] > 0) { image = true; break; }
    }
    if (image || el.closest('[disabled]')) continue;
    bg = bg || [255, 255, 255];
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    const ratio = (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05);
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (ratio < (big ? 3 : 4.5)) lowContrast.push(`${tag(el)} ${ratio.toFixed(2)}`);
  }
  const clipped = all.filter((el) => { const s = getComputedStyle(el); return el.scrollWidth > el.clientWidth + 1 && (s.textOverflow === 'ellipsis' || /hidden|clip/.test(s.overflowX)) && [...el.childNodes].some((n) => n.textContent.trim()) && el.id !== 'main'; }).map((el) => tag(el) + ' "' + el.textContent.trim().slice(0, 24) + '"');
  const uniq = (a) => [...new Set(a)];
  return {
    overflow: document.documentElement.scrollWidth - vw,
    clipped: uniq(clipped).slice(0, 6),
    offenders: uniq(offenders).slice(0, 5),
    small: { n: small.length, ex: uniq(controls.filter((el) => small.includes(tag(el))).map((el) => { const b = el.getBoundingClientRect(); return tag(el) + ' "' + el.textContent.trim().slice(0, 14) + '" ' + Math.round(b.width) + 'x' + Math.round(b.height); })).filter((x) => { const [w, h] = x.split(' ').pop().split('x').map(Number); return w < 40 || h < 40; }).slice(0, 3) },
    smallFont: smallFont.length,
    unnamed: uniq(unnamed),
    lowContrast: uniq(lowContrast),
    h1: document.querySelectorAll('h1').length,
    links: uniq([...document.querySelectorAll('a[href^="#/"]')].filter(vis).map((a) => a.getAttribute('href').slice(1))),
    title: document.title,
    lang: document.documentElement.lang,
    textLength: (document.getElementById('main') || document.body).innerText.length,
  };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const results = [];
  for (const [role, spec] of Object.entries(ROLES)) {
    const auth = await browser.newContext();
    if (spec.login) {
      const r = await auth.request.post(`${BASE}/api/auth/login`, { headers: { 'X-Requested-With': 'fetch' }, data: { login: spec.login, password: PASSWORD } });
      if (!r.ok()) { console.log(role, 'login failed', r.status()); continue; }
    }
    const state = await auth.storageState();
    let first = null;
    if (role === 'customer' || role === 'cleaner') {
      const r = await (await auth.request.get(`${BASE}/api/bookings`)).json();
      first = (r.items || r)[0]?.id;
    }
    await auth.close();
    for (const width of WIDTHS) {
      const mobile = width <= 430;
      const ctx = await browser.newContext({ storageState: state, viewport: { width, height: mobile ? 800 : 900 }, isMobile: mobile, hasTouch: mobile || width === 768, serviceWorkers: 'block', colorScheme: THEME });
      await ctx.addCookies([{ name: 'lang', value: UILANG, url: BASE }]);
      const page = await ctx.newPage();
      let errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 160)));
      page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
      for (const p of spec.pages) {
        const route = p.replace(':first', first);
        errors = [];
        await page.goto(`${BASE}/#${route}`);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(150);
        const r = await page.evaluate(probe, width);
        results.push({ role, page: p, width, url: new URL(page.url()).hash, errors: [...new Set(errors)], ...r });
        if (SHOT_AT.has(width)) await page.screenshot({ path: path.join(OUT, `${role}_${p.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}_${width}.png`), fullPage: true });
      }
      await ctx.close();
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results));

  const key = (r) => `${r.role}${r.page}`;
  const group = (pred, fmt) => { const m = new Map(); for (const r of results) if (pred(r)) { const k = key(r); if (!m.has(k)) m.set(k, { w: [], d: fmt(r) }); m.get(k).w.push(r.width); } return [...m].map(([k, v]) => `  ${k} @${v.w.join(',')} ${v.d}`); };
  const section = (title, lines) => console.log(`\n## ${title} (${lines.length})\n${lines.slice(0, 40).join('\n') || '  none'}`);
  console.log('pages checked:', results.length);
  section('horizontal overflow', group((r) => r.overflow > 1, (r) => `+${r.overflow}px`));
  section('elements cut off at the right edge', group((r) => r.offenders.length, (r) => r.offenders.join(' ')));
  section('truncated text', group((r) => r.clipped.length, (r) => r.clipped.join(' ; ')));
  section('console errors / failed requests', group((r) => r.errors.length, (r) => r.errors.join(' | ')));
  section('controls under 40px (touch widths)', group((r) => r.width <= 430 && r.small.n, (r) => `${r.small.n}: ${r.small.ex.join(' ')}`));
  section('inputs under 16px', group((r) => r.width <= 430 && r.smallFont, (r) => `${r.smallFont}`));
  section('controls without accessible name', group((r) => r.width === 360 && r.unnamed.length, (r) => r.unnamed.join(' ')));
  section('text below WCAG AA contrast', group((r) => r.width === 1440 && r.lowContrast.length, (r) => r.lowContrast.slice(0, 6).join('; ')));
  section('no h1', group((r) => r.width === 360 && !r.h1, () => ''));
  section('redirected', group((r) => r.width === 360 && r.url !== '#' + r.page && !r.page.includes(':first'), (r) => `-> ${r.url}`));
  console.log('\n## links visible on admin dashboard');
  for (const w of [360, 1440]) { const r = results.find((x) => x.role === 'admin' && x.page === '/admin' && x.width === w); if (r) console.log(`  ${w}: ${r.links.join(' ')}`); }
  console.log('html lang:', [...new Set(results.map((r) => r.lang))].join(','), '| titles:', [...new Set(results.map((r) => r.title))].slice(0, 6).join(' / '));
})();
