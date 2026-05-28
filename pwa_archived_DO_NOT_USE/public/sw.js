// RoadSOS Service Worker
// Caches app shell + first-aid guide for offline use

const CACHE_VERSION = 'roadsos-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;

const APP_SHELL = [
  '/',
  '/first-aid',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

// Install: pre-cache app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(APP_SHELL).catch((err) => {
        console.warn('[SW] Failed to cache some shell assets:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
          .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: network-first for API, cache-first for shell/first-aid
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET and chrome-extension requests
  if (event.request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;

  // API calls: network only (no caching — fresh medical data always required)
  if (url.pathname.startsWith('/v1/') || url.hostname !== self.location.hostname) {
    // For cross-origin API: just fetch, don't cache
    if (url.hostname !== self.location.hostname) return;
  }

  // First-aid page and static assets: cache-first with network fallback
  const isStatic = APP_SHELL.some((path) => url.pathname === path)
    || url.pathname.startsWith('/_next/static/')
    || url.pathname.startsWith('/first-aid');

  if (isStatic) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Dynamic bystander pages: network-first, cache fallback
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(DYNAMIC_CACHE).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          // Offline fallback: return a minimal offline page
          return new Response(
            `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RoadSOS — Offline</title>
<style>
body{font-family:system-ui,sans-serif;background:#111827;color:#F9FAFB;
display:flex;flex-direction:column;align-items:center;justify-content:center;
min-height:100dvh;padding:24px;text-align:center;margin:0}
h1{color:#DC2626;font-size:24px;margin-bottom:12px}
p{color:#9CA3AF;font-size:15px;max-width:300px;line-height:1.6;margin-bottom:24px}
a{display:block;background:#DC2626;color:#fff;padding:18px;border-radius:12px;
font-size:20px;font-weight:800;text-decoration:none;max-width:300px;width:100%;margin-bottom:12px}
.blue{background:#1D4ED8}
</style>
</head>
<body>
<div style="font-size:64px;margin-bottom:16px">📵</div>
<h1>You're Offline</h1>
<p>No internet connection. Call for help directly.</p>
<a href="tel:108">📞 CALL 108 — AMBULANCE</a>
<a href="/first-aid" class="blue">🩺 First Aid Guide (Cached)</a>
</body></html>`,
            {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
          );
        });
      })
  );
});
