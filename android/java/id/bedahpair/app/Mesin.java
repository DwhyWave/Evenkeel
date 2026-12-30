package id.bedahpair.app;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * Salinan aturan di src/engine.js untuk pemindaian latar belakang.
 * Setiap perubahan aturan harus dibuat di kedua tempat; test/kembar.sh membandingkan hasilnya.
 * Nilai yang belum ada ditulis NaN.
 */
final class Mesin {
    static final int JAM = 3600, JAM4 = 14400, HARI = 86400;
    static final double LEG_M = 3, LEG_K = 1.6, CLUSTER = 0.35, SETENGAH = 0.45, JAUH = 0.3, ZONA_MAKS = 4;
    static final double STOP_MIN = 1.5, STOP_MAKS = 2.5, T1_MIN = 0.8, KEJAR = 0.5, ARAH = 0.2, KUAT = 0.5;
    static final double GESER = 6, LIAR = 0.017, LARI = 0.15, ADX_LONG = 30;

    static final class Deret {
        final long[] t;
        final double[] o, h, l, c, v;
        final int n;

        Deret(int n) {
            this.n = n;
            t = new long[n];
            o = new double[n];
            h = new double[n];
            l = new double[n];
            c = new double[n];
            v = new double[n];
        }

        Deret awal(int m) {
            Deret d = new Deret(m);
            System.arraycopy(t, 0, d.t, 0, m);
            System.arraycopy(o, 0, d.o, 0, m);
            System.arraycopy(h, 0, d.h, 0, m);
            System.arraycopy(l, 0, d.l, 0, m);
            System.arraycopy(c, 0, d.c, 0, m);
            System.arraycopy(v, 0, d.v, 0, m);
            return d;
        }

        /** Buang candle terakhir yang belum ditutup. */
        Deret tertutup(int durasi, long kini) {
            int m = n;
            while (m > 0 && t[m - 1] + durasi > kini) m--;
            return m == n ? this : awal(m);
        }
    }

    /* ---------- indikator ---------- */
    private static double[] kosong(int n) {
        double[] a = new double[n];
        for (int i = 0; i < n; i++) a[i] = Double.NaN;
        return a;
    }

    static double[] ema(double[] a, int n, int awal) {
        double[] r = kosong(a.length);
        if (a.length - awal < n) return r;
        double s = 0;
        for (int i = awal; i < awal + n; i++) s += a[i];
        double p = s / n, k = 2.0 / (n + 1);
        r[awal + n - 1] = p;
        for (int i = awal + n; i < a.length; i++) { p = a[i] * k + p * (1 - k); r[i] = p; }
        return r;
    }

    static double[] atr(Deret s, int n) {
        double[] tr = new double[s.n], r = kosong(s.n);
        for (int i = 0; i < s.n; i++) {
            tr[i] = i == 0 ? s.h[0] - s.l[0] : Math.max(s.h[i] - s.l[i], Math.max(Math.abs(s.h[i] - s.c[i - 1]), Math.abs(s.l[i] - s.c[i - 1])));
        }
        if (s.n < n) return r;
        double x = 0;
        for (int i = 0; i < n; i++) x += tr[i];
        double p = x / n;
        r[n - 1] = p;
        for (int i = n; i < s.n; i++) { p = (tr[i] + p * (n - 1)) / n; r[i] = p; }
        return r;
    }

    /** Rata-rata Wilder mulai dari indeks awal, sama dengan rma() di engine.js. */
    private static double[] rma(double[] a, int n, int awal) {
        double[] r = kosong(a.length);
        if (a.length - awal < n) return r;
        double x = 0;
        for (int i = awal; i < awal + n; i++) x += a[i];
        double p = x / n;
        r[awal + n - 1] = p;
        for (int i = awal + n; i < a.length; i++) { p = (a[i] + p * (n - 1)) / n; r[i] = p; }
        return r;
    }

