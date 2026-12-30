// uji ketahanan: apakah hasil berubah tanda kalau lebar stop / ayunan / trailing diubah
const E=require('../src/engine.js'),fs=require('fs');
const fee=0.0005,pairs='BTCUSD,ETHUSD,XRPUSD,EOSUSD,NEOUSD,IOTUSD,LTCUSD'.split(',');
const data=pairs.map(p=>{const d=JSON.parse(fs.readFileSync('/home/claude/work/real/'+p+'.json'));return {p,d};});
function sim(s,i0,entry,stop,d,A,tr,to){const R=Math.abs(entry-stop),n=s.c.length,cost=fee*2*entry/R;let st=stop,ext=d>0?s.h[i0]:s.l[i0];ext=entry;for(let k=i0+1;k<n;k++){const lo=d>0?s.l[k]:-s.h[k];if(lo<=d*st)return {r:(d*(st-entry))/R-cost,k};ext=d>0?Math.max(ext,s.h[k]):Math.min(ext,s.l[k]);const ns=ext-d*tr*A;if(d*ns>d*st)st=ns;if(k-i0>=to)return {r:d*(s.c[k]-entry)/R-cost,k};}return null;}
const stat=a=>{const n=a.length;if(n<30)return `n=${n}`;const m=a.reduce((x,y)=>x+y,0)/n,sd=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/n);return `${m>=0?'+':''}${m.toFixed(3)}(t${(m/sd*Math.sqrt(n)).toFixed(1)},n${n},mng${(a.filter(v=>v>0).length/n*100).toFixed(0)}%)`.padEnd(32)};
const cfgs=[{stopMin:1,stopMax:2.2},{stopMin:1.5,stopMax:2.5},{stopMin:2,stopMax:3}];
for(const c of cfgs){Object.assign(E.P,c);const sig=[];
 for(const {p,d} of data){const x=E.siapkan(d.h1,d.d1),s=x.h1;for(let i=210;i<s.c.length-1;i++){const pl=E.rencanaDi(x,i);if(!pl)continue;for(const r of pl.skenario){if(!r.target.length)continue;const t=E.terpicu(r,s,i+1);if(!t||t.lari)continue;sig.push({p,s,i:i+1,t:s.t[i+1],j:r.jenis,d:r.sisi,b:pl.arah.skor*r.sisi,netral:pl.arah.sisi===0,e:t.entry,st:r.stop,A:pl.q.A});}}}
 for(const [nm,fl] of [['koreksi kuat',g=>g.j==='koreksi'&&g.b>=.5],['tembus kuat',g=>g.j==='tembus'&&g.b>=.5],['koreksi .2-.5',g=>g.j==='koreksi'&&g.b>=.2&&g.b<.5],['tembus .2-.5',g=>g.j==='tembus'&&g.b>=.2&&g.b<.5],['netral',g=>g.netral],['berbalik',g=>g.j==='berbalik']])for(const tr of [3,4]){const o=[[],[]],busy={};for(const g of sig){if(!fl(g))continue;const k=g.p+g.j+g.d;if(busy[k]>=g.i)continue;const q=sim(g.s,g.i,g.e,g.st,g.d,g.A,tr,720);if(!q)continue;busy[k]=q.k;o[g.t<1546300800?0:1].push(q.r);}console.log(`stop ${c.stopMin}-${c.stopMax}ATR geser${tr} ${nm.padEnd(14)} 2018 ${stat(o[0])} 2019 ${stat(o[1])}`);}
 console.log();}
