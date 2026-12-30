"""Data tiruan untuk uji tampilan: candle asli yang waktunya digeser supaya berakhir di NOW. Hanya dipakai di sini, tidak ikut ke aplikasi."""
import json,os,random,sys
W='/home/claude/work/'; NOW=1798452727
def agg(s,d):
    o={k:[] for k in 'tohlcv'}
    for i,t in enumerate(s['t']):
        b=t//d*d
        if not o['t'] or o['t'][-1]!=b:
            for k in 'ohlcv': o[k].append(s[k][i])
            o['t'].append(b)
        else: o['h'][-1]=max(o['h'][-1],s['h'][i]); o['l'][-1]=min(o['l'][-1],s['l'][i]); o['c'][-1]=s['c'][i]; o['v'][-1]+=s['v'][i]
    return o
def halus(s,d,n,seed=1):
    rnd=random.Random(seed); o={k:[] for k in 'tohlcv'}; K=len(s['t']); st=max(0,K-n)
    for i in range(st,K):
        D=3600; m=D//d; a,b,h,l=s['o'][i],s['c'][i],s['h'][i],s['l'][i]; p=a; ih=rnd.randrange(m); il=rnd.randrange(m)
        for j in range(m):
            tgt=a+(b-a)*(j+1)/m; q=b if j==m-1 else min(h,max(l,tgt+(rnd.random()-.5)*(h-l)*.35)); hh=h if j==ih else min(h,max(p,q)+rnd.random()*(h-l)*.08); ll=l if j==il else max(l,min(p,q)-rnd.random()*(h-l)*.08)
            for k,v in zip('tohlcv',(s['t'][i]+j*d,p,hh,ll,q,s['v'][i]/m*(.4+1.2*rnd.random()))): o[k].append(v)
            p=q
    n=len([x for x in o['t'] if x<=NOW]); return {k:o[k][:n] for k in o}
