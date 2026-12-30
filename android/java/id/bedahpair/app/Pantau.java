package id.bedahpair.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.math.BigDecimal;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static id.bedahpair.app.Bahasa.t;

/**
 * Otak pemantau: dari data publik bursa menentukan apa yang perlu diberitahukan.
 * Tidak memakai kelas Android supaya bisa diuji di komputer (test/UjiPantau.java).
 */
final class Pantau {
    interface Jaringan { Map<String, String> ambil(List<String> alamat); } // alamat yang gagal tidak ada di hasil

    /** Simpanan candle, supaya tiap jam cukup mengambil candle yang baru saja. */
    interface Gudang {
        Mesin.Deret baca(String kunci);
        void tulis(String kunci, Mesin.Deret d);
    }

    static final String MEXC = "https://api.mexc.com/api/v1/contract/";
    private static final String BINANCE = "https://fapi.binance.com/fapi/v1/klines?interval=1m&limit=90&symbol=";
    private static final String BITGET = "https://api.bitget.com/api/v2/mix/market/candles?productType=USDT-FUTURES&granularity=1m&limit=90&symbol=";
    /** Per jam paling banyak 5 sinyal di luar pair pilihan (97% jam di uji tidak lebih dari itu). MAKS_JALAN dan MAKS_SEARAH tidak menahan kabar,
     *  hanya menandainya: mengikuti semua sinyal tanpa batas membuat penurunan di simulasi 318R, dengan batas ini 62R. */
    static final int MAKS_PANTAU = 20, MAKS_SINYAL = 5, MAKS_JALAN = 4, MAKS_SEARAH = 3, MAKS_ZONA = 3, MAKS_ALARM = 30, MAKS_LANGSUNG = 30, MAKS_KABAR = 120, MAKS_ENTRY = 250;
    private static final int H1_ISI = 2000, D1_ISI = 500; // sama dengan jumlah candle yang dipakai layar analisa
    private static final double KALI_PAUS = 10, OI_LONJAK = 0.15, DEKAT = 1.5, MIN_STOP = 0.006, MAKS_STOP = 0.2;
    /** Bukan kripto: indeks, logam, minyak, mata uang. Saham di MEXC berakhiran STOCK. */
    private static final Set<String> BUKAN_KRIPTO = new HashSet<String>(Arrays.asList("SP500", "NAS100", "US30", "SPX500", "DJ30", "HK50", "JP225", "XAU", "XAG", "GOLD", "SILVER", "XAUT", "PAXG", "USOIL", "UKOIL", "WTI", "BRENT", "NATGAS", "COPPER", "XPT", "XPD", "EUR", "GBP", "JPY", "USDC", "FDUSD", "USD1", "USDE", "TUSD"));

    private final Jaringan net;
    private final Gudang gudang;
    private final JSONObject atur, ingat;
    /** Semua kabar yang pernah dikirim, dari lama ke baru. */
    final List<JSONObject> catatan = new ArrayList<JSONObject>();
    private long kini;
    private final List<JSONObject> baru = new ArrayList<JSONObject>();
    /** Harga terendah dan tertinggi sejak pemeriksaan sebelumnya, supaya sumbu candle yang sempat menyentuh tetap terhitung. */
    private final Map<String, double[]> ujung = new HashMap<String, double[]>();
    private Map<String, Double> akhir = new HashMap<String, Double>();
    int dipindai, gagal;

    Pantau(Jaringan net, Gudang gudang, JSONObject atur, JSONObject ingat, JSONArray catatan) {
        this.net = net;
        this.gudang = gudang;
        this.atur = atur;
        this.ingat = ingat;
        for (int i = 0; catatan != null && i < catatan.length(); i++) if (catatan.optJSONObject(i) != null) this.catatan.add(catatan.optJSONObject(i));
    }

    /* ---------- satu putaran ---------- */
    List<JSONObject> jalankan(long detik) throws JSONException {
        kini = detik;
        baru.clear();
        ujung.clear();
        dipindai = gagal = 0;
        List<String> pantau = dipantau();
        Map<String, Double> harga = new HashMap<String, Double>();

        long perempat = kini / 900;
        List<String> ramai = null;
        boolean jamBaru = kini / 3600 != ingat.optLong("jam") && kini % 3600 >= 8;
        if (perempat != ingat.optLong("perempat") || jamBaru) {
            JSONArray semua = daftarTicker();
            if (semua != null) {
                ramai = olahTicker(semua, harga);
                ingat.put("perempat", perempat);
            }
        }
        cekMenit(gabung(pantau, pairAlarm()), pantau, harga);
        ujungAlarm();
        hargaLain(harga);
        nilai(pantau, harga);
        if (jamBaru && pindai(pantau, ramai)) ingat.put("jam", kini / 3600);
        akhir = harga;
        return tutup();
    }

    /** Dipanggil sambungan langsung begitu harga menyentuh pemicu: hanya menilai, tanpa memindai ulang. paus: pair yang volumenya melonjak. */
    List<JSONObject> cepat(long detik, Map<String, Double> harga, Map<String, double[]> batas, List<String> paus) throws JSONException {
        kini = detik;
        baru.clear();
        ujung.clear();
        ujung.putAll(batas);
        if (!paus.isEmpty()) cekMenit(paus, paus, new HashMap<String, Double>());
        nilai(dipantau(), harga);
        akhir = harga;
        return tutup();
    }

    private void nilai(List<String> pantau, Map<String, Double> harga) throws JSONException {
        cekAlarm(harga);
        kawalHarga(harga);
        cekPosisi(harga);
        if (atur.optBoolean("zona", true)) cekZona(pantau, harga);
    }

    private List<JSONObject> tutup() throws JSONException {
        bersihkan();
        catatan.addAll(baru);
        rapikan();
        ingat.put("cek", kini);
        return new ArrayList<JSONObject>(baru);
    }

    private double rendah(String n, double p) { double[] u = ujung.get(n); return u == null ? p : Math.min(p, u[0]); }

    private double tinggi(String n, double p) { double[] u = ujung.get(n); return u == null ? p : Math.max(p, u[1]); }

    private static List<String> gabung(List<String> a, List<String> b) {
        LinkedHashSet<String> r = new LinkedHashSet<String>(a);
        r.addAll(b);
        return new ArrayList<String>(r);
    }

