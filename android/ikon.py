"""Ikon Evenkeel: satu candle yang dibelah, dari kaca cair.
Dihitung per piksel (pembiasan, serapan warna, pantulan kotak cahaya, kaustik), bukan gambar hasil AI atau gradasi tempelan.
Kanvas 108dp Android = 1536 px; yang terlihat 72dp di tengah = 1024 px. Jalankan: python3 android/ikon.py"""
import os, numpy as np, cv2
N, C = 1536, 768.
D = os.path.dirname(os.path.abspath(__file__)); RES = os.path.join(D, 'res')
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) + .5

def hexa(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)], np.float32)
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055).astype(np.float32)
def kotak(cx, cy, w, h, r, x=None, y=None): # jarak bertanda kotak bersudut bulat, negatif di dalam
    x = (X if x is None else x) - cx; y = (Y if y is None else y) - cy
    qx = np.abs(x) - (w / 2 - r); qy = np.abs(y) - (h / 2 - r)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def irisan(a, b, k): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)
def cakup(d): return np.clip(.5 - d, 0, 1)
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REPLICATE)
def tegak(c1, c2, y0, y1): t = np.clip((Y - y0) / (y1 - y0), 0, 1)[..., None]; return lin(hexa(c1)) * (1 - t) + lin(hexa(c2)) * t

