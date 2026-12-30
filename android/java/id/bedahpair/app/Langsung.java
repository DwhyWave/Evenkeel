package id.bedahpair.app;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Sambungan langsung ke bursa untuk pemantau. Harga pair yang perlu diikuti masuk terus-menerus, dan begitu satu pemicu tersentuh
 * Pantau langsung dipanggil, jadi kabarnya keluar dalam hitungan detik, bukan menunggu putaran 5 menit.
 * Ringan: satu pesan kecil tiap 2-3 detik per pair. Yang harganya sudah sangat dekat pemicu diikuti lewat candle 1 menit, yang datang tiap ada transaksi.
 */
final class Langsung implements Kabel.Pendengar {
    interface Akibat {
        void tersentuh(Map<String, Double> harga, Map<String, double[]> ujung, List<String> paus);

        /** Tiap harga baru, untuk kartu posisi. Harus cepat selesai. */
        void harga(String pair, double p);
    }

    static final String MEXC = "wss://contract.mexc.com/edge", BINANCE = "wss://fstream.binance.com/market/ws";
    private static final double RAPAT = 0.35, RENGGANG = 0.7; // jarak ke pemicu dalam ATR
    private static final double KALI_PAUS = 8;

    private static final class Pair {
        double bawah = Double.NaN, atas = Double.NaN, atr = Double.NaN, harga, lo = Double.NaN, hi = Double.NaN;
        boolean siap = true, rapat, paus;
        long tMenit, tPaus;
        double hMenit, lMenit;
        final ArrayDeque<double[]> nilai = new ArrayDeque<double[]>(); // {detik, nilai transaksi 24 jam}
    }

    private final String alamat;
    private final Akibat akibat;
    private final boolean bn; // bentuk pesan Binance
    private final List<String> antreYa = new ArrayList<String>(), antreTidak = new ArrayList<String>(); // Binance membatasi 10 pesan per detik, jadi langganan dikumpulkan
    private int nomor;
    private final Map<String, Pair> pair = new HashMap<String, Pair>();
    private Kabel kabel;
    private Set<String> kartu = new HashSet<String>(); // pair yang tampil di panel notifikasi: diikuti rapat selama layar menyala
    private boolean terbuka;
    private static final long DENYUT = 15000, BISU = 40000; // ping tiap 15 detik; 40 detik tanpa jawaban berarti sambungannya mati
    private long tPing, tCoba, tPesan, jeda = 2000;

    Langsung(String alamat, Akibat akibat) {
        this.alamat = alamat;
        this.bn = alamat.contains("binance");
        this.akibat = akibat;
    }

    /** Jumlah pair yang sedang diikuti lewat sambungan yang hidup. */
    synchronized int hidup() { return terbuka ? pair.size() : 0; }

    /**
     * Memasang pemicu baru. penuh: daftar pair diganti seluruhnya (putaran 5 menit). Kalau tidak, hanya pemicu pair yang sudah diikuti yang diperbarui.
     * paus: pair pilihan, yang lonjakan volumenya ikut dijaga.
     */
    synchronized void pasang(Map<String, double[]> pemicu, Set<String> paus, boolean penuh) {
        if (penuh) for (String n : new ArrayList<String>(pair.keySet())) if (!pemicu.containsKey(n)) { langganan(n, false); pair.remove(n); }
        for (Map.Entry<String, double[]> e : pemicu.entrySet()) {
            Pair x = pair.get(e.getKey());
            double[] v = e.getValue();
            if (x == null) {
                if (!penuh) continue;
                pair.put(e.getKey(), x = new Pair());
                langganan(e.getKey(), true);
            }
            x.bawah = v[0];
            x.atas = v[1];
            x.atr = v[2];
            x.siap = true;
            x.paus = paus.contains(e.getKey());
            x.lo = x.hi = Double.NaN;
        }
        kuras();
        if (pair.isEmpty()) tutupKabel(); else if (kabel == null) sambung();
    }

    /** Dipanggil berkala: mengirim ping, dan menyambung ulang kalau bursa diam terlalu lama. */
    void denyut() { denyut(System.currentTimeMillis()); }

    synchronized void denyut(long kini) {
        if (!terbuka) return;
        if (kini - tPesan > BISU) { segarkan(); return; }
        if (kini - tPing < DENYUT) return;
        tPing = kini;
        kabel.kirim(bn ? "{\"method\":\"LIST_SUBSCRIPTIONS\",\"id\":" + ++nomor + "}" : "{\"method\":\"ping\"}");
    }

