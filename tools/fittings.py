"""The hardware on each vehicle, set exactly onto its sculpted body. All designs, names and emblems are our own."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from parts import *
PI=np.pi; A=np.abs
def hit(f,o,d,L=1.4,n=260): # where a ray coming in from outside first meets the body
    o=np.atleast_2d(np.array(o,float)); d=np.broadcast_to(np.array(d,float),o.shape); t=np.linspace(L,0,n); P=o[:,None]+d[:,None]*t[None,:,None]; F=np.asarray(f(P[...,0],P[...,1],P[...,2])); F=np.broadcast_to(F,P.shape[:2]); m=F<0; i=m.argmax(1); ok=m.any(1)&(i>0); i=np.maximum(i,1); r=np.arange(len(o)); a,b=F[r,i-1],F[r,i]; k=a/(a-b+1e-12); q=t[i-1]+(t[i]-t[i-1])*k; q[~ok]=np.nan; return o+d*q[:,None],ok
def fill(v,ok):
    i=np.arange(len(v)); 
    for c in range(3): v[:,c]=np.interp(i,i[ok],v[ok,c])
    return v
side=lambda f,y,z,up=.0:(lambda p,ok:fill(p,ok)+[up,0,0])(*hit(f,np.stack([0*np.asarray(y,float),y,z],1),(1,0,0),1.7))
def face(f,x,y,s=1,up=0,z0=0): p,ok=hit(f,np.stack([x,y,0*np.asarray(x,float)+z0],1),(0,0,s),5,900); return fill(p,ok)+[0,0,s*up]
top=lambda f,x,z,up=0:(lambda p,ok:fill(p,ok)+[0,up,0])(*hit(f,np.stack([x,0*np.asarray(x,float)+.6,z],1),(0,1,0),3.2,500))
def dense(P,n=90,closed=True,rnd=.25):
    P=np.array(P,float); Pc=np.concatenate([P,P[:1]]) if closed else P
    if closed and rnd: # soften the corners
        q=[]
        for a,b,c in zip(np.roll(P,1,0),P,np.roll(P,-1,0)): k=lambda u:min(.35,.045/np.linalg.norm(u-b)); s,e=b+(a-b)*k(a),b+(c-b)*k(c); q+=[s*(1-t)**2+b*2*t*(1-t)+e*t*t for t in(0,.25,.5,.75,1)]
        Pc=np.array(q+q[:1])
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Pc,axis=0),axis=1))]; t=np.linspace(0,l[-1],n+1)[:-1] if closed else np.linspace(0,l[-1],n); return np.stack([np.interp(t,l,Pc[:,k]) for k in range(Pc.shape[1])],1)
def arch(B,f,w,wr,ra,W2,kind='paint',deep=.42,bolts=False,out=.014,whole=None): # a folded lip round the wheel opening and a clean black liner behind it
    th=np.linspace(-.42,PI+.42,96); c,s=np.cos(th),np.sin(th); y=wr+(ra+.052)*s; z=w+(ra+.052)*c; p,ok=hit(f,np.stack([0*y,y,z],1),(1,0,0),W2+.25,420); ok&=p[:,0]>W2*.62
    if ok.sum()<20: return
    g=np.where(ok)[0]; a,b=g.min(),g.max()+1; x=gaussian_filter1d(fill(p,ok)[a:b,0],3); c,s=c[a:b],s[a:b]; pr=[(ra+.056,-.006),(ra+.050,out*.55),(ra+.036,out),(ra+.008,out),(ra-.004,out*.35),(ra-.009,-.012),(ra-.009,-.10)]; g=whole or (lambda x,y,z:f(x,y,z)); X=[gaussian_filter1d(fill(*hit(whole,np.stack([0*s,np.maximum(wr+max(r,ra-.004)*s,.0),w+max(r,ra-.004)*c],1),(1,0,0),W2+.25,700)),5,axis=0,mode='nearest')[:,0] if whole else x for r,_ in pr]; P=np.stack([np.stack([X[i]+dx,wr+r*s,w+r*c],1) for i,(r,dx) in enumerate(pr)]); B.two(grid(P,False,False,(0,wr,w)),kind)
    B.two(move(lathe([(x.min()-.07,ra-.004),(W2-deep,ra-.004)],48,a0=th[a],a1=th[b-1]),(0,wr,w)),'under')
    if bolts:
        for i in np.linspace(6,len(x)-7,8).astype(int): B.two(bolt((x[i]+out,wr+(ra+.017)*s[i],w+(ra+.017)*c[i]),(1,0,0),.010),'steel')
def emblem(c,n,r=.05): # our mark: a storm bolt in a ring
    u=np.array([1.,0,0]); n=np.array(n,float)/np.linalg.norm(n); u-=n*(u@n); u/=np.linalg.norm(u); v=np.cross(n,u); R=np.stack([u,v,n],1); z=np.array([(.10,1),(-.62,-.10),(-.08,-.10),(-.22,-1),(.62,.22),(.06,.22),(.42,1)])*r*.74; f=np.c_[z,np.full(len(z),.006)]; tri=[(0,1,2),(0,2,5),(0,5,6),(2,3,4),(2,4,5)]; m=wind(f,np.tile([0,0,1.],(len(f),1)),tri); edge=[]
    for a,b in zip(f,np.roll(f,-1,0)): e=np.array([(b-a)[1],-(b-a)[0],0]); e/=np.linalg.norm(e); q=np.array([a,b,b*[1,1,0],a*[1,1,0]]); edge.append(wind(q,np.tile(e,(4,1)),[(0,1,2),(0,2,3)]))
    return move(join(ring((0,0,.002),r,r*.12,'z',40,8),m,*edge),c,R)
G={'0':[[(0,1),(0,5),(1,6),(3,6),(4,5),(4,1),(3,0),(1,0),(0,1)]],'1':[[(1,5),(2,6),(2,0)],[(1,0),(3,0)]],'2':[[(0,5),(1,6),(3,6),(4,5),(4,4),(0,0),(4,0)]],'3':[[(0,6),(4,6),(2,3.6),(3,3.6),(4,2.6),(4,1),(3,0),(1,0),(0,1)]],'4':[[(3,0),(3,6),(0,2),(4,2)]],'5':[[(4,6),(0,6),(0,3.4),(3,3.4),(4,2.6),(4,1),(3,0),(1,0),(0,1)]],'6':[[(4,5),(3,6),(1,6),(0,5),(0,1),(1,0),(3,0),(4,1),(4,2.4),(3,3.3),(0,3.0)]],'7':[[(0,6),(4,6),(1.5,0)]],'8':[[(1,3.2),(0,4.2),(0,5),(1,6),(3,6),(4,5),(4,4.2),(3,3.2),(1,3.2),(0,2.2),(0,1),(1,0),(3,0),(4,1),(4,2.2),(3,3.2)]],'9':[[(0,1),(1,0),(3,0),(4,1),(4,5),(3,6),(1,6),(0,5),(0,3.7),(1,2.8),(4,3.0)]],
 'T':[[(0,6),(4,6)],[(2,6),(2,0)]],'N':[[(0,0),(0,6),(4,0),(4,6)]],'C':[[(4,5),(3,6),(1,6),(0,5),(0,1),(1,0),(3,0),(4,1)]],'P':[[(0,0),(0,6),(3,6),(4,5),(4,3.8),(3,2.8),(0,2.8)]],'K':[[(0,0),(0,6)],[(4,6),(0,2.6)],[(1.3,3.5),(4,0)]],'A':[[(0,0),(2,6),(4,0)],[(.8,2.2),(3.2,2.2)]],'S':[[(4,5),(3,6),(1,6),(0,5),(0,4.1),(1,3.2),(3,2.9),(4,2),(4,1),(3,0),(1,0),(0,1)]],'E':[[(4,6),(0,6),(0,0),(4,0)],[(0,3.1),(3.2,3.1)]],'H':[[(0,0),(0,6)],[(4,0),(4,6)],[(0,3.1),(4,3.1)]],'W':[[(0,6),(1,0),(2,4),(3,0),(4,6)]]}
def plate(B,c,s,text,yellow=False,bx=.25,by=.06,far=True):
    x,y,z=c; q=dense([(-bx-.006,-by-.006),(bx+.006,-by-.006),(bx+.006,by+.006),(-bx-.006,by+.006)],60,True,.2); at=lambda u,v,w=0:(x+s*u,y+v,z+s*w); B.raw(rbox((x,y,z-s*.006),(bx,by,.006),.004),'yellow' if yellow else 'gauge',(0,1) if far else (0,)); B.raw(tube(np.stack([q[:,0]+x,q[:,1]+y,0*q[:,0]+z-s*.002],1),.007,8,closed=True),'trim'); B.raw(join(*[turned([(0,.008),(.004,.0075),(.006,.004),(.006,0)],(x+k*bx*.94,y,z),(0,0,s),12) for k in(-1,1)]),'steel')
    rows=text.split('/'); L=[]; h=by*(1.12 if len(rows)==1 else .62); 
    for k,row in enumerate(rows):
        adv=min(h*.92,bx*1.74/len(row)); w=adv*.62; y0=(0 if len(rows)==1 else (.5-k)*h*1.42)-h/2
        for i,ch in enumerate(row):
            u0=(i-(len(row)-1)/2)*adv-w/2
            for st in G.get(ch,[]): L.append(tube([at(u0+p*w/4,y0+v*h/6,.0008) for p,v in st],h*.075,6,cap=True))
    B.raw(join(*L),'black')
def wiper(f,x0,y0,x1,y1,z0=0): # arm and blade lying on the windscreen
    t=np.linspace(0,1,14); e=np.array([x1-x0,y1-y0]); b=face(f,x0+e[0]*(.18+.82*t),y0+e[1]*(.18+.82*t)+.012,1,.012,z0); arm=np.concatenate([face(f,[x0],[y0-.03],1,.016,z0),face(f,[x0+e[0]*.3],[y0+e[1]*.3],1,.034,z0),face(f,[x0+e[0]*.6],[y0+e[1]*.6+.012],1,.022,z0)]); return join(tube(b,.0065,6,flat=(1,.7)),tube(arm,.0075,8),turned([(0,.018),(.016,.016),(.024,.009),(.024,0)],arm[0],(0,.35,1),18))
def handle(x,y,z,l=.085,o=.034,r=.0105): return tube(arc([(x-.004,y,z-l),(x+o,y,z-l*.82),(x+o,y,z+l*.82),(x-.004,y,z+l)]),r,10,flat=(1,1.25))
def flap(x,y,z,w,h): return join(rbox((x,y,z),(w,h,.007),.004),*[bolt((x+k*w*.7,y+h*.86,z-.007),(0,0,-1),.008) for k in(-1,0,1)])
def chain(p,r=.016): # links along a path, each turned a quarter from the last
    L=[]; p=np.array(p); t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)
    for i,(c,d) in enumerate(zip(p,t)): u=np.cross(d,[1,0,0] if i%2 else [0,0,1]); u/=np.linalg.norm(u)+1e-9; a=np.arange(14)/14*2*PI; L.append(tube(c+np.cos(a)[:,None]*d*r*1.5+np.sin(a)[:,None]*u*r*.85,r*.28,6,closed=True))
    return join(*L)
def trumpet(c,d,l,r): return turned([(0,.012),(l*.45,.016),(l*.72,r*.45),(l*.88,r*.72),(l,r),(l+.004,r*.98),(l*.9,r*.66),(l*.7,.012)],c,d,32,crease=2.6)
def car_fittings(B,t,S,body,ra,win,ws,rw,pf,pr,yb,H,W2,wr,wz):
    f=body; ch='chrome'; z1=lambda x,y,u=0:face(f,np.atleast_1d(x).astype(float),np.atleast_1d(y).astype(float),1,u); z2=lambda x,y,u=0:face(f,np.atleast_1d(x).astype(float),np.atleast_1d(y).astype(float),-1,u)
    for w in(wz,-wz): arch(B,f,w,wr,ra,W2,'trim' if t=='jeep' else 'paint',whole=lambda x,y,z:body(x,y,z,False),bolts=t=='jeep',out=.020 if t=='jeep' else .022)
    # rubber seals round every pane, bright strip along the window line
    for w in win: q=dense(w,110); B.two(tube(side(f,q[:,1],q[:,0],.001),.0085,8,closed=True,flat=(1,1.3)),'trim')
    for P,g in((ws,z1),(rw,z2)): q=dense(P,130); B.raw(tube(g(q[:,0],q[:,1],.002),.011,8,closed=True),'trim')
    lo=min(p[1] for w in win for p in w); z=np.linspace(min(p[0] for w in win for p in w)-.02,max(p[0] for w in win for p in w)+.03,60); B.two(tube(side(f,0*z+lo-.020,z,.002),.0075,8),ch if t!='jeep' else 'trim')
    for hz in dict(hatch=[-.24],taxi=[-.08,-.86],suv=[-.03,-.92],jeep=[-.22])[t]:
        y=yb-.13; x=side(f,[y],[hz])[0,0]; B.two(handle(x,y,hz),'paint' if t=='hatch' else ch); B.two(disc((x-.002,y-.002,hz-.125),(1,0,0),.009,.004,16),ch)
    y0=min(p[1] for p in ws)+.015
    for a in(-.50,.06): B.raw(wiper(f,a,y0,a+.44,y0+.085),'trim')
    if t in('hatch','suv'): yr=min(p[1] for p in rw)+.02; q=np.linspace(0,1,12); B.raw(join(tube(z2(-.02+.36*q,yr+.05*q,.016),.007,8),turned([(0,.02),(.018,.018),(.024,0)],z2([-.02],[yr],.0)[0],(0,.2,-1),18)),'trim'); q=np.linspace(-.15,.15,14); yt=max(p[1] for p in rw)+.045; B.raw(tube(z2(q,0*q+yt,.006),.010,8,flat=(1.4,.8)),'red')
    ye=dict(hatch=.745,taxi=.885,suv=1.075,jeep=1.075)[t]; c=z1([0],[ye],.012)[0]; B.raw(emblem(c,(0,.25,1),.046),ch); yk=dict(hatch=.80,taxi=.83,suv=1.10,jeep=1.02)[t]; xk=dict(hatch=0,taxi=0,suv=-.52,jeep=.62)[t]; m=emblem((0,0,0),(0,.05,1),.042); B.raw(move(m,z2([xk],[yk],.004)[0],rot('y',PI)),ch)
    
    for (px,py),s in((pf,1),(pr,-1)): zz=[A(face(f,[px+k*.24],[py+v*.055],s)[0,2]) for k in(-1,1) for v in(-1,1)]; zz=max(zz) if t!='taxi' else H+.05; zz=zz if t!='jeep' else H+.06; zz=zz if not(t=='suv') else max(zz,H+.02); plate(B,(px,py,s*(zz+.016)),s,dict(hatch='TN 09 C 2716',taxi='TN 01 T 0042',suv='TN 01 S 0001',jeep='TN 01 P 0107')[t],t=='taxi')
    ey=dict(hatch=.25,taxi=.29,suv=.38,jeep=.44)[t]; ex=turned([(-.35,.024),(.05,.024),(.055,.030),(.125,.031),(.130,.027),(.04,.024),(.0,.0)],(.45,ey,-H+.02),(0,-.04,-1),28); B.raw(ex,ch)
    for w in(wz,-wz): B.two(flap(W2-.13,wr-.13,w-ra-.012,.085,.105),'trim')
    for x in(-.34,.34): B.raw(rbox(top(f,[x],[S['cab'][0][0]+.06],.006)[0],(.014,.007,.011),.004),'trim')
    # lamp surrounds
    def outline(cx,cy,sx,sy,sk): a=np.arange(80)/80*2*PI; e=.42; u=np.sign(np.cos(a))*A(np.cos(a))**e*sx; v=np.sign(np.sin(a))*A(np.sin(a))**e*sy; return cx+u-sk*v,cy+v
    if t in('hatch','suv'):
        x,y=outline(*((.60,.66,.165,.075,.35) if t=='hatch' else (.76,.92,.16,.065,.25))); B.two(tube(z1(x,y,.005),.0075,8,closed=True),'trim')
    if t=='hatch':
        a=np.arange(40)/40*2*PI; B.two(tube(z1(.66+np.cos(a)*.056,.37+np.sin(a)*.056,.005),.0085,8,closed=True),ch)
        for y in(.645,.665,.685): x=np.linspace(-.345,.345,40); B.raw(tube(z1(x,0*x+y,.012),.0045,6),'steel')
        for y in np.linspace(.325,.435,5): x=np.linspace(-.47,.47,50); B.raw(tube(z1(x,0*x+y,.010),.0045,6),'trim')
        for x in np.linspace(-.45,.45,19): y=np.linspace(.32,.44,8); B.raw(tube(z1(0*y+x,y,.009),.0035,6),'trim')
        zz=np.linspace(wz-ra-.07,-wz+ra+.07,40); B.two(tube(side(f,0*zz+.565,zz,.003),.015,8,flat=(1.4,.7)),'trim'); b=top(f,[0],[-1.05])[0]; B.raw(join(tube([b+[0,-.01,0],b+[0,.05,-.03],b+[0,.40,-.24]],[.012,.006,.003],8),turned([(0,.03),(.02,.022),(.03,.01),(.03,0)],b,(0,1,-.15),20)),'trim')
        x=np.linspace(-.46,.46,30); 
        for y in(.31,.41): B.raw(tube(z2(x,0*x+y,.010),.006,6),'trim')
        B.two(disc(z2([.62],[.40],.004)[0],(0,0,-1),.030,.008),'red')
    if t=='taxi': # chrome bumpers, bent round the corners in one piece
        for s in(1,-1):
            a=np.linspace(-1.95,1.95,90); o=np.tile([0,.40,s*(H-.62)],(90,1)); d=np.stack([np.sin(a),0*a,s*np.cos(a)],1); p,ok=hit(lambda x,y,z:body(x,y,z,False),o,d,1.7,600); p=gaussian_filter1d(fill(p,ok),2,axis=0,mode='nearest'); B.raw(tube(p+d*.030,.058,16,flat=(.34,1)),ch); B.raw(tube(p+d*.050,.008,8),'trim')
            for x in(-.42,.42): z=face(f,[x],[.40],s)[0,2]; B.raw(rbox((x,.415,z+s*.055),(.024,.092,.030),.018),ch)
        q=dense([(-.52,-.72),(.52,-.72),(.52,.14),(-.52,.14)],70); r=top(f,q[:,0],q[:,1]); yt=np.full(len(q),1.60); P=np.stack([q[:,0],yt,q[:,1]],1); B.raw(tube(P,.013,8,closed=True),ch); B.raw(tube(P+[0,.075,0],.013,8,closed=True),ch)
        for x,z in((-.5,-.68),(.5,-.68),(.5,.10),(-.5,.10),(0,-.72),(-.52,-.3),(.52,-.3)): y=top(f,[x*.98],[z])[0,1]; B.raw(bar((x,y-.02,z),(x,1.675,z),.010,8),ch)
        for x in np.linspace(-.42,.42,7): B.raw(bar((x,1.60,-.72),(x,1.60,-.42),.008,8),ch)
        c=top(f,[0],[1.86])[0]; B.raw(join(turned([(0,.028),(.012,.024),(.016,.010),(.05,.008),(.06,0)],c,(0,1,0),20),tube([c+[0,.055,.05],c+[0,.075,-.02],c+[0,.10,-.10]],[.004,.012,.003],10,flat=(2.2,.7))),ch)
        for s in(-1,1): B.two(join(ring((.63,.705,2.052),.135,.010,'z',56,8),*[bolt((.63+np.cos(a)*.143,.705+np.sin(a)*.143,2.045),(0,0,1),.007) for a in(.8,2.35,3.9,5.5)]),ch) if s>0 else None
    if t=='suv':
        for z in(.08,-.45,-.98,-1.50): B.raw(bar((-.70,1.918,z),(.70,1.918,z),.014,10),ch)
        for z in np.linspace(-.74,.74,19): B.two(rbox((1.03,.388,z),(.075,.007,.012),.004),'trim')
        c=(0,.98,-H-.185); B.raw(turned([(0,.325),(.018,.318),(.034,.28),(.044,.16),(.048,0)],c,(0,0,-1),64,crease=2),'paint'); B.raw(ring((0,.98,-H-.190),.318,.010,'z',72,8),ch); B.raw(move(m,(0,.98,-H-.236),rot('y',PI)@np.diag([1.7,1.7,1.])),ch); y=np.linspace(-.46,.46,40)
        for v in(.505,.55,.595): B.raw(tube(z1(y,0*y+v,.012),.005,6),'trim')
    if t=='jeep':
        for y in(.72,1.02): x=side(f,[y],[.735])[0,0]; B.two(join(bar((x+.012,y-.05,.735),(x+.012,y+.05,.735),.014,14),rbox((x+.004,y,.69),(.006,.03,.045),.004)),'trim')
        for x in(-.62,.62): c=top(f,[x],[1.70],.006)[0]; B.raw(join(rbox(c,(.018,.012,.055),.005),handle(c[0],c[1]+.012,c[2],.02,.0,.004)),'trim')
        for x in(-.52,.52): B.raw(tube(arc([(x-.045,.50,H-.02),(x-.045,.50,H+.10),(x+.045,.50,H+.10),(x+.045,.50,H-.02)]),.013,10),'steel')
        c=(-.15,1.08,-H-.185); B.raw(turned([(0,.24),(.01,.23),(-.03,.17),(-.03,.10),(.03,.085),(.045,.06),(.045,0)],c,(0,0,-1),48),'wheelp'); B.raw(join(*[bolt((c[0]+np.cos(a)*.135,c[1]+np.sin(a)*.135,c[2]+.03),(0,0,-1),.013) for a in np.arange(5)/5*2*PI]),ch)
        q=(.56,.93,-H-.10); B.raw(rbox(q,(.155,.215,.075),.028),'canjer'); B.raw(join(*[bar((q[0]-.10,q[1]-.13*s,q[2]-.077),(q[0]+.10,q[1]+.13*s,q[2]-.077),.008,8) for s in(-1,1)]),'canjer'); B.raw(join(*[tube(arc([(q[0]-.05+k,q[1]+.20,q[2]),(q[0]-.05+k,q[1]+.255,q[2]),(q[0]+.05+k,q[1]+.255,q[2]),(q[0]+.05+k,q[1]+.20,q[2])]),.009,8) for k in(-.05,)],turned([(0,.028),(.03,.028),(.034,.024),(.034,0)],(q[0]+.10,q[1]+.20,q[2]),(.3,1,0),18),*[rbox((q[0],q[1]+y,q[2]-.08),(.17,.013,.006),.003) for y in(-.09,.09)]),'trim')
        sx=side(f,[1.12],[.62])[0,0]+.035; B.raw(tube(arc([(sx-.05,1.02,1.05),(sx,1.05,.92),(sx,1.14,.68),(sx-.06,1.74,.44),(sx-.06,1.90,.38)]),.030,14),'trim'); B.raw(rbox((sx-.06,1.94,.40),(.045,.05,.055),.016),'trim')
def auto_fittings(B,tb,cp):
    a=np.linspace(-.06,PI+.06,60)
    for z in(.35,-.12,-.60,-1.05): p,ok=hit(cp,np.stack([0*a,0*a+1.42,0*a+z],1),np.stack([np.cos(a),np.sin(a),0*a],1),1.1,420); p=fill(p,ok); p=p+np.stack([np.cos(a),np.sin(a),0*a],1)*.003; g=p[:,1]>1.36; B.raw(tube(p[g],.0085,8),'canvas')
    arch(B,tb,-.85,.30,.352,.735,'paint',.30,out=.014)
    x=np.linspace(-.60,.60,25); T=['mari','mari2','cream','seat2']
    for i,v in enumerate(x): c=(v,1.735-.03*A(np.sin(i*PI/2)),.845); B.raw(join(turned([(-.004,.004),(.014,.013),(.022,.012),(.030,.009),(.085,.017),(.088,0)],c,(0,-1,0),12)),T[i%4])
    B.raw(tube(np.stack([x,0*x+1.742,0*x+.845],1),.008,8),'trim')
    h=(-.60,1.20,.90); B.raw(trumpet(h,(0,.05,1),.20,.062),'brass'); B.raw(join(ring((h[0],h[1]-.055,h[2]+.02),.052,.011,'x',36,10),bar((h[0],h[1]-.11,h[2]+.02),(h[0]+.04,h[1]-.13,h[2]-.10),.011)),'brass'); B.raw(turned([(0,.012),(.02,.030),(.055,.043),(.095,.034),(.112,0)],(h[0],h[1],h[2]),(0,0,-1),24,crease=2),'rubber')
    m=(.40,1.19,.74); B.raw(rbox(m,(.075,.065,.050),.012),'dark'); B.raw(rbox((m[0],m[1],m[2]-.050),(.060,.040,.004),.003),'gauge'); B.raw(join(*[rbox((m[0]-.036+k*.024,m[1]+.004,m[2]-.055),(.007,.014,.002),.001) for k in range(4)]),'trim'); B.raw(join(turned([(0,.030),(.008,.030),(.008,0)],(m[0],m[1]+.095,m[2]),(0,0,-1),24),bar((m[0],m[1]+.06,m[2]-.004),(m[0],m[1]+.09,m[2]-.004),.006)),'red'); B.raw(bar((m[0],m[1]-.06,m[2]),(m[0]+.02,1.04,.80),.012),'trim')
    B.two(join(tube(arc([(.24,1.075,.575),(.29,1.045,.62),(.36,1.045,.60)]),.006,8),*[ring((.29+k*.013,1.066,.543),.0255,.0035,'x',18,6) for k in range(5)]),'steel')
    for s in(-1,1): B.raw(tube(arc([(s*.10,1.05,.62),(s*.13,.98,.74),(s*.05,.80,.92),(s*.03,.62,1.0)]),.006,8),'trim')
    B.raw(tube(arc([(-.46,.95,-.17),(-.46,1.12,-.22),(.46,1.12,-.22),(.46,.95,-.17)]),.014,12),'chrome'); B.two(bar((.46,.45,-.15),(.46,.96,-.17),.014,12),'chrome')
    for z in np.linspace(-.30,.62,13): B.raw(rbox((0,.462,z),(.46 if z<.35 else .36,.005,.012),.003),'trim')
    B.raw(tube(arc([(-.40,.52,1.06),(-.40,.40,1.44),(-.20,.36,1.53),(.20,.36,1.53),(.40,.40,1.44),(.40,.52,1.06)]),.018,14),'dark'); B.raw(tube(arc([(-.66,.44,-1.40),(-.62,.40,-1.56),(.62,.40,-1.56),(.66,.44,-1.40)]),.020,14),'dark'); B.two(bar((.30,.36,-1.40),(.30,.40,-1.555),.014),'dark')
    B.two(spring((.105,.34,1.12),(.10,.64,1.02),.032,.0065,7),'steel'); B.two(bar((.105,.30,1.12),(.10,.68,1.01),.014),'chrome'); B.two(bolt((.10,.30,1.12),(1,0,0),.026,.03),'chrome')
    for q,k in((.753,'cream'),(1.245,'cream')): p=dense([(-.59,-.93 if q<1 else -1.0),(.59,-.93 if q<1 else -1.0),(.59,-.45 if q<1 else -.90),(-.59,-.45 if q<1 else -.90)],80); B.raw(tube(np.stack([p[:,0],0*p[:,0]+q,p[:,1]],1),.008,8,closed=True),k)
    for v in np.linspace(-.40,.40,5): B.raw(tube([(v,.755,-.92),(v,.757,-.70),(v,.750,-.47)],.0045,6),'trim'); B.raw(tube([(v,.80,-.886),(v,1.0,-.884),(v,1.22,-.888)],.0045,6),'trim')
    B.two(flap(.62,.20,-1.27,.075,.10),'trim'); plate(B,(0,.60,-1.452),-1,'TN 04 A 0786',True); B.raw(ring((0,.80,1.325),.118,.009,'z',48,8),'chrome');
    q=dense([(.56,.69),(.68,.69),(.68,.87),(.56,.87)],48); B.two(tube(np.stack([q[:,0],q[:,1],0*q[:,0]-1.450],1),.007,8,closed=True),'chrome'); B.two(disc((.42,.52,-1.425),(0,0,-1),.028,.010),'red')
    w=turned([(-.02,.045),(.0,.045),(.012,.035),(.012,0)],(-.70,.72,-1.02),(-1,0,0),24); B.raw(w,'trim')
def scooter_fittings(B,bd):
    f=bd; B.two(spring((.088,.35,.735),(.080,.60,.555),.026,.0055,8),'chrome'); B.two(bar((.088,.32,.75),(.080,.64,.525),.013),'steel'); B.two(join(turned([(0,.028),(.02,.028),(.024,.02),(.024,0)],(.070,.32,.75),(1,0,0),24),bolt((.094,.32,.75),(1,0,0),.015,.016)),'chrome'); B.two(bar((.082,.33,.76),(.070,.655,.86),.007),'steel')
    for x in(.255,.27,.285,.30,.315,.33,.345): B.two(ring((x,1.052,.316),.0245,.0035,'x',18,6),'rubber')
    B.two(turned([(0,.024),(.012,.024),(.018,.018),(.018,0)],(.362,1.055,.300),(1,0,-.2),20),'chrome'); B.two(join(tube(arc([(.215,1.045,.345),(.235,1.035,.385),(.36,1.028,.355)]),.0065,10,flat=(.7,1.2)),turned([(0,.008),(.006,.010),(.016,.008),(.018,0)],(.362,1.028,.354),(1,0,-.1),12)),'chrome'); B.two(rbox((.205,1.058,.335),(.028,.022,.026),.008),'trim'); B.two(rbox((.212,1.075,.312),(.008,.006,.006),.003),'red')
    for s,e in((-1,.05),(1,.03),(1,.07)): B.raw(tube(arc([(s*.19,1.04,.36),(s*(.17+e),.99,.44),(s*.05,.90,.475),(s*.03,.74,.50)]),.0045,8),'trim')
    c=np.array([0,1.128,.350]); n=np.array([0,.86,-.51]); B.raw(turned([(-.05,.040),(0,.050),(.012,.052),(.018,.046),(.013,.043)],c,n,40),'chrome'); B.raw(disc(c+n*.008,n,.044,.003,40),'gauge'); u=np.array([1.,0,0]); v=np.cross(n,u); B.raw(join(*[bar(c+n*.013+(np.cos(a)*u+np.sin(a)*v)*.036,c+n*.013+(np.cos(a)*u+np.sin(a)*v)*(.030 if k%2 else .026),.0011,5) for k,a in enumerate(np.linspace(-.6,PI+.6,13))],turned([(0,.005),(.005,.004),(.005,0)],c+n*.011,n,12)),'trim'); B.raw(bar(c+n*.014,c+n*.014+(np.cos(2.5)*u+np.sin(2.5)*v)*.031,.0016,6),'red')
    B.raw(ring((0,1.045,.523),.082,.009,'z',52,10),'chrome')
    for y in np.linspace(.80,.90,6): x=np.linspace(-.065,.065,12); B.raw(tube(face(f,x,0*x+y,1,.004),.0045,6),'trim')
    B.raw(emblem(face(f,[0.],[.72],1,.004)[0],(0,.3,1),.034),'chrome')
    for x in np.linspace(-.125,.125,7): B.raw(tube([(x,.371,-.12),(x,.372,.10),(x,.372,.34)],.0065,8),'rubber')
    for z in np.linspace(-.62,-.28,10): B.raw(rbox((-.02,.325,z),(.137,.108,.0045),.003),'steel')
    e=(-.150,.30,-.42); B.raw(turned([(0,.105),(.022,.102),(.034,.085),(.036,.03),(.040,.026),(.040,0)],e,(-1,0,0),44),'alloy'); B.raw(join(*[bolt((e[0]-.022,e[1]+np.sin(a)*.092,e[2]+np.cos(a)*.092),(-1,0,0),.0085) for a in np.arange(7)/7*2*PI]),'chrome'); B.raw(tube(arc([(-.17,.30,-.42),(-.235,.30,-.42),(-.245,.42,-.62)]),.010,10),'chrome'); B.raw(rbox((-.262,.425,-.625),(.028,.012,.016),.006),'rubber')
    t=np.linspace(0,1,10); P=np.stack([.17+.02*t,.30+.06*t,-.35-.60*t],1); r=.028+.017*t; B.raw(join(*[tube(P[i:i+2]+[.0,.012,0],r[i]*1.12+.002,18,cap=True) for i in(3,5,7)]),'trim'); B.raw(turned([(0,.046),(.018,.047),(.022,.040),(-.02,.026),(-.02,0)],(.19,.36,-.95),(.03,.1,-1),32),'chrome')
    B.two(spring((.150,.34,-.70),(.125,.66,-.60),.030,.0065,8),'chrome'); B.two(bar((.150,.32,-.70),(.125,.70,-.59),.012),'steel'); B.two(bolt((.082,.32,-.70),(1,0,0),.018,.02),'chrome')
    B.raw(tube(arc([(-.145,.80,-.40),(-.128,.900,-.40),(.128,.900,-.40),(.145,.80,-.40)]),.010,10,flat=(.6,1.5)),'trim')
    for z in np.linspace(-.52,-.36,5): y=np.linspace(.70,.76,7); B.two(tube(side(f,y,0*y+z,.002),.0045,6),'trim')
    plate(B,(0,.56,-1.046),-1,'TN 09/H 1104',False,.11,.062); a=np.arange(40)/40*2*PI; B.raw(tube(np.stack([np.cos(a)*.088,.72+np.sin(a)*.053,-1.0-.012*np.cos(a*2)*0-.004+0*a],1),.007,8,closed=True),'chrome')
    B.raw(join(bar((-.09,.56,-1.0),(-.09,.68,-.93),.008),bar((.09,.56,-1.0),(.09,.68,-.93),.008)),'trim'); B.raw(rbox((0,.40,-1.02),(.085,.085,.006),.004),'trim')
    B.raw(tube(arc([(-.05,.62,.445),(-.05,.60,.40),(.05,.60,.40),(.05,.62,.445)]),.006,8),'chrome')
def truck_fittings(B,cab):
    f=cab; arch(B,f,2.4,.55,.642,1.19,'trim',.46,out=.018,bolts=True)
    for a in(-.98,.08): B.raw(wiper(f,a,1.84,a+.66,1.98,2.0),'trim')
    for P in([(-1.06,1.80),(-.03,1.80),(-.03,2.52),(-.98,2.52)],[(.03,1.80),(1.06,1.80),(.98,2.52),(.03,2.52)]): q=dense(P,90); B.raw(tube(face(f,q[:,0],q[:,1],1,.002,2.0),.014,8,closed=True),'trim')
    q=dense([(3.18,1.86),(3.02,2.55),(2.10,2.55),(2.10,1.86)],80); B.two(tube(side(f,q[:,1],q[:,0],.002),.013,8,closed=True),'trim'); x=side(f,[1.50],[2.15])[0,0]; B.two(handle(x,1.50,2.15,.10,.045,.014),'chrome')
    for z in(3.22,): p=side(f,np.array([1.35,2.55]),np.array([z,z-.12]),.06); B.two(tube(arc([p[0]-[.06,0,0],p[0],p[1],p[1]-[.06,0,0]]),.016,12),'chrome')
    for y in(.62,.88): B.two(join(rbox((1.10,y,1.56),(.12,.012,.10),.008),*[bar((1.0+k*.05,y+.014,1.47),(1.0+k*.05,y+.014,1.65),.006,6) for k in range(5)]),'steel')
    for z in(.22,.88): a=np.arange(40)/40*2*PI; B.two(tube(np.stack([.92+np.cos(a)*.283,.74+np.sin(a)*.283,0*a+z],1),.016,8,closed=True,flat=(.5,1.8)),'trim')
    B.two(join(turned([(0,.06),(.03,.06),(.036,.05),(.036,0)],(1.0,1.0,.42),(.25,1,0),28),rbox((1.01,1.045,.42),(.012,.010,.045),.005)),'chrome')
    for zc in(2.4,-1.3,-2.5):
        for k in range(5): z=np.linspace(-.62+k*.10,.62-k*.10,12); B.two(tube(np.stack([0*z+.80,.80-.045*k*.55-.16*(1-(z/.66)**2),z+zc],1),.012,6,flat=(3.2,1)),'steel')
        B.raw(bar((-.98,.55,zc),(.98,.55,zc),.062,16),'under'); B.two(join(*[bar((.80+s*.045,.52,zc+q),(.80+s*.045,.72,zc+q),.012,8) for s in(-1,1) for q in(-.06,.06)]),'steel')
        if zc<0: B.raw(turned([(-.16,.05),(-.10,.15),(0,.20),(.10,.15),(.16,.05)],(0,.55,zc),(0,0,1),28,crease=2),'under')
    B.raw(bar((0,.62,1.9),(0,.58,-1.1),.05,16),'steel')
    for z in np.arange(7)*.81-3.56:
        for y in(1.30,1.74,2.20,2.66): B.two(bolt((1.272,y,z),(1,0,0),.020,.014),'chrome')
    for s in(-1,1): t=np.linspace(0,1,12); B.raw(chain(np.stack([s*(.55+.25*t),1.02-.30*np.sin(t*PI)-.02*t,0*t-3.68],1),.026),'steel')
    B.two(join(rbox((.95,1.72,-3.61),(.03,.14,.03),.01),bar((.95,1.62,-3.65),(.80,1.62,-3.65),.018)),'steel')
    for i,x in enumerate(np.linspace(-1.08,1.08,17)): l=.17+.05*(i%2); B.raw(join(turned([(0,.008),(.02,.020),(.04,.016),(l,.034),(l+.004,0)],(x,.585,3.68),(0,-1,0),12)),'black'); B.raw(ring((x,.545,3.68),.020,.007,'y',16,6),['mari','mari2','seat2'][i%3])
    for x in np.linspace(-1.0,1.0,11): y=3.28-.10*np.cos(x*7.5)-.16*(x/1.2)**2; B.raw(turned([(0,.030),(.01,.034),(.035,.026),(.045,0)],(x,y-.045,3.425),(0,0,1),18,crease=2),'amber' if int(round((x+1)*5))%2 else 'sign')
    for x in(-.42,.42): B.raw(join(trumpet((x,3.36,2.80),(0,.03,1),.52,.095),bar((x,3.20,2.95),(x,3.36,2.95),.016),bar((x,3.20,3.15),(x,3.36,3.15),.016)),'chrome')
    B.two(rbox((1.44,2.05,3.284),(.082,.19,.004),.003),'mirror'); B.raw(rbox((0,.70,3.742),(1.12,.012,.006),.004),'chrome'); B.two(join(*[bolt((x,.76,3.73),(0,0,1),.022,.016) for x in(.42,.85,1.08)]),'chrome'); B.two(disc((1.0,.70,3.73),(0,0,1),.045,.014),'amber')
    B.two(flap(1.02,.50,-3.22,.20,.24),'trim'); plate(B,(0,.70,3.752),1,'TN 07 K 5150',True); plate(B,(0,.88,-3.665),-1,'TN 07 K 5150',True)
def bus_fittings(B,bd):
    f=bd
    for w in(2.8,-2.6): arch(B,f,w,.55,.642,1.29,'trim',.42,out=.016)
    for a in(-1.02,.10): B.raw(wiper(f,a,1.60,a+.78,1.80,3.0),'trim')
    for P in([(-1.14,1.56),(-.02,1.56),(-.02,2.62),(-1.06,2.62)],[(.02,1.56),(1.14,1.56),(1.06,2.62),(.02,2.62)]): q=dense(P,100); B.raw(tube(face(f,q[:,0],q[:,1],1,.002,3.0),.014,8,closed=True),'trim')
    q=dense([(-.95,1.75),(.95,1.75),(.92,2.55),(-.92,2.55)],100); B.raw(tube(face(f,q[:,0],q[:,1],-1,.002,-3.0),.013,8,closed=True),'trim')
    for z in np.arange(-3.72,3.3,.98):
        q=dense([(z,1.62),(z+.88,1.62),(z+.88,2.52),(z,2.52)],56); p=side(f,q[:,1],q[:,0],.002); R=[p] if z>2.9 else [p,p*[-1,1,1]]
        for v in R: B.raw(tube(v,.011,8,closed=True),'trim')
        for k in range(3): z2=np.linspace(z+.01,z+.87,4); p=side(f,0*z2+1.74+k*.10,z2,.020); [B.raw(tube(v,.0085,8),'steel') for v in([p] if z>2.9 else [p,p*[-1,1,1]])]
    z=np.linspace(-4.0,3.75,60); B.two(tube(side(f,0*z+2.68,z,.004),.014,8),'chrome'); 
    for a,b in((-1.86,2.06),(3.54,3.72),(-3.95,-3.34)): z=np.linspace(a,b,24); B.two(tube(side(f,0*z+.86,z,.004),.022,8,flat=(1.5,.7)),'trim')
    a=np.arange(48)/48*2*PI
    for x,y,r in((.92,.98,.150),(.62,.94,.093)): B.two(tube(face(f,x+np.cos(a)*r,y+np.sin(a)*r,1,.008,3.0),.013,8,closed=True),'chrome')
    B.two(rbox((1.42,2.25,4.318),(.075,.21,.004),.003),'mirror'); p=face(f,np.array([-1.0,-1.0]),np.array([1.0,3.0]),-1,.07,-3.0)
    for x in(-1.12,-.80): y=np.linspace(.85,3.0,20); q=face(f,0*y+x,y,-1,.075,-3.0); e=np.array([[x,3.20,-3.95],[x,3.18,-3.6]]); B.raw(tube(np.concatenate([q,e]),.016,10),'steel')
    for y in np.linspace(.95,2.95,9): q=face(f,np.array([-1.12,-.80]),np.array([y,y]),-1,.075,-3.0); B.raw(tube(q,.013,8),'steel')
    for z in(2.4,1.3,-3.2): B.raw(join(rbox((0,3.175,z),(.34,.03,.28),.02),rbox((0,3.215,z),(.30,.016,.24),.012)),'cream'); B.raw(join(*[bar((-.26,3.235,z+k),(.26,3.235,z+k),.006,6) for k in np.linspace(-.18,.18,7)]),'steel')
    x=side(f,[1.55],[3.66])[0,0]; B.raw(flip(handle(x,1.55,3.66,.12,.045,.014)) if False else flip(tube(arc([(x,1.1,3.62),(x+.045,1.1,3.62),(x+.045,1.95,3.62),(x-.02,1.95,3.62)]),.013,10)),'chrome'); y=np.linspace(.62,2.50,20); B.raw(flip(tube(side(f,y,0*y+3.62,.003),.012,8)),'trim')
    B.raw(emblem(face(f,[0.],[1.42],1,.006,3.0)[0],(0,.05,1),.075),'chrome'); 
    for s in(1,-1): plate(B,(0,.54,s*4.352),s,'TN 01 N 0042',True)
    for z in(2.02,-3.38): B.two(flap(1.10,.42,z,.15,.19),'trim')
    B.two(disc((1.05,.60,-4.375),(0,0,-1),.045,.014),'red'); B.raw(tube(arc([(-.06,.42,4.33),(-.06,.42,4.46),(.06,.42,4.46),(.06,.42,4.33)]),.016,10),'steel')
