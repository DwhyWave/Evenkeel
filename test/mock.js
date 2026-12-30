// Pengganti jaringan dan jembatan Android untuk uji tampilan. Bentuk jawaban disalin dari jawaban asli bursa.
(function () {
  var D = window.__DATA; if (!D) return; window.__log = []; window.__ws = []; window.__android = [];
  function iris(s, a, b, n) { var r = { t: [], o: [], h: [], l: [], c: [], v: [] }, i, k; if (!s) return r; for (i = 0; i < s.t.length; i++) if (s.t[i] >= a && s.t[i] < b) for (k in r) r[k].push(s[k][i]); if (n && r.t.length > n) for (k in r) r[k] = r[k].slice(-n); return r; }
  var IV = { Min1: ['m1', 60], Min5: ['m5', 300], Min15: ['m15', 900], Min60: ['h1', 3600], Hour4: ['h4', 14400], Day1: ['d1', 86400] }, acak = 7; function R() { acak = (acak * 16807) % 2147483647; return acak / 2147483647; }
  function deal(f, t) { var p = f.ticker.lastPrice * (1 + (R() - 0.5) * 6e-4), u = Math.pow(10, 1.6 + R() * 2.1) * (R() < 0.05 ? 22 : 1), T = R() < 0.56 ? 1 : 2; return { p: +p.toFixed(f.detail.priceScale), v: Math.max(1, Math.round(u / p / f.detail.contractSize)), T: T, O: 3, M: 2, t: t, i: t + ':' + R() }; }
  window.BPAmbil = function (url) {
    window.__log.push(url); var u = new URL(url), q = u.searchParams, m, i, j = { success: false, code: 1001, message: 'Contract does not exist' };
    if (D.mati) return Promise.reject(BPFeed.galat('jaringan')); var lain = window.__bursaLain && window.__bursaLain(u); if (lain === 'mati') return Promise.reject(BPFeed.galat('jaringan')); if (lain) return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(JSON.stringify(lain))); }, D.lambat || 25); });
    if (u.hostname === 'api.mexc.com' && u.pathname.indexOf('/api/v1/contract/') === 0) {
      if ((m = /kline\/(.+)$/.exec(u.pathname)) && D.fut[m[1]]) { var f = D.fut[m[1]], iv = IV[q.get('interval')], s = iris(f[iv[0]], +q.get('start'), +q.get('end') + 1, 2000); j = { success: true, code: 0, data: { time: s.t, open: s.o, close: s.c, high: s.h, low: s.l, vol: s.v } }; }
      else if ((m = /deals\/(.+)$/.exec(u.pathname)) && D.fut[m[1]]) { j = { success: true, code: 0, data: [] }; for (i = 0; i < 100; i++) j.data.push(deal(D.fut[m[1]], Date.now() - i * 2600)); }
      else if ((m = /depth\/(.+)$/.exec(u.pathname)) && D.fut[m[1]]) j = window.__buku(m[1]);
      else if (/ticker$/.test(u.pathname)) { if (!q.get('symbol')) j = { success: true, code: 0, data: Object.keys(D.fut).map(function (k) { return D.fut[k].ticker; }) }; else if (D.fut[q.get('symbol')]) j = { success: true, code: 0, data: D.fut[q.get('symbol')].ticker }; }
      else if (/detail$/.test(u.pathname)) { if (!q.get('symbol')) j = { success: true, code: 0, data: Object.keys(D.fut).map(function (k) { return D.fut[k].detail; }) }; else if (D.fut[q.get('symbol')]) j = { success: true, code: 0, data: D.fut[q.get('symbol')].detail }; }
      else if ((m = /funding_rate\/(.+)$/.exec(u.pathname)) && D.fut[m[1]]) j = { success: true, code: 0, data: { fundingRate: D.fut[m[1]].ticker.fundingRate, collectCycle: 4 } };
    } else if (u.hostname === 'api.mexc.com') {
      if (/24hr/.test(u.pathname) && !q.get('symbol')) j = Object.keys(D.spot).map(function (k) { return D.spot[k].ticker; });
      else { var y = D.spot && D.spot[q.get('symbol')]; if (!y) j = { msg: 'Invalid symbol.', code: -1121 };
        else if (/klines/.test(u.pathname)) { var w = { '1m': 'm1', '5m': 'm5', '15m': 'm15', '60m': 'h1', '4h': 'h4', '1d': 'd1' }[q.get('interval')], a = q.get('startTime') ? q.get('startTime') / 1000 : 0, b = q.get('startTime') ? q.get('endTime') / 1000 : 9e9, z = iris(y[w], a, b, Math.min(500, +q.get('limit'))); j = z.t.map(function (t, i) { return [t * 1000, String(z.o[i]), String(z.h[i]), String(z.l[i]), String(z.c[i]), String(z.v[i]), (t + 3600) * 1000, '0']; }); }
        else if (/depth/.test(u.pathname)) { var bs = window.__buku(q.get('symbol').replace('USDT', '_USDT')).data; j = { lastUpdateId: 1, bids: bs.bids.map(function (z) { return [String(z[0]), String(z[1])]; }), asks: bs.asks.map(function (z) { return [String(z[0]), String(z[1])]; }) }; }
        else if (/trades/.test(u.pathname)) { j = []; for (i = 0; i < 60; i++) { var dl = deal(D.fut[q.get('symbol').replace('USDT', '_USDT')], Date.now() - i * 3000); j.push({ id: null, price: String(dl.p), qty: String(dl.v), quoteQty: String(dl.p * dl.v), time: dl.t, isBuyerMaker: dl.T === 2 }); } }
        else j = y.ticker; }
    } else if (/binance/.test(u.hostname)) { if (/openInterestHist/.test(u.pathname)) { j = []; for (i = 0; i < 25; i++) j.push({ sumOpenInterest: String(54376689 + i * 694792) }); } else if (/global/.test(u.pathname)) j = [{ longAccount: '0.2140', shortAccount: '0.7860' }]; else if (/topLong/.test(u.pathname)) j = [{ longAccount: '0.9600', shortAccount: '0.0400' }]; else j = { code: 0, msg: "Service unavailable from a restricted location according to 'b. Eligibility'" }; }
    else if (/bitget/.test(u.hostname)) { if (/account-long-short/.test(u.pathname)) j = { code: '00000', data: [{ longAccountRatio: '0.2107' }, { longAccountRatio: '0.2263' }] }; else j = { code: '40034', msg: 'Parameter does not exist', data: null }; }
    var t = JSON.stringify(j); return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(t)); }, D.lambat || 20); });
  };
  function WS(url) { var me = this; me.url = url; me.readyState = 0; me.kirim = []; me.sub = {}; window.__ws.push(me); if (D.wsMati || D.mati || window.__wsMati && window.__wsMati(url)) { setTimeout(function () { me.readyState = 3; me.onclose && me.onclose(); }, 30); return; } setTimeout(function () { if (me.readyState) return; me.readyState = 1; me.onopen && me.onopen(); }, 20); }
  WS.OPEN = 1;
  WS.prototype.send = function (s) { this.kirim.push(s); var m; try { m = JSON.parse(s); } catch (e) { return; } if (window.__wsKirim) window.__wsKirim(this, m); if (/^sub\./.test(m.method || '')) this.sub[m.method.slice(4) + m.param.symbol] = m.param; if (/^unsub\./.test(m.method || '')) delete this.sub[m.method.slice(6) + m.param.symbol]; };
  WS.prototype.close = function () { this.readyState = 3; this.onclose && this.onclose(); }; window.WebSocket = WS;
  function kirim(w, o) { w.onmessage && w.onmessage({ data: JSON.stringify(o) }); }
  window.__tik = function (sim, iv, t, o, h, l, c, q) { window.__ws.forEach(function (w) { if (w.readyState === 1) kirim(w, { symbol: sim, data: { symbol: sim, interval: iv, t: t, o: o, c: c, h: h, l: l, a: 1, q: q }, channel: 'push.kline', ts: Date.now() }); }); };
  if (D.jalan !== 0) setInterval(function () { // pasar hidup: harga bergerak kecil, semua saluran memakai angka yang sama
    window.__ws.forEach(function (w) {
      if (w.readyState !== 1) return; Object.keys(w.sub).forEach(function (k) {
        var p = w.sub[k], f = D.fut[p.symbol]; if (!f) return; var T = f.ticker;
        if (/^ticker/.test(k) && R() < 0.3) { T.lastPrice = +(T.lastPrice * (1 + (R() - 0.5) * 8e-4)).toFixed(f.detail.priceScale); kirim(w, { channel: 'push.ticker', symbol: p.symbol, data: T, ts: Date.now() }); }
        if (/^kline/.test(k)) { var a = IV[p.interval], s = f[a[0]], n = s.t.length - 1, now = Math.floor(Date.now() / 1000 / a[1]) * a[1]; if (now > s.t[n]) { s.t.push(now); ['o', 'h', 'l', 'c'].forEach(function (x) { s[x].push(s.c[n]); }); s.v.push(0); n++; } var c = +(s.c[n] * (1 + (R() - 0.5) * 9e-4)).toFixed(f.detail.priceScale); s.c[n] = c; s.h[n] = Math.max(s.h[n], c); s.l[n] = Math.min(s.l[n], c); s.v[n] += 20; T.lastPrice = c; kirim(w, { symbol: p.symbol, data: { symbol: p.symbol, interval: p.interval, t: s.t[n], o: s.o[n], c: c, h: s.h[n], l: s.l[n], a: 1, q: s.v[n] / f.detail.contractSize }, channel: 'push.kline', ts: Date.now() }); }
        if (/^deal/.test(k) && R() < 0.8) kirim(w, { symbol: p.symbol, channel: 'push.deal', data: [deal(f, Date.now()), deal(f, Date.now() + 40)], ts: Date.now() });
      });
    });
  }, D.jalan || 450);
  if (D.android) { // jembatan Android tiruan, mencatat semua panggilan
    var A = D.android; function cat(n) { return function () { window.__android.push([n].concat([].slice.call(arguments))); }; }
    window.Android = { kamus: function (k) { return (D.kamus || {})[k] || ''; }, pantauBaca: function () { return JSON.stringify(A); }, pantauAtur: function (s) { A.atur = JSON.parse(s); window.__android.push(['pantauAtur', s]); }, izin: function (j) { window.__android.push(['izin', j]); if (j === 'notif') A.notif = true; if (j === 'baterai') A.baterai = true; }, cobaNotif: cat('cobaNotif'), salin: cat('salin'), bagikan: cat('bagikan'), terjaga: cat('terjaga'), tema: cat('tema'), hapusCatatan: cat('hapusCatatan'), hpGelap: function () { return D.hpGelap !== false; } };
  }
})();
