"""Mengumpulkan semua teks sumber (bahasa Indonesia) dari kode: T('...') di src/*.js, data-teks/data-label di index.html, Bahasa.t("...") di Java."""
import re,glob,json,sys,os
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..')
def ambil():
    l=[]; 
    def tambah(x):
        if x not in l: l.append(x)
    for f in ['src/index.html']+['src/%s.js'%n for n in 'inti kategori pasar pair paus whale sinyal portofolio setelan mulai posisi feed narasi arus kap nadi buku struktur indikator ikhtisar rangka aliran analisa alarm jurnal komunitas siar engine'.split()]:
        s=open(f,encoding='utf8').read()
        if f.endswith('html'):
            for x in re.findall(r'data-(?:teks|label)="([^"]+)"',s): tambah(x)
        else:
            for x in re.findall(r"\bT\('((?:[^'\\]|\\.)*)'",s): tambah(x.replace("\\'","'"))
    for f in sorted(glob.glob('android/java/id/bedahpair/app/*.java')):
        for x in re.findall(r'(?:Bahasa\.)?\bt\("((?:[^"\\]|\\.)*)"',open(f,encoding='utf8').read()): tambah(x.replace('\\"','"'))
    return l
if __name__=='__main__':
    l=ambil(); open('bahasa/sumber.txt','w',encoding='utf8').write('\n'.join(l)+'\n'); print(len(l),'teks,',sum(len(x.split()) for x in l),'kata')
