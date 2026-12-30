"""Uji login dan Komunitas dengan Firebase tiruan. Semua tulisan diputar ulang terhadap aturan database asli (targaryen)."""
import sys,subprocess; sys.path.insert(0,'test')
from ui import *
G=[]; N=[0]
def cek(n,b,x=''): N[0]+=1; print(('LULUS ' if b else 'GAGAL ')+n+('' if b else '  -> '+str(x)[:400])); (None if b else G.append(n))
T=lambda g,s: g.inner_text(s); m=60000; W=NOW*1000
AWAL=dict(users=dict(b=dict(n='Sari',t=1),c=dict(n='Raka.88',t=1)),names=dict(sari='b'),posts=dict(
  posting01=dict(u='b',x='$BTC masih di bawah resistance, saya tunggu tembus dulu.',t=W-5*m,p='BTC',m=-1,r=dict(c='s'),b=dict(r1=dict(u='c',x='Setuju, volume masih tipis.',t=W-3*m))),
  posting02=dict(u='c',x='<img src=x onerror=alert(1)> gabung sinyal gratis https://t.me/xx',t=W-9*m),
  posting03=dict(u='c',x='SOL kuat sekali hari ini',t=W-90*m,p='SOL',m=1,r=dict(b='a',x='a',y='n')),
  posting04=dict(u='c',x='postingan buruk',t=W-2*m,flags=3)))
JS='test/firebase.js'
import ui
def mulai(p,store=None,tema='gelap',hash=''):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--allow-file-access-from-files']); asli=b.new_context
    def ctx(**k): c=asli(**k); c.add_init_script('window.__AWAL_DB='+json.dumps(AWAL)); c.add_init_script(path=JS); return c
    b.new_context=ctx; return buka(p,data(android=android(catatan=[])),store={'bp.setelan':{'tema':tema,'risikoLama':1,'risiko':.5,'versi':22},**(store or {})},b=b,hash=hash)
