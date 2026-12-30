package id.bedahpair.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;

import org.json.JSONException;
import org.json.JSONObject;

/** Dibangunkan oleh alarm tiap 5 menit, saat HP selesai menyala, dan setelah aplikasi diperbarui. */
public class Penerima extends BroadcastReceiver {
    static final String CEK = "id.bedahpair.CEK", MATI = "id.bedahpair.MATI", TUTUP = "id.bedahpair.TUTUP";

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        JSONObject atur = Simpan.objek(c, "atur");
        if (TUTUP.equals(a)) { // kartu satu posisi disembunyikan user
            Layanan.sembunyikan(c, i.getStringExtra("kunci"));
            return;
        }
        if (MATI.equals(a)) {
            try {
                atur.put(atur.optBoolean("aktif") ? "aktif" : "kartu", false); // tombol yang sama mematikan yang sedang jalan
            } catch (JSONException e) {
                return;
            }
            Simpan.tulis(c, "atur", atur.toString());
            if (Layanan.perlu(c, atur)) Layanan.mulai(c); else Layanan.hentikan(c);
            return;
        }
        if (!Layanan.perlu(c, atur)) return;
        // jaga HP tetap bangun sampai layanan mengambil alih
        PowerManager p = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        p.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bedahpair:bangun").acquire(15000);
        Layanan.mulai(c);
    }
}
