// Riset saringan dan cara keluar. Semua keadaan hanya memakai candle yang sudah tutup saat masuk.
// node test/riset.js <A|B> KOIN...   A: 2018-2019 (7 koin), B: 2022-2026 (10 koin)
const E=require('../src/engine.js'),fs=require('fs');const set=process.argv[2],akh=set==='A'?'USD':'USDT',D='/home/claude/work/'+({A:'real/',B:'real2/'}[set]||'real3/'),FEE=0.0005;
function muat(p){const d=JSON.parse(fs.readFileSync(D+p+akh+'.json'));return E.siapkan(d.h1,d.d1);}
function skorSemua(x){const n=x.h1.c.length,a=new Float32Array(n);for(let i=210;i<n;i++){const q=E.rencanaDi(x,i);a[i]=q?q.arah.skor:0;}return {a};}
const xb=muat('BTC'),sb=skorSemua(xb),ib={};xb.h1.t.forEach((t,i)=>ib[t]=i);
function keluar(s,i0,e,st0,t1,d,A,o){ // o:{m,f,be,tp,aktif,balik}
  const R=Math.abs(e-st0),biaya=FEE*2*e/R,n=s.c.length;let st=st0,top=e,sisa=1,r=0,k;
  for(k=i0+1;k<n;k++){const lo=d>0?s.l[k]:-s.h[k],hi=d>0?s.h[k]:-s.l[k];
    if(lo<=d*st){keluar.k=k;return r+sisa*d*(st-e)/R-biaya;}
    if(o.tp&&hi>=d*e+o.tp*R)return r+sisa*o.tp-biaya;
    if(o.f&&sisa===1&&hi>=d*t1){r+=o.f*d*(t1-e)/R;sisa=1-o.f;if(o.be&&d*e>d*st)st=e;}
    if(hi>d*top){top=d*hi;}
    if(o.m&&(!o.aktif||d*(top-e)>=o.aktif*R)){const ns=top-d*o.m*A;if(d*ns>d*st)st=ns;}
    if(o.balik&&d*o.balik[k]<=-0.2)return r+sisa*d*(s.c[k]-e)/R-biaya;
    if(k-i0>=720){keluar.k=k;return r+sisa*d*(s.c[k]-e)/R-biaya;}}
  return null;}
for(const p of process.argv.slice(3)){
  const x=p==='BTC'?xb:muat(p),s=x.h1,q=p==='BTC'?sb:skorSemua(x),v=x.i1,n=s.c.length,sibuk={},out=[];
  const V=process.env.RINGKAS?[{m:4},{m:6}]:[{m:4},{m:4,f:.5},{m:4,f:.5,be:1},{m:3},{m:6},{m:8},{tp:2},{tp:3},{m:4,aktif:1},{m:6,f:.33},{balik:q.a},{m:5},{m:6,aktif:1},{tp:1}];
  for(let i=Math.max(210,720);i<n-1;i++){const pl=E.rencanaDi(x,i);if(!pl)continue;
    for(const r of pl.skenario){const key=r.jenis+r.sisi;if(sibuk[key]>i+1||!r.target.length)continue;const tr=E.terpicu(r,s,i+1);if(!tr||tr.lari)continue;
      const d=r.sisi,A=pl.q.A,e=tr.entry,R=Math.abs(e-r.stop),h=E.jalankan?E.jalankan(s,i+1,e,r.stop,r.target,d,A,FEE):null;const j=i+1;
      const lama=[];const rr=V.map(o=>{const z=keluar(s,j,e,r.stop,r.target[0].p,d,A,o);lama.push(keluar.k-j);return z;});if(rr[0]==null)continue;
      // kapan transaksi ini selesai menurut aturan dasar, supaya tidak tumpang tindih
      let st=r.stop,top=e,k;for(k=j+1;k<n;k++){const lo=d>0?s.l[k]:-s.h[k],hi=d>0?s.h[k]:-s.l[k];if(lo<=d*st)break;if(hi>d*top){top=d*hi;const ns=top-d*4*A;if(d*ns>d*st)st=ns;}if(k-j>=720)break;}sibuk[key]=k;
      const b=ib[s.t[j]],J=x.jD[j],c=s.c;
      out.push({p,t:s.t[j],j:r.jenis,s:d,k:d*pl.arah.skor,kb:b==null?null:d*sb.a[b],kbd:null,sR:R/e,rsi:d>0?v.rsi[j]:100-v.rsi[j],adx:v.adx.adx[j],atr:v.atr[j]/c[j],vol:v.volr[j],m7:d*(c[j]/c[j-168]-1),m30:d*(c[j]/c[j-720]-1),e200:v.ema200[j]?d*(c[j]-v.ema200[j])/v.atr[j]:null,d1:pl.arah.d1?d*pl.arah.d1.skor:null,h4:pl.arah.h4?d*pl.arah.h4.skor:null,h1:pl.arah.h1?d*pl.arah.h1.skor:null,t1R:d*(r.target[0].p-e)/R,tubuh:d*(c[j]-s.o[j])/v.atr[j],jam:(s.t[j]/3600)%24,duk:r.dukung?r.dukung.length:0,lama:process.env.RINGKAS?lama:undefined,rr:rr.map(z=>z==null?null:+z.toFixed(4))});
    }}
  fs.writeFileSync(`/tmp/${process.env.RINGKAS?'port':'riset'}_${set}_${p}.json`,JSON.stringify(out));console.log(set,p,out.length);
}
