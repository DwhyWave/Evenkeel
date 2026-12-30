const E=require('../src/engine.js'),fs=require('fs');
const fee=+process.argv[2]||0.0005, pairs=(process.argv[3]||'BTCUSD,ETHUSD,XRPUSD,EOSUSD,NEOUSD,IOTUSD,LTCUSD').split(',');
let all=[]; const t0=Date.now();
for(const p of pairs){const d=JSON.parse(fs.readFileSync('/home/claude/work/real/'+p+'.json'));const x=E.siapkan(d.h1,d.d1);const tr=E.rekam(x,0,fee);tr.forEach(t=>t.p=p);all=all.concat(tr);}
const st=a=>{a=a.filter(t=>t.hasil!=='jalan');const n=a.length;if(!n)return 'n=0';const m=a.reduce((s,t)=>s+t.r,0)/n,sd=Math.sqrt(a.reduce((s,t)=>s+(t.r-m)**2,0)/n);const w=a.filter(t=>t.r>0).length;const r1=a.filter(t=>t.t1).length/n;return `n=${String(n).padStart(5)} untung ${(w/n*100).toFixed(0)}% kenaT1 ${(r1*100).toFixed(0)}% hasil ${m>=0?'+':''}${m.toFixed(3)}R (t=${(m/sd*Math.sqrt(n)).toFixed(1)})`};
console.log('SEMUA',st(all),((Date.now()-t0)/1000).toFixed(1)+'s');
for(const j of ['koreksi','tembus','berbalik'])for(const s of [1,-1]){const a=all.filter(t=>t.jenis===j&&t.sisi===s);console.log(j.padEnd(9),s>0?'long ':'short',st(a),'| 2018',st(a.filter(t=>t.t<1546300800)),'| 2019',st(a.filter(t=>t.t>=1546300800)))}
if(process.argv[4])for(const p of pairs)console.log(p,st(all.filter(t=>t.p===p)));

console.log('--- tren kuat (|skor|>=0.5)');for(const j of ['koreksi','tembus'])for(const s of [1,-1]){const a=all.filter(t=>t.jenis===j&&t.sisi===s&&t.kuat>=.5);console.log(j.padEnd(9),s>0?'long ':'short',st(a),'| 2018',st(a.filter(t=>t.t<1546300800)),'| 2019',st(a.filter(t=>t.t>=1546300800)))}