S=lambda g,n: g.screenshot(path=f'/tmp/s/k-{n}.png')
CAT=[]
with sync_playwright() as p:
    b,g,err=mulai(p); g.wait_for_timeout(1000); g.click('[data-tab=komunitas]'); g.wait_for_timeout(900); t=T(g,'#kDaftar')
    cek('tamu bisa membaca','masih di bawah resistance' in t and 'Sari' in t and 'Raka.88' in t,t); cek('live',T(g,'#kStatus')=='Live'); cek('postingan berlaporan disembunyikan','postingan buruk' not in t); cek('HTML tidak dijalankan',g.locator('#kDaftar .isiPos img').count()==0 and '<img src=x' in t); cek('peringatan penipuan','Hati-hati penipuan' in t); cek('urut terbaru',g.locator('.pos').nth(0).get_attribute('data-id')=='posting01')
    S(g,'daftar'); g.click('#tabKomunitas [data-t=tren]'); g.wait_for_timeout(200); g.evaluate("__orangLain({'posts/posting99':{u:'b',x:'baru masuk live',t:Date.now()}})"); g.wait_for_timeout(300); cek('postingan orang lain masuk live','baru masuk live' in T(g,'#kDaftar'))
    g.click('#tabKomunitas [data-t=baru]'); g.click('#kTulis'); g.wait_for_timeout(200); cek('tamu diminta masuk','Masuk dengan Google' in T(g,'#lembar')); S(g,'masuk')
    # login: enkripsi di halaman seperti yang dilakukan signin.js
    g.route('https://dwhywave.github.io/**',lambda r:r.fulfill(status=204)); 
    with g.expect_request('https://dwhywave.github.io/**') as q: g.click('[data-k=google]')
    g.wait_for_timeout(200); o=json.loads(g.evaluate("localStorage.getItem('bp.masuk')")); cek('kunci dan tanda sesuai bentuk yang diterima halaman login',len(o['k'])==43 and len(o['s'])>=16)
    SEG="""async([o,uid])=>{const f=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),b=a=>btoa(String.fromCharCode(...a)).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');const k=await crypto.subtle.importKey('raw',f(o.k),'AES-GCM',false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12)),z=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(o.s)},k,new TextEncoder().encode(JSON.stringify({uid,token:'rt-'+uid,name:'Budi',photo:'https://lh3.googleusercontent.com/a/x'}))));return b(new Uint8Array([...iv,...z]))}"""
    d=g.evaluate(SEG,[o,'aku']); g.evaluate("d=>BPmasuk('tandapalsu123456',d)",d); g.wait_for_timeout(150); cek('sesi yang tidak diminta ditolak',g.evaluate('BPKomunitas.akun()') is None)
    g.evaluate("([s,d])=>BPmasuk(s,d)",[o['s'],d]); g.wait_for_timeout(500); cek('masuk, lalu diminta nama','Pilih nama panggilan' in T(g,'#lembar'),T(g,'#lembar')); S(g,'nama')
    g.fill('#kNama','Sari'); g.click('[data-k=nama]'); g.wait_for_timeout(200); cek('nama terpakai ditolak','sudah dipakai' in T(g,'#kNamaG')); g.fill('#kNama','a'); g.click('[data-k=nama]'); cek('nama pendek ditolak','3 sampai 20' in T(g,'#kNamaG')); g.fill('#kNama','Budi.88'); g.click('[data-k=nama]'); g.wait_for_timeout(400); cek('nama tersimpan',g.evaluate('__DB.users.aku.n')=='Budi.88' and g.evaluate("__DB.names['budi-88']")=='aku')
    g.click('#kTulis'); g.wait_for_timeout(200); g.fill('#kTeks','Menunggu $ETH di support'); g.click('[data-m="1"]'); S(g,'tulis'); g.click('[data-k=kirim]'); g.wait_for_timeout(500); t=T(g,'.pos:first-child'); cek('postingan tampil paling atas','Menunggu $ETH' in t and 'Bullish' in t and 'Budi.88' in t and 'ETH' in t,t); i=g.locator('.pos').nth(0).get_attribute('data-id')
    g.clock.fast_forward(20000); g.wait_for_timeout(100); X='[data-id=posting01] '; g.click(X+'[data-reaksi]'); g.wait_for_timeout(100); S(g,'reaksi'); g.click(X+'[data-r=n]'); g.wait_for_timeout(200); cek('reaksi',g.evaluate('__DB.posts.posting01.r.aku')=='n'); g.click(X+'[data-reaksi]'); g.click(X+'[data-r=n]'); g.wait_for_timeout(200); cek('reaksi dibatalkan',g.evaluate('__DB.posts.posting01.r.aku') is None)
    g.click(X+'[data-balasan]'); g.wait_for_timeout(200); cek('balasan tampil','volume masih tipis' in T(g,'#kBalasan')); g.fill('#kB','Sama, saya juga menunggu.'); g.click('[data-k=balas]'); g.wait_for_timeout(300); cek('balasan terkirim sekali',T(g,'#kBalasan').count('Sama, saya')==1 and len(g.evaluate('Object.keys(__DB.posts.posting01.b)'))==2); S(g,'diskusi'); g.click('[data-hb]'); g.wait_for_timeout(200); cek('balasan sendiri dihapus','Sama, saya' not in T(g,'#kBalasan')); g.click('#lembar [data-l=tutup]')
    g.click(X+'[data-orang]'); g.wait_for_timeout(300); cek('profil','Sari' in T(g,'#lembar') and '0 pengikut' in T(g,'#lembar')); S(g,'profil'); g.click('[data-k=ikut]'); g.wait_for_timeout(200); cek('mengikuti',g.evaluate('__DB.followers.b.aku') is True); g.click('#lembar [data-l=tutup]'); g.click('#tabKomunitas [data-t=ikut]'); g.wait_for_timeout(200); t=T(g,'#kDaftar'); cek('tab Mengikuti','masih di bawah' in t and 'SOL kuat' not in t); g.click('#tabKomunitas [data-t=baru]')
    Y='[data-id=posting02] '; g.click(Y+'[data-menu]'); g.click('[data-k=lapor]'); g.wait_for_timeout(150); g.click('[data-a=scam]'); g.wait_for_timeout(300); cek('laporan',g.evaluate('__DB.posts.posting02.flags')==1 and g.evaluate('__DB.reports.posting02.aku')=='scam'); g.click(Y+'[data-menu]'); g.click('[data-k=blokir]'); g.wait_for_timeout(300); cek('blokir menyembunyikan','SOL kuat' not in T(g,'#kDaftar'))
    g.evaluate('window.__tolak=true'); g.click(X+'[data-reaksi]'); g.click(X+'[data-r=s]'); g.wait_for_timeout(250); cek('ditolak server: reaksi kembali dan diberi tahu','Ditolak server' in T(g,'#kabar') and g.locator(X+'[data-reaksi][aria-pressed=true]').count()==0)
    g.click(f'[data-id="{i}"] [data-menu]'); g.click('[data-k=hapus]'); g.click('[data-k=ya]'); g.wait_for_timeout(300); cek('hapus postingan sendiri','Menunggu $ETH' not in T(g,'#kDaftar'))
    g.click('[data-tab=pasar]'); cek('aliran berhenti saat keluar layar',g.evaluate('__alir.length')==0); g.click('.tombolCari'); g.wait_for_timeout(200); cek('cari dari header',g.is_visible('#pair')); pair(g,'BTCUSDT.P','diskusi'); g.wait_for_timeout(500); t=T(g,'#diskusi'); cek('diskusi per pair','Diskusi BTC' in t and 'masih di bawah' in t and 'baru masuk' not in t,t); S(g,'pair'); g.evaluate("BPkembali()"); g.wait_for_timeout(200); g.evaluate("BP.ke('komunitas')"); g.wait_for_timeout(300)
    lebar=g.evaluate("document.documentElement.scrollWidth"); cek('tidak meluber',lebar<=360,lebar)
    g.click('#kAkun'); g.wait_for_timeout(150); g.click('[data-k=hapus]'); g.click('[data-k=hapusakun]'); g.wait_for_timeout(700); cek('akun dihapus',g.evaluate('__DB.users.aku') is None and g.evaluate("__DB.names['budi-88']") is None and g.evaluate('BPKomunitas.akun()') is None)
    CAT=g.evaluate('__tulis'); cek('tanpa galat',not err,err); b.close()
    b,g,err=mulai(p,tema='terang'); g.wait_for_timeout(800); g.evaluate('window.__fbMati=true'); g.click('[data-tab=komunitas]'); g.wait_for_timeout(500); cek('tanpa internet diberitahu','belum bisa dimuat' in T(g,'#kDaftar')); g.evaluate('window.__fbMati=false'); g.wait_for_timeout(2600); cek('menyambung lagi sendiri','masih di bawah' in T(g,'#kDaftar')); S(g,'terang'); cek('tanpa galat, tema putih',not err,err); b.close()
json.dump(CAT,open('/tmp/tulis.json','w')); r=subprocess.run(['node','-e',"""
const T=require('/tmp/aturan/node_modules/targaryen'),fs=require('fs'),R=JSON.parse(fs.readFileSync('komunitas/database.rules.json','utf8'));let g=0;const a=JSON.parse(fs.readFileSync('/tmp/tulis.json'));
a.forEach(z=>{const r=T.database(R,z.sebelum,z.t).as({uid:z.uid,token:{firebase:{sign_in_provider:'google.com'}},provider:'google.com'}).with({debug:false}).update('/',z.d,{now:z.t});if(!r.allowed){g++;console.log('DITOLAK',JSON.stringify(z.d))}});console.log(a.length,'tulisan, ditolak',g);process.exit(g)"""],capture_output=True,text=True); print(r.stdout[-900:],r.stderr[-400:]); cek('semua tulisan diterima aturan asli',r.returncode==0)
print(N[0],'pemeriksaan, gagal',len(G),G)
