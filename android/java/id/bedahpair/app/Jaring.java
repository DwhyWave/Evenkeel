package id.bedahpair.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** Permintaan GET ke data publik bursa. Hanya alamat di daftar BOLEH yang dilayani. */
final class Jaring {
    static final Set<String> BOLEH = new HashSet<String>(Arrays.asList(
            "api.mexc.com", "api.bitget.com", "fapi.binance.com", "data-api.binance.vision", "api.bybit.com", "www.okx.com", "api.gateio.ws",
            "api-futures.kucoin.com", "api.kucoin.com", "api.hbdm.com", "open-api.bingx.com",
            "api.coingecko.com", "api.alternative.me")); // kap pasar, dan indeks takut dan serakah
    static final String AGEN = "Evenkeel/2.4 (Android)";
    private static final int BATAS = 8 * 1024 * 1024;

    static final class Hasil {
        final int kode; // kode HTTP, atau 0 kalau tidak tersambung
        final String isi;
        Hasil(int kode, String isi) { this.kode = kode; this.isi = isi; }
    }

    private Jaring() { }

    static boolean diizinkan(URL u) {
        return "https".equals(u.getProtocol()) && BOLEH.contains(u.getHost()) && (u.getPort() == -1 || u.getPort() == 443);
    }

    static Hasil ambil(String alamat) {
        try {
            URL u = new URL(alamat);
            if (!diizinkan(u)) return new Hasil(0, "alamat tidak diizinkan");
            return baca((HttpURLConnection) u.openConnection());
        } catch (Exception e) {
            return new Hasil(0, e.getClass().getSimpleName());
        }
    }

    static Hasil baca(HttpURLConnection c) {
        boolean beres = false;
        try {
            c.setConnectTimeout(8000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("User-Agent", AGEN);
            int kode = c.getResponseCode();
            InputStream in = kode >= 400 ? c.getErrorStream() : c.getInputStream();
            String isi = in == null ? "" : semua(in);
            beres = true;
            return new Hasil(kode, isi);
        } catch (Exception e) {
            return new Hasil(0, e.getClass().getSimpleName());
        } finally {
            if (!beres) c.disconnect(); // koneksi yang sehat dibiarkan supaya bisa dipakai lagi
        }
    }

    private static String semua(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(32768);
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) {
                out.write(b, 0, n);
                if (out.size() > BATAS) throw new IOException("terlalu besar");
            }
            return out.toString("UTF-8");
        } finally {
            in.close();
        }
    }
}
