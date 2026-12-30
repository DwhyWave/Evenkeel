/* Evenkeel: kapitalisasi pasar tiap koin dan angka pasar keseluruhan. Sumbernya CoinGecko, disimpan 6 jam, lalu mengikuti harga live. */
(function (root) {
  'use strict';
  var BP = root.BP, X = root.BPFeed, GECKO = 'https://api.coingecko.com/api/v3/', UMUR = 216e5;
  var D = BP.baca('kap', { t: 0, m: {} }), janji = null, G = BP.baca('global', null), janjiG = null, FG = BP.baca('takut', null), janjiF = null;

  /* Simbol yang sama dipakai banyak koin, jadi tiga kandidat terbesar disimpan dan yang harganya cocok yang dipakai. */
  function gabung(m, a) { a.forEach(function (c) { var y = String(c.symbol || '').toUpperCase(); if (!y || !(c.market_cap > 0) || !(c.current_price > 0)) return; (m[y] = m[y] || []).push([Math.round(c.market_cap), c.current_price]); if (m[y].length > 3) m[y].length = 3; }); }
  function muat() {
    if (Date.now() - D.t < UMUR) return Promise.resolve(D); if (janji) return janji; var m = {}, i = 0;
    function halaman() { return X.ambil(GECKO + 'coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=' + (++i), 20000).then(function (a) { if (!Array.isArray(a)) throw X.galat('rusak'); gabung(m, a); D = { t: i === 4 ? Date.now() : Date.now() - UMUR + 6e5, m: m }; BP.simpan('kap', D); BP.panggil('kap'); if (i < 4 && a.length === 250) return new Promise(function (ok) { setTimeout(ok, 2200); }).then(halaman); }); }
    return janji = halaman().then(function () { janji = null; return D; }, function (e) { janji = null; if (i > 1) return D; throw e; });
  }
  function dari(base, p) { // kap pasar pada harga p, atau null kalau koinnya tidak dikenali
    var u = X.urai(base), a = D.m[u[0]], h = p / u[1], i, r, t = null, b = 9; if (!a || !(h > 0)) return null;
    for (i = 0; i < a.length; i++) { r = Math.abs(Math.log(h / a[i][1])); if (r < b) { b = r; t = a[i]; } } return b < 0.5 ? t[0] * h / t[1] : null;
  }

  /* Pasar keseluruhan: kap total, dominasi, dan indeks takut dan serakah. */
  function global() {
    if (G && Date.now() - G.t < 3e5) return Promise.resolve(G); if (janjiG) return janjiG;
    return janjiG = X.ambil(GECKO + 'global', 15000).then(function (r) { var d = r.data; janjiG = null; if (!d || !d.total_market_cap) throw X.galat('rusak'); G = { t: Date.now(), kap: d.total_market_cap.usd, ubah: d.market_cap_change_percentage_24h_usd / 100, vol: d.total_volume.usd, btc: d.market_cap_percentage.btc / 100, eth: d.market_cap_percentage.eth / 100 }; BP.simpan('global', G); return G; }, function (e) { janjiG = null; if (G) return G; throw e; });
  }
  function takut() { // 0 sangat takut, 100 sangat serakah; diperbarui sekali sehari oleh sumbernya
    if (FG && Date.now() - FG.t < 18e5) return Promise.resolve(FG); if (janjiF) return janjiF;
    return janjiF = X.ambil('https://api.alternative.me/fng/?limit=8', 15000).then(function (r) { janjiF = null; var a = r.data; if (!Array.isArray(a) || !a.length) throw X.galat('rusak'); FG = { t: Date.now(), n: +a[0].value, lalu: a[1] ? +a[1].value : null, minggu: a[7] ? +a[7].value : null }; BP.simpan('takut', FG); return FG; }, function (e) { janjiF = null; if (FG) return FG; throw e; });
  }
  root.BPKap = { muat: muat, dari: dari, global: global, takut: takut, ada: function () { return Object.keys(D.m).length > 0; } };
})(typeof self !== 'undefined' ? self : this);
