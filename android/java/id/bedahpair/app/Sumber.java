package id.bedahpair.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Binance nomor 1, MEXC nomor 2. Pantau menulis permintaannya dalam bentuk MEXC; di sini permintaan untuk pair yang ada di Binance
 * dialihkan ke Binance dan jawabannya diubah ke bentuk yang sama. Pair yang tidak ada di Binance, atau saat Binance tidak terjangkau, tetap lewat MEXC.
 */
final class Sumber implements Pantau.Jaringan {
    static final String FAPI = "https://fapi.binance.com/fapi/v1/";
    private static final Map<String, String[]> RENTANG = new HashMap<String, String[]>();
    static {
        RENTANG.put("Min1", new String[]{"1m", "60"});
        RENTANG.put("Min60", new String[]{"1h", "3600"});
        RENTANG.put("Day1", new String[]{"1d", "86400"});
    }
    private static final int MAKS = 1500, SABAR = 2; // MAKS candle per permintaan; SABAR: gagal beruntun sebelum pindah ke MEXC

    private static volatile boolean pakai;
    private static volatile Set<String> ada = new HashSet<String>(), kripto = new HashSet<String>();
    private static int gagal;

    private final Pantau.Jaringan net;

    Sumber(Pantau.Jaringan net) { this.net = net; }

    /** Pair ini sedang dibaca dari Binance. */
    static boolean binance(String pair) { return pakai && ada.contains(pair); }

    /** Candle dua bursa tidak boleh tercampur: satuan volumenya berbeda. */
    static String kunci(String rentang, String pair) { return (binance(pair) ? "B" : "") + rentang + pair; }

