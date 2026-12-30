/* Evenkeel: alarm harga. Dipasang di halaman pair, dijaga pemantau latar belakang, dan berbunyi sekali saat harganya tersentuh. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, N = root.BPNarasi, T = root.T, IK = root.BPIkon, esc = BP.esc, MAKS = 30;
  function semua() { return (BP.P.atur && BP.P.atur.harga) || []; }
  function bunyi(o) { return (BP.P.bunyi || {})[o.id]; }
  function dari(nama) { return semua().filter(function (o) { return !nama || o.pair === nama; }); }
  function hapus(id) { BP.atur({ harga: semua().filter(function (o) { return o.id !== id; }) }, true); BP.getar(); }
  function baris(o, pakaiNama) {
    var b = bunyi(o), kini = BP.hargaPair(o.pair), h = F.harga(o.p, o.dec), j = kini ? T('{p} lagi', { p: F.persen(Math.abs(o.p / kini - 1)) }) : '';
    return '<div class="st alr' + (b ? ' sdh' : '') + '">' + (pakaiNama ? BP.koin(F.pair(o.pair).base, 'mini') : '<i class="pn ' + (o.s > 0 ? 'u' : 'd') + '"></i>') + '<span>' + (pakaiNama ? esc(F.pair(o.pair).base) + ' ' : '') + (o.s > 0 ? T('naik sampai {h}', { h: h }) : T('turun sampai {h}', { h: h })) + '<small>' + (b ? T('Sudah berbunyi {j}', { j: F.tgl(b) + ' ' + F.jam(b) }) : [o.cat ? esc(o.cat) : '', j].filter(Boolean).join(', ') || T('Menunggu')) + '</small></span><button type="button" class="ikon" data-hapusalarm="' + esc(o.id) + '" aria-label="' + T('Hapus alarm') + '">' + IK('hapus') + '</button></div>';
  }
  /* Harga yang masuk akal dijadikan alarm: tepi zona, stop, support, dan resistance terdekat */
  function saran(A) {
    var a = [], p = A.harga, z; function t(x, nm) { if (x > 0 && Math.abs(x / p - 1) > 0.001 && Math.abs(x / p - 1) < 0.6 && !a.some(function (y) { return Math.abs(y.p / x - 1) < 0.002; })) a.push({ p: x, nm: nm }); }
    if (!A.r.kurang) { A.r.skenario.slice(0, 2).forEach(function (s) { if (s.zona) t(s.sisi > 0 ? s.zona.hi : s.zona.lo, s.sisi > 0 ? T('Zona long') : T('Zona short')); else if (s.batas) t(s.batas, T('Batas tembus')); }); z = A.r.q.level.filter(function (x) { return x.kuat >= 1; }); var at = z.filter(function (x) { return x.lo > p; })[0], bw = z.filter(function (x) { return x.hi < p; }).pop(); if (at) t(at.lo, T('Resistance')); if (bw) t(bw.hi, T('Support')); }
    [0.03, -0.03, 0.05, -0.05].forEach(function (x) { if (a.length < 6) t(p * (1 + x), F.persenTanda(x, 0)); }); return a.slice(0, 6);
  }

  BP.lembarPantau = function () {
    var A = BP.A(); if (!A) return; var nama = A.pair.nama, m = BP.M.futures, ada = !m || BP.bisaDipantau(nama), sar = saran(A), L; function dec() { return A.dec; }
    function isi() {
      var y = BP.dipantau().indexOf(nama) >= 0, d = dari(nama);
      return '<div class="daftarS"><button type="button" class="st" role="switch" data-al="pantau" aria-checked="' + y + '"><span>' + T('Pantau {a}', { a: esc(A.pair.base) }) + '<small>' + T('Zona, sinyal entry, dan whale di pair ini') + '</small></span><i class="sakelar"></i></button></div>' +
        (ada ? '<div class="grup"><h2>' + T('Alarm harga') + '</h2><div class="isian" style="grid-template-columns:1fr;margin-top:6px"><label>' + T('Kabari kalau harga menyentuh') + '<input id="al_p" inputmode="decimal" autocomplete="off" placeholder="' + N.hp(A.harga) + '"><em hidden></em></label></div><div class="pilihan" style="margin-top:10px">' + sar.map(function (s) { return '<button type="button" data-alp="' + s.p.toFixed(dec()) + '" data-aln="' + esc(/%/.test(s.nm) ? '' : s.nm) + '">' + s.nm + '<small>' + F.harga(s.p, dec()) + '</small></button>'; }).join('') + '</div><button type="button" class="tbl utama penuhLebar" data-al="pasang" style="margin-top:14px"><span>' + T('Pasang alarm') + '</span></button>' + (d.length ? '<div class="daftarS" style="margin-top:14px">' + d.map(function (o) { return baris(o); }).join('') + '</div>' : '') + '<p>' + T('Berbunyi sekali, walau aplikasi ditutup, selama pemantau menyala.') + (A.spot ? ' ' + T('Harganya memakai futures Binance, atau MEXC kalau tidak ada di Binance.') : '') + '</p></div>' : '<p class="kecil" style="margin-top:14px">' + T('Alarm harga hanya untuk pair yang ada di futures Binance atau MEXC.') + '</p>');
    }
    L = BP.lembar(isi(), { judul: T('Notifikasi {a}', { a: esc(A.pair.base) }) }); var cat = '';
    function segar() { var y = L.scrollTop; L.innerHTML = L.querySelector('.judulbaris').outerHTML + isi(); L.scrollTop = y; }
    L.onclick = function (e) {
      var b = e.target.closest('[data-alp]'); if (b) { $('al_p').value = b.dataset.alp; cat = b.dataset.aln; L.querySelectorAll('[data-alp]').forEach(function (x) { x.setAttribute('aria-checked', x === b); }); BP.getar(); L.querySelector('em').hidden = true; return; }
      if ((b = e.target.closest('[data-hapusalarm]'))) { hapus(b.dataset.hapusalarm); return segar(); } b = e.target.closest('[data-al]'); if (!b) return;
      if (b.dataset.al === 'pantau') { var mati = !BP.P.atur.aktif, y = BP.dipantau().indexOf(nama) >= 0; BP.pantauPair(nama); if (mati && !y) return; return segar(); }
      var v = F.angka($('al_p').value), em = L.querySelector('em'), s = v > A.harga ? 1 : -1, g = !(v > 0) ? T('Isi dengan angka lebih dari 0.') : Math.abs(v / A.harga - 1) < 1e-4 ? T('Harga ini sama dengan harga sekarang.') : v / A.harga > 20 || A.harga / v > 20 ? T('Terlalu jauh dari harga sekarang. Cek komanya.') : semua().length >= MAKS ? T('Paling banyak {n} alarm. Hapus satu dulu.', { n: MAKS }) : '';
      if (g) { em.hidden = false; em.textContent = g; $('al_p').classList.add('salah'); return; }
      BP.atur({ harga: semua().filter(function (o) { return !bunyi(o) || BP.kini() - bunyi(o) < 864e2; }).concat([{ id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), pair: nama, p: v, s: s, t: BP.kini(), dec: Math.max(A.dec, 0), cat: cat }]) }, true); BP.getar(); cat = ''; BP.kabar(T('Alarm dipasang di {h}', { h: F.harga(v, A.dec) })); if (!BP.P.atur.aktif) { BP.tutupLembar(); return BP.ajakPantau(); } segar();
    };
    L.oninput = function () { cat = ''; L.querySelector('em').hidden = true; $('al_p').classList.remove('salah'); };
  };
  root.BPAlarm = { semua: semua, baris: baris, hapus: hapus, jumlah: function () { return semua().filter(function (o) { return !bunyi(o); }).length; } };
})(typeof self !== 'undefined' ? self : this);
