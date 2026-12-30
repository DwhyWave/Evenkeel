"""Menulis test/uji.json: semua angka uji yang dikutip aplikasi. Sumber: test/riset.js di empat kumpulan data
A 7 koin 2018-2019, B 10 koin 2022-2026, C 66 dan D 71 altcoin futures 2019-2025. Aturan dicari di A, B, C; D hanya dipakai sekali untuk membuktikan."""
import json,sys; sys.path.insert(0,'/home/claude/bedah-pair/test')
from ris2 import *
from porto import d as P,jalan
AB=muat(); AB=AB[AB.set.isin(['A','B'])].copy(); AB['mg']=pd.to_datetime(AB.t,unit='s').dt.strftime('%G-%V'); D=muatC('D'); C=muatC('C'); S=pd.concat([AB,C,D],ignore_index=True); assert not S.duplicated(['p','t','j','s','sR']).any() or S.duplicated(['p','t','j','s','sR']).mean()<.002
S['lolos']=(S.atr<.017)&(S.m7<.15); T=S[(S.j!='berbalik')&(S.k>=.2)]; L=T[T.lolos]
def r(a,c='v4'): a=a[a[c].notna()]; return dict(n=int(len(a)),untung=int(round(100*(a[c]>0).mean())),rata=round(float(a[c].mean()),2),galat=round(float(1.96*se(a,c)),2))
o=dict(ket=dict(koin=int(S.p.replace({'NEO':'NEO','IOT':'IOTA'}).nunique()),dari=2018,sampai=2026),
 kuat=r(L[L.s<0]),cukup=r(L[(L.s>0)&(L.adx>=30)]),lemah=r(L[(L.s>0)&(L.adx<30)]),jangan=r(T[~T.lolos]),netral=r(S[(S.j!='berbalik')&(S.k.abs()<.2)]),lawan=r(S[S.j=='berbalik']),
 lolos=r(L),lama=r(T,'v0'),liar=r(T[T.atr>=.017]),lari=r(T[T.m7>=.15]),tutup1R=r(L,'v13'),separuhT1=r(L,'v1'),rsi70=r(L[L.rsi>=70]),bukti=dict(baru=r(D[(D.j!='berbalik')&(D.k>=.2)&D.lolos] if 'lolos' in D else D[(D.j!='berbalik')&(D.k>=.2)&(D.atr<.017)&(D.m7<.15)]),lama=r(D[(D.j!='berbalik')&(D.k>=.2)],'v0'),koin=int(D.p.nunique())))
q=P[(P.t>=1609459200)&(P.mutu>=2)&(P.k>=.5)]; z=jalan(q,2,2,3,4); e=z.r.cumsum(); b=m=0
for x in z.r: b=0 if x>0 else b+1; m=max(m,b)
th=(z.k.max()-z.k.min())/31557600; w=pd.to_datetime(z.k,unit='s'); kw=z.groupby(w.dt.to_period('Q')).r.sum()
o['porto']=dict(n=len(z),untung=int(round(100*(z.r>0).mean())),rata=round(float(z.r.mean()),2),perTahun=int(round(z.r.sum()/th)),turun=int(round((e.cummax().clip(lower=0)-e).max())),beruntun=m,kuartalUntung=int(round(100*(kw>0).mean())),dari=2021,sampai=2026,koin=int(P.p.nunique()))
o['akhir']=json.load(open('/home/claude/bedah-pair/test/uji.json')).get('akhir') # dari pemutaran ulang pemantau, lihat test/pantau.sh
json.dump(o,open('/home/claude/bedah-pair/test/uji.json','w')); print(json.dumps(o,indent=0).replace('\n',' ').replace('}, ','},\n'))
