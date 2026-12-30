/* Evenkeel: pemantau latar belakang dan layar Sinyal. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, N = root.BPNarasi, IK = root.BPIkon, T = root.T, esc = BP.esc, jam = null;
  var BAWAAN = { aktif: false, daftar: [], ramai: 60, entry: true, zona: true, paus: true, posisi: true, kartu: true, alarm: true, semua: false, tenang: null, minPaus: 100000, maksHari: 0, langsung: 2, rem: 0, pos: {}, harga: [] };
  var P = BP.P = { atur: null, cek: 0, jalan: false, notif: true, baterai: true, merek: '', catatan: [], bunyi: {}, dekat: [], langsung: 0 };

  /* ---------- pengaturan, disimpan di Android dan disalin di halaman ---------- */
  function baca() {
    var o = null; if (BP.nyata) try { o = JSON.parse(Android.pantauBaca()); } catch (e) { }
    if (o && o.atur) { for (var k in o) P[k] = o[k]; } P.catatan = (P.catatan || []).filter(function (x) { return x.j !== 'entry' || x.st0 != null; }); var a = {}, s = P.atur && P.atur.ramai != null ? P.atur : BP.baca('atur', {}); for (k in BAWAAN) a[k] = s[k] === undefined ? BAWAAN[k] : s[k]; if (!Array.isArray(a.daftar)) a.daftar = []; if (!Array.isArray(a.harga)) a.harga = []; P.atur = a; return P;
  }
  BP.bacaPantau = baca;
  BP.atur = function (u, cek) { var k; for (k in u) P.atur[k] = u[k]; P.atur.pos = posisiFutures(); P.atur.bhs = T.kode; BP.simpan('atur', P.atur); if (BP.nyata) try { Android.pantauAtur(JSON.stringify(P.atur), !!cek); } catch (e) { } BP.panggil('atur'); };
  function posisiFutures() { var o = {}; BP.posisiSemua().forEach(function (x) { if (x.pasar === 'futures') o[x.nama] = x.pos; }); return o; }
  BP.pada('posisi', function () { BP.atur({}, true); if (BP.nyata && P.atur.kartu && !P.notif && Object.keys(P.atur.pos).length) try { Android.izin('notif'); } catch (e) { } });
  BP.dipantau = function () { return (P.atur && P.atur.daftar) || []; };
  BP.pantauPair = function (nama) {
    var d = BP.dipantau().slice(), i = d.indexOf(nama), m = BP.M.futures; BP.getar();
    if (i >= 0) { d.splice(i, 1); BP.atur({ daftar: d }); return BP.kabar(T('{a} tidak dipantau lagi', { a: nama })); }
    if (m && !BP.bisaDipantau(nama)) return BP.kabar(T('{a} tidak ada di futures {b}, jadi belum bisa dipantau', { a: nama, b: 'Binance, MEXC' })); if (d.length >= 20) return BP.kabar(T('Paling banyak 20 pair. Lepas satu dulu.'));
    d.push(nama); BP.atur({ daftar: d }, true); if (P.atur.aktif) BP.kabar(T('{a} dipantau: sinyal entry dan whale', { a: nama })); else BP.ajakPantau(nama);
  };

  /* ---------- menyalakan pemantau ---------- */
  BP.ajakPantau = function (nama) {
    var L = BP.lembar('<p>' + N.kal(nama ? T('{a} sudah masuk daftar.', { a: nama }) : '', T('Pemantau bekerja walau aplikasi ditutup dan hanya membaca data harga publik.')) + '</p><ul class="langkah"><li>' + IK('zona') + '<span><b>' + T('Zona entry') + '</b>' + T('Kabar siap-siap begitu harga masuk zona long atau short yang lolos saringan, dari {n} pair teramai.', { n: P.atur.ramai || 60 }) + '</span></li><li>' + IK('entry') + '<span><b>' + T('Sinyal entry') + '</b>' + T('Kabar kedua begitu candle 1 jam mengonfirmasinya.') + '</span></li><li>' + IK('putar') + '<span><b>' + T('Geser stop dan keluar') + '</b>' + T('Setiap sinyal dikawal sampai selesai.') + '</span></li><li>' + IK('paus') + '<span><b>' + T('Whale alert') + '</b>' + T('Lonjakan volume dan open interest di pair pilihanmu.') + '</span></li></ul><button type="button" class="tbl utama penuhLebar" data-nyala><span>' + T('Nyalakan pemantau') + '</span></button>', { judul: T('Sinyal datang sendiri') });
    L.onclick = function (e) { if (!e.target.closest('[data-nyala]')) return; BP.tutupLembar(); nyalakan(true); };
  };
  function nyalakan(y) {
    BP.getar(); BP.atur({ aktif: y }, y); if (!BP.nyata) BP.kabar(y ? T('Pemantau hanya berjalan di aplikasi Android') : T('Pemantau dimatikan')); else { if (y && !P.notif) izin('notif'); else if (y && !P.baterai) izin('baterai'); BP.kabar(y ? T('Pemantau menyala') : T('Pemantau dimatikan')); } setTimeout(segar, 600);
  }
  BP.nyalakan = nyalakan;
  function izin(j) { try { if (BP.nyata) Android.izin(j); } catch (e) { } } BP.izin = izin;
  root.BPizin = function () { var lama = P.notif; segar(); if (P.atur.aktif && !lama && P.notif && !P.baterai) izin('baterai'); };

  /* ---------- layar ---------- */
  var TAB = [['semua', T('Semua')], ['entry', T('Entry')], ['paus', T('Whale')], ['posisi', T('Posisi')]];
  function cocok(o, t) { return t === 'semua' || (t === 'entry' ? o.j === 'entry' || o.j === 'kelola' || o.j === 'zona' : t === 'posisi' ? o.j === 'posisi' || o.j === 'harga' : o.j === t); }
  function baru() { return P.catatan.filter(function (o) { return o.t > S.dibaca; }).length; }
  function lencana() { var n = baru(), el = document.querySelector('.lencana'); el.hidden = !n || BP.layar === 'sinyal'; el.textContent = n > 99 ? '99+' : n; }
  function segar() { baca(); lencana(); if (BP.layar === 'sinyal') gambar(); BP.panggil('pantau'); }
  BP.segarPantau = segar;

  function hasilKini(o) { // hasil berjalan memakai harga terbaru yang ada di layar
    var p = BP.hargaPair(o.pair), R = Math.abs(o.p - (o.st0 || o.st)); return o.status === 'jalan' && p && R ? o.s * (p - o.p) / R : o.r;
  }
  function rTeks(r) { return r == null ? '' : (r > 0.004 ? '+' : r < -0.004 ? '−' : '') + Math.abs(r).toFixed(1) + 'R'; }
  function kartuEntry(o) {
    var r = hasilKini(o), jl = o.status === 'jalan', geser = o.st0 != null && o.st !== o.st0, h = function (x) { return F.harga(x, o.dec); }, b = o.pair.replace(/(USDT|USDC)$/, ''), q = { a: '<b>' + h(o.p) + '</b>', b: '<b>' + h(jl ? o.st : o.keluar != null ? o.keluar : o.st) + '</b>' };
    return '<button type="button" class="sn' + (o.status === 'untung' ? ' t-target' : o.status === 'rugi' ? ' t-stop' : '') + '" data-buka="' + esc(o.pair) + '.P" data-panel-awal="rencana">' + BP.koin(b, 'besar') + '<span class="jd"><b>' + esc(b) + '</b><small>' + BP.lalu(o.t) + '</small></span><span class="kn2 ' + (r == null ? '' : BP.arah(r)) + '">' + rTeks(r) + '</span><span class="is">' + (jl ? geser ? T('Entry {a}, stop digeser ke {b}', q) : T('Entry {a}, stop {b}', q) : T('Entry {a}, keluar {b}', q)) + '</span><span class="st2"><i class="lbl ' + (o.s > 0 ? 'l' : 's') + '" style="font-style:normal">' + IK(o.s > 0 ? 'naik' : 'turun') + (o.s > 0 ? 'Long' : 'Short') + '</i>' + (o.mutu ? '<i class="lbl' + (o.mutu === 'lemah' || o.mutu === 'jangan' ? ' k' : '') + '" style="font-style:normal">' + N.MUTU(o.mutu) + '</i>' : '') + '<span>' + (jl ? T('Masih jalan') : o.status === 'untung' ? T('Selesai untung') : T('Kena stop')) + '</span></span></button>';
  }
  var JN = { kelola: ['putar', ''], zona: ['zona', 'k'], paus: ['paus', 'p'], posisi: ['posisi', 'u'], harga: ['alarm', 'u'] };
  function kartuLain(o) {
    var b = o.pair.replace(/(USDT|USDC)$/, ''), n = JN[o.j] || JN.kelola, jd = o.judul.replace(o.pair + '.P', b);
    return '<button type="button" class="sn" data-buka="' + esc(o.pair) + '.P" data-panel-awal="' + (o.j === 'paus' ? 'whale' : o.j === 'posisi' ? 'posisi' : o.j === 'harga' ? 'ikhtisar' : 'rencana') + '">' + BP.koin(b, 'besar') + '<span class="jd" style="white-space:normal;grid-column:2/-1"><b>' + esc(jd) + '</b><small>' + BP.lalu(o.t) + '</small></span><span class="is">' + esc(o.isi) + '</span><span class="st2"><i class="lbl ' + (o.nada === 'bahaya' ? 's' : n[1]) + '" style="font-style:normal">' + IK(o.nada === 'bahaya' ? 'awas' : n[0]) + { kelola: T('Lanjutan sinyal'), zona: T('Zona entry'), paus: T('Whale'), posisi: T('Posisi kamu'), harga: T('Alarm harga') }[o.j] + '</i><span>' + F.jam(o.t) + '</span></span></button>';
  }
  function rapor() { // semua sinyal yang pernah dikirim ke HP ini, dihitung tanpa pilih-pilih
    var a = P.catatan.filter(function (o) { return o.j === 'entry' && o.status !== 'jalan' && o.r != null; }), n = a.length, r = 0, u = 0; a.forEach(function (o) { r += o.r; if (o.r > 0) u++; }); return { n: n, r: r, untung: u, uang: r * S.modal * S.risiko / 100 };
  }
  BP.rapor = rapor;
  function kartuPantau() {
    var a = P.atur, h = '', j = a.daftar.length, rem = a.rem > BP.kini();
    h += '<div class="kartu pk"><span><b>' + (a.aktif ? T('Pemantau menyala') : T('Pemantau mati')) + '</b><small>' + (a.aktif ? [P.cek ? T('Dicek {j}', { j: F.jam(P.cek) }) : '', j ? T('{n} pair pilihan', { n: j }) : '', a.ramai ? T('{n} pair teramai', { n: a.ramai }) : '', P.langsung ? T('{n} live', { n: P.langsung }) : ''].filter(Boolean).join(', ') : T('Nyalakan supaya sinyal dan whale masuk tanpa membuka aplikasi')) + '</small></span><button type="button" class="sakelar" role="switch" aria-checked="' + a.aktif + '" aria-label="' + T('Pemantau latar belakang') + '" data-pn="nyala"></button></div>';
    if (rem) h += '<div class="kartu pk kurang">' + IK('awas') + '<span><b>' + T('Rem rugi aktif sampai {j}', { j: F.jam(a.rem) }) + '</b><small>' + T('Kerugian hari ini mencapai batas. Sinyal entry ditahan supaya kamu tidak membalas loss.') + '</small></span><button type="button" class="tbl kecilan" data-pn="lepasrem">' + T('Lepas') + '</button></div>';
    if (a.aktif && BP.nyata && !P.notif) h += '<div class="kartu pk kurang">' + IK('awas') + '<span><b>' + T('Notifikasi belum diizinkan') + '</b><small>' + T('Sinyal tetap dicatat di sini, tapi HP tidak berbunyi') + '</small></span><button type="button" class="tbl kecilan" data-pn="notif">' + T('Izinkan') + '</button></div>';
    else if (a.aktif && BP.nyata && !P.baterai) h += '<div class="kartu pk kurang">' + IK('baterai') + '<span><b>' + T('Penghemat baterai masih aktif') + '</b><small>' + T('Android bisa menunda pengecekan sampai belasan menit') + '</small></span><button type="button" class="tbl kecilan" data-pn="baterai">' + T('Atur') + '</button></div>';
    return h;
  }
  /* zona yang lolos saringan dan belum disentuh, dari yang paling dekat */
  var semuaDekat = false;
  function dekatZona() {
    var a = (P.dekat || []).map(function (o) { var p = BP.hargaPair(o.pair) || o.kini || o.harga, d = o.sisi, j = d > 0 ? (p - o.hi) / p : (o.lo - p) / p, dalam = p >= o.lo && p <= o.hi; return { o: o, p: p, j: dalam ? 0 : j, dalam: dalam, lewat: !dalam && j < 0 }; }).filter(function (x) { return !x.lewat && x.j < 0.12; }).sort(function (x, y) { return x.j - y.j; }); if (!a.length) return '';
    return '<div class="judulbaris jb2"><h3>' + T('Dekat zona entry') + '</h3>' + (a.length > 4 ? '<button type="button" class="semua" data-pn="semuadekat">' + (semuaDekat ? T('Ringkas') : T('Semua') + '<small>' + a.length + '</small>') + '</button>' : '') + '</div>' + a.slice(0, semuaDekat ? 40 : 4).map(function (x) { var o = x.o, b = o.pair.replace(/(USDT|USDC)$/, ''), L = o.sisi > 0; return '<button type="button" class="sn dz" data-buka="' + esc(o.pair) + '.P" data-panel-awal="rencana">' + BP.koin(b, 'besar') + '<span class="jd"><b>' + esc(b) + '</b><i class="lbl ' + (L ? 'l' : 's') + '" style="font-style:normal">' + IK(L ? 'naik' : 'turun') + (L ? 'Long' : 'Short') + '</i></span><span class="kn2' + (x.dalam ? ' awas' : '') + '">' + (x.dalam ? T('di zona') : F.persen(x.j)) + '</span><span class="is">' + T('Zona {z}, stop {s}. {m}', { z: F.zona({ lo: o.lo, hi: o.hi }, o.dec), s: F.harga(o.stK, o.dec), m: o.mutu === 'kuat' ? T('Mutu kuat.') : T('Mutu cukup.') }) + '</span></button>'; }).join('') + '<p class="petunjuk" style="padding:4px var(--tepi) 0">' + T('Belum entry. Tunggu candle 1 jam tutup keluar dari zona searah tren, notifikasinya menyusul.') + '</p>';
  }
  function gambar() {
    var t = S.kabar, a = P.catatan.filter(function (o) { return cocok(o, t); }), jl = a.filter(function (o) { return o.j === 'entry' && o.status === 'jalan'; }), ln = a.filter(function (o) { return !(o.j === 'entry' && o.status === 'jalan'); }).slice(-60).reverse(), h = '', r = rapor(), k = kartuPantau();
    if ($('pantauKartu')._h !== k) { $('pantauKartu')._h = k; $('pantauKartu').innerHTML = k; }
    if (t === 'semua' || t === 'entry') h += '<div style="padding:10px var(--tepi) 0"><button type="button" class="kartu pk" data-pn="rapor" style="width:100%;text-align:left"><span><b>' + (r.n ? T('Rapor {n} sinyal:', { n: r.n }) + ' <span class="' + BP.arah(r.r) + '" style="display:inline">' + rTeks(r.r) + '</span>' : T('Mode simulasi')) + '</b><small>' + (r.n ? T('{u} untung. Setara {a} USDT dengan risiko {p}% dari modal {m}', { u: r.untung, a: F.uangTanda(r.uang), p: S.risiko, m: F.uang(S.modal) }) : T('Semua sinyal dicatat hasilnya otomatis. Lihat dulu sebelum memakai uang')) + '</small></span><i style="font-style:normal;color:var(--t3);font-size:15px">' + IK('kanan') + '</i></button></div>';
    if (t === 'semua' || t === 'entry') h += dekatZona(); if (t === 'semua' || t === 'posisi') { var al = root.BPAlarm.semua(); if (al.length) h += '<h3>' + T('Alarm harga') + '</h3><div class="daftarS" style="margin:6px var(--tepi) 0">' + al.map(function (o) { return root.BPAlarm.baris(o, true); }).join('') + '</div>'; }
    if (jl.length) h += '<h3>' + T('Sedang jalan') + '</h3>' + jl.reverse().map(kartuEntry).join('');
    if (ln.length) h += '<h3>' + T('Terbaru') + '</h3>' + ln.map(function (o) { return o.j === 'entry' ? kartuEntry(o) : kartuLain(o); }).join('');
    if (!a.length) h += '<div class="kosong"><b>' + { semua: T('Belum ada kabar'), entry: T('Belum ada sinyal entry'), paus: T('Belum ada whale alert'), posisi: T('Belum ada kabar posisi') }[t] + '</b>' + { semua: '', entry: T('Sinyal dicek setiap candle 1 jam tutup. Yang tidak lolos saringan tidak dikirim, jadi bisa saja sehari tidak ada.'), paus: T('Muncul saat volume 1 menit di pair pilihanmu melonjak 10x, atau open interest berubah tajam di pair mana pun.'), posisi: T('Peringatan likuidasi, SL, TP, dan tren berbalik untuk posisi yang kamu catat, juga alarm harga.') }[t] + (P.atur.aktif ? (t === 'semua' ? T('Pengecekan sinyal berikutnya pukul {j}.', { j: F.jam(Math.floor(BP.kini() / 3600) * 3600 + 3600) }) : '') : '<br><button type="button" class="tbl utama" data-pn="ajak"><span>' + T('Nyalakan pemantau') + '</span></button>') + '</div>';
    if ($('sinyalIsi')._h !== h) { $('sinyalIsi')._h = h; $('sinyalIsi').innerHTML = h; }
  }
  $('L-sinyal').addEventListener('click', function (e) {
    var b = e.target.closest('[data-hapusalarm]'); if (b) { root.BPAlarm.hapus(b.dataset.hapusalarm); return gambar(); } b = e.target.closest('[data-pn]'); if (!b) return; var k = b.dataset.pn;
    if (k === 'nyala') { if (P.atur.aktif) nyalakan(false); else BP.ajakPantau(); } if (k === 'ajak') BP.ajakPantau(); if (k === 'semuadekat') { semuaDekat = !semuaDekat; gambar(); } if (k === 'notif' || k === 'baterai') izin(k); if (k === 'rapor') bukaRapor();
    if (k === 'lepasrem') BP.lembar('<p>' + T('Rem ini dipasang karena kerugian yang kamu catat hari ini sudah mencapai batas. Setelah rugi besar, posisi berikutnya paling sering dibuka terburu-buru.') + '</p><div class="dua-tombol" style="margin-top:16px"><button type="button" class="tbl" data-lepas>' + T('Lepas rem') + '</button><button type="button" class="tbl utama" data-l="tutup"><span>' + T('Tetap istirahat') + '</span></button></div>', { judul: T('Lepas rem rugi?') }).onclick = function (x) { if (x.target.closest('[data-lepas]')) { BP.atur({ rem: 0 }); BP.tutupLembar(); segar(); } };
  });
  function bukaRapor() {
    var r = rapor(), u = N.UJI, p = u.porto, tr = 1 - Math.pow(1 - S.risiko / 100, p.turun); function b(n, v, w, k) { return '<div class="st"><span>' + n + (k ? '<small>' + k + '</small>' : '') + '</span><span class="nl ' + (w || '') + '">' + v + '</span></div>'; }
    BP.lembar('<div class="grup"><h2>' + T('Sinyal di HP ini') + '</h2><div class="daftarS">' + (r.n ? b(T('Selesai'), r.n) + b(T('Untung'), r.untung + ' (' + Math.round(r.untung / r.n * 100) + '%)') + b(T('Jumlah hasil'), rTeks(r.r), BP.arah(r.r)) + b(T('Setara uang'), F.uangTanda(r.uang) + ' USDT', BP.arah(r.uang)) : '<div class="st"><span>' + T('Belum ada sinyal yang selesai') + '<small>' + T('Tunggu minimal 30 sinyal sebelum menilai. Di bawah itu hasilnya masih kebetulan.') + '</small></span></div>') + '</div></div>' +
      '<div class="grup"><h2>' + T('Yang bisa diharapkan, dari simulasi {a}–{b}', { a: p.dari, b: p.sampai }) + '</h2><div class="daftarS">' + b(T('Sinyal yang untung'), p.untung + '%') + b(T('Rata-rata per sinyal'), F.rTanda(p.rata), 'naik') + b(T('Rugi beruntun terpanjang'), p.beruntun + 'x') + b(T('Penurunan terdalam'), p.turun + 'R', 'turun') + b(T('Penurunan itu dalam modal'), '−' + F.persen(tr, 0), 'turun', T('Dengan risiko {p}% per sinyal', { p: S.risiko })) + b(T('{n} hari terakhir', { n: u.akhir.hari }), rTeks(u.akhir.r), BP.arah(u.akhir.r), T('{n} sinyal dari {k} koin besar, {u}% untung', { n: u.akhir.n, k: u.akhir.koin, u: u.akhir.untung })) + '</div><p>' +
      N.kal(T('{k} koin futures, {n} sinyal, sudah dipotong fee 0.05% tiap sisi, belum termasuk funding dan selisih harga. Hasil nyata biasanya lebih rendah.', { k: p.koin, n: F.jumlah(p.n) }), T('Di {k} koin yang disimpan sampai akhir, rata-ratanya {a} per sinyal, sedangkan aturan lama {b}.', { k: u.bukti.koin, a: F.rTanda(u.bukti.baru.rata), b: F.rTanda(u.bukti.lama.rata) }), T('Unggulnya tipis dan baru terasa dalam jangka panjang: bisa rugi berbulan-bulan dulu.')) + '</p></div>', { judul: T('Rapor sinyal') });
  }
  BP.pada('masuk', function (n) { if (n !== 'sinyal') return; if (!$('tabSinyal').firstChild) BP.tabTeks('tabSinyal', TAB, S.kabar, function (t) { S.kabar = t; BP.simpanSetelan(); gambar(); }); segar(); S.dibaca = BP.kini(); BP.simpanSetelan(); lencana(); BP.muatPasar('futures', 6e4).then(gambar, function () { }); });
  BP.pada('keluar', function (n) { if (n === 'sinyal') { S.dibaca = BP.kini(); BP.simpanSetelan(); lencana(); } });
  BP.pada('bangun', segar); BP.pada('logo', function () { if (BP.layar === 'sinyal') { $('sinyalIsi')._h = null; gambar(); } });
  jam = setInterval(function () { if (!document.hidden) segar(); }, 15000);
})(typeof self !== 'undefined' ? self : this);
