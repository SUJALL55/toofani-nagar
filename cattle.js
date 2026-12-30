// Toofan Nagar: the cows. One sculpted body on a 25-bone skeleton. Hooves stay planted while the body passes over them, legs bend
// at knee, hock and fetlock, and a standing cow chews, sniffs the road, flicks her ears and swats flies.
const cows = [], Cattle = (() => {
  const M = ASSETS.cow, NAME = M.bones.map(b => b[0]), AT = Object.fromEntries(M.bones.map(([n, , j]) => [n, j])), W0 = M.bones.map(b => b[2]);
  const geo = [0, 1].map(l => { const [nv, ni] = M.n[l], b = ASSETS.bin['cow' + l], D = new DataView(b), U = new Uint8Array(b), p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4);
    for (let i = 0, o = 0; i < nv; i++, o += 28) { for (let k = 0; k < 3; k++) p[i * 3 + k] = D.getFloat32(o + k * 4, true); for (let k = 0; k < 4; k++) { n[i * 4 + k] = D.getInt8(o + 12 + k); c[i * 4 + k] = U[o + 16 + k]; si[i * 4 + k] = U[o + 20 + k]; sw[i * 4 + k] = U[o + 24 + k]; } }
    const g = new THREE.BufferGeometry(), A = (k, a, z, q) => g.setAttribute(k, new THREE.BufferAttribute(a, z, q)); A('position', p, 3); A('normal', n, 4, true); A('col', c, 4, true); A('skinIndex', si, 4); A('skinWeight', sw, 4, true); g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(b, nv * 28, ni) : new Uint16Array(b, nv * 28, ni), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, .2), 1.7); return g; });
  // coats: hair, shaded parts, bare skin, how blotchy
  const COATS = [['#d8d2c6', '#4d4a48', '#6b5149', .10], ['#8a4a28', '#3a1d12', '#5a3a30', .55], ['#a9a39a', '#2f2d2d', '#4c403c', .16], ['#b98d62', '#5b3b27', '#7a574a', .22]], mats = [];
  function coat(k) {
    if (mats[k]) return mats[k]; const [a, d, s, bl] = COATS[k], m = new THREE.MeshStandardMaterial({ skinning: true, roughness: .8, envMapIntensity: .8 }), L = c => new THREE.Color(c).convertSRGBToLinear();
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, { hair: { value: L(a) }, dark: { value: L(d) }, bare: { value: L(s) }, blot: { value: bl }, wet: WET, eyeP: { value: new THREE.Vector3(...M.eye) } });
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 col;varying vec4 vC;varying vec3 vP,vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=col;vP=position;vN0=normal;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vC;varying vec3 vP,vN0;uniform vec3 hair,dark,bare,eyeP;uniform float blot,wet;float fh=0.;
        float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
        float n3(vec3 p){vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
        vec3 lie(vec3 p){vec3 t=mix(vec3(0.,-.38,-.92),vec3(0.,-1.,-.05),smoothstep(.80,.62,p.y));t=mix(t,vec3(0.,-.72,.70),smoothstep(.98,1.08,p.z)*step(1.05,p.y));t.y+=.5*(n3(p*5.)-.5);return normalize(t);}`)
        .replace('#include <color_fragment>', `float kd=floor(vC.a*255.+.5),nz=1.-smoothstep(2.5,11.,length(vViewPosition)),rr=.78;vec3 bs;
        {vec3 F=lie(vP),q=vP-F*dot(vP,F)*.955;float s1=n3(q*430.),s2=n3(q*950.+9.),cl=n3(vP*vec3(34.,26.,26.)),big=n3(vP*3.1+4.)*.6+n3(vP*7.3)*.4;fh=s1*.62+s2*.38;
          if(kd<.5){float ns=smoothstep(.40,.78,vC.r*vC.g),sp=blot*smoothstep(.50,.66,big+.10*cl),dk=clamp(vC.r+.10*(big-.5),0.,1.);bs=mix(hair,mix(hair,dark,.62),sp);bs=mix(bs,dark,dk*.88);bs*=mix(1.,.70+.60*fh,nz)*(.90+.20*cl);
            float dirt=smoothstep(.62,.05,vP.y)*.55+smoothstep(-.35,-.75,vP.z)*smoothstep(1.05,.7,vP.y)*.30;bs=mix(bs,vec3(.115,.082,.052),dirt*smoothstep(.30,.75,big*.6+cl*.5));
            float sk=smoothstep(.15,.7,vC.g);bs=mix(bs,bare*(.85+.3*cl),sk*.85);rr=mix(.80,.55,sk);fh=mix(fh,.5,sk*.7);
            if(ns>.01){float cr=n3(vP*230.)*.6+n3(vP*460.)*.4;bs=mix(bs,vec3(.020,.017,.016)*(.6+.8*cr),ns);rr=mix(rr,.24+.16*cr,ns);fh=mix(fh,cr*.45,ns);}}
          else if(kd==1.){bs=mix(vec3(.20,.165,.12),vec3(.022,.018,.016),vC.r)*(.75+.5*n3(vec3(atan(vP.x,vP.z)*30.,vP.y*150.,1.)));rr=.42;fh=.5;}
          else if(kd==2.){bs=vec3(.050,.038,.030)*(.7+.6*n3(vP*vec3(60.,260.,60.)));rr=.60;fh=.5;}
          else if(kd==3.){vec3 o=vP-vec3(sign(vP.x)*eyeP.x,eyeP.yz);float r=length(vec2(o.y*1.0,o.z)/.0262),pu=length(vec2(o.y*2.1+o.z*.3,o.z*.95)/.0262);bs=mix(vec3(.050,.020,.009),vec3(.010,.005,.003),smoothstep(.55,.85,r));bs=mix(vec3(.002),bs,smoothstep(.34,.44,pu));rr=.03;fh=.5;}
          else if(kd==5.){float st=n3(vec3(vP.x*620.,vP.y*20.,vP.z*620.));bs=dark*(.25+.9*st);rr=.55;fh=st;}
          else if(kd==6.){float st=.5+.5*sin(vP.y*420.+vP.x*520.);bs=mix(vec3(.30,.06,.035),vec3(.42,.27,.07),step(.5,fract(vP.y*9.+vP.x*4.)))*(.5+.6*st);rr=.9;fh=st;}
          else{bs=vec3(.46,.29,.10)*(.7+.4*cl);rr=.34;fh=.5;}}
        if(kd<.5||kd==5.){bs*=1.-.30*wet;rr=mix(rr,rr*.55,wet*.8);}diffuseColor.rgb=bs*mix(.42,1.,vC.b);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rr;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=kd==7.?.9:0.;')
        .replace('#include <normal_fragment_maps>', `if(nz>.02){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),q1=cross(sy,normal),q2=cross(normal,sx);float dt=dot(sx,q1);normal=normalize(abs(dt)*normal-sign(dt)*(clamp(dFdx(fh),-.3,.3)*q1+clamp(dFdy(fh),-.3,.3)*q2)*.0011*nz);}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        if(kd<.5||kd==5.){float e=1.-clamp(dot(normal,geometry.viewDir),0.,1.);reflectedLight.indirectDiffuse+=(bs+.03)*e*e*e*(irradiance*.30+directionalLights[0].color*.05);}
        #endif`);
    }; m.customProgramCacheKey = () => 'cattle'; return mats[k] = m;
  }
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function make(k) {
    const root = new THREE.Group(), B = M.bones.map(([, q, j], i) => { const b = new THREE.Bone(), o = q < 0 ? [0, 0, 0] : W0[q]; b.position.set(j[0] - o[0], j[1] - o[1], j[2] - o[2]); return b; }); M.bones.forEach(([, q], i) => (q < 0 ? root : B[q]).add(B[i])); root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(B), m = geo.map((g, l) => { const s = new THREE.SkinnedMesh(g, coat(k)); s.bind(sk, new THREE.Matrix4()); s.castShadow = s.receiveShadow = true; s.visible = !l; root.add(s); return s; });
    return { root, m, b: Object.fromEntries(NAME.map((n, i) => [n, B[i]])), ph: Math.random(), T: Math.random() * 99, v: 0, low: 0, look: 0, lk: 0, ear: [0, 0], swish: 0, nx: 1 + Math.random() * 3, act: 0 };
  }
  // legs work in the side plane: angle of a bone from straight down, growing backwards
  const ang = (dy, dz) => Math.atan2(-dz, -dy), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), D = (a, b) => [AT[b][1] - AT[a][1], AT[b][2] - AT[a][2]], len = d => Math.hypot(d[0], d[1]), turn = (d, t) => { const c = Math.cos(t), s = Math.sin(t); return [d[0] * c - d[1] * s, d[0] * s + d[1] * c]; };
  const FU = D('F1L', 'F2L'), FC = D('F2L', 'F3L'), HT = D('H1L', 'H2L'), HS = D('H2L', 'H3L'), HC = D('H3L', 'H4L');
  function two(root, tip, u, l, sg) { let dy = tip[0] - root[0], dz = tip[1] - root[1], d = Math.hypot(dy, dz); const a = len(u), b = len(l); d = clamp(d, Math.abs(a - b) + .01, (a + b) * .9995); const c = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), A = ang(dy, dz) + sg * c, k = [root[0] - Math.cos(A) * a, root[1] - Math.sin(A) * a], e = ang(tip[0] - k[0], tip[1] - k[1]); return [wrap(A - ang(...u)), wrap(e - ang(...l))]; }
  const DUTY = .66, ORDER = { HL: 0, FL: .25, HR: .5, FR: .75 };
  function pose(c, sp, dt) {
    const b = c.b, L = 1.0 * Math.pow(Math.max(sp, .3) / .85, .45), mv = c.mv = lerp(c.mv || 0, sp > .06 ? 1 : 0, Math.min(1, dt * 4)); c.T += dt; c.ph = (c.ph + sp * dt / L) % 1; const w = 6.28318 * c.ph, br = Math.sin(c.T * 1.9), T = c.T;
    const drop = mv * .022 + c.low * .012, bob = mv * .008 * Math.sin(w * 2), rollZ = mv * .020 * Math.sin(w + .6), by = -drop + bob;
    b.body.position.set(AT.body[0] + mv * .010 * Math.sin(w), AT.body[1] + by, AT.body[2]); b.body.rotation.set(.004 * br, mv * .022 * Math.sin(w), rollZ); b.chest.rotation.set(-.005 * br, -mv * .035 * Math.sin(w), -rollZ * .5); b.chest.scale.setScalar(1 + .006 * br);
    for (const n of ['FL', 'FR', 'HL', 'HR']) {
      const f = n[0] === 'F', S = n[1], s = (c.ph - ORDER[n] + 1) % 1; let z, y = 0, hoof = 0, bend = 0;
      if (s < DUTY) { const u = s / DUTY; z = (.5 - u) * DUTY * L; const e = clamp((u - .80) / .20, 0, 1); hoof = .55 * e * e; y = .045 * e * e; } else { const u = (s - DUTY) / (1 - DUTY), e = smooth(u); z = (e - .5) * DUTY * L; y = .045 * (1 - smooth(u * 2.5)) + (f ? .10 : .085) * Math.sin(Math.PI * Math.pow(u, .85)); bend = Math.sin(Math.PI * u); hoof = .55 * (1 - smooth(u * 1.3)) + .75 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (u < .87 ? 1 : 0) - .10 * smooth(u * 3 - 2); }
      z = z * mv + (f ? .015 : -.02) * (S === 'L' ? 1 : -1) * (1 - mv); y = y * mv - by; hoof *= mv; bend *= mv;
      if (f) { const R = AT['F1' + S], t = AT['F3' + S], [a, k] = two([R[1], R[2]], [t[1] + y, t[2] + z], FU, FC, -1); b['F1' + S].rotation.x = a; b['F2' + S].rotation.x = k - a; b['F3' + S].rotation.x = hoof - k; }
      else { const R = AT['H1' + S], t = AT['H4' + S], th = (ang(t[1] + y - R[1], t[2] + z - R[2]) - ang(t[1] - R[1], t[2] - R[2])) * .62 - bend * .20, k0 = turn(HT, th), [a, k] = two([R[1] + k0[0], R[2] + k0[1]], [t[1] + y, t[2] + z], HS, HC, 1); b['H1' + S].rotation.x = th; b['H2' + S].rotation.x = a - th; b['H3' + S].rotation.x = k - a; b['H4' + S].rotation.x = hoof - k; }
    }
    // head and neck: nod with the front legs, look about, reach down
    const nod = mv * .055 * Math.sin(w * 2 - .7), q = Math.min(1, dt * 1.6); c.low = lerp(c.low, c.act === 1 && mv < .5 ? 1 : 0, q); c.look = lerp(c.look, c.lk, Math.min(1, dt * 2.2)); const lo = smooth(c.low);
    b.neck.rotation.set(.10 * mv + nod + lo * 1.02 + .012 * br, c.look * .45, 0); b.head.rotation.set(-.06 * mv - nod * .6 + lo * (.05 + .05 * Math.sin(T * 2.1)), c.look * .55, c.look * .10 + .02 * Math.sin(T * .7));
    const ch = c.act === 2 || lo > .8 ? 1 : 0; c.chew = lerp(c.chew || 0, ch, Math.min(1, dt * 3)); b.jaw.rotation.set(c.chew * .055 * (1 - Math.cos(T * 7.2)), c.chew * .050 * Math.sin(T * 7.2), 0); b.jaw.position.x = AT.jaw[0] - AT.head[0] + c.chew * .008 * Math.sin(T * 7.2);
    // ears flick, tail swats
    for (const i of [0, 1]) { if (Math.random() < dt * .35) c.ear[i] = 1; c.ear[i] = Math.max(0, c.ear[i] - dt * 2.6); const e = c.ear[i], s = i ? -1 : 1; b[i ? 'earR' : 'earL'].rotation.set(.25 * Math.sin(e * 12) * e, s * -.35 * Math.sin(e * 9) * e, s * (.05 * Math.sin(T * 1.1 + i * 2) + mv * .05 * Math.sin(w * 2) + .55 * Math.sin(e * Math.PI) * Math.sin(e * 16))); }
    if (Math.random() < dt * .22) { c.swish = 1; c.side = Math.random() < .5 ? -1 : 1; } c.swish = Math.max(0, c.swish - dt * .62); const e = c.swish, amp = Math.sin(e * Math.PI) * (c.side || 1), base = mv * .10 * Math.sin(w) + .04 * Math.sin(T * .9);
    ['t1', 't2', 't3', 't4'].forEach((n, i) => b[n].rotation.set(-.03 * i * Math.abs(amp) + (i ? 0 : -.05 * mv), 0, base * (.5 + i * .35) + amp * [.30, .45, .55, .70][i] * Math.sin(e * 15 - i * .85)));
  }
  return {
    make, pose, show(c, sp, dt) { c.v = lerp(c.v, sp, Math.min(1, dt * 3)); if (!sp && (c.nx -= dt) < 0) { c.nx = 3 + Math.random() * 3; c.act = (c.act + 1) % 3; c.lk = c.act === 1 ? 0 : Math.random() - .5; } if (sp) c.act = c.lk = 0; pose(c, c.v, dt); },
    update(c, dt) {
      const d = hyp(c.x - RIG.P.x, c.z - RIG.P.z); c.t -= dt;
      if (c.t < 0) { c.t = 4 + Math.random() * 7; c.go = Math.random() < .42 ? 3 + Math.random() * 4 : 0; c.th = c.h + (Math.random() - .5) * 3; c.act = c.go ? 0 : [1, 2, 2, 0][Math.random() * 4 | 0]; c.lk = (Math.random() - .5) * 1.6; }
      if (c.go > 0) { c.go -= dt; c.act = 0; } const near = !RIG.P.car && hyp(c.x - RIG.P.x, c.z - RIG.P.z) < 6; if (near && c.act !== 1) c.lk = clamp(angDiff(Math.atan2(RIG.P.x - c.x, RIG.P.z - c.z), c.h), -1.1, 1.1); else if (c.go > 0) c.lk = clamp(angDiff(c.th, c.h), -.6, .6);
      c.v = lerp(c.v, c.go > 0 && c.low < .3 ? .85 : 0, Math.min(1, dt * 2)); c.h += clamp(angDiff(c.th, c.h), -.45 * dt, .45 * dt) * c.v / .85; c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; if (pushOut(c, 1)) c.th = c.h + 2;
      const g = onKerb(c.x, c.z) ? .22 : 0; c.y = lerp(c.y === undefined ? g : c.y, g, Math.min(1, dt * 5)); c.root.position.set(c.x, c.y, c.z); c.root.rotation.y = c.h; c.root.visible = d < 170; if (d < 110) pose(c, c.v, dt); const f = d > (ASSETS.low ? 9 : ASSETS.small ? 16 : 26); c.m[0].visible = !f; c.m[1].visible = f;
    }
  };
})();
function spawnCow(x, z) { const c = Cattle.make([0, 1, 2, 0, 3][cows.length % 5]); Object.assign(c, { x, z, h: Math.random() * 6, th: 0, t: 0, go: 0 }); c.th = c.h; c.root.scale.setScalar(.94 + Math.random() * .1); scene.add(c.root); cows.push(c); }
