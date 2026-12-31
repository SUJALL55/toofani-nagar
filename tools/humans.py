"""Builds the people of Toofan Nagar. Body, skins, hair, lashes and western clothes: MakeHuman (CC0). Kurtas, saris, turbans, beards and accessories are made here.
Every face is an invented mix of shape targets, not a likeness of anyone. usage: humans.py DATA SKINS OUT PACK [name...]"""
import sys,os,glob,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,gaussian_filter1d,maximum_filter
from scipy.interpolate import griddata,CubicSpline
from PIL import Image,ImageDraw,ImageFilter
from sdf import *
import kit
import parts as PT
import tailor as TL
DATA,SK,OUT,PACK=sys.argv[1:5]; A=np.abs
BONES=['pelvis','chest','head','uaL','faL','uaR','faR','thL','shL','ftL','thR','shR','ftR']; PAR=[-1,0,1,1,3,1,5,0,7,8,0,10,11]
SKIN,CLOTH,HAIR,PLAIN,EYE,METAL,LEATHER,KIT,STRAND=0,1,2,3,4,5,6,7,8
def hx(s): return np.array([int(s[i:i+2],16) for i in(1,3,5)],float)
LOOKS={
 'chiku':dict(g='male',mus=.55,wt=.42,age=0,race=(.25,.25,.5),h=1.74,skin='young_lightskinned_male_diffuse3',tone=(.80,.70,.62),fit='shirt',top='#d98a14',leg='#2c3f63',trim='#b3204f',hair='crop',tash=.35,scarf=1,pack=1,shoe='#d9d8d2'),
 'meera':dict(g='female',mus=.45,wt=.62,age=.45,race=(.25,.2,.55),h=1.60,skin='middleage_lightskinned_female_diffuse2',tone=(.82,.71,.62),fit='sari',top='#0f7c78',leg='#0f7c78',trim='#d08a12',hair='bun',shoe='#5a3320'),
 'pappu':dict(g='male',mus=.55,wt=.80,age=.35,race=(.2,.2,.6),h=1.72,skin='middleage_lightskinned_male_diffuse2',tone=(.76,.66,.58),fit='shirt',top='#33568f',leg='#33383f',trim='#d5871a',hair='turban',beard=1,tash=1,shoe='#2d211b'),
 'seth':dict(g='male',mus=.35,wt=1.0,age=.6,race=(.2,.2,.6),h=1.68,skin='middleage_lightskinned_male_diffuse2',tone=(.86,.75,.67),fit='kurta',top='#ece4d2',leg='#e9e2d4',trim='#a81d48',hair='side',tash=1,vest='#8b1c3e',chain=1,shoe='#4b2616'),
 'rocky':dict(g='male',mus=.80,wt=.45,age=0,race=(.2,.2,.6),h=1.80,skin='young_lightskinned_male_diffuse3',tone=(.84,.74,.66),fit='shirt',top='#5e2d84',leg='#1d2024',trim='#d9b23a',hair='quiff',stub=1,shades=1,open=1,shoe='#5b3421'),
 'cop':dict(g='male',mus=.60,wt=.62,age=.2,race=(.35,.2,.45),h=1.76,skin='middleage_darkskinned_male_diffuse',tone=(1.05,.96,.88),fit='shirt',top='#a98a55',leg='#9c7d4b',trim='#5a2416',hair='cap',tash=1,belt='#3b2012',badge=1,shoe='#42210f'),
 'goon':dict(g='male',mus=.95,wt=.72,age=.1,race=(.4,.2,.4),h=1.82,skin='young_darkskinned_male_diffuse',tone=(1.02,.94,.88),fit='shirt',top='#1b1c20',leg='#43414a',trim='#c79a1e',hair='crop',stub=1,shades=1,chain=1,shoe='#17120f'),
 'm1':dict(g='male',mus=.5,wt=.40,age=0,race=(.35,.3,.35),h=1.71,skin='young_darkskinned_male_diffuse',tone=(1.12,1.02,.95),fit='shirt',top='#ffffff',leg='#ffffff',trim='#ffffff',hair='crop',tash=.5,slot=1,shoe='#3a2a20'),
 'm2':dict(g='male',mus=.45,wt=.70,age=.4,race=(.45,.30,.25),h=1.66,skin='middleage_darkskinned_male_diffuse',tone=(1.12,1.02,.94),fit='shirt',top='#ffffff',leg='#ffffff',trim='#ffffff',hair='side',tash=1,slot=1,shoe='#2b1d16'),
 'm3':dict(g='male',mus=.45,wt=.50,age=.85,race=(.3,.2,.5),h=1.69,skin='old_darkskinned_male_diffuse',tone=(.98,.97,.94),fit='kurta',top='#ffffff',leg='#ffffff',trim='#ffffff',hair='grey',tash=1,beard=.6,slot=1,shoe='#4b2f1f'),
 'm4':dict(g='male',mus=.6,wt=.6,age=.3,race=(.15,.15,.7),h=1.78,skin='middleage_darkskinned_male_diffuse',tone=(1.22,1.10,1.0),fit='kurta',top='#ffffff',leg='#ffffff',trim='#ffffff',hair='turban',beard=1,tash=1,slot=1,shoe='#3b2417'),
 'f1':dict(g='female',mus=.45,wt=.42,age=0,race=(.3,.3,.4),h=1.60,skin='young_darkskinned_female_diffuse',tone=(1.10,1.0,.94),fit='sari',top='#ffffff',leg='#ffffff',trim='#ffffff',hair='braid',slot=1,shoe='#6a3d24'),
 'f2':dict(g='female',mus=.4,wt=.72,age=.7,race=(.25,.25,.5),h=1.55,skin='old_lightskinned_female_diffuse2',tone=(.78,.67,.58),fit='sari',top='#ffffff',leg='#ffffff',trim='#ffffff',hair='greybun',slot=1,shoe='#4a2c1c')}
# what each person wears from the library, brow shape, skin tone aimed for (sRGB), and the features that make the face theirs
WEAR=dict(chiku=('tee','brown','crop',1,(186,138,106)),meera=('blouse',None,'braid',11,(174,126,97)),pappu=('work','brown',None,8,(164,117,88)),seth=('shirt',None,'side',9,(190,144,113)),rocky=('shirt','black','side',4,(176,128,97)),cop=('work','black','crop',8,(156,110,82)),goon=('tee','black','crop',12,(134,93,69)),m1=('work','brown','crop',2,(146,103,77)),m2=('shirt','black','side',10,(168,121,91)),m3=('shirt',None,'wavy',9,(154,111,85)),m4=('shirt',None,None,3,(166,120,91)),f1=('blouse',None,'braid',5,(162,115,88)),f2=('blouse',None,'braid',7,(176,130,102)))
FACE=dict(chiku='nose/nose-hump-incr .30 nose/nose-point-up .2 chin/chin-bones-incr .3 mouth/mouth-lowerlip-volume-incr .3 mouth/mouth-angles-up .35 head/head-oval .4 cheek/*-cheek-bones-incr .3',
 meera='head/head-round .35 nose/nose-width1-incr .3 mouth/mouth-dimples-in .3 cheek/*-cheek-volume-incr .4 eyes/*-eye-bag-incr .4 nose/nose-nostrils-width-incr .25 mouth/mouth-angles-up .3',
 pappu='head/head-square .5 nose/nose-scale-horiz-incr .4 nose/nose-hump-incr .3 cheek/*-cheek-volume-incr .3 neck/neck-double-incr .3 eyes/*-eye-bag-incr .3 forehead/forehead-scale-vert-incr .2',
 seth='head/head-fat-incr .6 neck/neck-double-incr .8 nose/nose-greek-incr .3 nose/nose-point-down .4 eyes/*-eye-bag-incr .7 mouth/mouth-angles-down .4 cheek/*-cheek-volume-incr .6 mouth/mouth-laugh-lines-in .5',
 rocky='head/head-rectangular .5 chin/chin-width-incr .4 chin/chin-cleft-incr .5 cheek/*-cheek-bones-incr .5 nose/nose-hump-incr .2 cheek/*-cheek-inner-decr .4',
 cop='head/head-square .4 nose/nose-scale-depth-incr .3 nose/nose-hump-incr .5 mouth/mouth-angles-down .3 cheek/*-cheek-inner-decr .3 eyes/*-eye-bag-incr .4 mouth/mouth-laugh-lines-in .4',
 goon='head/head-square .7 chin/chin-jaw-drop-incr .3 nose/nose-width2-incr .5 nose/nose-compression-compress .3 chin/chin-prominent-incr .4 mouth/mouth-angles-down .4 forehead/forehead-nubian-incr .2',
 m1='head/head-triangular .4 nose/nose-width3-incr .3 cheek/*-cheek-inner-decr .5 mouth/mouth-upperlip-volume-incr .3 eyes/*-eye-scale-incr .15 chin/chin-height-decr .2',
 m2='head/head-round .5 nose/nose-volume-incr .4 cheek/*-cheek-volume-incr .4 eyes/*-eye-bag-incr .4 nose/nose-point-down .3 neck/neck-double-incr .4',
 m3='head/head-oval .4 nose/nose-hump-incr .5 nose/nose-point-down .5 cheek/*-cheek-inner-decr .6 eyes/*-eye-eyefold-down .4 mouth/mouth-laugh-lines-in .6 nose/nose-septumangle-decr .3',
 m4='head/head-rectangular .3 nose/nose-greek-incr .5 nose/nose-scale-vert-incr .3 cheek/*-cheek-bones-incr .3 eyes/*-eye-scale-decr .1 forehead/forehead-temple-decr .3',
 f1='head/head-oval .5 nose/nose-scale-horiz-decr .2 nose/nose-hump-incr .15 mouth/mouth-lowerlip-volume-incr .3 eyes/*-eye-scale-incr .25 cheek/*-cheek-bones-incr .3 chin/chin-height-decr .2',
 f2='head/head-round .3 nose/nose-point-down .4 nose/nose-volume-incr .3 eyes/*-eye-bag-incr .6 eyes/*-eye-eyefold-down .4 mouth/mouth-laugh-lines-in .6 neck/neck-double-incr .5 cheek/*-cheek-trans-down .4')
def face(name):
    d=np.zeros((19158,3)); q=FACE[name].split(); rg=np.random.default_rng(sum(map(ord,name))*7)
    L=[(a.replace('*',s),float(w)) for a,w in zip(q[::2],q[1::2]) for s in(('l','r') if '*' in a else('',))]
    for g,n in(('brown',2),('cheek',2),('eye',8),('jaw',3),('mouth',2),('nose',4)): L.append((f"asym/asym-{g}-{rg.integers(1,n+1)}-{'lr'[rg.integers(2)]}",.28))
    for n,w in L:
        for l in open(f'{DATA}/targets/{n}.target'):
            if l[0] not in '#\n' and l.strip(): p=l.split(); d[int(p[0])]+=np.array([float(x) for x in p[1:4]])*w
    return d
def load():
    V=[];T=[];F=[];FT=[];G=[];g=None
    for l in open(DATA+'/3dobjs/base.obj'):
        if l[:2]=='v ': V.append([float(x) for x in l.split()[1:4]])
        elif l[:3]=='vt ': T.append([float(x) for x in l.split()[1:3]])
        elif l[:2]=='g ': g=l.split()[1]
        elif l[:2]=='f ':
            q=[p.split('/') for p in l.split()[1:]]; F.append([int(p[0])-1 for p in q]); FT.append([int(p[1])-1 for p in q]); G.append(g)
    return np.array(V),np.array(T),F,FT,G
def target(n):
    d=np.zeros((19158,3)); 
    for l in open(f'{DATA}/targets/macrodetails/{n}.target'):
        if l[0] in '#\n': continue
        p=l.split(); d[int(p[0])]=[float(x) for x in p[1:4]]
    return d
def shape(V,L):
    o=V.copy(); ages=[('young',1-L['age']),('old',L['age'])]; g=L['g']
    for r,w in zip(('african','asian','caucasian'),L['race']):
        for a,q in ages:
            if w*q>0: o+=target(f'{r}-{g}-{a}')*w*q
    def tri(v,n): return [(f'min{n}',max(0,1-2*v)),(f'average{n}',1-A(2*v-1)),(f'max{n}',max(0,2*v-1))]
    for m,a in tri(L['mus'],'muscle'):
        for w,b in tri(L['wt'],'weight'):
            for ag,q in ages:
                if a*b*q>1e-4: o+=target(f'universal-{g}-{ag}-{m}-{w}')*a*b*q
    return o
