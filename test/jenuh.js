const E=require('../src/engine.js'),fs=require('fs');const pairs='BTCUSD,ETHUSD,XRPUSD,EOSUSD,NEOUSD,IOTUSD,LTCUSD'.split(',');
const st=a=>{const n=a.length;if(n<20)return 'n='+n;const m=a.reduce((s,t)=>s+t.r,0)/n,sd=Math.sqrt(a.reduce((s,t)=>s+(t.r-m)**2,0)/n);return `n=${n} untung ${(a.filter(t=>t.r>0).length/n*100).toFixed(0)}% rata ${m>=0?'+':''}${m.toFixed(2)}R (t=${(m/sd*Math.sqrt(n)).toFixed(1)})`};
let all=[];for(const p of pairs){const d=JSON.parse(fs.readFileSync('/home/claude/work/real/'+p+'.json'));const x=E.siapkan(d.h1,d.d1);const idx={};x.h1.t.forEach((t,i)=>idx[t]=i);for(const t of E.rekam(x,0,0.0005)){if(t.hasil==='jalan')continue;const i=idx[t.t];t.rsi=t.sisi>0?x.i1.rsi[i]:100-x.i1.rsi[i];t.jauh=t.sisi*(x.h1.c[i]-x.i1.ema20[i])/x.i1.atr[i];t.vol=x.i1.volr[i];t.adx=x.i4.adx.adx[x.j4[i]];all.push(t);}}
const T=all.filter(t=>t.jenis!=='berbalik'&&t.kuat>=.2);
console.log('semua searah',st(T));
for(const [a,b] of [[0,50],[50,60],[60,70],[70,80],[80,101]])console.log('RSI 1 jam',a,'-',b,st(T.filter(t=>t.rsi>=a&&t.rsi<b)));
for(const [a,b] of [[-9,0],[0,1],[1,2],[2,3],[3,99]])console.log('jarak EMA20',a,'-',b,'ATR',st(T.filter(t=>t.jauh>=a&&t.jauh<b)));
for(const [a,b] of [[0,1],[1,2],[2,4],[4,999]])console.log('volume',a,'-',b,'x',st(T.filter(t=>t.vol>=a&&t.vol<b)));
for(const [a,b] of [[0,20],[20,30],[30,100]])console.log('ADX 4 jam',a,'-',b,st(T.filter(t=>t.adx>=a&&t.adx<b)));
console.log('tren kuat',st(T.filter(t=>t.kuat>=.5)),'| lemah',st(T.filter(t=>t.kuat<.5)),'| lawan tren',st(all.filter(t=>t.jenis==='berbalik')),'| netral',st(all.filter(t=>t.jenis!=='berbalik'&&Math.abs(t.kuat)<.2)));
