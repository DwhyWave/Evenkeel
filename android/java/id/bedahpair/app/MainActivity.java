package id.bedahpair.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Satu layar WebView. Halamannya ada di dalam APK; jaringan lewat {@link Jaring}. */
public class MainActivity extends Activity {
    // Domain cadangan resmi Android untuk isi aplikasi, tidak pernah dibuka lewat internet.
    private static final String TUAN = "appassets.androidplatform.net";
    // Logo koin, dari data kontrak MEXC. Satu-satunya isi yang boleh dimuat halaman dari luar.
    private static final List<String> KOMUNITAS = Arrays.asList("evenkeel-2d50f-default-rtdb.asia-southeast1.firebasedatabase.app", "identitytoolkit.googleapis.com", "securetoken.googleapis.com");
    private static final String LOGO = "public.mocortech.com";

    private final ExecutorService kerja = Executors.newFixedThreadPool(10);
    private final Handler ui = new Handler(Looper.getMainLooper());
    private static final String IZIN_NOTIF = "android.permission.POST_NOTIFICATIONS";
    private WebView web;
    private ImageView pembuka; // ikon di tengah layar sampai halaman tergambar
    private boolean sudahMinta;

    @Override
    protected void onCreate(Bundle simpanan) {
        super.onCreate(simpanan);
        boolean gelap = getSharedPreferences("tampilan", MODE_PRIVATE).getBoolean("gelap", true);
        warnai(gelap);
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // WebView dimatikan atau sedang diperbarui
            TextView t = new TextView(this);
            t.setText(R.string.tanpa_webview);
            t.setTextSize(17);
            t.setTextColor(gelap ? Color.WHITE : Color.BLACK);
            t.setGravity(Gravity.CENTER);
            t.setPadding(64, 64, 64, 64);
            setContentView(t);
            return;
        }
        web.setBackgroundColor(latar(gelap));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        s.setTextZoom(Math.min(s.getTextZoom(), 120)); // ikut ukuran huruf HP, dibatasi supaya angka tidak terpotong
        web.addJavascriptInterface(new Jembatan(), "Android");
        web.setWebViewClient(new Klien());
        FrameLayout wadah = new FrameLayout(this);
        wadah.setBackgroundColor(latar(gelap));
        wadah.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (simpanan == null) {
            int d = Math.round(getResources().getDisplayMetrics().density * 250);
            pembuka = new ImageView(this);
            pembuka.setImageResource(R.mipmap.ic_launcher_foreground);
            wadah.addView(pembuka, new FrameLayout.LayoutParams(d, d, Gravity.CENTER));
        }
        setContentView(wadah);
        Notif.siapkan(this); // sekaligus menyiapkan bahasa
        String p = pairDari(getIntent());
        String m = masukDari(getIntent());
        web.loadUrl("https://" + TUAN + "/index.html" + (m != null ? "#masuk=" + m : p != null ? "#buka=" + Uri.encode(p) : dariSinyal(getIntent()) ? "#sinyal" : simpanan != null ? "#pulih" : ""));
        if (Layanan.perlu(this, Simpan.objek(this, "atur")) && !Layanan.hidup) Layanan.mulai(this); // hidupkan lagi kalau sempat dimatikan sistem
    }

    private static int latar(boolean gelap) { return gelap ? Color.BLACK : Color.WHITE; }

    /** Bilah jam di atas dan tombol di bawah ikut tema: hitam dengan ikon terang, atau putih dengan ikon gelap. */
    private void warnai(boolean gelap) {
        Window w = getWindow();
        int l = latar(gelap), f = 0;
        w.setBackgroundDrawable(new ColorDrawable(l));
        w.setStatusBarColor(l);
        if (!gelap) {
            f = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) f |= 0x00000010; // SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        }
        w.setNavigationBarColor(!gelap && Build.VERSION.SDK_INT < 26 ? Color.BLACK : l); // Android 7 ke bawah tidak punya tombol gelap
        w.getDecorView().setSystemUiVisibility(f);
    }

    /** Pair dari notifikasi yang diketuk. Diabaikan kalau aplikasi dibuka lagi dari daftar aplikasi terakhir. */
    private static String pairDari(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String p = i.getStringExtra("pair");
        return p == null || p.length() > 40 ? null : p + ".P";
    }

    /** Sesi login yang dikembalikan browser, "tanda/isi". Isinya terenkripsi dan hanya bisa dibuka halaman yang memintanya. */
    private static String masukDari(Intent i) {
        Uri u = i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getData();
        if (u == null || !"evenkeel".equals(u.getScheme()) || !"signin".equals(u.getHost())) return null;
        String s = u.getQueryParameter("s"), d = u.getQueryParameter("d");
        return s == null || d == null || !s.matches("[\\w-]{16,64}") || !d.matches("[\\w-]{40,8000}") ? null : s + "/" + d;
    }

    private static boolean dariSinyal(Intent i) {
        return i != null && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0 && i.getBooleanExtra("sinyal", false);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String p = pairDari(i), m = masukDari(i);
        if (m != null) jalankan("window.BPmasuk&&BPmasuk('" + m.replace("/", "','") + "')");
        else if (p != null) jalankan("window.BPbuka&&BPbuka(" + JSONObject.quote(p) + ")");
        else if (dariSinyal(i)) jalankan("window.BPtab&&BPtab('sinyal')");
    }

    @Override
    public void onRequestPermissionsResult(int kode, String[] izin, int[] hasil) {
        jalankan("window.BPizin&&BPizin()");
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        jalankan("window.BPtemaHp&&BPtemaHp()");
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (web != null) {
            web.onResume();
            jalankan("window.BPizin&&BPizin()"); // izin bisa saja baru diubah di Setelan
        }
    }

    @Override
    protected void onStop() {
        if (web != null) web.onPause();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        kerja.shutdownNow();
        if (web != null) {
            WebView w = web;
            web = null;
            if (w.getParent() != null) ((ViewGroup) w.getParent()).removeView(w);
            w.destroy();
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.BPkembali?BPkembali():false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) moveTaskToBack(true); // tetap hidup, jadi cepat saat bolak-balik ke aplikasi bursa
            }
        });
    }

    private void jalankan(final String js) {
        ui.post(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(js, null);
            }
        });
    }

    /** Dipanggil dari halaman sebagai window.Android. */
    private final class Jembatan {
        @JavascriptInterface
        public void ambil(final int id, final String alamat) {
            try {
                kerja.execute(new Runnable() {
                    @Override
                    public void run() {
                        Jaring.Hasil h = Jaring.ambil(alamat);
                        jalankan("BPnet(" + id + "," + h.kode + "," + JSONObject.quote(h.isi) + ")");
                    }
                });
            } catch (RuntimeException e) { // aplikasi sedang ditutup
                jalankan("BPnet(" + id + ",0,'tutup')");
            }
        }

        @JavascriptInterface
        public void salin(final String teks) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    ClipboardManager m = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (m != null) m.setPrimaryClip(ClipData.newPlainText("Evenkeel", teks));
                }
            });
        }

        @JavascriptInterface
        public void bagikan(final String teks) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, teks);
                    startActivity(Intent.createChooser(i, Bahasa.t("Bagikan analisa")));
                }
            });
        }

        /** Terjemahan untuk halaman. Kosong berarti bahasa Indonesia. */
        @JavascriptInterface
        public String kamus(String kode) {
            String s = Simpan.kamus(MainActivity.this, kode);
            return s == null ? "" : s;
        }

        /** Halaman sudah tergambar: pembuka bawaan boleh hilang. */
        @JavascriptInterface
        public void siap() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    if (pembuka != null && pembuka.getParent() != null) ((ViewGroup) pembuka.getParent()).removeView(pembuka);
                    pembuka = null;
                }
            });
        }

        /** Keadaan pemantau dan semua kabar yang pernah dikirim. */
        @JavascriptInterface
        public String pantauBaca() {
            Context c = MainActivity.this;
            JSONObject o = new JSONObject(), ingat = Simpan.objek(c, "ingat");
            try {
                o.put("atur", Simpan.objek(c, "atur"));
                o.put("cek", ingat.optLong("cek"));
                o.put("gagal", ingat.optInt("gagal"));
                o.put("jalan", Layanan.hidup);
                o.put("notif", Notif.boleh(c));
                o.put("baterai", ((PowerManager) getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName()));
                o.put("merek", Build.MANUFACTURER);
                o.put("catatan", Simpan.larik(c, "catatan"));
                o.put("langsung", Layanan.diikuti);
                o.put("bunyi", Pantau.anak(ingat, "bunyi"));
                o.put("dekat", Pantau.layak(ingat, System.currentTimeMillis() / 1000));
            } catch (JSONException e) {
                return "{}";
            }
            return o.toString();
        }

        /** Menyimpan pengaturan pemantau. cekSekarang: langsung jalankan satu putaran. */
        @JavascriptInterface
        public void pantauAtur(String json, boolean cekSekarang) {
            final JSONObject o;
            try {
                o = new JSONObject(json);
            } catch (JSONException e) {
                return;
            }
            Simpan.tulis(MainActivity.this, "atur", o.toString());
            if (!o.optString("bhs", Bahasa.kode()).equals(Bahasa.kode())) Notif.siapkan(MainActivity.this); // bahasa berganti: nama saluran notifikasi ikut
            Layanan.segarkan();
            if (!Layanan.perlu(MainActivity.this, o)) Layanan.hentikan(MainActivity.this);
            else if (cekSekarang || !Layanan.hidup || !o.optBoolean("aktif")) Layanan.mulai(MainActivity.this);
        }

        @JavascriptInterface
        public void hapusCatatan() { Simpan.tulis(MainActivity.this, "catatan", new JSONArray().toString()); }

        /** Membuka permintaan izin: notif, baterai, atau halaman setelan aplikasi. */
        @JavascriptInterface
        public void izin(final String jenis) {
            ui.post(new Runnable() {
                @Override
                @SuppressLint("BatteryLife")
                public void run() {
                    Uri paket = Uri.parse("package:" + getPackageName());
                    try {
                        if (jenis.equals("notif") && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(IZIN_NOTIF) != 0 && !sudahMinta) {
                            sudahMinta = true; // kalau pernah ditolak dua kali Android tidak menampilkan apa pun, jadi berikutnya buka Setelan
                            requestPermissions(new String[]{IZIN_NOTIF}, 7);
                        } else if (jenis.equals("notif")) {
                            Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS");
                            i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                            i.putExtra("app_package", getPackageName());
                            i.putExtra("app_uid", getApplicationInfo().uid);
                            startActivity(i);
                        } else if (jenis.equals("baterai")) {
                            startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, paket));
                        } else {
                            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket));
                        }
                    } catch (RuntimeException e) { // halaman itu tidak ada di HP ini
                        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket));
                    }
                }
            });
        }

        /** Contoh notifikasi, supaya bunyi dan izinnya bisa dicoba. */
        @JavascriptInterface
        public void cobaNotif(String jenis, String judul, String isi) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", jenis.equals("paus") ? 11 : 10).put("t", System.currentTimeMillis() / 1000).put("j", jenis).put("s", 1).put("pair", "BTCUSDT").put("judul", judul).put("isi", isi);
                JSONObject atur = Simpan.objek(MainActivity.this, "atur");
                atur.remove("tenang");
                Notif.siapkan(MainActivity.this);
                Notif.kirim(MainActivity.this, o, atur);
            } catch (JSONException e) {
                // tidak mungkin terjadi dengan isi di atas
            }
        }

        /** Tema gelap di setelan HP, untuk pilihan "Ikuti HP". */
        @JavascriptInterface
        public boolean hpGelap() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }

        /** Tema halaman berganti: samakan bilah sistem, dan ingat untuk pembukaan berikutnya. */
        @JavascriptInterface
        public void tema(final boolean gelap) {
            getSharedPreferences("tampilan", MODE_PRIVATE).edit().putBoolean("gelap", gelap).apply();
            ui.post(new Runnable() {
                @Override
                public void run() {
                    warnai(gelap);
                    if (web != null) web.setBackgroundColor(latar(gelap));
                }
            });
        }

        /** Layar tidak mati selama grafik dibuka penuh. */
        @JavascriptInterface
        public void terjaga(final boolean ya) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    if (ya) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }
    }

    private final class Klien extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (TUAN.equals(u.getHost()) && "/index.html".equals(u.getPath())) {
                try {
                    return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                } catch (IOException e) {
                    return kosong();
                }
            }
            if (LOGO.equals(u.getHost()) && "https".equals(u.getScheme()) && String.valueOf(u.getPath()).startsWith("/coin/")) return null; // biarkan WebView memuatnya, lengkap dengan simpanannya
            if ("https".equals(u.getScheme()) && KOMUNITAS.contains(String.valueOf(u.getHost())) || "https".equals(u.getScheme()) && String.valueOf(u.getHost()).endsWith(".googleusercontent.com")) return null; // login, komunitas, foto profil
            return kosong(); // selain itu halaman tidak boleh memuat apa pun dari luar
        }

        private WebResourceResponse kosong() {
            return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, String alamat) {
            Uri u = Uri.parse(alamat);
            if (TUAN.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) { // tautan TradingView di pojok grafik
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (RuntimeException e) {
                    // tidak ada browser
                }
            }
            return true;
        }

        /** Android 8 ke atas: kalau proses halaman mati karena memori habis, buka ulang alih-alih ikut mati. */
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
            v.destroy();
            web = null;
            recreate();
            return true;
        }
    }
}