    /* ---------- alarm harga yang dipasang user ---------- */
    private List<JSONObject> alarm() {
        List<JSONObject> r = new ArrayList<JSONObject>();
        JSONArray a = atur.optJSONArray("harga");
        JSONObject bunyi = ingat.optJSONObject("bunyi");
        for (int i = 0; a != null && i < a.length() && r.size() < MAKS_ALARM; i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && o.optDouble("p") > 0 && (bunyi == null || !bunyi.has(o.optString("id")))) r.add(o);
        }
        return r;
    }

    private List<String> pairAlarm() {
        List<String> r = new ArrayList<String>();
        for (JSONObject o : alarm()) if (!r.contains(o.optString("pair"))) r.add(o.optString("pair"));
        return r;
    }

    private void cekAlarm(Map<String, Double> harga) throws JSONException {
        for (JSONObject o : alarm()) {
            String n = o.optString("pair");
            Double hp = harga.get(n);
            if (hp == null) continue;
            double x = o.optDouble("p"), p = hp;
            int d = o.optInt("s", 1); // 1: naik sampai harga ini, -1: turun sampai harga ini
            if (d > 0 ? tinggi(n, p) < x : rendah(n, p) > x) continue;
            anak(ingat, "bunyi").put(o.optString("id"), kini);
            int dec = Math.max(desimal(p), desimal(x));
            JSONObject s = sinyal("harga", n, d, p, dec);
            s.put("judul", d > 0 ? t("{p} naik sampai {h}", "p", n + ".P", "h", harga(x, dec)) : t("{p} turun sampai {h}", "p", n + ".P", "h", harga(x, dec)));
            s.put("isi", kal(t("Alarm harga yang kamu pasang tersentuh pukul {j}.", "j", jam(kini)), t("Harga {a}.", "a", harga(p, dec)), o.optString("cat")));
            baru.add(s);
        }
    }

    /* ---------- pemicu untuk sambungan langsung ---------- */
    /**
     * Pair yang harganya perlu diikuti detik demi detik: {bawah, atas, atr}. Kabar baru muncul kalau harga turun ke "bawah" atau naik ke "atas".
     * Pair pilihan, posisi, dan alarm selalu ikut. Pair lain hanya kalau harganya tinggal 1.5 ATR dari pemicunya.
     */
    Map<String, double[]> pemicu() throws JSONException {
        Map<String, double[]> r = new HashMap<String, double[]>();
        List<String> tetap = gabung(dipantau(), pairAlarm());
        JSONObject rc = anak(ingat, "rencana"), pos = atur.optJSONObject("pos");
        for (String n : tetap) r.put(n, new double[]{Double.NaN, Double.NaN, atr(rc, n)});
        for (JSONObject o : alarm()) pasang(r, rc, o.optString("pair"), o.optInt("s", 1), o.optDouble("p"));
        for (JSONObject o : berjalan()) pasang(r, rc, o.optString("pair"), -o.optInt("s"), o.optDouble("st"));
        if (pos != null && atur.optBoolean("posisi", true)) for (Iterator<?> i = pos.keys(); i.hasNext(); ) {
            String n = String.valueOf(i.next());
            JSONObject o = pos.optJSONObject(n);
            Double hp = akhir.get(n);
            if (o == null || hp == null) continue;
            int d = o.optInt("sisi", 1);
            double lq = lq(o), sl = o.optDouble("sl"), tp = o.optDouble("tp"), avg = o.optDouble("avg");
            String k = n + avg;
            if (lq > 0 && !dipakai("lqx" + k)) { double dekat = lq + d * Math.max(atr(rc, n), hp * 0.02); pasang(r, rc, n, -d, dipakai("lq" + k) || d * (hp - dekat) <= 0 ? lq : dekat); }
            if (sl > 0 && !dipakai("sl" + k + sl)) pasang(r, rc, n, -d, sl);
            if (tp > 0 && !dipakai("tp" + k + tp)) pasang(r, rc, n, d, tp);
        }
        if (atur.optBoolean("zona", true)) for (Iterator<?> i = rc.keys(); i.hasNext(); ) {
            String n = String.valueOf(i.next());
            JSONObject o = rc.optJSONObject(n);
            if (o == null || !berlaku(o) || masihJalan(n, o.optInt("sisi"))) continue;
            int d = o.optInt("sisi");
            if (diLuarZona(o) && !dipakai("zona" + n + d)) pasang(r, rc, n, -d, d > 0 ? o.optDouble("hi") : o.optDouble("lo"));
            double b = o.optDouble("batas");
            if (tetap.contains(n) && b > 0 && d * (o.optDouble("harga") - b) <= 0 && !dipakai("batas" + n + d)) pasang(r, rc, n, d, b);
        }
        final Map<String, Double> jarak = new HashMap<String, Double>();
        for (Iterator<Map.Entry<String, double[]>> i = r.entrySet().iterator(); i.hasNext(); ) {
            Map.Entry<String, double[]> e = i.next();
            double[] x = e.getValue();
            Double p = hargaAkhir(rc, e.getKey());
            double j = p == null || !(x[2] > 0) ? 9 : Math.min(Double.isNaN(x[0]) ? 9 : (p - x[0]) / x[2], Double.isNaN(x[1]) ? 9 : (x[1] - p) / x[2]);
            if (tetap.contains(e.getKey())) j = -9;
            if (j > DEKAT) i.remove(); else jarak.put(e.getKey(), j);
        }
        if (r.size() > MAKS_LANGSUNG) {
            List<String> u = new ArrayList<String>(r.keySet());
            Collections.sort(u, new Comparator<String>() {
                @Override
                public int compare(String a, String b) { return Double.compare(jarak.get(a), jarak.get(b)); }
            });
            for (String n : u.subList(MAKS_LANGSUNG, u.size())) r.remove(n);
        }
        return r;
    }

    /** Menyimpan pemicu yang paling dekat dari tiap sisi. d: arah gerak harga yang menyentuhnya. */
    private void pasang(Map<String, double[]> r, JSONObject rc, String n, int d, double x) {
        if (!(x > 0)) return;
        double[] a = r.get(n);
        if (a == null) r.put(n, a = new double[]{Double.NaN, Double.NaN, atr(rc, n)});
        if (d < 0) a[0] = Double.isNaN(a[0]) ? x : Math.max(a[0], x); else a[1] = Double.isNaN(a[1]) ? x : Math.min(a[1], x);
    }

    private double atr(JSONObject rc, String n) {
        JSONObject o = rc.optJSONObject(n);
        Double p = hargaAkhir(rc, n);
        double a = o == null ? Double.NaN : o.optDouble("atr");
        return a > 0 ? a : p == null ? Double.NaN : p * 0.015;
    }

    private Double hargaAkhir(JSONObject rc, String n) {
        Double p = akhir.get(n);
        JSONObject o = rc.optJSONObject(n);
        return p != null ? p : o == null ? null : Double.valueOf(o.optDouble("kini", o.optDouble("harga")));
    }

    private boolean dipakai(String kunci) { JSONObject d = ingat.optJSONObject("dingin"); return d != null && d.optLong(kunci) > kini; }

    /** Rencana masih segar, punya arah, dan lolos saringan. */
    private boolean berlaku(JSONObject r) {
        return kini - r.optLong("t") <= 7200 && r.optInt("sisi") != 0 && kini >= atur.optLong("rem") && (!"jangan".equals(r.optString("mutu")) || atur.optBoolean("semua"));
    }

    /** Candle terakhir tutup di luar zona, di sisi yang searah tren. Hanya dari situ sentuhan ke zona berarti koreksi. */
    private static boolean diLuarZona(JSONObject r) {
        int d = r.optInt("sisi");
        return r.optDouble("hi") > 0 && r.optDouble("harga") * d > (d > 0 ? r.optDouble("hi") : -r.optDouble("lo"));
    }

    /** Pair favorit ditambah pair yang ada posisinya. Posisi didahulukan. */
    List<String> dipantau() {
        LinkedHashSet<String> r = new LinkedHashSet<String>();
        JSONObject pos = atur.optJSONObject("pos");
        if (pos != null) for (Iterator<?> i = pos.keys(); i.hasNext(); ) r.add(String.valueOf(i.next()));
        JSONArray d = atur.optJSONArray("daftar");
        if (d != null) for (int i = 0; i < d.length(); i++) r.add(d.optString(i));
        r.remove("");
        List<String> l = new ArrayList<String>(r);
        return l.size() > MAKS_PANTAU ? l.subList(0, MAKS_PANTAU) : l;
    }

    static String mexc(String pair) {
        for (String q : new String[]{"USDT", "USDC"}) if (pair.endsWith(q)) return pair.substring(0, pair.length() - q.length()) + "_" + q;
        return pair;
    }

    /* ---------- semua pair sekaligus: daftar teramai, lonjakan open interest, status sinyal ---------- */
    private JSONArray daftarTicker() {
        String s = satu(MEXC + "ticker");
        try {
            JSONObject o = s == null ? null : new JSONObject(s);
            return o == null ? null : o.optJSONArray("data");
        } catch (JSONException e) {
            return null;
        }
    }

    private List<String> olahTicker(JSONArray a, Map<String, Double> harga) throws JSONException {
        final Map<String, Double> nilai = new HashMap<String, Double>();
        JSONObject oiBaru = new JSONObject(), lama = ingat.optJSONObject("oi");
        long umur = lama == null ? 0 : kini - lama.optLong("t");
        List<Object[]> lonjak = new ArrayList<Object[]>();
        double min = Math.max(300000, 3 * atur.optDouble("minPaus", 100000));
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t == null) continue;
            String y = t.optString("symbol");
            double p = t.optDouble("lastPrice"), am = t.optDouble("amount24"), vol = t.optDouble("volume24"), oi = t.optDouble("holdVol");
            if (!y.endsWith("_USDT") || !(p > 0)) continue;
            String nama = y.replace("_", "");
            harga.put(nama, p);
            if (!kripto(y)) continue;
            if (am > 0) nilai.put(nama, am);
            if (!(oi > 0) || !(vol > 0) || !(am > 0)) continue;
            double oiUsd = oi * am / vol; // nilai rata-rata satu kontrak = transaksi USDT dibagi jumlah kontrak
            if (oiUsd < 1000000) continue;
            oiBaru.put(nama, new JSONArray(Arrays.asList((Object) oi, p)));
            JSONArray l = lama == null ? null : lama.optJSONArray(nama);
            if (l == null || umur < 600 || umur > 2700) continue;
            double r = oi / l.optDouble(0) - 1, d = Math.abs(r) * oiUsd / (1 + r);
            if (Math.abs(r) >= OI_LONJAK && d >= min) lonjak.add(new Object[]{d, nama, r, p / l.optDouble(1) - 1, p, umur});
        }
        if (umur == 0 || umur >= 600) { oiBaru.put("t", kini); ingat.put("oi", oiBaru); }
        if (atur.optBoolean("paus", true)) {
            Collections.sort(lonjak, new Comparator<Object[]>() {
                @Override
                public int compare(Object[] x, Object[] y) { return Double.compare((Double) y[0], (Double) x[0]); }
            });
            int n = 0;
            for (Object[] x : lonjak) if (n < 2 && dingin("oi" + x[1], 3 * 3600)) { n++; kabarOi(x); }
        }
        List<String> urut = new ArrayList<String>(nilai.keySet());
        Collections.sort(urut, new Comparator<String>() {
            @Override
            public int compare(String x, String y) { return Double.compare(nilai.get(y), nilai.get(x)); }
        });
        JSONObject v = new JSONObject();
        for (int i = 0; i < Math.min(80, urut.size()); i++) v.put(urut.get(i), nilai.get(urut.get(i)));
        ingat.put("nilai", v);
        return urut;
    }

    static boolean kripto(String simbol) {
        String b = simbol.replace("_USDT", "");
        return !b.endsWith("STOCK") && !BUKAN_KRIPTO.contains(b);
    }

    private void kabarOi(Object[] x) throws JSONException {
        double r = (Double) x[2], dp = (Double) x[3], p = (Double) x[4];
        String nama = (String) x[1], arti;
        if (Math.abs(dp) < 0.003) arti = r > 0 ? t("Harga belum banyak bergerak, arahnya belum terlihat.") : t("Harga belum banyak bergerak.");
        else if (r > 0) arti = dp >= 0 ? t("Harga ikut naik: posisi baru masuk dari sisi pembeli.") : t("Harga turun: posisi baru masuk dari sisi penjual.");
        else arti = dp >= 0 ? t("Harga naik: banyak short yang menutup posisi.") : t("Harga turun: banyak long yang keluar.");
        JSONObject s = sinyal("paus", nama, r > 0 == dp >= 0 ? 1 : -1, p, desimal(p));
        String u = uang((Double) x[0]);
        s.put("judul", r > 0 ? t("Posisi besar masuk di {p}, {u} USDT", "p", nama + ".P", "u", u) : t("Posisi besar keluar dari {p}, {u} USDT", "p", nama + ".P", "u", u));
        s.put("isi", kal(t("Open interest {o} dalam {n} menit, harga {d} ke {h}.", "o", persen(r), "n", Math.round((Long) x[5] / 60.0), "d", persen(dp), "h", harga(p, desimal(p))), arti, t("Sumber: {b}.", "b", "MEXC")));
        baru.add(s);
    }

    /* ---------- candle 1 menit pair pantauan: harga terakhir dan transaksi besar ---------- */
    private void cekMenit(List<String> pantau, List<String> paus, Map<String, Double> harga) throws JSONException {
        if (pantau.isEmpty()) return;
        JSONObject sumber = anak(ingat, "sumber"), sampai = anak(ingat, "sampai");
        List<String> sisa = new ArrayList<String>(pantau);
        // coba sumber yang terakhir berhasil, lalu Binance (ada data beli/jual), Bitget, MEXC
        for (int putar = 0; putar < 4 && !sisa.isEmpty(); putar++) {
            Map<String, String> url = new HashMap<String, String>(), kode = new HashMap<String, String>();
            for (String p : sisa) {
                String k = putar == 0 ? sumber.optString(p, "") : "BGM".substring(putar - 1, putar);
                if (k.length() == 0 || (putar > 0 && k.equals(sumber.optString(p)))) continue;
                kode.put(p, k);
                url.put(p, k.equals("B") ? BINANCE + p : k.equals("G") ? BITGET + p : MEXC + "kline/" + mexc(p) + "?interval=Min1&start=" + (kini - 5400) + "&end=" + (kini + 60));
            }
            if (url.isEmpty()) continue;
            Map<String, String> h = net.ambil(new ArrayList<String>(url.values()));
            List<String> lagi = new ArrayList<String>();
            for (String p : sisa) {
                double[][] m = url.containsKey(p) ? menit(kode.get(p), h.get(url.get(p))) : null;
                if (m == null || m.length < 20) { lagi.add(p); continue; }
                sumber.put(p, kode.get(p));
                harga.put(p, m[m.length - 1][4]);
                if (kode.get(p).equals(Sumber.binance(p) ? "B" : "M")) catatUjung(p, m); // sumbu candle bursa lain bisa berbeda, jadi hanya bursa utama pair ini yang dipakai menilai stop
                if (atur.optBoolean("paus", true) && paus.contains(p)) cekPaus(p, kode.get(p), m, sampai.optLong(p));
                sampai.put(p, (long) m[m.length - 1][0]);
            }
            sisa = lagi;
        }
        gagal += sisa.size();
    }

    private void catatUjung(String p, double[][] m) {
        double lo = m[m.length - 1][4], hi = lo;
        long cek = Math.max(ingat.optLong("cek"), kini - 900);
        for (double[] x : m) if (x[0] >= cek) { lo = Math.min(lo, x[5]); hi = Math.max(hi, x[6]); }
        ujung.put(p, new double[]{lo, hi});
    }

    /** Pair yang ada alarmnya dan sumbunya belum tercatat: candle 1 menit diambil supaya sentuhan singkat tidak lolos. */
    private void ujungAlarm() {
        Map<String, String> url = new HashMap<String, String>();
        for (String p : pairAlarm()) if (!ujung.containsKey(p)) url.put(p, MEXC + "kline/" + mexc(p) + "?interval=Min1&start=" + (kini - 900) + "&end=" + (kini + 60));
        if (url.isEmpty()) return;
        Map<String, String> h = net.ambil(new ArrayList<String>(url.values()));
        for (String p : url.keySet()) {
            double[][] m = menit("M", h.get(url.get(p)));
            if (m != null && m.length > 0) catatUjung(p, m);
        }
    }

    /** Baris: {detik, nilai USDT, porsi beli atau NaN, buka, tutup, rendah, tinggi}, urut waktu. */
    static double[][] menit(String kode, String isi) {
        if (isi == null) return null;
        try {
            double[][] r;
            if (kode.equals("M")) {
                JSONObject d = new JSONObject(isi).optJSONObject("data");
                if (d == null) return null;
                JSONArray t = d.getJSONArray("time"), a = d.getJSONArray("amount"), o = d.getJSONArray("open"), c = d.getJSONArray("close"), l = d.getJSONArray("low"), h = d.getJSONArray("high");
                r = new double[t.length()][];
                for (int i = 0; i < r.length; i++) r[i] = new double[]{t.getDouble(i), a.getDouble(i), Double.NaN, o.getDouble(i), c.getDouble(i), l.getDouble(i), h.getDouble(i)};
            } else {
                JSONArray a = kode.equals("B") ? new JSONArray(isi) : new JSONObject(isi).optJSONArray("data");
                if (a == null) return null;
                r = new double[a.length()][];
                for (int i = 0; i < r.length; i++) {
                    JSONArray k = a.getJSONArray(i);
                    boolean b = kode.equals("B");
                    double q = k.getDouble(b ? 7 : 6);
                    r[i] = new double[]{Math.floor(k.getDouble(0) / 1000), q, b && q > 0 ? k.getDouble(10) / q : Double.NaN, k.getDouble(1), k.getDouble(4), k.getDouble(3), k.getDouble(2)};
                }
            }
            return r;
        } catch (JSONException e) {
            return null;
        }
    }

    private void cekPaus(String pair, String kode, double[][] m, long sampai) throws JSONException {
        double min = atur.optDouble("minPaus", 100000), terbaik = 0;
        int x = -1;
        double kali = 0;
        for (int i = Math.max(20, m.length - 8); i < m.length; i++) {
            if (m[i][0] <= sampai - 60 || kini - m[i][0] > 900) continue; // menit yang belum selesai ikut dinilai: volumenya hanya bisa bertambah
            double b = median(m, Math.max(0, i - 60), i), k = m[i][1] / Math.max(b, 1);
            if (m[i][1] >= min && k >= KALI_PAUS && m[i][1] > terbaik) { terbaik = m[i][1]; x = i; kali = k; }
        }
        if (x < 0 || !dingin("paus" + pair, 1800)) return;
        double dp = m[x][4] / m[x][3] - 1, beli = m[x][2], p = m[m.length - 1][4];
        int sisi = !Double.isNaN(beli) ? (beli >= 0.58 ? 1 : beli <= 0.42 ? -1 : 0) : dp >= 0.002 ? 1 : dp <= -0.002 ? -1 : 0;
        int dec = desimal(p);
        JSONObject s = sinyal("paus", pair, sisi, p, dec);
        String nm = pair + ".P", us = uang(m[x][1]);
        s.put("judul", sisi > 0 ? t("Whale beli {p}, {u} USDT dalam 1 menit", "p", nm, "u", us) : sisi < 0 ? t("Whale jual {p}, {u} USDT dalam 1 menit", "p", nm, "u", us) : t("Transaksi besar di {p}, {u} USDT dalam 1 menit", "p", nm, "u", us));
        s.put("isi", kal(t("{n}x volume normal.", "n", kali >= 200 ? "200+" : String.valueOf(Math.round(kali))), Double.isNaN(beli) ? "" : t("{b}% transaksinya dari sisi beli.", "b", Math.round(beli * 100)), t("Pukul {j} harga {d} ke {h}.", "j", jam((long) m[x][0]), "d", persen(dp), "h", harga(m[x][4], dec)),
                Math.abs(p / m[x][4] - 1) >= 0.003 ? t("Sekarang {h}.", "h", harga(p, dec)) : "", t("Sumber: {b}.", "b", kode.equals("B") ? "Binance" : kode.equals("G") ? "Bitget" : "MEXC"), t("Ini info, bukan sinyal entry.")));
        baru.add(s);
    }

    private static double median(double[][] m, int a, int b) {
        double[] v = new double[b - a];
        for (int i = a; i < b; i++) v[i - a] = m[i][1];
        Arrays.sort(v);
        return v.length == 0 ? 0 : v[v.length / 2];
    }

    /* ---------- posisi user ---------- */
    private void cekPosisi(Map<String, Double> harga) throws JSONException {
        JSONObject pos = atur.optJSONObject("pos");
        if (pos == null || !atur.optBoolean("posisi", true)) return;
        for (Iterator<?> it = pos.keys(); it.hasNext(); ) {
            String n = String.valueOf(it.next());
            JSONObject o = pos.optJSONObject(n);
            Double hp = harga.get(n);
            if (o == null || hp == null) continue;
            double p = hp, avg = o.optDouble("avg"), size = o.optDouble("size"), lq = o.optDouble("lq"), sl = o.optDouble("sl"), tp = o.optDouble("tp");
            int d = o.optInt("sisi", 1);
            boolean kira = !(lq > 0);
            lq = lq(o);
            JSONObject rc = anak(ingat, "rencana").optJSONObject(n);
            double atr = rc == null ? p * 0.015 : rc.optDouble("atr");
            int dec = Math.max(desimal(p), desimal(avg));
            String kunci = n + avg, nm = n + ".P";
            boolean L = d > 0;
            double buruk = L ? rendah(n, p) : tinggi(n, p), baik = L ? tinggi(n, p) : rendah(n, p);
            double pnl = d * (p - avg) * size;
            String pn = t("PnL sekitar {u} USDT.", "u", (pnl < 0 ? "−" : "+") + uang(Math.abs(pnl))), hl = kira ? t("Harga {a}, LQ {b} (perkiraan).", "a", harga(p, dec), "b", harga(lq, dec)) : t("Harga {a}, LQ {b}.", "a", harga(p, dec), "b", harga(lq, dec)), hs = t("Harga {a}.", "a", harga(p, dec));
            if (lq > 0 && d * (buruk - lq) <= 0) {
                if (dingin("lqx" + kunci, 12 * 3600)) kabarPosisi(n, d, p, dec, "bahaya", t("Harga {p} melewati likuidasi", "p", nm), kal(hl, L ? t("Posisi long kemungkinan sudah ditutup bursa. Cek sekarang.") : t("Posisi short kemungkinan sudah ditutup bursa. Cek sekarang.")));
                continue;
            }
            if (lq > 0 && d * (p - lq) <= Math.max(atr, p * 0.02) && dingin("lq" + kunci, 1800))
                kabarPosisi(n, d, p, dec, "bahaya", t("{p} tinggal {x} dari likuidasi", "p", nm, "x", persenPolos(d * (p - lq) / p)), kal(hl, t("Satu candle 1 jam biasa bergerak {x}.", "x", persenPolos(atr / p)), pn));
            if (sl > 0 && d * (buruk - sl) <= 0 && dingin("sl" + kunci + sl, 12 * 3600))
                kabarPosisi(n, d, p, dec, "awas", t("{p} menyentuh SL {h}", "p", nm, "h", harga(sl, dec)), kal(hs, L ? t("Pastikan order SL posisi long-mu sudah jalan.") : t("Pastikan order SL posisi short-mu sudah jalan."), pn));
            if (tp > 0 && d * (baik - tp) >= 0 && dingin("tp" + kunci + tp, 12 * 3600))
                kabarPosisi(n, d, p, dec, "baik", t("{p} menyentuh TP {h}", "p", nm, "h", harga(tp, dec)), kal(hs, L ? t("Pastikan order TP posisi long-mu sudah terisi.") : t("Pastikan order TP posisi short-mu sudah terisi."), pn));
        }
    }

    /** Harga likuidasi yang diisi user, atau perkiraan dari margin. */
    static double lq(JSONObject o) {
        double lq = o.optDouble("lq"), m = o.optDouble("margin"), size = o.optDouble("size"), avg = o.optDouble("avg");
        return lq > 0 || !(m > 0) ? lq : o.optInt("sisi", 1) > 0 ? (size * avg - m) / (size * 0.99) : (size * avg + m) / (size * 1.01);
    }

    private void kabarPosisi(String n, int d, double p, int dec, String nada, String judul, String isi) throws JSONException {
        JSONObject s = sinyal("posisi", n, d, p, dec);
        s.put("nada", nada);
        s.put("judul", judul);
        s.put("isi", isi);
        baru.add(s);
    }

    /* ---------- harga masuk zona entry sebelum candle ditutup ---------- */
    /** Pair dengan rencana yang layak dan pair yang sinyalnya masih jalan diambil harganya tiap putaran, supaya kabarnya tidak menunggu daftar 15 menitan. */
    private void hargaLain(Map<String, Double> harga) throws JSONException {
        LinkedHashSet<String> perlu = new LinkedHashSet<String>();
        for (JSONObject o : berjalan()) perlu.add(o.optString("pair"));
        JSONObject semua = anak(ingat, "rencana");
        if (atur.optBoolean("zona", true)) for (Iterator<?> i = semua.keys(); i.hasNext(); ) { String n = String.valueOf(i.next()); JSONObject r = semua.optJSONObject(n); if (r != null && berlaku(r)) perlu.add(n); }
        perlu.removeAll(harga.keySet());
        List<String> url = new ArrayList<String>(), nama = new ArrayList<String>();
        for (String n : perlu) if (url.size() < 40) { url.add(MEXC + "ticker?symbol=" + mexc(n)); nama.add(n); }
        if (url.isEmpty()) return;
        Map<String, String> h = net.ambil(url);
        for (int i = 0; i < url.size(); i++) {
            String isi = h.get(url.get(i));
            JSONObject d;
            try { d = isi == null ? null : new JSONObject(isi).optJSONObject("data"); } catch (JSONException e) { continue; }
            double p = d == null ? 0 : d.optDouble("lastPrice");
            if (p > 0) harga.put(nama.get(i), p);
        }
    }

    /** Zona entry yang lolos saringan dan belum disentuh, untuk ditampilkan di layar Sinyal. */
    static JSONArray layak(JSONObject ingat, long kini) throws JSONException {
        JSONArray r = new JSONArray();
        JSONObject semua = anak(ingat, "rencana");
        for (Iterator<?> i = semua.keys(); i.hasNext(); ) {
            String n = String.valueOf(i.next()), m;
            JSONObject o = semua.optJSONObject(n);
            if (o == null || o.optInt("sisi") == 0 || kini - o.optLong("t") > 7200 || !(o.optDouble("hi") > 0)) continue;
            m = o.optString("mutu");
            if (m.equals("kuat") || m.equals("cukup")) r.put(new JSONObject(o.toString()).put("pair", n));
        }
        return r;
    }

    private void cekZona(List<String> pantau, Map<String, Double> harga) throws JSONException {
        JSONObject semua = anak(ingat, "rencana");
        List<Object[]> masuk = new ArrayList<Object[]>();
        for (Iterator<?> i = semua.keys(); i.hasNext(); ) {
            String n = String.valueOf(i.next());
            JSONObject r = semua.optJSONObject(n);
            Double hp = harga.get(n);
            if (r == null || hp == null) continue;
            r.put("kini", hp);
            // empat menit sebelum candle tutup tidak perlu lagi: sinyal yang sebenarnya sebentar lagi
            if (kini % 3600 > 3360 || !berlaku(r)) continue;
            double p = hp, lo = r.optDouble("lo"), hi = r.optDouble("hi"), b = r.optDouble("batas");
            int d = r.optInt("sisi"), dec = r.optInt("dec");
            boolean favorit = pantau.contains(n);
            if (masihJalan(n, d)) continue;
            String nm = n + ".P", tutup = jam((kini / 3600 + 1) * 3600), mutu = mutu(r.optString("mutu"));
            if (diLuarZona(r) && (d > 0 ? rendah(n, p) <= hi && p >= lo : tinggi(n, p) >= lo && p <= hi) && !dipakai("zona" + n + d)) {
                JSONObject s = sinyal("zona", n, d, p, dec);
                double st = r.optDouble("stK");
                s.put("judul", d > 0 ? t("{p} masuk zona long {z}", "p", nm, "z", zona(lo, hi, dec)) : t("{p} masuk zona short {z}", "p", nm, "z", zona(lo, hi, dec)));
                s.put("isi", kal(d > 0 ? t("Harga {a}. Belum entry: tunggu candle 1 jam tutup pukul {j} di atas {b}.", "a", harga(p, dec), "j", tutup, "b", harga(hi, dec)) : t("Harga {a}. Belum entry: tunggu candle 1 jam tutup pukul {j} di bawah {b}.", "a", harga(p, dec), "j", tutup, "b", harga(lo, dec)),
                        st > 0 ? t("Stop {a} ({p}).", "a", harga(st, dec), "p", persen(st / (d > 0 ? hi : lo) - 1)) : "", mutu));
                s.put("st", st);
                masuk.add(new Object[]{(favorit ? 10 : 0) + r.optDouble("nilai"), s, favorit, "zona" + n + d});
            } else if (favorit && b > 0 && d * (p - b) > 0 && d * (r.optDouble("harga") - b) <= 0 && dingin("batas" + n + d, 8 * 3600)) {
                JSONObject s = sinyal("zona", n, d, p, dec);
                s.put("judul", t("{p} menembus {h}", "p", nm, "h", harga(b, dec)));
                s.put("isi", d > 0 ? t("Harga {a}. Baru sah kalau candle 1 jam tutup pukul {j} di atas {b}. Kalau sah, notifikasi entry menyusul.", "a", harga(p, dec), "j", tutup, "b", harga(b, dec)) : t("Harga {a}. Baru sah kalau candle 1 jam tutup pukul {j} di bawah {b}. Kalau sah, notifikasi entry menyusul.", "a", harga(p, dec), "j", tutup, "b", harga(b, dec)));
                baru.add(s);
            }
        }
        Collections.sort(masuk, new Comparator<Object[]>() {
            @Override
            public int compare(Object[] x, Object[] y) { return Double.compare((Double) y[0], (Double) x[0]); }
        });
        int lain = 0;
        for (Object[] m : masuk) { // yang mutunya paling baik didahulukan; sisanya tetap bisa keluar di putaran berikutnya
            if (!(Boolean) m[2] && ++lain > MAKS_ZONA) continue;
            if (dingin((String) m[3], 8 * 3600)) baru.add((JSONObject) m[1]);
        }
    }

    private static String mutu(String m) { return m.equals("kuat") ? t("Mutu kuat.") : m.equals("cukup") ? t("Mutu cukup.") : m.equals("lemah") ? t("Mutu lemah: long tanpa tren jelas belum terbukti untung di uji.") : ""; }

    /* ---------- pindai sinyal entry setiap candle 1 jam tutup ---------- */
    private boolean pindai(List<String> pantau, List<String> ramai) throws JSONException {
        LinkedHashSet<String> d = new LinkedHashSet<String>(pantau);
        int n = atur.optInt("ramai", 60), ada = 0;
        if (ramai == null && n > 0) return false; // daftar pair gagal diambil: coba lagi di putaran berikutnya
        if (ramai != null) for (String r : ramai) { if (ada >= n) break; if (d.add(r)) ada++; }
        List<JSONObject> berjalan = berjalan();
        for (JSONObject o : berjalan) d.add(o.optString("pair"));
        long jamTutup = kini / 3600 * 3600;
        Map<String, Mesin.Deret> jam1 = candle(d, "Min60", Mesin.JAM, H1_ISI), hari = candle(d, "Day1", Mesin.HARI, D1_ISI);
        List<Object[]> calon = new ArrayList<Object[]>();
        JSONObject rencana = anak(ingat, "rencana"), nilai = anak(ingat, "nilai");
        for (String p : d) {
            Mesin.Deret h1 = jam1.get(p), d1 = hari.get(p);
            if (h1 == null) { gagal++; continue; }
            h1 = h1.tertutup(Mesin.JAM, kini);
            d1 = d1 == null ? new Mesin.Deret(0) : d1.tertutup(Mesin.HARI, kini);
            dipindai++;
            int k = h1.n - 1;
            if (h1.n < 150 || h1.t[k] + 3600 != jamTutup) continue; // pair baru, atau candle terakhir belum tersedia
            for (JSONObject o : berjalan) if (p.equals(o.optString("pair"))) kawalCandle(o, h1);
            Mesin e = new Mesin(h1, d1);
            boolean favorit = pantau.contains(p), semua = atur.optBoolean("semua");
            Mesin.Rencana lalu = e.rencana(k - 1), sekarang = e.rencana(k);
            int dec = desimal(h1);
            // rencana disimpan untuk pair pilihan, dan untuk pair lain yang layak dikabari saat harganya masuk zona
            Mesin.Saring kini1 = sekarang == null || sekarang.sisi() == 0 ? null : e.saring(k, sekarang.sisi(), sekarang.skor);
            boolean layak = kini1 != null && (kini1.mutu.equals("kuat") || kini1.mutu.equals("cukup")) && Math.abs(sekarang.skor) >= Mesin.KUAT && nilai.optDouble(p, 0) >= 2000000 && ramai != null && ramai.contains(p);
            if (favorit || layak) simpanRencana(rencana, p, e, sekarang, h1.c[k], dec); else rencana.remove(p);
            if (favorit && sekarang != null) cekBalik(p, sekarang, h1.c[k], dec);
            if (lalu == null || !atur.optBoolean("entry", true) || kini - jamTutup > 1500) continue;
            if (lalu.sisi() == 0 || kini < atur.optLong("rem") || (!favorit && (nilai.optDouble(p, 0) < 2000000 || !ramai.contains(p))) || masihJalan(p, lalu.sisi())) continue;
            // saringan mutu: di uji 151 koin, yang tidak lolos rata-rata rugi. Long tanpa tren jelas hanya untuk pair pantauan.
            Mesin.Saring w = e.saring(k, lalu.sisi(), lalu.skor);
            int nilaiMutu = w.mutu.equals("kuat") ? 3 : w.mutu.equals("cukup") ? 2 : w.mutu.equals("lemah") ? 1 : 0;
            if (nilaiMutu == 0 ? !(favorit && semua) : !favorit && (nilaiMutu == 1 || Math.abs(lalu.skor) < Mesin.KUAT)) continue;
            for (Mesin.Skenario s : lalu.skenario) {
                double m = Mesin.terpicu(s, h1, k);
                if (Double.isNaN(m) || s.target.length == 0) continue;
                double R = Math.abs(m - s.stop), jarak = R / m, t1 = Math.abs(s.target[0] - m) / R;
                if (jarak < MIN_STOP || jarak > MAKS_STOP || t1 < 0.7) continue; // stop terlalu mepet kalah oleh fee, terlalu lebar tidak praktis
                calon.add(new Object[]{nilaiMutu + Math.abs(lalu.skor) + (favorit ? 4 : 0), p, s, m, lalu, dec, favorit, w});
            }
        }
        Collections.sort(calon, new Comparator<Object[]>() {
            @Override
            public int compare(Object[] x, Object[] y) { return Double.compare((Double) y[0], (Double) x[0]); }
        });
        int kirim = 0, hariIni = 0, jalan = 0, searah[] = new int[2];
        for (JSONObject o : berjalan()) if (!o.optBoolean("favorit") && !o.optBoolean("lebih")) { jalan++; searah[o.optInt("s") > 0 ? 0 : 1]++; }
        for (JSONObject o : catatan) if ("entry".equals(o.optString("j")) && !o.optBoolean("favorit") && kini - o.optLong("t") < 86400) hariIni++;
        int batasHari = atur.optInt("maksHari", 0); // 0: semua yang lolos saringan
        Set<String> sudah = new HashSet<String>();
        for (Object[] c : calon) {
            Mesin.Skenario s = (Mesin.Skenario) c[2];
            boolean f = (Boolean) c[6];
            int x = s.sisi > 0 ? 0 : 1;
            if (!f && (kirim >= MAKS_SINYAL || batasHari > 0 && hariIni >= batasHari)) continue; // pair pilihan tidak dibatasi
            if (!sudah.add((String) c[1])) continue;
            boolean lebih = !f && (jalan >= MAKS_JALAN || searah[x] >= MAKS_SEARAH);
            if (!f) { kirim++; hariIni++; if (!lebih) { jalan++; searah[x]++; } }
            kabarEntry((String) c[1], s, (Double) c[3], (Mesin.Rencana) c[4], (Integer) c[5], (Boolean) c[6], jamTutup, (Mesin.Saring) c[7], lebih ? Math.max(1, jalan) : 0);
        }
        return dipindai > 0 || d.isEmpty();
    }

    /** Candle dari simpanan ditambah candle baru dari bursa. */
    private Map<String, Mesin.Deret> candle(Set<String> pair, String rentang, int durasi, int isi) {
        Map<String, Mesin.Deret> lama = new HashMap<String, Mesin.Deret>(), hasil = new HashMap<String, Mesin.Deret>();
        Map<String, String> url = new HashMap<String, String>();
        long tutup = kini / durasi * durasi; // awal candle yang sedang berjalan
        for (String p : pair) {
            Mesin.Deret d = gudang.baca(Sumber.kunci(rentang, p));
            if (d != null && d.n > 0 && d.t[d.n - 1] >= tutup - durasi) { hasil.put(p, d); continue; } // sudah lengkap
            lama.put(p, d);
            long dari = d == null || d.n < 2 ? tutup - (long) isi * durasi : d.t[d.n - 1] - durasi;
            url.put(p, MEXC + "kline/" + mexc(p) + "?interval=" + rentang + "&start=" + Math.max(dari, tutup - (long) isi * durasi) + "&end=" + kini);
        }
        Map<String, String> r = url.isEmpty() ? new HashMap<String, String>() : net.ambil(new ArrayList<String>(url.values()));
        for (String p : url.keySet()) {
            Mesin.Deret b = deret(r.get(url.get(p)));
            if (b == null) { if (durasi == Mesin.HARI && lama.get(p) != null) hasil.put(p, lama.get(p)); continue; }
            Mesin.Deret d = sambung(lama.get(p), b.tertutup(durasi, kini), durasi, isi);
            if (d.n > 0) { hasil.put(p, d); gudang.tulis(Sumber.kunci(rentang, p), d); }
        }
        return hasil;
    }

    /** Menyatukan simpanan dan candle baru. Kalau ada celah, simpanan dibuang. */
    static Mesin.Deret sambung(Mesin.Deret a, Mesin.Deret b, int durasi, int isi) {
        if (b.n == 0) return a == null ? b : a;
        int m = 0;
        if (a != null) { m = a.n; while (m > 0 && a.t[m - 1] >= b.t[0]) m--; if (m > 0 && b.t[0] - a.t[m - 1] > durasi) m = 0; }
        int buang = Math.max(0, m + b.n - isi), da = Math.min(buang, m), db = buang - da;
        Mesin.Deret r = new Mesin.Deret(m - da + b.n - db);
        for (int i = 0; i < r.n; i++) {
            Mesin.Deret s = i < m - da ? a : b;
            int k = i < m - da ? i + da : i - (m - da) + db;
            r.t[i] = s.t[k]; r.o[i] = s.o[k]; r.h[i] = s.h[k]; r.l[i] = s.l[k]; r.c[i] = s.c[k]; r.v[i] = s.v[k];
        }
        return r;
    }

    private boolean masihJalan(String pair, int sisi) {
        for (JSONObject o : catatan) if ("entry".equals(o.optString("j")) && "jalan".equals(o.optString("status")) && pair.equals(o.optString("pair")) && o.optInt("s") == sisi) return true;
        return false;
    }

    private void kabarEntry(String p, Mesin.Skenario s, double m, Mesin.Rencana r, int dec, boolean favorit, long tutup, Mesin.Saring w, int lebih) throws JSONException {
        boolean L = s.sisi > 0;
        double R = Math.abs(s.entry - s.stop), kejar = s.entry + s.sisi * Mesin.KEJAR * R;
        JSONObject o = sinyal("entry", p, s.sisi, m, dec);
        JSONArray t = new JSONArray();
        for (double x : s.target) t.put(x);
        o.put("st", s.stop);   // stop sekarang, ikut bergeser
        o.put("st0", s.stop);  // stop awal, patokan 1R
        o.put("atr", r.atr);
        o.put("top", m);       // harga terbaik sejak entry
        o.put("k", tutup - 3600); // candle terakhir yang sudah dinilai
        o.put("mutu", w.mutu);
        o.put("tg", t);
        o.put("status", "jalan");
        String nm = p + ".P", hm = harga(m, dec), jt = jam(tutup), tr = arah(r.skor), hk = harga(kejar, dec);
        int lev = Math.min(50, Mesin.leverageAman(m, s.stop, 0.01));
        o.put("judul", L ? t("Long {p}, entry {h}", "p", nm, "h", hm) : t("Short {p}, entry {h}", "p", nm, "h", hm));
        String sebabnya, z = s.jenis.equals("koreksi") ? zona(s.zonaLo, s.zonaHi, dec) : harga(s.batas, dec);
        if (s.jenis.equals("koreksi")) sebabnya = L ? t("Candle 1 jam {j} memantul dari zona {z}, tren {t}.", "j", jt, "z", z, "t", tr) : t("Candle 1 jam {j} tertolak di zona {z}, tren {t}.", "j", jt, "z", z, "t", tr);
        else sebabnya = L ? t("Candle 1 jam {j} tutup di atas {z}, tren {t}.", "j", jt, "z", z, "t", tr) : t("Candle 1 jam {j} tutup di bawah {z}, tren {t}.", "j", jt, "z", z, "t", tr);
        String isi = kal(t("Stop {a} ({p}).", "a", harga(s.stop, dec), "p", persen(s.stop / m - 1)), t("Tidak ada target tetap: stop digeser mengikuti harga, dan aplikasi mengabari kapan geser serta kapan keluar."), sebabnya,
                L ? t("Lewati kalau harga sudah di atas {h}. Leverage paling tinggi {n}x.", "h", hk, "n", lev) : t("Lewati kalau harga sudah di bawah {h}. Leverage paling tinggi {n}x.", "h", hk, "n", lev),
                w.mutu.equals("jangan") ? t("Tidak lolos saringan: {s}.", "s", sebab(w)) : mutu(w.mutu),
                lebih > 0 ? t("Sudah ada {n} sinyal lain yang masih jalan. Lewati yang ini kalau kamu sudah ikut semuanya: mengikuti semua sinyal sekaligus membuat rugi beruntun jauh lebih dalam.", "n", lebih) : "");
        if (lebih > 0) o.put("lebih", true);
        o.put("isi", isi);
        o.put("favorit", favorit);
        baru.add(o);
    }

    private void simpanRencana(JSONObject semua, String p, Mesin e, Mesin.Rencana r, double c, int dec) throws JSONException {
        JSONObject o = new JSONObject();
        o.put("t", kini);
        o.put("harga", c);
        o.put("dec", dec);
        if (r != null) {
            o.put("atr", r.atr);
            o.put("sisi", r.sisi());
            o.put("skor", r.skor);
            Mesin.Saring w = e.saring(r.i, r.sisi() == 0 ? (r.skor >= 0 ? 1 : -1) : r.sisi(), r.skor);
            o.put("mutu", w.mutu);
            o.put("nilai", (w.mutu.equals("kuat") ? 3 : w.mutu.equals("cukup") ? 2 : 1) + Math.abs(r.skor));
            if (w.mutu.equals("jangan")) o.put("sebab", sebab(w));
            for (Mesin.Skenario s : r.skenario) {
                boolean zona = s.jenis.equals("koreksi");
                double x = zona ? (s.sisi > 0 ? s.zonaHi : s.zonaLo) : s.batas, jarak = Math.abs(x - s.stop) / x;
                if (jarak < MIN_STOP || jarak > MAKS_STOP) continue; // sinyalnya nanti pasti ditolak, jadi tidak perlu dikabari
                if (zona) { o.put("lo", s.zonaLo); o.put("hi", s.zonaHi); o.put("stK", s.stop); } else o.put("batas", s.batas);
            }
        }
        semua.put(p, o);
    }

    private void cekBalik(String p, Mesin.Rencana r, double c, int dec) throws JSONException {
        JSONObject pos = atur.optJSONObject("pos"), o = pos == null ? null : pos.optJSONObject(p);
        if (o == null || !atur.optBoolean("posisi", true)) return;
        int d = o.optInt("sisi", 1);
        if (d * r.skor <= -Mesin.ARAH && dingin("balik" + p + d, 12 * 3600))
            kabarPosisi(p, d, c, dec, "awas", d > 0 ? t("Tren {p} melawan posisi long-mu", "p", p + ".P") : t("Tren {p} melawan posisi short-mu", "p", p + ".P"), t("Tren sekarang {t}, candle 1 jam tutup di {h}. Buka aplikasi untuk melihat batas keluarnya.", "t", arah(r.skor), "h", harga(c, dec)));
    }

    static String sebab(Mesin.Saring w) {
        return w.baru ? t("pair ini belum 30 hari di bursa") : w.liar ? t("ayunannya {p} per jam, terlalu liar", "p", persenPolos(w.atr)) : w.lari ? t("harganya sudah bergerak {p} dalam 7 hari", "p", persen(w.m7)) : t("arahnya belum jelas");
    }

    /* ---------- mengawal sinyal sampai keluar: aturan yang sama dengan jalankan() di engine.js ---------- */
    private List<JSONObject> berjalan() {
        List<JSONObject> r = new ArrayList<JSONObject>();
        for (JSONObject o : catatan) if ("entry".equals(o.optString("j")) && "jalan".equals(o.optString("status")) && o.has("st0")) r.add(o);
        return r;
    }

    /** Menilai candle 1 jam yang tutup sejak pemeriksaan terakhir. Stop selalu diperiksa lebih dulu. */
    private void kawalCandle(JSONObject o, Mesin.Deret h) throws JSONException {
        if (!"jalan".equals(o.optString("status"))) return;
        int d = o.optInt("s"), dec = o.optInt("dec");
        double e = o.optDouble("p"), st = o.optDouble("st"), R = Math.abs(e - o.optDouble("st0")), top = o.optDouble("top"), t1 = o.getJSONArray("tg").optDouble(0);
        long k = o.optLong("k"), awal = o.optLong("t") / 3600 * 3600 - 3600;
        for (int i = 0; i < h.n; i++) {
            if (h.t[i] <= k) continue;
            double lo = d > 0 ? h.l[i] : -h.h[i], hi = d > 0 ? h.h[i] : -h.l[i];
            if (lo <= d * st) { o.put("k", h.t[i]); selesai(o, st, h.t[i] + 3600, false); return; }
            if (hi >= d * t1) o.put("t1", true);
            if (hi > d * top) { top = d * hi; double ns = top - d * Mesin.GESER * o.optDouble("atr"); if (d * ns > d * st) st = ns; }
            k = h.t[i];
            if ((k - awal) / 3600 >= 720) { o.put("k", k); selesai(o, h.c[i], k + 3600, true); return; }
        }
        double kunci = d * (st - e) / R;
        o.put("k", k);
        o.put("top", top);
        o.put("st", st);
        o.put("r", bulat(d * (h.c[h.n - 1] - e) / R));
        int tahap = (int) Math.floor(kunci + 1e-9);
        if (tahap >= 0 && tahap > o.optInt("tahap", -1)) { // stop sudah melewati entry, lalu setiap +1R berikutnya
            o.put("tahap", tahap);
            JSONObject s = sinyal("kelola", o.optString("pair"), d, h.c[h.n - 1], dec);
            s.put("asal", o.optInt("id"));
            s.put("st", st);
            s.put("judul", t("Geser stop {p} ke {h}", "p", o.optString("pair") + ".P", "h", harga(st, dec)));
            s.put("isi", kal(tahap > 0 ? t("Untung terkunci {r}.", "r", r(kunci)) : d > 0 ? t("Stop long sudah melewati harga entry {e}, jadi sinyal ini tidak bisa rugi lagi.", "e", harga(e, dec)) : t("Stop short sudah melewati harga entry {e}, jadi sinyal ini tidak bisa rugi lagi.", "e", harga(e, dec)),
                    t("Harga {a}, hasil berjalan {r}. Pindahkan order SL di bursa ke {h}.", "a", harga(h.c[h.n - 1], dec), "r", r(d * (h.c[h.n - 1] - e) / R), "h", harga(st, dec))));
            baru.add(s);
        }
    }

    /** Harga terbaru: memperbarui hasil berjalan dan langsung mengabari kalau stop tersentuh di tengah jam. */
    private void kawalHarga(Map<String, Double> harga) throws JSONException {
        for (JSONObject o : berjalan()) {
            Double hp = harga.get(o.optString("pair"));
            if (hp == null) continue;
            int d = o.optInt("s");
            double e = o.optDouble("p"), R = Math.abs(e - o.optDouble("st0")), st = o.optDouble("st"), p = hp;
            o.put("r", bulat(d * (p - e) / R));
            if (d * ((d > 0 ? rendah(o.optString("pair"), p) : tinggi(o.optString("pair"), p)) - st) <= 0 && kini - o.optLong("t") > 60) selesai(o, st, kini, false);
        }
    }

    private void selesai(JSONObject o, double keluar, long t, boolean waktu) throws JSONException {
        int d = o.optInt("s"), dec = o.optInt("dec");
        double e = o.optDouble("p"), R = Math.abs(e - o.optDouble("st0")), x = d * (keluar - e) / R - 0.001 * e / R; // sudah dikurangi fee 0.05% masuk dan keluar
        String nm = o.optString("pair") + ".P", hk = harga(keluar, dec), rx = r(x);
        boolean L = d > 0;
        o.put("status", x > 0 ? "untung" : "rugi");
        o.put("r", bulat(x));
        o.put("keluar", keluar);
        o.put("selesai", t);
        JSONObject s = sinyal("kelola", o.optString("pair"), d, keluar, dec);
        s.put("asal", o.optInt("id"));
        s.put("hasil", bulat(x));
        s.put("judul", waktu ? (L ? t("Tutup long {p}, sudah 30 hari, hasil {r}", "p", nm, "r", rx) : t("Tutup short {p}, sudah 30 hari, hasil {r}", "p", nm, "r", rx))
                : x > 0 ? (L ? t("Keluar dari long {p} di {h}, hasil {r}", "p", nm, "h", hk, "r", rx) : t("Keluar dari short {p} di {h}, hasil {r}", "p", nm, "h", hk, "r", rx))
                : L ? t("Stop long {p} kena di {h}, hasil {r}", "p", nm, "h", hk, "r", rx) : t("Stop short {p} kena di {h}, hasil {r}", "p", nm, "h", hk, "r", rx));
        s.put("isi", x > 0 ? t("Entry {e}. Stop geser sudah tersentuh, jadi sisa posisi sebaiknya ditutup.", "e", harga(e, dec)) : t("Entry {e}. Rugi ini sudah dihitung dari awal: sekitar 3 dari 4 sinyal memang berakhir di stop. Jangan membalas dengan posisi baru yang lebih besar.", "e", harga(e, dec)));
        baru.add(s);
    }

    private static double bulat(double x) { return Math.round(x * 100) / 100.0; }

    private static String r(double x) { return (x > 0.004 ? "+" : x < -0.004 ? "−" : "") + String.format(Locale.US, "%.1fR", Math.abs(x)); }

    /* ---------- alat bantu ---------- */
    private JSONObject sinyal(String jenis, String pair, int sisi, double p, int dec) throws JSONException {
        JSONObject o = new JSONObject();
        int id = ingat.optInt("id", 100) + 1;
        ingat.put("id", id > 1000000 ? 100 : id);
        o.put("id", id);
        o.put("t", kini);
        o.put("j", jenis);
        o.put("pair", pair);
        o.put("s", sisi);
        o.put("p", p);
        o.put("dec", dec);
        return o;
    }

    /** true kalau kunci ini belum dipakai dalam jeda terakhir. Sekaligus mencatat pemakaiannya. */
    private boolean dingin(String kunci, long jeda) throws JSONException {
        JSONObject d = anak(ingat, "dingin");
        if (d.optLong(kunci) > kini) return false;
        d.put(kunci, kini + jeda);
        return true;
    }

    /** Buang catatan tertua, tetapi sinyal entry yang masih jalan tidak pernah dibuang: ia masih harus dikawal sampai keluar. */
    private void rapikan() {
        for (Iterator<JSONObject> i = catatan.iterator(); i.hasNext(); ) { JSONObject o = i.next(); if ("entry".equals(o.optString("j")) && !o.has("st0")) i.remove(); } // catatan versi 1.0, tidak bisa dikawal
        int kabar = 0, entry = 0;
        for (JSONObject o : catatan) if ("entry".equals(o.optString("j"))) entry++; else kabar++;
        for (Iterator<JSONObject> i = catatan.iterator(); i.hasNext() && (kabar > MAKS_KABAR || entry > MAKS_ENTRY); ) {
            JSONObject o = i.next();
            boolean e = "entry".equals(o.optString("j"));
            if (e ? entry > MAKS_ENTRY && !"jalan".equals(o.optString("status")) : kabar > MAKS_KABAR) { i.remove(); if (e) entry--; else kabar--; }
        }
    }

    private void bersihkan() throws JSONException {
        JSONObject d = anak(ingat, "dingin");
        List<String> buang = new ArrayList<String>();
        for (Iterator<?> i = d.keys(); i.hasNext(); ) { String k = String.valueOf(i.next()); if (d.optLong(k) <= kini) buang.add(k); }
        for (String k : buang) d.remove(k);
        JSONObject b = ingat.optJSONObject("bunyi");
        if (b == null) return;
        Set<String> ada = new HashSet<String>();
        JSONArray a = atur.optJSONArray("harga");
        for (int i = 0; a != null && i < a.length(); i++) if (a.optJSONObject(i) != null) ada.add(a.optJSONObject(i).optString("id"));
        buang.clear();
        for (Iterator<?> i = b.keys(); i.hasNext(); ) { String k = String.valueOf(i.next()); if (!ada.contains(k)) buang.add(k); }
        for (String k : buang) b.remove(k);
    }

    static JSONObject anak(JSONObject o, String k) throws JSONException {
        JSONObject r = o.optJSONObject(k);
        if (r == null) { r = new JSONObject(); o.put(k, r); }
        return r;
    }

    private String satu(String u) { return net.ambil(Collections.singletonList(u)).get(u); }

    static Mesin.Deret deret(String isi) {
        if (isi == null) return null;
        try {
            JSONObject d = new JSONObject(isi).optJSONObject("data");
            if (d == null) return null;
            JSONArray t = d.getJSONArray("time"), o = d.getJSONArray("open"), h = d.getJSONArray("high"), l = d.getJSONArray("low"), c = d.getJSONArray("close"), v = d.getJSONArray("vol");
            Mesin.Deret r = new Mesin.Deret(t.length());
            for (int i = 0; i < r.n; i++) { r.t[i] = t.getLong(i); r.o[i] = o.getDouble(i); r.h[i] = h.getDouble(i); r.l[i] = l.getDouble(i); r.c[i] = c.getDouble(i); r.v[i] = v.getDouble(i); }
            return r.n == 0 ? null : r;
        } catch (JSONException e) {
            return null;
        }
    }

    static int desimal(double x) {
        if (!(x > 0)) return 2;
        int s = BigDecimal.valueOf(x).stripTrailingZeros().scale(), nol = x < 1 ? (int) Math.floor(-Math.log10(x)) : 0;
        return Math.max(x >= 1000 ? 1 : x >= 1 ? 2 : 4, Math.min(x >= 1000 ? 2 : x >= 10 ? 4 : 5 + nol, s));
    }

    private static int desimal(Mesin.Deret s) { int m = 0; for (int i = Math.max(0, s.n - 60); i < s.n; i++) m = Math.max(m, desimal(s.c[i])); return m; }

    static String harga(double x, int dec) { return String.format(Locale.US, "%,." + dec + "f", x); }

    private static String zona(double a, double b, int dec) { String x = harga(a, dec), y = harga(b, dec); return x.equals(y) ? x : x + "–" + y; }

    static String persenPolos(double x) { return String.format(Locale.US, "%.1f%%", Math.abs(x) * 100); }

    static String persen(double x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + persenPolos(x); }

    static String uang(double x) {
        boolean id = Bahasa.kode().equals("id");
        return x >= 1e9 ? String.format(Locale.US, id ? "%.2f miliar" : "%.2fB", x / 1e9) : x >= 1e6 ? String.format(Locale.US, id ? "%.1f juta" : "%.1fM", x / 1e6) : x >= 1e4 ? String.format(Locale.US, id ? "%.0f ribu" : "%.0fK", x / 1e3) : String.format(Locale.US, x >= 1 ? "%,.2f" : "%.3f", x);
    }

    /** Menyambung kalimat. Bahasa tanpa spasi antar kalimat disambung langsung. */
    static String kal(String... a) {
        StringBuilder b = new StringBuilder();
        String k = Bahasa.kode(), sela = k.startsWith("zh") || k.equals("ja") ? "" : " ";
        for (String x : a) if (x != null && x.length() > 0) b.append(b.length() > 0 ? sela : "").append(x);
        return b.toString();
    }

    static String jam(long t) { return new SimpleDateFormat("HH:mm", Locale.US).format(new Date(t * 1000)); }

    private static String arah(double v) { return v >= 0.5 ? t("naik kuat") : v >= 0.2 ? t("naik") : v > -0.2 ? t("datar") : v > -0.5 ? t("turun") : t("turun kuat"); }
}
