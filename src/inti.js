/* Evenkeel: inti layar. Simpanan di HP, tema, perpindahan layar, lembar bawah, kabar singkat. */
(function (root) {
  'use strict';
  var F = root.BPFmt, IK = root.BPIkon, T = root.T, BP = root.BP = {}, doc = document;
  var $ = BP.$ = function (id) { return doc.getElementById(id); };
  BP.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  BP.kini = function () { return Math.floor(Date.now() / 1000); };
  BP.nyata = !!(root.Android && root.Android.pantauBaca); // berjalan di dalam aplikasi Android

  /* ---------- simpanan ---------- */
  BP.simpan = function (k, v) { try { if (v == null) localStorage.removeItem('bp.' + k); else localStorage.setItem('bp.' + k, JSON.stringify(v)); } catch (e) { } };
  BP.baca = function (k, d) { try { var v = JSON.parse(localStorage.getItem('bp.' + k)); return v == null ? d : v; } catch (e) { return d; } };
  var S = BP.S = { pasar: 'futures', tf: '15m', lapis: { ema20: 1, ema50: 1, ema200: 0, vwap: 0, bb: 0, rsi: 0, level: 1, rencana: 1, posisi: 1 }, modal: 100, risiko: 1, lev: 5, bursa: '', tema: 'gelap', bahasa: '', kaca: '', urut: 'ramai', daftar: 'futures', kabar: 'semua', dibaca: 0, stat: 'harga' };
  var st = BP.baca('setelan', {}), k, l; for (k in st) if (k === 'lapis') for (l in st.lapis) S.lapis[l] = st.lapis[l]; else if (st[k] != null) S[k] = st[k];
  BP.simpanSetelan = function () { BP.simpan('setelan', S); };

  /* teks tetap di index.html: data-teks, data-label (untuk pembaca layar) */
  doc.querySelectorAll('[data-teks]').forEach(function (e) { e.textContent = T(e.dataset.teks); }); doc.querySelectorAll('[data-label]').forEach(function (e) { e.setAttribute('aria-label', T(e.dataset.label)); });

  /* ---------- tema ---------- */
  function hpGelap() { try { if (root.Android && Android.hpGelap) return Android.hpGelap(); } catch (e) { } return !root.matchMedia || !matchMedia('(prefers-color-scheme: light)').matches; }
  BP.gelap = true;
  BP.tema = function (n) {
    if (n) { S.tema = n; BP.simpanSetelan(); }
    BP.gelap = S.tema === 'ikut' ? hpGelap() : S.tema !== 'terang'; var t = BP.gelap ? 'gelap' : 'terang';
    doc.documentElement.dataset.tema = t; doc.querySelector('meta[name=theme-color]').content = BP.gelap ? '#000000' : '#FFFFFF'; root.BPTema(t);
    doc.querySelectorAll('[data-aksi=tema]').forEach(function (b) { b.innerHTML = IK(BP.gelap ? 'surya' : 'bulan'); b.setAttribute('aria-label', BP.gelap ? T('Ganti ke tema putih') : T('Ganti ke tema hitam')); });
    try { if (root.Android && Android.tema) Android.tema(BP.gelap); } catch (e) { }
    BP.panggil('tema');
  };
  root.BPtemaHp = function () { if (S.tema === 'ikut') BP.tema(); };
  BP.kaca = function (m) { if (m != null) { S.kaca = m; BP.simpanSetelan(); } root.BPKaca.mode(S.kaca || root.BPKaca.bawaan()); };

  /* ---------- modul saling memberi tahu ---------- */
  var dengar = {}; BP.pada = function (n, f) { (dengar[n] = dengar[n] || []).push(f); }; BP.panggil = function (n, x) { (dengar[n] || []).forEach(function (f) { f(x); }); };

  /* ---------- perpindahan layar ---------- */
  var TAB = [['pasar', T('Pasar')], ['analisa', T('Analisa')], ['sinyal', T('Sinyal')], ['posisi', T('Posisi')], ['komunitas', T('Komunitas')]], gulir = {}, tumpuk = [], ATAS = { pair: 1, setelan: 1, jurnal: 1 }, INDUK = { whale: 'analisa' }; // ATAS: layar yang dibuka di atas layar lain, punya tombol kembali
  BP.layar = 'pasar';
  var bilah = doc.querySelector('.bilahTab');
  TAB.forEach(function (t) { var b = doc.createElement('button'); b.type = 'button'; b.dataset.tab = t[0]; b.innerHTML = IK(t[0]) + '<span>' + t[1] + '</span>' + (t[0] === 'sinyal' ? '<i class="lencana" hidden></i>' : ''); bilah.appendChild(b); });
  doc.querySelector('.tombolCari').innerHTML = IK('cari');
  function tandai() {
    var i = -1, ini = INDUK[BP.layar] || BP.layar; TAB.forEach(function (t, n) { if (t[0] === ini) i = n; }); doc.querySelectorAll('#bawah [data-tab]').forEach(function (b) { if (b.dataset.tab === ini) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    var z = bilah.querySelector('.lensa'); z.style.opacity = i < 0 ? 0 : 1; if (i >= 0) z.style.transform = 'translateX(' + i * (T.kanan ? -100 : 100) + '%)';
    doc.body.classList.toggle('dipair', !!ATAS[BP.layar]);
  }
  BP.ke = function (n, o) {
    o = o || {}; if (n === BP.layar) { if (o.puncak) root.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var lama = BP.layar; gulir[lama] = root.scrollY; BP.panggil('keluar', lama);
    if (ATAS[n]) { if (!o.mundur) tumpuk.push(lama); } else if (!o.mundur) tumpuk = [];
    $('L-' + lama).hidden = true; BP.layar = n; var el = $('L-' + n); el.hidden = false; el.classList.remove('dorong'); if (ATAS[n] && !o.mundur) { void el.offsetWidth; el.classList.add('dorong'); }
    tandai(); root.scrollTo(0, ATAS[n] && !o.mundur ? 0 : gulir[n] || 0); BP.balik = !!o.mundur; BP.panggil('masuk', n); root.BPKaca.segar();
  };
  BP.mundur = function () { if (!ATAS[BP.layar]) return false; BP.ke(tumpuk.pop() || 'pasar', { mundur: true }); return true; };
  $('bawah').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; BP.getar(); BP.ke(BP.tujuan ? BP.tujuan(b.dataset.tab) : b.dataset.tab, { puncak: true }); });
  root.BPkembali = function () { // dipanggil Android; true berarti sudah ditangani
    if (BP.tutupLembar()) return true; if (doc.body.classList.contains('penuh')) { BP.panggil('penuh', false); return true; }
    if (BP.mundur()) return true; if (BP.layar !== 'pasar') { BP.ke('pasar'); return true; } return false;
  };
  root.BPtab = function (n) { BP.tutupLembar(); BP.ke(n); };

  /* ---------- tab teks dan pilihan bersegmen ---------- */
  BP.tabTeks = function (id, daftar, pilih, f) {
    var el = $(id); el.innerHTML = daftar.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === pilih) + '">' + t[1] + '</button>'; }).join('');
    el.onclick = function (e) { var b = e.target.closest('[data-t]'); if (!b) return; BP.pilihTab(id, b.dataset.t); f(b.dataset.t); };
  };
  BP.pilihTab = function (id, t) { var el = $(id); el.querySelectorAll('[data-t]').forEach(function (b) { var y = b.dataset.t === t; b.setAttribute('aria-selected', y); if (y && el.scrollWidth > el.clientWidth) el.scrollTo({ left: b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }); };

  /* ---------- lembar bawah ---------- */
  var fokusLama = null, tutupF = null;
  BP.lembar = function (html, o) {
    o = o || {}; fokusLama = doc.activeElement; tutupF = o.tutup || null; var L = $('lembar'); L.onclick = L.oninput = L.onkeydown = null; L.innerHTML = (o.judul ? '<div class="judulbaris"><h3 id="lembarJudul">' + o.judul + '</h3><button type="button" class="tutup" data-l="tutup" aria-label="' + T('Tutup') + '">' + IK('tutup') + '</button></div>' : '') + html;
    L.style.transform = ''; L.scrollTop = 0; L.hidden = false; $('tirai').hidden = false; return L;
  };
  BP.tutupLembar = function () { if ($('lembar').hidden) return false; $('lembar').hidden = true; $('tirai').hidden = true; $('lembar').innerHTML = ''; var f = tutupF; tutupF = null; if (fokusLama && fokusLama.focus && fokusLama.isConnected) fokusLama.focus({ preventScroll: true }); if (f) f(); return true; };
  $('tirai').addEventListener('click', BP.tutupLembar);
  $('lembar').addEventListener('click', function (e) { if (e.target.closest('[data-l=tutup]')) BP.tutupLembar(); });
  doc.addEventListener('keydown', function (e) {
    if ($('lembar').hidden) return; if (e.key === 'Escape') return void BP.tutupLembar(); if (e.key !== 'Tab') return;
    var a = [].slice.call($('lembar').querySelectorAll('button,input,select,textarea')).filter(function (x) { return !x.disabled && x.offsetParent; }), i = a.indexOf(doc.activeElement); if (!a.length) return; if (e.shiftKey && i <= 0) { e.preventDefault(); a[a.length - 1].focus(); } else if (!e.shiftKey && i === a.length - 1) { e.preventDefault(); a[0].focus(); }
  });
  (function () { // tarik ke bawah untuk menutup
    var L = $('lembar'), y0 = null, dy = 0;
    L.addEventListener('touchstart', function (e) { y0 = L.scrollTop <= 0 && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    L.addEventListener('touchmove', function (e) { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 6 && L.scrollTop <= 0) { L.style.transition = 'none'; L.style.transform = 'translateY(' + (dy - 6) + 'px)'; } }, { passive: true });
    L.addEventListener('touchend', function () { if (y0 == null) return; y0 = null; if (dy > 110) return BP.tutupLembar(); L.style.transition = 'transform .22s'; L.style.transform = ''; });
  })();

  /* ---------- kabar singkat, salin, getar ---------- */
  var jk = null; BP.kabar = function (t) { $('kabar').textContent = t; $('kabar').classList.add('ada'); clearTimeout(jk); jk = setTimeout(function () { $('kabar').classList.remove('ada'); }, Math.max(2000, t.length * 55)); };
  BP.salin = function (t, k) { try { if (root.Android && Android.salin) Android.salin(t); else if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e) { } BP.getar(); BP.kabar(k); };
  BP.getar = function () { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { } };
  doc.addEventListener('click', function (e) { var b = e.target.closest('[data-salin]'); if (b) BP.salin(b.dataset.salin, T('{a} disalin', { a: b.dataset.salin })); });
  BP.lalu = function (t) { var d = BP.kini() - t; return d < 60 ? T('baru saja') : d < 3600 ? T('{n} menit', { n: Math.floor(d / 60) }) : d < 86400 ? T('{n} jam', { n: Math.floor(d / 3600) }) : T('{n} hari', { n: Math.floor(d / 86400) }); };
  BP.sakelar = function (y) { return '<i class="sakelar" aria-checked="' + !!y + '"></i>'; };
  BP.pil = function (x, d) { return IK(x >= 0 ? 'naik' : 'turun') + F.persen(x, d == null ? 2 : d); };
  // angka panjang mengecil sendiri supaya tidak terpotong di layar sempit atau huruf besar
  BP.muat = function (el, s) { el.querySelectorAll(s).forEach(function (b) { var i, r, k = 1; b.style.removeProperty('--fs'); for (i = 0; i < 5 && (r = b.clientWidth / b.scrollWidth) < 1 && r > 0; i++) { k *= Math.max(0.8, r) * 0.985; b.style.setProperty('--fs', k.toFixed(3)); } }); };
  BP.arah = function (x) { return x >= 0 ? 'naik' : 'turun'; };
  BP.mulaiLayar = function () { tandai(); BP.panggil('masuk', BP.layar); };
  doc.addEventListener('visibilitychange', function () { BP.panggil(doc.hidden ? 'tidur' : 'bangun'); });
})(typeof self !== 'undefined' ? self : this);
