/*! SIMPAS Terpadu PPLM DKI Jakarta — v2.6.1 · js/fitur.js
 *  v2.6.1: absensi ramah HP · v2.6.0: Tes psikologi dinamis & terawasi · Pengajuan layanan medis oleh pelatih · Kondisi awal & progres atlet · Fitur setiap akun
 *  Dimuat SETELAH js/app.js. Mengganti fungsi lama lewat window.<nama> = function … (bukan deklarasi ulang). */

const V26 = () => (V2().v26 || { kap: {}, psi: {}, pengajuan: [], progres: [], aspek: {}, rekomendasi: {}, pelanggaran: {}, jenisLayanan: [] });
const F26 = { gbr: {}, audio: null, suaraAktif: false };

// ════════════════════════════════════════════════════════════
// MENU, RENDERER, LENCANA
// ════════════════════════════════════════════════════════════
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
    nama.replace(/[<&>"]/g, '') + ' · ' + todayISO() + ' · SIMPAS</text></svg>');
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
    if (k === 'printscreen' || e.keyCode === 44) { e.preventDefault(); try { const p = navigator.clipboard && navigator.clipboard.writeText('Tangkapan layar tes SIMPAS tidak diizinkan.'); if (p && p.catch) p.catch(() => {}); } catch (x) {} ujiPelanggaran('SCREENSHOT', 'tombol PrintScreen'); return; }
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
  const S = App.prg26, semua = v.progres || [], atlet = is('ATLET') ? [] : prgAtletList();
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
    tulis.length && S.atlet ? '<button class="btn btn-outline-x" onclick="prgForm(\'AWAL\')"><i class="bi bi-flag"></i> Isi Kondisi Awal</button><button class="btn btn-orange" onclick="prgForm(\'PROGRES\')"><i class="bi bi-plus-lg"></i> Isi Progres</button>' : '') +
    (is('ATLET') ? '' : '<div class="filter-bar mb-3"><select class="form-select" style="max-width:360px" onchange="App.prg26.atlet=this.value;App.prg26.ind=\'\';renderSection(\'progres\')" aria-label="Pilih atlet">' +
      atlet.map(a => '<option value="' + a.ID + '"' + (a.ID === S.atlet ? ' selected' : '') + '>' + esc(a.Nama) + ' — ' + esc(a.Cabor) + (semua.some(r => r.IDAtlet === a.ID) ? '' : ' (belum ada data)') + '</option>').join('') + '</select>' +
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
  pasang: 'Pasang SIMPAS di HP/komputer', persetujuan: 'Setujui akun baru', statusAtlet: 'Promosi, degradasi & riwayat atlet', soapTw: 'Pemeriksaan triwulan', cabor: 'Data cabang olahraga',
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
  el.innerHTML = pageHead('Bantuan', 'Fitur Setiap Akun', 'Daftar menu dan fitur yang didapat setiap jenis akun di SIMPAS. Pilih jenis akun untuk melihat rinciannya.') +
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
    ['Lihat fitur sebelum mendaftar', 'Di formulir <b>Daftar</b>, setelah memilih <b>Daftar Sebagai</b>, kotak <b>Fitur akun</b> menampilkan menu yang akan Anda dapatkan. Daftar lengkap ada di menu <b>Fitur Setiap Akun</b>.'],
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
      ['Siapkan sekali', 'Ketuk tombol oranye <b>Absen</b> di tengah bilah bawah (atau menu <b>Presensi</b>). Izinkan <b>kamera</b> dan <b>lokasi</b> saat diminta, lalu tekan <b>Rekam Wajah Acuan</b> — 3 foto diambil otomatis. Cari tempat terang, wajah menghadap kamera, tanpa masker.'],
      ['Absen masuk', 'Sampai di lokasi latihan → ketuk <b>Absen</b> → tunggu label hijau <b>Di area venue</b> → hadapkan wajah ke oval sampai tombol bercahaya hijau → tekan <b>Absen Masuk</b>. Layar konfirmasi menampilkan jam masuk dan status (tepat waktu/terlambat/ditinjau).'],
      ['Absen pulang', 'Selesai latihan → ketuk <b>Absen</b> lagi → tekan <b>Absen Pulang</b> (tombol biru). Lupa absen pulang? Ajukan koreksi lewat admin/monitoring.'],
      ['Presensi layanan medis', 'Datang ke dokter/fisioterapi/masseur/psikolog → <b>Presensi Layanan Medis</b> → pilih jenis layanan dan petugas → <b>Presensi & Masuk Antrean</b>. Pelatih/monitoring yang mendampingi memilih <b>Dampingi</b>.'],
      ['Sinyal hilang', 'Presensi tetap tersimpan di HP (label <b>Offline</b> / <b>menunggu kirim</b>) dan terkirim otomatis saat sinyal kembali. Jangan hapus data situs sebelum terkirim.'],
      ['Kamera atau lokasi tidak bisa', 'Ketuk label lokasi/wajah di atas kamera untuk melihat penyebab dan cara mengizinkan kamera & lokasi di Android (Chrome) maupun iPhone (Safari).'],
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
    '<small class="text-muted">Terima kasih. Kamera dimatikan untuk menghemat baterai.</small></div>';
}
function absPeringatan() {
  const el = $('#absWarn'); if (!el) return;
  const st = absState();
  if (st.k !== 'masuk' && st.k !== 'pulang') { el.innerHTML = ''; return; }
  const g = absGeoInfo(), m = [];
  if (g.st === 'bad' && g.d != null) m.push('Anda ' + absJarak(g.d) + ' dari ' + g.venue + ' (di luar area). Absen tetap tercatat, tetapi ditinjau pengawas.');
  else if (g.tolak) m.push('Izin lokasi ditolak. Ketuk label “Lokasi ditolak” untuk cara mengaktifkan.');
  if (st.k === 'masuk' && absTelat()) m.push('Sudah lewat batas toleransi — absen tercatat terlambat.');
  if (!navigator.onLine) m.push('Sedang offline — absen disimpan di HP dan terkirim otomatis saat ada sinyal.');
  else if (antrean().length) m.push(antrean().length + ' data presensi masih di HP dan sedang menunggu dikirim.');
  el.innerHTML = m.map(x => '<div><i class="bi bi-exclamation-triangle"></i> ' + esc(x) + '</div>').join('');
}
function absGeo() { const c = $('#absCek'); if (c) c.innerHTML = absChipsHTML(); absPeringatan(); }
function absSesi(x) { App.ui.sesi = x; renderSection('presensi'); }

RENDERERS.presensi = window.renderPresensi = function (el) {
  if (!a2().presSelf) { el.innerHTML = emptyState('bi-person-x', 'Presensi tidak berlaku', 'Peran Anda tidak melakukan presensi harian.'); return; }
  const cfg = V2().presensiCfg || {};
  App.ui.sesi = App.ui.sesi || sesiSekarang();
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
    (st.k === 'selesai' ? absSelesaiHTML(r) : '<div class="cam-box abs-cam" id="presCam"></div>') +
    '<div class="abs-dock">' + absDockHTML(st) + '</div>' +
    '<div id="presResult">' + presResultHTML(r) + '</div>' +
    '<details class="acc-x abs-bantu"><summary><span class="no"><i class="bi bi-question-circle"></i></span><span class="grow">Kamera atau lokasi tidak bisa?</span></summary><div class="acc-body">' + absLangkahIzinHTML() + '</div></details>' +
    '</div>';
  if (st.k === 'selesai') stopCamera(); else startCamera('#presCam');
  getPosition().then(absGeo);
  watchGeo(absGeo);
  absPeringatan();
  clearInterval(App._clk);
  App._clk = setInterval(() => {
    const c = $('#presClock');
    if (!c || App.section !== 'presensi') return clearInterval(App._clk);
    const t = new Date(); c.innerHTML = nowTime() + '<small>:' + pad(t.getSeconds()) + '</small>';
    const b = $('#btnAbsen'); if (b && !b.disabled) b.classList.toggle('siap', !!Cam.faceOk);
  }, 1000);
};

function absLangkahIzinHTML() {
  return '<div class="abs-izin"><b><i class="bi bi-android2"></i> Android (Chrome)</b><ol><li>Ketuk ikon di kiri alamat situs (gembok / ⓘ) → <b>Izin</b> → <b>Kamera</b> dan <b>Lokasi</b> → <b>Izinkan</b>.</li>' +
    '<li>Nyalakan <b>Lokasi</b> HP: tarik panel notifikasi dari atas → ikon <b>Lokasi</b>.</li><li>Muat ulang halaman.</li></ol>' +
    '<b><i class="bi bi-apple"></i> iPhone (Safari)</b><ol><li>Ketuk ikon menu halaman (<b>aA</b>) di bilah alamat → <b>Pengaturan Situs Web</b> → <b>Kamera</b> dan <b>Lokasi</b>: <b>Izinkan</b>.</li>' +
    '<li>Bila masih gagal: <b>Pengaturan</b> → <b>Privasi & Keamanan</b> → <b>Layanan Lokasi</b> nyala → <b>Situs Web Safari</b> → <b>Saat Menggunakan App</b>.</li><li>Muat ulang halaman.</li></ol>' +
    '<p class="small text-muted mb-0">Aplikasi yang dipasang di layar utama memakai izin peramban tempat ia dipasang (Chrome atau Safari). Kamera tetap tidak bisa? Tombol <b>Ambil foto dengan kamera HP</b> muncul di kotak kamera; fotonya ditinjau pengawas.</p></div>';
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
  const b = $('#presCam') || $('#layCam'); if (!b) return;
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

/** Kirim presensi — logika sama dengan versi lama, ditambah efek jepret & layar konfirmasi besar. */
window.kirimPresensi = async function (tipe, btn) {
  const s = App.ui.sesi;
  btnBusy(btn, true, 'Memotret…');
  absJepret();
  let cap;
  try { cap = await captureFace(); }
  catch (e) { btnBusy(btn, false); return showToast('Kamera belum siap', e.message, 'warning'); }
  if (subOk('sub.wajah') && !cap.descriptor) {
    const lanjut = await confirmP('Wajah kurang jelas', 'Wajah tidak terbaca jelas pada foto. Ulangi di tempat lebih terang dengan wajah memenuhi oval, atau tetap kirim untuk ditinjau pengawas.', 'Tetap Kirim');
    if (!lanjut) { btnBusy(btn, false); return; }
  }
  btn.innerHTML = '<span class="spinner-inline"></span> Mengirim…';
  const pos = Geo.pos || await getPosition(8000);
  const payload = Object.assign({ tipe: tipe, sesi: s, lat: pos ? pos.latitude : null, lng: pos ? pos.longitude : null, akurasi: pos ? pos.accuracy : null,
    deviceId: devId(), idLokal: uid(), clientTime: new Date().toISOString() }, cap);
  delete payload.kualitas;
  const cur = presSesi(s);
  const temp = Object.assign({}, cur || { ID: payload.idLokal, Sesi: s, Tanggal: todayISO(), IDAkun: App.user.ID }, tipe === 'MASUK' ? { JamMasuk: nowTime() + ':00' } : { JamPulang: nowTime() + ':00' }, { _pending: 'kirim' });
  upsertPresToday(temp);
  apiT('submitPresensi', payload).then(r => {
    upsertPresToday(r.data);
    renderSection('presensi');
    absSukses(tipe, r.data, cap.foto, 'ok');
  }).catch(e => {
    if (isNetErr(e) && subOk('sub.offline')) {
      enqueue('submitPresensi', payload);
      temp._pending = 'antre'; upsertPresToday(temp);
      renderSection('presensi');
      absSukses(tipe, temp, cap.foto, 'antre');
    } else {
      const l = App.data.v2.presensiHariIni; const i = l.indexOf(temp); if (i > -1) { if (cur) l[i] = cur; else l.splice(i, 1); }
      try { if (navigator.vibrate) navigator.vibrate(220); } catch (x) {}
      showToast('Presensi gagal', e.message, 'danger'); renderSection('presensi');
    }
  });
};

/** Rekam wajah acuan: 3 foto dengan aba-aba di kamera, kilat jepret, dan getar. */
window.daftarWajahSaya = async function (btn) {
  btnBusy(btn, true, 'Memuat pengenal wajah…');
  try { await loadFace(); } catch (e) { btnBusy(btn, false); return showToast('Pengenal wajah gagal dimuat', 'Periksa koneksi internet lalu coba lagi.', 'danger'); }
  const ds = []; let foto = '';
  for (let i = 0; i < 3; i++) {
    btn.innerHTML = '<span class="spinner-inline"></span> Foto ' + (i + 1) + ' dari 3 — tahan posisi…';
    const h = $('#camHint'); if (h) h.innerHTML = '<b>' + (i + 1) + '/3</b> Tahan posisi, lihat ke kamera';
    await new Promise(r => setTimeout(r, 900));
    absJepret();
    const c = await captureFace().catch(() => null);
    if (c && c.descriptor) { ds.push(c.descriptor); foto = foto || c.foto; }
  }
  if (ds.length < 2) { btnBusy(btn, false); return showToast('Wajah kurang jelas', 'Hanya ' + ds.length + ' foto yang terbaca. Cari tempat lebih terang dan ulangi.', 'warning'); }
  const avg = ds[0].map((_, k) => Math.round(ds.reduce((s, d) => s + d[k], 0) / ds.length * 10000) / 10000);
  apiT('daftarWajah', { descriptor: avg, foto: foto, kualitas: 90 }).then(r => {
    App.data.v2.wajahSaya = r.data.status;
    try { if (navigator.vibrate) navigator.vibrate([40, 50, 140]); } catch (e) {}
    showToast('Wajah acuan tersimpan', r.message, 'success');
    rerender();
  }).catch(e => { showToast('Gagal', e.message, 'danger'); btnBusy(btn, false); });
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
  const cam = $('#layCam', el); if (cam) cam.classList.add('lay-cam');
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
