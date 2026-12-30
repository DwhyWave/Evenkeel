/* Evenkeel: tab Whale di dalam pair. Order besar pair ini, digabung live dari semua bursa. */
(function (root) {
  'use strict';
  var BP = root.BP, $ = BP.$, F = root.BPFmt, N = root.BPNarasi, IK = root.BPIkon, T = root.T, R = root.BPArus, arus = null, W = null, jam = null;
  function koin(A) { return R.urai(A.pair.base)[0]; }
  function pasang(b) { // bursa baru ikut begitu datanya diketahui
    var A = BP.A(), h = A && A.lain && A.lain[b]; if (!arus || !h || arus.st[b]) return; W.awal[b] = W.akhir[b] || 0;
    if (!A.spot && R.NAMA.indexOf(b) >= 0) arus.pasang(b, [[h.simbol, h.info.kontrak || 1, h.kali, koin(A)]]); else arus.pasangTx(b, A.pasar, h, koin(A));
  }
  function mulai() {
    var A = BP.A(); if (!A || arus || BP.layar !== 'pair' || BP.panelKini() !== 'whale' || document.hidden) return;
    if (!W || W.nama !== A.nama) W = { nama: A.nama, d: [], lq: [], awal: {}, akhir: {}, dari: null }; var w = W;
    arus = new R.Arus({ status: function (b, s) { if (s === 'putus') w.awal[b] = w.akhir[b] || 0; gambar(); }, likuidasi: function (l) { if (w !== W || l.c !== koin(A)) return; w.lq.push(l); if (w.lq.length > 500) w.lq.shift(); gambar(); },
      transaksi: function (l, baru) { if (w !== W || l.t <= (w.awal[l.b] || 0)) return; if (baru) { w.d.push(l); if (w.d.length > 9000) w.d.splice(0, 1000); if (w.dari == null || l.t < w.dari) w.dari = l.t; } if (!(w.akhir[l.b] > l.t)) w.akhir[l.b] = l.t; gambar(); } }); // transaksi lama yang dikirim ulang bursa saat menyambung lagi tidak dihitung dua kali
    Object.keys(A.lain || {}).forEach(pasang); clearInterval(jam); jam = setInterval(gambar, 5000); gambar();
  }
  function stop() { if (arus) arus.stop(); arus = null; clearInterval(jam); }
  var tunda = null; function gambar() { if (tunda) return; tunda = setTimeout(function () { tunda = null; lukis(); }, 300); }
  function wkt(t) { var d = new Date(t); return F.jam(t / 1000) + ':' + ('0' + d.getSeconds()).slice(-2); }
  function lukis() {
    var A = BP.A(), el = $('paus'); if (!A || !W || W.nama !== A.nama || BP.panelKini() !== 'whale') return;
    var kini = Date.now(), awal = Math.max(Math.min(W.dari || kini, kini), kini - 9e5), vol = 0, k; for (k in A.lain) vol += A.lain[k].info.vol24 || 0; var B = R.batas(vol || A.info.vol24), b = 0, s = 0, nb = 0, ns = 0, ll = 0, ls = 0, d = W.d.filter(function (x) { return x.t >= awal; });
    d.forEach(function (x) { if (x.q >= B) { if (x.s > 0) { b += x.q; nb++; } else { s += x.q; ns++; } } }); var lq = W.lq.filter(function (x) { return x.t >= awal; }); lq.forEach(function (x) { if (x.s < 0) ll += x.q; else ls += x.q; });
    // daftar tidak pernah kosong: kalau order besar belum cukup, yang tampil 25 order terbesar dalam rekaman
    var q = d.map(function (x) { return x.q; }).sort(function (x, y) { return y - x; }), am = Math.min(B / 5, q.length ? q[Math.min(24, q.length - 1)] : B / 5), mn = Math.max(1, Math.round((kini - awal) / 60000)), tot = b + s, y = BP.dipantau().indexOf(A.pair.nama) >= 0;
    var lv = d.filter(function (x) { return x.q >= am; }).concat(lq.filter(function (x) { return x.q >= Math.min(am, 1000); })).sort(function (x, z) { return z.t - x.t; }).slice(0, 40), maks = lv.reduce(function (m, x) { return Math.max(m, x.q); }, B);
    var arti = !tot ? T('Belum ada whale dalam {n} menit terakhir. Yang tampil di bawah order terbesar sejauh ini.', { n: mn }) : N.kal(Math.abs(b - s) / tot < 0.2 ? T('Order besar dari dua sisi seimbang.') : b > s ? T('Order besar lebih banyak dari sisi beli.') : T('Order besar lebih banyak dari sisi jual.'), T('Ini info arus transaksi, belum terbukti sebagai sinyal masuk.'));
    var ats = '<div class="kartu neraca"><div class="atas2"><div><small>' + T('Beli besar, {n} order', { n: nb }) + '</small><b class="naik">' + F.ringkas(b) + '</b></div><div><small>' + T('Jual besar, {n} order', { n: ns }) + '</small><b class="turun">' + F.ringkas(s) + '</b></div></div><div class="dua" role="img" aria-label="' + (tot ? Math.round(b / tot * 100) : 50) + '% ' + T('Beli') + '"><i style="width:' + (tot ? b / tot * 100 : 50).toFixed(0) + '%' + (tot ? '' : ';opacity:.3') + '"></i><i' + (tot ? '' : ' style="opacity:.3"') + '></i></div><p>' + arti + '</p>' + (ll + ls > 0 ? '<p class="lik">' + T('Likuidasi: long {a}, short {b}.', { a: '<b class="turun">' + F.ringkas(ll) + '</b>', b: '<b class="naik">' + F.ringkas(ls) + '</b>' }) + '</p>' : '') + '</div>';
    var li = lv.map(function (x) { var P = x.q >= B, br = !x.lihat && kini - x.t < 2500; return '<li class="' + (x.s > 0 ? '' : 'j') + (P ? ' besar' : '') + (x.liq ? ' lk' : '') + (br ? ' baru' : '') + '" style="--w:' + Math.min(1, x.q / maks).toFixed(3) + '"><span class="sd"><b>' + (x.liq ? (x.s > 0 ? T('Short dilikuidasi') : T('Long dilikuidasi')) : x.s > 0 ? T('Beli') : T('Jual')) + '</b><small>' + BP.esc(x.b) + '</small></span><span class="q">' + (P && !x.liq ? '<span class="tandaPaus" role="img" aria-label="Whale">' + IK('paus') + '</span>' : '') + F.uang(x.q) + '</span><span class="hrg">' + N.hp(x.p) + '<small>' + wkt(x.t) + '</small></span></li>'; }).join(''); lv.forEach(function (x) { x.lihat = 1; });
    var st = arus ? arus.st : {}, sem = Object.keys(st), hd = sem.filter(function (b) { return st[b] === 'live'; }).length, pts = sem.length && sem.every(function (b) { return st[b] === 'putus'; });
    el.innerHTML = '<div class="judulbaris"><h3>' + T('Order besar') + '</h3><span class="keadaan ' + (hd ? 'live' : pts ? 'putus' : '') + '">' + (hd ? T('Live, {a} dari {n} bursa', { a: hd, n: sem.length }) : pts ? T('Tidak ada bursa yang tersambung') : T('Menyambung ke bursa')) + '</span></div><p class="kecil" style="margin:2px 0 12px">' + T('Whale berarti satu order mulai {a} USDT, disesuaikan dengan ramainya pair ini di semua bursa. Rekaman {n} menit terakhir.', { a: F.uang(B), n: mn }) + '</p>' + ats +
      '<div class="pk kartu" style="margin-top:10px"><span><b>' + T('Kabari dari latar belakang') + '</b><small>' + T('Notifikasi saat volume 1 menit melonjak 10x di {a}', { a: BP.esc(A.pair.base) }) + '</small></span><button type="button" class="sakelar" role="switch" aria-checked="' + y + '" aria-label="' + T('Kabari dari latar belakang') + '" data-pantau-ini="1"></button></div>' +
      (li ? '<ul class="order">' + li + '</ul>' : '<div class="kosong"><b>' + T('Menunggu order') + '</b>' + T('Order di {a} muncul di sini begitu terjadi.', { a: BP.esc(A.pair.base) }) + '</div>');
  }
  $('paus').addEventListener('click', function (e) { if (e.target.closest('[data-pantau-ini]')) { BP.pantauPair(BP.A().pair.nama); lukis(); } });
  BP.pada('panel', function (n) { if (n === 'whale') mulai(); else stop(); }); BP.pada('lepas', stop); BP.pada('atur', lukis); BP.pada('lain', function (b) { pasang(b); gambar(); });
  BP.pada('masuk', function (n) { if (n === 'pair') mulai(); });
  root.BPujiPaus = { W: function () { return W; }, arus: function () { return arus; } };
})(typeof self !== 'undefined' ? self : this);
