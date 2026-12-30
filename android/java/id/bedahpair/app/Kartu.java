package id.bedahpair.app;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

import static id.bedahpair.app.Bahasa.t;

/** Isi kartu posisi di panel notifikasi. Hanya hitungan dan teks, rumusnya sama dengan layar Posisi. */
final class Kartu {
    static final int MAKS = 5;
    private static final long BASI = 45; // detik tanpa harga baru

    String kunci, judul, ringkas, isi;
    boolean untung;

    private Kartu() { }

    /** Berubah kalau posisinya diubah, jadi kartu yang disembunyikan muncul lagi. */
    static String kunci(String n, JSONObject o) { return n + "/" + o.optInt("sisi", 1) + "/" + o.optDouble("avg") + "/" + o.optDouble("size"); }

    /** Pair yang ada posisinya dan kartunya tidak disembunyikan. */
    static List<String> pair(JSONObject atur, JSONObject sembunyi) {
        List<String> r = new ArrayList<String>();
        JSONObject pos = atur.optJSONObject("pos");
        if (pos == null || !atur.optBoolean("kartu", true)) return r;
        for (Iterator<?> i = pos.keys(); i.hasNext() && r.size() < MAKS; ) {
            String n = String.valueOf(i.next());
            JSONObject o = pos.optJSONObject(n);
            if (o != null && o.optDouble("avg") > 0 && o.optDouble("size") > 0 && !sembunyi.has(kunci(n, o))) r.add(n);
        }
        return r;
    }

    /** t: detik harga p diterima, 0 kalau belum ada harga. */
    static Kartu susun(String n, JSONObject o, double p, long t, long kini) {
        Kartu k = new Kartu();
        k.kunci = kunci(n, o);
        int d = o.optInt("sisi", 1);
        double avg = o.optDouble("avg"), size = o.optDouble("size"), m = o.optDouble("margin"), lq = Pantau.lq(o), sl = o.optDouble("sl"), tp = o.optDouble("tp");
        String nama = n.replaceAll("USD[TC]$", "") + (d > 0 ? " Long" : " Short") + (m > 0 ? " " + Math.round(size * avg / m) + "x" : "");
        if (!(p > 0)) {
            k.judul = nama;
            k.ringkas = k.isi = t("Menunggu harga");
            return k;
        }
        double u = d * (p - avg) * size, dasar = m > 0 ? m : size * avg;
        int dec = Math.max(Pantau.desimal(p), Pantau.desimal(avg));
        k.untung = u >= 0;
        k.judul = nama + "  " + (u < 0 ? "−" : "+") + Pantau.uang(Math.abs(u)) + " USDT (" + Pantau.persen(u / dasar) + ")";
        StringBuilder r = new StringBuilder(Pantau.harga(p, dec)), b = new StringBuilder(t("Harga {a}, entry {b}", "a", Pantau.harga(p, dec), "b", Pantau.harga(avg, dec)));
        baris(r, b, "TP", tp, d * (tp - p) / p, dec, false);
        baris(r, b, "SL", sl, d * (p - sl) / p, dec, false);
        baris(r, b, "LQ", lq, d * (p - lq) / p, dec, !(o.optDouble("lq") > 0));
        if (kini - t > BASI) {
            String s = t("Harga terakhir pukul {j}", "j", Pantau.jam(t));
            r.append(", ").append(Pantau.jam(t));
            b.append('\n').append(s);
        }
        k.ringkas = r.toString();
        k.isi = b.toString();
        return k;
    }

    private static void baris(StringBuilder r, StringBuilder b, String n, double x, double jarak, int dec, boolean kira) {
        if (!(x > 0)) return;
        boolean lewat = jarak <= 0;
        r.append(", ").append(n).append(' ').append(lewat ? t("tersentuh") : Pantau.persenPolos(jarak));
        b.append('\n').append(lewat ? t("{n} {h}, tersentuh", "n", n, "h", Pantau.harga(x, dec)) : t("{n} {h}, {x} lagi", "n", n, "h", Pantau.harga(x, dec), "x", Pantau.persenPolos(jarak)));
        if (kira) b.append(' ').append(t("(perkiraan)"));
    }

    boolean sama(Kartu l) { return l != null && judul.equals(l.judul) && isi.equals(l.isi) && kunci.equals(l.kunci); }
}
