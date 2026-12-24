// Xizmat ishchisi: dastur qobig'i oldindan keshlanadi (offlayn ham ochiladi), rasmlar kesh-birinchi, shaxsiy ma'lumot (API) HECH QACHON keshlanmaydi.
const VERSION = 'v10';
const SHELL_CACHE = `saranjom-shell-${VERSION}`;
const IMAGE_CACHE = `saranjom-img-${VERSION}`;
const MAX_IMAGES = 80;
const SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/css/features.css',
  '/css/glass.css',
  '/css/pages.css',
  '/css/styles.css',
  '/js/app.js',
  '/js/bus.js',
  '/js/core.js',
  '/js/drawer.js',
  '/js/early.js',
  '/js/i18n-en.js',
  '/js/i18n-ru.js',
  '/js/logo.js',
  '/js/map.js',
  '/js/palette.js',
  '/js/passkey.js',
  '/js/prefs.js',
  '/js/pwa.js',
  '/js/theme.js',
  '/js/ui.js',
  '/js/views-admin.js',
  '/js/views-analytics.js',
  '/js/views-app.js',
  '/js/views-billing.js',
  '/js/views-cleaner.js',
  '/js/views-contracts.js',
  '/js/views-customer.js',
  '/js/views-demo.js',
  '/js/views-drawers.js',
  '/js/views-home.js',
  '/js/views-legal.js',
  '/js/views-progress.js',
  '/js/views-public.js',
  '/js/views-schedule.js',
  '/js/views-settings.js',
  '/js/views-shared.js',
  '/js/views-track.js',
  '/icons/logo.svg',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => ![SHELL_CACHE, IMAGE_CACHE].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const cacheable = (res) => res.ok && !/no-store/i.test(res.headers.get('cache-control') || '');

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await Promise.race([fetch(request), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
    if (cacheable(res)) cache.put(request, res.clone());
    return res;
  } catch {
    return (await cache.match(request)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (cacheable(res)) {
    cache.put(request, res.clone());
    const keys = await cache.keys();
    if (keys.length > MAX_IMAGES) await cache.delete(keys[0]);       // eng eskisi chiqariladi
  }
  return res;
}

async function navigate(request) {
  try { return await fetch(request); }
  catch { return (await caches.match('/index.html')) || (await caches.match('/offline.html')) || Response.error(); }
}

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/')) return;                        // shaxsiy ma'lumot: to'g'ridan-to'g'ri tarmoqqa, keshga tushmaydi
  if (r.mode === 'navigate') return e.respondWith(navigate(r));
  if (u.pathname.startsWith('/img/') || u.pathname.startsWith('/icons/')) return e.respondWith(cacheFirst(r));
  e.respondWith(networkFirst(r));
});
