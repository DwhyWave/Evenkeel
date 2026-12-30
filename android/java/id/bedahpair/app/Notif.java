package id.bedahpair.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

import static id.bedahpair.app.Bahasa.t;

/** Semua notifikasi. Saluran dibuat lewat reflection karena baru ada di Android 8. */
final class Notif {
    static final int ID_TETAP = 1;
    private static final long[] GETAR = {0, 220, 120, 220, 120, 380};

    /** id, nama, keterangan, tingkat (1 diam sekali, 2 tanpa bunyi, 3 bunyi, 4 muncul di layar). Namanya mengikuti bahasa aplikasi. */
    private static String[][] saluran() {
        return new String[][]{
            {"pantau", t("Status pemantauan"), t("Tanda bahwa Evenkeel sedang memantau"), "1"},
            {"entry", t("Sinyal entry"), t("Harga masuk, stop, dan target"), "4"},
            {"alarm", t("Sinyal entry, bunyi alarm"), t("Sama seperti sinyal entry, tetapi berbunyi alarm walau HP senyap"), "4"},
            {"kelola", t("Geser stop dan keluar"), t("Lanjutan dari sinyal entry: kapan stop digeser dan kapan keluar"), "4"},
            {"zona2", t("Zona entry"), t("Harga masuk zona long atau short yang lolos saringan"), "4"},
            {"harga", t("Alarm harga"), t("Harga menyentuh angka yang kamu pasang"), "4"},
            {"paus", t("Whale alert"), t("Transaksi besar dan perubahan open interest"), "3"},
            {"posisi", t("Bahaya posisi"), t("Likuidasi, SL, TP, dan tren berbalik"), "4"},
            {"kartu", t("Kartu posisi"), t("Untung rugi dan jarak stop, ikut harga"), "2"},
            {"senyap", t("Kabar saat jam tenang"), t("Masuk tanpa bunyi"), "2"}};
    }

    private Notif() { }

