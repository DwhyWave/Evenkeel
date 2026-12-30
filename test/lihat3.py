import sys; sys.path.insert(0,'test'); from ui import *
from PIL import Image
def susun(fs,out):
    im=[Image.open(f) for f in fs]; H=max(i.size[1] for i in im); W=Image.new('RGB',(sum(i.size[0]+16 for i in im),H),(70,70,70)); x=0
    for i in im: W.paste(i,(x,0)); x+=i.size[0]+16
    W.save(out)
def kali(d,f,dp): 
    for k in 'ohlc': 
        d['h1'][k]=[round(x*f,dp) for x in d['h1'][k]]; d['d1'][k]=[round(x*f,dp) for x in d['d1'][k]]
    return d
def fut(name,sim,dec,f=1,skip=0,cs=1,fund=0.0001,mmr=0.01):
    src,_=geser(name,skip=skip); src=kali(src,f,dec); p=src['h1']['c'][-1]; q=src['h1']; hi=max(q['h'][-24:]); lo=min(q['l'][-24:])
    return pasar(src,{"symbol":sim,"lastPrice":p,"amount24":2.1e6,"holdVol":2e6/p/cs,"lower24Price":lo,"high24Price":hi,"indexPrice":p*1.0004,"fairPrice":p,"fundingRate":fund,"riseFallRatesOfTimezone":[p/q['c'][-25]-1,0,0]},{"contractSize":cs,"priceScale":dec,"maintenanceMarginRate":mmr,"maxLeverage":20 if dec>4 else 200,"takerFeeRate":0.0002}),p,q['t'][-1]
D={'fut':{},'spot':{}}
info={}
for nm,sim,dec,f,skip,cs in [('XRPUSD','PYBOBO_USDT',7,0.0028,300,10000),('BTCUSD','BTC_USDT',1,6.7,900,0.0001),('EOSUSD','EOS_USDT',4,1,5200,1),('LTCUSD','LTC_USDT',2,1,3100,0.1)]:
    D['fut'][sim],info[sim],t=fut(nm,sim,dec,f,skip,cs,mmr=0.015 if 'PYB' in sim else 0.004)
e=D['fut']['EOS_USDT']; D['spot']['EOSUSDT']=dict(e,ticker={"symbol":"EOSUSDT","lastPrice":str(info['EOS_USDT']),"priceChangePercent":"-0.0312","highPrice":str(e['ticker']['high24Price']),"lowPrice":str(e['ticker']['lower24Price']),"quoteVolume":"812000"})
if __name__=='__main__':
    with sync_playwright() as p:
        fs=[]
        for sim,q in [('PYBOBO','PYBOBOUSDT.P'),('BTC','btcusdt.p'),('EOS','EOSUSDT'),('LTC','LTCUSDT.P')]:
            b,g,err=buka(p,D); cari(g,q)
            if sim=='EOS': g.click('[data-pasar=spot]'); g.wait_for_timeout(900)
            g.wait_for_timeout(500); g.screenshot(path=f'/tmp/{sim}.png',full_page=True); r=g.evaluate("(()=>{var a=BPuji.A();return {arah:a.r.arah.skor,nada:a.put.nada,judul:a.put.judul,isi:a.put.isi,sk:a.r.skenario.map(s=>s.jenis+s.sisi+' '+s.entry.toFixed(a.dec)+' '+s.stop.toFixed(a.dec)),aktif:a.r.aktif.length,hari:a.hari,harga:a.harga,rekam:document.querySelector('#rencana dl').innerText.split('Rekam jejak')[1]}})()")
            print(sim,r,'lebar',g.evaluate("document.documentElement.scrollWidth"),err); fs.append(f'/tmp/{sim}.png'); b.close()
        for f in fs:
            im=Image.open(f); im.crop((0,0,im.size[0],3300)).save(f)
        susun(fs,'/tmp/c3.png')