def weights(n):
    W=json.load(open(DATA+'/rigs/default_weights.mhw'))['weights']; o=np.zeros((n,13))
    def b(k):
        s='L' if k.endswith('.L') else 'R'
        if k.startswith(('upperleg',)): return 'th'+s
        if k.startswith('lowerleg'): return 'sh'+s
        if k.startswith(('foot','toe')): return 'ft'+s
        if k.startswith(('upperarm','shoulder')): return 'ua'+s
        if k.startswith(('lowerarm','wrist','finger','metacarpal')): return 'fa'+s
        if k.startswith(('pelvis','root','spine05','spine04')): return 'pelvis'
        if k.startswith(('spine','clavicle','breast','neck01')): return 'chest'
        return 'head'
    for k,l in W.items():
        j=BONES.index(b(k))
        for i,w in l:
            if i<n: o[i,j]+=w
    s=o.sum(1); o[s==0,0]=1; return o/o.sum(1,keepdims=True)
def rotab(a,b):
    a,b=a/np.linalg.norm(a),b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def axis(a,t): a=a/np.linalg.norm(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
class Body:
    def __init__(s,L,name):
        V,s.T,F,FT,G=load(); V=shape(V,L)+face(name); J={}; top,shoe,hair,_,_=WEAR[name]; s.kit={n:kit.asset(PACK,n) for n in(top,shoe,hair,'lash',f'brow{WEAR[name][3]}') if n}
        for f,g in zip(F,G):
            if g.startswith('joint-'): J[g[6:]]=V[f].mean(0) if g not in J else J[g[6:]]
        for f,g in zip(F,G):
            if g.startswith('joint-'): J.setdefault(g[6:],V[f].mean(0))
        cube={}
        for f,g in zip(F,G):
            if g.startswith('joint-'): cube.setdefault(g[6:],set()).update(f)
        J={k:V[sorted(v)].mean(0) for k,v in cube.items()}; b=V[:13380]; k=L['h']/np.ptp(b[:,1]); y0=b[:,1].min(); off=np.array([0,-y0,0]); V=(V+off)*k; J={a:(v+off)*k for a,v in J.items()}
        s.F=np.array([f for f,g in zip(F,G) if g=='body']); s.FT=np.array([f for f,g in zip(FT,G) if g=='body']); W=weights(13380); s.W=W; EX=[kit.fit(a,V) for a in s.kit.values()]; cut=np.cumsum([13380]+[len(e) for e in EX]); E0=np.concatenate(EX); dd,nn=cKDTree(V[:13380]).query(E0,5); nw=1/(dd+1e-3*V[:13380].ptp() if False else dd+1e-3); nw/=nw.sum(1,keepdims=True); ext=lambda a:np.concatenate([a,(a[nn]*nw[...,None]).sum(1)]); W=ext(W); s.eye={q:V[sorted(set(sum([f for f,g in zip(F,G) if g==f'helper-{q}-eye'],[])))] for q in 'lr'}
        q0=np.concatenate([V[:13380],E0]); jt={}; WC=json.load(open(DATA+'/rigs/default_weights.mhw'))['weights']; teeth=[V[sorted(set(sum([f for f,g in zip(F,G) if g==f'helper-{t}-teeth'],[])))] for t in('upper','lower')]; s.mouthy=(teeth[0][:,1].min()+teeth[1][:,1].max())/2
        for S,q in(('L','l'),('R','r')):
            for k in range(1,6):
                for sgm in range(1,4):
                    j0,j1=J.get(f'{q}-finger-{k}-{sgm}'),J.get(f'{q}-finger-{k}-{sgm+1}')
                    if j0 is None or j1 is None: continue
                    d=j1-j0; d/=np.linalg.norm(d); pm=np.array([0,-1.,0]) if k>1 else np.array([0,-.75,-.65]); ax=np.cross(d,pm); w=np.zeros(13380)
                    for t in range(sgm,4):
                        for i,v in WC.get(f'finger{k}-{t}.{S}',[]):
                            if i<13380: w[i]+=v
                    an=np.radians(({1:20,2:30,3:20}[sgm]+(k-2)*4)*(1+.10*((k*7+sgm)%3-1))) if k>1 else np.radians({1:8,2:14,3:16}[sgm]); Rf=axis(ax,an); w=ext(np.clip(w,0,1)[:,None]); q0=q0+w*((q0-j0)@Rf.T+j0-q0)
                    for t in range(sgm+1,5):
                        n=f'{q}-finger-{k}-{t}'
                        if n in J: J[n]=(J[n]-j0)@Rf.T+j0
        for S,q in(('L','l'),('R','r')):
            sg=1 if S=='L' else -1; c=J[q+'-clavicle']; w=np.zeros(13381)
            for i,v in WC['clavicle.'+S]: w[min(i,13380)]+=v
            for i,v in WC['shoulder01.'+S]: w[min(i,13380)]+=v*.9
            for b in('upperarm01.','upperarm02.','lowerarm01.','lowerarm02.','wrist.'): 
                for i,v in WC[b+S]: w[min(i,13380)]+=v
            for k in WC:
                if k.endswith('.'+S) and k.startswith(('finger','metacarpal')):
                    for i,v in WC[k]: w[min(i,13380)]+=v
            w=ext(np.clip(w[:13380],0,1)[:,None]); Rz=axis(np.array([0,0,1.]),-sg*.24); q0=q0+w*((q0-c)@Rz.T+c-q0)
            for k in('shoulder','elbow','hand'): J[q+'-'+k]=(J[q+'-'+k]-c)@Rz.T+c
            h,k_,an=J[q+'-upper-leg'],J[q+'-knee'],J[q+'-ankle']; d=an-h; Rl=rotab(d,np.array([sg*.028,-1,d[2]/A(d[1])])*1.0); wl=(W[:,BONES.index('th'+S)]+W[:,BONES.index('sh'+S)]+W[:,BONES.index('ft'+S)])[:,None]; wf=W[:,BONES.index('ft'+S)][:,None]; a2=h+Rl@(an-h); leg=(q0-h)@Rl.T+h; foot=(leg-a2)@Rl+a2; leg=leg*(1-wf)+foot*wf; q0=q0+wl*(leg-q0); J[q+'-knee']=h+Rl@(k_-h); J[q+'-ankle']=a2
        lift=q0[:13380,1].min(); q0[:,1]-=lift; J={a:v-np.array([0,lift,0]) for a,v in J.items()}; s.eye={k:v-np.array([0,lift,0]) for k,v in s.eye.items()}; s.mouthy-=lift; P=q0.copy()
        for S,q in(('L','l'),('R','r')):
            sg=1 if S=='L' else -1; sh,el,ha=J[q+'-shoulder'],J[q+'-elbow'],J[q+'-hand']; R1=rotab(el-sh,np.array([sg*.13,-1,-.03])); el2=sh+R1@(el-sh); h1=R1@(ha-el); R2=rotab(h1,np.array([sg*.02,-1,.16])); tw=axis(R2@h1,sg*.85); R2=tw@R2
            wa=W[:,BONES.index('ua'+S)][:,None]; wf=W[:,BONES.index('fa'+S)][:,None]; P=P+wa*((q0-sh)@R1.T+sh-q0)+wf*(((q0-sh)@R1.T+sh-el2)@R2.T+el2-q0); jt['ua'+S]=sh; jt['fa'+S]=el2; jt['hand'+S]=el2+R2@h1
            jt['th'+S],jt['sh'+S],jt['ft'+S]=J[q+'-upper-leg'],J[q+'-knee'],J[q+'-ankle']
        s.X={n:(P[a:b],W[a:b]) for n,a,b in zip(s.kit,cut[:-1],cut[1:])}; s.top,s.shoe,s.hair=top,shoe,hair; s.hide=set().union(*[a['hide'] for a in s.kit.values()]); P=P[:13380]; W=W[:13380]
        jt['pelvis']=J['pelvis']; jt['chest']=J['spine-2']; jt['head']=J['neck']+np.array([0,.02,0]); s.P,s.J=P,jt; s.Jn=J; T=np.concatenate([s.F[:,[0,1,2]],s.F[:,[0,2,3]]]); s.tri=T; s.N=vnorm(P,T); s.kd=cKDTree(P)
        rg=np.random.default_rng(1); ar=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1); t=T[rg.choice(len(T),260000,p=ar/ar.sum())]; u=rg.random((260000,2)); m=u.sum(1)>1; u[m]=1-u[m]; a=np.c_[1-u.sum(1),u]; s.S=(P[t]*a[...,None]).sum(1); s.SW=(W[t]*a[...,None]).sum(1)
def vnorm(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); o=np.zeros_like(P); [np.add.at(o,T[:,i],n) for i in range(3)]; return o/(np.linalg.norm(o,axis=1,keepdims=True)+1e-12)
class Out:
    def __init__(s): s.lod=[[],[]]
    def add(s,P,N,T,uv,col,kind,ro,W,slot=0,lods=(0,1),al=255):
        if not len(P) or not len(T): print('  empty piece skipped, kind',kind,flush=True); return
        n=len(P); c=np.broadcast_to(np.asarray(col,float),(n,3)); uv=np.zeros((n,2)) if uv is None else uv; f=lambda v:np.broadcast_to(np.asarray(v),(n,)); r=dict(P=P,N=N,T=T,uv=uv,c=c,k=f(kind),r=f(ro),W=W,sl=f(slot),al=f(al)); [s.lod[l].append(r) for l in lods]
def tube(rings,close=(0,0)): # rings: (m,n,3) -> verts, tris, uv-less; wraps around n
    m,n=rings.shape[:2]; I=np.arange(m*n).reshape(m,n); a,b=I[:-1],I[1:]; q=np.roll(a,-1,1),np.roll(b,-1,1); T=np.concatenate([np.stack([a,b,q[0]],-1).reshape(-1,3),np.stack([q[0],b,q[1]],-1).reshape(-1,3)]); return rings.reshape(-1,3),T
def fixn(P,T,N,c): # make normals and winding agree with the outward hint
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); fl=(fn*(P[T].mean(1)-c)).sum(1)<0; T=T.copy(); 
    if fl.mean()>.5: T=T[:,[0,2,1]]; 
    return T,vnorm(P,T)
class Dress:
    """cloth as grids of (height, angle) around the torso or a limb, fitted over the body and allowed to hang"""
    def __init__(s,B): s.B=B
    def fit(s,mask,cen,ys,n,ease,sm=(1.2,1.2)):
        S=s.B.S[mask]; y=S[:,1]; ok=(y<ys[0]+.02)&(y>ys[-1]-.02); S=S[ok]; c=cen(S[:,1]); d=S[:,[0,2]]-c; th=np.arctan2(d[:,0],d[:,1]); r=np.hypot(*d.T); i=np.clip(np.round(np.interp(-S[:,1],-ys,np.arange(len(ys)))).astype(int),0,len(ys)-1); j=np.round((th/(2*np.pi))*n).astype(int)%n; R=np.zeros((len(ys),n)); np.maximum.at(R,(i,j),r)
        for _ in range(14):
            z=R<=0
            if not z.any(): break
            p=np.pad(R,((1,1),(0,0)),mode='edge'); p=np.pad(p,((0,0),(1,1)),mode='wrap'); st=np.stack([p[1:-1,:-2],p[1:-1,2:],p[:-2,1:-1],p[2:,1:-1]]); w=st>0; v=(st*w).sum(0)/np.maximum(w.sum(0),1); R=np.where(z,v,R)
        G=gaussian_filter(R,sm,mode=('nearest','wrap')); return np.maximum(G,R*.985)+ease
    def grid(s,R,ys,cen,n):
        th=np.arange(n)/n*2*np.pi; Y=np.broadcast_to(ys[:,None],R.shape) if ys.ndim==1 else ys; c=cen(Y.ravel()).reshape(R.shape+(2,)); return np.stack([c[...,0]+np.sin(th)*R,Y,c[...,1]+np.cos(th)*R],-1)
    def emit(s,o,G,col,slot,ro=.85,kind=CLOTH,hem=(0,0),wfn=None,uvs=1,lods=(0,1),smooth=2,bones=None):
        m,n=G.shape[:2]; R=[G]
        inn=lambda e,q,y:(lambda c:(e-(e-c)/(np.linalg.norm(e-c,axis=1,keepdims=True)+1e-9)*q+[0,y,0])[None])(e.mean(0))
        if hem[1]: R+=[inn(G[-1],.004,-.001),inn(G[-1],.012,.004),inn(G[-1],.020,.028)]
        if hem[0]: R=[inn(G[0],.020,-.024),inn(G[0],.012,-.004),inn(G[0],.004,.001)]+R
        G=np.concatenate(R); P,T=tube(G); T,N=fixn(P,T,None,G.mean((0,1))); m=G.shape[0]
        W=s.B.W[s.B.kd.query(P,8)[1]].mean(1)
        if bones is not None: q=np.zeros(13); q[[BONES.index(b) for b in bones]]=1; W=W*q+1e-6*q
        W=W.reshape(m,n,13); W=gaussian_filter(W,(smooth,smooth,0),mode=('nearest','wrap','nearest')).reshape(-1,13)
        if wfn: W=wfn(P,W)
        W/=W.sum(1,keepdims=True); per=np.linalg.norm(np.roll(G,-1,1)-G,axis=2).mean(0); u=np.concatenate([[0],np.cumsum(per)[:-1]]); uv=np.stack([np.broadcast_to(u,(m,n)),G[...,1]],-1).reshape(-1,2)
        c=col(P,G) if callable(col) else col; o.add(P,N,T,uv*uvs,c,kind,ro,W,slot,lods); return P,N