    static double[] adx(Deret s, int n) {
        double[] tr = new double[s.n], pd = new double[s.n], md = new double[s.n];
        for (int i = 1; i < s.n; i++) {
            tr[i] = Math.max(s.h[i] - s.l[i], Math.max(Math.abs(s.h[i] - s.c[i - 1]), Math.abs(s.l[i] - s.c[i - 1])));
            double up = s.h[i] - s.h[i - 1], dn = s.l[i - 1] - s.l[i];
            pd[i] = up > dn && up > 0 ? up : 0;
            md[i] = dn > up && dn > 0 ? dn : 0;
        }
        double[] t = rma(tr, n, 1), p = rma(pd, n, 1), m = rma(md, n, 1), dx = new double[s.n];
        for (int i = 0; i < s.n; i++) {
            if (Double.isNaN(t[i])) continue;
            double a = t[i] != 0 ? 100 * p[i] / t[i] : 0, b = t[i] != 0 ? 100 * m[i] / t[i] : 0;
            dx[i] = a + b != 0 ? 100 * Math.abs(a - b) / (a + b) : 0;
        }
        return rma(dx, n, n);
    }

    static double[] macdHist(double[] c) {
        double[] a = ema(c, 12, 0), b = ema(c, 26, 0), g = kosong(c.length);
        for (int i = 25; i < c.length; i++) g[i] = a[i] - b[i];
        double[] s = ema(g, 9, 25), h = kosong(c.length);
        for (int i = 0; i < c.length; i++) h[i] = g[i] - s[i];
        return h;
    }

    static final class Ind {
        final double[] ema20, ema50, atr, hist, pv, vv;

        Ind(Deret s) {
            ema20 = ema(s.c, 20, 0);
            ema50 = ema(s.c, 50, 0);
            atr = Mesin.atr(s, 14);
            hist = macdHist(s.c);
            pv = new double[s.n];
            vv = new double[s.n];
            double a = 0, b = 0;
            for (int i = 0; i < s.n; i++) {
                a += (s.h[i] + s.l[i] + s.c[i]) / 3 * s.v[i];
                b += s.v[i];
                pv[i] = a;
                vv[i] = b;
            }
        }

        double vwap(int dari, int ke) {
            double a = pv[ke] - (dari > 0 ? pv[dari - 1] : 0), b = vv[ke] - (dari > 0 ? vv[dari - 1] : 0);
            return b > 0 ? a / b : Double.NaN;
        }
    }

    /* ---------- struktur ---------- */
    static final class Titik {
        int i, ok;
        double p;
        boolean hi;
        long t;
    }

    private static Titik titik(int i, double p, boolean hi, int ok, long t) {
        Titik x = new Titik();
        x.i = i;
        x.p = p;
        x.hi = hi;
        x.ok = ok;
        x.t = t;
        return x;
    }

    static List<Titik> pivots(Deret s, int k) {
        List<Titik> r = new ArrayList<Titik>();
        for (int i = k; i < s.n - k; i++) {
            boolean hi = true, lo = true;
            for (int j = 1; j <= k && (hi || lo); j++) {
                if (s.h[i - j] >= s.h[i] || s.h[i + j] > s.h[i]) hi = false;
                if (s.l[i - j] <= s.l[i] || s.l[i + j] < s.l[i]) lo = false;
            }
            if (hi) r.add(titik(i, s.h[i], true, i + k, s.t[i]));
            if (lo) r.add(titik(i, s.l[i], false, i + k, s.t[i]));
        }
        return r;
    }

