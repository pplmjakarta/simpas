/**
 * SIMPAS Terpadu — js/api.js
 * Lapisan komunikasi frontend → backend GAS (REST JSON, pola gas-pro-api + gas-scale-turbo).
 *  - POST text/plain (tanpa preflight CORS), token sesi di BODY (bukan URL)
 *  - Permintaan baca kembar → satu promise (dedupe in-flight)
 *  - Beberapa permintaan baca dalam satu tick → satu eksekusi server (batch)
 *  - Coba ulang otomatis sekali bila jaringan putus saat membaca
 *  - Email/notifikasi dikuras di latar setelah respons (res.nq)
 */
(function () {
  'use strict';
  var C = window.SIMPAS_CONFIG || {};
  var URL_API = String(C.GAS_URL || '').trim();
  var VALID = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(URL_API) && !/GANTI|XXXX/i.test(URL_API);
  var BACA = /^get[A-Z]|^daftarAlumniBantu$|^logoAktif$|^statusRahasia$|^supaStatus$/;
  var LAMA = /^(uploadBerkas|daftarWajah|submitPresensi|submitLogbook|saveBiodata|saveKeuangan|imporBiodata|imporTracer|eksporRekapLengkap|eksporKeuangan|unduhRekapPresensiPdf|buatSuratSehat|backupNow|migrasi\w+|supa\w+)$/;
  var BATCH_MAKS = 8;
  var inflight = {}, antre = [], timer = null, epoch = 0;
  var stat = { n: 0, gagal: 0, terakhirMs: 0, rata: 0 };

  function galatJaringan(e) {
    if (e && e.name === 'AbortError') return new Error('Server terlalu lama merespons. Periksa koneksi lalu coba lagi.');
    if (e instanceof TypeError) return new Error(navigator.onLine === false ? 'Anda sedang offline. Data akan dikirim saat koneksi kembali.' : 'Tidak dapat menghubungi server. Periksa koneksi internet Anda.');
    return e;
  }

  function post(body, opt) {
    opt = opt || {};
    if (!VALID) return Promise.reject(new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js dengan URL /exec Web App.'));
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var to = ctl ? setTimeout(function () { ctl.abort(); }, opt.timeout || 90000) : null;
    var t0 = Date.now();
    return fetch(URL_API, {
      method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined, keepalive: !!opt.keepalive
    }).then(function (r) { return r.text(); }).then(function (t) {
      var j;
      try { j = JSON.parse(t); }
      catch (e) {
        throw new Error(/<html|<!DOCTYPE/i.test(t)
          ? 'Backend tidak membalas JSON. Pastikan Web App di-deploy dengan akses "Siapa saja" dan GAS_URL berakhiran /exec.'
          : 'Balasan server tidak dapat dibaca.');
      }
      var ms = Date.now() - t0;
      stat.n++; stat.terakhirMs = ms; stat.rata = Math.round(stat.rata ? stat.rata * 0.8 + ms * 0.2 : ms);
      if (j && j.nq) kuras(j.nq);
      return j;
    }, function (e) { stat.gagal++; throw galatJaringan(e); })
      .finally(function () { if (to) clearTimeout(to); });
  }

  function denganUlang(fn) {
    return fn().catch(function (e) {
      if (!/Tidak dapat menghubungi|terlalu lama/.test(e.message) || navigator.onLine === false) throw e;
      return new Promise(function (res) { setTimeout(res, 700); }).then(fn);
    });
  }

  function kuras(id) {
    setTimeout(function () { post({ action: 'kirimAntreanNotif', args: [id] }, { keepalive: true, timeout: 60000 }).catch(function () {}); }, 30);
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
      return post({ action: fn, args: args }, { timeout: LAMA.test(fn) ? 300000 : 90000 });
    }
    var key = epoch + '|' + fn + '|' + JSON.stringify(args);
    if (inflight[key]) return inflight[key];
    var p = new Promise(function (res, rej) {
      antre.push({ fn: fn, args: args, res: res, rej: rej });
      if (!timer) timer = setTimeout(flush, 0);
    });
    inflight[key] = p;
    var done = function () { delete inflight[key]; };
    p.then(done, done);
    return p;
  }

  /** Kirim tanpa menunggu (log klien, logout). */
  function fire(fn, args) {
    var body = { action: fn, args: args || [] };
    post(body, { keepalive: JSON.stringify(body).length < 60000, timeout: 30000 }).catch(function () {});
  }

  /** Bangunkan server GAS lebih awal (mengurangi jeda "cold start" pada klik pertama). */
  function ping() {
    if (!VALID) return;
    try { fetch(URL_API + '?ping=1', { method: 'GET', credentials: 'omit', cache: 'no-store' }).catch(function () {}); } catch (e) {}
  }

  window.SimpasApi = { call: call, fire: fire, ping: ping, valid: VALID, url: URL_API, stat: stat };
  ping();
})();
