"""Tailoring for the people of Toofan Nagar: seams, stitches, pockets, cuffs, belts, laces, borders and bags, laid onto the finished cloth.
Everything takes its place, its facing and its bone weights from the garment underneath, so it bends with it."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
import parts as PT
CLOTH,HAIR,PLAIN,METAL,LEATHER=1,2,3,5,6
A=np.abs; U=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def hx(s): return np.array([int(s[i:i+2],16) for i in(1,3,5)],float)
class Surf:
    """a garment to build on: cast rays at it, or snap points to it"""
    def __init__(s,P,N,T,W,keep=None):
        s.P,s.N,s.W=P,U(N),W; s.T=T if keep is None else T[keep(P[T].mean(1),W[T].mean(1))]; T=s.T
        ar=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1); rg=np.random.default_rng(3); t=T[rg.choice(len(T),50000,p=ar/ar.sum())]; u=rg.random((50000,2)); m=u.sum(1)>1; u[m]=1-u[m]; a=np.c_[1-u.sum(1),u][...,None]; s.sp=(P[t]*a).sum(1); s.sn=U((s.N[t]*a).sum(1)); s.sw=(W[t]*a).sum(1); s.kd=cKDTree(s.sp)
    def cast(s,O,D,far=True): # where each ray last leaves the cloth: point, normal, weights, hit?
        O,D=np.atleast_2d(np.asarray(O,float)),U(np.atleast_2d(np.asarray(D,float))); D=np.broadcast_to(D,O.shape); a,b,c=(s.P[s.T[:,i]] for i in range(3)); e1,e2=b-a,c-a; X=np.zeros((len(O),3)); N=np.zeros_like(X); W=np.zeros((len(O),13)); H=np.zeros(len(O),bool)
        for i,(o,d) in enumerate(zip(O,D)):
            h=np.cross(d,e2); f=(e1*h).sum(1); f=np.where(A(f)<1e-12,1e-12,f); q=o-a; u=(q*h).sum(1)/f; r=np.cross(q,e1); v=(r*d).sum(1)/f; t=(e2*r).sum(1)/f; ok=(u>=-1e-4)&(v>=-1e-4)&(u+v<=1+1e-4)&(t>0)
            if ok.any(): k=np.where(ok,t,-9 if far else 9); j=k.argmax() if far else k.argmin(); w=np.array([1-u[j]-v[j],u[j],v[j]]); X[i]=o+d*t[j]; N[i]=w@s.N[s.T[j]]; W[i]=w@s.W[s.T[j]]; H[i]=True; N[i]*=np.sign(N[i]@d) or 1
        for i in np.where(~H)[0]: # a miss (an opening in the cloth): take the nearest cloth that faces the same way
            d=D[i]; q=s.sp-O[i]; h=q@d; r=np.linalg.norm(q-h[:,None]*d,axis=1); r=np.where((s.sn@d>.1)&(h>0),r,9); j=np.argsort(r)[:8]; X[i]=O[i]+d*h[j].mean(); N[i]=s.sn[j].mean(0); W[i]=s.sw[j].mean(0)
        return X,U(N),W,H
    def snap(s,p): p=np.asarray(p,float); i=s.kd.query(p,6)[1]; n=U(s.sn[i].mean(1)); c=s.sp[i].mean(1); return p-n*((p-c)*n).sum(1,keepdims=True),n,s.sw[i].mean(1)
    def front(s,x,y,sg=1): x,y=np.broadcast_arrays(np.asarray(x,float),np.asarray(y,float)); O=np.stack([x.ravel(),y.ravel(),np.full(x.size,-.02*sg)],1); return s.cast(O,(0,0,sg))
def resample(p,step,closed=False):
    p=np.asarray(p,float); q=np.r_[p,p[:1]] if closed else p; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; n=max(3,int(round(d[-1]/step))); t=np.linspace(0,d[-1],n+1); t=t[:-1] if closed else t; return np.stack([np.interp(t,d,q[:,k]) for k in range(3)],1)
class Tailor:
    def __init__(s,o): s.o=o
    def put(s,V,N,T,W,col,kind=CLOTH,ro=.85,slot=0,lods=(0,),fine=False,uv=None):
        import sys; bad=~np.isfinite(V).all(1)
        if bad.any(): print('  bad points',bad.sum(),len(V),sys._getframe(1).f_lineno,sys._getframe(2).f_lineno,flush=True); return
        W=W/(W.sum(1,keepdims=True)+1e-9); s.o.add(V,N,T,V[:,:2] if uv is None else uv,col,kind,ro,W,slot,lods)
        if fine:
            for l in lods: s.o.lod[l][-1]['fine']=True
    def solid(s,m,S,col,kind=PLAIN,ro=.4,slot=0,lods=(0,),fine=False,W=None): # an exact part, carried by the cloth it touches
        V,N,T=m; c=V.mean(0,keepdims=True); W=np.repeat(S.snap(c)[2],len(V),0) if W is None else np.broadcast_to(W,(len(V),13)).copy(); s.put(V,N,T,W,col,kind,ro,slot,lods,fine)
    def cord(s,p,S,r,col,kind=CLOTH,ro=.8,slot=0,closed=False,n=6,flat=None,lods=(0,),fine=False): V,N,T=PT.tube(p,r,n,closed=closed,flat=flat); s.put(V,N,T,S.snap(V)[2],col,kind,ro,slot,lods,fine)
    def stitch(s,p,S,col,step=.0075,l=.0046,w=.00075,h=.0009,slot=0,closed=False,lift=.0006): # small raised threads along a path
        c=resample(p,step,closed)
        if len(c)<3: return
        t=U(np.roll(c,-1,0)-np.roll(c,1,0) if closed else np.gradient(c,axis=0)); _,n,W=S.snap(c); b=U(np.cross(n,t)); c=c+n*lift; V=np.stack([c-t*l/2-b*w,c+t*l/2-b*w,c+t*l/2+b*w,c-t*l/2+b*w,c-t*l*.3+n*h,c+t*l*.3+n*h],1); N=np.stack([U(n-b),U(n-b),U(n+b),U(n+b),n,n],1); q=np.array([[0,1,5],[0,5,4],[2,3,4],[2,4,5],[1,2,5],[3,0,4]]); k=np.arange(len(c))[:,None,None]*6; s.put(V.reshape(-1,3),N.reshape(-1,3),(q+k).reshape(-1,3),np.repeat(W,6,0),col,PLAIN,.75,slot,(0,),True)
    def net(s,X,N,W,col,kind=CLOTH,ro=.85,slot=0,lods=(0,),rim=.0): # a sheet through a net of points
        m,n=X.shape[:2]; V,NN,T=PT.grid(X,False,False,X.mean((0,1))-N.mean((0,1))); s.put(V,NN,T,W.reshape(-1,13),col,kind,ro,slot,lods)
    def patch(s,S,x,y,w,h,col,tip=0,off=.0028,slot=0,sg=1,kind=CLOTH,ro=.85,m=9,n=9,top=0,lods=(0,),lean=0): # cloth sewn flat onto the body: x,y is the middle of the top edge
        u=np.r_[0,np.linspace(0,1,n),1]; v=np.r_[0,np.linspace(0,1,m),1]; o=np.full((m+2,n+2),off); o[0]=o[-1]=0; o[:,0]=o[:,-1]=0; uu,vv=np.meshgrid(u,v); dip=1-A(2*uu-1); X_=x+(uu-.5)*w+lean*vv*h; Y=y+top*dip*(1-vv)-vv*(h+tip*dip); X,N,W,_=S.front(X_,Y,sg); X=(X+N*o.reshape(-1,1)).reshape(m+2,n+2,3); s.net(X,N.reshape(X.shape),W.reshape(m+2,n+2,13),col,kind,ro,slot,lods); return X[1:-1,1:-1]
    def pocket(s,S,x,y,w,h,col,thr,slot=0,flap=True,button='#e8e2d2',tip=.014,sg=1):
        X=s.patch(S,x,y,w,h,col,tip,.0028,slot,sg); e=np.concatenate([X[1:,1],X[-2,2:-2],X[1:,-2][::-1]]); s.stitch(e,S,thr,slot=slot)
        if flap: F=s.patch(S,x,y+.004,w+.006,h*.30,np.asarray(col)*.96,.012,.0062,slot,sg,m=5); s.stitch(np.concatenate([F[:,0],F[-1,1:-1],F[:,-1][::-1]])*1.,S,thr,slot=slot,lift=.0015); b=F[-1,F.shape[1]//2]
        else: s.stitch(X[1],S,thr,slot=slot); b=X[1,X.shape[1]//2]
        if button and flap: n=S.snap(b[None])[1][0]; s.button(b+[0,.010,0]+n*.0006,n,button,S)
        return X
    def button(s,p,n,col,S,r=.0055,kind=PLAIN): s.solid(PT.turned([(0,r),(.0014,r),(.0022,r*.82),(.0016,r*.6),(.0016,0)],p,n,14),S,hx(col) if isinstance(col,str) else col,kind,.3)
    def loops(s,P,T,least=20):
        k=np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True)[1].ravel(); t=k[T]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; e=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); u=u[c==1]; pos=np.zeros((k.max()+1,3)); pos[k]=P; nb={}
        for a,b in u: nb.setdefault(a,[]).append(b); nb.setdefault(b,[]).append(a)
        R=[]; seen=set()
        for a in nb:
            if a in seen: continue
            l=[a]; seen.add(a)
            while True:
                q=[z for z in nb[l[-1]] if z not in seen]
                if not q: break
                l.append(q[0]); seen.add(q[0])
            if len(l)>=least: R.append(pos[l])
        return R
    def hem(s,p,S,col,thr,slot=0,r=.0026,inset=.014,rows=1,sm=1.2): # a rolled edge with a row of stitching beside it
        p=resample(gaussian_filter1d(p,sm,axis=0,mode='wrap'),.012,True); s.cord(p,S,r,col,slot=slot,closed=True,n=6); q=np.stack([S.sp[i].mean(0) if len(i) else p[k] for k,i in enumerate(S.kd.query_ball_point(p,.03))]); d=U(gaussian_filter1d(q-p,3,axis=0,mode='wrap'))
        for i in range(rows): s.stitch(S.snap(p+d*(inset+.005*i))[0],S,thr,slot=slot,closed=True)
    def cuff(s,S,B,side,col,thr,slot,lo,hi,ease=.004,button='#e8e2d2',tight=92): # a straight band round the end of a sleeve
        w=B.J['hand'+side]; e=B.J['fa'+side]; a=U(e-w); u=U(np.cross(a,[0,0,1.])); v=np.cross(a,u); g=np.arange(40)/40*2*np.pi; j=4 if side=='L' else 6; ok=S.sw[:,j]>.5; Q,QW=S.sp[ok]-w,S.sw[ok]; end=np.percentile(Q@a,.4); hi=end-.005+(hi-lo); lo=end-.005; R=[]
        for h in(lo,(lo+hi)/2,hi): m=A(Q@a-h)<.016; q=Q[m] if m.sum()>20 else Q; th=np.arctan2(q@v,q@u); r=np.hypot(q@u,q@v); R.append([np.percentile(r[k],78) if (k:=A((th-t+np.pi)%(2*np.pi)-np.pi)<.35).sum()>3 else np.nan for t in g])
        R=np.array(R); R=np.where(np.isfinite(R),R,np.nanmedian(R)); R=gaussian_filter1d(gaussian_filter1d(R,3,axis=1,mode='wrap'),1,axis=0,mode='nearest'); f=lambda h:np.array([np.interp(h,(lo,(lo+hi)/2,hi),R[:,k]) for k in range(40)]); ring=lambda h,d:w+a*h+(np.cos(g)*(f(h)+d))[:,None]*u+(np.sin(g)*(f(h)+d))[:,None]*v
        G=np.stack([ring(lo+.004,-.006),ring(lo,ease-.001),ring(lo+.003,ease+.001)]+[ring(h,ease+.0012) for h in np.linspace(lo+.008,hi-.004,4)]+[ring(hi,ease-.0005),ring(hi+.001,-.003)]); V,N,T=PT.grid(G,False,True,(lo+hi)/2*a+w); W=np.zeros((len(V),13)); W[:,j]=1; s.put(V,N,T,W,col,CLOTH,.85,slot,(0,1))
        C=Surf(V,N,T,W); [s.stitch(ring(h,ease+.0014),C,thr,slot=slot,closed=True) for h in(lo+.007,hi-.007)]; out=U(np.array([(1 if side=='L' else -1)*1.,0,-.5])); out=U(out-a*(out@a)); t=np.arctan2(out@v,out@u)
        if button:
            for h in((lo*.75+hi*.25),(lo*.25+hi*.75)) if hi-lo>.05 else((lo+hi)/2,): p=w+a*h+out*(np.interp(t%(2*np.pi),g,f(h))+ease+.0012); s.button(p,out,button,C)
def lay(net,W,u,v,off): # a point on a (rows, columns) net at fractions u across and v down, lifted along its normal
    m,n=net.shape[:2]; N=np.cross(np.gradient(net,axis=0),np.gradient(net,axis=1)); N=U(N); c=net.mean((0,1)); a,b=np.clip(v*(m-1),0,m-1.001),np.clip(u*(n-1),0,n-1.001); i,j=a.astype(int),b.astype(int); fa,fb=(a-i)[...,None],(b-j)[...,None]; g=lambda M:(M[i,j]*(1-fb)+M[i,j+1]*fb)*(1-fa)+(M[i+1,j]*(1-fb)+M[i+1,j+1]*fb)*fa; return g(net)+U(g(N))*off,U(g(N)),g(W)
def zari(t,net,W,u0,u1,v0,v1,along,col,slot,side=1,ro=.35,kind=CLOTH,off=.0016,band=True,step=.030): # woven gold border: two raised lines with a row of lozenges and dots between them
    L=np.linalg.norm(np.diff(net[:, net.shape[1]//2] if along=='v' else net[net.shape[0]//2],axis=0),axis=1).sum()*((v1-v0) if along=='v' else (u1-u0)); k=max(6,int(L/.016))
    def at(a,b,o): # a runs along the border, b across it, both 0..1
        a,b=np.broadcast_arrays(np.asarray(a,float),np.asarray(b,float)); return lay(net,W,u0+(u1-u0)*(b if along=='v' else a),v0+(v1-v0)*(a if along=='v' else b),o*side)
    for b0,b1 in((0,.13),(.87,1)):
        a=np.linspace(0,1,k)[:,None]; b=np.array([[b0,b0+.02,(b0+b1)/2,b1-.02,b1]]); o=np.broadcast_to(np.array([.0002,off,off*1.3,off,.0002]),(k,5))[...,None]; X,N,Q=at(a,b,o); t.put(*PT.grid(X,False,False,X.mean((0,1))-N.mean((0,1))*side),Q.reshape(-1,13),col,kind,ro,slot,(0,))
    m=max(3,int(L/step)); a=(np.arange(m)+.5)/m; da=.36/m; P=[(0,0),(da,0),(0,.24),(-da,0),(0,-.24)]; V=[]; N=[]; Q=[]
    for i,(x,y) in enumerate(P): X,n,q=at(a+x,.5+y,off*1.5 if i==0 else .0004); V.append(X); N.append(n*side); Q.append(q)
    V,N,Q=(np.stack(z,1) for z in(V,N,Q)); T=(np.array([[0,1,2],[0,2,3],[0,3,4],[0,4,1]])+np.arange(m)[:,None,None]*5).reshape(-1,3); t.put(*PT.wind(V.reshape(-1,3),N.reshape(-1,3),T),Q.reshape(-1,13),col,kind,ro,slot,(0,),True)
def dress(o,B,L,name,cc,sl):
    """cc: heights and helpers from the builder"""
    t=Tailor(o); fem=L['g']=='female'; kurta=L['fit']=='kurta'; ysh,hip,knee,neck,tors=cc['ysh'],cc['hip'],cc['knee'],cc['neck'],cc['tors']; top=o.lod[0][0]; arms=lambda w:w[:,3:7].sum(1); body=Surf(top['P'],top['N'],top['T'],top['W'],lambda c,w:arms(w)<.45); full=Surf(top['P'],top['N'],top['T'],top['W']); tc,lc,rc=cc['top'],cc['leg'],cc['trim']; one=1 if sl else 0; two=2 if sl else 0; zc=B.J['uaL'][2]
    if fem: return lady(t,o,B,L,name,cc,sl,full)
    dark=lambda c,k=.72:np.clip(c*k,0,255); light=lambda c:np.clip(c*1.25+26,0,255); thr=dark(tc) if tc.mean()>120 else light(tc)
    legs=o.lod[0][1]; LS=Surf(legs['P'],legs['N'],legs['T'],legs['W']); jean=hx('#c8893a') if B.top=='tee' else (dark(lc) if lc.mean()>120 else light(lc)); ls=sl if kurta else two
    # hems and neckline
    for p in t.loops(top['P'],top['T']):
        y=p[:,1].mean(); a=A(p[:,0]).mean()
        if B.top=='work' and y<ysh-.1 and a<.17: continue
        if kurta and (y<ysh-.1): continue
        if B.top!='tee' and a>.19: continue
        rib=B.top=='tee' and y>ysh; t.hem(p,body if a<.19 and y<ysh-.1 else full,tc*(.86 if rib else .95),thr,one,.0052 if rib else .0026,.016,2 if B.top=='tee' and not rib else 1)
    if B.top!='tee':
        for sd in 'LR': t.cuff(full,B,sd,tc*.97,thr,one,.0,.058,.0035)
        for sg in(1,-1): x=sg*np.linspace(.075,A(B.J['uaL'][0])-.012,14); X,N,W,_=body.cast(np.stack([x,0*x+ysh-.10,0*x+zc+.022],1),(0,1,.25)); t.stitch(X,full,thr,slot=one) # shoulder seam
        yk=ysh-.055; x=np.linspace(-.145,.145,30); X=body.front(x,yk-.018*np.cos(x/.145*1.2),-1)[0]; t.stitch(X,full,thr,slot=one); t.stitch(X-[0,.005,0],full,thr,slot=one) # back yoke
    # shirt front: a raised strip with its own stitching
    if B.top!='tee' and not L.get('vest'):
        y0=neck[1]-(.075 if B.top=='shirt' else .095); y1=(hip-.02 if kurta else hip+.10 if B.top=='work' else hip+.0); X=t.patch(body,.004,y0,.030,y0-y1,tc*.97,0,.0030,one,m=36,n=5); [t.stitch(X[:,k]+[0,0,.0004],body,thr,slot=one) for k in(0,-1)]
        for y in np.linspace(y0-.012,y1+.03,6 if not kurta else 8): X,N,_,_=body.front(.004,y); t.button(X[0]+N[0]*.0034,N[0],'#efe9da' if name!='rocky' else '#c9a24a',body,kind=PLAIN if name!='rocky' else METAL)
        if kurta: # embroidered panel either side of the buttons
            for sg in(1,-1):
                yy=np.arange(y0-.01,ysh-.24,-.016); X,N,W,_=body.front(.004+sg*.0275,yy); d=.0058; V=np.stack([X+N*.0026]+[X+N*.0004+np.array(q)*d for q in((0,1.25,0),(1,0,0),(0,-1.25,0),(-1,0,0))],1); T=(np.array([[0,1,2],[0,2,3],[0,3,4],[0,4,1]])+np.arange(len(X))[:,None,None]*5).reshape(-1,3); t.put(*PT.wind(V.reshape(-1,3),np.repeat(N,5,0),T),np.repeat(W,5,0),rc if not sl else hx('#ffffff'),CLOTH,.45,2*sl); y=np.linspace(y0,ysh-.24,40)
                for q in(.0185,.0365): X=body.front(.004+sg*q,y)[0]; t.stitch(X,body,rc if not sl else hx('#ffffff'),step=.004,l=.0036,w=.0009,slot=2*sl)
    if B.top=='work' or name in('m2','rocky'):
        for sg in((1,-1) if name in('cop','pappu') else(1,)): 
            X=t.pocket(body,sg*.083,ysh-.088,.092,.098,tc*.98,thr,one,flap=name in('cop','pappu','rocky'))
            if sg==1 and name in('m2','m1'): p=X[0,5]+[.006,-.028,.004]; t.solid(PT.join(PT.tube(np.linspace(p,p+[0,.052,.002],4),.0036,10)),body,hx('#1d3f73'),PLAIN,.25); t.solid(PT.rbox(p+[0,.040,.0044],(.0014,.014,.0009),.0006),body,hx('#c9ccd0'),METAL,.25)
    trousers(t,B,name,LS,lc,jean,ls,hip,knee,kurta,sl)
    if B.shoe: laces(t,o,B,name)
    if name=='cop': belt(t,B,LS,LS.P[:,1].max()-.026,hx('#2c1a10'),'#d0a640',.019,lc*.86)
    if name=='goon': # a heavy chain over the T-shirt, and our storm bolt printed on the chest
        a=np.linspace(-1.42,1.42,70); X,N,_,_=body.front(.088*np.sin(a),neck[1]-.028-.115*np.cos(a)**1.3); p=resample(gaussian_filter1d(X,2,axis=0,mode='nearest')+N*.0045,.0088); q=U(np.gradient(p,axis=0)); n=body.snap(p)[1]; e=U(np.cross(n,q)); g=np.arange(14)/14*2*np.pi; t.solid(PT.join(*[PT.tube(c+(np.cos(g)*.0072)[:,None]*d+(np.sin(g)*.0046)[:,None]*(b*(1 if i%2 else .35)+m*(.3 if i%2 else .95)),.0016,6,closed=True) for i,(c,d,b,m) in enumerate(zip(p,q,e,n))]),body,hx('#d6a83a'),METAL,.2)
        b=np.array([[.024,.085],[-.052,-.010],[-.006,-.010],[-.024,-.085],[.052,.018],[.006,.018]])*.8; tri=[(0,1,2),(0,2,5),(3,4,5),(3,5,2)]; V=[];T=[]
        for f in tri:
            k=12; i0=len(V); I={}
            for u in range(k+1):
                for v in range(k+1-u): I[u,v]=len(V); V.append((b[f[0]]*(k-u-v)+b[f[1]]*u+b[f[2]]*v)/k)
            for u in range(k):
                for v in range(k-u):
                    T.append((I[u,v],I[u+1,v],I[u,v+1]))
                    if u+v<k-1: T.append((I[u+1,v],I[u+1,v+1],I[u,v+1]))
        V=np.array(V); X,N,W,_=body.front(V[:,0],V[:,1]+ysh-.155); t.put(*PT.wind(X+N*.0016,N,T),W,hx('#c79a1e'),CLOTH,.6)
    if name=='cop': uniform(t,B,L,body,full,ysh,neck,tc,hip)
    if name=='rocky': # gold trim on the shoulders and a pocket chain
        for sg in(1,-1): x=sg*np.linspace(.085,A(B.J['uaL'][0])-.005,16); X,N,W,_=body.cast(np.stack([x,0*x+ysh-.1,0*x+zc],1),(0,1,0)); t.cord(X+N*.002,full,.0026,hx('#d9b23a'),METAL,.25)
        e=np.linspace(0,1,40); x=.060+.075*e; y=hip+.035-.075*np.sin(e*np.pi)-.03*e; X,N,W,_=LS.front(x,y); t.solid(PT.join(*[PT.move(PT.ring((0,0,0),.0042,.0011,'z' if i%2 else 'y',10,5),q) for i,q in enumerate(resample(X+N*.005,.0062))]),LS,hx('#cfd3d8'),METAL,.2)
    if L.get('pack'): backpack(t,B,body,ysh,hip,zc)
    if L.get('scarf'): fringe(t,o)
    if L.get('vest'): waistcoat(t,o,B,L,cc,body)
def trousers(t,B,name,S,lc,thr,sl,hip,knee,kurta,s0):
    low=S.P[:,1].min(); 
    for p in t.loops(S.P,S.T):
        if p[:,1].mean()<knee: t.hem(p,S,lc*.92,thr,sl,.0028,.020)
    if kurta: return
    cx=A(B.J['thL'][0])
    for sg in(1,-1):
        j=7 if sg>0 else 10; leg=lambda y:np.array([np.interp(y,[B.J['ftL'][1],knee,hip],[B.J[b+('L' if sg>0 else 'R')][k] for b in('ft','sh','th')]) for k in(0,2)]).T
        y=np.linspace(hip+.03,low+.03,60); c=leg(y); X,N,W,_=S.cast(np.stack([c[:,0]+sg*.01,y,c[:,1]],1),(sg,0,0)); X=gaussian_filter1d(X,1,axis=0)
        t.cord(X+N*.0004,S,.0016,lc*.84,slot=sl,n=5,fine=True); t.stitch(X+N*.0005+[0,0,-.006],S,thr,slot=sl)
        # slanted front pocket, coin pocket with rivets, and a shaped back pocket
        a=np.linspace(0,1,16); x=sg*(cx-.012+.068*a**1.0); yy=hip+.088-.085*a**2.2; X,N,_,_=S.front(x,yy); t.cord(X+N*.0008,S,.0022,lc*.86,slot=sl,n=5); [t.stitch(X+[-sg*d*.4,-d,0],S,thr,slot=sl) for d in(.006,.011)]
        if B.top=='tee':
            for k in(0,-1): t.solid(PT.disc(X[k]+N[k]*.0015,N[k],.0042,.002,12),S,hx('#b87333'),METAL,.3)
        X=t.patch(S,sg*(cx-.006),hip+.040,.112,.108,lc*.95,.018,.0030,sl,-1,kind=CLOTH); e=np.concatenate([X[:,0],X[-1,1:-1],X[:,-1][::-1]]); mid=X.mean((0,1)); [t.stitch(mid+(e-mid)*k-[0,0,.0004],S,thr,slot=sl) for k in(.965,.90)]; t.stitch(X[1],S,thr,slot=sl)
        if B.top=='tee': q=X[4]; q=q+np.stack([0*q[:,0],-.013*np.cos(np.linspace(-2.6,2.6,len(q))),0*q[:,0]],1); t.stitch(q-[0,0,.0004],S,thr,slot=sl); t.stitch(q-[0,.006,.0004],S,thr,slot=sl)
        else: b=X[2,X.shape[1]//2]; t.button(b-[0,0,.0005],np.array([0,0,-1.]),dark_(lc),S)
        for e in(0,-1): t.solid(PT.rbox(X[0,e]-[0,.001,.0008],(.0035,.0012,.0008),.0005),S,thr,PLAIN,.8,sl)
    y=np.linspace(hip+.085,hip-.03,20); 
    for d in(.0,.006): x=.030-.030*np.clip((hip+.015-y)/.045,0,1)**2+d*.8; X=S.front(x,y)[0]; t.stitch(X+[0,0,.0006],S,thr,slot=sl)
def dark_(c): return np.clip(c*.6,0,255)
def belt(t,B,S,y0,col,buckle,wide=.017,loopc=None,sl=0): # leather belt with holes, a pronged buckle and a keeper
    g=np.arange(72)/72*2*np.pi; zc=np.median(S.P[A(S.P[:,1]-y0)<.02][:,2]); y=y0+.006*np.cos(g+np.pi); O=np.stack([0*g,y,0*g+zc],1); X,N,W,_=S.cast(O,np.stack([np.sin(g),0*g,np.cos(g)],1)); r=X-O; X=O+U(r)*(gaussian_filter1d(np.linalg.norm(r,axis=1),2.5,mode='wrap')+.0035)[:,None]; n=U(r); G=np.stack([X+n*d+[0,h*wide,0] for d,h in((-.004,1),(.001,.98),(.0026,.86),(.0030,0),(.0026,-.86),(.001,-.98),(-.004,-1))]); V,N,T=PT.grid(G,False,True,(0,y0,zc)); t.put(V,N,T,S.snap(V)[2],col,LEATHER,.42,0,(0,1)); C=Surf(V,N,T,S.snap(V)[2])
    for h in(.72,-.72): t.stitch(X+n*.003+[0,h*wide,0],C,np.clip(col*1.7+18,0,255),step=.006,l=.0036,closed=True)
    f=X[0]+n[0]*.004; k=PT.join(PT.tube(np.array([[a*.024,b*(wide+.006),.0022] for a,b in((1,1),(-1,1),(-1,-1),(1,-1))])+f,.0026,8,closed=True),PT.bar(f+[-.024,0,.003],f+[.020,0,.004],.0019,8)); t.solid(k,C,hx(buckle),METAL,.22,lods=(0,1)); q=S.cast([[0,y0,zc]],U(np.array([.42,0,1.])))[0][0]; t.solid(PT.rbox(q+[0,0,.004],(.005,wide+.002,.003),.002),C,col*1.15,LEATHER,.4)
    for a in(-.075,-.055,-.035): i=int(round(np.arctan2(a,.14)/(2*np.pi)*72))%72; t.solid(PT.disc(X[i]+n[i]*.0026,n[i],.0021,.0008,8),C,hx('#0c0907'),PLAIN,.9)
    for a in(.52,-.52,1.75,-1.75,np.pi,2.6,-2.6): i=int(round(a/(2*np.pi)*72))%72; e=U(np.cross([0,1.,0],n[i])); p=X[i]+n[i]*.0045; G=np.stack([np.stack([p+e*u+[0,h,0]-n[i]*(.005 if A(h)>.021 else 0) for u in(-.0055,-.004,0,.004,.0055)]) for h in(-.024,-.0205,0,.0205,.024)]); t.net(G,np.broadcast_to(n[i],G.shape),np.repeat(S.snap(p[None])[2],25,0).reshape(5,5,13),loopc if loopc is not None else col,CLOTH if loopc is not None else LEATHER,.8,sl)
def laces(t,o,B,name):
    r=[q for q in o.lod[0] if q['P'][:,1].max()<.13 and len(q['P'])>200][0]; S=Surf(r['P'],r['N'],r['T'],r['W']); col=hx('#e8e4d8') if name in('chiku','m1','goon') else hx('#2a1a12') if B.shoe=='brown' else hx('#17171a')
    for sg,sd in((1,'L'),(-1,'R')):
        F=S.P[S.P[:,0]*sg>0]; heel,toe=F[F[:,2].argmin()],F[F[:,2].argmax()]; d=U((toe-heel)*[1,0,1]); e=np.array([d[2],0,-d[0]]); ln=(toe-heel)@d; ctr=heel+d*0; u=(F-heel)@e; mid=(u.max()+u.min())/2; at=lambda s_,w:S.cast(np.array([heel+d*ln*s_+e*(mid+w)])*[1,0,1]+[0,.004,0],(0,1,0)); W=np.zeros(13); W[9 if sg>0 else 12]=1; rows=np.linspace(.47,.66,5); L=[]; hole=[]
        for i,s_ in enumerate(rows):
            w=.017-.0012*i; q=[at(s_+(rows[1]-rows[0])*(k*.5),x*w) for k,x in((0,-1),(.35,-.5),(.5,0),(.65,.5),(1,1))]; q2=[at(s_+(rows[1]-rows[0])*(k*.5),-x*w) for k,x in((0,-1),(.35,-.5),(.5,0),(.65,.5),(1,1))]
            for z,up in((q,.0030),(q2,.0042)): L.append(PT.tube(np.array([a[0][0]+a[1][0]*(up if 0<j<4 else .0008) for j,a in enumerate(z)]),.0017,6))
            for a in(q[0],q2[0]): hole.append(PT.move(PT.ring((0,0,0),.0030,.0009,'y',12,5),a[0][0]+a[1][0]*.0008))
        t.solid(PT.join(*L),S,col,CLOTH,.8,W=W); t.solid(PT.join(*hole),S,hx('#b9a27a'),METAL,.3,W=W); p,n,_,_=at(rows[0]-.012,0); p=p[0]+n[0]*.004; g=np.linspace(0,1,14)
        bow=[PT.tube(np.stack([p+e*k*(.021*np.sin(x*np.pi))+d*(.010*np.sin(2*x*np.pi))+[0,.004*np.sin(x*np.pi),0] for x in g]),.0016,6) for k in(1,-1)]+[PT.tube(np.stack([p+e*k*.020*x+d*.016*x-[0,.010*x*x-.002,0] for x in g[::3]]),.0016,6) for k in(1,-1)]; t.solid(PT.join(*bow,PT.rbox(p+[0,.001,0],(.004,.003,.004),.002)),S,col,CLOTH,.8,W=W)
def uniform(t,B,L,S,F,ysh,neck,tc,hip): # khaki: shoulder boards, name plate, ribbons, whistle cord, sleeve stripes
    zc=B.J['uaL'][2]; xs=A(B.J['uaL'][0])
    for sg in(1,-1):
        x=np.linspace(.088,xs+.004,10); z=np.linspace(-.024,.024,7); xx,zz=np.meshgrid(x,z,indexing='ij'); zz=zz*np.interp(xx,[.088,.100,xs],[.35,.95,1.1]); X,N,W,_=S.cast(np.stack([sg*xx.ravel(),0*xx.ravel()+ysh-.10,zz.ravel()+zc],1),(0,1,0)); X=X.reshape(10,7,3); N=N.reshape(10,7,3); W=W.reshape(10,7,13); G=X+U(N*[.3,1,.3])*.006; G[[0,-1]]-=[0,.003,0]; t.net(G,N,W,tc*.90,lods=(0,1)); C=Surf(F.P,F.N,F.T,F.W); e=np.concatenate([G[:,0],G[-1,1:-1],G[::-1,-1]]); t.cord(e,S,.0018,hx('#7a2418')); b=G[1,3]; t.button(b+[0,.001,0],np.array([0,1.,0]),'#d0a640',S,.0062,METAL)
        for k in(4,6): c=G[k,3]+[0,.0012,0]; a=np.arange(10)*np.pi/5; r=np.where(np.arange(10)%2,.0042,.0098); V=np.stack([np.cos(a)*r,0*a,np.sin(a)*r],1); V=np.r_[V+c,V*.9+c+[0,.0008,0],[c+[0,.0034,0]]]; T=[(i,(i+1)%10,10+i) for i in range(10)]+[((i+1)%10,10+(i+1)%10,10+i) for i in range(10)]+[(10+i,10+(i+1)%10,20) for i in range(10)]; nn=U(V-c+[0,.004,0]); t.solid(PT.wind(V,nn,T),S,hx('#d0a640'),METAL,.25)
        t.solid(PT.rbox(G[-2,3]+[0,.0016,0],(.004,.0014,.021),.001),S,hx('#a5231c'),CLOTH,.7)
        # stripes on the sleeve
        u,f=B.J['ua'+('L' if sg>0 else 'R')],B.J['fa'+('L' if sg>0 else 'R')]; a=U(f-u); out=U(np.array([sg,0,.0])-a*(a[0]*sg)); fr=np.cross(a,out)
        for k in range(3): q=np.linspace(-1,1,13); O=u+a*(.125+k*.013)+0; ang=q*.75; D=out*np.cos(ang)[:,None]+fr*np.sin(ang)[:,None]; X,N,W,_=F.cast(O+a*(.022*(1-A(q)))[:,None],D); t.cord(X+N*.0012,F,.0026,hx('#e9e0c4'),n=6,flat=(1.4,.6))
    X,N,_,_=S.front(-.083,ysh-.070); p=X[0]+N[0]*.002; t.solid(PT.rbox(p+[0,0,.0016],(.036,.0085,.0018),.0012),S,hx('#17140f'),PLAIN,.2); t.solid(PT.join(*[PT.rbox(p+[x,.0,.0037],(w,.0026,.0005),.0004) for x,w in((-.022,.009),(-.004,.006),(.016,.013))]),S,hx('#efe9da'),PLAIN,.4); t.cord(p+np.array([[a*.036,b*.0085,.0034] for a,b in((1,1),(-1,1),(-1,-1),(1,-1))]),S,.0010,hx('#d0a640'),METAL,.25,closed=True)
    X,N,_,_=S.front(.083,ysh-.066); p=X[0]+N[0]*.002
    for r in range(2):
        for k,c in enumerate(('#a5231c','#e8d9a8','#1f4a7a','#e8d9a8','#2f6b3f','#d08a12','#a5231c')): t.solid(PT.rbox(p+[-.030+k*.010,.004-r*.010,.0014],(.005,.0042,.0014),.0006),S,hx(c),CLOTH,.7)
    e=np.linspace(0,1,40); a=S.cast([[-(xs-.03),ysh-.1,zc+.01]],(0,1,0))[0][0]; b=S.front(-.083,ysh-.100)[0][0]; x=a[0]+(b[0]-a[0])*e+.030*np.sin(e*np.pi); y=a[1]+(b[1]-a[1])*e-.030*np.sin(e*np.pi); X,N,_,_=S.front(x[4:],y[4:]); p=np.r_[a[None]+[0,.004,0],X+N*.006]; p=resample(gaussian_filter1d(p,1.5,axis=0,mode='nearest'),.004); w=np.arange(len(p))*1.6; n=S.snap(p)[1]; q=U(np.cross(np.gradient(p,axis=0),n)); [t.cord(p+n*(np.cos(w+k)*.0014)[:,None]+q*(np.sin(w+k)*.0014)[:,None],S,.0014,hx(c),n=5) for k,c in((0,'#7a2418'),(np.pi,'#c9a24a'))]
def backpack(t,B,S,ysh,hip,zc): # canvas pack: panels, piping, zips with pullers, pockets, bottle, and padded straps that follow the shoulders
    c1,c2,web=hx('#0f6e69'),hx('#0b5450'),hx('#15201f'); q=S.sp; m=(A(q[:,0])<.09)&(A(q[:,1]-ysh+.17)<.14); zb=q[m][:,2].min(); yc=ysh-.165; W=np.zeros(13); W[1]=.85; W[0]=.15; add=lambda m,c,k=CLOTH,r=.8,lods=(0,):t.solid(m,S,c,k,r,lods=lods,W=W)
    g=np.arange(64)/64*2*np.pi; se=lambda a,p:np.sign(a)*A(a)**p
    def body(z,w,h,y,dome): # rounded-box outline at depth z
        return np.stack([se(np.cos(g),.42)*w,y+se(np.sin(g),.42)*h+dome*np.maximum(np.sin(g),0)*(1-A(np.cos(g))**2),np.full(64,z)],1)
    def bag(z0,z1,w,h,y,dome,n=9): # pillow between two depths, bulging at the back
        k=np.linspace(0,1,n); R=[body(z0,w*.2,h*.2,y,0),body(z0,w*.97,h*.97,y,dome)]+[body(z0+(z1-z0)*np.sin(a*np.pi/2),w*np.cos(a*np.pi/2*.0)*(1-.10*a**3),h*(1-.08*a**3),y,dome) for a in k]; e=R[-1]; cc=np.array([0,y,z1]); R+=[cc+(e-cc)*f+[0,0,(z1-z0)*b] for f,b in((.93,.055),(.80,.10),(.5,.14),(.2,.15),(.02,.15))]; return PT.grid(np.array(R),False,True,(0,y,(z0+z1)/2)),R
    zf=zb+.004; m1,R=bag(zf,zf-.105,.142,.198,yc,.018); add(m1,c1,lods=(0,1)); m2,R2=bag(zf-.098,zf-.150,.112,.090,yc-.085,.006); add(m2,c1*.94,lods=(0,1)); m3,R3=bag(zf-.106,zf-.128,.098,.038,yc+.075,.004); add(m3,c2)
    out=lambda R,k,d:np.array([0,0,d])+R[k]*[1.012,1,1]+(R[k]-R[k].mean(0))*[0,.012,0]
    for r,k in((R,2),(R,9)): add(PT.tube(out(r,k,0),.0036,8,closed=True),web,CLOTH,.7,(0,1))
    for r,k,fr in((R,6,(4,60)),(R2,6,(2,30)),(R3,7,(2,30))): # zips: tape, two rows of teeth and a puller
        p=out(r,k,0); p=p[np.arange(*fr) if fr!=(4,60) else np.r_[60:64,0:37]]; p=resample(p,.0042); add(PT.tube(p,.0052,6,flat=(1,.5)),web,CLOTH,.8); n=U(p-[0,yc,zf-.04]); add(PT.join(*[PT.rbox(a+b*.0032,(.0013,.0013,.0024),.0005,1) for a,b in zip(p,n)]),hx('#c9a24a'),METAL,.3); a=p[len(p)//3]; add(PT.join(PT.rbox(a+n[len(p)//3]*.006,(.004,.005,.004),.0015),PT.tube(a+[0,0,-.004]+np.array([[0,0,0],[.003,-.012,-.004],[0,-.026,-.004],[-.003,-.012,-.004]]),.0011,6,closed=True)),hx('#c9a24a'),METAL,.25); add(PT.rbox(a+[0,-.036,-.008],(.0035,.011,.002),.0015),hx('#d98a14'),CLOTH,.8)
    # webbing down the front with side-release buckles, lash patch, side pocket with bottle
    for sg in(1,-1):
        x=sg*.074; p=np.array([[x,yc+.135,zf-.112],[x,yc+.06,zf-.133],[x,yc-.0,zf-.142],[x,yc-.06,zf-.162],[x,yc-.15,zf-.160],[x,yc-.172,zf-.130]]); p=resample(PT.arc(p,5),.01); G=np.stack([p+[w,0,o] for w,o in((-.0095,.003),(-.0085,-.001),(0,-.0018),(.0085,-.001),(.0095,.003))],1); add(PT.grid(G,False,False,(x,yc,zf)),web,CLOTH,.75); b=np.array([x,yc+.018,zf-.146]); add(PT.join(PT.rbox(b,(.0135,.013,.004),.003),PT.rbox(b-[0,.022,.001],(.0125,.008,.0035),.002),*[PT.rbox(b+[k*.0135,-.006,-.001],(.002,.009,.003),.001) for k in(1,-1)]),hx('#101415'),PLAIN,.35)
        s=sg*.143; add(PT.turned([(0,.030),(.004,.036),(.075,.038),(.080,.0375)],(s,yc-.18,zf-.050),(0,1,0),28),c2,CLOTH,.85,(0,1)); add(PT.ring((s,yc-.101,zf-.050),.0375,.0032,'y',30,7),web,CLOTH,.7)
    b=(.146,yc-.172,zf-.050); add(PT.turned([(0,.024),(.004,.029),(.130,.029),(.142,.024),(.150,.016),(.165,.016)],b,(0,1,0),28),hx('#c4552d'),METAL,.32); add(PT.turned([(.160,.0185),(.182,.0185),(.186,.016),(.186,0)],b,(0,1,0),24),hx('#1b1d20'),PLAIN,.4)
    add(PT.tube(PT.arc([(-.034,yc+.212,zf-.02),(-.030,yc+.243,zf-.02),(.030,yc+.243,zf-.02),(.034,yc+.212,zf-.02)],5),.0065,10,flat=(1.3,.7)),web,CLOTH,.75); add(PT.disc((0,yc+.075,zf-.131),(0,0,-1),.021,.0030,30),hx('#d98a14'),PLAIN,.5)
    bolt=np.array([[.004,.015],[-.009,-.002],[-.001,-.002],[-.004,-.015],[.009,.003],[.001,.003]]); z=zf-.1345; V=np.r_[np.c_[bolt+[0,yc+.075],np.full(6,z)],np.c_[bolt+[0,yc+.075],np.full(6,z-.0015)]]; T=[(6,7,8),(6,8,11),(8,9,10),(8,10,11)]+[f for i in range(6) for f in((i,(i+1)%6,6+i),((i+1)%6,6+(i+1)%6,6+i))]; add(PT.wind(V,np.broadcast_to([0,0,-1.],V.shape).copy(),T),hx('#fff3dc'),PLAIN,.5)
    # straps
    for sg in(1,-1):
        O=[];D=[]
        for a in np.linspace(-1.35,.95,16): O.append([sg*.088,ysh-.055,zc-.0]); D.append([0,np.cos(a),np.sin(a)])
        for k in np.linspace(0,1,12): O.append([sg*(.090+.022*k),ysh-.035-.165*k,zc]); D.append([0,0,1])
        n1=len(O)
        for k in np.linspace(.06,1,18): a=np.arctan2(.112,.12)+k*1.75; O.append([0,ysh-.205-.105*k**.8,zc]); D.append([sg*np.sin(a),0,np.cos(a)])
        X,N,_,_=S.cast(O,D); up=X[14,1]; X=gaussian_filter1d(X,1.4,axis=0,mode='nearest'); N=U(gaussian_filter1d(N,2,axis=0,mode='nearest')); tn=U(np.gradient(X,axis=0)); e=U(np.cross(N,tn)); w=np.r_[np.full(n1-3,.027),[.026,.022,.015],np.full(len(X)-n1,.0115)]; h=np.r_[np.full(n1-3,.0105),[.010,.008,.005],np.full(len(X)-n1,.0032)]; pr=[(-1,.0),(-1,.55),(-.86,.92),(-.45,1.06),(0,1.1),(.45,1.06),(.86,.92),(1,.55),(1,0)]; G=np.stack([X+e*(a*w)[:,None]+N*(b*h+.0015)[:,None] for a,b in pr],1); V,Nn,T=PT.grid(G,False,False,S.P.mean(0)); W2=S.snap(V)[2]; W2[:,3:7]*=.25; col=np.where((np.arange(len(X))<n1-1)[:,None],c2,web); t.put(V,Nn,T,W2,np.repeat(col,9,0),CLOTH,.8,0,(0,1)); C=Surf(V,Nn,T,W2)
        for a in(-.80,.80): t.stitch((X+e*(a*w)[:,None]+N*(1.0*h+.0018)[:,None])[:n1-3],C,hx('#e8b429'),step=.008)
        for k,ww in((n1-2,.021),(20,.029)): p=X[k]+N[k]*(h[k]*1.1+.003); M=np.stack([e[k],tn[k],N[k]]); t.solid((lambda m:(m[0]@M+p,m[1]@M,m[2]))(PT.rbox((0,0,0),(ww,.009,.0042),.002)),C,hx('#101415') if k!=20 else c1*1.2,PLAIN if k!=20 else CLOTH,.4)
def fringe(t,o): # tassels and woven stripes at the end of the scarf
    r=[q for q in o.lod[0] if len(q['P'])==22*9][0]; G=r['P'].reshape(22,9,3); W=r['W'].reshape(22,9,13); N=U(np.array([0,0,1.])); C=Surf(r['P'],r['N'],r['T'],r['W']); e=G[-1]; s=np.linspace(0,8,19); L=[]
    for k,a in enumerate(s): i=min(int(a),7); p=e[i]+(e[i+1]-e[i])*(a-i); L.append(PT.join(PT.tube(np.stack([p+[.002*np.sin(k*2.1+x*3)*x,-.034*x,.002*np.sin(k+x*4)] for x in np.linspace(0,1,5)]),np.array([.0014,.0020,.0018,.0016,.0010]),5),PT.move(PT.turned([(-.003,0),(-.002,.0026),(.002,.0026),(.003,0)],(0,0,0),(0,1,0),7),p-[0,.005,0])))
    t.solid(PT.join(*L),C,hx('#e8b429'),CLOTH,.8,W=W[-1].mean(0))
    for row in(17.2,18.2,19.6): i=int(row); p=G[i]+(G[i+1]-G[i])*(row-i); t.cord(p+[0,0,.0022],C,.0030,hx('#e8b429'),n=6,flat=(1,.45))
def waistcoat(t,o,B,L,cc,body): # bound edges, welt pockets, back buckle and a folded handkerchief
    r=cc['vest']; S=Surf(r['P'],r['N'],r['T'],r['W']); ysh,hip=cc['ysh'],cc['hip']; col=hx(L['vest']); gold=hx('#c9a24a')
    for p in t.loops(r['P'],r['T'],14): p=resample(gaussian_filter1d(p,2.2,axis=0,mode='wrap'),.008,True); t.cord(p,S,.0056,col*.72,CLOTH,.6,closed=True,n=8,lods=(0,1)); n=S.snap(p)[1]; t.cord(p+n*.0045,S,.0014,gold,METAL,.35,closed=True,n=5)
    F=Surf(np.r_[body.P,r['P']],np.r_[body.N,r['N']],np.r_[body.T,r['T']+len(body.P)],np.r_[body.W,r['W']]); y0,y1=ysh-.135,hip+.022; X=t.patch(F,.004,y0,.044,y0-y1,col*.97,0,.0032,0,m=26,n=6,lods=(0,1)); [t.stitch(X[:,k]+[0,0,.0004],F,gold,step=.007) for k in(0,-1)]
    for y in np.linspace(y0-.022,y1+.03,6): X,N,_,_=F.front(.006,y); t.solid(PT.turned([(0,.0085),(.002,.0088),(.0045,.0066),(.006,.0030),(.0062,0)],X[0]+N[0]*.003,N[0],20),F,gold,METAL,.22,lods=(0,1))
    for sg,y,w in((1,ysh-.115,.076),(1,hip+.105,.092),(-1,hip+.105,.092)): x=sg*.088; X=t.patch(F,x,y,w,.017,col*.80,0,.0038,0,m=4,n=8); t.stitch(X[-1],F,gold); t.stitch(X[0],F,gold)
    X,N,_,_=F.front(.088,ysh-.116); p=X[0]
    for k,(dx,h,a) in enumerate(((-.018,.030,-.22),(.0,.038,.05),(.016,.026,.30))): V=np.array([[dx-.017,-.004,.003],[dx+.017,-.004,.003],[dx+a*.03,h,.006+k*.001],[dx,.010,.009]])+p; t.solid(PT.wind(V,np.broadcast_to([0,0,1.],V.shape).copy(),[(0,1,3),(1,2,3),(2,0,3)]),F,hx('#f2efe6'),CLOTH,.7)
def lady(t,o,B,L,name,cc,sl,blouse): # piped blouse, gold borders, pleat folds, pin, bangles, rings, anklets
    ysh,hip,neck=cc['ysh'],cc['hip'],cc['neck']; gold=hx('#d9a93a'); tr=cc['trim'] if not sl else hx('#ffffff'); s2=2*sl
    for p in t.loops(o.lod[0][0]['P'],o.lod[0][0]['T']):
        if p[:,1].mean()<ysh-.16 and A(p[:,0]).mean()<.17: continue
        t.hem(p,blouse,gold*.95,gold,0,.0030,.010); q=resample(gaussian_filter1d(p,1.2,axis=0,mode='wrap'),.016,True); X,N,W=blouse.snap(q+U(np.stack([blouse.sp[i].mean(0) for i in blouse.kd.query_ball_point(q,.03)])-q)*.018); V=np.stack([X+N*.0024]+[X+N*.0003+np.cross(N,U(np.roll(X,-1,0)-X))*a+U(np.roll(X,-1,0)-X)*b for a,b in((.005,0),(0,.005),(-.005,0),(0,-.005))],1); T=(np.array([[0,1,2],[0,2,3],[0,3,4],[0,4,1]])+np.arange(len(X))[:,None,None]*5).reshape(-1,3); t.put(*PT.wind(V.reshape(-1,3),np.repeat(N,5,0),T),np.repeat(W,5,0),gold,METAL,.35)
    G,W=cc['skirt']; G2=np.concatenate([G,G[:,:1]],1); W2=np.concatenate([W,W[:,:1]],1); c=G2.mean((0,1)); n=np.cross(np.gradient(G2,axis=0),np.gradient(G2,axis=1)); sd=1 if (n*(G2-[0,1,0]*c-G2.mean((0,1))*[1,0,1])).sum()>0 else -1
    zari(t,G2,W2,0,1,.905,.972,'u',gold if not sl else hx('#ffffff'),s2,sd); zari(t,G2,W2,0,1,.845,.880,'u',gold if not sl else hx('#ffffff'),s2,sd,step=.022)
    P,PW=cc['pallu']; n=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); sd=1 if (n[:20]*(P[:20]-[0,ysh-.1,B.J['uaL'][2]])).sum()>0 else -1; gc=gold if not sl else hx('#ffffff')
    zari(t,P,PW,.885,.985,.0,1,'v',gc,s2,sd); zari(t,P,PW,.02,.075,.0,1,'v',gc,s2,sd,step=.022); zari(t,P,PW,.02,.98,.83,.875,'u',gc,s2,sd); zari(t,P,PW,.02,.98,.90,.955,'u',gc,s2,sd)
    # small woven flowers over the open cloth
    for net,w,s_,uu,vv in((G2,W2,sd if False else (1 if (np.cross(np.gradient(G2,axis=0),np.gradient(G2,axis=1))*(G2-G2.mean((0,1))*[1,0,1]-[0,1,0]*c)).sum()>0 else -1),30,9),(P,PW,sd,5,17)):
        u,v=np.meshgrid((np.arange(uu)+.5)/uu,(np.arange(vv)+.5)/vv); u=(u+(np.arange(vv)[:,None]%2)*.5/uu)%1; v=.06+v*.74 if uu>9 else .02+v*.78; u=u if uu>9 else .14+u*.70; X,N,Q=lay(net,w,u.ravel(),v.ravel(),.0005*s_); N=N*s_; e=U(np.cross(N,[0,1.,0])); f=np.cross(e,N); a=np.arange(8)*np.pi/4; r=np.where(np.arange(8)%2,.0022,.0062); V=np.concatenate([(X+N*.0016)[:,None],X[:,None]+e[:,None]*(np.cos(a)*r)[None,:,None]+f[:,None]*(np.sin(a)*r)[None,:,None]],1); T=(np.array([[0,i+1,(i+1)%8+1] for i in range(8)])+np.arange(len(X))[:,None,None]*9).reshape(-1,3); t.put(*PT.wind(V.reshape(-1,3),np.repeat(N,9,0),T),np.repeat(Q,9,0),gc,CLOTH,.4,s2,(0,),True)
    b=B.J
    for S in 'LR': # bangles that fit the wrist, a ring, an anklet with bells
        w,e=b['hand'+S],b['fa'+S]; a=U(e-w); u=U(np.cross(a,[0,0,1.])); v=np.cross(a,u); g=np.arange(40)/40*2*np.pi; j=4 if S=='L' else 6; Q=np.zeros(13); Q[j]=1; col=[]
        for k in range(9):
            h=.020+k*.0048; c=w+a*h; q=B.S[(np.linalg.norm(B.S-c,axis=1)<.05)&(A((B.S-c)@a)<.008)]-c; th=np.arctan2(q@v,q@u); r=np.hypot(q@u,q@v); R=gaussian_filter1d(np.array([np.percentile(r[m],90) if (m:=A((th-x+np.pi)%(2*np.pi)-np.pi)<.3).sum()>2 else np.nan for x in g]),1,mode='wrap'); R=np.where(np.isfinite(R),R,np.nanmedian(r)); R=np.maximum(gaussian_filter1d(R,5,mode='wrap'),R)+.0026; big=k in(0,8); t.solid(PT.tube(c+(np.cos(g)*R)[:,None]*u+(np.sin(g)*R)[:,None]*v+a*(.0010*np.sin(k*2.3+g))[:,None],.0031 if big else .0019,8,closed=True),blouse,gold if big or k%2 else hx('#a3152d' if name!='f2' else '#1f7a4a'),METAL if big or k%2 else PLAIN,.18,W=Q)
            if big: t.solid(PT.join(*[PT.move(PT.turned([(-.0018,0),(0,.0020),(.0018,0)],(0,0,0),a,6),c+(u*np.cos(x)+v*np.sin(x))*(np.interp(x,g,R)+.0032)) for x in g[::2]]),blouse,hx('#a3152d'),PLAIN,.1,W=Q)
        f=b['ft'+S]; c=f+[0,.012,0]; q=B.S[A(B.S[:,1]-c[1])<.010]; q=q[np.hypot(q[:,0]-c[0],q[:,2]-c[2])<.075]; ctr=q.mean(0); th=np.arctan2(q[:,2]-ctr[2],q[:,0]-ctr[0]); r=np.hypot(q[:,0]-ctr[0],q[:,2]-ctr[2]); R=np.array([np.percentile(r[m],92) if (m:=A((th-x+np.pi)%(2*np.pi)-np.pi)<.3).sum()>2 else .04 for x in g]); R=gaussian_filter1d(R,2,mode='wrap')+.003; p=np.stack([ctr[0]+np.cos(g)*R,0*g+c[1]-.003,ctr[2]+np.sin(g)*R],1); Q=np.zeros(13); Q[9 if S=='L' else 12]=.5; Q[8 if S=='L' else 11]=.5; t.solid(PT.join(PT.tube(p,.0016,6,closed=True),*[PT.move(PT.turned([(-.003,0),(-.001,.0026),(.002,.0022),(.003,0)],(0,0,0),(0,1,0),8),x-[0,.0045,0]) for x in p[::3]]),blouse,hx('#d5d8dc'),METAL,.2,W=Q)
