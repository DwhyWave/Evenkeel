# Mengikuti sinyal seperti di aplikasi: tiap jam pilih yang mutunya terbaik, dengan batas per hari dan batas posisi bersamaan.
import json,glob,numpy as np,pandas as pd,sys
L=[]
for f in sorted(glob.glob('/tmp/port_*.json')):
    a=json.load(open(f))
    if a: d=pd.DataFrame(a); d['set']=f.split('_')[1]; L.append(d)
d=pd.concat(L,ignore_index=True); rr=np.array([[np.nan if v is None else v for v in r] for r in d.rr],float); d['r']=rr[:,1]; d['lama6']=[x[1] for x in d.lama]
d=d[(d.j!='berbalik')&(d.k>=.2)&d.r.notna()].copy(); d['lolos']=(d.atr<.017)&(d.m7<.15); d['mutu']=np.where(~d.lolos,0,np.where(d.s<0,3,np.where(d.adx>=30,2,1)))
d['keluar']=d.t+3600*(d.lama6+1); d['nilai']=d.mutu+d.k.clip(0,1); d=d.sort_values(['t','nilai'],ascending=[True,False]).drop_duplicates(['t','p'])
def jalan(q,hari=4,jam=2,searah=99,total=99,acak=None):
    buka=[]; out=[]; hr={}; T=None; nj=0
    for t,p,s,r,k in zip(q.t.values,q.p.values,q.s.values,q.r.values,q.keluar.values):
        if t!=T: T=t; nj=0; buka=[b for b in buka if b[0]>t]
        h=t//86400
        if nj>=jam or hr.get(h,0)>=hari or len(buka)>=total or sum(1 for b in buka if b[1]==s)>=searah or any(b[2]==p for b in buka): continue
        nj+=1; hr[h]=hr.get(h,0)+1; buka.append((k,s,p)); out.append((k,r,t))
    o=pd.DataFrame(out,columns=['k','r','t']).sort_values('k'); return o
def ring(o,n):
    e=o.r.cumsum(); dd=(e.cummax().clip(lower=0)-e).max(); b=m=0
    for x in o.r: b=0 if x>0 else b+1; m=max(m,b)
    w=pd.to_datetime(o.k,unit='s'); th=(o.k.max()-o.k.min())/31557600; kw=o.groupby(w.dt.to_period('Q')).r.sum(); y=o.groupby(w.dt.year).r.sum().round(0).astype(int).to_dict()
    print(f'{n:44s} {len(o):5d} sinyal ({len(o)/th/52:.1f}/mgg) rata {o.r.mean():+.3f} untung {100*(o.r>0).mean():.0f}% | per th {o.r.sum()/th:+.0f}R turun {dd:.0f}R beruntun {m} kuartal+ {100*(kw>0).mean():.0f}% | {y}')
if __name__=='__main__':
    q=d[d.t>=1609459200]; print('mulai',pd.to_datetime(q.t.min(),unit='s'),'sampai',pd.to_datetime(q.t.max(),unit='s'),'koin',q.p.nunique())
    A=q[q.mutu>=2]; K=q[q.mutu==3]; KK=q[(q.mutu==3)&(q.k>=.5)]; AK=q[(q.mutu>=2)&(q.k>=.5)]
    ring(jalan(q),'lama: tanpa saringan, 4/hari')
    for nm,g in (('kuat+cukup',A),('kuat+cukup, tren>=.5',AK),('kuat saja',K),('kuat, tren>=.5',KK)):
        for hari,searah,total in ((4,99,99),(4,3,5),(2,3,4),(2,2,3),(1,2,3),(1,1,2)): ring(jalan(g,hari,2,searah,total),f'{nm}, {hari}/hari, searah {searah}, total {total}')
        print()
