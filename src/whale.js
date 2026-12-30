/* Evenkeel: layar Whale. Order besar dan likuidasi semua koin, live dari banyak bursa sekaligus. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, X = root.BPFeed, IK = root.BPIkon, T = root.T, R = root.BPArus, esc = BP.esc;
  var D = [], LQ = [], arus = null, jenis = 'semua', antre = [], ubah = [], jam = null, jamS = null, no = 0, koin = [], henti = 0, gagal = {}, siap = {}, MAKS = 300, TAMPIL = 70;
  var JENIS = [['semua', T('Semua')], ['beli', T('Beli')], ['jual', T('Jual')], ['likuidasi', T('Likuidasi')]];
  if (!S.wMati) S.wMati = {}; if (S.wKoin == null) S.wKoin = 30; if (S.wMin == null) S.wMin = 0;
  function aktif() { return R.NAMA.filter(function (b) { return !S.wMati[b]; }); }

  /* ---------- koin yang dipantau ---------- */
  function kripto(c) { var m = BP.M.futures, r = m && m.peta[c + 'USDT']; return r ? !r.lain : !X.bukanKripto(c); } // saham, emas, dan indeks tidak ikut
  function pilihKoin() {
    var a = {}, b, c; for (b in R.PETA) if (!S.wMati[b]) for (c in R.PETA[b]) a[c] = 1;
    a = Object.keys(a).filter(kripto).map(function (c) { return [c, R.volume(c)]; }).sort(function (x, y) { return y[1] - x[1]; }); return (S.wKoin ? a.slice(0, S.wKoin) : a.filter(function (x) { return x[1] >= 1e6; })).map(function (x) { return x[0]; });
  }
  function pasang(b) { var m = R.PETA[b]; if (!arus || !m || siap[b] || S.wMati[b]) return; siap[b] = 1; arus.pasang(b, koin.filter(function (c) { return m[c]; }).map(function (c) { return [m[c][0], m[c][1], m[c][2], c]; })); }

  function mulai() {
    if (arus || BP.layar !== 'whale' || document.hidden) return; var n = ++no, a = aktif(), sisa = a.length, sudah = false; clearTimeout(jamS); siap = {}; gagal = {};
    if (henti && Date.now() - henti > 20000 && D.length) { D.unshift({ jeda: 1, a: henti, z: Date.now() }); lukis(); }
    arus = new R.Arus({ semua: true, status: function () { kepala(); }, transaksi: function (l) { if (n !== no) return; if (l.el) { if (!l.kotor) { l.kotor = 1; ubah.push(l); } return; } if (l.masuk) return; if (!l.b0) l.b0 = R.batas(R.volume(l.c)); if (l.q >= (S.wMin || l.b0)) tambah(l, D); }, likuidasi: function (l) { if (n !== no || l.q < 1000 || !kripto(l.c)) return; l.b0 = R.batas(R.volume(l.c) || 2e7); tambah(l, LQ); if (l.q >= (S.wMin || l.b0)) D.unshift(l); } });
    function mulaiKoin() { if (sudah || n !== no || !arus) return; koin = pilihKoin(); if (!koin.length) return; sudah = true; a.forEach(pasang); kepala(); }
    BP.muatPasar('futures', 6e5).catch(function () { }).then(function () { a.forEach(function (b) { R.peta(b).catch(function () { gagal[b] = 1; }).then(function () { sisa--; if (n !== no || !arus) return; if (sudah) pasang(b); else if (!sisa) mulaiKoin(); kepala(); }); }); setTimeout(mulaiKoin, 2500); });
    jamS = setInterval(kepala, 1000); kepala();
  }
  function stop() { if (!arus) return; arus.stop(); S.wData = Math.round((S.wData || 0) + arus.bita); BP.simpanSetelan(); arus = null; no++; henti = Date.now(); clearInterval(jamS); }
  function tambah(l, ke) { l.masuk = 1; ke.unshift(l); if (ke.length > MAKS) ke.pop(); antre.push(l); if (!jam) jam = setTimeout(kuras, 260); }

  /* ---------- daftar ---------- */
  function cocok(l) { if (l.jeda) return jenis !== 'likuidasi'; if (jenis === 'likuidasi') return !!l.liq; if (jenis === 'semua') return !l.liq || l.q >= (S.wMin || l.b0); return !l.liq && l.s === (jenis === 'beli' ? 1 : -1); }
  function wkt(t) { var d = new Date(t); return F.jam(t / 1000) + ':' + ('0' + d.getSeconds()).slice(-2); }
  function brs(l) {
    var el = document.createElement('button'), b = l.s > 0; el.type = 'button'; l.el = el;
    if (l.jeda) { el.className = 'wh jeda'; el.disabled = true; el.textContent = T('Berhenti merekam {n} menit', { n: Math.max(1, Math.round((l.z - l.a) / 60000)) }); return el; }
    el.className = 'wh' + (l.liq ? ' lk' : '') + (b ? '' : ' j'); el.dataset.buka = l.c + 'USDT.P'; el.dataset.panelAwal = 'whale';
    el.innerHTML = BP.koin(l.c) + '<span class="id"><span class="a"><b>' + esc(l.c) + '</b><i>' + (l.liq ? (b ? T('Short dilikuidasi') : T('Long dilikuidasi')) : b ? T('Beli') : T('Jual')) + '</i></span><small>' + esc(l.b) + ', ' + F.harga(l.p) + '</small></span><span class="ka"><b></b><small>' + wkt(l.t) + '</small></span>'; nilai(l); return el;
  }
  function nilai(l) { var x = l.el.querySelector('.ka b'), y = l.q >= (l.b0 || 1e5) * 3; x.textContent = F.ringkas(l.q); l.el.classList.toggle('raksasa', y); l.kotor = 0; }
  function kuras() { // yang baru masuk disisipkan di atas; kalau daftar sedang digulir, ditahan dulu supaya tidak loncat
    jam = null; ubah.splice(0).forEach(function (l) { if (l.el) nilai(l); }); if (BP.layar !== 'whale') return; var ul = $('whaleDaftar'), a = antre.filter(cocok); if (!a.length) { antre = []; return ringkas(); }
    if (root.scrollY > 170) { $('whaleBaru').hidden = false; $('whaleBaru').textContent = T('{n} order baru', { n: a.length > 99 ? '99+' : a.length }); return ringkas(); }
    antre = []; if (!ul.querySelector('.wh')) ul.innerHTML = ''; a.sort(function (x, y) { return x.t - y.t; }).forEach(function (l) { var el = brs(l); el.classList.add('baru'); ul.insertBefore(el, ul.firstChild); }); while (ul.children.length > TAMPIL) ul.removeChild(ul.lastChild); ringkas();
  }
  function lukis() { // gambar ulang seluruh daftar, dipakai saat ganti saringan
    antre = []; $('whaleBaru').hidden = true; var ul = $('whaleDaftar'), a = (jenis === 'likuidasi' ? LQ : D).filter(cocok).filter(function (l) { return l.jeda || l.liq || l.q >= (S.wMin || l.b0); }).slice(0, TAMPIL); ul.innerHTML = '';
    a.forEach(function (l) { ul.appendChild(brs(l)); }); if (!a.length) kosong(); ringkas();
  }
  function kosong() {
    var hidup = arus && Object.keys(arus.st).some(function (b) { return arus.st[b] === 'live'; }), mati = arus && aktif().every(function (b) { return gagal[b] || arus.st[b] === 'putus'; }), k = mati ? 'm' : hidup ? 'h' : 's', ul = $('whaleDaftar'); if (ul.querySelector('.wh') || ul._k === k + jenis && ul.firstChild) return; ul._k = k + jenis;
    ul.innerHTML = '<div class="kosong"><b>' + (mati ? T('Tidak ada bursa yang tersambung') : hidup ? T('Menunggu order besar') : T('Menyambung ke bursa')) + '</b>' + (mati ? T('Cek koneksi internet. Kalau situs lain terbuka normal, operatormu mungkin memblokir bursa ini.') : jenis === 'likuidasi' ? T('Posisi yang ditutup paksa bursa muncul di sini begitu terjadi, mulai {a} USDT.', { a: F.uang(1000) }) : T('Order besar muncul di sini begitu terjadi. Batasnya disesuaikan dengan ramainya tiap koin.')) + '</div>';
  }

  /* ---------- kepala dan ringkasan ---------- */
  function kepala() {
    if (BP.layar !== 'whale') return; var a = aktif(), n = arus ? a.filter(function (b) { return arus.st[b] === 'live'; }).length : 0, el = $('whaleStatus'), sambung = arus && a.some(function (b) { return !gagal[b] && arus.st[b] !== 'putus' && arus.st[b] !== 'live' && arus.st[b] !== 'kosong'; });
    el.className = 'keadaan ' + (n ? 'live' : sambung ? '' : 'putus'); el.textContent = n ? T('Live, {a} dari {n} bursa', { a: n, n: a.length }) : sambung ? T('Menyambung ke {n} bursa', { n: a.length }) : T('Tidak ada bursa yang tersambung');
    $('whaleData').textContent = arus && arus.bita > 5e4 ? T('data {a}', { a: F.data(arus.bita) }) : ''; kosong();
  }
  function ringkas() {
    var kini = Date.now(), awal = kini - 9e5, b = 0, s = 0, nb = 0, ns = 0, K = {}, d = D.filter(function (l) { return !l.jeda && !l.liq && l.t >= awal && l.q >= (S.wMin || l.b0); }), ll = 0, ls = 0;
    d.forEach(function (l) { if (l.s > 0) { b += l.q; nb++; } else { s += l.q; ns++; } K[l.c] = (K[l.c] || 0) + l.s * l.q; }); LQ.forEach(function (l) { if (l.t >= awal) { if (l.s < 0) ll += l.q; else ls += l.q; } });
    var tot = b + s, k = Object.keys(K).sort(function (x, y) { return K[y] - K[x]; }), up = k.filter(function (c) { return K[c] > 0; }).slice(0, 3), dn = k.filter(function (c) { return K[c] < 0; }).reverse().slice(0, 3), t = [];
    if (up.length) t.push(T('Paling banyak dibeli: {a}.', { a: up.join(', ') })); if (dn.length) t.push(T('Paling banyak dijual: {a}.', { a: dn.join(', ') }));
    var h = '<div class="atas2"><div><small>' + T('Beli besar, {n} order', { n: nb }) + '</small><b class="naik">' + F.ringkas(b) + '</b></div><div><small>' + T('Jual besar, {n} order', { n: ns }) + '</small><b class="turun">' + F.ringkas(s) + '</b></div></div><div class="dua" role="img" aria-label="' + (tot ? Math.round(b / tot * 100) : 50) + '% ' + T('Beli') + '"><i style="width:' + (tot ? b / tot * 100 : 50).toFixed(0) + '%' + (tot ? '' : ';opacity:.3') + '"></i><i' + (tot ? '' : ' style="opacity:.3"') + '></i></div><p>' + (t.length ? root.BPNarasi.kal.apply(null, t) : T('Rekaman 15 menit terakhir, dari semua koin yang dipantau.')) + '</p>' + (ll + ls > 0 ? '<p class="lik">' + T('Likuidasi: long {a}, short {b}.', { a: '<b class="turun">' + F.ringkas(ll) + '</b>', b: '<b class="naik">' + F.ringkas(ls) + '</b>' }) + '</p>' : '');
    var el = $('whaleRingkas'); if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  /* ---------- saringan ---------- */
  var MIN = [[0, T('Otomatis')], [5e4, ''], [1e5, ''], [25e4, ''], [5e5, ''], [1e6, '']];
  function rb(n) { return F.ringkas(n).replace(/\.0(?=\D|$)/, ''); }
  function saring() {
    function isi() {
      var per = arus ? arus.per : {}, st = arus ? arus.st : {}, NK = [[15, '15'], [30, '30'], [60, '60'], [0, T('Semua')]];
      return '<div class="grup"><h2>' + T('Nilai order mulai (USDT)') + '</h2><div class="pilihan">' + MIN.map(function (m) { return '<button type="button" role="radio" data-wmin="' + m[0] + '" aria-checked="' + (S.wMin === m[0]) + '">' + (m[1] || rb(m[0])) + '</button>'; }).join('') + '</div><p>' + T('Otomatis: tiap koin punya batasnya sendiri. BTC sekitar {a}, koin kecil bisa mulai {b}.', { a: rb(R.batas(R.volume('BTC') || 3e10)), b: rb(1e4) }) + '</p></div>' +
        '<div class="grup"><h2>' + T('Koin teramai yang dipantau') + '</h2><div class="pilihan empat">' + NK.map(function (m) { return '<button type="button" role="radio" data-wkoin="' + m[0] + '" aria-checked="' + (S.wKoin === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div><p>' + T('Makin banyak koin, makin boros data. 30 koin memakai sekitar 5 MB per menit, dan berhenti begitu kamu keluar dari layar ini.') + '</p></div>' +
        '<div class="grup"><h2>' + T('Bursa') + '</h2><div class="daftarS">' + R.NAMA.map(function (b) { var y = !S.wMati[b], k = !y ? T('Mati') : gagal[b] || st[b] === 'putus' ? T('Tidak tersambung') : st[b] === 'live' ? T('Live') + (per[b] > 5e4 ? ', ' + F.data(per[b]) : '') : st[b] === 'kosong' ? T('Tidak ada koinnya') : T('Menyambung'); return '<button type="button" class="st" role="switch" data-wb="' + b + '" aria-checked="' + y + '"><span>' + b + '<small>' + k + '</small></span><i class="sakelar"></i></button>'; }).join('') + '</div><p>' + T('Sebagian operator internet memblokir bursa tertentu. Yang tidak tersambung dilewati, sisanya tetap jalan.') + '</p></div>';
    }
    var berubah = false, L = BP.lembar(isi(), { judul: T('Saring whale'), tutup: function () { clearInterval(j); if (berubah) { stop(); henti = 0; mulai(); } } }), j = setInterval(function () { L.querySelectorAll('[data-wb]').forEach(function (e) { var t = document.createElement('div'); t.innerHTML = isi(); var n = t.querySelector('[data-wb="' + e.dataset.wb + '"] small'), s = e.querySelector('small'); if (n && s.textContent !== n.textContent) s.textContent = n.textContent; }); }, 1500);
    L.onclick = function (e) {
      var b = e.target.closest('[data-wmin],[data-wkoin],[data-wb]'); if (!b) return; BP.getar(); var y = L.scrollTop;
      if (b.dataset.wmin != null) S.wMin = +b.dataset.wmin; else if (b.dataset.wkoin != null) { S.wKoin = +b.dataset.wkoin; berubah = true; } else { var n = b.dataset.wb; if (S.wMati[n]) delete S.wMati[n]; else if (aktif().length > 1) S.wMati[n] = 1; else return BP.kabar(T('Sisakan minimal satu bursa')); berubah = true; }
      BP.simpanSetelan(); var j2 = L.querySelector('.judulbaris').outerHTML; L.innerHTML = j2 + isi(); L.scrollTop = y; lukis();
    };
  }

  /* ---------- kejadian ---------- */
  BP.saringWhale = saring;
  BP.tabTeks('tabWhale', JENIS, 'semua', function (t) { jenis = t; $('whaleDaftar')._k = ''; lukis(); });
  $('whaleBaru').addEventListener('click', function () { root.scrollTo(0, 0); $('whaleBaru').hidden = true; if (!jam) jam = setTimeout(kuras, 30); });
  root.addEventListener('scroll', function () { if (BP.layar === 'whale' && antre.length && root.scrollY < 60 && !jam) { $('whaleBaru').hidden = true; jam = setTimeout(kuras, 60); } }, { passive: true });
  BP.pada('masuk', function (n) { if (n === 'whale') { lukis(); mulai(); } }); BP.pada('keluar', function (n) { if (n === 'whale') { stop(); $('whaleBaru').hidden = true; } });
  BP.pada('tidur', stop); BP.pada('bangun', function () { if (BP.layar === 'whale') mulai(); });
  root.BPujiWhale = { D: D, LQ: LQ, arus: function () { return arus; }, koin: function () { return koin; } };
})(typeof self !== 'undefined' ? self : this);
