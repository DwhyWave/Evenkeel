import sys; sys.path.insert(0,'test'); from ui import *
with sync_playwright() as p:
    b,g,err=buka(p,data()); g.screenshot(path='/tmp/s0.png'); cari(g,'magmausdt.p')
    g.evaluate("__tik('MAGMA_USDT','Min15',1798452000,0.66787,0.69314,0.66579,0.68391,26476)"); g.wait_for_timeout(1200)
    g.screenshot(path='/tmp/s1.png'); g.screenshot(path='/tmp/s_full.png',full_page=True)
    print('err',err); print(g.evaluate("({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,url:__log.length})")); b.close()
