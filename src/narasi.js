/* Evenkeel: mengubah angka menjadi penjelasan. Setiap kalimat harus menyebut harga atau ukuran yang nyata. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./format.js'), require('../test/uji.json'), require('./bahasa.js')); else root.BPNarasi = factory(root.BPEngine, root.BPFmt, root.BPUji, root.T); })(typeof self !== 'undefined' ? self : this, function (E, F, UJI, T) {
  'use strict';
  var dec = 4;
  function hp(x) { return F.harga(x, dec); }
  function zn(z) { return F.zona(z, dec); }
  function setDec(d) { var l = dec; dec = d; return l; }
  function kal() { return [].slice.call(arguments).filter(Boolean).join(/^(zh|ja)/.test(T.kode) ? '' : ' '); } // menyambung kalimat; Mandarin dan Jepang tanpa spasi
  function KET() { return T('{n} koin, {a}–{b}', { n: UJI.ket.koin, a: UJI.ket.dari, b: UJI.ket.sampai }); }
  function waktu(t) { return F.tgl(t) + ' ' + F.jam(t); }

  function namaLevel(z, singkat) {
    if (!z.anggota || !z.anggota.length) return T('puncak terdekat');
    var a = z.anggota.slice().sort(function (m, n) { return n.w - m.w; }), t = a[0], s, w = { t: t.src === 'd1' ? F.tglHari(t.t) : singkat ? F.tgl(t.t) : waktu(t.t) };
    if (t.src === '24') s = t.hi ? T('harga tertinggi 24 jam') : T('harga terendah 24 jam');
    else if (t.src === 'd1') s = t.hi ? T('puncak harian {t}', w) : T('dasar harian {t}', w);
    else if (t.src === 'h4') s = t.hi ? T('puncak 4 jam {t}', w) : T('dasar 4 jam {t}', w);
    else s = t.hi ? T('puncak 1 jam {t}', w) : T('dasar 1 jam {t}', w);
    var beda = {}, n = 0; z.anggota.forEach(function (m) { var k = Math.floor(m.t / 86400); if (!beda[k]) { beda[k] = 1; n++; } });
    return n > 1 && !singkat ? T('{s}, diuji di {n} hari berbeda', { s: s, n: n }) : s;
  }
  function namaDukung(d) {
    var k = /k$/.test(d.nama), n = d.nama.replace(/k$/, ''), p = { p: hp(d.p), t: d.g ? F.tgl(d.g.t) : '' }, m;
    if ((m = /^ema(\d+)h(\d)$/.exec(n))) { p.n = m[1]; return m[2] === '1' ? T('EMA {n} candle 1 jam ({p})', p) : T('EMA {n} candle 4 jam ({p})', p); }
    if ((m = /^fib(\d+)$/.exec(n))) { p.n = { 382: '38.2', 50: '50', 618: '61.8' }[m[1]]; return k || !d.g ? T('Fibonacci {n}% ayunan terakhir ({p})', p) : T('Fibonacci {n}% sejak {t} ({p})', p); }
    if (n === 'vwap') return k || !d.g ? T('VWAP ayunan terakhir ({p})', p) : T('VWAP sejak {t} ({p})', p);
    return namaLevel(d.z || { anggota: [] }) + ' (' + hp(d.p) + ')';
  }

  /* ---------- skenario ---------- */
  function tab(s) { return s.jenis === 'koreksi' ? (s.sisi > 0 ? T('Koreksi') : T('Pantulan')) : s.jenis === 'tembus' ? (s.sisi > 0 ? T('Tembus') : T('Jebol')) : T('Berbalik'); }
  function batasKejar(s) { return s.entry + s.sisi * E.P.chase * Math.abs(s.entry - s.stop); }
  function kapan(s) {
    var L = s.sisi > 0, a = { z: s.zona && zn(s.zona), b: hp(s.batas) }, x = { x: hp(batasKejar(s)) };
    return kal(s.jenis === 'koreksi' ? (L ? T('Harga turun ke {z}, lalu candle 1 jam ditutup lagi di atas {b}.', a) : T('Harga naik ke {z}, lalu candle 1 jam ditutup lagi di bawah {b}.', a))
      : L ? T('Candle 1 jam ditutup di atas {b}. Tembus sesaat tanpa penutupan belum dihitung.', a) : T('Candle 1 jam ditutup di bawah {b}. Tembus sesaat tanpa penutupan belum dihitung.', a),
      L ? T('Lewati kalau harga sudah di atas {x}.', x) : T('Lewati kalau harga sudah di bawah {x}.', x));
  }
  function alasan(s) {
    var L = s.sisi > 0;
    if (s.jenis === 'koreksi') {
      var ada = {}, l = []; s.dukung.slice().sort(function (a, b) { return b.w - a.w; }).forEach(function (d) { var t = namaDukung(d); if (!ada[t] && l.length < 4) { ada[t] = 1; l.push(t); } });
      return l.length > 1 ? T('{n} patokan bertemu di zona ini: {l}.', { n: l.length, l: T.daftarKata(l) }) : T('Zona ini bertumpu pada satu patokan saja, jadi lebih mudah gagal: {a}.', { a: l[0] });
    }
    if (s.jenis === 'tembus') { var a = { z: zn(s.level), l: namaLevel(s.level) }; return L ? T('{z} adalah {l}. Penutupan di atasnya berarti penjual di level itu sudah habis.', a) : T('{z} adalah {l}. Penutupan di bawahnya berarti pembeli di level itu sudah habis.', a); }
    var p = s.patokan || {}, b = { b: hp(s.batas) };
    if (p.dari === 'atr') return L ? T('{b} berjarak 1.6 ATR dari titik terendah terakhir. Kalau dilewati, penurunan ini kehilangan tenaga.', b) : T('{b} berjarak 1.6 ATR dari titik tertinggi terakhir. Kalau dilewati, kenaikan ini kehilangan tenaga.', b);
    b.l = p.z ? namaLevel(p.z) : L ? T('puncak 1 jam {t}', { t: waktu(p.t) }) : T('dasar 1 jam {t}', { t: waktu(p.t) });
    return L ? T('{b} adalah {l}. Kalau dilewati, pola turun 1 jam rusak.', b) : T('{b} adalah {l}. Kalau dilewati, pola naik 1 jam rusak.', b);
  }
  function alasanStop(s, A) {
    var L = s.sisi > 0, d = Math.abs(s.entry - s.stop), c = s.acuan && { t: waktu(s.acuan.t), p: hp(s.acuan.p) };
    return kal(T('{s}, {p} dari entry atau {n} kali ayunan normal 1 jam.', { s: hp(s.stop), p: F.persen(d / s.entry), n: (d / A).toFixed(1) }), c ? (L ? T('Letaknya di bawah dasar {t} ({p}).', c) : T('Letaknya di atas puncak {t} ({p}).', c)) : T('Lebih dekat dari ini mudah tersapu ayunan biasa.'));
  }
  function namaTarget(t, L) { // {p: harga, l: level, n: persen}
    var a = { p: hp(t.p) };
    if (t.dari) { a.l = namaLevel(t.dari, true); return L ? T('{p} sedikit di bawah {l}', a) : T('{p} sedikit di atas {l}', a); }
    if (t.ext) { a.n = (t.ext * 100).toFixed(1).replace('.0', ''); return T('{p} proyeksi {n}% dari ayunan terakhir', a); }
    return T('{p} proyeksi, belum ada level harga di sini', a);
  }
  function keluar(s, A) { return T('Jangan pakai target tetap. Pasang stop awal, lalu geser {g} (6 ATR) di belakang harga terbaik sejak entry. Di uji ({ket}), cara ini menghasilkan {a} per sinyal, sedangkan menutup semua begitu untung 1R hanya {b}. Patokan di atas hanya tempat harga sering tertahan.', { g: hp(E.P.geser * A), ket: KET(), a: F.rTanda(UJI.lolos.rata), b: F.rTanda(UJI.tutup1R.rata) }); }

  /* ---------- mutu sinyal ---------- */
  function MUTU(k) { return { kuat: T('Mutu kuat'), cukup: T('Mutu cukup'), lemah: T('Bukti lemah'), jangan: T('Jangan') }[k] || ''; }
  function sebab(w) { // kenapa tidak lolos saringan, dengan angkanya
    if (!w.searah) return T('Arahnya tidak searah tren.');
    if (w.liar) return T('Ayunannya {p} per jam, terlalu liar.', { p: F.persen(w.atr) });
    if (w.lari) { var a = { p: F.persen(Math.abs(w.m7)) }; return w.m7 > 0 ? T('Harganya sudah naik {p} dalam 7 hari.', a) : T('Harganya sudah turun {p} dalam 7 hari.', a); }
    return T('Pair ini belum 30 hari di bursa.');
  }
  function kondisi(w) { return w.baru && !w.liar && !w.lari ? T('Pair sebaru ini belum ada buktinya di uji.') : T('Di uji ({ket}), sinyal di kondisi seperti ini rata-rata {r}.', { ket: KET(), r: F.rTanda((w.lari ? UJI.lari : UJI.liar).rata) }); }
  function mutu(s) { // {k, judul, isi} untuk satu skenario
    var w = s.saring, u;
    if (!w.searah) return { k: 'jangan', judul: T('Bukan sinyal masuk'), isi: s.jenis === 'berbalik' ? T('Melawan tren. Di uji ({ket}), setup seperti ini rata-rata {r}. Pakai sebagai tanda keluar untuk posisi yang searah tren lama.', { ket: KET(), r: F.rTanda(UJI.lawan.rata) }) : T('Arah belum jelas. Di uji ({ket}), setup seperti ini rata-rata {r}.', { ket: KET(), r: F.rTanda(UJI.netral.rata) }) };
    if (w.mutu === 'jangan') return { k: 'jangan', judul: T('Jangan entry dulu'), isi: kal(T('Tidak lolos saringan.'), sebab(w), kondisi(w), w.liar ? T('Tunggu ayunannya turun di bawah {p} per jam.', { p: F.persen(E.P.liar) }) : w.lari ? T('Tunggu harganya tenang beberapa hari.') : '') };
    u = UJI[w.mutu]; var t = T('Di uji ({ket}): {n} sinyal, {u}% untung, rata-rata {r} per sinyal setelah fee.', { ket: KET(), n: F.jumlah(u.n), u: u.untung, r: F.rTanda(u.rata) });
    if (w.mutu === 'lemah') return { k: 'lemah', judul: MUTU('lemah'), isi: kal(T('Long tanpa tren 1 jam yang jelas (ADX {a}, batasnya {b}) nyaris impas.', { a: w.adx.toFixed(0), b: E.P.adxLong }), t) };
    return { k: w.mutu, judul: MUTU(w.mutu), isi: kal(T('Searah tren, ayunan {p} per jam, belum lari jauh.', { p: F.persen(w.atr) }), t, T('Sekitar 3 dari 4 sinyal berakhir di stop, untungnya datang dari yang berjalan jauh.')) };
  }
  function rekam(rk, hari) { // rekam jejak setup ini di pair ini sendiri
    if (!hari) return T('Riwayat pair ini terlalu pendek untuk menghitung rekam jejaknya sendiri.');
    if (!rk.n) return T('Dalam {n} hari terakhir setup ini belum pernah terpicu dan lolos saringan di pair ini.', { n: hari });
    return kal(T('{h} hari terakhir di pair ini, yang lolos saringan: {n} sinyal, {u} untung, rata-rata {r} setelah fee.', { h: hari, n: rk.n, u: rk.untung, r: F.rTanda(rk.rata) }), rk.n < 30 ? T('Sampelnya kecil, jangan jadikan pegangan.') : '');
  }
  function batal(s) {
    var L = s.sisi > 0, x = { x: hp(s.jenis === 'tembus' ? (L ? s.level.lo : s.level.hi) : s.stop) };
    if (s.jenis === 'koreksi') return L ? T('Candle 1 jam ditutup di bawah {x} sebelum pemicu muncul.', x) : T('Candle 1 jam ditutup di atas {x} sebelum pemicu muncul.', x);
    if (s.jenis === 'tembus') return L ? T('Setelah tembus, candle 1 jam kembali ditutup di bawah {x}. Itu tembus palsu.', x) : T('Setelah tembus, candle 1 jam kembali ditutup di atas {x}. Itu tembus palsu.', x);
    return L ? T('Harga kembali di bawah {x}.', x) : T('Harga kembali di atas {x}.', x);
  }
  function status(s, p, tutup) {
    var L = s.sisi > 0, d = s.sisi, jarak = d * (s.batas - p) / p, x = { x: hp(s.batas) };
    function perlu(naik, j) { return naik ? T('Menunggu. Harga perlu naik {p} lagi.', { p: F.persen(j) }) : T('Menunggu. Harga perlu turun {p} lagi.', { p: F.persen(j) }); }
    if (s.jenis === 'koreksi') {
      if (p >= s.zona.lo && p <= s.zona.hi) return { t: L ? T('Harga ada di zona. Tunggu candle 1 jam ditutup di atas {x}.', x) : T('Harga ada di zona. Tunggu candle 1 jam ditutup di bawah {x}.', x), n: 'dekat' };
      if (d * (p - s.stop) <= 0) return { t: T('Gugur. Harga sudah melewati stop.'), n: 'gugur' };
      if (d * (p - s.batas) > 0) return { t: perlu(!L, Math.abs(p - s.batas) / p), n: 'tunggu' };
      return { t: L ? T('Harga melewati zona. Menunggu kembali ke atas {x}.', x) : T('Harga melewati zona. Menunggu kembali ke bawah {x}.', x), n: 'dekat' };
    }
    if (jarak > 0) return { t: perlu(L, jarak), n: jarak < 0.01 ? 'dekat' : 'tunggu' };
    return { t: T('Harga sudah lewat batas. Tunggu candle 1 jam ditutup pukul {j}.', { j: F.jam(tutup) }), n: 'dekat' };
  }

  /* ---------- putusan ---------- */
  function kataArah(v) { return v == null ? T('data kurang') : v >= 0.5 ? T('naik kuat') : v >= 0.2 ? T('naik') : v > -0.2 ? T('datar') : v > -0.5 ? T('turun') : T('turun kuat'); }
  function panah(v) { return v == null ? 0 : v >= 0.2 ? 1 : v <= -0.2 ? -1 : 0; }
  function putusan(r, p, spot, tutup) {
    var b = r.arah, sk = r.skenario, k = null, t = null, bl = null, i, tren = T('Tren: {a}.', { a: kataArah(b.skor) });
    sk.forEach(function (s) { if (s.jenis === 'koreksi' && (!k || s.sisi === b.sisi)) k = s; if (s.jenis === 'tembus') t = s; if (s.jenis === 'berbalik') bl = s; });
    for (i = 0; i < r.aktif.length; i++) {
      var a = r.aktif[i], L = a.sisi > 0, R = Math.abs(a.entry - a.stop), lari = a.sisi * (p - a.masuk) / R;
      if (a.jenis === 'berbalik' || (spot && !L) || a.sisi * b.skor < 0 || a.sisi * (p - a.stop) <= 0 || a.saring.mutu === 'jangan' || lari > E.P.chase) continue;
      var j = { j: F.jam(a.sejak) }, e = { b: hp(a.batas), e: hp(a.masuk) }, rr = { r: F.r(lari) };
      return { nada: 'aktif', aktif: a, mutu: a.saring.mutu, judul: spot ? T('Setup beli aktif sejak {j}', j) : L ? T('Setup long aktif sejak {j}', j) : T('Setup short aktif sejak {j}', j),
        isi: kal(L ? T('Candle 1 jam ditutup di atas {b}, entry {e}.', e) : T('Candle 1 jam ditutup di bawah {b}, entry {e}.', e), Math.abs(lari) < 0.05 ? T('Harga masih di sekitar entry.') : lari > 0 ? T('Harga sudah {r} searah posisi.', rr) : T('Harga berbalik {r} dari entry, belum menyentuh stop.', rr), T('Entry dianggap terlambat lewat {a}, dan salah kalau menyentuh {b}.', { a: hp(batasKejar(a)), b: hp(a.stop) }), a.saring.mutu === 'lemah' ? T('Bukti lemah: long seperti ini nyaris impas di uji.') : '') };
    }
    if (!b.sisi) return { nada: 'netral', judul: T('Arah belum jelas'), isi: T('Candle 1 jam: {a}, 4 jam: {b}, harian: {c}. Di uji ({ket}), setup tanpa arah jelas hanya {r} per sinyal. Lebih baik menunggu.', { a: kataArah(b.h1 && b.h1.skor), b: kataArah(b.h4 && b.h4.skor), c: kataArah(b.d1 && b.d1.skor), ket: KET(), r: F.rTanda(UJI.netral.rata) }) };
    var naik = b.sisi > 0, w = (t || k || {}).saring;
    if (w && w.mutu === 'jangan' && !(spot && !naik)) return { nada: 'awas', mutu: 'jangan', judul: w.liar ? T('Terlalu liar untuk entry') : w.lari ? T('Sudah lari jauh, jangan dikejar') : T('Pair terlalu baru'), isi: kal(tren, sebab(w), kondisi(w)) };
    if (spot && !naik) return { nada: 'turun', judul: T('Belum waktunya beli'), isi: T('Tren turun. Yang ditunggu: candle 1 jam ditutup di atas {a}. Kalau sudah pegang koinnya, batas keluar ada di {b}.', { a: bl ? hp(bl.batas) : '-', b: t ? hp(t.batas) : '-' }) };
    if (k && p >= k.zona.lo && p <= k.zona.hi) { var q = { z: zn(k.zona), b: hp(k.batas), j: F.jam(tutup) }; return { nada: 'dekat', judul: !naik ? T('Harga ada di zona short') : spot ? T('Harga ada di zona beli') : T('Harga ada di zona long'), isi: naik ? T('Zona {z}. Belum entry sampai candle 1 jam ditutup di atas {b}. Penutupan berikutnya pukul {j}.', q) : T('Zona {z}. Belum entry sampai candle 1 jam ditutup di bawah {b}. Penutupan berikutnya pukul {j}.', q) }; }
    var m = { z: k && zn(k.zona), b: t && hp(t.batas) }, isi = '';
    if (k && t) isi = naik ? T('Dua tempat masuk: koreksi ke {z}, atau candle 1 jam ditutup di atas {b}.', m) : T('Dua tempat masuk: pantulan ke {z}, atau candle 1 jam ditutup di bawah {b}.', m);
    else if (k) isi = naik ? T('Tempat masuk: koreksi ke {z}.', m) : T('Tempat masuk: pantulan ke {z}.', m);
    else if (t) isi = naik ? T('Tempat masuk: candle 1 jam ditutup di atas {b}.', m) : T('Tempat masuk: candle 1 jam ditutup di bawah {b}.', m);
    return { nada: naik ? 'naik' : 'turun', mutu: w && w.mutu, judul: T('Belum ada entry di {p}', { p: hp(p) }), isi: kal(tren, isi, w && w.mutu === 'lemah' ? T('Bukti long di sini lemah karena tren 1 jam belum jelas.') : '') };
  }

  /* ---------- indikator ---------- */
  function warna(v) { return v > 0 ? 'naik' : v < 0 ? 'turun' : ''; }
  function kolom(tf) { // tf: {ind, s, j}
    var o = {}, i = tf.ind, j = tf.j, c = tf.s.c[j], A = i.atr[j]; if (j < 0 || c == null) return null;
    o.rsi = i.rsi[j]; o.ema20 = i.ema20[j]; o.ema50 = i.ema50[j]; o.ema200 = i.ema200[j]; o.atr = A; o.c = c;
    o.hist = i.macd.hist[j]; o.hist0 = i.macd.hist[j - 1]; o.adx = i.adx.adx[j]; o.pdi = i.adx.pdi[j]; o.mdi = i.adx.mdi[j];
    o.bu = i.bb.up[j]; o.bl = i.bb.lo[j]; o.bm = i.bb.mid[j]; o.vol = i.volr[j]; return o;
  }
  function indikator(r) {
    var x = r.x, n = x.h1.c.length - 1, K = [
      [T('15 mnt'), r.m15 && r.m15.j >= 0 ? kolom({ ind: r.m15.ind, s: r.m15.s, j: r.m15.j }) : null], [T('1 jam'), kolom({ ind: x.i1, s: x.h1, j: n })],
      [T('4 jam'), kolom({ ind: x.i4, s: x.h4, j: x.j4[n] })], [T('Harian'), kolom({ ind: x.iD, s: x.d1, j: x.jD[n] })]];
    var h = K[1][1], h4 = K[2][1], b = [], g = r.q.naik && r.arah.skor >= 0 ? r.q.naik : r.q.turun || r.q.naik, a;
    function baris(id, judul, sel, arti) { b.push({ id: id, judul: judul, sel: K.map(function (t) { return t[1] ? sel(t[1]) : { t: '-' }; }), arti: arti }); }
    function jauh(o, e) { return e == null ? { t: '-' } : { t: F.persenTanda(o.c / e - 1), n: warna(o.c - e) }; }
    function f0(v) { return v.toFixed(0); }

    var v = h.rsi;
    baris('rsi', 'RSI 14', function (o) { return o.rsi == null ? { t: '-' } : { t: f0(o.rsi), n: o.rsi >= 70 || o.rsi <= 30 ? 'awas' : o.rsi >= 55 ? 'naik' : o.rsi <= 45 ? 'turun' : '' }; }, kal(T('RSI 1 jam {v}.', { v: f0(v) }),
      v >= 70 ? T('Jenuh beli, tetapi ini bukan alasan untuk short. Di uji ({ket}), sinyal searah tren yang lolos saringan justru lebih baik saat RSI di atas 70: rata-rata {r}. Yang berbahaya adalah harga yang sudah lari jauh, bukan RSI-nya.', { ket: KET(), r: F.rTanda(UJI.rsi70.rata) })
        : v <= 30 ? T('Jenuh jual. Pantulan bisa datang kapan saja, tetapi tren turun sering tetap jenuh jual berhari-hari. Tunggu harga menutup di atas level, jangan menebak dasar.')
          : v >= 55 ? T('Pembeli lebih kuat, belum jenuh. Selama bertahan di atas 50, koreksi cenderung dibeli.') : v <= 45 ? T('Penjual lebih kuat, belum jenuh. Selama tertahan di bawah 50, pantulan cenderung dijual.') : T('Seimbang. RSI tidak memberi arah di sini.')));
    var e1 = '', e2 = '';
    if (h.ema20 != null) { a = { p: F.persen(Math.abs(h.c / h.ema20 - 1)), e: hp(h.ema20), n: (Math.abs(h.c - h.ema20) / h.atr).toFixed(1) }; e1 = h.c > h.ema20 ? T('Di 1 jam harga {p} di atas EMA 20 ({e}), setara {n} ayunan normal.', a) : T('Di 1 jam harga {p} di bawah EMA 20 ({e}), setara {n} ayunan normal.', a); }
    if (h.ema50 != null) e2 = h.ema20 > h.ema50 ? T('EMA 20 di atas EMA 50 ({e}): urutannya masih naik.', { e: hp(h.ema50) }) : T('EMA 20 di bawah EMA 50 ({e}): urutannya masih turun.', { e: hp(h.ema50) });
    baris('ema20', 'EMA 20', function (o) { return jauh(o, o.ema20); }, kal(T('Persen di tabel adalah jarak harga penutupan ke garis EMA.'), e1, e2));
    baris('ema50', 'EMA 50', function (o) { return jauh(o, o.ema50); }, !h4 || h4.ema50 == null ? T('Data 4 jam belum cukup untuk EMA 50.') : h4.c > h4.ema50 ? T('EMA 50 candle 4 jam ada di {e}. Selama harga di atasnya, penurunan masih dihitung koreksi.', { e: hp(h4.ema50) }) : T('EMA 50 candle 4 jam ada di {e}. Selama harga di bawahnya, kenaikan masih dihitung pantulan.', { e: hp(h4.ema50) }));
    baris('ema200', 'EMA 200', function (o) { return jauh(o, o.ema200); }, h.ema200 == null ? T('Pair ini belum punya cukup candle untuk EMA 200.') : Math.abs(h.c / h.ema200 - 1) > 0.5 ? T('EMA 200 candle 1 jam ada di {e}. Jarak sejauh ini jarang bertahan lama, tetapi tidak memberi tahu kapan harga kembali.', { e: hp(h.ema200) }) : T('EMA 200 candle 1 jam ada di {e}. Dipakai sebagai batas tren besar.', { e: hp(h.ema200) }));
    if (h.hist != null) { var tumbuh = Math.abs(h.hist) > Math.abs(h.hist0); baris('macd', 'MACD', function (o) { return o.hist == null ? { t: '-' } : { t: (o.hist > 0 ? T('Naik') : T('Turun')) + (Math.abs(o.hist) > Math.abs(o.hist0) ? ' +' : ' −'), n: warna(o.hist) }; }, kal(T('Tanda + berarti dorongannya membesar, − berarti mengecil.'), h.hist > 0 ? (tumbuh ? T('Di 1 jam dorongan naik masih bertambah.') : T('Di 1 jam dorongan naik mulai melemah. Ini peringatan awal, bukan sinyal keluar.')) : tumbuh ? T('Di 1 jam dorongan turun masih bertambah.') : T('Di 1 jam dorongan turun mulai melemah. Ini peringatan awal, bukan sinyal keluar.'))); }
    if (h.adx != null) { a = { v: f0(h.adx) }; var di = { a: f0(h.pdi), b: f0(h.mdi) }; baris('adx', 'ADX 14', function (o) { return o.adx == null ? { t: '-' } : { t: f0(o.adx), n: o.adx >= 25 ? warna(o.pdi - o.mdi) : '' }; }, kal(T('ADX mengukur kuatnya tren, bukan arahnya.'), h.adx >= 40 ? T('Di 1 jam {v}: tren sangat kuat.', a) : h.adx >= 25 ? T('Di 1 jam {v}: tren jelas.', a) : T('Di 1 jam {v}: tren lemah, harga cenderung bolak-balik.', a), h.pdi > h.mdi ? T('Dikuasai pembeli (+DI {a}, −DI {b}).', di) : T('Dikuasai penjual (+DI {a}, −DI {b}).', di))); }
    if (h.bu != null) { a = { m: hp(h.bm) }; baris('bb', 'Bollinger', function (o) { if (o.bu == null) return { t: '-' }; var q = (o.c - o.bl) / ((o.bu - o.bl) || 1); return { t: q > 1 ? T('Di atas') : q < 0 ? T('Di bawah') : (q * 100).toFixed(0) + '%', n: q > 1 || q < 0 ? 'awas' : '' }; }, kal(T('0% berarti di pita bawah, 100% di pita atas. Pita 1 jam: {a} sampai {b}.', { a: hp(h.bl), b: hp(h.bu) }), h.c > h.bu ? T('Harga menutup di luar pita atas: dorongan kuat, koreksi ke tengah pita ({m}) wajar terjadi.', a) : h.c < h.bl ? T('Harga menutup di luar pita bawah: tekanan jual kuat, pantulan ke tengah pita ({m}) wajar terjadi.', a) : T('Harga masih di dalam pita.'))); }
    baris('atr', 'ATR 14', function (o) { return o.atr == null ? { t: '-' } : { t: F.persen(o.atr / o.c) }; }, T('Ayunan normal satu candle. Di 1 jam {a} atau {p}. Stop yang lebih dekat dari ini mudah tersapu. Semua jarak stop di aplikasi ini diukur dengan ATR.', { a: hp(h.atr), p: F.persen(h.atr / h.c) }));
    if (h.vol != null) { a = { n: h.vol.toFixed(1) }; baris('vol', T('Volume'), function (o) { return o.vol == null ? { t: '-' } : { t: o.vol.toFixed(1) + 'x', n: o.vol >= 2 ? 'awas' : '' }; }, kal(T('Dibanding rata-rata 20 candle sebelumnya.'), h.vol >= 2 ? T('Candle 1 jam terakhir {n} kali: ramai, gerakannya didukung transaksi.', a) : h.vol < 0.7 ? T('Candle 1 jam terakhir {n} kali: sepi, gerakan mudah berbalik.', a) : T('Candle 1 jam terakhir {n} kali: biasa.', a))); }
    if (g && g.vwap != null) b.push({ id: 'vwap', judul: 'VWAP', sel: [{ t: '' }, { t: F.persenTanda(h.c / g.vwap - 1), n: warna(h.c - g.vwap) }, { t: '' }, { t: '' }], arti: kal(T('Harga rata-rata semua transaksi sejak {t} adalah {v}.', { t: waktu(g.t), v: hp(g.vwap) }), h.c > g.vwap ? T('Pembeli sejak saat itu rata-rata untung {p}, jadi banyak yang bisa ambil untung.', { p: F.persen(h.c / g.vwap - 1) }) : T('Pembeli sejak saat itu rata-rata rugi {p}, jadi banyak yang ingin keluar saat pantulan.', { p: F.persen(1 - h.c / g.vwap) })) });
    return { kolom: K.map(function (t) { return t[0]; }), baris: b };
  }

  /* ---------- pasar futures ---------- */
  function pasar(i, dv, r, p) {
    var o = [], tren = r.arah.sisi;
    if (i.funding != null) {
      var per = i.siklus || 8, f = i.funding, hari = f * 24 / per, a = { u: F.uang(Math.abs(f) * 100), h: per }, mahal = Math.abs(hari) >= 0.003;
      o.push({ n: T('Funding'), v: F.persenTanda(f, 4), t: kal(f > 0 ? T('Long membayar short.') : f < 0 ? T('Short membayar long.') : T('Tidak ada yang membayar.'), f > 0 ? T('Posisi long 100 USDT kena {u} USDT tiap {h} jam.', a) : f < 0 ? T('Posisi short 100 USDT kena {u} USDT tiap {h} jam.', a) : '', mahal ? T('Ini mahal: {p} per hari, posisi searah kerumunan digerogoti kalau ditahan lama.', { p: F.persen(Math.abs(hari), 2) }) : T('Masih murah.')), w: mahal ? 'awas' : '' });
    }
    if (i.indeks && Math.abs(p / i.indeks - 1) >= 0.003) o.push({ n: T('Selisih ke spot'), v: F.persenTanda(p / i.indeks - 1, 2), t: p > i.indeks ? T('Harga futures lebih mahal dari spot: pembeli futures yang mendorong, bukan pembeli koin asli.') : T('Harga futures lebih murah dari spot: penjual futures sedang menekan.'), w: 'awas' });
    if (i.oi) o.push({ n: T('Open interest {b}', { b: i.bursa }), v: F.ringkas(i.oi) + ' USDT', t: kal(T('Nilai posisi yang masih terbuka di {b}.', { b: i.bursa }), i.oi < 1e6 ? T('Kecil: order besar mudah menggeser harga dan melewati stop.') : '') });
    if (dv && dv.oi24 != null) { var up = dv.oi24 > 0, pu = i.ubah > 0; o.push({ n: T('Open interest Binance, 24 jam'), v: F.persenTanda(dv.oi24), t: up && pu ? T('Naik bersama harga: posisi baru masuk mendorong kenaikan.') : up ? T('Naik saat harga turun: short baru masuk, atau long menambah posisi rugi.') : pu ? T('Turun saat harga naik: kenaikan banyak berasal dari short yang menutup posisi, tenaganya cepat habis.') : T('Turun bersama harga: long keluar.') }); }
    if (dv && dv.ls) dv.ls.forEach(function (l) {
      var L = l.long, s = 1 - L;
      o.push({ n: l.nama, v: Math.round(L * 100) + '% long, ' + Math.round(s * 100) + '% short', bar: L, t: L >= 0.65 ? (tren < 0 ? T('Kerumunan condong long. Di tren turun, stop dan likuidasi mereka menambah tekanan jual.') : T('Kerumunan condong long. Penurunan kecil bisa memicu likuidasi berantai.')) : s >= 0.65 ? (tren > 0 ? T('Kerumunan condong short. Di tren naik, short yang terlikuidasi ikut mendorong harga naik.') : T('Kerumunan condong short. Kenaikan kecil bisa memicu short squeeze.')) : T('Seimbang, tidak ada sisi yang terlalu ramai.') });
    });
    return o;
  }
  function lonjakan(l) {
    if (!l) return null; var up = l.arah > 0, p = { p: F.persen(l.batas, 0) }, m = { m: F.persenTanda(l.median3) };
    return { judul: up ? T('Setelah kenaikan harian {p} atau lebih', p) : T('Setelah penurunan harian {p} atau lebih', p), angka: T('{a} dari {b}', { a: l.lawan, b: l.n }), isi: kal(up ? T('kejadian di pair ini, 3 hari kemudian harga lebih rendah. Median perubahan {m}.', m) : T('kejadian di pair ini, 3 hari kemudian harga lebih tinggi. Median perubahan {m}.', m), l.n < 15 ? T('Sampelnya kecil, jadi pakai sebagai gambaran risiko, bukan ramalan.') : '') };
  }

  /* ---------- posisi user ---------- */
  /* Menjawab "posisiku aman atau tidak": satu putusan, langkah yang bisa dilakukan, lalu semua yang diperiksa.
     v: hasil BPPosisi.nilai; o: {harga, base, quote, modal, risiko, bawaan, spot, funding, siklus, fee}
     Hasil: {n: 'aman' | 'jaga' | 'bahaya', judul, isi, langkah: [teks], periksa: [{n: 'ok' | 'awas' | 'bahaya' | 'info', j, t}]} */
  function posisi(v, pos, r, o) {
    var L = v.sisi > 0, A = r.A, p = o.harga, q = o.quote || 'USDT', cek = [], aksi = [];
    function u(x) { return F.uangTanda(x) + ' ' + q; }
    function tulis(n, j, t) { cek.push({ n: n, j: j, t: t }); }
    function lakukan(t) { if (aksi.length < 3) aksi.push(t); }
    if (v.lewatLq) return { n: 'bahaya', judul: T('Harga sudah melewati likuidasi'), isi: T('LQ {a}, harga {b}. Posisi ini kemungkinan sudah ditutup bursa.', { a: hp(v.lq), b: hp(p) }), langkah: [T('Cek di aplikasi bursa, lalu perbarui angkanya di sini.')], periksa: [] };
    var slJalan = v.sl && !v.slLewat && !v.slKeLq, ac = v.acuan && { t: waktu(v.acuan.t) }, dasar = v.saranDari === 'dasar' ? (L ? T('di bawah dasar 1 jam {t}', ac) : T('di atas puncak 1 jam {t}', ac)) : v.saranDari === 'geser' ? T('6 ATR dari harga terbaik 24 jam terakhir') : T('2 ATR dari harga sekarang');
    function cari(j) { var s = r.skenario.filter(function (x) { return x.jenis === j && x.sisi === -v.sisi; })[0]; return s && { x: hp(s.batas) }; }

    // likuidasi
    if (v.lq) {
      var la = { a: hp(v.lq), p: F.persen(v.jarakLq), n: v.lqAtr.toFixed(1) }, jauh = T('LQ {a}, {p} dari harga atau {n} kali ayunan 1 jam.', la);
      if (v.lqAtr >= 4) tulis('ok', T('Likuidasi jauh'), jauh); else tulis(v.lqAtr < 1.2 ? 'bahaya' : v.lqAtr < 2 || !slJalan ? 'awas' : 'ok', v.lqAtr < 2 ? T('Likuidasi terlalu dekat') : slJalan ? T('Likuidasi dijaga SL') : T('Likuidasi belum dijaga SL'), kal(jauh, slJalan ? T('SL kena lebih dulu selama ordernya jalan.') : ''));
    }
    // stop loss
    if (v.slLewat) { tulis('bahaya', T('Harga sudah melewati SL'), T('SL {a}, harga {b}. Kalau posisinya masih terbuka, SL-mu tidak jalan.', { a: hp(v.sl), b: hp(p) })); lakukan(T('Cek order SL di bursa sekarang. Kalau posisinya masih terbuka, tutup, atau pasang SL baru di {a}.', { a: hp(v.saranSl) })); }
    else if (v.slKeLq) tulis('bahaya', T('SL tidak akan sempat jalan'), T('SL {a} ada di balik likuidasi {b}. Bursa menutup posisi lebih dulu dan seluruh margin hilang.', { a: hp(v.sl), b: hp(v.lq) }));
    else if (!v.sl) tulis(o.spot ? 'awas' : 'bahaya', T('Belum ada SL'), o.spot ? T('Tidak ada yang menghentikan rugi kalau harga turun terus.') : T('Tidak ada yang menghentikan rugi sampai likuidasi.'));
    else if (v.slAtr < 1) tulis('awas', T('SL terlalu mepet'), T('SL {a} hanya {n} kali ayunan 1 jam dari harga, bisa tersapu candle biasa. Kalau kena, hasilnya {u}.', { a: hp(v.sl), n: v.slAtr.toFixed(1), u: u(v.diSl) }));
    else tulis('ok', T('SL terpasang'), T('SL {a}, {p} dari harga. Kalau kena, hasilnya {u}.', { a: hp(v.sl), p: F.persen(v.jarakSl), u: u(v.diSl) }));
    if (!v.slLewat && (!v.sl || v.slKeLq)) lakukan(T('Pasang SL di {a}, {d}. Kalau kena, hasilnya {u}.', { a: hp(v.saranSl), d: dasar, u: u(v.diSaran) }));
    if (v.tambah > 0) { var tb = { a: hp(v.lqTujuan), m: F.uang(v.tambah), s: v.sizeAman ? F.jumlah(v.sizeAman) + ' ' + o.base : '' }; lakukan(v.sizeAman ? T('Jauhkan likuidasi ke {a}: tambah margin {m} USDT, atau kecilkan size ke {s}.', tb) : T('Jauhkan likuidasi ke {a}: tambah margin {m} USDT.', tb)); }

    // risiko terhadap modal
    var rugi = slJalan ? -v.diSl : o.spot ? 0 : pos.margin || 0, bg = o.modal > 0 ? rugi / o.modal : 0, ru = { a: F.uang(Math.max(0, rugi)), m: F.uang(o.modal), p: F.persen(bg) };
    if (o.modal > 0 && !v.slLewat && rugi > 0) {
      if (o.bawaan) tulis('info', T('Isi modalmu supaya risikonya bisa dinilai'), slJalan ? T('Kalau SL kena, kamu kehilangan {a} USDT. Modal yang tercatat masih angka bawaan {m} USDT, ubah di Setelan.', ru) : T('Yang dipertaruhkan seluruh margin: {a} USDT. Modal yang tercatat masih angka bawaan {m} USDT, ubah di Setelan.', ru));
      else tulis(bg > 0.05 ? 'bahaya' : bg > 0.02 ? 'awas' : 'ok', bg > 0.02 ? T('Risikonya besar untuk modalmu') : T('Risikonya kecil untuk modalmu'), slJalan ? T('Kalau SL kena, kamu kehilangan {a} USDT, {p} dari modal {m}.', ru) : T('Yang dipertaruhkan seluruh margin: {a} USDT, {p} dari modal {m}.', ru));
      if (bg > 0.02 && slJalan && !o.bawaan) lakukan(T('Kecilkan size ke {s}. Rugi di SL jadi {a} USDT, 2% dari modal.', { s: F.jumlah(pos.size * 0.02 / bg) + ' ' + o.base, a: F.uang(o.modal * 0.02) }));
    }
    // tren
    var ar = kataArah(r.arah.skor), b1 = cari('berbalik'), b2 = cari('tembus');
    if (v.tren > 0) tulis('ok', T('Searah tren'), kal(T('Tren sekarang: {a}.', { a: ar }), b1 ? (L ? T('Alasan bertahan hilang kalau candle 1 jam ditutup di bawah {x}.', b1) : T('Alasan bertahan hilang kalau candle 1 jam ditutup di atas {x}.', b1)) : ''));
    else if (v.tren < 0) { tulis('awas', T('Melawan tren'), T('Tren sekarang: {a}. Di uji ({ket}), setup lawan tren rata-rata {r}.', { a: ar, ket: KET(), r: F.rTanda(UJI.lawan.rata) })); lakukan(b2 ? (L ? T('Jangan tambah posisi. Pertimbangkan keluar kalau candle 1 jam ditutup di bawah {x}.', b2) : T('Jangan tambah posisi. Pertimbangkan keluar kalau candle 1 jam ditutup di atas {x}.', b2)) : T('Jangan tambah posisi selama melawan tren.')); }
    else tulis('info', T('Arah pasar belum jelas'), T('Tren tidak membantu maupun melawan posisimu.'));
    // ayunan
    var liar = A / p >= E.P.liar; tulis(liar ? 'awas' : 'ok', liar ? T('Ayunannya liar') : T('Ayunannya wajar'), liar ? T('Harga bergerak sekitar {p} per jam. SL bisa terisi di harga yang lebih buruk saat harga melompat.', { p: F.persen(A / p) }) : T('Harga bergerak sekitar {p} per jam.', { p: F.persen(A / p) }));
    if (slJalan && v.slAtr < 1) lakukan(T('Jangan hapus SL walau mepet. Kalau mau lebih longgar, titiknya {a} ({d}), dan kecilkan size supaya ruginya tetap sama.', { a: hp(v.saranSl), d: dasar }));
    if (slJalan && v.slAtr >= 1 && v.sisi * (v.geserSl - v.sl) > 0.3 * A && v.pnl > 0) lakukan(kal(T('Geser SL dari {a} ke {b}, 6 ATR dari harga terbaik 24 jam terakhir.', { a: hp(v.sl), b: hp(v.geserSl) }), v.diGeser > 0 ? T('Itu mengunci {u}.', { u: u(v.diGeser) }) : T('Rugi maksimal mengecil dari {a} ke {b} USDT.', { a: F.uang(Math.abs(v.diSl)), b: F.uang(Math.abs(v.diGeser)) })));
    // target
    if (v.tpLewat) { tulis('awas', T('Harga sudah melewati TP'), T('TP {a}, harga {b}.', { a: hp(v.tp), b: hp(p) })); lakukan(T('Cek di bursa apakah order TP-mu sudah terisi.')); }
    else if (v.hadang) { tulis('awas', T('Ada penghalang sebelum TP'), T('{z} adalah {l}. TP {a} ada di baliknya.', { z: zn(v.hadang), l: namaLevel(v.hadang), a: hp(v.tp) })); lakukan(T('TP di {b} lebih mungkin terisi, tepat sebelum penghalang. Hasilnya {u}.', { b: hp(v.tpAman), u: u(v.sisi * (v.tpAman - pos.avg) * pos.size) })); }
    else if (v.tp && v.rr > 0 && v.rr < 1) tulis('awas', T('Risiko lebih besar dari untung'), T('Dari harga entry, TP hanya {n} kali jarak SL. Posisi seperti ini harus benar lebih dari {p}% supaya impas.', { n: v.rr.toFixed(1), p: Math.round(100 / (1 + v.rr)) }));
    else if (v.tp) tulis('ok', T('TP terpasang'), kal(T('TP {a}, {p} dari harga. Kalau kena, hasilnya {u}.', { a: hp(v.tp), p: F.persen(v.jarakTp), u: u(v.diTp) }), v.rr > 0 ? T('Itu {n} kali jarak SL dari entry.', { n: v.rr.toFixed(1) }) : ''));
    else tulis('info', T('Belum ada TP'), v.depan ? T('Penghalang berikutnya {z} ({l}). Kalau ditutup di {a}, hasilnya {u}.', { z: zn(v.depan.z), l: namaLevel(v.depan.z), a: hp(v.depan.p), u: u(v.sisi * (v.depan.p - pos.avg) * pos.size) }) : T('Tidak masalah selama SL digeser mengikuti harga.'));
    // titik impas dan funding
    if (o.fee) { var im = pos.avg * (L ? (1 + o.fee) / (1 - o.fee) : (1 - o.fee) / (1 + o.fee)), sudah = v.sisi * (p - im) > 0; tulis('info', T('Titik impas {a}', { a: hp(im) }), sudah ? T('Sudah termasuk fee buka dan tutup. Harga sudah melewatinya.') : T('Sudah termasuk fee buka dan tutup. Harga belum sampai ke sana.')); }
    if (!o.spot && o.funding) { var bayar = (o.funding > 0) === L, hr = Math.abs(o.funding) * 24 / (o.siklus || 8) * pos.size * p, bm = pos.margin ? hr / pos.margin : 0, fa = { a: F.uang(hr), p: F.persen(bm) }; tulis(bayar && bm >= 0.03 ? 'awas' : 'info', bayar ? T('Kamu membayar funding') : T('Kamu menerima funding'), T('Sekitar {a} USDT per hari, {p} dari margin, selama funding tetap seperti sekarang.', fa)); }

    var nb = cek.filter(function (c) { return c.n === 'bahaya'; }).length, na = cek.filter(function (c) { return c.n === 'awas'; }).length, n = nb || na >= 3 ? 'bahaya' : na ? 'jaga' : 'aman', isi;
    isi = slJalan ? (v.diSl > 0 ? T('Kalau harga berbalik, SL di {b} tetap menyisakan untung {a} USDT.', { a: F.uang(v.diSl), b: hp(v.sl) }) : T('Kalau salah arah, ruginya sekitar {a} USDT karena berhenti di SL {b}.', { a: F.uang(-v.diSl), b: hp(v.sl) })) : o.spot ? T('Kalau salah arah, ruginya tidak ada batasnya karena SL belum jalan.') : T('Kalau salah arah, seluruh margin {a} USDT bisa hilang.', { a: F.uang(pos.margin || 0) });
    var berat = { bahaya: 0, awas: 1, ok: 2, info: 3 }; cek = cek.map(function (c, i) { c.i = i; return c; }).sort(function (a, b) { return berat[a.n] - berat[b.n] || a.i - b.i; });
    return { n: n, judul: n === 'aman' ? T('Posisi ini cukup aman') : n === 'jaga' ? T('Posisi ini perlu dijaga') : T('Posisi ini belum aman'), isi: kal(nb + na ? T('{a} dari {b} hal yang diperiksa bermasalah.', { a: nb + na, b: cek.filter(function (c) { return c.n !== 'info'; }).length }) : T('Semua yang diperiksa baik.'), isi, n === 'aman' ? T('Aman di sini berarti ruginya terjaga, bukan pasti untung.') : ''), langkah: aksi.length ? aksi : [T('Belum ada yang perlu diubah. Biarkan SL bekerja, aplikasi mengabari kalau keadaannya berubah.')], periksa: cek };
  }

  /* ---------- ringkasan teks untuk dibagikan ---------- */
  function sisi(s, spot) { return spot ? (s.sisi > 0 ? T('Beli') : T('Keluar')) : s.sisi > 0 ? 'Long' : 'Short'; }
  function ringkasan(o) {
    var r = o.r, l = [o.nama + ' ' + o.bursa + ', ' + waktu(o.t) + ' ' + F.zonaWaktu(), T('Harga') + ' ' + hp(o.harga), kal(o.put.judul + (/^(zh|ja)/.test(T.kode) ? '。' : '.'), o.put.isi), ''];
    r.skenario.forEach(function (s) { l.push(sisi(s, o.spot) + ': ' + tab(s) + ' (' + mutu(s).judul + ')', kapan(s), 'Entry ' + hp(s.entry) + ', stop ' + hp(s.stop) + ', ' + s.target.map(function (t, i) { return 'T' + (i + 1) + ' ' + hp(t.p) + ' (' + F.r(t.r) + ')'; }).join(', '), ''); });
    function lv(a) { return a.map(function (z) { return hp((z.lo + z.hi) / 2); }).join(', ') || '-'; }
    l.push('Resistance: ' + lv(r.q.level.filter(function (z) { return z.lo > o.harga; }).slice(0, 3)), 'Support: ' + lv(r.q.level.filter(function (z) { return z.hi < o.harga; }).slice(-3).reverse()));
    if (o.pos) l.push(T('Posisi saya') + ': ' + (o.pos.sisi > 0 ? 'long ' : 'short ') + F.jumlah(o.pos.size) + ' @ ' + hp(o.pos.avg) + (o.pos.sl ? ', SL ' + hp(o.pos.sl) : '') + (o.pos.tp ? ', TP ' + hp(o.pos.tp) : '') + (o.pos.lq ? ', LQ ' + hp(o.pos.lq) : ''));
    l.push(T('Dari Evenkeel. Hitungan teknikal, bukan nasihat keuangan.')); return l.join('\n');
  }
  return { setDec: setDec, hp: hp, zn: zn, kal: kal, namaLevel: namaLevel, tab: tab, sisi: sisi, batasKejar: batasKejar, kapan: kapan, alasan: alasan, alasanStop: alasanStop, namaTarget: namaTarget, keluar: keluar, rekam: rekam, mutu: mutu, MUTU: MUTU, UJI: UJI, batal: batal, status: status, kataArah: kataArah, panah: panah, putusan: putusan, indikator: indikator, pasar: pasar, lonjakan: lonjakan, posisi: posisi, ringkasan: ringkasan };
});
