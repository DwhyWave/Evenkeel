import sys; sys.path.insert(0,'test')
from ui import *
POS={'bp.pos.futures.MAGMAUSDT':{'sisi':-1,'size':1500,'margin':101.2,'avg':.6741,'tp':None,'sl':.7185,'lq':.7366}}
with sync_playwright() as p:
    # kaca penuh di kedua tema, layar tambahan, dan lembar
    d=data(android=android()); st=lambda t: {'bp.setelan':{'tema':t,'risikoLama':1,'risiko':.5,'kaca':'penuh'}}
    b=None
    for tema in ('gelap','terang'):
        b,g,err=buka(p,d,tema=tema,store=st(tema),b=b); g.wait_for_timeout(3500); S=lambda n,**k: g.screenshot(path=f'/tmp/s/2{tema}-{n}.png',**k)
        g.evaluate('scrollTo(0,330)'); g.wait_for_timeout(900); S('pasar-gulir'); pair(g,'BTCUSDT.P'); S('btc'); g.evaluate('scrollTo(0,420)'); g.wait_for_timeout(400); S('btc-gulir'); g.click('#lapisTombol'); g.wait_for_timeout(500); S('lapis'); g.click('#tirai',position={'x':20,'y':20}); g.wait_for_timeout(200)
        g.click('#tabPair [data-t=posisi]'); g.wait_for_timeout(200); g.click('#posisi [data-posisi]'); g.wait_for_timeout(500); S('form'); g.fill('#f_size','70.000'); g.fill('#f_margin','2.6906'); g.wait_for_timeout(100); g.click('[data-l=tutup]')
        g.click('#penuh') if False else None
        g.evaluate("BP.ke('sinyal')"); g.wait_for_timeout(300); g.click('[data-pn=rapor]'); g.wait_for_timeout(500); S('rapor'); g.click('[data-l=tutup]'); g.evaluate("document.querySelector('#sinyalIsi h3:nth-of-type(2)').scrollIntoView()"); g.wait_for_timeout(300); S('sinyal-gulir')
        print(tema,err)
    # pertama kali dibuka, tanpa catatan
    d2=data(android=android(aktif=False,catatan=[],notif=False,baterai=False)); d2['android']['atur']={'aktif':False,'daftar':[]}; b,g,err=buka(p,d2,b=b,store={'bp.kenal':None}); g.wait_for_timeout(5200); g.screenshot(path='/tmp/s/2pertama.png'); g.click('[data-l=tutup]'); g.click('[data-tab=sinyal]'); g.wait_for_timeout(500); g.screenshot(path='/tmp/s/2kosong.png'); print('pertama',err)
    # koin baru dan pair tidak ada
    pair(g,'BARUUSDT.P'); g.screenshot(path='/tmp/s/2baru.png'); pair(g,'TIDAKADAUSDT.P'); g.screenshot(path='/tmp/s/2galat.png'); print('galat',err); b.close()
