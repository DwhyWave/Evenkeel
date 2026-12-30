# hitung ulang indikator dengan kode lain (pandas) lalu bandingkan dengan mesin aplikasi
import json,subprocess,numpy as np,pandas as pd
def sma_seed(s,n,a,start=0):
    o=np.full(len(s),np.nan); p=np.mean(s[start:start+n]); o[start+n-1]=p
    for i in range(start+n,len(s)): p=a*s[i]+(1-a)*p; o[i]=p
    return o
for nm in ('MAGMA','BTCUSD'):
    d=json.load(open(f'/home/claude/work/real/{nm}.json'))['h1']; d={k:v[:3000] for k,v in d.items()}
    js=json.loads(subprocess.check_output(['node','-e',"const E=require('./src/engine.js');const s=JSON.parse(require('fs').readFileSync(0));const i=E.indikator(s);console.log(JSON.stringify({ema20:i.ema20,ema50:i.ema50,rsi:i.rsi,atr:i.atr,hist:i.macd.hist,adx:i.adx.adx,bu:i.bb.up,vw:E.vwapFrom(i,50,150)}))"],input=json.dumps(d).encode()))
    f=pd.DataFrame(d); c=f.c.values; pc=f.c.shift(); dl=f.c.diff()
    tr=pd.concat([f.h-f.l,(f.h-pc).abs(),(f.l-pc).abs()],axis=1).max(axis=1).values
    up=f.h.diff(); dn=-f.l.diff(); pdm=np.where((up>dn)&(up>0),up,0.); mdm=np.where((dn>up)&(dn>0),dn,0.)
    au=sma_seed(dl.clip(lower=0).fillna(0).values,14,1/14,1); ad=sma_seed((-dl.clip(upper=0)).fillna(0).values,14,1/14,1)
    T=sma_seed(tr,14,1/14,1); pdi=100*sma_seed(pdm,14,1/14,1)/T; mdi=100*sma_seed(mdm,14,1/14,1)/T; dx=100*np.abs(pdi-mdi)/(pdi+mdi)
    ln=sma_seed(c,12,2/13)-sma_seed(c,26,2/27); tp=(f.h+f.l+f.c)/3
    P=dict(ema20=sma_seed(c,20,2/21),ema50=sma_seed(c,50,2/51),rsi=100-100/(1+au/ad),atr=sma_seed(tr,14,1/14),hist=ln-sma_seed(ln,9,.2,25),adx=sma_seed(dx,14,1/14,14),bu=(f.c.rolling(20).mean()+2*f.c.rolling(20).std(ddof=0)).values)
    m={k:float(np.nanmax(np.abs(np.array(js[k],dtype=float)-P[k])/np.nanmean(np.abs(P[k])))) for k in P}; vw=(tp[50:151]*f.v[50:151]).sum()/f.v[50:151].sum(); m['vwap']=abs(js['vw']/vw-1)
    print(nm,'selisih relatif terbesar:',{k:f'{v:.1e}' for k,v in m.items()}); assert max(m.values())<1e-9
print('LULUS semua indikator cocok dengan hitungan kedua')
