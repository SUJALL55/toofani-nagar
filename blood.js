// Toofan Nagar: action-film blood. Drops fly and land as wet marks that dry, pools spread slowly, faces and shirts stain.
// The menu switch turns all of it off, and the choice is remembered.
const Blood = (() => {
  const small = matchMedia('(pointer:coarse)').matches, ND = small ? 90 : 260, NS = small ? 90 : 260, R = (a, b) => a + Math.random() * (b - a), KEY = 'toofan-blood';
  const drops = [], marks = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), W = new THREE.Vector3();
  let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { }
  const dm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color(.16, .004, .005), roughness: .12 }), ND); dm.frustumCulled = false; dm.count = 0; scene.add(dm);
  // ground level: 0 road, 1 outer pavement, 2 inner block
  const tier = (x, z) => { if (bridgeAt(x, z) >= 0) return onKerb(x, z) ? 1 : 0; const a = Math.abs(((x - R0) % 60 + 60) % 60 - 30), b = Math.abs(((z - R0) % 60 + 60) % 60 - 30); return a < 20 && b < 20 ? 2 : onKerb(x, z) ? 1 : 0; }, LIFT = [.017, .212, .238];
  const g = new THREE.InstancedBufferGeometry(), at = { aP: new THREE.InstancedBufferAttribute(new Float32Array(NS * 4), 4), aD: new THREE.InstancedBufferAttribute(new Float32Array(NS * 4), 4), aE: new THREE.InstancedBufferAttribute(new Float32Array(NS * 2), 2) };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k in at) { at[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at[k]); } g.instanceCount = 0;
  const m = new THREE.MeshStandardMaterial({ envMapIntensity: .45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => { // aP: centre, size. aD: turn, stretch, seed, tier. aE: dryness, opacity (+2 for a pool)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP,aD;attribute vec2 aE;varying vec4 vD;varying vec2 vE,vQ,vW2;')
      .replace('#include <begin_vertex>', 'vQ=position.xz;float cs=cos(aD.x),sn=sin(aD.x);vec2 e=vec2(position.x,position.z*aD.y)*aP.w;vec3 transformed=aP.xyz+vec3(e.x*cs+e.y*sn,0.,-e.x*sn+e.y*cs);vD=aD;vE=aE;vW2=transformed.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vD;varying vec2 vE,vQ,vW2;float bh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float bn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}
      ${LOCAL_GLSL}float tier(vec2 w){vec2 l=cityLocal(w),m=abs(l);if(max(m.x,m.y)>217.){float q=m.x>217.&&abs(l.y+30.)<9.?abs(l.y+30.):m.y>217.&&abs(l.x+30.)<9.?abs(l.x+30.):9.;return q<7.?0.:1.;}vec2 a=abs(mod(l+vec2(210.),60.)-30.);return a.x<20.&&a.y<20.?2.:(a.x<23.&&a.y<23.)?1.:0.;}`)
      .replace('#include <color_fragment>', `if(abs(tier(vW2)-vD.w)>.5)discard;float pool=step(1.5,vE.y),r=length(vQ),dry=vE.x;vec2 dr=vQ/max(r,.001);
        float lob=bn(dr*2.6+vD.z*17.),fin=bn(dr*7.+vD.z*31.),bh0=pool>.5?1.-r/(.62+.34*bn(dr*1.3+vD.z*9.)):1.-r/(.42+.26*lob+.30*pow(fin,4.));
        float sat=pool>.5?0.:smoothstep(.74,.80,bn(vQ*8.5+vD.z*23.))*smoothstep(1.,.55,r);float hgt=max(smoothstep(0.,pool>.5?.07:.13,bh0),sat);if(hgt<.03)discard;
        diffuseColor.rgb=mix(vec3(.085,.0022,.0006),vec3(.034,.0062,.0030),dry)*(1.25-.45*smoothstep(.0,.6,bh0));diffuseColor.a=hgt*(vE.y-2.*pool)*mix(.96,.86,dry);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.20,.80,dry);')
      .replace('#include <normal_fragment_maps>', '{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),q1=cross(sy,normal),q2=cross(normal,sx);float dt=dot(sx,q1),k=.006*(1.-dry*.7);normal=normalize(abs(dt)*normal-sign(dt)*(clamp(dFdx(hgt),-.3,.3)*k*q1+clamp(dFdy(hgt),-.3,.3)*k*q2));}');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
  const mark = (x, z, size, o = {}) => { if (marks.length >= NS) marks.shift(); const t = tier(x, z), k = Object.assign({ x, z, y: LIFT[t], tier: t, size, now: size, rot: Math.random() * 6.28, st: 1, seed: Math.random(), t: 0, pool: false, life: R(70, 100) }, o); marks.push(k); return k; };
  return {
    drops, marks, get on() { return on; }, set on(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { } if (!v) this.clear(); },
    clear() { drops.length = marks.length = 0; },
    // a blow at a point, travelling along (dx, dz); n about 1 for a punch, 3 for a heavy fall
    hit(x, y, z, dx, dz, n) {
      if (!on) return; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      for (let i = 0, c = Math.round(9 * n); i < c; i++) { if (drops.length >= ND) drops.shift(); const v = R(.6, 3.4) * (.7 + n * .25), a = R(-.8, .8), s = Math.sin(a), k = Math.cos(a); drops.push({ x: x + R(-.04, .04), y: y + R(-.04, .04), z: z + R(-.04, .04), vx: (dx * k - dz * s) * v, vz: (dz * k + dx * s) * v, vy: R(-.3, 2.4), r: .0025 + .007 * Math.random() ** 2, t: 0 }); }
      for (let i = 0; i < 2 + n; i++) Smoke.add({ x, y, z, vx: dx * R(.5, 1.8), vz: dz * R(.5, 1.8), vy: R(0, .5), s0: .035, s1: R(.14, .24), life: R(.22, .42), op: .34, up: -.6, drag: 4, turb: .2, r: .20, g: .006, b: .008 });
    },
    stain(p, n) { if (on) p.blood = Math.min(1, (p.blood || 0) + n); },
    pool(x, z, size) { return on ? mark(x, z, size, { pool: true, now: .03, st: R(.8, 1.1), life: 80 }) : null; },
    update(dt) {
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const f = LIFT[tier(d.x, d.z)]; if (d.y <= f) { const v = Math.hypot(d.vx, d.vz); mark(d.x, d.z, d.r * R(7, 13), { rot: Math.atan2(d.vx, d.vz), st: 1 + Math.min(1.3, v * .35) }); } if (d.y <= f || d.t > 3 || inWall(d.x, d.y, d.z, 0)) drops.splice(i, 1); }
      for (let i = marks.length - 1; i >= 0; i--) { const k = marks[i]; k.t += dt; if (k.pool) k.now += (k.size - k.now) * (1 - Math.exp(-.42 * dt)); if (k.t > k.life) marks.splice(i, 1); }
    },
    draw() {
      drops.forEach((d, i) => { V.set(d.vx, d.vy, d.vz); const v = V.length(); Q.setFromUnitVectors(U, V.divideScalar(v || 1)); dm.setMatrixAt(i, M4.compose(W.set(d.x, d.y, d.z), Q, S.set(d.r, d.r * (1 + Math.min(2.6, v * .5)), d.r))); }); dm.count = drops.length; dm.visible = drops.length > 0; dm.instanceMatrix.needsUpdate = true;
      marks.forEach((k, i) => { at.aP.array.set([k.x, k.y + i * 4e-6, k.z, k.now], i * 4); at.aD.array.set([k.rot, k.st, k.seed, k.tier], i * 4); at.aE.array.set([Math.min(1, k.t / (k.pool ? 75 : 38)), Math.min(1, (k.life - k.t) / 8) * .999 + (k.pool ? 2 : 0)], i * 2); }); g.instanceCount = marks.length; mesh.visible = marks.length > 0; for (const k in at) at[k].needsUpdate = true;
    }
  };
})();
