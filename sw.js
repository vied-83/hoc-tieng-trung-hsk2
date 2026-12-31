'use strict';
const CACHE_NAME = 'hsk3-pwa-v2';
const CORE_ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/app.js',
  'vendor/hanzi-writer.min.js',
  'data/lessons.json',
  'favicon.png',
  'apple-touch-icon.png',
  'logo.png',
  'logo.gif',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'WARM_STROKES') {
    const strokeUrls = Array.from({ length: 16 }, (_, i) => `data/strokes/s${i}.json`);
    caches.open(CACHE_NAME).then(async cache => {
      for (const u of strokeUrls) {
        const hit = await cache.match(u);
        if (!hit) {
          try {
            const resp = await fetch(u);
            if (resp && resp.ok) await cache.put(u, resp.clone());
          } catch (e) {}
        }
      }
    });
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Luôn bỏ qua các API động (như /api/chat streaming SSE)
  if (url.pathname.startsWith('/api/')) return;

  // Hỗ trợ lưu đệm phông chữ Google Fonts khi offline
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const cached = await cache.match(req);
        const net = fetch(req).then(resp => {
          if (resp && resp.ok) cache.put(req, resp.clone());
          return resp;
        }).catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Bỏ qua các miền bên ngoài khác (như dict.youdao.com audio)
  if (url.origin !== self.location.origin) return;

  const isStaticMediaOrStroke =
    url.pathname.includes('/data/strokes/') ||
    url.pathname.includes('/vendor/') ||
    /\.(?:png|gif|ico|woff2?)$/i.test(url.pathname);

  if (isStaticMediaOrStroke) {
    // Cache-First cho dữ liệu nét viết chữ Hán & hình ảnh để mở tức thì cả khi mất mạng
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const resp = await fetch(req);
        if (resp && resp.ok) cache.put(req, resp.clone());
        return resp;
      })
    );
    return;
  }

  // Network-First cho HTML/CSS/JS/lessons.json để luôn nhận bản cập nhật mới nhất khi có mạng
  event.respondWith(
    fetch(req)
      .then(resp => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return resp;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(req)) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
      })
  );
});
