package id.bedahpair.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import static id.bedahpair.app.Bahasa.t;

/**
 * Layanan latar depan. Tiap 5 menit Pantau memeriksa semuanya, dan di antaranya sambungan langsung mengikuti harga detik demi detik
 * lalu memanggil Pantau begitu ada pemicu yang tersentuh. Hasilnya dikirim sebagai notifikasi.
 */
public class Layanan extends Service {
    static volatile boolean hidup;
    private static volatile Layanan ini;
    static volatile int diikuti; // jumlah pair di sambungan langsung, untuk ditampilkan
    private final ExecutorService kerja = Executors.newSingleThreadExecutor();
    private final AtomicBoolean sibuk = new AtomicBoolean(), ulang = new AtomicBoolean();
    private final Langsung.Akibat akibat = new Langsung.Akibat() {
        @Override
        public void tersentuh(final Map<String, Double> harga, final Map<String, double[]> ujung, final List<String> paus) {
            try {
                kerja.execute(new Runnable() {
                    @Override
                    public void run() { kerjakan(harga, ujung, paus); }
                });
            } catch (RuntimeException e) {
                // layanan sedang ditutup
            }
        }

        @Override
        public void harga(String n, double p) { if (kartu.contains(n)) harga.put(n, new double[]{p, System.currentTimeMillis() / 1000}); }
    };
    private final Ganda langsung = new Ganda(new Langsung(Langsung.BINANCE, akibat), new Langsung(Langsung.MEXC, akibat));

