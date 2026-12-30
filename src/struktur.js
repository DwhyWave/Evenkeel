/* Evenkeel: struktur pasar (HH, HL, BOS, CHoCH), profil volume, korelasi ke BTC, dan ukuran ayunan. Murni hitungan dari candle. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js')); else root.BPStruktur = factory(root.BPEngine); })(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  /* Titik balik: harga tertinggi atau terendah di antara k candle kiri dan kanan. Baru sah setelah k candle berikutnya tutup. */
  function titik(s, k) {
    var o = [], i, j, h, l; for (i = k; i < s.t.length - k; i++) { h = l = true; for (j = i - k; j <= i + k && (h || l); j++) { if (j === i) continue; if (s.h[j] > s.h[i] || s.h[j] === s.h[i] && j < i) h = false; if (s.l[j] < s.l[i] || s.l[j] === s.l[i] && j < i) l = false; } if (h) o.push({ i: i, t: s.t[i], p: s.h[i], hi: true, sah: i + k }); if (l) o.push({ i: i, t: s.t[i], p: s.l[i], hi: false, sah: i + k }); } return o;
  }
  /* Menyusuri candle: tembusan searah tren = BOS, tembusan pertama melawan tren = CHoCH (tanda berbalik). Hanya harga penutupan yang dihitung. */
  function baca(s, k) {
    k = k || 3; var n = s.t.length, T = titik(s, k), q = 0, atas = null, bawah = null, tren = 0, ev = [], i, hh = null, ll = null, lb = [];
    for (i = 0; i < n; i++) {
      while (q < T.length && T[q].sah <= i) { var z = T[q++]; if (z.hi) { lb.push({ t: z.t, p: z.p, n: hh == null ? 'H' : z.p > hh ? 'HH' : 'LH' }); hh = z.p; atas = z; } else { lb.push({ t: z.t, p: z.p, n: ll == null ? 'L' : z.p < ll ? 'LL' : 'HL' }); ll = z.p; bawah = z; } }
      if (atas && s.c[i] > atas.p) { ev.push({ j: tren === -1 ? 'CHoCH' : 'BOS', s: 1, p: atas.p, t: s.t[i], i: i }); tren = 1; atas = null; }
      if (bawah && s.c[i] < bawah.p) { ev.push({ j: tren === 1 ? 'CHoCH' : 'BOS', s: -1, p: bawah.p, t: s.t[i], i: i }); tren = -1; bawah = null; }
    }
    // batas berbalik: titik balik terakhir di sisi lawan yang belum ditembus; kalau belum ada, titik ekstrem sejak tembusan terakhir
    var akhir = ev[ev.length - 1] || null, r = { tren: tren, ev: ev, akhir: akhir, label: lb, lanjut: null, batal: null };
    if (tren && akhir) { var a = Math.max(0, akhir.i - 2 * k), lo = Infinity, hi = 0; for (i = a; i < n; i++) { lo = Math.min(lo, s.l[i]); hi = Math.max(hi, s.h[i]); } r.batal = tren > 0 ? (bawah ? bawah.p : lo) : atas ? atas.p : hi; r.lanjut = tren > 0 ? (atas ? atas.p : hi) : bawah ? bawah.p : lo; }
    return r;
  }

  /* Profil volume: volume tiap candle dibagi rata sepanjang harga yang dilewatinya. POC harga teramai, VAL sampai VAH memuat 70% volume. */
  function profil(s, dari, kotak) {
    var i, j, n = s.t.length, lo = Infinity, hi = 0, tot = 0, B = kotak || 40, v; dari = Math.max(0, dari); for (i = dari; i < n; i++) { lo = Math.min(lo, s.l[i]); hi = Math.max(hi, s.h[i]); } if (!(hi > lo) || n - dari < 8) return null;
    var w = (hi - lo) / B, a = new Array(B); for (i = 0; i < B; i++) a[i] = 0; for (i = dari; i < n; i++) { var x = Math.min(B - 1, Math.floor((s.l[i] - lo) / w)), y = Math.min(B - 1, Math.floor((s.h[i] - lo) / w)), r = s.h[i] - s.l[i]; v = s.v[i] * s.c[i]; tot += v; if (x === y || !(r > 0)) { a[x] += v; continue; } for (j = x; j <= y; j++) a[j] += v * (Math.min(s.h[i], lo + (j + 1) * w) - Math.max(s.l[i], lo + j * w)) / r; }
    if (!(tot > 0)) return null; var p = 0; for (i = 1; i < B; i++) if (a[i] > a[p]) p = i; var L = p, H = p, isi = a[p]; while (isi < 0.7 * tot && (L > 0 || H < B - 1)) { var u = H < B - 1 ? a[H + 1] : -1, d = L > 0 ? a[L - 1] : -1; if (u >= d) { H++; isi += u; } else { L--; isi += d; } }
    return { lo: lo, hi: hi, w: w, a: a, poc: lo + (p + 0.5) * w, val: lo + L * w, vah: lo + (H + 1) * w, tot: tot, L: L, H: H, P: p };
  }

  /* Korelasi dan beta gerak per jam terhadap BTC, pada jam yang sama-sama ada. */
  function korelasi(a, b, jam) {
    var i, m = {}, x = [], y = [], n = b.t.length; for (i = 1; i < n; i++) m[b.t[i]] = b.c[i] / b.c[i - 1] - 1; for (i = Math.max(1, a.t.length - jam); i < a.t.length; i++) if (m[a.t[i]] != null) { x.push(m[a.t[i]]); y.push(a.c[i] / a.c[i - 1] - 1); } n = x.length; if (n < 48) return null;
    var mx = 0, my = 0, sx = 0, sy = 0, sxy = 0; for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n; for (i = 0; i < n; i++) { sx += (x[i] - mx) * (x[i] - mx); sy += (y[i] - my) * (y[i] - my); sxy += (x[i] - mx) * (y[i] - my); } if (!(sx > 0) || !(sy > 0)) return null; return { r: sxy / Math.sqrt(sx * sy), beta: sxy / sx, n: n };
  }
  /* Besar ayunan sekarang dibanding riwayatnya sendiri: 0.9 berarti lebih liar dari 90% waktu. */
  function ayunan(s) { var a = E.atr(s, 14), n = s.t.length - 1, k = 0, m = 0, i, x = a[n] / s.c[n]; if (a[n] == null) return null; for (i = 20; i < n; i++) if (a[i] != null) { m++; if (a[i] / s.c[i] < x) k++; } return m < 100 ? null : { x: x, p: k / m, hari: Math.round(m / 24) }; }

  /* Selisih beli dan jual agresif, dan apakah harganya sejalan. d: selisih tiap candle, c: harga tutup */
  function divergensi(c, d) {
    var n = c.length, i, k = [], s = 0; if (n < 30) return null; for (i = 0; i < n; i++) { s += d[i]; k.push(s); } var h = Math.floor(n / 2), hp = 0, lp = 0, hk = 0, lk = 0; for (i = 1; i < h; i++) { if (c[i] > c[hp]) hp = i; if (c[i] < c[lp]) lp = i; } var a = h, b = h; for (i = h; i < n; i++) { if (c[i] > c[a]) a = i; if (c[i] < c[b]) b = i; }
    hk = k[hp]; lk = k[lp]; var j = Math.max.apply(0, k) - Math.min.apply(0, k) || 1; if (n - a < n * 0.25 && c[a] > c[hp] && k[a] < hk - j * 0.12) return -1; if (n - b < n * 0.25 && c[b] < c[lp] && k[b] > lk + j * 0.12) return 1; return 0;
  }
  return { titik: titik, baca: baca, profil: profil, korelasi: korelasi, ayunan: ayunan, divergensi: divergensi };
});
