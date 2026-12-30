process.env.TZ='Asia/Jakarta';
const E=require('../src/engine.js'),F=require('../src/format.js'),N=require('../src/narasi.js'),P=require('../src/posisi.js'),fs=require('fs');
const d=JSON.parse(fs.readFileSync('/home/claude/work/real/MAGMA.json'));const now=1798452727,p=0.68391;N.setDec(5);
const r=E.analisa({h1:d.h1,d1:d.d1,now,harga:p}),tutup=1798455600;
const pu=N.putusan(r,p,false,tutup);console.log('PUTUSAN:',pu.judul,'|',pu.isi);
const tr=E.rekam(r.x,0,0.0004),hari=Math.round(r.x.h1.t.length/24);
for(const s of r.skenario){console.log('\n##',N.nama(s),'|',N.status(s,p,tutup).t);console.log('Kapan:',N.kapan(s));console.log('Alasan:',N.alasan(s));console.log('Stop:',N.alasanStop(s,r.A));console.log('Target:',s.target.map(t=>N.hp(t.p)+' '+F.r(t.r)+' '+N.namaTarget(t,s.sisi>0)).join(' | '));console.log('Batal:',N.batal(s));console.log('Rekam:',N.rekam(E.ringkasRekam(tr,s.jenis,s.sisi),hari,s,r.arah.skor));}
console.log('\nKELUAR:',N.keluar(r.skenario[0],r.A));
const I=N.indikator(r);console.log('\nINDIKATOR',I.kolom.join(' | '));I.baris.forEach(b=>console.log(b.judul.padEnd(10),b.sel.map(c=>(c.t||'').padEnd(8)).join(' '),'\n   ',b.arti));
console.log('\nPASAR');N.pasar({funding:0.000302,siklus:4,indeks:0.68426,oi:4890000,bursa:'MEXC',ubah:.48},{oi24:.3067,ls:[{nama:'Akun di Bitget',long:.2263}]},r,p).forEach(x=>console.log(x.n,x.v,'|',x.t));
console.log('\nLONJAKAN',N.lonjakan(r.lonjakan));
for(const pos of [{sisi:1,size:1000,margin:35,avg:0.52,sl:null,tp:0.75,lq:null},{sisi:-1,size:500,margin:32,avg:0.64,sl:0.72,tp:0.6,lq:0.697}]){const v=P.nilai(pos,r,{harga:p,mmr:0.01,fee:0.0004});const t=N.posisi(v,pos,r,{harga:p,base:'MAGMA'});console.log('\nPOSISI',JSON.stringify(pos),'pnl',F.uangTanda(v.pnl),F.persenTanda(v.roi),'lev',v.lev.toFixed(1),'lq',N.hp(v.lq));console.log(t.tren);t.awas.forEach(a=>console.log(' -',a.n,'|',a.j,'|',a.t));}
