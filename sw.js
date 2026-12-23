/* SI PPLM — service worker (PWA). Versi berubah otomatis setiap build. */
const VERSI = 'simpas-2.15.0-929ccc704a';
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

// v2.15.0 — pengingat absen. Isi pesan: {t: judul, b: teks, x: 'absen', g: penanda}
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.t || 'Pengingat absen', {
    body: d.b || 'Ketuk untuk membuka halaman Absen.', icon: 'img/icon-192.png', badge: 'img/icon-192.png', tag: d.g || 'absen', renotify: true,
    vibrate: [200, 100, 200], lang: 'id', data: { x: d.g === 'uji' ? '' : 'absen' }, actions: d.g === 'uji' ? [] : [{ action: 'absen', title: 'Absen sekarang' }]
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const absen = (e.notification.data || {}).x === 'absen', dasar = self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => x.url.indexOf(dasar) === 0);
    if (!c) return self.clients.openWindow(dasar + (absen ? '?buka=absen' : ''));
    if (absen) c.postMessage({ simpas: 'absen' });
    return c.focus();
  }));
});