    /** Untuk tiap candle: {arah, awal, ujung, awal sebelumnya}. */
    static int[][] ayunan(Deret s, double[] A, double m) {
        int[][] r = new int[s.n][];
        int dir = 0, start = 0, ext = 0, prev = 0, hi = 0, lo = 0;
        for (int i = 0; i < s.n; i++) {
            double a = A[i];
            boolean ada = !Double.isNaN(a);
            if (dir == 0) {
                if (s.h[i] > s.h[hi]) hi = i;
                if (s.l[i] < s.l[lo]) lo = i;
                if (ada) {
                    if (s.h[i] - s.l[lo] >= m * a && lo <= i) { dir = 1; start = lo; prev = lo; ext = i; }
                    else if (s.h[hi] - s.l[i] >= m * a) { dir = -1; start = hi; prev = hi; ext = i; }
                }
            } else if (dir == 1) {
                if (s.h[i] >= s.h[ext]) ext = i;
                else if (ada && s.h[ext] - s.l[i] >= m * a) {
                    prev = start; start = ext; dir = -1; ext = i;
                    for (int j = start + 1; j <= i; j++) if (s.l[j] < s.l[ext]) ext = j;
                }
            } else {
                if (s.l[i] <= s.l[ext]) ext = i;
                else if (ada && s.h[i] - s.l[ext] >= m * a) {
                    prev = start; start = ext; dir = 1; ext = i;
                    for (int j = start + 1; j <= i; j++) if (s.h[j] > s.h[ext]) ext = j;
                }
            }
            r[i] = new int[]{dir, start, ext, prev};
        }
        return r;
    }

    static Deret gabung(Deret s, int durasi) {
        int k = 0;
        long akhir = Long.MIN_VALUE;
        for (int i = 0; i < s.n; i++) { long b = s.t[i] / durasi * durasi; if (b != akhir) { k++; akhir = b; } }
        Deret d = new Deret(k);
        k = -1;
        for (int i = 0; i < s.n; i++) {
            long b = s.t[i] / durasi * durasi;
            if (k < 0 || d.t[k] != b) { k++; d.t[k] = b; d.o[k] = s.o[i]; d.h[k] = s.h[i]; d.l[k] = s.l[i]; d.c[k] = s.c[i]; d.v[k] = s.v[i]; }
            else { if (s.h[i] > d.h[k]) d.h[k] = s.h[i]; if (s.l[i] < d.l[k]) d.l[k] = s.l[i]; d.c[k] = s.c[i]; d.v[k] += s.v[i]; }
        }
        return d;
    }

    /* ---------- hasil ---------- */
    static final class Zona { double lo, hi, kuat; }

    static final class Skenario {
        String jenis;        // koreksi atau tembus
        int sisi;            // 1 long, -1 short
        double entry, stop, batas, zonaLo = Double.NaN, zonaHi = Double.NaN;
        double[] target;

        Skenario balik() {
            Skenario s = new Skenario();
            s.jenis = jenis;
            s.sisi = -sisi;
            s.entry = -entry;
            s.stop = -stop;
            s.batas = -batas;
            s.zonaLo = -zonaHi;
            s.zonaHi = -zonaLo;
            s.target = new double[target.length];
            for (int i = 0; i < target.length; i++) s.target[i] = -target[i];
            return s;
        }
    }

    static final class Kaki { double lo, hi, vwap; int a; }

    static final class Konteks {
        double p, A, hh, ll;
        List<Zona> level = new ArrayList<Zona>();
        double[] dasar, puncak;
        List<double[]> ma = new ArrayList<double[]>(); // {harga, bobot}
        Kaki naik, turun, naik2, turun2;
    }

    static final class Rencana {
        int i;
        double skor, h1, h4, d1;
        double atr;
        List<Skenario> skenario = new ArrayList<Skenario>();
        int sisi() { return skor >= ARAH ? 1 : skor <= -ARAH ? -1 : 0; }
    }

    /* ---------- persiapan ---------- */
    final Deret h1, h4, d1;
    final Ind i1, i4, iD;
    final List<Titik> pv1, pv4, pvD;
    final int[][] leg, leg2;
    final int[] j4, jD;

    Mesin(Deret h1, Deret d1) {
        this.h1 = h1;
        this.d1 = d1;
        h4 = gabung(h1, JAM4);
        i1 = new Ind(h1);
        i4 = new Ind(h4);
        iD = new Ind(d1);
        pv1 = pivots(h1, 3);
        pv4 = pivots(h4, 3);
        pvD = pivots(d1, 2);
        leg = ayunan(h1, i1.atr, LEG_M);
        leg2 = ayunan(h1, i1.atr, LEG_K);
        j4 = new int[h1.n];
        jD = new int[h1.n];
        int a = -1, b = -1;
        for (int i = 0; i < h1.n; i++) {
            long T = h1.t[i] + JAM;
            while (a + 1 < h4.n && h4.t[a + 1] + JAM4 <= T) a++;
            while (b + 1 < d1.n && d1.t[b + 1] + HARI <= T) b++;
            j4[i] = a;
            jD[i] = b;
        }
    }

