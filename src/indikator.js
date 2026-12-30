/* Evenkeel: RSI dan MACD semua koin. Keadaan indikator tiap koin disimpan di candle terakhir yang sudah tutup, lalu harga live tinggal melanjutkan satu langkah. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, X = root.BPFeed, IK = root.BPIkon, T = root.T, R = root.BPArus, KP = root.BPKap, Q = root.BPKategori, esc = BP.esc;
  var TF = [['15m', T('15 menit')], ['1h', T('1 jam')], ['4h', T('4 jam')], ['1d', T('1 hari')]], JML = [60, 120, 200];
  if (!S.iTf) S.iTf = '4h'; if (!S.iN) S.iN = 120; if (!S.iKat) S.iKat = 'semua';
  var K = {}, koin = [], no = 0, jalan = 0, antre = [], terakhir = 0, siar = null, live = false, mode = 'rsi', jam = null, pb = null, pilih = null, H = {}, gagal = 0, lembar = null;

  /* ---------- keadaan indikator ---------- */
  function mulaiDari(s, tf) { // dihitung ulang dari candle, sama dengan RSI 14 dan MACD 12, 26, 9 di grafik
    var dur = X.DUR[tf], n = s.t.length, i, d, g = 0, r = 0, a, b, sg, hs = [], j = BP.kini(); if (n && s.t[n - 1] + dur > j) n--; if (n < 40) return null;
    for (i = 1; i <= 14; i++) { d = s.c[i] - s.c[i - 1]; if (d > 0) g += d; else r -= d; } g /= 14; r /= 14; for (i = 15; i < n; i++) { d = s.c[i] - s.c[i - 1]; g = (g * 13 + Math.max(d, 0)) / 14; r = (r * 13 + Math.max(-d, 0)) / 14; }
    var E = root.BPEngine, t = s.c.slice(0, n), M = E.macd(t); a = E.ema(t, 12)[n - 1]; b = E.ema(t, 26)[n - 1]; sg = M.signal[n - 1]; hs = [1, 2, 3, 4].map(function (i) { return M.hist[n - i]; });
    return { g: g, r: r, a: a, b: b, sg: sg, hs: hs, c: s.c[n - 1], p: s.c[s.c.length - 1], tutup: s.t[n - 1] + 2 * dur, dur: dur };
  }
  function langkah(k) { // satu candle lagi dengan harga k.p
    var d = k.p - k.c, g = (k.g * 13 + Math.max(d, 0)) / 14, r = (k.r * 13 + Math.max(-d, 0)) / 14, a = k.a + (k.p - k.a) * 2 / 13, b = k.b + (k.p - k.b) * 2 / 27, m = a - b, sg = k.sg + (m - k.sg) * 2 / 10;
    return { g: g, r: r, a: a, b: b, sg: sg, hs: m - sg, rsi: r === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / r), nm: (m - sg) / k.p * 100, m: m / k.p * 100 };
  }
  function silang(k, v) { // [arah, berapa candle lalu]; hanya persilangan di candle ini atau candle sebelumnya
    if (v.hs > 0 !== k.hs[0] > 0) return [v.hs > 0 ? 1 : -1, 0]; if (k.hs[0] > 0 !== k.hs[1] > 0) return [k.hs[0] > 0 ? 1 : -1, 1]; return null;
  }

  /* ---------- mengambil candle ---------- */
  function kunci(b) { return S.iTf + b; }
  function susunKoin() { var m = BP.M.futures; if (!m) return []; return m.a.filter(function (r) { return !r.lain && r.p > 0 && (S.iKat === 'semua' || BP.kategori(r.base)[S.iKat]); }).sort(function (x, y) { return y.vol - x.vol; }).slice(0, S.iN).map(function (r) { return { b: r.base, s: r.sim, bursa: r.bursa, dasar: r.ubah != null ? r.p / (1 + r.ubah) : null, p: r.p }; }); }
  function perlu(k) { var x = K[kunci(k.b)]; return !x || x.kosong && Date.now() - x.kosong > 6e4 || !x.kosong && BP.kini() >= x.segar; }
  function kerja() {
    if (!antre.length || jalan >= (pb ? 8 : 4)) return; var beda = (pb ? 25 : 110) - (Date.now() - terakhir); if (beda > 0) return void setTimeout(kerja, beda + 2);
    var k = antre.shift(), n = no, tf = S.iTf, x = pb && pb[X.urai(k.b)[0]], y; jalan++; terakhir = Date.now();
    (x ? X.candle('Binance', 'futures', x[0], tf, 150, {}) : X.candle(k.bursa, 'futures', k.s, tf, 150, {})).then(function (s) {
      if (n !== no) return; y = mulaiDari(s, tf); if (!y) { K[tf + k.b] = { kosong: Date.now() }; return; } y.f = Math.pow(10, Math.round(Math.log10(y.p / k.p))); y.segar = y.tutup + 20 + Math.random() * 25; K[tf + k.b] = y; if (H[k.b]) y.p = H[k.b] * y.f;
    }, function (e) { if (n !== no) return; if (x && e.jenis !== 'takada') { pb = null; antre.push(k); return; } gagal++; K[tf + k.b] = { kosong: Date.now() }; }).then(function () { jalan--; if (n === no) kerja(); }); kerja();
  }
  function isi() { var lama = {}; antre.forEach(function (k) { lama[k.b] = 1; }); koin.forEach(function (k) { if (!lama[k.b] && perlu(k)) antre.push(k); }); kerja(); }

  function mulai() {
    if (siar || document.hidden || BP.layar !== 'analisa') return; var n = ++no; antre = []; jalan = 0; gagal = 0; koin = [];
    BP.muatPasar('futures', 12e4).catch(function () { return BP.M.futures; }).then(function (m) {
      if (n !== no) return; if (!m) { gambar(); return; } koin = susunKoin(); koin.forEach(function (k) { if (!H[k.b]) H[k.b] = k.p; });
      siar = new root.BPSiar({ koin: koin, harga: harga, status: function (y) { live = y; } }); clearInterval(jam); jam = setInterval(detak, 1000); gambar();
      var mulaiAmbil = false; function ambil() { if (mulaiAmbil || n !== no) return; mulaiAmbil = true; isi(); } R.peta('Binance').then(function (x) { if (!mulaiAmbil) pb = x; ambil(); }, ambil); setTimeout(ambil, 3500);
      KP.muat().catch(function () { });
    });
  }
  function stop() { no++; clearInterval(jam); jam = null; if (siar) siar.stop(); siar = null; live = false; antre = []; if (peta) peta.diam(); }
  function harga(b, p) { H[b] = p; var x = K[kunci(b)], t; if (!x || x.kosong) return; x.p = p * x.f; t = BP.kini(); if (t >= x.tutup && t < x.tutup + x.dur) { var v = langkah(x); x.g = v.g; x.r = v.r; x.a = v.a; x.b = v.b; x.sg = v.sg; x.hs = [v.hs].concat(x.hs.slice(0, 3)); x.c = x.p; x.tutup += x.dur; } }
  var ke = 0; function detak() { if (++ke % 10 === 0) isi(); gambar(); }

  /* ---------- isi layar ---------- */
  function data() { return koin.map(function (k) { var x = K[kunci(k.b)]; if (!x || x.kosong) return null; var v = langkah(x), p = H[k.b] || k.p; return { b: k.b, p: p, u: k.dasar ? p / k.dasar - 1 : null, rsi: v.rsi, nm: v.nm, sl: silang(x, v), kap: KP.dari(k.b, p) }; }).filter(Boolean); }
  function kapT(x) { return x == null ? '-' : '$' + (x >= 1e12 ? (x / 1e12).toFixed(2) + 'T' : x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : (x / 1e6).toFixed(1) + 'M'); }
  function nmT(x) { var a = Math.abs(x); return (x > 0 ? '+' : x < 0 ? '−' : '') + (a >= 10 ? a.toFixed(1) : a >= 0.1 ? a.toFixed(2) : a.toFixed(3)) + '%'; }
  var DF = { // daftar tiap kartu: judul, saringan, urutan, isi kolom terakhir
    jual: { ik: 'jenuhJual', w: 'naik', j: T('RSI jenuh jual'), k: 'RSI', ada: function (d) { return d.rsi < 30; }, urut: function (a, b) { return a.rsi - b.rsi; }, nol: T('Tidak ada koin dengan RSI di bawah 30 sekarang.') },
    beli: { ik: 'jenuhBeli', w: 'turun', j: T('RSI jenuh beli'), k: 'RSI', ada: function (d) { return d.rsi > 70; }, urut: function (a, b) { return b.rsi - a.rsi; }, nol: T('Tidak ada koin dengan RSI di atas 70 sekarang.') },
    bull: { ik: 'silang', w: 'naik', j: T('Persilangan bullish'), k: 'N-MACD', ada: function (d) { return d.sl && d.sl[0] > 0; }, urut: function (a, b) { return a.sl[1] - b.sl[1] || Math.abs(b.nm) - Math.abs(a.nm); }, nol: T('Tidak ada persilangan bullish di dua candle terakhir.') },
    bear: { ik: 'silang', w: 'turun', j: T('Persilangan bearish'), k: 'N-MACD', ada: function (d) { return d.sl && d.sl[0] < 0; }, urut: function (a, b) { return a.sl[1] - b.sl[1] || Math.abs(b.nm) - Math.abs(a.nm); }, nol: T('Tidak ada persilangan bearish di dua candle terakhir.') }
  };
  function saringan(n, d) { var f = DF[n]; return d.filter(f.ada).sort(f.urut); }
  function baris(n, d) {
    var ak = DF[n].k === 'RSI' ? '<span class="nr ' + (d.rsi < 30 ? 'naik' : 'turun') + '">' + d.rsi.toFixed(1) + '</span>' : '<b class="' + (d.nm >= 0 ? 'naik' : 'turun') + '">' + nmT(d.nm) + '</b><small>' + (d.sl[1] ? T('sudah tutup') : T('belum tutup')) + '</small>';
    return '<button type="button" class="ri" data-buka="' + esc(d.b) + 'USDT.P" data-panel-awal="indikator">' + BP.koin(d.b) + '<span class="id"><b>' + esc(d.b) + '</b><small>' + kapT(d.kap) + '</small></span><span class="hg"><b>' + F.harga(d.p) + '</b><small class="' + (d.u == null ? '' : BP.arah(d.u)) + '">' + (d.u == null ? '' : BP.pil(d.u)) + '</small></span><span class="ak">' + ak + '</span></button>';
  }
  function kartu(n, d, siap) {
    var f = DF[n], a = saringan(n, d);
    return '<section class="kartu kIn"><div class="kInJ"><i class="' + f.w + '">' + IK(f.ik) + '</i><h3>' + f.j + '</h3><button type="button" class="info" data-info="' + (f.k === 'RSI' ? 'rsi' : 'macd') + '" aria-label="' + T('Penjelasan') + '">' + IK('info') + '</button>' + (a.length > 3 ? '<button type="button" class="semua" data-semua="' + n + '">' + T('Semua') + '<small>' + a.length + '</small></button>' : '') + '</div><div class="kInK"><span>' + T('Kap pasar') + '</span><span>' + T('Harga') + '</span><span>' + f.k + '</span></div>' + (a.length ? a.slice(0, 3).map(function (x) { return baris(n, x); }).join('') : siap ? '<p class="nol">' + f.nol + '</p>' : [0, 1, 2].map(function () { return '<div class="ri"><span class="koin rangka"></span><span class="id"><span class="rangka" style="display:block;width:64px;height:14px"></span></span><span class="hg"><span class="rangka" style="display:block;width:58px;height:14px"></span></span><span class="ak"><span class="rangka" style="display:block;width:52px;height:24px"></span></span></div>'; }).join('')) + '</section>';
  }
  function gambar() {
    if (BP.layar !== 'analisa' || (mode !== 'rsi' && mode !== 'macd')) return; var d = data(), n = koin.length, siap = n > 0 && d.length >= n * 0.9, el = $('inKartu'), h = '', st = $('inStatus');
    if (!n && !BP.M.futures) { st.className = 'keadaan putus'; st.textContent = T('Tidak tersambung ke bursa'); } else { st.className = 'keadaan ' + (live ? 'live' : ''); st.textContent = siap || !n ? (live ? T('Live, {n} koin', { n: d.length }) : T('Menyambung ke bursa')) : T('Mengambil candle, {a} dari {n} koin', { a: d.length, n: n }); }
    h = mode === 'rsi' ? kartu('jual', d, siap) + kartu('beli', d, siap) : kartu('bull', d, siap) + kartu('bear', d, siap);
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
    $('inPetaJ').textContent = mode === 'rsi' ? T('Peta RSI') : T('Peta MACD'); var ada = KP.ada(); $('inSumbu').textContent = ada ? T('Kap pasar (USD)') : T('Volume 24 jam (USDT)');
    var vol = {}; if (!ada && BP.M.futures) BP.M.futures.a.forEach(function (r) { vol[r.base] = r.vol; });
    peta = peta || new Peta($('inPeta')); peta.isi(d.map(function (x) { return { id: x.b, x: ada ? x.kap : vol[x.b], y: mode === 'rsi' ? x.rsi : x.nm, d: x }; }).filter(function (x) { return x.x > 0; }), mode);
    if (lembar) isiLembar();
  }

  /* ---------- peta titik ---------- */
  var peta = null;
  function Peta(cv) {
    var g = cv.getContext('2d'), me = this, W = 0, Hh = 0, dpr = 1, P = {}, urut = [], jenis = 'rsi', raf = 0, lama = 0, warna = null, KN = 34, label = {}, tLabel = 0, batas = 1, xa = 12, xb = 7;
    function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
    me.warnai = function () { warna = { naik: css('--cNaik'), turun: css('--cTurun'), t1: css('--t1'), t2: css('--t2'), t3: css('--t3'), garis: css('--garis2'), latar: css('--latar') }; minta(); };
    function ukur() { var r = cv.parentNode.clientWidth, h = Math.round(Math.min(460, r * 1.16)); if (r === W && h === Hh) return; W = r; Hh = h; dpr = Math.min(3, root.devicePixelRatio || 1); cv.width = W * dpr; cv.height = Hh * dpr; cv.style.height = Hh + 'px'; }
    function sl(v) { return (v < 0 ? -1 : 1) * Math.log(1 + Math.abs(v) / 0.25); } // skala MACD: rapat di tengah, tetap memuat nilai besar
    function py(v) { var a = 10, b = Hh - 26; return jenis === 'rsi' ? b - (b - a) * v / 100 : (a + b) / 2 - (b - a) / 2 * sl(v) / sl(batas); }
    function px(v) { return 8 + (W - KN - 16) * (xa - Math.log10(v)) / (xa - xb); }
    function warnaTitik(t) { var v = t.y; if (jenis === 'macd') return [v >= 0 ? warna.naik : warna.turun, 1]; return v >= 70 ? [warna.turun, 1] : v >= 60 ? [warna.turun, 0.55] : v > 40 ? [warna.t3, 0.8] : v > 30 ? [warna.naik, 0.55] : [warna.naik, 1]; }
    me.isi = function (a, j) {
      ukur(); if (!warna) me.warnai(); if (j !== jenis) { jenis = j; label = {}; tLabel = 0; me.pilih(null); } var ada = {}, m = 0, lo = 99, hi = 0; a.forEach(function (t) { var l = Math.log10(t.x); lo = Math.min(lo, l); hi = Math.max(hi, l); if (jenis === 'macd') m = Math.max(m, Math.abs(t.y)); });
      if (a.length) { xa = Math.ceil(hi * 2) / 2; xb = Math.floor(lo * 2) / 2; if (xa - xb < 2) xb = xa - 2; } batas = Math.max(1, m * 1.12);
      a.forEach(function (t) { ada[t.id] = 1; var q = P[t.id] = P[t.id] || { id: t.id }; q.x = t.x; q.y = t.y; q.d = t.d; q.tx = px(t.x); q.ty = Math.max(14, Math.min(Hh - 30, py(t.y))); if (q.cx == null) { q.cx = q.tx; q.cy = q.ty; q.a = 0; } });
      for (var k in P) if (!ada[k]) delete P[k]; urut = Object.keys(P).map(function (k) { return P[k]; }).sort(function (p, q) { return p.x - q.x; }); if (Date.now() - tLabel > 4000 || !Object.keys(label).length) namai(); if (pilih && P[pilih]) info(); minta();
    };
    function namai() { // yang diberi nama: nilai paling ekstrem dan koin terbesar, selama tulisannya tidak bertumpuk
      tLabel = Date.now(); label = {}; var kotak = [], b = urut.slice().sort(function (p, q) { return bobot(q) - bobot(p); }); g.font = '550 10.5px Inter'; function bobot(t) { return (jenis === 'rsi' ? Math.abs(t.y - 50) / 9 : Math.abs(sl(t.y)) * 1.6) + Math.max(0, Math.log10(t.x) - 9) * 1.5; }
      b.slice(0, 70).forEach(function (t) { if (Object.keys(label).length >= 26) return; var w = g.measureText(t.id).width, x = Math.max(2, Math.min(W - KN - w - 2, t.tx - w / 2)), y = t.ty - 9, r = [x - 3, y - 10, x + w + 3, y + 2]; if (y < 12 || kotak.some(function (k) { return r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]; })) return; kotak.push(r); label[t.id] = 1; });
    }
    function garis(y, t) { g.beginPath(); g.moveTo(0, y); g.lineTo(W - KN, y); g.stroke(); if (t != null) g.fillText(t, W - KN + 5, y + 3.5); }
    function lukis(w) {
      raf = 0; var dt = Math.min(60, w - lama || 16), gerak = false; lama = w; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh); var a = 10, b = Hh - 26, i, v, y, x;
      if (jenis === 'rsi') { daerah(100, 70, warna.turun, 0.2); daerah(70, 60, warna.turun, 0.09); daerah(40, 30, warna.naik, 0.09); daerah(30, 0, warna.naik, 0.2); } else { daerah(batas, 0, warna.naik, 0.13); daerah(0, -batas, warna.turun, 0.13); }
      function daerah(p, q, c, al) { g.globalAlpha = al; g.fillStyle = c; g.fillRect(0, py(p), W - KN, py(q) - py(p)); g.globalAlpha = 1; }
      g.strokeStyle = warna.garis; g.lineWidth = 1; g.setLineDash([3, 4]); g.fillStyle = warna.t3; g.font = '500 10.5px Inter'; g.textAlign = 'left';
      if (jenis === 'rsi') for (i = 10; i <= 90; i += 10) garis(Math.round(py(i)) + 0.5, i === 30 || i === 50 || i === 70 || i === 10 || i === 90 ? i : i); else [0, 0.5, 1, 2.5, 5, 10, 20, 40].forEach(function (v) { if (v > batas * 0.98) return; garis(Math.round(py(v)) + 0.5, v); if (v) garis(Math.round(py(-v)) + 0.5, '−' + v); });
      for (i = Math.ceil(xb); i <= xa; i++) { x = Math.round(px(Math.pow(10, i))) + 0.5; if (x < 0 || x > W - KN) continue; g.beginPath(); g.moveTo(x, a); g.lineTo(x, b); g.stroke(); g.textAlign = x < 16 ? 'left' : x > W - KN - 16 ? 'right' : 'center'; g.fillText(i >= 12 ? Math.pow(10, i - 12) + 'T' : i >= 9 ? Math.pow(10, i - 9) + 'B' : Math.pow(10, i - 6) + 'M', x, Hh - 9); }
      g.setLineDash([]); g.textAlign = 'center'; var f = 1 - Math.pow(0.0016, dt / 1000);
      urut.forEach(function (t) { var ex = t.tx - t.cx, ey = t.ty - t.cy; if (Math.abs(ex) + Math.abs(ey) > 0.3) { t.cx += ex * f; t.cy += ey * f; gerak = true; } else { t.cx = t.tx; t.cy = t.ty; } if (t.a < 1) { t.a = Math.min(1, t.a + dt / 300); gerak = true; } var c = warnaTitik(t); g.globalAlpha = c[1] * t.a * (pilih && pilih !== t.id ? 0.45 : 1); g.fillStyle = c[0]; g.beginPath(); g.arc(t.cx, t.cy, pilih === t.id ? 7 : 4.6, 0, 7); g.fill(); });
      g.font = '550 10.5px Inter'; g.fillStyle = warna.t1; g.lineJoin = 'round'; g.strokeStyle = warna.latar; g.lineWidth = 2.6; urut.forEach(function (t) { if (!label[t.id] && pilih !== t.id) return; g.globalAlpha = t.a * (pilih && pilih !== t.id ? 0.4 : 1); var wd = g.measureText(t.id).width / 2; x = Math.max(wd + 2, Math.min(W - KN - wd - 2, t.cx)); y = t.cy - (pilih === t.id ? 12 : 9); g.strokeText(t.id, x, y); g.fillText(t.id, x, y); }); g.globalAlpha = 1; if (gerak) minta();
    }
    function minta() { if (!raf && W) raf = requestAnimationFrame(lukis); }
    function info() { var t = P[pilih], el = $('inInfo'); if (!t) { el.hidden = true; return; } var d = t.d, h = '<button type="button" data-buka="' + esc(d.b) + 'USDT.P" data-panel-awal="indikator">' + BP.koin(d.b, 'mini') + '<span><b>' + esc(d.b) + ' <em class="' + (d.u >= 0 ? 'naik' : 'turun') + '">' + (d.u == null ? '' : F.persenTanda(d.u)) + '</em></b><small>' + (jenis === 'rsi' ? 'RSI ' + d.rsi.toFixed(1) : 'N-MACD ' + nmT(d.nm)) + ', ' + F.harga(d.p) + '</small></span>' + IK('kanan') + '</button>'; if (el._h !== h) { el._h = h; el.innerHTML = h; } el.hidden = false; var w = el.offsetWidth; el.style.left = Math.max(4, Math.min(W - w - 4, t.tx - w / 2)) + 'px'; el.style.top = (t.ty > 84 ? t.ty - 74 : t.ty + 18) + 'px'; }
    me.pilih = function (id) { pilih = id; if (!id) $('inInfo').hidden = true; else info(); minta(); };
    me.diam = function () { if (raf) cancelAnimationFrame(raf); raf = 0; };
    me.ukur = function () { W = 0; };
    cv.addEventListener('click', function (e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = 28, t = null; urut.forEach(function (q) { var j = Math.hypot(q.cx - x, q.cy - y); if (j < b) { b = j; t = q; } }); if (t) BP.getar(); me.pilih(t && t.id !== pilih ? t.id : null); });
  }

  /* ---------- penjelasan, daftar lengkap, saringan ---------- */
  var UJI = { koin: 147, n: 713769 }; // test/rsimacd.py: candle 4 jam, Januari 2020 sampai Desember 2026
  function jelaskan(j) {
    var h = j === 'rsi' ? '<p>' + T('RSI membandingkan besar kenaikan dan penurunan di 14 candle terakhir. Di bawah 30 berarti penurunannya sudah jauh, di atas 70 berarti kenaikannya sudah jauh.') + '</p><table class="hasil"><tr><th>' + T('24 jam setelahnya, harga naik') + '</th><td></td></tr><tr><th>' + T('Setelah RSI turun ke bawah 30') + '</th><td>53%</td></tr><tr><th>' + T('Setelah RSI naik ke atas 70') + '</th><td>44%</td></tr><tr><th>' + T('Kapan saja') + '</th><td>49%</td></tr></table><p style="margin-top:12px">' + T('Bedanya tipis. Jadi RSI bukan tanda beli atau jual, dan koin yang RSI-nya 90 masih bisa naik lagi. Pakai halaman ini untuk mencari koin yang geraknya ekstrem, lalu lihat rencananya sebelum masuk.') + '</p>'
      : '<p>' + T('MACD mengukur jarak dua rata-rata harga. Persilangan terjadi saat garis MACD memotong garis sinyalnya. N-MACD adalah jarak kedua garis itu dibagi harga, supaya koin murah dan mahal bisa dibandingkan.') + '</p><table class="hasil"><tr><th>' + T('24 jam setelahnya, harga naik') + '</th><td></td></tr><tr><th>' + T('Setelah persilangan bullish') + '</th><td>48%</td></tr><tr><th>' + T('Setelah persilangan bearish') + '</th><td>52%</td></tr><tr><th>' + T('Kapan saja') + '</th><td>49%</td></tr></table><p style="margin-top:12px">' + T('Hasilnya hampir sama dengan melempar koin, jadi persilangan saja tidak cukup untuk masuk. Persilangan di candle yang belum tutup juga masih bisa batal.') + '</p>';
    BP.lembar(h + '<p class="kecil" style="margin-top:12px">' + T('Dihitung dari {k} koin futures, {n} candle 4 jam, 2020 sampai 2026.', { k: UJI.koin, n: F.jumlah(UJI.n) }) + '</p>', { judul: j === 'rsi' ? T('Cara membaca RSI') : T('Cara membaca MACD') });
  }
  function isiLembar() { var a = saringan(lembar, data()), h = a.length ? a.map(function (x) { return baris(lembar, x); }).join('') : '<p class="nol">' + DF[lembar].nol + '</p>', el = $('inSemua'); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } }
  function bukaSemua(n) { lembar = n; BP.lembar('<div class="kInK"><span>' + T('Kap pasar') + '</span><span>' + T('Harga') + '</span><span>' + DF[n].k + '</span></div><div id="inSemua"></div>', { judul: DF[n].j, tutup: function () { lembar = null; } }); isiLembar(); }
  function saring() {
    var L = BP.lembar(isiS(), { judul: T('Saring koin') });
    function isiS() { var m = BP.M.futures, n = {}; if (m) m.a.forEach(function (r) { if (r.lain) return; for (var k in BP.kategori(r.base)) n[k] = 1; }); function b(at, v, y, t) { return '<button type="button" role="radio" data-' + at + '="' + v + '" aria-checked="' + y + '">' + t + '</button>'; } return '<div class="grup"><h2>' + T('Koin dengan volume terbesar') + '</h2><div class="pilihan">' + JML.map(function (j) { return b('in', j, S.iN === j, j); }).join('') + '</div></div><div class="grup"><h2>' + T('Kategori') + '</h2><div class="pilihan">' + b('ik', 'semua', S.iKat === 'semua', T('Semua')) + Q.KAT.filter(function (k) { return n[k[0]] && k[0] !== 'nol' && k[0] !== 'baru'; }).map(function (k) { return b('ik', k[0], S.iKat === k[0], k[1]); }).join('') + '</div></div>'; }
    L.onclick = function (e) { var b = e.target.closest('[data-in],[data-ik]'); if (!b) return; BP.getar(); if (b.dataset.in) S.iN = +b.dataset.in; else S.iKat = b.dataset.ik; BP.simpanSetelan(); var j = L.querySelector('.judulbaris').outerHTML; L.innerHTML = j + isiS(); alat(); stop(); $('inKartu')._h = null; mulai(); };
  }
  function alat() { $('inTf').innerHTML = TF.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === S.iTf ? ' selected' : '') + '>' + t[1] + '</option>'; }).join(''); $('inSaring').innerHTML = IK('saring') + '<span>' + S.iN + (S.iKat !== 'semua' ? ', ' + Q.nama(S.iKat) : '') + '</span>'; }

  /* ---------- kejadian ---------- */
  root.BPIndikator = { tampil: function (m) { mode = m; $('inKartu')._h = null; if (peta) peta.ukur(); alat(); gambar(); mulai(); }, stop: stop, data: data, keadaan: mulaiDari, langkah: langkah, silang: silang, setKoin: function (f) { f(K, koin, H); } };
  $('inTf').addEventListener('change', function () { S.iTf = this.value; BP.simpanSetelan(); if (peta) peta.pilih(null); no++; jalan = 0; antre = []; if (siar) { isi(); gambar(); } else mulai(); });
  $('inSaring').addEventListener('click', saring); $('ikTf').innerHTML = IK('bawah');
  $('L-analisa').addEventListener('click', function (e) { var b = e.target.closest('[data-info]'); if (b) return jelaskan(b.dataset.info); if ((b = e.target.closest('[data-semua]'))) bukaSemua(b.dataset.semua); });
  BP.pada('tidur', stop); BP.pada('bangun', function () { if (BP.layar === 'analisa' && (mode === 'rsi' || mode === 'macd') && !$('anIndikator').hidden) mulai(); }); BP.pada('tema', function () { if (peta) peta.warnai(); }); BP.pada('kap', gambar); root.addEventListener('resize', function () { if (peta) { peta.ukur(); gambar(); } });
})(typeof self !== 'undefined' ? self : this);
