/* Evenkeel: denyut pasar. Harga live semua koin dipakai bersama oleh layar Pasar dan Analisa, dan candle BTC yang jadi acuan pasar. */
(function (root) {
  'use strict';
  var BP = root.BP, X = root.BPFeed, F = root.BPFmt, P = {}, siar = null, pakai = {}, jam = null, live = false;
  function hidupkan() {
    if (siar || document.hidden) return; var m = BP.M.futures; if (!m) return void BP.muatPasar('futures', 12e4).then(function () { if (Object.keys(pakai).length) hidupkan(); }, function () { });
    siar = new root.BPSiar({ ringan: true, koin: m.a.filter(function (r) { return !r.lain && r.vol >= 5e5; }).map(function (r) { return { b: r.base, s: r.sim }; }), harga: function (b, p) { P[b] = p; }, status: function (y) { live = y; BP.panggil('nadi'); } });
    clearInterval(jam); jam = setInterval(function () { BP.panggil('nadi'); }, 1000);
  }
  function matikan() { if (siar) siar.stop(); siar = null; clearInterval(jam); live = false; P = N.p = {}; }
  var N = BP.nadi = {
    p: P, live: function () { return live; }, mulai: function (n) { pakai[n] = 1; hidupkan(); }, stop: function (n) { delete pakai[n]; if (!Object.keys(pakai).length) matikan(); },
    harga: function (r) { return P[r.base] || r.p; }, ubah: function (r) { return P[r.base] && r.ubah != null ? P[r.base] * (1 + r.ubah) / r.p - 1 : r.ubah; }, // r: baris di daftar pasar
    ramai: function (min) { var m = BP.M.futures; return m ? m.a.filter(function (r) { return !r.lain && r.vol >= (min || 1e6); }) : []; }
  };
  BP.pada('tidur', matikan); BP.pada('bangun', function () { if (Object.keys(pakai).length) hidupkan(); });

  /* Candle BTC: acuan kondisi pasar, dan pembanding korelasi di halaman pair. Diambil ulang setelah candle 1 jam tutup. */
  var B = null, janji = null;
  BP.btc = function () {
    var j = Math.floor((BP.kini() - 15) / 3600); if (B && B.j === j) return Promise.resolve(B); if (janji) return janji;
    return janji = X.cari(F.pair('BTCUSDT.P'), 'futures', '').then(function (src) { function c(tf, n) { return X.candle(src.bursa, 'futures', src.simbol, tf, n, src.info); } return Promise.all([c('1h', 1000), c('1d', 400)]).then(function (d) { janji = null; return B = { j: j, h1: d[0], d1: d[1], src: src, r: root.BPEngine.analisa({ h1: d[0], d1: d[1], m15: null, now: BP.kini(), harga: src.info.harga }) }; }); }).catch(function (e) { janji = null; if (B) return B; throw e; });
  };
})(typeof self !== 'undefined' ? self : this);
