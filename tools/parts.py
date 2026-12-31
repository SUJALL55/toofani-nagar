"""Exact hard-surface parts: turned, swept, lofted and rounded shapes. A mesh is (points, normals, triangles)."""
import os,numpy as np
LITE=bool(os.environ.get('LITE'))
A=np.abs; PI=np.pi
def wind(V,N,T):
    T=np.asarray(T); fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); ar=np.linalg.norm(fn,axis=1); f=(fn*N[T].sum(1)).sum(1)<0; T=T.copy(); T[f]=T[f][:,[0,2,1]]; return V,N,T[ar>1e-12]
def join(*L):
    L=[m for m in L if m is not None and len(m[0])]; o=np.cumsum([0]+[len(m[0]) for m in L]); return np.concatenate([m[0] for m in L]),np.concatenate([m[1] for m in L]),np.concatenate([m[2]+k for m,k in zip(L,o)])
def move(m,t=(0,0,0),R=None):
    V,N,T=m
    if R is not None: V,N=V@R.T,N@R.T
    return V+np.array(t,float),N,T
def flip(m): return m[0]*[-1,1,1],m[1]*[-1,1,1],m[2][:,[0,2,1]]
def both(m): return join(m,flip(m))
def rot(ax,a):
    c,s=np.cos(a),np.sin(a); return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def quads(m,n,cu,cv):
    I=np.arange(m*n).reshape(m,n); a=I if cu else I[:-1]; b=np.roll(I,-1,0) if cu else I[1:]; p,q=(a,np.roll(a,-1,1)) if cv else (a[:,:-1],a[:,1:]); r,s=(b,np.roll(b,-1,1)) if cv else (b[:,:-1],b[:,1:]); return np.concatenate([np.stack([p,r,q],-1).reshape(-1,3),np.stack([q,r,s],-1).reshape(-1,3)])
def grid(P,cu=False,cv=True,out=None):
    """smooth sheet through a (m,n,3) net; out is a point inside it, used to face the normals outwards"""
    d=lambda a,c:(np.roll(P,-1,a)-np.roll(P,1,a)) if c else np.gradient(P,axis=a); N=np.cross(d(0,cu),d(1,cv)); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-12; V=P.reshape(-1,3); N=N.reshape(-1,3); c=P.mean((0,1)) if out is None else np.array(out,float)
    if ((V-c)*N).sum()<0: N=-N
    return wind(V,N,quads(*P.shape[:2],cu,cv))
