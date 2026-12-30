package id.bedahpair.app;
import org.json.*; import java.io.*; import java.util.*;
/** Menjalankan pemantau 12 hari terakhir pada data tiruan yang sama, supaya layar Sinyal diuji dengan catatan sungguhan. */
public class DumpSinyal { public static void main(String[] z)throws Exception{ TimeZone.setDefault(TimeZone.getTimeZone("Asia/Jakarta"));long NOW=1798452727L;
  for(String n:"BTC ETH BNB XRP DOGE AVAX SOL ADA LINK DOT".split(" ")){BufferedReader b=new BufferedReader(new FileReader("/tmp/q_"+n+".txt"));UjiPantau.D.put(n+"USDT",new Mesin.Deret[]{UjiPantau.baca(b),UjiPantau.baca(b)});}
  UjiPantau.Bursa B=new UjiPantau.Bursa();JSONObject atur=new JSONObject().put("daftar",new JSONArray(Arrays.asList("BTCUSDT","SOLUSDT"))).put("ramai",30).put("minPaus",100000),ingat=new JSONObject();JSONArray cat=new JSONArray();Pantau P=null;
  long a=(NOW-12*86400)/300*300+12;for(long t=a;t<=NOW;t+=300){B.kini=t;B.paus=(t/300)%577==0?"BTCUSDT":null;if((t/300)%911==0)B.oi.put("XRPUSDT",3e6/B.harga("XRPUSDT")*1.4);else if((t/300)%911==40)B.oi.remove("XRPUSDT");P=new Pantau(B,UjiPantau.G,atur,ingat,cat);P.jalankan(t);cat=new JSONArray(P.catatan);ingat=new JSONObject(ingat.toString());}
  PrintWriter w=new PrintWriter("/tmp/catatan.json","UTF-8");w.print(new JSONObject().put("catatan",cat).put("ingat",ingat).toString());w.close();System.out.println(cat.length()+" catatan"); } }