    /* ---------- kartu posisi di panel notifikasi ---------- */
    private final Map<String, double[]> harga = new ConcurrentHashMap<String, double[]>(); // {harga, detik diterima}
    private final Map<String, Kartu> tampil = new HashMap<String, Kartu>();
    private final ScheduledExecutorService detak = Executors.newSingleThreadScheduledExecutor();
    private volatile Set<String> kartu = new HashSet<String>();
    private volatile JSONObject posisi = new JSONObject();
    private volatile boolean layar = true;
    private final ConnectivityManager.NetworkCallback mataJaringan = new ConnectivityManager.NetworkCallback() {
        private Network lama;

        @Override
        public void onAvailable(Network n) {
            if (lama != null && !lama.equals(n)) langsung.segarkan();
            lama = n;
        }
    };
    private final BroadcastReceiver mataLayar = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            layar = Intent.ACTION_SCREEN_ON.equals(i.getAction());
            if (layar) langsung.denyut(); // selama HP tidur ping bisa tertahan, jadi langsung diperiksa
            rapatkan();
        }
    };

    /** Layanan harus jalan: pemantau menyala, atau ada kartu posisi yang tampil. */
    static boolean perlu(Context c, JSONObject atur) { return atur.optBoolean("aktif") || !Kartu.pair(atur, Simpan.objek(c, "sembunyi")).isEmpty(); }

    static void sembunyikan(Context c, String kunci) {
        if (kunci == null) return;
        try {
            Simpan.tulis(c, "sembunyi", Simpan.objek(c, "sembunyi").put(kunci, 1).toString());
        } catch (JSONException e) {
            return;
        }
        Notif.hapusKartu(c, kunci.split("/")[0]);
        Layanan l = ini;
        if (!perlu(c, Simpan.objek(c, "atur"))) { if (l != null) l.susunKartu(); hentikan(c); } else if (l != null) l.susunKartu();
    }

    /** Posisi atau pilihannya baru diubah di aplikasi. */
    static void segarkan() {
        Layanan l = ini;
        if (l != null) l.susunKartu();
    }

    /** Membaca ulang posisi yang perlu kartu, dan membuang ingatan "disembunyikan" untuk posisi yang sudah tidak ada. */
    private void susunKartu() {
        JSONObject atur = Simpan.objek(this, "atur"), s = Simpan.objek(this, "sembunyi"), pos = atur.optJSONObject("pos"), sisa = new JSONObject();
        if (pos == null) pos = new JSONObject();
        try {
            for (Iterator<?> i = pos.keys(); i.hasNext(); ) {
                String n = String.valueOf(i.next());
                JSONObject o = pos.optJSONObject(n);
                if (o != null && s.has(Kartu.kunci(n, o))) sisa.put(Kartu.kunci(n, o), 1);
            }
        } catch (JSONException e) {
            sisa = s;
        }
        if (sisa.length() != s.length()) Simpan.tulis(this, "sembunyi", sisa.toString());
        posisi = pos;
        kartu = new HashSet<String>(Kartu.pair(atur, sisa));
        rapatkan();
    }

    private void rapatkan() { langsung.tampilkan(layar ? kartu : new HashSet<String>()); }

    /** Tiap detik selama layar menyala: kartu yang angkanya berubah digambar ulang. Lebih sering dari ini ditahan Android. */
    private synchronized void gambarKartu() {
        Set<String> k = kartu;
        for (String n : new ArrayList<String>(tampil.keySet())) if (!k.contains(n)) { Notif.hapusKartu(this, n); tampil.remove(n); }
        if (!layar || !hidup) return;
        for (String n : k) {
            JSONObject o = posisi.optJSONObject(n);
            if (o == null) continue;
            double[] h = harga.get(n);
            Kartu b = Kartu.susun(n, o, h == null ? 0 : h[0], h == null ? 0 : (long) h[1], System.currentTimeMillis() / 1000);
            if (b.sama(tampil.get(n))) continue;
            tampil.put(n, b);
            Notif.kartu(this, n, b);
        }
    }

    /** Harga dari bursa untuk kartu yang belum punya atau yang sambungan langsungnya mati. */
    private void hargaKartu() {
        List<String> url = new ArrayList<String>(), nama = new ArrayList<String>();
        long kini = System.currentTimeMillis() / 1000;
        for (String n : kartu) {
            double[] h = harga.get(n);
            if (h == null || kini - h[1] > 30) { nama.add(n); url.add(Pantau.MEXC + "ticker?symbol=" + Pantau.mexc(n)); }
        }
        if (url.isEmpty()) return;
        Map<String, String> r = new Sumber(new Banyak()).ambil(url);
        for (int i = 0; i < url.size(); i++) try {
            double p = new JSONObject(r.get(url.get(i))).getJSONObject("data").getDouble("lastPrice");
            if (p > 0) harga.put(nama.get(i), new double[]{p, kini});
        } catch (Exception e) {
            // dicoba lagi pada pengecekan berikutnya
        }
    }

    /* ---------- kendali ---------- */
    static void mulai(Context c) {
        Intent i = new Intent(c, Layanan.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
            else c.startService(i);
        } catch (Exception e) { // Android sedang melarang memulai dari latar: coba lagi di alarm berikutnya
            jadwalkan(c);
        }
    }

    static void hentikan(Context c) {
        alarm(c).cancel(tandaAlarm(c));
        c.stopService(new Intent(c, Layanan.class));
    }

    private static AlarmManager alarm(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }

    private static PendingIntent tandaAlarm(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Penerima.class).setAction(Penerima.CEK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Putaran berikutnya: kelipatan 5 menit + 12 detik, jadi pukul xx:00:12 tepat setelah candle 1 jam tutup. */
    static void jadwalkan(Context c) {
        PowerManager p = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        long langkah = p.isDeviceIdleMode() && !p.isIgnoringBatteryOptimizations(c.getPackageName()) ? 900 : 300;
        long kini = System.currentTimeMillis() / 1000, t = ((kini - 10) / langkah + 1) * langkah + 12;
        try {
            alarm(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t * 1000, tandaAlarm(c));
        } catch (SecurityException e) { // izin alarm tepat waktu dicabut: pakai alarm biasa, bisa telat beberapa menit
            alarm(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t * 1000, tandaAlarm(c));
        }
    }

    /* ---------- siklus hidup ---------- */
    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        hidup = true;
        ini = this;
        Notif.siapkan(this);
        layar = ((PowerManager) getSystemService(Context.POWER_SERVICE)).isInteractive();
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        registerReceiver(mataLayar, f);
        try { // jaringan utama: pindah Wi-Fi ke data seluler atau sebaliknya
            ConnectivityManager.class.getMethod("registerDefaultNetworkCallback", ConnectivityManager.NetworkCallback.class).invoke(jaringan(), mataJaringan);
        } catch (Exception e) {
            // tanpa ini sambungan tetap pulih lewat denyut
        }
        detak.scheduleWithFixedDelay(new Runnable() {
            private int n;

            @Override
            public void run() {
                try {
                    if (layar && n++ % 10 == 0) hargaKartu();
                    langsung.denyut();
                    gambarKartu();
                } catch (RuntimeException e) {
                    // satu kartu gagal digambar tidak boleh menghentikan detak berikutnya
                }
            }
        }, 1, 1, TimeUnit.SECONDS);
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        JSONObject atur = Simpan.objek(this, "atur");
        Simpan.bahasa(this);
        startForeground(Notif.ID_TETAP, Notif.tetap(this, judul(atur), isi(Simpan.objek(this, "ingat"), Simpan.larik(this, "catatan"))));
        if (!perlu(this, atur)) {
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        susunKartu();
        jadwalkan(this);
        if (sibuk.compareAndSet(false, true)) {
            try {
                kerja.execute(new Runnable() {
                    @Override
                    public void run() {
                        do kerjakan(null, null, null); while (ulang.getAndSet(false));
                        sibuk.set(false);
                    }
                });
            } catch (RuntimeException e) {
                sibuk.set(false);
            }
        } else ulang.set(true); // pengaturan berubah di tengah putaran: ulangi dengan yang baru
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        hidup = false;
        ini = null;
        unregisterReceiver(mataLayar);
        try { jaringan().unregisterNetworkCallback(mataJaringan); } catch (RuntimeException e) { /* tidak sempat terdaftar */ }
        detak.shutdownNow();
        kartu = new HashSet<String>();
        gambarKartu();
        langsung.hentikan();
        diikuti = 0;
        kerja.shutdownNow();
        super.onDestroy();
    }

    /* ---------- satu putaran ---------- */
    /** harga null: putaran biasa. Selain itu putaran cepat dengan harga dari sambungan langsung. */
    private void kerjakan(Map<String, Double> harga, Map<String, double[]> ujung, List<String> paus) {
        if (harga == null) langsung.denyut();
        PowerManager.WakeLock w = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bedahpair:cek");
        w.acquire(harga == null ? 150000 : 30000);
        try {
            if (!Simpan.objek(this, "atur").optBoolean("aktif")) { hanyaKartu(); return; }
            JSONObject atur = Simpan.objek(this, "atur"), ingat = Simpan.objek(this, "ingat");
            Simpan gudang = new Simpan(this);
            Sumber.pulihkan(Simpan.objek(this, "sumber"));
            Pantau p = new Pantau(new Sumber(new Banyak()), gudang, atur, ingat, Simpan.larik(this, "catatan"));
            long kini = System.currentTimeMillis() / 1000;
            List<JSONObject> baru = harga == null ? p.jalankan(kini) : p.cepat(kini, harga, ujung, paus);
            if (harga == null) { ingat.put("gagal", p.gagal); Simpan.tulis(this, "sumber", Sumber.simpan()); }
            if (p.dipindai > 0) { ingat.put("dipindai", p.dipindai); gudang.rapikan(); }
            boolean ikut = hidup && ikuti(atur);
            if (ikut) langsung.pasang(p.pemicu(), new HashSet<String>(atur.optBoolean("paus", true) ? p.dipantau() : new ArrayList<String>()), harga == null); else langsung.hentikan();
            Simpan.tulis(this, "ingat", ingat.toString());
            JSONArray cat = new JSONArray(p.catatan);
            Simpan.tulis(this, "catatan", cat.toString());
            for (JSONObject o : baru) Notif.kirim(this, o, atur);
            diikuti = langsung.hidup();
            if (hidup) Notif.tetap(this, Notif.tetap(this, judul(atur), isi(ingat, cat)));
        } catch (Exception e) {
            Simpan.tulis(this, "galat", "{\"t\":" + System.currentTimeMillis() / 1000 + ",\"e\":" + JSONObject.quote(String.valueOf(e)) + "}");
        } finally {
            if (w.isHeld()) w.release();
        }
    }

    /** Pemantau mati tetapi ada posisi: cukup mengikuti harga pair yang ada kartunya. */
    private void hanyaKartu() {
        Map<String, double[]> m = new HashMap<String, double[]>();
        for (String n : kartu) m.put(n, new double[]{Double.NaN, Double.NaN, Double.NaN});
        if (hidup && ikuti(Simpan.objek(this, "atur"))) langsung.pasang(m, new HashSet<String>(), true); else langsung.hentikan();
        diikuti = langsung.hidup();
        rapatkan();
        if (hidup) Notif.tetap(this, Notif.tetap(this, judul(Simpan.objek(this, "atur")), t("Kartu posisi mengikuti harga")));
    }

    private ConnectivityManager jaringan() { return (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE); }

    /** Sambungan langsung: 2 selalu, 1 hanya saat tidak memakai kuota, 0 mati. */
    private boolean ikuti(JSONObject atur) {
        int m = atur.optInt("langsung", 2);
        return m == 2 || m == 1 && !((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered();
    }

    static String judul(JSONObject atur) {
        if (!atur.optBoolean("aktif")) return t("Memantau posisi kamu");
        JSONArray d = atur.optJSONArray("daftar");
        int n = d == null ? 0 : d.length(), r = atur.optInt("ramai", 60);
        return n > 0 && r > 0 ? t("Memantau {n} pair favorit dan {r} pair teramai", "n", n, "r", r) : n > 0 ? t("Memantau {n} pair favorit", "n", n) : r > 0 ? t("Memantau {r} pair teramai", "r", r) : t("Memantau posisi kamu");
    }

    static String isi(JSONObject ingat, JSONArray cat) {
        long cek = ingat.optLong("cek"), awal = System.currentTimeMillis() / 1000 - 86400;
        if (cek == 0) return t("Pengecekan pertama sedang berjalan");
        int e = 0, p = 0;
        for (int i = 0; i < cat.length(); i++) {
            JSONObject o = cat.optJSONObject(i);
            if (o == null || o.optLong("t") < awal) continue;
            if ("entry".equals(o.optString("j"))) e++;
            else if ("paus".equals(o.optString("j"))) p++;
        }
        return t("Dicek {j}. 24 jam ini: {e} sinyal entry, {p} whale alert", "j", Pantau.jam(cek), "e", e, "p", p);
    }

    /** Mengambil banyak alamat sekaligus, enam jalur bersamaan. */
    private static final class Banyak implements Pantau.Jaringan {
        @Override
        public Map<String, String> ambil(List<String> alamat) {
            Map<String, String> r = new HashMap<String, String>();
            ExecutorService k = Executors.newFixedThreadPool(Math.min(6, Math.max(1, alamat.size())));
            try {
                List<Callable<Jaring.Hasil>> tugas = new ArrayList<Callable<Jaring.Hasil>>();
                for (final String a : alamat) tugas.add(new Callable<Jaring.Hasil>() {
                    @Override
                    public Jaring.Hasil call() { return Jaring.ambil(a); }
                });
                List<Future<Jaring.Hasil>> h = k.invokeAll(tugas, 60, TimeUnit.SECONDS);
                for (int i = 0; i < h.size(); i++) {
                    if (h.get(i).isCancelled()) continue;
                    Jaring.Hasil x = h.get(i).get();
                    if (x.kode == 200) r.put(alamat.get(i), x.isi);
                }
            } catch (Exception e) {
                // yang tidak sempat dianggap gagal dan dicoba lagi di putaran berikutnya
            } finally {
                k.shutdownNow();
            }
            return r;
        }
    }
}
