import json,glob,numpy as np,pandas as pd
def muat():
    L=[]
    for f in sorted(glob.glob('/tmp/riset_*.json')):
        d=pd.DataFrame(json.load(open(f))); d['set']=f.split('_')[1]; L.append(d)
    d=pd.concat(L,ignore_index=True); w=pd.to_datetime(d.t,unit='s'); d['th']=w.dt.year; d['mg']=d.set+w.dt.strftime('%G-%V'); d['bg']=np.where(d.set=='A','A18-19',np.where(d.th<=2023,'B22-23','B24-26'))
    rr=np.array([[np.nan if v is None else v for v in r] for r in d.rr],float)
    for i in range(rr.shape[1]): d[f'v{i}']=rr[:,i]
    return d.drop(columns='rr')
def se(a,c='v0'): # pengelompokan per minggu: sinyal antar koin di minggu yang sama saling terkait
    x=a[c]; m=x.mean(); g=x.sub(m).groupby(a.mg).sum(); return np.sqrt((g**2).sum())/len(a)
def baris(n,a,c='v0'):
    a=a[a[c].notna()]; o=f'{n:30s}'
    for b in ('A18-19','B22-23','B24-26'):
        q=a[a.bg==b]; o+=f' | {len(q):5d} {q[c].mean():+.3f} {100*(q[c]>0).mean():3.0f}%' if len(q)>20 else ' |            '
    m=a[c].mean(); s=se(a,c); return o+f' || {len(a):6d} {m:+.3f}±{1.96*s:.3f} t={m/s:+.1f} sd={a[c].std():.2f}'
if __name__=='__main__':
    d=muat(); s=d[d.j!='berbalik']; sr=s[s.k>=.2]
    print(baris('searah (aturan sekarang)',sr)); print(baris('searah kuat',sr[sr.k>=.5]))
    print('\n-- cara keluar, entry searah'); N=['stop geser 4 ATR (kini)','4 + separuh di T1','4 + separuh T1 + impas','3 ATR','6 ATR','8 ATR','TP 2R','TP 3R','4 ATR aktif stlh 1R','6 + sepertiga T1','keluar saat arah balik','5 ATR','6 ATR aktif stlh 1R','TP 1R']
    for i,n in enumerate(N): print(baris(n,sr,f'v{i}'))
    print('\n-- arah BTC (koin selain BTC)'); a=sr[sr.p!='BTC']
    for lo,hi in ((-1.1,-.5),(-.5,-.2),(-.2,.2),(.2,.5),(.5,1.1)): print(baris(f'BTC {lo}..{hi}',a[(a.kb>=lo)&(a.kb<hi)]))
    print('\n-- fitur, dibagi lima sama banyak')
    for c in ('k','d1','h4','h1','rsi','adx','atr','sR','vol','m7','m30','e200','t1R','tubuh'):
        q=sr[sr[c].notna()].copy(); q['q']=q.groupby('bg')[c].transform(lambda v:pd.qcut(v.rank(method='first'),5,labels=False))
        for k in range(5): z=q[q.q==k]; print(baris(f'{c} q{k+1} ({z[c].median():.3g})',z))
        print()
