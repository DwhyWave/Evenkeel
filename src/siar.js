/* Evenkeel: harga live banyak koin sekaligus. Satu sambungan Binance membawa semua koinnya tiap detik; koin yang tidak ada di sana lewat bursa asalnya. */
(function (root) {
  'use strict';
  var BP = root.BP, X = root.BPFeed, R = root.BPArus;
  // o: {koin: [{b: 'BTC', s: 'BTC_USDT'}], harga(b, p), status(live), ringan: hanya koin yang ada di Binance}. Harga selalu per nama di daftar pasar (1000PEPE tetap per 1000 keping).
  root.BPSiar = function (o) {
    var mati = false, kabel = null, lain = [], balik = {}, live = false, jaga, m = BP.M.futures;
    function status(y) { if (y !== live && !mati) { live = y; o.status(y); } }
    function lewatDaftar(a) { // ticker per koin dari bursa daftar
      if (!a.length || !m) return; var g = {}; a.forEach(function (k) { var r = m.peta[k.b + 'USDT']; if (r && r.bursa) (g[r.bursa] = g[r.bursa] || {})[r.sim] = k.b; }); lain.forEach(function (x) { x.stop(); });
      lain = Object.keys(g).map(function (b) { var nm = g[b], h = new X.Harga({ bursa: b, pasar: 'futures', maks: 250, harga: function (s, d) { if (mati || !nm[s] || !(d.p > 0)) return; status(true); o.harga(nm[s], d.p); } }); h.set(Object.keys(nm)); return h; });
    }
    R.peta('Binance').then(function (pb) {
      if (mati) return; var sisa = [];
      o.koin.forEach(function (k) { var u = X.urai(k.b), x = pb[u[0]]; if (x) balik[x[0]] = [k.b, u[1] / x[2]]; else sisa.push(k); });
      kabel = new X.Kabel({ url: 'wss://fstream.binance.com/market/ws/!miniTicker@arr', buka: function () { return []; }, hidup: function (y) { if (!y && !lain.length) status(false); }, pesan: function (a) {
        if (mati || !Array.isArray(a)) return; clearTimeout(jaga); status(true); a.forEach(function (t) { var b = balik[t.s]; if (b && +t.c > 0) o.harga(b[0], t.c * b[1]); });
      } });
      if (!o.ringan) lewatDaftar(sisa); jaga = setTimeout(function () { if (!mati) lewatDaftar(cadangan()); }, 5000); // Binance tidak menjawab: lewat bursa daftar
    }, function () { if (!mati) lewatDaftar(cadangan()); });
    function cadangan() { return o.ringan ? o.koin.slice(0, 60) : o.koin; }
    this.stop = function () { mati = true; clearTimeout(jaga); if (kabel) kabel.stop(); lain.forEach(function (x) { x.stop(); }); };
  };
})(typeof self !== 'undefined' ? self : this);
