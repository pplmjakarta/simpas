/*! Sistem Informasi PPLM DKI Jakarta (SI PPLM) — v2.6.1 · js/fitur.js
 *  v2.6.1: absensi ramah HP · v2.6.0: Tes psikologi dinamis & terawasi · Pengajuan layanan medis oleh pelatih · Kondisi awal & progres atlet · Fitur setiap akun
 *  Dimuat SETELAH js/app.js. Mengganti fungsi lama lewat window.<nama> = function … (bukan deklarasi ulang). */

const V26 = () => (V2().v26 || { kap: {}, psi: {}, pengajuan: [], progres: [], aspek: {}, rekomendasi: {}, pelanggaran: {}, jenisLayanan: [] });
const F26 = { gbr: {}, audio: null, suaraAktif: false };

// ════════════════════════════════════════════════════════════
// MENU, RENDERER, LENCANA
// ════════════════════════════════════════════════════════════
const FA_MENU_PERAN = ['SUPERADMIN', 'MONITORING', 'KOORDINATOR'];   // v2.8.1: menu Fitur Setiap Akun
(function pasangMenu26() {
  const T = M('psiTes', 'bi-ui-checks-grid', 'Tes Psikologi Dinamis');
  sisipMenu('PSIKOLOG', 'psikologi', [T]); sisipMenu('SUPERADMIN', 'psikologi', [T]);
  const U = M('psiUjian', 'bi-shield-lock', 'Tes Diawasi Psikolog');
  sisipMenu('ATLET', 'tes', [U]); sisipMenu('PELATIH', 'grafik', [U]);
  sisipMenu('PELATIH', 'antrean', [M('ajuLayanan', 'bi-send-plus', 'Pengajuan Layanan Medis')]);
  sisipMenu('ATLET', 'layanan', [M('ajuLayanan', 'bi-send-check', 'Pengajuan dari Pelatih')]);
  ['DOKTER', 'FISIOTERAPIS', 'MASSEUR', 'PSIKOLOG', 'SUPERADMIN'].forEach(r => sisipMenu(r, 'antrean', [M('ajuLayanan', 'bi-inbox', 'Pengajuan dari Pelatih')]));
  ['MONITORING', 'KOORDINATOR', 'PIMPINAN', 'DINAS', 'PENGAWAS'].forEach(r => sisipMenu(r, 'antrean', [M('ajuLayanan', 'bi-inbox', 'Pengajuan Layanan')]));
  const P = M('progres', 'bi-graph-up', 'Kondisi & Progres Atlet');
  sisipMenu('PSIKOLOG', 'psiTes', [P]); sisipMenu('SC', 'atlet', [P]); sisipMenu('PELATIH', 'atlet', [P]);
  ['DOKTER', 'FISIOTERAPIS'].forEach(r => sisipMenu(r, 'ajuLayanan', [P]));
  ['MONITORING', 'KOORDINATOR', 'PIMPINAN', 'DINAS', 'SUPERADMIN'].forEach(r => sisipMenu(r, 'atlet', [P]));
  sisipMenu('ATLET', 'rekam', [M('progres', 'bi-graph-up', 'Progres Saya')]);
  Object.keys(MENU2).forEach(r => {
    const l = MENU2[r];
    if (FA_MENU_PERAN.indexOf(r) < 0) return;            // v2.8.1: hanya Super Admin, Tim Monitoring, Koordinator
    if (l.some(m => m[0] === 'fiturAkun')) return;
    const i = l.findIndex(m => m[0] === 'panduan');
    l.splice(i > -1 ? i : l.length, 0, M('fiturAkun', 'bi-grid-3x3-gap', 'Fitur Setiap Akun'));
  });
  Object.assign(SEC_MOD, { psiTes: 'mod.psikologi', psiUjian: 'mod.psikologi', ajuLayanan: 'mod.layanan' });
  Object.assign(RENDERERS, { psiTes: renderPsiTes, psiUjian: renderPsiUjian, ajuLayanan: renderAjuLayanan, progres: renderProgres, fiturAkun: renderFiturAkun });
})();

const _navBadge26 = navBadgeV2;
window.navBadgeV2 = function (sec) {
  const v = V26(), psi = v.psi || {};
  if (sec === 'psiUjian') return (psi.tersedia || []).filter(t => t.Terbuka && !(psi.sesiSaya || []).some(s => s.IDTes === t.ID && s.Status !== 'BERJALAN')).length;
  if (sec === 'psiTes') return (psi.kelola || []).reduce((m, t) => m + (t.nBerjalan || 0) + (t.nDikunci || 0), 0);
  if (sec === 'ajuLayanan') {
    const p = v.pengajuan || [];
    if (v.kap && v.kap.tinjau) return p.filter(x => x.Status === 'MENUNGGU' && ajuTujuanSaya(x)).length;
    if (is('PELATIH', 'ATLET')) return p.filter(x => x.Status === 'DISETUJUI').length;
    return 0;
  }
  return _navBadge26(sec);
};

function f26Pill(st) {
  const m = { DRAF: ['p-mute', 'bi-pencil', 'Draf'], AKTIF: ['p-ok', 'bi-broadcast', 'Dibuka'], DITUTUP: ['p-mute', 'bi-lock', 'Ditutup'],
    BERJALAN: ['p-info', 'bi-hourglass-split', 'Sedang dikerjakan'], SELESAI: ['p-ok', 'bi-check2-circle', 'Selesai'], DIKUNCI: ['p-bad', 'bi-shield-x', 'Dikunci'],
    MENUNGGU: ['p-warn', 'bi-hourglass-split', 'Menunggu tim medis'], DISETUJUI: ['p-info', 'bi-calendar-check', 'Disetujui · terjadwal'], DITOLAK: ['p-bad', 'bi-x-octagon', 'Ditolak'],
    DIBATALKAN: ['p-mute', 'bi-slash-circle', 'Dibatalkan'], HADIR: ['p-orange', 'bi-person-check', 'Atlet hadir'], TIDAK_HADIR: ['p-bad', 'bi-person-x', 'Tidak hadir'],
    BELUM: ['p-mute', 'bi-dash-circle', 'Belum dikerjakan'] }[st] || ['p-mute', 'bi-dot', st || '-'];
  return pill(m[0], m[1], m[2]);
}
function f26Teks(s) { return esc(s).replace(/\n/g, '<br>'); }
function f26Waktu(s) { return s ? fmtDate(s) + (String(s).length > 10 ? ' ' + String(s).substring(11, 16) : '') : '-'; }

// ── Alarm (Web Audio) — dipakai peserta & pengawas ──
function f26SiapkanSuara() {
  try {
    if (!F26.audio) F26.audio = new (window.AudioContext || window.webkitAudioContext)();
    if (F26.audio.state === 'suspended') F26.audio.resume();
    F26.suaraAktif = true;
  } catch (e) { F26.suaraAktif = false; }
}
function f26Alarm(detik) {
  try {
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]);
    f26SiapkanSuara();
    const ctx = F26.audio; if (!ctx) return;
    const t0 = ctx.currentTime, dur = detik || 3;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'square';
    for (let t = 0; t < dur; t += 0.5) { osc.frequency.setValueAtTime(650, t0 + t); osc.frequency.linearRampToValueAtTime(1450, t0 + t + 0.25); osc.frequency.linearRampToValueAtTime(650, t0 + t + 0.5); }
    gain.gain.setValueAtTime(0.0001, t0); gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.05);
    gain.gain.setValueAtTime(0.35, t0 + dur - 0.1); gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination); osc.start(t0); osc.stop(t0 + dur + 0.05);
  } catch (e) {}
}

// ── Gambar soal: diambil dari server (privat) lalu disimpan di memori ──
async function f26MuatGambar(ids) {
  const perlu = [...new Set(ids.filter(i => i && !F26.gbr[i]))];
  for (let i = 0; i < perlu.length; i += 12) {
    try { const r = await apiT('psiGambar', perlu.slice(i, i + 12)); Object.assign(F26.gbr, r.data || {}); } catch (e) {}
  }
  $$('img[data-gid]').forEach(img => { const s = F26.gbr[img.getAttribute('data-gid')]; if (s && img.src !== s) { img.src = s; img.classList.remove('psi-img-muat'); } });
}
function f26Img(id, cls) {
  if (!id) return '';
  return '<img data-gid="' + esc(id) + '" class="' + (cls || 'psi-img') + (F26.gbr[id] ? '' : ' psi-img-muat') + '" alt="Gambar soal" src="' + (F26.gbr[id] || 'data:image/gif;base64,R0lGODlhAQABAAAAACw=') + '">';
}
function f26KecilkanGambar(file, maks) {
  return new Promise((res, rej) => {
    if (!/^image\//.test(file.type)) return rej(new Error('Pilih berkas gambar.'));
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, (maks || 1280) / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => rej(new Error('Gambar tidak dapat dibaca.'));
      img.src = fr.result;
    };
    fr.onerror = () => rej(new Error('Berkas tidak dapat dibaca.'));
    fr.readAsDataURL(file);
  });
}

// ════════════════════════════════════════════════════════════
// 1A) PSIKOLOG: SUSUN TES, PENGAWASAN LANGSUNG, HASIL
// ════════════════════════════════════════════════════════════
App.psi26 = App.psi26 || { tab: 'daftar', edit: null, pantauId: '', hasilId: '', hasil: null, q: 0, pantau: null, timer: null, adaSesi: false };
const PSI_TIPE_LABEL = { pg: 'Pilihan ganda (satu jawaban)', multi: 'Pilihan ganda (boleh lebih dari satu)', skala: 'Skala (mis. 1–5)', isian: 'Isian singkat', esai: 'Esai / uraian', info: 'Teks/gambar stimulus (tanpa jawaban)' };

function renderPsiTes(el) {
  if (!V26().kap.psiKelola) { el.innerHTML = lockedPanel('Hanya psikolog yang menyusun tes.'); return; }
  const S = App.psi26;
  if (S.edit) { psiRenderEditor(el); return; }
  const daftar = (V26().psi.kelola || []).slice().sort((a, b) => String(b.UpdatedAt).localeCompare(String(a.UpdatedAt)));
  const tabs = [['daftar', 'bi-list-ul', 'Daftar Tes'], ['pantau', 'bi-broadcast-pin', 'Pengawasan Langsung'], ['hasil', 'bi-clipboard-data', 'Hasil & Penilaian']];
  el.innerHTML = pageHead('Psikologi', 'Tes Psikologi Dinamis', 'Susun tes berisi teks atau gambar, buka untuk atlet/pelatih, awasi pelaksanaannya, lalu nilai hasilnya.',
    '<button class="btn btn-orange" onclick="psiBaru()"><i class="bi bi-plus-lg"></i> Buat Tes Baru</button>') +
    '<div class="card-x"><div class="tabs-x px-3" role="tablist">' + tabs.map(t => '<button class="' + (S.tab === t[0] ? 'active' : '') + '" onclick="psiTab(\'' + t[0] + '\')"><i class="bi ' + t[1] + '"></i>' + t[2] +
      (t[0] === 'pantau' && daftar.some(x => x.nBerjalan) ? ' <span class="live-dot"></span>' : '') + '</button>').join('') + '</div><div class="card-pad" id="psiTabIsi"></div></div>';
  const box = $('#psiTabIsi');
  if (S.tab === 'pantau') return psiRenderPantau(box, daftar);
  if (S.tab === 'hasil') return psiRenderHasil(box, daftar);
  psiHentikanPantau();
  if (!daftar.length) { box.innerHTML = emptyState('bi-ui-checks-grid', 'Belum ada tes', 'Buat tes pertama: tambahkan soal teks, gambar, skala, atau esai sesuai kebutuhan Anda.', '<button class="btn btn-navy" onclick="psiBaru()">Buat Tes</button>'); return; }
  box.innerHTML = '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Tes</th><th>Sasaran</th><th>Soal</th><th>Peserta</th><th>Status</th><th class="text-end">Aksi</th></tr></thead><tbody>' +
    daftar.map(t => '<tr><td data-label="Tes"><b>' + esc(t.Judul) + '</b><small class="d-block text-muted">' + esc(t.DurasiMenit) + ' menit' + (t.Selesai ? ' · tutup ' + f26Waktu(t.Selesai) : '') +
      (Number(t.MaksPelanggaran) ? ' · kunci otomatis setelah ' + esc(t.MaksPelanggaran) + ' pelanggaran' : '') + '</small></td>' +
      '<td data-label="Sasaran">' + esc({ SEMUA: 'Atlet & pelatih', ATLET: 'Atlet', PELATIH: 'Pelatih' }[t.Sasaran] || t.Sasaran) + (t.Cabor ? '<small class="d-block text-muted">' + esc(t.Cabor) + '</small>' : '') + '</td>' +
      '<td data-label="Soal">' + esc(t.JumlahSoal || 0) + '</td>' +
      '<td data-label="Peserta">' + (t.nSelesai || 0) + ' selesai' + (t.nBerjalan ? ' · <b class="text-primary">' + t.nBerjalan + ' berjalan</b>' : '') +
      (t.nDikunci ? ' · <b class="text-danger">' + t.nDikunci + ' dikunci</b>' : '') + (t.nPelanggaran ? '<small class="d-block text-danger"><i class="bi bi-exclamation-triangle"></i> ' + t.nPelanggaran + ' pelanggaran</small>' : '') + '</td>' +
      '<td data-label="Status">' + f26Pill(t.Status) + '</td>' +
      '<td data-label="Aksi" class="text-end"><div class="d-inline-flex flex-wrap gap-1 justify-content-end">' +
      '<button class="btn btn-sm btn-outline-x" onclick="psiUbah(\'' + t.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>' +
      (t.Status === 'AKTIF' ? '<button class="btn btn-sm btn-navy" onclick="App.psi26.pantauId=\'' + t.ID + '\';psiTab(\'pantau\')"><i class="bi bi-broadcast-pin"></i> Awasi</button>' +
        '<button class="btn btn-sm btn-outline-x" onclick="psiStatus(\'' + t.ID + '\',\'DITUTUP\',this)">Tutup</button>'
        : '<button class="btn btn-sm btn-orange" onclick="psiStatus(\'' + t.ID + '\',\'AKTIF\',this)"><i class="bi bi-broadcast"></i> Buka</button>') +
      '<button class="btn btn-sm btn-outline-x" onclick="App.psi26.hasilId=\'' + t.ID + '\';App.psi26.hasil=null;psiTab(\'hasil\')">Hasil</button>' +
      '<button class="btn btn-sm btn-outline-x" title="Duplikat" onclick="psiDuplikat(\'' + t.ID + '\',this)"><i class="bi bi-copy"></i></button>' +
      (t.nSelesai || t.nBerjalan || t.nDikunci ? '' : '<button class="btn btn-sm btn-outline-x" title="Hapus" onclick="psiHapus(\'' + t.ID + '\')"><i class="bi bi-trash"></i></button>') +
      '</div></td></tr>').join('') + '</tbody></table></div>' +
    '<div class="notice notice-info small mt-3 mb-0"><i class="bi bi-shield-check"></i><div>Saat tes berjalan, peserta mengerjakan di layar penuh. Keluar halaman, pindah aplikasi/jendela, keluar layar penuh, atau tombol tangkapan layar (laptop) memicu <b>alarm di perangkat peserta</b> dan <b>peringatan di panel Pengawasan Langsung</b>. Di HP, sistem operasi tidak memberi tahu aplikasi web saat layar ditangkap; sebagai gantinya setiap soal diberi tanda air nama peserta.</div></div>';
}
function psiTab(t) { App.psi26.tab = t; renderSection('psiTes'); }
function psiStatus(id, st, btn) {
  btnBusy(btn, true, '…');
  apiT('psiTesStatus', id, st).then(r => { showToast('Berhasil', r.message, 'success'); return refreshData(false); }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
function psiDuplikat(id, btn) {
  btnBusy(btn, true, '…');
  apiT('psiTesDuplikat', id).then(r => { showToast('Tersalin', 'Salinan tes dibuat sebagai draf.', 'success'); return refreshData(false); }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
function psiHapus(id) {
  confirmModal('Hapus tes?', 'Tes dan semua soalnya dihapus permanen.', 'Hapus', () => apiT('psiTesHapus', id).then(r => { showToast('Terhapus', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger')));
}

// ── Editor tes ──
function psiSoalKosong(tipe) {
  const o = { Tipe: tipe || 'pg', Teks: '', IDGambar: '', Wajib: 'YA', Opsi: [], SkalaMin: '1', SkalaMax: '5', LabelMin: 'Sangat tidak sesuai', LabelMax: 'Sangat sesuai', Kunci: '', Bobot: '' };
  if (o.Tipe === 'pg' || o.Tipe === 'multi') o.Opsi = [{ t: '', g: '', s: 1 }, { t: '', g: '', s: 0 }];
  if (o.Tipe === 'esai') o.Bobot = '0';
  if (o.Tipe === 'info') o.Wajib = 'TIDAK';
  return o;
}
function psiBaru() {
  App.psi26.edit = { tes: { ID: '', Judul: '', Deskripsi: '', Instruksi: 'Bacalah setiap soal dengan teliti. Jawablah dengan jujur sesuai keadaan Anda. Tidak ada jawaban benar atau salah untuk pernyataan kepribadian.',
    Sasaran: 'ATLET', Cabor: '', DurasiMenit: '30', AcakSoal: 'TIDAK', AcakOpsi: 'TIDAK', MaksPelanggaran: '3', TampilkanSkor: 'TIDAK', Mulai: '', Selesai: '' }, soal: [psiSoalKosong('pg')] };
  App.psi26.adaSesi = false;
  renderSection('psiTes');
}
function psiUbah(id) {
  apiT('psiTesDetail', id).then(r => {
    const d = r.data;
    App.psi26.adaSesi = d.adaSesi;
    App.psi26.edit = { tes: Object.assign({}, d.tes, { Mulai: String(d.tes.Mulai || '').substring(0, 16), Selesai: String(d.tes.Selesai || '').substring(0, 16) }),
      soal: d.soal.map(s => ({ Tipe: s.Tipe, Teks: s.Teks, IDGambar: s.IDGambar, Wajib: s.Wajib, Opsi: parseJSON(s.Opsi, []).map(o => ({ t: o.t, g: o.g, s: o.s })),
        SkalaMin: s.SkalaMin || '1', SkalaMax: s.SkalaMax || '5', LabelMin: s.LabelMin, LabelMax: s.LabelMax, Kunci: s.Kunci, Bobot: s.Bobot })) };
    renderSection('psiTes');
    const ids = []; App.psi26.edit.soal.forEach(s => { ids.push(s.IDGambar); s.Opsi.forEach(o => ids.push(o.g)); }); f26MuatGambar(ids.filter(Boolean));
  }).catch(e => showToast('Gagal', e.message, 'danger'));
}
function psiRenderEditor(el) {
  const E = App.psi26.edit, t = E.tes, kunci = App.psi26.adaSesi;
  const caborOpt = ['<option value="">Semua cabor</option>'].concat((App.data.cabor || []).map(c => { const n = c.Nama || c; return '<option ' + (t.Cabor === n ? 'selected' : '') + '>' + esc(n) + '</option>'; })).join('');
  const sel = (id, v, opts) => '<select class="form-select" id="' + id + '" onchange="psiMeta(\'' + id.substring(4) + '\', this.value)">' + opts.map(o => '<option value="' + o[0] + '"' + (String(v) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  el.innerHTML = pageHead('Psikologi', t.ID ? 'Ubah Tes' : 'Tes Baru', 'Atur identitas tes, lalu susun soal. Semua bagian dapat diubah selama belum ada peserta yang mengerjakan.',
    '<button class="btn btn-outline-x" onclick="App.psi26.edit=null;renderSection(\'psiTes\')"><i class="bi bi-arrow-left"></i> Kembali</button>' +
    '<button class="btn btn-outline-x" onclick="psiPratinjau()"><i class="bi bi-eye"></i> Pratinjau</button>' +
    '<button class="btn btn-navy" onclick="psiSimpan(false, this)"><i class="bi bi-save"></i> Simpan</button>' +
    '<button class="btn btn-orange" onclick="psiSimpan(true, this)"><i class="bi bi-broadcast"></i> Simpan & Buka</button>') +
    '<div class="card-x card-pad mb-3"><div class="row g-3">' +
    '<div class="col-md-8"><label class="form-label" for="psi_Judul">Judul tes <span class="req">*</span></label><input class="form-control" id="psi_Judul" maxlength="150" value="' + esc(t.Judul) + '" oninput="psiMeta(\'Judul\', this.value)" placeholder="mis. Tes Kecemasan Bertanding — Pra Kejuaraan"></div>' +
    '<div class="col-md-4"><label class="form-label" for="psi_Sasaran">Peserta</label>' + sel('psi_Sasaran', t.Sasaran, [['ATLET', 'Atlet'], ['PELATIH', 'Pelatih'], ['SEMUA', 'Atlet & pelatih']]) + '</div>' +
    '<div class="col-md-12"><label class="form-label" for="psi_Deskripsi">Deskripsi singkat</label><input class="form-control" id="psi_Deskripsi" maxlength="1000" value="' + esc(t.Deskripsi) + '" oninput="psiMeta(\'Deskripsi\', this.value)"></div>' +
    '<div class="col-md-12"><label class="form-label" for="psi_Instruksi">Instruksi untuk peserta</label><textarea class="form-control" id="psi_Instruksi" rows="3" maxlength="3000" oninput="psiMeta(\'Instruksi\', this.value)">' + esc(t.Instruksi) + '</textarea></div>' +
    '<div class="col-sm-4 col-md-3"><label class="form-label" for="psi_Cabor">Cabor</label><select class="form-select" id="psi_Cabor" onchange="psiMeta(\'Cabor\', this.value)">' + caborOpt + '</select></div>' +
    '<div class="col-sm-4 col-md-2"><label class="form-label" for="psi_DurasiMenit">Durasi (menit)</label><input type="number" min="1" max="240" class="form-control" id="psi_DurasiMenit" value="' + esc(t.DurasiMenit) + '" oninput="psiMeta(\'DurasiMenit\', this.value)"></div>' +
    '<div class="col-sm-4 col-md-3"><label class="form-label" for="psi_MaksPelanggaran">Kunci otomatis setelah</label>' + sel('psi_MaksPelanggaran', t.MaksPelanggaran, [['0', 'Tidak dikunci (hanya alarm)'], ['1', '1 pelanggaran'], ['2', '2 pelanggaran'], ['3', '3 pelanggaran'], ['5', '5 pelanggaran'], ['10', '10 pelanggaran']]) + '</div>' +
    '<div class="col-sm-6 col-md-2"><label class="form-label" for="psi_Mulai">Dibuka</label><input type="datetime-local" class="form-control" id="psi_Mulai" value="' + esc(t.Mulai) + '" onchange="psiMeta(\'Mulai\', this.value)"></div>' +
    '<div class="col-sm-6 col-md-2"><label class="form-label" for="psi_Selesai">Ditutup</label><input type="datetime-local" class="form-control" id="psi_Selesai" value="' + esc(t.Selesai) + '" onchange="psiMeta(\'Selesai\', this.value)"></div>' +
    '<div class="col-sm-4"><label class="form-label" for="psi_AcakSoal">Urutan soal</label>' + sel('psi_AcakSoal', t.AcakSoal, [['TIDAK', 'Sesuai urutan'], ['YA', 'Diacak per peserta']]) + '</div>' +
    '<div class="col-sm-4"><label class="form-label" for="psi_AcakOpsi">Urutan pilihan</label>' + sel('psi_AcakOpsi', t.AcakOpsi, [['TIDAK', 'Sesuai urutan'], ['YA', 'Diacak per peserta']]) + '</div>' +
    '<div class="col-sm-4"><label class="form-label" for="psi_TampilkanSkor">Skor untuk peserta</label>' + sel('psi_TampilkanSkor', t.TampilkanSkor, [['TIDAK', 'Disembunyikan (psikolog yang membagikan)'], ['YA', 'Tampil setelah selesai']]) + '</div>' +
    '</div></div>' +
    (kunci ? '<div class="notice notice-amber small"><i class="bi bi-lock"></i><div>Tes ini sudah dikerjakan peserta, jadi <b>soal dikunci</b> agar hasil tetap sah. Anda masih bisa mengubah judul, jadwal, durasi, dan aturan. Untuk versi soal baru, gunakan <b>Duplikat</b>.</div></div>' : '') +
    '<div id="psiSoalList"></div>' +
    (kunci ? '' : '<div class="card-x card-pad mt-3"><b class="d-block mb-2">Tambah soal</b><div class="d-flex flex-wrap gap-2">' + Object.keys(PSI_TIPE_LABEL).map(k =>
      '<button class="btn btn-outline-x btn-sm" onclick="psiTambah(\'' + k + '\')"><i class="bi ' + { pg: 'bi-ui-radios', multi: 'bi-ui-checks', skala: 'bi-sliders', isian: 'bi-input-cursor-text', esai: 'bi-text-paragraph', info: 'bi-image' }[k] + '"></i> ' + esc(PSI_TIPE_LABEL[k]) + '</button>').join('') + '</div></div>');
  psiRenderSoal();
}
function psiMeta(k, v) { App.psi26.edit.tes[k] = v; }
function psiRenderSoal() {
  const E = App.psi26.edit, box = $('#psiSoalList'), kunci = App.psi26.adaSesi;
  if (!box) return;
  const dis = kunci ? ' disabled' : '';
  box.innerHTML = E.soal.map((q, i) => {
    const opsi = (q.Tipe === 'pg' || q.Tipe === 'multi') ? '<div class="mt-2"><div class="label-sm mb-1">Pilihan jawaban — isi teks dan/atau gambar; <b>skor</b> menentukan nilai pilihan (kunci jawaban = skor tertinggi)</div>' +
      q.Opsi.map((o, j) => '<div class="psi-opsi-ed"><span class="psi-huruf">' + String.fromCharCode(65 + j) + '</span>' +
        '<input class="form-control form-control-sm" value="' + esc(o.t) + '" placeholder="Teks pilihan" oninput="psiOpsi(' + i + ',' + j + ',\'t\',this.value)" aria-label="Teks pilihan ' + String.fromCharCode(65 + j) + '"' + dis + '>' +
        (o.g ? '<span class="psi-thumb">' + f26Img(o.g, 'psi-img-mini') + (kunci ? '' : '<button class="icon-btn" title="Hapus gambar" onclick="psiOpsi(' + i + ',' + j + ',\'g\',\'\');psiRenderSoal()"><i class="bi bi-x"></i></button>') + '</span>'
          : (kunci ? '' : '<button class="btn btn-sm btn-outline-x" title="Gambar untuk pilihan ini" onclick="psiPilihGambar(' + i + ',' + j + ')"><i class="bi bi-image"></i></button>')) +
        '<input type="number" class="form-control form-control-sm psi-skor" value="' + esc(o.s) + '" title="Skor pilihan" oninput="psiOpsi(' + i + ',' + j + ',\'s\',this.value)" aria-label="Skor pilihan ' + String.fromCharCode(65 + j) + '"' + dis + '>' +
        (kunci || q.Opsi.length <= 2 ? '' : '<button class="icon-btn" title="Hapus pilihan" onclick="App.psi26.edit.soal[' + i + '].Opsi.splice(' + j + ',1);psiRenderSoal()"><i class="bi bi-trash"></i></button>') + '</div>').join('') +
      (kunci || q.Opsi.length >= 12 ? '' : '<button class="btn btn-link btn-sm px-0" onclick="App.psi26.edit.soal[' + i + '].Opsi.push({t:\'\',g:\'\',s:0});psiRenderSoal()"><i class="bi bi-plus"></i> Tambah pilihan</button>') + '</div>' : '';
    const skala = q.Tipe === 'skala' ? '<div class="row g-2 mt-1"><div class="col-3 col-md-2"><label class="label-sm">Dari</label><input type="number" min="0" max="9" class="form-control form-control-sm" value="' + esc(q.SkalaMin) + '" oninput="psiQ(' + i + ',\'SkalaMin\',this.value)"' + dis + '></div>' +
      '<div class="col-3 col-md-2"><label class="label-sm">Sampai</label><input type="number" min="1" max="10" class="form-control form-control-sm" value="' + esc(q.SkalaMax) + '" oninput="psiQ(' + i + ',\'SkalaMax\',this.value)"' + dis + '></div>' +
      '<div class="col-6 col-md-3"><label class="label-sm">Label terendah</label><input class="form-control form-control-sm" value="' + esc(q.LabelMin) + '" oninput="psiQ(' + i + ',\'LabelMin\',this.value)"' + dis + '></div>' +
      '<div class="col-6 col-md-3"><label class="label-sm">Label tertinggi</label><input class="form-control form-control-sm" value="' + esc(q.LabelMax) + '" oninput="psiQ(' + i + ',\'LabelMax\',this.value)"' + dis + '></div>' +
      '<div class="col-6 col-md-2 d-flex align-items-end"><label class="form-check small mb-1"><input type="checkbox" class="form-check-input" ' + (q.Kunci === 'R' ? 'checked' : '') + ' onchange="psiQ(' + i + ',\'Kunci\',this.checked?\'R\':\'\')"' + dis + '> Skor dibalik</label></div></div>' : '';
    const isian = q.Tipe === 'isian' ? '<div class="row g-2 mt-1"><div class="col-md-9"><label class="label-sm">Jawaban benar (opsional, pisahkan dengan | )</label><input class="form-control form-control-sm" value="' + esc(q.Kunci) + '" placeholder="mis. Jakarta|DKI Jakarta" oninput="psiQ(' + i + ',\'Kunci\',this.value)"' + dis + '></div>' +
      '<div class="col-md-3"><label class="label-sm">Skor bila benar</label><input type="number" min="0" class="form-control form-control-sm" value="' + esc(q.Bobot) + '" oninput="psiQ(' + i + ',\'Bobot\',this.value)"' + dis + '></div></div>' : '';
    const esai = q.Tipe === 'esai' ? '<div class="row g-2 mt-1"><div class="col-md-4"><label class="label-sm">Skor maksimal (dinilai psikolog)</label><input type="number" min="0" class="form-control form-control-sm" value="' + esc(q.Bobot) + '" oninput="psiQ(' + i + ',\'Bobot\',this.value)"' + dis + '></div></div>' : '';
    return '<div class="card-x card-pad mb-2 psi-q-ed"><div class="d-flex flex-wrap gap-2 align-items-center mb-2"><span class="psi-no">' + (i + 1) + '</span>' +
      '<select class="form-select form-select-sm" style="max-width:290px" onchange="psiGantiTipe(' + i + ',this.value)" aria-label="Jenis soal ' + (i + 1) + '"' + dis + '>' + Object.keys(PSI_TIPE_LABEL).map(k => '<option value="' + k + '"' + (q.Tipe === k ? ' selected' : '') + '>' + esc(PSI_TIPE_LABEL[k]) + '</option>').join('') + '</select>' +
      (q.Tipe === 'info' ? '' : '<label class="form-check small mb-0"><input type="checkbox" class="form-check-input" ' + (q.Wajib !== 'TIDAK' ? 'checked' : '') + ' onchange="psiQ(' + i + ',\'Wajib\',this.checked?\'YA\':\'TIDAK\')"' + dis + '> Wajib dijawab</label>') +
      (kunci ? '' : '<div class="ms-auto d-flex gap-1"><button class="icon-btn" title="Naik" onclick="psiGeser(' + i + ',-1)"><i class="bi bi-arrow-up"></i></button><button class="icon-btn" title="Turun" onclick="psiGeser(' + i + ',1)"><i class="bi bi-arrow-down"></i></button>' +
        '<button class="icon-btn" title="Gandakan" onclick="App.psi26.edit.soal.splice(' + (i + 1) + ',0,JSON.parse(JSON.stringify(App.psi26.edit.soal[' + i + '])));psiRenderSoal()"><i class="bi bi-copy"></i></button>' +
        '<button class="icon-btn" title="Hapus soal" onclick="App.psi26.edit.soal.splice(' + i + ',1);psiRenderSoal()"><i class="bi bi-trash"></i></button></div>') + '</div>' +
      '<textarea class="form-control" rows="2" maxlength="3000" placeholder="' + (q.Tipe === 'info' ? 'Teks stimulus/bacaan (boleh kosong bila hanya gambar)' : 'Tulis pertanyaan / pernyataan') + '" oninput="psiQ(' + i + ',\'Teks\',this.value)" aria-label="Teks soal ' + (i + 1) + '"' + dis + '>' + esc(q.Teks) + '</textarea>' +
      '<div class="mt-2">' + (q.IDGambar ? '<div class="psi-thumb-lg">' + f26Img(q.IDGambar, 'psi-img') + (kunci ? '' : '<button class="btn btn-sm btn-outline-x mt-1" onclick="psiQ(' + i + ',\'IDGambar\',\'\');psiRenderSoal()"><i class="bi bi-x"></i> Hapus gambar</button>') + '</div>'
        : (kunci ? '' : '<button class="btn btn-sm btn-outline-x" onclick="psiPilihGambar(' + i + ',-1)"><i class="bi bi-image"></i> Tambah gambar soal</button>')) + '</div>' +
      opsi + skala + isian + esai + '</div>';
  }).join('') || emptyState('bi-ui-checks', 'Belum ada soal', 'Tambahkan soal dengan tombol di bawah.');
}
function psiQ(i, k, v) { App.psi26.edit.soal[i][k] = v; }
function psiOpsi(i, j, k, v) { App.psi26.edit.soal[i].Opsi[j][k] = k === 's' ? (v === '' ? '' : Number(v)) : v; }
function psiGantiTipe(i, t) {
  const lama = App.psi26.edit.soal[i], baru = psiSoalKosong(t);
  baru.Teks = lama.Teks; baru.IDGambar = lama.IDGambar;
  if ((t === 'pg' || t === 'multi') && lama.Opsi && lama.Opsi.length >= 2) baru.Opsi = lama.Opsi;
  App.psi26.edit.soal[i] = baru; psiRenderSoal();
}
function psiGeser(i, d) { const L = App.psi26.edit.soal, j = i + d; if (j < 0 || j >= L.length) return; const x = L[i]; L[i] = L[j]; L[j] = x; psiRenderSoal(); }
function psiTambah(t) { App.psi26.edit.soal.push(psiSoalKosong(t)); psiRenderSoal(); setTimeout(() => { const l = $$('.psi-q-ed'); if (l.length) l[l.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); }
function psiPilihGambar(i, j) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    showToast('Mengunggah', 'Gambar sedang dikecilkan dan diunggah…', 'info');
    try {
      const data = await f26KecilkanGambar(f, j < 0 ? 1280 : 720);
      const r = await apiT('psiUnggahGambar', data, f.name.replace(/\.[^.]+$/, ''));
      F26.gbr[r.data.id] = data;
      if (j < 0) App.psi26.edit.soal[i].IDGambar = r.data.id; else App.psi26.edit.soal[i].Opsi[j].g = r.data.id;
      psiRenderSoal(); showToast('Terunggah', 'Gambar ditambahkan.', 'success');
    } catch (e) { showToast('Gagal', e.message, 'danger'); }
  };
  inp.click();
}
function psiSimpan(buka, btn) {
  const E = App.psi26.edit;
  if (!String(E.tes.Judul || '').trim()) return showToast('Lengkapi', 'Isi judul tes.', 'warning');
  btnBusy(btn, true, 'Menyimpan…');
  apiT('psiTesSimpan', E.tes, App.psi26.adaSesi ? null : E.soal).then(r => {
    E.tes.ID = r.data.tes.ID;
    return buka ? apiT('psiTesStatus', r.data.tes.ID, 'AKTIF').then(x => x.message) : r.message;
  }).then(m => { showToast('Tersimpan', m, 'success'); App.psi26.edit = null; return refreshData(false); })
    .catch(e => { btnBusy(btn, false); showToast('Gagal menyimpan', e.message, 'danger'); });
}
function psiPratinjau() {
  const E = App.psi26.edit;
  const soal = E.soal.map((q, i) => ({ ID: 'pv' + i, Urut: i + 1, Tipe: q.Tipe, Teks: q.Teks, IDGambar: q.IDGambar, Wajib: q.Wajib, SkalaMin: q.SkalaMin, SkalaMax: q.SkalaMax,
    LabelMin: q.LabelMin, LabelMax: q.LabelMax, Opsi: JSON.stringify(q.Opsi.map((o, j) => ({ k: String.fromCharCode(97 + j), t: o.t, g: o.g }))) }));
  ujiMulaiLayar({ tes: { ID: 'pratinjau', Judul: E.tes.Judul || 'Pratinjau', Instruksi: E.tes.Instruksi, MaksPelanggaran: E.tes.MaksPelanggaran, JumlahSoal: soal.length },
    sesi: { ID: 'pratinjau', Jawaban: '{}', Pelanggaran: '0' }, soal: soal, sisaDetik: Number(E.tes.DurasiMenit || 30) * 60 }, true);
}

// ── Pengawasan langsung ──
function psiHentikanPantau() { if (App.psi26.timer) { clearTimeout(App.psi26.timer); App.psi26.timer = null; } }
function psiRenderPantau(box, daftar) {
  const aktif = daftar.filter(t => t.Status === 'AKTIF' || t.nBerjalan);
  const S = App.psi26;
  if (!S.pantauId || !aktif.some(t => t.ID === S.pantauId)) S.pantauId = (aktif[0] || {}).ID || '';
  if (!aktif.length) { psiHentikanPantau(); box.innerHTML = emptyState('bi-broadcast-pin', 'Tidak ada tes yang sedang dibuka', 'Buka sebuah tes dari Daftar Tes, lalu awasi peserta di sini.'); return; }
  box.innerHTML = '<div class="d-flex flex-wrap gap-2 align-items-center mb-3"><select class="form-select" style="max-width:420px" onchange="App.psi26.pantauId=this.value;App.psi26.q=0;App.psi26.pantau=null;renderSection(\'psiTes\')" aria-label="Tes yang diawasi">' +
    aktif.map(t => '<option value="' + t.ID + '"' + (t.ID === S.pantauId ? ' selected' : '') + '>' + esc(t.Judul) + '</option>').join('') + '</select>' +
    '<button class="btn ' + (F26.suaraAktif ? 'btn-outline-x' : 'btn-orange') + '" onclick="f26SiapkanSuara();f26Alarm(0.6);renderSection(\'psiTes\')"><i class="bi ' + (F26.suaraAktif ? 'bi-volume-up' : 'bi-volume-mute') + '"></i> ' + (F26.suaraAktif ? 'Alarm aktif' : 'Aktifkan suara alarm') + '</button>' +
    '<span class="small text-muted ms-auto"><span class="live-dot"></span> Diperbarui otomatis tiap 4 detik</span></div>' +
    '<div class="row g-3"><div class="col-xxl-8"><div id="psiPantauTabel">' + (S.pantau ? '' : '<div class="skel skel-card"></div>') + '</div></div>' +
    '<div class="col-xxl-4"><div class="card-x card-pad psi-alarm-box"><b class="d-block mb-2"><i class="bi bi-bell-fill text-danger"></i> Peringatan pelanggaran</b><div id="psiAlarmList" class="small"></div></div></div></div>';
  if (S.pantau) psiGambarPantau();
  psiTarikPantau();
}
function psiTarikPantau() {
  psiHentikanPantau();
  const S = App.psi26, id = S.pantauId;
  if (App.section !== 'psiTes' || S.tab !== 'pantau' || !id) return;
  apiT('psiPantau', id, S.q).then(r => {
    if (S.pantauId !== id) return;
    const baru = r.data.peringatan || [];
    S.pantau = S.pantau && S.pantau.id === id ? S.pantau : { id: id, al: [] };
    S.pantau.sesi = r.data.sesi; S.pantau.kini = r.data.kini; S.pantau.terima = Date.now();
    if (baru.length && S.q) {
      f26Alarm(2.5);
      const x = baru[baru.length - 1];
      showToast('Pelanggaran!', x.n + ': ' + ((V26().pelanggaran || {})[x.j] || x.j) + (x.st === 'DIKUNCI' ? ' — tes dikunci' : ''), 'danger');
      psiKedip(x.n);
    }
    S.pantau.al = baru.concat(S.pantau.al || []).filter((v, i, a) => a.findIndex(y => y.q === v.q) === i).sort((a, b) => b.q - a.q).slice(0, 60);
    S.q = r.data.q;
    if (App.section === 'psiTes' && S.tab === 'pantau') psiGambarPantau();
  }).catch(() => {}).finally(() => {
    if (App.section === 'psiTes' && S.tab === 'pantau') S.timer = setTimeout(psiTarikPantau, document.hidden ? 15000 : 4000);
  });
}
function psiKedip(nama) {
  let n = 0; const asli = document.title;
  const t = setInterval(() => { document.title = n % 2 ? asli : '⚠ Pelanggaran: ' + nama; if (++n > 9) { clearInterval(t); document.title = asli; } }, 700);
}
function psiGambarPantau() {
  const S = App.psi26, P = S.pantau, box = $('#psiPantauTabel'), ab = $('#psiAlarmList');
  if (!box || !P) return;
  const kini = P.kini + (Date.now() - P.terima);
  const L = (P.sesi || []).slice().sort((a, b) => (b.st === 'BERJALAN') - (a.st === 'BERJALAN') || (b.pel || 0) - (a.pel || 0));
  const nOn = L.filter(s => s.st === 'BERJALAN' && kini - (s.a || 0) < 60000).length;
  box.innerHTML = '<div class="d-flex flex-wrap gap-2 mb-2">' + pill('p-info', 'bi-hourglass-split', L.filter(s => s.st === 'BERJALAN').length + ' mengerjakan') + pill('p-ok', 'bi-wifi', nOn + ' daring') +
    pill('p-bad', 'bi-shield-x', L.filter(s => s.st === 'DIKUNCI').length + ' dikunci') + pill('p-mute', 'bi-check2', L.filter(s => s.st === 'SELESAI').length + ' selesai') + '</div>' +
    (L.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Peserta</th><th>Kemajuan</th><th>Koneksi</th><th>Pelanggaran</th><th>Status</th><th class="text-end">Tindakan</th></tr></thead><tbody>' +
      L.map(s => {
        const on = s.st === 'BERJALAN' && kini - (s.a || 0) < 60000;
        return '<tr class="' + (s.pel ? 'psi-row-pel' : '') + '"><td data-label="Peserta"><b>' + esc(s.n) + '</b><small class="d-block text-muted">' + esc(App.data.roles ? (App.data.roles[s.r] || s.r) : s.r) + (s.c ? ' · ' + esc(s.c) : '') + '</small></td>' +
          '<td data-label="Kemajuan"><div class="mini-bar"><i style="width:' + Math.min(100, s.p || 0) + '%"></i></div><small>' + (s.p || 0) + '%</small></td>' +
          '<td data-label="Koneksi">' + (s.st !== 'BERJALAN' ? '<span class="text-muted small">-</span>' : on ? pill('p-ok', 'bi-wifi', 'Daring') : pill('p-warn', 'bi-wifi-off', 'Tidak aktif ' + Math.round((kini - (s.a || 0)) / 60000) + ' mnt')) + '</td>' +
          '<td data-label="Pelanggaran">' + (s.pel ? '<b class="text-danger">' + s.pel + '×</b>' + (s.j ? '<small class="d-block">' + esc((V26().pelanggaran || {})[s.j] || s.j) + '</small>' : '') : '<span class="text-muted">0</span>') + '</td>' +
          '<td data-label="Status">' + f26Pill(s.st) + '</td>' +
          '<td data-label="Tindakan" class="text-end"><div class="d-inline-flex gap-1 flex-wrap justify-content-end">' +
          (s.st === 'BERJALAN' ? '<button class="btn btn-sm btn-outline-x" onclick="psiAksi(\'' + s.s + '\',\'KUNCI\',this)"><i class="bi bi-lock"></i> Kunci</button><button class="btn btn-sm btn-outline-x" onclick="psiAksi(\'' + s.s + '\',\'AKHIRI\',this)">Akhiri</button>' : '') +
          (s.st === 'DIKUNCI' ? '<button class="btn btn-sm btn-navy" onclick="psiAksi(\'' + s.s + '\',\'BUKA\',this)"><i class="bi bi-unlock"></i> Izinkan lanjut</button><button class="btn btn-sm btn-outline-x" onclick="psiAksi(\'' + s.s + '\',\'AKHIRI\',this)">Akhiri</button>' : '') +
          (s.st !== 'BERJALAN' ? '<button class="btn btn-sm btn-outline-x" title="Hapus sesi agar peserta mengulang" onclick="psiAksi(\'' + s.s + '\',\'ULANG\',this)"><i class="bi bi-arrow-counterclockwise"></i></button>' : '') +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div>' : emptyState('bi-people', 'Belum ada peserta', 'Peserta yang memulai tes akan muncul di sini secara langsung.'));
  if (ab) ab.innerHTML = (P.al || []).length ? (P.al || []).map(x => '<div class="psi-alarm-item"><b>' + esc(x.n) + '</b> · ' + esc((V26().pelanggaran || {})[x.j] || x.j) +
    '<small class="d-block text-muted">' + esc(String(x.w).substring(11, 19)) + ' · pelanggaran ke-' + esc(x.pel) + (x.st === 'DIKUNCI' ? ' · <b class="text-danger">dikunci</b>' : '') + '</small></div>').join('')
    : '<span class="text-muted">Belum ada pelanggaran. Alarm berbunyi di sini saat peserta keluar halaman, berpindah aplikasi, atau mencoba tangkapan layar.</span>';
}
function psiAksi(id, aksi, btn) {
  const jalan = () => { btnBusy(btn, true, '…'); apiT('psiAksiSesi', id, aksi, 5).then(r => { showToast('Berhasil', r.message, 'success'); App.psi26.q = App.psi26.q || 0; psiTarikPantau(); refreshData(false); }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); }); };
  if (aksi === 'ULANG' || aksi === 'AKHIRI') confirmModal(aksi === 'ULANG' ? 'Ulangi tes peserta ini?' : 'Akhiri tes peserta ini?', aksi === 'ULANG' ? 'Sesi dan jawaban peserta dihapus; peserta dapat mengerjakan dari awal.' : 'Jawaban terakhir peserta langsung dinilai.', aksi === 'ULANG' ? 'Hapus & ulangi' : 'Akhiri', jalan);
  else jalan();
}

// ── Hasil & penilaian ──
function psiRenderHasil(box, daftar) {
  psiHentikanPantau();
  const S = App.psi26;
  if (!S.hasilId && daftar.length) S.hasilId = daftar[0].ID;
  if (!daftar.length) { box.innerHTML = emptyState('bi-clipboard-data', 'Belum ada tes', 'Hasil tampil setelah peserta mengerjakan tes.'); return; }
  box.innerHTML = '<div class="d-flex flex-wrap gap-2 align-items-center mb-3"><select class="form-select" style="max-width:420px" onchange="App.psi26.hasilId=this.value;App.psi26.hasil=null;renderSection(\'psiTes\')" aria-label="Pilih tes">' +
    daftar.map(t => '<option value="' + t.ID + '"' + (t.ID === S.hasilId ? ' selected' : '') + '>' + esc(t.Judul) + ' (' + (t.nSelesai || 0) + ' selesai)</option>').join('') + '</select>' +
    '<button class="btn btn-outline-x" onclick="psiCsv()"' + (S.hasil ? '' : ' disabled') + '><i class="bi bi-filetype-csv"></i> Unduh CSV</button></div><div id="psiHasilIsi"><div class="skel skel-card"></div></div>';
  if (!S.hasil || S.hasil.tes.ID !== S.hasilId) {
    apiT('psiHasil', S.hasilId).then(r => { S.hasil = r.data; if (App.section === 'psiTes' && S.tab === 'hasil') renderSection('psiTes'); }).catch(e => { const b = $('#psiHasilIsi'); if (b) b.innerHTML = '<div class="notice notice-red">' + esc(e.message) + '</div>'; });
    return;
  }
  const H = S.hasil, b = $('#psiHasilIsi');
  if (!H.sesi.length) { b.innerHTML = emptyState('bi-people', 'Belum ada peserta', 'Belum ada yang mengerjakan tes ini.'); return; }
  b.innerHTML = '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Peserta</th><th>Waktu</th><th>Skor</th><th>Pelanggaran</th><th>Status</th><th>Penilaian</th><th></th></tr></thead><tbody>' +
    H.sesi.slice().sort((a, b2) => String(b2.Mulai).localeCompare(String(a.Mulai))).map(s => '<tr><td data-label="Peserta"><b>' + esc(s.Nama) + '</b><small class="d-block text-muted">' + esc((App.data.roles || {})[s.Peran] || s.Peran) + (s.Cabor ? ' · ' + esc(s.Cabor) : '') + '</small></td>' +
      '<td data-label="Waktu">' + f26Waktu(s.Mulai) + (s.Selesai ? '<small class="d-block text-muted">' + Math.max(1, Math.round((new Date(s.Selesai) - new Date(s.Mulai)) / 60000)) + ' menit</small>' : '') + '</td>' +
      '<td data-label="Skor"><b>' + esc(s.Skor || '-') + '</b>' + (s.SkorMaks ? ' / ' + esc(s.SkorMaks) : '') + '</td>' +
      '<td data-label="Pelanggaran">' + (Number(s.Pelanggaran) ? '<b class="text-danger">' + esc(s.Pelanggaran) + '×</b>' : '0') + '</td>' +
      '<td data-label="Status">' + f26Pill(s.Status) + '</td>' +
      '<td data-label="Penilaian">' + (s.Kategori ? '<b>' + esc(s.Kategori) + '</b>' : '<span class="text-muted">Belum</span>') + '<small class="d-block text-muted">' + esc({ TIDAK: 'Tidak dibagikan', PESERTA: 'Dibagikan ke peserta', PESERTA_PELATIH: 'Ke peserta & pelatih' }[s.Dibagikan] || '') + '</small></td>' +
      '<td class="text-end"><button class="btn btn-sm btn-navy" onclick="psiDetailSesi(\'' + s.ID + '\')">Buka</button></td></tr>').join('') + '</tbody></table></div>';
}
function psiJawabTeks(q, v) {
  if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '<span class="text-muted">— tidak dijawab —</span>';
  const o = parseJSON(q.Opsi, []);
  const huruf = k => { const x = o.find(p => p.k === k); return x ? '<span class="psi-jwb">' + esc(k.toUpperCase()) + '. ' + esc(x.t || '(gambar)') + (x.g ? ' ' + f26Img(x.g, 'psi-img-mini') : '') + ' <small class="text-muted">(skor ' + esc(x.s) + ')</small></span>' : esc(k); };
  if (q.Tipe === 'pg') return huruf(v);
  if (q.Tipe === 'multi') return [].concat(v).map(huruf).join(' ');
  if (q.Tipe === 'skala') return '<b>' + esc(v) + '</b> <small class="text-muted">(' + esc(q.SkalaMin) + '–' + esc(q.SkalaMax) + (q.Kunci === 'R' ? ', dibalik' : '') + ')</small>';
  return '<div class="psi-esai-jwb">' + f26Teks(v) + '</div>';
}
function psiDetailSesi(id) {
  const H = App.psi26.hasil, s = H.sesi.find(x => x.ID === id); if (!s) return;
  const j = parseJSON(s.Jawaban, {}), man = parseJSON(s.SkorManual, {}), log = parseJSON(s.LogPelanggaran, []);
  const body = '<div class="row g-3"><div class="col-lg-8">' + H.soal.map((q, i) => '<div class="psi-hasil-q"><div class="d-flex gap-2"><span class="psi-no">' + (i + 1) + '</span><div class="grow min-w-0">' +
    (q.Teks ? '<div>' + f26Teks(q.Teks) + '</div>' : '') + f26Img(q.IDGambar, 'psi-img-mini') +
    (q.Tipe === 'info' ? '' : '<div class="mt-1">' + psiJawabTeks(q, j[q.ID]) + '</div>') +
    ((q.Tipe === 'esai' || (q.Tipe === 'isian' && !q.Kunci)) ? '<div class="d-flex align-items-center gap-2 mt-1"><label class="small" for="sm_' + q.ID + '">Skor (maks ' + esc(q.Bobot || 0) + ')</label><input type="number" class="form-control form-control-sm" style="width:90px" id="sm_' + q.ID + '" data-sm="' + q.ID + '" value="' + esc(man[q.ID] || '') + '"></div>' : '') +
    '</div></div></div>').join('') + '</div>' +
    '<div class="col-lg-4"><div class="card-x card-pad mb-3"><div class="label-sm">Skor otomatis</div><div class="stat-value">' + esc(s.Skor || '-') + ' <small>/ ' + esc(s.SkorMaks || '-') + '</small></div>' +
    '<div class="small text-muted">' + f26Pill(s.Status) + ' · ' + f26Waktu(s.Mulai) + '</div></div>' +
    '<div class="card-x card-pad mb-3"><b class="d-block mb-1">Catatan pengawasan (' + log.filter(x => x.j !== 'INFO').length + ' pelanggaran)</b>' + (log.length ? '<ul class="small ps-3 mb-0">' + log.map(x => '<li>' + esc(String(x.w).substring(11, 19)) + ' — ' + esc((V26().pelanggaran || {})[x.j] || x.d || x.j) + (x.d && x.j !== 'INFO' ? ' <span class="text-muted">(' + esc(x.d) + ')</span>' : '') + '</li>').join('') + '</ul>' : '<span class="small text-muted">Tidak ada.</span>') + '</div>' +
    '<label class="form-label" for="psiKat">Kategori / kesimpulan</label><input class="form-control mb-2" id="psiKat" maxlength="60" value="' + esc(s.Kategori) + '" placeholder="mis. Kecemasan sedang">' +
    '<label class="form-label" for="psiInt">Interpretasi</label><textarea class="form-control mb-2" id="psiInt" rows="5" maxlength="3000">' + esc(s.Interpretasi) + '</textarea>' +
    '<label class="form-label" for="psiBagi">Bagikan hasil</label><select class="form-select" id="psiBagi">' + [['TIDAK', 'Tidak dibagikan'], ['PESERTA', 'Ke peserta'], ['PESERTA_PELATIH', 'Ke peserta & pelatih cabor']].map(o => '<option value="' + o[0] + '"' + (s.Dibagikan === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div></div>';
  openModal('Hasil: ' + s.Nama, body, '<button class="btn btn-outline-x" data-bs-dismiss="modal">Tutup</button><button class="btn btn-navy" id="btnPsiNilai">Simpan penilaian</button>', 'xl');
  const ids = []; H.soal.forEach(q => { ids.push(q.IDGambar); parseJSON(q.Opsi, []).forEach(o => ids.push(o.g)); }); f26MuatGambar(ids.filter(Boolean));
  $('#btnPsiNilai').onclick = function () {
    const sm = {}; $$('[data-sm]').forEach(x => { if (x.value !== '') sm[x.getAttribute('data-sm')] = x.value; });
    btnBusy(this, true, 'Menyimpan…');
    apiT('psiNilai', id, { skorManual: sm, Kategori: $('#psiKat').value, Interpretasi: $('#psiInt').value, Dibagikan: $('#psiBagi').value })
      .then(r => { const k = H.sesi.findIndex(x => x.ID === id); H.sesi[k] = r.data; closeModal(); showToast('Tersimpan', r.message, 'success'); renderSection('psiTes'); })
      .catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function psiCsv() {
  const H = App.psi26.hasil; if (!H) return;
  const q = H.soal.filter(x => x.Tipe !== 'info');
  const rows = [['Nama', 'Peran', 'Cabor', 'Mulai', 'Selesai', 'Status', 'Skor', 'SkorMaks', 'Pelanggaran', 'Kategori'].concat(q.map((x, i) => 'S' + (i + 1)))];
  H.sesi.forEach(s => { const j = parseJSON(s.Jawaban, {}); rows.push([s.Nama, s.Peran, s.Cabor, s.Mulai, s.Selesai, s.Status, s.Skor, s.SkorMaks, s.Pelanggaran, s.Kategori].concat(q.map(x => [].concat(j[x.ID] === undefined ? '' : j[x.ID]).join(' ')))); });
  const csv = '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'Hasil_' + H.tes.Judul.replace(/[^\w]+/g, '_').substring(0, 40) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}

// ════════════════════════════════════════════════════════════
// 1B) PESERTA: TES DIAWASI (LAYAR PENUH, ALARM, DETEKSI PELANGGARAN)
// ════════════════════════════════════════════════════════════
const UJI = { aktif: false, pratinjau: false, paket: null, jawab: {}, idx: 0, sisa: 0, t: null, simpanT: null, kotor: false, pel: 0, maks: 0, terakhirPel: 0, tertunda: null, urut: [] };

function renderPsiUjian(el) {
  const P = V26().psi || {};
  const tersedia = P.tersedia || [], milik = P.sesiSaya || [];
  const kartu = tersedia.map(t => {
    const s = milik.find(x => x.IDTes === t.ID);
    const st = s ? s.Status : (t.Terbuka ? 'BELUM' : 'DITUTUP');
    const aksi = !s && t.Terbuka ? '<button class="btn btn-orange" onclick="ujiAturan(\'' + t.ID + '\')"><i class="bi bi-play-fill"></i> Mulai tes</button>'
      : s && s.Status === 'BERJALAN' ? '<button class="btn btn-navy" onclick="ujiAturan(\'' + t.ID + '\')"><i class="bi bi-arrow-right-circle"></i> Lanjutkan</button>' : '';
    const hasil = s && s.Status === 'SELESAI' ? (s.Skor !== '' ? '<div class="sum-tiles mt-2"><div><small class="label-sm">Skor</small><b>' + esc(s.Skor) + ' <small>/ ' + esc(s.SkorMaks) + '</small></b></div>' + (s.Kategori ? '<div><small class="label-sm">Kesimpulan</small><b>' + esc(s.Kategori) + '</b></div>' : '') + '</div>' : '<p class="small text-muted mt-2 mb-0">Jawaban sudah diterima. Hasil disampaikan oleh psikolog.</p>') +
      (s.Interpretasi ? '<div class="notice notice-info small mt-2 mb-0"><i class="bi bi-chat-square-text"></i><div>' + f26Teks(s.Interpretasi) + '</div></div>' : '') : '';
    return '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-start"><div class="grow min-w-0"><h3 class="card-title-x mb-1">' + esc(t.Judul) + '</h3>' +
      (t.Deskripsi ? '<p class="small text-muted mb-1">' + esc(t.Deskripsi) + '</p>' : '') +
      '<div class="small text-muted"><i class="bi bi-clock"></i> ' + esc(t.DurasiMenit) + ' menit · ' + esc(t.JumlahSoal) + ' soal' + (t.Selesai ? ' · ditutup ' + f26Waktu(t.Selesai) : '') + '</div></div>' +
      f26Pill(st) + '</div>' + hasil + (aksi ? '<div class="mt-3">' + aksi + '</div>' : '') + '</div>';
  });
  let cabor = '';
  if (is('PELATIH') && (P.sesiCabor || []).length) {
    cabor = '<h2 class="card-title-x mt-4 mb-2">Tes atlet cabor saya</h2><div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Atlet</th><th>Tes</th><th>Status</th><th>Hasil (bila dibagikan)</th></tr></thead><tbody>' +
      P.sesiCabor.map(s => '<tr><td data-label="Atlet"><b>' + esc(s.Nama) + '</b></td><td data-label="Tes">' + esc(s.JudulTes) + '<small class="d-block text-muted">' + f26Waktu(s.Selesai) + '</small></td><td data-label="Status">' + f26Pill(s.Status) +
        (Number(s.Pelanggaran) ? '<small class="d-block text-danger">' + esc(s.Pelanggaran) + ' pelanggaran</small>' : '') + '</td><td data-label="Hasil">' + (s.Kategori ? '<b>' + esc(s.Kategori) + '</b><small class="d-block">' + esc(s.Interpretasi).substring(0, 160) + '</small>' : '<span class="text-muted small">Belum dibagikan psikolog</span>') + '</td></tr>').join('') + '</tbody></table></div>';
  }
  el.innerHTML = pageHead('Psikologi', 'Tes Diawasi Psikolog', 'Tes daring yang disusun psikolog. Kerjakan sendiri, di tempat tenang, sampai selesai.') +
    '<div class="notice notice-amber"><i class="bi bi-shield-exclamation"></i><div><b>Tes ini diawasi.</b> Selama mengerjakan, jangan keluar dari halaman, berpindah aplikasi, membuka jendela lain, atau mengambil tangkapan layar. ' +
    'Setiap pelanggaran membunyikan <b>alarm di perangkat Anda</b>, langsung terlihat oleh psikolog pengawas, dan tercatat di hasil tes.</div></div>' +
    (kartu.length ? '<div class="grid-2">' + kartu.join('') + '</div>' : emptyState('bi-shield-lock', 'Belum ada tes untuk Anda', 'Tes yang dibuka psikolog untuk peran dan cabor Anda akan muncul di sini.')) + cabor;
}

function ujiKodePerangkat() {
  let k = store.get('psiDev', '');
  if (!k) { k = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); store.set('psiDev', k); }
  return k;
}
function ujiAturan(idTes) {
  const t = ((V26().psi || {}).tersedia || []).find(x => x.ID === idTes) || {};
  const fs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  openModal('Aturan Tes Diawasi', '<h3 class="card-title-x">' + esc(t.Judul || 'Tes') + '</h3><ol class="small ps-3">' +
    '<li>Waktu: <b>' + esc(t.DurasiMenit || '-') + ' menit</b>. Waktu terus berjalan walaupun koneksi terputus; jawaban tersimpan otomatis.</li>' +
    '<li>Tes dikerjakan di <b>' + (fs ? 'layar penuh' : 'satu halaman') + '</b>. Jangan keluar dari halaman, menekan tombol beranda/kembali, membuka aplikasi lain, atau menarik panel notifikasi.</li>' +
    '<li><b>Tangkapan layar, menyalin, dan mencetak dilarang.</b> Setiap soal diberi tanda air nama Anda.</li>' +
    '<li>Setiap pelanggaran membunyikan <b>alarm</b>, tampil di panel pengawas psikolog, dan tercatat.' + (Number(t.MaksPelanggaran) ? ' Setelah <b>' + esc(t.MaksPelanggaran) + ' pelanggaran</b>, tes dikunci otomatis.' : '') + '</li>' +
    '<li>Aktifkan suara perangkat dan matikan mode senyap agar alarm terdengar oleh pengawas di ruangan.</li></ol>' +
    '<label class="form-check"><input type="checkbox" class="form-check-input" id="ujiSetuju"> Saya mengerjakan sendiri dan memahami aturan di atas.</label>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnUjiMulai"><i class="bi bi-play-fill"></i> Mulai sekarang</button>');
  $('#btnUjiMulai').onclick = function () {
    if (!$('#ujiSetuju').checked) return showToast('Lengkapi', 'Centang pernyataan terlebih dahulu.', 'warning');
    f26SiapkanSuara();
    ujiLayarPenuh();
    btnBusy(this, true, 'Menyiapkan…');
    apiT('psiMulai', idTes, ujiKodePerangkat(), navigator.userAgent.substring(0, 150)).then(r => { closeModal(); ujiMulaiLayar(r.data, false); })
      .catch(e => { btnBusy(this, false); ujiKeluarLayarPenuh(); showToast('Tidak dapat memulai', e.message, 'danger'); });
  };
}
function ujiLayarPenuh() {
  const d = document.documentElement;
  try { (d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen ? d.webkitRequestFullscreen() : Promise.resolve()).catch(() => {}); } catch (e) {}
}
function ujiKeluarLayarPenuh() { try { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch (e) {} }
function ujiDiLayarPenuh() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

function ujiMulaiLayar(paket, pratinjau) {
  Object.assign(UJI, { aktif: true, pratinjau: !!pratinjau, paket: paket, idx: 0, sisa: Number(paket.sisaDetik) || 0, pel: Number(paket.sesi.Pelanggaran) || 0,
    maks: Number(paket.tes.MaksPelanggaran) || 0, kotor: false, terakhirPel: 0, tertunda: null, fsAwal: ujiDiLayarPenuh() });
  UJI.jawab = Object.assign({}, parseJSON(paket.sesi.Jawaban, {}), pratinjau ? {} : parseJSON(store.get('psiJ_' + paket.sesi.ID, null), {}));
  let ov = $('#psiExam');
  if (!ov) { ov = document.createElement('div'); ov.id = 'psiExam'; ov.className = 'psi-exam'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); document.body.appendChild(ov); }
  document.body.classList.add('psi-ujian-aktif');
  const nama = App.user ? App.user.Nama : 'Peserta';
  const wm = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><text x="10" y="110" transform="rotate(-24 160 90)" font-family="Arial" font-size="15" fill="rgba(11,37,69,0.10)">' +
    nama.replace(/[<&>"]/g, '') + ' · ' + todayISO() + ' · SI PPLM</text></svg>');
  ov.innerHTML = '<div class="psi-top"><div class="min-w-0"><b class="text-truncate d-block">' + esc(paket.tes.Judul) + (pratinjau ? ' <span class="pill p-info">Pratinjau</span>' : '') + '</b><small id="ujiProg"></small></div>' +
    '<div class="d-flex gap-2 align-items-center"><span class="psi-pel" id="ujiPel" title="Pelanggaran"></span><span class="psi-timer" id="ujiTimer"></span></div></div>' +
    '<div class="psi-body"><div class="psi-wm" style="background-image:url(&quot;data:image/svg+xml,' + wm + '&quot;)"></div><div class="psi-card" id="ujiSoal"></div></div>' +
    '<div class="psi-nav"><button class="btn btn-outline-x" id="ujiPrev" onclick="ujiPindah(-1)"><i class="bi bi-chevron-left"></i> Sebelumnya</button>' +
    '<button class="btn btn-outline-x" onclick="ujiPeta()"><i class="bi bi-grid-3x3-gap"></i> <span class="d-none d-sm-inline">Daftar soal</span></button>' +
    '<button class="btn btn-navy" id="ujiNext" onclick="ujiPindah(1)">Berikutnya <i class="bi bi-chevron-right"></i></button></div>' +
    '<div class="psi-guard" id="ujiGuard" hidden></div>';
  ujiTampilSoal();
  ujiPerbaruiPel();
  clearInterval(UJI.t); UJI.t = setInterval(ujiDetik, 1000); ujiDetik();
  if (!pratinjau) { clearInterval(UJI.simpanT); UJI.simpanT = setInterval(() => ujiSimpan(false), 15000); ujiPasangPengawas(true); }
  const ids = []; paket.soal.forEach(s => { ids.push(s.IDGambar); parseJSON(s.Opsi, []).forEach(o => ids.push(o.g)); });
  f26MuatGambar(ids.filter(Boolean));
}
function ujiDetik() {
  if (!UJI.aktif) return;
  UJI.sisa = Math.max(0, UJI.sisa - 1);
  const el = $('#ujiTimer'); if (el) { const m = Math.floor(UJI.sisa / 60), s = UJI.sisa % 60; el.textContent = pad(m) + ':' + pad(s); el.classList.toggle('psi-timer-low', UJI.sisa < 120); }
  if (UJI.sisa <= 0) { clearInterval(UJI.t); if (UJI.pratinjau) ujiTutup(); else ujiKirim(true); }
}
function ujiSoalSekarang() { return UJI.paket.soal[UJI.idx]; }
function ujiTerjawab(s) { const v = UJI.jawab[s.ID]; return s.Tipe === 'info' || (v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)); }
function ujiTampilSoal() {
  const s = ujiSoalSekarang(), L = UJI.paket.soal, box = $('#ujiSoal');
  const nomor = L.filter(x => x.Tipe !== 'info');
  const no = s.Tipe === 'info' ? '' : nomor.indexOf(s) + 1;
  const v = UJI.jawab[s.ID];
  const opsi = parseJSON(s.Opsi, []);
  let isi = '';
  if (s.Tipe === 'pg' || s.Tipe === 'multi') {
    const multi = s.Tipe === 'multi';
    isi = '<div class="psi-opsi' + (opsi.some(o => o.g) ? ' psi-opsi-gbr' : '') + '">' + opsi.map(o => {
      const pilih = multi ? [].concat(v || []).indexOf(o.k) > -1 : v === o.k;
      return '<button type="button" class="psi-opsi-btn' + (pilih ? ' on' : '') + '" onclick="ujiPilih(\'' + o.k + '\')" aria-pressed="' + pilih + '"><span class="psi-huruf">' + o.k.toUpperCase() + '</span>' +
        '<span class="grow min-w-0">' + (o.g ? f26Img(o.g, 'psi-img-opsi') : '') + (o.t ? '<span class="d-block">' + esc(o.t) + '</span>' : '') + '</span>' +
        '<i class="bi ' + (multi ? (pilih ? 'bi-check-square-fill' : 'bi-square') : (pilih ? 'bi-record-circle-fill' : 'bi-circle')) + '"></i></button>';
    }).join('') + '</div>' + (multi ? '<p class="small text-muted mt-2 mb-0">Boleh memilih lebih dari satu.</p>' : '');
  } else if (s.Tipe === 'skala') {
    const mn = Number(s.SkalaMin) || 1, mx = Number(s.SkalaMax) || 5, n = [];
    for (let i = mn; i <= mx; i++) n.push(i);
    isi = '<div class="psi-skala">' + n.map(i => '<button type="button" class="psi-skala-btn' + (String(v) === String(i) ? ' on' : '') + '" onclick="ujiPilih(\'' + i + '\')" aria-pressed="' + (String(v) === String(i)) + '">' + i + '</button>').join('') + '</div>' +
      '<div class="d-flex justify-content-between small text-muted mt-1"><span>' + esc(s.LabelMin) + '</span><span>' + esc(s.LabelMax) + '</span></div>';
  } else if (s.Tipe === 'isian') {
    isi = '<input class="form-control form-control-lg" maxlength="300" id="ujiIsian" value="' + esc(v || '') + '" oninput="ujiTulis(this.value)" autocomplete="off" spellcheck="false" aria-label="Jawaban">';
  } else if (s.Tipe === 'esai') {
    isi = '<textarea class="form-control" rows="7" maxlength="1500" id="ujiIsian" oninput="ujiTulis(this.value);$(\'#ujiHit\').textContent=this.value.length" aria-label="Jawaban">' + esc(v || '') + '</textarea><div class="small text-muted text-end"><span id="ujiHit">' + String(v || '').length + '</span>/1500</div>';
  }
  box.innerHTML = '<div class="d-flex justify-content-between align-items-center mb-2"><span class="label-sm">' + (s.Tipe === 'info' ? 'Bacaan / stimulus' : 'Soal ' + no + ' dari ' + nomor.length) + '</span>' +
    (s.Wajib === 'YA' && s.Tipe !== 'info' ? '<span class="pill p-mute">Wajib</span>' : '') + '</div>' +
    (s.Teks ? '<div class="psi-teks">' + f26Teks(s.Teks) + '</div>' : '') + (s.IDGambar ? '<div class="text-center my-2">' + f26Img(s.IDGambar, 'psi-img') + '</div>' : '') + isi;
  const terjawab = nomor.filter(ujiTerjawab).length;
  $('#ujiProg').textContent = terjawab + ' dari ' + nomor.length + ' soal terjawab';
  $('#ujiPrev').disabled = UJI.idx === 0;
  const akhir = UJI.idx === L.length - 1;
  $('#ujiNext').innerHTML = akhir ? '<i class="bi bi-send"></i> ' + (UJI.pratinjau ? 'Selesai pratinjau' : 'Kirim jawaban') : 'Berikutnya <i class="bi bi-chevron-right"></i>';
  $('#ujiNext').className = 'btn ' + (akhir ? 'btn-orange' : 'btn-navy');
  if (F26.gbr && s.IDGambar && !F26.gbr[s.IDGambar]) f26MuatGambar([s.IDGambar]);
}
function ujiPilih(k) {
  const s = ujiSoalSekarang();
  if (s.Tipe === 'multi') { const a = [].concat(UJI.jawab[s.ID] || []); const i = a.indexOf(k); if (i > -1) a.splice(i, 1); else a.push(k); UJI.jawab[s.ID] = a; }
  else UJI.jawab[s.ID] = k;
  ujiTandaiKotor(); ujiTampilSoal();
}
function ujiTulis(v) { UJI.jawab[ujiSoalSekarang().ID] = v; ujiTandaiKotor(); }
function ujiTandaiKotor() { UJI.kotor = true; if (!UJI.pratinjau) store.set('psiJ_' + UJI.paket.sesi.ID, JSON.stringify(UJI.jawab)); }
function ujiPindah(d) {
  if (d > 0 && UJI.idx === UJI.paket.soal.length - 1) return UJI.pratinjau ? ujiTutup() : ujiKonfirmasiKirim();
  UJI.idx = Math.max(0, Math.min(UJI.paket.soal.length - 1, UJI.idx + d)); ujiTampilSoal();
  if (UJI.kotor && Date.now() - (UJI.terakhirSimpan || 0) > 4000) ujiSimpan(false);   // kemajuan cepat terlihat di panel pengawas
  const b = $('.psi-body'); if (b) b.scrollTop = 0;
}
function ujiPeta() {
  const L = UJI.paket.soal;
  ujiGuard('<h3 class="card-title-x">Daftar soal</h3><div class="psi-peta">' + L.map((s, i) => '<button class="' + (ujiTerjawab(s) ? 'on ' : '') + (i === UJI.idx ? 'cur' : '') + '" onclick="UJI.idx=' + i + ';ujiTampilSoal();ujiGuard(null)">' +
    (s.Tipe === 'info' ? '<i class="bi bi-image"></i>' : (L.filter(x => x.Tipe !== 'info').indexOf(s) + 1)) + '</button>').join('') + '</div>' +
    '<button class="btn btn-navy mt-3" onclick="ujiGuard(null)">Kembali ke soal</button>', false);
}
function ujiGuard(html, peringatan) {
  const g = $('#ujiGuard'); if (!g) return;
  if (!html) { g.hidden = true; g.innerHTML = ''; return; }
  g.className = 'psi-guard' + (peringatan ? ' psi-guard-red' : '');
  g.innerHTML = '<div class="psi-guard-card">' + html + '</div>'; g.hidden = false;
}
function ujiPerbaruiPel() {
  const el = $('#ujiPel'); if (!el) return;
  el.innerHTML = '<i class="bi bi-shield-exclamation"></i> ' + UJI.pel + (UJI.maks ? '/' + UJI.maks : '');
  el.classList.toggle('on', UJI.pel > 0);
}
function ujiKonfirmasiKirim() {
  const kosong = UJI.paket.soal.filter(s => s.Tipe !== 'info' && s.Wajib === 'YA' && !ujiTerjawab(s));
  ujiGuard('<h3 class="card-title-x">Kirim jawaban?</h3>' + (kosong.length ? '<p class="text-danger">' + kosong.length + ' soal wajib belum dijawab.</p>' : '<p>Semua soal wajib sudah dijawab.</p>') +
    '<p class="small text-muted">Setelah dikirim, jawaban tidak dapat diubah.</p><div class="d-flex gap-2 justify-content-center flex-wrap"><button class="btn btn-outline-x" onclick="ujiGuard(null)">Periksa lagi</button>' +
    '<button class="btn btn-orange" onclick="ujiKirim(false)"><i class="bi bi-send"></i> Kirim sekarang</button></div>', false);
}
function ujiProgres() { const L = UJI.paket.soal.filter(s => s.Tipe !== 'info'); return L.length ? Math.round(L.filter(ujiTerjawab).length / L.length * 100) : 0; }
function ujiSimpan(paksa) {
  if (!UJI.aktif || UJI.pratinjau) return Promise.resolve();
  if (!UJI.kotor && !paksa && Date.now() - (UJI.terakhirSimpan || 0) < 28000) return Promise.resolve();
  UJI.kotor = false; UJI.terakhirSimpan = Date.now();
  return apiT('psiSimpanJawaban', UJI.paket.sesi.ID, UJI.jawab, ujiProgres()).then(r => {
    const d = r.data || {};
    if (typeof d.sisaDetik === 'number') UJI.sisa = d.sisaDetik;
    if (d.Status === 'DIKUNCI') ujiDikunci();
    else if (d.Status === 'SELESAI') ujiHasil(d, 'Waktu habis — jawaban sudah dikirim otomatis.');
  }).catch(() => { UJI.kotor = true; });
}
function ujiKirim(otomatis) {
  if (!UJI.aktif) return;
  ujiGuard('<div class="spinner-inline"></div><p class="mt-2">Mengirim jawaban…</p>', false);
  apiT('psiSelesai', UJI.paket.sesi.ID, UJI.jawab).then(r => ujiHasil(r.data, otomatis ? 'Waktu habis — jawaban dikirim otomatis.' : r.message))
    .catch(e => ujiGuard('<h3 class="card-title-x">Belum terkirim</h3><p>' + esc(e.message) + '</p><button class="btn btn-orange" onclick="ujiKirim(' + !!otomatis + ')">Coba kirim lagi</button>', true));
}
function ujiHasil(d, pesan) {
  store.del('psiJ_' + UJI.paket.sesi.ID);
  ujiLepasPengawas();
  UJI.aktif = false; clearInterval(UJI.t); clearInterval(UJI.simpanT);
  ujiGuard('<div class="text-success" style="font-size:44px"><i class="bi bi-check2-circle"></i></div><h3 class="card-title-x">Tes selesai</h3><p>' + esc(pesan || 'Jawaban terkirim.') + '</p>' +
    (d && d.skorTampil ? '<div class="stat-value mb-2">' + esc(d.Skor) + ' <small>/ ' + esc(d.SkorMaks) + '</small></div>' : '<p class="small text-muted">Hasil akan disampaikan oleh psikolog.</p>') +
    '<button class="btn btn-navy" onclick="ujiTutup()">Tutup</button>', false);
}
function ujiDikunci() {
  ujiLepasPengawas();
  UJI.aktif = false; clearInterval(UJI.t); clearInterval(UJI.simpanT);
  f26Alarm(3);
  ujiGuard('<div class="text-danger" style="font-size:44px"><i class="bi bi-shield-x"></i></div><h3 class="card-title-x">Tes dikunci</h3><p>Batas pelanggaran tercapai atau pengawas mengunci tes Anda. Jawaban yang sudah tersimpan tidak hilang.</p>' +
    '<p class="small">Hubungi psikolog pengawas. Bila diizinkan melanjutkan, buka kembali menu <b>Tes Diawasi Psikolog</b>.</p><button class="btn btn-navy" onclick="ujiTutup()">Tutup</button>', true);
}
function ujiTutup() {
  ujiLepasPengawas();
  UJI.aktif = false; clearInterval(UJI.t); clearInterval(UJI.simpanT);
  const ov = $('#psiExam'); if (ov) ov.remove();
  document.body.classList.remove('psi-ujian-aktif');
  ujiKeluarLayarPenuh();
  if (!UJI.pratinjau) refreshData(false);
}

// ── Deteksi pelanggaran ──
function ujiPelanggaran(jenis, detail) {
  if (!UJI.aktif || UJI.pratinjau) return;
  const now = Date.now();
  if (now - UJI.terakhirPel < 1500) return;          // satu kejadian sering memicu beberapa event
  UJI.terakhirPel = now; UJI.pel++;
  ujiPerbaruiPel();
  const label = (V26().pelanggaran || {})[jenis] || jenis;
  const tersembunyi = document.hidden;
  f26Alarm(3.5);
  if (tersembunyi) UJI.tertunda = label;             // HP: suara di latar bisa ditahan sistem → bunyikan lagi saat kembali
  ujiTampilPeringatan(label);
  const args = [UJI.paket.sesi.ID, jenis, String(detail || '').substring(0, 120)];
  if (tersembunyi) apiFire('psiLapor', App.token, ...args);
  else apiT('psiLapor', ...args).then(r => {
    const d = r.data || {};
    if (d.Pelanggaran) { UJI.pel = Number(d.Pelanggaran); ujiPerbaruiPel(); }
    if (d.Status === 'DIKUNCI') ujiDikunci();
  }).catch(() => {});
}
function ujiTampilPeringatan(label) {
  ujiGuard('<div class="psi-sirene"><i class="bi bi-exclamation-octagon-fill"></i></div><h3 class="card-title-x">Pelanggaran tercatat</h3><p><b>' + esc(label) + '.</b> Pengawas sudah menerima peringatan ini.</p>' +
    '<p class="small">Pelanggaran ke-' + UJI.pel + (UJI.maks ? ' dari batas ' + UJI.maks + '. Bila batas tercapai, tes dikunci.' : '.') + '</p>' +
    '<button class="btn btn-orange" onclick="ujiLanjut()"><i class="bi bi-arrow-return-left"></i> Kembali ke tes</button>', true);
}
function ujiLanjut() {
  ujiGuard(null);
  if (UJI.fsAwal || (document.documentElement.requestFullscreen && !/iPhone|iPad/.test(navigator.userAgent))) ujiLayarPenuh();
}
const UJI_H = {
  vis: () => {
    if (!UJI.aktif) return;
    if (document.hidden) ujiPelanggaran('KELUAR_HALAMAN', 'tab/aplikasi disembunyikan');
    else if (UJI.tertunda) { const l = UJI.tertunda; UJI.tertunda = null; f26Alarm(3.5); ujiTampilPeringatan(l); }
  },
  blur: () => { setTimeout(() => { if (UJI.aktif && !document.hidden && !document.hasFocus()) ujiPelanggaran('PINDAH_JENDELA', 'fokus jendela hilang'); }, 400); },
  fs: () => { if (UJI.aktif && UJI.fsAwal && !ujiDiLayarPenuh()) ujiPelanggaran('KELUAR_LAYAR_PENUH', ''); },
  key: e => {
    if (!UJI.aktif) return;
    const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (k === 'printscreen' || e.keyCode === 44) { e.preventDefault(); try { const p = navigator.clipboard && navigator.clipboard.writeText('Tangkapan layar tes SI PPLM tidak diizinkan.'); if (p && p.catch) p.catch(() => {}); } catch (x) {} ujiPelanggaran('SCREENSHOT', 'tombol PrintScreen'); return; }
    if (e.metaKey && e.shiftKey && ['3', '4', '5', 's'].indexOf(k) > -1) { e.preventDefault(); ujiPelanggaran('SCREENSHOT', 'pintasan tangkapan layar'); return; }
    if (e.key === 'F12' || (mod && e.shiftKey && ['i', 'j', 'c'].indexOf(k) > -1)) { e.preventDefault(); ujiPelanggaran('ALAT_PENGEMBANG', e.key); return; }
    if (mod && ['p'].indexOf(k) > -1) { e.preventDefault(); ujiPelanggaran('CETAK', 'Ctrl/Cmd+P'); return; }
    if (mod && ['c', 'x'].indexOf(k) > -1 && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); ujiPelanggaran('SALIN', 'Ctrl/Cmd+' + k.toUpperCase()); return; }
    if (mod && ['s', 'u'].indexOf(k) > -1) e.preventDefault();
  },
  salin: e => { if (UJI.aktif && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); ujiPelanggaran('SALIN', e.type); } },
  menu: e => { if (UJI.aktif) e.preventDefault(); },
  pilih: e => { if (UJI.aktif && !(e.target && e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); },
  cetak: () => { if (UJI.aktif) ujiPelanggaran('CETAK', 'dialog cetak'); },
  pergi: e => { if (UJI.aktif) { ujiSimpan(true); e.preventDefault(); e.returnValue = 'Tes sedang berlangsung.'; return e.returnValue; } },
  hilang: () => { if (UJI.aktif) apiFire('psiLapor', App.token, UJI.paket.sesi.ID, 'MUAT_ULANG', 'halaman ditutup/dimuat ulang'); }
};
function ujiPasangPengawas(on) {
  const f = on ? 'addEventListener' : 'removeEventListener';
  document[f]('visibilitychange', UJI_H.vis);
  window[f]('blur', UJI_H.blur);
  document[f]('fullscreenchange', UJI_H.fs); document[f]('webkitfullscreenchange', UJI_H.fs);
  window[f]('keydown', UJI_H.key, true); window[f]('keyup', UJI_H.key, true);
  ['copy', 'cut'].forEach(ev => document[f](ev, UJI_H.salin, true));
  document[f]('contextmenu', UJI_H.menu, true); document[f]('selectstart', UJI_H.pilih, true); document[f]('dragstart', UJI_H.menu, true);
  window[f]('beforeprint', UJI_H.cetak); window[f]('beforeunload', UJI_H.pergi); window[f]('pagehide', UJI_H.hilang);
}
function ujiLepasPengawas() { ujiPasangPengawas(false); }
// Tidak boleh berpindah menu selama tes berlangsung
const _navigateTo26 = navigateTo;
window.navigateTo = function (sec, opt) {
  if (UJI.aktif && !UJI.pratinjau) { showToast('Tes berlangsung', 'Selesaikan dan kirim tes terlebih dahulu.', 'warning'); return; }
  return _navigateTo26(sec, opt);
};

// ════════════════════════════════════════════════════════════
// 2) PENGAJUAN LAYANAN MEDIS (PELATIH → TIM MEDIS → HASIL & ABSEN)
// ════════════════════════════════════════════════════════════
App.aju26 = App.aju26 || { tab: '' };
function ajuTujuanSaya(p) {
  if (is('SUPERADMIN')) return true;
  if (p.JenisLayanan === 'Konsultasi Psikologi') return is('PSIKOLOG');
  return is('DOKTER', 'FISIOTERAPIS', 'MASSEUR');
}
function renderAjuLayanan(el) {
  const v = V26(), L = (v.pengajuan || []).slice().sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
  const medis = !!v.kap.tinjau, pelatih = is('PELATIH');
  const tabs = medis ? [['perlu', 'Perlu ditinjau'], ['jadwal', 'Terjadwal & hadir'], ['selesai', 'Selesai'], ['semua', 'Semua']]
    : [['berjalan', 'Sedang berjalan'], ['selesai', 'Selesai'], ['semua', 'Semua']];
  if (!tabs.some(t => t[0] === App.aju26.tab)) App.aju26.tab = tabs[0][0];
  const f = App.aju26.tab;
  const lihat = L.filter(p => f === 'semua' ? true : f === 'perlu' ? p.Status === 'MENUNGGU' : f === 'jadwal' ? ['DISETUJUI', 'HADIR'].indexOf(p.Status) > -1 :
    f === 'berjalan' ? ['MENUNGGU', 'DISETUJUI', 'HADIR'].indexOf(p.Status) > -1 : ['SELESAI', 'TIDAK_HADIR', 'DITOLAK', 'DIBATALKAN'].indexOf(p.Status) > -1);
  const n = st => L.filter(p => [].concat(st).indexOf(p.Status) > -1).length;
  const judul = pelatih ? 'Pengajuan Layanan Medis' : is('ATLET') ? 'Pengajuan dari Pelatih' : medis ? 'Pengajuan dari Pelatih' : 'Pengajuan Layanan';
  const desk = pelatih ? 'Ajukan pemeriksaan, fisioterapi, recovery, atau konsultasi psikologi untuk atlet Anda. Tim medis menyetujui/menolak, lalu hasil dan kehadiran atlet tampil di sini.'
    : is('ATLET') ? 'Layanan medis yang diajukan pelatih untuk Anda, beserta jadwal dan hasilnya.' : 'Tinjau pengajuan pelatih, tetapkan jadwal, lalu catat hasil untuk pelatih setelah layanan.';
  el.innerHTML = pageHead('Layanan Medis', judul, desk,
    (pelatih ? '<button class="btn btn-orange" onclick="ajuForm()"><i class="bi bi-send-plus"></i> Ajukan Layanan</button>' : '') +
    (is('PELATIH') ? '<button class="btn btn-outline-x" onclick="navigateTo(\'antrean\')"><i class="bi bi-clipboard2-pulse"></i> Kehadiran layanan cabor</button>' : '')) +
    '<div class="row g-3 mb-3">' + [['Menunggu', 'MENUNGGU', '#D97706', 'bi-hourglass-split'], ['Terjadwal', 'DISETUJUI', '#1D4ED8', 'bi-calendar-check'], ['Atlet hadir', 'HADIR', '#F26B1D', 'bi-person-check'], ['Selesai', 'SELESAI', '#15803D', 'bi-check2-all']]
      .map(k => '<div class="col-6 col-lg-3"><div class="card-x kpi" style="--k:' + k[2] + '"><div class="label-sm">' + k[0] + ' <i class="bi ' + k[3] + '"></i></div><div class="stat-value">' + n(k[1]) + '</div></div></div>').join('') + '</div>' +
    '<div class="card-x"><div class="tabs-x px-3" role="tablist">' + tabs.map(t => '<button class="' + (f === t[0] ? 'active' : '') + '" onclick="App.aju26.tab=\'' + t[0] + '\';renderSection(\'ajuLayanan\')">' + t[1] + '</button>').join('') + '</div>' +
    '<div class="card-pad">' + (lihat.length ? '<div class="d-grid gap-3">' + lihat.map(ajuKartu).join('') + '</div>'
      : emptyState('bi-inbox', 'Tidak ada pengajuan', pelatih ? 'Tekan "Ajukan Layanan" untuk mengirim pengajuan pertama.' : 'Pengajuan akan muncul di sini.')) + '</div></div>';
}
function ajuKartu(p) {
  const v = V26(), medis = !!v.kap.tinjau && ajuTujuanSaya(p), rek = (v.rekomendasi || {})[p.Rekomendasi];
  const riw = parseJSON(p.Riwayat, []);
  let aksi = '';
  if (medis && p.Status === 'MENUNGGU') aksi += '<button class="btn btn-sm btn-navy" onclick="ajuTinjau(\'' + p.ID + '\',\'DISETUJUI\')"><i class="bi bi-check2"></i> Setujui & jadwalkan</button><button class="btn btn-sm btn-outline-x" onclick="ajuTinjau(\'' + p.ID + '\',\'DITOLAK\')">Tolak</button>';
  if (medis && ['DISETUJUI', 'HADIR'].indexOf(p.Status) > -1) aksi += '<button class="btn btn-sm btn-orange" onclick="ajuHasil(\'' + p.ID + '\')"><i class="bi bi-clipboard-check"></i> Catat hasil untuk pelatih</button>' +
    (p.Status === 'DISETUJUI' ? '<button class="btn btn-sm btn-outline-x" onclick="ajuTinjau(\'' + p.ID + '\',\'DISETUJUI\')">Ubah jadwal</button>' : '');
  if (medis && p.Status === 'SELESAI') aksi += '<button class="btn btn-sm btn-outline-x" onclick="ajuHasil(\'' + p.ID + '\')"><i class="bi bi-pencil"></i> Ubah hasil</button>';
  if ((p.IDPengaju === App.user.ID || is('SUPERADMIN')) && ['MENUNGGU', 'DISETUJUI'].indexOf(p.Status) > -1) aksi += '<button class="btn btn-sm btn-outline-x" onclick="ajuBatal(\'' + p.ID + '\')">Batalkan</button>';
  const urg = p.Urgensi === 'DARURAT' ? pill('p-bad', 'bi-exclamation-octagon', 'Darurat') : p.Urgensi === 'SEGERA' ? pill('p-warn', 'bi-lightning', 'Segera') : '';
  return '<div class="card-x card-pad aju-card' + (p.Status === 'MENUNGGU' && p.Urgensi !== 'BIASA' ? ' aju-urgent' : '') + '"><div class="d-flex flex-wrap gap-2 align-items-start">' +
    '<div class="grow min-w-0"><div class="d-flex flex-wrap gap-2 align-items-center"><b>' + esc(p.NamaAtlet) + '</b><span class="text-muted small">' + esc(p.Cabor) + '</span>' + urg + '</div>' +
    '<div class="small"><i class="bi bi-hospital"></i> <b>' + esc(p.JenisLayanan) + '</b> · diajukan ' + esc(p.NamaPengaju) + ' · ' + f26Waktu(p.CreatedAt) + '</div></div>' + f26Pill(p.Status) + '</div>' +
    '<div class="aju-kv mt-2">' +
    (p.Keluhan ? '<div><span>Keluhan</span><b>' + f26Teks(p.Keluhan) + '</b></div>' : (p._ringkas ? '<div><span>Keluhan</span><b class="text-muted">Hanya untuk pelatih, atlet, dan tim medis</b></div>' : '')) +
    '<div><span>Diharapkan</span><b>' + fmtDate(p.TglDiharapkan) + (p.JamDiharapkan ? ' ' + esc(p.JamDiharapkan) : '') + '</b></div>' +
    (p.JadwalTanggal ? '<div><span>Jadwal</span><b>' + fmtDate(p.JadwalTanggal, true) + (p.JadwalJam ? ' pukul ' + esc(p.JadwalJam) : '') + ' · ' + esc(p.NamaPetugas) + '</b></div>' : '') +
    (p.NamaPeninjau ? '<div><span>Ditinjau</span><b>' + esc(p.NamaPeninjau) + ' · ' + f26Waktu(p.TglTinjau) + '</b></div>' : '') +
    (p.CatatanMedis ? '<div><span>' + (p.Status === 'DITOLAK' ? 'Alasan' : 'Catatan medis') + '</span><b>' + f26Teks(p.CatatanMedis) + '</b></div>' : '') +
    (p.StatusHadir ? '<div><span>Kehadiran</span><b>' + (p.StatusHadir === 'YA' ? '<i class="bi bi-person-check text-success"></i> Hadir ' + fmtDate(p.TglHadir) + ' ' + esc(p.JamHadir) + (p.IDLayanan ? ' (presensi layanan)' : '') : '<i class="bi bi-person-x text-danger"></i> Tidak hadir') + '</b></div>' : '') +
    '</div>' +
    (p.HasilUntukPelatih ? '<div class="aju-hasil mt-2"><div class="label-sm"><i class="bi bi-clipboard2-pulse"></i> Hasil untuk pelatih · ' + esc(p.NamaPetugas) + ' · ' + f26Waktu(p.TglSelesai) + '</div><div>' + f26Teks(p.HasilUntukPelatih) + '</div>' +
      (rek ? '<div class="mt-1">' + pill(p.Rekomendasi === 'LATIHAN_PENUH' ? 'p-ok' : p.Rekomendasi === 'ISTIRAHAT' || p.Rekomendasi === 'RUJUK' ? 'p-bad' : 'p-warn', 'bi-activity', rek) + (p.KontrolUlang ? ' ' + pill('p-info', 'bi-calendar-event', 'Kontrol ' + fmtDate(p.KontrolUlang)) : '') + '</div>' : '') + '</div>'
      : (p.Status === 'HADIR' ? '<div class="notice notice-info small mt-2 mb-0"><i class="bi bi-hourglass-split"></i><div>Atlet sudah hadir. Hasil untuk pelatih ditulis tim medis setelah layanan selesai.</div></div>' : '')) +
    '<div class="d-flex flex-wrap gap-2 align-items-center mt-2">' + aksi + (riw.length ? '<details class="ms-auto small"><summary>Riwayat (' + riw.length + ')</summary><ul class="ps-3 mb-0 mt-1">' +
      riw.map(r => '<li>' + f26Waktu(r.w) + ' — ' + esc(r.t) + ' <span class="text-muted">(' + esc(r.o) + ')</span></li>').join('') + '</ul></details>' : '') + '</div></div>';
}
function ajuForm() {
  const atlet = (App.data.atlet || []).filter(a => a.Arsip !== 'YA').sort((a, b) => a.Nama.localeCompare(b.Nama));
  if (!atlet.length) return showToast('Belum ada atlet', 'Belum ada atlet aktif di cabor Anda.', 'warning');
  const jenis = V26().jenisLayanan || [];
  openModal('Ajukan Layanan Medis', '<div class="row g-2">' +
    '<div class="col-md-6"><label class="form-label" for="ajAtlet">Atlet <span class="req">*</span></label><select class="form-select" id="ajAtlet">' + atlet.map(a => '<option value="' + a.ID + '">' + esc(a.Nama) + '</option>').join('') + '</select></div>' +
    '<div class="col-md-6"><label class="form-label" for="ajJenis">Jenis layanan <span class="req">*</span></label><select class="form-select" id="ajJenis">' + jenis.map(j => '<option>' + esc(j) + '</option>').join('') + '</select></div>' +
    '<div class="col-12"><label class="form-label" for="ajKeluhan">Keluhan / alasan <span class="req">*</span></label><textarea class="form-control" id="ajKeluhan" rows="3" maxlength="1000" placeholder="mis. Nyeri lutut kanan setelah latihan lompat, 3 hari terakhir"></textarea></div>' +
    '<div class="col-md-4"><label class="form-label" for="ajUrg">Urgensi</label><select class="form-select" id="ajUrg"><option value="BIASA">Biasa</option><option value="SEGERA">Segera (hari ini)</option><option value="DARURAT">Darurat</option></select></div>' +
    '<div class="col-md-4"><label class="form-label" for="ajTgl">Tanggal diharapkan</label><input type="date" class="form-control" id="ajTgl" value="' + todayISO() + '" min="' + todayISO() + '"></div>' +
    '<div class="col-md-4"><label class="form-label" for="ajJam">Jam (opsional)</label><input type="time" class="form-control" id="ajJam"></div>' +
    '<div class="col-12"><label class="form-label" for="ajCat">Catatan untuk tim medis</label><input class="form-control" id="ajCat" maxlength="500"></div></div>' +
    '<div class="notice notice-info small mt-2 mb-0"><i class="bi bi-info-circle"></i><div>Pengajuan terkirim ke tim medis dan tampil di akun atlet. Untuk keadaan gawat darurat, tetap hubungi tim medis/ambulans secara langsung.</div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnAjuKirim"><i class="bi bi-send"></i> Kirim pengajuan</button>');
  $('#btnAjuKirim').onclick = function () {
    btnBusy(this, true, 'Mengirim…');
    apiT('ajukanLayanan', { IDAtlet: $('#ajAtlet').value, JenisLayanan: $('#ajJenis').value, Keluhan: $('#ajKeluhan').value, Urgensi: $('#ajUrg').value,
      TglDiharapkan: $('#ajTgl').value, JamDiharapkan: $('#ajJam').value, CatatanPengaju: $('#ajCat').value })
      .then(r => { closeModal(); showToast('Terkirim', r.message, 'success'); App.aju26.tab = 'berjalan'; return refreshData(false); })
      .catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function ajuCari(id) { return (V26().pengajuan || []).find(p => p.ID === id); }
function ajuTinjau(id, kep) {
  const p = ajuCari(id); if (!p) return;
  const setuju = kep === 'DISETUJUI';
  const petugas = (V26().petugasMedis || []).filter(a => a.Peran === p.PeranTujuan || (p.PeranTujuan !== 'PSIKOLOG' && a.Peran === 'DOKTER'));
  openModal(setuju ? 'Setujui & jadwalkan' : 'Tolak pengajuan', '<p class="small mb-2"><b>' + esc(p.NamaAtlet) + '</b> · ' + esc(p.JenisLayanan) + '</p>' + (setuju ?
    '<div class="row g-2"><div class="col-6"><label class="form-label" for="tjTgl">Tanggal</label><input type="date" class="form-control" id="tjTgl" value="' + esc(p.JadwalTanggal || p.TglDiharapkan || todayISO()) + '"></div>' +
    '<div class="col-6"><label class="form-label" for="tjJam">Jam</label><input type="time" class="form-control" id="tjJam" value="' + esc(p.JadwalJam || p.JamDiharapkan || '') + '"></div>' +
    '<div class="col-12"><label class="form-label" for="tjPet">Ditangani oleh</label><select class="form-select" id="tjPet"><option value="">Saya sendiri</option>' + petugas.map(a => '<option value="' + a.ID + '"' + (a.ID === p.IDPetugas ? ' selected' : '') + '>' + esc(a.Nama) + ' (' + esc((App.data.roles || {})[a.Peran] || a.Peran) + ')</option>').join('') + '</select></div></div>' : '') +
    '<label class="form-label mt-2" for="tjCat">' + (setuju ? 'Catatan untuk pelatih & atlet (opsional)' : 'Alasan penolakan <span class="req">*</span>') + '</label><textarea class="form-control" id="tjCat" rows="3" maxlength="800">' + esc(setuju ? p.CatatanMedis : '') + '</textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn ' + (setuju ? 'btn-navy' : 'btn-red') + '" id="btnTj">' + (setuju ? 'Setujui' : 'Tolak') + '</button>');
  $('#btnTj').onclick = function () {
    btnBusy(this, true, '…');
    apiT('tinjauPengajuanLayanan', id, kep, setuju ? { JadwalTanggal: $('#tjTgl').value, JadwalJam: $('#tjJam').value, IDPetugas: $('#tjPet').value, CatatanMedis: $('#tjCat').value } : { CatatanMedis: $('#tjCat').value })
      .then(r => { closeModal(); showToast('Tersimpan', r.message, 'success'); return refreshData(false); })
      .catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function ajuHasil(id) {
  const p = ajuCari(id); if (!p) return;
  const rek = V26().rekomendasi || {};
  openModal('Hasil untuk pelatih', '<p class="small mb-2"><b>' + esc(p.NamaAtlet) + '</b> · ' + esc(p.JenisLayanan) + (p.StatusHadir === 'YA' ? ' · hadir ' + esc(p.JamHadir) : '') + '</p>' +
    '<div class="aju-seg mb-2" role="radiogroup"><label><input type="radio" name="hjHadir" value="YA" checked> Atlet hadir & dilayani</label><label><input type="radio" name="hjHadir" value="TIDAK"' + (p.StatusHadir === 'TIDAK' ? ' checked' : '') + '> Tidak hadir</label></div>' +
    '<label class="form-label" for="hjHasil">Hasil & anjuran untuk pelatih</label><textarea class="form-control" id="hjHasil" rows="4" maxlength="1500" placeholder="Ringkasan yang perlu diketahui pelatih: kondisi, tindakan, batasan latihan. Hindari detail diagnosis yang tidak perlu.">' + esc(p.HasilUntukPelatih) + '</textarea>' +
    '<div class="row g-2 mt-1"><div class="col-md-7"><label class="form-label" for="hjRek">Rekomendasi latihan</label><select class="form-select" id="hjRek"><option value="">—</option>' + Object.keys(rek).map(k => '<option value="' + k + '"' + (p.Rekomendasi === k ? ' selected' : '') + '>' + esc(rek[k]) + '</option>').join('') + '</select></div>' +
    '<div class="col-md-5"><label class="form-label" for="hjKontrol">Kontrol ulang</label><input type="date" class="form-control" id="hjKontrol" value="' + esc(p.KontrolUlang) + '"></div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnHj">Simpan & kirim ke pelatih</button>');
  $('#btnHj').onclick = function () {
    btnBusy(this, true, '…');
    apiT('selesaiPengajuanLayanan', id, { StatusHadir: (document.querySelector('input[name=hjHadir]:checked') || {}).value, HasilUntukPelatih: $('#hjHasil').value, Rekomendasi: $('#hjRek').value, KontrolUlang: $('#hjKontrol').value })
      .then(r => { closeModal(); showToast('Tersimpan', r.message, 'success'); return refreshData(false); })
      .catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function ajuBatal(id) {
  confirmModal('Batalkan pengajuan?', 'Tim medis dan atlet melihat pengajuan ini sebagai dibatalkan.', 'Batalkan', () =>
    apiT('batalPengajuanLayanan', id, '').then(r => { showToast('Dibatalkan', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger')));
}
// Atlet: pengingat jadwal yang disetujui di halaman presensi layanan
if (RENDERERS.layanan) {
  const _lay26 = RENDERERS.layanan;
  RENDERERS.layanan = function (el) {
    _lay26(el);
    if (!is('ATLET')) return;
    const j = (V26().pengajuan || []).filter(p => p.Status === 'DISETUJUI');
    if (!j.length) return;
    const b = document.createElement('div');
    b.className = 'notice notice-info';
    b.innerHTML = '<i class="bi bi-calendar-check"></i><div><b>Layanan yang diajukan pelatih sudah disetujui:</b><ul class="mb-0 ps-3">' + j.map(p => '<li>' + esc(p.JenisLayanan) + ' — ' + fmtDate(p.JadwalTanggal, true) +
      (p.JadwalJam ? ' pukul ' + esc(p.JadwalJam) : '') + ', ditangani ' + esc(p.NamaPetugas) + '</li>').join('') + '</ul><small>Saat datang, lakukan presensi layanan di bawah ini — kehadiran Anda otomatis terhubung ke pengajuan.</small></div>';
    const h = $('.page-head', el); if (h && h.parentNode) h.parentNode.insertBefore(b, h.nextSibling); else el.prepend(b);
  };
}

// ════════════════════════════════════════════════════════════
// 3) KONDISI AWAL & PROGRES ATLET
// ════════════════════════════════════════════════════════════
App.prg26 = App.prg26 || { atlet: '', aspek: '', ind: '' };
const PRG_SARAN = {
  FISIK: [['VO2Max', 'ml/kg/mnt', 'NAIK'], ['Lari sprint 30 m', 'detik', 'TURUN'], ['Beep test', 'level', 'NAIK'], ['Push-up 1 menit', 'kali', 'NAIK'], ['Sit-up 1 menit', 'kali', 'NAIK'],
    ['Vertical jump', 'cm', 'NAIK'], ['Sit and reach', 'cm', 'NAIK'], ['Squat 1RM', 'kg', 'NAIK'], ['Bench press 1RM', 'kg', 'NAIK'], ['Agility T-test', 'detik', 'TURUN'], ['Denyut nadi istirahat', 'bpm', 'TURUN']],
  ANTROPOMETRI: [['Tinggi badan', 'cm', 'NAIK'], ['Berat badan', 'kg', 'NAIK'], ['IMT', 'kg/m²', 'NAIK'], ['Lemak tubuh', '%', 'TURUN'], ['Massa otot', 'kg', 'NAIK'], ['Lingkar pinggang', 'cm', 'TURUN']],
  TEKNIK: [['Teknik dasar', 'skor', 'NAIK'], ['Akurasi', '%', 'NAIK'], ['Konsistensi gerak', 'skor', 'NAIK'], ['Start / awalan', 'skor', 'NAIK'], ['Finishing', 'skor', 'NAIK']],
  TAKTIK: [['Pengambilan keputusan', 'skor', 'NAIK'], ['Membaca permainan lawan', 'skor', 'NAIK'], ['Penerapan strategi', 'skor', 'NAIK'], ['Kerja sama tim', 'skor', 'NAIK']],
  MENTAL: [['Motivasi berprestasi', 'skor', 'NAIK'], ['Kepercayaan diri', 'skor', 'NAIK'], ['Konsentrasi', 'skor', 'NAIK'], ['Kontrol kecemasan', 'skor', 'NAIK'], ['Ketahanan mental', 'skor', 'NAIK'],
    ['Regulasi emosi', 'skor', 'NAIK'], ['Kohesi tim', 'skor', 'NAIK']],
  LAINNYA: [['Kualitas tidur', 'jam', 'NAIK'], ['Kepatuhan program', '%', 'NAIK']]
};
function prgAtletList() { return (App.data.atlet || []).filter(a => a.Arsip !== 'YA' || is('SUPERADMIN', 'MONITORING', 'KOORDINATOR')).sort((a, b) => (a.Cabor + a.Nama).localeCompare(b.Cabor + b.Nama)); }
function prgRingkas(rows) {
  const per = {};
  rows.forEach(r => { const k = r.Aspek + '|' + r.Indikator.toLowerCase(); (per[k] = per[k] || []).push(r); });
  return Object.keys(per).map(k => {
    const L = per[k].sort((a, b) => String(a.Tanggal).localeCompare(String(b.Tanggal)) || String(a.CreatedAt).localeCompare(String(b.CreatedAt)));
    const awal = L.find(r => r.Jenis === 'AWAL') || L[0], akhir = L[L.length - 1];
    return { k: k, aspek: akhir.Aspek, ind: akhir.Indikator, satuan: akhir.Satuan, arah: akhir.Arah, target: akhir.Target, awal: awal, akhir: akhir, n: L.length, data: L };
  }).sort((a, b) => a.aspek.localeCompare(b.aspek) || a.ind.localeCompare(b.ind));
}
function prgDelta(r) {
  const a = Number(r.awal.Nilai), b = Number(r.akhir.Nilai);
  if (r.awal.Nilai === '' || r.akhir.Nilai === '' || isNaN(a) || isNaN(b) || r.n < 2) return '';
  const d = Math.round((b - a) * 100) / 100, baik = r.arah === 'TURUN' ? d < 0 : d > 0;
  if (!d) return '<span class="text-muted">tetap</span>';
  return '<b class="' + (baik ? 'text-success' : 'text-danger') + '"><i class="bi ' + (d > 0 ? 'bi-arrow-up-right' : 'bi-arrow-down-right') + '"></i> ' + (d > 0 ? '+' : '') + d + '</b>' +
    (a ? ' <small class="text-muted">(' + (d > 0 ? '+' : '') + Math.round(d / Math.abs(a) * 1000) / 10 + '%)</small>' : '');
}
function prgCapaian(r) {
  const t = Number(r.target), v = Number(r.akhir.Nilai);
  if (r.target === '' || r.akhir.Nilai === '' || isNaN(t) || isNaN(v) || !t) return '';
  const pct = r.arah === 'TURUN' ? Math.round(t / v * 100) : Math.round(v / t * 100);
  return '<div class="mini-bar"><i style="width:' + Math.min(100, pct) + '%;' + (pct >= 100 ? 'background:#15803D' : '') + '"></i></div><small>' + pct + '%</small>';
}
function prgGrafik(r) {
  const pts = r.data.filter(x => x.Nilai !== '' && !isNaN(Number(x.Nilai)));
  if (pts.length < 1) return '<p class="small text-muted mb-0">Indikator ini berisi skor/catatan tanpa angka.</p>';
  const W = 640, H = 220, pl = 44, pr = 16, pt = 16, pb = 34;
  const vals = pts.map(x => Number(x.Nilai)).concat(r.target !== '' && !isNaN(Number(r.target)) ? [Number(r.target)] : []);
  let mn = Math.min(...vals), mx = Math.max(...vals); if (mn === mx) { mn -= 1; mx += 1; }
  const pad2 = (mx - mn) * 0.12; mn -= pad2; mx += pad2;
  const X = i => pl + (pts.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (pts.length - 1)), Y = v => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
  const garis = pts.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(Number(x.Nilai)).toFixed(1)).join(' ');
  const ticks = [0, 0.5, 1].map(f => mn + f * (mx - mn));
  return '<div class="prg-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik ' + esc(r.ind) + '">' +
    ticks.map(v => '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="prg-grid"/><text x="' + (pl - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end" class="prg-lbl">' + (Math.round(v * 10) / 10) + '</text>').join('') +
    (r.target !== '' && !isNaN(Number(r.target)) ? '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(Number(r.target)) + '" y2="' + Y(Number(r.target)) + '" class="prg-target"/><text x="' + (W - pr) + '" y="' + (Y(Number(r.target)) - 5) + '" text-anchor="end" class="prg-lbl">target ' + esc(r.target) + '</text>' : '') +
    '<path d="' + garis + '" class="prg-line"/>' +
    pts.map((x, i) => '<circle cx="' + X(i) + '" cy="' + Y(Number(x.Nilai)) + '" r="5" class="' + (x.Jenis === 'AWAL' ? 'prg-dot-awal' : 'prg-dot') + '"><title>' + esc(fmtDate(x.Tanggal)) + ': ' + esc(x.Nilai) + ' ' + esc(x.Satuan) + '</title></circle>' +
      '<text x="' + X(i) + '" y="' + (H - 12) + '" text-anchor="middle" class="prg-lbl">' + esc(fmtDate(x.Tanggal).replace(/ \d{4}$/, '')) + '</text>').join('') +
    '</svg></div><div class="small text-muted"><span class="prg-key prg-key-awal"></span> kondisi awal · <span class="prg-key"></span> progres · garis putus = target · satuan ' + esc(r.satuan || '-') + ' · ' + (r.arah === 'TURUN' ? 'makin kecil makin baik' : 'makin besar makin baik') + '</div>';
}
function renderProgres(el) {
  const v = V26(), kap = v.kap || {}, tulis = kap.progresTulis || [];
  if (!kap.progresLihat) { el.innerHTML = lockedPanel('Peran Anda tidak memantau progres atlet.'); return; }
  const S = App.prg26, semua = v.progres || [], atletSemua = is('ATLET') ? [] : prgAtletList();
  if (S.cabor && !atletSemua.some(a => a.Cabor === S.cabor)) S.cabor = '';
  const atlet = atletSemua.filter(a => !S.cabor || a.Cabor === S.cabor);                       // v2.10: saring per cabor
  if (!is('ATLET') && S.mode === 'rekap' && typeof prgRekap === 'function' && undBoleh()) { prgRekap(el, v); return; }
  if (is('ATLET')) S.atlet = App.user.IDAtlet;
  else if (!S.atlet || !atlet.some(a => a.ID === S.atlet)) S.atlet = (atlet.find(a => semua.some(r => r.IDAtlet === a.ID)) || atlet[0] || {}).ID || '';
  const rows = semua.filter(r => r.IDAtlet === S.atlet);
  const aspekAda = [...new Set(rows.map(r => r.Aspek))];
  if (S.aspek && aspekAda.indexOf(S.aspek) < 0) S.aspek = '';
  const ring = prgRingkas(rows.filter(r => !S.aspek || r.Aspek === S.aspek));
  if (!ring.some(r => r.k === S.ind)) S.ind = (ring.find(r => r.data.some(x => x.Nilai !== '')) || ring[0] || {}).k || '';
  const pilihan = ring.find(r => r.k === S.ind);
  const A = (v.aspek || {});
  const at = byId('atlet', S.atlet) || {};
  const entri = {}; rows.forEach(r => { (entri[r.IDEntri] = entri[r.IDEntri] || []).push(r); });
  const daftarEntri = Object.keys(entri).map(k => entri[k]).sort((a, b) => String(b[0].Tanggal).localeCompare(String(a[0].Tanggal)) || String(b[0].CreatedAt).localeCompare(String(a[0].CreatedAt)));
  el.innerHTML = pageHead('Pembinaan', is('ATLET') ? 'Progres Saya' : 'Kondisi & Progres Atlet',
    is('ATLET') ? 'Kondisi awal dan perkembangan fisik, teknik, taktik, dan mental Anda yang dicatat pelatih, S&C, dan psikolog.' : 'Catat kondisi awal, lalu pantau perkembangan fisik, teknik, taktik, dan mental setiap atlet dari waktu ke waktu.',
    (typeof prgUnduhTombol === 'function' ? prgUnduhTombol() : '') +
    (tulis.length && S.atlet ? '<button class="btn btn-outline-x" onclick="prgForm(\'AWAL\')"><i class="bi bi-flag"></i> Isi Kondisi Awal</button><button class="btn btn-orange" onclick="prgForm(\'PROGRES\')"><i class="bi bi-plus-lg"></i> Isi Progres</button>' : '')) +
    (is('ATLET') ? '' : '<div class="filter-bar mb-3">' + (typeof prgModeTombol === 'function' ? prgModeTombol() + prgCaborFilter(atletSemua) : '') +
      '<select class="form-select" style="max-width:360px" onchange="App.prg26.atlet=this.value;App.prg26.ind=\'\';renderSection(\'progres\')" aria-label="Pilih atlet">' +
      (typeof prgAtletOpsi === 'function' ? prgAtletOpsi(atlet, semua, S.atlet) : atlet.map(a => '<option value="' + a.ID + '"' + (a.ID === S.atlet ? ' selected' : '') + '>' + esc(a.Nama) + ' — ' + esc(a.Cabor) + '</option>').join('')) + '</select>' +
      (tulis.length ? '<span class="small text-muted">Peran Anda mengisi: ' + tulis.map(t => esc(A[t] || t)).join(', ') + '</span>' : '') + '</div>') +
    (!S.atlet ? emptyState('bi-people', 'Belum ada atlet', 'Atlet dalam cakupan Anda akan tampil di sini.') : !rows.length ? emptyState('bi-graph-up', 'Belum ada data untuk ' + (at.Nama || 'atlet ini'),
      tulis.length ? 'Mulai dengan "Isi Kondisi Awal" — hasil tes/penilaian pertama yang menjadi pembanding perkembangan.' : 'Data akan tampil setelah pelatih, S&C, atau psikolog mengisinya.') :
      '<div class="chips mb-3"><button class="chip-btn' + (!S.aspek ? ' active' : '') + '" onclick="App.prg26.aspek=\'\';renderSection(\'progres\')">Semua aspek</button>' +
      aspekAda.map(a => '<button class="chip-btn' + (S.aspek === a ? ' active' : '') + '" onclick="App.prg26.aspek=\'' + a + '\';App.prg26.ind=\'\';renderSection(\'progres\')">' + esc(A[a] || a) + '</button>').join('') + '</div>' +
      '<div class="row g-3"><div class="col-xl-7"><div class="card-x"><div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Indikator</th><th>Awal</th><th>Terakhir</th><th>Perubahan</th><th>Target</th></tr></thead><tbody>' +
      ring.map(r => '<tr class="clickable' + (r.k === S.ind ? ' prg-aktif' : '') + '" onclick="App.prg26.ind=\'' + r.k.replace(/'/g, '') + '\';renderSection(\'progres\')"><td data-label="Indikator"><b>' + esc(r.ind) + '</b><small class="d-block text-muted">' + esc(A[r.aspek] || r.aspek) + ' · ' + r.n + ' catatan</small></td>' +
        '<td data-label="Awal">' + prgNilai(r.awal) + '</td><td data-label="Terakhir">' + prgNilai(r.akhir) + '</td><td data-label="Perubahan">' + (prgDelta(r) || '<span class="text-muted small">-</span>') + '</td>' +
        '<td data-label="Target">' + (r.target !== '' ? esc(r.target) + ' ' + esc(r.satuan) + prgCapaian(r) : '<span class="text-muted small">-</span>') + '</td></tr>').join('') + '</tbody></table></div></div></div>' +
      '<div class="col-xl-5"><div class="card-x card-pad">' + (pilihan ? '<b class="d-block mb-1">' + esc(pilihan.ind) + '</b>' + prgGrafik(pilihan) +
        (pilihan.akhir.Catatan ? '<div class="small mt-2"><b>Catatan terakhir:</b> ' + esc(pilihan.akhir.Catatan) + '</div>' : '') : '') + '</div></div></div>' +
      '<h2 class="card-title-x mt-4 mb-2">Riwayat pengisian</h2><div class="d-grid gap-2">' + daftarEntri.map(e => {
        const r0 = e[0], milik = r0.IDPengisi === App.user.ID || is('SUPERADMIN');
        return '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-center"><b>' + fmtDate(r0.Tanggal, true) + '</b>' +
          pill(r0.Jenis === 'AWAL' ? 'p-navy' : 'p-info', r0.Jenis === 'AWAL' ? 'bi-flag' : 'bi-graph-up', r0.Jenis === 'AWAL' ? 'Kondisi awal' : 'Progres') + pill('p-mute', 'bi-tag', A[r0.Aspek] || r0.Aspek) +
          (r0.Akses === 'TERBATAS' ? pill('p-warn', 'bi-lock', 'Terbatas') : '') + '<span class="small text-muted">' + esc(r0.NamaPengisi) + ' (' + esc((App.data.roles || {})[r0.PeranPengisi] || r0.PeranPengisi) + ')</span>' +
          (milik ? '<span class="ms-auto d-flex gap-1"><button class="btn btn-sm btn-outline-x" onclick="prgForm(\'' + r0.Jenis + '\',\'' + r0.IDEntri + '\')"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-outline-x" onclick="prgHapus(\'' + r0.IDEntri + '\')"><i class="bi bi-trash"></i></button></span>' : '') + '</div>' +
          '<div class="prg-items">' + e.map(x => '<div><span>' + esc(x.Indikator) + '</span><b>' + (x.Nilai !== '' ? esc(x.Nilai) + ' ' + esc(x.Satuan) : '') + (x.Skor ? ' <span class="pill p-mute">skor ' + esc(x.Skor) + '/5</span>' : '') + '</b>' + (x.Catatan ? '<small>' + esc(x.Catatan) + '</small>' : '') + '</div>').join('') + '</div></div>';
      }).join('') + '</div>');
}
function prgNilai(x) { return '<b>' + (x.Nilai !== '' ? esc(x.Nilai) + ' <small>' + esc(x.Satuan) + '</small>' : x.Skor ? 'skor ' + esc(x.Skor) + '/5' : '-') + '</b><small class="d-block text-muted">' + fmtDate(x.Tanggal) + '</small>'; }
function prgBaris(x, i) {
  return '<div class="prg-row" data-i="' + i + '"><input class="form-control form-control-sm" list="prgSaran" data-f="Indikator" value="' + esc(x.Indikator || '') + '" placeholder="Indikator" aria-label="Indikator" onchange="prgIsiSaran(this)">' +
    '<input class="form-control form-control-sm" data-f="Nilai" value="' + esc(x.Nilai || '') + '" placeholder="Nilai" inputmode="decimal" aria-label="Nilai">' +
    '<input class="form-control form-control-sm" data-f="Satuan" value="' + esc(x.Satuan || '') + '" placeholder="Satuan" aria-label="Satuan">' +
    '<input class="form-control form-control-sm" data-f="Target" value="' + esc(x.Target || '') + '" placeholder="Target" inputmode="decimal" aria-label="Target">' +
    '<select class="form-select form-select-sm" data-f="Arah" aria-label="Arah"><option value="NAIK"' + (x.Arah !== 'TURUN' ? ' selected' : '') + '>↑ makin besar makin baik</option><option value="TURUN"' + (x.Arah === 'TURUN' ? ' selected' : '') + '>↓ makin kecil makin baik</option></select>' +
    '<select class="form-select form-select-sm" data-f="Skor" aria-label="Skor 1 sampai 5"><option value="">Skor —</option>' + [1, 2, 3, 4, 5].map(n => '<option' + (String(x.Skor) === String(n) ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
    '<input class="form-control form-control-sm prg-cat" data-f="Catatan" value="' + esc(x.Catatan || '') + '" placeholder="Catatan" aria-label="Catatan">' +
    '<button class="icon-btn" title="Hapus baris" onclick="this.closest(\'.prg-row\').remove()"><i class="bi bi-x"></i></button></div>';
}
function prgIsiSaran(inp) {
  const asp = $('#prgAspek').value, s = (PRG_SARAN[asp] || []).find(x => x[0].toLowerCase() === inp.value.trim().toLowerCase());
  if (!s) return;
  const row = inp.closest('.prg-row');
  if (!row.querySelector('[data-f=Satuan]').value) row.querySelector('[data-f=Satuan]').value = s[1];
  row.querySelector('[data-f=Arah]').value = s[2];
}
function prgForm(jenis, idEntri) {
  const v = V26(), tulis = v.kap.progresTulis || [], A = v.aspek || {}, S = App.prg26;
  const lama = idEntri ? (v.progres || []).filter(r => r.IDEntri === idEntri) : [];
  const aspek = lama.length ? lama[0].Aspek : (S.aspek && tulis.indexOf(S.aspek) > -1 ? S.aspek : tulis[0]);
  const at = byId('atlet', S.atlet) || {};
  let baris = lama.length ? lama : [];
  if (!baris.length && jenis === 'PROGRES') {
    const awal = (v.progres || []).filter(r => r.IDAtlet === S.atlet && r.Aspek === aspek);
    const unik = {}; awal.forEach(r => { unik[r.Indikator.toLowerCase()] = { Indikator: r.Indikator, Satuan: r.Satuan, Target: r.Target, Arah: r.Arah }; });
    baris = Object.keys(unik).map(k => unik[k]);
  }
  if (!baris.length) baris = (PRG_SARAN[aspek] || []).slice(0, 3).map(s => ({ Indikator: s[0], Satuan: s[1], Arah: s[2] }));
  openModal((jenis === 'AWAL' ? 'Kondisi awal' : 'Progres') + ' — ' + (at.Nama || ''), '<div class="row g-2 mb-2">' +
    '<div class="col-sm-4"><label class="form-label" for="prgAspek">Aspek</label><select class="form-select" id="prgAspek" onchange="prgGantiAspek()"' + (lama.length ? ' disabled' : '') + '>' + tulis.map(a => '<option value="' + a + '"' + (a === aspek ? ' selected' : '') + '>' + esc(A[a] || a) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-4"><label class="form-label" for="prgTgl">Tanggal pengukuran</label><input type="date" class="form-control" id="prgTgl" max="' + todayISO() + '" value="' + esc(lama.length ? lama[0].Tanggal : todayISO()) + '"></div>' +
    '<div class="col-sm-4"><label class="form-label" for="prgAkses">Yang boleh melihat</label><select class="form-select" id="prgAkses"><option value="UMUM">Tim & atlet</option><option value="TERBATAS"' + ((lama.length ? lama[0].Akses : aspek === 'MENTAL' ? 'TERBATAS' : '') === 'TERBATAS' ? ' selected' : '') + '>Terbatas (psikolog, dokter, pengisi)</option></select></div></div>' +
    '<div class="label-sm mb-1">Indikator — isi nilai angka dan/atau skor 1–5 (1 sangat kurang · 5 sangat baik)</div><div id="prgRows">' + baris.map(prgBaris).join('') + '</div>' +
    '<button class="btn btn-link btn-sm px-0" onclick="$(\'#prgRows\').insertAdjacentHTML(\'beforeend\', prgBaris({}, Date.now()))"><i class="bi bi-plus"></i> Tambah indikator</button>' +
    '<datalist id="prgSaran">' + (PRG_SARAN[aspek] || []).map(s => '<option value="' + esc(s[0]) + '">').join('') + '</datalist>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnPrg">Simpan</button>', 'xl');
  $('#btnPrg').onclick = function () {
    const items = $$('#prgRows .prg-row').map(r => { const o = {}; r.querySelectorAll('[data-f]').forEach(x => o[x.getAttribute('data-f')] = x.value); return o; });
    btnBusy(this, true, 'Menyimpan…');
    apiT('simpanProgres', { IDEntri: idEntri || '', IDAtlet: S.atlet, Jenis: jenis, Aspek: $('#prgAspek').value, Tanggal: $('#prgTgl').value, Akses: $('#prgAkses').value, items: items })
      .then(r => { closeModal(); showToast('Tersimpan', r.message, 'success'); App.prg26.aspek = ''; return refreshData(false); })
      .catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function prgGantiAspek() {
  const a = $('#prgAspek').value;
  $('#prgSaran').innerHTML = (PRG_SARAN[a] || []).map(s => '<option value="' + esc(s[0]) + '">').join('');
  if (a === 'MENTAL') $('#prgAkses').value = 'TERBATAS';
  const kosong = $$('#prgRows .prg-row').every(r => !r.querySelector('[data-f=Nilai]').value && !r.querySelector('[data-f=Skor]').value);
  if (kosong) $('#prgRows').innerHTML = (PRG_SARAN[a] || []).slice(0, 3).map((s, i) => prgBaris({ Indikator: s[0], Satuan: s[1], Arah: s[2] }, i)).join('');
}
function prgHapus(id) {
  confirmModal('Hapus entri?', 'Semua indikator pada entri ini dihapus.', 'Hapus', () =>
    apiT('hapusProgres', id).then(r => { showToast('Terhapus', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger')));
}

// ════════════════════════════════════════════════════════════
// 4) FITUR SETIAP AKUN (Super Admin hanya terlihat oleh Super Admin)
// ════════════════════════════════════════════════════════════
const FA_PERAN = [
  ['ATLET', 'Atlet', 'Atlet binaan PPLM DKI Jakarta.', 'Daftar sendiri, disetujui admin'],
  ['PELATIH', 'Pelatih / Admin Cabor', 'Pelatih yang memantau atlet satu cabang olahraga.', 'Daftar sendiri, disetujui admin'],
  ['DOKTER', 'Dokter', 'Dokter tim: pemeriksaan, kelaikan, surat sehat, instruksi tindakan.', 'Daftar sendiri, disetujui admin'],
  ['FISIOTERAPIS', 'Fisioterapis', 'Terapi, rehabilitasi, dan jadwal fisioterapi.', 'Daftar sendiri, disetujui admin'],
  ['MASSEUR', 'Masseur', 'Massage dan recovery atlet.', 'Daftar sendiri, disetujui admin'],
  ['PSIKOLOG', 'Psikolog', 'Asesmen psikologi, tes diawasi, dan pendampingan mental.', 'Daftar sendiri, disetujui admin'],
  ['SC', 'Strength & Conditioning', 'Pelatih fisik: tes kebugaran dan progres fisik.', 'Daftar sendiri, disetujui admin'],
  ['MONITORING', 'Tim Monitoring', 'Memantau kehadiran, layanan medis, dan pembinaan.', 'Daftar sendiri, disetujui admin'],
  ['KOORDINATOR', 'Koordinator Manajemen', 'Mengelola operasional, izin, dan pembinaan.', 'Dibuatkan admin'],
  ['PENDUKUNG', 'Tenaga Pendukung', 'Staf pendukung lapangan.', 'Daftar sendiri, disetujui admin'],
  ['PIMPINAN', 'Pimpinan / Manajemen', 'Melihat ringkasan eksekutif dan laporan.', 'Dibuatkan admin'],
  ['DINAS', 'Pemangku Program (Dinas)', 'Memantau capaian program.', 'Dibuatkan admin'],
  ['PENGAWAS', 'Pengawas / Admin Ops', 'Mengawasi operasional harian.', 'Dibuatkan admin'],
  ['KEUANGAN', 'Keuangan', 'Verifikasi rekening dan berkas keuangan.', 'Dibuatkan admin'],
  ['ALUMNI', 'Alumni Atlet', 'Atlet yang sudah promosi/lulus; mengisi tracer study.', 'Otomatis saat atlet keluar pembinaan'],
  ['SUPERADMIN', 'Super Admin', 'Pengelola penuh sistem PPLM.', 'Dibuat saat pemasangan']
];
const FA_DESK = {
  dashboard: 'Ringkasan hari ini sesuai peran', presensi: 'Absen masuk/pulang dengan wajah + lokasi', layanan: 'Absen saat menerima/mendampingi layanan medis', riwayat: 'Riwayat presensi & logbook',
  izin: 'Ajukan izin/sakit dengan bukti', rekam: 'Riwayat pemeriksaan, tanda vital, InBody', tes: 'Kuesioner psikologi berskala', grafik: 'Grafik hasil psikologi', jfisio: 'Jadwal piket fisioterapi & medis',
  tracer: 'Isi tracer study alumni', biodata: 'Data diri, kontak darurat, berkas', panduan: 'Tutorial penggunaan', monitor: 'Kehadiran real-time', rekapPres: 'Rekap presensi per periode',
  antrean: 'Antrean & kehadiran layanan medis', izinadmin: 'Setujui/tolak izin', logadmin: 'Logbook kunjungan tim', atlet: 'Profil atlet 360°', laporan: 'Laporan & ekspor',
  tesKes: 'Tes kesehatan & kebugaran', tracerAdmin: 'Data tracer study', notifikasi: 'Kotak notifikasi', soap: 'Pemeriksaan SOAP & surat sehat', terapi: 'Sesi terapi & body map',
  psikologi: 'Asesmen psikologi & instrumen', inventaris: 'Stok obat & alat di posko', jadwal: 'Jadwal piket', absensi: 'Rekap kunjungan layanan', logbook: 'Catat kegiatan lapangan',
  verifikasi: 'Verifikasi biodata/rekening', impor: 'Impor data massal', akun: 'Kelola akun & peran', aksesAkun: 'Atur akses modul per akun', venue: 'Lokasi latihan & geofence',
  broadcast: 'Kirim info ke pelatih', arsip: 'Arsip & jejak audit', logowner: 'Log pengembang', pengaturan: 'Identitas & aturan institusi', instruksi: 'Instruksi tindakan dokter & evaluasi',
  pasang: 'Pasang SI PPLM di HP/komputer', persetujuan: 'Setujui akun baru', statusAtlet: 'Promosi, degradasi & riwayat atlet', soapTw: 'Pemeriksaan triwulan', cabor: 'Data cabang olahraga',
  dbfs: 'Alamat aplikasi, impor, database', psiTes: 'Susun tes teks/gambar, awasi dengan alarm, nilai hasil', psiUjian: 'Kerjakan tes daring yang diawasi psikolog',
  ajuLayanan: 'Pengajuan layanan medis pelatih → keputusan tim medis → hasil', progres: 'Kondisi awal & perkembangan fisik, teknik, mental', fiturAkun: 'Daftar fitur setiap jenis akun'
};
function faFitur(r) {
  const l = (MENU2[r] || MENU[r] || []).filter(m => m[0] !== 'fiturAkun' && (m[0] !== 'dbfs' || r === 'SUPERADMIN'));
  const out = []; let grup = '';
  l.forEach(m => { if (m[0] === '-') { grup = m[2]; return; } out.push({ k: m[0], i: m[1], t: m[2], g: grup }); });
  return out;
}
function faKartu(p, ringkas) {
  const f = faFitur(p[0]);
  return '<div class="card-x card-pad fa-card"><div class="d-flex gap-2 align-items-start"><span class="fa-ico"><i class="bi ' + (p[0] === 'ATLET' ? 'bi-person-arms-up' : p[0] === 'PELATIH' ? 'bi-whistle' : /DOKTER|FISIO|MASSEUR/.test(p[0]) ? 'bi-heart-pulse' : p[0] === 'PSIKOLOG' ? 'bi-chat-heart' : p[0] === 'SUPERADMIN' ? 'bi-shield-lock' : 'bi-person-badge') + '"></i></span>' +
    '<div class="min-w-0"><h3 class="card-title-x mb-0">' + esc(p[1]) + '</h3><p class="small text-muted mb-1">' + esc(p[2]) + '</p><span class="pill p-mute"><i class="bi bi-person-plus"></i>' + esc(p[3]) + '</span></div></div>' +
    '<ul class="fa-list">' + f.map(x => '<li><i class="bi ' + esc(x.i) + '"></i><div><b>' + esc(x.t) + '</b>' + (ringkas ? '' : '<small>' + esc(FA_DESK[x.k] || '') + '</small>') + '</div></li>').join('') + '</ul></div>';
}
function renderFiturAkun(el) {
  const peran = FA_PERAN.filter(p => p[0] !== 'SUPERADMIN' || is('SUPERADMIN'));
  App.ui.faPeran = App.ui.faPeran && peran.some(p => p[0] === App.ui.faPeran) ? App.ui.faPeran : (peran.find(p => p[0] === role()) || peran[0])[0];
  const p = peran.find(x => x[0] === App.ui.faPeran);
  el.innerHTML = pageHead('Bantuan', 'Fitur Setiap Akun', 'Daftar menu dan fitur yang didapat setiap jenis akun di SI PPLM. Pilih jenis akun untuk melihat rinciannya.') +
    '<div class="chips mb-3">' + peran.map(x => '<button class="chip-btn' + (x[0] === App.ui.faPeran ? ' active' : '') + '" onclick="App.ui.faPeran=\'' + x[0] + '\';renderSection(\'fiturAkun\')">' + esc(x[1]) + (x[0] === role() ? ' · Anda' : '') + '</button>').join('') + '</div>' +
    faKartu(p, false) +
    '<div class="notice notice-info small mt-3 mb-0"><i class="bi bi-info-circle"></i><div>Menu yang tampil dapat berbeda bila modul dinonaktifkan pengelola. Cara membuat akun: lihat <b>Panduan → Membuat Akun & Masuk</b>.</div></div>';
}
// Kartu fitur pada formulir pendaftaran
const _regPeran26 = onRegPeranChange;
window.onRegPeranChange = function () {
  _regPeran26();
  const v = $('#regPeran').value;
  let box = $('#regFiturBox');
  if (!box) { box = document.createElement('div'); box.id = 'regFiturBox'; box.className = 'mb-2'; const w = $('#regPeran').closest('.row'); if (w && w.parentNode) w.parentNode.insertBefore(box, w.nextSibling); }
  const p = FA_PERAN.find(x => x[0] === v && x[0] !== 'SUPERADMIN');
  box.innerHTML = p ? '<details class="reg-fitur" open><summary><i class="bi bi-grid-3x3-gap"></i> Fitur akun ' + esc(p[1]) + '</summary>' + faKartu(p, true) + '</details>' : '';
};

// ════════════════════════════════════════════════════════════
// 5) PANDUAN: tutorial baru + video atlet & pelatih
// ════════════════════════════════════════════════════════════
(function panduan26() {
  const tambah = (k, langkah) => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(langkah); };
  tambah('AKUN', [
    ['Lihat fitur sebelum mendaftar', 'Di formulir <b>Daftar</b>, setelah memilih <b>Daftar Sebagai</b>, kotak <b>Fitur akun</b> menampilkan menu yang akan Anda dapatkan.'],
    ['Akun dibuatkan pengelola', 'Koordinator, pimpinan, dinas, pengawas, dan keuangan dibuatkan akunnya oleh pengelola. Kata sandi sementara dikirim ke email; ganti saat masuk pertama.']]);
  tambah('ATLET', [
    ['Tes Diawasi Psikolog', '<b>Tes Diawasi Psikolog</b> → pilih tes → baca aturan → centang → <b>Mulai sekarang</b>. Kerjakan di layar penuh sampai <b>Kirim jawaban</b>. Keluar halaman, pindah aplikasi, atau tangkapan layar membunyikan alarm dan tercatat.'],
    ['Pengajuan dari Pelatih', '<b>Pengajuan dari Pelatih</b>: layanan medis yang diajukan pelatih untuk Anda, jadwal yang ditetapkan tim medis, dan hasilnya. Saat datang ke posko, lakukan <b>Presensi Layanan Medis</b> agar kehadiran terhubung otomatis.'],
    ['Progres Saya', '<b>Progres Saya</b>: kondisi awal dan perkembangan fisik, teknik, taktik, dan mental yang dicatat pelatih, S&C, dan psikolog, lengkap dengan grafik.']]);
  tambah('PELATIH', [
    ['Ajukan layanan medis', '<b>Pengajuan Layanan Medis</b> → <b>Ajukan Layanan</b> → pilih atlet, jenis layanan, keluhan, urgensi, tanggal → <b>Kirim pengajuan</b>. Tim medis menyetujui (dengan jadwal) atau menolak; Anda dan atlet mendapat email.'],
    ['Pantau kehadiran & hasil', 'Setelah atlet presensi layanan, kartu pengajuan menampilkan <b>Atlet hadir</b> beserta jamnya. Setelah layanan, tim medis menulis <b>Hasil untuk pelatih</b> dan rekomendasi latihan (penuh/terbatas/istirahat).'],
    ['Kondisi awal & progres teknik', '<b>Kondisi & Progres Atlet</b> → pilih atlet → <b>Isi Kondisi Awal</b> (pertama kali) lalu <b>Isi Progres</b> berkala untuk aspek teknik, taktik, dan fisik. Grafik menunjukkan perubahan terhadap target.'],
    ['Tes Diawasi Psikolog', 'Bila psikolog membuka tes untuk pelatih, kerjakan di <b>Tes Diawasi Psikolog</b>. Bagian bawahnya menampilkan status tes atlet cabor Anda dan hasil yang dibagikan psikolog.']]);
  tambah('PSIKOLOG', [
    ['Susun tes dinamis', '<b>Tes Psikologi Dinamis</b> → <b>Buat Tes Baru</b>: isi judul, peserta (atlet/pelatih), durasi, jadwal, dan batas pelanggaran. Tambah soal: pilihan ganda, skala, isian, esai, atau stimulus gambar. Setiap soal/pilihan bisa diberi gambar dan skor.'],
    ['Pratinjau & buka', 'Tekan <b>Pratinjau</b> untuk melihat tampilan peserta, lalu <b>Simpan & Buka</b>. Peserta sesuai sasaran mendapat email. Soal terkunci setelah ada peserta; gunakan <b>Duplikat</b> untuk versi baru.'],
    ['Awasi secara langsung', 'Tab <b>Pengawasan Langsung</b> → <b>Aktifkan suara alarm</b>. Daftar peserta diperbarui tiap 4 detik. Saat peserta keluar halaman/pindah aplikasi/tangkapan layar, alarm berbunyi dan nama muncul di kolom peringatan. Tindakan: <b>Kunci</b>, <b>Izinkan lanjut</b>, <b>Akhiri</b>, atau <b>Ulangi</b>.'],
    ['Nilai & bagikan', 'Tab <b>Hasil & Penilaian</b> → <b>Buka</b> peserta: lihat jawaban, skor otomatis, catatan pengawasan, beri skor esai, kesimpulan, interpretasi, lalu pilih dibagikan ke peserta atau peserta & pelatih. <b>Unduh CSV</b> untuk olah data.'],
    ['Progres mental', '<b>Kondisi & Progres Atlet</b> → aspek <b>Mental</b> (otomatis Terbatas: hanya psikolog, dokter, dan pengisi).'],
    ['Pengajuan konsultasi', '<b>Pengajuan dari Pelatih</b> berjenis Konsultasi Psikologi ditinjau oleh psikolog: setujui dengan jadwal atau tolak, lalu catat hasil untuk pelatih.']]);
  tambah('SC', [['Kondisi awal & progres fisik', '<b>Kondisi & Progres Atlet</b> → pilih atlet → <b>Isi Kondisi Awal</b> lalu <b>Isi Progres</b> untuk aspek fisik/antropometri (VO2Max, sprint, kekuatan, komposisi tubuh). Isi target agar capaian (%) terlihat.']]);
  ['DOKTER', 'FISIOTERAPIS', 'MASSEUR'].forEach(k => tambah(k, [
    ['Pengajuan dari pelatih', '<b>Pengajuan dari Pelatih</b> → tab <b>Perlu ditinjau</b> → <b>Setujui & jadwalkan</b> (tanggal, jam, petugas) atau <b>Tolak</b> dengan alasan. Pelatih dan atlet mendapat email.'],
    ['Catat hasil untuk pelatih', 'Saat atlet presensi layanan, status berubah <b>Atlet hadir</b>. Setelah dilayani → <b>Catat hasil untuk pelatih</b>: ringkasan, rekomendasi latihan, kontrol ulang. Tidak datang? pilih <b>Tidak hadir</b>.']]));
  ['MONITORING', 'KOORDINATOR'].forEach(k => tambah(k, [['Pengajuan & progres', '<b>Pengajuan Layanan</b> menampilkan semua pengajuan pelatih dan statusnya (tanpa keluhan medis). <b>Kondisi & Progres Atlet</b> menampilkan perkembangan setiap atlet.']]));
  const urutan = Object.keys(PANDUAN23), salin = {};
  urutan.forEach(k => { salin[k] = PANDUAN23[k]; delete PANDUAN23[k]; });
  urutan.forEach(k => {
    PANDUAN23[k] = salin[k];
    if (k === 'AKUN') PANDUAN23.ABSEN = { t: 'Absensi (Presensi)', i: 'bi-person-bounding-box', untuk: '*', s: [
      ['Siapkan sekali', 'Ketuk tombol oranye <b>Absen</b> di tengah bilah bawah (atau menu <b>Presensi</b>). Izinkan <b>kamera</b> dan <b>lokasi</b> saat diminta, lalu tekan <b>Rekam Wajah Acuan</b>. Kamera terbuka satu layar penuh; ketuk tombol bulat dan 3 foto diambil otomatis. Cari tempat terang, wajah menghadap kamera, tanpa masker.'],
      ['Absen masuk', 'Sampai di lokasi latihan → ketuk <b>Absen</b>. Menjelang jam latihan, kamera layar penuh langsung terbuka (di luar itu tekan <b>Absen Masuk</b>) → hadapkan wajah ke oval sampai lingkaran tombol berwarna hijau → ketuk tombol bulat. Layar konfirmasi menampilkan jam masuk dan status (tepat waktu/terlambat/ditinjau).'],
      ['Absen pulang', 'Selesai latihan → ketuk <b>Absen</b> → <b>Absen Pulang</b> → ketuk tombol bulat di kamera. Lupa absen pulang? Ajukan koreksi lewat admin/monitoring.'],
      ['Pengingat absen', 'Di halaman <b>Absen</b> tekan <b>Nyalakan</b> pada kartu <b>Pengingat absen</b> → <b>Izinkan</b>. Notifikasi muncul menjelang jam masuk dan saat jam pulang Anda, walau aplikasi ditutup. Di iPhone, tambahkan dulu SI PPLM ke Layar Utama lewat Safari lalu buka dari ikonnya.'],
      ['Presensi layanan medis', 'Datang ke dokter/fisioterapi/masseur/psikolog → <b>Presensi Layanan Medis</b> → pilih jenis layanan dan petugas → <b>Presensi & Masuk Antrean</b>. Pelatih/monitoring yang mendampingi memilih <b>Dampingi</b>.'],
      ['Sinyal hilang', 'Presensi tetap tersimpan di HP (label <b>Offline</b> / <b>menunggu kirim</b>) dan terkirim otomatis saat sinyal kembali. Jangan hapus data situs sebelum terkirim.'],
      ['Kamera atau lokasi tidak bisa', 'Tutup kamera, lalu ketuk label lokasi/wajah di halaman Absen untuk melihat penyebab dan cara mengizinkan kamera & lokasi di Android (Chrome) maupun iPhone (Safari).'],
      ['Ditandai perlu ditinjau', 'Bila wajah kurang jelas atau lokasi di luar area, presensi tetap tercatat dengan label <b>Perlu ditinjau</b>; admin/monitoring memvalidasi. Lihat alasannya di <b>Riwayat</b>.'],
      ['Izin & sakit', 'Tidak bisa hadir → <b>Izin & Sakit</b> → pilih jenis, tanggal, alasan, unggah surat dokter bila sakit → <b>Kirim</b>.'],
      ['Riwayat', '<b>Riwayat</b> menampilkan semua presensi, jam, lokasi, dan status validasi per bulan.']] };
  });
})();
const _renderPanduan26 = renderPanduan;
window.renderPanduan = function (el) {
  _renderPanduan26(el);
  const vid = [];
  if (is('ATLET', 'SUPERADMIN')) vid.push(['video/panduan-atlet.mp4', 'Video panduan atlet', 'Presensi latihan & layanan medis, tes diawasi, pengajuan dari pelatih, dan progres.']);
  if (is('PELATIH', 'SUPERADMIN')) vid.push(['video/panduan-pelatih.mp4', 'Video panduan pelatih', 'Ajukan layanan medis, pantau hasil & kehadiran atlet, dan isi progres atlet.']);
  if (!vid.length) return;
  const box = document.createElement('div');
  box.className = 'card-x card-pad mb-3';
  box.innerHTML = '<b class="d-block mb-2"><i class="bi bi-play-btn text-danger"></i> Video panduan</b><div class="grid-2">' + vid.map(x => '<div><video class="vid-panduan" controls preload="none" playsinline poster="' + x[0].replace('.mp4', '.jpg') + '" src="' + x[0] + '"></video>' +
    '<b class="d-block mt-1">' + esc(x[1]) + '</b><small class="text-muted">' + esc(x[2]) + '</small></div>').join('') + '</div>';
  const h = $('.page-head', el); if (h && h.parentNode) h.parentNode.insertBefore(box, h.nextSibling);
};
RENDERERS.panduan = window.renderPanduan;

// ════════════════════════════════════════════════════════════
// v2.6.1 — ABSENSI RAMAH HP
// Satu layar: jam & sesi → cek lokasi/koneksi/wajah → kamera → SATU tombol besar (Absen Masuk / Absen Pulang)
// yang selalu terlihat di atas bilah bawah. Hasil tampil sebagai layar konfirmasi besar + getar.
// ════════════════════════════════════════════════════════════
function absJarak(d) { return d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'; }
function absGeoInfo() {
  const p = Geo.pos, cfg = V2().presensiCfg || {};
  const tolak = /ditolak/i.test(Geo.err || '');
  if (!p) return { st: tolak ? 'bad' : 'wait', teks: tolak ? 'Lokasi ditolak' : 'Mencari lokasi…', tolak: tolak };
  const n = nearestVenue(p.latitude, p.longitude);
  if (!n) return { st: 'warn', teks: 'Venue belum ada' };
  const rad = Number(n.v.Radius || cfg.radius || 150), dalam = n.d <= rad + Math.min(p.accuracy || 0, 50);
  const o = { venue: n.v.Nama, d: n.d, rad: rad, akurasi: Math.round(p.accuracy || 0), dalam: dalam };
  if (cfg.geofence === false) return Object.assign(o, { st: 'ok', teks: 'Lokasi terbaca' });
  return Object.assign(o, { st: dalam ? 'ok' : 'bad', teks: dalam ? 'Di area venue' : 'Di luar area' });
}
function absChipsHTML() {
  const g = absGeoInfo(), on = navigator.onLine, q = antrean().length, w = V2().wajahSaya, cfg = V2().presensiCfg || {};
  const ck = (st, ic, t, topik, lbl, ikonSaja) => '<button type="button" class="abs-ck ' + st + (ikonSaja ? ' ikon' : '') + '" onclick="absBantuan(\'' + topik + '\')" aria-label="' + esc(lbl) + '">' +
    '<i class="bi ' + ic + '"></i>' + (ikonSaja ? '' : '<span>' + esc(t) + '</span>') + '</button>';
  return ck(g.st, g.st === 'ok' ? 'bi-geo-alt-fill' : g.st === 'wait' ? 'bi-hourglass-split' : 'bi-geo-alt', g.teks, 'lokasi', 'Lokasi: ' + g.teks + '. Ketuk untuk detail.') +
    (cfg.wajah && subOk('sub.wajah') ? ck(w === 'AKTIF' ? 'ok' : w === 'MENUNGGU' ? 'wait' : 'warn', w === 'AKTIF' ? 'bi-person-check-fill' : 'bi-person-bounding-box',
      w === 'AKTIF' ? 'Wajah acuan' : w === 'MENUNGGU' ? 'Wajah ditinjau' : 'Wajah belum', 'wajah', 'Wajah acuan: ' + (w || 'belum ada') + '. Ketuk untuk detail.') : '') +
    ck(on ? (q ? 'warn' : 'ok') : 'warn', on ? (q ? 'bi-cloud-upload' : 'bi-wifi') : 'bi-wifi-off', on ? (q ? q + ' menunggu kirim' : 'Online') : 'Offline', 'sinyal',
      on ? (q ? q + ' presensi menunggu dikirim' : 'Koneksi online') : 'Offline — presensi disimpan di HP', true);
}
function absState() {
  const cfg = V2().presensiCfg || {}, r = presSesi(App.ui.sesi), w = V2().wajahSaya;
  const rekam = cfg.wajah && subOk('sub.wajah') && w !== 'AKTIF' && w !== 'MENUNGGU';
  if (r && r.JamPulang) return { k: 'selesai', r: r };
  if (r && r.JamMasuk) return { k: 'pulang', r: r };
  if (rekam && !App.ui.absLewatWajah) return { k: 'wajah', r: r };
  return { k: 'masuk', r: r };
}
function absJamSesi(s) { const c = V2().presensiCfg || {}; return s === 'PAGI' ? (c.jamMulaiPagi || '07:00') : (c.jamMulaiSore || '15:00'); }
function absTelat() {
  const c = V2().presensiCfg || {}, j = absJamSesi(App.ui.sesi).split(':').map(Number), d = new Date();
  return d.getHours() * 60 + d.getMinutes() > j[0] * 60 + (j[1] || 0) + Number(c.toleransiMenit || 15);
}
function absDockHTML(st) {
  const r = st.r, s = App.ui.sesi, nm = s === 'PAGI' ? 'Pagi' : 'Sore', c = V2().presensiCfg || {};
  let ket, btn, sub = '';
  if (st.k === 'wajah') {
    ket = 'Langkah pertama · sekali saja · 3 foto otomatis';
    btn = '<button class="btn btn-navy btn-xl abs-btn" id="btnAbsen" onclick="daftarWajahSaya(this)"><i class="bi bi-person-bounding-box"></i> Rekam Wajah Acuan</button>';
    sub = '<button type="button" class="btn btn-link abs-link" onclick="App.ui.absLewatWajah=1;renderSection(\'presensi\')">Absen dulu tanpa wajah acuan (ditinjau pengawas)</button>';
  } else if (st.k === 'selesai') {
    ket = 'Sesi ' + nm + ' sudah lengkap';
    btn = '<button class="btn btn-outline-x btn-xl abs-btn" onclick="navigateTo(\'riwayat\')"><i class="bi bi-clock-history"></i> Lihat Riwayat Presensi</button>';
  } else if (st.k === 'pulang') {
    ket = 'Masuk ' + jam5(r.JamMasuk) + (r.Terlambat === 'YA' ? ' · terlambat' : '') + (r._pending === 'antre' ? ' · tersimpan di HP, menunggu sinyal' : '') + ' — tekan saat selesai latihan';
    btn = '<button class="btn btn-navy btn-xl abs-btn" id="btnAbsen" onclick="kirimPresensi(\'PULANG\', this)"><i class="bi bi-box-arrow-right"></i> Absen Pulang</button>';
  } else {
    ket = 'Sesi ' + nm + ' mulai ' + absJamSesi(s) + ' WIB · toleransi ' + (c.toleransiMenit || 15) + ' menit';
    btn = '<button class="btn btn-orange btn-xl abs-btn" id="btnAbsen" onclick="kirimPresensi(\'MASUK\', this)"><i class="bi bi-box-arrow-in-right"></i> Absen Masuk</button>';
  }
  return '<div class="abs-ket" id="absKet">' + esc(ket) + '</div>' + btn + '<div class="abs-warn" id="absWarn" role="status"></div>' + sub;
}
function absSelesaiHTML(r) {
  return '<div class="abs-selesai"><div class="ic"><i class="bi bi-check2-circle"></i></div><b>Presensi sesi ' + (r.Sesi === 'PAGI' ? 'pagi' : 'sore') + ' selesai</b>' +
    '<div class="abs-tl"><div><small>Masuk</small><b>' + jam5(r.JamMasuk) + '</b></div><i class="bi bi-arrow-right"></i><div><small>Pulang</small><b>' + jam5(r.JamPulang) + '</b></div></div>' +
    '<small class="text-muted">Terima kasih, presensi Anda sudah lengkap.</small></div>';
}
function absPeringatan() {
  const el = $('#absWarn'); if (!el) return;
  const st = absState();
  if (st.k !== 'masuk' && st.k !== 'pulang') { el.innerHTML = ''; return; }
  const g = absGeoInfo(), m = [];
  if (g.st === 'bad' && g.d != null) m.push('Anda ' + absJarak(g.d) + ' dari ' + g.venue + ' (di luar area). Absen tetap tercatat, tetapi ditinjau pengawas.');
  else if (g.tolak) m.push('Izin lokasi ditolak. Absen tetap tercatat, tetapi ditinjau pengawas.');
  if (st.k === 'masuk' && absTelat()) m.push('Sudah lewat batas toleransi — absen tercatat terlambat.');
  if (!navigator.onLine) m.push('Sedang offline — absen disimpan di HP dan terkirim otomatis saat ada sinyal.');
  else if (antrean().length) m.push(antrean().length + ' data presensi masih di HP dan sedang menunggu dikirim.');
  el.innerHTML = m.map(x => '<div><i class="bi bi-exclamation-triangle"></i> ' + esc(x) + '</div>').join('');
}
function absGeo() { const c = $('#absCek'); if (c) c.innerHTML = absChipsHTML(); absPeringatan(); }
/** Sesi yang dibuka pertama kali: sesi yang sudah masuk tapi belum pulang didahulukan selama sesi berikutnya belum dekat. */
function absSesiAwal() {
  const s = sesiSekarang(), p = presSesi('PAGI');
  if (s === 'SORE' && p && p.JamMasuk && !p.JamPulang && !presSesi('SORE')) {
    const j = pgSlot('SORE');
    if (pgJenis() === 'KERJA' || !j || pgMenit(nowTime()) < pgMenit(j.mulai) - 60) return 'PAGI';
  }
  return s;
}
/** Kartu tengah halaman Absen: jadwal sesi & catatan jam. Diketuk = buka kamera. */
function absKartuHTML(st) {
  const r = st.r || {}, j = pgSlot(App.ui.sesi), nm = pgJenis() === 'KERJA' ? 'Jam kerja' : 'Latihan ' + (App.ui.sesi === 'PAGI' ? 'pagi' : 'sore'), jam = x => String(x).replace(':', '.');
  const isi = st.k === 'wajah' ? ['bi-person-bounding-box', 'Rekam wajah acuan', 'Kamera terbuka satu layar penuh'] : st.k === 'pulang' ? ['bi-camera-fill', 'Buka kamera untuk absen pulang', 'Sudah masuk pukul ' + jam(jam5(r.JamMasuk))] : ['bi-camera-fill', 'Buka kamera untuk absen masuk', 'Kamera terbuka satu layar penuh'];
  return '<button type="button" class="abs-buka" onclick="' + (st.k === 'wajah' ? 'daftarWajahSaya()' : 'kirimPresensi(\'' + (st.k === 'pulang' ? 'PULANG' : 'MASUK') + '\')') + '"><span class="abs-buka-ic"><i class="bi ' + isi[0] + '"></i></span><b>' + isi[1] + '</b><small>' + isi[2] + '</small>' +
    '<span class="abs-buka-jam">' + (j ? '<span><small>' + nm + '</small><b>' + jam(j.mulai) + '–' + jam(j.selesai) + '</b></span>' : pgJadwal() ? '<span><small>' + nm + '</small><b>Libur</b></span>' : '') +
    '<span><small>Masuk</small><b>' + (r.JamMasuk ? jam(jam5(r.JamMasuk)) : '—') + '</b></span><span><small>Pulang</small><b>—</b></span></span></button>';
}
function absSesi(x) { App.ui.sesi = x; renderSection('presensi'); }

RENDERERS.presensi = window.renderPresensi = function (el) {
  if (!a2().presSelf) { el.innerHTML = emptyState('bi-person-x', 'Presensi tidak berlaku', 'Peran Anda tidak melakukan presensi harian.'); return; }
  const cfg = V2().presensiCfg || {};
  App.ui.sesi = App.ui.sesi || absSesiAwal();
  const st = absState(), r = st.r, w = V2().wajahSaya, d = new Date();
  el.innerHTML = '<div class="absen">' +
    '<div class="d-none d-lg-block">' + pageHead('Presensi', 'Presensi Harian', '') + '</div>' +
    '<div class="abs-top"><div class="min-w-0"><div class="abs-hari">' + esc(HARI[d.getDay()]) + ', ' + fmtDate(todayISO(), true) + '</div>' +
    '<div class="abs-jam" id="presClock">' + nowTime() + '<small>:' + pad(d.getSeconds()) + '</small></div></div>' +
    '<div class="abs-sesi" role="tablist" aria-label="Pilih sesi">' + ['PAGI', 'SORE'].map(x => { const rx = presSesi(x);
      return '<button type="button" role="tab" aria-selected="' + (x === App.ui.sesi) + '" class="' + (x === App.ui.sesi ? 'active' : '') + '" onclick="absSesi(\'' + x + '\')">' + (x === 'PAGI' ? 'Pagi' : 'Sore') +
        '<small>' + esc(absJamSesi(x)) + '</small>' + (rx && rx.JamPulang ? '<i class="bi bi-check-circle-fill" aria-label="selesai"></i>' : rx && rx.JamMasuk ? '<i class="bi bi-circle-half" aria-label="sudah masuk"></i>' : '') + '</button>'; }).join('') + '</div></div>' +
    '<div class="abs-cek" id="absCek">' + absChipsHTML() + '</div>' +
    (cfg.wajah && w === 'MENUNGGU' && st.k !== 'selesai' ? '<div class="abs-note info"><i class="bi bi-hourglass-split"></i><span>Wajah acuan sedang ditinjau admin. Absen tetap tercatat dan ditandai untuk ditinjau.</span></div>' : '') +
    (st.k === 'wajah' ? '<div class="abs-note warn"><i class="bi bi-person-bounding-box"></i><span>Rekam wajah acuan dulu (sekali saja). Hadap kamera di tempat terang, tanpa masker atau kacamata gelap.</span></div>' : '') +
    (st.k === 'selesai' ? absSelesaiHTML(r) : absKartuHTML(st)) +
    '<div class="abs-dock">' + absDockHTML(st) + '</div>' +
    '<div id="presResult">' + presResultHTML(r) + '</div>' +
    '<details class="acc-x abs-bantu"><summary><span class="no"><i class="bi bi-question-circle"></i></span><span class="grow">Kamera atau lokasi tidak bisa?</span></summary><div class="acc-body">' + absLangkahIzinHTML() + '</div></details>' +
    '</div>';
  if (!$('#kp')) stopCamera();
  if (st.k !== 'selesai' && cfg.wajah && subOk('sub.wajah')) loadFace().catch(() => {});   // siapkan pengenal wajah selagi halaman dibaca
  getPosition().then(absGeo);
  watchGeo(absGeo);
  absPeringatan();
  clearInterval(App._clk);
  App._clk = setInterval(() => {
    const c = $('#presClock');
    if (!c || App.section !== 'presensi') return clearInterval(App._clk);
    const t = new Date(); c.innerHTML = nowTime() + '<small>:' + pad(t.getSeconds()) + '</small>';
  }, 1000);
};

function absLangkahIzinHTML() {
  return '<div class="abs-izin"><b><i class="bi bi-android2"></i> Android (Chrome)</b><ol><li>Ketuk ikon di kiri alamat situs (gembok / ⓘ) → <b>Izin</b> → <b>Kamera</b> dan <b>Lokasi</b> → <b>Izinkan</b>.</li>' +
    '<li>Nyalakan <b>Lokasi</b> HP: tarik panel notifikasi dari atas → ikon <b>Lokasi</b>.</li><li>Muat ulang halaman.</li></ol>' +
    '<b><i class="bi bi-apple"></i> iPhone (Safari)</b><ol><li>Ketuk ikon menu halaman (<b>aA</b>) di bilah alamat → <b>Pengaturan Situs Web</b> → <b>Kamera</b> dan <b>Lokasi</b>: <b>Izinkan</b>.</li>' +
    '<li>Bila masih gagal: <b>Pengaturan</b> → <b>Privasi & Keamanan</b> → <b>Layanan Lokasi</b> nyala → <b>Situs Web Safari</b> → <b>Saat Menggunakan App</b>.</li><li>Muat ulang halaman.</li></ol>' +
    '<p class="small text-muted mb-0">Aplikasi yang dipasang di layar utama memakai izin peramban tempat ia dipasang (Chrome atau Safari). Kamera tetap tidak bisa? Tombol <b>Ambil foto dengan kamera HP</b> muncul di layar kamera; fotonya ditinjau pengawas.</p></div>';
}
function absBantuan(topik) {
  const g = absGeoInfo(), w = V2().wajahSaya, q = antrean().length;
  let judul, isi, kaki = '';
  if (topik === 'lokasi') {
    judul = 'Lokasi Anda';
    isi = (g.venue ? '<div class="abs-detail"><div><small>Venue terdekat</small><b>' + esc(g.venue) + '</b></div><div><small>Jarak</small><b>' + absJarak(g.d) + '</b></div>' +
      '<div><small>Radius venue</small><b>' + g.rad + ' m</b></div><div><small>Akurasi GPS</small><b>±' + g.akurasi + ' m</b></div></div>' +
      '<p class="small mt-2 mb-3">' + (g.dalam ? 'Anda berada di area venue. Absen bisa langsung dilakukan.' : 'Anda di luar area venue. Absen tetap tercatat, tetapi ditandai untuk ditinjau pengawas. Bila Anda sebenarnya sudah di venue, tunggu beberapa detik di tempat terbuka agar GPS lebih akurat.') + '</p>'
      : '<p class="small mb-3">' + esc(Geo.err || 'Lokasi belum terbaca. Pastikan GPS/Lokasi HP menyala dan izin lokasi untuk situs ini diberikan.') + '</p>') + absLangkahIzinHTML();
    kaki = '<button class="btn btn-outline-x" data-bs-dismiss="modal">Tutup</button><button class="btn btn-navy" onclick="getPosition(15000).then(()=>{absGeo();closeModal();})"><i class="bi bi-arrow-repeat"></i> Cari ulang lokasi</button>';
  } else if (topik === 'sinyal') {
    judul = navigator.onLine ? 'Koneksi' : 'Sedang offline';
    isi = '<p class="small">' + (navigator.onLine ? 'HP terhubung ke internet.' : 'HP tidak terhubung ke internet. Anda tetap bisa absen: data disimpan di HP dan dikirim otomatis saat sinyal kembali.') + '</p>' +
      (q ? '<p class="small mb-0"><b>' + q + ' data</b> masih tersimpan di HP dan menunggu dikirim. Jangan hapus data situs/peramban sebelum terkirim.</p>' : '');
    kaki = '<button class="btn btn-outline-x" data-bs-dismiss="modal">Tutup</button>' + (q && navigator.onLine ? '<button class="btn btn-navy" onclick="closeModal();flushAntrean()"><i class="bi bi-cloud-upload"></i> Kirim sekarang</button>' : '');
  } else {
    judul = 'Wajah acuan';
    isi = '<p class="small">' + (w === 'AKTIF' ? 'Wajah acuan Anda aktif. Setiap absen, swafoto dicocokkan dengan wajah acuan ini.' : w === 'MENUNGGU' ? 'Wajah acuan sudah terkirim dan menunggu persetujuan admin. Selama menunggu, absen tetap tercatat tetapi ditandai untuk ditinjau.' :
      w === 'DITOLAK' ? 'Wajah acuan sebelumnya ditolak admin. Rekam ulang di tempat terang.' : 'Anda belum punya wajah acuan. Rekam sekali saja; 3 foto diambil otomatis.') + '</p>' +
      '<ul class="small mb-0"><li>Tempat terang, cahaya dari depan (bukan dari belakang kepala).</li><li>Tanpa masker, topi, atau kacamata gelap.</li><li>Pegang HP setinggi mata, wajah memenuhi oval.</li></ul>';
  }
  openModal(judul, isi, kaki || undefined);
}
function absJepret() {
  const b = $('#kpCam'); if (!b) return;
  b.classList.remove('jepret'); void b.offsetWidth; b.classList.add('jepret');
  setTimeout(() => b.classList.remove('jepret'), 400);
  try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
}
function absSukses(tipe, rec, foto, mode) {
  const masuk = tipe === 'MASUK', valid = rec.Status === 'VALID';
  const st = mode === 'antre' ? ['p-info', 'bi-cloud-upload', 'Tersimpan di HP · terkirim otomatis saat ada sinyal'] :
    !valid ? ['p-warn', 'bi-hourglass-split', 'Tercatat · ditinjau pengawas'] :
    masuk && rec.Terlambat === 'YA' ? ['p-warn', 'bi-alarm', 'Tercatat · terlambat'] : ['p-ok', 'bi-check-circle-fill', masuk ? 'Tepat waktu' : 'Tercatat'];
  const alasan = mode !== 'antre' && !valid && rec.Alasan ? String(rec.Alasan).replace(/\s*\[[^\]]+\]$/, '') : '';
  const o = document.createElement('div');
  o.className = 'abs-ok ' + (mode === 'antre' ? 'antre' : valid ? 'ok' : 'tinjau');
  o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', masuk ? 'Absen masuk' : 'Absen pulang');
  const ic = '<div class="abs-ok-ic"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>';
  o.innerHTML = '<div class="abs-ok-card">' + (foto ? '<div class="abs-ok-ava"><img src="' + foto + '" alt="Swafoto presensi">' + ic + '</div>' : ic) +
    '<h2>' + (masuk ? 'Absen masuk' : 'Absen pulang') + (mode === 'antre' ? ' tersimpan' : ' berhasil') + '</h2>' +
    '<div class="abs-ok-jam">' + jam5(masuk ? rec.JamMasuk : rec.JamPulang) + '</div>' +
    '<div class="abs-ok-sub">Sesi ' + (rec.Sesi === 'PAGI' ? 'Pagi' : 'Sore') + (rec.NamaVenue ? ' · ' + esc(rec.NamaVenue) : '') + '</div>' +
    '<span class="pill ' + st[0] + '"><i class="bi ' + st[1] + '"></i>' + esc(st[2]) + '</span>' +
    (alasan ? '<div class="abs-ok-alasan">' + esc(alasan) + '</div>' : '') +
    '<button class="btn btn-navy btn-xl w-100 mt-2" type="button">Selesai</button></div>';
  document.body.appendChild(o);
  const tutup = () => { if (!o.isConnected) return; o.classList.add('keluar'); setTimeout(() => o.remove(), 200); };
  o.querySelector('button').onclick = tutup;
  o.addEventListener('click', e => { if (e.target === o) tutup(); });
  setTimeout(() => o.querySelector('button').focus(), 60);
  setTimeout(tutup, 7000);
  try { if (navigator.vibrate) navigator.vibrate(mode === 'antre' || !valid ? [90, 60, 90] : [40, 50, 140]); } catch (e) {}
}

/** Kirim presensi: kamera layar penuh → foto → kirim → layar konfirmasi besar. */
window.kirimPresensi = async function (tipe) {
  const s = App.ui.sesi, masuk = tipe === 'MASUK';
  absPeringatan();
  const cap = await kameraPenuh({ judul: masuk ? 'Absen Masuk' : 'Absen Pulang', sub: 'Sesi ' + (s === 'PAGI' ? 'Pagi' : 'Sore'), label: masuk ? 'Ketuk untuk absen masuk' : 'Ketuk untuk absen pulang',
    kelas: masuk ? 'masuk' : 'pulang', jam: true, peringatan: () => ($('#absWarn') || {}).innerHTML || '' });
  if (!cap) return;
  kpProses(Geo.pos ? 'Mengirim absen…' : 'Mencari lokasi…');
  const pos = Geo.pos || await getPosition(8000);
  kpProses('Mengirim absen…');
  const payload = Object.assign({ tipe: tipe, sesi: s, lat: pos ? pos.latitude : null, lng: pos ? pos.longitude : null, akurasi: pos ? pos.accuracy : null,
    deviceId: devId(), idLokal: uid(), clientTime: new Date().toISOString() }, cap);
  delete payload.kualitas;
  const cur = presSesi(s);
  const temp = Object.assign({}, cur || { ID: payload.idLokal, Sesi: s, Tanggal: todayISO(), IDAkun: App.user.ID }, tipe === 'MASUK' ? { JamMasuk: nowTime() + ':00' } : { JamPulang: nowTime() + ':00' }, { _pending: 'kirim' });
  upsertPresToday(temp);
  apiT('submitPresensi', payload).then(r => {
    upsertPresToday(r.data);
    kpTutup(); renderSection('presensi');
    absSukses(tipe, r.data, cap.foto, 'ok');
  }).catch(e => {
    if (isNetErr(e) && subOk('sub.offline')) {
      enqueue('submitPresensi', payload);
      temp._pending = 'antre'; upsertPresToday(temp);
      kpTutup(); renderSection('presensi');
      absSukses(tipe, temp, cap.foto, 'antre');
    } else {
      const l = App.data.v2.presensiHariIni; const i = l.indexOf(temp); if (i > -1) { if (cur) l[i] = cur; else l.splice(i, 1); }
      try { if (navigator.vibrate) navigator.vibrate(220); } catch (x) {}
      kpTutup(); showToast('Presensi gagal', e.message, 'danger'); renderSection('presensi');
    }
  });
};

/** Rekam wajah acuan: 3 foto otomatis di kamera layar penuh. */
window.daftarWajahSaya = async function () {
  const cap = await kameraPenuh({ judul: 'Wajah Acuan', sub: '3 foto diambil otomatis', label: 'Ketuk untuk mulai', kelas: 'wajah', rekam3: true });
  if (!cap) return;
  kpProses('Menyimpan wajah acuan…');
  apiT('daftarWajah', { descriptor: cap.descriptor, foto: cap.foto, kualitas: 90 }).then(r => {
    App.data.v2.wajahSaya = r.data.status;
    try { if (navigator.vibrate) navigator.vibrate([40, 50, 140]); } catch (e) {}
    kpTutup(); showToast('Wajah acuan tersimpan', r.message, 'success');
    rerender();
  }).catch(e => { kpTutup(); showToast('Gagal', e.message, 'danger'); });
};

// Status koneksi juga memperbarui label di halaman Absen.
const _updNet261 = updNetChip;
window.updNetChip = function () { _updNet261(); if ($('#absCek')) absGeo(); };
['online', 'offline'].forEach(ev => window.addEventListener(ev, () => { if ($('#absCek')) absGeo(); }));

// Beranda: istilah Indonesia yang sama dengan halaman Absen.
const _fieldHome261 = fieldHomeHTML;
window.fieldHomeHTML = function (full) {
  return _fieldHome261(full).replace('Buka Kamera &amp; Presensi', 'Absen Masuk Sekarang').replace('Buka Kamera & Presensi', 'Absen Masuk Sekarang')
    .replace('Clock-Out Sekarang', 'Absen Pulang Sekarang').replace(' Lihat Presensi</button>', ' Lihat Presensi Hari Ini</button>')
    .replace('Belum clock-in', 'Belum absen').replace(/Clock-in (\d\d:\d\d)/, 'Masuk $1');
};
const _fieldStrip261 = fieldStrip;
window.fieldStrip = function () { return _fieldStrip261().replace('Belum clock-in', 'Belum absen').replace(/Clock-in (\d\d:\d\d)/, 'Masuk $1'); };

// Bilah bawah HP: tombol Absen oranye di tengah.
const _renderNav261 = renderNavigation;
window.renderNavigation = function () {
  _renderNav261.apply(this, arguments);
  const nav = $('#bottomNav'), a = nav && nav.querySelector('a[data-section="presensi"]');
  if (!a || !a2().presSelf) return;
  a.classList.add('bn-absen');
  a.setAttribute('aria-label', 'Absen (presensi)');
  const sp = a.querySelector('span'); if (sp) sp.textContent = 'Absen';
  const ic = a.querySelector('i'); if (ic) ic.className = 'bi bi-camera-fill';
  const rest = Array.from(nav.children).filter(k => k !== a);
  if (rest.length >= 4) nav.insertBefore(a, rest[2]);
};

// Presensi layanan medis: tombol kirim selalu terlihat, kamera lebih ringkas di HP.
const _layanan261 = RENDERERS.layanan;
RENDERERS.layanan = function (el) {
  _layanan261(el);
  const b = $('#btnLay', el);
  if (b && !b.parentNode.classList.contains('abs-dock')) {
    const d = document.createElement('div'); d.className = 'abs-dock lay-dock';
    b.parentNode.insertBefore(d, b); d.appendChild(b);
    b.classList.add('abs-btn'); b.classList.remove('mb-2');
  }
};

// Halaman absen/layanan: notifikasi singkat digeser ke atas tombol besar.
const _nav261 = navigateTo;
window.navigateTo = function () {
  const r = _nav261.apply(this, arguments);
  document.body.classList.toggle('absen-on', App.section === 'presensi' || App.section === 'layanan');
  return r;
};

// Istilah lama "Clock-in/out" di panduan → "Absen Masuk/Pulang".
(function istilahPanduan261() {
  const ganti = t => typeof t !== 'string' ? t : t.replace(/<b>Clock-in<\/b>/gi, '<b>Absen Masuk</b>').replace(/<b>Clock-out<\/b>/gi, '<b>Absen Pulang</b>')
    .replace(/Clock-in/g, 'Absen Masuk').replace(/Clock-out/g, 'Absen Pulang').replace(/clock-in/g, 'absen masuk').replace(/clock-out/g, 'absen pulang').replace(/Buka Kamera &amp; Presensi|Buka Kamera & Presensi/g, 'Absen Masuk');
  Object.keys(PANDUAN23).forEach(k => { const p = PANDUAN23[k]; if (p && Array.isArray(p.s)) p.s = p.s.map(x => Array.isArray(x) ? x.map(ganti) : ganti(x)); });
})();

// ════════════════════════════════════════════════════════════
// v2.6.1 — Bersihkan data demo menyeluruh (Pengaturan → Data Demo Uji Coba)
// ════════════════════════════════════════════════════════════
const _demoCard261 = demoCard, _demoAction261 = demoAction;
window.demoCard = function () {
  const ada = App.data.akun.some(a => /@demo\.pplm\.id$/i.test(a.Email));
  if (ada) return _demoCard261();
  return '<div class="card-x card-pad"><h2 class="card-title-x mb-1">Data Demo Uji Coba</h2><p class="small text-muted">Tidak ada akun demo aktif. Bila masih ada sisa data uji coba (presensi, tes, pengajuan, catatan medis dari akun demo), bersihkan di sini. Akun asli dan datanya tidak tersentuh.</p>' +
    '<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-x" onclick="demoAction(false, this)"><i class="bi bi-search"></i> Periksa & Bersihkan Sisa Data Demo</button>' +
    '<button class="btn btn-navy" onclick="demoAction(true, this)"><i class="bi bi-magic"></i> Muat Data Demo</button></div></div>';
};
window.demoAction = function (load, btn) {
  if (load) return _demoAction261(load, btn);
  btnBusy(btn, true, 'Memeriksa…');
  apiT('pratinjauBersihDemo').then(r => {
    btnBusy(btn, false);
    const d = r.data;
    if (!d.total) return showToast('Sudah bersih', 'Tidak ada data demo yang tersisa.', 'success');
    const lbl = { Medis_SOAP: 'Pemeriksaan dokter', Terapi: 'Terapi', Psikologi: 'Asesmen psikologi', Sesi_Tes: 'Sesi tes', Jadwal: 'Jadwal piket', Jadwal_Fisio: 'Jadwal fisio', Berkas: 'Berkas',
      Wajah_Acuan: 'Wajah acuan', Izin: 'Izin & sakit', Ringkasan_Harian: 'Ringkasan harian', Akses_Akun: 'Akses akun', Tes_Kesehatan: 'Tes kesehatan', Instruksi_Tindakan: 'Instruksi tindakan',
      Riwayat_Atlet: 'Riwayat atlet', Pengajuan_Status: 'Pengajuan status', Psi_Tes: 'Tes psikologi', Psi_Soal: 'Soal tes psikologi', Psi_Sesi: 'Hasil tes psikologi', Pengajuan_Layanan: 'Pengajuan layanan',
      Progres_Atlet: 'Progres atlet', Biodata: 'Biodata', Keuangan: 'Data keuangan', Tracer_Study: 'Tracer study', Tracer_Riwayat: 'Riwayat tracer', Tracer_Kampanye: 'Kampanye tracer', Tracer_Undangan: 'Undangan tracer',
      Atlet: 'Atlet demo', Akun: 'Akun demo' };
    openModal('Hapus Data Demo',
      '<div class="notice notice-red mb-3"><i class="bi bi-exclamation-triangle"></i><div><b>' + d.total + ' baris data demo</b> akan dihapus permanen dan tidak bisa dibatalkan.</div></div>' +
      '<div class="table-wrap mb-3"><table class="table-x"><thead><tr><th>Data</th><th class="text-end">Baris</th></tr></thead><tbody>' +
      d.tabel.map(t => '<tr><td>' + esc(lbl[t.nama] || t.nama) + '</td><td class="text-end">' + t.jumlah + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="small mb-1"><b>Akun yang tetap disimpan (' + d.akunTetap.length + '):</b></p><ul class="small mb-3">' +
      d.akunTetap.slice(0, 30).map(a => '<li>' + esc(a.Nama) + ' — ' + esc(a.Email) + ' · ' + esc(a.Peran) + '</li>').join('') + (d.akunTetap.length > 30 ? '<li>… dan ' + (d.akunTetap.length - 30) + ' akun lain</li>' : '') + '</ul>' +
      '<p class="small text-muted">Juga tetap disimpan: pengaturan, venue, cabor, konten halaman publik, bank item tes, inventaris, log aktivitas, serta semua data milik akun di atas.</p>' +
      '<label class="form-label fw-semibold" for="demoKonf">Ketik <b>HAPUS</b> untuk melanjutkan</label><input id="demoKonf" class="form-control" autocomplete="off" autocapitalize="characters" inputmode="text">',
      '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-danger" id="btnDemoHapus" disabled><i class="bi bi-trash"></i> Hapus Permanen</button>');
    const inp = $('#demoKonf'), b = $('#btnDemoHapus');
    inp.addEventListener('input', () => { b.disabled = inp.value.trim().toUpperCase() !== 'HAPUS'; });
    b.onclick = () => {
      btnBusy(b, true, 'Menghapus…');
      apiT('bersihkanDataDemo', inp.value).then(res => { closeModal(); showToast('Data demo dihapus', res.message, 'success'); refreshData(true); })
        .catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
    };
    setTimeout(() => inp.focus(), 300);
  }).catch(e => { btnBusy(btn, false); showToast('Gagal memeriksa', e.message, 'danger'); });
};

// ════════════════════════════════════════════════════════════════════════════
// v2.7.0 — Status akun oleh monitoring · Prestasi · Program/unit/hasil latihan + analisis · Jam kerja & latihan
//          Rekam medis & rekap cedera untuk monitoring · Jadwal ulang layanan · Logbook semua atlet cabor
// ════════════════════════════════════════════════════════════════════════════
const V27 = () => (V2().v27 || { kap: {}, prestasi: [], latihan: {}, cedera: [], cederaKonst: { fase: [], faseLabel: {}, jenis: [], bagian: [], tindakan: [] }, prestasiKonst: { tingkat: [], medali: [] }, statusKategori: {}, jamSaya: {} });
App.k27 = App.k27 || { tab: {}, f: {}, cache: {}, grafik: [] };
const K27_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const k27Angka = (n, d) => (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: d === undefined ? 0 : d });
const k27Tgl = (t, n) => { const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const k27Peran = r => (App.data.roles || {})[r] || r;
function k27Kpi(label, nilai, warna, ikon, sub) {
  return '<div class="col-6 col-lg-3"><div class="card-x kpi" style="--k:' + warna + '"><div class="label-sm">' + esc(label) + ' <i class="bi ' + ikon + '"></i></div>' +
    '<div class="stat-value">' + nilai + '</div>' + (sub ? '<div class="small text-muted">' + sub + '</div>' : '') + '</div></div>';
}
function k27Tabs(sec, tabs, aktif) {
  return '<div class="tabs-x px-3" role="tablist">' + tabs.map(t => '<button role="tab" aria-selected="' + (aktif === t[0]) + '" class="' + (aktif === t[0] ? 'active' : '') +
    '" onclick="App.k27.tab.' + sec + '=\'' + t[0] + '\';renderSection(\'' + sec + '\')">' + esc(t[1]) + (t[2] ? ' <span class="badge-x">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>';
}
function k27Grafik(id, cfg) {
  const el = document.getElementById(id);
  if (!el || typeof Chart === 'undefined') return;
  try {
    const lama = App.k27.grafik.find(g => g.id === id); if (lama) { try { lama.c.destroy(); } catch (e) {} }
    App.k27.grafik = App.k27.grafik.filter(g => g.id !== id);
    const c = new Chart(el, cfg); App.k27.grafik.push({ id: id, c: c });
  } catch (e) { console.warn('grafik', e); }
}
async function k27Foto(input, maks) {
  const f = input.files && input.files[0]; if (!f) return '';
  return compressImage(f, maks || 900, 0.72);
}
function k27LihatGambar(judul, data) {
  if (!data) return showToast('Tidak ada foto', 'Foto tidak tersedia.', 'info');
  openModal(judul, '<img src="' + data + '" alt="' + esc(judul) + '" style="width:100%;border-radius:14px">');
}

// ── menu & renderer
(function pasangMenu27() {
  const RM = M('rekamMon', 'bi-file-earmark-medical', 'Riwayat & Rekam Medis'), CD = M('cedera', 'bi-bandaid', 'Rekap Cedera'), PR = M('prestasi', 'bi-trophy', 'Riwayat Prestasi'),
    LT = M('latihan', 'bi-calendar2-range', 'Program & Hasil Latihan'), AN = M('analisisLatihan', 'bi-graph-up-arrow', 'Analisis Hasil Latihan'),
    JK = M('jamKerja', 'bi-clock', 'Jam Kerja & Latihan'), KA = M('kelolaAkun', 'bi-person-gear', 'Akun Atlet, Pelatih & Staf');
  sisipMenu('MONITORING', 'verifikasi', [RM, CD, PR, LT, AN]); sisipMenu('MONITORING', 'venue', [JK, KA]);
  sisipMenu('SUPERADMIN', 'atlet', [RM, CD, PR, LT, AN]); sisipMenu('SUPERADMIN', 'akun', [KA, JK]);
  sisipMenu('KOORDINATOR', 'atlet', [PR, CD, M('latihan', 'bi-calendar2-range', 'Program & Hasil Latihan'), AN]);
  sisipMenu('PELATIH', 'atlet', [M('latihan', 'bi-calendar2-range', 'Program Latihan'), M('analisisLatihan', 'bi-graph-up-arrow', 'Analisis Latihan Cabor'), M('prestasi', 'bi-trophy', 'Prestasi'), M('cedera', 'bi-bandaid', 'Cedera Atlet Cabor')]);
  sisipMenu('SC', 'atlet', [M('latihan', 'bi-calendar2-range', 'Program Latihan S&C'), M('analisisLatihan', 'bi-graph-up-arrow', 'Analisis Latihan'), M('cedera', 'bi-bandaid', 'Cedera Atlet')]);
  sisipMenu('ATLET', 'presensi', [M('latihan', 'bi-calendar2-check', 'Latihan & Hasil')]);
  sisipMenu('ATLET', 'progres', [M('prestasi', 'bi-trophy', 'Prestasi Saya'), M('cedera', 'bi-bandaid', 'Cedera Saya')]);
  sisipMenu('DOKTER', 'antrean', [M('cedera', 'bi-bandaid', 'Cedera & Rehabilitasi')]);
  sisipMenu('FISIOTERAPIS', 'antrean', [M('cedera', 'bi-bandaid', 'Cedera & Rehabilitasi')]);
  sisipMenu('MASSEUR', 'antrean', [M('cedera', 'bi-bandaid', 'Cedera & Penanganan')]);
  Object.assign(RENDERERS, { kelolaAkun: renderKelolaAkun, prestasi: renderPrestasi, latihan: renderLatihan, analisisLatihan: renderAnalisisLatihan,
    jamKerja: renderJamKerja, rekamMon: renderRekamMon, cedera: renderCedera });
  // istilah peran baru
  const fm = (typeof FA_PERAN !== 'undefined') && FA_PERAN.find(p => p[0] === 'MASSEUR');
  if (fm) { fm[1] = 'Masseur / Terapis'; fm[2] = 'Massage, recovery, dan terapi atlet.'; }
  if (typeof FA_DESK !== 'undefined') Object.assign(FA_DESK, {
    kelolaAkun: 'Nonaktifkan/aktifkan akun atlet & staf (promosi, degradasi, pergantian)', prestasi: 'Riwayat prestasi atlet & pelatih (+ verifikasi)',
    latihan: 'Program latihan, unit latihan per tanggal, materi & hasil latihan atlet', analisisLatihan: 'Analisis beban, kepatuhan, RPE, kebugaran, ACWR',
    jamKerja: 'Atur jam kerja & jam latihan (default + per cabor) untuk presensi', rekamMon: 'Riwayat pemeriksaan & pelayanan atlet (tanpa psikologi)',
    cedera: 'Cedera, treatment, dan fase pemulihan atlet'
  });
})();
const _navBadge27 = navBadgeV2;
window.navBadgeV2 = function (sec) {
  const v = V27();
  if (sec === 'latihan' && v.kap.latIsi) {
    const L = v.latihan || {}, sudah = {}; (L.hasil || []).forEach(h => sudah[h.IDUnit] = 1);
    return (L.unit || []).filter(u => u.Tanggal <= todayISO() && u.Tanggal >= k27Tgl(todayISO(), -((L.konst || {}).hariTelat || 3)) && u.Status !== 'BATAL' && !sudah[u.ID]).length;
  }
  if (sec === 'prestasi' && v.kap.prestasiVerif) return (v.prestasi || []).filter(p => p.Status === 'DIAJUKAN').length;
  if (sec === 'cedera' && v.kap.cederaTulis) return (v.cedera || []).filter(c => c.Status === 'AKTIF' && c.Fase === 'AKUT').length;
  return _navBadge27(sec);
};
// bilah bawah atlet: Beranda · Latihan · [Absen] · Layanan
const _bottom27 = bottomFor;
window.bottomFor = function (items) {
  if (is('ATLET') && items.some(m => m[0] === 'latihan')) {
    const pick = ['dashboard', 'latihan', 'presensi', 'layanan'].map(s => items.find(m => m[0] === s)).filter(x => x);
    return pick.map(m => [m[0], m[1], { dashboard: 'Beranda', presensi: 'Presensi', layanan: 'Layanan', latihan: 'Latihan' }[m[0]] || m[2]]);
  }
  return _bottom27(items);
};

// ════════════════════════════════════════════════════════════════════════════
// 1) STATUS AKUN (Tim Monitoring & Super Admin)
// ════════════════════════════════════════════════════════════════════════════
function renderKelolaAkun(el) {
  const d = App.k27.cache.akun, kelola214 = typeof ap214Ok === 'function' && ap214Ok(), head = pageHead('Pengelolaan', kelola214 ? 'Akun Atlet, Pelatih & Staf' : 'Status Akun Atlet & Staf',
    (kelola214 ? 'Ubah data atlet & pelatih, atur email pelatih setiap atlet, serta n' : 'N') + 'onaktifkan akun saat promosi, degradasi, atau pergantian. Pengguna nonaktif langsung keluar dan tidak bisa masuk; datanya tetap tersimpan dan bisa diaktifkan kembali.');
  if (!d) {
    el.innerHTML = head + skeleton(3);
    apiT('getAkunKelola').then(r => { App.k27.cache.akun = r.data; if (App.section === 'kelolaAkun') renderSection('kelolaAkun'); })
      .catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const f = App.k27.f.akun || (App.k27.f.akun = { peran: '', cabor: '', status: 'AKTIF', q: '' });
  const tab = App.k27.tab.kelolaAkun || 'akun';
  const L = d.akun.filter(a => (!f.peran || a.Peran === f.peran) && (!f.cabor || a.Cabor === f.cabor) && (!f.status || a.Status === f.status) &&
    (!f.q || (a.Nama + ' ' + a.Email).toLowerCase().indexOf(f.q.toLowerCase()) > -1)).sort((a, b) => a.Nama.localeCompare(b.Nama));
  const n = s => d.akun.filter(a => a.Status === s).length;
  const caborAda = Array.from(new Set(d.akun.map(a => a.Cabor).filter(x => x))).sort();
  el.innerHTML = head + '<div class="row g-3 mb-3">' + k27Kpi('Akun aktif', k27Angka(n('AKTIF')), '#15803D', 'bi-person-check') + k27Kpi('Nonaktif', k27Angka(n('NONAKTIF')), '#B91C1C', 'bi-person-dash') +
    k27Kpi('Atlet aktif', k27Angka(d.akun.filter(a => a.Peran === 'ATLET' && a.Status === 'AKTIF').length), '#F26B1D', 'bi-people') +
    k27Kpi('Perubahan 30 hari', k27Angka(d.riwayat.filter(x => String(x.CreatedAt) >= k27Tgl(todayISO(), -30)).length), '#1D4ED8', 'bi-clock-history') + '</div>' +
    '<div class="card-x">' + k27Tabs('kelolaAkun', [['akun', 'Daftar akun']].concat(kelola214 ? [['emailPelatih', 'Email pelatih atlet']] : []).concat([['riwayat', 'Riwayat perubahan', d.riwayat.length]]), tab) + '<div class="card-pad">' +
    (tab === 'riwayat' ? k27RiwayatStatus(d) : tab === 'emailPelatih' && kelola214 ? ap214EmailTab() :
      '<div class="d-flex flex-wrap gap-2 mb-3"><input class="form-control" style="max-width:260px" type="search" placeholder="Cari nama atau email" value="' + esc(f.q) + '" oninput="App.k27.f.akun.q=this.value;clearTimeout(App.k27.tq);App.k27.tq=setTimeout(()=>renderSection(\'kelolaAkun\'),250)">' +
      '<select class="form-select" style="max-width:200px" onchange="App.k27.f.akun.peran=this.value;renderSection(\'kelolaAkun\')"><option value="">Semua peran</option>' +
      d.peran.map(p => '<option value="' + p + '" ' + (f.peran === p ? 'selected' : '') + '>' + esc(k27Peran(p)) + '</option>').join('') + '</select>' +
      '<select class="form-select" style="max-width:180px" onchange="App.k27.f.akun.cabor=this.value;renderSection(\'kelolaAkun\')"><option value="">Semua cabor</option>' +
      caborAda.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
      '<div class="seg-x"><button class="' + (f.status === 'AKTIF' ? 'active' : '') + '" onclick="App.k27.f.akun.status=\'AKTIF\';renderSection(\'kelolaAkun\')">Aktif</button><button class="' + (f.status === 'NONAKTIF' ? 'active' : '') +
      '" onclick="App.k27.f.akun.status=\'NONAKTIF\';renderSection(\'kelolaAkun\')">Nonaktif</button><button class="' + (!f.status ? 'active' : '') + '" onclick="App.k27.f.akun.status=\'\';renderSection(\'kelolaAkun\')">Semua</button></div></div>' +
      (L.length ? '<div class="table-wrap"><table class="table-x stack"><thead><tr><th>Nama</th><th>Peran</th><th>Cabor</th><th>Status</th><th>Terakhir masuk</th><th></th></tr></thead><tbody>' +
        L.map(a => '<tr><td><b>' + esc(a.Nama) + '</b><div class="small text-muted">' + esc(a.Email) + '</div></td><td>' + esc(k27Peran(a.Peran)) + '</td><td>' + esc(a.Cabor || '—') + '</td><td>' +
          (a.Status === 'AKTIF' ? pill('p-ok', 'bi-check-circle-fill', 'Aktif') : pill('p-bad', 'bi-slash-circle', 'Nonaktif')) + (a.Status === 'NONAKTIF' && a.Catatan ? '<div class="small text-muted">' + esc(a.Catatan) + '</div>' : '') +
          '</td><td>' + (a.LastLogin ? fmtDateTime(a.LastLogin) : '—') + '</td><td class="text-end text-nowrap">' + (kelola214 && (a.Peran === 'ATLET' || a.Peran === 'PELATIH') ? '<button class="btn btn-sm btn-outline-x me-1" aria-label="Ubah data ' + esc(a.Nama) + '" onclick="ap214Ubah(\'' + a.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>' : '') + '<button class="btn btn-sm ' + (a.Status === 'AKTIF' ? 'btn-outline-danger' : 'btn-navy') +
          '" onclick="k27UbahStatus(\'' + a.ID + '\')">' + (a.Status === 'AKTIF' ? '<i class="bi bi-person-dash"></i> Nonaktifkan' : '<i class="bi bi-person-check"></i> Aktifkan') + '</button></td></tr>').join('') + '</tbody></table></div>'
        : emptyState('bi-people', 'Tidak ada akun', 'Ubah filter untuk melihat akun lain.'))) + '</div></div>';
  if (tab === 'emailPelatih' && kelola214) ap214PasangCari();   // v2.14
}
function k27RiwayatStatus(d) {
  if (!d.riwayat.length) return emptyState('bi-clock-history', 'Belum ada perubahan', 'Perubahan status akun oleh monitoring akan tercatat di sini.');
  return '<div class="table-wrap"><table class="table-x stack"><thead><tr><th>Tanggal efektif</th><th>Nama</th><th>Perubahan</th><th>Alasan</th><th>Oleh</th></tr></thead><tbody>' +
    d.riwayat.map(x => '<tr><td>' + fmtDate(x.TanggalEfektif) + '</td><td><b>' + esc(x.Nama) + '</b><div class="small text-muted">' + esc(k27Peran(x.Peran)) + (x.Cabor ? ' · ' + esc(x.Cabor) : '') + '</div></td><td>' +
      esc(x.StatusLama) + ' → <b>' + esc(x.StatusBaru) + '</b></td><td><b>' + esc(d.kategori[x.Kategori] || x.Kategori) + '</b><div class="small">' + esc(x.Alasan) + '</div></td><td>' + esc(x.NamaPengubah) +
      '<div class="small text-muted">' + fmtDateTime(x.CreatedAt) + '</div></td></tr>').join('') + '</tbody></table></div>';
}
function k27UbahStatus(id) {
  const d = App.k27.cache.akun, a = d.akun.find(x => x.ID === id); if (!a) return;
  const jadi = a.Status === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
  openModal((jadi === 'NONAKTIF' ? 'Nonaktifkan' : 'Aktifkan') + ' akun ' + a.Nama,
    '<p class="small">' + esc(k27Peran(a.Peran)) + (a.Cabor ? ' · ' + esc(a.Cabor) : '') + ' · ' + esc(a.Email) + '</p>' +
    (jadi === 'NONAKTIF' ? '<div class="notice notice-amber mb-3"><i class="bi bi-info-circle"></i><div>Pengguna langsung keluar dari aplikasi dan tidak dapat masuk. Semua datanya tetap tersimpan.</div></div>' : '') +
    '<label class="form-label" for="kaKat">Alasan</label><select id="kaKat" class="form-select mb-2">' + Object.keys(d.kategori).map(k => '<option value="' + k + '">' + esc(d.kategori[k]) + '</option>').join('') + '</select>' +
    '<label class="form-label" for="kaTgl">Tanggal efektif</label><input id="kaTgl" type="date" class="form-control mb-2" value="' + todayISO() + '">' +
    '<label class="form-label" for="kaKet">Keterangan <span class="req">*</span></label><textarea id="kaKet" class="form-control" rows="3" maxlength="500" placeholder="Contoh: Promosi ke Pelatnas mulai Januari 2027"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn ' + (jadi === 'NONAKTIF' ? 'btn-danger' : 'btn-navy') + '" id="btnKa">' + (jadi === 'NONAKTIF' ? 'Nonaktifkan' : 'Aktifkan') + '</button>');
  $('#btnKa').onclick = () => {
    const b = $('#btnKa'); btnBusy(b, true, 'Menyimpan…');
    apiT('ubahStatusAkunMon', id, jadi, $('#kaKat').value, $('#kaKet').value, $('#kaTgl').value).then(r => {
      closeModal(); showToast('Status akun diubah', r.message, 'success'); App.k27.cache.akun = null; renderSection('kelolaAkun');
    }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 2) RIWAYAT PRESTASI
// ════════════════════════════════════════════════════════════════════════════
const K27_MEDALI = { EMAS: ['Emas', '#CA8A04'], PERAK: ['Perak', '#64748B'], PERUNGGU: ['Perunggu', '#B45309'], TANPA: ['—', '#94A3B8'] };
function renderPrestasi(el) {
  const v = V27(), k = v.kap, semua = (v.prestasi || []).slice().sort((a, b) => String(b.Tanggal).localeCompare(String(a.Tanggal)));
  const f = App.k27.f.prs || (App.k27.f.prs = { peran: '', cabor: '', tingkat: '', tahun: '', status: '' });
  const L = semua.filter(p => (!f.peran || p.Peran === f.peran) && (!f.cabor || p.Cabor === f.cabor) && (!f.tingkat || p.Tingkat === f.tingkat) &&
    (!f.tahun || String(p.Tanggal).substring(0, 4) === f.tahun) && (!f.status || p.Status === f.status));
  const hit = m => L.filter(p => p.Medali === m && p.Status !== 'DITOLAK').length;
  const tahun = Array.from(new Set(semua.map(p => String(p.Tanggal).substring(0, 4)))).sort().reverse();
  const cabor = Array.from(new Set(semua.map(p => p.Cabor).filter(x => x))).sort();
  const judul = is('ATLET') ? 'Prestasi Saya' : 'Riwayat Prestasi';
  const desk = is('ATLET') ? 'Catat kejuaraan dan hasil Anda. Tim Monitoring memverifikasi setiap prestasi.' : is('PELATIH') ? 'Catat prestasi Anda sebagai pelatih dan prestasi atlet cabor Anda.' :
    'Riwayat prestasi atlet dan pelatih yang dicatat. Verifikasi prestasi yang masih menunggu.';
  el.innerHTML = pageHead('Pembinaan', judul, desk, k.prestasiTulis ? '<button class="btn btn-orange" onclick="k27PrestasiForm()"><i class="bi bi-plus-lg"></i> Tambah Prestasi</button>' : '') +
    '<div class="row g-3 mb-3">' + k27Kpi('Emas', hit('EMAS'), '#CA8A04', 'bi-trophy-fill') + k27Kpi('Perak', hit('PERAK'), '#64748B', 'bi-award') + k27Kpi('Perunggu', hit('PERUNGGU'), '#B45309', 'bi-award') +
    k27Kpi(k.prestasiVerif ? 'Menunggu verifikasi' : 'Total prestasi', k.prestasiVerif ? semua.filter(p => p.Status === 'DIAJUKAN').length : L.length, '#1D4ED8', k.prestasiVerif ? 'bi-hourglass-split' : 'bi-list-check') + '</div>' +
    '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 mb-3">' +
    (is('ATLET') ? '' : k27Sel('prs', 'peran', [['', 'Atlet & pelatih'], ['ATLET', 'Atlet'], ['PELATIH', 'Pelatih']])) +
    (cabor.length > 1 ? k27Sel('prs', 'cabor', [['', 'Semua cabor']].concat(cabor.map(c => [c, c]))) : '') +
    k27Sel('prs', 'tingkat', [['', 'Semua tingkat']].concat(v.prestasiKonst.tingkat.map(t => [t, t]))) +
    k27Sel('prs', 'tahun', [['', 'Semua tahun']].concat(tahun.map(t => [t, t]))) +
    k27Sel('prs', 'status', [['', 'Semua status'], ['DIAJUKAN', 'Menunggu verifikasi'], ['TERVERIFIKASI', 'Terverifikasi'], ['DITOLAK', 'Ditolak']]) + '</div>' +
    (L.length ? '<div class="d-grid gap-2">' + L.map(k27PrestasiKartu).join('') + '</div>' : emptyState('bi-trophy', 'Belum ada prestasi', k.prestasiTulis ? 'Tekan "Tambah Prestasi" untuk mencatat.' : 'Prestasi yang dicatat atlet & pelatih tampil di sini.')) + '</div>';
}
function k27Sel(grup, kunci, opsi) {
  const f = App.k27.f[grup], sec = App.section;
  return '<select class="form-select" style="max-width:210px" aria-label="Filter ' + kunci + '" onchange="App.k27.f.' + grup + '.' + kunci + '=this.value;renderSection(\'' + sec + '\')">' +
    opsi.map(o => '<option value="' + esc(o[0]) + '" ' + (String(f[kunci]) === String(o[0]) ? 'selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
}
function k27PrestasiKartu(p) {
  const v = V27(), md = K27_MEDALI[p.Medali] || K27_MEDALI.TANPA, mine = p.IDPencatat === App.user.ID || p.IDAkun === App.user.ID;
  const st = p.Status === 'TERVERIFIKASI' ? pill('p-ok', 'bi-patch-check-fill', 'Terverifikasi') : p.Status === 'DITOLAK' ? pill('p-bad', 'bi-x-circle', 'Ditolak') : pill('p-warn', 'bi-hourglass-split', 'Menunggu verifikasi');
  let aksi = '';
  if (p.IDBukti) aksi += '<button class="btn btn-sm btn-outline-x" onclick="k27BuktiPrestasi(\'' + p.ID + '\')"><i class="bi bi-image"></i> Bukti</button>';
  if (v.kap.prestasiVerif && p.Status !== 'TERVERIFIKASI') aksi += '<button class="btn btn-sm btn-navy" onclick="k27VerifPrestasi(\'' + p.ID + '\',true)"><i class="bi bi-patch-check"></i> Verifikasi</button>';
  if (v.kap.prestasiVerif && p.Status === 'DIAJUKAN') aksi += '<button class="btn btn-sm btn-outline-x" onclick="k27VerifPrestasi(\'' + p.ID + '\',false)">Tolak</button>';
  if ((mine && p.Status !== 'TERVERIFIKASI') || v.kap.prestasiVerif) aksi += '<button class="btn btn-sm btn-outline-x" onclick="k27PrestasiForm(\'' + p.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>' +
    '<button class="btn btn-sm btn-outline-danger" onclick="k27HapusPrestasi(\'' + p.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button>';
  return '<div class="prs-kartu"><div class="prs-medali" style="--m:' + md[1] + '"><i class="bi ' + (p.Medali === 'TANPA' ? 'bi-flag' : 'bi-trophy-fill') + '"></i><span>' + esc(md[0]) + '</span></div>' +
    '<div class="grow"><div class="d-flex flex-wrap gap-2 align-items-center"><b>' + esc(p.Kejuaraan) + '</b>' + st + '</div>' +
    '<div class="small">' + esc(p.Nama) + ' · ' + esc(p.Peran === 'PELATIH' ? 'Pelatih' : 'Atlet') + (p.Cabor ? ' ' + esc(p.Cabor) : '') + '</div>' +
    '<div class="small text-muted">' + fmtDate(p.Tanggal, true) + ' · ' + esc(p.Tingkat) + (p.Nomor ? ' · ' + esc(p.Nomor) : '') + (p.Hasil ? ' · <b>' + esc(p.Hasil) + '</b>' : '') + (p.Lokasi ? ' · ' + esc(p.Lokasi) : '') + '</div>' +
    (p.Status === 'DITOLAK' && p.CatatanVerifikasi ? '<div class="small text-danger">Ditolak: ' + esc(p.CatatanVerifikasi) + '</div>' : '') +
    (aksi ? '<div class="d-flex flex-wrap gap-2 mt-2">' + aksi + '</div>' : '') + '</div></div>';
}
function k27PrestasiForm(id) {
  const v = V27(), p = id ? (v.prestasi || []).find(x => x.ID === id) : null, K = v.prestasiKonst;
  const atl = (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && (!is('PELATIH') || a.Cabor === App.user.Cabor)).sort((a, b) => a.Nama.localeCompare(b.Nama));
  let pemilik = '';
  if (!p && is('PELATIH')) pemilik = '<label class="form-label" for="pfUntuk">Prestasi milik</label><select id="pfUntuk" class="form-select mb-2"><option value="">Saya (pelatih)</option>' +
    atl.map(a => '<option value="' + a.ID + '">' + esc(a.Nama) + '</option>').join('') + '</select>';
  if (!p && v.kap.prestasiVerif) pemilik = '<label class="form-label" for="pfUntuk">Prestasi milik</label><select id="pfUntuk" class="form-select mb-2"><option value="">— pilih atlet / pelatih —</option><optgroup label="Atlet">' +
    atl.map(a => '<option value="' + a.ID + '">' + esc(a.Nama) + ' · ' + esc(a.Cabor) + '</option>').join('') + '</optgroup><optgroup label="Pelatih">' +
    (v.pelatihSemua || []).map(x => '<option value="P:' + x.ID + '">' + esc(x.Nama) + ' · ' + esc(x.Cabor) + '</option>').join('') + '</optgroup></select>';
  openModal(p ? 'Ubah Prestasi' : 'Tambah Prestasi', pemilik +
    '<label class="form-label" for="pfKej">Nama kejuaraan <span class="req">*</span></label><input id="pfKej" class="form-control mb-2" maxlength="160" value="' + esc(p ? p.Kejuaraan : '') + '" placeholder="Contoh: Kejurnas Atletik Remaja 2026">' +
    '<div class="row g-2"><div class="col-6"><label class="form-label" for="pfTgl">Tanggal <span class="req">*</span></label><input id="pfTgl" type="date" class="form-control" max="' + todayISO() + '" value="' + esc(p ? p.Tanggal : '') + '"></div>' +
    '<div class="col-6"><label class="form-label" for="pfTingkat">Tingkat <span class="req">*</span></label><select id="pfTingkat" class="form-select">' + K.tingkat.map(t => '<option ' + (p && p.Tingkat === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>' +
    '<div class="col-6"><label class="form-label" for="pfMedali">Medali</label><select id="pfMedali" class="form-select">' + K.medali.map(m => '<option value="' + m + '" ' + (p && p.Medali === m ? 'selected' : '') + '>' + esc(m === 'TANPA' ? 'Tanpa medali' : K27_MEDALI[m][0]) + '</option>').join('') + '</select></div>' +
    '<div class="col-6"><label class="form-label" for="pfHasil">Hasil</label><input id="pfHasil" class="form-control" maxlength="80" value="' + esc(p ? p.Hasil : '') + '" placeholder="Juara 1, Peringkat 4, Finalis"></div>' +
    '<div class="col-6"><label class="form-label" for="pfNomor">Nomor / kategori</label><input id="pfNomor" class="form-control" maxlength="120" value="' + esc(p ? p.Nomor : '') + '" placeholder="Lari 100 m putra"></div>' +
    '<div class="col-6"><label class="form-label" for="pfLokasi">Lokasi</label><input id="pfLokasi" class="form-control" maxlength="120" value="' + esc(p ? p.Lokasi : '') + '" placeholder="Jakarta"></div></div>' +
    '<label class="form-label mt-2" for="pfKet">Keterangan</label><textarea id="pfKet" class="form-control" rows="2" maxlength="1000">' + esc(p ? p.Keterangan : '') + '</textarea>' +
    '<label class="form-label mt-2">Bukti (foto piagam/medali, opsional)</label><div class="d-flex gap-2 align-items-center"><label class="btn btn-outline-x mb-0"><i class="bi bi-camera"></i> Pilih foto<input type="file" accept="image/*" hidden onchange="k27FotoPrestasi(this)"></label><img id="pfPrev" alt="" style="height:56px;border-radius:10px;display:none"></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnPf"><i class="bi bi-check2"></i> Simpan</button>');
  App.k27.buktiPrs = '';
  $('#btnPf').onclick = () => {
    const b = $('#btnPf'), u = $('#pfUntuk') ? $('#pfUntuk').value : '';
    const d = { ID: p ? p.ID : '', Kejuaraan: $('#pfKej').value, Tanggal: $('#pfTgl').value, Tingkat: $('#pfTingkat').value, Medali: $('#pfMedali').value, Hasil: $('#pfHasil').value,
      Nomor: $('#pfNomor').value, Lokasi: $('#pfLokasi').value, Keterangan: $('#pfKet').value, bukti: App.k27.buktiPrs || '' };
    if (u.indexOf('P:') === 0) d.IDAkun = u.substring(2); else if (u) d.IDAtlet = u;
    if (v.kap.prestasiVerif && !p && !u) return showToast('Pilih pemilik', 'Pilih atlet atau pelatih pemilik prestasi.', 'warning');
    btnBusy(b, true, 'Menyimpan…');
    apiT('simpanPrestasi', d).then(r => { closeModal(); showToast('Prestasi tersimpan', r.message, 'success'); refreshData(false); })
      .catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
async function k27FotoPrestasi(inp) { const d = await k27Foto(inp, 1200); App.k27.buktiPrs = d; const im = $('#pfPrev'); if (im && d) { im.src = d; im.style.display = 'block'; } }
function k27BuktiPrestasi(id) { apiT('prestasiBukti', id).then(r => k27LihatGambar('Bukti prestasi', r.data.data)).catch(e => showToast('Gagal', e.message, 'danger')); }
function k27VerifPrestasi(id, setuju) {
  if (setuju) return apiT('verifikasiPrestasi', id, true, '').then(r => { showToast('Terverifikasi', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
  openModal('Tolak prestasi', '<label class="form-label" for="vpAl">Alasan penolakan</label><textarea id="vpAl" class="form-control" rows="3"></textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-danger" id="btnVp">Tolak</button>');
  $('#btnVp').onclick = () => apiT('verifikasiPrestasi', id, false, $('#vpAl').value).then(r => { closeModal(); showToast('Ditolak', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
}
async function k27HapusPrestasi(id) {
  if (!(await confirmP('Hapus prestasi?', 'Data prestasi ini akan dihapus permanen.', 'Hapus'))) return;
  apiT('hapusPrestasi', id).then(r => { showToast('Dihapus', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
}

// ════════════════════════════════════════════════════════════════════════════
// 3) LATIHAN — program, unit per tanggal, materi, hasil latihan atlet (+ foto bersama pelatih)
// ════════════════════════════════════════════════════════════════════════════
const K27_RPE = ['', 'Sangat ringan', 'Ringan', 'Cukup ringan', 'Sedang', 'Agak berat', 'Berat', 'Berat sekali', 'Sangat berat', 'Hampir maksimal', 'Maksimal'];
const K27_BUGAR = ['', 'Sangat lelah', 'Lelah', 'Biasa', 'Bugar', 'Sangat bugar'];
const K27_SESI = { PAGI: 'Pagi', SORE: 'Sore', MALAM: 'Malam' };
const K27_FOKUS_WARNA = { Fisik: '#B91C1C', Teknik: '#1D4ED8', Taktik: '#7C3AED', Mental: '#0F766E', Recovery: '#15803D', 'Tes & Pengukuran': '#B45309', 'Uji Coba / Tanding': '#BE185D' };
function k27LabelTgl(t) {
  const h = todayISO();
  if (t === h) return 'Hari ini'; if (t === k27Tgl(h, -1)) return 'Kemarin'; if (t === k27Tgl(h, 1)) return 'Besok';
  const d = new Date(t + 'T12:00:00'); return K27_HARI[d.getDay()] + ', ' + fmtDate(t);
}
function k27Materi(u) {
  const m = parseJSON(u.Materi, []);
  return m.length ? '<ol class="lat-materi">' + m.map(x => '<li><b>' + esc(x.nama) + '</b>' + (x.dosis ? ' <span class="mono">' + esc(x.dosis) + '</span>' : '') + (x.catatan ? '<div class="small text-muted">' + esc(x.catatan) + '</div>' : '') + '</li>').join('') + '</ol>' : '';
}
function k27UnitInfo(u) {
  return '<div class="d-flex flex-wrap gap-2 align-items-center small"><span class="lat-fokus" style="--f:' + (K27_FOKUS_WARNA[u.Fokus] || '#334155') + '">' + esc(u.Fokus) + '</span>' +
    '<span><i class="bi bi-clock"></i> ' + esc(K27_SESI[u.Sesi] || u.Sesi) + (u.JamMulai ? ' ' + esc(u.JamMulai) + (u.JamSelesai ? '–' + esc(u.JamSelesai) : '') : '') + '</span>' +
    '<span><i class="bi bi-hourglass"></i> ' + esc(u.DurasiMenit) + ' mnt</span>' + (u.TargetRPE ? '<span><i class="bi bi-speedometer2"></i> RPE ' + esc(u.TargetRPE) + '</span>' : '') +
    '<span><i class="bi bi-lightning-charge"></i> ' + esc(String(u.Intensitas || '').toLowerCase()) + '</span>' + (u.Lokasi ? '<span><i class="bi bi-geo-alt"></i> ' + esc(u.Lokasi) + '</span>' : '') +
    '<span><i class="bi bi-person-badge"></i> ' + esc(u.NamaPelatih || '-') + '</span>' + (u.Status === 'BATAL' ? pill('p-bad', 'bi-x-circle', 'Batal') : '') + '</div>';
}
function renderLatihan(el) { return V27().kap.latIsi ? k27LatihanAtlet(el) : k27LatihanKelola(el); }

function k27LatihanAtlet(el) {
  const v = V27(), L = v.latihan || {}, K = L.konst || {}, h = todayISO();
  const hasil = {}; (L.hasil || []).forEach(x => hasil[x.IDUnit] = x);
  const U = (L.unit || []).filter(u => u.Status !== 'BATAL').sort((a, b) => (a.Tanggal + a.Sesi).localeCompare(b.Tanggal + b.Sesi));
  const batasLama = k27Tgl(h, -(K.hariTelat || 3));
  const perlu = U.filter(u => u.Tanggal <= h && u.Tanggal >= batasLama && !hasil[u.ID]);
  const tab = App.k27.tab.latihan || 'kini';
  const kini = U.filter(u => u.Tanggal === h), datang = U.filter(u => u.Tanggal > h);
  const riw = (L.hasil || []).slice().sort((a, b) => String(b.Tanggal + b.Sesi).localeCompare(String(a.Tanggal + a.Sesi)));
  const kartu = u => {
    const r = hasil[u.ID], bisa = u.Tanggal <= h && u.Tanggal >= batasLama && (!r || r.Status !== 'DIULAS');
    return '<div class="card-x lat-kartu' + (r ? ' terisi' : '') + '"><div class="card-pad"><div class="d-flex flex-wrap gap-2 align-items-baseline"><span class="lat-tgl">' + esc(k27LabelTgl(u.Tanggal)) + '</span><b class="grow">' + esc(u.Judul) + '</b>' +
      (r ? (r.Status === 'DIULAS' ? pill('p-ok', 'bi-chat-left-text', 'Diulas pelatih') : pill('p-info', 'bi-send-check', 'Hasil terkirim')) : (u.Tanggal <= h ? pill('p-warn', 'bi-pencil-square', 'Belum diisi') : '')) + '</div>' +
      k27UnitInfo(u) + k27Materi(u) + (u.Catatan ? '<p class="small mb-2">' + esc(u.Catatan) + '</p>' : '') +
      (u.Tautan ? '<a class="small" href="' + esc(u.Tautan) + '" target="_blank" rel="noopener"><i class="bi bi-link-45deg"></i> Materi pendukung</a>' : '') +
      (r && r.Kehadiran === 'HADIR' ? '<div class="lat-ringkas"><span>RPE <b>' + esc(r.RPE) + '</b></span><span>Beban <b>' + k27Angka(r.Beban) + '</b></span><span>Kondisi <b>' + esc(K27_BUGAR[r.Kebugaran] || '-') + '</b></span>' +
        (Number(r.Nyeri) > 0 ? '<span>Nyeri <b>' + esc(r.Nyeri) + '/10</b></span>' : '') + '</div>' : r ? '<div class="small mt-2">Kehadiran: <b>' + esc(r.Kehadiran) + '</b></div>' : '') +
      (r && r.Umpan ? '<div class="lat-umpan"><i class="bi bi-chat-left-quote"></i><div><b>' + esc(r.NamaPengulas || 'Pelatih') + ':</b> ' + esc(r.Umpan) + '</div></div>' : '') +
      (bisa ? '<button class="btn ' + (r ? 'btn-outline-x' : 'btn-orange') + ' w-100 mt-2 lat-isi" onclick="k27HasilForm(\'' + u.ID + '\')"><i class="bi bi-camera"></i> ' + (r ? 'Ubah hasil latihan' : 'Isi hasil latihan') + '</button>' : '') + '</div></div>';
  };
  let isi;
  if (tab === 'jadwal') isi = datang.length ? datang.map(kartu).join('') : emptyState('bi-calendar2', 'Belum ada jadwal', 'Unit latihan yang disusun pelatih untuk 2 minggu ke depan tampil di sini.');
  else if (tab === 'riwayat') isi = riw.length ? riw.map(r => { const u = (L.unit || []).find(x => x.ID === r.IDUnit); return u ? kartu(u) : k27KartuHasilLama(r); }).join('')
    : emptyState('bi-clock-history', 'Belum ada hasil latihan', 'Hasil yang Anda kirim tampil di sini beserta umpan balik pelatih.');
  else {
    const daftar = perlu.concat(kini.filter(u => hasil[u.ID]));
    isi = daftar.length ? daftar.map(kartu).join('') : emptyState('bi-calendar2-check', 'Tidak ada latihan untuk diisi', kini.length ? 'Semua hasil latihan hari ini sudah terkirim.' : 'Belum ada unit latihan hari ini dari pelatih.');
  }
  el.innerHTML = pageHead('Latihan', 'Latihan & Hasil', 'Lihat materi latihan dari pelatih/S&C. Setelah latihan, isi hasil latihan dan ambil foto bersama pelatih yang melatih. Hasil langsung terlihat pelatih dan Tim Monitoring.') +
    '<div class="card-x mb-3">' + k27Tabs('latihan', [['kini', 'Perlu diisi', perlu.length || ''], ['jadwal', 'Jadwal latihan'], ['riwayat', 'Riwayat hasil']], tab) + '</div><div class="d-grid gap-3">' + isi + '</div>';
}
function k27KartuHasilLama(r) {
  return '<div class="card-x lat-kartu terisi"><div class="card-pad"><div class="d-flex flex-wrap gap-2 align-items-baseline"><span class="lat-tgl">' + esc(k27LabelTgl(r.Tanggal)) + '</span><b class="grow">Latihan ' + esc(K27_SESI[r.Sesi] || r.Sesi) + '</b>' +
    (r.Status === 'DIULAS' ? pill('p-ok', 'bi-chat-left-text', 'Diulas pelatih') : pill('p-info', 'bi-send-check', 'Hasil terkirim')) + '</div>' +
    (r.Kehadiran === 'HADIR' ? '<div class="lat-ringkas"><span>RPE <b>' + esc(r.RPE) + '</b></span><span>Beban <b>' + k27Angka(r.Beban) + '</b></span><span>Kondisi <b>' + esc(K27_BUGAR[r.Kebugaran] || '-') + '</b></span></div>' : '<div class="small mt-2">Kehadiran: <b>' + esc(r.Kehadiran) + '</b></div>') +
    (r.Umpan ? '<div class="lat-umpan"><i class="bi bi-chat-left-quote"></i><div><b>' + esc(r.NamaPengulas || 'Pelatih') + ':</b> ' + esc(r.Umpan) + '</div></div>' : '') + '</div></div>';
}
function k27HasilForm(idUnit) {
  const v = V27(), L = v.latihan || {}, K = L.konst || {}, u = (L.unit || []).find(x => x.ID === idUnit); if (!u) return;
  const r = (L.hasil || []).find(x => x.IDUnit === idUnit) || {};
  App.k27.hf = { foto: '', RPE: r.RPE || '', Kebugaran: r.Kebugaran || '', Kehadiran: r.Kehadiran || 'HADIR', Capaian: r.Capaian || '' };
  const skala = (k, n0, n1, lbl) => '<div class="lat-skala" role="radiogroup" data-k="' + k + '">' + Array.from({ length: n1 - n0 + 1 }, (_, i) => n0 + i).map(n => '<button type="button" role="radio" aria-checked="' + (String(App.k27.hf[k]) === String(n)) +
    '" class="' + (String(App.k27.hf[k]) === String(n) ? 'on' : '') + '" onclick="k27SetHf(\'' + k + '\',\'' + n + '\')" title="' + esc(lbl[n] || '') + '">' + n + '</button>').join('') + '</div>' +
    '<div class="small text-muted" id="hfL_' + k + '">' + esc(lbl[App.k27.hf[k]] || 'Pilih salah satu') + '</div>';
  const seg = (k, opsi) => '<div class="lat-seg" data-k="' + k + '">' + opsi.map(o => '<button type="button" class="' + (App.k27.hf[k] === o[0] ? 'on' : '') + '" onclick="k27SetHf(\'' + k + '\',\'' + o[0] + '\')">' + esc(o[1]) + '</button>').join('') + '</div>';
  openModal('Hasil latihan · ' + u.Judul,
    '<div class="small text-muted mb-2">' + esc(k27LabelTgl(u.Tanggal)) + ' · ' + esc(K27_SESI[u.Sesi] || u.Sesi) + ' · pelatih ' + esc(u.NamaPelatih || '-') + '</div>' +
    '<label class="form-label">Kehadiran</label>' + seg('Kehadiran', [['HADIR', 'Hadir'], ['IZIN', 'Izin'], ['SAKIT', 'Sakit'], ['ALPA', 'Tidak hadir']]) +
    '<div id="hfHadir" ' + (App.k27.hf.Kehadiran === 'HADIR' ? '' : 'hidden') + '>' +
    '<label class="form-label mt-3" for="hfDur">Durasi latihan (menit)</label><input id="hfDur" type="number" inputmode="numeric" min="5" max="480" class="form-control" value="' + esc(r.DurasiMenit || u.DurasiMenit || '') + '">' +
    '<label class="form-label mt-3">Seberapa berat latihannya? (RPE)</label>' + skala('RPE', 1, 10, K27_RPE) +
    '<label class="form-label mt-3">Kondisi badan setelah latihan</label>' + skala('Kebugaran', 1, 5, K27_BUGAR) +
    '<label class="form-label mt-3" for="hfNyeri">Nyeri / keluhan <b id="hfNyeriV">' + esc(r.Nyeri || 0) + '</b>/10</label><input id="hfNyeri" type="range" class="form-range" min="0" max="10" value="' + esc(r.Nyeri || 0) + '" oninput="$(\'#hfNyeriV\').textContent=this.value;$(\'#hfLokWrap\').hidden=this.value===\'0\'">' +
    '<div id="hfLokWrap" ' + (Number(r.Nyeri) > 0 ? '' : 'hidden') + '><input id="hfLok" class="form-control" maxlength="120" placeholder="Lokasi nyeri, mis. betis kiri" value="' + esc(r.LokasiNyeri || '') + '"></div>' +
    '<label class="form-label mt-3">Target latihan</label>' + seg('Capaian', [['TERCAPAI', 'Tercapai'], ['SEBAGIAN', 'Sebagian'], ['BELUM', 'Belum']]) +
    '<div class="lat-foto mt-3"><div class="form-section-title mb-1"><i class="bi bi-people"></i> Foto bersama pelatih ' + (K.fotoWajib ? '<span class="req">*</span>' : '(opsional)') + '</div>' +
    '<label class="form-label" for="hfPel">Pelatih yang melatih</label><select id="hfPel" class="form-select mb-2">' + (L.pelatih || []).map(p => '<option value="' + p.ID + '" ' + ((r.IDPelatihFoto || u.IDPelatih) === p.ID ? 'selected' : '') + '>' + esc(p.Nama) + ' · ' + esc(k27Peran(p.Peran)) + '</option>').join('') + '</select>' +
    '<div class="d-flex gap-2 align-items-center"><label class="btn btn-navy mb-0"><i class="bi bi-camera"></i> ' + (r.adaFoto ? 'Ganti foto' : 'Ambil foto') + '<input type="file" accept="image/*" capture="user" hidden onchange="k27FotoHasil(this)"></label>' +
    '<img id="hfPrev" alt="Pratinjau foto" style="height:64px;border-radius:12px;display:none">' + (r.adaFoto ? '<span class="small text-muted">Foto sudah terkirim</span>' : '') + '</div>' +
    '<div class="small text-muted mt-1">Pastikan wajah Anda dan pelatih terlihat jelas.</div></div></div>' +
    '<label class="form-label mt-3" for="hfCat">Catatan untuk pelatih</label><textarea id="hfCat" class="form-control" rows="2" maxlength="1500" placeholder="Apa yang sudah baik, apa yang masih sulit">' + esc(r.Catatan || '') + '</textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnHf"><i class="bi bi-send"></i> Kirim hasil</button>');
  $('#btnHf').onclick = () => {
    const f = App.k27.hf, b = $('#btnHf');
    const d = { IDUnit: idUnit, Kehadiran: f.Kehadiran, Catatan: $('#hfCat').value };
    if (f.Kehadiran === 'HADIR') {
      Object.assign(d, { DurasiMenit: $('#hfDur').value, RPE: f.RPE, Kebugaran: f.Kebugaran, Nyeri: $('#hfNyeri').value, LokasiNyeri: $('#hfLok').value, Capaian: f.Capaian, IDPelatihFoto: $('#hfPel').value, foto: f.foto || '' });
      if (!f.RPE) return showToast('Lengkapi', 'Pilih seberapa berat latihannya (RPE).', 'warning');
      if (!f.Kebugaran) return showToast('Lengkapi', 'Pilih kondisi badan setelah latihan.', 'warning');
      if (!f.Capaian) return showToast('Lengkapi', 'Pilih capaian target latihan.', 'warning');
      if (K.fotoWajib && !f.foto && !r.adaFoto) return showToast('Foto bersama pelatih', 'Ambil foto bersama pelatih yang melatih.', 'warning');
    }
    btnBusy(b, true, 'Mengirim…');
    apiT('kirimHasilLatihan', d).then(res => { closeModal(); showToast('Hasil latihan terkirim', res.message, 'success'); try { navigator.vibrate && navigator.vibrate([40, 50, 120]); } catch (e) {} refreshData(false); })
      .catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function k27SetHf(k, val) {
  App.k27.hf[k] = val;
  $$('.modal.show [data-k="' + k + '"] button').forEach(b => { const on = b.textContent.trim() === val || b.getAttribute('onclick').indexOf("'" + val + "'") > -1; b.classList.toggle('on', on); if (b.hasAttribute('aria-checked')) b.setAttribute('aria-checked', on); });
  const l = $('#hfL_' + k); if (l) l.textContent = (k === 'RPE' ? K27_RPE : K27_BUGAR)[val] || '';
  if (k === 'Kehadiran') $('#hfHadir').hidden = val !== 'HADIR';
}
async function k27FotoHasil(inp) { const d = await k27Foto(inp, 900); App.k27.hf.foto = d; const im = $('#hfPrev'); if (im && d) { im.src = d; im.style.display = 'block'; } }

// ── pelatih / S&C / monitoring
function k27LatData(dari, sampai, cabor) {
  const key = dari + '|' + sampai + '|' + (cabor || '');
  if (App.k27.cache.lat && App.k27.cache.lat.key === key) return Promise.resolve(App.k27.cache.lat.data);
  return apiT('getDataLatihan', dari, sampai, cabor || '').then(r => { App.k27.cache.lat = { key: key, data: r.data }; return r.data; });
}
function k27TargetAtlet(u) {
  if (u.Sasaran && u.Sasaran !== 'SEMUA') return parseJSON(u.Sasaran, []).length;
  return (App.data.atlet || []).filter(a => a.Cabor === u.Cabor && a.Arsip !== 'YA').length;
}
function k27LatihanKelola(el) {
  const v = V27(), L = v.latihan || {}, kelola = !!v.kap.latKelola, tab = App.k27.tab.latihan || 'kalender';
  const f = App.k27.f.lat || (App.k27.f.lat = { minggu: 0, cabor: '' });
  const semuaCabor = !is('PELATIH');
  const cbL = Array.from(new Set((L.program || []).map(p => p.Cabor).concat((L.unit || []).map(u => u.Cabor)).concat(App.data.cabor || []))).filter(x => x).sort();
  const filt = x => !f.cabor || x.Cabor === f.cabor;
  const aksi = kelola ? '<button class="btn btn-outline-x" onclick="k27ProgramForm()"><i class="bi bi-journal-plus"></i> Buat Program</button><button class="btn btn-orange" onclick="k27UnitForm()"><i class="bi bi-plus-lg"></i> Tambah Unit Latihan</button>' : '';
  const judul = is('SC') ? 'Program Latihan S&C' : kelola ? 'Program Latihan' : 'Program & Hasil Latihan';
  let isi = '';
  if (tab === 'program') {
    const P = (L.program || []).filter(filt).sort((a, b) => String(b.TglMulai).localeCompare(String(a.TglMulai)));
    isi = P.length ? '<div class="d-grid gap-2">' + P.map(p => {
      const nU = (L.unit || []).filter(u => u.IDProgram === p.ID).length, sas = p.Sasaran === 'SEMUA' ? 'Semua atlet ' + p.Cabor : parseJSON(p.Sasaran, []).length + ' atlet';
      return '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 align-items-baseline"><b class="grow">' + esc(p.Judul) + '</b>' + pill(p.Status === 'AKTIF' ? 'p-ok' : 'p-mute', 'bi-circle-fill', p.Status === 'AKTIF' ? 'Aktif' : p.Status === 'SELESAI' ? 'Selesai' : 'Arsip') + '</div>' +
        '<div class="small text-muted">' + esc(p.Cabor) + ' · ' + esc(p.Fase) + ' · ' + fmtDate(p.TglMulai) + ' – ' + fmtDate(p.TglSelesai) + ' · ' + esc(sas) + ' · ' + nU + ' unit (±2 minggu)</div>' +
        (p.Tujuan ? '<p class="small mb-1 mt-1">' + esc(p.Tujuan) + '</p>' : '') + '<div class="small text-muted">Disusun ' + esc(p.NamaPembuat) + ' (' + esc(k27Peran(p.PeranPembuat)) + ')</div>' +
        (kelola ? '<div class="d-flex flex-wrap gap-2 mt-2"><button class="btn btn-sm btn-orange" onclick="k27UnitForm(null,{IDProgram:\'' + p.ID + '\'})"><i class="bi bi-plus"></i> Unit</button><button class="btn btn-sm btn-outline-x" onclick="k27ProgramForm(\'' + p.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>' +
          '<button class="btn btn-sm btn-outline-danger" onclick="k27HapusProgram(\'' + p.ID + '\')" aria-label="Hapus program"><i class="bi bi-trash"></i></button></div>' : '') + '</div>';
    }).join('') + '</div>' : emptyState('bi-journal', 'Belum ada program', kelola ? 'Tekan "Buat Program" untuk menyusun periodisasi, lalu tambahkan unit latihan per tanggal.' : 'Program yang disusun pelatih/S&C tampil di sini.');
  } else if (tab === 'hasil') {
    isi = '<div id="latHasilBox">' + skeleton(2) + '</div>';
  } else {
    const senin = k27Tgl(todayISO(), -((new Date().getDay() + 6) % 7) + f.minggu * 7);
    const hari = Array.from({ length: 7 }, (_, i) => k27Tgl(senin, i));
    const U = (L.unit || []).filter(filt).filter(u => u.Tanggal >= hari[0] && u.Tanggal <= hari[6]);
    isi = '<div class="d-flex align-items-center gap-2 mb-3"><button class="btn btn-outline-x btn-sm" onclick="App.k27.f.lat.minggu--;renderSection(\'latihan\')" aria-label="Minggu sebelumnya"><i class="bi bi-chevron-left"></i></button>' +
      '<b class="grow text-center">' + fmtDate(hari[0]) + ' – ' + fmtDate(hari[6]) + '</b><button class="btn btn-outline-x btn-sm" onclick="App.k27.f.lat.minggu++;renderSection(\'latihan\')" aria-label="Minggu berikutnya"><i class="bi bi-chevron-right"></i></button>' +
      (f.minggu ? '<button class="btn btn-sm btn-link" onclick="App.k27.f.lat.minggu=0;renderSection(\'latihan\')">Minggu ini</button>' : '') + '</div>' +
      '<div class="lat-minggu">' + hari.map(t => {
        const uu = U.filter(u => u.Tanggal === t).sort((a, b) => (a.Sesi + a.JamMulai).localeCompare(b.Sesi + b.JamMulai));
        return '<div class="lat-hari' + (t === todayISO() ? ' kini' : '') + '"><div class="lat-hari-h">' + esc(k27LabelTgl(t)) + '</div>' + (uu.length ? uu.map(u => {
          const n = (L.jumlahHasil || {})[u.ID] || 0, tg = k27TargetAtlet(u);
          return '<button class="lat-unit" style="--f:' + (K27_FOKUS_WARNA[u.Fokus] || '#334155') + '" onclick="k27UnitDetail(\'' + u.ID + '\')"><span class="small">' + esc(K27_SESI[u.Sesi] || u.Sesi) + (u.JamMulai ? ' ' + esc(u.JamMulai) : '') + (semuaCabor ? ' · ' + esc(u.Cabor) : '') + '</span>' +
            '<b>' + esc(u.Judul) + '</b><span class="small">' + esc(u.Fokus) + ' · ' + esc(u.NamaPelatih || '') + '</span>' +
            (u.Status === 'BATAL' ? '<span class="small text-danger">Batal</span>' : u.Tanggal <= todayISO() ? '<span class="lat-isi-bar"><i style="width:' + (tg ? Math.min(100, Math.round(n / tg * 100)) : 0) + '%"></i></span><span class="small">' + n + '/' + tg + ' atlet mengisi</span>' : '') + '</button>';
        }).join('') : '<div class="small text-muted">—</div>') + '</div>';
      }).join('') + '</div>';
  }
  el.innerHTML = pageHead('Latihan', judul, kelola ? 'Susun program per fase, lalu unit latihan per tanggal lengkap dengan materi. Atlet mengisi hasil latihan + foto bersama pelatih setelah latihan.' :
    'Unit latihan yang disusun pelatih & S&C dan hasil latihan atlet.', aksi) +
    '<div class="card-x">' + k27Tabs('latihan', [['kalender', 'Kalender unit'], ['program', 'Program'], ['hasil', 'Hasil terbaru']], tab) +
    (semuaCabor ? '<div class="px-3 pt-3">' + k27Sel('lat', 'cabor', [['', 'Semua cabor']].concat(cbL.map(c => [c, c]))) + '</div>' : '') + '<div class="card-pad">' + isi + '</div></div>';
  if (tab === 'hasil') k27LatData(k27Tgl(todayISO(), -13), todayISO(), f.cabor || (is('PELATIH') ? App.user.Cabor : '')).then(d => {
    const box = $('#latHasilBox'); if (!box) return;
    const H = d.hasil.slice().sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
    box.innerHTML = H.length ? '<div class="table-wrap"><table class="table-x stack"><thead><tr><th>Tanggal</th><th>Atlet</th><th>Unit</th><th>Hadir</th><th>RPE</th><th>Beban</th><th>Kondisi</th><th>Nyeri</th><th></th></tr></thead><tbody>' +
      H.map(r => { const u = d.unit.find(x => x.ID === r.IDUnit) || {};
        return '<tr><td>' + fmtDate(r.Tanggal) + '</td><td><b>' + esc(r.NamaAtlet) + '</b><div class="small text-muted">' + esc(r.Cabor) + '</div></td><td>' + esc(u.Judul || '-') + '</td><td>' + esc(r.Kehadiran) + '</td><td>' + esc(r.RPE || '-') +
          '</td><td>' + k27Angka(r.Beban) + '</td><td>' + esc(K27_BUGAR[r.Kebugaran] || '-') + '</td><td>' + (Number(r.Nyeri) >= 4 ? '<b class="text-danger">' + esc(r.Nyeri) + '</b>' : esc(r.Nyeri || '-')) + '</td><td class="text-end text-nowrap">' +
          (r.adaFoto ? '<button class="btn btn-sm btn-outline-x" onclick="k27LihatFotoHasil(\'' + r.ID + '\')" aria-label="Foto bersama pelatih"><i class="bi bi-image"></i></button> ' : '') +
          (kelola ? '<button class="btn btn-sm ' + (r.Umpan ? 'btn-outline-x' : 'btn-navy') + '" onclick="k27Ulas(\'' + r.ID + '\')"><i class="bi bi-chat-left-text"></i> ' + (r.Umpan ? 'Ubah' : 'Umpan') + '</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : emptyState('bi-inbox', 'Belum ada hasil', 'Hasil latihan atlet 14 hari terakhir tampil di sini.');
  }).catch(e => { const box = $('#latHasilBox'); if (box) box.innerHTML = emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
}
function k27LihatFotoHasil(id) { apiT('fotoLatihan', id).then(r => k27LihatGambar('Foto bersama pelatih', r.data.data)).catch(e => showToast('Gagal', e.message, 'danger')); }
function k27Ulas(id) {
  const r = ((App.k27.cache.lat || {}).data || { hasil: [] }).hasil.find(x => x.ID === id) || {};
  openModal('Umpan balik untuk ' + (r.NamaAtlet || 'atlet'), (r.Catatan ? '<div class="small mb-2"><b>Catatan atlet:</b> ' + esc(r.Catatan) + '</div>' : '') +
    '<label class="form-label" for="ulUmpan">Umpan balik</label><textarea id="ulUmpan" class="form-control" rows="3" maxlength="1000">' + esc(r.Umpan || '') + '</textarea>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="btnUl">Kirim</button>');
  $('#btnUl').onclick = () => apiT('ulasHasilLatihan', id, $('#ulUmpan').value).then(x => { closeModal(); showToast('Terkirim', x.message, 'success'); App.k27.cache.lat = null; renderSection(App.section); })
    .catch(e => showToast('Gagal', e.message, 'danger'));
}
function k27UnitDetail(id) {
  const v = V27(), L = v.latihan || {}, u = (L.unit || []).find(x => x.ID === id); if (!u) return;
  const kelola = !!v.kap.latKelola;
  openModal(u.Judul, '<div class="small text-muted mb-1">' + esc(k27LabelTgl(u.Tanggal)) + ' · ' + esc(u.Cabor) + '</div>' + k27UnitInfo(u) + k27Materi(u) + (u.Catatan ? '<p class="small">' + esc(u.Catatan) + '</p>' : '') +
    (u.Tautan ? '<a class="small" href="' + esc(u.Tautan) + '" target="_blank" rel="noopener"><i class="bi bi-link-45deg"></i> Materi pendukung</a>' : '') +
    '<div class="form-section-title mt-3 mb-2"><i class="bi bi-people"></i> Hasil atlet</div><div id="udHasil">' + skeleton(1) + '</div>',
    (kelola ? '<button class="btn btn-outline-danger" onclick="k27HapusUnit(\'' + id + '\')"><i class="bi bi-trash"></i> Hapus</button><button class="btn btn-outline-x" onclick="closeModal();setTimeout(()=>k27UnitForm(null,Object.assign({},V27().latihan.unit.find(x=>x.ID===\'' + id + '\'),{ID:\'\',Tanggal:todayISO(),Status:\'TERJADWAL\'})),300)"><i class="bi bi-copy"></i> Salin</button>' +
      '<button class="btn btn-navy" onclick="closeModal();setTimeout(()=>k27UnitForm(\'' + id + '\'),300)"><i class="bi bi-pencil"></i> Ubah</button>' : '<button class="btn btn-outline-x" data-bs-dismiss="modal">Tutup</button>'), 'lg');
  apiT('getDataLatihan', u.Tanggal, u.Tanggal, u.Cabor).then(r => {
    const box = $('#udHasil'); if (!box) return;
    App.k27.cache.lat = { key: 'unit', data: r.data };
    const H = r.data.hasil.filter(h => h.IDUnit === id), sudah = {}; H.forEach(h => sudah[h.IDAtlet] = 1);
    const sas = u.Sasaran && u.Sasaran !== 'SEMUA' ? parseJSON(u.Sasaran, []) : null;
    const belum = r.data.atlet.filter(a => a.Cabor === u.Cabor && (!sas || sas.indexOf(a.ID) > -1) && !sudah[a.ID]);
    box.innerHTML = (H.length ? '<div class="d-grid gap-2">' + H.map(h => '<div class="lat-hasil-row"><div class="grow"><b>' + esc(h.NamaAtlet) + '</b> ' + (h.Kehadiran === 'HADIR' ? '' : pill('p-mute', 'bi-dash-circle', h.Kehadiran)) +
      (h.Kehadiran === 'HADIR' ? '<div class="small">RPE <b>' + esc(h.RPE) + '</b> · beban ' + k27Angka(h.Beban) + ' · ' + esc(K27_BUGAR[h.Kebugaran] || '') + (Number(h.Nyeri) ? ' · nyeri ' + esc(h.Nyeri) + (h.LokasiNyeri ? ' (' + esc(h.LokasiNyeri) + ')' : '') : '') +
        ' · target ' + esc(String(h.Capaian || '').toLowerCase()) + '</div>' : '') + (h.Catatan ? '<div class="small text-muted">"' + esc(h.Catatan) + '"</div>' : '') +
      (h.Umpan ? '<div class="small"><i class="bi bi-chat-left-quote"></i> ' + esc(h.Umpan) + '</div>' : '') + '</div><div class="d-flex gap-1">' +
      (h.adaFoto ? '<button class="btn btn-sm btn-outline-x" onclick="k27LihatFotoHasil(\'' + h.ID + '\')" aria-label="Foto bersama pelatih"><i class="bi bi-image"></i></button>' : '') +
      (kelola ? '<button class="btn btn-sm btn-outline-x" onclick="k27Ulas(\'' + h.ID + '\')" aria-label="Umpan balik"><i class="bi bi-chat-left-text"></i></button>' : '') + '</div></div>').join('') + '</div>'
      : '<p class="small text-muted">Belum ada atlet yang mengisi.</p>') +
      (belum.length && u.Tanggal <= todayISO() ? '<div class="small mt-2"><b>Belum mengisi (' + belum.length + '):</b> ' + belum.map(a => esc(a.Nama)).join(', ') + '</div>' : '');
  }).catch(e => { const box = $('#udHasil'); if (box) box.innerHTML = '<p class="small text-danger">' + esc(e.message) + '</p>'; });
}
function k27ProgramForm(id) {
  const v = V27(), L = v.latihan || {}, K = L.konst || {}, p = id ? (L.program || []).find(x => x.ID === id) : null;
  const pilihCabor = !is('PELATIH');
  openModal(p ? 'Ubah Program Latihan' : 'Buat Program Latihan',
    '<label class="form-label" for="pgJudul">Judul program <span class="req">*</span></label><input id="pgJudul" class="form-control mb-2" maxlength="160" value="' + esc(p ? p.Judul : '') + '" placeholder="Contoh: Persiapan Kejurnas Juli 2027">' +
    '<div class="row g-2">' + (pilihCabor ? '<div class="col-sm-6"><label class="form-label" for="pgCabor">Cabor <span class="req">*</span></label><select id="pgCabor" class="form-select">' + (App.data.cabor || []).map(c => '<option ' + (p && p.Cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' : '') +
    '<div class="col-sm-6"><label class="form-label" for="pgFase">Fase periodisasi <span class="req">*</span></label><select id="pgFase" class="form-select">' + (K.fase || []).map(f => '<option ' + (p && p.Fase === f ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div>' +
    '<div class="col-6"><label class="form-label" for="pgMulai">Mulai</label><input id="pgMulai" type="date" class="form-control" value="' + esc(p ? p.TglMulai : todayISO()) + '"></div>' +
    '<div class="col-6"><label class="form-label" for="pgSelesai">Selesai</label><input id="pgSelesai" type="date" class="form-control" value="' + esc(p ? p.TglSelesai : k27Tgl(todayISO(), 27)) + '"></div></div>' +
    '<label class="form-label mt-2" for="pgTujuan">Tujuan / target</label><textarea id="pgTujuan" class="form-control" rows="2" maxlength="1500">' + esc(p ? p.Tujuan : '') + '</textarea>' +
    '<label class="form-label mt-2" for="pgCat">Catatan</label><textarea id="pgCat" class="form-control" rows="2" maxlength="1500">' + esc(p ? p.Catatan : '') + '</textarea>' +
    (p ? '<label class="form-label mt-2" for="pgStatus">Status</label><select id="pgStatus" class="form-select">' + [['AKTIF', 'Aktif'], ['SELESAI', 'Selesai'], ['ARSIP', 'Arsip']].map(s => '<option value="' + s[0] + '" ' + (p.Status === s[0] ? 'selected' : '') + '>' + s[1] + '</option>').join('') + '</select>' : '') +
    '<p class="small text-muted mt-2 mb-0">Sasaran: semua atlet cabor. Unit tertentu dapat dibatasi ke atlet tertentu saat menambah unit.</p>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnPg">Simpan</button>');
  $('#btnPg').onclick = () => {
    const b = $('#btnPg'); btnBusy(b, true, 'Menyimpan…');
    apiT('simpanProgramLatihan', { ID: p ? p.ID : '', Judul: $('#pgJudul').value, Cabor: pilihCabor ? $('#pgCabor').value : App.user.Cabor, Fase: $('#pgFase').value, TglMulai: $('#pgMulai').value,
      TglSelesai: $('#pgSelesai').value, Tujuan: $('#pgTujuan').value, Catatan: $('#pgCat').value, Status: $('#pgStatus') ? $('#pgStatus').value : 'AKTIF' })
      .then(r => { closeModal(); showToast('Program tersimpan', r.message, 'success'); refreshData(false); }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
async function k27HapusProgram(id) {
  if (!(await confirmP('Hapus program?', 'Program beserta unit latihannya dihapus. Program yang sudah punya hasil latihan tidak dapat dihapus.', 'Hapus'))) return;
  apiT('hapusProgramLatihan', id).then(r => { showToast('Dihapus', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
}
async function k27HapusUnit(id) {
  if (!(await confirmP('Hapus unit latihan?', 'Unit yang sudah punya hasil latihan hanya ditandai Batal.', 'Hapus'))) return;
  apiT('hapusUnitLatihan', id).then(r => { closeModal(); showToast('Unit latihan', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
}
function k27UnitForm(id, isi) {
  const v = V27(), L = v.latihan || {}, K = L.konst || {};
  const u = id ? (L.unit || []).find(x => x.ID === id) : Object.assign({ Sesi: 'PAGI', Fokus: 'Teknik', Intensitas: 'SEDANG', DurasiMenit: 90, Tanggal: todayISO(), IDPelatih: App.user.ID }, isi || {});
  if (!u) return;
  App.k27.materi = parseJSON(u.Materi, []).length ? parseJSON(u.Materi, []) : [{ nama: '', dosis: '', catatan: '' }];
  const prog = (L.program || []).filter(p => p.Status === 'AKTIF' || p.ID === u.IDProgram);
  const pilihCabor = !is('PELATIH');
  const pel = L.pelatih || [];
  openModal(id ? 'Ubah Unit Latihan' : 'Tambah Unit Latihan',
    '<div class="row g-2"><div class="col-sm-6"><label class="form-label" for="ufProg">Program</label><select id="ufProg" class="form-select"><option value="">— tanpa program —</option>' +
    prog.map(p => '<option value="' + p.ID + '" ' + (u.IDProgram === p.ID ? 'selected' : '') + '>' + esc(p.Judul) + (pilihCabor ? ' · ' + esc(p.Cabor) : '') + '</option>').join('') + '</select></div>' +
    (pilihCabor ? '<div class="col-sm-6"><label class="form-label" for="ufCabor">Cabor (bila tanpa program)</label><select id="ufCabor" class="form-select">' + (App.data.cabor || []).map(c => '<option ' + (u.Cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' : '') +
    '<div class="col-6 col-sm-4"><label class="form-label" for="ufTgl">Tanggal <span class="req">*</span></label><input id="ufTgl" type="date" class="form-control" value="' + esc(u.Tanggal || '') + '"></div>' +
    '<div class="col-6 col-sm-4"><label class="form-label" for="ufSesi">Sesi</label><select id="ufSesi" class="form-select">' + (K.sesi || []).map(s => '<option value="' + s + '" ' + (u.Sesi === s ? 'selected' : '') + '>' + esc(K27_SESI[s] || s) + '</option>').join('') + '</select></div>' +
    '<div class="col-6 col-sm-2"><label class="form-label" for="ufJm">Mulai</label><input id="ufJm" type="time" class="form-control" value="' + esc(u.JamMulai || '') + '"></div>' +
    '<div class="col-6 col-sm-2"><label class="form-label" for="ufJs">Selesai</label><input id="ufJs" type="time" class="form-control" value="' + esc(u.JamSelesai || '') + '"></div>' +
    '<div class="col-sm-8"><label class="form-label" for="ufJudul">Judul / topik <span class="req">*</span></label><input id="ufJudul" class="form-control" maxlength="160" value="' + esc(u.Judul || '') + '" placeholder="Contoh: Akselerasi 0–30 m"></div>' +
    '<div class="col-sm-4"><label class="form-label" for="ufFokus">Fokus</label><select id="ufFokus" class="form-select">' + (K.fokus || []).map(f => '<option ' + (u.Fokus === f ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div></div>' +
    '<div class="form-section-title mt-3 mb-2"><i class="bi bi-list-ol"></i> Materi latihan <span class="req">*</span></div><div id="ufMateri"></div>' +
    '<button type="button" class="btn btn-sm btn-outline-x mt-1" onclick="App.k27.materi.push({nama:\'\',dosis:\'\',catatan:\'\'});k27MateriRender()"><i class="bi bi-plus"></i> Tambah materi</button>' +
    '<div class="row g-2 mt-1"><div class="col-6 col-sm-3"><label class="form-label" for="ufDur">Durasi (mnt)</label><input id="ufDur" type="number" min="10" max="480" class="form-control" value="' + esc(u.DurasiMenit || 90) + '"></div>' +
    '<div class="col-6 col-sm-3"><label class="form-label" for="ufRpe">Target RPE</label><input id="ufRpe" type="number" min="1" max="10" class="form-control" value="' + esc(u.TargetRPE || '') + '"></div>' +
    '<div class="col-sm-6"><label class="form-label" for="ufInt">Intensitas</label><select id="ufInt" class="form-select">' + (K.intensitas || []).map(i => '<option value="' + i + '" ' + (u.Intensitas === i ? 'selected' : '') + '>' + esc(i.charAt(0) + i.slice(1).toLowerCase()) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="ufLok">Lokasi</label><input id="ufLok" class="form-control" maxlength="120" value="' + esc(u.Lokasi || '') + '"></div>' +
    '<div class="col-sm-6"><label class="form-label" for="ufPel">Pelatih yang melatih</label><select id="ufPel" class="form-select">' + pel.map(p => '<option value="' + p.ID + '" ' + ((u.IDPelatih || App.user.ID) === p.ID ? 'selected' : '') + '>' + esc(p.Nama) + ' · ' + esc(k27Peran(p.Peran)) + '</option>').join('') + '</select></div></div>' +
    '<label class="form-label mt-2" for="ufTaut">Tautan materi (video/dokumen, opsional)</label><input id="ufTaut" type="url" class="form-control" maxlength="500" value="' + esc(u.Tautan || '') + '" placeholder="https://">' +
    '<label class="form-label mt-2" for="ufCat">Catatan untuk atlet</label><textarea id="ufCat" class="form-control" rows="2" maxlength="1500">' + esc(u.Catatan || '') + '</textarea>' +
    (id ? '' : '<details class="mt-3"><summary class="fw-semibold">Ulangi di hari lain</summary><div class="chips-f mt-2" id="ufHari">' + [1, 2, 3, 4, 5, 6, 0].map(h => '<button type="button" data-h="' + h + '" onclick="this.classList.toggle(\'active\')">' + K27_HARI[h] + '</button>').join('') + '</div>' +
      '<label class="form-label mt-2" for="ufSampai">Sampai tanggal</label><input id="ufSampai" type="date" class="form-control" style="max-width:220px"><div class="form-text">Unit disalin ke setiap hari yang dipilih sampai tanggal ini (maks. 60 unit).</div></details>'),
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnUf">Simpan</button>', 'lg');
  k27MateriRender();
  $('#btnUf').onclick = () => {
    const b = $('#btnUf');
    const d = { ID: id || '', IDProgram: $('#ufProg').value, Cabor: pilihCabor ? $('#ufCabor').value : App.user.Cabor, Tanggal: $('#ufTgl').value, Sesi: $('#ufSesi').value, JamMulai: $('#ufJm').value,
      JamSelesai: $('#ufJs').value, Judul: $('#ufJudul').value, Fokus: $('#ufFokus').value, Materi: App.k27.materi.filter(m => (m.nama || '').trim()), DurasiMenit: $('#ufDur').value, TargetRPE: $('#ufRpe').value,
      Intensitas: $('#ufInt').value, Lokasi: $('#ufLok').value, IDPelatih: $('#ufPel').value, Tautan: $('#ufTaut').value, Catatan: $('#ufCat').value };
    const hari = $$('#ufHari button.active').map(x => Number(x.dataset.h));
    if (hari.length && $('#ufSampai').value) d.ulang = { hari: hari, sampai: $('#ufSampai').value };
    btnBusy(b, true, 'Menyimpan…');
    apiT('simpanUnitLatihan', d).then(r => { closeModal(); showToast('Unit latihan', r.message, 'success'); refreshData(false); }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function k27MateriRender() {
  const box = $('#ufMateri'); if (!box) return;
  box.innerHTML = App.k27.materi.map((m, i) => '<div class="lat-mat-row"><span class="lat-mat-no">' + (i + 1) + '</span><input class="form-control" placeholder="Materi, mis. Start blok" value="' + esc(m.nama) + '" oninput="App.k27.materi[' + i + '].nama=this.value" aria-label="Materi ' + (i + 1) + '">' +
    '<input class="form-control" style="max-width:130px" placeholder="Dosis, mis. 8×30 m" value="' + esc(m.dosis) + '" oninput="App.k27.materi[' + i + '].dosis=this.value" aria-label="Dosis ' + (i + 1) + '">' +
    '<input class="form-control lat-mat-cat" placeholder="Catatan" value="' + esc(m.catatan) + '" oninput="App.k27.materi[' + i + '].catatan=this.value" aria-label="Catatan ' + (i + 1) + '">' +
    '<button type="button" class="btn btn-sm btn-outline-x" onclick="App.k27.materi.splice(' + i + ',1);if(!App.k27.materi.length)App.k27.materi.push({nama:\'\',dosis:\'\',catatan:\'\'});k27MateriRender()" aria-label="Hapus materi ' + (i + 1) + '"><i class="bi bi-x-lg"></i></button></div>').join('');
}

// ════════════════════════════════════════════════════════════════════════════
// 4) ANALISIS HASIL LATIHAN
// ════════════════════════════════════════════════════════════════════════════
function k27Senin(t) { const d = new Date(t + 'T12:00:00'); return k27Tgl(t, -((d.getDay() + 6) % 7)); }
function k27Analisis(d, dari) {
  dari = dari || d.dari;
  const units = d.unit.filter(u => u.Status !== 'BATAL' && u.Tanggal >= dari), atlet = d.atlet, H = d.hasil.filter(h => h.Tanggal >= dari), H28 = d.hasil;
  const targetUnit = u => u.Sasaran && u.Sasaran !== 'SEMUA' ? parseJSON(u.Sasaran, []) : atlet.filter(a => a.Cabor === u.Cabor).map(a => a.ID);
  const lewat = units.filter(u => u.Tanggal <= d.sampai);
  let harap = 0; const harapAtlet = {}, harapCabor = {};
  lewat.forEach(u => { const t = targetUnit(u); harap += t.length; t.forEach(id => harapAtlet[id] = (harapAtlet[id] || 0) + 1); harapCabor[u.Cabor] = (harapCabor[u.Cabor] || 0) + t.length; });
  const hadir = H.filter(h => h.Kehadiran === 'HADIR');
  const rata = (arr, k) => { const x = arr.map(h => Number(h[k])).filter(n => n > 0); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0; };
  const minggu = {};
  units.forEach(u => { const w = k27Senin(u.Tanggal); (minggu[w] = minggu[w] || { beban: 0, n: 0, harap: 0, rpe: [], bugar: [] }).harap += u.Tanggal <= d.sampai ? targetUnit(u).length : 0; });
  H.forEach(h => { const w = k27Senin(h.Tanggal), m = minggu[w] = minggu[w] || { beban: 0, n: 0, harap: 0, rpe: [], bugar: [] }; m.n++; m.beban += Number(h.Beban) || 0; if (Number(h.RPE)) m.rpe.push(Number(h.RPE)); if (Number(h.Kebugaran)) m.bugar.push(Number(h.Kebugaran)); });
  const perCabor = {}; H.forEach(h => { perCabor[h.Cabor] = (perCabor[h.Cabor] || 0) + 1; });
  // ACWR = beban 7 hari ÷ rata-rata beban mingguan 28 hari; hanya dihitung bila riwayat atlet sudah ≥ 3 minggu
  const akut0 = k27Tgl(d.sampai, -6), kronis0 = k27Tgl(d.sampai, -27);
  const perAtlet = atlet.map(a => {
    const hs = H.filter(h => h.IDAtlet === a.ID), hd = hs.filter(h => h.Kehadiran === 'HADIR'), h28 = H28.filter(h => h.IDAtlet === a.ID && h.Tanggal >= kronis0);
    const akut = h28.filter(h => h.Tanggal >= akut0).reduce((s, h) => s + (Number(h.Beban) || 0), 0);
    const awal = h28.reduce((m, h) => h.Tanggal < m ? h.Tanggal : m, d.sampai);
    const rentang = Math.round((new Date(d.sampai + 'T12:00:00') - new Date(awal + 'T12:00:00')) / 86400000) + 1;
    const cukup = rentang >= 21;
    const kronis = h28.reduce((s, h) => s + (Number(h.Beban) || 0), 0) / 4;
    const acwr = cukup && kronis > 0 ? akut / kronis : 0, patuh = harapAtlet[a.ID] ? hs.length / harapAtlet[a.ID] : 0;
    const nyeriMaks = Math.max(0, ...hs.map(h => Number(h.Nyeri) || 0));
    const tanda = [];
    if (acwr > 1.5) tanda.push(['bad', 'Beban naik tajam (ACWR ' + acwr.toFixed(2).replace('.', ',') + ')']);
    else if (kronis > 0 && acwr < 0.8) tanda.push(['warn', 'Beban turun (ACWR ' + acwr.toFixed(2).replace('.', ',') + ')']);
    if (harapAtlet[a.ID] && patuh < 0.6) tanda.push(['warn', 'Jarang mengisi (' + Math.round(patuh * 100) + '%)']);
    if (nyeriMaks >= 5) tanda.push(['bad', 'Keluhan nyeri ' + nyeriMaks + '/10']);
    if (hd.length && rata(hd, 'Kebugaran') && rata(hd, 'Kebugaran') < 2.5) tanda.push(['warn', 'Kondisi badan rendah']);
    return { a: a, harap: harapAtlet[a.ID] || 0, isi: hs.length, hadir: hd.length, akut: akut, kronis: kronis, acwr: acwr, cukup: cukup || !h28.length, patuh: patuh, rpe: rata(hd, 'RPE'), bugar: rata(hd, 'Kebugaran'), nyeri: nyeriMaks, tanda: tanda };
  }).filter(x => x.harap || x.isi);
  return { units: units, lewat: lewat, harap: harap, isi: H.length, hadir: hadir.length, rpe: rata(hadir, 'RPE'), bugar: rata(hadir, 'Kebugaran'),
    beban: H.reduce((s, h) => s + (Number(h.Beban) || 0), 0), foto: hadir.filter(h => h.adaFoto).length, nyeri4: H.filter(h => Number(h.Nyeri) >= 4).length,
    minggu: minggu, harapCabor: harapCabor, perCabor: perCabor, perAtlet: perAtlet };
}
function renderAnalisisLatihan(el) {
  const f = App.k27.f.an || (App.k27.f.an = { hari: '28', cabor: '' });
  const semuaCabor = !is('PELATIH');
  const sampai = todayISO(), dari = k27Tgl(sampai, -(Number(f.hari) - 1)), dariMuat = dari < k27Tgl(sampai, -27) ? dari : k27Tgl(sampai, -27);
  const head = pageHead('Monitoring', is('PELATIH') ? 'Analisis Latihan Cabor' : 'Analisis Hasil Latihan', 'Kepatuhan pengisian, kehadiran, beban latihan (RPE × durasi), kondisi badan, keluhan nyeri, dan rasio beban akut:kronis (ACWR) per atlet.',
    '<button class="btn btn-outline-x" onclick="k27UnduhAnalisis()"><i class="bi bi-download"></i> Unduh CSV</button>');
  const filt = '<div class="d-flex flex-wrap gap-2 mb-3">' + k27Sel('an', 'hari', [['7', '7 hari'], ['14', '14 hari'], ['28', '28 hari'], ['56', '8 minggu'], ['84', '12 minggu']]) +
    (semuaCabor ? k27Sel('an', 'cabor', [['', 'Semua cabor']].concat((App.data.cabor || []).map(c => [c, c]))) : '') + '</div>';
  el.innerHTML = head + filt + skeleton(3);
  k27LatData(dariMuat, sampai, f.cabor).then(d => {
    if (App.section !== 'analisisLatihan') return;
    const A = k27Analisis(d, dari); App.k27.analisis = A;
    const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
    const W = Object.keys(A.minggu).sort();
    const flagged = A.perAtlet.filter(x => x.tanda.length).length;
    el.innerHTML = head + filt + '<div class="row g-3 mb-3">' +
      k27Kpi('Unit latihan', A.lewat.length, '#1D4ED8', 'bi-calendar2-range', A.units.length - A.lewat.length ? (A.units.length - A.lewat.length) + ' terjadwal ke depan' : '') +
      k27Kpi('Pengisian hasil', pct(A.isi, A.harap), '#F26B1D', 'bi-ui-checks', A.isi + ' dari ' + A.harap + ' harapan') +
      k27Kpi('Kehadiran', pct(A.hadir, A.isi), '#15803D', 'bi-person-check', A.hadir + ' hadir') +
      k27Kpi('Foto bersama pelatih', pct(A.foto, A.hadir), '#0F766E', 'bi-camera', A.foto + ' foto') +
      k27Kpi('Rata-rata RPE', A.rpe ? A.rpe.toFixed(1).replace('.', ',') : '—', '#7C3AED', 'bi-speedometer2', 'skala 1–10') +
      k27Kpi('Total beban', k27Angka(A.beban), '#B45309', 'bi-bar-chart', 'satuan beban (RPE × menit)') +
      k27Kpi('Kondisi badan', A.bugar ? A.bugar.toFixed(1).replace('.', ',') + '/5' : '—', '#0EA5E9', 'bi-heart-pulse', '') +
      k27Kpi('Perlu perhatian', flagged, '#B91C1C', 'bi-exclamation-triangle', A.nyeri4 + ' laporan nyeri ≥4') + '</div>' +
      '<div class="row g-3 mb-3"><div class="col-lg-7"><div class="card-x card-pad"><h2 class="card-title-x mb-2">Beban latihan per minggu</h2><div class="an-grafik"><canvas id="anBeban" aria-label="Grafik beban latihan per minggu"></canvas></div></div></div>' +
      '<div class="col-lg-5"><div class="card-x card-pad"><h2 class="card-title-x mb-2">' + (f.cabor || !semuaCabor ? 'Pengisian hasil per minggu' : 'Pengisian hasil per cabor') + '</h2><div class="an-grafik"><canvas id="anPatuh" aria-label="Grafik kepatuhan pengisian"></canvas></div></div></div>' +
      '<div class="col-12"><div class="card-x card-pad"><h2 class="card-title-x mb-2">RPE & kondisi badan rata-rata</h2><div class="an-grafik kecil"><canvas id="anRpe" aria-label="Grafik RPE dan kondisi badan"></canvas></div></div></div></div>' +
      '<div class="card-x"><div class="card-head"><i class="bi bi-people"></i><h2 class="card-title-x">Per atlet</h2><span class="small text-muted ms-auto">ACWR = beban 7 hari ÷ rata-rata beban mingguan 28 hari · aman 0,8–1,3 · dihitung setelah 3 minggu data</span></div><div class="card-pad">' +
      (A.perAtlet.length ? '<div class="table-wrap"><table class="table-x stack"><thead><tr><th>Atlet</th><th class="text-end">Isi</th><th class="text-end">Hadir</th><th class="text-end">Beban 7 hr</th><th class="text-end">ACWR</th><th class="text-end">RPE</th><th class="text-end">Kondisi</th><th>Tanda</th></tr></thead><tbody>' +
        A.perAtlet.sort((a, b) => b.tanda.length - a.tanda.length || b.acwr - a.acwr).map(x => '<tr><td><b>' + esc(x.a.Nama) + '</b>' + (semuaCabor ? '<div class="small text-muted">' + esc(x.a.Cabor) + '</div>' : '') + '</td><td class="text-end">' + x.isi + '/' + x.harap +
          '</td><td class="text-end">' + x.hadir + '</td><td class="text-end">' + k27Angka(x.akut) + '</td><td class="text-end ' + (x.acwr > 1.5 ? 'text-danger fw-bold' : x.acwr && x.acwr < 0.8 ? 'text-warning fw-bold' : '') + '">' + (x.acwr ? x.acwr.toFixed(2).replace('.', ',') : x.cukup ? '—' : '<span class="small text-muted" title="ACWR dihitung setelah riwayat 3 minggu">&lt;3 mgg</span>') +
          '</td><td class="text-end">' + (x.rpe ? x.rpe.toFixed(1).replace('.', ',') : '—') + '</td><td class="text-end">' + (x.bugar ? x.bugar.toFixed(1).replace('.', ',') : '—') + '</td><td>' +
          (x.tanda.length ? x.tanda.map(t => pill(t[0] === 'bad' ? 'p-bad' : 'p-warn', t[0] === 'bad' ? 'bi-exclamation-octagon' : 'bi-exclamation-triangle', t[1])).join(' ') : pill('p-ok', 'bi-check-circle', 'Aman')) + '</td></tr>').join('') + '</tbody></table></div>'
        : emptyState('bi-graph-up', 'Belum ada data', 'Analisis muncul setelah pelatih menyusun unit latihan dan atlet mengirim hasil.')) + '</div></div>';
    const lbl = W.map(w => fmtDate(w));
    k27Grafik('anBeban', { type: 'bar', data: { labels: lbl, datasets: [{ label: 'Beban', data: W.map(w => A.minggu[w].beban), backgroundColor: '#F26B1D', borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } });
    if (f.cabor || !semuaCabor) k27Grafik('anPatuh', { type: 'bar', data: { labels: lbl, datasets: [{ label: 'Pengisian %', data: W.map(w => A.minggu[w].harap ? Math.round(A.minggu[w].n / A.minggu[w].harap * 100) : 0), backgroundColor: '#1D4ED8', borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max: 100 } } } });
    else { const cb = Object.keys(A.harapCabor).sort(); k27Grafik('anPatuh', { type: 'bar', data: { labels: cb, datasets: [{ label: 'Pengisian %', data: cb.map(c => Math.round((A.perCabor[c] || 0) / A.harapCabor[c] * 100)), backgroundColor: '#1D4ED8', borderRadius: 6 }] },
      options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, max: 100 } } } }); }
    const rt = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null;
    k27Grafik('anRpe', { type: 'line', data: { labels: lbl, datasets: [{ label: 'RPE (1–10)', data: W.map(w => rt(A.minggu[w].rpe)), borderColor: '#7C3AED', backgroundColor: '#7C3AED', tension: .3 },
      { label: 'Kondisi badan (1–5)', data: W.map(w => rt(A.minggu[w].bugar)), borderColor: '#0EA5E9', backgroundColor: '#0EA5E9', tension: .3 }] },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 10 } } } });
  }).catch(e => { el.innerHTML = head + filt + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
}
function k27UnduhAnalisis() {
  const A = App.k27.analisis; if (!A) return showToast('Belum ada data', 'Tunggu analisis selesai dimuat.', 'info');
  const baris = [['Atlet', 'Cabor', 'Diisi', 'Harapan', 'Hadir', 'Beban 7 hari', 'Rata beban mingguan', 'ACWR', 'RPE rata', 'Kondisi rata', 'Nyeri maks', 'Tanda']].concat(
    A.perAtlet.map(x => [x.a.Nama, x.a.Cabor, x.isi, x.harap, x.hadir, x.akut, Math.round(x.kronis), x.acwr ? x.acwr.toFixed(2) : '', x.rpe ? x.rpe.toFixed(1) : '', x.bugar ? x.bugar.toFixed(1) : '', x.nyeri, x.tanda.map(t => t[1]).join('; ')]));
  const csv = baris.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'analisis-latihan-' + todayISO() + '.csv'; a.click();
}

// ════════════════════════════════════════════════════════════════════════════
// 5) JAM KERJA & JAM LATIHAN (Tim Monitoring & Super Admin)
// ════════════════════════════════════════════════════════════════════════════
function renderJamKerja(el) {
  const head = pageHead('Pengaturan', 'Jam Kerja & Jam Latihan', 'Atur jam untuk setiap hari — umum, per peran, atau per cabor. Urutan berlaku: aturan cabor → aturan peran → jam umum. Presensi di luar jam ditandai untuk ditinjau atau ditolak, sesuai pilihan Anda.');
  const d = App.k27.cache.jam;
  if (!d) {
    el.innerHTML = head + skeleton(3);
    apiT('getJamAturan').then(r => { App.k27.cache.jam = r.data; App.k27.jam = JSON.parse(JSON.stringify(r.data.aturan)); if (App.section === 'jamKerja') renderSection('jamKerja'); })
      .catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const A = App.k27.jam, tab = App.k27.tab.jamKerja || 'umum';
  const atas = '<div class="card-x card-pad mb-3"><div class="d-flex flex-wrap gap-3 align-items-center"><label class="switch-x"><input type="checkbox" id="jkAktif" ' + (A.aktif ? 'checked' : '') + ' onchange="App.k27.jam.aktif=this.checked;renderSection(\'jamKerja\')"><span></span></label>' +
    '<div class="grow"><b>' + (A.aktif ? 'Pemeriksaan jam AKTIF' : 'Pemeriksaan jam belum aktif') + '</b><div class="small text-muted">' + (A.aktif ? 'Presensi dibandingkan dengan jam hari itu.' : 'Presensi diterima kapan saja (seperti sebelumnya).') + '</div></div></div>' +
    '<div class="row g-3 mt-1"><div class="col-md-6"><label class="form-label">Bila absen di luar jam</label><div class="aju-seg"><label><input type="radio" name="jkTin" ' + (A.tindakan !== 'TOLAK' ? 'checked' : '') + ' onchange="App.k27.jam.tindakan=\'TANDAI\'"> <span><b>Tandai</b><br><small>Tetap tercatat, masuk antrean tinjau</small></span></label>' +
    '<label><input type="radio" name="jkTin" ' + (A.tindakan === 'TOLAK' ? 'checked' : '') + ' onchange="App.k27.jam.tindakan=\'TOLAK\'"> <span><b>Tolak</b><br><small>Presensi tidak bisa dilakukan</small></span></label></div></div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="jkSeb">Boleh masuk lebih awal</label><div class="input-group"><input id="jkSeb" type="number" min="0" max="240" class="form-control" value="' + esc(A.sebelumMenit) + '" onchange="App.k27.jam.sebelumMenit=this.value"><span class="input-group-text">menit</span></div></div>' +
    '<div class="col-6 col-md-3"><label class="form-label" for="jkSes">Boleh pulang setelah</label><div class="input-group"><input id="jkSes" type="number" min="0" max="240" class="form-control" value="' + esc(A.sesudahMenit) + '" onchange="App.k27.jam.sesudahMenit=this.value"><span class="input-group-text">menit</span></div></div></div></div>';
  let isi = '';
  if (tab === 'umum') {
    isi = '<div class="card-x card-pad mb-3"><div class="form-section-title mb-1"><i class="bi bi-briefcase"></i> Jam kerja umum (staf)</div><p class="small text-muted mb-2">Dokter, fisioterapis, masseur/terapis, psikolog, S&C, monitoring, dan staf lain — kecuali yang punya aturan peran.</p>' + k27MingguHTML('umumKerja', false) + '</div>' +
      '<div class="card-x card-pad mb-3"><div class="form-section-title mb-1"><i class="bi bi-stopwatch"></i> Jam latihan umum (atlet & pelatih)</div><p class="small text-muted mb-2">Berlaku untuk atlet & pelatih yang cabornya belum punya aturan sendiri. Matikan sesi yang tidak ada di hari itu.</p>' + k27MingguHTML('umumLatihan', true) + '</div>';
  } else if (tab === 'peran') {
    const ada = A.peran.map(r => r.peran), pilih = (d.peranPresensi || []).filter(p => ada.indexOf(p) < 0);
    isi = '<div class="card-x card-pad mb-3"><p class="small text-muted mb-2">Aturan peran menggantikan jam umum untuk semua akun berperan itu. Untuk atlet & pelatih, aturan cabor tetap lebih diutamakan.</p>' +
      (A.peran.length ? A.peran.map((r, i) => k27JamKartu('peran', i, k27Peran(r.peran), k27JamLat(r.peran))).join('') : '<p class="small text-muted mb-2">Belum ada aturan per peran — semua memakai jam umum.</p>') +
      (pilih.length ? '<div class="d-flex flex-wrap gap-2 mt-2"><select class="form-select" style="max-width:260px" id="jkPerBaru" aria-label="Peran">' + pilih.map(p => '<option value="' + p + '">' + esc(k27Peran(p)) + '</option>').join('') + '</select>' +
        '<button class="btn btn-outline-x text-nowrap" onclick="k27JamTambahPeran()"><i class="bi bi-plus"></i> Tambah aturan peran</button></div>' : '') + '</div>';
  } else if (tab === 'cabor') {
    const U = { SEMUA: 'Atlet & pelatih', ATLET: 'Atlet saja', PELATIH: 'Pelatih saja' };
    isi = '<div class="card-x card-pad mb-3"><p class="small text-muted mb-2">Aturan cabor berlaku untuk atlet dan/atau pelatih cabor itu, dan lebih diutamakan daripada aturan peran. Satu cabor boleh punya aturan terpisah untuk atlet dan pelatih.</p>' +
      (A.cabor.length ? A.cabor.map((r, i) => k27JamKartu('cabor', i, r.cabor + ' · ' + U[r.untuk], true)).join('') : '<p class="small text-muted mb-2">Belum ada aturan per cabor.</p>') +
      ((d.cabor || []).length ? '<div class="d-flex flex-wrap gap-2 mt-2"><select class="form-select" style="max-width:220px" id="jkCbBaru" aria-label="Cabor">' + d.cabor.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' +
        '<select class="form-select" style="max-width:180px" id="jkCbUntuk" aria-label="Berlaku untuk">' + Object.keys(U).map(k => '<option value="' + k + '">' + U[k] + '</option>').join('') + '</select>' +
        '<button class="btn btn-outline-x text-nowrap" onclick="k27JamTambahCabor()"><i class="bi bi-plus"></i> Tambah aturan cabor</button></div>' : '') + '</div>';
  } else {
    const ak = d.akun || [], pil = App.k27.jamCek || '', a = ak.find(x => x.ID === pil);
    isi = '<div class="card-x card-pad mb-3"><p class="small text-muted mb-2">Lihat jam yang berlaku untuk satu orang berdasarkan pengaturan di layar ini (termasuk yang belum disimpan).</p>' +
      '<select class="form-select mb-3" style="max-width:420px" aria-label="Pilih akun" onchange="App.k27.jamCek=this.value;renderSection(\'jamKerja\')"><option value="">— pilih akun —</option>' +
      ak.map(x => '<option value="' + x.ID + '" ' + (x.ID === pil ? 'selected' : '') + '>' + esc(x.Nama + ' — ' + k27Peran(x.Peran) + (x.Cabor ? ' · ' + x.Cabor : '')) + '</option>').join('') + '</select>' +
      (a ? (() => { const b = k27JamBerlaku(A, a.Peran, a.Cabor), lat = b.jenis === 'LATIHAN';
        return '<div class="mb-2"><b>' + esc(a.Nama) + '</b> memakai <b>' + esc(b.sumber === 'CABOR' ? 'aturan cabor ' + b.nama : b.sumber === 'PERAN' ? 'aturan peran ' + b.nama : 'jam ' + (lat ? 'latihan' : 'kerja') + ' umum') + '</b>.</div>' + k27MingguBaca(b.m, lat); })() : '') + '</div>';
  }
  el.innerHTML = head + atas + '<div class="card-x mb-3">' + k27Tabs('jamKerja', [['umum', 'Umum'], ['peran', 'Per peran', A.peran.length], ['cabor', 'Per cabor', A.cabor.length], ['cek', 'Cek jadwal seseorang']], tab) + '</div>' + isi +
    '<div class="sticky-bar"><button class="btn btn-outline-x" onclick="App.k27.cache.jam=null;renderSection(\'jamKerja\')"><i class="bi bi-arrow-counterclockwise"></i> Batalkan perubahan</button>' +
    '<button class="btn btn-orange" id="btnJk" onclick="k27JamSimpan()"><i class="bi bi-check2"></i> Simpan jam</button></div>';
}
const K27_HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], K27_URUT = [1, 2, 3, 4, 5, 6, 0];
function k27JamLat(peran) { return ((App.k27.cache.jam || {}).peranLatihan || ['ATLET', 'PELATIH']).indexOf(peran) > -1; }
function k27JamGet(path) { let o = App.k27.jam; path.split('.').forEach(k => { o = o[k]; }); return o; }
function k27JamPathLat(path) { return path === 'umumLatihan' || path.indexOf('cabor.') === 0 || (path.indexOf('peran.') === 0 && k27JamLat(App.k27.jam.peran[Number(path.split('.')[1])].peran)); }
/** Jadwal mingguan yang berlaku (sama dengan jamAturanUser_ di server). */
function k27JamBerlaku(J, peran, cabor) {
  const lat = k27JamLat(peran);
  if (lat && cabor) {
    const r = J.cabor.find(x => x.cabor === cabor && x.untuk === peran) || J.cabor.find(x => x.cabor === cabor && x.untuk === 'SEMUA');
    if (r) return { jenis: 'LATIHAN', m: r.m, sumber: 'CABOR', nama: cabor + (r.untuk !== 'SEMUA' ? ' (' + (r.untuk === 'ATLET' ? 'atlet' : 'pelatih') + ')' : '') };
  }
  const p = J.peran.find(x => x.peran === peran);
  if (p) return { jenis: lat ? 'LATIHAN' : 'KERJA', m: p.m, sumber: 'PERAN', nama: k27Peran(peran) };
  return { jenis: lat ? 'LATIHAN' : 'KERJA', m: lat ? J.umumLatihan : J.umumKerja, sumber: 'UMUM', nama: 'umum' };
}
function k27JamNilai(x, lat) {
  if (!x) return 'libur';
  return lat ? [x.PAGI ? 'pagi ' + x.PAGI.mulai + '–' + x.PAGI.selesai : '', x.SORE ? 'sore ' + x.SORE.mulai + '–' + x.SORE.selesai : ''].filter(v => v).join(', ') : x.mulai + '–' + x.selesai;
}
/** Ringkasan satu baris: "Sen–Kam 07:00–16:00 · Jum 07:00–11:30 · Sab, Min libur". */
function k27JamRingkas(m, lat) {
  const g = [];
  K27_URUT.forEach(d => { const v = k27JamNilai(m[d], lat), t = g[g.length - 1]; if (t && t.v === v) t.d.push(d); else g.push({ v: v, d: [d] }); });
  return g.map(x => (x.d.length > 2 ? K27_HARI[x.d[0]] + '–' + K27_HARI[x.d[x.d.length - 1]] : x.d.map(h => K27_HARI[h]).join(', ')) + ' ' + x.v).join(' · ');
}
function k27JamKartu(jenis, i, judul, lat) {
  const key = jenis + ':' + i, buka = App.k27.jamBuka === key, r = App.k27.jam[jenis][i];
  return '<div class="jam-cabor jm-kartu"><div class="d-flex flex-wrap align-items-center gap-2"><div class="grow min-w-0"><b>' + esc(judul) + '</b><div class="small text-muted">' + esc(k27JamRingkas(r.m, lat)) + '</div></div>' +
    '<button class="btn btn-sm btn-outline-x" onclick="App.k27.jamBuka=' + (buka ? "''" : "'" + key + "'") + ';renderSection(\'jamKerja\')">' + (buka ? '<i class="bi bi-chevron-up"></i> Tutup' : '<i class="bi bi-pencil"></i> Ubah jam') + '</button>' +
    '<button class="btn btn-sm btn-outline-x" aria-label="Hapus aturan ' + esc(judul) + '" onclick="App.k27.jam.' + jenis + '.splice(' + i + ',1);App.k27.jamBuka=\'\';renderSection(\'jamKerja\')"><i class="bi bi-trash"></i></button></div>' +
    (buka ? '<div class="mt-2">' + k27MingguHTML(jenis + '.' + i + '.m', lat) + '</div>' : '') + '</div>';
}
function k27MingguHTML(path, lat) {
  const m = k27JamGet(path), id = path.replace(/\./g, '_');
  const jam = (d, s, o) => '<span class="jm-jam"><input type="time" class="form-control form-control-sm" aria-label="' + K27_HARI_P[d] + (s ? ' sesi ' + s.toLowerCase() : '') + ' mulai" value="' + esc(o.mulai) + '" onchange="k27JamWaktu(\'' + path + '\',' + d + ',\'' + s + '\',\'mulai\',this.value)">' +
    '<span>–</span><input type="time" class="form-control form-control-sm" aria-label="' + K27_HARI_P[d] + (s ? ' sesi ' + s.toLowerCase() : '') + ' selesai" value="' + esc(o.selesai) + '" onchange="k27JamWaktu(\'' + path + '\',' + d + ',\'' + s + '\',\'selesai\',this.value)"></span>';
  const baris = K27_URUT.map(d => {
    const x = m[d];
    if (!lat) return '<div class="jm-baris jm-kerja' + (x ? '' : ' libur') + '"><span class="jm-hari">' + K27_HARI_P[d] + '</span><label class="jm-cek"><input type="checkbox" ' + (x ? 'checked' : '') + ' onchange="k27JamHariSet(\'' + path + '\',' + d + ',this.checked)"> ' + (x ? 'Masuk' : 'Libur') + '</label>' +
      (x ? jam(d, '', x) : '<span class="small text-muted">Tidak ada jam kerja</span>') + '</div>';
    const sesi = s => { const o = x && x[s];
      return '<span class="jm-sesi"><label class="jm-cek"><input type="checkbox" ' + (o ? 'checked' : '') + ' onchange="k27JamSesiSet(\'' + path + '\',' + d + ',\'' + s + '\',this.checked)"> ' + (s === 'PAGI' ? 'Pagi' : 'Sore') + '</label>' + (o ? jam(d, s, o) : '<span class="small text-muted">tidak ada</span>') + '</span>'; };
    return '<div class="jm-baris' + (x ? '' : ' libur') + '"><span class="jm-hari">' + K27_HARI_P[d] + (x ? '' : ' <span class="pill p-mute">Libur</span>') + '</span>' + sesi('PAGI') + sesi('SORE') + '</div>';
  }).join('');
  return '<div class="jm-minggu">' + baris + '</div><div class="jm-alat"><span class="small text-muted">Salin jam</span><select class="form-select form-select-sm" id="jmSrc_' + id + '" aria-label="Hari sumber">' +
    K27_URUT.map(d => '<option value="' + d + '">' + K27_HARI_P[d] + '</option>').join('') + '</select><span class="small text-muted">ke</span>' +
    [['Sen–Jum', '1,2,3,4,5'], ['Sen–Sab', '1,2,3,4,5,6'], ['Semua hari', '0,1,2,3,4,5,6']].map(b => '<button type="button" class="btn btn-sm btn-outline-x" onclick="k27JamSalin(\'' + path + '\',\'jmSrc_' + id + '\',[' + b[1] + '])">' + b[0] + '</button>').join('') + '</div>';
}
function k27MingguBaca(m, lat) {
  const kini = new Date().getDay();
  return '<div class="jm-minggu jm-baca">' + K27_URUT.map(d => '<div class="jm-baris' + (m[d] ? '' : ' libur') + (d === kini ? ' kini' : '') + '"><span class="jm-hari">' + K27_HARI_P[d] + (d === kini ? ' <span class="pill p-info">hari ini</span>' : '') + '</span><span>' + esc(k27JamNilai(m[d], lat)) + '</span></div>').join('') + '</div>';
}
function k27JamContoh(m, lat, s) {
  for (const d of K27_URUT) { const x = m[d]; if (x && (!lat || x[s])) return JSON.parse(JSON.stringify(lat ? x[s] : x)); }
  return lat ? (s === 'PAGI' ? { mulai: '06:00', selesai: '09:00' } : { mulai: '15:00', selesai: '18:00' }) : { mulai: '07:00', selesai: '16:00' };
}
function k27JamHariSet(path, d, on) { const m = k27JamGet(path); m[d] = on ? k27JamContoh(m, false) : null; renderSection('jamKerja'); }
function k27JamSesiSet(path, d, s, on) {
  const m = k27JamGet(path), x = m[d] || { PAGI: null, SORE: null };
  x[s] = on ? k27JamContoh(m, true, s) : null;
  m[d] = x.PAGI || x.SORE ? x : null;
  renderSection('jamKerja');
}
function k27JamWaktu(path, d, s, k, v) { const m = k27JamGet(path), o = s ? m[d][s] : m[d]; if (o) o[k] = v; }
function k27JamSalin(path, idSel, hari) {
  const m = k27JamGet(path), src = Number(($('#' + idSel) || {}).value || 1);
  hari.forEach(d => { if (d !== src) m[d] = m[src] ? JSON.parse(JSON.stringify(m[src])) : null; });
  showToast('Jam disalin', 'Jam ' + K27_HARI_P[src] + ' disalin ke ' + (hari.length - (hari.indexOf(src) > -1 ? 1 : 0)) + ' hari. Jangan lupa Simpan.', 'info');
  renderSection('jamKerja');
}
function k27JamTambahPeran() {
  const p = $('#jkPerBaru').value, A = App.k27.jam, lat = k27JamLat(p);
  A.peran.push({ peran: p, m: JSON.parse(JSON.stringify(lat ? A.umumLatihan : A.umumKerja)) });
  App.k27.jamBuka = 'peran:' + (A.peran.length - 1); renderSection('jamKerja');
}
function k27JamTambahCabor() {
  const c = $('#jkCbBaru').value, u = $('#jkCbUntuk').value, A = App.k27.jam;
  const i = A.cabor.findIndex(r => r.cabor === c && r.untuk === u);
  if (i > -1) { App.k27.jamBuka = 'cabor:' + i; showToast('Sudah ada', 'Aturan ' + c + ' untuk pilihan ini sudah ada — dibuka untuk diubah.', 'info'); return renderSection('jamKerja'); }
  A.cabor.push({ cabor: c, untuk: u, m: JSON.parse(JSON.stringify(A.umumLatihan)) });
  App.k27.jamBuka = 'cabor:' + (A.cabor.length - 1); renderSection('jamKerja');
}
function k27JamSimpan() {
  const b = $('#btnJk'); btnBusy(b, true, 'Menyimpan…');
  apiT('simpanJamAturan', App.k27.jam).then(r => {
    showToast('Jam disimpan', r.message, 'success');
    App.k27.cache.jam = null; App.k27.jamBuka = ''; refreshData(false); renderSection('jamKerja');
  }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
}

// ════════════════════════════════════════════════════════════════════════════
// 6) RIWAYAT PEMERIKSAAN & REKAM MEDIS UNTUK MONITORING (tanpa catatan psikologi)
// ════════════════════════════════════════════════════════════════════════════
function renderRekamMon(el) {
  const f = App.k27.f.rm || (App.k27.f.rm = { id: '', q: '', cabor: '' }), tab = App.k27.tab.rekamMon || 'linimasa';
  const atl = (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && (!f.cabor || a.Cabor === f.cabor) && (!f.q || a.Nama.toLowerCase().indexOf(f.q.toLowerCase()) > -1)).sort((a, b) => a.Nama.localeCompare(b.Nama));
  const ced = (V27().cedera || []).filter(c => c.Status === 'AKTIF'), cedAtlet = {}; ced.forEach(c => cedAtlet[c.IDAtlet] = (cedAtlet[c.IDAtlet] || 0) + 1);
  const head = pageHead('Monitoring', 'Riwayat & Rekam Medis Atlet', 'Riwayat pemeriksaan dokter, terapi, layanan, pengajuan, tes kesehatan, dan cedera. Catatan psikologi tidak ditampilkan. Setiap pembukaan rekam medis dicatat di log audit.');
  const daftar = '<div class="card-x card-pad rm-daftar"><input type="search" class="form-control mb-2" placeholder="Cari atlet" value="' + esc(f.q) + '" oninput="App.k27.f.rm.q=this.value;clearTimeout(App.k27.tq);App.k27.tq=setTimeout(()=>renderSection(\'rekamMon\'),250)" aria-label="Cari atlet">' +
    '<select class="form-select mb-2" onchange="App.k27.f.rm.cabor=this.value;renderSection(\'rekamMon\')" aria-label="Filter cabor"><option value="">Semua cabor</option>' + (App.data.cabor || []).map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
    '<div class="rm-list">' + (atl.length ? atl.map(a => '<button class="' + (f.id === a.ID ? 'active' : '') + '" onclick="App.k27.f.rm.id=\'' + a.ID + '\';App.k27.cache.rm=null;renderSection(\'rekamMon\')"><b>' + esc(a.Nama) + '</b><small>' + esc(a.Cabor) + '</small>' +
      (cedAtlet[a.ID] ? '<span class="pill p-bad"><i class="bi bi-bandaid"></i> ' + cedAtlet[a.ID] + '</span>' : '') + '</button>').join('') : '<p class="small text-muted p-2">Tidak ada atlet.</p>') + '</div></div>';
  let isi;
  if (!f.id) isi = '<div class="card-x card-pad">' + emptyState('bi-person-vcard', 'Pilih atlet', 'Pilih atlet di daftar untuk melihat riwayat pemeriksaan dan pelayanannya.') + '</div>';
  else if (!App.k27.cache.rm || App.k27.cache.rm.atlet.ID !== f.id) {
    isi = '<div class="card-x card-pad">' + skeleton(4) + '</div>';
    apiT('getRiwayatMedisAtlet', f.id).then(r => { App.k27.cache.rm = r.data; if (App.section === 'rekamMon') renderSection('rekamMon'); })
      .catch(e => { const b = $('#rmIsi'); if (b) b.innerHTML = '<div class="card-x card-pad">' + emptyState('bi-shield-lock', 'Tidak dapat dibuka', e.message) + '</div>'; });
  } else isi = k27RekamIsi(App.k27.cache.rm, tab);
  el.innerHTML = head + '<div class="rm-wrap"><div>' + daftar + '</div><div id="rmIsi" class="min-w-0">' + isi + '</div></div>';
}
function k27RekamIsi(d, tab) {
  const a = d.atlet, ck = V27().cederaKonst || { faseLabel: {} };
  const garis = [];
  d.soap.forEach(s => garis.push({ t: s.Tanggal, ik: 'bi-clipboard2-pulse', w: '#B91C1C', j: 'Pemeriksaan dokter', b: s.JenisPemeriksaan || 'SOAP', o: s.NamaDokter || '', x: s.Asesmen || s.Rekomendasi || '' }));
  d.terapi.forEach(t => garis.push({ t: t.Tanggal, ik: 'bi-activity', w: '#0F766E', j: 'Terapi', b: (t.Layanan || 'Terapi') + (t.JenisTindakan ? ' · ' + t.JenisTindakan : ''), o: t.NamaTerapis || '', x: t.CatatanPerkembangan || t.Keluhan || '' }));
  d.layanan.forEach(l => garis.push({ t: l.Tanggal, ik: 'bi-hospital', w: '#1D4ED8', j: 'Layanan', b: l.JenisLayanan || 'Layanan', o: l.NamaPetugas || '', x: l.TindakLanjut || l.Keluhan || '' }));
  d.pengajuan.forEach(p => garis.push({ t: String(p.CreatedAt || '').substring(0, 10), ik: 'bi-send', w: '#B45309', j: 'Pengajuan', b: p.JenisLayanan + ' · ' + String(p.Status).toLowerCase(), o: p.NamaPengaju || '', x: p.HasilUntukPelatih || p.Keluhan || '' }));
  d.tesKes.forEach(t => garis.push({ t: t.Tanggal, ik: 'bi-clipboard2-data', w: '#7C3AED', j: 'Tes kesehatan', b: t.JenisTes || 'Tes kesehatan', o: t.DiinputOleh || '', x: t.Kesimpulan || t.Catatan || '' }));
  d.cedera.forEach(c => garis.push({ t: c.TanggalCedera, ik: 'bi-bandaid', w: '#DC2626', j: 'Cedera', b: c.Jenis + ' · ' + c.BagianTubuh, o: c.NamaPencatat, x: 'Fase: ' + (ck.faseLabel[c.Fase] || c.Fase) }));
  (d.instruksi || []).forEach(i => garis.push({ t: i.Tanggal || String(i.CreatedAt || '').substring(0, 10), ik: 'bi-send-check', w: '#334155', j: 'Instruksi tindakan', b: (i.Tindakan || 'Instruksi') + (i.NamaPetugasTujuan ? ' → ' + i.NamaPetugasTujuan : ''), o: i.NamaDokter || '', x: (i.Status || '') + (i.Laporan ? ' · ' + i.Laporan : '') }));
  garis.sort((x, y) => String(y.t).localeCompare(String(x.t)));
  const aktif = d.cedera.filter(c => c.Status === 'AKTIF');
  const tabs = [['linimasa', 'Linimasa', garis.length], ['soap', 'Pemeriksaan dokter', d.soap.length], ['terapi', 'Terapi', d.terapi.length], ['layanan', 'Layanan', d.layanan.length],
    ['pengajuan', 'Pengajuan', d.pengajuan.length], ['tes', 'Tes kesehatan', d.tesKes.length], ['cedera', 'Cedera', d.cedera.length]];
  const tbl = (rows, cols) => rows.length ? '<div class="table-wrap"><table class="table-x stack"><thead><tr>' + cols.map(c => '<th>' + c[0] + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + cols.map(c => '<td data-l="' + esc(c[0]) + '">' + c[1](r) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : emptyState('bi-inbox', 'Belum ada data', '');
  const t = s => esc(s || '—');
  let isi;
  if (tab === 'soap') isi = tbl(d.soap.slice().reverse(), [['Tanggal', r => fmtDate(r.Tanggal)], ['Jenis', r => t(r.JenisPemeriksaan)], ['Subjektif', r => t(r.Subjektif)], ['Objektif', r => t(r.Objektif)], ['Asesmen', r => t(r.Asesmen)], ['Kelaikan & rekomendasi', r => t([r.StatusKelaikan, r.Rekomendasi].filter(x => x).join(' · '))], ['Dokter', r => t(r.NamaDokter)]]);
  else if (tab === 'terapi') isi = tbl(d.terapi.slice().reverse(), [['Tanggal', r => fmtDate(r.Tanggal)], ['Layanan', r => t(r.Layanan)], ['Tindakan', r => t(r.JenisTindakan)], ['Keluhan', r => t(r.Keluhan) + (r.SkalaNyeri ? ' (nyeri ' + esc(r.SkalaNyeri) + '/10)' : '')], ['Perkembangan', r => t(r.CatatanPerkembangan)], ['Terapis', r => t(r.NamaTerapis)]]);
  else if (tab === 'layanan') isi = tbl(d.layanan.slice().sort((x, y) => String(y.Tanggal).localeCompare(String(x.Tanggal))), [['Tanggal', r => fmtDate(r.Tanggal) + ' ' + esc(String(r.JamDaftar || '').substring(0, 5))], ['Layanan', r => t(r.JenisLayanan)], ['Keluhan', r => t(r.Keluhan)], ['Petugas', r => t(r.NamaPetugas)], ['Tindak lanjut', r => t(r.TindakLanjut)], ['Status', r => t(r.StatusLayanan)]]);
  else if (tab === 'pengajuan') isi = d.pengajuan.length ? '<div class="d-grid gap-2">' + d.pengajuan.slice().reverse().map(ajuKartu).join('') + '</div>' : emptyState('bi-inbox', 'Belum ada pengajuan', '');
  else if (tab === 'tes') isi = tbl(d.tesKes.slice().reverse(), [['Tanggal', r => fmtDate(r.Tanggal)], ['Tes', r => t(r.JenisTes)], ['Tinggi/berat', r => t([r.TinggiCm && r.TinggiCm + ' cm', r.BeratKg && r.BeratKg + ' kg'].filter(x => x).join(' · '))], ['Tensi/nadi', r => t([r.Sistolik && r.Sistolik + '/' + r.Diastolik, r.Nadi && r.Nadi + ' bpm'].filter(x => x).join(' · '))], ['Kesimpulan', r => t(r.Kesimpulan)], ['Diinput', r => t(r.DiinputOleh)]]);
  else if (tab === 'cedera') isi = d.cedera.length ? '<div class="d-grid gap-2">' + d.cedera.slice().reverse().map(k27CederaKartu).join('') + '</div>' : emptyState('bi-bandaid', 'Tidak ada riwayat cedera', '');
  else isi = garis.length ? '<ol class="rm-garis">' + garis.map(g => '<li style="--w:' + g.w + '"><i class="bi ' + g.ik + '"></i><div><div class="small text-muted">' + (g.t ? fmtDate(g.t, true) : '—') + ' · ' + esc(g.j) + '</div><b>' + esc(g.b) + '</b>' +
    (g.o ? ' <span class="small text-muted">· ' + esc(g.o) + '</span>' : '') + (g.x ? '<div class="small">' + esc(String(g.x).substring(0, 240)) + '</div>' : '') + '</div></li>').join('') + '</ol>' : emptyState('bi-inbox', 'Belum ada riwayat', 'Pemeriksaan dan pelayanan atlet ini akan tampil di sini.');
  return '<div class="card-x card-pad mb-3"><div class="d-flex flex-wrap gap-3 align-items-center"><div class="avatar-x">' + esc((a.Nama || '?').charAt(0)) + '</div><div class="grow"><h2 class="h5 mb-0">' + esc(a.Nama) + '</h2>' +
    '<div class="small text-muted">' + esc(a.Cabor) + (a.StatusKelaikan ? ' · Kelaikan: ' + esc(a.StatusKelaikan) : '') + '</div></div>' +
    (aktif.length ? pill('p-bad', 'bi-bandaid', aktif.length + ' cedera aktif') : pill('p-ok', 'bi-check-circle', 'Tidak ada cedera aktif')) + '</div>' +
    (a.CatatanKelaikan ? '<div class="notice notice-amber small mt-2 mb-0"><i class="bi bi-exclamation-triangle"></i><div><b>Catatan kelaikan:</b> ' + esc(a.CatatanKelaikan) + '</div></div>' : '') +
    '<div class="notice notice-lock small mt-2 mb-0"><i class="bi bi-shield-lock"></i><div>Akses Anda ke rekam medis ini dicatat. Catatan psikologi tidak ditampilkan.</div></div></div>' +
    '<div class="card-x">' + k27Tabs('rekamMon', tabs.map(x => [x[0], x[1], x[2] || '']), tab) + '<div class="card-pad">' + isi + '</div></div>';
}

// ════════════════════════════════════════════════════════════════════════════
// 7) REKAP CEDERA — treatment & fase pemulihan
// ════════════════════════════════════════════════════════════════════════════
const K27_FASE_WARNA = { AKUT: '#DC2626', SUBAKUT: '#EA580C', REHABILITASI: '#CA8A04', KEMBALI_LATIHAN: '#2563EB', KEMBALI_BERTANDING: '#7C3AED', SEMBUH: '#15803D' };
function k27Fase(f) { const L = (V27().cederaKonst || {}).faseLabel || {}; return '<span class="fase-pill" style="--f:' + (K27_FASE_WARNA[f] || '#64748B') + '">' + esc(L[f] || f) + '</span>'; }
function k27CederaKartu(c) {
  const v = V27(), pen = parseJSON(c.Penanganan, []), K = v.cederaKonst;
  const hari = Math.max(0, Math.round((new Date((c.Status === 'SEMBUH' && c.TanggalSembuh ? c.TanggalSembuh : todayISO()) + 'T12:00:00') - new Date(c.TanggalCedera + 'T12:00:00')) / 86400000));
  const idx = K.fase.indexOf(c.Fase);
  let aksi = '';
  if (v.kap.cederaTangani) aksi += '<button class="btn btn-sm btn-navy" onclick="k27Penanganan(\'' + c.ID + '\')"><i class="bi bi-plus-lg"></i> Penanganan' + (is('MASSEUR') ? '' : ' / fase') + '</button>';
  if (v.kap.cederaTulis) aksi += '<button class="btn btn-sm btn-outline-x" onclick="k27CederaForm(\'' + c.ID + '\')"><i class="bi bi-pencil"></i> Ubah</button>';
  if (is('SUPERADMIN') || (c.IDPencatat === App.user.ID && pen.length <= 1)) aksi += '<button class="btn btn-sm btn-outline-danger" onclick="k27HapusCedera(\'' + c.ID + '\')" aria-label="Hapus"><i class="bi bi-trash"></i></button>';
  return '<div class="card-x card-pad ced-kartu' + (c.Status === 'SEMBUH' ? ' sembuh' : '') + '"><div class="d-flex flex-wrap gap-2 align-items-start"><div class="grow min-w-0"><div class="d-flex flex-wrap gap-2 align-items-center"><b>' + esc(c.NamaAtlet) + '</b><span class="small text-muted">' + esc(c.Cabor) + '</span>' +
    pill(c.Tingkat === 'BERAT' ? 'p-bad' : c.Tingkat === 'SEDANG' ? 'p-warn' : 'p-info', 'bi-bandaid', String(c.Tingkat || '').toLowerCase()) + '</div>' +
    '<div class="small"><b>' + esc(c.Jenis) + '</b> · ' + esc(c.BagianTubuh) + (c.Sisi && c.Sisi !== '-' ? ' ' + esc(String(c.Sisi).toLowerCase()) : '') + ' · ' + esc(String(c.Konteks || '').toLowerCase()) + ' · ' + fmtDate(c.TanggalCedera) + ' (' + hari + ' hari)</div>' +
    (c.Diagnosis ? '<div class="small text-muted">Diagnosis: ' + esc(c.Diagnosis) + '</div>' : c._ringkas ? '<div class="small text-muted">Detail diagnosis hanya untuk tim medis & monitoring.</div>' : '') +
    (c.PerkiraanKembali && c.Status !== 'SEMBUH' ? '<div class="small">Perkiraan kembali: <b>' + fmtDate(c.PerkiraanKembali) + '</b></div>' : '') + '</div>' + k27Fase(c.Fase) + '</div>' +
    '<div class="ced-alur" aria-label="Fase pemulihan">' + K.fase.map((f, i) => '<span class="' + (i < idx ? 'lewat' : i === idx ? 'kini' : '') + '" title="' + esc(K.faseLabel[f]) + '"></span>').join('') + '</div>' +
    '<details class="mt-2"><summary class="small fw-semibold">Treatment & riwayat fase (' + pen.length + ')</summary><ol class="ced-pen">' + pen.slice().reverse().map(p => '<li><div class="small text-muted">' + fmtDate(p.tgl) + (p.oleh ? ' · ' + esc(p.oleh) : '') + (p.peran ? ' (' + esc(k27Peran(p.peran)) + ')' : '') + '</div><b>' + esc(p.jenis) + '</b> ' + k27Fase(p.fase) +
      (p.isi ? '<div class="small">' + esc(p.isi) + '</div>' : '') + '</li>').join('') + '</ol></details>' + (aksi ? '<div class="d-flex flex-wrap gap-2 mt-2">' + aksi + '</div>' : '') + '</div>';
}
function renderCedera(el) {
  const v = V27(), K = v.cederaKonst, L = (v.cedera || []).slice().sort((a, b) => String(b.TanggalCedera).localeCompare(String(a.TanggalCedera)));
  const f = App.k27.f.ced || (App.k27.f.ced = { status: 'AKTIF', cabor: '', fase: '', tahun: '' });
  const tab = App.k27.tab.cedera || 'daftar';
  const lihat = L.filter(c => (!f.status || c.Status === f.status) && (!f.cabor || c.Cabor === f.cabor) && (!f.fase || c.Fase === f.fase) && (!f.tahun || String(c.TanggalCedera).substring(0, 4) === f.tahun));
  const aktif = L.filter(c => c.Status === 'AKTIF'), cabor = Array.from(new Set(L.map(c => c.Cabor))).sort(), tahun = Array.from(new Set(L.map(c => String(c.TanggalCedera).substring(0, 4)))).sort().reverse();
  const sembuh = L.filter(c => c.Status === 'SEMBUH' && c.TanggalSembuh), rataPulih = sembuh.length ? Math.round(sembuh.reduce((s, c) => s + (new Date(c.TanggalSembuh) - new Date(c.TanggalCedera)) / 86400000, 0) / sembuh.length) : 0;
  const judul = is('ATLET') ? 'Cedera Saya' : is('PELATIH') ? 'Cedera Atlet Cabor' : 'Rekapitulasi Cedera';
  const desk = is('ATLET') ? 'Riwayat cedera Anda, penanganan, dan fase pemulihan.' : v.kap.cederaTulis ? 'Catat cedera atlet, tambahkan penanganan (treatment), dan perbarui fase pemulihan.' :
    'Jumlah cedera, treatment yang sudah diberikan, dan fase pemulihan setiap atlet.';
  let isi;
  if (tab === 'rekap') {
    const hit = (arr, k) => { const o = {}; arr.forEach(c => o[c[k]] = (o[c[k]] || 0) + 1); return Object.keys(o).map(x => [x, o[x]]).sort((a, b) => b[1] - a[1]); };
    const tind = {}; L.forEach(c => parseJSON(c.Penanganan, []).forEach(p => { if (p.jenis && p.jenis !== 'Cedera dicatat' && p.jenis !== 'Perubahan fase') tind[p.jenis] = (tind[p.jenis] || 0) + 1; }));
    const tindL = Object.keys(tind).map(x => [x, tind[x]]).sort((a, b) => b[1] - a[1]);
    const bar = (rows, maks) => rows.length ? rows.map(r => '<div class="ced-bar"><span>' + esc(r[0]) + '</span><i style="width:' + Math.max(4, Math.round(r[1] / maks * 100)) + '%"></i><b>' + r[1] + '</b></div>').join('') : '<p class="small text-muted">Belum ada data.</p>';
    const byCab = hit(L, 'Cabor'), byBag = hit(L, 'BagianTubuh').slice(0, 8), byJen = hit(L, 'Jenis').slice(0, 8);
    isi = '<div class="row g-3"><div class="col-lg-6"><div class="card-x card-pad h-100"><h2 class="card-title-x mb-2">Cedera aktif per fase</h2><div class="an-grafik"><canvas id="cdFase" aria-label="Grafik cedera aktif per fase"></canvas></div></div></div>' +
      '<div class="col-lg-6"><div class="card-x card-pad h-100"><h2 class="card-title-x mb-2">Per cabor</h2>' + bar(byCab, byCab[0] ? byCab[0][1] : 1) + '</div></div>' +
      '<div class="col-lg-4"><div class="card-x card-pad h-100"><h2 class="card-title-x mb-2">Bagian tubuh</h2>' + bar(byBag, byBag[0] ? byBag[0][1] : 1) + '</div></div>' +
      '<div class="col-lg-4"><div class="card-x card-pad h-100"><h2 class="card-title-x mb-2">Jenis cedera</h2>' + bar(byJen, byJen[0] ? byJen[0][1] : 1) + '</div></div>' +
      '<div class="col-lg-4"><div class="card-x card-pad h-100"><h2 class="card-title-x mb-2">Treatment diberikan</h2>' + bar(tindL, tindL[0] ? tindL[0][1] : 1) + '</div></div></div>';
  } else {
    isi = '<div class="card-x card-pad"><div class="d-flex flex-wrap gap-2 mb-3">' + k27Sel('ced', 'status', [['AKTIF', 'Masih dalam pemulihan'], ['SEMBUH', 'Sembuh'], ['', 'Semua']]) +
      (cabor.length > 1 ? k27Sel('ced', 'cabor', [['', 'Semua cabor']].concat(cabor.map(c => [c, c]))) : '') + k27Sel('ced', 'fase', [['', 'Semua fase']].concat(K.fase.map(x => [x, K.faseLabel[x]]))) +
      (tahun.length > 1 ? k27Sel('ced', 'tahun', [['', 'Semua tahun']].concat(tahun.map(x => [x, x]))) : '') + '</div>' +
      (lihat.length ? '<div class="d-grid gap-2">' + lihat.map(k27CederaKartu).join('') + '</div>' : emptyState('bi-bandaid', 'Tidak ada data cedera', v.kap.cederaTulis ? 'Tekan "Catat Cedera" saat ada atlet cedera.' : 'Cedera yang dicatat tim medis tampil di sini.')) + '</div>';
  }
  el.innerHTML = pageHead('Kesehatan', judul, desk, v.kap.cederaTulis ? '<button class="btn btn-orange" onclick="k27CederaForm()"><i class="bi bi-plus-lg"></i> Catat Cedera</button>' : '') +
    '<div class="row g-3 mb-3">' + k27Kpi('Cedera aktif', aktif.length, '#DC2626', 'bi-bandaid', Array.from(new Set(aktif.map(c => c.IDAtlet))).length + ' atlet') +
    k27Kpi('Fase akut', aktif.filter(c => c.Fase === 'AKUT' || c.Fase === 'SUBAKUT').length, '#EA580C', 'bi-exclamation-triangle', '') +
    k27Kpi('Rehabilitasi / kembali latihan', aktif.filter(c => ['REHABILITASI', 'KEMBALI_LATIHAN', 'KEMBALI_BERTANDING'].indexOf(c.Fase) > -1).length, '#2563EB', 'bi-arrow-repeat', '') +
    k27Kpi('Sembuh', L.filter(c => c.Status === 'SEMBUH').length, '#15803D', 'bi-check2-circle', rataPulih ? 'rata-rata ' + rataPulih + ' hari' : '') + '</div>' +
    (is('ATLET') ? '' : '<div class="ced-pipa mb-3">' + K.fase.map(x => { const n = aktif.filter(c => c.Fase === x).length + (x === 'SEMBUH' ? L.filter(c => c.Status === 'SEMBUH').length : 0);
      return '<button style="--f:' + K27_FASE_WARNA[x] + '" class="' + (f.fase === x ? 'active' : '') + '" onclick="App.k27.f.ced.fase=App.k27.f.ced.fase===\'' + x + '\'?\'\':\'' + x + '\';App.k27.f.ced.status=\'' + (x === 'SEMBUH' ? 'SEMBUH' : 'AKTIF') + '\';App.k27.tab.cedera=\'daftar\';renderSection(\'cedera\')"><b>' + n + '</b><span>' + esc(K.faseLabel[x]) + '</span></button>'; }).join('') + '</div>') +
    (is('ATLET') ? '' : '<div class="card-x mb-3">' + k27Tabs('cedera', [['daftar', 'Daftar cedera'], ['rekap', 'Rekapitulasi']], tab) + '</div>') + isi;
  if (tab === 'rekap') k27Grafik('cdFase', { type: 'bar', data: { labels: K.fase.filter(x => x !== 'SEMBUH').map(x => K.faseLabel[x]),
    datasets: [{ label: 'Cedera aktif', data: K.fase.filter(x => x !== 'SEMBUH').map(x => aktif.filter(c => c.Fase === x).length), backgroundColor: K.fase.filter(x => x !== 'SEMBUH').map(x => K27_FASE_WARNA[x]), borderRadius: 6 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
}
function k27CederaForm(id) {
  const v = V27(), K = v.cederaKonst, c = id ? (v.cedera || []).find(x => x.ID === id) : null;
  const atl = (App.data.atlet || []).filter(a => a.Arsip !== 'YA').sort((a, b) => a.Nama.localeCompare(b.Nama));
  const opt = (arr, cur, lbl) => arr.map(x => '<option value="' + esc(x) + '" ' + (cur === x ? 'selected' : '') + '>' + esc(lbl ? lbl[x] || x : x) + '</option>').join('');
  openModal(c ? 'Ubah data cedera' : 'Catat cedera',
    '<div class="row g-2"><div class="col-sm-7"><label class="form-label" for="cfAtlet">Atlet <span class="req">*</span></label><select id="cfAtlet" class="form-select" ' + (c ? 'disabled' : '') + '>' +
    atl.map(a => '<option value="' + a.ID + '" ' + (c && c.IDAtlet === a.ID ? 'selected' : '') + '>' + esc(a.Nama) + ' · ' + esc(a.Cabor) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-5"><label class="form-label" for="cfTgl">Tanggal cedera <span class="req">*</span></label><input id="cfTgl" type="date" class="form-control" max="' + todayISO() + '" value="' + esc(c ? c.TanggalCedera : todayISO()) + '"></div>' +
    '<div class="col-sm-6"><label class="form-label" for="cfBag">Bagian tubuh <span class="req">*</span></label><select id="cfBag" class="form-select">' + opt(K.bagian, c && c.BagianTubuh) + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="cfSisi">Sisi</label><select id="cfSisi" class="form-select">' + opt(['-', 'KIRI', 'KANAN', 'KEDUANYA'], c && c.Sisi, { '-': 'Tidak berlaku', KIRI: 'Kiri', KANAN: 'Kanan', KEDUANYA: 'Keduanya' }) + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="cfJenis">Jenis cedera <span class="req">*</span></label><select id="cfJenis" class="form-select">' + opt(K.jenis, c && c.Jenis) + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="cfTingkat">Tingkat</label><select id="cfTingkat" class="form-select">' + opt(['RINGAN', 'SEDANG', 'BERAT'], c && c.Tingkat, { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' }) + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="cfKonteks">Terjadi saat</label><select id="cfKonteks" class="form-select">' + opt(['LATIHAN', 'PERTANDINGAN', 'LAINNYA'], c && c.Konteks, { LATIHAN: 'Latihan', PERTANDINGAN: 'Pertandingan', LAINNYA: 'Lainnya' }) + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="cfMek">Mekanisme</label><select id="cfMek" class="form-select">' + opt(['NON_KONTAK', 'KONTAK', 'OVERUSE', 'LAINNYA'], c && c.Mekanisme, { NON_KONTAK: 'Non-kontak', KONTAK: 'Kontak/benturan', OVERUSE: 'Overuse (berulang)', LAINNYA: 'Lainnya' }) + '</select></div>' +
    (c ? '' : '<div class="col-sm-6"><label class="form-label" for="cfFase">Fase saat ini</label><select id="cfFase" class="form-select">' + opt(K.fase, 'AKUT', K.faseLabel) + '</select></div>') +
    '<div class="col-sm-6"><label class="form-label" for="cfKembali">Perkiraan kembali latihan</label><input id="cfKembali" type="date" class="form-control" value="' + esc(c ? c.PerkiraanKembali : '') + '"></div>' +
    '<div class="col-12"><label class="form-label" for="cfDiag">Diagnosis / temuan</label><textarea id="cfDiag" class="form-control" rows="2" maxlength="1000">' + esc(c ? c.Diagnosis : '') + '</textarea></div>' +
    (c ? '' : '<div class="col-12"><label class="form-label" for="cfCat">Catatan penanganan awal</label><input id="cfCat" class="form-control" maxlength="500" placeholder="mis. RICE 20 menit, rujuk fisioterapi"></div>') + '</div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnCf">Simpan</button>', 'lg');
  $('#btnCf').onclick = () => {
    const b = $('#btnCf'); btnBusy(b, true, 'Menyimpan…');
    apiT('simpanCedera', { ID: c ? c.ID : '', IDAtlet: c ? c.IDAtlet : $('#cfAtlet').value, TanggalCedera: $('#cfTgl').value, BagianTubuh: $('#cfBag').value, Sisi: $('#cfSisi').value, Jenis: $('#cfJenis').value,
      Tingkat: $('#cfTingkat').value, Konteks: $('#cfKonteks').value, Mekanisme: $('#cfMek').value, Fase: $('#cfFase') ? $('#cfFase').value : '', PerkiraanKembali: $('#cfKembali').value,
      Diagnosis: $('#cfDiag').value, Catatan: $('#cfCat') ? $('#cfCat').value : '' })
      .then(r => { closeModal(); showToast('Cedera', r.message, 'success'); App.k27.cache.rm = null; refreshData(false); }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function k27Penanganan(id) {
  const v = V27(), K = v.cederaKonst, c = (v.cedera || []).find(x => x.ID === id); if (!c) return;
  const bolehFase = !is('MASSEUR');
  openModal('Penanganan · ' + c.NamaAtlet, '<div class="small text-muted mb-2">' + esc(c.Jenis) + ' · ' + esc(c.BagianTubuh) + ' · fase sekarang ' + k27Fase(c.Fase) + '</div>' +
    '<div class="row g-2"><div class="col-sm-6"><label class="form-label" for="pnJenis">Treatment</label><select id="pnJenis" class="form-select">' + (bolehFase ? '<option value="">— hanya ubah fase —</option>' : '') +
    K.tindakan.map(t => '<option>' + esc(t) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="pnTgl">Tanggal</label><input id="pnTgl" type="date" class="form-control" max="' + todayISO() + '" value="' + todayISO() + '"></div>' +
    (bolehFase ? '<div class="col-sm-6"><label class="form-label" for="pnFase">Fase pemulihan</label><select id="pnFase" class="form-select"><option value="">Tetap (' + esc(K.faseLabel[c.Fase]) + ')</option>' +
      K.fase.filter(x => x !== c.Fase).map(x => '<option value="' + x + '">' + esc(K.faseLabel[x]) + '</option>').join('') + '</select></div>' +
      '<div class="col-sm-6"><label class="form-label" for="pnKembali">Perkiraan kembali</label><input id="pnKembali" type="date" class="form-control" value="' + esc(c.PerkiraanKembali || '') + '"></div>' : '') +
    '<div class="col-12"><label class="form-label" for="pnCat">Catatan</label><textarea id="pnCat" class="form-control" rows="2" maxlength="800" placeholder="Tindakan yang diberikan, respon atlet, rencana berikutnya"></textarea></div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="btnPn">Simpan</button>');
  $('#btnPn').onclick = () => {
    const b = $('#btnPn'), fase = $('#pnFase') ? $('#pnFase').value : '';
    if (!$('#pnJenis').value && !fase) return showToast('Lengkapi', 'Pilih treatment atau fase baru.', 'warning');
    btnBusy(b, true, 'Menyimpan…');
    apiT('tambahPenangananCedera', id, { jenis: $('#pnJenis').value, tanggal: $('#pnTgl').value, faseBaru: fase, perkiraanKembali: $('#pnKembali') ? $('#pnKembali').value : '', catatan: $('#pnCat').value })
      .then(r => { closeModal(); showToast('Penanganan dicatat', r.message, 'success'); App.k27.cache.rm = null; refreshData(false); }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
async function k27HapusCedera(id) {
  if (!(await confirmP('Hapus data cedera?', 'Data cedera dan riwayat penanganannya dihapus permanen.', 'Hapus'))) return;
  apiT('hapusCedera', id).then(r => { showToast('Dihapus', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
}

// ════════════════════════════════════════════════════════════════════════════
// 8) JADWAL ULANG LAYANAN (atlet & pelatih mengusulkan, tim medis memutuskan)
// ════════════════════════════════════════════════════════════════════════════
function k27UsulBoleh(p) {
  if (!V27().kap.jadwalUlang) return false;
  if (is('SUPERADMIN')) return true;
  if (is('ATLET')) return !!App.user.IDAtlet && p.IDAtlet === App.user.IDAtlet;
  if (is('PELATIH')) return p.IDPengaju === App.user.ID || p.Cabor === App.user.Cabor;
  return false;
}
const _ajuKartu27 = ajuKartu;
window.ajuKartu = function (p) {
  const h = _ajuKartu27(p), medis = !!(V26().kap || {}).tinjau && ajuTujuanSaya(p);
  let blok = '';
  if (p.UsulStatus === 'MENUNGGU') {
    blok = '<div class="usul-blok"><div class="label-sm"><i class="bi bi-calendar2-week"></i> Usul jadwal ulang · ' + esc(p.UsulOleh) + ' (' + esc(k27Peran(p.UsulPeran)) + ')</div>' +
      '<div><s class="text-muted">' + fmtDate(p.JadwalTanggal) + ' ' + esc(p.JadwalJam || '') + '</s> → <b>' + fmtDate(p.UsulTanggal, true) + ' pukul ' + esc(p.UsulJam) + '</b></div>' +
      '<div class="small">Alasan: ' + esc(p.UsulAlasan) + '</div><div class="d-flex flex-wrap gap-2 mt-2">' +
      (medis ? '<button class="btn btn-sm btn-navy" onclick="k27PutusUsul(\'' + p.ID + '\',true)"><i class="bi bi-check2"></i> Terima jadwal baru</button><button class="btn btn-sm btn-outline-x" onclick="k27PutusUsul(\'' + p.ID + '\',false)">Tolak</button>' : '') +
      (k27UsulBoleh(p) ? '<button class="btn btn-sm btn-outline-x" onclick="k27BatalUsul(\'' + p.ID + '\')">Batalkan usulan</button>' : '') +
      (!medis ? '<span class="small text-muted align-self-center">Menunggu jawaban tim medis</span>' : '') + '</div></div>';
  } else if (p.Status === 'DISETUJUI' && k27UsulBoleh(p)) {
    blok = (p.UsulStatus === 'DITOLAK' ? '<div class="small text-danger mt-2"><i class="bi bi-x-circle"></i> Usul jadwal ulang terakhir ditolak tim medis.</div>' : p.UsulStatus === 'DITERIMA' ? '<div class="small text-success mt-2"><i class="bi bi-check-circle"></i> Jadwal sudah diubah sesuai usulan.</div>' : '') +
      '<div class="mt-2"><button class="btn btn-sm btn-outline-x" onclick="k27UsulForm(\'' + p.ID + '\')"><i class="bi bi-calendar2-week"></i> Ajukan jadwal ulang</button></div>';
  }
  if (!blok) return h;
  const i = h.lastIndexOf('</div>');
  return h.slice(0, i) + blok + h.slice(i);
};
function k27CariAju(id) { return ((V26().pengajuan || []).find(x => x.ID === id)) || (((App.k27.cache.rm || {}).pengajuan || []).find(x => x.ID === id)) || {}; }
function k27UsulForm(id) {
  const p = k27CariAju(id);
  openModal('Ajukan jadwal ulang', '<div class="small mb-2"><b>' + esc(p.JenisLayanan) + '</b> · ' + esc(p.NamaAtlet) + '<br>Jadwal sekarang: ' + fmtDate(p.JadwalTanggal, true) + ' ' + esc(p.JadwalJam || '') + '</div>' +
    '<div class="row g-2"><div class="col-7"><label class="form-label" for="usTgl">Tanggal baru</label><input id="usTgl" type="date" class="form-control" min="' + todayISO() + '" value="' + esc(p.JadwalTanggal >= todayISO() ? p.JadwalTanggal : todayISO()) + '"></div>' +
    '<div class="col-5"><label class="form-label" for="usJam">Jam</label><input id="usJam" type="time" class="form-control" value="' + esc(p.JadwalJam || '') + '"></div>' +
    '<div class="col-12"><label class="form-label" for="usAl">Alasan <span class="req">*</span></label><textarea id="usAl" class="form-control" rows="2" maxlength="500" placeholder="mis. Bentrok dengan uji coba tanding"></textarea></div></div>' +
    '<div class="notice notice-info small mt-2 mb-0"><i class="bi bi-info-circle"></i><div>Jadwal baru berlaku setelah disetujui tim medis. Sampai itu, jadwal lama tetap berlaku.</div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-orange" id="btnUs"><i class="bi bi-send"></i> Kirim usulan</button>');
  $('#btnUs').onclick = () => {
    const b = $('#btnUs'); btnBusy(b, true, 'Mengirim…');
    apiT('usulJadwalUlang', id, { tanggal: $('#usTgl').value, jam: $('#usJam').value, alasan: $('#usAl').value })
      .then(r => { closeModal(); showToast('Usulan terkirim', r.message, 'success'); refreshData(false); }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}
async function k27BatalUsul(id) {
  if (!(await confirmP('Batalkan usulan?', 'Jadwal lama tetap berlaku.', 'Batalkan usulan'))) return;
  apiT('batalUsulJadwal', id).then(r => { showToast('Dibatalkan', r.message, 'success'); refreshData(false); }).catch(e => showToast('Gagal', e.message, 'danger'));
}
function k27PutusUsul(id, terima) {
  const p = k27CariAju(id);
  openModal(terima ? 'Terima jadwal ulang' : 'Tolak jadwal ulang', terima ?
    '<p class="small">Usulan: <b>' + fmtDate(p.UsulTanggal, true) + ' ' + esc(p.UsulJam) + '</b>. Anda dapat menyesuaikan tanggal/jam sebelum menerima.</p><div class="row g-2"><div class="col-7"><label class="form-label" for="puTgl">Tanggal</label><input id="puTgl" type="date" class="form-control" min="' + todayISO() + '" value="' + esc(p.UsulTanggal) + '"></div>' +
    '<div class="col-5"><label class="form-label" for="puJam">Jam</label><input id="puJam" type="time" class="form-control" value="' + esc(p.UsulJam) + '"></div><div class="col-12"><label class="form-label" for="puCat">Catatan (opsional)</label><input id="puCat" class="form-control" maxlength="500"></div></div>'
    : '<label class="form-label" for="puCat">Alasan penolakan <span class="req">*</span></label><textarea id="puCat" class="form-control" rows="2" maxlength="500"></textarea><div class="form-text">Jadwal tetap ' + fmtDate(p.JadwalTanggal) + ' ' + esc(p.JadwalJam || '') + '.</div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn ' + (terima ? 'btn-navy' : 'btn-danger') + '" id="btnPu">' + (terima ? 'Terima' : 'Tolak') + '</button>');
  $('#btnPu').onclick = () => {
    const b = $('#btnPu'); btnBusy(b, true, 'Menyimpan…');
    apiT('putuskanJadwalUlang', id, terima, { tanggal: $('#puTgl') ? $('#puTgl').value : '', jam: $('#puJam') ? $('#puJam').value : '', catatan: $('#puCat').value })
      .then(r => { closeModal(); showToast(terima ? 'Jadwal diubah' : 'Usulan ditolak', r.message, 'success'); refreshData(false); }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 9) LOGBOOK: beberapa / semua atlet di cabor yang dikunjungi
// ════════════════════════════════════════════════════════════════════════════
function k27LbMultiHTML(f) {
  if (f.IDAtlet || !f.Cabor) return '<div class="form-text">Pilih satu atlet, atau kosongkan atlet dan pilih cabor untuk mencatat beberapa/semua atlet cabor sekaligus.</div>';
  const atl = (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && a.Cabor === f.Cabor).sort((a, b) => a.Nama.localeCompare(b.Nama));
  if (!atl.length) return '';
  const pilih = f.multi || [], semua = atl.length && atl.every(a => pilih.indexOf(a.ID) > -1);
  return '<div class="lb-multi"><div class="d-flex flex-wrap align-items-center gap-2 mb-2"><b class="small grow"><i class="bi bi-people"></i> Atlet ' + esc(f.Cabor) + ' yang dikunjungi <span class="text-muted">(' + pilih.length + '/' + atl.length + ')</span></b>' +
    '<button type="button" class="btn btn-sm ' + (semua ? 'btn-navy' : 'btn-outline-x') + '" onclick="k27LbSemua(' + (semua ? 'false' : 'true') + ')"><i class="bi ' + (semua ? 'bi-check2-square' : 'bi-square') + '"></i> Semua atlet cabor</button></div>' +
    '<div class="chips-f">' + atl.map(a => '<button type="button" class="' + (pilih.indexOf(a.ID) > -1 ? 'active' : '') + '" onclick="k27LbToggle(\'' + a.ID + '\')">' + esc(a.Nama) + '</button>').join('') + '</div>' +
    '<div class="form-text">Kosongkan bila kunjungan untuk cabor secara umum.</div></div>';
}
function k27LbRender() { const b = $('#lbMulti'); if (b) b.innerHTML = k27LbMultiHTML(App.ui.lbForm || {}); }
function k27LbToggle(id) { const f = App.ui.lbForm; f.multi = (f.multi || []).slice(); const i = f.multi.indexOf(id); if (i > -1) f.multi.splice(i, 1); else f.multi.push(id); lbSave(); k27LbRender(); }
function k27LbSemua(on) { const f = App.ui.lbForm; f.multi = on ? (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && a.Cabor === f.Cabor).map(a => a.ID) : []; lbSave(); k27LbRender(); }
const _renderLogbook27 = renderLogbook;
window.renderLogbook = RENDERERS.logbook = function (el) {
  _renderLogbook27(el);
  const c = $('#lbCabor'); if (!c) return;
  const row = c.closest('.row'); if (row) row.insertAdjacentHTML('afterend', '<div id="lbMulti" class="mt-2">' + k27LbMultiHTML(App.ui.lbForm || {}) + '</div>');
};
const _lbSet27 = lbSet;
window.lbSet = function (k, v) {
  _lbSet27(k, v);
  if (k === 'IDAtlet' || k === 'Cabor') { const f = App.ui.lbForm; if (k === 'Cabor' || v) f.multi = []; lbSave(); k27LbRender(); }
};
window.kirimLogbook = function (btn) {
  const f = App.ui.lbForm;
  if (!f.IDAtlet && !f.Cabor) return showToast('Lengkapi data', 'Pilih atlet atau cabor yang dikunjungi.', 'warning');
  if ((f.Catatan || '').trim().length < 10) return markInvalid($('#lbF [name=Catatan]'), 'Catatan minimal 10 karakter.');
  if (subOk('sub.wajah') && !f.foto) return showToast('Verifikasi wajah', 'Rekam wajah petugas terlebih dahulu.', 'warning');
  const p = Geo.pos, multi = !f.IDAtlet && f.Cabor ? (f.multi || []) : [];
  const nCabor = (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && a.Cabor === f.Cabor).length;
  const payload = { JenisKegiatan: f.JenisKegiatan, IDAtlet: f.IDAtlet || '', Cabor: f.Cabor || '', Catatan: f.Catatan, TautanRekam: f.TautanRekam || '',
    lat: p ? p.latitude : null, lng: p ? p.longitude : null, akurasi: p ? p.accuracy : null, descriptor: f.descriptor || null, foto: f.foto || '', sumberFoto: f.sumberFoto,
    dokumentasi: f.dok || [], idLokal: uid() };
  if (multi.length) { payload.IDAtletList = multi.slice(); payload.SemuaAtlet = multi.length === nCabor; }
  btnBusy(btn, true, 'Mengirim…');
  apiT('submitLogbook', payload).then(r => {
    showToast('Logbook tersimpan', r.message + (multi.length ? ' (' + multi.length + ' atlet)' : ''), r.data.Status === 'VALID' ? 'success' : 'warning');
    delete App.c2.riwayat[ymNow()];
    lbReset();
  }).catch(e => {
    if (isNetErr(e)) { enqueue('submitLogbook', payload); showToast('Tersimpan di perangkat', 'Logbook dikirim otomatis saat koneksi kembali.', 'info'); lbReset(); }
    else { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); }
  });
};

// ════════════════════════════════════════════════════════════════════════════
// 10) PRESENSI mengikuti jam kerja/latihan yang diatur Monitoring
// ════════════════════════════════════════════════════════════════════════════
/** Jam hari ini dari jadwal mingguan pengguna (v2.12; bootstrap lama tanpa "minggu" tetap didukung). */
function k27JamHariIni(s) {
  const j = V27().jamSaya || {};
  if (!j.minggu) return j[s] || null;
  const d = new Date().getDay(), x = j.minggu[d], nm = j.nama || 'umum';
  if (j.jenis === 'LATIHAN') { const t = x && x[s]; return { jenis: 'LATIHAN', mulai: t ? t.mulai : '', selesai: t ? t.selesai : '', libur: !t, liburHari: !x, hariNama: K27_HARI_P[d], label: 'jam latihan ' + nm + ' sesi ' + (s === 'PAGI' ? 'pagi' : 'sore') }; }
  return { jenis: 'KERJA', mulai: x ? x.mulai : '', selesai: x ? x.selesai : '', libur: !x, liburHari: !x, hariNama: K27_HARI_P[d], label: 'jam kerja' + (j.sumber === 'PERAN' ? ' ' + nm : '') };
}
function k27JamSesi(s) { const j = V27().jamSaya || {}, w = k27JamHariIni(s); return j.aktif && w && !w.libur && w.mulai ? w : null; }
const _absJamSesi27 = absJamSesi;
window.absJamSesi = function (s) { const w = k27JamSesi(s); return w ? w.mulai : _absJamSesi27(s); };
function k27LuarJam(tipe) {
  const j = V27().jamSaya || {}; if (!j.aktif) return '';
  const s = App.ui.sesi || sesiSekarang(), w = k27JamHariIni(s); if (!w) return '';
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), mn = t => { const x = String(t).split(':').map(Number); return x[0] * 60 + (x[1] || 0); };
  if (w.liburHari) return 'Hari ini (' + (w.hariNama || K27_HARI_P[d.getDay()]) + ') bukan hari ' + (w.jenis === 'LATIHAN' ? 'latihan' : 'kerja') + '.';
  if (w.libur) return 'Tidak ada ' + w.label + ' hari ini.';
  if ((w.hari || []).length && w.hari.map(Number).indexOf(d.getDay()) < 0) return 'Hari ini bukan hari ' + (w.jenis === 'LATIHAN' ? 'latihan' : 'kerja') + '.';
  if (!w.mulai || !w.selesai) return '';
  const a = mn(w.mulai), z = mn(w.selesai), ok = tipe === 'MASUK' ? (m >= a - Number(j.sebelum || 0) && m <= z) : (m >= a && m <= z + Number(j.sesudah || 0));
  return ok ? '' : 'Sekarang di luar ' + w.label + ' (' + w.mulai + '–' + w.selesai + ').';
}
/** Kartu "Jam kerja/latihan Anda" di halaman Presensi (v2.12). */
function k27JadwalSayaHTML() {
  const j = V27().jamSaya || {};
  if (!j.minggu || !(a2() || {}).presSelf) return '';
  const lat = j.jenis === 'LATIHAN', sumber = j.sumber === 'CABOR' ? 'aturan cabor ' + j.nama : j.sumber === 'PERAN' ? 'aturan peran ' + j.nama : 'jam umum';
  return '<details class="card-x card-pad mt-3 jm-saya"><summary class="fw-semibold"><i class="bi bi-calendar-week"></i> ' + (lat ? 'Jam latihan' : 'Jam kerja') + ' Anda minggu ini <span class="small text-muted fw-normal">· ' + esc(sumber) + '</span></summary>' +
    '<div class="mt-2">' + k27MingguBaca(j.minggu, lat) + '</div><div class="small text-muted mt-2">' + (j.aktif ? (j.tindakan === 'TOLAK' ? 'Presensi di luar jam ditolak.' : 'Presensi di luar jam tetap tercatat dan ditandai untuk ditinjau.') +
      (Number(j.sebelum) ? ' Boleh masuk ' + j.sebelum + ' menit lebih awal.' : '') : 'Pemeriksaan jam belum diaktifkan — presensi diterima kapan saja.') + '</div></details>';
}
(function pasangJadwalSaya212() {
  const _rs = window.renderSection;
  window.renderSection = function (sec) {
    const h = _rs.apply(this, arguments);
    if (sec === 'presensi') { try { const el = document.getElementById('section-presensi'), x = k27JadwalSayaHTML(); if (el && x && !el.querySelector('.jm-saya')) el.insertAdjacentHTML('beforeend', x); } catch (e) { console.warn('jadwal', e); } }
    return h;
  };
})();
const _absPeringatan27 = absPeringatan;
window.absPeringatan = function () {
  _absPeringatan27();
  const el = $('#absWarn'); if (!el) return;
  const st = absState(); if (['masuk', 'pulang', 'wajah'].indexOf(st.k) < 0) return;
  const luar = k27LuarJam(st.k === 'pulang' ? 'PULANG' : 'MASUK'); if (!luar) return;
  const tolak = (V27().jamSaya || {}).tindakan === 'TOLAK';
  el.insertAdjacentHTML('afterbegin', '<div class="' + (tolak ? 'abs-tolak' : '') + '"><i class="bi bi-clock-history"></i> ' + esc(luar) + (tolak ? ' Presensi akan ditolak.' : ' Absen tetap tercatat dan ditandai untuk ditinjau.') + '</div>');
};

// ════════════════════════════════════════════════════════════════════════════
// 11) BERANDA ATLET: kartu "Latihan hari ini"
// ════════════════════════════════════════════════════════════════════════════
function k27LatihanHariIniHTML() {
  const v = V27(); if (!v.kap.latIsi) return '';
  const L = v.latihan || {}, h = todayISO(), sudah = {}; (L.hasil || []).forEach(x => sudah[x.IDUnit] = x);
  const U = (L.unit || []).filter(u => u.Tanggal === h && u.Status !== 'BATAL').sort((a, b) => (a.Sesi + a.JamMulai).localeCompare(b.Sesi + b.JamMulai));
  const telat = (L.unit || []).filter(u => u.Tanggal < h && u.Tanggal >= k27Tgl(h, -((L.konst || {}).hariTelat || 3)) && u.Status !== 'BATAL' && !sudah[u.ID]).length;
  return '<div class="card-x card-pad lat-home"><div class="d-flex align-items-center gap-2 mb-2"><i class="bi bi-calendar2-check"></i><b class="grow">Latihan hari ini</b>' +
    (telat ? '<span class="pill p-warn">' + telat + ' belum diisi</span>' : '') + '</div>' +
    (U.length ? U.map(u => '<button class="lat-home-item" onclick="' + (sudah[u.ID] ? 'navigateTo(\'latihan\')' : 'k27HasilForm(\'' + u.ID + '\')') + '"><span class="lat-fokus" style="--f:' + (K27_FOKUS_WARNA[u.Fokus] || '#334155') + '">' + esc(K27_SESI[u.Sesi] || u.Sesi) + '</span>' +
      '<span class="grow text-start"><b>' + esc(u.Judul) + '</b><small>' + esc(u.Fokus) + ' · ' + esc(u.NamaPelatih || '') + '</small></span>' + (sudah[u.ID] ? '<i class="bi bi-check-circle-fill text-success" aria-label="Sudah diisi"></i>' : '<span class="small fw-bold">Isi hasil <i class="bi bi-chevron-right"></i></span>') + '</button>').join('')
      : '<div class="small text-muted">Belum ada unit latihan dari pelatih untuk hari ini.</div>') +
    '<button class="btn btn-sm btn-outline-x w-100 mt-2" onclick="navigateTo(\'latihan\')">Lihat materi & jadwal latihan</button></div>';
}
const _fieldHome27 = fieldHomeHTML;
window.fieldHomeHTML = function (full) {
  const h = _fieldHome27(full), c = k27LatihanHariIniHTML();
  if (!c) return h;
  const i = h.indexOf('<div class="quick-grid">');
  return i > -1 ? h.slice(0, i) + c + h.slice(i) : h.replace(/<\/div>$/, c + '</div>');
};
const _dashV2_27 = renderDashboardV2;
window.renderDashboardV2 = RENDERERS.dashboard = function (el) {
  _dashV2_27(el);
  const c = is('ATLET') ? k27LatihanHariIniHTML() : '';
  if (c) { const s = el.querySelector('.d-none.d-lg-block.mb-3'); if (s) s.insertAdjacentHTML('afterend', '<div class="d-none d-lg-block mb-3">' + c + '</div>'); }
};

// ════════════════════════════════════════════════════════════════════════════
// 12) Istilah, panduan, data segar, dan antre otomatis saat server ramai
// ════════════════════════════════════════════════════════════════════════════
(function istilah27() {
  try { if (typeof INSTR_PERAN !== 'undefined' && INSTR_PERAN.MASSEUR) INSTR_PERAN.MASSEUR[0] = 'Masseur / Terapis'; } catch (e) {}
  try { if (typeof PANDUAN !== 'undefined' && PANDUAN.MASSEUR) PANDUAN.MASSEUR.title = 'Masseur / Terapis'; } catch (e) {}
  if (PANDUAN23.MASSEUR) PANDUAN23.MASSEUR.t = 'Masseur / Terapis';
})();
(function panduan27() {
  const tambah = (k, langkah) => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(langkah); };
  tambah('ATLET', [
    ['Isi hasil latihan', '<b>Latihan & Hasil</b> (atau kartu <b>Latihan hari ini</b> di Beranda) → pilih unit latihan → <b>Isi hasil latihan</b>: kehadiran, durasi, seberapa berat (RPE 1–10), kondisi badan, nyeri, capaian target, lalu <b>Ambil foto</b> bersama pelatih yang melatih → <b>Kirim hasil</b>. Bisa diisi sampai 3 hari setelah latihan.'],
    ['Prestasi Saya', '<b>Prestasi Saya</b> → <b>Tambah Prestasi</b>: kejuaraan, tanggal, tingkat, medali/hasil, dan foto piagam bila ada. Tim Monitoring memverifikasi.'],
    ['Minta jadwal ulang layanan', 'Di <b>Pengajuan dari Pelatih</b>, kartu layanan yang sudah dijadwalkan punya tombol <b>Ajukan jadwal ulang</b>. Isi tanggal, jam, dan alasan. Jadwal baru berlaku setelah tim medis menerima.'],
    ['Cedera Saya', '<b>Cedera Saya</b> menampilkan cedera yang dicatat dokter/fisioterapis, treatment yang sudah diberikan, dan fase pemulihan Anda.']]);
  tambah('PELATIH', [
    ['Program & unit latihan', '<b>Program Latihan</b> → <b>Buat Program</b> (judul, fase periodisasi, tanggal) → <b>Tambah Unit Latihan</b>: tanggal, sesi, judul, fokus, materi (nama + dosis), durasi, target RPE, pelatih yang melatih. Pakai <b>Ulangi di hari lain</b> untuk menyalin ke beberapa hari.'],
    ['Pantau hasil latihan', 'Ketuk unit di <b>Kalender unit</b> untuk melihat hasil tiap atlet, foto bersama pelatih, dan siapa yang belum mengisi. Tab <b>Hasil terbaru</b> → <b>Umpan</b> untuk memberi umpan balik.'],
    ['Analisis latihan', '<b>Analisis Latihan Cabor</b>: kepatuhan pengisian, kehadiran, beban mingguan, RPE, kondisi badan, ACWR per atlet, dan tanda perlu perhatian. <b>Unduh CSV</b> untuk laporan.'],
    ['Prestasi', '<b>Prestasi</b> → <b>Tambah Prestasi</b>: pilih <b>Saya (pelatih)</b> atau atlet cabor Anda.'],
    ['Jadwal ulang layanan', 'Kartu pengajuan yang sudah dijadwalkan punya tombol <b>Ajukan jadwal ulang</b>; tim medis menerima atau menolak.']]);
  tambah('SC', [
    ['Program latihan S&C', '<b>Program Latihan S&C</b>: buat program per cabor, lalu unit latihan per tanggal lengkap dengan materi & dosis. Atlet mengisi hasil + foto bersama pelatih setelah latihan.'],
    ['Analisis & cedera', '<b>Analisis Latihan</b> untuk beban dan ACWR; <b>Cedera Atlet</b> untuk melihat fase pemulihan sebelum menyusun beban.']]);
  tambah('MONITORING', [
    ['Status akun atlet & staf', '<b>Status Akun Atlet & Staf</b> → <b>Nonaktifkan</b>/<b>Aktifkan</b>: pilih alasan (promosi, degradasi, pergantian, non-aktif sementara), tanggal efektif, keterangan. Riwayat perubahan tersimpan.'],
    ['Riwayat & rekam medis', '<b>Riwayat & Rekam Medis</b> → pilih atlet: linimasa pemeriksaan dokter, terapi, layanan, pengajuan, tes kesehatan, dan cedera. Catatan psikologi tidak ditampilkan; setiap akses dicatat.'],
    ['Rekap cedera', '<b>Rekap Cedera</b>: jumlah cedera aktif per fase, per cabor, bagian tubuh, jenis, dan treatment yang sudah diberikan.'],
    ['Prestasi', '<b>Riwayat Prestasi</b>: lihat prestasi atlet & pelatih, lalu <b>Verifikasi</b> atau <b>Tolak</b> yang menunggu.'],
    ['Hasil & analisis latihan', '<b>Program & Hasil Latihan</b> menampilkan unit dan hasil semua cabor; <b>Analisis Hasil Latihan</b> merangkum kepatuhan, beban, RPE, ACWR, dan atlet yang perlu perhatian.'],
    ['Jam kerja & latihan', '<b>Jam Kerja & Latihan</b>: aktifkan pemeriksaan jam, pilih <b>Tandai</b> atau <b>Tolak</b> bila absen di luar jam, atur jam latihan default dan per cabor, serta jam kerja staf.']]);
  tambah('KOORDINATOR', [['Prestasi, cedera, latihan', 'Menu <b>Riwayat Prestasi</b>, <b>Rekap Cedera</b>, dan <b>Analisis Hasil Latihan</b> tersedia untuk pemantauan.']]);
  ['DOKTER', 'FISIOTERAPIS'].forEach(k => tambah(k, [['Cedera & rehabilitasi', '<b>Cedera & Rehabilitasi</b> → <b>Catat Cedera</b>. Tambahkan <b>Penanganan / fase</b> setiap treatment dan saat fase pemulihan berubah (akut → sub-akut → rehabilitasi → kembali latihan → kembali bertanding → sembuh).'],
    ['Jadwal ulang dari atlet/pelatih', 'Di <b>Pengajuan dari Pelatih</b>, usulan jadwal ulang tampil di kartu: <b>Terima jadwal baru</b> (bisa disesuaikan) atau <b>Tolak</b> dengan alasan.']]));
  tambah('MASSEUR', [['Penanganan cedera', '<b>Cedera & Penanganan</b> → <b>Penanganan</b>: catat massage/recovery yang diberikan. Perubahan fase dilakukan dokter atau fisioterapis.']]);
  tambah('SUPERADMIN', [['Fitur v2.7', 'Status akun oleh monitoring, prestasi, program/unit/hasil latihan + analisis, jam kerja & latihan, rekam medis monitoring, rekap cedera, jadwal ulang layanan, dan logbook semua atlet cabor.']]);
  tambah('ABSEN', [['Jam kerja & latihan', 'Bila Tim Monitoring mengaktifkan jam, halaman absen menampilkan peringatan saat Anda di luar jam latihan/kerja. Absen bisa ditandai untuk ditinjau atau ditolak sesuai pengaturan.']]);
  tambah('PENDUKUNG', [['Logbook semua atlet cabor', 'Di <b>Logbook</b>, kosongkan pilihan atlet lalu pilih cabor: centang atlet yang dikunjungi atau tekan <b>Semua atlet cabor</b>.']]);
  tambah('MONITORING', [['Logbook semua atlet cabor', 'Di <b>Logbook</b>, kosongkan pilihan atlet lalu pilih cabor: centang atlet yang dikunjungi atau tekan <b>Semua atlet cabor</b>.']]);
})();
const _refresh27 = refreshData;
window.refreshData = function (manual) { App.k27.cache.lat = null; App.k27.cache.akun = null; return _refresh27(manual); };
(function sibuk27() {
  let t = 0;
  if (window.SimpasApi) window.SimpasApi.onSibuk = function (ke) {
    if (Date.now() - t < 8000) return; t = Date.now();
    try { showToast('Server sedang ramai', 'Permintaan Anda diantrekan dan dikirim ulang otomatis (percobaan ' + ke + ').', 'info'); } catch (e) {}
  };
})();

// ════════════════════════════════════════════════════════════════════════════
// v2.7.1 — Mesin kecepatan (gas-scale-turbo2)
//  · Login → beranda dalam 1 panggilan (login + data awal + dashboard di satu eksekusi server)
//  · Simpan → layar terbarui dalam 1 panggilan (data awal segar ikut dalam respons simpan)
//  · Menu yang butuh server diambil lebih dulu: saat perangkat senggang dan saat jari/kursor menyentuh menu
//  · Panggilan latar hemat (logo ≤ 1×/6 jam, dashboard 3 menit saat pengguna diam, data publik hanya bila perlu)
// Data yang diambil lebih dulu hanya disimpan di memori tab, dipakai sekali (≤ 60 dtk), dan hangus saat ada penyimpanan.
// Rekam medis, berkas, foto, dan bukti TIDAK pernah diambil lebih dulu (pembukaannya dicatat di log audit).
// ════════════════════════════════════════════════════════════════════════════
const T27 = { sec: '', secAt: 0, dibuka: {}, butuh: {}, niatAt: {}, tulis: null, belajar: {}, rek: {}, peran: '' };
const T27_SEED = {
  kelolaAkun: [['getAkunKelola', ['@T']]],
  jamKerja: [['getJamAturan', ['@T']]],
  analisisLatihan: [['getDataLatihan', ['@T', '@D-27', '@D0', '']]],
  monitor: [['getPresensiPantau', ['@T', '@D0']]],
  logbook: [['getRiwayatSaya', ['@T', '@B0']]],
  riwayat: [['getRiwayatSaya', ['@T', '@B0']]]
};
const T27_DASH = {};
['SUPERADMIN', 'PIMPINAN', 'PENGAWAS', 'KOORDINATOR', 'MONITORING', 'DINAS'].forEach(p => { T27_DASH[p] = [['getDashboardV2', ['@T']]]; });
const T27_RAHASIA = /^(getImporMedis\w*|getRiwayatMedisAtlet|getBerkas\w*|getFotoBukti|getBiodata\w*|getAksesAkun|getSystemInfo|prestasiBukti|fotoLatihan|psiGambar|getBootstrap|getPublicData|logoAktif|statusRahasia|supaStatus)$/;
const T27_BELAJAR_AWAL = ["ajukanLayanan", "approveAccount", "batalPengajuanLayanan", "batalUsulJadwal", "bersihkanDataDemo", "hapusCedera", "hapusPrestasi", "hapusProgramLatihan", "hapusProgres", "hapusUnitLatihan", "kirimHasilLatihan", "psiAksiSesi", "psiTesDuplikat", "psiTesHapus", "psiTesStatus", "putuskanJadwalUlang", "selesaiPengajuanLayanan", "simpanCedera", "simpanJamAturan", "simpanPrestasi", "simpanProgramLatihan", "simpanProgres", "simpanUnitLatihan", "supaAturMode", "tambahPenangananCedera", "tinjauPengajuanLayanan", "ubahStatusAtlet", "updateAccount", "usulJadwalUlang", "verifikasiPrestasi"];
const T27_JANGAN = /^(cdPindai\w*|psiImpor\w*|resetFotoAcuan|ingatkanFotoAcuan|unduhData|imporMedis\w*|tautImporMedis|login|logout|logoutSemua|logClientEvent|kirimAntreanNotif|psiSimpanJawaban|psiLapor|uploadBerkas|daftarWajah|submitPresensi|submitLayanan|submitLogbook|backupNow|eksporRekapLengkap|eksporKeuangan|unduhRekapPresensiPdf|imporBiodata|imporTracer|migrasi\w+|supa\w+)$/;

function t27Simpan(k, v) { try { localStorage.setItem('simpas_t27_' + k, JSON.stringify(v)); } catch (e) {} }
function t27Baca(k, d) { try { const v = JSON.parse(localStorage.getItem('simpas_t27_' + k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
T27.belajar = t27Baca('belajar', {});
T27_BELAJAR_AWAL.forEach(f => { if (!(f in T27.belajar)) T27.belajar[f] = 1; });

// ── normalisasi argumen: token → @T, tanggal → @D<selisih hari>, bulan → @B<selisih bulan>
function t27SelHari(t) { return Math.round((new Date(t + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 86400000); }
function t27SelBln(b) { const a = todayISO(); return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)); }
function t27Norm(args) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (i === 0 && a === App.token) out.push('@T');
    else if (a === '' || a === null || a === undefined || typeof a === 'number' || typeof a === 'boolean') out.push(a === undefined ? null : a);
    else if (typeof a === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a)) out.push('@D' + t27SelHari(a));
    else if (typeof a === 'string' && /^\d{4}-\d{2}$/.test(a)) out.push('@B' + t27SelBln(a));
    else if (typeof a === 'string' && (App.data.cabor || []).indexOf(a) > -1) out.push(a);
    else return null;                                   // ID orang / teks bebas: tidak direkam
  }
  return out;
}
function t27Denorm(args, tokenTetap) {
  return (args || []).map(a => {
    if (a === '@T') return tokenTetap ? '@T' : App.token;
    if (typeof a === 'string' && /^@D-?\d+$/.test(a)) return k27Tgl(todayISO(), Number(a.slice(2)));
    if (typeof a === 'string' && /^@B-?\d+$/.test(a)) { const d = new Date(todayISO() + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() + Number(a.slice(2))); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
    return a;
  });
}
function t27Panggilan(sec, tokenTetap) {
  const L = (T27.rek[sec] && T27.rek[sec].length ? T27.rek[sec] : sec === 'dashboard' ? T27_DASH[role()] : T27_SEED[sec]) || [];
  return L.map(c => [c[0], t27Denorm(c[1], tokenTetap)]);
}

// ── rekam: panggilan baca yang dibuat halaman ≤ 3 dtk setelah dibuka (per peran, di perangkat ini)
window.SimpasApi && (SimpasApi.rekam = function (fn, args) {
  if (!App.user || !T27.sec || Date.now() - T27.secAt > 3000 || T27_RAHASIA.test(fn)) return;
  T27.butuh[T27.sec] = (T27.butuh[T27.sec] || 0) + 1;
  const n = t27Norm(args || []); if (!n) return;
  const L = T27.rek[T27.sec] || (T27.rek[T27.sec] = []);
  if (L.some(c => c[0] === fn && JSON.stringify(c[1]) === JSON.stringify(n))) return;
  L.push([fn, n]); if (L.length > 4) L.shift();
  t27Simpan('rek_' + T27.peran, T27.rek);
});
const _nav27 = navigateTo;
window.navigateTo = function (sec, opts) {
  T27.sec = sec; T27.secAt = Date.now();
  if (!T27.dibuka[sec]) T27.butuh[sec] = 0;
  T27.dibuka[sec] = Date.now();
  return _nav27(sec, opts);
};

// ── ambil lebih dulu
function t27Prefetch(secs) {
  if (!App.token || !window.SimpasApi || !SimpasApi.prefetch) return;
  const daftar = [];
  secs.forEach(s => { if (canSee(s)) t27Panggilan(s).forEach(c => { if (daftar.length < 8) daftar.push(c); }); });
  if (daftar.length) SimpasApi.prefetch(daftar);
}
function t27PrefetchSenggang() {
  if (!App.user) return;
  const urut = menuFor(role()).map(m => m[0]).filter(s => s && s !== '-' && s !== App.section && !T27.dibuka[s] && (T27.rek[s] || T27_SEED[s] || (s === 'dashboard' && T27_DASH[role()])));
  t27Prefetch(urut.slice(0, 6));
}
function t27Niat(e) {
  const a = e.target && e.target.closest && e.target.closest('[data-section]');
  if (!a || !App.user) return;
  const s = a.dataset.section;
  if (!s || s === App.section || Date.now() - (T27.niatAt[s] || 0) < 20000) return;
  if (T27.dibuka[s] && !T27.butuh[s]) return;            // kunjungan terakhir tidak butuh server (data sudah di memori)
  T27.niatAt[s] = Date.now();
  t27Prefetch([s]);
}
['pointerover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, t27Niat, { passive: true, capture: true }));

// ── login 1 panggilan & simpan 1 panggilan
window.SimpasApi && (SimpasApi.sesudahUntuk = function (fn) {
  if (fn === 'login') {
    const peran = t27Baca('peranTerakhir', '');
    const rek = peran ? t27Baca('rek_' + peran, {}) : {};
    const dash = ((rek.dashboard && rek.dashboard.length ? rek.dashboard : peran ? T27_DASH[peran] : [['getDashboardV2', ['@T']]]) || []).map(c => [c[0], t27Denorm(c[1], true)]);
    return [['getBootstrap', ['@T']]].concat(dash).slice(0, 4);
  }
  if (!App.token || T27_JANGAN.test(fn) || !T27.belajar[fn]) return null;
  return [['getBootstrap', ['@T']]];
});
window.SimpasApi && (SimpasApi.setelahTulis = function (fn, j) { if (j && j.success) T27.tulis = { fn: fn, at: Date.now() }; });
const _refresh27b = refreshData;
window.refreshData = function (manual) {
  if (!manual && T27.tulis && Date.now() - T27.tulis.at < 3000 && !T27_JANGAN.test(T27.tulis.fn) && !T27.belajar[T27.tulis.fn]) {
    T27.belajar[T27.tulis.fn] = 1; t27Simpan('belajar', T27.belajar);   // berikutnya data awal ikut dalam respons simpan
  }
  return _refresh27b(manual);
};

// ── saat data awal diterapkan: muat rekaman peran ini, ambil lebih dulu saat senggang
const _applyBoot27 = applyBootstrap;
let t27SudahSenggang = false;
window.applyBootstrap = function (d) {
  _applyBoot27(d);
  if (App.user && T27.peran !== role()) { T27.peran = role(); T27.rek = t27Baca('rek_' + T27.peran, {}); t27Simpan('peranTerakhir', T27.peran); }
  if (!t27SudahSenggang && App.user && !App._dariSnapshot) {
    t27SudahSenggang = true;
    const jalan = () => t27PrefetchSenggang();
    if (window.requestIdleCallback) requestIdleCallback(jalan, { timeout: 3000 }); else setTimeout(jalan, 2500);
  }
};
// F5 dari salinan sesi: data awal & ambil-lebih-dulu dikirim pada tik yang sama → 1 panggilan gabungan
const _latar27 = segarkanLatar;
window.segarkanLatar = function () {
  _latar27();
  if (App.user && !t27SudahSenggang) { t27SudahSenggang = true; if (!T27.peran) { T27.peran = role(); T27.rek = t27Baca('rek_' + T27.peran, {}); } t27PrefetchSenggang(); }
};
const _tokenClear27 = tokenClear;
window.tokenClear = function () { t27SudahSenggang = false; T27.dibuka = {}; T27.butuh = {}; T27.peran = ''; return _tokenClear27(); };

// ── data publik hanya bila halaman publik/masuk ditampilkan
const _showPublic27 = showPublic, _showAuth27 = showAuth;
window.showPublic = function () { const r = _showPublic27.apply(this, arguments); if (!App.pub && typeof muatPublik_ === 'function') muatPublik_(); return r; };
window.showAuth = function () { const r = _showAuth27.apply(this, arguments); if (!App.pub && typeof muatPublik_ === 'function') muatPublik_(); return r; };

// ════════════════════════════════════════════════════════════════════════════
// v2.8.0 — Rekap presensi PER NAMA: unduh PDF/Excel untuk satu orang, semua orang (satu halaman/lembar per nama),
//          dan "Rekap saya" di Riwayat Saya.
// ════════════════════════════════════════════════════════════════════════════
const RPO_KOLOM = ['No', 'Tanggal', 'Hari', 'Pagi masuk', 'Pagi pulang', 'Pagi status', 'Sore masuk', 'Sore pulang', 'Sore status', 'Terlambat', 'Keterangan', 'Catatan izin/sakit'];
function rpUnduhBtn(o) {
  const n = esc(o.Nama);
  return '<button class="btn btn-sm btn-outline-x" title="Unduh PDF rekap ' + n + '" aria-label="Unduh PDF rekap ' + n + '" onclick="rpOrangPdf(\'' + o.IDAkun + '\',this)"><i class="bi bi-file-earmark-pdf"></i> PDF</button> ' +
    '<button class="btn btn-sm btn-outline-x" title="Unduh Excel rekap ' + n + '" aria-label="Unduh Excel rekap ' + n + '" onclick="rpOrangExcel(\'' + o.IDAkun + '\',this)"><i class="bi bi-file-earmark-excel"></i> Excel</button>';
}
function rpOrangOpsi(idAkun) { const o = rpOpsi(false); delete o.detail; if (idAkun) o.idAkun = idAkun; return o; }
function rpOrangPdf(idAkun, btn, opsi) {
  btnBusy(btn, true, idAkun ? '' : 'Membuat PDF…');
  apiT('unduhRekapPresensiOrangPdf', opsi || rpOrangOpsi(idAkun)).then(r => { btnBusy(btn, false); showPreview({ title: r.data.nama, name: r.data.nama, mime: 'application/pdf', base64: r.data.data }); })
    .catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
function rpoBaris(p) {
  return p.hari.map((h, i) => [i + 1, h.Tanggal, h.Hari, h.Pagi ? h.Pagi.Masuk : '', h.Pagi ? h.Pagi.Pulang : '', h.Pagi ? h.Pagi.Status : '',
    h.Sore ? h.Sore.Masuk : '', h.Sore ? h.Sore.Pulang : '', h.Sore ? h.Sore.Status : '', (h.Pagi && h.Pagi.Terlambat) || (h.Sore && h.Sore.Terlambat) ? 'Ya' : '', h.Ket, h.Catatan || '']);
}
function rpoAoa(p, d) {
  const r = p.ringkas;
  return [['REKAP PRESENSI PERORANGAN — PPLM DKI Jakarta'], ['Nama', p.Nama], ['Peran', p.PeranLabel], ['Cabor', p.Cabor || '—'], ['Periode', d.dari + ' s.d. ' + d.sampai],
    ['Hari latihan efektif (Senin–Sabtu)', d.hariEfektif], ['Hari hadir', r.HariHadir], ['Sesi presensi', r.Sesi], ['Terlambat', r.Terlambat], ['Izin (hari)', r.HariIzin],
    ['Sakit (hari)', r.HariSakit], ['Tanpa keterangan (hari)', r.TanpaKeterangan], ['Perlu tinjau', r.PerluTinjau], ['Kehadiran (%)', r.Persen], [], RPO_KOLOM].concat(rpoBaris(p));
}
function rpoCsv(nama, d) {
  const rows = []; d.orang.forEach(p => rpoBaris(p).forEach(r => rows.push([p.Nama, p.PeranLabel, p.Cabor].concat(r))));
  downloadCSV(nama.replace(/\.xlsx$/, '.csv'), ['Nama', 'Peran', 'Cabor'].concat(RPO_KOLOM), rows);
}
async function rpoTulisXlsx(nama, lembar, d) {
  if (!subOk('sub.xlsx')) return rpoCsv(nama, d);
  try { await loadScript(CDN.xlsx); } catch (e) { return rpoCsv(nama, d); }      // pustaka Excel tak termuat → CSV (tetap per nama)
  const wb = XLSX.utils.book_new(), dipakai = {};
  lembar.forEach(l => {
    const dasar = String(l.name).replace(/[\[\]:*?\/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || 'Lembar';
    let k = dasar, i = 2;
    while (dipakai[k.toLowerCase()]) k = dasar.slice(0, 24) + ' (' + (i++) + ')';
    dipakai[k.toLowerCase()] = 1;
    const ws = XLSX.utils.aoa_to_sheet(l.aoa);
    ws['!cols'] = (l.lebar || [6, 12, 9, 10, 10, 12, 10, 10, 12, 10, 18, 30]).map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, k);
  });
  XLSX.writeFile(wb, nama);
  showToast('Ekspor selesai', nama, 'success');
}
function rpoNamaBerkas(d, satu) {
  return 'Rekap_Presensi_' + (satu ? satu.Nama.replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') : 'Per_Nama' + (d.cabor ? '_' + d.cabor.replace(/\W+/g, '_') : '')) + '_' + d.dari + '_sd_' + d.sampai + '.xlsx';
}
async function rpOrangExcel(idAkun, btn, opsi) {
  btnBusy(btn, true, idAkun ? '' : 'Menyiapkan Excel…');
  try {
    const d = (await apiT('getRekapPresensiOrang', opsi || rpOrangOpsi(idAkun))).data;
    if (!d.orang.length) throw new Error('Tidak ada orang pada filter ini.');
    const lembar = [];
    if (d.orang.length > 1) lembar.push({ name: 'Ringkasan', lebar: [5, 28, 18, 16, 9, 7, 10, 7, 7, 12, 12],
      aoa: [['No', 'Nama', 'Peran', 'Cabor', 'Hadir (hari)', 'Sesi', 'Terlambat', 'Izin', 'Sakit', 'Tanpa ket.', 'Kehadiran (%)']].concat(d.orang.map((p, i) =>
        [i + 1, p.Nama, p.PeranLabel, p.Cabor, p.ringkas.HariHadir, p.ringkas.Sesi, p.ringkas.Terlambat, p.ringkas.HariIzin, p.ringkas.HariSakit, p.ringkas.TanpaKeterangan, p.ringkas.Persen])) });
    d.orang.forEach(p => lembar.push({ name: p.Nama, aoa: rpoAoa(p, d) }));
    await rpoTulisXlsx(rpoNamaBerkas(d, d.orang.length === 1 ? d.orang[0] : null), lembar, d);
  } catch (e) { showToast('Gagal', e.message, 'danger'); }
  btnBusy(btn, false);
}
// Rekap saya (Riwayat Saya) — bulan yang dipilih
function rpSayaOpsi() {
  const ym = App.ui.ymSel || ymNow(), akhir = akhirBulan(ym);
  return { idAkun: App.user.ID, dari: ym + '-01', sampai: akhir > todayISO() ? todayISO() : akhir };
}
function rpSayaUnduh(jenis, btn) { if (jenis === 'pdf') rpOrangPdf(null, btn, rpSayaOpsi()); else rpOrangExcel(null, btn, rpSayaOpsi()); }

(function panduan28() {
  const L = [['Rekap presensi per nama', 'Menu <b>Rekap Presensi</b> → pilih periode/cabor/peran → <b>Tampilkan</b>. Di tabel <b>Rekap per orang</b>, tekan ikon <b>PDF</b> atau <b>Excel</b> di baris nama untuk mengunduh rekap orang itu (ringkasan + kehadiran setiap hari). Tombol <b>PDF per nama</b> / <b>Excel per nama</b> mengunduh semua orang pada filter sekaligus: satu halaman (PDF) atau satu lembar (Excel) per nama.']];
  ['MONITORING', 'SUPERADMIN', 'KOORDINATOR', 'PELATIH'].forEach(k => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(L); });
  if (PANDUAN23.ABSEN) PANDUAN23.ABSEN.s = PANDUAN23.ABSEN.s.concat([['Unduh rekap absen saya', 'Menu <b>Riwayat Saya</b> → pilih bulan → <b>PDF</b> atau <b>Excel</b> untuk mengunduh rekap kehadiran Anda bulan itu.']]);
})();
// ════════════════════════════════════════════════════════════════════════════
// v2.9.0 — Impor Riwayat Medis Lama (Dokter & Super Admin)
//   Berkas .xlsx aplikasi lama dibaca di browser → Pindai (tanpa menyimpan) → Jalankan.
//   Riwayat masuk ke atlet SI PPLM dengan nama & cabor yang sama; bila akun atletnya belum ada, riwayat menunggu
//   dan masuk otomatis saat akun disetujui. Ejaan berbeda → tautkan manual di tab Status & Tautan.
// ════════════════════════════════════════════════════════════════════════════
const IM29 = { tab: '', batas: 40, data: null, gagal: '', paket: null, berkas: null, lembar: null, catPsi: 0, pindai: null, peta: { dokter: {}, fisio: {} }, opsi: { tutupLama: 0 }, q: '', f: 'SEMUA', hasil: null, pratinjauSemua: false };
const IM29_STATUS = { TERHUBUNG: ['p-ok', 'bi-link-45deg', 'Sudah masuk SI PPLM'], MENUNGGU: ['p-warn', 'bi-hourglass-split', 'Menunggu akun atlet'],
  CAMPUR: ['p-warn', 'bi-hourglass-split', 'Sebagian menunggu'], DIABAIKAN: ['p-mute', 'bi-eye-slash', 'Diabaikan'] };
const IM29_PRA = { LANGSUNG: ['p-ok', 'bi-lightning-charge', 'Langsung masuk'], SUDAH: ['p-info', 'bi-link-45deg', 'Sudah tertaut'], MIRIP: ['p-orange', 'bi-question-circle', 'Nama mirip — tautkan manual'],
  GANDA: ['p-orange', 'bi-people', 'Ada 2+ atlet sama'], MENUNGGU: ['p-warn', 'bi-hourglass-split', 'Menunggu akun atlet'], DIABAIKAN: ['p-mute', 'bi-eye-slash', 'Diabaikan'] };
const IM29_INSTR = { TERKIRIM: 'Menunggu diterima fisio', DITERIMA: 'Diterima fisio', DIKERJAKAN: 'Sedang fisioterapi', DILAPORKAN: 'Menunggu evaluasi dokter', REVISI: 'Direvisi dokter',
  SELESAI: 'Selesai', BATAL: 'Ditutup', TANPA_RUJUKAN: 'Tanpa rujukan fisio' };
const IM29_KOLOM = {
  rm: { idrm: 'id', tanggal: 'tgl', tgl: 'tgl', idatlet: 'idAtlet', namaatlet: 'nama', namapasien: 'nama', namadokter: 'dokter', dokter: 'dokter', diagnosa: 'diagnosa', diagnosis: 'diagnosa',
    instruksifisio: 'instruksi', instruksi: 'instruksi' },
  fisio: { idfisio: 'id', idrm: 'idRm', tanggal: 'tgl', tgl: 'tgl', namafisioterapis: 'fisio', fisioterapis: 'fisio', tindakan: 'tindakan', vasawal: 'vasAwal', vasakhir: 'vasAkhir',
    catatanperkembangan: 'catatan', catatan: 'catatan', statuslanjut: 'status' },
  fu: { idfollowup: 'id', idfu: 'id', idrm: 'idRm', tanggal: 'tgl', tgl: 'tgl', statusakhir: 'status', catatandokter: 'catatan' },   // Catatan_Psikolog sengaja tidak dibaca
  atlet: { idatlet: 'id', namaatlet: 'nama', nama: 'nama', cabor: 'cabor', cabangolahraga: 'cabor', jeniskelamin: 'jk', jk: 'jk' }
};
const IM29_LEMBAR = { rm: ['rekammedis', 'rekammedik'], fisio: ['laporanfisio', 'laporanfisioterapi', 'fisio'], fu: ['followupmedis', 'followup'], atlet: ['dataatlet', 'atlet'] };
const IM29_NAMA_LEMBAR = { rm: 'Rekam_Medis', fisio: 'Laporan_Fisio', fu: 'FollowUp_Medis', atlet: 'Data_Atlet' };

(function pasangMenu29() {
  const IMM = M('imporMedis', 'bi-box-arrow-in-down', 'Impor Riwayat Medis Lama');
  sisipMenu('DOKTER', 'soapTw', [IMM]);
  sisipMenu('SUPERADMIN', 'impor', [IMM]);
  SEC_MOD.imporMedis = 'mod.medis';
  RENDERERS.imporMedis = renderImporMedis;
  if (typeof FA_DESK !== 'undefined') FA_DESK.imporMedis = 'Impor rekam medis dokter & sesi fisioterapi dari aplikasi lama, lalu tautkan ke akun atlet';
})();

// ─────────────────────────────────────────────── baca berkas di browser
function im29Kunci(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function im29Tgl(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number' && window.XLSX && XLSX.SSF) { const d = XLSX.SSF.parse_date_code(v); return d ? d.y + '-' + pad(d.m) + '-' + pad(d.d) : ''; }
  if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
  return m ? m[3] + '-' + pad(Number(m[2])) + '-' + pad(Number(m[1])) : s;
}
async function im29BacaBerkas(file) {
  if (!/\.(xlsx|xlsm|xls)$/i.test(file.name)) throw new Error('Pilih berkas Excel (.xlsx) hasil unduhan aplikasi lama.');
  if (file.size > 15 * 1048576) throw new Error('Berkas lebih dari 15 MB. Hapus lembar yang tidak diperlukan lalu coba lagi.');
  await loadScript(CDN.xlsx);
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const paket = { rm: [], fisio: [], fu: [], atlet: [] }, lembar = {};
  let catPsi = 0;
  Object.keys(IM29_LEMBAR).forEach(j => {
    const nama = wb.SheetNames.find(n => IM29_LEMBAR[j].indexOf(im29Kunci(n)) > -1);
    if (!nama) return;
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[nama], { defval: '', raw: true }), peta = IM29_KOLOM[j];
    paket[j] = rows.map(r => {
      const o = {};
      Object.keys(r).forEach(h => {
        const k = peta[im29Kunci(h)];
        if (j === 'fu' && im29Kunci(h) === 'catatanpsikolog' && String(r[h]).trim()) catPsi++;
        if (k && o[k] === undefined) o[k] = typeof r[h] === 'string' ? r[h].trim() : r[h];
      });
      if (o.tgl !== undefined) o.tgl = im29Tgl(o.tgl);
      ['id', 'idRm', 'idAtlet'].forEach(k => { if (o[k] !== undefined) o[k] = String(o[k]).trim(); });
      return o;
    }).filter(o => Object.keys(o).some(k => o[k] !== '' && o[k] !== undefined));
    lembar[j] = { nama: nama, n: paket[j].length };
  });
  if (!lembar.rm) throw new Error('Lembar "Rekam_Medis" tidak ditemukan. Berkas harus berisi lembar Rekam_Medis (opsional: Laporan_Fisio, FollowUp_Medis, Data_Atlet).');
  return { paket: paket, lembar: lembar, catPsi: catPsi };
}
async function im29PilihBerkas(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const box = $('#im29Baca');
  if (box) box.innerHTML = '<div class="small text-muted"><span class="spinner-inline"></span> Membaca ' + esc(f.name) + '…</div>';
  try {
    const r = await im29BacaBerkas(f);
    Object.assign(IM29, { paket: r.paket, lembar: r.lembar, catPsi: r.catPsi, berkas: { nama: f.name, ukuran: f.size }, pindai: null, hasil: null });
  } catch (e) {
    Object.assign(IM29, { paket: null, lembar: null, berkas: null, pindai: null });
    showToast('Berkas tidak bisa dibaca', e.message, 'danger');
  }
  input.value = '';
  renderSection('imporMedis');
}

// ─────────────────────────────────────────────── halaman
function renderImporMedis(el) {
  const head = pageHead('Layanan Klinis', 'Impor Riwayat Medis Lama',
    'Pindahkan rekam medis dokter dan sesi fisioterapi dari aplikasi lama. Riwayat masuk ke profil atlet dengan nama & cabor yang sama, lalu dokter dan fisioterapis tinggal melanjutkan.',
    '<button class="btn btn-outline-x" onclick="IM29.data=null;renderSection(\'imporMedis\')" aria-label="Muat ulang"><i class="bi bi-arrow-clockwise"></i> Muat ulang</button>');
  if (!IM29.data && !IM29.gagal) {
    el.innerHTML = head + skeleton(3);
    apiT('getImporMedis').then(r => {
      IM29.data = r.data; IM29.gagal = '';
      if (r.data.peta && !Object.keys(IM29.peta.dokter).length && !Object.keys(IM29.peta.fisio).length) IM29.peta = { dokter: r.data.peta.dokter || {}, fisio: r.data.peta.fisio || {} };
      if (!IM29.tab) IM29.tab = r.data.ringkas.kasus ? 'status' : 'unggah';
      if (App.section === 'imporMedis') renderSection('imporMedis');
    }).catch(e => { IM29.gagal = e.message; if (App.section === 'imporMedis') renderSection('imporMedis'); });
    return;
  }
  if (IM29.gagal) {
    el.innerHTML = head + emptyState('bi-database-exclamation', 'Belum bisa memuat data impor', IM29.gagal,
      '<button class="btn btn-navy" onclick="IM29.gagal=\'\';renderSection(\'imporMedis\')"><i class="bi bi-arrow-clockwise"></i> Coba lagi</button>');
    return;
  }
  const D = IM29.data, R = D.ringkas;
  if (!IM29.tab) IM29.tab = R.kasus ? 'status' : 'unggah';
  el.innerHTML = head + '<div class="card-x">' + k27Tabs('imporMedis', [['status', 'Status & Tautan', R.menunggu || ''], ['unggah', 'Unggah Data Lama', '']], IM29.tab)
    .replace(/App\.k27\.tab\.imporMedis=/g, 'IM29.tab=') + '<div class="card-pad">' + (IM29.tab === 'unggah' ? im29Unggah() : im29Status()) + '</div></div>';
}

// ── tab Status & Tautan
function im29Status() {
  const D = IM29.data, R = D.ringkas;
  if (!R.kasus) return emptyState('bi-box-arrow-in-down', 'Belum ada data impor', 'Unggah berkas Excel dari aplikasi lama di tab Unggah Data Lama.',
    '<button class="btn btn-red" onclick="IM29.tab=\'unggah\';renderSection(\'imporMedis\')"><i class="bi bi-upload"></i> Unggah data lama</button>');
  const P = D.pasien.map((p, i) => Object.assign(p, { _i: i }));
  const n = s => P.filter(p => s === 'SEMUA' || p.status === s || (s === 'MENUNGGU' && p.status === 'CAMPUR')).length;
  const q = imNormFE(IM29.q);
  const daftar = P.filter(p => IM29.f === 'SEMUA' || p.status === IM29.f || (IM29.f === 'MENUNGGU' && p.status === 'CAMPUR'))
    .filter(p => !q || imNormFE([p.nama].concat(p.alt || [], [p.cabor, p.namaAtlet]).join(' ')).indexOf(q) > -1)
    .sort((a, b) => (a.status === 'TERHUBUNG' ? 1 : 0) - (b.status === 'TERHUBUNG' ? 1 : 0) || (b.saran || []).length - (a.saran || []).length || String(b.tglAkhir).localeCompare(String(a.tglAkhir)));
  const T = D.terakhir;
  return '<div class="row g-3 mb-3">' + k27Kpi('Pasien lama', k27Angka(R.pasien), '#0B2545', 'bi-people', k27Angka(R.kasus) + ' rekam medis') +
    k27Kpi('Sudah masuk SI PPLM', k27Angka(R.terhubung), '#15803D', 'bi-link-45deg', 'pasien tertaut ke akun atlet') +
    k27Kpi('Menunggu akun atlet', k27Angka(R.menunggu), '#B45309', 'bi-hourglass-split', k27Angka(R.kasusTunggu) + ' rekam medis') +
    k27Kpi('Rujukan fisio berjalan', k27Angka(R.aktif), '#0E9F9A', 'bi-activity', 'dari pasien yang sudah tertaut') + '</div>' +
    (IM29.hasil ? '<div class="notice notice-info im29-ok mb-3"><i class="bi bi-check2-circle"></i><div><b>Impor selesai.</b> ' + IM29.hasil.baru + ' rekam medis baru, ' + IM29.hasil.berubah + ' diperbarui, ' +
      IM29.hasil.sama + ' sama. ' + IM29.hasil.tautBaru + ' atlet langsung tertaut (' + IM29.hasil.kasusTaut + ' rekam medis). ' + IM29.hasil.tunggu + ' rekam medis menunggu akun atlet.</div></div>' : '') +
    '<div class="notice notice-info mb-3"><i class="bi bi-magic"></i><div>Riwayat yang <b>menunggu</b> masuk sendiri ke profil atlet saat akun atlet dengan <b>nama & cabor yang sama</b> disetujui (atau data atletnya ditambahkan). ' +
    'Ejaan berbeda atau disingkat? Pilih <b>Hubungkan</b> pada saran, atau <b>Pilih atlet…</b>. Setelah masuk, fisioterapis melanjutkan sesi di menu <b>Instruksi Dokter</b> dan dokter mengevaluasi di <b>Instruksi & Evaluasi</b>.</div></div>' +
    '<div class="d-flex flex-wrap gap-2 align-items-center mb-3"><div class="chips-f" role="group" aria-label="Saring status">' +
    [['SEMUA', 'Semua'], ['MENUNGGU', 'Menunggu'], ['TERHUBUNG', 'Sudah masuk'], ['DIABAIKAN', 'Diabaikan']].map(c => '<button class="' + (IM29.f === c[0] ? 'active' : '') +
      '" onclick="IM29.f=\'' + c[0] + '\';IM29.batas=40;renderSection(\'imporMedis\')">' + c[1] + '<span class="n">' + n(c[0]) + '</span></button>').join('') + '</div>' +
    '<input class="form-control ms-md-auto" style="max-width:280px" id="im29Q" placeholder="Cari nama atlet / cabor…" value="' + esc(IM29.q) + '" oninput="IM29.q=this.value;IM29.batas=40;im29SaringUlang()" aria-label="Cari pasien"></div>' +
    '<div id="im29Daftar" class="d-flex flex-column gap-2">' + (daftar.length ? daftar.slice(0, IM29.batas).map(im29KartuPasien).join('') : emptyState('bi-search', 'Tidak ada pasien', 'Ubah saringan atau kata pencarian.')) + '</div>' +
    (daftar.length > IM29.batas ? '<div class="text-center mt-2"><button class="btn btn-outline-x" onclick="IM29.batas+=60;renderSection(\'imporMedis\')">Tampilkan ' + Math.min(60, daftar.length - IM29.batas) + ' pasien lagi <span class="small text-muted">(' + IM29.batas + ' dari ' + daftar.length + ')</span></button></div>' : '') +
    (T ? '<p class="small text-muted mt-3 mb-0"><i class="bi bi-clock-history"></i> Impor terakhir ' + fmtDateTime(T.waktu) + ' oleh ' + esc(T.oleh || '-') + ' · ' + k27Angka(T.kasus) + ' rekam medis dibaca.</p>' : '');
}
function imNormFE(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); }
function im29SaringUlang() {
  renderSection('imporMedis');
  const i = $('#im29Q');
  if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
function im29KartuPasien(p) {
  const st = IM29_STATUS[p.status] || ['p-mute', 'bi-dot', p.status], i = p._i, aksi = [];
  if (p.status === 'TERHUBUNG') {
    aksi.push('<button class="btn btn-sm btn-outline-x" onclick="openProfil(\'' + esc(p.idAtlet) + '\',\'medis\')"><i class="bi bi-heart-pulse"></i> Rekam medis</button>');
    aksi.push('<button class="btn btn-sm btn-ghost" onclick="im29PilihAtlet(' + i + ')"><i class="bi bi-arrow-left-right"></i> Pindahkan</button>');
    if (!p.dilanjutkan) aksi.push('<button class="btn btn-sm btn-ghost" onclick="im29Aksi(' + i + ',\'LEPAS\',this)"><i class="bi bi-x-circle"></i> Lepas</button>');
  } else if (p.status === 'DIABAIKAN') aksi.push('<button class="btn btn-sm btn-outline-x" onclick="im29Aksi(' + i + ',\'PULIHKAN\',this)"><i class="bi bi-arrow-counterclockwise"></i> Pulihkan</button>');
  else {
    aksi.push('<button class="btn btn-sm btn-navy" onclick="im29PilihAtlet(' + i + ')"><i class="bi bi-person-check"></i> Pilih atlet…</button>');
    aksi.push('<button class="btn btn-sm btn-ghost" onclick="im29Aksi(' + i + ',\'ABAIKAN\',this)"><i class="bi bi-eye-slash"></i> Abaikan</button>');
  }
  aksi.push('<button class="btn btn-sm btn-ghost" onclick="im29Detail(' + i + ')"><i class="bi bi-eye"></i> Detail</button>');
  const saran = p.status !== 'TERHUBUNG' && (p.saran || []).length ? '<div class="im29-saran"><span class="small text-muted"><i class="bi bi-lightbulb"></i> Mungkin atlet ini:</span>' +
    p.saran.map(s => '<button class="im29-saran-btn" onclick="im29Taut(' + i + ',\'' + esc(s.id) + '\',this)" title="' + esc(s.alasan) + '"><i class="bi bi-link-45deg"></i> <b>' + esc(s.nama) + '</b> · ' + esc(s.cabor || '-') +
      (s.arsip ? ' · arsip' : '') + '<small>' + esc(s.alasan) + '</small></button>').join('') + '</div>' : '';
  return '<div class="list-card im29-kartu"><div class="grow min-w-0"><div class="d-flex flex-wrap align-items-center gap-2"><b>' + esc(p.nama) + '</b><span class="pill p-mute">' + esc(p.cabor || 'Cabor ?') + '</span>' +
    pill(st[0], st[1], st[2]) + (p.dilanjutkan ? pill('p-info', 'bi-play-circle', p.dilanjutkan + ' dilanjutkan di SI PPLM') : '') + '</div>' +
    ((p.alt || []).length ? '<div class="small text-muted">Juga tertulis: ' + p.alt.map(esc).join(', ') + '</div>' : '') +
    '<div class="small text-muted">' + p.kasus + ' rekam medis · ' + p.sesi + ' sesi fisio · ' + fmtDate(p.tglAwal) + ' – ' + fmtDate(p.tglAkhir) + (p.aktif ? ' · <b class="text-body">' + p.aktif + ' rujukan berjalan</b>' : '') + '</div>' +
    (p.status === 'TERHUBUNG' ? '<div class="small"><i class="bi bi-arrow-return-right"></i> ' + esc(p.namaAtlet || '-') + ' <span class="text-muted">· ' + esc(im29Cara(p.cara)) + ' ' + fmtDate(p.tglTaut) + '</span></div>' : '') +
    saran + '</div><div class="d-flex flex-wrap gap-1 justify-content-end align-self-start">' + aksi.join('') + '</div></div>';
}
function im29Cara(c) { return { OTOMATIS: 'otomatis saat impor', ATLET_BARU: 'otomatis saat akun/atlet dibuat', MANUAL: 'ditautkan manual', PINDAH: 'dipindahkan' }[c] || 'tertaut'; }

function im29PilihAtlet(i) {
  const p = IM29.data.pasien[i], cab = imNormFE(p.cabor), saran = {};
  (p.saran || []).forEach(s => saran[s.id] = 1);
  const list = (App.data.atlet || []).slice().sort((a, b) => (saran[b.ID] ? 2 : 0) - (saran[a.ID] ? 2 : 0) || (imNormFE(b.Cabor) === cab ? 1 : 0) - (imNormFE(a.Cabor) === cab ? 1 : 0) || a.Nama.localeCompare(b.Nama));
  openModal((p.status === 'TERHUBUNG' ? 'Pindahkan riwayat · ' : 'Tautkan riwayat · ') + p.nama,
    '<p class="small mb-2">Pilih atlet SI PPLM yang benar untuk <b>' + esc(p.nama) + '</b> (' + esc(p.cabor || 'cabor tidak diketahui') + '). ' + p.kasus + ' rekam medis lama beserta ' + p.sesi + ' sesi fisio akan masuk ke profil atlet ini.</p>' +
    (p.status === 'TERHUBUNG' ? '<div class="notice notice-amber small mb-2"><i class="bi bi-arrow-left-right"></i><div>Saat ini tertaut ke <b>' + esc(p.namaAtlet) + '</b>. Semua data, termasuk sesi yang sudah dilanjutkan di SI PPLM, ikut dipindahkan.</div></div>' : '') +
    '<label class="form-label" for="im29Cari">Cari atlet</label><input class="form-control mb-2" id="im29Cari" placeholder="Ketik nama atau cabor…" oninput="im29SaringAtlet(this.value)" autocomplete="off">' +
    '<select class="form-select" size="9" id="im29Atlet" aria-label="Daftar atlet SI PPLM">' + list.map(a => '<option value="' + esc(a.ID) + '" data-cari="' + esc(imNormFE(a.Nama + ' ' + a.Cabor)) + '"' + (saran[a.ID] ? ' selected' : '') + '>' +
      (saran[a.ID] ? '★ ' : '') + esc(a.Nama) + ' · ' + esc(a.Cabor || '-') + (a.Arsip === 'YA' ? ' (arsip)' : '') + '</option>').join('') + '</select>' +
    '<div class="form-text">★ = saran dari kecocokan nama. Atlet belum terdaftar? Biarkan menunggu — riwayat masuk otomatis saat akunnya disetujui.</div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="im29BtnTaut" onclick="im29Taut(' + i + ',$(\'#im29Atlet\').value,this,true)"><i class="bi bi-link-45deg"></i> ' +
    (p.status === 'TERHUBUNG' ? 'Pindahkan' : 'Tautkan') + '</button>', 'md');
}
function im29SaringAtlet(v) {
  const q = imNormFE(v);
  $$('#im29Atlet option').forEach(o => { o.hidden = !!q && o.dataset.cari.indexOf(q) < 0; });
}
async function im29Taut(i, idAtlet, btn, dariModal) {
  const p = IM29.data.pasien[i];
  if (!idAtlet) return showToast('Pilih atlet', 'Pilih atlet SI PPLM tujuan terlebih dahulu.', 'warning');
  const a = (App.data.atlet || []).find(x => x.ID === idAtlet);
  if (!dariModal && !(await confirmP('Tautkan riwayat?', '<p>' + p.kasus + ' rekam medis lama <b>' + esc(p.nama) + '</b> akan masuk ke profil <b>' + esc(a ? a.Nama : 'atlet terpilih') + '</b>' +
    (a ? ' (' + esc(a.Cabor) + ')' : '') + '. Rujukan fisio yang masih berjalan langsung muncul di antrean fisioterapis.</p>', 'Ya, tautkan'))) return;
  im29Kirim(p, 'TAUT', idAtlet, btn);
}
async function im29Aksi(i, aksi, btn) {
  const p = IM29.data.pasien[i];
  const tanya = { LEPAS: ['Lepas tautan?', 'Data hasil impor ' + esc(p.nama) + ' akan dihapus dari profil <b>' + esc(p.namaAtlet) + '</b> dan kembali menunggu. Data asli impor tetap tersimpan.', 'Lepas'],
    ABAIKAN: ['Abaikan riwayat ini?', 'Riwayat ' + esc(p.nama) + ' tidak dimasukkan ke SI PPLM dan tidak ditautkan otomatis. Bisa dipulihkan kapan saja.', 'Abaikan'] }[aksi];
  if (tanya && !(await confirmP(tanya[0], '<p>' + tanya[1] + '</p>', tanya[2]))) return;
  im29Kirim(p, aksi, '', btn);
}
function im29Kirim(p, aksi, idAtlet, btn) {
  btnBusy(btn, true, '…');
  apiT('tautImporMedis', p.kunci, aksi, idAtlet || '').then(r => {
    closeModal();
    showToast('Tersimpan', r.message, 'success');
    IM29.data = null;
    renderSection('imporMedis');
    setTimeout(() => refreshData(), 300);
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
function im29Detail(i) {
  const p = IM29.data.pasien[i];
  openModal('Riwayat lama · ' + p.nama, skeleton(2), '', 'lg');
  apiT('getImporMedisDetail', p.kunci).then(r => {
    const d = r.data;
    $('#appModalBody').innerHTML = '<p class="small text-muted mb-3">' + esc(d.cabor || '-') + ' · ' + d.kasus.length + ' rekam medis dari aplikasi lama' +
      (p.status === 'TERHUBUNG' ? ' · sudah masuk ke profil <b>' + esc(p.namaAtlet) + '</b>' : '') + '</p>' + d.kasus.map(k => {
      const kini = k.statusKini || k.statusAwal;
      return '<div class="card-x card-pad mb-2 im29-kasus"><div class="d-flex flex-wrap gap-2 align-items-center mb-1"><b>' + fmtDate(k.tgl, true) + '</b><span class="small text-muted">' + esc(k.dokter || '-') + '</span>' +
        '<span class="pill ' + (['SELESAI', 'BATAL', 'TANPA_RUJUKAN'].indexOf(kini) > -1 ? 'p-mute' : 'p-info') + ' ms-auto">' + esc(IM29_INSTR[kini] || kini) + '</span>' +
        (k.dilanjutkan ? '<span class="pill p-ok"><i class="bi bi-play-circle"></i>dilanjutkan (' + k.sesiKini + ' sesi)</span>' : '') + '</div>' +
        '<dl class="kv small mb-1"><dt>Diagnosis</dt><dd>' + esc(k.diagnosa || '-') + '</dd>' + (k.instruksi ? '<dt>Rujukan fisio</dt><dd class="pre">' + esc(k.instruksi) + '</dd>' : '') + '</dl>' +
        (k.fisio.length ? '<div class="table-wrap" style="max-height:none"><table class="table-x"><thead><tr><th>Tanggal</th><th>Fisioterapis</th><th>Tindakan</th><th>VAS</th><th>Catatan</th></tr></thead><tbody>' +
          k.fisio.map(f => '<tr><td class="mono">' + fmtDate(f.tgl) + '</td><td>' + esc(f.fisio || '-') + '</td><td>' + esc(f.tindakan || '-') + '</td><td class="mono">' +
            (f.vasAwal === '' && f.vasAkhir === '' ? '-' : esc(f.vasAwal) + ' → ' + esc(f.vasAkhir)) + '</td><td class="small">' + esc(f.catatan || '') + (f.status ? '<div class="text-muted">' + esc(f.status) + '</div>' : '') + '</td></tr>').join('') +
          '</tbody></table></div>' : '<p class="small text-muted mb-1">Belum ada sesi fisioterapi di aplikasi lama.</p>') +
        k.fu.map(u => '<div class="notice notice-info small mt-2 mb-0"><i class="bi bi-clipboard-check"></i><div><b>Follow-up ' + fmtDate(u.tgl) + ': ' + esc(u.status) + '</b>' + (u.catatan ? '<div class="pre">' + esc(u.catatan) + '</div>' : '') + '</div></div>').join('') + '</div>';
    }).join('');
  }).catch(e => { $('#appModalBody').innerHTML = emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
}

// ── tab Unggah Data Lama
function im29Unggah() {
  const L = IM29.lembar, P = IM29.pindai;
  const langkah = (no, judul, isi, aktif) => '<div class="im29-langkah' + (aktif ? '' : ' redup') + '"><div class="im29-no">' + no + '</div><div class="grow min-w-0"><h3 class="card-title-x mb-1" style="font-size:16px">' + judul + '</h3>' + isi + '</div></div>';
  const s1 = '<p class="small text-muted mb-2">Gunakan berkas Excel dari aplikasi lama yang berisi lembar <b>Rekam_Medis</b>, <b>Laporan_Fisio</b>, <b>FollowUp_Medis</b>, dan <b>Data_Atlet</b> (mis. <i>DOKTER_FISIO.xlsx</i>). Berkas dibaca di perangkat ini; yang dikirim ke server hanya isinya.</p>' +
    '<label class="btn btn-outline-x"><i class="bi bi-file-earmark-excel"></i> ' + (IM29.berkas ? 'Ganti berkas' : 'Pilih berkas .xlsx') + '<input type="file" accept=".xlsx,.xlsm,.xls" hidden onchange="im29PilihBerkas(this)"></label>' +
    '<div id="im29Baca" class="mt-2">' + (L ? '<div class="small mb-1"><i class="bi bi-file-earmark-check text-success"></i> <b>' + esc(IM29.berkas.nama) + '</b> (' + Math.round(IM29.berkas.ukuran / 1024) + ' KB)</div><div class="d-flex flex-wrap gap-2">' +
      Object.keys(IM29_NAMA_LEMBAR).map(j => L[j] ? pill('p-ok', 'bi-check2', L[j].nama + ': ' + L[j].n + ' baris') : pill('p-mute', 'bi-dash', IM29_NAMA_LEMBAR[j] + ' tidak ada')).join('') + '</div>' +
      '<div class="small text-muted mt-1"><i class="bi bi-shield-lock"></i> Kolom <b>Catatan_Psikolog</b> tidak ikut diimpor' + (IM29.catPsi ? ' (' + IM29.catPsi + ' catatan terisi dilewati)' : '') + ' — catatan psikologi tidak dicampur ke rekam medis.</div>' : '') + '</div>';
  const s2 = '<p class="small text-muted mb-2">Pindai mencocokkan nama & cabor dengan atlet SI PPLM dan nama dokter/fisioterapis dengan akun SI PPLM. <b>Belum ada yang disimpan.</b></p>' +
    '<button class="btn btn-navy" ' + (L ? '' : 'disabled') + ' onclick="im29Pindai(this)"><i class="bi bi-search"></i> Pindai</button>' + (P ? im29HasilPindai(P) : '');
  const s3 = '<p class="small text-muted mb-2">Menyimpan semua rekam medis lama, langsung memasukkan riwayat atlet yang cocok, dan menyiapkan sisanya agar masuk otomatis saat akun atletnya disetujui. <b>Aman diulang</b> — rekam medis yang sama tidak menjadi ganda, dan data yang sudah dilanjutkan di SI PPLM tidak ditimpa.</p>' +
    '<button class="btn btn-red btn-lg" ' + (P ? '' : 'disabled') + ' onclick="im29Jalankan(this)"><i class="bi bi-box-arrow-in-down"></i> Jalankan Impor</button>';
  return langkah(1, 'Pilih berkas Excel aplikasi lama', s1, true) + langkah(2, 'Pindai & cocokkan', s2, !!L) + langkah(3, 'Jalankan impor', s3, !!P);
}
function im29HasilPindai(P) {
  const R = P.ringkas, akunOpsi = (daftar, pilih) => '<option value="">— Simpan nama saja (tanpa akun) —</option>' + daftar.map(a => '<option value="' + esc(a.ID) + '"' + (a.ID === pilih ? ' selected' : '') + '>' + esc(a.Nama) + '</option>').join('');
  const tabelPetugas = (judul, ikon, jenis, grup, daftar) => !grup.length ? '' : '<div class="col-lg-6"><div class="sub-box h-100"><b class="small d-block mb-2"><i class="bi ' + ikon + '"></i> ' + judul + '</b>' +
    grup.map(g => { const pilih = Object.prototype.hasOwnProperty.call(IM29.peta[jenis], g.kunci) ? IM29.peta[jenis][g.kunci] : g.pilih;
      return '<div class="im29-peta"><div class="min-w-0"><b>' + esc(g.label) + '</b> <span class="small text-muted">' + g.jumlah + '×</span>' +
        (g.varian.length > 1 ? '<div class="small text-muted text-truncate-2" title="' + esc(g.varian.map(v => v.nama).join(', ')) + '">Ejaan: ' + g.varian.map(v => esc(v.nama) + ' (' + v.n + ')').join(', ') + '</div>' : '') + '</div>' +
        '<select class="form-select form-select-sm" aria-label="Akun SI PPLM untuk ' + esc(g.label) + '" onchange="IM29.peta.' + jenis + '[\'' + esc(g.kunci) + '\']=this.value">' + akunOpsi(daftar, pilih) + '</select>' +
        (g.saran && g.saran === pilih ? '<span class="small text-success"><i class="bi bi-magic"></i> saran otomatis</span>' : '') + '</div>'; }).join('') +
    (daftar.length ? '' : '<p class="small text-muted mb-0">Belum ada akun ' + judul.toLowerCase() + ' aktif di SI PPLM — nama dari aplikasi lama tetap disimpan.</p>') + '</div></div>';
  const kpi = '<div class="row g-2 mt-2 mb-2">' + k27Kpi('Rekam medis', k27Angka(R.kasus), '#0B2545', 'bi-file-earmark-medical', R.baru + ' baru · ' + R.berubah + ' berubah · ' + R.sama + ' sama') +
    k27Kpi('Sesi fisio & follow-up', k27Angka(R.sesi + R.fu), '#0E9F9A', 'bi-activity', R.sesi + ' sesi · ' + R.fu + ' follow-up') +
    k27Kpi('Langsung masuk', k27Angka(R.langsung + R.sudah), '#15803D', 'bi-lightning-charge', R.langsung + ' baru · ' + R.sudah + ' sudah tertaut') +
    k27Kpi('Menunggu / manual', k27Angka(R.menunggu + R.mirip + R.ganda), '#B45309', 'bi-hourglass-split', R.menunggu + ' menunggu akun · ' + (R.mirip + R.ganda) + ' perlu dicek') + '</div>';
  const st = R.statusKasus || {};
  const opsi = R.tanpaMulai ? '<div class="sub-box mt-2"><b class="small d-block mb-1"><i class="bi bi-inbox"></i> ' + R.tanpaMulai + ' rujukan fisio belum pernah dimulai di aplikasi lama</b>' +
    '<div class="aju-seg"><label><input type="radio" name="im29Tutup" ' + (IM29.opsi.tutupLama ? '' : 'checked') + ' onchange="IM29.opsi.tutupLama=0"> <span><b>Masukkan semua ke antrean</b><br><small>Fisioterapis melihatnya di tab Masuk</small></span></label>' +
    '<label><input type="radio" name="im29Tutup" ' + (IM29.opsi.tutupLama ? 'checked' : '') + ' onchange="IM29.opsi.tutupLama=30"> <span><b>Tutup yang lebih dari 30 hari</b><br><small>' + R.tanpaMulai30 + ' rujukan lama ditutup, tetap tersimpan di riwayat</small></span></label></div></div>' : '';
  const pr = P.pasien, tampil = IM29.pratinjauSemua ? pr : pr.slice(0, 12);
  return '<div class="mt-3">' + kpi +
    '<div class="small mb-2">Status rujukan fisio setelah impor: ' + Object.keys(st).map(k => '<span class="pill p-mute">' + esc(IM29_INSTR[k] || k) + ': ' + st[k] + '</span>').join(' ') + '</div>' +
    '<div class="row g-2">' + tabelPetugas('Dokter', 'bi-heart-pulse', 'dokter', P.petugas.dokter, P.akun.dokter) + tabelPetugas('Fisioterapis', 'bi-activity', 'fisio', P.petugas.fisio, P.akun.fisio) + '</div>' +
    '<div class="form-text mb-1"><i class="bi bi-info-circle"></i> Pilih akun SI PPLM agar rujukan masuk ke antrean petugasnya sendiri. Bila tidak dipilih, nama lama tetap tercatat dan rujukan bisa dilanjutkan oleh fisioterapis mana pun.</div>' +
    opsi +
    (P.peringatan.length ? '<details class="acc-x mt-2"><summary><span class="no"><i class="bi bi-exclamation-triangle"></i></span><span class="grow">Perlu diperhatikan (' + P.peringatan.length + ')</span></summary><div class="acc-body"><ul class="small mb-0">' +
      P.peringatan.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div></details>' : '') +
    '<details class="acc-x mt-2" open><summary><span class="no"><i class="bi bi-people"></i></span><span class="grow">Pratinjau pasien (' + pr.length + ')</span></summary><div class="acc-body"><div class="table-wrap" style="max-height:none"><table class="table-x"><thead><tr><th>Pasien (aplikasi lama)</th><th>Cabor</th><th>RM</th><th>Sesi</th><th>Hasil</th></tr></thead><tbody>' +
      tampil.map(x => { const s = IM29_PRA[x.status] || ['p-mute', 'bi-dot', x.status];
        return '<tr><td><b>' + esc(x.nama) + '</b>' + (x.alt.length ? '<div class="small text-muted">' + x.alt.map(esc).join(', ') + '</div>' : '') + '</td><td>' + esc(x.cabor || '-') + '</td><td class="mono">' + x.kasus + '</td><td class="mono">' + x.sesi + '</td><td>' +
          pill(s[0], s[1], s[2]) + (x.ke ? '<div class="small">→ ' + esc(x.ke.nama) + '</div>' : x.saran.length ? '<div class="small text-muted">mirip: ' + x.saran.map(z => esc(z.nama)).join(', ') + '</div>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (pr.length > tampil.length ? '<button class="btn btn-sm btn-ghost mt-2" onclick="IM29.pratinjauSemua=true;renderSection(\'imporMedis\')">Tampilkan semua ' + pr.length + ' pasien</button>' : '') + '</div></details></div>';
}
function im29Opsi() { return { peta: IM29.peta, tutupLama: IM29.opsi.tutupLama || 0 }; }
function im29Pindai(btn) {
  if (!IM29.paket) return;
  btnBusy(btn, true, 'Memindai…');
  apiT('imporMedisPindai', IM29.paket, im29Opsi()).then(r => {
    IM29.pindai = r.data;
    ['dokter', 'fisio'].forEach(j => r.data.petugas[j].forEach(g => { if (!Object.prototype.hasOwnProperty.call(IM29.peta[j], g.kunci)) IM29.peta[j][g.kunci] = g.pilih; }));
    renderSection('imporMedis');
  }).catch(e => { btnBusy(btn, false); showToast('Pindai gagal', e.message, 'danger'); });
}
async function im29Jalankan(btn) {
  const P = IM29.pindai;
  if (!P || !IM29.paket) return;
  const R = P.ringkas;
  if (!(await confirmP('Jalankan impor riwayat medis?', '<p>' + R.kasus + ' rekam medis, ' + R.sesi + ' sesi fisio, dan ' + R.fu + ' follow-up akan disimpan. ' +
    '<b>' + (R.langsung + R.sudah) + ' pasien</b> langsung masuk ke profil atletnya; <b>' + (R.menunggu + R.mirip + R.ganda) + ' pasien</b> menunggu akun atlet atau ditautkan manual.</p>' +
    '<p class="small text-muted mb-0">Proses bisa memakan waktu hingga 1 menit. Jangan tutup halaman ini.</p>', 'Ya, jalankan'))) return;
  btnBusy(btn, true, 'Mengimpor…');
  apiT('imporMedisJalankan', IM29.paket, im29Opsi()).then(r => {
    showToast('Impor selesai', r.message, 'success');
    Object.assign(IM29, { hasil: r.data, data: null, tab: 'status', f: 'SEMUA', pindai: null });
    renderSection('imporMedis');
    setTimeout(() => refreshData(), 300);
  }).catch(e => { btnBusy(btn, false); showToast('Impor gagal', e.message, 'danger'); });
}

(function panduan29() {
  if (typeof PANDUAN23 === 'undefined') return;
  const L = [['Impor riwayat medis aplikasi lama', 'Menu <b>Impor Riwayat Medis Lama</b> → tab <b>Unggah Data Lama</b> → pilih berkas Excel (lembar Rekam_Medis, Laporan_Fisio, FollowUp_Medis, Data_Atlet) → <b>Pindai</b>. ' +
      'Cocokkan nama dokter & fisioterapis lama dengan akun SI PPLM, lalu <b>Jalankan Impor</b>. Aman diulang.'],
    ['Tautkan riwayat ke atlet', 'Tab <b>Status & Tautan</b>: riwayat atlet yang nama & cabornya sama langsung masuk. Yang <b>menunggu</b> masuk otomatis saat akun atletnya disetujui. Ejaan berbeda → <b>Hubungkan</b> pada saran atau <b>Pilih atlet…</b>; salah pilih → <b>Pindahkan</b>.']];
  ['DOKTER', 'SUPERADMIN'].forEach(k => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(L); });
  if (PANDUAN23.FISIOTERAPIS) PANDUAN23.FISIOTERAPIS.s = PANDUAN23.FISIOTERAPIS.s.concat([['Lanjutkan sesi dari aplikasi lama', 'Rujukan dari aplikasi lama bertanda <b>Data aplikasi lama</b> di menu <b>Instruksi Dokter</b>, lengkap dengan sesi yang sudah dijalani. ' +
    'Buka tab <b>Sedang dikerjakan</b> (atau <b>Masuk</b> → <b>Terima</b>) lalu <b>Catat Sesi</b> untuk sesi berikutnya; setelah selesai, <b>Lapor ke Dokter</b>.']]);
})();
// ════════════════════════════════════════════════════════════════════════════
// v2.10.0 — PUSAT UNDUHAN DATA (Super Admin & Tim Monitoring) + unduh Kondisi & Progres per cabor
//   Server menyiapkan data (aksi unduhData, aturan akses & log di server). Browser menyusun:
//   • Excel: satu berkas, satu sheet per jenis data + sheet Keterangan (SheetJS)
//   • PDF  : A4 mendatar, kop institusi, nomor halaman (jsPDF + AutoTable)
// ════════════════════════════════════════════════════════════════════════════
const UND_PERAN = ['SUPERADMIN', 'MONITORING'];
CDN.jspdf = ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', 'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js'];
CDN.autotable = ['https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js', 'https://unpkg.com/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'];
const UND_PDF_MAKS = 6000;
function undBoleh() { return UND_PERAN.indexOf(role()) > -1; }

(function pasangMenu210() {
  const MU = M('unduhData', 'bi-cloud-download', 'Pusat Unduhan Data');
  UND_PERAN.forEach(r => sisipMenu(r, 'laporan', [MU]));
  SEC_MOD.unduhData = 'mod.laporan';
  RENDERERS.unduhData = renderUnduhData;
  if (typeof FA_DESK !== 'undefined') FA_DESK.unduhData = 'Unduh semua data input ke Excel atau PDF, disaring per periode & cabor';
  const lap = RENDERERS.laporan;
  RENDERERS.laporan = function (el) {
    lap(el);
    if (!undBoleh()) return;
    el.insertAdjacentHTML('afterbegin', '<button class="card-x card-pad mb-3 d-flex align-items-center gap-3 text-start w-100 border-0 und-cta" onclick="navigateTo(\'unduhData\')">' +
      '<span class="lay-ic" style="--c:#0B2545"><i class="bi bi-cloud-download"></i></span><div class="grow"><b>Pusat Unduhan Data</b>' +
      '<div class="small text-muted">Semua data yang diinput — atlet, presensi, medis, latihan, prestasi, kondisi & progres — ke Excel atau PDF.</div></div><i class="bi bi-chevron-right text-muted"></i></button>');
  };
})();

// ─────────────────────────────────────────────── ambil & susun berkas
const UND = { katalog: null, cabor: [], pilih: null, f: null, gagal: '' };
function undNamaBerkas(dasar, s) {
  const bagian = [dasar, s.cabor || '', s.atlet || '', s.dari && s.sampai ? s.dari + '_sd_' + s.sampai : s.dari ? 'sejak_' + s.dari : s.sampai ? 'sd_' + s.sampai : 'semua_waktu'];
  return bagian.filter(x => x).join('_').replace(/[^\w\-]+/g, '_').replace(/_+/g, '_').substring(0, 120);
}
function undKetSaring(s) {
  return 'Periode: ' + (s.dari || s.sampai ? (s.dari ? fmtDate(s.dari, true) : 'awal') + ' – ' + (s.sampai ? fmtDate(s.sampai, true) : 'sekarang') : 'semua waktu') +
    ' · Cabor: ' + (s.cabor || 'semua') + (s.atlet ? ' · Atlet: ' + s.atlet : '');
}
/** Unduh jenis data tertentu. format: 'xlsx' | 'pdf'. */
async function undUnduh(opsi, format, judul, btn) {
  if (btn) btnBusy(btn, true, format === 'pdf' ? 'Menyusun PDF…' : 'Menyiapkan…');
  try {
    const r = await apiT('unduhData', opsi), d = r.data;
    if (!d.total) { showToast('Tidak ada data', 'Tidak ada baris pada saringan ini. Ubah periode atau cabor.', 'warning'); return; }
    const nama = undNamaBerkas(judul || (d.lembar.length === 1 ? d.lembar[0].judul : 'Data_SI_PPLM'), d.saring);
    if (format === 'pdf') await undPdf(d, judul || (d.lembar.length === 1 ? d.lembar[0].judul : 'Data SI PPLM'), nama + '.pdf');
    else await exportXlsx(nama + '.xlsx', d.lembar.map(l => ({ name: l.judul.replace(/[\\\/\?\*\[\]:]/g, ' '), cols: l.kolom, rows: l.baris })).concat([{ name: 'Keterangan',
      cols: ['Keterangan', 'Isi'], rows: [['Institusi', (App.data.config || {}).institusi || 'PPLM DKI Jakarta'], ['Saringan', undKetSaring(d.saring)], ['Dibuat', fmtDateTime(d.dibuat)], ['Oleh', d.oleh],
        ['Isi'].concat([d.lembar.map(l => l.judul + ' (' + l.baris.length + ' baris)').join('; ')]), ['Catatan', 'Dokumen rahasia. Rekening & NPWP disamarkan; catatan psikologi hanya untuk Super Admin.']] }]));
  } catch (e) { showToast('Unduhan gagal', e.message, 'danger'); }
  finally { if (btn) btnBusy(btn, false); }
}
/** Teks aman untuk font standar PDF (WinAnsi). */
function undPdfTeks(v, maks) {
  let s = v === null || v === undefined ? '' : String(v);
  s = s.replace(/→/g, '->').replace(/←/g, '<-').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/×/g, 'x').replace(/✓|✔/g, 'v').replace(/[‐-‒]/g, '-')
    .replace(/[^\u0009\u000A\u000D -~ -ÿ–—‘’“”•…€]/g, '');
  return maks && s.length > maks ? s.substring(0, maks - 1) + '…' : s;
}
function undLogoData() {
  return new Promise(res => {
    const src = window.LOGO_SRC;
    if (!src) return res(null);
    const img = new Image();
    img.onload = () => { try { const c = document.createElement('canvas'), k = 160 / Math.max(img.width, img.height); c.width = Math.max(1, img.width * k); c.height = Math.max(1, img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res({ data: c.toDataURL('image/png'), w: c.width, h: c.height }); } catch (e) { res(null); } };
    img.onerror = () => res(null);
    setTimeout(() => res(null), 2500);
    if (!/^data:/.test(src)) img.crossOrigin = 'anonymous';
    img.src = src;
  });
}
async function undPdf(d, judul, nama) {
  const n = d.lembar.reduce((s, l) => s + l.baris.length, 0);
  if (n > UND_PDF_MAKS) throw new Error(n + ' baris terlalu banyak untuk PDF (maks. ' + UND_PDF_MAKS + '). Gunakan Excel, atau persempit periode/cabor.');
  await loadScript(CDN.jspdf);
  await loadScript(CDN.autotable);
  const jsPDF = window.jspdf && window.jspdf.jsPDF;
  if (!jsPDF) throw new Error('Pustaka PDF belum termuat. Periksa koneksi lalu coba lagi.');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const logo = await undLogoData(), inst = undPdfTeks(((App.data.config || {}).institusi || 'PPLM DKI Jakarta').toUpperCase()), alamat = undPdfTeks((App.data.config || {}).alamat || '');
  const kaki = 'Dokumen rahasia — SI PPLM ' + inst + ' · Dicetak oleh ' + undPdfTeks(d.oleh) + ', ' + undPdfTeks(fmtDateTime(d.dibuat));
  const kop = () => {
    let x = 12;
    if (logo) { const h = 13, w = h * logo.w / logo.h; try { doc.addImage(logo.data, 'PNG', 12, 8, w, h, 'kopLogo', 'FAST'); x = 14 + w; } catch (e) {} }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(11, 37, 69); doc.text('LAYANAN MEDIS & PEMBINAAN ' + inst, x, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90, 99, 112); if (alamat) doc.text(alamat.substring(0, 160), x, 18);
    doc.setDrawColor(11, 37, 69); doc.setLineWidth(0.8); doc.line(12, 23, W - 12, 23); doc.setDrawColor(200, 16, 46); doc.setLineWidth(0.5); doc.line(12, 24.3, W - 12, 24.3);
  };
  d.lembar.forEach((l, i) => {
    if (i) doc.addPage();
    kop();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(17, 24, 39); doc.text(undPdfTeks(l.judul.toUpperCase()), 12, 31);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90, 99, 112);
    doc.text(undPdfTeks(undKetSaring(d.saring) + ' · ' + l.baris.length + ' baris'), 12, 36);
    const nk = l.kolom.length, fs = nk > 16 ? 5.6 : nk > 12 ? 6.3 : nk > 8 ? 7.2 : 8.2;
    doc.autoTable({
      head: [l.kolom.map(c => undPdfTeks(c))], body: l.baris.length ? l.baris.map(r => r.map(v => undPdfTeks(v, 700))) : [[{ content: 'Tidak ada data pada saringan ini.', colSpan: nk }]],
      startY: 39, margin: { top: 28, left: 12, right: 12, bottom: 14 }, theme: 'grid', tableWidth: 'auto', rowPageBreak: 'auto',
      styles: { fontSize: fs, cellPadding: 1.1, overflow: 'linebreak', valign: 'top', lineColor: [226, 232, 240], lineWidth: 0.1, textColor: [17, 24, 39] },
      headStyles: { fillColor: [11, 37, 69], textColor: 255, fontStyle: 'bold', fontSize: fs },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      didDrawPage: dt => {                                         // halaman lanjutan tabel: kop + judul kecil
        if (dt.pageNumber < 2) return;
        kop(); doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(90, 99, 112); doc.text(undPdfTeks(l.judul + ' (lanjutan)'), W - 12, 19, { align: 'right' });
      }
    });
  });
  const total = doc.internal.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(120, 128, 140);
    doc.text(kaki, 12, H - 7);
    doc.text('Halaman ' + p + ' dari ' + total, W - 12, H - 7, { align: 'right' });
  }
  doc.setProperties({ title: undPdfTeks(judul), subject: 'SI PPLM', creator: 'SI PPLM DKI Jakarta' });
  doc.save(nama);
  showToast('PDF siap', nama + ' (' + total + ' halaman)', 'success');
}

// ─────────────────────────────────────────────── halaman Pusat Unduhan Data
function undBulanIni() { return todayISO().substring(0, 8) + '01'; }
function undPreset(k) {
  const f = UND.f, t = todayISO(), d = new Date();
  if (k === 'bulan') { f.dari = undBulanIni(); f.sampai = t; }
  else if (k === '3bulan') { d.setMonth(d.getMonth() - 2); f.dari = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-01'; f.sampai = t; }
  else if (k === 'tahun') { f.dari = t.substring(0, 4) + '-01-01'; f.sampai = t; }
  else { f.dari = ''; f.sampai = ''; }
  f.preset = k;
  renderSection('unduhData');
}
function renderUnduhData(el) {
  if (!undBoleh()) { el.innerHTML = lockedPanel('Pusat Unduhan Data hanya untuk Super Admin dan Tim Monitoring.'); return; }
  const head = pageHead('Analitik', 'Pusat Unduhan Data', 'Unduh semua data yang diinput di SI PPLM ke Excel atau PDF. Saring per periode dan cabor, lalu pilih satu atau beberapa jenis data.');
  if (!UND.katalog && !UND.gagal) {
    el.innerHTML = head + skeleton(3);
    apiT('unduhData', { katalog: true }).then(r => { UND.katalog = r.data.katalog; UND.cabor = r.data.cabor || []; if (App.section === 'unduhData') renderSection('unduhData'); })
      .catch(e => { UND.gagal = e.message; if (App.section === 'unduhData') renderSection('unduhData'); });
    return;
  }
  if (UND.gagal) { el.innerHTML = head + emptyState('bi-wifi-off', 'Daftar data belum bisa dimuat', UND.gagal, '<button class="btn btn-navy" onclick="UND.gagal=\'\';renderSection(\'unduhData\')">Coba lagi</button>'); return; }
  const f = UND.f || (UND.f = { dari: undBulanIni(), sampai: todayISO(), cabor: '', preset: 'bulan' });
  const pilih = UND.pilih || (UND.pilih = {});
  const grup = [];
  UND.katalog.forEach(k => { let g = grup.find(x => x.n === k.grup); if (!g) grup.push(g = { n: k.grup, d: [] }); g.d.push(k); });
  const ikon = { 'Atlet & Akun': 'bi-people', 'Presensi & Kegiatan': 'bi-calendar2-check', 'Medis': 'bi-heart-pulse', 'Pembinaan': 'bi-graph-up', 'Psikologi': 'bi-chat-heart', 'Sistem': 'bi-shield-lock' };
  const n = Object.keys(pilih).filter(k => pilih[k] && UND.katalog.some(x => x.k === k)).length;
  const cabor = (UND.cabor.length ? UND.cabor : App.data.cabor || []);
  el.innerHTML = head +
    '<div class="card-x card-pad mb-3"><div class="d-flex flex-wrap gap-2 align-items-end">' +
    '<div><label class="form-label small mb-1">Periode</label><div class="chips">' + [['bulan', 'Bulan ini'], ['3bulan', '3 bulan'], ['tahun', 'Tahun ini'], ['semua', 'Semua waktu']]
      .map(p => '<button class="chip-btn' + (f.preset === p[0] ? ' active' : '') + '" onclick="undPreset(\'' + p[0] + '\')">' + p[1] + '</button>').join('') + '</div></div>' +
    '<div><label class="form-label small mb-1" for="undDari">Dari</label><input type="date" class="form-control" id="undDari" value="' + esc(f.dari) + '" onchange="UND.f.dari=this.value;UND.f.preset=\'\';renderSection(\'unduhData\')"></div>' +
    '<div><label class="form-label small mb-1" for="undSampai">Sampai</label><input type="date" class="form-control" id="undSampai" value="' + esc(f.sampai) + '" onchange="UND.f.sampai=this.value;UND.f.preset=\'\';renderSection(\'unduhData\')"></div>' +
    '<div style="min-width:200px"><label class="form-label small mb-1" for="undCabor">Cabor</label><select class="form-select" id="undCabor" onchange="UND.f.cabor=this.value"><option value="">Semua cabor</option>' +
      cabor.map(c => '<option' + (f.cabor === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div></div>' +
    '<div class="form-text mt-2"><i class="bi bi-info-circle"></i> Periode berlaku untuk data bertanggal. Data induk (atlet, akun, biodata, inventaris) selalu diunduh lengkap sesuai cabor.' +
      ' Presensi, logbook & layanan medis dibaca per bulan (maks. 36 bulan).</div></div>' +
    '<div class="und-bar card-x card-pad mb-3"><div class="und-bar-info"><b id="undN">' + n + ' jenis data dipilih</b>' +
    '<button class="btn btn-sm btn-ghost" onclick="undPilihSemua(true)">Pilih semua</button><button class="btn btn-sm btn-ghost" onclick="undPilihSemua(false)">Kosongkan</button></div>' +
    '<div class="und-bar-aksi"><button class="btn btn-outline-x" ' + (n ? '' : 'disabled') + ' onclick="undTerpilih(\'pdf\',this)"><i class="bi bi-filetype-pdf"></i> PDF</button>' +
    '<button class="btn btn-red" ' + (n ? '' : 'disabled') + ' onclick="undTerpilih(\'xlsx\',this)"><i class="bi bi-file-earmark-spreadsheet"></i> Excel (1 berkas)</button></div></div>' +
    '<div class="und-grid">' + grup.map(g => '<div class="card-x"><div class="card-head"><i class="bi ' + (ikon[g.n] || 'bi-folder2') + ' text-danger"></i><h2 class="card-title-x">' + esc(g.n) + '</h2>' +
      '<button class="btn btn-sm btn-ghost ms-auto" onclick="undPilihGrup(\'' + esc(g.n) + '\')">Pilih grup</button></div>' +
      g.d.map(k => '<div class="und-item"><label class="und-cek"><input type="checkbox" ' + (pilih[k.k] ? 'checked' : '') + ' onchange="UND.pilih[\'' + k.k + '\']=this.checked;undHitung()" aria-label="Pilih ' + esc(k.judul) + '">' +
        '<span><b>' + esc(k.judul) + '</b>' + (k.periode ? '' : ' <span class="pill p-mute">tanpa periode</span>') + '<small>' + esc(k.ket) + '</small></span></label>' +
        '<span class="und-aksi"><button class="btn btn-sm btn-outline-x" onclick="undSatu(\'' + k.k + '\',\'xlsx\',this)" title="Unduh Excel"><i class="bi bi-file-earmark-spreadsheet"></i> Excel</button>' +
        '<button class="btn btn-sm btn-outline-x" onclick="undSatu(\'' + k.k + '\',\'pdf\',this)" title="Unduh PDF"><i class="bi bi-filetype-pdf"></i> PDF</button></span></div>').join('') + '</div>').join('') + '</div>' +
    '<div class="notice notice-info mt-3"><i class="bi bi-shield-lock"></i><div><b>Data rahasia.</b> Setiap unduhan tercatat di Log Aktivitas. Rekening & NPWP selalu disamarkan; foto, berkas, sandi, dan data wajah tidak pernah ikut.' +
      (is('SUPERADMIN') ? '' : ' Data psikologi, inventaris, dan log sistem hanya tersedia untuk Super Admin.') + ' Simpan berkas di tempat aman dan jangan dibagikan ke pihak yang tidak berwenang.</div></div>';
}
function undHitung() {
  const n = Object.keys(UND.pilih).filter(k => UND.pilih[k]).length, b = $('#undN');
  if (b) b.textContent = n + ' jenis data dipilih';
  $$('.und-bar button.btn-red, .und-bar button.btn-outline-x').forEach(x => x.disabled = !n);
}
function undPilihSemua(on) { UND.pilih = {}; if (on) UND.katalog.forEach(k => UND.pilih[k.k] = true); renderSection('unduhData'); }
function undPilihGrup(g) { UND.katalog.filter(k => k.grup === g).forEach(k => UND.pilih[k.k] = true); renderSection('unduhData'); }
function undOpsi(jenis) { const f = UND.f || {}; return { jenis: jenis, dari: f.dari || '', sampai: f.sampai || '', cabor: ($('#undCabor') || {}).value || f.cabor || '' }; }
function undSatu(k, format, btn) { const kat = UND.katalog.find(x => x.k === k); undUnduh(undOpsi([k]), format, kat ? kat.judul : k, btn); }
function undTerpilih(format, btn) {
  const jenis = UND.katalog.filter(k => UND.pilih[k.k]).map(k => k.k);
  if (!jenis.length) return;
  undUnduh(undOpsi(jenis), format, jenis.length === 1 ? UND.katalog.find(k => k.k === jenis[0]).judul : 'Data SI PPLM', btn);
}

// ─────────────────────────────────────────────── Kondisi & Progres: rekap per cabor + unduh
function prgCaborFilter(atlet) {
  const S = App.prg26, cab = [...new Set(atlet.map(a => a.Cabor).filter(x => x))].sort();
  if (cab.length < 2) return '';
  return '<select class="form-select" style="max-width:220px" aria-label="Saring cabor" onchange="App.prg26.cabor=this.value;App.prg26.atlet=\'\';App.prg26.ind=\'\';renderSection(\'progres\')">' +
    '<option value="">Semua cabor</option>' + cab.map(c => '<option' + (S.cabor === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>';
}
function prgAtletOpsi(atlet, semua, pilih) {
  const per = {};
  atlet.forEach(a => (per[a.Cabor || '-'] = per[a.Cabor || '-'] || []).push(a));
  return Object.keys(per).sort().map(c => '<optgroup label="' + esc(c) + '">' + per[c].sort((a, b) => a.Nama.localeCompare(b.Nama)).map(a => '<option value="' + a.ID + '"' + (a.ID === pilih ? ' selected' : '') + '>' +
    esc(a.Nama) + (semua.some(r => r.IDAtlet === a.ID) ? '' : ' (belum ada data)') + '</option>').join('') + '</optgroup>').join('');
}
function prgModeTombol() {
  if (!undBoleh()) return '';
  const S = App.prg26;
  return '<div class="seg2" style="max-width:320px"><button class="' + (S.mode !== 'rekap' ? 'active' : '') + '" onclick="App.prg26.mode=\'\';renderSection(\'progres\')"><i class="bi bi-person"></i> Per atlet</button>' +
    '<button class="' + (S.mode === 'rekap' ? 'active' : '') + '" onclick="App.prg26.mode=\'rekap\';renderSection(\'progres\')"><i class="bi bi-table"></i> Rekap per cabor</button></div>';
}
function prgUnduhTombol() {
  if (!undBoleh()) return '';
  return '<button class="btn btn-outline-x" onclick="prgUnduh(\'xlsx\')"><i class="bi bi-file-earmark-spreadsheet"></i> Excel</button><button class="btn btn-outline-x" onclick="prgUnduh(\'pdf\')"><i class="bi bi-filetype-pdf"></i> PDF</button>';
}
function prgUnduh(format) {
  const S = App.prg26, at = byId('atlet', S.atlet) || {}, rekap = S.mode === 'rekap';
  openModal('Unduh Kondisi & Progres — ' + (format === 'pdf' ? 'PDF' : 'Excel'),
    '<label class="form-label">Cakupan</label><div class="d-grid gap-2 mb-3" id="prgCak">' +
    (at.ID && !rekap ? '<label class="und-pil"><input type="radio" name="prgCak" value="atlet" checked> <span><b>' + esc(at.Nama) + '</b><small>' + esc(at.Cabor || '') + ' · atlet yang sedang dibuka</small></span></label>' : '') +
    '<label class="und-pil"><input type="radio" name="prgCak" value="cabor"' + (rekap || !at.ID ? ' checked' : '') + '> <span><b>' + (S.cabor ? 'Semua atlet cabor ' + esc(S.cabor) : 'Semua atlet, semua cabor') + '</b><small>diurutkan per cabor lalu nama</small></span></label></div>' +
    '<label class="form-label">Isi</label><div class="d-grid gap-1"><label class="und-pil"><input type="checkbox" id="prgIsiR" checked> <span><b>Ringkasan per indikator</b><small>awal, terakhir, perubahan, target & capaian</small></span></label>' +
    '<label class="und-pil"><input type="checkbox" id="prgIsiC"' + (format === 'pdf' ? '' : ' checked') + '> <span><b>Semua catatan</b><small>setiap kondisi awal & progres yang diisi</small></span></label></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="prgUnduhOk"><i class="bi bi-download"></i> Unduh</button>');
  $('#prgUnduhOk').onclick = () => {
    const cak = ($('input[name=prgCak]:checked') || {}).value, jenis = [];
    if ($('#prgIsiR').checked) jenis.push('progresRingkas');
    if ($('#prgIsiC').checked) jenis.push('progres');
    if (!jenis.length) return showToast('Pilih isi', 'Centang minimal satu isi.', 'warning');
    const o = { jenis: jenis, cabor: cak === 'atlet' ? '' : (S.cabor || ''), idAtlet: cak === 'atlet' ? at.ID : '', dari: '', sampai: '' };
    const btn = $('#prgUnduhOk');
    undUnduh(o, format, 'Kondisi & Progres Atlet', btn).then(() => closeModal());
  };
}
/** Rekap semua atlet (Super Admin & Tim Monitoring) — urut per cabor, bisa diurutkan per kolom. */
function prgRekap(el, v) {
  const S = App.prg26, semua = v.progres || [], atlet = prgAtletList().filter(a => !S.cabor || a.Cabor === S.cabor);
  const per = {};
  semua.forEach(r => (per[r.IDAtlet] = per[r.IDAtlet] || []).push(r));
  const baris = atlet.map(a => {
    const L = per[a.ID] || [], ring = prgRingkas(L);
    let naik = 0, turun = 0;
    ring.forEach(r => { const x = Number(r.awal.Nilai), y = Number(r.akhir.Nilai); if (r.n < 2 || r.awal.Nilai === '' || r.akhir.Nilai === '' || isNaN(x) || isNaN(y) || x === y) return; ((r.arah === 'TURUN' ? y < x : y > x) ? naik++ : turun++); });
    const awal = L.filter(r => r.Jenis === 'AWAL').map(r => r.Tanggal).sort()[0] || '', akhir = L.map(r => r.Tanggal).sort().pop() || '';
    return { a: a, n: L.length, ind: ring.length, naik: naik, turun: turun, awal: awal, akhir: akhir, aspek: [...new Set(L.map(r => r.Aspek))].map(x => (v.aspek || {})[x] || x).join(', ') };
  });
  const urut = S.urut || ['cabor', 1], kunci = { atlet: x => x.a.Nama, cabor: x => (x.a.Cabor || '') + ' ' + x.a.Nama, n: x => x.n, akhir: x => x.akhir || '', naik: x => x.naik };
  baris.sort((x, y) => { const f = kunci[urut[0]] || kunci.cabor, p = f(x), q = f(y); return (typeof p === 'number' ? p - q : String(p).localeCompare(String(q))) * urut[1]; });
  const th = (k, l) => '<th class="sortable" onclick="App.prg26.urut=[\'' + k + '\',' + (urut[0] === k ? -urut[1] : 1) + '];renderSection(\'progres\')">' + l + (urut[0] === k ? (urut[1] > 0 ? ' ▲' : ' ▼') : '') + '</th>';
  const ada = baris.filter(x => x.n).length;
  el.innerHTML = pageHead('Pembinaan', 'Kondisi & Progres Atlet', 'Rekap semua atlet per cabor: kapan kondisi awal dicatat, progres terakhir, dan berapa indikator membaik.', prgUnduhTombol()) +
    '<div class="filter-bar mb-3">' + prgModeTombol() + prgCaborFilter(prgAtletList()) + '<span class="small text-muted ms-md-auto">' + baris.length + ' atlet · ' + ada + ' sudah ada data</span></div>' +
    (baris.length ? '<div class="card-x"><div class="table-wrap"><table class="table-x responsive"><thead><tr>' + th('atlet', 'Atlet') + th('cabor', 'Cabor') + '<th>Kondisi awal</th>' + th('akhir', 'Catatan terakhir') +
      th('n', 'Catatan') + '<th>Indikator</th>' + th('naik', 'Membaik') + '<th>Menurun</th><th>Aspek</th></tr></thead><tbody>' +
      baris.map(x => '<tr class="clickable" onclick="App.prg26.atlet=\'' + x.a.ID + '\';App.prg26.mode=\'\';App.prg26.ind=\'\';renderSection(\'progres\')"><td data-label="Atlet"><b>' + esc(x.a.Nama) + '</b></td>' +
        '<td data-label="Cabor">' + esc(x.a.Cabor || '-') + '</td><td data-label="Kondisi awal">' + (x.awal ? fmtDate(x.awal) : '<span class="text-muted small">belum</span>') + '</td>' +
        '<td data-label="Catatan terakhir">' + (x.akhir ? fmtDate(x.akhir) : '-') + '</td><td data-label="Catatan" class="mono">' + x.n + '</td><td data-label="Indikator" class="mono">' + x.ind + '</td>' +
        '<td data-label="Membaik">' + (x.naik ? '<b class="text-success"><i class="bi bi-arrow-up-right"></i> ' + x.naik + '</b>' : '<span class="text-muted">0</span>') + '</td>' +
        '<td data-label="Menurun">' + (x.turun ? '<b class="text-danger"><i class="bi bi-arrow-down-right"></i> ' + x.turun + '</b>' : '<span class="text-muted">0</span>') + '</td>' +
        '<td data-label="Aspek" class="small">' + esc(x.aspek || '-') + '</td></tr>').join('') + '</tbody></table></div></div>'
      : emptyState('bi-people', 'Belum ada atlet', 'Tidak ada atlet pada cabor ini.'));
}

(function panduan210() {
  if (typeof PANDUAN23 === 'undefined') return;
  const L = [['Pusat Unduhan Data', 'Menu <b>Pusat Unduhan Data</b> (atau kartu di <b>Laporan</b>) → pilih periode & cabor → centang jenis data → <b>Excel (1 berkas)</b> atau <b>PDF</b>. Bisa juga per jenis dengan tombol Excel/PDF di sampingnya.'],
    ['Kondisi & Progres per cabor', '<b>Kondisi & Progres Atlet</b> → saring <b>cabor</b> → <b>Rekap per cabor</b> untuk melihat semua atlet; tombol <b>Excel</b>/<b>PDF</b> mengunduh atlet yang dibuka atau semua atlet di cabor itu.']];
  UND_PERAN.forEach(k => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(L); });
})();
// ════════════════════════════════════════════════════════════════════════════
// v2.11.0 — (1) Foto acuan presensi: Super Admin & Tim Monitoring bisa menyetujui, reset, dan mengingatkan
//           (2) Rekap cedera otomatis dari pemeriksaan dokter, sesi terapi, dan pelaksanaan instruksi + pindai pemeriksaan lama
//           (3) Psikolog: impor massal hasil tes (PPI, RESTQ-Sport, tes buatan sendiri) + opsi Kondisi Awal
// ════════════════════════════════════════════════════════════════════════════
const V211 = () => (V2().v211 || { kap: {} });
App.f211 = App.f211 || { fa: null, faF: { tab: 'PERLU', peran: '', cabor: '', q: '' }, faPilih: {}, pindai: null, pindaiPilih: {}, psi: null };

// <cdTebak> — fungsi murni, disalin apa adanya ke frontend oleh build26.py (satu sumber aturan)
const CD_BAGIAN_KATA = [
  ['Kepala/leher', /\b(kepala|leher|neck|cervical|servikal|cranial|kranial|concussion|gegar otak|wajah|hidung|mata)\b/i],
  ['Bahu', /\b(bahu|shoulder|rotator\s*cuff|deltoid|supraspinatus|infraspinatus|teres|glenohumeral|ac\s*joint|akromioklavikular|impingement|labrum)\b/i],
  ['Punggung atas', /\b(punggung atas|upper[\s-]*(mid[\s-]*)?back|thorac\w*|thorak\w*|torakal|periscapular|scapula\w*|skapula|rhomboid|trapz|trapezius)\b/i],
  ['Siku', /\b(siku|elbow|epicondyl\w*|epikondil\w*|olecranon)\b/i],
  ['Pergelangan tangan', /\b(pergelangan tangan|wrist|carpal|tfcc|ecu|de\s*quervain|radiocarpal)\b/i],
  ['Lengan bawah', /\b(lengan bawah|forearm|lower arm|antebrachi\w*|pronator|supinator|flexor communis)\b/i],
  ['Lengan atas', /\b(lengan atas|upper arm|biceps brachii|triceps|humerus)\b/i],
  ['Tangan/jari', /\b(tangan|jari tangan|manus|finger|thumb|ibu jari|metacarpal\w*|mcp|pip joint|palmar)\b/i],
  ['Dada/rusuk', /\b(dada|rusuk|iga|costa\w*|chest|rib|ribs|pectoral\w*|pec\s*(major|minor)|sternum)\b/i],
  ['Perut', /\b(perut|abdomen|abdominal|rectus abdominis|oblique)\b/i],
  ['Punggung bawah', /\b(punggung bawah|pinggang|lumbal|lumbar|lumbosacral|low back|lbp|hnp|sciatica|ischialgia|ql|quadratus lumborum|sakral|sacral|si joint)\b/i],
  ['Panggul/hip', /\b(panggul|hip|coxa|pelvis|pelvic|glute\w*|bokong|psoas|iliopsoas|piriformis|proximal femur|trochanter\w*)\b/i],
  ['Selangkangan', /\b(selangkangan|groin|adductor|adduktor|add\s*(magnus|longus)|gracilis|inguinal|pubalgia)\b/i],
  ['Paha belakang', /\b(paha belakang|hamstring\w*|semi\s*tm|semitendinosus|semimembranosus|biceps femoris)\b/i],
  ['Paha depan', /\b(paha depan|paha|quadricep\w*|kuadrisep|quads?|vastus|rectus femoris|thigh)\b/i],
  ['Lutut', /\b(lutut|knee|genu|patella\w*|pfps|patellofemoral|menisk\w*|menisc\w*|acl|pcl|mcl|lcl|plica|jumper'?s? knee|pes anserine|hoffa|popliteus|it band|itb)\b/i],
  ['Tulang kering', /\b(tulang kering|shin\s*splints?|tibia\w*|lower leg|medial tibial stress|mtss|tibialis)\b/i],
  ['Betis', /\b(betis|calf|gastroc\w*|soleus|achilles)\b/i],
  ['Pergelangan kaki', /\b(pergelangan kaki|ankle|engkel|atfl|ptfl|cfl|talofibular|deltoid complex|syndesmos\w*|peroneus|peroneal|retrocalcaneal)\b/i],
  ['Kaki/jari kaki', /\b(kaki|telapak kaki|jari kaki|pedis|foot|toe|toes|hallucis|hallux|mtp|metatars\w*|plantar|calcaneus|tumit|heel|great toe)\b/i]
];
const CD_JENIS_KATA = [
  ['Fraktur', /\b(fraktur|fracture|patah|retak tulang|stress fraktur)\b/i],
  ['Dislokasi/subluksasi', /\b(dislokasi|dislocation|subluksasi|subluxation|lepas sendi)\b/i],
  ['Cedera kepala/gegar otak', /\b(concussion|gegar otak|cedera kepala|commotio)\b/i],
  ['Sprain ligamen', /\b(sprain|keseleo|terkilir|ligamen\w*|ligament\w*|instability|instabilitas|atfl|ptfl|acl|mcl|lcl|pcl|acl-r)\b/i],
  ['Strain otot', /\b(strain|otot tertarik|tegang otot|muscle tear|robekan otot)\b/i],
  ['Kontusio/memar', /\b(kontusio|contusio\w*|memar|lebam|hematom\w*|bruise|bone bruise|benturan)\b/i],
  ['Tendinopati', /\b(tendin\w*|tendon\w*|tenosynovitis|tenosinovitis|epicondylitis|epikondilitis|jumper'?s? knee|fasciitis|fasiitis)\b/i],
  ['Kram otot', /\b(kram|cramp|spasme?|spasm)\b/i],
  ['Luka/laserasi', /\b(luka|laserasi|lacerat\w*|vulnus|abrasi|lecet|ve)\b/i],
  ['Nyeri punggung', /\b(lbp|low back pain|nyeri punggung|nyeri pinggang|back pain|sciatica|ischialgia|hnp)\b/i]
];
const CD_UMUM_KATA = /\b(cedera|injury|injuries|trauma|nyeri|sakit|pain|overuse|syndrome|sindrom|bursitis|impingement|tightness|snapping|post op|pasca operasi|rehabilitasi|ngilu|bengkak|swelling|edema|tear|robek|lesi|lesion|susp|pfps|patellofemoral|shin\s*splints?|mtss|medial tibial stress|tfcc|plica|hoffa)\b/i;
const CD_BAGIAN_KETAT = { 'Perut': 1, 'Kepala/leher': 1, 'Dada/rusuk': 1 };   // keluhan umum (sakit kepala, nyeri perut) bukan cedera kecuali ada kata jenis cedera
const CD_BUKAN_KATA = /\b(ispa|influenza|flu|demam|febris|batuk|pilek|faringitis|tonsilitis|gastritis|gerd|dispepsia|diare|gingg?ivitis|karies|anemia|hipertensi|asma|dermatitis|alergi|konjungtivitis|vertigo|migrain|sakit kepala|cephalgia|insomnia|common cold)\b/i;
function cdTebak_(teks, jenisPeriksa) {
  const T = String(teks || '').replace(/['’]s\b/gi, 's').replace(/\s+/g, ' ').trim();
  const out = { cedera: false, yakin: '', BagianTubuh: '', Sisi: '-', Jenis: '', Tingkat: 'RINGAN', Konteks: 'LATIHAN', Mekanisme: 'LAINNYA' };
  if (!T) return out;
  const pertama = (daftar, s) => { let best = null, pos = 1e9; daftar.forEach(d => { const m = d[1].exec(s); if (m && m.index < pos) { pos = m.index; best = d[0]; } }); return best; };
  const periksaCedera = /cedera|rehabilitasi/i.test(String(jenisPeriksa || ''));
  const segmen = T.split(/\s*[,;+]\s*|\s+(?:dan|serta)\s+(?=[A-Za-z])/).filter(x => x.trim());
  let pilih = null;
  for (const s of segmen.concat([T])) {
    const bag = pertama(CD_BAGIAN_KATA, s), jen = pertama(CD_JENIS_KATA, s), umum = CD_UMUM_KATA.test(s) && !(bag && CD_BAGIAN_KETAT[bag] && !(bag === 'Kepala/leher' && /\b(leher|neck|cervical|servikal)\b/i.test(s)));
    if (!jen && CD_BUKAN_KATA.test(s)) continue;
    if (jen === 'Nyeri punggung' || jen === 'Cedera kepala/gegar otak') { pilih = { s: s, bag: bag || (jen === 'Nyeri punggung' ? 'Punggung bawah' : 'Kepala/leher'), jen: jen }; break; }
    if (bag && (jen || umum || periksaCedera)) { pilih = { s: s, bag: bag, jen: jen || 'Lainnya' }; break; }
    if (jen) { pilih = { s: s, bag: 'Lainnya', jen: jen }; break; }
  }
  if (!pilih) {
    if (CD_BUKAN_KATA.test(T) || !periksaCedera) return out;
    pilih = { s: T, bag: pertama(CD_BAGIAN_KATA, T) || 'Lainnya', jen: pertama(CD_JENIS_KATA, T) || 'Lainnya' };
  }
  const s = pilih.s;
  out.cedera = true;
  out.yakin = pilih.jen !== 'Lainnya' && pilih.bag !== 'Lainnya' ? 'tinggi' : 'sedang';
  out.BagianTubuh = pilih.bag; out.Jenis = pilih.jen;
  out.Sisi = /\b(ds|bilateral|kedua(nya)? sisi|both)\b/i.test(s) ? 'KEDUANYA' : /\b(dx|dextra|dekstra|kanan|right|d)\b|\(d\)/i.test(s) ? 'KANAN' :
    /\b(sin|sinistra|kiri|left|s)\b|\(s\)/i.test(s) ? 'KIRI' : '-';
  out.Tingkat = /\b(grade\s*(3|iii)|derajat\s*(3|iii)|total|rupture?|ruptur|complete|komplit|fraktur|fracture|patah|dislokasi|dislocation|post op|pasca operasi|acl-r|berat|severe)\b/i.test(T) ? 'BERAT' :
    /\b(grade\s*(2|ii)|derajat\s*(2|ii)|partial|parsial|sedang|moderate|tear|robek)\b/i.test(T) ? 'SEDANG' : 'RINGAN';
  out.Konteks = /\b(pertandingan|bertanding|tanding|kompetisi|match|lomba|kejuaraan|turnamen|game)\b/i.test(T) ? 'PERTANDINGAN' : 'LATIHAN';
  out.Mekanisme = /\b(overuse|berulang|kronis|chronic|stress|pfps|shin\s*splints?|mtss|tendin\w*|fasciitis|bursitis|impingement|epicondylitis|syndrome|sindrom)\b/i.test(s) ? 'OVERUSE' :
    /\b(kontusio|contusio\w*|contusion|memar|benturan|terbentur|tabrakan|kontak|ditendang|jatuh|collision|tackle|dislokasi|fraktur|fracture|concussion)\b/i.test(s) ? 'KONTAK' :
    /\b(sprain|strain|terkilir|keseleo|landing|mendarat|twist\w*|memutar|terpelintir|tear)\b/i.test(s) ? 'NON_KONTAK' : 'LAINNYA';
  return out;
}
// </cdTebak>

(function pasang211() {
  const FA = M('fotoAcuan', 'bi-person-bounding-box', 'Foto Acuan Presensi');
  ['SUPERADMIN', 'MONITORING'].forEach(r => sisipMenu(r, 'monitor', [FA]));
  sisipMenu('PSIKOLOG', 'psiTes', [M('psiImpor', 'bi-cloud-arrow-up', 'Impor Hasil Tes')]);
  SEC_MOD.fotoAcuan = 'mod.presensi';
  SEC_MOD.psiImpor = 'mod.psikologi';
  RENDERERS.fotoAcuan = renderFotoAcuan;
  RENDERERS.psiImpor = renderPsiImpor;
  if (typeof FA_DESK !== 'undefined') Object.assign(FA_DESK, {
    fotoAcuan: 'Setujui, reset, dan ingatkan foto acuan (wajah) presensi setiap akun',
    psiImpor: 'Impor banyak hasil PPI, RESTQ, atau tes buatan sendiri sekaligus dari Excel'
  });
  const _badge = window.navBadgeV2;
  window.navBadgeV2 = function (sec) {
    if (sec === 'fotoAcuan' && V211().kap.fotoAcuan) return Number(V211().wajahMenunggu) || 0;
    return _badge(sec);
  };
  const _pp = window.presPill;
  window.presPill = function (s) { return s === 'DIRESET' ? pill('p-warn', 'bi-arrow-counterclockwise', 'Direset admin') : _pp(s); };
})();

// ═══════════════════════════════════════════════ 1. FOTO ACUAN PRESENSI
const FA211_TAB = [['PERLU', 'Perlu tindakan'], ['MENUNGGU', 'Menunggu persetujuan'], ['BELUM', 'Belum / direset'], ['AKTIF', 'Aktif'], ['SEMUA', 'Semua']];
function fa211Cocok(a, tab) {
  if (tab === 'SEMUA') return true;
  if (tab === 'AKTIF') return a.Status === 'AKTIF';
  if (tab === 'MENUNGGU') return !!a.IDMenunggu;
  if (tab === 'BELUM') return ['BELUM', 'DITOLAK', 'DIRESET'].indexOf(a.Status) > -1;
  return !!a.IDMenunggu || a.Status !== 'AKTIF';
}
function fa211Muat(paksa) {
  if (App.f211.fa && !paksa) return Promise.resolve(App.f211.fa);
  return apiT('getFotoAcuan').then(r => {
    App.f211.fa = r.data;
    if (V2().v211) V2().v211.wajahMenunggu = r.data.akun.filter(a => a.IDMenunggu).length;
    return r.data;
  });
}
function renderFotoAcuan(el) {
  const head = pageHead('Presensi', 'Foto Acuan Presensi', 'Foto acuan (wajah) dipakai untuk mencocokkan swafoto saat presensi. Setujui foto baru, reset foto yang bermasalah agar pengguna merekam ulang, dan ingatkan yang belum merekam.',
    '<button class="btn btn-outline-x" onclick="App.f211.fa=null;renderSection(\'fotoAcuan\')"><i class="bi bi-arrow-clockwise"></i> Muat ulang</button>');
  const d = App.f211.fa;
  if (!d) {
    el.innerHTML = head + skeleton(4);
    fa211Muat().then(() => { if (App.section === 'fotoAcuan') renderSection('fotoAcuan'); }).catch(e => { el.innerHTML = head + emptyState('bi-wifi-off', 'Gagal memuat', e.message); });
    return;
  }
  const f = App.f211.faF, A = d.akun, P = App.f211.faPilih;
  const L = A.filter(a => fa211Cocok(a, f.tab) && (!f.peran || a.Peran === f.peran) && (!f.cabor || a.Cabor === f.cabor) && (!f.q || a.Nama.toLowerCase().indexOf(f.q.toLowerCase()) > -1));
  Object.keys(P).forEach(k => { if (!L.some(a => a.ID === k)) delete P[k]; });
  const nPilih = Object.keys(P).length, belum = A.filter(a => ['BELUM', 'DITOLAK', 'DIRESET'].indexOf(a.Status) > -1);
  const belumL = L.filter(a => ['BELUM', 'DITOLAK', 'DIRESET'].indexOf(a.Status) > -1);
  const peran = Array.from(new Set(A.map(a => a.Peran))).sort((x, y) => k27Peran(x).localeCompare(k27Peran(y))), cabor = Array.from(new Set(A.map(a => a.Cabor).filter(x => x))).sort();
  const hitung = t => A.filter(a => fa211Cocok(a, t)).length;
  el.innerHTML = head + (d.wajahAktif ? '' : '<div class="notice notice-info mb-3"><i class="bi bi-info-circle"></i><div>Verifikasi wajah saat presensi sedang <b>nonaktif</b> (Pengaturan → Fitur). Foto acuan tetap bisa dikelola dan berlaku saat fitur dinyalakan kembali.</div></div>') +
    '<div class="row g-3 mb-3">' + k27Kpi('Foto acuan aktif', k27Angka(A.filter(a => a.Status === 'AKTIF').length), '#15803D', 'bi-person-check', 'dari ' + k27Angka(A.length) + ' akun') +
    k27Kpi('Menunggu persetujuan', k27Angka(A.filter(a => a.IDMenunggu).length), '#D97706', 'bi-hourglass-split', '') +
    k27Kpi('Belum / ditolak / direset', k27Angka(belum.length), '#DC2626', 'bi-person-x', '') +
    k27Kpi('Sudah diingatkan', k27Angka(belum.filter(a => a.Ingat).length), '#1D4ED8', 'bi-bell', 'dari yang belum') + '</div>' +
    '<div class="card-x">' + k27Tabs('fotoAcuan', FA211_TAB.map(t => [t[0], t[1], hitung(t[0])]), f.tab).replace(/App\.k27\.tab\.fotoAcuan=/g, 'App.f211.faF.tab=') + '<div class="card-pad">' +
    '<div class="d-flex flex-wrap gap-2 mb-3"><input class="form-control" style="max-width:240px" type="search" placeholder="Cari nama" aria-label="Cari nama" value="' + esc(f.q) + '" oninput="App.f211.faF.q=this.value;clearTimeout(App.f211.tq);App.f211.tq=setTimeout(()=>renderSection(\'fotoAcuan\'),250)">' +
    '<select class="form-select" style="max-width:190px" aria-label="Peran" onchange="App.f211.faF.peran=this.value;renderSection(\'fotoAcuan\')"><option value="">Semua peran</option>' + peran.map(p => '<option value="' + p + '" ' + (f.peran === p ? 'selected' : '') + '>' + esc(k27Peran(p)) + '</option>').join('') + '</select>' +
    (cabor.length > 1 ? '<select class="form-select" style="max-width:170px" aria-label="Cabor" onchange="App.f211.faF.cabor=this.value;renderSection(\'fotoAcuan\')"><option value="">Semua cabor</option>' + cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' : '') +
    (belumL.length ? '<button class="btn btn-navy ms-auto" onclick="fa211Ingatkan(' + JSON.stringify(belumL.map(a => a.ID)).replace(/"/g, '&quot;') + ')"><i class="bi bi-bell"></i> Ingatkan semua yang belum (' + belumL.length + ')</button>' : '') + '</div>' +
    (nPilih ? '<div class="fa-bar mb-3"><b>' + nPilih + ' akun dipilih</b><span class="grow"></span><button class="btn btn-sm btn-navy" onclick="fa211Ingatkan(Object.keys(App.f211.faPilih))"><i class="bi bi-bell"></i> Ingatkan</button>' +
      '<button class="btn btn-sm btn-outline-danger" onclick="fa211Reset(Object.keys(App.f211.faPilih))"><i class="bi bi-arrow-counterclockwise"></i> Reset foto acuan</button><button class="btn btn-sm btn-ghost" onclick="App.f211.faPilih={};renderSection(\'fotoAcuan\')">Batal pilih</button></div>' : '') +
    (L.length ? '<div class="table-wrap"><table class="table-x stack fa-tabel"><thead><tr><th style="width:34px"><input type="checkbox" class="form-check-input" aria-label="Pilih semua" ' + (nPilih && nPilih === L.length ? 'checked' : '') +
      ' onchange="fa211PilihSemua(this.checked)"></th><th>Nama</th><th>Foto acuan</th><th>Pengingat</th><th class="text-end">Tindakan</th></tr></thead><tbody>' + L.map(fa211Baris).join('') + '</tbody></table></div>'
      : emptyState('bi-person-bounding-box', f.tab === 'PERLU' ? 'Semua beres' : 'Tidak ada akun', f.tab === 'PERLU' ? 'Semua akun sudah punya foto acuan aktif dan tidak ada yang menunggu persetujuan.' : 'Ubah filter untuk melihat akun lain.')) + '</div></div>';
}
function fa211Baris(a) {
  const P = App.f211.faPilih;
  let st = presPill(a.Status === 'BELUM' ? 'BELUM' : a.Status);
  let ket = a.Status === 'AKTIF' ? 'sejak ' + fmtDate(String(a.TglAktif).substring(0, 10)) : a.Status === 'BELUM' ? (a.LastLogin ? 'masuk terakhir ' + fmtDate(String(a.LastLogin).substring(0, 10)) : 'belum pernah masuk') :
    (a.Catatan ? esc(a.Catatan) : '') + (a.Oleh ? ' · ' + esc(a.Oleh) : '') + (a.TglUbah ? ' · ' + fmtDate(String(a.TglUbah).substring(0, 10)) : '');
  if (a.IDMenunggu) { st += a.Status === 'AKTIF' ? ' ' + pill('p-warn', 'bi-hourglass-split', 'Pengganti menunggu') : ''; ket = 'dikirim ' + fmtDate(String(a.TglKirim).substring(0, 10)) + (a.Kualitas ? ' · kualitas ' + esc(a.Kualitas) : '') + (a.Status === 'AKTIF' ? ' · ' + ket : ''); }
  const ig = a.Ingat ? '<span class="small">' + a.Ingat.n + '× · ' + fmtDate(String(a.Ingat.t).substring(0, 10)) + '</span><div class="small text-muted">' + esc(a.Ingat.o || '') + '</div>' : '<span class="small text-muted">—</span>';
  let aksi = '';
  if (a.IDMenunggu) aksi += '<button class="btn btn-sm btn-navy" onclick="fa211Tinjau(\'' + a.ID + '\')"><i class="bi bi-patch-check"></i> Tinjau & setujui</button>';
  else if (a.Status === 'AKTIF') aksi += '<button class="btn btn-sm btn-outline-x" onclick="fa211Lihat(\'' + a.ID + '\')"><i class="bi bi-image"></i> Lihat</button>';
  if (a.Status === 'AKTIF' || a.IDMenunggu) aksi += '<button class="btn btn-sm btn-outline-danger" onclick="fa211Reset([\'' + a.ID + '\'])"><i class="bi bi-arrow-counterclockwise"></i> Reset</button>';
  if (['BELUM', 'DITOLAK', 'DIRESET'].indexOf(a.Status) > -1 && !a.IDMenunggu) aksi += '<button class="btn btn-sm btn-outline-x" onclick="fa211Ingatkan([\'' + a.ID + '\'])"><i class="bi bi-bell"></i> Ingatkan</button>';
  return '<tr><td><input type="checkbox" class="form-check-input" aria-label="Pilih ' + esc(a.Nama) + '" ' + (P[a.ID] ? 'checked' : '') + ' onchange="fa211Pilih(\'' + a.ID + '\',this.checked)"></td>' +
    '<td><b>' + esc(a.Nama) + '</b><div class="small text-muted">' + esc(k27Peran(a.Peran)) + (a.Cabor ? ' · ' + esc(a.Cabor) : '') + '</div></td><td>' + st + '<div class="small text-muted">' + ket + '</div></td><td>' + ig + '</td>' +
    '<td class="text-end"><div class="d-flex flex-wrap gap-1 justify-content-end">' + aksi + '</div></td></tr>';
}
function fa211Pilih(id, on) { if (on) App.f211.faPilih[id] = 1; else delete App.f211.faPilih[id]; renderSection('fotoAcuan'); }
function fa211PilihSemua(on) {
  const d = App.f211.fa, f = App.f211.faF;
  App.f211.faPilih = {};
  if (on) d.akun.filter(a => fa211Cocok(a, f.tab) && (!f.peran || a.Peran === f.peran) && (!f.cabor || a.Cabor === f.cabor) && (!f.q || a.Nama.toLowerCase().indexOf(f.q.toLowerCase()) > -1)).forEach(a => App.f211.faPilih[a.ID] = 1);
  renderSection('fotoAcuan');
}
function fa211Cari(id) { return ((App.f211.fa || {}).akun || []).find(a => a.ID === id); }
function fa211Foto(kotak, idWajah, cap) {
  apiT('getFotoBukti', 'WAJAH', '', idWajah).then(r => { const b = $(kotak); if (b) b.innerHTML = '<img src="' + r.data.url + '" alt="' + esc(cap) + '"><span class="cap">' + esc(cap) + '</span>'; })
    .catch(e => { const b = $(kotak); if (b) b.innerHTML = '<span class="cap">' + esc(cap) + '</span><small class="p-3 text-center">' + esc(e.message) + '</small>'; });
}
function fa211Lihat(id) {
  const a = fa211Cari(id); if (!a) return;
  openModal('Foto acuan · ' + a.Nama, '<div class="photo-pair"><div class="photo-frame" id="faAktif"><span class="cap">Memuat…</span></div></div><p class="small text-muted mt-2 mb-0">Aktif sejak ' + fmtDate(String(a.TglAktif).substring(0, 10)) + (a.Sumber === 'ADMIN' ? ' · didaftarkan admin' : ' · rekam mandiri') + '.</p>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Tutup</button><button class="btn btn-outline-danger" onclick="closeModal();fa211Reset([\'' + a.ID + '\'])"><i class="bi bi-arrow-counterclockwise"></i> Reset</button>');
  fa211Foto('#faAktif', a.IDAktif, 'Foto acuan aktif');
}
function fa211Tinjau(id) {
  const a = fa211Cari(id); if (!a || !a.IDMenunggu) return;
  openModal('Tinjau foto acuan · ' + a.Nama, '<div class="small text-muted mb-2">' + esc(k27Peran(a.Peran)) + (a.Cabor ? ' · ' + esc(a.Cabor) : '') + ' · dikirim ' + fmtDateTime(a.TglKirim) + '</div>' +
    '<div class="photo-pair mb-3"><div class="photo-frame" id="faBaru"><span class="cap">Memuat…</span></div><div class="gauge" style="--v:' + (Number(a.Kualitas) || 0) + '"><b>' + esc(a.Kualitas || '—') + '</b></div>' +
    '<div class="photo-frame" id="faLama"><span class="cap">Acuan lama</span><small class="p-3 text-center">' + (a.IDAktif ? 'Memuat…' : 'Belum ada acuan') + '</small></div></div>' +
    '<p class="small text-muted">Pastikan foto menampilkan wajah orang yang benar, jelas, dan menghadap depan. Bila disetujui, acuan lama diganti.</p>' +
    '<label class="form-label" for="faCatat">Catatan keputusan</label><textarea class="form-control" id="faCatat" rows="2" maxlength="300" placeholder="Wajib diisi bila ditolak"></textarea>',
    '<button class="btn btn-outline-x" style="color:#B91C1C" id="faTolak"><i class="bi bi-x-octagon"></i> Tolak</button><button class="btn btn-success-x" id="faSetuju"><i class="bi bi-patch-check"></i> Setujui</button>', 'lg');
  fa211Foto('#faBaru', a.IDMenunggu, 'Foto baru');
  if (a.IDAktif) fa211Foto('#faLama', a.IDAktif, 'Acuan lama');
  const putus = (ok, b) => {
    const note = $('#faCatat').value.trim();
    if (!ok && note.length < 3) return markInvalid($('#faCatat'), 'Alasan penolakan wajib diisi.');
    btnBusy(b, true, 'Menyimpan…');
    apiT('putuskanWajah', a.IDMenunggu, ok, note).then(r => {
      closeModal(); showToast(ok ? 'Disetujui' : 'Ditolak', r.message, ok ? 'success' : 'info');
      fa211Muat(true).then(() => { renderNavigation(); if (App.section === 'fotoAcuan') renderSection('fotoAcuan'); });
    }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
  $('#faSetuju').onclick = function () { putus(true, this); };
  $('#faTolak').onclick = function () { putus(false, this); };
}
function fa211Reset(ids) {
  const d = App.f211.fa, L = ids.map(fa211Cari).filter(a => a && (a.Status === 'AKTIF' || a.IDMenunggu));
  if (!L.length) return showToast('Tidak ada yang direset', 'Akun terpilih belum punya foto acuan aktif. Gunakan "Ingatkan".', 'info');
  openModal('Reset foto acuan', '<p class="small mb-2">' + (L.length === 1 ? 'Foto acuan <b>' + esc(L[0].Nama) + '</b>' : '<b>' + L.length + ' foto acuan</b>') + ' akan dinonaktifkan. Pengguna diminta merekam ulang saat membuka aplikasi; sampai itu, presensinya ditandai untuk ditinjau.</p>' +
    (L.length > 1 ? '<div class="small text-muted mb-2">' + L.slice(0, 8).map(a => esc(a.Nama)).join(', ') + (L.length > 8 ? ' dan ' + (L.length - 8) + ' lainnya' : '') + '</div>' : '') +
    '<label class="form-label" for="faAlasan">Alasan <span class="req">*</span></label><select class="form-select mb-2" onchange="if(this.value)$(\'#faAlasan\').value=this.value"><option value="">— pilih alasan cepat —</option>' +
    ['Foto buram / gelap', 'Wajah tidak menghadap depan', 'Bukan foto orang yang bersangkutan', 'Penampilan berubah (rambut, kacamata, berat badan)', 'Skor wajah presensi sering di bawah ambang'].map(x => '<option>' + esc(x) + '</option>').join('') + '</select>' +
    '<input class="form-control" id="faAlasan" maxlength="300" placeholder="Tulis alasan">' +
    (d.email ? '<label class="form-check mt-2"><input class="form-check-input" type="checkbox" id="faKabari" checked> <span class="form-check-label small">Kirim email pemberitahuan ke pengguna</span></label>' : ''),
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-danger" id="faResetOk"><i class="bi bi-arrow-counterclockwise"></i> Reset ' + (L.length > 1 ? L.length + ' foto' : 'foto acuan') + '</button>');
  $('#faResetOk').onclick = function () {
    const al = $('#faAlasan').value.trim();
    if (al.length < 3) return markInvalid($('#faAlasan'), 'Tulis alasan reset.');
    btnBusy(this, true, 'Mereset…');
    apiT('resetFotoAcuan', L.map(a => a.ID), al, !!($('#faKabari') && $('#faKabari').checked)).then(r => {
      closeModal(); showToast('Foto acuan direset', r.message, 'success'); App.f211.faPilih = {};
      fa211Muat(true).then(() => { renderNavigation(); if (App.section === 'fotoAcuan') renderSection('fotoAcuan'); });
    }).catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
function fa211Ingatkan(ids) {
  const d = App.f211.fa, L = ids.map(fa211Cari).filter(a => a && ['BELUM', 'DITOLAK', 'DIRESET'].indexOf(a.Status) > -1 && !a.IDMenunggu);
  if (!L.length) return showToast('Tidak ada yang diingatkan', 'Akun terpilih sudah punya foto acuan aktif atau sedang menunggu persetujuan.', 'info');
  openModal('Ingatkan rekam foto acuan', '<p class="small mb-2">Pengingat dikirim ke <b>' + L.length + ' akun</b>' + (d.email ? ' lewat email dan' : '') + ' tampil sebagai pemberitahuan saat pengguna membuka aplikasi.</p>' +
    (L.length > 1 ? '<div class="small text-muted mb-2">' + L.slice(0, 8).map(a => esc(a.Nama)).join(', ') + (L.length > 8 ? ' dan ' + (L.length - 8) + ' lainnya' : '') + '</div>' : '') +
    '<label class="form-label" for="faPesan">Pesan tambahan <span class="text-muted small">(opsional)</span></label><input class="form-control" id="faPesan" maxlength="300" placeholder="mis. Paling lambat Jumat sebelum latihan pagi">',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-navy" id="faIngatOk"><i class="bi bi-bell"></i> Kirim pengingat</button>');
  $('#faIngatOk').onclick = function () {
    btnBusy(this, true, 'Mengirim…');
    apiT('ingatkanFotoAcuan', L.map(a => a.ID), $('#faPesan').value.trim()).then(r => {
      closeModal(); showToast('Pengingat terkirim', r.message, 'success'); App.f211.faPilih = {};
      fa211Muat(true).then(() => { if (App.section === 'fotoAcuan') renderSection('fotoAcuan'); });
    }).catch(e => { btnBusy(this, false); showToast('Gagal', e.message, 'danger'); });
  };
}
// ── sisi pengguna: pemberitahuan reset/pengingat saat membuka aplikasi & di halaman Presensi
function wj211Info() {
  const w = V211().wajah, st = V2().wajahSaya;
  if (!w || !subOk('sub.wajah') || st === 'AKTIF' || st === 'MENUNGGU') return null;
  return { st: st, alasan: w.status === st ? w.alasan : '', pengingat: w.pengingat };
}
function wj211Pesan(i) {
  return i.st === 'DIRESET' ? 'Foto acuan presensi Anda <b>direset admin</b>' + (i.alasan ? ': <i>' + esc(i.alasan) + '</i>' : '') + '. Rekam ulang agar presensi Anda bisa dicocokkan kembali.'
    : i.st === 'DITOLAK' ? 'Foto acuan Anda <b>ditolak</b>' + (i.alasan ? ': <i>' + esc(i.alasan) + '</i>' : '') + '. Rekam ulang di tempat terang.'
      : 'Admin mengingatkan Anda untuk <b>merekam foto acuan presensi</b>. Rekam sekali saja; 3 foto diambil otomatis.';
}
function wj211Popup() {
  const i = wj211Info();
  if (!i || !i.pengingat || App.section === 'presensi') return;
  const kunci = 'wjIngat_' + App.user.ID;
  if (store.get(kunci, '') === i.pengingat.t) return;
  store.set(kunci, i.pengingat.t);
  openModal('Foto acuan presensi', '<div class="d-flex gap-3 align-items-start"><span class="lay-ic" style="--c:#D97706"><i class="bi bi-person-bounding-box"></i></span><div><p class="mb-2">' + wj211Pesan(i) + '</p>' +
    (i.pengingat.p && i.st !== 'DIRESET' ? '<div class="small mb-2">Pesan admin: <i>' + esc(i.pengingat.p) + '</i></div>' : '') +
    '<ul class="small mb-0"><li>Tempat terang, cahaya dari depan.</li><li>Tanpa masker, topi, atau kacamata gelap.</li><li>Pegang HP setinggi mata, wajah memenuhi oval.</li></ul></div></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Nanti</button><button class="btn btn-navy" onclick="closeModal();navigateTo(\'presensi\')"><i class="bi bi-camera"></i> Rekam sekarang</button>');
}
(function pasangPengguna211() {
  const _rs = window.renderSection;
  window.renderSection = function (sec) {
    const h = _rs.apply(this, arguments);
    try {
      if (sec === 'presensi') {
        const i = wj211Info(), el = document.getElementById('section-presensi');
        if (i && (i.alasan || i.pengingat) && el && !el.querySelector('.wj211-notice'))
          el.insertAdjacentHTML('afterbegin', '<div class="notice notice-amber wj211-notice mb-3"><i class="bi bi-person-bounding-box"></i><div>' + wj211Pesan(i) + (i.pengingat && i.pengingat.p && i.st !== 'DIRESET' ? '<div class="small mt-1">Pesan admin: <i>' + esc(i.pengingat.p) + '</i></div>' : '') + '</div></div>');
      } else if (!App.f211.popupCek && App.data && App.data.v2) { App.f211.popupCek = 1; setTimeout(wj211Popup, 900); }
    } catch (e) { console.warn('wj211', e); }
    return h;
  };
})();

// ═══════════════════════════════════════════════ 2. CEDERA OTOMATIS DARI PEMERIKSAAN
const CD211_FASE_AWAL = { 'Cedera Akut': 'AKUT', 'Kontrol Rehabilitasi': 'REHABILITASI' };
function cd211Aktif(idAtlet) { return (V27().cedera || []).filter(c => c.IDAtlet === idAtlet && c.Status !== 'SEMBUH').sort((a, b) => String(b.TanggalCedera).localeCompare(String(a.TanggalCedera))); }
function cd211DenganRef(ref) { return (V27().cedera || []).find(c => parseJSON(c.Penanganan, []).some(p => p && p.ref === ref)) || null; }
function cd211Upsert(c) {
  if (!c || !V2().v27) return;
  const L = V2().v27.cedera || (V2().v27.cedera = []), i = L.findIndex(x => x.ID === c.ID);
  if (i > -1) L[i] = c; else L.unshift(c);
}
function cd211Opt(arr, cur, lbl) { return arr.map(x => '<option value="' + esc(x) + '" ' + (cur === x ? 'selected' : '') + '>' + esc(lbl ? lbl[x] || x : x) + '</option>').join(''); }
const CD211_LBL = { sisi: { '-': 'Tidak berlaku', KIRI: 'Kiri', KANAN: 'Kanan', KEDUANYA: 'Keduanya' }, tingkat: { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' },
  konteks: { LATIHAN: 'Latihan', PERTANDINGAN: 'Pertandingan', LAINNYA: 'Lainnya' }, mek: { NON_KONTAK: 'Non-kontak', KONTAK: 'Kontak/benturan', OVERUSE: 'Overuse (berulang)', LAINNYA: 'Lainnya' } };
// ── blok "Cedera" di form pemeriksaan (SOAP)
function cd211SoapBlok() {
  const K = V27().cederaKonst;
  return '<div class="form-section mb-4 cd211" id="cdBlok"><div class="form-section-title"><i class="bi bi-bandaid text-danger"></i> Rekap Cedera <span class="pill p-mute">otomatis</span><span class="ms-auto small fw-normal text-muted" id="cdTebakInfo"></span></div>' +
    '<div class="seg-x cd211-mode mb-2" role="radiogroup" id="cdMode"></div><div id="cdIsi"></div>' +
    '<div class="form-text"><i class="bi bi-info-circle"></i> Terisi otomatis dari keluhan & diagnosis — periksa sebelum menyimpan. Saat disimpan, pemeriksaan ini langsung masuk <b>Rekap Cedera</b>; sesi fisioterapi berikutnya tercatat sebagai treatment.</div></div>';
}
function cd211SoapIsi(st) {
  const K = V27().cederaKonst, aktif = cd211Aktif(st.idAtlet), mode = $('#cdMode'), isi = $('#cdIsi');
  if (!mode || !isi) return;
  const pil = [['', 'Bukan cedera']].concat(aktif.map(c => ['L:' + c.ID, 'Lanjutan: ' + c.Jenis + ' · ' + c.BagianTubuh])).concat([['BARU', 'Cedera baru']]);
  const nilai = st.mode === 'LANJUT' ? 'L:' + st.IDCedera : st.mode === 'BARU' ? 'BARU' : '';
  mode.innerHTML = pil.map(p => '<button type="button" role="radio" aria-checked="' + (nilai === p[0]) + '" class="' + (nilai === p[0] ? 'active' : '') + '" data-v="' + esc(p[0]) + '">' + esc(p[1]) + '</button>').join('');
  $$('button', mode).forEach(b => b.onclick = () => { st.manual = true; const v = b.dataset.v; st.mode = v === 'BARU' ? 'BARU' : v ? 'LANJUT' : ''; st.IDCedera = v.indexOf('L:') === 0 ? v.substring(2) : ''; cd211SoapIsi(st); cd211Simpan(); });
  if (st.mode === 'BARU') {
    isi.innerHTML = '<div class="row g-2"><div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdTgl">Tanggal cedera</label><input type="date" class="form-control form-control-sm" id="cdTgl" max="' + todayISO() + '" value="' + esc(st.TanggalCedera || '') + '"></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdBag">Bagian tubuh</label><select class="form-select form-select-sm" id="cdBag">' + cd211Opt(K.bagian, st.BagianTubuh) + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdSisi">Sisi</label><select class="form-select form-select-sm" id="cdSisi">' + cd211Opt(['-', 'KIRI', 'KANAN', 'KEDUANYA'], st.Sisi, CD211_LBL.sisi) + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdJenis">Jenis cedera</label><select class="form-select form-select-sm" id="cdJenis">' + cd211Opt(K.jenis, st.Jenis) + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdTingkat">Tingkat</label><select class="form-select form-select-sm" id="cdTingkat">' + cd211Opt(['RINGAN', 'SEDANG', 'BERAT'], st.Tingkat, CD211_LBL.tingkat) + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdFase">Fase</label><select class="form-select form-select-sm" id="cdFase">' + cd211Opt(K.fase, st.Fase || 'AKUT', K.faseLabel) + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdKonteks">Terjadi saat</label><select class="form-select form-select-sm" id="cdKonteks">' + cd211Opt(['LATIHAN', 'PERTANDINGAN', 'LAINNYA'], st.Konteks, CD211_LBL.konteks) + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdMek">Mekanisme</label><select class="form-select form-select-sm" id="cdMek">' + cd211Opt(['NON_KONTAK', 'KONTAK', 'OVERUSE', 'LAINNYA'], st.Mekanisme, CD211_LBL.mek) + '</select></div>' +
      '<div class="col-12 col-md-4"><label class="form-label small mb-1" for="cdKembali">Perkiraan kembali latihan</label><input type="date" class="form-control form-control-sm" id="cdKembali" value="' + esc(st.PerkiraanKembali || '') + '"></div></div>';
  } else if (st.mode === 'LANJUT') {
    const c = aktif.find(x => x.ID === st.IDCedera) || {};
    isi.innerHTML = '<div class="small mb-2">' + esc(c.Jenis || '') + ' · ' + esc(c.BagianTubuh || '') + ' sejak ' + fmtDate(c.TanggalCedera) + ' · fase sekarang ' + k27Fase(c.Fase) + '</div>' +
      '<div class="row g-2"><div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdFase">Fase setelah pemeriksaan</label><select class="form-select form-select-sm" id="cdFase"><option value="">Tetap (' + esc((K.faseLabel || {})[c.Fase] || c.Fase || '') + ')</option>' +
      K.fase.filter(x => x !== c.Fase).map(x => '<option value="' + x + '" ' + (st.Fase === x ? 'selected' : '') + '>' + esc(K.faseLabel[x]) + '</option>').join('') + '</select></div>' +
      '<div class="col-6 col-md-4"><label class="form-label small mb-1" for="cdKembali">Perkiraan kembali</label><input type="date" class="form-control form-control-sm" id="cdKembali" value="' + esc(st.PerkiraanKembali || c.PerkiraanKembali || '') + '"></div></div>';
  } else isi.innerHTML = '';
  $$('input,select', isi).forEach(x => x.addEventListener('change', () => { st.manual = true; cd211Baca(st); cd211Simpan(); }));
}
function cd211Baca(st) {
  const v = id => ($('#' + id) || {}).value;
  if (st.mode === 'BARU') Object.assign(st, { TanggalCedera: v('cdTgl'), BagianTubuh: v('cdBag'), Sisi: v('cdSisi'), Jenis: v('cdJenis'), Tingkat: v('cdTingkat'), Fase: v('cdFase'), Konteks: v('cdKonteks'), Mekanisme: v('cdMek'), PerkiraanKembali: v('cdKembali') });
  else if (st.mode === 'LANJUT') Object.assign(st, { Fase: v('cdFase') || '', PerkiraanKembali: v('cdKembali') || '' });
}
function cd211Simpan() { const f = $('#soapForm'); if (f) f.dispatchEvent(new Event('change')); }
/** Tebak ulang dari isi form selama dokter belum mengubah blok cedera secara manual. */
function cd211SoapTebak(st) {
  const f = $('#soapForm'); if (!f) return;
  const idAtlet = ($('#soapAtlet') || {}).value || '';
  if (idAtlet !== st.idAtlet) { st.idAtlet = idAtlet; if (st.mode === 'LANJUT' && !cd211Aktif(idAtlet).some(c => c.ID === st.IDCedera)) { st.mode = ''; st.manual = false; } }
  const teks = [f.Asesmen && f.Asesmen.value, f.Subjektif && f.Subjektif.value, f.Objektif && f.Objektif.value].filter(x => x).join(' ; ');
  const t = cdTebak_(teks, f.JenisPemeriksaan ? f.JenisPemeriksaan.value : '');
  const info = $('#cdTebakInfo');
  if (info) info.innerHTML = t.cedera ? '<i class="bi bi-magic"></i> Terdeteksi: ' + esc(t.Jenis) + ' · ' + esc(t.BagianTubuh) + (t.Sisi !== '-' ? ' ' + esc(CD211_LBL.sisi[t.Sisi].toLowerCase()) : '') : teks ? 'Tidak terdeteksi cedera' : '';
  if (!st.manual && !st.terkunci) {
    if (t.cedera) {
      const aktif = cd211Aktif(idAtlet), sama = aktif.find(c => c.BagianTubuh === t.BagianTubuh);
      if (sama) Object.assign(st, { mode: 'LANJUT', IDCedera: sama.ID, Fase: '' });
      else Object.assign(st, { mode: 'BARU', IDCedera: '', TanggalCedera: (f.Tanggal || {}).value || todayISO(), BagianTubuh: t.BagianTubuh, Sisi: t.Sisi, Jenis: t.Jenis, Tingkat: t.Tingkat,
        Konteks: t.Konteks, Mekanisme: t.Mekanisme, Fase: CD211_FASE_AWAL[(f.JenisPemeriksaan || {}).value] || 'AKUT' });
    } else Object.assign(st, { mode: '', IDCedera: '' });
  }
  cd211SoapIsi(st);
}
(function pasangSoap211() {
  const _render = window.renderSoap;
  window.renderSoap = function (el) {
    _render(el);
    const f = $('#soapForm'), anchor = f && f.querySelector('.status-pick');
    if (!f || !anchor || !V27().cederaKonst || !(V27().cederaKonst.bagian || []).length || !V27().kap.cederaTulis) return;
    const e = App.ui.editSoap || {}, cur = e.soapId ? byId('soap', e.soapId) : null;
    const draft = cur ? null : store.get('draftSoap_' + App.user.ID + '_' + (e.soapId || e.atletId || 'baru'), null);
    anchor.closest('.mb-3').insertAdjacentHTML('beforebegin', cd211SoapBlok());
    const st = { idAtlet: ($('#soapAtlet') || {}).value || '', manual: false, terkunci: false, mode: '' };
    const lama = cur ? cd211DenganRef('SOAP:' + cur.ID) : null;
    if (lama) Object.assign(st, lama.Status !== 'SEMBUH' && parseJSON(lama.Penanganan, [])[0] && parseJSON(lama.Penanganan, [])[0].ref === 'SOAP:' + cur.ID
      ? { mode: 'BARU', TanggalCedera: lama.TanggalCedera, BagianTubuh: lama.BagianTubuh, Sisi: lama.Sisi, Jenis: lama.Jenis, Tingkat: lama.Tingkat, Konteks: lama.Konteks, Mekanisme: lama.Mekanisme, Fase: lama.Fase, PerkiraanKembali: lama.PerkiraanKembali }
      : { mode: 'LANJUT', IDCedera: lama.ID }, { manual: true, terkunci: true });
    else if (cur) Object.assign(st, { manual: true, terkunci: true });   // pemeriksaan lama tanpa cedera: jangan menebak diam-diam
    if (draft && draft.Cedera && draft.Cedera.mode !== undefined) {
      Object.assign(st, draft.Cedera, { manual: !!draft.Cedera.manual });
      if (st.mode === 'BARU' && cd211Aktif(st.idAtlet).some(c => c.BagianTubuh === st.BagianTubuh)) st.manual = false;   // cedera itu sudah tercatat → tebak ulang (lanjutan)
    }
    App.f211.soapSt = st;
    cd211SoapTebak(st);
    let t = 0;
    const tebak = () => { clearTimeout(t); t = setTimeout(() => cd211SoapTebak(st), 350); };
    ['Asesmen', 'Subjektif', 'Objektif'].forEach(n => f[n] && f[n].addEventListener('input', tebak));
    if (f.JenisPemeriksaan) f.JenisPemeriksaan.addEventListener('change', tebak);
    const sel = $('#soapAtlet'); if (sel && sel.tagName === 'SELECT') sel.addEventListener('change', tebak);
  };
  RENDERERS.soap = window.renderSoap;
  const _collect = window.collectSoap;
  window.collectSoap = function () {
    const fd = _collect.apply(this, arguments), st = App.f211.soapSt;
    if (st && $('#cdBlok')) {
      cd211Baca(st);
      fd.Cedera = st.mode === 'BARU' ? { mode: 'BARU', TanggalCedera: st.TanggalCedera, BagianTubuh: st.BagianTubuh, Sisi: st.Sisi, Jenis: st.Jenis, Tingkat: st.Tingkat, Fase: st.Fase, Konteks: st.Konteks, Mekanisme: st.Mekanisme, PerkiraanKembali: st.PerkiraanKembali, manual: st.manual }
        : st.mode === 'LANJUT' ? { mode: 'LANJUT', IDCedera: st.IDCedera, Fase: st.Fase, PerkiraanKembali: st.PerkiraanKembali, manual: st.manual } : { mode: '', manual: st.manual };
    }
    return fd;
  };
})();
// ── sesi terapi: pilih cedera yang ditangani
(function pasangTerapi211() {
  const _render = window.renderTerapi;
  window.renderTerapi = function (el) {
    _render(el);
    const sel = $('#terAtlet'), f = $('#terapiForm');
    if (!sel || !f || !V27().kap.cederaTangani) return;
    const e = App.ui.editTerapi || {}, cur = e.terapiId ? byId('terapi', e.terapiId) : null;
    const lama = cur ? cd211DenganRef('TERAPI:' + cur.ID) : null;
    const wadah = sel.closest('.col-12');
    if (!wadah) return;
    wadah.insertAdjacentHTML('afterend', '<div class="col-12" id="terCedWrap"></div>');
    const isi = () => {
      const w = $('#terCedWrap'); if (!w) return;
      const aktif = cd211Aktif(sel.value);
      if (!sel.value || (!aktif.length && !lama)) { w.innerHTML = ''; return; }
      let def = lama ? lama.ID : '';
      if (!lama && !cur) {
        if (aktif.length === 1 && is('FISIOTERAPIS')) def = aktif[0].ID;
        else {
          const label = $$('#bmEditor .bm-part.on').map(x => x.getAttribute('aria-label') || x.dataset.label || '').join(' ');
          const t = label ? cdTebak_(label + ' nyeri', '') : null, m = t && t.cedera ? aktif.find(c => c.BagianTubuh === t.BagianTubuh) : null;
          def = m ? m.ID : '';
        }
      }
      const pil = aktif.concat(lama && !aktif.some(c => c.ID === lama.ID) ? [lama] : []);
      w.innerHTML = '<label class="form-label" for="terCedera"><i class="bi bi-bandaid text-danger"></i> Penanganan untuk cedera</label><select class="form-select" id="terCedera"><option value="">Tidak terkait cedera</option>' +
        pil.map(c => '<option value="' + c.ID + '" ' + (def === c.ID ? 'selected' : '') + '>' + esc(c.Jenis + ' · ' + c.BagianTubuh + (c.Sisi && c.Sisi !== '-' ? ' ' + c.Sisi.toLowerCase() : '') + ' (sejak ' + fmtDate(c.TanggalCedera) + ')') + '</option>').join('') +
        '</select><div class="form-text">Sesi ini otomatis tercatat sebagai treatment di Rekap Cedera.</div>';
    };
    isi();
    sel.addEventListener('change', isi);
    const bm = $('#bmEditor'); if (bm) bm.addEventListener('click', () => { if (!lama && !cur && $('#terCedera') && !$('#terCedera').dataset.ubah) setTimeout(isi, 50); });
    f.addEventListener('change', ev => { if (ev.target && ev.target.id === 'terCedera') ev.target.dataset.ubah = 1; });
  };
  RENDERERS.terapi = window.renderTerapi;
  const _collect = window.collectTerapi;
  window.collectTerapi = function () {
    const d = _collect.apply(this, arguments), s = $('#terCedera');
    if (s) d.IDCedera = s.value;
    return d;
  };
})();
// ── draf form tidak boleh tersimpan ulang setelah dikirim (simpan-draf tertunda bisa jalan sesudah draf dihapus)
(function pasangDraf211() {
  if (typeof store === 'undefined' || !store.set) return;
  const _set = store.set.bind(store);
  store.set = function (k, v) {
    if (/^draft(Soap|Terapi)_/.test(String(k)) && App.ui && App.ui.dirty === false) return;
    return _set(k, v);
  };
})();
// ── simpan pemeriksaan/sesi → perbarui daftar cedera di perangkat
(function pasangOptimistic211() {
  const _opt = window.optimistic;
  window.optimistic = function (o) {
    if (o && (o.call === 'saveSoap' || o.call === 'saveTerapi')) {
      const mapAsli = o.map;
      o.map = res => {
        let r = res;
        if (o.call === 'saveSoap' && res.data && res.data.cedera) cd211Upsert(res.data.cedera);
        if (o.call === 'saveTerapi' && res.data && res.data._cedera) { cd211Upsert(res.data._cedera); r = Object.assign({}, res, { data: Object.assign({}, res.data) }); delete r.data._cedera; }
        return mapAsli ? mapAsli(r) : r.data;
      };
    }
    return _opt.apply(this, arguments);
  };
})();
// ── halaman Rekap Cedera: tab "Usulan dari pemeriksaan" + penanda tautan otomatis
(function pasangCedera211() {
  const _kartu = window.k27CederaKartu;
  window.k27CederaKartu = function (c) {
    const h = _kartu(c), pen = parseJSON(c.Penanganan, []);
    const nS = pen.filter(p => p && /^SOAP:/.test(p.ref || '')).length, nT = pen.filter(p => p && /^(TERAPI|INSTR):/.test(p.ref || '')).length;
    if (!nS && !nT) return h;
    return h.replace('<details class="mt-2">', '<div class="small text-muted mt-1"><i class="bi bi-link-45deg"></i> Tercatat otomatis: ' + (nS ? nS + ' pemeriksaan dokter' : '') + (nS && nT ? ' · ' : '') + (nT ? nT + ' sesi terapi' : '') + '</div><details class="mt-2">');
  };
  const _render = window.renderCedera;
  window.renderCedera = function (el) {
    _render(el);
    if (!V211().kap.cederaPindai || is('ATLET')) return;
    const tabs = el.querySelector('.tabs-x'), aktif = App.k27.tab.cedera === 'pindai';
    if (tabs) tabs.insertAdjacentHTML('beforeend', '<button role="tab" aria-selected="' + aktif + '" class="' + (aktif ? 'active' : '') + '" onclick="App.k27.tab.cedera=\'pindai\';renderSection(\'cedera\')">Usulan dari pemeriksaan' +
      (App.f211.pindai ? ' <span class="badge-x">' + App.f211.pindai.grup.length + '</span>' : '') + '</button>');
    if (aktif && el.lastElementChild) el.lastElementChild.outerHTML = '<div id="cdPindaiBox">' + cd211PindaiHTML() + '</div>';
  };
  RENDERERS.cedera = window.renderCedera;
})();
function cd211PindaiHTML() {
  const P = App.f211.pindai, K = V27().cederaKonst, pil = App.f211.pindaiPilih;
  const atas = '<div class="card-x card-pad mb-3"><div class="d-flex flex-wrap gap-2 align-items-end"><div class="grow min-w-0" style="min-width:220px"><b>Pindai pemeriksaan yang belum masuk rekap</b>' +
    '<div class="small text-muted">Membaca diagnosis & keluhan semua pemeriksaan dokter (termasuk rekam medis lama hasil impor), lalu mengusulkan data cedera beserta sesi fisioterapinya. <b>Belum ada yang disimpan</b> sampai Anda menekan Simpan.</div></div>' +
    '<div><label class="form-label small mb-1" for="cdpDari">Dari</label><input type="date" class="form-control form-control-sm" id="cdpDari" value="' + esc((P && P.dari) || '') + '"></div>' +
    '<div><label class="form-label small mb-1" for="cdpSampai">Sampai</label><input type="date" class="form-control form-control-sm" id="cdpSampai" value="' + esc((P && P.sampai) || '') + '"></div>' +
    '<button class="btn btn-navy" onclick="cd211Pindai(this)"><i class="bi bi-search"></i> ' + (P ? 'Pindai ulang' : 'Pindai pemeriksaan') + '</button></div></div>';
  if (!P) return atas;
  if (!P.grup.length) return atas + emptyState('bi-check2-circle', 'Tidak ada usulan', P.dipindai + ' pemeriksaan dipindai; semuanya sudah masuk rekap cedera atau bukan cedera (' + P.bukanCedera + ').');
  const n = Object.keys(pil).length;
  return atas + '<div class="fa-bar mb-3"><b>' + P.grup.length + ' usulan cedera</b><span class="small text-muted">dari ' + P.dipindai + ' pemeriksaan · ' + P.bukanCedera + ' bukan cedera</span><span class="grow"></span>' +
    '<button class="btn btn-sm btn-ghost" onclick="cd211PilihSemua(\'semua\')">Pilih semua</button><button class="btn btn-sm btn-ghost" onclick="cd211PilihSemua(\'yakin\')">Hanya yang yakin</button>' +
    '<button class="btn btn-sm btn-ghost" onclick="cd211PilihSemua(\'\')">Kosongkan</button><button class="btn btn-sm btn-red" ' + (n ? '' : 'disabled') + ' onclick="cd211PindaiSimpan(this)"><i class="bi bi-box-arrow-in-down"></i> Simpan ' + n + ' ke rekap</button></div>' +
    '<div class="d-grid gap-2">' + P.grup.map((g, i) => {
      const sel = (k, arr, lbl) => '<select class="form-select form-select-sm" aria-label="' + k + '" onchange="App.f211.pindai.grup[' + i + '].' + k + '=this.value">' + cd211Opt(arr, g[k], lbl) + '</select>';
      return '<div class="card-x card-pad cd211-usul' + (pil[g.kunci] ? ' on' : '') + '"><div class="d-flex gap-2 align-items-start"><input type="checkbox" class="form-check-input mt-1" aria-label="Pilih usulan ' + esc(g.NamaAtlet) + '" ' + (pil[g.kunci] ? 'checked' : '') +
        ' onchange="cd211Pilih(\'' + g.kunci + '\',this.checked)"><div class="grow min-w-0"><div class="d-flex flex-wrap gap-2 align-items-center"><b>' + esc(g.NamaAtlet) + '</b><span class="small text-muted">' + esc(g.Cabor) + '</span>' +
        (g.yakin === 'tinggi' ? pill('p-ok', 'bi-check2', 'Yakin') : pill('p-warn', 'bi-question-circle', 'Periksa')) + (g.lama ? pill('p-info', 'bi-clock-history', 'Data aplikasi lama') : '') +
        (g.IDCedera ? pill('p-info', 'bi-link-45deg', 'Lanjutan: ' + g.CederaLabel) : '') + '</div>' +
        '<div class="small text-muted mb-2">' + fmtDate(g.awal) + (g.akhir !== g.awal ? ' – ' + fmtDate(g.akhir) : '') + ' · ' + g.soap.length + ' pemeriksaan' + (g.sesi ? ' · ' + g.sesi + ' sesi fisioterapi' : '') + '</div>' +
        (g.IDCedera ? '' : '<div class="row g-2 mb-2"><div class="col-6 col-md-3">' + sel('BagianTubuh', K.bagian) + '</div><div class="col-6 col-md-3">' + sel('Jenis', K.jenis) + '</div><div class="col-4 col-md-2">' +
          sel('Sisi', ['-', 'KIRI', 'KANAN', 'KEDUANYA'], CD211_LBL.sisi) + '</div><div class="col-4 col-md-2">' + sel('Tingkat', ['RINGAN', 'SEDANG', 'BERAT'], CD211_LBL.tingkat) + '</div><div class="col-4 col-md-2">' + sel('Fase', K.fase, K.faseLabel) + '</div></div>') +
        '<details><summary class="small fw-semibold">Pemeriksaan (' + g.soap.length + ')</summary><ul class="small mb-0 mt-1">' + g.soap.map(s => '<li>' + fmtDate(s.Tanggal) + ' · ' + esc(s.Asesmen) + (s.Dokter ? ' <span class="text-muted">— ' + esc(s.Dokter) + '</span>' : '') + '</li>').join('') + '</ul></details>' +
        '</div></div></div>';
    }).join('') + '</div>' + (P.terpotong ? '<p class="small text-muted mt-2">Ditampilkan 600 usulan terbaru. Simpan dulu, lalu pindai ulang untuk sisanya.</p>' : '');
}
function cd211Pindai(btn) {
  const dari = ($('#cdpDari') || {}).value || '', sampai = ($('#cdpSampai') || {}).value || '';
  btnBusy(btn, true, 'Memindai…');
  apiT('cdPindaiPemeriksaan', { dari: dari, sampai: sampai }).then(r => {
    App.f211.pindai = Object.assign(r.data, { dari: dari, sampai: sampai });
    App.f211.pindaiPilih = {};
    r.data.grup.filter(g => g.yakin === 'tinggi').forEach(g => App.f211.pindaiPilih[g.kunci] = 1);
    renderSection('cedera');
  }).catch(e => { btnBusy(btn, false); showToast('Gagal memindai', e.message, 'danger'); });
}
function cd211Pilih(k, on) { if (on) App.f211.pindaiPilih[k] = 1; else delete App.f211.pindaiPilih[k]; const b = $('#cdPindaiBox'); if (b) b.innerHTML = cd211PindaiHTML(); }
function cd211PilihSemua(m) {
  App.f211.pindaiPilih = {};
  (App.f211.pindai.grup || []).forEach(g => { if (m === 'semua' || (m === 'yakin' && g.yakin === 'tinggi')) App.f211.pindaiPilih[g.kunci] = 1; });
  const b = $('#cdPindaiBox'); if (b) b.innerHTML = cd211PindaiHTML();
}
function cd211PindaiSimpan(btn) {
  const P = App.f211.pindai, items = P.grup.filter(g => App.f211.pindaiPilih[g.kunci]).map(g => ({ IDAtlet: g.IDAtlet, soapIds: g.soap.map(s => s.ID), IDCedera: g.IDCedera,
    BagianTubuh: g.BagianTubuh, Jenis: g.Jenis, Sisi: g.Sisi, Tingkat: g.Tingkat, Konteks: g.Konteks, Mekanisme: g.Mekanisme, Fase: g.Fase }));
  if (!items.length) return;
  btnBusy(btn, true, 'Menyimpan…');
  apiT('cdPindaiSimpan', items).then(r => {
    showToast('Rekap cedera diperbarui', r.message, 'success');
    const sudah = {}; items.forEach(it => it.soapIds.forEach(id => sudah[id] = 1));
    P.grup = P.grup.filter(g => !g.soap.some(s => sudah[s.ID]));
    App.f211.pindaiPilih = {};
    refreshData(false);
    renderSection('cedera');
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}

// ═══════════════════════════════════════════════ 3. IMPOR HASIL TES PSIKOLOGI
const PSI211 = () => App.f211.psi || (App.f211.psi = { jenis: '', idTes: '', mode: '', info: null, opsi: { tanggal: todayISO(), awal: true, akses: 'TERBATAS', arah: 'NAIK', kunci: false, cabor: '' }, berkas: null, baris: null, pratinjau: null, hasil: null });
function psi211Norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); }
function psi211Kunci(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function renderPsiImpor(el) {
  const S = PSI211(), v26 = V2().v26 || {}, tes = ((v26.psi || {}).kelola || []).filter(t => Number(t.JumlahSoal) > 0);
  const langkah = (no, judul, isi, aktif) => '<div class="im29-langkah' + (aktif ? '' : ' redup') + '"><div class="im29-no">' + no + '</div><div class="grow min-w-0"><h3 class="card-title-x mb-1" style="font-size:16px">' + judul + '</h3>' + isi + '</div></div>';
  const kartu = (jenis, id, judul, sub) => { const on = S.jenis === jenis && (jenis !== 'TES' || S.idTes === id);
    return '<button class="psi211-tes' + (on ? ' on' : '') + '" onclick="psi211PilihTes(\'' + jenis + '\',\'' + (id || '') + '\')"><b>' + esc(judul) + '</b><small>' + esc(sub) + '</small></button>'; };
  const s1 = '<div class="psi211-grid">' + kartu('PPI', '', 'PPI', 'Psychological Performance Inventory · 7 komponen') + kartu('RESTQ', '', 'RESTQ-Sport', 'Recovery-Stress · 19 skala') +
    tes.map(t => kartu('TES', t.ID, t.Judul, (t.JumlahSoal || 0) + ' soal · tes buatan psikolog')).join('') + '</div>' +
    (tes.length ? '' : '<div class="small text-muted mt-2">Tes buatan sendiri muncul di sini setelah dibuat di menu <b>Tes Psikologi Dinamis</b>.</div>');
  const I = S.info, siap1 = !!I;
  let s2 = '';
  if (siap1) {
    const mode = (k, judul, sub) => '<label class="und-pil"><input type="radio" name="psiMode" value="' + k + '" ' + (S.mode === k ? 'checked' : '') + ' onchange="PSI211().mode=this.value;PSI211().baris=null;PSI211().pratinjau=null;renderSection(\'psiImpor\')"> <span><b>' + judul + '</b> <small class="text-muted">' + sub + '</small></span></label>';
    s2 = '<div class="d-flex flex-wrap gap-2 mb-3">' + (S.jenis === 'TES' ? mode('SOAL', 'Jawaban per soal', 'skor dihitung otomatis') + mode('TOTAL', 'Skor total saja', 'bila hanya punya nilai akhir')
      : mode('SKALA', 'Skor per skala', S.jenis === 'PPI' ? '7 komponen, 6–30' : '19 skala, 0–6') + mode('BUTIR', 'Jawaban per butir', (I.butir || []).length + ' butir, 1–5 · skor dihitung otomatis')) + '</div>' +
      (S.jenis !== 'TES' && S.mode === 'BUTIR' && I.terpetakan < (I.butir || []).length - 1 ? '<div class="notice notice-amber small mb-3"><i class="bi bi-exclamation-triangle"></i><div>Baru ' + I.terpetakan + ' dari ' + I.butir.length + ' butir ' + S.jenis + ' yang dipetakan ke skala (menu Asesmen → Bank Item). Butir tanpa skala tidak ikut dihitung — gunakan <b>Skor per skala</b> bila pemetaan belum lengkap.</div></div>' : '') +
      '<div class="row g-2"><div class="col-sm-4"><label class="form-label small mb-1" for="psiTgl">Tanggal tes (bila kolom tanggal kosong)</label><input type="date" class="form-control form-control-sm" id="psiTgl" max="' + todayISO() + '" value="' + esc(S.opsi.tanggal) + '" onchange="PSI211().opsi.tanggal=this.value"></div>' +
      '<div class="col-sm-8 d-flex flex-column justify-content-end gap-1"><label class="form-check mb-0"><input class="form-check-input" type="checkbox" ' + (S.opsi.awal ? 'checked' : '') + ' onchange="PSI211().opsi.awal=this.checked;renderSection(\'psiImpor\')"> <span class="form-check-label small"><b>Jadikan Kondisi Awal</b> aspek Mental di Kondisi & Progres Atlet (atlet yang sudah punya kondisi awal dicatat sebagai progres)</span></label>' +
      (S.jenis !== 'TES' ? '<label class="form-check mb-0"><input class="form-check-input" type="checkbox" ' + (S.opsi.kunci ? 'checked' : '') + ' onchange="PSI211().opsi.kunci=this.checked"> <span class="form-check-label small">Langsung kunci (validasi) hasil — grafiknya tampil untuk atlet & pelatih</span></label>' : '') + '</div>' +
      (S.opsi.awal ? '<div class="col-sm-4"><label class="form-label small mb-1" for="psiAkses">Siapa yang melihat kondisi awal</label><select class="form-select form-select-sm" id="psiAkses" onchange="PSI211().opsi.akses=this.value"><option value="TERBATAS" ' + (S.opsi.akses === 'TERBATAS' ? 'selected' : '') + '>Terbatas: psikolog, dokter, admin</option><option value="UMUM" ' + (S.opsi.akses === 'UMUM' ? 'selected' : '') + '>Umum: juga pelatih & tim yang memantau</option></select></div>' +
        (S.jenis === 'TES' ? '<div class="col-sm-4"><label class="form-label small mb-1" for="psiArah">Arti skor</label><select class="form-select form-select-sm" id="psiArah" onchange="PSI211().opsi.arah=this.value"><option value="NAIK" ' + (S.opsi.arah === 'NAIK' ? 'selected' : '') + '>Makin tinggi makin baik</option><option value="TURUN" ' + (S.opsi.arah === 'TURUN' ? 'selected' : '') + '>Makin rendah makin baik</option></select></div>' : '') : '') + '</div>';
  }
  const siap2 = siap1 && !!S.mode;
  const cabor = siap1 ? Array.from(new Set(I.atlet.map(a => a.Cabor))).sort() : [];
  const s3 = siap2 ? '<p class="small text-muted mb-2">Template berisi daftar atlet (nama & cabor sudah terisi) dan kolom ' + (S.mode === 'SKALA' ? 'setiap skala' : S.mode === 'BUTIR' ? 'setiap butir' : S.mode === 'SOAL' ? 'setiap soal' : 'skor total') +
    '. Isi hanya atlet yang sudah dites; baris yang dibiarkan kosong dilewati. Lembar <b>Petunjuk</b> menjelaskan isian yang sah.</p><div class="d-flex flex-wrap gap-2"><select class="form-select" style="max-width:220px" aria-label="Cabor untuk template" onchange="PSI211().opsi.cabor=this.value"><option value="">Semua cabor</option>' +
    cabor.map(c => '<option ' + (S.opsi.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select><button class="btn btn-outline-x" onclick="psi211Template(this)"><i class="bi bi-file-earmark-arrow-down"></i> Unduh template Excel</button></div>' : '';
  const s4 = siap2 ? '<label class="btn btn-outline-x"><i class="bi bi-file-earmark-excel"></i> ' + (S.berkas ? 'Ganti berkas' : 'Pilih berkas .xlsx / .csv') + '<input type="file" accept=".xlsx,.xls,.csv" hidden onchange="psi211Berkas(this)"></label>' +
    (S.berkas ? ' <span class="small"><i class="bi bi-file-earmark-check text-success"></i> ' + esc(S.berkas.nama) + ' · ' + S.berkas.terisi + ' baris terisi' + (S.berkas.kosong ? ', ' + S.berkas.kosong + ' kosong dilewati' : '') + '</span>' : '') +
    (S.baris ? psi211TabelHTML() : '') : '';
  el.innerHTML = pageHead('Psikologi', 'Impor Hasil Tes', 'Masukkan banyak hasil tes yang sudah dilaksanakan (di kertas, Google Form, atau aplikasi lain) sekaligus dari Excel. Hasil yang sama tidak menjadi ganda bila diimpor ulang.') +
    (S.hasil ? '<div class="notice notice-ok mb-3"><i class="bi bi-check2-circle"></i><div><b>Impor selesai.</b> ' + esc(S.hasil.message) + ' <a href="javascript:void(0)" onclick="navigateTo(\'' + (S.jenis === 'TES' ? 'psiTes' : 'psikologi') + '\')">Lihat hasil</a>' + (S.opsi.awal ? ' · <a href="javascript:void(0)" onclick="navigateTo(\'progres\')">Kondisi & Progres</a>' : '') + '</div></div>' : '') +
    '<div class="card-x card-pad d-grid gap-3">' + langkah(1, 'Pilih tes', s1, true) + langkah(2, 'Isi yang Anda miliki & opsi', s2 || '<p class="small text-muted mb-0">Pilih tes terlebih dahulu.</p>', siap1) +
    langkah(3, 'Unduh template (opsional)', s3 || '<p class="small text-muted mb-0">Tersedia setelah memilih isian.</p>', siap2) + langkah(4, 'Unggah, cocokkan atlet, lalu impor', s4 || '<p class="small text-muted mb-0">Tersedia setelah memilih isian.</p>', siap2) + '</div>';
}
function psi211PilihTes(jenis, id) {
  const S = PSI211();
  if (S.jenis === jenis && S.idTes === (id || '') && S.info) return;
  Object.assign(S, { jenis: jenis, idTes: id || '', mode: jenis === 'TES' ? 'SOAL' : 'SKALA', info: null, berkas: null, baris: null, pratinjau: null, hasil: null });
  renderSection('psiImpor');
  apiT('psiImporInfo', jenis, id || '').then(r => { S.info = r.data; renderSection('psiImpor'); }).catch(e => { S.jenis = ''; showToast('Gagal', e.message, 'danger'); renderSection('psiImpor'); });
}
/** Kolom nilai sesuai tes & isian: [{k: kunci nilai, h: judul kolom}] */
function psi211Kolom() {
  const S = PSI211(), I = S.info;
  if (S.jenis === 'TES') return S.mode === 'TOTAL' ? [{ k: 'TOTAL', h: 'Skor Total' + (I.maks ? ' (0–' + I.maks + ')' : '') }] : I.soal.map(s => ({ k: s.ID, h: 'S' + s.no + ' · ' + s.teks.substring(0, 40) }));
  if (S.mode === 'BUTIR') return I.butir.map(b => ({ k: String(b.no), h: 'B' + b.no }));
  return I.skala.map(s => ({ k: s.code, h: s.code + ' · ' + s.label + ' (' + I.min + '–' + I.maks + ')' }));
}
function psi211KolomTambahan() { const S = PSI211(); return S.jenis === 'TES' ? ['Kategori', 'Interpretasi', 'Catatan'] : S.jenis === 'RESTQ' ? ['Interpretasi', 'Catatan'] : ['Catatan']; }
async function psi211Template(btn) {
  const S = PSI211(), I = S.info, kol = psi211Kolom(), tambah = psi211KolomTambahan();
  btnBusy(btn, true, 'Menyiapkan…');
  try {
    await loadScript(CDN.xlsx);
    const atl = I.atlet.filter(a => !S.opsi.cabor || a.Cabor === S.opsi.cabor).sort((a, b) => a.Cabor.localeCompare(b.Cabor) || a.Nama.localeCompare(b.Nama));
    const head = ['No', 'Nama Atlet', 'Cabor', 'Tanggal Tes'].concat(kol.map(k => k.h)).concat(tambah);
    const data = [head].concat(atl.map((a, i) => [i + 1, a.Nama, a.Cabor, ''].concat(kol.map(() => '')).concat(tambah.map(() => ''))));
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = head.map((h, i) => ({ wch: i === 1 ? 28 : i === 2 ? 14 : i === 3 ? 12 : Math.min(30, Math.max(6, String(h).length > 12 ? 14 : String(h).length + 2)) }));
    const pet = [['Petunjuk impor ' + (S.jenis === 'TES' ? I.tes.Judul : S.jenis)], [''],
      ['Tanggal Tes', 'Format 2026-12-15 atau 15/12/2026. Bila kosong, dipakai tanggal yang dipilih di aplikasi.'],
      ['Nama Atlet & Cabor', 'Biarkan seperti di template. Atlet lain boleh ditambahkan; nama dicocokkan dengan data atlet SI PPLM.'],
      ['Baris kosong', 'Baris tanpa nilai dilewati — isi hanya atlet yang sudah dites.'], ['']];
    if (S.jenis !== 'TES' && S.mode === 'SKALA') { pet.push(['Kolom', 'Isian sah: angka ' + I.min + '–' + I.maks + ' (boleh desimal untuk RESTQ)']); I.skala.forEach(s => pet.push([s.code, s.label + (s.dim ? ' · dimensi ' + s.dim : '')])); }
    else if (S.jenis !== 'TES') { pet.push(['Kolom', 'Isian sah: angka bulat 1–5 per butir. Skor skala dihitung otomatis dari pemetaan Bank Item.']); I.butir.forEach(b => pet.push(['B' + b.no, b.teks + (b.skala ? ' [' + b.skala + (b.r ? ', dibalik' : '') + ']' : ' [belum dipetakan]')])); }
    else if (S.mode === 'SOAL') { pet.push(['Kolom', 'Pilihan ganda: huruf (a, b, c…), nomor pilihan (1, 2, 3…), atau teks pilihan. Banyak jawaban: pisahkan dengan koma. Skala: angka sesuai rentang.']);
      I.soal.forEach(s => pet.push(['S' + s.no, s.teks + (s.Tipe === 'skala' ? ' [skala ' + s.min + '–' + s.max + ']' : s.opsi.length ? ' [' + s.opsi.map(o => o.k + ') ' + o.t).join('  ') + ']' : ' [' + s.Tipe + ']')])); }
    else pet.push(['Skor Total', 'Angka 0–' + (I.maks || '…') + '. Kategori & Interpretasi opsional.']);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    const ws2 = XLSX.utils.aoa_to_sheet(pet); ws2['!cols'] = [{ wch: 18 }, { wch: 110 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'Petunjuk');
    XLSX.writeFile(wb, ('Template_Impor_' + (S.jenis === 'TES' ? I.tes.Judul : S.jenis) + '_' + S.mode + (S.opsi.cabor ? '_' + S.opsi.cabor : '') + '.xlsx').replace(/[^\w.\-]+/g, '_'));
    showToast('Template diunduh', atl.length + ' atlet di template.', 'success');
  } catch (e) { showToast('Gagal membuat template', e.message, 'danger'); }
  btnBusy(btn, false);
}
async function psi211Berkas(input) {
  const S = PSI211(), file = input.files && input.files[0];
  if (!file) return;
  try {
    if (file.size > 10 * 1048576) throw new Error('Berkas lebih dari 10 MB.');
    await loadScript(CDN.xlsx);
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const nama = wb.SheetNames.find(n => psi211Kunci(n) === 'data') || wb.SheetNames[0];
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: '', raw: true });
    const hi = aoa.findIndex(r => r.some(c => /^nama/.test(psi211Kunci(c))));
    if (hi < 0) throw new Error('Kolom "Nama Atlet" tidak ditemukan. Gunakan template dari langkah 3.');
    const H = aoa[hi].map(String), kol = psi211Kolom(), peta = {};
    H.forEach((h, i) => {
      const k = psi211Kunci(h), t = String(h).trim();
      if (/^nama/.test(k)) peta.nama = i; else if (k === 'cabor' || k === 'cabangolahraga') peta.cabor = i;
      else if (/^(tanggal|tgl)/.test(k)) peta.tgl = i; else if (k === 'catatan') peta.catatan = i; else if (k === 'interpretasi') peta.interp = i; else if (k === 'kategori') peta.kat = i;
      else {
        const kode = t.split('·')[0].trim();
        const m = kol.find(c => c.h === t) || kol.find(c => psi211Kunci(c.h.split('·')[0]) === psi211Kunci(kode)) ||
          (S.mode === 'BUTIR' ? kol.find(c => c.k === (String(kode).match(/^(?:b|butir|no)?\s*(\d+)$/i) || [])[1]) : null) ||
          (S.mode === 'SKALA' ? kol.find(c => psi211Kunci(c.h.split('·')[1] || '').indexOf(psi211Kunci(t).replace(/\d+$/, '')) === 0 && psi211Kunci(t).length > 4) : null) ||
          (S.mode === 'TOTAL' && /^(skor|total|nilai)/.test(k) ? kol[0] : null);
        if (m) peta['v:' + m.k] = i;
      }
    });
    const nKol = Object.keys(peta).filter(k => k.indexOf('v:') === 0).length;
    if (!nKol) throw new Error('Tidak ada kolom nilai yang dikenali untuk isian "' + S.mode + '". Pastikan memakai template yang sesuai.');
    const baris = []; let kosong = 0;
    aoa.slice(hi + 1).forEach((r, j) => {
      const nm = String(r[peta.nama] || '').trim();
      const nilai = {}; let ada = false;
      kol.forEach(c => { const i = peta['v:' + c.k]; if (i === undefined) return; const v = r[i]; if (v !== '' && v !== null && v !== undefined) { nilai[c.k] = v; ada = true; } });
      if (!nm && !ada) return;
      if (!ada) { kosong++; return; }
      baris.push({ i: hi + j + 2, NamaBerkas: nm, CaborBerkas: peta.cabor !== undefined ? String(r[peta.cabor] || '').trim() : '', Tanggal: peta.tgl !== undefined ? im29Tgl(r[peta.tgl]) : '',
        nilai: nilai, Catatan: peta.catatan !== undefined ? String(r[peta.catatan] || '') : '', Interpretasi: peta.interp !== undefined ? String(r[peta.interp] || '') : '', Kategori: peta.kat !== undefined ? String(r[peta.kat] || '') : '' });
    });
    if (!baris.length) throw new Error('Tidak ada baris yang berisi nilai.' + (kosong ? ' ' + kosong + ' baris kosong dilewati.' : ''));
    psi211Cocokkan(baris);
    S.berkas = { nama: file.name, terisi: baris.length, kosong: kosong, kolom: nKol };
    S.baris = baris; S.pratinjau = null; S.hasil = null;
  } catch (e) { showToast('Berkas tidak bisa dibaca', e.message, 'danger'); }
  input.value = '';
  renderSection('psiImpor');
}
function psi211Mirip(a, b) {
  const big = s => { const o = {}; for (let i = 0; i < s.length - 1; i++) o[s.substr(i, 2)] = (o[s.substr(i, 2)] || 0) + 1; return o; };
  const A = big(a.replace(/ /g, '')), B = big(b.replace(/ /g, '')); let sama = 0, n = 0;
  Object.keys(A).forEach(k => { n += A[k]; if (B[k]) sama += Math.min(A[k], B[k]); }); Object.keys(B).forEach(k => n += B[k]);
  return n ? 2 * sama / n : 0;
}
function psi211Cocokkan(baris) {
  const atl = PSI211().info.atlet.map(a => Object.assign({ _n: psi211Norm(a.Nama), _c: psi211Norm(a.Cabor) }, a));
  baris.forEach(b => {
    const n = psi211Norm(b.NamaBerkas), c = psi211Norm(b.CaborBerkas);
    let cocok = atl.filter(a => a._n === n && (!c || a._c === c));
    if (!cocok.length) cocok = atl.filter(a => a._n === n);
    b.saran = '';
    if (cocok.length === 1) { b.IDAtlet = cocok[0].ID; b.cara = c && cocok[0]._c !== c ? 'CABOR' : 'PAS'; return; }
    b.IDAtlet = ''; b.cara = cocok.length > 1 ? 'GANDA' : 'TIDAK';
    const kandidat = (cocok.length ? cocok : atl).map(a => [a, psi211Mirip(a._n, n) + (c && a._c === c ? 0.05 : 0)]).sort((x, y) => y[1] - x[1]);
    if (kandidat[0] && kandidat[0][1] >= 0.72) b.saran = kandidat[0][0].ID;
  });
}
function psi211TabelHTML() {
  const S = PSI211(), atl = S.info.atlet.slice().sort((a, b) => a.Cabor.localeCompare(b.Cabor) || a.Nama.localeCompare(b.Nama)), P = S.pratinjau;
  const per = {}; (P ? P.baris : []).forEach(r => per[r.i] = r);
  const opsi = sel => '<option value="">— pilih atlet / lewati —</option>' + Array.from(new Set(atl.map(a => a.Cabor))).map(c => '<optgroup label="' + esc(c) + '">' +
    atl.filter(a => a.Cabor === c).map(a => '<option value="' + a.ID + '" ' + (sel === a.ID ? 'selected' : '') + '>' + esc(a.Nama) + '</option>').join('') + '</optgroup>').join('');
  const nPilih = S.baris.filter(b => b.IDAtlet).length, nSaran = S.baris.filter(b => !b.IDAtlet && b.saran).length;
  const st = b => { const r = per[b.i];
    if (r) return r.status === 'SIAP' ? pill('p-ok', 'bi-check2', 'Siap') + (r.pesan ? '<div class="small text-muted">' + esc(r.pesan) + '</div>' : '') : r.status === 'ADA' ? pill('p-info', 'bi-files', 'Sudah ada') + '<div class="small text-muted">' + esc(r.pesan) + '</div>'
      : pill('p-bad', 'bi-x-octagon', 'Galat') + '<div class="small text-danger">' + esc(r.pesan) + '</div>';
    return !b.IDAtlet ? pill('p-warn', 'bi-person-question', b.cara === 'GANDA' ? 'Nama ganda' : 'Pilih atlet') : b.cara === 'CABOR' ? pill('p-warn', 'bi-exclamation-circle', 'Cabor berbeda') : b.cara === 'MANUAL' ? pill('p-info', 'bi-hand-index', 'Dipilih manual') : pill('p-mute', 'bi-link-45deg', 'Cocok'); };
  return '<div class="fa-bar my-3"><b>' + S.baris.length + ' baris</b><span class="small text-muted">' + nPilih + ' tercocokkan' + (S.baris.length - nPilih ? ' · ' + (S.baris.length - nPilih) + ' belum' : '') + '</span><span class="grow"></span>' +
    (nSaran ? '<button class="btn btn-sm btn-ghost" onclick="psi211TerimaSaran()">Pakai ' + nSaran + ' saran nama mirip</button>' : '') +
    '<button class="btn btn-sm btn-navy" onclick="psi211Pratinjau(this)"><i class="bi bi-search"></i> Periksa</button>' +
    '<button class="btn btn-sm btn-red" ' + (P && P.ringkasan.siap ? '' : 'disabled') + ' onclick="psi211Jalankan(this)"><i class="bi bi-box-arrow-in-down"></i> Impor ' + (P ? P.ringkasan.siap : '') + ' hasil</button></div>' +
    (P ? '<div class="small mb-2">' + pill('p-ok', 'bi-check2', P.ringkasan.siap + ' siap') + ' ' + (P.ringkasan.ada ? pill('p-info', 'bi-files', P.ringkasan.ada + ' sudah ada') + ' ' : '') + (P.ringkasan.galat ? pill('p-bad', 'bi-x-octagon', P.ringkasan.galat + ' galat') : '') + '</div>' :
      '<div class="small text-muted mb-2">Tekan <b>Periksa</b> untuk menghitung skor dan memeriksa isian di server. Belum ada yang disimpan.</div>') +
    '<div class="table-wrap"><table class="table-x stack psi211-tabel"><thead><tr><th>Baris</th><th>Nama di berkas</th><th>Atlet SI PPLM</th><th>Tanggal</th><th>Nilai</th><th>Status</th></tr></thead><tbody>' +
    S.baris.map((b, j) => { const r = per[b.i];
      return '<tr><td>' + b.i + '</td><td><b>' + esc(b.NamaBerkas || '—') + '</b><div class="small text-muted">' + esc(b.CaborBerkas) + '</div></td><td><select class="form-select form-select-sm" aria-label="Atlet untuk baris ' + b.i + '" onchange="psi211Atlet(' + j + ',this.value)">' + opsi(b.IDAtlet) + '</select>' +
        (!b.IDAtlet && b.saran ? '<div class="small text-muted">Mirip: ' + esc((S.info.atlet.find(a => a.ID === b.saran) || {}).Nama || '') + '</div>' : '') + '</td><td>' + (b.Tanggal ? fmtDate(b.Tanggal) : '<span class="small text-muted">' + fmtDate(S.opsi.tanggal) + '*</span>') + '</td>' +
        '<td class="small">' + esc(r && r.ringkas ? r.ringkas : Object.keys(b.nilai).length + ' isian') + '</td><td>' + st(b) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    (S.baris.some(b => !b.Tanggal) ? '<div class="small text-muted mt-1">* tanggal kosong memakai tanggal tes di langkah 2.</div>' : '');
}
function psi211Atlet(j, id) { const b = PSI211().baris[j]; b.IDAtlet = id; b.cara = id ? 'MANUAL' : 'TIDAK'; PSI211().pratinjau = null; renderSection('psiImpor'); }
function psi211TerimaSaran() { PSI211().baris.forEach(b => { if (!b.IDAtlet && b.saran) { b.IDAtlet = b.saran; b.cara = 'MANUAL'; } }); PSI211().pratinjau = null; renderSection('psiImpor'); }
function psi211Paket() {
  const S = PSI211();
  return { jenis: S.jenis, idTes: S.idTes, mode: S.mode, tanggalDefault: S.opsi.tanggal, awal: !!S.opsi.awal, akses: S.opsi.akses, arahTes: S.opsi.arah, kunci: !!S.opsi.kunci,
    baris: S.baris.filter(b => b.IDAtlet).map(b => ({ i: b.i, IDAtlet: b.IDAtlet, Nama: b.NamaBerkas, Tanggal: b.Tanggal, nilai: b.nilai, Catatan: b.Catatan, Interpretasi: b.Interpretasi, Kategori: b.Kategori })) };
}
function psi211Pratinjau(btn) {
  const p = psi211Paket();
  if (!p.baris.length) return showToast('Pilih atlet', 'Belum ada baris yang tercocokkan dengan atlet SI PPLM.', 'warning');
  btnBusy(btn, true, 'Memeriksa…');
  apiT('psiImpor', p, false).then(r => { PSI211().pratinjau = r.data; renderSection('psiImpor'); }).catch(e => { btnBusy(btn, false); showToast('Gagal memeriksa', e.message, 'danger'); });
}
async function psi211Jalankan(btn) {
  const S = PSI211(), P = S.pratinjau;
  if (!(await confirmP('Impor ' + P.ringkasan.siap + ' hasil tes?', 'Hasil disimpan atas nama Anda sebagai psikolog' + (S.opsi.awal ? ' dan dicatat sebagai kondisi awal/progres aspek Mental' : '') + '. Baris yang sudah ada atau galat dilewati.', 'Impor'))) return;
  btnBusy(btn, true, 'Mengimpor…');
  apiT('psiImpor', psi211Paket(), true).then(r => {
    S.hasil = { message: r.message, data: r.data };
    S.pratinjau = r.data;
    showToast('Impor selesai', r.message, 'success');
    refreshData(false);
    renderSection('psiImpor');
  }).catch(e => { btnBusy(btn, false); showToast('Gagal mengimpor', e.message, 'danger'); });
}

(function panduan211() {
  if (typeof PANDUAN23 === 'undefined') return;
  const FA = [['Foto acuan presensi', 'Menu <b>Foto Acuan Presensi</b>: tab <b>Perlu tindakan</b> → <b>Tinjau & setujui</b> foto baru, <b>Reset</b> foto yang bermasalah (pengguna diminta merekam ulang), atau <b>Ingatkan</b> yang belum merekam (email + pemberitahuan di aplikasi). Centang beberapa nama untuk sekaligus.']];
  ['SUPERADMIN', 'MONITORING'].forEach(k => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(FA); });
  const CD = [['Cedera otomatis dari pemeriksaan', 'Di form <b>Pemeriksaan SOAP</b>, blok <b>Rekap Cedera</b> terisi otomatis dari keluhan & diagnosis (bagian tubuh, jenis, sisi). Periksa, lalu simpan — cedera langsung masuk <b>Rekap Cedera</b>. Untuk kontrol, pilih <b>Lanjutan</b> dan perbarui fasenya.'],
    ['Pindai pemeriksaan lama', '<b>Cedera & Rehabilitasi</b> → tab <b>Usulan dari pemeriksaan</b> → <b>Pindai pemeriksaan</b>. Centang usulan yang benar (termasuk rekam medis lama hasil impor) → <b>Simpan ke rekap</b>.']];
  ['DOKTER', 'SUPERADMIN'].forEach(k => { if (PANDUAN23[k]) PANDUAN23[k].s = PANDUAN23[k].s.concat(CD); });
  if (PANDUAN23.FISIOTERAPIS) PANDUAN23.FISIOTERAPIS.s = PANDUAN23.FISIOTERAPIS.s.concat([['Sesi jadi penanganan cedera', 'Saat mencatat sesi terapi, pilih cedera di <b>Penanganan untuk cedera</b>. Sesi — juga sesi dari Instruksi Dokter — otomatis tercatat sebagai treatment di Rekap Cedera.']]);
  if (PANDUAN23.PSIKOLOG) PANDUAN23.PSIKOLOG.s = PANDUAN23.PSIKOLOG.s.concat([['Impor hasil tes', 'Menu <b>Impor Hasil Tes</b> → pilih PPI, RESTQ, atau tes buatan Anda → pilih isian → <b>Unduh template Excel</b> (daftar atlet sudah terisi) → isi → unggah → <b>Periksa</b> → <b>Impor</b>. Centang <b>Jadikan Kondisi Awal</b> agar hasilnya menjadi titik awal di Kondisi & Progres.']]);
})();

// ════════════════════════════════════════════════════════════════════════════
// v2.14.0 — Tim Monitoring mengelola data atlet & pelatih (tanpa akun Super Admin)
// ════════════════════════════════════════════════════════════════════════════
function V214() { return (App.data.v2 || {}).v214 || {}; }
function ap214Ok() { return !!V214().kelola; }
const AP214 = { pilih: {}, f: { cabor: '', q: '', kosong: false } };
const AP214_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Nama pelatih dari email (akun pelatih aktif). */
function ap214NamaPelatih(email) {
  const e = String(email || '').toLowerCase();
  const p = (V214().pelatih || []).find(x => String(x.Email).toLowerCase() === e);
  return p ? p.Nama : '';
}
function ap214Datalist(id, cabor) {
  const L = (V214().pelatih || []).slice().sort((a, b) => (a.Cabor === cabor ? 0 : 1) - (b.Cabor === cabor ? 0 : 1) || String(a.Nama).localeCompare(String(b.Nama)));
  return '<datalist id="' + id + '">' + L.map(p => '<option value="' + esc(p.Email) + '">' + esc(p.Nama + (p.Cabor ? ' · ' + p.Cabor : '')) + '</option>').join('') + '</datalist>';
}

// Form atlet: saran email dari akun pelatih aktif
(function pasangAtletForm214() {
  if (typeof atletForm !== 'function') return;
  const asli = atletForm;
  window.atletForm = function (id) {
    asli(id);
    const inp = document.querySelector('#atletForm [name="EmailPelatih"]');
    if (!inp || !(V214().pelatih || []).length) return;
    const a = id ? byId('atlet', id) || {} : {};
    inp.insertAdjacentHTML('afterend', ap214Datalist('dlPelatih214', a.Cabor) + '<div class="form-text"><i class="bi bi-lightbulb"></i> Ketik nama/email atau pilih dari daftar akun pelatih.</div>');
    inp.setAttribute('list', 'dlPelatih214');
    inp.setAttribute('autocomplete', 'off');
  };
})();

// ── Tab "Email pelatih atlet" di halaman Akun Atlet, Pelatih & Staf
function ap214EmailTab() {
  const f = AP214.f, q = (f.q || '').toLowerCase();
  const semua = (App.data.atlet || []).filter(a => a.Arsip !== 'YA');
  const L = semua.filter(a => (!f.cabor || a.Cabor === f.cabor) && (!f.kosong || !AP214_EMAIL.test(a.EmailPelatih || '')) &&
    (!q || (a.Nama + ' ' + (a.EmailPelatih || '') + ' ' + ap214NamaPelatih(a.EmailPelatih)).toLowerCase().indexOf(q) > -1))
    .sort((a, b) => String(a.Cabor).localeCompare(String(b.Cabor)) || String(a.Nama).localeCompare(String(b.Nama)));
  Object.keys(AP214.pilih).forEach(id => { if (!semua.some(a => a.ID === id)) delete AP214.pilih[id]; });
  const n = Object.keys(AP214.pilih).length, kosong = semua.filter(a => !AP214_EMAIL.test(a.EmailPelatih || '')).length;
  const cabor = Array.from(new Set(semua.map(a => a.Cabor).filter(x => x))).sort();
  const semuaTerpilih = L.length && L.every(a => AP214.pilih[a.ID]);
  return '<p class="small text-muted mb-3">Email pelatih menerima ringkasan setiap layanan medis atlet dan pengumuman cabor. Centang atlet lalu tekan <b>Atur email pelatih</b> untuk mengubah sekaligus, atau tekan <b>Ubah</b> pada satu atlet.</p>' +
    (kosong ? '<div class="notice notice-amber mb-3"><i class="bi bi-exclamation-triangle"></i><div><b>' + kosong + ' atlet</b> belum punya email pelatih. <button class="btn btn-link btn-sm p-0 align-baseline" onclick="AP214.f.kosong=true;renderSection(\'kelolaAkun\')">Tampilkan</button></div></div>' : '') +
    '<div class="d-flex flex-wrap gap-2 mb-3 align-items-center"><input class="form-control" style="max-width:260px" type="search" id="ap214Q" placeholder="Cari atlet, pelatih, atau email" aria-label="Cari atlet atau pelatih" value="' + esc(f.q) + '">' +
    '<select class="form-select" style="max-width:200px" aria-label="Saring cabor" onchange="AP214.f.cabor=this.value;renderSection(\'kelolaAkun\')"><option value="">Semua cabor</option>' + cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
    '<div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" id="ap214Kosong" ' + (f.kosong ? 'checked' : '') + ' onchange="AP214.f.kosong=this.checked;renderSection(\'kelolaAkun\')"><label class="form-check-label small" for="ap214Kosong">Hanya yang belum ada email</label></div>' +
    (L.length ? '<button class="btn btn-outline-x ms-auto" onclick="ap214PilihSemua(' + (semuaTerpilih ? 'false' : 'true') + ')"><i class="bi bi-check2-square"></i> ' + (semuaTerpilih ? 'Batal pilih' : 'Pilih semua (' + L.length + ')') + '</button>' : '') +
    '<button class="btn btn-red" id="ap214Atur" ' + (n ? '' : 'disabled') + ' onclick="ap214AturEmail(Object.keys(AP214.pilih))"><i class="bi bi-envelope-at"></i> Atur email pelatih' + (n ? ' (' + n + ')' : '') + '</button></div>' +
    (L.length ? '<div class="table-wrap"><table class="table-x responsive ap214-tabel"><thead><tr><th style="width:40px"><input class="form-check-input" type="checkbox" aria-label="Pilih semua atlet yang tampil" ' + (semuaTerpilih ? 'checked' : '') + ' onchange="ap214PilihSemua(this.checked)"></th>' +
      '<th>Atlet</th><th>Cabor</th><th>Email pelatih</th><th></th></tr></thead><tbody>' +
      L.map(a => {
        const ok = AP214_EMAIL.test(a.EmailPelatih || ''), nm = ap214NamaPelatih(a.EmailPelatih);
        return '<tr><td class="ap214-cek"><input class="form-check-input" type="checkbox" aria-label="Pilih ' + esc(a.Nama) + '" ' + (AP214.pilih[a.ID] ? 'checked' : '') + ' onchange="ap214Pilih(\'' + a.ID + '\', this.checked)"></td>' +
          '<td data-label="Atlet"><b>' + esc(a.Nama) + '</b></td><td data-label="Cabor">' + esc(a.Cabor || '—') + '</td>' +
          '<td data-label="Email pelatih">' + (ok ? '<span class="mono small">' + esc(a.EmailPelatih) + '</span>' + (nm ? '<div class="small text-muted"><i class="bi bi-person-badge"></i> ' + esc(nm) + '</div>' : '<div class="small text-muted">Bukan akun pelatih terdaftar</div>')
            : pill('p-warn', 'bi-exclamation-circle', 'Belum ada')) + '</td>' +
          '<td class="actions"><button class="btn btn-sm btn-outline-x" aria-label="Ubah email pelatih ' + esc(a.Nama) + '" onclick="ap214AturEmail([\'' + a.ID + '\'])"><i class="bi bi-pencil"></i> Ubah</button></td></tr>';
      }).join('') + '</tbody></table></div><div class="table-foot"><span>' + L.length + ' atlet' + (n ? ' · ' + n + ' dipilih' : '') + '</span></div>'
      : emptyState('bi-people', 'Tidak ada atlet', 'Ubah saringan untuk melihat atlet lain.'));
}
function ap214Pilih(id, on) { if (on) AP214.pilih[id] = 1; else delete AP214.pilih[id]; renderSection('kelolaAkun'); }
function ap214PilihSemua(on) {
  const f = AP214.f, q = (f.q || '').toLowerCase();
  (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && (!f.cabor || a.Cabor === f.cabor) && (!f.kosong || !AP214_EMAIL.test(a.EmailPelatih || '')) &&
    (!q || (a.Nama + ' ' + (a.EmailPelatih || '') + ' ' + ap214NamaPelatih(a.EmailPelatih)).toLowerCase().indexOf(q) > -1))
    .forEach(a => { if (on) AP214.pilih[a.ID] = 1; else delete AP214.pilih[a.ID]; });
  renderSection('kelolaAkun');
}
function ap214PasangCari() {
  const i = document.getElementById('ap214Q'); if (!i) return;
  i.addEventListener('input', debounce(e => {
    AP214.f.q = e.target.value; renderSection('kelolaAkun');
    const j = document.getElementById('ap214Q'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); }
  }, 250));
}

function ap214AturEmail(ids) {
  const L = ids.map(id => byId('atlet', id)).filter(x => x);
  if (!L.length) return;
  const cabor = Array.from(new Set(L.map(a => a.Cabor)));
  const awal = L.length === 1 ? (L[0].EmailPelatih || '') : (new Set(L.map(a => a.EmailPelatih || '')).size === 1 ? (L[0].EmailPelatih || '') : '');
  const P = (V214().pelatih || []).slice().sort((a, b) => (cabor.indexOf(a.Cabor) > -1 ? 0 : 1) - (cabor.indexOf(b.Cabor) > -1 ? 0 : 1) || String(a.Nama).localeCompare(String(b.Nama)));
  openModal(L.length === 1 ? 'Email pelatih — ' + L[0].Nama : 'Atur email pelatih ' + L.length + ' atlet',
    '<p class="small text-muted">' + (L.length === 1 ? esc(L[0].Cabor || '') : esc(L.slice(0, 6).map(a => a.Nama).join(', ')) + (L.length > 6 ? ' dan ' + (L.length - 6) + ' lainnya' : '') + ' · ' + esc(cabor.join(', '))) + '</p>' +
    (P.length ? '<label class="form-label" for="ap214Sel">Pilih akun pelatih</label><select id="ap214Sel" class="form-select mb-2" onchange="if(this.value){document.getElementById(\'ap214Em\').value=this.value}">' +
      '<option value="">— pilih pelatih —</option>' + P.map(p => '<option value="' + esc(p.Email) + '" ' + (String(p.Email).toLowerCase() === String(awal).toLowerCase() ? 'selected' : '') + '>' + esc(p.Nama) + (p.Cabor ? ' · ' + esc(p.Cabor) : '') + '</option>').join('') + '</select>' : '') +
    '<label class="form-label" for="ap214Em">Email pelatih <span class="req">*</span></label><input id="ap214Em" type="email" class="form-control" maxlength="120" placeholder="pelatih@email.com" value="' + esc(awal) + '" autocomplete="off">' +
    '<div class="form-text">Boleh email pelatih yang belum punya akun. Akun atlet yang tertaut ikut diperbarui.</div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnAp214"><i class="bi bi-check2"></i> Simpan</button>');
  document.getElementById('btnAp214').onclick = () => {
    const inp = document.getElementById('ap214Em'), em = inp.value.trim().toLowerCase();
    if (!AP214_EMAIL.test(em)) return markInvalid(inp, 'Format email tidak valid.');
    const b = document.getElementById('btnAp214'); btnBusy(b, true, 'Menyimpan…');
    apiT('gantiEmailPelatih', { ids: L.map(a => a.ID), email: em }).then(r => {
      (r.data.atlet || []).forEach(a => upsertLocal('atlet', a));
      L.forEach(a => { delete AP214.pilih[a.ID]; });
      closeModal(); showToast('Tersimpan', r.message, 'success'); App.k27.cache.akun = null; renderSection('kelolaAkun');
    }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}

// ── Ubah data akun atlet / pelatih
function ap214Ubah(id) {
  const d = App.k27.cache.akun, a = d && d.akun.find(x => x.ID === id); if (!a) return;
  const pel = a.Peran === 'PELATIH', atl = a.Peran === 'ATLET';
  const nAtlet = pel ? (App.data.atlet || []).filter(x => String(x.EmailPelatih || '').toLowerCase() === String(a.Email).toLowerCase()).length : 0;
  openModal('Ubah data ' + (pel ? 'pelatih' : 'atlet') + ' — ' + a.Nama,
    '<form id="ap214F" class="row g-3" novalidate>' +
    '<div class="col-12"><label class="form-label" for="ap214Nama">Nama lengkap <span class="req">*</span></label><input id="ap214Nama" class="form-control" name="Nama" maxlength="120" value="' + esc(a.Nama) + '"></div>' +
    '<div class="col-sm-7"><label class="form-label" for="ap214Email">Email untuk masuk <span class="req">*</span></label><input id="ap214Email" type="email" class="form-control" name="Email" maxlength="120" value="' + esc(a.Email) + '" autocomplete="off"></div>' +
    '<div class="col-sm-5"><label class="form-label" for="ap214Hp">No. HP</label><input id="ap214Hp" class="form-control" name="Telepon" maxlength="30" value="' + esc(a.Telepon || '') + '"></div>' +
    (pel ? '<div class="col-sm-7"><label class="form-label" for="ap214Cab">Cabang olahraga <span class="req">*</span></label><select id="ap214Cab" class="form-select" name="Cabor"><option value="">— pilih —</option>' +
      (App.data.cabor || []).map(c => '<option ' + (a.Cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' : '') +
    (atl ? '<div class="col-12"><label class="form-label" for="ap214EP">Email pelatih <span class="req">*</span></label><input id="ap214EP" type="email" class="form-control" name="EmailPelatih" maxlength="120" list="dlPelatihAk214" value="' + esc(a.EmailPelatih || '') + '" autocomplete="off">' +
      ap214Datalist('dlPelatihAk214', a.Cabor) + '<div class="form-text">Cabor atlet diubah lewat <b>Data Atlet</b> → profil → <b>Ubah</b>.</div></div>' : '') +
    (pel && nAtlet ? '<div class="col-12" id="ap214SinkBox" hidden><div class="form-check"><input class="form-check-input" type="checkbox" name="SinkronAtlet" id="ap214Sink" checked><label class="form-check-label" for="ap214Sink">Perbarui juga email pelatih pada <b>' + nAtlet + ' atlet</b> yang memakai email lama</label></div></div>' : '') +
    '<div class="col-12"><div class="notice notice-info small mb-0"><i class="bi bi-info-circle"></i><div>Bila email masuk diubah, pemilik akun diberi tahu lewat email lamanya dan selanjutnya masuk dengan email baru. Kata sandi tidak berubah.</div></div></div></form>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="btnAp214U"><i class="bi bi-check2"></i> Simpan</button>', 'lg');
  const em = document.getElementById('ap214Email'), box = document.getElementById('ap214SinkBox');
  if (box) em.addEventListener('input', () => { box.hidden = em.value.trim().toLowerCase() === String(a.Email).toLowerCase(); });
  document.getElementById('btnAp214U').onclick = () => {
    const f = document.getElementById('ap214F'), x = { Nama: f.Nama.value.trim(), Email: f.Email.value.trim().toLowerCase(), Telepon: f.Telepon.value.trim() };
    if (x.Nama.length < 3) return markInvalid(f.Nama, 'Nama minimal 3 karakter.');
    if (!AP214_EMAIL.test(x.Email)) return markInvalid(f.Email, 'Format email tidak valid.');
    if (pel) { x.Cabor = f.Cabor.value; if (!x.Cabor) return markInvalid(f.Cabor, 'Pelatih wajib memiliki cabor.'); if (f.SinkronAtlet && box && !box.hidden) x.SinkronAtlet = f.SinkronAtlet.checked; }
    if (atl) { x.EmailPelatih = f.EmailPelatih.value.trim().toLowerCase(); if (!AP214_EMAIL.test(x.EmailPelatih)) return markInvalid(f.EmailPelatih, 'Email pelatih wajib diisi.'); }
    const b = document.getElementById('btnAp214U'); btnBusy(b, true, 'Menyimpan…');
    apiT('updateAccount', id, x).then(r => {
      closeModal(); showToast('Tersimpan', r.message, 'success'); App.k27.cache.akun = null;
      refreshData(false); renderSection('kelolaAkun');
    }).catch(e => { btnBusy(b, false); showToast('Gagal', e.message, 'danger'); });
  };
}

// ════════════════════════════════════════════════════════════════════════════
// v2.15.0 — MODUL PROMOSI & DEGRADASI
//   Pelatih mengajukan · Tim Monitoring, Koordinator, dan Super Admin memutuskan.
// ════════════════════════════════════════════════════════════════════════════
function V215() { return V2().v215 || {}; }
function pdPutus() { return V215().akses === 'putus'; }
function pdAjukan() { return V215().akses === 'ajukan'; }
const PD = { tab: '', f: { q: '', cabor: '', jenis: '', th: String(new Date().getFullYear()) }, ringkas: {}, form: null, buka: '' };
const PD_JEJAK = { KIRIM: 'Diajukan', UBAH: 'Diubah pelatih', KEMBALIKAN: 'Dikembalikan untuk dilengkapi', KIRIM_ULANG: 'Dilengkapi & dikirim ulang', SETUJUI: 'Disetujui', TOLAK: 'Ditolak', BATAL: 'Dibatalkan pelatih' };

function pdCari(id) { return (V2().pengajuanStatus || []).find(p => p.ID === id); }
function pdBukaStatus(s) { return s === 'MENUNGGU' || s === 'DIKEMBALIKAN'; }
function pdSemua() { return pengajuanList(); }
function pdMenunggu() { return pdSemua().filter(p => p.Status === 'MENUNGGU').sort((a, b) => String(a.CreatedAt).localeCompare(String(b.CreatedAt))); }
function pdMilikku(p) { return p.IDPengaju === App.user.ID; }
function pdJudul(p) { return ((V24().jenisStatus || {})[p.Jenis] || p.Jenis) + (p.Tujuan ? ' ke ' + p.Tujuan : ''); }
function pdUsia(p) {
  const n = daysBetween(String(p.CreatedAt).substring(0, 10), todayISO());
  return n <= 0 ? 'hari ini' : n === 1 ? 'kemarin' : n + ' hari lalu';
}
function pdDasar(p) { return String(p.Dasar || '').split(',').map(k => (V215().dasar || {})[k]).filter(x => x); }
function pdIkon(p) {
  const naik = p.Jenis === 'PROMOSI';
  return '<span class="lay-ic" style="--c:' + (naik ? '#15803D' : '#B91C1C') + '"><i class="bi ' + (naik ? 'bi-arrow-up-circle' : 'bi-arrow-down-circle') + '"></i></span>';
}

(function pasangMenu215() {
  PJ_STATUS.DIKEMBALIKAN = ['p-orange', 'bi-arrow-return-left', 'Perlu dilengkapi'];
  const MPD = M('promdeg', 'bi-arrow-down-up', 'Promosi & Degradasi');
  ['MONITORING', 'KOORDINATOR', 'SUPERADMIN'].forEach(r => sisipMenu(r, 'atlet', [MPD]));
  const pl = MENU2.PELATIH, i = pl.findIndex(m => m[0] === 'statusAtlet');       // menu lama pelatih menjadi modul ini
  if (i > -1) pl[i] = MPD; else sisipMenu('PELATIH', 'atlet', [MPD]);
  SEC_SUB.promdeg = 'sub.promdeg';
  RENDERERS.promdeg = renderPromdeg;
  if (typeof FA_DESK !== 'undefined') Object.assign(FA_DESK, { promdeg: 'Pengajuan promosi & degradasi atlet: pelatih mengajukan, pengelola memutuskan', statusAtlet: 'Ubah status atlet langsung & riwayat pembinaan' });

  const statusLama = RENDERERS.statusAtlet;
  RENDERERS.statusAtlet = function (el) {
    if (V24().statusAtlet === 'ajukan') return renderPromdeg(el);
    statusLama(el);
    const n = pdPutus() ? pdMenunggu().length : 0;
    if (n) { const h = el.querySelector('.card-x'); if (h) h.insertAdjacentHTML('beforebegin', '<div class="notice notice-amber mb-3"><i class="bi bi-hourglass-split"></i><div class="grow"><b>' + n + ' pengajuan pelatih</b> menunggu keputusan. ' +
      '<button class="btn btn-link btn-sm p-0 align-baseline" onclick="navigateTo(\'promdeg\')">Buka Promosi & Degradasi</button></div></div>'); }
  };
  const lencana = window.navBadgeV2;
  window.navBadgeV2 = function (sec) {
    if (sec === 'promdeg') return pdPutus() ? pdMenunggu().length : pdAjukan() ? pdSemua().filter(p => p.Status === 'DIKEMBALIKAN' && pdMilikku(p)).length : 0;
    if (sec === 'statusAtlet') return 0;
    return lencana(sec);
  };
  const notif = window.notifications;
  window.notifications = function () {
    const out = notif();
    if (pdPutus()) pdMenunggu().forEach(p => out.push({ time: p.UpdatedAt || p.CreatedAt, icon: 'bi-arrow-down-up', title: 'Pengajuan ' + pdJudul(p) + ': ' + p.NamaAtlet, text: p.Cabor + ' · ' + p.NamaPengaju + ' — menunggu keputusan', go: 'promdeg' }));
    if (pdAjukan()) pdSemua().filter(p => pdMilikku(p) && ['DISETUJUI', 'DITOLAK', 'DIKEMBALIKAN'].indexOf(p.Status) > -1 && p.TglPutus && daysBetween(String(p.TglPutus).substring(0, 10), todayISO()) <= 30)
      .forEach(p => out.push({ time: p.TglPutus, icon: 'bi-arrow-down-up', title: p.NamaAtlet + ': ' + PJ_STATUS[p.Status][2], text: pdJudul(p) + (p.CatatanPemutus ? ' — ' + p.CatatanPemutus : ''), go: 'promdeg' }));
    return out.sort((a, b) => String(b.time).localeCompare(String(a.time)));
  };
  // tombol lama (profil atlet) memakai form & lembar tinjau yang baru
  window.ajukanStatusModal = id => pdForm(id);
  window.putuskanModal = id => pdLihat(id);
  window.batalPengajuan = id => pdBatal(id);
  window.pengajuanKartuHTML = p => pdKartu(p, true);
})();

// ─────────────────────────────────────────────── halaman
function pdKartu(p, tanpaNama) {
  const putus = pdPutus() && p.Status === 'MENUNGGU', milik = pdAjukan() && pdMilikku(p), ubah = milik && pdBukaStatus(p.Status), dasar = pdDasar(p);
  return '<div class="pd-kartu">' + pdIkon(p) + '<div class="pd-isi"><div class="pd-atas"><b>' + esc(tanpaNama ? pdJudul(p) : p.NamaAtlet) + '</b>' + pjPill(p.Status) + '</div>' +
    '<div class="pd-ket">' + (tanpaNama ? '' : '<b>' + esc(pdJudul(p)) + '</b> · ') + esc(p.Cabor) + '</div>' +
    '<div class="small text-muted">' + esc(p.NamaPengaju) + ' · ' + fmtDate(p.CreatedAt) + (pdBukaStatus(p.Status) ? ' (' + pdUsia(p) + ')' : '') + '</div>' +
    '<div class="pd-alasan clamp-2">' + esc(p.Alasan) + '</div>' +
    (dasar.length || p.AdaBerkas ? '<div class="pd-chip">' + dasar.map(d => '<span>' + esc(d) + '</span>').join('') + (p.AdaBerkas ? '<span><i class="bi bi-paperclip"></i> Lampiran</span>' : '') + '</div>' : '') +
    (['DISETUJUI', 'DITOLAK', 'DIKEMBALIKAN'].indexOf(p.Status) > -1 ? '<div class="small mt-1"><b>' + esc(p.NamaPemutus || 'Pemutus') + '</b> <span class="text-muted">' + fmtDate(p.TglPutus) + '</span>' + (p.CatatanPemutus ? ': ' + esc(p.CatatanPemutus) : '') + '</div>' : '') + '</div>' +
    '<div class="pd-aksi">' + (ubah ? '<button class="btn btn-sm ' + (p.Status === 'DIKEMBALIKAN' ? 'btn-red' : 'btn-outline-x') + '" onclick="pdForm(\'\',\'' + p.ID + '\')"><i class="bi bi-pencil"></i> ' + (p.Status === 'DIKEMBALIKAN' ? 'Lengkapi' : 'Ubah') + '</button>' : '') +
    '<button class="btn btn-sm ' + (putus ? 'btn-red' : 'btn-outline-x') + '" onclick="pdLihat(\'' + p.ID + '\')" aria-label="' + (putus ? 'Tinjau' : 'Lihat') + ' pengajuan ' + esc(p.NamaAtlet) + '">' + (putus ? '<i class="bi bi-check2-square"></i> Tinjau' : 'Lihat') + '</button></div></div>';
}
function pdTahunOpsi() {
  const s = {}; s[new Date().getFullYear()] = 1; pdSemua().forEach(p => { s[String(p.CreatedAt).substring(0, 4)] = 1; });
  return Object.keys(s).filter(x => /^\d{4}$/.test(x)).sort().reverse();
}
function pdSaring(l) {
  const f = PD.f, q = f.q.toLowerCase();
  return l.filter(p => (!f.cabor || p.Cabor === f.cabor) && (!f.jenis || p.Jenis === f.jenis) && (!f.th || String(p.CreatedAt).substring(0, 4) === f.th) &&
    (!q || (p.NamaAtlet + ' ' + p.NamaPengaju + ' ' + p.Cabor).toLowerCase().indexOf(q) > -1));
}
function pdFilterHTML(tahun) {
  const f = PD.f, cabor = Array.from(new Set(pdSemua().map(p => p.Cabor).filter(x => x))).sort();
  return '<div class="pd-saring"><input class="form-control" type="search" id="pdQ" placeholder="Cari atlet atau pelatih" aria-label="Cari atlet atau pelatih" value="' + esc(f.q) + '">' +
    (pdPutus() && cabor.length > 1 ? '<select class="form-select" aria-label="Saring cabor" onchange="PD.f.cabor=this.value;renderSection(\'promdeg\')"><option value="">Semua cabor</option>' + cabor.map(c => '<option ' + (f.cabor === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' : '') +
    '<select class="form-select" aria-label="Saring jenis" onchange="PD.f.jenis=this.value;renderSection(\'promdeg\')"><option value="">Promosi & degradasi</option><option value="PROMOSI" ' + (f.jenis === 'PROMOSI' ? 'selected' : '') + '>Promosi</option><option value="DEGRADASI" ' + (f.jenis === 'DEGRADASI' ? 'selected' : '') + '>Degradasi</option></select>' +
    (tahun ? '<select class="form-select" aria-label="Saring tahun" onchange="PD.f.th=this.value;renderSection(\'promdeg\')"><option value="">Semua tahun</option>' + pdTahunOpsi().map(t => '<option ' + (f.th === t ? 'selected' : '') + '>' + t + '</option>').join('') + '</select>' : '') + '</div>';
}
function pdDaftar(l, kosong) { return l.length ? '<div class="pd-daftar">' + l.map(p => pdKartu(p)).join('') + '</div>' : kosong; }

function renderPromdeg(el) {
  const putus = pdPutus(), ajukan = pdAjukan();
  if (!putus && !ajukan) { el.innerHTML = emptyState('bi-lock', 'Tidak ada akses', 'Modul Promosi & Degradasi belum diaktifkan untuk akun Anda.'); return; }
  const semua = pdSemua(), tunggu = pdMenunggu(), lengkapi = semua.filter(p => p.Status === 'DIKEMBALIKAN');
  const tabs = putus ? [['menunggu', 'Menunggu keputusan', tunggu.length], ['riwayat', 'Semua pengajuan'], ['rekap', 'Rekap per cabor']] : [['pengajuan', 'Pengajuan', lengkapi.filter(pdMilikku).length], ['atlet', 'Atlet cabor saya']];
  if (!tabs.some(t => t[0] === PD.tab)) PD.tab = tabs[0][0];
  const th = String(new Date().getFullYear()), ini = semua.filter(p => p.Status === 'DISETUJUI' && String(p.TglPutus || p.CreatedAt).substring(0, 4) === th);
  el.innerHTML = pageHead('Pembinaan', 'Promosi & Degradasi',
    putus ? 'Pelatih mengajukan, Anda memutuskan. Satu keputusan dari Tim Monitoring, Koordinator, atau Admin sudah cukup.' : 'Ajukan promosi atau degradasi atlet cabor Anda. Keputusan diambil Tim Monitoring, Koordinator, atau Admin.',
    (semua.length ? '<button class="btn btn-outline-x" onclick="pdUnduh(\'xlsx\',this)"><i class="bi bi-file-earmark-excel"></i> Excel</button><button class="btn btn-outline-x" onclick="pdUnduh(\'pdf\',this)"><i class="bi bi-file-earmark-pdf"></i> PDF</button>' : '') +
    (ajukan ? '<button class="btn btn-red" onclick="pdForm()"><i class="bi bi-plus-lg"></i> Ajukan atlet</button>' : '')) +
    '<div class="pd-hal"><div class="row g-3 mb-3 pd-kpi">' +
    kpi('#D97706', 'bi-hourglass-split', 'Menunggu', tunggu.length, '', tunggu.length ? 'Terlama ' + pdUsia(tunggu[0]) : 'Tidak ada antrean') +
    kpi('#EA580C', 'bi-arrow-return-left', 'Perlu dilengkapi', lengkapi.length, '', putus ? 'Di tangan pelatih' : 'Lengkapi lalu kirim ulang') +
    kpi('#15803D', 'bi-arrow-up-circle', 'Promosi ' + th, ini.filter(p => p.Jenis === 'PROMOSI').length, '', 'Disetujui tahun ini') +
    kpi('#B91C1C', 'bi-arrow-down-circle', 'Degradasi ' + th, ini.filter(p => p.Jenis === 'DEGRADASI').length, '', 'Disetujui tahun ini') + '</div>' +
    '<div class="card-x"><div class="tabs-x px-3" role="tablist">' + tabs.map(t => '<button role="tab" aria-selected="' + (PD.tab === t[0]) + '" class="' + (PD.tab === t[0] ? 'active' : '') + '" onclick="PD.tab=\'' + t[0] + '\';renderSection(\'promdeg\')">' + t[1] +
      (t[2] ? ' <span class="pill p-orange ms-1">' + t[2] + '</span>' : '') + '</button>').join('') + '</div><div class="card-pad" id="pdBody"></div></div></div>';
  const box = document.getElementById('pdBody');
  if (PD.tab === 'menunggu') {
    box.innerHTML = tunggu.length ? pdDaftar(tunggu) : emptyState('bi-check2-circle', 'Tidak ada yang menunggu', 'Pengajuan promosi atau degradasi dari pelatih akan muncul di sini.');
    return;
  }
  if (PD.tab === 'pengajuan') {
    const buka = semua.filter(p => pdBukaStatus(p.Status)).sort((a, b) => (a.Status === 'DIKEMBALIKAN' ? 0 : 1) - (b.Status === 'DIKEMBALIKAN' ? 0 : 1)), putusan = semua.filter(p => !pdBukaStatus(p.Status));
    box.innerHTML = !semua.length ? emptyState('bi-send', 'Belum ada pengajuan', 'Tekan Ajukan atlet untuk mengusulkan promosi atau degradasi.', '<button class="btn btn-red" onclick="pdForm()"><i class="bi bi-plus-lg"></i> Ajukan atlet</button>') :
      (buka.length ? '<h3 class="card-title-x mb-2">Sedang berjalan</h3>' + pdDaftar(buka) : '') + (putusan.length ? '<h3 class="card-title-x mb-2 ' + (buka.length ? 'mt-4' : '') + '">Sudah selesai</h3>' + pdDaftar(putusan.slice(0, 100)) : '');
    return;
  }
  if (PD.tab === 'atlet') return pdTabAtlet(box);
  if (PD.tab === 'rekap') return pdTabRekap(box);
  const l = pdSaring(semua);
  box.innerHTML = pdFilterHTML(true) + pdDaftar(l.slice(0, 150), emptyState('bi-search', 'Tidak ada pengajuan', 'Ubah saringan untuk melihat pengajuan lain.')) +
    (l.length > 150 ? '<p class="small text-muted mt-3 mb-0">Menampilkan 150 dari ' + l.length + '. Persempit saringan, atau unduh Excel untuk semuanya.</p>' : '');
  pdPasangCari();
}
function pdPasangCari() {
  const q = document.getElementById('pdQ'); if (!q) return;
  q.addEventListener('input', debounce(e => { PD.f.q = e.target.value; renderSection('promdeg'); const j = document.getElementById('pdQ'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); } }, 250));
}
function pdAtletSaya() { return (App.data.atlet || []).filter(a => a.Arsip !== 'YA' && a.Cabor === App.user.Cabor).sort((a, b) => String(a.Nama).localeCompare(String(b.Nama))); }
function pdTerbukaAtlet() { const m = {}; pdSemua().filter(p => pdBukaStatus(p.Status)).forEach(p => { m[p.IDAtlet] = p; }); return m; }
function pdTabAtlet(box) {
  const q = PD.f.q.toLowerCase(), buka = pdTerbukaAtlet(), l = pdAtletSaya().filter(a => !q || a.Nama.toLowerCase().indexOf(q) > -1);
  box.innerHTML = '<div class="pd-saring"><input class="form-control" type="search" id="pdQ" placeholder="Cari atlet" aria-label="Cari atlet" value="' + esc(PD.f.q) + '"></div>' +
    (l.length ? '<div class="table-wrap"><table class="table-x responsive"><thead><tr><th>Atlet</th><th>Kelaikan</th><th>Pengajuan</th><th class="actions">Aksi</th></tr></thead><tbody>' + l.map(a => {
      const p = buka[a.ID];
      return '<tr><td data-label="Atlet"><b>' + esc(a.Nama) + '</b></td><td data-label="Kelaikan">' + statusBadge(a.StatusKelaikan) + '</td><td data-label="Pengajuan">' + (p ? pjPill(p.Status) : '<span class="text-muted small">Belum ada</span>') + '</td>' +
        '<td class="actions">' + (p ? '<button class="btn btn-sm btn-outline-x" onclick="pdLihat(\'' + p.ID + '\')">Lihat</button>' : '<button class="btn btn-sm btn-red" onclick="pdForm(\'' + a.ID + '\')"><i class="bi bi-send"></i> Ajukan</button>') + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="table-foot"><span>' + l.length + ' atlet</span></div>' : emptyState('bi-people', 'Tidak ada atlet', 'Ubah pencarian, atau periksa cabor pada akun Anda.'));
  pdPasangCari();
}
function pdTabRekap(box) {
  const f = PD.f, l = pdSemua().filter(p => !f.th || String(p.CreatedAt).substring(0, 4) === f.th), per = {}, aktif = {};
  (App.data.atlet || []).forEach(a => { if (a.Arsip !== 'YA') aktif[a.Cabor] = (aktif[a.Cabor] || 0) + 1; });
  l.forEach(p => { (per[p.Cabor] = per[p.Cabor] || []).push(p); });
  const n = (x, fn) => x.filter(fn).length, kol = [p => true, p => pdBukaStatus(p.Status), p => p.Status === 'DISETUJUI' && p.Jenis === 'PROMOSI', p => p.Status === 'DISETUJUI' && p.Jenis === 'DEGRADASI', p => p.Status === 'DITOLAK'];
  const lbl = ['Diajukan', 'Belum diputuskan', 'Promosi', 'Degradasi', 'Ditolak'], cabor = Object.keys(per).sort();
  box.innerHTML = '<div class="pd-saring"><select class="form-select" aria-label="Tahun rekap" onchange="PD.f.th=this.value;renderSection(\'promdeg\')"><option value="">Semua tahun</option>' + pdTahunOpsi().map(t => '<option ' + (f.th === t ? 'selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
    (cabor.length ? '<div class="table-wrap"><table class="table-x responsive pd-rekap"><thead><tr><th>Cabor</th><th>Atlet aktif</th>' + lbl.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
      cabor.map(c => '<tr><td data-label="Cabor"><b>' + esc(c) + '</b></td><td data-label="Atlet aktif" class="mono">' + (aktif[c] || 0) + '</td>' + kol.map((k, i) => '<td data-label="' + lbl[i] + '" class="mono">' + n(per[c], k) + '</td>').join('') + '</tr>').join('') +
      '<tr class="pd-total"><td data-label="Cabor"><b>Semua cabor</b></td><td data-label="Atlet aktif" class="mono">' + cabor.reduce((s, c) => s + (aktif[c] || 0), 0) + '</td>' + kol.map((k, i) => '<td data-label="' + lbl[i] + '" class="mono"><b>' + n(l, k) + '</b></td>').join('') + '</tr></tbody></table></div>'
      : emptyState('bi-table', 'Belum ada data', 'Rekap terisi setelah pelatih mengirim pengajuan pada tahun ini.'));
}
async function pdUnduh(format, btn) {
  btnBusy(btn, true, format === 'pdf' ? 'Menyusun…' : 'Menyiapkan…');
  try {
    const d = (await apiT('unduhPromdeg', { tahun: PD.f.th, cabor: PD.f.cabor })).data;
    if (!d.total) return showToast('Tidak ada data', 'Tidak ada pengajuan pada saringan ini. Ubah tahun atau cabor.', 'warning');
    const nama = undNamaBerkas('Promosi_Degradasi', d.saring);
    if (format === 'pdf') await undPdf(d, 'Promosi & Degradasi Atlet', nama + '.pdf');
    else await exportXlsx(nama + '.xlsx', d.lembar.map(l => ({ name: l.judul, cols: l.kolom, rows: l.baris })));
  } catch (e) { showToast('Unduhan gagal', e.message, 'danger'); }
  finally { btnBusy(btn, false); }
}

// ─────────────────────────────────────────────── ringkasan data atlet
function pdRingkasMuat(atletId, wadah) {
  const el = document.getElementById(wadah); if (!el) return;
  const tampil = d => { const x = document.getElementById(wadah); if (x && x.dataset.atlet === atletId) x.innerHTML = pdRingkasHTML(d); };
  el.dataset.atlet = atletId;
  if (!atletId) { el.innerHTML = '<p class="small text-muted mb-0">Pilih atlet untuk melihat kehadiran, prestasi, dan progresnya.</p>'; return; }
  const c = PD.ringkas[atletId];
  if (c && Date.now() - c.at < 300000) return tampil(c.d);
  el.innerHTML = skeleton(2);
  apiT('getRingkasPromdeg', atletId).then(r => { PD.ringkas[atletId] = { at: Date.now(), d: r.data }; tampil(r.data); })
    .catch(e => { const x = document.getElementById(wadah); if (x && x.dataset.atlet === atletId) x.innerHTML = '<div class="notice notice-amber small"><i class="bi bi-exclamation-triangle"></i><div>Data atlet belum bisa dimuat: ' + esc(e.message) + '</div></div>'; });
}
function pdRingkasHTML(d) {
  const k = d.kehadiran, kotak = (judul, isi, ket) => '<div class="pd-angka"><div class="label-sm">' + judul + '</div><div class="pd-nilai">' + isi + '</div><small>' + ket + '</small></div>';
  const arah = { Membaik: ['#15803D', 'bi-arrow-up-right'], Menurun: ['#B91C1C', 'bi-arrow-down-right'], Tetap: ['#64748B', 'bi-dash'] };
  return '<div class="pd-angka-grid">' +
    kotak('Kehadiran', k && k.ada ? k.Persen + '%' : '—', k && k.ada ? k.HariHadir + ' hari hadir, ' + k.Tanpa + ' tanpa keterangan' : k ? 'Belum ada presensi' : 'Akun atlet belum ada') +
    kotak('Kelaikan', statusBadge(d.Kelaikan), d.TglKelaikan ? 'Per ' + fmtDate(d.TglKelaikan) : 'Belum pernah diperiksa') +
    kotak('Prestasi', String(d.nPrestasi), d.nPrestasi ? d.nTerverifikasi + ' terverifikasi' : 'Belum tercatat') +
    kotak('Progres', d.membaik + d.menurun + d.tetap ? d.membaik + '<span class="pd-dari"> / ' + (d.membaik + d.menurun + d.tetap) + '</span>' : '—', d.membaik + d.menurun + d.tetap ? 'indikator membaik' : 'Belum ada pembanding') + '</div>' +
    (d.prestasi.length ? '<div class="pd-sub">Prestasi terbaru</div><ul class="pd-list">' + d.prestasi.map(p => '<li><b>' + esc(p.Kejuaraan) + '</b>' + (p.Hasil ? ' — ' + esc(p.Hasil) : '') + '<small>' + esc([p.Tingkat, p.Nomor].filter(x => x).join(' · ')) + ' · ' + fmtDate(p.Tanggal) + (p.Verif ? ' · terverifikasi' : ' · belum diverifikasi') + '</small></li>').join('') + '</ul>' : '') +
    (d.progres.length ? '<div class="pd-sub">Progres</div><ul class="pd-list">' + d.progres.map(p => { const a = arah[p.Arah] || arah.Tetap; return '<li><b>' + esc(p.Indikator) + '</b> ' + esc(p.Awal) + ' → ' + esc(p.Akhir) + (p.Satuan ? ' ' + esc(p.Satuan) : '') +
      ' <span style="color:' + a[0] + '" class="fw-semibold text-nowrap"><i class="bi ' + a[1] + '"></i> ' + p.Arah + '</span>' + (p.Target ? '<small>Target ' + esc(p.Target) + (p.Satuan ? ' ' + esc(p.Satuan) : '') + '</small>' : '') + '</li>'; }).join('') + '</ul>' : '') +
    (d.cedera.length ? '<div class="pd-sub">Cedera yang masih dipulihkan</div><ul class="pd-list">' + d.cedera.map(c => '<li><b>' + esc(c.Bagian) + '</b> — ' + esc(c.Fase) + '</li>').join('') + '</ul>' : '') +
    (k && k.ada ? '<p class="small text-muted mt-2 mb-0">Kehadiran dihitung ' + fmtDate(k.dari) + ' – ' + fmtDate(k.sampai) + '.</p>' : '');
}

// ─────────────────────────────────────────────── lembar tinjau / lihat
function pdLihat(id) {
  const p = pdCari(id); if (!p) return showToast('Tidak ditemukan', 'Muat ulang data lalu coba lagi.', 'warning');
  const a = byId('atlet', p.IDAtlet), alumni = !!a && a.Arsip === 'YA', putus = pdPutus() && p.Status === 'MENUNGGU', milik = pdAjukan() && pdMilikku(p) && pdBukaStatus(p.Status), dasar = pdDasar(p);
  const jejak = (p.Jejak && p.Jejak.length ? p.Jejak : [{ w: p.CreatedAt, a: 'KIRIM', n: p.NamaPengaju }].concat(p.TglPutus && PD_JEJAK[{ DISETUJUI: 'SETUJUI', DITOLAK: 'TOLAK', DIBATALKAN: 'BATAL' }[p.Status]]
    ? [{ w: p.TglPutus, a: { DISETUJUI: 'SETUJUI', DITOLAK: 'TOLAK', DIBATALKAN: 'BATAL' }[p.Status], n: p.NamaPemutus || p.NamaPengaju, c: p.CatatanPemutus }] : []));
  const baris = (l, v) => '<dt>' + l + '</dt><dd>' + v + '</dd>';
  PD.buka = id;
  openModal((putus ? 'Tinjau pengajuan — ' : 'Pengajuan — ') + p.NamaAtlet,
    '<div class="pd-lembar"><section><div class="pd-kepala">' + pdIkon(p) + '<div class="grow min-w-0"><b>' + esc(pdJudul(p)) + '</b><small>' + esc(p.NamaAtlet) + ' · ' + esc(p.Cabor) + '</small></div>' + pjPill(p.Status) + '</div>' +
    '<dl class="pd-dl">' + baris('Diajukan', esc(p.NamaPengaju) + ', ' + fmtDate(p.CreatedAt, true)) + baris(p.Status === 'DISETUJUI' ? 'Berlaku sejak' : 'Usulan berlaku', fmtDate(p.TanggalEfektif, true)) +
    (dasar.length ? baris('Dasar', '<span class="pd-chip">' + dasar.map(d => '<span>' + esc(d) + '</span>').join('') + '</span>') : '') + baris('Alasan', '<span class="pre">' + esc(p.Alasan) + '</span>') +
    baris('Lampiran', p.AdaBerkas ? '<button class="btn btn-sm btn-outline-x" onclick="pdBerkas(\'' + p.ID + '\',this)"><i class="bi bi-paperclip"></i> Buka bukti</button>' : '<span class="text-muted">Tidak ada</span>') + '</dl>' +
    '<div class="pd-sub">Perjalanan pengajuan</div><ul class="pd-jejak">' + jejak.map(j => '<li><b>' + esc(PD_JEJAK[j.a] || j.a) + '</b><small>' + esc(j.n || '') + ' · ' + fmtDateTime(j.w) + '</small>' + (j.c ? '<div>' + esc(j.c) + '</div>' : '') + '</li>').join('') + '</ul></section>' +
    '<section class="pd-data"><div class="pd-sub mt-0">Data atlet</div><div id="pdRingkas"></div></section></div>' +
    (putus ? '<div class="pd-putus">' + (alumni ? '<div class="notice notice-amber small mb-3"><i class="bi bi-exclamation-triangle"></i><div>' + esc(p.NamaAtlet) + ' sudah tercatat sebagai alumni, jadi pengajuan ini tidak bisa disetujui lagi. Tolak dengan catatan agar pelatih tahu.</div></div>' : '') +
      '<div class="row g-3"><div class="col-md-4"><label class="form-label" for="pdTgl">Tanggal efektif</label><input type="date" class="form-control" id="pdTgl" max="' + todayISO() + '" value="' + esc(p.TanggalEfektif && p.TanggalEfektif <= todayISO() ? p.TanggalEfektif : todayISO()) + '"></div>' +
      '<div class="col-md-8"><label class="form-label" for="pdCat">Catatan untuk pelatih</label><textarea class="form-control" id="pdCat" rows="2" maxlength="600" placeholder="Wajib bila ditolak atau dikembalikan"></textarea></div></div></div>' : ''),
    putus ? pdTombolPutus(p, alumni) : milik ? '<button class="btn btn-danger-soft" onclick="pdBatal(\'' + p.ID + '\')">Batalkan pengajuan</button><button class="btn btn-red" onclick="pdForm(\'\',\'' + p.ID + '\')"><i class="bi bi-pencil"></i> ' + (p.Status === 'DIKEMBALIKAN' ? 'Lengkapi' : 'Ubah') + '</button>'
      : '<button class="btn btn-outline-x" onclick="closeModal();openProfil(\'' + p.IDAtlet + '\',\'statusAtlet\')">Buka profil atlet</button><button class="btn btn-navy" data-bs-dismiss="modal">Tutup</button>', 'xl');
  pdRingkasMuat(p.IDAtlet, 'pdRingkas');
}
function pdTombolPutus(p, alumni) {
  return '<div class="pd-kaki"><button class="btn btn-danger-soft" onclick="pdKirimPutus(\'TOLAK\',this)"><i class="bi bi-x-lg"></i> Tolak</button>' +
    '<button class="btn btn-outline-x" onclick="pdKirimPutus(\'KEMBALIKAN\',this)"><i class="bi bi-arrow-return-left"></i> Kembalikan</button>' +
    '<button class="btn btn-red" id="pdSetuju" ' + (alumni ? 'disabled' : '') + ' onclick="pdYakin()"><i class="bi bi-check2"></i> Setujui</button></div>';
}
/** Menyetujui langsung mengubah atlet menjadi alumni → minta kepastian sekali lagi. */
function pdYakin() {
  const p = pdCari(PD.buka); if (!p) return;
  const t = document.getElementById('pdTgl');
  if (!t.value) return markInvalid(t, 'Isi tanggal efektif.');
  if (t.value > todayISO()) return markInvalid(t, 'Tanggal efektif paling lambat hari ini.');
  document.getElementById('appModalFooter').innerHTML = '<div class="pd-yakin"><div><b>Setujui ' + esc(pdJudul(p).toLowerCase().replace(String(p.Tujuan).toLowerCase(), p.Tujuan)) + '?</b><small>' + esc(p.NamaAtlet) + ' langsung menjadi alumni dan masuk tracer study. Bisa diaktifkan kembali lewat Status & Riwayat Atlet.</small></div>' +
    '<div class="pd-kaki"><button class="btn btn-outline-x" onclick="document.getElementById(\'appModalFooter\').innerHTML=pdTombolPutus(pdCari(PD.buka),false)">Kembali</button>' +
    '<button class="btn btn-red" id="pdYa" onclick="pdKirimPutus(\'SETUJUI\',this)"><i class="bi bi-check2"></i> Ya, setujui</button></div></div>';
  document.getElementById('pdYa').focus();
}
function pdKirimPutus(kep, btn) {
  const cat = document.getElementById('pdCat'), isi = cat.value.trim();
  if (kep !== 'SETUJUI' && isi.length < 3) return markInvalid(cat, kep === 'TOLAK' ? 'Tuliskan alasan penolakan.' : 'Tuliskan apa yang perlu dilengkapi.');
  btnBusy(btn, true, 'Memproses…');
  apiT('putuskanPengajuanStatus', PD.buka, kep, isi, document.getElementById('pdTgl').value).then(r => {
    closeModal(); upsertV2('pengajuanStatus', r.data.pengajuan);
    if (r.data.atlet) upsertLocal('atlet', r.data.atlet);
    if (r.data.riwayat) upsertV2('riwayatAtlet', r.data.riwayat);
    delete PD.ringkas[r.data.pengajuan.IDAtlet];
    rerender(); showToast({ SETUJUI: 'Disetujui', TOLAK: 'Ditolak', KEMBALIKAN: 'Dikembalikan' }[kep], r.message, 'success');
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); if (/sudah|sedang dilengkapi/.test(e.message)) refreshData(false); });
}
function pdBerkas(id, btn) {
  btnBusy(btn, true, 'Membuka…');
  apiT('getBerkasPromdeg', id).then(r => showPreview({ title: r.data.name, name: r.data.name, mime: r.data.mime, base64: r.data.data })).catch(e => showToast('Gagal', e.message, 'danger')).finally(() => btnBusy(btn, false));
}
function pdBatal(id) {
  const p = pdCari(id); if (!p) return;
  confirmModal('Batalkan pengajuan', 'Batalkan pengajuan ' + esc(pdJudul(p).toLowerCase()) + ' untuk <b>' + esc(p.NamaAtlet) + '</b>?', 'Ya, batalkan', () =>
    apiT('batalkanPengajuanStatus', id).then(r => { upsertV2('pengajuanStatus', r.data); rerender(); showToast('Dibatalkan', r.message, 'success'); }).catch(e => showToast('Gagal', e.message, 'danger')));
}

// ─────────────────────────────────────────────── form pelatih
function pdForm(atletId, pid) {
  if (!pdAjukan()) return showToast('Tidak ada akses', 'Pengajuan dilakukan oleh pelatih cabor.', 'warning');
  const p = pid ? pdCari(pid) : null, buka = pdTerbukaAtlet(), pilih = pdAtletSaya().filter(a => !buka[a.ID]), dasar = p ? String(p.Dasar || '').split(',') : [], jenis = p ? p.Jenis : 'PROMOSI', aid = p ? p.IDAtlet : atletId || '';
  if (!p && !pilih.length) return showToast('Tidak ada atlet', 'Semua atlet cabor Anda sudah punya pengajuan yang berjalan.', 'info');
  if (!p && aid && buka[aid]) return pdLihat(buka[aid].ID);
  PD.form = { id: p ? p.ID : '', hapus: false };
  const ulang = p && p.Status === 'DIKEMBALIKAN', V = V215();
  openModal(p ? (ulang ? 'Lengkapi pengajuan — ' : 'Ubah pengajuan — ') + p.NamaAtlet : 'Ajukan promosi atau degradasi',
    (ulang && p.CatatanPemutus ? '<div class="notice notice-amber mb-3"><i class="bi bi-chat-left-text"></i><div><b>Yang perlu dilengkapi:</b> ' + esc(p.CatatanPemutus) + '</div></div>' : '') +
    '<div class="pd-lembar"><section><form id="pdF" class="row g-3" novalidate onsubmit="return false">' +
    '<div class="col-12"><label class="form-label" for="pdAtlet">Atlet <span class="req">*</span></label>' + (p ? '<input class="form-control" id="pdAtlet" value="' + esc(p.NamaAtlet) + '" disabled>'
      : '<select class="form-select" id="pdAtlet" onchange="pdRingkasMuat(this.value,\'pdRingkasF\')"><option value="">Pilih atlet</option>' + pilih.map(a => '<option value="' + a.ID + '" ' + (a.ID === aid ? 'selected' : '') + '>' + esc(a.Nama) + '</option>').join('') + '</select>') + '</div>' +
    '<div class="col-12"><div class="status-pick pd-dua" role="radiogroup" aria-label="Jenis pengajuan">' + [['PROMOSI', 'fit', 'Naik ke PELATDA, PELATNAS, atau pembinaan lain'], ['DEGRADASI', 'unfit', 'Tidak memenuhi target pembinaan']].map(j =>
      '<label><input type="radio" name="pdJenis" value="' + j[0] + '" ' + (jenis === j[0] ? 'checked' : '') + ' onchange="document.getElementById(\'pdTujuanBox\').hidden=this.value!==\'PROMOSI\'"><span class="sp ' + j[1] + '"><b>' + esc((V24().jenisStatus || {})[j[0]] || j[0]) + '</b><small>' + j[2] + '</small></span></label>').join('') + '</div></div>' +
    '<div class="col-sm-7" id="pdTujuanBox" ' + (jenis === 'PROMOSI' ? '' : 'hidden') + '><label class="form-label" for="pdTujuan">Tujuan promosi <span class="req">*</span></label><select class="form-select" id="pdTujuan"><option value="">Pilih tujuan</option>' +
      (V24().tujuanPromosi || []).map(t => '<option ' + (p && p.Tujuan === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>' +
    '<div class="col-sm-5"><label class="form-label" for="pdTglA">Usulan berlaku</label><input type="date" class="form-control" id="pdTglA" value="' + esc(p ? p.TanggalEfektif : todayISO()) + '"></div>' +
    '<div class="col-12"><span class="form-label d-block">Dasar pengajuan</span><div class="pd-dasar">' + Object.keys(V.dasar || {}).map(k => '<label class="chip-check"><input type="checkbox" name="pdDasar" value="' + k + '" ' + (dasar.indexOf(k) > -1 ? 'checked' : '') + '><span>' + esc(V.dasar[k]) + '</span></label>').join('') + '</div></div>' +
    '<div class="col-12"><label class="form-label" for="pdAlasan">Alasan <span class="req">*</span></label><textarea class="form-control" id="pdAlasan" rows="4" maxlength="800" placeholder="Contoh: Juara 1 Kejurda 100 m, catatan waktu turun 0,4 detik dalam enam bulan">' + esc(p ? p.Alasan : '') + '</textarea></div>' +
    (V.lampiran === false ? '' : '<div class="col-12"><label class="form-label" for="pdFile">Lampiran bukti</label>' + (p && p.AdaBerkas ? '<div class="pd-lama" id="pdLama"><i class="bi bi-paperclip"></i><span class="grow text-truncate">' + esc(p.NamaBerkas || 'Lampiran') + '</span><button type="button" class="btn btn-sm btn-danger-soft" onclick="PD.form.hapus=true;document.getElementById(\'pdLama\').remove()">Hapus</button></div>' : '') +
      '<input type="file" class="form-control" id="pdFile" accept="application/pdf,image/*"><div class="form-text">Opsional. PDF atau foto, maksimal 8 MB, misalnya piagam, surat panggilan, atau hasil tes.</div></div>') +
    '</form></section><section class="pd-data"><div class="pd-sub mt-0">Data atlet yang ikut dilihat pemutus</div><div id="pdRingkasF"></div></section></div>',
    '<button class="btn btn-outline-x" data-bs-dismiss="modal">Batal</button><button class="btn btn-red" id="pdKirim" onclick="pdKirimForm()"><i class="bi bi-send"></i> ' + (p ? (ulang ? 'Kirim ulang' : 'Simpan perubahan') : 'Kirim pengajuan') + '</button>', 'xl');
  pdRingkasMuat(aid, 'pdRingkasF');
}
async function pdKirimForm() {
  const g = id => document.getElementById(id), at = g('pdAtlet'), pid = PD.form.id, jenis = document.querySelector('input[name=pdJenis]:checked').value;
  const d = { jenis: jenis, tujuan: jenis === 'PROMOSI' ? g('pdTujuan').value : '', tanggal: g('pdTglA').value, alasan: g('pdAlasan').value.trim(),
    dasar: Array.from(document.querySelectorAll('input[name=pdDasar]:checked')).map(x => x.value) };
  if (!pid && !at.value) return markInvalid(at, 'Pilih atlet.');
  if (jenis === 'PROMOSI' && !d.tujuan) return markInvalid(g('pdTujuan'), 'Pilih tujuan promosi.');
  if (!d.tanggal) return markInvalid(g('pdTglA'), 'Isi tanggal.');
  if (d.alasan.length < 10) return markInvalid(g('pdAlasan'), 'Tuliskan alasan, minimal 10 karakter.');
  const btn = g('pdKirim'), file = g('pdFile') && g('pdFile').files[0];
  btnBusy(btn, true, 'Mengirim…');
  try {
    if (file) d.berkas = await fileToPayload(file, true);
    if (PD.form.hapus) d.hapusBerkas = true;
    const r = pid ? await apiT('ubahPengajuanStatus', pid, d) : await apiT('ajukanStatusAtlet', at.value, d);
    closeModal(); upsertV2('pengajuanStatus', r.data);
    if (App.section === 'promdeg') PD.tab = 'pengajuan';
    rerender(); showToast(pid ? 'Tersimpan' : 'Terkirim', r.message, 'success');
  } catch (e) { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); }
}

// ════════════════════════════════════════════════════════════════════════════
// v2.15.0 — KAMERA LAYAR PENUH
//   Satu kamera untuk semua swafoto: absen masuk/pulang, wajah acuan, presensi layanan, dan logbook.
//   kameraPenuh(opsi) → Promise(hasil foto) atau null bila ditutup. Setelah foto, layar tetap terbuka sampai kpTutup().
// ════════════════════════════════════════════════════════════════════════════
const KP = { o: null, jawab: null, detak: null, asal: null, sibuk: false, abaikanMundur: 0 };

function kameraPenuh(o) {
  if ($('#kp')) kpTutup();
  KP.o = o || {}; KP.sibuk = false; KP.asal = document.activeElement;
  const el = document.createElement('div');
  el.id = 'kp'; el.className = 'kp ' + (KP.o.kelas || '');
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Kamera: ' + (KP.o.judul || 'Swafoto'));
  el.innerHTML = '<div class="cam-box kp-cam" id="kpCam"></div>' +
    '<div class="kp-atas"><button type="button" class="kp-x" onclick="kpBatal()" aria-label="Tutup kamera"><i class="bi bi-x-lg"></i></button>' +
    '<div class="kp-judul"><b>' + esc(KP.o.judul || 'Swafoto') + '</b><small>' + esc(KP.o.sub || '') + (KP.o.jam ? '<span id="kpJam"></span>' : '') + '</small></div></div>' +
    '<div class="kp-bawah"><div class="kp-warn" id="kpWarn" role="status"></div><div class="kp-aba" id="kpAba" aria-live="polite">Wajah di dalam oval, tempat terang</div>' +
    '<button type="button" class="kp-rana" id="kpRana" onclick="kpJepret()" disabled aria-label="' + esc(KP.o.label || 'Ambil foto') + '"><span></span></button><div class="kp-label">' + esc(KP.o.label || 'Ambil foto') + '</div></div>';
  $$('.toast-zone > *').forEach(t => t.remove());                               // pesan lama tidak menutupi kamera
  document.body.appendChild(el);
  document.body.classList.add('kp-on');
  kpLayarPenuh();
  try { history.pushState({ kp: 1 }, ''); } catch (e) {}
  kpDetak();
  clearInterval(KP.detak); KP.detak = setInterval(kpDetak, 300);
  startCamera('#kpCam', { penuh: true }).then(() => { if (!$('#kp')) return stopCamera(); kpDetak(); $('#kpRana').focus({ preventScroll: true }); });
  return new Promise(r => { KP.jawab = r; });
}
/** Di tab peramban HP, bilah alamat ikut disembunyikan (iPhone tidak mendukung; kamera tetap memenuhi halaman). */
function kpLayarPenuh() {
  const d = document.documentElement, app = window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);
  if (app || document.fullscreenElement || !d.requestFullscreen || !(window.matchMedia && matchMedia('(pointer: coarse)').matches)) return;
  try { const p = d.requestFullscreen({ navigationUI: 'hide' }); KP.penuh = true; if (p && p.catch) p.catch(() => { KP.penuh = false; }); } catch (e) { KP.penuh = false; }
}
/** Tiga keadaan tombol rana: belum siap, siap, wajah terbaca. */
function kpDetak() {
  const b = $('#kpRana'); if (!b) return clearInterval(KP.detak);
  const j = $('#kpJam'); if (j) { const d = new Date(); j.textContent = ' · ' + pad(d.getHours()) + '.' + pad(d.getMinutes()) + '.' + pad(d.getSeconds()); }
  if (KP.sibuk) return;
  const siap = (Cam.video && Cam.video.readyState >= 2) || !!Cam.fallback;
  b.disabled = !siap;
  b.classList.toggle('siap', siap && !!Cam.faceOk);
  $('#kp').classList.toggle('kp-tanpa', !Cam.stream);
  const w = $('#kpWarn'), h = KP.o.peringatan ? KP.o.peringatan() : ''; if (w && w._h !== h) { w._h = h; w.innerHTML = h; }
  const a = $('#kpAba');
  if (a) { const t = !siap ? '' : Cam.fallback ? 'Foto siap. Ketuk tombol di bawah.' : Cam.faceOk ? 'Wajah terbaca. Silakan ketuk tombol.' : subOk('sub.wajah') && !Face.ready ? 'Menyiapkan pengenal wajah…' : 'Wajah di dalam oval, tempat terang'; if (a.textContent !== t) a.textContent = t; a.classList.toggle('ok', !!Cam.faceOk && siap); }
}
/** Bagian gambar yang difoto = yang terlihat di layar, dengan perbandingan 3:4 di sekitar oval. */
function kpPotong(v) {
  const box = $('#kpCam'), W = v.videoWidth, H = v.videoHeight;
  if (!box || !W || !H) return { x: 0, y: 0, w: W, h: H };
  const sk = Math.max(box.clientWidth / W, box.clientHeight / H), lw = Math.min(W, box.clientWidth / sk), lh = Math.min(H, box.clientHeight / sk);
  const w = Math.min(lw, lh * 3 / 4), h = w * 4 / 3, y0 = (H - lh) / 2;
  return { x: Math.round((W - w) / 2), y: Math.round(Math.max(y0, Math.min(y0 + lh - h, y0 + lh * 0.43 - h / 2))), w: Math.round(w), h: Math.round(h) };
}
const _captureFace215 = captureFace;
window.captureFace = async function () {
  if (!(Cam.video && Cam.video.readyState >= 2 && Cam.box && Cam.box.id === 'kpCam')) return _captureFace215();
  const p = kpPotong(Cam.video), c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
  c.getContext('2d').drawImage(Cam.video, p.x, p.y, p.w, p.h, 0, 0, p.w, p.h);
  const foto = await compressImage(c, 560, 0.72);
  let fd = null;
  if (subOk('sub.wajah')) {
    try { if (!Face.ready) await Promise.race([loadFace(), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 15000))]); fd = await faceDescriptor(c); } catch (e) { fd = null; }
  }
  return { foto: foto, descriptor: fd ? fd.descriptor : null, kualitas: fd ? fd.score : 0, sumberFoto: 'LIVE' };
};

async function kpJepret() {
  if (KP.sibuk) return;
  KP.sibuk = true;
  const el = $('#kp'), b = $('#kpRana'); b.disabled = true;
  if (KP.o.rekam3) return kpRekam3(el);
  absJepret();
  let cap;
  try { const p = captureFace(); if (Cam.video) Cam.video.pause(); kpProses('Memeriksa foto…'); cap = await p; }
  catch (e) { kpUlang(); return showToast('Kamera belum siap', e.message, 'warning'); }
  if (!el.isConnected) return;
  if (subOk('sub.wajah') && !cap.descriptor) {
    return kpTanya('Wajah kurang jelas', 'Ulangi di tempat lebih terang dengan wajah memenuhi oval. Bila tetap dikirim, absen ditinjau pengawas dulu.', 'Tetap kirim', () => kpSelesai(cap));
  }
  kpSelesai(cap);
}
async function kpRekam3(el) {
  const aba = t => { const a = $('#kpAba'); if (a) { a.textContent = t; a.classList.remove('ok'); } };
  if (!Face.ready) { aba('Menyiapkan pengenal wajah…'); try { await loadFace(); } catch (e) { if (el.isConnected) { kpUlang(); showToast('Pengenal wajah gagal dimuat', 'Periksa koneksi internet lalu coba lagi.', 'danger'); } return; } }
  const ds = []; let foto = '';
  for (let i = 0; i < 3 && el.isConnected; i++) {
    aba('Foto ' + (i + 1) + ' dari 3. Tahan posisi, lihat ke kamera.');
    await new Promise(r => setTimeout(r, 900));
    if (!el.isConnected) return;
    absJepret();
    const c = await captureFace().catch(() => null);
    if (c && c.descriptor) { ds.push(c.descriptor); foto = foto || c.foto; }
  }
  if (!el.isConnected) return;
  if (ds.length < 2) return kpTanya('Wajah kurang jelas', 'Hanya ' + ds.length + ' dari 3 foto yang terbaca. Cari tempat lebih terang, lepas masker atau kacamata gelap, lalu ulangi.', '', null);
  kpSelesai({ foto: foto, descriptor: ds[0].map((_, k) => Math.round(ds.reduce((s, d) => s + d[k], 0) / ds.length * 10000) / 10000), sumberFoto: 'LIVE' });
}
function kpTanya(judul, teks, lanjut, fn) {
  const el = $('#kp'); if (!el) return;
  $$('.kp-proses', el).forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'kp-tanya'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', judul);
  d.innerHTML = '<b>' + esc(judul) + '</b><p>' + esc(teks) + '</p><div>' + (fn ? '<button type="button" class="btn btn-outline-x">' + esc(lanjut) + '</button>' : '') + '<button type="button" class="btn btn-orange"><i class="bi bi-arrow-repeat"></i> Ulangi foto</button></div>';
  el.appendChild(d);
  const b = d.querySelectorAll('button');
  b[b.length - 1].onclick = kpUlang; if (fn) b[0].onclick = () => { d.remove(); fn(); };
  b[b.length - 1].focus();
}
function kpUlang() {
  const el = $('#kp'); if (!el) return;
  $$('.kp-proses, .kp-tanya', el).forEach(x => x.remove());
  KP.sibuk = false;
  if (Cam.video) { try { const p = Cam.video.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  kpDetak();
}
/** Tampilkan "sedang diproses" di atas foto yang membeku. */
function kpProses(teks) {
  const el = $('#kp'); if (!el) return;
  let p = el.querySelector('.kp-proses');
  if (!p) { p = document.createElement('div'); p.className = 'kp-proses'; p.setAttribute('role', 'status'); el.appendChild(p); }
  p.innerHTML = '<span class="spinner-inline"></span> ' + esc(teks);
}
function kpSelesai(cap) { const j = KP.jawab; KP.jawab = null; if (Cam.video) Cam.video.pause(); if (j) j(cap); }
function kpBatal() { const j = KP.jawab; kpTutup(); if (j) j(null); }
/** Tutup kamera. Aman dipanggil berkali-kali. */
function kpTutup(dariMundur) {
  const el = $('#kp'); if (!el) return;
  clearInterval(KP.detak); KP.jawab = null; KP.sibuk = false;
  stopCamera(); Cam.fallback = null; Cam.box = null;
  el.remove(); document.body.classList.remove('kp-on');
  if (KP.penuh && document.fullscreenElement) { try { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  KP.penuh = false;
  if (!dariMundur && history.state && history.state.kp) { KP.abaikanMundur++; history.back(); }
  if (KP.asal && KP.asal.isConnected && KP.asal.focus) KP.asal.focus({ preventScroll: true });
}
window.addEventListener('popstate', () => {                                  // tombol Kembali HP menutup kamera, bukan aplikasi
  if (KP.abaikanMundur) { KP.abaikanMundur--; return; }
  if ($('#kp')) { const j = KP.jawab; kpTutup(true); if (j) j(null); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#kp') && !$('.kp-proses')) kpBatal(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#kp') && Cam.video && !KP.sibuk && Cam.video.paused) { try { Cam.video.play().catch(() => {}); } catch (e) {} } });

/** Masuk ke halaman Absen dari menu di HP → kamera langsung terbuka bila memang waktunya absen. */
function kpOtomatis(paksa) {
  if (App.section !== 'presensi' || $('#kp') || (!paksa && window.innerWidth >= 992)) return;
  const st = absState(), j = pgSlot(App.ui.sesi), m = pgMenit(nowTime());
  if (st.k !== 'masuk' && st.k !== 'pulang') return;
  if (!paksa && pgJadwal() && (!j || (st.k === 'masuk' ? m < pgMenit(j.mulai) - 90 || m > pgMenit(j.selesai) : m < pgMenit(j.selesai) - 15))) return;
  kirimPresensi(st.k === 'masuk' ? 'MASUK' : 'PULANG');
}
const _navigasi215 = navigateTo;
window.navigateTo = function (sec, opts) {
  const dari = App.section;
  if ($('#kp')) kpBatal();
  if (sec === 'presensi' && dari !== 'presensi') App.ui.sesi = absSesiAwal();
  _navigasi215(sec, opts);
  if (sec === 'presensi' && dari !== 'presensi' && !(opts && opts.noHistory)) kpOtomatis(false);
};

// Logbook: rekam wajah petugas lewat kamera layar penuh, pratinjau tampil di formulir.
window.lbRekamWajah = async function (btn) {
  const c = await kameraPenuh({ judul: 'Verifikasi Petugas', sub: 'Logbook kunjungan', label: 'Ketuk untuk merekam wajah' });
  if (!c) return;
  kpTutup();
  Object.assign(App.ui.lbForm, { descriptor: c.descriptor, foto: c.foto, sumberFoto: c.sumberFoto });
  $('#lbFaceSt').innerHTML = c.descriptor ? pill('p-ok', 'bi-check-circle-fill', 'Terekam') : pill('p-warn', 'bi-exclamation-triangle', 'Wajah kurang jelas');
  $('#lbFoto').innerHTML = lbFotoHTML(App.ui.lbForm);
  btn.innerHTML = '<i class="bi bi-camera"></i> Rekam Ulang';
};
function lbFotoHTML(f) { return f.foto ? '<img src="' + f.foto + '" alt="Swafoto petugas">' : '<i class="bi bi-person-bounding-box"></i><span>Kamera terbuka satu layar penuh saat tombol diketuk.</span>'; }

// ════════════════════════════════════════════════════════════════════════════
// v2.15.0 — PENGINGAT ABSEN
//   Notifikasi HP mengikuti jam kerja/jam latihan akun (v27.jamSaya.minggu). Tetap masuk walau aplikasi ditutup.
//   Saat aplikasi terbuka, pengingat tampil sebagai spanduk di atas layar.
// ════════════════════════════════════════════════════════════════════════════
const PG = { sub: null, siap: false, sibuk: false, status: null };

// ── jadwal hari ini ──
function pgMenit(j) { const x = String(j || '').split(':'); return Number(x[0]) * 60 + Number(x[1] || 0); }
function pgJam(m) { return pad(Math.floor(m / 60)) + '.' + pad(m % 60); }
function pgJadwal() { const j = V27().jamSaya || {}; return j.minggu ? j : null; }
function pgJenis() { return (pgJadwal() || {}).jenis || 'LATIHAN'; }
function pgSlot(sesi, hari) { const j = pgJadwal(), d = j && j.minggu[hari === undefined ? new Date().getDay() : hari]; return !d ? null : j.jenis === 'LATIHAN' ? d[sesi] || null : d; }
function pgCfg() { return V2().pengingat || null; }
/** Sama dengan pengingatAcara_() di server. */
function pgAcara(hari) {
  const C = pgCfg(), J = pgJadwal(), out = []; if (!C || !J) return out;
  (J.jenis === 'LATIHAN' ? ['PAGI', 'SORE'] : ['']).forEach(s => {
    const o = pgSlot(s, hari); if (!o || !o.mulai) return;
    const a = pgMenit(o.mulai), z = pgMenit(o.selesai), d = { sesi: s, mulai: o.mulai, selesai: o.selesai };
    out.push(Object.assign({ menit: Math.max(1, a - C.sebelumMasuk), tipe: 'MASUK', susul: false }, d));
    if (C.susulMasuk && a + C.susulMasuk < z) out.push(Object.assign({ menit: a + C.susulMasuk, tipe: 'MASUK', susul: true }, d));
    out.push(Object.assign({ menit: Math.min(1439, z), tipe: 'PULANG', susul: false }, d));
    if (C.susulPulang && z + C.susulPulang < 1440) out.push(Object.assign({ menit: z + C.susulPulang, tipe: 'PULANG', susul: true }, d));
  });
  return out.sort((x, y) => x.menit - y.menit);
}
function pgPerlu(ev) {
  const l = (V2().presensiHariIni || []).filter(r => !ev.sesi || r.Sesi === ev.sesi);
  return ev.tipe === 'MASUK' ? !l.some(r => r.JamMasuk) : l.some(r => r.JamMasuk && !r.JamPulang);
}
function pgIzinHariIni() { const h = todayISO(); return (V2().izin || []).some(i => i.IDAkun === App.user.ID && (i.Status === 'DISETUJUI' || i.Status === 'MENUNGGU') && i.TglMulai <= h && i.TglSelesai >= h); }
function pgTeks(ev) {
  const nm = ev.sesi ? 'Latihan ' + (ev.sesi === 'PAGI' ? 'pagi' : 'sore') : 'Jam kerja', j = s => s.replace(':', '.');
  return ev.tipe === 'MASUK' ? (ev.susul ? ['Anda belum absen masuk', nm + ' sudah dimulai pukul ' + j(ev.mulai) + '.'] : ['Waktunya absen masuk', nm + ' dimulai pukul ' + j(ev.mulai) + '.'])
    : ev.susul ? ['Anda belum absen pulang', nm + ' selesai pukul ' + j(ev.selesai) + '.'] : ['Waktunya absen pulang', nm + ' selesai pukul ' + j(ev.selesai) + '.'];
}
/** Pengingat berikutnya: "hari ini 05.45" / "Senin 05.45". */
function pgBerikut() {
  const kini = pgMenit(nowTime()), h = new Date().getDay();
  for (let i = 0; i < 7; i++) {
    const ev = pgAcara((h + i) % 7).filter(e => !e.susul && (i > 0 ? e.tipe === 'MASUK' : e.menit > kini && (e.tipe === 'PULANG' || pgPerlu(e))))[0];
    if (ev) return (i === 0 ? 'hari ini' : i === 1 ? 'besok' : HARI[(h + i) % 7]) + ' pukul ' + pgJam(ev.menit);
  }
  return '';
}

// ── spanduk saat aplikasi terbuka ──
function pgPeriksa() {
  if (!App.user || !App.data.v2 || !pgCfg() || !pgCfg().aktif || pgIzinHariIni()) return;
  const m = pgMenit(nowTime()), hr = todayISO(), kunci = 'pgt_' + App.user.ID, sudah = store.get(kunci, {}), l = sudah.h === hr ? sudah.l : [];
  const ev = pgAcara().filter(e => e.menit <= m && e.menit > m - 5 && l.indexOf(e.sesi + e.tipe + e.susul) < 0 && pgPerlu(e)).pop();
  if (!ev) return;
  store.set(kunci, { h: hr, l: l.concat(ev.sesi + ev.tipe + ev.susul) });
  if (document.hidden) { if (!PG.sub) pgTampilLokal(ev); return; }
  if (!$('#kp')) pgSpanduk(ev);
}
function pgSpanduk(ev) {
  const t = pgTeks(ev), lama = $('#pgSpanduk'); if (lama) lama.remove();
  const d = document.createElement('div'); d.id = 'pgSpanduk'; d.className = 'pg-spanduk'; d.setAttribute('role', 'alert');
  d.innerHTML = '<i class="bi bi-alarm"></i><div class="grow min-w-0"><b>' + esc(t[0]) + '</b><small>' + esc(t[1]) + '</small></div><button class="btn btn-orange btn-sm" onclick="pgBuka(' + (ev.sesi ? "'" + ev.sesi + "'" : '') + ')">Absen</button>' +
    '<button class="pg-x" aria-label="Tutup pengingat" onclick="this.parentNode.remove()"><i class="bi bi-x-lg"></i></button>';
  document.body.appendChild(d);
  try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch (e) {}
  setTimeout(() => d.remove(), 90000);
}
function pgBuka(sesi) {
  const s = $('#pgSpanduk'); if (s) s.remove();
  if (App.section !== 'presensi') navigateTo('presensi', { noHistory: true });
  if (sesi) { App.ui.sesi = sesi; renderSection('presensi'); }
  kpOtomatis(true);
}
async function pgTampilLokal(ev) {
  try { if (!('Notification' in window) || Notification.permission !== 'granted') return; const r = await navigator.serviceWorker.getRegistration(), t = pgTeks(ev); if (r) r.showNotification(t[0], { body: t[1], icon: 'img/icon-192.png', tag: 'absen-lokal', data: { x: 'absen' } }); } catch (e) {}
}
setInterval(pgPeriksa, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pgPeriksa(); });

// ── perangkat ──
function pgDukung() { return location.protocol === 'https:' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function pgIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }
function pgAppTerpasang() { return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
function pgPerangkat() {
  const u = navigator.userAgent, os = pgIOS() ? 'iPhone/iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Perangkat';
  return os + ' · ' + (/Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : 'Safari');
}
function pgB64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
function pgKirimSub(sub) {
  const j = sub.toJSON();
  return apiT('simpanLanggananNotif', { endpoint: sub.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, perangkat: pgPerangkat() }).then(r => { store.set('pgKirim', { u: App.user.ID, e: sub.endpoint, t: Date.now() }); return r; });
}
function pgCocok(sub) { const k = sub.options && sub.options.applicationServerKey; if (!k) return true; const a = new Uint8Array(k), b = pgB64(pgCfg().kunci); return a.length === b.length && a.every((x, i) => x === b[i]); }
async function pgLangganan() {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !pgCocok(sub)) { await sub.unsubscribe(); sub = null; }
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pgB64(pgCfg().kunci) });
}
/** Setelah masuk: kenali keadaan perangkat, dan segarkan langganan yang memang sudah dinyalakan akun ini. */
async function pgMulai() {
  if (!App.user || !pgCfg() || PG.sibuk) return;
  if (!pgDukung()) { PG.siap = true; return; }
  PG.sibuk = true;
  try {
    const reg = await navigator.serviceWorker.getRegistration(), nyala = store.get('pengingat_' + App.user.ID, 0) === 1;
    PG.sub = reg && nyala ? await reg.pushManager.getSubscription() : null;
    if (nyala && Notification.permission === 'granted' && pgCfg().kunci) {
      if (!PG.sub || !pgCocok(PG.sub)) PG.sub = await pgLangganan();
      const k = store.get('pgKirim', {});
      if (k.u !== App.user.ID || k.e !== PG.sub.endpoint || Date.now() - k.t > 7 * 86400000) await pgKirimSub(PG.sub);
    } else if (nyala && Notification.permission !== 'granted') PG.sub = null;
  } catch (e) { console.warn('pengingat', e.message); }
  PG.sibuk = false; PG.siap = true; pgSegarkan();
}
async function pgNyalakan(btn) {
  btnBusy(btn, true, 'Menyalakan…');
  try {
    const izin = await Notification.requestPermission();
    if (izin !== 'granted') { btnBusy(btn, false); pgSegarkan(); return showToast('Izin belum diberikan', izin === 'denied' ? 'Notifikasi untuk situs ini diblokir. Buka pengaturan situs di peramban, lalu izinkan Notifikasi.' : 'Ketuk Izinkan saat peramban bertanya.', 'warning'); }
    if (!pgCfg().kunci) throw new Error('Server belum menyiapkan kunci notifikasi. Muat ulang halaman lalu coba lagi.');
    PG.sub = await pgLangganan();
    await pgKirimSub(PG.sub);
    store.set('pengingat_' + App.user.ID, 1);
    pgSegarkan();
    pgUji();
  } catch (e) {
    btnBusy(btn, false);
    if (PG.sub) { try { await PG.sub.unsubscribe(); } catch (x) {} PG.sub = null; }
    showToast('Pengingat belum menyala', /push service|AbortError|Registration failed/i.test(e.name + e.message) ? 'Layanan notifikasi peramban tidak bisa dihubungi. Periksa koneksi, lalu coba lagi.' : e.message, 'danger');
  }
}
function pgUji(btn) {
  if (!PG.sub) return;
  if (btn) btnBusy(btn, true, 'Mengirim…');
  apiT('ujiNotif', PG.sub.endpoint).then(r => showToast('Pengingat aktif', r.message, 'success')).catch(e => showToast('Percobaan gagal', e.message, 'warning')).finally(() => { if (btn) btnBusy(btn, false); });
}
async function pgMatikan(btn) {
  btnBusy(btn, true, 'Mematikan…');
  const ep = PG.sub && PG.sub.endpoint;
  try { if (PG.sub) await PG.sub.unsubscribe(); } catch (e) {}
  PG.sub = null; store.set('pengingat_' + App.user.ID, 0); store.del('pgKirim');
  if (ep) apiT('hapusLanggananNotif', ep).catch(() => {});
  pgSegarkan(); showToast('Pengingat dimatikan', 'Perangkat ini tidak lagi menerima pengingat absen.', 'info');
}
const _logout215 = doLogout;
window.doLogout = function () { if (PG.sub) { const s = PG.sub; PG.sub = null; store.del('pgKirim'); try { s.unsubscribe().catch(() => {}); } catch (e) {} } return _logout215(); };   // akun berikutnya di HP ini tidak menerima pengingat akun lama

// ── kartu pengguna ──
function pgKartuHTML(beranda) {
  const C = pgCfg(); if (!C || !C.aktif || !PG.siap || !(a2() || {}).presSelf) return '';
  const lat = pgJenis() === 'LATIHAN', saat = (C.sebelumMasuk ? C.sebelumMasuk + ' menit sebelum ' : 'saat ') + (lat ? 'latihan dimulai' : 'jam kerja dimulai') + ' dan saat ' + (lat ? 'latihan' : 'jam kerja') + ' selesai';
  const bungkus = (ic, judul, teks, aksi) => '<div class="card-x card-pad pg-kartu"><i class="bi ' + ic + '"></i><div class="grow min-w-0"><b>' + judul + '</b><div class="small text-muted">' + teks + '</div></div>' + (aksi ? '<div class="pg-aksi">' + aksi + '</div>' : '') + '</div>';
  if (PG.sub) {
    if (beranda) return '';
    const n = pgBerikut();
    return bungkus('bi-bell-fill text-success', 'Pengingat absen menyala', n ? 'Berikutnya ' + esc(n) + '.' : 'Belum ada jadwal minggu ini.', '<button class="btn btn-sm btn-outline-x" onclick="pgUji(this)">Coba</button><button class="btn btn-sm btn-outline-x" onclick="pgMatikan(this)">Matikan</button>');
  }
  if (beranda && Date.now() - store.get('pgNanti_' + App.user.ID, 0) < 7 * 86400000) return '';
  const nanti = beranda ? '<button class="btn btn-sm btn-outline-x" onclick="store.set(\'pgNanti_\'+App.user.ID,Date.now());pgSegarkan()">Nanti</button>' : '';
  if (!pgDukung()) {
    if (pgIOS() && !pgAppTerpasang()) return bungkus('bi-bell', 'Pengingat absen di iPhone', 'Pasang dulu di layar utama: buka situs ini di Safari, ketuk <b>Bagikan</b>, pilih <b>Tambah ke Layar Utama</b>, lalu buka SI PPLM dari ikonnya.', nanti);
    return beranda ? '' : bungkus('bi-bell-slash', 'Pengingat tidak didukung di peramban ini', 'Gunakan Chrome, Edge, atau Firefox terbaru.', '');
  }
  if (Notification.permission === 'denied') return beranda ? '' : bungkus('bi-bell-slash', 'Notifikasi diblokir', 'Buka pengaturan situs di peramban (ikon di kiri alamat), izinkan <b>Notifikasi</b>, lalu muat ulang halaman.', '');
  return bungkus('bi-bell', 'Nyalakan pengingat absen', 'Notifikasi muncul ' + saat + ', walau aplikasi ditutup.', '<button class="btn btn-sm btn-orange" onclick="pgNyalakan(this)">Nyalakan</button>' + nanti);
}
function pgSegarkan() { $$('.pg-tempat').forEach(x => { x.innerHTML = pgKartuHTML(x.dataset.b === '1'); }); }
const _presensi215 = RENDERERS.presensi;
RENDERERS.presensi = window.renderPresensi = function (el) {
  _presensi215(el);
  const d = el.querySelector('.abs-bantu'); if (d) d.insertAdjacentHTML('beforebegin', '<div class="pg-tempat">' + pgKartuHTML(false) + '</div>');
};
const _beranda215 = fieldHomeHTML;
window.fieldHomeHTML = function (full) {
  const j = pgJadwal() && pgSlot(sesiSekarang()), nm = pgJenis() === 'KERJA' ? 'Jam kerja' : 'Latihan';
  let h = _beranda215(full);
  if (pgJadwal()) h = h.replace(/Mulai \d\d:\d\d WIB/, j ? nm + ' ' + j.mulai.replace(':', '.') + '–' + j.selesai.replace(':', '.') + ' WIB' : 'Tidak ada jadwal ' + nm.toLowerCase());   // jam milik akun ini, bukan jam umum
  const i = h.indexOf('<div class="quick-grid">');
  return i < 0 ? h : h.slice(0, i) + '<div class="pg-tempat" data-b="1">' + pgKartuHTML(true) + '</div>' + h.slice(i);
};
const _notif215 = window.notifications;
window.notifications = function () {
  const out = _notif215(), C = pgCfg();
  if (!C || !C.aktif || !App.user || pgIzinHariIni()) return out;
  const m = pgMenit(nowTime()), l = pgAcara().filter(e => !e.susul && e.menit <= m && pgPerlu(e) && (e.tipe === 'PULANG' || m <= pgMenit(e.selesai)));
  return l.map(e => { const t = pgTeks(e); return { time: todayISO() + 'T' + pad(Math.floor(e.menit / 60)) + ':' + pad(e.menit % 60) + ':00', icon: 'bi-alarm', title: t[0], text: t[1], go: 'presensi' }; }).concat(out);
};
const _boot215 = window.applyBootstrap;
window.applyBootstrap = function (d) {
  _boot215(d);
  if (App._dariSnapshot) return;
  const j = JSON.stringify([App.user && App.user.ID, (pgCfg() || {}).kunci]);
  if (PG.kunciBoot !== j) { PG.kunciBoot = j; PG.siap = false; pgMulai(); }
  setTimeout(pgPeriksa, 1500);
};

// Ketukan pada notifikasi → halaman Absen dengan kamera terbuka
function pgDariNotif() { if (!App.user || !(a2() || {}).presSelf) return false; navigateTo('presensi', { noHistory: true }); kpOtomatis(true); return true; }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.simpas === 'absen') pgDariNotif(); });
if (/[?&]buka=absen\b/.test(location.search)) {
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  const t0 = Date.now(), tm = setInterval(() => { if (App.user && App.section && App.data.v2 && !App._dariSnapshot) { clearInterval(tm); pgDariNotif(); } else if (Date.now() - t0 > 180000) clearInterval(tm); }, 300);
}

// ── pengaturan (Jam Kerja & Latihan) ──
const _jamKerja215 = RENDERERS.jamKerja;
RENDERERS.jamKerja = function (el) {
  _jamKerja215(el);
  const t = el.querySelector('.card-x'); if (!t || !App.k27.cache.jam) return;
  t.insertAdjacentHTML('afterend', '<div class="card-x card-pad mb-3" id="pgAtur">' + pgAturHTML() + '</div>');
  if (!PG.status || Date.now() - PG.statusAt > 60000) pgMuatStatus();
};
function pgMuatStatus() { apiT('getStatusPengingat').then(r => { PG.status = r.data; PG.statusAt = Date.now(); const x = $('#pgAtur'); if (x) x.innerHTML = pgAturHTML(); }).catch(e => { const x = $('#pgAtur'); if (x) x.innerHTML = '<div class="small text-muted">Pengingat absen: ' + esc(e.message) + '</div>'; }); }
function pgAturHTML() {
  const S = PG.status, judul = '<div class="form-section-title mb-1"><i class="bi bi-bell"></i> Pengingat absen</div>';
  if (!S) return judul + skeleton(1);
  const C = S.cfg, mn = (id, lbl, v, ket) => '<div class="col-6 col-lg-3"><label class="form-label" for="' + id + '">' + lbl + '</label><div class="input-group"><input id="' + id + '" type="number" inputmode="numeric" min="0" max="180" class="form-control" value="' + v + '"><span class="input-group-text">menit</span></div><div class="form-text">' + ket + '</div></div>';
  const p = S.periksa.split('|'), jalan = p[0] === todayISO() ? 'hari ini pukul ' + pgJam(Number(p[1]) || 0) : p[0] ? fmtDate(p[0]) : '';
  return judul + '<p class="small text-muted mb-2">Notifikasi HP untuk setiap akun, mengikuti jam di halaman ini. Tidak dikirim bila sudah absen, sedang izin atau sakit, atau hari itu libur.</p>' +
    (!S.siap ? '<div class="notice notice-amber small"><i class="bi bi-exclamation-triangle"></i><div>Tabel pengingat belum ada di database. Jalankan SETUP_SUPABASE.sql versi terbaru.</div></div>' : '') +
    (S.job === false ? '<div class="notice notice-amber small"><i class="bi bi-exclamation-triangle"></i><div>Tugas otomatis 5 menitan belum terpasang, jadi pengingat tidak terkirim. Jalankan <b>installTriggers</b> di editor Apps Script.</div></div>' : '') +
    '<div class="d-flex align-items-center gap-3 my-3"><label class="switch-x"><input type="checkbox" id="pgAktif" aria-labelledby="pgAktifL" ' + (C.aktif ? 'checked' : '') + '><span></span></label><b id="pgAktifL">Kirim pengingat ke semua akun</b></div>' +
    '<div class="row g-3">' + mn('pgSeb', 'Sebelum jam masuk', C.sebelumMasuk, '0 = tepat jam masuk') + mn('pgSus', 'Susulan bila belum masuk', C.susulMasuk, '0 = tanpa susulan') + mn('pgSup', 'Susulan bila belum pulang', C.susulPulang, 'Pengingat pertama tepat jam pulang') +
    '<div class="col-6 col-lg-3 d-flex align-items-center"><button class="btn btn-orange w-100" onclick="pgSimpan(this)"><i class="bi bi-check2"></i> Simpan pengingat</button></div></div>' +
    '<div class="pg-status"><b class="mono">' + S.aktif + ' dari ' + S.total + '</b> akun sudah menyalakan pengingat di HP-nya.' + (jalan ? ' Terakhir diperiksa ' + jalan + '.' : '') +
    (S.hasil && S.hasil.gagal ? ' Pengiriman terakhir: ' + S.hasil.gagal + ' dari ' + S.hasil.kirim + ' gagal.' : '') + (S.belum.length ? ' <button class="btn btn-link btn-sm p-0 align-baseline" onclick="pgBelum()">Lihat yang belum</button>' : '') + '</div>';
}
function pgSimpan(btn) {
  const g = id => document.getElementById(id);
  btnBusy(btn, true, 'Menyimpan…');
  apiT('simpanPengingat', { aktif: g('pgAktif').checked, sebelumMasuk: g('pgSeb').value, susulMasuk: g('pgSus').value, susulPulang: g('pgSup').value }).then(r => {
    PG.status.cfg = r.data; if (V2().pengingat) Object.assign(V2().pengingat, r.data); $('#pgAtur').innerHTML = pgAturHTML(); showToast('Tersimpan', r.message, 'success');
  }).catch(e => { btnBusy(btn, false); showToast('Gagal', e.message, 'danger'); });
}
function pgBelum() {
  const S = PG.status;
  openModal('Belum menyalakan pengingat', '<p class="small text-muted">Setiap orang menyalakan sendiri dari halaman <b>Absen</b> di HP-nya.</p><div class="d-flex flex-wrap gap-2 mb-3">' + S.perPeran.map(p => '<span class="pill ' + (p.aktif === p.total ? 'p-ok' : 'p-mute') + '">' + esc(p.peran) + ' ' + p.aktif + '/' + p.total + '</span>').join('') + '</div>' +
    '<div class="table-wrap"><table class="table-x"><thead><tr><th>Nama</th><th>Peran</th><th>Cabor</th></tr></thead><tbody>' + S.belum.map(x => '<tr><td><b>' + esc(x.Nama) + '</b></td><td>' + esc(x.Peran) + '</td><td>' + esc(x.Cabor || '—') + '</td></tr>').join('') + '</tbody></table></div>', undefined, 'lg');
}