def wr(P,a,f,seed=0): return a*(np.sin(P[...,0]*f+3*np.sin(P[...,1]*f*.7+seed)+seed)*np.sin(P[...,1]*f*.9+2*np.sin(P[...,2]*f*.8)+seed*2))
def bias(R,y,ythis,k): pass
def build(name):
    L=LOOKS[name]; B=Body(L,name); o=Out(); D=Dress(B); J=B.J; W=B.W; P0=B.P; sl=1 if L.get('slot') else 0; fem=L['g']=='female'; top,leg,trim=hx(L['top']),hx(L['leg']),hx(L['trim'])
    bi=BONES.index; arm=lambda S:B.SW[:,bi('ua'+S)]+B.SW[:,bi('fa'+S)]; ysh=J['uaL'][1]; hip=J['thL'][1]; knee=J['shL'][1]; ank=J['ftL'][1]; xs=A(J['uaL'][0]); neck=B.Jn['neck']; fatc=np.interp
    tors=lambda y:np.stack([0*y,np.interp(y,[0,hip,B.Jn['spine-3'][1],B.Jn['spine-1'][1],neck[1],3],[J['thL'][2],J['thL'][2],B.Jn['spine-3'][2]-.005,B.Jn['spine-1'][2]+.03,neck[2]+.005,neck[2]+.005])],-1)
    mt=(arm('L')<.42)&(arm('R')<.42)&(B.SW[:,2]<.35)
    nc=64; ytop=neck[1]-.012; ylow=dict(shirt=hip-.035,kurta=knee+.03,sari=ysh-.27)[L['fit']]; ys=np.concatenate([ytop-np.linspace(0,1,13)**1.35*(ytop-ysh+.06),np.linspace(ysh-.075,ylow,30)]); 
    def leghang(P,W2):
        q=np.clip((hip+.02-P[:,1])/.30,0,1); side=np.clip(P[:,0]/.10,-1,1)*.5+.5; X=np.zeros_like(W2); X[:,0]=1-q*.80; X[:,bi('thL')]=q*.80*side; X[:,bi('thR')]=q*.80*(1-side); m=(P[:,1]<hip+.03)[:,None]; return np.where(m,X,W2)
    a=B.kit[B.top]; C=kit.comp(a); Fy=B.X[B.top][0][a['F']].mean(1); sh=np.isin(a['F'][:,0],C[0])
    if B.top=='work': u=a['T'][a['FT']].mean(1); sh=~((u[:,0]>.36)&(u[:,0]<.73)&(Fy[:,1]<hip+.17))
    kurta=L['fit']=='kurta'; bs=(2 if fem else 1)*sl
    if fem:
        wear(o,B,B.top,sh&(Fy[:,1]>ysh-.265),trim,bs,CLOTH,.0015); sari(o,D,B,L,tors,mt,sl,top,trim,ysh,hip,knee,neck,arm)
    else:
        wear(o,B,B.top,sh,top,bs,CLOTH if kurta else KIT,.004 if kurta else .002,leghang if kurta else None); wear(o,B,B.top,~sh,leg,sl if kurta else 2*sl,CLOTH if kurta or name=='cop' else KIT,.006 if kurta else .001)
        B.look=L
        if kurta: skirt(o,B,a,sh,top,sl,hip,knee,leghang)
    if B.shoe: wear(o,B,B.shoe,B.X[B.shoe][0][B.kit[B.shoe]['F']][...,1].max(1)<.092,hx('#ffffff'),0,KIT,0,low=-.003)
    heads(o,B,L,name,sl,trim); shoes(o,B,L,sl)
    skinpart(o,B,L,fem); extras(o,B,L,name,tors,mt,D,ysh,hip,neck,trim,sl); TL.dress(o,B,L,name,dict(ysh=ysh,hip=hip,knee=knee,neck=neck,tors=tors,top=top,leg=leg,trim=trim,vest=getattr(B,'vest',None),skirt=getattr(B,'skirtnet',None),pallu=getattr(B,'pallu',None)),sl); return save(name,o,B,L)
def wear(o,B,n,m,col,sl,kind,off=0,wfn=None,low=None,ro=.85,lods=(0,1),bone=None):
    a=B.kit[n]; P0,W0=B.X[n]; F,FT=a['F'],a['FT']; F,FT=(F,FT) if m is None else (F[m],FT[m]); T0=np.concatenate([a['F'][:,[0,1,2]],a['F'][:,[0,2,3]]]); N0=vnorm(P0,T0); key=np.stack([F.ravel(),FT.ravel()],1); u,iv=np.unique(key,axis=0,return_inverse=True); q=iv.reshape(-1,4); T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    P=P0[u[:,0]]+N0[u[:,0]]*off; W=W0[u[:,0]].copy()
    if bone is not None: W[:]=0; W[:,BONES.index(bone)]=1
    if wfn: W=wfn(P,W)
    if low is not None: P[:,1]=np.maximum(P[:,1],low)
    uv=kit.place(n,a['T'][u[:,1]]) if kind in(KIT,STRAND) else a['T'][u[:,1]]; c=col(P,N0[u[:,0]]) if callable(col) else col; o.add(P,N0[u[:,0]],T,uv,c,kind,ro,W,sl,lods); return P
def LOOKS_VEST(B): return bool(B.look.get('vest'))
def skirt(o,B,a,m,col,sl,hip,knee,wfn): # the kurta grows out of the shirt's own hem
    F=a['F'][m]; P=B.X[B.top][0]; e=np.sort(np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]),1); u,c=np.unique(e,axis=0,return_counts=True); u=u[c==1]; nb={}
    for x,y in u: nb.setdefault(x,[]).append(y); nb.setdefault(y,[]).append(x)
    loops=[]; seen=set()
    for s0 in nb:
        if s0 in seen: continue
        l=[s0]; seen.add(s0)
        while True:
            n=[k for k in nb[l[-1]] if k not in seen]
            if not n: break
            l.append(n[0]); seen.add(n[0])
        loops.append(l)
    loops=[l for l in loops if len(l)>20]; low=min(P[l][:,1].mean() for l in loops); l=max((l for l in loops if P[l][:,1].mean()<low+.05),key=lambda l:np.ptp(P[l][:,0])); Q=P[l]; n=96; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[Q,Q[:1]],axis=0),axis=1))]; t=np.linspace(0,d[-1],n+1)[:-1]; Q=np.stack([np.interp(t,d,np.r_[Q[:,k],Q[:1,k]]) for k in range(3)],1); Q=gaussian_filter1d(Q,1.5,axis=0,mode='wrap'); q0=Q-Q.mean(0); q0[:,1]=0; Q=Q+q0/np.linalg.norm(q0,axis=1,keepdims=True)*.0055+[0,.012,0]; cc=Q.mean(0); tp=o.lod[0][0]; SF=TL.Surf(tp['P'],tp['N'],tp['T'],tp['W'],lambda c,w:w[:,3:7].sum(1)<.45); ga=np.arange(n)/n*2*np.pi; pl_=P[l]; pl_=pl_[(A(pl_[:,0])>.06)|(pl_[:,2]<cc[2])]; yt_=min(max(np.percentile(pl_[:,1],92)+.02,hip+.06),B.J['uaL'][1]-.26); yt_=hip+.024 if LOOKS_VEST(B) else yt_; lg=o.lod[0][1]; LG=TL.Surf(lg['P'],lg['N'],lg['T'],lg['W']); O_=np.stack([0*ga+cc[0],0*ga+yt_,0*ga+cc[2]],1); X_=SF.cast(O_,np.stack([np.sin(ga),0*ga,np.cos(ga)],1))[0]; q0=X_-O_; q0=q0/np.linalg.norm(q0,axis=1,keepdims=True)*(gaussian_filter1d(np.linalg.norm(q0,axis=1),2,mode='wrap')+.0035)[:,None]; Q=O_+q0; r=Q-cc; r[:,1]=0; th=np.arctan2(r[:,0],r[:,2]); yl=knee+.03; R=[]
    dr=np.stack([np.sin(ga),0*ga,np.cos(ga)],1); th=ga; r=q0; rad=np.linalg.norm(q0,axis=1); R0=[]
    for i,s in enumerate(np.linspace(0,1,16)): # wide enough to clear the hips and thighs at every height
        y=yt_*(1-s)+yl*s; k=np.zeros(n)
        for sf in(SF,LG): x_,_,_,h_=sf.cast(np.stack([0*ga+cc[0],0*ga+y,0*ga+cc[2]],1),dr); v_=np.where(h_,np.linalg.norm((x_-[cc[0],y,cc[2]])*[1,0,1],axis=1),0); k=np.maximum(k,v_)
        R0.append(k)
    R0=np.array(R0); R0[1:]=np.maximum.accumulate(R0,0)[1:]*np.linspace(.99,.97,15)[:,None]; R0=np.maximum(gaussian_filter(R0,(1.2,3),mode=('nearest','wrap')),R0*.985)+np.linspace(-.005 if LOOKS_VEST(B) else .003,.008,16)[:,None]
    for i,s in enumerate(np.linspace(0,1,16)):
        y=Q[:,1]*(1-s)+yl*s; f=R0[i]/rad*(1+.015*s); w=(np.sin(th*9+1)*.010+np.sin(th*5-s*2)*.007+np.sin(th*17+s*3)*.003)*s**.7; slit=.0
        R.append(np.stack([cc[0]+r[:,0]*f,y+0*ga,cc[2]+r[:,2]*f],1)+r/np.linalg.norm(r,axis=1,keepdims=True)*(w+.006*min(s*6,1))[:,None])
    e=R[-1]; ci=np.array([cc[0],0,cc[2]]); iw=(ci+(e-ci)*[.955,1,.955]); R.append(e*[1,1,1]+[0,-.002,0]); R.append(iw+[0,.002,0]); R.append(iw+[0,.03,0]); G=np.array(R); V,T=tube(G); T,N=fixn(V,T,None,G.mean((0,1))); W=np.zeros((len(V),13)); W[:,0]=1; o.add(V,N,T,V[:,:2],col,CLOTH,.85,wfn(V,W),sl)
def clip(V,N,W,T,g): # keep the part of a mesh where g>0, cutting triangles along the line
    V,N,W=list(V),list(N),list(W); E={}; R=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in E: t=g[a]/(g[a]-g[b]); E[k]=len(V); V.append(V[a]*(1-t)+V[b]*t); N.append(N[a]*(1-t)+N[b]*t); W.append(W[a]*(1-t)+W[b]*t)
        return E[k]
    for t in T:
        k=[g[i]>0 for i in t]; n=sum(k)
        if n==3: R.append(tuple(t))
        elif n:
            i=k.index(n==1); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]
            if n==1: R.append((a,cut(a,b),cut(a,c)))
            else: p,q=cut(a,b),cut(a,c); R+=[(p,b,c),(p,c,q)]
    R=np.array(R); u,iv=np.unique(R,return_inverse=True); return np.array(V)[u],np.array(N)[u],np.array(W)[u],iv.reshape(-1,3)
def rig(o,V,N,T,col,kind,ro,bone,slot=0,lods=(0,1),uv=None,al=255):
    W=np.zeros((len(V),13)); W[:,BONES.index(bone)]=1; o.add(V,N,T,uv,col,kind,ro,W,slot,lods,al)
def near(B,P,ban=()):
    W=B.W[B.kd.query(P,6)[1]].mean(1); 
    for b in ban: W[:,BONES.index(b)]=0
    return (W+1e-9)/(W+1e-9).sum(1,keepdims=True)
