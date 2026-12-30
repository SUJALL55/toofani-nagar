"""Builds every Toofan Nagar vehicle: original shapes, original liveries. usage: vehicles.py OUTDIR [type...]"""
import sys,os,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
from sdf import *
from atlas import Atlas
import parts as Q
A=np.abs
# kind: colour, roughness, metalness, flag (0 plain, 1 painted body with skin, 2 lamp, 3 painted body without skin)
K={'body':('#ffffff',.30,.15,1),'paint':('#ffffff',.30,.15,3),'dark':('#17181a',.7,0,0),'rubber':('#121213',.88,0,0),'chrome':('#d6dade',.12,1,0),'steel':('#5a6067',.42,.9,0),'under':('#0d0d0e',.95,0,0),'seat':('#3a2320',.52,0,0),'seat2':('#6d2630',.5,0,0),'cloth':('#c8a878',.95,0,0),'sack':('#b59a6c',.97,0,0),'wood':('#6b4326',.75,0,0),'canvas':('#e0aa12',.72,0,0),
 'white':('#e9ebe6',.08,0,2),'red':('#b3120e',.12,0,2),'amber':('#e2780c',.12,0,2),'blue':('#1537c8',.12,0,2),'sign':('#f3c23a',.3,0,2),'hide':('#ffffff',.82,0,4),'hoof':('#2a1f19',.7,0,0),'horn':('#cbb98f',.45,0,0),'nose':('#8a5f55',.35,0,0),'cowdark':('#8f7f73',.85,0,4),'mari':('#e8780a',.9,0,0),'mari2':('#f0b414',.9,0,0),'plain':('#e8e6dc',.4,0,0),'yellow':('#e3ab17',.45,0,0),'black':('#0c0c0d',.3,0,0),'canjer':('#3f4a34',.55,.1,0),'mirror':('#c9d3da',.04,1,0),'trim':('#121213',.48,0,0),'alloy':('#aeb4ba',.26,1,0),'wheelp':('#43484e',.38,.85,0),'disc':('#7d8186',.34,1,0),'brass':('#b8893a',.24,1,0),'gauge':('#f1efe6',.35,0,0),'rope':('#b99b62',.95,0,0),'cream':('#eadfc4',.6,0,0)}
