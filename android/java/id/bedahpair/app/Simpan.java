package id.bedahpair.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;

/** Berkas milik aplikasi: pengaturan (atur), ingatan pemantau (ingat), kabar terkirim (catatan), dan candle. */
final class Simpan implements Pantau.Gudang {
    private static final Object KUNCI = new Object();
    private final File map;

    Simpan(Context c) {
        map = new File(c.getCacheDir(), "candle");
        map.mkdirs();
    }

    /** Kamus bahasa dari dalam APK. null untuk bahasa Indonesia atau kode yang tidak dikenal. */
    static String kamus(Context c, String kode) {
        if (!Bahasa.ADA.contains(kode) || kode.equals("id")) return null;
        try {
            InputStream in = c.getAssets().open("bahasa/" + kode + ".json");
            try {
                ByteArrayOutputStream o = new ByteArrayOutputStream(65536);
                byte[] b = new byte[16384];
                int n;
                while ((n = in.read(b)) > 0) o.write(b, 0, n);
                return o.toString("UTF-8");
            } finally {
                in.close();
            }
        } catch (IOException e) {
            return null;
        }
    }

    /** Menyiapkan bahasa untuk notifikasi: pilihan di aplikasi, atau bahasa HP kalau belum pernah dibuka. */
    static void bahasa(Context c) {
        String k = objek(c, "atur").optString("bhs");
        if (k.length() == 0) k = Bahasa.cocok(java.util.Locale.getDefault());
        if (!k.equals(Bahasa.kode())) Bahasa.pasang(k, kamus(c, k));
    }

    static JSONObject objek(Context c, String nama) {
        try {
            return new JSONObject(teks(c, nama));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static JSONArray larik(Context c, String nama) {
        try {
            return new JSONArray(teks(c, nama));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static String teks(Context c, String nama) {
        synchronized (KUNCI) {
            try {
                InputStream in = new FileInputStream(new File(c.getFilesDir(), nama + ".json"));
                try {
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    byte[] b = new byte[8192];
                    int n;
                    while ((n = in.read(b)) > 0) o.write(b, 0, n);
                    return o.toString("UTF-8");
                } finally {
                    in.close();
                }
            } catch (IOException e) {
                return "";
            }
        }
    }

    /** Ditulis ke berkas sementara dulu, supaya isinya tidak rusak kalau HP mati di tengah jalan. */
    static void tulis(Context c, String nama, String isi) {
        synchronized (KUNCI) {
            File s = new File(c.getFilesDir(), nama + ".tmp");
            try {
                FileOutputStream o = new FileOutputStream(s);
                try {
                    o.write(isi.getBytes("UTF-8"));
                } finally {
                    o.close();
                }
                s.renameTo(new File(c.getFilesDir(), nama + ".json"));
            } catch (IOException e) {
                s.delete();
            }
        }
    }

    @Override
    public Mesin.Deret baca(String kunci) {
        try {
            DataInputStream d = new DataInputStream(new BufferedInputStream(new FileInputStream(new File(map, nama(kunci))), 65536));
            try {
                int n = d.readInt();
                if (n < 0 || n > 5000) return null;
                Mesin.Deret r = new Mesin.Deret(n);
                for (int i = 0; i < n; i++) {
                    r.t[i] = d.readLong();
                    r.o[i] = d.readDouble();
                    r.h[i] = d.readDouble();
                    r.l[i] = d.readDouble();
                    r.c[i] = d.readDouble();
                    r.v[i] = d.readDouble();
                }
                return r;
            } finally {
                d.close();
            }
        } catch (IOException e) {
            return null;
        }
    }

    @Override
    public void tulis(String kunci, Mesin.Deret r) {
        File f = new File(map, nama(kunci));
        try {
            DataOutputStream d = new DataOutputStream(new BufferedOutputStream(new FileOutputStream(f), 65536));
            try {
                d.writeInt(r.n);
                for (int i = 0; i < r.n; i++) {
                    d.writeLong(r.t[i]);
                    d.writeDouble(r.o[i]);
                    d.writeDouble(r.h[i]);
                    d.writeDouble(r.l[i]);
                    d.writeDouble(r.c[i]);
                    d.writeDouble(r.v[i]);
                }
            } finally {
                d.close();
            }
        } catch (IOException e) {
            f.delete();
        }
    }

    /** Candle pair yang sudah tidak dipindai dibuang setelah tiga hari. */
    void rapikan() {
        File[] a = map.listFiles();
        long batas = System.currentTimeMillis() - 3 * 86400000L;
        if (a != null) for (File f : a) if (f.lastModified() < batas) f.delete();
    }

    private static String nama(String kunci) { return Integer.toHexString(kunci.hashCode()) + "_" + kunci.replaceAll("[^A-Za-z0-9]", "") + ".bin"; }
}
