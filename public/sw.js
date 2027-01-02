/* CivicPulse Service Worker — offline app shell & same-origin asset caching.
 * The Vite build plugin injects the exact cache version and precache manifest.
 * External resources (MapTiler, CARTO map tiles, Unsplash photos) are intentionally
 * bypassed so third-party content is never aggressively cached.
 */

const CACHE_VERSION = '__CIVICPULSE_CACHE_VERSION__';
const PRECACHE_NAME = `civicpulse-precache-${CACHE_VERSION}`;
const RUNTIME_NAME = `civicpulse-runtime-${CACHE_VERSION}`;

const PRECACHE_URLS = /*__CIVICPULSE_PRECACHE_URLS__*/ [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

const ACTIVE_CACHES = [PRECACHE_NAME, RUNTIME_NAME];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PRECACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (name) =>
                name.startsWith('civicpulse-') && !ACTIVE_CACHES.includes(name)
            )
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests.
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Never intercept or cache cross-origin/third-party requests
  // (e.g., MapTiler, CARTO tiles, Unsplash evidence images).
  if (url.origin !== self.location.origin) {
    return;
  }

  // Always let the browser check for service worker updates over the network.
  if (url.pathname === '/sw.js') {
    return;
  }

  // Navigation requests (including deep-linked query strings like ?issue=...)
  // use network-first with cached app shell fallback so offline refresh never
  // shows a blank screen.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            const write = caches
              .open(PRECACHE_NAME)
              .then((cache) => cache.put('/index.html', copy))
              .catch(() => {
                // Ignore transient cache write or quota errors.
              });
            if (typeof event.waitUntil === 'function') {
              event.waitUntil(write);
            }
          }
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match('/index.html')) || (await caches.match('/'));
          return (
            cached ||
            new Response('CivicPulse is offline and the app shell is not cached yet.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Same-origin static assets: cache-first with runtime cache fill.
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request).then((networkResponse) => {
        if (!networkResponse || !networkResponse.ok || networkResponse.type !== 'basic') {
          return networkResponse;
        }

        const copy = networkResponse.clone();
        const write = caches
          .open(RUNTIME_NAME)
          .then((cache) => cache.put(request, copy))
          .catch(() => {
            // Ignore transient cache write or quota errors.
          });
        if (typeof event.waitUntil === 'function') {
          event.waitUntil(write);
        }

        return networkResponse;
      });
    })
  );
});
