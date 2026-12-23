/*! Sistem Informasi PPLM DKI Jakarta (SI PPLM) — Full-Stack 2.15.0 · frontend (GitHub Pages) */
/**
 * ============================================================
 * SI PPLM v2.0 — PPLM DKI Jakarta — Frontend (JavaScript.html)
 * ------------------------------------------------------------
 * 4 Prinsip Instant UX:
 *  1) SPA klien: semua section dimuat sekali, navigasi show/hide 0 ms
 *  2) Optimistic UI + localStorage: UI berubah seketika, sinkron di latar
 *  3) Data dari server cache, dimuat SEKALI lewat getBootstrap()
 *  4) Filter/cari/urut dilakukan lokal (tanpa panggilan server)
 * Aman untuk iframe: tidak ada window.location / window.open / ?page=
 * ============================================================
 */

// ════════════════════════════════════════════════════════════
// BAGIAN 1: STATE & UTILITAS
// ════════════════════════════════════════════════════════════

const App = {
  token: null,
  user: null,
  access: {},
  data: { atlet: [], soap: [], terapi: [], psikologi: [], sesiTes: [], itemTes: [], inventaris: [], mutasi: [],
    jadwal: [], jadwalFisio: [], grafikPsiko: null, berkas: [], staf: [], akun: [], log: [], cabor: [], config: {}, instrumen: { ppi: [], restq: [] }, publik: null },
  pub: null,
  section: null,
  history: [],
  ui: { profilId: null, profilTab: 'ringkasan', atletPage: 1, atletSort: 'Nama', atletDir: 1, filters: {},
    psikoTab: 'hasil', psikoAtlet: '', psikoJenis: 'PPI', invTab: 'Semua', akunTab: 'menunggu', arsipTab: 'arsip',
    calMonth: null, lapSort: null, dirty: false, editSoap: null, editTerapi: null, tesSesi: null },
  inflight: 0,
  syncError: false,
  charts: {},
  viewedMedis: {},
  lastRefresh: 0
};

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const store = {
  get(k, d) { try { const v = localStorage.getItem('simpas_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('simpas_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('simpas_' + k); } catch (e) {} }
};
const sess = {
  get(k) { try { return sessionStorage.getItem('simpas_' + k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem('simpas_' + k, v); } catch (e) {} },
  del(k) { try { sessionStorage.removeItem('simpas_' + k); } catch (e) {} }
};

function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function uid() { return 'tmp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function pad(n) { return String(n).padStart(2, '0'); }
function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function nowTime() { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function nowStamp() { const d = new Date(); return todayISO() + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
function fmtDate(s, long) {
  if (!s) return '-';
  const p = String(s).substring(0, 10).split('-');
  if (p.length < 3) return esc(s);
  return Number(p[2]) + ' ' + (long ? BULAN_PANJANG : BULAN)[Number(p[1]) - 1] + ' ' + p[0];
}
function fmtDateTime(s) { if (!s) return '-'; return fmtDate(s) + (String(s).length > 10 ? ' ' + String(s).substring(11, 16) : ''); }
function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
function age(dob) {
  if (!dob) return '';
  const d = new Date(dob + 'T00:00:00'), n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a > 0 && a < 100 ? a + ' th' : '';
}
function initials(name) { return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }
function parseJSON(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }
function byId(col, id) { return (App.data[col] || []).find(x => x.ID === id); }
function atletName(id) { const a = byId('atlet', id); return a ? a.Nama : '(atlet tidak tersedia)'; }
function role() { return App.user ? App.user.Peran : ''; }
function is(...roles) { return roles.indexOf(role()) > -1; }
function csvCell(v) { const s = String(v === null || v === undefined ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

const STATUS_CLASS = { 'Fit': 'b-fit', 'Fit with Restriction': 'b-res', 'Unfit': 'b-unfit' };
function statusBadge(s) {
  if (!s || s === 'Belum Diperiksa') return '<span class="badge-x b-lock">Belum Diperiksa</span>';
  const label = s === 'Fit with Restriction' ? 'Fit – Restriksi' : s;
  return '<span class="badge-x ' + (STATUS_CLASS[s] || 'b-lock') + '">' + esc(label) + '</span>';
}
function pembinaanBadge(s) {
  if (s === 'Promosi') return '<span class="badge-x b-info no-dot"><i class="bi bi-arrow-up-short"></i>Promosi</span>';
  if (s === 'Degradasi') return '<span class="badge-x b-red no-dot"><i class="bi bi-arrow-down-short"></i>Degradasi</span>';
  return '<span class="badge-x b-lock no-dot">Reguler</span>';
}
function emptyState(icon, title, text, btn) {
  return '<div class="empty"><div class="empty-ico"><i class="bi ' + icon + '"></i></div><h4>' + esc(title) + '</h4><p class="mb-3">' + esc(text) + '</p>' + (btn || '') + '</div>';
}
function lockedPanel(text) {
  return '<div class="locked-panel"><i class="bi bi-shield-lock"></i><h4 class="mt-2 mb-1" style="font-family:var(--font-head);text-transform:uppercase">Akses Terbatas</h4><p class="mb-0 small">' + esc(text) + '</p></div>';
}
function pageHead(crumb, title, desc, actions) {
  return '<div class="page-head"><div><div class="breadcrumb-x">PPLM DKI Jakarta / <b>' + esc(crumb) + '</b></div><h1 class="page-title">' + esc(title) +
    '</h1><div class="accent-bar"></div>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</div>' + (actions ? '<div class="d-flex flex-wrap gap-2 no-print">' + actions + '</div>' : '') + '</div>';
}
function whoCell(a, sub) {
  const s = sub !== undefined ? sub : (a ? esc(a.Cabor) + (a.JenisKelamin ? ' · ' + (a.JenisKelamin === 'P' ? 'Putri' : 'Putra') : '') : '');
  return '<div class="who"><span class="ava ' + (a && a.StatusKelaikan === 'Unfit' ? 'red' : '') + '">' + esc(initials(a ? a.Nama : '?')) + '</span><div class="min-w-0"><b>' + esc(a ? a.Nama : '-') + '</b><small>' + s + '</small></div></div>';
}

// ── Toast ──
function showToast(title, msg, type) {
  const map = { success: ['#15803D', 'bi-check-circle-fill'], danger: ['#C8102E', 'bi-x-octagon-fill'], warning: ['#D97706', 'bi-exclamation-triangle-fill'], info: ['#0B2545', 'bi-info-circle-fill'] };
  const [c, i] = map[type] || map.info;
  const el = document.createElement('div');
  el.className = 'toast-x';
  el.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  el.style.setProperty('--t', c);
  el.innerHTML = '<i class="bi ' + i + '"></i><div><b>' + esc(title) + '</b>' + (msg ? '<span>' + esc(msg) + '</span>' : '') + '</div><button aria-label="Tutup notifikasi">&times;</button>';
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 180); };
  el.querySelector('button').onclick = close;
  $('#toastZone').appendChild(el);
  setTimeout(close, type === 'danger' ? 7000 : 4000);
}

// ── Indikator sinkronisasi ──
function setSync() {
  const b = $('#syncBadge');
  if (!b) return;
  b.classList.remove('busy', 'err');
  if (App.inflight > 0) { b.classList.add('busy'); b.innerHTML = '<i class="bi bi-arrow-repeat"></i><span class="d-none d-sm-inline">Menyinkron…</span>'; }
  else if (App.syncError) { b.classList.add('err'); b.innerHTML = '<i class="bi bi-cloud-slash"></i><span class="d-none d-sm-inline">Gagal sinkron</span>'; }
  else b.innerHTML = '<i class="bi bi-cloud-check"></i><span class="d-none d-sm-inline">Tersinkron</span>';
}

// ── Pemanggil server (REST: fetch → GAS doPost, lihat js/api.js) ──
function api(fn, ...args) {
  App.inflight++; setSync();
  return SimpasApi.call(fn, args).then(res => {
    App.inflight--;
    if (res && res.newToken && App.token && fn !== 'login') { App.token = res.newToken; tokenSave(App.token); }
    if (res && res.code === 'PERAWATAN') { setSync(); if (!(window.QP && QP.konsol)) showMaint(res.message); throw new Error(res.message); }
    if (res && res.code === 'SESI_HABIS') { App.syncError = false; setSync(); sessionExpired(res.message); throw new Error(res.message); }
    if (!res || !res.success) { setSync(); throw new Error(res ? res.message : 'Server tidak merespons.'); }
    App.syncError = false; setSync(); return res;
  }, err => { App.inflight--; App.syncError = true; setSync(); throw err; });
}
const apiT = (fn, ...args) => api(fn, App.token, ...args);
/** Kirim tanpa menunggu balasan (log klien, keluar). */
function apiFire(fn, ...args) { SimpasApi.fire(fn, args); }

function btnBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner-inline"></span> ' + (label || 'Memproses…'); }
  else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
}

// ── Optimistic UI: perbarui lokal dulu, sinkron di latar ──
function upsertLocal(col, rec) {
  const arr = App.data[col] || (App.data[col] = []);
  const i = arr.findIndex(x => x.ID === rec.ID);
  if (i > -1) arr[i] = Object.assign({}, arr[i], rec); else arr.push(rec);
}
function replaceLocal(col, oldId, rec) {
  const arr = App.data[col];
  const i = arr.findIndex(x => x.ID === oldId);
  if (i > -1) arr[i] = rec; else arr.push(rec);
}
function removeLocal(col, id) { App.data[col] = (App.data[col] || []).filter(x => x.ID !== id); }

/**
 * Simpan optimistis.
 * @param {object} o {col, rec, call, args, map(res)→rec, msg, after(res), onFail()}
 */
function optimistic(o) {
  const isNew = !o.rec.ID || String(o.rec.ID).startsWith('tmp_');
  const prev = !isNew ? Object.assign({}, byId(o.col, o.rec.ID)) : null;
  const tmpId = isNew ? (o.rec.ID || uid()) : o.rec.ID;
  const local = Object.assign({}, prev || {}, o.rec, { ID: tmpId, _pending: true });
  if (isNew) local.CreatedAt = local.CreatedAt || nowStamp();
  upsertLocal(o.col, local);
  rerender();
  return apiT(o.call, ...o.args)
    .then(res => {
      const saved = o.map ? o.map(res) : res.data;
      if (saved) replaceLocal(o.col, tmpId, saved);
      if (o.after) o.after(res);
      rerender();
      showToast('Tersimpan', o.msg || res.message, 'success');
      return res;
    })
    .catch(err => {
      if (isNew) removeLocal(o.col, tmpId); else replaceLocal(o.col, tmpId, prev);
      rerender();
      showToast('Gagal menyimpan', err.message, 'danger');
      if (o.onFail) o.onFail(err);
      throw err;
    });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 2: INISIALISASI
// ════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', initApp);

function initAppAsli_() {
  if (window.QP && (QP.tracer || QP.konsol)) { initSpecialRoute(); return; }
  $$('[data-logo-dispora]').forEach(img => img.src = window.LOGO_DISPORA);
  $$('[data-logo-dki]').forEach(img => img.src = window.LOGO_DKI);
  updNetChip();
  $$('[data-logo]').forEach(img => img.src = window.LOGO_SRC);
  applyTheme(store.get('theme', (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'));
  $('#yearNow').textContent = new Date().getFullYear();
  const d = new Date();
  $('#todayLabel').textContent = HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN_PANJANG[d.getMonth()] + ' ' + d.getFullYear();

  // Data publik (dari cache server). v2.7.1: hanya dimuat bila halaman publik/masuk ditampilkan (bukan saat F5 dengan sesi aktif)
  window.muatPublik_ = function () { if (window.__pubJalan) return; window.__pubJalan = true;
  api('getPublicData').then(res => { App.pub = res.data; renderPublic(); fillCaborSelect($('#regCabor'), res.data.cabor);
    const v = res.data.v2 || {}; if (v.perawatan && !App.token) showMaint(v.perawatan); else if (v.publik && v.publik !== 'AKTIF' && !App.token && !$('#view-public').hidden) showAuth('login'); })
    .catch(err => { window.__pubJalan = false; $('#pubLayanan').innerHTML = '<div class="col-12">' + emptyState('bi-wifi-off', 'Gagal memuat', err.message) + '</div>'; });
  };
  if (!tokenLoad()) muatPublik_();

  const token = tokenLoad();
  if (token) {
    App.token = token;
    loadBootstrap(true).catch(() => { showPublic(); hideLoading(); });
  } else { showPublic(); hideLoading(); }

  // Pintasan keyboard: "/" untuk cari
  document.addEventListener('keydown', e => {
    if (e.key === '/' && App.user && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); const s = $('#globalSearch'); if (s) s.focus(); }
    if (e.key === 'Escape') { $('#globalSearchResult').hidden = true; closeSidebar(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.topbar-search')) $('#globalSearchResult').hidden = true; });
  // Sinkron latar: saat tab kembali aktif & berkala
  document.addEventListener('visibilitychange', () => { if (!document.hidden && App.user && Date.now() - App.lastRefresh > 120000) refreshData(false); });
  setInterval(() => { if (App.user && !document.hidden && Date.now() - App.lastRefresh > (Date.now() - (App.aktifAt || 0) > 300000 ? 900000 : 180000)) refreshData(false); }, 60000);
  window.addEventListener('beforeunload', e => { if (App.inflight > 0) { e.preventDefault(); e.returnValue = ''; } });
}

function hideLoading() {
  const o = $('#loadingOverlay');
  if (!o || o.hidden) return;
  o.style.opacity = '0';
  setTimeout(() => { o.hidden = true; }, 300);
}

function showView(id) { ['view-public', 'view-auth', 'view-app', 'view-owner', 'view-tracer', 'view-maint'].forEach(v => $('#' + v).hidden = v !== id); window.scrollTo(0, 0); }
function showPublic() { showView('view-public'); }
function scrollToId(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

// ── Tema ──
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const ic = $('#themeIcon');
  if (ic) ic.className = t === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars';
  if (window.Chart) {
    Chart.defaults.color = t === 'dark' ? '#C9D3E3' : '#374151';
    Chart.defaults.borderColor = t === 'dark' ? 'rgba(157,184,230,.15)' : 'rgba(11,37,69,.08)';
    Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
  }
}
function toggleDarkMode() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next); store.set('theme', next);
  if (App.section) rerender();
}
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

// ════════════════════════════════════════════════════════════
// BAGIAN 3: PORTAL PUBLIK & AUTENTIKASI
// ════════════════════════════════════════════════════════════

function renderPublic() {
  const p = App.pub;
  if (!p) return;
  $('#pubStats').innerHTML = [
    [p.stat.atlet, 'Atlet Binaan Aktif'], [p.stat.cabor, 'Cabang Olahraga'], [p.layanan.length, 'Layanan Medis']
  ].map(s => '<div><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>').join('');
  $('#pubLayanan').innerHTML = p.layanan.map(l => '<div class="col-sm-6 col-lg-3"><div class="card-x svc-card hoverable"><span class="svc-ico"><i class="bi ' +
    esc(l.Ikon || 'bi-heart-pulse') + '"></i></span><h3>' + esc(l.Judul) + '</h3><p>' + esc(l.Deskripsi) + '</p></div></div>').join('') ||
    '<div class="col-12">' + emptyState('bi-heart-pulse', 'Belum ada layanan', 'Konten layanan belum diisi.') + '</div>';
  $('#pubTim').innerHTML = p.tim.map(t => '<div class="col-sm-6 col-lg-3"><div class="card-x team-card"><span class="ava">' + esc(initials(t.Nama)) +
    '</span><div><span class="role">' + esc(t.Jabatan) + '</span><h3>' + esc(t.Nama) + '</h3><p>' + esc(t.Deskripsi) + '</p>' +
    (t.Kredensial ? '<small class="text-muted">' + esc(t.Kredensial) + '</small>' : '') + '</div></div></div>').join('');
  $('#pubJam').innerHTML = '<table class="table-x responsive"><thead><tr><th>Hari</th><th>Jam</th><th>Layanan Aktif</th><th>Petugas</th><th>Status</th></tr></thead><tbody>' +
    p.jam.map(j => '<tr><td data-label="Hari"><b>' + esc(j.Hari) + '</b></td><td data-label="Jam" class="mono">' + esc(j.JamBuka) + (j.JamTutup && j.JamTutup !== '-' ? ' – ' + esc(j.JamTutup) : '') +
      '</td><td data-label="Layanan">' + esc(j.Layanan) + '</td><td data-label="Petugas">' + esc(j.Petugas) + '</td><td data-label="Status">' +
      '<span class="badge-x ' + (j.Status === 'BUKA' ? 'b-fit' : j.Status === 'ON-CALL' ? 'b-red' : 'b-info') + '">' + esc(j.Status) + '</span></td></tr>').join('') + '</tbody></table>';
  const c = p.config;
  $('#pubKontak').innerHTML = [
    ['bi-geo-alt-fill', 'Alamat Poliklinik', c.alamat], ['bi-telephone-fill', 'Call Center & Darurat', [c.telepon, c.darurat].filter(Boolean).join(' · ')],
    ['bi-envelope-fill', 'Surel Rekam Medis', c.emailKontak + (c.jamAdmin ? ' — ' + c.jamAdmin : '')], ['bi-hospital-fill', 'Rujukan Darurat', c.rujukan]
  ].map(k => '<div class="col-md-6"><div class="card-x contact-card"><i class="bi ' + k[0] + '"></i><div><b>' + esc(k[1]) + '</b><p>' + esc(k[2] || '-') + '</p></div></div></div>').join('');
}

function fillCaborSelect(sel, list, withAll) {
  if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = (withAll ? '<option value="">Semua Cabor</option>' : '<option value="">— pilih —</option>') + (list || []).map(c => '<option>' + esc(c) + '</option>').join('');
  sel.value = cur;
}

function showAuth(mode) {
  showView('view-auth');
  const reg = mode === 'register';
  $('#loginForm').hidden = reg; $('#registerForm').hidden = !reg;
  $('#tabLogin').classList.toggle('active', !reg); $('#tabRegister').classList.toggle('active', reg);
  $('#authTitle').textContent = reg ? 'Daftar Akun' : 'Masuk';
  const ae = document.activeElement;
  if (!ae || ae === document.body || !ae.closest('#view-auth form')) (reg ? $('#regNama') : $('#loginEmail')).focus();
}
function onRegPeranChange() {
  const p = $('#regPeran').value;
  $('#regCaborWrap').hidden = !(p === 'ATLET' || p === 'PELATIH');
  $('#regPelatihWrap').hidden = p !== 'ATLET';
}
function togglePass(id, btn) {
  const i = document.getElementById(id);
  i.type = i.type === 'password' ? 'text' : 'password';
  btn.innerHTML = '<i class="bi ' + (i.type === 'password' ? 'bi-eye' : 'bi-eye-slash') + '"></i>';
}

function handleLogin(e) {
  e.preventDefault();
  const email = $('#loginEmail').value.trim(), pass = $('#loginPass').value;
  if (!email || !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /^\d{16}$/.test(email))) { markInvalid($('#loginEmail'), 'Masukkan email yang valid atau NIK 16 digit.'); return; }
  App.ingat = $('#loginIngat').checked; store.set('ingat', App.ingat);
  if (!pass) { markInvalid($('#loginPass'), 'Password wajib diisi.'); return; }
  const btn = $('#btnLogin');
  btnBusy(btn, true, 'Memeriksa…');
  api('login', email, pass).then(res => {
    App.token = res.data.token; tokenSave(App.token);
    $('#loginPass').value = '';
    return loadBootstrap(false).then(() => showToast('Selamat datang', App.user.Nama, 'success'));
  }).catch(err => showToast('Gagal masuk', err.message, 'danger')).finally(() => btnBusy(btn, false));
}

function handleRegister(e) {
  e.preventDefault();
  const f = e.target;
  const data = Object.fromEntries(new FormData(f).entries());
  let okk = true;
  $$('.is-invalid', f).forEach(x => x.classList.remove('is-invalid'));
  $$('.invalid-msg', f).forEach(x => x.remove());
  if ((data.Nama || '').trim().length < 3) { markInvalid($('#regNama'), 'Nama minimal 3 karakter.'); okk = false; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.Email || '')) { markInvalid($('#regEmail'), 'Format email tidak valid.'); okk = false; }
  if (!data.PeranDiminta) { markInvalid($('#regPeran'), 'Pilih peran.'); okk = false; }
  if ((data.PeranDiminta === 'ATLET' || data.PeranDiminta === 'PELATIH') && !data.Cabor) { markInvalid($('#regCabor'), 'Pilih cabang olahraga.'); okk = false; }
  if (data.PeranDiminta === 'ATLET' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.EmailPelatih || '')) { markInvalid($('#regPelatih'), 'Email pelatih wajib diisi agar terhubung dengan pelatih.'); okk = false; }
  if (data.PeranDiminta === 'ATLET' && data.EmailPelatih && data.EmailPelatih.toLowerCase() === (data.Email || '').toLowerCase()) { markInvalid($('#regPelatih'), 'Email pelatih tidak boleh sama dengan email Anda.'); okk = false; }
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(data.Password || '')) { markInvalid($('#regPass'), 'Minimal 8 karakter, huruf dan angka.'); okk = false; }
  if (!/^\d{16}$/.test(data.NIK || '')) { markInvalid($('#regNik'), 'NIK harus 16 digit angka.'); okk = false; }
  if (!data.TglLahir) { markInvalid($('#regTgl'), 'Tanggal lahir wajib diisi.'); okk = false; }
  if (!$('#regWaliWrap').hidden && (!(data.WaliNama || '').trim() || !(data.WaliHP || '').trim())) { markInvalid($('#regWaliNama'), 'Nama & No. HP wali wajib untuk pendaftar di bawah 18 tahun.'); okk = false; }
  if (data.Persetujuan !== 'YA') { markInvalid($('#regSetuju'), 'Anda wajib menyetujui Pemberitahuan Privasi.'); okk = false; }
  if (!okk) return;
  const btn = $('#btnRegister');
  btnBusy(btn, true, 'Mengirim…');
  api('registerAccount', data).then(res => {
    f.reset(); onRegPeranChange(); onRegTglChange();
    showToast('Pendaftaran terkirim', res.message, 'success');
    showAuth('login'); $('#loginEmail').value = data.Email;
  }).catch(err => showToast('Pendaftaran gagal', err.message, 'danger')).finally(() => btnBusy(btn, false));
}

function markInvalid(input, msg) {
  if (!input) return;
  input.classList.add('is-invalid');
  input.setAttribute('aria-invalid', 'true');
  const holder = input.closest('.input-group') || input;
  let m = holder.parentElement.querySelector('.invalid-msg');
  if (!m) { m = document.createElement('div'); m.className = 'invalid-msg'; holder.insertAdjacentElement('afterend', m); }
  m.textContent = msg;
  input.addEventListener('input', () => { input.classList.remove('is-invalid'); input.removeAttribute('aria-invalid'); if (m) m.remove(); }, { once: true });
  input.focus();
}

function sessionExpired(msg) {
  if (!App.token) return;
  App.token = null; App.user = null; tokenClear();
  destroyCharts();
  showToast('Sesi berakhir', msg || 'Silakan masuk kembali.', 'warning');
  showAuth('login');
}

function doLogout() {
  const t = App.token;
  App.token = null; App.user = null; tokenClear();
  App.section = null; App.history = [];
  destroyCharts();
  apiFire('logout', t);
  showPublic();
  showToast('Sampai jumpa', 'Anda telah keluar dari aplikasi.', 'info');
}

// ════════════════════════════════════════════════════════════
// BAGIAN 4: BOOTSTRAP DATA & SINKRON LATAR
// ════════════════════════════════════════════════════════════

function loadBootstrapAsli_(first) {
  return apiT('getBootstrap').then(res => {
    applyBootstrap(res.data);
    showView('view-app');
    renderNavigation();
    const start = store.get('lastSection_' + App.user.ID, null);
    navigateTo(start && canSee(start) ? start : homeSection(), { noHistory: true });
    hideLoading();
    App.lastRefresh = Date.now();
  }).catch(err => {
    hideLoading();
    if (!App.token) return Promise.reject(err);
    showToast('Gagal memuat data', err.message, 'danger');
    return Promise.reject(err);
  });
}

function applyBootstrapAsli_(d) {
  // Pertahankan entri yang masih "pending" (belum dikonfirmasi server)
  const keep = {};
  ['atlet', 'soap', 'terapi', 'psikologi', 'inventaris', 'jadwal', 'jadwalFisio', 'berkas', 'sesiTes'].forEach(c => keep[c] = (App.data[c] || []).filter(x => x._pending));
  App.user = d.user; App.access = d.access;
  Object.assign(App.data, {
    atlet: d.atlet, soap: d.soap, terapi: d.terapi, psikologi: d.psikologi, sesiTes: d.sesiTes, itemTes: d.itemTes, inventaris: d.inventaris,
    mutasi: d.mutasi, jadwal: d.jadwal, berkas: d.berkas, staf: d.staf, akun: d.akun, log: d.log, cabor: d.cabor, config: d.config,
    instrumen: d.instrumen, publik: d.publik, roles: d.roles, jadwalFisio: d.jadwalFisio || [], grafikPsiko: d.grafikPsiko || null
  });
  Object.keys(keep).forEach(c => keep[c].forEach(x => { if (!byId(c, x.ID)) App.data[c].push(x); }));
  renderUserChip();
  onBootstrapV2(d);
}

function refreshData(manual) {
  if (!App.token) return;
  if (App.inflight > 0 && !manual) return;
  apiT('getBootstrap').then(res => {
    applyBootstrap(res.data);
    renderNavigation();
    App.lastRefresh = Date.now();
    if (!App.ui.dirty) rerender();
    if (manual) showToast('Data diperbarui', 'Data terbaru dari server sudah dimuat.', 'info');
  }).catch(err => { if (manual) showToast('Gagal memuat ulang', err.message, 'danger'); });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 5: NAVIGASI SPA (0 ms) — MENU SESUAI PERAN
// ════════════════════════════════════════════════════════════

const MENU = {
  SUPERADMIN: [['dashboard', 'bi-grid-1x2', 'Dashboard'], ['atlet', 'bi-people', 'Direktori Atlet'], ['psikologi', 'bi-clipboard2-pulse', 'Asesmen Psikologi'],
    ['absensi', 'bi-calendar2-check', 'Absensi & Kunjungan'], ['inventaris', 'bi-box-seam', 'Inventaris'], ['jadwal', 'bi-calendar-week', 'Jadwal Piket'], ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], 
    ['laporan', 'bi-bar-chart-line', 'Laporan & Rekap'], ['-', '', 'Administrasi'], ['akun', 'bi-person-check', 'Akun & Peran'], ['broadcast', 'bi-megaphone', 'Info ke Pelatih'],
    ['arsip', 'bi-archive', 'Arsip & Audit'], ['pengaturan', 'bi-gear', 'Pengaturan'], ['panduan', 'bi-question-circle', 'Panduan']],
  DOKTER: [['dashboard', 'bi-grid-1x2', 'Dashboard Dokter'], ['atlet', 'bi-people', 'Direktori Atlet'], ['soap', 'bi-file-earmark-medical', 'Pemeriksaan SOAP'],
    ['inventaris', 'bi-box-seam', 'Inventaris'], ['jadwal', 'bi-calendar-week', 'Jadwal Piket'], ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], ['laporan', 'bi-bar-chart-line', 'Laporan & Rekap'], ['panduan', 'bi-question-circle', 'Panduan']],
  FISIOTERAPIS: [['dashboard', 'bi-grid-1x2', 'Dashboard'], ['atlet', 'bi-people', 'Direktori Atlet'], ['terapi', 'bi-activity', 'Sesi Terapi & Body Map'],
    ['inventaris', 'bi-box-seam', 'Inventaris'], ['jadwal', 'bi-calendar-week', 'Jadwal Piket'], ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], ['laporan', 'bi-bar-chart-line', 'Laporan & Rekap'], ['panduan', 'bi-question-circle', 'Panduan']],
  MASSEUR: [['dashboard', 'bi-grid-1x2', 'Dashboard'], ['atlet', 'bi-people', 'Direktori Atlet'], ['terapi', 'bi-activity', 'Sesi Massage'],
    ['inventaris', 'bi-box-seam', 'Inventaris & Logistik'], ['jadwal', 'bi-calendar-week', 'Jadwal Piket'], ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], ['laporan', 'bi-bar-chart-line', 'Laporan & Rekap'], ['panduan', 'bi-question-circle', 'Panduan']],
  PSIKOLOG: [['dashboard', 'bi-grid-1x2', 'Dashboard'], ['atlet', 'bi-people', 'Direktori Atlet'], ['psikologi', 'bi-clipboard2-pulse', 'Asesmen Psikologi'],
    ['jadwal', 'bi-calendar-week', 'Jadwal Piket'], ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], ['laporan', 'bi-bar-chart-line', 'Laporan & Rekap'], ['panduan', 'bi-question-circle', 'Panduan']],
  PELATIH: [['dashboard', 'bi-grid-1x2', 'Dashboard Cabor'], ['atlet', 'bi-people', 'Atlet Cabor Saya'], ['laporan', 'bi-bar-chart-line', 'Rekap Kesehatan'], ['grafik', 'bi-graph-up-arrow', 'Grafik Psikologi'],
    ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], ['notifikasi', 'bi-bell', 'Notifikasi'], ['panduan', 'bi-question-circle', 'Panduan']],
  ATLET: [['dashboard', 'bi-house', 'Beranda'], ['rekam', 'bi-file-earmark-medical', 'Rekam Medis Saya'], ['tes', 'bi-ui-checks', 'Tes Psikologi'], ['grafik', 'bi-graph-up-arrow', 'Grafik Psikologi'], ['jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'], ['panduan', 'bi-question-circle', 'Panduan']]
};
const EXTRA_SECTIONS = ['profil', 'akunsaya', 'notifikasi'];

function homeSection() { return 'dashboard'; }
function canSee(sec) {
  if (EXTRA_SECTIONS.indexOf(sec) > -1) return sec !== 'profil' || !!App.ui.profilId;
  return menuFor(role()).some(m => m[0] === sec);
}

function navBadge(sec) {
  if (sec === 'akun') return (App.data.akun || []).filter(a => a.Status === 'MENUNGGU').length;
  if (sec === 'inventaris') return invAlerts().length;
  if (sec === 'tes') return (App.data.sesiTes || []).filter(s => !s.SudahDiisi).length;
  if (sec === 'psikologi' && is('PSIKOLOG')) return (App.data.psikologi || []).filter(p => p.Sumber === 'ATLET' && p.StatusKunci !== 'TERKUNCI').length;
  return 0;
}

function renderNavigation() {
  const items = menuFor(role());
  $('#sidebarNav').innerHTML = items.map(m => {
    if (m[0] === '-') return '<li class="nav-sep">' + esc(m[2]) + '</li>';
    const b = navBadge(m[0]) || navBadgeV2(m[0]);
    return '<li><a href="javascript:void(0)" data-section="' + m[0] + '" onclick="navigateTo(\'' + m[0] + '\')"><i class="bi ' + m[1] + '"></i><span>' + esc(m[2]) + '</span>' +
      (m[3] ? '<i class="bi bi-cone-striped nav-maint" title="Sedang perawatan"></i>' : '') +
      (b ? '<span class="nav-badge">' + b + '</span>' : '') + '</a></li>';
  }).join('');
  const bottom = bottomFor(items);
  $('#bottomNav').innerHTML = bottom.map(m => '<a href="javascript:void(0)" data-section="' + m[0] + '" onclick="navigateTo(\'' + m[0] + '\')"><i class="bi ' + m[1] + '"></i><span>' +
    esc(m[2].length > 10 ? m[2].split(' ')[0] : m[2]) + '</span></a>').join('') + '<a href="javascript:void(0)" onclick="toggleSidebar()"><i class="bi bi-list"></i><span>Menu</span></a>';
  updateActiveNav();
  const notif = notifications();
  const seen = store.get('notifSeen_' + (App.user ? App.user.ID : ''), '');
  $('#notifDot').hidden = !notif.some(n => n.time > seen);
}

function renderUserChip() {
  const u = App.user;
  if (!u) return;
  $('#topAvatar').textContent = initials(u.Nama);
  $('#sidebarUser').innerHTML = '<span class="ava">' + esc(initials(u.Nama)) + '</span><div class="min-w-0"><b class="text-truncate">' + esc(u.Nama) + '</b><small>' + esc(u.PeranLabel) +
    (u.Cabor ? ' · ' + esc(u.Cabor) : '') + '</small></div><button onclick="doLogout()" aria-label="Keluar" title="Keluar"><i class="bi bi-box-arrow-right"></i></button>';
}

/** Satu-satunya cara berpindah halaman — tanpa server, tanpa reload. */
function navigateTo(sec, opts) {
  opts = opts || {};
  if (!canSee(sec)) sec = homeSection();
  if (App.ui.dirty && App.section !== sec && !opts.force) {
    if (!confirm('Ada isian formulir yang belum disimpan. Draf sudah tersimpan otomatis di perangkat ini. Tetap pindah halaman?')) return;
  }
  App.ui.dirty = false;
  if (App.section && App.section !== sec && !opts.noHistory) App.history.push(App.section);
  App.section = sec;
  $$('.content-section').forEach(s => s.classList.toggle('active', s.id === 'section-' + sec));
  updateActiveNav();
  closeSidebar();
  if (EXTRA_SECTIONS.indexOf(sec) < 0) store.set('lastSection_' + App.user.ID, sec);
  const t = $('#section-' + sec);
  document.title = (t && t.dataset.title ? t.dataset.title + ' · ' : '') + 'SI PPLM DKI Jakarta';
  renderSection(sec);
  $('#mainContent').scrollTop = 0; window.scrollTo(0, 0);
}

function goBack() { const p = App.history.pop(); navigateTo(p || homeSection(), { noHistory: true }); }
function updateActiveNav() { $$('[data-section]').forEach(a => a.classList.toggle('active', a.dataset.section === App.section || (App.section === 'profil' && a.dataset.section === 'atlet'))); }
function rerender() { if (App.section) renderSection(App.section); renderNavigation(); }

function renderSection(sec) {
  destroyCharts();
  const el = $('#section-' + sec);
  const fn = secMaint(sec) ? renderMaintSection : RENDERERS[sec];
  try { if (fn) fn(el); }
  catch (e) { console.error(e); el.innerHTML = emptyState('bi-bug', 'Terjadi kesalahan tampilan', e.message); }
}

function toggleSidebar() { $('#sidebar').classList.toggle('show'); $('#sidebarOverlay').classList.toggle('show'); }
function closeSidebar() { $('#sidebar').classList.remove('show'); $('#sidebarOverlay').classList.remove('show'); }

function destroyCharts() { Object.values(App.charts).forEach(c => { try { c.destroy(); } catch (e) {} }); App.charts = {}; }

// ── Pencarian global atlet (lokal, debounce) ──
const onGlobalSearch = debounce(q => {
  const box = $('#globalSearchResult');
  q = q.trim().toLowerCase();
  if (!q) { box.hidden = true; return; }
  const res = App.data.atlet.filter(a => (a.Nama + ' ' + a.Cabor + ' ' + (a.NPM || '')).toLowerCase().indexOf(q) > -1).slice(0, 8);
  box.innerHTML = res.length ? res.map(a => '<button onclick="openProfil(\'' + a.ID + '\');$(\'#globalSearchResult\').hidden=true;$(\'#globalSearch\').value=\'\'">' +
    whoCell(a) + '<span class="ms-auto">' + statusBadge(a.StatusKelaikan) + '</span></button>').join('') : '<div class="p-3 small text-muted">Tidak ada atlet yang cocok.</div>';
  box.hidden = false;
}, 150);

// ════════════════════════════════════════════════════════════
// BAGIAN 6: DASHBOARD PER PERAN
// ════════════════════════════════════════════════════════════

function activeAtlet() { return App.data.atlet.filter(a => a.Arsip !== 'YA'); }
function statusCounts(list) {
  const c = { 'Fit': 0, 'Fit with Restriction': 0, 'Unfit': 0, 'Belum Diperiksa': 0 };
  list.forEach(a => { const k = c[a.StatusKelaikan] !== undefined ? a.StatusKelaikan : 'Belum Diperiksa'; c[k]++; });
  return c;
}
function invAlerts() {
  const batas = Number(App.data.config.batasHariKadaluarsa || 60), today = todayISO();
  return (App.data.inventaris || []).filter(i => Number(i.Jumlah) <= Number(i.StokMinimum || 0) ||
    (i.TanggalKadaluarsa && daysBetween(today, i.TanggalKadaluarsa) <= batas));
}
function invStatus(i) {
  const today = todayISO();
  if (i.TanggalKadaluarsa && i.TanggalKadaluarsa < today) return ['Kadaluarsa', 'b-unfit'];
  if (i.TanggalKadaluarsa && daysBetween(today, i.TanggalKadaluarsa) <= Number(App.data.config.batasHariKadaluarsa || 60)) return ['Segera Kadaluarsa', 'b-res'];
  if (Number(i.Jumlah) <= Number(i.StokMinimum || 0)) return ['Stok Menipis', 'b-res'];
  return ['Aman', 'b-fit'];
}

function kpi(color, icon, label, value, unit, sub) {
  return '<div class="col-6 col-xl-3"><div class="card-x kpi" style="--k:' + color + '"><div class="label-sm"><span>' + esc(label) + '</span><i class="bi ' + icon + '"></i></div>' +
    '<div class="stat-value mono">' + esc(value) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div><div class="kpi-sub">' + (sub || '') + '</div></div></div>';
}

function caborBars(list) {
  const by = {};
  list.forEach(a => { const c = by[a.Cabor] = by[a.Cabor] || { f: 0, r: 0, u: 0, n: 0 }; c.n++; if (a.StatusKelaikan === 'Fit') c.f++; else if (a.StatusKelaikan === 'Fit with Restriction') c.r++; else if (a.StatusKelaikan === 'Unfit') c.u++; });
  const rows = Object.keys(by).sort((a, b) => by[b].n - by[a].n).slice(0, 8);
  if (!rows.length) return emptyState('bi-bar-chart', 'Belum ada data', 'Tambahkan atlet untuk melihat distribusi.');
  return rows.map(k => { const c = by[k], pct = (x) => (x / c.n * 100).toFixed(1);
    return '<div class="mb-3"><div class="d-flex justify-content-between align-items-baseline mb-1"><span><b>' + esc(k) + '</b> <small class="text-muted">(' + c.n + ' atlet)</small></span>' +
      '<span class="mono"><b style="font-family:var(--font-head);font-size:20px">' + Math.round(c.f / c.n * 100) + '%</b> <small class="text-muted">Fit</small></span></div>' +
      '<div class="mini-bar" role="img" aria-label="' + esc(k) + ': ' + c.f + ' fit, ' + c.r + ' restriksi, ' + c.u + ' unfit"><span style="width:' + pct(c.f) + '%;background:#0B2545"></span><span style="width:' + pct(c.r) + '%;background:#D97706"></span><span style="width:' + pct(c.u) + '%;background:#C8102E"></span></div></div>';
  }).join('') + '<div class="d-flex gap-3 small text-muted"><span><i class="bi bi-square-fill" style="color:#0B2545"></i> Fit</span><span><i class="bi bi-square-fill" style="color:#D97706"></i> Restriksi</span><span><i class="bi bi-square-fill" style="color:#C8102E"></i> Unfit</span></div>';
}

function insights() {
  const list = activeAtlet(), c = statusCounts(list), n = list.length || 1, out = [];
  out.push('Kesiapan tanding: <b>' + Math.round(c.Fit / n * 100) + '%</b> atlet berstatus Fit dari ' + list.length + ' atlet aktif.');
  if (c.Unfit) out.push('<b>' + c.Unfit + ' atlet</b> berstatus Unfit — pastikan program rehabilitasi berjalan.');
  if (c['Belum Diperiksa']) out.push(c['Belum Diperiksa'] + ' atlet belum pernah diperiksa dokter. Jadwalkan pemeriksaan triwulan.');
  const old = list.filter(a => a.TglKelaikan && daysBetween(a.TglKelaikan, todayISO()) > 90).length;
  if (old) out.push(old + ' atlet memiliki status kelaikan lebih dari 90 hari — perlu evaluasi ulang.');
  const t30 = App.data.terapi.filter(t => t.Tanggal && daysBetween(t.Tanggal, todayISO()) <= 30);
  if (t30.length) {
    const cnt = {};
    t30.forEach(t => String(t.JenisTindakan || '').split(',').map(s => s.trim()).filter(Boolean).forEach(j => cnt[j] = (cnt[j] || 0) + 1));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    out.push(t30.length + ' sesi terapi dalam 30 hari terakhir' + (top ? '; tindakan terbanyak: <b>' + esc(top[0]) + '</b> (' + top[1] + '×).' : '.'));
  }
  const inv = invAlerts().length;
  if (inv && App.access.inv) out.push(inv + ' barang inventaris perlu perhatian (stok menipis / mendekati kadaluarsa).');
  const by = {};
  list.forEach(a => { if (a.StatusKelaikan === 'Unfit') by[a.Cabor] = (by[a.Cabor] || 0) + 1; });
  const topC = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  if (topC && topC[1] > 1) out.push('Cabor dengan atlet Unfit terbanyak: <b>' + esc(topC[0]) + '</b> (' + topC[1] + ' atlet).');
  return out;
}

function recentActivity(limit) {
  const ev = [];
  App.data.soap.forEach(s => ev.push({ t: s.CreatedAt || s.Tanggal, c: s.StatusKelaikan === 'Unfit' ? 't-red' : '', h: '<b>' + esc(s.NamaDokter || 'Dokter') + '</b> memeriksa <b>' + esc(atletName(s.IDAtlet)) + '</b> — ' + statusBadge(s.StatusKelaikan), id: s.IDAtlet }));
  App.data.terapi.forEach(t => ev.push({ t: t.CreatedAt || t.Tanggal, c: 't-amber', h: '<b>' + esc(t.NamaTerapis || 'Terapis') + '</b> mencatat ' + esc(t.Layanan || 'terapi') + ' (' + esc(t.JenisTindakan) + ') untuk <b>' + esc(atletName(t.IDAtlet)) + '</b>', id: t.IDAtlet }));
  return ev.sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, limit || 8);
}

function dutyToday() {
  const h = HARI[new Date().getDay()], ord = ['Pagi', 'Siang', 'Malam', 'On-Call'];
  return (App.data.jadwal || []).filter(j => j.Hari === h).sort((a, b) => ord.indexOf(a.Shift) - ord.indexOf(b.Shift));
}

function renderDashboard(el) {
  if (is('ATLET')) return renderDashboardAtlet(el);
  if (is('PELATIH')) return renderDashboardPelatih(el);
  const list = activeAtlet(), c = statusCounts(list), n = list.length || 1, today = todayISO();
  const title = { DOKTER: 'Dashboard Dokter & Kontrol Klinis', FISIOTERAPIS: 'Dashboard Fisioterapi', MASSEUR: 'Dashboard Recovery & Logistik', PSIKOLOG: 'Dashboard Psikologi Olahraga', SUPERADMIN: 'Dashboard Super Admin' }[role()];
  let fourth = '';
  if (is('DOKTER')) { const x = App.data.soap.filter(s => s.Tanggal === today).length; fourth = kpi('#0B2545', 'bi-clipboard2-check', 'Pemeriksaan Hari Ini', x, 'Atlet', 'Total pemeriksaan bulan ini: ' + App.data.soap.filter(s => (s.Tanggal || '').substring(0, 7) === today.substring(0, 7)).length); }
  else if (is('FISIOTERAPIS', 'MASSEUR')) { const x = App.data.terapi.filter(t => t.Tanggal === today).length; fourth = kpi('#0B2545', 'bi-activity', 'Sesi Terapi Hari Ini', x, 'Sesi', 'Sesi saya bulan ini: ' + App.data.terapi.filter(t => t.IDTerapis === App.user.ID && (t.Tanggal || '').substring(0, 7) === today.substring(0, 7)).length); }
  else if (is('PSIKOLOG')) { const x = App.data.sesiTes.filter(s => s.Status === 'TERBUKA').length; fourth = kpi('#0B2545', 'bi-ui-checks', 'Sesi Tes Terbuka', x, 'Sesi', navBadge('psikologi') + ' hasil kiriman atlet belum dikunci'); }
  else { const x = App.data.akun.filter(a => a.Status === 'MENUNGGU').length; fourth = kpi('#0B2545', 'bi-person-check', 'Akun Menunggu', x, 'Akun', 'Total akun aktif: ' + App.data.akun.filter(a => a.Status === 'AKTIF').length); }

  const actions = (is('DOKTER') ? '<button class="btn btn-red" onclick="openSoap()"><i class="bi bi-plus-lg"></i> Pemeriksaan Baru</button>' : '') +
    (is('FISIOTERAPIS', 'MASSEUR') ? '<button class="btn btn-red" onclick="openTerapi()"><i class="bi bi-plus-lg"></i> Catat Sesi</button>' : '') +
    (is('PSIKOLOG') ? '<button class="btn btn-red" onclick="App.ui.psikoTab=\'sesi\';navigateTo(\'psikologi\')"><i class="bi bi-unlock"></i> Kelola Sesi Tes</button>' : '') +
    (is('SUPERADMIN') ? '<button class="btn btn-outline-x" onclick="navigateTo(\'absensi\')"><i class="bi bi-calendar2-check"></i> Absensi</button><button class="btn btn-red" onclick="navigateTo(\'akun\')"><i class="bi bi-person-check"></i> Akun & Persetujuan</button>' : '');

  const duty = dutyToday();
  el.innerHTML = pageHead('Kontrol Klinis', title, 'Pusat pemantauan kesehatan, kebugaran tanding (Fit to Play), dan aktivitas layanan medis atlet PPLM DKI Jakarta.', actions) +
    '<div class="row g-3 mb-3">' +
    kpi('#15803D', 'bi-check2-circle', 'Atlet Siap Tanding (Fit)', c.Fit, 'Atlet', Math.round(c.Fit / n * 100) + '% dari ' + list.length + ' atlet binaan') +
    kpi('#D97706', 'bi-exclamation-triangle', 'Fit with Restriction', c['Fit with Restriction'], 'Atlet', 'Modifikasi beban & durasi latihan') +
    kpi('#C8102E', 'bi-x-circle', 'Unfit / Cedera', c.Unfit, 'Atlet', 'Istirahat & fase rehabilitasi') + fourth + '</div>' +
    '<div class="row g-3">' +
    '<div class="col-xl-8 d-flex flex-column gap-3">' +
    '<div class="card-x"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Aktivitas Layanan 30 Hari</h2><span class="ms-auto label-sm">Pemeriksaan vs Terapi</span></div><div class="card-pad"><div class="chart-box sm"><canvas id="chActivity" aria-label="Grafik aktivitas layanan 30 hari" role="img"></canvas></div></div></div>' +
    '<div class="card-x"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Distribusi Kelaikan per Cabor</h2></div><div class="card-pad">' + caborBars(list) + '</div></div>' +
    '</div>' +
    '<div class="col-xl-4 d-flex flex-column gap-3">' + (is('FISIOTERAPIS', 'MASSEUR') ? jfCard() : '') +
    '<div class="insight"><h3><i class="bi bi-stars"></i> Analisis Otomatis</h3><ul>' + insights().map(i => '<li>' + i + '</li>').join('') + '</ul></div>' +
    '<div class="card-x"><div class="card-head"><i class="bi bi-person-badge text-danger"></i><h2 class="card-title-x">Tenaga Medis Jaga Hari Ini</h2></div><div class="card-pad py-2">' +
    (duty.length ? duty.map(j => '<div class="list-card px-0"><span class="ava">' + esc(initials(j.NamaPetugas)) + '</span><div class="grow"><b>' + esc(j.NamaPetugas) + '</b><div class="small text-muted">' + esc((App.data.roles || {})[j.Peran] || j.Peran) + ' · Shift ' + esc(j.Shift) + (j.Lokasi ? ' · ' + esc(j.Lokasi) : '') + '</div></div></div>').join('')
      : '<p class="small text-muted my-2">Belum ada jadwal piket untuk hari ini.</p>') + '</div></div>' +
    '<div class="card-x"><div class="card-head"><i class="bi bi-clock-history text-danger"></i><h2 class="card-title-x">Aktivitas Terakhir</h2></div><div class="card-pad">' +
    (recentActivity(6).length ? '<ul class="timeline">' + recentActivity(6).map(e => '<li class="' + e.c + '"><div class="t-time">' + fmtDateTime(e.t) + '</div><div class="small">' + e.h + '</div></li>').join('') + '</ul>' : '<p class="small text-muted mb-0">Belum ada aktivitas.</p>') +
    '</div></div></div></div>';
  drawActivityChart();
}

function drawActivityChart() {
  const ctx = $('#chActivity');
  if (!ctx || !window.Chart) return;
  const days = [], s = [], t = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    days.push(d.getDate() + ' ' + BULAN[d.getMonth()]);
    s.push(App.data.soap.filter(x => x.Tanggal === k).length);
    t.push(App.data.terapi.filter(x => x.Tanggal === k).length);
  }
  const navy = document.documentElement.getAttribute('data-theme') === 'dark' ? '#9DB8E6' : '#0B2545';
  App.charts.act = new Chart(ctx, { type: 'bar', data: { labels: days, datasets: [
    { label: 'Pemeriksaan Dokter', data: s, backgroundColor: navy, borderRadius: 4, maxBarThickness: 14 },
    { label: 'Sesi Terapi', data: t, backgroundColor: '#C8102E', borderRadius: 4, maxBarThickness: 14 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
      scales: { x: { stacked: true, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
}

function renderDashboardPelatih(el) {
  const list = activeAtlet(), c = statusCounts(list);
  const recent = recentActivity(10);
  el.innerHTML = pageHead('Cabor ' + (App.user.Cabor || ''), 'Dashboard Pelatih', 'Ringkasan kondisi kesehatan atlet cabor ' + (App.user.Cabor || '') + '. Rincian diagnosis bersifat rahasia medis dan tidak ditampilkan.',
    '<button class="btn btn-red" onclick="navigateTo(\'laporan\')"><i class="bi bi-file-earmark-bar-graph"></i> Rekap Kesehatan</button>') +
    '<div class="row g-3 mb-3">' + kpi('#15803D', 'bi-check2-circle', 'Atlet Fit', c.Fit, 'Atlet', 'Siap latihan penuh') + kpi('#D97706', 'bi-exclamation-triangle', 'Fit with Restriction', c['Fit with Restriction'], 'Atlet', 'Latihan dimodifikasi') +
    kpi('#C8102E', 'bi-x-circle', 'Unfit', c.Unfit, 'Atlet', 'Istirahat / rehabilitasi') + kpi('#475569', 'bi-hourglass', 'Belum Diperiksa', c['Belum Diperiksa'], 'Atlet', 'Perlu dijadwalkan') + '</div>' +
    '<div class="notice notice-lock mb-3"><i class="bi bi-shield-lock"></i><div>Hanya data cabor Anda yang ditampilkan. Diagnosis, resep, dan rincian nilai psikologi tidak ditampilkan sesuai kebijakan kerahasiaan medis — hasil psikologi tersedia sebagai grafik di menu Grafik Psikologi.</div></div>' +
    '<div class="row g-3"><div class="col-lg-7"><div class="card-x"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Status Atlet</h2><button class="btn btn-sm btn-outline-x ms-auto" onclick="navigateTo(\'atlet\')">Lihat semua</button></div>' +
    (list.length ? list.slice().sort((a, b) => ({ 'Unfit': 0, 'Fit with Restriction': 1 }[a.StatusKelaikan] ?? 2) - ({ 'Unfit': 0, 'Fit with Restriction': 1 }[b.StatusKelaikan] ?? 2)).slice(0, 12).map(a =>
      '<div class="list-card clickable" role="button" tabindex="0" onclick="openProfil(\'' + a.ID + '\')">' + whoCell(a, 'Diperbarui ' + fmtDate(a.TglKelaikan)) + '<div class="ms-auto text-end">' + statusBadge(a.StatusKelaikan) +
      (a.CatatanKelaikan && a.StatusKelaikan !== 'Fit' ? '<div class="small text-muted mt-1 clamp-2" style="max-width:260px">' + esc(a.CatatanKelaikan) + '</div>' : '') + '</div></div>').join('')
      : emptyState('bi-people', 'Belum ada atlet', 'Tambahkan atlet cabor Anda di menu Atlet.')) + '</div></div>' +
    '<div class="col-lg-5 d-flex flex-column gap-3">' + jfCard() + '<div class="card-x"><div class="card-head"><i class="bi bi-bell text-danger"></i><h2 class="card-title-x">Pembaruan Terbaru</h2></div><div class="card-pad">' +
    (recent.length ? '<ul class="timeline">' + recent.map(e => '<li class="' + e.c + '"><div class="t-time">' + fmtDateTime(e.t) + '</div><div class="small">' + e.h + '</div></li>').join('') + '</ul>' : '<p class="small text-muted mb-0">Belum ada pembaruan.</p>') +
    '</div></div></div></div>';
}

function renderDashboardAtlet(el) {
  const me = App.data.atlet[0];
  if (!me) { el.innerHTML = pageHead('Atlet', 'Beranda') + emptyState('bi-link-45deg', 'Akun belum terhubung', 'Akun Anda belum dihubungkan ke data atlet. Hubungi Super Admin PPLM.'); return; }
  const last = App.data.soap.slice().sort((a, b) => (b.Tanggal + b.CreatedAt).localeCompare(a.Tanggal + a.CreatedAt))[0];
  const tests = App.data.sesiTes.filter(s => !s.SudahDiisi);
  el.innerHTML = pageHead('Atlet', 'Halo, ' + me.Nama.split(' ')[0], 'Pantau status kelaikan latihan dan rekam medis Anda.') +
    '<div class="profile-band mb-3"><span class="ava lg">' + esc(initials(me.Nama)) + '</span><div><h2>' + esc(me.Nama) + '</h2><div class="meta"><span><i class="bi bi-trophy"></i> ' + esc(me.Cabor) +
    '</span><span><i class="bi bi-calendar"></i> ' + esc(age(me.TanggalLahir)) + '</span><span>' + pembinaanBadge(me.StatusPembinaan) + '</span></div></div>' +
    '<div class="actions text-end"><div class="label-sm" style="color:rgba(255,255,255,.7)">Status Kelaikan</div><div class="mt-1" style="transform:scale(1.25);transform-origin:right">' + statusBadge(me.StatusKelaikan) + '</div>' +
    '<div class="small mt-2" style="color:rgba(255,255,255,.7)">Diperbarui ' + fmtDate(me.TglKelaikan) + '</div></div></div>' +
    (me.CatatanKelaikan && me.StatusKelaikan !== 'Fit' ? '<div class="notice notice-amber mb-3"><i class="bi bi-info-circle"></i><div><b>Catatan dokter:</b> ' + esc(me.CatatanKelaikan) + '</div></div>' : '') +
    '<div class="row g-3"><div class="col-md-6"><div class="card-x h-100"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Pemeriksaan Terakhir</h2></div><div class="card-pad">' +
    (last ? '<dl class="kv"><dt>Tanggal</dt><dd>' + fmtDate(last.Tanggal, true) + '</dd><dt>Dokter</dt><dd>' + esc(last.NamaDokter) + '</dd><dt>Status</dt><dd>' + statusBadge(last.StatusKelaikan) + '</dd>' +
      (last.Rekomendasi ? '<dt>Rekomendasi</dt><dd>' + esc(last.Rekomendasi) + '</dd>' : '') + '</dl><button class="btn btn-outline-x mt-3" onclick="navigateTo(\'rekam\')"><i class="bi bi-file-earmark-medical"></i> Lihat Rekam Medis</button>'
      : '<p class="text-muted mb-0">Belum ada catatan pemeriksaan.</p>') + '</div></div></div>' +
    '<div class="col-md-6"><div class="card-x h-100"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Tes Psikologi</h2></div><div class="card-pad">' +
    (tests.length ? tests.map(s => '<div class="list-card px-0"><span class="ava red"><i class="bi bi-ui-checks"></i></span><div class="grow"><b>' + esc(s.Judul) + '</b><div class="small text-muted">' + esc(s.JenisTes === 'PPI' ? 'Psychological Performance Inventory' : 'RESTQ-52 Sport') +
      (s.TanggalTutup ? ' · batas ' + fmtDate(s.TanggalTutup) : '') + '</div></div><button class="btn btn-red btn-sm" onclick="openTes(\'' + s.ID + '\')">Isi Tes</button></div>').join('')
      : '<p class="text-muted mb-0"><i class="bi bi-check2-circle text-success"></i> Tidak ada tes yang perlu diisi saat ini.</p>') +
    '<div class="border-top mt-3 pt-3"><button class="btn btn-outline-x btn-sm" onclick="navigateTo(\'grafik\')"><i class="bi bi-graph-up-arrow"></i> Lihat Grafik Psikologi Saya</button></div></div></div></div>' +
    '<div class="col-12">' + jfCard() + '</div></div>';
}

// ════════════════════════════════════════════════════════════
// BAGIAN 7: DIREKTORI ATLET
// ════════════════════════════════════════════════════════════

function atletFilters() { return App.ui.filters.atlet || (App.ui.filters.atlet = { q: '', cabor: '', status: '', pembinaan: '', arsip: false }); }

function renderAtlet(el) {
  const f = atletFilters();
  const canEdit = is('SUPERADMIN', 'PELATIH', 'MONITORING');   // v2.14
  const caborOpts = App.data.cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('');
  el.innerHTML = pageHead('Direktori Klinis', is('PELATIH') ? 'Atlet Cabor ' + (App.user.Cabor || '') : 'Direktori Atlet', 'Cari, saring, dan buka profil atlet. Data difilter langsung di perangkat — tanpa menunggu server.',
    (canEdit ? '<button class="btn btn-red" onclick="atletForm()"><i class="bi bi-person-plus"></i> Tambah Atlet</button>' : '') +
    '<button class="btn btn-outline-x" onclick="exportAtletCSV()"><i class="bi bi-download"></i> Ekspor</button>') +
    '<div class="card-x"><div class="filter-bar">' +
    '<div class="search"><i class="bi bi-search"></i><input class="form-control" id="fAtletQ" placeholder="Cari nama, NIK/NPM, atau email pelatih…" value="' + esc(f.q) + '" aria-label="Cari atlet"></div>' +
    (is('PELATIH') ? '' : '<select class="form-select" id="fAtletCabor" aria-label="Filter cabor"><option value="">Semua Cabor</option>' + caborOpts + '</select>') +
    '<select class="form-select" id="fAtletStatus" aria-label="Filter status"><option value="">Semua Status</option>' + ['Fit', 'Fit with Restriction', 'Unfit', 'Belum Diperiksa'].map(s => '<option ' + (f.status === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select>' +
    '<select class="form-select" id="fAtletPemb" aria-label="Filter pembinaan"><option value="">Semua Pembinaan</option>' + ['Reguler', 'Promosi', 'Degradasi'].map(s => '<option ' + (f.pembinaan === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select>' +
    (is('SUPERADMIN') ? '<div class="form-check form-switch d-flex align-items-center gap-2 ms-1"><input class="form-check-input" type="checkbox" id="fAtletArsip" ' + (f.arsip ? 'checked' : '') + '><label class="form-check-label small" for="fAtletArsip">Tampilkan arsip</label></div>' : '') +
    '</div><div id="atletTable"></div></div>';
  const upd = () => { App.ui.atletPage = 1; drawAtletTable(); };
  $('#fAtletQ').addEventListener('input', debounce(e => { f.q = e.target.value; upd(); }, 200));
  if ($('#fAtletCabor')) $('#fAtletCabor').onchange = e => { f.cabor = e.target.value; upd(); };
  $('#fAtletStatus').onchange = e => { f.status = e.target.value; upd(); };
  $('#fAtletPemb').onchange = e => { f.pembinaan = e.target.value; upd(); };
  if ($('#fAtletArsip')) $('#fAtletArsip').onchange = e => { f.arsip = e.target.checked; upd(); };
  drawAtletTable();
}

function filteredAtlet() {
  const f = atletFilters(), q = f.q.trim().toLowerCase();
  return App.data.atlet.filter(a => (f.arsip ? true : a.Arsip !== 'YA') &&
    (!q || (a.Nama + ' ' + a.NIK + ' ' + a.NPM + ' ' + a.EmailPelatih).toLowerCase().indexOf(q) > -1) &&
    (!f.cabor || a.Cabor === f.cabor) &&
    (!f.status || (f.status === 'Belum Diperiksa' ? !STATUS_CLASS[a.StatusKelaikan] : a.StatusKelaikan === f.status)) &&
    (!f.pembinaan || (a.StatusPembinaan || 'Reguler') === f.pembinaan));
}

function sortAtlet(key) { if (App.ui.atletSort === key) App.ui.atletDir *= -1; else { App.ui.atletSort = key; App.ui.atletDir = 1; } drawAtletTable(); }

function drawAtletTable() {
  const box = $('#atletTable');
  if (!box) return;
  const k = App.ui.atletSort, d = App.ui.atletDir;
  const rows = filteredAtlet().sort((a, b) => String(a[k] || '').localeCompare(String(b[k] || '')) * d);
  const per = 15, pages = Math.max(1, Math.ceil(rows.length / per));
  App.ui.atletPage = Math.min(App.ui.atletPage, pages);
  const page = rows.slice((App.ui.atletPage - 1) * per, App.ui.atletPage * per);
  const th = (key, label) => '<th class="sortable" onclick="sortAtlet(\'' + key + '\')" aria-sort="' + (k === key ? (d > 0 ? 'ascending' : 'descending') : 'none') + '">' + label + (k === key ? (d > 0 ? ' ▲' : ' ▼') : '') + '</th>';
  if (!rows.length) { box.innerHTML = emptyState('bi-search', 'Tidak ada atlet', 'Ubah kata kunci atau filter pencarian.'); return; }
  box.innerHTML = '<div class="table-wrap"><table class="table-x responsive"><thead><tr>' + th('Nama', 'Identitas Atlet') + th('Cabor', 'Cabor') + th('TanggalLahir', 'Usia') +
    th('StatusKelaikan', 'Status Kelaikan') + th('StatusPembinaan', 'Pembinaan') + th('TglKelaikan', 'Pembaruan') + '<th class="actions">Aksi</th></tr></thead><tbody>' +
    page.map(a => '<tr class="clickable ' + (a._pending ? 'row-pending' : '') + '" onclick="openProfil(\'' + a.ID + '\')"><td data-label="Atlet">' + whoCell(a, (a.NPM ? 'NPM ' + esc(a.NPM) : (a.JenisKelamin === 'P' ? 'Putri' : 'Putra')) + (a.Arsip === 'YA' ? ' · <span class="badge-x b-lock no-dot">Arsip</span>' : '')) + '</td>' +
      '<td data-label="Cabor">' + esc(a.Cabor) + '</td><td data-label="Usia" class="mono">' + esc(age(a.TanggalLahir) || '-') + '</td><td data-label="Status">' + statusBadge(a.StatusKelaikan) + '</td>' +
      '<td data-label="Pembinaan">' + pembinaanBadge(a.StatusPembinaan) + '</td><td data-label="Pembaruan" class="small text-muted">' + fmtDate(a.TglKelaikan) + '</td>' +
      '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="event.stopPropagation();openProfil(\'' + a.ID + '\')">Lihat Profil <i class="bi bi-chevron-right"></i></button></td></tr>').join('') +
    '</tbody></table></div><div class="table-foot"><span>Menampilkan <b>' + page.length + '</b> dari <b>' + rows.length + '</b> atlet</span>' + pager(App.ui.atletPage, pages, 'gotoAtletPage') + '</div>';
}
function gotoAtletPage(p) { App.ui.atletPage = p; drawAtletTable(); }
function pager(cur, pages, fn) {
  if (pages <= 1) return '';
  const nums = [];
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - cur) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
  return '<div class="pager"><button ' + (cur === 1 ? 'disabled' : '') + ' onclick="' + fn + '(' + (cur - 1) + ')" aria-label="Sebelumnya"><i class="bi bi-chevron-left"></i></button>' +
    nums.map(n => n === '…' ? '<button disabled>…</button>' : '<button class="' + (n === cur ? 'active' : '') + '" onclick="' + fn + '(' + n + ')">' + n + '</button>').join('') +
    '<button ' + (cur === pages ? 'disabled' : '') + ' onclick="' + fn + '(' + (cur + 1) + ')" aria-label="Berikutnya"><i class="bi bi-chevron-right"></i></button></div>';
}

function exportAtletCSV() {
  const rows = filteredAtlet();
  const cols = ['Nama', 'NPM', 'Cabor', 'JenisKelamin', 'TanggalLahir', 'StatusKelaikan', 'CatatanKelaikan', 'TglKelaikan', 'StatusPembinaan'];
  downloadCSV('Direktori_Atlet_' + todayISO() + '.csv', cols, rows.map(r => cols.map(c => r[c])));
}

function atletForm(id) {
  const a = id ? byId('atlet', id) : {};
  const caborSel = is('PELATIH') ? '<input class="form-control" value="' + esc(App.user.Cabor) + '" disabled>'
    : '<select class="form-select" name="Cabor" required><option value="">— pilih —</option>' + App.data.cabor.map(c => '<option ' + (a.Cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>';
  openModal(id ? 'Ubah Data Atlet' : 'Tambah Atlet', '<form id="atletForm" novalidate><div class="row g-3">' +
    '<div class="col-12"><label class="form-label">Nama Lengkap <span class="req">*</span></label><input class="form-control" name="Nama" required minlength="3" maxlength="120" value="' + esc(a.Nama) + '"></div>' +
    '<div class="col-sm-6"><label class="form-label">NIK</label><input class="form-control mono" name="NIK" inputmode="numeric" maxlength="16" pattern="\\d{16}" value="' + esc(a.NIK) + '"><div class="form-text">16 digit (opsional)</div></div>' +
    '<div class="col-sm-6"><label class="form-label">NPM / No. Induk Atlet</label><input class="form-control" name="NPM" maxlength="30" value="' + esc(a.NPM) + '"></div>' +
    '<div class="col-sm-6"><label class="form-label">Cabang Olahraga <span class="req">*</span></label>' + caborSel + '</div>' +
    '<div class="col-sm-6"><label class="form-label">Jenis Kelamin</label><select class="form-select" name="JenisKelamin"><option value="L" ' + (a.JenisKelamin !== 'P' ? 'selected' : '') + '>Laki-laki</option><option value="P" ' + (a.JenisKelamin === 'P' ? 'selected' : '') + '>Perempuan</option></select></div>' +
    '<div class="col-sm-6"><label class="form-label">Tanggal Lahir</label><input type="date" class="form-control" name="TanggalLahir" value="' + esc(a.TanggalLahir) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-sm-6"><label class="form-label">Status Pembinaan</label><select class="form-select" name="StatusPembinaan">' + ['Reguler', 'Promosi', 'Degradasi'].map(s => '<option ' + ((a.StatusPembinaan || 'Reguler') === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
    '<div class="col-12"><label class="form-label">Email Pelatih (untuk notifikasi)</label><input type="email" class="form-control" name="EmailPelatih" value="' + esc(a.EmailPelatih) + '" placeholder="pelatih@email.com"></div>' +
    '</div></form>', '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnSaveAtlet"><i class="bi bi-check2"></i> Simpan</button>', 'lg');
  $('#btnSaveAtlet').onclick = () => {
    const form = $('#atletForm');
    const data = Object.fromEntries(new FormData(form).entries());
    if (is('PELATIH')) data.Cabor = App.user.Cabor;
    if ((data.Nama || '').trim().length < 3) return markInvalid(form.Nama, 'Nama minimal 3 karakter.');
    if (!data.Cabor) return markInvalid(form.Cabor, 'Pilih cabang olahraga.');
    if (data.NIK && !/^\d{16}$/.test(data.NIK)) return markInvalid(form.NIK, 'NIK harus 16 digit angka.');
    if (data.EmailPelatih && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.EmailPelatih)) return markInvalid(form.EmailPelatih, 'Format email tidak valid.');
    closeModal();
    const rec = Object.assign({}, data, { ID: id || uid() });
    if (!id) Object.assign(rec, { StatusKelaikan: 'Belum Diperiksa', Arsip: 'TIDAK' });
    optimistic({ col: 'atlet', rec: rec, call: 'saveAtlet', args: [Object.assign({}, data, { ID: id || '' }), a.UpdatedAt || ''] })
      .then(res => { if (!id && App.section === 'profil') openProfil(res.data.ID); }).catch(() => {});
  };
}

// ════════════════════════════════════════════════════════════
// BAGIAN 8: PROFIL ATLET (TAB SESUAI HAK AKSES)
// ════════════════════════════════════════════════════════════

function openProfil(id, tab) {
  App.ui.profilId = id;
  App.ui.profilTab = tab || 'ringkasan';
  navigateTo('profil', { force: true });
}

function renderProfil(el) {
  const a = byId('atlet', App.ui.profilId);
  if (!a) { el.innerHTML = emptyState('bi-person-x', 'Atlet tidak ditemukan', 'Data mungkin sudah diarsipkan atau tidak dapat Anda akses.', '<button class="btn btn-outline-x" onclick="navigateTo(\'atlet\')">Kembali</button>'); return; }
  const acc = App.access;
  const tabs = [['ringkasan', 'bi-person-vcard', 'Ringkasan', true],
    ['medis', 'bi-file-earmark-medical', 'Rekam Medis', !!acc.soap], ['terapi', 'bi-activity', 'Terapi', !!acc.terapi],
    ['asesmen', acc.psiko ? 'bi-clipboard2-pulse' : 'bi-lock', 'Asesmen', true], ['berkas', 'bi-folder2-open', 'Berkas', !is('PELATIH')],
    ['statusAtlet', 'bi-signpost-2', 'Status & Riwayat', !!((App.data.v2 || {}).v24 || {}).statusAtlet],
    ['kunjungan', 'bi-calendar2-check', 'Kunjungan', is('SUPERADMIN')], ['riwayat', 'bi-clock-history', 'Riwayat Perubahan', is('SUPERADMIN')]].filter(t => t[3]);
  if (!tabs.some(t => t[0] === App.ui.profilTab)) App.ui.profilTab = 'ringkasan';
  const actions = [];
  if (is('DOKTER') && a.Arsip !== 'YA') actions.push('<button class="btn btn-red" onclick="openSoap(\'' + a.ID + '\')"><i class="bi bi-clipboard2-plus"></i> Periksa (SOAP)</button>', '<button class="btn btn-outline-light" onclick="pesanPelatih(\'' + a.ID + '\')"><i class="bi bi-envelope"></i> Pesan ke Pelatih</button>');
  if (is('FISIOTERAPIS', 'MASSEUR') && a.Arsip !== 'YA') actions.push('<button class="btn btn-red" onclick="openTerapi(\'' + a.ID + '\')"><i class="bi bi-activity"></i> Catat Sesi</button>');
  if (is('PSIKOLOG')) actions.push('<button class="btn btn-red" onclick="App.ui.psikoAtlet=\'' + a.ID + '\';App.ui.psikoTab=\'hasil\';navigateTo(\'psikologi\')"><i class="bi bi-clipboard2-pulse"></i> Asesmen</button>');
  if (is('SUPERADMIN', 'PELATIH', 'MONITORING')) actions.push('<button class="btn btn-outline-light" onclick="atletForm(\'' + a.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>');
  if (is('SUPERADMIN')) actions.push(a.Arsip === 'YA' ? '<button class="btn btn-outline-light" onclick="arsipAtlet(\'' + a.ID + '\', true)"><i class="bi bi-arrow-counterclockwise"></i> Pulihkan</button>'
    : '<button class="btn btn-outline-light" onclick="arsipAtlet(\'' + a.ID + '\')"><i class="bi bi-archive"></i> Arsipkan</button>');

  statusAtletAksi(a, actions);
  el.innerHTML = '<button class="btn btn-link px-0 mb-2 text-decoration-none" onclick="goBack()"><i class="bi bi-arrow-left"></i> Kembali</button>' +
    '<div class="profile-band mb-3"><span class="ava lg">' + esc(initials(a.Nama)) + '</span><div><div class="label-sm" style="color:#FFB3B1">Profil Atlet' + (a.Arsip === 'YA' ? ' · DIARSIPKAN' : '') + '</div><h2>' + esc(a.Nama) + '</h2>' +
    '<div class="meta"><span><i class="bi bi-trophy"></i> ' + esc(a.Cabor) + '</span><span><i class="bi bi-gender-ambiguous"></i> ' + (a.JenisKelamin === 'P' ? 'Putri' : 'Putra') + '</span>' +
    (a.TanggalLahir ? '<span><i class="bi bi-calendar"></i> ' + fmtDate(a.TanggalLahir) + ' (' + age(a.TanggalLahir) + ')</span>' : '') + (a.NPM ? '<span><i class="bi bi-hash"></i> ' + esc(a.NPM) + '</span>' : '') +
    '<span>' + statusBadge(a.StatusKelaikan) + '</span></div></div><div class="actions">' + actions.join('') + '</div></div>' +
    (a.Arsip === 'YA' ? '<div class="notice notice-lock mb-3"><i class="bi bi-archive"></i><div>Diarsipkan pada ' + fmtDate(a.TglArsip) + ' — ' + esc(a.AlasanArsip) + '. Riwayat tetap tersimpan.</div></div>' : '') +
    '<div class="card-x"><div class="tabs-x px-3" role="tablist">' + tabs.map(t => '<button role="tab" class="' + (App.ui.profilTab === t[0] ? 'active' : '') + '" onclick="setProfilTab(\'' + t[0] + '\')"><i class="bi ' + t[1] + '"></i>' + t[2] + '</button>').join('') +
    '</div><div class="card-pad" id="profilBody"></div></div>';
  drawProfilTab(a);
}
function setProfilTab(t) { App.ui.profilTab = t; renderSection('profil'); }

function drawProfilTab(a) {
  const box = $('#profilBody');
  const t = App.ui.profilTab;
  if (t === 'statusAtlet') { box.innerHTML = statusAtletPanelHTML(a); return; }
  if (t === 'ringkasan') {
    const soaps = App.data.soap.filter(s => s.IDAtlet === a.ID).sort((x, y) => (y.Tanggal + y.CreatedAt).localeCompare(x.Tanggal + x.CreatedAt));
    const ter = App.data.terapi.filter(x => x.IDAtlet === a.ID);
    box.innerHTML = '<div class="row g-4"><div class="col-lg-6"><h3 class="card-title-x mb-3">Data Atlet</h3><dl class="kv">' +
      '<dt>Nama</dt><dd>' + esc(a.Nama) + '</dd><dt>Cabang Olahraga</dt><dd>' + esc(a.Cabor) + '</dd>' +
      (!is('PELATIH', 'ATLET') && a.NIK ? '<dt>NIK</dt><dd class="mono">' + esc(a.NIK) + '</dd>' : '') +
      '<dt>Status Pembinaan</dt><dd>' + pembinaanBadge(a.StatusPembinaan) + '</dd><dt>Email Pelatih</dt><dd>' + esc(a.EmailPelatih || '-') + '</dd>' +
      '<dt>Akun Atlet</dt><dd>' + (a.IDAkun ? '<span class="badge-x b-fit">Terhubung</span>' : '<span class="badge-x b-lock">Belum ada</span>') + '</dd></dl></div>' +
      '<div class="col-lg-6"><h3 class="card-title-x mb-3">Kelaikan Latihan</h3><div class="mb-2">' + statusBadge(a.StatusKelaikan) + ' <span class="small text-muted ms-2">per ' + fmtDate(a.TglKelaikan, true) + '</span></div>' +
      (a.CatatanKelaikan ? '<div class="notice ' + (a.StatusKelaikan === 'Unfit' ? 'notice-red' : 'notice-amber') + '"><i class="bi bi-info-circle"></i><div>' + esc(a.CatatanKelaikan) + '</div></div>' : '') +
      '<div class="row g-2 mt-2"><div class="col-6"><div class="card-x kpi" style="--k:#0B2545"><div class="label-sm">Pemeriksaan</div><div class="stat-value">' + soaps.length + '</div></div></div>' +
      '<div class="col-6"><div class="card-x kpi" style="--k:#C8102E"><div class="label-sm">Sesi Terapi</div><div class="stat-value">' + ter.length + '</div></div></div></div></div></div>';
    return;
  }
  if (t === 'medis') {
    if (!App.viewedMedis[a.ID] && !is('PELATIH')) { App.viewedMedis[a.ID] = true; apiFire('logClientEvent', App.token, 'LIHAT_REKAM_MEDIS', 'MEDIS_SOAP', a.ID, a.Nama); }
    box.innerHTML = soapTimeline(App.data.soap.filter(s => s.IDAtlet === a.ID));
    return;
  }
  if (t === 'terapi') {
    const list = App.data.terapi.filter(x => x.IDAtlet === a.ID).sort((x, y) => (y.Tanggal + y.JamMulai).localeCompare(x.Tanggal + x.JamMulai));
    const allParts = {};
    list.forEach(x => parseJSON(x.BodyMap, []).forEach(p => allParts[p] = (allParts[p] || 0) + 1));
    box.innerHTML = list.length ? '<div class="row g-4"><div class="col-lg-4"><h3 class="card-title-x mb-2">Peta Cedera Kumulatif</h3>' + bodyMapHTML(Object.keys(allParts), true) +
      '<div class="bm-legend">' + Object.entries(allParts).sort((x, y) => y[1] - x[1]).map(p => '<span class="badge-x b-red no-dot">' + esc(bodyLabel(p[0])) + ' ×' + p[1] + '</span>').join('') + '</div></div>' +
      '<div class="col-lg-8"><h3 class="card-title-x mb-2">Riwayat Sesi</h3>' + terapiTable(list) + '</div></div>'
      : emptyState('bi-activity', 'Belum ada sesi terapi', 'Sesi fisioterapi dan massage akan tampil di sini.');
    return;
  }
  if (t === 'asesmen') {
    if (!App.access.psiko) { box.innerHTML = lockedPanel('Data asesmen psikologi hanya dapat diakses oleh Psikolog dan Super Admin.'); return; }
    const list = App.data.psikologi.filter(p => p.IDAtlet === a.ID);
    box.innerHTML = list.length ? '<div class="row g-4"><div class="col-lg-6"><h3 class="card-title-x mb-2">Profil Mental PPI</h3><div class="chart-box"><canvas id="chPpiProfil"></canvas></div></div>' +
      '<div class="col-lg-6"><h3 class="card-title-x mb-2">Riwayat Tes</h3>' + psikoTable(list) + '</div></div>'
      : emptyState('bi-clipboard2-pulse', 'Belum ada asesmen', 'Hasil tes PPI & RESTQ-Sport akan tampil di sini.');
    if (list.length) drawPpiRadar('chPpiProfil', a.ID);
    return;
  }
  if (t === 'berkas') { box.innerHTML = berkasPanel(a); return; }
  if (t === 'kunjungan') {
    const v = visitsFor(a.ID), c = { dokter: 0, fisio: 0, massage: 0, psiko: 0 }; v.forEach(x => c[x.kode]++);
    box.innerHTML = '<div class="row g-2 mb-3">' + Object.keys(LAYANAN_ABS).map(k => '<div class="col-6 col-md-3"><div class="card-x kpi py-3" style="--k:' + LAYANAN_ABS[k][1] + '"><div class="label-sm">' + LAYANAN_ABS[k][0] + '</div><div class="stat-value" style="font-size:30px">' + c[k] + '</div></div></div>').join('') + '</div>' +
      '<div class="d-flex justify-content-end mb-2"><button class="btn btn-sm btn-outline-x" onclick="downloadCSV(\'Riwayat_' + a.Nama.replace(/\s+/g, '_') + '.csv\',[\'Tanggal\',\'Jam\',\'Layanan\',\'Rincian\',\'Petugas\'],visitsFor(\'' + a.ID + '\').map(v=>[v.tgl,v.jam,LAYANAN_ABS[v.kode][0],v.detail,v.petugas]))"><i class="bi bi-download"></i> CSV</button></div>' + riwayatHTML(v);
    return;
  }
  if (t === 'riwayat') {
    const logs = App.data.log.filter(l => l.IDData === a.ID || (App.data.soap.concat(App.data.terapi, App.data.psikologi).some(x => x.ID === l.IDData && x.IDAtlet === a.ID)));
    box.innerHTML = logs.length ? logTable(logs) : emptyState('bi-clock-history', 'Belum ada riwayat', 'Perubahan data atlet ini akan tercatat di sini.');
  }
}

function soapTimeline(list) {
  if (!list.length) return emptyState('bi-file-earmark-medical', 'Belum ada pemeriksaan', 'Catatan pemeriksaan dokter (SOAP) akan tampil di sini.');
  list = list.slice().sort((x, y) => (y.Tanggal + y.CreatedAt).localeCompare(x.Tanggal + x.CreatedAt));
  return '<ul class="timeline">' + list.map(s => {
    const cls = s.StatusKelaikan === 'Unfit' ? 't-red' : s.StatusKelaikan === 'Fit with Restriction' ? 't-amber' : '';
    if (s.Ringkasan) return '<li class="' + cls + '"><div class="t-time">' + fmtDate(s.Tanggal, true) + ' · ' + esc(s.JenisPemeriksaan || '') + '</div><div class="card-x card-pad mt-1 py-3"><div class="d-flex gap-2 align-items-center flex-wrap">' + statusBadge(s.StatusKelaikan) +
      '<span class="small text-muted">oleh ' + esc(s.NamaDokter) + '</span><span class="badge-x b-lock ms-auto"><i class="bi bi-lock"></i>Ringkasan</span></div>' + (s.CatatanRestriksi ? '<div class="small mt-2"><b>Restriksi:</b> ' + esc(s.CatatanRestriksi) + '</div>' : '') +
      (s.Rekomendasi ? '<div class="small mt-1"><b>Rekomendasi:</b> ' + esc(s.Rekomendasi) + '</div>' : '') + '</div></li>';
    const resep = parseJSON(s.Resep, []);
    const mine = is('DOKTER') && s.IDDokter === App.user.ID;
    return '<li class="' + cls + '"><div class="t-time">' + fmtDate(s.Tanggal, true) + (s.Jam ? ' · ' + esc(s.Jam) : '') + ' · ' + esc(s.JenisPemeriksaan || '') + (s._pending ? ' · <span class="badge-x b-pend">Menyimpan…</span>' : '') + '</div>' +
      '<div class="card-x card-pad mt-1 py-3"><div class="d-flex gap-2 align-items-center flex-wrap mb-2">' + statusBadge(s.StatusKelaikan) + '<span class="small text-muted">' + esc(s.NamaDokter) + '</span>' +
      (s.EmailTerkirim ? '<span class="badge-x b-info no-dot"><i class="bi bi-envelope-check"></i>Terkirim ke pelatih</span>' : '') + (s.NoSurat ? '<span class="badge-x b-navy no-dot">' + esc(s.NoSurat) + '</span>' : '') +
      '<div class="ms-auto d-flex gap-1">' + (is('DOKTER', 'SUPERADMIN') && !s._pending ? '<button class="btn btn-sm btn-outline-x" onclick="suratSehat(\'' + s.ID + '\', this)"><i class="bi bi-file-earmark-pdf"></i> Surat Sehat</button>' : '') +
      (mine && !s._pending ? '<button class="btn btn-sm btn-outline-x" onclick="openSoap(\'' + s.IDAtlet + '\', \'' + s.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>' : '') + '</div></div>' +
      '<dl class="kv small"><dt><span class="soap-letter" style="width:22px;height:22px;font-size:13px">S</span> Subjektif</dt><dd class="pre">' + esc(s.Subjektif || '-') + '</dd>' +
      '<dt><span class="soap-letter" style="width:22px;height:22px;font-size:13px">O</span> Objektif</dt><dd class="pre">' + esc(s.Objektif || '-') + '</dd>' +
      '<dt><span class="soap-letter" style="width:22px;height:22px;font-size:13px">A</span> Asesmen</dt><dd class="pre"><b>' + esc(s.Asesmen || '-') + '</b></dd>' +
      '<dt><span class="soap-letter" style="width:22px;height:22px;font-size:13px">P</span> Rencana/Resep</dt><dd>' + (resep.length ? resep.map(r => '<div><i class="bi bi-capsule text-danger"></i> <b>' + esc(r.obat) + '</b> ' + esc(r.dosis) + ' · ' + esc(r.frekuensi) + (r.catatan ? ' <span class="text-muted">(' + esc(r.catatan) + ')</span>' : '') + '</div>').join('') : '-') + '</dd>' +
      (s.CatatanRestriksi ? '<dt>Restriksi</dt><dd>' + esc(s.CatatanRestriksi) + '</dd>' : '') + (s.Rekomendasi ? '<dt>Rekomendasi</dt><dd>' + esc(s.Rekomendasi) + '</dd>' : '') + '</dl></div></li>';
  }).join('') + '</ul>';
}

function terapiTable(list) {
  return '<div class="table-wrap" style="max-height:none"><table class="table-x responsive"><thead><tr><th>Tanggal</th><th>Layanan</th><th>Tindakan</th><th>Lokasi</th><th>Terapis</th><th class="actions"></th></tr></thead><tbody>' +
    list.map(t => '<tr class="' + (t._pending ? 'row-pending' : '') + '"><td data-label="Tanggal" class="mono">' + fmtDate(t.Tanggal) + (t.JamMulai ? '<div class="small text-muted">' + esc(t.JamMulai) + (t.JamSelesai ? '–' + esc(t.JamSelesai) : '') + '</div>' : '') + '</td>' +
      '<td data-label="Layanan"><span class="badge-x ' + (t.Layanan === 'Massage' ? 'b-info' : 'b-navy') + ' no-dot">' + esc(t.Layanan) + '</span></td><td data-label="Tindakan">' + esc(t.JenisTindakan) + '</td>' +
      '<td data-label="Lokasi" class="small">' + (t.Ringkasan ? '<span class="text-muted">—</span>' : parseJSON(t.BodyMap, []).map(bodyLabel).map(esc).join(', ') || '-') + '</td>' +
      '<td data-label="Terapis">' + esc(t.NamaTerapis) + '</td><td class="actions">' + (!t.Ringkasan ? '<button class="btn btn-sm btn-outline-x" onclick="terapiDetail(\'' + t.ID + '\')">Detail</button>' : '') +
      (is('FISIOTERAPIS', 'MASSEUR') && t.IDTerapis === App.user.ID && !t._pending ? ' <button class="btn btn-sm btn-outline-x" onclick="openTerapi(\'' + t.IDAtlet + '\', \'' + t.ID + '\')"><i class="bi bi-pencil"></i></button>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
}

function terapiDetail(id) {
  const t = byId('terapi', id);
  openModal('Detail Sesi ' + (t.Layanan || ''), '<div class="row g-3"><div class="col-md-5">' + bodyMapHTML(parseJSON(t.BodyMap, []), true) + '</div><div class="col-md-7"><dl class="kv">' +
    '<dt>Atlet</dt><dd>' + esc(atletName(t.IDAtlet)) + '</dd><dt>Tanggal</dt><dd>' + fmtDate(t.Tanggal, true) + ' ' + esc(t.JamMulai) + (t.JamSelesai ? '–' + esc(t.JamSelesai) : '') + '</dd>' +
    '<dt>Tindakan</dt><dd>' + esc(t.JenisTindakan) + '</dd><dt>Skala Nyeri</dt><dd>' + esc(t.SkalaNyeri || '0') + '/10</dd><dt>Keluhan</dt><dd class="pre">' + esc(t.Keluhan || '-') + '</dd>' +
    '<dt>Perkembangan</dt><dd class="pre">' + esc(t.CatatanPerkembangan || '-') + '</dd><dt>Terapis</dt><dd>' + esc(t.NamaTerapis) + '</dd></dl></div></div>', '<button class="btn btn-outline-x" data-bs-dismiss="modal">Tutup</button>', 'lg');
}

function arsipAtlet(id, restore) {
  const a = byId('atlet', id);
  if (restore) {
    optimistic({ col: 'atlet', rec: { ID: id, Arsip: 'TIDAK', TglArsip: '', AlasanArsip: '' }, call: 'archiveAtlet', args: [id, '', true] }).catch(() => {});
    return;
  }
  openModal('Arsipkan Profil Atlet', '<p>Arsipkan <b>' + esc(a.Nama) + '</b>? Profil akan hilang dari daftar aktif, tetapi seluruh riwayat medis dan asesmen tetap tersimpan dan dapat dipulihkan.</p>' +
    '<label class="form-label" for="alasanArsip">Alasan pengarsipan <span class="req">*</span></label><select class="form-select mb-2" id="alasanArsipSel" onchange="$(\'#alasanArsip\').value=this.value"><option value="">— pilih cepat —</option><option>Degradasi — keluar dari pembinaan PPLM</option><option>Lulus / selesai masa pembinaan</option><option>Mengundurkan diri</option><option>Pindah ke pembinaan lain</option></select>' +
    '<textarea class="form-control" id="alasanArsip" rows="2" maxlength="300"></textarea>', '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnArsip"><i class="bi bi-archive"></i> Arsipkan</button>');
  $('#btnArsip').onclick = () => {
    const al = $('#alasanArsip').value.trim();
    if (al.length < 3) return markInvalid($('#alasanArsip'), 'Alasan wajib diisi.');
    closeModal();
    optimistic({ col: 'atlet', rec: { ID: id, Arsip: 'YA', TglArsip: todayISO(), AlasanArsip: al }, call: 'archiveAtlet', args: [id, al, false] }).catch(() => {});
  };
}

function pesanPelatih(id) {
  const a = byId('atlet', id);
  openModal('Kirim Pesan ke Pelatih', '<p class="small text-muted">Pesan akan dikirim ke email pelatih cabor <b>' + esc(a.Cabor) + '</b> untuk atlet <b>' + esc(a.Nama) + '</b>. Hindari menuliskan detail diagnosis yang tidak perlu.</p>' +
    '<label class="form-label">Subjek</label><input class="form-control mb-2" id="pesanSubjek" maxlength="120" value="Informasi kondisi atlet ' + esc(a.Nama) + '">' +
    '<label class="form-label">Pesan <span class="req">*</span></label><textarea class="form-control" id="pesanIsi" rows="5" maxlength="3000"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnPesan"><i class="bi bi-send"></i> Kirim</button>');
  $('#btnPesan').onclick = () => {
    const msg = $('#pesanIsi').value.trim();
    if (msg.length < 5) return markInvalid($('#pesanIsi'), 'Isi pesan terlalu pendek.');
    const btn = $('#btnPesan');
    btnBusy(btn, true, 'Mengirim…');
    apiT('kirimPesanPelatih', id, $('#pesanSubjek').value, msg).then(res => { closeModal(); showToast('Terkirim', res.message, 'success'); })
      .catch(err => showToast('Gagal mengirim', err.message, 'danger')).finally(() => btnBusy(btn, false));
  };
}

// ════════════════════════════════════════════════════════════
// BAGIAN 9: FORM SOAP (DOKTER) + SURAT SEHAT
// ════════════════════════════════════════════════════════════

function openSoap(atletId, soapId) {
  App.ui.editSoap = { atletId: atletId || '', soapId: soapId || '' };
  navigateTo('soap', { force: true });
}

function atletPicker(id, selected, onchange) {
  const list = activeAtlet().slice().sort((a, b) => a.Nama.localeCompare(b.Nama));
  return '<select class="form-select" id="' + id + '" ' + (onchange ? 'onchange="' + onchange + '"' : '') + ' required><option value="">— pilih atlet —</option>' +
    App.data.cabor.map(c => { const g = list.filter(a => a.Cabor === c); return g.length ? '<optgroup label="' + esc(c) + '">' + g.map(a => '<option value="' + a.ID + '" ' + (a.ID === selected ? 'selected' : '') + '>' + esc(a.Nama) + '</option>').join('') + '</optgroup>' : ''; }).join('') +
    list.filter(a => App.data.cabor.indexOf(a.Cabor) < 0).map(a => '<option value="' + a.ID + '" ' + (a.ID === selected ? 'selected' : '') + '>' + esc(a.Nama) + '</option>').join('') + '</select>';
}

function renderSoap(el) {
  const e = App.ui.editSoap || { atletId: '', soapId: '' };
  const cur = e.soapId ? byId('soap', e.soapId) : null;
  const draftKey = 'draftSoap_' + App.user.ID + '_' + (e.soapId || e.atletId || 'baru');
  const d = cur ? Object.assign({}, cur, { Resep: parseJSON(cur.Resep, []) }) : store.get(draftKey, { Tanggal: todayISO(), Jam: nowTime(), JenisPemeriksaan: 'Rutin', Resep: [] });
  const hasDraft = !cur && store.get(draftKey, null);
  const recent = App.data.soap.filter(s => s.IDDokter === App.user.ID).sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt))).slice(0, 8);
  el.innerHTML = pageHead('Rekam Medis & SOAP', cur ? 'Ubah Pemeriksaan' : 'Pemeriksaan SOAP', 'Subjektif · Objektif · Asesmen · Plan. Status kelaikan otomatis diperbarui dan ringkasan dikirim ke pelatih.',
    '<button class="btn btn-outline-x" onclick="goBack()"><i class="bi bi-arrow-left"></i> Kembali</button>') +
    (hasDraft ? '<div class="notice notice-info mb-3"><i class="bi bi-cloud-arrow-down"></i><div>Draf tersimpan otomatis dipulihkan. <a href="javascript:void(0)" onclick="store.del(\'' + draftKey + '\');renderSection(\'soap\')">Buang draf</a></div></div>' : '') +
    '<div class="row g-3"><div class="col-xl-8"><form id="soapForm" class="card-x card-pad" novalidate>' +
    '<div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="soapAtlet">Atlet <span class="req">*</span></label>' + (cur ? '<input class="form-control" value="' + esc(atletName(cur.IDAtlet)) + '" disabled><input type="hidden" id="soapAtlet" value="' + cur.IDAtlet + '">' : atletPicker('soapAtlet', e.atletId || d.IDAtlet, 'soapAtletChanged()')) + '</div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="soapTgl">Tanggal</label><input type="date" class="form-control" id="soapTgl" name="Tanggal" value="' + esc(d.Tanggal) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="soapJam">Jam</label><input type="time" class="form-control" id="soapJam" name="Jam" value="' + esc(d.Jam) + '"></div>' +
    '<div class="col-md-6"><label class="form-label">Jenis Pemeriksaan</label><select class="form-select" name="JenisPemeriksaan">' + ['Rutin', 'Triwulan', 'Cedera Akut', 'Kontrol Rehabilitasi', 'Pra-Kompetisi', 'Lainnya'].map(x => '<option ' + (d.JenisPemeriksaan === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
    '<div class="col-md-6" id="soapAtletInfo"></div></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">S</span> Subjektif <span class="req">*</span></div><textarea class="form-control" name="Subjektif" rows="3" maxlength="4000" placeholder="Keluhan utama, onset, mekanisme cedera, skala nyeri (VAS)…">' + esc(d.Subjektif) + '</textarea></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">O</span> Objektif</div><textarea class="form-control" name="Objektif" rows="3" maxlength="4000" placeholder="Tanda vital, inspeksi, palpasi, ROM, tes khusus…">' + esc(d.Objektif) + '</textarea></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">A</span> Asesmen / Diagnosis <span class="req">*</span></div><textarea class="form-control" name="Asesmen" rows="2" maxlength="2000" placeholder="Diagnosis kerja / banding">' + esc(d.Asesmen) + '</textarea></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">P</span> Plan & Resep</div><div id="resepRows"></div>' +
    '<button type="button" class="btn btn-sm btn-outline-x mt-2" onclick="addResepRow()"><i class="bi bi-plus"></i> Tambah obat</button></div>' +
    '<div class="mb-3"><div class="form-section-title"><i class="bi bi-shield-check text-danger"></i> Status Kelaikan <span class="req">*</span></div><div class="status-pick" role="radiogroup">' +
    [['Fit', 'fit', 'Siap latihan & tanding penuh'], ['Fit with Restriction', 'res', 'Latihan dengan pembatasan'], ['Unfit', 'unfit', 'Istirahat / rehabilitasi']].map(s =>
      '<label><input type="radio" name="StatusKelaikan" value="' + s[0] + '" ' + (d.StatusKelaikan === s[0] ? 'checked' : '') + ' onchange="soapStatusChanged()"><span class="sp ' + s[1] + '"><b>' + (s[0] === 'Fit with Restriction' ? 'Fit – Restriksi' : s[0]) + '</b><small>' + s[2] + '</small></span></label>').join('') + '</div></div>' +
    '<div class="mb-3" id="restriksiWrap"><label class="form-label">Catatan Restriksi <span class="req">*</span></label><textarea class="form-control" name="CatatanRestriksi" rows="2" maxlength="1000" placeholder="Mis. tanpa latihan lompat 2 minggu, beban maks 60%">' + esc(d.CatatanRestriksi) + '</textarea></div>' +
    '<div class="mb-2"><label class="form-label">Rekomendasi untuk Pelatih</label><textarea class="form-control" name="Rekomendasi" rows="2" maxlength="1000" placeholder="Saran yang aman disampaikan ke pelatih (tanpa detail diagnosis)">' + esc(d.Rekomendasi) + '</textarea>' +
    '<div class="form-text"><i class="bi bi-envelope"></i> Pelatih hanya menerima status kelaikan, restriksi, dan rekomendasi — bukan diagnosis/resep.</div></div>' +
    '<div class="d-flex gap-2 justify-content-end border-top pt-3 mt-3 flex-wrap"><button type="button" class="btn btn-outline-x" onclick="goBack()">Batal</button>' +
    '<button type="submit" class="btn btn-red btn-lg"><i class="bi bi-send-check"></i> ' + (cur ? 'Simpan Perubahan' : 'Simpan & Kirim ke Pelatih') + '</button></div></form></div>' +
    '<div class="col-xl-4"><div class="card-x"><div class="card-head"><i class="bi bi-clock-history text-danger"></i><h2 class="card-title-x">Pemeriksaan Saya Terakhir</h2></div>' +
    (recent.length ? recent.map(s => '<div class="list-card clickable" role="button" tabindex="0" onclick="openProfil(\'' + s.IDAtlet + '\',\'medis\')"><div class="grow"><b>' + esc(atletName(s.IDAtlet)) + '</b><div class="small text-muted">' + fmtDate(s.Tanggal) + ' · ' + esc(s.Asesmen).substring(0, 40) + '</div></div>' + statusBadge(s.StatusKelaikan) + '</div>').join('')
      : '<div class="card-pad small text-muted">Belum ada pemeriksaan.</div>') + '</div></div></div>';

  (d.Resep && d.Resep.length ? d.Resep : [{}]).forEach(r => addResepRow(r));
  soapStatusChanged(); soapAtletChanged();
  const form = $('#soapForm');
  const saveDraft = debounce(() => { if (!cur) store.set(draftKey, collectSoap()); }, 400);
  form.addEventListener('input', () => { App.ui.dirty = true; saveDraft(); });
  form.addEventListener('change', () => { App.ui.dirty = true; saveDraft(); });
  form.onsubmit = ev => { ev.preventDefault(); submitSoap(cur, draftKey); };
}

function soapAtletChanged() {
  const id = $('#soapAtlet') ? $('#soapAtlet').value : '';
  const a = byId('atlet', id), box = $('#soapAtletInfo');
  if (!box) return;
  box.innerHTML = a ? '<label class="form-label">Status saat ini</label><div class="d-flex align-items-center gap-2" style="min-height:40px">' + statusBadge(a.StatusKelaikan) + '<span class="small text-muted">' + esc(a.Cabor) + ' · ' + fmtDate(a.TglKelaikan) + '</span></div>' : '';
}
function soapStatusChanged() {
  const v = ($$('input[name="StatusKelaikan"]:checked')[0] || {}).value;
  const w = $('#restriksiWrap');
  if (w) w.hidden = v !== 'Fit with Restriction';
}
function addResepRow(r) {
  r = r || {};
  const row = document.createElement('div');
  row.className = 'row g-2 mb-2 resep-row';
  row.innerHTML = '<div class="col-md-4"><input class="form-control" data-k="obat" placeholder="Nama obat" maxlength="120" value="' + esc(r.obat) + '" aria-label="Nama obat"></div>' +
    '<div class="col-4 col-md-2"><input class="form-control" data-k="dosis" placeholder="Dosis" maxlength="60" value="' + esc(r.dosis) + '" aria-label="Dosis"></div>' +
    '<div class="col-4 col-md-2"><input class="form-control" data-k="frekuensi" placeholder="3x1" maxlength="60" value="' + esc(r.frekuensi) + '" aria-label="Frekuensi"></div>' +
    '<div class="col-4 col-md-3"><input class="form-control" data-k="catatan" placeholder="Catatan" maxlength="120" value="' + esc(r.catatan) + '" aria-label="Catatan"></div>' +
    '<div class="col-md-1 text-end"><button type="button" class="icon-btn" onclick="this.closest(\'.resep-row\').remove()" aria-label="Hapus obat"><i class="bi bi-trash"></i></button></div>';
  $('#resepRows').appendChild(row);
}
function collectSoap() {
  const f = $('#soapForm');
  const fd = Object.fromEntries(new FormData(f).entries());
  fd.IDAtlet = $('#soapAtlet').value;
  fd.Resep = $$('.resep-row').map(r => { const o = {}; $$('input', r).forEach(i => o[i.dataset.k] = i.value.trim()); return o; }).filter(o => o.obat);
  return fd;
}
function submitSoap(cur, draftKey) {
  const f = $('#soapForm'), d = collectSoap();
  if (!d.IDAtlet) return markInvalid($('#soapAtlet'), 'Pilih atlet.');
  if (!(d.Subjektif || '').trim()) return markInvalid(f.Subjektif, 'Keluhan subjektif wajib diisi.');
  if (!(d.Asesmen || '').trim()) return markInvalid(f.Asesmen, 'Diagnosis/asesmen wajib diisi.');
  if (!d.StatusKelaikan) { showToast('Lengkapi data', 'Pilih status kelaikan.', 'warning'); $('.status-pick input').focus(); return; }
  if (d.StatusKelaikan === 'Fit with Restriction' && !(d.CatatanRestriksi || '').trim()) return markInvalid(f.CatatanRestriksi, 'Catatan restriksi wajib untuk status ini.');
  App.ui.dirty = false;
  const a = byId('atlet', d.IDAtlet), prevAtlet = Object.assign({}, a);
  const rec = Object.assign({}, d, { ID: cur ? cur.ID : uid(), Resep: JSON.stringify(d.Resep), IDDokter: App.user.ID, NamaDokter: App.user.Nama });
  // Optimistis: status atlet langsung berubah
  if (!cur || (d.Tanggal >= (a.TglKelaikan || ''))) upsertLocal('atlet', { ID: a.ID, StatusKelaikan: d.StatusKelaikan, CatatanKelaikan: d.CatatanRestriksi || d.Rekomendasi, TglKelaikan: d.Tanggal });
  openProfil(d.IDAtlet, 'medis');
  optimistic({ col: 'soap', rec: rec, call: 'saveSoap', args: [Object.assign({}, d, { ID: cur ? cur.ID : '' }), cur ? cur.UpdatedAt : ''],
    map: res => res.data.soap, after: res => { upsertLocal('atlet', res.data.atlet); store.del(draftKey); },
    onFail: () => { upsertLocal('atlet', prevAtlet); rerender(); } }).catch(() => {});
}

function suratSehat(id, btn) {
  btnBusy(btn, true, 'Membuat…');
  apiT('buatSuratSehat', id).then(res => {
    const r = res.data;
    upsertLocal('soap', { ID: id, NoSurat: r.noSurat });
    if (r.berkas) upsertLocal('berkas', r.berkas);
    showPreview({ title: 'Surat Keterangan Kelaikan — ' + r.noSurat, html: r.html, base64: r.pdfBase64, mime: 'application/pdf', name: r.fileName });
    showToast('Surat dibuat', res.message, 'success');
  }).catch(err => showToast('Gagal membuat surat', err.message, 'danger')).finally(() => btnBusy(btn, false));
}

// ════════════════════════════════════════════════════════════
// BAGIAN 10: SESI TERAPI + BODY MAP INTERAKTIF
// ════════════════════════════════════════════════════════════

const BODY_PARTS = {
  F: [['kepala', 'Kepala', 'e', 100, 34, 20, 24], ['leher', 'Leher', 'r', 90, 58, 20, 14, 4], ['bahu_ka', 'Bahu Kanan', 'e', 64, 84, 16, 12], ['bahu_ki', 'Bahu Kiri', 'e', 136, 84, 16, 12],
    ['dada', 'Dada', 'r', 74, 76, 52, 48, 8], ['perut', 'Perut', 'r', 76, 126, 48, 42, 6], ['panggul', 'Panggul/Pinggul', 'r', 72, 170, 56, 30, 8],
    ['lengan_atas_ka', 'Lengan Atas Kanan', 'r', 44, 96, 18, 56, 8], ['lengan_atas_ki', 'Lengan Atas Kiri', 'r', 138, 96, 18, 56, 8],
    ['siku_ka', 'Siku Kanan', 'e', 53, 160, 9, 8], ['siku_ki', 'Siku Kiri', 'e', 147, 160, 9, 8],
    ['lengan_bawah_ka', 'Lengan Bawah Kanan', 'r', 42, 169, 16, 48, 7], ['lengan_bawah_ki', 'Lengan Bawah Kiri', 'r', 142, 169, 16, 48, 7],
    ['tangan_ka', 'Pergelangan/Tangan Kanan', 'e', 50, 228, 9, 13], ['tangan_ki', 'Pergelangan/Tangan Kiri', 'e', 150, 228, 9, 13],
    ['paha_ka', 'Paha Depan Kanan', 'r', 74, 202, 24, 78, 10], ['paha_ki', 'Paha Depan Kiri', 'r', 102, 202, 24, 78, 10],
    ['lutut_ka', 'Lutut Kanan', 'e', 86, 291, 11, 10], ['lutut_ki', 'Lutut Kiri', 'e', 114, 291, 11, 10],
    ['tulang_kering_ka', 'Tungkai Bawah Kanan', 'r', 77, 303, 18, 70, 8], ['tulang_kering_ki', 'Tungkai Bawah Kiri', 'r', 105, 303, 18, 70, 8],
    ['pergelangan_kaki_ka', 'Pergelangan Kaki Kanan', 'e', 86, 381, 9, 7], ['pergelangan_kaki_ki', 'Pergelangan Kaki Kiri', 'e', 114, 381, 9, 7],
    ['kaki_ka', 'Telapak/Kaki Kanan', 'e', 83, 398, 13, 8], ['kaki_ki', 'Telapak/Kaki Kiri', 'e', 117, 398, 13, 8]],
  B: [['kepala', 'Kepala Belakang', 'e', 100, 34, 20, 24], ['leher', 'Leher Belakang', 'r', 90, 58, 20, 14, 4], ['bahu_ki', 'Bahu Belakang Kiri', 'e', 64, 84, 16, 12], ['bahu_ka', 'Bahu Belakang Kanan', 'e', 136, 84, 16, 12],
    ['punggung_atas', 'Punggung Atas', 'r', 74, 76, 52, 48, 8], ['punggung_bawah', 'Punggung Bawah (Lumbal)', 'r', 76, 126, 48, 42, 6], ['bokong', 'Bokong (Gluteal)', 'r', 72, 170, 56, 30, 8],
    ['trisep_ki', 'Lengan Atas Belakang Kiri', 'r', 44, 96, 18, 56, 8], ['trisep_ka', 'Lengan Atas Belakang Kanan', 'r', 138, 96, 18, 56, 8],
    ['siku_b_ki', 'Siku Belakang Kiri', 'e', 53, 160, 9, 8], ['siku_b_ka', 'Siku Belakang Kanan', 'e', 147, 160, 9, 8],
    ['lengan_bawah_b_ki', 'Lengan Bawah Belakang Kiri', 'r', 42, 169, 16, 48, 7], ['lengan_bawah_b_ka', 'Lengan Bawah Belakang Kanan', 'r', 142, 169, 16, 48, 7],
    ['hamstring_ki', 'Hamstring Kiri', 'r', 74, 202, 24, 78, 10], ['hamstring_ka', 'Hamstring Kanan', 'r', 102, 202, 24, 78, 10],
    ['fossa_poplitea_ki', 'Belakang Lutut Kiri', 'e', 86, 291, 11, 10], ['fossa_poplitea_ka', 'Belakang Lutut Kanan', 'e', 114, 291, 11, 10],
    ['betis_ki', 'Betis Kiri', 'r', 77, 303, 18, 70, 8], ['betis_ka', 'Betis Kanan', 'r', 105, 303, 18, 70, 8],
    ['achilles_ki', 'Tendon Achilles Kiri', 'e', 86, 381, 9, 7], ['achilles_ka', 'Tendon Achilles Kanan', 'e', 114, 381, 9, 7],
    ['tumit_ki', 'Tumit Kiri', 'e', 83, 398, 13, 8], ['tumit_ka', 'Tumit Kanan', 'e', 117, 398, 13, 8]]
};
function bodyLabel(code) {
  const [side, key] = String(code).split(':');
  const p = (BODY_PARTS[side] || []).find(x => x[0] === key);
  return p ? p[1] : code;
}
function bodyMapHTML(selected, readonly) {
  const sel = {};
  (selected || []).forEach(s => sel[s] = true);
  const view = (side, title) => '<div class="bodymap ' + (readonly ? 'readonly' : '') + '"><div class="label-sm mb-1">' + title + '</div><svg viewBox="30 4 140 410" role="group" aria-label="Peta tubuh tampak ' + title.toLowerCase() + '">' +
    BODY_PARTS[side].map(p => {
      const code = side + ':' + p[0], on = sel[code] ? ' on' : '';
      const attrs = 'class="bm-part' + on + '" data-code="' + code + '"' + (readonly ? '' : ' tabindex="0" role="checkbox" aria-checked="' + (sel[code] ? 'true' : 'false') + '"') + ' aria-label="' + esc(p[1]) + '"';
      const shape = p[2] === 'e' ? '<ellipse ' + attrs + ' cx="' + p[3] + '" cy="' + p[4] + '" rx="' + p[5] + '" ry="' + p[6] + '"><title>' + esc(p[1]) + '</title></ellipse>'
        : '<rect ' + attrs + ' x="' + p[3] + '" y="' + p[4] + '" width="' + p[5] + '" height="' + p[6] + '" rx="' + (p[7] || 4) + '"><title>' + esc(p[1]) + '</title></rect>';
      return shape;
    }).join('') + '</svg></div>';
  return '<div class="bodymap-wrap">' + view('F', 'Depan') + view('B', 'Belakang') + '</div>';
}
function bindBodyMap(root, onChange) {
  $$('.bm-part', root).forEach(p => {
    const toggle = () => { p.classList.toggle('on'); p.setAttribute('aria-checked', p.classList.contains('on')); onChange($$('.bm-part.on', root).map(x => x.dataset.code)); };
    p.addEventListener('click', toggle);
    p.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
  });
}

function openTerapi(atletId, terapiId) {
  App.ui.editTerapi = { atletId: atletId || '', terapiId: terapiId || '' };
  navigateTo('terapi', { force: true });
}

const JENIS_TINDAKAN = ['Massage', 'Dry Needling', 'Cupping', 'Electrotherapy', 'Terapi Manual', 'Kinesio Taping', 'Ultrasound', 'Cryotherapy', 'Latihan Rehabilitasi', 'Stretching', 'Lainnya'];

function renderTerapi(el) {
  const e = App.ui.editTerapi || {};
  const cur = e.terapiId ? byId('terapi', e.terapiId) : null;
  const draftKey = 'draftTerapi_' + App.user.ID + '_' + (e.terapiId || 'baru');
  const d = cur ? Object.assign({}, cur, { BodyMap: parseJSON(cur.BodyMap, []), JenisTindakan: String(cur.JenisTindakan || '').split(',').map(s => s.trim()) })
    : store.get(draftKey, { Tanggal: todayISO(), JamMulai: nowTime(), BodyMap: [], JenisTindakan: is('MASSEUR') ? ['Massage'] : [], IDAtlet: e.atletId });
  if (e.atletId && !cur) d.IDAtlet = e.atletId;
  const mine = App.data.terapi.filter(t => t.IDTerapis === App.user.ID).sort((a, b) => (b.Tanggal + b.JamMulai).localeCompare(a.Tanggal + a.JamMulai));
  el.innerHTML = pageHead('Absensi Tindakan Terapi', cur ? 'Ubah Sesi Terapi' : (is('MASSEUR') ? 'Sesi Massage & Recovery' : 'Sesi Terapi & Body Map'), 'Tandai lokasi cedera pada peta tubuh, pilih tindakan, dan catat perkembangan rehabilitasi.') +
    '<form id="terapiForm" class="card-x card-pad mb-3" novalidate><div class="row g-4"><div class="col-lg-6"><div class="d-flex justify-content-between align-items-center mb-2"><h2 class="card-title-x">Peta Lokasi Cedera</h2><button type="button" class="btn btn-sm btn-outline-x" onclick="clearBodyMap()">Bersihkan</button></div>' +
    '<div id="bmEditor">' + bodyMapHTML(d.BodyMap, false) + '</div><div class="bm-legend" id="bmLegend"></div><p class="form-text mt-2">Klik/ketuk area tubuh (atau gunakan Tab + Spasi) untuk menandai.</p></div>' +
    '<div class="col-lg-6"><div class="row g-3"><div class="col-12"><label class="form-label" for="terAtlet">Atlet <span class="req">*</span></label>' + (cur ? '<input class="form-control" value="' + esc(atletName(cur.IDAtlet)) + '" disabled><input type="hidden" id="terAtlet" value="' + cur.IDAtlet + '">' : atletPicker('terAtlet', d.IDAtlet)) + '</div>' +
    '<div class="col-sm-4"><label class="form-label">Tanggal</label><input type="date" class="form-control" name="Tanggal" value="' + esc(d.Tanggal) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-6 col-sm-4"><label class="form-label">Jam Mulai <span class="req">*</span></label><input type="time" class="form-control" name="JamMulai" value="' + esc(d.JamMulai) + '"></div>' +
    '<div class="col-6 col-sm-4"><label class="form-label">Jam Selesai</label><input type="time" class="form-control" name="JamSelesai" value="' + esc(d.JamSelesai) + '"></div>' +
    '<div class="col-12"><label class="form-label">Jenis Tindakan <span class="req">*</span></label><div class="chips">' + JENIS_TINDAKAN.map(j => '<label class="chip-check"><input type="checkbox" name="JenisTindakan" value="' + j + '" ' + ((d.JenisTindakan || []).indexOf(j) > -1 ? 'checked' : '') + '><span>' + j + '</span></label>').join('') + '</div></div>' +
    '<div class="col-12"><label class="form-label" for="terNyeri">Skala Nyeri (VAS): <b id="nyeriVal">' + esc(d.SkalaNyeri || 0) + '</b>/10</label><input type="range" class="form-range" id="terNyeri" name="SkalaNyeri" min="0" max="10" value="' + esc(d.SkalaNyeri || 0) + '" oninput="$(\'#nyeriVal\').textContent=this.value"></div>' +
    '<div class="col-12"><label class="form-label">Keluhan</label><textarea class="form-control" name="Keluhan" rows="2" maxlength="2000">' + esc(d.Keluhan) + '</textarea></div>' +
    '<div class="col-12"><label class="form-label">Catatan Perkembangan / Rincian Rehabilitasi</label><textarea class="form-control" name="CatatanPerkembangan" rows="3" maxlength="4000">' + esc(d.CatatanPerkembangan) + '</textarea></div>' +
    '</div></div></div><div class="d-flex gap-2 justify-content-end border-top pt-3 mt-3 flex-wrap">' + (cur ? '<button type="button" class="btn btn-outline-x" onclick="App.ui.editTerapi=null;renderSection(\'terapi\')">Batal Ubah</button>' : '') +
    '<button type="submit" class="btn btn-red btn-lg"><i class="bi bi-check2-circle"></i> ' + (cur ? 'Simpan Perubahan' : 'Simpan Sesi') + '</button></div></form>' +
    '<div class="card-x"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Sesi Saya</h2><span class="ms-auto small text-muted">' + mine.length + ' sesi</span></div>' +
    (mine.length ? '<div class="card-pad">' + terapiTable(mine.slice(0, 30).map(t => Object.assign({}, t, { JenisTindakan: atletName(t.IDAtlet) + ' — ' + t.JenisTindakan }))) + '</div>' : emptyState('bi-activity', 'Belum ada sesi', 'Sesi yang Anda catat akan tampil di sini.')) + '</div>';

  let parts = d.BodyMap.slice();
  const legend = () => { $('#bmLegend').innerHTML = parts.map(p => '<span class="badge-x b-red no-dot">' + esc(bodyLabel(p)) + '</span>').join('') || '<span class="small text-muted">Belum ada area ditandai.</span>'; };
  const form = $('#terapiForm');
  const saveDraft = debounce(() => { if (!cur) store.set(draftKey, collectTerapi(parts)); }, 400);
  bindBodyMap($('#bmEditor'), p => { parts = p; legend(); App.ui.dirty = true; saveDraft(); });
  legend();
  window.clearBodyMap = () => { $$('#bmEditor .bm-part.on').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); }); parts = []; legend(); saveDraft(); };
  form.addEventListener('input', () => { App.ui.dirty = true; saveDraft(); });
  form.onsubmit = ev => {
    ev.preventDefault();
    const data = collectTerapi(parts);
    if (!data.IDAtlet) return markInvalid($('#terAtlet'), 'Pilih atlet.');
    if (!data.JenisTindakan.length) { showToast('Lengkapi data', 'Pilih minimal satu jenis tindakan.', 'warning'); return; }
    if (!data.JamMulai) return markInvalid(form.JamMulai, 'Jam mulai wajib diisi.');
    App.ui.dirty = false;
    const rec = Object.assign({}, data, { ID: cur ? cur.ID : uid(), Layanan: is('MASSEUR') ? 'Massage' : 'Fisioterapi', JenisTindakan: data.JenisTindakan.join(', '), BodyMap: JSON.stringify(data.BodyMap), IDTerapis: App.user.ID, NamaTerapis: App.user.Nama });
    App.ui.editTerapi = null;
    store.del(draftKey);
    optimistic({ col: 'terapi', rec: rec, call: 'saveTerapi', args: [Object.assign({}, data, { ID: cur ? cur.ID : '' }), cur ? cur.UpdatedAt : ''],
      onFail: () => store.set(draftKey, data) }).catch(() => {});
  };
}
function collectTerapi(parts) {
  const f = $('#terapiForm');
  return { IDAtlet: $('#terAtlet').value, Tanggal: f.Tanggal.value, JamMulai: f.JamMulai.value, JamSelesai: f.JamSelesai.value,
    JenisTindakan: $$('input[name="JenisTindakan"]:checked', f).map(i => i.value), SkalaNyeri: f.SkalaNyeri.value, Keluhan: f.Keluhan.value, CatatanPerkembangan: f.CatatanPerkembangan.value, BodyMap: parts };
}

// ════════════════════════════════════════════════════════════
// BAGIAN 11: ASESMEN PSIKOLOGI (PPI & RESTQ-SPORT)
// ════════════════════════════════════════════════════════════

const PPI_RANGE = [[6, 19, 'Perlu perhatian khusus', '#C8102E'], [20, 25, 'Ruang untuk peningkatan', '#D97706'], [26, 30, 'Sangat baik', '#15803D']];
const DIM_INFO = { I: 'Stres Umum', II: 'Pemulihan Umum', III: 'Stres Spesifik Olahraga', IV: 'Pemulihan Spesifik Olahraga' };

function latestPerAtlet(jenis) {
  const m = {};
  App.data.psikologi.filter(p => p.JenisTes === jenis).forEach(p => { const k = p.IDAtlet; if (!m[k] || (p.TanggalTes + p.CreatedAt) > (m[k].TanggalTes + m[k].CreatedAt)) m[k] = p; });
  return Object.values(m);
}
function avgScores(jenis) {
  const defs = jenis === 'PPI' ? App.data.instrumen.ppi : App.data.instrumen.restq;
  const latest = latestPerAtlet(jenis);
  return defs.map(d => { const v = latest.map(p => Number(parseJSON(p.Skor, {})[d.code])).filter(x => !isNaN(x) && x > 0); return v.length ? +(v.reduce((s, x) => s + x, 0) / v.length).toFixed(2) : null; });
}

function drawPpiRadar(canvasId, atletId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !window.Chart) return;
  const defs = App.data.instrumen.ppi;
  const mine = App.data.psikologi.filter(p => p.IDAtlet === atletId && p.JenisTes === 'PPI').sort((a, b) => (b.TanggalTes + b.CreatedAt).localeCompare(a.TanggalTes + a.CreatedAt))[0];
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const navy = dark ? '#9DB8E6' : '#0B2545';
  const ds = [];
  if (mine) { const s = parseJSON(mine.Skor, {}); ds.push({ label: atletName(atletId) + ' (' + fmtDate(mine.TanggalTes) + ')', data: defs.map(d => s[d.code] ?? null), borderColor: '#C8102E', backgroundColor: 'rgba(200,16,46,.18)', pointBackgroundColor: '#C8102E', borderWidth: 2.5 }); }
  ds.push({ label: 'Rata-rata PPLM', data: avgScores('PPI'), borderColor: navy, backgroundColor: 'rgba(11,37,69,.06)', pointBackgroundColor: navy, borderWidth: 2, borderDash: [5, 4] });
  App.charts[canvasId] = new Chart(ctx, { type: 'radar', data: { labels: defs.map(d => d.label), datasets: ds },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
      scales: { r: { min: 0, max: 30, ticks: { stepSize: 5, backdropColor: 'transparent' }, pointLabels: { font: { size: 11, weight: '600' } } } } } });
}

/** Plugin garis pemisah dimensi I–IV pada grafik RESTQ (mengikuti format laporan PPLM). */
const restqDimPlugin = {
  id: 'restqDims',
  afterDraw(chart) {
    const dims = chart.config.options.restqDims;
    if (!dims) return;
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    ctx.strokeStyle = css('--text') || '#111827'; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
    ctx.fillStyle = css('--text') || '#111827'; ctx.font = '700 16px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    let start = 0;
    dims.forEach((d, i) => {
      const end = start + d.n - 1;
      const xs = x.getPixelForValue(start), xe = x.getPixelForValue(end);
      ctx.fillText(d.dim, (xs + xe) / 2, a.top + 14);
      if (i < dims.length - 1) { const xm = (xe + x.getPixelForValue(end + 1)) / 2; ctx.beginPath(); ctx.moveTo(xm, a.top); ctx.lineTo(xm, a.bottom); ctx.stroke(); }
      start = end + 1;
    });
    ctx.restore();
  }
};

function drawRestqChart(canvasId, atletId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !window.Chart) return;
  const defs = App.data.instrumen.restq;
  const mine = App.data.psikologi.filter(p => p.IDAtlet === atletId && p.JenisTes === 'RESTQ').sort((a, b) => (b.TanggalTes + b.CreatedAt).localeCompare(a.TanggalTes + a.CreatedAt))[0];
  const dims = ['I', 'II', 'III', 'IV'].map(d => ({ dim: d, n: defs.filter(x => x.dim === d).length }));
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const ds = [{ label: 'PPLM', data: avgScores('RESTQ'), borderColor: dark ? '#E6EDF8' : '#111827', backgroundColor: dark ? '#E6EDF8' : '#111827', pointRadius: 3, borderWidth: 2, tension: 0 }];
  if (mine) { const s = parseJSON(mine.Skor, {}); ds.push({ label: atletName(atletId), data: defs.map(d => s[d.code] ?? null), borderColor: '#C8102E', backgroundColor: '#C8102E', pointRadius: 4, borderWidth: 2.5, tension: 0 }); }
  App.charts[canvasId] = new Chart(ctx, { type: 'line', data: { labels: defs.map(d => d.label), datasets: ds }, plugins: [restqDimPlugin],
    options: { maintainAspectRatio: false, restqDims: dims, layout: { padding: { top: 18 } }, spanGaps: true,
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { afterLabel: c => 'Dimensi ' + defs[c.dataIndex].dim + ' — ' + DIM_INFO[defs[c.dataIndex].dim] } } },
      scales: { y: { min: 0, max: 6, ticks: { stepSize: .5 } }, x: { ticks: { maxRotation: 60, minRotation: 45, font: { size: 10.5 } }, grid: { display: false } } } } });
}

function drawRestqTrend(canvasId, atletId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !window.Chart) return;
  const defs = App.data.instrumen.restq;
  const list = App.data.psikologi.filter(p => p.IDAtlet === atletId && p.JenisTes === 'RESTQ').sort((a, b) => a.TanggalTes.localeCompare(b.TanggalTes));
  const mean = (s, dimsArr) => { const v = defs.filter(d => dimsArr.indexOf(d.dim) > -1).map(d => Number(s[d.code])).filter(x => !isNaN(x) && x > 0); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; };
  const navy = document.documentElement.getAttribute('data-theme') === 'dark' ? '#9DB8E6' : '#0B2545';
  App.charts[canvasId] = new Chart(ctx, { type: 'line', data: { labels: list.map(p => fmtDate(p.TanggalTes)), datasets: [
    { label: 'Pemulihan (II & IV)', data: list.map(p => mean(parseJSON(p.Skor, {}), ['II', 'IV'])), borderColor: navy, backgroundColor: navy, tension: .3, borderWidth: 2.5 },
    { label: 'Stres (I & III)', data: list.map(p => mean(parseJSON(p.Skor, {}), ['I', 'III'])), borderColor: '#C8102E', backgroundColor: '#C8102E', tension: .3, borderWidth: 2.5 }] },
    options: { maintainAspectRatio: false, spanGaps: true, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } }, scales: { y: { min: 0, max: 6 } } } });
}

function psikoTable(list) {
  list = list.slice().sort((a, b) => (b.TanggalTes + b.CreatedAt).localeCompare(a.TanggalTes + a.CreatedAt));
  const canEdit = is('PSIKOLOG'), canLock = is('PSIKOLOG', 'SUPERADMIN');
  return '<div class="table-wrap" style="max-height:none"><table class="table-x responsive"><thead><tr><th>Tanggal</th><th>Tes</th><th>Sumber</th><th>Ringkasan</th><th>Kunci</th><th class="actions"></th></tr></thead><tbody>' +
    list.map(p => { const s = parseJSON(p.Skor, {}), n = Object.keys(s).length, locked = p.StatusKunci === 'TERKUNCI';
      const sum = p.JenisTes === 'PPI' ? 'Total ' + Object.values(s).reduce((a, b) => a + Number(b), 0) + ' · ' + n + '/7 komponen' : n + '/19 skala';
      return '<tr class="' + (p._pending ? 'row-pending' : '') + '"><td data-label="Tanggal" class="mono">' + fmtDate(p.TanggalTes) + '</td><td data-label="Tes"><span class="badge-x ' + (p.JenisTes === 'PPI' ? 'b-navy' : 'b-info') + ' no-dot">' + esc(p.JenisTes) + '</span></td>' +
        '<td data-label="Sumber" class="small">' + (p.Sumber === 'ATLET' ? '<span class="badge-x b-pend no-dot">Online atlet</span>' : esc(p.NamaPsikolog || 'Psikolog')) + '</td><td data-label="Ringkasan" class="small">' + esc(sum) + '</td>' +
        '<td data-label="Kunci">' + (locked ? '<span class="badge-x b-lock no-dot"><i class="bi bi-lock-fill"></i>Terkunci</span>' : '<span class="badge-x b-fit no-dot"><i class="bi bi-unlock"></i>Terbuka</span>') + '</td>' +
        '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="psikoDetail(\'' + p.ID + '\')">Detail</button>' +
        (canLock && !p._pending ? ' <button class="btn btn-sm btn-outline-x" onclick="toggleKunci(\'' + p.ID + '\',' + (!locked) + ')" title="' + (locked ? 'Buka kunci (grafik ditarik dari atlet & pelatih)' : 'Kunci & rilis grafik ke atlet & pelatih') + '"><i class="bi ' + (locked ? 'bi-unlock' : 'bi-lock') + '"></i></button>' : '') +
        (canEdit && !locked && !p._pending ? ' <button class="btn btn-sm btn-outline-x" onclick="psikoForm(\'' + p.ID + '\')" title="Ubah"><i class="bi bi-pencil"></i></button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
}

function psikoDetail(id) {
  const p = byId('psikologi', id), s = parseJSON(p.Skor, {});
  const defs = p.JenisTes === 'PPI' ? App.data.instrumen.ppi : App.data.instrumen.restq;
  const rows = defs.map(d => { const v = s[d.code];
    let ket = '';
    if (p.JenisTes === 'PPI' && v) { const r = PPI_RANGE.find(x => v >= x[0] && v <= x[1]) || PPI_RANGE[0]; ket = '<span class="badge-x no-dot" style="background:' + r[3] + '22;color:' + r[3] + '">' + r[2] + '</span>'; }
    if (p.JenisTes === 'RESTQ') ket = '<span class="small text-muted">' + d.dim + ' · ' + DIM_INFO[d.dim] + '</span>';
    return '<tr><td>' + esc(d.label) + '</td><td class="mono"><b>' + (v === undefined ? '-' : esc(v)) + '</b></td><td>' + ket + '</td></tr>'; }).join('');
  const jaw = parseJSON(p.Jawaban, {});
  openModal('Hasil ' + p.JenisTes + ' — ' + atletName(p.IDAtlet), '<div class="small text-muted mb-2">' + fmtDate(p.TanggalTes, true) + ' · ' + (p.Sumber === 'ATLET' ? 'diisi online oleh atlet' : 'diinput oleh ' + esc(p.NamaPsikolog)) + '</div>' +
    '<table class="table-x mb-3"><thead><tr><th>Komponen/Skala</th><th>Skor</th><th>Keterangan</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    (p.Interpretasi ? '<div class="notice notice-info mb-2"><i class="bi bi-chat-square-text"></i><div>' + esc(p.Interpretasi) + '</div></div>' : '') + (p.Catatan ? '<p class="small"><b>Catatan psikolog:</b> ' + esc(p.Catatan) + '</p>' : '') +
    (Object.keys(jaw).length ? '<details><summary class="small">Lihat ' + Object.keys(jaw).length + ' jawaban item</summary><div class="item-grid mt-2">' + Object.keys(jaw).sort((a, b) => a - b).map(k => '<div class="small"><b>' + k + '</b>: ' + jaw[k] + '</div>').join('') + '</div></details>' : ''),
    (is('PSIKOLOG') && p.StatusKunci !== 'TERKUNCI' && Object.keys(jaw).length ? '<button class="btn btn-outline-x" onclick="hitungUlang(\'' + p.ID + '\', this)"><i class="bi bi-calculator"></i> Hitung ulang dari jawaban</button>' : '') +
    '<button class="btn btn-navy" data-bs-dismiss="modal">Tutup</button>', 'lg');
}
function hitungUlang(id, btn) {
  btnBusy(btn, true, 'Menghitung…');
  apiT('hitungUlangSkor', id).then(res => { replaceLocal('psikologi', id, res.data); closeModal(); rerender(); showToast('Selesai', res.message, 'success'); })
    .catch(err => showToast('Gagal', err.message, 'danger')).finally(() => btnBusy(btn, false));
}
function toggleKunci(id, lock) {
  optimistic({ col: 'psikologi', rec: { ID: id, StatusKunci: lock ? 'TERKUNCI' : 'TERBUKA' }, call: 'setKunciPsikologi', args: [id, lock] }).catch(() => {});
}

function renderPsikologi(el) {
  const tabs = is('PSIKOLOG') ? [['hasil', 'bi-graph-up', 'Hasil & Grafik'], ['input', 'bi-pencil-square', 'Input Hasil'], ['sesi', 'bi-unlock', 'Sesi Tes'], ['item', 'bi-list-ol', 'Bank Item'], ['rekap', 'bi-download', 'Rekap & Unduh']] : [['hasil', 'bi-graph-up', 'Hasil & Grafik'], ['rekap', 'bi-download', 'Rekap & Unduh']];
  if (!tabs.some(t => t[0] === App.ui.psikoTab)) App.ui.psikoTab = 'hasil';
  el.innerHTML = pageHead('Asesmen Mental', 'Asesmen Psikologi', 'Psychological Performance Inventory (PPI) dan RESTQ-52 Sport. Rincian nilai hanya untuk Psikolog & Super Admin; hasil yang dikunci tampil sebagai grafik tanpa angka bagi atlet & pelatih.',
    is('PSIKOLOG') ? '<button class="btn btn-red" onclick="App.ui.psikoTab=\'input\';renderSection(\'psikologi\')"><i class="bi bi-plus-lg"></i> Input Hasil</button>' : '') +
    '<div class="card-x"><div class="tabs-x px-3" role="tablist">' + tabs.map(t => '<button role="tab" class="' + (App.ui.psikoTab === t[0] ? 'active' : '') + '" onclick="App.ui.psikoTab=\'' + t[0] + '\';renderSection(\'psikologi\')"><i class="bi ' + t[1] + '"></i>' + t[2] +
      (t[0] === 'hasil' && navBadge('psikologi') ? ' <span class="badge-x b-red no-dot">' + navBadge('psikologi') + '</span>' : '') + '</button>').join('') + '</div><div class="card-pad" id="psikoBody"></div></div>';
  ({ hasil: psikoHasil, input: () => psikoForm(), sesi: psikoSesi, item: psikoItem, rekap: psikoRekap })[App.ui.psikoTab]();
}

function psikoHasil() {
  const box = $('#psikoBody');
  const atletList = activeAtlet();
  if (!App.ui.psikoAtlet || !byId('atlet', App.ui.psikoAtlet)) {
    const withData = atletList.find(a => App.data.psikologi.some(p => p.IDAtlet === a.ID));
    App.ui.psikoAtlet = withData ? withData.ID : (atletList[0] || {}).ID || '';
  }
  const pend = App.data.psikologi.filter(p => p.Sumber === 'ATLET' && p.StatusKunci !== 'TERKUNCI');
  const list = App.data.psikologi.filter(p => p.IDAtlet === App.ui.psikoAtlet);
  box.innerHTML = (pend.length && is('PSIKOLOG') ? '<div class="notice notice-amber mb-3"><i class="bi bi-inbox"></i><div><b>' + pend.length + ' hasil tes online</b> dari atlet belum dikunci: ' + pend.slice(0, 5).map(p => '<a href="javascript:void(0)" onclick="App.ui.psikoAtlet=\'' + p.IDAtlet + '\';renderSection(\'psikologi\')">' + esc(atletName(p.IDAtlet)) + '</a>').join(', ') + (pend.length > 5 ? ', …' : '') + '</div></div>' : '') +
    '<div class="row g-2 mb-3 align-items-end"><div class="col-md-6"><label class="form-label" for="psikoAtletSel">Atlet</label>' + atletPicker('psikoAtletSel', App.ui.psikoAtlet, 'App.ui.psikoAtlet=this.value;renderSection(\'psikologi\')') + '</div>' +
    '<div class="col-md-6 text-md-end small text-muted">' + latestPerAtlet('PPI').length + ' atlet memiliki hasil PPI · ' + latestPerAtlet('RESTQ').length + ' atlet memiliki hasil RESTQ</div></div>' +
    '<div class="row g-3"><div class="col-lg-5"><div class="card-x card-pad h-100"><h3 class="card-title-x">Psychological Performance Inventory</h3><div class="small text-muted mb-2">Skala 6–30 · merah = atlet, putus-putus = rata-rata PPLM</div><div class="chart-box"><canvas id="chPpi"></canvas></div>' +
    '<div class="d-flex flex-wrap gap-2 mt-2 small">' + PPI_RANGE.map(r => '<span><i class="bi bi-circle-fill" style="color:' + r[3] + '"></i> ' + r[0] + '–' + r[1] + ' ' + r[2] + '</span>').join('') + '</div></div></div>' +
    '<div class="col-lg-7"><div class="card-x card-pad h-100"><h3 class="card-title-x">Sport Recovery of Stress (RESTQ-52)</h3><div class="small text-muted mb-2">Dimensi I & III: makin tinggi makin <b>perlu perhatian</b>. Dimensi II & IV: makin tinggi makin <b>baik</b>.</div><div class="chart-box lg"><canvas id="chRestq"></canvas></div></div></div>' +
    '<div class="col-lg-5"><div class="card-x card-pad"><h3 class="card-title-x">Tren Stres vs Pemulihan</h3><div class="chart-box sm"><canvas id="chTrend"></canvas></div></div></div>' +
    '<div class="col-lg-7"><div class="card-x card-pad"><h3 class="card-title-x mb-2">Riwayat Tes Atlet</h3>' + (list.length ? psikoTable(list) : emptyState('bi-clipboard2-pulse', 'Belum ada hasil', 'Input hasil tes atau buka sesi tes online.')) + '</div></div></div>';
  if (App.ui.psikoAtlet) { drawPpiRadar('chPpi', App.ui.psikoAtlet); drawRestqChart('chRestq', App.ui.psikoAtlet); drawRestqTrend('chTrend', App.ui.psikoAtlet); }
}

function psikoForm(id) {
  if (id) { App.ui.psikoTab = 'input'; App.ui.psikoEdit = id; renderSection('psikologi'); return; }
  const box = $('#psikoBody');
  const cur = App.ui.psikoEdit ? byId('psikologi', App.ui.psikoEdit) : null;
  App.ui.psikoEdit = null;
  const jenis = cur ? cur.JenisTes : App.ui.psikoJenis;
  const defs = jenis === 'PPI' ? App.data.instrumen.ppi : App.data.instrumen.restq;
  const items = App.data.itemTes.filter(i => i.JenisTes === jenis && i.Aktif !== 'TIDAK' && i.Skala !== 'PEMANASAN').sort((a, b) => a.NoItem - b.NoItem);
  const jaw = cur ? parseJSON(cur.Jawaban, {}) : {}, skor = cur ? parseJSON(cur.Skor, {}) : {};
  const unmapped = items.filter(i => !i.Skala).length;
  box.innerHTML = '<form id="psikoForm" novalidate><div class="row g-3 mb-3"><div class="col-md-5"><label class="form-label">Atlet <span class="req">*</span></label>' +
    (cur ? '<input class="form-control" disabled value="' + esc(atletName(cur.IDAtlet)) + '"><input type="hidden" id="pfAtlet" value="' + cur.IDAtlet + '">' : atletPicker('pfAtlet', App.ui.psikoAtlet)) + '</div>' +
    '<div class="col-6 col-md-3"><label class="form-label">Jenis Tes</label><select class="form-select" id="pfJenis" ' + (cur ? 'disabled' : '') + ' onchange="App.ui.psikoJenis=this.value;renderSection(\'psikologi\')"><option value="PPI" ' + (jenis === 'PPI' ? 'selected' : '') + '>PPI</option><option value="RESTQ" ' + (jenis === 'RESTQ' ? 'selected' : '') + '>RESTQ-52 Sport</option></select></div>' +
    '<div class="col-6 col-md-4"><label class="form-label">Tanggal Tes</label><input type="date" class="form-control" id="pfTgl" value="' + esc(cur ? cur.TanggalTes : todayISO()) + '" max="' + todayISO() + '"></div></div>' +
    '<div class="seg mb-3" style="max-width:420px"><button type="button" id="pfModeSkor" class="active" onclick="pfMode(\'skor\')">Skor skala langsung</button><button type="button" id="pfModeItem" onclick="pfMode(\'item\')">Jawaban per item</button></div>' +
    '<div id="pfSkor"><div class="row g-2">' + defs.map(d => '<div class="col-sm-6 col-lg-4"><label class="form-label small">' + esc(d.label) + (d.dim ? ' <span class="text-muted">(' + d.dim + ')</span>' : '') + '</label><input type="number" class="form-control mono" data-code="' + d.code + '" min="0" max="' + (jenis === 'PPI' ? 30 : 6) + '" step="' + (jenis === 'PPI' ? 1 : .01) + '" value="' + esc(skor[d.code] ?? '') + '"></div>').join('') + '</div></div>' +
    '<div id="pfItem" hidden>' + (unmapped && jenis === 'RESTQ' ? '<div class="notice notice-amber mb-2"><i class="bi bi-exclamation-triangle"></i><div>' + unmapped + ' item RESTQ belum dipetakan ke skala. Lengkapi di tab <b>Bank Item</b> agar skor terhitung otomatis.</div></div>' : '') +
    '<div class="form-text mb-2">1 = Tidak Pernah · 2 = Jarang/Sesekali · 3 = Kadang-kadang · 4 = Sering · 5 = Selalu. Item unfavorable dibalik otomatis.</div><div class="item-grid">' +
    items.map(i => '<div><label for="pfi' + i.NoItem + '">No. ' + i.NoItem + '</label><select class="form-select" id="pfi' + i.NoItem + '" data-no="' + i.NoItem + '" title="' + esc(i.Pernyataan) + '"><option value="">-</option>' + [1, 2, 3, 4, 5].map(v => '<option ' + (Number(jaw[i.NoItem]) === v ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></div>').join('') + '</div></div>' +
    (jenis === 'RESTQ' ? '<div class="mt-3"><label class="form-label">Interpretasi</label><textarea class="form-control" id="pfInterp" rows="2" maxlength="2000">' + esc(cur ? cur.Interpretasi : '') + '</textarea></div>' : '') +
    '<div class="mt-3"><label class="form-label">Catatan Psikolog (rahasia)</label><textarea class="form-control" id="pfCatatan" rows="2" maxlength="3000">' + esc(cur ? cur.Catatan : '') + '</textarea></div>' +
    '<div class="d-flex justify-content-end gap-2 border-top pt-3 mt-3"><button type="submit" class="btn btn-red btn-lg"><i class="bi bi-check2-circle"></i> Simpan Hasil</button></div></form>';
  if (Object.keys(jaw).length) pfMode('item');
  $('#psikoForm').addEventListener('input', () => App.ui.dirty = true);
  $('#psikoForm').onsubmit = ev => {
    ev.preventDefault();
    const atlet = $('#pfAtlet').value;
    if (!atlet) return markInvalid($('#pfAtlet'), 'Pilih atlet.');
    const S = {}, J = {};
    $$('#pfSkor input').forEach(i => { if (i.value !== '') S[i.dataset.code] = Number(i.value); });
    $$('#pfItem select').forEach(s => { if (s.value) J[s.dataset.no] = Number(s.value); });
    if (!Object.keys(S).length && !Object.keys(J).length) { showToast('Lengkapi data', 'Isi skor skala atau jawaban item.', 'warning'); return; }
    App.ui.dirty = false;
    const payload = { ID: cur ? cur.ID : '', IDAtlet: atlet, JenisTes: jenis, TanggalTes: $('#pfTgl').value, Skor: S, Jawaban: J, Interpretasi: $('#pfInterp') ? $('#pfInterp').value : '', Catatan: $('#pfCatatan').value };
    App.ui.psikoAtlet = atlet; App.ui.psikoTab = 'hasil';
    optimistic({ col: 'psikologi', rec: Object.assign({}, payload, { ID: cur ? cur.ID : uid(), Skor: JSON.stringify(S), Jawaban: JSON.stringify(J), Sumber: 'PSIKOLOG', NamaPsikolog: App.user.Nama, StatusKunci: 'TERBUKA' }),
      call: 'savePsikologi', args: [payload, cur ? cur.UpdatedAt : ''] }).catch(() => {});
  };
}
function pfMode(m) { $('#pfSkor').hidden = m !== 'skor'; $('#pfItem').hidden = m !== 'item'; $('#pfModeSkor').classList.toggle('active', m === 'skor'); $('#pfModeItem').classList.toggle('active', m === 'item'); }

function psikoSesi() {
  const box = $('#psikoBody');
  const list = App.data.sesiTes.slice().sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
  const ppiKosong = App.data.itemTes.filter(i => i.JenisTes === 'PPI' && /\(lengkapi/.test(i.Pernyataan)).length;
  const restqKosong = App.data.itemTes.filter(i => i.JenisTes === 'RESTQ' && !i.Skala).length;
  box.innerHTML = (ppiKosong ? '<div class="notice notice-red mb-3"><i class="bi bi-exclamation-octagon"></i><div><b>' + ppiKosong + ' teks pernyataan PPI belum dilengkapi.</b> Lengkapi di tab Bank Item sebelum membuka sesi PPI online.</div></div>' : '') +
    (restqKosong ? '<div class="notice notice-amber mb-3"><i class="bi bi-exclamation-triangle"></i><div>' + restqKosong + ' item RESTQ belum dipetakan ke skala — jawaban tetap tersimpan, skor dapat dihitung ulang setelah pemetaan dilengkapi.</div></div>' : '') +
    '<div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2"><p class="small text-muted mb-0">Buka sesi agar atlet dapat mengisi tes secara online. Kunci sesi untuk menghentikan pengisian.</p><button class="btn btn-red" onclick="sesiForm()"><i class="bi bi-plus-lg"></i> Sesi Baru</button></div>' +
    (list.length ? '<div class="table-wrap" style="max-height:none"><table class="table-x responsive"><thead><tr><th>Sesi</th><th>Tes</th><th>Target</th><th>Periode</th><th>Progres</th><th>Status</th><th class="actions"></th></tr></thead><tbody>' +
      list.map(s => { const target = activeAtlet().filter(a => s.TargetCabor === 'SEMUA' || a.Cabor === s.TargetCabor).length, done = App.data.psikologi.filter(p => p.IDSesi === s.ID).length;
        return '<tr class="' + (s._pending ? 'row-pending' : '') + '"><td data-label="Sesi"><b>' + esc(s.Judul) + '</b><div class="small text-muted">oleh ' + esc(s.DibuatOleh) + '</div></td><td data-label="Tes"><span class="badge-x ' + (s.JenisTes === 'PPI' ? 'b-navy' : 'b-info') + ' no-dot">' + esc(s.JenisTes) + '</span></td>' +
          '<td data-label="Target">' + esc(s.TargetCabor === 'SEMUA' ? 'Semua cabor' : s.TargetCabor) + '</td><td data-label="Periode" class="small">' + fmtDate(s.TanggalBuka) + ' – ' + (s.TanggalTutup ? fmtDate(s.TanggalTutup) : '…') + '</td>' +
          '<td data-label="Progres" style="min-width:140px"><div class="small mb-1">' + done + '/' + target + ' atlet</div><div class="mini-bar"><span style="width:' + (target ? done / target * 100 : 0) + '%;background:#15803D"></span></div></td>' +
          '<td data-label="Status">' + (s.Status === 'TERBUKA' ? '<span class="badge-x b-fit">Terbuka</span>' : '<span class="badge-x b-lock no-dot"><i class="bi bi-lock-fill"></i>Terkunci</span>') + '</td>' +
          '<td class="actions"><button class="btn btn-sm ' + (s.Status === 'TERBUKA' ? 'btn-outline-x' : 'btn-navy') + '" onclick="toggleSesi(\'' + s.ID + '\')"><i class="bi ' + (s.Status === 'TERBUKA' ? 'bi-lock' : 'bi-unlock') + '"></i> ' + (s.Status === 'TERBUKA' ? 'Kunci' : 'Buka') + '</button> <button class="btn btn-sm btn-outline-x" onclick="sesiForm(\'' + s.ID + '\')"><i class="bi bi-pencil"></i></button></td></tr>';
      }).join('') + '</tbody></table></div>' : emptyState('bi-unlock', 'Belum ada sesi tes', 'Buat sesi untuk membuka pengisian tes online bagi atlet.'));
}
function sesiForm(id) {
  const s = id ? byId('sesiTes', id) : { JenisTes: 'PPI', TargetCabor: 'SEMUA', Status: 'TERBUKA', TanggalBuka: todayISO() };
  openModal(id ? 'Ubah Sesi Tes' : 'Sesi Tes Baru', '<form id="sesiF" class="row g-3"><div class="col-12"><label class="form-label">Judul Sesi <span class="req">*</span></label><input class="form-control" name="Judul" maxlength="120" value="' + esc(s.Judul || '') + '" placeholder="Mis. Asesmen Triwulan IV 2026"></div>' +
    '<div class="col-6"><label class="form-label">Jenis Tes</label><select class="form-select" name="JenisTes"><option value="PPI" ' + (s.JenisTes === 'PPI' ? 'selected' : '') + '>PPI (42 item)</option><option value="RESTQ" ' + (s.JenisTes === 'RESTQ' ? 'selected' : '') + '>RESTQ-52 Sport</option></select></div>' +
    '<div class="col-6"><label class="form-label">Target Cabor</label><select class="form-select" name="TargetCabor"><option value="SEMUA">Semua cabor</option>' + App.data.cabor.map(c => '<option ' + (s.TargetCabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
    '<div class="col-6"><label class="form-label">Tanggal Buka</label><input type="date" class="form-control" name="TanggalBuka" value="' + esc(s.TanggalBuka) + '"></div>' +
    '<div class="col-6"><label class="form-label">Batas Pengisian</label><input type="date" class="form-control" name="TanggalTutup" value="' + esc(s.TanggalTutup || '') + '"></div>' +
    '<div class="col-12"><label class="form-label">Instruksi untuk Atlet</label><textarea class="form-control" name="Instruksi" rows="2" maxlength="1500">' + esc(s.Instruksi || '') + '</textarea></div>' +
    '<div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" name="Status" id="sesiOpen" ' + (s.Status === 'TERBUKA' ? 'checked' : '') + '><label class="form-check-label" for="sesiOpen">Buka sesi sekarang</label></div></div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnSesi">Simpan</button>');
  $('#btnSesi').onclick = () => {
    const f = $('#sesiF'), d = Object.fromEntries(new FormData(f).entries());
    d.Status = f.Status.checked ? 'TERBUKA' : 'TERKUNCI';
    if ((d.Judul || '').trim().length < 3) return markInvalid(f.Judul, 'Judul wajib diisi.');
    closeModal();
    optimistic({ col: 'sesiTes', rec: Object.assign({}, d, { ID: id || uid(), DibuatOleh: App.user.Nama }), call: 'saveSesiTes', args: [Object.assign({}, d, { ID: id || '' })] }).catch(() => {});
  };
}
function toggleSesi(id) {
  const s = byId('sesiTes', id), st = s.Status === 'TERBUKA' ? 'TERKUNCI' : 'TERBUKA';
  optimistic({ col: 'sesiTes', rec: { ID: id, Status: st }, call: 'saveSesiTes', args: [Object.assign({}, s, { Status: st, _pending: undefined })] }).catch(() => {});
}

function psikoItem() {
  const box = $('#psikoBody');
  const jenis = App.ui.psikoItemJenis || 'PPI';
  const defs = jenis === 'PPI' ? App.data.instrumen.ppi : App.data.instrumen.restq;
  const items = App.data.itemTes.filter(i => i.JenisTes === jenis).sort((a, b) => a.NoItem - b.NoItem);
  const unmapped = items.filter(i => !i.Skala).length;
  box.innerHTML = '<div class="d-flex flex-wrap gap-2 align-items-center mb-3"><div class="seg" style="min-width:280px"><button class="' + (jenis === 'PPI' ? 'active' : '') + '" onclick="App.ui.psikoItemJenis=\'PPI\';renderSection(\'psikologi\')">PPI</button><button class="' + (jenis === 'RESTQ' ? 'active' : '') + '" onclick="App.ui.psikoItemJenis=\'RESTQ\';renderSection(\'psikologi\')">RESTQ-52</button></div>' +
    '<span class="small text-muted">' + items.length + ' item · ' + (unmapped ? '<b class="text-danger">' + unmapped + ' belum dipetakan</b>' : 'semua item terpetakan') + '</span><button class="btn btn-red ms-auto" id="btnSaveItem"><i class="bi bi-save"></i> Simpan Bank Item</button></div>' +
    '<div class="notice notice-info mb-3"><i class="bi bi-info-circle"></i><div>' + (jenis === 'PPI' ? 'Pemetaan komponen & item unfavorable PPI sudah diisi sesuai kunci skoring. Lengkapi <b>teks pernyataan</b> dari lembar tes resmi agar atlet dapat mengisi online.'
      : 'Teks 53 pernyataan sudah diisi dari terjemahan resmi. Lengkapi <b>pemetaan skala</b> sesuai kunci skoring RESTQ-52 Sport yang dipegang psikolog agar skor terhitung otomatis. Item no. 1 adalah pemanasan (tidak dinilai).') + '</div></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th style="width:60px">No</th><th>Pernyataan</th><th style="width:220px">Skala</th><th style="width:100px">Dibalik</th><th style="width:90px">Aktif</th></tr></thead><tbody>' +
    items.map(i => '<tr data-id="' + i.ID + '"><td class="mono"><b>' + i.NoItem + '</b></td><td><input class="form-control form-control-sm" data-k="Pernyataan" value="' + esc(i.Pernyataan) + '" maxlength="400" aria-label="Pernyataan ' + i.NoItem + '"></td>' +
      '<td><select class="form-select form-select-sm" data-k="Skala" aria-label="Skala item ' + i.NoItem + '"><option value="">— belum —</option>' + (jenis === 'RESTQ' ? '<option value="PEMANASAN" ' + (i.Skala === 'PEMANASAN' ? 'selected' : '') + '>Pemanasan</option>' : '') +
      defs.map(d => '<option value="' + d.code + '" ' + (i.Skala === d.code ? 'selected' : '') + '>' + esc(d.label) + '</option>').join('') + '</select></td>' +
      '<td><select class="form-select form-select-sm" data-k="Reverse"><option value="TIDAK">Tidak</option><option value="YA" ' + (i.Reverse === 'YA' ? 'selected' : '') + '>Ya</option></select></td>' +
      '<td><select class="form-select form-select-sm" data-k="Aktif"><option value="YA">Ya</option><option value="TIDAK" ' + (i.Aktif === 'TIDAK' ? 'selected' : '') + '>Tidak</option></select></td></tr>').join('') + '</tbody></table></div>';
  box.addEventListener('input', () => App.ui.dirty = true);
  $('#btnSaveItem').onclick = () => {
    const payload = $$('#psikoBody tr[data-id]').map(tr => { const o = { ID: tr.dataset.id }; $$('[data-k]', tr).forEach(x => o[x.dataset.k] = x.value); return o; });
    const btn = $('#btnSaveItem');
    btnBusy(btn, true, 'Menyimpan…');
    apiT('saveItemTes', payload).then(res => { App.data.itemTes = res.data; App.ui.dirty = false; showToast('Tersimpan', res.message, 'success'); renderSection('psikologi'); })
      .catch(err => showToast('Gagal', err.message, 'danger')).finally(() => btnBusy(btn, false));
  };
}

// ── Atlet mengisi tes online ──
function openTes(id) { App.ui.tesSesi = id; navigateTo('tes', { force: true }); }

function renderTes(el) {
  const list = App.data.sesiTes;
  const s = App.ui.tesSesi ? list.find(x => x.ID === App.ui.tesSesi && !x.SudahDiisi) : null;
  if (!s) {
    el.innerHTML = pageHead('Asesmen Mental', 'Tes Psikologi', 'Tes dibuka oleh Psikolog. Jawablah dengan jujur sesuai kondisi Anda — tidak ada jawaban benar atau salah.') +
      (list.length ? '<div class="row g-3">' + list.map(x => '<div class="col-md-6"><div class="card-x card-pad h-100 d-flex flex-column"><span class="badge-x ' + (x.JenisTes === 'PPI' ? 'b-navy' : 'b-info') + ' no-dot align-self-start">' + esc(x.JenisTes) + '</span>' +
        '<h2 class="card-title-x mt-2">' + esc(x.Judul) + '</h2><p class="small text-muted">' + (x.JenisTes === 'PPI' ? 'Psychological Performance Inventory — 42 pernyataan' : 'RESTQ-52 Sport — kondisi 3 hari terakhir') + (x.TanggalTutup ? ' · batas ' + fmtDate(x.TanggalTutup, true) : '') + '</p>' +
        '<div class="mt-auto">' + (x.SudahDiisi ? '<span class="badge-x b-fit">Sudah diisi</span>' : '<button class="btn btn-red" onclick="openTes(\'' + x.ID + '\')"><i class="bi bi-pencil-square"></i> Mulai Tes</button>') + '</div></div></div>').join('') + '</div>'
        : emptyState('bi-ui-checks', 'Tidak ada tes terbuka', 'Anda akan melihat tes di sini saat Psikolog membuka sesi.'));
    return;
  }
  const items = App.data.itemTes.filter(i => i.JenisTes === s.JenisTes).sort((a, b) => a.NoItem - b.NoItem);
  const key = 'tesDraft_' + App.user.ID + '_' + s.ID;
  const ans = store.get(key, {});
  const labels = ['Tidak Pernah', 'Jarang', 'Kadang-kadang', 'Sering', 'Selalu'];
  el.innerHTML = '<button class="btn btn-link px-0 text-decoration-none" onclick="App.ui.tesSesi=null;renderSection(\'tes\')"><i class="bi bi-arrow-left"></i> Daftar tes</button>' +
    pageHead(s.JenisTes, s.Judul, s.Instruksi || (s.JenisTes === 'RESTQ' ? 'Tentukan seberapa sering pernyataan berikut sesuai dengan keadaan Anda dalam 3 hari terakhir.' : 'Pilih jawaban yang paling sesuai dengan keseharian Anda sebagai atlet.')) +
    '<div class="card-x card-pad q-progress mb-3"><div class="d-flex justify-content-between small mb-1"><b>Progres</b><span id="qCount"></span></div><div class="mini-bar"><span id="qBar" style="background:#C8102E;width:0"></span></div></div>' +
    '<form id="tesForm" class="card-x card-pad">' + (s.JenisTes === 'RESTQ' ? '<p class="label-sm">Pada 3 hari yang lalu…</p>' : '') +
    items.map(i => '<fieldset class="q-item"><legend class="d-flex gap-2 fs-6 mb-0"><span class="q-no">' + i.NoItem + '</span><span>' + esc(i.Pernyataan) + '</span></legend><div class="q-scale">' +
      labels.map((l, k) => '<label><input type="radio" name="q' + i.NoItem + '" value="' + (k + 1) + '" ' + (Number(ans[i.NoItem]) === k + 1 ? 'checked' : '') + '><span><b>' + (k + 1) + '</b>' + l + '</span></label>').join('') + '</div></fieldset>').join('') +
    '<div class="d-flex justify-content-end pt-3"><button type="submit" class="btn btn-red btn-lg" id="btnTes"><i class="bi bi-send"></i> Kirim Jawaban</button></div></form>';
  const prog = () => { const n = Object.keys(ans).length; $('#qCount').textContent = n + ' / ' + items.length + ' terjawab'; $('#qBar').style.width = (n / items.length * 100) + '%'; };
  prog();
  $('#tesForm').addEventListener('change', e => { if (e.target.name && e.target.name[0] === 'q') { ans[e.target.name.substring(1)] = Number(e.target.value); store.set(key, ans); prog(); App.ui.dirty = true; } });
  $('#tesForm').onsubmit = ev => {
    ev.preventDefault();
    const miss = items.filter(i => !ans[i.NoItem]);
    if (miss.length) { showToast('Belum lengkap', miss.length + ' pernyataan belum dijawab (mulai no. ' + miss[0].NoItem + ').', 'warning'); const q = $('input[name="q' + miss[0].NoItem + '"]'); q.closest('.q-item').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const btn = $('#btnTes');
    btnBusy(btn, true, 'Mengirim…');
    apiT('submitTes', s.ID, ans).then(res => {
      App.ui.dirty = false; store.del(key); s.SudahDiisi = true; App.ui.tesSesi = null;
      showToast('Terkirim', res.message, 'success'); rerender();
    }).catch(err => { showToast('Gagal mengirim', err.message + ' Jawaban Anda tetap tersimpan di perangkat.', 'danger'); btnBusy(btn, false); });
  };
}

// ════════════════════════════════════════════════════════════
// BAGIAN 12: INVENTARIS
// ════════════════════════════════════════════════════════════

function renderInventaris(el) {
  const canEdit = !!((App.data.v2 || {}).v24 || {}).invTulis || is('MASSEUR', 'SUPERADMIN'), canHapus = App.access.inv === 'rw';
  const f = App.ui.filters.inv || (App.ui.filters.inv = { q: '', lokasi: '', alert: false });
  const tab = App.ui.invTab;
  const alerts = invAlerts();
  const lokasi = Array.from(new Set(App.data.inventaris.map(i => i.Lokasi).filter(Boolean))).sort();
  el.innerHTML = pageHead('Logistik Medis', 'Inventaris Alat, Obat & Perlengkapan', 'Pantau stok, tanggal kadaluarsa, dan riwayat barang masuk/keluar.',
    (canEdit ? '<button class="btn btn-red" onclick="invForm()"><i class="bi bi-plus-lg"></i> Tambah Barang</button>' : '') + '<button class="btn btn-outline-x" onclick="exportInvCSV()"><i class="bi bi-download"></i> Ekspor</button>') +
    (alerts.length ? '<div class="notice notice-amber mb-3"><i class="bi bi-exclamation-triangle-fill"></i><div><b>' + alerts.length + ' barang perlu perhatian</b> — ' + alerts.slice(0, 4).map(i => esc(i.Nama)).join(', ') + (alerts.length > 4 ? ', …' : '') +
      ' <a href="javascript:void(0)" onclick="App.ui.filters.inv.alert=true;renderSection(\'inventaris\')">Tampilkan</a></div></div>' : '') +
    '<div class="card-x"><div class="tabs-x px-3">' + ['Semua', 'Alat', 'Obat', 'Perlengkapan', 'Riwayat Mutasi'].map(t => '<button class="' + (tab === t ? 'active' : '') + '" onclick="App.ui.invTab=\'' + t + '\';renderSection(\'inventaris\')">' + t + '</button>').join('') + '</div>' +
    (tab === 'Riwayat Mutasi' ? '<div id="invBody"></div>' :
      '<div class="filter-bar"><div class="search"><i class="bi bi-search"></i><input class="form-control" id="invQ" placeholder="Cari nama barang…" value="' + esc(f.q) + '"></div>' +
      '<select class="form-select" id="invLok"><option value="">Semua Lokasi</option>' + lokasi.map(l => '<option ' + (f.lokasi === l ? 'selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
      '<div class="form-check form-switch d-flex align-items-center gap-2"><input class="form-check-input" type="checkbox" id="invAlert" ' + (f.alert ? 'checked' : '') + '><label class="form-check-label small" for="invAlert">Hanya perlu perhatian</label></div></div><div id="invBody"></div>') + '</div>';
  if (tab === 'Riwayat Mutasi') {
    const m = App.data.mutasi.slice().sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
    $('#invBody').innerHTML = m.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Waktu</th><th>Barang</th><th>Jenis</th><th>Jumlah</th><th>Sisa</th><th>Keterangan</th><th>Oleh</th></tr></thead><tbody>' +
      m.map(x => '<tr><td data-label="Waktu" class="small mono">' + fmtDateTime(x.CreatedAt) + '</td><td data-label="Barang"><b>' + esc(x.NamaBarang) + '</b></td><td data-label="Jenis"><span class="badge-x ' + (x.Tipe === 'MASUK' ? 'b-fit' : x.Tipe === 'KELUAR' ? 'b-red' : 'b-info') + ' no-dot">' + esc(x.Tipe) + '</span></td>' +
        '<td data-label="Jumlah" class="mono">' + esc(x.Jumlah) + '</td><td data-label="Sisa" class="mono">' + esc(x.SisaStok) + '</td><td data-label="Keterangan" class="small">' + esc(x.Keterangan) + '</td><td data-label="Oleh" class="small">' + esc(x.Oleh) + '</td></tr>').join('') + '</tbody></table></div>'
      : emptyState('bi-arrow-left-right', 'Belum ada mutasi', 'Riwayat barang masuk & keluar akan tampil di sini.');
    return;
  }
  const draw = () => {
    const q = f.q.toLowerCase(), alertIds = {};
    invAlerts().forEach(i => alertIds[i.ID] = true);
    const rows = App.data.inventaris.filter(i => (tab === 'Semua' || i.Jenis === tab) && (!q || i.Nama.toLowerCase().indexOf(q) > -1) && (!f.lokasi || i.Lokasi === f.lokasi) && (!f.alert || alertIds[i.ID]))
      .sort((a, b) => (alertIds[b.ID] ? 1 : 0) - (alertIds[a.ID] ? 1 : 0) || a.Nama.localeCompare(b.Nama));
    $('#invBody').innerHTML = rows.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Nama Barang</th><th>Jenis</th><th>Stok</th><th>Kadaluarsa</th><th>Lokasi</th><th>Status</th>' + (canEdit ? '<th class="actions">Aksi</th>' : '') + '</tr></thead><tbody>' +
      rows.map(i => { const st = invStatus(i);
        return '<tr class="' + (i._pending ? 'row-pending' : '') + '"><td data-label="Barang"><b>' + esc(i.Nama) + '</b>' + (i.Catatan ? '<div class="small text-muted">' + esc(i.Catatan) + '</div>' : '') + '</td><td data-label="Jenis">' + esc(i.Jenis) + '</td>' +
          '<td data-label="Stok" class="mono"><b>' + esc(i.Jumlah) + '</b> ' + esc(i.Satuan) + '<div class="small text-muted">min. ' + esc(i.StokMinimum || 0) + '</div></td><td data-label="Kadaluarsa" class="small">' + (i.TanggalKadaluarsa ? fmtDate(i.TanggalKadaluarsa) : '-') + '</td>' +
          '<td data-label="Lokasi" class="small">' + esc(i.Lokasi || '-') + '</td><td data-label="Status"><span class="badge-x ' + st[1] + '">' + st[0] + '</span></td>' +
          (canEdit ? '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="mutasiForm(\'' + i.ID + '\')" ' + (i._pending ? 'disabled' : '') + '><i class="bi bi-arrow-left-right"></i> Mutasi</button> <button class="btn btn-sm btn-outline-x" onclick="invForm(\'' + i.ID + '\')" aria-label="Ubah"><i class="bi bi-pencil"></i></button>' + (canHapus ? ' <button class="btn btn-sm btn-danger-soft" onclick="hapusInv(\'' + i.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button>' : '') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div><div class="table-foot"><span>' + rows.length + ' barang</span></div>' : emptyState('bi-box-seam', 'Tidak ada barang', 'Tambahkan barang atau ubah filter.');
  };
  $('#invQ').addEventListener('input', debounce(e => { f.q = e.target.value; draw(); }, 200));
  $('#invLok').onchange = e => { f.lokasi = e.target.value; draw(); };
  $('#invAlert').onchange = e => { f.alert = e.target.checked; draw(); };
  draw();
}

function invForm(id) {
  const i = id ? byId('inventaris', id) : { Jenis: App.ui.invTab !== 'Semua' && App.ui.invTab !== 'Riwayat Mutasi' ? App.ui.invTab : 'Obat', Satuan: 'pcs', StokMinimum: 0 };
  openModal(id ? 'Ubah Barang' : 'Tambah Barang', '<form id="invF" class="row g-3"><div class="col-12"><label class="form-label">Nama Barang <span class="req">*</span></label><input class="form-control" name="Nama" maxlength="120" value="' + esc(i.Nama || '') + '"></div>' +
    '<div class="col-sm-4"><label class="form-label">Jenis</label><select class="form-select" name="Jenis">' + ['Alat', 'Obat', 'Perlengkapan'].map(j => '<option ' + (i.Jenis === j ? 'selected' : '') + '>' + j + '</option>').join('') + '</select></div>' +
    (id ? '' : '<div class="col-6 col-sm-4"><label class="form-label">Jumlah Awal</label><input type="number" class="form-control" name="Jumlah" min="0" step="any" value="0"></div>') +
    '<div class="col-6 col-sm-4"><label class="form-label">Satuan</label><input class="form-control" name="Satuan" maxlength="20" value="' + esc(i.Satuan) + '" list="satuanList"><datalist id="satuanList"><option>pcs<option>botol<option>roll<option>box<option>unit<option>tablet<option>strip<option>tube</datalist></div>' +
    '<div class="col-6 col-sm-4"><label class="form-label">Stok Minimum</label><input type="number" class="form-control" name="StokMinimum" min="0" step="any" value="' + esc(i.StokMinimum) + '"></div>' +
    '<div class="col-6 col-sm-4"><label class="form-label">Kadaluarsa</label><input type="date" class="form-control" name="TanggalKadaluarsa" value="' + esc(i.TanggalKadaluarsa || '') + '"></div>' +
    '<div class="col-sm-4"><label class="form-label">Lokasi</label><input class="form-control" name="Lokasi" maxlength="80" value="' + esc(i.Lokasi || '') + '"></div>' +
    '<div class="col-12"><label class="form-label">Catatan</label><input class="form-control" name="Catatan" maxlength="500" value="' + esc(i.Catatan || '') + '"></div>' +
    (id ? '<div class="col-12"><div class="form-text"><i class="bi bi-info-circle"></i> Jumlah stok diubah melalui tombol <b>Mutasi</b> agar riwayat tercatat.</div></div>' : '') + '</form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnInv">Simpan</button>', 'lg');
  $('#btnInv').onclick = () => {
    const f = $('#invF'), d = Object.fromEntries(new FormData(f).entries());
    if ((d.Nama || '').trim().length < 2) return markInvalid(f.Nama, 'Nama barang wajib diisi.');
    closeModal();
    optimistic({ col: 'inventaris', rec: Object.assign({}, d, { ID: id || uid() }), call: 'saveInventaris', args: [Object.assign({}, d, { ID: id || '' }), i.UpdatedAt || ''],
      map: res => res.data.item, after: res => { if (res.data.mutasi) App.data.mutasi.push(res.data.mutasi); } }).catch(() => {});
  };
}
function mutasiForm(id) {
  const i = byId('inventaris', id);
  openModal('Mutasi Stok — ' + i.Nama, '<p class="small text-muted">Stok saat ini: <b>' + esc(i.Jumlah) + ' ' + esc(i.Satuan) + '</b></p><form id="mutF" class="row g-3">' +
    '<div class="col-12"><div class="seg">' + [['MASUK', 'Barang Masuk'], ['KELUAR', 'Barang Keluar'], ['KOREKSI', 'Stok Opname']].map((t, k) => '<button type="button" data-t="' + t[0] + '" class="' + (k === 1 ? 'active' : '') + '" onclick="$$(\'#mutF .seg button\').forEach(b=>b.classList.toggle(\'active\',b===this))">' + t[1] + '</button>').join('') + '</div></div>' +
    '<div class="col-6"><label class="form-label">Jumlah <span class="req">*</span></label><input type="number" class="form-control" name="Jumlah" min="0" step="any" required></div>' +
    '<div class="col-6"><label class="form-label">Tanggal</label><input type="date" class="form-control" name="Tanggal" value="' + todayISO() + '"></div>' +
    '<div class="col-12"><label class="form-label">Keterangan</label><input class="form-control" name="Keterangan" maxlength="300" placeholder="Mis. dipakai untuk atlet X / pembelian / stok opname"></div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnMut">Simpan Mutasi</button>');
  $('#btnMut').onclick = () => {
    const f = $('#mutF'), tipe = $('#mutF .seg button.active').dataset.t, j = parseFloat(f.Jumlah.value);
    if (!(j >= 0) || (tipe !== 'KOREKSI' && !(j > 0))) return markInvalid(f.Jumlah, 'Jumlah harus lebih dari 0.');
    const cur = parseFloat(i.Jumlah) || 0, baru = tipe === 'MASUK' ? cur + j : tipe === 'KELUAR' ? cur - j : j;
    if (baru < 0) return markInvalid(f.Jumlah, 'Stok tidak cukup (tersisa ' + cur + ').');
    closeModal();
    optimistic({ col: 'inventaris', rec: { ID: id, Jumlah: String(baru) }, call: 'mutasiInventaris', args: [{ IDBarang: id, Tipe: tipe, Jumlah: j, Tanggal: f.Tanggal.value, Keterangan: f.Keterangan.value }],
      map: res => res.data.item, after: res => App.data.mutasi.push(res.data.mutasi) }).catch(() => {});
  };
}
function hapusInv(id) {
  const i = byId('inventaris', id);
  confirmModal('Hapus Barang', 'Hapus <b>' + esc(i.Nama) + '</b> dari inventaris? Riwayat mutasi tetap tersimpan.', 'Hapus', () => {
    removeLocal('inventaris', id); rerender();
    apiT('deleteInventaris', id).then(r => showToast('Dihapus', r.message, 'success')).catch(err => { upsertLocal('inventaris', i); rerender(); showToast('Gagal menghapus', err.message, 'danger'); });
  });
}
function exportInvCSV() {
  const cols = ['Nama', 'Jenis', 'Jumlah', 'Satuan', 'StokMinimum', 'TanggalKadaluarsa', 'Lokasi', 'Catatan'];
  downloadCSV('Inventaris_' + todayISO() + '.csv', cols.concat(['Status']), App.data.inventaris.map(i => cols.map(c => i[c]).concat([invStatus(i)[0]])));
}

// ════════════════════════════════════════════════════════════
// BAGIAN 13: JADWAL PIKET
// ════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════
// BAGIAN 14: LAPORAN & REKAPITULASI (FILTER LOKAL + EKSPOR)
// ════════════════════════════════════════════════════════════

function lapTypes() {
  const t = [];
  if (App.access.terapi) t.push(['terapi', 'Rekap Absensi Terapi']);
  if (App.access.soap) t.push(['medis', is('PELATIH') ? 'Rekap Pemeriksaan (Ringkasan)' : 'Rekap Pemeriksaan Medis']);
  t.push(['kelaikan', 'Status Kelaikan Atlet']);
  if (App.access.psiko) t.push(['psiko', 'Rekap Asesmen Psikologi']);
  return t;
}

function renderLaporan(el) {
  const types = lapTypes();
  const f = App.ui.filters.lap || (App.ui.filters.lap = { jenis: types[0][0], dari: todayISO().substring(0, 8) + '01', sampai: todayISO(), cabor: '', q: '', tindakan: '' });
  if (!types.some(t => t[0] === f.jenis)) f.jenis = types[0][0];
  el.innerHTML = pageHead('Analitik', 'Laporan & Rekapitulasi', 'Saring berdasarkan periode, cabor, nama atlet, dan jenis terapi. Hasil dapat diekspor ke CSV (Google Sheets/Excel) atau dicetak sebagai PDF.',
    '<button class="btn btn-outline-x" onclick="exportLap(\'csv\')"><i class="bi bi-filetype-csv"></i> Ekspor CSV</button><button class="btn btn-outline-x" onclick="exportLap(\'pdf\')"><i class="bi bi-printer"></i> Cetak / PDF</button>' +
    (is('SUPERADMIN') ? '<button class="btn btn-red" onclick="eksporLengkap(this)" title="7 sheet: Atlet, Pemeriksaan, Terapi, Absensi, PPI, RESTQ, Inventaris"><i class="bi bi-file-earmark-spreadsheet"></i> Rekap Lengkap (.xlsx)</button>' : '')) +
    '<div class="card-x mb-3"><div class="filter-bar">' +
    '<select class="form-select" id="lapJenis" aria-label="Jenis laporan" style="flex-basis:240px">' + types.map(t => '<option value="' + t[0] + '" ' + (f.jenis === t[0] ? 'selected' : '') + '>' + t[1] + '</option>').join('') + '</select>' +
    '<input type="date" class="form-control" id="lapDari" value="' + f.dari + '" aria-label="Dari tanggal"><input type="date" class="form-control" id="lapSampai" value="' + f.sampai + '" aria-label="Sampai tanggal">' +
    (is('PELATIH') ? '' : '<select class="form-select" id="lapCabor" aria-label="Cabor"><option value="">Semua Cabor</option>' + App.data.cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>') +
    '<div class="search"><i class="bi bi-search"></i><input class="form-control" id="lapQ" placeholder="Nama atlet…" value="' + esc(f.q) + '"></div>' +
    '<select class="form-select" id="lapTindakan" aria-label="Jenis terapi" ' + (f.jenis !== 'terapi' ? 'hidden' : '') + '><option value="">Semua Tindakan</option>' + JENIS_TINDAKAN.map(j => '<option ' + (f.tindakan === j ? 'selected' : '') + '>' + j + '</option>').join('') + '</select>' +
    '<div class="d-flex gap-1"><button class="btn btn-sm btn-outline-x" onclick="lapPreset(7)">7 hari</button><button class="btn btn-sm btn-outline-x" onclick="lapPreset(30)">30 hari</button><button class="btn btn-sm btn-outline-x" onclick="lapPreset(90)">Triwulan</button></div>' +
    '</div></div><div id="lapBody"></div>';
  const bind = (id, k, ev) => { const x = $('#' + id); if (x) x.addEventListener(ev || 'change', debounce(e => { f[k] = e.target.value; if (k === 'jenis') renderSection('laporan'); else drawLaporan(); }, 150)); };
  bind('lapJenis', 'jenis'); bind('lapDari', 'dari'); bind('lapSampai', 'sampai'); bind('lapCabor', 'cabor'); bind('lapQ', 'q', 'input'); bind('lapTindakan', 'tindakan');
  drawLaporan();
}
function lapPreset(n) { const f = App.ui.filters.lap; const d = new Date(); d.setDate(d.getDate() - n + 1); f.dari = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); f.sampai = todayISO(); renderSection('laporan'); }

/** Bangun data laporan (kolom + baris) dari state lokal sesuai filter. */
function lapData() {
  const f = App.ui.filters.lap, q = f.q.trim().toLowerCase();
  const okA = (id) => { const a = byId('atlet', id); return a && (!f.cabor || a.Cabor === f.cabor) && (!q || a.Nama.toLowerCase().indexOf(q) > -1); };
  const inRange = (d) => (!f.dari || d >= f.dari) && (!f.sampai || d <= f.sampai);
  const A = (id) => byId('atlet', id) || {};
  if (f.jenis === 'terapi') {
    const rows = App.data.terapi.filter(t => inRange(t.Tanggal) && okA(t.IDAtlet) && (!f.tindakan || String(t.JenisTindakan).indexOf(f.tindakan) > -1))
      .sort((a, b) => (b.Tanggal + b.JamMulai).localeCompare(a.Tanggal + a.JamMulai));
    return { title: 'Rekap Absensi Tindakan Terapi', cols: ['Tanggal', 'Jam', 'Atlet', 'Cabor', 'Layanan', 'Tindakan', 'Lokasi Cedera', 'Terapis'],
      rows: rows.map(t => [t.Tanggal, (t.JamMulai || '') + (t.JamSelesai ? '–' + t.JamSelesai : ''), A(t.IDAtlet).Nama, A(t.IDAtlet).Cabor, t.Layanan, t.JenisTindakan, parseJSON(t.BodyMap, []).map(bodyLabel).join(', '), t.NamaTerapis]), raw: rows, dateKey: 'Tanggal' };
  }
  if (f.jenis === 'medis') {
    const rows = App.data.soap.filter(s => inRange(s.Tanggal) && okA(s.IDAtlet)).sort((a, b) => b.Tanggal.localeCompare(a.Tanggal));
    const sum = is('PELATIH');
    return { title: 'Rekap Pemeriksaan Medis', cols: sum ? ['Tanggal', 'Atlet', 'Cabor', 'Jenis', 'Status', 'Restriksi', 'Rekomendasi', 'Dokter'] : ['Tanggal', 'Atlet', 'Cabor', 'Jenis', 'Diagnosis', 'Status', 'Restriksi', 'Dokter'],
      rows: rows.map(s => sum ? [s.Tanggal, A(s.IDAtlet).Nama, A(s.IDAtlet).Cabor, s.JenisPemeriksaan, s.StatusKelaikan, s.CatatanRestriksi, s.Rekomendasi, s.NamaDokter]
        : [s.Tanggal, A(s.IDAtlet).Nama, A(s.IDAtlet).Cabor, s.JenisPemeriksaan, s.Asesmen, s.StatusKelaikan, s.CatatanRestriksi, s.NamaDokter]), raw: rows, dateKey: 'Tanggal' };
  }
  if (f.jenis === 'psiko') {
    const rows = App.data.psikologi.filter(p => inRange(p.TanggalTes) && okA(p.IDAtlet)).sort((a, b) => b.TanggalTes.localeCompare(a.TanggalTes));
    const ppi = App.data.instrumen.ppi;
    return { title: 'Rekap Asesmen Psikologi', cols: ['Tanggal', 'Atlet', 'Cabor', 'Tes'].concat(ppi.map(d => d.code)).concat(['Stres (I+III)', 'Pemulihan (II+IV)', 'Kunci']),
      rows: rows.map(p => { const s = parseJSON(p.Skor, {}); const mean = (dims) => { const v = App.data.instrumen.restq.filter(d => dims.indexOf(d.dim) > -1).map(d => Number(s[d.code])).filter(x => x > 0); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : ''; };
        return [p.TanggalTes, A(p.IDAtlet).Nama, A(p.IDAtlet).Cabor, p.JenisTes].concat(ppi.map(d => p.JenisTes === 'PPI' ? (s[d.code] ?? '') : '')).concat([p.JenisTes === 'RESTQ' ? mean(['I', 'III']) : '', p.JenisTes === 'RESTQ' ? mean(['II', 'IV']) : '', p.StatusKunci]); }), raw: rows, dateKey: 'TanggalTes' };
  }
  const rows = activeAtlet().filter(a => okA(a.ID)).sort((a, b) => a.Cabor.localeCompare(b.Cabor) || a.Nama.localeCompare(b.Nama));
  return { title: 'Status Kelaikan Atlet', cols: ['Atlet', 'Cabor', 'Status', 'Catatan', 'Per Tanggal', 'Pembinaan'], rows: rows.map(a => [a.Nama, a.Cabor, a.StatusKelaikan, a.CatatanKelaikan, a.TglKelaikan, a.StatusPembinaan]), raw: rows, dateKey: null };
}

function drawLaporan() {
  const box = $('#lapBody');
  if (!box) return;
  destroyCharts();
  const L = lapData(), f = App.ui.filters.lap;
  $('#lapTindakan') && ($('#lapTindakan').hidden = f.jenis !== 'terapi');
  const sortIdx = App.ui.lapSort ? App.ui.lapSort[0] : -1, dir = App.ui.lapSort ? App.ui.lapSort[1] : 1;
  const rows = sortIdx > -1 ? L.rows.slice().sort((a, b) => String(a[sortIdx] || '').localeCompare(String(b[sortIdx] || ''), 'id', { numeric: true }) * dir) : L.rows;
  const statusList = f.jenis === 'kelaikan' ? L.raw.map(a => a.StatusKelaikan) : f.jenis === 'medis' ? L.raw.map(s => s.StatusKelaikan) : [];
  box.innerHTML = '<div class="row g-3 mb-3"><div class="col-lg-8"><div class="card-x card-pad h-100"><h3 class="card-title-x mb-2">' + (f.jenis === 'kelaikan' ? 'Kelaikan per Cabor' : 'Tren per Bulan') + '</h3><div class="chart-box sm"><canvas id="chLapBar"></canvas></div></div></div>' +
    '<div class="col-lg-4"><div class="card-x card-pad h-100"><h3 class="card-title-x mb-2">' + (statusList.length ? 'Distribusi Status' : 'Komposisi') + '</h3><div class="chart-box sm"><canvas id="chLapPie"></canvas></div></div></div></div>' +
    '<div class="card-x"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">' + esc(L.title) + '</h2><span class="ms-auto small text-muted"><b>' + rows.length + '</b> baris · ' + (L.dateKey ? fmtDate(f.dari) + ' – ' + fmtDate(f.sampai) : 'kondisi terkini') + '</span></div>' +
    (rows.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr>' + L.cols.map((c, i) => '<th class="sortable" onclick="App.ui.lapSort=[' + i + ',' + (sortIdx === i ? -dir : 1) + '];drawLaporan()">' + esc(c) + (sortIdx === i ? (dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr></thead><tbody>' +
      rows.slice(0, 500).map(r => '<tr>' + r.map((v, i) => '<td data-label="' + esc(L.cols[i]) + '">' + (L.cols[i] === 'Status' ? statusBadge(v) : /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? fmtDate(v) : esc(v || '-')) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (rows.length > 500 ? '<div class="table-foot">Menampilkan 500 baris pertama — ekspor CSV untuk data lengkap.</div>' : '')
      : emptyState('bi-funnel', 'Tidak ada data', 'Tidak ada data pada filter/periode ini.')) + '</div>';
  if (!window.Chart) return;
  const navy = document.documentElement.getAttribute('data-theme') === 'dark' ? '#9DB8E6' : '#0B2545';
  if (f.jenis === 'kelaikan') {
    const cab = Array.from(new Set(L.raw.map(a => a.Cabor)));
    const cnt = (c, s) => L.raw.filter(a => a.Cabor === c && a.StatusKelaikan === s).length;
    App.charts.lb = new Chart($('#chLapBar'), { type: 'bar', data: { labels: cab, datasets: [['Fit', '#15803D'], ['Fit with Restriction', '#D97706'], ['Unfit', '#C8102E']].map(s => ({ label: s[0], data: cab.map(c => cnt(c, s[0])), backgroundColor: s[1], borderRadius: 4 })) },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
  } else {
    const months = {};
    L.raw.forEach(r => { const k = String(r[L.dateKey]).substring(0, 7); months[k] = (months[k] || 0) + 1; });
    const keys = Object.keys(months).sort();
    App.charts.lb = new Chart($('#chLapBar'), { type: 'bar', data: { labels: keys.map(k => BULAN[Number(k.substring(5)) - 1] + ' ' + k.substring(2, 4)), datasets: [{ label: 'Jumlah', data: keys.map(k => months[k]), backgroundColor: navy, borderRadius: 6, maxBarThickness: 40 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } } });
  }
  let pieLabels, pieData, pieColors;
  if (statusList.length) {
    pieLabels = ['Fit', 'Fit with Restriction', 'Unfit']; pieData = pieLabels.map(s => statusList.filter(x => x === s).length); pieColors = ['#15803D', '#D97706', '#C8102E'];
  } else if (f.jenis === 'terapi') {
    const c = {}; L.raw.forEach(t => String(t.JenisTindakan).split(',').map(s => s.trim()).filter(Boolean).forEach(j => c[j] = (c[j] || 0) + 1));
    pieLabels = Object.keys(c); pieData = Object.values(c); pieColors = [navy, '#C8102E', '#D97706', '#0F766E', '#6D28D9', '#475569', '#2563EB', '#DB2777', '#65A30D', '#0891B2', '#9CA3AF'];
  } else {
    pieLabels = ['PPI', 'RESTQ']; pieData = pieLabels.map(j => L.raw.filter(p => p.JenisTes === j).length); pieColors = [navy, '#C8102E'];
  }
  App.charts.lp = new Chart($('#chLapPie'), { type: 'doughnut', data: { labels: pieLabels, datasets: [{ data: pieData, backgroundColor: pieColors, borderWidth: 0 }] },
    options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } } });
}

function exportLap(kind) {
  const L = lapData(), f = App.ui.filters.lap;
  if (!L.rows.length) { showToast('Tidak ada data', 'Tidak ada baris untuk diekspor.', 'warning'); return; }
  const name = L.title.replace(/\s+/g, '_') + '_' + (f.dari || '') + '_' + (f.sampai || '');
  apiFire('logClientEvent', App.token, kind === 'csv' ? 'EKSPOR_CSV' : 'EKSPOR_PDF', 'LAPORAN', '', L.title + ' (' + L.rows.length + ' baris)');
  if (kind === 'csv') return downloadCSV(name + '.csv', L.cols, L.rows);
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(L.title) + '</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111827;font-size:11px}' +
    '.kop{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0B2545;padding-bottom:8px}.kop img{height:56px}.kop h1{font-size:15px;margin:0;color:#0B2545}.bar{height:3px;background:#C8102E;margin:2px 0 12px}' +
    'h2{font-size:14px;margin:0 0 4px;text-transform:uppercase}table{width:100%;border-collapse:collapse}th{background:#0B2545;color:#fff;text-align:left;padding:6px;font-size:10px;text-transform:uppercase}' +
    'td{padding:5px 6px;border-bottom:1px solid #E2E8F0;vertical-align:top}tr:nth-child(even) td{background:#F8FAFC}.meta{color:#6B7280;margin-bottom:10px}@page{size:A4 landscape;margin:12mm}</style></head><body>' +
    '<div class="kop"><img src="' + window.LOGO_SRC + '"><div><h1>LAYANAN MEDIS ' + esc((App.data.config.institusi || 'PPLM DKI JAKARTA').toUpperCase()) + '</h1><div>' + esc(App.data.config.alamat || '') + '</div></div></div><div class="bar"></div>' +
    '<h2>' + esc(L.title) + '</h2><div class="meta">Periode: ' + (L.dateKey ? fmtDate(f.dari, true) + ' – ' + fmtDate(f.sampai, true) : 'kondisi per ' + fmtDate(todayISO(), true)) + (f.cabor ? ' · Cabor: ' + esc(f.cabor) : '') + ' · ' + L.rows.length + ' baris · Dicetak oleh ' + esc(App.user.Nama) + '</div>' +
    '<table><thead><tr>' + L.cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + L.rows.map(r => '<tr>' + r.map(v => '<td>' + esc(v || '-') + '</td>').join('') + '</tr>').join('') + '</tbody></table>' +
    '<p class="meta" style="margin-top:14px">Dokumen rahasia — dihasilkan SI PPLM DKI Jakarta pada ' + fmtDateTime(nowStamp()) + '</p></body></html>';
  showPreview({ title: L.title, html: html, printable: true });
}

function downloadCSV(name, cols, rows) {
  const csv = '﻿' + [cols.map(csvCell).join(',')].concat(rows.map(r => r.map(csvCell).join(','))).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showToast('Ekspor selesai', name + ' (' + rows.length + ' baris) — dapat dibuka di Google Sheets / Excel.', 'success');
}

// ════════════════════════════════════════════════════════════
// BAGIAN 15: REKAM MEDIS ATLET (BACA SAJA) & NOTIFIKASI
// ════════════════════════════════════════════════════════════

function renderRekam(el) {
  const me = App.data.atlet[0];
  el.innerHTML = pageHead('Atlet', 'Rekam Medis Saya', 'Catatan pemeriksaan dokter Anda. Data ini bersifat rahasia dan hanya dapat dilihat oleh Anda, dokter pemeriksa, dan Super Admin.', '<span class="badge-x b-lock no-dot"><i class="bi bi-eye"></i>Hanya baca</span>') +
    (me ? '<div class="card-x card-pad mb-3">' + soapTimeline(App.data.soap) + '</div>' +
      (App.data.berkas.length ? '<div class="card-x"><div class="card-head"><i class="bi bi-folder2-open text-danger"></i><h2 class="card-title-x">Dokumen Medis</h2></div><div class="card-pad">' + berkasList(App.data.berkas) + '</div></div>' : '')
      : emptyState('bi-link-45deg', 'Akun belum terhubung', 'Hubungi Super Admin untuk menghubungkan akun Anda dengan data atlet.'));
}

function notifications() {
  const out = [];
  const since = (d) => d && daysBetween(String(d).substring(0, 10), todayISO()) <= 30;
  if (is('PELATIH')) {
    App.data.soap.filter(s => since(s.CreatedAt)).forEach(s => out.push({ time: s.CreatedAt, icon: 'bi-clipboard2-pulse', title: 'Pemeriksaan: ' + atletName(s.IDAtlet), text: 'Status ' + s.StatusKelaikan + (s.CatatanRestriksi ? ' — ' + s.CatatanRestriksi : ''), id: s.IDAtlet }));
    App.data.terapi.filter(t => since(t.CreatedAt)).forEach(t => out.push({ time: t.CreatedAt, icon: 'bi-activity', title: t.Layanan + ': ' + atletName(t.IDAtlet), text: t.JenisTindakan + ' oleh ' + t.NamaTerapis, id: t.IDAtlet }));
  }
  if (App.access.inv) invAlerts().forEach(i => out.push({ time: i.UpdatedAt || '', icon: 'bi-box-seam', title: 'Inventaris: ' + i.Nama, text: invStatus(i)[0] + ' (stok ' + i.Jumlah + ' ' + i.Satuan + ')', go: 'inventaris' }));
  if (is('SUPERADMIN')) App.data.akun.filter(a => a.Status === 'MENUNGGU').forEach(a => out.push({ time: a.CreatedAt, icon: 'bi-person-plus', title: 'Akun baru: ' + a.Nama, text: 'Mendaftar sebagai ' + (App.data.roles[a.PeranDiminta] || a.PeranDiminta), go: 'akun' }));
  if (is('PSIKOLOG')) App.data.psikologi.filter(p => p.Sumber === 'ATLET' && p.StatusKunci !== 'TERKUNCI').forEach(p => out.push({ time: p.CreatedAt, icon: 'bi-ui-checks', title: 'Tes online masuk: ' + atletName(p.IDAtlet), text: p.JenisTes + ' — belum dikunci', go: 'psikologi' }));
  if (is('ATLET')) App.data.sesiTes.filter(s => !s.SudahDiisi).forEach(s => out.push({ time: s.UpdatedAt || s.CreatedAt, icon: 'bi-ui-checks', title: 'Tes dibuka: ' + s.Judul, text: 'Silakan isi ' + s.JenisTes, go: 'tes' }));
  if (is('DOKTER')) App.data.atlet.filter(a => a.Arsip !== 'YA' && (!STATUS_CLASS[a.StatusKelaikan] || (a.TglKelaikan && daysBetween(a.TglKelaikan, todayISO()) > 90))).slice(0, 15)
    .forEach(a => out.push({ time: a.UpdatedAt || '', icon: 'bi-calendar-x', title: 'Perlu pemeriksaan: ' + a.Nama, text: STATUS_CLASS[a.StatusKelaikan] ? 'Status lebih dari 90 hari' : 'Belum pernah diperiksa', id: a.ID }));
  return out.sort((a, b) => String(b.time).localeCompare(String(a.time)));
}
function renderNotifikasi(el) {
  const list = notifications();
  store.set('notifSeen_' + App.user.ID, nowStamp());
  $('#notifDot').hidden = true;
  el.innerHTML = pageHead('Pusat Informasi', 'Notifikasi', 'Pembaruan 30 hari terakhir yang relevan dengan peran Anda.') +
    '<div class="card-x">' + (list.length ? list.map(n => '<div class="list-card clickable" role="button" tabindex="0" onclick="' + (n.id ? 'openProfil(\'' + n.id + '\')' : 'navigateTo(\'' + n.go + '\')') + '"><span class="ava red"><i class="bi ' + n.icon + '"></i></span><div class="grow"><b>' + esc(n.title) + '</b><div class="small text-muted clamp-2">' + esc(n.text) + '</div></div><span class="small text-muted text-nowrap">' + fmtDate(n.time) + '</span></div>').join('')
      : emptyState('bi-bell-slash', 'Tidak ada notifikasi', 'Semua pembaruan sudah Anda lihat.')) + '</div>';
}

// ════════════════════════════════════════════════════════════
// BAGIAN 16: BERKAS (UNGGAH & PRATINJAU DI MODAL)
// ════════════════════════════════════════════════════════════

function uploadModul() { return is('DOKTER') ? 'MEDIS' : is('FISIOTERAPIS', 'MASSEUR') ? 'TERAPI' : is('PSIKOLOG') ? 'PSIKOLOGI' : is('SUPERADMIN') ? 'MEDIS' : ''; }
function berkasPanel(a) {
  const list = App.data.berkas.filter(b => b.IDAtlet === a.ID);
  const mod = uploadModul();
  const kats = mod === 'PSIKOLOGI' ? ['Asesmen Psikologi', 'Lainnya'] : mod === 'TERAPI' ? ['Foto Cedera', 'Rontgen', 'MRI', 'Surat Rujukan', 'Lainnya'] : ['Rontgen', 'MRI', 'Hasil Laboratorium', 'Surat Rujukan', 'Foto Cedera', 'Lainnya'];
  return (mod ? '<div class="card-x card-pad mb-3" style="border-style:dashed;border-width:2px"><form id="upForm" class="row g-2 align-items-end"><div class="col-md-4"><label class="form-label">Kategori</label><select class="form-select" id="upKat">' + kats.map(k => '<option>' + k + '</option>').join('') + '</select></div>' +
    (is('SUPERADMIN') ? '<div class="col-md-3"><label class="form-label">Modul</label><select class="form-select" id="upMod"><option>MEDIS</option><option>TERAPI</option><option>PSIKOLOGI</option></select></div>' : '') +
    '<div class="col-md"><label class="form-label">Berkas (PDF/JPG/PNG, maks 8 MB)</label><input type="file" class="form-control" id="upFile" accept="application/pdf,image/jpeg,image/png,image/webp"></div>' +
    '<div class="col-md-auto"><button type="button" class="btn btn-navy" id="btnUp" onclick="uploadBerkas(\'' + a.ID + '\')"><i class="bi bi-cloud-upload"></i> Unggah</button></div></form></div>' : '') +
    (list.length ? berkasList(list) : emptyState('bi-folder2-open', 'Belum ada berkas', 'Hasil rontgen, MRI, surat rujukan, dan dokumen lain akan tampil di sini.'));
}
function berkasList(list) {
  return '<div class="row g-2">' + list.slice().sort((x, y) => String(y.CreatedAt).localeCompare(String(x.CreatedAt))).map(b => '<div class="col-md-6 col-xl-4"><div class="card-x p-3 d-flex gap-3 align-items-center hoverable ' + (b._pending ? 'opacity-50' : '') + '">' +
    '<span class="ava ' + (b.MimeType === 'application/pdf' ? 'red' : '') + '"><i class="bi ' + (b.MimeType === 'application/pdf' ? 'bi-file-earmark-pdf' : 'bi-image') + '"></i></span><div class="min-w-0 flex-grow-1"><b class="d-block text-truncate small">' + esc(b.NamaFile) + '</b>' +
    '<span class="small text-muted">' + esc(b.Kategori) + ' · ' + fmtDate(b.CreatedAt) + '</span></div><button class="btn btn-sm btn-outline-x" ' + (b._pending ? 'disabled' : '') + ' onclick="previewBerkas(\'' + b.ID + '\', this)">Lihat</button>' +
    (is('SUPERADMIN') && !b._pending ? '<button class="btn btn-sm btn-danger-soft" onclick="hapusBerkas(\'' + b.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button>' : '') + '</div></div>').join('') + '</div>';
}
function uploadBerkas(atletId) {
  const file = $('#upFile').files[0];
  if (!file) return markInvalid($('#upFile'), 'Pilih berkas terlebih dahulu.');
  if (file.size > 8 * 1024 * 1024) return markInvalid($('#upFile'), 'Ukuran maksimal 8 MB.');
  if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type)) return markInvalid($('#upFile'), 'Format harus PDF atau gambar.');
  const modul = $('#upMod') ? $('#upMod').value : uploadModul();
  const reader = new FileReader();
  reader.onload = () => {
    const rec = { ID: uid(), IDAtlet: atletId, Kategori: $('#upKat').value, Modul: modul, NamaFile: file.name, MimeType: file.type, CreatedAt: nowStamp() };
    optimistic({ col: 'berkas', rec: rec, call: 'uploadBerkas', args: [Object.assign({}, rec, { ID: undefined, base64: String(reader.result).split(',')[1] })] }).catch(() => {});
  };
  reader.onerror = () => showToast('Gagal membaca berkas', 'Coba pilih ulang berkas.', 'danger');
  reader.readAsDataURL(file);
}
function previewBerkas(id, btn) {
  btnBusy(btn, true, '…');
  apiT('getBerkasContent', id).then(res => showPreview({ title: res.data.name, base64: res.data.base64, mime: res.data.mime, name: res.data.name }))
    .catch(err => showToast('Tidak dapat membuka berkas', err.message, 'danger')).finally(() => btnBusy(btn, false));
}
function hapusBerkas(id) {
  const b = byId('berkas', id);
  confirmModal('Hapus Berkas', 'Hapus <b>' + esc(b.NamaFile) + '</b>? Berkas akan dipindahkan ke sampah Drive.', 'Hapus', () => {
    removeLocal('berkas', id); rerender();
    apiT('deleteBerkas', id).then(r => showToast('Dihapus', r.message, 'success')).catch(err => { upsertLocal('berkas', b); rerender(); showToast('Gagal', err.message, 'danger'); });
  });
}

function b64ToBlob(b64, mime) {
  const bin = atob(b64), len = bin.length, arr = new Uint8Array(len);
  for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
/** Pratinjau dalam modal (bukan tab baru) — aman di iframe. */
function showPreview(o) {
  $('#previewTitle').textContent = o.title || 'Pratinjau';
  const body = $('#previewBody'), dl = $('#previewDownload'), pr = $('#previewPrint');
  if (App._previewUrl) { URL.revokeObjectURL(App._previewUrl); App._previewUrl = null; }
  let url = null;
  if (o.base64) { url = URL.createObjectURL(b64ToBlob(o.base64, o.mime)); App._previewUrl = url; }
  if (o.html) {
    body.innerHTML = '<iframe class="preview-frame" id="previewFrame" title="Pratinjau dokumen"></iframe>';
    $('#previewFrame').srcdoc = o.html;
    pr.hidden = false;
    pr.onclick = () => { const fr = $('#previewFrame'); fr.contentWindow.focus(); fr.contentWindow.print(); };
  } else if (o.mime && o.mime.indexOf('image/') === 0) {
    body.innerHTML = '<div class="p-3"><img class="preview-img" src="' + url + '" alt="' + esc(o.name) + '"></div>'; pr.hidden = true;
  } else {
    body.innerHTML = '<iframe class="preview-frame" src="' + url + '" title="Pratinjau PDF"></iframe>'; pr.hidden = true;
  }
  if (url) { dl.hidden = false; dl.href = url; dl.download = o.name || 'dokumen'; dl.innerHTML = '<i class="bi bi-download"></i> Unduh ' + (o.mime === 'application/pdf' ? 'PDF' : ''); }
  else dl.hidden = true;
  bootstrap.Modal.getOrCreateInstance($('#previewModal')).show();
}

// ════════════════════════════════════════════════════════════
// BAGIAN 17: SUPER ADMIN — AKUN, ARSIP & AUDIT, PENGATURAN
// ════════════════════════════════════════════════════════════

function setAkunStatus(id, st) {
  const a = byId('akun', id);
  confirmModal(st === 'AKTIF' ? 'Aktifkan Akun' : st === 'DITOLAK' ? 'Tolak Pendaftaran' : 'Nonaktifkan Akun', 'Ubah status akun <b>' + esc(a.Nama) + '</b> menjadi <b>' + st + '</b>?', 'Ya, ubah', () =>
    optimistic({ col: 'akun', rec: { ID: id, Status: st }, call: 'setAccountStatus', args: [id, st, ''] }).catch(() => {}));
}
function resetPass(id) {
  const a = byId('akun', id);
  confirmModal('Reset Password', 'Buat password sementara untuk <b>' + esc(a.Nama) + '</b>? Password lama tidak berlaku lagi.', 'Reset', () =>
    apiT('resetPasswordUser', id).then(res => openModal('Password Sementara', '<p>Sampaikan password ini <b>langsung</b> kepada ' + esc(a.Nama) + ' dan minta segera diganti di menu Akun Saya:</p><div class="card-x card-pad text-center mono fs-4"><b>' + esc(res.data.password) + '</b></div>', '<button class="btn btn-navy" data-bs-dismiss="modal">Selesai</button>'))
      .catch(err => showToast('Gagal', err.message, 'danger')));
}

function renderArsip(el) {
  const tab = App.ui.arsipTab;
  el.innerHTML = pageHead('Administrasi', 'Arsip, Koreksi Data & Audit Log', 'Profil atlet yang diarsipkan, koreksi data salah input (tercatat nilai lama & baru), dan jejak audit seluruh aktivitas.') +
    '<div class="card-x"><div class="tabs-x px-3">' + [['arsip', 'bi-archive', 'Arsip Atlet'], ['koreksi', 'bi-pencil-square', 'Koreksi Data'], ['log', 'bi-journal-text', 'Log Aktivitas']].map(t => '<button class="' + (tab === t[0] ? 'active' : '') + '" onclick="App.ui.arsipTab=\'' + t[0] + '\';renderSection(\'arsip\')"><i class="bi ' + t[1] + '"></i>' + t[2] + '</button>').join('') + '</div><div class="card-pad" id="arsipBody"></div></div>';
  const box = $('#arsipBody');
  if (tab === 'arsip') {
    const list = App.data.atlet.filter(a => a.Arsip === 'YA');
    box.innerHTML = list.length ? '<div class="table-wrap" style="max-height:none"><table class="table-x responsive"><thead><tr><th>Atlet</th><th>Cabor</th><th>Diarsipkan</th><th>Alasan</th><th class="actions"></th></tr></thead><tbody>' +
      list.map(a => '<tr><td data-label="Atlet">' + whoCell(a) + '</td><td data-label="Cabor">' + esc(a.Cabor) + '</td><td data-label="Diarsipkan">' + fmtDate(a.TglArsip) + '</td><td data-label="Alasan" class="small">' + esc(a.AlasanArsip) + '</td>' +
        '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="openProfil(\'' + a.ID + '\')">Profil</button> <button class="btn btn-sm btn-navy" onclick="arsipAtlet(\'' + a.ID + '\', true)"><i class="bi bi-arrow-counterclockwise"></i> Pulihkan</button></td></tr>').join('') + '</tbody></table></div>'
      : emptyState('bi-archive', 'Arsip kosong', 'Atlet yang diarsipkan (mis. degradasi) akan tampil di sini.');
    return;
  }
  if (tab === 'koreksi') { koreksiUI(box); return; }
  const f = App.ui.filters.log || (App.ui.filters.log = { q: '', modul: '' });
  const modul = Array.from(new Set(App.data.log.map(l => l.Modul))).sort();
  box.innerHTML = '<div class="d-flex flex-wrap gap-2 mb-3"><input class="form-control" style="max-width:300px" id="logQ" placeholder="Cari pengguna / aksi / keterangan…" value="' + esc(f.q) + '"><select class="form-select" style="max-width:220px" id="logM"><option value="">Semua Modul</option>' + modul.map(m => '<option ' + (f.modul === m ? 'selected' : '') + '>' + esc(m) + '</option>').join('') + '</select>' +
    '<button class="btn btn-outline-x ms-auto" onclick="exportLog()"><i class="bi bi-download"></i> Ekspor Log</button></div><div id="logBox"></div>';
  const draw = () => { const q = f.q.toLowerCase(); $('#logBox').innerHTML = logTable(App.data.log.filter(l => (!f.modul || l.Modul === f.modul) && (!q || (l.NamaUser + l.Aksi + l.Keterangan + l.Modul).toLowerCase().indexOf(q) > -1)).slice(0, 300)); };
  $('#logQ').addEventListener('input', debounce(e => { f.q = e.target.value; draw(); }, 200));
  $('#logM').onchange = e => { f.modul = e.target.value; draw(); };
  draw();
}
function logTable(list) {
  if (!list.length) return emptyState('bi-journal', 'Tidak ada log', 'Belum ada aktivitas yang cocok.');
  const short = (v) => { const s = String(v || ''); return s.length > 90 ? s.substring(0, 90) + '…' : s; };
  return '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Modul</th><th>Nilai Lama → Baru</th><th>Keterangan</th></tr></thead><tbody>' +
    list.map(l => '<tr><td data-label="Waktu" class="small mono text-nowrap">' + fmtDateTime(l.Waktu) + '</td><td data-label="Pengguna"><b class="small">' + esc(l.NamaUser) + '</b><div class="small text-muted">' + esc((App.data.roles || {})[l.Peran] || l.Peran) + '</div></td>' +
      '<td data-label="Aksi"><span class="badge-x ' + (l.Aksi === 'KOREKSI' ? 'b-res' : l.Aksi.indexOf('HAPUS') > -1 ? 'b-unfit' : 'b-info') + ' no-dot">' + esc(l.Aksi) + '</span></td><td data-label="Modul" class="small">' + esc(l.Modul) + '</td>' +
      '<td data-label="Perubahan" class="small">' + (l.NilaiLama || l.NilaiBaru ? '<span style="color:var(--unfit-tx);text-decoration:line-through">' + esc(short(l.NilaiLama)) + '</span> → <span style="color:var(--fit-tx)">' + esc(short(l.NilaiBaru)) + '</span>' : '-') + '</td><td data-label="Keterangan" class="small">' + esc(l.Keterangan || '-') + '</td></tr>').join('') + '</tbody></table></div>';
}
function exportLog() { const cols = ['Waktu', 'NamaUser', 'Peran', 'Aksi', 'Modul', 'IDData', 'NilaiLama', 'NilaiBaru', 'Keterangan']; downloadCSV('Log_Aktivitas_' + todayISO() + '.csv', cols, App.data.log.map(l => cols.map(c => l[c]))); }

const KOREKSI = {
  ATLET: { col: 'atlet', label: r => r.Nama + ' — ' + r.Cabor, fields: ['Nama', 'NIK', 'NPM', 'Cabor', 'JenisKelamin', 'TanggalLahir', 'EmailPelatih', 'StatusPembinaan', 'StatusKelaikan', 'CatatanKelaikan', 'TglKelaikan'] },
  MEDIS_SOAP: { col: 'soap', label: r => fmtDate(r.Tanggal) + ' · ' + atletName(r.IDAtlet) + ' · ' + r.NamaDokter, fields: ['Tanggal', 'Jam', 'JenisPemeriksaan', 'Subjektif', 'Objektif', 'Asesmen', 'StatusKelaikan', 'CatatanRestriksi', 'Rekomendasi'] },
  TERAPI: { col: 'terapi', label: r => fmtDate(r.Tanggal) + ' · ' + atletName(r.IDAtlet) + ' · ' + r.NamaTerapis, fields: ['Tanggal', 'JamMulai', 'JamSelesai', 'JenisTindakan', 'Keluhan', 'CatatanPerkembangan', 'SkalaNyeri'] },
  PSIKOLOGI: { col: 'psikologi', label: r => fmtDate(r.TanggalTes) + ' · ' + atletName(r.IDAtlet) + ' · ' + r.JenisTes, fields: ['TanggalTes', 'Interpretasi', 'Catatan', 'Skor'] },
  INVENTARIS: { col: 'inventaris', label: r => r.Nama, fields: ['Nama', 'Jenis', 'Jumlah', 'Satuan', 'StokMinimum', 'TanggalKadaluarsa', 'Lokasi', 'Catatan'] },
  JADWAL: { col: 'jadwal', label: r => (r.Hari || fmtDate(r.Tanggal)) + ' · ' + r.Shift + ' · ' + r.NamaPetugas, fields: ['Hari', 'Shift', 'Lokasi', 'Catatan'] }
};
function koreksiUI(box) {
  const st = App.ui.koreksi || (App.ui.koreksi = { modul: 'MEDIS_SOAP', id: '', field: '' });
  const K = KOREKSI[st.modul];
  const recs = (App.data[K.col] || []).slice().sort((a, b) => String(b.CreatedAt || '').localeCompare(String(a.CreatedAt || ''))).slice(0, 400);
  const rec = st.id ? byId(K.col, st.id) : null;
  box.innerHTML = '<div class="notice notice-amber mb-3"><i class="bi bi-exclamation-triangle"></i><div>Koreksi hanya untuk memperbaiki <b>kesalahan input</b>. Setiap perubahan menyimpan nilai lama, nilai baru, nama Anda, waktu, dan alasan di log aktivitas.</div></div>' +
    '<div class="row g-3"><div class="col-md-4"><label class="form-label">Modul</label><select class="form-select" id="kMod">' + Object.keys(KOREKSI).map(m => '<option ' + (st.modul === m ? 'selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
    '<div class="col-md-8"><label class="form-label">Data</label><select class="form-select" id="kRec"><option value="">— pilih data —</option>' + recs.map(r => '<option value="' + r.ID + '" ' + (st.id === r.ID ? 'selected' : '') + '>' + esc(K.label(r)) + '</option>').join('') + '</select></div>' +
    (rec ? '<div class="col-md-4"><label class="form-label">Kolom</label><select class="form-select" id="kField"><option value="">— pilih kolom —</option>' + K.fields.map(x => '<option ' + (st.field === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
      (st.field ? '<div class="col-md-8"><label class="form-label">Nilai Lama</label><textarea class="form-control" rows="2" disabled>' + esc(rec[st.field]) + '</textarea></div>' +
        '<div class="col-md-6"><label class="form-label">Nilai Baru <span class="req">*</span></label><textarea class="form-control" id="kNew" rows="2">' + esc(rec[st.field]) + '</textarea></div>' +
        '<div class="col-md-6"><label class="form-label">Alasan Koreksi <span class="req">*</span></label><textarea class="form-control" id="kAlasan" rows="2" maxlength="500" placeholder="Mis. salah ketik tanggal pemeriksaan"></textarea></div>' +
        '<div class="col-12 text-end"><button class="btn btn-red" id="btnKoreksi"><i class="bi bi-check2-circle"></i> Simpan Koreksi</button></div>' : '') : '') + '</div>';
  $('#kMod').onchange = e => { App.ui.koreksi = { modul: e.target.value, id: '', field: '' }; renderSection('arsip'); };
  $('#kRec').onchange = e => { st.id = e.target.value; st.field = ''; renderSection('arsip'); };
  if ($('#kField')) $('#kField').onchange = e => { st.field = e.target.value; renderSection('arsip'); };
  if ($('#btnKoreksi')) $('#btnKoreksi').onclick = () => {
    const nv = $('#kNew').value, al = $('#kAlasan').value.trim();
    if (al.length < 5) return markInvalid($('#kAlasan'), 'Alasan minimal 5 karakter.');
    if (nv === rec[st.field]) return markInvalid($('#kNew'), 'Nilai baru sama dengan nilai lama.');
    const patch = { ID: rec.ID }; patch[st.field] = nv;
    optimistic({ col: K.col, rec: patch, call: 'koreksiData', args: [st.modul, rec.ID, st.field, nv, al], map: res => res.data.record,
      after: () => App.data.log.unshift({ Waktu: nowStamp(), NamaUser: App.user.Nama, Peran: 'SUPERADMIN', Aksi: 'KOREKSI', Modul: st.modul, IDData: rec.ID, NilaiLama: st.field + ': ' + rec[st.field], NilaiBaru: st.field + ': ' + nv, Keterangan: al }) }).catch(() => {});
  };
}

function renderPengaturan(el) {
  const c = App.data.config, p = App.data.publik || { layanan: [], tim: [], jam: [], caborAll: [] };
  el.innerHTML = pageHead('Administrasi', 'Pengaturan Sistem', 'Identitas institusi, notifikasi, hak akses rekam medis, konten halaman publik, dan cadangan data.') +
    '<div class="row g-3"><div class="col-xl-7"><form id="setF" class="card-x card-pad"><h2 class="card-title-x mb-3">Identitas & Kontak</h2><div class="row g-3">' +
    [['appName', 'Nama Aplikasi'], ['institusi', 'Nama Institusi'], ['alamat', 'Alamat', 12], ['telepon', 'Telepon'], ['emailKontak', 'Email Kontak'], ['darurat', 'Kontak Darurat'], ['jamAdmin', 'Jam Layanan Administrasi'], ['rujukan', 'Rumah Sakit Rujukan', 12], ['kepalaKlinik', 'Penanggung Jawab Klinik'], ['nipKepala', 'NIP/SIP Penanggung Jawab']]
      .map(x => '<div class="col-md-' + (x[2] || 6) + '"><label class="form-label">' + x[1] + '</label><input class="form-control" name="' + x[0] + '" value="' + esc(c[x[0]] || '') + '" maxlength="500"></div>').join('') +
    '</div><h2 class="card-title-x mt-4 mb-3">Notifikasi & Akses</h2><div class="row g-3"><div class="col-md-6"><label class="form-label">Email otomatis ke pelatih</label><select class="form-select" name="emailNotifAktif"><option value="YA" ' + (c.emailNotifAktif === 'YA' ? 'selected' : '') + '>Aktif</option><option value="TIDAK" ' + (c.emailNotifAktif !== 'YA' ? 'selected' : '') + '>Nonaktif</option></select></div>' +
    '<div class="col-md-6"><label class="form-label">Akses rekam medis antar dokter</label><select class="form-select" name="aksesSoapDokter"><option value="SEMUA_DOKTER" ' + (c.aksesSoapDokter !== 'PENULIS_SAJA' ? 'selected' : '') + '>Semua dokter tim medis</option><option value="PENULIS_SAJA" ' + (c.aksesSoapDokter === 'PENULIS_SAJA' ? 'selected' : '') + '>Hanya dokter pemeriksa</option></select></div>' +
    '<div class="col-md-6"><label class="form-label">Peringatan kadaluarsa (hari)</label><input type="number" class="form-control" name="batasHariKadaluarsa" min="1" max="365" value="' + esc(c.batasHariKadaluarsa || 60) + '"></div></div>' +
    '<div class="text-end mt-3"><button type="submit" class="btn btn-red"><i class="bi bi-save"></i> Simpan Pengaturan</button></div></form></div>' +
    '<div class="col-xl-5 d-flex flex-column gap-3"><div class="card-x card-pad"><h2 class="card-title-x mb-2">Cadangan & Sistem</h2><div id="sysInfo" class="small text-muted mb-3"><div class="skel" style="height:60px"></div></div>' +
    '<button class="btn btn-navy" onclick="doBackup(this)"><i class="bi bi-cloud-arrow-up"></i> Buat Cadangan Sekarang</button></div>' +
    demoCard() + pubEditor('cabor', 'Cabang Olahraga', p.caborAll, ['Nama', 'Aktif']) + '</div>' +
    '<div class="col-12">' + pubEditor('layanan', 'Layanan Medis (Halaman Publik)', p.layanan, ['Judul', 'Deskripsi', 'Ikon', 'Urutan']) + '</div>' +
    '<div class="col-lg-6">' + pubEditor('tim', 'Tim Medis (Halaman Publik)', p.tim, ['Nama', 'Jabatan', 'Deskripsi', 'Kredensial', 'Urutan']) + '</div>' +
    '<div class="col-lg-6">' + pubEditor('jam', 'Jam Operasional', p.jam, ['Hari', 'JamBuka', 'JamTutup', 'Layanan', 'Petugas', 'Status', 'Urutan']) + '</div></div>';
  $('#setF').onsubmit = ev => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target).entries());
    const btn = ev.submitter;
    btnBusy(btn, true, 'Menyimpan…');
    Object.assign(App.data.config, d);
    apiT('saveSettings', d).then(r => showToast('Tersimpan', r.message, 'success')).catch(err => showToast('Gagal', err.message, 'danger')).finally(() => btnBusy(btn, false));
  };
  apiT('getSystemInfo').then(r => { const s = r.data; const box = $('#sysInfo'); if (box) box.innerHTML = '<dl class="kv"><dt>Cadangan terakhir</dt><dd>' + fmtDateTime(s.lastBackup) + '</dd><dt>Sisa kuota email hari ini</dt><dd>' + s.emailQuota + '</dd>' +
    '<dt>Trigger aktif</dt><dd>' + (s.triggers.length ? s.triggers.map(esc).join(', ') : '<span class="text-danger">Belum ada — jalankan installTriggers()</span>') + '</dd></dl>'; })
    .catch(err => { const box = $('#sysInfo'); if (box) box.textContent = err.message; });
}
function pubEditor(jenis, title, rows, cols) {
  return '<div class="card-x"><div class="card-head"><h2 class="card-title-x">' + esc(title) + '</h2><button class="btn btn-sm btn-red ms-auto" onclick="pubForm(\'' + jenis + '\')"><i class="bi bi-plus"></i> Tambah</button></div>' +
    (rows.length ? '<div class="table-wrap" style="max-height:340px"><table class="table-x"><tbody>' + rows.map(r => '<tr><td><b>' + esc(r[cols[0]]) + '</b><div class="small text-muted clamp-2">' + esc(cols.slice(1, 3).map(c => r[c]).filter(Boolean).join(' · ')) + '</div></td>' +
      '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="pubForm(\'' + jenis + '\',\'' + r.ID + '\')" aria-label="Ubah"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-danger-soft" onclick="pubDel(\'' + jenis + '\',\'' + r.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button></td></tr>').join('') + '</tbody></table></div>'
      : '<div class="card-pad small text-muted">Belum ada data.</div>') + '</div>';
}
const PUB_COLS = { cabor: ['Nama', 'Aktif'], layanan: ['Judul', 'Deskripsi', 'Ikon', 'Urutan'], tim: ['Nama', 'Jabatan', 'Deskripsi', 'Kredensial', 'Urutan'], jam: ['Hari', 'JamBuka', 'JamTutup', 'Layanan', 'Petugas', 'Status', 'Urutan'] };
const PUB_KEY = { cabor: 'caborAll', layanan: 'layanan', tim: 'tim', jam: 'jam' };
function pubForm(jenis, id) {
  const list = App.data.publik[PUB_KEY[jenis]];
  const r = id ? list.find(x => x.ID === id) : {};
  openModal((id ? 'Ubah ' : 'Tambah ') + jenis, '<form id="pubF" class="row g-3">' + PUB_COLS[jenis].map(c => '<div class="col-' + (c === 'Deskripsi' || c === 'Layanan' ? 12 : 6) + '"><label class="form-label">' + c + '</label>' +
    (c === 'Aktif' ? '<select class="form-select" name="Aktif"><option ' + (r.Aktif !== 'TIDAK' ? 'selected' : '') + '>YA</option><option ' + (r.Aktif === 'TIDAK' ? 'selected' : '') + '>TIDAK</option></select>'
      : c === 'Deskripsi' ? '<textarea class="form-control" name="' + c + '" rows="3" maxlength="600">' + esc(r[c] || '') + '</textarea>' : '<input class="form-control" name="' + c + '" maxlength="200" value="' + esc(r[c] || '') + '"' + (c === 'Ikon' ? ' placeholder="bi-heart-pulse"' : '') + '>') + '</div>').join('') + '</form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnPub">Simpan</button>');
  $('#btnPub').onclick = () => {
    const d = Object.fromEntries(new FormData($('#pubF')).entries());
    const first = PUB_COLS[jenis][0];
    if (!(d[first] || '').trim()) return markInvalid($('#pubF')[first], first + ' wajib diisi.');
    closeModal();
    const tmp = id || uid();
    const local = Object.assign({}, r, d, { ID: tmp });
    if (id) Object.assign(r, d); else list.push(local);
    rerender();
    apiT('savePublicRow', jenis, Object.assign({}, d, { ID: id || '' })).then(res => {
      const i = list.findIndex(x => x.ID === tmp); if (i > -1) list[i] = res.data;
      if (jenis === 'cabor') App.data.cabor = list.filter(x => x.Aktif !== 'TIDAK').map(x => x.Nama);
      rerender(); showToast('Tersimpan', res.message, 'success');
    }).catch(err => { if (!id) list.splice(list.findIndex(x => x.ID === tmp), 1); showToast('Gagal', err.message, 'danger'); rerender(); });
  };
}
function pubDel(jenis, id) {
  const list = App.data.publik[PUB_KEY[jenis]], i = list.findIndex(x => x.ID === id), r = list[i];
  confirmModal('Hapus Konten', 'Hapus <b>' + esc(r[PUB_COLS[jenis][0]]) + '</b>?', 'Hapus', () => {
    list.splice(i, 1); rerender();
    apiT('deletePublicRow', jenis, id).then(res => showToast('Dihapus', res.message, 'success')).catch(err => { list.splice(i, 0, r); rerender(); showToast('Gagal', err.message, 'danger'); });
  });
}
function doBackup(btn) {
  btnBusy(btn, true, 'Mencadangkan…');
  apiT('backupNow').then(r => { showToast('Cadangan dibuat', r.message, 'success'); renderSection('pengaturan'); }).catch(err => showToast('Gagal', err.message, 'danger')).finally(() => btnBusy(btn, false));
}

// ── Akun saya ──
function renderAkunsaya(el) {
  const u = App.user;
  el.innerHTML = pageHead('Profil', 'Akun Saya', 'Informasi akun dan keamanan.') +
    '<div class="row g-3"><div class="col-lg-5"><div class="card-x card-pad"><div class="d-flex gap-3 align-items-center mb-3"><span class="ava lg">' + esc(initials(u.Nama)) + '</span><div><h2 class="card-title-x">' + esc(u.Nama) + '</h2><span class="badge-x b-navy no-dot">' + esc(u.PeranLabel) + '</span></div></div>' +
    '<dl class="kv"><dt>Email</dt><dd>' + esc(u.Email) + '</dd><dt>Telepon</dt><dd>' + esc(u.Telepon || '-') + '</dd>' + (u.Cabor ? '<dt>Cabor</dt><dd>' + esc(u.Cabor) + '</dd>' : '') + '<dt>Login terakhir</dt><dd>' + fmtDateTime(u.LastLogin) + '</dd></dl>' +
    '<button class="btn btn-danger-soft mt-3" onclick="doLogout()"><i class="bi bi-box-arrow-right"></i> Keluar</button></div></div>' +
    '<div class="col-lg-7"><form id="pwF" class="card-x card-pad" novalidate><h2 class="card-title-x mb-3">Ganti Password</h2><div class="mb-3"><label class="form-label" for="pwOld">Password Lama</label><input type="password" class="form-control" id="pwOld" autocomplete="current-password"></div>' +
    '<div class="mb-3"><label class="form-label" for="pwNew">Password Baru</label><input type="password" class="form-control" id="pwNew" autocomplete="new-password"><div class="form-text">Minimal 8 karakter, kombinasi huruf dan angka.</div></div>' +
    '<div class="mb-3"><label class="form-label" for="pwNew2">Ulangi Password Baru</label><input type="password" class="form-control" id="pwNew2" autocomplete="new-password"></div><button class="btn btn-red" type="submit"><i class="bi bi-key"></i> Simpan Password</button></form></div></div>';
  $('#pwF').onsubmit = ev => {
    ev.preventDefault();
    const o = $('#pwOld').value, n = $('#pwNew').value;
    if (!o) return markInvalid($('#pwOld'), 'Isi password lama.');
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(n)) return markInvalid($('#pwNew'), 'Minimal 8 karakter, huruf dan angka.');
    if (n !== $('#pwNew2').value) return markInvalid($('#pwNew2'), 'Password tidak sama.');
    const btn = ev.submitter;
    btnBusy(btn, true, 'Menyimpan…');
    apiT('changePassword', o, n).then(r => { ev.target.reset(); showToast('Berhasil', r.message, 'success'); }).catch(err => showToast('Gagal', err.message, 'danger')).finally(() => btnBusy(btn, false));
  };
}

// ════════════════════════════════════════════════════════════
// BAGIAN 18: MODAL UMUM
// ════════════════════════════════════════════════════════════

function openModal(title, body, footer, size) {
  $('#appModalTitle').textContent = title;
  $('#appModalBody').innerHTML = body;
  $('#appModalFooter').innerHTML = footer || '<button class="btn btn-navy" data-bs-dismiss="modal">Tutup</button>';
  $('#appModalDialog').className = 'modal-dialog modal-dialog-centered modal-dialog-scrollable' + (size ? ' modal-' + size : '');
  const m = bootstrap.Modal.getOrCreateInstance($('#appModal'));
  m.show();
  setTimeout(() => { if (document.activeElement && document.activeElement.closest('#appModalBody')) return; const f = $('#appModalBody input:not([disabled]), #appModalBody select, #appModalBody textarea'); if (f) f.focus(); }, 250);
}
function closeModal() { const m = bootstrap.Modal.getInstance($('#appModal')); if (m) m.hide(); }
function confirmModal(title, html, okLabel, onOk) {
  openModal(title, '<p class="mb-0">' + html + '</p>', '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnConfirmOk">' + esc(okLabel) + '</button>');
  $('#btnConfirmOk').onclick = () => { closeModal(); onOk(); };
}

// ════════════════════════════════════════════════════════════
// BAGIAN 19: KELOLA AKUN (SUPER ADMIN) — BUAT, UBAH, DETAIL & AKTIVITAS
// ════════════════════════════════════════════════════════════

const STATUS_AKUN = { AKTIF: 'b-fit', MENUNGGU: 'b-pend', DITOLAK: 'b-unfit', NONAKTIF: 'b-lock' };

function renderAkun(el) {
  const tab = App.ui.akunTab;
  const pend = App.data.akun.filter(a => a.Status === 'MENUNGGU');
  const f = App.ui.filters.akun || (App.ui.filters.akun = { q: '', peran: '', status: '' });
  el.innerHTML = pageHead('Administrasi', 'Akun & Manajemen Peran', 'Buat akun tim, setujui pendaftaran, ubah peran, reset password, dan pantau seluruh aktivitas setiap akun.',
    '<button class="btn btn-red" onclick="akunForm()"><i class="bi bi-person-plus"></i> Buat Akun</button>') +
    '<div class="row g-3 mb-3">' + ['DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG', 'PELATIH', 'ATLET'].map(r => {
      const n = App.data.akun.filter(a => a.Peran === r && a.Status === 'AKTIF').length;
      return '<div class="col-4 col-md-2"><div class="card-x kpi py-3" style="--k:' + (r === 'ATLET' ? '#C8102E' : '#0B2545') + '"><div class="label-sm">' + esc(App.data.roles[r]) + '</div><div class="stat-value" style="font-size:30px">' + n + '</div></div></div>';
    }).join('') + '</div>' +
    '<div class="card-x"><div class="tabs-x px-3">' + [['menunggu', 'Menunggu Persetujuan', pend.length], ['semua', 'Semua Akun', 0], ['matriks', 'Matriks Hak Akses', 0]].map(t => '<button class="' + (tab === t[0] ? 'active' : '') + '" onclick="App.ui.akunTab=\'' + t[0] + '\';renderSection(\'akun\')">' + t[1] + (t[2] ? ' <span class="badge-x b-red no-dot">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>' +
    (tab === 'semua' ? '<div class="filter-bar"><div class="search"><i class="bi bi-search"></i><input class="form-control" id="akQ" placeholder="Cari nama / email / cabor…" value="' + esc(f.q) + '"></div>' +
      '<select class="form-select" id="akPeran"><option value="">Semua Peran</option>' + Object.keys(App.data.roles).map(r => '<option value="' + r + '" ' + (f.peran === r ? 'selected' : '') + '>' + esc(App.data.roles[r]) + '</option>').join('') + '</select>' +
      '<select class="form-select" id="akStatus"><option value="">Semua Status</option>' + Object.keys(STATUS_AKUN).map(s => '<option ' + (f.status === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></div>' : '') +
    '<div id="akunBody"></div></div>';
  if (tab === 'semua') {
    $('#akQ').addEventListener('input', debounce(e => { f.q = e.target.value; drawAkunTable(); }, 200));
    $('#akPeran').onchange = e => { f.peran = e.target.value; drawAkunTable(); };
    $('#akStatus').onchange = e => { f.status = e.target.value; drawAkunTable(); };
  }
  if (tab === 'matriks') return drawMatriks();
  drawAkunTable();
}

function drawMatriks() {
  const rows = [['Rekam medis SOAP', 'soap'], ['Absensi & body map terapi', 'terapi'], ['Asesmen PPI & RESTQ', 'psiko'], ['Status kelaikan', 'status'], ['Data atlet', 'atlet'], ['Inventaris', 'inv'], ['Jadwal piket', 'jadwal'], ['Akun, absensi, info pelatih, ekspor', 'akun']];
  const M = { SUPERADMIN: { soap: 'r', terapi: 'r', psiko: 'r', status: 'rw', atlet: 'rw', inv: 'rw', jadwal: 'rw', akun: 'rw' }, DOKTER: { soap: 'rw', terapi: 'r', status: 'rw', atlet: 'r', inv: 'r', jadwal: 'r' },
    FISIOTERAPIS: { terapi: 'rw', status: 'r', atlet: 'r', inv: 'r', jadwal: 'r' }, MASSEUR: { terapi: 'rw', status: 'r', atlet: 'r', inv: 'rw', jadwal: 'r' }, PSIKOLOG: { psiko: 'rw', status: 'r', atlet: 'r', jadwal: 'r' },
    PELATIH: { soap: 'sum', terapi: 'sum', status: 'r', atlet: 'cabor' }, ATLET: { soap: 'own', status: 'own', atlet: 'own' } };
  const lbl = { rw: ['Kelola', 'b-fit'], r: ['Lihat', 'b-info'], sum: ['Ringkasan', 'b-res'], own: ['Milik sendiri', 'b-pend'], cabor: ['Cabor sendiri', 'b-pend'] };
  $('#akunBody').innerHTML = '<div class="table-wrap"><table class="table-x"><thead><tr><th>Data</th>' + Object.keys(M).map(r => '<th>' + esc(App.data.roles[r]) + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr><td><b>' + r[0] + '</b></td>' + Object.keys(M).map(k => { const v = M[k][r[1]]; return '<td>' + (v ? '<span class="badge-x ' + lbl[v][1] + ' no-dot">' + lbl[v][0] + '</span>' : '<span class="text-muted">—</span>') + '</td>'; }).join('') + '</tr>').join('') +
    '</tbody></table></div><div class="card-pad small text-muted"><i class="bi bi-shield-check"></i> Matriks ini ditegakkan di server pada setiap permintaan data, bukan hanya disembunyikan di tampilan.</div>';
}

function drawAkunTable() {
  const tab = App.ui.akunTab, f = App.ui.filters.akun, q = (f.q || '').toLowerCase();
  const list = (tab === 'menunggu' ? App.data.akun.filter(a => a.Status === 'MENUNGGU') : App.data.akun.filter(a => (!f.peran || a.Peran === f.peran) && (!f.status || a.Status === f.status) &&
    (!q || (a.Nama + ' ' + a.Email + ' ' + (a.Cabor || '')).toLowerCase().indexOf(q) > -1))).slice().sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
  $('#akunBody').innerHTML = list.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Pengguna</th><th>Peran</th><th>Cabor / Pelatih</th><th>Terdaftar</th><th>Status</th><th class="actions">Aksi</th></tr></thead><tbody>' +
    list.map(a => '<tr class="' + (a._pending ? 'row-pending' : '') + '"><td data-label="Pengguna"><div class="who"><span class="ava">' + esc(initials(a.Nama)) + '</span><div class="min-w-0"><b>' + esc(a.Nama) + '</b><small>' + esc(a.Email) + (a.Telepon ? ' · ' + esc(a.Telepon) : '') + '</small></div></div>' +
      (a.CatatanPersetujuan ? '<div class="small text-muted mt-1">' + esc(a.CatatanPersetujuan) + '</div>' : '') + '</td>' +
      '<td data-label="Peran">' + (a.Peran ? '<b>' + esc(App.data.roles[a.Peran]) + '</b>' : '<span class="text-muted">Diminta: ' + esc(App.data.roles[a.PeranDiminta] || a.PeranDiminta) + '</span>') + '</td>' +
      '<td data-label="Cabor" class="small">' + esc(a.Cabor || '-') + (a.EmailPelatih ? '<div class="text-muted"><i class="bi bi-person-badge"></i> ' + esc(a.EmailPelatih) + '</div>' : '') + '</td>' +
      '<td data-label="Terdaftar" class="small">' + fmtDate(a.CreatedAt) + '<div class="text-muted">' + esc(a.DibuatOleh === 'Mandiri' || !a.DibuatOleh ? 'Daftar mandiri' : 'Dibuat ' + a.DibuatOleh) + '</div>' + (a.LastLogin ? '<div class="text-muted">Login ' + fmtDate(a.LastLogin) + '</div>' : '') + '</td>' +
      '<td data-label="Status"><span class="badge-x ' + (STATUS_AKUN[a.Status] || 'b-lock') + '">' + esc(a.Status) + '</span></td>' +
      '<td class="actions">' + (a.Status === 'MENUNGGU' || a.Status === 'DITOLAK' ? '<button class="btn btn-sm btn-red" onclick="approveForm(\'' + a.ID + '\')"><i class="bi bi-check2"></i> Setujui</button> ' : '') +
      (a.Status === 'MENUNGGU' ? '<button class="btn btn-sm btn-danger-soft" onclick="setAkunStatus(\'' + a.ID + '\',\'DITOLAK\')">Tolak</button> ' : '') +
      '<button class="btn btn-sm btn-outline-x" onclick="akunDetail(\'' + a.ID + '\')" ' + (a._pending ? 'disabled' : '') + '><i class="bi bi-person-lines-fill"></i> Detail</button></td></tr>').join('') + '</tbody></table></div>' +
    '<div class="table-foot"><span>' + list.length + ' akun</span></div>'
    : emptyState('bi-person-check', tab === 'menunggu' ? 'Tidak ada pendaftaran baru' : 'Tidak ada akun', tab === 'menunggu' ? 'Pendaftaran akun baru akan muncul di sini.' : 'Ubah filter atau buat akun baru.');
}

function atletOptionsFor(akunId, cabor, selected) {
  const free = App.data.atlet.filter(x => x.Arsip !== 'YA' && (!x.IDAkun || x.IDAkun === akunId));
  return '<option value="BARU" ' + (selected === 'BARU' ? 'selected' : '') + '>➕ Buat data atlet baru dari akun ini</option>' +
    free.sort((x, y) => (x.Cabor === cabor ? 0 : 1) - (y.Cabor === cabor ? 0 : 1) || x.Nama.localeCompare(y.Nama))
      .map(x => '<option value="' + x.ID + '" ' + (selected === x.ID ? 'selected' : '') + '>' + esc(x.Nama) + ' — ' + esc(x.Cabor) + (x.NPM ? ' · ' + esc(x.NPM) : '') + '</option>').join('');
}

/** Field akun bersama (form buat akun / persetujuan / detail). */
function akunFields(a, mode) {
  const peran = a.Peran || a.PeranDiminta || '';
  const guess = mode === 'approve' && !a.IDAtlet ? ((App.data.atlet.find(x => x.Nama.toLowerCase() === String(a.Nama).toLowerCase() && !x.IDAkun) || {}).ID || 'BARU') : (a.IDAtlet || 'BARU');
  return (mode !== 'approve' ? '<div class="col-sm-6"><label class="form-label">Nama Lengkap <span class="req">*</span></label><input class="form-control" name="Nama" maxlength="120" value="' + esc(a.Nama || '') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">Email (untuk login) <span class="req">*</span></label><input type="email" class="form-control" name="Email" maxlength="120" value="' + esc(a.Email || '') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">No. HP</label><input class="form-control" name="Telepon" maxlength="30" value="' + esc(a.Telepon || '') + '"></div>' : '') +
    '<div class="col-sm-6"><label class="form-label">Peran <span class="req">*</span></label><select class="form-select" name="Peran" onchange="akPeranToggle(this.form)">' +
      Object.keys(App.data.roles).filter(r => r !== 'SUPERADMIN' || is('SUPERADMIN')).map(r => '<option value="' + r + '" ' + (peran === r ? 'selected' : '') + '>' + esc(App.data.roles[r]) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-6" data-w="cabor"><label class="form-label">Cabang Olahraga <span class="req">*</span></label><select class="form-select" name="Cabor"><option value="">— pilih —</option>' + App.data.cabor.map(c => '<option ' + (a.Cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
    '<div class="col-12" data-w="atlet"><label class="form-label">Data Atlet <span class="req">*</span></label><select class="form-select" name="IDAtlet" onchange="akPeranToggle(this.form)">' + atletOptionsFor(a.ID, a.Cabor, guess) + '</select>' +
      '<div class="form-text">Pilih atlet yang sudah ada di Direktori, atau buat data atlet baru otomatis.</div></div>' +
    '<div class="col-sm-6" data-w="baru"><label class="form-label">Jenis Kelamin</label><select class="form-select" name="JenisKelamin"><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>' +
    '<div class="col-sm-6" data-w="baru"><label class="form-label">Tanggal Lahir</label><input type="date" class="form-control" name="TanggalLahir" max="' + todayISO() + '"></div>' +
    '<div class="col-12" data-w="atlet"><label class="form-label">Email Pelatih <span class="req">*</span></label><input type="email" class="form-control" name="EmailPelatih" value="' + esc(a.EmailPelatih || '') + '" placeholder="pelatih@email.com">' +
      '<div class="form-text"><i class="bi bi-link-45deg"></i> Pelatih ini menerima ringkasan setiap pelayanan medis atlet.</div></div>';
}
function akPeranToggle(form) {
  const p = form.Peran.value, baru = form.IDAtlet && form.IDAtlet.value === 'BARU';
  $$('[data-w="cabor"]', form).forEach(x => x.hidden = !(p === 'PELATIH' || (p === 'ATLET' && baru)));
  $$('[data-w="atlet"]', form).forEach(x => x.hidden = p !== 'ATLET');
  $$('[data-w="baru"]', form).forEach(x => x.hidden = !(p === 'ATLET' && baru));
}
function validateAkunForm(f, d, mode) {
  if (mode !== 'approve') {
    if ((d.Nama || '').trim().length < 3) return markInvalid(f.Nama, 'Nama minimal 3 karakter.'), false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.Email || '')) return markInvalid(f.Email, 'Format email tidak valid.'), false;
  }
  if (d.Peran === 'PELATIH' && !d.Cabor) return markInvalid(f.Cabor, 'Pelatih wajib memiliki cabor.'), false;
  if (d.Peran === 'ATLET') {
    if (d.IDAtlet === 'BARU' && !d.Cabor) return markInvalid(f.Cabor, 'Pilih cabor atlet.'), false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.EmailPelatih || '')) return markInvalid(f.EmailPelatih, 'Email pelatih wajib diisi.'), false;
  }
  if (d.Password && !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(d.Password)) return markInvalid(f.Password, 'Minimal 8 karakter, huruf dan angka.'), false;
  return true;
}

function akunForm() {
  openModal('Buat Akun Baru', '<form id="akF" class="row g-3" novalidate>' + akunFields({ Peran: 'DOKTER' }, 'create') +
    '<div class="col-sm-6"><label class="form-label">Password Awal</label><input class="form-control" name="Password" autocomplete="new-password" placeholder="Kosongkan = dibuat otomatis"></div>' +
    '<div class="col-sm-6 d-flex align-items-end"><div class="form-check"><input class="form-check-input" type="checkbox" name="KirimEmail" id="akMail" checked><label class="form-check-label" for="akMail">Kirim data login ke email pengguna</label></div></div>' +
    '<div class="col-12"><label class="form-label">Catatan</label><input class="form-control" name="Catatan" maxlength="300" placeholder="Mis. nomor STR/SIP, unit kerja"></div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnAk"><i class="bi bi-person-plus"></i> Buat Akun</button>', 'lg');
  akPeranToggle($('#akF'));
  $('#btnAk').onclick = () => {
    const f = $('#akF'), d = Object.fromEntries(new FormData(f).entries());
    d.KirimEmail = f.KirimEmail.checked;
    if (!validateAkunForm(f, d, 'create')) return;
    const btn = $('#btnAk');
    btnBusy(btn, true, 'Membuat…');
    apiT('createAccount', d).then(res => {
      App.data.akun.push(res.data.user);
      if (res.data.atlet) upsertLocal('atlet', res.data.atlet);
      rerender();
      openModal('Akun Berhasil Dibuat', '<p>Akun <b>' + esc(res.data.user.Nama) + '</b> (' + esc(App.data.roles[res.data.user.Peran]) + ') sudah aktif.' + (res.data.terkirim ? ' Data login juga dikirim ke email pengguna.' : '') + '</p>' +
        '<div class="card-x card-pad"><dl class="kv mb-0"><dt>Email</dt><dd class="mono">' + esc(res.data.user.Email) + '</dd><dt>Password</dt><dd class="mono"><b id="newPass">' + esc(res.data.password) + '</b></dd></dl></div>' +
        '<p class="small text-muted mt-2 mb-0">Minta pengguna mengganti password saat login pertama (menu Akun Saya).</p>',
        '<button class="btn btn-outline-x" onclick="copyText(\'Email: ' + esc(res.data.user.Email) + ' | Password: ' + esc(res.data.password) + '\')"><i class="bi bi-clipboard"></i> Salin</button><button class="btn btn-navy" data-bs-dismiss="modal">Selesai</button>');
    }).catch(err => { showToast('Gagal membuat akun', err.message, 'danger'); btnBusy(btn, false); });
  };
}
function copyText(t) {
  try { navigator.clipboard.writeText(t).then(() => showToast('Disalin', 'Data login disalin ke clipboard.', 'success')); }
  catch (e) { showToast('Tidak dapat menyalin', 'Salin manual dari layar.', 'warning'); }
}

function approveForm(id) {
  const a = byId('akun', id);
  openModal('Setujui Akun — ' + a.Nama, '<div class="small text-muted mb-3">' + esc(a.Email) + ' · mendaftar sebagai <b>' + esc(App.data.roles[a.PeranDiminta] || a.PeranDiminta) + '</b>' +
    (a.Cabor ? ' · ' + esc(a.Cabor) : '') + (a.CatatanPersetujuan ? '<br>Keterangan: ' + esc(a.CatatanPersetujuan) : '') + '</div><form id="apF" class="row g-3" novalidate>' +
    akunFields(a, 'approve') + '<div class="col-12"><label class="form-label">Catatan Persetujuan</label><input class="form-control" name="Catatan" maxlength="300" value="' + esc(a.CatatanPersetujuan || '') + '"></div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnAp"><i class="bi bi-check2-circle"></i> Setujui & Aktifkan</button>', 'lg');
  akPeranToggle($('#apF'));
  $('#btnAp').onclick = () => {
    const f = $('#apF'), d = Object.fromEntries(new FormData(f).entries());
    if (!validateAkunForm(f, d, 'approve')) return;
    const btn = $('#btnAp');
    btnBusy(btn, true, 'Menyimpan…');
    apiT('approveAccount', id, d).then(res => {
      closeModal(); upsertLocal('akun', res.data);
      refreshData(false);
      showToast('Akun disetujui', res.message, 'success'); rerender();
    }).catch(err => { showToast('Gagal', err.message, 'danger'); btnBusy(btn, false); });
  };
}

function akunDetail(id) {
  const a = byId('akun', id);
  const logs = App.data.log.filter(l => l.IDUser === id || l.IDData === id);
  const stat = [];
  if (a.Peran === 'DOKTER') stat.push(['Pemeriksaan SOAP', App.data.soap.filter(s => s.IDDokter === id).length]);
  if (a.Peran === 'FISIOTERAPIS' || a.Peran === 'MASSEUR') stat.push(['Sesi Terapi', App.data.terapi.filter(t => t.IDTerapis === id).length]);
  if (a.Peran === 'PSIKOLOG') stat.push(['Hasil Asesmen', App.data.psikologi.filter(p => p.IDPsikolog === id).length], ['Sesi Tes', App.data.sesiTes.filter(s => s.DibuatOleh === a.Nama).length]);
  if (a.Peran === 'ATLET' && a.IDAtlet) { const v = visitsFor(a.IDAtlet); stat.push(['Total Layanan', v.length], ['Pemeriksaan', v.filter(x => x.kode === 'dokter').length], ['Terapi', v.filter(x => x.kode === 'fisio' || x.kode === 'massage').length]); }
  if (a.Peran === 'PELATIH') stat.push(['Atlet Cabor', App.data.atlet.filter(x => x.Cabor === a.Cabor && x.Arsip !== 'YA').length]);
  stat.push(['Login', logs.filter(l => l.Aksi === 'LOGIN').length], ['Aktivitas', logs.length]);
  const self = id === App.user.ID;
  openModal('Detail Akun', '<div class="row g-4"><div class="col-lg-5"><div class="d-flex gap-3 align-items-center mb-3"><span class="ava lg">' + esc(initials(a.Nama)) + '</span><div><h3 class="card-title-x mb-1">' + esc(a.Nama) + '</h3>' +
    '<span class="badge-x b-navy no-dot">' + esc(App.data.roles[a.Peran] || 'Belum ada peran') + '</span> <span class="badge-x ' + (STATUS_AKUN[a.Status] || 'b-lock') + '">' + esc(a.Status) + '</span></div></div>' +
    '<div class="row g-2 mb-3">' + stat.map(s => '<div class="col-4"><div class="card-x p-2 text-center"><div class="stat-value" style="font-size:24px;margin:0">' + s[1] + '</div><div class="label-sm">' + esc(s[0]) + '</div></div></div>').join('') + '</div>' +
    '<form id="adF" class="row g-2" novalidate>' + akunFields(a, 'edit') + '</form>' +
    '<div class="d-flex flex-wrap gap-2 mt-3"><button class="btn btn-red btn-sm" id="btnAdSave"><i class="bi bi-save"></i> Simpan Perubahan</button>' +
    (!self ? '<button class="btn btn-outline-x btn-sm" onclick="resetPass(\'' + id + '\')"><i class="bi bi-key"></i> Reset Password</button>' : '') +
    (!self && a.Status === 'AKTIF' ? '<button class="btn btn-danger-soft btn-sm" onclick="setAkunStatus(\'' + id + '\',\'NONAKTIF\')"><i class="bi bi-slash-circle"></i> Nonaktifkan</button>' : '') +
    (a.Status === 'NONAKTIF' ? '<button class="btn btn-outline-x btn-sm" onclick="setAkunStatus(\'' + id + '\',\'AKTIF\')"><i class="bi bi-check-circle"></i> Aktifkan</button>' : '') +
    (a.IDAtlet ? '<button class="btn btn-outline-x btn-sm" onclick="closeModal();openProfil(\'' + a.IDAtlet + '\')"><i class="bi bi-person-vcard"></i> Profil Atlet</button>' : '') + '</div></div>' +
    '<div class="col-lg-7"><div class="d-flex justify-content-between align-items-center mb-2"><h3 class="card-title-x">Riwayat Aktivitas Akun</h3><button class="btn btn-sm btn-outline-x" id="btnAdLog"><i class="bi bi-download"></i> CSV</button></div>' +
    (logs.length ? '<div style="max-height:460px;overflow:auto"><ul class="timeline">' + logs.slice(0, 200).map(l => '<li class="' + (/HAPUS|NONAKTIF|TOLAK/.test(l.Aksi) ? 't-red' : /KOREKSI|UBAH/.test(l.Aksi) ? 't-amber' : '') + '"><div class="t-time">' + fmtDateTime(l.Waktu) + ' · ' + esc(l.Modul) + '</div>' +
      '<div class="small"><span class="badge-x b-info no-dot">' + esc(l.Aksi) + '</span> ' + esc(l.IDUser === id ? '' : 'oleh ' + l.NamaUser) + ' ' + esc(logTarget(l)) + (l.Keterangan ? '<div class="text-muted">' + esc(l.Keterangan) + '</div>' : '') + '</div></li>').join('') + '</ul></div>'
      : emptyState('bi-clock-history', 'Belum ada aktivitas', 'Aktivitas akun akan tercatat di sini.')) + '</div></div>', '<button class="btn btn-navy" data-bs-dismiss="modal">Tutup</button>', 'xl');
  akPeranToggle($('#adF'));
  $('#btnAdLog').onclick = () => { const cols = ['Waktu', 'Aksi', 'Modul', 'IDData', 'NilaiLama', 'NilaiBaru', 'Keterangan']; downloadCSV('Aktivitas_' + a.Nama.replace(/\s+/g, '_') + '.csv', cols, logs.map(l => cols.map(c => l[c]))); };
  $('#btnAdSave').onclick = () => {
    const f = $('#adF'), d = Object.fromEntries(new FormData(f).entries());
    if (!validateAkunForm(f, d, 'edit')) return;
    const btn = $('#btnAdSave');
    btnBusy(btn, true, 'Menyimpan…');
    apiT('updateAccount', id, d).then(res => { upsertLocal('akun', res.data); closeModal(); refreshData(false); rerender(); showToast('Tersimpan', res.message, 'success'); })
      .catch(err => { showToast('Gagal', err.message, 'danger'); btnBusy(btn, false); });
  };
}
function logTarget(l) {
  const a = byId('atlet', l.IDData) || byId('atlet', ((byId('soap', l.IDData) || byId('terapi', l.IDData) || byId('psikologi', l.IDData) || {}).IDAtlet));
  return a ? '— ' + a.Nama : '';
}

// ════════════════════════════════════════════════════════════
// BAGIAN 20: ABSENSI & KUNJUNGAN LAYANAN (SUPER ADMIN)
// ════════════════════════════════════════════════════════════

const LAYANAN_ABS = { dokter: ['Pemeriksaan Dokter', '#0B2545', 'b-navy'], fisio: ['Fisioterapi', '#C8102E', 'b-red'], massage: ['Massage', '#0F766E', 'b-fit'], psiko: ['Asesmen Psikologi', '#6D28D9', 'b-info'] };

/** Semua kunjungan layanan (absensi) seorang/semua atlet. */
function allVisits() {
  const v = [];
  App.data.soap.forEach(s => v.push({ id: s.ID, IDAtlet: s.IDAtlet, tgl: s.Tanggal, jam: s.Jam || '', kode: 'dokter', detail: (s.JenisPemeriksaan || '') + (s.Asesmen ? ' — ' + s.Asesmen : '') + ' · ' + (s.StatusKelaikan || ''), petugas: s.NamaDokter }));
  App.data.terapi.forEach(t => v.push({ id: t.ID, IDAtlet: t.IDAtlet, tgl: t.Tanggal, jam: (t.JamMulai || '') + (t.JamSelesai ? '–' + t.JamSelesai : ''), kode: t.Layanan === 'Massage' ? 'massage' : 'fisio',
    detail: t.JenisTindakan + (t.BodyMap && t.BodyMap !== '[]' ? ' · ' + parseJSON(t.BodyMap, []).map(bodyLabel).join(', ') : ''), petugas: t.NamaTerapis }));
  App.data.psikologi.forEach(p => v.push({ id: p.ID, IDAtlet: p.IDAtlet, tgl: p.TanggalTes, jam: '', kode: 'psiko', detail: 'Tes ' + p.JenisTes + (p.Sumber === 'ATLET' ? ' (online)' : ''), petugas: p.NamaPsikolog || 'Online — atlet' }));
  return v.filter(x => x.tgl);
}
function visitsFor(atletId) { return allVisits().filter(v => v.IDAtlet === atletId).sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam)); }

function absPeriode() {
  const f = App.ui.filters.abs;
  const y = Number(f.tahun), lastDay = (yy, mm) => new Date(yy, mm, 0).getDate();
  if (f.mode === 'bulan') { const [yy, mm] = f.bulan.split('-').map(Number); return [f.bulan + '-01', f.bulan + '-' + pad(lastDay(yy, mm)), BULAN_PANJANG[mm - 1] + ' ' + yy]; }
  if (f.mode === 'triwulan') { const q = Number(f.tw), m1 = (q - 1) * 3 + 1, m3 = m1 + 2; return [y + '-' + pad(m1) + '-01', y + '-' + pad(m3) + '-' + pad(lastDay(y, m3)), 'Triwulan ' + ['I', 'II', 'III', 'IV'][q - 1] + ' ' + y]; }
  if (f.mode === 'rentang') {
    const [y1, m1] = f.dariBln.split('-').map(Number), [y2, m2] = f.sampaiBln.split('-').map(Number);
    return [f.dariBln + '-01', f.sampaiBln + '-' + pad(lastDay(y2, m2)), BULAN[m1 - 1] + ' ' + y1 + ' – ' + BULAN[m2 - 1] + ' ' + y2];
  }
  return [y + '-01-01', y + '-12-31', 'Tahun ' + y];
}

function renderAbsensi(el) {
  const now = todayISO();
  const f = App.ui.filters.abs || (App.ui.filters.abs = { mode: 'bulan', bulan: now.substring(0, 7), tahun: now.substring(0, 4), tw: String(Math.floor((Number(now.substring(5, 7)) - 1) / 3) + 1),
    dariBln: now.substring(0, 4) + '-01', sampaiBln: now.substring(0, 7), cabor: '', layanan: '', q: '', sort: 'total' });
  const years = []; for (let y = Number(now.substring(0, 4)); y >= Number(now.substring(0, 4)) - 4; y--) years.push(y);
  el.innerHTML = pageHead('Pemantauan Kehadiran', 'Absensi & Kunjungan Layanan', 'Rekap kehadiran atlet di setiap layanan medis (pemeriksaan dokter, fisioterapi, massage, asesmen psikologi) per atlet, per cabor, per bulan, per triwulan, atau rentang beberapa bulan.',
    '<button class="btn btn-outline-x" onclick="absExport(\'rekap\')"><i class="bi bi-filetype-csv"></i> Rekap CSV</button><button class="btn btn-outline-x" onclick="absExport(\'riwayat\')"><i class="bi bi-list-check"></i> Riwayat CSV</button><button class="btn btn-red" onclick="absPrint()"><i class="bi bi-printer"></i> Cetak / PDF</button>') +
    '<div class="card-x mb-3"><div class="filter-bar align-items-center">' +
    '<div class="seg" style="flex:0 1 420px">' + [['bulan', 'Per Bulan'], ['triwulan', 'Triwulan'], ['rentang', 'Beberapa Bulan'], ['tahun', 'Tahunan']].map(m => '<button class="' + (f.mode === m[0] ? 'active' : '') + '" onclick="App.ui.filters.abs.mode=\'' + m[0] + '\';renderSection(\'absensi\')">' + m[1] + '</button>').join('') + '</div>' +
    (f.mode === 'bulan' ? '<input type="month" class="form-control" id="absBulan" value="' + f.bulan + '" aria-label="Bulan">' : '') +
    (f.mode === 'triwulan' ? '<select class="form-select" id="absTw">' + [1, 2, 3, 4].map(q => '<option value="' + q + '" ' + (String(q) === f.tw ? 'selected' : '') + '>Triwulan ' + ['I (Jan–Mar)', 'II (Apr–Jun)', 'III (Jul–Sep)', 'IV (Okt–Des)'][q - 1] + '</option>').join('') + '</select>' : '') +
    (f.mode === 'triwulan' || f.mode === 'tahun' ? '<select class="form-select" id="absTahun">' + years.map(y => '<option ' + (String(y) === f.tahun ? 'selected' : '') + '>' + y + '</option>').join('') + '</select>' : '') +
    (f.mode === 'rentang' ? '<input type="month" class="form-control" id="absDari" value="' + f.dariBln + '" aria-label="Dari bulan"><span class="small text-muted">s/d</span><input type="month" class="form-control" id="absSampai" value="' + f.sampaiBln + '" aria-label="Sampai bulan">' : '') +
    '<select class="form-select" id="absCabor"><option value="">Semua Cabor</option>' + App.data.cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
    '<select class="form-select" id="absLay"><option value="">Semua Layanan</option>' + Object.keys(LAYANAN_ABS).map(k => '<option value="' + k + '" ' + (f.layanan === k ? 'selected' : '') + '>' + LAYANAN_ABS[k][0] + '</option>').join('') + '</select>' +
    '<div class="search"><i class="bi bi-search"></i><input class="form-control" id="absQ" placeholder="Nama atlet…" value="' + esc(f.q) + '"></div></div></div><div id="absBody"></div>';
  const on = (id, k, ev) => { const x = $('#' + id); if (x) x.addEventListener(ev || 'change', debounce(e => { f[k] = e.target.value; drawAbsensi(); }, 150)); };
  on('absBulan', 'bulan'); on('absTw', 'tw'); on('absTahun', 'tahun'); on('absDari', 'dariBln'); on('absSampai', 'sampaiBln'); on('absCabor', 'cabor'); on('absLay', 'layanan'); on('absQ', 'q', 'input');
  drawAbsensi();
}

function absData() {
  const f = App.ui.filters.abs, [dari, sampai, label] = absPeriode(), q = f.q.trim().toLowerCase();
  const atl = activeAtlet().filter(a => (!f.cabor || a.Cabor === f.cabor) && (!q || a.Nama.toLowerCase().indexOf(q) > -1));
  const ids = {}; atl.forEach(a => ids[a.ID] = a);
  const visits = allVisits().filter(v => ids[v.IDAtlet] && v.tgl >= dari && v.tgl <= sampai && (!f.layanan || v.kode === f.layanan));
  const rows = atl.map(a => {
    const mine = visits.filter(v => v.IDAtlet === a.ID);
    const c = { dokter: 0, fisio: 0, massage: 0, psiko: 0 }; mine.forEach(v => c[v.kode]++);
    const hari = new Set(mine.map(v => v.tgl)).size;
    const last = mine.reduce((m, v) => v.tgl > m ? v.tgl : m, '');
    return { a: a, c: c, total: mine.length, hari: hari, last: last };
  });
  return { dari, sampai, label, atl, visits, rows };
}

function drawAbsensi() {
  destroyCharts();
  const box = $('#absBody'), D = absData(), f = App.ui.filters.abs;
  const hadir = D.rows.filter(r => r.total > 0).length;
  const sortKey = f.sort;
  const rows = D.rows.slice().sort((x, y) => sortKey === 'nama' ? x.a.Nama.localeCompare(y.a.Nama) : sortKey === 'cabor' ? x.a.Cabor.localeCompare(y.a.Cabor) || x.a.Nama.localeCompare(y.a.Nama) : (y[sortKey] - x[sortKey]) || x.a.Nama.localeCompare(y.a.Nama));
  const th = (k, l) => '<th class="sortable" onclick="App.ui.filters.abs.sort=\'' + k + '\';drawAbsensi()">' + l + (sortKey === k ? ' ▼' : '') + '</th>';
  box.innerHTML = '<div class="row g-3 mb-3">' +
    kpi('#0B2545', 'bi-clipboard2-check', 'Total Layanan', D.visits.length, 'kunjungan', esc(D.label)) +
    kpi('#15803D', 'bi-person-check', 'Atlet Hadir', hadir, 'dari ' + D.atl.length, Math.round(hadir / (D.atl.length || 1) * 100) + '% atlet pernah dilayani') +
    kpi('#D97706', 'bi-calendar-check', 'Hari Layanan', new Set(D.visits.map(v => v.tgl)).size, 'hari', 'Rata-rata ' + (D.visits.length / Math.max(1, new Set(D.visits.map(v => v.tgl)).size)).toFixed(1) + ' kunjungan/hari') +
    kpi('#C8102E', 'bi-person-x', 'Belum Pernah Hadir', D.atl.length - hadir, 'atlet', 'Pada periode ini') + '</div>' +
    '<div class="row g-3 mb-3"><div class="col-lg-7"><div class="card-x card-pad h-100"><h3 class="card-title-x mb-2">Kunjungan per Layanan</h3><div class="chart-box sm"><canvas id="chAbsTime"></canvas></div></div></div>' +
    '<div class="col-lg-5"><div class="card-x card-pad h-100"><h3 class="card-title-x mb-2">Kunjungan per Cabor</h3><div class="chart-box sm"><canvas id="chAbsCabor"></canvas></div></div></div></div>' +
    '<div class="card-x"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Rekap Absensi per Atlet</h2><span class="ms-auto small text-muted">' + esc(D.label) + ' · ' + rows.length + ' atlet</span></div>' +
    (rows.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr>' + th('nama', 'Atlet') + th('cabor', 'Cabor') + '<th>Dokter</th><th>Fisio</th><th>Massage</th><th>Psikologi</th>' + th('total', 'Total') + th('hari', 'Hari Hadir') + '<th>Terakhir</th><th class="actions"></th></tr></thead><tbody>' +
      rows.map(r => '<tr class="' + (r.total ? '' : 'opacity-75') + '"><td data-label="Atlet">' + whoCell(r.a, esc(r.a.NPM || (r.a.JenisKelamin === 'P' ? 'Putri' : 'Putra'))) + '</td><td data-label="Cabor">' + esc(r.a.Cabor) + '</td>' +
        ['dokter', 'fisio', 'massage', 'psiko'].map(k => '<td data-label="' + LAYANAN_ABS[k][0] + '" class="mono">' + (r.c[k] || '<span class="text-muted">0</span>') + '</td>').join('') +
        '<td data-label="Total" class="mono"><b style="font-size:16px">' + r.total + '</b></td><td data-label="Hari Hadir" class="mono">' + r.hari + '</td><td data-label="Terakhir" class="small">' + (r.last ? fmtDate(r.last) : '<span class="badge-x b-unfit no-dot">Belum hadir</span>') + '</td>' +
        '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="riwayatAtlet(\'' + r.a.ID + '\')"><i class="bi bi-clock-history"></i> Riwayat</button></td></tr>').join('') + '</tbody></table></div>'
      : emptyState('bi-calendar-x', 'Tidak ada atlet', 'Ubah filter cabor atau nama.')) + '</div>';
  if (!window.Chart) return;
  const navy = document.documentElement.getAttribute('data-theme') === 'dark' ? '#9DB8E6' : '#0B2545';
  const byMonth = D.dari.substring(0, 7) !== D.sampai.substring(0, 7);
  const keys = [];
  if (byMonth) { let [y, m] = D.dari.split('-').map(Number); const end = D.sampai.substring(0, 7); for (let i = 0; i < 24; i++) { const k = y + '-' + pad(m); keys.push(k); if (k >= end) break; m++; if (m > 12) { m = 1; y++; } } }
  else { const [y, m] = D.dari.split('-').map(Number); for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) keys.push(D.dari.substring(0, 8) + pad(d)); }
  const keyOf = (t) => byMonth ? t.substring(0, 7) : t;
  App.charts.absT = new Chart($('#chAbsTime'), { type: 'bar', data: { labels: keys.map(k => byMonth ? BULAN[Number(k.substring(5)) - 1] + ' ' + k.substring(2, 4) : Number(k.substring(8))),
    datasets: Object.keys(LAYANAN_ABS).map(k => ({ label: LAYANAN_ABS[k][0], data: keys.map(x => D.visits.filter(v => v.kode === k && keyOf(v.tgl) === x).length), backgroundColor: k === 'dokter' ? navy : LAYANAN_ABS[k][1], borderRadius: 3, maxBarThickness: 26 })) },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
  const cab = Array.from(new Set(D.atl.map(a => a.Cabor))).sort();
  const cnt = cab.map(c => D.visits.filter(v => (byId('atlet', v.IDAtlet) || {}).Cabor === c).length);
  App.charts.absC = new Chart($('#chAbsCabor'), { type: 'bar', data: { labels: cab, datasets: [{ label: 'Kunjungan', data: cnt, backgroundColor: '#C8102E', borderRadius: 4, maxBarThickness: 18 }] },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } } } });
}

function riwayatHTML(list) {
  return list.length ? '<div class="table-wrap" style="max-height:60vh"><table class="table-x responsive"><thead><tr><th>Tanggal</th><th>Jam</th><th>Layanan</th><th>Rincian</th><th>Petugas</th></tr></thead><tbody>' +
    list.map(v => '<tr><td data-label="Tanggal" class="mono text-nowrap">' + fmtDate(v.tgl) + '<div class="small text-muted">' + HARI[new Date(v.tgl + 'T00:00:00').getDay()] + '</div></td><td data-label="Jam" class="mono small">' + esc(v.jam || '-') + '</td>' +
      '<td data-label="Layanan"><span class="badge-x ' + LAYANAN_ABS[v.kode][2] + ' no-dot">' + LAYANAN_ABS[v.kode][0] + '</span></td><td data-label="Rincian" class="small">' + esc(v.detail) + '</td><td data-label="Petugas" class="small">' + esc(v.petugas || '-') + '</td></tr>').join('') + '</tbody></table></div>'
    : emptyState('bi-calendar-x', 'Belum ada kunjungan', 'Atlet belum pernah menerima layanan pada periode ini.');
}
function riwayatAtlet(id) {
  const a = byId('atlet', id), D = absData();
  const inP = visitsFor(id).filter(v => v.tgl >= D.dari && v.tgl <= D.sampai && (!App.ui.filters.abs.layanan || v.kode === App.ui.filters.abs.layanan));
  const all = visitsFor(id);
  openModal('Riwayat Layanan — ' + a.Nama, '<div class="d-flex flex-wrap gap-2 align-items-center mb-3">' + statusBadge(a.StatusKelaikan) + '<span class="small text-muted">' + esc(a.Cabor) + ' · ' + esc(D.label) + ': <b>' + inP.length + '</b> kunjungan · seluruh waktu: <b>' + all.length + '</b></span>' +
    '<div class="seg ms-auto" style="min-width:240px"><button class="active" id="rwP" onclick="$(\'#rwBox\').innerHTML=riwayatHTML(App._rw[0]);$$(\'#rwP,#rwA\').forEach(b=>b.classList.toggle(\'active\',b.id===\'rwP\'))">Periode ini</button><button id="rwA" onclick="$(\'#rwBox\').innerHTML=riwayatHTML(App._rw[1]);$$(\'#rwP,#rwA\').forEach(b=>b.classList.toggle(\'active\',b.id===\'rwA\'))">Semua</button></div></div>' +
    '<div id="rwBox">' + riwayatHTML(inP) + '</div>',
    '<button class="btn btn-outline-x" onclick="downloadCSV(\'Riwayat_' + a.Nama.replace(/\s+/g, '_') + '.csv\',[\'Tanggal\',\'Jam\',\'Layanan\',\'Rincian\',\'Petugas\'],App._rw[1].map(v=>[v.tgl,v.jam,LAYANAN_ABS[v.kode][0],v.detail,v.petugas]))"><i class="bi bi-download"></i> CSV</button>' +
    '<button class="btn btn-outline-x" onclick="closeModal();openProfil(\'' + id + '\')"><i class="bi bi-person-vcard"></i> Profil</button><button class="btn btn-navy" data-bs-dismiss="modal">Tutup</button>', 'xl');
  App._rw = [inP, all];
}
function absExport(kind) {
  const D = absData();
  const name = 'Absensi_' + (kind === 'rekap' ? 'Rekap_' : 'Riwayat_') + (App.ui.filters.abs.cabor || 'Semua').replace(/\s+/g, '_') + '_' + D.dari + '_' + D.sampai + '.csv';
  apiFire('logClientEvent', App.token, 'EKSPOR_CSV', 'ABSENSI', '', D.label);
  if (kind === 'rekap') return downloadCSV(name, ['Atlet', 'NPM', 'Cabor', 'Pemeriksaan Dokter', 'Fisioterapi', 'Massage', 'Asesmen Psikologi', 'Total', 'Hari Hadir', 'Kunjungan Terakhir'],
    D.rows.map(r => [r.a.Nama, r.a.NPM, r.a.Cabor, r.c.dokter, r.c.fisio, r.c.massage, r.c.psiko, r.total, r.hari, r.last]));
  downloadCSV(name, ['Tanggal', 'Hari', 'Jam', 'Atlet', 'Cabor', 'Layanan', 'Rincian', 'Petugas'],
    D.visits.slice().sort((x, y) => (x.tgl + x.jam).localeCompare(y.tgl + y.jam)).map(v => { const a = byId('atlet', v.IDAtlet); return [v.tgl, HARI[new Date(v.tgl + 'T00:00:00').getDay()], v.jam, a.Nama, a.Cabor, LAYANAN_ABS[v.kode][0], v.detail, v.petugas]; }));
}
function printDoc(title, subtitle, bodyHtml, landscape) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111827;font-size:11px}' +
    '.kop{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0B2545;padding-bottom:8px}.kop img{height:56px}.kop h1{font-size:15px;margin:0;color:#0B2545}.bar{height:3px;background:#C8102E;margin:2px 0 12px}' +
    'h2{font-size:14px;margin:0 0 4px;text-transform:uppercase}table{width:100%;border-collapse:collapse}th{background:#0B2545;color:#fff;text-align:left;padding:6px;font-size:10px;text-transform:uppercase}' +
    'td{padding:5px 6px;border-bottom:1px solid #E2E8F0;vertical-align:top}tr:nth-child(even) td{background:#F8FAFC}.meta{color:#6B7280;margin-bottom:10px}.pb{page-break-before:always}' +
    '@page{size:A4 ' + (landscape ? 'landscape' : 'portrait') + ';margin:12mm}</style></head><body>' +
    '<div class="kop"><img src="' + window.LOGO_SRC + '"><div><h1>LAYANAN MEDIS ' + esc((App.data.config.institusi || 'PPLM DKI JAKARTA').toUpperCase()) + '</h1><div>' + esc(App.data.config.alamat || '') + '</div></div></div><div class="bar"></div>' +
    '<h2>' + esc(title) + '</h2><div class="meta">' + subtitle + ' · Dicetak oleh ' + esc(App.user.Nama) + ' pada ' + fmtDateTime(nowStamp()) + '</div>' + bodyHtml +
    '<p class="meta" style="margin-top:14px">Dokumen rahasia — dihasilkan SI PPLM DKI Jakarta.</p></body></html>';
}
function absPrint() {
  const D = absData();
  apiFire('logClientEvent', App.token, 'EKSPOR_PDF', 'ABSENSI', '', D.label);
  const body = '<table><thead><tr><th>No</th><th>Atlet</th><th>Cabor</th><th>Dokter</th><th>Fisio</th><th>Massage</th><th>Psikologi</th><th>Total</th><th>Hari Hadir</th><th>Terakhir</th></tr></thead><tbody>' +
    D.rows.slice().sort((x, y) => x.a.Cabor.localeCompare(y.a.Cabor) || x.a.Nama.localeCompare(y.a.Nama)).map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r.a.Nama) + '</td><td>' + esc(r.a.Cabor) + '</td><td>' + r.c.dokter + '</td><td>' + r.c.fisio + '</td><td>' + r.c.massage + '</td><td>' + r.c.psiko +
      '</td><td><b>' + r.total + '</b></td><td>' + r.hari + '</td><td>' + (r.last ? fmtDate(r.last) : 'Belum hadir') + '</td></tr>').join('') + '</tbody></table>';
  showPreview({ title: 'Rekap Absensi Layanan', html: printDoc('Rekap Absensi Layanan Medis', 'Periode: ' + esc(D.label) + (App.ui.filters.abs.cabor ? ' · Cabor ' + esc(App.ui.filters.abs.cabor) : ' · Semua cabor') + ' · ' + D.visits.length + ' kunjungan', body, true) });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 21: JADWAL PIKET MINGGUAN (BERDASARKAN HARI)
// ════════════════════════════════════════════════════════════

const HARI_PIKET = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const SHIFT_LIST = ['Pagi', 'Siang', 'Malam', 'On-Call'];

function renderJadwal(el) {
  const canEdit = is('SUPERADMIN');
  const filt = App.ui.filters.jadwal || '';
  const today = HARI[new Date().getDay()];
  const list = App.data.jadwal.filter(j => j.Hari && (!filt || j.Peran === filt));
  const mine = App.data.jadwal.filter(j => j.IDUser === App.user.ID && j.Hari);
  el.innerHTML = pageHead('Penjadwalan Layanan', 'Jadwal Piket Mingguan', canEdit ? 'Jadwal berlaku tetap setiap minggu berdasarkan hari. Klik + untuk menambah petugas, klik nama untuk mengubah atau menghapus.'
      : (mine.length ? 'Jadwal piket Anda: ' + mine.map(j => j.Hari + ' (' + j.Shift + ')').join(', ') + '.' : 'Anda belum memiliki jadwal piket.'),
    '<button class="btn btn-outline-x" onclick="jadwalPrint()"><i class="bi bi-printer"></i> Cetak</button>') +
    '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-center mb-3"><span class="badge-x b-red no-dot"><i class="bi bi-arrow-repeat"></i> Berlaku setiap minggu</span>' +
    '<div class="chips ms-auto">' + [['', 'Semua'], ['DOKTER', 'Dokter'], ['FISIOTERAPIS', 'Fisioterapis'], ['MASSEUR', 'Masseur'], ['PSIKOLOG', 'Psikolog']].map(r => '<label class="chip-check"><input type="radio" name="jf" ' + (filt === r[0] ? 'checked' : '') + ' onchange="App.ui.filters.jadwal=\'' + r[0] + '\';renderSection(\'jadwal\')"><span>' + (r[0] ? '<span class="duty-dot ' + r[0] + '"></span>' : '') + r[1] + '</span></label>').join('') + '</div></div>' +
    '<div class="week-grid">' + HARI_PIKET.map(h => {
      const day = list.filter(j => j.Hari === h);
      return '<div class="week-col ' + (h === today ? 'today' : '') + '"><div class="week-head"><b>' + h + '</b>' + (h === today ? '<span class="badge-x b-red no-dot">Hari ini</span>' : '') + '</div>' +
        SHIFT_LIST.map(s => { const sl = day.filter(j => j.Shift === s); if (!sl.length && !canEdit) return '';
          return '<div class="week-shift"><div class="label-sm d-flex justify-content-between align-items-center">' + s + (canEdit ? '<button class="add" onclick="jadwalForm(null,\'' + h + '\',\'' + s + '\')" aria-label="Tambah petugas ' + h + ' ' + s + '"><i class="bi bi-plus"></i></button>' : '') + '</div>' +
            sl.map(j => '<button class="duty ' + j.Peran + '" ' + (canEdit ? 'onclick="jadwalForm(\'' + j.ID + '\')"' : 'tabindex="-1"') + ' title="' + esc(j.NamaPetugas + (j.Lokasi ? ' · ' + j.Lokasi : '')) + '">' + (j.IDUser === App.user.ID ? '★ ' : '') + esc(j.NamaPetugas) + (j.Lokasi ? '<small class="d-block" style="opacity:.8;font-weight:500">' + esc(j.Lokasi) + '</small>' : '') + '</button>').join('') + '</div>';
        }).join('') + (!day.length && !canEdit ? '<div class="small text-muted p-2">Tidak ada petugas</div>' : '') + '</div>';
    }).join('') + '</div><div class="small text-muted mt-3">★ = jadwal Anda · warna: <span class="duty-dot DOKTER"></span> Dokter <span class="duty-dot FISIOTERAPIS"></span> Fisioterapis <span class="duty-dot MASSEUR"></span> Masseur <span class="duty-dot PSIKOLOG"></span> Psikolog</div></div>';
}
function jadwalForm(id, hari, shift) {
  const j = id ? byId('jadwal', id) : { Hari: hari, Shift: shift || 'Pagi' };
  const staf = App.data.staf.filter(s => s.Peran !== 'SUPERADMIN');
  openModal(id ? 'Ubah Jadwal Piket' : 'Tambah Petugas Piket', '<form id="jdF" class="row g-3"><div class="col-6"><label class="form-label">Hari</label><select class="form-select" name="Hari">' + HARI_PIKET.map(h => '<option ' + (j.Hari === h ? 'selected' : '') + '>' + h + '</option>').join('') + '</select></div>' +
    '<div class="col-6"><label class="form-label">Shift</label><select class="form-select" name="Shift">' + SHIFT_LIST.map(s => '<option ' + (j.Shift === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
    '<div class="col-12"><label class="form-label">Petugas <span class="req">*</span></label><select class="form-select" name="IDUser"><option value="">— pilih —</option>' + ['DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG'].map(r => { const g = staf.filter(s => s.Peran === r); return g.length ? '<optgroup label="' + esc(App.data.roles[r]) + '">' + g.map(s => '<option value="' + s.ID + '" ' + (j.IDUser === s.ID ? 'selected' : '') + '>' + esc(s.Nama) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select>' +
    (staf.length ? '' : '<div class="form-text text-danger">Belum ada akun tenaga medis yang aktif.</div>') + '</div>' +
    '<div class="col-12"><label class="form-label">Lokasi</label><input class="form-control" name="Lokasi" maxlength="80" value="' + esc(j.Lokasi || '') + '" placeholder="Poliklinik Meja 1"></div>' +
    '<div class="col-12"><label class="form-label">Catatan</label><input class="form-control" name="Catatan" maxlength="300" value="' + esc(j.Catatan || '') + '"></div></form>',
    (id ? '<button class="btn btn-danger-soft me-auto" id="btnJdDel"><i class="bi bi-trash"></i> Hapus</button>' : '') + '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnJd">Simpan</button>');
  $('#btnJd').onclick = () => {
    const f = $('#jdF'), d = Object.fromEntries(new FormData(f).entries());
    if (!d.IDUser) return markInvalid(f.IDUser, 'Pilih petugas.');
    const s = staf.find(x => x.ID === d.IDUser);
    if (App.data.jadwal.some(x => x.ID !== id && x.Hari === d.Hari && x.Shift === d.Shift && x.IDUser === d.IDUser)) return markInvalid(f.IDUser, s.Nama + ' sudah terjadwal di hari & shift ini.');
    closeModal();
    optimistic({ col: 'jadwal', rec: Object.assign({}, d, { ID: id || uid(), Peran: s.Peran, NamaPetugas: s.Nama }), call: 'saveJadwal', args: [Object.assign({}, d, { ID: id || '' })] }).catch(() => {});
  };
  if (id) $('#btnJdDel').onclick = () => { closeModal(); const prev = Object.assign({}, j); removeLocal('jadwal', id); rerender();
    apiT('deleteJadwal', id).then(r => showToast('Dihapus', r.message, 'success')).catch(err => { upsertLocal('jadwal', prev); rerender(); showToast('Gagal', err.message, 'danger'); }); };
}
function jadwalPrint() {
  const body = '<table><thead><tr><th>Hari</th>' + SHIFT_LIST.map(s => '<th>' + s + '</th>').join('') + '</tr></thead><tbody>' +
    HARI_PIKET.map(h => '<tr><td><b>' + h + '</b></td>' + SHIFT_LIST.map(s => '<td>' + App.data.jadwal.filter(j => j.Hari === h && j.Shift === s).map(j => esc(j.NamaPetugas) + ' <span style="color:#6B7280">(' + esc((App.data.roles || {})[j.Peran] || j.Peran) + (j.Lokasi ? ', ' + esc(j.Lokasi) : '') + ')</span>').join('<br>') + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  showPreview({ title: 'Jadwal Piket Mingguan', html: printDoc('Jadwal Piket Tenaga Medis (Mingguan)', 'Berlaku setiap minggu', body, true) });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 22: INFORMASI KELOMPOK KE PELATIH (SUPER ADMIN)
// ════════════════════════════════════════════════════════════

const TEMPLATE_INFO = [
  ['Jadwal Pemeriksaan Triwulan', 'Jadwal Pemeriksaan Kesehatan Triwulan', 'Yth. Pelatih,\n\nDiberitahukan bahwa pemeriksaan kesehatan triwulan atlet akan dilaksanakan pada:\nHari/Tanggal : ...\nPukul : 08.00 WIB\nTempat : Poliklinik PPLM DKI Jakarta\n\nMohon atlet hadir tepat waktu dan membawa kartu atlet.\n\nTerima kasih.'],
  ['Rekap Status Kelaikan', 'Rekap Status Kelaikan Latihan Atlet', 'Yth. Pelatih,\n\nBerikut kami sampaikan rekap status kelaikan latihan atlet cabor Anda per hari ini. Mohon menyesuaikan program latihan bagi atlet berstatus Fit with Restriction dan Unfit.\n\nTerima kasih.'],
  ['Pengingat Tes Psikologi', 'Pengingat Pengisian Tes Psikologi', 'Yth. Pelatih,\n\nSesi tes psikologi online sedang dibuka. Mohon mengingatkan atlet untuk login ke SI PPLM dan mengisi tes sebelum batas waktu.\n\nTerima kasih.'],
  ['Informasi Umum', 'Informasi Layanan Medis PPLM', 'Yth. Pelatih,\n\n...\n\nTerima kasih.']
];

function broadcastTargets(cabor) {
  const to = {};
  App.data.akun.filter(a => a.Peran === 'PELATIH' && a.Status === 'AKTIF' && a.Cabor === cabor).forEach(a => to[a.Email] = 'akun');
  activeAtlet().filter(a => a.Cabor === cabor && a.EmailPelatih).forEach(a => { if (!to[a.EmailPelatih]) to[a.EmailPelatih] = 'atlet'; });
  return Object.keys(to);
}

function renderBroadcast(el) {
  const hist = App.data.log.filter(l => l.Aksi === 'BROADCAST');
  el.innerHTML = pageHead('Komunikasi', 'Informasi ke Pelatih per Cabor', 'Kirim informasi kelompok ke pelatih setiap cabor sekaligus — opsional dengan lampiran tabel status kelaikan atlet (tanpa diagnosis).') +
    '<div class="row g-3"><div class="col-xl-7"><form id="bcF" class="card-x card-pad" novalidate>' +
    '<div class="d-flex justify-content-between align-items-center mb-2"><h2 class="card-title-x">1. Pilih Cabor Tujuan</h2><div class="d-flex gap-1"><button type="button" class="btn btn-sm btn-outline-x" onclick="$$(\'#bcF [name=Cabor]\').forEach(c=>c.checked=true);bcCount()">Pilih semua</button><button type="button" class="btn btn-sm btn-outline-x" onclick="$$(\'#bcF [name=Cabor]\').forEach(c=>c.checked=false);bcCount()">Kosongkan</button></div></div>' +
    '<div class="row g-2 mb-3">' + App.data.cabor.map(c => { const n = broadcastTargets(c).length, na = activeAtlet().filter(a => a.Cabor === c).length;
      return '<div class="col-sm-6 col-lg-4"><label class="card-x p-2 d-flex gap-2 align-items-start clickable h-100' + (n ? '' : ' opacity-75') + '"><input type="checkbox" class="form-check-input mt-1" name="Cabor" value="' + esc(c) + '" onchange="bcCount()"><span class="small"><b>' + esc(c) + '</b><br><span class="text-muted">' + na + ' atlet · ' + n + ' email pelatih</span></span></label></div>'; }).join('') + '</div>' +
    '<h2 class="card-title-x mb-2">2. Tulis Informasi</h2><div class="chips mb-2">' + TEMPLATE_INFO.map((t, i) => '<button type="button" class="btn btn-sm btn-outline-x" onclick="bcTemplate(' + i + ')"><i class="bi bi-file-text"></i> ' + esc(t[0]) + '</button>').join('') + '</div>' +
    '<div class="mb-2"><label class="form-label">Subjek <span class="req">*</span></label><input class="form-control" name="Subjek" maxlength="150"></div>' +
    '<div class="mb-2"><label class="form-label">Isi Pesan <span class="req">*</span></label><textarea class="form-control" name="Pesan" rows="8" maxlength="5000"></textarea></div>' +
    '<div class="form-check mb-3"><input class="form-check-input" type="checkbox" name="SertakanStatus" id="bcStatus" checked><label class="form-check-label" for="bcStatus">Lampirkan tabel status kelaikan atlet tiap cabor (status, catatan restriksi, tanggal — tanpa diagnosis)</label></div>' +
    '<div class="d-flex align-items-center gap-2 border-top pt-3 flex-wrap"><span id="bcInfo" class="small text-muted">Belum ada cabor dipilih.</span><button type="submit" class="btn btn-red btn-lg ms-auto" id="btnBc"><i class="bi bi-send"></i> Kirim Informasi</button></div></form></div>' +
    '<div class="col-xl-5"><div class="card-x"><div class="card-head"><i class="bi bi-clock-history text-danger"></i><h2 class="card-title-x">Riwayat Pengiriman</h2></div>' +
    (hist.length ? hist.slice(0, 30).map(l => '<div class="list-card"><span class="ava red"><i class="bi bi-megaphone"></i></span><div class="grow"><b class="small">' + esc(String(l.NilaiBaru).split(' — ')[0]) + '</b><div class="small text-muted">' + esc(l.NilaiLama) + '</div>' +
      '<div class="small text-muted clamp-2">' + esc(l.Keterangan) + '</div></div><span class="small text-muted text-nowrap">' + fmtDateTime(l.Waktu) + '</span></div>').join('') : '<div class="card-pad small text-muted">Belum ada informasi yang dikirim.</div>') + '</div></div></div>';
  $('#bcF').onsubmit = ev => {
    ev.preventDefault();
    const f = ev.target, cab = $$('[name=Cabor]:checked', f).map(c => c.value);
    if (!cab.length) { showToast('Pilih cabor', 'Centang minimal satu cabor tujuan.', 'warning'); return; }
    if (f.Subjek.value.trim().length < 3) return markInvalid(f.Subjek, 'Subjek wajib diisi.');
    if (f.Pesan.value.trim().length < 5) return markInvalid(f.Pesan, 'Isi pesan terlalu pendek.');
    const n = cab.reduce((s, c) => s + broadcastTargets(c).length, 0);
    confirmModal('Kirim Informasi', 'Kirim "<b>' + esc(f.Subjek.value) + '</b>" ke <b>' + n + ' email pelatih</b> di <b>' + cab.length + ' cabor</b>?', 'Kirim', () => {
      const btn = $('#btnBc');
      btnBusy(btn, true, 'Mengirim…');
      apiT('broadcastPelatih', { Cabor: cab, Subjek: f.Subjek.value, Pesan: f.Pesan.value, SertakanStatus: f.SertakanStatus.checked }).then(res => {
        App.data.log.unshift({ Waktu: nowStamp(), Aksi: 'BROADCAST', NilaiLama: cab.join(', '), NilaiBaru: f.Subjek.value, Keterangan: res.data.hasil.map(h => h.cabor + ': ' + h.terkirim + ' (' + h.ket + ')').join('; '), NamaUser: App.user.Nama });
        showToast('Terkirim', res.message, 'success'); renderSection('broadcast');
      }).catch(err => { showToast('Gagal mengirim', err.message, 'danger'); btnBusy(btn, false); });
    });
  };
}
function bcCount() {
  const cab = $$('#bcF [name=Cabor]:checked').map(c => c.value);
  const n = cab.reduce((s, c) => s + broadcastTargets(c).length, 0);
  $('#bcInfo').innerHTML = cab.length ? '<b>' + cab.length + ' cabor</b> dipilih → <b>' + n + ' email pelatih</b>' + (n ? '' : ' <span class="text-danger">(belum ada email pelatih)</span>') : 'Belum ada cabor dipilih.';
}
function bcTemplate(i) { const f = $('#bcF'); f.Subjek.value = TEMPLATE_INFO[i][1]; f.Pesan.value = TEMPLATE_INFO[i][2]; f.Pesan.focus(); }

// ════════════════════════════════════════════════════════════
// BAGIAN 23: REKAP & UNDUH HASIL TES PER CABOR + LAPORAN INDIVIDU
// ════════════════════════════════════════════════════════════

function psikoRekapFilter() {
  return App.ui.filters.psr || (App.ui.filters.psr = { cabor: '', jenis: 'PPI', dari: '', sampai: '', terbaru: true });
}
function psikoRekapRows() {
  const f = psikoRekapFilter();
  let list = App.data.psikologi.filter(p => { const a = byId('atlet', p.IDAtlet); return a && a.Arsip !== 'YA' && p.JenisTes === f.jenis && (!f.cabor || a.Cabor === f.cabor) && (!f.dari || p.TanggalTes >= f.dari) && (!f.sampai || p.TanggalTes <= f.sampai); });
  if (f.terbaru) { const m = {}; list.forEach(p => { if (!m[p.IDAtlet] || (p.TanggalTes + p.CreatedAt) > (m[p.IDAtlet].TanggalTes + m[p.IDAtlet].CreatedAt)) m[p.IDAtlet] = p; }); list = Object.values(m); }
  return list.sort((x, y) => { const a = byId('atlet', x.IDAtlet), b = byId('atlet', y.IDAtlet); return a.Cabor.localeCompare(b.Cabor) || a.Nama.localeCompare(b.Nama) || y.TanggalTes.localeCompare(x.TanggalTes); });
}
function restqMeans(s) {
  const out = {};
  ['I', 'II', 'III', 'IV'].forEach(d => { const v = App.data.instrumen.restq.filter(x => x.dim === d).map(x => Number(s[x.code])).filter(x => x > 0); out[d] = v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : ''; });
  return out;
}
function ppiKategori(v) { if (!v) return ''; const r = PPI_RANGE.find(x => v >= x[0] && v <= x[1]) || PPI_RANGE[0]; return r[2]; }

function psikoRekap() {
  const box = $('#psikoBody'), f = psikoRekapFilter();
  const rows = psikoRekapRows();
  const ppi = App.data.instrumen.ppi;
  box.innerHTML = '<div class="row g-2 align-items-end mb-3"><div class="col-6 col-md-3"><label class="form-label">Cabor</label><select class="form-select" id="psrCabor"><option value="">Semua Cabor</option>' + App.data.cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
    '<div class="col-6 col-md-2"><label class="form-label">Tes</label><select class="form-select" id="psrJenis"><option value="PPI" ' + (f.jenis === 'PPI' ? 'selected' : '') + '>PPI</option><option value="RESTQ" ' + (f.jenis === 'RESTQ' ? 'selected' : '') + '>RESTQ-52</option></select></div>' +
    '<div class="col-6 col-md-2"><label class="form-label">Dari</label><input type="date" class="form-control" id="psrDari" value="' + f.dari + '"></div><div class="col-6 col-md-2"><label class="form-label">Sampai</label><input type="date" class="form-control" id="psrSampai" value="' + f.sampai + '"></div>' +
    '<div class="col-md-3"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="psrTerbaru" ' + (f.terbaru ? 'checked' : '') + '><label class="form-check-label small" for="psrTerbaru">Hanya hasil terbaru tiap atlet</label></div></div></div>' +
    '<div class="d-flex flex-wrap gap-2 mb-3"><button class="btn btn-outline-x" onclick="psikoCSV(false)"><i class="bi bi-filetype-csv"></i> Unduh CSV ' + esc(f.cabor || 'semua cabor') + '</button>' +
    '<button class="btn btn-outline-x" onclick="psikoCSV(true)"><i class="bi bi-files"></i> Unduh CSV per Cabor (semua cabor)</button>' +
    '<button class="btn btn-outline-x" onclick="psikoRekapPrint()"><i class="bi bi-table"></i> Cetak Rekap Tabel</button>' +
    '<button class="btn btn-red ms-auto" onclick="cetakLaporanIndividu()"><i class="bi bi-file-earmark-person"></i> Cetak Laporan Individu ' + esc(f.cabor || '(pilih cabor)') + '</button></div>' +
    (rows.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Atlet</th><th>Cabor</th><th>Tanggal</th>' +
      (f.jenis === 'PPI' ? ppi.map(c => '<th title="' + esc(c.label) + '">' + c.code + '</th>').join('') + '<th>Total</th>' : '<th title="Stres umum">I</th><th title="Pemulihan umum">II</th><th title="Stres olahraga">III</th><th title="Pemulihan olahraga">IV</th>') +
      '<th>Kunci</th><th class="actions"></th></tr></thead><tbody>' +
      rows.map(p => { const a = byId('atlet', p.IDAtlet), s = parseJSON(p.Skor, {}), m = restqMeans(s);
        const cell = (v) => { const r = PPI_RANGE.find(x => v >= x[0] && v <= x[1]); return '<td class="mono" style="' + (r ? 'color:' + r[3] + ';font-weight:700' : '') + '">' + (v ?? '-') + '</td>'; };
        return '<tr><td data-label="Atlet"><b>' + esc(a.Nama) + '</b></td><td data-label="Cabor">' + esc(a.Cabor) + '</td><td data-label="Tanggal" class="small">' + fmtDate(p.TanggalTes) + '</td>' +
          (f.jenis === 'PPI' ? ppi.map(c => cell(s[c.code])).join('') + '<td class="mono"><b>' + ppi.reduce((t, c) => t + (Number(s[c.code]) || 0), 0) + '</b></td>'
            : ['I', 'II', 'III', 'IV'].map(d => '<td class="mono" style="color:' + (m[d] === '' ? '' : (d === 'I' || d === 'III') ? (m[d] > 3 ? '#B91C1C' : '#15803D') : (m[d] < 3 ? '#B91C1C' : '#15803D')) + ';font-weight:700">' + (m[d] === '' ? '-' : m[d]) + '</td>').join('')) +
          '<td data-label="Kunci">' + (p.StatusKunci === 'TERKUNCI' ? '<span class="badge-x b-lock no-dot"><i class="bi bi-lock-fill"></i></span>' : '<span class="badge-x b-fit no-dot"><i class="bi bi-unlock"></i></span>') + '</td>' +
          '<td class="actions"><button class="btn btn-sm btn-outline-x" onclick="psikoDetail(\'' + p.ID + '\')">Detail</button> <button class="btn btn-sm btn-outline-x" onclick="cetakLaporanIndividu(\'' + a.ID + '\')" title="Cetak laporan individu"><i class="bi bi-printer"></i></button></td></tr>'; }).join('') +
      '</tbody></table></div><div class="table-foot"><span>' + rows.length + ' hasil · ' + (f.jenis === 'PPI' ? 'warna: merah 6–19 perlu perhatian, oranye 20–25, hijau 26–30' : 'rata-rata skala per dimensi (I & III tinggi = perlu perhatian)') + '</span></div>'
      : emptyState('bi-clipboard2-data', 'Belum ada hasil', 'Tidak ada hasil tes untuk filter ini.'));
  const on = (id, k, ev, val) => { const x = $('#' + id); if (x) x.addEventListener(ev || 'change', e => { f[k] = val ? val(e.target) : e.target.value; renderSection('psikologi'); }); };
  on('psrCabor', 'cabor'); on('psrJenis', 'jenis'); on('psrDari', 'dari'); on('psrSampai', 'sampai'); on('psrTerbaru', 'terbaru', 'change', t => t.checked);
}

function psikoCSVRows(rows, jenis) {
  const ppi = App.data.instrumen.ppi, rq = App.data.instrumen.restq;
  const cols = ['Cabor', 'Atlet', 'NPM', 'Tanggal Tes', 'Sumber'].concat(jenis === 'PPI' ? ppi.map(c => c.label).concat(['Total', 'Interpretasi']) : rq.map(c => c.dim + ' ' + c.label).concat(['Rata2 I', 'Rata2 II', 'Rata2 III', 'Rata2 IV', 'Interpretasi'])).concat(['Catatan', 'Status Kunci']);
  const data = rows.map(p => { const a = byId('atlet', p.IDAtlet), s = parseJSON(p.Skor, {}), m = restqMeans(s);
    return [a.Cabor, a.Nama, a.NPM, p.TanggalTes, p.Sumber === 'ATLET' ? 'Online atlet' : p.NamaPsikolog].concat(jenis === 'PPI' ? ppi.map(c => s[c.code] ?? '').concat([ppi.reduce((t, c) => t + (Number(s[c.code]) || 0), 0), p.Interpretasi])
      : rq.map(c => s[c.code] ?? '').concat([m.I, m.II, m.III, m.IV, p.Interpretasi])).concat([p.Catatan, p.StatusKunci]); });
  return [cols, data];
}
function psikoCSV(perCabor) {
  const f = psikoRekapFilter();
  if (!perCabor) {
    const rows = psikoRekapRows();
    if (!rows.length) return showToast('Tidak ada data', 'Tidak ada hasil untuk diunduh.', 'warning');
    const [c, d] = psikoCSVRows(rows, f.jenis);
    apiFire('logClientEvent', App.token, 'EKSPOR_CSV', 'PSIKOLOGI', '', f.jenis + ' ' + (f.cabor || 'semua cabor'));
    return downloadCSV('Hasil_' + f.jenis + '_' + (f.cabor || 'Semua_Cabor').replace(/\s+/g, '_') + '_' + todayISO() + '.csv', c, d);
  }
  const keep = f.cabor; let n = 0;
  App.data.cabor.forEach((cab, i) => {
    f.cabor = cab; const rows = psikoRekapRows();
    if (!rows.length) return;
    n++;
    const [c, d] = psikoCSVRows(rows, f.jenis);
    setTimeout(() => downloadCSV('Hasil_' + f.jenis + '_' + cab.replace(/\s+/g, '_') + '_' + todayISO() + '.csv', c, d), n * 400);
  });
  f.cabor = keep;
  apiFire('logClientEvent', App.token, 'EKSPOR_CSV', 'PSIKOLOGI', '', f.jenis + ' per cabor (' + n + ' berkas)');
  if (!n) showToast('Tidak ada data', 'Belum ada hasil tes di cabor mana pun.', 'warning');
  else showToast('Mengunduh ' + n + ' berkas', 'Satu berkas CSV per cabor. Izinkan unduhan ganda bila browser bertanya.', 'info');
}
function psikoRekapPrint() {
  const f = psikoRekapFilter(), rows = psikoRekapRows();
  if (!rows.length) return showToast('Tidak ada data', 'Tidak ada hasil untuk dicetak.', 'warning');
  const [c, d] = psikoCSVRows(rows, f.jenis);
  const show = f.jenis === 'PPI' ? [0, 1, 3].concat([5, 6, 7, 8, 9, 10, 11, 12]) : [0, 1, 3].concat([24, 25, 26, 27]);
  const body = '<table><thead><tr>' + show.map(i => '<th>' + esc(c[i]) + '</th>').join('') + '</tr></thead><tbody>' + d.map(r => '<tr>' + show.map(i => '<td>' + esc(r[i]) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  apiFire('logClientEvent', App.token, 'EKSPOR_PDF', 'PSIKOLOGI', '', 'Rekap ' + f.jenis);
  showPreview({ title: 'Rekap ' + f.jenis, html: printDoc('Rekap Hasil Tes ' + (f.jenis === 'PPI' ? 'Psychological Performance Inventory' : 'RESTQ-52 Sport'), (f.cabor ? 'Cabor ' + esc(f.cabor) : 'Semua cabor') + ' · ' + rows.length + ' atlet', body, true) });
}

/** Render grafik ke gambar (untuk laporan cetak). */
function chartImage(cfg, w, h) {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-9999px;top:0;width:' + w + 'px;height:' + h + 'px';
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; holder.appendChild(cv); document.body.appendChild(holder);
  cfg.options = Object.assign({ responsive: false, animation: false, devicePixelRatio: 2 }, cfg.options || {});
  let url = '';
  try { const ch = new Chart(cv, cfg); url = ch.toBase64Image('image/png', 1); ch.destroy(); } catch (e) { console.warn(e); }
  holder.remove();
  return url;
}

/** Laporan individu (format laporan psikologi PPLM): radar PPI + grafik RESTQ per atlet. */
function cetakLaporanIndividu(atletId) {
  const f = psikoRekapFilter();
  let targets;
  if (atletId) targets = [byId('atlet', atletId)];
  else {
    if (!f.cabor) return showToast('Pilih cabor', 'Pilih satu cabor untuk mencetak laporan individu semua atletnya.', 'warning');
    targets = activeAtlet().filter(a => a.Cabor === f.cabor && App.data.psikologi.some(p => p.IDAtlet === a.ID)).sort((a, b) => a.Nama.localeCompare(b.Nama));
  }
  if (!targets.length) return showToast('Tidak ada data', 'Belum ada hasil tes untuk dicetak.', 'warning');
  const ppi = App.data.instrumen.ppi, rq = App.data.instrumen.restq, avgP = avgScores('PPI'), avgR = avgScores('RESTQ');
  const latest = (id, j) => App.data.psikologi.filter(p => p.IDAtlet === id && p.JenisTes === j).sort((a, b) => (b.TanggalTes + b.CreatedAt).localeCompare(a.TanggalTes + a.CreatedAt))[0];
  const pages = targets.map((a, idx) => {
    const p = latest(a.ID, 'PPI'), r = latest(a.ID, 'RESTQ'), ps = p ? parseJSON(p.Skor, {}) : null, rs = r ? parseJSON(r.Skor, {}) : null;
    const radar = ps ? chartImage({ type: 'radar', data: { labels: ppi.map(c => c.label), datasets: [{ label: a.Nama, data: ppi.map(c => ps[c.code] ?? null), borderColor: '#C8102E', backgroundColor: 'rgba(200,16,46,.15)', borderWidth: 3, pointBackgroundColor: '#C8102E' },
      { label: 'PPLM', data: avgP, borderColor: '#111827', backgroundColor: 'rgba(17,24,39,.04)', borderWidth: 2, pointBackgroundColor: '#111827' }] },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { r: { min: 0, max: 30, ticks: { stepSize: 5 }, pointLabels: { font: { size: 13, weight: '600' }, color: '#111827' } } } } }, 620, 470) : '';
    const dims = ['I', 'II', 'III', 'IV'].map(d => ({ dim: d, n: rq.filter(x => x.dim === d).length }));
    const line = rs ? chartImage({ type: 'line', data: { labels: rq.map(c => c.label), datasets: [{ label: 'PPLM', data: avgR, borderColor: '#111827', backgroundColor: '#111827', borderWidth: 2.5, pointRadius: 3 },
      { label: a.Nama, data: rq.map(c => rs[c.code] ?? null), borderColor: '#C8102E', backgroundColor: '#C8102E', borderWidth: 3, pointRadius: 4 }] }, plugins: [restqDimPlugin],
      options: { restqDims: dims, layout: { padding: { top: 20 } }, plugins: { legend: { position: 'bottom' } }, scales: { y: { min: 0, max: 6, ticks: { stepSize: .5 } }, x: { ticks: { maxRotation: 60, minRotation: 50, font: { size: 11 }, color: '#111827' } } } } }, 900, 470) : '';
    return '<section class="lap' + (idx ? ' pb' : '') + '"><div class="lh"><div><h1>' + esc(a.Nama) + '</h1><div class="sub">' + esc(a.Cabor) + (a.NPM ? ' · ' + esc(a.NPM) : '') + ' · ' + (a.JenisKelamin === 'P' ? 'Putri' : 'Putra') + '</div></div><img src="' + window.LOGO_SRC + '"></div>' +
      '<h2>Psychological Performance Inventory' + (p ? ' <small>· ' + fmtDate(p.TanggalTes, true) + '</small>' : '') + '</h2>' +
      (ps ? '<div class="row"><img class="radar" src="' + radar + '"><table class="sk"><tr><th>Komponen</th><th>Skor</th><th>Kategori</th></tr>' + ppi.map(c => '<tr><td>' + esc(c.label) + '</td><td><b>' + (ps[c.code] ?? '-') + '</b></td><td>' + ppiKategori(ps[c.code]) + '</td></tr>').join('') +
        '<tr><td><b>Total</b></td><td><b>' + ppi.reduce((t, c) => t + (Number(ps[c.code]) || 0), 0) + '</b></td><td></td></tr></table></div>' : '<p class="na">Belum ada hasil PPI.</p>') +
      '<h2>Sport Recovery of Stress (RESTQ-52)' + (r ? ' <small>· ' + fmtDate(r.TanggalTes, true) + '</small>' : '') + '</h2>' +
      (rs ? '<img class="line" src="' + line + '"><p class="note">Grafik individu (merah) pada dimensi I dan III, semakin tinggi berarti <u><b>memerlukan perhatian</b></u>. Grafik individu (merah) pada dimensi II dan IV, semakin tinggi berarti <u><b>baik</b></u>.</p>' : '<p class="na">Belum ada hasil RESTQ.</p>') +
      ((p && p.Catatan && p.Catatan !== 'Data demo') || (r && r.Interpretasi) ? '<div class="cat"><b>Catatan Psikolog:</b> ' + esc([p && p.Catatan !== 'Data demo' ? p.Catatan : '', r ? r.Interpretasi : ''].filter(Boolean).join(' · ')) + '</div>' : '') +
      '<div class="foot"><div class="sj">SUKSES<br>JAKARTA<br>UNTUK<br>INDONESIA</div><div>Dokumen rahasia — Layanan Psikologi Olahraga ' + esc(App.data.config.institusi || 'PPLM DKI Jakarta') + '<br>Dicetak ' + fmtDateTime(nowStamp()) + ' oleh ' + esc(App.user.Nama) + '</div></div></section>';
  });
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Laporan Psikologi</title><style>body{font-family:Arial,sans-serif;margin:0;color:#111827}' +
    '.lap{padding:22px 30px;border-left:5px solid #111827;margin:12px}.pb{page-break-before:always}.lh{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #111827;padding-bottom:8px}' +
    '.lh h1{font-family:"Arial Black",Arial;font-size:30px;margin:0;text-transform:uppercase;line-height:1.05}.lh .sub{color:#6B7280;margin-top:4px}.lh img{height:78px}' +
    'h2{font-size:15px;text-transform:uppercase;margin:16px 0 6px;letter-spacing:.03em}h2 small{text-transform:none;color:#6B7280;font-weight:400}.row{display:flex;gap:14px;align-items:center}' +
    '.radar{width:56%}.line{width:100%}.sk{border-collapse:collapse;font-size:12px;flex:1}.sk th{background:#0B2545;color:#fff;padding:5px;text-align:left}.sk td{padding:4px 5px;border-bottom:1px solid #E2E8F0}' +
    '.note{font-size:11.5px;margin:4px 0}.na{color:#6B7280;font-style:italic}.cat{font-size:12px;background:#F1F5F9;padding:8px 10px;border-radius:6px;margin-top:8px}' +
    '.foot{display:flex;gap:16px;align-items:center;margin-top:14px;font-size:10.5px;color:#6B7280}.sj{background:#111827;color:#fff;font-weight:900;font-size:11px;line-height:1.05;padding:8px 10px;letter-spacing:.05em}' +
    '@page{size:A4 portrait;margin:8mm}</style></head><body>' + pages.join('') + '</body></html>';
  apiFire('logClientEvent', App.token, 'EKSPOR_PDF', 'PSIKOLOGI', atletId || '', 'Laporan individu ' + (atletId ? targets[0].Nama : f.cabor + ' (' + targets.length + ' atlet)'));
  showPreview({ title: 'Laporan Psikologi Individu — ' + (atletId ? targets[0].Nama : f.cabor + ' (' + targets.length + ' atlet)'), html: html });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 24: EKSPOR REKAP LENGKAP & DATA DEMO (SUPER ADMIN)
// ════════════════════════════════════════════════════════════

function eksporLengkap(btn) {
  const f = App.ui.filters.lap || {};
  btnBusy(btn, true, 'Menyusun rekap…');
  apiT('eksporRekapLengkap', { dari: f.dari, sampai: f.sampai, cabor: f.cabor }).then(res => {
    const r = res.data;
    if (r.base64) {
      const url = URL.createObjectURL(b64ToBlob(r.base64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
      const a = document.createElement('a'); a.href = url; a.download = r.fileName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    openModal('Rekap Lengkap Siap', '<p>' + esc(res.message) + '</p><ul class="small">' + r.counts.map(c => '<li>' + esc(c) + ' baris</li>').join('') + '</ul><p class="small text-muted mb-0">Salinan Google Sheets juga tersimpan di folder <b>Laporan</b> pada Drive aplikasi.</p>',
      '<button class="btn btn-navy" data-bs-dismiss="modal">Selesai</button>');
  }).catch(err => showToast('Gagal membuat rekap', err.message, 'danger')).finally(() => btnBusy(btn, false));
}

function demoCard() {
  const ada = App.data.akun.some(a => /@demo\.pplm\.id$/.test(a.Email));
  return '<div class="card-x card-pad"><h2 class="card-title-x mb-1">Data Demo Uji Coba</h2><p class="small text-muted">Membuat 8 akun contoh (satu per peran), 2 atlet lengkap per cabor beserta pemeriksaan, terapi, hasil PPI/RESTQ, sesi tes, dan jadwal piket. Semua data demo bisa dihapus bersih.</p>' +
    (ada ? '<div class="notice notice-info mb-2"><i class="bi bi-info-circle"></i><div>Data demo aktif. Login: <b>[peran]@demo.pplm.id</b> — password <b>Demo#2026</b><br><span class="small">superadmin · dokter · fisioterapis · masseur · psikolog · pelatih.atletik · pelatih.renang · atlet</span></div></div>' +
      '<button class="btn btn-danger-soft" onclick="demoAction(false, this)"><i class="bi bi-trash"></i> Hapus Data Demo</button>'
      : '<button class="btn btn-navy" onclick="demoAction(true, this)"><i class="bi bi-magic"></i> Muat Data Demo</button>') + '</div>';
}
function demoAction(load, btn) {
  confirmModal(load ? 'Muat Data Demo' : 'Hapus Data Demo', load ? 'Buat akun & data contoh untuk uji coba? Data asli tidak terpengaruh.' : 'Hapus <b>semua</b> akun @demo.pplm.id dan atlet DEMO beserta seluruh datanya? Data asli tidak terpengaruh.', load ? 'Muat' : 'Hapus', () => {
    btnBusy(btn, true, load ? 'Membuat…' : 'Menghapus…');
    apiT(load ? 'muatDataDemo' : 'hapusDataDemoUI').then(res => { showToast('Selesai', res.message, 'success'); refreshData(true); })
      .catch(err => { showToast('Gagal', err.message, 'danger'); btnBusy(btn, false); });
  });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 25: PANDUAN PENGGUNAAN PER PERAN
// ════════════════════════════════════════════════════════════

const PANDUAN = {
  UMUM: { title: 'Memulai: Membuat Akun & Masuk', icon: 'bi-door-open', steps: [
    ['Buka aplikasi', 'Buka tautan SI PPLM DKI Jakarta. Halaman depan berisi informasi layanan, tim medis, jadwal, dan kontak — dapat dibuka siapa saja.'],
    ['Daftar akun (mandiri)', 'Klik <b>Daftar</b>. Isi nama lengkap, email aktif, nomor HP, pilih <b>Daftar Sebagai</b> (Atlet, Pelatih, Dokter, Fisioterapis, Masseur, atau Psikolog) dan buat password minimal 8 karakter berisi huruf dan angka.'],
    ['Khusus Atlet & Pelatih', 'Pilih <b>cabang olahraga</b>. Atlet <b>wajib</b> mengisi <b>email pelatih</b> — semua ringkasan pelayanan medis atlet akan dikirim otomatis ke email ini.'],
    ['Tunggu persetujuan', 'Status akun <span class="badge-x b-pend">Menunggu</span> sampai Super Admin menyetujui. Anda akan menerima email saat akun aktif. Alternatif: Super Admin dapat langsung <b>membuatkan akun</b> dan mengirim password sementara ke email Anda.'],
    ['Masuk & ganti password', 'Klik <b>Masuk</b>, isi email & password. Pada login pertama, buka <b>Akun Saya → Ganti Password</b>. Lupa password? Hubungi Super Admin untuk reset.'],
    ['Navigasi', 'Menu di sisi kiri (desktop) atau bilah bawah (ponsel). Gunakan kotak pencarian di atas (atau tombol <b>/</b>) untuk mencari atlet. Ikon bulan untuk mode gelap, ikon panah melingkar untuk memuat data terbaru.']] },
  SUPERADMIN: { title: 'Super Admin', icon: 'bi-shield-lock', steps: [
    ['Setelah instalasi', 'Login dengan akun Super Admin dari log setup. Ganti password. Buka <b>Pengaturan</b>: lengkapi alamat, telepon, email, RS rujukan, dan konten halaman publik (layanan, tim medis, jam operasional, cabor).'],
    ['Uji coba dengan data demo', '<b>Pengaturan → Data Demo → Muat Data Demo</b> membuat 8 akun contoh (password <b>Demo#2026</b>) dan 30 atlet lengkap. Hapus kembali dengan <b>Hapus Data Demo</b> sebelum operasional.'],
    ['Membuat akun tim', '<b>Akun & Peran → Buat Akun</b>: isi nama, email, peran (dan cabor untuk pelatih). Kosongkan password agar dibuat otomatis; centang <b>Kirim data login ke email</b>. Untuk akun atlet: pilih data atlet yang ada atau <b>Buat data atlet baru</b>, lalu isi <b>email pelatih</b>.'],
    ['Menyetujui pendaftaran', 'Tab <b>Menunggu Persetujuan</b> → <b>Setujui</b>. Tetapkan peran; untuk atlet hubungkan ke data atlet (atau buat baru) — email pelatih dari pendaftaran ikut tersimpan. <b>Tolak</b> bila tidak dikenal.'],
    ['Mengontrol akun', '<b>Detail</b> pada setiap akun: ubah nama/email/peran/cabor/email pelatih, <b>Reset Password</b>, <b>Nonaktifkan/Aktifkan</b>, dan lihat <b>Riwayat Aktivitas</b> akun (login, input data, ekspor) — dapat diunduh CSV.'],
    ['Data atlet', '<b>Direktori Atlet → Tambah Atlet</b>: isi data lengkap (NIK 16 digit, NPM, cabor, tanggal lahir, status pembinaan Reguler/Promosi/Degradasi, email pelatih). Profil atlet menampilkan <b>semua</b> bagian: rekam medis, terapi, asesmen, berkas, kunjungan, dan riwayat perubahan.'],
    ['Absensi & kunjungan', '<b>Absensi & Kunjungan</b>: pilih <b>Per Bulan / Triwulan / Beberapa Bulan / Tahunan</b>, saring cabor, layanan, atau nama. Klik <b>Riwayat</b> untuk melihat kapan & layanan apa yang diterima atlet. Ekspor <b>Rekap CSV</b>, <b>Riwayat CSV</b>, atau <b>Cetak/PDF</b>.'],
    ['Jadwal piket tenaga medis', '<b>Jadwal Piket</b>: jadwal jaga tenaga medis berlaku tetap setiap minggu. Klik <b>+</b> pada hari & shift, pilih petugas dan lokasi. Klik nama petugas untuk mengubah/menghapus. <b>Cetak</b> untuk ditempel.'],
    ['Jadwal piket fisioterapi', 'Menu <b>Jadwal Fisioterapi</b>: pilih minggu dengan tombol panah, klik <b>+ Sesi</b> pada hari yang diinginkan, isi jam, layanan, petugas, lokasi, dan cabor sasaran. Gunakan <b>Salin dari minggu lalu</b> agar cepat. Setelah lengkap klik <b>Kirim ke Atlet & Pelatih</b> — email terkirim per cabor. Bila jadwal diubah setelah dikirim, status berubah menjadi <b>Ada perubahan</b>; kirim ulang.'],
    ['Informasi ke pelatih', '<b>Info ke Pelatih</b>: centang cabor tujuan (atau pilih semua), gunakan template, tulis pesan, opsional lampirkan tabel status kelaikan atlet, lalu <b>Kirim</b>. Riwayat pengiriman tercatat.'],
    ['Hasil tes & unduhan', '<b>Asesmen Psikologi → Rekap & Unduh</b>: saring cabor/tes/periode. Unduh CSV satu cabor atau <b>CSV per cabor (semua cabor)</b>, cetak rekap tabel, atau <b>Cetak Laporan Individu</b> (radar PPI + grafik RESTQ) untuk semua atlet satu cabor.'],
    ['Rekap lengkap profesional', '<b>Laporan & Rekap → Rekap Lengkap (.xlsx)</b>: satu berkas Excel berisi 7 sheet (Atlet, Pemeriksaan, Terapi, Rekap Absensi, PPI, RESTQ, Inventaris) sesuai periode & cabor. Salinan Google Sheets tersimpan di folder Laporan.'],
    ['Arsip, koreksi & audit', '<b>Arsip & Audit</b>: pulihkan atlet terarsip, <b>Koreksi Data</b> salah input (wajib alasan; nilai lama & baru tercatat), dan telusuri <b>Log Aktivitas</b> seluruh sistem.']] },
  DOKTER: { title: 'Dokter', icon: 'bi-heart-pulse', steps: [
    ['Dashboard', 'Lihat jumlah atlet Fit / Fit with Restriction / Unfit, pemeriksaan hari ini, distribusi kelaikan per cabor, petugas jaga, dan analisis otomatis.'],
    ['Pemeriksaan baru (SOAP)', '<b>Pemeriksaan Baru</b> atau dari profil atlet <b>Periksa (SOAP)</b>. Pilih atlet, tanggal, jam, jenis pemeriksaan (Rutin/Triwulan/Cedera Akut/…).'],
    ['Isi S-O-A-P', '<b>S</b> keluhan subjektif (wajib), <b>O</b> pemeriksaan objektif, <b>A</b> diagnosis (wajib), <b>P</b> resep — klik <b>Tambah obat</b> untuk tiap obat (nama, dosis, frekuensi).'],
    ['Status kelaikan', 'Pilih <b>Fit</b>, <b>Fit – Restriksi</b> (wajib isi catatan restriksi), atau <b>Unfit</b>. Isi <b>Rekomendasi untuk Pelatih</b> tanpa detail diagnosis.'],
    ['Simpan & kirim', '<b>Simpan & Kirim ke Pelatih</b>: status atlet langsung berubah dan ringkasan (status, restriksi, rekomendasi) terkirim ke email pelatih. Isian tersimpan otomatis sebagai draf bila terputus.'],
    ['Surat sehat & berkas', 'Di tab <b>Rekam Medis</b> profil atlet: <b>Surat Sehat</b> membuat PDF bernomor otomatis (pratinjau, cetak, unduh). Tab <b>Berkas</b> untuk unggah rontgen, MRI, surat rujukan (PDF/JPG/PNG maks 8 MB).'],
    ['Pesan ke pelatih', 'Dari profil atlet klik <b>Pesan ke Pelatih</b> untuk mengirim informasi khusus via email.']] },
  FISIOTERAPIS: { title: 'Fisioterapis', icon: 'bi-activity', steps: [
    ['Catat sesi terapi', 'Menu <b>Sesi Terapi & Body Map</b> atau dari profil atlet <b>Catat Sesi</b>. Pilih atlet, tanggal, jam mulai (wajib) dan selesai.'],
    ['Tandai body map', 'Klik area tubuh pada gambar <b>Depan</b> dan <b>Belakang</b> yang cedera/ditangani (merah = ditandai). Klik lagi untuk membatalkan.'],
    ['Tindakan & perkembangan', 'Pilih jenis tindakan (Dry Needling, Electrotherapy, Terapi Manual, Kinesio Taping, …), geser skala nyeri 0–10, isi keluhan dan catatan perkembangan rehabilitasi.'],
    ['Simpan', '<b>Simpan Sesi</b>: tercatat sebagai absensi layanan atlet dan ringkasan terkirim ke pelatih. Sesi Anda tampil di tabel <b>Sesi Saya</b> (bisa diubah).'],
    ['Riwayat atlet', 'Di profil atlet tab <b>Terapi</b>: peta cedera kumulatif dan riwayat seluruh sesi.'],
    ['Jadwal piket fisioterapi', 'Menu <b>Jadwal Fisioterapi</b>: pilih minggu dengan tombol panah, klik <b>+ Sesi</b> pada hari yang diinginkan, isi jam, layanan, petugas, lokasi, dan cabor sasaran. Gunakan <b>Salin dari minggu lalu</b> agar cepat. Setelah lengkap klik <b>Kirim ke Atlet & Pelatih</b> — email terkirim per cabor. Bila jadwal diubah setelah dikirim, status berubah menjadi <b>Ada perubahan</b>; kirim ulang.'],] },
  MASSEUR: { title: 'Admin Masseur', icon: 'bi-hand-index-thumb', steps: [
    ['Catat sesi massage', 'Menu <b>Sesi Massage</b>: pilih atlet, jam, tandai area body map, pilih tindakan (Massage, Cupping, Stretching…), lalu <b>Simpan Sesi</b>.'],
    ['Inventaris', 'Menu <b>Inventaris & Logistik</b>: tab Semua/Alat/Obat/Perlengkapan. Banner kuning menandai stok menipis atau mendekati kadaluarsa.'],
    ['Barang masuk/keluar', 'Klik <b>Mutasi</b> pada barang → pilih <b>Barang Masuk</b>, <b>Barang Keluar</b>, atau <b>Stok Opname</b>, isi jumlah dan keterangan. Riwayat di tab <b>Riwayat Mutasi</b>.'],
    ['Tambah barang baru', '<b>Tambah Barang</b>: nama, jenis, jumlah awal, satuan, stok minimum, tanggal kadaluarsa, lokasi.'],
    ['Laporan', '<b>Laporan & Rekap</b>: rekap absensi terapi per periode/cabor/tindakan, ekspor CSV atau cetak PDF.']] },
  PSIKOLOG: { title: 'Psikolog', icon: 'bi-clipboard2-pulse', steps: [
    ['Siapkan bank item', '<b>Asesmen → Bank Item</b>: untuk PPI lengkapi 42 teks pernyataan dari lembar tes resmi; untuk RESTQ-52 lengkapi pemetaan item ke 19 skala sesuai kunci skoring. Klik <b>Simpan Bank Item</b>.'],
    ['Buka sesi tes online', '<b>Sesi Tes → Sesi Baru</b>: judul, jenis tes, target cabor, batas pengisian, instruksi, aktifkan <b>Buka sesi sekarang</b>. Atlet cabor tersebut langsung melihat tes di akunnya. <b>Kunci</b> sesi untuk menghentikan pengisian.'],
    ['Input hasil manual', '<b>Input Hasil</b>: pilih atlet, jenis tes, tanggal. Mode <b>Skor skala langsung</b> atau <b>Jawaban per item</b> (1–5; item terbalik dihitung otomatis).'],
    ['Analisis & kunci', '<b>Hasil & Grafik</b>: radar PPI (atlet vs rata-rata PPLM), grafik RESTQ 19 skala dengan dimensi I–IV, tren stres vs pemulihan. Kunci hasil final dengan ikon gembok.'],
    ['Rilis grafik ke atlet & pelatih', 'Hasil yang <b>dikunci</b> otomatis tampil sebagai <b>grafik tanpa angka</b> di akun atlet bersangkutan dan pelatih cabornya. Rincian nilai per komponen, interpretasi, dan catatan tetap hanya untuk Psikolog & Super Admin. Buka kunci untuk menarik kembali grafik.'],
    ['Unduh & laporan', '<b>Rekap & Unduh</b>: CSV per cabor, rekap tabel, dan <b>Laporan Individu</b> (format laporan PPLM) untuk satu atlet atau seluruh atlet satu cabor.']] },
  PELATIH: { title: 'Pelatih / Admin Cabor', icon: 'bi-trophy', steps: [
    ['Dashboard cabor', 'Lihat jumlah atlet Fit / Restriksi / Unfit / belum diperiksa di cabor Anda serta pembaruan terbaru.'],
    ['Notifikasi email', 'Setiap atlet diperiksa dokter atau menjalani terapi, ringkasan otomatis terkirim ke email Anda (status, restriksi, rekomendasi). Pastikan atlet mengisi email Anda saat mendaftar.'],
    ['Data atlet cabor', '<b>Atlet Cabor Saya → Tambah Atlet</b> untuk mendaftarkan atlet baru (cabor otomatis cabor Anda) dan memperbarui status pembinaan (Promosi/Degradasi).'],
    ['Rekap kesehatan', '<b>Rekap Kesehatan</b>: ringkasan pemeriksaan & terapi atlet Anda per periode, ekspor CSV/PDF. Diagnosis dan resep tidak ditampilkan (rahasia medis).'],
    ['Grafik psikologi', 'Menu <b>Grafik Psikologi</b>: pilih atlet untuk melihat radar PPI dan grafik RESTQ dibanding rata-rata cabor, serta tren stres vs pemulihan. Grafik tanpa angka; rincian nilai hanya untuk Psikolog.'],
    ['Jadwal fisioterapi', 'Menu <b>Jadwal Fisioterapi</b> dan email mingguan berisi jam layanan fisioterapi untuk cabor Anda. Atur agar atlet yang perlu terapi datang sesuai jadwal.']] },
  ATLET: { title: 'Atlet', icon: 'bi-person-arms-up', steps: [
    ['Daftar', 'Klik <b>Daftar</b>, pilih <b>Atlet</b>, pilih cabor, dan <b>wajib</b> isi <b>email pelatih</b> Anda. Tunggu persetujuan Super Admin.'],
    ['Beranda', 'Lihat status kelaikan latihan Anda (Fit / Fit – Restriksi / Unfit), catatan dokter, dan tes psikologi yang harus diisi.'],
    ['Rekam medis saya', 'Menu <b>Rekam Medis Saya</b>: seluruh catatan pemeriksaan dokter dan dokumen medis Anda (hanya baca).'],
    ['Isi tes psikologi', 'Menu <b>Tes Psikologi → Mulai Tes</b>. Jawab setiap pernyataan (1 Tidak Pernah – 5 Selalu) dengan jujur. Jawaban tersimpan otomatis di perangkat; klik <b>Kirim Jawaban</b> setelah semua terjawab.'],
    ['Grafik psikologi saya', 'Menu <b>Grafik Psikologi</b>: grafik profil mental (PPI) dan keseimbangan stres–pemulihan (RESTQ) dari tes yang sudah divalidasi psikolog. Untuk penjelasan hasil, temui Psikolog.'],
    ['Jadwal fisioterapi', 'Menu <b>Jadwal Fisioterapi</b> (atau kartu di Beranda) menampilkan jam layanan minggu ini. Jadwal juga dikirim ke email Anda setiap minggu.']] }
};

function renderPanduan(el) {
  const roles = is('SUPERADMIN') ? ['UMUM', 'SUPERADMIN', 'DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG', 'PELATIH', 'ATLET'] : ['UMUM', role()];
  if (roles.indexOf(App.ui.panduan) < 0) App.ui.panduan = roles[1] || 'UMUM';
  const g = PANDUAN[App.ui.panduan];
  el.innerHTML = pageHead('Bantuan', 'Panduan Penggunaan', 'Tahapan pembuatan akun dan pengisian data untuk setiap peran.', '<button class="btn btn-outline-x" onclick="panduanPrint()"><i class="bi bi-printer"></i> Cetak Panduan</button>') +
    '<div class="card-x"><div class="tabs-x px-3">' + roles.map(r => '<button class="' + (App.ui.panduan === r ? 'active' : '') + '" onclick="App.ui.panduan=\'' + r + '\';renderSection(\'panduan\')"><i class="bi ' + PANDUAN[r].icon + '"></i>' + esc(PANDUAN[r].title.split(':')[0]) + '</button>').join('') + '</div>' +
    '<div class="card-pad"><h2 class="card-title-x mb-3">' + esc(g.title) + '</h2><ol class="guide">' + g.steps.map(s => '<li><b>' + s[0] + '</b><div>' + s[1] + '</div></li>').join('') + '</ol></div></div>';
}
function panduanPrint() {
  const roles = is('SUPERADMIN') ? Object.keys(PANDUAN) : ['UMUM', role()];
  const body = roles.map((r, i) => '<div class="' + (i ? 'pb' : '') + '"><h2 style="margin-top:12px">' + esc(PANDUAN[r].title) + '</h2><ol>' + PANDUAN[r].steps.map(s => '<li style="margin-bottom:6px"><b>' + s[0] + '</b><br>' + s[1] + '</li>').join('') + '</ol></div>').join('');
  showPreview({ title: 'Panduan Penggunaan SI PPLM', html: printDoc('Panduan Penggunaan SI PPLM DKI Jakarta', 'Tahapan pembuatan akun & pengisian per peran', body, false) });
}

// ════════════════════════════════════════════════════════════
// BAGIAN 25: JADWAL PIKET FISIOTERAPI (DISUSUN SETIAP MINGGU)
// Disusun Super Admin / Fisioterapis → dikirim ke email atlet & pelatih
// ════════════════════════════════════════════════════════════

const LAYANAN_JF = ['Pemeriksaan Dokter', 'Fisioterapi', 'Massage', 'Recovery', 'Rehabilitasi', 'Konseling Psikologi'];
const LAYANAN_JF_WARNA = { 'Pemeriksaan Dokter': 'DOKTER', Fisioterapi: 'FISIOTERAPIS', Massage: 'MASSEUR', Recovery: 'REC', Rehabilitasi: 'REHAB', 'Konseling Psikologi': 'PSIKOLOG' };

function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function addDaysISO(s, n) { const p = s.split('-').map(Number); return isoOf(new Date(p[0], p[1] - 1, p[2] + n)); }
function mondayISO(s) { const p = s.split('-').map(Number), wd = new Date(p[0], p[1] - 1, p[2]).getDay(); return addDaysISO(s, wd === 0 ? -6 : 1 - wd); }
function jfCanEdit() { return is('SUPERADMIN', 'FISIOTERAPIS'); }
function jfWeek() { return App.ui.jfWeek || (App.ui.jfWeek = mondayISO(todayISO())); }
function jfRows(w) { return (App.data.jadwalFisio || []).filter(j => j.MingguMulai === w).sort((a, b) => (a.Tanggal + a.JamMulai).localeCompare(b.Tanggal + b.JamMulai)); }
function jfPeriode(w) { return fmtDate(w, true) + ' – ' + fmtDate(addDaysISO(w, 6), true); }
function jfTargetLabel(j) { return !j.TargetCabor || j.TargetCabor === 'SEMUA' ? 'Semua cabor' : j.TargetCabor; }
function jfStatus(rows) {
  if (!rows.length) return ['Belum ada jadwal', 'b-lock', ''];
  const sent = rows.filter(r => r.DikirimAt);
  if (!sent.length) return ['Draf — belum dikirim', 'b-pend', 'bi-pencil'];
  const last = sent.map(r => r.DikirimAt).sort().pop();
  const changed = rows.some(r => !r.DikirimAt || String(r.UpdatedAt) > String(r.DikirimAt));
  return changed ? ['Ada perubahan sejak dikirim ' + fmtDateTime(last), 'b-res', 'bi-exclamation-triangle'] : ['Terkirim ' + fmtDateTime(last), 'b-fit', 'bi-send-check'];
}

function renderJfisio(el) {
  const w = jfWeek(), rows = jfRows(w), edit = jfCanEdit(), st = jfStatus(rows);
  const thisWeek = mondayISO(todayISO()), today = todayISO();
  const mine = is('ATLET', 'PELATIH');
  el.innerHTML = pageHead('Penjadwalan Layanan', 'Jadwal Piket Fisioterapi',
    edit ? 'Susun jadwal layanan fisioterapi setiap minggu, lalu kirim ke email atlet dan pelatih per cabor.' :
      mine ? 'Jadwal layanan fisioterapi untuk cabor ' + (App.user.Cabor || (App.data.atlet[0] || {}).Cabor || 'Anda') + '. Datang sesuai jam yang tertera.' : 'Jadwal layanan fisioterapi mingguan.',
    (edit ? '<button class="btn btn-red" onclick="jfForm(null)"><i class="bi bi-plus-lg"></i> Tambah Sesi</button>' +
      '<button class="btn btn-navy" onclick="jfKirim()" ' + (rows.length ? '' : 'disabled') + '><i class="bi bi-send"></i> Kirim ke Atlet & Pelatih</button>' : '') +
    '<button class="btn btn-outline-x" onclick="jfPrint()" ' + (rows.length ? '' : 'disabled') + '><i class="bi bi-printer"></i> Cetak</button>') +
    '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-center mb-3">' +
    '<div class="btn-group" role="group" aria-label="Pilih minggu"><button class="btn btn-outline-x" onclick="App.ui.jfWeek=addDaysISO(jfWeek(),-7);renderSection(\'jfisio\')" aria-label="Minggu sebelumnya"><i class="bi bi-chevron-left"></i></button>' +
    '<button class="btn btn-outline-x" onclick="App.ui.jfWeek=mondayISO(todayISO());renderSection(\'jfisio\')" ' + (w === thisWeek ? 'disabled' : '') + '>Minggu ini</button>' +
    '<button class="btn btn-outline-x" onclick="App.ui.jfWeek=addDaysISO(jfWeek(),7);renderSection(\'jfisio\')" aria-label="Minggu berikutnya"><i class="bi bi-chevron-right"></i></button></div>' +
    '<div><b style="font-family:var(--font-head);font-size:20px;letter-spacing:.02em">' + esc(jfPeriode(w)) + '</b>' + (w === thisWeek ? ' <span class="badge-x b-red no-dot">Minggu ini</span>' : '') + '</div>' +
    (edit ? '<span class="badge-x ' + st[1] + ' no-dot ms-md-auto">' + (st[2] ? '<i class="bi ' + st[2] + '"></i>' : '') + esc(st[0]) + '</span>' +
      '<button class="btn btn-sm btn-outline-x" onclick="jfSalin()"><i class="bi bi-copy"></i> Salin dari minggu lalu</button>' : '') + '</div>' +
    '<div class="week-grid">' + HARI_PIKET.map((h, i) => {
      const tgl = addDaysISO(w, i), day = rows.filter(j => j.Hari === h);
      return '<div class="week-col ' + (tgl === today ? 'today' : '') + '"><div class="week-head"><b>' + h + '</b><small class="text-muted">' + Number(tgl.substring(8)) + ' ' + BULAN[Number(tgl.substring(5, 7)) - 1] + '</small></div>' +
        day.map(j => '<button class="duty ' + (LAYANAN_JF_WARNA[j.Layanan] || 'FISIOTERAPIS') + '" ' + (edit ? 'onclick="jfForm(\'' + j.ID + '\')"' : 'onclick="jfInfo(\'' + j.ID + '\')"') + ' style="white-space:normal;padding:6px 8px">' +
          '<span class="d-block mono" style="font-size:12.5px">' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + '</span><span class="d-block">' + esc(j.Layanan) + ' · ' + esc(j.NamaTerapis) + '</span>' +
          '<small class="d-block" style="opacity:.85;font-weight:500">' + esc(j.Lokasi || '') + (mine ? '' : (j.Lokasi ? ' · ' : '') + esc(jfTargetLabel(j))) + '</small></button>').join('') +
        (edit ? '<button class="btn btn-sm btn-outline-x w-100 mt-auto" onclick="jfForm(null,\'' + h + '\')" aria-label="Tambah sesi ' + h + '"><i class="bi bi-plus"></i> Sesi</button>' : (!day.length ? '<div class="small text-muted p-1">Tidak ada layanan</div>' : '')) + '</div>';
    }).join('') + '</div>' +
    (!rows.length ? '<div class="mt-3">' + emptyState('bi-calendar-heart', 'Jadwal minggu ini belum disusun', edit ? 'Tambah sesi per hari, atau salin jadwal dari minggu lalu lalu sesuaikan.' : 'Jadwal akan tampil di sini dan dikirim ke email Anda setelah disusun tim fisioterapi.') + '</div>' : '') +
    '<div class="d-flex flex-wrap gap-3 small text-muted mt-3">' + LAYANAN_JF.map(l => '<span><span class="duty-dot ' + LAYANAN_JF_WARNA[l] + '"></span> ' + l + '</span>').join('') + '</div></div>';
}

function jfInfo(id) {
  const j = byId('jadwalFisio', id);
  openModal(j.Layanan + ' · ' + j.Hari, '<dl class="kv"><dt>Tanggal</dt><dd>' + fmtDate(j.Tanggal, true) + '</dd><dt>Jam</dt><dd class="mono">' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + '</dd><dt>Petugas</dt><dd>' + esc(j.NamaTerapis) +
    '</dd><dt>Lokasi</dt><dd>' + esc(j.Lokasi || '-') + '</dd><dt>Untuk</dt><dd>' + esc(jfTargetLabel(j)) + '</dd>' + (j.Catatan ? '<dt>Catatan</dt><dd>' + esc(j.Catatan) + '</dd>' : '') + '</dl>');
}

function jfForm(id, hari) {
  const w = jfWeek();
  const j = id ? byId('jadwalFisio', id) : { Hari: hari || 'Senin', JamMulai: '08:00', JamSelesai: '11:00', Layanan: 'Fisioterapi', TargetCabor: 'SEMUA', Lokasi: 'Ruang Fisioterapi' };
  const terapis = App.data.staf.filter(s => s.Peran === 'FISIOTERAPIS' || s.Peran === 'MASSEUR');
  const sel = j.TargetCabor && j.TargetCabor !== 'SEMUA' ? j.TargetCabor.split(',').map(s => s.trim()) : [];
  if (!id && !j.IDTerapis && is('FISIOTERAPIS')) j.IDTerapis = App.user.ID;
  openModal(id ? 'Ubah Sesi Piket Fisioterapi' : 'Tambah Sesi Piket Fisioterapi', '<form id="jfF" class="row g-3" novalidate>' +
    '<div class="col-12 small text-muted">Minggu <b>' + esc(jfPeriode(w)) + '</b></div>' +
    '<div class="col-6 col-md-4"><label class="form-label">Hari</label><select class="form-select" name="Hari">' + HARI_PIKET.map((h, i) => '<option value="' + h + '" ' + (j.Hari === h ? 'selected' : '') + '>' + h + ', ' + fmtDate(addDaysISO(w, i)) + '</option>').join('') + '</select></div>' +
    '<div class="col-3 col-md-4"><label class="form-label">Mulai</label><input type="time" class="form-control" name="JamMulai" value="' + esc(j.JamMulai) + '" required></div>' +
    '<div class="col-3 col-md-4"><label class="form-label">Selesai</label><input type="time" class="form-control" name="JamSelesai" value="' + esc(j.JamSelesai) + '" required></div>' +
    '<div class="col-md-5"><label class="form-label">Layanan</label><select class="form-select" name="Layanan">' + LAYANAN_JF.map(l => '<option ' + (j.Layanan === l ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></div>' +
    '<div class="col-md-7"><label class="form-label">Petugas <span class="req">*</span></label><select class="form-select" name="IDTerapis"><option value="">— pilih —</option>' +
    ['FISIOTERAPIS', 'MASSEUR'].map(r => { const g = terapis.filter(s => s.Peran === r); return g.length ? '<optgroup label="' + esc(App.data.roles[r]) + '">' + g.map(s => '<option value="' + s.ID + '" ' + (j.IDTerapis === s.ID ? 'selected' : '') + '>' + esc(s.Nama) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select></div>' +
    '<div class="col-12"><label class="form-label">Lokasi</label><input class="form-control" name="Lokasi" maxlength="80" value="' + esc(j.Lokasi || '') + '"></div>' +
    '<div class="col-12"><label class="form-label">Untuk cabor</label><div class="form-check mb-1"><input class="form-check-input" type="checkbox" id="jfAll" ' + (sel.length ? '' : 'checked') + ' onchange="$(\'#jfCabor\').hidden=this.checked"><label class="form-check-label" for="jfAll">Semua cabor</label></div>' +
    '<div class="chips" id="jfCabor" ' + (sel.length ? '' : 'hidden') + '>' + App.data.cabor.map(c => '<label class="chip-check"><input type="checkbox" name="Cabor" value="' + esc(c) + '" ' + (sel.indexOf(c) > -1 ? 'checked' : '') + '><span>' + esc(c) + '</span></label>').join('') + '</div></div>' +
    '<div class="col-12"><label class="form-label">Catatan</label><input class="form-control" name="Catatan" maxlength="300" value="' + esc(j.Catatan || '') + '" placeholder="Mis. prioritas atlet pasca cedera"></div></form>',
    (id ? '<button class="btn btn-danger-soft me-auto" id="btnJfDel"><i class="bi bi-trash"></i> Hapus</button>' : '') + '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnJf">Simpan</button>', 'lg');
  $('#btnJf').onclick = () => {
    const f = $('#jfF'), d = Object.fromEntries(new FormData(f).entries());
    if (!d.JamMulai || !d.JamSelesai) return markInvalid(f.JamMulai, 'Isi jam mulai & selesai.');
    if (d.JamSelesai <= d.JamMulai) return markInvalid(f.JamSelesai, 'Jam selesai harus setelah jam mulai.');
    if (!d.IDTerapis) return markInvalid(f.IDTerapis, 'Pilih petugas.');
    const cab = $('#jfAll').checked ? ['SEMUA'] : $$('#jfCabor input:checked').map(x => x.value);
    if (!cab.length) { showToast('Pilih cabor', 'Centang minimal satu cabor atau pilih Semua cabor.', 'warning'); return; }
    const tgl = addDaysISO(w, HARI_PIKET.indexOf(d.Hari));
    const clash = App.data.jadwalFisio.find(x => x.ID !== id && x.Tanggal === tgl && x.IDTerapis === d.IDTerapis && x.JamMulai < d.JamSelesai && d.JamMulai < x.JamSelesai);
    const t = terapis.find(x => x.ID === d.IDTerapis);
    if (clash) return markInvalid(f.IDTerapis, t.Nama + ' sudah bertugas ' + clash.JamMulai + '–' + clash.JamSelesai + ' di hari ini.');
    delete d.Cabor;
    const payload = Object.assign({}, d, { ID: id || '', MingguMulai: w, TargetCabor: cab.join(', ') });
    closeModal();
    optimistic({ col: 'jadwalFisio', rec: Object.assign({}, payload, { ID: id || uid(), Tanggal: tgl, NamaTerapis: t.Nama, UpdatedAt: nowStamp() }), call: 'saveJadwalFisio', args: [payload] }).catch(() => {});
  };
  if (id) $('#btnJfDel').onclick = () => { closeModal(); const prev = Object.assign({}, j); removeLocal('jadwalFisio', id); rerender();
    apiT('deleteJadwalFisio', id).then(r => showToast('Dihapus', r.message, 'success')).catch(err => { upsertLocal('jadwalFisio', prev); rerender(); showToast('Gagal', err.message, 'danger'); }); };
}

function jfSalin() {
  const ke = jfWeek(), dari = addDaysISO(ke, -7), src = jfRows(dari);
  if (!src.length) { showToast('Tidak ada yang disalin', 'Minggu ' + jfPeriode(dari) + ' belum memiliki jadwal.', 'warning'); return; }
  confirmModal('Salin Jadwal', 'Salin <b>' + src.length + ' sesi</b> dari minggu ' + esc(jfPeriode(dari)) + ' ke minggu ' + esc(jfPeriode(ke)) + '? Sesi yang sudah ada tidak digandakan; Anda tetap bisa mengubahnya sebelum dikirim.', 'Salin Jadwal', () => {
    apiT('salinJadwalFisio', dari, ke).then(res => { (res.data || []).forEach(r => upsertLocal('jadwalFisio', r)); rerender(); showToast('Disalin', res.message, 'success'); })
      .catch(err => showToast('Gagal', err.message, 'danger'));
  });
}

function jfKirim() {
  const w = jfWeek(), rows = jfRows(w);
  const all = rows.some(j => j.TargetCabor === 'SEMUA');
  const cab = all ? App.data.cabor : App.data.cabor.filter(c => rows.some(j => (j.TargetCabor || '').split(',').map(s => s.trim()).indexOf(c) > -1));
  openModal('Kirim Jadwal ke Atlet & Pelatih', '<p class="mb-2">Jadwal minggu <b>' + esc(jfPeriode(w)) + '</b> (' + rows.length + ' sesi) akan dikirim ke email <b>atlet</b> dan <b>pelatih</b> di ' + cab.length + ' cabor:</p>' +
    '<div class="d-flex flex-wrap gap-1 mb-3">' + cab.map(c => '<span class="badge-x b-navy no-dot">' + esc(c) + '</span>').join('') + '</div>' +
    '<p class="small text-muted">Setiap cabor menerima satu email berisi sesi untuk cabornya saja. Alamat penerima dikirim tersembunyi (BCC).</p>' +
    '<label class="form-label" for="jfPesan">Pesan pembuka (opsional)</label><textarea class="form-control" id="jfPesan" rows="3" maxlength="1500" placeholder="Yth. Atlet dan Pelatih, berikut jadwal piket layanan medis minggu ini…"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnJfSend"><i class="bi bi-send"></i> Kirim Sekarang</button>');
  $('#btnJfSend').onclick = () => {
    const btn = $('#btnJfSend');
    btnBusy(btn, true, 'Mengirim…');
    apiT('kirimJadwalFisio', w, $('#jfPesan').value).then(res => {
      (res.data.rows || []).forEach(r => upsertLocal('jadwalFisio', r));
      closeModal(); rerender();
      const gagal = res.data.hasil.filter(h => !h.terkirim);
      showToast(res.data.total ? 'Jadwal terkirim' : 'Tidak terkirim', res.message + (gagal.length ? ' Dilewati: ' + gagal.map(h => h.cabor + ' (' + h.ket + ')').join(', ') + '.' : ''), res.data.total ? 'success' : 'warning');
    }).catch(err => { btnBusy(btn, false); showToast('Gagal mengirim', err.message, 'danger'); });
  };
}

function jfPrint() {
  const w = jfWeek(), rows = jfRows(w);
  const body = '<table><thead><tr><th>Hari / Tanggal</th><th>Jam</th><th>Layanan</th><th>Petugas</th><th>Lokasi</th><th>Untuk</th></tr></thead><tbody>' +
    rows.map(j => '<tr><td><b>' + esc(j.Hari) + '</b>, ' + fmtDate(j.Tanggal) + '</td><td>' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + '</td><td>' + esc(j.Layanan) + '</td><td>' + esc(j.NamaTerapis) + '</td><td>' + esc(j.Lokasi || '-') + '</td><td>' + esc(jfTargetLabel(j)) + '</td></tr>').join('') + '</tbody></table>';
  showPreview({ title: 'Jadwal Piket Fisioterapi', html: printDoc('Jadwal Piket Fisioterapi', jfPeriode(w), body, true) });
}

/** Kartu ringkas jadwal fisioterapi (dashboard atlet, pelatih, fisioterapis). */
function jfCard() {
  const w = mondayISO(todayISO()), today = todayISO();
  const rows = jfRows(w).filter(j => j.Tanggal >= today).slice(0, 5);
  return '<div class="card-x h-100"><div class="card-head"><i class="bi bi-calendar-heart text-danger"></i><h2 class="card-title-x">Jadwal Fisioterapi Minggu Ini</h2><button class="btn btn-sm btn-outline-x ms-auto" onclick="navigateTo(\'jfisio\')">Lihat</button></div><div class="card-pad py-2">' +
    (rows.length ? rows.map(j => '<div class="list-card px-0"><span class="ava ' + (j.Tanggal === today ? 'red' : '') + '"><i class="bi bi-activity"></i></span><div class="grow"><b>' + esc(j.Tanggal === today ? 'Hari ini' : j.Hari) + ' · ' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + '</b>' +
      '<div class="small text-muted">' + esc(j.Layanan) + ' · ' + esc(j.NamaTerapis) + (j.Lokasi ? ' · ' + esc(j.Lokasi) : '') + '</div></div></div>').join('')
      : '<p class="small text-muted my-2">Belum ada jadwal fisioterapi untuk sisa minggu ini.</p>') + '</div></div>';
}

// ════════════════════════════════════════════════════════════
// BAGIAN 26: GRAFIK PSIKOLOGI UNTUK ATLET & PELATIH (TANPA RINCIAN NILAI)
// Server hanya mengirim nilai relatif 0–100 dari hasil yang sudah dikunci psikolog.
// ════════════════════════════════════════════════════════════

function gpData() { return App.data.grafikPsiko || { hasil: [], rataPPLM: { PPI: {}, RESTQ: {} } }; }
function gpList(atletId, jenis) { return gpData().hasil.filter(p => p.IDAtlet === atletId && p.JenisTes === jenis); }
function gpLatest(atletId, jenis) { const l = gpList(atletId, jenis); return l[l.length - 1]; }
function gpAvgCabor(jenis) {
  const last = {};
  gpData().hasil.filter(p => p.JenisTes === jenis).forEach(p => last[p.IDAtlet] = p);
  const sum = {}, n = {};
  Object.values(last).forEach(p => Object.keys(p.Nilai).forEach(k => { sum[k] = (sum[k] || 0) + p.Nilai[k]; n[k] = (n[k] || 0) + 1; }));
  const o = {}; Object.keys(sum).forEach(k => o[k] = sum[k] / n[k]); return o;
}
const GP_NO_NUM = { tooltip: { enabled: false } };

function renderGrafik(el) {
  const pel = is('PELATIH');
  const list = activeAtlet();
  if (pel && (!App.ui.gpAtlet || !byId('atlet', App.ui.gpAtlet))) {
    const first = list.find(a => gpData().hasil.some(p => p.IDAtlet === a.ID));
    App.ui.gpAtlet = (first || list[0] || {}).ID || '';
  }
  const id = pel ? App.ui.gpAtlet : (App.data.atlet[0] || {}).ID;
  const nama = id ? atletName(id) : '';
  const ppi = id && gpLatest(id, 'PPI'), rq = id && gpLatest(id, 'RESTQ'), rqAll = id ? gpList(id, 'RESTQ') : [];
  const cmp = pel ? 'Rata-rata cabor ' + (App.user.Cabor || '') : 'Rata-rata PPLM';
  const tests = id ? gpData().hasil.filter(p => p.IDAtlet === id).slice().reverse() : [];
  el.innerHTML = pageHead('Asesmen Mental', 'Grafik Psikologi', pel ? 'Gambaran profil mental atlet cabor Anda dalam bentuk grafik.' : 'Gambaran profil mental Anda dari tes psikologi yang sudah divalidasi Psikolog.') +
    '<div class="notice notice-lock mb-3"><i class="bi bi-shield-lock"></i><div>Rincian nilai setiap komponen hanya dapat dilihat oleh <b>Psikolog</b> dan <b>Super Admin</b>. Grafik ditampilkan tanpa angka; untuk penjelasan hasil, hubungi Psikolog.</div></div>' +
    (pel ? '<div class="row g-2 mb-3"><div class="col-md-6"><label class="form-label" for="gpSel">Atlet</label>' + atletPicker('gpSel', id, 'App.ui.gpAtlet=this.value;renderSection(\'grafik\')') + '</div></div>' : '') +
    (!id ? emptyState('bi-link-45deg', 'Akun belum terhubung', 'Hubungi Super Admin PPLM.') :
      (!ppi && !rq ? emptyState('bi-graph-up', 'Belum ada grafik', (pel ? nama + ' belum' : 'Anda belum') + ' memiliki hasil tes yang dirilis. Grafik tampil setelah Psikolog memvalidasi hasil tes.') :
      '<div class="row g-3"><div class="col-lg-5"><div class="card-x card-pad h-100"><h3 class="card-title-x">Profil Mental (PPI)</h3><div class="small text-muted mb-2">' + (ppi ? 'Tes ' + fmtDate(ppi.TanggalTes, true) + ' · semakin ke luar semakin baik' : 'Belum ada hasil PPI') + '</div>' +
      '<div class="chart-box"><canvas id="gpPpi" role="img" aria-label="Grafik radar profil mental PPI ' + esc(nama) + '"></canvas></div></div></div>' +
      '<div class="col-lg-7"><div class="card-x card-pad h-100"><h3 class="card-title-x">Keseimbangan Stres & Pemulihan (RESTQ-52)</h3><div class="small text-muted mb-2">' + (rq ? 'Tes ' + fmtDate(rq.TanggalTes, true) + ' · ' : '') + 'Dimensi I & III: makin tinggi makin <b>perlu perhatian</b>. Dimensi II & IV: makin tinggi makin <b>baik</b>.</div>' +
      '<div class="chart-box lg"><canvas id="gpRestq" role="img" aria-label="Grafik RESTQ ' + esc(nama) + '"></canvas></div></div></div>' +
      '<div class="col-lg-7"><div class="card-x card-pad h-100"><h3 class="card-title-x">Tren Stres vs Pemulihan</h3><div class="small text-muted mb-2">' + (rqAll.length > 1 ? rqAll.length + ' kali tes RESTQ' : 'Tren tampil setelah minimal 2 kali tes RESTQ') + '</div><div class="chart-box sm"><canvas id="gpTrend" role="img" aria-label="Tren stres dan pemulihan"></canvas></div></div></div>' +
      '<div class="col-lg-5"><div class="card-x card-pad h-100"><h3 class="card-title-x mb-2">Riwayat Tes</h3>' + tests.map(p => '<div class="list-card px-0"><span class="badge-x ' + (p.JenisTes === 'PPI' ? 'b-navy' : 'b-info') + ' no-dot">' + esc(p.JenisTes) + '</span><div class="grow small">' + fmtDate(p.TanggalTes, true) + '</div><span class="small text-muted"><i class="bi bi-patch-check"></i> Divalidasi</span></div>').join('') + '</div></div></div>'));
  if (!id || !window.Chart) return;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark', navy = dark ? '#9DB8E6' : '#0B2545';
  const ref = (jenis) => pel ? gpAvgCabor(jenis) : (gpData().rataPPLM[jenis] || {});
  if ($('#gpPpi') && ppi) {
    const defs = App.data.instrumen.ppi, r = ref('PPI');
    App.charts.gpPpi = new Chart($('#gpPpi'), { type: 'radar', data: { labels: defs.map(d => d.label), datasets: [
      { label: pel ? nama : 'Saya', data: defs.map(d => ppi.Nilai[d.code] ?? null), borderColor: '#C8102E', backgroundColor: 'rgba(200,16,46,.18)', pointBackgroundColor: '#C8102E', borderWidth: 2.5 },
      { label: cmp, data: defs.map(d => r[d.code] ?? null), borderColor: navy, backgroundColor: 'rgba(11,37,69,.06)', pointBackgroundColor: navy, borderWidth: 2, borderDash: [5, 4] }] },
      options: { maintainAspectRatio: false, plugins: Object.assign({ legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } }, GP_NO_NUM),
        scales: { r: { min: 0, max: 100, ticks: { display: false, stepSize: 20 }, pointLabels: { font: { size: 11, weight: '600' } } } } } });
  }
  if ($('#gpRestq') && rq) {
    const defs = App.data.instrumen.restq, r = ref('RESTQ');
    const dims = ['I', 'II', 'III', 'IV'].map(d => ({ dim: d, n: defs.filter(x => x.dim === d).length }));
    App.charts.gpRestq = new Chart($('#gpRestq'), { type: 'line', data: { labels: defs.map(d => d.label), datasets: [
      { label: cmp, data: defs.map(d => r[d.code] ?? null), borderColor: dark ? '#E6EDF8' : '#111827', backgroundColor: dark ? '#E6EDF8' : '#111827', pointRadius: 3, borderWidth: 2, borderDash: [5, 4] },
      { label: pel ? nama : 'Saya', data: defs.map(d => rq.Nilai[d.code] ?? null), borderColor: '#C8102E', backgroundColor: '#C8102E', pointRadius: 4, borderWidth: 2.5 }] }, plugins: [restqDimPlugin],
      options: { maintainAspectRatio: false, restqDims: dims, layout: { padding: { top: 18 } }, spanGaps: true, plugins: Object.assign({ legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } }, GP_NO_NUM),
        scales: { y: { min: 0, max: 100, ticks: { display: false }, grid: { color: dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)' } }, x: { ticks: { maxRotation: 60, minRotation: 45, font: { size: 10.5 } }, grid: { display: false } } } } });
  }
  if ($('#gpTrend') && rqAll.length) {
    const defs = App.data.instrumen.restq;
    const mean = (n, ds) => { const v = defs.filter(d => ds.indexOf(d.dim) > -1).map(d => n[d.code]).filter(x => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    App.charts.gpTrend = new Chart($('#gpTrend'), { type: 'line', data: { labels: rqAll.map(p => fmtDate(p.TanggalTes)), datasets: [
      { label: 'Pemulihan (II & IV)', data: rqAll.map(p => mean(p.Nilai, ['II', 'IV'])), borderColor: navy, backgroundColor: navy, tension: .3, borderWidth: 2.5 },
      { label: 'Stres (I & III)', data: rqAll.map(p => mean(p.Nilai, ['I', 'III'])), borderColor: '#C8102E', backgroundColor: '#C8102E', tension: .3, borderWidth: 2.5 }] },
      options: { maintainAspectRatio: false, spanGaps: true, plugins: Object.assign({ legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } }, GP_NO_NUM), scales: { y: { min: 0, max: 100, ticks: { display: false } } } } });
  }
}

// ── Peta renderer section ──
const RENDERERS = {
  dashboard: renderDashboard, atlet: renderAtlet, profil: renderProfil, soap: renderSoap, terapi: renderTerapi, psikologi: renderPsikologi, tes: renderTes,
  inventaris: renderInventaris, jadwal: renderJadwal, laporan: renderLaporan, rekam: renderRekam, akun: renderAkun, arsip: renderArsip,
  pengaturan: renderPengaturan, notifikasi: renderNotifikasi, akunsaya: renderAkunsaya, absensi: renderAbsensi, broadcast: renderBroadcast, panduan: renderPanduan, jfisio: renderJfisio, grafik: renderGrafik
};

// ═══════════════ SI PPLM v2.4 ═══════════════

// ████████████████████████████████████████████████████████████
// ██  SI PPLM v2.1 — FRONTEND TAMBAHAN                 ██
// ██  Infrastruktur: saklar modul, menu, token, kamera,        ██
// ██  wajah, GPS, antrean offline, konsol owner, tautan tracer ██
// ████████████████████████████████████████████████████████████

// ════════════════════════════════════════════════════════════
// V2-1. STATE, SAKLAR MODUL & UTILITAS
// ════════════════════════════════════════════════════════════

App.c2 = { riwayat: {}, logbook: {}, monitor: null, dash: null, bioList: null, verif: null, foto: {}, layanan: null, layBulan: {} };
App.ingat = store.get('ingat', true);
const CDN = {
  faceapi: ['https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/dist/face-api.js', 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/dist/face-api.js'],
  faceModels: ['https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/', 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/'],
  leafletJs: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',
  leafletCss: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',
  xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
};
const V2 = () => App.data.v2 || { flags: {}, acc2: {}, venues: [], presensiCfg: {}, presensiHariIni: [], izin: [], antrean: {} };
const a2 = () => V2().acc2 || {};
function modS(k) { const f = (V2().flags || {})[k]; return f ? f.s : 'AKTIF'; }
function modOk(k) { const s = modS(k); return s === 'AKTIF' || s === 'TERSEMBUNYI' || s === 'PERAWATAN'; }
function subOk(k) { const f = (V2().flags || {})[k]; return !f || f.s === 'YA'; }
function pill(cls, icon, text) { return '<span class="pill ' + cls + '"><i class="bi ' + icon + '"></i>' + esc(text) + '</span>'; }
function presPill(s) {
  return { VALID: pill('p-ok', 'bi-check-circle-fill', 'Valid'), PERLU_TINJAU: pill('p-warn', 'bi-hourglass-split', 'Perlu ditinjau'),
    DITOLAK: pill('p-bad', 'bi-x-octagon-fill', 'Ditolak'), MENUNGGU: pill('p-warn', 'bi-hourglass-split', 'Menunggu'),
    DISETUJUI: pill('p-ok', 'bi-check-circle-fill', 'Disetujui'), DIBATALKAN: pill('p-mute', 'bi-slash-circle', 'Dibatalkan'),
    TERVERIFIKASI: pill('p-ok', 'bi-patch-check-fill', 'Terverifikasi'), AKTIF: pill('p-ok', 'bi-check-circle-fill', 'Aktif'),
    BELUM: pill('p-mute', 'bi-dash-circle', 'Belum ada'), DRAF: pill('p-mute', 'bi-pencil', 'Draf'), DIBUKA: pill('p-info', 'bi-broadcast', 'Dibuka'),
    DITUTUP: pill('p-mute', 'bi-lock', 'Ditutup'), OFFLINE: pill('p-info', 'bi-wifi-off', 'Offline'),
    DILAYANI: pill('p-info', 'bi-person-workspace', 'Sedang dilayani'), SELESAI: pill('p-ok', 'bi-check2-all', 'Selesai'),
    BATAL: pill('p-mute', 'bi-slash-circle', 'Dibatalkan'), TIDAK_HADIR: pill('p-bad', 'bi-person-x', 'Tidak hadir') }[s] || pill('p-mute', 'bi-dot', s || '-');
}
function skorCls(v) { v = Number(v); return !v ? 'text-muted' : v >= 85 ? 'text-success' : v >= (V2().presensiCfg.ambang || 65) ? 'text-warning' : 'text-danger'; }
function ymNow() { return todayISO().substring(0, 7); }
function ymLabel(ym) { const p = ym.split('-'); return BULAN_PANJANG[Number(p[1]) - 1] + ' ' + p[0]; }
function ymOptions(sel, n) {
  const out = [], d = new Date();
  for (let i = 0; i < (n || 18); i++) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); const v = x.getFullYear() + '-' + pad(x.getMonth() + 1);
    out.push('<option value="' + v + '" ' + (v === sel ? 'selected' : '') + '>' + ymLabel(v) + (i === 0 ? ' (berjalan)' : '') + '</option>'); }
  return out.join('');
}
function skeleton(n) { return '<div class="d-flex flex-column gap-3">' + Array.from({ length: n || 3 }, () => '<div class="skel-card"><div class="skel-line mb-2" style="width:40%"></div><div class="skel-line mb-2"></div><div class="skel-line" style="width:70%"></div></div>').join('') + '</div>'; }
function devId() { let d = store.get('devId', ''); if (!d) { d = 'dv-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); store.set('devId', d); } return d; }
function isNetErr(e) { return !navigator.onLine || /sibuk|too many|simultaneous|invoked too many|network|connection|jaringan|failed|timeout|HTTP 0/i.test(String(e && e.message || e)); }
function hari(s) { const d = new Date(s + 'T00:00:00'); return HARI[d.getDay()]; }
function jam5(s) { return s ? String(s).substring(0, 5) : '—'; }

// ── Penyimpanan token: "Ingat saya" → bertahan setelah browser ditutup ──
function tokenLoad() { return sess.get('token') || store.get('token', null); }
function tokenSave(t) { if (App.ingat) { store.set('token', t); sess.del('token'); } else { sess.set('token', t); store.del('token'); } }
function tokenClearAsli_() { sess.del('token'); store.del('token'); }

// ── Pemuat pustaka eksternal sesuai kebutuhan (lazy) ──
const _loaded = {};
function loadScript(urls) {
  urls = [].concat(urls);
  const key = urls[0];
  if (_loaded[key]) return _loaded[key];
  _loaded[key] = new Promise((res, rej) => {
    const tryAt = i => {
      if (i >= urls.length) { delete _loaded[key]; return rej(new Error('Gagal memuat pustaka: ' + key)); }
      const s = document.createElement('script'); s.src = urls[i]; s.async = true;
      s.onload = () => res(urls[i]); s.onerror = () => { s.remove(); tryAt(i + 1); };
      document.head.appendChild(s);
    };
    tryAt(0);
  });
  return _loaded[key];
}
function loadCss(url) { if (_loaded[url]) return; _loaded[url] = 1; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.appendChild(l); }
function readFileB64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Gagal membaca berkas.')); r.readAsDataURL(file); }); }
/** Kompres gambar di HP (±100–150 KB) sebelum dikirim — PRD 9.2 langkah 2. */
function compressImage(src, maxDim, q) {
  return new Promise((res, rej) => {
    const draw = img => {
      const s = Math.min(1, (maxDim || 640) / Math.max(img.width || img.videoWidth, img.height || img.videoHeight));
      const w = Math.round((img.width || img.videoWidth) * s), h = Math.round((img.height || img.videoHeight) * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      res(c.toDataURL('image/jpeg', q || 0.72));
    };
    if (src instanceof HTMLCanvasElement || src instanceof HTMLVideoElement) return draw(src);
    const img = new Image(); img.onload = () => draw(img); img.onerror = () => rej(new Error('Gambar tidak dapat dibaca.'));
    img.src = typeof src === 'string' ? src : URL.createObjectURL(src);
  });
}
async function fileToPayload(file, isImage) {
  if (!file) return null;
  if (file.size > 8 * 1048576 && !(isImage && /^image\//.test(file.type))) throw new Error('Ukuran berkas maksimal 8 MB.');
  if (/^image\//.test(file.type)) return { name: file.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data: await compressImage(file, 1400, 0.8) };
  if (file.type !== 'application/pdf') throw new Error('Format berkas harus PDF atau gambar.');
  return { name: file.name, mime: file.type, data: await readFileB64(file) };
}

// ════════════════════════════════════════════════════════════
// V2-2. MENU PER PERAN + SAKLAR MODUL (menu hilang / perawatan)
// ════════════════════════════════════════════════════════════

const SEC_MOD = { presensi: 'mod.presensi', monitor: 'mod.presensi', validasi: 'mod.presensi', riwayat: 'mod.presensi', logbook: 'mod.logbook', logadmin: 'mod.logbook',
  izin: 'mod.izin', izinadmin: 'mod.izin', soap: 'mod.medis', rekam: 'mod.medis', terapi: 'mod.terapi', psikologi: 'mod.psikologi', tes: 'mod.psikologi', grafik: 'mod.psikologi',
  inventaris: 'mod.inventaris', jadwal: 'mod.jadwal', jfisio: 'mod.jadwal', tracer: 'mod.tracer', tracerAdmin: 'mod.tracer', biodata: 'mod.biodata', verifikasi: 'mod.biodata',
  laporan: 'mod.laporan', absensi: 'mod.laporan', pengaturan: 'mod.pengaturan', venue: 'mod.pengaturan',
  layanan: 'mod.layanan', antrean: 'mod.layanan', tracerBantu: 'mod.tracer' };
const M = (s, i, l) => [s, i, l];
const MENU2 = {
  SUPERADMIN: [M('dashboard', 'bi-grid-1x2', 'Dashboard'), M('-', '', 'Operasional'), M('monitor', 'bi-broadcast-pin', 'Presensi Real-time'), M('logadmin', 'bi-journal-medical', 'Logbook Kunjungan'),
    M('antrean', 'bi-hospital', 'Antrean Layanan Medis'), M('izinadmin', 'bi-envelope-paper', 'Izin & Sakit'), M('-', '', 'Layanan Medis'), M('atlet', 'bi-people', 'Atlet 360°'), M('psikologi', 'bi-clipboard2-pulse', 'Psikologi'),
    M('absensi', 'bi-calendar2-check', 'Kunjungan Layanan'), M('inventaris', 'bi-box-seam', 'Inventaris & Farmasi'), M('jadwal', 'bi-calendar-week', 'Jadwal Piket'), M('jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'),
    M('-', '', 'Pembinaan'), M('verifikasi', 'bi-person-vcard', 'Biodata & Verifikasi'), M('tracerAdmin', 'bi-signpost-split', 'Tracer Study'), M('impor', 'bi-cloud-arrow-up', 'Impor Massal'),
    M('laporan', 'bi-bar-chart-line', 'Laporan & Ekspor'), M('-', '', 'Sistem'), M('akun', 'bi-person-check', 'Akun & Peran'), M('venue', 'bi-geo-alt', 'Venue & Geofence'),
    M('broadcast', 'bi-megaphone', 'Info ke Pelatih'), M('arsip', 'bi-archive', 'Arsip & Audit'), M('logowner', 'bi-shield-check', 'Log Pengembang'), M('pengaturan', 'bi-gear', 'Pengaturan Institusi'),
    M('-', '', 'Pribadi'), M('presensi', 'bi-person-bounding-box', 'Presensi Saya'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  PIMPINAN: [M('dashboard', 'bi-grid-1x2', 'Dashboard Eksekutif'), M('monitor', 'bi-broadcast-pin', 'Presensi Real-time'), M('antrean', 'bi-hospital', 'Layanan Medis'), M('logadmin', 'bi-journal-medical', 'Logbook Kunjungan'),
    M('izinadmin', 'bi-envelope-paper', 'Izin & Sakit'), M('atlet', 'bi-people', 'Data Atlet'), M('verifikasi', 'bi-person-vcard', 'Direktori Biodata'), M('tracerAdmin', 'bi-signpost-split', 'Tracer Study'),
    M('laporan', 'bi-bar-chart-line', 'Laporan'), M('biodata', 'bi-person-badge', 'Profil Saya'), M('panduan', 'bi-question-circle', 'Panduan')],
  PENGAWAS: [M('dashboard', 'bi-grid-1x2', 'Dashboard'), M('monitor', 'bi-broadcast-pin', 'Presensi Real-time'), M('antrean', 'bi-hospital', 'Layanan Medis'), M('logadmin', 'bi-journal-medical', 'Logbook Kunjungan'),
    M('izinadmin', 'bi-envelope-paper', 'Izin & Sakit'), M('atlet', 'bi-people', 'Data Atlet'), M('verifikasi', 'bi-person-vcard', 'Direktori Biodata'), M('-', '', 'Lapangan'),
    M('presensi', 'bi-person-bounding-box', 'Presensi Saya'), M('logbook', 'bi-journal-plus', 'Isi Logbook'), M('riwayat', 'bi-clock-history', 'Riwayat Saya'), M('izin', 'bi-calendar-x', 'Ajukan Izin'),
    M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  KEUANGAN: [M('dashboard', 'bi-grid-1x2', 'Beranda'), M('verifikasi', 'bi-bank', 'Verifikasi Rekening'), M('presensi', 'bi-person-bounding-box', 'Presensi'), M('riwayat', 'bi-clock-history', 'Riwayat'),
    M('izin', 'bi-calendar-x', 'Izin & Sakit'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  PENDUKUNG: [M('dashboard', 'bi-house', 'Beranda'), M('presensi', 'bi-person-bounding-box', 'Presensi'), M('logbook', 'bi-journal-plus', 'Logbook'), M('riwayat', 'bi-clock-history', 'Riwayat'),
    M('izin', 'bi-calendar-x', 'Izin & Sakit'), M('atlet', 'bi-people', 'Data Atlet'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  ATLET: [M('dashboard', 'bi-house', 'Beranda'), M('presensi', 'bi-person-bounding-box', 'Presensi Latihan'), M('layanan', 'bi-hospital', 'Presensi Layanan Medis'), M('riwayat', 'bi-clock-history', 'Riwayat'), M('izin', 'bi-calendar-x', 'Izin & Sakit'),
    M('rekam', 'bi-heart-pulse', 'Kesehatan Saya'), M('tes', 'bi-ui-checks', 'Tes Psikologi'), M('grafik', 'bi-graph-up-arrow', 'Grafik Psikologi'), M('jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'),
    M('tracer', 'bi-signpost-split', 'Tracer Study'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  ALUMNI: [M('dashboard', 'bi-house', 'Beranda'), M('tracer', 'bi-signpost-split', 'Tracer Study'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')]
};
// v2.1 — peran tambahan
Object.assign(MENU2, {
  SC: [M('dashboard', 'bi-house', 'Beranda'), M('presensi', 'bi-person-bounding-box', 'Presensi Latihan'), M('layanan', 'bi-hospital', 'Presensi Layanan Medis'),
    M('logbook', 'bi-journal-plus', 'Logbook S&C'), M('atlet', 'bi-people', 'Data & Kelaikan Atlet'), M('jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'),
    M('riwayat', 'bi-clock-history', 'Riwayat'), M('izin', 'bi-calendar-x', 'Izin & Sakit'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  MONITORING: [M('dashboard', 'bi-grid-1x2', 'Dashboard Monitoring'), M('-', '', 'Pemantauan'), M('monitor', 'bi-broadcast-pin', 'Presensi Real-time'),
    M('antrean', 'bi-hospital', 'Layanan Medis'), M('logadmin', 'bi-journal-medical', 'Logbook Kunjungan'), M('izinadmin', 'bi-envelope-paper', 'Izin & Sakit'),
    M('atlet', 'bi-people', 'Data Atlet'), M('tracerAdmin', 'bi-signpost-split', 'Tracer Study'), M('laporan', 'bi-bar-chart-line', 'Laporan'),
    M('-', '', 'Lapangan'), M('presensi', 'bi-person-bounding-box', 'Presensi Saya'), M('layanan', 'bi-clipboard2-plus', 'Dampingi Layanan Medis'),
    M('logbook', 'bi-journal-plus', 'Logbook Monitoring'), M('riwayat', 'bi-clock-history', 'Riwayat'), M('izin', 'bi-calendar-x', 'Ajukan Izin'),
    M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  KOORDINATOR: [M('dashboard', 'bi-grid-1x2', 'Dashboard Manajemen'), M('-', '', 'Operasional'), M('monitor', 'bi-broadcast-pin', 'Presensi Real-time'),
    M('antrean', 'bi-hospital', 'Layanan Medis'), M('logadmin', 'bi-journal-medical', 'Logbook Kunjungan'), M('izinadmin', 'bi-envelope-paper', 'Persetujuan Izin'),
    M('-', '', 'Pembinaan'), M('atlet', 'bi-people', 'Data Atlet'), M('verifikasi', 'bi-person-vcard', 'Direktori Biodata'), M('tracerAdmin', 'bi-signpost-split', 'Tracer Study'),
    M('laporan', 'bi-bar-chart-line', 'Laporan & Ekspor'), M('-', '', 'Pribadi'), M('presensi', 'bi-person-bounding-box', 'Presensi Saya'), M('logbook', 'bi-journal-plus', 'Logbook'),
    M('riwayat', 'bi-clock-history', 'Riwayat'), M('izin', 'bi-calendar-x', 'Ajukan Izin'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')],
  DINAS: [M('dashboard', 'bi-grid-1x2', 'Dashboard Program'), M('monitor', 'bi-broadcast-pin', 'Presensi Real-time'), M('antrean', 'bi-hospital', 'Layanan Medis'),
    M('logadmin', 'bi-journal-medical', 'Logbook Kunjungan'), M('izinadmin', 'bi-envelope-paper', 'Izin & Sakit'), M('atlet', 'bi-people', 'Data Atlet'),
    M('verifikasi', 'bi-person-vcard', 'Direktori Biodata'), M('tracerAdmin', 'bi-signpost-split', 'Tracer Study'), M('laporan', 'bi-bar-chart-line', 'Laporan'),
    M('biodata', 'bi-person-badge', 'Profil Saya'), M('panduan', 'bi-question-circle', 'Panduan')]
});
// Staf medis: menu lapangan v2 + menu klinis v1.2
['DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG'].forEach(r => {
  const klinis = (MENU[r] || []).filter(m => ['dashboard', 'panduan'].indexOf(m[0]) < 0);
  MENU2[r] = [M('dashboard', 'bi-house', 'Beranda'), M('antrean', 'bi-hospital', 'Antrean Layanan'), M('presensi', 'bi-person-bounding-box', 'Presensi'), M('logbook', 'bi-journal-plus', 'Logbook'), M('riwayat', 'bi-clock-history', 'Riwayat'),
    M('izin', 'bi-calendar-x', 'Izin & Sakit'), M('-', '', 'Layanan Klinis')].concat(klinis).concat([M('-', '', 'Pribadi'), M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('panduan', 'bi-question-circle', 'Panduan')]);
});
MENU2.PELATIH = [M('dashboard', 'bi-grid-1x2', 'Dashboard Cabor'), M('presensi', 'bi-person-bounding-box', 'Presensi Saya'), M('layanan', 'bi-hospital', 'Dampingi Layanan Medis'),
  M('monitor', 'bi-broadcast-pin', 'Kehadiran Cabor'), M('antrean', 'bi-clipboard2-pulse', 'Layanan Medis Cabor'),
  M('izinadmin', 'bi-envelope-paper', 'Izin Atlet'), M('logadmin', 'bi-journal-medical', 'Kunjungan Tim Medis'), M('atlet', 'bi-people', 'Atlet Cabor Saya'),
  M('laporan', 'bi-bar-chart-line', 'Rekap Kesehatan'), M('grafik', 'bi-graph-up-arrow', 'Grafik Psikologi'), M('jfisio', 'bi-calendar-heart', 'Jadwal Fisioterapi'),
  M('tracerAdmin', 'bi-signpost-split', 'Alumni Cabor'), M('-', '', 'Pribadi'), M('riwayat', 'bi-clock-history', 'Riwayat'), M('izin', 'bi-calendar-x', 'Ajukan Izin'),
  M('biodata', 'bi-person-badge', 'Profil & Biodata'), M('notifikasi', 'bi-bell', 'Notifikasi'), M('panduan', 'bi-question-circle', 'Panduan')];
// v2.2 — menu tambahan disisipkan setelah menu tertentu (tanpa menulis ulang daftar menu)
function sisipMenu(peran, setelah, items) {
  const l = MENU2[peran]; if (!l) return;
  items.forEach(it => { const ada = l.findIndex(m => m[0] === it[0]); if (ada > -1) { l[ada] = it; return; } });
  const baru = items.filter(it => !l.some(m => m[0] === it[0]));
  const i = l.findIndex(m => m[0] === setelah);
  l.splice(i > -1 ? i + 1 : l.length, 0, ...baru);
}
const MREKAP = M('rekapPres', 'bi-file-earmark-bar-graph', 'Rekap Presensi'), MTES = M('tesKes', 'bi-clipboard2-data', 'Tes Kesehatan');
sisipMenu('SUPERADMIN', 'monitor', [MREKAP]); sisipMenu('SUPERADMIN', 'absensi', [MTES]);
sisipMenu('SUPERADMIN', 'akun', [M('aksesAkun', 'bi-ui-checks-grid', 'Akses Modul per Akun')]);
sisipMenu('MONITORING', 'monitor', [MREKAP]); sisipMenu('MONITORING', 'antrean', [M('tesKes', 'bi-clipboard2-data', 'Input Tes Kesehatan')]);
sisipMenu('MONITORING', 'atlet', [M('verifikasi', 'bi-person-vcard', 'Biodata Lengkap')]); sisipMenu('MONITORING', 'tracerAdmin', [M('venue', 'bi-geo-alt', 'Lokasi Latihan')]);
sisipMenu('KOORDINATOR', 'monitor', [MREKAP]); sisipMenu('KOORDINATOR', 'antrean', [MTES]);
sisipMenu('KOORDINATOR', 'verifikasi', [M('verifikasi', 'bi-person-vcard', 'Biodata Lengkap')]);
['PIMPINAN', 'DINAS', 'PENGAWAS'].forEach(r => { sisipMenu(r, 'monitor', [MREKAP]); sisipMenu(r, 'antrean', [MTES]); });
sisipMenu('PELATIH', 'monitor', [M('rekapPres', 'bi-file-earmark-bar-graph', 'Rekap Presensi Cabor')]); sisipMenu('PELATIH', 'laporan', [M('tesKes', 'bi-clipboard2-data', 'Tes Kesehatan Cabor')]);
sisipMenu('SC', 'atlet', [MTES]);
sisipMenu('ATLET', 'rekam', [M('tesKes', 'bi-clipboard2-data', 'Hasil Tes Kesehatan')]);
sisipMenu('DOKTER', 'antrean', [M('tesKes', 'bi-clipboard2-data', 'Tes Kesehatan & Verifikasi')]); sisipMenu('FISIOTERAPIS', 'antrean', [MTES]);
Object.assign(SEC_MOD, { rekapPres: 'mod.presensi', tesKes: 'mod.teskes' });
EXTRA_SECTIONS.push('validasi', 'bioDetail', 'tracerBantu');

const SEC_SUB = {};
function menuFor(r) {
  const items = (MENU2[r] || MENU[r] || []).filter(m => {
    if (m[0] === '-') return true;
    if (SEC_SUB[m[0]] && !subOk(SEC_SUB[m[0]])) return false;
    const k = SEC_MOD[m[0]];
    if (!k) return true;
    const s = modS(k);
    return s === 'AKTIF' || s === 'PERAWATAN';
  }).map(m => m.concat([SEC_MOD[m[0]] && modS(SEC_MOD[m[0]]) === 'PERAWATAN']));
  return items.filter((m, i) => m[0] !== '-' || (items[i + 1] && items[i + 1][0] !== '-'));
}
function bottomFor(items) {
  const field = ['ATLET', 'PENDUKUNG', 'DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG', 'KEUANGAN', 'SC'].indexOf(role()) > -1;
  const has = k => items.some(m => m[0] === k);
  let want = field ? ['dashboard', 'presensi', a2().logW ? 'logbook' : 'riwayat', 'biodata'] : null;
  if (is('ATLET') && has('layanan')) want = ['dashboard', 'presensi', 'layanan', 'biodata'];
  if (is('SC') && has('layanan')) want = ['dashboard', 'presensi', 'layanan', 'logbook'];
  if (['DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG'].indexOf(role()) > -1 && has('antrean')) want = ['dashboard', 'antrean', 'presensi', 'logbook'];
  if (is('MONITORING')) want = ['dashboard', 'monitor', 'antrean', 'layanan'];
  const pick = want ? want.map(s => items.find(m => m[0] === s)).filter(x => x) : items.filter(m => m[0] !== '-').slice(0, 4);
  return pick.map(m => [m[0], m[1], { dashboard: 'Beranda', presensi: 'Presensi', logbook: 'Logbook', riwayat: 'Riwayat', biodata: 'Profil', layanan: 'Layanan',
    antrean: 'Antrean', monitor: 'Kehadiran' }[m[0]] || m[2]]);
}
function secMaint(sec) { const k = SEC_MOD[sec]; return !!k && modS(k) === 'PERAWATAN'; }
function renderMaintSection(el) {
  el.innerHTML = '<div class="maint-wrap" style="min-height:50vh"><div><div class="ico"><i class="bi bi-cone-striped"></i></div><h2 class="page-title">Modul sedang dalam perawatan</h2>' +
    '<p class="text-muted mt-2">Pengembang sedang melakukan pemeliharaan pada modul ini. Data Anda tetap aman. Silakan coba beberapa saat lagi.</p>' +
    '<button class="btn btn-navy mt-2" onclick="navigateTo(\'dashboard\')"><i class="bi bi-house"></i> Kembali ke Beranda</button></div></div>';
}
function navBadgeV2(sec) {
  const q = V2().antrean || {};
  if (sec === 'monitor') return q.validasi || 0;
  if (sec === 'izinadmin') return q.izin || 0;
  if (sec === 'verifikasi') return q.verifikasi || 0;
  if (sec === 'riwayat' || sec === 'presensi') return antrean().length;
  if (sec === 'antrean') return (q.layanan || 0) + (q.layananTinjau || 0);
  if (sec === 'instruksi') return is('ATLET') ? 0 : (q.instruksi || 0);
  if (sec === 'layanan') return (V2().layananHariIni || []).filter(r => r.StatusLayanan === 'MENUNGGU' && (r.IDAkunPasien === App.user.ID || r.IDPendamping === App.user.ID)).length;
  return 0;
}

// ════════════════════════════════════════════════════════════
// V2-3. BOOTSTRAP v2, PENGUMUMAN, TAHUN BERJALAN, MODE PERAWATAN
// ════════════════════════════════════════════════════════════

function onBootstrapV2(d) {
  App.data.v2 = d.v2 || null;
  App.data.roles = d.roles || App.data.roles;
  renderAnnouncement();
  fillYearChip();
  setTimeout(flushAntrean, 1500);
  setTimeout(tawarkanPasang, 4000);
}
function renderAnnouncement() {
  const box = $('#annBanner');
  if (!box) return;
  const p = V2().pengumuman, lic = V2().lisensi || {};
  const msgs = [];
  if (p && p.teks && store.get('annTutup', '') !== p.teks) msgs.push('<div class="ann-banner ' + esc(p.tipe || 'info') + '"><i class="bi bi-megaphone"></i><div>' + esc(p.teks) +
    '</div><button aria-label="Tutup pengumuman" onclick="store.set(\'annTutup\',' + esc(JSON.stringify(p.teks)).replace(/"/g, '&quot;') + ');this.parentElement.remove()">&times;</button></div>');
  if (lic.status === 'TENGGANG' && is('SUPERADMIN')) msgs.push('<div class="ann-banner peringatan"><i class="bi bi-exclamation-triangle"></i><div>Lisensi aplikasi telah berakhir dan berada dalam masa tenggang. Hubungi pengembang untuk perpanjangan.</div></div>');
  if (lic.status === 'KEDALUWARSA') msgs.push('<div class="ann-banner penting"><i class="bi bi-lock"></i><div>Lisensi berakhir — aplikasi dalam <b>mode baca saja</b>. Ekspor data tetap tersedia.</div></div>');
  box.innerHTML = msgs.join('');
}
function fillYearChip() {
  const sel = $('#yearSel');
  if (!sel) return;
  const y = new Date().getFullYear(), cur = App.ui.tahun || y;
  sel.innerHTML = [y, y - 1, y - 2].map(v => '<option value="' + v + '" ' + (v === Number(cur) ? 'selected' : '') + '>' + v + '</option>').join('');
  $('#yearTag').textContent = Number(cur) === y ? 'berjalan' : 'arsip';
  $('#yearTag').className = 'tag' + (Number(cur) === y ? '' : ' bg-secondary-subtle');
}
function onYearChange(v) {
  App.ui.tahun = Number(v);
  const y = new Date().getFullYear();
  App.ui.ymSel = Number(v) === y ? ymNow() : v + '-12';
  fillYearChip();
  if (Number(v) !== y) showToast('Mode arsip ' + v, 'Data tahun lalu bersifat hanya baca.', 'info');
  rerender();
}
function archiveBanner(ym) {
  return ym && ym < ymNow() ? '<div class="archive-banner"><i class="bi bi-archive"></i> Anda melihat arsip <b>' + esc(ymLabel(ym)) + '</b> — hanya baca.</div>' : '';
}
function showMaint(msg) {
  stopCamera();
  showView('view-maint');
  $('#maintMsg').textContent = msg || 'Sistem sedang dalam pemeliharaan.';
}

// ════════════════════════════════════════════════════════════
// V2-4. KAMERA LANGSUNG & MESIN WAJAH (face-api, di browser)
// ════════════════════════════════════════════════════════════

const Cam = { stream: null, video: null, loop: null, faceOk: false, lastScore: 0 };
const Face = { ready: false, loading: null, err: '' };

/** Muat model wajah dari CDN sekali saja (±6 MB, tersimpan di cache browser). */
function loadFace() {
  if (Face.ready) return Promise.resolve(true);
  if (Face.loading) return Face.loading;
  Face.loading = loadScript(CDN.faceapi).then(async () => {
    const fa = window.faceapi;
    if (!fa) throw new Error('Pustaka wajah tidak tersedia.');
    let lastErr;
    for (const base of CDN.faceModels) {
      try {
        await fa.nets.tinyFaceDetector.loadFromUri(base);
        await fa.nets.faceLandmark68Net.loadFromUri(base);
        await fa.nets.faceRecognitionNet.loadFromUri(base);
        Face.ready = true; return true;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Model wajah gagal dimuat.');
  }).catch(e => { Face.err = e.message; Face.loading = null; throw e; });
  return Face.loading;
}
function faceOpts() { return new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }); }
/** Hitung deskriptor 128-D dari kanvas/gambar. Server yang membandingkan dengan acuan. */
async function faceDescriptor(input) {
  if (!Face.ready) return null;
  const r = await faceapi.detectSingleFace(input, faceOpts()).withFaceLandmarks().withFaceDescriptor();
  return r ? { descriptor: Array.from(r.descriptor).map(x => Math.round(x * 10000) / 10000), score: Math.round(r.detection.score * 100) } : null;
}

/**
 * Pasang kamera depan pada elemen .cam-box.
 * Hanya siaran langsung (getUserMedia) — tidak menerima unggahan galeri.
 */
async function startCamera(boxSel, opts) {
  opts = opts || {};
  stopCamera();
  const box = $(boxSel);
  if (!box) return false;
  box.innerHTML = '<div class="cam-msg"><div><i class="bi bi-camera-video"></i>Menyalakan kamera…</div></div>';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camFallback(box, 'Peramban tidak mendukung kamera langsung.'); return false; }
  try {
    Cam.stream = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: opts.facing || 'user' }, opts.penuh ? { width: { ideal: 1280 }, height: { ideal: 720 } } : { width: { ideal: 720 }, height: { ideal: 960 } }), audio: false });
  } catch (e) {
    camFallback(box, /denied|NotAllowed/i.test(e.name + e.message) ? 'Izin kamera ditolak. Aktifkan izin kamera untuk situs ini di pengaturan browser.' : 'Kamera tidak dapat dibuka (' + e.name + ').');
    return false;
  }
  box.innerHTML = '<video autoplay playsinline muted></video><div class="cam-oval" id="camOval"></div><div class="cam-corner"></div>' +
    '<div class="cam-top"><span class="cam-chip"><span class="dot"></span>Kamera langsung</span><span class="cam-chip" id="camFaceChip"><i class="bi bi-hourglass-split"></i> Memuat pengenal wajah…</span></div>' +
    '<div class="cam-bottom"><span class="cam-chip" id="camHint">Posisikan wajah di dalam oval · tempat terang</span></div>';
  Cam.video = $('video', box);
  Cam.video.srcObject = Cam.stream;
  Cam.box = box;
  const needFace = subOk('sub.wajah') && opts.face !== false;
  if (needFace) {
    loadFace().then(() => { if (Cam.stream) faceLoop(); }).catch(() => {
      const c = $('#camFaceChip'); if (c) c.innerHTML = '<i class="bi bi-exclamation-triangle"></i> Pengenal wajah offline';
    });
  } else { const c = $('#camFaceChip'); if (c) c.remove(); }
  return true;
}
function faceLoop() {
  clearInterval(Cam.loop);
  const chip = $('#camFaceChip');
  if (chip) chip.innerHTML = '<i class="bi bi-person-bounding-box"></i> Mencari wajah…';
  Cam.loop = setInterval(async () => {
    if (!Cam.video || Cam.video.readyState < 2 || document.hidden) return;
    try {
      const d = await faceapi.detectSingleFace(Cam.video, faceOpts());
      const ov = $('#camOval'), ch = $('#camFaceChip');
      Cam.faceOk = !!d && d.score > 0.6;
      Cam.lastScore = d ? Math.round(d.score * 100) : 0;
      if (ov) ov.className = 'cam-oval ' + (Cam.faceOk ? 'ok' : d ? 'bad' : '');
      if (ch) ch.innerHTML = Cam.faceOk ? '<i class="bi bi-check-circle-fill text-success"></i> Wajah terdeteksi' : d ? '<i class="bi bi-brightness-high"></i> Perjelas wajah' : '<i class="bi bi-person-bounding-box"></i> Wajah belum terlihat';
    } catch (e) {}
  }, 450);
}
function stopCamera() {
  clearInterval(Cam.loop); Cam.loop = null;
  if (Cam.stream) Cam.stream.getTracks().forEach(t => t.stop());
  Cam.stream = null; Cam.video = null; Cam.faceOk = false;
}
/** Jika kamera langsung gagal: kamera bawaan HP (input capture) — ditandai untuk ditinjau. */
function camFallback(box, msg) {
  box.innerHTML = '<div class="cam-msg"><div><i class="bi bi-camera-video-off"></i><b class="d-block text-white mb-1">Kamera langsung tidak tersedia</b>' + esc(msg) +
    '<label class="btn btn-orange mt-3"><i class="bi bi-camera"></i> Ambil foto dengan kamera HP<input type="file" accept="image/*" capture="user" hidden onchange="camFromInput(this)"></label>' +
    '<div class="small mt-2" style="color:#94A3B8">Foto dari kamera bawaan akan ditinjau pengawas.</div></div></div>';
  Cam.fallback = null;
}
async function camFromInput(inp) {
  const f = inp.files[0];
  if (!f) return;
  try {
    const url = await compressImage(f, 640, 0.75);
    Cam.fallback = url;
    const box = inp.closest('.cam-box');
    box.innerHTML = '<img class="snap" src="' + url + '" alt="Foto presensi"><div class="cam-top"><span class="cam-chip"><i class="bi bi-camera"></i> Foto kamera HP</span></div>' +
      '<div class="cam-bottom"><label class="cam-chip" style="cursor:pointer"><i class="bi bi-arrow-repeat"></i> Ulangi<input type="file" accept="image/*" capture="user" hidden onchange="camFromInput(this)"></label></div>';
  } catch (e) { showToast('Foto gagal', e.message, 'danger'); }
}
/** Ambil foto + deskriptor wajah sekaligus. */
async function captureFace() {
  let canvas = null, foto = '', sumber = 'LIVE';
  if (Cam.video && Cam.video.readyState >= 2) {
    canvas = document.createElement('canvas');
    canvas.width = Cam.video.videoWidth; canvas.height = Cam.video.videoHeight;
    canvas.getContext('2d').drawImage(Cam.video, 0, 0);
    foto = await compressImage(canvas, 560, 0.72);
  } else if (Cam.fallback) {
    foto = Cam.fallback; sumber = 'INPUT';
    canvas = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = foto; });
  } else throw new Error('Kamera belum siap. Izinkan kamera lalu coba lagi.');
  let fd = null;
  if (subOk('sub.wajah')) {
    try { if (!Face.ready) await Promise.race([loadFace(), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 15000))]); fd = await faceDescriptor(canvas); } catch (e) { fd = null; }
  }
  return { foto: foto, descriptor: fd ? fd.descriptor : null, kualitas: fd ? fd.score : 0, sumberFoto: sumber };
}

// ════════════════════════════════════════════════════════════
// V2-5. GPS & GEOFENCE (pratinjau di HP; keputusan akhir di server)
// ════════════════════════════════════════════════════════════

const Geo = { pos: null, err: '', watch: null };
function distM(lat1, lng1, lat2, lng2) {
  const R = 6371000, r = x => x * Math.PI / 180, dLat = r(lat2 - lat1), dLng = r(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function nearestVenue(lat, lng) {
  let best = null;
  (V2().venues || []).forEach(v => { const d = distM(lat, lng, Number(v.Lat), Number(v.Lng)); if (!best || d < best.d) best = { v: v, d: d }; });
  return best;
}
function getPosition(timeout) {
  return new Promise(res => {
    if (!navigator.geolocation) { Geo.err = 'Perangkat tidak mendukung GPS.'; return res(null); }
    navigator.geolocation.getCurrentPosition(p => { Geo.pos = p.coords; Geo.err = ''; res(p.coords); },
      e => { Geo.err = e.code === 1 ? 'Izin lokasi ditolak. Aktifkan lokasi untuk situs ini.' : 'Lokasi belum didapat. Pastikan GPS aktif.'; res(Geo.pos); },
      { enableHighAccuracy: true, timeout: timeout || 12000, maximumAge: 15000 });
  });
}
function watchGeo(onUpd) {
  stopGeo();
  if (!navigator.geolocation) return;
  Geo.watch = navigator.geolocation.watchPosition(p => { Geo.pos = p.coords; Geo.err = ''; onUpd && onUpd(); },
    e => { Geo.err = e.code === 1 ? 'Izin lokasi ditolak.' : 'Mencari sinyal GPS…'; onUpd && onUpd(); }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
}
function stopGeo() { if (Geo.watch !== null && navigator.geolocation) navigator.geolocation.clearWatch(Geo.watch); Geo.watch = null; }
function geoCardHTML() {
  const p = Geo.pos, cfg = V2().presensiCfg || {};
  if (!p) return '<div class="info-row"><span class="ic"><i class="bi bi-geo-alt"></i></span><div class="grow"><b>Lokasi GPS</b><small>' + esc(Geo.err || 'Mencari lokasi Anda…') + '</small></div>' +
    '<button class="btn btn-sm btn-outline-x" onclick="getPosition().then(()=>updGeo())"><i class="bi bi-arrow-repeat"></i></button></div>';
  const n = nearestVenue(p.latitude, p.longitude);
  if (!n) return '<div class="info-row"><span class="ic"><i class="bi bi-geo-alt"></i></span><div class="grow"><b>Belum ada venue terdaftar</b><small>Hubungi Super Admin.</small></div></div>';
  const rad = Number(n.v.Radius || cfg.radius || 150), dalam = n.d <= rad + Math.min(p.accuracy || 0, 50);
  return '<div class="info-row"><span class="ic" style="' + (dalam ? 'background:#DCFCE7;color:#15803D' : 'background:#FEE2E2;color:#B91C1C') + '"><i class="bi bi-geo-alt-fill"></i></span>' +
    '<div class="grow"><b class="text-truncate">' + esc(n.v.Nama) + '</b><small>Jarak ' + Math.round(n.d) + ' m · radius ' + rad + ' m · akurasi ±' + Math.round(p.accuracy || 0) + ' m</small></div>' +
    (cfg.geofence === false ? pill('p-mute', 'bi-geo', 'Geofence nonaktif') : dalam ? pill('p-ok', 'bi-check-circle-fill', 'Dalam radius') : pill('p-bad', 'bi-exclamation-octagon', 'Di luar radius')) + '</div>';
}
function updGeo() { const g = $('#geoCard'); if (g) g.innerHTML = geoCardHTML(); }

// ════════════════════════════════════════════════════════════
// V2-6. ANTREAN OFFLINE (sinyal lemah di lapangan)
// ════════════════════════════════════════════════════════════

function antrean() { return App.user ? store.get('antrean_' + App.user.ID, []) : []; }
function setAntrean(a) { if (App.user) store.set('antrean_' + App.user.ID, a); updNetChip(); }
function enqueue(fn, payload) { const a = antrean(); a.push({ fn: fn, p: Object.assign({}, payload, { offline: true }), t: Date.now() }); setAntrean(a); }
let _flushing = false;
async function flushAntrean() {
  if (_flushing || !App.token || !navigator.onLine) return;
  let a = antrean();
  if (!a.length) return;
  _flushing = true;
  let terkirim = 0;
  while (a.length) {
    const it = a[0];
    try {
      const r = await apiT(it.fn, it.p);
      if (it.fn === 'submitPresensi' && r.data) upsertPresToday(r.data);
      if (it.fn === 'submitLayanan' && r.data) upsertLayToday(r.data);
      if (it.fn === 'prosesInstruksiAntre' && r.data) { upsertInstr(r.data.instruksi); if (r.data.terapi) upsertLocal('terapi', r.data.terapi); }
      terkirim++;
    } catch (e) {
      if (isNetErr(e)) break;
      showToast('Data antrean ditolak server', e.message, 'warning');
    }
    a = antrean().slice(1); setAntrean(a);
  }
  _flushing = false;
  if (terkirim) { showToast('Antrean terkirim', terkirim + ' data dari perangkat berhasil dikirim.', 'success'); if (['presensi', 'riwayat', 'logbook', 'layanan', 'dashboard'].indexOf(App.section) > -1) rerender(); }
}
function updNetChip() {
  const c = $('#netChip');
  if (!c) return;
  const n = antrean().length;
  c.innerHTML = navigator.onLine ? (n ? '<span class="queue-chip"><i class="bi bi-cloud-upload"></i> ' + n + ' menunggu dikirim</span>' : pill('p-ok', 'bi-wifi', 'Online'))
    : pill('p-info', 'bi-wifi-off', 'Offline — dikirim otomatis saat tersambung') + (n ? ' <span class="queue-chip">' + n + '</span>' : '');
}
window.addEventListener('online', () => { updNetChip(); flushAntrean(); });
window.addEventListener('offline', updNetChip);
setInterval(() => { if (antrean().length) flushAntrean(); }, 30000);

// ════════════════════════════════════════════════════════════
// V2-7. AUTENTIKASI TAMBAHAN: LUPA SANDI (OTP), DAFTAR, KELUAR SEMUA
// ════════════════════════════════════════════════════════════

function showLupa() {
  showView('view-auth');
  ['loginForm', 'registerForm'].forEach(id => $('#' + id).hidden = true);
  $('#lupaForm').hidden = false;
  $('#authTitle').textContent = 'Atur Ulang Kata Sandi';
  if (!App._otpBound) { bindOtp('lupaOtp', () => lupaVerif($('#lupaVerBtn'))); App._otpBound = true; }
  lupaStep(1);
}
function lupaStep(n) {
  $$('#lupaForm [data-step]').forEach(x => x.hidden = Number(x.dataset.step) !== n);
  $$('#lupaSteps .st').forEach((x, i) => x.className = 'st' + (i + 1 < n ? ' done' : i + 1 === n ? ' cur' : ''));
  const f = $('#lupaForm [data-step="' + n + '"] input'); if (f) f.focus();
}
function lupaKirim(btn) {
  const id = $('#lupaId').value.trim();
  if (!id) return markInvalid($('#lupaId'), 'Isi email atau NIK.');
  btnBusy(btn, true, 'Mengirim…');
  api('mintaOtpReset', id).then(r => { $('#lupaTujuan').textContent = r.data.tujuan || 'email terdaftar'; lupaStep(2); lupaTimer(); showToast('Kode dikirim', r.message, 'info'); })
    .catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false));
}
function lupaTimer() {
  let s = 60; const b = $('#lupaUlang'); b.disabled = true;
  clearInterval(App._lt);
  App._lt = setInterval(() => { s--; b.textContent = s > 0 ? 'Kirim ulang dalam 00:' + pad(s) : 'Kirim ulang kode'; if (s <= 0) { clearInterval(App._lt); b.disabled = false; } }, 1000);
}
/** Konfirmasi berbasis Promise (true = setuju, false = batal/tutup). */
function confirmP(title, html, okLabel) {
  return new Promise(res => {
    let done = false;
    confirmModal(title, html, okLabel, () => { done = true; res(true); });
    $('#appModal').addEventListener('hidden.bs.modal', () => { if (!done) res(false); }, { once: true });
  });
}
function otpBoxes(id) {
  return '<div class="otp-boxes" id="' + id + '">' + Array.from({ length: 6 }, (_, i) => '<input inputmode="numeric" maxlength="1" aria-label="Digit ' + (i + 1) + '" data-i="' + i + '">').join('') + '</div>';
}
function bindOtp(id, onFull) {
  const ins = $$('#' + id + ' input');
  ins.forEach((inp, i) => {
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(-1); if (inp.value && ins[i + 1]) ins[i + 1].focus(); if (ins.every(x => x.value)) onFull(ins.map(x => x.value).join('')); });
    inp.addEventListener('keydown', e => { if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus(); });
    inp.addEventListener('paste', e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length === 6) { e.preventDefault(); ins.forEach((x, k) => x.value = t[k]); onFull(t); } });
  });
}
function otpValue(id) { return $$('#' + id + ' input').map(x => x.value).join(''); }
function lupaVerif(btn) {
  const code = otpValue('lupaOtp');
  if (code.length !== 6) return showToast('Kode belum lengkap', 'Masukkan 6 digit kode.', 'warning');
  btnBusy(btn, true, 'Memeriksa…');
  api('verifikasiOtpReset', $('#lupaId').value.trim(), code).then(r => { App._tiket = r.data.tiket; lupaStep(3); })
    .catch(e => showToast('Kode tidak valid', e.message, 'danger')).finally(() => btnBusy(btn, false));
}
function sandiKuat(v) { let s = 0; if (v.length >= 8) s++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++; if (v.length >= 12) s++; return s; }
function updKuat(inp, barId) { const s = sandiKuat(inp.value), b = $('#' + barId); if (!b) return; b.style.width = (s * 20) + '%'; b.style.background = s < 2 ? '#B91C1C' : s < 4 ? '#D97706' : '#15803D'; }
function lupaSimpan(btn) {
  const a = $('#lupaBaru').value, b = $('#lupaBaru2').value;
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(a)) return markInvalid($('#lupaBaru'), 'Minimal 8 karakter, huruf dan angka.');
  if (a !== b) return markInvalid($('#lupaBaru2'), 'Kata sandi tidak sama.');
  btnBusy(btn, true, 'Menyimpan…');
  api('aturSandiBaru', App._tiket, a).then(r => { showToast('Berhasil', r.message, 'success'); $('#loginEmail').value = $('#lupaId').value.trim(); showAuth('login'); $('#lupaForm').hidden = true; })
    .catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false));
}
function onRegTglChange() {
  const v = $('#regTgl').value;
  let minor = false;
  if (v) { const d = new Date(v), n = new Date(); let u = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) u--; minor = u < 18; }
  $('#regWaliWrap').hidden = !minor;
}
function logoutSemua(btn) {
  confirmModal('Keluar dari semua perangkat', 'Semua sesi akun ini di perangkat lain akan diakhiri. Anda juga perlu masuk kembali di perangkat ini.', 'Keluar Semua', () =>
    apiT('logoutSemua').then(r => { showToast('Berhasil', r.message, 'success'); doLogout(); }).catch(e => showToast('Gagal', e.message, 'danger')));
}

// ════════════════════════════════════════════════════════════
// V2-8. RUTE KHUSUS: TAUTAN TRACER (TANPA LOGIN) & KONSOL OWNER
// ════════════════════════════════════════════════════════════

function initSpecialRoute() {
  $$('[data-logo]').forEach(img => img.src = window.LOGO_SRC);
  applyTheme(store.get('theme', 'light'));
  if (window.QP.tracer) initTracerPublik(window.QP.tracer);
  else initOwner();
  hideLoading();
}

// ── Formulir tracer via tautan unik (W-14) ──
const TP = { step: 1, data: {}, info: null, tok: '' };
function initTracerPublik(tok) {
  TP.tok = tok;
  showView('view-tracer');
  $('#tracerPub').innerHTML = skeleton(2);
  api('getTracerPublik', tok).then(r => {
    TP.info = r.data; TP.data = Object.assign({}, r.data.data);
    renderTracerPublik();
  }).catch(e => {
    $('#tracerPub').innerHTML = '<div class="card-x card-pad text-center"><div class="maint-wrap" style="min-height:auto;padding:12px"><div><div class="ico" style="background:#F1F5F9;color:#475569"><i class="bi bi-link-45deg"></i></div>' +
      '<h2 class="card-title-x">Tautan tidak dapat digunakan</h2><p class="text-muted mt-2 mb-0">' + esc(e.message) + '</p></div></div></div>';
  });
}
function renderTracerPublik() {
  const i = TP.info, steps = ['Status', 'Karier', 'Studi & Kerja', 'Umpan Balik'];
  $('#tracerPub').innerHTML = '<div class="card-x overflow-hidden"><div class="solo-head"><div class="logo-row mb-2"><img data-logo alt="PPLM"><img src="' + window.LOGO_DISPORA + '" alt="DISPORA"><img src="' + window.LOGO_DKI + '" alt="DKI Jakarta"></div>' +
    '<div class="small opacity-75">' + esc(i.kampanye.Judul) + '</div><h1 style="font-size:22px;font-weight:800;margin:4px 0">Halo, ' + esc(i.nama) + '</h1>' +
    '<div class="small opacity-75">' + esc(i.cabor || '') + (i.angkatan ? ' · Angkatan ' + esc(i.angkatan) : '') + ' · Tautan ini khusus untuk Anda · berlaku s.d. ' + fmtDate(i.kampanye.TglTutup, true) + '</div></div>' +
    '<div class="card-pad">' + (i.sudahDiisi ? '<div class="notice notice-info mb-3"><i class="bi bi-info-circle"></i> Anda sudah pernah mengisi. Kirim ulang untuk memperbarui data.</div>' : '') +
    '<div class="stepper mb-3">' + steps.map((s, k) => (k ? '<span class="ln"></span>' : '') + '<span class="st ' + (k + 1 < TP.step ? 'done' : k + 1 === TP.step ? 'cur' : '') + '"><b>' + (k + 1 < TP.step ? '<i class="bi bi-check"></i>' : k + 1) + '</b><span class="d-none d-sm-inline">' + s + '</span></span>').join('') + '</div>' +
    '<form id="tpF" novalidate>' + tracerFormStep(TP.step, TP.data) + '</form>' +
    '<div class="d-flex gap-2 mt-3"><button class="btn btn-outline-x" ' + (TP.step === 1 ? 'disabled' : '') + ' onclick="tpGo(-1)"><i class="bi bi-arrow-left"></i> Kembali</button>' +
    '<button class="btn ' + (TP.step === 4 ? 'btn-red' : 'btn-navy') + ' ms-auto" id="tpNext" onclick="tpGo(1)">' + (TP.step === 4 ? '<i class="bi bi-send"></i> Kirim' : 'Lanjut <i class="bi bi-arrow-right"></i>') + '</button></div>' +
    '</div></div><p class="text-center small text-muted mt-3">' + esc(i.institusi) + ' · Data dipakai untuk evaluasi program pembinaan sesuai UU PDP.</p>';
  $$('[data-logo]').forEach(img => img.src = window.LOGO_SRC);
  bindTracerForm($('#tpF'), TP.data);
}
function tpGo(d) {
  Object.assign(TP.data, collectTracer($('#tpF'), TP.data));
  if (d > 0 && TP.step === 1 && !TP.data.StatusPembinaan) return showToast('Lengkapi data', 'Pilih status pembinaan saat ini.', 'warning');
  if (d > 0 && TP.step === 4) {
    if (TP.data.Persetujuan !== 'YA') return showToast('Persetujuan diperlukan', 'Centang persetujuan penggunaan data.', 'warning');
    const b = $('#tpNext'); btnBusy(b, true, 'Mengirim…');
    return api('submitTracerPublik', TP.tok, TP.data).then(r => {
      $('#tracerPub').innerHTML = '<div class="card-x card-pad text-center"><div class="maint-wrap" style="min-height:auto;padding:24px"><div><div class="ico" style="background:#DCFCE7;color:#15803D"><i class="bi bi-check2-circle"></i></div>' +
        '<h2 class="page-title">Terima kasih!</h2><p class="text-muted mt-2 mb-0">' + esc(r.message) + '<br>Jejak karier Anda membantu PPLM DKI Jakarta membina atlet berikutnya.</p></div></div></div>';
    }).catch(e => { showToast('Gagal mengirim', e.message, 'danger'); btnBusy(b, false); });
  }
  TP.step = Math.max(1, Math.min(4, TP.step + d));
  renderTracerPublik();
  window.scrollTo(0, 0);
}

// ── Konsol Pengembang (W-34–W-37) ──
const OW = { token: null, tab: 'ringkasan', data: {}, nonce: null };
function initOwner() {
  showView('view-owner');
  OW.token = sess.get('owner');
  if (OW.token) return ownerShell();
  ownerLoginView();
}
function ownerApi(fn, ...args) {
  return api(fn, OW.token, ...args).catch(e => { if (/Sesi konsol/.test(e.message)) { sess.del('owner'); OW.token = null; ownerLoginView(); } throw e; });
}
function ownerLoginView() {
  $('#view-owner').innerHTML = '<div class="owner-login"><div class="card-x card-pad"><div class="d-flex align-items-center gap-2 mb-3">' +
    '<span class="pill p-orange"><i class="bi bi-terminal"></i>Konsol Pengembang</span></div><h1 class="page-title" style="font-size:24px">Masuk Konsol Pengembang</h1>' +
    '<p class="text-muted small">Akses pemilik sistem SI PPLM. Terpisah dari login institusi dan wajib dua langkah.</p>' +
    '<div class="stepper my-3" id="owSteps"><span class="st cur"><b>1</b>Kredensial</span><span class="ln"></span><span class="st"><b>2</b>Kode Autentikator</span></div>' +
    '<form id="owF1" onsubmit="ownerStep1(event)"><div class="mb-2"><label class="form-label">Email Owner</label><input class="form-control" type="email" id="owEmail" autocomplete="username" required></div>' +
    '<div class="mb-3"><label class="form-label">Kata Sandi</label><input class="form-control" type="password" id="owPass" autocomplete="current-password" required></div>' +
    '<button class="btn btn-navy w-100 btn-lg" type="submit"><i class="bi bi-shield-lock"></i> Lanjut</button></form>' +
    '<div id="owF2" hidden><p class="small text-muted mb-2" id="owMetode">Masukkan 6 digit kode dari aplikasi autentikator.</p>' + otpBoxes('owOtp') +
    '<div class="d-flex justify-content-between mt-2"><button class="btn btn-link btn-sm p-0" onclick="ownerEmailOtp(this)">Kirim kode lewat email</button></div>' +
    '<button class="btn btn-orange w-100 btn-lg mt-3" onclick="ownerStep2(this)"><i class="bi bi-box-arrow-in-right"></i> Verifikasi & Buka Konsol</button></div>' +
    '<p class="lock-note mt-3 mb-0"><i class="bi bi-info-circle"></i>Semua aktivitas Owner tercatat permanen dan dapat dilihat Super Admin klien (UU PDP).</p>' +
    '<button class="btn btn-link btn-sm mt-2 px-0" onclick="location.reload()"><i class="bi bi-arrow-left"></i> Kembali ke aplikasi</button></div></div>';
  bindOtp('owOtp', () => ownerStep2($('#owF2 .btn-orange')));
}
function ownerStep1(e) {
  e.preventDefault();
  const b = e.submitter; btnBusy(b, true, 'Memeriksa…');
  api('ownerLogin', $('#owEmail').value.trim(), $('#owPass').value).then(r => {
    OW.nonce = r.data.nonce;
    $('#owF1').hidden = true; $('#owF2').hidden = false;
    $$('#owSteps .st')[0].className = 'st done'; $$('#owSteps .st')[1].className = 'st cur';
    if (r.data.metode === 'EMAIL') ownerEmailOtp();
    $('#owOtp input').focus();
  }).catch(err => showToast('Gagal', err.message, 'danger')).finally(() => btnBusy(b, false));
}
function ownerEmailOtp(b) { api('ownerKirimOtpEmail', OW.nonce).then(r => { $('#owMetode').textContent = r.message; showToast('Kode dikirim', r.message, 'info'); }).catch(e => showToast('Gagal', e.message, 'danger')); }
function ownerStep2(b) {
  const code = otpValue('owOtp');
  if (code.length !== 6) return;
  btnBusy(b, true, 'Memverifikasi…');
  api('ownerVerifikasi', OW.nonce, code).then(r => { OW.token = r.data.token; sess.set('owner', OW.token); ownerShell(); })
    .catch(err => { showToast('Kode salah', err.message, 'danger'); $$('#owOtp input').forEach(x => x.value = ''); $('#owOtp input').focus(); }).finally(() => btnBusy(b, false));
}
function ownerShell() {
  const nav = [['ringkasan', 'bi-speedometer2', 'Ringkasan Sistem'], ['saklar', 'bi-toggles', 'Saklar Fitur'], ['lisensi', 'bi-patch-check', 'Lisensi Klien'],
    ['akses', 'bi-ui-checks-grid', 'Akses Modul per Akun'], ['umum', 'bi-megaphone', 'Pengumuman & Perawatan'], ['backup', 'bi-database-check', 'Cadangan & Pemulihan'], ['audit', 'bi-shield-lock', 'Log Owner & Akses Darurat']];
  $('#view-owner').innerHTML = '<div class="owner-wrap"><aside class="owner-side" id="owSide"><div class="mb-3"><span class="tag">Konsol Pengembang</span><div class="text-white fw-bold mt-2">SI PPLM</div>' +
    '<small class="code" style="color:#94A3B8">Core v' + esc((App.data.v2 || {}).versi || '2.0') + '</small></div>' +
    nav.map(n => '<a href="javascript:void(0)" data-ow="' + n[0] + '" onclick="ownerTab(\'' + n[0] + '\')"><i class="bi ' + n[1] + '"></i>' + n[2] + '</a>').join('') +
    '<div class="mt-auto"><a href="javascript:void(0)" onclick="ownerKeluar()"><i class="bi bi-box-arrow-left"></i>Keluar Konsol</a></div></aside>' +
    '<main class="owner-main"><div class="d-flex align-items-center gap-2 mb-3"><button class="icon-btn d-lg-none" onclick="$(\'#owSide\').classList.toggle(\'show\')"><i class="bi bi-list"></i></button>' +
    '<span class="pill p-navy"><i class="bi bi-building"></i>Klien: PPLM DKI Jakarta</span><span id="owKendali"></span>' +
    '<button class="btn btn-sm btn-outline-x ms-auto" onclick="toggleDarkMode()"><i class="bi bi-moon-stars"></i></button></div><div id="owBody">' + skeleton(3) + '</div></main></div>';
  ownerTab(OW.tab);
}
function ownerKeluar() { api('ownerLogout', OW.token).catch(() => {}); sess.del('owner'); OW.token = null; ownerLoginView(); }
function ownerTab(t) {
  OW.tab = t;
  $$('[data-ow]').forEach(a => a.classList.toggle('active', a.dataset.ow === t));
  $('#owSide') && $('#owSide').classList.remove('show');
  const body = $('#owBody');
  body.innerHTML = skeleton(3);
  ({ ringkasan: owRingkasan, saklar: owSaklar, lisensi: owLisensi, akses: owAkses, umum: owUmum, backup: owBackup, audit: owAudit })[t](body);
}


// ════════════════════════════════════════════════════════════
// V2-9. BERANDA LAPANGAN (W-05)
// ════════════════════════════════════════════════════════════

function sesiSekarang() { const c = V2().presensiCfg || {}; return nowTime() < (c.batasSesi || '12:00') ? 'PAGI' : 'SORE'; }
function presSesi(s) { return (V2().presensiHariIni || []).find(r => r.Sesi === s) || null; }
function upsertPresToday(rec) {
  if (!App.data.v2 || rec.Tanggal !== todayISO() || rec.IDAkun !== App.user.ID) return;
  const l = App.data.v2.presensiHariIni, i = l.findIndex(r => r.ID === rec.ID || (r.Sesi === rec.Sesi && r._pending));
  if (i > -1) l[i] = rec; else l.push(rec);
}
function salam() { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
function bioPersen() { const b = V2().biodataSaya; return b ? b.kelengkapan.persen : 0; }

function fieldHomeHTML(full) {
  const u = App.user, s = sesiSekarang(), r = presSesi(s), cfg = V2().presensiCfg || {};
  const items = menuFor(role()).map(m => m[0]);
  const q = [['presensi', 'bi-person-bounding-box', 'Presensi'], ['layanan', 'bi-hospital', 'Layanan Medis'], ['antrean', 'bi-clipboard2-pulse', 'Antrean Medis'], ['logbook', 'bi-journal-plus', 'Logbook'], ['riwayat', 'bi-clock-history', 'Riwayat'], ['izin', 'bi-calendar-x', 'Izin / Sakit'],
    ['rekam', 'bi-heart-pulse', 'Kesehatan'], ['tracer', 'bi-signpost-split', 'Tracer'], ['instruksi', 'bi-clipboard2-check', 'Rencana Tindakan'], ['jfisio', 'bi-calendar-heart', 'Jadwal Piket'], ['atlet', 'bi-people', 'Data Atlet'], ['biodata', 'bi-person-badge', 'Biodata']]
    .filter(x => items.indexOf(x[0]) > -1).slice(0, 6);
  const st = !r ? pill('p-mute', 'bi-dash-circle', 'Belum clock-in') : r.JamPulang ? pill('p-ok', 'bi-check2-all', 'Selesai ' + jam5(r.JamMasuk) + '–' + jam5(r.JamPulang)) :
    pill('p-info', 'bi-person-check', 'Clock-in ' + jam5(r.JamMasuk));
  const w = V2().wajahSaya, pct = bioPersen(), bio = V2().biodataSaya;
  const kurang = bio ? bio.kelengkapan.kurang.slice(0, 2).join(', ') : '';
  return '<div class="d-flex flex-column gap-3 mb-3">' +
    '<div class="field-hero"><div class="hi">' + salam() + ',</div><h2>' + esc(u.Nama) + '</h2><div class="chips-x"><span><i class="bi bi-person-badge"></i> ' + esc(u.PeranLabel) + '</span>' +
    (u.Cabor ? '<span><i class="bi bi-trophy"></i> ' + esc(u.Cabor) + '</span>' : '') + '<span><i class="bi bi-calendar3"></i> ' + esc(HARI[new Date().getDay()]) + ', ' + fmtDate(todayISO(), true) + '</span></div></div>' +
    (a2().presSelf && modOk('mod.presensi') ? '<div class="card-x card-pad today-card"><div class="d-flex align-items-start gap-2"><div class="grow"><div class="label-sm">Sesi lapangan hari ini</div>' +
      '<div class="sesi-big">Sesi ' + (s === 'PAGI' ? 'Pagi' : 'Sore') + '</div><div class="small text-muted">Mulai ' + esc(s === 'PAGI' ? cfg.jamMulaiPagi : cfg.jamMulaiSore) + ' WIB · toleransi ' + esc(cfg.toleransiMenit) + ' menit</div></div>' + st + '</div>' +
      '<button class="btn btn-orange btn-xl w-100 mt-3" onclick="navigateTo(\'presensi\')"><i class="bi bi-camera"></i> ' + (!r ? 'Buka Kamera & Presensi' : r.JamPulang ? 'Lihat Presensi' : 'Clock-Out Sekarang') + '</button>' +
      (subOk('sub.wajah') && w !== 'AKTIF' ? '<div class="notice ' + (w === 'MENUNGGU' ? 'notice-info' : 'notice-amber') + ' mt-3 mb-0"><i class="bi bi-person-bounding-box"></i> ' +
        (w === 'MENUNGGU' ? 'Wajah acuan Anda menunggu persetujuan admin.' : w === 'DITOLAK' ? 'Wajah acuan ditolak — daftar ulang dari halaman Presensi.' : 'Daftarkan wajah acuan sebelum presensi pertama.') + '</div>' : '') + '</div>' : '') +
    layananAktifHTML() +
    (q.length ? '<div class="quick-grid">' + q.map(x => '<button onclick="navigateTo(\'' + x[0] + '\')"><i class="bi ' + x[1] + '"></i>' + x[2] + '</button>').join('') + '</div>' : '') +
    (modOk('mod.biodata') && bio ? '<div class="card-x card-pad d-flex align-items-center gap-3"><div class="ring" style="--p:' + pct + '"><b>' + pct + '%</b></div><div class="grow min-w-0"><b>Kelengkapan biodata</b>' +
      '<div class="small text-muted text-truncate">' + (pct >= 100 ? 'Biodata lengkap. Terima kasih!' : 'Belum lengkap: ' + esc(kurang)) + '</div></div>' +
      (pct < 100 ? '<button class="btn btn-sm btn-outline-x" onclick="navigateTo(\'biodata\')">Lengkapi</button>' : '') + '</div>' : '') +
    (antrean().length ? '<div class="notice notice-info mb-0"><i class="bi bi-cloud-upload"></i> ' + antrean().length + ' data menunggu dikirim saat koneksi kembali.</div>' : '') +
    (full && a2().logW ? recentLogbookCard() : '') + '</div>';
}
function recentLogbookCard() {
  return '<div class="card-x"><div class="card-head"><i class="bi bi-journal-medical text-danger"></i><h2 class="card-title-x">Logbook terbaru saya</h2><button class="btn btn-sm btn-red ms-auto" onclick="navigateTo(\'logbook\')"><i class="bi bi-plus-lg"></i> Isi</button></div>' +
    '<div class="card-pad" id="homeLog">' + skeleton(1) + '</div></div>';
}

/** Router Beranda v2 sesuai peran. */
function renderDashboardV2(el) {
  if (is('SUPERADMIN', 'PIMPINAN', 'PENGAWAS', 'KOORDINATOR', 'MONITORING', 'DINAS')) return renderDashPim(el);
  if (is('SC')) { el.innerHTML = '<div class="field-narrow">' + fieldHomeHTML(true) + kelaikanRingkasHTML() + '</div>'; return loadHomeLog(); }
  if (is('KEUANGAN')) return renderKeuHome(el);
  if (is('ALUMNI')) { el.innerHTML = fieldHomeHTML(false) + '<div id="alumniTracer"></div>'; return renderTracerSaya($('#alumniTracer'), true); }
  if (is('PENDUKUNG')) { el.innerHTML = '<div class="field-narrow">' + fieldHomeHTML(true) + '</div>'; return loadHomeLog(); }
  renderDashboard(el);
  el.insertAdjacentHTML('afterbegin', '<div class="field-narrow d-lg-none">' + fieldHomeHTML(false) + '</div><div class="d-none d-lg-block mb-3">' + fieldStrip() + '</div>');
}
function fieldStrip() {
  if (!a2().presSelf || !modOk('mod.presensi')) return '';
  const s = sesiSekarang(), r = presSesi(s), pct = bioPersen();
  return '<div class="card-x card-pad d-flex flex-wrap align-items-center gap-3 today-card"><div><div class="label-sm">Presensi sesi ' + (s === 'PAGI' ? 'pagi' : 'sore') + '</div><b>' +
    (!r ? 'Belum clock-in' : r.JamPulang ? 'Selesai ' + jam5(r.JamMasuk) + '–' + jam5(r.JamPulang) : 'Clock-in ' + jam5(r.JamMasuk)) + '</b></div>' +
    '<button class="btn btn-orange" onclick="navigateTo(\'presensi\')"><i class="bi bi-camera"></i> Presensi</button>' +
    (a2().layani && modOk('mod.layanan') ? '<button class="btn btn-navy" onclick="navigateTo(\'antrean\')"><i class="bi bi-hospital"></i> Antrean Layanan' +
      ((V2().antrean || {}).layanan ? ' <span class="pill p-orange ms-1">' + V2().antrean.layanan + ' menunggu</span>' : '') + '</button>' : '') +
    ((V2().klinis || {}).instruksiOn && ['DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG'].indexOf(role()) > -1 ? '<button class="btn btn-outline-x" onclick="navigateTo(\'instruksi\')"><i class="bi bi-send-check"></i> ' + (is('DOKTER') ? 'Evaluasi Instruksi' : 'Instruksi Dokter') +
      ((V2().antrean || {}).instruksi ? ' <span class="pill p-orange ms-1">' + V2().antrean.instruksi + (is('DOKTER') ? ' menunggu' : ' baru') + '</span>' : '') + '</button>' : '') +
    (a2().logW ? '<button class="btn btn-outline-x" onclick="navigateTo(\'logbook\')"><i class="bi bi-journal-plus"></i> Isi Logbook</button>' : '') +
    (modOk('mod.biodata') ? '<div class="ms-auto d-flex align-items-center gap-2"><div class="ring" style="--p:' + pct + ';width:48px;height:48px"><b style="width:38px;height:38px;font-size:11px">' + pct + '%</b></div>' +
      '<a href="javascript:void(0)" onclick="navigateTo(\'biodata\')" class="small fw-bold">Biodata</a></div>' : '') + '</div>';
}
function loadHomeLog() {
  const ym = ymNow();
  const draw = d => { const b = $('#homeLog'); if (!b) return; const l = (d.logbook || []).slice(-4).reverse();
    b.innerHTML = l.length ? l.map(x => '<div class="list-card px-0"><span class="dot-k" style="background:' + jenisWarna(x.JenisKegiatan) + '"></span><div class="grow min-w-0"><b class="text-truncate d-block">' + esc(x.NamaAtlet || x.Cabor) +
      '</b><small class="text-muted">' + esc(x.JenisKegiatan) + ' · ' + fmtDate(x.Tanggal) + ' ' + jam5(x.Waktu) + '</small></div>' + presPill(x.Status) + '</div>').join('') :
      '<p class="small text-muted mb-0">Belum ada logbook bulan ini.</p>'; };
  if (App.c2.riwayat[ym]) draw(App.c2.riwayat[ym]);
  apiT('getRiwayatSaya', ym).then(r => { App.c2.riwayat[ym] = r.data; draw(r.data); }).catch(() => {});
}

// ════════════════════════════════════════════════════════════
// V2-10. PRESENSI HARIAN (W-06)
// ════════════════════════════════════════════════════════════

function renderPresensi(el) {
  if (!a2().presSelf) { el.innerHTML = emptyState('bi-person-x', 'Presensi tidak berlaku', 'Peran Anda tidak melakukan presensi harian.'); return; }
  const cfg = V2().presensiCfg || {};
  App.ui.sesi = App.ui.sesi || sesiSekarang();
  const s = App.ui.sesi, r = presSesi(s), w = V2().wajahSaya;
  const needEnroll = cfg.wajah && w !== 'AKTIF';
  el.innerHTML = '<div class="field-narrow">' + pageHead('Presensi', 'Presensi Harian', '') +
    '<div class="d-flex align-items-center justify-content-between mb-2"><span class="small fw-bold text-muted"><i class="bi bi-calendar3"></i> ' + esc(HARI[new Date().getDay()]) + ', ' + fmtDate(todayISO(), true) +
    '</span><span class="clock-big" id="presClock">' + nowTime() + '</span></div>' +
    '<div class="seg2 mb-3" role="tablist"><button class="' + (s === 'PAGI' ? 'active' : '') + '" onclick="App.ui.sesi=\'PAGI\';renderSection(\'presensi\')">Sesi Pagi<small>' + esc(cfg.jamMulaiPagi || '07:00') + ' WIB</small></button>' +
    '<button class="' + (s === 'SORE' ? 'active' : '') + '" onclick="App.ui.sesi=\'SORE\';renderSection(\'presensi\')">Sesi Sore<small>' + esc(cfg.jamMulaiSore || '15:00') + ' WIB</small></button></div>' +
    (needEnroll ? enrollCardHTML(w) : '') +
    '<div class="cam-box mb-3" id="presCam"></div>' +
    '<div class="d-flex flex-column gap-2 mb-3"><div id="geoCard">' + geoCardHTML() + '</div><div class="d-flex align-items-center gap-2 small"><span id="netChip"></span>' +
    '<span class="ms-auto text-muted">Foto dikompres di HP sebelum dikirim</span></div></div>' +
    '<div class="row g-2 mb-3"><div class="col-7"><button class="btn btn-orange btn-xl w-100" id="btnIn" onclick="kirimPresensi(\'MASUK\', this)" ' + (r && r.JamMasuk ? 'disabled' : '') + '>' +
    '<i class="bi bi-box-arrow-in-right"></i> Clock-In</button></div><div class="col-5"><button class="btn btn-outline-x btn-xl w-100" id="btnOut" onclick="kirimPresensi(\'PULANG\', this)" ' +
    (!r || r.JamPulang ? 'disabled' : '') + '><i class="bi bi-box-arrow-right"></i> Clock-Out</button></div></div>' +
    '<div id="presResult">' + presResultHTML(r) + '</div>' +
    '<p class="small text-muted mt-3"><i class="bi bi-info-circle"></i> Wajah tidak terbaca atau GPS bermasalah? Presensi tetap tercatat dan otomatis masuk antrean tinjauan pengawas. ' +
    'Pastikan pencahayaan cukup dan izin kamera & lokasi aktif.</p></div>';
  updNetChip();
  startCamera('#presCam');
  getPosition().then(updGeo);
  watchGeo(updGeo);
  clearInterval(App._clk);
  App._clk = setInterval(() => { const c = $('#presClock'); if (!c) return clearInterval(App._clk); c.textContent = nowTime() + ':' + pad(new Date().getSeconds()); }, 1000);
}
function presResultHTML(r) {
  if (!r) return '';
  const pend = r._pending;
  return '<div class="result-card"><div class="d-flex align-items-center gap-2 mb-2"><b>Sesi ' + (r.Sesi === 'PAGI' ? 'Pagi' : 'Sore') + ' · ' + esc(r.NamaVenue || 'Lokasi tidak terdeteksi') + '</b>' +
    '<span class="ms-auto">' + (pend ? pill('p-info', 'bi-cloud-upload', pend === 'antre' ? 'Menunggu dikirim' : 'Mengirim…') : presPill(r.Status)) + '</span></div>' +
    '<div class="rc-grid"><div><small>Jam masuk</small><b>' + jam5(r.JamMasuk) + '</b>' + (r.Terlambat === 'YA' ? ' <span class="pill p-warn ms-1">Terlambat</span>' : '') + '</div>' +
    '<div><small>Jam pulang</small><b>' + jam5(r.JamPulang) + '</b></div><div><small>Kecocokan wajah</small><b class="' + skorCls(r.SkorMasuk) + '">' + (r.SkorMasuk ? r.SkorMasuk + '%' : '—') + '</b></div>' +
    '<div><small>Jarak ke venue</small><b>' + (r.Jarak ? r.Jarak + ' m' : '—') + '</b></div></div>' +
    (r.Alasan && r.Status !== 'VALID' ? '<div class="small text-muted mt-2"><i class="bi bi-flag"></i> ' + esc(r.Alasan.replace(/\s*\[[^\]]+\]$/, '')) + '</div>' : '') +
    (r.CatatanValidasi ? '<div class="small mt-1"><b>Catatan pengawas:</b> ' + esc(r.CatatanValidasi) + '</div>' : '') + '</div>';
}
async function kirimPresensi(tipe, btn) {
  const s = App.ui.sesi;
  btnBusy(btn, true, 'Memproses…');
  let cap;
  try { cap = await captureFace(); }
  catch (e) { btnBusy(btn, false); return showToast('Kamera belum siap', e.message, 'warning'); }
  if (subOk('sub.wajah') && !cap.descriptor) {
    const lanjut = await confirmP('Wajah tidak terdeteksi', 'Wajah tidak terbaca jelas pada foto. Anda bisa mengulang di tempat lebih terang, atau tetap mengirim untuk ditinjau pengawas.', 'Tetap Kirim');
    if (!lanjut) { btnBusy(btn, false); return; }
  }
  const pos = Geo.pos || await getPosition(8000);
  const payload = Object.assign({ tipe: tipe, sesi: s, lat: pos ? pos.latitude : null, lng: pos ? pos.longitude : null, akurasi: pos ? pos.accuracy : null,
    deviceId: devId(), idLokal: uid(), clientTime: new Date().toISOString() }, cap);
  delete payload.kualitas;
  // Optimistic UI: hasil langsung tampil
  const cur = presSesi(s);
  const temp = Object.assign({}, cur || { ID: payload.idLokal, Sesi: s, Tanggal: todayISO(), IDAkun: App.user.ID }, tipe === 'MASUK' ? { JamMasuk: nowTime() + ':00' } : { JamPulang: nowTime() + ':00' }, { _pending: 'kirim' });
  upsertPresToday(temp);
  $('#presResult').innerHTML = presResultHTML(temp);
  apiT('submitPresensi', payload).then(r => {
    upsertPresToday(r.data);
    showToast(tipe === 'MASUK' ? 'Clock-in berhasil' : 'Clock-out berhasil', r.message, r.data.Status === 'VALID' ? 'success' : 'warning');
    renderSection('presensi');
  }).catch(e => {
    if (isNetErr(e) && subOk('sub.offline')) {
      enqueue('submitPresensi', payload);
      temp._pending = 'antre'; upsertPresToday(temp);
      showToast('Tersimpan di perangkat', 'Sinyal lemah. Presensi dikirim otomatis saat koneksi kembali.', 'info');
      renderSection('presensi');
    } else {
      const l = App.data.v2.presensiHariIni; const i = l.indexOf(temp); if (i > -1) { if (cur) l[i] = cur; else l.splice(i, 1); }
      showToast('Presensi gagal', e.message, 'danger'); renderSection('presensi');
    }
  });
}
function enrollCardHTML(w) {
  return '<div class="card-x card-pad mb-3" style="border-left:4px solid ' + (w === 'MENUNGGU' ? '#1D4ED8' : '#D97706') + '"><div class="d-flex gap-2 align-items-start"><i class="bi bi-person-bounding-box fs-4"></i><div class="grow">' +
    '<b>' + (w === 'MENUNGGU' ? 'Wajah acuan menunggu persetujuan' : w === 'DITOLAK' ? 'Wajah acuan ditolak' : 'Daftarkan wajah acuan') + '</b><div class="small text-muted">' +
    (w === 'MENUNGGU' ? 'Presensi tetap bisa dilakukan, namun akan ditandai untuk ditinjau sampai wajah acuan disetujui.' :
      'Diperlukan untuk mencocokkan swafoto presensi. Hadap kamera, tempat terang, tanpa masker/kacamata gelap.') + '</div></div></div>' +
    (w !== 'MENUNGGU' ? '<button class="btn btn-navy w-100 mt-2" onclick="daftarWajahSaya(this)"><i class="bi bi-camera"></i> Rekam Wajah Acuan (3 foto)</button>' : '') + '</div>';
}
/** Rekam 3 foto berurutan → rata-rata deskriptor (lebih stabil). */
async function daftarWajahSaya(btn) {
  btnBusy(btn, true, 'Memuat pengenal wajah…');
  try { await loadFace(); } catch (e) { btnBusy(btn, false); return showToast('Pengenal wajah gagal dimuat', 'Periksa koneksi internet lalu coba lagi.', 'danger'); }
  const ds = []; let foto = '';
  for (let i = 0; i < 3; i++) {
    btn.innerHTML = '<span class="spinner-inline"></span> Foto ' + (i + 1) + ' dari 3 — tahan posisi…';
    await new Promise(r => setTimeout(r, 900));
    const c = await captureFace().catch(() => null);
    if (c && c.descriptor) { ds.push(c.descriptor); foto = foto || c.foto; }
  }
  if (ds.length < 2) { btnBusy(btn, false); return showToast('Wajah kurang jelas', 'Hanya ' + ds.length + ' foto yang terbaca. Cari tempat lebih terang dan ulangi.', 'warning'); }
  const avg = ds[0].map((_, k) => Math.round(ds.reduce((s, d) => s + d[k], 0) / ds.length * 10000) / 10000);
  apiT('daftarWajah', { descriptor: avg, foto: foto, kualitas: 90 }).then(r => {
    App.data.v2.wajahSaya = r.data.status;
    showToast('Wajah acuan tersimpan', r.message, 'success');
    renderSection('presensi');
  }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}

// ════════════════════════════════════════════════════════════
// V2-11. LOGBOOK KUNJUNGAN (W-07)
// ════════════════════════════════════════════════════════════

const JENIS_KEG = ['Pemeriksaan Medis', 'Terapi / Fisioterapi', 'Recovery & Massage', 'Sesi Psikologi', 'Monitoring Latihan', 'Strength & Conditioning', 'Administrasi', 'Lainnya'];
const JENIS_WARNA = { 'Pemeriksaan Medis': '#13315C', 'Terapi / Fisioterapi': '#0E9F9A', 'Recovery & Massage': '#14B8A6', 'Sesi Psikologi': '#7C3AED', 'Monitoring Latihan': '#F26B1D',
  'Strength & Conditioning': '#38BDF8', 'Administrasi': '#94A3B8', 'Lainnya': '#64748B' };
function jenisWarna(j) { return JENIS_WARNA[j] || '#64748B'; }
function defaultJenis() { return { DOKTER: 'Pemeriksaan Medis', FISIOTERAPIS: 'Terapi / Fisioterapi', MASSEUR: 'Recovery & Massage', PSIKOLOG: 'Sesi Psikologi', SC: 'Strength & Conditioning' }[role()] || 'Monitoring Latihan'; }

function renderLogbook(el) {
  if (!a2().logW) { el.innerHTML = emptyState('bi-journal-x', 'Tidak tersedia', 'Peran Anda tidak mengisi logbook kunjungan.'); return; }
  const f = App.ui.lbForm || (App.ui.lbForm = store.get('draftLog_' + App.user.ID, { JenisKegiatan: defaultJenis(), dok: [] }));
  const atl = (App.data.atlet || []).filter(a => a.Arsip !== 'YA').sort((a, b) => a.Nama.localeCompare(b.Nama));
  el.innerHTML = '<div class="field-narrow">' + pageHead('Logbook', 'Logbook Kunjungan', 'Catat pendampingan lapangan dengan verifikasi wajah petugas dan lokasi.') +
    '<div class="card-x card-pad mb-3"><div class="d-flex align-items-center gap-2 mb-2"><b><i class="bi bi-person-bounding-box"></i> Verifikasi wajah petugas</b><span class="ms-auto" id="lbFaceSt">' +
    (f.descriptor ? pill('p-ok', 'bi-check-circle-fill', 'Terekam') : pill('p-mute', 'bi-dash-circle', 'Belum')) + '</span></div>' +
    '<div class="lb-foto mb-2" id="lbFoto">' + lbFotoHTML(f) + '</div><button class="btn btn-navy w-100" onclick="lbRekamWajah(this)"><i class="bi bi-camera"></i> ' + (f.descriptor ? 'Rekam Ulang' : 'Rekam Wajah') + '</button></div>' +
    '<form id="lbF" class="card-x card-pad mb-3" novalidate><div class="form-section-title mb-2"><i class="bi bi-clipboard2-pulse"></i> Kegiatan</div>' +
    '<label class="form-label">Jenis kegiatan <span class="req">*</span></label><div class="chips-f mb-3" id="lbJenis">' + JENIS_KEG.map(j => '<button type="button" data-v="' + j + '" class="' + (f.JenisKegiatan === j ? 'active' : '') +
      '" onclick="lbSet(\'JenisKegiatan\',\'' + j + '\')"><span class="dot-k" style="background:' + jenisWarna(j) + '"></span>' + j + '</button>').join('') + '</div>' +
    '<div class="row g-2"><div class="col-sm-7"><label class="form-label">Atlet yang dikunjungi</label><select class="form-select" name="IDAtlet" onchange="lbSet(\'IDAtlet\',this.value)"><option value="">— Kunjungan cabor/umum —</option>' +
    atl.map(a => '<option value="' + a.ID + '" ' + (f.IDAtlet === a.ID ? 'selected' : '') + '>' + esc(a.Nama) + ' · ' + esc(a.Cabor) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-5"><label class="form-label">Cabor</label><select class="form-select" id="lbCabor" name="Cabor" onchange="lbSet(\'Cabor\',this.value)" ' + (f.IDAtlet ? 'disabled' : '') + '><option value="">— pilih —</option>' +
    (App.data.cabor || []).map(c => '<option ' + (f.Cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div></div>' +
    '<div class="mt-3" id="geoCard">' + geoCardHTML() + '</div>' +
    '<label class="form-label mt-3">Catatan tindakan / pendampingan <span class="req">*</span></label><textarea class="form-control" name="Catatan" rows="4" maxlength="3000" oninput="lbSet(\'Catatan\',this.value)" placeholder="Contoh: Evaluasi nyeri lutut kanan pasca sprint, edukasi ice & compression, rekomendasi kurangi beban 2 hari.">' + esc(f.Catatan || '') + '</textarea>' +
    '<div class="form-text d-flex"><span>Minimal 10 karakter</span><span class="ms-auto mono" id="lbLen">' + (f.Catatan || '').length + '/3000</span></div>' +
    '<div id="lbTaut">' + lbTautanHTML(f) + '</div>' +
    '<div class="form-section-title mt-3 mb-2"><i class="bi bi-images"></i> Dokumentasi (maks. 3)</div><div class="d-flex gap-2 flex-wrap" id="lbDok">' + lbDokHTML(f) + '</div>' +
    '<div class="sticky-bar"><button type="button" class="btn btn-outline-x" onclick="lbReset()"><i class="bi bi-x-lg"></i> Kosongkan</button><button type="button" class="btn btn-red" onclick="kirimLogbook(this)"><i class="bi bi-send"></i> Kirim Logbook</button></div></form>' +
    '<div class="card-x"><div class="card-head"><i class="bi bi-clock-history text-danger"></i><h2 class="card-title-x">Logbook saya bulan ini</h2></div><div class="card-pad" id="homeLog">' + skeleton(1) + '</div></div></div>';
  getPosition().then(updGeo);
  loadHomeLog();
}
function lbTautanHTML(f) {
  if (!f.IDAtlet) return '';
  const soap = (App.data.soap || []).filter(s => s.IDAtlet === f.IDAtlet).slice(-5).reverse(), ter = (App.data.terapi || []).filter(t => t.IDAtlet === f.IDAtlet).slice(-5).reverse();
  if (!soap.length && !ter.length) return '';
  return '<label class="form-label mt-3">Tautkan rekam medis / sesi terapi (opsional)</label><select class="form-select" onchange="lbSet(\'TautanRekam\',this.value)"><option value="">— tanpa tautan —</option>' +
    soap.map(s => '<option value="SOAP:' + s.ID + '" ' + (f.TautanRekam === 'SOAP:' + s.ID ? 'selected' : '') + '>SOAP · ' + fmtDate(s.Tanggal) + ' · ' + esc(s.JenisPemeriksaan || '') + '</option>').join('') +
    ter.map(t => '<option value="TERAPI:' + t.ID + '" ' + (f.TautanRekam === 'TERAPI:' + t.ID ? 'selected' : '') + '>Terapi · ' + fmtDate(t.Tanggal) + ' · ' + esc(t.Layanan || '') + '</option>').join('') + '</select>' +
    '<div class="form-text">Data klinis tidak perlu diketik ulang di logbook.</div>';
}
function lbDokHTML(f) {
  return (f.dok || []).map((d, i) => '<div class="position-relative"><img src="' + d + '" alt="Dokumentasi ' + (i + 1) + '" style="width:84px;height:84px;object-fit:cover;border-radius:12px">' +
    '<button type="button" class="btn btn-sm btn-danger-soft position-absolute top-0 end-0 p-0 px-1" onclick="App.ui.lbForm.dok.splice(' + i + ',1);lbSave();$(\'#lbDok\').innerHTML=lbDokHTML(App.ui.lbForm)" aria-label="Hapus">&times;</button></div>').join('') +
    ((f.dok || []).length < 3 ? '<label class="dropzone d-grid" style="width:84px;height:84px;padding:0;place-items:center"><i class="bi bi-camera" style="font-size:24px"></i>' +
      '<input type="file" accept="image/*" capture="environment" hidden onchange="lbAddDok(this)"></label>' : '');
}
async function lbAddDok(inp) {
  const f = inp.files[0]; if (!f) return;
  const d = await compressImage(f, 1000, 0.72);
  App.ui.lbForm.dok = (App.ui.lbForm.dok || []).concat([d]).slice(0, 3);
  lbSave(); $('#lbDok').innerHTML = lbDokHTML(App.ui.lbForm);
}
function lbSet(k, v) {
  const f = App.ui.lbForm; f[k] = v; App.ui.dirty = true;
  if (k === 'IDAtlet') {
    if (v) f.Cabor = (byId('atlet', v) || {}).Cabor || '';
    const c = $('#lbCabor'); if (c) { c.disabled = !!v; c.value = f.Cabor || ''; }
    const t = $('#lbTaut'); if (t) t.innerHTML = lbTautanHTML(f);
  }
  if (k === 'JenisKegiatan') $$('#lbJenis button').forEach(b => b.classList.toggle('active', b.dataset.v === v));
  if (k === 'Catatan') { const l = $('#lbLen'); if (l) l.textContent = v.length + '/3000'; }
  lbSave();
}
function lbSave() { const f = Object.assign({}, App.ui.lbForm); delete f.descriptor; delete f.foto; f.dok = []; store.set('draftLog_' + App.user.ID, f); }
function lbReset() { App.ui.lbForm = { JenisKegiatan: defaultJenis(), dok: [] }; store.del('draftLog_' + App.user.ID); App.ui.dirty = false; renderSection('logbook'); }
async function lbRekamWajah(btn) {
  btnBusy(btn, true, 'Merekam…');
  try {
    const c = await captureFace();
    Object.assign(App.ui.lbForm, { descriptor: c.descriptor, foto: c.foto, sumberFoto: c.sumberFoto });
    $('#lbFaceSt').innerHTML = c.descriptor ? pill('p-ok', 'bi-check-circle-fill', 'Terekam') : pill('p-warn', 'bi-exclamation-triangle', 'Wajah kurang jelas');
    showToast(c.descriptor ? 'Wajah terekam' : 'Wajah kurang jelas', c.descriptor ? 'Skor kecocokan dihitung server saat dikirim.' : 'Logbook tetap dapat dikirim namun akan ditinjau.', c.descriptor ? 'success' : 'warning');
  } catch (e) { showToast('Kamera', e.message, 'warning'); }
  btnBusy(btn, false);
}
function kirimLogbook(btn) {
  const f = App.ui.lbForm;
  if (!f.IDAtlet && !f.Cabor) return showToast('Lengkapi data', 'Pilih atlet atau cabor yang dikunjungi.', 'warning');
  if ((f.Catatan || '').trim().length < 10) return markInvalid($('#lbF [name=Catatan]'), 'Catatan minimal 10 karakter.');
  if (subOk('sub.wajah') && !f.foto) return showToast('Verifikasi wajah', 'Rekam wajah petugas terlebih dahulu.', 'warning');
  const p = Geo.pos;
  const payload = { JenisKegiatan: f.JenisKegiatan, IDAtlet: f.IDAtlet || '', Cabor: f.Cabor || '', Catatan: f.Catatan, TautanRekam: f.TautanRekam || '',
    lat: p ? p.latitude : null, lng: p ? p.longitude : null, akurasi: p ? p.accuracy : null, descriptor: f.descriptor || null, foto: f.foto || '', sumberFoto: f.sumberFoto,
    dokumentasi: f.dok || [], idLokal: uid() };
  btnBusy(btn, true, 'Mengirim…');
  apiT('submitLogbook', payload).then(r => {
    showToast('Logbook tersimpan', r.message, r.data.Status === 'VALID' ? 'success' : 'warning');
    delete App.c2.riwayat[ymNow()];
    lbReset();
  }).catch(e => {
    if (isNetErr(e)) { enqueue('submitLogbook', payload); showToast('Tersimpan di perangkat', 'Logbook dikirim otomatis saat koneksi kembali.', 'info'); lbReset(); }
    else { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); }
  });
}

// ════════════════════════════════════════════════════════════
// V2-12. RIWAYAT SAYA (W-08)
// ════════════════════════════════════════════════════════════

function renderRiwayat(el) {
  const ym = App.ui.ymSel || ymNow(), tab = App.ui.rwTab || 'presensi';
  const d = App.c2.riwayat[ym];
  const head = pageHead('Riwayat', 'Riwayat Saya', '', '<select class="form-select" style="min-width:190px" onchange="App.ui.ymSel=this.value;renderSection(\'riwayat\')">' + ymOptions(ym) + '</select>' +
    '<button class="btn btn-outline-x" onclick="rpSayaUnduh(\'pdf\',this)" title="Unduh rekap absen bulan ini (PDF)"><i class="bi bi-file-earmark-pdf"></i> PDF</button>' +
    '<button class="btn btn-outline-x" onclick="rpSayaUnduh(\'xlsx\',this)" title="Unduh rekap absen bulan ini (Excel)"><i class="bi bi-file-earmark-excel"></i> Excel</button>');
  if (!d) {
    el.innerHTML = head + skeleton(3);
    apiT('getRiwayatSaya', ym).then(r => { App.c2.riwayat[ym] = r.data; if (App.section === 'riwayat') renderSection('riwayat'); })
      .catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const pres = d.presensi.slice().sort((a, b) => (b.Tanggal + b.Sesi).localeCompare(a.Tanggal + a.Sesi));
  const izin = (V2().izin || []).filter(i => i.IDAkun === App.user.ID && (i.TglMulai.substring(0, 7) === ym || i.TglSelesai.substring(0, 7) === ym));
  const hadir = new Set(pres.map(p => p.Tanggal)).size, telat = pres.filter(p => p.Terlambat === 'YA').length, nIzin = izin.filter(i => i.Status === 'DISETUJUI').length;
  const q = antrean().filter(a => a.fn === 'submitPresensi');
  el.innerHTML = head + archiveBanner(ym) +
    '<div class="sum-tiles mb-3"><div class="t-ok"><small class="label-sm">Hari hadir</small><b>' + hadir + '</b></div><div><small class="label-sm">Terlambat</small><b style="color:#B45309">' + telat + '</b></div>' +
    '<div class="t-info"><small class="label-sm">Izin disetujui</small><b>' + nIzin + '</b></div>' + (a2().logW ? '<div><small class="label-sm">Logbook</small><b>' + d.logbook.length + '</b></div>' : '') + '</div>' +
    (q.length ? '<div class="notice notice-info"><i class="bi bi-cloud-upload"></i> ' + q.length + ' presensi tersimpan di perangkat dan menunggu koneksi. <button class="btn btn-sm btn-link" onclick="flushAntrean()">Kirim sekarang</button></div>' : '') +
    '<div class="tabs-x mb-3"><button class="' + (tab === 'presensi' ? 'active' : '') + '" onclick="App.ui.rwTab=\'presensi\';renderSection(\'riwayat\')">Presensi (' + pres.length + ')</button>' +
    (a2().logW ? '<button class="' + (tab === 'logbook' ? 'active' : '') + '" onclick="App.ui.rwTab=\'logbook\';renderSection(\'riwayat\')">Logbook (' + d.logbook.length + ')</button>' : '') +
    '<button class="' + (tab === 'izin' ? 'active' : '') + '" onclick="App.ui.rwTab=\'izin\';renderSection(\'riwayat\')">Izin & Sakit (' + izin.length + ')</button></div>' +
    '<div class="d-flex flex-column gap-2">' + (tab === 'presensi' ? (pres.length ? pres.map(r => '<div class="card-x card-pad"><div class="d-flex align-items-center gap-2 mb-1"><b>' + esc(hari(r.Tanggal)) + ', ' + fmtDate(r.Tanggal) +
      '</b><span class="pill p-navy">' + (r.Sesi === 'PAGI' ? 'Pagi' : 'Sore') + '</span>' + (r.Offline === 'YA' ? pill('p-info', 'bi-wifi-off', 'Offline') : '') + '<span class="ms-auto">' + presPill(r.Status) + '</span></div>' +
      '<div class="small text-muted mb-2"><i class="bi bi-geo-alt"></i> ' + esc(r.NamaVenue || '-') + '</div><div class="result-card p-0 border-0"><div class="rc-grid" style="grid-template-columns:repeat(3,1fr)">' +
      '<div><small>Masuk</small><b>' + jam5(r.JamMasuk) + '</b></div><div><small>Pulang</small><b>' + jam5(r.JamPulang) + '</b></div><div><small>Wajah</small><b class="' + skorCls(r.SkorMasuk) + '">' + (r.SkorMasuk ? r.SkorMasuk + '%' : '—') + '</b></div></div></div>' +
      (r.CatatanValidasi ? '<div class="small mt-2"><b>Catatan:</b> ' + esc(r.CatatanValidasi) + '</div>' : '') + '</div>').join('') : emptyState('bi-calendar-x', 'Belum ada presensi', 'Belum ada catatan presensi pada ' + ymLabel(ym) + '.'))
      : tab === 'logbook' ? (d.logbook.length ? d.logbook.slice().reverse().map(l => logCardHTML(l, false)).join('') : emptyState('bi-journal', 'Belum ada logbook', 'Belum ada logbook pada bulan ini.'))
      : (izin.length ? izin.map(izinCardHTML).join('') : emptyState('bi-envelope-paper', 'Tidak ada pengajuan', 'Belum ada pengajuan izin/sakit di bulan ini.'))) + '</div>';
}
function logCardHTML(l, admin) {
  return '<div class="card-x card-pad' + (admin ? ' clickable' : '') + '" ' + (admin ? 'onclick="logDetail(\'' + l.ID + '\')"' : '') + '><div class="d-flex align-items-center gap-2 mb-1"><span class="dot-k" style="background:' + jenisWarna(l.JenisKegiatan) + '"></span><b>' +
    esc(l.JenisKegiatan) + '</b><span class="ms-auto">' + presPill(l.Status) + '</span></div><div class="small text-muted mb-1">' + fmtDate(l.Tanggal) + ' ' + jam5(l.Waktu) + ' · ' + esc(l.NamaAtlet || l.Cabor) +
    (l.NamaVenue ? ' · ' + esc(l.NamaVenue) : '') + (admin ? ' · oleh <b>' + esc(l.NamaPetugas) + '</b>' : '') + '</div><div class="small clamp-2">' + esc(l.Catatan) + '</div>' +
    (Number(l.Revisi) ? '<div class="small text-muted mt-1"><i class="bi bi-pencil"></i> Revisi ' + esc(l.Revisi) + '</div>' : '') + '</div>';
}

// ════════════════════════════════════════════════════════════
// V2-13. IZIN & SAKIT — PENGAJUAN (W-09)
// ════════════════════════════════════════════════════════════

const KATEGORI_IZIN = { IZIN: ['Dispensasi akademik / ujian', 'Keperluan keluarga mendesak', 'Kegiatan resmi / tugas', 'Lainnya'], SAKIT: ['Sakit dengan rujukan dokter', 'Cedera saat latihan', 'Sakit ringan / istirahat', 'Lainnya'] };
function izinCardHTML(i) {
  return '<div class="card-x card-pad"><div class="d-flex align-items-center gap-2 mb-1"><span class="pill ' + (i.Jenis === 'SAKIT' ? 'p-bad' : 'p-info') + '"><i class="bi ' + (i.Jenis === 'SAKIT' ? 'bi-bandaid' : 'bi-calendar-x') + '"></i>' +
    (i.Jenis === 'SAKIT' ? 'Sakit' : 'Izin') + '</span><b>' + fmtDate(i.TglMulai) + (i.TglSelesai !== i.TglMulai ? ' – ' + fmtDate(i.TglSelesai) : '') + '</b><small class="text-muted">' + esc(i.Hari) + ' hari</small>' +
    '<span class="ms-auto">' + presPill(i.Status) + '</span></div><div class="small text-muted">' + esc(i.Kategori || '') + '</div><div class="small">' + esc(i.Alasan) + '</div>' +
    (i.DiputuskanOleh ? '<div class="small text-muted mt-1"><i class="bi bi-person-check"></i> ' + esc(i.DiputuskanOleh) + (i.CatatanKeputusan ? ' — ' + esc(i.CatatanKeputusan) : '') + '</div>' : '') +
    '<div class="d-flex gap-2 mt-2">' + (i.IDBerkas ? '<button class="btn btn-sm btn-outline-x" onclick="lihatBerkasIzin(\'' + i.ID + '\', this)"><i class="bi bi-paperclip"></i> Lampiran</button>' : '') +
    (i.Status === 'MENUNGGU' && i.IDAkun === App.user.ID ? '<button class="btn btn-sm btn-danger-soft" onclick="batalIzin(\'' + i.ID + '\')"><i class="bi bi-x-lg"></i> Batalkan</button>' : '') + '</div></div>';
}
function renderIzin(el) {
  const j = App.ui.izJenis || 'IZIN';
  const mine = (V2().izin || []).filter(i => i.IDAkun === App.user.ID).slice().reverse();
  el.innerHTML = '<div class="field-narrow">' + pageHead('Izin & Sakit', 'Ajukan Izin / Sakit', 'Pengajuan diteruskan ke pelatih cabor, Tim Monitoring, dan Admin untuk disetujui.') +
    '<form id="izF" class="card-x card-pad mb-3" novalidate><div class="seg2 mb-3"><button type="button" class="' + (j === 'IZIN' ? 'active' : '') + '" onclick="App.ui.izJenis=\'IZIN\';renderSection(\'izin\')"><i class="bi bi-calendar-x"></i> Izin / Dispensasi</button>' +
    '<button type="button" class="' + (j === 'SAKIT' ? 'active' : '') + '" onclick="App.ui.izJenis=\'SAKIT\';renderSection(\'izin\')"><i class="bi bi-bandaid"></i> Sakit / Cedera</button></div>' +
    '<label class="form-label">Kategori alasan <span class="req">*</span></label><div class="d-flex flex-column gap-2 mb-3">' + KATEGORI_IZIN[j].map((k, n) =>
      '<label class="info-row" style="cursor:pointer"><input class="form-check-input m-0" type="radio" name="Kategori" value="' + esc(k) + '" ' + (n === 0 ? 'checked' : '') + '><span class="grow"><b>' + esc(k) + '</b></span></label>').join('') + '</div>' +
    '<div class="row g-2"><div class="col-6"><label class="form-label">Mulai <span class="req">*</span></label><input type="date" class="form-control" name="TglMulai" value="' + todayISO() + '" onchange="izinHari()"></div>' +
    '<div class="col-6"><label class="form-label">Selesai <span class="req">*</span></label><input type="date" class="form-control" name="TglSelesai" value="' + todayISO() + '" onchange="izinHari()"></div></div>' +
    '<div class="small text-muted mt-1" id="izHari">Durasi: 1 hari</div>' +
    '<label class="form-label mt-3">Keterangan <span class="req">*</span></label><textarea class="form-control" name="Alasan" rows="3" maxlength="1000" placeholder="Jelaskan singkat alasan pengajuan"></textarea>' +
    '<label class="form-label mt-3">Lampiran ' + (j === 'SAKIT' ? '(wajib bila lebih dari 2 hari)' : '(opsional)') + '</label><label class="dropzone d-block"><i class="bi bi-cloud-arrow-up"></i><div class="fw-bold mt-1">Unggah surat dokter / keterangan</div>' +
    '<div class="small text-muted" id="izFile">PDF atau foto, maks. 8 MB</div><input type="file" name="berkas" accept="application/pdf,image/*" hidden onchange="$(\'#izFile\').textContent=this.files[0]?this.files[0].name:\'\'"></label>' +
    '<button type="button" class="btn btn-red w-100 btn-lg mt-3" onclick="kirimIzin(this)"><i class="bi bi-send"></i> Kirim Pengajuan</button></form>' +
    '<h2 class="card-title-x mb-2">Riwayat pengajuan</h2><div class="d-flex flex-column gap-2">' + (mine.length ? mine.map(izinCardHTML).join('') : emptyState('bi-envelope-paper', 'Belum ada pengajuan', 'Pengajuan izin dan sakit Anda akan tampil di sini.')) + '</div></div>';
}
function izinHari() { const f = $('#izF'); const n = daysBetween(f.TglMulai.value, f.TglSelesai.value) + 1; $('#izHari').textContent = n > 0 ? 'Durasi: ' + n + ' hari' : 'Tanggal selesai harus setelah tanggal mulai'; }
async function kirimIzin(btn) {
  const f = $('#izF');
  const d = { Jenis: App.ui.izJenis || 'IZIN', Kategori: (f.querySelector('[name=Kategori]:checked') || {}).value, TglMulai: f.TglMulai.value, TglSelesai: f.TglSelesai.value, Alasan: f.Alasan.value.trim() };
  if (d.Alasan.length < 5) return markInvalid(f.Alasan, 'Keterangan minimal 5 karakter.');
  if (d.TglSelesai < d.TglMulai) return markInvalid(f.TglSelesai, 'Tanggal selesai tidak valid.');
  btnBusy(btn, true, 'Mengirim…');
  try { d.berkas = await fileToPayload(f.berkas.files[0], true); } catch (e) { btnBusy(btn, false); return showToast('Lampiran', e.message, 'warning'); }
  apiT('ajukanIzin', d).then(r => { App.data.v2.izin.push(r.data); showToast('Terkirim', r.message, 'success'); renderSection('izin'); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function batalIzin(id) {
  confirmModal('Batalkan pengajuan', 'Pengajuan ini akan dibatalkan.', 'Batalkan', () =>
    apiT('batalkanIzin', id).then(r => { const i = App.data.v2.izin.findIndex(x => x.ID === id); if (i > -1) App.data.v2.izin[i] = r.data; showToast('Dibatalkan', r.message, 'info'); rerender(); })
      .catch(e => showToast('Gagal', e.message, 'danger')));
}
function lihatBerkasIzin(id, btn) {
  btnBusy(btn, true, '…');
  apiT('getBerkasIzin', id).then(r => showPreview({ title: r.data.name, name: r.data.name, mime: r.data.mime, base64: r.data.data }))
    .catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false));
}

// ════════════════════════════════════════════════════════════
// V2-14. PROFIL & BIODATA LENGKAP (W-10)
// ════════════════════════════════════════════════════════════

const BAGIAN = { 1: ['Identitas Pribadi', 'bi-person-vcard'], 2: ['Kontak & Alamat', 'bi-geo'], 3: ['Keluarga & Kontak Darurat', 'bi-people'], 4: ['Pendidikan', 'bi-mortarboard'],
  5: ['Keolahragaan & Prestasi', 'bi-trophy'], 6: ['Data Fisik & Ukuran Perlengkapan', 'bi-rulers'], 7: ['Kepegawaian & Lisensi Profesi', 'bi-briefcase'], 8: ['Asuransi (BPJS)', 'bi-shield-plus'],
  9: ['Rekening Bank & NPWP', 'bi-bank'], 10: ['Berkas Identitas', 'bi-folder2-open'] };
const BIO_UI = [
  ['NamaLengkap', 1, 'Nama lengkap (sesuai KTP/Akta)', 'text', 1], ['NamaPanggilan', 1, 'Nama panggilan', 'text'], ['NIK', 1, 'NIK (16 digit)', 'nik', 1], ['NoKK', 1, 'Nomor KK', 'nik'],
  ['TempatLahir', 1, 'Tempat lahir', 'text', 1], ['TanggalLahir', 1, 'Tanggal lahir', 'date', 1], ['JenisKelamin', 1, 'Jenis kelamin', ['Laki-laki', 'Perempuan'], 1],
  ['GolDarah', 1, 'Golongan darah', ['A', 'B', 'AB', 'O', 'Tidak tahu']], ['Agama', 1, 'Agama (opsional)', ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya']],
  ['Kewarganegaraan', 1, 'Kewarganegaraan', 'text'],
  ['HP', 2, 'Nomor HP', 'tel', 1], ['WhatsApp', 2, 'WhatsApp', 'tel'], ['EmailPribadi', 2, 'Email pribadi', 'email'], ['AlamatKTP', 2, 'Alamat sesuai KTP', 'area', 1],
  ['AlamatDomisili', 2, 'Alamat domisili', 'area', 1], ['Provinsi', 2, 'Provinsi', 'text', 1], ['KotaKab', 2, 'Kota/Kabupaten', 'text', 1], ['Kecamatan', 2, 'Kecamatan', 'text'],
  ['Kelurahan', 2, 'Kelurahan', 'text'], ['KodePos', 2, 'Kode pos', 'num5'], ['MedSos', 2, 'Media sosial (opsional)', 'text'],
  ['NamaAyah', 3, 'Nama ayah', 'text'], ['PekerjaanAyah', 3, 'Pekerjaan ayah', 'text'], ['NamaIbu', 3, 'Nama ibu', 'text'], ['PekerjaanIbu', 3, 'Pekerjaan ibu', 'text'],
  ['NamaWali', 3, 'Nama wali (bila ada)', 'text'], ['HPOrtu', 3, 'HP orang tua/wali', 'tel'], ['DaruratNama', 3, 'Nama kontak darurat', 'text', 1],
  ['DaruratHubungan', 3, 'Hubungan', ['Orang tua', 'Saudara', 'Pasangan', 'Wali', 'Lainnya'], 1], ['DaruratHP', 3, 'HP kontak darurat', 'tel', 1],
  ['Jenjang', 4, 'Jenjang', ['SMP', 'SMA/SMK', 'D3', 'S1', 'S2', 'Lainnya']], ['Sekolah', 4, 'Sekolah / kampus', 'text'], ['NISN_NIM', 4, 'NISN / NIM', 'text'],
  ['KelasSemester', 4, 'Kelas / semester', 'text'], ['Jurusan', 4, 'Jurusan', 'text'], ['TahunMasukSekolah', 4, 'Tahun masuk', 'year'], ['PerkiraanLulus', 4, 'Perkiraan lulus', 'year'],
  ['NomorKelas', 5, 'Nomor / kelas pertandingan', 'text'], ['TahunMasukPPLM', 5, 'Tahun masuk PPLM', 'year'], ['NamaPelatih', 5, 'Pelatih', 'text'], ['KlubAsal', 5, 'Klub asal', 'text'],
  ['Prestasi', 5, 'Riwayat prestasi', 'prestasi'],
  ['TinggiCm', 6, 'Tinggi badan (cm)', 'number'], ['BeratKg', 6, 'Berat badan (kg)', 'number'], ['UkBaju', 6, 'Ukuran baju', ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']],
  ['UkCelana', 6, 'Ukuran celana', ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']], ['UkSepatu', 6, 'Ukuran sepatu (EU)', 'number'], ['UkJaket', 6, 'Ukuran jaket', ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']],
  ['NoPegawai', 7, 'Nomor pegawai', 'text'], ['Jabatan', 7, 'Jabatan', 'text'], ['Unit', 7, 'Unit kerja', 'text'], ['StatusKepegawaian', 7, 'Status kepegawaian', ['PNS', 'PPPK', 'Kontrak/Honorer', 'Tenaga Ahli', 'Lainnya']],
  ['NoSTR', 7, 'Nomor STR', 'text'], ['STRBerlaku', 7, 'STR berlaku s.d.', 'date'], ['NoSIP', 7, 'Nomor SIP', 'text'], ['SIPBerlaku', 7, 'SIP berlaku s.d.', 'date'], ['Sertifikasi', 7, 'Sertifikasi', 'area'],
  ['BPJSKes', 8, 'No. BPJS Kesehatan', 'text'], ['BPJSTK', 8, 'No. BPJS Ketenagakerjaan', 'text'], ['Faskes', 8, 'Faskes tingkat pertama', 'text']
];
const BERKAS_UI = [['IDFotoProfil', 'Pas foto'], ['IDBerkasKTP', 'KTP'], ['IDBerkasKK', 'Kartu Keluarga'], ['IDBerkasIjazah', 'Ijazah terakhir'], ['IDBerkasSuket', 'Surat keterangan sekolah/kampus']];
function bagianUntuk(peran) {
  const atlet = peran === 'ATLET' || peran === 'ALUMNI';
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(b => (b !== 5 || atlet || peran === 'PELATIH') && (b !== 6 || atlet) && (b !== 7 || !atlet));
}
function bioInput(f, v) {
  const n = f[0], t = f[3], req = f[4] ? ' <span class="req">*</span>' : '', val = esc(v || '');
  const lab = '<label class="form-label" for="bio_' + n + '">' + esc(f[2]) + req + '</label>';
  let inp;
  if (Array.isArray(t)) inp = '<select class="form-select" id="bio_' + n + '" name="' + n + '"><option value="">— pilih —</option>' + t.map(o => '<option ' + (o === v ? 'selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
  else if (t === 'area') inp = '<textarea class="form-control" id="bio_' + n + '" name="' + n + '" rows="2" maxlength="300">' + val + '</textarea>';
  else if (t === 'prestasi') return '<div class="col-12">' + lab + prestasiEditor(n, v) + '</div>';
  else {
    const at = { nik: 'inputmode="numeric" maxlength="16" pattern="\\d{16}"', tel: 'type="tel" inputmode="tel" maxlength="16"', email: 'type="email"', date: 'type="date"', num5: 'inputmode="numeric" maxlength="5"',
      number: 'type="number" step="0.1" min="0"', year: 'type="number" min="1990" max="2100"' }[t] || '';
    inp = '<input class="form-control" id="bio_' + n + '" name="' + n + '" value="' + val + '" ' + at + '>';
  }
  return '<div class="col-sm-' + (t === 'area' ? '12' : '6') + '">' + lab + inp + '</div>';
}
function prestasiEditor(name, v) {
  let list = [];
  try { list = typeof v === 'string' && v ? JSON.parse(v) : (v || []); } catch (e) { list = []; }
  return '<div data-prestasi="' + name + '" class="d-flex flex-column gap-2">' + list.map(prestasiRow).join('') + '</div><button type="button" class="btn btn-sm btn-outline-x mt-2" onclick="this.previousElementSibling.insertAdjacentHTML(\'beforeend\', prestasiRow({}))"><i class="bi bi-plus-lg"></i> Tambah prestasi</button>';
}
function prestasiRow(p) {
  return '<div class="row g-2 align-items-end" data-pr><div class="col-12 col-md-4"><input class="form-control form-control-sm" data-k="event" placeholder="Nama kejuaraan" value="' + esc(p.event || '') + '"></div>' +
    '<div class="col-4 col-md-2"><select class="form-select form-select-sm" data-k="tingkat">' + ['Kota', 'Provinsi', 'Nasional', 'Internasional'].map(o => '<option ' + (p.tingkat === o ? 'selected' : '') + '>' + o + '</option>').join('') + '</select></div>' +
    '<div class="col-3 col-md-2"><input class="form-control form-control-sm" data-k="tahun" inputmode="numeric" maxlength="4" placeholder="Tahun" value="' + esc(p.tahun || '') + '"></div>' +
    '<div class="col-4 col-md-3"><input class="form-control form-control-sm" data-k="hasil" placeholder="Medali/peringkat" value="' + esc(p.hasil || '') + '"></div>' +
    '<div class="col-1"><button type="button" class="btn btn-sm btn-danger-soft" aria-label="Hapus" onclick="this.closest(\'[data-pr]\').remove()">&times;</button></div></div>';
}
function collectPrestasi(root, name) {
  const box = root.querySelector('[data-prestasi="' + name + '"]');
  if (!box) return undefined;
  return JSON.stringify($$('[data-pr]', box).map(r => { const o = {}; $$('[data-k]', r).forEach(i => o[i.dataset.k] = i.value.trim()); return o; }).filter(o => o.event));
}
function bioData() { return App.ui.bioTarget ? App.c2.bioDetail : V2().biodataSaya; }

function renderBiodata(el) {
  const target = App.ui.bioTarget;
  if (target && (!App.c2.bioDetail || App.c2.bioDetail.akun.ID !== target)) {
    el.innerHTML = pageHead('Biodata', 'Memuat biodata…', '') + skeleton(3);
    apiT('getBiodataDetail', target).then(r => { App.c2.bioDetail = r.data; renderSection(App.section); }).catch(e => { el.innerHTML = emptyState('bi-x-circle', 'Gagal memuat', e.message); });
    return;
  }
  const B = bioData();
  if (!B) { el.innerHTML = emptyState('bi-person-x', 'Biodata belum tersedia', 'Modul biodata sedang tidak aktif.'); return; }
  const d = B.data || {}, t = B.tertunda || {}, k = B.kelengkapan, u = target ? B.akun : App.user, peran = target ? B.akun.Peran : role();
  const keu = target ? B.keuangan : V2().keuanganSaya;
  const bisaUbah = !target || is('SUPERADMIN');
  const open = App.ui.bioOpen || (k.perBagian && Object.keys(k.perBagian).find(b => k.perBagian[b] === 'BELUM')) || '1';
  el.innerHTML = '<div class="field-narrow" style="max-width:860px">' + (target ? '<button class="btn btn-link px-0 mb-2" onclick="App.ui.bioTarget=null;goBack()"><i class="bi bi-arrow-left"></i> Kembali</button>' : '') +
    '<div class="field-hero mb-3 d-flex gap-3 align-items-center"><img class="avatar-photo" id="bioFoto" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><div class="grow min-w-0" style="position:relative;z-index:1">' +
    '<h2 class="text-truncate">' + esc(d.NamaLengkap || u.Nama) + '</h2><div class="chips-x"><span>' + esc((App.data.roles || {})[peran] || peran) + '</span>' + (B.cabor ? '<span>' + esc(B.cabor) + '</span>' : '') +
    '<span>' + (d.NIK ? 'NIK ' + esc(String(d.NIK).replace(/^(\d{4})\d+(\d{4})$/, '$1 •••• •••• $2')) : 'NIK belum diisi') + '</span></div></div>' +
    '<div class="ring" style="--p:' + k.persen + ';position:relative;z-index:1"><b style="color:var(--text)">' + k.persen + '%</b></div></div>' +
    (Object.keys(t).length ? '<div class="notice notice-info"><i class="bi bi-hourglass-split"></i> Perubahan <b>' + Object.keys(t).map(x => esc((BIO_UI.find(f => f[0] === x) || [x, 0, x])[2])).join(', ') + '</b> menunggu verifikasi Super Admin.</div>' : '') +
    (k.kurang.length ? '<div class="small text-muted mb-2"><i class="bi bi-list-check"></i> Belum lengkap: ' + esc(k.kurang.slice(0, 6).join(', ')) + (k.kurang.length > 6 ? ' dan ' + (k.kurang.length - 6) + ' lainnya' : '') + '</div>' : '') +
    bagianUntuk(peran).map(b => {
      const st = b === 9 ? (keu && keu.Status === 'TERVERIFIKASI' ? 'TERVERIFIKASI' : keu && keu.Tertunda ? 'MENUNGGU' : keu && keu.NoRekening_Mask ? 'LENGKAP' : 'BELUM') : (k.perBagian[b] || 'OPSIONAL');
      const stP = st === 'LENGKAP' ? pill('p-ok', 'bi-check-circle-fill', 'Lengkap') : st === 'TERVERIFIKASI' ? presPill('TERVERIFIKASI') : st === 'MENUNGGU' ? pill('p-warn', 'bi-hourglass-split', 'Menunggu verifikasi') :
        st === 'BELUM' ? pill('p-warn', 'bi-exclamation-circle', 'Belum lengkap') : pill('p-mute', 'bi-dash', 'Opsional');
      return '<details class="acc-x" ' + (String(b) === String(open) ? 'open' : '') + ' ontoggle="if(this.open)App.ui.bioOpen=\'' + b + '\'"><summary><span class="no">' + b + '</span><i class="bi ' + BAGIAN[b][1] + '"></i><span class="grow">' + BAGIAN[b][0] +
        (b === 9 ? ' <i class="bi bi-lock-fill text-muted small"></i>' : '') + '</span>' + stP + '</summary><div class="acc-body">' + (b === 9 ? keuFormHTML(keu, bisaUbah) : b === 10 ? berkasFormHTML(d, bisaUbah) :
        '<form class="row g-3" data-bag="' + b + '" novalidate>' + BIO_UI.filter(f => f[1] === b).map(f => bioInput(f, t[f[0]] ? t[f[0]].baru : d[f[0]])).join('') +
        (bisaUbah ? '<div class="col-12 d-flex justify-content-end"><button type="button" class="btn btn-navy" onclick="simpanBagian(' + b + ', this)"><i class="bi bi-check2"></i> Simpan bagian</button></div>' : '') + '</form>') + '</div></details>';
    }).join('') +
    (!target ? '<div class="d-flex flex-wrap gap-2 mt-3"><button class="btn btn-outline-x" onclick="unduhBiodataSaya()"><i class="bi bi-download"></i> Unduh Data Saya</button>' +
      '<button class="btn btn-outline-x" onclick="navigateTo(\'akunsaya\')"><i class="bi bi-key"></i> Keamanan Akun</button><button class="btn btn-danger-soft ms-auto" onclick="logoutSemua()"><i class="bi bi-phone"></i> Keluar dari semua perangkat</button></div>' :
      (B.bioPenuh || is('SUPERADMIN') ? '<div class="d-flex gap-2 mt-3"><button class="btn btn-outline-x" onclick="unduhBiodataSaya()"><i class="bi bi-printer"></i> Cetak / PDF biodata</button></div>' : '') +
      (is('SUPERADMIN') ? '<div class="d-flex gap-2 mt-3"><button class="btn btn-outline-x" onclick="daftarWajahAdmin(\'' + target + '\')"><i class="bi bi-person-bounding-box"></i> Daftarkan wajah acuan dari foto</button>' +
        '<span class="ms-auto small text-muted align-self-center">Wajah acuan: ' + presPill(B.wajah) + '</span></div>' : '')) + '</div>';
  if (!bisaUbah) $$('input,select,textarea', el).forEach(x => x.disabled = true);
  if (d.IDFotoProfil) apiT('getBerkasBiodata', target || '', 'IDFotoProfil').then(r => { const i = $('#bioFoto'); if (i) i.src = 'data:' + r.data.mime + ';base64,' + r.data.data; }).catch(() => {});
}
function simpanBagian(b, btn) {
  const f = $('form[data-bag="' + b + '"]'), data = {};
  BIO_UI.filter(x => x[1] === b).forEach(x => { if (x[3] === 'prestasi') data[x[0]] = collectPrestasi(f, x[0]); else if (f[x[0]]) data[x[0]] = f[x[0]].value.trim(); });
  if (data.NIK && !/^\d{16}$/.test(data.NIK)) return markInvalid(f.NIK, 'NIK harus 16 digit angka.');
  if (data.KodePos && !/^\d{5}$/.test(data.KodePos)) return markInvalid(f.KodePos, 'Kode pos 5 digit.');
  btnBusy(btn, true, 'Menyimpan…');
  apiT('saveBiodata', { bagian: b, data: data, idAkun: App.ui.bioTarget || '' }).then(r => {
    if (App.ui.bioTarget) { App.c2.bioDetail = Object.assign(App.c2.bioDetail, r.data); } else App.data.v2.biodataSaya = r.data;
    App.ui.bioOpen = String(b + 1);
    showToast('Tersimpan', r.message, 'success'); renderSection(App.section);
  }).catch(e => { showToast('Gagal menyimpan', e.message, 'danger'); btnBusy(btn, false); });
}
function keuFormHTML(k, bisa) {
  k = k || {};
  return '<div class="lock-note mb-3"><i class="bi bi-shield-lock-fill"></i><span>Nomor rekening & NPWP <b>dienkripsi</b> sebelum disimpan dan ditampilkan tersamar. Setiap kali dibuka tercatat di log (UU PDP).</span></div>' +
    (k.NoRekening_Mask || k.NPWP_Mask ? '<div class="sens-box mb-3"><dl class="kv2"><dt>Bank</dt><dd>' + esc(k.NamaBank || '-') + ' ' + esc(k.CabangBank || '') + '</dd><dt>No. rekening</dt><dd><span class="masked" id="rvRek">' + esc(k.NoRekening_Mask || '-') +
      '</span> ' + (k.NoRekening_Mask ? '<button class="btn btn-sm btn-link p-0 ms-1" onclick="bukaSensitif(\'NoRekening\',\'rvRek\',this)"><i class="bi bi-eye"></i> Tampilkan</button>' : '') + '</dd>' +
      '<dt>Pemilik</dt><dd>' + esc(k.NamaPemilikRekening || '-') + '</dd><dt>NPWP</dt><dd><span class="masked" id="rvNpwp">' + esc(k.NPWP_Mask || '-') + '</span> ' +
      (k.NPWP_Mask ? '<button class="btn btn-sm btn-link p-0 ms-1" onclick="bukaSensitif(\'NPWP\',\'rvNpwp\',this)"><i class="bi bi-eye"></i> Tampilkan</button>' : '') + '</dd>' +
      '<dt>Status</dt><dd>' + presPill(k.Status === 'TERVERIFIKASI' ? 'TERVERIFIKASI' : k.Status === 'MENUNGGU' ? 'MENUNGGU' : 'BELUM') + (k.CatatanVerifikasi ? ' <small class="text-muted">' + esc(k.CatatanVerifikasi) + '</small>' : '') + '</dd></dl></div>' : '') +
    (k.Tertunda ? '<div class="notice notice-info"><i class="bi bi-hourglass-split"></i> Ada perubahan rekening/NPWP yang menunggu verifikasi.</div>' : '') +
    (bisa ? '<form id="keuF" class="row g-3" novalidate><div class="col-sm-6"><label class="form-label">Nama bank</label><select class="form-select" name="NamaBank"><option value="">— pilih —</option>' +
      ['Bank DKI', 'BRI', 'BNI', 'Bank Mandiri', 'BCA', 'BSI', 'BTN', 'CIMB Niaga', 'Bank Danamon', 'Lainnya'].map(b => '<option ' + (k.NamaBank === b ? 'selected' : '') + '>' + b + '</option>').join('') + '</select></div>' +
      '<div class="col-sm-6"><label class="form-label">Cabang</label><input class="form-control" name="CabangBank" value="' + esc(k.CabangBank || '') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">Nomor rekening</label><input class="form-control masked" name="NoRekening" inputmode="numeric" autocomplete="off" placeholder="' + esc(k.NoRekening_Mask ? 'Isi untuk mengganti' : 'Hanya angka') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">Nama pemilik rekening</label><input class="form-control" name="NamaPemilikRekening" value="' + esc(k.NamaPemilikRekening || '') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">NPWP (15/16 digit)</label><input class="form-control masked" name="NPWP" inputmode="numeric" autocomplete="off" placeholder="' + esc(k.NPWP_Mask ? 'Isi untuk mengganti' : 'NIK dapat dipakai sebagai NPWP') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">Nama wajib pajak</label><input class="form-control" name="NamaWajibPajak" value="' + esc(k.NamaWajibPajak || '') + '"></div>' +
      '<div class="col-sm-6"><label class="form-label">Foto buku tabungan</label><input class="form-control" type="file" name="buku" accept="image/*,application/pdf"></div>' +
      '<div class="col-sm-6"><label class="form-label">Kartu NPWP</label><input class="form-control" type="file" name="npwp" accept="image/*,application/pdf"></div>' +
      '<div class="col-12 d-flex justify-content-end"><button type="button" class="btn btn-navy" onclick="simpanKeu(this)"><i class="bi bi-shield-check"></i> Simpan terenkripsi</button></div></form>' : '');
}
async function simpanKeu(btn) {
  const f = $('#keuF'), d = {};
  ['NamaBank', 'CabangBank', 'NoRekening', 'NamaPemilikRekening', 'NPWP', 'NamaWajibPajak'].forEach(k => d[k] = f[k].value.trim());
  const k0 = (App.ui.bioTarget ? App.c2.bioDetail.keuangan : V2().keuanganSaya) || {};
  if (!d.NoRekening && !k0.NoRekening_Mask && !d.NPWP) return markInvalid(f.NoRekening, 'Isi nomor rekening.');
  if (d.NoRekening && !/^\d{6,20}$/.test(d.NoRekening.replace(/[\s.-]/g, ''))) return markInvalid(f.NoRekening, 'Nomor rekening 6–20 digit angka.');
  if (d.NPWP && !/^(\d{15}|\d{16})$/.test(d.NPWP.replace(/[\s.-]/g, ''))) return markInvalid(f.NPWP, 'NPWP 15 atau 16 digit.');
  btnBusy(btn, true, 'Mengenkripsi…');
  let berkas;
  try { berkas = { buku: await fileToPayload(f.buku.files[0], true), npwp: await fileToPayload(f.npwp.files[0], true) }; } catch (e) { btnBusy(btn, false); return showToast('Berkas', e.message, 'warning'); }
  apiT('saveKeuangan', { data: d, berkas: berkas, idAkun: App.ui.bioTarget || '' }).then(r => {
    if (App.ui.bioTarget) App.c2.bioDetail.keuangan = r.data.keuangan; else App.data.v2.keuanganSaya = r.data.keuangan;
    if (r.data.peringatan) showToast('Periksa nama pemilik', r.data.peringatan, 'warning');
    showToast('Tersimpan', r.message, 'success'); renderSection(App.section);
  }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function bukaSensitif(field, spanId, btn) {
  btnBusy(btn, true, '');
  apiT('bukaDataSensitif', App.ui.bioTarget || '', field).then(r => { $('#' + spanId).textContent = r.data.nilai; btn.remove(); setTimeout(() => { const s = $('#' + spanId); if (s) s.textContent = '•••• (disembunyikan lagi)'; }, 30000); })
    .catch(e => { showToast('Ditolak', e.message, 'danger'); btnBusy(btn, false); });
}
function berkasFormHTML(d, bisa) {
  return '<div class="d-flex flex-column gap-2">' + BERKAS_UI.map(b => '<div class="info-row"><span class="ic"><i class="bi ' + (b[0] === 'IDFotoProfil' ? 'bi-person-square' : 'bi-file-earmark-text') + '"></i></span><div class="grow"><b>' + b[1] + '</b><small>' +
    (d[b[0]] ? 'Sudah diunggah' : 'Belum diunggah') + '</small></div>' + (d[b[0]] ? '<button class="btn btn-sm btn-outline-x" onclick="lihatBerkasBio(\'' + b[0] + '\', this)"><i class="bi bi-eye"></i></button>' : '') +
    (bisa ? '<label class="btn btn-sm btn-navy mb-0"><i class="bi bi-upload"></i><input type="file" hidden accept="' + (b[0] === 'IDFotoProfil' ? 'image/*' : 'image/*,application/pdf') + '" onchange="unggahBerkasBio(\'' + b[0] + '\', this)"></label>' : '') + '</div>').join('') + '</div>';
}
async function unggahBerkasBio(key, inp) {
  const lbl = inp.parentElement; btnBusy(lbl, true, '');
  try {
    const f = await fileToPayload(inp.files[0], true);
    const berkas = {}; berkas[key] = f;
    const r = await apiT('saveBiodata', { bagian: 10, data: {}, berkas: berkas, idAkun: App.ui.bioTarget || '' });
    if (App.ui.bioTarget) App.c2.bioDetail = Object.assign(App.c2.bioDetail, r.data); else App.data.v2.biodataSaya = r.data;
    showToast('Terunggah', 'Berkas tersimpan di folder identitas yang terbatas.', 'success'); renderSection(App.section);
  } catch (e) { showToast('Gagal unggah', e.message, 'danger'); btnBusy(lbl, false); }
}
function lihatBerkasBio(field, btn) {
  btnBusy(btn, true, '');
  apiT('getBerkasBiodata', App.ui.bioTarget || '', field).then(r => showPreview({ title: r.data.name, name: r.data.name, mime: r.data.mime, base64: r.data.data }))
    .catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false));
}
function unduhBiodataSaya() {
  const B = bioData(), d = B.data, k = (App.ui.bioTarget ? B.keuangan : V2().keuanganSaya) || {}, nama = d.NamaLengkap || (App.ui.bioTarget ? B.akun.Nama : App.user.Nama);
  const rows = BIO_UI.filter(f => d[f[0]]).map(f => '<tr><td style="width:38%"><b>' + esc(BAGIAN[f[1]][0]) + '</b><br>' + esc(f[2]) + '</td><td>' + esc(f[3] === 'prestasi' ? (JSON.parse(d[f[0]] || '[]').map(p => p.event + ' (' + p.tingkat + ' ' + p.tahun + ') ' + p.hasil).join('; ')) : d[f[0]]) + '</td></tr>').join('') +
    (k.NoRekening_Mask ? '<tr><td><b>Rekening</b></td><td>' + esc(k.NamaBank + ' ' + k.NoRekening_Mask + ' a.n. ' + k.NamaPemilikRekening) + '</td></tr>' : '');
  showPreview({ title: App.ui.bioTarget ? 'Biodata — ' + nama : 'Biodata Saya', html: printDoc('Biodata — ' + nama, App.ui.bioTarget ? 'Dicetak oleh ' + App.user.Nama + ' (' + App.user.PeranLabel + ') — data pribadi terbatas, tidak untuk disebarluaskan (UU PDP)' :
    'Salinan data pribadi pemilik akun (hak akses pemilik data, UU PDP)', '<table>' + rows + '</table>') });
}
function daftarWajahAdmin(idAkun) {
  openModal('Daftarkan wajah acuan', '<p class="small text-muted">Unggah foto wajah yang jelas (menghadap depan, tanpa masker). Deskriptor wajah dihitung di browser lalu disimpan terenkripsi.</p>' +
    '<input type="file" class="form-control" id="waFile" accept="image/*"><div id="waPrev" class="mt-2"></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="waOk"><i class="bi bi-check2"></i> Simpan</button>');
  $('#waOk').onclick = async () => {
    const f = $('#waFile').files[0]; if (!f) return showToast('Pilih foto', '', 'warning');
    btnBusy($('#waOk'), true, 'Menganalisis…');
    try {
      await loadFace();
      const url = await compressImage(f, 800, 0.85);
      const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = url; });
      const fd = await faceDescriptor(img);
      if (!fd) throw new Error('Wajah tidak terdeteksi pada foto.');
      const r = await apiT('daftarWajah', { descriptor: fd.descriptor, foto: url, kualitas: fd.score, idAkun: idAkun });
      closeModal(); showToast('Berhasil', r.message, 'success'); App.c2.bioDetail = null; renderSection(App.section);
    } catch (e) { showToast('Gagal', e.message, 'danger'); btnBusy($('#waOk'), false); }
  };
}

// ════════════════════════════════════════════════════════════
// V2-15. TRACER STUDY SAYA (W-13) + FORMULIR BERSAMA
// ════════════════════════════════════════════════════════════

const STATUS_TRACER = ['Aktif PPLM', 'Promosi PELATDA', 'Promosi PELATNAS', 'Promosi Pembinaan Lain', 'Klub Profesional', 'Degradasi', 'Lulus', 'Berhenti', 'Pensiun'];
const SEKTOR = ['TNI/Polri', 'ASN', 'BUMN', 'Swasta', 'Wirausaha', 'Olahraga Profesional', 'Lainnya'];
function tfSel(n, opts, v, ph) { return '<select class="form-select" name="' + n + '"><option value="">' + (ph || '— pilih —') + '</option>' + opts.map(o => '<option ' + (o === v ? 'selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>'; }
function tfIn(n, v, at) { return '<input class="form-control" name="' + n + '" value="' + esc(v || '') + '" ' + (at || '') + '>'; }
function tfYN(n, v) { return '<div class="seg2" data-yn="' + n + '"><button type="button" class="' + (v === 'YA' ? 'active' : '') + '" data-v="YA">Ya</button><button type="button" class="' + (v === 'TIDAK' ? 'active' : '') + '" data-v="TIDAK">Tidak</button></div><input type="hidden" name="' + n + '" value="' + esc(v || '') + '">'; }
function tracerFormStep(step, d, bantu) {
  const L = (t, x, c) => '<div class="' + (c || 'col-sm-6') + '"><label class="form-label">' + t + '</label>' + x + '</div>';
  if (step === 1) return '<div class="form-section-title mb-2"><i class="bi bi-flag"></i> A. Status pembinaan saat ini <span class="req">*</span></div><div class="d-flex flex-column gap-2 mb-3">' +
    STATUS_TRACER.map(s => '<label class="info-row" style="cursor:pointer"><input class="form-check-input m-0" type="radio" name="StatusPembinaan" value="' + s + '" ' + (d.StatusPembinaan === s ? 'checked' : '') + '><b class="grow">' + s + '</b></label>').join('') +
    '</div><div class="row g-3">' + L('Sejak tanggal', tfIn('TglStatus', d.TglStatus, 'type="date"')) + L('Keterangan', tfIn('AlasanStatus', d.AlasanStatus, 'maxlength="300"')) + '</div>';
  if (step === 2) return '<div class="form-section-title mb-2"><i class="bi bi-trophy"></i> B. Karier olahraga & C. Prestasi</div><div class="row g-3">' +
    L('Masih aktif berlatih?', tfYN('MasihBerlatih', d.MasihBerlatih)) + L('Klub / tim saat ini', tfIn('Klub', d.Klub)) + L('Provinsi yang dibela', tfIn('Provinsi', d.Provinsi)) +
    L('Tingkat kompetisi tertinggi', tfSel('TingkatTertinggi', ['Kota', 'Provinsi', 'Nasional', 'Internasional'], d.TingkatTertinggi)) +
    L('Peran lain di olahraga', tfSel('PeranLain', ['Pelatih', 'Wasit', 'Juri', 'Pengurus'], d.PeranLain, '— tidak ada —')) +
    '<div class="col-12"><label class="form-label">Prestasi pasca-PPLM</label>' + prestasiEditor('Prestasi', d.Prestasi) + '</div></div>';
  if (step === 3) return '<div class="form-section-title mb-2"><i class="bi bi-mortarboard"></i> D. Pendidikan lanjutan</div><div class="row g-3 mb-3">' +
    L('Jenjang', tfSel('PendJenjang', ['SMA/SMK', 'D3', 'S1', 'S2', 'S3'], d.PendJenjang)) + L('Institusi', tfIn('PendInstitusi', d.PendInstitusi)) + L('Program studi', tfIn('PendProdi', d.PendProdi)) +
    L('Jalur masuk', tfSel('PendJalur', ['Prestasi', 'Reguler'], d.PendJalur)) + L('Beasiswa?', tfYN('PendBeasiswa', d.PendBeasiswa)) + L('Status studi', tfSel('PendStatus', ['Sedang', 'Lulus', 'Berhenti'], d.PendStatus)) +
    '</div><div class="form-section-title mb-2"><i class="bi bi-briefcase"></i> E. Pekerjaan</div><div class="row g-3">' +
    L('Status bekerja', tfSel('KerjaStatus', ['Bekerja', 'Belum bekerja', 'Wirausaha'], d.KerjaStatus)) + L('Nama instansi', tfIn('KerjaInstansi', d.KerjaInstansi)) + L('Sektor', tfSel('KerjaSektor', SEKTOR, d.KerjaSektor)) +
    L('Jabatan', tfIn('KerjaJabatan', d.KerjaJabatan)) + L('Tahun mulai', tfIn('KerjaMulai', d.KerjaMulai, 'inputmode="numeric" maxlength="4"')) + L('Terkait olahraga?', tfYN('KerjaTerkaitOlahraga', d.KerjaTerkaitOlahraga)) +
    L('Kisaran penghasilan (opsional)', tfSel('KerjaPenghasilan', ['< Rp3 juta', 'Rp3–5 juta', 'Rp5–10 juta', '> Rp10 juta'], d.KerjaPenghasilan, '— tidak ingin menyebutkan —')) + '</div>';
  return '<div class="form-section-title mb-2"><i class="bi bi-star"></i> F. Umpan balik program</div><label class="form-label">Seberapa bermanfaat program PPLM bagi karier Anda?</label>' +
    '<div class="d-flex gap-2 mb-3" data-star="NilaiProgram">' + [1, 2, 3, 4, 5].map(n => '<button type="button" class="btn btn-outline-x" data-v="' + n + '" style="min-width:48px"><i class="bi ' + (Number(d.NilaiProgram) >= n ? 'bi-star-fill text-warning' : 'bi-star') + '"></i></button>').join('') +
    '<input type="hidden" name="NilaiProgram" value="' + esc(d.NilaiProgram || '') + '"></div><div class="row g-3">' + L('Aspek paling membantu', tfIn('AspekMembantu', d.AspekMembantu), 'col-12') +
    L('Saran perbaikan', '<textarea class="form-control" name="Saran" rows="2" maxlength="500">' + esc(d.Saran || '') + '</textarea>', 'col-12') + '</div>' +
    '<div class="form-section-title my-2"><i class="bi bi-telephone"></i> G. Kontak terbaru</div><div class="row g-3">' + L('Nomor HP', tfIn('KontakHP', d.KontakHP, 'type="tel"')) + L('Email', tfIn('KontakEmail', d.KontakEmail, 'type="email"')) +
    L('Alamat domisili', tfIn('KontakAlamat', d.KontakAlamat), 'col-12') + L('Bersedia dihubungi kembali?', tfYN('BersediaDihubungi', d.BersediaDihubungi)) + '</div>' +
    (bantu ? tracerBantuHBlok(d) :
    '<label class="info-row mt-3" style="cursor:pointer"><input type="checkbox" class="form-check-input m-0" name="Persetujuan" value="YA" ' + (d.Persetujuan === 'YA' ? 'checked' : '') + '><span class="small grow"><b>H. Persetujuan</b> — Saya menyetujui data ini digunakan PPLM DKI Jakarta untuk evaluasi program pembinaan dan publikasi statistik tanpa nama.</span></label>');
}
function bindTracerForm(f) {
  $$('[data-yn]', f).forEach(g => $$('button', g).forEach(b => b.onclick = () => { $$('button', g).forEach(x => x.classList.toggle('active', x === b)); f.querySelector('[name="' + g.dataset.yn + '"]').value = b.dataset.v; }));
  $$('[data-star]', f).forEach(g => $$('button', g).forEach(b => b.onclick = () => { const v = Number(b.dataset.v); f.querySelector('[name="' + g.dataset.star + '"]').value = v;
    $$('button', g).forEach(x => x.innerHTML = '<i class="bi ' + (Number(x.dataset.v) <= v ? 'bi-star-fill text-warning' : 'bi-star') + '"></i>'); }));
}
function collectTracer(f, d) {
  const o = {};
  $$('input[name],select[name],textarea[name]', f).forEach(i => {
    if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; }
    else if (i.type === 'checkbox') o[i.name] = i.checked ? 'YA' : '';
    else o[i.name] = i.value.trim();
  });
  const pr = collectPrestasi(f, 'Prestasi'); if (pr !== undefined) o.Prestasi = pr;
  return o;
}
function renderTracerSaya(el, embed) {
  const t = V2().tracerSaya || {}, riw = V2().tracerRiwayat || [];
  const html = (embed ? '' : pageHead('Tracer Study', 'Tracer Study Saya', 'Bantu PPLM memetakan perjalanan karier atlet & alumni.')) +
    '<div class="field-narrow" style="max-width:860px"><div class="field-hero mb-3"><div class="hi">Status pembinaan terkini</div><h2>' + esc(t.StatusPembinaan || 'Belum diisi') + '</h2>' +
    '<div class="chips-x"><span>' + (t.UpdatedAt ? 'Diperbarui ' + fmtDateTime(t.UpdatedAt) : 'Isi formulir di bawah') + '</span>' + (t.Lengkap === 'YA' ? '<span><i class="bi bi-check2-circle"></i> Lengkap</span>' : '') + '</div></div>' +
    (riw.length ? '<div class="card-x card-pad mb-3"><b class="d-block mb-2">Perjalanan karier</b><ul class="tl2">' + riw.slice(0, 6).map((r, i) => {
      let x = {}; try { x = JSON.parse(r.Data || '{}'); } catch (e) {}
      return '<li class="' + (i === 0 ? 'now' : '') + '"><div class="small text-muted">' + fmtDateTime(r.Waktu) + ' · ' + esc(r.Sumber) + '</div><b>' + esc(x.StatusPembinaan || 'Pembaruan data') + '</b>' + (x.Klub ? '<div class="small">' + esc(x.Klub) + '</div>' : '') + '</li>';
    }).join('') + '</ul></div>' : '') +
    '<form id="trF" novalidate>' + [1, 2, 3, 4].map(s => '<details class="acc-x" ' + (s === 1 ? 'open' : '') + '><summary><span class="no">' + 'ABCD'[s - 1] + '</span><span class="grow">' +
      ['Status pembinaan', 'Karier olahraga & prestasi', 'Pendidikan & pekerjaan', 'Umpan balik, kontak & persetujuan'][s - 1] + '</span></summary><div class="acc-body">' + tracerFormStep(s, t) + '</div></details>').join('') +
    '<div class="sticky-bar"><button type="button" class="btn btn-red" onclick="simpanTracerSaya(this)"><i class="bi bi-send"></i> Simpan Pembaruan</button></div></form></div>';
  el.innerHTML = embed ? html : html;
  bindTracerForm($('#trF'));
}
function simpanTracerSaya(btn) {
  const d = collectTracer($('#trF'));
  if (!d.StatusPembinaan) return showToast('Lengkapi data', 'Pilih status pembinaan.', 'warning');
  if (d.Persetujuan !== 'YA') return showToast('Persetujuan diperlukan', 'Centang persetujuan penggunaan data (bagian H).', 'warning');
  btnBusy(btn, true, 'Menyimpan…');
  apiT('saveTracerSaya', d).then(r => { App.data.v2.tracerSaya = r.data.tracer; App.data.v2.tracerRiwayat = r.data.riwayat; showToast('Tersimpan', r.message, 'success'); rerender(); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}


// ════════════════════════════════════════════════════════════
// V2-16. GRAFIK, PETA & EKSPOR (utilitas panel admin)
// ════════════════════════════════════════════════════════════

const PAL = ['#13315C', '#F26B1D', '#0E9F9A', '#94A3B8', '#38BDF8', '#F59E0B', '#7C3AED', '#E61730'];
function chartBase() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  return { tick: dark ? '#94A3B8' : '#64748B', grid: dark ? 'rgba(148,163,184,.12)' : 'rgba(15,23,42,.06)' };
}
function mkChart(id, cfg) {
  const c = document.getElementById(id);
  if (!c || !window.Chart) return null;
  const b = chartBase();
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: b.tick, boxWidth: 10, font: { family: 'Plus Jakarta Sans' } } } } }, cfg.options || {});
  if (cfg.type !== 'doughnut') cfg.options.scales = Object.assign({ x: { ticks: { color: b.tick }, grid: { display: false } }, y: { ticks: { color: b.tick }, grid: { color: b.grid }, beginAtZero: true } }, cfg.options.scales || {});
  App.charts[id] = new Chart(c, cfg);
  return App.charts[id];
}
const _destroyChartsV1 = destroyCharts;
destroyCharts = function () { _destroyChartsV1(); (App._maps || []).forEach(m => { try { m.remove(); } catch (e) {} }); App._maps = []; clearInterval(App._pollMon); };
const _navigateToV1 = navigateTo;
navigateTo = function (sec, opts) { if (sec !== App.section) { stopCamera(); stopGeo(); } return _navigateToV1(sec, opts); };

async function mkMap(id, lat, lng, zoom) {
  loadCss(CDN.leafletCss);
  await loadScript(CDN.leafletJs);
  const el = document.getElementById(id);
  if (!el) return null;
  const m = L.map(el, { zoomControl: true, attributionControl: true }).setView([lat || -6.2297, lng || 106.8295], zoom || 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
  (App._maps = App._maps || []).push(m);
  setTimeout(() => m.invalidateSize(), 150);
  return m;
}
function venueLayer(m, venues, counts) {
  const pts = [];
  venues.forEach(v => {
    const lat = Number(v.Lat), lng = Number(v.Lng); if (!isFinite(lat)) return;
    pts.push([lat, lng]);
    L.circle([lat, lng], { radius: Number(v.Radius) || 150, color: '#13315C', weight: 2, fillColor: '#13315C', fillOpacity: .1 }).addTo(m);
    const n = counts ? (counts[v.ID] || 0) : null;
    L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<div style="background:' + (n ? '#F26B1D' : '#13315C') + ';color:' + (n ? '#0B2545' : '#fff') +
      ';border-radius:999px;padding:3px 9px;font:800 12px Plus Jakarta Sans;box-shadow:0 2px 6px rgba(0,0,0,.25);white-space:nowrap">' + (n !== null ? n + ' · ' : '') + esc(v.Nama) + '</div>', iconAnchor: [20, 12] }) }).addTo(m);
  });
  if (pts.length > 1) m.fitBounds(pts, { padding: [30, 30] });
}
/** Ekspor XLSX (SheetJS) dengan cadangan CSV bila pustaka/fitur tidak tersedia. */
async function exportXlsx(name, sheets) {
  if (!subOk('sub.xlsx')) { const s = sheets[0]; return downloadCSV(name.replace(/\.xlsx$/, '.csv'), s.cols, s.rows); }
  try {
    await loadScript(CDN.xlsx);
    const wb = XLSX.utils.book_new();
    sheets.forEach(s => { const ws = XLSX.utils.aoa_to_sheet([s.cols].concat(s.rows)); ws['!cols'] = s.cols.map(c => ({ wch: Math.min(40, Math.max(10, String(c).length + 2)) })); XLSX.utils.book_append_sheet(wb, ws, s.name.substring(0, 30)); });
    XLSX.writeFile(wb, name);
    showToast('Ekspor selesai', name, 'success');
  } catch (e) { const s = sheets[0]; downloadCSV(name.replace(/\.xlsx$/, '.csv'), s.cols, s.rows); }
}
function insightBox(items) { return '<div class="insight"><h3><i class="bi bi-stars"></i> Analisis Otomatis</h3><ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul></div>'; }

// ════════════════════════════════════════════════════════════
// V2-17. DASHBOARD EKSEKUTIF & PIMPINAN (W-15)
// ════════════════════════════════════════════════════════════

function renderDashPim(el) {
  const tab = App.ui.dashTab || 'pembinaan';
  if (is('SUPERADMIN') && tab === 'klinis') {
    renderDashboard(el);
    el.insertAdjacentHTML('afterbegin', dashTabs());
    return;
  }
  const d = App.c2.dash;
  const ro = is('PIMPINAN', 'DINAS') ? '<span class="pill p-mute ms-2"><i class="bi bi-eye"></i>Mode ' + (is('DINAS') ? 'Pemangku Program' : 'Pimpinan') + ' — hanya baca</span>' : '';
  const head = (is('SUPERADMIN') ? dashTabs() : '') + pageHead('Dashboard', 'Dashboard Operasional & Pembinaan', 'Kehadiran, kunjungan tim pendukung, kelaikan, dan jejak alumni PPLM DKI Jakarta — diperbarui otomatis.',
    '<span class="live-dot">Live</span>' + ro + '<button class="btn btn-outline-x" onclick="App.c2.dash=null;renderSection(\'dashboard\')"><i class="bi bi-arrow-repeat"></i> Muat ulang</button>' +
    (modOk('mod.presensi') ? '<button class="btn btn-navy" onclick="navigateTo(\'monitor\')"><i class="bi bi-broadcast-pin"></i> Presensi Real-time</button>' : ''));
  if (!d) {
    el.innerHTML = head + '<div class="row g-3 mb-3">' + Array.from({ length: 6 }, () => '<div class="col-6 col-xl-2"><div class="skel-card"><div class="skel-line mb-3" style="width:60%"></div><div class="skel-line" style="height:28px"></div></div></div>').join('') + '</div>' + skeleton(2);
    apiT('getDashboardV2').then(r => { App.c2.dash = r.data; App.c2.dashAt = Date.now(); if (App.section === 'dashboard') renderSection('dashboard'); })
      .catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat dashboard', e.message); });
    return;
  }
  const k = d.kpi, unfit = (App.data.atlet || []).filter(a => a.StatusKelaikan === 'Unfit' && a.Arsip !== 'YA');
  const kj = k.kunjunganRinci || {};
  const kpi6 = (c, i, l, v, u, sub) => '<div class="col-6 col-md-4 col-xl-2"><div class="card-x kpi h-100" style="--k:' + c + '"><div class="label-sm"><span>' + l + '</span><i class="bi ' + i + '"></i></div>' +
    '<div class="stat-value mono">' + v + (u ? '<small>' + u + '</small>' : '') + '</div><div class="kpi-sub">' + sub + '</div></div></div>';
  const prev7 = d.tren.slice(16, 23).filter(t => t.persen !== null), last7 = d.tren.slice(23).filter(t => t.persen !== null);
  const avg = a => a.length ? Math.round(a.reduce((s, t) => s + t.persen, 0) / a.length) : null;
  const ins = [];
  if (d.perCabor.length) ins.push('Kehadiran tertinggi hari ini: <b>' + esc(d.perCabor[0].cabor) + '</b> (' + d.perCabor[0].persen + '%). Terendah: <b>' + esc(d.perCabor[d.perCabor.length - 1].cabor) + '</b> (' + d.perCabor[d.perCabor.length - 1].persen + '%).');
  if (avg(last7) !== null && avg(prev7) !== null) ins.push('Rata-rata kehadiran 7 hari terakhir <b>' + avg(last7) + '%</b>, ' + (avg(last7) >= avg(prev7) ? 'naik' : 'turun') + ' ' + Math.abs(avg(last7) - avg(prev7)) + ' poin dibanding pekan sebelumnya.');
  if (k.perluTinjau) ins.push('<b>' + k.perluTinjau + '</b> presensi menunggu tinjauan pengawas (skor wajah rendah / di luar radius / offline).');
  if (k.unfit) ins.push('<b>' + k.unfit + '</b> atlet berstatus <b>Unfit</b> — pastikan pelatih menyesuaikan program latihan.');
  if (k.tracerTotal) ins.push('Tracer study: <b>' + Math.round(k.tracerLengkap / k.tracerTotal * 100) + '%</b> alumni sudah melengkapi data (' + k.tracerLengkap + '/' + k.tracerTotal + ').');
  el.innerHTML = head +
    '<div class="row g-3 mb-3">' +
    kpi6('#15803D', 'bi-person-check', 'Kehadiran hari ini', k.persen, '%', 'Target internal ≥ 90%') +
    kpi6('#13315C', 'bi-people', 'Atlet hadir', k.hadirAtlet, '/' + k.targetAtlet, k.hadirStaf + ' staf · ' + k.terlambat + ' terlambat') +
    kpi6('#0E9F9A', 'bi-clipboard2-pulse', 'Kunjungan hari ini', k.kunjungan, 'sesi', 'Medis ' + (kj.Medis || 0) + ' · Terapi ' + (kj.Terapi || 0) + ' · Psiko ' + (kj.Psikologi || 0)) +
    kpi6('#D97706', 'bi-hourglass-split', 'Antrean validasi', k.perluTinjau, '', '<a href="javascript:void(0)" onclick="navigateTo(\'monitor\')">Tinjau sekarang →</a>') +
    kpi6('#B91C1C', 'bi-heart-pulse', 'Status kelaikan', k.unfit, 'Unfit', k.restriksi + ' restriksi · ' + k.fit + ' fit') +
    kpi6('#F26B1D', 'bi-signpost-split', 'Tracer alumni', k.tracerTotal ? Math.round(k.tracerLengkap / k.tracerTotal * 100) : 0, '%', k.tracerLengkap + ' dari ' + k.tracerTotal + ' lengkap') + '</div>' +
    layananStripHTML(d.layanan) +
    '<div class="row g-3 mb-3"><div class="col-xl-7"><div class="card-x h-100"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Kehadiran per cabang olahraga</h2><span class="ms-auto label-sm">Hari ini</span></div>' +
    '<div class="card-pad"><div class="chart-box" style="height:' + Math.max(220, d.perCabor.length * 26) + 'px"><canvas id="chCabor"></canvas></div></div></div></div>' +
    '<div class="col-xl-5"><div class="card-x h-100"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Tren kehadiran 30 hari</h2></div><div class="card-pad"><div class="chart-box"><canvas id="chTren"></canvas></div></div></div></div></div>' +
    '<div class="row g-3 mb-3"><div class="col-xl-7"><div class="card-x h-100"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Kunjungan tim medis & psikologi per minggu</h2></div><div class="card-pad"><div class="chart-box"><canvas id="chKunj"></canvas></div></div></div></div>' +
    '<div class="col-xl-5"><div class="card-x h-100"><div class="card-head"><span class="bi-dot-red"></span><h2 class="card-title-x">Distribusi status kelaikan</h2></div><div class="card-pad"><div class="chart-box"><canvas id="chKel"></canvas></div></div></div></div></div>' +
    '<div class="row g-3"><div class="col-xl-7"><div class="card-x"><div class="card-head"><i class="bi bi-exclamation-diamond text-danger"></i><h2 class="card-title-x">Perlu perhatian</h2></div><div class="table-wrap"><table class="table-x"><thead><tr><th>Atlet</th><th>Cabor</th><th>Status</th><th>Catatan</th><th></th></tr></thead><tbody>' +
    (unfit.length ? unfit.slice(0, 8).map(a => '<tr><td>' + whoCell(a) + '</td><td>' + esc(a.Cabor) + '</td><td>' + statusBadge(a.StatusKelaikan) + '</td><td class="small">' + esc(a.CatatanKelaikan || '-') + '</td>' +
      '<td><button class="btn btn-sm btn-ghost" onclick="openProfil(\'' + a.ID + '\')">Tinjau</button></td></tr>').join('') : '<tr><td colspan="5" class="text-center text-muted small py-4">Tidak ada atlet berstatus Unfit.</td></tr>') +
    '</tbody></table></div></div></div><div class="col-xl-5">' + insightBox(ins.length ? ins : ['Data hari ini belum cukup untuk dianalisis.']) + '</div></div>';
  const b = chartBase();
  mkChart('chCabor', { type: 'bar', data: { labels: d.perCabor.map(c => c.cabor), datasets: [{ label: 'Kehadiran %', data: d.perCabor.map(c => c.persen),
    backgroundColor: d.perCabor.map((c, i) => i === 0 ? '#F26B1D' : '#13315C'), borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { max: 100, ticks: { color: b.tick } } } } });
  mkChart('chTren', { type: 'line', data: { labels: d.tren.map(t => t.tanggal.substring(8) + '/' + t.tanggal.substring(5, 7)), datasets: [
    { label: 'Kehadiran %', data: d.tren.map(t => t.persen), borderColor: '#13315C', backgroundColor: 'rgba(19,49,92,.08)', fill: true, tension: .35, spanGaps: true, pointRadius: 2 },
    { label: 'Target 90%', data: d.tren.map(() => 90), borderColor: '#F26B1D', borderDash: [6, 4], pointRadius: 0 }] }, options: { scales: { y: { max: 100 } } } });
  const kat = ['Medis', 'Terapi', 'Psikologi', 'Lainnya'];
  mkChart('chKunj', { type: 'bar', data: { labels: d.mingguan.map(m => m.label), datasets: kat.map((x, i) => ({ label: x, data: d.mingguan.map(m => m.data[x] || 0), backgroundColor: [PAL[0], PAL[2], PAL[6], PAL[3]][i], borderRadius: 4 })) },
    options: { scales: { x: { stacked: true }, y: { stacked: true } } } });
  mkChart('chKel', { type: 'doughnut', data: { labels: ['Fit', 'Fit dengan Restriksi', 'Unfit', 'Belum Diperiksa'], datasets: [{ data: [d.kelaikan.Fit, d.kelaikan['Fit with Restriction'], d.kelaikan.Unfit, d.kelaikan['Belum Diperiksa']],
    backgroundColor: ['#15803D', '#D97706', '#B91C1C', '#CBD5E1'], borderWidth: 0 }] }, options: { cutout: '68%' } });
  clearInterval(App._pollMon);
  App._pollMon = setInterval(() => { if (App.section === 'dashboard' && !document.hidden && Date.now() - (App.c2.dashAt || 0) > (Date.now() - (App.aktifAt || 0) > 120000 ? 180000 : 60000)) { apiT('getDashboardV2').then(r => { App.c2.dash = r.data; App.c2.dashAt = Date.now(); if (App.section === 'dashboard') renderSection('dashboard'); }).catch(() => {}); } }, 20000);
}
function dashTabs() {
  const t = App.ui.dashTab || 'pembinaan';
  return '<div class="tabs-x mb-3"><button class="' + (t === 'pembinaan' ? 'active' : '') + '" onclick="App.ui.dashTab=\'pembinaan\';renderSection(\'dashboard\')"><i class="bi bi-speedometer2"></i> Operasional & Pembinaan</button>' +
    '<button class="' + (t === 'klinis' ? 'active' : '') + '" onclick="App.ui.dashTab=\'klinis\';renderSection(\'dashboard\')"><i class="bi bi-heart-pulse"></i> Kontrol Klinis</button></div>';
}
function renderKeuHome(el) {
  const n = (V2().antrean || {}).verifikasi || 0;
  el.innerHTML = '<div class="field-narrow">' + fieldHomeHTML(false) + '</div>' + pageHead('Keuangan', 'Administrasi Rekening & NPWP', 'Verifikasi data rekening dan NPWP untuk keperluan administrasi.') +
    '<div class="row g-3">' + kpi('#D97706', 'bi-hourglass-split', 'Menunggu verifikasi', n, 'data', '<a href="javascript:void(0)" onclick="navigateTo(\'verifikasi\')">Buka antrean →</a>') + '</div>' +
    '<div class="card-x card-pad mt-3"><b>Ekspor rekening & NPWP</b><p class="small text-muted mb-2">Berisi nomor lengkap (terdekripsi). Wajib konfirmasi ulang kata sandi; setiap ekspor tercatat di log audit.</p>' +
    '<button class="btn btn-navy" onclick="eksporRekening()"><i class="bi bi-file-earmark-spreadsheet"></i> Ekspor XLSX</button></div>';
}

// ════════════════════════════════════════════════════════════
// V2-18. PEMANTAUAN PRESENSI REAL-TIME (W-16) & REVIEW VALIDASI (W-17)
// ════════════════════════════════════════════════════════════

function loadMonitor(force) {
  const tgl = App.ui.monTgl || todayISO();
  return apiT('getPresensiPantau', tgl).then(r => { App.c2.monitor = r.data; App.c2.monAt = Date.now(); return r.data; });
}
function renderMonitor(el) {
  const d = App.c2.monitor, tgl = App.ui.monTgl || todayISO();
  const f = App.ui.monF || (App.ui.monF = { q: '', sesi: '', venue: '', cabor: '', status: '' });
  const head = pageHead('Operasional', 'Pemantauan Presensi', 'Kehadiran atlet & personel di seluruh venue dengan verifikasi wajah dan geofence GPS.',
    (tgl === todayISO() ? '<span class="live-dot">Live</span>' : '') + '<input type="date" class="form-control" style="width:auto" value="' + tgl + '" max="' + todayISO() + '" onchange="App.ui.monTgl=this.value;App.c2.monitor=null;renderSection(\'monitor\')">' +
    '<button class="btn btn-outline-x" onclick="eksporPresensiBulan(\'' + tgl.substring(0, 7) + '\', \'Presensi\', this)"><i class="bi bi-file-earmark-spreadsheet"></i> Ekspor bulan</button>' +
    '<button class="btn btn-navy" onclick="App.c2.monitor=null;renderSection(\'monitor\')"><i class="bi bi-arrow-repeat"></i> Muat ulang</button>');
  if (!d || d.tanggal !== tgl) {
    el.innerHTML = head + skeleton(3);
    loadMonitor().then(() => { if (App.section === 'monitor') renderSection('monitor'); }).catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const rows = d.rows, atletHadir = new Set(rows.filter(r => r.Peran === 'ATLET').map(r => r.IDAkun)), staf = new Set(rows.filter(r => r.Peran !== 'ATLET').map(r => r.IDAkun));
  const tinjau = rows.filter(r => r.Status === 'PERLU_TINJAU'), telat = rows.filter(r => r.Terlambat === 'YA');
  const perVenue = {}; rows.forEach(r => { if (r.IDVenue) perVenue[r.IDVenue] = (perVenue[r.IDVenue] || 0) + 1; });
  const venues = V2().venues || [];
  const list = rows.filter(r => (!f.sesi || r.Sesi === f.sesi) && (!f.venue || r.IDVenue === f.venue) && (!f.cabor || r.Cabor === f.cabor) && (!f.status || r.Status === f.status) &&
    (!f.q || (r.Nama + ' ' + r.Cabor + ' ' + r.NamaVenue).toLowerCase().indexOf(f.q.toLowerCase()) > -1)).sort((a, b) => (b.JamMasuk || '').localeCompare(a.JamMasuk || ''));
  const cabors = Array.from(new Set(rows.map(r => r.Cabor).filter(x => x))).sort();
  el.innerHTML = head + (tgl < todayISO() ? archiveBanner(tgl.substring(0, 7)) : '') +
    '<div class="row g-3 mb-3">' + kpi('#13315C', 'bi-people', 'Atlet hadir', atletHadir.size, '/' + d.totalAtlet, Math.round(atletHadir.size / Math.max(1, d.totalAtlet) * 100) + '% dari target') +
    kpi('#0E9F9A', 'bi-person-badge', 'Personel hadir', staf.size, 'orang', 'Pelatih, medis & pendukung') +
    kpi('#D97706', 'bi-hourglass-split', 'Perlu ditinjau', tinjau.length, 'entri', tinjau.length && a2().val ? '<a href="javascript:void(0)" onclick="bukaValidasi()">Mulai tinjau →</a>' : 'Skor wajah / radius / offline') +
    kpi('#B91C1C', 'bi-alarm', 'Terlambat · Izin', telat.length + ' · ' + d.izin.length, '', 'Izin & sakit disetujui hari ini') + '</div>' +
    '<div class="grid-2 mb-3"><div class="card-x"><div class="card-head"><i class="bi bi-map text-danger"></i><h2 class="card-title-x">Peta venue & geofence</h2></div><div class="card-pad"><div class="map-box" id="monMap"></div></div></div>' +
    '<div class="card-x"><div class="card-head"><i class="bi bi-buildings text-danger"></i><h2 class="card-title-x">Ringkasan per venue</h2></div><div class="card-pad d-flex flex-column gap-2" style="max-height:356px;overflow:auto">' +
    venues.map(v => { const n = perVenue[v.ID] || 0, mx = Math.max(1, ...Object.values(perVenue));
      return '<div class="venue-card"><div class="d-flex"><b>' + esc(v.Nama) + '</b><span class="ms-auto mono fw-bold">' + n + '</span></div><small class="text-muted">' + esc(v.CaborTerkait || '') + ' · radius ' + esc(v.Radius) + ' m</small>' +
        '<div class="bar"><span style="width:' + Math.round(n / mx * 100) + '%"></span></div></div>'; }).join('') + '</div></div></div>' +
    '<div class="card-x"><div class="card-head flex-wrap gap-2"><h2 class="card-title-x">Log presensi</h2><div class="chips-f ms-auto">' +
    [['', 'Semua', rows.length], ['PERLU_TINJAU', 'Perlu tinjau', tinjau.length], ['VALID', 'Valid', rows.filter(r => r.Status === 'VALID').length], ['DITOLAK', 'Ditolak', rows.filter(r => r.Status === 'DITOLAK').length]]
      .map(x => '<button class="' + (f.status === x[0] ? 'active' : '') + '" onclick="App.ui.monF.status=\'' + x[0] + '\';renderSection(\'monitor\')">' + x[1] + '<span class="n">' + x[2] + '</span></button>').join('') + '</div></div>' +
    '<div class="filter-bar px-3 pb-2 d-flex flex-wrap gap-2"><input class="form-control" style="max-width:240px" placeholder="Cari nama, cabor, venue…" value="' + esc(f.q) + '" oninput="App.ui.monF.q=this.value;monTable()">' +
    '<select class="form-select" style="max-width:150px" onchange="App.ui.monF.sesi=this.value;monTable()"><option value="">Semua sesi</option><option value="PAGI" ' + (f.sesi === 'PAGI' ? 'selected' : '') + '>Pagi</option><option value="SORE" ' + (f.sesi === 'SORE' ? 'selected' : '') + '>Sore</option></select>' +
    '<select class="form-select" style="max-width:200px" onchange="App.ui.monF.venue=this.value;monTable()"><option value="">Semua venue</option>' + venues.map(v => '<option value="' + v.ID + '" ' + (f.venue === v.ID ? 'selected' : '') + '>' + esc(v.Nama) + '</option>').join('') + '</select>' +
    '<select class="form-select" style="max-width:180px" onchange="App.ui.monF.cabor=this.value;monTable()"><option value="">Semua cabor</option>' + cabors.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
    '<div class="table-wrap" id="monTbl">' + monTableHTML(list) + '</div></div>';
  mkMap('monMap').then(m => { if (m) venueLayer(m, venues, perVenue); }).catch(() => { const x = $('#monMap'); if (x) x.innerHTML = '<div class="cam-msg" style="color:var(--muted)">Peta tidak dapat dimuat.</div>'; });
  clearInterval(App._pollMon);
  if (tgl === todayISO()) App._pollMon = setInterval(() => { if (App.section === 'monitor' && !document.hidden && !$('.drawer-x.show')) loadMonitor().then(() => { if (App.section === 'monitor') monTable(true); }).catch(() => {}); }, 60000);
}
function monTable(refreshAll) {
  if (refreshAll) return renderSection('monitor');
  const d = App.c2.monitor, f = App.ui.monF;
  const list = d.rows.filter(r => (!f.sesi || r.Sesi === f.sesi) && (!f.venue || r.IDVenue === f.venue) && (!f.cabor || r.Cabor === f.cabor) && (!f.status || r.Status === f.status) &&
    (!f.q || (r.Nama + ' ' + r.Cabor + ' ' + r.NamaVenue).toLowerCase().indexOf(f.q.toLowerCase()) > -1)).sort((a, b) => (b.JamMasuk || '').localeCompare(a.JamMasuk || ''));
  $('#monTbl').innerHTML = monTableHTML(list);
}
function monTableHTML(list) {
  if (!list.length) return '<div class="p-4">' + emptyState('bi-calendar-x', 'Belum ada presensi', 'Tidak ada data presensi yang sesuai filter.') + '</div>';
  return '<table class="table-x"><thead><tr><th>Nama</th><th>Cabor / Peran</th><th>Venue</th><th>Sesi</th><th>Masuk</th><th>Pulang</th><th>Wajah</th><th>Jarak</th><th>Status</th><th></th></tr></thead><tbody>' +
    list.slice(0, 400).map(r => '<tr><td><b>' + esc(r.Nama) + '</b>' + (r.Offline === 'YA' ? ' ' + pill('p-info', 'bi-wifi-off', 'Offline') : '') + '</td><td class="small">' + esc(r.Cabor || '-') + '<br><span class="text-muted">' + esc((App.data.roles || {})[r.Peran] || r.Peran) + '</span></td>' +
      '<td class="small">' + esc(r.NamaVenue || '—') + '</td><td>' + (r.Sesi === 'PAGI' ? 'Pagi' : 'Sore') + '</td><td class="mono">' + jam5(r.JamMasuk) + (r.Terlambat === 'YA' ? ' <i class="bi bi-alarm text-warning" title="Terlambat"></i>' : '') + '</td>' +
      '<td class="mono">' + jam5(r.JamPulang) + '</td><td class="mono fw-bold ' + skorCls(r.SkorMasuk) + '">' + (r.SkorMasuk ? r.SkorMasuk + '%' : '—') + '</td><td class="mono">' + (r.Jarak ? r.Jarak + ' m' : '—') + '</td>' +
      '<td>' + presPill(r.Status) + '</td><td>' + (a2().val || a2().pres ? '<button class="btn btn-sm btn-ghost" onclick="bukaValidasi(\'' + r.ID + '\')">' + (r.Status === 'PERLU_TINJAU' && a2().val ? 'Tinjau' : 'Detail') + '</button>' : '') + '</td></tr>').join('') +
    '</tbody></table>' + (list.length > 400 ? '<div class="table-foot small text-muted">Menampilkan 400 dari ' + list.length + ' baris — gunakan filter.</div>' : '');
}
function bukaValidasi(id) {
  const d = App.c2.monitor;
  if (!d) return;
  const q = d.rows.filter(r => r.Status === 'PERLU_TINJAU');
  App.ui.valQueue = id && !q.some(r => r.ID === id) ? [d.rows.find(r => r.ID === id)] : q;
  App.ui.valIdx = Math.max(0, App.ui.valQueue.findIndex(r => r.ID === id));
  navigateTo('validasi');
}
function renderValidasi(el) {
  const q = App.ui.valQueue || [], i = App.ui.valIdx || 0, r = q[i];
  if (!r) { el.innerHTML = pageHead('Validasi', 'Review Validasi', '') + emptyState('bi-check2-all', 'Antrean kosong', 'Semua presensi sudah ditinjau.', '<button class="btn btn-navy" onclick="navigateTo(\'monitor\')">Kembali ke pemantauan</button>'); return; }
  const ym = r.Tanggal.substring(0, 7), skor = Number(r.SkorMasuk) || 0, amb = V2().presensiCfg.ambang || 65;
  const v = (V2().venues || []).find(x => x.ID === r.IDVenue);
  el.innerHTML = pageHead('Validasi', 'Review Validasi Presensi', 'Bandingkan swafoto langsung dengan foto acuan, lalu periksa lokasi.',
    '<button class="btn btn-outline-x" onclick="navigateTo(\'monitor\')"><i class="bi bi-arrow-left"></i> Pemantauan</button>' +
    '<div class="d-flex align-items-center gap-1"><button class="btn btn-outline-x" ' + (i === 0 ? 'disabled' : '') + ' onclick="App.ui.valIdx--;renderSection(\'validasi\')"><i class="bi bi-chevron-left"></i></button>' +
    '<span class="small fw-bold px-2">' + (i + 1) + ' dari ' + q.length + '</span><button class="btn btn-outline-x" ' + (i >= q.length - 1 ? 'disabled' : '') + ' onclick="App.ui.valIdx++;renderSection(\'validasi\')"><i class="bi bi-chevron-right"></i></button></div>') +
    '<div class="grid-2 w-55"><div class="d-flex flex-column gap-3"><div class="card-x card-pad"><div class="photo-pair"><div class="photo-frame" id="vfLive"><span class="cap">Swafoto langsung</span><span class="spinner-inline" style="border-color:var(--border);border-top-color:var(--navy)"></span></div>' +
    '<div class="gauge" style="--v:' + skor + ';--c:' + (skor >= 85 ? '#15803D' : skor >= amb ? '#D97706' : '#B91C1C') + '"><b>' + (skor ? skor + '%' : '—') + '</b></div>' +
    '<div class="photo-frame" id="vfRef"><span class="cap">Foto acuan</span><span class="spinner-inline" style="border-color:var(--border);border-top-color:var(--navy)"></span></div></div>' +
    '<div class="small text-muted text-center mt-2">Ambang kecocokan: ' + amb + '% · dihitung server dari deskriptor wajah 128 dimensi</div></div>' +
    '<div class="card-x card-pad"><b class="d-block mb-2"><i class="bi bi-geo-alt"></i> Verifikasi lokasi</b><div class="map-box sm" id="vfMap"></div><div class="small mt-2">' +
    (r.Jarak ? 'Jarak ke ' + esc(r.NamaVenue) + ': <b>' + esc(r.Jarak) + ' m</b> (radius ' + esc(v ? v.Radius : '-') + ' m, akurasi ±' + esc(r.Akurasi || '-') + ' m)' : 'Lokasi GPS tidak tersedia.') + '</div></div></div>' +
    '<div class="d-flex flex-column gap-3"><div class="card-x card-pad"><div class="d-flex align-items-center gap-2 mb-2"><h2 class="card-title-x mb-0">' + esc(r.Nama) + '</h2><span class="ms-auto">' + presPill(r.Status) + '</span></div>' +
    '<dl class="kv2"><dt>Peran / Cabor</dt><dd>' + esc((App.data.roles || {})[r.Peran] || r.Peran) + ' · ' + esc(r.Cabor || '-') + '</dd><dt>Tanggal & sesi</dt><dd>' + fmtDate(r.Tanggal, true) + ' · ' + (r.Sesi === 'PAGI' ? 'Pagi' : 'Sore') + '</dd>' +
    '<dt>Masuk / pulang</dt><dd class="mono">' + jam5(r.JamMasuk) + ' / ' + jam5(r.JamPulang) + (r.Terlambat === 'YA' ? ' · terlambat' : '') + '</dd><dt>Perangkat</dt><dd class="code">' + esc(r.IDPerangkat || '-') + '</dd>' +
    '<dt>Dikirim offline</dt><dd>' + (r.Offline === 'YA' ? 'Ya' : 'Tidak') + '</dd><dt>Penanda</dt><dd>' + esc((r.Alasan || '-').replace(/\s*\[[^\]]+\]$/, '')) + '</dd>' +
    (r.DivalidasiOleh ? '<dt>Divalidasi</dt><dd>' + esc(r.DivalidasiOleh) + (r.CatatanValidasi ? ' — ' + esc(r.CatatanValidasi) : '') + '</dd>' : '') + '</dl></div>' +
    (a2().val ? '<div class="card-x card-pad">' + (r.Status !== 'PERLU_TINJAU' ? '<div class="notice notice-info small mb-2"><i class="bi bi-info-circle"></i> Presensi ini sudah berstatus ' + esc(r.Status === 'VALID' ? 'Valid' : r.Status === 'DITOLAK' ? 'Ditolak' : r.Status) + '. Ubah keputusan hanya bila ada koreksi — perubahan tercatat di log audit.</div>' : '') + '<label class="form-label">Catatan keputusan</label><textarea class="form-control mb-2" id="vfCat" rows="2" placeholder="Wajib diisi bila ditolak"></textarea>' +
      '<button class="btn btn-success-x btn-lg w-100 mb-2" onclick="putuskanPres(\'VALID\', this)"><i class="bi bi-check2-circle"></i> Validasi Presensi</button>' +
      '<button class="btn btn-outline-x btn-lg w-100" style="color:#B91C1C;border-color:#FCA5A5" onclick="putuskanPres(\'DITOLAK\', this)"><i class="bi bi-x-octagon"></i> Tolak</button></div>' : '') + '</div></div>';
  const loadImg = (box, jenis, a, b) => apiT('getFotoBukti', jenis, a, b).then(x => { const el2 = $(box); if (el2) el2.innerHTML = '<img src="' + x.data.url + '" alt="">' + el2.querySelector('.cap').outerHTML; })
    .catch(e => { const el2 = $(box); if (el2) el2.innerHTML = el2.querySelector('.cap').outerHTML + '<small class="p-3 text-center">' + esc(e.message) + '</small>'; });
  if (r.IDFotoMasuk) loadImg('#vfLive', 'PRES_MASUK', ym, r.ID); else $('#vfLive').innerHTML = '<span class="cap">Swafoto langsung</span><small>Tanpa foto</small>';
  if (is('SUPERADMIN', 'PENGAWAS', 'KOORDINATOR', 'MONITORING')) loadImg('#vfRef', 'WAJAH', '', r.IDAkun); else $('#vfRef').innerHTML = '<span class="cap">Foto acuan</span><small class="p-3 text-center">Hanya Super Admin & Pengawas</small>';
  if (r.Lat) mkMap('vfMap', Number(r.Lat), Number(r.Lng), 15).then(m => { if (!m) return; if (v) venueLayer(m, [v]);
    L.circleMarker([Number(r.Lat), Number(r.Lng)], { radius: 8, color: '#E61730', fillColor: '#E61730', fillOpacity: .9 }).addTo(m).bindTooltip('Posisi pengguna'); if (v) m.fitBounds([[Number(r.Lat), Number(r.Lng)], [Number(v.Lat), Number(v.Lng)]], { padding: [40, 40] }); }).catch(() => {});
  else $('#vfMap').innerHTML = '<div class="cam-msg" style="color:var(--muted)">Tidak ada koordinat.</div>';
}
function putuskanPres(kep, btn) {
  const r = App.ui.valQueue[App.ui.valIdx], cat = $('#vfCat').value.trim();
  if (kep === 'DITOLAK' && cat.length < 3) return markInvalid($('#vfCat'), 'Alasan penolakan wajib diisi.');
  btnBusy(btn, true, 'Menyimpan…');
  apiT('validasiPresensi', r.Tanggal.substring(0, 7), r.ID, kep, cat).then(res => {
    const m = App.c2.monitor; if (m) { const k = m.rows.findIndex(x => x.ID === r.ID); if (k > -1) m.rows[k] = res.data; }
    App.ui.valQueue.splice(App.ui.valIdx, 1);
    if (App.ui.valIdx >= App.ui.valQueue.length) App.ui.valIdx = Math.max(0, App.ui.valQueue.length - 1);
    if (App.data.v2.antrean.validasi) App.data.v2.antrean.validasi--;
    showToast(kep === 'VALID' ? 'Divalidasi' : 'Ditolak', res.message, kep === 'VALID' ? 'success' : 'info');
    renderNavigation(); renderSection('validasi');
  }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
async function eksporPresensiBulan(ym, kind, btn) {
  btnBusy(btn, true, 'Menyiapkan…');
  try {
    const r = await apiT('getPresensiBulan', ym, kind);
    const rows = r.data.rows;
    if (kind === 'Presensi') {
      const cols = ['Tanggal', 'Sesi', 'Nama', 'Peran', 'Cabor', 'Venue', 'Masuk', 'Pulang', 'Terlambat', 'Skor Wajah Masuk', 'Skor Wajah Pulang', 'Jarak (m)', 'Status', 'Penanda', 'Divalidasi Oleh', 'Catatan', 'Offline'];
      await exportXlsx('Rekap_Presensi_' + ym + '.xlsx', [{ name: 'Presensi ' + ym, cols: cols, rows: rows.map(x => [x.Tanggal, x.Sesi, x.Nama, x.Peran, x.Cabor, x.NamaVenue, x.JamMasuk, x.JamPulang, x.Terlambat,
        x.SkorMasuk, x.SkorPulang, x.Jarak, x.Status, x.Alasan, x.DivalidasiOleh, x.CatatanValidasi, x.Offline]) }, rekapPerOrang(rows)]);
    } else {
      const cols = ['Tanggal', 'Waktu', 'Petugas', 'Peran', 'Jenis Kegiatan', 'Atlet', 'Cabor', 'Venue', 'Catatan', 'Skor Wajah', 'Status', 'Revisi'];
      await exportXlsx('Rekap_Logbook_' + ym + '.xlsx', [{ name: 'Logbook ' + ym, cols: cols, rows: rows.map(x => [x.Tanggal, x.Waktu, x.NamaPetugas, x.PeranPetugas, x.JenisKegiatan, x.NamaAtlet, x.Cabor, x.NamaVenue, x.Catatan, x.SkorWajah, x.Status, x.Revisi]) }]);
    }
  } catch (e) { showToast('Ekspor gagal', e.message, 'danger'); }
  btnBusy(btn, false);
}
function rekapPerOrang(rows) {
  const p = {};
  rows.forEach(r => { const o = p[r.IDAkun] || (p[r.IDAkun] = { n: r.Nama, c: r.Cabor, h: new Set(), s: 0, t: 0, v: 0, x: 0 }); o.h.add(r.Tanggal); o.s++; if (r.Terlambat === 'YA') o.t++; if (r.Status === 'VALID') o.v++; if (r.Status === 'DITOLAK') o.x++; });
  return { name: 'Rekap per orang', cols: ['Nama', 'Cabor', 'Hari hadir', 'Sesi', 'Terlambat', 'Valid', 'Ditolak'], rows: Object.values(p).sort((a, b) => a.n.localeCompare(b.n)).map(o => [o.n, o.c, o.h.size, o.s, o.t, o.v, o.x]) };
}

// ════════════════════════════════════════════════════════════
// V2-19. LOGBOOK ADMIN (W-18) & IZIN ADMIN (W-19)
// ════════════════════════════════════════════════════════════

function renderLogAdmin(el) {
  const ym = App.ui.ymSel || ymNow(), d = App.c2.logbook[ym], f = App.ui.lgF || (App.ui.lgF = { jenis: '', q: '' });
  const head = pageHead('Operasional', 'Logbook Kunjungan & Pendampingan', 'Jurnal kunjungan tim medis, psikologi, dan pendukung di lapangan.',
    '<select class="form-select" style="min-width:190px" onchange="App.ui.ymSel=this.value;renderSection(\'logadmin\')">' + ymOptions(ym) + '</select>' +
    '<button class="btn btn-outline-x" onclick="eksporPresensiBulan(\'' + ym + '\', \'Logbook\', this)"><i class="bi bi-file-earmark-spreadsheet"></i> Ekspor XLSX</button>' +
    '<button class="btn btn-navy" onclick="cetakLogbook(\'' + ym + '\')"><i class="bi bi-printer"></i> Cetak PDF</button>');
  if (!d) {
    el.innerHTML = head + skeleton(3);
    apiT('getLogbook', ym).then(r => { App.c2.logbook[ym] = r.data; if (App.section === 'logadmin') renderSection('logadmin'); }).catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const rows = d.rows, today = rows.filter(r => r.Tanggal === todayISO());
  const cnt = j => rows.filter(r => r.JenisKegiatan === j).length;
  const list = rows.filter(r => (!f.jenis || r.JenisKegiatan === f.jenis) && (!f.q || (r.NamaPetugas + ' ' + r.NamaAtlet + ' ' + r.Cabor + ' ' + r.Catatan).toLowerCase().indexOf(f.q.toLowerCase()) > -1));
  el.innerHTML = head + archiveBanner(ym) +
    '<div class="row g-3 mb-3">' + kpi('#13315C', 'bi-journal-medical', 'Kunjungan hari ini', today.length, 'sesi', rows.length + ' kunjungan bulan ini') +
    kpi('#0E9F9A', 'bi-heart-pulse', 'Medis & terapi', cnt('Pemeriksaan Medis') + cnt('Terapi / Fisioterapi') + cnt('Recovery & Massage'), 'sesi', 'Bulan ' + ymLabel(ym)) +
    kpi('#7C3AED', 'bi-chat-heart', 'Sesi psikologi', cnt('Sesi Psikologi'), 'sesi', 'Bulan ' + ymLabel(ym)) +
    kpi('#D97706', 'bi-hourglass-split', 'Perlu tinjau', rows.filter(r => r.Status === 'PERLU_TINJAU').length, 'entri', 'Skor wajah / lokasi') + '</div>' +
    '<div class="card-x"><div class="card-head flex-wrap gap-2"><div class="chips-f"><button class="' + (!f.jenis ? 'active' : '') + '" onclick="App.ui.lgF.jenis=\'\';renderSection(\'logadmin\')">Semua<span class="n">' + rows.length + '</span></button>' +
    JENIS_KEG.filter(j => cnt(j)).map(j => '<button class="' + (f.jenis === j ? 'active' : '') + '" onclick="App.ui.lgF.jenis=\'' + j + '\';renderSection(\'logadmin\')"><span class="dot-k" style="background:' + jenisWarna(j) + '"></span>' + j + '<span class="n">' + cnt(j) + '</span></button>').join('') + '</div>' +
    '<input class="form-control ms-auto" style="max-width:260px" placeholder="Cari petugas, atlet, catatan…" value="' + esc(f.q) + '" oninput="App.ui.lgF.q=this.value;clearTimeout(App._lgq);App._lgq=setTimeout(()=>renderSection(\'logadmin\'),250)"></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Waktu</th><th>Petugas</th><th>Atlet / Cabor</th><th>Kegiatan</th><th>Venue</th><th>Wajah</th><th>Status</th><th></th></tr></thead><tbody>' +
    (list.length ? list.slice(0, 300).map(r => '<tr class="clickable" onclick="logDetail(\'' + r.ID + '\')"><td class="mono small">' + fmtDate(r.Tanggal) + '<br>' + jam5(r.Waktu) + '</td><td><b>' + esc(r.NamaPetugas) + '</b><br><small class="text-muted">' +
      esc((App.data.roles || {})[r.PeranPetugas] || r.PeranPetugas) + '</small></td><td>' + esc(r.NamaAtlet || '—') + '<br><small class="text-muted">' + esc(r.Cabor) + '</small></td>' +
      '<td><span class="dot-k" style="background:' + jenisWarna(r.JenisKegiatan) + '"></span>' + esc(r.JenisKegiatan) + '</td><td class="small">' + esc(r.NamaVenue || '—') + '</td><td class="mono ' + skorCls(r.SkorWajah) + '">' + (r.SkorWajah ? r.SkorWajah + '%' : '—') + '</td>' +
      '<td>' + presPill(r.Status) + '</td><td><i class="bi bi-chevron-right text-muted"></i></td></tr>').join('') : '<tr><td colspan="8" class="py-4">' + emptyState('bi-journal', 'Tidak ada logbook', 'Belum ada logbook yang sesuai filter.') + '</td></tr>') +
    '</tbody></table></div></div>';
}
function drawer(title, body) {
  closeDrawer();
  document.body.insertAdjacentHTML('beforeend', '<div class="drawer-bg" id="drawerBg" onclick="closeDrawer()"></div><aside class="drawer-x" id="drawerX" role="dialog" aria-label="' + esc(title) + '"><div class="dh"><b class="grow">' + esc(title) +
    '</b><button class="icon-btn" onclick="closeDrawer()" aria-label="Tutup"><i class="bi bi-x-lg"></i></button></div><div class="db">' + body + '</div></aside>');
  requestAnimationFrame(() => { $('#drawerBg').classList.add('show'); $('#drawerX').classList.add('show'); });
}
function closeDrawer() { const a = $('#drawerX'), b = $('#drawerBg'); if (a) a.remove(); if (b) b.remove(); }
function logDetail(id) {
  const ym = App.ui.ymSel || ymNow(), r = ((App.c2.logbook[ym] || {}).rows || []).find(x => x.ID === id);
  if (!r) return;
  const dok = String(r.IDDokumentasi || '').split(',').filter(x => x);
  const taut = r.TautanRekam ? r.TautanRekam.split(':') : null;
  drawer('Detail logbook', '<div class="d-flex align-items-center gap-2 mb-2"><span class="dot-k" style="background:' + jenisWarna(r.JenisKegiatan) + '"></span><b>' + esc(r.JenisKegiatan) + '</b><span class="ms-auto">' + presPill(r.Status) + '</span></div>' +
    '<dl class="kv2 mb-3"><dt>Petugas</dt><dd>' + esc(r.NamaPetugas) + '</dd><dt>Waktu</dt><dd>' + fmtDate(r.Tanggal, true) + ' ' + jam5(r.Waktu) + '</dd><dt>Atlet</dt><dd>' + esc(r.NamaAtlet || '—') + ' · ' + esc(r.Cabor) + '</dd>' +
    '<dt>Venue</dt><dd>' + esc(r.NamaVenue || '—') + '</dd><dt>Skor wajah</dt><dd class="' + skorCls(r.SkorWajah) + '">' + (r.SkorWajah ? r.SkorWajah + '%' : '—') + '</dd>' + (r.Alasan ? '<dt>Penanda</dt><dd>' + esc(r.Alasan) + '</dd>' : '') +
    (Number(r.Revisi) ? '<dt>Revisi</dt><dd>' + esc(r.Revisi) + ' kali (tercatat di log audit)</dd>' : '') + '</dl><b class="d-block mb-1">Catatan tindakan</b><p class="small" style="white-space:pre-wrap">' + esc(r.Catatan) + '</p>' +
    (taut ? '<div class="sens-box small mb-3"><i class="bi bi-link-45deg"></i> Tertaut ke ' + (taut[0] === 'SOAP' ? 'rekam medis SOAP' : 'sesi terapi') + (byId(taut[0] === 'SOAP' ? 'soap' : 'terapi', taut[1]) ? ' · ' + fmtDate(byId(taut[0] === 'SOAP' ? 'soap' : 'terapi', taut[1]).Tanggal) : '') + '</div>' : '') +
    '<b class="d-block mb-2">Bukti foto</b><div class="d-flex gap-2 flex-wrap">' + (r.IDFotoWajah ? '<button class="thumb-btn" style="width:84px;height:84px" onclick="lihatFotoLog(\'' + r.ID + '\',0,this)"><i class="bi bi-person-bounding-box"></i></button>' : '') +
    dok.map((x, k) => '<button class="thumb-btn" style="width:84px;height:84px" onclick="lihatFotoLog(\'' + r.ID + '\',' + (k + 1) + ',this)"><i class="bi bi-image"></i></button>').join('') + (r.IDFotoWajah || dok.length ? '' : '<small class="text-muted">Tidak ada foto.</small>') + '</div>' +
    (r.Lat ? '<div class="map-box sm mt-3" id="lgMap"></div>' : ''));
  if (r.Lat) mkMap('lgMap', Number(r.Lat), Number(r.Lng), 15).then(m => { if (m) L.circleMarker([Number(r.Lat), Number(r.Lng)], { radius: 8, color: '#E61730', fillOpacity: .9 }).addTo(m); }).catch(() => {});
}
function lihatFotoLog(id, idx, btn) {
  const ym = App.ui.ymSel || ymNow();
  btn.innerHTML = '<span class="spinner-inline" style="border-color:var(--border);border-top-color:var(--navy)"></span>';
  apiT('getFotoBukti', 'LOGBOOK', ym, id, idx).then(r => { btn.innerHTML = '<img src="' + r.data.url + '" alt="">'; btn.onclick = () => showPreview({ title: 'Foto bukti', name: 'foto.jpg', mime: 'image/jpeg', base64: r.data.url.split(',')[1] }); })
    .catch(e => { btn.innerHTML = '<i class="bi bi-x"></i>'; showToast('Foto', e.message, 'warning'); });
}
function cetakLogbook(ym) {
  apiT('getLogbook', ym).then(r => {
    const rows = r.data.rows.slice().reverse();
    showPreview({ title: 'Laporan Logbook ' + ymLabel(ym), html: printDoc('Laporan Logbook Kunjungan & Pendampingan', ymLabel(ym) + ' · ' + rows.length + ' kunjungan',
      '<table><thead><tr><th>Tanggal</th><th>Petugas</th><th>Kegiatan</th><th>Atlet / Cabor</th><th>Venue</th><th>Catatan</th><th>Status</th></tr></thead><tbody>' +
      rows.map(x => '<tr><td>' + esc(x.Tanggal) + ' ' + jam5(x.Waktu) + '</td><td>' + esc(x.NamaPetugas) + '</td><td>' + esc(x.JenisKegiatan) + '</td><td>' + esc((x.NamaAtlet ? x.NamaAtlet + ' · ' : '') + x.Cabor) + '</td><td>' +
        esc(x.NamaVenue) + '</td><td>' + esc(x.Catatan) + '</td><td>' + esc(x.Status) + '</td></tr>').join('') + '</tbody></table>', true) });
  }).catch(e => showToast('Gagal', e.message, 'danger'));
}

function renderIzinAdmin(el) {
  const tab = App.ui.izTab || 'MENUNGGU', all = (V2().izin || []).filter(i => i.IDAkun !== App.user.ID || is('SUPERADMIN'));
  const list = all.filter(i => tab === 'SEMUA' || i.Status === tab).slice().reverse();
  const n = s => all.filter(i => i.Status === s).length;
  const bisa = !!a2().izinOk;
  el.innerHTML = pageHead('Operasional', 'Izin, Sakit & Dispensasi', bisa ? 'Tinjau dan putuskan pengajuan izin/sakit.' : 'Pemantauan pengajuan izin/sakit (hanya baca).') +
    '<div class="row g-3 mb-3">' + kpi('#D97706', 'bi-hourglass-split', 'Menunggu', n('MENUNGGU'), 'pengajuan', '') + kpi('#15803D', 'bi-check2-circle', 'Disetujui', n('DISETUJUI'), '', '') +
    kpi('#B91C1C', 'bi-bandaid', 'Sakit aktif', all.filter(i => i.Jenis === 'SAKIT' && i.Status === 'DISETUJUI' && i.TglSelesai >= todayISO()).length, 'orang', 'Masa sakit belum berakhir') +
    kpi('#13315C', 'bi-calendar-x', 'Izin hari ini', all.filter(i => i.Status === 'DISETUJUI' && i.TglMulai <= todayISO() && i.TglSelesai >= todayISO()).length, 'orang', '') + '</div>' +
    '<div class="tabs-x mb-3">' + [['MENUNGGU', 'Menunggu'], ['DISETUJUI', 'Disetujui'], ['DITOLAK', 'Ditolak'], ['SEMUA', 'Semua']].map(t => '<button class="' + (tab === t[0] ? 'active' : '') + '" onclick="App.ui.izTab=\'' + t[0] + '\';renderSection(\'izinadmin\')">' +
      t[1] + (t[0] !== 'SEMUA' ? ' (' + n(t[0]) + ')' : '') + '</button>').join('') + '</div>' +
    '<div class="card-x"><div class="table-wrap"><table class="table-x responsive iz-tabel"><thead><tr><th>Nama</th><th>Jenis</th><th>Periode</th><th>Alasan</th><th>Lampiran</th><th>Status</th><th></th></tr></thead><tbody>' +
    (list.length ? list.map(i => '<tr><td class="iz-nama" data-label="Nama"><b>' + esc(i.Nama) + '</b><br><small class="text-muted">' + esc((App.data.roles || {})[i.Peran] || i.Peran) + (i.Cabor ? ' · ' + esc(i.Cabor) : '') + '</small></td>' +
      '<td data-label="Jenis">' + pill(i.Jenis === 'SAKIT' ? 'p-bad' : 'p-info', i.Jenis === 'SAKIT' ? 'bi-bandaid' : 'bi-calendar-x', i.Jenis === 'SAKIT' ? 'Sakit' : 'Izin') + '<br><small class="text-muted">' + esc(i.Kategori || '') + '</small></td>' +
      '<td class="mono small" data-label="Periode">' + fmtDate(i.TglMulai) + (i.TglSelesai !== i.TglMulai ? '<br>s.d. ' + fmtDate(i.TglSelesai) : '') + '<br>' + esc(i.Hari) + ' hari</td><td class="small iz-alasan" style="max-width:280px" data-label="Alasan">' + esc(i.Alasan) + '</td>' +
      '<td data-label="Lampiran">' + (i.IDBerkas ? '<button class="btn btn-sm btn-outline-x" title="Buka lampiran" aria-label="Buka lampiran ' + esc(i.Nama) + '" onclick="lihatBerkasIzin(\'' + i.ID + '\', this)"><i class="bi bi-paperclip"></i></button>' : '<small class="text-muted">—</small>') + '</td>' +
      '<td data-label="Status">' + presPill(i.Status) + (i.DiputuskanOleh ? '<br><small class="text-muted">' + esc(i.DiputuskanOleh) + '</small>' : '') + '</td>' +
      '<td class="text-nowrap actions">' + (bisa && i.Status === 'MENUNGGU' && i.IDAkun !== App.user.ID ? '<button class="btn btn-sm btn-success-x" title="Setujui" aria-label="Setujui pengajuan ' + esc(i.Nama) + '" onclick="putuskanIzinUI(\'' + i.ID + '\',\'DISETUJUI\')"><i class="bi bi-check2"></i><span class="iz-lbl">Setujui</span></button> ' +
        '<button class="btn btn-sm btn-danger-soft" title="Tolak" aria-label="Tolak pengajuan ' + esc(i.Nama) + '" onclick="putuskanIzinUI(\'' + i.ID + '\',\'DITOLAK\')"><i class="bi bi-x-lg"></i><span class="iz-lbl">Tolak</span></button>' : '') + '</td></tr>').join('') :
      '<tr><td colspan="7" class="py-4">' + emptyState('bi-inbox', 'Tidak ada pengajuan', 'Tidak ada pengajuan pada kategori ini.') + '</td></tr>') + '</tbody></table></div></div>';
}
function putuskanIzinUI(id, st) {
  const i = (V2().izin || []).find(x => x.ID === id);
  openModal((st === 'DISETUJUI' ? 'Setujui' : 'Tolak') + ' pengajuan', '<p class="small mb-2"><b>' + esc(i.Nama) + '</b> · ' + esc(i.Jenis === 'SAKIT' ? 'Sakit' : 'Izin') + ' ' + fmtDate(i.TglMulai) + ' – ' + fmtDate(i.TglSelesai) + '</p>' +
    '<label class="form-label">Catatan ' + (st === 'DITOLAK' ? '<span class="req">*</span>' : '(opsional)') + '</label><textarea class="form-control" id="izCat" rows="3"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn ' + (st === 'DISETUJUI' ? 'btn-success-x' : 'btn-red') + '" id="izOk">' + (st === 'DISETUJUI' ? 'Setujui' : 'Tolak') + '</button>');
  $('#izOk').onclick = () => {
    const c = $('#izCat').value.trim();
    if (st === 'DITOLAK' && c.length < 3) return markInvalid($('#izCat'), 'Alasan wajib diisi.');
    btnBusy($('#izOk'), true, 'Menyimpan…');
    apiT('putuskanIzin', id, st, c).then(r => { const k = App.data.v2.izin.findIndex(x => x.ID === id); App.data.v2.izin[k] = r.data; App.data.v2.antrean.izin = Math.max(0, (App.data.v2.antrean.izin || 1) - 1);
      closeModal(); showToast('Tersimpan', r.message, 'success'); rerender(); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#izOk'), false); });
  };
}

// ════════════════════════════════════════════════════════════
// V2-20. BIODATA & VERIFIKASI (W-27) + DIREKTORI
// ════════════════════════════════════════════════════════════

function renderVerifikasi(el) {
  const bisaVerif = is('SUPERADMIN', 'KEUANGAN');
  const tab = App.ui.vfTab || (bisaVerif ? 'antrean' : 'direktori');
  const tabs = '<div class="tabs-x mb-3">' + (bisaVerif ? '<button class="' + (tab === 'antrean' ? 'active' : '') + '" onclick="App.ui.vfTab=\'antrean\';renderSection(\'verifikasi\')"><i class="bi bi-inboxes"></i> Antrean verifikasi</button>' : '') +
    (!is('KEUANGAN') ? '<button class="' + (tab === 'direktori' ? 'active' : '') + '" onclick="App.ui.vfTab=\'direktori\';renderSection(\'verifikasi\')"><i class="bi bi-person-lines-fill"></i> Direktori biodata</button>' : '') +
    (bisaVerif ? '<button class="' + (tab === 'ekspor' ? 'active' : '') + '" onclick="App.ui.vfTab=\'ekspor\';renderSection(\'verifikasi\')"><i class="bi bi-file-earmark-lock"></i> Ekspor rekening</button>' : '') + '</div>';
  const head = pageHead('Pembinaan', is('KEUANGAN') ? 'Verifikasi Rekening & NPWP' : 'Biodata & Verifikasi', 'Satu akun, satu biodata — termasuk rekening & NPWP terenkripsi.') + tabs;
  if (tab === 'ekspor') { el.innerHTML = head + '<div class="card-x card-pad" style="max-width:640px"><div class="lock-note mb-3"><i class="bi bi-shield-lock-fill"></i><span>Ekspor berisi nomor rekening & NPWP <b>lengkap</b>. Wajib konfirmasi kata sandi; setiap ekspor tercatat di log audit.</span></div>' +
    '<button class="btn btn-navy" onclick="eksporRekening()"><i class="bi bi-file-earmark-spreadsheet"></i> Ekspor XLSX</button></div>'; return; }
  if (tab === 'direktori') return renderBioDirektori(el, head);
  const d = App.c2.verif;
  if (!d) { el.innerHTML = head + skeleton(2); apiT('getVerifikasiData').then(r => { App.c2.verif = r.data; if (App.section === 'verifikasi') renderSection('verifikasi'); }).catch(e => { el.innerHTML = head + emptyState('bi-x-circle', 'Gagal', e.message); }); return; }
  const items = d.wajah.concat(d.biodata).concat(d.keuangan).sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
  App.ui.vfSel = App.ui.vfSel && items.some(x => vfKey(x) === App.ui.vfSel) ? App.ui.vfSel : (items[0] ? vfKey(items[0]) : null);
  const cur = items.find(x => vfKey(x) === App.ui.vfSel);
  el.innerHTML = head + (items.length ? '<div class="grid-2 w-30"><div class="card-x"><div class="card-head"><b>Antrean</b><span class="pill p-orange ms-auto">' + items.length + '</span></div><div class="d-flex flex-column">' +
    items.map(x => '<button class="list-card text-start border-0 ' + (vfKey(x) === App.ui.vfSel ? 'bg-body-secondary' : 'bg-transparent') + '" onclick="App.ui.vfSel=\'' + vfKey(x) + '\';renderSection(\'verifikasi\')"><span class="ava">' + esc(initials(x.Nama)) + '</span>' +
      '<div class="grow min-w-0"><b class="d-block text-truncate">' + esc(x.Nama) + '</b><small class="text-muted">' + { WAJAH: 'Wajah acuan', BIODATA: 'Perubahan biodata', KEUANGAN: 'Rekening & NPWP' }[x.jenis] + ' · ' + fmtDateTime(x.waktu) + '</small></div></button>').join('') +
    '</div></div><div id="vfDetail">' + vfDetailHTML(cur) + '</div></div>' : emptyState('bi-check2-all', 'Antrean kosong', 'Tidak ada data yang menunggu verifikasi.'));
  if (cur) vfLoadMedia(cur);
}
function vfKey(x) { return x.jenis + ':' + (x.ID || x.IDAkun); }
function vfDetailHTML(x) {
  if (!x) return '';
  const nmBio = BIO_UI.reduce((o, f) => (o[f[0]] = f[2], o), {});
  let body = '';
  if (x.jenis === 'WAJAH') body = '<div class="photo-pair mb-3"><div class="photo-frame" id="vfNew"><span class="cap">Wajah baru</span></div><div class="gauge" style="--v:' + (Number(x.Kualitas) || 0) + '"><b>' + (x.Kualitas || '—') + '</b></div>' +
    '<div class="photo-frame"><span class="cap">Acuan lama</span><small class="p-3 text-center">' + (x.punyaAcuanLama ? 'Ada acuan aktif — akan diganti' : 'Belum ada acuan') + '</small></div></div><p class="small text-muted">Pastikan foto menampilkan wajah orang yang benar, jelas, menghadap depan.</p>';
  else if (x.jenis === 'BIODATA') body = '<table class="table-x mb-3"><thead><tr><th>Field</th><th>Nilai lama</th><th>Nilai baru</th></tr></thead><tbody>' +
    Object.keys(x.perubahan).map(k => '<tr><td><b>' + esc(nmBio[k] || k) + '</b></td><td class="text-muted">' + esc(x.perubahan[k].lama || '—') + '</td><td style="background:#FEF3C7;color:#78350F"><b>' + esc(x.perubahan[k].baru) + '</b></td></tr>').join('') + '</tbody></table>' +
    (x.berkas.ktp ? '<button class="btn btn-sm btn-outline-x mb-3" onclick="App.ui.bioTarget=\'' + x.IDAkun + '\';lihatBerkasBio(\'IDBerkasKTP\', this)"><i class="bi bi-person-vcard"></i> Lihat KTP</button>' : '<div class="notice notice-amber">KTP belum diunggah — verifikasi NIK secara manual.</div>');
  else body = (x.namaBeda ? '<div class="notice notice-amber"><i class="bi bi-exclamation-triangle"></i> Nama pemilik rekening berbeda dengan nama di biodata (<b>' + esc(x.NamaBiodata || '-') + '</b>).</div>' : '') +
    '<table class="table-x mb-3"><thead><tr><th>Field</th><th>Saat ini</th><th>Diajukan</th></tr></thead><tbody>' + ['NamaBank', 'NoRekening', 'NamaPemilikRekening', 'NPWP', 'NamaWajibPajak'].map(k =>
      '<tr><td><b>' + { NamaBank: 'Bank', NoRekening: 'No. rekening', NamaPemilikRekening: 'Pemilik', NPWP: 'NPWP', NamaWajibPajak: 'Nama WP' }[k] + '</b></td><td class="masked text-muted">' + esc(x.lama[k] || '—') + '</td>' +
      '<td class="masked" style="' + (x.baru[k] && x.baru[k] !== x.lama[k] ? 'background:#FEF3C7;color:#78350F;font-weight:700' : '') + '">' + esc(x.baru[k] || '—') + '</td></tr>').join('') + '</tbody></table>' +
    '<div class="d-flex flex-wrap gap-2 mb-3"><button class="btn btn-sm btn-outline-x" onclick="vfReveal(\'' + x.IDAkun + '\', this)"><i class="bi bi-eye"></i> Tampilkan nomor lengkap <small class="text-muted">(tercatat di log)</small></button>' +
    (x.berkas.buku ? '<button class="btn btn-sm btn-outline-x" onclick="App.ui.bioTarget=\'' + x.IDAkun + '\';lihatBerkasBio(\'BUKU\', this)"><i class="bi bi-journal-bookmark"></i> Buku tabungan</button>' : '') +
    (x.berkas.npwp ? '<button class="btn btn-sm btn-outline-x" onclick="App.ui.bioTarget=\'' + x.IDAkun + '\';lihatBerkasBio(\'NPWP\', this)"><i class="bi bi-credit-card-2-front"></i> Kartu NPWP</button>' : '') + '</div><div id="vfRev"></div>';
  return '<div class="card-x card-pad"><div class="d-flex align-items-center gap-2 mb-3"><span class="ava lg">' + esc(initials(x.Nama)) + '</span><div><h2 class="card-title-x mb-0">' + esc(x.Nama) + '</h2><small class="text-muted">' +
    esc((App.data.roles || {})[x.Peran] || x.Peran || '') + (x.Cabor ? ' · ' + esc(x.Cabor) : '') + '</small></div><span class="ms-auto">' + pill('p-warn', 'bi-hourglass-split', 'Menunggu') + '</span></div>' + body +
    '<label class="form-label">Catatan keputusan</label><textarea class="form-control mb-3" id="vfNote" rows="2" placeholder="Wajib diisi bila ditolak"></textarea>' +
    '<div class="d-flex gap-2 justify-content-end"><button class="btn btn-outline-x" style="color:#B91C1C" onclick="vfPutus(false, this)"><i class="bi bi-x-octagon"></i> Tolak</button>' +
    '<button class="btn btn-success-x" onclick="vfPutus(true, this)"><i class="bi bi-patch-check"></i> Verifikasi & Terapkan</button></div></div>';
}
function vfLoadMedia(x) {
  if (x.jenis === 'WAJAH') apiT('getFotoBukti', 'WAJAH', '', x.ID).then(r => { const b = $('#vfNew'); if (b) b.innerHTML = '<img src="' + r.data.url + '" alt=""><span class="cap">Wajah baru</span>'; }).catch(() => {});
}
function vfReveal(idAkun, btn) {
  btnBusy(btn, true, 'Membuka…');
  apiT('bukaDataSensitif', idAkun, 'TERTUNDA').then(r => { const v = r.data.nilai || {}; $('#vfRev').innerHTML = '<div class="sens-box masked small mb-3">Rekening: <b>' + esc(v.NoRekening || '-') + '</b><br>NPWP: <b>' + esc(v.NPWP || '-') + '</b></div>'; btn.remove(); })
    .catch(e => { showToast('Ditolak', e.message, 'danger'); btnBusy(btn, false); });
}
function vfPutus(ok, btn) {
  const d = App.c2.verif, x = d.wajah.concat(d.biodata).concat(d.keuangan).find(i => vfKey(i) === App.ui.vfSel), note = $('#vfNote').value.trim();
  if (!ok && note.length < 3) return markInvalid($('#vfNote'), 'Alasan penolakan wajib diisi.');
  btnBusy(btn, true, 'Menyimpan…');
  const call = x.jenis === 'WAJAH' ? apiT('putuskanWajah', x.ID, ok, note) : apiT('putuskanBiodata', x.IDAkun, x.jenis, ok, note);
  call.then(r => {
    ['wajah', 'biodata', 'keuangan'].forEach(k => d[k] = d[k].filter(i => vfKey(i) !== App.ui.vfSel));
    App.data.v2.antrean.verifikasi = Math.max(0, (App.data.v2.antrean.verifikasi || 1) - 1);
    App.c2.bioList = null; App.ui.vfSel = null;
    showToast(ok ? 'Terverifikasi' : 'Ditolak', r.message, ok ? 'success' : 'info'); renderNavigation(); renderSection('verifikasi');
  }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function renderBioDirektori(el, head) {
  const d = App.c2.bioList, f = App.ui.bdF || (App.ui.bdF = { q: '', peran: '', cabor: '', lengkap: '' });
  if (!d) { el.innerHTML = head + skeleton(2); apiT('getBiodataAdmin').then(r => { App.c2.bioList = r.data; if (App.section === 'verifikasi') renderSection('verifikasi'); }).catch(e => { el.innerHTML = head + emptyState('bi-x-circle', 'Gagal', e.message); }); return; }
  const list = d.filter(r => (!f.peran || r.Peran === f.peran) && (!f.cabor || r.Cabor === f.cabor) && (!f.lengkap || (f.lengkap === 'YA' ? r.Kelengkapan >= 100 : r.Kelengkapan < 100)) &&
    (!f.q || (r.Nama + ' ' + r.Email + ' ' + r.Cabor).toLowerCase().indexOf(f.q.toLowerCase()) > -1)).sort((a, b) => a.Nama.localeCompare(b.Nama));
  const avg = d.length ? Math.round(d.reduce((s, r) => s + r.Kelengkapan, 0) / d.length) : 0;
  el.innerHTML = head + '<div class="row g-3 mb-3">' + kpi('#13315C', 'bi-people', 'Akun', d.length, 'orang', '') + kpi('#15803D', 'bi-check2-circle', 'Biodata lengkap', d.filter(r => r.Kelengkapan >= 100).length, '', 'Rata-rata kelengkapan ' + avg + '%') +
    kpi('#D97706', 'bi-bank', 'Rekening terverifikasi', d.filter(r => r.KeuStatus === 'TERVERIFIKASI').length, '', d.filter(r => r.KeuStatus === 'BELUM').length + ' belum mengisi') +
    kpi('#0E9F9A', 'bi-person-bounding-box', 'Wajah acuan aktif', d.filter(r => r.Wajah === 'AKTIF').length, '', d.filter(r => r.Wajah !== 'AKTIF').length + ' belum aktif') + '</div>' +
    '<div class="card-x"><div class="filter-bar p-3 d-flex flex-wrap gap-2"><input class="form-control" style="max-width:260px" placeholder="Cari nama / email / cabor" value="' + esc(f.q) + '" oninput="App.ui.bdF.q=this.value;clearTimeout(App._bdq);App._bdq=setTimeout(()=>renderSection(\'verifikasi\'),250)">' +
    '<select class="form-select" style="max-width:200px" onchange="App.ui.bdF.peran=this.value;renderSection(\'verifikasi\')"><option value="">Semua peran</option>' + Object.keys(App.data.roles || {}).map(r => '<option value="' + r + '" ' + (f.peran === r ? 'selected' : '') + '>' + esc(App.data.roles[r]) + '</option>').join('') + '</select>' +
    '<select class="form-select" style="max-width:180px" onchange="App.ui.bdF.cabor=this.value;renderSection(\'verifikasi\')"><option value="">Semua cabor</option>' + (App.data.cabor || []).map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
    '<select class="form-select" style="max-width:180px" onchange="App.ui.bdF.lengkap=this.value;renderSection(\'verifikasi\')"><option value="">Semua kelengkapan</option><option value="YA" ' + (f.lengkap === 'YA' ? 'selected' : '') + '>Lengkap</option><option value="TIDAK" ' + (f.lengkap === 'TIDAK' ? 'selected' : '') + '>Belum lengkap</option></select>' +
    '<button class="btn btn-outline-x ms-auto" onclick="eksporBiodataList()"><i class="bi bi-download"></i> Ekspor</button></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Nama</th><th>Peran / Cabor</th><th>NIK</th><th>Kelengkapan</th><th>Rekening</th><th>Wajah</th><th></th></tr></thead><tbody>' +
    list.slice(0, 300).map(r => '<tr class="clickable" onclick="App.ui.bioTarget=\'' + r.IDAkun + '\';App.c2.bioDetail=null;navigateTo(\'bioDetail\')"><td><div class="who"><span class="ava">' + esc(initials(r.Nama)) + '</span><div class="min-w-0"><b>' + esc(r.Nama) + '</b><small>' + esc(r.Email) + '</small></div></div></td>' +
      '<td class="small">' + esc((App.data.roles || {})[r.Peran] || r.Peran) + '<br><span class="text-muted">' + esc(r.Cabor || '') + '</span></td><td class="masked small">' + esc(r.NIK || '—') + '</td>' +
      '<td style="min-width:140px"><div class="d-flex align-items-center gap-2"><div class="prog grow"><span style="width:' + r.Kelengkapan + '%"></span></div><b class="mono small">' + r.Kelengkapan + '%</b></div></td>' +
      '<td>' + presPill(r.KeuStatus === 'TERVERIFIKASI' ? 'TERVERIFIKASI' : r.KeuStatus === 'MENUNGGU' ? 'MENUNGGU' : 'BELUM') + '</td><td>' + presPill(r.Wajah) + '</td><td><i class="bi bi-chevron-right text-muted"></i></td></tr>').join('') +
    '</tbody></table></div></div>';
}
function eksporBiodataList() {
  const d = App.c2.bioList || [];
  exportXlsx('Direktori_Biodata.xlsx', [{ name: 'Biodata', cols: ['Nama', 'Email', 'Peran', 'Cabor', 'NIK (tersamar)', 'HP', 'Kelengkapan %', 'Rekening', 'Wajah acuan'],
    rows: d.map(r => [r.Nama, r.Email, (App.data.roles || {})[r.Peran] || r.Peran, r.Cabor, r.NIK, r.HP, r.Kelengkapan, r.KeuStatus, r.Wajah]) }]);
}
function eksporRekening() {
  openModal('Konfirmasi kata sandi', '<p class="small">Ekspor berisi nomor rekening & NPWP lengkap. Masukkan kata sandi Anda untuk melanjutkan.</p><input type="password" class="form-control" id="exPass" autocomplete="current-password">',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="exOk"><i class="bi bi-unlock"></i> Ekspor</button>');
  $('#exOk').onclick = () => {
    btnBusy($('#exOk'), true, 'Memverifikasi…');
    apiT('eksporKeuangan', $('#exPass').value).then(r => { closeModal();
      exportXlsx('Rekening_NPWP_' + todayISO() + '.xlsx', [{ name: 'Rekening & NPWP', cols: ['Nama', 'Peran', 'Cabor', 'Bank', 'No. Rekening', 'Pemilik Rekening', 'Cabang', 'NPWP', 'Nama Wajib Pajak', 'Status'],
        rows: r.data.map(x => [x.Nama, x.Peran, x.Cabor, x.NamaBank, x.NoRekening, x.NamaPemilikRekening, x.CabangBank, x.NPWP, x.NamaWajibPajak, x.Status]) }]); })
      .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#exOk'), false); });
  };
}

// ════════════════════════════════════════════════════════════
// V2-21. TRACER STUDY — ADMIN (W-29, W-30, W-31)
// ════════════════════════════════════════════════════════════

function renderTracerAdmin(el) {
  const rw = a2().tracer === 'rw', tab = App.ui.trTab || 'dashboard';
  const tabs = [['dashboard', 'bi-bar-chart', 'Dashboard'], ['data', 'bi-table', 'Data Alumni'], ['kampanye', 'bi-megaphone', 'Kampanye']].filter(t => t[0] !== 'kampanye' || a2().tracer === 'rw' || a2().tracer === 'r');
  el.innerHTML = pageHead('Pembinaan', 'Tracer Study Atlet & Alumni', 'Jejak karier, pendidikan, pekerjaan, dan prestasi alumni sebagai bahan evaluasi program.',
    (rw ? '<button class="btn btn-outline-x" onclick="App.ui.imp={step:1,jenis:\'TRACER\'};navigateTo(\'impor\')"><i class="bi bi-cloud-arrow-up"></i> Impor Massal</button>' +
      '<button class="btn btn-outline-x" onclick="buatDrafTracerUI(this)"><i class="bi bi-magic"></i> Buat Draf Semua Alumni</button>' : '') +
    (bisaBantuTracer() ? '<button class="btn btn-red" onclick="tambahAlumniModal(this)"><i class="bi bi-person-plus"></i> Tambah & Isi Alumni</button>' : '')) +
    (!rw && bisaBantuTracer() ? '<div class="notice notice-info small"><i class="bi bi-person-check"></i><span>Anda dapat <b>membantu mengisi</b> tracer alumni' + (a2().tracerBantu === 'cabor' ? ' cabor ' + esc(App.user.Cabor) : '') +
      ' — buka tab <b>Data Alumni</b> lalu ketuk ikon pensil di samping nama. Persetujuan data tetap diberikan alumni sendiri.</span></div>' : '') +
    '<div class="tabs-x mb-3">' + tabs.map(t => '<button class="' + (tab === t[0] ? 'active' : '') + '" onclick="App.ui.trTab=\'' + t[0] + '\';renderSection(\'tracerAdmin\')"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</button>').join('') + '</div><div id="trBody"></div>';
  ({ dashboard: trDashboard, data: trGrid, kampanye: trKampanye })[tab]($('#trBody'));
}
function trList() { return V2().tracer || []; }
function trDashboard(box) {
  const t = trList(), n = t.length || 1;
  if (!t.length) { box.innerHTML = emptyState('bi-signpost', 'Belum ada data tracer', 'Buat draf dari data alumni atau impor data tracer.'); return; }
  const promosi = t.filter(x => /PELATDA|PELATNAS|Profesional/.test(x.StatusPembinaan)).length, studi = t.filter(x => x.PendInstitusi && x.PendStatus !== 'Berhenti').length,
    kerja = t.filter(x => x.KerjaStatus === 'Bekerja' || x.KerjaStatus === 'Wirausaha').length, lengkap = t.filter(x => x.Lengkap === 'YA').length;
  const by = (k, l) => { const o = {}; t.forEach(x => { const v = x[k] || 'Belum diisi'; o[v] = (o[v] || 0) + 1; }); return (l || Object.keys(o)).map(v => [v, o[v] || 0]); };
  const prest = []; t.forEach(x => { try { JSON.parse(x.Prestasi || '[]').forEach(p => prest.push(Object.assign({ nama: x.Nama, cabor: x.Cabor }, p))); } catch (e) {} });
  const thn = {}; prest.forEach(p => { if (p.tahun) thn[p.tahun] = (thn[p.tahun] || 0) + 1; });
  const caborL = Array.from(new Set(t.map(x => x.Cabor))).sort();
  box.innerHTML = '<div class="row g-3 mb-3">' + kpi('#13315C', 'bi-people', 'Alumni terlacak', t.length, 'orang', '') + kpi('#F26B1D', 'bi-reply-all', 'Tingkat respons', Math.round(lengkap / n * 100), '%', lengkap + ' data lengkap') +
    kpi('#15803D', 'bi-graph-up-arrow', 'Promosi PELATDA/NAS/Pro', Math.round(promosi / n * 100), '%', promosi + ' alumni') + kpi('#7C3AED', 'bi-mortarboard', 'Lanjut studi', Math.round(studi / n * 100), '%', 'Bekerja / wirausaha ' + Math.round(kerja / n * 100) + '%') + '</div>' +
    '<div class="row g-3 mb-3"><div class="col-xl-5"><div class="card-x h-100"><div class="card-head"><h2 class="card-title-x">Sebaran status pembinaan</h2></div><div class="card-pad"><div class="chart-box"><canvas id="trSt"></canvas></div></div></div></div>' +
    '<div class="col-xl-7"><div class="card-x h-100"><div class="card-head"><h2 class="card-title-x">Status per cabang olahraga</h2></div><div class="card-pad"><div class="chart-box"><canvas id="trCab"></canvas></div></div></div></div></div>' +
    '<div class="row g-3 mb-3"><div class="col-xl-6"><div class="card-x h-100"><div class="card-head"><h2 class="card-title-x">Sektor pekerjaan alumni</h2></div><div class="card-pad"><div class="chart-box"><canvas id="trSek"></canvas></div></div></div></div>' +
    '<div class="col-xl-6"><div class="card-x h-100"><div class="card-head"><h2 class="card-title-x">Prestasi pasca-PPLM per tahun</h2></div><div class="card-pad"><div class="chart-box"><canvas id="trPr"></canvas></div></div></div></div></div>' +
    '<div class="card-x"><div class="card-head"><i class="bi bi-trophy text-warning"></i><h2 class="card-title-x">Prestasi alumni teratas</h2><button class="btn btn-sm btn-outline-x ms-auto" onclick="eksporTracer()"><i class="bi bi-download"></i> Ekspor XLSX</button></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Alumni</th><th>Kejuaraan</th><th>Tingkat</th><th>Tahun</th><th>Hasil</th></tr></thead><tbody>' +
    (prest.length ? prest.sort((a, b) => ['Internasional', 'Nasional', 'Provinsi', 'Kota'].indexOf(a.tingkat) - ['Internasional', 'Nasional', 'Provinsi', 'Kota'].indexOf(b.tingkat) || String(b.tahun).localeCompare(a.tahun)).slice(0, 10)
      .map(p => '<tr><td><b>' + esc(p.nama) + '</b><br><small class="text-muted">' + esc(p.cabor) + '</small></td><td>' + esc(p.event) + '</td><td>' + esc(p.tingkat) + '</td><td class="mono">' + esc(p.tahun) + '</td><td>' +
        (/emas/i.test(p.hasil) ? '<span class="medal emas">1</span> ' : /perak/i.test(p.hasil) ? '<span class="medal perak">2</span> ' : /perunggu/i.test(p.hasil) ? '<span class="medal perunggu">3</span> ' : '') + esc(p.hasil) + '</td></tr>').join('') :
      '<tr><td colspan="5" class="text-center text-muted small py-3">Belum ada prestasi tercatat.</td></tr>') + '</tbody></table></div></div>';
  const st = by('StatusPembinaan', STATUS_TRACER.concat(['Belum diisi'])).filter(x => x[1]);
  mkChart('trSt', { type: 'doughnut', data: { labels: st.map(x => x[0]), datasets: [{ data: st.map(x => x[1]), backgroundColor: PAL.concat(['#CBD5E1']), borderWidth: 0 }] }, options: { cutout: '62%' } });
  mkChart('trCab', { type: 'bar', data: { labels: caborL, datasets: STATUS_TRACER.filter(s => t.some(x => x.StatusPembinaan === s)).map((s, i) => ({ label: s, data: caborL.map(c => t.filter(x => x.Cabor === c && x.StatusPembinaan === s).length), backgroundColor: PAL[i % PAL.length] })) },
    options: { scales: { x: { stacked: true }, y: { stacked: true } } } });
  const sk = by('KerjaSektor', SEKTOR).filter(x => x[1]);
  mkChart('trSek', { type: 'bar', data: { labels: sk.map(x => x[0]), datasets: [{ label: 'Alumni', data: sk.map(x => x[1]), backgroundColor: '#13315C', borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } });
  const ty = Object.keys(thn).sort();
  mkChart('trPr', { type: 'line', data: { labels: ty, datasets: [{ label: 'Prestasi', data: ty.map(y => thn[y]), borderColor: '#F26B1D', backgroundColor: 'rgba(242,107,29,.12)', fill: true, tension: .3, pointBackgroundColor: '#13315C' }] } });
}
const TR_COLS = [['Angkatan', 'text', 70], ['Cabor', 'cabor'], ['StatusPembinaan', STATUS_TRACER], ['Klub', 'text'], ['Provinsi', 'text'], ['TingkatTertinggi', ['Kota', 'Provinsi', 'Nasional', 'Internasional']],
  ['PendInstitusi', 'text'], ['KerjaSektor', SEKTOR], ['KontakHP', 'text'], ['KontakEmail', 'text']];
function trGrid(box) {
  const rw = (a2().tracer === 'rw' && subOk('sub.tracerimpor')) || (!is('SUPERADMIN') && bisaBantuTracer()), bantu = bisaBantuTracer();
  const f = App.ui.trF || (App.ui.trF = { q: '', cabor: '', status: '', page: 1 });
  const dirty = App.ui.trDirty || (App.ui.trDirty = {});
  const list = trList().filter(x => (!f.cabor || x.Cabor === f.cabor) && (!f.status || x.StatusPembinaan === f.status) && (!f.q || (x.Nama + ' ' + x.NIK + ' ' + x.Klub).toLowerCase().indexOf(f.q.toLowerCase()) > -1))
    .sort((a, b) => a.Nama.localeCompare(b.Nama));
  const per = 50, pages = Math.max(1, Math.ceil(list.length / per)); f.page = Math.min(f.page, pages);
  const nd = Object.keys(dirty).length;
  const cell = (x, c) => {
    const k = c[0], v = dirty[x.ID] && dirty[x.ID][k] !== undefined ? dirty[x.ID][k] : (x[k] || ''), dc = dirty[x.ID] && dirty[x.ID][k] !== undefined ? ' class="dirty"' : '';
    if (!rw || (c[1] === 'cabor' && a2().tracerBantu === 'cabor')) return '<td style="padding:6px 10px">' + esc(v) + '</td>';
    const on = 'onchange="trEdit(\'' + x.ID + '\',\'' + k + '\',this.value,this)"';
    if (Array.isArray(c[1]) || c[1] === 'cabor') return '<td' + dc + '><select ' + on + '><option value=""></option>' + (c[1] === 'cabor' ? App.data.cabor : c[1]).map(o => '<option ' + (o === v ? 'selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></td>';
    return '<td' + dc + '><input value="' + esc(v) + '" ' + on + (c[2] ? ' style="min-width:' + c[2] + 'px"' : '') + '></td>';
  };
  box.innerHTML = '<div class="card-x"><div class="p-3 d-flex flex-wrap gap-2 align-items-center"><input class="form-control" style="max-width:240px" placeholder="Cari nama / NIK / klub" value="' + esc(f.q) + '" oninput="App.ui.trF.q=this.value;App.ui.trF.page=1;clearTimeout(App._trq);App._trq=setTimeout(()=>trGrid($(\'#trBody\')),250)">' +
    '<select class="form-select" style="max-width:180px" onchange="App.ui.trF.cabor=this.value;trGrid($(\'#trBody\'))"><option value="">Semua cabor</option>' + (App.data.cabor || []).map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
    '<select class="form-select" style="max-width:200px" onchange="App.ui.trF.status=this.value;trGrid($(\'#trBody\'))"><option value="">Semua status</option>' + STATUS_TRACER.map(s => '<option ' + (f.status === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select>' +
    '<span class="small text-muted">' + list.length + ' alumni</span>' + (rw ? '<button class="btn btn-navy ms-auto" ' + (nd ? '' : 'disabled') + ' onclick="trSimpan(this)"><i class="bi bi-save"></i> Simpan perubahan' + (nd ? ' <span class="pill p-orange ms-1">' + nd + '</span>' : '') + '</button>' : '') + '</div>' +
    '<div class="grid-wrap mx-3 mb-3"><table class="grid-edit"><thead><tr><th class="sticky">Nama</th>' + TR_COLS.map(c => '<th>' + c[0].replace(/([a-z])([A-Z])/g, '$1 $2') + '</th>').join('') + '<th>Lengkap</th><th>Sumber</th><th>Diperbarui</th></tr></thead><tbody>' +
    list.slice((f.page - 1) * per, f.page * per).map(x => '<tr><td class="sticky"><div class="d-flex align-items-center gap-2"><span class="grow">' + esc(x.Nama) + '</span>' +
      (bantu ? '<button class="btn btn-sm btn-outline-x py-0 px-2" title="Isi formulir lengkap" onclick="bukaBantuTracer(\'' + x.ID + '\')"><i class="bi bi-pencil-square"></i></button>' : '') + '</div></td>' + TR_COLS.map(c => cell(x, c)).join('') + '<td style="padding:6px 10px">' + (x.Lengkap === 'YA' ? '<i class="bi bi-check-circle-fill text-success"></i>' : '<i class="bi bi-dash-circle text-muted"></i>') +
      '</td><td style="padding:6px 10px" title="' + esc(x.DibantuOleh ? 'Diisi ' + x.DibantuOleh + ' (' + (x.PeranPembantu || '') + ') · sumber: ' + (x.SumberInfo || '-') : '') + '">' + pill(x.DibantuOleh && x.Sumber !== 'MANDIRI' && x.Sumber !== 'TAUTAN' ? 'p-info' : 'p-mute', x.DibantuOleh && x.Sumber !== 'MANDIRI' && x.Sumber !== 'TAUTAN' ? 'bi-person-check' : 'bi-tag', x.Sumber || '-') + '</td><td style="padding:6px 10px" class="small mono">' + fmtDate(String(x.UpdatedAt).substring(0, 10)) + '</td></tr>').join('') +
    '</tbody></table></div><div class="px-3 pb-3">' + pager(f.page, pages, 'trPage') + '</div></div>';
}
function trPage(p) { App.ui.trF.page = p; trGrid($('#trBody')); }
function trEdit(id, k, v, inp) { const d = App.ui.trDirty; (d[id] = d[id] || {})[k] = v; inp.parentElement.classList.add('dirty'); App.ui.dirty = true; const b = $('#trBody .btn-navy'); if (b) { b.disabled = false; b.innerHTML = '<i class="bi bi-save"></i> Simpan perubahan <span class="pill p-orange ms-1">' + Object.keys(d).length + '</span>'; } }
function trSimpan(btn) {
  const rows = Object.keys(App.ui.trDirty).map(id => Object.assign({ ID: id }, App.ui.trDirty[id]));
  btnBusy(btn, true, 'Menyimpan…');
  apiT('saveTracerBatch', rows).then(r => { App.data.v2.tracer = r.data; App.ui.trDirty = {}; App.ui.dirty = false; showToast('Tersimpan', r.message, 'success'); trGrid($('#trBody')); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function eksporTracer() {
  const t = trList(), cols = ['Nama', 'NIK', 'Cabor', 'Angkatan', 'TahunKeluar', 'Email'].concat(['StatusPembinaan', 'Klub', 'Provinsi', 'TingkatTertinggi', 'PendJenjang', 'PendInstitusi', 'PendStatus', 'KerjaStatus', 'KerjaSektor', 'KerjaInstansi', 'NilaiProgram', 'KontakHP', 'KontakEmail', 'Lengkap', 'Sumber', 'UpdatedAt']);
  exportXlsx('Tracer_Study_' + todayISO() + '.xlsx', [{ name: 'Tracer', cols: cols, rows: t.map(x => cols.map(c => x[c] || '')) }]);
}
function buatDrafTracerUI(btn) {
  btnBusy(btn, true, 'Membuat…');
  apiT('buatDrafTracer').then(r => { App.data.v2.tracer = r.data; showToast('Selesai', r.message, 'success'); rerender(); }).catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false));
}
function trKampanye(box) {
  const k = (V2().kampanye || []).slice().reverse(), rw = a2().tracer === 'rw';
  box.innerHTML = (rw ? '<div class="d-flex justify-content-end mb-3"><button class="btn btn-red" onclick="formKampanye()"><i class="bi bi-plus-lg"></i> Kampanye Baru</button></div>' : '') +
    (k.length ? '<div class="row g-3">' + k.map(c => { const p = Number(c.JumlahDiundang) ? Math.round(Number(c.JumlahMengisi) / Number(c.JumlahDiundang) * 100) : 0;
      return '<div class="col-md-6 col-xl-4"><div class="camp-card h-100"><div class="d-flex align-items-start gap-2"><b class="grow">' + esc(c.Judul) + '</b>' + presPill(c.Status) + '</div>' +
        '<div class="small text-muted"><i class="bi bi-calendar-range"></i> ' + fmtDate(c.TglBuka) + ' – ' + fmtDate(c.TglTutup) + ' · Periode ' + esc(c.Periode) + '</div>' +
        '<div class="chips-f"><span class="pill p-navy">Angkatan ' + esc(c.AngkatanDari || '…') + '–' + esc(c.AngkatanSampai || '…') + '</span><span class="pill p-mute">' + esc(c.TargetCabor === 'SEMUA' ? 'Semua cabor' : c.TargetCabor) + '</span></div>' +
        '<div><div class="d-flex small mb-1"><span>' + esc(c.JumlahMengisi) + ' dari ' + esc(c.JumlahDiundang) + ' mengisi</span><b class="ms-auto">' + p + '%</b></div><div class="prog"><span style="width:' + p + '%"></span></div></div>' +
        (rw && c.Status !== 'DITUTUP' ? '<div class="d-flex flex-wrap gap-2 mt-auto"><button class="btn btn-sm btn-navy" onclick="kirimKampanye(\'' + c.ID + '\',\'BARU\',this)"><i class="bi bi-send"></i> Kirim undangan</button>' +
          '<button class="btn btn-sm btn-outline-x" onclick="kirimKampanye(\'' + c.ID + '\',\'PENGINGAT\',this)"><i class="bi bi-bell"></i> Pengingat</button>' +
          '<button class="btn btn-sm btn-ghost" onclick="tutupKampanyeUI(\'' + c.ID + '\')"><i class="bi bi-lock"></i> Tutup</button></div>' : '') + '</div></div>'; }).join('') + '</div>' :
      emptyState('bi-megaphone', 'Belum ada kampanye', 'Buat kampanye untuk mengundang alumni mengisi tracer study lewat tautan unik.'));
}
function formKampanye() {
  const y = new Date().getFullYear();
  openModal('Kampanye tracer study baru', '<form id="kpF" class="row g-3" novalidate><div class="col-12"><label class="form-label">Judul <span class="req">*</span></label><input class="form-control" name="Judul" value="Tracer Study Alumni PPLM DKI ' + y + '"></div>' +
    '<div class="col-4"><label class="form-label">Periode</label><input class="form-control" name="Periode" value="' + y + '"></div><div class="col-4"><label class="form-label">Angkatan dari</label><input class="form-control" name="AngkatanDari" value="' + (y - 6) + '"></div>' +
    '<div class="col-4"><label class="form-label">s.d.</label><input class="form-control" name="AngkatanSampai" value="' + (y - 1) + '"></div><div class="col-6"><label class="form-label">Dibuka</label><input type="date" class="form-control" name="TglBuka" value="' + todayISO() + '"></div>' +
    '<div class="col-6"><label class="form-label">Ditutup</label><input type="date" class="form-control" name="TglTutup" value="' + addDaysISO(todayISO(), 30) + '"></div>' +
    '<div class="col-12"><label class="form-label">Target cabor</label><select class="form-select" name="TargetCabor" multiple size="5"><option value="SEMUA" selected>Semua cabor</option>' + (App.data.cabor || []).map(c => '<option>' + esc(c) + '</option>').join('') + '</select><div class="form-text">Tahan Ctrl/Cmd untuk memilih beberapa.</div></div>' +
    '<div class="col-12"><label class="form-label">Pesan undangan</label><textarea class="form-control" name="Pesan" rows="3">Bantu kami memetakan jejak karier alumni PPLM DKI Jakarta. Data Anda menjadi bahan evaluasi pembinaan atlet berikutnya.</textarea></div>' +
    '<div class="col-12 small text-muted"><i class="bi bi-bell"></i> Pengingat otomatis dikirim H-7 dan H-3 sebelum kampanye ditutup.</div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="kpOk">Buat Kampanye</button>', 'lg');
  $('#kpOk').onclick = () => {
    const f = $('#kpF'), d = Object.fromEntries(new FormData(f).entries());
    const sel = Array.from(f.TargetCabor.selectedOptions).map(o => o.value);
    d.TargetCabor = sel.indexOf('SEMUA') > -1 || !sel.length ? 'SEMUA' : sel.join(', ');
    btnBusy($('#kpOk'), true, 'Menyimpan…');
    apiT('saveKampanye', d).then(r => { App.data.v2.kampanye.push(r.data); closeModal(); showToast('Kampanye dibuat', r.message, 'success'); rerender(); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#kpOk'), false); });
  };
}
function kirimKampanye(id, mode, btn) {
  btnBusy(btn, true, 'Mengirim…');
  apiT('kirimUndanganTracer', id, mode).then(r => { const k = App.data.v2.kampanye.findIndex(x => x.ID === id); if (k > -1) App.data.v2.kampanye[k] = r.data.kampanye; showToast('Terkirim', r.message, 'success'); rerender(); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function tutupKampanyeUI(id) {
  confirmModal('Tutup kampanye', 'Tautan undangan tidak dapat dipakai lagi setelah kampanye ditutup.', 'Tutup', () =>
    apiT('tutupKampanye', id).then(r => { const k = App.data.v2.kampanye.findIndex(x => x.ID === id); App.data.v2.kampanye[k] = r.data; showToast('Ditutup', r.message, 'info'); rerender(); }).catch(e => showToast('Gagal', e.message, 'danger')));
}

// ════════════════════════════════════════════════════════════
// V2-22. WIZARD IMPOR MASSAL (W-28)
// ════════════════════════════════════════════════════════════

const TPL = {
  BIODATA: { judul: 'Biodata & Rekening', kunci: 'Email atau NIK', cols: ['Email', 'NIK'].concat(BIO_UI.filter(f => f[3] !== 'prestasi' && f[0] !== 'NIK').map(f => f[0])).concat(['NamaBank', 'NoRekening', 'NamaPemilikRekening', 'CabangBank', 'NPWP', 'NamaWajibPajak']),
    contoh: { Email: 'atlet@contoh.id', NIK: '3174010101010001', NamaLengkap: 'Contoh Atlet', TempatLahir: 'Jakarta', TanggalLahir: '2008-05-17', JenisKelamin: 'Laki-laki', HP: '081234567890' } },
  TRACER: { judul: 'Tracer Study', kunci: 'NIK (atau Nama)', cols: ['NIK', 'Nama', 'Cabor', 'Angkatan', 'TahunKeluar', 'Email', 'Periode', 'StatusPembinaan', 'TglStatus', 'AlasanStatus', 'MasihBerlatih', 'Klub', 'Provinsi',
    'TingkatTertinggi', 'PeranLain', 'PendJenjang', 'PendInstitusi', 'PendProdi', 'PendJalur', 'PendBeasiswa', 'PendStatus', 'KerjaStatus', 'KerjaInstansi', 'KerjaSektor', 'KerjaJabatan', 'KerjaMulai',
    'KerjaTerkaitOlahraga', 'NilaiProgram', 'AspekMembantu', 'Saran', 'KontakHP', 'KontakEmail', 'KontakAlamat', 'BersediaDihubungi', 'Persetujuan'],
    contoh: { NIK: '3174010101010001', Nama: 'Contoh Alumni', Cabor: 'Atletik', Angkatan: '2019', TahunKeluar: '2023', Periode: String(new Date().getFullYear()), StatusPembinaan: 'Promosi PELATNAS', KontakHP: '081200000000', Persetujuan: 'YA' } }
};
function renderImpor(el) {
  const s = App.ui.imp || (App.ui.imp = { step: 1, jenis: 'BIODATA' });
  const steps = ['Pilih jenis', 'Unggah', 'Pratinjau', 'Hasil'];
  let body = '';
  if (s.step === 1) body = '<div class="row g-3 mb-3">' + [['BIODATA', 'bi-person-vcard', 'Biodata & Rekening', 'Perbarui biodata & rekening/NPWP banyak akun sekaligus. Kunci: Email atau NIK.'],
    ['TRACER', 'bi-signpost-split', 'Tracer Study', 'Masukkan data alumni & status karier. Kunci: NIK. Aman diulang (tidak menggandakan).']].map(o =>
    '<div class="col-md-6"><label class="camp-card h-100" style="cursor:pointer;' + (s.jenis === o[0] ? 'border-color:#13315C;box-shadow:0 0 0 2px #13315C' : '') + '"><div class="d-flex gap-2 align-items-center"><input type="radio" class="form-check-input m-0" name="impJ" ' +
      (s.jenis === o[0] ? 'checked' : '') + ' onchange="App.ui.imp.jenis=\'' + o[0] + '\';renderSection(\'impor\')"><i class="bi ' + o[1] + ' fs-4"></i><b>' + o[2] + '</b></div><small class="text-muted">' + o[3] + '</small></label></div>').join('') + '</div>' +
    '<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-x" onclick="unduhTemplat()"><i class="bi bi-file-earmark-excel"></i> Unduh Templat XLSX</button><button class="btn btn-navy ms-auto" onclick="App.ui.imp.step=2;renderSection(\'impor\')">Lanjut <i class="bi bi-arrow-right"></i></button></div>';
  else if (s.step === 2) body = '<label class="dropzone d-block mb-3" id="impDrop"><i class="bi bi-cloud-arrow-up"></i><div class="fw-bold mt-2">Seret berkas XLSX / CSV ke sini atau klik untuk memilih</div>' +
    '<div class="small text-muted">Baris pertama = nama kolom sesuai templat ' + TPL[s.jenis].judul + ' · maks. 3.000 baris</div><input type="file" hidden accept=".xlsx,.xls,.csv" onchange="bacaImpor(this.files[0])"></label>' +
    (s.file ? '<div class="info-row mb-3"><span class="ic"><i class="bi bi-file-earmark-spreadsheet"></i></span><div class="grow"><b>' + esc(s.file) + '</b><small>' + s.rows.length + ' baris terbaca</small></div></div>' : '') +
    '<div class="d-flex gap-2"><button class="btn btn-outline-x" onclick="App.ui.imp.step=1;renderSection(\'impor\')"><i class="bi bi-arrow-left"></i> Kembali</button><button class="btn btn-navy ms-auto" ' + (s.rows && s.rows.length ? '' : 'disabled') +
    ' onclick="pratinjauImpor(this)">Pratinjau (dry-run) <i class="bi bi-arrow-right"></i></button></div>';
  else if (s.step === 3) { const p = s.preview;
    body = '<div class="sum-tiles mb-3"><div class="t-ok"><small class="label-sm">Baris baru</small><b>' + p.baru + '</b></div><div class="t-info"><small class="label-sm">Diperbarui</small><b>' + p.diperbarui + '</b></div><div class="t-bad"><small class="label-sm">Galat (dilewati)</small><b>' + p.galat + '</b></div><div><small class="label-sm">Total baris</small><b>' + p.total + '</b></div></div>' +
      (p.errors.length ? '<div class="card-x mb-3"><div class="card-head"><b>Galat</b><button class="btn btn-sm btn-outline-x ms-auto" onclick="unduhGalat()"><i class="bi bi-download"></i> Unduh laporan galat</button></div><div class="table-wrap" style="max-height:320px"><table class="table-x"><thead><tr><th>Baris</th><th>Kolom</th><th>Nilai</th><th>Alasan</th></tr></thead><tbody>' +
        p.errors.slice(0, 200).map(e => '<tr class="row-err"><td class="mono">' + e.baris + '</td><td>' + esc(e.kolom) + '</td><td class="code">' + esc(e.nilai) + '</td><td>' + esc(e.alasan) + '</td></tr>').join('') + '</tbody></table></div></div>' : '<div class="notice notice-info"><i class="bi bi-check2-circle"></i> Tidak ada galat. Semua baris siap diimpor.</div>') +
      '<div class="d-flex gap-2"><button class="btn btn-outline-x" onclick="App.ui.imp.step=2;renderSection(\'impor\')"><i class="bi bi-arrow-left"></i> Ganti berkas</button><button class="btn btn-red ms-auto" ' + (p.baru + p.diperbarui ? '' : 'disabled') +
      ' onclick="jalankanImpor(this)"><i class="bi bi-cloud-upload"></i> Impor ' + (p.baru + p.diperbarui) + ' baris valid</button></div>'; }
  else { const r = s.result;
    body = '<div class="text-center py-3"><div class="maint-wrap" style="min-height:auto;padding:12px"><div><div class="ico" style="background:#DCFCE7;color:#15803D"><i class="bi bi-check2-circle"></i></div><h2 class="page-title">Impor selesai</h2>' +
      '<p class="text-muted">' + r.baru + ' baris baru · ' + r.diperbarui + ' diperbarui · ' + r.galat + ' dilewati</p><div class="d-flex gap-2 justify-content-center"><button class="btn btn-outline-x" onclick="App.ui.imp={step:1,jenis:\'' + s.jenis + '\'};renderSection(\'impor\')">Impor lagi</button>' +
      '<button class="btn btn-navy" onclick="navigateTo(\'' + (s.jenis === 'TRACER' ? 'tracerAdmin' : 'verifikasi') + '\')">Lihat data</button></div></div></div></div>'; }
  el.innerHTML = pageHead('Pembinaan', 'Wizard Impor Massal', 'Impor banyak baris sekaligus dengan pratinjau dan laporan galat sebelum disimpan.') +
    '<div class="card-x card-pad" style="max-width:980px"><div class="stepper mb-4">' + steps.map((t, i) => (i ? '<span class="ln"></span>' : '') + '<span class="st ' + (i + 1 < s.step ? 'done' : i + 1 === s.step ? 'cur' : '') + '"><b>' +
      (i + 1 < s.step ? '<i class="bi bi-check"></i>' : i + 1) + '</b>' + t + '</span>').join('') + '</div>' + body + '</div>';
  const dz = $('#impDrop');
  if (dz) { ['dragover', 'dragenter'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); })); dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files[0]) bacaImpor(e.dataTransfer.files[0]); }); }
}
async function unduhTemplat() {
  const t = TPL[App.ui.imp.jenis];
  const pilihan = App.ui.imp.jenis === 'TRACER' ? [['StatusPembinaan', STATUS_TRACER.join(' | ')], ['TingkatTertinggi', 'Kota | Provinsi | Nasional | Internasional'], ['KerjaSektor', SEKTOR.join(' | ')],
    ['MasihBerlatih / PendBeasiswa / KerjaTerkaitOlahraga / BersediaDihubungi / Persetujuan', 'YA | TIDAK'], ['NilaiProgram', '1–5']] :
    BIO_UI.filter(f => Array.isArray(f[3])).map(f => [f[0], f[3].join(' | ')]).concat([['Tanggal', 'Format YYYY-MM-DD'], ['NIK / NoKK', '16 digit angka'], ['NPWP', '15 atau 16 digit']]);
  await exportXlsx('Templat_' + t.judul.replace(/\W+/g, '_') + '.xlsx', [{ name: 'Data', cols: t.cols, rows: [t.cols.map(c => t.contoh[c] || '')] }, { name: 'Pilihan', cols: ['Kolom', 'Nilai yang diizinkan'], rows: pilihan }]);
}
async function bacaImpor(file) {
  if (!file) return;
  try {
    await loadScript(CDN.xlsx);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: false, raw: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false }).map(r => { const o = {}; Object.keys(r).forEach(k => o[String(k).trim()] = String(r[k]).trim()); return o; })
      .filter(r => Object.values(r).some(v => v));
    if (!rows.length) throw new Error('Berkas kosong atau baris pertama bukan nama kolom.');
    if (rows.length > 3000) throw new Error('Maksimal 3.000 baris per impor.');
    Object.assign(App.ui.imp, { file: file.name, rows: rows });
    renderSection('impor');
  } catch (e) { showToast('Berkas tidak terbaca', e.message, 'danger'); }
}
function pratinjauImpor(btn) {
  const s = App.ui.imp;
  btnBusy(btn, true, 'Memeriksa…');
  apiT(s.jenis === 'TRACER' ? 'imporTracer' : 'imporBiodata', s.rows, true).then(r => { s.preview = r.data; s.step = 3; renderSection('impor'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function jalankanImpor(btn) {
  const s = App.ui.imp;
  btnBusy(btn, true, 'Mengimpor ' + s.rows.length + ' baris…');
  apiT(s.jenis === 'TRACER' ? 'imporTracer' : 'imporBiodata', s.rows, false).then(r => {
    s.result = r.data; s.step = 4;
    if (s.jenis === 'TRACER' && r.data.tracer) App.data.v2.tracer = r.data.tracer;
    App.c2.bioList = null;
    showToast('Impor selesai', r.message, 'success'); renderSection('impor');
  }).catch(e => { showToast('Impor gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function unduhGalat() { const e = App.ui.imp.preview.errors; exportXlsx('Laporan_Galat_Impor.xlsx', [{ name: 'Galat', cols: ['Baris', 'Kolom', 'Nilai', 'Alasan'], rows: e.map(x => [x.baris, x.kolom, x.nilai, x.alasan]) }]); }

// ════════════════════════════════════════════════════════════
// V2-23. VENUE, GEOFENCE & BRANDING (W-33)
// ════════════════════════════════════════════════════════════

function renderVenue(el) {
  const tab = is('SUPERADMIN') ? (App.ui.vnTab || 'venue') : 'venue', vs = V2().venues || [];
  const sa = is('SUPERADMIN');
  if (!sa) App.ui.vnTab = 'venue';
  el.innerHTML = pageHead(sa ? 'Sistem' : 'Operasional', sa ? 'Venue, Geofence & Branding' : 'Lokasi Latihan & Geofence', sa ? 'Koordinat venue latihan, radius toleransi presensi, dan identitas visual institusi.' :
      'Tambah dan atur titik lokasi latihan serta radius toleransi presensi — langsung berlaku untuk presensi wajah & GPS.') +
    (!sa ? '' : '<div class="tabs-x mb-3"><button class="' + (tab === 'venue' ? 'active' : '') + '" onclick="App.ui.vnTab=\'venue\';renderSection(\'venue\')"><i class="bi bi-geo-alt"></i> Venue & geofence</button>' +
    '<button class="' + (tab === 'brand' ? 'active' : '') + '" onclick="App.ui.vnTab=\'brand\';renderSection(\'venue\')"><i class="bi bi-palette"></i> Branding & logo</button></div>') +
    (tab === 'brand' ? brandHTML() : '<div class="grid-2"><div class="card-x"><div class="card-head"><b>Daftar venue</b><button class="btn btn-sm btn-red ms-auto" onclick="formVenue()"><i class="bi bi-plus-lg"></i> Tambah venue</button></div>' +
      '<div class="table-wrap"><table class="table-x"><thead><tr><th>Venue</th><th>Koordinat</th><th>Radius</th><th></th></tr></thead><tbody>' + (vs.length ? vs.map(v => '<tr><td><b>' + esc(v.Nama) + '</b><br><small class="text-muted">' + esc(v.CaborTerkait || '') + '</small></td>' +
        '<td class="code small">' + esc(Number(v.Lat).toFixed(5)) + ', ' + esc(Number(v.Lng).toFixed(5)) + '</td><td class="mono">' + esc(v.Radius) + ' m</td><td class="text-nowrap"><button class="btn btn-sm btn-ghost" onclick="formVenue(\'' + v.ID + '\')"><i class="bi bi-pencil"></i></button>' +
        '<button class="btn btn-sm btn-ghost text-danger" onclick="nonaktifVenue(\'' + v.ID + '\')" title="Nonaktifkan"><i class="bi bi-slash-circle"></i></button></td></tr>').join('') : '<tr><td colspan="4" class="text-center small text-muted py-3">Belum ada venue.</td></tr>') +
      '</tbody></table></div></div><div class="card-x card-pad"><div class="map-box lg" id="vnMap"></div><p class="small text-muted mt-2 mb-0"><i class="bi bi-info-circle"></i> Koordinat awal adalah perkiraan — sesuaikan dengan titik pintu masuk/lapangan sebenarnya.</p></div></div>');
  if (tab === 'venue') mkMap('vnMap').then(m => { if (m) venueLayer(m, vs); }).catch(() => {});
}
function formVenue(id) {
  const v = (V2().venues || []).find(x => x.ID === id) || { Radius: (V2().presensiCfg || {}).radius || 150, Lat: '-6.2297', Lng: '106.8295' };
  openModal(id ? 'Ubah venue' : 'Venue baru', '<form id="vnF" class="row g-3" novalidate><div class="col-12"><label class="form-label">Nama venue <span class="req">*</span></label><input class="form-control" name="Nama" value="' + esc(v.Nama || '') + '"></div>' +
    '<div class="col-12"><label class="form-label">Alamat</label><input class="form-control" name="Alamat" value="' + esc(v.Alamat || '') + '"></div>' +
    '<div class="col-12"><div class="map-box sm" id="vnPick"></div><div class="form-text">Klik peta atau seret penanda untuk menentukan titik. Lingkaran = radius geofence.</div></div>' +
    '<div class="col-5"><label class="form-label">Latitude</label><input class="form-control code" name="Lat" value="' + esc(v.Lat) + '"></div><div class="col-5"><label class="form-label">Longitude</label><input class="form-control code" name="Lng" value="' + esc(v.Lng) + '"></div>' +
    '<div class="col-2 d-flex align-items-end"><button type="button" class="btn btn-outline-x w-100" title="Gunakan lokasi saya" onclick="vnLokasiSaya()"><i class="bi bi-crosshair"></i></button></div>' +
    '<div class="col-12"><label class="form-label">Radius geofence: <b id="vnRad">' + esc(v.Radius) + '</b> m</label><input type="range" class="form-range" name="Radius" min="20" max="1000" step="10" value="' + esc(v.Radius) + '" oninput="$(\'#vnRad\').textContent=this.value;App._vnC&&App._vnC.setRadius(Number(this.value))"></div>' +
    '<div class="col-12"><label class="form-label">Cabor terkait</label><input class="form-control" name="CaborTerkait" value="' + esc(v.CaborTerkait || '') + '" placeholder="Pisahkan dengan koma"></div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="vnOk"><i class="bi bi-check2"></i> Simpan</button>', 'lg');
  setTimeout(() => mkMap('vnPick', Number(v.Lat), Number(v.Lng), 16).then(m => {
    if (!m) return;
    const f = $('#vnF'), mk = L.marker([Number(v.Lat), Number(v.Lng)], { draggable: true }).addTo(m);
    App._vnC = L.circle([Number(v.Lat), Number(v.Lng)], { radius: Number(v.Radius), color: '#13315C', fillOpacity: .1 }).addTo(m);
    const set = ll => { mk.setLatLng(ll); App._vnC.setLatLng(ll); f.Lat.value = ll.lat.toFixed(6); f.Lng.value = ll.lng.toFixed(6); };
    mk.on('dragend', () => set(mk.getLatLng())); m.on('click', e => set(e.latlng));
    App._vnSet = set;
  }).catch(() => {}), 350);
  $('#vnOk').onclick = () => {
    const d = Object.fromEntries(new FormData($('#vnF')).entries()); d.ID = id || '';
    btnBusy($('#vnOk'), true, 'Menyimpan…');
    apiT('saveVenue', d).then(r => { const l = App.data.v2.venues, k = l.findIndex(x => x.ID === r.data.ID); if (k > -1) l[k] = r.data; else l.push(r.data); closeModal(); showToast('Tersimpan', r.message, 'success'); rerender(); })
      .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#vnOk'), false); });
  };
}
function vnLokasiSaya() { getPosition().then(p => { if (p && App._vnSet) App._vnSet({ lat: p.latitude, lng: p.longitude }); else showToast('Lokasi', Geo.err || 'Tidak tersedia', 'warning'); }); }
function nonaktifVenue(id) {
  const v = V2().venues.find(x => x.ID === id);
  confirmModal('Nonaktifkan venue', 'Venue <b>' + esc(v.Nama) + '</b> tidak lagi dipakai untuk geofence. Riwayat presensi tetap tersimpan.', 'Nonaktifkan', () =>
    apiT('saveVenue', Object.assign({}, v, { Aktif: 'TIDAK' })).then(r => { App.data.v2.venues = App.data.v2.venues.filter(x => x.ID !== id); showToast('Dinonaktifkan', r.message, 'info'); rerender(); }).catch(e => showToast('Gagal', e.message, 'danger')));
}
function brandHTML() {
  return '<div class="card-x card-pad" style="max-width:860px"><p class="small text-muted">Logo tampil di portal publik, kop laporan, email, dan formulir tracer. Unggah PNG berlatar transparan (otomatis dikecilkan).</p><div class="row g-3">' +
    [['utama', 'Logo institusi (PPLM)', window.LOGO_SRC], ['dispora', 'Logo DISPORA', window.LOGO_DISPORA], ['dki', 'Lambang DKI Jakarta', window.LOGO_DKI]].map(l =>
      '<div class="col-md-4"><div class="camp-card align-items-center text-center"><img src="' + l[2] + '" alt="" style="height:88px;object-fit:contain"><b class="small">' + l[1] + '</b>' +
      '<label class="btn btn-sm btn-outline-x mb-0"><i class="bi bi-upload"></i> Ganti<input type="file" hidden accept="image/png,image/jpeg,image/webp" onchange="gantiLogo(\'' + l[0] + '\', this)"></label></div></div>').join('') + '</div></div>';
}
async function gantiLogo(jenis, inp) {
  const f = inp.files[0]; if (!f) return;
  const url = await new Promise(res => { const img = new Image(); img.onload = () => { const s = Math.min(1, 220 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; img.src = URL.createObjectURL(f); });
  apiT('simpanLogo', jenis, url).then(r => { if (jenis === 'utama') window.LOGO_SRC = url; else if (jenis === 'dispora') window.LOGO_DISPORA = url; else window.LOGO_DKI = url;
    $$('[data-logo]').forEach(i => i.src = window.LOGO_SRC); showToast('Logo diperbarui', r.message, 'success'); rerender(); }).catch(e => showToast('Gagal', e.message, 'danger'));
}

// ════════════════════════════════════════════════════════════
// V2-24. LOG PENGEMBANG (transparansi untuk Super Admin klien)
// ════════════════════════════════════════════════════════════

function renderLogOwner(el) {
  const l = V2().logOwner || [];
  el.innerHTML = pageHead('Sistem', 'Log Aktivitas Pengembang', 'Semua tindakan akun Owner (saklar fitur, lisensi, akses darurat, cadangan) tercatat permanen dan dapat Anda periksa.') +
    '<div class="notice notice-info"><i class="bi bi-shield-check"></i> Pengembang tidak dapat membuka data medis, psikologi, rekening, dan NPWP tanpa <b>Akses Dukungan Darurat</b> yang terbatas waktu dan selalu diberitahukan ke email Super Admin.</div>' +
    '<div class="card-x"><div class="table-wrap"><table class="table-x"><thead><tr><th>Waktu</th><th>Aksi</th><th>Target</th><th>Perubahan</th><th>Alasan</th></tr></thead><tbody>' +
    (l.length ? l.map(x => '<tr><td class="mono small">' + fmtDateTime(x.Waktu) + '</td><td>' + pill(/DARURAT|DUKUNGAN/.test(x.Aksi) ? 'p-bad' : /PULIH|BACKUP/.test(x.Aksi) ? 'p-info' : /LISENSI/.test(x.Aksi) ? 'p-orange' : 'p-navy', 'bi-dot', x.Aksi.replace(/_/g, ' ')) +
      '</td><td class="small">' + esc(x.Target) + '</td><td class="code small" style="max-width:320px;word-break:break-all">' + esc(String(x.NilaiLama || '').substring(0, 120)) + (x.NilaiBaru ? ' → ' + esc(String(x.NilaiBaru).substring(0, 120)) : '') + '</td>' +
      '<td class="small">' + esc(x.Alasan) + '</td></tr>').join('') : '<tr><td colspan="5" class="text-center small text-muted py-4">Belum ada aktivitas pengembang.</td></tr>') + '</tbody></table></div></div>';
}

// ════════════════════════════════════════════════════════════
// V2-25. KONSOL PENGEMBANG — HALAMAN (W-35, W-36, W-37)
// ════════════════════════════════════════════════════════════

function owErr(body, e) { body.innerHTML = emptyState('bi-x-octagon', 'Gagal memuat', e.message); }
function owRingkasan(body) {
  ownerApi('ownerRingkasan').then(r => {
    const d = r.data, l = d.lisensi, h = d.kesehatan, sisa = l.sisaHari;
    $('#owKendali').innerHTML = h.kendali.url ? pill('p-ok', 'bi-hdd-network', 'Server Kendali terhubung') : pill('p-mute', 'bi-hdd-network', 'Lisensi lokal');
    const ind = c => '<span class="health-tile ind" style="display:inline-block;padding:0;border:0;background:' + c + '"></span>';
    body.innerHTML = '<h1 class="page-title mb-1">Ringkasan Sistem</h1><p class="text-muted">Kesehatan instalasi, kapasitas database, dan lisensi klien.</p>' +
      '<div class="card-x card-pad mb-3"><div class="d-flex flex-wrap gap-4 align-items-center"><div><div class="label-sm">Paket lisensi</div><div class="stat-value" style="font-size:26px">' + esc(l.paket) + '</div>' + presPill(l.status === 'AKTIF' ? 'AKTIF' : l.status) + '</div>' +
      '<div><div class="label-sm">Berlaku sampai</div><b>' + (l.berlakuSampai ? fmtDate(l.berlakuSampai, true) : 'Tanpa batas') + '</b><div class="small text-muted">' + (sisa !== null ? (sisa >= 0 ? sisa + ' hari lagi' : 'lewat ' + (-sisa) + ' hari') : '') + '</div></div>' +
      '<div style="min-width:220px"><div class="label-sm">Akun aktif</div><b>' + d.akunAktif + (l.maksAkun ? ' / ' + l.maksAkun : '') + '</b>' + (l.maksAkun ? '<div class="prog mt-1"><span style="width:' + Math.min(100, Math.round(d.akunAktif / l.maksAkun * 100)) + '%;' +
        (d.akunAktif / l.maksAkun > .8 ? '' : 'background:#13315C') + '"></span></div>' : '') + '</div><div><div class="label-sm">Sinkron kendali</div><b class="small">' + (l.sinkronTerakhir ? fmtDateTime(l.sinkronTerakhir) : '—') + '</b></div>' +
      '<div class="ms-auto"><span class="code">v' + esc(d.versi) + '</span></div></div></div>' +
      '<div class="row g-3 mb-3">' + [['Rata-rata respons', h.rataRespon !== null ? h.rataRespon + ' ms' : '—', h.rataRespon === null ? '#94A3B8' : h.rataRespon < 1500 ? '#15803D' : h.rataRespon < 3000 ? '#D97706' : '#B91C1C', h.sampel + ' sampel / 24 jam'],
        ['Galat & penolakan', d.galat.length, d.galat.length < 5 ? '#15803D' : '#D97706', '6 jam terakhir'], ['Sisa kuota email', h.kuotaEmail, h.kuotaEmail > 50 ? '#15803D' : '#B91C1C', 'hari ini'],
        ['Cadangan terakhir', h.backupTerakhir ? fmtDateTime(h.backupTerakhir) : 'Belum', h.backupTerakhir ? '#15803D' : '#B91C1C', 'otomatis 01:00 WIB'], ['Trigger aktif', h.trigger.length, h.trigger.length >= 6 ? '#15803D' : '#D97706', h.trigger.join(', ').substring(0, 60)]]
        .map(t => '<div class="col-6 col-xl"><div class="health-tile h-100"><div class="label-sm d-flex">' + t[0] + '<span class="ms-auto">' + ind(t[2]) + '</span></div><div class="v">' + t[1] + '</div><small class="text-muted">' + esc(t[3]) + '</small></div></div>').join('') + '</div>' +
      '<div class="grid-2"><div class="card-x"><div class="card-head"><b>Kapasitas database (batas 10 juta sel/berkas)</b></div><div class="table-wrap"><table class="table-x"><thead><tr><th>Berkas</th><th>Baris</th><th>Sel</th><th>Kapasitas</th></tr></thead><tbody>' +
      d.db.map(x => '<tr><td><b>' + esc(x.nama) + '</b></td><td class="mono">' + (x.baris || 0).toLocaleString('id-ID') + '</td><td class="mono">' + (x.sel || 0).toLocaleString('id-ID') + '</td><td style="min-width:140px"><div class="d-flex gap-2 align-items-center"><div class="prog grow"><span style="width:' +
        Math.min(100, x.persen || 0) + '%;' + ((x.persen || 0) > 70 ? '' : 'background:#13315C') + '"></span></div><small class="mono">' + (x.persen || 0) + '%</small></div>' + ((x.persen || 0) > 70 ? pill('p-warn', 'bi-exclamation-triangle', 'Hampir penuh') : '') + '</td></tr>').join('') + '</tbody></table></div></div>' +
      '<div class="card-x"><div class="card-head"><b>Galat terbaru</b></div><div class="card-pad" style="max-height:320px;overflow:auto">' + (d.galat.length ? d.galat.map(g => '<div class="small border-bottom py-1"><span class="code text-muted">' + esc(g.w.substring(11, 19)) + '</span> ' + esc(g.m) + '</div>').join('') :
        '<p class="small text-muted mb-0">Tidak ada galat tercatat.</p>') + '</div></div></div>' +
      '<div class="card-x mt-3"><div class="card-head"><b>Status modul</b><button class="btn btn-sm btn-outline-x ms-auto" onclick="ownerTab(\'saklar\')">Kelola saklar</button></div><div class="card-pad d-flex flex-wrap gap-2">' +
      d.modul.map(m => '<span class="pill ' + ({ AKTIF: 'p-ok', TERSEMBUNYI: 'p-mute', NONAKTIF: 'p-bad', PERAWATAN: 'p-warn' }[m.efektif] || 'p-mute') + '"><span class="code">' + m.kode + '</span>' + esc(m.label) + '</span>').join('') + '</div></div>';
  }).catch(e => owErr(body, e));
}
function owSaklar(body) {
  ownerApi('ownerFlags').then(r => {
    OW.data.flags = r.data;
    const t = OW.data.flagTab || 'MODUL', fl = r.data.flags;
    const seg = (f, opts) => '<div class="flag-seg">' + opts.map(o => '<button class="' + (f.status === o ? 'on-' + o : '') + '" ' + (!f.paketOk && f.jenis !== 'PERAN' ? 'disabled title="Tidak termasuk paket"' : '') +
      ' onclick="owUbahFlag(\'' + f.kunci + '\',\'' + o + '\')">' + { AKTIF: 'Aktif', TERSEMBUNYI: 'Tersembunyi', NONAKTIF: 'Nonaktif', PERAWATAN: 'Perawatan', YA: 'Aktif', TIDAK: 'Nonaktif' }[o] + '</button>').join('') + '</div>';
    const rows = fl.filter(f => f.jenis === t);
    body.innerHTML = '<h1 class="page-title mb-1">Pengelola Saklar Fitur</h1><p class="text-muted">Setiap perubahan wajib beralasan, berlaku segera di seluruh instalasi, dan tercatat di Log Owner. Server menolak panggilan ke modul nonaktif.</p>' +
      '<div class="tabs-x mb-3">' + [['MODUL', 'Modul (M01–M14)'], ['SUB', 'Sub-fitur'], ['NILAI', 'Parameter teknis'], ['PERAN', 'Peran']].map(x => '<button class="' + (t === x[0] ? 'active' : '') + '" onclick="OW.data.flagTab=\'' + x[0] + '\';ownerTab(\'saklar\')">' + x[1] + '</button>').join('') + '</div>' +
      '<div class="card-x"><div class="table-wrap"><table class="table-x"><thead><tr><th>Kode</th><th>Nama</th><th>' + (t === 'NILAI' ? 'Nilai' : 'Status') + '</th><th>Paket min.</th><th>Diubah</th></tr></thead><tbody>' +
      rows.map(f => '<tr><td class="code">' + esc(f.kode || f.kunci) + '</td><td><b>' + esc(f.label) + '</b>' + (!f.paketOk ? '<br><small class="text-danger">Tidak termasuk paket ' + esc(r.data.lisensi.paket) + '</small>' : '') + '</td><td>' +
        (t === 'MODUL' ? seg(f, ['AKTIF', 'TERSEMBUNYI', 'NONAKTIF', 'PERAWATAN']) : t === 'SUB' ? seg(f, ['YA', 'TIDAK']) : t === 'PERAN' ? seg(f, ['AKTIF', 'NONAKTIF']) :
          '<div class="d-flex gap-2"><input class="form-control form-control-sm code" style="max-width:110px" id="nv_' + f.kunci.replace(/\W/g, '_') + '" value="' + esc(f.nilai) + '"><button class="btn btn-sm btn-navy" onclick="owUbahFlag(\'' + f.kunci + '\',\'\', $(\'#nv_' + f.kunci.replace(/\W/g, '_') + '\').value)">Simpan</button></div>') +
        '</td><td><span class="pill p-mute">' + esc(f.paket) + '</span></td><td class="small text-muted">' + (f.updatedAt ? fmtDateTime(f.updatedAt) + '<br>' + esc(f.alasan || '') : 'Bawaan') + '</td></tr>').join('') +
      '</tbody></table></div></div>' + (t === 'PERAN' ? '<div class="card-x card-pad mt-3"><b class="d-block mb-2">Jumlah akun aktif per peran</b><div class="d-flex flex-wrap gap-2">' + r.data.peran.map(p => '<span class="pill p-navy">' + esc(p.label) + ': ' + p.jumlah + '</span>').join('') + '</div></div>' : '');
  }).catch(e => owErr(body, e));
}
function owUbahFlag(kunci, status, nilai) {
  const f = OW.data.flags.flags.find(x => x.kunci === kunci);
  openModal('Konfirmasi perubahan saklar', '<p class="mb-2"><b>' + esc(f.label) + '</b></p><div class="sens-box mb-3 code small">' + esc(f.status || f.nilai) + ' → ' + esc(status || nilai) + '</div>' +
    '<label class="form-label">Alasan perubahan <span class="req">*</span></label><textarea class="form-control" id="owAlasan" rows="2" placeholder="Contoh: Uji coba internal / permintaan klien"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="owOk">Konfirmasi</button>');
  $('#owOk').onclick = () => {
    const a = $('#owAlasan').value.trim(); if (a.length < 3) return markInvalid($('#owAlasan'), 'Alasan wajib diisi.');
    btnBusy($('#owOk'), true, 'Menyimpan…');
    ownerApi('ownerSetFlag', kunci, status, nilai, a).then(r => { closeModal(); showToast('Saklar diperbarui', r.message, 'success'); ownerTab('saklar'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#owOk'), false); });
  };
}
function owLisensi(body) {
  ownerApi('ownerFlags').then(r => {
    const l = r.data.lisensi;
    body.innerHTML = '<h1 class="page-title mb-1">Lisensi Klien</h1><p class="text-muted">Lisensi kedaluwarsa tidak menghapus data — sistem beralih ke mode baca saja dan ekspor tetap tersedia (data klien tidak tersandera).</p>' +
      '<div class="grid-2"><form id="licF" class="card-x card-pad" novalidate><b class="d-block mb-3">Lisensi lokal</b><div class="row g-3"><div class="col-12"><label class="form-label">Nama klien</label><input class="form-control" name="klien" value="' + esc(l.klien) + '"></div>' +
      '<div class="col-6"><label class="form-label">Paket</label><select class="form-select" name="paket">' + ['DASAR', 'MEDIS', 'LENGKAP'].map(p => '<option ' + (l.paket === p ? 'selected' : '') + '>' + p + '</option>').join('') + '</select></div>' +
      '<div class="col-6"><label class="form-label">Berlaku sampai</label><input type="date" class="form-control" name="berlakuSampai" value="' + esc(l.berlakuSampai) + '"></div>' +
      '<div class="col-6"><label class="form-label">Batas akun aktif (0 = tanpa batas)</label><input type="number" min="0" class="form-control" name="maksAkun" value="' + esc(l.maksAkun) + '"></div>' +
      '<div class="col-6"><label class="form-label">Masa tenggang (hari)</label><input type="number" min="0" class="form-control" name="tenggangHari" value="' + esc(l.tenggangHari) + '"></div>' +
      '<div class="col-12"><label class="form-label">Alasan perubahan <span class="req">*</span></label><input class="form-control" name="alasan"></div>' +
      '<div class="col-12 small text-muted">Paket: <b>Dasar</b> (Presensi, Logbook, Izin, Biodata, Laporan) · <b>Medis</b> (+ SOAP, Terapi, Inventaris, Jadwal, Presensi Layanan Medis) · <b>Lengkap</b> (+ Psikologi, Tracer Study, Alumni)</div>' +
      '<div class="col-12 d-flex justify-content-end"><button type="button" class="btn btn-navy" onclick="owSimpanLisensi(this)">Simpan lisensi</button></div></div></form>' +
      '<form id="kdF" class="card-x card-pad" novalidate><b class="d-block mb-1">Server Kendali (opsional)</b><p class="small text-muted">Untuk produk yang dijual: lisensi & saklar dibaca dari server milik pengembang setiap jam (masa tenggang bila server tidak terjangkau).</p>' +
      '<label class="form-label">URL Server Kendali (/exec)</label><input class="form-control code mb-2" name="url" placeholder="https://script.google.com/macros/s/…/exec"><label class="form-label">Kunci lisensi</label><input class="form-control code mb-3" name="key">' +
      '<button type="button" class="btn btn-outline-x" onclick="owSyncKendali(this)"><i class="bi bi-arrow-repeat"></i> Simpan & sinkronkan</button><div class="small text-muted mt-2">Sumber saat ini: <b>' + esc(l.sumber) + '</b>' + (l.sinkronTerakhir ? ' · ' + fmtDateTime(l.sinkronTerakhir) : '') + '</div></form></div>';
  }).catch(e => owErr(body, e));
}
function owSimpanLisensi(btn) {
  const d = Object.fromEntries(new FormData($('#licF')).entries());
  if ((d.alasan || '').length < 3) return markInvalid($('#licF').alasan, 'Alasan wajib diisi.');
  btnBusy(btn, true, 'Menyimpan…');
  ownerApi('ownerSetLisensi', d, d.alasan).then(r => { showToast('Lisensi diperbarui', r.message, 'success'); ownerTab('lisensi'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function owSyncKendali(btn) {
  const f = $('#kdF');
  btnBusy(btn, true, 'Menghubungi…');
  ownerApi('ownerSyncKendali', f.url.value.trim(), f.key.value.trim()).then(r => { showToast('Tersinkron', r.message, 'success'); ownerTab('lisensi'); }).catch(e => { showToast('Sinkron gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function owUmum(body) {
  ownerApi('ownerFlags').then(r => {
    const fl = {}; r.data.flags.forEach(f => fl[f.kunci] = f);
    let p = {}; try { p = JSON.parse(fl['sys.pengumuman'].nilai || '{}'); } catch (e) {}
    const maint = fl['sys.perawatan'];
    body.innerHTML = '<h1 class="page-title mb-1">Pengumuman & Mode Perawatan</h1><p class="text-muted">Banner tampil untuk semua pengguna; mode perawatan menutup aplikasi kecuali Konsol Pengembang.</p>' +
      '<div class="grid-2"><form id="anF" class="card-x card-pad" novalidate><b class="d-block mb-3">Pengumuman sistem</b><label class="form-label">Teks</label><textarea class="form-control mb-2" name="teks" rows="3" maxlength="500" oninput="$(\'#anPrev\').textContent=this.value">' + esc(p.teks || '') + '</textarea>' +
      '<div class="row g-2 mb-2"><div class="col-4"><label class="form-label">Tipe</label><select class="form-select" name="tipe">' + ['info', 'peringatan', 'penting'].map(t => '<option ' + (p.tipe === t ? 'selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
      '<div class="col-4"><label class="form-label">Mulai</label><input type="datetime-local" class="form-control" name="mulai" value="' + esc((p.mulai || '').substring(0, 16)) + '"></div><div class="col-4"><label class="form-label">Selesai</label><input type="datetime-local" class="form-control" name="selesai" value="' + esc((p.selesai || '').substring(0, 16)) + '"></div></div>' +
      '<div class="label-sm mb-1">Pratinjau</div><div class="ann-banner mb-3" style="border-radius:10px"><i class="bi bi-megaphone"></i><div id="anPrev">' + esc(p.teks || 'Teks pengumuman') + '</div></div>' +
      '<div class="d-flex gap-2"><button type="button" class="btn btn-outline-x" onclick="owPengumuman(false, this)">Hapus banner</button><button type="button" class="btn btn-navy ms-auto" onclick="owPengumuman(true, this)">Terbitkan</button></div></form>' +
      '<form id="mtF" class="card-x card-pad" novalidate><div class="d-flex align-items-center mb-3"><b>Mode perawatan global</b><span class="ms-auto">' + (maint.status === 'YA' ? pill('p-warn', 'bi-cone-striped', 'AKTIF') : pill('p-mute', 'bi-power', 'Mati')) + '</span></div>' +
      '<label class="form-label">Pesan untuk pengguna</label><textarea class="form-control mb-2" name="pesan" rows="3">' + esc(maint.nilai) + '</textarea><label class="form-label">Alasan <span class="req">*</span></label><input class="form-control mb-3" name="alasan">' +
      '<button type="button" class="btn ' + (maint.status === 'YA' ? 'btn-success-x' : 'btn-orange') + ' w-100" onclick="owPerawatan(' + (maint.status !== 'YA') + ', this)"><i class="bi bi-cone-striped"></i> ' + (maint.status === 'YA' ? 'Matikan mode perawatan' : 'Aktifkan mode perawatan') + '</button></form></div>';
  }).catch(e => owErr(body, e));
}
function owPengumuman(aktif, btn) {
  const d = Object.fromEntries(new FormData($('#anF')).entries());
  d.aktif = aktif; if (d.mulai) d.mulai += ':00'; if (d.selesai) d.selesai += ':00';
  btnBusy(btn, true, '…');
  ownerApi('ownerSetPengumuman', d, aktif ? 'Terbitkan pengumuman' : 'Hapus pengumuman').then(r => { showToast('Tersimpan', r.message, 'success'); ownerTab('umum'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function owPerawatan(on, btn) {
  const f = $('#mtF');
  if (f.alasan.value.trim().length < 3) return markInvalid(f.alasan, 'Alasan wajib diisi.');
  btnBusy(btn, true, '…');
  ownerApi('ownerSetPerawatan', on, f.pesan.value, f.alasan.value).then(r => { showToast(on ? 'Mode perawatan aktif' : 'Mode perawatan mati', r.message, on ? 'warning' : 'success'); ownerTab('umum'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function owBackup(body) {
  ownerApi('ownerDaftarBackup').then(r => {
    body.innerHTML = '<h1 class="page-title mb-1">Cadangan & Pemulihan</h1><p class="text-muted">Cadangan harian otomatis 01:00 WIB (30 hari) + cadangan bulanan (12 bulan) untuk semua database.</p>' +
      '<div class="d-flex gap-2 mb-3"><button class="btn btn-navy" onclick="owBackupNow(this)"><i class="bi bi-database-add"></i> Cadangkan Sekarang</button></div>' +
      '<div class="card-x"><div class="table-wrap"><table class="table-x"><thead><tr><th>Cadangan</th><th>Waktu</th><th>Berkas</th><th>Ukuran</th><th></th></tr></thead><tbody>' +
      (r.data.length ? r.data.map(b => '<tr><td><b>' + esc(b.nama) + '</b></td><td class="mono small">' + fmtDateTime(b.waktu) + '</td><td>' + b.file + '</td><td class="mono">' + (b.ukuran / 1048576).toFixed(1) + ' MB</td>' +
        '<td class="text-nowrap"><button class="btn btn-sm btn-outline-x" onclick="owPulihUji(\'' + b.id + '\', this)">Pulihkan ke salinan uji</button> <button class="btn btn-sm btn-outline-x" style="color:#B91C1C" onclick="owPulih(\'' + b.id + '\',\'' + esc(b.nama) + '\')"><i class="bi bi-exclamation-triangle"></i> Pulihkan</button></td></tr>').join('') :
        '<tr><td colspan="5" class="text-center small text-muted py-4">Belum ada cadangan.</td></tr>') + '</tbody></table></div></div>';
  }).catch(e => owErr(body, e));
}
function owBackupNow(btn) { btnBusy(btn, true, 'Mencadangkan…'); ownerApi('ownerBackup').then(r => { showToast('Selesai', r.message, 'success'); ownerTab('backup'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); }); }
function owPulihUji(id, btn) { btnBusy(btn, true, '…'); ownerApi('ownerPulihkanUji', id).then(r => { showToast('Salinan uji dibuat', r.message, 'success'); openModal('Salinan uji', '<p>Buka salinan untuk membandingkan isi:</p><p class="code small" style="word-break:break-all">' + esc(r.data.url) + '</p>'); }).catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false)); }
function owPulih(id, nama) {
  openModal('Pulihkan database', '<div class="notice notice-red"><i class="bi bi-exclamation-octagon"></i> Database aktif akan diganti dengan cadangan <b>' + esc(nama) + '</b>. Cadangan pengaman dibuat otomatis lebih dulu.</div>' +
    '<label class="form-label">Alasan <span class="req">*</span></label><input class="form-control mb-2" id="plAl"><label class="form-label">Ketik <b>PULIHKAN</b> untuk konfirmasi</label><input class="form-control code" id="plKf">',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="plOk">Pulihkan</button>');
  $('#plOk').onclick = () => { btnBusy($('#plOk'), true, 'Memulihkan…'); ownerApi('ownerPulihkan', id, $('#plKf').value.trim(), $('#plAl').value.trim()).then(r => { closeModal(); showToast('Dipulihkan', r.message, 'success'); ownerTab('backup'); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#plOk'), false); }); };
}
function owAudit(body) {
  Promise.all([ownerApi('ownerRingkasan'), ownerApi('ownerLog')]).then(([rs, rl]) => {
    const d = rs.data.kesehatan.darurat;
    body.innerHTML = '<h1 class="page-title mb-1">Log Owner & Akses Darurat</h1><p class="text-muted">Protokol <i>break-glass</i>: akses data institusi hanya untuk dukungan teknis, terbatas waktu, wajib beralasan, dan selalu diberitahukan ke Super Admin klien.</p>' +
      '<div class="grid-2 mb-3"><div class="card-x card-pad"><div class="d-flex align-items-center mb-3"><b>Akses Dukungan Darurat</b><span class="ms-auto">' + (d ? pill('p-warn', 'bi-unlock', 'AKTIF s.d. ' + new Date(d.sampai).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })) : pill('p-mute', 'bi-lock', 'Tidak aktif')) + '</span></div>' +
      (d ? '<p class="small">Alasan: ' + esc(d.alasan) + '</p><div class="d-flex gap-2"><button class="btn btn-navy" onclick="owSesiDukungan(this)"><i class="bi bi-box-arrow-in-right"></i> Buka sesi dukungan (Super Admin)</button><button class="btn btn-outline-x" onclick="owAkhiriDarurat(this)">Akhiri</button></div>' :
        '<label class="form-label">Alasan (min. 10 karakter) <span class="req">*</span></label><textarea class="form-control mb-2" id="drAl" rows="2"></textarea><label class="form-label">Durasi</label><div class="seg2 mb-3" id="drDur">' +
        [1, 2, 4].map(j => '<button type="button" class="' + (j === 2 ? 'active' : '') + '" data-v="' + j + '" onclick="$$(\'#drDur button\').forEach(b=>b.classList.toggle(\'active\',b===this))">' + j + ' jam</button>').join('') + '</div>' +
        '<button class="btn btn-orange w-100" onclick="owDarurat(this)"><i class="bi bi-unlock"></i> Aktifkan Akses</button><p class="lock-note mt-2 mb-0"><i class="bi bi-envelope"></i>Super Admin klien akan menerima email pemberitahuan.</p>') + '</div>' +
      '<div class="card-x card-pad"><b class="d-block mb-2">Prinsip akses data</b><ul class="small mb-0"><li>Owner mengelola fitur, lisensi & kesehatan teknis — <b>bukan isi data</b>.</li><li>Data medis, psikologi, rekening & NPWP tidak terbuka tanpa akses darurat.</li>' +
      '<li>Semua tindakan Owner tercatat permanen dan terlihat oleh Super Admin (menu Log Pengembang).</li><li>Keberadaan akun Owner wajib tercantum dalam perjanjian lisensi/SLA.</li></ul></div></div>' +
      '<div class="card-x"><div class="card-head"><b>Log Owner</b><button class="btn btn-sm btn-outline-x ms-auto" onclick="owEksporLog()"><i class="bi bi-download"></i> Ekspor</button></div><div class="table-wrap"><table class="table-x"><thead><tr><th>Waktu</th><th>Aksi</th><th>Target</th><th>Perubahan</th><th>Alasan</th></tr></thead><tbody>' +
      rl.data.map(x => '<tr><td class="mono small">' + fmtDateTime(x.Waktu) + '</td><td>' + pill(/DARURAT|DUKUNGAN/.test(x.Aksi) ? 'p-bad' : 'p-navy', 'bi-dot', x.Aksi.replace(/_/g, ' ')) + '</td><td class="small">' + esc(x.Target) + '</td>' +
        '<td class="code small" style="max-width:300px;word-break:break-all">' + esc(String(x.NilaiLama).substring(0, 100)) + (x.NilaiBaru ? ' → ' + esc(String(x.NilaiBaru).substring(0, 100)) : '') + '</td><td class="small">' + esc(x.Alasan) + '</td></tr>').join('') + '</tbody></table></div></div>';
    OW.data.log = rl.data;
  }).catch(e => owErr(body, e));
}
function owDarurat(btn) {
  const a = $('#drAl').value.trim(); if (a.length < 10) return markInvalid($('#drAl'), 'Alasan minimal 10 karakter.');
  const j = Number(($('#drDur button.active') || {}).dataset.v || 2);
  btnBusy(btn, true, '…');
  ownerApi('ownerAksesDarurat', a, j).then(r => { showToast('Akses darurat aktif', r.message, 'warning'); ownerTab('audit'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function owAkhiriDarurat(btn) { btnBusy(btn, true, '…'); ownerApi('ownerAkhiriDarurat').then(r => { showToast('Diakhiri', r.message, 'info'); ownerTab('audit'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); }); }
function owSesiDukungan(btn) {
  btnBusy(btn, true, 'Membuka…');
  ownerApi('ownerSesiDukungan').then(r => { App.token = r.data.token; App.ingat = false; tokenSave(App.token); showToast('Sesi dukungan', r.message, 'warning');
    loadBootstrap(true).catch(() => {}); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function owEksporLog() { const l = OW.data.log || []; exportXlsx('Log_Owner.xlsx', [{ name: 'Log Owner', cols: ['Waktu', 'Aksi', 'Target', 'Nilai Lama', 'Nilai Baru', 'Alasan'], rows: l.map(x => [x.Waktu, x.Aksi, x.Target, x.NilaiLama, x.NilaiBaru, x.Alasan]) }]); }

// ════════════════════════════════════════════════════════════
// V2-26. LAPORAN v2 + REGISTRASI RENDERER
// ════════════════════════════════════════════════════════════

const _renderLaporanV1 = renderLaporan;
function renderLaporanV2(el) {
  _renderLaporanV1(el);
  if (!(a2().pres === 'all' || a2().pres === 'cabor')) return;
  const ym = App.ui.ymSel || ymNow();
  el.insertAdjacentHTML('afterbegin', '<div class="card-x card-pad mb-3"><div class="d-flex flex-wrap align-items-center gap-2"><div class="grow"><b><i class="bi bi-calendar2-check text-danger"></i> Rekap Presensi & Logbook Kunjungan</b>' +
    '<div class="small text-muted">Unduh rekap bulanan (XLSX) atau cetak laporan logbook (PDF).</div></div><select class="form-select" style="max-width:200px" id="lapYm">' + ymOptions(ym) + '</select>' +
    '<button class="btn btn-outline-x" onclick="eksporPresensiBulan($(\'#lapYm\').value,\'Presensi\',this)"><i class="bi bi-file-earmark-spreadsheet"></i> Presensi XLSX</button>' +
    (a2().logR === 'all' || a2().logR === 'cabor' ? '<button class="btn btn-outline-x" onclick="eksporPresensiBulan($(\'#lapYm\').value,\'Logbook\',this)"><i class="bi bi-file-earmark-spreadsheet"></i> Logbook XLSX</button>' +
      '<button class="btn btn-navy" onclick="cetakLogbook($(\'#lapYm\').value)"><i class="bi bi-printer"></i> Logbook PDF</button>' : '') +
    (modOk('mod.layanan') && (a2().layR === 'all' || a2().layR === 'cabor') ? '<button class="btn btn-outline-x" onclick="eksporLayanan($(\'#lapYm\').value, this)"><i class="bi bi-hospital"></i> Layanan Medis XLSX</button>' : '') + '</div></div>');
}
Object.assign(RENDERERS, {
  dashboard: renderDashboardV2, presensi: renderPresensi, logbook: renderLogbook, riwayat: renderRiwayat, izin: renderIzin, biodata: (el) => { App.ui.bioTarget = null; renderBiodata(el); },
  bioDetail: renderBiodata, tracer: (el) => renderTracerSaya(el, false), monitor: renderMonitor, validasi: renderValidasi, logadmin: renderLogAdmin, izinadmin: renderIzinAdmin,
  verifikasi: renderVerifikasi, tracerAdmin: renderTracerAdmin, impor: renderImpor, venue: renderVenue, logowner: renderLogOwner, laporan: renderLaporanV2
});

/** Strip ringkas layanan medis hari ini di dashboard eksekutif (v2.1). */
function layananStripHTML(l) {
  if (!l || !modOk('mod.layanan')) return '';
  const jenis = Object.keys(l.perJenis || {}).sort((a, b) => l.perJenis[b] - l.perJenis[a]).slice(0, 4);
  return '<div class="card-x card-pad mb-3 d-flex flex-wrap align-items-center gap-3"><span class="lay-ic" style="--c:#0E9F9A"><i class="bi bi-hospital"></i></span>' +
    '<div><div class="label-sm">Presensi layanan medis hari ini</div><b class="fs-5">' + l.total + ' kunjungan</b></div>' +
    '<div class="d-flex flex-wrap gap-2">' + pill('p-warn', 'bi-hourglass-split', l.menunggu + ' menunggu') + pill('p-info', 'bi-person-workspace', l.dilayani + ' dilayani') +
    pill('p-ok', 'bi-check2-all', l.selesai + ' selesai') + pill('p-navy', 'bi-people', l.didampingi + ' didampingi') + (l.segera ? pill('p-bad', 'bi-exclamation-triangle', l.segera + ' segera') : '') +
    (l.perluTinjau ? pill('p-warn', 'bi-flag', l.perluTinjau + ' perlu tinjau') : '') + '</div>' +
    '<div class="small text-muted d-none d-xl-block">' + jenis.map(j => esc(j) + ' ' + l.perJenis[j]).join(' · ') + '</div>' +
    '<button class="btn btn-sm btn-navy ms-auto" onclick="navigateTo(\'antrean\')">Pantau <i class="bi bi-arrow-right"></i></button></div>';
}


// ████████████████████████████████████████████████████████████
// ██  SI PPLM v2.1 — FRONTEND MODUL TAMBAHAN            ██
// ██  Presensi Layanan Medis · Antrean Medis · Bantu Isi Tracer ██
// ████████████████████████████████████████████████████████████

// ════════════════════════════════════════════════════════════
// V2-27. PRESENSI LAYANAN MEDIS (atlet, pelatih, S&C, tim monitoring)
// ════════════════════════════════════════════════════════════

const JENIS_LAY = [
  ['Pemeriksaan Dokter', 'bi-heart-pulse', '#13315C'], ['Fisioterapi', 'bi-activity', '#0E9F9A'], ['Massage & Recovery', 'bi-droplet-half', '#14B8A6'],
  ['Konsultasi Psikologi', 'bi-chat-heart', '#7C3AED'], ['Tes Kesehatan & Kebugaran', 'bi-speedometer', '#F26B1D'], ['Konsultasi Gizi', 'bi-egg-fried', '#D97706'],
  ['Kontrol Lanjutan', 'bi-arrow-repeat', '#38BDF8'], ['Lainnya', 'bi-three-dots', '#64748B']];
const PETUGAS_LAY = { 'Pemeriksaan Dokter': 'DOKTER', 'Fisioterapi': 'FISIOTERAPIS', 'Massage & Recovery': 'MASSEUR', 'Konsultasi Psikologi': 'PSIKOLOG' };
function layWarna(j) { const x = JENIS_LAY.find(k => k[0] === j); return x ? x[2] : '#64748B'; }
function layIkon(j) { const x = JENIS_LAY.find(k => k[0] === j); return x ? x[1] : 'bi-hospital'; }
function layMilik(r) { return r.IDAkunPasien === App.user.ID || r.IDPendamping === App.user.ID || (App.user.IDAtlet && r.IDAtlet === App.user.IDAtlet); }
function upsertLayToday(rec) {
  if (!App.data.v2 || rec.Tanggal !== todayISO()) return;
  const l = App.data.v2.layananHariIni || (App.data.v2.layananHariIni = []);
  const i = l.findIndex(r => r.ID === rec.ID || (r._pending && r.IDLokal && r.IDLokal === rec.IDLokal));
  if (i > -1) l[i] = rec; else l.push(rec);
}
function layStatusPill(r) { return r._pending ? pill('p-info', 'bi-cloud-upload', r._pending === 'antre' ? 'Menunggu dikirim' : 'Mengirim…') : presPill(r.StatusLayanan); }

/** Kartu status di Beranda: antrean aktif saya / ajakan presensi layanan. */
function layananAktifHTML() {
  if (!a2().lay || !modOk('mod.layanan')) return '';
  const aktif = (V2().layananHariIni || []).filter(r => layMilik(r) && ['MENUNGGU', 'DILAYANI'].indexOf(r.StatusLayanan) > -1);
  if (!aktif.length) return '<button class="card-x card-pad d-flex align-items-center gap-3 text-start w-100 border-0 lay-cta" onclick="navigateTo(\'layanan\')">' +
    '<span class="lay-ic" style="--c:#0E9F9A"><i class="bi bi-hospital"></i></span><div class="grow"><b>' + (a2().lay === 'dampingi' ? 'Mendampingi atlet ke layanan medis?' : 'Datang ke layanan medis?') +
    '</b><div class="small text-muted">Presensi layanan medis terpisah dari presensi latihan.</div></div><i class="bi bi-chevron-right text-muted"></i></button>';
  return aktif.map(r => '<div class="card-x card-pad lay-mini" style="--c:' + layWarna(r.JenisLayanan) + '"><div class="d-flex align-items-center gap-2"><span class="lay-ic"><i class="bi ' + layIkon(r.JenisLayanan) + '"></i></span>' +
    '<div class="grow min-w-0"><div class="label-sm">Layanan medis hari ini</div><b class="text-truncate d-block">' + esc(r.JenisLayanan) + (r.IDPendamping === App.user.ID && r.IDAkunPasien !== App.user.ID ? ' · ' + esc(r.NamaPasien) : '') + '</b></div>' +
    (r.StatusLayanan === 'MENUNGGU' && r._posisi ? '<div class="lay-no"><small>Antrean</small><b>' + r._posisi + '</b></div>' : layStatusPill(r)) + '</div>' +
    '<button class="btn btn-sm btn-outline-x w-100 mt-2" onclick="navigateTo(\'layanan\')">Lihat status</button></div>').join('');
}

function renderLayanan(el) {
  const a = a2();
  if (!a.lay) { el.innerHTML = emptyState('bi-hospital', 'Tidak tersedia', 'Peran Anda tidak menggunakan presensi layanan medis.'); return; }
  const f = App.ui.layF || (App.ui.layF = { mode: a.lay === 'dampingi' ? 'DAMPINGI' : 'PASIEN', jenis: '', idAtlet: '', keluhan: '', prioritas: 'BIASA', q: '' });
  if (a.lay !== 'dampingi') f.mode = 'PASIEN';
  const cfg = V2().presensiCfg || {}, w = V2().wajahSaya, wajahOn = subOk('sub.layananwajah') && cfg.wajah;
  const mine = (V2().layananHariIni || []).filter(layMilik).slice().sort((x, y) => String(y.JamDaftar || '').localeCompare(String(x.JamDaftar || '')));
  const dampingi = f.mode === 'DAMPINGI';
  const atlet = (App.data.atlet || []).filter(x => x.Arsip !== 'YA');
  el.innerHTML = '<div class="field-narrow">' + pageHead('Layanan Medis', 'Presensi Layanan Medis',
      dampingi ? 'Catat pendampingan atlet ke layanan medis — atlet otomatis masuk antrean bila belum terdaftar.' : 'Presensi saat Anda datang menerima layanan medis. Anda langsung masuk antrean petugas.') +
    '<div class="notice notice-info small"><i class="bi bi-info-circle"></i><span>Berbeda dari <b>Presensi Latihan</b> (kehadiran program latihan & kegiatan harian). Presensi ini khusus kunjungan layanan medis.</span></div>' +
    (a.lay === 'dampingi' ? '<div class="seg2 mb-3"><button class="' + (dampingi ? 'active' : '') + '" onclick="App.ui.layF.mode=\'DAMPINGI\';renderSection(\'layanan\')"><i class="bi bi-people"></i> Mendampingi atlet</button>' +
      '<button class="' + (!dampingi ? 'active' : '') + '" onclick="App.ui.layF.mode=\'PASIEN\';renderSection(\'layanan\')"><i class="bi bi-person"></i> Saya menerima layanan</button></div>' : '') +
    (mine.length ? '<div class="d-flex flex-column gap-2 mb-3" id="layMine">' + mine.map(layKartuHTML).join('') + '</div>' : '') +
    '<div class="card-x card-pad mb-3"><div class="form-section-title mb-2"><span class="step-no">1</span> Jenis layanan <span class="req">*</span></div>' +
    '<div class="lay-grid" id="layJenis">' + JENIS_LAY.map(j => '<button type="button" data-v="' + esc(j[0]) + '" class="' + (f.jenis === j[0] ? 'active' : '') + '" style="--c:' + j[2] + '" onclick="laySet(\'jenis\', this.dataset.v)">' +
      '<i class="bi ' + j[1] + '"></i><span>' + esc(j[0]) + '</span></button>').join('') + '</div>' +
    '<div id="layPetugas">' + layPetugasHTML() + '</div>' +
    (dampingi ? '<div class="form-section-title mt-3 mb-2"><span class="step-no">2</span> Atlet yang didampingi <span class="req">*</span></div>' +
      '<input class="form-control mb-2" placeholder="Cari nama atlet' + (is('PELATIH') ? ' cabor ' + esc(App.user.Cabor) : '') + '…" value="' + esc(f.q) + '" oninput="App.ui.layF.q=this.value;layAtletList()">' +
      '<div class="lay-atlet" id="layAtlet">' + layAtletHTML(atlet) + '</div>' : '') +
    '<div class="form-section-title mt-3 mb-2"><span class="step-no">' + (dampingi ? 3 : 2) + '</span> Keluhan / keperluan <small class="text-muted fw-normal">(opsional)</small></div>' +
    '<textarea class="form-control" id="layKeluhan" rows="2" maxlength="500" placeholder="Mis. nyeri lutut kanan setelah latihan" oninput="App.ui.layF.keluhan=this.value">' + esc(f.keluhan) + '</textarea>' +
    '<div class="form-text"><i class="bi bi-lock"></i> Keluhan hanya terlihat oleh tenaga medis' + (dampingi ? ', atlet, dan Anda' : ' dan Anda') + '.</div>' +
    '<div class="d-flex align-items-center gap-2 mt-3"><span class="small fw-bold">Prioritas</span><div class="seg2 grow" id="layPrio" style="max-width:280px">' +
    '<button type="button" class="' + (f.prioritas !== 'SEGERA' ? 'active' : '') + '" onclick="laySet(\'prioritas\',\'BIASA\')">Biasa</button>' +
    '<button type="button" class="' + (f.prioritas === 'SEGERA' ? 'active seg-red' : '') + '" onclick="laySet(\'prioritas\',\'SEGERA\')"><i class="bi bi-exclamation-triangle"></i> Segera</button></div></div></div>' +
    (wajahOn ? (w !== 'AKTIF' ? enrollCardHTML(w) : '') : '') +
    '<div class="mb-3"><div id="geoCard">' + geoCardHTML() + '</div></div>' +
    '<button class="btn btn-orange btn-xl w-100 mb-2" id="btnLay" onclick="kirimLayanan(this)"><i class="bi bi-hospital"></i> ' + (dampingi ? 'Catat Pendampingan & Daftarkan' : 'Presensi & Masuk Antrean') + '</button>' +
    '<p class="small text-muted"><i class="bi bi-shield-check"></i> Swafoto & lokasi memastikan kehadiran nyata. Wajah/GPS bermasalah? Data tetap tercatat dan ditandai untuk ditinjau.</p>' +
    '<details class="acc-x mt-3" id="layRiwayat" ontoggle="if(this.open)muatRiwayatLay()"><summary><span class="no"><i class="bi bi-clock-history"></i></span><span class="grow">Riwayat layanan medis bulan ini</span></summary>' +
    '<div class="acc-body" id="layRiwayatBody">' + skeleton(1) + '</div></details></div>';
  if (wajahOn) loadFace().catch(() => {});
  getPosition().then(updGeo);
  watchGeo(updGeo);
}
function layAtletHTML(atlet) {
  const f = App.ui.layF, q = (f.q || '').toLowerCase();
  const list = atlet.filter(x => !q || (x.Nama + ' ' + x.Cabor).toLowerCase().indexOf(q) > -1).sort((x, y) => x.Nama.localeCompare(y.Nama)).slice(0, 40);
  if (!list.length) return '<div class="small text-muted p-2">Tidak ada atlet yang cocok.</div>';
  return list.map(x => '<button type="button" data-id="' + x.ID + '" class="' + (f.idAtlet === x.ID ? 'active' : '') + '" onclick="laySet(\'idAtlet\', this.dataset.id)">' +
    '<span class="ava">' + esc(initials(x.Nama)) + '</span><span class="grow text-start min-w-0"><b class="text-truncate d-block">' + esc(x.Nama) + '</b><small>' + esc(x.Cabor) +
    (x.StatusKelaikan && x.StatusKelaikan !== 'Fit' ? ' · ' + esc(x.StatusKelaikan === 'Fit with Restriction' ? 'Fit dgn restriksi' : x.StatusKelaikan) : '') + '</small></span>' +
    (f.idAtlet === x.ID ? '<i class="bi bi-check-circle-fill"></i>' : '') + '</button>').join('');
}
function layAtletList() { const b = $('#layAtlet'); if (b) b.innerHTML = layAtletHTML((App.data.atlet || []).filter(x => x.Arsip !== 'YA')); }
/** Ubah pilihan tanpa render ulang (kamera tetap menyala). */
function laySet(k, v) {
  App.ui.layF[k] = v;
  if (k === 'jenis') { $$('#layJenis button').forEach(b => b.classList.toggle('active', b.dataset.v === v)); App.ui.layF.idPetugas = ''; const p = $('#layPetugas'); if (p) p.innerHTML = layPetugasHTML(); }
  if (k === 'idPetugas') { const p = $('#layPetugas'); if (p) p.innerHTML = layPetugasHTML(); }
  if (k === 'prioritas') $$('#layPrio button').forEach((b, i) => { b.classList.toggle('active', (i === 1) === (v === 'SEGERA')); b.classList.toggle('seg-red', i === 1 && v === 'SEGERA'); });
  if (k === 'idAtlet') layAtletList();
}
function layKartuHTML(r) {
  const tahap = [['Terdaftar', r.JamDaftar || r.JamPendamping], ['Dilayani', r.JamDilayani], ['Selesai', r.JamSelesai]];
  const idx = r.StatusLayanan === 'SELESAI' ? 2 : r.StatusLayanan === 'DILAYANI' ? 1 : 0;
  const gagal = r.StatusLayanan === 'BATAL' || r.StatusLayanan === 'TIDAK_HADIR';
  const pasienLain = r.IDAkunPasien !== App.user.ID && !(App.user.IDAtlet && r.IDAtlet === App.user.IDAtlet);
  return '<div class="card-x card-pad lay-card" style="--c:' + layWarna(r.JenisLayanan) + '"><div class="d-flex align-items-start gap-2 mb-2"><span class="lay-ic"><i class="bi ' + layIkon(r.JenisLayanan) + '"></i></span>' +
    '<div class="grow min-w-0"><b class="d-block">' + esc(r.JenisLayanan) + '</b><small class="text-muted">' + (pasienLain ? 'Atlet: <b>' + esc(r.NamaPasien) + '</b> · ' : '') +
    (r.NamaVenue ? esc(r.NamaVenue) + ' · ' : '') + 'daftar ' + jam5(r.JamDaftar || r.JamPendamping) + (r.Prioritas === 'SEGERA' ? ' · <span class="text-danger fw-bold">SEGERA</span>' : '') + '</small></div>' +
    (r.StatusLayanan === 'MENUNGGU' && r._posisi && !r._pending ? '<div class="lay-no"><small>No.</small><b>' + r._posisi + '</b></div>' : layStatusPill(r)) + '</div>' +
    (gagal ? '' : '<div class="lay-steps">' + tahap.map((t, i) => '<div class="' + (i < idx || r.StatusLayanan === 'SELESAI' ? 'done' : i === idx ? 'cur' : '') + '"><span></span><b>' + t[0] + '</b><small>' + jam5(t[1]) + '</small></div>').join('') + '</div>') +
    (r.NamaPetugas ? '<div class="small mt-2"><i class="bi bi-person-badge"></i> Ditangani oleh: <b>' + esc(r.NamaPetugas) + '</b> (' + esc((App.data.roles || {})[r.PeranPetugas] || r.PeranPetugas || '') + ')</div>'
      : r.NamaPetugasDipilih ? '<div class="small mt-2"><i class="bi bi-person-check"></i> Petugas pilihan: <b>' + esc(r.NamaPetugasDipilih) + '</b> (' + esc((App.data.roles || {})[r.PeranPetugasDipilih] || r.PeranPetugasDipilih || '') + ')</div>' : '') +
    (r.NamaPendamping && r.IDPendamping !== App.user.ID ? '<div class="small"><i class="bi bi-people"></i> Didampingi ' + esc(r.NamaPendamping) + ' (' + esc((App.data.roles || {})[r.PeranPendamping] || r.PeranPendamping) + ')</div>' : '') +
    (r.TindakLanjut ? '<div class="small mt-1"><b>Tindak lanjut:</b> ' + esc(r.TindakLanjut) + '</div>' : '') +
    (r.Verifikasi === 'PERLU_TINJAU' ? '<div class="small text-muted mt-1"><i class="bi bi-flag"></i> ' + esc(r.Alasan || 'Menunggu tinjauan') + '</div>' : '') +
    (r.StatusLayanan === 'MENUNGGU' && !r._pending ? '<button class="btn btn-sm btn-ghost text-danger mt-2" onclick="batalLayanan(\'' + r.ID + '\')"><i class="bi bi-x-circle"></i> Batalkan antrean</button>' : '') + '</div>';
}
async function kirimLayanan(btn) {
  const f = App.ui.layF;
  if (!f.jenis) return showToast('Pilih jenis layanan', 'Ketuk salah satu jenis layanan medis.', 'warning');
  if (f.mode === 'DAMPINGI' && !f.idAtlet) return showToast('Pilih atlet', 'Pilih atlet yang Anda dampingi.', 'warning');
  const wajahOn = subOk('sub.layananwajah') && (V2().presensiCfg || {}).wajah;
  btnBusy(btn, true, 'Memproses…');
  let cap = {};
  if (wajahOn) {
    cap = await kameraPenuh({ judul: f.mode === 'DAMPINGI' ? 'Pendampingan Atlet' : 'Presensi Layanan', sub: f.jenis, label: 'Ketuk untuk kirim presensi' });
    if (!cap) { btnBusy(btn, false); return; }
    kpTutup();
  }
  const pos = Geo.pos || await getPosition(8000);
  const at = (App.data.atlet || []).find(x => x.ID === f.idAtlet);
  const payload = Object.assign({ mode: f.mode, jenis: f.jenis, idPetugas: f.idPetugas || '', idAtlet: f.mode === 'DAMPINGI' ? f.idAtlet : '', keluhan: ($('#layKeluhan') || {}).value || '', prioritas: f.prioritas,
    lat: pos ? pos.latitude : null, lng: pos ? pos.longitude : null, akurasi: pos ? pos.accuracy : null, deviceId: devId(), idLokal: uid(), clientTime: new Date().toISOString() }, cap);
  delete payload.kualitas;
  const temp = { ID: payload.idLokal, IDLokal: payload.idLokal, Tanggal: todayISO(), JamDaftar: nowTime() + ':00', JenisLayanan: f.jenis, Prioritas: f.prioritas,
    IDAkunPasien: f.mode === 'PASIEN' ? App.user.ID : (at && at.IDAkun) || '', IDAtlet: f.mode === 'PASIEN' ? App.user.IDAtlet || '' : f.idAtlet, NamaPasien: f.mode === 'PASIEN' ? App.user.Nama : at ? at.Nama : '',
    IDPendamping: f.mode === 'DAMPINGI' ? App.user.ID : '', StatusLayanan: 'MENUNGGU', _pending: 'kirim' };
  const ptp = (V2().petugasMedis || []).find(x => x.ID === f.idPetugas);
  if (ptp) Object.assign(temp, { IDPetugasDipilih: ptp.ID, NamaPetugasDipilih: ptp.Nama, PeranPetugasDipilih: ptp.Peran });
  upsertLayToday(temp);
  const done = () => { Object.assign(App.ui.layF, { jenis: '', idAtlet: '', idPetugas: '', keluhan: '', prioritas: 'BIASA', q: '' }); renderSection('layanan'); };
  apiT('submitLayanan', payload).then(r => {
    const l = App.data.v2.layananHariIni, i = l.indexOf(temp); if (i > -1) l.splice(i, 1);
    upsertLayToday(r.data);
    showToast('Tercatat', r.message, r.data.Verifikasi === 'PERLU_TINJAU' ? 'warning' : 'success');
    done();
  }).catch(e => {
    if (isNetErr(e) && subOk('sub.offline')) {
      enqueue('submitLayanan', payload);
      temp._pending = 'antre';
      showToast('Tersimpan di perangkat', 'Sinyal lemah. Presensi layanan dikirim otomatis saat koneksi kembali.', 'info');
      done();
    } else {
      const l = App.data.v2.layananHariIni, i = l.indexOf(temp); if (i > -1) l.splice(i, 1);
      showToast('Presensi layanan gagal', e.message, 'danger'); btnBusy(btn, false);
    }
  });
}
function batalLayanan(id) {
  confirmModal('Batalkan antrean', 'Antrean layanan medis ini akan dibatalkan. Anda dapat mendaftar ulang kapan saja.', 'Batalkan', () =>
    apiT('ubahStatusLayanan', ymNow(), id, 'BATAL', {}).then(r => { upsertLayToday(r.data); showToast('Dibatalkan', r.message, 'info'); rerender(); })
      .catch(e => showToast('Gagal', e.message, 'danger')));
}
function muatRiwayatLay() {
  const ym = ymNow(), box = $('#layRiwayatBody');
  const draw = rows => { const b = $('#layRiwayatBody'); if (!b) return;
    const l = rows.slice().sort((x, y) => (y.Tanggal + y.JamDaftar).localeCompare(x.Tanggal + x.JamDaftar));
    b.innerHTML = l.length ? '<div class="d-flex flex-column">' + l.map(r => '<div class="list-card px-0"><span class="dot-k" style="background:' + layWarna(r.JenisLayanan) + '"></span><div class="grow min-w-0"><b class="d-block text-truncate">' +
      esc(r.JenisLayanan) + (r.IDAkunPasien !== App.user.ID && r.NamaPasien ? ' · ' + esc(r.NamaPasien) : '') + '</b><small class="text-muted">' + fmtDate(r.Tanggal) + ' ' + jam5(r.JamDaftar) +
      (r.NamaPetugas ? ' · ditangani ' + esc(r.NamaPetugas) + ' (' + esc((App.data.roles || {})[r.PeranPetugas] || r.PeranPetugas || '') + ')' : r.NamaPetugasDipilih ? ' · pilihan ' + esc(r.NamaPetugasDipilih) : '') + '</small></div>' + presPill(r.StatusLayanan) + '</div>').join('') + '</div>' : '<p class="small text-muted mb-0">Belum ada layanan medis bulan ini.</p>'; };
  if (App.c2.layBulan[ym]) draw(App.c2.layBulan[ym]);
  apiT('getLayananBulan', ym).then(r => { App.c2.layBulan[ym] = r.data.rows; draw(r.data.rows); }).catch(e => { if (box) box.innerHTML = '<p class="small text-danger mb-0">' + esc(e.message) + '</p>'; });
}

// ════════════════════════════════════════════════════════════
// V2-28. ANTREAN & PEMANTAUAN LAYANAN MEDIS
// (tenaga medis melayani · koordinator/monitoring/dinas/pelatih memantau)
// ════════════════════════════════════════════════════════════

function loadLayHari(tgl) {
  return apiT('getLayananHari', tgl).then(r => { App.c2.layanan = r.data; App.c2.layAt = Date.now(); if (r.data.tanggal === todayISO()) App.data.v2.layananHariIni = r.data.rows; return r.data; });
}
function renderAntrean(el) {
  const a = a2(), tgl = App.ui.antTgl || todayISO(), d = App.c2.layanan;
  const peranSaya = role();
  const defJenis = a.layani && !is('SUPERADMIN') ? Object.keys(PETUGAS_LAY).filter(j => PETUGAS_LAY[j] === peranSaya) : [];
  const f = App.ui.antF || (App.ui.antF = { jenis: defJenis.length === 1 ? defJenis[0] : '', status: 'AKTIF', q: '' });
  const judul = a.layani ? 'Antrean Layanan Medis' : 'Pemantauan Layanan Medis';
  const head = pageHead('Layanan Medis', judul, a.layani ? 'Panggil, layani, dan selesaikan kunjungan atlet. Antrean SEGERA tampil paling atas.' :
      'Kehadiran atlet pada layanan medis, pendampingan, dan waktu tunggu — ' + (a.layR === 'cabor' ? 'cabor ' + esc(App.user.Cabor) : 'seluruh cabor') + '.',
    (tgl === todayISO() ? '<span class="live-dot">Live</span>' : '') + '<input type="date" class="form-control" style="width:auto" value="' + tgl + '" max="' + todayISO() + '" onchange="App.ui.antTgl=this.value;App.c2.layanan=null;renderSection(\'antrean\')">' +
    '<button class="btn btn-outline-x" onclick="eksporLayanan(\'' + tgl.substring(0, 7) + '\', this)"><i class="bi bi-file-earmark-spreadsheet"></i> Ekspor bulan</button>' +
    '<button class="btn btn-navy" onclick="App.c2.layanan=null;renderSection(\'antrean\')"><i class="bi bi-arrow-repeat"></i> Muat ulang</button>');
  if (!d || d.tanggal !== tgl) {
    el.innerHTML = head + skeleton(3);
    loadLayHari(tgl).then(() => { if (App.section === 'antrean') renderSection('antrean'); }).catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const rows = d.rows, n = s => rows.filter(r => r.StatusLayanan === s).length;
  const tinjau = rows.filter(r => r.Verifikasi === 'PERLU_TINJAU');
  const selesai = rows.filter(r => r.StatusLayanan === 'SELESAI' && r.JamDilayani);
  const tunggu = selesai.length ? Math.round(selesai.reduce((s, r) => s + Math.max(0, menitDari(r.JamDilayani) - menitDari(r.JamDaftar || r.JamPendamping)), 0) / selesai.length) : null;
  const list = rows.filter(r => (!f.jenis || r.JenisLayanan === f.jenis) && (f.status === 'SEMUA' || (f.status === 'AKTIF' ? ['MENUNGGU', 'DILAYANI'].indexOf(r.StatusLayanan) > -1 :
      f.status === 'TINJAU' ? r.Verifikasi === 'PERLU_TINJAU' : r.StatusLayanan === f.status)) &&
    (!f.q || (r.NamaPasien + ' ' + r.Cabor + ' ' + (r.NamaPendamping || '')).toLowerCase().indexOf(f.q.toLowerCase()) > -1))
    .sort((x, y) => { const o = s => ({ DILAYANI: 0, MENUNGGU: 1, SELESAI: 2, TIDAK_HADIR: 3, BATAL: 4 }[s] || 5);
      return o(x.StatusLayanan) - o(y.StatusLayanan) || (x.Prioritas === 'SEGERA' ? 0 : 1) - (y.Prioritas === 'SEGERA' ? 0 : 1) || String(x.JamDaftar).localeCompare(String(y.JamDaftar)); });
  const perJenis = {}; rows.filter(r => r.StatusLayanan !== 'BATAL').forEach(r => perJenis[r.JenisLayanan] = (perJenis[r.JenisLayanan] || 0) + 1);
  el.innerHTML = head + (tgl < todayISO() ? archiveBanner(tgl.substring(0, 7)) : '') +
    '<div class="row g-3 mb-3">' + kpi('#D97706', 'bi-hourglass-split', 'Menunggu', n('MENUNGGU'), 'atlet', rows.filter(r => r.Prioritas === 'SEGERA' && r.StatusLayanan === 'MENUNGGU').length + ' prioritas segera') +
    kpi('#1D4ED8', 'bi-person-workspace', 'Sedang dilayani', n('DILAYANI'), '', '') + kpi('#15803D', 'bi-check2-all', 'Selesai', n('SELESAI'), 'kunjungan', tunggu !== null ? 'Rata-rata tunggu ' + durasiMnt(tunggu) : '') +
    kpi('#13315C', 'bi-people', 'Didampingi', rows.filter(r => r.IDPendamping).length, '', 'oleh pelatih / S&C / monitoring') + '</div>' +
    '<div class="card-x"><div class="card-head flex-wrap gap-2"><div class="chips-f">' + [['AKTIF', 'Aktif', n('MENUNGGU') + n('DILAYANI')], ['SELESAI', 'Selesai', n('SELESAI')],
      ['TIDAK_HADIR', 'Tidak hadir', n('TIDAK_HADIR')], ['TINJAU', 'Perlu tinjau', tinjau.length], ['SEMUA', 'Semua', rows.length]]
      .map(x => '<button class="' + (f.status === x[0] ? 'active' : '') + '" onclick="App.ui.antF.status=\'' + x[0] + '\';renderSection(\'antrean\')">' + x[1] + '<span class="n">' + x[2] + '</span></button>').join('') + '</div>' +
    '<input class="form-control ms-auto" style="max-width:240px" placeholder="Cari atlet / cabor…" value="' + esc(f.q) + '" oninput="App.ui.antF.q=this.value;clearTimeout(App._antq);App._antq=setTimeout(()=>renderSection(\'antrean\'),250)"></div>' +
    '<div class="px-3 pb-2 chips-f"><button class="' + (!f.jenis ? 'active' : '') + '" onclick="App.ui.antF.jenis=\'\';renderSection(\'antrean\')">Semua layanan</button>' +
    JENIS_LAY.filter(j => perJenis[j[0]] || j[0] === f.jenis).map(j => '<button class="' + (f.jenis === j[0] ? 'active' : '') + '" onclick="App.ui.antF.jenis=\'' + esc(j[0]) + '\';renderSection(\'antrean\')"><span class="dot-k" style="background:' + j[2] + '"></span>' +
      esc(j[0]) + '<span class="n">' + (perJenis[j[0]] || 0) + '</span></button>').join('') + '</div>' +
    '<div class="card-pad pt-1 d-flex flex-column gap-2">' + (list.length ? list.map(antKartuHTML).join('') : emptyState('bi-hospital', 'Tidak ada data', f.status === 'AKTIF' ? 'Belum ada atlet di antrean.' : 'Tidak ada layanan yang sesuai filter.')) + '</div></div>';
  clearInterval(App._pollMon);
  if (tgl === todayISO()) App._pollMon = setInterval(() => { if (App.section === 'antrean' && !document.hidden && !$('.modal.show')) loadLayHari(tgl).then(() => { if (App.section === 'antrean') renderSection('antrean'); }).catch(() => {}); }, 30000);
}
function durasiMnt(m) { return m >= 60 ? Math.floor(m / 60) + ' j ' + (m % 60) + ' mnt' : m + ' mnt'; }
function menitDari(j) { const p = String(j || '0:0').split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
function antKartuHTML(r) {
  const a = a2(), bisa = a.layani && r.Tanggal === todayISO() && (r.JenisLayanan !== 'Konsultasi Psikologi' || is('PSIKOLOG', 'SUPERADMIN'));
  const tunggu = r.StatusLayanan === 'MENUNGGU' && r.Tanggal === todayISO() ? Math.max(0, menitDari(nowTime()) - menitDari(r.JamDaftar || r.JamPendamping)) : null;
  return '<div class="ant-card ' + (r.Prioritas === 'SEGERA' && ['MENUNGGU', 'DILAYANI'].indexOf(r.StatusLayanan) > -1 ? 'segera' : '') + '" style="--c:' + layWarna(r.JenisLayanan) + '">' +
    '<div class="d-flex align-items-start gap-3 flex-wrap"><div class="ant-no">' + (r.StatusLayanan === 'MENUNGGU' && r._posisi ? '<small>No.</small><b>' + r._posisi + '</b>' : '<i class="bi ' + layIkon(r.JenisLayanan) + '"></i>') + '</div>' +
    '<div class="grow min-w-0"><div class="d-flex align-items-center gap-2 flex-wrap"><b>' + esc(r.NamaPasien) + '</b>' + (r.PeranPasien && r.PeranPasien !== 'ATLET' ? '<span class="pill p-mute">' + esc((App.data.roles || {})[r.PeranPasien] || r.PeranPasien) + '</span>' : '') +
    (r.Prioritas === 'SEGERA' ? '<span class="pill p-bad"><i class="bi bi-exclamation-triangle"></i>Segera</span>' : '') + (r.Verifikasi === 'PERLU_TINJAU' ? pill('p-warn', 'bi-flag', 'Perlu tinjau') : '') +
    (r.Offline === 'YA' ? pill('p-info', 'bi-wifi-off', 'Offline') : '') + '</div>' +
    '<div class="small text-muted">' + esc(r.Cabor || '-') + ' · <span style="color:' + layWarna(r.JenisLayanan) + ';font-weight:700">' + esc(r.JenisLayanan) + '</span> · daftar ' + jam5(r.JamDaftar || r.JamPendamping) +
    (r.NamaVenue ? ' · ' + esc(r.NamaVenue) : '') + (tunggu !== null ? ' · menunggu <b>' + durasiMnt(tunggu) + '</b>' : '') + '</div>' +
    (r.Keluhan ? '<div class="small mt-1"><i class="bi bi-chat-left-text"></i> ' + esc(r.Keluhan) + '</div>' : r._ringkas ? '<div class="small text-muted mt-1"><i class="bi bi-lock"></i> Keluhan hanya untuk tenaga medis</div>' : '') +
    (r.NamaPendamping ? '<div class="small mt-1"><i class="bi bi-people"></i> Didampingi <b>' + esc(r.NamaPendamping) + '</b> (' + esc((App.data.roles || {})[r.PeranPendamping] || r.PeranPendamping) + ', ' + jam5(r.JamPendamping) + ')' +
      (r.Didaftarkan === 'PENDAMPING' && !r.SkorWajah ? ' · <span class="text-warning">atlet belum swafoto</span>' : '') + '</div>' : '') +
    (r.NamaPetugasDipilih && !r.NamaPetugas ? '<div class="small mt-1"><i class="bi bi-person-check"></i> Pilihan pasien: <b>' + esc(r.NamaPetugasDipilih) + '</b>' + (r.IDPetugasDipilih === App.user.ID ? ' <span class="pill p-info">Untuk Anda</span>' : '') + '</div>' : '') +
    (r.NamaPetugas ? '<div class="small mt-1"><i class="bi bi-person-badge"></i> Ditangani ' + esc(r.NamaPetugas) + ' (' + esc((App.data.roles || {})[r.PeranPetugas] || r.PeranPetugas || '') + ')' + (r.JamDilayani ? ' · dilayani ' + jam5(r.JamDilayani) : '') + (r.JamSelesai ? ' · selesai ' + jam5(r.JamSelesai) : '') + '</div>' : '') +
    (r.TindakLanjut ? '<div class="small mt-1"><b>Tindak lanjut:</b> ' + esc(r.TindakLanjut) + '</div>' : '') + '</div>' +
    '<div class="d-flex flex-column align-items-end gap-2">' + presPill(r.StatusLayanan) +
    '<div class="d-flex gap-1 flex-wrap justify-content-end">' +
    (bisa && r.StatusLayanan === 'MENUNGGU' ? '<button class="btn btn-sm btn-navy" onclick="antAksi(\'' + r.ID + '\',\'LAYANI\',this)"><i class="bi bi-megaphone"></i> Panggil</button>' +
      '<button class="btn btn-sm btn-ghost" title="Tidak hadir" onclick="antTidakHadir(\'' + r.ID + '\')"><i class="bi bi-person-x"></i></button>' : '') +
    (bisa && r.StatusLayanan === 'DILAYANI' ? '<button class="btn btn-sm btn-success-x" onclick="antSelesai(\'' + r.ID + '\')"><i class="bi bi-check2-circle"></i> Selesai</button>' : '') +
    (a.layVal && r.Verifikasi === 'PERLU_TINJAU' ? '<button class="btn btn-sm btn-outline-x" onclick="antValidasi(\'' + r.ID + '\')"><i class="bi bi-shield-check"></i> Tinjau</button>' : '') +
    (r.IDFoto || r.IDFotoPendamping ? '<button class="btn btn-sm btn-ghost" title="Foto bukti" onclick="antFoto(\'' + r.ID + '\')"><i class="bi bi-image"></i></button>' : '') + '</div></div></div></div>';
}
function antRow(id) { return ((App.c2.layanan || {}).rows || []).find(x => x.ID === id); }
function antGanti(rec) {
  const d = App.c2.layanan; if (d) { const i = d.rows.findIndex(x => x.ID === rec.ID); if (i > -1) d.rows[i] = Object.assign({}, rec, { _posisi: d.rows[i]._posisi }); }
  upsertLayToday(rec);
}
function antAksi(id, aksi, btn, data) {
  const r = antRow(id);
  btnBusy(btn, true, '…');
  // Optimistic: status berubah seketika
  const lama = Object.assign({}, r);
  if (aksi === 'LAYANI') Object.assign(r, { StatusLayanan: 'DILAYANI', NamaPetugas: App.user.Nama, JamDilayani: nowTime() + ':00' });
  apiT('ubahStatusLayanan', r.Tanggal.substring(0, 7), id, aksi, data || {}).then(res => {
    antGanti(res.data);
    if (App.data.v2.antrean && aksi === 'LAYANI') App.data.v2.antrean.layanan = Math.max(0, (App.data.v2.antrean.layanan || 1) - 1);
    showToast(aksi === 'LAYANI' ? 'Pasien dipanggil' : 'Tersimpan', res.message, 'success'); renderNavigation(); renderSection('antrean');
  }).catch(e => { Object.assign(r, lama); showToast('Gagal', e.message, 'danger'); renderSection('antrean'); });
}
function antSelesai(id) {
  const r = antRow(id);
  const soap = (App.data.soap || []).filter(s => s.IDAtlet === r.IDAtlet && s.Tanggal === r.Tanggal);
  const ter = (App.data.terapi || []).filter(s => s.IDAtlet === r.IDAtlet && s.Tanggal === r.Tanggal);
  const opts = soap.map(s => ['SOAP:' + s.ID, 'Pemeriksaan SOAP · ' + (s.JenisPemeriksaan || fmtDate(s.Tanggal))]).concat(ter.map(s => ['TERAPI:' + s.ID, 'Sesi ' + (s.JenisLayanan || s.Jenis || 'terapi') + ' · ' + fmtDate(s.Tanggal)]));
  openModal('Selesaikan layanan — ' + r.NamaPasien, '<p class="small text-muted mb-2">' + esc(r.JenisLayanan) + ' · daftar ' + jam5(r.JamDaftar) + (r.Keluhan ? ' · ' + esc(r.Keluhan) : '') + '</p>' +
    '<label class="form-label">Tindak lanjut singkat</label><textarea class="form-control mb-3" id="antTL" rows="3" maxlength="500" placeholder="Mis. kompres dingin 15 menit, kontrol ulang 3 hari"></textarea>' +
    '<label class="form-label">Tautkan ke rekam medis hari ini (opsional)</label><select class="form-select" id="antTaut"><option value="">— tidak ditautkan —</option>' +
    opts.map(o => '<option value="' + o[0] + '">' + esc(o[1]) + '</option>').join('') + '</select>' +
    (!opts.length && (a2().layani) ? '<div class="form-text">Belum ada SOAP/terapi hari ini untuk atlet ini. Catat dulu di menu klinis bila diperlukan, lalu tautkan.</div>' : '') +
    '<div class="notice notice-info small mt-3 mb-0"><i class="bi bi-lock"></i> Rincian klinis tetap dicatat di modul SOAP/Terapi/Psikologi. Tindak lanjut di sini terlihat oleh atlet & pendamping.</div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-success-x" id="antOk"><i class="bi bi-check2-circle"></i> Selesai</button>');
  $('#antOk').onclick = () => { const b = $('#antOk'); const tl = $('#antTL').value.trim(), tt = $('#antTaut').value; closeModal(); antAksi(id, 'SELESAI', b, { tindakLanjut: tl, tautan: tt }); };
}
function antTidakHadir(id) {
  confirmModal('Tandai tidak hadir', 'Atlet dipanggil namun tidak ada di tempat. Antrean ditutup dan tercatat sebagai tidak hadir.', 'Tidak Hadir', () => antAksi(id, 'TIDAK_HADIR', null, { catatan: 'Dipanggil, tidak ada di tempat' }));
}
function antValidasi(id) {
  const r = antRow(id);
  openModal('Tinjau presensi layanan', '<p class="small"><b>' + esc(r.NamaPasien) + '</b> · ' + esc(r.JenisLayanan) + ' · ' + jam5(r.JamDaftar) + '</p><div class="notice notice-amber small"><i class="bi bi-flag"></i> ' + esc(r.Alasan || '-') + '</div>' +
    '<div class="photo-pair mb-3"><div class="photo-frame" id="antF1"><span class="cap">Swafoto</span><small>' + (r.IDFoto ? 'Memuat…' : 'Tanpa foto') + '</small></div>' +
    '<div class="gauge" style="--v:' + (Number(r.SkorWajah || r.SkorPendamping) || 0) + '"><b>' + (r.SkorWajah || r.SkorPendamping ? (r.SkorWajah || r.SkorPendamping) + '%' : '—') + '</b></div>' +
    '<div class="photo-frame" id="antF2"><span class="cap">Pendamping</span><small>' + (r.IDFotoPendamping ? 'Memuat…' : '—') + '</small></div></div>' +
    '<label class="form-label">Catatan</label><textarea class="form-control" id="antCat" rows="2" placeholder="Wajib bila ditolak"></textarea>',
    '<button class="btn btn-outline-x" style="color:#B91C1C" id="antTolak">Tolak</button><button class="btn btn-success-x" id="antValid"><i class="bi bi-check2-circle"></i> Valid</button>', 'lg');
  const ym = r.Tanggal.substring(0, 7);
  if (r.IDFoto) apiT('getFotoBukti', 'LAYANAN', ym, id).then(x => { const b = $('#antF1'); if (b) b.innerHTML = '<img src="' + x.data.url + '" alt=""><span class="cap">Swafoto</span>'; }).catch(() => {});
  if (r.IDFotoPendamping) apiT('getFotoBukti', 'LAYANAN_DAMPING', ym, id).then(x => { const b = $('#antF2'); if (b) b.innerHTML = '<img src="' + x.data.url + '" alt=""><span class="cap">Pendamping</span>'; }).catch(() => {});
  const go = kep => { const c = $('#antCat').value.trim(); if (kep === 'DITOLAK' && c.length < 3) return markInvalid($('#antCat'), 'Alasan wajib diisi.');
    btnBusy($(kep === 'VALID' ? '#antValid' : '#antTolak'), true, '…');
    apiT('validasiLayanan', ym, id, kep, c).then(res => { antGanti(res.data); closeModal(); if (App.data.v2.antrean) App.data.v2.antrean.layananTinjau = Math.max(0, (App.data.v2.antrean.layananTinjau || 1) - 1);
      showToast('Tersimpan', res.message, 'success'); renderNavigation(); renderSection('antrean'); }).catch(e => { showToast('Gagal', e.message, 'danger'); closeModal(); }); };
  $('#antValid').onclick = () => go('VALID'); $('#antTolak').onclick = () => go('DITOLAK');
}
function antFoto(id) {
  const r = antRow(id), ym = r.Tanggal.substring(0, 7), jenis = r.IDFoto ? 'LAYANAN' : 'LAYANAN_DAMPING';
  apiT('getFotoBukti', jenis, ym, id).then(x => showPreview({ title: 'Foto bukti — ' + r.NamaPasien, name: 'foto_layanan.jpg', mime: 'image/jpeg', base64: x.data.url.split(',')[1] }))
    .catch(e => showToast('Foto', e.message, 'warning'));
}
async function eksporLayanan(ym, btn) {
  btnBusy(btn, true, 'Menyiapkan…');
  try {
    const r = await apiT('getLayananBulan', ym), rows = r.data.rows;
    const cols = ['Tanggal', 'Jam Daftar', 'Nama', 'Peran', 'Cabor', 'Jenis Layanan', 'Prioritas', 'Didaftarkan', 'Pendamping', 'Peran Pendamping', 'Status', 'Petugas', 'Jam Dilayani',
      'Jam Selesai', 'Tunggu (menit)', 'Venue', 'Skor Wajah', 'Verifikasi', 'Penanda', 'Keluhan', 'Tindak Lanjut'];
    const per = {};
    rows.forEach(x => { if (x.StatusLayanan === 'BATAL') return; const k = x.Cabor || '-'; const o = per[k] || (per[k] = { n: 0, s: 0, th: 0, d: 0 }); o.n++; if (x.StatusLayanan === 'SELESAI') o.s++; if (x.StatusLayanan === 'TIDAK_HADIR') o.th++; if (x.IDPendamping) o.d++; });
    await exportXlsx('Rekap_Layanan_Medis_' + ym + '.xlsx', [{ name: 'Layanan ' + ym, cols: cols, rows: rows.map(x => [x.Tanggal, x.JamDaftar, x.NamaPasien, (App.data.roles || {})[x.PeranPasien] || x.PeranPasien, x.Cabor,
      x.JenisLayanan, x.Prioritas, x.Didaftarkan, x.NamaPendamping, (App.data.roles || {})[x.PeranPendamping] || x.PeranPendamping, x.StatusLayanan, x.NamaPetugas, x.JamDilayani, x.JamSelesai,
      x.JamDilayani ? Math.max(0, menitDari(x.JamDilayani) - menitDari(x.JamDaftar || x.JamPendamping)) : '', x.NamaVenue, x.SkorWajah || x.SkorPendamping, x.Verifikasi, x.Alasan,
      x._ringkas ? '(terbatas)' : x.Keluhan, x._ringkas ? '(terbatas)' : x.TindakLanjut]) },
      { name: 'Rekap per cabor', cols: ['Cabor', 'Kunjungan', 'Selesai', 'Tidak hadir', 'Didampingi'], rows: Object.keys(per).sort().map(k => [k, per[k].n, per[k].s, per[k].th, per[k].d]) }]);
  } catch (e) { showToast('Ekspor gagal', e.message, 'danger'); }
  btnBusy(btn, false);
}

/** Ringkasan kelaikan untuk Beranda S&C (menyesuaikan beban latihan). */
function kelaikanRingkasHTML() {
  const l = (App.data.atlet || []).filter(x => x.Arsip !== 'YA' && (x.StatusKelaikan === 'Unfit' || x.StatusKelaikan === 'Fit with Restriction'));
  return '<div class="card-x mb-3"><div class="card-head"><i class="bi bi-heart-pulse text-danger"></i><h2 class="card-title-x">Atlet dengan batasan latihan</h2><span class="pill p-orange ms-auto">' + l.length + '</span></div>' +
    '<div class="card-pad pt-0">' + (l.length ? l.slice(0, 8).map(x => '<div class="list-card px-0"><span class="ava">' + esc(initials(x.Nama)) + '</span><div class="grow min-w-0"><b class="d-block text-truncate">' + esc(x.Nama) +
      '</b><small class="text-muted">' + esc(x.Cabor) + (x.CatatanKelaikan ? ' · ' + esc(x.CatatanKelaikan) : '') + '</small></div>' + statusBadge(x.StatusKelaikan) + '</div>').join('') :
      '<p class="small text-muted mb-0">Semua atlet fit untuk latihan penuh.</p>') + '</div></div>';
}

// ════════════════════════════════════════════════════════════
// V2-29. TRACER STUDY — BANTU ISI (pelatih, tim monitoring, koordinator)
// ════════════════════════════════════════════════════════════

const SUMBER_INFO = ['Konfirmasi langsung alumni', 'Orang tua / keluarga', 'Pelatih / klub saat ini', 'Federasi / pengprov', 'Media / berita resmi', 'Dokumen resmi', 'Lainnya'];
function bisaBantuTracer() { return modOk('mod.tracer') && (is('SUPERADMIN') ? subOk('sub.tracerimpor') : (!!a2().tracerBantu && subOk('sub.tracerbantu'))); }
function tracerBantuHBlok(d) {
  return '<div class="form-section-title my-2"><i class="bi bi-person-check"></i> H. Sumber informasi <span class="req">*</span></div>' +
    '<div class="row g-3"><div class="col-sm-6"><label class="form-label">Data ini diperoleh dari</label><select class="form-select" name="SumberInfo"><option value="">— pilih —</option>' +
    SUMBER_INFO.map(s => '<option ' + (d.SumberInfo === s ? 'selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label">Catatan pengisi</label><input class="form-control" name="CatatanPengisi" maxlength="300" value="' + esc(d.CatatanPengisi || '') + '" placeholder="Mis. ditelepon 12/11, dikonfirmasi ibu"></div></div>' +
    '<div class="lock-note mt-3"><i class="bi bi-shield-lock"></i><span>Persetujuan penggunaan data hanya dapat diberikan oleh alumni sendiri' +
    (d.Persetujuan === 'YA' ? ' — <b>alumni sudah menyetujui</b>.' : ' — alumni dapat menyetujuinya melalui tautan undangan atau akun alumni.') + ' Nama Anda tercatat sebagai pengisi.</span></div>';
}
function bukaBantuTracer(id) { App.ui.trTarget = { ID: id }; navigateTo('tracerBantu'); }
function renderTracerBantu(el) {
  const tgt = App.ui.trTarget;
  if (!tgt) { el.innerHTML = emptyState('bi-signpost', 'Pilih alumni', 'Buka dari menu Tracer Study → Data Alumni.', '<button class="btn btn-navy" onclick="navigateTo(\'tracerAdmin\')">Ke Tracer Study</button>'); return; }
  const t = tgt.ID ? (V2().tracer || []).find(x => x.ID === tgt.ID) || {} : Object.assign({}, tgt.baru || {}, tgt.atlet ? { Nama: tgt.atlet.Nama, Cabor: tgt.atlet.Cabor, Angkatan: tgt.atlet.TahunMasuk, TahunKeluar: tgt.atlet.TahunKeluar } : {});
  el.innerHTML = '<div class="field-narrow" style="max-width:860px">' + pageHead('Tracer Study', 'Bantu Isi Tracer Alumni', 'Isi berdasarkan informasi terpercaya — setiap perubahan tercatat atas nama Anda.',
      '<button class="btn btn-outline-x" onclick="navigateTo(\'tracerAdmin\')"><i class="bi bi-arrow-left"></i> Data alumni</button>') +
    '<div class="field-hero mb-3"><div class="hi">Alumni</div><h2>' + esc(t.Nama || '-') + '</h2><div class="chips-x"><span><i class="bi bi-trophy"></i> ' + esc(t.Cabor || '-') + '</span>' +
    (t.Angkatan ? '<span>Angkatan ' + esc(t.Angkatan) + '</span>' : '') + (t.TahunKeluar ? '<span>Keluar ' + esc(t.TahunKeluar) + '</span>' : '') +
    (t.Sumber ? '<span><i class="bi bi-tag"></i> ' + esc(t.Sumber) + '</span>' : '') + (t.DibantuOleh ? '<span><i class="bi bi-person-check"></i> terakhir dibantu ' + esc(t.DibantuOleh) + '</span>' : '') + '</div></div>' +
    '<form id="trbF" novalidate>' + [1, 2, 3, 4].map(s => '<details class="acc-x" ' + (s === 1 || s === 4 ? 'open' : '') + '><summary><span class="no">' + 'ABCD'[s - 1] + '</span><span class="grow">' +
      ['Status pembinaan', 'Karier olahraga & prestasi', 'Pendidikan & pekerjaan', 'Umpan balik, kontak & sumber informasi'][s - 1] + '</span></summary><div class="acc-body">' + tracerFormStep(s, t, true) + '</div></details>').join('') +
    '<div class="sticky-bar"><button type="button" class="btn btn-red" onclick="simpanTracerBantu(this)"><i class="bi bi-save"></i> Simpan Data Alumni</button></div></form></div>';
  bindTracerForm($('#trbF'));
}
function simpanTracerBantu(btn) {
  const f = $('#trbF'), d = collectTracer(f), tgt = App.ui.trTarget;
  const sumber = d.SumberInfo, cat = d.CatatanPengisi;
  delete d.SumberInfo; delete d.CatatanPengisi; delete d.Persetujuan;
  if (!d.StatusPembinaan) return showToast('Lengkapi data', 'Pilih status pembinaan alumni.', 'warning');
  if (!sumber) return markInvalid(f.SumberInfo, 'Pilih sumber informasi.');
  btnBusy(btn, true, 'Menyimpan…');
  apiT('bantuIsiTracer', Object.assign({ data: d, SumberInfo: sumber, CatatanPengisi: cat }, tgt.ID ? { ID: tgt.ID } : tgt.atlet ? { IDAtlet: tgt.atlet.ID } : { baru: tgt.baru }))
    .then(r => { App.data.v2.tracer = r.data.daftar; App.ui.trTarget = { ID: r.data.tracer.ID }; showToast('Tersimpan', r.message, 'success'); App.ui.trTab = 'data'; navigateTo('tracerAdmin', { force: true }); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function tambahAlumniModal(btn) {
  btnBusy(btn, true, 'Memuat…');
  apiT('daftarAlumniBantu').then(r => {
    btnBusy(btn, false);
    App.ui._alumni = r.data;
    const cab = is('PELATIH') ? [App.user.Cabor] : (App.data.cabor || []);
    openModal('Tambah alumni ke tracer study', (r.data.length ? '<div class="label-sm mb-2">Alumni dari data atlet (sudah diarsipkan)</div><div class="lay-atlet mb-3" style="max-height:220px">' +
      r.data.map((a, i) => '<button type="button" onclick="App.ui.trTarget={atlet:App.ui._alumni[' + i + ']};closeModal();navigateTo(\'tracerBantu\')"><span class="ava">' + esc(initials(a.Nama)) + '</span>' +
        '<span class="grow text-start"><b class="d-block">' + esc(a.Nama) + '</b><small>' + esc(a.Cabor) + (a.TahunKeluar ? ' · keluar ' + esc(a.TahunKeluar) : '') + '</small></span><i class="bi bi-chevron-right"></i></button>').join('') + '</div>' +
      '<div class="label-sm mb-2">Atau isi manual</div>' : '') +
      '<form id="taF" class="row g-2" novalidate><div class="col-12"><label class="form-label">Nama lengkap <span class="req">*</span></label><input class="form-control" name="Nama" maxlength="120"></div>' +
      '<div class="col-sm-6"><label class="form-label">Cabor <span class="req">*</span></label><select class="form-select" name="Cabor">' + (cab.length > 1 ? '<option value="">— pilih —</option>' : '') + cab.map(c => '<option>' + esc(c) + '</option>').join('') + '</select></div>' +
      '<div class="col-sm-6"><label class="form-label">NIK (opsional)</label><input class="form-control" name="NIK" inputmode="numeric" maxlength="16"></div>' +
      '<div class="col-4"><label class="form-label">Angkatan</label><input class="form-control" name="Angkatan" inputmode="numeric" maxlength="4"></div>' +
      '<div class="col-4"><label class="form-label">Tahun keluar</label><input class="form-control" name="TahunKeluar" inputmode="numeric" maxlength="4"></div>' +
      '<div class="col-4"><label class="form-label">Email</label><input class="form-control" name="Email" type="email"></div></form>',
      '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="taOk">Lanjut isi formulir <i class="bi bi-arrow-right"></i></button>', 'lg');
    $('#taOk').onclick = () => { const f = $('#taF'), b = Object.fromEntries(new FormData(f).entries());
      if ((b.Nama || '').trim().length < 3) return markInvalid(f.Nama, 'Nama minimal 3 karakter.');
      if (!b.Cabor) return markInvalid(f.Cabor, 'Pilih cabor.');
      if (b.NIK && !/^\d{16}$/.test(b.NIK)) return markInvalid(f.NIK, 'NIK 16 digit.');
      App.ui.trTarget = { baru: b }; closeModal(); navigateTo('tracerBantu'); };
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}

Object.assign(RENDERERS, { layanan: renderLayanan, antrean: renderAntrean, tracerBantu: renderTracerBantu });

// ── v2.3: pilih petugas yang menangani (termasuk psikolog) + penanda piket hari ini ──
function peranPilihanLay(jenis) {
  if (jenis === 'Massage & Recovery') return ['MASSEUR', 'FISIOTERAPIS'];
  if (jenis === 'Tes Kesehatan & Kebugaran') return ['DOKTER', 'FISIOTERAPIS'];
  return [PETUGAS_LAY[jenis] || 'DOKTER'];
}
function piketHariIni(idPetugas) {
  const t = todayISO();
  return (App.data.jadwalFisio || []).filter(j => j.Tanggal === t && j.IDTerapis === idPetugas).sort((a, b) => String(a.JamMulai).localeCompare(String(b.JamMulai)));
}
function layPetugasHTML() {
  const f = App.ui.layF || {};
  if (!f.jenis || !subOk('sub.pilihpetugas') || !(V2().petugasMedis || []).length) return '';
  const peran = peranPilihanLay(f.jenis);
  const list = (V2().petugasMedis || []).filter(p => peran.indexOf(p.Peran) > -1)
    .map(p => Object.assign({}, p, { _piket: piketHariIni(p.ID) }))
    .sort((a, b) => (b._piket.length ? 1 : 0) - (a._piket.length ? 1 : 0) || a.Nama.localeCompare(b.Nama));
  if (!list.length) return '';
  const opsi = (id, nama, sub, ic, piket) => '<button type="button" class="' + ((f.idPetugas || '') === id ? 'active' : '') + '" onclick="laySet(\'idPetugas\',\'' + id + '\')">' +
    '<span class="ava">' + (ic ? '<i class="bi ' + ic + '"></i>' : esc(initials(nama))) + '</span><span class="grow text-start min-w-0"><b class="text-truncate d-block">' + esc(nama) + '</b><small>' + sub + '</small></span>' +
    (piket ? '<span class="pill p-ok">Piket</span>' : '') + ((f.idPetugas || '') === id ? '<i class="bi bi-check-circle-fill"></i>' : '') + '</button>';
  return '<div class="form-section-title mt-3 mb-2"><i class="bi bi-person-check text-danger"></i> Ditangani oleh <small class="text-muted fw-normal">(opsional)</small></div>' +
    '<div class="lay-atlet" id="layPetugasList">' + opsi('', 'Siapa saja yang bertugas', 'Petugas piket akan memanggil Anda', 'bi-people', false) +
    list.map(p => opsi(p.ID, p.Nama, esc((App.data.roles || {})[p.Peran] || p.Peran) + (p._piket.length ? ' · piket ' + esc(p._piket[0].JamMulai) + '–' + esc(p._piket[0].JamSelesai) : ''), '', p._piket.length > 0)).join('') + '</div>' +
    '<div class="form-text"><i class="bi bi-info-circle"></i> Bila petugas pilihan berhalangan, petugas lain yang bertugas tetap dapat melayani Anda.</div>';
}


// ████████████████████████████████████████████████████████████
// ██  SI PPLM v2.2 — FRONTEND MODUL TAMBAHAN            ██
// ██  Rekap presensi rentang · Tes kesehatan · Akses per akun   ██
// ████████████████████████████████████████████████████████████

// ════════════════════════════════════════════════════════════
// V2-30. REKAP PRESENSI HARIAN (per bulan / rentang lintas bulan)
// ════════════════════════════════════════════════════════════

const PERAN_PRES = ['ATLET', 'PELATIH', 'SC', 'MONITORING', 'DOKTER', 'FISIOTERAPIS', 'PSIKOLOG', 'MASSEUR', 'PENDUKUNG', 'KOORDINATOR', 'PENGAWAS', 'KEUANGAN', 'SUPERADMIN'];
function akhirBulan(ym) { const p = ym.split('-').map(Number); return ym + '-' + pad(new Date(p[0], p[1], 0).getDate()); }
function rpFilter() {
  const f = App.ui.rpF || (App.ui.rpF = { mode: 'BULAN', ym: ymNow(), dari: ymNow() + '-01', sampai: todayISO(), peran: [], cabor: '', q: '' });
  return f;
}
function rpPeriode(f) {
  if (f.mode === 'BULAN') { const s = akhirBulan(f.ym); return { dari: f.ym + '-01', sampai: s > todayISO() ? todayISO() : s }; }
  return { dari: f.dari, sampai: f.sampai };
}
function rpCepat(k) {
  const f = rpFilter(), t = todayISO(), d = new Date(), y = d.getFullYear(), m = d.getMonth();
  const iso = x => x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  f.mode = 'RENTANG';
  if (k === 'minggu') { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); f.dari = iso(s); f.sampai = t; }
  if (k === 'bulan') { f.dari = t.substring(0, 8) + '01'; f.sampai = t; }
  if (k === 'lalu') { const a = new Date(y, m - 1, 1), b = new Date(y, m, 0); f.dari = iso(a); f.sampai = iso(b); }
  if (k === '3bulan') { f.dari = iso(new Date(y, m - 2, 1)); f.sampai = t; }
  if (k === 'semester') { f.dari = iso(new Date(y, m < 6 ? 0 : 6, 1)); f.sampai = t; }
  if (k === 'tahun') { f.dari = y + '-01-01'; f.sampai = t; }
  App.c2.rekap = null; renderSection('rekapPres');
}
function rpOpsi(detail) { const f = rpFilter(), p = rpPeriode(f); return { dari: p.dari, sampai: p.sampai, peran: f.peran, cabor: is('PELATIH') ? '' : f.cabor, detail: !!detail }; }
function renderRekapPres(el) {
  const f = rpFilter(), p = rpPeriode(f), d = App.c2.rekap;
  const peranOpsi = PERAN_PRES.filter(r => (App.data.roles || {})[r]);
  el.innerHTML = pageHead('Laporan', 'Rekap Presensi Harian', 'Kehadiran program latihan & kegiatan seluruh peran — unduh Excel atau PDF per bulan maupun rentang tanggal lintas bulan.') +
    '<div class="card-x card-pad mb-3"><div class="row g-3 align-items-end">' +
    '<div class="col-lg-3"><label class="form-label">Periode</label><div class="seg2"><button class="' + (f.mode === 'BULAN' ? 'active' : '') + '" onclick="App.ui.rpF.mode=\'BULAN\';App.c2.rekap=null;renderSection(\'rekapPres\')">Per bulan</button>' +
    '<button class="' + (f.mode === 'RENTANG' ? 'active' : '') + '" onclick="App.ui.rpF.mode=\'RENTANG\';App.c2.rekap=null;renderSection(\'rekapPres\')">Rentang tanggal</button></div></div>' +
    (f.mode === 'BULAN' ? '<div class="col-sm-6 col-lg-3"><label class="form-label">Bulan</label><select class="form-select" onchange="App.ui.rpF.ym=this.value;App.c2.rekap=null">' + ymOptions(f.ym, 24) + '</select></div>' :
      '<div class="col-6 col-lg-2"><label class="form-label">Dari</label><input type="date" class="form-control" value="' + f.dari + '" max="' + todayISO() + '" onchange="App.ui.rpF.dari=this.value;App.c2.rekap=null"></div>' +
      '<div class="col-6 col-lg-2"><label class="form-label">Sampai</label><input type="date" class="form-control" value="' + f.sampai + '" max="' + todayISO() + '" onchange="App.ui.rpF.sampai=this.value;App.c2.rekap=null"></div>') +
    (is('PELATIH') ? '<div class="col-sm-6 col-lg-3"><label class="form-label">Cabor</label><input class="form-control" value="' + esc(App.user.Cabor) + '" disabled></div>' :
      '<div class="col-sm-6 col-lg-3"><label class="form-label">Cabor</label><select class="form-select" onchange="App.ui.rpF.cabor=this.value;App.c2.rekap=null"><option value="">Semua cabor</option>' +
      (App.data.cabor || []).map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>') +
    '<div class="col-12"><div class="chips-f">' + [['minggu', 'Minggu ini'], ['bulan', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['3bulan', '3 bulan terakhir'], ['semester', 'Semester ini'], ['tahun', 'Tahun berjalan']]
      .map(x => '<button onclick="rpCepat(\'' + x[0] + '\')"><i class="bi bi-lightning-charge"></i> ' + x[1] + '</button>').join('') + '</div></div>' +
    '<div class="col-12"><label class="form-label">Peran <small class="text-muted fw-normal">(kosong = semua peran)</small></label><div class="chips-f" id="rpPeran">' +
    peranOpsi.map(r => '<button class="' + (f.peran.indexOf(r) > -1 ? 'active' : '') + '" onclick="rpTogglePeran(\'' + r + '\')">' + esc(App.data.roles[r]) + '</button>').join('') + '</div></div>' +
    '<div class="col-12 d-flex flex-wrap gap-2"><button class="btn btn-navy" onclick="rpTampil(this)"><i class="bi bi-search"></i> Tampilkan</button>' +
    '<button class="btn btn-success-x" onclick="rpExcel(this)"><i class="bi bi-file-earmark-excel"></i> Unduh Excel</button>' +
    '<button class="btn btn-red" onclick="rpPdf(this)"><i class="bi bi-file-earmark-pdf"></i> Unduh PDF</button>' +
    '<button class="btn btn-outline-x" onclick="rpOrangPdf(null,this)" title="Satu halaman PDF per nama, sesuai filter"><i class="bi bi-person-lines-fill"></i> PDF per nama</button>' +
    '<button class="btn btn-outline-x" onclick="rpOrangExcel(null,this)" title="Satu lembar Excel per nama, sesuai filter"><i class="bi bi-person-lines-fill"></i> Excel per nama</button>' +
    '<span class="small text-muted align-self-center ms-lg-auto"><i class="bi bi-calendar-range"></i> ' + fmtDate(p.dari, true) + ' – ' + fmtDate(p.sampai, true) + ' · maks. 12 bulan</span></div></div></div>' +
    '<div id="rpHasil">' + (d ? rpHasilHTML(d) : emptyState('bi-file-earmark-bar-graph', 'Pilih periode', 'Tekan Tampilkan untuk pratinjau dan unduh rekap per nama (ikon PDF/Excel di setiap baris), atau langsung unduh Excel/PDF.')) + '</div>';
  if (d) rpGrafik(d);
}
function rpTogglePeran(r) { const f = rpFilter(), i = f.peran.indexOf(r); if (i > -1) f.peran.splice(i, 1); else f.peran.push(r); App.c2.rekap = null; renderSection('rekapPres'); }
function rpTampil(btn) {
  btnBusy(btn, true, 'Menghitung…');
  apiT('getRekapPresensi', rpOpsi(false)).then(r => { App.c2.rekap = r.data; renderSection('rekapPres'); }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function rpHasilHTML(d) {
  const f = rpFilter(), q = (f.q || '').toLowerCase();
  const list = d.orang.filter(o => !q || (o.Nama + ' ' + o.Cabor + ' ' + o.PeranLabel).toLowerCase().indexOf(q) > -1);
  const warna = v => v >= 90 ? '#15803D' : v >= 75 ? '#D97706' : '#B91C1C';
  return '<div class="row g-3 mb-3">' + kpi('#13315C', 'bi-people', 'Orang', d.total.orang, '', d.perPeran.length + ' peran') +
    kpi('#0E9F9A', 'bi-calendar-check', 'Hari latihan efektif', d.hariEfektif, 'hari', d.hariKalender + ' hari kalender (tanpa Minggu)') +
    kpi('#15803D', 'bi-graph-up', 'Rata-rata kehadiran', d.total.rataPersen, '%', d.total.sesi + ' sesi presensi') +
    kpi('#D97706', 'bi-alarm', 'Terlambat', d.total.terlambat, 'sesi', d.total.perluTinjau + ' perlu tinjau') + '</div>' +
    '<div class="grid-2 mb-3"><div class="card-x"><div class="card-head"><b>Ringkasan per peran</b></div><div class="table-wrap"><table class="table-x"><thead><tr><th>Peran</th><th>Orang</th><th>Hadir</th><th>Izin</th><th>Sakit</th><th>Tanpa ket.</th><th>Rata-rata</th></tr></thead><tbody>' +
    d.perPeran.map(g => '<tr><td><b>' + esc(g.PeranLabel) + '</b></td><td class="mono">' + g.Orang + '</td><td class="mono">' + g.HariHadir + '</td><td class="mono">' + g.Izin + '</td><td class="mono">' + g.Sakit +
      '</td><td class="mono">' + g.TanpaKeterangan + '</td><td><b class="mono" style="color:' + warna(g.RataPersen) + '">' + g.RataPersen + '%</b></td></tr>').join('') + '</tbody></table></div></div>' +
    '<div class="card-x"><div class="card-head"><b>Kehadiran per hari</b></div><div class="card-pad"><div class="chart-box"><canvas id="rpChart"></canvas></div></div></div></div>' +
    '<div class="card-x"><div class="card-head flex-wrap gap-2"><b>Rekap per orang</b><input class="form-control ms-auto" style="max-width:260px" placeholder="Cari nama / cabor / peran…" value="' + esc(f.q) + '" oninput="App.ui.rpF.q=this.value;clearTimeout(App._rpq);App._rpq=setTimeout(()=>{$(\'#rpHasil\').innerHTML=rpHasilHTML(App.c2.rekap);rpGrafik(App.c2.rekap)},250)"></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Nama</th><th>Peran</th><th>Cabor</th><th>Hadir</th><th>Sesi</th><th>Terlambat</th><th>Izin</th><th>Sakit</th><th>Tanpa ket.</th><th style="min-width:140px">Kehadiran</th><th class="text-end">Unduh</th></tr></thead><tbody>' +
    list.slice(0, 500).map(o => '<tr><td><b>' + esc(o.Nama) + '</b></td><td class="small">' + esc(o.PeranLabel) + '</td><td class="small">' + esc(o.Cabor || '—') + '</td><td class="mono">' + o.HariHadir + '</td><td class="mono">' + o.Sesi +
      '</td><td class="mono">' + o.Terlambat + '</td><td class="mono">' + o.HariIzin + '</td><td class="mono">' + o.HariSakit + '</td><td class="mono">' + o.TanpaKeterangan + '</td>' +
      '<td><div class="d-flex align-items-center gap-2"><div class="prog grow"><span style="width:' + o.Persen + '%;background:' + warna(o.Persen) + '"></span></div><b class="mono small">' + o.Persen + '%</b></div></td><td class="text-end text-nowrap">' + rpUnduhBtn(o) + '</td></tr>').join('') +
    '</tbody></table></div>' + (list.length > 500 ? '<div class="table-foot small text-muted">Menampilkan 500 dari ' + list.length + ' orang — unduh Excel untuk data lengkap.</div>' : '') + '</div>';
}
function rpGrafik(d) {
  mkChart('rpChart', { type: 'bar', data: { labels: d.perTanggal.map(t => t.Tanggal.substring(8) + '/' + t.Tanggal.substring(5, 7)), datasets: [
    { label: 'Atlet hadir', data: d.perTanggal.map(t => t.Atlet), backgroundColor: '#13315C', borderRadius: 3 },
    { label: 'Staf hadir', data: d.perTanggal.map(t => t.Staf), backgroundColor: '#F26B1D', borderRadius: 3 }] }, options: { scales: { x: { stacked: true }, y: { stacked: true } } } });
}
async function rpExcel(btn) {
  btnBusy(btn, true, 'Menyiapkan Excel…');
  try {
    const r = await apiT('getRekapPresensi', rpOpsi(true)), d = r.data;
    const tag = d.dari + '_sd_' + d.sampai + (d.cabor ? '_' + d.cabor.replace(/\W+/g, '_') : '');
    await exportXlsx('Rekap_Presensi_' + tag + '.xlsx', [
      { name: 'Rekap per orang', cols: ['Nama', 'Peran', 'Cabor', 'Hari hadir', 'Sesi', 'Terlambat', 'Valid', 'Perlu tinjau', 'Ditolak', 'Izin (hari)', 'Sakit (hari)', 'Tanpa keterangan (hari)', 'Kehadiran (%)'],
        rows: d.orang.map(o => [o.Nama, o.PeranLabel, o.Cabor, o.HariHadir, o.Sesi, o.Terlambat, o.Valid, o.PerluTinjau, o.Ditolak, o.HariIzin, o.HariSakit, o.TanpaKeterangan, o.Persen]) },
      { name: 'Rekap per peran', cols: ['Peran', 'Jumlah orang', 'Hari hadir', 'Terlambat', 'Izin', 'Sakit', 'Tanpa keterangan', 'Rata-rata kehadiran (%)'],
        rows: d.perPeran.map(g => [g.PeranLabel, g.Orang, g.HariHadir, g.Terlambat, g.Izin, g.Sakit, g.TanpaKeterangan, g.RataPersen]) },
      { name: 'Harian', cols: ['Tanggal', 'Hari', 'Atlet hadir', 'Staf hadir', 'Terlambat', 'Keterangan'], rows: d.perTanggal.map(t => [t.Tanggal, t.Hari, t.Atlet, t.Staf, t.Terlambat, t.Libur ? 'Minggu' : '']) },
      { name: 'Rincian presensi', cols: d.detailKolom, rows: d.detail },
      { name: 'Info', cols: ['Keterangan', 'Nilai'], rows: [['Periode', d.dari + ' s.d. ' + d.sampai], ['Hari kalender', d.hariKalender], ['Hari latihan efektif (Senin–Sabtu)', d.hariEfektif],
        ['Cabor', d.cabor || 'Semua'], ['Peran', d.peran.length ? d.peran.map(p => App.data.roles[p] || p).join(', ') : 'Semua'], ['Dibuat oleh', App.user.Nama + ' — ' + fmtDateTime(new Date().toISOString())]] }]);
    if (d.detailTerpotong) showToast('Rincian dipotong', 'Rincian harian lebih dari 30.000 baris — persempit rentang untuk data lengkap.', 'warning');
  } catch (e) { showToast('Gagal', e.message, 'danger'); }
  btnBusy(btn, false);
}
function rpPdf(btn) {
  btnBusy(btn, true, 'Membuat PDF…');
  apiT('unduhRekapPresensiPdf', rpOpsi(true)).then(r => { btnBusy(btn, false); showPreview({ title: r.data.nama, name: r.data.nama, mime: 'application/pdf', base64: r.data.data }); })
    .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}

// ════════════════════════════════════════════════════════════
// V2-31. HASIL TES KESEHATAN & KEBUGARAN PER CABOR
// ════════════════════════════════════════════════════════════

const TK_UKUR = [['TinggiCm', 'Tinggi', 'cm'], ['BeratKg', 'Berat', 'kg'], ['LemakPersen', 'Lemak', '%'], ['Sistolik', 'Sistolik', 'mmHg'], ['Diastolik', 'Diastolik', 'mmHg'],
  ['Nadi', 'Nadi', '/mnt'], ['SpO2', 'SpO₂', '%'], ['SuhuC', 'Suhu', '°C'], ['Hb', 'Hb', 'g/dL'], ['GulaDarah', 'Gula', 'mg/dL'], ['VO2Max', 'VO₂max', 'ml/kg/mnt']];
const TK_JENIS = ['Tes Kesehatan Berkala', 'Tes Pra-Musim / Pra-Kompetisi', 'Tes Kebugaran Fisik', 'Pemeriksaan Laboratorium', 'Skrining Masuk PPLM', 'Lainnya'];
function tkAkses() { return a2().tesKes || ''; }
function tkMuat(force) {
  if (App.c2.tesKes && !force) return Promise.resolve(App.c2.tesKes);
  return apiT('getTesKesehatan').then(r => (App.c2.tesKes = r.data.rows));
}
function tkKesPill(k) { return k === 'Baik' ? pill('p-ok', 'bi-check-circle', 'Baik') : k === 'Cukup' ? pill('p-info', 'bi-dash-circle', 'Cukup') : k ? pill('p-bad', 'bi-exclamation-triangle', 'Perlu tindak lanjut') : '—'; }
function tkStatusPill(s) { return s === 'DIVERIFIKASI' ? pill('p-ok', 'bi-patch-check', 'Diverifikasi') : pill('p-warn', 'bi-hourglass-split', 'Menunggu dokter'); }
function renderTesKes(el) {
  const akses = tkAkses();
  if (!akses) { el.innerHTML = emptyState('bi-clipboard2-x', 'Tidak tersedia', 'Peran Anda tidak memiliki akses hasil tes kesehatan.'); return; }
  const tab = App.ui.tkTab || (akses === 'rw' ? 'input' : 'ringkasan');
  const head = pageHead('Kesehatan', akses === 'own' ? 'Hasil Tes Kesehatan Saya' : 'Hasil Tes Kesehatan & Kebugaran',
    akses === 'own' ? 'Riwayat tes kesehatan & kebugaran Anda.' : 'Pengukuran kesehatan dan kebugaran atlet per cabor — diinput Tim Monitoring, diverifikasi dokter.');
  const rows = App.c2.tesKes;
  if (!rows) { el.innerHTML = head + skeleton(3); tkMuat().then(() => { if (App.section === 'tesKes') renderSection('tesKes'); }).catch(e => { el.innerHTML = head + emptyState('bi-x-circle', 'Gagal memuat', e.message); }); return; }
  if (akses === 'own') { el.innerHTML = head + tkSayaHTML(rows); return; }
  const nTunggu = rows.filter(r => r.Status !== 'DIVERIFIKASI').length;
  const tabs = [['ringkasan', 'bi-table', 'Hasil tes']].concat(akses === 'rw' || akses === 'verif' ? [['input', 'bi-pencil-square', 'Input per cabor']] : [])
    .concat(akses === 'verif' ? [['verif', 'bi-patch-check', 'Verifikasi dokter' + (nTunggu ? ' (' + nTunggu + ')' : '')]] : []);
  el.innerHTML = head + '<div class="tabs-x mb-3">' + tabs.map(t => '<button class="' + (tab === t[0] ? 'active' : '') + '" onclick="App.ui.tkTab=\'' + t[0] + '\';renderSection(\'tesKes\')"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</button>').join('') + '</div><div id="tkBody"></div>';
  ({ ringkasan: tkRingkasan, input: tkInput, verif: tkVerif })[tab]($('#tkBody'), rows);
}
function tkRingkasan(box, rows) {
  const f = App.ui.tkF || (App.ui.tkF = { cabor: is('PELATIH') ? App.user.Cabor : '', jenis: '', q: '', hanyaTerakhir: true });
  let list = rows.filter(r => (!f.cabor || r.Cabor === f.cabor) && (!f.jenis || r.JenisTes === f.jenis) && (!f.q || (r.NamaAtlet + ' ' + r.Cabor).toLowerCase().indexOf(f.q.toLowerCase()) > -1))
    .sort((a, b) => (b.Tanggal + b.UpdatedAt).localeCompare(a.Tanggal + a.UpdatedAt));
  if (f.hanyaTerakhir) { const seen = {}; list = list.filter(r => seen[r.IDAtlet] ? false : (seen[r.IDAtlet] = 1)); }
  const atl = new Set(rows.filter(r => !f.cabor || r.Cabor === f.cabor).map(r => r.IDAtlet)).size;
  const vo = list.filter(r => r.VO2Max).map(r => Number(r.VO2Max));
  box.innerHTML = '<div class="row g-3 mb-3">' + kpi('#13315C', 'bi-people', 'Atlet dites', atl, 'atlet', rows.length + ' hasil tercatat') +
    kpi('#B91C1C', 'bi-exclamation-triangle', 'Perlu tindak lanjut', list.filter(r => r.Kesimpulan === 'Perlu Tindak Lanjut' || r.Penanda).length, '', 'kesimpulan / penanda otomatis') +
    kpi('#D97706', 'bi-hourglass-split', 'Menunggu verifikasi', rows.filter(r => r.Status !== 'DIVERIFIKASI').length, '', 'oleh dokter') +
    kpi('#0E9F9A', 'bi-activity', 'Rata-rata VO₂max', vo.length ? Math.round(vo.reduce((s, x) => s + x, 0) / vo.length * 10) / 10 : '—', '', 'tes terakhir') + '</div>' +
    '<div class="card-x"><div class="p-3 d-flex flex-wrap gap-2 align-items-center">' +
    (is('PELATIH') ? '' : '<select class="form-select" style="max-width:190px" onchange="App.ui.tkF.cabor=this.value;tkRingkasan($(\'#tkBody\'),App.c2.tesKes)"><option value="">Semua cabor</option>' +
      (App.data.cabor || []).map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>') +
    '<select class="form-select" style="max-width:230px" onchange="App.ui.tkF.jenis=this.value;tkRingkasan($(\'#tkBody\'),App.c2.tesKes)"><option value="">Semua jenis tes</option>' +
    TK_JENIS.map(j => '<option ' + (f.jenis === j ? 'selected' : '') + '>' + esc(j) + '</option>').join('') + '</select>' +
    '<input class="form-control" style="max-width:220px" placeholder="Cari atlet…" value="' + esc(f.q) + '" oninput="App.ui.tkF.q=this.value;clearTimeout(App._tkq);App._tkq=setTimeout(()=>tkRingkasan($(\'#tkBody\'),App.c2.tesKes),250)">' +
    '<label class="form-check small mb-0"><input type="checkbox" class="form-check-input" ' + (f.hanyaTerakhir ? 'checked' : '') + ' onchange="App.ui.tkF.hanyaTerakhir=this.checked;tkRingkasan($(\'#tkBody\'),App.c2.tesKes)"> Hanya tes terakhir per atlet</label>' +
    '<button class="btn btn-outline-x ms-auto" onclick="tkEkspor()"><i class="bi bi-file-earmark-excel"></i> Ekspor</button></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Atlet</th><th>Tanggal / jenis</th><th>IMT</th><th>TD</th><th>Nadi</th><th>SpO₂</th><th>VO₂max</th><th>Kesimpulan</th><th>Status</th><th></th></tr></thead><tbody>' +
    (list.length ? list.slice(0, 400).map(r => '<tr class="clickable" onclick="tkRiwayat(\'' + r.IDAtlet + '\')"><td><b>' + esc(r.NamaAtlet) + '</b><br><small class="text-muted">' + esc(r.Cabor) + '</small></td>' +
      '<td class="small">' + fmtDate(r.Tanggal) + '<br><span class="text-muted">' + esc(r.JenisTes) + '</span></td><td class="mono">' + esc(r.IMT || '—') + '</td><td class="mono">' + (r.Sistolik ? esc(r.Sistolik + '/' + r.Diastolik) : '—') +
      '</td><td class="mono">' + esc(r.Nadi || '—') + '</td><td class="mono">' + esc(r.SpO2 || '—') + '</td><td class="mono">' + esc(r.VO2Max || '—') + '</td><td>' + tkKesPill(r.Kesimpulan) +
      (r.Penanda ? '<div class="small text-danger mt-1"><i class="bi bi-flag"></i> ' + esc(r.Penanda) + '</div>' : '') + '</td><td>' + tkStatusPill(r.Status) + '</td><td><i class="bi bi-chevron-right text-muted"></i></td></tr>').join('') :
      '<tr><td colspan="10" class="py-4">' + emptyState('bi-clipboard2-data', 'Belum ada hasil tes', tkAkses() === 'rw' || tkAkses() === 'verif' ? 'Gunakan tab Input per cabor untuk mencatat hasil.' : 'Hasil tes akan tampil setelah diinput Tim Monitoring.') + '</td></tr>') +
    '</tbody></table></div></div>';
}
function tkRiwayat(idAtlet) {
  const l = (App.c2.tesKes || []).filter(r => r.IDAtlet === idAtlet).sort((a, b) => b.Tanggal.localeCompare(a.Tanggal));
  if (!l.length) return;
  drawer('Riwayat tes — ' + l[0].NamaAtlet, '<div class="small text-muted mb-2">' + esc(l[0].Cabor) + ' · ' + l.length + ' hasil</div>' + l.map(r => '<div class="card-x card-pad mb-2"><div class="d-flex align-items-center gap-2 mb-2"><b>' + fmtDate(r.Tanggal, true) + '</b>' +
    '<span class="small text-muted">' + esc(r.JenisTes) + '</span><span class="ms-auto">' + tkStatusPill(r.Status) + '</span></div><dl class="kv2">' +
    TK_UKUR.filter(u => r[u[0]]).map(u => '<dt>' + u[1] + '</dt><dd class="mono">' + esc(r[u[0]]) + ' ' + u[2] + '</dd>').join('') + (r.IMT ? '<dt>IMT</dt><dd class="mono">' + esc(r.IMT) + '</dd>' : '') +
    (r.HasilLain ? '<dt>Hasil lain</dt><dd>' + esc(r.HasilLain) + '</dd>' : '') + '<dt>Kesimpulan</dt><dd>' + tkKesPill(r.Kesimpulan) + '</dd>' + (r.Penanda ? '<dt>Penanda</dt><dd class="text-danger">' + esc(r.Penanda) + '</dd>' : '') +
    (r.Catatan ? '<dt>Catatan</dt><dd>' + esc(r.Catatan) + '</dd>' : '') + (r.CatatanDokter ? '<dt>Catatan dokter</dt><dd>' + esc(r.CatatanDokter) + '</dd>' : '') +
    '<dt>Diinput</dt><dd>' + esc(r.DiinputOleh) + ' (' + esc(r.PeranPenginput) + ')</dd>' + (r.DiverifikasiOleh ? '<dt>Diverifikasi</dt><dd>' + esc(r.DiverifikasiOleh) + '</dd>' : '') + '</dl>' +
    ((tkAkses() === 'rw' && r.Status !== 'DIVERIFIKASI') || tkAkses() === 'verif' ? '<button class="btn btn-sm btn-ghost text-danger mt-1" onclick="tkHapus(\'' + r.ID + '\')"><i class="bi bi-trash"></i> Hapus</button>' : '') + '</div>').join(''));
}
function tkHapus(id) {
  confirmModal('Hapus hasil tes', 'Hasil tes ini akan dihapus permanen.', 'Hapus', () => apiT('hapusTesKesehatan', id).then(r => { App.c2.tesKes = r.data.rows; closeDrawer(); showToast('Dihapus', r.message, 'info'); renderSection('tesKes'); })
    .catch(e => showToast('Gagal', e.message, 'danger')));
}
function tkInput(box, rows) {
  const f = App.ui.tkI || (App.ui.tkI = { cabor: (App.data.cabor || [])[0] || '', tanggal: todayISO(), jenis: TK_JENIS[0] });
  const atlet = (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && a.Cabor === f.cabor).sort((a, b) => a.Nama.localeCompare(b.Nama));
  const ada = {};
  rows.filter(r => r.Tanggal === f.tanggal && r.JenisTes === f.jenis && r.Cabor === f.cabor).forEach(r => ada[r.IDAtlet] = r);
  box.innerHTML = '<div class="card-x card-pad mb-3"><div class="row g-3 align-items-end"><div class="col-sm-4"><label class="form-label">Cabang olahraga</label><select class="form-select" onchange="tkGanti(\'cabor\',this.value)">' +
    (App.data.cabor || []).map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-3"><label class="form-label">Tanggal tes</label><input type="date" class="form-control" value="' + f.tanggal + '" max="' + todayISO() + '" onchange="tkGanti(\'tanggal\',this.value)"></div>' +
    '<div class="col-sm-5"><label class="form-label">Jenis tes</label><select class="form-select" onchange="tkGanti(\'jenis\',this.value)">' + TK_JENIS.map(j => '<option ' + (f.jenis === j ? 'selected' : '') + '>' + esc(j) + '</option>').join('') + '</select></div></div>' +
    '<div class="small text-muted mt-2"><i class="bi bi-info-circle"></i> Isi hanya kolom yang diukur. Koma atau titik desimal diterima. IMT dihitung otomatis. Baris kosong tidak disimpan. ' +
    'Nilai yang sudah diverifikasi dokter terkunci.</div></div>' +
    (atlet.length ? '<div class="card-x"><div class="grid-wrap m-3"><table class="grid-edit" id="tkGrid"><thead><tr><th class="sticky">Atlet</th>' + TK_UKUR.map(u => '<th>' + u[1] + '<br><small class="fw-normal">' + u[2] + '</small></th>').join('') +
      '<th>IMT</th><th>Hasil lain</th><th>Kesimpulan</th><th>Catatan</th></tr></thead><tbody>' +
      atlet.map(a => { const r = ada[a.ID] || {}, kunci = r.Status === 'DIVERIFIKASI' && tkAkses() !== 'verif';
        return '<tr data-atlet="' + a.ID + '" data-id="' + (r.ID || '') + '"' + (kunci ? ' class="row-lock"' : '') + '><td class="sticky"><b>' + esc(a.Nama) + '</b>' + (r.ID ? '<br>' + tkStatusPill(r.Status) : '') + '</td>' +
          TK_UKUR.map(u => '<td><input data-k="' + u[0] + '" inputmode="decimal" value="' + esc(r[u[0]] || '') + '" style="min-width:64px" ' + (kunci ? 'disabled' : '') + ' oninput="tkImt(this)"></td>').join('') +
          '<td class="mono small" data-imt>' + esc(r.IMT || '') + '</td><td><input data-k="HasilLain" value="' + esc(r.HasilLain || '') + '" style="min-width:150px" ' + (kunci ? 'disabled' : '') + '></td>' +
          '<td><select data-k="Kesimpulan" ' + (kunci ? 'disabled' : '') + '><option value=""></option>' + ['Baik', 'Cukup', 'Perlu Tindak Lanjut'].map(k => '<option ' + (r.Kesimpulan === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select></td>' +
          '<td><input data-k="Catatan" value="' + esc(r.Catatan || '') + '" style="min-width:160px" ' + (kunci ? 'disabled' : '') + '></td></tr>'; }).join('') +
      '</tbody></table></div><div class="sticky-bar m-0"><span class="small text-muted me-auto">' + atlet.length + ' atlet ' + esc(f.cabor) + '</span>' +
      '<button class="btn btn-red" onclick="tkSimpan(this)"><i class="bi bi-save"></i> Simpan hasil tes</button></div></div>' :
      emptyState('bi-people', 'Tidak ada atlet aktif', 'Belum ada atlet aktif di cabor ' + esc(f.cabor) + '.'));
}
function tkGanti(k, v) { App.ui.tkI[k] = v; tkInput($('#tkBody'), App.c2.tesKes); }
function tkImt(inp) {
  const tr = inp.closest('tr'), t = Number((tr.querySelector('[data-k=TinggiCm]').value || '').replace(',', '.')), b = Number((tr.querySelector('[data-k=BeratKg]').value || '').replace(',', '.'));
  tr.querySelector('[data-imt]').textContent = t > 0 && b > 0 ? (Math.round(b / Math.pow(t / 100, 2) * 10) / 10) : '';
  App.ui.dirty = true;
}
function tkSimpan(btn) {
  const f = App.ui.tkI, rows = [];
  $$('#tkGrid tbody tr').forEach(tr => { if (tr.classList.contains('row-lock')) return; const o = { IDAtlet: tr.dataset.atlet, ID: tr.dataset.id || '' }; let isi = false;
    $$('[data-k]', tr).forEach(i => { o[i.dataset.k] = i.value.trim(); if (o[i.dataset.k]) isi = true; }); if (isi || o.ID) rows.push(o); });
  if (!rows.length) return showToast('Belum ada isian', 'Isi minimal satu hasil pengukuran.', 'warning');
  btnBusy(btn, true, 'Menyimpan ' + rows.length + ' atlet…');
  apiT('simpanTesKesehatan', { Tanggal: f.tanggal, JenisTes: f.jenis, rows: rows }).then(r => {
    App.c2.tesKes = r.data.rows; App.ui.dirty = false;
    showToast('Tersimpan', r.message, r.data.errors.length ? 'warning' : 'success');
    if (r.data.errors.length) openModal('Sebagian baris ditolak', '<ul class="small mb-0">' + r.data.errors.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>');
    tkInput($('#tkBody'), App.c2.tesKes);
  }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function tkVerif(box, rows) {
  const l = rows.filter(r => r.Status !== 'DIVERIFIKASI').sort((a, b) => (b.Penanda ? 1 : 0) - (a.Penanda ? 1 : 0) || a.Tanggal.localeCompare(b.Tanggal));
  box.innerHTML = l.length ? '<div class="card-x"><div class="p-3 d-flex flex-wrap gap-2 align-items-center"><label class="form-check mb-0"><input type="checkbox" class="form-check-input" onchange="$$(\'#tkV input[type=checkbox]\').forEach(c=>c.checked=this.checked)"> Pilih semua</label>' +
    '<input class="form-control ms-auto" style="max-width:320px" id="tkVCat" placeholder="Catatan dokter (opsional)"><button class="btn btn-success-x" onclick="tkVerifikasi(this)"><i class="bi bi-patch-check"></i> Verifikasi terpilih</button></div>' +
    '<div class="table-wrap" id="tkV"><table class="table-x"><thead><tr><th></th><th>Atlet</th><th>Tanggal / jenis</th><th>Hasil utama</th><th>Penanda</th><th>Kesimpulan</th><th>Diinput</th></tr></thead><tbody>' +
    l.map(r => '<tr><td><input type="checkbox" class="form-check-input" value="' + r.ID + '"></td><td><b>' + esc(r.NamaAtlet) + '</b><br><small class="text-muted">' + esc(r.Cabor) + '</small></td>' +
      '<td class="small">' + fmtDate(r.Tanggal) + '<br>' + esc(r.JenisTes) + '</td><td class="small mono">' + [r.IMT ? 'IMT ' + r.IMT : '', r.Sistolik ? 'TD ' + r.Sistolik + '/' + r.Diastolik : '', r.Nadi ? 'Nadi ' + r.Nadi : '',
        r.SpO2 ? 'SpO₂ ' + r.SpO2 : '', r.Hb ? 'Hb ' + r.Hb : '', r.VO2Max ? 'VO₂ ' + r.VO2Max : ''].filter(x => x).join(' · ') + '</td><td class="small text-danger">' + esc(r.Penanda || '—') + '</td><td>' + tkKesPill(r.Kesimpulan) +
      '</td><td class="small">' + esc(r.DiinputOleh) + '<br><span class="text-muted">' + esc(r.PeranPenginput) + '</span></td></tr>').join('') + '</tbody></table></div></div>' :
    emptyState('bi-patch-check', 'Semua sudah diverifikasi', 'Tidak ada hasil tes yang menunggu verifikasi.');
}
function tkVerifikasi(btn) {
  const ids = $$('#tkV input[type=checkbox]:checked').map(c => c.value);
  if (!ids.length) return showToast('Pilih hasil', 'Centang hasil tes yang akan diverifikasi.', 'warning');
  btnBusy(btn, true, 'Memverifikasi…');
  apiT('verifikasiTesKesehatan', ids, $('#tkVCat').value.trim()).then(r => { App.c2.tesKes = r.data.rows; showToast('Terverifikasi', r.message, 'success'); renderSection('tesKes'); })
    .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
}
function tkSayaHTML(rows) {
  const l = rows.slice().sort((a, b) => b.Tanggal.localeCompare(a.Tanggal));
  if (!l.length) return emptyState('bi-clipboard2-data', 'Belum ada hasil tes', 'Hasil tes kesehatan & kebugaran Anda akan tampil di sini.');
  const r = l[0];
  return '<div class="field-narrow" style="max-width:860px"><div class="field-hero mb-3"><div class="hi">Tes terakhir · ' + esc(r.JenisTes) + '</div><h2>' + fmtDate(r.Tanggal, true) + '</h2><div class="chips-x">' +
    (r.IMT ? '<span>IMT ' + esc(r.IMT) + '</span>' : '') + (r.VO2Max ? '<span>VO₂max ' + esc(r.VO2Max) + '</span>' : '') + (r.Sistolik ? '<span>TD ' + esc(r.Sistolik + '/' + r.Diastolik) + '</span>' : '') +
    '<span>' + esc(r.Kesimpulan || 'Belum ada kesimpulan') + '</span></div></div>' +
    l.map(x => '<div class="card-x card-pad mb-2"><div class="d-flex align-items-center gap-2 mb-2"><b>' + fmtDate(x.Tanggal, true) + '</b><span class="small text-muted">' + esc(x.JenisTes) + '</span><span class="ms-auto">' + tkStatusPill(x.Status) + '</span></div>' +
      '<div class="sum-tiles">' + TK_UKUR.filter(u => x[u[0]]).concat(x.IMT ? [['IMT', 'IMT', '']] : []).map(u => '<div><small class="label-sm">' + u[1] + '</small><b>' + esc(x[u[0]]) + ' <small>' + u[2] + '</small></b></div>').join('') + '</div>' +
      (x.CatatanDokter ? '<div class="small mt-2"><b>Catatan dokter:</b> ' + esc(x.CatatanDokter) + '</div>' : '') + '</div>').join('') + '</div>';
}
function tkEkspor() {
  const rows = App.c2.tesKes || [];
  exportXlsx('Hasil_Tes_Kesehatan_' + todayISO() + '.xlsx', [{ name: 'Tes Kesehatan', cols: ['Atlet', 'Cabor', 'Tanggal', 'Jenis tes'].concat(TK_UKUR.map(u => u[1] + ' (' + u[2] + ')'))
    .concat(['IMT', 'Hasil lain', 'Kesimpulan', 'Penanda', 'Catatan', 'Status', 'Diinput oleh', 'Diverifikasi oleh', 'Catatan dokter']),
    rows: rows.map(r => [r.NamaAtlet, r.Cabor, r.Tanggal, r.JenisTes].concat(TK_UKUR.map(u => r[u[0]])).concat([r.IMT, r.HasilLain, r.Kesimpulan, r.Penanda, r.Catatan, r.Status, r.DiinputOleh, r.DiverifikasiOleh, r.CatatanDokter])) }]);
}

// ════════════════════════════════════════════════════════════
// V2-32. AKSES MODUL PER AKUN (Super Admin di aplikasi · Owner di konsol)
// ════════════════════════════════════════════════════════════

const AK = { mode: 'SA', data: null, sel: [], f: { q: '', peran: '' } };
function akApi(fn, ...a) { return AK.mode === 'OWNER' ? ownerApi(fn, ...a) : apiT(fn, ...a); }
function akModulPeran(peran) {
  const keys = new Set();
  ((MENU2[peran] || MENU[peran] || [])).forEach(m => { if (SEC_MOD[m[0]]) keys.add(SEC_MOD[m[0]]); });
  if (['SUPERADMIN', 'PIMPINAN', 'PENGAWAS', 'KOORDINATOR', 'MONITORING', 'DINAS'].indexOf(peran) > -1) keys.add('mod.laporan');
  return keys;
}
function akOverride(id, kunci) {
  const l = (AK.data.override || []).filter(r => r.IDAkun === id && r.Kunci === kunci);
  return l.find(r => r.Sumber === 'OWNER') || l[0] || null;
}
function akEfektif(m, o) {
  if (!o || !m.paketOk || m.global === 'PERAWATAN') return m.global;
  if (o.Sumber === 'OWNER') return o.Status;
  return m.global === 'NONAKTIF' ? 'NONAKTIF' : o.Status;
}
function akPill(s) { return { AKTIF: pill('p-ok', 'bi-check-circle', 'Aktif'), TERSEMBUNYI: pill('p-mute', 'bi-eye-slash', 'Tersembunyi'), NONAKTIF: pill('p-bad', 'bi-slash-circle', 'Nonaktif'), PERAWATAN: pill('p-warn', 'bi-cone-striped', 'Perawatan') }[s] || pill('p-mute', 'bi-dot', s); }
function renderAksesAkun(el, ownerMode) {
  AK.mode = ownerMode ? 'OWNER' : 'SA';
  const head = ownerMode ? '<h1 class="page-title mb-1">Akses Modul per Akun</h1><p class="text-muted">Atur modul untuk akun tertentu. Pengaturan Owner mengunci akun tersebut dan mengalahkan pengaturan Super Admin maupun saklar global (kecuali paket lisensi).</p>' :
    pageHead('Sistem', 'Akses Modul per Akun', 'Munculkan, aktifkan, sembunyikan, atau nonaktifkan modul untuk akun tertentu — tanpa mengubah perannya.');
  if (!AK.data) {
    el.innerHTML = head + skeleton(3);
    akApi(ownerMode ? 'ownerAksesAkun' : 'getAksesAkun').then(r => { AK.data = r.data; renderAksesAkun(el, ownerMode); }).catch(e => { el.innerHTML = head + emptyState('bi-x-circle', 'Gagal memuat', e.message); });
    return;
  }
  const f = AK.f, akun = AK.data.akun.filter(a => (!f.peran || a.Peran === f.peran) && (!f.q || (a.Nama + ' ' + (a.Email || '') + ' ' + a.Cabor).toLowerCase().indexOf(f.q.toLowerCase()) > -1));
  const nOv = id => (AK.data.override || []).filter(r => r.IDAkun === id).length;
  const peranAda = Array.from(new Set(AK.data.akun.map(a => a.Peran)));
  el.innerHTML = head + '<div class="notice notice-info small"><i class="bi bi-info-circle"></i><span><b>Ikuti peran</b> = mengikuti saklar global. <b>Aktif</b> memunculkan modul yang disembunyikan secara global. ' +
    '<b>Tersembunyi</b> menghilangkan menu. <b>Nonaktif</b> menghilangkan menu dan server menolak akses. ' + (ownerMode ? 'Pengaturan Owner dapat mengaktifkan modul yang dinonaktifkan secara global untuk akun tertentu (uji coba).' :
      'Super Admin tidak dapat mengaktifkan modul yang dinonaktifkan Owner, dan tidak dapat mengubah akun yang dikunci Owner.') + ' Perubahan berlaku saat pengguna memuat ulang data.</span></div>' +
    '<div class="grid-2 w-30"><div class="card-x"><div class="p-3 d-flex flex-column gap-2"><input class="form-control" placeholder="Cari nama' + (ownerMode ? '' : ' / email') + ' / cabor…" value="' + esc(f.q) + '" oninput="AK.f.q=this.value;clearTimeout(App._akq);App._akq=setTimeout(akRender,250)">' +
    '<select class="form-select" onchange="AK.f.peran=this.value;akRender()"><option value="">Semua peran</option>' + peranAda.map(p => '<option value="' + p + '" ' + (f.peran === p ? 'selected' : '') + '>' + esc((AK.data.akun.find(a => a.Peran === p) || {}).PeranLabel || p) + '</option>').join('') + '</select>' +
    '<div class="d-flex align-items-center small"><label class="form-check mb-0"><input type="checkbox" class="form-check-input" ' + (akun.length && akun.every(a => AK.sel.indexOf(a.ID) > -1) ? 'checked' : '') +
    ' onchange="akPilihSemua(this.checked)"> Pilih semua (' + akun.length + ')</label><span class="ms-auto text-muted">' + AK.sel.length + ' dipilih</span></div></div>' +
    '<div class="d-flex flex-column" style="max-height:560px;overflow:auto">' + akun.slice(0, 400).map(a => '<label class="list-card text-start ' + (AK.sel.indexOf(a.ID) > -1 ? 'bg-body-secondary' : '') + '" style="cursor:pointer">' +
      '<input type="checkbox" class="form-check-input m-0" ' + (AK.sel.indexOf(a.ID) > -1 ? 'checked' : '') + ' onchange="akPilih(\'' + a.ID + '\', this.checked)"><span class="ava">' + esc(initials(a.Nama)) + '</span>' +
      '<div class="grow min-w-0"><b class="d-block text-truncate">' + esc(a.Nama) + '</b><small class="text-muted">' + esc(a.PeranLabel) + (a.Cabor ? ' · ' + esc(a.Cabor) : '') + '</small></div>' +
      (nOv(a.ID) ? '<span class="pill p-orange">' + nOv(a.ID) + '</span>' : '') + '</label>').join('') + '</div></div>' +
    '<div id="akPanel">' + akPanelHTML() + '</div></div>' +
    '<div class="card-x mt-3"><div class="card-head"><b>Pengaturan khusus yang berlaku</b><span class="pill p-navy ms-2">' + (AK.data.override || []).length + '</span></div><div class="table-wrap"><table class="table-x"><thead><tr><th>Akun</th><th>Modul</th><th>Status</th><th>Oleh</th><th>Alasan</th><th>Waktu</th><th></th></tr></thead><tbody>' +
    ((AK.data.override || []).length ? AK.data.override.slice().sort((x, y) => String(y.UpdatedAt).localeCompare(String(x.UpdatedAt))).map(r => { const m = AK.data.modul.find(x => x.kunci === r.Kunci) || { label: r.Kunci };
      const bisa = ownerMode || r.Sumber !== 'OWNER';
      return '<tr><td><b>' + esc(r.NamaAkun) + '</b></td><td class="small"><span class="code">' + esc(m.kode || '') + '</span> ' + esc(m.label) + '</td><td>' + akPill(r.Status) + '</td><td>' +
        (r.Sumber === 'OWNER' ? pill('p-orange', 'bi-lock', 'Owner') : pill('p-navy', 'bi-person-gear', esc(r.DiubahOleh))) + '</td><td class="small">' + esc(r.Alasan) + '</td><td class="small mono">' + fmtDateTime(r.UpdatedAt) + '</td>' +
        '<td>' + (bisa ? '<button class="btn btn-sm btn-ghost" title="Kembalikan ke ikuti peran" onclick="akSet([\'' + r.IDAkun + '\'],\'' + r.Kunci + '\',\'IKUTI\')"><i class="bi bi-arrow-counterclockwise"></i></button>' : '') + '</td></tr>'; }).join('') :
      '<tr><td colspan="7" class="text-center small text-muted py-3">Belum ada pengaturan khusus — semua akun mengikuti saklar global & perannya.</td></tr>') + '</tbody></table></div></div>';
}
function akRender() { const el = AK.mode === 'OWNER' ? $('#owBody') : $('#section-aksesAkun'); if (el) renderAksesAkun(el, AK.mode === 'OWNER'); }
function akPilih(id, on) { const i = AK.sel.indexOf(id); if (on && i < 0) AK.sel.push(id); if (!on && i > -1) AK.sel.splice(i, 1); akRender(); }
function akPilihSemua(on) {
  const f = AK.f, ids = AK.data.akun.filter(a => (!f.peran || a.Peran === f.peran) && (!f.q || (a.Nama + ' ' + (a.Email || '') + ' ' + a.Cabor).toLowerCase().indexOf(f.q.toLowerCase()) > -1)).map(a => a.ID);
  AK.sel = on ? Array.from(new Set(AK.sel.concat(ids))) : AK.sel.filter(id => ids.indexOf(id) < 0); akRender();
}
function akPanelHTML() {
  if (!AK.sel.length) return '<div class="card-x card-pad">' + emptyState('bi-ui-checks-grid', 'Pilih akun', 'Centang satu akun untuk mengatur modulnya, atau beberapa akun untuk pengaturan massal.') + '</div>';
  const satu = AK.sel.length === 1 ? AK.data.akun.find(a => a.ID === AK.sel[0]) : null;
  const relevan = satu ? akModulPeran(satu.Peran) : null;
  const modul = AK.data.modul.filter(m => !relevan || relevan.has(m.kunci));
  const lain = satu ? AK.data.modul.filter(m => !relevan.has(m.kunci)) : [];
  const seg = (m, cur) => '<div class="flag-seg">' + ['IKUTI', 'AKTIF', 'TERSEMBUNYI', 'NONAKTIF'].map(s => '<button class="' + (cur === s ? 'on-' + (s === 'IKUTI' ? 'AKTIF' : s) + (s === 'IKUTI' ? ' on-ikuti' : '') : '') + '" ' +
    (!m.paketOk ? 'disabled title="Tidak termasuk paket lisensi"' : '') + ' onclick="akSet(AK.sel.slice(),\'' + m.kunci + '\',\'' + s + '\')">' + { IKUTI: 'Ikuti peran', AKTIF: 'Aktif', TERSEMBUNYI: 'Tersembunyi', NONAKTIF: 'Nonaktif' }[s] + '</button>').join('') + '</div>';
  return '<div class="card-x"><div class="card-head flex-wrap gap-2">' + (satu ? '<span class="ava">' + esc(initials(satu.Nama)) + '</span><div><b>' + esc(satu.Nama) + '</b><div class="small text-muted">' + esc(satu.PeranLabel) + (satu.Cabor ? ' · ' + esc(satu.Cabor) : '') + '</div></div>' :
      '<b>Pengaturan massal untuk ' + AK.sel.length + ' akun</b>') + '<button class="btn btn-sm btn-ghost ms-auto" onclick="AK.sel=[];akRender()"><i class="bi bi-x-lg"></i> Batal pilih</button></div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Modul</th><th>Global</th>' + (satu ? '<th>Efektif untuk akun</th>' : '') + '<th>Atur</th></tr></thead><tbody>' +
    modul.map(m => { const o = satu ? akOverride(satu.ID, m.kunci) : null, cur = o ? o.Status : satu ? 'IKUTI' : '', terkunci = AK.mode === 'SA' && o && o.Sumber === 'OWNER';
      return '<tr><td><span class="code">' + esc(m.kode) + '</span> <b>' + esc(m.label) + '</b>' + (o ? '<div class="small text-muted">' + (o.Sumber === 'OWNER' ? '<i class="bi bi-lock"></i> dikunci Owner' : 'oleh ' + esc(o.DiubahOleh)) + ' — ' + esc(o.Alasan) + '</div>' : '') + '</td>' +
        '<td>' + akPill(m.global) + '</td>' + (satu ? '<td>' + akPill(akEfektif(m, o)) + '</td>' : '') + '<td>' + (terkunci ? '<span class="small text-muted"><i class="bi bi-lock"></i> Dikunci Owner</span>' : seg(m, cur)) + '</td></tr>'; }).join('') +
    '</tbody></table></div>' + (lain.length ? '<details class="px-3 pb-3"><summary class="small text-muted">Modul lain (tidak dipakai peran ini): ' + lain.map(m => esc(m.label)).join(', ') + '</summary></details>' : '') + '</div>';
}
function akSet(ids, kunci, status) {
  const m = AK.data.modul.find(x => x.kunci === kunci) || { label: kunci };
  openModal('Ubah akses modul', '<p class="mb-2"><b>' + esc(m.label) + '</b> → ' + akPill(status === 'IKUTI' ? m.global : status) + (status === 'IKUTI' ? ' <small class="text-muted">(ikuti peran)</small>' : '') + '</p>' +
    '<p class="small text-muted">' + ids.length + ' akun: ' + esc(ids.slice(0, 5).map(id => (AK.data.akun.find(a => a.ID === id) || {}).Nama).join(', ')) + (ids.length > 5 ? ' dan ' + (ids.length - 5) + ' lainnya' : '') + '</p>' +
    '<label class="form-label">Alasan <span class="req">*</span></label><input class="form-control" id="akAlasan" maxlength="300" placeholder="Mis. akun magang hanya presensi & logbook">',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="akOk">Terapkan</button>');
  $('#akOk').onclick = () => { const al = $('#akAlasan').value.trim(); if (al.length < 3) return markInvalid($('#akAlasan'), 'Alasan wajib diisi.');
    btnBusy($('#akOk'), true, 'Menyimpan…');
    akApi(AK.mode === 'OWNER' ? 'ownerSetAksesAkun' : 'setAksesAkun', ids, kunci, status, al).then(r => { AK.data.override = r.data.override; closeModal(); showToast('Tersimpan', r.message, 'success'); akRender(); })
      .catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy($('#akOk'), false); }); };
}
function owAkses(body) { AK.data = null; AK.sel = []; renderAksesAkun(body, true); }

Object.assign(RENDERERS, { rekapPres: renderRekapPres, tesKes: renderTesKes, aksesAkun: el => { if (AK.mode !== 'SA') AK.data = null; renderAksesAkun(el, false); } });

// ════════════════════════════════════════════════════════════
// SI PPLM v2.3 — KLINIS LANJUTAN (frontend)
// SOAP: TTV · InBody · Medikamentosa · Non-medikamentosa · Instruksi tindakan
// Instruksi Dokter (fisio/masseur/psikolog) · Jadwal Piket Medis · Pasang Aplikasi
// ════════════════════════════════════════════════════════════

const TTV_F = [['sistol', 'TD sistolik', 'mmHg', 60, 260], ['diastol', 'TD diastolik', 'mmHg', 30, 160], ['nadi', 'Nadi', 'x/mnt', 25, 230], ['rr', 'Frek. napas', 'x/mnt', 6, 60],
  ['suhu', 'Suhu', '°C', 33, 43], ['spo2', 'SpO₂', '%', 70, 100], ['bb', 'Berat badan', 'kg', 20, 250], ['tb', 'Tinggi badan', 'cm', 100, 230], ['nyeri', 'Skala nyeri', '/10', 0, 10]];
const INB_F = [['bb', 'Berat badan', 'kg', 20, 250], ['smm', 'Massa otot rangka (SMM)', 'kg', 5, 120], ['bfm', 'Massa lemak (BFM)', 'kg', 0.5, 150], ['pbf', 'Persen lemak (PBF)', '%', 1, 70],
  ['imt', 'IMT', 'kg/m²', 10, 60], ['tbw', 'Total air tubuh (TBW)', 'L', 10, 110], ['ecw', 'Rasio ECW/TBW', '', 0.3, 0.5], ['vfl', 'Level lemak viseral', '', 1, 30],
  ['bmr', 'BMR', 'kkal', 600, 5000], ['skor', 'Skor InBody', '', 20, 120], ['pa', 'Phase angle', '°', 1, 15]];
const RUTE_F = ['Oral', 'Topikal', 'Injeksi IM', 'Injeksi IV', 'Injeksi SC', 'Inhalasi', 'Tetes mata/telinga', 'Sublingual', 'Rektal', 'Lainnya'];
const INSTR_STATUS = { TERKIRIM: ['p-warn', 'bi-send', 'Menunggu diterima'], DITERIMA: ['p-info', 'bi-check2', 'Diterima'], DIKERJAKAN: ['p-info', 'bi-activity', 'Sedang dilaksanakan'],
  DILAPORKAN: ['p-orange', 'bi-clipboard-check', 'Menunggu evaluasi'], REVISI: ['p-warn', 'bi-arrow-repeat', 'Instruksi direvisi'], SELESAI: ['p-ok', 'bi-check2-all', 'Selesai'], BATAL: ['p-mute', 'bi-x-circle', 'Dibatalkan'] };
const INSTR_PERAN = { FISIOTERAPIS: ['Fisioterapis', 'bi-activity', '#0E9F9A'], MASSEUR: ['Masseur', 'bi-droplet-half', '#14B8A6'], PSIKOLOG: ['Psikolog', 'bi-chat-heart', '#7C3AED'] };

function klinisCfg() { return V2().klinis || { nonmed: [], rute: RUTE_F, tindakan: {}, tujuan: {}, instruksiOn: false }; }
function instrList() { return V2().instruksi || []; }
function instrPill(s) { const x = INSTR_STATUS[s] || ['p-mute', 'bi-dot', s]; return pill(x[0], x[1], x[2]); }
function instrSesi(r) { return parseJSON(r.Pelaksanaan, []); }
function upsertInstr(rec) {
  if (!rec || !App.data.v2) return;
  const l = App.data.v2.instruksi || (App.data.v2.instruksi = []);
  const i = l.findIndex(x => x.ID === rec.ID);
  if (i > -1) l[i] = rec; else l.unshift(rec);
}
function numVal(v) { const n = Number(String(v).replace(',', '.')); return v === '' || v === null || v === undefined || !isFinite(n) ? '' : n; }

// ════════════════════════════════════════════════════════════
// FORM SOAP v2.3 (menggantikan versi v1.2)
// ════════════════════════════════════════════════════════════

function renderSoap(el) {
  const e = App.ui.editSoap || { atletId: '', soapId: '' };
  const cur = e.soapId ? byId('soap', e.soapId) : null;
  const draftKey = 'draftSoap_' + App.user.ID + '_' + (e.soapId || e.atletId || 'baru');
  const d = cur ? Object.assign({}, cur, { Resep: parseJSON(cur.Resep, []), TTV: parseJSON(cur.TTV, {}), InBody: parseJSON(cur.InBody, {}), NonMedikamentosa: parseJSON(cur.NonMedikamentosa, {}), Instruksi: [] })
    : store.get(draftKey, { Tanggal: todayISO(), Jam: nowTime(), JenisPemeriksaan: 'Rutin', Resep: [], TTV: {}, InBody: {}, NonMedikamentosa: {}, Instruksi: [] });
  ['TTV', 'InBody', 'NonMedikamentosa'].forEach(k => { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });
  if (!Array.isArray(d.Instruksi)) d.Instruksi = [];
  const hasDraft = !cur && store.get(draftKey, null);
  const recent = App.data.soap.filter(s => s.IDDokter === App.user.ID).sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt))).slice(0, 8);
  const k = klinisCfg(), nm = d.NonMedikamentosa || {}, nmSel = nm.items || [];
  const instrLama = cur ? instrList().filter(i => i.IDSOAP === cur.ID) : [];
  const adaInb = Object.keys(d.InBody || {}).length > 0;
  el.innerHTML = pageHead('Rekam Medis & SOAP', cur ? 'Ubah Pemeriksaan' : 'Pemeriksaan SOAP', 'Subjektif · Objektif · Asesmen · Plan. Tanda vital & InBody opsional. Instruksi tindakan langsung terkirim ke petugas terkait.',
    '<button class="btn btn-outline-x" onclick="goBack()"><i class="bi bi-arrow-left"></i> Kembali</button>') +
    (hasDraft ? '<div class="notice notice-info mb-3"><i class="bi bi-cloud-arrow-down"></i><div>Draf tersimpan otomatis dipulihkan. <a href="javascript:void(0)" onclick="store.del(\'' + draftKey + '\');renderSection(\'soap\')">Buang draf</a></div></div>' : '') +
    '<div class="row g-3"><div class="col-xl-8"><form id="soapForm" class="card-x card-pad" novalidate>' +
    '<div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="soapAtlet">Atlet <span class="req">*</span></label>' + (cur ? '<input class="form-control" value="' + esc(atletName(cur.IDAtlet)) + '" disabled><input type="hidden" id="soapAtlet" value="' + cur.IDAtlet + '">' : atletPicker('soapAtlet', e.atletId || d.IDAtlet, 'soapAtletChanged()')) + '</div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="soapTgl">Tanggal</label><input type="date" class="form-control" id="soapTgl" name="Tanggal" value="' + esc(d.Tanggal) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="soapJam">Jam</label><input type="time" class="form-control" id="soapJam" name="Jam" value="' + esc(d.Jam) + '"></div>' +
    '<div class="col-md-6"><label class="form-label">Jenis Pemeriksaan</label><select class="form-select" name="JenisPemeriksaan">' + ['Rutin', 'Triwulan', 'Cedera Akut', 'Kontrol Rehabilitasi', 'Pra-Kompetisi', 'Lainnya'].map(x => '<option ' + (d.JenisPemeriksaan === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
    '<div class="col-md-6" id="soapAtletInfo"></div></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">S</span> Subjektif <span class="req">*</span></div><textarea class="form-control" name="Subjektif" rows="3" maxlength="4000" placeholder="Keluhan utama, onset, mekanisme cedera, skala nyeri (VAS)…">' + esc(d.Subjektif) + '</textarea></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">O</span> Objektif</div>' +
    '<div class="sub-box mb-3"><div class="d-flex align-items-center gap-2 mb-2"><b class="small"><i class="bi bi-heart-pulse text-danger"></i> Tanda-Tanda Vital</b><span class="pill p-mute">opsional</span><span class="ms-auto small text-muted" id="ttvImt"></span></div>' +
    '<div class="ttv-grid">' + TTV_F.map(f => '<div><label class="form-label small mb-1" for="ttv_' + f[0] + '">' + f[1] + '</label><div class="input-group input-group-sm"><input class="form-control" id="ttv_' + f[0] + '" data-ttv="' + f[0] + '" inputmode="decimal" ' +
      'placeholder="' + f[3] + '–' + f[4] + '" value="' + esc(d.TTV[f[0]] === undefined ? '' : d.TTV[f[0]]) + '" oninput="ttvImt()"><span class="input-group-text">' + f[2] + '</span></div></div>').join('') + '</div></div>' +
    '<textarea class="form-control" name="Objektif" rows="3" maxlength="4000" placeholder="Inspeksi, palpasi, ROM, tes khusus…">' + esc(d.Objektif) + '</textarea>' +
    '<details class="acc-x mt-3" id="inbBox" ' + (adaInb ? 'open' : '') + '><summary><span class="no"><i class="bi bi-person-lines-fill"></i></span><span class="grow">Hasil Tes InBody <small class="text-muted fw-normal">(opsional)</small></span></summary><div class="acc-body">' +
    '<div class="row g-2 mb-2"><div class="col-6 col-md-4"><label class="form-label small mb-1">Tanggal tes</label><input type="date" class="form-control form-control-sm" data-inb="tgl" value="' + esc(d.InBody.tgl || '') + '" max="' + todayISO() + '"></div>' +
    '<div class="col-6 col-md-4"><label class="form-label small mb-1">Alat</label><input class="form-control form-control-sm" data-inb="alat" maxlength="40" placeholder="Mis. InBody 570" value="' + esc(d.InBody.alat || '') + '"></div></div>' +
    '<div class="ttv-grid">' + INB_F.map(f => '<div><label class="form-label small mb-1">' + f[1] + '</label><div class="input-group input-group-sm"><input class="form-control" data-inb="' + f[0] + '" inputmode="decimal" placeholder="' + f[3] + '–' + f[4] + '" value="' +
      esc(d.InBody[f[0]] === undefined ? '' : d.InBody[f[0]]) + '">' + (f[2] ? '<span class="input-group-text">' + f[2] + '</span>' : '') + '</div></div>').join('') + '</div>' +
    '<div class="form-text">Salin dari lembar hasil InBody. Bagian ini tidak wajib.</div></div></details></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">A</span> Asesmen / Diagnosis <span class="req">*</span></div><textarea class="form-control" name="Asesmen" rows="2" maxlength="2000" placeholder="Diagnosis kerja / banding">' + esc(d.Asesmen) + '</textarea></div>' +
    '<div class="form-section mb-4"><div class="form-section-title"><span class="soap-letter">P</span> Plan & Resep</div>' +
    '<div class="sub-box mb-3"><b class="small d-block mb-2"><i class="bi bi-capsule text-danger"></i> Medikamentosa (obat)</b><div id="resepRows"></div>' +
    '<button type="button" class="btn btn-sm btn-outline-x mt-1" onclick="addResepRow()"><i class="bi bi-plus"></i> Tambah obat</button></div>' +
    '<div class="sub-box mb-3"><b class="small d-block mb-2"><i class="bi bi-snow2 text-danger"></i> Non-medikamentosa</b><div class="chips" id="nonmedChips">' +
    (k.nonmed || []).map(x => '<label class="chip-check"><input type="checkbox" name="nonmed" value="' + esc(x) + '" ' + (nmSel.indexOf(x) > -1 ? 'checked' : '') + '><span>' + esc(x) + '</span></label>').join('') + '</div>' +
    '<div class="row g-2 mt-1"><div class="col-md-8"><textarea class="form-control form-control-sm" id="nonmedLain" rows="2" maxlength="1000" placeholder="Anjuran lain, mis. kompres es 15 menit tiap 2 jam, kruk 3 hari">' + esc(nm.lainnya || '') + '</textarea></div>' +
    '<div class="col-md-4"><input class="form-control form-control-sm" id="nonmedDurasi" maxlength="80" placeholder="Durasi, mis. 72 jam" value="' + esc(nm.durasi || '') + '"></div></div></div>' +
    (k.instruksiOn ? '<div class="sub-box"><div class="d-flex align-items-center gap-2 mb-2"><b class="small"><i class="bi bi-send-check text-danger"></i> Instruksi tindakan ke Fisioterapis · Masseur · Psikolog</b></div>' +
      (instrLama.length ? '<div class="d-flex flex-column gap-2 mb-2">' + instrLama.map(instrMiniHTML).join('') + '</div>' : '') +
      '<div id="instrRows" class="d-flex flex-column gap-2"></div>' +
      '<div class="d-flex flex-wrap gap-2 mt-2">' + Object.keys(INSTR_PERAN).map(p => '<button type="button" class="btn btn-sm btn-outline-x" onclick="addInstruksiRow({tujuan:\'' + p + '\'})"><i class="bi ' + INSTR_PERAN[p][1] + '"></i> + ' + INSTR_PERAN[p][0] + '</button>').join('') + '</div>' +
      '<div class="form-text"><i class="bi bi-arrow-repeat"></i> Petugas menerima instruksi di menu <b>Instruksi Dokter</b>, mencatat pelaksanaan, lalu mengirim laporan kembali kepada Anda untuk dievaluasi.</div></div>' : '') +
    '</div>' +
    '<div class="mb-3"><div class="form-section-title"><i class="bi bi-shield-check text-danger"></i> Status Kelaikan <span class="req">*</span></div><div class="status-pick" role="radiogroup">' +
    [['Fit', 'fit', 'Siap latihan & tanding penuh'], ['Fit with Restriction', 'res', 'Latihan dengan pembatasan'], ['Unfit', 'unfit', 'Istirahat / rehabilitasi']].map(s =>
      '<label><input type="radio" name="StatusKelaikan" value="' + s[0] + '" ' + (d.StatusKelaikan === s[0] ? 'checked' : '') + ' onchange="soapStatusChanged()"><span class="sp ' + s[1] + '"><b>' + (s[0] === 'Fit with Restriction' ? 'Fit – Restriksi' : s[0]) + '</b><small>' + s[2] + '</small></span></label>').join('') + '</div></div>' +
    '<div class="mb-3" id="restriksiWrap"><label class="form-label">Catatan Restriksi <span class="req">*</span></label><textarea class="form-control" name="CatatanRestriksi" rows="2" maxlength="1000" placeholder="Mis. tanpa latihan lompat 2 minggu, beban maks 60%">' + esc(d.CatatanRestriksi) + '</textarea></div>' +
    '<div class="mb-2"><label class="form-label">Rekomendasi untuk Pelatih</label><textarea class="form-control" name="Rekomendasi" rows="2" maxlength="1000" placeholder="Saran yang aman disampaikan ke pelatih (tanpa detail diagnosis)">' + esc(d.Rekomendasi) + '</textarea>' +
    '<div class="form-text"><i class="bi bi-envelope"></i> Pelatih hanya menerima status kelaikan, restriksi, dan rekomendasi — bukan diagnosis, tanda vital, InBody, atau resep.</div></div>' +
    '<div class="d-flex gap-2 justify-content-end border-top pt-3 mt-3 flex-wrap"><button type="button" class="btn btn-outline-x" onclick="goBack()">Batal</button>' +
    '<button type="submit" class="btn btn-red btn-lg"><i class="bi bi-send-check"></i> ' + (cur ? 'Simpan Perubahan' : 'Simpan & Kirim') + '</button></div></form></div>' +
    '<div class="col-xl-4 d-flex flex-column gap-3"><div class="card-x"><div class="card-head"><i class="bi bi-clock-history text-danger"></i><h2 class="card-title-x">Pemeriksaan Saya Terakhir</h2></div>' +
    (recent.length ? recent.map(s => '<div class="list-card clickable" role="button" tabindex="0" onclick="openProfil(\'' + s.IDAtlet + '\',\'medis\')"><div class="grow"><b>' + esc(atletName(s.IDAtlet)) + '</b><div class="small text-muted">' + fmtDate(s.Tanggal) + ' · ' + esc(s.Asesmen).substring(0, 40) + '</div></div>' + statusBadge(s.StatusKelaikan) + '</div>').join('')
      : '<div class="card-pad small text-muted">Belum ada pemeriksaan.</div>') + '</div>' +
    (k.instruksiOn ? '<div class="card-x card-pad"><b class="small d-block mb-1"><i class="bi bi-clipboard-check text-danger"></i> Menunggu evaluasi Anda</b>' +
      '<div class="stat-value" style="font-size:28px">' + instrList().filter(i => i.Status === 'DILAPORKAN' && i.IDDokter === App.user.ID).length + '</div>' +
      '<button class="btn btn-sm btn-outline-x mt-2" onclick="navigateTo(\'instruksi\')">Buka Instruksi & Evaluasi</button></div>' : '') + '</div></div>';

  (d.Resep && d.Resep.length ? d.Resep : [{}]).forEach(r => addResepRow(r));
  (d.Instruksi || []).forEach(x => addInstruksiRow(x));
  soapStatusChanged(); soapAtletChanged(); ttvImt();
  const form = $('#soapForm');
  const saveDraft = debounce(() => { if (!cur) store.set(draftKey, collectSoap()); }, 400);
  form.addEventListener('input', () => { App.ui.dirty = true; saveDraft(); });
  form.addEventListener('change', () => { App.ui.dirty = true; saveDraft(); });
  form.onsubmit = ev => { ev.preventDefault(); submitSoap(cur, draftKey); };
}
function ttvImt() {
  const bb = numVal(($('#ttv_bb') || {}).value), tb = numVal(($('#ttv_tb') || {}).value), box = $('#ttvImt');
  if (!box) return;
  box.innerHTML = bb && tb ? 'IMT <b>' + (Math.round(bb / Math.pow(tb / 100, 2) * 10) / 10) + '</b> kg/m²' : '';
}
function addResepRow(r) {
  r = r || {};
  const row = document.createElement('div');
  row.className = 'row g-2 mb-2 resep-row';
  const inp = (k, ph, cls, max) => '<div class="' + cls + '"><input class="form-control form-control-sm" data-k="' + k + '" placeholder="' + ph + '" maxlength="' + max + '" value="' + esc(r[k] || '') + '" aria-label="' + ph + '"></div>';
  row.innerHTML = inp('obat', 'Nama obat & kekuatan', 'col-md-4', 120) + inp('dosis', 'Dosis', 'col-4 col-md-2', 60) + inp('frekuensi', '3x1', 'col-4 col-md-2', 60) +
    '<div class="col-4 col-md-2"><select class="form-select form-select-sm" data-k="rute" aria-label="Rute"><option value="">Rute</option>' + RUTE_F.map(x => '<option ' + (r.rute === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
    inp('durasi', 'Lama, mis. 5 hari', 'col-6 col-md-2', 40) + inp('jumlah', 'Jumlah, mis. 15 tab', 'col-6 col-md-3', 40) + inp('catatan', 'Catatan (sesudah makan, dll.)', 'col-10 col-md-8', 160) +
    '<div class="col-2 col-md-1 text-end"><button type="button" class="icon-btn" onclick="this.closest(\'.resep-row\').remove()" aria-label="Hapus obat"><i class="bi bi-trash"></i></button></div>';
  $('#resepRows').appendChild(row);
}
function addInstruksiRow(x) {
  x = x || {};
  const box = $('#instrRows');
  if (!box) return;
  const card = document.createElement('div');
  card.className = 'instr-row';
  card.dataset.tujuan = x.tujuan || 'FISIOTERAPIS';
  box.appendChild(card);
  instrRowFill(card, x);
}
function instrRowFill(card, x) {
  const t = card.dataset.tujuan, p = INSTR_PERAN[t], k = klinisCfg();
  const staf = (App.data.staf || []).filter(s => s.Peran === t);
  const pilih = [].concat(x.tindakan || []);
  card.style.setProperty('--c', p[2]);
  card.innerHTML = '<div class="d-flex align-items-center gap-2 mb-2"><span class="lay-ic" style="--c:' + p[2] + '"><i class="bi ' + p[1] + '"></i></span><b>Instruksi ke ' + p[0] + '</b>' +
    '<select class="form-select form-select-sm ms-auto" style="max-width:150px" data-i="tujuan" aria-label="Tujuan" onchange="const c=this.closest(\'.instr-row\');c.dataset.tujuan=this.value;instrRowFill(c,instrRowData(c))">' +
    Object.keys(INSTR_PERAN).map(r => '<option value="' + r + '" ' + (r === t ? 'selected' : '') + '>' + INSTR_PERAN[r][0] + '</option>').join('') + '</select>' +
    '<button type="button" class="icon-btn" onclick="this.closest(\'.instr-row\').remove()" aria-label="Hapus instruksi"><i class="bi bi-trash"></i></button></div>' +
    '<div class="chips mb-2">' + ((k.tindakan || {})[t] || []).map(v => '<label class="chip-check"><input type="checkbox" data-i="tindakan" value="' + esc(v) + '" ' + (pilih.indexOf(v) > -1 ? 'checked' : '') + '><span>' + esc(v) + '</span></label>').join('') + '</div>' +
    '<textarea class="form-control form-control-sm mb-2" data-i="instruksi" rows="2" maxlength="1500" placeholder="' + (t === 'PSIKOLOG' ? 'Tujuan pendampingan, mis. kecemasan jelang tanding, fokus & self-talk' : 'Area, dosis tindakan, target, kontraindikasi. Mis. needling hamstring kanan, latihan eksentrik bertahap') + '">' + esc(x.instruksi || '') + '</textarea>' +
    '<div class="row g-2"><div class="col-md-5"><select class="form-select form-select-sm" data-i="idPetugas" aria-label="Petugas"><option value="">Semua ' + p[0].toLowerCase() + ' (siapa saja)</option>' +
    staf.map(s => '<option value="' + s.ID + '" ' + (x.idPetugas === s.ID ? 'selected' : '') + '>' + esc(s.Nama) + '</option>').join('') + '</select></div>' +
    '<div class="col-4 col-md-2"><div class="input-group input-group-sm"><input type="number" min="1" max="30" class="form-control" data-i="jumlahSesi" value="' + esc(x.jumlahSesi || 1) + '" aria-label="Jumlah sesi"><span class="input-group-text">sesi</span></div></div>' +
    '<div class="col-4 col-md-2"><select class="form-select form-select-sm" data-i="prioritas" aria-label="Prioritas"><option value="BIASA">Biasa</option><option value="SEGERA" ' + (x.prioritas === 'SEGERA' ? 'selected' : '') + '>Segera</option></select></div>' +
    '<div class="col-4 col-md-3"><input type="date" class="form-control form-control-sm" data-i="targetTanggal" value="' + esc(x.targetTanggal || '') + '" min="' + todayISO() + '" aria-label="Mulai paling lambat" title="Mulai paling lambat"></div></div>';
}
function instrRowData(card) {
  const v = k => { const e = $('[data-i="' + k + '"]', card); return e ? e.value.trim() : ''; };
  return { tujuan: card.dataset.tujuan, idPetugas: v('idPetugas'), tindakan: $$('[data-i="tindakan"]:checked', card).map(i => i.value), instruksi: v('instruksi'),
    jumlahSesi: Number(v('jumlahSesi')) || 1, prioritas: v('prioritas') || 'BIASA', targetTanggal: v('targetTanggal') };
}
function instrMiniHTML(r) {
  const p = INSTR_PERAN[r.PeranTujuan] || ['', 'bi-send', '#64748B'];
  return '<div class="list-card px-0 clickable" role="button" tabindex="0" onclick="instrDetail(\'' + r.ID + '\')"><span class="dot-k" style="background:' + p[2] + '"></span><div class="grow min-w-0"><b class="d-block text-truncate">' +
    esc(p[0]) + ' · ' + esc(r.Tindakan) + '</b><small class="text-muted">' + instrSesi(r).length + '/' + esc(r.JumlahSesi) + ' sesi' + (r.NamaPelaksana ? ' · ' + esc(r.NamaPelaksana) : r.NamaPetugasTujuan ? ' · untuk ' + esc(r.NamaPetugasTujuan) : '') +
    '</small></div>' + instrPill(r.Status) + '</div>';
}
function collectSoap() {
  const f = $('#soapForm');
  const fd = Object.fromEntries(new FormData(f).entries());
  delete fd.nonmed;
  fd.IDAtlet = $('#soapAtlet').value;
  fd.Resep = $$('.resep-row').map(r => { const o = {}; $$('[data-k]', r).forEach(i => o[i.dataset.k] = i.value.trim()); return o; }).filter(o => o.obat);
  fd.TTV = {}; $$('[data-ttv]').forEach(i => { const v = numVal(i.value); if (v !== '') fd.TTV[i.dataset.ttv] = v; });
  fd.InBody = {}; $$('[data-inb]').forEach(i => { const v = i.dataset.inb === 'tgl' || i.dataset.inb === 'alat' ? i.value.trim() : numVal(i.value); if (v !== '') fd.InBody[i.dataset.inb] = v; });
  fd.NonMedikamentosa = { items: $$('#nonmedChips input:checked').map(i => i.value), lainnya: ($('#nonmedLain') || {}).value || '', durasi: ($('#nonmedDurasi') || {}).value || '' };
  fd.Instruksi = $$('.instr-row').map(instrRowData);
  return fd;
}
function cekRentang(def, obj, judul) {
  for (const f of def) {
    const v = obj[f[0]];
    if (v === undefined || v === '') continue;
    if (v < f[3] || v > f[4]) return judul + ': ' + f[1] + ' di luar rentang wajar (' + f[3] + '–' + f[4] + (f[2] ? ' ' + f[2] : '') + ').';
  }
  return '';
}
function submitSoap(cur, draftKey) {
  const f = $('#soapForm'), d = collectSoap();
  if (!d.IDAtlet) return markInvalid($('#soapAtlet'), 'Pilih atlet.');
  if (!(d.Subjektif || '').trim()) return markInvalid(f.Subjektif, 'Keluhan subjektif wajib diisi.');
  const salahTtv = cekRentang(TTV_F, d.TTV, 'Tanda vital');
  if (salahTtv) { showToast('Periksa tanda vital', salahTtv, 'warning'); return; }
  if (d.TTV.sistol && d.TTV.diastol && d.TTV.diastol >= d.TTV.sistol) { showToast('Periksa tanda vital', 'TD diastolik harus lebih kecil dari sistolik.', 'warning'); return; }
  const salahInb = cekRentang(INB_F, d.InBody, 'InBody');
  if (salahInb) { $('#inbBox').open = true; showToast('Periksa hasil InBody', salahInb, 'warning'); return; }
  if (!(d.Asesmen || '').trim()) return markInvalid(f.Asesmen, 'Diagnosis/asesmen wajib diisi.');
  const kosong = d.Instruksi.findIndex(x => !x.tindakan.length);
  if (kosong > -1) { showToast('Lengkapi instruksi', 'Instruksi ke ' + INSTR_PERAN[d.Instruksi[kosong].tujuan][0] + ': pilih minimal satu tindakan, atau hapus instruksinya.', 'warning'); return; }
  if (!d.StatusKelaikan) { showToast('Lengkapi data', 'Pilih status kelaikan.', 'warning'); $('.status-pick input').focus(); return; }
  if (d.StatusKelaikan === 'Fit with Restriction' && !(d.CatatanRestriksi || '').trim()) return markInvalid(f.CatatanRestriksi, 'Catatan restriksi wajib untuk status ini.');
  App.ui.dirty = false;
  const a = byId('atlet', d.IDAtlet), prevAtlet = Object.assign({}, a);
  const rec = Object.assign({}, d, { ID: cur ? cur.ID : uid(), Resep: JSON.stringify(d.Resep), TTV: JSON.stringify(d.TTV), InBody: JSON.stringify(d.InBody),
    NonMedikamentosa: JSON.stringify(d.NonMedikamentosa), IDDokter: App.user.ID, NamaDokter: App.user.Nama, StatusTerbit: 'TERBIT' });
  delete rec.Instruksi;
  if (!cur || (d.Tanggal >= (a.TglKelaikan || ''))) upsertLocal('atlet', { ID: a.ID, StatusKelaikan: d.StatusKelaikan, CatatanKelaikan: d.CatatanRestriksi || d.Rekomendasi, TglKelaikan: d.Tanggal });
  openProfil(d.IDAtlet, 'medis');
  optimistic({ col: 'soap', rec: rec, call: 'saveSoap', args: [Object.assign({}, d, { ID: cur ? cur.ID : '' }), cur ? cur.UpdatedAt : ''],
    map: res => res.data.soap, after: res => { upsertLocal('atlet', res.data.atlet); (res.data.instruksi || []).forEach(upsertInstr); store.del(draftKey); },
    onFail: () => { upsertLocal('atlet', prevAtlet); rerender(); } }).catch(() => {});
}

// ── Tampilan riwayat SOAP v2.3 ──
function ttvChipsHTML(t) {
  const L = { sistol: 'TD', nadi: 'Nadi', rr: 'RR', suhu: 'Suhu', spo2: 'SpO₂', bb: 'BB', tb: 'TB', imt: 'IMT', nyeri: 'Nyeri' };
  const U = { nadi: 'x/mnt', rr: 'x/mnt', suhu: '°C', spo2: '%', bb: 'kg', tb: 'cm', imt: '', nyeri: '/10' };
  const out = [];
  if (t.sistol || t.diastol) out.push('<span class="vchip"><small>TD</small><b>' + esc(t.sistol || '-') + '/' + esc(t.diastol || '-') + '</b> mmHg</span>');
  Object.keys(L).filter(k => k !== 'sistol' && t[k] !== undefined && t[k] !== '').forEach(k => out.push('<span class="vchip"><small>' + L[k] + '</small><b>' + esc(t[k]) + '</b> ' + U[k] + '</span>'));
  return out.length ? '<div class="vchips">' + out.join('') + '</div>' : '';
}
function inbodyHTML(b) {
  const isi = INB_F.filter(f => b[f[0]] !== undefined && b[f[0]] !== '');
  if (!isi.length) return '';
  return '<div class="small text-muted mb-1">' + (b.tgl ? 'Tes ' + fmtDate(b.tgl) : '') + (b.alat ? ' · ' + esc(b.alat) : '') + '</div><div class="vchips">' +
    isi.map(f => '<span class="vchip"><small>' + esc(f[1].replace(/ \(.+\)/, '')) + '</small><b>' + esc(b[f[0]]) + '</b> ' + f[2] + '</span>').join('') + '</div>';
}
function resepHTML(resep) {
  return resep.length ? resep.map(r => '<div><i class="bi bi-capsule text-danger"></i> <b>' + esc(r.obat) + '</b> ' + esc(r.dosis || '') + (r.frekuensi ? ' · ' + esc(r.frekuensi) : '') +
    (r.rute ? ' · ' + esc(r.rute) : '') + (r.durasi ? ' · ' + esc(r.durasi) : '') + (r.jumlah ? ' · <span class="text-muted">' + esc(r.jumlah) + '</span>' : '') +
    (r.catatan ? ' <span class="text-muted">(' + esc(r.catatan) + ')</span>' : '') + '</div>').join('') : '';
}
function nonmedHTML(n) {
  if (!n || (!(n.items || []).length && !n.lainnya)) return '';
  return '<div class="d-flex flex-wrap gap-1 mt-1">' + (n.items || []).map(x => '<span class="pill p-navy">' + esc(x) + '</span>').join('') + '</div>' +
    (n.lainnya ? '<div class="small mt-1">' + esc(n.lainnya) + '</div>' : '') + (n.durasi ? '<div class="small text-muted">Durasi: ' + esc(n.durasi) + '</div>' : '');
}
function soapTimeline(list) {
  if (!list.length) return emptyState('bi-file-earmark-medical', 'Belum ada pemeriksaan', 'Catatan pemeriksaan dokter (SOAP) akan tampil di sini.');
  list = list.slice().sort((x, y) => (y.Tanggal + y.CreatedAt).localeCompare(x.Tanggal + x.CreatedAt));
  const L = t => '<span class="soap-letter" style="width:22px;height:22px;font-size:13px">' + t + '</span>';
  return '<ul class="timeline">' + list.map(s => {
    const cls = s.StatusKelaikan === 'Unfit' ? 't-red' : s.StatusKelaikan === 'Fit with Restriction' ? 't-amber' : '';
    if (s.Ringkasan) return '<li class="' + cls + '"><div class="t-time">' + fmtDate(s.Tanggal, true) + ' · ' + esc(s.JenisPemeriksaan || '') + '</div><div class="card-x card-pad mt-1 py-3"><div class="d-flex gap-2 align-items-center flex-wrap">' + statusBadge(s.StatusKelaikan) +
      '<span class="small text-muted">oleh ' + esc(s.NamaDokter) + '</span><span class="badge-x b-lock ms-auto"><i class="bi bi-lock"></i>Ringkasan</span></div>' + (s.CatatanRestriksi ? '<div class="small mt-2"><b>Restriksi:</b> ' + esc(s.CatatanRestriksi) + '</div>' : '') +
      (s.Rekomendasi ? '<div class="small mt-1"><b>Rekomendasi:</b> ' + esc(s.Rekomendasi) + '</div>' : '') + '</div></li>';
    const resep = parseJSON(s.Resep, []), ttv = parseJSON(s.TTV, {}), inb = parseJSON(s.InBody, {}), nm = parseJSON(s.NonMedikamentosa, {});
    const ins = instrList().filter(i => i.IDSOAP === s.ID);
    const mine = is('DOKTER') && s.IDDokter === App.user.ID;
    const plan = resepHTML(resep) + nonmedHTML(nm) + (ins.length ? '<div class="mt-2 d-flex flex-column">' + ins.map(instrMiniHTML).join('') + '</div>' : '');
    return '<li class="' + cls + '"><div class="t-time">' + fmtDate(s.Tanggal, true) + (s.Jam ? ' · ' + esc(s.Jam) : '') + ' · ' + esc(s.JenisPemeriksaan || '') + (s._pending ? ' · <span class="badge-x b-pend">Menyimpan…</span>' : '') + '</div>' +
      '<div class="card-x card-pad mt-1 py-3"><div class="d-flex gap-2 align-items-center flex-wrap mb-2">' + statusBadge(s.StatusKelaikan) + '<span class="small text-muted">' + esc(s.NamaDokter) + '</span>' +
      (s.EmailTerkirim ? '<span class="badge-x b-info no-dot"><i class="bi bi-envelope-check"></i>Terkirim ke pelatih</span>' : '') + (s.NoSurat ? '<span class="badge-x b-navy no-dot">' + esc(s.NoSurat) + '</span>' : '') +
      '<div class="ms-auto d-flex gap-1">' + (is('DOKTER', 'SUPERADMIN') && !s._pending ? '<button class="btn btn-sm btn-outline-x" onclick="suratSehat(\'' + s.ID + '\', this)"><i class="bi bi-file-earmark-pdf"></i> Surat Sehat</button>' : '') +
      (mine && !s._pending ? '<button class="btn btn-sm btn-outline-x" onclick="openSoap(\'' + s.IDAtlet + '\', \'' + s.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>' : '') + '</div></div>' +
      '<dl class="kv small"><dt>' + L('S') + ' Subjektif</dt><dd class="pre">' + esc(s.Subjektif || '-') + '</dd>' +
      '<dt>' + L('O') + ' Objektif</dt><dd>' + ttvChipsHTML(ttv) + '<div class="pre">' + esc(s.Objektif || (Object.keys(ttv).length ? '' : '-')) + '</div>' + (Object.keys(inb).length ? '<div class="mt-1"><b class="small">InBody</b>' + inbodyHTML(inb) + '</div>' : '') + '</dd>' +
      '<dt>' + L('A') + ' Asesmen</dt><dd class="pre"><b>' + esc(s.Asesmen || '-') + '</b></dd>' +
      '<dt>' + L('P') + ' Rencana</dt><dd>' + (plan || '-') + '</dd>' +
      (s.CatatanRestriksi ? '<dt>Restriksi</dt><dd>' + esc(s.CatatanRestriksi) + '</dd>' : '') + (s.Rekomendasi ? '<dt>Rekomendasi</dt><dd>' + esc(s.Rekomendasi) + '</dd>' : '') + '</dl></div></li>';
  }).join('') + '</ul>';
}

// ════════════════════════════════════════════════════════════
// INSTRUKSI DOKTER & EVALUASI
// ════════════════════════════════════════════════════════════

function instrPetugasSaya() { return !!INSTR_PERAN[role()]; }
function instrBisaAmbil(r) { return (is('SUPERADMIN') || r.PeranTujuan === role()) && ['TERKIRIM', 'REVISI'].indexOf(r.Status) > -1 && (!r.IDPetugasTujuan || r.IDPetugasTujuan === App.user.ID || is('SUPERADMIN')); }
function instrSayaPelaksana(r) { return (is('SUPERADMIN') || r.PeranTujuan === role()) && (!r.IDPelaksana || r.IDPelaksana === App.user.ID || is('SUPERADMIN')); }
function renderInstruksi(el) {
  if (!klinisCfg().instruksiOn) { el.innerHTML = emptyState('bi-send-check', 'Fitur belum aktif', 'Instruksi tindakan sedang dinonaktifkan oleh pengelola.'); return; }
  const all = instrList(), dok = is('DOKTER', 'SUPERADMIN'), atl = is('ATLET');
  let tabs;
  if (atl) tabs = [['aktif', 'Berjalan', r => ['SELESAI', 'BATAL'].indexOf(r.Status) < 0], ['selesai', 'Selesai', r => ['SELESAI', 'BATAL'].indexOf(r.Status) > -1]];
  else if (dok) tabs = [['evaluasi', 'Menunggu evaluasi', r => r.Status === 'DILAPORKAN' && (is('SUPERADMIN') || !App.ui.instrSaya || r.IDDokter === App.user.ID)],
    ['berjalan', 'Berjalan', r => ['TERKIRIM', 'DITERIMA', 'DIKERJAKAN', 'REVISI'].indexOf(r.Status) > -1 && (is('SUPERADMIN') || !App.ui.instrSaya || r.IDDokter === App.user.ID)],
    ['selesai', 'Selesai', r => ['SELESAI', 'BATAL'].indexOf(r.Status) > -1 && (is('SUPERADMIN') || !App.ui.instrSaya || r.IDDokter === App.user.ID)]];
  else tabs = [['masuk', 'Masuk', r => instrBisaAmbil(r)], ['dikerjakan', 'Sedang dikerjakan', r => ['DITERIMA', 'DIKERJAKAN'].indexOf(r.Status) > -1 && (r.IDPelaksana === App.user.ID || (!r.IDPelaksana && r.PeranTujuan === role()))],
    ['dilaporkan', 'Menunggu evaluasi', r => r.Status === 'DILAPORKAN'], ['selesai', 'Selesai', r => ['SELESAI', 'BATAL'].indexOf(r.Status) > -1]];
  if (App.ui.instrSaya === undefined) App.ui.instrSaya = is('DOKTER');
  if (!tabs.some(t => t[0] === App.ui.instrTab)) App.ui.instrTab = tabs[0][0];
  const tab = tabs.find(t => t[0] === App.ui.instrTab);
  const q = (App.ui.instrQ || '').toLowerCase();
  const rows = all.filter(tab[2]).filter(r => !q || (r.NamaAtlet + ' ' + r.Cabor + ' ' + r.Tindakan).toLowerCase().indexOf(q) > -1)
    .sort((a, b) => (a.Prioritas === 'SEGERA' ? 0 : 1) - (b.Prioritas === 'SEGERA' ? 0 : 1) || String(b.UpdatedAt).localeCompare(String(a.UpdatedAt)));
  el.innerHTML = pageHead('Layanan Klinis', atl ? 'Rencana Tindakan Saya' : dok ? 'Instruksi & Evaluasi' : 'Instruksi Dokter',
    atl ? 'Tindakan yang direncanakan dokter untuk Anda dan perkembangannya.' : dok ? 'Pantau instruksi yang Anda kirim dan evaluasi laporan pelaksanaan dari fisioterapis, masseur, dan psikolog.'
      : 'Terima instruksi dokter, catat setiap sesi pelaksanaan, lalu kirim laporan kembali ke dokter untuk dievaluasi.',
    is('DOKTER') ? '<button class="btn btn-red" onclick="openSoap()"><i class="bi bi-plus-lg"></i> Pemeriksaan & Instruksi Baru</button>' : '') +
    '<div class="card-x"><div class="tabs-x px-3">' + tabs.map(t => { const n = all.filter(t[2]).length;
      return '<button class="' + (t[0] === App.ui.instrTab ? 'active' : '') + '" onclick="App.ui.instrTab=\'' + t[0] + '\';renderSection(\'instruksi\')">' + esc(t[1]) + (n ? ' <span class="pill ' + (t[0] === 'evaluasi' || t[0] === 'masuk' ? 'p-orange' : 'p-mute') + ' ms-1">' + n + '</span>' : '') + '</button>'; }).join('') + '</div>' +
    '<div class="card-pad"><div class="d-flex flex-wrap gap-2 align-items-center mb-3"><input class="form-control" style="max-width:320px" placeholder="Cari atlet, cabor, tindakan…" value="' + esc(App.ui.instrQ || '') + '" oninput="App.ui.instrQ=this.value;instrDaftar()">' +
    (is('DOKTER') ? '<div class="form-check form-switch ms-md-auto"><input class="form-check-input" type="checkbox" id="instrSaya" ' + (App.ui.instrSaya ? 'checked' : '') + ' onchange="App.ui.instrSaya=this.checked;renderSection(\'instruksi\')"><label class="form-check-label small" for="instrSaya">Hanya instruksi saya</label></div>' : '') + '</div>' +
    '<div id="instrDaftar" class="d-flex flex-column gap-2">' + instrDaftarHTML(rows) + '</div></div></div>';
}
function instrDaftar() { renderSection('instruksi'); const i = $('#section-instruksi input.form-control'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
function instrDaftarHTML(rows) {
  if (!rows.length) return emptyState('bi-inbox', 'Tidak ada instruksi', is('ATLET') ? 'Rencana tindakan dari dokter akan tampil di sini.' : 'Instruksi pada tab ini akan tampil di sini.');
  return rows.map(instrKartuHTML).join('');
}
function instrKartuHTML(r) {
  const p = INSTR_PERAN[r.PeranTujuan] || ['-', 'bi-send', '#64748B'], sesi = instrSesi(r), total = Number(r.JumlahSesi) || 1;
  const pct = Math.min(100, Math.round(sesi.length / total * 100));
  const btn = [];
  if (!is('ATLET')) {
    if (instrBisaAmbil(r)) btn.push('<button class="btn btn-sm btn-navy" onclick="instrAksi(\'' + r.ID + '\',\'TERIMA\',this)"><i class="bi bi-check2"></i> Terima</button>');
    if (['DITERIMA', 'DIKERJAKAN'].indexOf(r.Status) > -1 && instrSayaPelaksana(r) && r.PeranTujuan === role()) btn.push('<button class="btn btn-sm btn-orange" onclick="instrCatat(\'' + r.ID + '\')"><i class="bi bi-plus-lg"></i> Catat Sesi</button>');
    if (r.Status === 'DIKERJAKAN' && instrSayaPelaksana(r) && r.PeranTujuan === role()) btn.push('<button class="btn btn-sm btn-success-x" onclick="instrLapor(\'' + r.ID + '\')"><i class="bi bi-send"></i> Lapor ke Dokter</button>');
    if (r.Status === 'DILAPORKAN' && is('DOKTER', 'SUPERADMIN')) btn.push('<button class="btn btn-sm btn-red" onclick="instrEvaluasi(\'' + r.ID + '\')"><i class="bi bi-clipboard-check"></i> Evaluasi</button>');
  }
  btn.push('<button class="btn btn-sm btn-ghost" onclick="instrDetail(\'' + r.ID + '\')"><i class="bi bi-eye"></i> Detail</button>');
  return '<div class="ant-card ' + (r.Prioritas === 'SEGERA' && ['SELESAI', 'BATAL'].indexOf(r.Status) < 0 ? 'segera' : '') + '" style="--c:' + p[2] + '">' +
    '<div class="d-flex align-items-start gap-3 flex-wrap"><div class="ant-no"><i class="bi ' + p[1] + '"></i></div><div class="grow min-w-0">' +
    '<div class="d-flex align-items-center gap-2 flex-wrap"><b>' + esc(r.NamaAtlet) + '</b><span class="pill p-mute">' + esc(r.Cabor || '-') + '</span>' +
    (r.Prioritas === 'SEGERA' ? '<span class="pill p-bad"><i class="bi bi-exclamation-triangle"></i>Segera</span>' : '') +
    (String(r.ID).indexOf('LM-') === 0 ? '<span class="pill p-mute" title="Dipindahkan dari aplikasi lama"><i class="bi bi-box-arrow-in-down"></i>Data aplikasi lama</span>' : '') + '</div>' +
    '<div class="small"><span style="color:' + p[2] + ';font-weight:700">' + esc(p[0]) + '</span> · ' + esc(r.Tindakan) + '</div>' +
    '<div class="small text-muted">dr. ' + esc(r.NamaDokter).replace(/^dr\.?\s*/i, '') + ' · ' + fmtDate(r.Tanggal) + (r.TargetTanggal ? ' · mulai ≤ ' + fmtDate(r.TargetTanggal) : '') +
    (r.NamaPelaksana ? ' · dilaksanakan ' + esc(r.NamaPelaksana) : r.NamaPetugasTujuan ? ' · untuk ' + esc(r.NamaPetugasTujuan) : '') + '</div>' +
    (r.Instruksi && !is('ATLET') ? '<div class="small mt-1 text-truncate-2"><i class="bi bi-chat-left-text"></i> ' + esc(r.Instruksi) + '</div>' : '') +
    '<div class="d-flex align-items-center gap-2 mt-2"><div class="prog grow" style="max-width:220px"><span style="width:' + pct + '%"></span></div><small class="text-muted">' + sesi.length + '/' + total + ' sesi</small></div></div>' +
    '<div class="d-flex flex-column align-items-end gap-2">' + instrPill(r.Status) + '<div class="d-flex gap-1 flex-wrap justify-content-end">' + btn.join('') + '</div></div></div></div>';
}
function instrDetail(id) {
  const r = instrList().find(x => x.ID === id);
  if (!r) return;
  const p = INSTR_PERAN[r.PeranTujuan] || ['-'], sesi = instrSesi(r), riw = parseJSON(r.Riwayat, []);
  const psi = r.PeranTujuan === 'PSIKOLOG';
  openModal('Instruksi ' + p[0] + ' · ' + r.NamaAtlet, '<div class="d-flex flex-wrap gap-2 mb-3">' + instrPill(r.Status) + (r.Prioritas === 'SEGERA' ? pill('p-bad', 'bi-exclamation-triangle', 'Segera') : '') +
    '<span class="pill p-mute">' + sesi.length + '/' + esc(r.JumlahSesi) + ' sesi</span></div>' +
    '<dl class="kv small"><dt>Atlet</dt><dd>' + esc(r.NamaAtlet) + ' · ' + esc(r.Cabor || '-') + '</dd><dt>Dokter</dt><dd>' + esc(r.NamaDokter) + ' · ' + fmtDate(r.Tanggal, true) + '</dd>' +
    '<dt>Tindakan</dt><dd><b>' + esc(r.Tindakan) + '</b></dd>' + (r.Indikasi ? '<dt>Indikasi</dt><dd>' + esc(r.Indikasi) + '</dd>' : '') +
    (r.Instruksi ? '<dt>Instruksi</dt><dd class="pre">' + esc(r.Instruksi) + '</dd>' : '') + (r.TargetTanggal ? '<dt>Mulai paling lambat</dt><dd>' + fmtDate(r.TargetTanggal, true) + '</dd>' : '') +
    '<dt>Petugas</dt><dd>' + esc(r.NamaPelaksana || r.NamaPetugasTujuan || 'Semua ' + String(p[0]).toLowerCase()) + '</dd></dl>' +
    '<h3 class="card-title-x mt-3 mb-2" style="font-size:15px">Pelaksanaan</h3>' +
    (sesi.length ? '<div class="table-wrap" style="max-height:none"><table class="table-x"><thead><tr><th>Tanggal</th><th>Tindakan</th>' + (psi ? '' : '<th>Nyeri</th>') + '<th>Respon</th><th>' + (psi ? 'Ringkasan' : 'Catatan') + '</th></tr></thead><tbody>' +
      sesi.map(s => '<tr><td class="mono">' + fmtDate(s.tgl) + (s.jamMulai ? '<div class="small text-muted">' + esc(s.jamMulai) + (s.jamSelesai ? '–' + esc(s.jamSelesai) : '') + '</div>' : '') + '</td><td>' + esc(s.tindakan) +
        (s.durasi ? '<div class="small text-muted">' + esc(s.durasi) + ' menit</div>' : '') + (s.idTerapi ? '<div class="small"><i class="bi bi-link-45deg"></i> catatan terapi</div>' : '') + '</td>' +
        (psi ? '' : '<td>' + (s.nyeriSebelum !== '' && s.nyeriSebelum !== undefined ? esc(s.nyeriSebelum) + ' → ' + esc(s.nyeriSesudah) : '-') + '</td>') + '<td>' + esc(s.respon || '-') + '</td><td class="small">' + esc(s.catatan || '') +
        (s.oleh ? '<div class="text-muted">' + esc(s.oleh) + '</div>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="small text-muted">Belum ada sesi yang dicatat.</p>') +
    (r.Laporan ? '<div class="sens-box small mt-3"><b><i class="bi bi-send"></i> Laporan ke dokter</b> · ' + fmtDateTime(r.TglLapor) + '<div class="pre mt-1">' + esc(r.Laporan) + '</div></div>' : '') +
    (r.Evaluasi ? '<div class="notice notice-info small mt-3 mb-0"><i class="bi bi-clipboard-check"></i><div><b>Evaluasi dokter</b><div class="pre">' + esc(r.Evaluasi) + '</div></div></div>' : '') +
    (riw.length ? '<details class="acc-x mt-3"><summary><span class="no"><i class="bi bi-clock-history"></i></span><span class="grow">Riwayat alur (' + riw.length + ')</span></summary><div class="acc-body"><ul class="timeline">' +
      riw.slice().reverse().map(h => '<li><div class="t-time">' + fmtDateTime(h.t) + '</div><div class="small"><b>' + esc(h.aksi) + '</b> · ' + esc(h.oleh) + (h.catatan ? '<div class="text-muted">' + esc(h.catatan) + '</div>' : '') + '</div></li>').join('') +
      '</ul></div></details>' : ''),
    (is('SUPERADMIN') || (is('DOKTER') && r.IDDokter === App.user.ID)) && ['SELESAI', 'BATAL'].indexOf(r.Status) < 0 ? '<button class="btn btn-danger-soft me-auto" onclick="instrBatal(\'' + r.ID + '\')"><i class="bi bi-x-circle"></i> Batalkan</button><button class="btn btn-navy" data-bs-dismiss="modal">Tutup</button>' : '', 'lg');
}
function instrKirim(id, aksi, data, btn) {
  if (btn) btnBusy(btn, true, '…');
  return apiT('prosesInstruksi', id, aksi, data || {}).then(r => {
    upsertInstr(r.data.instruksi);
    if (r.data.terapi) upsertLocal('terapi', r.data.terapi);
    const q = App.data.v2.antrean || {};
    if (aksi === 'TERIMA' && q.instruksi) q.instruksi--;
    if (aksi === 'EVALUASI' && q.instruksi && is('DOKTER')) q.instruksi--;
    closeModal(); rerender(); renderNavigation();
    showToast('Tersimpan', r.message, 'success');
    return r;
  }).catch(e => {
    if (btn) btnBusy(btn, false);
    if (aksi === 'CATAT' && isNetErr(e) && subOk('sub.offline')) {
      enqueue('prosesInstruksiAntre', { id: id, aksi: aksi, data: data });
      closeModal(); showToast('Tersimpan di perangkat', 'Sinyal lemah. Sesi dikirim otomatis saat koneksi kembali.', 'info');
      return;
    }
    showToast('Gagal', e.message, 'danger');
    throw e;
  });
}
function instrAksi(id, aksi, btn) { instrKirim(id, aksi, {}, btn).catch(() => {}); }
function instrCatat(id) {
  const r = instrList().find(x => x.ID === id), psi = r.PeranTujuan === 'PSIKOLOG';
  const opsi = ((klinisCfg().tindakan || {})[r.PeranTujuan] || []), dipilih = String(r.Tindakan).split(',').map(s => s.trim());
  const terapiOk = is('FISIOTERAPIS', 'MASSEUR') && modOk('mod.terapi');
  openModal('Catat Sesi ' + (instrSesi(r).length + 1) + ' dari ' + r.JumlahSesi + ' · ' + r.NamaAtlet, '<form id="icF" class="row g-3" novalidate>' +
    '<div class="col-12 small text-muted"><b>Instruksi:</b> ' + esc(r.Tindakan) + (r.Instruksi ? ' — ' + esc(r.Instruksi) : '') + '</div>' +
    '<div class="col-6 col-md-4"><label class="form-label">Tanggal</label><input type="date" class="form-control" name="tgl" value="' + todayISO() + '" max="' + todayISO() + '"></div>' +
    '<div class="col-3 col-md-2"><label class="form-label">Mulai</label><input type="time" class="form-control" name="jamMulai" value="' + nowTime() + '"></div>' +
    '<div class="col-3 col-md-2"><label class="form-label">Selesai</label><input type="time" class="form-control" name="jamSelesai"></div>' +
    '<div class="col-md-4"><label class="form-label">Durasi</label><div class="input-group"><input type="number" min="0" max="480" class="form-control" name="durasi" placeholder="30"><span class="input-group-text">menit</span></div></div>' +
    '<div class="col-12"><label class="form-label">Tindakan yang dilakukan <span class="req">*</span></label><div class="chips">' + opsi.concat(dipilih.filter(x => opsi.indexOf(x) < 0)).map(v =>
      '<label class="chip-check"><input type="checkbox" name="tindakan" value="' + esc(v) + '" ' + (dipilih.indexOf(v) > -1 ? 'checked' : '') + '><span>' + esc(v) + '</span></label>').join('') + '</div></div>' +
    (psi ? '' : '<div class="col-6"><label class="form-label">Nyeri sebelum (0–10)</label><input type="number" min="0" max="10" class="form-control" name="nyeriSebelum"></div>' +
      '<div class="col-6"><label class="form-label">Nyeri sesudah (0–10)</label><input type="number" min="0" max="10" class="form-control" name="nyeriSesudah"></div>') +
    '<div class="col-12"><label class="form-label">Respon atlet</label><div class="seg2" id="icRespon">' + ['Membaik', 'Tetap', 'Memburuk'].map((x, i) => '<button type="button" class="' + (i === 0 ? 'active' : '') + '" data-v="' + x + '" onclick="$$(\'#icRespon button\').forEach(b=>b.classList.toggle(\'active\',b===this))">' + x + '</button>').join('') + '</div></div>' +
    '<div class="col-12"><label class="form-label">' + (psi ? 'Ringkasan untuk dokter <small class="text-muted">(non-rahasia — catatan konseling lengkap tetap di modul Psikologi)</small>' : 'Catatan perkembangan') + '</label>' +
    '<textarea class="form-control" name="catatan" rows="3" maxlength="' + (psi ? 600 : 1000) + '" placeholder="' + (psi ? 'Mis. teknik napas & self-talk diajarkan, atlet lebih tenang' : 'Mis. ROM membaik, nyeri berkurang saat ekstensi') + '"></textarea></div>' +
    (terapiOk ? '<div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" id="icTerapi" checked><label class="form-check-label" for="icTerapi">Simpan juga ke <b>riwayat terapi atlet</b> (bisa dilengkapi body map nanti)</label></div></div>' : '') + '</form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnIc"><i class="bi bi-check2-circle"></i> Simpan Sesi</button>', 'lg');
  $('#btnIc').onclick = () => {
    const f = $('#icF'), d = Object.fromEntries(new FormData(f).entries());
    d.tindakan = $$('#icF input[name="tindakan"]:checked').map(i => i.value);
    if (!d.tindakan.length) { showToast('Pilih tindakan', 'Centang minimal satu tindakan yang dilakukan.', 'warning'); return; }
    if (d.jamSelesai && d.jamMulai && d.jamSelesai <= d.jamMulai) return markInvalid(f.jamSelesai, 'Jam selesai harus setelah jam mulai.');
    d.respon = ($('#icRespon button.active') || {}).dataset.v || '';
    d.simpanTerapi = !!($('#icTerapi') && $('#icTerapi').checked);
    d.idLokal = uid();
    instrKirim(id, 'CATAT', d, $('#btnIc')).catch(() => {});
  };
}
function instrLapor(id) {
  const r = instrList().find(x => x.ID === id), sesi = instrSesi(r);
  const awal = sesi.length + ' sesi dilaksanakan (' + sesi.map(s => fmtDate(s.tgl)).join(', ') + ').' + (sesi.length && sesi[sesi.length - 1].respon ? ' Respon terakhir: ' + sesi[sesi.length - 1].respon.toLowerCase() + '.' : '');
  openModal('Laporan ke Dokter · ' + r.NamaAtlet, '<p class="small text-muted">Laporan dikirim ke <b>' + esc(r.NamaDokter) + '</b>. Dokter akan menutup, melanjutkan, atau merevisi instruksi.</p>' +
    '<label class="form-label" for="ilTeks">Ringkasan hasil pelaksanaan <span class="req">*</span></label><textarea class="form-control" id="ilTeks" rows="5" maxlength="2000">' + esc(awal + ' ') + '</textarea>' +
    (sesi.length < Number(r.JumlahSesi) ? '<div class="notice notice-amber small mt-2 mb-0"><i class="bi bi-info-circle"></i> Baru ' + sesi.length + ' dari ' + esc(r.JumlahSesi) + ' sesi. Laporan tetap dapat dikirim bila tindakan dihentikan lebih awal — jelaskan alasannya.</div>' : ''),
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-success-x" id="btnIl"><i class="bi bi-send"></i> Kirim Laporan</button>');
  $('#btnIl').onclick = () => { const t = $('#ilTeks').value.trim(); if (t.length < 5) return markInvalid($('#ilTeks'), 'Tulis ringkasan hasil.');
    instrKirim(id, 'LAPOR', { laporan: t }, $('#btnIl')).catch(() => {}); };
}
function instrEvaluasi(id) {
  const r = instrList().find(x => x.ID === id), opsi = ((klinisCfg().tindakan || {})[r.PeranTujuan] || []);
  App.ui.evKep = 'SELESAI';
  openModal('Evaluasi · ' + r.NamaAtlet, '<div class="sens-box small mb-3"><b>Laporan ' + esc(r.NamaPelaksana || '') + '</b> · ' + fmtDateTime(r.TglLapor) + '<div class="pre mt-1">' + esc(r.Laporan) + '</div>' +
    '<a href="javascript:void(0)" class="small" onclick="instrDetail(\'' + r.ID + '\')">Lihat rincian sesi</a></div>' +
    '<label class="form-label">Keputusan</label><div class="seg2 mb-3" id="evKep">' + [['SELESAI', 'Selesai', 'bi-check2-all'], ['LANJUT', 'Lanjutkan', 'bi-arrow-right-circle'], ['REVISI', 'Revisi instruksi', 'bi-pencil']].map((k, i) =>
      '<button type="button" class="' + (i === 0 ? 'active' : '') + '" data-v="' + k[0] + '" onclick="evPilih(this)"><i class="bi ' + k[2] + '"></i> ' + k[1] + '</button>').join('') + '</div>' +
    '<label class="form-label" for="evTeks">Catatan evaluasi <span class="req">*</span></label><textarea class="form-control mb-3" id="evTeks" rows="3" maxlength="1500" placeholder="Mis. nyeri hilang, boleh kembali latihan penuh"></textarea>' +
    '<div id="evLanjut" hidden><div class="row g-2"><div class="col-md-4"><label class="form-label" for="evSesi" id="evSesiLbl">Tambah sesi</label><input type="number" min="0" max="30" class="form-control" id="evSesi" value="1"></div>' +
    '<div class="col-md-8"><label class="form-label" for="evInstr" id="evInstrLbl">Instruksi tambahan</label><textarea class="form-control" id="evInstr" rows="2" maxlength="1500"></textarea></div></div>' +
    '<div class="chips mt-2" id="evTind" hidden>' + opsi.map(v => '<label class="chip-check"><input type="checkbox" value="' + esc(v) + '" ' + (String(r.Tindakan).indexOf(v) > -1 ? 'checked' : '') + '><span>' + esc(v) + '</span></label>').join('') + '</div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnEv"><i class="bi bi-clipboard-check"></i> Simpan Evaluasi</button>', 'lg');
  $('#btnEv').onclick = () => {
    const kep = App.ui.evKep, ev = $('#evTeks').value.trim();
    if (ev.length < 3) return markInvalid($('#evTeks'), 'Tulis catatan evaluasi.');
    const d = { keputusan: kep, evaluasi: ev, tambahSesi: Number($('#evSesi').value) || 0, instruksi: $('#evInstr').value.trim(), tindakan: $$('#evTind input:checked').map(i => i.value) };
    if (kep === 'REVISI' && d.instruksi.length < 3) return markInvalid($('#evInstr'), 'Tulis instruksi revisi.');
    instrKirim(id, 'EVALUASI', d, $('#btnEv')).catch(() => {});
  };
}
function evPilih(b) {
  $$('#evKep button').forEach(x => x.classList.toggle('active', x === b));
  const k = App.ui.evKep = b.dataset.v;
  $('#evLanjut').hidden = k === 'SELESAI';
  $('#evTind').hidden = k !== 'REVISI';
  $('#evSesiLbl').textContent = k === 'REVISI' ? 'Jumlah sesi baru' : 'Tambah sesi';
  $('#evInstrLbl').innerHTML = k === 'REVISI' ? 'Instruksi revisi <span class="req">*</span>' : 'Instruksi tambahan (opsional)';
}
function instrBatal(id) {
  openModal('Batalkan Instruksi', '<label class="form-label" for="ibAlasan">Alasan pembatalan <span class="req">*</span></label><textarea class="form-control" id="ibAlasan" rows="2" maxlength="300"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Kembali</button><button class="btn btn-red" id="btnIb">Batalkan Instruksi</button>');
  $('#btnIb').onclick = () => { const a = $('#ibAlasan').value.trim(); if (a.length < 3) return markInvalid($('#ibAlasan'), 'Alasan wajib diisi.'); instrKirim(id, 'BATAL', { alasan: a }, $('#btnIb')).catch(() => {}); };
}

// ════════════════════════════════════════════════════════════
// JADWAL PIKET MEDIS MINGGUAN (dokter · fisio · masseur · psikolog)
// Disusun setiap hari Minggu untuk minggu berikutnya
// ════════════════════════════════════════════════════════════

const PIKET_PERAN = { 'Fisioterapi': ['FISIOTERAPIS', 'MASSEUR'], 'Massage': ['MASSEUR', 'FISIOTERAPIS'], 'Recovery': ['FISIOTERAPIS', 'MASSEUR'], 'Rehabilitasi': ['FISIOTERAPIS', 'MASSEUR'],
  'Pemeriksaan Dokter': ['DOKTER'], 'Konseling Psikologi': ['PSIKOLOG'] };
const PIKET_KAT = [['SEMUA', 'Semua layanan'], ['DOKTER', 'Dokter'], ['FISIO', 'Fisioterapi & Massage'], ['PSIKOLOG', 'Psikolog']];
function piketKat(l) { return l === 'Pemeriksaan Dokter' ? 'DOKTER' : l === 'Konseling Psikologi' ? 'PSIKOLOG' : 'FISIO'; }
function jfCanEdit() { return is('SUPERADMIN', 'FISIOTERAPIS', 'DOKTER', 'PSIKOLOG'); }
function jfBoleh(l) {
  if (is('SUPERADMIN')) return true;
  if (is('DOKTER')) return l === 'Pemeriksaan Dokter';
  if (is('PSIKOLOG')) return l === 'Konseling Psikologi';
  if (is('FISIOTERAPIS')) return piketKat(l) === 'FISIO';
  return false;
}
function jfWeek() {
  if (App.ui.jfWeek) return App.ui.jfWeek;
  const t = todayISO(), minggu = new Date().getDay() === 0;
  return (App.ui.jfWeek = jfCanEdit() && minggu ? addDaysISO(mondayISO(t), 7) : mondayISO(t));
}
function renderJfisio(el) {
  const w = jfWeek(), kat = App.ui.jfKat || 'SEMUA', semua = jfRows(w), rows = semua.filter(j => kat === 'SEMUA' || piketKat(j.Layanan) === kat), edit = jfCanEdit(), st = jfStatus(semua);
  const thisWeek = mondayISO(todayISO()), today = todayISO(), mine = is('ATLET', 'PELATIH'), minggu = new Date().getDay() === 0;
  const nextWeek = addDaysISO(thisWeek, 7), kosongDepan = !jfRows(nextWeek).some(j => jfBoleh(j.Layanan));
  el.innerHTML = pageHead('Penjadwalan Layanan', 'Jadwal Piket Medis',
    edit ? 'Susun piket dokter, fisioterapi/massage, dan psikolog setiap hari Minggu untuk minggu berikutnya, lalu kirim ke atlet & pelatih.' :
      mine ? 'Jadwal piket dokter, fisioterapi, massage, dan psikolog untuk cabor ' + (App.user.Cabor || (App.data.atlet[0] || {}).Cabor || 'Anda') + '.' : 'Jadwal piket layanan medis mingguan.',
    (edit ? '<button class="btn btn-red" onclick="jfForm(null)"><i class="bi bi-plus-lg"></i> Tambah Sesi</button>' +
      '<button class="btn btn-navy" onclick="jfKirim()" ' + (semua.length ? '' : 'disabled') + '><i class="bi bi-send"></i> Kirim ke Atlet & Pelatih</button>' : '') +
    '<button class="btn btn-outline-x" onclick="jfPrint()" ' + (rows.length ? '' : 'disabled') + '><i class="bi bi-printer"></i> Cetak</button>') +
    (edit && (minggu || new Date().getDay() >= 5) && kosongDepan ? '<div class="notice notice-amber mb-3"><i class="bi bi-calendar-plus"></i><div><b>' + (minggu ? 'Hari ini Minggu' : 'Menjelang akhir pekan') + ':</b> jadwal piket Anda untuk minggu depan (' + esc(jfPeriode(nextWeek)) + ') belum disusun. ' +
      (w !== nextWeek ? '<a href="javascript:void(0)" onclick="App.ui.jfWeek=\'' + nextWeek + '\';renderSection(\'jfisio\')">Buka minggu depan</a>' : 'Gunakan <b>Salin dari minggu lalu</b> bila polanya sama.') + '</div></div>' : '') +
    '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-center mb-3">' +
    '<div class="btn-group" role="group" aria-label="Pilih minggu"><button class="btn btn-outline-x" onclick="App.ui.jfWeek=addDaysISO(jfWeek(),-7);renderSection(\'jfisio\')" aria-label="Minggu sebelumnya"><i class="bi bi-chevron-left"></i></button>' +
    '<button class="btn btn-outline-x" onclick="App.ui.jfWeek=mondayISO(todayISO());renderSection(\'jfisio\')" ' + (w === thisWeek ? 'disabled' : '') + '>Minggu ini</button>' +
    '<button class="btn btn-outline-x" onclick="App.ui.jfWeek=addDaysISO(jfWeek(),7);renderSection(\'jfisio\')" aria-label="Minggu berikutnya"><i class="bi bi-chevron-right"></i></button></div>' +
    '<div><b style="font-family:var(--font-head);font-size:20px;letter-spacing:.02em">' + esc(jfPeriode(w)) + '</b>' + (w === thisWeek ? ' <span class="badge-x b-red no-dot">Minggu ini</span>' : w === nextWeek ? ' <span class="badge-x b-navy no-dot">Minggu depan</span>' : '') + '</div>' +
    (edit ? '<span class="badge-x ' + st[1] + ' no-dot ms-md-auto">' + (st[2] ? '<i class="bi ' + st[2] + '"></i>' : '') + esc(st[0]) + '</span>' +
      '<button class="btn btn-sm btn-outline-x" onclick="jfSalin()"><i class="bi bi-copy"></i> Salin dari minggu lalu</button>' : '') + '</div>' +
    '<div class="chips mb-3">' + PIKET_KAT.map(k => '<button type="button" class="chip-btn ' + (kat === k[0] ? 'active' : '') + '" onclick="App.ui.jfKat=\'' + k[0] + '\';renderSection(\'jfisio\')">' + esc(k[1]) + '</button>').join('') + '</div>' +
    '<div class="week-grid">' + HARI_PIKET.map((h, i) => {
      const tgl = addDaysISO(w, i), day = rows.filter(j => j.Hari === h);
      return '<div class="week-col ' + (tgl === today ? 'today' : '') + '"><div class="week-head"><b>' + h + '</b><small class="text-muted">' + Number(tgl.substring(8)) + ' ' + BULAN[Number(tgl.substring(5, 7)) - 1] + '</small></div>' +
        day.map(j => '<button class="duty ' + (LAYANAN_JF_WARNA[j.Layanan] || 'FISIOTERAPIS') + '" ' + (edit && jfBoleh(j.Layanan) ? 'onclick="jfForm(\'' + j.ID + '\')"' : 'onclick="jfInfo(\'' + j.ID + '\')"') + ' style="white-space:normal;padding:6px 8px">' +
          '<span class="d-block mono" style="font-size:12.5px">' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + '</span><span class="d-block">' + esc(j.Layanan) + ' · ' + esc(j.NamaTerapis) + '</span>' +
          '<small class="d-block" style="opacity:.85;font-weight:500">' + esc(j.Lokasi || '') + (mine ? '' : (j.Lokasi ? ' · ' : '') + esc(jfTargetLabel(j))) + '</small></button>').join('') +
        (edit ? '<button class="btn btn-sm btn-outline-x w-100 mt-auto" onclick="jfForm(null,\'' + h + '\')" aria-label="Tambah sesi ' + h + '"><i class="bi bi-plus"></i> Sesi</button>' : (!day.length ? '<div class="small text-muted p-1">Tidak ada layanan</div>' : '')) + '</div>';
    }).join('') + '</div>' +
    (!rows.length ? '<div class="mt-3">' + emptyState('bi-calendar-heart', 'Jadwal minggu ini belum disusun', edit ? 'Tambah sesi per hari, atau salin jadwal dari minggu lalu lalu sesuaikan.' : 'Jadwal akan tampil di sini dan dikirim ke email Anda setelah disusun tim medis.') + '</div>' : '') +
    '<div class="d-flex flex-wrap gap-3 small text-muted mt-3">' + LAYANAN_JF.map(l => '<span><span class="duty-dot ' + LAYANAN_JF_WARNA[l] + '"></span> ' + l + '</span>').join('') + '</div></div>';
}
function jfForm(id, hari) {
  const w = jfWeek();
  const bisa = LAYANAN_JF.filter(jfBoleh);
  const def = is('DOKTER') ? 'Pemeriksaan Dokter' : is('PSIKOLOG') ? 'Konseling Psikologi' : 'Fisioterapi';
  const j = id ? byId('jadwalFisio', id) : { Hari: hari || 'Senin', JamMulai: '08:00', JamSelesai: '11:00', Layanan: def, TargetCabor: 'SEMUA', Lokasi: jfLokasiDef(def) };
  const sel = j.TargetCabor && j.TargetCabor !== 'SEMUA' ? j.TargetCabor.split(',').map(s => s.trim()) : [];
  if (!id && !j.IDTerapis && (PIKET_PERAN[j.Layanan] || []).indexOf(role()) > -1) j.IDTerapis = App.user.ID;
  openModal(id ? 'Ubah Sesi Piket' : 'Tambah Sesi Piket', '<form id="jfF" class="row g-3" novalidate>' +
    '<div class="col-12 small text-muted">Minggu <b>' + esc(jfPeriode(w)) + '</b></div>' +
    '<div class="col-6 col-md-4"><label class="form-label">Hari</label><select class="form-select" name="Hari">' + HARI_PIKET.map((h, i) => '<option value="' + h + '" ' + (j.Hari === h ? 'selected' : '') + '>' + h + ', ' + fmtDate(addDaysISO(w, i)) + '</option>').join('') + '</select></div>' +
    '<div class="col-3 col-md-4"><label class="form-label">Mulai</label><input type="time" class="form-control" name="JamMulai" value="' + esc(j.JamMulai) + '" required></div>' +
    '<div class="col-3 col-md-4"><label class="form-label">Selesai</label><input type="time" class="form-control" name="JamSelesai" value="' + esc(j.JamSelesai) + '" required></div>' +
    '<div class="col-md-5"><label class="form-label">Layanan</label><select class="form-select" name="Layanan" onchange="jfPetugasOpsi(this.value)">' + bisa.map(l => '<option ' + (j.Layanan === l ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></div>' +
    '<div class="col-md-7"><label class="form-label">Petugas <span class="req">*</span></label><select class="form-select" name="IDTerapis" id="jfPetugas"></select></div>' +
    '<div class="col-12"><label class="form-label">Lokasi</label><input class="form-control" name="Lokasi" id="jfLokasi" maxlength="80" value="' + esc(j.Lokasi || '') + '"></div>' +
    '<div class="col-12"><label class="form-label">Untuk cabor</label><div class="form-check mb-1"><input class="form-check-input" type="checkbox" id="jfAll" ' + (sel.length ? '' : 'checked') + ' onchange="$(\'#jfCabor\').hidden=this.checked"><label class="form-check-label" for="jfAll">Semua cabor</label></div>' +
    '<div class="chips" id="jfCabor" ' + (sel.length ? '' : 'hidden') + '>' + App.data.cabor.map(c => '<label class="chip-check"><input type="checkbox" name="Cabor" value="' + esc(c) + '" ' + (sel.indexOf(c) > -1 ? 'checked' : '') + '><span>' + esc(c) + '</span></label>').join('') + '</div></div>' +
    '<div class="col-12"><label class="form-label">Catatan</label><input class="form-control" name="Catatan" maxlength="300" value="' + esc(j.Catatan || '') + '" placeholder="Mis. prioritas atlet pasca cedera"></div></form>',
    (id ? '<button class="btn btn-danger-soft me-auto" id="btnJfDel"><i class="bi bi-trash"></i> Hapus</button>' : '') + '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnJf">Simpan</button>', 'lg');
  jfPetugasOpsi(j.Layanan, j.IDTerapis, true);
  $('#btnJf').onclick = () => {
    const f = $('#jfF'), d = Object.fromEntries(new FormData(f).entries());
    if (!d.JamMulai || !d.JamSelesai) return markInvalid(f.JamMulai, 'Isi jam mulai & selesai.');
    if (d.JamSelesai <= d.JamMulai) return markInvalid(f.JamSelesai, 'Jam selesai harus setelah jam mulai.');
    if (!d.IDTerapis) return markInvalid(f.IDTerapis, 'Pilih petugas.');
    const cab = $('#jfAll').checked ? ['SEMUA'] : $$('#jfCabor input:checked').map(x => x.value);
    if (!cab.length) { showToast('Pilih cabor', 'Centang minimal satu cabor atau pilih Semua cabor.', 'warning'); return; }
    const tgl = addDaysISO(w, HARI_PIKET.indexOf(d.Hari));
    const clash = App.data.jadwalFisio.find(x => x.ID !== id && x.Tanggal === tgl && x.IDTerapis === d.IDTerapis && x.JamMulai < d.JamSelesai && d.JamMulai < x.JamSelesai);
    const t = (App.data.staf || []).find(x => x.ID === d.IDTerapis) || { Nama: '' };
    if (clash) return markInvalid(f.IDTerapis, t.Nama + ' sudah bertugas ' + clash.JamMulai + '–' + clash.JamSelesai + ' di hari ini.');
    delete d.Cabor;
    const payload = Object.assign({}, d, { ID: id || '', MingguMulai: w, TargetCabor: cab.join(', ') });
    closeModal();
    optimistic({ col: 'jadwalFisio', rec: Object.assign({}, payload, { ID: id || uid(), Tanggal: tgl, NamaTerapis: t.Nama, UpdatedAt: nowStamp() }), call: 'saveJadwalFisio', args: [payload] }).catch(() => {});
  };
  if (id) $('#btnJfDel').onclick = () => { closeModal(); const prev = Object.assign({}, j); removeLocal('jadwalFisio', id); rerender();
    apiT('deleteJadwalFisio', id).then(r => showToast('Dihapus', r.message, 'success')).catch(err => { upsertLocal('jadwalFisio', prev); rerender(); showToast('Gagal', err.message, 'danger'); }); };
}
function jfLokasiDef(l) { return l === 'Pemeriksaan Dokter' ? 'Klinik / Ruang Dokter' : l === 'Konseling Psikologi' ? 'Ruang Konseling' : 'Ruang Fisioterapi'; }
function jfPetugasOpsi(layanan, pilih, awal) {
  const box = $('#jfPetugas'); if (!box) return;
  const peran = PIKET_PERAN[layanan] || ['FISIOTERAPIS'];
  const cur = pilih !== undefined ? pilih : box.value;
  const staf = (App.data.staf || []).filter(s => peran.indexOf(s.Peran) > -1);
  box.innerHTML = '<option value="">— pilih —</option>' + peran.map(r => { const g = staf.filter(s => s.Peran === r); return g.length ? '<optgroup label="' + esc((App.data.roles || {})[r] || r) + '">' +
    g.map(s => '<option value="' + s.ID + '" ' + (cur === s.ID ? 'selected' : '') + '>' + esc(s.Nama) + '</option>').join('') + '</optgroup>' : ''; }).join('');
  if (!box.value && peran.indexOf(role()) > -1) box.value = App.user.ID;
  if (!awal) { const lok = $('#jfLokasi'); if (lok && (!lok.value || ['Klinik / Ruang Dokter', 'Ruang Konseling', 'Ruang Fisioterapi'].indexOf(lok.value) > -1)) lok.value = jfLokasiDef(layanan); }
}
function jfPrint() {
  const w = jfWeek(), kat = App.ui.jfKat || 'SEMUA', rows = jfRows(w).filter(j => kat === 'SEMUA' || piketKat(j.Layanan) === kat);
  const body = '<table><thead><tr><th>Hari / Tanggal</th><th>Jam</th><th>Layanan</th><th>Petugas</th><th>Lokasi</th><th>Untuk</th></tr></thead><tbody>' +
    rows.map(j => '<tr><td><b>' + esc(j.Hari) + '</b>, ' + fmtDate(j.Tanggal) + '</td><td>' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + '</td><td>' + esc(j.Layanan) + '</td><td>' + esc(j.NamaTerapis) + '</td><td>' + esc(j.Lokasi || '-') + '</td><td>' + esc(jfTargetLabel(j)) + '</td></tr>').join('') + '</tbody></table>';
  showPreview({ title: 'Jadwal Piket Medis', html: printDoc('Jadwal Piket Layanan Medis', jfPeriode(w) + (kat !== 'SEMUA' ? ' · ' + PIKET_KAT.find(k => k[0] === kat)[1] : ''), body, true) });
}
function jfCard() {
  const w = mondayISO(todayISO()), t = todayISO();
  const rows = jfRows(w).filter(j => j.Tanggal >= t).slice(0, 5);
  return '<div class="card-x h-100"><div class="card-head"><i class="bi bi-calendar-heart text-danger"></i><h2 class="card-title-x">Piket Medis Minggu Ini</h2><button class="btn btn-sm btn-outline-x ms-auto" onclick="navigateTo(\'jfisio\')">Lihat</button></div><div class="card-pad py-2">' +
    (rows.length ? rows.map(j => '<div class="list-card px-0"><span class="duty-dot ' + (LAYANAN_JF_WARNA[j.Layanan] || 'FISIOTERAPIS') + '"></span><div class="grow min-w-0"><b class="d-block text-truncate">' + esc(j.Layanan) + ' · ' + esc(j.NamaTerapis) + '</b><small class="text-muted">' +
      esc(j.Hari) + ' ' + esc(j.JamMulai) + '–' + esc(j.JamSelesai) + (j.Lokasi ? ' · ' + esc(j.Lokasi) : '') + '</small></div></div>').join('') : '<p class="small text-muted mb-0">Belum ada jadwal piket tersisa minggu ini.</p>') + '</div></div>';
}

// ════════════════════════════════════════════════════════════
// PASANG APLIKASI (Android · iPhone/iPad · Desktop)
// ════════════════════════════════════════════════════════════

function deteksiPerangkat() {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const inapp = /FBAN|FBAV|Instagram|Line\/|WhatsApp|; wv\)|TikTok/i.test(ua);
  const browser = /SamsungBrowser/i.test(ua) ? 'samsung' : /EdgA?\//i.test(ua) ? 'edge' : /Firefox|FxiOS/i.test(ua) ? 'firefox' : /CriOS|Chrome/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'lain';
  let standalone = false;
  try { standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || (window.top !== window && document.referrer.indexOf('android-app://') === 0); } catch (e) {}
  return { ios: ios, android: android, desktop: !ios && !android, inapp: inapp, browser: browser, standalone: standalone };
}
const PASANG_LANGKAH = {
  android: { judul: 'Android', ikon: 'bi-android2', langkah: [
    ['bi-browser-chrome', 'Buka di Chrome', 'Buka alamat SI PPLM di <b>Google Chrome</b> (bukan dari dalam WhatsApp/Instagram).'],
    ['bi-three-dots-vertical', 'Ketuk menu ⋮', 'Ketuk tiga titik di pojok kanan atas.'],
    ['bi-download', 'Instal aplikasi', 'Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>, lalu ketuk <b>Instal</b>.'],
    ['bi-grid-3x3-gap', 'Buka dari layar utama', 'Ikon <b>SI PPLM</b> muncul di layar utama. Buka dari ikon tersebut — tampil layar penuh seperti aplikasi.']] },
  ios: { judul: 'iPhone / iPad', ikon: 'bi-apple', langkah: [
    ['bi-compass', 'Buka di Safari', 'Buka alamat SI PPLM di <b>Safari</b>. Pemasangan di iPhone hanya bisa dari Safari.'],
    ['bi-box-arrow-up', 'Ketuk tombol Bagikan', 'Ketuk ikon <b>Bagikan</b> (kotak dengan panah ke atas) di bagian bawah layar.'],
    ['bi-plus-square', 'Tambah ke Layar Utama', 'Gulir ke bawah, pilih <b>Tambah ke Layar Utama</b>, lalu ketuk <b>Tambah</b>.'],
    ['bi-grid-3x3-gap', 'Buka dari layar utama', 'Buka SI PPLM dari ikon di layar utama. Izinkan <b>kamera</b> dan <b>lokasi</b> saat diminta.']] },
  desktop: { judul: 'Komputer', ikon: 'bi-laptop', langkah: [
    ['bi-browser-chrome', 'Buka di Chrome atau Edge', 'Buka alamat SI PPLM di <b>Google Chrome</b> atau <b>Microsoft Edge</b>.'],
    ['bi-display', 'Klik ikon Instal', 'Klik ikon <b>Instal</b> (monitor dengan panah) di ujung kanan bilah alamat. Atau menu ⋮ → <b>Simpan dan bagikan → Instal halaman sebagai aplikasi</b>.'],
    ['bi-pin-angle', 'Sematkan', 'SI PPLM terbuka di jendela sendiri. Klik kanan ikonnya di taskbar/dock → <b>Sematkan</b>.']] }
};
function renderPasangAsli_(el) {
  const p = deteksiPerangkat(), pwa = V2().pwa || {}, url = pwa.url || '';
  const kini = App.ui.pasangTab || (p.ios ? 'ios' : p.android ? 'android' : 'desktop');
  const g = PASANG_LANGKAH[kini];
  el.innerHTML = '<div class="field-narrow">' + pageHead('Aplikasi', 'Pasang Aplikasi SI PPLM', 'Pasang SI PPLM di layar utama HP atau komputer — terbuka layar penuh seperti aplikasi, tanpa Play Store atau App Store.') +
    (p.standalone ? '<div class="notice notice-info"><i class="bi bi-check2-circle"></i><div><b>SI PPLM sudah terpasang</b> dan sedang dibuka sebagai aplikasi di perangkat ini.</div></div>' : '') +
    (p.inapp ? '<div class="notice notice-amber"><i class="bi bi-exclamation-triangle"></i><div>Anda membuka SI PPLM dari dalam aplikasi lain (mis. WhatsApp). Salin alamat lalu buka di <b>' + (p.ios ? 'Safari' : 'Chrome') + '</b> agar bisa dipasang.</div></div>' : '') +
    (p.ios && p.browser !== 'safari' && !p.inapp ? '<div class="notice notice-amber"><i class="bi bi-compass"></i><div>Di iPhone/iPad, pemasangan hanya bisa melalui <b>Safari</b>.</div></div>' : '') +
    (url ? '<div class="card-x card-pad mb-3 pasang-hero"><div class="d-flex align-items-center gap-3 flex-wrap"><img data-logo alt="" src="' + esc(window.LOGO_SRC || '') + '" style="height:56px;width:56px;object-fit:contain;border-radius:14px;background:#fff;padding:4px">' +
      '<div class="grow min-w-0"><b class="d-block">Sistem Informasi PPLM (SI PPLM) · DKI Jakarta</b><small class="text-muted text-break">' + esc(url) + '</small></div>' +
      '<a class="btn btn-orange" href="' + esc(url) + '" target="_blank" rel="noopener"><i class="bi bi-download"></i> Buka Halaman Pasang</a>' +
      '<button class="btn btn-outline-x" onclick="salinTeks(\'' + esc(url) + '\')"><i class="bi bi-copy"></i> Salin alamat</button></div>' +
      '<div class="small text-muted mt-2">Di halaman tersebut, Android & komputer menampilkan tombol <b>Pasang</b> otomatis; iPhone mengikuti langkah Safari di bawah.</div></div>' : '') +
    '<div class="card-x"><div class="tabs-x px-3">' + Object.keys(PASANG_LANGKAH).map(k => '<button class="' + (k === kini ? 'active' : '') + '" onclick="App.ui.pasangTab=\'' + k + '\';renderSection(\'pasang\')"><i class="bi ' + PASANG_LANGKAH[k].ikon + '"></i>' + PASANG_LANGKAH[k].judul +
      ((k === 'ios' && p.ios) || (k === 'android' && p.android) || (k === 'desktop' && p.desktop) ? ' <span class="pill p-info ms-1">Perangkat ini</span>' : '') + '</button>').join('') + '</div>' +
    '<div class="card-pad"><ol class="pasang-steps">' + g.langkah.map(s => '<li><span class="ps-ic"><i class="bi ' + s[0] + '"></i></span><div><b>' + s[1] + '</b><div class="small">' + s[2] + '</div></div></li>').join('') + '</ol>' +
    '<div class="notice notice-info small mb-0"><i class="bi bi-shield-check"></i><div>Setelah terpasang, izinkan <b>kamera</b> dan <b>lokasi</b> untuk presensi. Data tetap tersimpan di server PPLM; menghapus ikon tidak menghapus data Anda.</div></div></div></div>' +
    (is('SUPERADMIN') ? '<div class="card-x card-pad mt-3"><b class="d-block mb-2"><i class="bi bi-gear text-danger"></i> Pengaturan halaman pemasangan (Super Admin)</b>' +
      '<p class="small text-muted">Agar SI PPLM dapat dipasang sebagai aplikasi penuh (ikon PPLM, tombol Pasang otomatis, dapat dibungkus menjadi APK Play Store), unggah paket <b>pwa/</b> ke GitHub Pages atau Netlify, lalu isi alamatnya di sini. Lihat Panduan Instalasi bagian 14.</p>' +
      '<div class="row g-2"><div class="col-md-6"><label class="form-label small" for="pwaUrl">Alamat halaman pasang (https)</label><input class="form-control" id="pwaUrl" value="' + esc(url) + '" placeholder="https://pplm-dki.github.io/simpas/"></div>' +
      '<div class="col-md-6"><label class="form-label small" for="pwaIkon">Alamat ikon 192 px (opsional)</label><input class="form-control" id="pwaIkon" placeholder="https://pplm-dki.github.io/simpas/icon-192.png"></div></div>' +
      '<button class="btn btn-navy mt-2" onclick="simpanPwa(this)"><i class="bi bi-save"></i> Simpan</button></div>' : '') + '</div>';
}
function salinTeks(t) {
  const ok = () => showToast('Disalin', 'Alamat disalin ke papan klip.', 'success');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok).catch(() => prompt('Salin alamat ini:', t));
  else prompt('Salin alamat ini:', t);
}
function simpanPwa(btn) {
  btnBusy(btn, true, 'Menyimpan…');
  apiT('simpanPengaturanPwa', $('#pwaUrl').value.trim(), $('#pwaIkon').value.trim()).then(r => {
    App.data.v2.pwa = Object.assign({}, App.data.v2.pwa, { url: r.data.url });
    showToast('Tersimpan', r.message, 'success'); renderSection('pasang');
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
/** Tawarkan pemasangan sekali di HP (bisa ditutup, tidak muncul lagi 30 hari). */
function tawarkanPasang() {
  try {
    if (!subOk('sub.pasangapp') || !App.user) return;
    const p = deteksiPerangkat();
    if (p.desktop || p.standalone) return;
    const t = Number(store.get('pasangTutup', 0));
    if (t && Date.now() - t < 30 * 86400000) return;
    if ($('#pasangSheet')) return;
    const d = document.createElement('div');
    d.id = 'pasangSheet'; d.className = 'pasang-sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Pasang aplikasi');
    d.innerHTML = '<img src="' + esc(window.LOGO_SRC || '') + '" alt=""><div class="grow"><b>Pasang SI PPLM di layar utama</b><small>Buka lebih cepat, layar penuh seperti aplikasi.</small></div>' +
      '<button class="btn btn-sm btn-orange" onclick="document.getElementById(\'pasangSheet\').remove();navigateTo(\'pasang\')">Caranya</button>' +
      '<button class="icon-btn" aria-label="Tutup" onclick="store.set(\'pasangTutup\',Date.now());document.getElementById(\'pasangSheet\').remove()"><i class="bi bi-x-lg"></i></button>';
    document.body.appendChild(d);
  } catch (e) {}
}

// ── Pendaftaran renderer, menu, dan label v2.3 ──
Object.assign(RENDERERS, { instruksi: renderInstruksi, pasang: renderPasang });
Object.assign(SEC_MOD, { instruksi: 'mod.medis' });
Object.assign(SEC_SUB, { instruksi: 'sub.instruksi', pasang: 'sub.pasangapp' });
sisipMenu('DOKTER', 'antrean', [M('instruksi', 'bi-send-check', 'Instruksi & Evaluasi')]);
['FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG'].forEach(r => sisipMenu(r, 'antrean', [M('instruksi', 'bi-send-check', 'Instruksi Dokter')]));
sisipMenu('SUPERADMIN', 'antrean', [M('instruksi', 'bi-send-check', 'Instruksi Tindakan')]);
sisipMenu('ATLET', 'rekam', [M('instruksi', 'bi-clipboard2-check', 'Rencana Tindakan')]);
Object.keys(MENU2).forEach(r => {
  MENU2[r].forEach((m, i) => {
    if (m[0] === 'jfisio') MENU2[r][i] = M('jfisio', 'bi-calendar-heart', 'Jadwal Piket Medis');
    if (m[0] === 'jadwal') MENU2[r][i] = M('jadwal', 'bi-calendar-week', 'Piket Pola Tetap');
  });
  const lst = MENU2[r];
  if (!lst.some(m => m[0] === 'jfisio') && ['DOKTER', 'PSIKOLOG', 'MASSEUR'].indexOf(r) > -1) sisipMenu(r, 'instruksi', [M('jfisio', 'bi-calendar-heart', 'Jadwal Piket Medis')]);
  if (lst.some(m => m[0] === 'panduan')) sisipMenu(r, lst[lst.findIndex(m => m[0] === 'panduan') - 1][0], [M('pasang', 'bi-phone', 'Pasang Aplikasi')]);
});

// ════════════════════════════════════════════════════════════
// SI PPLM v2.3 — PANDUAN PENGGUNAAN PER PERAN
// Tutorial pembuatan akun + cara mengisi & memakai setiap modul.
// ════════════════════════════════════════════════════════════

const PANDUAN23 = {
  AKUN: { t: 'Membuat Akun & Masuk', i: 'bi-person-plus', untuk: '*', s: [
    ['Daftar sendiri', 'Buka alamat SI PPLM → <b>Daftar</b>. Isi nama lengkap, email aktif, <b>NIK 16 digit</b>, tanggal lahir, dan No. HP. Pilih <b>Daftar Sebagai</b> (Atlet, Pelatih, Dokter, Fisioterapis, Masseur, Psikolog, Strength & Conditioning, Tim Monitoring, dll.).'],
    ['Data khusus atlet & pelatih', 'Pilih <b>cabang olahraga</b>. Atlet mengisi <b>email pelatih</b> — ringkasan kesehatan dikirim ke email ini. Pendaftar di bawah 18 tahun mengisi <b>nama & No. HP orang tua/wali</b>.'],
    ['Kata sandi & persetujuan', 'Buat kata sandi minimal 8 karakter berisi huruf dan angka, centang <b>Pemberitahuan Privasi</b>, lalu klik <b>Daftar</b>.'],
    ['Tunggu persetujuan', 'Status akun <b>Menunggu</b> sampai Super Admin menyetujui; Anda menerima email saat akun aktif. Super Admin juga dapat langsung <b>membuatkan akun</b> dan mengirim kata sandi sementara ke email Anda.'],
    ['Masuk', 'Klik <b>Masuk</b>, isi <b>email atau NIK</b> dan kata sandi. Centang <b>Ingat perangkat ini</b> hanya di HP pribadi.'],
    ['Amankan akun', 'Segera ganti kata sandi: <b>Profil & Biodata → Keamanan Akun → Ganti Password</b>. HP hilang? Pilih <b>Keluar dari semua perangkat</b> di halaman Profil.'],
    ['Lupa kata sandi', 'Di halaman masuk klik <b>Lupa kata sandi?</b> → isi email/NIK → masukkan <b>kode OTP 6 digit</b> dari email (berlaku 10 menit) → buat sandi baru.'],
    ['Lengkapi biodata', '<b>Profil & Biodata</b>: lengkapi data diri, kontak darurat, dan unggah berkas yang diminta. Cincin persentase di Beranda menunjukkan kelengkapan.'],
    ['Rekam wajah acuan', 'Buka <b>Presensi</b> → <b>Rekam Wajah Acuan (3 foto)</b>. Hadap kamera di tempat terang, tanpa masker/kacamata gelap. Sebelum disetujui admin, presensi tetap bisa dilakukan tetapi ditandai untuk ditinjau.'],
    ['Navigasi', 'Menu ada di sisi kiri (komputer) atau bilah bawah (HP). Ikon bulan = mode gelap; ikon panah melingkar = muat data terbaru. Data yang dikirim saat sinyal hilang tersimpan di perangkat dan terkirim otomatis.']] },
  PASANG: { t: 'Pasang Aplikasi', i: 'bi-phone', untuk: '*', s: [
    ['Android (Chrome)', 'Buka SI PPLM di <b>Chrome</b> → menu <b>⋮</b> → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b> → <b>Instal</b>. Buka dari ikon SI PPLM di layar utama.'],
    ['iPhone / iPad (Safari)', 'Buka SI PPLM di <b>Safari</b> → tombol <b>Bagikan</b> (kotak dengan panah ke atas) → <b>Tambah ke Layar Utama</b> → <b>Tambah</b>.'],
    ['Komputer', 'Di Chrome/Edge klik ikon <b>Instal</b> di ujung kanan bilah alamat, atau menu ⋮ → <b>Simpan dan bagikan → Instal halaman sebagai aplikasi</b>.'],
    ['Petunjuk otomatis', 'Menu <b>Pasang Aplikasi</b> mendeteksi perangkat Anda dan menampilkan langkah yang sesuai. Bila admin sudah menyiapkan halaman pasang, tombol <b>Buka Halaman Pasang</b> menampilkan tombol Pasang satu-klik.'],
    ['Izin perangkat', 'Izinkan <b>kamera</b> dan <b>lokasi</b> saat diminta. Dibuka dari WhatsApp/Instagram? Salin alamat lalu buka di Chrome/Safari agar bisa dipasang.']] },
  ATLET: { t: 'Atlet', i: 'bi-person-arms-up', untuk: ['ATLET'], s: [
    ['Presensi Latihan', '<b>Presensi Latihan</b> → izinkan kamera & lokasi → hadapkan wajah → <b>Clock-in</b>. Setelah latihan buka lagi → <b>Clock-out</b>. Sinyal hilang? Presensi tersimpan dan terkirim otomatis.'],
    ['Presensi Layanan Medis', '<b>Presensi Layanan Medis</b> dipakai saat datang ke dokter, fisioterapi, massage/recovery, atau psikolog — terpisah dari presensi latihan. Pilih <b>jenis layanan</b>.'],
    ['Pilih petugas yang menangani', 'Setelah memilih jenis layanan, bagian <b>Ditangani oleh</b> menampilkan petugas (dokter, fisioterapis, masseur, atau psikolog) — yang berlabel <b>Piket</b> sedang bertugas hari ini. Pilih salah satu, atau biarkan <b>Siapa saja yang bertugas</b>.'],
    ['Masuk antrean', 'Tulis keluhan (opsional, hanya dilihat tenaga medis), pilih prioritas, lalu <b>Presensi & Masuk Antrean</b>. Kartu antrean menampilkan nomor urut, status, dan <b>Ditangani oleh</b> setelah dipanggil.'],
    ['Izin & Sakit', '<b>Izin & Sakit</b> → pilih jenis, tanggal, alasan → unggah surat dokter bila sakit → <b>Kirim</b>. Status persetujuan tampil di daftar.'],
    ['Kesehatan Saya', '<b>Kesehatan Saya</b>: riwayat pemeriksaan dokter termasuk tanda vital, hasil InBody, obat, dan anjuran non-obat. Status kelaikan (Fit / Fit dengan restriksi / Unfit) tampil di Beranda.'],
    ['Rencana Tindakan', '<b>Rencana Tindakan</b>: tindakan yang diinstruksikan dokter (fisioterapi, needling, recovery, bimbingan mental) beserta jumlah sesi yang sudah dijalani.'],
    ['Tes Psikologi & Grafik', '<b>Tes Psikologi</b> → pilih sesi tes yang dibuka → jawab semua pernyataan dengan jujur → <b>Kirim</b>. Hasil tampil sebagai grafik di <b>Grafik Psikologi</b>.'],
    ['Hasil Tes Kesehatan', '<b>Hasil Tes Kesehatan</b>: hasil tes kebugaran per periode yang diinput tim dan diverifikasi dokter.'],
    ['Jadwal Piket Medis', '<b>Jadwal Piket Medis</b>: jam piket dokter, fisioterapi, massage, dan psikolog minggu ini untuk cabor Anda. Jadwal juga dikirim ke email setiap minggu.'],
    ['Tracer Study', 'Setelah lulus/keluar pembinaan, isi <b>Tracer Study</b> (pendidikan, pekerjaan, prestasi). Pelatih atau tim monitoring boleh membantu mengisi, tetapi persetujuan tetap milik Anda.']] },
  DOKTER: { t: 'Dokter', i: 'bi-heart-pulse', untuk: ['DOKTER'], s: [
    ['Antrean Layanan', '<b>Antrean Layanan</b>: pasien diurutkan (SEGERA didahulukan). Pasien yang memilih Anda berlabel <b>Untuk Anda</b>. <b>Panggil</b> → periksa → <b>Selesai</b> (tautkan ke SOAP bila ada).'],
    ['Mulai pemeriksaan SOAP', '<b>Pemeriksaan SOAP</b> (atau tombol di profil atlet) → pilih atlet, tanggal, jam, jenis pemeriksaan. Draf tersimpan otomatis.'],
    ['S — Subjektif (wajib)', 'Keluhan utama, onset, mekanisme cedera, skala nyeri.'],
    ['O — Tanda vital (opsional)', 'Isi <b>Tanda-Tanda Vital</b>: TD sistolik/diastolik, nadi, frekuensi napas, suhu, SpO₂, BB, TB, skala nyeri. IMT dihitung otomatis. Nilai di luar rentang wajar ditolak agar tidak salah ketik. Lanjutkan temuan fisik di kolom Objektif.'],
    ['O — Hasil InBody (opsional)', 'Buka <b>Hasil Tes InBody</b> dan salin dari lembar hasil: SMM, massa lemak, persen lemak, IMT, total air tubuh, rasio ECW/TBW, lemak viseral, BMR, skor InBody, phase angle, tanggal tes, dan alat.'],
    ['A — Asesmen (wajib)', 'Diagnosis kerja / banding.'],
    ['P — Medikamentosa', '<b>Tambah obat</b> per baris: nama & kekuatan, dosis, frekuensi, <b>rute</b> (oral, topikal, injeksi, dll.), <b>lama</b> pemberian, <b>jumlah</b>, dan catatan.'],
    ['P — Non-medikamentosa', 'Centang anjuran seperti <b>RICE</b>, istirahat, modifikasi latihan, kompres, bracing/taping, hidrasi; tambahkan anjuran lain dan durasinya.'],
    ['P — Instruksi tindakan', 'Klik <b>+ Fisioterapis</b>, <b>+ Masseur</b>, atau <b>+ Psikolog</b>. Centang tindakan (mis. dry needling, recovery massage, bimbingan mental), tulis instruksi, pilih petugas tertentu atau semua, jumlah sesi, prioritas, dan tanggal mulai paling lambat. Instruksi langsung masuk ke menu petugas tersebut dan email pemberitahuan terkirim (tanpa diagnosis).'],
    ['Status kelaikan', 'Pilih <b>Fit</b>, <b>Fit with Restriction</b> (wajib isi restriksi), atau <b>Unfit</b>. Pelatih hanya menerima status, restriksi, dan rekomendasi — bukan diagnosis, tanda vital, InBody, atau obat.'],
    ['Evaluasi instruksi', '<b>Instruksi & Evaluasi</b> → tab <b>Menunggu evaluasi</b> → baca laporan petugas → <b>Evaluasi</b>: pilih <b>Selesai</b> (tutup), <b>Lanjutkan</b> (tambah sesi), atau <b>Revisi instruksi</b> (kembali ke petugas). Tombol Batalkan tersedia di Detail.'],
    ['Surat keterangan', 'Di riwayat SOAP klik <b>Surat Sehat</b> untuk membuat surat keterangan kelaikan bernomor (PDF).'],
    ['Jadwal piket dokter', '<b>Jadwal Piket Medis</b>: setiap <b>hari Minggu</b> susun piket dokter untuk minggu depan. <b>+ Sesi</b> pada hari tertentu → layanan <b>Pemeriksaan Dokter</b> → jam, petugas, lokasi, cabor. <b>Salin dari minggu lalu</b> bila polanya sama, lalu <b>Kirim ke Atlet & Pelatih</b>. Pengingat email dikirim Minggu sore bila belum disusun.'],
    ['Tes kesehatan', '<b>Tes Kesehatan & Verifikasi</b>: periksa hasil tes yang diinput tim monitoring lalu verifikasi.']] },
  FISIOTERAPIS: { t: 'Fisioterapis', i: 'bi-activity', untuk: ['FISIOTERAPIS'], s: [
    ['Antrean Layanan', '<b>Antrean Layanan</b> → <b>Panggil</b> pasien fisioterapi → tangani → <b>Selesai</b>. Pasien yang memilih Anda berlabel <b>Untuk Anda</b>.'],
    ['Instruksi Dokter masuk', '<b>Instruksi Dokter</b> → tab <b>Masuk</b>: instruksi baru (lencana merah). Baca tindakan, instruksi, dan indikasi → <b>Terima</b>.'],
    ['Catat setiap sesi', '<b>Catat Sesi</b>: tanggal, jam, durasi, tindakan yang dilakukan, nyeri sebelum & sesudah (0–10), respon (membaik/tetap/memburuk), catatan. Centang <b>Simpan juga ke riwayat terapi</b> agar masuk ke profil atlet.'],
    ['Lapor ke dokter', 'Setelah sesi terpenuhi (atau tindakan dihentikan) klik <b>Lapor ke Dokter</b> → tulis ringkasan hasil → <b>Kirim Laporan</b>. Dokter mengevaluasi; bila dilanjutkan atau direvisi, instruksi kembali ke Anda.'],
    ['Sesi Terapi & Body Map', '<b>Sesi Terapi & Body Map</b> → pilih atlet → tandai area di body map → layanan, tindakan, skala nyeri, keluhan, perkembangan → <b>Simpan</b>. Ringkasan dikirim ke pelatih.'],
    ['Jadwal piket fisioterapi', '<b>Jadwal Piket Medis</b>: susun piket fisioterapi, massage, recovery, dan rehabilitasi setiap <b>hari Minggu</b> untuk minggu depan, lalu <b>Kirim ke Atlet & Pelatih</b>.'],
    ['Inventaris', '<b>Inventaris</b>: catat pemakaian alat & bahan; stok di bawah minimum ditandai.']] },
  MASSEUR: { t: 'Masseur', i: 'bi-droplet-half', untuk: ['MASSEUR'], s: [
    ['Antrean Layanan', '<b>Antrean Layanan</b> → <b>Panggil</b> pasien massage & recovery → <b>Selesai</b>.'],
    ['Instruksi Dokter', '<b>Instruksi Dokter</b> → <b>Terima</b> instruksi (mis. recovery massage, cupping) → <b>Catat Sesi</b> setiap pelaksanaan → <b>Lapor ke Dokter</b> setelah selesai.'],
    ['Sesi Massage', '<b>Sesi Massage</b>: catat area body map, tindakan, dan perkembangan atlet.'],
    ['Inventaris & Logistik', 'Kelola stok minyak, handuk, alat recovery: <b>Masuk</b>/<b>Keluar</b> dengan keterangan.'],
    ['Jadwal piket', 'Lihat piket Anda di <b>Jadwal Piket Medis</b>. Jadwal massage disusun fisioterapis/Super Admin setiap Minggu.']] },
  PSIKOLOG: { t: 'Psikolog', i: 'bi-chat-heart', untuk: ['PSIKOLOG'], s: [
    ['Antrean konsultasi', '<b>Antrean Layanan</b>: hanya psikolog yang dapat memanggil dan membaca keluhan konsultasi psikologi. Atlet dapat memilih Anda sebagai petugas.'],
    ['Instruksi bimbingan mental', '<b>Instruksi Dokter</b> → <b>Terima</b> → <b>Catat Sesi</b> (bimbingan mental, konseling, relaksasi & imagery, dll.). Kolom catatan adalah <b>ringkasan non-rahasia untuk dokter</b>; catatan konseling lengkap tetap di modul Psikologi.'],
    ['Lapor ke dokter', '<b>Lapor ke Dokter</b> → ringkasan perkembangan dan saran. Dokter dapat menutup, melanjutkan, atau merevisi.'],
    ['Asesmen Psikologi', '<b>Asesmen Psikologi</b>: buka sesi tes (PPI, RESTQ-Sport) untuk cabor tertentu, pantau pengisian, baca skor per komponen dan interpretasi. Rincian nilai hanya untuk psikolog & Super Admin.'],
    ['Jadwal piket psikolog', '<b>Jadwal Piket Medis</b>: setiap <b>hari Minggu</b> susun piket layanan <b>Konseling Psikologi</b> untuk minggu depan, lalu kirim ke atlet & pelatih.']] },
  PELATIH: { t: 'Pelatih / Admin Cabor', i: 'bi-whistle', untuk: ['PELATIH'], s: [
    ['Dashboard cabor', '<b>Dashboard Cabor</b>: kehadiran latihan, status kelaikan, dan layanan medis atlet cabor Anda hari ini.'],
    ['Kehadiran & rekap', '<b>Kehadiran Cabor</b> untuk memantau real-time; <b>Rekap Presensi Cabor</b> untuk unduh Excel/PDF per bulan atau rentang tanggal.'],
    ['Dampingi layanan medis', '<b>Dampingi Layanan Medis</b> → pilih jenis layanan → cari atlet → (opsional) pilih petugas → <b>Catat Pendampingan & Daftarkan</b>. Atlet otomatis masuk antrean.'],
    ['Izin atlet', '<b>Izin Atlet</b>: setujui atau tolak pengajuan izin/sakit atlet cabor Anda.'],
    ['Kesehatan atlet', '<b>Rekap Kesehatan</b> dan profil atlet: status kelaikan, restriksi, rekomendasi. Diagnosis, tanda vital, dan obat tidak ditampilkan (rahasia medis).'],
    ['Alumni & tracer', '<b>Alumni Cabor</b>: bantu mengisi tracer study alumni cabor (wajib menyebut sumber informasi).'],
    ['Jadwal piket medis', '<b>Jadwal Piket Medis</b>: atur kehadiran atlet ke dokter, fisioterapi, atau psikolog sesuai jam piket.']] },
  SC: { t: 'Strength & Conditioning', i: 'bi-lightning-charge', untuk: ['SC'], s: [
    ['Presensi & logbook', '<b>Presensi Latihan</b> setiap sesi; <b>Logbook S&C</b> untuk mencatat program (jenis kegiatan, cabor, atlet, catatan beban).'],
    ['Dampingi layanan medis', '<b>Presensi Layanan Medis</b> → mode <b>Mendampingi atlet</b> saat membawa atlet ke layanan medis.'],
    ['Kelaikan atlet', '<b>Data & Kelaikan Atlet</b>: pantau status Fit/Restriksi/Unfit sebelum memberi beban latihan.'],
    ['Tes kesehatan', '<b>Tes Kesehatan</b>: lihat hasil tes kebugaran per cabor sebagai dasar program.']] },
  MONITORING: { t: 'Tim Monitoring', i: 'bi-binoculars', untuk: ['MONITORING'], s: [
    ['Presensi real-time', '<b>Presensi Real-time</b>: pantau kehadiran semua peran hari ini; tinjau presensi yang ditandai.'],
    ['Rekap presensi Excel/PDF', '<b>Rekap Presensi</b> → pilih per bulan atau rentang tanggal lintas bulan → pilih peran → <b>Tampilkan</b> → unduh <b>Excel</b> atau <b>PDF</b>.'],
    ['Data atlet & pelatih', '<b>Data Atlet</b> → <b>Tambah Atlet</b>, atau buka profil → <b>Ubah</b>. Akun atlet & pelatih (nama, email masuk, no. HP, cabor pelatih) diubah di <b>Akun Atlet, Pelatih & Staf</b> → <b>Ubah</b>; email pelatih banyak atlet sekaligus di tab <b>Email pelatih atlet</b>.'],
    ['Izin & sakit', '<b>Izin & Sakit</b> → tab <b>Menunggu</b> → buka <b>Lampiran</b> bila ada → <b>✓</b> setujui atau <b>✕</b> tolak (alasan wajib). Berlaku untuk izin, sakit & dispensasi semua atlet dan staf.'],
    ['Input tes kesehatan', '<b>Input Tes Kesehatan</b> → pilih cabor & jenis tes → isi nilai per atlet di tabel → <b>Simpan</b>. Dokter memverifikasi.'],
    ['Lokasi latihan', '<b>Lokasi Latihan</b>: tambah/ubah titik GPS dan radius geofence tiap venue.'],
    ['Biodata lengkap', '<b>Biodata Lengkap</b>: berkas biodata atlet & staf, kecuali hasil dokter, psikolog, dan fisioterapi.'],
    ['Tracer & dampingi', 'Bantu isi tracer alumni; dampingi atlet ke layanan medis lewat <b>Dampingi Layanan Medis</b>.']] },
  KOORDINATOR: { t: 'Koordinator Manajemen', i: 'bi-diagram-3', untuk: ['KOORDINATOR'], s: [
    ['Dashboard manajemen', '<b>Dashboard Manajemen</b>: ringkasan kehadiran, layanan medis, izin, dan kelaikan.'],
    ['Persetujuan izin', '<b>Persetujuan Izin</b>: setujui/tolak izin & sakit.'],
    ['Rekap & laporan', '<b>Rekap Presensi</b> dan <b>Laporan & Ekspor</b> untuk bahan rapat dan laporan dinas.'],
    ['Biodata lengkap', '<b>Biodata Lengkap</b>: akses berkas biodata (tanpa hasil medis, psikologi, fisioterapi).']] },
  DINAS: { t: 'Pemangku Program (Dinas)', i: 'bi-bank', untuk: ['DINAS'], s: [
    ['Dashboard program', '<b>Dashboard Program</b>: capaian kehadiran, layanan medis, dan kelaikan atlet (hanya lihat).'],
    ['Laporan', '<b>Laporan</b> dan <b>Rekap Presensi</b>: unduh untuk evaluasi program.'],
    ['Data atlet & tracer', 'Lihat data atlet dan tracer study alumni untuk evaluasi pembinaan.']] },
  PENDUKUNG: { t: 'Staf Pendukung', i: 'bi-people', untuk: ['PENDUKUNG', 'PENGAWAS', 'KEUANGAN', 'PIMPINAN'], s: [
    ['Presensi & logbook', '<b>Presensi</b> setiap hari kerja; isi <b>Logbook</b> kegiatan bila diminta.'],
    ['Izin', '<b>Izin & Sakit</b> untuk pengajuan tidak hadir.'],
    ['Peran khusus', 'Keuangan memverifikasi rekening di <b>Verifikasi Rekening</b>; Pimpinan & Pengawas memakai dashboard, presensi real-time, dan laporan.']] },
  ALUMNI: { t: 'Alumni', i: 'bi-mortarboard', untuk: ['ALUMNI'], s: [
    ['Tracer Study', '<b>Tracer Study</b>: perbarui pendidikan, pekerjaan, dan prestasi setiap ada perubahan; centang persetujuan.'],
    ['Biodata', 'Perbarui kontak di <b>Profil & Biodata</b> agar tetap dapat dihubungi PPLM.']] },
  SUPERADMIN: { t: 'Super Admin', i: 'bi-shield-lock', untuk: ['SUPERADMIN'], s: [
    ['Setelah instalasi', 'Masuk dengan akun Super Admin dari log setup, ganti kata sandi, lalu lengkapi <b>Pengaturan Institusi</b> dan <b>Venue & Geofence</b>.'],
    ['Akun & Peran', '<b>Akun & Peran</b>: setujui pendaftaran (tab Menunggu Persetujuan), buat akun, reset kata sandi, nonaktifkan, dan lihat riwayat aktivitas.'],
    ['Akses modul per akun', '<b>Akses Modul per Akun</b>: pilih akun → atur tiap modul <b>Ikuti</b> / <b>Aktif</b> / <b>Tersembunyi</b> / <b>Nonaktif</b> dengan alasan.'],
    ['Biodata & verifikasi', '<b>Biodata & Verifikasi</b>: setujui wajah acuan, verifikasi biodata & rekening.'],
    ['Instruksi tindakan', '<b>Instruksi Tindakan</b>: pantau seluruh alur instruksi dokter → petugas → evaluasi; dapat membatalkan bila perlu.'],
    ['Jadwal piket medis', '<b>Jadwal Piket Medis</b>: Super Admin dapat menyusun semua layanan. Pastikan setiap <b>hari Minggu</b> jadwal minggu depan lengkap & terkirim (email pengingat dikirim Minggu 15:00).'],
    ['Pasang aplikasi', '<b>Pasang Aplikasi</b> → bagian Pengaturan: isi alamat halaman pasang (paket <b>pwa/</b> di GitHub Pages/Netlify) agar pengguna mendapat tombol Pasang dan ikon PPLM.'],
    ['Impor & laporan', '<b>Impor Massal</b> untuk data awal (templat XLSX); <b>Laporan & Ekspor</b> untuk rekap.'],
    ['Data demo', '<b>Pengaturan Institusi → Data Demo</b>: muat akun contoh (sandi <b>Demo#2026</b>) untuk pelatihan; hapus sebelum operasional.'],
    ['Cadangan & audit', '<b>Arsip & Audit</b>: log aktivitas; cadangan otomatis harian 01:00.']] }
};
function panduanKunci() {
  const r = role();
  return Object.keys(PANDUAN23).filter(k => PANDUAN23[k].untuk === '*' || is('SUPERADMIN') || PANDUAN23[k].untuk.indexOf(r) > -1);
}
function renderPanduan(el) {
  const keys = panduanKunci();
  const milik = keys.find(k => PANDUAN23[k].untuk !== '*' && PANDUAN23[k].untuk.indexOf(role()) > -1);
  if (keys.indexOf(App.ui.panduan) < 0) App.ui.panduan = milik || 'AKUN';
  const g = PANDUAN23[App.ui.panduan];
  el.innerHTML = pageHead('Bantuan', 'Panduan Penggunaan', 'Tutorial pembuatan akun dan cara mengisi setiap modul sesuai peran Anda.', '<button class="btn btn-outline-x" onclick="panduanPrint()"><i class="bi bi-printer"></i> Cetak / PDF</button>') +
    '<div class="card-x"><div class="tabs-x px-3">' + keys.map(k => '<button class="' + (App.ui.panduan === k ? 'active' : '') + '" onclick="App.ui.panduan=\'' + k + '\';renderSection(\'panduan\')"><i class="bi ' + PANDUAN23[k].i + '"></i>' +
      esc(PANDUAN23[k].t) + (k === milik ? ' <span class="pill p-info ms-1">Peran Anda</span>' : '') + '</button>').join('') + '</div>' +
    '<div class="card-pad"><h2 class="card-title-x mb-3">' + esc(g.t) + '</h2><ol class="guide">' + g.s.map(s => '<li><b>' + s[0] + '</b><div>' + s[1] + '</div></li>').join('') + '</ol>' +
    '<div class="notice notice-info small mb-0 mt-3"><i class="bi bi-question-circle"></i><div>Masih bingung? Hubungi Super Admin PPLM. Menu yang tidak tampil berarti belum diaktifkan untuk akun Anda.</div></div></div></div>';
}
function panduanPrint() {
  const keys = panduanKunci();
  const body = keys.map((k, i) => '<div class="' + (i ? 'pb' : '') + '"><h2 style="margin-top:12px">' + esc(PANDUAN23[k].t) + '</h2><ol>' + PANDUAN23[k].s.map(s => '<li style="margin-bottom:6px"><b>' + s[0] + '</b><br>' + s[1] + '</li>').join('') + '</ol></div>').join('');
  showPreview({ title: 'Panduan Penggunaan SI PPLM', html: printDoc('Panduan Penggunaan SI PPLM', 'PPLM DKI Jakarta · tutorial akun & modul per peran', body, false) });
}

// ════════════════════════════════════════════════════════════
// SI PPLM v2.4 — PENGELOLAAN
// Persetujuan akun (Monitoring & Koordinator) · Status & riwayat atlet · Pengajuan pelatih
// Pemeriksaan triwulan dibantu Monitoring (ACC dokter) · Inventaris posko · Data cabor
// ════════════════════════════════════════════════════════════

function V24() { return V2().v24 || {}; }

// ── Super Admin tidak ditampilkan kepada pengguna lain ──
const SA_POLA = [[/\s*,?\s*(dan|atau|&|\/)\s*Super Admin\b/g, ''], [/\bSuper Admin\s*(\/|atau|&)\s*/g, ''], [/Super Admin/g, 'admin']];
function samarkanSA(t) { let s = t; SA_POLA.forEach(p => { s = s.replace(p[0], p[1]); }); return s; }
function perluSamar() {
  if (App.user && App.user.Peran === 'SUPERADMIN') return false;
  const ow = document.getElementById('view-owner');
  return !(ow && !ow.hidden);
}
function samarkanNode(root) {
  if (!perluSamar()) return;
  if (root.nodeType === 3) { if (root.nodeValue.indexOf('Super Admin') > -1) root.nodeValue = samarkanSA(root.nodeValue); return; }
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) if (n.nodeValue.indexOf('Super Admin') > -1) n.nodeValue = samarkanSA(n.nodeValue);
  root.querySelectorAll && root.querySelectorAll('[placeholder*="Super Admin"],[title*="Super Admin"],[aria-label*="Super Admin"]').forEach(el =>
    ['placeholder', 'title', 'aria-label'].forEach(a => { const v = el.getAttribute(a); if (v && v.indexOf('Super Admin') > -1) el.setAttribute(a, samarkanSA(v)); }));
}
(function pasangPenyamarSA() {
  try {
    const obs = new MutationObserver(ms => {
      if (!perluSamar()) return;
      ms.forEach(m => {
        if (m.type === 'characterData') samarkanNode(m.target);
        else m.addedNodes.forEach(samarkanNode);
      });
    });
    const mulai = () => { obs.observe(document.body, { childList: true, subtree: true, characterData: true }); samarkanNode(document.body); };
    if (document.body) mulai(); else document.addEventListener('DOMContentLoaded', mulai);
  } catch (e) {}
})();

// ════════════════════════════════════════════════════════════
// 1. PERSETUJUAN AKUN (Tim Monitoring & Koordinator)
// ════════════════════════════════════════════════════════════
function akunMenunggu() { return (App.data.akun || []).filter(a => a.Status === 'MENUNGGU'); }
function renderPersetujuan(el) {
  if (!V24().accAkun) { el.innerHTML = emptyState('bi-lock', 'Tidak ada akses', 'Menu ini untuk Tim Monitoring dan Koordinator Manajemen.'); return; }
  const list = akunMenunggu().slice().sort((a, b) => String(a.CreatedAt).localeCompare(String(b.CreatedAt)));
  const q = (App.ui.pstQ || '').toLowerCase();
  const rows = list.filter(a => !q || (a.Nama + ' ' + a.Email + ' ' + (a.Cabor || '')).toLowerCase().indexOf(q) > -1);
  el.innerHTML = pageHead('Administrasi', 'Persetujuan Akun', 'Periksa pendaftaran akun baru, tentukan peran dan cabor, lalu setujui. Pengguna menerima email saat akunnya aktif.') +
    '<div class="card-x"><div class="card-pad"><div class="d-flex flex-wrap gap-2 align-items-center mb-3"><input class="form-control" style="max-width:320px" id="pstQ" placeholder="Cari nama, email, cabor…" value="' + esc(App.ui.pstQ || '') + '">' +
    '<span class="ms-auto small text-muted">' + list.length + ' pendaftaran menunggu</span></div>' +
    (rows.length ? '<div class="d-flex flex-column gap-2">' + rows.map(a => '<div class="list-card px-0"><span class="ava">' + esc(initials(a.Nama)) + '</span><div class="grow min-w-0"><b class="d-block text-truncate">' + esc(a.Nama) + '</b>' +
      '<small class="text-muted d-block text-truncate">' + esc(a.Email) + (a.Telepon ? ' · ' + esc(a.Telepon) : '') + '</small>' +
      '<div class="d-flex flex-wrap gap-1 mt-1">' + pill('p-navy', 'bi-person-badge', (App.data.roles || {})[a.PeranDiminta] || a.PeranDiminta || '-') + (a.Cabor ? pill('p-mute', 'bi-trophy', a.Cabor) : '') +
      pill('p-mute', 'bi-clock', fmtDate(a.CreatedAt)) + '</div>' + (a.CatatanPersetujuan ? '<div class="small text-muted mt-1">' + esc(a.CatatanPersetujuan) + '</div>' : '') + '</div>' +
      '<div class="d-flex gap-2 flex-wrap justify-content-end"><button class="btn btn-sm btn-red" onclick="approveForm(\'' + a.ID + '\')"><i class="bi bi-check2"></i> Setujui</button>' +
      '<button class="btn btn-sm btn-danger-soft" onclick="tolakAkun(\'' + a.ID + '\')"><i class="bi bi-x-lg"></i> Tolak</button></div></div>').join('') + '</div>'
      : emptyState('bi-person-check', 'Tidak ada pendaftaran baru', 'Pendaftaran akun baru akan muncul di sini.')) + '</div></div>';
  const i = $('#pstQ');
  if (i) i.addEventListener('input', debounce(e => { App.ui.pstQ = e.target.value; renderSection('persetujuan'); const j = $('#pstQ'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); } }, 250));
}
function tolakAkun(id) {
  const a = byId('akun', id);
  openModal('Tolak Pendaftaran', '<p>Tolak pendaftaran <b>' + esc(a.Nama) + '</b> (' + esc(a.Email) + ')?</p><label class="form-label" for="tolakAlasan">Alasan <span class="req">*</span></label>' +
    '<textarea class="form-control" id="tolakAlasan" rows="2" maxlength="300" placeholder="Mis. bukan atlet/staf PPLM, data tidak sesuai"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnTolakAk"><i class="bi bi-x-lg"></i> Tolak</button>');
  $('#btnTolakAk').onclick = () => {
    const al = $('#tolakAlasan').value.trim();
    if (al.length < 3) return markInvalid($('#tolakAlasan'), 'Alasan wajib diisi.');
    const btn = $('#btnTolakAk'); btnBusy(btn, true, 'Memproses…');
    apiT('setAccountStatus', id, 'DITOLAK', al).then(r => { closeModal(); removeLocal('akun', id); rerender(); showToast('Ditolak', r.message, 'success'); })
      .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
  };
}

// ════════════════════════════════════════════════════════════
// 2. STATUS & RIWAYAT ATLET
// ════════════════════════════════════════════════════════════
const JS_WARNA = { PROMOSI: ['p-ok', 'bi-arrow-up-circle'], DEGRADASI: ['p-bad', 'bi-arrow-down-circle'], KELUAR: ['p-mute', 'bi-box-arrow-right'], AKTIF_KEMBALI: ['p-info', 'bi-arrow-repeat'],
  MASUK: ['p-navy', 'bi-door-open'], MUTASI: ['p-warn', 'bi-shuffle'], PRESTASI: ['p-orange', 'bi-trophy'], CATATAN: ['p-mute', 'bi-chat-left-text'] };
const PJ_STATUS = { MENUNGGU: ['p-warn', 'bi-hourglass-split', 'Menunggu keputusan'], DISETUJUI: ['p-ok', 'bi-check2-circle', 'Disetujui'], DITOLAK: ['p-bad', 'bi-x-circle', 'Ditolak'], DIBATALKAN: ['p-mute', 'bi-slash-circle', 'Dibatalkan'] };
function jenisPill(j) { const w = JS_WARNA[j] || ['p-mute', 'bi-dot']; return pill(w[0], w[1], (V24().jenisRiwayat || {})[j] || j); }
function pjPill(s) { const w = PJ_STATUS[s] || ['p-mute', 'bi-dot', s]; return pill(w[0], w[1], w[2]); }
function riwayatAtletList(id) { return (V2().riwayatAtlet || []).filter(r => r.IDAtlet === id).sort((a, b) => String(b.Tanggal + b.CreatedAt).localeCompare(String(a.Tanggal + a.CreatedAt))); }
function pengajuanList(id) { return (V2().pengajuanStatus || []).filter(p => !id || p.IDAtlet === id).sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt))); }
function upsertV2(col, rec) { const l = V2()[col] || (App.data.v2[col] = []); const i = l.findIndex(x => x.ID === rec.ID); if (i > -1) l[i] = Object.assign({}, l[i], rec); else l.push(rec); }

function statusAtletAksi(a, actions) {
  const v = V24();
  if (v.statusAtlet === 'rw') {
    actions.push(a.Arsip === 'YA' ? '<button class="btn btn-outline-light" onclick="ubahStatusModal(\'' + a.ID + '\')"><i class="bi bi-arrow-repeat"></i> Aktif Kembali</button>'
      : '<button class="btn btn-outline-light" onclick="ubahStatusModal(\'' + a.ID + '\')"><i class="bi bi-signpost-2"></i> Ubah Status</button>');
  }
  if (v.statusAtlet === 'ajukan' && a.Arsip !== 'YA' && a.Cabor === App.user.Cabor)
    actions.push('<button class="btn btn-outline-light" onclick="ajukanStatusModal(\'' + a.ID + '\')"><i class="bi bi-send"></i> Ajukan Promosi/Degradasi</button>');
}
function statusAtletPanelHTML(a) {
  const v = V24(), rw = v.statusAtlet === 'rw';
  const riw = riwayatAtletList(a.ID), pj = pengajuanList(a.ID);
  const head = '<div class="sub-box mb-3 d-flex flex-wrap gap-3 align-items-center"><div class="grow min-w-0"><div class="label-sm">Status saat ini</div>' +
    (a.Arsip === 'YA' ? '<b class="d-block">Alumni</b><small class="text-muted">sejak ' + fmtDate(a.TglArsip, true) + (a.AlasanArsip ? ' · ' + esc(a.AlasanArsip) : '') + '</small>'
      : '<b class="d-block">Atlet aktif pembinaan</b><small class="text-muted">' + pembinaanBadge(a.StatusPembinaan) + '</small>') + '</div>' +
    '<div class="d-flex gap-2 flex-wrap">' + (rw ? '<button class="btn btn-sm btn-red" onclick="ubahStatusModal(\'' + a.ID + '\')"><i class="bi ' + (a.Arsip === 'YA' ? 'bi-arrow-repeat' : 'bi-signpost-2') + '"></i> ' + (a.Arsip === 'YA' ? 'Aktif Kembali' : 'Ubah Status') + '</button>' +
      '<button class="btn btn-sm btn-outline-x" onclick="riwayatForm(\'' + a.ID + '\')"><i class="bi bi-plus-lg"></i> Tambah Riwayat</button>' : '') +
    (v.statusAtlet === 'ajukan' && a.Arsip !== 'YA' && a.Cabor === App.user.Cabor ? '<button class="btn btn-sm btn-red" onclick="ajukanStatusModal(\'' + a.ID + '\')"><i class="bi bi-send"></i> Ajukan Promosi/Degradasi</button>' : '') + '</div></div>';
  const tl = riw.length ? '<ul class="timeline">' + riw.map(r => '<li class="' + (r.Jenis === 'DEGRADASI' ? 't-red' : r.Jenis === 'KELUAR' ? 't-amber' : '') + '"><div class="t-time">' + fmtDate(r.Tanggal, true) + '</div>' +
    '<div class="card-x card-pad mt-1 py-2"><div class="d-flex flex-wrap gap-2 align-items-center">' + jenisPill(r.Jenis) + (r.Tujuan ? '<b>' + esc(r.Tujuan) + '</b>' : '') +
    (rw ? '<span class="ms-auto d-flex gap-1"><button class="icon-btn" aria-label="Ubah riwayat" onclick="riwayatForm(\'' + a.ID + '\',\'' + r.ID + '\')"><i class="bi bi-pencil"></i></button>' +
      '<button class="icon-btn" aria-label="Hapus riwayat" onclick="hapusRiwayat(\'' + r.ID + '\')"><i class="bi bi-trash"></i></button></span>' : '') + '</div>' +
    (r.Keterangan ? '<div class="small mt-1 pre">' + esc(r.Keterangan) + '</div>' : '') +
    '<div class="small text-muted mt-1">Dicatat ' + esc(r.DicatatOleh || '-') + (r.DiubahOleh ? ' · diubah ' + esc(r.DiubahOleh) : '') + '</div></div></li>').join('') + '</ul>'
    : emptyState('bi-signpost-2', 'Belum ada riwayat', rw ? 'Tambahkan riwayat pembinaan (masuk PPLM, prestasi, promosi, degradasi).' : 'Riwayat pembinaan atlet akan tampil di sini.');
  const pjH = pj.length ? '<h3 class="card-title-x mt-4 mb-2">Pengajuan Pelatih</h3><div class="d-flex flex-column gap-2">' + pj.map(pengajuanKartuHTML).join('') + '</div>' : '';
  return head + '<h3 class="card-title-x mb-2">Riwayat Pembinaan</h3>' + tl + pjH;
}
function pengajuanKartuHTML(p) {
  const v = V24();
  return '<div class="list-card px-0"><span class="lay-ic" style="--c:' + (p.Jenis === 'PROMOSI' ? '#16A34A' : '#DC2626') + '"><i class="bi ' + (p.Jenis === 'PROMOSI' ? 'bi-arrow-up-circle' : 'bi-arrow-down-circle') + '"></i></span>' +
    '<div class="grow min-w-0"><b class="d-block">' + esc(p.NamaAtlet) + ' · ' + esc((v.jenisStatus || {})[p.Jenis] || p.Jenis) + (p.Tujuan ? ' ke ' + esc(p.Tujuan) : '') + '</b>' +
    '<small class="text-muted d-block">' + esc(p.Cabor) + ' · diajukan ' + esc(p.NamaPengaju) + ' · ' + fmtDate(p.CreatedAt) + '</small><div class="small mt-1 pre">' + esc(p.Alasan) + '</div>' +
    (p.Status !== 'MENUNGGU' && p.Status !== 'DIBATALKAN' ? '<div class="small text-muted mt-1">Keputusan ' + esc(p.NamaPemutus || '-') + ' · ' + fmtDate(p.TglPutus) + (p.CatatanPemutus ? ' — ' + esc(p.CatatanPemutus) : '') + '</div>' : '') + '</div>' +
    '<div class="d-flex flex-column gap-2 align-items-end">' + pjPill(p.Status) +
    (p.Status === 'MENUNGGU' && v.statusAtlet === 'rw' ? '<button class="btn btn-sm btn-red" onclick="putuskanModal(\'' + p.ID + '\')"><i class="bi bi-check2-square"></i> Putuskan</button>' : '') +
    (p.Status === 'MENUNGGU' && p.IDPengaju === App.user.ID ? '<button class="btn btn-sm btn-outline-x" onclick="batalPengajuan(\'' + p.ID + '\')">Batalkan</button>' : '') + '</div></div>';
}
function tujuanOpsi(jenis, sel) {
  const v = V24(), l = jenis === 'PROMOSI' ? v.tujuanPromosi : jenis === 'KELUAR' ? v.tujuanKeluar : null;
  if (!l) return '<input class="form-control" id="stTujuan" maxlength="120" value="' + esc(sel || '') + '" placeholder="' + (jenis === 'AKTIF_KEMBALI' ? 'Asal, mis. PELATDA / klub (opsional)' : 'Opsional') + '">';
  return '<select class="form-select" id="stTujuan"><option value="">— pilih —</option>' + l.map(x => '<option ' + (x === sel ? 'selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>';
}
function ubahStatusModal(id) {
  const a = byId('atlet', id), alumni = a.Arsip === 'YA';
  const pilih = alumni ? ['AKTIF_KEMBALI'] : ['PROMOSI', 'DEGRADASI', 'KELUAR'];
  App.ui.stJenis = pilih[0];
  const ket = { PROMOSI: 'Naik ke PELATDA, PELATNAS, atau pembinaan lain', DEGRADASI: 'Dikeluarkan dari pembinaan karena evaluasi', KELUAR: 'Lulus, mundur, atau pensiun', AKTIF_KEMBALI: 'Kembali ke pembinaan PPLM' };
  openModal((alumni ? 'Aktifkan Kembali — ' : 'Ubah Status — ') + a.Nama,
    '<div class="status-pick mb-3" role="radiogroup">' + pilih.map((j, i) => '<label><input type="radio" name="stJenis" value="' + j + '" ' + (i === 0 ? 'checked' : '') + ' onchange="App.ui.stJenis=this.value;$(\'#stTujuanWrap\').innerHTML=tujuanOpsi(this.value)">' +
      '<span class="sp ' + (j === 'PROMOSI' || j === 'AKTIF_KEMBALI' ? 'fit' : j === 'DEGRADASI' ? 'unfit' : 'res') + '"><b>' + esc(V24().jenisStatus[j]) + '</b><small>' + ket[j] + '</small></span></label>').join('') + '</div>' +
    '<div class="row g-3"><div class="col-md-7"><label class="form-label">Tujuan / keterangan singkat</label><div id="stTujuanWrap">' + tujuanOpsi(pilih[0]) + '</div></div>' +
    '<div class="col-md-5"><label class="form-label" for="stTgl">Tanggal efektif</label><input type="date" class="form-control" id="stTgl" value="' + todayISO() + '" max="' + todayISO() + '"></div>' +
    '<div class="col-12"><label class="form-label" for="stKet">Keterangan / alasan</label><textarea class="form-control" id="stKet" rows="2" maxlength="600" placeholder="Mis. hasil seleksi PELATDA 2026, SK nomor …"></textarea></div></div>' +
    '<div class="notice notice-info small mt-3 mb-0"><i class="bi bi-info-circle"></i><div>' + (alumni ? 'Atlet kembali ke daftar aktif dan akunnya kembali ke peran Atlet. Riwayat lama tetap tersimpan.'
      : 'Atlet berpindah ke <b>alumni</b>: akunnya beralih ke peran Alumni dan data <b>tracer study</b> disiapkan otomatis. Bisa diaktifkan kembali kapan saja.') + '</div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnSt"><i class="bi bi-check2"></i> Simpan Status</button>', 'lg');
  $('#btnSt').onclick = () => {
    const d = { jenis: App.ui.stJenis, tujuan: ($('#stTujuan') || {}).value || '', tanggal: $('#stTgl').value, keterangan: $('#stKet').value.trim() };
    if (d.jenis === 'PROMOSI' && !d.tujuan) return markInvalid($('#stTujuan'), 'Pilih tujuan promosi.');
    if (d.jenis !== 'PROMOSI' && d.jenis !== 'AKTIF_KEMBALI' && d.keterangan.length < 3) return markInvalid($('#stKet'), 'Tuliskan alasan.');
    const btn = $('#btnSt'); btnBusy(btn, true, 'Menyimpan…');
    apiT('ubahStatusAtlet', id, d).then(r => {
      closeModal(); upsertLocal('atlet', r.data.atlet); upsertV2('riwayatAtlet', r.data.riwayat);
      showToast('Status diperbarui', r.message, 'success'); rerender(); refreshData(false);
    }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function riwayatForm(atletId, rid) {
  const r = rid ? (V2().riwayatAtlet || []).find(x => x.ID === rid) : { Tanggal: todayISO(), Jenis: 'PRESTASI' };
  const jr = V24().jenisRiwayat || {};
  openModal(rid ? 'Ubah Riwayat' : 'Tambah Riwayat Pembinaan', '<div class="row g-3"><div class="col-md-6"><label class="form-label" for="rwJenis">Jenis</label><select class="form-select" id="rwJenis">' +
    Object.keys(jr).map(k => '<option value="' + k + '" ' + (r.Jenis === k ? 'selected' : '') + '>' + esc(jr[k]) + '</option>').join('') + '</select></div>' +
    '<div class="col-md-6"><label class="form-label" for="rwTgl">Tanggal</label><input type="date" class="form-control" id="rwTgl" value="' + esc(r.Tanggal) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-12"><label class="form-label" for="rwTujuan">Tujuan / judul</label><input class="form-control" id="rwTujuan" maxlength="120" value="' + esc(r.Tujuan || '') + '" placeholder="Mis. PELATDA DKI Jakarta, Juara 1 Kejurnas Pelajar"></div>' +
    '<div class="col-12"><label class="form-label" for="rwKet">Keterangan</label><textarea class="form-control" id="rwKet" rows="3" maxlength="600">' + esc(r.Keterangan || '') + '</textarea></div></div>' +
    '<p class="small text-muted mt-2 mb-0">Menambah atau mengubah riwayat tidak mengubah status aktif atlet. Gunakan <b>Ubah Status</b> untuk promosi, degradasi, atau aktif kembali.</p>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnRw"><i class="bi bi-save"></i> Simpan</button>');
  $('#btnRw').onclick = () => {
    const rec = { ID: rid || '', IDAtlet: atletId, Jenis: $('#rwJenis').value, Tanggal: $('#rwTgl').value, Tujuan: $('#rwTujuan').value.trim(), Keterangan: $('#rwKet').value.trim() };
    if (!rec.Tujuan && !rec.Keterangan) return markInvalid($('#rwKet'), 'Isi tujuan atau keterangan.');
    const btn = $('#btnRw'); btnBusy(btn, true, 'Menyimpan…');
    apiT('simpanRiwayatAtlet', rec).then(res => { closeModal(); upsertV2('riwayatAtlet', res.data); rerender(); showToast('Tersimpan', res.message, 'success'); })
      .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function hapusRiwayat(rid) {
  openModal('Hapus Riwayat', '<label class="form-label" for="hrAlasan">Alasan penghapusan <span class="req">*</span></label><input class="form-control" id="hrAlasan" maxlength="300" placeholder="Mis. data ganda, salah input">',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnHr"><i class="bi bi-trash"></i> Hapus</button>');
  $('#btnHr').onclick = () => {
    const al = $('#hrAlasan').value.trim();
    if (al.length < 3) return markInvalid($('#hrAlasan'), 'Alasan wajib diisi.');
    apiT('hapusRiwayatAtlet', rid, al).then(r => { closeModal(); App.data.v2.riwayatAtlet = V2().riwayatAtlet.filter(x => x.ID !== rid); rerender(); showToast('Dihapus', r.message, 'success'); })
      .catch(e => showToast('Gagal', e.message, 'danger'));
  };
}
function ajukanStatusModal(id) {
  const a = byId('atlet', id);
  App.ui.stJenis = 'PROMOSI';
  openModal('Ajukan Perubahan Status — ' + a.Nama, '<div class="status-pick mb-3" role="radiogroup">' +
    [['PROMOSI', 'fit', 'Naik ke PELATDA, PELATNAS, atau pembinaan lain'], ['DEGRADASI', 'unfit', 'Tidak memenuhi target pembinaan']].map((j, i) =>
      '<label><input type="radio" name="ajJenis" value="' + j[0] + '" ' + (i === 0 ? 'checked' : '') + ' onchange="App.ui.stJenis=this.value;$(\'#stTujuanWrap\').innerHTML=this.value===\'PROMOSI\'?tujuanOpsi(\'PROMOSI\'):\'<span class=&quot;small text-muted&quot;>—</span>\'">' +
      '<span class="sp ' + j[1] + '"><b>' + esc(V24().jenisStatus[j[0]]) + '</b><small>' + j[2] + '</small></span></label>').join('') + '</div>' +
    '<div class="row g-3"><div class="col-md-7"><label class="form-label">Tujuan promosi</label><div id="stTujuanWrap">' + tujuanOpsi('PROMOSI') + '</div></div>' +
    '<div class="col-md-5"><label class="form-label" for="ajTgl">Usulan tanggal efektif</label><input type="date" class="form-control" id="ajTgl" value="' + todayISO() + '"></div>' +
    '<div class="col-12"><label class="form-label" for="ajAlasan">Alasan & dasar pengajuan <span class="req">*</span></label><textarea class="form-control" id="ajAlasan" rows="3" maxlength="800" placeholder="Mis. prestasi, hasil tes, evaluasi performa"></textarea></div></div>' +
    '<p class="small text-muted mt-2 mb-0"><i class="bi bi-send"></i> Pengajuan dikirim ke Tim Monitoring & Koordinator Manajemen untuk diputuskan.</p>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnAj"><i class="bi bi-send"></i> Kirim Pengajuan</button>', 'lg');
  $('#btnAj').onclick = () => {
    const d = { jenis: App.ui.stJenis, tujuan: App.ui.stJenis === 'PROMOSI' ? (($('#stTujuan') || {}).value || '') : '', tanggal: $('#ajTgl').value, alasan: $('#ajAlasan').value.trim() };
    if (d.jenis === 'PROMOSI' && !d.tujuan) return markInvalid($('#stTujuan'), 'Pilih tujuan promosi.');
    if (d.alasan.length < 10) return markInvalid($('#ajAlasan'), 'Tuliskan alasan (minimal 10 karakter).');
    const btn = $('#btnAj'); btnBusy(btn, true, 'Mengirim…');
    apiT('ajukanStatusAtlet', id, d).then(r => { closeModal(); upsertV2('pengajuanStatus', r.data); rerender(); showToast('Terkirim', r.message, 'success'); })
      .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function putuskanModal(pid) {
  const p = (V2().pengajuanStatus || []).find(x => x.ID === pid);
  openModal('Keputusan Pengajuan', pengajuanKartuHTML(Object.assign({}, p, { Status: 'MENUNGGU', IDPengaju: '' })).replace(/<button[\s\S]*?<\/button>/g, '') +
    '<div class="row g-3 mt-1"><div class="col-md-5"><label class="form-label" for="pjTgl">Tanggal efektif</label><input type="date" class="form-control" id="pjTgl" value="' + esc(p.TanggalEfektif && p.TanggalEfektif <= todayISO() ? p.TanggalEfektif : todayISO()) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-12"><label class="form-label" for="pjCat">Catatan untuk pelatih</label><textarea class="form-control" id="pjCat" rows="2" maxlength="600" placeholder="Wajib bila ditolak"></textarea></div></div>' +
    '<div class="notice notice-info small mt-3 mb-0"><i class="bi bi-info-circle"></i><div>Bila disetujui, atlet langsung menjadi <b>alumni</b> dan masuk <b>tracer study</b>.</div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-danger-soft" id="btnPjT"><i class="bi bi-x-lg"></i> Tolak</button><button class="btn btn-red" id="btnPjS"><i class="bi bi-check2"></i> Setujui</button>', 'lg');
  const kirim = (kep, btn) => {
    const cat = $('#pjCat').value.trim();
    if (kep === 'TOLAK' && cat.length < 3) return markInvalid($('#pjCat'), 'Tuliskan alasan penolakan.');
    btnBusy(btn, true, 'Memproses…');
    apiT('putuskanPengajuanStatus', pid, kep, cat, $('#pjTgl').value).then(r => {
      closeModal(); upsertV2('pengajuanStatus', r.data.pengajuan);
      if (r.data.atlet) upsertLocal('atlet', r.data.atlet);
      if (r.data.riwayat) upsertV2('riwayatAtlet', r.data.riwayat);
      rerender(); showToast(kep === 'SETUJUI' ? 'Disetujui' : 'Ditolak', r.message, 'success');
    }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
  };
  $('#btnPjS').onclick = () => kirim('SETUJUI', $('#btnPjS'));
  $('#btnPjT').onclick = () => kirim('TOLAK', $('#btnPjT'));
}
function batalPengajuan(pid) {
  confirmModal('Batalkan Pengajuan', 'Batalkan pengajuan ini?', 'Ya, batalkan', () =>
    apiT('batalkanPengajuanStatus', pid).then(r => { upsertV2('pengajuanStatus', r.data); rerender(); showToast('Dibatalkan', r.message, 'success'); }).catch(e => showToast('Gagal', e.message, 'danger')));
}

function renderStatusAtlet(el) {
  const v = V24(), akses = v.statusAtlet;
  if (!akses) { el.innerHTML = emptyState('bi-lock', 'Tidak ada akses', 'Menu ini belum diaktifkan untuk akun Anda.'); return; }
  if (akses === 'own') {
    const me = (App.data.atlet || []).find(a => a.ID === App.user.IDAtlet);
    el.innerHTML = pageHead('Pembinaan', 'Riwayat Pembinaan Saya', 'Riwayat status pembinaan Anda: masuk PPLM, prestasi, promosi, dan perubahan status lainnya.') +
      '<div class="card-x card-pad">' + (me ? statusAtletPanelHTML(me) : emptyState('bi-link-45deg', 'Akun belum terhubung', 'Hubungi admin.')) + '</div>';
    return;
  }
  const rw = akses === 'rw';
  const tabs = rw ? [['atlet', 'Atlet & Alumni'], ['riwayat', 'Riwayat Terbaru']] : [['atlet', 'Atlet Cabor Saya'], ['pengajuan', 'Pengajuan Saya']];
  if (!tabs.some(t => t[0] === App.ui.saTab)) App.ui.saTab = tabs[0][0];
  const menunggu = pengajuanList().filter(p => p.Status === 'MENUNGGU').length;
  el.innerHTML = pageHead('Pembinaan', rw ? 'Status & Riwayat Atlet' : 'Promosi & Degradasi',
    rw ? 'Ubah status atlet secara langsung (promosi, degradasi, keluar, aktif kembali) dan kelola riwayat pembinaan. Atlet yang keluar otomatis menjadi alumni dan masuk tracer study.'
      : 'Ajukan promosi atau degradasi atlet cabor Anda. Keputusan diambil Tim Monitoring & Koordinator Manajemen.') +
    '<div class="card-x"><div class="tabs-x px-3">' + tabs.map(t => '<button class="' + (App.ui.saTab === t[0] ? 'active' : '') + '" onclick="App.ui.saTab=\'' + t[0] + '\';renderSection(\'statusAtlet\')">' + t[1] +
      (t[0] === 'pengajuan' && menunggu ? ' <span class="pill p-orange ms-1">' + menunggu + '</span>' : '') + '</button>').join('') + '</div><div class="card-pad" id="saBody"></div></div>';
  const box = $('#saBody'), tab = App.ui.saTab;
  if (tab === 'pengajuan') {
    const l = pengajuanList(), m = l.filter(p => p.Status === 'MENUNGGU'), s = l.filter(p => p.Status !== 'MENUNGGU');
    box.innerHTML = (m.length ? '<h3 class="card-title-x mb-2">Menunggu keputusan</h3><div class="d-flex flex-column gap-2 mb-4">' + m.map(pengajuanKartuHTML).join('') + '</div>' : '') +
      (s.length ? '<h3 class="card-title-x mb-2">Sudah diputuskan</h3><div class="d-flex flex-column gap-2">' + s.slice(0, 60).map(pengajuanKartuHTML).join('') + '</div>' : '') +
      (!l.length ? emptyState('bi-send', 'Belum ada pengajuan', rw ? 'Pengajuan promosi/degradasi dari pelatih akan muncul di sini.' : 'Buka tab Atlet Cabor Saya untuk mengajukan.') : '');
    return;
  }
  if (tab === 'riwayat') {
    const l = (V2().riwayatAtlet || []).slice().sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt))).slice(0, 150);
    box.innerHTML = l.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Tanggal</th><th>Atlet</th><th>Jenis</th><th>Tujuan / keterangan</th><th>Dicatat</th></tr></thead><tbody>' +
      l.map(r => '<tr class="clickable" onclick="openProfil(\'' + r.IDAtlet + '\',\'statusAtlet\')"><td data-label="Tanggal" class="mono">' + fmtDate(r.Tanggal) + '</td><td data-label="Atlet"><b>' + esc(r.NamaAtlet) + '</b><div class="small text-muted">' + esc(r.Cabor) + '</div></td>' +
        '<td data-label="Jenis">' + jenisPill(r.Jenis) + '</td><td data-label="Keterangan" class="small">' + (r.Tujuan ? '<b>' + esc(r.Tujuan) + '</b><br>' : '') + esc(r.Keterangan || '') + '</td><td data-label="Dicatat" class="small">' + esc(r.DicatatOleh) + '</td></tr>').join('') +
      '</tbody></table></div>' : emptyState('bi-clock-history', 'Belum ada riwayat', 'Perubahan status atlet akan tercatat di sini.');
    return;
  }
  // tab atlet
  const f = App.ui.saF || (App.ui.saF = { q: '', st: 'AKTIF', cabor: '' });
  const semua = (App.data.atlet || []).filter(a => rw || a.Cabor === App.user.Cabor);
  const list = semua.filter(a => (f.st === 'SEMUA' || (f.st === 'ALUMNI' ? a.Arsip === 'YA' : a.Arsip !== 'YA')) && (!f.cabor || a.Cabor === f.cabor) &&
    (!f.q || (a.Nama + ' ' + a.Cabor).toLowerCase().indexOf(f.q.toLowerCase()) > -1)).sort((a, b) => a.Nama.localeCompare(b.Nama));
  const pjM = {}; pengajuanList().filter(p => p.Status === 'MENUNGGU').forEach(p => pjM[p.IDAtlet] = p);
  box.innerHTML = '<div class="d-flex flex-wrap gap-2 align-items-center mb-3"><input class="form-control" style="max-width:260px" id="saQ" placeholder="Cari atlet…" value="' + esc(f.q) + '">' +
    (rw ? '<div class="chips-f">' + [['AKTIF', 'Aktif'], ['ALUMNI', 'Alumni'], ['SEMUA', 'Semua']].map(x => '<button class="' + (f.st === x[0] ? 'active' : '') + '" onclick="App.ui.saF.st=\'' + x[0] + '\';renderSection(\'statusAtlet\')">' + x[1] +
      '<span class="n">' + semua.filter(a => x[0] === 'SEMUA' || (x[0] === 'ALUMNI' ? a.Arsip === 'YA' : a.Arsip !== 'YA')).length + '</span></button>').join('') + '</div>' +
      '<select class="form-select" style="max-width:200px" onchange="App.ui.saF.cabor=this.value;renderSection(\'statusAtlet\')"><option value="">Semua cabor</option>' + App.data.cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' : '') + '</div>' +
    (list.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Atlet</th><th>Status</th><th>Riwayat terakhir</th><th class="actions">Aksi</th></tr></thead><tbody>' + list.map(a => {
      const r = riwayatAtletList(a.ID)[0];
      return '<tr><td data-label="Atlet"><b>' + esc(a.Nama) + '</b><div class="small text-muted">' + esc(a.Cabor) + '</div></td>' +
        '<td data-label="Status">' + (a.Arsip === 'YA' ? pill('p-mute', 'bi-mortarboard', 'Alumni') : pill('p-ok', 'bi-person-check', 'Aktif')) + (pjM[a.ID] ? ' ' + pill('p-warn', 'bi-hourglass-split', 'Diajukan') : '') + '</td>' +
        '<td data-label="Riwayat" class="small">' + (r ? jenisPill(r.Jenis) + ' <span class="text-muted">' + fmtDate(r.Tanggal) + '</span>' : '<span class="text-muted">—</span>') + '</td>' +
        '<td class="actions">' + (rw ? '<button class="btn btn-sm btn-red" onclick="ubahStatusModal(\'' + a.ID + '\')">' + (a.Arsip === 'YA' ? 'Aktif kembali' : 'Ubah status') + '</button> ' : '') +
        (!rw && a.Arsip !== 'YA' && !pjM[a.ID] ? '<button class="btn btn-sm btn-red" onclick="ajukanStatusModal(\'' + a.ID + '\')"><i class="bi bi-send"></i> Ajukan</button> ' : '') +
        '<button class="btn btn-sm btn-outline-x" onclick="openProfil(\'' + a.ID + '\',\'statusAtlet\')">Riwayat</button></td></tr>';
    }).join('') + '</tbody></table></div><div class="table-foot"><span>' + list.length + ' atlet</span></div>' : emptyState('bi-people', 'Tidak ada atlet', 'Ubah filter pencarian.'));
  const q = $('#saQ');
  if (q) q.addEventListener('input', debounce(e => { f.q = e.target.value; renderSection('statusAtlet'); const j = $('#saQ'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); } }, 250));
}

// ════════════════════════════════════════════════════════════
// 3. PEMERIKSAAN TRIWULAN (Monitoring mengisi → ACC dokter → terbit)
// ════════════════════════════════════════════════════════════
const TW_STATUS = { MENUNGGU_ACC: ['p-warn', 'bi-hourglass-split', 'Menunggu ACC dokter'], REVISI: ['p-orange', 'bi-arrow-return-left', 'Perlu diperbaiki'],
  DITOLAK: ['p-bad', 'bi-x-circle', 'Ditolak'], TERBIT: ['p-ok', 'bi-check2-circle', 'Terbit'] };
function twPill(s) { const w = TW_STATUS[s] || TW_STATUS.TERBIT; return pill(w[0], w[1], w[2]); }
function soapDraf() { return (App.data.soap || []).filter(s => s.StatusTerbit && s.StatusTerbit !== 'TERBIT'); }
function twRingkasHTML(s) {
  const t = parseJSON(s.TTV, {}), b = parseJSON(s.InBody, {});
  return (Object.keys(t).length ? ttvChipsHTML(t) : '') + (Object.keys(b).length ? inbodyHTML(b) : '') + (s.Objektif ? '<div class="small mt-1"><b>Objektif:</b> ' + esc(s.Objektif) + '</div>' : '') +
    (s.Subjektif ? '<div class="small"><b>Keluhan:</b> ' + esc(s.Subjektif) + '</div>' : '') + (s.Asesmen ? '<div class="small"><b>Temuan awal:</b> ' + esc(s.Asesmen) + '</div>' : '') +
    (s.CatatanPengaju ? '<div class="small text-muted"><i class="bi bi-chat-left-text"></i> ' + esc(s.CatatanPengaju) + '</div>' : '') +
    (s.CatatanAcc && s.StatusTerbit !== 'TERBIT' ? '<div class="notice notice-amber small mt-2 mb-0"><i class="bi bi-chat-square-quote"></i><div><b>Catatan dokter:</b> ' + esc(s.CatatanAcc) + '</div></div>' : '');
}
function twKartuHTML(s, mode) {
  return '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-center mb-2"><b>' + esc(atletName(s.IDAtlet)) + '</b><span class="small text-muted">' + fmtDate(s.Tanggal, true) +
    (mode === 'dokter' ? ' · diinput ' + esc(s.NamaPenginput || '-') : '') + (s.NamaDokter && mode !== 'dokter' ? ' · untuk dr. ' + esc(s.NamaDokter) : '') + '</span><span class="ms-auto">' + twPill(s.StatusTerbit) + '</span></div>' +
    twRingkasHTML(s) + '<div class="d-flex flex-wrap gap-2 justify-content-end mt-2">' +
    (mode === 'dokter' && s.StatusTerbit === 'MENUNGGU_ACC' ? '<button class="btn btn-sm btn-outline-x" onclick="twPutus(\'' + s.ID + '\',\'REVISI\')"><i class="bi bi-arrow-return-left"></i> Kembalikan</button>' +
      '<button class="btn btn-sm btn-danger-soft" onclick="twPutus(\'' + s.ID + '\',\'DITOLAK\')">Tolak</button>' +
      '<button class="btn btn-sm btn-red" onclick="openSoap(\'' + s.IDAtlet + '\',\'' + s.ID + '\')"><i class="bi bi-clipboard2-check"></i> Periksa & ACC</button>' : '') +
    (mode === 'monitoring' && ['MENUNGGU_ACC', 'REVISI'].indexOf(s.StatusTerbit) > -1 ? '<button class="btn btn-sm btn-outline-x" onclick="App.ui.twEdit=\'' + s.ID + '\';renderSection(\'soapTw\');scrollTo(0,0)"><i class="bi bi-pencil"></i> Ubah</button>' : '') +
    (mode === 'monitoring' ? '<button class="btn btn-sm btn-outline-x" onclick="twHapus(\'' + s.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button>' : '') + '</div></div>';
}
function renderSoapTw(el) {
  if (is('DOKTER', 'SUPERADMIN')) return renderSoapTwDokter(el);
  if (!V24().soapBantu) { el.innerHTML = emptyState('bi-lock', 'Tidak ada akses', 'Menu ini untuk Tim Monitoring.'); return; }
  const cur = App.ui.twEdit ? (App.data.soap || []).find(s => s.ID === App.ui.twEdit) : null;
  const d = cur ? Object.assign({}, cur, { TTV: parseJSON(cur.TTV, {}), InBody: parseJSON(cur.InBody, {}) }) : { Tanggal: todayISO(), Jam: nowTime(), Subjektif: 'Tidak ada keluhan', TTV: {}, InBody: {}, IDAtlet: App.ui.twAtlet || '' };
  const saya = soapDraf().filter(s => s.DiinputOleh === App.user.ID).sort((a, b) => String(b.UpdatedAt).localeCompare(String(a.UpdatedAt)));
  const num = (grp, f, val) => '<div><label class="form-label small mb-1">' + f[1] + '</label><div class="input-group input-group-sm"><input class="form-control" data-' + grp + '="' + f[0] + '" inputmode="decimal" placeholder="' + f[3] + '–' + f[4] + '" value="' +
    esc(val === undefined ? '' : val) + '">' + (f[2] ? '<span class="input-group-text">' + f[2] + '</span>' : '') + '</div></div>';
  el.innerHTML = pageHead('Rekam Medis', 'Pemeriksaan Triwulan', 'Bantu isi hasil pemeriksaan triwulan (tanda vital, InBody, temuan). Hasil baru terlihat oleh atlet, pelatih, dan pihak terkait setelah di-ACC dokter.') +
    '<div class="row g-3"><div class="col-xl-7"><form id="twForm" class="card-x card-pad" novalidate>' +
    (cur ? '<div class="notice notice-info mb-3"><i class="bi bi-pencil"></i><div>Mengubah input <b>' + esc(atletName(cur.IDAtlet)) + '</b>. <a href="javascript:void(0)" onclick="App.ui.twEdit=\'\';renderSection(\'soapTw\')">Batal ubah</a></div></div>' : '') +
    '<div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="twAtlet">Atlet <span class="req">*</span></label>' + (cur ? '<input class="form-control" value="' + esc(atletName(cur.IDAtlet)) + '" disabled><input type="hidden" id="twAtlet" value="' + cur.IDAtlet + '">' : atletPicker('twAtlet', d.IDAtlet, '')) + '</div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="twTgl">Tanggal</label><input type="date" class="form-control" id="twTgl" value="' + esc(d.Tanggal) + '" max="' + todayISO() + '"></div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="twJam">Jam</label><input type="time" class="form-control" id="twJam" value="' + esc(d.Jam || '') + '"></div>' +
    '<div class="col-md-6"><label class="form-label" for="twDok">Dokter tujuan</label><select class="form-select" id="twDok"><option value="">Semua dokter</option>' + (V2().dokter || []).map(x => '<option value="' + x.ID + '" ' + (d.IDDokter === x.ID ? 'selected' : '') + '>' + esc(x.Nama) + '</option>').join('') + '</select></div>' +
    '<div class="col-md-6"><label class="form-label" for="twS">Keluhan (S)</label><input class="form-control" id="twS" maxlength="500" value="' + esc(d.Subjektif || '') + '"></div></div>' +
    '<div class="sub-box mb-3"><b class="small d-block mb-2"><i class="bi bi-heart-pulse text-danger"></i> Tanda-Tanda Vital</b><div class="ttv-grid">' + TTV_F.map(f => num('ttv', f, d.TTV[f[0]])).join('') + '</div></div>' +
    '<details class="acc-x mb-3" ' + (Object.keys(d.InBody).length ? 'open' : '') + '><summary><span class="no"><i class="bi bi-person-lines-fill"></i></span><span class="grow">Hasil Tes InBody <small class="text-muted fw-normal">(opsional)</small></span></summary><div class="acc-body">' +
    '<div class="row g-2 mb-2"><div class="col-6"><label class="form-label small mb-1">Tanggal tes</label><input type="date" class="form-control form-control-sm" data-twinb="tgl" value="' + esc(d.InBody.tgl || '') + '" max="' + todayISO() + '"></div>' +
    '<div class="col-6"><label class="form-label small mb-1">Alat</label><input class="form-control form-control-sm" data-twinb="alat" maxlength="40" value="' + esc(d.InBody.alat || '') + '" placeholder="Mis. InBody 570"></div></div>' +
    '<div class="ttv-grid">' + INB_F.map(f => num('twinb', f, d.InBody[f[0]])).join('') + '</div></div></details>' +
    '<div class="mb-3"><label class="form-label" for="twO">Temuan objektif lain (O)</label><textarea class="form-control" id="twO" rows="2" maxlength="2000" placeholder="Mis. postur, ROM, tes fungsional">' + esc(d.Objektif || '') + '</textarea></div>' +
    '<div class="mb-3"><label class="form-label" for="twA">Temuan awal untuk dokter <small class="text-muted">(opsional)</small></label><textarea class="form-control" id="twA" rows="2" maxlength="1000">' + esc(d.Asesmen || '') + '</textarea></div>' +
    '<div class="mb-2"><label class="form-label" for="twC">Catatan untuk dokter</label><input class="form-control" id="twC" maxlength="500" value="' + esc(d.CatatanPengaju || '') + '" placeholder="Mis. pemeriksaan triwulan IV cabor Atletik"></div>' +
    '<div class="notice notice-lock small"><i class="bi bi-shield-lock"></i><div>Dokter melengkapi diagnosis, status kelaikan, dan rencana, lalu <b>ACC</b>. Sebelum di-ACC, hasil ini tidak terlihat oleh atlet maupun pelatih.</div></div>' +
    '<div class="d-flex gap-2 justify-content-end flex-wrap border-top pt-3"><button type="button" class="btn btn-outline-x" onclick="twKirim(true)"><i class="bi bi-skip-forward"></i> Kirim & Atlet Berikutnya</button>' +
    '<button type="submit" class="btn btn-red"><i class="bi bi-send-check"></i> ' + (cur ? 'Simpan & Kirim Ulang' : 'Kirim ke Dokter') + '</button></div></form></div>' +
    '<div class="col-xl-5"><div class="card-x"><div class="card-head"><i class="bi bi-hourglass-split text-danger"></i><h2 class="card-title-x">Input Saya (belum terbit)</h2></div><div class="card-pad d-flex flex-column gap-2">' +
    (saya.length ? saya.map(s => twKartuHTML(s, 'monitoring')).join('') : '<div class="small text-muted">Belum ada input yang menunggu ACC. Input yang sudah di-ACC dokter terbit ke rekam medis atlet.</div>') + '</div></div></div></div>';
  $('#twForm').onsubmit = ev => { ev.preventDefault(); twKirim(false); };
}
function twKumpul(grp) { const o = {}; $$('[data-' + grp + ']').forEach(i => { const k = i.dataset[grp]; const v = k === 'tgl' || k === 'alat' ? i.value.trim() : numVal(i.value); if (v !== '') o[k] = v; }); return o; }
function twKirim(lanjut) {
  const cur = App.ui.twEdit ? (App.data.soap || []).find(s => s.ID === App.ui.twEdit) : null;
  const rec = { ID: cur ? cur.ID : '', IDAtlet: $('#twAtlet').value, Tanggal: $('#twTgl').value, Jam: $('#twJam').value, IDDokter: $('#twDok').value, Subjektif: $('#twS').value.trim(),
    TTV: twKumpul('ttv'), InBody: twKumpul('twinb'), Objektif: $('#twO').value.trim(), Asesmen: $('#twA').value.trim(), CatatanPengaju: $('#twC').value.trim() };
  if (!rec.IDAtlet) return markInvalid($('#twAtlet'), 'Pilih atlet.');
  const e1 = cekRentang(TTV_F, rec.TTV, 'Tanda vital'); if (e1) return showToast('Periksa tanda vital', e1, 'warning');
  if (rec.TTV.sistol && rec.TTV.diastol && rec.TTV.diastol >= rec.TTV.sistol) return showToast('Periksa tanda vital', 'TD diastolik harus lebih kecil dari sistolik.', 'warning');
  const e2 = cekRentang(INB_F, rec.InBody, 'InBody'); if (e2) return showToast('Periksa InBody', e2, 'warning');
  if (!Object.keys(rec.TTV).length && !Object.keys(rec.InBody).length && !rec.Objektif) return showToast('Lengkapi data', 'Isi minimal tanda vital, hasil InBody, atau temuan objektif.', 'warning');
  const btns = $$('#twForm button'); btns.forEach(b => b.disabled = true);
  apiT('ajukanSoapTriwulan', rec).then(r => {
    upsertLocal('soap', r.data); App.ui.twEdit = '';
    if (lanjut) {
      const a = byId('atlet', rec.IDAtlet), l = activeAtlet().filter(x => x.Cabor === a.Cabor).sort((x, y) => x.Nama.localeCompare(y.Nama));
      const i = l.findIndex(x => x.ID === rec.IDAtlet); App.ui.twAtlet = l[i + 1] ? l[i + 1].ID : '';
    } else App.ui.twAtlet = '';
    showToast('Terkirim', r.message, 'success'); renderSection('soapTw');
  }).catch(e => { btns.forEach(b => b.disabled = false); showToast('Gagal', e.message, 'danger'); });
}
function twHapus(id) {
  confirmModal('Hapus Input', 'Hapus input pemeriksaan triwulan ini?', 'Hapus', () =>
    apiT('hapusSoapTriwulan', id).then(r => { removeLocal('soap', id); renderSection('soapTw'); showToast('Dihapus', r.message, 'success'); }).catch(e => showToast('Gagal', e.message, 'danger')));
}
function renderSoapTwDokter(el) {
  const l = soapDraf().sort((a, b) => String(a.CreatedAt).localeCompare(String(b.CreatedAt)));
  const tab = App.ui.twTab || 'menunggu';
  const rows = l.filter(s => tab === 'menunggu' ? s.StatusTerbit === 'MENUNGGU_ACC' : s.StatusTerbit !== 'MENUNGGU_ACC');
  el.innerHTML = pageHead('Rekam Medis', 'ACC Pemeriksaan Triwulan', 'Input Tim Monitoring menunggu ACC Anda. Buka "Periksa & ACC", lengkapi diagnosis, status kelaikan, dan rencana, lalu simpan untuk menerbitkan ke atlet & pelatih.') +
    '<div class="card-x"><div class="tabs-x px-3">' + [['menunggu', 'Menunggu ACC'], ['dikembalikan', 'Dikembalikan / ditolak']].map(t => '<button class="' + (tab === t[0] ? 'active' : '') + '" onclick="App.ui.twTab=\'' + t[0] + '\';renderSection(\'soapTw\')">' + t[1] +
      ' <span class="pill ' + (t[0] === 'menunggu' ? 'p-orange' : 'p-mute') + ' ms-1">' + l.filter(s => t[0] === 'menunggu' ? s.StatusTerbit === 'MENUNGGU_ACC' : s.StatusTerbit !== 'MENUNGGU_ACC').length + '</span></button>').join('') + '</div>' +
    '<div class="card-pad d-flex flex-column gap-2">' + (rows.length ? rows.map(s => twKartuHTML(s, 'dokter')).join('') : emptyState('bi-clipboard2-check', 'Tidak ada antrean', 'Input pemeriksaan triwulan dari Tim Monitoring akan muncul di sini.')) + '</div></div>';
}
function twPutus(id, aksi) {
  openModal(aksi === 'REVISI' ? 'Kembalikan ke Tim Monitoring' : 'Tolak Input', '<label class="form-label" for="twCat">Catatan <span class="req">*</span></label><textarea class="form-control" id="twCat" rows="2" maxlength="500" placeholder="' +
    (aksi === 'REVISI' ? 'Mis. lengkapi SpO2 dan suhu' : 'Mis. data ganda') + '"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnTw">' + (aksi === 'REVISI' ? 'Kembalikan' : 'Tolak') + '</button>');
  $('#btnTw').onclick = () => {
    const c = $('#twCat').value.trim();
    if (c.length < 3) return markInvalid($('#twCat'), 'Catatan wajib diisi.');
    apiT('putuskanSoapTriwulan', id, aksi, c).then(r => { closeModal(); upsertLocal('soap', r.data); rerender(); showToast('Tersimpan', r.message, 'success'); }).catch(e => showToast('Gagal', e.message, 'danger'));
  };
}
// Rekam medis: draf triwulan tampil terpisah, dengan status ACC
const _soapTimeline23 = soapTimeline;
soapTimeline = function (list) {
  const draf = list.filter(s => s.StatusTerbit && s.StatusTerbit !== 'TERBIT'), terbit = list.filter(s => !s.StatusTerbit || s.StatusTerbit === 'TERBIT');
  const atas = draf.length ? '<div class="sub-box mb-3"><b class="small d-block mb-2"><i class="bi bi-hourglass-split text-danger"></i> Pemeriksaan triwulan belum terbit</b><div class="d-flex flex-column gap-2">' +
    draf.map(s => twKartuHTML(s, is('DOKTER', 'SUPERADMIN') ? 'dokter' : 'monitoring')).join('') + '</div></div>' : '';
  return atas + (terbit.length || !draf.length ? _soapTimeline23(terbit) : '');
};
// Form SOAP dokter: membuka draf triwulan → mode ACC
const _renderSoap23 = renderSoap;
renderSoap = function (el) {
  _renderSoap23(el);
  const e = App.ui.editSoap || {}, cur = e.soapId ? byId('soap', e.soapId) : null;
  if (!cur || !cur.StatusTerbit || cur.StatusTerbit === 'TERBIT') return;
  const f = $('#soapForm'); if (!f) return;
  f.insertAdjacentHTML('afterbegin', '<div class="notice notice-amber mb-3"><i class="bi bi-clipboard2-check"></i><div><b>Pemeriksaan triwulan dari ' + esc(cur.NamaPenginput || 'Tim Monitoring') + '</b> — ' + twPill(cur.StatusTerbit).replace('pill', 'pill ms-1') +
    '<div class="small mt-1">Periksa hasil, lengkapi <b>Asesmen</b> dan <b>Status Kelaikan</b>, tambahkan rencana bila perlu, lalu klik <b>ACC & Terbitkan</b>. Setelah terbit, hasil terlihat oleh atlet & pelatih.</div>' +
    (cur.CatatanPengaju ? '<div class="small mt-1"><i class="bi bi-chat-left-text"></i> ' + esc(cur.CatatanPengaju) + '</div>' : '') + '</div></div>');
  const sb = f.querySelector('button[type=submit]');
  if (sb) sb.innerHTML = '<i class="bi bi-patch-check"></i> ACC & Terbitkan';
  if (sb) sb.insertAdjacentHTML('beforebegin', '<button type="button" class="btn btn-outline-x" onclick="twPutus(\'' + cur.ID + '\',\'REVISI\')"><i class="bi bi-arrow-return-left"></i> Kembalikan ke Monitoring</button>');
};
RENDERERS.soap = renderSoap;

// ════════════════════════════════════════════════════════════
// 4. DATA CABOR
// ════════════════════════════════════════════════════════════
function renderCabor(el) {
  if (!V24().cabor) { el.innerHTML = emptyState('bi-lock', 'Tidak ada akses', 'Data cabor dikelola Tim Monitoring dan Koordinator Manajemen.'); return; }
  const l = V2().caborData || [];
  el.innerHTML = pageHead('Pembinaan', 'Data Cabang Olahraga', 'Tambah cabor baru, nonaktifkan cabor yang tidak lagi dibina, atau hapus cabor yang belum pernah dipakai.') +
    '<div class="card-x card-pad mb-3"><form class="d-flex flex-wrap gap-2 align-items-end" id="cbForm"><div class="grow" style="min-width:220px"><label class="form-label" for="cbNama">Tambah cabor</label>' +
    '<input class="form-control" id="cbNama" maxlength="60" placeholder="Mis. Anggar"></div><button class="btn btn-red" type="submit"><i class="bi bi-plus-lg"></i> Tambah</button></form></div>' +
    '<div class="card-x"><div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Cabor</th><th>Atlet aktif</th><th>Alumni</th><th>Pelatih</th><th>Status</th><th class="actions">Aksi</th></tr></thead><tbody>' +
    l.map(c => { const pakai = c.nAtlet + c.nAlumni + c.nPelatih > 0;
      return '<tr><td data-label="Cabor"><b>' + esc(c.Nama) + '</b></td><td data-label="Atlet aktif" class="mono">' + c.nAtlet + '</td><td data-label="Alumni" class="mono">' + c.nAlumni + '</td><td data-label="Pelatih" class="mono">' + c.nPelatih + '</td>' +
        '<td data-label="Status"><div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" id="cbA_' + c.ID + '" ' + (c.Aktif === 'YA' ? 'checked' : '') + ' onchange="cbSimpan(\'' + c.ID + '\',null,this.checked)">' +
        '<label class="form-check-label small" for="cbA_' + c.ID + '">' + (c.Aktif === 'YA' ? 'Aktif' : 'Nonaktif') + '</label></div></td>' +
        '<td class="actions">' + (!pakai ? '<button class="btn btn-sm btn-outline-x" onclick="cbUbahNama(\'' + c.ID + '\')" aria-label="Ubah nama"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-danger-soft" onclick="cbHapus(\'' + c.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button>'
          : '<span class="small text-muted">dipakai</span>') + '</td></tr>'; }).join('') + '</tbody></table></div><div class="table-foot"><span>' + l.filter(c => c.Aktif === 'YA').length + ' cabor aktif dari ' + l.length + '</span></div></div>';
  $('#cbForm').onsubmit = ev => { ev.preventDefault(); const n = $('#cbNama').value.trim(); if (n.length < 3) return markInvalid($('#cbNama'), 'Nama minimal 3 huruf.'); cbSimpan('', n, true); };
}
function cbTerapkan(r) {
  App.data.v2.caborData = r.data;
  App.data.cabor = r.data.filter(c => c.Aktif === 'YA').map(c => c.Nama);
  showToast('Tersimpan', r.message, 'success'); renderSection('cabor');
}
function cbSimpan(id, nama, aktif) {
  const c = id ? (V2().caborData || []).find(x => x.ID === id) : null;
  apiT('simpanCabor', { ID: id, Nama: nama || (c && c.Nama), Aktif: aktif ? 'YA' : 'TIDAK' }).then(cbTerapkan).catch(e => { showToast('Gagal', e.message, 'danger'); renderSection('cabor'); });
}
function cbUbahNama(id) {
  const c = (V2().caborData || []).find(x => x.ID === id);
  openModal('Ubah Nama Cabor', '<label class="form-label" for="cbNamaBaru">Nama cabor</label><input class="form-control" id="cbNamaBaru" maxlength="60" value="' + esc(c.Nama) + '">',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnCb">Simpan</button>');
  $('#btnCb').onclick = () => { const n = $('#cbNamaBaru').value.trim(); if (n.length < 3) return markInvalid($('#cbNamaBaru'), 'Nama minimal 3 huruf.'); closeModal(); cbSimpan(id, n, c.Aktif === 'YA'); };
}
function cbHapus(id) {
  const c = (V2().caborData || []).find(x => x.ID === id);
  confirmModal('Hapus Cabor', 'Hapus cabor <b>' + esc(c.Nama) + '</b>?', 'Hapus', () => apiT('hapusCabor', id).then(cbTerapkan).catch(e => showToast('Gagal', e.message, 'danger')));
}

// ════════════════════════════════════════════════════════════
// 5. PROFIL ATLET, MENU, LENCANA, PANDUAN
// ════════════════════════════════════════════════════════════
STATUS_TRACER.indexOf('Promosi Pembinaan Lain') < 0 && STATUS_TRACER.splice(3, 0, 'Promosi Pembinaan Lain');
Object.assign(RENDERERS, { persetujuan: renderPersetujuan, statusAtlet: renderStatusAtlet, soapTw: renderSoapTw, cabor: renderCabor });
Object.assign(SEC_MOD, { soapTw: 'mod.medis' });
Object.assign(SEC_SUB, { persetujuan: 'sub.accakun', statusAtlet: 'sub.statusatlet', soapTw: 'sub.soapbantu', cabor: 'sub.kelolacabor' });
const MPST = M('persetujuan', 'bi-person-check', 'Persetujuan Akun'), MSTA = M('statusAtlet', 'bi-signpost-2', 'Status & Riwayat Atlet'), MCAB = M('cabor', 'bi-trophy', 'Data Cabor'),
  MINV = M('inventaris', 'bi-box-seam', 'Inventaris Posko');
['MONITORING', 'KOORDINATOR'].forEach(r => { sisipMenu(r, 'dashboard', [MPST]); sisipMenu(r, 'atlet', [MSTA]); sisipMenu(r, 'tracerAdmin', [MCAB]); sisipMenu(r, 'laporan', [MINV]); });
sisipMenu('MONITORING', 'tesKes', [M('soapTw', 'bi-clipboard2-pulse', 'Pemeriksaan Triwulan')]);
sisipMenu('DOKTER', 'soap', [M('soapTw', 'bi-patch-check', 'ACC Triwulan')]);
sisipMenu('SUPERADMIN', 'atlet', [MSTA]); sisipMenu('SUPERADMIN', 'tracerAdmin', [MCAB]); sisipMenu('SUPERADMIN', 'absensi', [M('soapTw', 'bi-patch-check', 'ACC Triwulan')]);
sisipMenu('PELATIH', 'atlet', [M('statusAtlet', 'bi-signpost-2', 'Promosi & Degradasi')]);
sisipMenu('ATLET', 'rekam', [M('statusAtlet', 'bi-signpost-2', 'Riwayat Pembinaan')]);
['DINAS', 'PIMPINAN', 'PENGAWAS', 'KEUANGAN', 'PENDUKUNG', 'PSIKOLOG', 'DOKTER', 'FISIOTERAPIS'].forEach(r => {
  const l = MENU2[r]; if (!l || l.some(m => m[0] === 'inventaris')) return;
  const anc = ['laporan', 'jfisio', 'atlet', 'izin', 'dashboard'].find(k => l.some(m => m[0] === k));
  sisipMenu(r, anc, [MINV]);
});
const _navBadge23 = navBadgeV2;
navBadgeV2 = function (sec) {
  if (sec === 'persetujuan') return akunMenunggu().length;
  if (sec === 'statusAtlet') return V24().statusAtlet === 'rw' ? pengajuanList().filter(p => p.Status === 'MENUNGGU').length : 0;
  if (sec === 'soapTw') return is('DOKTER', 'SUPERADMIN') ? soapDraf().filter(s => s.StatusTerbit === 'MENUNGGU_ACC').length : soapDraf().filter(s => s.DiinputOleh === App.user.ID && s.StatusTerbit === 'REVISI').length;
  return _navBadge23(sec);
};

// Panduan per peran v2.4
(function panduan24() {
  const P = PANDUAN23, ganti = (k, judul, teks) => { const s = (P[k] || {}).s; if (!s) return; const i = s.findIndex(x => x[0] === judul); if (i > -1) s[i][1] = teks; };
  const tambah = (k, langkah) => { if (P[k]) P[k].s.push(...langkah); };
  ganti('AKUN', 'Tunggu persetujuan', 'Status akun <b>Menunggu</b> sampai <b>Tim Monitoring</b> atau <b>Koordinator Manajemen</b> menyetujui; Anda menerima email saat akun aktif. Akun juga dapat langsung dibuatkan oleh admin.');
  const INV = ['Inventaris posko', '<b>Inventaris Posko</b>: tambah barang baru, catat barang <b>masuk</b> dan <b>keluar</b> (Mutasi) setiap memakai atau menerima obat/alat di posko pelayanan PPLM. Stok di bawah minimum ditandai.'];
  ['DOKTER', 'FISIOTERAPIS', 'PSIKOLOG', 'DINAS', 'PENDUKUNG'].forEach(k => tambah(k, [INV]));
  tambah('DOKTER', [['ACC pemeriksaan triwulan', '<b>ACC Triwulan</b>: buka input Tim Monitoring → <b>Periksa & ACC</b> → lengkapi asesmen, status kelaikan, dan rencana → <b>ACC & Terbitkan</b>. Hasil baru terlihat oleh atlet & pelatih setelah terbit. Bila data kurang, pilih <b>Kembalikan</b> dengan catatan.']]);
  tambah('PELATIH', [['Ajukan promosi/degradasi', '<b>Promosi & Degradasi</b> → <b>Ajukan atlet</b> → pilih atlet, promosi (tujuan PELATDA, PELATNAS, dll.) atau degradasi → centang dasar pengajuan, tulis alasan, lampirkan bukti bila ada → <b>Kirim pengajuan</b>. Bila statusnya <b>Perlu dilengkapi</b>, tekan <b>Lengkapi</b> lalu kirim ulang.'],
    ['Riwayat pembinaan', 'Buka profil atlet → tab <b>Status & Riwayat</b> untuk melihat riwayat masuk, prestasi, promosi, dan degradasi.']]);
  const KELOLA = [['Persetujuan akun', '<b>Persetujuan Akun</b>: periksa pendaftaran baru → <b>Setujui</b> (tentukan peran, cabor, dan hubungkan data atlet) atau <b>Tolak</b> dengan alasan.'],
    ['Promosi & degradasi', '<b>Promosi & Degradasi</b> → <b>Tinjau</b>: baca alasan, lampiran, dan data atlet → <b>Setujui</b>, <b>Kembalikan</b> (minta dilengkapi), atau <b>Tolak</b>. Satu keputusan dari Tim Monitoring, Koordinator, atau Admin sudah cukup. Rekap per cabor dan unduhan Excel/PDF ada di halaman yang sama.'],
    ['Status atlet', '<b>Status & Riwayat Atlet</b> → tab <b>Atlet & Alumni</b>: <b>Ubah status</b> (promosi, degradasi, keluar) atau <b>Aktif kembali</b>. Atlet yang keluar otomatis menjadi alumni dan masuk tracer study.'],
    ['Riwayat pembinaan', 'Profil atlet → <b>Status & Riwayat</b> → <b>Tambah Riwayat</b> (masuk PPLM, prestasi, mutasi) atau ubah/hapus entri yang salah. Menambah riwayat tidak mengubah status aktif.'],
    ['Data cabor', '<b>Data Cabor</b>: tambah cabor baru, nonaktifkan cabor yang tidak dibina, atau hapus cabor yang belum pernah dipakai.'], INV];
  tambah('MONITORING', KELOLA.concat([['Pemeriksaan triwulan', '<b>Pemeriksaan Triwulan</b> → pilih atlet → isi tanda vital, InBody, temuan → <b>Kirim ke Dokter</b> (atau <b>Kirim & Atlet Berikutnya</b> untuk input beruntun). Hasil terbit setelah di-ACC dokter; input yang dikembalikan dokter ditandai <b>Perlu diperbaiki</b>.']]));
  tambah('KOORDINATOR', KELOLA);
  tambah('ATLET', [['Riwayat pembinaan', '<b>Riwayat Pembinaan</b>: catatan masuk PPLM, prestasi, promosi, dan perubahan status Anda.']]);
  tambah('SUPERADMIN', [['Pengelolaan v2.4', 'Persetujuan akun, status atlet, data cabor, dan inventaris posko kini juga dapat dikerjakan Tim Monitoring & Koordinator. Akun Super Admin tidak ditampilkan kepada pengguna lain (tertulis "Admin").']]);
})();

// ════════════════════════════════════════════════════════════
// FULL-STACK v2.5 — tambahan frontend (GitHub Pages + REST API)
// ════════════════════════════════════════════════════════════

// ── Awal aplikasi: cek konfigurasi, logo, pelacak aktivitas, service worker ──
function initApp() {
  if (!window.SimpasApi || !SimpasApi.valid) { tampilKonfigKurang(); return; }
  App.aktifAt = Date.now();
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, () => { App.aktifAt = Date.now(); }, { passive: true }));
  terapkanLogoTersimpan();
  initAppAsli_();
  if (Date.now() - Number(store.get('logoCekAt', 0)) > 21600000) setTimeout(segarkanLogo, 1500);   // v2.7.1: logo jarang berubah → cek ≤ 1×/6 jam
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
function tampilKonfigKurang() {
  const o = $('#loadingOverlay');
  if (!o) return;
  o.innerHTML = '<div style="max-width:520px;padding:24px;text-align:left"><h1 class="page-title" style="font-size:22px">Konfigurasi belum lengkap</h1>' +
    '<p class="mt-2">Buka berkas <code>js/config.js</code> di repositori GitHub, lalu isi <code>GAS_URL</code> dengan URL Web App Apps Script yang berakhiran <code>/exec</code>.</p>' +
    '<pre style="white-space:pre-wrap;background:#0B2545;color:#fff;padding:12px;border-radius:10px;font-size:13px">window.SIMPAS_CONFIG = {\n  GAS_URL: \'https://script.google.com/macros/s/AKfy…/exec\'\n};</pre>' +
    '<p class="small text-muted mb-0">Setelah disimpan dan di-push, muat ulang halaman ini (Ctrl+Shift+R).</p></div>';
}

// ── Logo kustom (unggahan Super Admin) disimpan di perangkat agar tampil seketika ──
function terapkanLogoTersimpan() {
  const L = store.get('logoKustom', null);
  if (!L) return;
  if (L.utama) window.LOGO_SRC = L.utama;
  if (L.dispora) window.LOGO_DISPORA = L.dispora;
  if (L.dki) window.LOGO_DKI = L.dki;
  $$('#loadingOverlay img').forEach(img => { if (L.utama) img.src = L.utama; });
}
function segarkanLogo() {
  api('logoAktif').then(r => {
    const L = r.data || {};
    const bawaan = { utama: window.LOGO_BAWAAN, dispora: window.LOGO_DISPORA_BAWAAN, dki: window.LOGO_DKI_BAWAAN };
    window.LOGO_SRC = L.utama || bawaan.utama; window.LOGO_DISPORA = L.dispora || bawaan.dispora; window.LOGO_DKI = L.dki || bawaan.dki;
    if (L.utama || L.dispora || L.dki) store.set('logoKustom', L); else store.del('logoKustom');
    store.set('logoCekAt', Date.now());
    $$('[data-logo]').forEach(img => img.src = window.LOGO_SRC);
    $$('[data-logo-dispora]').forEach(img => img.src = window.LOGO_DISPORA);
    $$('[data-logo-dki]').forEach(img => img.src = window.LOGO_DKI);
  }).catch(() => {});
}

// ── Tampil seketika saat muat ulang: snapshot data di sessionStorage (hilang saat tab ditutup/keluar) ──
const SNAP_KEY = 'simpas_snap';
function kunciSnapshot() { return App.token ? String(App.token).slice(-24) : ''; }
function simpanSnapshot(d) {
  try {
    const s = JSON.stringify({ k: kunciSnapshot(), t: Date.now(), d: d });
    if (s.length < 4500000) sessionStorage.setItem(SNAP_KEY, s); else sessionStorage.removeItem(SNAP_KEY);
  } catch (e) { try { sessionStorage.removeItem(SNAP_KEY); } catch (e2) {} }
}
function bacaSnapshot() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SNAP_KEY) || 'null');
    if (!s || s.k !== kunciSnapshot() || Date.now() - s.t > 12 * 3600000) return null;
    return s.d;
  } catch (e) { return null; }
}
function hapusSnapshot() { try { sessionStorage.removeItem(SNAP_KEY); } catch (e) {} }

function applyBootstrap(d) {
  applyBootstrapAsli_(d);
  App.data.fs = d.fs || App.data.fs || {};
  if (!App._dariSnapshot) simpanSnapshot(d);
}
function tokenClear() { tokenClearAsli_(); hapusSnapshot(); }

function loadBootstrap(first) {
  const snap = first ? bacaSnapshot() : null;
  if (snap) {
    try {
      App._dariSnapshot = true;
      applyBootstrap(snap);
      App._dariSnapshot = false;
      showView('view-app');
      renderNavigation();
      const start = store.get('lastSection_' + App.user.ID, null);
      navigateTo(start && canSee(start) ? start : homeSection(), { noHistory: true });
      hideLoading();
      App.lastRefresh = 0;
      setTimeout(segarkanLatar, 0);                  // segarkan dari server di latar
      return Promise.resolve();
    } catch (e) { App._dariSnapshot = false; hapusSnapshot(); }
  }
  return loadBootstrapAsli_(first);
}

/** Segarkan bootstrap di latar (dipakai setelah tampil dari snapshot; tidak menunggu permintaan lain selesai). */
function segarkanLatar() {
  if (!App.token) return;
  apiT('getBootstrap').then(res => {
    applyBootstrap(res.data);
    renderNavigation();
    App.lastRefresh = Date.now();
    if (!App.ui.dirty) rerender();
  }).catch(() => {});
}

// ── Indikator kecepatan server di lencana sinkron ──
const _setSyncAsli = setSync;
setSync = function () {
  _setSyncAsli();
  const b = $('#syncBadge');
  if (b && window.SimpasApi && SimpasApi.stat.n) b.title = 'Respons server terakhir ' + SimpasApi.stat.terakhirMs + ' ms (rata-rata ' + SimpasApi.stat.rata + ' ms)';
};

// ── Pasang aplikasi (PWA asli: halaman ini sendiri yang dipasang) ──
window._bip = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._bip = e; if (App.section === 'pasang') renderSection('pasang'); });
window.addEventListener('appinstalled', () => { window._bip = null; showToast('Terpasang', 'SI PPLM sudah terpasang di perangkat ini.', 'success'); });
function renderPasang(el) {
  renderPasangAsli_(el);
  const setel = $('#pwaUrl', el);
  if (setel) { const c = setel.closest('.card-x'); if (c) c.remove(); }
  const p = deteksiPerangkat();
  if (p.standalone) return;
  const hero = document.createElement('div');
  hero.className = 'card-x card-pad mb-3 pasang-hero';
  hero.innerHTML = '<div class="d-flex align-items-center gap-3 flex-wrap"><img data-logo alt="" src="' + esc(window.LOGO_SRC || '') + '" style="height:56px;width:56px;object-fit:contain;border-radius:14px;background:#fff;padding:4px">' +
    '<div class="grow min-w-0"><b class="d-block">Sistem Informasi PPLM (SI PPLM) · DKI Jakarta</b><small class="text-muted text-break">' + esc(location.origin + location.pathname) + '</small></div>' +
    (window._bip ? '<button class="btn btn-orange" onclick="pasangSekarang()"><i class="bi bi-download"></i> Pasang sekarang</button>'
      : '<span class="small text-muted">' + (p.ios ? 'iPhone/iPad: ikuti langkah Safari di bawah.' : 'Tombol pasang muncul otomatis bila peramban mendukung; bila tidak, ikuti langkah di bawah.') + '</span>') +
    '<button class="btn btn-outline-x" onclick="salinTeks(location.origin + location.pathname)"><i class="bi bi-copy"></i> Salin alamat</button></div>';
  const head = $('.page-head', el);
  if (head && head.parentNode) head.parentNode.insertBefore(hero, head.nextSibling);
  if (is('SUPERADMIN')) {
    const info = document.createElement('div');
    info.className = 'notice notice-info small mt-3';
    info.innerHTML = '<i class="bi bi-link-45deg"></i><div>Alamat aplikasi untuk tautan di email (tracer study, konsol) diatur di menu <b>Database &amp; Impor</b>.</div>';
    el.querySelector('.field-narrow') ? el.querySelector('.field-narrow').appendChild(info) : el.appendChild(info);
  }
}
function pasangSekarang() {
  if (!window._bip) return;
  window._bip.prompt();
  window._bip.userChoice.finally(() => { window._bip = null; renderSection('pasang'); });
}

// ════════════════════════════════════════════════════════════
// MENU SUPER ADMIN: DATABASE & IMPOR (alamat aplikasi, impor app lama, Supabase)
// ════════════════════════════════════════════════════════════
sisipMenu('SUPERADMIN', 'pengaturan', [M('dbfs', 'bi-database-gear', 'Database & Impor')]);
RENDERERS.dbfs = renderDbfs;
App.dbfs = App.dbfs || { sumber: '', lap: null, prog: null, supa: null, rahasia: null };

function renderDbfs(el) {
  if (!is('SUPERADMIN')) { el.innerHTML = lockedPanel('Hanya Super Admin.'); return; }
  const S = App.dbfs, fs = App.data.fs || {}, db = S.supa || fs.db || {};
  const urlSaran = location.origin + location.pathname.replace(/index\.html$/, '');
  el.innerHTML = '<div class="field-narrow">' + pageHead('Administrasi', 'Database & Impor', 'Alamat aplikasi, impor data dari SIMPAS lama, dan database Supabase (opsional).') +
    // 1) Alamat aplikasi
    '<div class="card-x card-pad mb-3"><b class="d-block mb-1"><i class="bi bi-link-45deg text-danger"></i> Alamat aplikasi (GitHub Pages)</b>' +
    '<p class="small text-muted">Dipakai untuk tautan di email (undangan tracer study, konsol). Isi dengan alamat yang dibuka pengguna.</p>' +
    '<div class="d-flex gap-2 flex-wrap"><input class="form-control grow" id="fsUrl" value="' + esc(fs.frontendUrl || '') + '" placeholder="' + esc(urlSaran) + '" style="min-width:220px">' +
    '<button class="btn btn-outline-x" onclick="$(\'#fsUrl\').value=\'' + esc(urlSaran) + '\'">Pakai alamat ini</button>' +
    '<button class="btn btn-navy" onclick="dbfsSimpanUrl(this)"><i class="bi bi-save"></i> Simpan</button></div>' +
    '<div class="small text-muted mt-2">Versi backend: <b>' + esc(fs.versi || '-') + '</b> · Respons server rata-rata: <b>' + (window.SimpasApi ? SimpasApi.stat.rata : 0) + ' ms</b></div></div>' +
    // 2) Impor app lama
    '<div class="card-x card-pad mb-3"><b class="d-block mb-1"><i class="bi bi-box-arrow-in-down text-danger"></i> Impor data dari SIMPAS lama</b>' +
    '<p class="small text-muted mb-2">Spreadsheet lama hanya <b>dibaca</b>. Aman diulang: data yang sama tidak menjadi ganda. Jalankan <b>Pindai</b> dulu, lalu <b>Jalankan Impor</b>. Ulangi impor sekali lagi tepat sebelum pengguna pindah ke alamat baru (menangkap data terbaru).</p>' +
    '<label class="form-label small" for="migSumber">URL atau ID spreadsheet lama (DB_SIMPAS_PPLM_DKI)</label>' +
    '<input class="form-control" id="migSumber" value="' + esc(S.sumber) + '" placeholder="https://docs.google.com/spreadsheets/d/…/edit">' +
    '<div class="form-check mt-2"><input class="form-check-input" type="checkbox" id="migTimpa"><label class="form-check-label small" for="migTimpa">Timpa data yang sudah ada di app baru (bawaan: hanya data lama yang lebih baru yang memperbarui)</label></div>' +
    '<div class="d-flex gap-2 flex-wrap mt-2"><button class="btn btn-outline-x" id="migPindai" onclick="dbfsMigrasi(true, this)"><i class="bi bi-search"></i> Pindai (tanpa menulis)</button>' +
    '<button class="btn btn-orange" id="migJalan" onclick="dbfsMigrasi(false, this)"><i class="bi bi-play-fill"></i> Jalankan Impor</button></div>' +
    dbfsProgresHTML(S.prog) + dbfsLaporanHTML(S.lap) +
    '<details class="mt-3"><summary class="small fw-semibold">Uji sandi akun lama (memastikan PASSWORD_PEPPER sudah disalin)</summary>' +
    '<div class="row g-2 mt-1"><div class="col-sm-5"><input class="form-control" id="migEmail" placeholder="email akun lama" autocomplete="off"></div>' +
    '<div class="col-sm-4"><input class="form-control" id="migSandi" type="password" placeholder="sandi akun itu" autocomplete="new-password"></div>' +
    '<div class="col-sm-3"><button class="btn btn-outline-x w-100" onclick="dbfsUjiSandi(this)">Uji</button></div></div></details></div>' +
    // 3) Supabase
    '<div class="card-x card-pad mb-3"><b class="d-block mb-1"><i class="bi bi-database text-danger"></i> Database Supabase (opsional)</b>' +
    '<p class="small text-muted mb-2">Bawaan memakai Google Sheets. Supabase (PostgreSQL) cocok bila data sudah sangat besar. Browser tidak pernah terhubung langsung ke Supabase — semua lewat server Apps Script.</p>' +
    '<div class="d-flex flex-wrap gap-2 mb-2"><span class="pill ' + (db.mode === 'SUPABASE' ? 'p-ok' : 'p-info') + '">Mode: ' + (db.mode === 'SUPABASE' ? 'Supabase' : 'Google Sheets') + '</span>' +
    (db.host ? '<span class="pill p-mute">' + esc(db.host) + '</span>' : '') + (db.versiSql ? '<span class="pill p-mute">SQL ' + esc(db.versiSql) + '</span>' : '') +
    (db.kunci ? '<span class="pill p-warn">Perubahan data dijeda</span>' : '') + '</div>' +
    (db.galat ? '<div class="notice notice-amber small"><i class="bi bi-exclamation-triangle"></i><div>' + esc(db.galat) + '</div></div>' : '') +
    '<ol class="small ps-3 mb-2"><li>Buat proyek di supabase.com → <b>SQL Editor</b> → tempel SQL setup → <b>Run</b>.</li><li>Isi alamat proyek &amp; kunci <i>service_role / secret</i> di bawah → <b>Uji koneksi</b>.</li><li><b>Salin data ke Supabase</b> (boleh berulang), lalu <b>Pindah ke Supabase</b>.</li></ol>' +
    '<div class="row g-2"><div class="col-md-6"><label class="form-label small" for="supaUrl">Alamat proyek (Project URL)</label><input class="form-control" id="supaUrl" placeholder="' + esc(dbfsSamar('SUPABASE_URL') || 'https://abcdxyz.supabase.co') + '" autocomplete="off"></div>' +
    '<div class="col-md-6"><label class="form-label small" for="supaKey">Kunci service_role / secret</label><input class="form-control" id="supaKey" type="password" placeholder="' + esc(dbfsSamar('SUPABASE_SERVICE_KEY') || 'sb_secret_… atau eyJ…') + '" autocomplete="new-password"></div></div>' +
    '<div class="d-flex gap-2 flex-wrap mt-2"><button class="btn btn-navy" onclick="dbfsSimpanSupa(this)"><i class="bi bi-key"></i> Simpan kredensial</button>' +
    '<button class="btn btn-outline-x" onclick="dbfsSql(this)"><i class="bi bi-filetype-sql"></i> Salin SQL setup</button>' +
    '<button class="btn btn-outline-x" onclick="dbfsUji(this)"><i class="bi bi-plug"></i> Uji koneksi</button></div>' +
    '<div class="d-flex gap-2 flex-wrap mt-2">' + (db.mode === 'SUPABASE'
      ? '<button class="btn btn-outline-x" onclick="dbfsPindah(\'SHEETS\', this)"><i class="bi bi-arrow-counterclockwise"></i> Kembali ke Google Sheets</button>'
      : '<button class="btn btn-outline-x" onclick="dbfsSalin(this)"><i class="bi bi-cloud-upload"></i> Salin data ke Supabase</button>' +
        '<button class="btn btn-orange" onclick="dbfsPindah(\'SUPABASE\', this)"><i class="bi bi-database-check"></i> Pindah ke Supabase</button>') + '</div>' +
    '<div id="supaProg"></div><textarea id="supaSqlBox" class="form-control mt-2 mono small" rows="6" hidden readonly></textarea></div></div>';
  if (!S.supa && !S._muat) {
    S._muat = true;
    Promise.all([apiT('supaStatus'), apiT('statusRahasia')]).then(([a, b]) => { S.supa = a.data; S.rahasia = b.data; if (App.section === 'dbfs') renderSection('dbfs'); })
      .catch(() => {}).finally(() => { S._muat = false; });
  }
}
function dbfsSamar(k) { const r = (App.dbfs.rahasia || []).find(x => x.kunci === k); return r && r.ada ? r.samar : ''; }
function dbfsProgresHTML(p) {
  if (!p) return '';
  const pct = p.total ? Math.round(p.unit / p.total * 100) : 0;
  return '<div class="mt-3"><div class="d-flex justify-content-between small"><span>' + esc(p.label || '') + '</span><span>' + p.unit + '/' + p.total + '</span></div>' +
    '<div class="progress" style="height:8px"><div class="progress-bar" style="width:' + pct + '%"></div></div></div>';
}
function dbfsLaporanHTML(L) {
  if (!L) return '';
  const tot = L.lap.reduce((s, x) => { s.a += x.sumber || 0; s.t += x.tambah || 0; s.u += x.ubah || 0; s.l += x.lewati || 0; return s; }, { a: 0, t: 0, u: 0, l: 0 });
  return '<div class="mt-3"><div class="notice ' + (L.dryRun ? 'notice-info' : 'notice-info') + ' small"><i class="bi ' + (L.dryRun ? 'bi-search' : 'bi-check2-circle') + '"></i><div><b>' + (L.dryRun ? 'Hasil pindai (belum ada yang ditulis)' : 'Impor selesai') + '</b> — sumber: ' + esc(L.sumber.nama) +
    '. Total ' + tot.a + ' baris lama · ' + tot.t + ' ditambah · ' + tot.u + ' diperbarui · ' + tot.l + ' dilewati.</div></div>' +
    (L.peringatan.length ? '<div class="notice notice-amber small"><i class="bi bi-exclamation-triangle"></i><div><b>Perhatian</b><ul class="mb-0 ps-3">' + L.peringatan.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div></div>' : '') +
    '<div class="table-responsive"><table class="table table-sm small"><thead><tr><th>Data</th><th class="text-end">Di app lama</th><th class="text-end">Ditambah</th><th class="text-end">Diperbarui</th><th class="text-end">Dilewati</th></tr></thead><tbody>' +
    L.lap.map(x => x.galat ? '<tr><td>' + esc(x.t) + '</td><td colspan="4" class="text-danger">' + esc(x.galat) + '</td></tr>'
      : '<tr><td>' + esc(x.t) + '</td><td class="text-end">' + x.sumber + '</td><td class="text-end">' + x.tambah + '</td><td class="text-end">' + x.ubah + '</td><td class="text-end">' + x.lewati + '</td></tr>').join('') +
    '</tbody></table></div></div>';
}
/** Ulangi panggilan bertahap sampai server menyatakan selesai. */
async function dbfsBertahap(fn, args, onProg) {
  let cursor = null, r;
  for (let i = 0; i < 400; i++) {
    r = await apiT(fn, ...args, cursor);
    if (onProg) onProg(r.data);
    if (r.data.selesai || !r.data.cursor) return r;
    cursor = r.data.cursor;
  }
  throw new Error('Proses terlalu panjang — jalankan lagi untuk melanjutkan.');
}
function dbfsSimpanUrl(btn) {
  btnBusy(btn, true, 'Menyimpan…');
  apiT('simpanUrlFrontend', $('#fsUrl').value.trim()).then(r => { App.data.fs = Object.assign({}, App.data.fs, r.data); showToast('Tersimpan', r.message, 'success'); renderSection('dbfs'); })
    .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
async function dbfsMigrasi(dry, btn) {
  const S = App.dbfs, sumber = $('#migSumber').value.trim(), timpa = $('#migTimpa').checked;
  if (!sumber) return showToast('Lengkapi', 'Tempel URL spreadsheet SIMPAS lama.', 'warning');
  if (!dry && !confirm('Jalankan impor sekarang? Data lama akan ditulis ke app baru (aman diulang).' + (timpa ? '\n\nOpsi TIMPA aktif: data di app baru akan ditimpa data lama.' : ''))) return;
  S.sumber = sumber; S.lap = null;
  btnBusy(btn, true, dry ? 'Memindai…' : 'Mengimpor…');
  try {
    const r = await dbfsBertahap(dry ? 'migrasiPindai' : 'migrasiJalankan', [sumber, { timpa: timpa }], d => {
      S.prog = { unit: d.unit, total: d.total, label: (dry ? 'Memindai ' : 'Mengimpor ') + (d.lap.length ? d.lap[d.lap.length - 1].t : '') };
      if (App.section === 'dbfs') renderSection('dbfs');
    });
    S.prog = null; S.lap = r.data;
    showToast(dry ? 'Pindai selesai' : 'Impor selesai', r.message, 'success');
    if (!dry) refreshData(false);
  } catch (e) { S.prog = null; showToast('Gagal', e.message, 'danger'); }
  if (App.section === 'dbfs') renderSection('dbfs');
}
function dbfsUjiSandi(btn) {
  btnBusy(btn, true, '…');
  apiT('migrasiUjiSandi', $('#migSumber').value.trim(), $('#migEmail').value.trim(), $('#migSandi').value)
    .then(r => { $('#migSandi').value = ''; btnBusy(btn, false); showToast(r.data.cocok ? 'Cocok' : 'Tidak cocok', r.message, r.data.cocok ? 'success' : 'warning'); })
    .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
async function dbfsSimpanSupa(btn) {
  const url = $('#supaUrl').value.trim(), key = $('#supaKey').value.trim();
  if (!url && !key) return showToast('Lengkapi', 'Isi alamat dan/atau kunci yang ingin disimpan.', 'warning');
  btnBusy(btn, true, 'Menyimpan…');
  try {
    if (url) await apiT('simpanRahasia', 'SUPABASE_URL', url);
    if (key) await apiT('simpanRahasia', 'SUPABASE_SERVICE_KEY', key);
    $('#supaKey').value = '';
    const [a, b] = await Promise.all([apiT('supaStatus'), apiT('statusRahasia')]);
    App.dbfs.supa = a.data; App.dbfs.rahasia = b.data;
    showToast('Tersimpan', 'Kredensial disimpan di Script Properties (tidak pernah dikirim balik ke browser).', 'success');
  } catch (e) { showToast('Gagal', e.message, 'danger'); }
  renderSection('dbfs');
}
function dbfsSql(btn) {
  btnBusy(btn, true, '…');
  apiT('supaSqlSetup').then(r => {
    btnBusy(btn, false);
    const box = $('#supaSqlBox'); box.hidden = false; box.value = r.data.sql; box.select();
    const ok = () => showToast('Disalin', 'SQL setup disalin. Tempel di Supabase → SQL Editor → Run.', 'success');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(r.data.sql).then(ok).catch(() => showToast('Salin manual', 'Tekan Ctrl+C pada kotak SQL.', 'info'));
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
function dbfsUji(btn) {
  btnBusy(btn, true, 'Menguji…');
  apiT('supaUji').then(r => { btnBusy(btn, false); showToast(r.data.jumlahKurang ? 'Perlu SQL ulang' : 'Terhubung', r.message, r.data.jumlahKurang ? 'warning' : 'success'); return apiT('supaStatus'); })
    .then(a => { if (a) { App.dbfs.supa = a.data; renderSection('dbfs'); } })
    .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
async function dbfsJalanSalin(arah) {
  const box = $('#supaProg');
  return dbfsBertahap('supaSalinLangkah', [arah], d => { if (box) box.innerHTML = dbfsProgresHTML({ unit: d.unit, total: d.total, label: 'Menyalin ' + (d.sedang || '') + ' · ' + d.baris + ' baris' }); });
}
async function dbfsSalin(btn) {
  btnBusy(btn, true, 'Menyalin…');
  try { const r = await dbfsJalanSalin('KE_SUPABASE'); showToast('Selesai', r.message + ' Aplikasi tetap memakai Google Sheets sampai Anda menekan "Pindah ke Supabase".', 'success'); }
  catch (e) { showToast('Gagal menyalin', e.message, 'danger'); }
  btnBusy(btn, false);
  const a = await apiT('supaStatus').catch(() => null); if (a) App.dbfs.supa = a.data;
  renderSection('dbfs');
}
async function dbfsPindah(mode, btn) {
  const keSupa = mode === 'SUPABASE';
  if (!confirm((keSupa ? 'Pindah ke Supabase?' : 'Kembali ke Google Sheets?') + '\n\nPerubahan data oleh semua pengguna dijeda selama penyalinan akhir (beberapa menit). Lanjutkan?')) return;
  btnBusy(btn, true, 'Memindahkan…');
  try {
    await apiT('supaAturMode', 'KUNCI');
    await dbfsJalanSalin(keSupa ? 'KE_SUPABASE' : 'KE_SHEETS');
    const r = await apiT('supaAturMode', mode, {});
    App.dbfs.supa = r.data;
    showToast('Berhasil', r.message, 'success');
    hapusSnapshot(); refreshData(false);
  } catch (e) {
    await apiT('supaAturMode', 'BUKA').catch(() => {});
    showToast('Gagal memindahkan', e.message + ' Mode database tidak berubah.', 'danger');
  }
  btnBusy(btn, false);
  renderSection('dbfs');
}
