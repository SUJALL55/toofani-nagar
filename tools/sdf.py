"""Small solid-modelling kit: shapes are distance functions, meshed with surface nets."""
import numpy as np, fast_simplification
hyp=np.hypot
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def chaikin(p,n=2,t=.22):
    p=np.array(p,float)
    for _ in range(n):
        q=np.roll(p,-1,0); p=np.stack([p*(1-t)+q*t,p*t+q*(1-t)],1).reshape(-1,2)
    return p
def poly(u,v,P):
    u,v=np.broadcast_arrays(u,v); d=np.full(u.shape,1e9); s=np.ones(u.shape)
    for a,b in zip(P,np.roll(P,1,0)):
        e=b-a; wx,wy=u-a[0],v-a[1]; t=np.clip((wx*e[0]+wy*e[1])/(e@e+1e-12),0,1)
        d=np.minimum(d,(wx-e[0]*t)**2+(wy-e[1]*t)**2)
        c1=v>=a[1];c2=v<b[1];c3=e[0]*wy>e[1]*wx; s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s)
    return s*np.sqrt(d)
def rbox(x,y,z,c,h,r=.02):
    q=[np.abs(p-a)-b+r for p,a,b in zip((x,y,z),c,h)]
    return np.sqrt(sum(np.maximum(i,0)**2 for i in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-r
def cap(x,y,z,a,b,r,r2=None):
    a,b=np.array(a,float),np.array(b,float); e=b-a; t=np.clip(((x-a[0])*e[0]+(y-a[1])*e[1]+(z-a[2])*e[2])/(e@e+1e-12),0,1)
    return np.sqrt((x-a[0]-e[0]*t)**2+(y-a[1]-e[1]*t)**2+(z-a[2]-e[2]*t)**2)-(r if r2 is None else r+(r2-r)*t)
def ell(x,y,z,c,r):
    a,b,d=(x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2]; k=np.sqrt(a*a+b*b+d*d); return (k-1)*min(r)*np.where(k<1,1,1.0)
def cylx(x,y,z,c,r,h,k=.01): return smax(hyp(y-c[1],z-c[2])-r,np.abs(x-c[0])-h,k)
def cylz(x,y,z,c,r,h,k=.01): return smax(hyp(y-c[1],x-c[0])-r,np.abs(z-c[2])-h,k)
def cyly(x,y,z,c,r,h,k=.01): return smax(hyp(z-c[2],x-c[0])-r,np.abs(y-c[1])-h,k)
def grad(f,V,e=1.5e-3):
    x,y,z=V.T; g=np.stack([f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)],1)/(2*e); return g
def mesh(f,lo,hi,h,tris=None,sharp=None):
    """returns vertices, faces, per-corner-smooth normals"""
    ax=[np.arange(l-h,u+2*h,h) for l,u in zip(lo,hi)]; F=np.broadcast_to(f(ax[0][:,None,None],ax[1][None,:,None],ax[2][None,None,:]),[len(a) for a in ax]).astype(np.float32)
    S=F<0; n=np.array(F.shape); C=[(i,j,k) for i in(0,1) for j in(0,1) for k in(0,1)]
    cnt=sum(S[i:n[0]-1+i,j:n[1]-1+j,k:n[2]-1+k].astype(np.int8) for i,j,k in C); act=(cnt>0)&(cnt<8); idx=np.full(act.shape,-1); I=np.argwhere(act); idx[act]=np.arange(len(I))
    acc=np.zeros((len(I),3)); w=np.zeros(len(I)); at=lambda c:F[I[:,0]+c[0],I[:,1]+c[1],I[:,2]+c[2]]
    for c in C:
        for a in range(3):
            if c[a]: continue
            d=list(c); d[a]=1; A,B=at(c),at(d); m=(A<0)!=(B<0); t=np.where(m,A/np.where(m,A-B,1),0); p=np.tile(np.array(c,float),(len(I),1)); p[:,a]=t; acc+=p*m[:,None]; w+=m
    V=(I+acc/w[:,None])*h+np.array([a[0] for a in ax]); Q=[]
    for a in range(3):
        b,c=(a+1)%3,(a+2)%3; sl=[slice(None)]*3; s2=list(sl); sl[a]=slice(0,-1); s2[a]=slice(1,None); X=S[tuple(sl)]!=S[tuple(s2)]; E=np.argwhere(X); E=E[(E[:,b]>0)&(E[:,c]>0)&(E[:,b]<n[b]-1)&(E[:,c]<n[c]-1)]; flip=S[tuple(E.T)]
        def cell(db,dc): q=E.copy(); q[:,b]-=db; q[:,c]-=dc; return idx[tuple(q.T)]
        q=np.stack([cell(1,1),cell(0,1),cell(0,0),cell(1,0)],1); q[~flip]=q[~flip][:,::-1]; Q.append(q)
    Q=np.concatenate(Q); T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]])
    def fit(V,k=3):
        for _ in range(k):
            v=f(*V.T); g=grad(f,V); l=(g*g).sum(1)+1e-6; s=-v/l; s=np.clip(s,-h*.6,h*.6); V=V+g*s[:,None]*np.where(l>.05,1,0)[:,None]
        return V
    V=fit(V)
    if tris and len(T)>tris*1.05: V,T=fast_simplification.simplify(V.astype(np.float32),T.astype(np.int32),1-tris/len(T),agg=5); V=fit(V.astype(float),1)
    g=grad(f,V); N=g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9); fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); ln=np.linalg.norm(fn,axis=1); ok=ln>1e-9; T,fn=T[ok],fn[ok]/ln[ok][:,None]
    return V,T,N,fn
