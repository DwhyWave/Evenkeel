/* Evenkeel: layar Posisi, catatan hasil, dan rem rugi harian. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, X = root.BPFeed, Q = root.BPPosisi, IK = root.BPIkon, T = root.T, N = root.BPNarasi, E = root.BPEngine, esc = BP.esc, live = {}, harga = {}, NL = {};
  BP.posisiSemua = function () { var a = [], i, k, m; try { for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if ((m = /^bp\.pos\.(futures|spot)\.(.+)$/.exec(k))) { var p = JSON.parse(localStorage.getItem(k)); if (p && p.avg && p.size) a.push({ pasar: m[1], nama: m[2], pos: p }); } } } catch (e) { } return a.sort(function (x, y) { return x.nama < y.nama ? -1 : 1; }); };
  function hargaDari(x) { return harga[x.pasar + x.nama] || BP.hargaPair(x.nama, x.pasar); }

  /* ---------- catatan hasil dan rem rugi ---------- */
  function awalHari() { var d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor(d.getTime() / 1000); }
  function hariIni() { var t = awalHari(), a = BP.baca('jurnal', []).filter(function (j) { return j.t >= t; }); return { n: a.length, pnl: a.reduce(function (s, j) { return s + j.pnl; }, 0) }; }
  BP.hariIni = hariIni;
  function catat(o) {
    var a = BP.baca('jurnal', []); a.push(o); BP.simpan('jurnal', a.slice(-1000)); var h = hariIni(), batas = S.modal * (S.rem == null ? 3 : S.rem) / 100;
    if (batas > 0 && h.pnl <= -batas && !(BP.P.atur.rem > BP.kini())) { BP.atur({ rem: awalHari() + 86400 }); BP.lembar('<p>' + T('Hari ini kamu mencatat rugi {a} USDT, sudah melewati batas {b} USDT. Sinyal entry ditahan sampai tengah malam.', { a: F.uang(-h.pnl), b: F.uang(batas) }) + '</p><p style="margin-top:10px">' + T('Harga besok masih ada. Istirahat sekarang lebih murah daripada satu posisi balasan.') + '</p><button type="button" class="tbl utama penuhLebar" data-l="tutup" style="margin-top:18px"><span>' + T('Oke, berhenti dulu') + '</span></button>', { judul: T('Batas rugi hari ini tercapai') }); return true; } return false;
  }
  BP.tutupPosisi = function (pasar, nama, pnl, selesai) {
    var L = BP.lembar('<p>' + T('Hasilnya dicatat untuk rem rugi harian. Isi angka dari bursa, pakai tanda minus kalau rugi.') + '</p><div class="isian" style="grid-template-columns:1fr"><label>' + T('Hasil akhir') + ' (USDT)<input id="t_pnl" inputmode="text" autocomplete="off" value="' + (pnl == null ? '' : (pnl < 0 ? '-' : '') + Math.abs(pnl).toFixed(2)) + '" placeholder="-2.50"><em hidden></em></label></div>' + root.BPJurnal.pilihAlasan('') + '<div class="dua-tombol" style="margin-top:16px"><button type="button" class="tbl" data-hapus>' + T('Hapus saja') + '</button><button type="button" class="tbl utama" data-catat><span>' + T('Catat hasil') + '</span></button></div>', { judul: T('{a} sudah ditutup', { a: esc(nama) }) });
    var al = '', ps = BP.baca('pos.' + pasar + '.' + nama, {}) || {}; L.onclick = function (e) {
      var z = e.target.closest('[data-al2]'); if (z) { al = z.dataset.al2; BP.getar(); L.querySelectorAll('[data-al2]').forEach(function (y) { y.setAttribute('aria-checked', y === z); }); return; } var c = e.target.closest('[data-catat]'); if (!c && !e.target.closest('[data-hapus]')) return; var v = null;
      if (c) { var t = $('t_pnl').value.trim(); v = F.angka(t); if (v == null) { var m = L.querySelector('em'); m.hidden = false; m.textContent = T('Isi dengan angka, contohnya -2.50.'); $('t_pnl').classList.add('salah'); $('t_pnl').focus(); return; } if (/^[-−]/.test(t)) v = -v; }
      BP.simpan('pos.' + pasar + '.' + nama, null); BP.tutupLembar(); if (selesai) selesai(); BP.panggil('posisi'); if (!(v != null && catat({ t: BP.kini(), pair: nama, pasar: pasar, pnl: v, s: ps.sisi, size: ps.size, avg: ps.avg, kel: BP.hargaPair(nama, pasar) || undefined, al: al || undefined }))) BP.kabar(v == null ? T('Posisi dihapus') : T('Hasil {a} USDT dicatat', { a: F.uangTanda(v) })); gambar();
    };
  };

  /* ---------- aman atau tidak ---------- */
  function kosong() { return { t: [], o: [], h: [], l: [], c: [], v: [] }; }
  function analisa(x) { // candle tiap posisi diambil sekali per 15 menit, lalu dinilai ulang tiap harga bergerak
    var k = x.pasar + x.nama, n = NL[k]; if (n && (n.jalan || BP.kini() - n.t < 900)) return; n = NL[k] = { jalan: 1, t: BP.kini(), r: n && n.r, info: n && n.info };
    X.cari(F.pair(x.nama), x.pasar, S.bursa).then(function (src) { function c(tf, m) { return X.candle(src.bursa, x.pasar, src.simbol, tf, m, src.info); } return Promise.all([c('1h', 800), c('1d', 200).catch(kosong)]).then(function (d) { var r = E.analisa({ h1: d[0], d1: d[1], m15: null, now: BP.kini(), harga: src.info.harga }); n.jalan = 0; if (r.kurang) return; n.r = r; n.info = src.info; if (!hargaDari(x)) harga[k] = src.info.harga; gambar(); }); }).catch(function () { n.jalan = 0; n.t = BP.kini() - 840; });
  }
  function vonis(x, h) {
    var n = NL[x.pasar + x.nama], sp = x.pasar === 'spot'; if (!n || !n.r || !h) return null; var i = n.info, v = Q.nilai(x.pos, n.r, { harga: h, mmr: i.mmr || 0.01, fee: i.fee || 0.0005, spot: sp }), d = N.setDec(i.dec == null ? F.desimalDari(h) : i.dec);
    try { return N.posisi(v, x.pos, n.r, { harga: h, base: esc(F.pair(x.nama).base), modal: S.modal, risiko: S.risiko, bawaan: S.modal === 100 && !S.modalDiisi, spot: sp, funding: i.funding, siklus: i.siklus, fee: i.fee || 0.0005 }); } finally { N.setDec(d); }
  }

  /* ---------- layar ---------- */
  function hitung(x) {
    var p = x.pos, h = hargaDari(x), r = { h: h, lq: p.lq || (x.pasar === 'futures' && p.margin ? Q.lqDari(p.sisi, p.size, p.margin, p.avg, 0.01) : null), kira: !p.lq };
    if (h) { r.pnl = p.sisi * (h - p.avg) * p.size; r.roi = r.pnl / (x.pasar === 'futures' && p.margin ? p.margin : p.size * p.avg); r.jarak = r.lq ? p.sisi * (h - r.lq) / h : null; } r.lev = x.pasar === 'futures' && p.margin ? p.size * p.avg / p.margin : null; return r;
  }
  function rel(x, r) {
    var p = x.pos, v = [r.lq, p.sl, p.avg, p.tp, r.h].filter(function (z) { return z > 0; }), lo = Math.min.apply(0, v), hi = Math.max.apply(0, v), j = hi - lo || hi * 0.01; function s(z) { return ((z - lo) / j * 100).toFixed(1) + '%'; }
    var a = p.avg, b = p.sl || r.lq, h = ''; if (b) h += '<i class="rg" style="left:' + s(Math.min(a, b)) + ';width:' + (Math.abs(a - b) / j * 100).toFixed(1) + '%"></i>'; if (p.tp) h += '<i class="un2" style="left:' + s(Math.min(a, p.tp)) + ';width:' + (Math.abs(a - p.tp) / j * 100).toFixed(1) + '%"></i>';
    if (r.lq) h += '<u class="lq" style="left:' + s(r.lq) + '"></u>'; if (p.sl) h += '<u class="sl" style="left:' + s(p.sl) + '"></u>'; h += '<u class="avg" style="left:' + s(a) + '"></u>'; if (p.tp) h += '<u class="tp" style="left:' + s(p.tp) + '"></u>'; if (r.h) h += '<i class="tk" style="left:' + s(r.h) + '"></i>'; return '<div class="rel" aria-hidden="true">' + h + '</div>';
  }
  function putus(x, r) {
    var n = vonis(x, r.h); if (!n) return ''; var m = n.periksa.filter(function (c) { return c.n === 'bahaya' || c.n === 'awas'; }).slice(0, 3);
    return '<span class="kpV ' + n.n + '"><b>' + IK({ aman: 'perisai', jaga: 'perisaiAwas', bahaya: 'awas' }[n.n]) + n.judul + '</b>' + (m.length ? '<span>' + m.map(function (c) { return '<i>' + c.j + '</i>'; }).join('') + '</span>' : '') + '</span>';
  }
  function kartu(x) {
    var p = x.pos, r = hitung(x), d = Math.max(F.desimalDari(p.avg), String(p.avg).split('.')[1] ? Math.min(8, String(p.avg).split('.')[1].length) : 0), h = function (z) { return z ? F.harga(z, d) : '-'; }, base = F.pair(x.nama).base, w = r.pnl == null ? '' : BP.arah(r.pnl), dekat = r.jarak != null && r.jarak < 0.05;
    return '<button type="button" class="kp kartu" data-buka="' + esc(x.nama + (x.pasar === 'futures' ? '.P' : '')) + '" data-panel-awal="posisi"><span class="kpA">' + BP.koin(base, 'besar') + '<span class="id"><b>' + esc(base) + '</b><span><i class="lbl ' + (x.pasar === 'spot' ? '' : p.sisi > 0 ? 'l' : 's') + '" style="font-style:normal">' + (x.pasar === 'spot' ? 'Spot' : (p.sisi > 0 ? 'Long' : 'Short') + (r.lev ? ' ' + Math.max(1, Math.round(r.lev)) + 'x' : '')) + '</i>' + (dekat ? '<i class="lbl s" style="font-style:normal">' + IK('awas') + T('Dekat LQ') + '</i>' : !p.sl ? '<i class="lbl k" style="font-style:normal">' + T('Tanpa SL') + '</i>' : '') + '</span></span><span class="un ' + w + '"><b>' + (r.pnl == null ? '-' : F.uangTanda(r.pnl)) + '</b><small>' + (r.roi == null ? '' : F.persenTanda(r.roi)) + '</small></span></span>' + rel(x, r) + putus(x, r) + '<span class="kpB">' + [[x.pasar === 'spot' ? T('Harga') : 'LQ', x.pasar === 'spot' ? h(r.h) : h(r.lq)], ['SL', h(p.sl)], ['Avg', h(p.avg)], ['TP', h(p.tp)]].map(function (c) { return '<span><small>' + c[0] + '</small><b>' + c[1] + '</b></span>'; }).join('') + '</span></button>';
  }
  function gambar() {
    if (BP.layar !== 'posisi') return; var a = BP.posisiSemua(), el = $('posisiSemua'), h = hariIni(), tot = 0, mg = 0, ada = false; a.forEach(function (x) { var r = hitung(x); if (r.pnl != null) { tot += r.pnl; ada = true; } mg += x.pasar === 'futures' ? x.pos.margin || 0 : x.pos.size * x.pos.avg; });
    var s = ''; if (a.length) s += '<div class="total"><small>' + T('PnL berjalan, {n} posisi', { n: a.length }) + '</small><b class="' + (ada ? BP.arah(tot) : '') + '">' + (ada ? F.uangTanda(tot) : '-') + ' USDT</b><small>' + (ada && mg ? T('{p} dari {a} USDT yang dipasang', { p: F.persenTanda(tot / mg), a: F.uang(mg) }) : T('Menunggu harga')) + '</small></div>' + a.map(kartu).join('');
    else s += '<div class="kosong"><b>' + T('Belum ada posisi') + '</b>' + T('Salin size, margin, avg price, TP, SL, dan LQ dari bursa. Aplikasi menjaga jarak likuidasinya dan mengabari kalau bahaya.') + '<br><button type="button" class="tbl utama" data-aksi="tambahPosisi"><span>' + T('Tambah posisi') + '</span></button></div>';
    if (h.n) s += '<div class="kartu pk" style="margin:14px var(--tepi) 0"><span><b>' + T('Hasil hari ini') + ' <span class="' + BP.arah(h.pnl) + '" style="display:inline">' + F.uangTanda(h.pnl) + ' USDT</span></b><small>' + T('{n} posisi ditutup, {p} dari modal. Rem rugi di −{r}.', { n: h.n, p: F.persenTanda(h.pnl / S.modal), r: F.persen((S.rem == null ? 3 : S.rem) / 100) }) + '</small></span></div>';
    if (el._h !== s) { el._h = s; el.innerHTML = s; }
  }
  function mulai() {
    stop(); var a = BP.posisiSemua(); if (!a.length) return; a.slice(0, 8).forEach(analisa);
    ['futures', 'spot'].forEach(function (ps) { var b = a.filter(function (x) { return x.pasar === ps; }); if (!b.length) return; BP.muatPasar(ps, 6e4).then(function (m) { gambar(); if (BP.layar !== 'posisi') return; var g = {}; b.forEach(function (x) { var r = m.peta[x.nama]; if (r) (g[r.bursa] = g[r.bursa] || {})[r.sim] = x.nama; }); Object.keys(g).forEach(function (bs) { var k = ps + bs, sim = g[bs]; if (live[k]) return; live[k] = new X.Harga({ bursa: bs, pasar: ps, harga: function (y, d) { if (sim[y] && d.p > 0) { harga[ps + sim[y]] = d.p; segera(); } } }); live[k].set(Object.keys(sim)); }); }, function () { gambar(); }); });
  }
  var j = null; function segera() { if (!j) j = setTimeout(function () { j = null; gambar(); }, 700); }
  function stop() { for (var k in live) if (live[k]) live[k].stop(); live = {}; }
  BP.pada('masuk', function (n) { if (n === 'posisi') { $('posisiSemua')._h = null; gambar(); mulai(); } }); BP.pada('keluar', function (n) { if (n === 'posisi') stop(); }); BP.pada('tidur', stop); BP.pada('bangun', function () { if (BP.layar === 'posisi') mulai(); }); BP.pada('logo', function () { $('posisiSemua')._h = null; gambar(); });
})(typeof self !== 'undefined' ? self : this);
