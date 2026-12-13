/* SIMPAS Terpadu — service worker (PWA). Versi berubah otomatis setiap build. */
const VERSI = 'simpas-2.10.0-6da3af2130';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/api.js', 'js/app.js', 'js/fitur.js', 'manifest.webmanifest',
  'img/logo-pplm.png', 'img/icon-192.png', 'img/icon-512.png', 'img/favicon-32.png'];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function segarkan(req, cache) {
  return fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                                  // API (POST) tidak pernah disentuh
  const url = new URL(req.url);
  if (/(^|\.)(google\.com|googleusercontent\.com|supabase\.co)$/.test(url.hostname)) return;
  if (url.pathname.indexOf('/video/') > -1) return;                // video panduan: streaming langsung   // data selalu dari server
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('/js/config.js')) {                    // konfigurasi: utamakan jaringan
      e.respondWith(caches.open(VERSI).then(c => segarkan(req, c).catch(() => c.match(req))));
      return;
    }
    if (req.mode === 'navigate') {                                   // buka aplikasi: tampil seketika dari cache, perbarui di latar
      e.respondWith(caches.open(VERSI).then(c => c.match('index.html').then(hit => {
        const net = segarkan(new Request('index.html', { cache: 'no-store' }), c).catch(() => hit);
        return hit || net;
      })));
      return;
    }
    e.respondWith(caches.open(VERSI).then(c => c.match(req, { ignoreSearch: true }).then(hit => {
      const net = segarkan(req, c).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (CDN.test(req.url)) {                                           // pustaka ber-versi: cache dulu
    e.respondWith(caches.open(VERSI).then(c => c.match(req).then(hit => hit || segarkan(req, c))));
  }
});