def collar(o,D,B,L,tors,ys,mt,arm,top,trim,sl,neck,ysh,hip,fem):
    if fem or L.get('scarf'): return
    n=48; th=np.arange(n)/n*2*np.pi; f=np.minimum(th,2*np.pi-th); m=(arm('L')<.2)&(arm('R')<.2)&(B.SW[:,2]<.98); yy=np.array([neck[1]+.045,neck[1]+.03,neck[1]+.015,neck[1],neck[1]-.012]); R=D.fit(m,tors,yy,n,.006,(1.5,2)); r=np.minimum(R[1:4].mean(0),.088); tilt=.018*np.cos(th); op=np.exp(-(f/.30)**2)
    k=L['fit']=='kurta'; prof=[(.004,-.018),(.004,.006),(.003,.030),(.007,.031),(.010,.004)] if k else [(.003,-.015),(.003,.022),(.006,.034),(.013,.030),(.024,.004),(.029,-.012)]; G=[]
    for i,(dr,dy) in enumerate(prof): y=neck[1]+.006+dy-tilt-op*(.022+(.05 if L.get('open') else 0)); y=y-(op*.016 if i>=4 and not k else 0); rr=r+dr+op*(.006 if not k else .002)+(op*.014 if L.get('open') else 0); G.append(np.stack([np.sin(th)*rr,y,tors(y)[:,1]+np.cos(th)*rr*1.0],-1))
    G=np.array(G); G=G[:,1:] # leave a gap at the throat
    m_,n_=G.shape[:2]; I=np.arange(m_*n_).reshape(m_,n_); a,b,c,d=I[:-1,:-1],I[1:,:-1],I[:-1,1:],I[1:,1:]; T=np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([c,b,d],-1).reshape(-1,3)]); P=G.reshape(-1,3); N=vnorm(P,T); s=((P-np.array([0,neck[1],neck[2]]))*N).sum(1).mean()
    if s<0: T=T[:,[0,2,1]]; N=-N
    W=np.zeros((len(P),13)); W[:,1]=1; W[:,2]=0; o.add(P,N,T,P[:,[0,1]],top if not k else top*.96,CLOTH,.85,W,sl)
    # button placket and pocket follow the shirt front
    front=lambda y,x=0:surfz(D,o,x,y)
    yb=np.linspace(neck[1]-.05-(.07 if L.get('open') else 0),(hip+.02 if not k else ysh-.24),7 if not k else 4); V=[];
    for y in yb:
        z=front(y); v,t,nn,_=mesh(lambda x,y1,z1:cylz(x,y1,z1,(0,y,z+.0045),.0055,.0016,.002),(-.008,y-.008,z-.002),(.008,y+.008,z+.01),.0022,60); rig(o,v,nn,t,hx('#e8e2d2') if L['top']!='#ffffff' else hx('#d8d0c0'),PLAIN,.35,'chest' if y>hip+.12 else 'pelvis',lods=(0,))
    yy=np.linspace(yb[0]+.03,yb[-1]-.03,26); strip(o,[[front(y)+.0032 for y in yy]],yy,.016,top*.93,sl)
    if not k: 
        yy=np.linspace(ysh-.075,ysh-.185,8); xs=np.linspace(.055,.130,6); G=np.array([[[x,y,front(y,x)+.004] for x in xs] for y in yy]); sheet(o,B,G,top*.95,sl); G=G[:3].copy(); G[...,2]+=.002; G[...,1]=np.interp(np.arange(3),[0,2],[ysh-.072,ysh-.10])[:,None]; sheet(o,B,G,top*.90,sl)
def surfz(D,o,x,y):
    P=o.lod[0][0]['P']; m=P[:,2]>-.02; q=P[m]; d=(q[:,0]-x)**2+(q[:,1]-y)**2; i=np.argsort(d)[:4]; w=1/(d[i]+1e-6); return float((q[i,2]*w).sum()/w.sum())
def sheet(o,B,G,col,sl,kind=CLOTH,ro=.85,ref=None,W=None,lods=(0,1)):
    m,n=G.shape[:2]; I=np.arange(m*n).reshape(m,n); a,b,c,d=I[:-1,:-1],I[1:,:-1],I[:-1,1:],I[1:,1:]; T=np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([c,b,d],-1).reshape(-1,3)]); P=G.reshape(-1,3); N=vnorm(P,T); hint=P-np.array([0,0,B.J['chest'][2]]) if ref is None else P-ref; hint=hint*[1,0,1]
    if (N*hint).sum(1).mean()<0: T=T[:,[0,2,1]]; N=-N
    W=near(B,P,('uaL','uaR','faL','faR')) if W is None else W; W=gaussian_filter(W.reshape(m,n,13),(1.5,1.5,0)).reshape(-1,13); W/=W.sum(1,keepdims=True); o.add(P,N,T,np.stack(np.meshgrid(np.arange(n)*.02,np.arange(m)*.02),-1).reshape(-1,2),col.reshape(-1,3) if np.ndim(col)>1 else col,kind,ro,W,sl,lods)
def strip(o,z,yy,w,col,sl):
    z=np.array(z[0]); G=np.stack([np.stack([np.full_like(yy,x),yy,z-(A(x)>.007)*.0016],-1) for x in(-w,-w*.8,0,w*.8,w)],1); m,n=G.shape[:2]; I=np.arange(m*n).reshape(m,n); a,b,c,d=I[:-1,:-1],I[1:,:-1],I[:-1,1:],I[1:,1:]; T=np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([c,b,d],-1).reshape(-1,3)]); P=G.reshape(-1,3); N=vnorm(P,T)
    if N[:,2].mean()<0: T=T[:,[0,2,1]]; N=-N
    W=np.zeros((len(P),13)); q=np.clip((P[:,1]-P[:,1].min())/(np.ptp(P[:,1])+1e-6)*1.6-.2,0,1); W[:,1]=q; W[:,0]=1-q; o.add(P,N,T,P[:,:2],col,CLOTH,.85,W,sl,(0,))
def sari(o,D,B,L,tors,mt,sl,top,trim,ysh,hip,knee,neck,arm):
    n=112; th=np.arange(n)/n*2*np.pi; yw=B.Jn['spine-3'][1]+.045; ys=np.concatenate([np.linspace(yw,hip,9),np.linspace(hip-.03,.018,28)]); m=(arm('L')<.3)&(arm('R')<.3)&~((B.S[:,1]<.10)); m2=m; R=D.fit(m2,tors,ys,n,.014,(1.2,3)); ih=9; hipR=gaussian_filter1d(R[7:11].max(0),4,mode='wrap')
    for i in range(ih,len(ys)): d=ys[ih]-ys[i]; R[i]=np.maximum(R[i]*0+hipR*(1-.16*min(d/.55,1))+.0,R[i]*.96)
    R=gaussian_filter(R,(1.5,2),mode=('nearest','wrap')); f=(th+np.pi)%(2*np.pi)-np.pi; pl=np.exp(-((f-.12)/.36)**2); q=np.clip((yw-ys)/(yw),0,1)[:,None]; saw=A(((f-.12)*7.2)%1-.5)*2; R=R+pl*(saw*.030*q**.7+.012+.045*q**1.5)+(1-pl)*(.006*np.sin(f*9+ys[:,None]*5)+.004*np.sin(f*17-ys[:,None]*9))*q
    G=D.grid(R,ys,tors,n); b=.055
    def col(P,GG): y=P[:,1]; e=(y<.018+b)|((y<.018+b+.02)&(y>.018+b+.009)); return np.where(e[:,None],trim if not sl else hx('#ffffff'),top if not sl else hx('#ffffff'))
    def wfn(P,W):
        q=np.clip((hip+.03-P[:,1])/.25,0,1); s=np.clip(P[:,0]/.09,-1,1)*.5+.5; kn=np.clip((knee+.12-P[:,1])/.30,0,1); X=np.zeros_like(W); X[:,0]=1-q*.85; t=q*.85; X[:,7]=t*s*(1-kn*.75); X[:,8]=t*s*kn*.75; X[:,10]=t*(1-s)*(1-kn*.75); X[:,11]=t*(1-s)*kn*.75; m=P[:,1]>hip+.03; X[m]=W[m]; return X
    P,N=D.emit(o,G,col,sl,.6,hem=(0,1),bones=['pelvis','chest','thL','thR','shL','shR'],wfn=wfn); 
    r=o.lod[0][-1]; B.skirtnet=(r['P'][:n*len(ys)].reshape(len(ys),n,3),r['W'][:n*len(ys)].reshape(len(ys),n,13))
    if sl: r=o.lod[0][-1]; e=(r['P'][:,1]<.018+b)|((r['P'][:,1]<.018+b+.02)&(r['P'][:,1]>.018+b+.009)); r['sl']=np.where(e,2,1)
    # the sari's free end: up from the right hip, across the front, over the left shoulder and down the back
    yy=np.linspace(neck[1]+.0,yw-.06,34); Rt=gaussian_filter(D.fit(mt,tors,yy,96,.0,(1.5,3)),(1,2),mode=('nearest','wrap'))
    def out(P,off):
        y=P[...,1]; c=tors(y.ravel()).reshape(y.shape+(2,)); dx,dz=P[...,0]-c[...,0],P[...,2]-c[...,1]; r=np.hypot(dx,dz)+1e-9; t=np.arctan2(dx,dz)%(2*np.pi)/(2*np.pi)*96; i=np.clip(np.interp(-y,-yy,np.arange(34)),0,32.99); i0=i.astype(int); fi=i-i0; j0=t.astype(int)%96; fj=t-t.astype(int); g=lambda a,b:Rt[a,b%96]; rr=(g(i0,j0)*(1-fj)+g(i0,j0+1)*fj)*(1-fi)+(g(i0+1,j0)*(1-fj)+g(i0+1,j0+1)*fj)*fi; k=np.maximum(r,rr+off)/r; return np.stack([c[...,0]+dx*k,y,c[...,1]+dz*k],-1)
    xs=A(B.J['uaL'][0]); yS=ysh+.066; z0=B.J['uaL'][2]; w=yw-.03
    U=np.array([[-.17,w+.10,.02],[-.10,w+.16,.13],[.0,ysh-.05,.16],[.055,ysh+.02,.10],[.062,yS+.018,z0+.0],[.055,ysh+.02,-.12],[.045,ysh-.12,-.16],[.03,w-.02,-.17],[.02,hip-.12,-.19],[.02,hip-.30,-.19]]); Lw=np.array([[-.17,w-.03,.02],[-.06,w-.01,.15],[.10,w+.05,.14],[.150,ysh-.11,.10],[.158,yS-.018,z0+.0],[.155,ysh-.05,-.10],[.150,ysh-.16,-.13],[.145,w-.04,-.15],[.14,hip-.13,-.17],[.14,hip-.31,-.17]]); t=np.linspace(0,1,10); tt=np.linspace(0,1,66); U,Lw=CubicSpline(t,U)(tt),CubicSpline(t,Lw)(tt); v=np.linspace(0,1,25)[None,:,None]; G=U[:,None]*(1-v)+Lw[:,None]*v; vv=v[0,:,0]
    fold=np.sin(vv*np.pi*7+np.sin(tt[:,None]*5)*.8); G=out(G,.020+.0*G[...,0]); c=np.concatenate([np.zeros((66,25,1)),G[...,1:2],tors(G[...,1].ravel()).reshape(66,25,2)[...,1:]],-1); d=G-c; d/=np.linalg.norm(d,axis=-1,keepdims=True)+1e-9; topk=np.exp(-((tt[:,None]-.44)/.09)**2)[...,None]; d=d*(1-topk)+np.array([.25,1,0])*topk; d/=np.linalg.norm(d,axis=-1,keepdims=True); amp=.0065+.004*np.clip(tt[:,None]-.5,0,1)*2; G=G+d*((fold*amp+.004)[...,None]); G=gaussian_filter(G,(1,.0,0)); bl=o.lod[0][0]; S_=TL.Surf(bl['P'],bl['N'],bl['T'],bl['W']); lift=(fold*amp+.009)
    for it in range(2): # nowhere may the blouse show through: push up on the shoulder, forward on the chest, back behind
        F_=G.reshape(-1,3); y_,_,_,h_=S_.cast(np.stack([F_[:,0],0*F_[:,0]+ysh-.12,F_[:,2]],1),(0,1,0)); k_=(A(tt[:,None]-.42)<.17)*np.ones((1,25)); m_=(h_&(k_.ravel()>0)&(y_[:,1]-F_[:,1]<.040)); F_[m_,1]=np.maximum(F_[m_,1],y_[m_,1]+lift.ravel()[m_])
        for sg,mm in((1,(tt[:,None]<.40)*np.ones((1,25))),(-1,(tt[:,None]>.46)*np.ones((1,25)))): z_,_,_,h_=S_.cast(np.stack([F_[:,0],F_[:,1],0*F_[:,0]+B.J['uaL'][2]],1),(0,0,sg)); m_=h_&(mm.ravel()>0); F_[m_,2]=np.where(sg>0,np.maximum(F_[m_,2],z_[m_,2]+lift.ravel()[m_]),np.minimum(F_[m_,2],z_[m_,2]-lift.ravel()[m_]))
        G=gaussian_filter(F_.reshape(66,25,3),(1.1,.5,0))
    e=(vv>.90)|(vv<.06); C=np.broadcast_to(np.where((e|(tt[:,None]>.90)|((tt[:,None]>.86)&(tt[:,None]<.88)))[...,None],trim,top),(66,25,3)); W=near(B,G.reshape(-1,3),('faL','faR','uaR','uaL','head','shL','shR','ftL','ftR')); hang=G.reshape(-1,3); m=(hang[:,1]<w)&(hang[:,2]<0); W[m]=0; q=np.clip((w-hang[m,1])/.3,0,1); W[m,1]=1-q; W[m,0]=q
    sheet(o,B,G,C,sl,ro=.6,W=W); r=o.lod[0][-1]; B.pallu=(G,r['W'].reshape(66,25,13))
    if sl: r['sl']=np.where(np.broadcast_to((e|(tt[:,None]>.90)),(66,25)).ravel(),2,1)
