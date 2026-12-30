"""Fits MakeHuman's public-domain (CC0) hair, lashes, clothes and shoes to a body, and packs their photographs into shared sheets.
usage: kit.py PACK DATA OUT   builds kit_c.webp, kit_n.webp, kit_h.webp and eye.webp"""
import sys,os,glob,numpy as np
from PIL import Image,ImageDraw,ImageFilter
PATH=dict(work='clothes/male_casualsuit01',shirt='clothes/male_casualsuit03',tee='clothes/male_casualsuit06',blouse='clothes/female_casualsuit01',brown='clothes/shoes01',black='clothes/shoes04',crop='hair/short01',wavy='hair/short02',side='hair/short04',braid='hair/braid01',lash='eyelashes/eyelashes01',**{f'brow{i}':f'eyebrows/eyebrow{i:03d}' for i in range(1,13)})
# place on a sheet: sheet, x, y, w, h (fractions)
CELL=dict(work=('c',0,0,.5,.5),tee=('c',.5,0,.5,.5),shirt=('c',0,.5,.5,.5),brown=('c',.5,.5,.25,.25),black=('c',.75,.5,.25,.25),crop=('h',0,0,1/3,.5),wavy=('h',1/3,0,1/3,.5),side=('h',2/3,0,1/3,.5),braid=('h',0,.5,1/3,.5),lash=('h',1/3,.5,1/6,.25))
def asset(pack,n):
    d=f'{pack}/{PATH[n]}'; V=[];T=[];F=[];FT=[]
    for l in open(glob.glob(d+'/*.obj')[0]):
        if l[:2]=='v ': V.append(1)
        elif l[:3]=='vt ': T.append([float(x) for x in l.split()[1:3]])
        elif l[:2]=='f ': q=[a.split('/') for a in l.split()[1:]]; q=q if len(q)==4 else q+[q[-1]]; F.append([int(a[0])-1 for a in q]); FT.append([int(a[1])-1 for a in q])
    sc={}; R=[]; hide=set(); mode=0
    for l in open(glob.glob(d+'/*.mhclo')[0]):
        p=l.split()
        if not p or p[0]=='#': continue
        if p[0].endswith('_scale'): sc[p[0][0]]=(int(p[1]),int(p[2]),float(p[3]))
        elif p[0]=='verts': mode=1
        elif p[0]=='delete_verts': mode=2
        elif p[0][0].isalpha(): mode=0 if mode==2 else mode
        elif mode==1: R.append([int(p[0])]*3+[1,0,0,0,0,0] if len(p)==1 else [float(x) for x in p[:9]])
        elif mode==2:
            i=0
            while i<len(p):
                if i+2<len(p) and p[i+1]=='-': hide.update(range(int(p[i]),int(p[i+2])+1)); i+=3
                else: hide.add(int(p[i])); i+=1
    R=np.array(R[:len(V)],float); return dict(F=np.array(F),FT=np.array(FT),T=np.array(T),R=R,sc=sc,hide=hide)
def fit(a,V):
    R=a['R']; i=R[:,:3].astype(int); k=np.array([abs(V[a['sc'][c][0],j]-V[a['sc'][c][1],j])/a['sc'][c][2] for j,c in enumerate('xyz')]); return (V[i]*R[:,3:6,None]).sum(1)+R[:,6:9]*k
def place(n,uv):
    _,x,y,w,h=CELL[n]; return np.stack([x+uv[:,0]*w,y+(1-uv[:,1])*h],1)
def img(pack,n,k,size,mode='RGB'):
    f=glob.glob(f'{pack}/{PATH[n]}/*{k}.png'); return Image.open(f[0]).convert(mode).resize((size,size),Image.LANCZOS) if f else None
def bleed(a,m,n=24): # push colour outwards past the edges so that small sizes don't pick up background
    a=a.copy(); m=m.copy()
    for _ in range(n):
        w=np.zeros(m.shape); s=np.zeros(a.shape)
        for d in((0,1),(0,-1),(1,0),(-1,0)): q=np.roll(m,d,(0,1)); s+=np.roll(a,d,(0,1))*q[...,None]; w+=q
        g=(w>0)&~m; a[g]=s[g]/w[g][:,None]; m|=g
    return a
