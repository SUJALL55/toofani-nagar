"""Makes the lighter files phones download: half-size textures and squeezed models. usage: mobile.py ASSETS PEOPLE_BUILD"""
import sys,os,glob,gzip,shutil
from PIL import Image
A,PB=sys.argv[1:3]; O=A+'/m'; shutil.rmtree(O,ignore_errors=True)
for d in('people','cars','world','cow'): os.makedirs(f'{O}/{d}')
tot=0
for f in sorted(glob.glob(A+'/*/*.webp')):
    d,n=f.split('/')[-2:]
    if d=='m' or n in('leaf.webp','frond.webp'): continue
    im=Image.open(f); w,h=im.size
    if max(w,h)<=512: continue
    k=2; q=88 if d=='people' and not n.startswith('kit') else 82; o=f'{O}/{d}/{n}'; im.resize((w//k,h//k),Image.LANCZOS).save(o,quality=q,method=6,exact=im.mode=='RGBA'); tot+=os.path.getsize(o)
def z(src,dst):
    global tot
    with open(dst,'wb') as f: f.write(gzip.compress(open(src,'rb').read(),9,mtime=0))
    tot+=os.path.getsize(dst)
for f in sorted(glob.glob(A+'/cars/*.bin')): z(f,f'{O}/cars/{os.path.basename(f)}')
for f in sorted(glob.glob(PB+'/*2.bin')):
    n=os.path.basename(f)[:-5]
    if not os.path.exists(f'{PB}/{n}0.bin'): continue
    z(f,f'{O}/people/{n}0.bin'); z(f'{PB}/{n}1.bin',f'{O}/people/{n}1.bin')
print('phone files %.1f MB'%(tot/1e6))
