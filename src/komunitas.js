/* Evenkeel: akun Google dan Komunitas. Data di Firebase Realtime Database milik pemilik aplikasi, dibaca live lewat EventSource; hak tulis dijaga aturan database. */
(function (root) {
  'use strict';
  var BP = root.BP, S = BP.S, $ = BP.$, F = root.BPFmt, IK = root.BPIkon, T = root.T, esc = BP.esc;
  var DB = 'https://evenkeel-2d50f-default-rtdb.asia-southeast1.firebasedatabase.app/', KUNCI = 'AIzaSyA9pECh7uArtgC3RfNDbYDIiQ09-g6Fh9M', MASUK = 'https://dwhywave.github.io/Evenkeel/signin/', WAKTU = { '.sv': 'timestamp' };
  var REAKSI = { s: '👍', n: '🚀', a: '🔥', f: '😂', t: '📉' }, NAMA_R = { s: T('Suka'), n: T('Bakal naik'), a: T('Panas'), f: T('Lucu'), t: T('Bakal turun') }, SEMBUNYI = 3, MAKS = 500, MAKS_B = 300;
  var aku = BP.baca('akun', null), ikut = {}, blok = BP.baca('blokir', {}), admin = false, orang = {}, tab = 'baru', alir = null, pairAlir = null, buka = null, izin = null, jamG = null;

  /* ---------- jaringan ---------- */
  function galat(k) { var e = new Error(k); e.k = k; return e; }
  function minta(u, o) { return fetch(u, o).then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (r.ok) return j; var m = j && (j.error && j.error.message || j.error) || r.status; throw galat(String(m)); }); }, function () { throw galat('jaringan'); }); }
  function kirimJson(u, d, m) { return minta(u, { method: m || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); }
  function token() { // token masuk berlaku 1 jam, diperbarui dengan token penyegar
    if (!aku) return Promise.reject(galat('masuk')); if (izin && izin.sampai > Date.now()) return Promise.resolve(izin.t); if (izin && izin.janji) return izin.janji;
    var siapa = aku.uid, p = minta('https://securetoken.googleapis.com/v1/token?key=' + KUNCI, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(aku.rt) }).then(function (j) {
      if (!aku || aku.uid !== siapa || j.user_id !== siapa) throw galat('masuk'); aku.rt = j.refresh_token; BP.simpan('akun', aku); izin = { t: j.id_token, sampai: Date.now() + (j.expires_in - 120) * 1000 }; return izin.t;
    }).catch(function (e) { izin = null; if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.k)) { lepas(); throw galat('masuk'); } throw e; });
    izin = { janji: p }; return p;
  }
  function tulis(d) { return token().then(function (t) { return kirimJson(DB + '.json?print=silent&auth=' + t, d, 'PATCH'); }); }
  function baca(j, q) { return minta(DB + j + '.json' + (q ? '?' + q : '')); }
  function bacaKu(j) { return token().then(function (t) { return baca(j, 'auth=' + t); }); }
  function pesan(e) { var k = e && e.k || ''; return k === 'jaringan' ? T('Tidak ada sambungan. Coba lagi.') : k === 'masuk' ? T('Sesi masuk berakhir. Masuk lagi.') : /denied/i.test(k) ? T('Ditolak server. Tunggu beberapa detik, lalu coba lagi.') : T('Gagal: {e}', { e: k }); }
  function urut(o) { return 'orderBy=' + encodeURIComponent(JSON.stringify(o.per)) + (o.sama != null ? '&equalTo=' + encodeURIComponent(JSON.stringify(o.sama)) : '') + '&limitToLast=' + o.n; }

  /* Satu aliran live. Server mengirim isi awal, lalu setiap perubahannya. */
  function Alir(o, ubah) {
    var me = this, es, jam, jeda = 2000; me.d = {}; me.siap = false; me.live = false;
    function pasang(jalur, v, tambal) {
      var p = jalur.split('/').filter(Boolean), x = me.d, i; if (tambal) { for (i in v || {}) pasang(jalur + '/' + i, v[i]); return; } if (!p.length) { me.d = v || {}; return; }
      for (i = 0; i < p.length - 1; i++) x = x[p[i]] = x[p[i]] && typeof x[p[i]] === 'object' ? x[p[i]] : {}; if (v == null) delete x[p[i]]; else x[p[i]] = v;
    }
    function sambung() {
      es = new EventSource(DB + 'posts.json?' + urut(o)); function terima(t) { return function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m) return; jeda = 2000; me.siap = me.live = true; me.galat = null; pasang(m.path, m.data, t); ubah(me); }; }
      es.addEventListener('put', terima(false)); es.addEventListener('patch', terima(true)); es.onerror = function () { es.close(); me.live = false; me.galat = true; ubah(me); clearTimeout(jam); jam = setTimeout(sambung, jeda); jeda = Math.min(60000, jeda * 2); };
    }
    me.stop = function () { clearTimeout(jam); if (es) { es.onerror = null; es.close(); } es = null; }; sambung();
  }

  /* ---------- akun ---------- */
  function b64(a) { return btoa(String.fromCharCode.apply(0, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function dari64(s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
  function acak(n) { return b64(crypto.getRandomValues(new Uint8Array(n))); }
  function masuk() {
    var L = BP.lembar('<p>' + T('Masuk dibuka di browser, di halaman Google yang resmi. Nama, foto, dan emailmu tersimpan di data login Evenkeel. Email tidak ditampilkan ke pengguna lain.') + '</p><p class="ingatkan">' + IK('perisai') + '<span>' + T('Evenkeel tidak pernah meminta API key bursa, seed phrase, atau password dompet.') + '</span></p><button type="button" class="tbl utama penuhLebar" data-k="google">' + IK('google') + '<span>' + T('Masuk dengan Google') + '</span></button>', { judul: T('Masuk ke Komunitas') });
    L.onclick = function (e) { if (!e.target.closest('[data-k=google]')) return; var o = { k: acak(32), s: acak(16), t: BP.kini() }; BP.simpan('masuk', o); BP.tutupLembar(); location.href = MASUK + '#k=' + o.k + '&s=' + o.s; };
  }
  root.BPmasuk = function (s, d) { // dipanggil Android saat browser mengembalikan sesi. Hanya diterima kalau diminta dari aplikasi ini dalam 30 menit terakhir.
    var o = BP.baca('masuk', null); if (!o || o.s !== s || BP.kini() - o.t > 1800) return void BP.kabar(T('Permintaan masuk sudah kedaluwarsa. Coba lagi.')); BP.simpan('masuk', null);
    var a; try { a = dari64(d); } catch (e) { return void BP.kabar(T('Gagal masuk. Coba lagi.')); }
    return crypto.subtle.importKey('raw', dari64(o.k), 'AES-GCM', false, ['decrypt']).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12), additionalData: new TextEncoder().encode(s) }, k, a.slice(12)); }).then(function (x) {
      x = JSON.parse(new TextDecoder().decode(x)); if (!x.uid || !x.token) throw galat('isi'); aku = { uid: x.uid, rt: x.token, foto: /^https:\/\/lh\d\.googleusercontent\.com\//.test(x.photo) && x.photo.length <= 300 ? x.photo : '', nama: x.name }; izin = null; BP.simpan('akun', aku); BP.tutupLembar(); BP.ke('komunitas'); return siapkan(true);
    }).catch(function (e) { BP.kabar(e.k ? pesan(e) : T('Gagal masuk. Coba lagi.')); });
  };
  function siapkan(baru) { // profil, daftar ikut, dan blokir dari server
    if (!aku) return Promise.resolve(); var u = aku.uid;
    return Promise.all([baca('users/' + u), bacaKu('following/' + u), bacaKu('private/' + u + '/blocked'), bacaKu('admins/' + u)]).then(function (r) {
      if (!aku || aku.uid !== u) return; aku.n = r[0] && r[0].n || null; aku.f = r[0] && r[0].f || ''; aku.t = r[0] && r[0].t; aku.siap = 1; if (r[0]) orang[u] = r[0]; ikut = r[1] || {}; blok = r[2] || {}; admin = !!r[3]; BP.simpan('akun', aku); BP.simpan('blokir', blok); gambar(true); if (!aku.n) return formNama(); if (baru) BP.kabar(T('Masuk sebagai {n}', { n: aku.n }));
    }).catch(function (e) { gambar(true); if (baru) BP.kabar(pesan(e)); });
  }
  function lepas() { aku = null; izin = null; ikut = {}; blok = {}; admin = false; BP.simpan('akun', null); BP.simpan('blokir', null); if (tab === 'ikut') tab = 'baru'; gambar(true); }
  function kunciNama(n) { return n.toLowerCase().split('.').join('-'); }
  function formNama(f) {
    var lama = aku.n, L = BP.lembar('<div class="isian satuK"><label for="kNama">' + T('Nama panggilan') + '</label><input id="kNama" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(lama || '') + '"><p class="kecil" id="kNamaG">' + T('3 sampai 20 huruf, angka, titik, atau garis bawah. Nama ini yang dilihat orang lain, bukan nama Google-mu.') + '</p></div>' + (aku.foto ? '<button type="button" class="st" role="switch" id="kFoto" aria-checked="' + !!aku.f + '"><span>' + T('Tampilkan foto Google') + '</span><i class="sakelar"></i></button>' : '') + '<button type="button" class="tbl utama penuhLebar" data-k="nama"><span>' + T('Simpan') + '</span></button>', { judul: lama ? T('Ubah profil') : T('Pilih nama panggilan') });
    L.onclick = function (e) {
      var fo = e.target.closest('#kFoto'); if (fo) return fo.setAttribute('aria-checked', fo.getAttribute('aria-checked') !== 'true'); var b = e.target.closest('[data-k=nama]'); if (!b || b.disabled) return;
      var n = $('kNama').value.trim(), g = $('kNamaG'), foto = $('kFoto') && $('kFoto').getAttribute('aria-checked') === 'true'; function salah(t) { g.textContent = t; g.className = 'kecil turun'; b.disabled = false; }
      if (!/^[A-Za-z0-9][A-Za-z0-9_.]{2,19}$/.test(n)) return salah(T('Pakai 3 sampai 20 huruf, angka, titik, atau garis bawah, diawali huruf atau angka.')); if (/evenkeel|admin|support|official|moderator/i.test(n)) return salah(T('Nama itu tidak boleh dipakai.')); b.disabled = true;
      baca('names/' + kunciNama(n)).then(function (p) {
        if (p && p !== aku.uid) return salah(T('Nama itu sudah dipakai orang lain.')); var d = {}, u = 'users/' + aku.uid + '/'; d['names/' + kunciNama(n)] = aku.uid; if (lama && kunciNama(lama) !== kunciNama(n)) d['names/' + kunciNama(lama)] = null; d['users/' + aku.uid] = { n: n, t: aku.t || WAKTU }; if (foto) d['users/' + aku.uid].f = aku.foto;
        return tulis(d).then(function () { aku.n = n; aku.f = foto ? aku.foto : ''; aku.t = aku.t || Date.now(); orang[aku.uid] = { n: n, f: aku.f, t: aku.t }; BP.simpan('akun', aku); BP.tutupLembar(); BP.kabar(T('Profil disimpan')); gambar(true); if (f) f(); });
      }).catch(function (e) { salah(pesan(e)); });
    };
  }
  function siap(f) { if (!aku) return masuk(); if (!aku.siap) return void siapkan(true).then(function () { if (aku && aku.n) f(); }); if (!aku.n) return formNama(f); f(); }
  function hapusAkun() {
    var L = BP.lembar('<p>' + T('Profil, nama, semua postingan, dan daftar ikutmu dihapus permanen. Balasanmu di postingan orang lain tetap ada tanpa nama. Posisi dan pengaturan di HP ini tidak ikut terhapus.') + '</p><button type="button" class="tbl bahaya penuhLebar" data-k="hapusakun"><span>' + T('Hapus akun komunitas') + '</span></button>', { judul: T('Hapus akun?') });
    L.onclick = function (e) {
      var b = e.target.closest('[data-k=hapusakun]'); if (!b || b.disabled) return; b.disabled = true; var u = aku.uid;
      (function postingan() { return baca('posts', urut({ per: 'u', sama: u, n: 100 })).then(function (p) { var d = {}, k = Object.keys(p || {}); if (!k.length) return; k.forEach(function (x) { d['posts/' + x] = null; }); return tulis(d).then(postingan); }); })().then(function () {
        var d = {}; Object.keys(ikut).forEach(function (x) { d['followers/' + x + '/' + u] = null; d['following/' + u + '/' + x] = null; }); d['private/' + u] = null; d['users/' + u] = null; if (aku.n) d['names/' + kunciNama(aku.n)] = null; return tulis(d);
      }).then(token).then(function (t) { return kirimJson('https://identitytoolkit.googleapis.com/v1/accounts:delete?key=' + KUNCI, { idToken: t }); }).then(function () { BP.tutupLembar(); lepas(); BP.kabar(T('Akun komunitas dihapus')); }).catch(function (x) { b.disabled = false; BP.kabar(/CREDENTIAL_TOO_OLD/.test(x.k) ? T('Isinya sudah dihapus. Untuk menghapus akunnya, keluar, masuk lagi, lalu ulangi.') : pesan(x)); });
    };
  }
  function lembarAkun() {
    if (!aku) return masuk(); if (!aku.siap || !aku.n) return siap(function () { }); function st(k, ik, n, w) { return '<button type="button" class="st ' + (w || '') + '" data-k="' + k + '">' + IK(ik) + '<span>' + n + '</span></button>'; }
    var L = BP.lembar('<div class="daftarS">' + st('profil', 'orang', T('Lihat profilku')) + st('ubah', 'pena', T('Ubah nama dan foto')) + (Object.keys(blok).length ? st('blokir', 'blokir', T('Orang yang diblokir ({n})', { n: Object.keys(blok).length })) : '') + st('keluar', 'keluar', T('Keluar')) + st('hapus', 'hapus', T('Hapus akun komunitas'), 'turun') + '</div>', { judul: esc(aku.n) });
    L.onclick = function (e) {
      var b = e.target.closest('[data-k]'); if (!b) return; var k = b.dataset.k; BP.tutupLembar(); if (k === 'profil') profil(aku.uid); if (k === 'ubah') formNama(); if (k === 'keluar') { lepas(); BP.kabar(T('Sudah keluar')); } if (k === 'hapus') hapusAkun();
      if (k === 'blokir') { var M = BP.lembar('<div class="daftarS">' + Object.keys(blok).map(function (u) { return '<div class="st"><span data-u="' + esc(u) + '">' + nm(u) + '</span><button type="button" class="tbl kecilan" data-lepas="' + esc(u) + '">' + T('Buka blokir') + '</button></div>'; }).join('') + '</div>', { judul: T('Orang yang diblokir') }); isiOrang(); M.onclick = function (x) { var y = x.target.closest('[data-lepas]'); if (y) blokir(y.dataset.lepas, false).then(BP.tutupLembar); }; }
    };
  }

  /* ---------- nama dan foto orang ---------- */
  function nm(u) { var o = orang[u]; return o && o.n ? esc(o.n) : o === null ? T('Akun dihapus') : '…'; }
  function wajah(u) { var o = orang[u]; return '<span class="wajah" data-w="' + esc(u) + '">' + (o && o.n ? esc(o.n.charAt(0).toUpperCase()) : '') + (o && o.f && /^https:\/\/lh\d\.googleusercontent\.com\//.test(o.f) ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(o.f) + '" onerror="this.remove()">' : '') + '</span>'; }
  var tunggu = {};
  function isiOrang() { // profil diambil sekali per orang
    document.querySelectorAll('[data-u]').forEach(function (e) { var u = e.dataset.u; if (u in orang || tunggu[u]) return; tunggu[u] = 1; baca('users/' + encodeURIComponent(u)).then(function (o) { orang[u] = o; delete tunggu[u]; document.querySelectorAll('[data-u]').forEach(function (x) { if (x.dataset.u === u) x.innerHTML = nm(u); }); document.querySelectorAll('[data-w]').forEach(function (x) { if (x.dataset.w === u) x.outerHTML = wajah(u); }); }, function () { delete tunggu[u]; }); });
  }

  /* ---------- postingan ---------- */
  function daftar(d) { return Object.keys(d).map(function (k) { return { id: k, o: d[k] }; }).filter(function (x) { return x.o && x.o.u && x.o.x && x.o.t && !blok[x.o.u] && (!(x.o.flags >= SEMBUNYI) || admin || aku && aku.uid === x.o.u); }); }
  function jml(o) { return Object.keys(o || {}).length; }
  function panas(x) { return (jml(x.o.r) + 2 * jml(x.o.b) + 1) / Math.pow(Math.max(0, Date.now() - x.o.t) / 36e5 + 2, 1.5); }
  function saring(d) { var a = daftar(d); if (tab === 'ikut') a = a.filter(function (x) { return ikut[x.o.u]; }); return a.sort(tab === 'tren' ? function (p, q) { return panas(q) - panas(p); } : function (p, q) { return q.o.t - p.o.t; }); }
  function teks(x) { return esc(x).replace(/\$([A-Za-z][A-Za-z0-9]{1,14})\b/g, function (m, c) { return '<button type="button" class="tanda" data-buka="' + c.toUpperCase() + 'USDT.P">$' + c.toUpperCase() + '</button>'; }); }
  function curiga(x) { return /https?:|www\.|t\.me|wa\.me|telegram|whatsapp|seed ?phrase|private ?key|airdrop|\b(giveaway|dm me)\b/i.test(x); }
  function keping(p) { if (!p) return ''; var m = BP.M.futures, r = m && m.peta[p + 'USDT'], u = r && BP.nadi.ubah(r); return '<button type="button" class="kepingK" data-buka="' + esc(p) + 'USDT.P">' + BP.koin(p, 'mini') + '<b>' + esc(p) + '</b>' + (u != null ? '<em data-kp="' + esc(p) + '" class="' + BP.arah(u) + '">' + BP.pil(u) + '</em>' : '') + '</button>'; }
  function lalu(t) { return BP.lalu(Math.min(BP.kini(), Math.floor(t / 1000))); }
  function satu(x, penuh) {
    var o = x.o, n = jml(o.r), rk = aku && o.r && o.r[aku.uid], jenis = {}; Object.keys(o.r || {}).forEach(function (u) { if (REAKSI[o.r[u]]) jenis[o.r[u]] = (jenis[o.r[u]] || 0) + 1; }); var atas = Object.keys(jenis).sort(function (a, b) { return jenis[b] - jenis[a]; }).slice(0, 3).map(function (k) { return REAKSI[k]; }).join('');
    return '<article class="pos" data-id="' + esc(x.id) + '"><header><button type="button" class="siapa" data-orang="' + esc(o.u) + '">' + wajah(o.u) + '<span><b data-u="' + esc(o.u) + '">' + nm(o.u) + '</b><small>' + lalu(o.t) + '</small></span></button>' + (o.m ? '<span class="chip ' + (o.m > 0 ? 'cN' : 'cT') + '">' + IK(o.m > 0 ? 'naik' : 'turun') + ' ' + (o.m > 0 ? 'Bullish' : 'Bearish') + '</span>' : '') + '<button type="button" class="titik" data-menu aria-label="' + T('Pilihan lain') + '">' + IK('titik') + '</button></header>'
      + (o.flags >= SEMBUNYI ? '<p class="ingatkan">' + IK('awas') + '<span>' + T('Disembunyikan dari orang lain karena {n} laporan.', { n: o.flags }) + '</span></p>' : '') + '<p class="isiPos">' + teks(o.x) + '</p>' + (curiga(o.x) ? '<p class="ingatkan">' + IK('awas') + '<span>' + T('Hati-hati penipuan. Jangan buka tautan atau kirim koin ke orang yang kamu kenal dari sini.') + '</span></p>' : '') + keping(o.p)
      + '<footer><button type="button" data-reaksi aria-pressed="' + !!rk + '" aria-label="' + T('Reaksi, {n}', { n: n }) + '">' + (rk ? '<i>' + REAKSI[rk] + '</i>' : IK('suka')) + '<span>' + (n || '') + '</span>' + (atas && !rk ? '<i class="kc">' + atas + '</i>' : '') + '</button>' + (penuh ? '' : '<button type="button" data-balasan aria-label="' + T('Balasan, {n}', { n: jml(o.b) }) + '">' + IK('balas') + '<span>' + (jml(o.b) || '') + '</span></button>') + '</footer></article>';
  }
  function kosong(a, isi) { return '<div class="kosong"><b>' + a + '</b>' + (isi || '') + '</div>'; }
  function rangka() { return [1, 2, 3].map(function () { return '<div class="pos"><div class="rangka" style="height:34px;width:46%"></div><div class="rangka" style="height:54px;margin-top:12px"></div></div>'; }).join(''); }
  function gambar(paksa) {
    if (BP.layar !== 'komunitas') return; clearTimeout(jamG); if (!paksa) { jamG = setTimeout(function () { gambar(true); }, 120); return; }
    var el = $('kDaftar'), h; $('kAkun').innerHTML = aku && aku.n ? wajah(aku.uid) : IK('orang'); $('kStatus').className = 'keadaan ' + (alir && alir.live ? 'live' : ''); $('kStatus').textContent = alir && alir.live ? 'Live' : alir && alir.galat ? T('Menyambung lagi') : T('Menyambung');
    if (tab === 'ikut' && !aku) h = kosong(T('Masuk dulu'), T('Postingan orang yang kamu ikuti tampil di sini.') + '<br><button type="button" class="tbl utama" data-k2="masuk"><span>' + T('Masuk dengan Google') + '</span></button>');
    else if (!alir || !alir.siap) h = alir && alir.galat ? kosong(T('Komunitas belum bisa dimuat'), T('Cek internetmu. Aplikasi mencoba lagi sendiri.')) : rangka();
    else { var a = saring(alir.d); h = a.length ? a.map(function (x) { return satu(x); }).join('') : tab === 'ikut' ? kosong(T('Belum ada postingan'), T('Ikuti orang dari profilnya, dengan mengetuk namanya.')) : kosong(T('Jadilah yang pertama'), T('Tulis pendapatmu tentang pasar atau satu koin.')); }
    if (el._h !== h) { el._h = h; el.innerHTML = h; isiOrang(); }
  }

  /* ---------- tulis postingan ---------- */
  function id() { return Date.now().toString(36) + acak(6); }
  function komposer(p) {
    siap(function () {
      var m = 0, koin = p || '', L = BP.lembar('<div class="isian satuK"><textarea id="kTeks" maxlength="' + MAKS + '" rows="5" placeholder="' + T('Apa pendapatmu? Tulis $BTC untuk menandai koin.') + '" aria-label="' + T('Isi postingan') + '"></textarea></div><p class="kecil hitungK" id="kHit">0/' + MAKS + '</p><div class="alatK"><div class="seg" role="radiogroup" aria-label="' + T('Arah') + '"><button type="button" role="radio" data-m="1" aria-checked="false">Bullish</button><button type="button" role="radio" data-m="0" aria-checked="true">' + T('Netral') + '</button><button type="button" role="radio" data-m="-1" aria-checked="false">Bearish</button></div></div><div class="isian satuK"><label for="kKoin">' + T('Koin (boleh kosong)') + '</label><input id="kKoin" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="BTC" value="' + esc(koin) + '"></div><button type="button" class="tbl utama penuhLebar" data-k="kirim" disabled><span>' + T('Posting') + '</span></button><p class="kecil">' + T('Semua orang bisa membacanya. Jangan tulis data pribadi.') + '</p>', { judul: T('Postingan baru') });
      L.oninput = function () { var x = $('kTeks').value; $('kHit').textContent = x.length + '/' + MAKS; L.querySelector('[data-k=kirim]').disabled = !x.trim(); };
      L.onclick = function (e) {
        var s = e.target.closest('[data-m]'); if (s) { m = +s.dataset.m; L.querySelectorAll('[data-m]').forEach(function (b) { b.setAttribute('aria-checked', b === s); }); return; } var b = e.target.closest('[data-k=kirim]'); if (!b || b.disabled) return;
        var x = $('kTeks').value.trim(), c = $('kKoin').value.trim().toUpperCase().replace(/^\$/, '').replace(/(USDT)?(\.P)?$/, ''), t = /\$([A-Za-z][A-Za-z0-9]{1,14})\b/.exec(x); if (!c && t) c = t[1].toUpperCase(); if (c && !/^[A-Z0-9]{1,20}$/.test(c)) return BP.kabar(T('Nama koin tidak dikenali'));
        var o = { u: aku.uid, x: x, t: WAKTU }, d = {}; if (c) o.p = c; if (m) o.m = m; d['posts/' + id()] = o; d['rate/' + aku.uid] = WAKTU; b.disabled = true; tulis(d).then(function () { BP.tutupLembar(); BP.getar(); BP.kabar(T('Terkirim')); if (BP.layar === 'komunitas' && tab !== 'baru') { tab = 'baru'; BP.pilihTab('tabKomunitas', tab); gambar(true); } root.scrollTo(0, BP.layar === 'komunitas' ? 0 : root.scrollY); }).catch(function (x) { b.disabled = false; BP.kabar(pesan(x)); });
      };
      $('kTeks').focus();
    });
  }

  /* ---------- satu postingan dengan balasannya ---------- */
  function cari(i) { return alir && alir.d[i] || pairAlir && pairAlir.d[i] || profilD[i]; } var profilD = {};
  function lembarPos(i) {
    if (!cari(i)) return; buka = i; var L = BP.lembar('<div id="kPos"></div><div id="kBalasan"></div><div class="tulisB"><textarea id="kB" rows="1" maxlength="' + MAKS_B + '" placeholder="' + T('Tulis balasan') + '" aria-label="' + T('Tulis balasan') + '"></textarea><button type="button" class="bulat" data-k="balas" aria-label="' + T('Kirim balasan') + '">' + IK('kirim') + '</button></div>', { judul: T('Diskusi'), tutup: function () { buka = null; } });
    segarPos(); L.onclick = function (e) {
      var b = e.target.closest('[data-k=balas]'), hp = e.target.closest('[data-hb]'); if (hp) { var h = {}; h['posts/' + i + '/b/' + hp.dataset.hb] = null; return void tulis(h).then(function () { lokal(i, function (o) { if (o.b) delete o.b[hp.dataset.hb]; }); }).catch(function (x) { BP.kabar(pesan(x)); }); }
      if (!b || b.disabled) return; var x = $('kB').value.trim(); if (!x) return; if (!aku || !aku.n) return siap(function () { lembarPos(i); $('kB').value = x; }); var d = {}, k = id(); d['posts/' + i + '/b/' + k] = { u: aku.uid, x: x, t: WAKTU }; d['rate/' + aku.uid] = WAKTU; b.disabled = true; tulis(d).then(function () { if (buka === i) { $('kB').value = ''; b.disabled = false; } lokal(i, function (o) { (o.b = o.b || {})[k] = o.b[k] || { u: aku.uid, x: x, t: Date.now() }; }); }).catch(function (y) { b.disabled = false; BP.kabar(pesan(y)); });
    };
  }
  function lokal(i, f) { [alir && alir.d, pairAlir && pairAlir.d, profilD].forEach(function (d) { if (d && d[i]) f(d[i]); }); segarSemua(); }
  function segarPos() {
    if (!buka || !$('kPos')) return; var o = cari(buka); if (!o) { $('kPos').innerHTML = kosong(T('Postingan ini sudah dihapus')); $('kBalasan').innerHTML = ''; return; } var a = $('kPos'), h = satu({ id: buka, o: o }, true), b = Object.keys(o.b || {}).map(function (k) { return { k: k, o: o.b[k] }; }).filter(function (z) { return z.o && z.o.x && !blok[z.o.u]; }).sort(function (p, q) { return p.o.t - q.o.t; });
    if (a._h !== h) { a._h = h; a.innerHTML = h; } $('kBalasan').innerHTML = b.length ? b.map(function (z) { return '<div class="bls"><button type="button" class="siapa" data-orang="' + esc(z.o.u) + '">' + wajah(z.o.u) + '</button><div><b data-u="' + esc(z.o.u) + '">' + nm(z.o.u) + '</b><small>' + lalu(z.o.t) + '</small><p>' + teks(z.o.x) + '</p></div>' + (aku && (aku.uid === z.o.u || admin) ? '<button type="button" class="titik" data-hb="' + esc(z.k) + '" aria-label="' + T('Hapus balasan') + '">' + IK('hapus') + '</button>' : '') + '</div>'; }).join('') : '<p class="kecil" style="padding:12px 0">' + T('Belum ada balasan.') + '</p>'; isiOrang();
  }

  /* ---------- reaksi, ikuti, blokir, laporkan ---------- */
  function reaksi(i, k) { var o = cari(i); if (!o) return; var u = aku.uid, lama = o.r && o.r[u], baru = lama === k ? null : k, d = {}; function set(v) { lokal(i, function (p) { p.r = p.r || {}; if (v) p.r[u] = v; else delete p.r[u]; }); } d['posts/' + i + '/r/' + u] = baru; BP.getar(); set(baru); tulis(d).catch(function (e) { set(lama); BP.kabar(pesan(e)); }); }
  function pilihReaksi(b, i) {
    var x = b.closest('.pos'), a = x.querySelector('.pilihR'); if (a) return a.remove(); document.querySelectorAll('.pilihR').forEach(function (e) { e.remove(); }); var o = cari(i), ku = aku && o.r && o.r[aku.uid];
    x.insertAdjacentHTML('beforeend', '<div class="pilihR kaca" role="group">' + Object.keys(REAKSI).map(function (k) { return '<button type="button" data-r="' + k + '" aria-pressed="' + (ku === k) + '" aria-label="' + NAMA_R[k] + '">' + REAKSI[k] + '</button>'; }).join('') + '</div>');
  }
  function ikuti(u, y) { var d = {}; d['following/' + aku.uid + '/' + u] = d['followers/' + u + '/' + aku.uid] = y ? true : null; return tulis(d).then(function () { if (y) ikut[u] = true; else delete ikut[u]; gambar(true); }); }
  function blokir(u, y) { var d = {}; d['private/' + aku.uid + '/blocked/' + u] = y ? true : null; if (y && ikut[u]) { d['following/' + aku.uid + '/' + u] = null; d['followers/' + u + '/' + aku.uid] = null; } return tulis(d).then(function () { if (y) { blok[u] = true; delete ikut[u]; } else delete blok[u]; BP.simpan('blokir', blok); BP.kabar(y ? T('Diblokir. Postingannya tidak tampil lagi.') : T('Blokir dibuka')); segarSemua(); }).catch(function (e) { BP.kabar(pesan(e)); }); }
  function hapusPos(i) { var L = BP.lembar('<p>' + T('Postingan dan semua balasannya dihapus permanen.') + '</p><button type="button" class="tbl bahaya penuhLebar" data-k="ya"><span>' + T('Hapus postingan') + '</span></button>', { judul: T('Hapus postingan?') }); L.onclick = function (e) { if (!e.target.closest('[data-k=ya]')) return; BP.tutupLembar(); var d = {}; d['posts/' + i] = null; tulis(d).then(function () { [alir && alir.d, pairAlir && pairAlir.d, profilD].forEach(function (z) { if (z) delete z[i]; }); segarSemua(); BP.kabar(T('Postingan dihapus')); }).catch(function (x) { BP.kabar(pesan(x)); }); }; }
  function lapor(i) {
    siap(function () {
      var L = BP.lembar('<div class="daftarS">' + [['scam', T('Penipuan')], ['spam', T('Spam atau iklan')], ['abuse', T('Hinaan atau ancaman')], ['other', T('Lainnya')]].map(function (a) { return '<button type="button" class="st" data-a="' + a[0] + '"><span>' + a[1] + '</span></button>'; }).join('') + '</div><p class="kecil">' + T('Setelah {n} laporan, postingan disembunyikan dari semua orang.', { n: SEMBUNYI }) + '</p>', { judul: T('Kenapa dilaporkan?') });
      L.onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; BP.tutupLembar(); baca('posts/' + i + '/flags').then(function (n) { var d = {}; d['reports/' + i + '/' + aku.uid] = b.dataset.a; d['posts/' + i + '/flags'] = (n || 0) + 1; return tulis(d); }).then(function () { BP.kabar(T('Terima kasih, laporanmu diterima')); }).catch(function (x) { BP.kabar(/denied/i.test(x.k) ? T('Kamu sudah melaporkan postingan ini') : pesan(x)); }); };
    });
  }
  function menu(i) {
    var o = cari(i); if (!o) return; var ku = aku && aku.uid === o.u; function st(k, ik, n, w) { return '<button type="button" class="st ' + (w || '') + '" data-k="' + k + '">' + IK(ik) + '<span>' + n + '</span></button>'; }
    var L = BP.lembar('<div class="daftarS">' + (ku ? '' : st('lapor', 'lapor', T('Laporkan')) + st('blokir', 'blokir', T('Blokir orang ini'))) + (ku || admin ? st('hapus', 'hapus', T('Hapus postingan'), 'turun') : '') + (admin && !ku ? st('larang', 'awas', T('Larang orang ini memposting'), 'turun') : '') + '</div>', { judul: T('Pilihan') });
    L.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) return; var k = b.dataset.k; BP.tutupLembar(); if (k === 'lapor') lapor(i); if (k === 'hapus') hapusPos(i); if (k === 'blokir') siap(function () { blokir(o.u, true); }); if (k === 'larang') { var d = {}; d['banned/' + o.u] = true; tulis(d).then(function () { BP.kabar(T('Orang ini tidak bisa memposting lagi')); }).catch(function (x) { BP.kabar(pesan(x)); }); } };
  }
  function profil(u) {
    var L = BP.lembar('<div class="orangP"><span class="besarW">' + wajah(u) + '</span><h3 data-u="' + esc(u) + '">' + nm(u) + '</h3><p class="kecil" id="kPf"></p></div><div id="kAksiP"></div><div id="kPosP">' + rangka() + '</div>', { judul: T('Profil') }); isiOrang();
    function aksi() { if (!$('kAksiP') || aku && aku.uid === u) return; $('kAksiP').innerHTML = '<button type="button" class="tbl penuhLebar ' + (ikut[u] ? '' : 'utama') + '" data-k="ikut"><span>' + (ikut[u] ? T('Berhenti mengikuti') : T('Ikuti')) + '</span></button>'; } aksi();
    baca('followers/' + encodeURIComponent(u)).then(function (f) { if ($('kPf')) $('kPf').textContent = T('{n} pengikut', { n: jml(f) }); }, function () { });
    baca('posts', urut({ per: 'u', sama: u, n: 30 })).then(function (d) { if (!$('kPosP')) return; profilD = d || {}; var a = daftar(profilD).sort(function (p, q) { return q.o.t - p.o.t; }); $('kPosP').innerHTML = a.length ? a.map(function (x) { return satu(x); }).join('') : kosong(T('Belum ada postingan')); isiOrang(); }, function (e) { if ($('kPosP')) $('kPosP').innerHTML = kosong(pesan(e)); });
    L.onclick = function (e) { var b = e.target.closest('[data-k=ikut]'); if (!b || b.disabled) return; if (!aku || !aku.n) return siap(function () { profil(u); }); b.disabled = true; ikuti(u, !ikut[u]).then(aksi, function (x) { aksi(); BP.kabar(pesan(x)); }); };
  }
  document.addEventListener('click', function (e) { if (e.target.closest('#lembar [data-buka]')) BP.tutupLembar(); }, true);
  document.addEventListener('click', function (e) {
    var p = e.target.closest('.pos,.bls'); var o = e.target.closest('[data-orang]'); if (o) return profil(o.dataset.orang); if (!p || !p.dataset.id || e.target.closest('[data-buka]')) return; var i = p.dataset.id, r = e.target.closest('[data-r]');
    if (r) { r.parentNode.remove(); return siap(function () { reaksi(i, r.dataset.r); }); } if (e.target.closest('[data-reaksi]')) return pilihReaksi(e.target.closest('[data-reaksi]'), i); if (e.target.closest('[data-menu]')) return menu(i); if (buka !== i) lembarPos(i);
  });

  /* ---------- diskusi di halaman pair ---------- */
  function gambarPair() { var el = $('diskusi'); if (!el || !pairAlir) return; var a = pairAlir.siap ? daftar(pairAlir.d).sort(function (p, q) { return q.o.t - p.o.t; }) : null, h = '<section><div class="judulbaris"><h3>' + T('Diskusi {a}', { a: esc(pairAlir.k) }) + '</h3><button type="button" class="tbl kecilan" data-tulis="' + esc(pairAlir.k) + '">' + IK('pena') + '<span>' + T('Tulis') + '</span></button></div></section>' + (a ? a.length ? a.map(function (x) { return satu(x); }).join('') : kosong(T('Belum ada yang membahas {a}', { a: esc(pairAlir.k) })) : pairAlir.galat ? kosong(T('Komunitas belum bisa dimuat')) : rangka()); if (el._h !== h) { el._h = h; el.innerHTML = h; isiOrang(); } }
  root.BPKomunitas = {
    pair: function (base) { this.lepas(); var k = base.replace(/^10+(?=\D)/, '').toUpperCase(); $('diskusi')._h = null; pairAlir = new Alir({ per: 'p', sama: k, n: 50 }, function () { gambarPair(); segarPos(); }); pairAlir.k = k; gambarPair(); }, lepas: function () { if (pairAlir) pairAlir.stop(); pairAlir = null; }, akun: function () { return aku; }
  };
  BP.pada('panel', function (n) { var A = BP.A(); if (n === 'diskusi' && A && BP.layar === 'pair') root.BPKomunitas.pair(A.pair.base); else root.BPKomunitas.lepas(); }); BP.pada('lepas', function () { root.BPKomunitas.lepas(); });
  function segarSemua() { gambar(true); gambarPair(); segarPos(); }

  /* ---------- kejadian layar ---------- */
  function mulai() { if (!alir) alir = new Alir({ per: 't', n: 100 }, function () { gambar(); segarPos(); }); BP.nadi.mulai('komunitas'); }
  function henti() { if (alir) alir.stop(); alir = null; BP.nadi.stop('komunitas'); }
  var TABK = [['baru', T('Terbaru')], ['tren', T('Trending')], ['ikut', T('Mengikuti')]];
  BP.pada('masuk', function (n) { if (n !== 'komunitas') return; if (!$('tabKomunitas').firstChild) { BP.tabTeks('tabKomunitas', TABK, tab, function (t) { tab = t; gambar(true); root.scrollTo(0, 0); }); $('kTulis').innerHTML = IK('pena'); } $('kDaftar')._h = null; mulai(); gambar(true); if (aku && !aku.dicek) { Object.defineProperty(aku, 'dicek', { value: 1, configurable: true }); siapkan(false); } });
  BP.pada('keluar', function (n) { if (n === 'komunitas') henti(); });
  BP.pada('tidur', function () { if (BP.layar === 'komunitas') henti(); }); BP.pada('bangun', function () { if (BP.layar === 'komunitas') { mulai(); gambar(true); } });
  BP.pada('nadi', function () { if (BP.layar !== 'komunitas') return; var m = BP.M.futures; if (m) document.querySelectorAll('#kDaftar [data-kp]').forEach(function (e) { var r = m.peta[e.dataset.kp + 'USDT'], u = r && BP.nadi.ubah(r); if (u == null) return; e.className = BP.arah(u); e.innerHTML = BP.pil(u); }); });
  setInterval(function () { if (!document.hidden) gambar(true); }, 30000);
  $('kTulis').addEventListener('click', function () { BP.getar(); komposer(); }); $('kAkun').addEventListener('click', lembarAkun);
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-tulis]'); if (t) komposer(t.dataset.tulis); if (e.target.closest('[data-k2=masuk]')) masuk(); });
})(typeof self !== 'undefined' ? self : this);
