const E=require('../src/engine.js'),fs=require('fs');
const f=(v,n=4)=>v==null?'-':(+v).toFixed(n);
const d=JSON.parse(fs.readFileSync('/home/claude/work/real/MAGMA.json'));
const now=1798452727; const r=E.analisa({h1:d.h1,d1:d.d1,now,harga:0.68391});
console.log('arah',f(r.arah.skor,2),'sisi',r.arah.sisi,'h1',f(r.arah.h1&&r.arah.h1.skor,2),'h4',r.arah.h4&&f(r.arah.h4.skor,2),'d1',f(r.arah.d1&&r.arah.d1.skor,2),'ATR',f(r.A),'candle ditutup',new Date(r.t*1000).toISOString());
console.log('kaki naik',r.q.naik&&[f(r.q.naik.lo),f(r.q.naik.hi),f(r.q.naik.vwap)],'level dekat:',r.q.level.filter(z=>Math.abs(z.lo-r.q.p)<8*r.A).map(z=>f(z.lo)+'-'+f(z.hi)+' ('+f(z.kuat,1)+')').join('  '));
const show=s=>{const R=Math.abs(s.entry-s.stop);console.log((s.sisi>0?'LONG ':'SHORT ')+s.jenis.padEnd(9),'zona',s.zona?f(s.zona.lo)+'-'+f(s.zona.hi):'batas '+f(s.batas),'entry',f(s.entry),'stop',f(s.stop),`(${f(R/s.entry*100,1)}% ${f(R/r.A,1)}ATR)`,'target',s.target.map(t=>f(t.p)+' '+f(t.r,1)+'R'+(t.ext?'x'+t.ext:t.proyeksi?'proy':'')).join(' | '),s.dukung?s.dukung.map(x=>x.nama).join(','):'',s.patokan?s.patokan.dari:'',s.masuk?'MASUK '+f(s.masuk):'')};
r.skenario.forEach(show); console.log('AKTIF:'); r.aktif.forEach(show);
console.log('lonjakan',r.lonjakan&&{batas:r.lonjakan.batas,n:r.lonjakan.n,lawan:r.lonjakan.lawan,median3:f(r.lonjakan.median3,3),gerak:f(r.lonjakan.gerak,2)});
