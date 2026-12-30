/* Evenkeel: menilai posisi yang sudah dibuka user. Murni hitungan, tanpa DOM. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./bahasa.js')); else root.BPPosisi = factory(root.BPEngine, root.T); })(typeof self !== 'undefined' ? self : this, function (E, T) {
  'use strict';
  // Isolated USDT-margin. long: LQ = (nilai − margin) / (size x (1 − mmr)). short dicerminkan.
  function lqDari(sisi, size, margin, avg, mmr) {
    var v = size * avg, x = sisi > 0 ? (v - margin) / (size * (1 - mmr)) : (v + margin) / (size * (1 + mmr));
    return x > 0 ? x : 0;
  }
  function marginUntuk(sisi, size, avg, lq, mmr) { return sisi > 0 ? size * avg - lq * size * (1 - mmr) : lq * size * (1 + mmr) - size * avg; }
  function sizeUntuk(sisi, margin, avg, lq, mmr) { var u = sisi > 0 ? avg - lq * (1 - mmr) : lq * (1 + mmr) - avg; return u > 0 ? margin / u : Infinity; }

  // pos: {sisi, size, margin, avg, tp, sl, lq}; a: hasil analisa; o: {harga, mmr, fee, spot}
  function nilai(pos, a, o) {
    var d = pos.sisi, A = a.A, p = o.harga, r = { sisi: d }, q = d > 0 ? a.q : E.cermin(a.q), k;
    r.nilai = pos.size * pos.avg; r.lev = !o.spot && pos.margin ? r.nilai / pos.margin : null;
    r.pnl = d * (p - pos.avg) * pos.size; r.roi = r.pnl / (o.spot ? r.nilai : pos.margin || r.nilai);
    if (!o.spot) {
      r.lqKira = !pos.lq && !!pos.margin;
      r.lq = pos.lq || (pos.margin ? lqDari(d, pos.size, pos.margin, pos.avg, o.mmr) : null);
      if (r.lq) { r.jarakLq = d * (p - r.lq) / p; r.lqAtr = d * (p - r.lq) / A; r.lewatLq = r.jarakLq <= 0; }
    }
    function rugiDi(x) { return d * (x - pos.avg) * pos.size - o.fee * pos.size * (pos.avg + x); }
    if (pos.sl) { r.sl = pos.sl; r.jarakSl = d * (p - pos.sl) / p; r.slAtr = d * (p - pos.sl) / A; r.diSl = rugiDi(pos.sl); r.slKeLq = r.lq ? d * (pos.sl - r.lq) <= 0 : false; r.slLewat = r.jarakSl <= 0; }
    if (pos.tp) { r.tp = pos.tp; r.jarakTp = d * (pos.tp - p) / p; r.diTp = rugiDi(pos.tp); r.tpLewat = r.jarakTp <= 0; }
    if (pos.sl && pos.tp && d * (pos.avg - pos.sl) > 0) r.rr = d * (pos.tp - pos.avg) / (d * (pos.avg - pos.sl));

    // stop menurut struktur: di bawah dasar 1 jam terdekat yang berjarak 1 sampai 3 ATR, atau 4 ATR dari puncak 24 jam
    var P = d * p, acu = null, dasar = q.dasar;
    for (k = 0; k < dasar.length; k++) { var j = (P - dasar[k].p) / A; if (j >= 1 && j <= 3 && (!acu || dasar[k].p > acu.p)) acu = dasar[k]; }
    var h = a.x.h1, n = h.c.length, top = -Infinity;
    for (k = Math.max(0, n - 24); k < n; k++) top = Math.max(top, d > 0 ? h.h[k] : -h.l[k]);
    top = Math.max(top, P);
    var geser = top - E.P.geser * A, st = acu ? acu.p - 0.15 * A : P - 2 * A; r.saranDari = acu ? 'dasar' : 'atr'; if (acu) r.acuan = { p: d * acu.p, t: acu.t };
    if (geser > st && geser <= P - A) { st = geser; r.saranDari = 'geser'; }
    r.saranSl = d * st; r.diSaran = rugiDi(r.saranSl); r.saranKeLq = r.lq ? d * (r.saranSl - r.lq) <= 0.25 * A : false;
    r.kunci = d * (r.saranSl - pos.avg) > 0; r.geserSl = d * geser; r.diGeser = rugiDi(r.geserSl); // stop geser yang diuji

    // level di depan (untuk TP) dan level yang membatalkan arah
    var depan = q.level.filter(function (z) { return z.kuat >= 1.0 && z.lo > P + 0.5 * A; })[0];
    if (depan) r.depan = { p: d * (depan.lo - 0.05 * A), z: d > 0 ? { lo: depan.lo, hi: depan.hi, anggota: depan.anggota } : { lo: -depan.hi, hi: -depan.lo, anggota: depan.anggota } };
    if (pos.tp) { var T = d * pos.tp; r.hadang = q.level.filter(function (z) { return z.kuat >= 1.5 && z.lo > P + 0.2 * A && z.lo < T && z.hi > T - 1.2 * A; })[0] || null; if (r.hadang) { var g = r.hadang; r.tpAman = d * (g.lo - 0.05 * A); r.hadang = d > 0 ? { lo: g.lo, hi: g.hi, anggota: g.anggota } : { lo: -g.hi, hi: -g.lo, anggota: g.anggota }; } }

    r.tren = a.arah.sisi * d; // 1 searah, 0 belum jelas, -1 lawan
    // supaya likuidasi berada 0.5 ATR di luar stop
    if (!o.spot && pos.margin && r.lq) {
      var jaga = pos.sl && !r.slLewat ? pos.sl : r.saranSl, L = jaga - d * 0.5 * A;
      if (d * (r.lq - L) > 0 && L > 0) {
        // pakai selisih terhadap LQ asli dari bursa supaya cocok walau mmr bursa sedikit berbeda
        r.tambah = d * (r.lq - L) * pos.size * (d > 0 ? 1 - o.mmr : 1 + o.mmr);
        r.sizeAman = sizeUntuk(d, pos.margin, pos.avg, L, o.mmr); if (!(r.sizeAman < pos.size)) r.sizeAman = null;
        r.lqTujuan = L; r.jaga = jaga;
      }
    }
    return r;
  }

  // Salah ketik yang sering terjadi, dicek sebelum dihitung.
  function periksa(pos, o) {
    var g = {}, d = pos.sisi;
    if (!pos.size) g.size = T('Isi size dalam jumlah koin.');
    if (!pos.avg) g.avg = T('Isi harga rata-rata entry.');
    if (!o.spot && !pos.margin) g.margin = T('Isi margin dalam USDT.');
    if (g.size || g.avg || g.margin) return g;
    if (o.harga && (pos.avg > o.harga * 20 || pos.avg < o.harga / 20)) g.avg = T('Jauh sekali dari harga sekarang. Cek letak titik desimalnya.');
    if (!o.spot) {
      var lev = pos.size * pos.avg / pos.margin;
      if (lev > 250 || lev < 0.9) g.size = T('Dengan margin ini leverage jadi {n}x. Cek size atau margin.', { n: lev < 1 ? lev.toFixed(2) : Math.round(lev) });
      if (pos.lq && d * (pos.avg - pos.lq) <= 0) g.lq = d > 0 ? T('Likuidasi long ada di bawah harga entry.') : T('Likuidasi short ada di atas harga entry.');
    }
    if (pos.tp && pos.sl && d * (pos.tp - pos.sl) <= 0) g.sl = d > 0 ? T('SL long harus lebih rendah dari TP.') : T('SL short harus lebih tinggi dari TP.');
    return g;
  }
  return { nilai: nilai, periksa: periksa, lqDari: lqDari, marginUntuk: marginUntuk, sizeUntuk: sizeUntuk };
});
