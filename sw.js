// Offline support: the whole app is cached on first visit and served from the cache after that.
// Bump VERSION whenever app files change so phones pick up the new version.
const VERSION = 'lifelog-2.0.1';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './vendor/preact-htm.js',
  './js/app.js',
  './js/seed.js',
  './js/domain.js',
  './js/core/day.js',
  './js/core/store.js',
  './js/core/sync.js',
  './js/core/auth.js',
  './js/config.js',
  './js/ui/login.js',
  './js/ui/common.js',
  './js/ui/charts.js',
  './js/ui/today.js',
  './js/ui/workout.js',
  './js/ui/stats.js',
  './js/ui/edit.js',
  './fonts/pjs-400.woff2',
  './fonts/pjs-600.woff2',
  './fonts/pjs-700.woff2',
  './fonts/pjs-800.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Only handle our own files; sync calls to Google and USDA go straight to the network.
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request)
        .then((res) => {
          if (res.ok) caches.open(VERSION).then((c) => c.put(e.request, res.clone()));
          return res;
        })
        .catch(() => hit);
      // Cached copy first (instant, offline), refreshed in the background.
      return hit || net;
    })
  );
});
