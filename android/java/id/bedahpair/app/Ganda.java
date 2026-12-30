package id.bedahpair.app;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** Dua sambungan langsung: Binance untuk pair yang ada di sana, MEXC untuk sisanya. */
final class Ganda {
    private final Langsung binance, mexc;

    Ganda(Langsung binance, Langsung mexc) {
        this.binance = binance;
        this.mexc = mexc;
    }

    int hidup() { return binance.hidup() + mexc.hidup(); }

    void pasang(Map<String, double[]> pemicu, Set<String> paus, boolean penuh) {
        Map<String, double[]> b = new HashMap<String, double[]>(), m = new HashMap<String, double[]>();
        for (Map.Entry<String, double[]> e : pemicu.entrySet()) (Sumber.binance(e.getKey()) ? b : m).put(e.getKey(), e.getValue());
        binance.pasang(b, paus, penuh);
        mexc.pasang(m, paus, penuh);
    }

    void tampilkan(Set<String> n) { binance.tampilkan(new HashSet<String>(n)); mexc.tampilkan(new HashSet<String>(n)); }
    void denyut() { binance.denyut(); mexc.denyut(); }
    void segarkan() { binance.segarkan(); mexc.segarkan(); }
    void hentikan() { binance.hentikan(); mexc.hentikan(); }
}
