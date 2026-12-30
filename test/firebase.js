// Firebase tiruan di dalam halaman: basis data, aliran live, dan token. Setiap tulisan dicatat supaya bisa diputar ulang terhadap aturan asli.
(function () {
  var DB = window.__DB = window.__AWAL_DB, H = 'evenkeel-2d50f-default-rtdb', al = [], catat = window.__tulis = [], asli = window.fetch; window.__fbMati = false;
  function ambil(p) { return p.split('/').filter(Boolean).reduce(function (x, k) { return x == null ? null : x[k] == null ? null : x[k]; }, DB); }
  function set(p, v) { p = p.split('/').filter(Boolean); var x = DB; p.slice(0, -1).forEach(function (k) { x = x[k] = x[k] || {}; }); if (v === null) delete x[p[p.length - 1]]; else x[p[p.length - 1]] = v; }
  function isi(v, t) { return v && typeof v === 'object' ? v['.sv'] ? t : Object.keys(v).reduce(function (o, k) { o[k] = isi(v[k], t); return o; }, {}) : v; }
  function pilih(q) { var per = JSON.parse(q.get('orderBy') || '"t"'), sama = q.get('equalTo') && JSON.parse(q.get('equalTo')), r = {}, o = DB.posts || {}; Object.keys(o).filter(function (k) { return sama == null || o[k][per] === sama; }).sort(function (a, b) { return o[a].t - o[b].t; }).slice(-q.get('limitToLast')).forEach(function (k) { r[k] = o[k]; }); return r; }
  window.fetch = function (u, o) {
    var x = new URL(u), j, st = 200; o = o || {}; if (!/googleapis|firebasedatabase/.test(x.hostname)) return asli(u, o); if (window.__fbMati) return Promise.reject(new TypeError('mati'));
    if (/securetoken/.test(x.hostname)) { var rt = new URLSearchParams(o.body).get('refresh_token'); j = { user_id: rt.slice(3), refresh_token: rt, id_token: 'id-' + rt.slice(3), expires_in: '3600' }; }
    else if (/identitytoolkit/.test(x.hostname)) j = { ok: 1 };
    else if (o.method === 'PATCH') { var d = JSON.parse(o.body), t = Date.now(), n = isi(d, t); catat.push({ uid: (x.searchParams.get('auth') || '').slice(3), sebelum: JSON.parse(JSON.stringify(DB)), d: n, t: t }); if (window.__tolak) { window.__tolak = false; st = 401; j = { error: 'Permission denied' }; } else { Object.keys(n).forEach(function (k) { set(k, n[k]); }); siar(n); j = null; } }
    else { var p = x.pathname.replace(/\.json$/, ''); j = p === '/posts' ? pilih(x.searchParams) : ambil(p); }
    j = JSON.parse(JSON.stringify(j === undefined ? null : j)); return new Promise(function (ok) { setTimeout(function () { ok(new Response(JSON.stringify(j), { status: st })); }, 25); });
  };
  function siar(n) { al.forEach(function (e) { Object.keys(n).forEach(function (k) { if (k.indexOf('posts/') === 0) e.beri('put', { path: k.slice(5), data: n[k] }); }); }); }
  window.__orangLain = function (d) { var n = isi(d, Date.now()); Object.keys(n).forEach(function (k) { set(k, n[k]); }); siar(n); };
  window.__alir = al; window.EventSource = function (u) { var me = this, f = {}; me.url = u; al.push(me); me.addEventListener = function (k, g) { f[k] = g; }; me.beri = function (k, d) { d = JSON.stringify(d); setTimeout(function () { if (!me.tutup) f[k] && f[k]({ data: d }); }, 5); }; me.close = function () { me.tutup = true; var i = al.indexOf(me); if (i >= 0) al.splice(i, 1); }; setTimeout(function () { if (window.__fbMati) return me.onerror && me.onerror(); me.beri('put', { path: '/', data: pilih(new URL(u).searchParams) }); }, 30); };
})();
