"""Daftar pasar gabungan sepuluh bursa: Binance dulu, MEXC kedua."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..')
from ui import *
from playwright.sync_api import sync_playwright
n=[0,0]
def cek(a,b,x=''): n[0 if b else 1]+=1; print(('LULUS ' if b else 'GAGAL ')+a+('' if b else f'  -> {x}'))
SEMUA=['Binance','MEXC','Bybit','OKX','Bitget','Gate','KuCoin','HTX','BingX','Hyperliquid']
with sync_playwright() as p:
    b,g,err=buka(p,data(android=android())); g.wait_for_timeout(5500)
    o=g.evaluate("({n:BP.M.futures.a.length,k:BP.M.futures.n,b:BP.M.futures.bursa,h:BP.M.futures.a.reduce((o,r)=>(o[r.bursa]=(o[r.bursa]||0)+1,o),{})})"); cek('sepuluh bursa tergabung, Binance utama',o['b']=='Binance' and o['k']>=9,o); print('   ',o)
    cek('BTC dari Binance',g.evaluate("BP.M.futures.peta.BTCUSDT.bursa")=='Binance'); cek('koin yang tidak ada di Binance diambil MEXC',g.evaluate("BP.M.futures.a.some(r=>r.bursa==='MEXC')"))
    cek('koin tidak ganda',g.evaluate("(()=>{const s=BP.M.futures.a.map(r=>BPFeed.urai(r.base)[0]);return new Set(s).size===s.length})()"))
    cek('pilihan bursa',g.evaluate("[...document.querySelectorAll('#bursaDaftar option')].map(x=>x.value)")==['']+SEMUA); cek('baris tampil',g.evaluate("document.querySelectorAll('#daftar .brs').length")>10); g.screenshot(path='build/d1.png')
    h=g.inner_text('#daftar .brs .hg'); g.wait_for_timeout(300)
    cek('garis kecil terisi',g.evaluate("[...document.querySelectorAll('#daftar .percik path')].filter(x=>x.getAttribute('d')).length")>2)
    cek('langganan harga live Binance',any('@ticker' in json.dumps(w) for w in g.evaluate("window.__ws.map(w=>w.kirim)")))
    g.select_option('#bursaDaftar','OKX'); g.wait_for_timeout(900); cek('satu bursa: OKX',g.evaluate("[...document.querySelectorAll('#daftar .brs')].every(x=>x.dataset.bursa==='OKX')")); g.screenshot(path='build/d2.png')
    g.click('#daftar .brs >> nth=1'); g.wait_for_selector('#hasil:not([hidden])',timeout=15000); cek('membuka pair di bursa barisnya',g.evaluate('BP.A().bursa')=='OKX',g.evaluate('BP.A().bursa')); cek('tanpa galat '+str(err),not err); b.close()
    b,g,err=buka(p,data(android=android())); g.wait_for_timeout(3000); g.evaluate("BP.buka('BTCUSDT.P')"); g.wait_for_selector('#hasil:not([hidden])',timeout=15000); cek('analisa otomatis memakai Binance',g.evaluate('BP.A().bursa')=='Binance',g.evaluate('BP.A().bursa')); b.close()
    b,g,err=buka(p,data(android=android(),bursaMati=['Binance'])); g.wait_for_timeout(5000); cek('Binance mati: MEXC jadi utama',g.evaluate("BP.M.futures.bursa+BP.M.futures.peta.BTCUSDT.bursa")=='MEXCMEXC'); b.close()
    b,g,err=buka(p,data(android=android(),mati=True)); g.wait_for_timeout(4500); t=g.inner_text('#daftar'); cek('semua mati: sebabnya tertulis','Binance' in t and 'tidak tersambung' in t,t); g.screenshot(path='build/d3.png'); b.close()
    C={'b':'Binance','t':(NOW-3600)*1000,'a':[[x+'USDT',x,p1,.01,9e8,.0001,0] for x,p1 in [('BTC',48000),('ETH',1570),('SOL',60)]]}
    b,g,err=buka(p,data(android=android(),mati=True),store={'bp.daftar.futures':C}); g.wait_for_timeout(4500); t=g.inner_text('#L-pasar'); cek('daftar terakhir tampil dan ditandai','Harga lama' in t and 'BTC' in t,t); cek('harga lama tidak dipakai hitungan',g.evaluate("BP.hargaPair('BTCUSDT')") is None); g.screenshot(path='build/d4.png'); b.close()
print(n[0],'lulus,',n[1],'gagal'); sys.exit(n[1])