def headmap(B):
    P=B.P; h=B.Jn['head']; return P,h
def facepts(B):
    P=B.P; el,er=B.eye['l'].mean(0),B.eye['r'].mean(0); return el,er
def heads(o,B,L,name,sl,trim):
    P,W=B.P,B.W; el,er=facepts(B); e=(el+er)/2; yt=P[W[:,2]>.5][:,1].max(); H=yt-e[1]; hw=A(P[(W[:,2]>.9)&(A(P[:,1]-e[1]-.04)<.02)][:,0]).max(); hd=W[:,2]>.55; zc=P[hd&(P[:,1]>e[1]+.03)][:,2]; zm=(zc.max()+zc.min())/2; HD=dict(e=e,yt=yt,H=H,hw=hw,zm=zm,zf=zc.max(),zb=zc.min()); B.HD=HD
    kind=L['hair']; grey=kind in('grey','greybun'); hc=hx('#8f8b86' if grey else '#120d0b')
    # hair-bearing scalp: above a hairline that dips at the temples and runs behind the ears
    x,y,z=P.T; f=(z-zm)/(HD['zf']-zm); line=np.where(f>.0,e[1]+H*np.interp(f,[0,.30,.62,1.0],[.02,.24,.52,.56 if L['g']=='male' else .60])-H*np.clip(f-.45,0,1)*(.30 if L['g']=='male' else .62)*(A(x)/hw)**2.6+.012*np.exp(-(x/.018)**2)*(kind=='side'),e[1]+np.interp(f,[-1,-.35,0],[-.085,-.055,-.03 if L['g']=='male' else .0])); line=line-.006; ear=(A(x)>hw*.86)&(y<e[1]+.028)&(f>-.45)&(f<.32); sc=hd&(y>line)&~ear; q=B.tri; keep=sc[q].all(1); T=q[keep]; used,inv=np.unique(T,return_inverse=True); T=inv.reshape(-1,3); S=P[used]; N=B.N[used]; edge=np.clip((S[:,1]-line[used])/.022,0,1)
    def shell(h,flow,layers,ro,al0=1.0,lods=(0,),seed=0,smooth=0):
        for i in range(layers):
            k=(i+1)/layers; hh=h(S) if callable(h) else h; d=N*(1-.35*k)+flow(S)*k*.55; d/=np.linalg.norm(d,axis=1,keepdims=True); V=S+d*(hh*k*np.clip(edge*1.3,.05,1))[:,None]+N*.0012; rig(o,V,vnorm(V,T) if i==layers-1 else N,T,hc*(.62+.45*k),HAIR,ro,'head',lods=(0,1) if i==0 else lods,uv=np.stack([S[:,0]*1+S[:,2]*.35,S[:,1]*.3+S[:,2]],1)+4,al=np.maximum(255*(i/max(layers,1))*al0,240*(1-edge)**.8).astype(int))
    if L['g']=='female':
        dark=hx('#b4afa9') if grey else hx('#3d332e'); base=hx('#9a958f') if grey else hx('#1c1512'); T_=T; S_,N_,E_=S,N,edge
        for _ in range(2):
            e_=np.sort(np.concatenate([T_[:,[0,1]],T_[:,[1,2]],T_[:,[2,0]]]),1); ue,ix=np.unique(e_,axis=0,return_inverse=True); ix=ix.ravel().reshape(3,-1).T+len(S_); S_=np.concatenate([S_,S_[ue].mean(1)]); N_=np.concatenate([N_,N_[ue].mean(1)]); E_=np.concatenate([E_,E_[ue].mean(1)]); a_,b_,c_=T_.T; d_,f_,g_=ix.T; T_=np.concatenate([np.stack(q,1) for q in((a_,d_,g_),(d_,b_,f_),(g_,f_,c_),(d_,f_,g_))])
        N_=N_/np.linalg.norm(N_,axis=1,keepdims=True); fz=np.clip((S_[:,2]-zm)/(HD['zf']-zm),0,1); ax=A(S_[:,0]); idn=np.arctan2(ax,S_[:,1]-e[1])+.55*fz*np.exp(-ax/.030); rg=.55*np.sin(idn*46)+.30*np.sin(idn*97+1.3)+.22*np.sin(idn*181+S_[:,1]*30); part=np.exp(-(S_[:,0]/.0030)**2)*np.clip((S_[:,2]-zm+.015)/.02,0,1); hh=(.0135*np.clip(E_,0,1)**.55*(1-.80*part)+.0013*rg*np.clip(E_*2,0,1)); V=S_+N_*(hh+.0008)[:,None]; cl=base*(1+.26*rg-.0*part)[:,None]*(1-.0*part)[:,None]; cl=cl*(1-part[:,None]*.35); rig(o,V,vnorm(V,T_),T_,cl,HAIR,.36,'head',uv=np.stack([idn*.09,S_[:,2]*.25+S_[:,1]*.1],1)+4,al=(250*(1-np.clip(E_*2.2,0,1))**1.2).astype(int))
        if L['trim'] is not None and name!='f2': # vermilion in the parting
            pass
    if B.hair:
        dark=hx('#b4afa9') if grey else hx('#3d332e'); a=B.kit[B.hair]; Q=B.X[B.hair][0]; fm=None; fy=Q[a['F']].mean(1)
        if kind=='cap': fm=fy[:,1]<e[1]+H*.46
        if kind in('bun','greybun'): fm=np.zeros(len(a['F']),bool)
        if kind=='braid': fm=(Q[a['F']][...,2].max(1)<zm-.035)&(fy[:,1]<e[1]+.01)
        def wb(P,W): 
            q=np.clip((e[1]-.115-P[:,1])/.10,0,1)*(P[:,2]<zm); X=np.zeros_like(W); X[:,2]=1-q; X[:,1]=q; return X
        if fm is None or fm.any(): wear(o,B,B.hair,fm,dark,0,STRAND,.0015,wb,ro=.42)
    wear(o,B,'lash',None,hx('#2a2220'),0,STRAND,0,ro=.6,lods=(0,),bone='head')
    if kind in('crop','grey','side','quiff','braid'): pass
    elif kind in('bun','greybun','braid'):
        by=e[1]+.005; bz=HD['zb']-.012
        if kind!='braid':
            f=lambda x,y,z:smin(ell(x,y,z,(0,by,bz-.012),(.052,.050,.042)),A(hyp(x,y-by)-.030)*.9+A(z-bz+.03)*.7-.018,.02)+.0015*np.sin(np.arctan2(x,y-by)*5+hyp(x,y-by)*160); V,Tt,Nn,_=mesh(f,(-.07,by-.07,bz-.07),(.07,by+.07,bz+.05),.008,1800); ta=A(np.arctan2(V[:,0],V[:,1]-by))/np.pi; rig(o,V,Nn,Tt,dark,STRAND,.42,'head',uv=np.stack([2/3+(.18+.25*np.clip(hyp(V[:,0],V[:,1]-by)/.07,0,1))/3,(.16+.30*ta)*.5],1))
            if not grey: ring=[(np.cos(a)*.056,by+np.sin(a)*.054,bz+.004-.006*np.sin(a*3)) for a in np.linspace(0,2*np.pi,30)[:-1]]
        else:
            cs=[np.array([0.0,by-.02-i*.026,bz-.004-.008*np.sin(i*.35)-(.012 if i>2 else 0)]) for i in range(17)]; f=lambda x,y,z:np.minimum.reduce([smin(ell(x,y,z,c+np.array([.010*(1 if i%2 else -1),0,0]),(.0185*(1-.025*i),.021,.016*(1-.02*i))),1e3,.01) for i,c in enumerate(cs)]); V,Tt,Nn,_=mesh(f,(-.05,cs[-1][1]-.04,bz-.06),(.05,by+.02,bz+.04),.0065,2600); W2=np.zeros((len(V),13)); q=np.clip((by-.05-V[:,1])/.12,0,1); W2[:,2]=1-q; W2[:,1]=q; o.add(V,Nn,Tt,np.stack([V[:,0]+V[:,1]*.5,V[:,2]],1)+4,hc,HAIR,.42,W2); ring=[(np.cos(a)*.030,by-.012+np.sin(a)*.024,bz-.012) for a in np.linspace(0,2*np.pi,18)[:-1]]
        if not grey:
            f=lambda x,y,z:np.minimum.reduce([ell(x,y,z,c,(.0085,.0085,.0085)) for c in ring]); r=np.array(ring); V,Tt,Nn,_=mesh(f,r.min(0)-.012,r.max(0)+.012,.0045,2400); rig(o,V,Nn,Tt,hx('#f3efe0'),PLAIN,.8,'head')
    if kind=='turban':
        top_=yt+.0; cx,cy=0,zm; rx,rz=hw+.012,(HD['zf']-HD['zb'])/2+.012
        def f(x,y,z):
            ys_=y-(e[1]+H*.50)-.16*(z-zm)*-1; a=np.arctan2(x,z-zm); d=ell(x,y,z,(0,e[1]+H*.60,zm-.006),(rx+.013,H*.76,rz+.012)); d=smax(d,-(y-(e[1]+H*.31+.055*np.cos(a)*0+.03*np.clip(np.cos(a),0,1)-.05*np.clip(-np.cos(a),0,1))),.02); v=(y-e[1])/H; s=np.sign(x)*1.0; w=v*4.6+A(x)*7*np.clip(np.cos(a),-.2,1)-.0; return d-.008*np.sqrt(A(np.sin(w*np.pi)))*np.clip(1.4-v,0,1)
        V,Tt,Nn,_=mesh(f,(-rx-.05,e[1]-.02,zm-rz-.05),(rx+.05,yt+.11,zm+rz+.05),.0065,9000); v=(V[:,1]-e[1])/H; w=np.sqrt(A(np.sin((v*4.6+A(V[:,0])*7*np.clip(np.cos(np.arctan2(V[:,0],V[:,2]-zm)),-.2,1))*np.pi))); rig(o,V,Nn,Tt,(trim if not sl else hx('#ffffff'))*(.70+.32*w)[:,None],CLOTH,.8,'head',2*sl,uv=np.stack([np.arctan2(V[:,0],V[:,2]-zm)*.1,V[:,1]],1)+4)
    if kind=='cap':
        yc=e[1]+H*.50; rx,rz=hw+.010,(HD['zf']-HD['zb'])/2+.012; el2=lambda x,z,a,b:(np.sqrt((x/a)**2+((z-zm)/b)**2)-1)*min(a,b)
        band=lambda x,y,z:smax(el2(x,z,rx,rz),A(y-yc-.018-.10*(z-zm)*.4)-.022,.006); V,Tt,Nn,_=mesh(band,(-rx-.02,yc-.03,zm-rz-.02),(rx+.02,yc+.07,zm+rz+.02),.008,900); rig(o,V,Nn,Tt,hx('#22160f'),CLOTH,.8,'head')
        cr=lambda x,y,z:smax(smax(el2(x,z,rx+.030,rz+.030)-.0*(y),A(y-yc-.052-.26*np.maximum(z-zm,0)*.5)-.022,.030),-(y-yc-.030),.01); V,Tt,Nn,_=mesh(cr,(-rx-.05,yc+.02,zm-rz-.05),(rx+.05,yc+.14,zm+rz+.05),.009,1800); rig(o,V,Nn,Tt,hx('#a88955'),CLOTH,.8,'head'); zf=zm+rz
        br=lambda x,y,z:smax(smax(el2(x,z-.018,rx*.98,rz+.045),-(el2(x,z,rx-.004,rz-.004)),.004),np.maximum(A(y-(yc+.002)+.55*(z-zf)+.9*x*x)-.0052,-(z-zf+.05)),.003); V,Tt,Nn,_=mesh(br,(-rx-.03,yc-.09,zf-.06),(rx+.03,yc+.05,zf+.08),.005,1800); rig(o,V,Nn,Tt,hx('#0f0c0b'),LEATHER,.22,'head'); V,Tt,Nn,_=mesh(lambda x,y,z:ell(x,y,z,(0,yc+.058,zf+.032),(.018,.020,.006)),(-.022,yc+.03,zf+.015),(.022,yc+.085,zf+.045),.004,300); rig(o,V,Nn,Tt,hx('#d0a640'),METAL,.25,'head')
    # moustache, beard: thin layered shells over the lower face
    if L.get('beard') or L.get('tash'):
        mx,my,mz=mouth(B); bc=hx('#8f8a84') if grey else hx('#1b1310'); sm=lambda v,a,b:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
        def fur(mf,h,n,flow,ro=.55,sub=2):
            tr=B.tri[(hd&(P[:,2]>zm-.03)&(P[:,1]<e[1]+.03)&(P[:,1]>my-.10))[B.tri].all(1)]; u,iv=np.unique(tr,return_inverse=True); T=iv.reshape(-1,3); S,N=P[u],B.N[u]
            for _ in range(sub):
                E=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1); ue,ix=np.unique(E,axis=0,return_inverse=True); ix=ix.ravel().reshape(3,-1).T+len(S); S=np.concatenate([S,S[ue].mean(1)]); N=np.concatenate([N,N[ue].mean(1)]); a,b,c=T.T; d,f,g=ix.T; T=np.concatenate([np.stack(q,1) for q in((a,d,g),(d,b,f),(g,f,c),(d,f,g))])
            N/=np.linalg.norm(N,axis=1,keepdims=True); w=mf(S); T=T[(w[T]>.02).any(1)]; u,iv=np.unique(T,return_inverse=True); T=iv.reshape(-1,3); S,N,w=S[u],N[u],w[u]; fl=flow(S)
            for i in range(n):
                k=(i+1)/n; d=N*(1-.55*k)+fl*k*.9; d/=np.linalg.norm(d,axis=1,keepdims=True); rig(o,S+d*(h*k*np.sqrt(w))[:,None]+N*.0005,N,T,bc*(.75+.45*k),HAIR,ro,'head',lods=(0,1) if i==0 else (0,),uv=np.stack([S[:,0]*1.9+fl[:,0]*S[:,1]*-1.2,S[:,1]*.8+S[:,2]*.4],1)+4,al=np.clip(255*(1-w*(1.02-.80*k)),0,255).astype(int))
        def tash(S):
            x,d=A(S[:,0]),S[:,1]-my; wd,th,dr={'seth':(.036,.0062,.9),'cop':(.033,.0058,.5),'m2':(.031,.0050,.2),'m1':(.027,.0032,.1),'pappu':(.036,.0056,.8)}.get(name,(.033,.0050,.5)); mid=.0145-.07*x-50*dr*np.maximum(x-.020,0)**2; half=th*np.interp(x/wd,[0,.10,.5,.8,1.],[.45,.95,1.,.75,.0]); return (1-sm(A(d-mid),half*.55,half*1.25+1e-5))*(x<.040)*(S[:,2]>mz-.034)
        def beard(S):
            x,d=A(S[:,0]),S[:,1]-my; lipgap=1-(1-sm(d,-.016,-.011))*0-sm(d,-.017,-.011)*(1-sm(x,.024,.033)); cheek=np.interp(S[:,2],[zm-.01,zm+.03,mz-.03,mz],[e[1]-.018-my,e[1]-.040-my,.012,.002]); up=1-sm(d,cheek-.006,cheek+.004); lo=sm(d,-.075,-.055); back=sm(S[:,2],zm-.012,zm+.004)*(1-0*x); return lipgap*up*lo*back
        if L.get('tash') and name!='chiku': fur(tash,.0030+.0025*min(L['tash'],1),7,lambda S:np.stack([np.sign(S[:,0])*.9,-.75+0*S[:,0],.0*S[:,0]],1))
        if L.get('beard'): fur(beard,.009+.017*(L['beard'] if name!='m3' else .25),9,lambda S:np.stack([np.sign(S[:,0])*.15,-1+0*S[:,0],.15+0*S[:,0]],1),sub=1)
