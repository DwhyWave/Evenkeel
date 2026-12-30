/* Evenkeel: layar Analisa. Menyatukan ikhtisar pasar, RSI, MACD, dan whale di bawah satu tab. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, T = root.T, TAB = [['ikhtisar', T('Ikhtisar')], ['rsi', 'RSI'], ['macd', 'MACD'], ['whale', T('Whale')]];
  if (!S.anTab) S.anTab = 'ikhtisar';
  function tab() { BP.tabTeks('tabAnalisa', TAB, S.anTab, pilih); BP.tabTeks('tabAnalisa2', TAB, 'whale', pilih); }
  function pilih(t) { S.anTab = t; BP.simpanSetelan(); if (root.scrollY > 0) root.scrollTo(0, 0); if (t === 'whale') { BP.ke('whale', { mundur: true }); return; } if (BP.layar !== 'analisa') { BP.ke('analisa', { mundur: true }); return; } isi(); }
  function isi() { // hanya satu bagian yang hidup, supaya data dan baterai tidak terbuang
    var t = S.anTab, k = t === 'ikhtisar'; BP.pilihTab('tabAnalisa', t); $('anIkhtisar').hidden = !k; $('anIndikator').hidden = k; if (k) { root.BPIndikator.stop(); root.BPIkhtisar.tampil(); } else { root.BPIkhtisar.stop(); root.BPIndikator.tampil(t); }
  }
  tab(); BP.pilihTab('tabAnalisa2', 'whale');
  BP.pada('masuk', function (n) { if (n === 'analisa') { if (S.anTab === 'whale') S.anTab = 'ikhtisar'; isi(); } if (n === 'whale') { S.anTab = 'whale'; BP.pilihTab('tabAnalisa2', 'whale'); } });
  BP.pada('keluar', function (n) { if (n === 'analisa') { root.BPIndikator.stop(); root.BPIkhtisar.stop(); } });
  BP.tujuan = function (n) { return n === 'analisa' && S.anTab === 'whale' ? 'whale' : n; }; // tab Analisa membuka bagian yang terakhir dilihat
})(typeof self !== 'undefined' ? self : this);
