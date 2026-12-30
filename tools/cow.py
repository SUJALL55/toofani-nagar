"""Sculpts a zebu cow with a 24-bone skeleton. usage: cow.py OUT_DIR"""
import sys,os,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,os.path.dirname(__file__))
from sdf import smin,smax,cap,ell,poly,mesh,grad,hyp
A=np.abs
def prof(t,T,V): # smooth interpolation through stations
    t=np.clip(t,T[0],T[-1]); T=np.array(T,float); V=np.array(V,float); i=np.clip(np.searchsorted(T,t,side='right')-1,0,len(T)-2); m=np.gradient(V,T); h=T[i+1]-T[i]; u=(t-T[i])/h
    return (2*u**3-3*u*u+1)*V[i]+(u**3-2*u*u+u)*h*m[i]+(-2*u**3+3*u*u)*V[i+1]+(u**3-u*u)*h*m[i+1]
def lims(a,b): return a,b
Z=[-.83,-.76,-.62,-.44,-.22,.04,.28,.46,.60,.70]
TOP=[1.15,1.26,1.325,1.345,1.30,1.272,1.29,1.30,1.22,1.10]; BOT=[1.00,.90,.80,.735,.665,.625,.615,.625,.70,.82]; HW=[.085,.165,.215,.250,.285,.295,.255,.215,.170,.095]
# head frame: u runs from the poll to the muzzle, v points out of the forehead
P0=np.array([0,1.525,.985]); P1=np.array([0,1.175,1.385]); HL=np.linalg.norm(P1-P0); U=(P1-P0)/HL; Vv=np.array([0,-U[2],U[1]]); Vv=-Vv if Vv[2]<0 else Vv
def hc(x,y,z): return ((y-P0[1])*U[1]+(z-P0[2])*U[2])/HL,(y-P0[1])*Vv[1]+(z-P0[2])*Vv[2]
def hw(u,v,x): return np.array([x,*(P0+U*HL*u+Vv*v)[1:]])
EYE=hw(.335,.012,.0935)
FL=[(.135,1.12,.40),(.132,.47,.490),(.130,.165,.468),(.130,.085,.505)]; HLg=[(.155,1.06,-.52),(.170,.80,-.43),(.128,.515,-.735),(.126,.165,-.700),(.126,.085,-.664)]
HORN=[hw(-.02,.012,.055),(.125,1.612,.972),(.178,1.700,.985),(.188,1.800,1.020),(.160,1.880,1.060)]
def chain(x,y,z,P,R,k=.02):
    d=cap(x,y,z,P[0],P[1],R[0],R[1])
    for i in range(1,len(P)-1): d=smin(d,cap(x,y,z,P[i],P[i+1],R[i],R[i+1]),k)
    return d
