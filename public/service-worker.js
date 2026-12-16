const offlineCache = 'lowongan1-offline-v1';
const offlinePage = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(offlineCache).then(cache => cache.add(new Request(offlinePage, { cache: 'reload' }))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('lowongan1-offline-') && key !== offlineCache)
    .map(key => caches.delete(key)))));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) return;

  event.respondWith(fetch(request).catch(async () => (await caches.match(offlinePage, { cacheName: offlineCache })) ??
    new Response('Lowongan1 memerlukan koneksi internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })));
});
