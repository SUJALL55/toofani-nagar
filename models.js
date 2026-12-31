// Toofan Nagar: sculpted vehicles and skinned people, drawn as instances.
const LIN = 'vec3 lin(vec3 c){return pow(c,vec3(2.2));}\n';
function unpackCar(n, lod) { // 28 bytes a vertex: position, normal, uv, colour, surface
  const [nv, ni] = ASSETS.cars[n][lod], b = ASSETS.bin[n + lod], D = new DataView(b), U8 = new Uint8Array(b), I8 = new Int8Array(b), p = new Float32Array(nv * 3), nn = new Int8Array(nv * 4), u = new Uint16Array(nv * 2), c = new Uint8Array(nv * 4), s = new Uint8Array(nv * 4);
  for (let i = 0, o = 0; i < nv; i++, o += 28) { for (let k = 0; k < 3; k++) p[i * 3 + k] = D.getFloat32(o + k * 4, true); for (let k = 0; k < 4; k++) { nn[i * 4 + k] = I8[o + 12 + k]; c[i * 4 + k] = U8[o + 20 + k]; s[i * 4 + k] = U8[o + 24 + k]; } u[i * 2] = D.getUint16(o + 16, true); u[i * 2 + 1] = D.getUint16(o + 18, true); }
  const g = new THREE.BufferGeometry(), A = (k, a, n, z) => g.setAttribute(k, new THREE.BufferAttribute(a, n, z)); A('position', p, 3); A('normal', nn, 4, true); A('uv', u, 2, true); A('col', c, 4, true); A('srf', s, 4, true); g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(b, nv * 28, ni) : new Uint16Array(b, nv * 28, ni), 1)); return g;
}
const CABIN_GLSL = `uniform vec4 cabA,cabB;uniform vec3 skyT,skyB,sunC;varying vec3 vOP,vRO;varying float vOcc;
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cp(vec3 p,vec3 a,vec3 b,float r){vec3 e=b-a,w=p-a;return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.))-r;}
vec2 mn(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 cabin(vec3 p){ // seats, dash, wheel and, when someone is driving, the driver
  float sx=min(.40,cabA.x*.52),fy=cabA.y;vec3 q=vec3(abs(p.x)-sx,p.y-fy,p.z-cabB.z);float lean=q.z+.20+.24*(q.y-.3);
  vec2 d=vec2(min(min(bx(q-vec3(0.,.24,.04),vec3(.235,.10,.25),.07),bx(vec3(q.x,q.y-.60,lean),vec3(.225,.33,.065),.06)),bx(vec3(q.x,q.y-1.01,lean),vec3(.125,.085,.045),.04)),1.);
  float rz=cabB.w<-8.?1e3:p.z-cabB.w;if(cabB.w<-2.2){rz=p.z-cabB.z+1.35;rz=rz>.45?rz:mod(rz+.425,.85)-.425;}
  vec3 r=vec3(max(abs(p.x)-cabA.x+.10,0.),p.y-fy,rz);float rl=r.z+.20+.2*(r.y-.3);d=mn(d,vec2(min(bx(r-vec3(0.,.24,.04),vec3(.02,.11,.25),.05),bx(vec3(r.x,r.y-.58,rl),vec3(.02,.30,.07),.05)),1.));
  d=mn(d,vec2(bx(p-vec3(0.,cabA.w-.17,cabB.x-.10),vec3(cabA.x,.13,.30),.07),2.));
  vec3 w=p-vec3(-sx,fy+.62,cabB.z+.50);w.yz=mat2(.90,-.43,.43,.90)*w.yz;d=mn(d,vec2(length(vec2(length(w.xy)-.175,w.z))-.016,3.));d=mn(d,vec2(max(length(w.xy)-.05,abs(w.z)-.02),3.));
  if(vOcc>.5){vec3 o=p-vec3(-sx,fy,cabB.z-.05);d=mn(d,vec2(min(cp(o,vec3(0.,.36,-.02),vec3(0.,.70,-.09),.150),cp(vec3(abs(o.x),o.yz),vec3(.10,.76,-.09),vec3(.17,.73,-.08),.075)),4.));d=mn(d,vec2(cp(vec3(abs(o.x),o.yz),vec3(.21,.70,-.06),vec3(.23,.47,.10),.048),4.));d=mn(d,vec2(cp(vec3(abs(o.x),o.yz),vec3(.23,.47,.10),vec3(.13,.66,.50),.038),5.));
    vec3 h=o-vec3(0.,1.005,-.03);d=mn(d,vec2(min(length(h/vec3(.078,.108,.095))*.085-.085,cp(o,vec3(0.,.80,-.07),vec3(0.,.92,-.04),.052)),5.));d=mn(d,vec2(max(length((h-vec3(0.,.018,-.014))/vec3(.088,.108,.102))*.092-.092,-(h.y-.022+h.z*.55)),6.));}
  return d;}
vec3 inside(vec3 ro,vec3 rd,vec3 paint){
  vec3 c=vec3(0.,(cabA.y+cabA.z)*.5,(cabB.x+.35+cabB.y)*.5),h=vec3(cabA.x+.04,(cabA.z-cabA.y)*.5,(cabB.x+.35-cabB.y)*.5),e=(sign(rd)*h-(ro-c))/rd;float tx=max(.02,min(e.x,min(e.y,e.z))),t=.03;vec2 d=vec2(1.);
  for(int i=0;i<26;i++){d=cabin(ro+rd*t);if(d.x<.004||t>tx)break;t+=max(d.x,.008);}
  vec3 lit=(skyT*.35+skyB*.65)*.30+sunC*.035;
  if(t<tx){vec3 p=ro+rd*t;vec2 k=vec2(.006,0.);vec3 n=normalize(vec3(cabin(p+k.xyy).x,cabin(p+k.yxy).x,cabin(p+k.yyx).x)-d.x+vec3(1e-5,2e-5,1e-5));float up=.42+.38*n.y+.20*abs(n.x);vec3 b=vec3(.035,.033,.034);
    if(d.y<1.5)b=mix(vec3(.055,.050,.046),vec3(.09,.078,.064),smoothstep(-.1,.1,sin(p.x*60.))*.25);else if(d.y<2.5)b=vec3(.020);else if(d.y<3.5)b=vec3(.014);else if(d.y<4.5)b=mix(vec3(.30,.32,.34),vec3(.16,.09,.06),fract(paint.g*7.3+paint.b*3.1));else if(d.y<5.5)b=vec3(.20,.098,.058);else b=vec3(.011,.009,.008);
    return b*lit*up*2.4*smoothstep(cabA.y-.1,cabA.w+.35,p.y+.25);}
  vec3 p=ro+rd*tx;float pil=smoothstep(.05,.03,abs(p.z-cabB.z+.28));if(p.y>cabA.w+.03&&p.y<cabA.z-.07&&pil<.5){vec3 s=mix(skyB,skyT,smoothstep(.0,.6,rd.y))*.62;return rd.y<-.03?vec3(.085,.080,.074)*(skyB*.8+sunC*.25):s;}
  return (p.y>cabA.z-.09?vec3(.20,.19,.17):vec3(.035))*lit*1.1;}
`, LAMP_GLSL = `else if(fl==2.&&vC.a<.985){ // a lamp unit behind clear plastic: reflector bowls, bulbs and light bars in a dark housing
        float as=vC.a*1.02;vec2 m=vec2(as,1.-as);m/=min(m.x,m.y);vec2 p=(vU*2.-1.)*m,vd=normalize(vOP-vRO).xy;float b=min(m.x-abs(p.x),m.y-abs(p.y));
        if(bs.g>.5){vec2 q=p+vd*.32;float two=step(1.35,m.x),cx=m.x*.44*two;q.x=mix(q.x,abs(q.x)-cx,two);float r=length(q)/.80,an=atan(q.y,q.x);bs=vec3(.030);rr=.30;mm=.5;
          if(r<1.){float rib=.5+.5*cos(an*30.);bs=vec3(.62,.64,.66)*mix(.35,1.,smoothstep(.45,1.,r))*(.72+.28*rib);rr=.16;mm=1.;if(r<.46){float s=smoothstep(.46,.0,r);bs=mix(vec3(.10,.11,.12),vec3(.75,.80,.86),smoothstep(.30,.12,length(q/.80-vec2(-.14,.16))));rr=.05;mm=.35;totalEmissiveRadiance+=vec3(1.,.93,.80)*lamps*9.*s;}totalEmissiveRadiance+=vec3(1.,.90,.72)*lamps*1.4*(1.-r);if(r>.93){bs=vec3(.75);rr=.12;}}
          float bar=two*smoothstep(.05,.08,b)*smoothstep(.20,.17,b)*step(p.y,.2);bs=mix(bs,vec3(.30),bar);mm*=1.-bar;totalEmissiveRadiance+=vec3(.9,.95,1.)*bar*(.35+2.5*lamps);if(b<.045){bs=vec3(.02);mm=0.;}}
        else{vec2 q=(p+vd*.18)*5.5,g=fract(q)-.5;float dt=smoothstep(.42,.10,length(g)),tall=step(1.3,m.y),band=p.y/m.y;vec3 c=vec3(.23,.004,.003);float w=tall*step(-.62,band)*step(band,-.24),am=tall*step(-.24,band)*step(band,.10);c=mix(c,vec3(.52),w);c=mix(c,vec3(.50,.16,.008),am);bs=c*(.45+.95*dt);rr=.10;float ln=smoothstep(.03,.0,abs(abs(band+.24)-0.))*tall;bs*=1.-.7*ln;if(b<.07)bs*=.22;totalEmissiveRadiance+=c*(.10+dt*3.2*lamps)*(1.-w)*(1.-am);}}`;
