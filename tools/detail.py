"""Fine detail for every vehicle: raised seams, turned lamps, brakes, springs, exhausts, lettering. Our own designs."""
from fittings import *
G.update({'D':[[(0,0),(0,6),(2.8,6),(4,4.8),(4,1.2),(2.8,0),(0,0)]],'M':[[(0,0),(0,6),(2,3),(4,6),(4,0)]],'V':[[(0,6),(2,0),(4,6)]],'J':[[(4,6),(4,1),(3,0),(1,0),(0,1)]],'O':[[(1,0),(0,1),(0,5),(1,6),(3,6),(4,5),(4,1),(3,0),(1,0)]],'F':[[(4,6),(0,6),(0,0)],[(0,3.1),(3.2,3.1)]],'R':[[(0,0),(0,6),(3,6),(4,5),(4,3.8),(3,2.9),(0,2.9)],[(2,2.9),(4,0)]],'L':[[(0,6),(0,0),(4,0)]],'I':[[(2,0),(2,6)]],'U':[[(0,6),(0,1),(1,0),(3,0),(4,1),(4,6)]],'B':[[(0,0),(0,6),(3,6),(3.8,5.2),(3.8,4),(3,3.2),(0,3.2)],[(3,3.2),(4,2.3),(4,.9),(3,0),(0,0)]],'G':[[(4,5),(3,6),(1,6),(0,5),(0,1),(1,0),(3,0),(4,1),(4,2.8),(2.4,2.8)]],'Y':[[(0,6),(2,3),(4,6)],[(2,3),(2,0)]],'X':[[(0,0),(4,6)],[(0,6),(4,0)]]})
def letters(at,text,h,kind,B,gap=1.5,w=.1): # raised strokes; at(u, v) gives points on the body
    L=[]; k=h/6; total=sum((2.6 if c==' ' else 4)+gap for c in text)-gap; u=-total/2
    for c in text:
        for st in G.get(c,[]):
            p=np.array(st,float); q=[p[0]]
            for a,b in zip(p[:-1],p[1:]): n=max(1,int(np.hypot(*(b-a))/2)); q+=[a+(b-a)*(i+1)/n for i in range(n)]
            q=np.array(q); L.append(tube(at((u+q[:,0])*k,(q[:,1]-3)*k),h*w,6,flat=None))
        u+=(2.6 if c==' ' else 4)+gap
    B.raw(join(*L),kind)
def sides(B,f,z0,y0,text,h,kind): # the same words, readable on both sides
    p=lambda u,v:side(f,y0+v,z0-u,-.0005*0-h*.035); letters(p,text,h,kind,B)
    q=lambda u,v:side(f,y0+v,z0+u,-h*.035)*[-1,1,1]; letters(q,text,h,kind,B)
def lens(B,m,c,h,kind,far=True): # a lamp cover: mapped so the glass shows reflector, bulb and light bars
    V,N,T=m; P=V[T].reshape(-1,3); n=len(P); uv=np.stack([(P[:,0]-c[0])/h[0]*.5+.5,(P[:,1]-c[1])/h[1]*.5+.5],1).clip(0,1); asp=np.full(n,int(np.clip(A(h[0])/(A(h[0])+A(h[1])),0,1)*250))
    for l in((0,1) if far else (0,)): B.parts[l].append((P,N[T].reshape(-1,3),uv,np.full(n,kind,dtype=object),asp))
def headlamp(B,c,r,s=1,rim='chrome',depth=.05,screws=4,proud=.0): # round lamp: turned bezel with a stepped edge, domed glass, retaining screws
    x,y,z=c; d=(0,0,s); prof=[(-depth,r*1.17),(-.004,r*1.19),(.010,r*1.17),(.020,r*1.12),(.023,r*1.07),(.018,r*1.03),(.016,r*1.01),(.006,r*.99),(-.012,r*.985)]
    dome=[(.004+r*.24*(1-q*q),r*q) for q in(1.0,.96,.88,.76,.6,.42,.22,.0)]
    for sx in((1,-1) if x else (1,)):
        k=(sx*x,y,z+s*proud); B.raw(turned(prof,k,d,72,crease=.5),rim); B.raw(ring((k[0],k[1],k[2]+s*.010),r*1.025,r*.022,'z',64,8),'trim'); lens(B,turned(dome,k,d,56,crease=9),k,(r*(sx if s>0 else sx),r),'white')
        if screws: B.raw(join(*[bolt((k[0]+np.cos(a)*r*1.12,k[1]+np.sin(a)*r*1.12,k[2]+s*.016),d,.006,.006) for a in np.arange(screws)/screws*2*PI+.78]),'steel')
