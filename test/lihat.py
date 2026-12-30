import sys; sys.path.insert(0,'test')
from ui import *
import os; os.makedirs('/tmp/s',exist_ok=True)
POS={'bp.pos.futures.MAGMAUSDT':{'sisi':-1,'size':1500,'margin':101.2,'avg':.6741,'tp':None,'sl':.7185,'lq':.7366},'bp.pos.futures.BTCUSDT':{'sisi':1,'size':.02,'margin':98.4,'avg':49210.5,'tp':54200,'sl':47575.1,'lq':44510},'bp.pos.spot.SOLUSDT':{'sisi':1,'size':3,'avg':101.2,'tp':None,'sl':None}}
semua='galat' not in sys.argv
with sync_playwright() as p:
    b=None
    for tema in [t for t in ('gelap','terang') if t in sys.argv or len(sys.argv)<2]:
        d=data(android=android()); b,g,err=buka(p,d,tema=tema,store=POS,b=b); g.wait_for_timeout(3800); S=lambda n,**k: g.screenshot(path=f'/tmp/s/{tema}-{n}.png',**k)
        S('pasar'); g.click('[data-tab=sinyal]'); g.wait_for_timeout(600); S('sinyal'); g.click('[data-tab=posisi]'); g.wait_for_timeout(900); S('posisi'); g.click('[data-tab=setelan]'); g.wait_for_timeout(500); S('setelan'); S('setelan-penuh',full_page=True)
        g.click('.tombolCari'); g.wait_for_timeout(400); g.fill('#pair','mag'); g.wait_for_timeout(300); S('cari')
        pair(g,'MAGMAUSDT.P'); S('pair'); S('pair-penuh',full_page=True)
        for x in ('rencana','indikator','whale','posisi'): g.click(f'#tabPair [data-t={x}]'); g.wait_for_timeout(2600 if x=='whale' else 500); S('pair-'+x); S('pair-'+x+'-penuh',full_page=True)
        print(tema,'galat:',err)
    b.close()