    private static int sah(List<Titik> pv, int i) {
        int lo = 0, hi = pv.size();
        while (lo < hi) { int m = (lo + hi) >> 1; if (pv.get(m).ok <= i) lo = m + 1; else hi = m; }
        return lo;
    }

    private static double skorTF(Deret s, Ind ind, List<Titik> pv, int j) {
        if (j < 0 || Double.isNaN(ind.ema50[j]) || Double.isNaN(ind.atr[j]) || ind.atr[j] == 0) return Double.NaN;
        double c = s.c[j], A = ind.atr[j];
        double a = c > ind.ema50[j] ? 1 : -1, b = ind.ema20[j] > ind.ema50[j] ? 1 : -1;
        double sl = j >= 10 && !Double.isNaN(ind.ema50[j - 10]) ? (ind.ema50[j] - ind.ema50[j - 10]) / A : 0;
        double miring = sl > 0.15 ? 1 : sl < -0.15 ? -1 : 0;
        double[] hs = new double[2], ls = new double[2];
        int nh = 0, nl = 0;
        for (int k = sah(pv, j) - 1; k >= 0 && (nh < 2 || nl < 2); k--) {
            Titik x = pv.get(k);
            if (x.hi) { if (nh < 2) hs[nh++] = x.p; } else if (nl < 2) ls[nl++] = x.p;
        }
        double st = 0;
        if (nh > 0 && c > hs[0]) st = 1;
        else if (nl > 0 && c < ls[0]) st = -1;
        else if (nh > 1 && nl > 1) { if (hs[0] > hs[1] && ls[0] > ls[1]) st = 1; else if (hs[0] < hs[1] && ls[0] < ls[1]) st = -1; }
        double m = Double.isNaN(ind.hist[j]) ? 0 : ind.hist[j] > 0 ? 0.5 : -0.5;
        return (a + b + miring + st + m) / 4.5;
    }

    private List<Zona> level(int i) {
        final double A = i1.atr[i], p = h1.c[i];
        long T = h1.t[i] + JAM;
        List<double[]> raw = new ArrayList<double[]>();
        int n = sah(pvD, jD[i]);
        for (int k = Math.max(0, n - 160); k < n; k++) { Titik x = pvD.get(k); tambah(raw, x.p, 2.6 * (0.5 + 0.5 * Math.exp(-((T - x.t) / (double) HARI) / 120)), p, A); }
        n = sah(pv4, j4[i]);
        for (int k = Math.max(0, n - 60); k < n; k++) { Titik x = pv4.get(k); tambah(raw, x.p, 1.8 * (0.5 + 0.5 * Math.exp(-((T - x.t) / (double) HARI) / 20)), p, A); }
        n = sah(pv1, i);
        for (int k = n - 1; k >= 0 && pv1.get(k).i > i - 240; k--) { Titik x = pv1.get(k); tambah(raw, x.p, 1.1 * (0.4 + 0.6 * Math.exp(-((T - x.t) / (double) HARI) / 4)), p, A); }
        int a = Math.max(0, i - 23), hh = a, ll = a;
        for (int k = a; k <= i; k++) { if (h1.h[k] > h1.h[hh]) hh = k; if (h1.l[k] < h1.l[ll]) ll = k; }
        tambah(raw, h1.h[hh], 1.6, p, A);
        tambah(raw, h1.l[ll], 1.6, p, A);
        Collections.sort(raw, new Comparator<double[]>() {
            @Override
            public int compare(double[] x, double[] y) { return Double.compare(x[0], y[0]); }
        });
        double w = Math.max(CLUSTER * A, p * 0.0012);
        List<Zona> r = new ArrayList<Zona>();
        Zona cur = null;
        for (double[] x : raw) {
            if (cur != null && x[0] - cur.lo <= w) { cur.hi = x[0]; cur.kuat += x[1]; }
            else { cur = new Zona(); cur.lo = cur.hi = x[0]; cur.kuat = x[1]; r.add(cur); }
        }
        return r;
    }

