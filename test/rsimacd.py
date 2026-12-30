# Apa yang terjadi setelah RSI 4 jam jenuh, dan setelah garis MACD bersilang. Selalu dibandingkan dengan gerak rata-rata koin yang sama.
import json,glob,numpy as np,pandas as pd,sys
F=[('B',f) for f in sorted(glob.glob('/home/claude/work/real2/*USDT.json'))]+[('C',f) for f in sorted(glob.glob('/home/claude/work/real3/*USDT.json'))]
R=[]; lihat=set()
for s,f in F:
    d=json.load(open(f))['h1']; n=f.split('/')[-1][:-5]
    if n in lihat or len(d['t'])<2000: continue
    lihat.add(n); h=pd.DataFrame({'t':d['t'],'h':d['h'],'l':d['l'],'c':d['c']}); h['k']=h.t//14400
    q=h.groupby('k').agg(t=('t','first'),h=('h','max'),l=('l','min'),c=('c','last'),n=('c','size')); q=q[q.n==4]
    c=q.c; u=c.diff(); g=u.clip(lower=0).ewm(alpha=1/14,adjust=False,min_periods=60).mean(); r=(-u.clip(upper=0)).ewm(alpha=1/14,adjust=False,min_periods=60).mean(); rsi=100-100/(1+g/r.replace(0,np.nan))
    m=c.ewm(span=12,adjust=False).mean()-c.ewm(span=26,adjust=False).mean(); hi=m-m.ewm(span=9,adjust=False).mean()
    o=pd.DataFrame({'p':n,'t':q.t,'rsi':rsi,'rl':rsi.shift(1),'hi':hi,'hl':hi.shift(1),'m':m/c})
    for x in (6,18): o[f'f{x}']=c.shift(-x)/c-1; o[f'lo{x}']=q.l[::-1].rolling(x).min()[::-1].shift(-1)/c-1; o[f'hi{x}']=q.h[::-1].rolling(x).max()[::-1].shift(-1)/c-1
    R.append(o.iloc[60:])
a=pd.concat(R,ignore_index=True).dropna(subset=['f18','rsi','hl']); a['mg']=a.t//604800
print(len(R),'koin',len(a),'candle 4 jam',pd.to_datetime(a.t.min(),unit='s').date(),pd.to_datetime(a.t.max(),unit='s').date())
def ring(n,b):
    x=a[b]
    for k in (6,18):
        w=x.groupby('mg')[f'f{k}'].mean(); se=1.96*w.std()/np.sqrt(len(w)); D=x[f'f{k}'].mean()-a[f'f{k}'].mean()
        print(f'{n:34s} {k*4:3d} jam n={len(x):7d} rata {100*x[f"f{k}"].mean():+.2f}% (semua {100*a[f"f{k}"].mean():+.2f}%, selisih {100*D:+.2f} ±{100*se:.2f}) median {100*x[f"f{k}"].median():+.2f}% naik {100*(x[f"f{k}"]>0).mean():.0f}% (semua {100*(a[f"f{k}"]>0).mean():.0f}%) terburuk median {100*x[f"lo{k}"].median():+.1f}% terbaik median {100*x[f"hi{k}"].median():+.1f}%')
ring('RSI masuk <30',(a.rsi<30)&(a.rl>=30)); ring('RSI <30',a.rsi<30); ring('RSI <20',a.rsi<20); ring('RSI keluar dari <30 ke atas',(a.rsi>=30)&(a.rl<30))
ring('RSI masuk >70',(a.rsi>70)&(a.rl<=70)); ring('RSI >70',a.rsi>70); ring('RSI >80',a.rsi>80); ring('RSI >90',a.rsi>90)
ring('MACD silang naik',(a.hi>0)&(a.hl<=0)); ring('MACD silang turun',(a.hi<0)&(a.hl>=0)); ring('silang naik, MACD<0',(a.hi>0)&(a.hl<=0)&(a.m<0)); ring('silang naik, MACD>0',(a.hi>0)&(a.hl<=0)&(a.m>0)); ring('silang turun, MACD<0',(a.hi<0)&(a.hl>=0)&(a.m<0))