    static void siapkan(Context c) {
        Simpan.bahasa(c);
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            Class<?> k = Class.forName("android.app.NotificationChannel");
            NotificationManager m = manajer(c);
            NotificationManager.class.getMethod("deleteNotificationChannel", String.class).invoke(m, "zona"); // tingkat saluran lama tidak bisa dinaikkan, jadi diganti zona2
            for (String[] s : saluran()) {
                Object x = k.getConstructor(String.class, CharSequence.class, int.class).newInstance(s[0], s[1], Integer.parseInt(s[3]));
                k.getMethod("setDescription", String.class).invoke(x, s[2]);
                k.getMethod("setShowBadge", boolean.class).invoke(x, !s[0].equals("pantau") && !s[0].equals("kartu"));
                if (s[3].equals("4")) {
                    k.getMethod("enableVibration", boolean.class).invoke(x, true);
                    k.getMethod("setVibrationPattern", long[].class).invoke(x, (Object) GETAR);
                }
                if (s[0].equals("alarm")) k.getMethod("setSound", Uri.class, AudioAttributes.class).invoke(x, bunyiAlarm(), atributAlarm());
                NotificationManager.class.getMethod("createNotificationChannel", k).invoke(m, x);
            }
        } catch (Exception e) {
            // tanpa saluran, Android 8 ke atas tidak menampilkan notifikasi; layar Sinyal tetap mencatat semuanya
        }
    }

    private static NotificationManager manajer(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }

    private static Uri bunyiAlarm() {
        Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        return u != null ? u : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
    }

    private static AudioAttributes atributAlarm() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    }

    /** Izin notifikasi. Sebelum Android 7 tidak bisa dimatikan per aplikasi, jadi dianggap boleh. */
    static boolean boleh(Context c) {
        try {
            return (Boolean) NotificationManager.class.getMethod("areNotificationsEnabled").invoke(manajer(c));
        } catch (Exception e) {
            return true;
        }
    }

    private static Notification.Builder dasar(Context c, String saluran) {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, saluran);
            } catch (Exception e) {
                return new Notification.Builder(c);
            }
        }
        Notification.Builder b = new Notification.Builder(c);
        boolean keras = saluran.equals("entry") || saluran.equals("kelola") || saluran.equals("alarm") || saluran.equals("posisi") || saluran.equals("zona2") || saluran.equals("harga");
        b.setPriority(saluran.equals("pantau") ? Notification.PRIORITY_MIN : keras ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
        if (saluran.equals("alarm")) b.setSound(bunyiAlarm(), atributAlarm());
        else if (!saluran.equals("pantau") && !saluran.equals("senyap") && !saluran.equals("kartu")) b.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION));
        if (keras) b.setVibrate(GETAR);
        return b;
    }

    private static PendingIntent buka(Context c, int kode, String pair, boolean sinyal) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.setAction("id.bedahpair.BUKA." + kode);
        if (pair != null) i.putExtra("pair", pair);
        if (sinyal) i.putExtra("sinyal", true);
        return PendingIntent.getActivity(c, kode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Notifikasi yang selalu ada selama pemantau menyala. */
    static Notification tetap(Context c, String judul, String isi) {
        PendingIntent mati = PendingIntent.getBroadcast(c, 2, new Intent(c, Penerima.class).setAction(Penerima.MATI), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return dasar(c, "pantau").setSmallIcon(R.drawable.ic_notif).setColor(0xFF0A78F0).setContentTitle(judul).setContentText(isi)
                .setContentIntent(buka(c, 1, null, true)).setOngoing(true).setShowWhen(false).setOnlyAlertOnce(true)
                .setGroup("tetap").addAction(R.drawable.ic_notif, t("Berhenti memantau"), mati).build();
    }

    static void tetap(Context c, Notification n) { manajer(c).notify(ID_TETAP, n); }

    /* ---------- kartu posisi ---------- */
    private static int idKartu(String pair) { return 0x4B000000 | pair.hashCode() & 0xFFFFFF; }

    static void kartu(Context c, String pair, Kartu k) {
        int id = idKartu(pair);
        PendingIntent tutup = PendingIntent.getBroadcast(c, id, new Intent(c, Penerima.class).setAction(Penerima.TUTUP).setData(Uri.parse("kartu:" + pair)).putExtra("kunci", k.kunci), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent buka = buka(c, id, pair, false);
        int warna = k.untung ? 0xFF12A36B : 0xFFE5484D;
        // di layar kunci yang isinya disembunyikan hanya nama pair yang tampak
        Notification polos = dasar(c, "kartu").setSmallIcon(R.drawable.ic_notif).setColor(warna).setContentTitle(t("Posisi {p}", "p", pair + ".P")).build();
        manajer(c).notify(id, dasar(c, "kartu").setSmallIcon(R.drawable.ic_notif).setLargeIcon(panah(k.untung)).setColor(warna).setContentTitle(k.judul).setContentText(k.ringkas)
                .setStyle(new Notification.BigTextStyle().bigText(k.isi)).setContentIntent(buka).setDeleteIntent(tutup).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false)
                .setGroup("posisi" + id).setSortKey(pair).setCategory(Notification.CATEGORY_STATUS).setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(polos)
                .addAction(R.drawable.ic_notif, t("Buka"), buka).addAction(R.drawable.ic_notif, t("Sembunyikan"), tutup).build());
    }

    static void hapusKartu(Context c, String pair) { manajer(c).cancel(idKartu(pair)); }

    private static final Bitmap[] PANAH = new Bitmap[2];

    /** Lingkaran hijau panah naik saat untung, merah panah turun saat rugi. */
    private static Bitmap panah(boolean naik) {
        int i = naik ? 1 : 0;
        if (PANAH[i] != null) return PANAH[i];
        Bitmap b = Bitmap.createBitmap(128, 128, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(b);
        Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
        q.setColor(naik ? 0xFF12A36B : 0xFFE5484D);
        g.drawCircle(64, 64, 64, q);
        if (!naik) g.rotate(180, 64, 64);
        q.setColor(0xFFFFFFFF);
        q.setStyle(Paint.Style.STROKE);
        q.setStrokeWidth(12);
        q.setStrokeCap(Paint.Cap.ROUND);
        q.setStrokeJoin(Paint.Join.ROUND);
        Path p = new Path();
        p.moveTo(64, 94);
        p.lineTo(64, 36);
        p.moveTo(38, 62);
        p.lineTo(64, 36);
        p.lineTo(90, 62);
        g.drawPath(p, q);
        return PANAH[i] = b;
    }

    static void kirim(Context c, JSONObject o, JSONObject atur) {
        String j = o.optString("j"), judul = o.optString("judul"), isi = o.optString("isi"), saluran = j;
        if (j.equals("entry") && atur.optBoolean("alarm")) saluran = "alarm";
        if (j.equals("zona")) saluran = "zona2";
        if (tenang(atur) && !(j.equals("posisi") && "bahaya".equals(o.optString("nada")))) saluran = "senyap";
        int sisi = o.optInt("s"), warna = j.equals("paus") ? 0xFF2F8FD8 : j.equals("zona") || j.equals("harga") ? 0xFFC98A00 : (j.equals("kelola") ? o.optDouble("hasil", 1) < 0 : sisi < 0) || "bahaya".equals(o.optString("nada")) ? 0xFFE5484D : 0xFF12A36B;
        Notification n = dasar(c, saluran).setSmallIcon(R.drawable.ic_notif).setColor(warna).setContentTitle(judul).setContentText(isi)
                .setStyle(new Notification.BigTextStyle().bigText(isi)).setContentIntent(buka(c, o.optInt("id"), o.optString("pair"), false))
                .setAutoCancel(true).setShowWhen(true).setWhen(o.optLong("t") * 1000).setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(j.equals("entry") || j.equals("harga") || j.equals("kelola") || j.equals("posisi") ? Notification.CATEGORY_ALARM : Notification.CATEGORY_STATUS).build();
        manajer(c).notify(o.optInt("id"), n);
    }

    /** Jam tenang ditulis [mulai, selesai], misalnya [23, 6]. */
    static boolean tenang(JSONObject atur) {
        JSONArray t = atur.optJSONArray("tenang");
        if (t == null || t.length() < 2) return false;
        int a = t.optInt(0), b = t.optInt(1), j = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return a != b && (a < b ? j >= a && j < b : j >= a || j < b);
    }
}
