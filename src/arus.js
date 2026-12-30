/* Evenkeel: arus transaksi dari banyak bursa sekaligus. Dipakai layar Whale (semua koin) dan tab Whale di dalam pair. */
(function (root) {
  'use strict';
  var BP = root.BP, X = root.BPFeed, ambil = X.ambil;
  var NAMA = ['Binance', 'Bybit', 'OKX', 'Bitget', 'Gate', 'MEXC', 'HTX', 'BingX', 'Hyperliquid'];

  /* ---------- daftar koin tiap bursa ---------- */
  var urai = X.urai;
  function susun(a, re) { // a: [[simbol, ukuran kontrak, volume 24 jam]] -> {koin: [simbol, kontrak, pengali, volume]}
    var o = {}; a.forEach(function (x) { var c = re.exec(x[0]), u; if (!c || !(x[2] > 0) || !(x[1] > 0)) return; u = urai(c[1]); if (!o[u[0]] || o[u[0]][3] < x[2]) o[u[0]] = [x[0], x[1], u[1], Math.round(x[2])]; }); return o;
  }
  function kontrakMexc() { var l = BP.baca('logo', {}); return l.k ? Promise.resolve(l.k) : BP.muatLogo().then(function (l) { return l.k; }); }
  var AMBIL = {
    Binance: function () { return ambil('https://fapi.binance.com/fapi/v1/ticker/24hr', 25000).then(function (r) { return susun(r.map(function (t) { return [t.symbol, 1, +t.quoteVolume]; }), /^([^_]+)USDT$/); }); },
    Bybit: function () { return ambil('https://api.bybit.com/v5/market/tickers?category=linear', 25000).then(function (r) { return susun(r.result.list.map(function (t) { return [t.symbol, 1, +t.turnover24h]; }), /^([^\-]+)USDT$/); }); },
    OKX: function () { var U = 'https://www.okx.com/api/v5/'; return Promise.all([ambil(U + 'market/tickers?instType=SWAP', 25000), ambil(U + 'public/instruments?instType=SWAP', 25000)]).then(function (r) { var k = {}; r[1].data.forEach(function (d) { k[d.instId] = d.ctVal * (d.ctMult || 1); }); return susun(r[0].data.map(function (t) { return [t.instId, k[t.instId], t.volCcy24h * t.last]; }), /^(.+)-USDT-SWAP$/); }); },
    Bitget: function () { return ambil('https://api.bitget.com/api/v2/mix/market/tickers?productType=USDT-FUTURES', 25000).then(function (r) { return susun(r.data.map(function (t) { return [t.symbol, 1, +t.usdtVolume]; }), /^(.+)USDT$/); }); },
    Gate: function () { return ambil('https://api.gateio.ws/api/v4/futures/usdt/tickers', 25000).then(function (r) { return susun(r.map(function (t) { return [t.contract, +t.quanto_multiplier, +t.volume_24h_settle]; }), /^(.+)_USDT$/); }); },
    MEXC: function () { return Promise.all([ambil('https://api.mexc.com/api/v1/contract/ticker', 25000), kontrakMexc()]).then(function (r) { return susun(r[0].data.filter(function (t) { return !/STOCK_USDT$/.test(t.symbol); }).map(function (t) { return [t.symbol, r[1][t.symbol], +t.amount24]; }), /^(.+)_USDT$/); }); },
    HTX: function () { return ambil('https://api.hbdm.com/linear-swap-ex/market/detail/batch_merged', 25000).then(function (r) { return susun(r.ticks.map(function (t) { return [t.contract_code, 1, +t.trade_turnover]; }), /^([^\-]+)-USDT$/); }); },
    BingX: function () { return ambil('https://open-api.bingx.com/openApi/swap/v2/quote/ticker', 25000).then(function (r) { return susun(r.data.map(function (t) { return [t.symbol, 1, +t.quoteVolume]; }), /^([^\-]+)-USDT$/); }); },
    Hyperliquid: function () { return X.hlSemua().then(function (o) { return susun(Object.keys(o).map(function (n) { return [n, 1, +o[n].c.dayNtlVlm]; }), /^(.+)$/); }); }
  };
  var PETA = {}, janji = {};
  function peta(b) { // disimpan 12 jam supaya layar Whale cepat terbuka dan hemat data
    if (PETA[b]) return Promise.resolve(PETA[b]); var s = BP.baca('peta.' + b, null); if (s && Date.now() - s.t < 432e5) { PETA[b] = s.m; return Promise.resolve(s.m); }
    return janji[b] = janji[b] || AMBIL[b]().then(function (m) { if (Object.keys(m).length < 5) throw X.galat('rusak'); PETA[b] = m; BP.simpan('peta.' + b, { t: Date.now(), m: m }); delete janji[b]; return m; }).catch(function (e) { delete janji[b]; if (s) return s.m; throw e; });
  }
  function volume(c) { var v = 0, b; for (b in PETA) if (PETA[b][c]) v += PETA[b][c][3]; return v; } // volume 24 jam gabungan

  // Batas order "besar" mengikuti ramainya koin: 2.5 x akar volume harian gabungan, dibulatkan ke 1, 2, atau 5.
  function batas(vol) { var x = Math.max(1000, 2.5 * Math.sqrt(Math.max(vol || 0, 1))), e = Math.pow(10, Math.floor(Math.log10(x))), m = x / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }

  /* ---------- cara berlangganan tiap bursa ---------- */
  // f(simbol, waktu ms, harga, harga x jumlah, sisi, likuidasi). Likuidasi sisi -1 berarti posisi long yang ditutup paksa.
  function potong(a, n) { var h = [], i; for (i = 0; i < a.length; i += n) h.push(a.slice(i, i + n)); return h; }
  function nm(x) { return x[0]; }
  function urut(a, t) { return a.length > 1 ? a.slice().sort(function (x, y) { return x[t] - y[t]; }) : a; }
  var JALUR = {
    Binance: function (d, semua) {
      return { url: 'wss://fstream.binance.com/market/ws/' + (semua ? '!forceOrder@arr' : d[0][0].toLowerCase() + '@forceOrder'), buka: potong(d.map(function (x) { return x[0].toLowerCase() + '@aggTrade'; }), 100).map(function (a, i) { return { method: 'SUBSCRIBE', params: a, id: i + 1 }; }),
        baca: function (m, f) { var o = m.o, p; if (m.e === 'aggTrade') f(m.s, m.T, +m.p, m.p * m.q, m.m ? -1 : 1); else if (m.e === 'forceOrder' && o) { p = +o.ap || +o.p; f(o.s, o.T, p, p * o.q, o.S === 'BUY' ? 1 : -1, 1); } } };
    },
    Bybit: function (d) {
      return { url: 'wss://stream.bybit.com/v5/public/linear', ping: { op: 'ping' }, buka: potong(d.map(nm), 10).map(function (a) { return { op: 'subscribe', args: a.map(function (y) { return 'publicTrade.' + y; }) }; }).concat(potong(d.map(nm), 10).map(function (a) { return { op: 'subscribe', args: a.map(function (y) { return 'allLiquidation.' + y; }) }; })),
        baca: function (m, f) { var l = /^allLiq/.test(m.topic); if (m.topic && Array.isArray(m.data)) m.data.forEach(function (x) { f(x.s, x.T, +x.p, x.p * x.v, (x.S === 'Buy') !== l ? 1 : -1, l); }); } }; // pada likuidasi, "Buy" adalah sisi posisinya
    },
    OKX: function (d) {
      return { url: 'wss://ws.okx.com/ws/v5/public', ping: 'ping', buka: potong(d.map(nm), 20).map(function (a) { return { op: 'subscribe', args: a.map(function (y) { return { channel: 'trades', instId: y }; }) }; }).concat([{ op: 'subscribe', args: [{ channel: 'liquidation-orders', instType: 'SWAP' }] }]),
        baca: function (m, f) { var c = m.arg && m.arg.channel; if (!Array.isArray(m.data)) return; if (c === 'trades') m.data.forEach(function (x) { f(x.instId, +x.ts, +x.px, x.px * x.sz, x.side === 'buy' ? 1 : -1); }); else if (c === 'liquidation-orders') m.data.forEach(function (x) { (x.details || []).forEach(function (z) { f(x.instId, +z.ts, +z.bkPx, z.bkPx * z.sz, z.side === 'buy' ? 1 : -1, 1); }); }); } };
    },
    Bitget: function (d, semua) {
      return { url: 'wss://ws.bitget.com/v2/ws/public', ping: 'ping', buka: potong(d.map(nm), 20).map(function (a) { return { op: 'subscribe', args: a.map(function (y) { return { instType: 'USDT-FUTURES', channel: 'trade', instId: y }; }) }; }),
        baca: function (m, f) { if (m.arg && m.arg.channel === 'trade' && Array.isArray(m.data) && !(semua && m.action === 'snapshot')) urut(m.data, 'ts').forEach(function (x) { f(m.arg.instId, +x.ts, +x.price, x.price * x.size, x.side === 'buy' ? 1 : -1); }); } };
    },
    Gate: function (d) {
      return { url: 'wss://fx-ws.gateio.ws/v4/ws/usdt', ping: { channel: 'futures.ping' }, buka: potong(d.map(nm), 10).map(function (a) { return { time: X.detik(), channel: 'futures.trades', event: 'subscribe', payload: a }; }),
        baca: function (m, f) { if (m.channel === 'futures.trades' && m.event === 'update') m.result.forEach(function (x) { f(x.contract, x.create_time_ms > 1e12 ? +x.create_time_ms : x.create_time_ms * 1000, +x.price, Math.abs(x.size) * x.price, x.size > 0 ? 1 : -1); }); } };
    },
    MEXC: function (d) {
      return { url: 'wss://contract.mexc.com/edge', ping: { method: 'ping' }, buka: d.map(function (x) { return { method: 'sub.deal', param: { symbol: x[0], compress: false }, gzip: false }; }),
        baca: function (m, f) { if (m.channel === 'push.deal') [].concat(m.data).forEach(function (x) { f(m.symbol, x.t, +x.p, x.p * x.v, x.T === 1 ? 1 : -1); }); } };
    },
    HTX: function (d) {
      return { url: 'wss://api.hbdm.com/linear-swap-ws', gz: true, jawab: function (m) { return m.ping ? { pong: m.ping } : null; }, buka: d.map(function (x) { return { sub: 'market.' + x[0] + '.trade.detail', id: x[0] }; }),
        baca: function (m, f) { var y = m.tick && /^market\.(.+)\.trade\.detail$/.exec(m.ch || ''); if (y) m.tick.data.forEach(function (x) { f(y[1], x.ts, +x.price, +x.trade_turnover, x.direction === 'buy' ? 1 : -1); }); } };
    },
    BingX: function (d) {
      return { url: 'wss://open-api-swap.bingx.com/swap-market', gz: true, jawab: function (m) { return m === 'Ping' ? 'Pong' : null; }, buka: d.map(function (x) { return { id: x[0], reqType: 'sub', dataType: x[0] + '@trade' }; }),
        baca: function (m, f) { if (/@trade$/.test(m.dataType || '') && Array.isArray(m.data)) m.data.forEach(function (x) { f(m.dataType.slice(0, -6), +x.T, +x.p, x.p * x.q, x.m ? -1 : 1); }); } };
    },
    Hyperliquid: function (d) { // memutus sambungan kalau ada satu saja nama koin yang salah, jadi daftarnya selalu dari bursa itu sendiri
      return { url: X.HL, ping: { method: 'ping' }, buka: d.map(function (x) { return { method: 'subscribe', subscription: { type: 'trades', coin: x[0] } }; }),
        baca: function (m, f) { if (m.channel === 'trades' && Array.isArray(m.data)) urut(m.data, 'time').forEach(function (x) { f(x.coin, x.time, +x.px, x.px * x.sz, x.side === 'B' ? 1 : -1); }); } };
    }
  };
  var PING = { Bybit: { op: 'ping' }, OKX: 'ping', Bitget: 'ping', Gate: { channel: 'spot.ping' } };

  /* ---------- sambungan ---------- */
  /* o: {semua, transaksi(order, baru), likuidasi(order), status(bursa, keadaan)}
     order: {b: bursa, c: koin, t: ms, p: harga satu koin, q: USDT, s: 1 beli atau -1 jual, n: jumlah pecahan}
     Satu order market sering terpecah menjadi banyak transaksi pada milidetik yang sama, jadi digabung lagi per bursa dan koin. */
  function Arus(o) {
    var me = this, putus = {}, st = me.st = {}, akhir = {}, rangkai = {}, hidup = true, mulai = Date.now(); me.bita = 0; me.per = {};
    function set(b, s) { if (hidup && st[b] !== s) { st[b] = s; o.status(b, s); } }
    function masuk(b, c, t, p, q, s, liq) {
      if (!(q > 0) || !(t > 0) || o.semua && t < mulai - 5000) return; var l;
      if (liq) return o.likuidasi({ b: b, c: c, t: t, p: p, q: q, s: s, liq: 1 });
      l = rangkai[b + c]; if (l && l.s === s && t >= l.t && t - l.t <= 3) { l.q += q; l.p = p; l.t = t; l.n++; o.transaksi(l, false); } else { l = rangkai[b + c] = { b: b, c: c, t: t, p: p, q: q, s: s, n: 1 }; o.transaksi(l, true); }
    }
    function kabel(b, c, terima) {
      var k; me.lepas(b); set(b, 'sambung');
      k = new X.Kabel({ url: c.url, gz: c.gz, ping: c.ping, tiap: 15000, jawab: c.jawab, buka: function () { return c.buka; }, hidup: function (y) { akhir[b] = Date.now(); if (!y) set(b, 'putus'); },
        bita: function (n) { me.bita += n; me.per[b] = (me.per[b] || 0) + n; }, pesan: function (m) { if (!hidup) return; akhir[b] = Date.now(); set(b, 'live'); terima(m); } });
      putus[b] = function () { k.stop(); }; putus[b].ulang = k.ulang;
    }
    me.pasang = function (b, d) { // futures; d: [[simbol, kontrak, pengali, koin]]
      if (!d.length) { me.lepas(b); return set(b, 'kosong'); } var p = {}, c = JALUR[b](d, o.semua), k, P = o.semua && PETA[b]; if (P) for (k in P) p[P[k][0]] = [P[k][0], P[k][1], P[k][2], k]; d.forEach(function (x) { p[x[0]] = x; });
      function f(y, t, hrg, q, s, liq) { var x = p[y]; if (x) masuk(b, x[3], t, hrg / x[2], q * x[1], s, liq); }
      kabel(b, c, function (m) { c.baca(m, f); });
    };
    me.pasangTx = function (b, pasar, h, koin) { // satu pair lewat pembaca transaksi biasa: spot, dan bursa tanpa WebSocket. h: {simbol, info, kali}
      var x = X.TX[b][pasar], c = x.ws && x.ws(h.simbol, h.info), lihat = {}, jam, S = X.SUMBER[b][pasar], w = S.ws && S.ws(h.simbol, '1m', h.info);
      function terima(a) { urut(a, 't').forEach(function (z) { if (lihat[z.id]) return; lihat[z.id] = 1; masuk(b, koin, z.t, z.p / h.kali, z.q, z.s); }); }
      if (c) return kabel(b, { url: c.url, gz: c.gz, jawab: w && w.jawab, ping: PING[b], buka: c.buka ? [c.buka] : [] }, function (m) { terima(c.baca(m)); });
      me.lepas(b); set(b, 'sambung'); (function tarik() { ambil(x.rest(h.simbol), 8000).then(function (r) { if (!hidup || !putus[b]) return; set(b, 'live'); terima(x.baca(r, h.info)); }, function () { set(b, 'putus'); }).then(function () { if (hidup && putus[b]) jam = setTimeout(tarik, 1500); }); })(); putus[b] = function () { clearTimeout(jam); };
    };
    me.lepas = function (b) { if (putus[b]) putus[b](); delete putus[b]; delete st[b]; };
    var jaga = o.semua && setInterval(function () { for (var b in putus) if (st[b] === 'live' && Date.now() - akhir[b] > 40000 && putus[b].ulang) { akhir[b] = Date.now(); putus[b].ulang(); } }, 10000); // sambungan yang diam terlalu lama disambung ulang
    me.stop = function () { hidup = false; clearInterval(jaga); for (var b in putus) putus[b](); putus = {}; };
  }
  root.BPArus = { NAMA: NAMA, Arus: Arus, peta: peta, PETA: PETA, volume: volume, batas: batas, urai: urai };
})(typeof self !== 'undefined' ? self : this);
