/**
 * SIMPAS Terpadu — js/api.js (v2.8.0)
 * Lapisan komunikasi frontend → backend GAS (REST JSON, pola gas-pro-api + gas-scale-turbo).
 *  - POST text/plain (tanpa preflight CORS), token sesi di BODY (bukan URL)
 *  - Permintaan baca kembar → satu promise (dedupe in-flight)
 *  - Beberapa permintaan baca dalam satu tick → satu eksekusi server (batch)
 *  - Coba ulang otomatis sekali bila jaringan putus saat membaca
 *  - v2.7: bila server sedang ramai (kunci penuh / "too many simultaneous invocations"),
 *    permintaan diulang otomatis dengan jeda bertahap + acak — baca DAN tulis. Aman karena
 *    pada kondisi itu server menolak SEBELUM data diubah. Galat jaringan pada tulis tetap tidak diulang.
 *  - Email/notifikasi dikuras di latar setelah respons (res.nq)
 *  - v2.7.1 (gas-scale-turbo2): "sesudah" (login/simpan + baca lanjutan dalam 1 eksekusi) dan
 *    ambil-lebih-dulu (prefetch). Hasilnya disimpan di memori tab, dipakai SEKALI, maks. 60 detik,
 *    dan langsung hangus bila ada penyimpanan (epoch) — data tidak pernah terlihat basi setelah menyimpan.
 */
