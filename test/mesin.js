// uji mesin: tidak mengintip masa depan, simetris, angka rencana masuk akal
const E=require('../src/engine.js'),P=require('../src/posisi.js'),fs=require('fs'),assert=require('assert');
const R='/home/claude/work/real/';const muat=n=>JSON.parse(fs.readFileSync(R+n+'.json'));
const pot=(s,a,b)=>{const o={};for(const k in s)o[k]=s[k].slice(a,b);return o;};
const inti=p=>p&&JSON.stringify([p.arah.skor,p.skenario.map(s=>[s.jenis,s.sisi,s.entry,s.stop,s.batas,s.target.map(t=>t.p)])]);
let n=0;
// 1. rencana di candle i harus sama walau data sesudahnya dibuang
for(const nm of ['BTCUSD','EOSUSD','MAGMA']){const d=muat(nm),L=Math.min(3000,d.h1.t.length),h=pot(d.h1,0,L),x=E.siapkan(h,d.d1);for(let i=100;i<L-1;i+=nm==='MAGMA'?7:97){const c=pot(h,0,i+1),y=E.siapkan(c,d.d1);assert.strictEqual(inti(E.rencanaDi(x,i)),inti(E.rencanaDi(y,i)),nm+' '+i);n++;}}
console.log('LULUS tidak mengintip masa depan,',n,'titik');
// 2. urutan harga
n=0;const cek=(p,A)=>{for(const s of p.skenario){const d=s.sisi,R=Math.abs(s.entry-s.stop);assert(d*(s.entry-s.stop)>0);assert(R>=1.5*A-1e-9&&R<=2.5*A+1e-9,'stop '+R/A);let l=s.entry;for(const t of s.target){assert(d*(t.p-l)>0,'target urut');assert(Math.abs(t.r-d*(t.p-s.entry)/R)<1e-9);l=t.p;}assert(s.target.length>=1);assert(s.target[0].r>=0.8-1e-9);if(s.zona)assert(s.zona.lo<s.zona.hi&&(d>0?s.batas===s.zona.hi:s.batas===s.zona.lo));n++;}};
for(const nm of ['BTCUSD','XRPUSD','NEOUSD','MAGMA']){const d=muat(nm),x=E.siapkan(d.h1,d.d1);for(let i=210;i<d.h1.t.length;i+=13){const p=E.rencanaDi(x,i);if(p)cek(p,p.q.A);}}
console.log('LULUS stop dan target urut serta berjarak benar,',n,'skenario');
// 3. cermin: harga dibalik (K - harga) harus memberi rencana kebalikannya
n=0;for(const nm of ['ETHUSD','LTCUSD']){const d=muat(nm),h=pot(d.h1,2000,4000),D={t:d.d1.t,o:d.d1.o,h:d.d1.h,l:d.d1.l,c:d.d1.c,v:d.d1.v},K=1e4;const bal=s=>({t:s.t,o:s.o.map(v=>K-v),h:s.l.map(v=>K-v),l:s.h.map(v=>K-v),c:s.c.map(v=>K-v),v:s.v});const x=E.siapkan(h,D),y=E.siapkan(bal(h),bal(D));let beda=0;for(let i=300;i<2000;i+=37){const a=E.rencanaDi(x,i),b=E.rencanaDi(y,i);if(Math.abs(a.arah.skor+b.arah.skor)>1e-6){beda++;continue;}n++;}assert(beda<=2,'arah tidak simetris '+beda);}
console.log('LULUS arah naik dan turun dinilai dengan ukuran sama,',n,'titik');
// 4. ukuran posisi dan likuidasi
const u=E.ukuran({modal:100,risiko:1,lev:5,entry:0.66787,stop:0.60359,fee:0.0004,mmr:0.01,sisi:1,target:[0.74388]});const rugi=u.qty*(0.66787-0.60359)+u.qty*0.0004*(0.66787+0.60359);assert(Math.abs(rugi-1)<1e-9);assert(Math.abs(u.nilai-u.qty*0.66787)<1e-9);
for(const s of [1,-1])for(const lev of [3,10,20]){const e=100,q=5,m=q*e/lev;const a=P.lqDari(s,q,m,e,0.01);const ekuitas=m+s*(a-e)*q;assert(Math.abs(ekuitas-0.01*a*q)<1e-6,'likuidasi harus terjadi saat ekuitas = margin pemeliharaan');}
// leverage aman harus benar-benar menaruh likuidasi di luar stop
for(let i=0;i<2000;i++){const e=1+Math.random()*9,d=0.005+Math.random()*0.25,s=Math.random()<.5?1:-1,mm=0.004+Math.random()*0.02,st=e*(1-s*d),L=E.levAman(e,st,mm);if(L>1)assert(s*(st-E.likuidasi(e,L,mm,s))>0,'lev aman');}
console.log('LULUS ukuran posisi, likuidasi, dan batas leverage');
// 5. data ekstrem tidak membuat galat
const acak=(m,f)=>{const o={t:[],o:[],h:[],l:[],c:[],v:[]};let p=1;for(let i=0;i<m;i++){const q=Math.max(1e-9,f(p,i));o.t.push(1.6e9+i*3600);o.o.push(p);o.c.push(q);o.h.push(Math.max(p,q)*1.001);o.l.push(Math.min(p,q)*0.999);o.v.push(i%5?10:0);p=q;}return o;};
for(const [nm,f] of [['datar',p=>p],['naik terus',p=>p*1.01],['turun terus',p=>p*0.99],['loncat',(p,i)=>i%50===0?p*(i%100?3:0.3):p*(1+Math.sin(i)*0.01)]])for(const m of [10,71,72,90,300,2000]){const h=acak(m,f),now=h.t[m-1]+3600;const r=E.analisa({h1:h,d1:E.gabung(h,86400),now,harga:h.c[m-1]});if(!r.kurang){for(const s of r.skenario)assert(isFinite(s.entry)&&isFinite(s.stop)&&s.target.every(t=>isFinite(t.p)),nm);E.rekam(r.x,0,0.0005);}}
console.log('LULUS data datar, naik terus, turun terus, loncat, dan sangat pendek');
