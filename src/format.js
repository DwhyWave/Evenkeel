/* Evenkeel: format angka, waktu, dan pembaca input. Angka ditulis seperti di bursa: 0.0005379 dan 70,000. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./bahasa.js')); else root.BPFmt = factory(root.T); })(typeof self !== 'undefined' ? self : this, function (T) {
  'use strict';
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function ribuan(s) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return p.join('.'); }
  function desimalDari(x) { // tebakan kalau bursa tidak memberi jumlah desimal
    x = Math.abs(x); if (!x) return 2;
    return x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : Math.min(10, 4 - Math.floor(Math.log10(x)) - 1);
  }
  function harga(x, dec) { if (x == null || !isFinite(x)) return '-'; return ribuan(x.toFixed(dec == null ? desimalDari(x) : dec)); }
  function persen(x, d) { if (x == null || !isFinite(x)) return '-'; var a = Math.abs(x * 100); d = d == null ? (a >= 100 ? 0 : 1) : d; return ribuan(a.toFixed(d)) + '%'; }
  function persenTanda(x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + persen(x, d); }
  function r(x) { return Math.abs(x).toFixed(1) + 'R'; }
  function rTanda(x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2) + 'R'; }
  function uang(x) { var a = Math.abs(x); return ribuan(a.toFixed(a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4)); }
  function uangTanda(x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + uang(x); }
  function ringkas(x) { var a = Math.abs(x); if (T.kode !== 'id') return a >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : x.toFixed(0); return a >= 1e9 ? (x / 1e9).toFixed(2) + ' miliar' : a >= 1e6 ? (x / 1e6).toFixed(1) + ' juta' : a >= 1e3 ? (x / 1e3).toFixed(1) + ' ribu' : x.toFixed(0); }
  function data(b) { return b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }
  function jumlah(x) { var a = Math.abs(x); if (a >= 1000) return ribuan(Math.floor(a).toFixed(0)); if (a >= 1) return ribuan((Math.floor(a * 100) / 100).toString()); return (+a.toPrecision(3)).toString(); }
  function zona(z, dec) { var a = harga(z.lo, dec), b = harga(z.hi, dec); return a === b ? a : a + '–' + b; }

  function jam(t) { var d = new Date(t * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  var alat = {}; function lokal(t, o) { var k = T.kode + JSON.stringify(o); try { return (alat[k] = alat[k] || new Intl.DateTimeFormat(T.lokal(), o)).format(new Date(t * 1000)); } catch (e) { return ''; } }
  function tgl(t) { var d = new Date(t * 1000); return T.kode !== 'id' && lokal(t, { day: 'numeric', month: 'short' }) || d.getDate() + ' ' + BLN[d.getMonth()]; }
  function bulan(t) { return T.kode !== 'id' && lokal(t, { month: 'short', timeZone: 'UTC' }) || BLN[new Date(t * 1000).getUTCMonth()]; }
  function tglHari(t) { var d = new Date(t * 1000); return T.kode !== 'id' && lokal(t, { day: 'numeric', month: 'short', timeZone: 'UTC' }) || d.getUTCDate() + ' ' + BLN[d.getUTCMonth()]; } // candle harian bursa memakai hari UTC
  function zonaWaktu() { var o = -new Date().getTimezoneOffset() / 60; return o === 7 ? 'WIB' : o === 8 ? 'WITA' : o === 9 ? 'WIT' : 'UTC' + (o >= 0 ? '+' : '') + o; }

  // "70,000" -> 70000, "0,0005379" -> 0.0005379, "1.284,5" -> 1284.5
  function angka(s) {
    s = String(s == null ? '' : s).replace(/[^\d.,]/g, ''); if (!s) return null;
    var k = s.lastIndexOf(','), t = s.lastIndexOf('.');
    if (k >= 0 && t >= 0) s = k > t ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (k >= 0) s = /^[1-9]\d{0,2}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(/,(?=.*,)/g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    var v = parseFloat(s); return isFinite(v) ? v : null;
  }

  // Menerima MAGMAUSDT.P, MEXC:MAGMAUSDT.P, magma_usdt, MAGMA/USDT, atau MAGMA saja.
  function pair(teks) {
    var s = String(teks || '').toUpperCase().replace(/\s+/g, ''), o = {};
    if (!s) return { galat: 'kosong' };
    var i = s.indexOf(':'); if (i >= 0) { o.bursa = s.slice(0, i); s = s.slice(i + 1); }
    if (/(\.P|[-_]?PERP|[-_]SWAP)$/.test(s)) { o.pasar = 'futures'; s = s.replace(/(\.P|[-_]?PERP|[-_]SWAP)$/, ''); }
    s = s.replace(/[\/_\-]/g, '');
    if (!/^[A-Z0-9\u4e00-\u9fff]{1,30}$/.test(s)) return { galat: 'bentuk' };
    var m = /^(.+?)(USDT|USDC|FDUSD|USD1|USD|BTC|ETH)$/.exec(s);
    o.base = m ? m[1] : s; o.quote = m ? m[2] : 'USDT';
    if (o.quote === 'USD') o.quote = 'USDT';
    o.nama = o.base + o.quote; return o;
  }
  return { harga: harga, desimalDari: desimalDari, persen: persen, persenTanda: persenTanda, r: r, rTanda: rTanda, uang: uang, uangTanda: uangTanda, ringkas: ringkas, data: data, jumlah: jumlah, zona: zona, jam: jam, tgl: tgl, tglHari: tglHari, bulan: bulan, zonaWaktu: zonaWaktu, angka: angka, pair: pair };
});