def bd(x,y,z):
    x,y,z=np.broadcast_arrays(x,y,z); ax=A(x)
    t,b,w=(prof(z,Z,v) for v in(TOP,BOT,HW)); c=b+(t-b)*.46; up=np.clip((y-c)/(t-c),0,1.3); q=ax/(w*(1-.52*up**2.2)); hh=np.where(y>c,t-c,c-b); r=(q**2.25+(A(y-c)/hh)**2.25)**(1/2.25); d=(r-1)*np.minimum(w,hh)*.9; d=smax(d,smax(z-.70,-.83-z,.05),.07)
    d=d+.0045*np.sin(z*52+y*9)*np.exp(-((y-.98)/.17)**2)*np.exp(-((z-.03)/.17)**2)*np.clip(ax/.2,0,1)                                    # ribs
    d=smax(d,-ell(ax,y,z,(.325,1.145,-.265),(.095,.085,.115)),.09)                                                             # hollow of the flank
    d=smin(d,ell(ax,y,z,(.188,1.268,-.43),(.050,.040,.065)),.09); d=smin(d,ell(ax,y,z,(.080,1.145,-.795),(.038,.045,.045)),.07); d=smin(d,cap(x,y,z,(0,1.325,-.52),(0,1.262,-.80),.040,.030),.08)
    yy=y-.20*(z-.36)*-1; d=smin(d,ell(x,yy,z,(0,1.375,.345),(.078,.125,.165)),.12)                                                          # hump, leaning back
    d=smin(d,ell(ax,y+.35*(z-.42),z,(.165,1.03,.415),(.075,.270,.125)),.12); d=smin(d,ell(ax,y,z,(.150,.80,.500),(.080,.120,.105)),.10); d=smin(d,ell(x,y,z,(0,.76,.575),(.11,.13,.11)),.10)                      # shoulder, upper arm, brisket
    d=smin(d,ell(ax,y-.25*(z+.56),z,(.150,.985,-.575),(.098,.270,.185)),.12); d=smin(d,ell(ax,y,z,(.165,.805,-.475),(.075,.13,.115)),.09)               # thigh, stifle
    # neck and dewlap
    sx=x*1.55; d=smin(d,cap(sx,y,z,(0,1.13,.52),(0,1.425,.955),.185,.128)*.78,.15); d=smin(d,cap(sx,y,z,(0,1.27,.50),(0,1.485,.93),.10,.075)*.8,.10)
    fold=.012*np.sin(y*34+z*12)+.006*np.sin(y*61-z*20); D=np.array([(1.10,1.300),(1.00,1.185),(.905,1.045),(.840,.880),(.780,.730),(.690,.610),(.560,.560),(.48,.66),(.55,1.0),(.80,1.30)]); dw=smax(poly(z,y,D),A(x-fold*np.clip((1.25-y)*3,0,1))-.013,.022); d=smin(d,dw*.85,.055)
    # head
    u,v=hc(x,y,z); T=[-.06,.06,.20,.34,.50,.66,.80,.92,1.0]; W=prof(u,T,[.066,.092,.106,.100,.076,.060,.058,.068,.058]); F=prof(u,T,[.050,.062,.066,.062,.052,.044,.040,.042,.034]); B=prof(u,T,[.080,.112,.132,.130,.104,.072,.054,.050,.040]); m=np.where(v>0,F,B); r=((ax/W)**2.5+(A(v)/m)**2.3)**(1/2.4); h=(r-1)*np.minimum(W,m)*.92; h=smax(h,smax((u-1.0)*HL,(-.06-u)*HL,.02),.055)
    e=EYE; h=smax(h,-ell(ax,y,z,hw(.47,.040,.098),(.030,.05,.05)),.05); h=smin(h,cap(ax,y,z,hw(.24,.035,.088),hw(.36,.040,.088),.022,.018),.035); h=smin(h,cap(ax,y,z,hw(.42,-.022,.080),hw(.62,-.016,.056),.016,.010),.035); h=smin(h,ell(ax,y,z,hw(.30,-.080,.058),(.042,.055,.055)),.05)
    h=smin(h,np.sqrt((ax-e[0])**2+(y-e[1])**2+(z-e[2])**2)-.0330,.022); o=hw(.296,.016,.127); o2=hw(.378,.008,.125); h=smax(h,-cap(ax,y,z,o,o2,.0215,.0190),.006)
    n=hw(.965,.018,.034); n2=hw(.915,.034,.052); h=smin(h,cap(ax,y,z,n,n2,.026,.020),.03); h=smax(h,-cap(ax,y,z,hw(1.005,.020,.030),hw(.93,.040,.050),.0125,.0065),.012); h=smin(h,ell(x,y,z,hw(.965,-.010,0),(.050,.030,.034)),.03)
    mo=np.maximum(A(v+.020+.10*(1.0-u)*.35)-.0028,(.70-u)*HL); h=smax(h,-smax(mo,-(h+.012),.004),.006); h=smin(h,ell(x,y,z,hw(.93,-.046,0),(.036,.024,.034)),.02)
    d=smin(d,h,.055)
    # ears: long leaves, cupped, hanging out and down
    E0,E1=np.array(hw(.09,-.038,.092)),np.array([.292,1.392,.968]); ea=(E1-E0)/np.linalg.norm(E1-E0); L=np.linalg.norm(E1-E0); en=np.array([.25,.30,.92]); en-=ea*(en@ea); en/=np.linalg.norm(en); eb=np.cross(ea,en); q=np.stack([ax-E0[0],y-E0[1],z-E0[2]],-1); s=q@ea/L; bb=q@eb; nn=q@en; wid=prof(s,[-.1,0,.22,.5,.8,1.0],[.020,.026,.046,.052,.034,.004]); ear=smax(np.maximum(A(bb)-wid,(s-1.0)*L)*.8,A(nn+.012-bb*bb*9*np.clip(s*4,0,1))-.0055,.008); ear=smax(ear,-s*L-.01,.01); d=smin(d,ear,.022)
    # legs
    f=chain(ax,y,z,[(.135,.86,.445),FL[1],FL[2],FL[3]],[.078,.043,.034,.036],.02); f=smin(f,ell(ax,y,z,(.132,.465,.496),(.045,.060,.046)),.03); f=smin(f,cap(ax,y,z,(.132,.42,.462),(.130,.18,.442),.017,.019),.022); f=smin(f,ell(ax,y,z,(.130,.165,.468),(.040,.036,.043)),.02); f=smin(f,cap(ax,y,z,(.150,.80,.42),(.140,.60,.455),.050,.030),.05)
    g=chain(ax,y,z,[(.165,.82,-.47),HLg[2],HLg[3],HLg[4]],[.088,.041,.035,.037],.02); g=smin(g,cap(ax,y,z,(.140,.80,-.705),(.122,.560,-.792),.036,.020),.05); g=smin(g,ell(ax,y,z,(.126,.520,-.752),(.038,.066,.046)),.03); g=smin(g,cap(ax,y,z,(.122,.552,-.790),(.126,.19,-.728),.019,.018),.025); g=smin(g,ell(ax,y,z,(.126,.165,-.700),(.040,.036,.044)),.02)
    for zz in(.424,-.744): f=smin(f,ell(A(ax-.128),y,z,(.021,.135,zz),(.011,.018,.012)),.008)
    d=smin(d,f,.05); d=smin(d,g,.05)
    ud=ell(x,y,z,(0,.725,-.43),(.095,.085,.125)); ud=smin(ud,cap(ax,A(z+.425)+0*y,y,(.045,.040,.66),(.050,.045,.600),.017,.011),.02); d=smin(d,ud,.05)
    nv=smax(ell(x,y,z,(0,.625,.06),(.016,.055,.11)),-(1.0-y),.02); d=smin(d,nv,.05)
    d=smin(d,cap(x,y,z,(0,1.245,-.80),(0,1.10,-.872),.034,.024),.05); d=smin(d,cap(x,y,z,(0,1.10,-.872),(0,.56,-.862),.024,.012),.02); return d
