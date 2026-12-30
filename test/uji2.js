// Uji ulang aturan yang SAMA di data yang belum pernah dilihat: 10 koin Binance, 1 jam, 2022-2026.
// node test/uji2.js KOIN... -> /tmp/uji2_KOIN.json berisi semua transaksi beserta keadaan saat masuk
const E=require('../src/engine.js'),fs=require('fs');const D='/home/claude/work/real2/';
for(const p of process.argv.slice(2)){
  const t0=Date.now(),d=JSON.parse(fs.readFileSync(D+p+'USDT.json')),x=E.siapkan(d.h1,d.d1),s=x.h1,idx={};s.t.forEach((t,i)=>idx[t]=i);
  const out=E.rekam(x,0,0.0005).filter(t=>t.hasil!=='jalan').map(t=>{const i=idx[t.t],v=x.i1;return {p,t:t.t,j:t.jenis,s:t.sisi,k:+t.kuat.toFixed(3),r:+t.r.toFixed(4),t1:t.t1?1:0,lama:t.akhir-i,rsi:+(t.sisi>0?v.rsi[i]:100-v.rsi[i]).toFixed(1),atr:+(v.atr[i]/s.c[i]).toFixed(5),vol:v.volr[i]==null?null:+v.volr[i].toFixed(2),adx:v.adx.adx[i]==null?null:+v.adx.adx[i].toFixed(1)}});
  fs.writeFileSync('/tmp/uji2_'+p+'.json',JSON.stringify(out));console.log(p,out.length,'transaksi',((Date.now()-t0)/1000).toFixed(0)+' dtk');
}
