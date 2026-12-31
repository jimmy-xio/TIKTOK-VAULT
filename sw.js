/* MR JASIM — TikTok Vault service worker */
const PREFIX = 'mrjasim-vault-';
const CACHE = PREFIX + 'v1';
const HOME = new URL('./', self.location.href).href;
const INDEX = new URL('./index.html', self.location.href).href;
const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.add(new Request(HOME, {cache: 'reload'})))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  // Delete only this app's old caches: other GitHub Pages projects share the origin
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(PREFIX) && key !== CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const page = url.origin + url.pathname;

  // App page: network first so updates show up, cached copy when offline
  if (request.mode === 'navigate' && (page === HOME || page === INDEX)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(HOME, response.clone()));
        return response;
      } catch {
        return (await cache.match(HOME)) || Response.error();
      }
    })());
    return;
  }

  // Fonts and icons: serve from cache, refresh in the background
  if (STATIC_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      const fresh = fetch(request).then(async response => {
        if (response.ok || response.type === 'opaque') await cache.put(request, response.clone());
        return response;
      });
      if (!cached) return fresh;
      event.waitUntil(fresh.catch(() => {}));
      return cached;
    })());
  }
  // Everything else (TikTok API, videos, audio) goes straight to the network
});
