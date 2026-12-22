// Keeps the app opening without signal. Data copies are handled in live.js.
const NAME = 'cwa-app-10';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !(u.origin === location.origin || /cdnjs|fonts\.g/.test(u.host))) return;
  e.respondWith(fetch(e.request, u.origin === location.origin ? { cache: 'no-cache' } : undefined).then(r => { const c = r.clone(); caches.open(NAME).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
