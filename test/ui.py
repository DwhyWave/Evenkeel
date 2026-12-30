import json,os,sys,io,struct,zlib,hashlib
from playwright.sync_api import sync_playwright
NOW=1798452727
def data(**x): d=json.load(open('/tmp/mock.json')); d.update(x); return d
def android(aktif=True,**x):
    c=json.load(open('/tmp/catatan.json'))['catatan']; a=dict(atur=dict(aktif=aktif,daftar=['BTCUSDT','SOLUSDT'],ramai=30),cek=NOW-140,jalan=aktif,notif=True,baterai=True,merek='OPPO CPH2577',catatan=c); a.update(x); return a
def png(nama): # logo koin tiruan: bidang warna polos, hanya untuk menguji tata letak gambar
    h=hashlib.md5(nama.encode()).digest(); w=48; r=bytes([90+h[0]%140,90+h[1]%140,90+h[2]%140]); raw=b''.join(b'\0'+r*w for _ in range(w)); f=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+f(b'IHDR',struct.pack('>IIBBBBB',w,w,8,2,0,0,0))+f(b'IDAT',zlib.compress(raw))+f(b'IEND',b'')
def buka(p,d,w=360,h=800,dpr=2,now=NOW,html='build/index.html',store=None,tema='gelap',hash='',args=(),b=None,font=1,pembuka=False):
    b=b or p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--allow-file-access-from-files',*args])
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,is_mobile=True,has_touch=True,timezone_id='Asia/Jakarta',locale='id-ID')
    g=c.new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e)+' '+str(getattr(e,'stack',''))[:400])); g.on('console',lambda m:err.append('console: '+m.text) if m.type=='error' else None)
    g.route('https://public.mocortech.com/**',lambda r:r.fulfill(status=200,content_type='image/png',body=png(r.request.url)))
    g.clock.install(time=now); g.clock.resume(); st={'bp.kenal':1,'bp.setelan':{'tema':tema,'risikoLama':1,'risiko':.5}}; st.update(store or {})
    g.add_init_script('window.__DATA='+json.dumps(d)+';'+(';'.join(f'localStorage.getItem({json.dumps(k)})||localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v))})' for k,v in st.items())))
    g.add_init_script(path='test/mock.js'); g.add_init_script(path='test/bursa.js'); g.goto('file://'+os.path.abspath(html)+hash); pembuka or g.evaluate("document.getElementById('pembuka')&&document.getElementById('pembuka').remove()"); return b,g,err
def pair(g,t,panel=None):
    g.evaluate('([t,p])=>BP.buka(t,{panel:p})',[t,panel]); g.wait_for_selector('#hasil:not([hidden]), #galat:not([hidden])',timeout=15000); g.wait_for_timeout(700)
