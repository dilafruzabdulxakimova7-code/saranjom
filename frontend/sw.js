// Oddiy xizmat ishchisi: statik fayllar keshlanadi, API hech qachon keshlanmaydi.
const CACHE = 'saranjom-v1';
const SHELL = ['/', '/index.html', '/css/styles.css', '/js/app.js', '/js/core.js', '/js/bus.js', '/js/i18n-ru.js', '/manifest.webmanifest', '/icons/icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // tarmoq birinchi, bo'lmasa kesh (eski kod qolib ketmasligi uchun)
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match('/index.html'))));
});