    private static void tambah(List<double[]> raw, double pr, double w, double p, double A) { if (Math.abs(pr - p) < 40 * A) raw.add(new double[]{pr, w}); }

    private Kaki kaki(int a, int b, boolean naik, int i) {
        Kaki k = new Kaki();
        k.a = a;
        k.lo = naik ? h1.l[a] : h1.l[b];
        k.hi = naik ? h1.h[b] : h1.h[a];
        k.vwap = i1.vwap(a, i);
        return k;
    }

    private Kaki[] kaki(int[] g, int i) { // {naik, turun}
        Kaki n = null, t = null;
        if (g[0] == 1) { n = kaki(g[1], g[2], true, i); if (g[3] != g[1]) t = kaki(g[3], g[1], false, i); }
        else if (g[0] == -1) { t = kaki(g[1], g[2], false, i); if (g[3] != g[1]) n = kaki(g[3], g[1], true, i); }
        return new Kaki[]{n, t};
    }

    private Konteks konteks(int i) {
        Konteks q = new Konteks();
        q.A = i1.atr[i];
        q.p = h1.c[i];
        q.level = level(i);
        ma(q, i1.ema20[i], 0.9);
        ma(q, i1.ema50[i], 1.0);
        if (j4[i] >= 0) { ma(q, i4.ema20[j4[i]], 1.1); ma(q, i4.ema50[j4[i]], 1.0); }
        Kaki[] K = kaki(leg[i], i), k2 = kaki(leg2[i], i);
        q.naik = K[0];
        q.turun = K[1];
        q.naik2 = k2[0] != null && (K[0] == null || k2[0].a != K[0].a) ? k2[0] : null;
        q.turun2 = k2[1] != null && (K[1] == null || k2[1].a != K[1].a) ? k2[1] : null;
        List<Double> ds = new ArrayList<Double>(), pc = new ArrayList<Double>();
        for (int k = sah(pv1, i) - 1; k >= 0 && pv1.get(k).i > i - 200; k--) (pv1.get(k).hi ? pc : ds).add(pv1.get(k).p);
        q.dasar = larik(ds);
        q.puncak = larik(pc);
        int a = Math.max(0, i - 11);
        q.hh = h1.h[a];
        q.ll = h1.l[a];
        for (int k = a; k <= i; k++) { if (h1.h[k] > q.hh) q.hh = h1.h[k]; if (h1.l[k] < q.ll) q.ll = h1.l[k]; }
        return q;
    }

    private static void ma(Konteks q, double v, double w) { if (!Double.isNaN(v)) q.ma.add(new double[]{v, w}); }

    private static double[] larik(List<Double> a) { double[] r = new double[a.size()]; for (int i = 0; i < r.length; i++) r[i] = a.get(i); return r; }

    private static double[] negatif(double[] a) { double[] r = new double[a.length]; for (int i = 0; i < r.length; i++) r[i] = -a[i]; return r; }

    private static Kaki negatif(Kaki k) {
        if (k == null) return null;
        Kaki r = new Kaki();
        r.lo = -k.hi;
        r.hi = -k.lo;
        r.a = k.a;
        r.vwap = -k.vwap;
        return r;
    }

    private static Konteks cermin(Konteks q) {
        Konteks r = new Konteks();
        r.p = -q.p;
        r.A = q.A;
        r.hh = -q.ll;
        r.ll = -q.hh;
        for (int k = q.level.size() - 1; k >= 0; k--) { Zona z = q.level.get(k), y = new Zona(); y.lo = -z.hi; y.hi = -z.lo; y.kuat = z.kuat; r.level.add(y); }
        r.dasar = negatif(q.puncak);
        r.puncak = negatif(q.dasar);
        for (double[] m : q.ma) r.ma.add(new double[]{-m[0], m[1]});
        r.naik = negatif(q.turun);
        r.turun = negatif(q.naik);
        r.naik2 = negatif(q.turun2);
        r.turun2 = negatif(q.naik2);
        return r;
    }

