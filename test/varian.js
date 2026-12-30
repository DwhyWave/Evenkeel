const E=require('../src/engine.js'),fs=require('fs');
const fee=0.0005,pairs='BTCUSD,ETHUSD,XRPUSD,EOSUSD,NEOUSD,IOTUSD,LTCUSD'.split(',');
function sim(s,i0,entry,stop,tg,d,A,mode){
  const R=Math.abs(entry-stop),n=s.c.length,cost=fee*2*entry/R; let st=stop,ext=entry,half=0,k; const T=mode.T!=null?tg[Math.min(mode.T,tg.length-1)].p:null;
  for(k=i0+1;k<n;k++){
    const lo=d>0?s.l[k]:-s.h[k],hi=d>0?s.h[k]:-s.l[k],S=d*st,En=d*entry;
    if(lo<=S)return {r:half+(mode.half&&half?0.5:1)*(S-En)/R-cost,k};
    if(mode.half&&!half&&hi>=d*tg[0].p){half=0.5*(d*tg[0].p-En)/R;if(mode.be)st=entry;}
    if(T!=null&&hi>=d*T)return {r:half+(mode.half&&half?0.5:1)*(d*T-En)/R-cost,k};
    if(mode.trail){ext=d>0?Math.max(ext,s.h[k]):Math.min(ext,s.l[k]);const ns=ext-d*mode.trail*A;if(d*ns>d*st)st=ns;}
    if(k-i0>=mode.to)return {r:half+(mode.half&&half?0.5:1)*(d*s.c[k]-En)/R-cost,k};
  } return null;}
const modes={T1:{T:0,to:120},T2:{T:1,to:240},T3:{T:2,to:480},'50%T1+BE,T2':{T:1,half:1,be:1,to:240},'50%T1,T2':{T:1,half:1,to:240},trail3:{trail:3,to:720},trail5:{trail:5,to:1440},'50%T1+trail4':{half:1,trail:4,to:720}};
const res={};const sinyal=[];
for(const p of pairs){const d=JSON.parse(fs.readFileSync('/home/claude/work/real/'+p+'.json'));const x=E.siapkan(d.h1,d.d1),s=x.h1;
 for(let i=210;i<s.c.length-1;i++){const pl=E.rencanaDi(x,i);if(!pl)continue;for(const r of pl.skenario){if(!r.target.length)continue;const tr=E.terpicu(r,s,i+1);if(!tr||tr.lari)continue;
  sinyal.push({p,i:i+1,t:s.t[i+1],j:r.jenis,d:r.sisi,b:pl.arah.skor*r.sisi,e:tr.entry,st:r.stop,tg:r.target,A:pl.q.A,adx:x.i4.adx.adx[x.j4[i]],bob:r.bobot,s,vr:x.i1.volr[i+1]});}}}
const stat=a=>{const n=a.length;if(n<30)return `n=${n}`.padEnd(24);const m=a.reduce((x,y)=>x+y,0)/n,sd=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/n);return `${m>=0?'+':''}${m.toFixed(3)}(t${(m/sd*Math.sqrt(n)).toFixed(1)},n${n})`.padEnd(24)};
function uji(nama,flt){for(const [mn,m] of Object.entries(modes)){const o={a:[],b:[]},busy={};for(const g of sinyal){if(!flt(g))continue;const key=g.p+g.j+g.d;if(busy[key]>=g.i)continue;const q=sim(g.s,g.i,g.e,g.st,g.tg,g.d,g.A,m);if(!q)continue;busy[key]=q.k;(g.t<1546300800?o.a:o.b).push(q.r);}console.log(nama.padEnd(26),mn.padEnd(14),'2018',stat(o.a),'2019',stat(o.b));}}
const F=process.argv[2]||'dasar';
if(F==='dasar'){for(const j of ['koreksi','tembus','berbalik'])uji(j,g=>g.j===j);}
if(F==='kuat'){for(const j of ['koreksi','tembus']){uji(j+' arah>=.5',g=>g.j===j&&g.b>=.5);uji(j+' >=.5 adx25',g=>g.j===j&&g.b>=.5&&g.adx>=25);}}
module.exports={sinyal,sim,modes};