def hornf(x,y,z):
    d=chain(x,y,z,HORN,[.034,.030,.023,.0145,.0035],.03); return d+.0011*np.sin(y*330)*np.clip((1.74-y)*8,0,1)
def hooff(x,y,z):
    r=1e9
    for X,zz in((.130,.530),(.126,-.638)):
        for s in(-1,1):
            c=X+s*.0225; q=smax(ell(x,y,z,(c,.004,zz-.012),(.0235,.104,.075)),-y,.006); q=smax(q,y-.088-(z-zz)*-.25,.012); q=smax(q,-(x-X)*s+.0035,.004); r=np.minimum(r,q)
    return r+.0005*np.sin(y*420)
def tail(x,y,z):
    a=np.arctan2(x,z+.862); r=prof(y,[.12,.20,.34,.48,.58,.63],[.004,.030,.042,.034,.018,.008]); d=(hyp(x,z+.862+.02*np.sin((y-.6)*5))-r*(1+.16*np.sin(a*9+y*14)+.10*np.sin(a*17-y*23)))*.7; return smax(d,smax(y-.63,.12-y,.01),.01)
def rope(x,y,z):
    c=np.array([0,1.17,.70]); n=np.array([0,.62,.78]); n/=np.linalg.norm(n); q=np.stack(np.broadcast_arrays(x,y-c[1],z-c[2]),-1); h=q@n; e2=np.array([0,n[2],-n[1]]); a,b=q[...,0],q@e2; th=np.arctan2(b,a); R=1/np.sqrt((np.cos(th)/.150)**2+(np.sin(th)/np.where(b>0,.225,.275))**2); d=np.hypot(hyp(a,b)-R,h)-.0095; return d+.002*np.sin(th*60+np.arctan2(h,hyp(a,b)-R)*2)