    private static double[] target(Konteks q, double entry, double stop) {
        double R = entry - stop, last = entry + T1_MIN * R - 1e-12;
        List<Double> r = new ArrayList<Double>();
        for (int k = 0; k < q.level.size() && r.size() < 3; k++) {
            Zona z = q.level.get(k);
            if (z.kuat < 1.0) continue;
            double px = z.lo - 0.05 * q.A;
            if (px >= last) { r.add(px); last = px + 0.6 * R; }
        }
        if (q.naik != null) for (double f : new double[]{1.272, 1.618, 2.0}) {
            double px = q.naik.lo + (q.naik.hi - q.naik.lo) * f;
            if (r.size() < 3 && px >= last && px > q.naik.hi) { r.add(px); last = px + 0.6 * R; }
        }
        for (double f : new double[]{1.5, 2.5, 3.5}) {
            double px = entry + f * R;
            if (r.size() < 2 && px >= last) { r.add(px); last = px + 0.6 * R; }
        }
        return larik(r);
    }

    private static double jepit(double entry, double stop, double A) {
        double d = (entry - stop) / A;
        return d < STOP_MIN ? entry - STOP_MIN * A : d > STOP_MAKS ? entry - STOP_MAKS * A : stop;
    }

    private static void fib(List<double[]> it, Kaki g, double min, double f, double A) {
        if (g == null || g.hi - g.lo < min * A) return;
        double r = g.hi - g.lo;
        it.add(new double[]{g.hi - 0.382 * r, 1.0 * f});
        it.add(new double[]{g.hi - 0.5 * r, 1.1 * f});
        it.add(new double[]{g.hi - 0.618 * r, 1.2 * f});
        if (!Double.isNaN(g.vwap)) it.add(new double[]{g.vwap, 1.2 * f});
    }

    private static Skenario koreksi(Konteks q) {
        double A = q.A, dasarKaki = q.naik != null ? q.naik.lo : Double.NEGATIVE_INFINITY;
        List<double[]> semua = new ArrayList<double[]>(q.ma), it = new ArrayList<double[]>();
        fib(semua, q.naik, 2.5, 1, A);
        fib(semua, q.naik2, 1.5, 0.85, A);
        for (Zona z : q.level) if (z.kuat >= 0.8) semua.add(new double[]{(z.lo + z.hi) / 2, Math.min(2.2, z.kuat * 0.55)});
        for (double[] v : semua) if (v[0] <= q.p + 0.15 * A && v[0] >= q.p - ZONA_MAKS * A && v[0] > dasarKaki + 0.1 * A) it.add(v);
        double terbaik = 0, lo = 0, hi = 0;
        boolean ada = false;
        for (double[] x : it) {
            double sum = 0, a = Double.POSITIVE_INFINITY, b = Double.NEGATIVE_INFINITY;
            for (double[] y : it) if (Math.abs(y[0] - x[0]) <= SETENGAH * A) { sum += y[1]; a = Math.min(a, y[0]); b = Math.max(b, y[0]); }
            double sc = sum - JAUH * (q.p - x[0]) / A;
            if (!ada || sc > terbaik) { ada = true; terbaik = sc; lo = a; hi = b; }
        }
        if (!ada) return null;
        if (hi - lo < 0.2 * A) { double c = (hi + lo) / 2; lo = c - 0.1 * A; hi = c + 0.1 * A; }
        double stop = lo - 0.7 * A, acu = Double.NaN;
        for (double d : q.dasar) if (d < lo && d > lo - 1.4 * A && (Double.isNaN(acu) || d > acu)) acu = d;
        if (!Double.isNaN(acu)) stop = acu - 0.15 * A;
        Skenario s = new Skenario();
        s.jenis = "koreksi";
        s.sisi = 1;
        s.zonaLo = lo;
        s.zonaHi = hi;
        s.batas = s.entry = hi;
        s.stop = jepit(hi, stop, A);
        s.target = target(q, s.entry, s.stop);
        return s;
    }

