package id.bedahpair.app;
import org.json.*; import java.util.*;
public class UjiSumber {
  static int gagal=0; static void cek(String n,boolean b,Object x){System.out.println((b?"LULUS ":"GAGAL ")+n+(b?"":"  -> "+x));if(!b)gagal++;}
  static boolean bMati,mMati; static List<String> log=new ArrayList<String>();
  static String bin(String y,double p,long t){return "{\"symbol\":\""+y+"\",\"lastPrice\":\""+p+"\",\"quoteVolume\":\"5000000\",\"volume\":\"1000\",\"closeTime\":"+t+"}";}
  static String mex(String y,double p){return "{\"symbol\":\""+y+"\",\"lastPrice\":"+p+",\"amount24\":900000,\"volume24\":10,\"holdVol\":7}";}
  static Pantau.Jaringan N=new Pantau.Jaringan(){public Map<String,String> ambil(List<String> l){Map<String,String> r=new HashMap<String,String>();for(String u:l){log.add(u);String s=null;boolean b=u.startsWith(Sumber.FAPI);if(b?bMati:mMati)continue;
    long T=1798600000000L;
    if(u.endsWith("ticker/24hr"))s="["+bin("BTCUSDT",100,T)+","+bin("ETHUSDT",50,T)+","+bin("AAUSDT",2,T)+","+bin("TSLAUSDT",300,T)+","+bin("1000PEPEUSDT",.004,T)+","+bin("MATIUSDT",9,T-86400000L)+","+bin("BTCUSDT_270326",99,T)+","+bin("SAMAUSDT",5,T)+"]";
    else if(u.equals(Pantau.MEXC+"ticker"))s="{\"success\":true,\"data\":["+mex("BTC_USDT",100.1)+","+mex("ETH_USDT",50.01)+","+mex("AA_USDT",2)+","+mex("SAMA_USDT",.01)+","+mex("KECIL_USDT",3)+","+mex("TSLASTOCK_USDT",300)+"]}";
    else if(u.contains("ticker/price"))s="{\"symbol\":\"X\",\"price\":\"101.5\"}";
    else if(b&&u.contains("klines")){long a=Long.parseLong(u.replaceAll(".*startTime=(\\d+).*","$1")),e=Long.parseLong(u.replaceAll(".*endTime=(\\d+).*","$1"));JSONArray x=new JSONArray();try{for(long t=(a+3599999)/3600000*3600000;t<=e;t+=3600000)x.put(new JSONArray("["+t+",\"1.5\",\"3\",\"1\",\"2\",\"10\","+(t+1)+",\"20\",5,\"4\",\"9\",\"0\"]"));}catch(JSONException q){}s=x.toString();}
    else if(u.contains("kline/"))s="{\"success\":true,\"data\":{\"time\":[1],\"close\":[7]}}"; else if(u.contains("ticker?symbol="))s="{\"success\":true,\"data\":{\"lastPrice\":3.3}}";
    r.put(u,s);}return r;}};
  static JSONObject satu(String u)throws Exception{String s=new Sumber(N).ambil(Arrays.asList(u)).get(u);return s==null?null:new JSONObject(s);}
  static JSONObject baris(JSONObject d,String y)throws Exception{JSONArray a=d.getJSONArray("data");for(int i=0;i<a.length();i++)if(a.getJSONObject(i).getString("symbol").equals(y))return a.getJSONObject(i);return null;}
  public static void main(String[] z)throws Exception{ String T=Pantau.MEXC+"ticker";
    satu(T+"?symbol=BTC_USDT");cek("sebelum ada daftar: lewat MEXC",log.get(log.size()-1).startsWith(Pantau.MEXC),log);
    JSONObject d=satu(T);cek("harga dari Binance, open interest dari MEXC",baris(d,"BTC_USDT").getDouble("lastPrice")==100&&baris(d,"BTC_USDT").getInt("holdVol")==7,d);
    cek("nama sama, harga jauh: tetap MEXC",!Sumber.binance("SAMAUSDT")&&baris(d,"SAMA_USDT").getDouble("lastPrice")==.01,d);cek("kontrak tutup dan bertanggal dibuang",!Sumber.binance("MATIUSDT")&&!Sumber.binance("BTCUSDT_270326"),"");
    cek("pair khusus Binance punya harga tetapi tidak dipindai",baris(d,"1000PEPE_USDT").getDouble("lastPrice")==.004&&!baris(d,"1000PEPE_USDT").has("amount24")&&!baris(d,"TSLA_USDT").has("amount24"),d);cek("pair khusus MEXC tetap ada",baris(d,"KECIL_USDT")!=null&&!Sumber.binance("KECILUSDT"),d);
    log.clear();JSONObject k=satu(Pantau.MEXC+"kline/BTC_USDT?interval=Min60&start=1791000000&end=1798600000").getJSONObject("data");int n=k.getJSONArray("time").length();boolean urut=true;for(int i=1;i<n;i++)urut&=k.getJSONArray("time").getLong(i)-k.getJSONArray("time").getLong(i-1)==3600;
    cek("candle panjang dibagi dan tersambung tanpa celah: "+n+" dari "+log.size()+" permintaan",log.size()==2&&n==2112&&urut,log);cek("bentuk candle",k.getJSONArray("open").getDouble(0)==1.5&&k.getJSONArray("high").getDouble(0)==3&&k.getJSONArray("low").getDouble(0)==1&&k.getJSONArray("close").getDouble(0)==2&&k.getJSONArray("vol").getDouble(0)==10&&k.getJSONArray("amount").getDouble(0)==20,k.toString().length());
    cek("pair khusus MEXC lewat MEXC",satu(Pantau.MEXC+"kline/KECIL_USDT?interval=Min60&start=1&end=9").getJSONObject("data").getJSONArray("close").getInt(0)==7,"");cek("simpanan candle dipisah per bursa",Sumber.kunci("Min60","BTCUSDT").equals("BMin60BTCUSDT")&&Sumber.kunci("Min60","KECILUSDT").equals("Min60KECILUSDT"),"");
    cek("harga satu pair",satu(T+"?symbol=BTC_USDT").getJSONObject("data").getDouble("lastPrice")==101.5,"");
    String s=Sumber.simpan();Sumber.lupakan();cek("lupa",!Sumber.binance("BTCUSDT"),"");Sumber.pulihkan(new JSONObject(s));cek("ingat setelah layanan dimulai ulang",Sumber.binance("BTCUSDT")&&!Sumber.binance("SAMAUSDT"),s);
    bMati=true;cek("Binance mati sesaat: harga dari MEXC",satu(T+"?symbol=BTC_USDT").getJSONObject("data").getDouble("lastPrice")==3.3,"");cek("Binance mati sesaat: candle ditunda, tidak dicampur",satu(Pantau.MEXC+"kline/BTC_USDT?interval=Min60&start=1791000000&end=1791009000")==null,"");
    satu(T);cek("gagal sekali: belum pindah",Sumber.binance("BTCUSDT"),"");satu(T);cek("gagal dua kali: pindah ke MEXC",!Sumber.binance("BTCUSDT"),"");
    mMati=true;cek("dua-duanya mati: kosong tanpa galat",satu(T)==null,"");bMati=false;d=satu(T);cek("MEXC mati: Binance saja, saham tidak dipindai",Sumber.binance("BTCUSDT")&&baris(d,"BTC_USDT").has("amount24")&&!baris(d,"TSLA_USDT").has("amount24"),d);
    // sambungan langsung bentuk Binance
    UjiLangsung.Server L=new UjiLangsung.Server();final Map<String,Double> h=new java.util.concurrent.ConcurrentHashMap<String,Double>();final java.util.concurrent.BlockingQueue<Map<String,double[]>> kena=new java.util.concurrent.LinkedBlockingQueue<Map<String,double[]>>();
    Langsung g=new Langsung("ws://127.0.0.1:"+L.ss.getLocalPort()+"/binance",new Langsung.Akibat(){public void tersentuh(Map<String,Double> a,Map<String,double[]> u,List<String> p){kena.add(u);}public void harga(String p,double x){h.put(p,x);}});
    Map<String,double[]> m=new HashMap<String,double[]>();for(int i=0;i<30;i++)m.put("K"+i+"USDT",new double[]{Double.NaN,Double.NaN,1});m.put("SOLUSDT",new double[]{98,Double.NaN,2});g.pasang(m,new HashSet<String>(),true);String q=L.tunggu("SUBSCRIBE");
    cek("31 pair dalam satu pesan",q!=null&&new JSONObject(q).getJSONArray("params").length()==31&&q.contains("solusdt@ticker"),q);Thread.sleep(200);cek("tidak ada pesan lain",L.masuk.isEmpty(),L.masuk);
    L.teks("{\"result\":null,\"id\":1}");L.teks("{\"e\":\"24hrTicker\",\"s\":\"SOLUSDT\",\"c\":\"98.4\",\"q\":\"1000000\"}");q=L.tunggu("kline_1m");cek("dekat pemicu: candle 1 menit",q!=null&&q.contains("solusdt@kline_1m")&&h.get("SOLUSDT")==98.4,q);
    L.teks("{\"e\":\"kline\",\"s\":\"SOLUSDT\",\"k\":{\"t\":60000,\"c\":\"98.3\",\"h\":\"99\",\"l\":\"98.2\"}}");L.teks("{\"e\":\"kline\",\"s\":\"SOLUSDT\",\"k\":{\"t\":60000,\"c\":\"98.3\",\"h\":\"99\",\"l\":\"97.9\"}}");Map<String,double[]> u=kena.poll(2,java.util.concurrent.TimeUnit.SECONDS);cek("sumbu menyentuh pemicu",u!=null&&u.get("SOLUSDT")[0]==97.9,u);
    g.denyut(System.currentTimeMillis()+16000);cek("denyut",L.tunggu("LIST_SUBSCRIPTIONS")!=null,"");g.hentikan();
    System.out.println("SELESAI, gagal: "+gagal);System.exit(gagal);
  }}
