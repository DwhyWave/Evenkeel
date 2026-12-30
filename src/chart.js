/* Evenkeel: grafik candle live. Mesin gambar: Lightweight Charts dari TradingView (Apache 2.0). */
(function (root) {
  'use strict';
  var E = root.BPEngine, F = root.BPFmt, L = root.LightweightCharts, DUR = root.BPFeed.DUR;
  var TEMA = {
    gelap: { latar: '#000000', teks: '#A9A9B2', grid: 'rgba(255,255,255,.055)', pisah: '#2A2A2F', silang: '#8E8E98', label: '#3A3A40', naik: '#1DB39B', turun: '#F0575C', volNaik: 'rgba(29,179,155,.34)', volTurun: 'rgba(240,87,92,.34)', entry: '#FFD060', putih: '#FFFFFF', ema20: '#FFD060', ema50: '#4DA3FF', ema200: '#B9A8FF', vwap: '#FFFFFF', bb: 'rgba(77,163,255,.6)', level: '#7A7A85' },
    terang: { latar: '#FFFFFF', teks: '#5C5C66', grid: 'rgba(0,0,0,.06)', pisah: '#D9D9E0', silang: '#6F6F7A', label: '#3A3A40', naik: '#0E9F8E', turun: '#EA4A50', volNaik: 'rgba(14,159,142,.26)', volTurun: 'rgba(234,74,80,.26)', entry: '#C98A00', putih: '#0A0A0C', ema20: '#C98A00', ema50: '#0A6FE0', ema200: '#6A55D8', vwap: '#0A0A0C', bb: 'rgba(10,111,224,.5)', level: '#8E8E98' }
  };
  var W = {}, k0; for (k0 in TEMA.gelap) W[k0] = TEMA.gelap[k0];

  function teksWaktu(t, lengkap) { // t sudah digeser ke waktu lokal, jadi dibaca sebagai UTC
    var d = new Date(t * 1000), j = ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
    return lengkap ? F.tglHari(t) + (Grafik.harian ? ' ' + d.getUTCFullYear() : ' ' + j) : j;
  }
  function Grafik(el, o) { // o: {lama(t0) -> Promise deret, geser(bool), legenda(html)}
    var me = this, chart, candle, vol, garisInd = {}, rsiSeri = null, d = null, tf = '15m', dec = 4, off = 0, garis = [], batasAuto = null, muat = false, habis = false, opsi = {}, sorot = null, vwapAwal = null;
    chart = L.createChart(el, {
      autoSize: true,
      layout: { background: { type: 'solid', color: W.latar }, textColor: W.teks, fontFamily: 'Inter, Roboto, sans-serif', fontSize: 11, attributionLogo: true, panes: { separatorColor: W.pisah, separatorHoverColor: W.pisah, enableResize: true } },
      grid: { vertLines: { color: W.grid }, horzLines: { color: W.grid } },
      crosshair: { mode: 0, vertLine: { color: W.silang, labelBackgroundColor: W.label }, horzLine: { color: W.silang, labelBackgroundColor: W.label } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.1, bottom: 0.2 }, minimumWidth: 60 },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 7, barSpacing: 7, minBarSpacing: 1.5, tickMarkFormatter: function (t, j) { var x = new Date(t * 1000); return j === 0 ? String(x.getUTCFullYear()) : j === 1 ? F.bulan(t) : j === 2 ? F.tglHari(t) : teksWaktu(t, false); } },
      handleScroll: { vertTouchDrag: false }, kineticScroll: { touch: true, mouse: false },
      localization: { locale: root.T.lokal(), timeFormatter: function (t) { return teksWaktu(t, true); } }
    });
    candle = chart.addSeries(L.CandlestickSeries, { upColor: W.naik, downColor: W.turun, borderVisible: false, wickUpColor: W.naik, wickDownColor: W.turun, priceLineStyle: 2,
      autoscaleInfoProvider: function (asli) { var r = asli(); if (r && r.priceRange && batasAuto) { var g = r.priceRange, t = g.maxValue - g.minValue || g.maxValue * 0.01; batasAuto.forEach(function (p) { if (p > g.maxValue && p < g.maxValue + t * 0.9) g.maxValue = p; if (p < g.minValue && p > g.minValue - t * 0.9) g.minValue = p; }); } return r; } });
    vol = chart.addSeries(L.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });

    function wv(i) { return d.c[i] >= d.o[i] ? W.volNaik : W.volTurun; }
    function T(i) { return d.t[i] + off; }
    function titik(a) { var out = [], i; for (i = 0; i < a.length; i++) if (a[i] != null) out.push({ time: T(i), value: a[i] }); return out; }

    var DEF = {
      ema20: function () { return [{ w: W.ema20, a: E.ema(d.c, 20) }]; }, ema50: function () { return [{ w: W.ema50, a: E.ema(d.c, 50) }]; }, ema200: function () { return [{ w: W.ema200, a: E.ema(d.c, 200) }]; },
      bb: function () { var b = E.boll(d.c, 20, 2); return [{ w: W.bb, a: b.up }, { w: W.bb, a: b.lo }]; },
      vwap: function () { var a = [], pv = 0, v = 0, i; for (i = 0; i < d.t.length; i++) { if (vwapAwal && d.t[i] >= vwapAwal) { pv += (d.h[i] + d.l[i] + d.c[i]) / 3 * d.v[i]; v += d.v[i]; a.push(v ? pv / v : null); } else a.push(null); } return [{ w: W.vwap, a: a, putus: true }]; }
    };
    function gambarInd(penuh) {
      Object.keys(DEF).forEach(function (k) {
        if (!opsi[k]) { if (garisInd[k]) { garisInd[k].forEach(function (s) { chart.removeSeries(s); }); delete garisInd[k]; } return; }
        var g = DEF[k](), n = d.t.length - 1;
        if (!garisInd[k]) { garisInd[k] = g.map(function (x) { return chart.addSeries(L.LineSeries, { color: x.w, lineWidth: 1, lineStyle: x.putus ? 2 : 0, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: function () { return null; } }); }); penuh = true; }
        garisInd[k].forEach(function (s, i) { if (penuh) s.setData(titik(g[i].a)); else if (g[i].a[n] != null) s.update({ time: T(n), value: g[i].a[n] }); });
      });
      if (opsi.rsi) {
        if (!rsiSeri) {
          rsiSeri = chart.addSeries(L.LineSeries, { color: W.ema50, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, priceFormat: { type: 'price', precision: 0, minMove: 1 }, autoscaleInfoProvider: function () { return { priceRange: { minValue: 10, maxValue: 90 } }; } }, 1);
          [30, 70].forEach(function (p) { rsiSeri.createPriceLine({ price: p, color: W.level, lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '' }); });
          var pn = chart.panes(); if (pn[1]) pn[1].setHeight(Math.max(60, Math.round(el.clientHeight * 0.2))); penuh = true;
        }
        var a = E.rsi(d.c, 14), m = a.length - 1; if (penuh) rsiSeri.setData(titik(a)); else if (a[m] != null) rsiSeri.update({ time: T(m), value: a[m] });
      } else if (rsiSeri) { chart.removeSeries(rsiSeri); rsiSeri = null; }
    }

    me.isi = function (s, x) { // x: {tf, dec}
      d = { t: s.t.slice(), o: s.o.slice(), h: s.h.slice(), l: s.l.slice(), c: s.c.slice(), v: s.v.slice() }; tf = x.tf; dec = x.dec; habis = false; sorot = null;
      Grafik.harian = DUR[tf] >= 86400; off = DUR[tf] < 86400 ? -new Date().getTimezoneOffset() * 60 : 0;
      candle.applyOptions({ priceFormat: { type: 'price', precision: dec, minMove: Math.pow(10, -dec) } });
      chart.applyOptions({ timeScale: { timeVisible: DUR[tf] < 86400 } });
      G = null; semua(); chart.priceScale('right').applyOptions({ autoScale: true });
      var n = d.t.length, w = Math.max(40, Math.floor((el.clientWidth - 60) / 7)); chart.timeScale().setVisibleLogicalRange({ from: n - w + 7, to: n + 7 }); legenda();
    };
    function semua() {
      var a = [], b = [], i; for (i = 0; i < d.t.length; i++) { a.push({ time: T(i), open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i] }); b.push({ time: T(i), value: d.v[i], color: wv(i) }); }
      candle.setData(a); vol.setData(b); gambarInd(true);
    }
    /* gerak candle terakhir: angka asli langsung disimpan di d, yang digambar menyusul dengan halus seperti di TradingView */
    var G = null, bingkai = 0, tBingkai = 0, tInd = 0, diam = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function gambarAkhir() { var n = d.t.length - 1, x = { c: d.c[n], h: d.h[n], l: d.l[n] }; if (G) { x.c = G.c; x.h = Math.max(G.h, G.c, d.o[n]); x.l = Math.min(G.l, G.c, d.o[n]); } candle.update({ time: T(n), open: d.o[n], high: x.h, low: x.l, close: x.c }); }
    function langkah(t) {
      bingkai = 0; if (!d || !G) return; var n = d.t.length - 1, dt = Math.min(64, t - tBingkai || 16), f = 1 - Math.exp(-dt / 62), kecil = Math.pow(10, -dec) * 0.5; tBingkai = t;
      ['c', 'h', 'l'].forEach(function (k) { G[k] += (d[k][n] - G[k]) * f; }); if (Math.abs(G.c - d.c[n]) < kecil && Math.abs(G.h - d.h[n]) < kecil && Math.abs(G.l - d.l[n]) < kecil) G = null;
      gambarAkhir(); if (G) bingkai = requestAnimationFrame(langkah);
    }
    function gerak(lama, baru) { // lama: {c,h,l} yang sedang terlihat; baru: true kalau candle ini baru dibuka
      var n = d.t.length - 1; if (diam || document.hidden) { G = null; gambarAkhir(); } else { if (!G || baru) G = baru ? { c: d.o[n], h: d.o[n], l: d.o[n] } : lama; if (!bingkai) { tBingkai = performance.now(); bingkai = requestAnimationFrame(langkah); } }
      vol.update({ time: T(n), value: d.v[n], color: wv(n) }); var w = Date.now(); if (baru || w - tInd > 250) { tInd = w; gambarInd(false); if (!sorot) legenda(); label(); }
    }
    function terlihat() { var n = d.t.length - 1; return { c: d.c[n], h: d.h[n], l: d.l[n] }; }
    function buka(t, p, v) { if (G) { G = null; gambarAkhir(); } d.t.push(t); d.o.push(p); d.h.push(p); d.l.push(p); d.c.push(p); d.v.push(v); }
    me.tambah = function (k, jaga) { // jaga: harga dari transaksi lebih baru, jangan ditimpa // candle resmi dari bursa. Mengembalikan 'bolong' kalau ada candle yang terlewat.
      if (!d || !d.t.length) return; var n = d.t.length - 1, l = d.t[n], z = G || terlihat();
      if (k.t < l) return; if (k.t > l + DUR[tf]) return 'bolong';
      if (k.t === l) { d.h[n] = Math.max(k.h, k.c, d.h[n]); d.l[n] = Math.min(k.l, k.c, d.l[n]); if (!jaga) d.c[n] = k.c; d.o[n] = k.o; d.v[n] = Math.max(k.v, 0); gerak(z, false); return null; }
      buka(k.t, k.o, k.v); n++; d.h[n] = k.h; d.l[n] = k.l; d.c[n] = k.c; gerak(null, true); return 'baru';
    };
    me.tik = function (a) { // transaksi satu per satu: [{t, p, v}]
      if (!d || !d.t.length) return; var baru = false, z = G || terlihat(), ada = false, i, n, s;
      for (i = 0; i < a.length; i++) {
        n = d.t.length - 1; s = Math.floor(a[i].t / DUR[tf]) * DUR[tf]; if (s < d.t[n]) continue; if (s > d.t[n] + DUR[tf]) return 'bolong'; ada = true;
        if (s === d.t[n]) { d.c[n] = a[i].p; if (a[i].p > d.h[n]) d.h[n] = a[i].p; if (a[i].p < d.l[n]) d.l[n] = a[i].p; d.v[n] += a[i].v; } else { buka(s, a[i].p, a[i].v); baru = true; }
      }
      if (ada) gerak(z, baru); return baru ? 'baru' : null;
    };
    me.garis = function (a) { // a: [{p, w, judul, gaya, tebal, sumbu, auto}]
      garis.forEach(function (g) { candle.removePriceLine(g); }); batasAuto = a.filter(function (x) { return x.auto; }).map(function (x) { return x.p; });
      garis = a.map(function (x) { return candle.createPriceLine({ price: x.p, color: W[x.w] || x.w, lineWidth: x.tebal || 1, lineStyle: x.gaya == null ? 0 : x.gaya, axisLabelVisible: x.sumbu !== false, title: x.judul || '' }); });
      chart.priceScale('right').applyOptions({ autoScale: true });
    };
    me.indikator = function (o2, awal) { opsi = o2; if (awal !== undefined) vwapAwal = awal; if (d) gambarInd(true); };
    // ganti tema tanpa memuat ulang candle dan tanpa menggeser tampilan
    me.warnai = function () {
      chart.applyOptions({ layout: { background: { type: 'solid', color: W.latar }, textColor: W.teks, panes: { separatorColor: W.pisah, separatorHoverColor: W.pisah } }, grid: { vertLines: { color: W.grid }, horzLines: { color: W.grid } }, crosshair: { vertLine: { color: W.silang, labelBackgroundColor: W.label }, horzLine: { color: W.silang, labelBackgroundColor: W.label } } });
      candle.applyOptions({ upColor: W.naik, downColor: W.turun, wickUpColor: W.naik, wickDownColor: W.turun });
      Object.keys(garisInd).forEach(function (k) { garisInd[k].forEach(function (s) { chart.removeSeries(s); }); delete garisInd[k]; }); if (rsiSeri) { chart.removeSeries(rsiSeri); rsiSeri = null; }
      if (d) { var r = chart.timeScale().getVisibleLogicalRange(); semua(); if (r) chart.timeScale().setVisibleLogicalRange(r); }
    };
    me.kanan = function () { chart.timeScale().scrollToRealTime(); chart.priceScale('right').applyOptions({ autoScale: true }); };
    me.data = function () { return d; };

    function legenda() {
      if (!d) return; var i = sorot == null ? d.t.length - 1 : sorot, c = d.c[i], b = i > 0 ? d.c[i - 1] : d.o[i];
      o.legenda({ o: d.o[i], h: d.h[i], l: d.l[i], c: c, ubah: c / b - 1, naik: c >= d.o[i], t: d.t[i], sorot: sorot != null });
    }
    chart.subscribeCrosshairMove(function (p) { if (!d) return; var s = null; if (p.time != null && p.point) { var x = p.time - off, lo = 0, hi = d.t.length - 1; while (lo < hi) { var m = (lo + hi) >> 1; if (d.t[m] < x) lo = m + 1; else hi = m; } if (d.t[lo] === x) s = lo; } if (s !== sorot) { sorot = s; legenda(); } });
    chart.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
      if (!r || !d) return; o.geser(r.to < d.t.length - 2);
      if (r.from < 15 && !muat && !habis) {
        muat = true; var t0 = d.t[0], ini = d;
        o.lama(t0).then(function (s) {
          muat = false; if (d !== ini) return; var m = 0; while (m < s.t.length && s.t[m] < t0) m++;
          if (!m) { habis = true; return; }
          var r2 = chart.timeScale().getVisibleLogicalRange(), k; for (k in d) d[k] = s[k].slice(0, m).concat(d[k]);
          semua(); if (r2) chart.timeScale().setVisibleLogicalRange({ from: r2.from + m, to: r2.to + m }); if (m < 20) habis = true;
        }, function () { muat = false; });
      }
    });

    // hitung mundur penutupan candle, menempel pada label harga terakhir seperti di TradingView
    var judul = null;
    function label() {
      var t = ''; if (d && d.t.length) {
        var sisa = d.t[d.t.length - 1] + DUR[tf] - Math.floor(Date.now() / 1000), j = Math.floor(sisa / 3600), m = Math.floor(sisa % 3600 / 60);
        if (sisa >= 0 && sisa <= DUR[tf]) t = (j ? j + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + sisa % 60).slice(-2);
      }
      if (t !== judul) { judul = t; candle.applyOptions({ title: t }); }
    }
    setInterval(label, 500);
    me.chart = chart; me.seri = candle;
  }
  root.BPGrafik = Grafik; root.BPWarna = W; root.BPTema = function (n) { for (var k in TEMA[n]) W[k] = TEMA[n][k]; };
})(typeof self !== 'undefined' ? self : this);