BELL=np.array([0,.935,.898])
def bell(x,y,z):
    r=prof(y,[.862,.872,.90,.925,.945,.952],[.043,.040,.031,.027,.018,.004]); d=smax((hyp(x,z-BELL[2])-r)*.8,smax(y-.952,.862-y,.004),.006); d=smax(d,-smax((hyp(x,z-BELL[2])-r+.005)*.8,y-.94,.004),.002); return np.minimum(d,ell(x,y,z,(0,.862,BELL[2]),(.010,.012,.010)))
def eyef(x,y,z): return np.sqrt((x-EYE[0])**2+(y-EYE[1])**2+(z-EYE[2])**2)-.0262
# bones: name, parent, joint
def legs(S,s): return [('F1'+S,'chest',FL[0]),('F2'+S,'F1'+S,FL[1]),('F3'+S,'F2'+S,FL[2]),('H1'+S,'body',HLg[0]),('H2'+S,'H1'+S,HLg[1]),('H3'+S,'H2'+S,HLg[2]),('H4'+S,'H3'+S,HLg[3])]
BN=[('body',None,(0,1.05,-.30)),('chest','body',(0,1.02,.18)),('neck','chest',(0,1.20,.56)),('head','neck',(0,1.475,.95)),('jaw','head',tuple(hw(.22,-.055,0))),('earL','head',tuple(hw(.09,-.038,.092))),('earR','head',tuple(hw(.09,-.038,.092)*[-1,1,1])),('t1','body',(0,1.235,-.82)),('t2','t1',(0,1.03,-.872)),('t3','t2',(0,.80,-.866)),('t4','t3',(0,.585,-.862))]
for S,s in(('L',1),('R',-1)): BN+=[(n,p,(j[0]*s,j[1],j[2])) for n,p,j in legs(S,s)]
NM=[b[0] for b in BN]
def seg():
    J={n:np.array(j) for n,_,j in BN}; O=[('body',(0,1.02,-.66),(0,.98,-.02),.24),('chest',(0,.98,.14),(0,1.02,.46),.225),('neck',(0,1.16,.68),(0,1.40,.92),.115),('head',P0,P1,.085),('t1',J['t1'],J['t2'],.026),('t2',J['t2'],J['t3'],.02),('t3',J['t3'],J['t4'],.016),('t4',J['t4'],(0,.15,-.862),.03)]
    for S,s in(('L',1),('R',-1)):
        m=lambda p:np.array(p)*[s,1,1]; O+=[('F1'+S,m((.15,1.0,.42)),m(FL[1]),.060),('F2'+S,m(FL[1]),m(FL[2]),.036),('F3'+S,m(FL[2]),m((.13,.02,.54)),.038),('H1'+S,m((.16,.98,-.54)),m((.17,.84,-.45)),.105),('H2'+S,m((.17,.80,-.46)),m(HLg[2]),.060),('H3'+S,m(HLg[2]),m(HLg[3]),.036),('H4'+S,m(HLg[3]),m((.126,.02,-.63)),.038)]
    return O
