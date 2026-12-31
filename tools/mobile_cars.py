"""Phone copies of the vehicles only: lighter near models, squeezed files, half-size skins. usage: mobile_cars.py ASSETS LITE_BUILD..."""
import sys,os,glob,gzip,json
from PIL import Image
A,*L=sys.argv[1:]; O=A+'/m/cars'; J=A+'/cars/vehicles.json'; info=json.load(open(J)); tot=0
def z(src,dst):
    global tot
    with open(dst,'wb') as f: f.write(gzip.compress(open(src,'rb').read(),9,mtime=0))
    tot+=os.path.getsize(dst)
for d in L:
    for n,v in json.load(open(d+'/vehicles.json')).items(): info[n]['2']=v['0']; z(f'{d}/{n}0.bin',f'{O}/{n}0.bin'); z(f'{A}/cars/{n}1.bin',f'{O}/{n}1.bin')
for f in glob.glob(A+'/cars/*.webp'):
    im=Image.open(f); o=f'{O}/{os.path.basename(f)}'; im.resize((im.width//2,im.height//2),Image.LANCZOS).save(o,quality=82,method=6,exact=im.mode=='RGBA'); tot+=os.path.getsize(o)
json.dump(info,open(J,'w')); print('phone vehicles %.1f MB'%(tot/1e6))