const LAMPS = { value: 0 }, CABSUN = { value: new THREE.Color() };
// inside of each cabin: half width, floor, roof, window line, front, back, front seats, rear seats (-9 none, below -2.2 rows)
const CABIN = { hatch: [.70, .30, 1.44, .98, .78, -1.42, .05, -.82], taxi: [.74, .33, 1.46, .99, .84, -1.30, .18, -.66], suv: [.86, .52, 1.78, 1.2, .92, -1.98, .28, -.70], jeep: [.76, .56, 1.76, 1.17, .52, -1.72, .02, -.86], truck: [1.06, 1.18, 2.68, 1.82, 3.02, 1.55, 2.30, -9], bus: [1.16, .95, 2.98, 1.58, 3.90, -4.1, 3.05, -3] };
function carMat(n) {
  const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .05, roughness: .4, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.15 }), A = ASSETS.tex[n + '_a'] || ASSETS.tex.hatch_a, B = ASSETS.tex[n + '_b'] || ASSETS.tex.hatch_b;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { skA: { value: A }, skB: { value: B }, cabA: { value: new THREE.Vector4(...(CABIN[n] || CABIN.hatch).slice(0, 4)) }, cabB: { value: new THREE.Vector4(...(CABIN[n] || CABIN.hatch).slice(4)) }, skyT: skyU.top, skyB: skyU.bot, sunC: CABSUN, night: NIGHT, lamps: LAMPS, wet: WET });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 col,srf;attribute vec3 tint;varying vec4 vC,vS;varying vec3 vT,vOP,vRO;varying vec2 vU;varying float vOcc;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvC=col;vS=srf;vOcc=step(1.5,tint.r);vT=tint-vec3(2.*vOcc,0.,0.);vU=uv;vOP=position;mat4 oM=modelMatrix;