    private static Skenario tembus(Konteks q) {
        double A = q.A, lo, hi;
        Zona z = null;
        for (Zona x : q.level) if (x.hi > q.p + 0.05 * A && x.kuat >= 1.5) { z = x; break; }
        if (z != null) { lo = z.lo; hi = z.hi; } else lo = hi = Math.max(q.hh, q.naik != null ? q.naik.hi : q.hh);
        if (hi <= q.p) return null;
        Skenario s = new Skenario();
        s.jenis = "tembus";
        s.sisi = 1;
        s.batas = hi;
        s.entry = hi + 0.12 * A;
        s.stop = jepit(s.entry, lo - 0.8 * A, A);
        s.target = target(q, s.entry, s.stop);
        return s;
    }

    /** Rencana searah tren di candle i. Kosong kalau arah belum jelas. */
    Rencana rencana(int i) {
        if (i < 60 || i >= h1.n || Double.isNaN(i1.atr[i]) || Double.isNaN(i1.ema50[i])) return null;
        Rencana r = new Rencana();
        r.i = i;
        r.atr = i1.atr[i];
        r.h1 = skorTF(h1, i1, pv1, i);
        r.h4 = skorTF(h4, i4, pv4, j4[i]);
        r.d1 = skorTF(d1, iD, pvD, jD[i]);
        double s = 0, w = 0;
        if (!Double.isNaN(r.h1)) { s += 0.35 * r.h1; w += 0.35; }
        if (!Double.isNaN(r.h4)) { s += 0.4 * r.h4; w += 0.4; }
        if (!Double.isNaN(r.d1)) { s += 0.25 * r.d1; w += 0.25; }
        r.skor = w > 0 ? s / w : 0;
        if (r.sisi() == 0) return r;
        Konteks q = konteks(i);
        if (r.sisi() < 0) q = cermin(q);
        for (Skenario k : new Skenario[]{koreksi(q), tembus(q)}) if (k != null) r.skenario.add(r.sisi() < 0 ? k.balik() : k);
        return r;
    }

    /** Harga masuk kalau candle k memicu skenario yang dibuat di candle k-1. NaN kalau tidak, atau kalau harga sudah lari. */
    static double terpicu(Skenario r, Deret s, int k) {
        double c = s.c[k], c0 = s.c[k - 1], R = Math.abs(r.entry - r.stop);
        int d = r.sisi;
        double ekor = d > 0 ? s.l[k] : -s.h[k];
        boolean ok = "koreksi".equals(r.jenis)
                ? Math.min(ekor, d * c0) <= d * r.batas && d * c > d * r.batas && ekor > d * r.stop
                : d * c > d * r.batas && d * c0 <= d * r.batas;
        if (!ok || d * (c - r.entry) > KEJAR * R) return Double.NaN;
        return c;
    }

    /** Saringan mutu, sama dengan saring() di engine.js. */
    static final class Saring {
        double atr, m7, adx;
        boolean baru, liar, lari, searah, lolos;
        String mutu; // kuat, cukup, lemah, jangan
    }

    private double[] adx1;

    Saring saring(int j, int sisi, double skor) {
        if (adx1 == null) adx1 = adx(h1, 14);
        Saring r = new Saring();
        r.atr = i1.atr[j] / h1.c[j];
        r.m7 = j >= 168 ? h1.c[j] / h1.c[j - 168] - 1 : Double.NaN;
        r.adx = adx1[j];
        r.baru = j < 720;
        r.liar = r.atr >= LIAR;
        r.lari = sisi * r.m7 >= LARI;
        r.searah = sisi * skor >= ARAH;
        r.lolos = r.searah && !r.baru && !r.liar && !r.lari;
        r.mutu = !r.lolos ? "jangan" : sisi < 0 ? "kuat" : r.adx >= ADX_LONG ? "cukup" : "lemah";
        return r;
    }

    static int leverageAman(double entry, double stop, double mmr) {
        double d = Math.abs(entry - stop) / entry;
        return Math.max(1, (int) Math.floor(1 / (d * 1.25 + mmr)));
    }
}
