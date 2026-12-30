/* Evenkeel: menyalakan layar pertama. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, IK = root.BPIkon, T = root.T;
  [['aturPantau', 'lapis'], ['saringWhale', 'lapis'], ['setelan', 'setelan'], ['tambahPosisi', 'tambah'], ['jurnal', 'jurnal'], ['kembali', 'kiri'], ['bukaCari', 'cari'], ['bagi', 'bagi']].forEach(function (x) { document.querySelectorAll('[data-aksi=' + x[0] + ']').forEach(function (b) { if (!b.firstChild) b.innerHTML = IK(x[1]); }); });
  var ak = $('aksiPair').children; ak[0].innerHTML = '<span>' + T('Posisi saya') + '</span>'; ak[1].innerHTML = '<span>' + T('Lihat rencana') + '</span>';
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-aksi]'); if (!b) return; var k = b.dataset.aksi;
    if (k === 'tema') { BP.getar(); BP.tema(BP.gelap ? 'terang' : 'gelap'); } if (k === 'kembali') BP.mundur(); if (k === 'bagi') BP.bagi(); if (k === 'bukaCari') { BP.niat = null; $('pair').value = ''; BP.ke('cari'); } if (k === 'aturPantau' || k === 'setelan') BP.ke('setelan'); if (k === 'saringWhale') BP.saringWhale(); if (k === 'jurnal') BP.ke('jurnal'); if (k === 'tambahPosisi') { BP.niat = 'posisi'; $('pair').value = ''; BP.ke('cari'); }
  });
  BP.pada('keluar', function (n) { if (n === 'cari') setTimeout(function () { if (BP.layar !== 'pair') BP.niat = null; }, 0); });
  var naikVersi = S.risikoLama == null, naik22 = !(S.versi >= 22); if (naikVersi) { S.risikoLama = 1; if (S.risiko === 1) S.risiko = 0.5; BP.simpanSetelan(); } // bawaan versi 1.0 adalah 1%, hasil uji menyarankan 0.5%
  if (S.tf && !root.BPFeed.DUR[S.tf]) S.tf = '15m';
  BP.setPasar(S.pasar); BP.bacaPantau();
  if (naik22) { S.versi = 22; BP.simpanSetelan(); BP.atur({ zona: true, maksHari: 0, langsung: 2, ramai: BP.P.atur.ramai === 30 || BP.P.atur.ramai === 50 ? 60 : BP.P.atur.ramai }, true); } // versi 2.2: kabar zona untuk semua pair yang lolos saringan, tanpa batas harian
  BP.tema(); BP.kaca(); BP.mulaiLayar(); BP.segarPantau();
  root.BPbuka = function (p) { BP.tutupLembar(); BP.buka(p, { nama: true, panel: 'rencana' }); };
  var h = decodeURIComponent(location.hash.slice(1)); if (h.indexOf('buka=') === 0) root.BPbuka(h.slice(5)); else if (h.indexOf('masuk=') === 0) { history.replaceState(null, '', location.pathname); h = h.slice(6).split('/'); root.BPmasuk(h[0], h[1]); } else if (h === 'sinyal' || h === 'setelan') { BP.ke(h); history.replaceState(null, '', location.pathname); } else if (h === 'pulih') { var t = BP.baca('terakhir', []); if (t[0]) BP.buka(t[0], { nama: true }); }
  else if (!(BP.baca('kenal', 0) >= 22) && !BP.P.atur.aktif) { BP.simpan('kenal', 22); setTimeout(function () { if (!BP.P.atur.aktif && $('lembar').hidden && BP.layar === 'pasar') BP.ajakPantau(); }, 3600); }
  (function tutupPembuka() { // pembuka berjalan sambil data diambil; begitu animasinya selesai layar langsung terbuka
    var el = $('pembuka'), cepat = document.documentElement.dataset.cepat, sisa = cepat ? 0 : Math.max(0, 1950 - (Date.now() - (root.__awal || 0))); setTimeout(function () { el.classList.add('pergi'); setTimeout(function () { el.remove(); }, 340); }, sisa);
  })();
})(typeof self !== 'undefined' ? self : this);