def weigh(V,T):
    x,y,z=V.T; D=np.full((len(V),len(BN)),9.)
    for n,a,b,r in seg():
        d=cap(x,y,z,a,b,r)
        if n[-1] in 'LR' and n[0] in 'FH': d=d+np.clip(-(x if n[-1]=='L' else -x)+.03,0,1)*3
        if n[0]=='t': d=d+np.where((z>-.835)&(y>.7),.25,0)+np.where(z>-.80,1,0)
        D[:,NM.index(n)]=d
    W=np.exp(-(D-D.min(1,keepdims=True))/.020); W/=W.sum(1,keepdims=True)
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); c=np.bincount(e[:,0],minlength=len(V))[:,None]+1e-9
    for _ in range(14):
        S=np.stack([np.bincount(e[:,0],W[e[:,1],k],len(V)) for k in range(W.shape[1])],1)/c; W=.5*W+.5*S
    u,v=hc(x,y,z); hd=W[:,3].copy(); j=np.clip((-.024-.035*(1-u)-v)/.012,0,1)*np.clip((u-.36)/.22,0,1)*(z>1.02); W[:,3]=hd*(1-j); W[:,4]+=hd*j
    for i,s in((5,1),(6,-1)): a,b=np.array(hw(.09,-.038,.092))*[s,1,1],np.array([.292*s,1.392,.968]); t=np.clip(((V-a)@(b-a))/((b-a)@(b-a)),0,1); near=np.linalg.norm(V-(a+(b-a)*t[:,None]),axis=1); k=np.clip((x*s-.100)/.030,0,1)*np.clip((.075-near)/.02,0,1); W*=(1-k)[:,None]; W[:,i]+=k
    return W/W.sum(1,keepdims=True)
def ao(V,N):
    o=np.zeros(len(V)); w=0
    for d in(.012,.03,.07,.15): q=V+N*d; o+=np.clip(bd(*q.T)/d,0,1)*.5; w+=.5
    return o/w
def paint(V,N): # dark points, bare skin, shade
    x,y,z=V.T; ax=A(x); u,v=hc(x,y,z); hd=np.clip((z-.98)/.05,0,1); g=lambda d,s:np.exp(-(d/s)**2); ed=np.linalg.norm(V*[0,1,1]+np.stack([ax,0*y,0*z],1)-EYE,axis=1)
    dk=hd*np.clip((u-.80)/.10,0,1)*.9+hd*g(ed,.042)*.85+hd*g(u-.60,.16)*np.clip(v*18,0,1)*.28; dk+=g(y-.47,.065)*np.clip((z-.47)*22,0,1)*.45+np.clip((.26-y)/.10,0,1)*.45*(A(z-.1)>.2); dk+=.42*g(np.hypot(y-1.45,(z-.34)*.7),.12)+.30*g(z-.46,.16)*np.clip((y-.7)*4,0,1)+.22*g(z+.62,.2)*np.clip(.95-y,0,1)*2
    E=np.array(hw(.09,-.038,.092)); er=np.clip((ax-.115)/.03,0,1)*(z>.85)*(y>1.30); dk+=er*np.clip((ax-.24)/.05,0,1)*.6; sk=er*np.clip(N[:,2]*1.6,0,1)*.45; sk=np.maximum(sk,g(np.linalg.norm(V-[0,.69,-.43],axis=1),.10)*(y<.74)*.9); nose=hd*np.clip((u-.885)/.035,0,1)*np.clip((v+.030)/.02,0,1); sk=np.maximum(sk,hd*np.clip((.040-ed)/.006,0,1)*.32); dk=np.maximum(dk,nose); sk=np.maximum(sk,nose)
    return np.clip(dk,0,1),np.clip(sk,0,1),nose
