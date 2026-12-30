// angka uji sejarah yang dikutip di aplikasi, dihitung dari aturan yang sama persis
const E=require('../src/engine.js'),fs=require('fs');const pairs='BTCUSD,ETHUSD,XRPUSD,EOSUSD,NEOUSD,IOTUSD,LTCUSD'.split(',');
const ring=a=>{const n=a.length,m=a.reduce((s,t)=>s+t.r,0)/n;return {n,untung:Math.round(a.filter(t=>t.r>0).length/n*100),t1:Math.round(a.filter(t=>t.t1).length/n*100),rata:+m.toFixed(2)}};
let all=[],t1only=[];
for(const p of pairs){const d=JSON.parse(fs.readFileSync('/home/claude/work/real/'+p+'.json'));const x=E.siapkan(d.h1,d.d1),s=x.h1;const idx={};s.t.forEach((t,i)=>idx[t]=i);
 for(const t of E.rekam(x,0,0.0005)){if(t.hasil==='jalan')continue;const i=idx[t.t];t.rsi=t.sisi>0?x.i1.rsi[i]:100-x.i1.rsi[i];all.push(t);}
 // pembanding: tutup semua di target 1
 const busy={};for(let i=210;i<s.c.length-1;i++){const pl=E.rencanaDi(x,i);if(!pl||!pl.arah.sisi)continue;for(const r of pl.skenario){if(r.jenis==='berbalik'||!r.target.length)continue;const k=r.jenis+r.sisi;if(busy[k]>i+1)continue;const tr=E.terpicu(r,s,i+1);if(!tr||tr.lari)continue;const e=tr.entry,R=Math.abs(e-r.stop),d=r.sisi,c=0.001*e/R;for(let q=i+2;q<s.c.length;q++){const lo=d>0?s.l[q]<=r.stop:s.h[q]>=r.stop,hi=d>0?s.h[q]>=r.target[0].p:s.l[q]<=r.target[0].p;if(lo){t1only.push({r:-1-c});busy[k]=q;break;}if(hi){t1only.push({r:d*(r.target[0].p-e)/R-c});busy[k]=q;break;}}}}
}
const o={};for(const j of ['koreksi','tembus'])for(const s of [1,-1])for(const k of ['kuat','lemah'])o[j+(s>0?'L':'S')+'_'+k]=ring(all.filter(t=>t.jenis===j&&t.sisi===s&&(k==='kuat'?t.kuat>=.5:t.kuat>=.2&&t.kuat<.5)));
for(const s of [1,-1])o['berbalik'+(s>0?'L':'S')]=ring(all.filter(t=>t.jenis==='berbalik'&&t.sisi===s));
o.netral=ring(all.filter(t=>t.jenis!=='berbalik'&&Math.abs(t.kuat)<.2));
const sr=all.filter(t=>t.jenis!=='berbalik'&&t.kuat>=.2);o.searah=ring(sr);o.kuat=ring(sr.filter(t=>t.kuat>=.5));o.lawan=ring(all.filter(t=>t.jenis==='berbalik'));o.rsi70=ring(sr.filter(t=>t.rsi>=70));o.tutupT1=ring(t1only);
console.log(JSON.stringify(o,null,0).replace(/\},/g,'},\n'));
fs.writeFileSync(__dirname+'/uji.json',JSON.stringify(o));
