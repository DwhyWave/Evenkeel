"""Menyusun kamus: bahasa/mentah/xx.txt (sebaris dengan mentah/_sumber.txt) -> android/assets/bahasa/xx.json, lalu memeriksa kelengkapan dan {penanda}.
Kunci yang sudah tidak dipakai dibuang; kunci baru yang belum diterjemahkan dilaporkan dan jatuh ke bahasa Inggris."""
import json,glob,os,re,sys
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..'); sys.path.insert(0,'bahasa'); from kumpulkan import ambil
KUNCI=ambil(); S=open('bahasa/mentah/_sumber.txt',encoding='utf8').read().split('\n'); S=S[:-1] if S[-1]=='' else S
P=lambda x: sorted(re.findall(r'\{\w+\}',x)); LAMA='android/assets/bahasa/'; salah=0
tambah=json.load(open('bahasa/tambahan.json',encoding='utf8')) if os.path.exists('bahasa/tambahan.json') else {}
def muat(k):
    d={}
    if os.path.exists(f'bahasa/mentah/{k}.txt'):
        a=open(f'bahasa/mentah/{k}.txt',encoding='utf8').read().rstrip('\n').split('\n')
        if len(a)!=len(S): print('JUMLAH BARIS SALAH',k,len(a),'harusnya',len(S)); sys.exit(1)
        d=dict(zip(S,a))
    d.update({x:t[k] for x,t in tambah.items() if k in t}); return d
en=muat('en'); os.makedirs(LAMA,exist_ok=True)
for f in sorted(glob.glob('bahasa/mentah/[a-z]*.txt')):
    k=os.path.basename(f)[:-4]; d=muat(k); o={}; kurang=[]
    for x in KUNCI:
        t=d.get(x) or None
        if not t: kurang.append(x); t=en.get(x)
        if t is None: continue
        if P(t)!=P(x): print('PENANDA BEDA',k,'|',x,'|',t); salah+=1
        o[x]=t
    json.dump(o,open(LAMA+k+'.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':')); print(k,len(o),'teks',os.path.getsize(LAMA+k+'.json')//1024,'KB','| belum diterjemahkan:',len(kurang),kurang[:4])
print('salah:',salah); sys.exit(1 if salah else 0)