(function () {
  'use strict';
  var C = window.SIMPAS_CONFIG || {};
  var URL_API = String(C.GAS_URL || '').trim();
  var VALID = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(URL_API) && !/GANTI|XXXX/i.test(URL_API);
  var BACA = /^get[A-Z]|^daftarAlumniBantu$|^logoAktif$|^statusRahasia$|^supaStatus$|^prestasiBukti$|^fotoLatihan$/;
  var LAMA = /^(resetFotoAcuan|ingatkanFotoAcuan|cdPindaiPemeriksaan|cdPindaiSimpan|psiImpor|psiImporInfo|unduhData|imporMedisPindai|imporMedisJalankan|tautImporMedis|unduhRekapPresensiOrangPdf|uploadBerkas|daftarWajah|submitPresensi|submitLogbook|saveBiodata|saveKeuangan|imporBiodata|imporTracer|eksporRekapLengkap|eksporKeuangan|unduhRekapPresensiPdf|buatSuratSehat|backupNow|migrasi\w+|supa\w+|kirimHasilLatihan|simpanPrestasi)$/;
  var BATCH_MAKS = 8;
  var SIBUK_RE = /sedang sibuk|too many simultaneous|invoked too many times|Service invoked too many|Terlalu banyak|Lock timeout|kunci.*tidak tersedia|Rate Limit|rateLimitExceeded|ramai/i;
  var JEDA_SIBUK = [700, 1500, 2800, 4500, 6500];   // ±16 detik total sebelum menyerah
  var inflight = {}, antre = [], timer = null, epoch = 0;
  var stat = { n: 0, gagal: 0, terakhirMs: 0, rata: 0, sibuk: 0, ulangSibuk: 0, pre: 0, prefetch: 0 };
  var pre = {}, pfJalan = {}, PRE_TTL = 60000, PRE_MAKS = 40;
  function kunciPre(fn, args) { return fn + '|' + JSON.stringify(args || []); }
  function simpanPre(fn, args, res) {
    pre[kunciPre(fn, args)] = { e: epoch, t: Date.now(), s: JSON.stringify(res) };
    var ks = Object.keys(pre);
    if (ks.length > PRE_MAKS) ks.sort(function (a, b) { return pre[a].t - pre[b].t; }).slice(0, ks.length - PRE_MAKS).forEach(function (k) { delete pre[k]; });
  }
  function ambilPre(fn, args) {
    var k = kunciPre(fn, args), x = pre[k];
    if (!x) return null;
    delete pre[k];                                     // dipakai sekali
    if (x.e !== epoch || Date.now() - x.t > PRE_TTL) return null;
    try { return JSON.parse(x.s); } catch (e) { return null; }
  }
  function adaPre(fn, args) { var x = pre[kunciPre(fn, args)]; return !!(x && x.e === epoch && Date.now() - x.t <= PRE_TTL); }
  function gantiToken(args, tok) { return (args || []).map(function (x) { return x === '@T' ? tok : x; }); }

  function galatJaringan(e) {
    if (e && e.name === 'AbortError') return new Error('Server terlalu lama merespons. Periksa koneksi lalu coba lagi.');
    if (e instanceof TypeError) return new Error(navigator.onLine === false ? 'Anda sedang offline. Data akan dikirim saat koneksi kembali.' : 'Tidak dapat menghubungi server. Periksa koneksi internet Anda.');
    return e;
  }
  function galatSibuk() {
    var e = new Error('Server sedang melayani banyak pengguna. Coba lagi beberapa detik lagi.');
    e.sibuk = true;
    return e;
  }

  function postSekali(body, opt) {
    opt = opt || {};
    if (!VALID) return Promise.reject(new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js dengan URL /exec Web App.'));
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var to = ctl ? setTimeout(function () { ctl.abort(); }, opt.timeout || 90000) : null;
    var t0 = Date.now();
    return fetch(URL_API, {
      method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined, keepalive: !!opt.keepalive
    }).then(function (r) { return r.text().then(function (t) { return { kode: r.status, t: t }; }); }).then(function (x) {
      var t = x.t, j;
      try { j = JSON.parse(t); }
      catch (e) {
        if (x.kode === 429 || SIBUK_RE.test(t)) throw galatSibuk();
        throw new Error(/<html|<!DOCTYPE/i.test(t)
          ? 'Backend tidak membalas JSON. Pastikan Web App di-deploy dengan akses "Siapa saja" dan GAS_URL berakhiran /exec.'
          : 'Balasan server tidak dapat dibaca.');
      }
      var ms = Date.now() - t0;
      stat.n++; stat.terakhirMs = ms; stat.rata = Math.round(stat.rata ? stat.rata * 0.8 + ms * 0.2 : ms);
      if (j && j.nq) kuras(j.nq);
      if (j && j.success === false && SIBUK_RE.test(String(j.message || ''))) throw galatSibuk();
      return j;
    }, function (e) { stat.gagal++; throw galatJaringan(e); })
      .finally(function () { if (to) clearTimeout(to); });
  }

  /** Kirim; bila server ramai, ulangi dengan jeda bertahap (jitter agar pengguna tidak serempak mengulang). */
  function post(body, opt) {
    var ke = 0;
    function coba() {
      return postSekali(body, opt).catch(function (e) {
        if (!e || !e.sibuk) throw e;
        stat.sibuk++;
        if (ke >= JEDA_SIBUK.length || (opt && opt.keepalive)) throw e;
        var jeda = JEDA_SIBUK[ke++] + Math.floor(Math.random() * 600);
        stat.ulangSibuk++;
        try { if (typeof window.SimpasApi.onSibuk === 'function') window.SimpasApi.onSibuk(ke, jeda); } catch (x) {}
        return new Promise(function (res) { setTimeout(res, jeda); }).then(coba);
      });
    }
    return coba();
  }

  function denganUlang(fn) {
    return fn().catch(function (e) {
      if (!/Tidak dapat menghubungi|terlalu lama/.test(e.message) || navigator.onLine === false) throw e;
      return new Promise(function (res) { setTimeout(res, 700); }).then(fn);
    });
  }

  function kuras(id) {
    setTimeout(function () { postSekali({ action: 'kirimAntreanNotif', args: [id] }, { keepalive: true, timeout: 60000 }).catch(function () {}); }, 30);
  }

  function flush() {
    timer = null;
    var q = antre.splice(0, antre.length);
    for (var i = 0; i < q.length; i += BATCH_MAKS) {
      (function (part) {
        if (part.length === 1) {
          var it = part[0];
          denganUlang(function () { return post({ action: it.fn, args: it.args }); }).then(it.res, it.rej);
          return;
        }
        denganUlang(function () { return post({ action: 'batch', calls: part.map(function (x) { return { action: x.fn, args: x.args }; }) }); })
          .then(function (j) {
            if (!j || !j.success || !Array.isArray(j.data)) { part.forEach(function (x) { x.res(j); }); return; }
            part.forEach(function (x, k) { x.res(j.data[k]); });
          }, function (e) { part.forEach(function (x) { x.rej(e); }); });
      })(q.slice(i, i + BATCH_MAKS));
    }
  }

  /** Panggil fungsi backend. Mengembalikan objek respons {success, data, message, ...}. */
  function call(fn, args) {
    args = args || [];
    if (!BACA.test(fn)) {
      epoch++;                                   // tulis → bacaan setelahnya tidak menumpang hasil lama
      var ses = null;
      try { ses = typeof window.SimpasApi.sesudahUntuk === 'function' ? window.SimpasApi.sesudahUntuk(fn, args) : null; } catch (e) { ses = null; }
      var body = { action: fn, args: args };
      if (ses && ses.length) body.sesudah = ses;
      return post(body, { timeout: LAMA.test(fn) ? 300000 : 90000 }).then(function (j) {
        if (j && j.success && ses && Array.isArray(j.sesudah)) {
          var tok = fn === 'login' ? (j.data && j.data.token) : args[0];
          ses.forEach(function (c, i) { var r = j.sesudah[i]; if (r && r.success) simpanPre(c[0], gantiToken(c[1], tok), r); });
        }
        if (j) delete j.sesudah;
        try { if (typeof window.SimpasApi.setelahTulis === 'function') window.SimpasApi.setelahTulis(fn, j); } catch (e) {}
        return j;
      });
    }
    try { if (typeof window.SimpasApi.rekam === 'function') window.SimpasApi.rekam(fn, args); } catch (e) {}
    var siap = ambilPre(fn, args);
    if (siap) { stat.pre++; return Promise.resolve(siap); }
    var key = epoch + '|' + fn + '|' + JSON.stringify(args);
    if (inflight[key]) { delete pfJalan[key]; return inflight[key]; }   // menumpang prefetch yang sedang jalan → hasilnya tidak disimpan lagi
    return baca(fn, args, key);
  }

  function baca(fn, args, key) {
    var p = new Promise(function (res, rej) {
      antre.push({ fn: fn, args: args, res: res, rej: rej });
      if (!timer) timer = setTimeout(flush, 0);
    });
    inflight[key] = p;
    var done = function () { delete inflight[key]; };
    p.then(done, done);
    return p;
  }

  /** Ambil lebih dulu (latar): hasil disimpan untuk dipakai sekali saat halaman benar-benar meminta. */
  function prefetch(daftar) {
    (daftar || []).forEach(function (c) {
      var fn = c && c[0], args = (c && c[1]) || [];
      if (!fn || !BACA.test(fn) || adaPre(fn, args)) return;
      var key = epoch + '|' + fn + '|' + JSON.stringify(args);
      if (inflight[key]) return;
      var ep = epoch;
      pfJalan[key] = 1; stat.prefetch++;
      baca(fn, args, key).then(function (j) {
        if (pfJalan[key] && j && j.success && ep === epoch) simpanPre(fn, args, j);
        delete pfJalan[key];
      }, function () { delete pfJalan[key]; });
    });
  }

  /** Kirim tanpa menunggu (log klien, logout). */
  function fire(fn, args) {
    var body = { action: fn, args: args || [] };
    postSekali(body, { keepalive: JSON.stringify(body).length < 60000, timeout: 30000 }).catch(function () {});
  }

  /** Bangunkan server GAS lebih awal (mengurangi jeda "cold start" pada klik pertama). */
  function ping() {
    if (!VALID) return;
    try { fetch(URL_API + '?ping=1', { method: 'GET', credentials: 'omit', cache: 'no-store' }).catch(function () {}); } catch (e) {}
  }

  window.SimpasApi = { call: call, fire: fire, ping: ping, prefetch: prefetch, adaPre: adaPre, valid: VALID, url: URL_API, stat: stat, onSibuk: null,
    sesudahUntuk: null, setelahTulis: null, rekam: null, epoch: function () { return epoch; } };
  ping();
})();
