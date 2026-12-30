/* Evenkeel: layar Pasar dan Cari. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, X = root.BPFeed, IK = root.BPIkon, T = root.T, Q = root.BPKategori, esc = BP.esc;
  var M = BP.M = { futures: null, spot: null }, TABS = [['ramai', T('Teratas')], ['naik', T('Naik|tab')], ['turun', T('Turun|tab')], ['pantau', T('Dipantau')], ['funding', T('Funding')]];
  var baris = {}, tampil = [], jumlah = 0, LANGKAH = 40, live = null, mata = null, lihat = {}, jamL = null, jamM = null, memuat = {}, galat = {};

  /* ---------- logo koin resmi, dari data kontrak MEXC ---------- */
  var L = BP.baca('logo', { t: 0, m: {} });
  BP.koin = function (base, k) { var u = L.m[base] || L.m[base.replace(/^10+/, '')]; return '<span class="koin ' + (k || '') + '">' + esc(base.replace(/^10+(?=\D)/, '').charAt(0)) + (u ? '<img loading="lazy" decoding="async" alt="" src="https://public.mocortech.com/coin/' + u + '" onerror="this.remove()">' : '') + '</span>'; };
  var jLogo = null; BP.muatLogo = function () { return jLogo = jLogo || X.rinci(Q.label).then(function (r) { L = { t: Date.now(), m: r.m, k: r.k, c: r.c }; KS = {}; BP.simpan('logo', L); for (var p in M) if (M[p]) tandai(M[p]); jLogo = null; if (BP.layar === 'pasar') gambar(); BP.panggil('logo'); return L; }, function (e) { jLogo = null; throw e; }); };
  function muatLogo() { if (Date.now() - L.t < 4 * 864e5 && L.c) return; BP.muatLogo().catch(function () { }); }

  /* ---------- kategori ---------- */
  var KS = {}; BP.kategori = function (base) { return KS[base] || (KS[base] = Q.dari(base, L.c)); }; // {meme: 1, ai: 1}
  function punya(r) { return S.kat && S.kat !== 'semua' ? !!BP.kategori(r.base)[S.kat] : !r.lain; }
  function pitaKategori() {
    var m = isiDaftar(), el = $('kategori'); el.hidden = S.urut === 'pantau' || !m; if (!m) return; var n = {}, a = 0; m.a.forEach(function (r) { var o = BP.kategori(r.base); if (!r.lain) a++; for (var k in o) if (!r.lain || k === 'saham' || k === 'komoditas') n[k] = (n[k] || 0) + 1; });
    if (S.daftar === 'spot' || satuSaja() !== 'MEXC') delete n.nol; if (S.kat && S.kat !== 'semua' && !n[S.kat]) S.kat = 'semua';
    var h = [['semua', T('Semua'), a]].concat(Q.KAT.map(function (k) { return [k[0], k[1], n[k[0]] || 0]; })).filter(function (k) { return k[2]; }).map(function (k) { return '<button type="button" role="radio" data-kat="' + k[0] + '" aria-checked="' + ((S.kat || 'semua') === k[0]) + '">' + k[1] + '<small>' + k[2] + '</small></button>'; }).join('');
    if (el._h !== h) { var x = el.scrollLeft; el._h = h; el.innerHTML = h; el.scrollLeft = x; }
  }
  $('kategori').addEventListener('click', function (e) { var b = e.target.closest('[data-kat]'); if (!b || b.dataset.kat === (S.kat || 'semua')) return; BP.getar(); S.kat = b.dataset.kat; BP.simpanSetelan(); lihat = {}; gambar(true); var y = $('kategori').querySelector('[aria-checked=true]'); if (y) $('kategori').scrollTo({ left: y.offsetLeft - ($('kategori').clientWidth - y.offsetWidth) / 2, behavior: 'smooth' }); });

  /* ---------- daftar terakhir ---------- */
  // Dipakai hanya untuk tampilan saat bursa belum menjawab, dan selalu diberi tanda jamnya. Hitungan lain (posisi, alarm) tidak memakainya.
  var C = {}; ['futures', 'spot'].forEach(function (p) { var d = BP.baca('daftar.' + p, null); if (d && d.a && d.a.length && Date.now() - d.t < 7 * 864e5) { C[p] = { bursa: d.b, t: d.t, a: d.a.map(function (r) { return { sim: r[0], base: r[1], nama: r[1] + 'USDT', p: r[2], ubah: r[3], vol: r[4], fund: r[5], lain: r[6] === 1 }; }) }; } });
  function ingat(p, d) { BP.simpan('daftar.' + p, { b: d.bursa, t: d.t, a: d.a.slice().sort(function (x, y) { return y.vol - x.vol; }).slice(0, 400).map(function (r) { return [r.sim, r.base, r.p, r.ubah, Math.round(r.vol), r.fund, r.lain ? 1 : 0]; }) }); }
  function satuSaja() { return S.bursaDaftar && X.URUT[S.daftar].indexOf(S.bursaDaftar) >= 0 ? S.bursaDaftar : ''; }
  function isiDaftar() { var b = satuSaja(); return b ? D[S.daftar][b] : M[S.daftar] || C[S.daftar]; }
  function sebab(e) { // nama bursa dikelompokkan menurut kenapa gagal
    var k = {}, N = { jaringan: T('tidak tersambung'), lambat: T('terlalu lambat'), wilayah: T('menolak wilayah ini'), ramai: T('sedang membatasi'), rusak: T('jawabannya tidak terbaca') }; (e && e.sebab || []).forEach(function (x) { var n = N[x[1]] ? x[1] : 'rusak'; (k[n] = k[n] || []).push(x[0]); });
    return Object.keys(k).map(function (n) { return k[n].join(', ') + ': ' + N[n] + '.'; }).join('<br>');
  }

  /* ---------- data ---------- */
  /* Sepuluh bursa diambil terpisah, lalu digabung: tiap koin memakai harga bursa yang urutannya paling depan (Binance, lalu MEXC, dan seterusnya).
     Binance dan MEXC diambil tiap putaran; yang lain tiap 5 menit, supaya hemat kuota. */
  var D = { futures: {}, spot: {} }, tolak = { futures: {}, spot: {} }, minta = {};
  function satuBursa(pasar, b, umur) {
    var x = D[pasar][b], k = pasar + b; if (x && Date.now() - x.t < umur) return Promise.resolve(x); if (minta[k]) return minta[k];
    return minta[k] = X.daftar(pasar, b).then(function (d) { delete minta[k]; delete tolak[pasar][b]; tandai(d); d.a.forEach(function (r) { r.bursa = b; }); D[pasar][b] = d; gabung(pasar); return d; }, function (e) { delete minta[k]; tolak[pasar][b] = e.jenis || 'rusak'; throw e; });
  }
  function gabung(pasar) {
    var a = [], ada = {}, alias = [], pertama = null, n = 0; X.URUT[pasar].forEach(function (b) {
      var d = D[pasar][b]; if (!d) return; n++; if (!pertama) pertama = d;
      d.a.forEach(function (r) { var k = X.urai(r.base)[0]; if (ada[k]) { if (ada[k].bursa !== b) ada[k].n++; alias.push(r); return; } r.n = 1; ada[k] = r; a.push(r); });
    });
    var m = { bursa: pertama.bursa, a: a, t: pertama.t, n: n }; tandai(m); alias.forEach(function (r) { if (!m.peta[r.nama]) m.peta[r.nama] = r; }); M[pasar] = m; /* alias: nama lain untuk koin yang sama, PEPE dan 1000PEPE */ galat[pasar] = null; ingat(pasar, m); BP.panggil('pasar', pasar);
  }
  BP.muatPasar = function (pasar, umur) { // umur: pakai simpanan kalau lebih muda dari ini (ms)
    var m = M[pasar]; if (m && Date.now() - m.t < umur) return Promise.resolve(m); if (memuat[pasar]) return memuat[pasar];
    return memuat[pasar] = new Promise(function (ok, gagal) {
      var u = X.URUT[pasar], sisa = u.length, beres = false, pil = S.bursaDaftar;
      function selesai() { if (!beres) { beres = true; delete memuat[pasar]; ok(M[pasar]); } }
      u.forEach(function (b, i) {
        setTimeout(function () {
          satuBursa(pasar, b, i < 2 || b === pil ? Math.min(umur, 25000) : 3e5).then(function () { if (i === 0) selesai(); else setTimeout(selesai, 2500); }, function () { }).then(function () {
            if (--sisa) return; if (M[pasar] && Object.keys(tolak[pasar]).length < u.length) return selesai(); if (beres) return;
            beres = true; delete memuat[pasar]; var s = u.map(function (x) { return [x, tolak[pasar][x]]; }), e = X.galat(s[0][1]); e.sebab = s; galat[pasar] = e; BP.panggil('pasar', pasar); gagal(e);
          });
        }, i < 2 || b === pil ? 0 : 250 * (i - 1));
      });
    });
  };
  function tandai(d) { // saham dan komoditas dipisah dari koin, lalu peringkat volumenya dihitung
    d.peta = {}; d.a.forEach(function (r) { d.peta[r.nama] = r; var c = BP.kategori(r.base); if (c.saham || c.komoditas) r.lain = true; }); d.a.filter(function (r) { return !r.lain; }).sort(function (a, b) { return b.vol - a.vol; }).forEach(function (r, i) { r.no = i + 1; });
  }
  BP.bisaDipantau = function (nama) { var a = D.futures.Binance, b = D.futures.MEXC; return !a && !b || !!(a && a.peta[nama] || b && b.peta[nama]); }; // pemantau latar belakang membaca Binance dan MEXC
  BP.hargaPair = function (nama, pasar) { var m = M[pasar || 'futures']; return m && m.peta[nama] ? m.peta[nama].p : null; };
  function urutkan() {
    var m = isiDaftar(), a, u = S.urut, min = S.daftar === 'futures' ? 1e6 : 2e5; if (!m) return [];
    if (u === 'pantau') { var d = BP.dipantau(); if (!m.peta) tandai(m); return d.map(function (n) { return m.peta[n]; }).filter(Boolean).sort(function (x, y) { return y.vol - x.vol; }); }
    a = m.a.filter(punya);
    if (u === 'ramai') return a.sort(function (x, y) { return y.vol - x.vol; });
    a = a.filter(function (r) { return r.vol >= min; });
    if (u === 'funding') return a.filter(function (r) { return r.fund != null; }).sort(function (x, y) { return Math.abs(y.fund) - Math.abs(x.fund); });
    return a.sort(function (x, y) { return u === 'naik' ? y.ubah - x.ubah : x.ubah - y.ubah; });
  }

  /* ---------- gambar ---------- */
  function akhir(r) { return S.urut === 'funding' ? '<em class="' + (r.fund >= 0 ? 'naik' : 'turun') + '">' + F.persenTanda(r.fund, 3) + '</em>' : '<em class="' + BP.arah(r.ubah) + '">' + BP.pil(r.ubah) + '</em>'; }
  function satu(r, i) { return '<button type="button" class="brs" data-buka="' + esc(r.nama + (S.daftar === 'futures' ? '.P' : '')) + '" data-bursa="' + (r.bursa || '') + '" data-sim="' + esc((r.bursa || '') + ':' + r.sim) + '"><span class="no">' + (i + 1) + '</span><span class="id">' + BP.koin(r.base) + '<span><b' + (r.base.length > 9 ? ' class="pj2"' : r.base.length > 7 ? ' class="pj"' : '') + '>' + esc(r.base.replace(/STOCK$/, '')) + '</b><small>' + F.ringkas(r.vol) + (r.bursa && r.bursa !== 'Binance' && !satuSaja() ? ' <i>' + r.bursa + '</i>' : '') + '</small></span></span><span class="hg">' + F.harga(r.p) + '</span><span class="ub">' + percik(r) + akhir(r) + '</span></button>'; }
  function rangka(n) { var h = ''; for (var i = 0; i < n; i++) h += '<div class="brs rangkaB"><span></span><span class="id"><span class="koin rangka" style="height:32px"></span><span><span class="rangka" style="display:block;width:' + (52 + i * 17 % 34) + 'px"></span></span></span><span class="rangka" style="width:62px"></span><span class="rangka" style="width:66px"></span></div>'; return h; }
  function gambar(awal) {
    var d = $('daftar'), m = isiDaftar(), sb = satuSaja(), lama = !!m && !sb && !M[S.daftar], e = galat[S.daftar] || sb && !m && tolak[S.daftar][sb] && { jenis: tolak[S.daftar][sb], sebab: [[sb, tolak[S.daftar][sb]]] }; if (m && !m.peta) tandai(m); d.classList.toggle('lama', lama); kabarLama(lama, m, e); $('kolomAkhir').textContent = S.urut === 'funding' ? T('Funding') : T('24 jam'); isiPilihan();
    if (awal) jumlah = LANGKAH; pitaKategori();
    if (!m) { d.innerHTML = e ? '<div class="kosong"><b>' + T('Daftar pasar belum terambil') + '</b>' + (e.jenis === 'ramai' ? T('Bursa membatasi sementara. Tunggu satu menit, lalu coba lagi.') : T('Internetmu mungkin mati, atau jaringan ini tidak bisa menjangkau bursa. Coba pindah dari Wi-Fi ke data seluler, atau sebaliknya.')) + (e.sebab ? '<small class="sbb">' + sebab(e) + '</small>' : '') + '<br><button type="button" class="tbl kecilan" data-muat>' + T('Muat lagi') + '</button></div>' : rangka(9); return; }
    tampil = urutkan(); baris = {};
    if (!tampil.length) { d.innerHTML = S.urut === 'pantau' ? '<div class="kosong"><b>' + T('Belum ada pair yang dipantau') + '</b>' + T('Buka satu pair, lalu ketuk lonceng di samping harganya. Pair itu diperiksa lebih dulu untuk sinyal entry dan whale.') + '</div>' : '<div class="kosong"><b>' + T('Tidak ada pair yang cocok') + '</b></div>'; return; }
    d.innerHTML = tampil.slice(0, jumlah).map(satu).join(''); daftarkan(d.children);
  }
  function kabarLama(ya, m, e) {
    var el = $('kabarLama'); if (!el) { el = document.createElement('div'); el.id = 'kabarLama'; el.className = 'kabarLama'; $('daftar').parentNode.insertBefore(el, $('daftar')); el.addEventListener('click', function (x) { if (x.target.closest('[data-muat]')) { galat[S.daftar] = null; gambar(); BP.muatPasar(S.daftar, 0).catch(function () { }); } }); }
    el.hidden = !ya; if (ya) el.innerHTML = '<span><b>' + T('Harga lama, jam {j}', { j: new Date(m.t).toLocaleString(T.lokal(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) + '</b>' + (e ? T('Bursa belum bisa dijangkau dari jaringan ini. Jangan dipakai untuk entry.') : T('Sedang mengambil harga baru.')) + '</span>' + (e ? '<button type="button" class="tbl kecilan" data-muat>' + T('Muat lagi') + '</button>' : '');
  }
  function tambah() { if (!tampil.length || jumlah >= tampil.length) return; var d = $('daftar'), n = d.children.length, t = document.createElement('div'); t.innerHTML = tampil.slice(n, n + LANGKAH).map(function (r, i) { return satu(r, n + i); }).join(''); var a = [].slice.call(t.children); a.forEach(function (x) { d.appendChild(x); }); jumlah = n + a.length; daftarkan(a); }
  function daftarkan(a) { [].forEach.call(a, function (b) { if (!b.dataset.sim) return; baris[b.dataset.sim] = { b: b, hg: b.querySelector('.hg'), ub: b.querySelector('.ub'), t: 0 }; mata.observe(b); }); }
  function segarNilai() { // angka baru tanpa mengacak urutan yang sedang dibaca
    var m = isiDaftar(); if (!m) return; m.a.forEach(function (r) { var x = baris[r.bursa + ':' + r.sim]; if (x) tulis(x, r); }); tampil = tampil.map(function (r) { return m.peta[r.nama] || r; });
  }
  function tulis(x, r) {
    var t = F.harga(r.p), lama = x.hg.textContent; if (t !== lama) { x.hg.textContent = t; if (x.p) { x.hg.className = 'hg ' + (r.p > x.p ? 'kn' : 'kt'); clearTimeout(x.j); x.j = setTimeout(function () { x.hg.className = 'hg'; }, 260); } } x.p = r.p;
    var e = x.ub.lastElementChild, h = akhir(r); if (e && e.outerHTML !== h) e.outerHTML = h;
  }

  /* garis kecil 24 jam, diambil hanya untuk baris yang terlihat */
  var P = {}, antre = [], jalan = 0, terakhir = 0;
  function kunci(r) { return S.daftar + (r.bursa || '') + ':' + r.sim; }
  function percik(r) { var p = P[kunci(r)]; return '<svg class="percik ' + BP.arah(r.ubah) + '" viewBox="0 0 66 24" preserveAspectRatio="none" aria-hidden="true"><path d="' + (p ? p.d : '') + '"/></svg>'; }
  function jadiPath(c) { var lo = Math.min.apply(0, c), hi = Math.max.apply(0, c), j = hi - lo || 1, n = c.length - 1; return c.map(function (v, i) { return (i ? 'L' : 'M') + (i / n * 66).toFixed(1) + ' ' + (22 - (v - lo) / j * 20).toFixed(1); }).join(''); }
  function kerja() {
    if (!antre.length || jalan >= 3) return; var tunda = 130 - (Date.now() - terakhir); if (tunda > 0) return void setTimeout(kerja, tunda + 5);
    var a = antre.shift(), kb = a.bursa + ':' + a.sim, k = a.pasar + kb; if (P[k] && Date.now() - P[k].t < 9e5 || !lihat[kb] || S.daftar !== a.pasar) return kerja();
    jalan++; terakhir = Date.now(); X.candle(a.bursa, a.pasar, a.sim, '1h', 25, {}).then(function (s) { if (s.c.length < 4) return; P[k] = { t: Date.now(), d: jadiPath(s.c) }; var x = baris[kb]; if (x && S.daftar === a.pasar) x.ub.querySelector('path').setAttribute('d', P[k].d); }, function () { P[k] = { t: Date.now() - 8.4e5, d: '' }; }).then(function () { jalan--; kerja(); }); kerja();
  }
  function terlihat() { // harga live per bursa, hanya untuk baris yang tampak
    if (!M[S.daftar] || BP.layar !== 'pasar' || document.hidden) return; var g = {}; if (!live || live.pasar !== S.daftar) { matikan(); live = { pasar: S.daftar, k: {} }; }
    var a = Object.keys(lihat).map(function (k) { var i = k.indexOf(':'); return { bursa: k.slice(0, i), sim: k.slice(i + 1), pasar: S.daftar }; }).filter(function (x) { return x.bursa; });
    a.forEach(function (x) { (g[x.bursa] = g[x.bursa] || []).push(x.sim); }); for (var b in live.k) if (!g[b]) { live.k[b].stop(); delete live.k[b]; }
    Object.keys(g).forEach(function (b) { (live.k[b] = live.k[b] || new X.Harga({ bursa: b, pasar: S.daftar, harga: function (s, d) { hargaBaru(b + ':' + s, d); } })).set(g[b]); }); antre = a; kerja();
  }
  function hargaBaru(k, d) { var x = baris[k], m = isiDaftar(), r = x && m && m.peta && m.peta[x.b.dataset.buka.replace(/\.P$/, '')]; if (!r || !(d.p > 0) || r.bursa + ':' + r.sim !== k) return; for (var q in d) r[q] = d[q]; var t = Date.now(); if (t - x.t < 350) return; x.t = t; tulis(x, r); if (r.base === 'BTC' || r.base === 'ETH') ringkas(); }
  function matikan() { if (live) for (var b in live.k) live.k[b].stop(); live = null; }

  /* ---------- pilihan bursa ---------- */
  function isiPilihan() {
    var s = $('bursaDaftar'), u = X.URUT[S.daftar], b = satuSaja(), h = '<option value="">' + T('{n} bursa', { n: u.length }) + '</option>' + u.map(function (x) { return '<option value="' + x + '">' + x + (tolak[S.daftar][x] && !D[S.daftar][x] ? ' (' + T('tidak terjangkau') + ')' : '') + '</option>'; }).join(''); if (s._h !== h) { s._h = h; s.innerHTML = h; } s.value = b;
  }
  $('bursaDaftar').addEventListener('change', function () { S.bursaDaftar = this.value; BP.simpanSetelan(); lihat = {}; gambar(true); if (S.bursaDaftar) satuBursa(S.daftar, S.bursaDaftar, 25000).then(function () { gambar(true); }, function () { gambar(true); }); });

  /* ---------- ringkasan ---------- */
  function ringkas() {
    var m = M.futures || M.spot, el = $('ringkas'); if (!m) { el.innerHTML = '<div><small>BTC</small><b class="rangka" style="width:58px;height:16px;margin-top:6px"></b></div><div><small>ETH</small><b class="rangka" style="width:50px;height:16px;margin-top:6px"></b></div><div><small>' + T('Funding') + '</small></div><div><small>' + T('Pair naik') + '</small></div>'; return; }
    function koin(b) { var r = m.peta[b + 'USDT']; return r ? '<button type="button" data-buka="' + b + 'USDT.P"><small>' + b + '</small><b>' + F.harga(r.p, r.p >= 1000 ? 0 : 2) + '</b><em class="' + BP.arah(r.ubah) + '">' + BP.pil(r.ubah) + '</em></button>' : '<div><small>' + b + '</small></div>'; }
    var a = m.a.filter(function (r) { return !r.lain && r.vol >= 1e6; }), n = a.filter(function (r) { return BP.nadi.ubah(r) > 0; }).length, x = a.length ? n / a.length : 0.5, f = a.slice().sort(function (p, q) { return q.vol - p.vol; }).slice(0, 50).map(function (r) { return r.fund; }).filter(function (v) { return v != null; }).sort(function (p, q) { return p - q; }), md = f.length ? f[f.length >> 1] : null;
    var h = koin('BTC') + koin('ETH') + '<div><small>' + T('Funding') + '</small><b>' + (md == null ? '-' : F.persen(md, 3)) + '</b><em class="t2 ket">' + (md == null ? '' : md > 0.00002 ? T('long bayar') : md < -0.00002 ? T('short bayar') : T('seimbang')) + '</em></div><div class="suhu"><small>' + T('Pair naik') + '</small>' + suhu(x) + '</div>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  function suhu(x) { // busur 250 derajat lima warna, cincin di nilai sekarang, angka di tengah
    var W5 = ['#EA3943', '#EA8C00', '#F3D42F', '#93D900', '#16C784'], s = '', i; function tt(v) { var u = (215 - 250 * v) * Math.PI / 180; return (32 + 23.5 * Math.cos(u)).toFixed(2) + ' ' + (28 - 23.5 * Math.sin(u)).toFixed(2); }
    function ruas(a, b, w, ujung) { return '<path d="M' + tt(a) + 'A23.5 23.5 0 0 1 ' + tt(b) + '" fill="none" stroke="' + w + '" stroke-width="5.4"' + (ujung ? ' stroke-linecap="round"' : '') + '/>'; }
    s += ruas(0, 0.1, W5[0], 1) + ruas(0.9, 1, W5[4], 1); for (i = 0; i < 5; i++) s += ruas(i / 5, (i + 1) / 5 + (i < 4 ? 0.004 : 0), W5[i]); var a = tt(Math.min(1, Math.max(0, x))).split(' ');
    return '<svg viewBox="0 0 64 47" role="img" aria-label="' + T('Pair naik') + ' ' + Math.round(x * 100) + '%">' + s + '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="5" style="fill:var(--dasar);stroke:var(--t2)" stroke-width="1.8"/><text x="32" y="33.5" text-anchor="middle">' + Math.round(x * 100) + '<tspan font-size="10" dx="0.5">%</tspan></text></svg>';
  }

  /* ---------- kejadian ---------- */
  BP.segarkanPasar = function () { if ($('tabPasar').firstChild) setDaftar(S.daftar); };
  function setDaftar(p) { S.daftar = p; BP.simpanSetelan(); $('segPasar').querySelectorAll('[data-pasar]').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.pasar === p); }); if (p === 'spot' && S.urut === 'funding') S.urut = 'ramai'; BP.tabTeks('tabPasar', p === 'spot' ? TABS.slice(0, 4) : TABS, S.urut, function (t) { S.urut = t; BP.simpanSetelan(); if (root.scrollY > 150) root.scrollTo(0, 0); lihat = {}; gambar(true); }); lihat = {}; matikan(); gambar(true); BP.muatPasar(p, 25000).then(function () { }, function () { }); }
  $('segPasar').addEventListener('click', function (e) { var b = e.target.closest('[data-pasar]'); if (b && b.dataset.pasar !== S.daftar) { BP.getar(); setDaftar(b.dataset.pasar); } });
  $('daftar').addEventListener('click', function (e) { if (e.target.closest('[data-muat]')) { galat[S.daftar] = null; gambar(); BP.muatPasar(S.daftar, 0).catch(function () { }); } });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-buka]'); if (b) BP.buka(b.dataset.buka, { nama: true, panel: b.dataset.panelAwal, bursa: b.dataset.bursa }); });
  BP.pada('pasar', function (p) { if (p === 'futures' || !M.futures) ringkas(); if (p !== S.daftar) return; if (BP.layar === 'pasar' && root.scrollY > 260 && $('daftar').children.length > 10) segarNilai(); else gambar(); });
  function berkala() { clearInterval(jamM); jamM = setInterval(function () { if (!document.hidden && BP.layar === 'pasar' && M[S.daftar]) { BP.muatPasar(S.daftar, 0).catch(function () { }); if (S.daftar !== 'futures') BP.muatPasar('futures', 12e4).catch(function () { }); } }, 60000); }
  setInterval(function () { if (!document.hidden && BP.layar === 'pasar' && !M[S.daftar] && galat[S.daftar]) BP.muatPasar(S.daftar, 0).catch(function () { }); }, 12000); // belum pernah berhasil: dicoba terus
  BP.pada('nadi', function () { if (BP.layar === 'pasar') ringkas(); });
  BP.pada('masuk', function (n) { if (n === 'pasar') { ringkas(); BP.nadi.mulai('pasar'); if (!$('tabPasar').firstChild) setDaftar(S.daftar); else { if (S.urut === 'pantau') gambar(); BP.muatPasar(S.daftar, 30000).catch(function () { }); terlihat(); } if (S.daftar !== 'futures') BP.muatPasar('futures', 12e4).catch(function () { }); berkala(); setTimeout(muatLogo, 2500); } if (n === 'cari') masukCari(); });
  BP.pada('keluar', function (n) { if (n === 'pasar') { matikan(); BP.nadi.stop('pasar'); clearInterval(jamM); } if (n === 'cari') { $('pair').blur(); document.body.classList.remove('ketik'); } });
  BP.pada('tidur', function () { matikan(); clearInterval(jamM); }); BP.pada('bangun', function () { if (BP.layar === 'pasar') { BP.muatPasar(S.daftar, 20000).catch(function () { }); terlihat(); berkala(); } });
  mata = new IntersectionObserver(function (a) { a.forEach(function (x) { var s = x.target.dataset.sim; if (x.isIntersecting) lihat[s] = 1; else delete lihat[s]; }); clearTimeout(jamL); jamL = setTimeout(terlihat, 180); }, { rootMargin: '40px 0px' });
  new IntersectionObserver(function (a) { if (a[0].isIntersecting) tambah(); }, { rootMargin: '900px 0px' }).observe($('ujung'));

  /* ---------- cari ---------- */
  BP.niat = null; // 'posisi': setelah pair terbuka, langsung isi posisi
  BP.setPasar = function (p) { S.pasar = p; $('segCari').querySelectorAll('[data-pasar]').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.pasar === p); }); BP.simpanSetelan(); };
  BP.namaTv = function (p, pasar) { return p.nama + (pasar === 'futures' ? '.P' : ''); };
  function isiBursa() { var s = $('bursa'); s.innerHTML = '<option value="">' + T('Semua bursa') + '</option>' + X.URUT[S.pasar].map(function (b) { return '<option>' + b + '</option>'; }).join(''); if (S.bursa && X.URUT[S.pasar].indexOf(S.bursa) < 0) S.bursa = ''; s.value = S.bursa; }
  function masukCari() { BP.setPasar(S.pasar); isiBursa(); $('L-cari').querySelector('h1').textContent = BP.niat === 'posisi' ? T('Posisi di pair apa?') : T('Cari pair'); BP.muatPasar(S.pasar, 12e4).then(hasil, hasil); hasil(); if (!BP.balik) setTimeout(function () { if (BP.layar === 'cari') $('pair').focus(); }, 80); }
  function brsCari(r, pasar) { return '<button type="button" class="brs cr" data-buka="' + esc(r.nama + (pasar === 'futures' ? '.P' : '')) + '" data-bursa="' + (S.bursa || r.bursa || '') + '"><span class="id">' + BP.koin(r.base) + '<span><b>' + esc(r.nama) + '</b><small>' + (pasar === 'futures' ? T('Futures') : T('Spot')) + (r.vol != null ? ', ' + F.ringkas(r.vol) : '') + (r.bursa ? ', ' + r.bursa : '') + '</small></span></span><span class="hg">' + (r.p ? F.harga(r.p) : '') + '</span><span class="ub">' + (r.ubah != null ? '<em class="' + BP.arah(r.ubah) + '">' + BP.pil(r.ubah) + '</em>' : '') + '</span></button>'; }
  function hasil() {
    var q = $('pair').value.toUpperCase().replace(/[^A-Z0-9\u4e00-\u9fff]/g, '').replace(/(USDT)?P?$/, function (m) { return m === 'P' ? 'P' : ''; }), m = M[S.pasar], el = $('hasilCari'), h = ''; $('hapusCari').hidden = !$('pair').value;
    if (q && m) { var a = m.a.filter(function (r) { return r.base.indexOf(q) >= 0; }).sort(function (x, y) { return (y.base === q) - (x.base === q) || (y.base.indexOf(q) === 0) - (x.base.indexOf(q) === 0) || y.vol - x.vol; }).slice(0, 8); h = a.length ? '<h3>' + T('Hasil di {m}', { m: S.pasar === 'futures' ? T('Futures') : T('Spot') }) + '</h3>' + a.map(function (r) { return brsCari(r, S.pasar); }).join('') : '<p class="kosong">' + T('Tidak ada di daftar {b}. Ketuk Analisa untuk mencarinya di bursa lain.', { b: S.pasar }) + '</p>'; }
    else if (!q) { var t = BP.baca('terakhir', []); if (t.length) h = '<h3>' + T('Terakhir dibuka') + '</h3>' + t.map(function (x) { var f = /\.P$/.test(x), n = x.replace(/\.P$/, ''), d = M[f ? 'futures' : 'spot'], r = d && d.peta[n]; return brsCari(r || { nama: n, base: F.pair(n).base }, f ? 'futures' : 'spot'); }).join(''); }
    el.innerHTML = h;
  }
  $('cari').addEventListener('submit', function (e) { e.preventDefault(); $('pair').blur(); BP.buka($('pair').value); });
  $('cari').addEventListener('click', function (e) { var b = e.target.closest('[data-pasar]'); if (!b) return; BP.getar(); BP.setPasar(b.dataset.pasar); isiBursa(); BP.muatPasar(S.pasar, 12e4).then(hasil, hasil); hasil(); });
  $('pair').addEventListener('input', hasil); $('pair').addEventListener('focus', function () { document.body.classList.add('ketik'); }); $('pair').addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== $('pair')) document.body.classList.remove('ketik'); }, 120); });
  $('hapusCari').addEventListener('click', function () { $('pair').value = ''; hasil(); $('pair').focus(); });
  $('bursa').addEventListener('change', function () { S.bursa = this.value; BP.simpanSetelan(); });
  $('ikCari').innerHTML = IK('cari'); $('hapusCari').innerHTML = IK('tutup'); $('ikBursa').innerHTML = $('ikBursaD').innerHTML = IK('bawah');
})(typeof self !== 'undefined' ? self : this);
