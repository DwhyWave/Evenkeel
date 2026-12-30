/* Evenkeel: halaman satu pair. Data, grafik live, rencana, indikator, dan posisi. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, E = root.BPEngine, F = root.BPFmt, N = root.BPNarasi, X = root.BPFeed, Q = root.BPPosisi, IK = root.BPIkon, T = root.T, esc = BP.esc, kini = BP.kini, H = 3600;
  var A = null, grafik = null, live = null, urutan = 0, jamUlang = null, panelKini = 'ikhtisar';
  var PANEL = [['ikhtisar', T('Ikhtisar')], ['rencana', T('Rencana')], ['struktur', T('Struktur')], ['aliran', T('Aliran')], ['indikator', T('Indikator')], ['whale', T('Whale')], ['posisi', T('Posisi')], ['diskusi', T('Diskusi')]];
  var TF = [['1m', '1m'], ['5m', '5m'], ['15m', '15m'], ['1h', '1h'], ['4h', '4h'], ['1d', '1D']];
  BP.A = function () { return A; };

  /* ---------- buka pair ---------- */
  BP.buka = function (teks, o) {
    o = o || {}; var p = F.pair(teks);
    if (p.galat) return BP.kabar(p.galat === 'kosong' ? T('Ketik nama pair dulu, contohnya BTCUSDT.P') : T('Nama pair tidak terbaca. Pakai huruf dan angka, contohnya BTCUSDT.P'));
    if (p.pasar) BP.setPasar(p.pasar); else if (o.nama) BP.setPasar('spot');
    var pasar = S.pasar, pb = o.bursa || S.bursa, nama = BP.namaTv(p, pasar), pn = o.panel || (BP.niat === 'posisi' ? 'posisi' : 'ikhtisar');
    if (A && A.nama === nama && (!pb || pb === A.bursa)) { BP.ke('pair'); panel(pn); if (BP.niat === 'posisi') { BP.niat = null; formPosisi(A.pos); } return; }
    var no = ++urutan; lepas(); A = null; judul(p, pasar); $('hasil').hidden = true; $('galat').hidden = true; $('aksiPair').hidden = true; BP.ke('pair'); panel(pn); proses(pb ? T('Mencari {a} di {b}', { a: nama, b: pb }) : T('Mencari {a} di semua bursa', { a: nama }));
    X.cari(p, pasar, pb).then(function (src) {
      if (no !== urutan) return; proses(T('Mengambil candle dari {b}', { b: src.bursa }));
      function c(tf, n) { return X.candle(src.bursa, pasar, src.simbol, tf, n, src.info); }
      return Promise.all([c('1h', 2000), c('1d', 500).catch(kosong), c('15m', 500).catch(kosong)]).then(function (d) {
        if (no !== urutan) return;
        A = { pair: p, nama: nama, pasar: pasar, spot: pasar === 'spot', src: src, info: src.info, bursa: src.bursa, h1: d[0], d1: d[1], m15: d[2], harga: src.info.harga, sk: 0, no: no };
        A.dec = src.info.dec == null ? F.desimalDari(A.harga) : src.info.dec; A.dasar24 = src.info.ubah != null ? A.harga / (1 + src.info.ubah) : null;
        A.info.fee = A.info.fee || 0.0005; A.info.mmr = A.info.mmr || 0.01; N.setDec(A.dec); A.pos = BP.baca('pos.' + pasar + '.' + p.nama, null);
        var t = BP.baca('terakhir', []).filter(function (x) { return x !== nama; }); t.unshift(nama); BP.simpan('terakhir', t.slice(0, 8));
        proses(null); $('hasil').hidden = false; hitungUlang(); pasangGrafik(); gambarSemua(); jadwal(); panel(panelKini);
        setTimeout(function () { if (no === urutan) rekamJejak(); }, 80);
        if (!A.spot) X.kerumunan(p).then(function (k) { if (no === urutan && A) { A.kerumunan = k; gambarPasar(); gambarStat(); } });
        A.lain = {}; A.lain[A.bursa] = { bursa: A.bursa, simbol: src.simbol, info: src.info, kali: 1 }; A.gagalLain = {}; gambarLain(); setTimeout(function () { if (no === urutan) muatLain(); }, 300);
        BP.muatPasar(pasar, 6e5).then(function () { if (no === urutan) peringkat(); }, function () { });
        if (BP.niat === 'posisi') { BP.niat = null; if (!A.r.kurang) formPosisi(A.pos); }
      });
    }).catch(function (e) { if (no !== urutan) return; proses(null); A = null; $('hasil').hidden = true; tampilGalat(pesan(e, p, pasar), nama); });
  };
  function kosong() { return { t: [], o: [], h: [], l: [], c: [], v: [] }; }
  function lepas() { if (live) { live.stop(); live = null; } clearTimeout(jamUlang); BP.panggil('lepas'); }
  function judul(p, pasar) { $('logoPair').innerHTML = BP.koin(p.base, 'mini'); $('namaPair').textContent = p.base;  }
  function proses(t) { var el = $('proses'); el.hidden = !t; if (t) el.innerHTML = '<div style="padding:18px var(--tepi) 0"><div class="rangka" style="width:180px;height:15px"></div><div class="rangka" style="width:230px;height:38px;margin-top:12px"></div><p class="kecil" style="margin-top:12px">' + esc(t) + '</p><div class="rangka" style="height:104px;border-radius:22px;margin-top:18px"></div><div class="rangka" style="height:300px;border-radius:22px;margin-top:16px"></div></div>'; }
  function peringkat() { var m = BP.M[A.pasar], r = m && m.peta[A.pair.nama], el = $('peringkat'); el.hidden = !r || !r.no; if (r) el.textContent = T('#{n} volume', { n: r.no }); var k = Object.keys(BP.kategori(A.pair.base)), Q = root.BPKategori; $('katPair').textContent = Q.KAT.filter(function (x) { return k.indexOf(x[0]) >= 0 && x[0] !== 'nol' && x[0] !== 'baru'; }).slice(0, 3).map(function (x) { return x[1]; }).join(', '); }

  function pesan(e, p, pasar) {
    var lain = pasar === 'futures' ? 'spot' : 'futures', b = S.bursa || X.URUT[pasar].join(', '), nm = BP.namaTv(p, pasar), L = T('Coba lagi');
    if (e.jenis === 'takada') return { j: T('{a} tidak ditemukan', { a: nm }), t: T('Pair ini tidak ada di {b} ({m}). Cek ejaannya, atau cari di pasar {l}.', { b: b, m: pasar, l: lain }), a: [['pasar', T('Cari di {l}', { l: lain })]].concat(S.bursa ? [['bursa', T('Semua bursa')]] : []) };
    if (e.jenis === 'wilayah') return { j: T('Bursa menolak koneksi ini'), t: T('{b} tidak melayani wilayah atau jaringan yang kamu pakai.', { b: b }), a: S.bursa ? [['bursa', T('Pakai bursa lain')]] : [] };
    if (e.jenis === 'ramai') return { j: T('Terlalu banyak permintaan'), t: T('Bursa membatasi sementara. Tunggu satu menit, lalu coba lagi.'), a: [['ulang', L]] };
    if (e.jenis === 'jaringan' || e.jenis === 'lambat') return { j: T('Tidak tersambung ke bursa'), t: T('Cek koneksi internet. Kalau situs lain terbuka normal, operatormu mungkin memblokir bursa ini.'), a: [['ulang', L]] };
    return { j: T('Data bursa tidak terbaca'), t: T('Jawaban dari bursa berbeda dari biasanya. Coba lagi atau pilih bursa lain. Kode: {k}.', { k: e.jenis || e.message || '?' }), a: [['ulang', L]] };
  }
  function tampilGalat(o, nama) { var g = $('galat'); g.hidden = false; g.dataset.nama = nama; g.innerHTML = '<div class="kosong"><b>' + esc(o.j) + '</b>' + esc(o.t) + (o.a && o.a.length ? '<div class="dua-tombol" style="margin-top:18px">' + o.a.map(function (a, i) { return '<button type="button" class="tbl kecilan' + (i ? '' : ' utama') + '" data-galat="' + a[0] + '"><span>' + esc(a[1]) + '</span></button>'; }).join('') + '</div>' : '') + '</div>'; }
  $('galat').addEventListener('click', function (e) { var b = e.target.closest('[data-galat]'); if (!b) return; var k = b.dataset.galat, n = $('galat').dataset.nama; if (k === 'pasar') n = /\.P$/.test(n) ? n.replace(/\.P$/, '') : n + '.P'; if (k === 'bursa') { S.bursa = ''; BP.simpanSetelan(); } BP.buka(n, { nama: true }); });

  /* ---------- bagian halaman ---------- */
  function panel(n) {
    panelKini = n; BP.pilihTab('tabPair', n); document.querySelectorAll('.panel').forEach(function (x) { x.hidden = x.dataset.panel !== n; });
    $('aksiPair').hidden = !A || A.r.kurang || n !== 'ikhtisar' || BP.layar !== 'pair'; if (!$('aksiPair').hidden) root.BPKaca.segar(); if (A && n === 'rencana') BP.muat($('rencana'), '.tab b'); if (A && n === 'ikhtisar') { BP.muat($('kepala'), '.harga'); BP.muat($('statistik'), '.kisi b,.kisi small'); } BP.panggil('panel', n);
  }
  BP.panel = panel; BP.panelKini = function () { return panelKini; };
  BP.tabTeks('tabPair', PANEL, 'ikhtisar', function (n) { panel(n); if (root.scrollY > 0) root.scrollTo(0, 0); });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-panelke]'); if (!b || !A) return; panel(b.dataset.panelke); root.scrollTo(0, 0); });
  BP.pada('masuk', function (n) { if (n !== 'pair') return; $('aksiPair').hidden = !A || A.r.kurang || panelKini !== 'ikhtisar'; if (A && !live) bangun(); });
  BP.pada('keluar', function (n) { if (n === 'pair') { lepas(); $('aksiPair').hidden = true; } });
  BP.pada('tidur', function () { if (BP.layar === 'pair') lepas(); }); BP.pada('bangun', function () { if (BP.layar === 'pair' && A) bangun(); });
  function bangun() { if (Math.floor(kini() / H) !== Math.floor(A.dihitung / H)) segarkan(); else jadwal(); if (!live) gantiTf(S.tf, kini() - A.dihitung > 20); BP.panggil('panel', panelKini); }
  BP.pada('tema', function () { if (!grafik) return; grafik.warnai(); if (A) { lapisan(); if (!A.r.kurang) { gambarRencana(); gambarPosisi(); } } });

  /* ---------- hitungan ---------- */
  function hitungUlang() {
    A.r = E.analisa({ h1: A.h1, d1: A.d1, m15: A.m15.t.length ? A.m15 : null, now: kini(), harga: A.harga }); A.dihitung = kini(); if (A.r.kurang) return;
    var a = N.putusan(A.r, A.harga, A.spot, tutupJam()).aktif; A.sk = 0; if (a) A.r.skenario.forEach(function (s, i) { if (s.jenis === a.jenis && s.sisi === a.sisi) A.sk = i; });
  }
  function tutupJam() { return Math.floor(kini() / H) * H + H; }
  function rekamJejak() { if (!A || A.r.kurang) return; var tr = E.rekam(A.r.x, 0, A.info.fee), h = A.r.x.h1.t.length; A.hari = h < 1000 ? 0 : Math.round((h - 720) / 24); A.trades = tr; gambarRencana(); }
  function jadwal() { clearTimeout(jamUlang); jamUlang = setTimeout(segarkan, (tutupJam() - kini() + 4) * 1000); } // setelah candle 1 jam tutup, hitung ulang semuanya
  function gabungBaru(s, b) { var t0 = b.t[0], n = s.t.length, k; while (n > 0 && s.t[n - 1] >= t0) n--; for (k in s) s[k] = s[k].slice(0, n).concat(b[k]); return s; }
  function segarkan() {
    if (!A) return; var no = urutan, a = A; function c(tf, n) { return X.candle(a.bursa, a.pasar, a.src.simbol, tf, n, a.info); }
    var jeda = Math.min(400, Math.ceil((kini() - a.h1.t[a.h1.t.length - 1]) / H) + 3);
    Promise.all([c('1h', jeda), c('1d', 5).catch(kosong), c('15m', Math.min(500, jeda * 4 + 4)).catch(kosong)]).then(function (d) {
      if (no !== urutan || A !== a) return; gabungBaru(a.h1, d[0]); if (d[1].t.length) gabungBaru(a.d1, d[1]); if (d[2].t.length) gabungBaru(a.m15, d[2]);
      hitungUlang(); gambarSemua(); if (BP.layar === 'pair') { jadwal(); BP.kabar(T('Dihitung ulang dengan candle terbaru')); } setTimeout(function () { if (A === a) rekamJejak(); }, 80);
    }, function () { if (A === a && BP.layar === 'pair') { clearTimeout(jamUlang); jamUlang = setTimeout(segarkan, 30000); } });
  }

  /* ---------- grafik ---------- */
  function pasangGrafik() {
    if (!grafik) grafik = new root.BPGrafik($('grafik'), {
      lama: function (t0) { return X.candle(A.bursa, A.pasar, A.src.simbol, S.tf, 500, A.info, t0); }, geser: function (g) { $('kanan').hidden = !g; },
      legenda: function (k) { $('ohlc').innerHTML = (k.sorot ? '<b>' + F.tgl(k.t) + (S.tf === '1d' ? '' : ' ' + F.jam(k.t)) + '</b>' : '') + '<span>O <b>' + N.hp(k.o) + '</b></span><span>H <b>' + N.hp(k.h) + '</b></span><span>L <b>' + N.hp(k.l) + '</b></span><span>C <b>' + N.hp(k.c) + '</b></span><b class="' + BP.arah(k.ubah) + '">' + F.persenTanda(k.ubah, 2) + '</b>'; }
    });
    tfTombol(); gantiTf(S.tf);
  }
  function tfTombol() { var el = $('tf'); el.innerHTML = TF.map(function (t) { return '<button type="button" role="radio" data-tf="' + t[0] + '" aria-checked="' + (t[0] === S.tf) + '" aria-label="' + { '1m': T('1 menit'), '5m': T('5 menit'), '15m': T('15 menit'), '1h': T('1 jam'), '4h': T('4 jam'), '1d': T('1 hari') }[t[0]] + '">' + t[1] + '</button>'; }).join(''); }
  function gantiTf(tf, paksa) { // paksa: jangan pakai candle simpanan, ambil lagi dari bursa
    var a = A; S.tf = tf; BP.simpanSetelan(); tfTombol(); if (live) { live.stop(); live = null; } keadaan('sambung');
    var ada = tf === '15m' && a.m15.t.length ? a.m15 : tf === '1h' ? a.h1 : null;
    (ada && !paksa && kini() - a.dihitung < 20 ? Promise.resolve(ada) : X.candle(a.bursa, a.pasar, a.src.simbol, tf, 400, a.info)).then(function (s) {
      if (A !== a || S.tf !== tf || BP.layar !== 'pair') return; var n = Math.max(0, s.t.length - 600), k, p = {}; for (k in s) p[k] = s[k].slice(n); grafik.isi(p, { tf: tf, dec: a.dec }); lapisan(); mulaiLive();
    }, function () { if (A === a && S.tf === tf) { keadaan('putus'); setTimeout(function () { if (A === a && S.tf === tf && !live && BP.layar === 'pair') gantiTf(tf, true); }, 5000); } });
  }
  function mulaiLive() {
    var a = A; if (live) live.stop();
    function geser(h) { if (h === 'bolong') { gantiTf(S.tf, true); return false; } return true; }
    live = new X.Live({ bursa: a.bursa, pasar: a.pasar, simbol: a.src.simbol, tf: S.tf, info: a.info, status: keadaan,
      candle: function (k) { var jaga = Date.now() - tTik < 1500; if (A !== a || !geser(grafik.tambah(k, jaga)) || jaga) return; var d = grafik.data(); if (k.t >= d.t[d.t.length - 1]) hargaBaru(k.c); },
      tik: function (l) { tTik = Date.now(); if (A !== a || !geser(grafik.tik(l))) return; hargaBaru(l[l.length - 1].p); denyut(); } });
  }
  var tTik = 0, tDenyut = 0; function denyut() { var w = Date.now(), el = $('keadaan'); if (w - tDenyut < 420) return; tDenyut = w; el.classList.remove('tik'); void el.offsetWidth; el.classList.add('tik'); } // titik di samping nama bursa berdenyut tiap ada transaksi
  var KD = { live: ['live', 'Live dari {b}'], sambung: ['', 'Menyambung ke {b}'], berkala: ['berkala', 'Tiap detik dari {b}'], putus: ['putus', 'Terputus dari {b}'] }; // T('Live dari {b}') T('Menyambung ke {b}') T('Tiap detik dari {b}') T('Terputus dari {b}')
  function keadaan(s) { var k = KD[s] || KD.sambung; $('keadaan').className = 'keadaan ' + k[0]; $('keadaan').textContent = T(k[1], { b: A ? A.bursa : '' }); }
  $('tf').addEventListener('click', function (e) { var b = e.target.closest('[data-tf]'); if (b && A && b.dataset.tf !== S.tf) { BP.getar(); gantiTf(b.dataset.tf); } });
  $('kanan').addEventListener('click', function () { grafik.kanan(); });
  $('penuh').innerHTML = IK('besar'); $('lapisTombol').innerHTML = IK('lapis');
  function layarPenuh(y) { document.body.classList.toggle('penuh', y); $('penuh').innerHTML = IK(y ? 'kecil' : 'besar'); $('penuh').setAttribute('aria-label', y ? T('Keluar dari layar penuh') : T('Layar penuh')); try { if (root.Android && Android.terjaga) Android.terjaga(y); } catch (e) { } }
  $('penuh').addEventListener('click', function () { layarPenuh(!document.body.classList.contains('penuh')); }); BP.pada('penuh', layarPenuh);

  var LAPIS = [['rencana', T('Rencana'), T('Entry, stop, dan patokan target'), 'entry'], ['posisi', T('Posisi saya'), 'Avg, TP, SL, LQ', 'putih'], ['level', T('Level'), T('Support dan resistance'), 'level'], ['profil', T('Profil volume'), 'POC, VAH, VAL', 'level'], ['ema20', 'EMA 20', '', 'ema20'], ['ema50', 'EMA 50', '', 'ema50'], ['ema200', 'EMA 200', '', 'ema200'], ['vwap', 'VWAP', T('Sejak ayunan terakhir dimulai'), 'vwap'], ['bb', 'Bollinger', '20, 2', 'bb'], ['rsi', 'RSI', T('Panel terpisah, 14'), 'ema50']];
  $('lapisTombol').addEventListener('click', function () {
    var L = BP.lembar('<div class="daftarS">' + LAPIS.map(function (l) { return '<button type="button" class="st" role="switch" data-lapis="' + l[0] + '" aria-checked="' + !!S.lapis[l[0]] + '"><i style="width:14px;height:4px;border-radius:2px;background:' + root.BPWarna[l[3]] + '"></i><span>' + l[1] + (l[2] ? '<small>' + l[2] + '</small>' : '') + '</span><i class="sakelar"></i></button>'; }).join('') + '</div>', { judul: T('Isi grafik') });
    L.onclick = function (e) { var b = e.target.closest('[data-lapis]'); if (!b) return; var k = b.dataset.lapis; S.lapis[k] = S.lapis[k] ? 0 : 1; b.setAttribute('aria-checked', !!S.lapis[k]); BP.getar(); BP.simpanSetelan(); lapisan(); };
  });
  function lapisan() {
    if (!A || !grafik || !grafik.data()) return; var g = [], r = A.r, s = !r.kurang && skDipilih(), kaki = !r.kurang && (r.arah.skor >= 0 ? r.q.naik : r.q.turun);
    if (S.lapis.level && !r.kurang) levelDekat().forEach(function (z) { g.push({ p: (z.lo + z.hi) / 2, w: 'level', gaya: 1, sumbu: false }); });
    if (S.lapis.profil && !r.kurang) { var pf = BP.profil(A); if (pf) { g.push({ p: pf.poc, w: 'entry', judul: 'POC', gaya: 0 }); g.push({ p: pf.vah, w: 'level', judul: 'VAH', gaya: 2 }); g.push({ p: pf.val, w: 'level', judul: 'VAL', gaya: 2 }); } }
    if (S.lapis.rencana && s) { g.push({ p: s.stop, w: 'turun', judul: A.spot && s.sisi < 0 ? T('Batal') : 'Stop', gaya: 2, auto: true }); g.push({ p: s.masuk || s.entry, w: 'entry', judul: A.spot && s.sisi < 0 ? T('Keluar') : 'Entry', tebal: 2, auto: true }); s.target.slice(0, 2).forEach(function (t, i) { g.push({ p: t.p, w: 'naik', judul: 'T' + (i + 1), gaya: 2, auto: i === 0 }); }); }
    if (S.lapis.posisi && A.pos) { var p = A.pos; g.push({ p: p.avg, w: 'putih', judul: p.sisi > 0 ? 'Avg long' : 'Avg short', tebal: 2, auto: true }); if (p.tp) g.push({ p: p.tp, w: 'naik', judul: 'TP', auto: true }); if (p.sl) g.push({ p: p.sl, w: 'turun', judul: 'SL', auto: true }); var lq = p.lq || (A.nilai && A.nilai.lq); if (lq && !A.spot) g.push({ p: lq, w: 'turun', judul: 'LQ', gaya: 3, tebal: 2, auto: true }); }
    grafik.garis(g); grafik.indikator(S.lapis, kaki ? kaki.t : null);
  }

  /* ---------- harga live ---------- */
  var kedip = null, tik = 0;
  function hargaBaru(p) {
    if (!A || !isFinite(p) || p <= 0) return; var naik = p > A.harga, beda = p !== A.harga, el = $('harga'), t = N.hp(p), n = t.replace(/\D/g, '').length; A.harga = p; el.textContent = t; el.dataset.p = n <= 6 ? 0 : n <= 8 ? 1 : 2; if (t.length !== A.pjg && el.clientWidth) { A.pjg = t.length; BP.muat($('kepala'), '.harga'); }
    if (beda) { el.className = 'harga ' + (naik ? 'kn' : 'kt'); clearTimeout(kedip); kedip = setTimeout(function () { el.className = 'harga'; }, 200); }
    if (A.dasar24) { var u = p / A.dasar24 - 1; $('ubah').innerHTML = BP.pil(u); $('ubah').className = 'pil ' + BP.arah(u); }
    var w = Date.now(); if (w - tik > 900) { tik = w; segarLive(); }
  }
  function segarLive() { if (!A || A.r.kurang) return; gambarPutusan(); segarRencana(); gambarPosisi(true); var k = $('level').querySelector('.lvkini b'); if (k) k.textContent = N.hp(A.harga); }

  /* ---------- gambar ---------- */
  var BUTUH = ['posisi', 'posisiRingkas', 'rencana', 'hitung', 'indikator', 'level', 'lonjakan'];
  function gambarSemua() {
    judul(A.pair, A.pasar); $('pasarPair').textContent = A.pair.nama + ' ' + (A.spot ? 'spot' : 'perpetual'); peringkat(); gambarLonceng(); hargaBaru(A.harga);
    if (A.r.kurang) {
      $('putusan').innerHTML = '<button type="button" class="netral" disabled><h2>' + IK('jam') + T('Riwayat harga belum cukup') + '</h2><p>' + T('Pair ini baru punya {n} candle 1 jam. Rencana butuh minimal 72, sekitar 3 hari sejak listing. Grafik live tetap bisa dipakai.', { n: A.r.ada }) + '</p></button>';
      BUTUH.forEach(function (k) { $(k).innerHTML = ''; $(k).hidden = true; }); $('rencana').hidden = false; $('rencana').innerHTML = '<div class="kosong"><b>' + T('Belum ada rencana') + '</b>' + T('Riwayat harganya belum cukup untuk dihitung.') + '</div>'; gambarStat(); gambarPasar(); gambarKaki(); return;
    }
    BUTUH.forEach(function (k) { $(k).hidden = false; }); A.putKunci = null;
    gambarPutusan(true); gambarPosisi(); gambarRencana(); gambarHitung(); gambarIndikator(); gambarLevel(); gambarPasar(); gambarStat(); gambarLonjakan(); gambarKaki(); lapisan();
  }
  function gambarLonceng() { var y = BP.dipantau().indexOf(A.pair.nama) >= 0 || root.BPAlarm.semua().some(function (o) { return o.pair === A.pair.nama && !(BP.P.bunyi || {})[o.id]; }), b = $('lonceng'); b.innerHTML = IK(y ? 'loncengIsi' : 'lonceng'); b.setAttribute('aria-pressed', y); b.setAttribute('aria-label', T('Notifikasi {a}', { a: A.pair.base })); }
  $('lonceng').addEventListener('click', function () { if (A) BP.lembarPantau(); }); BP.pada('atur', function () { if (A) gambarLonceng(); }); BP.pada('logo', function () { if (A) judul(A.pair, A.pasar); });

  var IKN = { aktif: 'entry', dekat: 'entry', awas: 'awas', naik: 'naik', turun: 'turun', netral: 'zona' };
  function gambarPutusan(paksa) {
    var p = N.putusan(A.r, A.harga, A.spot, tutupJam()), k = p.judul + p.isi; if (!paksa && k === A.putKunci) return; A.putKunci = k; A.put = p; var b = A.r.arah;
    $('putusan').innerHTML = '<button type="button" class="' + p.nada + '" data-panelke="rencana"><h2>' + IK(IKN[p.nada] || 'zona') + '<span>' + p.judul + '</span></h2><span class="lanjut">' + IK('kanan') + '</span><p>' + p.isi + '</p><div class="arah">' + [[T('1 jam'), b.h1], [T('4 jam'), b.h4], [T('Harian'), b.d1]].map(function (x) { var v = x[1] && x[1].skor, d = N.panah(x[1] ? v : null); return '<div>' + x[0] + '<b><span class="pn ' + (d > 0 ? 'u' : d < 0 ? 'd' : 'r') + '"></span>' + N.kataArah(x[1] ? v : null) + '</b></div>'; }).join('') + '</div></button>';
  }

  /* statistik ringkas */
  function gambarStat() {
    var i = A.info, r = A.r, a = [], k = A.kerumunan, d = S.stat === 'derivatif' && !A.spot; function c(n, v, w) { a.push('<div><small>' + n + '</small><b' + (w ? ' class="' + w + '"' : '') + '>' + v + '</b></div>'); }
    if (d) { c(T('Funding'), i.funding == null ? '-' : F.persenTanda(i.funding, 4), i.funding ? BP.arah(i.funding) : ''); c(T('Open interest'), i.oi ? F.ringkas(i.oi) : '-'); c(T('OI 24 jam'), k && k.oi24 != null ? F.persenTanda(k.oi24) : '-', k && k.oi24 != null ? BP.arah(k.oi24) : ''); var l = k && k.ls && k.ls[0]; c(T('Akun long'), l ? Math.round(l.long * 100) + '%' : '-'); c(T('Akun short'), l ? Math.round(100 - l.long * 100) + '%' : '-'); c(T('Leverage maks'), i.levMaks ? i.levMaks + 'x' : '-'); }
    else { c(T('Tertinggi 24j'), i.hi24 ? N.hp(i.hi24) : '-'); c(T('Terendah 24j'), i.lo24 ? N.hp(i.lo24) : '-'); c(T('Volume 24j'), F.ringkas(i.vol24 || 0)); if (!r.kurang) { var w = r.skenario[0] && r.skenario[0].saring, m = w && w.m7; c(T('Ayunan 1 jam'), F.persen(r.A / A.harga), w && w.liar ? 'turun' : ''); c(T('7 hari'), m == null ? '-' : F.persenTanda(m), m == null ? '' : BP.arah(m)); c(T('RSI 1 jam'), r.x.i1.rsi[r.i] == null ? '-' : r.x.i1.rsi[r.i].toFixed(0)); } }
    $('statistik').innerHTML = '<div class="kartu stt"><div class="sttAtas"><h3>' + T('Statistik') + '</h3>' + (A.spot ? '' : '<div class="seg" role="radiogroup" aria-label="' + T('Statistik') + '"><button type="button" role="radio" data-stat="harga" aria-checked="' + !d + '">' + T('Harga') + '</button><button type="button" role="radio" data-stat="derivatif" aria-checked="' + d + '">' + T('Derivatif') + '</button></div>') + '</div><div class="kisi">' + a.join('') + '</div></div>'; BP.muat($('statistik'), '.kisi b,.kisi small');
  }
  $('statistik').addEventListener('click', function (e) { var b = e.target.closest('[data-stat]'); if (b) { S.stat = b.dataset.stat; BP.simpanSetelan(); BP.getar(); gambarStat(); } });

  /* pair ini di semua bursa: harga, funding, volume. Ketuk untuk memindahkan grafik ke bursa itu */
  var jamLain = null;
  function muatLain() {
    var a = A, no = urutan; clearTimeout(jamLain); if (!a) return; a.tLain = Date.now();
    X.semua(a.pair, a.pasar, function (b, h, j) { if (A !== a) return; if (h) { a.lain[b] = h; delete a.gagalLain[b]; } else { if (b !== a.bursa) delete a.lain[b]; a.gagalLain[b] = j; } gambarLain(); BP.panggil('lain', b); }).catch(function () { }).then(function () { if (A === a && no === urutan) jamLain = setTimeout(function () { if (A === a && BP.layar === 'pair' && !document.hidden) muatLain(); }, 60000); });
  }
  BP.pada('lepas', function () { clearTimeout(jamLain); }); BP.pada('bangun', function () { if (BP.layar === 'pair' && A && A.lain) muatLain(); });
  function gambarLain() {
    var el = $('bursaLain'), l = A.lain, a = Object.keys(l).map(function (b) { return l[b]; }).sort(function (x, y) { return y.info.vol24 - x.info.vol24; }), tot = 0, lo = Infinity, hi = 0, n = X.URUT[A.pasar].length, g = Object.keys(A.gagalLain), tk = g.filter(function (b) { return A.gagalLain[b] === 'takada' && b !== A.bursa; }), pt = g.filter(function (b) { return A.gagalLain[b] !== 'takada' && b !== A.bursa; });
    if (a.length < 2 && a.length + g.length < n) { el.innerHTML = '<div class="kartu stt"><div class="sttAtas"><h3>' + T('Semua bursa') + '</h3></div><p class="kecil" style="padding-bottom:10px">' + T('Memeriksa {n} bursa', { n: n }) + '</p></div>'; return; }
    var h = a.map(function (x) { var i = x.info, p = i.harga / x.kali, y = x.bursa === A.bursa, f = i.funding == null ? null : i.funding * 8 / (i.siklus || 8); tot += i.vol24 || 0; lo = Math.min(lo, p); hi = Math.max(hi, p);
      return '<button type="button" class="blk' + (y ? ' ini' : '') + '" data-bursa="' + x.bursa + '"' + (x.kali > 1 ? ' disabled' : '') + '><span>' + x.bursa + (y ? '<small>' + T('grafik') + '</small>' : '') + '</span><span>' + N.hp(p) + '</span>' + (A.spot ? '' : '<span class="' + (f ? BP.arah(f) : '') + '">' + (f == null ? '-' : F.persenTanda(f, 3)) + '</span>') + '<span>' + F.ringkas(i.vol24 || 0) + '</span></button>'; }).join('');
    A.volSemua = tot; var ket = N.kal(T('Volume gabungan {a} USDT.', { a: F.ringkas(tot) }), a.length > 1 ? T('Selisih harga antar bursa {p}.', { p: F.persen(hi / lo - 1, 2) }) : '', T('Ketuk bursa untuk memindahkan grafik ke sana.'), tk.length ? T('Tidak ada di {b}.', { b: tk.join(', ') }) : '', pt.length ? T('Tidak tersambung: {b}.', { b: pt.join(', ') }) : '');
    el.innerHTML = '<div class="kartu stt"><div class="sttAtas"><h3>' + T('Semua bursa') + '</h3><span class="t3 kecil">' + T('{a} dari {n}', { a: a.length, n: n }) + '</span></div><div class="blk kpl' + (A.spot ? ' sp' : '') + '"><span></span><span>' + T('Harga') + '</span>' + (A.spot ? '' : '<span>' + T('Funding 8j') + '</span>') + '<span>' + T('Volume') + '</span></div><div class="' + (A.spot ? 'sp' : '') + '">' + h + '</div><p class="kecil">' + ket + '</p></div>';
  }
  $('bursaLain').addEventListener('click', function (e) { var b = e.target.closest('[data-bursa]'); if (!b || b.disabled || !A || b.dataset.bursa === A.bursa) return; BP.getar(); BP.buka(A.nama, { nama: true, bursa: b.dataset.bursa }); });

  /* tangga harga: penggaris berskala di kiri, angka di kanan */
  var WJ = { target: 'cNaik', tp: 'cNaik', entry: 'kuning', stop: 'cTurun', sl: 'cTurun', lq: 'cTurun', avg: 't1', kini: 't1' }, TT = 52;
  function langkah(j) { var e = Math.pow(10, Math.floor(Math.log10(j / 9))), m = j / 9 / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }
  function urutKini(a) { return a.concat([{ p: A.harga, nm: T('Harga sekarang'), jenis: 'kini' }]).sort(function (x, y) { return y.p - x.p || (x.jenis === 'kini' ? 1 : -1); }); }
  function tangga(baris, pita) { // baris: [{p, nm, jenis, kt, kt2}]
    var a = urutKini(baris), n = a.length, tinggi = n * TT, hi = a[0].p, lo = a[n - 1].p, j = hi - lo || hi * 0.01; hi += j * 0.04; lo -= j * 0.04; function y(p) { return 8 + (hi - p) / (hi - lo) * (tinggi - 16); }
    var s = '<rect x="8" y="0" width="20" rx="7" height="' + tinggi + '" style="fill:var(--isi)"/>', st = langkah(hi - lo), v, c = 0;
    pita.forEach(function (b) { var y1 = y(Math.max(b.a, b.b)), y2 = y(Math.min(b.a, b.b)); s += '<rect x="8" y="' + y1.toFixed(1) + '" width="20" rx="3" height="' + Math.max(2, y2 - y1).toFixed(1) + '" style="fill:var(--' + b.w + ')" opacity="' + (b.o || 0.5) + '"/>'; });
    for (v = Math.ceil(lo / st) * st; v < hi && c < 40; v += st, c++) s += '<line x1="8" x2="' + (Math.round(v / st) % 5 === 0 ? 18 : 13) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" style="stroke:var(--t1)" opacity=".34"/>';
    a.forEach(function (b, i) { var y1 = y(b.p), y2 = i * TT + TT / 2, k = b.jenis === 'kini', w = 'var(--' + WJ[b.jenis] + ')'; s += '<path ' + (k ? 'class="gk" ' : '') + 'd="M' + (k ? 32 : 8) + ' ' + y1.toFixed(1) + 'H37L64 ' + y2 + 'H79" fill="none" style="stroke:' + w + '" stroke-linejoin="round" stroke-width="' + (b.jenis === 'entry' || b.jenis === 'avg' ? 2.4 : 1.5) + '"' + (b.jenis === 'lq' ? ' stroke-dasharray="3 3"' : '') + (k ? ' opacity=".6"' : '') + '/>' + (k ? '<path class="pk" d="M0 0" style="fill:' + w + '"/>' : ''); });
    var li = a.map(function (b) { var isi = '<span class="nm">' + b.nm + '</span><span class="pr">' + N.hp(b.p) + '</span>' + (b.kt || b.kt2 ? '<span class="kt"><span>' + (b.kt || '') + '</span><span>' + (b.kt2 || '') + '</span></span>' : ''); return '<li>' + (b.jenis === 'kini' ? '<div class="kini">' + isi + '</div>' : '<button type="button" class="j-' + b.jenis + '" data-salin="' + b.p.toFixed(A.dec) + '" aria-label="' + T('Salin {a}', { a: b.nm + ' ' + N.hp(b.p) }) + '">' + isi + '</button>') + '</li>'; }).join('');
    return { html: '<div class="tangga"><svg aria-hidden="true">' + s + '</svg><ul>' + li + '</ul></div>', urut: a.map(function (b) { return b.nm; }).join('|'), hi: hi, lo: lo, tinggi: tinggi, y: y, ik: a.map(function (b) { return b.jenis; }).indexOf('kini') };
  }
  function letakKini(el, t, baris) { var y = Math.max(6, Math.min(t.tinggi - 6, t.y(A.harga))), g = el.querySelector('.gk'), k = el.querySelector('.pk'), pr = el.querySelector('.kini .pr'); if (g) g.setAttribute('d', 'M32 ' + y.toFixed(1) + 'H37L64 ' + (t.ik * TT + TT / 2) + 'H79'); if (k) k.setAttribute('d', 'M28 ' + y.toFixed(1) + 'l7 -5v10z'); if (pr) pr.textContent = N.hp(A.harga);
    if (baris) { var o = urutKini(baris); el.querySelectorAll('li').forEach(function (li, i) { var k = li.querySelectorAll('.kt>span'), b = o[i]; if (k[0] && b && k[0].textContent !== (b.kt || '')) k[0].textContent = b.kt || ''; if (k[1] && b && k[1].textContent !== (b.kt2 || '')) k[1].textContent = b.kt2 || ''; }); } }

  /* ---------- rencana ---------- */
  function daftarSk() { var a = A.put && A.put.aktif; return A.r.skenario.map(function (s) { return a && s.jenis === a.jenis && s.sisi === a.sisi ? a : s; }); } // setup aktif memakai angkanya saat terpicu
  function skDipilih() { var d = daftarSk(); return d[Math.min(A.sk, d.length - 1)]; }
  function barisSk(s) {
    var L = s.sisi > 0, jual = A.spot && !L, e = s.masuk || s.entry, R = Math.abs(e - s.stop), b = [];
    b.push({ p: s.stop, jenis: 'stop', nm: jual ? T('Batal keluar') : T('Stop awal'), kt: T('{p} dari entry', { p: F.persenTanda(s.stop / e - 1) }), kt2: jual ? '' : '−1R' });
    b.push({ p: e, jenis: 'entry', nm: jual ? T('Keluar') : 'Entry', kt: s.zona ? T('zona {z}', { z: N.zn(s.zona) }) : L ? T('tutup di atas {x}', { x: N.hp(s.batas) }) : T('tutup di bawah {x}', { x: N.hp(s.batas) }) });
    s.target.forEach(function (t, i) { b.push({ p: t.p, jenis: 'target', nm: jual ? 'Support ' + (i + 1) : T('Patokan {n}', { n: i + 1 }), kt: T('{p} dari entry', { p: F.persenTanda(t.p / e - 1) }), kt2: jual ? '' : F.r(Math.abs(t.p - e) / R) }); }); return b;
  }
  var WM = { kuat: 'baik', cukup: '', lemah: 'awas', jangan: 'bahaya' };
  function gambarRencana() {
    if (!A || A.r.kurang) return; var d = daftarSk(), i = Math.min(A.sk, d.length - 1), s = d[i], el = $('rencana'); if (!s) { el.innerHTML = ''; return; }
    var e = s.masuk || s.entry, TG = s.target, akhir = TG.length ? TG[TG.length - 1].p : e, jual = A.spot && s.sisi < 0, m = N.mutu(s);
    A.tg = tangga(barisSk(s), [{ a: e, b: s.stop, w: 'cTurun' }, { a: e, b: akhir, w: 'cNaik' }].concat(s.zona ? [{ a: s.zona.lo, b: s.zona.hi, w: 'cZona', o: 0.9 }] : []));
    var h = '<div class="tab" role="tablist" aria-label="' + T('Skenario') + '">' + d.map(function (x, k) { return '<button type="button" role="tab" data-sk="' + k + '" aria-selected="' + (k === i) + '"><span><i class="pn ' + (x.sisi > 0 ? 'u' : 'd') + '"></i>' + N.sisi(x, A.spot) + '</span><span>' + N.tab(x) + '</span><b>' + N.hp(x.masuk || x.entry) + '</b></button>'; }).join('') + '</div>';
    h += '<div class="catat ' + WM[m.k] + '"><b>' + m.judul + '</b><br>' + m.isi + '</div><p class="stat"></p>' + A.tg.html + '<p class="petunjuk">' + (jual ? '' : T('R adalah kelipatan jarak stop: 2R berarti untung dua kali risikonya.') + ' ') + T('Ketuk angka untuk menyalin.') + '</p>';
    var pr = [[jual ? T('Kapan keluar') : T('Kapan masuk'), N.kapan(s)], [T('Kenapa di harga ini'), N.alasan(s)], [jual ? T('Kapan batal keluar') : T('Kenapa stop di situ'), N.alasanStop(s, A.r.A)]]; if (!jual) pr.push([T('Cara keluar'), N.keluar(s, A.r.A)]); pr.push([T('Batalkan rencana kalau'), N.batal(s)]);
    if (TG.length) pr.push([T('Patokan harga'), TG.map(function (t) { return N.namaTarget(t, s.sisi > 0); }).join('<br>')]);
    if (s.jenis !== 'berbalik') pr.push([T('Di pair ini sendiri'), A.trades ? N.rekam(E.ringkasRekam(A.trades, s.jenis, s.sisi, true), A.hari) : T('Menghitung')]);
    if (!A.spot) { var lm = E.levAman(e, s.stop, A.info.mmr); pr.push([T('Batas leverage'), T('Paling tinggi {n}x. Di atas itu likuidasi bisa datang sebelum stop yang berjarak {p}.', { n: Math.min(lm, A.info.levMaks || lm), p: F.persen(Math.abs(e - s.stop) / e) })]); }
    el.innerHTML = h + '<dl class="jelas">' + pr.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>'; BP.muat(el, '.tab b'); A.skAda = s; segarRencana();
  }
  function segarRencana() {
    var el = $('rencana'), s = skDipilih(); if (!s || !A.tg || !el.querySelector('.tangga')) return; if (s !== A.skAda && !(s.jenis === A.skAda.jenis && s.masuk === A.skAda.masuk && s.entry === A.skAda.entry)) return gambarRencana();
    if (urutKini(barisSk(s)).map(function (b) { return b.nm; }).join('|') !== A.tg.urut || A.harga > A.tg.hi || A.harga < A.tg.lo) return gambarRencana(); letakKini(el.querySelector('.tangga'), A.tg);
    var st = s.masuk ? { t: N.kal(T('Terpicu pukul {j} di {p}.', { j: F.jam(s.sejak), p: N.hp(s.masuk) }), s.sisi * (N.batasKejar(s) - A.harga) > 0 ? T('Masih dalam batas entry sampai {x}.', { x: N.hp(N.batasKejar(s)) }) : T('Harga sudah terlalu jauh untuk masuk.')), n: 'aktif' } : N.status(s, A.harga, tutupJam()), p = el.querySelector('.stat'); if (p.textContent !== st.t) { p.textContent = st.t; p.className = 'stat ' + st.n; }
  }
  $('rencana').addEventListener('click', function (e) { var b = e.target.closest('[data-sk]'); if (b) { A.sk = +b.dataset.sk; BP.getar(); gambarRencana(); gambarHitung(); lapisan(); } });

  /* ukuran posisi */
  function gambarHitung() {
    var s = skDipilih(), el = $('hitung'); if (!s || (A.spot && s.sisi < 0)) { el.hidden = true; el.innerHTML = ''; return; } el.hidden = false; var maks = A.info.levMaks || 20; if (S.lev > maks) S.lev = maks;
    el.innerHTML = '<h3>' + T('Berapa besar posisinya') + '</h3><div class="isian"><label>' + T('Modal') + ' (' + A.pair.quote + ')<input id="hModal" inputmode="decimal" autocomplete="off" value="' + S.modal + '"></label><label>' + T('Risiko per sinyal') + ' (%)<input id="hRisiko" inputmode="decimal" autocomplete="off" value="' + S.risiko + '"></label>' + (A.spot ? '' : '<label class="geser"><div><span>' + T('Leverage') + '</span><output id="hLevT"></output></div><input id="hLev" type="range" min="1" max="' + maks + '" step="1" value="' + S.lev + '"></label>') + '</div><div id="hHasil"></div>'; hitungHasil();
  }
  function hitungHasil() {
    var s = skDipilih(), e = s.masuk || s.entry, q = A.pair.quote, b = esc(A.pair.base), lev = A.spot ? 1 : S.lev, PT = N.UJI.porto; if ($('hLev')) { $('hLevT').textContent = lev + 'x'; $('hLev').style.setProperty('--isi-geser', ((lev - 1) / Math.max(1, $('hLev').max - 1) * 100) + '%'); }
    if (!(S.modal > 0) || !(S.risiko > 0)) { $('hHasil').innerHTML = '<p class="catat">' + T('Isi modal dan risiko dengan angka lebih dari 0.') + '</p>'; return; }
    var u = E.ukuran({ modal: S.modal, risiko: S.risiko, lev: lev, entry: e, stop: s.stop, fee: A.info.fee, mmr: A.info.mmr, sisi: s.sisi, target: s.target.map(function (t) { return t.p; }) }), k = A.info.kontrak; A.uk = u;
    var bar = [[T('Size'), F.jumlah(u.qty) + ' ' + b + (k && k !== 1 ? '<br><small>' + (u.qty / k >= 1 ? T('{n} kontrak', { n: F.jumlah(Math.floor(u.qty / k)) }) : T('kurang dari 1 kontrak ({a})', { a: F.jumlah(k) + ' ' + b })) + '</small>' : '')], [T('Nilai posisi'), F.uang(u.nilai) + ' ' + q]]; if (!A.spot) bar.push([T('Margin di {n}x', { n: lev }), F.uang(u.margin) + ' ' + q]); bar.push([T('Rugi kalau kena stop, termasuk fee'), '<span class="turun">−' + F.uang(u.rugi) + ' ' + q + '</span>']); if (u.liq != null && u.liq > 0) bar.push([T('Perkiraan likuidasi'), N.hp(u.liq)]);
    var h = '<table class="hasil">' + bar.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
    if (u.liqDulu) h += '<p class="catat bahaya"><b>' + T('Likuidasi datang sebelum stop.') + '</b> ' + T('Di {n}x posisi ditutup bursa di {a}, padahal stop di {b}. Turunkan ke {m}x atau kurang.', { n: lev, a: N.hp(u.liq), b: N.hp(s.stop), m: u.levAman }) + '</p>'; else if (lev > u.levAman) h += '<p class="catat"><b>' + T('Jarak likuidasi ke stop tipis.') + '</b> ' + T('Batas yang longgar untuk stop ini {m}x.', { m: u.levAman }) + '</p>';
    if (!u.cukup) h += '<p class="catat">' + (A.spot ? '<b>' + T('Modal tidak cukup.') + '</b> ' + T('Beli maksimal {a}, risikonya jadi lebih kecil dari {p}%.', { a: F.uang(S.modal) + ' ' + q, p: S.risiko }) : '<b>' + T('Margin melebihi modal.') + '</b> ' + T('Pakai minimal {n}x atau kecilkan risikonya.', { n: u.levMin })) + '</p>';
    h += '<p class="' + (S.risiko > 1 ? 'catat bahaya' : 'petunjuk') + '">' + (S.risiko > 1 ? '<b>' + T('Risiko {p}% terlalu besar.', { p: S.risiko }) + '</b> ' : '') + T('Di simulasi {a}–{b}, penurunan terdalam {n}R. Dengan risiko {p}% per sinyal itu setara {m} modal.', { a: PT.dari, b: PT.sampai, n: PT.turun, p: S.risiko, m: F.persen(Math.min(0.99, 1 - Math.pow(1 - S.risiko / 100, PT.turun)), 0) }) + '</p>';
    $('hHasil').innerHTML = h + '<button type="button" class="tbl penuhLebar" id="hPakai" style="margin-top:14px">' + T('Catat sebagai posisi saya') + '</button>';
  }
  $('hitung').addEventListener('input', function (e) { var t = e.target; if (t.id === 'hModal') { S.modal = F.angka(t.value) || 0; S.modalDiisi = 1; } if (t.id === 'hRisiko') S.risiko = F.angka(t.value) || 0; if (t.id === 'hLev') S.lev = +t.value; BP.simpanSetelan(); hitungHasil(); });
  $('hitung').addEventListener('click', function (e) { if (!e.target.closest('#hPakai')) return; var s = skDipilih(), u = A.uk; formPosisi({ sisi: s.sisi, size: u.qty, margin: A.spot ? null : u.margin, avg: s.masuk || s.entry, tp: null, sl: s.stop, lq: null }); });

  /* ---------- posisi di pair ini ---------- */
  function gambarPosisi(hanyaLive) {
    var el = $('posisi'), rk = $('posisiRingkas'), pos = A.pos;
    if (!pos) { if (!hanyaLive) { el.innerHTML = '<div class="kosong"><b>' + T('Belum ada posisi di {a}', { a: esc(A.pair.base) }) + '</b>' + T('Salin angkanya dari bursa. Aplikasi menilai jarak likuidasi, letak SL, dan risikonya.') + '<br><button type="button" class="tbl utama" data-posisi="1"><span>' + T('Isi posisi') + '</span></button></div>'; rk.innerHTML = '<button type="button" class="tawar" data-posisi="1">' + IK('posisi') + '<span><b>' + T('Punya posisi di sini?') + '</b><small>' + T('Isi untuk dinilai dan dijaga') + '</small></span><i class="tbl utama" style="font-style:normal"><span>' + T('Isi') + '</span></i></button>'; } A.nilai = null; return; }
    var v = A.nilai = Q.nilai(pos, A.r, { harga: A.harga, mmr: A.info.mmr, fee: A.info.fee, spot: A.spot }), q = A.pair.quote, L = pos.sisi > 0, w = BP.arah(v.pnl);
    var b = barisPos(pos, v, q), n = A.vonis = N.posisi(v, pos, A.r, { harga: A.harga, base: esc(A.pair.base), quote: q, modal: S.modal, risiko: S.risiko, bawaan: S.modal === 100 && !S.modalDiisi, spot: A.spot, funding: A.info.funding, siklus: A.info.siklus, fee: A.info.fee }), pnl = '<b class="' + w + '">' + F.uangTanda(v.pnl) + ' ' + q + '</b><span class="' + w + '">' + F.persenTanda(v.roi) + '</span>', vo = vonis(n), ck = periksaHtml(n);
    var ringkas = '<i class="tg ' + n.n + '">' + IK(IV[n.n]) + '</i><span><b>' + (A.spot ? 'Spot' : L ? 'Long' : 'Short') + (v.lev ? ' ' + Math.round(v.lev) + 'x' : '') + ', avg ' + N.hp(pos.avg) + '</b><small>' + n.judul + '</small></span><span style="flex:none;text-align:end;padding-inline-end:8px" class="' + w + '"><b>' + F.uangTanda(v.pnl) + '</b><small class="' + w + '">' + F.persenTanda(v.roi) + '</small></span>'; if (rk._h !== ringkas) { rk._h = ringkas; rk.innerHTML = '<button type="button" class="tawar" data-panelke="posisi">' + ringkas + '</button>'; }
    BP.simpan('vonis.' + A.pasar + '.' + A.pair.nama, { n: n.n, j: n.judul, t: kini() });
    if (hanyaLive && el.querySelector('.pnl') && A.tp && A.harga <= A.tp.hi && A.harga >= A.tp.lo && urutKini(b).map(function (x) { return x.nm; }).join('|') === A.tp.urut) { ganti(el.querySelector('.pnl'), pnl); ganti(el.querySelector('.vonisW'), vo); ganti(el.querySelector('.periksaW'), ck); letakKini(el.querySelector('.tangga'), A.tp, b); return; }
    var pita = []; if (pos.sl) pita.push({ a: pos.avg, b: pos.sl, w: 'cTurun' }); else if (v.lq) pita.push({ a: pos.avg, b: v.lq, w: 'cTurun' }); if (pos.tp) pita.push({ a: pos.avg, b: pos.tp, w: 'cNaik' }); A.tp = tangga(b, pita);
    el.innerHTML = '<div class="judulbaris"><h3>' + (A.spot ? T('Posisi spot') : L ? T('Posisi long') : T('Posisi short')) + '</h3><button type="button" class="tbl kecilan" data-posisi="1">' + IK('ubah') + T('Ubah') + '</button></div><div class="pnl"></div><div class="vonisW"></div>' + A.tp.html + '<div class="periksaW"></div><button type="button" class="tbl penuhLebar" data-tutup-posisi="1">' + T('Posisi sudah ditutup') + '</button>';
    ganti(el.querySelector('.pnl'), pnl); ganti(el.querySelector('.vonisW'), vo); ganti(el.querySelector('.periksaW'), ck); letakKini(el.querySelector('.tangga'), A.tp);
  }
  function ganti(el, h) { if (el._h !== h) { el._h = h; el.innerHTML = h; } }
  function barisPos(pos, v, q) {
    var b = [{ p: pos.avg, jenis: 'avg', nm: 'Avg. price', kt: F.jumlah(pos.size) + ' ' + esc(A.pair.base), kt2: v.lev ? Math.round(v.lev) + 'x' : '' }];
    if (pos.tp) b.push({ p: pos.tp, jenis: 'tp', nm: 'TP', kt: T('{p} dari harga', { p: F.persenTanda(pos.tp / A.harga - 1) }), kt2: F.uangTanda(v.diTp) + ' ' + q }); if (pos.sl) b.push({ p: pos.sl, jenis: 'sl', nm: 'SL', kt: T('{p} dari harga', { p: F.persenTanda(pos.sl / A.harga - 1) }), kt2: F.uangTanda(v.diSl) + ' ' + q }); if (v.lq) b.push({ p: v.lq, jenis: 'lq', nm: v.lqKira ? T('LQ, perkiraan') : 'LQ', kt: T('{p} dari harga', { p: F.persenTanda(v.lq / A.harga - 1) }), kt2: '−' + F.uang(pos.margin) + ' ' + q }); return b;
  }
  var IV = { aman: 'perisai', jaga: 'perisaiAwas', bahaya: 'awas' }, IC = { ok: 'oke', awas: 'peringatan', bahaya: 'bahaya', info: 'info' };
  function vonis(n) { return '<div class="vonis ' + n.n + '"><h2>' + IK(IV[n.n]) + '<span>' + n.judul + '</span></h2><p>' + n.isi + '</p><h4>' + T('Yang bisa kamu lakukan') + '</h4>' + (n.langkah.length > 1 ? '<ol>' + n.langkah.map(function (l) { return '<li><span>' + l + '</span></li>'; }).join('') + '</ol>' : '<p class="satu">' + n.langkah[0] + '</p>') + '</div>'; }
  function periksaHtml(n) { return n.periksa.length ? '<h3>' + T('Yang diperiksa') + '</h3><ul class="periksa kartu">' + n.periksa.map(function (c) { return '<li class="' + c.n + '">' + IK(IC[c.n]) + '<div><b>' + c.j + '</b><p>' + c.t + '</p></div></li>'; }).join('') + '</ul><p class="petunjuk">' + T('Hitungan teknikal dari data publik, bukan nasihat keuangan. LQ yang berlaku adalah yang tertulis di bursa.') + '</p>' : ''; }
  document.addEventListener('click', function (e) { if (!A || A.r.kurang) return; if (e.target.closest('[data-posisi]')) formPosisi(A.pos); if (e.target.closest('[data-tutup-posisi]')) BP.tutupPosisi(A.pasar, A.pair.nama, A.nilai ? A.nilai.pnl : null, function () { A.pos = null; S.lapis.rencana = 1; BP.simpanSetelan(); gambarPosisi(); lapisan(); }); });

  var fp = null;
  function isiAngka(v, harga) { return v == null || v === '' ? '' : harga ? (+v).toFixed(A.dec) : String(+(+v).toPrecision(10)); }
  function formPosisi(d) {
    d = d || { sisi: A.r.arah.sisi < 0 && !A.spot ? -1 : 1 }; fp = { sisi: d.sisi || 1 }; var q = A.pair.quote, b = esc(A.pair.base), c = N.hp(A.harga);
    function k(id, nm, v, harga, ph) { return '<label>' + nm + '<input id="f_' + id + '" inputmode="decimal" autocomplete="off" value="' + isiAngka(v, harga) + '" placeholder="' + ph + '"><em hidden></em></label>'; }
    var L = BP.lembar((A.spot ? '' : '<div class="seg" role="radiogroup" aria-label="' + T('Arah posisi') + '"><button type="button" role="radio" data-sisi="1" aria-checked="' + (fp.sisi > 0) + '">Long</button><button type="button" role="radio" data-sisi="-1" aria-checked="' + (fp.sisi < 0) + '">Short</button></div>') + '<div class="isian">' + k('size', T('Size') + ' (' + b + ')', d.size && (d.size >= 100 ? Math.floor(d.size) : d.size), false, '70,000') + (A.spot ? '' : k('margin', T('Margin') + ' (' + q + ')', d.margin && +(+d.margin).toFixed(4), false, '2.6906')) + k('avg', T('Avg. price'), d.avg, true, c) + (A.spot ? '' : k('lq', T('Liq. price'), d.lq, true, T('boleh kosong'))) + k('tp', 'TP', d.tp, true, T('boleh kosong')) + k('sl', 'SL', d.sl, true, T('sebaiknya diisi')) + '</div><p class="kecil" id="fInfo"></p><button type="button" class="tbl utama penuhLebar" data-l="simpan"><span>' + T('Simpan posisi') + '</span></button>', { judul: T('Posisi {a}', { a: esc(A.nama) }) });
    L.onclick = function (e) { var s = e.target.closest('[data-sisi]'); if (s) { fp.sisi = +s.dataset.sisi; L.querySelectorAll('[data-sisi]').forEach(function (x) { x.setAttribute('aria-checked', x === s); }); BP.getar(); infoForm(); } if (e.target.closest('[data-l=simpan]')) simpanPosisi(); };
    L.oninput = function (e) { infoForm(); var m = e.target.parentNode.querySelector('em'); if (m) { m.hidden = true; e.target.classList.remove('salah'); } };
    L.onkeydown = function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); var a = [].slice.call(L.querySelectorAll('input')), i = a.indexOf(e.target); if (a[i + 1]) a[i + 1].focus(); else simpanPosisi(); } }; infoForm();
  }
  BP.formPosisi = formPosisi;
  function bacaForm() {
    var o = { sisi: fp.sisi };['size', 'margin', 'avg', 'tp', 'sl', 'lq'].forEach(function (k) { var i = $('f_' + k); o[k] = i ? F.angka(i.value) || null : null; });
    // "70.000" ditulis gaya Indonesia: pilih pembacaan yang membuat leverage masuk akal
    var i = $('f_size'); if (o.size && o.margin && o.avg && /^\d{1,3}(\.\d{3})+$/.test(i.value.trim())) { var b = +i.value.replace(/\./g, ''), l1 = o.size * o.avg / o.margin, l2 = b * o.avg / o.margin; if (l1 < 0.9 && l2 >= 0.9 && l2 < 250) o.size = b; } return o;
  }
  function infoForm() {
    var o = bacaForm(), t = []; if (o.size && o.avg) t.push(T('Nilai posisi {a}.', { a: F.uang(o.size * o.avg) + ' ' + A.pair.quote })); if (!A.spot && o.size && o.avg && o.margin) { t.push(T('Leverage sekitar {n}x.', { n: Math.max(1, Math.round(o.size * o.avg / o.margin)) })); if (!o.lq) { var l = Q.lqDari(o.sisi, o.size, o.margin, o.avg, A.info.mmr); if (l > 0) t.push(T('Likuidasi kira-kira {a}.', { a: N.hp(l) })); } }
    $('fInfo').textContent = t.length ? N.kal.apply(null, t) : A.spot ? T('Salin angkanya dari aplikasi bursa.') : T('Salin angkanya dari halaman posisi di aplikasi bursa. Kalau LQ kosong, likuidasi diperkirakan dari margin.');
  }
  function simpanPosisi() {
    var o = bacaForm(), g = Q.periksa(o, { spot: A.spot, harga: A.harga }), ada = null;
    ['size', 'margin', 'avg', 'lq', 'tp', 'sl'].forEach(function (k) { var i = $('f_' + k); if (!i) return; var m = i.parentNode.querySelector('em'); m.hidden = !g[k]; m.textContent = g[k] || ''; i.classList.toggle('salah', !!g[k]); i.setAttribute('aria-invalid', !!g[k]); if (g[k] && !ada) ada = i; }); if (ada) { ada.focus(); return; }
    A.pos = o; S.lapis.posisi = 1; S.lapis.rencana = 0; BP.simpanSetelan(); BP.simpan('pos.' + A.pasar + '.' + A.pair.nama, o); BP.tutupLembar(); gambarPosisi(); lapisan(); BP.kabar(T('Posisi disimpan')); BP.panggil('posisi'); panel('posisi'); root.scrollTo(0, 0);
  }

  /* ---------- indikator, level, pasar ---------- */
  function gambarIndikator() {
    var d = N.indikator(A.r); A.indBuka = A.indBuka === undefined ? 'rsi' : A.indBuka;
    $('indikator').innerHTML = '<h3>' + T('Indikator') + '</h3><p class="kecil">' + T('Ketuk baris untuk membaca artinya di pair ini.') + '</p><div class="ind"><div class="bar kpl"><span></span>' + d.kolom.map(function (k) { return '<span>' + k + '</span>'; }).join('') + '</div>' + d.baris.map(function (b) { var y = b.id === A.indBuka; return '<button type="button" class="bar" data-ind="' + b.id + '" aria-expanded="' + y + '"><span>' + b.judul + '</span>' + b.sel.map(function (c) { return '<span class="' + (c.n || '') + '">' + (c.t || '') + '</span>'; }).join('') + '</button>' + (y ? '<p class="arti">' + b.arti + '</p>' : ''); }).join('') + '</div>';
  }
  $('indikator').addEventListener('click', function (e) { var b = e.target.closest('[data-ind]'); if (b) { A.indBuka = A.indBuka === b.dataset.ind ? null : b.dataset.ind; gambarIndikator(); var f = $('indikator').querySelector('[data-ind="' + b.dataset.ind + '"]'); if (f) f.focus({ preventScroll: true }); } });
  function levelDekat() { var z = A.r.q.level.filter(function (x) { return x.kuat >= 1; }), p = A.harga; return z.filter(function (x) { return x.lo > p; }).slice(0, 4).concat(z.filter(function (x) { return x.lo <= p; }).slice(-4)); }
  function kapital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function gambarLevel() {
    var p = A.harga, z = levelDekat(), at = z.filter(function (x) { return x.lo > p; }).reverse(), bw = z.filter(function (x) { return x.lo <= p; }).reverse();
    function b(x) { var m = (x.lo + x.hi) / 2, k = x.kuat >= 4 ? 3 : x.kuat >= 2 ? 2 : 1; return '<li><button type="button" data-salin="' + m.toFixed(A.dec) + '"><span class="n">' + N.zn(x) + '</span><span class="kuat" role="img" aria-label="' + T('{a} dari {b}', { a: k, b: 3 }) + '">' + [1, 2, 3].map(function (i) { return '<i' + (i <= k ? ' class="y"' : '') + '></i>'; }).join('') + '</span><span class="jr">' + F.persenTanda(m / p - 1) + '</span><span class="ts">' + kapital(N.namaLevel(x)) + '</span></button></li>'; }
    $('level').innerHTML = '<h3>' + T('Level harga') + '</h3><p class="kecil">' + T('Makin banyak garis biru, makin kuat levelnya: lebih sering diuji atau dari candle yang lebih besar.') + '</p><ul class="lv">' + (at.length ? at.map(b).join('') : '<li class="kecil">' + T('Tidak ada level tercatat di atas harga ini.') + '</li>') + '<li class="lvkini"><span>' + T('Harga sekarang') + '</span><b class="n">' + N.hp(p) + '</b></li>' + (bw.length ? bw.map(b).join('') : '<li class="kecil">' + T('Tidak ada level tercatat di bawah harga ini.') + '</li>') + '</ul>';
  }
  function gambarPasar() {
    if (A.spot) { $('pasar').innerHTML = ''; $('pasar').hidden = true; return; } $('pasar').hidden = false; var i = A.info; i.bursa = A.bursa; i.ubah = A.dasar24 ? A.harga / A.dasar24 - 1 : 0; var a = N.pasar(i, A.kerumunan, A.r.kurang ? { arah: { sisi: 0 } } : A.r, A.harga);
    $('pasar').innerHTML = '<h3>' + T('Posisi pasar futures') + '</h3>' + a.map(function (x) { return '<div class="ps"><div><span>' + x.n + '</span><b' + (x.w ? ' class="' + x.w + '"' : '') + '>' + x.v + '</b></div>' + (x.bar != null ? '<div class="dua"><i style="width:' + (x.bar * 100).toFixed(0) + '%"></i><i></i></div>' : '') + '<p>' + x.t + '</p></div>'; }).join('');
  }
  function gambarLonjakan() { var l = N.lonjakan(A.r.lonjakan); $('lonjakan').hidden = !l; if (l) $('lonjakan').innerHTML = '<h3>' + l.judul + '</h3><div class="kartu lonjak" style="margin-top:8px"><b>' + l.angka + '</b><p>' + l.isi + '</p></div>'; }
  function gambarKaki() { $('kaki').innerHTML = '<p>' + N.kal(A.r.t ? T('Data {b}, candle 1 jam terakhir ditutup {j}.', { b: A.bursa + ' ' + A.pasar, j: F.jam(A.r.t) + ' ' + F.zonaWaktu() }) : '', T('Rencana dihitung ulang tiap candle 1 jam ditutup, harga dan status berjalan live.')) + '</p><p>' + T('Hitungan teknikal, bukan nasihat keuangan. Hasil uji masa lalu tidak menjamin hasil berikutnya.') + '</p><p>' + T('Grafik memakai {a}.', { a: 'Lightweight Charts™ © TradingView, Inc., tradingview.com' }) + '</p>'; }
  BP.bagi = function () { if (!A || A.r.kurang) return BP.kabar(T('Belum ada analisa untuk dibagikan')); var t = N.ringkasan({ r: A.r, nama: A.nama, spot: A.spot, bursa: A.bursa, t: kini(), harga: A.harga, put: A.put, pos: A.pos }); if (root.Android && Android.bagikan) Android.bagikan(t); else BP.salin(t, T('Ringkasan disalin')); };
  root.BPuji = { S: S, A: function () { return A; }, segarkan: segarkan, grafik: function () { return grafik; } };
})(typeof self !== 'undefined' ? self : this);