    /** Internet baru kembali atau berganti jaringan: sambungan lama tidak bisa dipakai lagi, sambung sekarang tanpa menunggu jeda. */
    synchronized void segarkan() {
        jeda = 2000;
        tutupKabel();
        if (!pair.isEmpty()) sambung();
    }

    synchronized void tampilkan(Set<String> n) {
        kartu = n;
        if (terbuka) for (Map.Entry<String, Pair> e : pair.entrySet()) dekati(e.getKey(), e.getValue());
        kuras();
    }

    synchronized void hentikan() {
        pair.clear();
        tutupKabel();
    }

    private void tutupKabel() {
        if (kabel != null) kabel.hentikan();
        kabel = null;
        terbuka = false;
    }

    private void sambung() {
        tCoba = System.currentTimeMillis();
        kabel = new Kabel(alamat, this);
        kabel.mulai();
    }

    private void langganan(String n, boolean ya) {
        if (!terbuka) return;
        kirim((ya ? "sub" : "unsub") + ".ticker", n, "");
        Pair x = pair.get(n);
        if (!ya && x != null && x.rapat) rapat(n, x, false);
    }

    private void rapat(String n, Pair x, boolean ya) {
        x.rapat = ya;
        x.tMenit = 0;
        kirim((ya ? "sub" : "unsub") + ".kline", n, ",\"interval\":\"Min1\"");
    }

    private void kirim(String cara, String n, String lain) {
        if (bn) {
            String s = "\"" + n.toLowerCase(java.util.Locale.ROOT) + (cara.endsWith("ticker") ? "@ticker\"" : "@kline_1m\"");
            boolean ya = cara.startsWith("sub");
            (ya ? antreTidak : antreYa).remove(s);
            (ya ? antreYa : antreTidak).add(s);
            return;
        }
        kabel.kirim("{\"method\":\"" + cara + "\",\"param\":{\"symbol\":\"" + Pantau.mexc(n) + "\"" + lain + "}}");
    }

    private void kuras() {
        if (!bn) return;
        if (terbuka && kabel != null) { borong("UNSUBSCRIBE", antreTidak); borong("SUBSCRIBE", antreYa); }
        antreYa.clear();
        antreTidak.clear();
    }

    private void borong(String cara, List<String> l) {
        if (l.isEmpty()) return;
        StringBuilder b = new StringBuilder();
        for (String s : l) b.append(b.length() > 0 ? "," : "").append(s);
        kabel.kirim("{\"method\":\"" + cara + "\",\"params\":[" + b + "],\"id\":" + ++nomor + "}");
    }

    /** Pesan Binance menjadi bentuk MEXC. */
    private static JSONObject samakan(JSONObject o) throws JSONException {
        String e = o.optString("e");
        if (e.equals("24hrTicker")) return new JSONObject().put("channel", "push.ticker").put("symbol", o.optString("s")).put("data", new JSONObject().put("lastPrice", o.optDouble("c")).put("amount24", o.optDouble("q")));
        JSONObject k = o.optJSONObject("k");
        if (!e.equals("kline") || k == null) return new JSONObject();
        return new JSONObject().put("channel", "push.kline").put("symbol", o.optString("s")).put("data", new JSONObject().put("t", k.optLong("t") / 1000).put("c", k.optDouble("c")).put("h", k.optDouble("h")).put("l", k.optDouble("l")));
    }

    /* ---------- dari kabel ---------- */
    @Override
    public void buka(Kabel k) {
        synchronized (this) {
            if (k != kabel) return;
            terbuka = true;
            jeda = 2000;
            tPing = tPesan = System.currentTimeMillis();
            for (Map.Entry<String, Pair> e : pair.entrySet()) { e.getValue().rapat = false; e.getValue().nilai.clear(); langganan(e.getKey(), true); dekati(e.getKey(), e.getValue()); }
            kuras();
        }
    }

