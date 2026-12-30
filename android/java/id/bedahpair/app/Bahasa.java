package id.bedahpair.app;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Teks aplikasi dalam bahasa pilihan user. Teks sumbernya bahasa Indonesia dan ditulis langsung di kode;
 * terjemahannya ada di assets/bahasa/kode.json dan dipakai bersama oleh halaman. Tidak memakai kelas Android supaya bisa diuji di komputer.
 */
final class Bahasa {
    static final List<String> ADA = Arrays.asList("id", "en", "ms", "es", "pt", "fr", "de", "tr", "ru", "ar", "hi", "vi", "th", "zh", "zh-TW", "ja", "ko");
    private static volatile JSONObject kamus;
    private static volatile String kode = "id";

    private Bahasa() { }

    static String kode() { return kode; }

    /** isi: berkas JSON kamus, atau null untuk bahasa Indonesia. */
    static void pasang(String k, String isi) {
        JSONObject o = null;
        try {
            if (isi != null) o = new JSONObject(isi);
        } catch (JSONException e) {
            k = "id"; // kamus rusak: lebih baik teks aslinya
        }
        kamus = o;
        kode = o == null ? "id" : k;
    }

    /** Bahasa yang paling cocok dengan setelan HP. Yang belum ada jatuh ke bahasa Inggris. */
    static String cocok(Locale l) {
        String b = l.getLanguage(), n = l.getCountry(), t = l.toLanguageTag();
        if (b.equals("in")) return "id"; // kode lama yang masih dipakai Java
        if (b.equals("zh")) return n.equals("TW") || n.equals("HK") || n.equals("MO") || t.contains("Hant") ? "zh-TW" : "zh";
        return ADA.contains(b) ? b : "en";
    }

    /** t("Harga {p}", "p", 1): teks sesudah tanda | hanya keterangan untuk penerjemah. */
    static String t(String s, Object... a) {
        JSONObject k = kamus;
        String r = k == null ? "" : k.optString(s, "");
        if (r.length() == 0) { int i = s.indexOf('|'); r = i < 0 ? s : s.substring(0, i); }
        boolean kanan = kode.equals("ar"); // angka dan nama pair tetap dibaca dari kiri di dalam kalimat Arab
        for (int i = 0; i + 1 < a.length; i += 2) r = r.replace("{" + a[i] + "}", kanan ? "\u2066" + a[i + 1] + "\u2069" : String.valueOf(a[i + 1]));
        return r;
    }
}
