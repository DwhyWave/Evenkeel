/* Evenkeel: tab Aliran di halaman pair. Order book live, tembok, selisih harga untuk ukuran posisimu, dan beli jual agresif (CVD). */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, N = root.BPNarasi, X = root.BPFeed, T = root.T, IK = root.BPIkon, R = root.BPArus, BK = root.BPBuku, Q = root.BPStruktur;
  var buku = null, arus = null, W = null, st = 'sambung', jam = null, C = {}, muatC = '';
  if (!S.cvd) S.cvd = '15m'; var TF = [['15m', T('24 jam')], ['1h', T('4 hari')], ['4h', T('16 hari')]];
  function aktif() { return BP.layar === 'pair' && BP.panelKini() === 'aliran' && !document.hidden; }

  /* ---------- order book ---------- */
  function nilaiOrder(A) { var u = A.uk && A.uk.nilai; return u > 0 ? u : Math.max(10, S.modal * (A.spot ? 1 : S.lev)); }
  function pk(x) { return Math.abs(x) < 5e-6 ? '<0.001%' : F.persenTanda(x, 3); }
  function gambarBuku() {
    var A = BP.A(), el = $('buku'); if (!A || !aktif()) return; var n = nilaiOrder(A), r = buku && buku.siap ? BK.baca(buku, n) : null, h = '<div class="judulbaris"><h3>' + T('Order book') + '</h3><span class="keadaan ' + (st === 'live' ? 'live' : st === 'putus' ? 'putus' : '') + '">' + (st === 'live' ? T('Live dari {b}', { b: A.bursa }) : st === 'putus' ? T('Terputus dari {b}', { b: A.bursa }) : T('Menyambung ke {b}', { b: A.bursa })) + '</span></div>';
    if (!r) h += st === 'putus' ? '<p class="nol">' + T('Order book {b} belum bisa dibuka. Dicoba lagi otomatis.', { b: A.bursa }) + '</p>' : '<div class="rangka" style="height:300px;border-radius:22px;margin-top:8px"></div>';
    else {
      var kl = r.imbang >= 0.5 ? r.nb / Math.max(1, r.na) : r.na / Math.max(1, r.nb), mk = 0; r.tb.concat(r.ta).forEach(function (x) { mk = Math.max(mk, x[1]); });
      h += '<div class="kartu neraca" style="margin-top:8px"><div class="atas2"><div><small>' + T('Antrean beli') + '</small><b class="naik">' + F.ringkas(r.nb) + '</b></div><div><small>' + T('Antrean jual') + '</small><b class="turun">' + F.ringkas(r.na) + '</b></div></div><div class="dua" role="img" aria-label="' + Math.round(r.imbang * 100) + '% ' + T('Beli') + '"><i style="width:' + (r.imbang * 100).toFixed(0) + '%"></i><i></i></div><p>' + N.kal(T('USDT yang mengantre dalam jarak {p} dari harga.', { p: F.persen(r.pita) }), kl < 1.25 ? T('Dua sisi seimbang.') : r.imbang > 0.5 ? T('Antrean beli {n}x lebih tebal.', { n: kl.toFixed(1) }) : T('Antrean jual {n}x lebih tebal.', { n: kl.toFixed(1) })) + '</p>';
      h += '<div class="tb" aria-label="' + T('Order book') + '">'; for (var i = 0; i < Math.max(r.tb.length, r.ta.length); i++) { var b = r.tb[i], a = r.ta[i]; h += '<div>' + (b ? '<span class="b"><i style="width:' + (b[1] / mk * 100).toFixed(1) + '%"></i><u>' + F.ringkas(b[1]) + '</u><b>' + N.hp(b[0]) + '</b></span>' : '<span></span>') + (a ? '<span class="j"><i style="width:' + (a[1] / mk * 100).toFixed(1) + '%"></i><b>' + N.hp(a[0]) + '</b><u>' + F.ringkas(a[1]) + '</u></span>' : '<span></span>') + '</div>'; } h += '</div></div>';
      function tb(x, nm) { return x ? '<div class="st"><span>' + nm + '<small>' + T('{n}x lebih tebal dari sekitarnya', { n: x.kali >= 100 ? '100+' : Math.round(x.kali) }) + '</small></span><span class="nl ka2"><b>' + N.hp(x.p) + '</b><small>' + F.ringkas(x.n) + ', ' + F.persenTanda(x.p / r.m - 1) + '</small></span></div>' : ''; }
      h += '<div class="daftarS" style="margin-top:12px"><div class="st"><span>Spread<small>' + T('Selisih harga beli dan jual terbaik') + '</small></span><span class="nl ' + (r.spread > 0.002 ? 'awas' : '') + '">' + (r.spread < 5e-6 ? '<0.001%' : F.persen(r.spread, 3)) + '</span></div>' + tb(r.tembokA, T('Tembok jual')) + tb(r.tembokB, T('Tembok beli')) +
        '<div class="st"><span>' + T('Order market {a} USDT', { a: F.uang(n) }) + '<small>' + T('Harga yang kamu dapat dibanding harga tengah') + '</small></span><span class="nl ka2"><b>' + (r.beli == null ? T('tidak cukup') : T('beli {p}', { p: pk(r.beli) })) + '</b><small>' + (r.jual == null ? T('tidak cukup') : T('jual {p}', { p: pk(r.jual) })) + '</small></span></div></div><p class="petunjuk">' + T('Tembok bisa ditarik kapan saja, jadi jangan dijadikan satu-satunya alasan masuk.') + '</p>';
    }
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  /* ---------- beli dan jual agresif ---------- */
  function koin(A) { return R.urai(A.pair.base)[0]; }
  function muatCvd(A) { // porsi pembeli agresif tiap candle hanya disediakan Binance
    var tf = S.cvd, k = A.nama + tf; if (C[k] && Date.now() - C[k].t < 6e4 || muatC === k) return; muatC = k; var c = koin(A), j = A.spot ? Promise.resolve([c + 'USDT']) : R.peta('Binance').then(function (m) { if (!m[c]) throw X.galat('takada'); return m[c]; });
    j.then(function (x) { return X.ambil((A.spot ? 'https://data-api.binance.vision/api/v3/' : 'https://fapi.binance.com/fapi/v1/') + 'klines?limit=96&interval=' + tf + '&symbol=' + x[0]); }).then(function (r) { if (!Array.isArray(r) || r.length < 30) throw X.galat('takada'); C[k] = { t: Date.now(), w: r.map(function (z) { return z[0] / 1000; }), c: r.map(function (z) { return +z[4]; }), d: r.map(function (z) { return 2 * z[10] - z[7]; }), v: r.map(function (z) { return +z[7]; }) }; }).catch(function (e) { C[k] = { t: Date.now() + (e.jenis === 'takada' ? 6e5 : -4e4), kosong: e.jenis || 'rusak' }; }).then(function () { muatC = ''; gambarCvd(); });
  }
  function garis(a, w, h) { var lo = Math.min.apply(0, a), hi = Math.max.apply(0, a), j = hi - lo || 1; return a.map(function (v, i) { return (i ? 'L' : 'M') + (i / (a.length - 1) * w).toFixed(1) + ' ' + (h - 3 - (v - lo) / j * (h - 6)).toFixed(1); }).join(''); }
  function gambarCvd() {
    var A = BP.A(), el = $('cvd'); if (!A || !aktif()) return; var d = C[A.nama + S.cvd], h = '<div class="judulbaris"><h3>' + T('Beli dan jual agresif') + '</h3></div><p class="kecil" style="margin:0 0 10px">' + T('Order market saja: siapa yang rela mengejar harga.') + '</p>';
    if (W && W.nama === A.nama && W.b + W.s > 0) { var t = W.b + W.s, mn = Math.max(1, Math.round((Date.now() - W.dari) / 60000)); h += '<div class="kartu neraca"><div class="atas2"><div><small>' + T('Dibeli') + '</small><b class="naik">' + F.ringkas(W.b) + '</b></div><div><small>' + T('Dijual') + '</small><b class="turun">' + F.ringkas(W.s) + '</b></div></div><div class="dua"><i style="width:' + (W.b / t * 100).toFixed(0) + '%"></i><i></i></div><p>' + T('Live dari {n} bursa, {m} menit sejak tab ini dibuka.', { n: Object.keys(arus ? arus.st : {}).filter(function (b) { return arus.st[b] === 'live'; }).length, m: mn }) + '</p></div>'; }
    h += '<div class="seg" role="radiogroup" aria-label="' + T('Rentang') + '" style="margin-top:14px">' + TF.map(function (x) { return '<button type="button" role="radio" data-cvd="' + x[0] + '" aria-checked="' + (x[0] === S.cvd) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (!d) h += '<div class="rangka" style="height:190px;border-radius:18px;margin-top:12px"></div>'; else if (d.kosong) h += '<p class="nol">' + (d.kosong === 'takada' ? T('Riwayatnya hanya tersedia untuk koin yang ada di Binance. Hitungan live di atas tetap berjalan.') : T('Riwayat dari Binance belum terambil. Dicoba lagi otomatis.')) + '</p>';
    else {
      var k = [], s = 0, n = d.c.length, tv = 0, i, up = d.c[n - 1] >= d.c[0], dv = Q.divergensi(d.c, d.d), ket; for (i = 0; i < n; i++) { s += d.d[i]; k.push(s); tv += d.v[i]; } var beli = s >= 0;
      ket = dv < 0 ? T('Harga membuat puncak baru, tapi pembeli agresif tidak ikut bertambah. Kenaikannya mulai kehabisan pendorong.') : dv > 0 ? T('Harga membuat dasar baru, tapi penjual agresif tidak ikut bertambah. Tekanan jualnya mulai berkurang.') : up && beli ? T('Kenaikan didorong pembeli agresif.') : up ? T('Harga naik walau penjual agresif lebih banyak: ada pembeli besar yang menampung lewat antrean.') : beli ? T('Harga turun walau pembeli agresif lebih banyak: ada penjual besar yang menahan lewat antrean.') : T('Penurunan didorong penjual agresif.');
      h += '<div class="cvd"><small>' + T('Harga') + '</small><svg viewBox="0 0 320 84" preserveAspectRatio="none" aria-hidden="true"><path d="' + garis(d.c, 320, 84) + '" style="stroke:var(--t1)"/></svg><small>CVD <b class="' + (beli ? 'naik' : 'turun') + '">' + (beli ? '+' : '−') + F.ringkas(Math.abs(s)) + ' USDT</b></small><svg viewBox="0 0 320 84" preserveAspectRatio="none" aria-hidden="true"><path d="' + garis(k, 320, 84) + '" style="stroke:var(--' + (beli ? 'cNaik' : 'cTurun') + ')"/></svg><div class="wk"><span>' + F.tgl(d.w[0]) + (S.cvd === '15m' ? ' ' + F.jam(d.w[0]) : '') + '</span><span>' + T('sekarang') + '</span></div></div><p class="kecil">' + ket + '</p><p class="petunjuk">' + T('CVD adalah jumlah pembelian agresif dikurangi penjualan agresif, dari {b}.', { b: 'Binance' }) + '</p>';
    }
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  $('cvd').addEventListener('click', function (e) { var b = e.target.closest('[data-cvd]'); if (!b) return; S.cvd = b.dataset.cvd; BP.simpanSetelan(); BP.getar(); gambarCvd(); if (BP.A()) muatCvd(BP.A()); });

  /* ---------- hidup dan mati bersama tabnya ---------- */
  function pasang(b) { var A = BP.A(), h = A && A.lain && A.lain[b]; if (!arus || !h || arus.st[b]) return; if (!A.spot && R.NAMA.indexOf(b) >= 0) arus.pasang(b, [[h.simbol, h.info.kontrak || 1, h.kali, koin(A)]]); else arus.pasangTx(b, A.pasar, h, koin(A)); }
  function mulai() {
    var A = BP.A(); if (!A || buku || !aktif()) return; st = 'sambung';
    buku = new BK.Buku({ bursa: A.bursa, pasar: A.pasar, simbol: A.src.simbol, info: A.info, ubah: gambarBuku, status: function (s) { st = s; if (s !== 'live') gambarBuku(); } });
    if (!W || W.nama !== A.nama) W = { nama: A.nama, b: 0, s: 0, dari: Date.now() }; var w = W, awal = Date.now(), c = koin(A);
    arus = new R.Arus({ status: function () { }, likuidasi: function () { }, transaksi: function (l, baru) { if (w !== W || l.c !== c || l.t < awal - 2000) return; var q = l.q - (baru ? 0 : l.lalu || 0); l.lalu = l.q; if (l.s > 0) w.b += q; else w.s += q; } });
    Object.keys(A.lain || {}).forEach(pasang); muatCvd(A); clearInterval(jam); jam = setInterval(function () { if (!aktif()) return; gambarCvd(); muatCvd(BP.A()); if (st !== 'live') gambarBuku(); }, 1000); gambarBuku(); gambarCvd();
  }
  function stop() { if (buku) buku.stop(); if (arus) arus.stop(); buku = arus = null; clearInterval(jam); }
  BP.pada('panel', function (n) { if (n === 'aliran') { $('buku')._h = $('cvd')._h = null; mulai(); } else stop(); }); BP.pada('lepas', stop); BP.pada('lain', pasang); BP.pada('masuk', function (n) { if (n === 'pair') mulai(); });
  root.BPujiAliran = { buku: function () { return buku; }, W: function () { return W; }, C: C };
})(typeof self !== 'undefined' ? self : this);
