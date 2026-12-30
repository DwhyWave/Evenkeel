/* Evenkeel: ikhtisar pasar. Kondisi BTC, takut dan serakah, lebar pasar, sektor, dan funding, semuanya di satu layar sebelum melihat pair. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, N = root.BPNarasi, IK = root.BPIkon, T = root.T, KP = root.BPKap, Q = root.BPKategori, esc = BP.esc;
  var tampil = false, btc = null, G = null, FG = null, gagalG = false, semua = false;
  var W5 = ['#EA3943', '#EA8C00', '#F3D42F', '#93D900', '#16C784'];

  /* busur setengah lingkaran lima warna dengan penanda di nilainya, seperti meteran di aplikasi pasar */
  function meter(v, angka, ket) {
    var s = '', i; function tt(x, r) { var u = Math.PI * (1 - x); return (60 + r * Math.cos(u)).toFixed(2) + ' ' + (58 - r * Math.sin(u)).toFixed(2); }
    for (i = 0; i < 5; i++) s += '<path d="M' + tt(i / 5 + (i ? 0.012 : 0), 50) + 'A50 50 0 0 1 ' + tt((i + 1) / 5 - (i < 4 ? 0.012 : 0), 50) + '" fill="none" stroke="' + W5[i] + '" stroke-width="7" stroke-linecap="round"/>';
    if (v != null) { var a = tt(Math.min(1, Math.max(0, v)), 50).split(' '); s += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="7" style="fill:var(--t1);stroke:var(--dasar)" stroke-width="3.5"/>'; }
    return '<svg viewBox="0 0 120 66" role="img" aria-label="' + angka + ' ' + ket + '">' + s + '<text x="60" y="53" text-anchor="middle">' + angka + '</text></svg><span>' + ket + '</span>';
  }
  function kataTakut(n) { return n < 25 ? T('Sangat takut') : n < 45 ? T('Takut') : n <= 55 ? T('Netral') : n <= 75 ? T('Serakah') : T('Sangat serakah'); }

  /* ---------- angka ---------- */
  function lebar() { var a = BP.nadi.ramai(1e6), n = 0, m = 0; a.forEach(function (r) { var u = BP.nadi.ubah(r); if (u == null) return; m++; if (u > 0) n++; }); return m ? { n: n, m: m, x: n / m } : null; }
  function median(a) { a = a.filter(function (v) { return v != null && isFinite(v); }).sort(function (x, y) { return x - y; }); return a.length ? a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2 : null; }
  function funding() { var a = BP.nadi.ramai(5e6).filter(function (r) { return r.fund != null; }), u = a.slice().sort(function (x, y) { return y.fund - x.fund; }), b = a.slice().sort(function (x, y) { return y.vol - x.vol; }).slice(0, 50); return { md: median(b.map(function (r) { return r.fund; })), atas: u.slice(0, 3).filter(function (r) { return r.fund > 0.0001; }), bawah: u.slice(-3).reverse().filter(function (r) { return r.fund < -0.0001; }) }; }
  function sektor() {
    var k = {}, a = BP.nadi.ramai(1e6); a.forEach(function (r) { var u = BP.nadi.ubah(r), o = BP.kategori(r.base); if (u != null) for (var x in o) (k[x] = k[x] || []).push(u); });
    return Q.KAT.filter(function (x) { return k[x[0]] && k[x[0]].length >= 3 && ['nol', 'baru', 'saham', 'komoditas'].indexOf(x[0]) < 0; }).map(function (x) { return { k: x[0], nm: x[1], n: k[x[0]].length, u: median(k[x[0]]) }; }).sort(function (x, y) { return y.u - x.u; });
  }

  /* ---------- kesimpulan ---------- */
  function vonis(l, f) {
    if (!btc || btc.r.kurang) return null; var s = btc.r.arah.skor, w = l ? l.x : 0.5, o = {}, t = [], p = BP.hargaPair('BTCUSDT') || btc.src.info.harga;
    if (s >= 0.5) { o.n = 'naik'; o.j = T('Pasar naik kuat'); } else if (s >= 0.2) { o.n = 'naik'; o.j = T('Pasar cenderung naik'); } else if (s > -0.2) { o.n = 'netral'; o.j = T('Pasar belum punya arah'); } else if (s > -0.5) { o.n = 'turun'; o.j = T('Pasar cenderung turun'); } else { o.n = 'turun'; o.j = T('Pasar turun kuat'); }
    var naik = Math.round(w * 100); if (l) t.push(T('BTC {t}, dan {p}% koin naik hari ini.', { t: N.kataArah(s).toLowerCase(), p: naik }));
    if (s >= 0.2 && w < 0.4) t.push(T('BTC naik tapi kebanyakan koin tidak ikut, jadi long di altcoin tetap berisiko.')); else if (s <= -0.2 && w > 0.6) t.push(T('Koin lain masih naik saat BTC turun. Biasanya tidak bertahan kalau BTC turun lebih jauh.'));
    else if (s >= 0.2) t.push(T('Short di pair mana pun melawan arus pasar.')); else if (s <= -0.2) t.push(T('Long di pair mana pun melawan arus pasar.')); else t.push(T('Di kondisi begini banyak tembusan palsu. Ukuran kecil atau menunggu lebih aman.'));
    if (f && f.md != null && f.md > 0.0004) t.push(T('Funding tinggi: posisi long terlalu ramai dan mudah tersapu.')); else if (f && f.md != null && f.md < -0.0002) t.push(T('Funding negatif: posisi short terlalu ramai, lonjakan naik mendadak lebih mungkin.'));
    o.isi = N.kal.apply(null, t); var z = btc.r.q.level, a = z.filter(function (x) { return x.lo > p; })[0], b = z.filter(function (x) { return x.hi < p; }).pop(); o.p = p; o.a = a && a.lo; o.b = b && b.hi; return o;
  }

  /* ---------- gambar ---------- */
  function kapT(x) { return '$' + (x >= 1e12 ? (x / 1e12).toFixed(2) + 'T' : (x / 1e9).toFixed(1) + 'B'); }
  function gambar() {
    if (!tampil || BP.layar !== 'analisa') return; var el = $('anIkhtisar'), l = lebar(), f = funding(), v = vonis(l, f), s = sektor(), b = btc && !btc.r.kurang ? btc.r.arah : null, mk = 0, h = '';
    h += '<section><button type="button" class="kartu kondisi ' + (v ? v.n : '') + '" data-buka="BTCUSDT.P">' + (v ? '<h2>' + IK({ naik: 'naikK', turun: 'turunK', netral: 'zona' }[v.n]) + '<span>' + v.j + '</span></h2><span class="lanjut">' + IK('kanan') + '</span><p>' + v.isi + '</p>' : '<h2><span class="rangka" style="display:block;width:190px;height:20px"></span></h2><p><span class="rangka" style="display:block;height:14px;margin-top:8px"></span><span class="rangka" style="display:block;height:14px;width:70%;margin-top:7px"></span></p>') +
      '<div class="arah">' + [[T('1 jam'), b && b.h1], [T('4 jam'), b && b.h4], [T('Harian'), b && b.d1]].map(function (x) { var k = x[1] ? x[1].skor : null, d = N.panah(k); return '<div>BTC ' + x[0] + '<b><span class="pn ' + (d > 0 ? 'u' : d < 0 ? 'd' : 'r') + '"></span>' + N.kataArah(k) + '</b></div>'; }).join('') + '</div>' + (v && (v.a || v.b) ? '<div class="batasBtc"><span>' + T('Support') + ' <b>' + (v.b ? F.harga(v.b, 0) : '-') + '</b></span><span>BTC <b>' + F.harga(v.p, 0) + '</b></span><span>' + T('Resistance') + ' <b>' + (v.a ? F.harga(v.a, 0) : '-') + '</b></span></div>' : '') + '</button></section>';
    h += '<section class="dua2"><div class="kartu meter"><h3>' + T('Takut dan serakah') + '</h3>' + (FG ? meter(FG.n / 100, FG.n, kataTakut(FG.n)) + '<small>' + (FG.lalu == null ? '' : T('kemarin {n}', { n: FG.lalu })) + '</small>' : meter(null, '-', '')) + '</div><div class="kartu meter"><h3>' + T('Koin naik') + '</h3>' + (l ? meter(l.x, Math.round(l.x * 100) + '%', l.x < 0.3 ? T('Kebanyakan turun') : l.x < 0.45 ? T('Cenderung turun') : l.x <= 0.55 ? T('Berimbang') : l.x <= 0.7 ? T('Cenderung naik') : T('Kebanyakan naik')) + '<small>' + T('{a} dari {n} koin', { a: l.n, n: l.m }) + '</small>' : meter(null, '-', '')) + '</div></section>';
    function c(n, x, w) { return '<div><small>' + n + '</small><b' + (w ? ' class="' + w + '"' : '') + '>' + x + '</b></div>'; }
    h += '<section><div class="kartu stt"><div class="kisi">' + c(T('Kap pasar'), G ? kapT(G.kap) : '-') + c(T('24 jam'), G ? F.persenTanda(G.ubah) : '-', G ? BP.arah(G.ubah) : '') + c(T('Volume 24j'), G ? kapT(G.vol) : '-') + c(T('Dominasi BTC'), G ? F.persen(G.btc) : '-') + c(T('Dominasi ETH'), G ? F.persen(G.eth) : '-') + c(T('Funding tengah'), f.md == null ? '-' : F.persenTanda(f.md, 3), f.md ? BP.arah(f.md) : '') + '</div></div></section>';
    s.forEach(function (x) { mk = Math.max(mk, Math.abs(x.u)); }); mk = Math.max(mk, 0.01); var ss = semua ? s : s.slice(0, 4).concat(s.length > 7 ? s.slice(-3) : s.slice(4, 7));
    h += '<section><div class="judulbaris"><h3>' + T('Kekuatan sektor') + '</h3>' + (s.length > 7 ? '<button type="button" class="semua" data-sektorsemua>' + (semua ? T('Ringkas') : T('Lihat semua') + '<small>' + s.length + '</small>') + '</button>' : '') + '</div><div class="sektor">' + ss.map(function (x) { var w = Math.abs(x.u) / mk * 50; return '<button type="button" data-sektor="' + x.k + '"><span>' + x.nm + '<small>' + x.n + '</small></span><i><u class="' + (x.u >= 0 ? 'n' : 't') + '" style="width:' + w.toFixed(1) + '%"></u></i><b class="' + BP.arah(x.u) + '">' + F.persenTanda(x.u) + '</b></button>'; }).join('') + '</div><p class="petunjuk">' + T('Gerak 24 jam koin yang tengah di tiap sektor. Ketuk untuk melihat koinnya.') + '</p></section>';
    if (f.atas.length + f.bawah.length) h += '<section><h3>' + T('Funding paling miring') + '</h3><div class="miring">' + [[f.atas, T('Long bayar'), T('long terlalu ramai')], [f.bawah, T('Short bayar'), T('short terlalu ramai')]].map(function (g) { return '<div class="kartu"><small>' + g[1] + '</small>' + (g[0].length ? g[0].map(function (r) { return '<button type="button" data-buka="' + esc(r.nama) + '.P">' + BP.koin(r.base, 'mini') + '<span><b>' + esc(r.base) + '</b><em class="' + BP.arah(r.fund) + '">' + F.persenTanda(r.fund, 3) + '</em></span></button>'; }).join('') : '<p class="nol">' + T('Tidak ada') + '</p>') + '</div>'; }).join('') + '</div><p class="petunjuk">' + T('Funding dibayar tiap beberapa jam oleh sisi yang ramai ke sisi yang sepi. Makin miring, makin mahal menahan posisi searah kerumunan.') + '</p></section>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; BP.muat(el, '.kisi b,.kisi small'); } var st = $('inStatus'); st.className = 'keadaan ' + (BP.nadi.live() ? 'live' : ''); st.textContent = BP.nadi.live() ? T('Live, {n} koin', { n: l ? l.m : 0 }) : T('Menyambung ke bursa');
  }
  function muat() {
    BP.muatPasar('futures', 6e4).then(gambar, gambar); BP.btc().then(function (b) { btc = b; gambar(); }, function () { }); KP.global().then(function (g) { G = g; gambar(); }, function () { gagalG = true; }); KP.takut().then(function (g) { FG = g; gambar(); }, function () { });
  }
  var ke = 0; BP.pada('nadi', function () { if (!tampil) return; if (++ke % 60 === 0) muat(); gambar(); }); BP.pada('logo', function () { if (tampil) { $('anIkhtisar')._h = null; gambar(); } });
  $('anIkhtisar').addEventListener('click', function (e) { var b = e.target.closest('[data-sektor]'); if (b) { BP.getar(); S.kat = b.dataset.sektor; S.daftar = 'futures'; if (S.urut === 'pantau') S.urut = 'ramai'; BP.simpanSetelan(); BP.segarkanPasar(); BP.ke('pasar'); root.scrollTo(0, 0); return; } if (e.target.closest('[data-sektorsemua]')) { semua = !semua; gambar(); } });
  root.BPIkhtisar = { tampil: function () { tampil = true; $('anIkhtisar')._h = null; BP.nadi.mulai('ikhtisar'); gambar(); muat(); }, stop: function () { tampil = false; BP.nadi.stop('ikhtisar'); }, vonis: vonis, sektor: sektor };
})(typeof self !== 'undefined' ? self : this);