class Kanvas:
    def __init__(s, bg): s.im = bg.copy(); s.p = np.zeros_like(bg); s.a = np.zeros((N, N), np.float32) # im: gambar utuh; p dan a: lapisan depan saja
    def timpa(s, warna, m):
        w = m[..., None]; s.im = s.im * (1 - w) + warna * w; s.p = s.p * (1 - w) + warna * w; s.a = s.a * (1 - m) + m
    def kaca(s, d, c1, c2, y0, y1, tebal, terang=.85, kaustik=.55, bening=.55, serap=1.05, bias=.9, by=24, bs=28, bayang=.28, f0=.07):
        m = cakup(d); wt = tegak(c1, c2, y0, y1); b = np.zeros_like(m); b[by:] = m[:-by]; b2 = np.zeros_like(m); b2[6:] = m[:-6]
        s.timpa(wt.mean((0, 1)) * .35, np.clip(blur(b, bs) * bayang + blur(b2, 7) * bayang * .55, 0, 1)) # bayangan membawa warna kacanya
        t = np.clip(-d / tebal, 0, 1); h = (1 - (1 - t) ** 2.6) ** (1 / 2.6) * tebal; h = blur(np.where(d < 0, h, 0).astype(np.float32), 2.2)
        gy, gx = np.gradient(h); nz = 1 / np.sqrt(1 + (.92 * gx) ** 2 + (.92 * gy) ** 2); nx = -.92 * gx * nz; ny = -.92 * gy * nz
        lt = cv2.remap(s.im, (X - .5 - nx * h * bias).astype(np.float32), (Y - .5 - ny * h * bias).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        tb = np.clip(h / tebal, 0, 1)[..., None]; tembus = lt * np.exp(np.log(np.clip(wt, 1e-3, .98)) * serap * (.35 + .65 * tb)) # Beer-Lambert
        isi = tembus * bening + wt * (1 - bening) * (1 + .10 * (1 - tb))
        isi = isi + np.clip(wt * 1.35 + .06, 0, 1) * (np.clip(ny, 0, 1) ** 1.3 * (1 - t) ** .8 * kaustik)[..., None]
        rx = 2 * nz * nx; ry = 2 * nz * ny; F = f0 + (1 - f0) * np.clip(1 - nz, 0, 1) ** 4
        sp = F * (np.exp(-((ry + .80) / .20) ** 4) * np.exp(-(rx / .72) ** 6) * 7.5 + np.clip(-ry, 0, 1) ** 2 * .35 + .25 * (np.exp(-((rx - .9) / .12) ** 2) + np.exp(-((rx + .9) / .12) ** 2)) + np.exp(-((ry - .93) / .10) ** 2) * 1.65) * terang
        g = np.clip(1 - np.abs(-d - 2.6) / 2.6, 0, 1); sp = np.clip(sp + g * (np.clip(-ny * 1.25, 0, 1) ** 1.4 * .9 + np.clip(ny, 0, 1) ** 2.4 * .4 + .06), 0, 1)[..., None]
        isi = np.clip(isi, 0, 1); s.timpa(isi + (1 - isi) * sp, m)

SUDUT, W, H, R, SW, T, K, CELAH, GESER = -25, 446, 486, 80, 46, 836, 22, 15, 24
def bentuk():
    a = np.deg2rad(SUDUT); ux, uy = np.cos(a), np.sin(a); g = (X - C) * np.sin(-a) + (Y - C) * np.cos(a)
    f = lambda w, h, r, o: kotak(0, 0, w, h, r, x=X - C - ux * o, y=Y - C - uy * o)
    return dict(ba=irisan(f(W, H, R, GESER), g + CELAH, K), bb=irisan(f(W, H, R, -GESER), -g + CELAH, K), sa=irisan(f(SW, T, SW / 2, GESER), g + CELAH + 26, 12), sb=irisan(f(SW, T, SW / 2, -GESER), -g + CELAH + 26, 12))
LATAR = ('#F1F6FF', '#A9C3FB') # warna di tepi atas dan bawah bidang 72dp
def latar(): # gradasi 108dp di ruang sRGB, sama seperti yang digambar Android
    a, b = (hexa(c) for c in ujung()); t = (Y / N)[..., None]; return lin(a * (1 - t) + b * t)
def ujung(): a, b = hexa(LATAR[0]), hexa(LATAR[1]); f = lambda c: '#%02X%02X%02X' % tuple(int(round(float(v) * 255)) for v in np.clip(c, 0, 1)); return f(a - (b - a) * .25), f(b + (b - a) * .25)
HJ, MR = ('#4DF5B8', '#07BC82', '#008F62'), ('#FF9C88', '#FB4A60', '#D9213F')

def lukis():
    q = bentuk(); k = Kanvas(latar()); st = dict(tebal=SW / 2, bayang=.16, by=12, bs=14, kaustik=.3, bening=.15, terang=.8)
    k.kaca(q['sb'], MR[1], MR[2], C, C + T / 2, **st); k.kaca(q['sa'], HJ[0], HJ[1], C - T / 2, C, **st)
    k.kaca(q['bb'], MR[0], MR[1], C - 90, C + H / 2, 84); k.kaca(q['ba'], HJ[0], HJ[1], C - H / 2, C + 90, 84)
    return k, np.minimum.reduce(list(q.values()))
def simpan(p, rgb, a=None, s=None):
    x = np.dstack([rgb, a]) if a is not None else rgb
    if s: x = cv2.resize(x, (s, s), interpolation=cv2.INTER_AREA)
    if a is not None: al = x[..., 3:]; x = np.dstack([srgb(x[..., :3] / np.maximum(al, 1e-4)), np.clip(al, 0, 1)])
    else: x = srgb(x)
    x = (x * 255 + .5).astype(np.uint8); os.makedirs(os.path.dirname(p), exist_ok=True); cv2.imwrite(p, cv2.cvtColor(x, cv2.COLOR_RGBA2BGRA if a is not None else cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 9])

if __name__ == '__main__':
    k, d = lukis(); P = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}; e = slice(256, 1280); putih = np.ones_like(k.im)
    lama = cakup(kotak(C, C, 1024 * .92, 1024 * .92, 1024 * .21)); tengah = k.im[e, e]
    for n, f in P.items():
        simpan(f'{RES}/mipmap-{n}/ic_launcher_foreground.png', k.p, k.a, int(108 * f))
        m = cakup(d); simpan(f'{RES}/mipmap-{n}/ic_launcher_monochrome.png', putih * m[..., None], m, int(108 * f))
        l = lama[e, e]; simpan(f'{RES}/mipmap-{n}/ic_launcher.png', tengah * l[..., None], l, int(48 * f)) # Android 7 ke bawah
        # ikon notifikasi: siluet putih, celahnya dilebarkan supaya tetap terlihat di 24dp
        a = np.deg2rad(SUDUT); g = (X - C) * np.sin(-a) + (Y - C) * np.cos(a); s = np.minimum(kotak(C, C, 500, 500, 84), kotak(C, C, 96, 860, 48)); s = np.maximum(s, 34 - np.abs(g)); z = slice(int(C - 470), int(C + 470)); m = cakup(s)[z, z]
        simpan(f'{RES}/drawable-{n}/ic_notif.png', putih[z, z] * m[..., None], m, int(24 * f))
    a, b = ujung(); os.makedirs(f'{RES}/drawable', exist_ok=True)
    open(f'{RES}/drawable/ikon_latar.xml', 'w').write(f'<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n    <gradient android:angle="270" android:startColor="{a}" android:endColor="{b}" />\n</shape>\n')
    open(f'{RES}/mipmap-anydpi-v26/ic_launcher.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@drawable/ikon_latar" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />\n</adaptive-icon>\n')
    simpan('/home/claude/work/ikon/ikon-1024.png', tengah); np.savez_compressed('/home/claude/work/ikon/data.npz', im=k.im.astype(np.float16), d=d.astype(np.float16), p=k.p.astype(np.float16), a=k.a.astype(np.float16))
