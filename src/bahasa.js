/* Evenkeel: bahasa. Teks sumber ditulis dalam bahasa Indonesia di dalam kode, terjemahannya ada di android/assets/bahasa/*.json.
   T('Harga {p}', {p: 1}) mencari terjemahan lalu mengisi angkanya. Bagian setelah | hanya keterangan untuk penerjemah. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(root); else root.T = factory(root); })(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var DAFTAR = [['id', 'Bahasa Indonesia'], ['en', 'English'], ['ms', 'Bahasa Melayu'], ['es', 'Español'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['zh', '简体中文'], ['zh-TW', '繁體中文'], ['ja', '日本語'], ['ko', '한국어']];
  var K = null;
  function T(s, a) {
    var t = K && K[s]; if (!t) { var i = s.indexOf('|'); t = i > 0 ? s.slice(0, i) : s; }
    return a ? t.replace(/\{(\w+)\}/g, function (m, k) { var v = a[k] == null ? '' : String(a[k]); return T.kanan && v && !/[\u0600-\u06ff<]/.test(v) ? '\u2066' + v + '\u2069' : v; }) : t; // angka di dalam teks Arab dijaga urutannya
  }
  T.daftar = DAFTAR; T.kode = 'id'; T.kanan = false;
  T.cocok = function (l) { // kode bahasa HP -> bahasa yang tersedia
    l = String(l || '').replace('_', '-'); if (/^(id|in)\b/i.test(l)) return 'id'; if (/^zh/i.test(l)) return /tw|hk|mo|hant/i.test(l) ? 'zh-TW' : 'zh';
    var p = l.split('-')[0].toLowerCase(), i; for (i = 0; i < DAFTAR.length; i++) if (DAFTAR[i][0] === p) return p; return 'en';
  };
  T.isi = function (kode, kamus) { T.kode = kode; T.kanan = kode === 'ar'; K = kode === 'id' ? null : kamus; };
  T.pakai = function (kode) { var o = null; if (kode !== 'id') try { o = JSON.parse(root.Android.kamus(kode)); } catch (e) { } T.isi(o || kode === 'id' ? kode : 'id', o); };
  // tanggal pendek menurut bahasa, angkanya selalu 0-9
  T.lokal = function () { return { ar: 'ar-u-nu-latn', hi: 'hi-u-nu-latn', th: 'th-u-ca-gregory-nu-latn', zh: 'zh-CN', pt: 'pt-BR' }[T.kode] || T.kode; };
  T.daftarKata = function (l) { if (l.length < 2) return l.join(''); try { return new Intl.ListFormat(T.lokal(), { type: 'conjunction' }).format(l); } catch (e) { return l.join(', '); } };
  if (root.document) {
    var s = {}; try { s = JSON.parse(localStorage.getItem('bp.setelan')) || {}; } catch (e) { }
    T.hp = T.cocok(root.navigator && navigator.language); T.pakai(s.bahasa || T.hp); document.documentElement.lang = T.kode; document.documentElement.dir = T.kanan ? 'rtl' : 'ltr';
  }
  return T;
});
