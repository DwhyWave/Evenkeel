/* Evenkeel: data bursa. Hanya data publik: tidak ada API key, tidak ada akun, tidak bisa membuat order. */
(function (root) {
  'use strict';
  var DUR = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  var kueri = 0, tunggu = {};

  // Jembatan ke Android. Di luar Android (saat diuji) window.BPAmbil bisa menggantikannya.
  root.BPnet = function (id, kode, isi) { var t = tunggu[id]; if (!t) return; delete tunggu[id]; clearTimeout(t.jam); t.selesai(kode, isi); };
  function ambil(url, batas) {
    if (root.BPAmbil) return root.BPAmbil(url);
    return new Promise(function (ok, gagal) {
      var id = ++kueri;
      tunggu[id] = {
        jam: setTimeout(function () { delete tunggu[id]; gagal(galat('lambat')); }, batas || 12000),
        selesai: function (kode, isi) {
          if (kode === 0) return gagal(galat('jaringan', isi));
          var j; try { j = JSON.parse(isi); } catch (e) { return gagal(galat(kode === 403 || kode === 451 ? 'wilayah' : 'rusak', kode)); }
          if (kode === 451 || kode === 403) return gagal(galat('wilayah', kode));
          if (kode === 429 || kode === 418) return gagal(galat('ramai', kode));
          ok(j);
        }
      };
      try { root.Android.ambil(id, url); } catch (e) { delete tunggu[id]; gagal(galat('jaringan', String(e))); }
    });
  }
  function galat(jenis, info) { var e = new Error(jenis); e.jenis = jenis; e.info = info; return e; }
  function kosong() { return { t: [], o: [], h: [], l: [], c: [], v: [] }; }
  function dorong(s, t, o, h, l, c, v) { s.t.push(t); s.o.push(+o); s.h.push(+h); s.l.push(+l); s.c.push(+c); s.v.push(+v); }
  function desimal(x) { var s = String(x); if (/e-/.test(s)) return +s.split('e-')[1]; var i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  // Binance menulis nol di belakang (0.6683000), jadi langkah harganya dibaca dari beberapa harga tanpa nol itu.
  function desimalBinance(t) { return Math.max.apply(0, [t.lastPrice, t.highPrice, t.lowPrice, t.openPrice].filter(function (x) { return +x > 0; }).map(function (x) { return desimal(String(+x)); })); }
  // Format array [waktu ms, o, h, l, c, volume, ...]; dipakai Binance, Bitget, dan MEXC spot.
  function dariBaris(a) { var s = kosong(); a.forEach(function (k) { dorong(s, Math.floor(+k[0] / 1000), k[1], k[2], k[3], k[4], k[5]); }); return s; }

  var MEXC = 'https://api.mexc.com', BGET = 'https://api.bitget.com';
  var SUMBER = {
    MEXC: {
      futures: {
        maks: 2000, sim: function (p) { return p.base + '_' + p.quote; }, tf: { '1m': 'Min1', '5m': 'Min5', '15m': 'Min15', '1h': 'Min60', '4h': 'Hour4', '1d': 'Day1' },
        info: function (y) {
          var u = MEXC + '/api/v1/contract/';
          return Promise.all([ambil(u + 'ticker?symbol=' + y), ambil(u + 'detail?symbol=' + y), ambil(u + 'funding_rate/' + y).catch(function () { return {}; })]).then(function (r) {
            if (!r[0].success || !r[1].success || !r[0].data || !r[1].data) throw galat('takada');
            var t = r[0].data, d = r[1].data, f = r[2].data || {};
            return { harga: t.lastPrice, ubah: t.riseFallRatesOfTimezone ? t.riseFallRatesOfTimezone[0] : t.riseFallRate, // elemen pertama = 24 jam berjalan
              hi24: t.high24Price, lo24: t.lower24Price, vol24: t.amount24, funding: f.fundingRate != null ? f.fundingRate : t.fundingRate, siklus: f.collectCycle, indeks: t.indexPrice, wajar: t.fairPrice,
              oi: t.holdVol * d.contractSize * t.lastPrice, dec: d.priceScale, mmr: d.maintenanceMarginRate, levMaks: d.maxLeverage, fee: d.takerFeeRate, kontrak: d.contractSize };
          });
        },
        kline: function (y, tf, n, sampai, info) {
          var akhir = sampai || Math.floor(Date.now() / 1000) + DUR[tf], cs = info && info.kontrak || 1;
          return ambil(MEXC + '/api/v1/contract/kline/' + y + '?interval=' + this.tf[tf] + '&start=' + (akhir - n * DUR[tf]) + '&end=' + akhir).then(function (r) {
            if (!r.success) throw galat('takada'); var d = r.data, s = kosong();
            for (var i = 0; i < d.time.length; i++) dorong(s, d.time[i], d.open[i], d.high[i], d.low[i], d.close[i], d.vol[i] * cs);
            return s;
          });
        },
        ws: function (y, tf, info) {
          var iv = this.tf[tf], cs = info.kontrak || 1;
          return { url: 'wss://contract.mexc.com/edge', buka: [{ method: 'sub.kline', param: { symbol: y, interval: iv }, gzip: false }], ping: { method: 'ping' }, tiap: 15000, // MEXC memutus koneksi setelah 60 detik tanpa ping
            baca: function (m) { var d = m.data; return m.channel === 'push.kline' && d && d.interval === iv && d.symbol === y ? { t: d.t, o: +d.o, h: +d.h, l: +d.l, c: +d.c, v: d.q * cs } : null; } };
        }
      },
      spot: {
        maks: 500, sim: function (p) { return p.base + p.quote; }, tf: { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '60m', '4h': '4h', '1d': '1d' }, polling: 1000,
        info: function (y) { return ambil(MEXC + '/api/v3/ticker/24hr?symbol=' + y).then(function (t) { if (!t.lastPrice) throw galat('takada'); return { harga: +t.lastPrice, ubah: +t.priceChangePercent, hi24: +t.highPrice, lo24: +t.lowPrice, vol24: +t.quoteVolume, dec: desimal(t.lastPrice), fee: 0.0005 }; }); },
        kline: function (y, tf, n, sampai) { // endTime saja diabaikan MEXC, jadi startTime selalu ikut dikirim
          var u = MEXC + '/api/v3/klines?symbol=' + y + '&interval=' + this.tf[tf] + '&limit=' + n;
          if (sampai) u += '&startTime=' + (sampai - n * DUR[tf]) * 1000 + '&endTime=' + sampai * 1000;
          return ambil(u).then(function (r) { if (!Array.isArray(r)) throw galat('takada'); return dariBaris(r); });
        }
      }
    },
    Binance: {
      futures: {
        maks: 1000, sim: function (p) { return p.base + p.quote; }, tf: { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d' },
        info: function (y) {
          var u = 'https://fapi.binance.com/fapi/v1/';
          return Promise.all([ambil(u + 'ticker/24hr?symbol=' + y), ambil(u + 'premiumIndex?symbol=' + y), ambil(u + 'openInterest?symbol=' + y).catch(function () { return {}; })]).then(function (r) {
            var t = r[0], q = r[1]; if (!t.lastPrice) throw galat(/restricted location/i.test(t.msg || '') ? 'wilayah' : 'takada');
            return { harga: +t.lastPrice, ubah: t.priceChangePercent / 100, hi24: +t.highPrice, lo24: +t.lowPrice, vol24: +t.quoteVolume, funding: +q.lastFundingRate, indeks: +q.indexPrice, wajar: +q.markPrice, oi: r[2].openInterest ? r[2].openInterest * t.lastPrice : null, dec: desimalBinance(t), mmr: 0.01, mmrKira: true, levMaks: 75, fee: 0.0005 };
          });
        },
        kline: function (y, tf, n, sampai) { return ambil('https://fapi.binance.com/fapi/v1/klines?symbol=' + y + '&interval=' + tf + '&limit=' + n + (sampai ? '&endTime=' + (sampai * 1000 - 1) : '')).then(function (r) { if (!Array.isArray(r)) throw galat('takada'); return dariBaris(r); }); },
        ws: function (y, tf) { return wsBinance('wss://fstream.binance.com/market/ws/', y, tf); }
      },
      spot: {
        maks: 1000, sim: function (p) { return p.base + p.quote; }, tf: { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d' },
        info: function (y) { return ambil('https://data-api.binance.vision/api/v3/ticker/24hr?symbol=' + y).then(function (t) { if (!t.lastPrice) throw galat('takada'); return { harga: +t.lastPrice, ubah: t.priceChangePercent / 100, hi24: +t.highPrice, lo24: +t.lowPrice, vol24: +t.quoteVolume, dec: Math.max(2, desimalBinance(t)), fee: 0.001 }; }); },
        kline: function (y, tf, n, sampai) { return ambil('https://data-api.binance.vision/api/v3/klines?symbol=' + y + '&interval=' + tf + '&limit=' + n + (sampai ? '&endTime=' + (sampai * 1000 - 1) : '')).then(function (r) { if (!Array.isArray(r)) throw galat('takada'); return dariBaris(r); }); },
        ws: function (y, tf) { return wsBinance('wss://data-stream.binance.vision/ws/', y, tf); }
      }
    },
    Bitget: {
      futures: {
        maks: 1000, sim: function (p) { return p.base + p.quote; }, tf: { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc' },
        info: function (y) {
          var u = BGET + '/api/v2/mix/market/', q = '?symbol=' + y + '&productType=USDT-FUTURES';
          return Promise.all([ambil(u + 'ticker' + q), ambil(u + 'contracts' + q)]).then(function (r) {
            var t = r[0].data && r[0].data[0], d = r[1].data && r[1].data[0]; if (!t || !d) throw galat('takada');
            return { harga: +t.lastPr, ubah: +t.change24h, hi24: +t.high24h, lo24: +t.low24h, vol24: +t.usdtVolume, funding: +t.fundingRate, siklus: +d.fundInterval, indeks: +t.indexPrice, wajar: +t.markPrice, oi: t.holdingAmount * t.lastPr, dec: +d.pricePlace, mmr: 0.01, mmrKira: true, levMaks: +d.maxLever, fee: +d.takerFeeRate };
          });
        },
        kline: function (y, tf, n, sampai) { return ambil(BGET + '/api/v2/mix/market/candles?symbol=' + y + '&productType=USDT-FUTURES&granularity=' + this.tf[tf] + '&limit=' + n + (sampai ? '&endTime=' + (sampai * 1000 - 1) : '')).then(function (r) { if (!Array.isArray(r.data)) throw galat('takada'); return dariBaris(r.data); }); },
        ws: function (y, tf) { return wsBitget('USDT-FUTURES', y, this.tf[tf]); }
      },
      spot: {
        maks: 1000, sim: function (p) { return p.base + p.quote; }, tf: { '1m': '1min', '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h', '1d': '1Dutc' }, tfWs: { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc' },
        info: function (y) { return ambil(BGET + '/api/v2/spot/market/tickers?symbol=' + y).then(function (r) { var t = r.data && r.data[0]; if (!t) throw galat('takada'); return { harga: +t.lastPr, ubah: +t.change24h, hi24: +t.high24h, lo24: +t.low24h, vol24: +t.usdtVolume, dec: desimal(t.lastPr), fee: 0.001 }; }); },
        kline: function (y, tf, n, sampai) { return ambil(BGET + '/api/v2/spot/market/candles?symbol=' + y + '&granularity=' + this.tf[tf] + '&limit=' + n + (sampai ? '&endTime=' + (sampai * 1000 - 1) : '')).then(function (r) { if (!Array.isArray(r.data)) throw galat('takada'); return dariBaris(r.data); }); },
        ws: function (y, tf) { return wsBitget('SPOT', y, this.tfWs[tf]); }
      }
    }
  };
  function balik(a) { return a.slice().reverse(); }
  function angkaD(x) { return desimal(String(+x)); } // jumlah desimal dari ukuran langkah harga
  function bybit(kat) {
    var U = 'https://api.bybit.com/v5/market/', FT = kat === 'linear', IV = { '1m': '1', '5m': '5', '15m': '15', '1h': '60', '4h': '240', '1d': 'D' };
    return {
      maks: 1000, sim: function (p) { return p.base + p.quote; }, tf: IV,
      info: function (y) {
        return Promise.all([ambil(U + 'tickers?category=' + kat + '&symbol=' + y), ambil(U + 'instruments-info?category=' + kat + '&symbol=' + y)]).then(function (r) {
          var t = r[0].result && r[0].result.list && r[0].result.list[0], d = r[1].result && r[1].result.list && r[1].result.list[0]; if (!t || !d) throw galat('takada');
          var o = { harga: +t.lastPrice, ubah: +t.price24hPcnt, hi24: +t.highPrice24h, lo24: +t.lowPrice24h, vol24: +t.turnover24h, dec: angkaD(d.priceFilter.tickSize), fee: FT ? 0.00055 : 0.001 };
          if (FT) { o.funding = t.fundingRate === '' ? null : +t.fundingRate; o.siklus = d.fundingInterval / 60; o.indeks = +t.indexPrice; o.wajar = +t.markPrice; o.oi = +t.openInterestValue; o.mmr = 0.01; o.mmrKira = true; o.levMaks = +d.leverageFilter.maxLeverage; } return o;
        });
      },
      kline: function (y, tf, n, sampai) { return ambil(U + 'kline?category=' + kat + '&symbol=' + y + '&interval=' + IV[tf] + '&limit=' + n + (sampai ? '&end=' + (sampai * 1000 - 1) : '')).then(function (r) { if (!r.result || !Array.isArray(r.result.list)) throw galat('takada'); return dariBaris(balik(r.result.list)); }); },
      ws: function (y, tf) { var tp = 'kline.' + IV[tf] + '.' + y; return { url: 'wss://stream.bybit.com/v5/public/' + kat, buka: [{ op: 'subscribe', args: [tp] }], ping: { op: 'ping' }, baca: function (m) { var k = m.topic === tp && m.data && m.data[0]; return k ? { t: Math.floor(k.start / 1000), o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.volume } : null; } }; }
    };
  }
  function okx(jenis) {
    var U = 'https://www.okx.com/api/v5/', FT = jenis === 'SWAP', IV = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc' };
    function lilin(k) { return [k[0], k[1], k[2], k[3], k[4], FT ? k[6] : k[5]]; }
    return {
      maks: 300, sim: function (p) { return p.base + '-' + p.quote + (FT ? '-SWAP' : ''); }, tf: IV,
      info: function (y) {
        var q = '?instId=' + y, k = function () { return {}; };
        return Promise.all([ambil(U + 'market/ticker' + q), ambil(U + 'public/instruments?instType=' + jenis + '&instId=' + y), FT ? ambil(U + 'public/funding-rate' + q).catch(k) : {}, FT ? ambil(U + 'public/open-interest?instType=SWAP&instId=' + y).catch(k) : {}]).then(function (r) {
          var t = r[0].data && r[0].data[0], d = r[1].data && r[1].data[0], f = r[2].data && r[2].data[0], oi = r[3].data && r[3].data[0]; if (!t || !d) throw galat('takada'); var h = +t.last;
          var o = { harga: h, ubah: h / t.open24h - 1, hi24: +t.high24h, lo24: +t.low24h, vol24: FT ? t.volCcy24h * h : +t.volCcy24h, dec: angkaD(d.tickSz), fee: FT ? 0.0005 : 0.001 };
          if (FT) { o.funding = f ? +f.fundingRate : null; o.siklus = f && f.nextFundingTime && f.fundingTime ? Math.round((f.nextFundingTime - f.fundingTime) / 36e5) || 8 : 8; o.oi = oi ? +oi.oiUsd : null; o.kontrak = d.ctVal * (d.ctMult || 1); o.mmr = 0.01; o.mmrKira = true; o.levMaks = +d.lever; } return o;
        });
      },
      kline: function (y, tf, n, sampai) { var lama = sampai && Date.now() / 1000 - sampai > 1100 * DUR[tf]; return ambil(U + 'market/' + (lama ? 'history-candles' : 'candles') + '?instId=' + y + '&bar=' + IV[tf] + '&limit=' + Math.min(n, 300) + (sampai ? '&after=' + sampai * 1000 : '')).then(function (r) { if (!Array.isArray(r.data) || r.code !== '0') throw galat('takada'); return dariBaris(balik(r.data).map(lilin)); }); },
      ws: function (y, tf) { var c = 'candle' + IV[tf]; return { url: 'wss://ws.okx.com/ws/v5/business', buka: [{ op: 'subscribe', args: [{ channel: c, instId: y }] }], ping: 'ping', baca: function (m) { var k = m.arg && m.arg.channel === c && m.data && m.data[0]; if (!k) return null; k = lilin(k); return { t: Math.floor(+k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; } }; }
    };
  }
  var IVG = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d' }, GATE = 'https://api.gateio.ws/api/v4/';
  function gateSim(p) { return p.base + '_' + p.quote; }
  function detik() { return Math.floor(Date.now() / 1000); }
  var gateF = {
    maks: 1000, sim: gateSim, tf: IVG,
    info: function (y) {
      return Promise.all([ambil(GATE + 'futures/usdt/tickers?contract=' + y), ambil(GATE + 'futures/usdt/contracts/' + y)]).then(function (r) {
        var t = Array.isArray(r[0]) && r[0][0], d = r[1]; if (!t || !d || !d.quanto_multiplier) throw galat('takada'); var h = +t.last, k = +d.quanto_multiplier;
        return { harga: h, ubah: t.change_percentage / 100, hi24: +t.high_24h, lo24: +t.low_24h, vol24: +t.volume_24h_settle || +t.volume_24h_quote, funding: +t.funding_rate, siklus: d.funding_interval / 3600, indeks: +t.index_price, wajar: +t.mark_price, oi: t.total_size * k * h, dec: angkaD(d.order_price_round), mmr: +d.maintenance_rate, levMaks: +d.leverage_max, fee: 0.0005, kontrak: k };
      });
    },
    kline: function (y, tf, n, sampai, info) { var k = info && info.kontrak || 1; return ambil(GATE + 'futures/usdt/candlesticks?contract=' + y + '&interval=' + tf + (sampai ? '&from=' + (sampai - n * DUR[tf]) + '&to=' + (sampai - 1) : '&limit=' + n)).then(function (r) { if (!Array.isArray(r)) throw galat('takada'); var s = kosong(); r.forEach(function (c) { dorong(s, +c.t, c.o, c.h, c.l, c.c, c.v * k); }); return s; }); },
    ws: function (y, tf, info) { var k = info.kontrak || 1, n = tf + '_' + y; return { url: 'wss://fx-ws.gateio.ws/v4/ws/usdt', buka: [{ time: detik(), channel: 'futures.candlesticks', event: 'subscribe', payload: [tf, y] }], ping: { channel: 'futures.ping' }, baca: function (m) { var c = m.channel === 'futures.candlesticks' && m.event === 'update' && m.result && m.result[0]; return c && c.n === n ? { t: +c.t, o: +c.o, h: +c.h, l: +c.l, c: +c.c, v: c.v * k } : null; } }; }
  };
  var gateS = {
    maks: 1000, sim: gateSim, tf: IVG,
    info: function (y) { return Promise.all([ambil(GATE + 'spot/tickers?currency_pair=' + y), ambil(GATE + 'spot/currency_pairs/' + y)]).then(function (r) { var t = Array.isArray(r[0]) && r[0][0]; if (!t || !t.last) throw galat('takada'); return { harga: +t.last, ubah: t.change_percentage / 100, hi24: +t.high_24h, lo24: +t.low_24h, vol24: +t.quote_volume, dec: r[1].precision != null ? r[1].precision : desimal(t.last), fee: 0.002 }; }); },
    kline: function (y, tf, n, sampai) { return ambil(GATE + 'spot/candlesticks?currency_pair=' + y + '&interval=' + tf + (sampai ? '&from=' + (sampai - n * DUR[tf]) + '&to=' + (sampai - 1) : '&limit=' + n)).then(function (r) { if (!Array.isArray(r)) throw galat('takada'); var s = kosong(); r.forEach(function (c) { dorong(s, +c[0], c[5], c[3], c[4], c[2], c[6]); }); return s; }); },
    ws: function (y, tf) { var n = tf + '_' + y; return { url: 'wss://api.gateio.ws/ws/v4/', buka: [{ time: detik(), channel: 'spot.candlesticks', event: 'subscribe', payload: [tf, y] }], ping: { channel: 'spot.ping' }, baca: function (m) { var c = m.channel === 'spot.candlesticks' && m.event === 'update' && m.result; return c && c.n === n ? { t: +c.t, o: +c.o, h: +c.h, l: +c.l, c: +c.c, v: +c.a } : null; } }; }
  };
  var KU = 'https://api-futures.kucoin.com/api/v1/', kucoinF = {
    maks: 500, sim: function (p) { return (p.base === 'BTC' ? 'XBT' : p.base) + p.quote + 'M'; }, tf: { '1m': 1, '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1d': 1440 }, polling: 1000,
    info: function (y) { return ambil(KU + 'contracts/' + y).then(function (r) { var d = r.data; if (!d || !d.lastTradePrice) throw galat('takada'); return { harga: +d.lastTradePrice, ubah: +d.priceChgPct, hi24: +d.highPrice, lo24: +d.lowPrice, vol24: +d.turnoverOf24h, funding: d.fundingFeeRate, siklus: d.fundingRateGranularity / 36e5, indeks: +d.indexPrice, wajar: +d.markPrice, oi: d.openInterest * d.multiplier * d.lastTradePrice, dec: angkaD(d.tickSize), mmr: +d.maintainMargin, levMaks: +d.maxLeverage, fee: +d.takerFeeRate, kontrak: +d.multiplier }; }); },
    kline: function (y, tf, n, sampai, info) { var k = info && info.kontrak || 1, a = (sampai || detik() + DUR[tf]) * 1000; return ambil(KU + 'kline/query?symbol=' + y + '&granularity=' + this.tf[tf] + '&from=' + (a - n * DUR[tf] * 1000) + '&to=' + (a - 1)).then(function (r) { if (!Array.isArray(r.data)) throw galat('takada'); return dariBaris(r.data.map(function (c) { return [c[0], c[1], c[2], c[3], c[4], c[5] * k]; })); }); }
  };
  var KS = 'https://api.kucoin.com/api/v1/market/', kucoinS = {
    maks: 1500, sim: function (p) { return p.base + '-' + p.quote; }, tf: { '1m': '1min', '5m': '5min', '15m': '15min', '1h': '1hour', '4h': '4hour', '1d': '1day' }, polling: 1000,
    info: function (y) { return ambil(KS + 'stats?symbol=' + y).then(function (r) { var d = r.data; if (!d || !d.last) throw galat('takada'); return { harga: +d.last, ubah: +d.changeRate, hi24: +d.high, lo24: +d.low, vol24: +d.volValue, dec: desimal(d.last), fee: 0.001 }; }); },
    kline: function (y, tf, n, sampai) { var a = sampai || detik() + DUR[tf]; return ambil(KS + 'candles?type=' + this.tf[tf] + '&symbol=' + y + '&startAt=' + (a - n * DUR[tf]) + '&endAt=' + a).then(function (r) { if (!Array.isArray(r.data)) throw galat('takada'); return dariBaris(balik(r.data).map(function (c) { return [c[0] * 1000, c[1], c[3], c[4], c[2], c[5]]; })); }); }
  };
  var HX = 'https://api.hbdm.com/linear-swap-', htxF = {
    maks: 2000, sim: function (p) { return p.base + '-' + p.quote; }, tf: { '1m': '1min', '5m': '5min', '15m': '15min', '1h': '60min', '4h': '4hour', '1d': '1day' },
    info: function (y) {
      var q = '?contract_code=' + y, k = function () { return {}; };
      return Promise.all([ambil(HX + 'ex/market/detail/merged' + q), ambil(HX + 'api/v1/swap_contract_info' + q), ambil(HX + 'api/v1/swap_funding_rate' + q).catch(k), ambil(HX + 'api/v1/swap_open_interest' + q).catch(k)]).then(function (r) {
        var t = r[0].tick, d = r[1].data && r[1].data[0], f = r[2].data, oi = r[3].data && r[3].data[0]; if (!t || !d) throw galat('takada');
        return { harga: +t.close, ubah: t.close / t.open - 1, hi24: +t.high, lo24: +t.low, vol24: +t.trade_turnover, funding: f && f.funding_rate != null ? +f.funding_rate : null, siklus: 8, oi: oi ? +oi.value : null, dec: angkaD(d.price_tick), mmr: 0.01, mmrKira: true, levMaks: null, fee: 0.0005 };
      });
    },
    kline: function (y, tf, n, sampai) { return ambil(HX + 'ex/market/history/kline?contract_code=' + y + '&period=' + this.tf[tf] + (sampai ? '&from=' + (sampai - n * DUR[tf]) + '&to=' + (sampai - 1) : '&size=' + n)).then(function (r) { if (!Array.isArray(r.data)) throw galat('takada'); var s = kosong(); r.data.forEach(function (c) { dorong(s, c.id, c.open, c.high, c.low, c.close, c.amount); }); return s; }); },
    ws: function (y, tf) { var c = 'market.' + y + '.kline.' + this.tf[tf]; return { url: 'wss://api.hbdm.com/linear-swap-ws', gz: true, buka: [{ sub: c, id: 'k' }], jawab: function (m) { return m.ping ? { pong: m.ping } : null; }, baca: function (m) { var k = m.ch === c && m.tick; return k ? { t: k.id, o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.amount } : null; } }; }
  };
  var BX = 'https://open-api.bingx.com/openApi/swap/', bingxF = {
    maks: 1000, sim: function (p) { return p.base + '-' + p.quote; }, tf: IVG,
    info: function (y) {
      var q = '?symbol=' + y, k = function () { return {}; };
      return Promise.all([ambil(BX + 'v2/quote/ticker' + q), ambil(BX + 'v2/quote/premiumIndex' + q).catch(k), ambil(BX + 'v2/quote/openInterest' + q).catch(k)]).then(function (r) {
        var t = r[0].data, f = r[1].data || {}, oi = r[2].data || {}; if (Array.isArray(t)) t = t[0]; if (!t || !(+t.lastPrice > 0)) throw galat('takada');
        return { harga: +t.lastPrice, ubah: t.priceChangePercent / 100, hi24: +t.highPrice, lo24: +t.lowPrice, vol24: +t.quoteVolume, funding: f.lastFundingRate != null ? +f.lastFundingRate : null, siklus: f.fundingIntervalHours || 8, indeks: +f.indexPrice || null, wajar: +f.markPrice || null, oi: +oi.openInterest || null, dec: desimal(t.lastPrice), mmr: 0.01, mmrKira: true, levMaks: null, fee: 0.0005 };
      });
    },
    kline: function (y, tf, n, sampai) { return ambil(BX + 'v3/quote/klines?symbol=' + y + '&interval=' + tf + '&limit=' + n + (sampai ? '&startTime=' + (sampai - n * DUR[tf]) * 1000 + '&endTime=' + (sampai * 1000 - 1) : '')).then(function (r) { if (!Array.isArray(r.data)) throw galat('takada'); return dariBaris(r.data.map(function (c) { return [c.time, c.open, c.high, c.low, c.close, c.volume]; }).sort(function (a, b) { return a[0] - b[0]; })); }); },
    ws: function (y, tf) { var c = y + '@kline_' + tf; return { url: 'wss://open-api-swap.bingx.com/swap-market', gz: true, buka: [{ id: 'k', reqType: 'sub', dataType: c }], jawab: function (m) { return m === 'Ping' ? 'Pong' : null; }, baca: function (m) { var k = m.dataType === c && m.data && m.data[0]; return k ? { t: Math.floor(k.T / 1000), o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v } : null; } }; }
  };
  /* Hyperliquid hanya menerima POST, jadi permintaannya lewat WebSocket miliknya sendiri. Ditutup lagi setelah 20 detik tidak dipakai. */
  var HL = 'wss://api.hyperliquid.xyz/ws', hlW = null, hlT = {}, hlNo = 0, hlJam, hlM = null;
  function hl(p) {
    return new Promise(function (ok, gagal) {
      var id = ++hlNo, m = JSON.stringify({ method: 'post', id: id, request: { type: 'info', payload: p } }), w = hlW;
      hlT[id] = { ok: ok, gagal: gagal, jam: setTimeout(function () { delete hlT[id]; gagal(galat('lambat')); }, 10000) };
      clearTimeout(hlJam); hlJam = setTimeout(function () { if (hlW) hlW.close(); hlW = null; }, 20000);
      if (w && w.readyState === 1) return w.send(m); if (w && w.readyState === 0) return void w.antre.push(m);
      try { w = hlW = new WebSocket(HL); } catch (e) { clearTimeout(hlT[id].jam); delete hlT[id]; return gagal(galat('jaringan')); } w.antre = [m];
      w.onopen = function () { w.antre.forEach(function (x) { w.send(x); }); w.antre = []; };
      w.onmessage = function (e) { var r, t; try { r = JSON.parse(e.data); } catch (x) { return; } if (r.channel !== 'post' || !r.data || !(t = hlT[r.data.id])) return; delete hlT[r.data.id]; clearTimeout(t.jam); r = r.data.response; if (r && r.type === 'info' && r.payload) t.ok(r.payload.data); else t.gagal(galat('takada')); };
      w.onclose = function () { if (hlW !== w) return; hlW = null; for (var k in hlT) { clearTimeout(hlT[k].jam); hlT[k].gagal(galat('jaringan')); } hlT = {}; };
    });
  }
  function hlSemua() { if (hlM && Date.now() - hlM.t < 30000) return hlM.j; hlM = { t: Date.now(), j: hl({ type: 'metaAndAssetCtxs' }).then(function (d) { var o = {}; d[0].universe.forEach(function (u, i) { if (!u.isDelisted && d[1][i]) o[u.name] = { u: u, c: d[1][i] }; }); return o; }) }; hlM.j.catch(function () { hlM = null; }); return hlM.j; }
  var hyperF = {
    maks: 5000, sim: function (p) { if (p.quote !== 'USDT' && p.quote !== 'USDC') return '-'; return p.base; }, tf: IVG,
    info: function (y) { return hlSemua().then(function (o) { var x = o[y], c = x && x.c, h; if (!x) throw galat('takada'); h = +(c.midPx || c.markPx); return { harga: h, ubah: h / c.prevDayPx - 1, hi24: null, lo24: null, vol24: +c.dayNtlVlm, funding: +c.funding, siklus: 1, indeks: +c.oraclePx, wajar: +c.markPx, oi: c.openInterest * c.markPx, dec: Math.min(6 - x.u.szDecimals, Math.max(desimal(c.markPx), desimal(c.midPx || c.markPx))), mmr: 0.5 / x.u.maxLeverage, levMaks: x.u.maxLeverage, fee: 0.00045 }; }); },
    kline: function (y, tf, n, sampai) { var a = sampai || detik() + DUR[tf]; return hl({ type: 'candleSnapshot', req: { coin: y, interval: tf, startTime: (a - n * DUR[tf]) * 1000, endTime: a * 1000 - 1 } }).then(function (r) { if (!Array.isArray(r)) throw galat('takada'); return dariBaris(r.map(function (c) { return [c.t, c.o, c.h, c.l, c.c, c.v]; })); }); },
    ws: function (y, tf) { return { url: HL, buka: [{ method: 'subscribe', subscription: { type: 'candle', coin: y, interval: tf } }], ping: { method: 'ping' }, baca: function (m) { var k = m.channel === 'candle' && m.data; return k && k.i === tf ? { t: Math.floor(k.t / 1000), o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v } : null; } }; }
  };
  SUMBER.Hyperliquid = { futures: hyperF };
  SUMBER.Bybit = { futures: bybit('linear'), spot: bybit('spot') }; SUMBER.OKX = { futures: okx('SWAP'), spot: okx('SPOT') }; SUMBER.Gate = { futures: gateF, spot: gateS }; SUMBER.KuCoin = { futures: kucoinF, spot: kucoinS }; SUMBER.HTX = { futures: htxF }; SUMBER.BingX = { futures: bingxF };
  var URUT = { futures: ['Binance', 'MEXC', 'Bybit', 'OKX', 'Bitget', 'Gate', 'KuCoin', 'HTX', 'BingX', 'Hyperliquid'], spot: ['Binance', 'MEXC', 'Bybit', 'OKX', 'Bitget', 'Gate', 'KuCoin'] };
  function wsBinance(u, y, tf) { return { url: u + y.toLowerCase() + '@kline_' + tf, buka: [], baca: function (m) { var k = m.k; return m.e === 'kline' && k ? { t: Math.floor(k.t / 1000), o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v } : null; } }; }
  function wsBitget(jenis, y, iv) { return { url: 'wss://ws.bitget.com/v2/ws/public', buka: [{ op: 'subscribe', args: [{ instType: jenis, channel: 'candle' + iv, instId: y }] }], ping: 'ping', tiap: 25000,
    baca: function (m) { var a = m.data; if (!Array.isArray(a) || !a.length || !m.arg || m.arg.channel !== 'candle' + iv) return null; var k = a[a.length - 1]; return { t: Math.floor(+k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; } }; }

  // Mengambil n candle, bertahap kalau melebihi batas per permintaan. Hasil urut dari lama ke baru, tanpa ganda.
  function candle(b, pasar, y, tf, n, info, sampai) {
    var S = SUMBER[b][pasar], semua = kosong(), putaran = 0;
    function langkah(kurang, akhir) {
      return S.kline(y, tf, Math.min(S.maks, kurang), akhir, info).then(function (s) {
        var potong = semua.t.length ? semua.t[0] : Infinity, i, m = 0;
        while (m < s.t.length && s.t[m] < potong) m++;
        if (!m) return semua;
        var k; for (k in semua) semua[k] = s[k].slice(0, m).concat(semua[k]);
        putaran++;
        // berhenti kalau cukup, kalau data habis, atau setelah 6 putaran
        if (semua.t.length >= n || m < Math.min(S.maks, kurang) * 0.9 || putaran >= 6) return semua;
        return langkah(n - semua.t.length, semua.t[0]);
      });
    }
    return langkah(n, sampai).then(function (s) { if (!s.t.length) throw galat('takada'); return s; });
  }

  // Otomatis menurut URUT. Semua ditanya bersamaan; yang urutannya lebih depan menang kalau menjawab dalam 3 detik.
  function cari(p, pasar, pilihan) {
    var semua = URUT[pasar]; if (pilihan && SUMBER[pilihan] && SUMBER[pilihan][pasar]) return tanya(p, pasar, [pilihan]);
    return tanya(p, pasar, semua.slice(0, 6)).catch(function (e) { return tanya(p, pasar, semua.slice(6)).catch(function () { throw e; }); });
  }
  function satuInfo(p, pasar, b) { var S = SUMBER[b][pasar], y = S.sim(p); return S.info(y).then(function (info) { info.bursa = b; return { bursa: b, simbol: y, info: info, kali: 1 }; }); }
  // 1000PEPE, 1MBABYDOGE, dan kPEPE adalah koin yang sama dengan harga dikali 1000 atau sejuta.
  function urai(b) { var m = /^(1000000|100000|10000|1000|1M|k)(?=\D)(.+)$/.exec(b); return m ? [m[2], m[1] === 'k' ? 1000 : m[1] === '1M' ? 1e6 : +m[1]] : [b, 1]; }
  // Satu pair di semua bursa. f(bursa, hasil atau null) dipanggil begitu tiap bursa menjawab. Harga sebanding = harga / kali.
  function semua(p, pasar, f) {
    var u = urai(p.base);
    return Promise.all(URUT[pasar].map(function (b) {
      function coba(base, kali) { return satuInfo({ base: base, quote: p.quote }, pasar, b).then(function (h) { h.kali = kali; return h; }); }
      var j = satuInfo(p, pasar, b), lain = u[1] > 1 ? [[u[0], 1 / u[1]], ['k' + u[0], 1000 / u[1]]] : [['1000' + p.base, 1000], ['k' + p.base, 1000]]; if (b !== 'Hyperliquid') lain.pop(); else if (u[1] === 1) lain.shift();
      if (pasar === 'futures') lain.forEach(function (x) { j = j.catch(function (e) { if (e.jenis !== 'takada') throw e; return coba(x[0], x[1]); }); });
      return j.then(function (h) { if (!(h.info.harga > 0)) h = null; f(b, h, 'takada'); return h; }, function (e) { f(b, null, e.jenis || 'rusak'); return null; });
    }));
  }
  function tanya(p, pasar, urut) {
    var hasil = [];
    return new Promise(function (ok, gagal) {
      var selesai = false, toleransi = false;
      function cek() {
        if (selesai) return;
        for (var i = 0; i < urut.length; i++) { if (hasil[i] === undefined) { if (!toleransi) return; continue; } if (hasil[i].info) { selesai = true; return ok(hasil[i]); } }
        if (urut.every(function (_, k) { return hasil[k] !== undefined; })) { selesai = true; var j = hasil.map(function (h) { return h.galat.jenis; }), e = galat(j.indexOf('takada') >= 0 ? 'takada' : j[0], j); e.rinci = urut.map(function (u, k) { return u + ': ' + j[k]; }); gagal(e); }
      }
      setTimeout(function () { toleransi = true; cek(); }, 3000);
      urut.forEach(function (b, i) { satuInfo(p, pasar, b).then(function (h) { hasil[i] = h; }, function (e) { hasil[i] = { galat: e.jenis ? e : galat('rusak', String(e)) }; }).then(cek); });
    });
  }

  // Posisi kerumunan. Setiap sumber boleh gagal sendiri-sendiri.
  function kerumunan(p) {
    var y = p.base + p.quote, d = { ls: [] }, B = 'https://fapi.binance.com/futures/data/';
    function coba(j) { return j.catch(function () { return null; }); }
    return Promise.all([
      coba(ambil(B + 'openInterestHist?symbol=' + y + '&period=1h&limit=25', 6000)), coba(ambil(B + 'globalLongShortAccountRatio?symbol=' + y + '&period=1h&limit=1', 6000)),
      coba(ambil(B + 'topLongShortPositionRatio?symbol=' + y + '&period=1h&limit=1', 6000)), coba(ambil(BGET + '/api/v2/mix/market/account-long-short?symbol=' + y + '&period=1h', 6000))
    ]).then(function (r) {
      if (Array.isArray(r[0]) && r[0].length > 20) d.oi24 = r[0][r[0].length - 1].sumOpenInterest / r[0][0].sumOpenInterest - 1;
      if (Array.isArray(r[1]) && r[1][0]) d.ls.push({ nama: root.T('Semua akun di Binance'), long: +r[1][0].longAccount });
      if (Array.isArray(r[2]) && r[2][0]) d.ls.push({ nama: root.T('Posisi akun besar di Binance'), long: +r[2][0].longAccount });
      if (r[3] && Array.isArray(r[3].data) && r[3].data.length) d.ls.push({ nama: root.T('Semua akun di Bitget'), long: +r[3].data[r[3].data.length - 1].longAccountRatio });
      return d;
    });
  }

  /* Candle live. Setiap transaksi langsung menggerakkan candle, lalu candle resmi dari bursa datang mengoreksi.
     Kalau WebSocket tidak tersambung, transaksi terbaru diambil lewat permintaan biasa sekitar dua kali sedetik sambil terus mencoba menyambung. */
  function Live(o) { // o: {bursa, pasar, simbol, tf, info, candle(k), tik([{t, p, v}]), status(s)}
    var S = SUMBER[o.bursa][o.pasar], X = TX[o.bursa][o.pasar], x = X.ws && X.ws(o.simbol, o.info), ws = null, mati = false, pinger, jaga, ulang, jeda = 1000, akhir = Date.now(), awal = Date.now(), st = '', rest = false, jamRest, tCandle = 0, lihat = {}, urut = [];
    function status(s) { if (s !== st && !mati) { st = s; o.status(s); } }
    function tik(a) {
      var b = a.filter(function (z) { return z.t > 0 && z.p > 0 && !lihat[z.id]; }).sort(function (p, q) { return p.t - q.t; }); if (!b.length) return;
      b.forEach(function (z) { lihat[z.id] = 1; urut.push(z.id); }); while (urut.length > 3000) delete lihat[urut.shift()];
      o.tik(b.map(function (z) { return { t: Math.floor(z.t / 1000), p: z.p, v: z.t > awal ? z.q / z.p : 0 }; })); // volume sebelum tersambung sudah ada di candle
    }
    function resmi() { tCandle = Date.now(); return S.kline(o.simbol, o.tf, 2, null, o.info).then(function (s) { if (mati) return; for (var i = 0; i < s.t.length; i++) o.candle({ t: s.t[i], o: s.o[i], h: s.h[i], l: s.l[i], c: s.c[i], v: s.v[i] }); }); }
    function putar() { // jalur cadangan: transaksi terbaru, dan candle resmi tiap 4 detik
      if (mati || !rest) return; var ok = true;
      Promise.all([(X.tarik ? X.tarik(o.simbol) : ambil(X.rest(o.simbol), 6000)).then(function (r) { if (!mati) tik(X.baca(r, o.info)); }), Date.now() - tCandle > 4000 ? resmi() : null]).catch(function () { ok = false; }).then(function () { if (mati || !rest) return; status(ok ? 'berkala' : 'putus'); jamRest = setTimeout(putar, ok ? 350 : 2000); });
    }
    function cadangan(y) { if (y === rest) return; rest = y; clearTimeout(jamRest); if (y) putar(); }
    function sambung() {
      if (mati) return; var c = S.ws(o.simbol, o.tf, o.info), w;
      try { w = ws = new WebSocket(c.url); if (c.gz) w.binaryType = 'arraybuffer'; } catch (e) { return cadangan(true); }
      w.onopen = function () { c.buka.concat(x ? [x.tambah || x.buka] : []).forEach(function (m) { w.send(JSON.stringify(m)); }); clearInterval(pinger); if (c.ping) pinger = setInterval(function () { if (w.readyState === 1) w.send(typeof c.ping === 'string' ? c.ping : JSON.stringify(c.ping)); }, 5000); };
      w.onmessage = function (e) {
        buka(e, function (teks) {
          if (w !== ws || mati) return; var m, k, a, j; akhir = Date.now(); if (teks !== 'pong') { try { m = JSON.parse(teks); } catch (z) { m = teks; } if (c.jawab && (j = c.jawab(m))) return w.send(typeof j === 'string' ? j : JSON.stringify(j)); if (!m || typeof m !== 'object') return; k = c.baca(m); a = x ? x.baca(m) : []; }
          jeda = 1000; cadangan(false); status('live'); if (k && k.t && isFinite(k.c)) o.candle(k); if (a && a.length) tik(a);
        });
      };
      w.onclose = function () { if (w !== ws || mati) return; clearInterval(pinger); cadangan(true); clearTimeout(ulang); ulang = setTimeout(sambung, jeda); jeda = Math.min(jeda * 2, 20000); };
      w.onerror = function () { };
    }
    status('sambung');
    if (S.ws) { sambung(); jaga = setInterval(function () { var d = Date.now() - akhir; if (d > 4000 && st === 'sambung' || d > 12000) cadangan(true); if (d > 25000 && ws && ws.readyState === 1) { akhir = Date.now(); ws.close(); } }, 1000); } else cadangan(true);
    this.stop = function () { mati = true; rest = false; clearInterval(pinger); clearInterval(jaga); clearTimeout(jamRest); clearTimeout(ulang); if (ws) { try { ws.close(); } catch (e) { } } };
  }

  /* ---------- daftar pasar ---------- */
  // Bukan kripto di futures MEXC: saham (berakhiran STOCK), indeks, logam, minyak, mata uang.
  var LAIN = {}; 'SP500 NAS100 US30 SPX500 DJ30 HK50 JP225 XAU XAG GOLD SILVER XAUT PAXG USOIL UKOIL WTI BRENT NATGAS COPPER XPT XPD EUR GBP JPY USDC FDUSD USD1 USDE TUSD'.split(' ').forEach(function (x) { LAIN[x] = 1; });
  function bukanKripto(b) { return /STOCK$/.test(b) || !!LAIN[b]; }
  function dariTickerMexc(t) { return { p: +t.lastPrice, ubah: t.riseFallRatesOfTimezone ? +t.riseFallRatesOfTimezone[0] : +t.riseFallRate, vol: +t.amount24, hi: +t.high24Price, lo: +t.lower24Price, fund: +t.fundingRate }; }
  function baris(sim, base, d) { d.sim = sim; d.base = base; d.nama = base + 'USDT'; d.lain = bukanKripto(base); return d; }
  function isi(a) { if (!Array.isArray(a)) throw galat('rusak'); return a; }
  // Binance: kontrak yang sudah ditutup masih ikut terkirim, dikenali dari jam transaksi terakhirnya.
  function dariTickerBinance(t, fund) { return { p: +t.lastPrice, ubah: t.priceChangePercent / 100, vol: +t.quoteVolume, hi: +t.highPrice, lo: +t.lowPrice, fund: fund == null || fund === '' ? null : +fund }; }
  function hidupBinance(r) { var m = 0; isi(r).forEach(function (t) { if (t.closeTime > m) m = t.closeTime; }); return r.filter(function (t) { return +t.lastPrice > 0 && (!m || t.closeTime > m - 108e5); }); }
  var DAFTAR = {
    futures: [['Binance', function () {
        var U = 'https://fapi.binance.com/fapi/v1/';
        return Promise.all([ambil(U + 'ticker/24hr', 45000), ambil(U + 'premiumIndex', 9000).catch(function () { return []; })]).then(function (r) {
          if (!Array.isArray(r[0])) throw galat(/restricted/i.test(r[0] && r[0].msg || '') ? 'wilayah' : 'rusak'); var f = {}; if (Array.isArray(r[1])) r[1].forEach(function (d) { f[d.symbol] = d.lastFundingRate; });
          return hidupBinance(r[0]).filter(function (t) { return /^[^_]+USDT$/.test(t.symbol); }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -4), dariTickerBinance(t, f[t.symbol])); });
        });
      }], ['MEXC', function () { return ambil(MEXC + '/api/v1/contract/ticker', 45000).then(function (r) { if (!Array.isArray(r.data)) throw galat('rusak'); return r.data.filter(function (t) { return /_USDT$/.test(t.symbol) && +t.lastPrice > 0; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -5), dariTickerMexc(t)); }); }); }],
      ['Bitget', function () { return ambil(BGET + '/api/v2/mix/market/tickers?productType=USDT-FUTURES', 45000).then(function (r) { if (!Array.isArray(r.data)) throw galat('rusak'); return r.data.map(function (t) { return baris(t.symbol, t.symbol.replace(/USDT$/, ''), dariTickerBitget(t)); }); }); }],
      ['Bybit', function () { return ambil('https://api.bybit.com/v5/market/tickers?category=linear', 45000).then(function (r) { return isi(r.result && r.result.list).filter(function (t) { return /^[^\-]+USDT$/.test(t.symbol) && +t.lastPrice > 0; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -4), { p: +t.lastPrice, ubah: +t.price24hPcnt, vol: +t.turnover24h, hi: +t.highPrice24h, lo: +t.lowPrice24h, fund: t.fundingRate === '' ? null : +t.fundingRate }); }); }); }],
      ['OKX', function () { return ambil('https://www.okx.com/api/v5/market/tickers?instType=SWAP', 45000).then(function (r) { return isi(r.data).filter(function (t) { return /-USDT-SWAP$/.test(t.instId) && +t.last > 0; }).map(function (t) { return baris(t.instId, t.instId.slice(0, -10), { p: +t.last, ubah: t.last / t.open24h - 1, vol: t.volCcy24h * t.last, hi: +t.high24h, lo: +t.low24h, fund: null }); }); }); }],
      ['Gate', function () { return ambil(GATE + 'futures/usdt/tickers', 45000).then(function (r) { return isi(r).filter(function (t) { return /_USDT$/.test(t.contract) && +t.last > 0; }).map(function (t) { return baris(t.contract, t.contract.slice(0, -5), { p: +t.last, ubah: t.change_percentage / 100, vol: +t.volume_24h_settle || +t.volume_24h_quote, hi: +t.high_24h, lo: +t.low_24h, fund: t.funding_rate == null ? null : +t.funding_rate }); }); }); }],
      ['KuCoin', function () { return ambil(KU + 'contracts/active', 45000).then(function (r) { return isi(r.data).filter(function (d) { return d.quoteCurrency === 'USDT' && /USDTM$/.test(d.symbol) && +d.lastTradePrice > 0; }).map(function (d) { return baris(d.symbol, d.baseCurrency === 'XBT' ? 'BTC' : d.baseCurrency, { p: +d.lastTradePrice, ubah: +d.priceChgPct, vol: +d.turnoverOf24h, hi: +d.highPrice, lo: +d.lowPrice, fund: d.fundingFeeRate == null ? null : +d.fundingFeeRate }); }); }); }],
      ['Hyperliquid', function () { return hlSemua().then(function (o) { return Object.keys(o).filter(function (n) { return /^[A-Z0-9]+$/.test(n) && +o[n].c.markPx > 0; }).map(function (n) { var c = o[n].c, h = +(c.midPx || c.markPx); return baris(n, n, { p: h, ubah: h / c.prevDayPx - 1, vol: +c.dayNtlVlm, hi: null, lo: null, fund: +c.funding }); }); }); }],
      ['BingX', function () { return ambil('https://open-api.bingx.com/openApi/swap/v2/quote/ticker', 45000).then(function (r) { return isi(r.data).filter(function (t) { return /^[^\-]+-USDT$/.test(t.symbol) && +t.lastPrice > 0; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -5), { p: +t.lastPrice, ubah: t.priceChangePercent / 100, vol: +t.quoteVolume, hi: +t.highPrice, lo: +t.lowPrice, fund: null }); }); }); }],
      ['HTX', function () { return ambil('https://api.hbdm.com/linear-swap-ex/market/detail/batch_merged', 45000).then(function (r) { return isi(r.ticks).filter(function (t) { return /^[^\-]+-USDT$/.test(t.contract_code) && +t.close > 0; }).map(function (t) { return baris(t.contract_code, t.contract_code.slice(0, -5), { p: +t.close, ubah: t.close / t.open - 1, vol: +t.trade_turnover, hi: +t.high, lo: +t.low, fund: null }); }); }); }]],
    spot: [['Binance', function () { return ambil('https://data-api.binance.vision/api/v3/ticker/24hr', 45000).then(function (r) { return hidupBinance(r).filter(function (t) { return /USDT$/.test(t.symbol) && +t.quoteVolume >= 30000; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -4), dariTickerBinance(t)); }); }); }],
      ['MEXC', function () { return ambil(MEXC + '/api/v3/ticker/24hr', 45000).then(function (r) { if (!Array.isArray(r)) throw galat('rusak'); return r.filter(function (t) { return /USDT$/.test(t.symbol) && +t.quoteVolume >= 30000 && +t.lastPrice > 0; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -4), dariTickerSpot(t)); }); }); }],
      ['Bitget', function () { return ambil(BGET + '/api/v2/spot/market/tickers', 45000).then(function (r) { if (!Array.isArray(r.data)) throw galat('rusak'); return r.data.filter(function (t) { return /USDT$/.test(t.symbol) && +t.usdtVolume >= 30000; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -4), dariTickerBitget(t)); }); }); }],
      ['Bybit', function () { return ambil('https://api.bybit.com/v5/market/tickers?category=spot', 45000).then(function (r) { return isi(r.result && r.result.list).filter(function (t) { return /USDT$/.test(t.symbol) && +t.turnover24h >= 30000; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -4), { p: +t.lastPrice, ubah: +t.price24hPcnt, vol: +t.turnover24h, hi: +t.highPrice24h, lo: +t.lowPrice24h, fund: null }); }); }); }],
      ['OKX', function () { return ambil('https://www.okx.com/api/v5/market/tickers?instType=SPOT', 45000).then(function (r) { return isi(r.data).filter(function (t) { return /-USDT$/.test(t.instId) && +t.volCcy24h >= 30000; }).map(function (t) { return baris(t.instId, t.instId.slice(0, -5), { p: +t.last, ubah: t.last / t.open24h - 1, vol: +t.volCcy24h, hi: +t.high24h, lo: +t.low24h, fund: null }); }); }); }],
      ['Gate', function () { return ambil(GATE + 'spot/tickers', 45000).then(function (r) { return isi(r).filter(function (t) { return /^[A-Z0-9]+_USDT$/.test(t.currency_pair) && !/\d[LS]_USDT$/.test(t.currency_pair) && +t.quote_volume >= 30000; }).map(function (t) { return baris(t.currency_pair, t.currency_pair.slice(0, -5), { p: +t.last, ubah: t.change_percentage / 100, vol: +t.quote_volume, hi: +t.high_24h, lo: +t.low_24h, fund: null }); }); }); }],
      ['KuCoin', function () { return ambil(KS + 'allTickers', 45000).then(function (r) { return isi(r.data && r.data.ticker).filter(function (t) { return /^[A-Z0-9]+-USDT$/.test(t.symbol) && +t.volValue >= 30000 && +t.last > 0; }).map(function (t) { return baris(t.symbol, t.symbol.slice(0, -5), { p: +t.last, ubah: +t.changeRate, vol: +t.volValue, hi: +t.high, lo: +t.low, fund: null }); }); }); }]]
  };
  function dariTickerBitget(t) { return { p: +t.lastPr, ubah: +t.change24h, vol: +t.usdtVolume, hi: +t.high24h, lo: +t.low24h, fund: t.fundingRate == null || t.fundingRate === '' ? null : +t.fundingRate }; }
  function dariTickerSpot(t) { return { p: +t.lastPrice, ubah: +t.priceChangePercent, vol: +t.quoteVolume, hi: +t.highPrice, lo: +t.lowPrice, fund: null }; }
  // Semua pair satu bursa dalam satu permintaan. Penggabungan sepuluh bursa ada di pasar.js.
  function daftar(pasar, bursa) {
    var x = DAFTAR[pasar].filter(function (y) { return y[0] === bursa; })[0]; if (!x) return Promise.reject(galat('takada'));
    return x[1]().then(function (a) { if (a.length < 5) throw galat('rusak'); return { bursa: bursa, a: a, t: Date.now() }; });
  }
  function kutip(bursa, pasar, sim) { // satu pair, permintaan sekecil mungkin
    if (bursa === 'MEXC' && pasar === 'futures') return ambil(MEXC + '/api/v1/contract/ticker?symbol=' + sim).then(function (r) { if (!r.data) throw galat('takada'); return dariTickerMexc(r.data); });
    if (bursa === 'Binance') return ambil((pasar === 'futures' ? 'https://fapi.binance.com/fapi/v1/' : 'https://data-api.binance.vision/api/v3/') + 'ticker/24hr?symbol=' + sim).then(function (t) { if (!t.lastPrice) throw galat('takada'); var d = dariTickerBinance(t); if (pasar === 'futures') delete d.fund; return d; });
    if (bursa === 'MEXC') return ambil(MEXC + '/api/v3/ticker/24hr?symbol=' + sim).then(function (t) { if (!t.lastPrice) throw galat('takada'); return dariTickerSpot(t); });
    return ambil(BGET + (pasar === 'futures' ? '/api/v2/mix/market/ticker?productType=USDT-FUTURES&symbol=' : '/api/v2/spot/market/tickers?symbol=') + sim).then(function (r) { if (!r.data || !r.data[0]) throw galat('takada'); return dariTickerBitget(r.data[0]); });
  }
  // Semua kontrak MEXC: {m: alamat logo resmi per koin, k: ukuran kontrak per simbol, c: label kategori per koin}. Berkasnya besar, jadi hasilnya disimpan beberapa hari.
  function rinci(label) {
    return Promise.all([ambil(MEXC + '/api/v1/contract/detail', 45000).catch(function (e) { return { salah: e }; }), ambil('https://fapi.binance.com/fapi/v1/exchangeInfo', 25000).catch(function () { return {}; })]).then(function (r) {
      var o = { m: {}, k: {}, c: {} }, h = {}; if (!Array.isArray(r[0].data)) { if (!Array.isArray(r[1].symbols)) throw r[0].salah || galat('rusak'); r[0].data = []; }
      r[0].data.forEach(function (d) {
        if (/_USDT$/.test(d.symbol || '')) o.k[d.symbol] = d.contractSize; var m = /^https:\/\/public\.mocortech\.com\/coin\/([\w.\-]+)$/.exec(d.baseCoinIconUrl || ''), b = d.baseCoin; if (!b) return; if (m) o.m[b] = m[1];
        h[b] = (h[b] || []).concat(d.conceptPlate || []); if (d.isNew) h[b].push('contract-new'); if (d.takerFeeRate === 0 && /_USDT$/.test(d.symbol)) o.c[b] = 'nol';
      });
      (r[1].symbols || []).forEach(function (d) { if (d.quoteAsset !== 'USDT' || !Array.isArray(d.underlyingSubType)) return; var b = urai(d.baseAsset)[0]; if (/EQUITY|STOCK/.test(d.underlyingType)) { h[b] = (h[b] || []).concat('stock'); return; } if (/COMMODITY/.test(d.underlyingType)) { h[b] = (h[b] || []).concat('commodity'); return; } if (d.underlyingType && d.underlyingType !== 'COIN') return; h[b] = (h[b] || []).concat(d.underlyingSubType); });
      for (var b in h) { var l = label(b, h[b]); if (l) o.c[b] = l + (o.c[b] ? ' ' + o.c[b] : ''); } return o;
    });
  }

  /* Sambungan WebSocket yang menyambung lagi sendiri. */
  function buka(e, f) { // teks langsung, atau gzip dibuka dulu
    if (typeof e.data === 'string') return f(e.data); try { new Response(new Blob([e.data]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(f, function () { }); } catch (x) { }
  }
  function Kabel(o) { // o: {url, buka() -> [pesan], ping, tiap, pesan(m), hidup(bool)}
    var ws = null, mati = false, pinger, ulang, jeda = 1500, me = this;
    me.kirim = function (m) { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
    (function sambung() {
      if (mati) return; var w; try { w = ws = new WebSocket(o.url); if (o.gz) w.binaryType = 'arraybuffer'; } catch (e) { return; }
      w.onopen = function () { jeda = 1500; o.buka().forEach(me.kirim); clearInterval(pinger); if (o.ping) pinger = setInterval(function () { me.kirim(o.ping); }, o.tiap); if (o.hidup) o.hidup(true); };
      w.onmessage = function (e) { if (o.bita) o.bita((e.data.length || e.data.byteLength || 0) * (/deflate/.test(w.extensions) ? 0.5 : 1)); buka(e, function (t) { if (w !== ws) return; var m, j; try { m = JSON.parse(t); } catch (x) { m = t; } if (o.jawab && (j = o.jawab(m))) { me.kirim(j); return; } if (m && typeof m === 'object') o.pesan(m); }); };
      w.onclose = function () { if (w !== ws || mati) return; clearInterval(pinger); if (o.hidup) o.hidup(false); clearTimeout(ulang); ulang = setTimeout(sambung, jeda); jeda = Math.min(jeda * 2, 30000); };
      w.onerror = function () { };
    })();
    me.ulang = function () { if (ws) { try { ws.close(); } catch (e) { } } };
    me.stop = function () { mati = true; clearInterval(pinger); clearTimeout(ulang); if (ws) { try { ws.close(); } catch (e) { } } };
  }
  var PING = { MEXC: [{ method: 'ping' }, 15000], Bitget: ['ping', 25000], Binance: [null, 0] };

  /* Harga live beberapa pair sekaligus: hanya yang sedang terlihat di layar. */
  function Harga(o) { // o: {bursa, pasar, harga(sim, {p, ubah, vol, hi, lo, fund})}
    var kini = [], kabel = null, jam = null, BN = o.bursa === 'Binance', pakaiWs = BN || o.pasar === 'futures' && o.bursa === 'MEXC', banyak = !BN && o.bursa !== 'MEXC' && o.bursa !== 'Bitget', sedang = false;
    function sub(s, y) { return BN ? { method: (y ? '' : 'UN') + 'SUBSCRIBE', params: [s.toLowerCase() + '@ticker'], id: ++kueri } : { method: (y ? 'sub' : 'unsub') + '.ticker', param: { symbol: s }, gzip: false }; }
    function semuanya() { if (sedang || !kini.length) return; sedang = true; daftar(o.pasar, o.bursa).then(function (d) { d.a.forEach(function (r) { if (kini.indexOf(r.sim) >= 0) o.harga(r.sim, { p: r.p, ubah: r.ubah, vol: r.vol, hi: r.hi, lo: r.lo }); }); }, function () { }).then(function () { sedang = false; }); }
    function tarik() { if (banyak) return semuanya(); kini.slice(0, 12).forEach(function (s) { kutip(o.bursa, o.pasar, s).then(function (d) { if (kini.indexOf(s) >= 0) o.harga(s, d); }, function () { }); }); }
    this.set = function (a) {
      var lama = kini; kini = a.slice(0, o.maks || 24);
      if (pakaiWs) {
        if (!kabel && kini.length) kabel = new Kabel({ url: BN ? (o.pasar === 'futures' ? 'wss://fstream.binance.com/market/ws' : 'wss://data-stream.binance.vision/ws') : 'wss://contract.mexc.com/edge', ping: BN ? null : PING.MEXC[0], tiap: PING.MEXC[1], buka: function () { return kini.map(function (s) { return sub(s, true); }); }, pesan: function (m) { if (BN) { if (m.e === '24hrTicker' && kini.indexOf(m.s) >= 0) o.harga(m.s, { p: +m.c, ubah: m.P / 100, vol: +m.q, hi: +m.h, lo: +m.l }); return; } if (m.channel === 'push.ticker' && m.data && kini.indexOf(m.symbol) >= 0) o.harga(m.symbol, dariTickerMexc(m.data)); } });
        else if (kabel) { lama.forEach(function (s) { if (kini.indexOf(s) < 0) kabel.kirim(sub(s, false)); }); kini.forEach(function (s) { if (lama.indexOf(s) < 0) kabel.kirim(sub(s, true)); }); }
      } else if (!jam) jam = setInterval(tarik, 5000);
    };
    this.stop = function () { kini = []; if (kabel) kabel.stop(); kabel = null; clearInterval(jam); jam = null; };
  }

  /* Transaksi yang baru terjadi di satu pair. q selalu dalam USDT, s: 1 pembeli yang agresif, -1 penjual. */
  var TX = {
    MEXC: { futures: { rest: function (y) { return MEXC + '/api/v1/contract/deals/' + y + '?limit=100'; }, baca: function (r, i) { return (r.data || []).map(function (d) { return txMexc(d, i); }); }, ws: function (y, i) { return { url: 'wss://contract.mexc.com/edge', buka: { method: 'sub.deal', param: { symbol: y, compress: false }, gzip: false }, baca: function (m) { return m.channel === 'push.deal' && m.symbol === y ? [].concat(m.data).map(function (d) { return txMexc(d, i); }) : []; } }; } },
      spot: { rest: function (y) { return MEXC + '/api/v3/trades?symbol=' + y + '&limit=200'; }, baca: function (r) { return (Array.isArray(r) ? r : []).map(function (d) { return { t: +d.time, p: +d.price, q: +d.quoteQty || d.price * d.qty, s: d.isBuyerMaker ? -1 : 1, id: d.id || d.time + ':' + d.price + ':' + d.qty }; }); } } },
    Bitget: { futures: txBitget('USDT-FUTURES', '/api/v2/mix/market/fills?productType=USDT-FUTURES&limit=100&symbol='), spot: txBitget('SPOT', '/api/v2/spot/market/fills?limit=100&symbol=') },
    Binance: { futures: txBinance('https://fapi.binance.com/fapi/v1/', 'wss://fstream.binance.com/market/ws/'), spot: txBinance('https://data-api.binance.vision/api/v3/', 'wss://data-stream.binance.vision/ws/') }
  };
  function txBybit(kat) { function k(d) { return { t: +(d.T || d.time), p: +(d.p || d.price), q: (d.p || d.price) * (d.v || d.size), s: (d.S || d.side) === 'Buy' ? 1 : -1, id: d.i || d.execId }; } return { rest: function (y) { return 'https://api.bybit.com/v5/market/recent-trade?category=' + kat + '&limit=' + (kat === 'spot' ? 60 : 200) + '&symbol=' + y; }, baca: function (r) { return (r.result && r.result.list || []).map(k); }, ws: function (y) { var tp = 'publicTrade.' + y; return { url: 'wss://stream.bybit.com/v5/public/' + kat, buka: { op: 'subscribe', args: [tp] }, baca: function (m) { return m.topic === tp && Array.isArray(m.data) ? m.data.map(k) : []; } }; } }; }
  function txOkx() { function k(i) { return function (d) { return { t: +d.ts, p: +d.px, q: d.px * d.sz * (i.kontrak || 1), s: d.side === 'buy' ? 1 : -1, id: d.tradeId }; }; } return { rest: function (y) { return 'https://www.okx.com/api/v5/market/trades?limit=100&instId=' + y; }, baca: function (r, i) { return (r.data || []).map(k(i)); }, ws: function (y, i) { return { url: 'wss://ws.okx.com/ws/v5/business', buka: { op: 'subscribe', args: [{ channel: 'trades-all', instId: y }] }, baca: function (m) { return m.arg && /^trades/.test(m.arg.channel) && Array.isArray(m.data) ? m.data.map(k(i)) : []; } }; } }; }
  function txGateF(d, i) { return { t: d.create_time_ms > 1e12 ? +d.create_time_ms : d.create_time_ms * 1000, p: +d.price, q: Math.abs(d.size) * d.price * (i.kontrak || 1), s: d.size > 0 ? 1 : -1, id: d.id }; }
  function txGateS(d) { return { t: Math.floor(+d.create_time_ms), p: +d.price, q: d.price * d.amount, s: d.side === 'buy' ? 1 : -1, id: d.id }; }
  function txHtx(d) { return { t: d.ts, p: +d.price, q: +d.trade_turnover, s: d.direction === 'buy' ? 1 : -1, id: d.id }; }
  TX.Bybit = { futures: txBybit('linear'), spot: txBybit('spot') }; TX.OKX = { futures: txOkx(), spot: txOkx() };
  TX.Gate = {
    futures: { rest: function (y) { return GATE + 'futures/usdt/trades?limit=100&contract=' + y; }, baca: function (r, i) { return (Array.isArray(r) ? r : []).map(function (d) { return txGateF(d, i); }); }, ws: function (y, i) { return { url: 'wss://fx-ws.gateio.ws/v4/ws/usdt', buka: { time: detik(), channel: 'futures.trades', event: 'subscribe', payload: [y] }, baca: function (m) { return m.channel === 'futures.trades' && m.event === 'update' ? m.result.map(function (d) { return txGateF(d, i); }) : []; } }; } },
    spot: { rest: function (y) { return GATE + 'spot/trades?limit=100&currency_pair=' + y; }, baca: function (r) { return (Array.isArray(r) ? r : []).map(txGateS); }, ws: function (y) { return { url: 'wss://api.gateio.ws/ws/v4/', buka: { time: detik(), channel: 'spot.trades', event: 'subscribe', payload: [y] }, baca: function (m) { return m.channel === 'spot.trades' && m.event === 'update' && m.result ? [txGateS(m.result)] : []; } }; } }
  };
  TX.KuCoin = {
    futures: { rest: function (y) { return KU + 'trade/history?symbol=' + y; }, baca: function (r, i) { return (r.data || []).map(function (d) { return { t: Math.floor(d.ts / 1e6), p: +d.price, q: d.price * d.size * (i.kontrak || 1), s: d.side === 'buy' ? 1 : -1, id: d.tradeId || d.sequence }; }); } },
    spot: { rest: function (y) { return KS + 'histories?symbol=' + y; }, baca: function (r) { return (r.data || []).map(function (d) { return { t: Math.floor(d.time / 1e6), p: +d.price, q: d.price * d.size, s: d.side === 'buy' ? 1 : -1, id: d.sequence }; }); } }
  };
  TX.HTX = { futures: { rest: function (y) { return HX + 'ex/market/history/trade?size=100&contract_code=' + y; }, baca: function (r) { return [].concat.apply([], (r.data || []).map(function (g) { return g.data.map(txHtx); })); }, ws: function (y) { var c = 'market.' + y + '.trade.detail'; return { url: 'wss://api.hbdm.com/linear-swap-ws', gz: true, buka: { sub: c, id: 't' }, baca: function (m) { return m.ch === c && m.tick ? m.tick.data.map(txHtx) : []; } }; } } };
  TX.BingX = { futures: { rest: function (y) { return BX + 'v2/quote/trades?limit=100&symbol=' + y; }, baca: function (r) { return (r.data || []).map(function (d) { return { t: +d.time, p: +d.price, q: +d.quoteQty || d.price * d.qty, s: d.isBuyerMaker ? -1 : 1, id: d.fillId || d.time + ':' + d.price + ':' + d.qty }; }); }, ws: function (y) { var c = y + '@trade'; return { url: 'wss://open-api-swap.bingx.com/swap-market', gz: true, buka: { id: 't', reqType: 'sub', dataType: c }, baca: function (m) { return m.dataType === c && Array.isArray(m.data) ? m.data.map(function (d) { return { t: +d.T, p: +d.p, q: d.p * d.q, s: d.m ? -1 : 1, id: d.T + ':' + d.p + ':' + d.q }; }) : []; } }; } } };
  function txHl(d) { return { t: d.time, p: +d.px, q: d.px * d.sz, s: d.side === 'B' ? 1 : -1, id: d.tid }; }
  TX.Hyperliquid = { futures: { tarik: function (y) { return hl({ type: 'recentTrades', coin: y }); }, baca: function (r) { return (Array.isArray(r) ? r : []).map(txHl); }, ws: function (y) { return { url: HL, buka: { method: 'subscribe', subscription: { type: 'trades', coin: y } }, baca: function (m) { return m.channel === 'trades' && Array.isArray(m.data) ? m.data.filter(function (d) { return d.coin === y; }).map(txHl) : []; } }; } } };
  function txMexc(d, i) { return { t: +d.t, p: +d.p, q: d.p * d.v * (i.kontrak || 1), s: d.T === 1 ? 1 : -1, id: d.i || d.t + ':' + d.p + ':' + d.v }; }
  function txBitget(jenis, u) { function k(d) { return { t: +d.ts, p: +d.price, q: d.price * d.size, s: d.side === 'buy' || d.side === 'Buy' ? 1 : -1, id: d.tradeId }; } return { rest: function (y) { return BGET + u + y; }, baca: function (r) { return (r.data || []).map(k); }, ws: function (y) { return { url: 'wss://ws.bitget.com/v2/ws/public', buka: { op: 'subscribe', args: [{ instType: jenis, channel: 'trade', instId: y }] }, baca: function (m) { return m.arg && m.arg.channel === 'trade' && Array.isArray(m.data) ? m.data.map(k) : []; } }; } }; }
  function txBinance(u, w) { return { rest: function (y) { return u + 'aggTrades?limit=500&symbol=' + y; }, baca: function (r) { return (Array.isArray(r) ? r : []).map(txAgg); }, ws: function (y) { return { url: w + y.toLowerCase() + '@aggTrade', buka: null, tambah: { method: 'SUBSCRIBE', params: [y.toLowerCase() + '@aggTrade'], id: 1 }, baca: function (m) { return m.e === 'aggTrade' ? [txAgg(m)] : []; } }; } }; }
  function txAgg(d) { return { t: +d.T, p: +d.p, q: d.p * d.q, s: d.m ? -1 : 1, id: d.a }; }

  root.BPFeed = { URUT: URUT, satuInfo: satuInfo, Kabel: Kabel, bukanKripto: bukanKripto, DUR: DUR, SUMBER: SUMBER, ambil: ambil, candle: candle, cari: cari, kerumunan: kerumunan, Live: Live, daftar: daftar, rinci: rinci, semua: semua, urai: urai, hl: hl, hlSemua: hlSemua, HL: HL, TX: TX, detik: detik, Harga: Harga, galat: galat };
})(typeof self !== 'undefined' ? self : this);
