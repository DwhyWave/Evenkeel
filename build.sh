#!/usr/bin/env bash
# Menyatukan semua berkas menjadi satu halaman: build/index.html
set -e; cd "$(dirname "$0")"; mkdir -p build
python3 - <<'PY'
import base64,json,re
N='vendor/'
def b64(p): return base64.b64encode(open(p,'rb').read()).decode()
font="@font-face{font-family:Inter;font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2')}\n"%b64(N+'inter-latin-opsz.woff2')
h=open('src/index.html',encoding='utf8').read()
logo='self.BPLogo="data:image/png;base64,%s";'%b64('android/res/mipmap-xhdpi/ic_launcher.png')
js=[logo,open(N+'lightweight-charts.standalone.production.js',encoding='utf8').read(),'self.BPUji='+open('test/uji.json').read()+';']+[open('src/'+f+'.js',encoding='utf8').read() for f in ('bahasa','engine','format','narasi','posisi','feed','chart','ikon','kaca','kategori','inti','arus','pasar','siar','kap','nadi','buku','struktur','indikator','ikhtisar','pair','paus','rangka','aliran','whale','analisa','alarm','jurnal','sinyal','portofolio','setelan','komunitas','mulai')]
js='\n;\n'.join(js).replace('</script','<\\/script')
h=h.replace('PEMBUKA','data:image/webp;base64,'+b64('vendor/pembuka.webp')).replace('/*FONT*/',font).replace('/*CSS*/',open('src/style.css',encoding='utf8').read()).replace('/*JS*/',js)
open('build/index.html','w',encoding='utf8').write(h); print('build/index.html',len(h)//1024,'KB')
PY