#ifdef USE_INSTANCING
oM=oM*instanceMatrix;
#endif
vRO=(inverse(oM)*vec4(cameraPosition,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC,vS;varying vec3 vT;varying vec2 vU;uniform sampler2D skA,skB;uniform float night,lamps,wet;\n' + LIN + CABIN_GLSL)
      .replace('#include <color_fragment>', `float glz=0.,fl=floor(vS.z*255.+.5),rr=vS.x,mm=vS.y,hh=.6,pnt=fl==3.?1.:0.;vec3 bs=lin(vC.rgb);
        if(fl==1.){vec4 a=texture2D(skA,vU);vec3 b=texture2D(skB,vU).rgb;bs=mix(vT,lin(a.rgb),a.a);rr=b.r;mm=b.g;hh=b.b;pnt=(1.-a.a)*(1.-smoothstep(.45,.7,rr));glz=smoothstep(.8,.97,a.a)*smoothstep(.034,.016,abs(hh-.3725))*step(rr,.3)*(1.-smoothstep(.14,.22,a.g));}else if(fl>2.5)bs=vT*mix(vec3(1.),bs,step(3.5,fl));
        rr=mix(rr,min(rr,.22),wet*.7);mm=mix(mm,max(mm,.32),pnt);if(glz>.02){float dc=length(vViewPosition);vec3 g=dc<60.?inside(vOP,normalize(vOP-vRO),vT):vec3(.05)*(skyB+sunC*.1);totalEmissiveRadiance+=g*vec3(.74,.80,.78)*glz;bs*=1.-glz;rr=mix(rr,.03,glz);mm*=1.-glz;pnt*=1.-glz;}
        if(false){}${LAMP_GLSL}
        diffuseColor.rgb=bs;if(fl==2.&&vC.a>=.985)totalEmissiveRadiance+=bs*(.12+lamps*(bs.g>.5?5.:2.6));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rr,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mm;')
      .replace('#include <normal_fragment_maps>', 'if(fl==1.&&glz<.5){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),q1=cross(sy,normal),q2=cross(normal,sx);float dt=dot(sx,q1),d1=clamp(dFdx(hh),-.25,.25)*.007,d2=clamp(dFdy(hh),-.25,.25)*.007;normal=normalize(abs(dt)*normal-sign(dt)*(d1*q1+d2*q2)*(1.-smoothstep(12.,30.,length(vViewPosition))));}')
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n{float ff=pnt*(1.-smoothstep(2.5,8.,length(vViewPosition)));if(ff>.02){vec2 c=floor(vU*1700.);normal=normalize(normal+(fract(sin(vec3(dot(c,vec2(12.9,78.2)),dot(c,vec2(39.3,11.1)),dot(c,vec2(73.1,52.2))))*43758.5)-.5)*.085*ff);}}')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=1.-clamp(max(pnt*.55*(1.-smoothstep(.2,.55,rr)),max(glz*.6,mm*(1.-rr)*.7)),0.,.9);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=(fl==1.||fl==3.)?1.-smoothstep(.42,.75,rr):fl==2.?1.:0.;');
  }; m.customProgramCacheKey = () => 'car'; return m;
}
const CARMAT = {}, CARGEO = {}; for (const n in ASSETS.cars) { CARGEO[n] = [unpackCar(n, 0), ASSETS.cars[n][1] ? unpackCar(n, 1) : null, ASSETS.bin[n + 2] ? unpackCar(n, 2) : null]; if (CARS_SKIN(n)) CARMAT[n] = carMat(n); } function CARS_SKIN(n) { return !!ASSETS.tex[n + '_a']; } CARMAT.base = carMat('hatch');

// ---------- people ----------
const BONES = ['pelvis', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'], PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 0, 10, 11, 4, 6, 13, 14], NB = 17, ROWS = 256, BW = NB * 3 + 2;
function unpackPerson(n, lod) { // 32 bytes a vertex: position, normal, uv, colour, surface, bones, weights
  const [nv, ni] = ASSETS.people[n][lod], b = ASSETS.bin[n + lod], S = new Int16Array(b, 0, nv * 16), I8 = new Int8Array(b), U8 = new Uint8Array(b), U16 = new Uint16Array(b, 0, nv * 16), p = new Int16Array(nv * 4), u = new Uint16Array(nv * 2), at = [0, 1, 2, 3, 4].map(() => new Uint8Array(nv * 4)), nn = new Int8Array(nv * 4);
  for (let i = 0; i < nv; i++) { for (let k = 0; k < 4; k++) { p[i * 4 + k] = S[i * 16 + k]; nn[i * 4 + k] = I8[i * 32 + 8 + k]; for (let q = 0; q < 4; q++) at[q][i * 4 + k] = U8[i * 32 + 16 + q * 4 + k]; } u[i * 2] = U16[i * 16 + 6]; u[i * 2 + 1] = U16[i * 16 + 7]; }
  const g = new THREE.InstancedBufferGeometry(), A = (k, a, n, z) => g.setAttribute(k, new THREE.BufferAttribute(a, n, z)); A('position', p, 4); A('normal', nn, 4, true); A('uv', u, 2, true); A('col', at[0], 4, true); A('srf', at[1], 4, false); A('bi', at[2], 4, false); A('bw', at[3], 4, true); g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(b, nv * 32, ni) : new Uint16Array(b, nv * 32, ni), 1)); return g;
}
const skinVert = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
  uniform sampler2D bones;attribute vec4 col,srf,bi,bw;attribute float row;varying vec4 vC;varying vec3 vK,vBP;varying vec2 vU,vBl,vFc;uniform float mouthY;
  mat4 bone(float b){ivec2 q=ivec2(int(b)*3,int(row));vec4 x=texelFetch(bones,q,0),y=texelFetch(bones,q+ivec2(1,0),0),z=texelFetch(bones,q+ivec2(2,0),0);return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.);}`)
  .replace('#include <beginnormal_vertex>', 'mat4 sk=bone(bi.x)*bw.x+bone(bi.y)*bw.y+bone(bi.z)*bw.z+bone(bi.w)*bw.w;vec3 objectNormal=normalize(mat3(sk)*normal);')
  .replace('#include <begin_vertex>', `vec3 pr=position.xyz/16000.;vBl=vec2(texelFetch(bones,ivec2(51,int(row)),0).a,texelFetch(bones,ivec2(52,int(row)),0).a);vFc=vec2(floor(vBl.y/4.)/15.,floor(vBl.x*.5)/15.);vBl=vec2(mod(vBl.x,2.),mod(vBl.y,4.));vBP=pr;vU=uv;vK=srf.xyz;vC=vec4(pow(col.rgb,vec3(2.2)),col.a);if(srf.z>.5)vC.rgb*=texelFetch(bones,ivec2(srf.z<1.5?51:52,int(row)),0).rgb;
  #ifndef HAS_SK
  mat4 sk=bone(bi.x)*bw.x+bone(bi.y)*bw.y+bone(bi.z)*bw.z+bone(bi.w)*bw.w;
  #endif
  if(vFc.y>.01&&pr.z>vBl.y*0.){float my=mouthY,dy=my-pr.y,j=vFc.y*smoothstep(-.0015,.004,dy)*(1.-smoothstep(.055,.085,dy))*smoothstep(-.01,.035,pr.z)*(1.-smoothstep(.030,.062,abs(pr.x)));pr.y-=j*.0095;pr.z-=j*.003;}
  vec3 transformed=(sk*vec4(pr,1.)).xyz;`); };
function bodyMat(n, B) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: .9 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { bones: B, skin: { value: ASSETS.tex[n] }, eye: { value: ASSETS.tex.eye }, mouthY: { value: ASSETS.people[n].mouth || 1.5 }, lidC: { value: new THREE.Vector3(...(ASSETS.people[n].lid || [130, 95, 70])).multiplyScalar(1 / 255) }, kitC: { value: ASSETS.tex.kit_c }, kitN: { value: ASSETS.tex.kit_n }, kitH: { value: ASSETS.tex.kit_h }, weave: { value: ASSETS.tex.cloth_n }, wet: WET }); skinVert(s); s.vertexShader = '#define HAS_SK\n' + s.vertexShader;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vC;varying vec3 vK,vBP;varying vec2 vU,vBl,vFc;uniform vec3 lidC;uniform float mouthY;uniform sampler2D skin,eye,weave,kitC,kitN,kitH;float skh=0.;uniform float wet;\n${LIN}
      float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `float kd=floor(vK.y+.5),rr=vK.x/255.,mm=0.,nz=1.-smoothstep(3.,14.,length(vViewPosition));vec3 bs=vC.rgb;vec2 st=vU*10.-2.;
        if(kd==0.){vec3 sk=texture2D(skin,vU).rgb;bs=lin(sk)*vC.rgb;skh=dot(sk,vec3(.33));rr=.47+.10*vn(vBP.xy*900.)*nz-.09*smoothstep(.03,.0,abs(vBP.x))*step(.5,nz);}
        if(kd==0.&&vFc.y>.01&&vBP.z>0.){float my=mouthY-vBP.y,in1=smoothstep(-.0024,-.0008,my)*(1.-smoothstep(.0022,.0042,my))*(1.-smoothstep(.019,.026,abs(vBP.x)))*smoothstep(.02,.22,vFc.y);bs=mix(bs,vec3(.020,.0045,.004),in1);rr=mix(rr,.35,in1);}
        if(kd==7.){bs*=lin(texture2D(kitC,vU).rgb);rr=.86;}
        else if(kd==8.){vec4 hr=texture2D(kitH,vU,-.7);if(hr.a<.42)discard;bs*=lin(hr.rgb)*2.6;skh=hr.r;rr=.44;}
        else if(kd==4.){bs=lin(texture2D(eye,vU).rgb)*.80*(1.-.55*smoothstep(.56,.74,vU.y))*(1.-.35*smoothstep(.26,.40,abs(vU.x-.5)));rr=.04;float ly=mix(.74,.30,vFc.x),cl=smoothstep(ly-.012,ly+.004,vU.y);bs=mix(bs,lin(lidC)*(.72+.28*smoothstep(ly,ly+.12,vU.y))*(1.-.75*smoothstep(ly+.03,ly,vU.y)*step(.05,vFc.x)),cl);rr=mix(rr,.52,cl);}
        else if(kd==2.){float n=vn(vec2(st.x*1500.,st.y*46.))*.62+vn(vec2(st.x*3300.,st.y*90.))*.38;if(n<vC.a*.78)discard;bs*=.55+.95*n;rr=.40+.2*n;}
        else if(kd==1.){vec3 a=abs(vBP);bs*=.93+.12*vn(vBP.xy*46.+vBP.z*31.);bs*=mix(1.,.90+.20*texture2D(weave,vBP.xy*9.+vBP.zz*7.).b,nz);rr=max(rr,.62);}
        else if(kd==5.){mm=1.;}
        else if(kd==6.){float lg=vn(vBP.xy*260.+vBP.z*190.);bs*=.75+.5*lg;rr=mix(.34,.62,lg);}
        rr=mix(rr,rr*.55,wet*.7);bs*=1.-wet*.22*step(.5,kd)*step(kd,1.5);
        if(vBl.x>.01&&kd!=4.&&vBP.z>-.02){float hy=vBP.y-vBl.y,nn=vn(vBP.xy*52.)*.6+vn(vBP.xy*140.+3.)*.4,fc=length(vec2(vBP.x*15.,(hy-.045)*11.)),run=vn(vec2(vBP.x*95.,hy*5.))*smoothstep(.07,.0,hy)*smoothstep(-.42*vBl.x-.04,-.02,hy)*smoothstep(.115,.03,abs(vBP.x)),ch=vn(vBP.xy*24.+9.)*smoothstep(-.42,-.12,hy)*step(hy,-.02)*smoothstep(.2,.05,abs(vBP.x));
          float bm=max(smoothstep(.05,.28,vBl.x*.80-fc*.62+(nn-.5)*1.15),max(smoothstep(.56,.68,run*(.62+.5*vBl.x)),smoothstep(.60,.70,ch*(.45+.62*vBl.x)+(nn-.5)*.16)));bs=mix(bs,vec3(.10,.003,.0015)*(.75+.5*nn),bm*.92);rr=mix(rr,.24,bm);}diffuseColor.rgb=bs;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rr,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mm;')
      .replace('#include <normal_fragment_maps>', `if((kd==1.||kd==0.||kd==6.)&&nz>.02){vec2 q=kd==1.?(texture2D(weave,vBP.xy*9.+vBP.zz*7.).rg*2.-1.)*.55:(vec2(vn(vBP.xy*1100.),vn(vBP.yx*1100.+7.))-.5)*.07;vec3 T=normalize(dFdx(-vViewPosition)),Bt=cross(normal,T);normal=normalize(normal+(T*q.x+Bt*q.y)*nz);}
      if((kd==0.||kd==8.)&&nz>.02){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),q1=cross(sy,normal),q2=cross(normal,sx);float dt=dot(sx,q1),k=kd==0.?.0038:.0035;normal=normalize(abs(dt)*normal-sign(dt)*(clamp(dFdx(skh),-.12,.12)*k*q1+clamp(dFdy(skh),-.12,.12)*k*q2)*nz);}
      if(kd==7.){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);vec3 S=q0*s1.y-q1*s0.y,T=q1*s0.x-q0*s1.x;float dt=max(dot(S,S),dot(T,T)),sg=sign(s0.x*s1.y-s1.x*s0.y);if(dt>0.){vec3 mn=texture2D(kitN,vU).xyz*2.-1.;float k=inversesqrt(dt)*sg;vec2 wv=(texture2D(weave,vBP.xy*9.+vBP.zz*7.).rg*2.-1.)*.30*nz;normal=normalize(S*k*(mn.x*1.5+wv.x)-T*k*(mn.y*1.5+wv.y)+normal*max(mn.z,.2));}}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {vec3 L=directionalLights[0].direction;float d=dot(normal,L),w=clamp((d+.42)/1.42,0.,1.)-clamp(d,0.,1.),e=1.-clamp(dot(normal,geometry.viewDir),0.,1.);
        if(kd==0.)reflectedLight.indirectDiffuse+=bs*vec3(.62,.17,.08)*directionalLights[0].color*w*.30;
        if(kd==1.||kd==7.)reflectedLight.indirectDiffuse+=(bs+.04)*e*e*e*(irradiance*.22+directionalLights[0].color*.03);
        if(kd==2.||kd==8.)reflectedLight.indirectSpecular+=vec3(.9,.75,.6)*directionalLights[0].color*pow(clamp(1.-abs(dot(normalize(vec3(0.,1.,0.)),normalize(L+geometry.viewDir))),0.,1.),18.)*.05*clamp(d+.3,0.,1.);}
        #endif`);
  }; m.customProgramCacheKey = () => 'body'; return m;
}
// The models carry one weight for the whole forearm. Find the wrist and knuckles from the shape of the hand, then share that weight out.
function addHands(H) {
  H.hinge = []; H.tip = []; const J = H.j, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  [4, 6].forEach((fa, i) => {
    const g = H.g[0], P = g.attributes.position, B = g.attributes.bi.array, W = g.attributes.bw.array, K = g.attributes.srf.array, E = new THREE.Vector3(...J[fa]), ax = E.clone().sub(new THREE.Vector3(...J[fa - 1])).normalize(), at = (A, n, v) => v.set(A.array[n * 4], A.array[n * 4 + 1], A.array[n * 4 + 2]).multiplyScalar(1 / 16000), v = new THREE.Vector3(), pts = [];
    const own = (B, W, n) => { let w = 0; for (let q = 0; q < 4; q++) if (B[n * 4 + q] === fa) w += W[n * 4 + q]; return w; };
    for (let n = 0; n < P.count; n++) if (K[n * 4 + 1] === 0 && own(B, W, n) > 225) { at(P, n, v); if (v.distanceTo(E) > .1) pts.push(v.clone()); }
    if (!pts.length) for (let n = 0; n < P.count; n++) if (own(B, W, n) > 225) pts.push(at(P, n, v).clone());
    let far = pts[0]; for (const q of pts) if (q.distanceTo(E) > far.distanceTo(E)) far = q; ax.copy(far).sub(E).normalize(); const tip = far.distanceTo(E), z = H.j[0][1] / .935, tw = tip - .172 * z, tk = tip - .084 * z, mid = (t, r) => { const c = new THREE.Vector3(); let n = 0; for (const q of pts) if (Math.abs(q.clone().sub(E).dot(ax) - t) < r) { c.add(q); n++; } return n ? c.multiplyScalar(1 / n) : ax.clone().multiplyScalar(t).add(E); };
    const wr = mid(tw, .014), kn = mid(tk, .010); let sxx = 0, sxz = 0, szz = 0; for (const q of pts) { const t = q.clone().sub(E).dot(ax); if (Math.abs(t - tk) < .012) { const x = q.x - kn.x, y = q.z - kn.z; sxx += x * x; sxz += x * y; szz += y * y; } }
    const an = .5 * Math.atan2(2 * sxz, sxx - szz), h = new THREE.Vector3(Math.cos(an), 0, Math.sin(an)); h.addScaledVector(ax, -h.dot(ax)).normalize(); if (h.z < 0) h.negate(); if (!i) h.negate(); // positive turns close the hand towards the body
    H.hinge[i] = h; J[13 + i] = wr.toArray(); J[15 + i] = kn.toArray(); H.tip[i] = far.clone().sub(kn);
    for (const g of H.g) { const P = g.attributes.position, B = g.attributes.bi.array, W = g.attributes.bw.array, give = (n, b, w) => { let k = 0; for (let q = 1; q < 4; q++) if (W[n * 4 + q] < W[n * 4 + k]) k = q; B[n * 4 + k] = b; W[n * 4 + k] = w; };
      for (let n = 0; n < P.count; n++) for (let q = 0; q < 4; q++) { const o = n * 4 + q; if (B[o] !== fa || !W[o]) continue; const t = at(P, n, v).sub(E).dot(ax), a = sm(tw - .022, tw + .024, t); if (a <= 0) continue; const f = sm(tk - .010, tk + .022, t), w = W[o]; if (a >= 1) { B[o] = f >= .5 ? 15 + i : 13 + i; const m = f >= .5 ? 1 - f : f; if (m > .02) { W[o] = Math.round(w * (1 - m)); give(n, f >= .5 ? 13 + i : 15 + i, w - W[o]); } } else { W[o] = Math.round(w * (1 - a)); give(n, 13 + i, w - W[o]); } break; } }
  });
}
const HUMAN = {}; for (const n in ASSETS.people) { HUMAN[n] = { g: [unpackPerson(n, 0), unpackPerson(n, 1)], j: BONES.map(b => ASSETS.people[n].j[b]), h: ASSETS.people[n].h }; addHands(HUMAN[n]); } BONES.push('hdL', 'hdR', 'fgL', 'fgR');
const _off = new THREE.Vector3();