    @Override
    public void tutup(Kabel k, String sebab) {
        final long tunggu;
        synchronized (this) {
            if (k != kabel) return;
            kabel = null;
            terbuka = false;
            if (pair.isEmpty()) return;
            tunggu = jeda;
            jeda = Math.min(jeda * 2, 120000);
        }
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try { Thread.sleep(tunggu); } catch (InterruptedException e) { return; }
                synchronized (Langsung.this) { if (kabel == null && !pair.isEmpty()) sambung(); }
            }
        }, "sambung-lagi");
        t.setDaemon(true);
        t.start();
    }

    @Override
    public void teks(Kabel k, String isi) {
        Map<String, Double> harga = null;
        Map<String, double[]> ujung = null;
        List<String> paus = null;
        String n;
        double p;
        synchronized (this) {
            if (k != kabel) return;
            long kini = System.currentTimeMillis();
            tPesan = kini;
            try {
                JSONObject o = new JSONObject(isi);
                if (bn) o = samakan(o);
                String c = o.optString("channel");
                JSONObject d = o.optJSONObject("data");
                boolean tik = c.equals("push.ticker");
                if (d == null || !tik && !c.equals("push.kline")) return;
                n = o.optString("symbol", d.optString("symbol")).replace("_", "");
                Pair x = pair.get(n);
                p = d.optDouble(tik ? "lastPrice" : "c");
                if (x == null || !(p > 0)) return;
                x.harga = p;
                x.lo = min(x.lo, p);
                x.hi = max(x.hi, p);
                if (!tik) sumbu(x, d);
                boolean kena = x.siap && (x.lo <= x.bawah || x.hi >= x.atas), lonjak = tik && x.paus && lonjakan(x, d.optDouble("amount24"), kini / 1000);
                if (!kena && !lonjak) { dekati(n, x); kuras(); } else {
                if (kena) x.siap = false; // menunggu pemicu baru setelah dinilai
                paus = new ArrayList<String>();
                if (lonjak) paus.add(n);
                harga = new HashMap<String, Double>();
                ujung = new HashMap<String, double[]>();
                for (Map.Entry<String, Pair> e : pair.entrySet()) {
                    Pair y = e.getValue();
                    if (!(y.harga > 0)) continue;
                    harga.put(e.getKey(), y.harga);
                    if (y.lo > 0) ujung.put(e.getKey(), new double[]{y.lo, y.hi});
                }
                }
            } catch (JSONException e) {
                return;
            }
        }
        akibat.harga(n, p);
        if (harga != null) akibat.tersentuh(harga, ujung, paus);
    }

    /** Sumbu candle menit ini. Sumbu yang sudah ada saat baru berlangganan diabaikan, karena bisa terjadi sebelum pemicunya dipasang. */
    private static void sumbu(Pair x, JSONObject d) {
        long t = d.optLong("t");
        double h = d.optDouble("h"), l = d.optDouble("l");
        if (x.tMenit != 0 && t > x.tMenit) { x.hi = max(x.hi, h); x.lo = min(x.lo, l); }
        else if (t == x.tMenit) { if (h > x.hMenit) x.hi = max(x.hi, h); if (l < x.lMenit) x.lo = min(x.lo, l); }
        x.tMenit = t;
        x.hMenit = h;
        x.lMenit = l;
    }

    private void dekati(String n, Pair x) {
        if (kartu.contains(n)) { if (!x.rapat) rapat(n, x, true); return; }
        if (!(x.atr > 0) || !(x.harga > 0)) { if (x.rapat) rapat(n, x, false); return; }
        double j = Math.min(Double.isNaN(x.bawah) ? 99 : (x.harga - x.bawah) / x.atr, Double.isNaN(x.atas) ? 99 : (x.atas - x.harga) / x.atr);
        if (!x.rapat && j <= RAPAT) rapat(n, x, true); else if (x.rapat && j > RENGGANG) rapat(n, x, false);
    }

    /** Transaksi satu menit terakhir jauh di atas rata-rata hariannya. Kepastiannya dicek Pantau dengan candle 1 menit. */
    private static boolean lonjakan(Pair x, double nilai24, long t) {
        if (!(nilai24 > 0)) return false;
        x.nilai.addLast(new double[]{t, nilai24});
        while (x.nilai.size() > 1 && x.nilai.peekFirst()[0] < t - 65) x.nilai.removeFirst();
        double beda = nilai24 - x.nilai.peekFirst()[1];
        if (beda < KALI_PAUS * nilai24 / 1440 || t - x.tPaus < 120) return false;
        x.tPaus = t;
        return true;
    }

    private static double min(double a, double b) { return Double.isNaN(a) ? b : Math.min(a, b); }

    private static double max(double a, double b) { return Double.isNaN(a) ? b : Math.max(a, b); }
}