def lathe(prof,n=64,crease=.55,inward=False,a0=0,a1=2*PI):
    """turn an (x, r) outline round the x axis, keeping its corners sharp"""
    if LITE and n>12: n=max(12,int(n*.55))
    p=np.array(prof,float); d=np.diff(p,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-12; runs=[[0]]
    for i in range(1,len(p)-1):
        runs[-1].append(i)
        if np.arccos(np.clip(d[i-1]@d[i],-1,1))>crease: runs.append([i])
    runs[-1].append(len(p)-1); full=a1-a0>6.28; a=a0+np.arange(n if full else n+1)/n*(a1-a0); L=[]
    for r in runs:
        q=p[r]; t=np.gradient(q,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-12; nx,nr=-t[:,1],t[:,0]
        if (nx,nr) and (inward): nx,nr=-nx,-nr
        V=np.stack([np.broadcast_to(q[:,0:1],(len(q),len(a))),q[:,1:2]*np.sin(a),q[:,1:2]*np.cos(a)],-1); N=np.stack([np.broadcast_to(nx[:,None],(len(q),len(a))),nr[:,None]*np.sin(a),nr[:,None]*np.cos(a)],-1); L.append(wind(V.reshape(-1,3),N.reshape(-1,3),quads(len(q),len(a),False,full)))
    return join(*L)
def frames(p,closed=False):
    t=(np.roll(p,-1,0)-np.roll(p,1,0)) if closed else np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-12; u=np.cross(t[0],[0,1,0] if A(t[0][1])<.9 else [1,0,0]); u/=np.linalg.norm(u); U=[u]
    for i in range(1,len(p)): u=U[-1]-t[i]*(U[-1]@t[i]); U.append(u/(np.linalg.norm(u)+1e-12))
    U=np.array(U); return t,U,np.cross(t,U)
def tube(p,r,n=10,closed=False,cap=True,flat=None):
    """round bar along a path; flat squashes it (width, height)"""
    if LITE:
        n=min(n,6) if n>4 else n; p=np.array(p,float); r=np.broadcast_to(np.asarray(r,float),(len(p),))
        if len(p)>24: k=np.arange(0,len(p),2); k=k if closed or k[-1]==len(p)-1 else np.r_[k,len(p)-1]; p,r=p[k],r[k]
    p=np.array(p,float); r=np.broadcast_to(np.asarray(r,float),(len(p),)); t,u,w=frames(p,closed); a=np.arange(n)/n*2*PI; fu,fw=flat or (1,1); d=np.cos(a)[None,:,None]*u[:,None]*fu+np.sin(a)[None,:,None]*w[:,None]*fw; e=np.cos(a)[None,:,None]*u[:,None]/fu+np.sin(a)[None,:,None]*w[:,None]/fw; e/=np.linalg.norm(e,axis=-1,keepdims=True); V=p[:,None]+d*r[:,None,None]; L=[wind(V.reshape(-1,3),e.reshape(-1,3),quads(len(p),n,closed,True))]
    if cap and not closed:
        for k,s in((0,-1),(-1,1)): q=np.concatenate([V[k],p[k:k+1] if k==0 else p[-1:]]); L.append(wind(q,np.broadcast_to(t[k]*s,q.shape).copy(),[(i,(i+1)%n,n) for i in range(n)]))
    return join(*L)
def bar(a,b,r,n=12): a,b=np.array(a,float),np.array(b,float); return tube(np.linspace(a,b,2),r,n)
def arc(pts,n=6): # rounded path through corner points
    p=np.array(pts,float); o=[p[0]]
    for i in range(1,len(p)-1):
        a,b,c=p[i-1],p[i],p[i+1]; k=min(.45,.05/min(np.linalg.norm(a-b),np.linalg.norm(c-b))+.12); s,e=b+(a-b)*k,b+(c-b)*k
        for t in np.linspace(0,1,n): o.append(s*(1-t)**2+b*2*t*(1-t)+e*t*t)
    return np.array(o+[p[-1]])
def ring(c,R,r,ax='z',n=48,m=10):
    a=np.arange(n)/n*2*PI; z=0*a; q={'z':(np.cos(a)*R,np.sin(a)*R,z),'x':(z,np.cos(a)*R,np.sin(a)*R),'y':(np.cos(a)*R,z,np.sin(a)*R)}[ax]; return tube(np.stack(q,1)+np.array(c,float),r,m,closed=True)
def rbox(c,h,b=.01,k=3):
    if LITE: k=1
    """box with rounded edges: c centre, h half sizes, b radius"""
    h=np.array(h,float); b=min(b,h.min()*.98); q=np.linspace(0,PI/2,k+1); la=np.r_[q-PI/2,q]; sy=np.r_[-np.ones(k+1),np.ones(k+1)]; lo=np.concatenate([q+i*PI/2 for i in range(4)]); sx=np.repeat([1,-1,-1,1],k+1); sz=np.repeat([1,1,-1,-1],k+1); n=np.stack([np.cos(la)[:,None]*np.cos(lo),np.broadcast_to(np.sin(la)[:,None],(len(la),len(lo))),np.cos(la)[:,None]*np.sin(lo)],-1); s=np.stack([np.broadcast_to(sx,n.shape[:2]),np.broadcast_to(sy[:,None],n.shape[:2]),np.broadcast_to(sz,n.shape[:2])],-1)
    V=(s*(h-b)+n*b); L=[wind(V.reshape(-1,3),n.reshape(-1,3),quads(len(la),len(lo),False,True))]
    for i,sg in((0,-1),(-1,1)): r=V[i]; q2=np.concatenate([r,r.mean(0,keepdims=True)]); m=len(r); L.append(wind(q2,np.broadcast_to(np.array([0,sg,0.]),q2.shape).copy(),[(j,(j+1)%m,m) for j in range(m)]))
    return move(join(*L),c)
def turned(prof,c,d,n=32,**k):
    """a lathe part placed at c with its axis along d"""
    d=np.array(d,float); d/=np.linalg.norm(d); u=np.cross(d,[0,1,0] if A(d[1])<.9 else [0,0,1]); u/=np.linalg.norm(u); w=np.cross(d,u); return move(lathe(prof,n,**k),c,np.stack([d,u,w],1))
def bolt(c,d,r,h=None): h=h or r*.8; return turned([(0,r),(h*.75,r),(h,r*.8),(h,0)],c,d,6,crease=.1)
def disc(c,d,r,h=.004,n=24): return turned([(0,r),(h*.6,r),(h,r*.93),(h,0)],c,d,n)
def spring(a,b,R,r,turns,n=10): a,b=np.array(a,float),np.array(b,float); k=int(turns*n); t=np.linspace(0,1,k+1); d=(b-a)/np.linalg.norm(b-a); u=np.cross(d,[1,0,0]); u/=np.linalg.norm(u); w=np.cross(d,u); p=a+(b-a)*t[:,None]+R*(np.cos(t*turns*2*PI)[:,None]*u+np.sin(t*turns*2*PI)[:,None]*w); return tube(p,r,6)
def fan(P,nrm): P=np.array(P,float); c=P.mean(0,keepdims=True); V=np.concatenate([P,c]); m=len(P); return wind(V,np.broadcast_to(np.array(nrm,float),V.shape).copy(),[(i,(i+1)%m,m) for i in range(m)])
# ---------- wheels: radius 1, axis along x, the same face on both sides ----------
def tyre(w,na,heavy=False,plain=False):
    side=[(.80,.665),(.90,.685),(.985,.735),(1.0,.79),(.992,.80),(1.004,.808),(.99,.86),(.984,.868),(.99,.876),(.955,.925),(.90,.958)]; s=lathe([(x*w,r) for x,r in side],64 if not plain else 24,crease=2)
    if plain: return join(both(s),lathe([(-.9*w,.958),(-.5*w,.99),(.5*w,.99),(.9*w,.958)],24,crease=2))
    xs=np.array([.90,.84,.78,.70,.60,.52,.48,.36,.30,.26,.10,.03,-.03,-.10,-.26,-.30,-.36,-.48,-.52,-.60,-.70,-.78,-.84,-.90]); a=np.arange(na)/na*2*PI; X,G=np.meshgrid(xs,np.arange(na),indexing='ij'); base=np.interp(A(xs),[0,.5,.78,.9],[1,.997,.984,.958])[:,None]; g=np.zeros(X.shape)
    for c in((0,.5) if not heavy else (.28,)): g=np.maximum(g,(A(A(X)-c)<(.035 if c==0 else .045)))
    sh=np.round(A(X)*3).astype(int); per=6 if not heavy else 9; cut=((G+sh+(X>0)*2)%per)<(1 if not heavy else 2); g=np.maximum(g,cut*((A(X)>.55)|((A(X)>.06)&(A(X)<.45))))
    R=base-g*(.026 if not heavy else .04); P=np.stack([X*w,R*np.sin(a),R*np.cos(a)],-1); t=grid(P,False,True,(0,0,0)); 
    return join(both(s),t)
def spokes(n,off,secs,w): # secs: radius, half width, half depth, face position (share of the half width)
    L=[]; q=np.arange(16)/16*2*PI; sq=lambda v:np.sign(v)*A(v)**.55
    for i in range(n):
        for o in off:
            rr=[]
            for k,(r,hw,hd,x) in enumerate(secs): t=k/(len(secs)-1); a=i/n*2*PI+o*t+(0 if len(off)>1 else 0); c=np.array([0,np.sin(a),np.cos(a)]); e=np.array([0,np.cos(a),-np.sin(a)]); rr.append(c*r+e*(sq(np.cos(q))*hw)[:,None]+np.array([1,0,0])*(x*w+sq(np.sin(q))*hd)[:,None])
            P=np.array(rr); L.append(grid(P,False,True))
    return join(*L)
def nuts(n,r,x,s,n0=0): return join(*[bolt((x,np.sin(a)*r,np.cos(a)*r),(1,0,0),s,s*1.1) for a in np.arange(n)/n*2*PI+n0])
def wheel(kind,w): # list of (mesh, material, near and far use)
    rub={'alloy':(216,0),'steel':(216,0),'heavy':(180,1),'scoot':(180,0)}[kind]; O=[(tyre(w,*rub),'rubber',(0,)),(tyre(w,24,plain=True),'rubber',(1,))]; m='alloy' if kind=='alloy' else 'wheelp'
    barrel=[(w*.80,.665),(w*.90,.668),(w*.94,.690),(w*.955,.680),(w*.93,.655),(w*.80,.640),(w*.55,.605),(0,.590)]; O.append((both(lathe(barrel,72,inward=True,crease=.9)),m,(0,))); O.append((both(lathe(barrel[::3],20,inward=True)),m,(1,)))
    if kind=='alloy':
        O.append((both(spokes(5,(-.17,.17),[(.10,.050,.040,.60),(.24,.042,.044,.70),(.42,.034,.036,.76),(.56,.034,.030,.78),(.645,.046,.030,.76)],w)),m,(0,))); O.append((both(lathe([(w*.40,.20),(w*.66,.185),(w*.72,.165),(w*.72,.085),(w*.66,.080),(w*.66,0)],48)),m,(0,))); O.append((both(join(nuts(5,.125,w*.70,.021,.6),lathe([(w*.66,.074),(w*.76,.070),(w*.785,.055),(w*.79,0)],32))),'steel',(0,))); O.append((both(ring((w*.79,0,0),.045,.006,'x',24,6)),'chrome',(0,)))
        O.append((both(spokes(5,(0,),[(.1,.09,.03,.62),(.65,.07,.03,.76)],w)),m,(1,)))
    elif kind=='scoot':
        O.append((both(spokes(6,(.22,),[(.14,.055,.05,.50),(.36,.034,.045,.52),(.61,.050,.045,.55)],w)),m,(0,1))); O.append((both(lathe([(w*.2,.24),(w*.62,.235),(w*.68,.21),(w*.68,.10),(w*.95,.085),(w*.98,.06),(w*.98,0)],40)),'steel',(0,))); O.append((both(nuts(5,.155,w*.68,.020)),'chrome',(0,)))
    else:
        hv=kind=='heavy'; dish=[(w*.80,.642),(w*.66,.615),(w*.62,.575),(w*.70,.50),(w*.72,.44),(w*.66,.36),(w*(.60 if hv else .72),.30),(w*(.60 if hv else .74),.22),(w*(.78 if hv else .74),.20)]; O.append((both(lathe(dish,72,crease=.9)),m,(0,))); O.append((both(lathe(dish[::2],20)),m,(1,))); k=8 if hv else 10; r0=.47
        for a in np.arange(k)/k*2*PI: c=np.array([w*.715,np.sin(a)*r0,np.cos(a)*r0]); e=np.stack([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]],1); s=(.075,.052) if hv else (.050,.034); q=np.arange(24)/24*2*PI; p=np.stack([0*q,np.cos(q)*s[0],np.sin(q)*s[1]],1)@e.T+c; o=join(fan(p+[.004,0,0],(1,0,0))); O.append((both(o),'under',(0,))); O.append((both(tube(p+[.003,0,0],.0075,6,closed=True)),m,(0,)))
        if hv: O.append((both(join(lathe([(w*.70,.205),(w*.90,.195),(w*.96,.165),(w*.965,.10),(w*1.0,.09),(w*1.0,0)],40))),'steel',(0,))); O.append((both(nuts(10,.262,w*.60,.024)),'chrome',(0,)))
        else: O.append((both(join(lathe([(w*.72,.27),(w*.76,.262),(w*.86,.20),(w*.90,.12),(w*.905,0)],48,crease=2),ring((w*.765,0,0),.255,.010,'x',48,8))),'chrome',(0,))); O.append((both(nuts(5,.315,w*.70,.017)),'steel',(0,)))
    d=[(-.02,.42),(.02,.42),(.02,.20),(w*.35,.19)]; O.append((both(lathe([(w*.18-.01,.20),(w*.18-.01,.50),(w*.18+.01,.50),(w*.18+.01,.20)],48)),'disc',(0,)))
    a=.9; v=np.array([w*.86,np.sin(a)*.635,np.cos(a)*.635]); O.append((both(tube([v,v+[.05,-np.sin(a)*.03,-np.cos(a)*.03]],.010,8)),'trim',(0,)))
    return O
