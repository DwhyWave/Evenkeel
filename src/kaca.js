/* Evenkeel: kaca cair. Tepi kaca membelokkan isi di belakangnya memakai peta geser, seperti lensa sungguhan.
   Tiga tingkat: penuh (pembiasan + buram), ringan (buram saja), mati (warna padat). */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', svg = null, no = 0, mode = 'penuh';
  function peta(w, h, r, tepi) { // merah = geser mendatar, hijau = geser tegak, 128 = diam
    var k = document.createElement('canvas'), x = k.getContext('2d'), im, d, i, j, q = 0; k.width = w; k.height = h; im = x.createImageData(w, h); d = im.data;
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) {
      var px = i + 0.5 - w / 2, py = j + 0.5 - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.sqrt(ax * ax + ay * ay);
      var s = l + Math.min(Math.max(qx, qy), 0) - r, t = Math.min(1, Math.max(0, 1 + s / tepi)), m = 1 - Math.sqrt(1 - t * t), nx = 0, ny = 0;
      if (l > 0.001) { nx = ax / l * (px < 0 ? -1 : 1); ny = ay / l * (py < 0 ? -1 : 1); } else if (qx > qy) nx = px < 0 ? -1 : 1; else ny = py < 0 ? -1 : 1;
      d[q++] = 128 - nx * m * 127; d[q++] = 128 - ny * m * 127; d[q++] = 128; d[q++] = 255;
    }
    x.putImageData(im, 0, 0); return k.toDataURL('image/png');
  }
  function el(n, a, isi) { var e = document.createElementNS(NS, n), k; for (k in a) e.setAttribute(k, a[k]); (isi || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function lensa(e) {
    var w = e.offsetWidth, h = e.offsetHeight; if (!w || !h) return;
    if (mode !== 'penuh') { e.style.backdropFilter = ''; e.style.webkitBackdropFilter = ''; return; }
    var id = e.dataset.lensaId || (e.dataset.lensaId = 'lensa' + (++no)), u = w + 'x' + h;
    if (e.dataset.lensaUkuran !== u) {
      var lama = document.getElementById(id); if (lama) lama.remove();
      var r = Math.min(w, h) / 2, br = parseFloat(getComputedStyle(e).borderRadius); if (br && br < r) r = br; var img = el('feImage', { x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'peta' }), url = peta(w, h, r, Math.min(26, Math.min(w, h) * 0.42));
      img.setAttribute('href', url); img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
      svg.appendChild(el('filter', { id: id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, [
        el('feGaussianBlur', { 'in': 'SourceGraphic', stdDeviation: 5, result: 'buram' }), img, el('feDisplacementMap', { 'in': 'buram', in2: 'peta', scale: 64, xChannelSelector: 'R', yChannelSelector: 'G', result: 'bias' }), el('feColorMatrix', { 'in': 'bias', type: 'saturate', values: 1.7 })]));
      e.dataset.lensaUkuran = u;
    }
    e.style.backdropFilter = 'url(#' + id + ')'; e.style.webkitBackdropFilter = 'url(#' + id + ')';
  }
  function semua() { document.querySelectorAll('[data-lensa]').forEach(lensa); }
  root.BPKaca = {
    mode: function (m) { mode = m; document.documentElement.dataset.kaca = m; if (!svg) { svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0' }); document.body.appendChild(svg); } semua(); },
    segar: semua,
    // HP berinti sedikit atau bermemori kecil memakai kaca ringan supaya gulir tetap mulus
    bawaan: function () { var n = navigator; return (n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency < 4) || (root.matchMedia && matchMedia('(prefers-reduced-transparency: reduce)').matches) ? 'ringan' : 'penuh'; }
  };
  var j; root.addEventListener('resize', function () { clearTimeout(j); j = setTimeout(semua, 120); });
})(typeof self !== 'undefined' ? self : this);
