"""Vehicle skins: painted flat charts (two sides, top, front, back), drawn in metres."""
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
SS=2
def font(px,bold=True): return ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial'+(' Bold' if bold else '')+'.ttf',max(6,int(px)))
class Atlas:
    def __init__(s,L,W,H,px=1024):
        s.L,s.W,s.H=L+.24,W+.3,H+.12; s.w=max(s.L,2*s.W); s.h=3*s.H+s.W; s.px=px; s.py=int(round(px*min(1.5,s.h/s.w)/64)*64); s.kx=px*SS/s.w; s.ky=s.py*SS/s.h; z=(px*SS,s.py*SS)
        s.col=Image.new('RGB',z,(0,0,0)); s.a=Image.new('L',z,0); s.r=Image.new('L',z,62); s.m=Image.new('L',z,20); s.b=Image.new('L',z,160); s.d=[ImageDraw.Draw(i) for i in(s.col,s.a,s.r,s.m,s.b)]
    def uv(s,c,a,b): # chart coordinates in metres -> 0..1 (v down)
        if c=='R': u,v=s.L/2-a,s.H-.04-b
        elif c=='L': u,v=s.L/2+a,2*s.H-.04-b
        elif c=='T': u,v=s.L/2+a,2*s.H+s.W/2+b
        elif c=='F': u,v=s.W/2+a,3*s.H+s.W-.04-b
        else: u,v=s.W*1.5-a,3*s.H+s.W-.04-b
        return u/s.w,v/s.h
    def P(s,c,p): return [(u*s.px*SS,v*s.py*SS) for u,v in (s.uv(c,a,b) for a,b in p)]
    def put(s,fn,col=None,al=255,ro=None,me=None,ht=None):
        for d,v in zip(s.d,(col,al if col is not None else None,ro,me,ht)):
            if v is not None: fn(d,v)
    def area(s,c,p,**k):
        q=s.P(c,p); s.put(lambda d,v:d.polygon(q,fill=v),**k)
    def line(s,c,p,w=.008,**k):
        q=s.P(c,p); W=max(1,int(w*(s.kx+s.ky)/2)); s.put(lambda d,v:d.line(q,fill=v,width=W,joint='curve'),**k)
    def disc(s,c,p,r,**k):
        (x,y),=s.P(c,[p]); a,b=r*s.kx,r*s.ky; s.put(lambda d,v:d.ellipse((x-a,y-b,x+a,y+b),fill=v),**k)
    def both(s,p,kind='area',**k):
        for c in 'RL': getattr(s,kind)(c,p,**k)
    def gap(s,p,cs='RL',w=.009):
        for c in cs: s.line(c,p,w=w*2.4,ht=120); s.line(c,p,w=w,col=(8,8,9),al=215,ro=200,me=0,ht=20)
    def glass(s,c,p,rim=.022):
        s.area(c,p,col=(14,15,16),ro=150,me=0,ht=130); q=np.array(p,float); m=q.mean(0); r=[tuple(m+(v-m)*max(.5,1-rim/(np.linalg.norm(v-m)+1e-6)*1.35)) for v in q]; s.area(c,r,col=(16,22,25),ro=8,me=40,ht=95); return r
    def text(s,c,p,t,h,col,al=255,**k):
        (x,y),=s.P(c,[p]); f=font(h*100); b=f.getbbox(t); im=Image.new('L',(b[2]+8,b[3]+8),0); ImageDraw.Draw(im).text((4,4),t,font=f,fill=255); im=im.crop(im.getbbox()); rot=k.get('rot')
        if rot: im=im.rotate(rot,expand=True); h=h*im.height/im.width
        im=im.resize((max(1,int(im.width*h*s.kx/im.height)),max(1,int(h*s.ky)))); o=(int(x-im.width/2),int(y-im.height/2))
        for i,v in zip((s.col,s.a,s.r,s.m,s.b),(col,al,k.get('ro'),k.get('me'),k.get('ht'))):
            if v is not None: i.paste(v,o,im)
    def plate(s,c,p,t):
        x,y=p; s.area(c,[(x-.25,y-.06),(x+.25,y-.06),(x+.25,y+.06),(x-.25,y+.06)],col=(18,18,18),ro=120,me=0); s.area(c,[(x-.242,y-.053),(x+.242,y-.053),(x+.242,y+.053),(x-.242,y+.053)],col=(228,226,214),ro=110,me=0); s.text(c,p,t,.062,(20,20,22),ro=130)
    def finish(s,dirt=.5,low=.45,seed=1):
        z=(s.px,s.py); f=lambda i:np.asarray(i.resize(z,Image.LANCZOS),np.float32); C,A,R,M,B=[f(i) for i in(s.col,s.a,s.r,s.m,s.b)]; rg=np.random.default_rng(seed)
        def noise(n): return np.asarray(Image.fromarray((rg.random((n,n))*255).astype(np.uint8)).resize(z,Image.BICUBIC),np.float32)/255
        n=noise(9)*.5+noise(40)*.3+noise(180)*.2; yy=np.zeros((s.py,s.px),np.float32); v=(np.arange(s.py)+.5)/s.py*s.h
        for base in(s.H-.04,2*s.H-.04,3*s.H+s.W-.04):
            m=(v<=base+.04)&(v>base-s.H+.04); yy[m]=(base-v[m])[:,None]
        yy[(v>2*s.H)&(v<2*s.H+s.W)]=1.2
        g=np.clip((low+.28-yy)/.55,0,1)**1.6*(.35+.9*n); g=np.clip(g+(n>.62)*.10,0,.8)*dirt*2*.62; a=A/255; na=a+(1-a)*g; dc=np.array([112,92,70],np.float32); C=(C*(a*(1-g))[...,None]+dc*(1-(1-g)*1)[...,None]*1.0)/np.maximum(na,1e-3)[...,None]; C=np.where((na>1e-3)[...,None],C,dc)
        R=R+(205-R)*np.clip(g*1.15,0,1)+(n-.5)*16; M=M*(1-g)
        rgba=np.dstack([np.clip(C,0,255),na*255]).astype(np.uint8); return Image.fromarray(rgba,'RGBA'),Image.fromarray(np.dstack([np.clip(R,0,255),np.clip(M,0,255),B]).astype(np.uint8))