def ambil(f,n=2000):
    d=json.load(open(f)); e=d['h1']['t'][-1]; geser=((NOW-e)//86400+1)*86400
    r={}
    for k in ('h1','d1'):
        t=[x+geser for x in d[k]['t']]; m=[i for i,x in enumerate(t) if x<=NOW]; m=m[-n if k=='h1' else -500:]; r[k]={q:[d[k][q][i] for i in m] for q in 'ohlcv'}; r[k]['t']=[t[i] for i in m]
    return r
def des(p): return 2 if p>=1000 else 3 if p>=100 else 4 if p>=1 else 5 if p>=.1 else 6 if p>=.001 else 8 if p>=.00001 else 10
VOL=dict(BTC=5.21e9,ETH=3.4e9,SOL=1.32e9,MAGMA=6181226,XRP=7.1e8,DOGE=4.8e8,BNB=3.9e8,ADA=2.2e8,LINK=1.9e8,AVAX=1.7e8,DOT=9.6e7)
def buat(penuh=('MAGMA','BTC','SOL','ETH')):
    rnd=random.Random(7); fut={}; sumber={}
    for c in 'BTC ETH SOL XRP DOGE BNB ADA LINK AVAX DOT'.split(): sumber[c]=W+'real2/'+c+'USDT.json'
    for f in sorted(os.listdir(W+'real3')):
        c=f[:-9]
        if c not in sumber and len(sumber)<58: sumber[c]=W+'real3/'+f
    for c,f in sumber.items():
        d=ambil(f); h=d['h1']; p=h['c'][-1]; dc=des(p); vol=VOL.get(c) or 10**rnd.uniform(6.1,7.9); f24=h['c'][-25] if len(h['c'])>24 else p; fu=round(rnd.gauss(.00006,.00016),6); cs=10**max(-4,min(6,round(__import__('math').log10(max(1e-9,1/p)))))
        T=dict(symbol=c+'_USDT',lastPrice=round(p,dc),amount24=vol,holdVol=int(vol*.4/p/cs)+1,lower24Price=round(min(h['l'][-24:]),dc),high24Price=round(max(h['h'][-24:]),dc),riseFallRate=round(p/f24-1,4),indexPrice=round(p*1.0004,dc),fairPrice=round(p*1.0002,dc),fundingRate=fu,riseFallRatesOfTimezone=[round(p/f24-1,4),0,0])
        D=dict(symbol=c+'_USDT',baseCoin=c,contractSize=cs,priceScale=dc,maintenanceMarginRate=.004 if c in('BTC','ETH') else .01,maxLeverage=200 if c=='BTC' else 50 if vol>5e7 else 20,takerFeeRate=.0004,baseCoinIconUrl='https://public.mocortech.com/coin/F%s.png'%c)
        h4=agg(h,14400); x=dict(ticker=T,detail=D,h1={k:h[k][-130:] for k in h},h4={k:[float('%.7g'%v) for v in h4[k][-160:]] if k!='t' else h4[k][-160:] for k in h4},d1={k:d['d1'][k][-130:] for k in d['d1']})
        if c in penuh: x=dict(ticker=T,detail=D,**d); x['h4']=agg(h,14400); x['m15']=halus(h,900,150); x['m5']=halus(h,300,60); x['m1']=halus(h,60,12)
        fut[c+'_USDT']=x
    M=json.load(open(W+'real/MAGMA.json')); x=dict(M); x['h4']=agg(M['h1'],14400); x['m15']=halus(M['h1'],900,150); x['m5']=halus(M['h1'],300,60); x['m1']=halus(M['h1'],60,12)
    x['ticker']={"symbol":"MAGMA_USDT","lastPrice":0.68391,"amount24":6181226,"holdVol":715330,"lower24Price":0.39715,"high24Price":0.69314,"riseFallRate":0.4829,"indexPrice":0.68426,"fairPrice":0.68457,"fundingRate":0.000302,"riseFallRatesOfTimezone":[0.5841,0.465,0.4829]}
    x['detail']={"symbol":"MAGMA_USDT","baseCoin":"MAGMA","contractSize":10,"priceScale":5,"maintenanceMarginRate":0.01,"maxLeverage":20,"takerFeeRate":0.0004,"baseCoinIconUrl":""}; fut['MAGMA_USDT']=x
    fut['TSLASTOCK_USDT']=dict(ticker={**x['ticker'],'symbol':'TSLASTOCK_USDT','lastPrice':301.2,'amount24':9e9},detail={**x['detail'],'symbol':'TSLASTOCK_USDT','baseCoin':'TSLASTOCK'},h1=x['h1'])
    spot={}
    for k,v in fut.items():
        c=k[:-5]; t=v['ticker']
        if c=='TSLASTOCK': continue
        y={'ticker':dict(symbol=c+'USDT',lastPrice=str(t['lastPrice']),priceChangePercent=str(t['riseFallRatesOfTimezone'][0]),highPrice=str(t['high24Price']),lowPrice=str(t['lower24Price']),quoteVolume=str(t['amount24']*.3))}
        for q in ('h1','d1','h4','m15','m5','m1'):
            if q in v: y[q]=v[q]
        spot[c+'USDT']=y
    # koin baru: riwayat pendek
    b=dict(x); b['h1']={k:x['h1'][k][-40:] for k in x['h1']}; b['d1']={k:x['d1'][k][-2:] for k in x['d1']}; b['ticker']={**x['ticker'],'symbol':'BARU_USDT','amount24':1.4e6}; b['detail']={**x['detail'],'symbol':'BARU_USDT','baseCoin':'BARU'}; fut['BARU_USDT']=b
    # label kategori seperti yang dikirim MEXC (bentuk asli dilihat 28 Des 2026)
    PL=dict(BTC=['mainly','layer2','pow'],ETH=['mainly','layer2','0fees'],SOL=['mainly','layer2'],DOGE=['mainly','MEME','0fees'],LINK=['DeFi','web3'],MAGMA=['DeFi'],BARU=['contract-new','MEME'],TSLASTOCK=['Stock','tradfi'],AI16Z=['AIAGENT','MEME'],BANANA=['DeFi'],AXL=['web3'],ALICE=['GameFi','nft'])
    for k,v in fut.items(): v['detail']['conceptPlate']=['mc-trade-zone-'+x for x in PL.get(k[:-5],[])]; v['detail']['isNew']=False
    fut['DOGE_USDT']['detail']['takerFeeRate']=0; fut['ETH_USDT']['detail']['takerFeeRate']=0
    return {'fut':fut,'spot':spot,'now':NOW}
if __name__=='__main__':
    d=buat(); json.dump(d,open('/tmp/mock.json','w')); print(len(d['fut']),'pair',os.path.getsize('/tmp/mock.json')//1024,'KB')
    for c in 'BTC ETH BNB XRP DOGE AVAX SOL ADA LINK DOT'.split():
        r=ambil(W+'real2/'+c+'USDT.json',2600); open('/tmp/q_'+c+'.txt','w').write('\n'.join(str(len(s['t']))+'\n'+'\n'.join(' '.join(map(repr,(s['t'][i],s['o'][i],s['h'][i],s['l'][i],s['c'][i],s['v'][i]))) for i in range(len(s['t']))) for s in (r['h1'],r['d1'])))