// ---------- batches: one draw call for every copy of a shape ----------
const OWN = 31, own1 = m => { m.layers.set(OWN); return m; };
class Crowd {
  constructor(scene) { this.scene = scene; this.pools = new Map(); this.folk = {}; this.copies = 0; this.rows = 0; this.data = new Float32Array(BW * ROWS * 4); this.tex = new THREE.DataTexture(this.data, BW, ROWS, THREE.RGBAFormat, THREE.FloatType); this.tex.internalFormat = 'RGBA32F'; this.B = { value: this.tex }; this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); this.depth.onBeforeCompile = s => { s.uniforms.bones = this.B; s.uniforms.mouthY = { value: 1.5 }; skinVert(s); }; this.depth.customProgramCacheKey = () => 'bodydepth'; this.eye = new THREE.Vector3(); this.near = ASSETS.low ? 6 : ASSETS.small ? 11 : 15; this.carNear = ASSETS.low ? 17 : ASSETS.small ? 30 : 42; }
  begin(cam) { this.eye.copy(cam.position); for (const p of this.pools.values()) p.n = 0; for (const k in this.folk) this.folk[k].n = 0; this.copies = this.rows = 0; }
  add(o) {
    if (!o.visible) return; if (o.userData.person) this.person(o.userData.person);
    if (o.isMesh) { let g = o.geometry; const f = o.userData.far; if (f) { const d = this.eye.distanceTo(_off.setFromMatrixPosition(o.matrixWorld)); if (d > this.carNear) g = f; else if (d > 9 && o.userData.mid) g = o.userData.mid; } const k = g.id + '_' + o.material.id; let p = this.pools.get(k); if (!p) this.pools.set(k, p = { n: 0, cap: 0 }); if (p.n === p.cap) this.grow(p, o, g); o.matrixWorld.toArray(p.m.instanceMatrix.array, p.n * 16); const t = o.userData.tint; if (t) p.t.array.set([t.r + (o.userData.occ ? 2 : 0), t.g, t.b], p.n * 3); p.n++; this.copies++; }
    for (const c of o.children) this.add(c);
  }
  grow(p, o, g) { const old = p.m, ot = p.t; p.cap = p.cap ? p.cap * 2 : 4; const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); p.t = new THREE.InstancedBufferAttribute(new Float32Array(p.cap * 3).fill(1), 3); q.setAttribute('tint', p.t); p.m = new THREE.InstancedMesh(q, o.material, p.cap); p.m.castShadow = o.castShadow; p.m.receiveShadow = o.material !== MAT.glow; p.m.frustumCulled = false; p.m.matrixAutoUpdate = false; if (old) { p.m.instanceMatrix.array.set(old.instanceMatrix.array); p.t.array.set(ot.array); this.scene.remove(old); old.dispose(); } this.scene.add(p.m); }
  person(p) {
    if (this.rows >= ROWS) return; const r = this.rows++, H = HUMAN[p.look.a], d = this.data; let o = r * BW * 4;
    for (let b = 0; b < NB; b++) { const e = p.bones[b].matrixWorld.elements, j = H.j[b]; for (let i = 0; i < 3; i++) { d[o++] = e[i]; d[o++] = e[i + 4]; d[o++] = e[i + 8]; d[o++] = e[i + 12] - e[i] * j[0] - e[i + 4] * j[1] - e[i + 8] * j[2]; } }
    for (const c of [p.tA, p.tB]) { d[o++] = c.r; d[o++] = c.g; d[o++] = c.b; d[o++] = c === p.tA ? (p.blood || 0) * .98 + 2 * Math.round((p.jaw || 0) * 15) : H.j[2][1] + 4 * Math.round((p.lid || 0) * 15); }
    const e = p.g.matrixWorld.elements, far = !p.close && Math.hypot(e[12] - this.eye.x, e[13] + 1 - this.eye.y, e[14] - this.eye.z) > (H.g[0].index.count > 3e5 ? 5.5 : this.near), k = p.look.a + (far ? 1 : 0); let q = this.folk[k];
    if (!q) { const g = H.g[far ? 1 : 0], G = new THREE.InstancedBufferGeometry(); for (const a in g.attributes) G.setAttribute(a, g.attributes[a]); G.setIndex(g.index); const row = new THREE.InstancedBufferAttribute(new Float32Array(ROWS), 1); G.setAttribute('row', row); const m = new THREE.Mesh(G, H['m' + this.scene.id] || (H['m' + this.scene.id] = bodyMat(p.look.a, this.B))); m.customDepthMaterial = this.depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); q = this.folk[k] = { m, row, n: 0 }; }
    q.row.array[q.n++] = r; this.copies++;
  }
  end() { for (const p of this.pools.values()) { p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.m.instanceMatrix.updateRange.count = p.n * 16; p.m.instanceMatrix.needsUpdate = true; p.t.updateRange.count = p.n * 3; p.t.needsUpdate = true; } } for (const k in this.folk) { const q = this.folk[k]; q.m.geometry.instanceCount = q.n; q.m.visible = q.n > 0; q.row.needsUpdate = true; } if (this.rows) this.tex.needsUpdate = true; }
}
const Batch = new Crowd(scene);
