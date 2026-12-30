// candle asli 2026 untuk memutar ulang pemantau
const fs=require('fs');for(const p of ['BTC','ETH','BNB','XRP','DOGE','AVAX','SOL','ADA','LINK','DOT']){const d=JSON.parse(fs.readFileSync('/home/claude/work/real2/'+p+'USDT.json'));for(const k of ['h1','d1'])for(const q in d[k])d[k][q]=d[k][q].slice(k==='h1'?-6200:-800);
 fs.writeFileSync('/tmp/p_'+p+'.txt',[d.h1,d.d1].map(s=>s.t.length+'\n'+s.t.map((t,i)=>[t,s.o[i],s.h[i],s.l[i],s.c[i],s.v[i]].join(' ')).join('\n')).join('\n'));}