def sheets(pack,data,out):
    N=2048; C=np.zeros((N,N,3)); C[:]=128; M=np.zeros((N,N,3)); M[:]=(128,128,255)
    for n in('work','tee','shirt','brown','black'):
        a=asset(pack,n); _,x,y,w,h=CELL[n]; z=int(w*N); X,Y=int(x*N),int(y*N); d=np.asarray(img(pack,n,'diffuse',z),float); ao=img(pack,n,'_ao',z); nm=img(pack,n,'normal',z)
        mask=Image.new('L',(z,z),0); D=ImageDraw.Draw(mask)
        for f in a['FT']: D.polygon([(a['T'][i,0]*z,(1-a['T'][i,1])*z) for i in f],fill=255)
        m=np.asarray(mask)>0
        if n in('work','tee','shirt'):
            jean=Image.new('L',(z,z),0); D=ImageDraw.Draw(jean); u=a['T'][a['FT']].mean(1); R=a['R'][a['F'][:,0]]
            jm={'work':(u[:,0]>.36)&(u[:,0]<.73),'tee':(u[:,1]<.57),'shirt':(u[:,1]>.40)&(u[:,0]<.83)&(u[:,1]>.40)}[n]
            if n=='shirt': jm=np.isin(a['F'][:,0],list(comp(a)[1]))
            for f in a['FT'][jm]: D.polygon([(a['T'][i,0]*z,(1-a['T'][i,1])*z) for i in f],fill=255)
            j=np.asarray(jean)>0; L=d@[.3,.59,.11]; o=np.zeros((z,z)); top=m&~j
            if n=='work': t=L/np.median(L[top]); o[top]=(205*np.clip(t,.35,1.25)**.8)[top]
            else: # plain cloth: the printed logo and stripes go, folds stay from the crevice shading
                o[top]=208
            t=L/np.median(L[j]); o[j]=(178*np.clip(t,.25,1.42)**.9)[j]
            if ao is not None: o*=.42+.58*np.clip(np.asarray(ao.convert('L'),float)/235,0,1)
            rg=np.random.default_rng(3); o=o*(1+.05*(rg.random((z,z))-.5)); d=np.repeat(o[...,None],3,2)
        else: d=d*(1.25 if n=='black' else .92)
        C[Y:Y+z,X:X+z]=bleed(d,m); 
        if nm is not None: q=np.asarray(nm,float); q=np.where(m[...,None],q,[128,128,255]); M[Y:Y+z,X:X+z]=q
    Image.fromarray(C.clip(0,255).astype(np.uint8)).save(out+'/kit_c.webp',quality=86,method=4); Image.fromarray(M.astype(np.uint8)).save(out+'/kit_n.webp',quality=88,method=4)
    H=np.zeros((2048,3072,4))
    for n in('crop','wavy','side','braid','lash'):
        _,x,y,w,h=CELL[n]; z=int(w*3072); a=np.asarray(img(pack,n,'diffuse' if n!='lash' else '',z,'RGBA'),float); al=a[...,3]; L=a[...,:3]@[.3,.59,.11]
        if n=='braid': a_=asset(pack,n); k=Image.new('L',(z,z),0); D=ImageDraw.Draw(k); [D.polygon([(a_['T'][i,0]*z,(1-a_['T'][i,1])*z) for i in f],fill=255) for f in a_['FT']]; al=np.asarray(k.filter(ImageFilter.GaussianBlur(2)),float)
        m=al>90; t=np.clip((L+4)/(L[m].mean()+4),.12,2.6)**.6*(120 if n!='lash' else 20); rgb=bleed(np.repeat(t[...,None],3,2),m,40); X,Y=int(x*3072),int(y*2048); H[Y:Y+z,X:X+z,:3]=rgb; H[Y:Y+z,X:X+z,3]=al
        w0=int(z*.23); H[Y+z-int(z*.035):Y+z,X:X+w0,3]*=(n in('braid','lash')); H[Y:Y+int(z*.035),X:X+w0,3]*=(n!='braid')
    Image.fromarray(H.clip(0,255).astype(np.uint8),'RGBA').save(out+'/kit_h.webp',quality=86,method=4,exact=True)
    e=Image.open(data+'/eyes/materials/brown_eye.png').convert('RGB'); w=e.width; e=e.crop((int(w*.053),int(w*.469),int(w*.053)+int(w*.479),int(w*.469)+int(w*.479))); q=np.asarray(e,float); g=q.mean(2,keepdims=True); sat=(q[...,0]-q[...,2])[...,None]; q=np.where(sat>45,g+(q-g)*.55+[4,0,-3],q*[.93,.92,.90]); e=Image.fromarray(q.clip(0,255).astype(np.uint8)) ; e.resize((512,512),Image.LANCZOS).save(out+'/eye.webp',quality=92)
def comp(a):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    F=a['F']; e=np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]); n=len(a['R']); _,c=connected_components(coo_matrix((np.ones(len(e)),e.T),shape=(n,n))); s=np.bincount(c); return [np.where(c==i)[0] for i in np.argsort(-s)]
if __name__=='__main__': sheets(*sys.argv[1:4])