def mouth(B):
    J=[0,B.mouthy]; P=B.P; m=(A(P[:,0])<.012)&(A(P[:,1]-J[1])<.03)&(B.W[:,2]>.5); z=P[m][:,2].max(); return np.array([0,J[1],z])
def shoes(o,B,L,sl):
    if B.shoe: return
    c=hx(L['shoe']); fem=L['g']=='female'
    for S,sg in(('L',1),('R',-1)):
        m=(B.W[:,BONES.index('ft'+S)]>.4)&(B.P[:,1]<.09); F=B.P[m]; a=B.J['ft'+S]; toe=F[np.argmax(F[:,2])]; heel=F[np.argmin(F[:,2])]; d=(toe-heel)[[0,2]]; ln=np.hypot(*d); d/=ln; ang=np.arctan2(d[0],d[1]); ctr=(toe+heel)/2; g=F[:,[0,2]]-ctr[[0,2]]; u=g@np.array([d[1],-d[0]]); hwf=np.ptp(u)/2; uo=(u.max()+u.min())/2
        def loc(x,z): X,Z=x-ctr[0],z-ctr[2]; return X*d[1]-Z*d[0]-uo,X*d[0]+Z*d[1]
        plan=chaikin([(0,-.5),(.30,-.47),(.36,-.30),(.31,-.05),(.44,.18),(.44,.34),(.26,.49),(-.05,.53),(-.32,.46),(-.44,.30),(-.42,.12),(-.33,-.08),(-.35,-.32),(-.28,-.47)],2)*np.array([(2*hwf+.012)*1.04,ln+.018]); plan[:,0]*=sg
        op=fem or L['fit']=='kurta'
        if op: # sandals: sole and straps, the foot itself shows
            f=lambda x,y,z:(lambda q:smax(poly(q[0],q[1],plan)-.002,A(y-.006)-.0075,.004))(loc(x,z)); lo=(ctr[0]-.09,-.006,ctr[2]-ln/2-.04); hi=(ctr[0]+.09,.024,ctr[2]+ln/2+.04); V,T,N,_=mesh(f,lo,hi,.006,900); rig(o,V,N,T,c,LEATHER,.6,'ft'+S)
            ft=F; tr=B.tri[m[B.tri].all(1)]; 
            for z0,z1 in((.10,.20),(-.12,-.05)):
                q=loc(B.P[:,0],B.P[:,2])[1]/ln; mm=m&(q>z0)&(q<z1+.03)&(B.P[:,1]>.008); t=B.tri[mm[B.tri].all(1)]
                if len(t): uq,iv=np.unique(t,return_inverse=True); V=B.P[uq]+B.N[uq]*.0045; rig(o,V,B.N[uq],iv.reshape(-1,3),c*.9,LEATHER,.5,'ft'+S)
            continue
        cv=L['shoe'][1:3]>'c0'
        def f(x,y,z):
            p,q=loc(x,z); t=q/(ln/2); w=poly(p,q,plan); ht=np.interp(t,[-1,-.55,-.05,.35,.8,1.05],[.078,.085,.082,.060,.046,.030]); up=smax(w+.10*np.maximum(y-.022,0)+.25*np.maximum(y-.05,0),y-ht,.030); sole=smax(w-.004,A(y-.010)-.0125,.004); return np.minimum(smax(up,-(y-.004),.004),sole)
        V,T,N,_=mesh(f,(ctr[0]-.10,-.006,ctr[2]-ln/2-.04),(ctr[0]+.10,.10,ctr[2]+ln/2+.05),.0068,2600); s=V[:,1]<.0225; rig(o,V,N,T,np.where(s[:,None],hx('#b3204f') if L['trim']=='#b3204f' else hx('#16110e'),c),LEATHER,.45,'ft'+S)
        for k in range(4): 
            t0=.02+k*.085; q=np.array([0,t0*ln]); cx=ctr[0]+(uo)*d[1]+q[1]*d[0]; cz=ctr[2]-(uo)*d[0]+q[1]*d[1]; h=np.interp(t0*2,[-.05,.35,.8],[.082,.060,.046])+.0005; a_,b_=(cx-.020*d[1],h,cz+.020*d[0]),(cx+.020*d[1],h,cz-.020*d[0]); V,T,N,_=mesh(lambda x,y,z:cap(x,y,z,a_,b_,.0028),(cx-.03,h-.006,cz-.03),(cx+.03,h+.006,cz+.03),.003,90); rig(o,V,N,T,hx('#efeee8') if cv else c*.6,PLAIN,.7,'ft'+S,lods=(0,))
def skinpart(o,B,L,fem):
    P,W=B.P,B.W; J=B.J; k=np.zeros(len(P),bool); ua=np.maximum(W[:,3],W[:,5]); fa=np.maximum(W[:,4],W[:,6]); ye=J['faL'][1]; ny=B.Jn['neck'][1]; ysh=J['uaL'][1]
    hid=np.zeros(len(P),bool); hh=np.array([q for q in B.hide if q<len(P)],int); hid[hh]=True
    if fem: hid&=P[:,1]>ysh-.25; k=~hid&((P[:,1]>B.Jn['spine-3'][1]-.02)|(ua+fa>.5)|((P[:,1]<.14)))
    else: k=~hid
    k|=W[:,2]>.5; HD=B.HD; e=HD['e']; H=HD['H']
    # hollows darken a little, and the scalp goes dark under hair so no skin shines through
    lap=np.zeros_like(P); cn=np.zeros(len(P)); 
    for a_,b_ in((0,1),(1,2),(2,0)): np.add.at(lap,B.tri[:,a_],P[B.tri[:,b_]]-P[B.tri[:,a_]]); np.add.at(cn,B.tri[:,a_],1)
    cav=((lap/np.maximum(cn,1)[:,None])*B.N).sum(1)/.0016; shade=np.clip(1-.30*np.clip(cav,0,1.1),.62,1); shade=np.where(W[:,2]>.3,shade,1.)
    if B.hair or L['hair']=='turban':
        f_=(P[:,2]-HD['zm'])/(HD['zf']-HD['zm']); ln=np.where(f_>0,e[1]+H*np.interp(f_,[0,.30,.62,1.],[.10,.36,.62,.66]),e[1]-.03); sc=np.clip((P[:,1]-ln)/.02,0,1)*(W[:,2]>.55)*(A(P[:,0])<HD['hw']*.97); shade=shade*(1-sc*(.45 if 'grey' in L['hair'] else .72))
    vc=255*np.stack([shade**.9,shade,shade],1)
    f=k[B.F].all(1); F,FT=B.F[f],B.FT[f]; key=np.stack([F.ravel(),FT.ravel()],1); u,iv=np.unique(key,axis=0,return_inverse=True); q=iv.reshape(-1,4); T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); V=P[u[:,0]]; o.add(V,B.N[u[:,0]],T,B.T[u[:,1]],vc[u[:,0]],SKIN,.5,W[u[:,0]],0,(0,))
    # lighter copy for far away: merge points on a coarse grid
    g=np.where(W[u[:,0]][:,2]>.5,.016,.022); c=np.round(V/g[:,None]).astype(int); uv=B.T[u[:,1]]; isl=np.round(uv*14).astype(int); _,ix,iv=np.unique(np.c_[c,isl],axis=0,return_index=True,return_inverse=True); iv=iv.ravel(); T2=iv[T]; T2=T2[(T2[:,0]!=T2[:,1])&(T2[:,1]!=T2[:,2])&(T2[:,0]!=T2[:,2])]; o.add(V[ix],B.N[u[ix,0]],T2,uv[ix],vc[u[ix,0]],SKIN,.5,W[u[ix,0]],0,(1,))
    for s in 'lr':
        E=B.eye[s]; c=E.mean(0); r=np.ptp(E,0).max()/2; n,m=18,12; th=np.linspace(0,np.pi*.62,m)[:,None]; ph=np.arange(n)/n*2*np.pi; d=np.stack([np.sin(th)*np.cos(ph),np.sin(th)*np.sin(ph),np.broadcast_to(np.cos(th),(m,n))],-1); V=(c+d*r*.985+np.array([0,0,1])*(np.exp(-(th/.42)**2)*.0007)[...,None]).reshape(-1,3); _,T=tube(d); T,N=fixn(V,T,None,c); uvv=np.stack([d[...,0],d[...,1]],-1).reshape(-1,2); rig(o,V,d.reshape(-1,3),T,hx('#ffffff'),EYE,.06,'head',uv=uvv+2)
