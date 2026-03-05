const CACHE_NAME = 'tusbiix-static-v4';
const LOCAL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(LOCAL_ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith((async () => {
    if (event.request.mode === 'navigate') {
      const cachedAppShell = await caches.match('./index.html');
      if (cachedAppShell) {
        try {
          const freshPage = await fetch(event.request);
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, freshPage.clone());
          return freshPage;
        } catch (_) {
          return cachedAppShell;
        }
      }
    }

    const cachedResponse = await caches.match(event.request);
    if (cachedResponse) return cachedResponse;

    try {
      const networkResponse = await fetch(event.request);
      if (networkResponse && networkResponse.status === 200) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, networkResponse.clone());
      }
      return networkResponse;
    } catch (_) {
      const fallback = await caches.match('./index.html');
      return fallback || Response.error();
    }
  })());
});