def seam(B,P,put,mirror=True,lips='paint',r=.0042,closed=False,n=70): # a shut line: a dark groove between two rolled metal edges
    q=dense(P,n,closed,.2 if closed else 0); q=np.array(q); 
    if not closed: q=gaussian_filter1d(q,1.2,axis=0,mode='nearest')
    t=np.gradient(q,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; o=np.stack([-t[:,1],t[:,0]],1); add=B.two if mirror else B.raw
    add(tube(put(q[:,0],q[:,1],-r*.5),r*.9,6,closed=closed),'under')
    if lips:
        for s in(-1,1): w=q+o*s*r*1.75; add(tube(put(w[:,0],w[:,1],-r*.45),r,6,closed=closed),lips)
def brake(B,x,w,wr,tw,s=1,kind='red'): # caliper over the disc, hub carrier, damper with its spring
    cx=x+.18*tw*wr; c=np.array([cx,wr+.0,w-s*wr*.44]); B.two(join(rbox(c,(.030,wr*.16,wr*.085),.010),rbox(c+[0,0,s*wr*.07],(.036,wr*.10,wr*.03),.008)),'cal'); B.two(join(*[bolt(c+[.03,k*wr*.09,0],(1,0,0),.009,.007) for k in(-1,1)]),'steel')
    a=(x-.10,wr*.85,w); b=(x-.17,wr*2.05,w-.02); B.two(bar(a,b,.020,14),'steel'); B.two(spring((x-.118,wr*1.15,w),(x-.165,wr*1.95,w-.02),.052,.0075,5),'cal2'); B.two(turned([(0,.058),(.006,.060),(.012,.045),(.012,0)],(x-.118,wr*1.13,w),(.1,-1,0),24),'steel')
def under_car(B,wz,wr,x,H,ey,hl): # propshaft, axle, exhaust with silencer, tank, cross members, arms
    y=wr*.86; B.raw(join(bar((-x+.12,wr,-wz),(x-.12,wr,-wz),.030,14),turned([(-.10,.03),(-.07,.085),(0,.105),(.07,.085),(.10,.03)],(0,wr,-wz),(1,0,0),28,crease=3)),'steel'); B.raw(bar((0,y,wz-.2),(0,y,-wz+.1),.024,12),'steel')
    p=arc([(.16,y,wz-.25),(.20,y-.02,.3),(.30,y-.03,-.2),(.30,y-.03,-wz+.35),(.45,ey+.01,-wz-.25),(.45,ey+.012,-H+.30)]); B.raw(tube(p,.021,12),'steel'); B.raw(turned([(-.24,.02),(-.23,.075),(-.20,.088),(.20,.088),(.23,.075),(.24,.02)],(.30,y-.02,.0),(0,0,1),28,crease=.6),'steel')
    B.raw(join(turned([(-.15,.02),(-.14,.06),(.14,.06),(.15,.02)],(.45,ey+.012,-H+.42),(0,0,1),24,crease=.6)),'steel'); B.two(bar((.12,wr*.70,wz-.10),(x-.14,wr*.78,wz),.020,10),'under'); B.raw(bar((-x+.16,wr*.95,wz+.10),(x-.16,wr*.95,wz+.10),.012,10),'steel')
def slats(f,X,Y,s,r,B,kind,z0=0,flat=None,up=.010): # straight bars, bent to follow the body
    for y in Y: x=np.linspace(*X,44); B.raw(tube(face(f,x,0*x+y,s,up,z0),r,8,flat=flat),kind)
def frame(f,x0,x1,y0,y1,s,r,B,kind,up=.006,z0=0,n=120): q=dense([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],n); B.raw(tube(face(f,q[:,0],q[:,1],s,up,z0),r,10,closed=True),kind)
def car_detail(B,t,S,body,shell,ra,win,ws,rw,doors,hood,yb,H,W2,wr,wz):
    f=lambda x,y,z:body(x,y,z,False); sd=lambda a,b,u:side(f,b,a,u); fr=lambda a,b,u:face(f,a,b,1,u); bk=lambda a,b,u:face(f,a,b,-1,u); tp=lambda a,b,u:top(f,b,a,u); lip='paint' if t in('hatch','suv') else None; ey=dict(hatch=.25,taxi=.29,suv=.38,jeep=.44)[t]
    lim=dict(hatch=1.40,taxi=1.42,suv=1.70,jeep=1.69)[t]
    for d in doors: seam(B,[p for p in d if p[1]<yb+.02],sd,lips=lip)
    seam(B,[p for p in hood],tp,False,lip,n=110)
    if t=='taxi': seam(B,[(-1.58,-.62),(-1.96,-.55),(-1.96,.55),(-1.58,.62)],tp,False,lip); seam(B,[(-.58,.80),(-.56,.52),(.56,.52),(.58,.80)],bk,False,lip)
    else: g=dict(hatch=.60,suv=.78,jeep=.76)[t]; b0=dict(hatch=.47,suv=.66,jeep=.70)[t]; seam(B,[(-g,yb-.04),(-g*.95,b0),(g*.95,b0),(g,yb-.04)],bk,False,lip)
    # fuel door with its lock, drip rails, window dividers, mirror glass, washer jets, cowl vents
    fz=-1.02 if t!='jeep' else -.9; fz={'hatch':-1.02,'taxi':-1.62,'suv':-1.62,'jeep':-.9}[t]; fy=yb-(.17 if t!='jeep' else .29); q=dense([(fz-.075,fy-.07),(fz+.075,fy-.07),(fz+.075,fy+.07),(fz-.075,fy+.07)],60); seam(B,q,sd,False,lip,closed=True,n=60); c=side(f,[fy],[fz-.05],.001)[0]; B.raw(disc(c,(1,0,0),.010,.003,18),'chrome')
    z=np.linspace(max(p[0] for p in win[0])-.60,min(p[0] for p in win[-1])+.36,50); B.two(tube(side(f,0*z+lim+dict(hatch=.030,taxi=.030,suv=.045,jeep=.05)[t],z,.002),.0075,8),'chrome' if t=='taxi' else 'trim')
    am=dict(hatch=.70,taxi=.78,suv=.80,jeep=.62)[t]; a=np.arange(40)/40*2*PI; mc=np.array([W2+.085,yb+.085,am-.02]); B.two(fan(np.stack([mc[0]+np.cos(a)*.078,mc[1]+np.sin(a)*.056,0*a+mc[2]-.0615],1),(0,0,-1)),'mirror'); B.two(tube(np.stack([mc[0]+np.cos(a)*.080,mc[1]+np.sin(a)*.058,0*a+mc[2]-.056],1),.008,8,closed=True),'chrome' if t=='taxi' else 'trim')
    if t in('hatch','suv'): x=np.linspace(-.03,.045,8); B.two(tube(np.stack([mc[0]+x,0*x+mc[1]+.012,mc[2]+.061-(x/.095)**2*.03],1),.007,8,flat=(.7,1.3)),'amber')
    zc=S['cab'][0][0]+.015
    for x in np.linspace(-.52,.52,27): B.raw(rbox(top(f,[x],[zc],.001)[0],(.011,.003,.020),.002),'trim')
    # arms of the wipers sit on a black cowl; sills get a rolled lower edge; jacking points
    zz=np.linspace(wz-ra-.06,-wz+ra+.06,40); ys=dict(hatch=.225,taxi=.275,suv=.40,jeep=.46)[t]; B.two(tube(side(f,0*zz+ys,zz,-.004),.013,8),'trim'); 
    brake(B,{'hatch':.75,'taxi':.80,'suv':.88,'jeep':.80}[t],wz,wr,.30); brake(B,{'hatch':.75,'taxi':.80,'suv':.88,'jeep':.80}[t],-wz,wr,.30,-1); under_car(B,wz,wr,{'hatch':.75,'taxi':.80,'suv':.88,'jeep':.80}[t],H,ey,H)
    # small lamp over the rear plate, reversing sensors, towing eye cover
    py=dict(hatch=.70,taxi=.66,suv=.62,jeep=.60)[t]
    if t in('hatch','taxi'): p=face(f,[0.],[py+.085],-1,.006)[0]; B.raw(rbox(p,(.17,.010,.014),.006),'chrome' if t!='hatch' else 'trim'); B.two(rbox(p+[.10,-.008,-.004],(.022,.004,.008),.002),'white')
    if t in('hatch','suv'):
        for x in(.22,.50): B.two(disc(face(f,[x],[dict(hatch=.40,suv=.60)[t]],-1,.0)[0],(0,0,-1),.012,.003,18),'trim')
        B.raw(turned([(0,.030),(.004,.028),(.004,0)],face(f,[-.42],[dict(hatch=.475,suv=.66)[t]],1,0)[0],(-.1,0,1),24),'paint')
    # rubber lamp seals at the back
    def lampseal(cx,cy,sx,sy,kind='trim',up=.017): u=np.arange(64)/64*2*PI; e=.35; x=cx+np.sign(np.cos(u))*A(np.cos(u))**e*sx; y=cy+np.sign(np.sin(u))*A(np.sin(u))**e*sy; B.two(tube(gaussian_filter1d(face(f,x,y,-1,up),1,axis=0,mode='wrap'),.0065,8,closed=True),kind)
    if t=='hatch':
        slats(f,(-.355,.355),(.633,.697),1,.0055,B,'chrome'); frame(f,-.505,.505,.303,.457,1,.010,B,'trim',.009)
        s=np.linspace(-.52,.52,40); B.raw(tube(face(f,s,0*s+.275,1,.012),.016,10,flat=(1.5,.7)),'trim')
    if t=='taxi':
        headlamp(B,(.63,.705,2.020),.114); slats(f,(-.43,.43),np.linspace(.555,.765,6),1,.0095,B,'chrome',up=.016,flat=(.8,1.2)); frame(f,-.455,.455,.520,.802,1,.016,B,'chrome',.012); B.raw(tube(face(f,0*np.linspace(.53,.79,16),np.linspace(.53,.79,16),1,.022),.010,8),'chrome')
        B.raw(emblem(face(f,[0.],[.66],1,.036)[0],(0,.05,1),.040),'chrome'); z=np.linspace(1.93,-1.93,90); B.two(tube(gaussian_filter1d(side(f,0*z+.80,z,.002),1.5,axis=0,mode='nearest'),.008,8,flat=(1.5,.7)),'chrome')
        sides(B,f,.02,.63,'TOOFAN TAXI UNION',.060,'gold'); sides(B,f,.72,.64,'42',.125,'gold')
        for s in(1,-1): x=.74*s; q=dense([(x-.076,.604),(x+.076,.604),(x+.076,.876),(x-.076,.876)],60); B.raw(tube(np.stack([q[:,0],q[:,1],0*q[:,0]-2.080],1),.009,8,closed=True),'chrome')
        for k,z in enumerate((1.62,1.70,1.78)): B.two(rbox(side(f,[.70],[z-.55*0],.002)[0],(.004,.008,.030),.003),'chrome')
        B.raw(join(*[bar((-.25+.5*k,1.55,-.28),(-.25+.5*k,1.505,-.28),.012,10) for k in(0,1)]),'chrome'); letters(lambda u,v:np.stack([u,0*u+1.612+v,0*u-.1935],1),'TAXI',.075,'black',B); letters(lambda u,v:np.stack([-u,0*u+1.612+v,0*u-.3665],1),'TAXI',.075,'black',B)
    if t=='suv':
        for x in np.linspace(-.46,.46,9): y=np.linspace(.765,1.0,18); B.raw(tube(gaussian_filter1d(face(f,0*y+x,y,1,.020),1,axis=0,mode='nearest'),.0145,10,flat=(1.25,.8)),'chrome')
        frame(f,-.535,.535,.735,1.025,1,.017,B,'chrome',.012); y=np.linspace(.735,1.10,30)
        B.two(turned([(-.01,.052),(.010,.052),(.016,.046),(.010,.040),(.004,.036)],face(f,[.74],[.62],1,.004)[0],(.18,0,1),36,crease=.6),'chrome'); c=face(f,[.74],[.62],1,.008)[0]; lens(B,turned([(0,.040),(.010,.026),(.013,0)],c,(.18,0,1),30,crease=9),c,(.04,.04),'white'); lens(B,flip(turned([(0,.040),(.010,.026),(.013,0)],c,(.18,0,1),30,crease=9)),c*[-1,1,1],(-.04,.04),'white')
        frame(f,-.605,.605,.475,.625,1,.010,B,'trim',.010)
        sides(B,f,.52,.90,'DELUXE',.055,'chrome'); q=np.linspace(-.30,.30,24); B.raw(tube(top(f,q,0*q+.55,.004)+[0,0,0],.004,6),'trim'); c=top(f,[0],[-1.35])[0]; B.raw(turned([(0,.05),(.02,.042),(.055,.020),(.065,0)],c,(0,1,-.5),24),'paint')
    if t=='jeep':
        headlamp(B,(.60,.90,1.888),.114,rim='trim',screws=6); 
        for k in range(-4,5): x=k*.095; y=np.arange(28)/28*2*PI; B.raw(tube(gaussian_filter1d(face(f,x+np.sign(np.cos(y))*A(np.cos(y))**.5*.025,.88+np.sin(y)*.150,1,.012),1,axis=0,mode='wrap'),.0065,8,closed=True),'plain')
        B.two(join(turned([(0,.034),(.018,.032),(.028,.018),(.030,0)],face(f,[.60],[.725],1,.001)[0],(0,0,1),28)),'amber'); sides(B,f,.02,.888,'TOOFAN NAGAR POLICE',.085,'plain')
        s=np.linspace(-.80,.80,30); B.raw(tube(np.stack([s,0*s+.60,0*s+H+.066],1),.010,8),'steel'); B.raw(join(turned([(-.10,.045),(-.10,.055),(-.085,.055),(-.085,.035),(.085,.035),(.085,.055),(.10,.055),(.10,.045)],(0,.685,H+.085),(1,0,0),24,crease=.5)),'steel'); B.raw(join(*[ring((x,.685,H+.085),.039,.0055,'x',28,6) for x in np.linspace(-.075,.075,14)]),'rope')
        B.raw(join(*[turned([(0,.05),(.03,.055),(.045,.05),(.05,.042),(.046,0)],(x,1.845,.36),(0,0,1),28,crease=.6) for x in(-.33,-.11,.11,.33)]),'trim'); [lens(B,turned([(0,.046),(.008,.03),(.011,0)],(x,1.845,.408),(0,0,1),28,crease=9),(x,1.845,.408),(.046,.046),'white') for x in(-.33,-.11,.11,.33)]; B.raw(bar((-.45,1.80,.36),(.45,1.80,.36),.012),'trim')
        B.two(join(*[bolt(side(f,[y],[z],0)[0],(1,0,0),.008) for y,z in((.60,1.86),(1.08,.80),(1.08,-1.80),(.60,-1.86),(1.08,-1.2))]),'steel')
        for x in(.80,): c=np.array([x,.90,-1.925]); q=dense([(-.055,-.125),(.055,-.125),(.055,.125),(-.055,.125)],50); B.two(tube(np.stack([x+q[:,0],.90+q[:,1],0*q[:,0]-1.915],1),.007,8,closed=True),'trim'); B.two(join(*[bar((x-.05,.90+k*.07,-1.930),(x+.05,.90+k*.07,-1.930),.004,6) for k in(-1,0,1)]),'trim')
def scooter_detail(B,bd):
    f=bd; Y=np.linspace(.36,1.0,60); X=np.linspace(.02,.34,320); Z=np.linspace(.14,.60,90); L=[]
    for y in Y:
        q=f(X[:,None],np.full((1,1),y),Z[None]); i,j=np.where(np.broadcast_to(q,(320,90))<0)
        if len(i): k=i.max(); L.append((X[k],y,Z[j[i==k]].mean()))
    p=gaussian_filter1d(np.array(L),2.2,axis=0,mode='nearest'); B.two(tube(p+[.001,0,0],.0085,10),'chrome') # bright beading round the leg shield
    headlamp(B,(0,1.045,.515),.072,screws=0,depth=.03); c=(0,.32,.75)
    for x in(-.05,): B.raw(join(rbox((x-.018,.40,.655),(.022,.05,.030),.010),bar((x-.018,.44,.63),(x-.018,.56,.55),.008,8)),'cal'); 
    B.raw(turned([(0,.115),(.004,.115),(.004,.06),(0,.06)],(-.058,.32,.75),(-1,0,0),48,crease=.4),'disc'); B.raw(join(*[bolt((-.063,.32+np.sin(a)*.09,.75+np.cos(a)*.09),(-1,0,0),.006,.002) for a in np.arange(16)/16*2*PI]),'under')
    q=dense([(.03,.62),(.13,.62),(.13,.78),(.03,.78)],40); g=face(f,np.array([0.]),np.array([.5]),1)
    seam(B,[(-.26,.50),(-.24,.66),(-.56,.70),(-.62,.52)],lambda a,b,u:side(f,b,a,u),lips=None,r=.003)
    for s in(1,-1): m=np.array([s*.30,1.325,.33]); a=np.arange(36)/36*2*PI; B.raw(fan(np.stack([m[0]+np.cos(a)*.066,m[1]+np.sin(a)*.047,0*a+m[2]-.0165],1),(0,0,-1)),'mirror'); B.raw(tube(np.stack([m[0]+np.cos(a)*.070,m[1]+np.sin(a)*.050,0*a+m[2]-.010],1),.006,8,closed=True),'chrome')
    q=dense([(-.105,-.76),(.105,-.76),(.125,.0),(-.125,.0)],90); B.raw(tube(np.stack([q[:,0]*1.03,.800+.042*np.clip((-.38-q[:,1])/.12,0,1),q[:,1]],1),.0065,8,closed=True),'cream')
    B.raw(join(rbox((-.24,.325,-.05),(.055,.010,.022),.006),*[rbox((-.24+k*.02,.337,-.05),(.004,.004,.022),.002) for k in(-2,-1,0,1,2)]),'rubber'); B.two(join(rbox((.225,.335,-.32),(.05,.010,.018),.006)),'rubber')
    B.raw(join(turned([(0,.020),(.008,.019),(.012,.012),(.012,0)],face(f,[.06],[.80],-1,0)[0] if False else (.0,.985,.255),(0,.2,-1),24)),'chrome'); k=(0,.99,.235); B.raw(join(rbox((0,.988,.225),(.004,.010,.016),.002),ring((0,.970,.212),.012,.0018,'x',20,6)),'brass')
    a=np.linspace(-.42,2.45,70); y,z=.32+.351*np.sin(a),.75+.351*np.cos(a); k=y>.475+.35*(z-.75); B.two(tube(np.stack([0*y[k]+.067,y[k],z[k]],1),.0065,8),'paint')
def auto_detail(B,tb,cp):
    f=tb; headlamp(B,(0,.80,1.318),.098,screws=3); sd=lambda a,b,u:side(f,b,a,u)
    a=np.linspace(.10,PI-.10,50); B.two(tube(np.stack([0*a+.118,.30+.386*np.sin(a),1.12+.386*np.cos(a)],1),.010,8),'paint'); 
    B.two(turned([(-.01,.040),(.012,.040),(.020,.034),(.016,.028)],(.33,.86,1.165),(.3,0,1),30,crease=.6),'chrome'); seam(B,[(-1.27,.685),(-1.27,.50),(-1.36,.50),(-1.36,.685)],sd,lips='paint') if False else None; letters(lambda u,v:face(f,-u,.82+v,-1,-.002),'MAA KA AASHIRWAD',.062,'gold',B); letters(lambda u,v:face(f,u,.975+v,1,-.002),'CHAL BETA',.062,'gold',B); seam(B,[(-.52,.92),(-.52,.67),(.52,.67),(.52,.92)],lambda a,b,u:face(f,a,b,-1,u),False,'paint')
    for z in(-1.30,-1.24,-1.18,-1.12): y=np.linspace(.56,.66,6); B.two(tube(side(f,y,0*y+z,.003),.0065,6),'trim')
    B.two(join(rbox((.62,.40,-.85+.0),(.04,.03,.24),.01),bar((.10,.36,-.85),(.60,.30,-.85),.022,12)),'under'); B.two(spring((.50,.34,-.85),(.48,.60,-.80),.045,.008,6),'cal2'); B.raw(join(rbox((0,.40,-1.12),(.24,.12,.17),.03),*[rbox((0,.40,-1.12+k*.032),(.27,.10,.004),.002) for k in range(-4,5)]),'steel'); B.raw(tube(arc([(.10,.30,-1.05),(.26,.26,-1.20),(.34,.27,-1.38),(.36,.27,-1.54)]),.018,12),'chrome'); B.raw(turned([(-.12,.02),(-.11,.055),(.11,.055),(.12,.02)],(.30,.265,-1.28),(.15,0,-1),24,crease=.6),'steel')
    for z in(-.05,.32): B.two(join(*[bolt(side(f,[y],[z],0)[0],(1,0,0),.008) for y in(.42,)]),'chrome')
    z=np.linspace(-.05,.70,24); p=side(f,0*z+.415,z,.002); B.two(tube(p,.011,8,flat=(1.5,.7)),'chrome'); q=np.linspace(-.63,.63,26); B.raw(tube(np.stack([q,1.808-.10*(q/.63)**2*.35,0*q+.842],1),.010,8),'chrome')
    # wind-screen: frame, rubber, one wiper with its motor
    P=dense([(-.56,1.06),(.56,1.06),(.575,1.76),(-.575,1.76)],110); zf=lambda y:.925-.145*(y-1.02)/.78; B.raw(tube(np.stack([P[:,0],P[:,1],zf(P[:,1])+.012],1),.009,8,closed=True),'trim'); t=np.linspace(0,1,10); B.raw(join(tube(np.stack([-.02+.36*t,1.12+.30*t,zf(1.12+.30*t)+.032],1),.0065,8),tube([(.10,1.075,.945),(.16,1.25,.93)],.007,8),turned([(-.02,.016),(.02,.016),(.026,0)],(.10,1.075,.93),(0,.2,1),16)),'trim')
    P=np.array([(-.60,.98,-.88),(-.20,.98,-.88),(.20,.98,-.88),(.60,.98,-.88)]); B.raw(join(*[turned([(0,.013),(.005,.012),(.009,.006),(.009,0)],(x,y,-.886),(0,0,1),14) for x in np.linspace(-.5,.5,6) for y in(.88,1.05,1.18)]),'chrome')
    c=(.0,1.02,.70); B.raw(turned([(0,.050),(.014,.052),(.020,.046),(.016,.042)],(-.13,1.09,.66),(0,.5,-1),32),'chrome'); B.raw(disc((-.13,1.095,.650),(0,.5,-1),.043,.003,32),'gauge')
def truck_detail(B,cab):
    f=cab; headlamp(B,(.94,1.18,3.585),.128,screws=6,depth=.08); sd=lambda a,b,u:side(f,b,a,u)
    for y in np.linspace(1.02,1.46,8): B.raw(tube(np.stack([np.linspace(-.68,.68,20),np.full(20,y),np.full(20,3.622)],1),.013,8,flat=(.8,1.3)),'chrome')
    q=dense([(-.73,.97),(.73,.97),(.73,1.51),(-.73,1.51)],100); B.raw(tube(np.stack([q[:,0],q[:,1],0*q[:,0]+3.615],1),.020,12,closed=True),'chrome'); B.raw(emblem((0,1.24,3.645),(0,0,1),.10),'brass')
    seam(B,[(3.22,1.85),(3.24,1.06),(1.99,1.12),(1.99,1.85)],sd,lips='paint'); 
    # steel frame of the load bed, exact and square
    for z in np.arange(7)*.81-3.56: B.two(rbox((1.250,1.98,z),(.034,.90,.040),.008),'steel')
    for y,h in((2.87,.045),(1.10,.052)): B.two(rbox((1.236,y,-1.13),(.060,h,2.49),.010),'steel')
    for z in np.arange(6)*.81-3.155:
        for y in(1.30,1.34): pass
        q=dense([(z-.345,1.40),(z+.345,1.40),(z+.345,2.76),(z-.345,2.76)],60); B.two(tube(np.stack([0*q[:,0]+1.226,q[:,1],q[:,0]],1),.007,6,closed=True),'brass')
    for z in(-3.1,-1.5,.1): B.two(join(tube(arc([(1.29,1.06,z-.05),(1.33,1.00,z-.05),(1.33,1.00,z+.05),(1.29,1.06,z+.05)]),.012,8)),'steel')
    for x in np.linspace(-1.05,1.05,8): B.raw(bar((x,1.0,1.0),(x,1.0,-3.5),.018,6),'steel') if A(x)>.5 else None
    for z in np.linspace(-3.2,.9,9): B.raw(rbox((0,.97,z),(1.18,.045,.035),.006),'steel')
    B.raw(join(rbox((-1.0,.80,.55),(.18,.20,.26),.02),*[rbox((-1.185,.80+k*.09,.55),(.004,.006,.22),.002) for k in(-1,0,1)]),'cal2'); y=np.linspace(0,1,14); B.raw(tube(arc([(.55,.75,1.25),(.95,.70,1.28),(1.08,.72,1.33),(1.08,2.75,1.33)]),.038,14),'steel'); B.raw(turned([(-.36,.045),(-.34,.075),(.34,.075),(.36,.045)],(1.08,1.75,1.33),(0,1,0),28,crease=.6),'chrome')
    for k in range(9): B.raw(ring((1.08,1.46+k*.072,1.33),.078,.004,'y',28,6),'trim')
    for x in(-.62,.62): B.raw(join(*[ring((x,.60,3.735),.055,.014,'z',30,8)]),'steel')
    for s in(-1,1):
        B.raw(tube(arc([(s*1.12,1.16,-3.62),(s*1.0,1.12,-3.66),(s*.85,1.12,-3.66),(s*.82,1.16,-3.62)]),.012,8),'steel'); q=dense([(-.13,-.08),(.13,-.08),(.13,.08),(-.13,.08)],50); B.raw(tube(np.stack([s*1.0+q[:,0],.92+q[:,1],0*q[:,0]-3.632],1),.008,8,closed=True),'chrome')
    for y in(1.75,2.35): B.two(join(bar((1.205,y-.06,1.975),(1.205,y+.06,1.975),.017,12)),'chrome')
    for k,x in enumerate(np.linspace(-1.02,1.02,13)): B.raw(turned([(0,.018),(.008,.020),(.014,.014),(.014,0)],(x,2.80,3.43),(0,0,1),14),'brass')
def bus_detail(B,bd):
    f=bd; sd=lambda a,b,u:side(f,b,a,u); c=face(f,[.92],[.98],1,-.012,3.0)[0]; headlamp(B,(.92,.98,c[2]),.125,proud=.022,depth=.07); c=face(f,[.62],[.94],1,0,3.0)[0]; B.two(turned([(0,.076),(.010,.066),(.022,.045),(.026,0)],c+[0,0,.010],(0,0,1),40,crease=9),'amber')
    c=side(f,[1.02],[3.60],.0)[0]; q=np.arange(36)/36*2*PI; B.two(turned([(0,.046),(.010,.044),(.020,.026),(.022,0)],c,(1,0,.05),32,crease=9),'amber'); B.two(ring(c+[.004,0,0],.050,.007,'x',36,8),'chrome')
    for z in np.arange(-3.9,3.6,.98): seam(B,[(z,.70),(z,1.33)],sd,lips='paint',n=14)
    z=np.linspace(-4.0,3.85,70); B.two(tube(side(f,0*z+1.395,z,.004),.012,8,flat=(1.4,.8)),'chrome')
    frame(f,-.435,.435,.785,1.115,1,.013,B,'chrome',.006,3.0); slats(f,(-.41,.41),np.linspace(.825,1.075,7),1,.010,B,'chrome',3.0,(.8,1.2),.006)
    for z in np.arange(-3.72,3.3,.98):
        zz=np.linspace(z+.03,z+.85,8); y=2.07; p=side(f,0*zz+y,zz,.004); B.raw(tube(p*[-1,1,1] if z>2.9 else p,.012,8,flat=(1.2,1)),'chrome'); 
        if z<2.9: B.raw(tube(p*[-1,1,1],.012,8),'chrome')
    q=dense([(-.78,.72),(.78,.72),(.78,1.30),(-.78,1.30)],100); seam(B,q,lambda a,b,u:face(f,a,b,-1,u,-3.0),False,'paint',closed=True,n=110); slats(f,(-.60,.60),np.linspace(.84,1.18,9),-1,.013,B,'trim',-3.0,(1,1.2),.004); B.two(bolt(face(f,[.70],[1.25],-1,0,-3.0)[0],(0,0,-1),.018,.012),'chrome')
    for y0,h in((1.32,.075),(1.14,.075),(.97,.06)): u=dense([(1.05-.075,y0-h),(1.05+.075,y0-h),(1.05+.075,y0+h),(1.05-.075,y0+h)],40); B.two(tube(face(f,u[:,0],u[:,1],-1,.016,-3.0),.007,8,closed=True),'chrome')
    for x in(-.7,.7): B.raw(join(rbox((x,2.90,4.215),(.05,.022,.03),.01)),'amber')
    sides(B,f,.10,1.12,'TOOFAN NAGAR CITY BUS',.165,'cream'); sides(B,f,-3.35,1.12,'42',.24,'gold'); letters(lambda u,v:face(f,u,1.25+v,1,-.004,3.0),'CITY BUS',.10,'cream',B)
    for w in(2.8,-2.6): B.raw(bar((-1.0,.55,w),(1.0,.55,w),.06,16),'steel'); B.two(spring((.72,.62,w),(.72,.95,w),.075,.013,5),'cal2')
    B.raw(turned([(-.14,.05),(-.09,.15),(0,.19),(.09,.15),(.14,.05)],(0,.55,-2.6),(0,0,1),28,crease=2),'steel'); B.raw(tube(arc([(-.5,.45,-2.2),(-.85,.42,-3.2),(-.85,.42,-4.40)]),.045,14),'steel'); B.raw(join(turned([(-.5,.05),(-.48,.14),(.48,.14),(.5,.05)],(-.60,.50,.8),(0,0,1),28,crease=.6),rbox((.65,.52,.9),(.30,.14,.55),.03)),'under')
    for k in range(3): B.raw(flip(rbox((1.13,.50+k*.0-.0,3.62),(.12,.012,.40),.006)) if k==0 else flip(rbox((1.245,.505,3.62+(k-1.5)*.3),(.006,.004,.10),.002)),'steel')