def extras(o,B,L,name,tors,mt,D,ysh,hip,neck,trim,sl):
    H=B.HD; e=H['e']; el,er=facepts(B)
    if L.get('shades'):
        z=B.P[(A(B.P[:,1]-e[1])<.006)&(A(B.P[:,0])<.012)][:,2].max()+.006; x0=A(el[0]); hw=H['hw']
        ls=lambda x,y,z1:smax(poly(A(x)-x0,y-e[1]+.004,chaikin([(-.024,.018),(.028,.019),(.029,-.002),(.018,-.022),(-.012,-.022),(-.023,-.006)],2)),A(z1-z+.9*np.maximum(A(x)-.02,0)**1.35)-.0030,.001); V,T,N,_=mesh(ls,(-.085,e[1]-.035,z-.05),(.085,e[1]+.025,z+.012),.0028,2200); rig(o,V,N,T,hx('#0b0a0a'),PLAIN,.04,'head')
        fr=lambda x,y,z1:np.minimum(cap(x,y,z1,(-.012,e[1]+.008,z+.002),(.012,e[1]+.008,z+.002),.0028),cap(A(x),y,z1,(x0+.026,e[1]+.010,z-.030),(hw+.002,e[1]+.008,H['zm']-.005),.0028)); V,T,N,_=mesh(fr,(-hw-.01,e[1]-.0,H['zm']-.015),(hw+.01,e[1]+.02,z+.008),.0032,900); rig(o,V,N,T,trim if L['trim']!='#ffffff' else hx('#c79a1e'),METAL,.2,'head')
    front=lambda y,x=0:surfz(D,o,x,y)
    if False:
        pt=[]; 
        for a in np.linspace(-1.0,1.0,33): x=np.sin(a*1.5)*.070; y=ysh-.055-.075*np.cos(a*1.5)+.03; pt.append((x,y,front(y,x)+.006))
        pt=np.array(pt); f=lambda x,y,z:np.minimum.reduce([ell(x,y,z,p,(.0062,.0062,.0048)) for p in pt]); V,T,N,_=mesh(f,pt.min(0)-.01,pt.max(0)+.01,.0035,1500); rig(o,V,N,T,hx('#e0ae3c'),METAL,.2,'chest')
    if L.get('scarf'):
        n=60; th=np.arange(n)/n*2*np.pi; yy=np.linspace(neck[1]+.055,neck[1]-.03,14); R=D.fit(B.SW[:,3:7].sum(1)<.3,tors,yy,n,.016,(2,3)); R=np.minimum(R,.120); v=np.linspace(0,1,14)[:,None]; R=R+np.sin(v*np.pi)*.012+.004*np.sin(v*22+th*2)+.003*np.sin(v*13-th*3); G=D.grid(R,yy,tors,n); G[...,1]-=.028*np.cos(th)*np.linspace(.6,1.2,14)[:,None]; D.emit(o,G,trim,0,.85,hem=(1,1),bones=['chest'])
        yy=np.linspace(neck[1]-.03,neck[1]-.27,22); xs=np.linspace(-.032,.032,9); G=np.array([[[.035+x*(1+.5*i/21)+.012*i/21,y,front(min(y,ysh+.01),.035+x)+.012+.004*np.sin(x*260+i*.2)] for x in xs] for i,y in enumerate(yy)]); sheet(o,B,G,trim*.95,0)
    if False:
        zb=min(tors(np.array([ysh-.1]))[0,1]-.12,-.10); q=o.lod[0][0]['P']; zb=q[(A(q[:,0])<.08)&(A(q[:,1]-ysh+.16)<.12)][:,2].min(); c=(0,ysh-.17,zb-.062); f=lambda x,y,z:np.minimum(smin(rbox(x,y,z,c,(.135,.19,.062),.045),rbox(x,y,z,(0,c[1]-.07,c[2]-.06),(.10,.085,.030),.026),.012),1e3)+.0012*np.sin(y*60+x*20); V,T,N,_=mesh(f,(-.15,c[1]-.21,c[2]-.11),(.15,c[1]+.21,c[2]+.08),.012,3200); rig(o,V,N,T,hx('#0f6e69'),CLOTH,.8,'chest'); V,T,N,_=mesh(lambda x,y,z:np.minimum(A(rbox(x,y,z,c,(.135,.19,.062),.045))-.002+np.maximum(A(z-c[2]+.012)-.004,0)*9,cap(x,y,z,(-.03,c[1]+.195,c[2]+.03),(.03,c[1]+.195,c[2]+.03),.007)),(-.15,c[1]-.21,c[2]-.04),(.15,c[1]+.215,c[2]+.05),.0055,2200); rig(o,V,N,T,hx('#16201f'),PLAIN,.6,'chest')
        for sg in(1,-1):
            pts=[]; yT=ysh+.045
            for t in np.linspace(0,1,24):
                if t<.5: y=c[1]-.13+(yT-c[1]+.13)*t*2; q0=o.lod[0][0]['P']; nr=q0[(hyp(q0[:,0]-sg*.09,q0[:,1]-min(y,ysh+.02))<.035)&(q0[:,2]>-.02)]; zz=nr[:,2].max()+.007; zz=zz if t<.42 else zz*(1-(t-.42)/.08)+(B.J['uaL'][2]+.02)*((t-.42)/.08)
                else: y=yT-(yT-ysh+.03)*(t-.5)*2; zz=(B.J['uaL'][2]+.02)*(1-(t-.5)*2)+(zb-.01)*(t-.5)*2
                pts.append((sg*(.097-.012*t),y+(.010 if .4<t<.62 else 0),zz))
            pts=np.array(pts); pts[:,2]=gaussian_filter1d(pts[:,2],1.2); G=np.stack([pts+[w,0,0] for w in(-.022,-.018,0,.018,.022)],1); G[:,[0,4],2]-=.004*np.sign(G[:,[0,4],2]+.0); sheet(o,B,G,hx('#0c5955'),0)
    if False:
        for x,w,c in((.085,.030,'#d0a640'),(-.085,.034,'#1c1a18')): y=ysh-.055; z=front(y,x); V,T,N,_=mesh(lambda X,Y,Z:rbox(X,Y,Z,(x,y,z+.005),(w,.008,.002),.002),(x-w-.01,y-.015,z-.005),(x+w+.01,y+.015,z+.015),.0018,160); rig(o,V,N,T,hx(c),METAL if c[1]=='d' else PLAIN,.3,'chest')
        for sg in(1,-1): y=ysh+.052; x=sg*(A(B.J['uaL'][0])-.055); V,T,N,_=mesh(lambda X,Y,Z:rbox((X-x)*.94+(Y-y)*sg*.34,(Y-y)*.94-(X-x)*sg*.34,Z,(0,0,B.J['uaL'][2]+.003),(.052,.004,.024),.003),(x-.065,y-.04,-.06),(x+.065,y+.04,.06),.006,300); rig(o,V,N,T,hx('#4e1d12'),CLOTH,.8,'chest')
    if L.get('vest'):
        a=B.kit[B.top]; Q=B.X[B.top][0]; c=Q[a['F']].mean(1); sw=B.X[B.top][1][a['F']].mean(1)[:,3:7].sum(1); xs=A(B.J['uaL'][0]); F=a['F'][np.isin(a['F'][:,0],kit.comp(a)[0])]; T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); WQ=B.X[B.top][1]; NQ=vnorm(Q,T); aw=WQ[:,3:7].sum(1); fr_=np.clip((Q[:,2]-neck[2]+.01)/.02,0,1)
        g=np.minimum.reduce([(.50-aw)*.12,Q[:,1]-hip-.015,np.where(fr_>.5,A(Q[:,0])-.005-.45*np.maximum(Q[:,1]-(ysh-.13),0),.1),hyp(Q[:,0],Q[:,2]-neck[2])-.085+np.maximum(ysh-.04-Q[:,1],0)*2])
        V,N_,W_,T=clip(Q+NQ*.013,NQ,WQ,T,g); W_=W_*np.isin(np.arange(13),[0,1,3,5]); W_/=W_.sum(1,keepdims=True)+1e-9; o.add(V,N_,T,V[:,:2],hx(L['vest']),CLOTH,.7,W_); B.vest=o.lod[0][-1]
        for y in(): z=front(y)+.015; V,T,N,_=mesh(lambda X,Y,Z:ell(X,Y,Z,(.012,y,z),(.008,.008,.005)),(-.002,y-.012,z-.01),(.026,y+.012,z+.01),.003,80); rig(o,V,N,T,hx('#c39a3e'),METAL,.3,'chest' if y>hip+.15 else 'pelvis',lods=(0,))
    # small things that make a person: watch, buttons, pocket and pen, necklace, nose stud
    put=lambda m,col,kind,ro,bone,lods=(0,):rig(o,m[0],m[1],m[2],hx(col),kind,ro,bone,lods=lods)
    def band(S,off,wd,ease): # a strap that follows the real shape of the wrist
        w=B.J['hand'+S]; b=B.J['fa'+S]; a=(b-w)/np.linalg.norm(b-w); u=np.cross(a,[0,0,1.]); u/=np.linalg.norm(u); v=np.cross(a,u); c=w+a*off; s=B.S[(np.linalg.norm(B.S-c,axis=1)<.06)&(A((B.S-c)@a)<.010)]; d=s-c; th=np.arctan2(d@v,d@u); r=np.hypot(d@u,d@v); g=np.linspace(-np.pi,np.pi,49)[:-1]; R=np.array([np.percentile(r[A((th-t+np.pi)%(2*np.pi)-np.pi)<.22],85) if (A((th-t+np.pi)%(2*np.pi)-np.pi)<.22).any() else np.nan for t in g]); R=np.where(np.isfinite(R),R,np.nanmean(R)); R=gaussian_filter1d(R,2,mode='wrap')+ease; ring=lambda e,k:c+a*k+(np.cos(g)*(R+e))[:,None]*u+(np.sin(g)*(R+e))[:,None]*v; return PT.grid(np.stack([ring(-.002,-wd),ring(.0014,-wd*.92),ring(.002,0),ring(.0014,wd*.92),ring(-.002,wd)]),False,True,c),(c,a,u,v,g,R)
    if not L['g']=='female' and name not in('m3','m4','pappu'):
        gold=name in('seth','goon','rocky'); m,(c,a,u,v,g,R)=band('L',.028 if B.top=='tee' else .016,.010,.0012); put(m,'#a9803a' if gold else '#2a1c14',METAL if gold else LEATHER,.3 if gold else .5,'faL',(0,1)); out=np.array([1.,.1,.25]); out-=a*(out@a); out/=np.linalg.norm(out); t=np.arctan2(out@v,out@u); r=np.interp(t,g,R); p=c+out*(r+.001); put(PT.turned([(0,.0165),(.005,.0170),(.0078,.0155),(.0074,.0140)],p,out,32),'#c9a24a' if gold else '#b9bec4',METAL,.22,'faL'); put(PT.disc(p+out*.0052,out,.0142,.0015,32),'#f2efe6' if gold else '#14171c',PLAIN,.15,'faL'); e=np.cross(out,a); q=p+out*.0070
        put(PT.join(PT.bar(q,q+a*.0085,.0006,5),PT.bar(q,q+(e*.8+a*.5)*.0075,.0008,5),*[PT.bar(q+(np.cos(x)*a+np.sin(x)*e)*.0112,q+(np.cos(x)*a+np.sin(x)*e)*.0130,.0005,4) for x in np.arange(12)*np.pi/6]),'#1a1a1c' if gold else '#e8e6df',PLAIN,.3,'faL'); put(PT.turned([(0,.0026),(.004,.0026),(.0045,.0018),(.0045,0)],p+e*.0168+out*.0035,e,10),'#b9bec4',METAL,.25,'faL')
    if False:
        for y in np.linspace(neck[1]-.085,hip-.01 if L['fit']=='shirt' else hip+.02,7):
            if L.get('vest') and y<ysh-.12: continue
            z=front(y,.004)+.0015; put(PT.turned([(0,.0058),(.0016,.0058),(.0024,.0046),(.0019,.0036),(.0019,0)],(.004,y,z),(0,.05,1),16),'#efe9da' if name!='rocky' else '#c9a24a',PLAIN,.3,'chest' if y>hip+.12 else 'pelvis')
    if False:
        x=.082; y=ysh-.115; z=front(y,x); put(PT.join(PT.bar((x+.012,y-.02,z+.004),(x+.012,y+.052,z+.006),.0036,10),PT.turned([(0,.0036),(.003,.0030),(.006,0)],(x+.012,y+.052,z+.006),(0,1,0),10)),'#1d3f73',PLAIN,.25,'chest'); put(PT.rbox((x+.012,y+.040,z+.0102),(.0012,.012,.0008),.0006),'#c9ccd0',METAL,.25,'chest')
    if L['g']=='female':
        th=np.linspace(-1.25,1.25,41); y=neck[1]-.018-.060*np.cos(th)**1.5; x=.074*np.sin(th); H_=B.kd; near_=lambda p:B.P[(A(B.P[:,0]-p[0])<.013)&(A(B.P[:,1]-p[1])<.016)&(B.P[:,2]>-.02)&(B.W[:,2:7].sum(1)<.75)][:,2]; z=np.array([near_(p).max() if len(near_(p)) else np.nan for p in zip(x,y)]); z=np.interp(th,th[np.isfinite(z)],z[np.isfinite(z)]); z=np.maximum(gaussian_filter1d(z,2),0*z)+.0045; P=np.stack([x,y,z],1); put(PT.tube(P,.0013,6),'#d9a93a',METAL,.2,'chest'); put(PT.join(*[PT.move(PT.turned([(-.0032,0),(-.0022,.0024),(0,.0034),(.0022,.0024),(.0032,0)],(0,0,0),(1,0,0),10,crease=3),p) for p in P[4:-4:2]]),'#1a1414',PLAIN,.2,'chest'); c=P[20]+[0,-.007,.002]; put(PT.join(PT.turned([(0,.0085),(.002,.0085),(.0035,.006),(.0035,0)],c,(0,.1,1),22),*[PT.move(PT.turned([(-.0022,0),(0,.0022),(.0022,0)],(0,0,0),(0,1,0),8,crease=3),c+[k*.0055,-.0105,.001]) for k in(-1,0,1)]),'#e0ae3c',METAL,.18,'chest')
        m_=mouth(B); q=B.P[(B.W[:,2]>.5)&(A(B.P[:,1]-(m_[1]+.028))<.006)&(B.P[:,0]>.010)&(B.P[:,0]<.022)]; 
        if len(q): p=q[np.argmax(q[:,2])]; put(PT.turned([(0,.0021),(.0014,.0019),(.0022,.0009),(.0022,0)],p,(.55,.1,.8),12),'#f0c658',METAL,.12,'head')
        for S in 'LR':
            w=B.J['hand'+S]; b=B.J['fa'+S]; a=(b-w)/np.linalg.norm(b-w); 
            for k in range(0): c=w+a*(.030+k*.0085); q=B.S[(np.linalg.norm(B.S-c,axis=1)<.05)&(A((B.S-c)@a)<.006)]; r=np.percentile(np.linalg.norm(q-c,axis=1),92)+.003 if len(q) else .028; f=lambda x,y,z:(lambda h,rad:np.hypot(rad-r,h)-.0026)((x-c[0])*a[0]+(y-c[1])*a[1]+(z-c[2])*a[2],np.sqrt(np.maximum((x-c[0])**2+(y-c[1])**2+(z-c[2])**2-((x-c[0])*a[0]+(y-c[1])*a[1]+(z-c[2])*a[2])**2,0))); V,T,N,_=mesh(f,c-r-.008,c+r+.008,.0038,420); rig(o,V,N,T,hx('#d9a93a' if k%3 else '#a3152d'),METAL if k%3 else PLAIN,.2,'fa'+S,lods=(0,))
        for sg in(1,-1):
            q=B.P[(B.W[:,2]>.5)&(B.P[:,0]*sg>H['hw']*.9)&(B.P[:,1]<e[1]-.005)]; 
            if len(q): p=q[np.argmin(q[:,1])]; V,T,N,_=mesh(lambda x,y,z:np.minimum(ell(x,y,z,(p[0],p[1]-.004,p[2]+.002),(.005,.005,.005)),smax(ell(x,y,z,(p[0],p[1]-.018,p[2]+.002),(.009,.011,.009)),-(y-p[1]+.022),.003)),p-[.014,.034,.014],p+[.014,.008,.014],.0032,360); rig(o,V,N,T,hx('#e0ae3c'),METAL,.2,'head')