def part(a):
    n,h,tr,lod=a; q=dict(bd=(bd,(-.34,-.0,-.93),(.34,1.62,1.47)),horn=(hornf,(.01,1.50,.92),(.23,1.90,1.09)),hoof=(hooff,(.07,-.01,-.74),(.19,.11,.64)),tail=(tail,(-.06,.10,-.94),(.06,.65,-.79)),rope=(rope,(-.18,.86,.40),(.18,1.40,1.0)),bell=(bell,(-.055,.845,.84),(.055,.96,.96)),eye=(eyef,EYE-.03,EYE+.03))[n]
    f=q[0]
    if n=='hoof': # two short boxes instead of one long one
        P=[mesh(f,(.07,-.004,z0),(.19,.105,z1),h,tr//2) for z0,z1 in((.44,.64),(-.73,-.53))]; V=np.concatenate([P[0][0],P[1][0]]); T=np.concatenate([P[0][1],P[1][1]+len(P[0][0])]); N=np.concatenate([P[0][2],P[1][2]])
    else: V,T,N,_=mesh(f,*[np.maximum(q[1],-9),q[2]],h,tr)
    return n,lod,V,T,N
def main(out):
    os.makedirs(out,exist_ok=True); L=[('bd',.0085,46000,0),('horn',.005,1400,0),('hoof',.005,1800,0),('tail',.005,2600,0),('rope',.004,2600,0),('bell',.003,1300,0),('eye',.004,500,0),('bd',.017,6500,1),('horn',.008,240,1),('hoof',.008,360,1),('tail',.008,300,1),('rope',.008,300,1),('eye',.008,60,1)]
    with ProcessPoolExecutor(5) as ex: R=list(ex.map(part,L))
    meta={'bones':[[n,NM.index(p) if p else -1,[round(float(v),4) for v in j]] for n,p,j in BN],'eye':[round(float(v),4) for v in EYE],'n':[]}
    for lod in(0,1):
        VV,NN,CC,II,WW,TT=[],[],[],[],[],[]; o=0
        for n,l,V,T,N in R:
            if l!=lod: continue
            for s in((1,-1) if n in('horn','hoof','eye') else (1,)):
                v=V*[s,1,1]; nn=N*[s,1,1]; t=T if s>0 else T[:,::-1]; m=len(v); C=np.zeros((m,4))
                if n=='bd': W=weigh(v,t); dk,sk,no=paint(v,nn); C[:,0]=dk; C[:,1]=sk; C[:,2]=ao(v,nn); C[:,3]=0
                else:
                    W=np.zeros((m,len(BN))); C[:,2]=1; k=dict(horn=1,hoof=2,eye=3,tail=5,rope=6,bell=7)[n]; C[:,3]=k/255.
                    if n in('horn','eye'): W[:,3]=1; C[:,0]=np.clip((v[:,1]-1.70)/.16,0,1) if n=='horn' else 0
                    elif n=='tail': W[:,NM.index('t4')]=1
                    elif n=='hoof': S='L' if s>0 else 'R'; F=v[:,2]>0; W[F,NM.index('F3'+S)]=1; W[~F,NM.index('H4'+S)]=1
                    else: k=np.clip((v[:,2]-.60)/.2,0,1) if n=='rope' else np.ones(m)*.8; W[:,2]=k; W[:,1]=1-k
                VV.append(v); NN.append(nn); CC.append(C); WW.append(W); TT.append(t+o); o+=m
        V,N,C,W,T=map(np.concatenate,(VV,NN,CC,WW,TT)); ix=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,ix,1); w/=w.sum(1,keepdims=True); wb=np.round(w*255).astype(int); wb[:,0]+=255-wb.sum(1)
        D=np.zeros(len(V),dtype=[('p','<f4',3),('n','i1',4),('c','u1',4),('i','u1',4),('w','u1',4)]); D['p']=V; D['n'][:,:3]=np.clip(N*127,-127,127); D['c']=np.clip(np.round(C*255),0,255); D['i']=ix; D['w']=wb
        ix=T.astype('<u4' if len(V)>65535 else '<u2'); open(f'{out}/cow{lod}.bin','wb').write(D.tobytes()+ix.tobytes()); meta['n'].append([len(V),int(ix.size)]); print(lod,len(V),ix.size//3)
    json.dump(meta,open(f'{out}/cow.json','w'))
if __name__=='__main__': main(sys.argv[1])
