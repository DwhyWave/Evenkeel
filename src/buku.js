/* Evenkeel: order book live. Salinan penuh diambil sekali, lalu perubahan dari bursa diterapkan satu per satu. Bursa tanpa jalur ini diambil ulang tiap detik. */
(function (root) {
  'use strict';
  var X = root.BPFeed, ambil = X.ambil;
  function q1() { return 1; } function kt(i) { return i.kontrak || 1; }
  function BN(u, w, tiap, spot) { return { url: function (y) { return w + y.toLowerCase() + '@depth@' + tiap; }, salin: function (y) { return ambil(u + 'depth?limit=1000&symbol=' + y).then(function (r) { if (!r.bids) throw X.galat('rusak'); return { v: r.lastUpdateId, b: r.bids, a: r.asks }; }); },
    baca: function (m) { return m.e === 'depthUpdate' ? { dari: m.U, v: m.u, lalu: spot ? m.U - 1 : m.pu, b: m.b, a: m.a } : null; }, k: q1 }; }
  function BB(kat) { return { url: function () { return 'wss://stream.bybit.com/v5/public/' + kat; }, buka: function (y) { return { op: 'subscribe', args: ['orderbook.200.' + y] }; }, ping: { op: 'ping' }, baca: function (m) { return /^orderbook/.test(m.topic || '') ? { penuh: m.type === 'snapshot', v: m.data.u, b: m.data.b, a: m.data.a } : null; }, k: q1 }; }
  function OK(ft) { return { url: function () { return 'wss://ws.okx.com/ws/v5/public'; }, buka: function (y) { return { op: 'subscribe', args: [{ channel: 'books', instId: y }] }; }, ping: 'ping', baca: function (m) { var d = m.arg && m.arg.channel === 'books' && m.data && m.data[0]; return d ? { penuh: m.action === 'snapshot', v: d.seqId, lalu: d.prevSeqId, b: d.bids, a: d.asks } : null; }, k: ft ? kt : q1 }; }
  function BG(j) { return { url: function () { return 'wss://ws.bitget.com/v2/ws/public'; }, buka: function (y) { return { op: 'subscribe', args: [{ instType: j, channel: 'books', instId: y }] }; }, ping: 'ping', baca: function (m) { var d = m.arg && m.arg.channel === 'books' && m.data && m.data[0]; return d ? { penuh: m.action === 'snapshot', v: d.seq, lalu: d.pseq, b: d.bids, a: d.asks } : null; }, k: q1 }; }
  function ps(a) { return a.map(function (z) { return [z.p, z.s]; }); }
  var J = {
    MEXC: { futures: { url: function () { return 'wss://contract.mexc.com/edge'; }, buka: function (y) { return { method: 'sub.depth', param: { symbol: y, compress: true } }; }, ping: { method: 'ping' }, salin: function (y) { return ambil('https://api.mexc.com/api/v1/contract/depth/' + y + '?limit=1000').then(function (r) { if (!r.data || !r.data.asks) throw X.galat('rusak'); return { v: r.data.version, b: r.data.bids, a: r.data.asks }; }); },
      baca: function (m) { var d = m.channel === 'push.depth' && m.data; return d ? { dari: d.begin == null ? d.version : d.begin, v: d.version, lalu: (d.begin == null ? d.version : d.begin) - 1, b: d.bids, a: d.asks } : null; }, k: kt },
      spot: { tarik: function (y) { return ambil('https://api.mexc.com/api/v3/depth?limit=1000&symbol=' + y).then(function (r) { return { b: r.bids, a: r.asks }; }); }, k: q1 } },
    Binance: { futures: BN('https://fapi.binance.com/fapi/v1/', 'wss://fstream.binance.com/public/ws/', '500ms'), spot: BN('https://data-api.binance.vision/api/v3/', 'wss://data-stream.binance.vision/ws/', '1000ms', true) },
    Bybit: { futures: BB('linear'), spot: BB('spot') }, OKX: { futures: OK(true), spot: OK(false) }, Bitget: { futures: BG('USDT-FUTURES'), spot: BG('SPOT') },
    Gate: { futures: { tarik: function (y) { return ambil('https://api.gateio.ws/api/v4/futures/usdt/order_book?limit=100&contract=' + y).then(function (r) { return { b: ps(r.bids), a: ps(r.asks) }; }); }, k: kt }, spot: { tarik: function (y) { return ambil('https://api.gateio.ws/api/v4/spot/order_book?limit=100&currency_pair=' + y).then(function (r) { return { b: r.bids, a: r.asks }; }); }, k: q1 } },
    KuCoin: { futures: { tarik: function (y) { return ambil('https://api-futures.kucoin.com/api/v1/level2/depth100?symbol=' + y).then(function (r) { return { b: r.data.bids, a: r.data.asks }; }); }, k: kt }, spot: { tarik: function (y) { return ambil('https://api.kucoin.com/api/v1/market/orderbook/level2_100?symbol=' + y).then(function (r) { return { b: r.data.bids, a: r.data.asks }; }); }, k: q1 } },
    HTX: { futures: { tarik: function (y) { return ambil('https://api.hbdm.com/linear-swap-ex/market/depth?type=step0&contract_code=' + y).then(function (r) { return { b: r.tick.bids, a: r.tick.asks }; }); }, k: kt } },
    BingX: { futures: { tarik: function (y) { return ambil('https://open-api.bingx.com/openApi/swap/v2/quote/depth?limit=500&symbol=' + y).then(function (r) { return { b: r.data.bids, a: r.data.asks }; }); }, k: q1 } },
    Hyperliquid: { futures: { tarik: function (y) { return X.hl({ type: 'l2Book', coin: y }).then(function (r) { function s(a) { return a.map(function (z) { return [z.px, z.sz]; }); } return { b: s(r.levels[0]), a: s(r.levels[1]) }; }); }, k: q1 } }
  };

  /* o: {bursa, pasar, simbol, info, ubah(), status(keadaan)}. me.b dan me.a: {harga: jumlah koin} */
  function Buku(o) {
    var me = this, j = J[o.bursa][o.pasar], k = j.k(o.info), mati = false, kabel = null, antre = [], v = null, tunda = null, jam = null, tSalin = 0, menyalin = false; me.b = {}; me.a = {}; me.siap = false;
    function terap(t, s) { for (var i = 0; i < s.length; i++) { var q = +s[i][1], p = +s[i][0]; if (q > 0) t[p] = q * k; else delete t[p]; } }
    function kabari() { me.siap = true; if (!tunda) tunda = setTimeout(function () { tunda = null; if (!mati) o.ubah(); }, 220); }
    function penuh(d) { me.b = {}; me.a = {}; terap(me.b, d.b); terap(me.a, d.a); v = d.v; kabari(); }
    function salin() { // ambil salinan penuh, lalu susulkan perubahan yang datang sesudahnya
      if (menyalin || mati) return; menyalin = true; v = null; var t = Math.max(0, 1500 - (Date.now() - tSalin)); setTimeout(function () { if (mati) return; tSalin = Date.now(); j.salin(o.simbol).then(function (d) { menyalin = false; if (mati) return; penuh(d); var a = antre; antre = []; a.forEach(pesan); }, function () { menyalin = false; if (!mati) { o.status('putus'); jam = setTimeout(salin, 4000); } }); }, t);
    }
    function pesan(d) {
      if (d.penuh) { antre = []; return penuh(d); } if (v == null) { antre.push(d); if (antre.length > 400) antre.shift(); if (j.salin) salin(); return; }
      if (d.v <= v) return; if (d.lalu != null && d.lalu > v) { if (j.salin) { antre = [d]; return salin(); } v = null; return kabel && kabel.ulang(); } // ada perubahan yang terlewat
      terap(me.b, d.b); terap(me.a, d.a); v = d.v; kabari();
    }
    function tarik() { if (mati) return; j.tarik(o.simbol).then(function (d) { if (mati) return; if (!Array.isArray(d.b) || !Array.isArray(d.a)) throw X.galat('rusak'); o.status('live'); penuh(d); }).catch(function () { if (!mati) o.status('putus'); }).then(function () { if (!mati) jam = setTimeout(tarik, 1000); }); }
    o.status('sambung'); if (j.tarik) tarik(); else kabel = new X.Kabel({ url: j.url(o.simbol), ping: j.ping, tiap: 15000, buka: function () { v = null; antre = []; return j.buka ? [j.buka(o.simbol)] : []; }, hidup: function (y) { if (!y) o.status('putus'); else if (j.salin) salin(); }, pesan: function (m) { var d = j.baca(m); if (!d || mati) return; o.status('live'); pesan(d); } });
    me.stop = function () { mati = true; clearTimeout(jam); clearTimeout(tunda); if (kabel) kabel.stop(); };
  }

  /* ---------- membaca isi buku ---------- */
  function baca(bk, nilai) { // -> spread, imbang, tangga berkelompok, tembok, dan selisih harga untuk order senilai "nilai"
    function urut(t, d) { return Object.keys(t).map(function (p) { return [+p, t[p]]; }).sort(function (x, y) { return d * (x[0] - y[0]); }); }
    var b = urut(bk.b, -1), a = urut(bk.a, 1); while (b.length && a.length && b[0][0] >= a[0][0]) { if (b[0][1] < a[0][1]) b.shift(); else a.shift(); } // sisa level basi yang saling silang
    if (b.length < 3 || a.length < 3) return null; var m = (b[0][0] + a[0][0]) / 2, r = { b0: b[0][0], a0: a[0][0], m: m, spread: (a[0][0] - b[0][0]) / m }, jb = 1 - b[b.length - 1][0] / m, ja = a[a.length - 1][0] / m - 1; r.jauh = Math.min(jb, ja);
    r.pita = [0.02, 0.01, 0.005, 0.002, 0.001].filter(function (x) { return x <= r.jauh; })[0] || r.jauh; function dalam(s, x) { var n = 0, i; for (i = 0; i < s.length && Math.abs(s[i][0] / m - 1) <= x; i++) n += s[i][0] * s[i][1]; return n; }
    r.nb = dalam(b, r.pita); r.na = dalam(a, r.pita); r.imbang = r.nb + r.na ? r.nb / (r.nb + r.na) : 0.5;
    var L = langkah(m, Math.min(r.pita, 0.01) / 10); r.langkah = L; function kelompok(s, d, n) { var o = {}, i, k; for (i = 0; i < s.length; i++) { k = d > 0 ? Math.ceil(s[i][0] / L - 1e-9) : Math.floor(s[i][0] / L + 1e-9); o[k] = (o[k] || 0) + s[i][0] * s[i][1]; } return Object.keys(o).map(function (k) { return [k * L, o[k]]; }).sort(function (x, y) { return d * (x[0] - y[0]); }).slice(0, n); }
    r.tb = kelompok(b, -1, 9); r.ta = kelompok(a, 1, 9);
    var Lt = langkah(m, r.pita / 40), kb = [b, a].map(function (s, i) { var d = i ? 1 : -1, o = {}, q, k; for (q = 0; q < s.length && Math.abs(s[q][0] / m - 1) <= r.pita * 1.5; q++) { k = Math.round(s[q][0] / Lt); o[k] = (o[k] || 0) + s[q][0] * s[q][1]; } var l = Object.keys(o).map(function (k) { return [k * Lt, o[k]]; }), n = l.map(function (x) { return x[1]; }).sort(function (x, y) { return x - y; }), md = n[n.length >> 1] || 0, t = l.filter(function (x) { return d * (x[0] - m) > Math.max(Lt, m * 0.0005) && x[1] >= 4 * md; }).sort(function (x, y) { return y[1] - x[1]; })[0]; return t ? { p: t[0], n: t[1], kali: t[1] / md } : null; });
    r.tembokB = kb[0]; r.tembokA = kb[1]; function geser(s, d) { var sisa = nilai, qty = 0, i; for (i = 0; i < s.length && sisa > 0; i++) { var n = Math.min(sisa, s[i][0] * s[i][1]); qty += n / s[i][0]; sisa -= n; } return sisa > 0 ? null : d * (nilai / qty / m - 1); } r.beli = geser(a, 1); r.jual = geser(b, -1); return r;
  }
  function langkah(m, x) { var j = m * x, e = Math.pow(10, Math.floor(Math.log10(j))), n = j / e; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * e; }
  root.BPBuku = { Buku: Buku, baca: baca, langkah: langkah, J: J };
})(typeof self !== 'undefined' ? self : this);
