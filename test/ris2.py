import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ris import *
import glob
def muatC(set_='C'):
    L=[]
    for f in sorted(glob.glob(f'/tmp/riset_{set_}_*.json')):
        a=json.load(open(f))
        if not a: continue
        d=pd.DataFrame(a); L.append(d)
    d=pd.concat(L,ignore_index=True); w=pd.to_datetime(d.t,unit='s'); d['th']=w.dt.year; d['mg']=w.dt.strftime('%G-%V'); d['bg']=np.where(d.th<=2022,'sd 2022',np.where(d.th==2023,'2023','2024-25'))
    rr=np.array([[np.nan if v is None else v for v in r] for r in d.rr],float)
    for i in range(rr.shape[1]): d[f'v{i}']=rr[:,i]
    return d.drop(columns='rr')
def b2(n,a,c='v0'):
    a=a[a[c].notna()]; o=f'{n:32s}'
    for b in ('sd 2022','2023','2024-25'):
        q=a[a.bg==b]; o+=f' | {len(q):5d} {q[c].mean():+.3f} {100*(q[c]>0).mean():3.0f}%' if len(q)>20 else ' |                  '
    m=a[c].mean(); s=se(a,c); return o+f' || {len(a):6d} {m:+.3f}±{1.96*s:.3f} t={m/s:+.1f}'
if __name__=='__main__':
    d=muatC('C'); s=d[d.j!='berbalik']; sr=s[s.k>=.2]; print(d.p.nunique(),'koin')
    print(b2('searah (aturan sekarang)',sr)); print(b2('searah kuat',sr[sr.k>=.5])); print(b2('netral',s[s.k.abs()<.2])); print(b2('berbalik',d[d.j=='berbalik']))
    for q,n in ((1,'long'),(-1,'short')): print(b2('searah '+n,sr[sr.s==q]))
    N=['4 ATR (kini)','4 + separuh di T1','4 + separuh T1 + impas','3 ATR','6 ATR','8 ATR','TP 2R','TP 3R','4 aktif 1R','6 + sepertiga T1','keluar saat arah balik','5 ATR','6 aktif 1R','TP 1R']
    print(); [print(b2(n,sr,f'v{i}')) for i,n in enumerate(N)]
    for c in ('atr','sR','m7','m30','rsi','adx','h1','k','kb','vol'):
        print(); q=sr[sr[c].notna()].copy(); q['q']=q.groupby('bg')[c].transform(lambda v:pd.qcut(v.rank(method='first'),5,labels=False))
        for k in range(5): z=q[q.q==k]; print(b2(f'{c} q{k+1} ({z[c].median():.3g})',z,'v4'))
