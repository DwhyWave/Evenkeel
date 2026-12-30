package id.bedahpair.app;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Locale;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** Klien WebSocket kecil (RFC 6455): satu sambungan, pesan teks, tanpa pustaka tambahan. */
final class Kabel implements Runnable {
    interface Pendengar {
        void buka(Kabel k);
        void teks(Kabel k, String isi);
        void tutup(Kabel k, String sebab);
    }

    private static final int BATAS = 4 * 1024 * 1024, DIAM = 45000; // tanpa kabar selama ini berarti sambungannya mati
    private static final String GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11", B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    private final URI alamat;
    private final Pendengar p;
    private final SecureRandom acak = new SecureRandom();
    private volatile Socket s;
    private volatile OutputStream out;
    private volatile boolean berhenti;

    Kabel(String alamat, Pendengar p) {
        this.alamat = URI.create(alamat);
        this.p = p;
    }

    void mulai() {
        Thread t = new Thread(this, "kabel");
        t.setDaemon(true);
        t.start();
    }

    void hentikan() {
        berhenti = true;
        final Socket x = s;
        if (x == null) return;
        new Thread("tutup-kabel") { // menutup sambungan TLS mengirim data, dan itu dilarang di utas utama Android
            @Override
            public void run() { try { x.close(); } catch (Exception e) { /* memang mau ditutup */ } }
        }.start();
    }

    boolean kirim(String isi) {
        try {
            bingkai(1, isi.getBytes("UTF-8"));
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    @Override
    public void run() {
        String sebab = "selesai";
        try {
            sambung();
            baca();
        } catch (Exception e) {
            sebab = e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        } finally {
            Socket x = s;
            if (x != null) try { x.close(); } catch (Exception e) { /* sudah tertutup */ }
            out = null;
            if (!berhenti) p.tutup(this, sebab);
        }
    }

    private void sambung() throws Exception {
        boolean aman = "wss".equals(alamat.getScheme());
        String host = alamat.getHost(), jalur = alamat.getRawPath() + (alamat.getRawQuery() == null ? "" : "?" + alamat.getRawQuery());
        if (!aman && !"127.0.0.1".equals(host)) throw new IOException("hanya wss");
        int port = alamat.getPort() > 0 ? alamat.getPort() : aman ? 443 : 80;
        Socket dasar = new Socket();
        s = dasar;
        dasar.connect(new InetSocketAddress(host, port), 10000);
        dasar.setSoTimeout(DIAM);
        dasar.setTcpNoDelay(true);
        if (aman) {
            SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(dasar, host, port, true);
            s = t;
            t.setSoTimeout(DIAM);
            t.startHandshake();
            if (!HttpsURLConnection.getDefaultHostnameVerifier().verify(host, t.getSession())) throw new IOException("sertifikat bukan milik " + host);
        }
        byte[] k = new byte[16];
        acak.nextBytes(k);
        String kunci = b64(k);
        out = s.getOutputStream();
        out.write(("GET " + (jalur.length() == 0 ? "/" : jalur) + " HTTP/1.1\r\nHost: " + host + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: " + kunci + "\r\nSec-WebSocket-Version: 13\r\nUser-Agent: " + Jaring.AGEN + "\r\n\r\n").getBytes("US-ASCII"));
        out.flush();
        in = new DataInputStream(new BufferedInputStream(s.getInputStream(), 32768));
        String baris = baris(), cocok = null;
        if (!baris.contains(" 101")) throw new IOException(baris);
        for (String h = baris(); h.length() > 0; h = baris()) if (h.toLowerCase(Locale.US).startsWith("sec-websocket-accept:")) cocok = h.substring(21).trim();
        if (!b64(MessageDigest.getInstance("SHA-1").digest((kunci + GUID).getBytes("US-ASCII"))).equals(cocok)) throw new IOException("jabat tangan tidak cocok");
        p.buka(this);
    }

    private DataInputStream in;

    private String baris() throws IOException {
        StringBuilder b = new StringBuilder();
        int c;
        while ((c = in.read()) != '\n') {
            if (c < 0) throw new EOFException();
            if (c != '\r') b.append((char) c);
            if (b.length() > 8192) throw new IOException("kepala terlalu panjang");
        }
        return b.toString();
    }

    private void baca() throws IOException {
        ByteArrayOutputStream utuh = new ByteArrayOutputStream(4096);
        int jenis = 0;
        while (!berhenti) {
            int a = in.readUnsignedByte(), b = in.readUnsignedByte(), op = a & 15;
            long n = b & 127;
            if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong();
            if (n < 0 || n + utuh.size() > BATAS) throw new IOException("pesan terlalu besar");
            byte[] kedok = null;
            if ((b & 128) != 0) in.readFully(kedok = new byte[4]);
            byte[] isi = new byte[(int) n];
            in.readFully(isi);
            if (kedok != null) for (int i = 0; i < isi.length; i++) isi[i] ^= kedok[i & 3];
            if (op == 8) { bingkai(8, isi); throw new EOFException("ditutup bursa"); }
            if (op == 9) { bingkai(10, isi); continue; }
            if (op == 10) continue;
            if (op != 0) { jenis = op; utuh.reset(); }
            utuh.write(isi, 0, isi.length);
            if ((a & 128) != 0 && jenis == 1) { p.teks(this, utuh.toString("UTF-8")); utuh.reset(); }
        }
    }

    private void bingkai(int op, byte[] isi) throws IOException {
        OutputStream o = out;
        if (o == null) throw new IOException("belum tersambung");
        int n = isi.length;
        byte[] k = new byte[4];
        acak.nextBytes(k);
        ByteArrayOutputStream b = new ByteArrayOutputStream(n + 14);
        b.write(128 | op);
        if (n < 126) b.write(128 | n);
        else if (n < 65536) { b.write(128 | 126); b.write(n >> 8); b.write(n); }
        else { b.write(128 | 127); for (int i = 7; i >= 0; i--) b.write((int) ((long) n >> (8 * i))); }
        b.write(k, 0, 4);
        for (int i = 0; i < n; i++) b.write(isi[i] ^ k[i & 3]);
        synchronized (this) { o.write(b.toByteArray()); o.flush(); }
    }

    /** Base64 biasa. java.util.Base64 baru ada di Android 8, dan android.util.Base64 tidak ada di komputer penguji. */
    static String b64(byte[] a) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < a.length; i += 3) {
            int v = (a[i] & 255) << 16 | (i + 1 < a.length ? (a[i + 1] & 255) << 8 : 0) | (i + 2 < a.length ? a[i + 2] & 255 : 0);
            s.append(B64.charAt(v >> 18)).append(B64.charAt(v >> 12 & 63)).append(i + 1 < a.length ? B64.charAt(v >> 6 & 63) : '=').append(i + 2 < a.length ? B64.charAt(v & 63) : '=');
        }
        return s.toString();
    }
}