def skin_tex(B,L,name):
    S=2048; im=Image.open(f"{SK}/{L['skin']}.png").convert('RGB').resize((S,S),Image.LANCZOS); a=np.asarray(im,float); P=B.P; el,er=facepts(B); e=(el+er)/2; m=B.W[:,2]>.6; fem=L['g']=='female'; grey=L['hair'] in('grey','greybun'); my=mouth(B)[1]
    key=np.unique(np.stack([B.F.ravel(),B.FT.ravel()],1),axis=0); key=key[m[key[:,0]]&(P[key[:,0],2]>e[2]-.055)&(A(P[key[:,0],0])<.075)&(B.N[key[:,0],2]>.12)]; pts=P[key[:,0]][:,:2]; uv=B.T[key[:,1]]; pix=uv*[S,-S]+[0,S]
    x0,y0=np.floor(pix.min(0)).astype(int); x1,y1=np.ceil(pix.max(0)).astype(int); gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); XY=griddata(pix,pts,(gx,gy),method='linear'); X,Y=XY[...,0]*1.,XY[...,1]*1.; ok=np.isfinite(X)
    box=a[y0:y1,x0:x1]; ck=ok&(A(Y-e[1]+.03)<.02)&(A(X)>.028)&(A(X)<.052); mean=box[ck].mean(0); tgt=np.array(WEAR[name][4],float); lin=lambda v:(v/255)**2.2; k=lin(tgt)/lin(mean); ra=lin(a)/lin(mean); L0=(ra*[.3,.59,.11]).sum(2,keepdims=True); a=255*np.clip(lin(tgt)*L0**.92*(ra/np.maximum(L0,1e-3))**np.array([.55,.6,.6]),0,1)**(1/2.2)
    # even the photo's contrast back up a little, warm the cheeks and nose, cool the beard area
    lo=np.stack([gaussian_filter(a[...,c],14) for c in range(3)],-1); a=lo+(a-lo)*1.08; box=a[y0:y1,x0:x1]; g=lambda cx,cy,rx,ry:np.exp(-(((A(X)-cx)/rx)**2+((Y-cy)/ry)**2)); Xz=np.where(ok,X,9); 
    red=np.nan_to_num(g(.040,e[1]-.040,.020,.018)*.07+np.exp(-((X/.014)**2+((Y-e[1]+.042)/.012)**2))*.06+g(.031,e[1]-.004,.020,.010)*.0); box*=1+red[...,None]*np.array([.9,-.25,-.25]); ring=np.nan_to_num(np.exp(-(((A(X)-A(el[0]))/.021)**2+((Y-e[1]+.006)/.013)**2)*1.0)); box*=1-ring[...,None]*np.array([.13,.17,.15])*(1.25 if L['age']>.3 else .8)
    rg=np.random.default_rng(len(name)+ord(name[0])); hc=np.array([112,108,103.]) if grey else np.array([24,17,14.])
    if L.get('stub') or L.get('beard') or L.get('tash') or not fem:
        Yn=np.nan_to_num(Y,nan=9); Xa=np.nan_to_num(A(X),nan=9); reg=np.clip((my-.010-Yn)/.008,0,1)*np.clip((Yn-my+.070)/.015,0,1)*np.clip((.062-Xa)/.01,0,1); reg=np.maximum(reg,np.clip(1-A(Yn-my-.0145)/.0085,0,1)*np.clip((.032-Xa)/.008,0,1)); reg=np.maximum(reg,np.clip((Xa-.040)/.010,0,1)*np.clip((e[1]-.045-Yn)/.01,0,1)*np.clip((Yn-my+.03)/.02,0,1)); dens=.30 if L.get('stub') else .20 if L.get('beard') or L.get('tash') else .13
        dots=gaussian_filter((rg.random(reg.shape)>.72).astype(float),.75); dots/=dots.max(); q=(reg*dens*(.35+1.5*dots))[...,None].clip(0,.85); box[:]=box*(1-q)+hc*q
    # brows: the drawn hairs of the library's brow, laid into the skin
    n=f'brow{WEAR[name][3]}'; b=B.kit[n]; BP=B.X[n][0]; br=np.asarray(Image.open(glob.glob(f"{PACK}/{kit.PATH[n]}/*.png")[0]).convert('RGBA'),float); hb,wb=br.shape[:2]; ky=np.unique(np.stack([b['F'].ravel(),b['FT'].ravel()],1),axis=0); q=BP[ky[:,0]]; tt=b['T'][ky[:,1]]
    for sg in(1,-1):
        w=q[:,0]*sg>0; U=griddata(q[w][:,:2],tt[w],np.nan_to_num(XY,nan=9.),method='linear'); u,v=U[...,0],U[...,1]; h=np.isfinite(u); ix=np.clip((np.nan_to_num(u)*wb).astype(int),0,wb-1); iy=np.clip(((1-np.nan_to_num(v))*hb).astype(int),0,hb-1); al=gaussian_filter(np.where(h,br[iy,ix,3]/255,0),.6)[...,None]*.90; box[:]=box*(1-al)+hc*1.05*al
    if fem:
        t=np.nan_to_num(np.arctan2(Y-my,X)); r=np.nan_to_num(np.hypot(X/.0235,(Y-my)/np.where(Y>my,.0080,.0088)),nan=9); q=(np.clip((1.02-r)/.22,0,1)*.42)[...,None]; box[:]=box*(1-q)+np.array([146,52,56.])*q
        q=np.nan_to_num(np.clip((.0042-np.hypot(X,Y-e[1]-.027))/.0006,0,1))[...,None]; box[:]=box*(1-q)+np.array([146,14,24.])*q
    return Image.fromarray(a.clip(0,255).astype(np.uint8))
def eye_tex():
    s=128; y,x=np.mgrid[-1:1:s*1j,-1:1:s*1j]; r=np.hypot(x,y); a=np.arctan2(y,x); o=np.zeros((s,s,3)); sc=np.array([226,218,208.]); o[:]=sc; o-=np.clip(r-.55,0,1)[...,None]*np.array([40,90,95]); v=(np.sin(a*9+np.sin(r*14)*1.6)>.94)&(r>.55); o[v]-=[10,42,42]; k=.42; ir=np.array([66,36,18.])*(.75+.55*np.clip(r/k,0,1)[...,None])*(1+.22*np.sin(a*46+r*20)[...,None]); m=r<k; o[m]=ir[m]; m=(r<k)&(r>k*.86); o[m]*=.38; o[r<.17]=5; return Image.fromarray(o.clip(0,255).astype(np.uint8))
def save(name,o,B,L):
    skin_tex(B,L,name).save(f'{OUT}/{name}.webp',quality=90,method=4); info={'h':L['h'],'j':{b:[round(float(v),4) for v in B.J[b]] for b in BONES},'eye':[round(float(v),4) for v in B.HD['e']],'mouth':round(float(mouth(B)[1]),4),'lid':[int(v*.86) for v in WEAR[name][4]]}; dt=[('p','<i2',4),('n','i1',4),('u','<u2',2),('c','u1',4),('s','u1',4),('bi','u1',4),('bw','u1',4)]
    for l in(0,1,2): # 2 is the near model for phones: fewer beard layers, lighter cloth, the face untouched
        X=o.lod[l%2]; off=0; R=[]; I=[]; nt=0
        if l==2: X=[r for r in X if not r.get('fine')]; fr=[i for i,r in enumerate(X) if r['k'][0]==HAIR]; drop={i for n,i in enumerate(fr) if n%3}; X=[r for i,r in enumerate(X) if i not in drop]
        for r in X:
            P,T=r['P'],r['T']
            if l==1 and r['k'][0]!=SKIN and len(T)>240: P2,T2=fast_simplification.simplify(P.astype(np.float32),T.astype(np.int32),1-max(180,len(T)*.14)/len(T),agg=5); ix=cKDTree(P).query(P2)[1]; T=T2; P=P2
            elif l==2 and r['k'][0] not in(SKIN,STRAND,EYE,HAIR) and len(T)>500: P2,T2=fast_simplification.simplify(P.astype(np.float32),T.astype(np.int32),.55,agg=4); ix=cKDTree(P).query(P2)[1]; T=T2; P=P2
            else: ix=np.arange(len(P))
            W=r['W'][ix]; j=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,j,1); w/=w.sum(1,keepdims=True)+1e-9; q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); a=np.zeros(len(P),dtype=dt); a['p'][:,:3]=np.round(P*16000); a['n'][:,:3]=np.clip(np.nan_to_num(r['N'][ix])*127,-127,127)
            uv=r['uv'][ix].copy(); k=r['k'][ix]
            if k[0]==SKIN: uv[:,1]=1-uv[:,1]; uu=uv*65535
            elif k[0]==EYE: uu=(uv-1)/2*65535
            elif k[0] in(KIT,STRAND): uu=uv*65535
            else: uu=(uv%8)/8*65535 if False else np.clip((uv+2)/10,0,1)*65535
            a['u']=np.clip(uu,0,65535); a['c'][:,:3]=np.clip(r['c'][ix],0,255); a['c'][:,3]=r['al'][ix]; a['s'][:,0]=(r['r'][ix]*255).astype(int); a['s'][:,1]=k; a['s'][:,2]=r['sl'][ix]; a['bi']=j; a['bw']=q; R.append(a); I.append(T+off); off+=len(a)
        R=np.concatenate(R); I=np.concatenate(I).astype(np.uint16 if off<65536 else np.uint32); open(f'{OUT}/{name}{l}.bin','wb').write(R.tobytes()+I.tobytes()); info[str(l)]=[len(R),I.size]
    print(name,info['0'][0],info['0'][1]//3,'far',info['1'][1]//3,flush=True); return name,info
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); names=sys.argv[5:] or list(LOOKS); p=OUT+'/people.json'; info=json.load(open(p)) if os.path.exists(p) else {}
    with ProcessPoolExecutor(5) as ex:
        J={n:ex.submit(build,n) for n in names}
        for n,j in J.items():
            try: info[n]=j.result()[1]
            except Exception: import traceback; print('FAILED',n); traceback.print_exc()
    json.dump(info,open(p,'w'))
