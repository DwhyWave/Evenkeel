/* Evenkeel: mesin analisa.
 * Fungsi murni: tanpa jaringan, tanpa DOM, tanpa jam sistem, jadi bisa diuji di Node.
 * Semua keputusan memakai candle yang SUDAH ditutup. Harga live hanya dipakai untuk status.
 * Deret harga berbentuk kolom: {t,o,h,l,c,v}, t = detik saat candle dibuka. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BPEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var H = 3600, H4 = 14400, D = 86400;

  // Angka-angka aturan dikumpulkan di sini supaya mudah diuji dan diubah.
  var P = {
    legM: 3,            // ayunan besar: berbalik setelah 3x ATR
    legK: 1.6,          // ayunan kecil: berbalik setelah 1.6x ATR
    clusterW: 0.35,     // level yang berdekatan (0.35 ATR) digabung jadi satu zona
    zoneHalf: 0.45,     // setengah lebar jendela pencarian zona koreksi
    jauh: 0.3,          // potongan nilai zona per 1 ATR jarak dari harga
    zoneMax: 4,         // zona koreksi paling jauh 4 ATR dari harga
    stopMin: 1.5, stopMax: 2.5,
    geser: 6,           // stop geser: 6 ATR dari harga terbaik sejak entry. Di uji 151 koin lebih baik daripada 3, 4, atau target tetap
    liar: 0.017,        // ayunan 1 jam (ATR / harga) mulai dari sini terlalu liar: rata-rata sinyalnya rugi
    lari: 0.15,         // sudah bergerak 15% searah sinyal dalam 7 hari: terlambat, rata-rata rugi
    adxLong: 30,        // long hanya punya bukti kalau tren 1 jam jelas
    t1Min: 0.8,         // target 1 minimal 0.8R
    chase: 0.5,         // lewat 0.5R dari entry dianggap terlambat
    biasOn: 0.2,        // di bawah ini arah dianggap belum jelas
    biasKuat: 0.5,      // mulai dari sini tren dianggap kuat
    timeout: 720
  };

  /* ---------- indikator (rumus dan nilai awal sama dengan TradingView) ---------- */
  function filled(n) { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = null; return a; }

  function emaFrom(a, n, start) {
    var out = filled(a.length), i, s = 0;
    if (a.length - start < n) return out;
    for (i = start; i < start + n; i++) s += a[i];
    var p = s / n, k = 2 / (n + 1);
    out[start + n - 1] = p;
    for (i = start + n; i < a.length; i++) { p = a[i] * k + p * (1 - k); out[i] = p; }
    return out;
  }
  function ema(a, n) { return emaFrom(a, n, 0); }

  function rma(a, n, start) {
    var out = filled(a.length), i, s = 0;
    if (a.length - start < n) return out;
    for (i = start; i < start + n; i++) s += a[i];
    var p = s / n;
    out[start + n - 1] = p;
    for (i = start + n; i < a.length; i++) { p = (a[i] + p * (n - 1)) / n; out[i] = p; }
    return out;
  }

  function rsi(c, n) {
    var u = [0], d = [0], i;
    for (i = 1; i < c.length; i++) { var x = c[i] - c[i - 1]; u.push(x > 0 ? x : 0); d.push(x < 0 ? -x : 0); }
    var au = rma(u, n, 1), ad = rma(d, n, 1), out = filled(c.length);
    for (i = 0; i < c.length; i++) if (au[i] != null) out[i] = ad[i] === 0 ? (au[i] === 0 ? 50 : 100) : 100 - 100 / (1 + au[i] / ad[i]);
    return out;
  }

  function trueRange(s) {
    var out = [], i;
    for (i = 0; i < s.c.length; i++) out.push(i === 0 ? s.h[0] - s.l[0] : Math.max(s.h[i] - s.l[i], Math.abs(s.h[i] - s.c[i - 1]), Math.abs(s.l[i] - s.c[i - 1])));
    return out;
  }
  function atr(s, n) { return rma(trueRange(s), n, 0); }

  function macd(c) {
    var a = ema(c, 12), b = ema(c, 26), line = filled(c.length), i;
    for (i = 0; i < c.length; i++) if (b[i] != null) line[i] = a[i] - b[i];
    var sig = emaFrom(line, 9, 25), hist = filled(c.length);
    for (i = 0; i < c.length; i++) if (sig[i] != null) hist[i] = line[i] - sig[i];
    return { line: line, signal: sig, hist: hist };
  }

  function adx(s, n) {
    var L = s.c.length, pd = [0], md = [0], i;
    for (i = 1; i < L; i++) {
      var up = s.h[i] - s.h[i - 1], dn = s.l[i - 1] - s.l[i];
      pd.push(up > dn && up > 0 ? up : 0); md.push(dn > up && dn > 0 ? dn : 0);
    }
    var tr = trueRange(s), t = rma(tr, n, 1), p = rma(pd, n, 1), m = rma(md, n, 1);
    var pdi = filled(L), mdi = filled(L), dx = filled(L);
    for (i = 0; i < L; i++) if (t[i] != null) {
      pdi[i] = t[i] ? 100 * p[i] / t[i] : 0; mdi[i] = t[i] ? 100 * m[i] / t[i] : 0;
      var q = pdi[i] + mdi[i]; dx[i] = q ? 100 * Math.abs(pdi[i] - mdi[i]) / q : 0;
    }
    return { adx: rma(dx, n, n), pdi: pdi, mdi: mdi };
  }

  function boll(c, n, k) {
    var up = filled(c.length), lo = filled(c.length), mid = filled(c.length), i, j;
    for (i = n - 1; i < c.length; i++) {
      var s = 0, q = 0;
      for (j = i - n + 1; j <= i; j++) s += c[j];
      var m = s / n;
      for (j = i - n + 1; j <= i; j++) q += (c[j] - m) * (c[j] - m);
      var sd = Math.sqrt(q / n);
      mid[i] = m; up[i] = m + k * sd; lo[i] = m - k * sd;
    }
    return { up: up, lo: lo, mid: mid };
  }

  function indikator(s) {
    var n = s.c.length, pv = [], vv = [], a = 0, b = 0, i, vr = filled(n), sv = 0;
    for (i = 0; i < n; i++) {
      a += (s.h[i] + s.l[i] + s.c[i]) / 3 * s.v[i]; b += s.v[i]; pv.push(a); vv.push(b);
      if (i >= 20) vr[i] = sv ? s.v[i] / (sv / 20) : null;   // dibanding rata-rata 20 candle sebelumnya
      sv += s.v[i]; if (i >= 20) sv -= s.v[i - 20];
    }
    return { ema20: ema(s.c, 20), ema50: ema(s.c, 50), ema200: ema(s.c, 200), rsi: rsi(s.c, 14), atr: atr(s, 14),
      macd: macd(s.c), adx: adx(s, 14), bb: boll(s.c, 20, 2), volr: vr, pv: pv, vv: vv };
  }

  function vwapFrom(ind, from, to) {
    var a = ind.pv[to] - (from > 0 ? ind.pv[from - 1] : 0), b = ind.vv[to] - (from > 0 ? ind.vv[from - 1] : 0);
    return b > 0 ? a / b : null;
  }

  /* ---------- struktur harga ---------- */
  // Titik balik: tertinggi/terendah di antara k candle kiri dan kanan. "ok" = candle saat titik ini baru sah.
  function pivots(s, k) {
    var out = [], n = s.c.length, i, j;
    for (i = k; i < n - k; i++) {
      var hi = true, lo = true;
      for (j = 1; j <= k && (hi || lo); j++) {
        if (s.h[i - j] >= s.h[i] || s.h[i + j] > s.h[i]) hi = false;
        if (s.l[i - j] <= s.l[i] || s.l[i + j] < s.l[i]) lo = false;
      }
      if (hi) out.push({ i: i, p: s.h[i], hi: true, ok: i + k, t: s.t[i] });
      if (lo) out.push({ i: i, p: s.l[i], hi: false, ok: i + k, t: s.t[i] });
    }
    return out;
  }

  // Ayunan besar. Untuk tiap candle i disimpan kaki yang sedang berjalan, dihitung hanya dari data sampai i.
  function ayunan(s, A, m) {
    var n = s.c.length, out = new Array(n), i, j;
    var dir = 0, start = 0, ext = 0, prev = 0, hi = 0, lo = 0;
    for (i = 0; i < n; i++) {
      var a = A[i];
      if (dir === 0) {
        if (s.h[i] > s.h[hi]) hi = i;
        if (s.l[i] < s.l[lo]) lo = i;
        if (a != null) {
          if (s.h[i] - s.l[lo] >= m * a && lo <= i) { dir = 1; start = lo; prev = lo; ext = i; }
          else if (s.h[hi] - s.l[i] >= m * a) { dir = -1; start = hi; prev = hi; ext = i; }
        }
      } else if (dir === 1) {
        if (s.h[i] >= s.h[ext]) ext = i;
        else if (a != null && s.h[ext] - s.l[i] >= m * a) {
          prev = start; start = ext; dir = -1; ext = i;
          for (j = start + 1; j <= i; j++) if (s.l[j] < s.l[ext]) ext = j;
        }
      } else {
        if (s.l[i] <= s.l[ext]) ext = i;
        else if (a != null && s.h[i] - s.l[ext] >= m * a) {
          prev = start; start = ext; dir = 1; ext = i;
          for (j = start + 1; j <= i; j++) if (s.h[j] > s.h[ext]) ext = j;
        }
      }
      out[i] = { dir: dir, start: start, ext: ext, prev: prev };
    }
    return out;
  }

  function gabung(s, dur) {
    var out = { t: [], o: [], h: [], l: [], c: [], v: [] }, k = -1, i;
    for (i = 0; i < s.t.length; i++) {
      var b = Math.floor(s.t[i] / dur) * dur;
      if (k < 0 || out.t[k] !== b) { out.t.push(b); out.o.push(s.o[i]); out.h.push(s.h[i]); out.l.push(s.l[i]); out.c.push(s.c[i]); out.v.push(s.v[i]); k++; }
      else { if (s.h[i] > out.h[k]) out.h[k] = s.h[i]; if (s.l[i] < out.l[k]) out.l[k] = s.l[i]; out.c[k] = s.c[i]; out.v[k] += s.v[i]; }
    }
    return out;
  }

  function potong(s, n) { return { t: s.t.slice(0, n), o: s.o.slice(0, n), h: s.h.slice(0, n), l: s.l.slice(0, n), c: s.c.slice(0, n), v: s.v.slice(0, n) }; }

  // Buang candle terakhir kalau belum ditutup.
  function tertutup(s, dur, now) {
    var n = s.t.length;
    while (n > 0 && s.t[n - 1] + dur > now) n--;
    return potong(s, n);
  }

  /* ---------- persiapan: semua deret dihitung sekali ---------- */
  function siapkan(h1, d1) {
    var h4 = gabung(h1, H4);
    var x = { h1: h1, h4: h4, d1: d1, i1: indikator(h1), i4: indikator(h4), iD: indikator(d1) };
    x.pv1 = pivots(h1, 3); x.pv4 = pivots(h4, 3); x.pvD = pivots(d1, 2);
    x.leg = ayunan(h1, x.i1.atr, P.legM); x.leg2 = ayunan(h1, x.i1.atr, P.legK);
    // indeks candle 4 jam dan harian terakhir yang sudah tutup pada akhir candle 1 jam ke-i
    x.j4 = []; x.jD = [];
    var a = -1, b = -1, i;
    for (i = 0; i < h1.t.length; i++) {
      var T = h1.t[i] + H;
      while (a + 1 < h4.t.length && h4.t[a + 1] + H4 <= T) a++;
      while (b + 1 < d1.t.length && d1.t[b + 1] + D <= T) b++;
      x.j4.push(a); x.jD.push(b);
    }
    return x;
  }

  function sahSampai(pv, i) { // jumlah pivot (urut indeks) yang sudah sah pada candle i
    var lo = 0, hi = pv.length;
    while (lo < hi) { var m = (lo + hi) >> 1; if (pv[m].ok <= i) lo = m + 1; else hi = m; }
    return lo;
  }

  /* ---------- arah ---------- */
  function skorTF(s, ind, pv, j) {
    if (j < 0 || ind.ema50[j] == null || ind.atr[j] == null || !ind.atr[j]) return null;
    var c = s.c[j], A = ind.atr[j], r = {};
    r.vsEma50 = c > ind.ema50[j] ? 1 : -1;
    r.emaUrut = ind.ema20[j] > ind.ema50[j] ? 1 : -1;
    var sl = j >= 10 && ind.ema50[j - 10] != null ? (ind.ema50[j] - ind.ema50[j - 10]) / A : 0;
    r.miring = sl > 0.15 ? 1 : sl < -0.15 ? -1 : 0;
    var n = sahSampai(pv, j), hs = [], ls = [], k;
    for (k = n - 1; k >= 0 && (hs.length < 2 || ls.length < 2); k--) { if (pv[k].hi) { if (hs.length < 2) hs.push(pv[k].p); } else if (ls.length < 2) ls.push(pv[k].p); }
    r.struktur = 0;
    if (hs.length && c > hs[0]) r.struktur = 1;
    else if (ls.length && c < ls[0]) r.struktur = -1;
    else if (hs.length > 1 && ls.length > 1) { if (hs[0] > hs[1] && ls[0] > ls[1]) r.struktur = 1; else if (hs[0] < hs[1] && ls[0] < ls[1]) r.struktur = -1; }
    r.momentum = ind.macd.hist[j] == null ? 0 : ind.macd.hist[j] > 0 ? 0.5 : -0.5;
    r.skor = (r.vsEma50 + r.emaUrut + r.miring + r.struktur + r.momentum) / 4.5;
    return r;
  }

  function arah(x, i) {
    var r = { h1: skorTF(x.h1, x.i1, x.pv1, i), h4: skorTF(x.h4, x.i4, x.pv4, x.j4[i]), d1: skorTF(x.d1, x.iD, x.pvD, x.jD[i]) };
    var w = { h1: 0.35, h4: 0.4, d1: 0.25 }, s = 0, q = 0, k;
    for (k in w) if (r[k]) { s += w[k] * r[k].skor; q += w[k]; }
    r.skor = q ? s / q : 0;
    r.sisi = r.skor >= P.biasOn ? 1 : r.skor <= -P.biasOn ? -1 : 0;
    return r;
  }

  /* ---------- level ---------- */
  function levelDi(x, i) {
    var A = x.i1.atr[i], p = x.h1.c[i], T = x.h1.t[i] + H, raw = [], k, n, age;
    function add(pr, w, src, hi, t) { if (Math.abs(pr - p) < 40 * A) raw.push({ p: pr, w: w, src: src, hi: hi, t: t }); }
    n = sahSampai(x.pvD, x.jD[i]);
    for (k = Math.max(0, n - 160); k < n; k++) { age = (T - x.pvD[k].t) / D; add(x.pvD[k].p, 2.6 * (0.5 + 0.5 * Math.exp(-age / 120)), 'd1', x.pvD[k].hi, x.pvD[k].t); }
    n = sahSampai(x.pv4, x.j4[i]);
    for (k = Math.max(0, n - 60); k < n; k++) { age = (T - x.pv4[k].t) / D; add(x.pv4[k].p, 1.8 * (0.5 + 0.5 * Math.exp(-age / 20)), 'h4', x.pv4[k].hi, x.pv4[k].t); }
    n = sahSampai(x.pv1, i);
    for (k = n - 1; k >= 0 && x.pv1[k].i > i - 240; k--) { age = (T - x.pv1[k].t) / D; add(x.pv1[k].p, 1.1 * (0.4 + 0.6 * Math.exp(-age / 4)), 'h1', x.pv1[k].hi, x.pv1[k].t); }
    var a = Math.max(0, i - 23), hh = a, ll = a;
    for (k = a; k <= i; k++) { if (x.h1.h[k] > x.h1.h[hh]) hh = k; if (x.h1.l[k] < x.h1.l[ll]) ll = k; }
    add(x.h1.h[hh], 1.6, '24', true, x.h1.t[hh]); add(x.h1.l[ll], 1.6, '24', false, x.h1.t[ll]);
    raw.sort(function (m, q) { return m.p - q.p; });
    var w = Math.max(P.clusterW * A, p * 0.0012), out = [], cur = null;
    for (k = 0; k < raw.length; k++) {
      if (cur && raw[k].p - cur.lo <= w) { cur.hi = raw[k].p; cur.kuat += raw[k].w; cur.anggota.push(raw[k]); }
      else { cur = { lo: raw[k].p, hi: raw[k].p, kuat: raw[k].w, anggota: [raw[k]] }; out.push(cur); }
    }
    return out;
  }

  /* ---------- rencana, ditulis untuk arah naik. Arah turun memakai cermin (harga dikali -1). ---------- */
  function konteks(x, i) {
    var A = x.i1.atr[i], p = x.h1.c[i], g = x.leg[i], s = x.h1, k;
    var q = { p: p, A: A, level: levelDi(x, i), dasar: [], puncak: [], ma: [] };
    function ma(v, w, nama) { if (v != null) q.ma.push({ p: v, w: w, nama: nama }); }
    ma(x.i1.ema20[i], 0.9, 'ema20h1'); ma(x.i1.ema50[i], 1.0, 'ema50h1');
    if (x.j4[i] >= 0) { ma(x.i4.ema20[x.j4[i]], 1.1, 'ema20h4'); ma(x.i4.ema50[x.j4[i]], 1.0, 'ema50h4'); }
    // kaki naik terakhir dan kaki turun terakhir, ukuran besar dan kecil
    function kaki(g) {
      var n = null, t = null;
      if (g.dir === 1) { n = { a: g.start, b: g.ext }; t = g.prev !== g.start ? { a: g.prev, b: g.start } : null; }
      else if (g.dir === -1) { t = { a: g.start, b: g.ext }; n = g.prev !== g.start ? { a: g.prev, b: g.start } : null; }
      if (n) n = { lo: s.l[n.a], hi: s.h[n.b], a: n.a, b: n.b, t: s.t[n.a], vwap: vwapFrom(x.i1, n.a, i) };
      if (t) t = { lo: s.l[t.b], hi: s.h[t.a], a: t.a, b: t.b, t: s.t[t.a], vwap: vwapFrom(x.i1, t.a, i) };
      return { naik: n, turun: t };
    }
    var K = kaki(g), k2 = kaki(x.leg2[i]);
    q.naik = K.naik; q.turun = K.turun;
    q.naik2 = k2.naik && (!K.naik || k2.naik.a !== K.naik.a) ? k2.naik : null;
    q.turun2 = k2.turun && (!K.turun || k2.turun.a !== K.turun.a) ? k2.turun : null;
    var n = sahSampai(x.pv1, i);
    for (k = n - 1; k >= 0 && x.pv1[k].i > i - 200; k--) (x.pv1[k].hi ? q.puncak : q.dasar).push({ p: x.pv1[k].p, t: x.pv1[k].t });
    var a = Math.max(0, i - 11), hh = s.h[a], ll = s.l[a];
    for (k = a; k <= i; k++) { if (s.h[k] > hh) hh = s.h[k]; if (s.l[k] < ll) ll = s.l[k]; }
    q.hh = hh; q.ll = ll;
    return q;
  }

  function cermin(q) {
    function neg(v) { return { p: -v.p, t: v.t }; }
    function kaki(g) { return g ? { lo: -g.hi, hi: -g.lo, a: g.a, b: g.b, t: g.t, vwap: g.vwap == null ? null : -g.vwap } : null; }
    return {
      p: -q.p, A: q.A, hh: -q.ll, ll: -q.hh,
      level: q.level.map(function (z) { return { lo: -z.hi, hi: -z.lo, kuat: z.kuat, anggota: z.anggota }; }).reverse(),
      dasar: q.puncak.map(neg), puncak: q.dasar.map(neg),
      ma: q.ma.map(function (m) { return { p: -m.p, w: m.w, nama: m.nama }; }),
      naik: kaki(q.turun), turun: kaki(q.naik), naik2: kaki(q.turun2), turun2: kaki(q.naik2)
    };
  }

  // Target untuk posisi naik: level di atas entry, dipasang sedikit di depan level.
  function target(q, entry, stop) {
    var R = entry - stop, out = [], last = entry + P.t1Min * R - 1e-12, k, z, px;
    for (k = 0; k < q.level.length && out.length < 3; k++) {
      z = q.level[k]; if (z.kuat < 1.0) continue;
      px = z.lo - 0.05 * q.A;
      if (px >= last) { out.push({ p: px, r: (px - entry) / R, dari: z }); last = px + 0.6 * R; }
    }
    var ext = q.naik ? [1.272, 1.618, 2.0].map(function (f) { return { p: q.naik.lo + (q.naik.hi - q.naik.lo) * f, f: f }; }) : [];
    for (k = 0; k < ext.length && out.length < 3; k++) if (ext[k].p >= last && ext[k].p > (q.naik ? q.naik.hi : 0)) { out.push({ p: ext[k].p, r: (ext[k].p - entry) / R, ext: ext[k].f }); last = ext[k].p + 0.6 * R; }
    var kali = [1.5, 2.5, 3.5];
    for (k = 0; k < 3 && out.length < 2; k++) { px = entry + kali[k] * R; if (px >= last) { out.push({ p: px, r: kali[k], proyeksi: true }); last = px + 0.6 * R; } }
    return out;
  }

  function jepit(entry, stop, A, lo, hi) { var d = (entry - stop) / A; return d < lo ? entry - lo * A : d > hi ? entry - hi * A : stop; }

  function koreksi(q) {
    var A = q.A, it = q.ma.slice(), k, m;
    [[q.naik, 2.5, 1, ''], [q.naik2, 1.5, 0.85, 'k']].forEach(function (u) {
      var g = u[0]; if (!g || g.hi - g.lo < u[1] * A) return;
      var r = g.hi - g.lo;
      it.push({ p: g.hi - 0.382 * r, w: 1.0 * u[2], nama: 'fib382' + u[3], g: g }, { p: g.hi - 0.5 * r, w: 1.1 * u[2], nama: 'fib50' + u[3], g: g }, { p: g.hi - 0.618 * r, w: 1.2 * u[2], nama: 'fib618' + u[3], g: g });
      if (g.vwap != null) it.push({ p: g.vwap, w: 1.2 * u[2], nama: 'vwap' + u[3], g: g });
    });
    q.level.forEach(function (z) { if (z.kuat >= 0.8) it.push({ p: (z.lo + z.hi) / 2, w: Math.min(2.2, z.kuat * 0.55), nama: 'level', z: z }); });
    var dasarKaki = q.naik ? q.naik.lo : -Infinity;
    it = it.filter(function (v) { return v.p <= q.p + 0.15 * A && v.p >= q.p - P.zoneMax * A && v.p > dasarKaki + 0.1 * A; });
    var best = null;
    for (k = 0; k < it.length; k++) {
      var x0 = it[k].p, sum = 0, mem = [];
      for (m = 0; m < it.length; m++) if (Math.abs(it[m].p - x0) <= P.zoneHalf * A) { sum += it[m].w; mem.push(it[m]); }
      var sc = sum - P.jauh * (q.p - x0) / A;
      if (!best || sc > best.sc) best = { sc: sc, mem: mem, w: sum };
    }
    if (!best) return null;
    var lo = Infinity, hi = -Infinity;
    best.mem.forEach(function (v) { lo = Math.min(lo, v.p); hi = Math.max(hi, v.p); });
    if (hi - lo < 0.2 * A) { var c = (hi + lo) / 2; lo = c - 0.1 * A; hi = c + 0.1 * A; }
    var stop = lo - 0.7 * A, acu = null;
    for (k = 0; k < q.dasar.length; k++) { var d = q.dasar[k]; if (d.p < lo && d.p > lo - 1.4 * A && (!acu || d.p > acu.p)) acu = d; }
    if (acu) stop = acu.p - 0.15 * A;
    var s2 = jepit(hi, stop, A, P.stopMin, P.stopMax);
    return { jenis: 'koreksi', sisi: 1, zona: { lo: lo, hi: hi }, batas: hi, entry: hi, stop: s2, acuan: s2 === stop ? acu : null, dukung: best.mem, bobot: best.w, target: target(q, hi, s2) };
  }

  function tembus(q) {
    var A = q.A, z = null, k;
    for (k = 0; k < q.level.length; k++) if (q.level[k].hi > q.p + 0.05 * A && q.level[k].kuat >= 1.5) { z = q.level[k]; break; }
    if (!z) { var h = Math.max(q.hh, q.naik ? q.naik.hi : q.hh); z = { lo: h, hi: h, kuat: 1.5, anggota: [] }; }
    if (z.hi <= q.p) return null;
    var e = z.hi + 0.12 * A, st = jepit(e, Math.min(z.lo, z.hi) - 0.8 * A, A, P.stopMin, P.stopMax);
    return { jenis: 'tembus', sisi: 1, level: z, batas: z.hi, entry: e, stop: st, target: target(q, e, st) };
  }

  // Berbalik: arah naik gagal. Dihitung dalam cermin supaya rumusnya satu.
  function berbalik(q) {
    var A = q.A, cand = [], k, top = Math.max(q.hh, q.naik ? q.naik.hi : q.hh);
    if (top - q.p < 2.5 * A) cand.push({ p: top - 1.6 * A, dari: 'atr' });
    for (k = 0; k < q.dasar.length; k++) cand.push({ p: q.dasar[k].p, dari: 'dasar', t: q.dasar[k].t });
    q.level.forEach(function (z) { if (z.kuat >= 1.5) cand.push({ p: z.lo, dari: 'level', z: z }); });
    var s = null;
    cand.forEach(function (c) { if (c.p <= q.p - 0.5 * A && c.p >= q.p - 6 * A && (!s || c.p > s.p)) s = c; });
    if (!s) return null;
    var m = cermin(q), e = -s.p + 0.12 * A, atas = q.puncak.filter(function (v) { return v.p > s.p + 0.6 * A; }).map(function (v) { return v.p; });
    var ref = atas.length ? Math.min.apply(null, atas) : top; if (top - s.p < P.stopMax * A) ref = top;
    var st = jepit(e, -ref - 0.15 * A, A, P.stopMin, P.stopMax);
    return balik({ jenis: 'berbalik', sisi: 1, batas: -s.p, patokan: s, entry: e, stop: st, target: target(m, e, st) });
  }

  function balik(r) { // kembalikan rencana dari ruang cermin
    if (!r) return null;
    var o = {}; for (var k in r) o[k] = r[k];
    o.sisi = -r.sisi; o.entry = -r.entry; o.stop = -r.stop; o.batas = -r.batas;
    if (r.zona) o.zona = { lo: -r.zona.hi, hi: -r.zona.lo };
    if (r.level) o.level = { lo: -r.level.hi, hi: -r.level.lo, kuat: r.level.kuat, anggota: r.level.anggota };
    if (r.acuan) o.acuan = { p: -r.acuan.p, t: r.acuan.t };
    if (r.patokan) { o.patokan = {}; for (k in r.patokan) o.patokan[k] = r.patokan[k]; o.patokan.p = -r.patokan.p; }
    if (r.dukung) o.dukung = r.dukung.map(function (d) { var e = {}; for (var y in d) e[y] = d[y]; e.p = -d.p; return e; });
    o.target = r.target.map(function (t) { var e = {}; for (var y in t) e[y] = t[y]; e.p = -t.p; if (t.dari) e.dari = { lo: -t.dari.hi, hi: -t.dari.lo, kuat: t.dari.kuat, anggota: t.dari.anggota }; return e; });
    return o;
  }

  function rencanaDi(x, i) {
    if (i < 60 || x.i1.atr[i] == null || x.i1.ema50[i] == null || !x.leg[i]) return null;
    var b = arah(x, i), q = konteks(x, i), m, out = [];
    if (b.sisi > 0) out = [koreksi(q), tembus(q), berbalik(q)];
    else if (b.sisi < 0) { m = cermin(q); out = [balik(koreksi(m)), balik(tembus(m)), balik(berbalik(m))]; }
    else { m = cermin(q); out = [koreksi(q), balik(koreksi(m)), b.skor >= 0 ? tembus(q) : balik(tembus(m))]; }
    return { i: i, arah: b, q: q, skenario: out.filter(Boolean) };
  }

  /* ---------- saringan mutu ---------- */
  // j = candle 1 jam yang sudah tutup. Ambangnya dicari di 83 koin, lalu dibuktikan sekali di 71 koin lain (test/riset.js).
  function saring(x, j, sisi, skor) {
    var c = x.h1.c, r = { atr: x.i1.atr[j] / c[j], m7: j >= 168 ? c[j] / c[j - 168] - 1 : null, adx: x.i1.adx.adx[j], sisi: sisi };
    r.baru = j < 720; r.liar = r.atr >= P.liar; r.lari = r.m7 != null && sisi * r.m7 >= P.lari; r.searah = sisi * skor >= P.biasOn;
    r.lolos = r.searah && !r.baru && !r.liar && !r.lari;
    r.mutu = !r.lolos ? 'jangan' : sisi < 0 ? 'kuat' : r.adx >= P.adxLong ? 'cukup' : 'lemah';
    return r;
  }

  /* ---------- pemicu dan rekam jejak ---------- */
  // Pemicu dinilai pada candle 1 jam k yang sudah tutup, memakai rencana dari candle sebelumnya.
  function terpicu(r, s, k) {
    var c = s.c[k], c0 = s.c[k - 1], R = Math.abs(r.entry - r.stop), d = r.sisi, ok;
    var ekor = d > 0 ? s.l[k] : -s.h[k];
    if (r.jenis === 'koreksi') ok = Math.min(ekor, d * c0) <= d * r.batas && d * c > d * r.batas && ekor > d * r.stop;
    else ok = d * c > d * r.batas && d * c0 <= d * r.batas;
    if (!ok) return null;
    if (d * (c - r.entry) > P.chase * R) return { lari: true };
    return { entry: c };
  }

  function rekam(x, dari, fee) {
    var s = x.h1, n = s.c.length, trades = [], sibuk = {}, i, k;
    for (i = Math.max(dari, 210); i < n - 1; i++) {
      var pl = rencanaDi(x, i); if (!pl) continue;
      for (k = 0; k < pl.skenario.length; k++) {
        var r = pl.skenario[k], key = r.jenis + r.sisi;
        if (sibuk[key] > i + 1 || r.target.length < 1) continue;
        var tr = terpicu(r, s, i + 1); if (!tr || tr.lari) continue;
        var h = jalankan(s, i + 1, tr.entry, r.stop, r.target, r.sisi, pl.q.A, fee);
        h.jenis = r.jenis; h.sisi = r.sisi; h.kuat = r.sisi * pl.arah.skor; h.t = s.t[i + 1]; h.mutu = saring(x, i + 1, r.sisi, pl.arah.skor).mutu;
        trades.push(h); sibuk[key] = h.akhir;
      }
    }
    return trades;
  }

  // Cara keluar yang diuji: stop awal, lalu stop digeser 6 ATR di belakang harga terbaik sejak entry.
  // Stop selalu diperiksa lebih dulu daripada harga terbaik di candle yang sama (anggapan terburuk).
  function jalankan(s, i0, entry, stop, tg, d, A, fee) {
    var R = Math.abs(entry - stop), biaya = fee * 2 * entry / R, k, n = s.c.length, st = stop, top = entry, kena = false, t1 = tg[0].p;
    for (k = i0 + 1; k < n; k++) {
      var lo = d > 0 ? s.l[k] : -s.h[k], hi = d > 0 ? s.h[k] : -s.l[k];
      if (lo <= d * st) return { hasil: d * (st - entry) > 0 ? 'untung' : 'rugi', r: d * (st - entry) / R - biaya, t1: kena, akhir: k };
      if (hi >= d * t1) kena = true;
      if (hi > d * top) { top = d * hi; var ns = top - d * P.geser * A; if (d * ns > d * st) st = ns; }
      if (k - i0 >= P.timeout) return { hasil: d * (s.c[k] - entry) > 0 ? 'untung' : 'rugi', r: d * (s.c[k] - entry) / R - biaya, t1: kena, akhir: k };
    }
    return { hasil: 'jalan', r: d * (s.c[n - 1] - entry) / R - biaya, t1: kena, akhir: n };
  }

  function ringkasRekam(trades, jenis, sisi, lolos) { // lolos: hanya yang lolos saringan
    var a = trades.filter(function (t) { return t.jenis === jenis && t.sisi === sisi && t.hasil !== 'jalan' && (!lolos || t.mutu !== 'jangan'); });
    var w = 0, t1 = 0, r = 0;
    a.forEach(function (t) { r += t.r; if (t.r > 0) w++; if (t.t1) t1++; });
    return { n: a.length, untung: w, t1: t1, rata: a.length ? r / a.length : 0 };
  }

  /* ---------- apa yang terjadi setelah lonjakan harian serupa ---------- */
  function lonjakan(d1, live) {
    var c = d1.c, n = c.length, k; if (n < 60) return null;
    var g1 = c[n - 1] / c[n - 2] - 1, g0 = live ? live / c[n - 1] - 1 : 0, g = Math.abs(g0) > Math.abs(g1) ? g0 : g1;
    var a = []; for (k = 1; k < n; k++) a.push(Math.abs(c[k] / c[k - 1] - 1)); a.sort(function (x, y) { return x - y; });
    var med = a[a.length >> 1], besar = Math.abs(g);
    if (besar < Math.max(0.08, 3 * med)) return null;
    var pilihan = [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.08], out = null;
    for (var z = 0; z < pilihan.length; z++) {
      var th = pilihan[z]; if (th > besar) continue;
      var ev = [];
      for (k = 1; k < n - 3; k++) { var r = c[k] / c[k - 1] - 1; if (g > 0 ? r >= th : r <= -th) ev.push({ t: d1.t[k], naik: r, d1: c[k + 1] / c[k] - 1, d3: c[k + 3] / c[k] - 1 }); }
      if (ev.length >= 5) { out = { batas: th, arah: g > 0 ? 1 : -1, ev: ev }; break; }
    }
    if (!out) return null;
    function median(v) { v = v.slice().sort(function (x, y) { return x - y; }); var m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; }
    var d3 = out.ev.map(function (e) { return e.d3; });
    out.n = d3.length; out.lawan = d3.filter(function (v) { return out.arah > 0 ? v < 0 : v > 0; }).length; out.median3 = median(d3); out.gerak = g;
    return out;
  }

  /* ---------- ukuran posisi ---------- */
  function likuidasi(entry, lev, mmr, sisi) { return sisi > 0 ? entry * (1 - 1 / lev + mmr) : entry * (1 + 1 / lev - mmr); }
  function levAman(entry, stop, mmr) { var d = Math.abs(entry - stop) / entry; return Math.max(1, Math.floor(1 / (d * 1.25 + mmr))); }
  function ukuran(o) {
    var rugi = o.modal * o.risiko / 100, unit = Math.abs(o.entry - o.stop) + o.fee * (o.entry + o.stop);
    var qty = rugi / unit, nilai = qty * o.entry, lev = o.lev || 1, r = { qty: qty, nilai: nilai, margin: nilai / lev, rugi: rugi, biaya: qty * o.fee * (o.entry + o.stop) };
    r.untung = (o.target || []).map(function (t) { return qty * Math.abs(t - o.entry) - qty * o.fee * (o.entry + t); });
    r.cukup = r.margin <= o.modal; r.levMin = Math.max(1, Math.ceil(nilai / o.modal - 1e-9));
    if (lev > 1) { r.liq = likuidasi(o.entry, lev, o.mmr, o.sisi); r.liqDulu = o.sisi > 0 ? r.liq >= o.stop : r.liq <= o.stop; }
    r.levAman = levAman(o.entry, o.stop, o.mmr);
    return r;
  }

  /* ---------- pintu masuk utama ---------- */
  function analisa(d) {
    var h1 = tertutup(d.h1, H, d.now), d1 = tertutup(d.d1, D, d.now);
    if (h1.t.length < 72) return { kurang: true, ada: h1.t.length };
    var x = siapkan(h1, d1), n = h1.c.length - 1, r = rencanaDi(x, n);
    if (!r) return { kurang: true, ada: h1.t.length };
    r.x = x; r.A = x.i1.atr[n]; r.harga = d.harga || h1.c[n]; r.t = h1.t[n] + H;
    r.skenario.forEach(function (sk) { sk.saring = saring(x, n, sk.sisi, r.arah.skor); });
    // setup yang baru terpicu di 3 candle terakhir dan masih layak
    r.aktif = [];
    for (var b = 0; b < 3; b++) {
      var k = n - b, pl = k > 60 ? rencanaDi(x, k - 1) : null; if (!pl) continue;
      pl.skenario.forEach(function (sk) {
        if (r.aktif.some(function (a) { return a.jenis === sk.jenis && a.sisi === sk.sisi; }) || !sk.target.length) return;
        var tr = terpicu(sk, h1, k); if (!tr || tr.lari) return;
        var hidup = true, j;
        for (j = k + 1; j <= n; j++) if (sk.sisi > 0 ? (h1.l[j] <= sk.stop || h1.h[j] >= sk.target[0].p) : (h1.h[j] >= sk.stop || h1.l[j] <= sk.target[0].p)) hidup = false;
        if (hidup) { var o = {}; for (var y in sk) o[y] = sk[y]; o.masuk = tr.entry; o.sejak = h1.t[k] + H; o.arahSaatItu = pl.arah.sisi; o.saring = saring(x, k, sk.sisi, pl.arah.skor); o.atr = pl.q.A; r.aktif.push(o); }
      });
    }
    r.lonjakan = lonjakan(d1, r.harga);
    if (d.m15) { var m = tertutup(d.m15, 900, d.now); r.m15 = { s: m, ind: indikator(m), j: m.c.length - 1 }; }
    return r;
  }

  return { P: P, ema: ema, rsi: rsi, atr: atr, macd: macd, adx: adx, boll: boll, indikator: indikator, vwapFrom: vwapFrom, pivots: pivots, ayunan: ayunan, gabung: gabung,
    potong: potong, tertutup: tertutup, siapkan: siapkan, arah: arah, levelDi: levelDi, konteks: konteks, cermin: cermin, rencanaDi: rencanaDi, saring: saring, terpicu: terpicu, rekam: rekam,
    ringkasRekam: ringkasRekam, lonjakan: lonjakan, ukuran: ukuran, likuidasi: likuidasi, levAman: levAman, analisa: analisa };
});