def hexc(s): return [int(s[i:i+2],16) for i in(1,3,5)]
class Build:
    def __init__(s,name,L,W,H): s.name=name; s.at=Atlas(L,W,H,2048); s.parts=[[],[]]
    def add(s,f,lo,hi,h,kind,tris,far=None,under=None,plain=None):
        if tris==60 and far==14: return # number plates are exact parts now
        for lod,t in ((0,tris),(1,far)):
            if not t: continue
            V,T,N,F=mesh(f,lo,hi,h,t); kd=np.full(len(T),kind,dtype=object); c=V[T].mean(1)
            if under is not None: kd[under(c,F)]='under'
            if plain is not None: kd[plain(c,F)&(kd=='body')]='paint'
            P=V[T].reshape(-1,3); Nn=N[T].reshape(-1,3); uv=np.zeros((len(P),2)); 
            ch=np.where(A(F[:,0])>.56,np.where(F[:,0]>0,'R','L'),np.where(F[:,2]>.42,'F',np.where(F[:,2]<-.42,'B','T')))
            Fc=np.repeat(ch,3); a,b=P[:,2].copy(),P[:,1].copy(); m=Fc=='T'; b[m]=P[m,0]; m=(Fc=='F')|(Fc=='B'); a[m]=P[m,0]
            for q in 'RLTFB':
                m=Fc==q
                if m.any(): u,v=s.at.uv(q,a[m],b[m]); uv[m]=np.stack([u,v],1)
            Kd=np.repeat(kd,3); asp=np.full(len(P),255)
            if kind in('white','red'):
                for sg in((1,-1) if A(P[:,0]).min()>.04 else (0,)):
                    m=P[:,0]*sg>=0 if sg else np.ones(len(P),bool); q=P[m]
                    if not len(q): continue
                    a,b=q.min(0),q.max(0); c0,e=(a+b)/2,(b-a)/2+1e-6; ux=(q[:,0]-c0[0])/e[0]*(sg or 1); uv[m]=np.stack([ux*.5+.5,(q[:,1]-c0[1])/e[1]*.5+.5],1); asp[m]=int(np.clip(e[0]/(e[0]+e[1]),0,1)*250)
            s.parts[lod].append((P,Nn,uv,Kd,asp))
    def raw(s,m,kind,lods=(0,)):
        V,N,T=m; good=np.isfinite(V).all(1)&np.isfinite(N).all(1)
        if not good.all(): import traceback; print(s.name,'part dropped, no surface under it:',[f.lineno for f in traceback.extract_stack()[-3:-1]],kind,flush=True); T=T[good[T].all(1)]
        n=len(T)*3
        for l in lods: s.parts[l].append((V[T].reshape(-1,3),N[T].reshape(-1,3),np.zeros((n,2)),np.full(n,kind,dtype=object),np.full(n,255)))
    def two(s,m,kind,lods=(0,)): s.raw(Q.both(m),kind,lods)
    def mir(s,f,lo,hi,h,kind,tris,far=None):
        s.add(f,lo,hi,h,kind,tris,far); s.add(lambda x,y,z:f(-x,y,z),(-hi[0],lo[1],lo[2]),(-lo[0],hi[1],hi[2]),h,kind,tris,far)
    def save(s,out,**kw):
        i1,i2=s.at.finish(**kw); i1.save(f'{out}/{s.name}_a.webp',quality=88,method=4); i2.save(f'{out}/{s.name}_b.webp',quality=84,method=4); info={}
        for lod in(0,1):
            if not s.parts[lod]: continue
            P=np.concatenate([p[0] for p in s.parts[lod]]).astype(np.float32); N=np.concatenate([p[1] for p in s.parts[lod]]); U=np.concatenate([p[2] for p in s.parts[lod]]); Kd=np.concatenate([p[3] for p in s.parts[lod]]); As=np.concatenate([p[4] for p in s.parts[lod]])
            c=np.zeros((len(P),4),np.uint8); f=np.zeros((len(P),4),np.uint8)
            for k in set(Kd): m=Kd==k; q=K[k]; c[m,:3]=hexc(q[0]); c[m,3]=As[m]; f[m]=[int(q[1]*255),int(q[2]*255),q[3],0]
            rec=np.zeros(len(P),dtype=[('p','<f4',3),('n','i1',4),('u','<u2',2),('c','u1',4),('s','u1',4)]); rec['p']=P; rec['n'][:,:3]=np.clip(N*127,-127,127); rec['u']=np.clip(U*65535,0,65535); rec['c']=c; rec['s']=f
            _,ix,inv=np.unique(rec.view(np.dtype((np.void,rec.dtype.itemsize))).ravel(),return_index=True,return_inverse=True); rec=rec[ix]; I=inv.astype(np.uint32 if len(ix)>65535 else np.uint16).ravel()
            with open(f'{out}/{s.name}{lod}.bin','wb') as fh: fh.write(rec.tobytes()); fh.write(I.tobytes())
            info[lod]=[len(ix),len(I)]
        print(s.name,{k:(v[0],v[1]//3) for k,v in info.items()},flush=True); return info
def car(t):
    S={'hatch':dict(L=3.6,W=1.7,H=1.52,wr=.33,wz=1.1,k=.055,
        body=[(1.55,.21),(1.74,.30),(1.785,.50),(1.755,.66),(1.60,.79),(1.05,.925),(.55,.965),(-.6,.99),(-1.35,1.0),(-1.70,.96),(-1.775,.80),(-1.785,.5),(-1.72,.30),(-1.5,.21)],
        cab=[(1.10,.82),(.98,.93),(.30,1.395),(.02,1.475),(-.6,1.50),(-1.20,1.455),(-1.42,1.37),(-1.70,.98),(-1.62,.8)],
        sec=[(-1,.14),(.73,.14),(.80,.30),(.845,.52),(.85,.68),(.835,.80),(.80,.90),(.755,1.03),(-1,1.04)],tum=[(-1,.7),(.80,.7),(.755,.97),(.60,1.38),(.50,1.49),(0,1.525),(-1,1.525)],
        plan=[(-1,2),(-1,-2),(0,-1.80),(.50,-1.775),(.74,-1.63),(.83,-1.2),(.85,0),(.835,1.15),(.76,1.53),(.52,1.745),(0,1.80)]),
     'taxi':dict(L=4.3,W=1.8,H=1.58,wr=.35,wz=1.35,k=.09,
        body=[(1.9,.25),(2.06,.36),(2.10,.58),(2.07,.76),(1.90,.89),(1.3,.955),(.7,.985),(-1.0,.985),(-1.6,.955),(-2.0,.87),(-2.10,.72),(-2.11,.45),(-2.0,.27)],
        cab=[(1.20,.85),(1.08,.96),(.50,1.40),(.22,1.50),(-.35,1.525),(-.88,1.47),(-1.10,1.37),(-1.62,.95),(-1.6,.82)],
        sec=[(-1,.16),(.76,.16),(.84,.32),(.89,.55),(.90,.72),(.87,.86),(.80,.96),(.76,1.05),(-1,1.05)],tum=[(-1,.7),(.83,.7),(.78,.97),(.63,1.38),(.52,1.49),(0,1.55),(-1,1.55)],
        plan=[(-1,2.4),(-1,-2.4),(0,-2.12),(.52,-2.08),(.78,-1.9),(.87,-1.4),(.90,0),(.885,1.35),(.80,1.86),(.55,2.06),(0,2.12)]),
     'suv':dict(L=4.5,W=2.0,H=1.95,wr=.42,wz=1.4,k=.05,
        body=[(1.95,.36),(2.14,.46),(2.215,.70),(2.20,.98),(2.08,1.085),(1.2,1.15),(.8,1.18),(-1.9,1.20),(-2.17,1.15),(-2.21,.9),(-2.20,.55),(-2.05,.38)],
        cab=[(1.25,1.02),(1.12,1.15),(.60,1.70),(.36,1.81),(-.5,1.855),(-1.72,1.83),(-1.96,1.74),(-2.15,1.18),(-2.05,1.0)],
        sec=[(-2,.30),(.86,.30),(.95,.46),(.985,.72),(1.0,.92),(.985,1.05),(.93,1.12),(.90,1.25),(-2,1.25)],tum=[(-2,.9),(.95,.9),(.905,1.18),(.77,1.70),(.66,1.83),(0,1.885),(-2,1.885)],
        plan=[(-2,2.6),(-2,-2.6),(0,-2.23),(.66,-2.2),(.90,-2.06),(.98,-1.6),(1.0,0),(.985,1.5),(.90,1.95),(.66,2.17),(0,2.23)]),
     'jeep':dict(L=3.9,W=1.8,H=1.92,wr=.42,wz=1.2,k=.032,
        body=[(1.80,.44),(1.90,.54),(1.905,1.0),(1.86,1.08),(.85,1.15),(-1.8,1.16),(-1.89,1.10),(-1.90,.54),(-1.8,.44)],
        cab=[(.86,1.02),(.78,1.14),(.54,1.72),(.40,1.80),(-1.66,1.82),(-1.82,1.74),(-1.87,1.14),(-1.8,1.0)],
        sec=[(-1,.40),(.80,.40),(.87,.50),(.89,.75),(.885,1.02),(.85,1.10),(.84,1.2),(-1,1.2)],tum=[(-1,.9),(.86,.9),(.845,1.14),(.79,1.70),(.70,1.80),(0,1.84),(-1,1.84)],
        plan=[(-1,2.2),(-1,-2.2),(0,-1.91),(.76,-1.90),(.88,-1.80),(.89,0),(.88,1.0),(.80,1.80),(.66,1.90),(0,1.92)])}[t]
    B=Build(t,S['L'],S['W'],S['H']); at=B.at; H,W2,wr,wz,k=S['L']/2,S['W']/2,S['wr'],S['wz'],S['k']; boxy=t=='jeep'; n1=1 if boxy else 2
    pb,pc,ps,pt,pp=[chaikin(S[q],n) for q,n in(('body',n1),('cab',n1),('sec',1),('tum',1),('plan',2))]; ra=wr+.062
    def shell(x,y,z):
        ax=A(x); q=poly(ax,z,pp); b=smax(smax(poly(z,y,pb),poly(ax,y,ps),k),q,k); c=smax(smax(poly(z,y,pc),poly(ax,y,pt),k*.9),q+.03,k); d=smin(b,c,.028)
        s1,s2={'hatch':(.80+.035*z,.44+.03*z),'taxi':(.79+.0*z,.46+0*z),'suv':(1.02+.012*z,.68+0*z),'jeep':(1.06+0*z,.70+0*z)}[t]; m=np.clip((ax-W2+.20)/.08,0,1)*np.clip((H-.10-A(z))/.25,0,1)
        return d+m*(.007*np.tanh((y-s1)/.009)+.006*np.exp(-((y-s2)/.035)**2))
    def body(x,y,z,cut=True):
        b=shell(x,y,z); ax=A(x); f=1e9
        for w in(wz,-wz):
            r=hyp(y-wr,z-w); fl=np.maximum(np.maximum(A(r-ra-.012)-(.045 if t in('suv','jeep') else .022),ax-W2-(.035 if t in('suv','jeep') else .005)),-(ax-W2+.13)); b=smin(b,np.maximum(fl,-(y-wr+.12)),.05)
        if not cut: return b
        for w in(wz,-wz): b=smax(b,-smax(hyp(y-wr,z-w)-ra-.018,-(ax-W2+.42),.02),.012)
        return b
    und=lambda c,F:((F[:,1]<-.6)&(c[:,1]<wr+.3)&(A(c[:,0])<W2-.05))|((np.minimum(hyp(c[:,1]-wr,c[:,2]-wz),hyp(c[:,1]-wr,c[:,2]+wz))<ra+.03)&(A(c[:,0])<W2-.03)&(shell(c[:,0],c[:,1],c[:,2])<-.022))
    B.add(body,(-W2-.05,.1,-H-.02),(W2+.05,S['H']+.02,H+.02),.019,'body',30000,2200,und)
    from fittings import car_fittings
    conf=lambda off,sh,h,kind,tris,lo,hi,far=None:B.add(lambda x,y,z:smax(shell(x,y,z)-off,sh(x,y,z),.006),lo,hi,h,kind,tris,far)
    F0=(-W2,.2,H-.75); F1=(W2,1.2,H+.06); R0=(-W2-.04,.2,-H-.08); R1=(W2+.04,1.4,-H+.6)
    zf=lambda z:-(z-H+.7); zr=lambda z:(z+H-.55); bx=lambda u,v,cu,cv,a,b,r:hyp(np.maximum(A(u-cu)-a+r,0),np.maximum(A(v-cv)-b+r,0))+np.minimum(np.maximum(A(u-cu)-a+r,A(v-cv)-b+r),0)-r
    ln=lambda u,v,p,q,w:cap(u,v,0*u,(*p,0),(*q,0),w)
    if t=='hatch':
        conf(.007,lambda x,y,z:np.maximum(bx(A(x)+.35*(y-.66),y,.60,.66,.165,.075,.05),zf(z)),.014,'white',700,F0,F1,120); conf(.010,lambda x,y,z:np.maximum(bx(x,y,0,.665,.36,.035,.03),zf(z)),.014,'black',500,F0,F1,60); conf(.016,lambda x,y,z:np.maximum(bx(x,y,0,.70,.36,.007,.006),zf(z)),.012,'chrome',500,F0,F1); conf(.008,lambda x,y,z:np.maximum(bx(x,y,0,.38,.5,.075,.06),zf(z)),.018,'black',600,F0,F1,80); conf(.007,lambda x,y,z:np.maximum(bx(A(x),y,.66,.37,.05,.05,.05),zf(z)),.013,'white',400,F0,F1)
        conf(.016,lambda x,y,z:np.maximum(bx(A(x),y,.68+.0*y,.92,.075,.14,.05),zr(z)),.012,'red',2600,R0,R1,120); conf(.008,lambda x,y,z:np.maximum(bx(x,y,0,.36,.56,.07,.05),zr(z)),.018,'black',600,R0,R1,80)
    elif t=='taxi':
        for q in(1,): B.mir(lambda x,y,z:ell(x,y,z,(.63,.705,2.02),(.115,.115,.09)),(.48,.56,1.85),(.78,.85,2.13),.014,'white',700,110)
        B.mir(lambda x,y,z:smax(A(hyp(x-.63,y-.705)-.125)-.014,A(z-2.035)-.03,.01),(.46,.54,1.98),(.80,.87,2.09),.011,'chrome',900,90); conf(.006,lambda x,y,z:np.maximum(bx(x,y,0,.66,.44,.13,.05),zf(z)),.016,'black',500,F0,F1,60)
        conf(.022,lambda x,y,z:np.maximum(np.maximum(bx(x,y,0,.66,.44,.13,.05),A((y-.66)-np.round((y-.66)/.048)*.048)-.009),zf(z)),.012,'chrome',2600,F0,F1,160); conf(.03,lambda x,y,z:np.maximum(A(bx(x,y,0,.66,.455,.145,.06))-.012,zf(z)),.012,'chrome',900,F0,F1,90)
        B.mir(lambda x,y,z:rbox(x,y,z,(.74,.74,-2.02),(.07,.13,.07),.045),(.64,.58,-2.12),(.85,.9,-1.92),.014,'red',600,100); pass
        B.add(lambda x,y,z:rbox(x,y,z,(0,1.61,-.28),(.26,.075,.085),.03),(-.3,1.5,-.4),(.3,1.72,-.16),.016,'sign',500,90); conf(.012,lambda x,y,z:np.maximum(ln(x,z,(0,1.15),(0,1.98),.012),-(y-.8)),.014,'chrome',300,(-.05,.8,1.05),(.05,1.1,2.1))
    elif t=='suv':
        conf(.008,lambda x,y,z:np.maximum(bx(A(x)+.25*(y-.92),y,.76,.92,.16,.065,.03),zf(z)),.014,'white',700,F0,F1,110); conf(.010,lambda x,y,z:np.maximum(bx(x,y,0,.88,.52,.135,.05),zf(z)),.016,'black',500,F0,F1,70); conf(.028,lambda x,y,z:np.maximum(np.maximum(bx(x,y,0,.88,.52,.135,.05),A(x-np.round(x/.115)*.115)-.014),zf(z)),.013,'chrome',2600,F0,F1,170); conf(.03,lambda x,y,z:np.maximum(A(bx(x,y,0,.88,.535,.15,.06))-.014,zf(z)),.013,'chrome',900,F0,F1,90)
        conf(.012,lambda x,y,z:np.maximum(bx(x,y,0,.55,.6,.07,.05),zf(z)),.018,'black',600,F0,F1,80); conf(.014,lambda x,y,z:np.maximum(bx(x,y,0,.425,.5,.028,.02),zf(z)),.014,'chrome',500,F0,F1,60); conf(.016,lambda x,y,z:np.maximum(bx(A(x),y,.91,1.12,.05,.20,.03),zr(z)),.012,'red',2600,R0,R1,120); conf(.012,lambda x,y,z:np.maximum(bx(x,y,0,.52,.7,.08,.05),zr(z)),.02,'black',500,R0,R1,70)
        B.mir(lambda x,y,z:np.minimum(cap(x,y,z,(.70,1.905,.25),(.70,1.92,-1.6),.018),np.minimum(cap(x,y,z,(.70,1.84,.2),(.70,1.905,.25),.02),cap(x,y,z,(.70,1.85,-1.62),(.70,1.92,-1.6),.02))),(.64,1.8,-1.7),(.76,1.96,.32),.016,'chrome',500,70); B.mir(lambda x,y,z:rbox(x,y,z,(.99,.36,0),(.10,.025,.80),.02),(.86,.3,-.85),(1.12,.42,.85),.018,'steel',400,50); spare(B,(0,.98,-H-.10),.40)
    else:
        B.mir(lambda x,y,z:ell(x,y,z,(.60,.90,1.86),(.12,.12,.09)),(.45,.75,1.7),(.75,1.05,1.98),.014,'white',700,110); B.mir(lambda x,y,z:smax(A(hyp(x-.60,y-.90)-.13)-.014,A(z-1.88)-.04,.01),(.43,.73,1.82),(.77,1.07,1.94),.011,'chrome',800,80); conf(.012,lambda x,y,z:np.maximum(bx(A(x)-np.round(A(x)/.095)*.095,y,0,.88,.022,.15,.02),np.maximum(zf(z),A(x)-.42)),.012,'black',1200,F0,F1,90)
        conf(.035,lambda x,y,z:np.maximum(A(y-.54)-.075,-(A(z)-H+.28)),.02,'dark',2200,(-W2-.05,.4,-H-.06),(W2+.05,.68,H+.06),240); bar=lambda x,y,z:np.minimum(np.minimum(cap(A(x),y,z,(.42,.5,2.0),(.40,1.12,2.02),.026),cap(A(x),y,z,(0,1.12,2.02),(.40,1.12,2.02),.026)),np.minimum(cap(A(x),y,z,(0,.80,2.02),(.41,.80,2.02),.02),cap(A(x),y,z,(.42,.55,2.0),(.42,.55,1.86),.03))); B.add(bar,(-.5,.45,1.82),(.5,1.18,2.08),.016,'dark',2000,200)
        B.mir(lambda x,y,z:rbox(x,y,z,(.80,.90,-1.89),(.05,.12,.03),.02),(.72,.75,-1.95),(.88,1.05,-1.83),.014,'red',300,50); spare(B,(-.15,1.08,-H-.10),.38)
        B.add(lambda x,y,z:rbox(x,y,z,(0,1.89,0),(.60,.022,.13),.015),(-.65,1.85,-.17),(.65,1.93,.17),.016,'dark',500,60); B.mir(lambda x,y,z:cap(x,y,z,(.93,.72,1.2),(.9,.72,1.2),.001),(.9,.7,1.18),(.95,.74,1.22),.02,'dark',20); B.add(lambda x,y,z:cap(x,y,z,(.7,1.8,-1.7),(.7,2.75,-1.85),.006),(.66,1.8,-1.9),(.74,2.8,-1.65),.012,'dark',120)
    # mirrors, handles, wipers, plates, exhaust
    yb=dict(hatch=.98,taxi=.99,suv=1.2,jeep=1.17)[t]; am=dict(hatch=.70,taxi=.78,suv=.80,jeep=.62)[t]
    B.mir(lambda x,y,z:smin(ell(x,y,z,(W2+.085,yb+.085,am-.02),(.095,.07,.06)),cap(x,y,z,(W2-.08,yb+.02,am),(W2+.05,yb+.05,am),.018),.03),(W2-.14,yb-.05,am-.12),(W2+.2,yb+.18,am+.08),.016,'chrome' if t=='taxi' else 'dark' if boxy else 'paint',600,80)
    cz=S['cab'][2]; yw=yb+.07; ey=dict(hatch=.25,taxi=.29,suv=.38,jeep=.44)[t]
    pf,pr=dict(hatch=((0,.50),(0,.70)),taxi=((0,.405),(0,.66)),suv=((0,.68),(.0,.62)),jeep=((0,.57),(.5,.60)))[t]
    for (px,py),zz in((pf,1),(pr,-1)): B.add(lambda x,y,z:rbox(x,y,z,(px,py,zz*(H+(.0 if t!='suv' or zz>0 else .0)+dict(hatch=.028,taxi=.05,suv=.03 if zz>0 else .045,jeep=.05)[t])),(.25,.06,.020),.005),(px-.27,py-.08,zz*H-.1),(px+.27,py+.08,zz*H+.1),.02,'body',60,14)
    # ---- skin ----
    cab=np.array(S['cab']); 
    if t=='hatch':
        win=[[(.80,1.0),(.32,1.33),(.12,1.385),(-.30,1.40),(-.34,1.0)],[(-.41,1.0),(-.37,1.40),(-.80,1.40),(-1.10,1.36),(-1.20,1.27),(-1.38,1.02)]]; doors=[[(.80,.97),(.84,.60),(.74,.34),(-.36,.33),(-.38,.99),(-.335,1.425)]]; hood=[(.74,-.62),(1.42,-.55),(1.60,-.40),(1.60,.40),(1.42,.55),(.74,.62)]; ws=[(-.66,1.0),(.66,1.0),(.545,1.375),(.3,1.405),(-.3,1.405),(-.545,1.375)]; rw=[(-.60,1.07),(.60,1.07),(.52,1.33),(-.52,1.33)]; boot='R'
    elif t=='taxi':
        win=[[(.90,1.02),(.50,1.34),(.32,1.405),(-.16,1.42),(-.18,1.02)],[(-.25,1.02),(-.23,1.42),(-.72,1.40),(-.90,1.35),(-1.26,1.03)]]; doors=[[(.92,1.0),(.96,.60),(.86,.36),(-.22,.35),(-.22,1.0),(-.20,1.45)],[(-.22,.35),(-.80,.36),(-.98,.62),(-1.28,.98)]]; hood=[(.92,-.62),(1.86,-.56),(1.98,-.42),(1.98,.42),(1.86,.56),(.92,.62)]; ws=[(-.68,1.03),(.68,1.03),(.56,1.36),(.3,1.42),(-.3,1.42),(-.56,1.36)]; rw=[(-.62,1.05),(.62,1.05),(.52,1.33),(.3,1.38),(-.3,1.38),(-.52,1.33)]; boot='T'
        for c in 'TFB': pass
        top=(222,163,18)
        at.area('T',[(1.02,-.95),(1.02,.95),(-1.45,.95),(-1.45,-.95)],col=top,ro=95); at.area('F',[(-.9,1.0),(.9,1.0),(.9,1.6),(-.9,1.6)],col=top,ro=95); at.area('B',[(-.9,1.0),(.9,1.0),(.9,1.6),(-.9,1.6)],col=top,ro=95); at.both([(1.05,1.0),(.95,1.6),(-1.0,1.6),(-1.6,1.0)],col=top,ro=95)
        at.both([(1.98,.80),(1.98,.835),(-2.0,.835),(-2.0,.80)],col=top,ro=95); [at.text(c,(-.22,.62),'TOOFAN TAXI UNION',.066,top) for c in 'RL']; [at.text(c,(.66,.62),'42',.11,top) for c in 'RL']
    elif t=='suv':
        win=[[(.93,1.25),(.60,1.60),(.44,1.68),(-.13,1.71),(-.13,1.25)],[(-.20,1.25),(-.20,1.71),(-1.02,1.72),(-1.06,1.25)],[(-1.14,1.25),(-1.10,1.72),(-1.72,1.69),(-1.86,1.60),(-1.98,1.25)]]; doors=[[(.96,1.22),(1.0,.75),(.90,.50),(-.17,.50),(-.17,1.75)],[(-.17,.50),(-.82,.50),(-.99,.72),(-1.10,1.0),(-1.10,1.75)]]; hood=[(.95,-.76),(1.95,-.70),(2.10,-.55),(2.10,.55),(1.95,.70),(.95,.76)]; ws=[(-.80,1.23),(.80,1.23),(.68,1.67),(.4,1.71),(-.4,1.71),(-.68,1.67)]; rw=[(-.70,1.30),(.70,1.30),(.63,1.66),(-.63,1.66)]; boot='R'
        at.both([(2.2,.45),(2.2,.58),(-2.2,.58),(-2.2,.45)],col=(28,28,30),ro=170); at.both([(.92,.70),(.92,.725),(-.98,.725),(-.98,.70)],col=(200,204,208),ro=40,me=235)
    else:
        win=[[(.60,1.24),(.45,1.60),(.33,1.69),(-.30,1.69),(-.30,1.24)],[(-.40,1.24),(-.40,1.69),(-1.62,1.69),(-1.70,1.62),(-1.74,1.24)]]; doors=[[(.70,1.17),(.70,.62),(.62,.52),(-.35,.52),(-.35,1.74)]]; hood=[(.76,-.70),(1.86,-.62),(1.86,.62),(.76,.70)]; ws=[(-.76,1.23),(.76,1.23),(.70,1.66),(-.70,1.66)]; rw=[(-.66,1.28),(.66,1.28),(.62,1.64),(-.62,1.64)]; boot='R'
        at.both([(1.95,.78),(1.95,1.0),(-1.95,1.0),(-1.95,.78)],col=(22,44,120),ro=80); at.both([(1.95,1.0),(1.95,1.035),(-1.95,1.035),(-1.95,1.0)],col=(176,20,28),ro=80); [at.text(c,(.0,.89),'TOOFAN NAGAR POLICE',.078,(240,240,240)) for c in 'RL']; at.text('T',(1.32,0),'POLICE',.2,(22,44,120),rot=-90); at.text('B',(-.45,1.05),'POLICE',.10,(22,44,120))
    for a,b in zip(win[:-1],win[1:]):
        za=min(p[0] for p in a); zb=max(p[0] for p in b); ya=min(p[1] for p in a); yt=min(max(p[1] for p in a),max(p[1] for p in b))
        if t!='taxi': at.both([(za+.01,ya),(za+.01,yt),(zb-.01,yt),(zb-.01,ya)],col=(9,9,10),ro=60,ht=125)
    for w in win: at.glass('R',w); at.glass('L',w)
    ry=yb-.16; at.both([(wz-ra-.10,ry),(wz-ra-.10,ry+.022),(wz-ra-.18,ry+.022),(wz-ra-.18,ry)],col=(226,120,14),ro=40)
    if t=='hatch': at.both([(.72,.10),(.72,.335),(-.72,.335),(-.72,.10)],col=(20,20,22),ro=170)
    at.glass('F',ws,.03); at.glass('B',rw,.03)
    for d in doors: at.gap(d)
    at.gap(hood,'T'); at.gap([(.98 if t!='suv' else .95,S['sill'] if 'sill' in S else .36),(-1.0,.36)] ,'RL') if t in('hatch','taxi') else None
    if boot=='T': at.gap([(-1.55,-.62),(-2.0,-.55)],'T'); at.gap([(-1.55,.62),(-2.0,.55)],'T'); at.gap([(-1.55,-.62),(-1.55,.62)],'T'); at.gap([(-.6,.86),(-.58,.5),(.58,.5),(.6,.86)],'B')
    else: g=dict(hatch=.62,suv=.80,jeep=.78)[t]; at.gap([(-g,yb-.02),(-g*.92,.52 if t!='hatch' else .46),(g*.92,.52 if t!='hatch' else .46),(g,yb-.02)],'B')
    if t in('hatch','suv'): at.gap([(-W2,.60 if t=='hatch' else .74),(-.46,.565 if t=='hatch' else .70),(.46,.565 if t=='hatch' else .70),(W2,.60 if t=='hatch' else .74)],'F')
    fz=-1.02 if t!='jeep' else -.9; at.gap([(fz-.08,yb-.10),(fz+.08,yb-.10),(fz+.08,yb-.25),(fz-.08,yb-.25),(fz-.08,yb-.10)],'R')
    pl=dict(hatch='TN 09 C 2716',taxi='TN 01 T 0042',suv='TN 01 SETH 1',jeep='TN 01 P 0107')[t]; 
    car_fittings(B,t,S,body,ra,win,ws,rw,pf,pr,yb,H,W2,wr,wz)
    return B,dict(dirt=dict(hatch=.20,taxi=.24,suv=.10,jeep=.28)[t],low=.42 if t in('hatch','taxi') else .52,seed=len(t))
def spare(B,c,r):
    x0,y0,z0=c; f=lambda x,y,z:np.minimum(smax(A(hyp(x-x0,y-y0)-r*.78)-r*.22,A(z-z0)-.09,.05),smax(hyp(x-x0,y-y0)-r*.6,A(z-z0)-.05,.02)); B.add(f,(x0-r-.03,y0-r-.03,z0-.13),(x0+r+.03,y0+r+.03,z0+.13),.026,'rubber',1400,180); B.add(lambda x,y,z:cylz(x,y,z,(x0,y0,z0-.06),r*.42,.025),(x0-r*.5,y0-r*.5,z0-.11),(x0+r*.5,y0+r*.5,z0),.016,'chrome',500,60)
def auto():
    B=Build('auto',2.9,1.5,2.02); at=B.at; tub=chaikin([(1.02,.30),(1.24,.40),(1.32,.62),(1.27,.86),(1.10,1.02),(.90,1.10),(.80,1.04),(.72,.46),(-.98,.44),(-1.04,.96),(-1.36,.97),(-1.42,.86),(-1.42,.42),(-1.32,.30)],1,.18); pl=chaikin([(-1,1.8),(-1,-1.8),(0,-1.44),(.62,-1.44),(.735,-1.32),(.735,.05),(.68,.42),(.56,.80),(.40,1.14),(.20,1.30),(0,1.33)],2)
    def tb(x,y,z):
        ax=A(x); b=smax(poly(z,y,tub),poly(ax,z,pl),.06); w=smax(smax(A(poly(ax,z,pl)+.02)-.02,poly(z,y,np.array([(-.10,.40),(-.16,.72),(-.22,.80),(-1.1,.86),(-1.1,.40)])),.03),-(ax-.5),.02); b=smin(b,w,.02)
        b=smax(b,-smax(hyp(y-.30,z+.85)-.37,-(ax-.44),.02),.02); fw=smax(A(hyp(y-.30,z-1.12)-.375)-.02,smax(ax-.12,-(y-.34),.02),.02); return smin(smax(b,-smax(hyp(y-.30,z-1.12)-.36,ax-.13,.02),.02),fw,.03)
    B.add(tb,(-.8,.2,-1.5),(.8,1.2,1.52),.017,'body',17000,1700,lambda c,F:F[:,1]<-.6,lambda c,F:((F[:,2]<-.42)&(c[:,2]>-1.3))|((F[:,2]>.42)&(c[:,2]<.9))|((A(F[:,0])>.56)&(F[:,0]*c[:,0]<0)))
    out=chaikin([(.86,1.70),(.80,1.84),(.45,1.95),(-.75,1.985),(-1.20,1.93),(-1.41,1.70),(-1.43,.90),(-1.0,.88),(-.9,1.2)],2,.2); open_=chaikin([(.95,.4),(.80,1.68),(.55,1.745),(-.62,1.745),(-.84,1.62),(-.92,1.2),(-.94,.4)],1,.18)
    def cp(x,y,z):
        ax=A(x); o=smax(smax(poly(z,y,chaikin([(.86,1.70),(.80,1.84),(.45,1.95),(-.75,1.985),(-1.20,1.93),(-1.41,1.70),(-1.43,.90),(.9,.88)],2,.2)),ax-.725+np.maximum(y-1.45,0)*.16,.10),-(y-.95),.02); s=smax(o,-(o+.03),.01); s=smax(s,-poly(z,y,open_),.02); return smax(s,-smax(smax(ax-.64,-(z-.2),.03),y-1.77,.02),.02)
    B.add(cp,(-.78,.9,-1.5),(.78,2.05,.95),.018,'canvas',11000,1200)
    fr=lambda x,y,z:np.minimum(np.minimum(cap(A(x),y,z,(.56,1.02,.92),(.585,1.80,.78),.024),cap(A(x),y,z,(0,1.80,.80),(.585,1.80,.78),.022)),np.minimum(cap(A(x),y,z,(.70,.45,-.14),(.70,1.86,-.16),.018),cap(A(x),y,z,(0,1.045,.96),(.56,1.02,.92),.02))); B.add(fr,(-.76,.4,-.25),(.76,1.88,1.02),.02,'dark',1800,240)
    B.add(lambda x,y,z:np.minimum(rbox(x,y,z,(0,.66,-.70),(.60,.09,.27),.06),rbox(x,y,z,(0,.98,-.96),(.60,.27,.07),.06)),(-.64,.54,-1.08),(.64,1.3,-.4),.028,'seat2',1600,200); B.add(lambda x,y,z:np.minimum(rbox(x,y,z,(0,.70,.06),(.30,.06,.20),.05),rbox(x,y,z,(0,.55,.06),(.26,.12,.16),.02)),(-.35,.4,-.18),(.35,.8,.3),.025,'seat',700,90)
    B.add(lambda x,y,z:np.minimum(np.minimum(cap(x,y,z,(0,.5,.80),(0,1.02,.62),.03),cap(A(x),y,z,(0,1.02,.62),(.26,1.06,.55),.017)),cap(A(x),y,z,(.27,1.06,.55),(.36,1.07,.52),.024)),(-.42,.45,.45),(.42,1.12,.86),.016,'dark',900,120)
    B.add(lambda x,y,z:ell(x,y,z,(0,.80,1.295),(.105,.105,.06)),(-.13,.67,1.2),(.13,.93,1.38),.013,'white',500,90); B.add(lambda x,y,z:smax(A(hyp(x,y-.80)-.115)-.014,A(z-1.30)-.03,.01),(-.14,.66,1.25),(.14,.94,1.35),.011,'chrome',500,70); B.mir(lambda x,y,z:ell(x,y,z,(.33,.86,1.13),(.045,.035,.05)),(.27,.80,1.06),(.39,.92,1.2),.012,'amber',160)
    B.mir(lambda x,y,z:rbox(x,y,z,(.62,.78,-1.425),(.06,.09,.025),.02),(.54,.67,-1.47),(.7,.89,-1.38),.013,'red',260,50); B.mir(lambda x,y,z:smin(cap(x,y,z,(.60,1.42,.84),(.78,1.46,.90),.009),ell(x,y,z,(.82,1.46,.90),(.05,.075,.02)),.01),(.58,1.35,.8),(.9,1.56,.95),.011,'chrome',360,50); B.add(lambda x,y,z:rbox(x,y,z,(0,.36,-1.45),(.62,.035,.03),.02),(-.66,.3,-1.5),(.66,.42,-1.4),.018,'dark',300,40)
    for zz,yy in((-1.44,.60),): B.add(lambda x,y,z:rbox(x,y,z,(0,yy,zz-.018),(.25,.06,.014),.005),(-.27,yy-.08,zz-.06),(.27,yy+.08,zz+.04),.02,'body',60,14)
    at.both([(-.16,.70),(-.20,.77),(-1.42,.77),(-1.42,.70)],col=(226,170,20),ro=95);  at.text('B',(0,.82),'MAA KA AASHIRWAD',.066,(240,215,120)); at.text('F',(0,.97),'CHAL BETA',.07,(240,215,120)); at.gap([(-.55,.93),(-.55,.68),(.55,.68),(.55,.93)],'B'); [at.gap([(-.40+i*.16,.90),(-.40+i*.16,.89)],'B') for i in range(1)]; at.gap([(1.0,.40),(1.02,1.0)])
    from fittings import auto_fittings; auto_fittings(B,tb,cp)
    return B,dict(dirt=.34,low=.4,seed=5)
def scooter():
    B=Build('scooter',1.9,.8,1.4); at=B.at
    def bd(x,y,z):
        ax=A(x); zc=.40-.30*(y-.62)-1.5*ax*ax; sh=smax(A(z-zc)-.022,smax(hyp(ax/.27,np.maximum(A(y-.66)-.12,0)/.24)*.25-.25,.0*x+A(y-.66)-.35,.04),.02); fl=rbox(x,y,z,(0,.335,.12),(.17,.035,.30),.03); tl=smin(ell(x,y,z,(0,.60,-.50),(.205,.215,.42)),ell(x,y,z,(0,.72,-.78),(.13,.12,.24)),.12); tl=smax(tl,-(hyp(y-.32,z+.70)-.36),.03); neck=cap(x,y,z,(0,.62,.44),(0,.96,.36),.055,.045); hd=smin(ell(x,y,z,(0,1.04,.40),(.13,.10,.13)),ell(x,y,z,(0,1.05,.33),(.25,.045,.06)),.06)
        b=smin(smin(smin(sh,fl,.07),tl,.09),smin(neck,hd,.05),.03); mg=smax(smax(A(hyp(y-.32,z-.75)-.350)-.012,ax-.068+0*y,.02),-(y-.47+.35*(z-.75)),.03); return np.minimum(b,mg)
    B.add(bd,(-.34,.2,-1.1),(.34,1.2,1.2),.012,'body',18000,1700,lambda c,F:F[:,1]<-.75)
    B.add(lambda x,y,z:smax(smin(rbox(x,y,z,(0,.835,-.26),(.135,.05,.26),.045),rbox(x,y,z,(0,.875,-.58),(.115,.045,.20),.045),.08),-(y-.78),.02),(-.17,.75,-.82),(.17,.96,.04),.018,'seat',1200,160); B.add(lambda x,y,z:np.minimum(cap(A(x),y,z,(0,.33,.75),(.0,.70,.44),.028),cap(A(x),y,z,(.085,.30,.75),(.075,.66,.50),.022)),(-.13,.25,.4),(.13,.72,.8),.016,'steel',700,90)
    B.mir(lambda x,y,z:cap(x,y,z,(.24,1.05,.33),(.36,1.055,.30),.021),(.2,1.0,.26),(.4,1.1,.38),.012,'rubber',260,40); B.mir(lambda x,y,z:np.minimum(cap(x,y,z,(.20,1.07,.35),(.29,1.28,.33),.007),ell(x,y,z,(.30,1.325,.33),(.075,.055,.016))),(.17,1.05,.28),(.39,1.4,.38),.010,'chrome',500,70)
    B.add(lambda x,y,z:ell(x,y,z,(0,1.045,.50),(.085,.075,.05)),(-.11,.95,.43),(.11,1.14,.57),.012,'white',500,80); B.mir(lambda x,y,z:ell(x,y,z,(.20,.86,.325),(.035,.03,.025)),(.15,.82,.28),(.25,.9,.37),.010,'amber',160); B.add(lambda x,y,z:ell(x,y,z,(0,.72,-1.0),(.085,.05,.04)),(-.1,.65,-1.05),(.1,.79,-.94),.012,'red',260,50); B.mir(lambda x,y,z:ell(x,y,z,(.12,.73,-.96),(.03,.025,.03)),(.08,.69,-1.0),(.16,.77,-.91),.010,'amber',120)
    B.add(lambda x,y,z:np.minimum(cap(x,y,z,(.17,.30,-.35),(.19,.36,-.95),.028,.045),cap(x,y,z,(.10,.24,.0),(.17,.30,-.35),.02)),(.06,.18,-1.03),(.26,.42,.05),.016,'chrome',600,80); B.add(lambda x,y,z:rbox(x,y,z,(-.02,.32,-.45),(.12,.10,.26),.05),(-.16,.2,-.74),(.12,.44,-.17),.022,'steel',500,60); B.add(lambda x,y,z:np.minimum(cap(A(x),y,z,(.13,.78,-.72),(.13,.86,-1.0),.012),cap(A(x),y,z,(0,.86,-1.0),(.13,.86,-1.0),.012)),(-.16,.75,-1.03),(.16,.89,-.7),.012,'chrome',500,60); B.add(lambda x,y,z:cap(x,y,z,(-.12,.28,.05),(-.22,.05,.10),.012),(-.25,.03,0),(-.1,.3,.13),.012,'steel',120)
    B.add(lambda x,y,z:rbox(x,y,z,(0,.56,-1.03),(.11,.06,.008),.005),(-.13,.48,-1.06),(.13,.64,-1.0),.014,'plain',60,12); at.both([(-.2,.60),(-.85,.72),(-.85,.745),(-.2,.63)],col=(205,208,212),ro=40,me=220); [at.text(c,(-.52,.53),'Hawa',.085,(235,235,230),ro=50,me=120) for c in 'RL']; at.gap([(-.18,.42),(-.16,.72)]); at.line('F',[(0,.42),(0,.90)],w=.012,col=(205,208,212),ro=40,me=220)
    from fittings import scooter_fittings; scooter_fittings(B,bd); return B,dict(dirt=.16,low=.25,seed=8)
ART=[(214,62,28),(236,160,24),(20,116,112),(178,24,84),(32,70,150),(38,120,58)]; CREAM=(246,226,180)
def flower(at,c,p,r,cols,n=8):
    for lay,(q,rr) in enumerate(((r,.40),(r*.62,.34))):
        for i in range(n): a=i*2*np.pi/n+lay*np.pi/n; m=(p[0]+np.cos(a)*q*.55,p[1]+np.sin(a)*q*.55); at.area(c,[(m[0]+np.cos(a)*q*.5*np.cos(t)-np.sin(a)*q*rr*.7*np.sin(t),m[1]+np.sin(a)*q*.5*np.cos(t)+np.cos(a)*q*rr*.7*np.sin(t)) for t in np.linspace(0,6.28,14)[:-1]],col=cols[lay])
    at.disc(c,p,r*.2,col=cols[2])
def truck():
    B=Build('truck',7.2,2.5,3.45); at=B.at; cb=chaikin([(3.42,.72),(3.55,.86),(3.57,1.55),(3.45,2.40),(3.34,2.72),(3.10,2.80),(1.52,2.80),(1.42,2.70),(1.42,.98),(1.72,.96),(2.95,.74)],1,.14); pl=chaikin([(-2,4),(-2,1.42),(1.17,1.42),(1.19,1.6),(1.19,3.05),(1.10,3.42),(.7,3.56),(0,3.60),(0,4)],1); pl=chaikin([(-2,1.42),(1.18,1.42),(1.19,3.05),(1.10,3.42),(.7,3.56),(-2,3.6)],2)
    def cab(x,y,z): ax=A(x); b=smax(smax(poly(z,y,cb),poly(ax,z,pl),.07),ax-1.19+np.maximum(y-1.9,0)*.06,.07); return smax(b,-smax(hyp(y-.55,z-2.4)-.66,-(ax-.72),.03),.025)
    B.add(cab,(-1.25,.6,1.36),(1.25,2.88,3.64),.030,'body',15000,1200,lambda c,F:((F[:,1]<-.6)&(c[:,1]<1.6))|((hyp(c[:,1]-.55,c[:,2]-2.4)<.69)&(A(c[:,0])<1.15)),lambda c,F:F[:,2]<-.42)
    def bed(x,y,z):
        ax=A(x); fl=rbox(x,y,z,(0,1.10,-1.13),(1.22,.09,2.45),.02); sd=rbox(ax,y,z,(1.19,1.98,-1.13),(.035,.86,2.45),.015); hd=np.minimum(rbox(x,y,z,(0,2.05,1.29),(1.22,.95,.035),.015),rbox(x,y,z,(0,1.98,-3.55),(1.22,.86,.035),.015)); return np.minimum(np.minimum(fl,sd),hd)
    B.add(bed,(-1.3,.95,-3.64),(1.3,3.05,1.38),.05,'body',5200,700,None,lambda c,F:(F[:,2]>.42)|((F[:,2]<-.42)&(c[:,2]>-3.5))|((A(F[:,0])>.56)&(F[:,0]*c[:,0]<0))|(F[:,1]>.7))
    ribs=lambda x,y,z:np.maximum(rbox(A(x),y,z,(1.245,1.98,-1.13),(.03,.88,2.47),.01),A((z+1.13)-np.clip(np.round((z+1.13)/.81),-3,3)*.81)-.035); B.add(lambda x,y,z:np.minimum(ribs(x,y,z),np.minimum(rbox(A(x),y,z,(1.23,2.87,-1.13),(.055,.045,2.48),.02),rbox(A(x),y,z,(1.23,1.10,-1.13),(.05,.05,2.48),.02))),(-1.31,.98,-3.66),(1.31,2.95,1.4),.036,'steel',5000,500)
    # crown over the cab, chassis, tank, bumpers
    B.add(lambda x,y,z:smax(rbox(x,y,z,(0,3.02,3.0),(1.18,.30,.42),.12),y-3.28+.10*np.cos(x*7.5)+.16*(x/1.2)**2,.05),(-1.22,2.68,2.5),(1.22,3.4,3.46),.04,'body',2600,320,None,lambda c,F:F[:,2]<-.42); B.add(lambda x,y,z:np.minimum(rbox(A(x),y,z,(.42,.80,-.1),(.05,.13,3.45),.02),rbox(x,y,z,(0,.62,-1.9),(.12,.14,.9),.05)),(-.5,.45,-3.6),(.5,.98,3.4),.05,'under',1400,160)
    B.mir(lambda x,y,z:cylx(y*0+x*0+z-.55+.0,y,x,(0,.74,.92),.27,.55,.05),(.6,.42,-.1),(1.24,1.06,1.2),.035,'steel',800,90); B.add(lambda x,y,z:np.minimum(rbox(x,y,z,(0,.70,3.66),(1.20,.13,.07),.04),np.minimum(rbox(x,y,z,(0,.62,-3.62),(1.15,.09,.05),.03),np.minimum(rbox(A(x),y,z,(.42,.72,3.55),(.05,.07,.1),.02),rbox(A(x),y,z,(.85,.80,-3.60),(.035,.24,.025),.01)))),(-1.24,.5,-3.7),(1.24,1.06,3.77),.035,'yellow',1500,140)
    B.add(lambda x,y,z:rbox(x,y,z,(0,1.24,3.575),(.72,.26,.03),.03),(-.77,.95,3.5),(.77,1.53,3.63),.03,'black',300,40); B.add(lambda x,y,z:np.maximum(rbox(x,y,z,(0,1.24,3.60),(.70,.25,.03),.02),A(y-np.round(y/.075)*.075)-.014),(-.75,.95,3.55),(.75,1.52,3.65),.018,'chrome',2000,140); B.mir(lambda x,y,z:ell(x,y,z,(.94,1.18,3.56),(.13,.13,.07)),(.78,1.02,3.46),(1.1,1.34,3.66),.018,'white',500,90); B.mir(lambda x,y,z:smax(A(hyp(x-.94,y-1.18)-.145)-.018,A(z-3.55)-.04,.01),(.76,1.0,3.48),(1.12,1.36,3.61),.015,'chrome',600,70); B.mir(lambda x,y,z:rbox(x,y,z,(1.02,.98,3.53),(.09,.03,.03),.02),(.9,.92,3.47),(1.14,1.04,3.59),.016,'amber',160)
    B.mir(lambda x,y,z:np.minimum(rbox(x,y,z,(1.44,2.05,3.32),(.10,.21,.03),.025),np.minimum(cap(x,y,z,(1.15,2.35,3.28),(1.44,2.28,3.32),.013),cap(x,y,z,(1.15,1.85,3.34),(1.44,1.86,3.32),.013))),(1.1,1.78,3.24),(1.58,2.42,3.4),.018,'dark',600,80); B.mir(lambda x,y,z:rbox(x,y,z,(1.0,.92,-3.60),(.12,.07,.03),.02),(.85,.82,-3.65),(1.15,1.02,-3.55),.018,'red',240,40)
    sk=[(sx*.58,2.72+.1*((i*7+j)%3)/3,-3.0+i*.64) for i in range(7) for j,sx in enumerate((-1,1))]
    def sacks(x,y,z):
        d=1e9
        for i,(a,b,c) in enumerate(sk): d=smin(d,rbox(x+.10*np.sin(c*5)*0,y,z,(a,b,c),(.56,.24,.33),.20),.05)
        return d+.012*np.sin(x*17+z*9)*np.sin(z*13+y*11)
    B.add(sacks,(-1.17,2.42,-3.42),(1.17,3.15,1.25),.055,'sack',4200,420); B.add(lambda x,y,z:np.minimum.reduce([A(sacks(x,y,z)-.004)-.012+0*x for _ in(0,)]) if False else np.maximum(A(sacks(x,y,z)-.01)-.014,np.minimum(A((z+.9)-np.round((z+.9)/1.05)*1.05)-.016,9)),(-1.2,2.75,-3.4),(1.2,3.2,1.25),.024,'cloth',2600)
    tw=lambda x,y,z:np.minimum.reduce([ell(x,y,z,(i*.2-1.0,2.60,3.50-.05*(i-5)**2*.05),(.028,.055,.028)) for i in range(11)]); B.add(tw,(-1.1,2.5,3.3),(1.1,2.7,3.56),.018,'cloth',900)
    # ---- painted panels ----
    for i in range(6):
        z=-3.155+i*.81
        for cn,off in(('R',0),('L',3)):
            bg,fg,c3=ART[(i+off)%6],ART[(i+off+1)%6],ART[(i+off+3)%6]; q=lambda e,f:[(z-e,2.08-f),(z+e,2.08-f),(z+e,2.08+f),(z-e,2.08+f)]; at.area(cn,q(.39,.74),col=bg,ro=80); at.area(cn,q(.345,.655),col=CREAM,ro=80); at.area(cn,q(.325,.63),col=bg,ro=80)
            for k in range(9):
                for yy in(1.375,2.785): at.disc(cn,(z-.32+k*.08,yy),.022,col=CREAM)
            if i%2==0: flower(at,cn,(z,2.16),.27,(CREAM,fg,c3)); at.area(cn,[(z-.03,1.52),(z+.03,1.52),(z+.02,1.95),(z-.02,1.95)],col=(30,96,50)); [at.area(cn,[(z,1.60+.12*k),(z+s*.12,1.70+.12*k),(z+s*.22,1.66+.12*k),(z+s*.12,1.60+.12*k)],col=(30,96,50)) for s in(-1,1) for k in(0,1)]
            else:
                for w,cc in((.27,CREAM),(.225,fg),(.15,CREAM),(.09,c3)): at.area(cn,[(z,2.08-w*1.9),(z+w,2.08),(z,2.08+w*1.9),(z-w,2.08)],col=cc)
    at.both([(1.4,1.05),(1.4,1.17),(-3.6,1.17),(-3.6,1.05)],col=(20,20,22),ro=140)
    at.area('B',[(-1.22,1.1),(1.22,1.1),(1.22,2.9),(-1.22,2.9)],col=ART[2],ro=80); [flower(at,'B',(s*.78,2.32),.30,(CREAM,ART[0],ART[1])) for s in(-1,1)]; at.text('B',(0,2.36),'HAWA',.20,ART[1]); at.text('B',(0,2.10),'SE BAATEIN',.13,CREAM); at.text('B',(0,1.55),'DHEERE CHALO, GHAR PE CHAI HAI',.10,CREAM); at.area('B',[(-1.2,1.35),(1.2,1.35),(1.2,1.39),(-1.2,1.39)],col=ART[1])
    at.both([(3.6,1.60),(3.6,1.74),(1.42,1.74),(1.42,1.60)],col=ART[3],ro=80); [flower(at,c,(1.95,1.34),.17,(CREAM,ART[1],ART[0])) for c in 'RL']; w=[(3.18,1.86),(3.02,2.55),(2.10,2.55),(2.10,1.86)]; [at.glass(c,w) for c in 'RL']; at.gap([(3.24,1.05),(3.20,2.0),(3.05,2.62),(1.98,2.62),(1.98,1.15)]); at.glass('F',[(-1.06,1.80),(-.03,1.80),(-.03,2.52),(-.98,2.52)]); at.glass('F',[(.03,1.80),(1.06,1.80),(.98,2.52),(.03,2.52)]); at.area('F',[(-1.2,1.55),(1.2,1.55),(1.2,1.70),(-1.2,1.70)],col=ART[1],ro=80); at.text('F',(0,1.625),'JAI TOOFAN',.10,ART[3]); at.area('F',[(-1.2,2.74),(1.2,2.74),(1.2,3.4),(-1.2,3.4)],col=ART[3],ro=80); [flower(at,'F',(x,2.99),.15,(CREAM,ART[1],ART[2])) for x in(-.95,.95)]; at.text('F',(0,3.0),'RANGEELA',.17,CREAM); at.both([(3.5,2.76),(3.5,3.4),(2.5,3.4),(2.5,2.76)],col=ART[1],ro=80); B.add(lambda x,y,z:rbox(x,y,z,(0,.70,3.735),(.25,.06,.012),.005),(-.27,.6,3.7),(.27,.8,3.77),.02,'body',60,14); 
    from fittings import truck_fittings; truck_fittings(B,cab)
    return B,dict(dirt=.36,low=.8,seed=3)
def bus():
    B=Build('bus',8.6,2.6,3.2); at=B.at; pf=chaikin([(4.10,.38),(4.24,.50),(4.28,1.35),(4.20,2.55),(4.08,2.98),(3.85,3.10),(3.0,3.14),(-3.9,3.14),(-4.16,3.02),(-4.26,2.6),(-4.28,.52),(-4.15,.38)],2,.18); pl=chaikin([(-2,5),(-2,-5),(0,-4.29),(1.05,-4.27),(1.26,-4.12),(1.29,-3.8),(1.29,3.7),(1.24,4.02),(1.02,4.22),(0,4.30)],2)
    def bd(x,y,z):
        ax=A(x); b=smax(smax(poly(z,y,pf),poly(ax,z,pl),.10),ax-1.29+np.maximum(y-1.5,0)*.045,.16)
        for w in(2.8,-2.6): b=smax(b,-smax(hyp(y-.55,z-w)-.66,-(ax-.78),.03),.025)
        return b
    B.add(bd,(-1.34,.3,-4.36),(1.34,3.2,4.36),.036,'body',22000,1800,lambda c,F:(F[:,1]<-.6)|((np.minimum(hyp(c[:,1]-.55,c[:,2]-2.8),hyp(c[:,1]-.55,c[:,2]+2.6))<.68)&(A(c[:,0])<1.25)&(c[:,1]<1.3)))
    B.add(lambda x,y,z:np.minimum(rbox(x,y,z,(0,3.20,-1.0),(.75,.07,1.6),.05),rbox(x,y,z,(0,3.18,2.0),(.4,.06,.4),.04)),(-.8,3.05,-2.65),(.8,3.3,2.45),.045,'plain',700,90); B.add(lambda x,y,z:smax(bd(x,y,z)-.035,np.maximum(A(y-.52)-.10,-(A(z)-4.0)),.02),(-1.36,.38,-4.38),(1.36,.68,4.38),.036,'dark',2600,300)
    B.mir(lambda x,y,z:smax(bd(x,y,z)-.012,np.maximum(hyp(x-.92,y-.98)-.14,-(z-3)),.01),(.75,.8,4.0),(1.1,1.16,4.36),.018,'white',600,100); B.mir(lambda x,y,z:smax(bd(x,y,z)-.012,np.maximum(hyp(x-.62,y-.94)-.085,-(z-3)),.01),(.5,.82,4.1),(.74,1.06,4.36),.016,'amber',300); B.mir(lambda x,y,z:smax(bd(x,y,z)-.012,np.maximum(np.maximum(A(x-1.05)-.08,A(y-1.15)-.24),z+3),.01),(.9,.85,-4.36),(1.2,1.45,-4.0),.02,'red',500,80)
    B.mir(lambda x,y,z:np.minimum(rbox(x,y,z,(1.42,2.25,4.36),(.09,.23,.04),.035),cap(x,y,z,(1.15,2.75,4.16),(1.42,2.44,4.36),.016)),(1.05,1.98,4.08),(1.56,2.82,4.45),.02,'dark',600,80); B.add(lambda x,y,z:smax(bd(x,y,z)-.006,np.maximum(np.maximum(A(x)-.78,A(y-2.84)-.115),-(z-3)),.01),(-.84,2.68,3.9),(.84,3.0,4.3),.03,'sign',500,60)
    for a in(-.95,.12): B.add(lambda x,y,z:smax(bd(x,y,z)-.016,np.maximum(cap(x,y,0*x,(a,1.56,0),(a+.75,1.72,0),.011),-(z-3)),.005),(a-.05,1.5,4.1),(a+.82,1.78,4.36),.016,'dark',260)
    cr=(236,226,204); at.both([(4.4,1.36),(4.4,3.3),(-4.4,3.3),(-4.4,1.36)],col=cr,ro=90); at.area('T',[(4.4,-1.4),(4.4,1.4),(-4.4,1.4),(-4.4,-1.4)],col=cr,ro=110); at.area('F',[(-1.4,1.42),(1.4,1.42),(1.4,3.3),(-1.4,3.3)],col=cr,ro=90); at.area('B',[(-1.4,1.42),(1.4,1.42),(1.4,3.3),(-1.4,3.3)],col=cr,ro=90)
    at.both([(4.4,1.36),(4.4,1.43),(-4.4,1.43),(-4.4,1.36)],col=(226,162,24),ro=90)
    for c in 'RL':
        n=0
        for z in np.arange(-3.72,3.3,.98):
            if c=='L' and z>2.9: continue
            at.glass(c,[(z,1.62),(z+.88,1.62),(z+.88,2.52),(z,2.52)]); at.line(c,[(z,2.06),(z+.88,2.06)],w=.022,col=(150,152,154),ro=70,me=180,ht=170); [at.line(c,[(z+.02,1.74+k*.1),(z+.86,1.74+k*.1)],w=.012,col=(120,122,124),ro=80,me=160,ht=180) for k in range(3)]
        for z in(3.18,):
            if c=='L': at.glass(c,[(z,.62),(z+.42,.62),(z+.42,2.52),(z,2.52)]); at.glass(c,[(z+.46,.62),(z+.86,.62),(z+.86,2.52),(z+.46,2.52)]); at.gap([(z-.04,.55),(z-.04,2.58),(z+.90,2.58),(z+.90,.55)],c)
        at.text(c,(.1,1.12),'TOOFAN NAGAR CITY BUS',.17,cr); at.text(c,(-3.35,1.12),'42',.24,(226,162,24)); at.text(c,(.1,2.80),'BAZAAR  -  MANDIR  -  MAIDAN  -  SAMUNDAR',.10,(150,30,30)); [at.gap([(z,.5),(z,1.34)],c,.006) for z in np.arange(-4,4,.98)]
    at.glass('F',[(-1.14,1.56),(-.02,1.56),(-.02,2.62),(-1.06,2.62)],.03); at.glass('F',[(.02,1.56),(1.14,1.56),(1.06,2.62),(.02,2.62)],.03); at.glass('B',[(-.95,1.75),(.95,1.75),(.92,2.55),(-.92,2.55)],.03); at.area('F',[(-.42,.80),(.42,.80),(.42,1.10),(-.42,1.10)],col=(20,20,22),ro=130,ht=90); [at.line('F',[(-.40,.84+k*.055),(.40,.84+k*.055)],w=.016,col=(170,172,174),ro=70,me=200) for k in range(5)]; at.text('F',(0,1.25),'CITY BUS',.12,cr); at.text('F',(0,2.84),'42 SAMUNDAR',.15,(30,20,8)); at.text('B',(0,1.55),'JAGAH MILEGI, SABAR KARO',.09,(150,30,30)); at.gap([(-.8,1.3),(-.8,.72),(.8,.72),(.8,1.3),(-.8,1.3)],'B'); [at.line('B',[(-.6,.85+k*.07),(.6,.85+k*.07)],w=.016,col=(16,16,17),ro=160,ht=70) for k in range(5)]
    for zz in(1,-1): B.add(lambda x,y,z:rbox(x,y,z,(0,.54,zz*4.335),(.25,.06,.012),.005),(-.27,.45,zz*4.335-.04),(.27,.63,zz*4.335+.04),.02,'body',60,14)
    
    from fittings import bus_fittings; bus_fittings(B,bd); return B,dict(dirt=.30,low=.6,seed=6)
def wheels(out):
    info={}
    for n,(sp,tw,cap_) in dict(alloy=(5,.30,0),steel=(0,.30,1),heavy=(0,.27,2),scoot=(0,.20,3)).items():
        B=Build('wheel_'+n,1,1,1)
        for m,k,l in Q.wheel(n,tw): B.raw(m,k,l)
        B.at.px=B.at.py=64; info['wheel_'+n]=B.save(out)
    for n in('alloy','steel','heavy','scoot'): [os.remove(f'{out}/wheel_{n}_{c}.webp') for c in 'ab']
    return info
def cow():
    B=Build('cow',2.6,.8,1.9)
    def bd(x,y,z):
        ax=A(x); b=ell(x,y,z,(0,1.02,-.05),(.29,.35,.80)); b=smin(b,ell(x,y,z,(0,1.10,-.72),(.25,.27,.30)),.16); b=smin(b,ell(x,y,z,(0,1.02,.52),(.235,.36,.34)),.16); b=smin(b,ell(x,y,z,(0,1.42,.40),(.10,.16,.20)),.14); b=smin(b,cap(x,y,z,(0,1.18,.66),(0,1.46,1.05),.17,.115),.16); dw=smax(ell(x,y,z,(0,.98,.82),(.035,.26,.24)),-(1.6-y),.05); b=smin(b,dw,.09)
        b=smin(b,cap(x,y,z,(0,1.53,1.10),(0,1.50,1.20),.115,.115),.08); b=smin(b,cap(x,y,z,(0,1.49,1.22),(0,1.30,1.50),.095,.062),.07); b=smin(b,ell(x,y,z,(0,1.285,1.515),(.075,.062,.062)),.04); b=smin(b,ell(ax,y,z,(.062,1.555,1.17),(.035,.03,.05)),.03)
        ear=ell(ax,y+.35*(ax-.14),z,(.20,1.52,1.07),(.095,.022,.045)); b=smin(b,ear,.03)
        for z0,zk,zf in((.52,.53,.50),(-.66,-.78,-.70)):
            fr=z0>0; b=smin(b,cap(ax,y,z,(.155,.95,z0),(.145,.52 if fr else .56,zk),.125 if fr else .155,.056),.10); b=smin(b,cap(ax,y,z,(.145,.52 if fr else .56,zk),(.145,.13,zf),.050,.038),.03); b=smin(b,ell(ax,y,z,(.145,.50 if fr else .54,zk+.01),(.056,.06,.056)),.03); b=smin(b,ell(ax,y,z,(.145,.125,zf+.01),(.05,.04,.055)),.02)
        b=smin(b,ell(x,y,z,(0,.76,-.55),(.12,.10,.14)),.07); b=smin(b,cap(x,y,z,(0,1.24,-.98),(0,1.05,-1.06),.030,.022),.04); b=smin(b,cap(x,y,z,(0,1.05,-1.06),(0,.55,-1.03),.020,.014),.02)
        return b+.006*np.sin(z*21+y*5)*np.exp(-((y-1.05)/.22)**2)*(A(z+.05)<.5)
    B.add(bd,(-.42,.05,-1.14),(.42,1.75,1.62),.024,'hide',11000,1500); B.mir(lambda x,y,z:smin(smin(smin(cap(x,y,z,(.07,1.62,1.08),(.145,1.67,1.06),.036,.032),cap(x,y,z,(.145,1.67,1.06),(.200,1.755,1.05),.032,.026),.03),cap(x,y,z,(.200,1.755,1.05),(.215,1.85,1.065),.026,.018),.03),cap(x,y,z,(.215,1.85,1.065),(.190,1.95,1.095),.018,.005),.03),(.02,1.55,1.0),(.26,1.97,1.12),.010,'horn',900,90)
    for z0 in(.51,-.69): B.mir(lambda x,y,z:np.maximum(ell(x,y,z,(.145,.045,z0+.025),(.055,.07,.075)),-y),(.07,-.02,z0-.08),(.22,.13,z0+.12),.013,'hoof',300,50)
    B.mir(lambda x,y,z:ell(x,y,z,(.096,1.540,1.215),(.030,.030,.036)),(.05,1.49,1.16),(.14,1.59,1.27),.007,'black',300,40); B.add(lambda x,y,z:np.maximum(bd(x,y,z)-.004,-(z-1.49)),(-.1,1.2,1.46),(.1,1.36,1.6),.012,'nose',500,60); B.mir(lambda x,y,z:ell(x,y,z,(.032,1.30,1.566),(.012,.015,.010)),(.01,1.27,1.54),(.05,1.33,1.59),.005,'black',120)
    B.add(lambda x,y,z:ell(x,y,z,(0,.47,-1.03),(.035,.13,.035)),(-.05,.32,-1.08),(.05,.62,-.98),.013,'black',300,40); ps=[(np.sin(a)*.200,1.20+np.cos(a)*.200,.885-np.cos(a)*.16) for a in np.linspace(0,2*np.pi,31)[:-1]]
    for k,kd in enumerate(('mari','mari2')): B.add(lambda x,y,z:np.minimum.reduce([ell(x,y,z,p,(.036,.036,.036))+.004*np.sin(x*190)*np.sin(y*190)*np.sin(z*190) for p in ps[k::2]]),(-.27,.93,.66),(.27,1.45,1.12),.013,kd,2600,220)
    return B,{}
def run(a):
    n,out=a
    if n=='wheels': return wheels(out)
    B,kw=dict(cow=cow,auto=auto,scooter=scooter,truck=truck,bus=bus).get(n,lambda:car(n))(); return {n:B.save(out,**kw)}
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); L=sys.argv[2:] or ['bus','truck','suv','taxi','hatch','jeep','auto','scooter','cow','wheels']; info={}; p=f'{out}/vehicles.json'
    if os.path.exists(p): info=json.load(open(p))
    with ProcessPoolExecutor(5) as ex:
        for r in ex.map(run,[(n,out) for n in L]): info.update({k:{str(a):b for a,b in v.items()} for k,v in r.items()})
    json.dump(info,open(p,'w'))
