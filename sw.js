const CACHE_NAME = 'mainadev-v2.0';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/404.html',
  '/offline.html',
  '/style.css?v=2.0',
  '/script.js',
  '/manifest.json',
  '/favicon.ico',
  '/llms.txt',
  '/assets/fonts/plusjakartasans.woff2',
  '/assets/fonts/jetbrainsmono.woff2',
  '/assets/images/rosetta-edge.webp',
  '/assets/images/hp-fortress.svg',
  '/assets/images/hp-fortress.webp',
  '/assets/images/rbac-console.webp',
  '/assets/images/portfolio/officina.webp',
  '/assets/images/portfolio/3d-model.webp',
  '/assets/images/icon-192.png',
  '/assets/images/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ASSETS_TO_CACHE.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        let timerId;
        try {
          const timeoutPromise = new Promise((_, reject) => {
            timerId = setTimeout(() => reject(new Error('Navigation timeout')), 3500);
          });
          const networkResponse = await Promise.race([fetch(event.request), timeoutPromise]);
          clearTimeout(timerId);
          if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch (_) {
          if (timerId) clearTimeout(timerId);
          return (
            (await caches.match(event.request)) ||
            (await caches.match('/index.html')) ||
            (await caches.match('/offline.html')) ||
            new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
          );
        }
      })()
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(
          () =>
            cachedResponse ||
            new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
        );
      return cachedResponse || fetchPromise;
    })
  );
});
