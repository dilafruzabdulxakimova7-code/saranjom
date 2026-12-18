// Sahifa og'irligi va Core Web Vitals (LCP, CLS) — lokal serverda, throttling'siz. Natijalar nisbiy ko'rsatkich sifatida.
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
(async () => {
  const browser = await chromium.launch();
  for (const [name, w, h, mobile] of [['desktop 1280', 1280, 800, false], ['phone 390', 390, 844, true]]) {
    for (const route of ['/', '/login', '/order']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      let bytes = 0, files = 0; const types = {};
      page.on('response', async (r) => { try { const b = (await r.body()).length; const k = (r.headers()['content-type'] || '').split(';')[0] || 'other'; bytes += b; files++; types[k] = (types[k] || 0) + b; } catch { /* aborted */ } });
      await page.addInitScript(() => {
        window.__v = { lcp: 0, cls: 0 };
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(`${BASE}/#${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      const v = await page.evaluate(() => ({ ...window.__v, nav: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd }));
      const top = Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k.split('/').pop()} ${Math.round(n / 1024)}K`).join(', ');
      console.log(`${name} ${route.padEnd(7)} ${files} files, ${Math.round(bytes / 1024)} KB | LCP ${Math.round(v.lcp)} ms, CLS ${v.cls.toFixed(3)} | ${top}`);
      await ctx.close();
    }
  }
  await browser.close();
})();