    static synchronized String simpan() {
        try {
            return new JSONObject().put("pakai", pakai).put("ada", new JSONArray(ada)).put("kripto", new JSONArray(kripto)).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    static synchronized void pulihkan(JSONObject o) {
        if (!ada.isEmpty() || o == null) return;
        ada = himpun(o.optJSONArray("ada"));
        kripto = himpun(o.optJSONArray("kripto"));
        pakai = o.optBoolean("pakai") && !ada.isEmpty();
    }

    static synchronized void lupakan() { pakai = false; gagal = 0; ada = new HashSet<String>(); kripto = new HashSet<String>(); }

    private static Set<String> himpun(JSONArray a) {
        Set<String> s = new HashSet<String>();
        if (a != null) for (int i = 0; i < a.length(); i++) s.add(a.optString(i));
        return s;
    }

    @Override
    public Map<String, String> ambil(List<String> alamat) {
        Map<String, String> hasil = new HashMap<String, String>();
        Set<String> minta = new LinkedHashSet<String>();
        Map<String, List<String>> alih = new HashMap<String, List<String>>();
        boolean daftar = false;
        for (String u : alamat) {
            if (u.equals(Pantau.MEXC + "ticker")) { daftar = true; minta.add(u); minta.add(FAPI + "ticker/24hr"); continue; }
            List<String> b = binanceUntuk(u);
            if (b == null) minta.add(u); else { alih.put(u, b); minta.addAll(b); }
        }
        Map<String, String> r = net.ambil(new ArrayList<String>(minta));
        List<String> ulang = new ArrayList<String>();
        for (String u : alamat) {
            if (u.equals(Pantau.MEXC + "ticker")) continue;
            List<String> b = alih.get(u);
            String s = b == null ? r.get(u) : ubah(u, b, r);
            if (s != null) hasil.put(u, s);
            else if (b != null && u.contains("ticker?symbol=")) ulang.add(u); // harga satu pair: MEXC boleh menggantikan sesaat
        }
        if (!ulang.isEmpty()) hasil.putAll(net.ambil(ulang));
        if (daftar) {
            String s = gabung(r.get(FAPI + "ticker/24hr"), r.get(Pantau.MEXC + "ticker"));
            if (s != null) hasil.put(Pantau.MEXC + "ticker", s);
        }
        return hasil;
    }

    private static String nilai(String u, String kunci) {
        int i = u.indexOf(kunci + "=");
        if (i < 0) return "";
        int j = u.indexOf('&', i);
        return u.substring(i + kunci.length() + 1, j < 0 ? u.length() : j);
    }

    /** Alamat Binance yang setara, atau null kalau permintaan ini harus lewat MEXC. */
    static List<String> binanceUntuk(String u) {
        if (!u.startsWith(Pantau.MEXC)) return null;
        String x = u.substring(Pantau.MEXC.length());
        if (x.startsWith("ticker?symbol=")) {
            String p = nilai(x, "symbol").replace("_", "");
            return binance(p) ? Arrays.asList(FAPI + "ticker/price?symbol=" + p) : null;
        }
        if (!x.startsWith("kline/")) return null;
        String p = x.substring(6, x.indexOf('?')).replace("_", "");
        String[] v = RENTANG.get(nilai(x, "interval"));
        if (v == null || !binance(p)) return null;
        long d = Long.parseLong(v[1]), a = Long.parseLong(nilai(x, "start")), b = Long.parseLong(nilai(x, "end"));
        List<String> l = new ArrayList<String>();
        for (long m = a; m <= b; m += MAKS * d) { // rentang panjang dibagi beberapa permintaan
            long n = Math.min(MAKS, (b - m) / d + 1);
            l.add(FAPI + "klines?symbol=" + p + "&interval=" + v[0] + "&startTime=" + m * 1000 + "&endTime=" + (Math.min(b, m + MAKS * d - 1) * 1000 + 999) + "&limit=" + n);
        }
        return l;
    }

    /** Jawaban Binance menjadi bentuk MEXC. null kalau ada bagian yang gagal, supaya dicoba lagi di putaran berikutnya. */
    static String ubah(String u, List<String> b, Map<String, String> r) {
        try {
            if (u.contains("ticker?symbol=")) {
                String s = r.get(b.get(0));
                double p = s == null ? 0 : new JSONObject(s).optDouble("price");
                return p > 0 ? new JSONObject().put("success", true).put("data", new JSONObject().put("lastPrice", p)).toString() : null;
            }
            String[] n = {"time", "open", "high", "low", "close", "vol", "amount"};
            JSONArray[] k = new JSONArray[n.length];
            for (int i = 0; i < n.length; i++) k[i] = new JSONArray();
            for (String x : b) {
                String s = r.get(x);
                if (s == null) return null;
                JSONArray a = new JSONArray(s);
                for (int i = 0; i < a.length(); i++) {
                    JSONArray c = a.getJSONArray(i);
                    k[0].put(c.getLong(0) / 1000);
                    for (int j = 1; j <= 5; j++) k[j].put(c.getDouble(j));
                    k[6].put(c.getDouble(7));
                }
            }
            JSONObject d = new JSONObject();
            for (int i = 0; i < n.length; i++) d.put(n[i], k[i]);
            return new JSONObject().put("success", true).put("data", d).toString();
        } catch (JSONException e) {
            return null;
        }
    }

    /**
     * Daftar semua pair. Harganya dari Binance; jumlah transaksi dan open interest dari MEXC, karena Binance tidak mengirim open interest di daftar.
     * Pair yang namanya sama tetapi harganya jauh berbeda dianggap koin lain dan tetap lewat MEXC.
     */
    static synchronized String gabung(String b, String m) {
        try {
            JSONArray lb = null, lm = null;
            try { if (b != null) lb = new JSONArray(b); } catch (JSONException e) { lb = null; }
            try { if (m != null) lm = new JSONObject(m).optJSONArray("data"); } catch (JSONException e) { lm = null; }
            if (lb == null || lb.length() < 5) {
                if (lm == null) return null;
                if (++gagal >= SABAR) pakai = false;
                return m;
            }
            long akhir = 0;
            for (int i = 0; i < lb.length(); i++) akhir = Math.max(akhir, lb.getJSONObject(i).optLong("closeTime"));
            Map<String, JSONObject> pb = new HashMap<String, JSONObject>();
            for (int i = 0; i < lb.length(); i++) {
                JSONObject t = lb.getJSONObject(i);
                String y = t.optString("symbol");
                if (y.endsWith("USDT") && y.indexOf('_') < 0 && t.optDouble("lastPrice") > 0 && t.optLong("closeTime") >= akhir - 10800000L) pb.put(y, t);
            }
            JSONArray r = new JSONArray();
            Set<String> beda = new HashSet<String>(), sama = new HashSet<String>();
            if (lm != null) for (int i = 0; i < lm.length(); i++) {
                JSONObject t = lm.getJSONObject(i);
                String y = t.optString("symbol"), n = y.replace("_", "");
                JSONObject x = pb.get(n);
                if (x != null && t.optDouble("lastPrice") > 0) {
                    double p = x.optDouble("lastPrice");
                    if (Math.abs(p / t.optDouble("lastPrice") - 1) > 0.05) beda.add(n);
                    else { t.put("lastPrice", p); sama.add(n); }
                }
                r.put(t);
            }
            Set<String> semua = new HashSet<String>(pb.keySet());
            semua.removeAll(beda);
            ada = semua;
            if (lm != null) kripto = sama;
            for (String n : semua) if (!sama.contains(n)) {
                JSONObject t = new JSONObject().put("symbol", Pantau.mexc(n)).put("lastPrice", pb.get(n).optDouble("lastPrice"));
                // Tanpa daftar MEXC, hanya pair yang sudah dikenal sebagai kripto yang boleh ikut dipindai: Binance juga menjual saham.
                if (lm == null && kripto.contains(n)) t.put("amount24", pb.get(n).optDouble("quoteVolume")).put("volume24", pb.get(n).optDouble("volume"));
                r.put(t);
            }
            pakai = true;
            gagal = 0;
            return new JSONObject().put("success", true).put("data", r).toString();
        } catch (JSONException e) {
            return m;
        }
    }
}
