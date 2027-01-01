// Toofan Nagar: the world, materials, sky. Each city is a 7x7 grid of blocks between 8x8 roads, ringed by the sea, and bridges join them.
// Block and road numbers run on across the whole map: the next city starts ten numbers further on.
const N = 7, PITCH = 60, R0 = -210, RW = 7, EDGE = 225;
const road = i => R0 + PITCH * i;          // centre line of road i
const bc = i => R0 + PITCH * i + 30;       // centre of block i
const VIEW = ASSETS.low ? .5 : ASSETS.mid ? .9 : 1; // weak phones see less far
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
let seed = 77;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.random() * a.length | 0];
const spick = a => a[rnd() * a.length | 0];

// B bazaar, C chawl homes, T towers, M maidan, G temple, P police, H hospital, K garage, S tiffin kitchen, R Seth's haveli
const CITY = ['CCTTTCC', 'CBBTTPC', 'CBGBTTC', 'KBBMMTC', 'CBSMMCC', 'CCBBCHC', 'CCCBRCC'];
CITIES[0].map = CITY; let CUR = CITIES[0];
const PLACE = {
  kitchen: [bc(2), bc(4) + 12], garage: [bc(0), bc(3) + 12], police: [bc(5), bc(1) + 12],
  hospital: [bc(5), bc(5) + 12], haveli: [bc(4), bc(6) + 12], temple: [bc(2), bc(2) + 16], fountain: [bc(3), bc(4)]
};

// ---------- geometry builder: many coloured shapes merged into one mesh ----------
const UNIT = {};
const unit = (k, f) => UNIT[k] || (UNIT[k] = (g => g.index ? g.toNonIndexed() : g)(f()));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _v = new THREE.Vector3();
const _n = new THREE.Matrix3();
// round off a faceted shape: share normals between faces that meet at a shallow angle
function crease(g, lim = .62) {
  const p = g.attributes.position, F = [], at = new Map(), out = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = i => Math.round(p.getX(i) * 2e3) + ',' + Math.round(p.getY(i) * 2e3) + ',' + Math.round(p.getZ(i) * 2e3);
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const n = b.clone().cross(c), u = n.clone().normalize(); F.push([n, u]); for (let k = 0; k < 3; k++) { const q = key(i + k); at.has(q) ? at.get(q).push(i / 3) : at.set(q, [i / 3]); } }
  for (let i = 0; i < p.count; i++) { const f = F[i / 3 | 0], n = a.set(0, 0, 0); for (const q of at.get(key(i))) if (F[q][1].dot(f[1]) > lim) n.add(F[q][0]); n.normalize().toArray(out, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); g.userData.smooth = true; return g;
}
// PBR surface by colour: [roughness, metalness, ground kind]. Anything not listed uses its material's own values.
// Kinds follow LAYERS in load.js: 0 plaster, 1 asphalt and road paint, 2 paving, 3 grass, 4 brick, 5 concrete, 6 wood,
// 7 corrugated zinc (true metal, rusting), 8 painted metal, 9 rolling shutter, 10 marble, 11 sandstone, 12 roof tiles
const SURF = { '#cfd6dc': [.16, 1, 0], '#2c4154': [.05, .1, 0], '#9fc3cf': [.04, .1, 0], '#1c1c21': [.88, 0, 0], '#4a5058': [.4, .9, 0], '#23262e': [.62, 0, 0], '#1b1b20': [.7, 0, 0], '#111': [.12, 0, 0], '#8f9aa6': [.35, .9, 0], '#f4c430': [.22, 1, 0], '#c9a23a': [.22, 1, 0], '#f7b733': [.24, 1, 0],
  '#7a4a2c': [.75, 0, 0], '#4a2a22': [.45, 0, 0], '#7a2f3a': [.5, 0, 0], '#8c3a45': [.5, 0, 0], '#1f1716': [.42, 0, 0], '#c68a5e': [.52, 0, 0], '#a86f47': [.52, 0, 0], '#8a5636': [.52, 0, 0], '#d79f73': [.52, 0, 0], '#b87a4e': [.52, 0, 0], '#9a6440': [.52, 0, 0],
  '#eef3f6': [.72, 0, 0], '#f6f9fb': [.7, 0, 0], '#dfe7ec': [.8, 0, 2], '#e2b79a': [.82, 0, 2], '#cfd2cf': [.7, 0, 2], '#dcc7a2': [.82, 0, 2], '#d8b483': [.95, 0, 0], '#35566b': [.05, .35, 0], '#c4684a': [.8, 0, 12], '#a5522f': [.8, 0, 12], '#5c6a70': [.6, 0, 0], '#6b7780': [.5, 0, 0], '#e2c49c': [.8, 0, 11],
  '#5b585a': [.93, 0, 1], '#f3ead8': [.7, 0, 1], '#cdb9a2': [.8, 0, 2], '#dccab0': [.82, 0, 2], '#ecc9a0': [.8, 0, 2], '#7fae4c': [.96, 0, 3],
  ...Object.fromEntries([[4, '#e2c7a6'], [5, '#cfc2ae', '#d6cab8', '#efe2cf', '#8d8a82', '#fff0dc'], [6, '#8a6540', '#7d5a38', '#5f4329', '#5b4a3a', '#a87346', '#b3562f', '#6b4a33', '#8b5a4a'], [8, '#4c5560', '#1f9c94', '#555'], [9, '#4a4038', '#46525e', '#5d6b78'], [10, '#fff1df', '#f0d7c0', '#f7e5d4', '#e8cbb0'], [11, '#f5b58a', '#ef8a5b', '#e88f6a', '#f3cf9a'], [12, '#b5532c']].flatMap(([k, ...c]) => c.map(q => [q, [.8, 0, k]]))), '#97a3a8': [.42, .95, 7] }, NOSURF = [-1, 0, 0];
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.s = []; }
  tri(a, b, c, col, ua, ub, uc, nn) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = hyp(nx, ny, nz) || 1;
    _c.set(col).convertSRGBToLinear(); const sf = SURF[col] || NOSURF; this.s.push(...sf, ...sf, ...sf);
    [a, b, c].forEach((v, i) => { const q = nn && nn[i]; this.p.push(v[0], v[1], v[2]); this.n.push(q ? q[0] : nx / l, q ? q[1] : ny / l, q ? q[2] : nz / l); this.c.push(_c.r, _c.g, _c.b); });
    this.u.push(...(ua || [0, 0]), ...(ub || [0, 0]), ...(uc || [0, 0]));
  }
  quad(a, b, c, d, col, u = [0, 0, 0, 0]) {
    const [u0, v0, u1, v1] = u;
    this.tri(a, b, c, col, [u0, v0], [u1, v0], [u1, v1]); this.tri(a, c, d, col, [u0, v0], [u1, v1], [u0, v1]);
  }
  shape(g, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) {
    _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const a = g.attributes.position, sm = g.userData.smooth && g.attributes.normal, t = [], nn = []; if (sm) _n.getNormalMatrix(_m);
    for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(_m); t.push([_v.x, _v.y, _v.z]); if (sm) { _v.fromBufferAttribute(sm, i).applyMatrix3(_n).normalize(); nn.push([_v.x, _v.y, _v.z]); } if (t.length === 3) { this.tri(t[0], t[1], t[2], col, 0, 0, 0, sm && nn); t.length = nn.length = 0; } }
    return this;
  }
  box(x, y, z, w, h, d, col, rx, ry, rz) { return this.shape(unit('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, w, h, d, col, rx, ry, rz); } // y is the middle
  cyl(x, y, z, r, h, col, rx, ry, rz, seg = 10) { return this.shape(unit('cyl' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg)), x, y, z, r, h, r, col, rx, ry, rz); }
  cone(x, y, z, r, h, col, seg = 8, ry = 0) { return this.shape(unit('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg)), x, y, z, r, h, r, col, 0, ry); }
  ball(x, y, z, r, col, sy = 1) { return this.shape(unit('ico', () => new THREE.IcosahedronGeometry(1, 1)), x, y, z, r, r * sy, r, col); }
  taper(x, y, z, w, h, d, tw, td, sh, col) { // y is the bottom; the top is tw by td, shifted by sh along z
    const b = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(p => [x + p[0], y, z + p[1]]);
    const t = [[-tw / 2, -td / 2], [tw / 2, -td / 2], [tw / 2, td / 2], [-tw / 2, td / 2]].map(p => [x + p[0], y + h, z + sh + p[1]]);
    for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; this.quad(b[k], b[i], t[i], t[k], col); }
    this.quad(t[3], t[2], t[1], t[0], col); this.quad(b[0], b[1], b[2], b[3], col); return this;
  }
  orb(x, y, z, rx, ry, rz, col, a = 12, b = 8) { return this.shape(unit('orb' + a + '_' + b, () => { const g = new THREE.SphereGeometry(1, a, b).toNonIndexed(); g.userData.smooth = true; return g; }), x, y, z, rx, ry, rz, col); }
  // skin over a stack of rings: [y, half width, half depth, z shift, x shift, squareness]
  loft(S, col, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const P = [], I = [], n = S.length, sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e); for (const [h, a, b, cz = 0, cx = 0, e = 2] of S) for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2; P.push(cx + a * sq(Math.cos(t), e), h, cz + b * sq(Math.sin(t), e)); }
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) { const q = (i + 1) % seg, a = k * seg + i, b = k * seg + q; I.push(a, a + seg, b, b, a + seg, b + seg); }
    for (const [k, up] of [[0, 0], [n - 1, 1]]) { const c = P.length / 3, s = S[k]; P.push(s[4] || 0, s[0], s[3] || 0); for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + (i + 1) % seg; up ? I.push(c, b, a) : I.push(c, a, b); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (S[0][0] > S[n - 1][0]) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); return this.shape(crease(g.toNonIndexed(), .3), x, y, z, 1, 1, 1, col, rx, ry, rz);
  }
  // extrude a side profile drawn in (z, y) across the width, with rounded edges; fn may bend each vertex
  ext(shape, w, bevel, col, fn, x = 0, y = 0, z = 0) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: w - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bevel > .03 ? 3 : 1, curveSegments: 9 }), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = [w / 2 - bevel - p.getZ(i), p.getY(i), p.getX(i)]; fn && fn(v); p.setXYZ(i, v[0], v[1], v[2]); } return this.shape(crease(g), x, y, z, 1, 1, 1, col);
  }
  rbox(x, y, z, w, h, d, r, col) { r = Math.min(r, w * .45, h * .45, d * .45); const s = new THREE.Shape(), a = d / 2, b = h / 2; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return this.ext(s, w, r, col, null, x, y, z); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('surf', new THREE.Float32BufferAttribute(this.s, 3)); return g;
  }
}

// ---------- shadow filter: crisp where an object touches the ground, softer with distance from it ----------
{
  const C = THREE.ShaderChunk, small = ASSETS.low, call = /directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
  if (!call.test(C.lights_fragment_begin)) console.warn('shadow filter: library text changed, using its own filter');
  C.lights_fragment_begin = C.lights_fragment_begin.replace(call, m => `
    #if NUM_DIR_LIGHT_SHADOWS > 1
      #if UNROLLED_LOOP_INDEX == 0
        directLight.color *= receiveShadow ? sunShadow() : 1.0;
      #endif
    #else
      ${m}
    #endif`);
  C.shadowmap_pars_fragment += `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  vec2 spiral(int i,float n,float turn){float a=float(i)*2.39996+turn;return vec2(cos(a),sin(a))*sqrt((float(i)+.5)/n);}
  // slope of the lit surface in shadow space, so wide blurs do not make a surface shade itself
  vec2 slope(vec3 c){vec3 a=dFdx(c),b=dFdy(c);float d=a.x*b.y-a.y*b.x;return abs(d)<1e-12?vec2(0.):clamp(vec2(b.y*a.z-a.y*b.z,a.x*b.z-b.x*a.z)/d,-1.2,1.2);}
  float sunShadow(){
    vec3 n=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w,f=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;vec2 sn=slope(n),sf=slope(f);
    float turn=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),soft=directionalLightShadows[0].shadowRadius;
    vec2 e=abs(n.xy-.5)*2.;float edge=smoothstep(.86,.98,max(e.x,e.y)),nearS=1.,farS=1.;
    if(edge<1.){
      float z=n.z+directionalLightShadows[0].shadowBias,px=1./directionalLightShadows[0].shadowMapSize.x;
      if(soft<.5)nearS=texture2DCompare(directionalShadowMap[0],n.xy,z);
      else{
        float w=px*2.;
        ${small ? '' : `float sum=0.,cnt=0.;for(int i=0;i<8;i++){vec2 o=spiral(i,8.,turn)*.016;float d=unpackRGBAToDepth(texture2D(directionalShadowMap[0],n.xy+o));if(d<z+dot(o,sn)-.0004){sum+=d;cnt+=1.;}}
        w=cnt>0.?clamp((z-sum/cnt)*.26,px*1.1,.014):px*1.1;`}
        nearS=0.;for(int i=0;i<${small ? 5 : 16};i++){vec2 o=spiral(i,${small ? '5.' : '16.'},turn)*w;nearS+=texture2DCompare(directionalShadowMap[0],n.xy+o,z+dot(o,sn));}nearS/=${small ? '5.' : '16.'};
      }
    }
    if(edge>0.&&all(lessThan(abs(f.xy-.5),vec2(.495)))&&f.z<1.){
      float z=f.z+directionalLightShadows[1].shadowBias,px=1.3/directionalLightShadows[1].shadowMapSize.x;farS=0.;for(int i=0;i<${small ? 3 : 6};i++){vec2 o=spiral(i,${small ? '3.' : '6.'},turn)*px;farS+=texture2DCompare(directionalShadowMap[1],f.xy+o,z+dot(o,sf));}farS/=${small ? '3.' : '6.'};
      vec2 q=abs(f.xy-.5)*2.;farS=mix(farS,1.,smoothstep(.85,.99,max(q.x,q.y)));
    }
    return mix(nearS,farS,edge);
  }
  #endif`;
}

// ---------- textures ----------
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// tileable noise: red is fine grain, green is broad blotches
const noiseData = (() => { const S = 256, o = new Float32Array(S * S * 2), layer = (n, w, ch) => { const g = Array.from({ length: n * n }, rnd), f = t => t * t * (3 - 2 * t); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0, a = f(u - i), b = f(v - j), q = (p, r) => g[(r % n) * n + p % n]; o[(y * S + x) * 2 + ch] += w * lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); } }; layer(128, .5, 0); layer(64, .3, 0); layer(16, .2, 0); layer(6, .55, 1); layer(14, .3, 1); layer(40, .15, 1); return o; })();
const detailTex = (() => { const c = canvas(256, 256), g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { d.data[i * 4] = noiseData[i * 2] * 255; d.data[i * 4 + 1] = noiseData[i * 2 + 1] * 255; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
// turn a greyscale height drawing into a tangent-space normal map
function normalFrom(c, k, grain, rough) { // grain is left off smooth areas such as glass
  const w = c.width, src = c.getContext('2d').getImageData(0, 0, w, w).data, rr = rough && rough.getContext('2d').getImageData(0, 0, w, w).data, h = new Float32Array(w * w), o = canvas(w, w), g = o.getContext('2d'), d = g.createImageData(w, w); for (let i = 0; i < w * w; i++) h[i] = src[i * 4] / 255 + noiseData[(i % (256 * 256)) * 2] * grain * (rr && rr[i * 4] < 90 ? 0 : 1);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const H = (a, b) => h[((b + w) % w) * w + (a + w) % w], nx = (H(x - 1, y) - H(x + 1, y)) * k, ny = (H(x, y + 1) - H(x, y - 1)) * k, l = hyp(nx, ny, 1), i = (y * w + x) * 4; d.data[i] = (nx / l * .5 + .5) * 255; d.data[i + 1] = (ny / l * .5 + .5) * 255; d.data[i + 2] = (1 / l * .5 + .5) * 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(o); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const DISP = { value: 1 }, NIGHT = { value: 0 };
// Displacement for walls: walk the view ray into the height map, so window panes really sit about 30 cm behind the plaster,
// slide behind their frames as you pass, and catch the frame's shadow.
function reliefWall(height, opts, layer = 0) {
  const m = new THREE.MeshStandardMaterial(opts), chunk = n => THREE.ShaderChunk[n].replace(/texture2D\(\s*(\w+),\s*vUv\s*\)/g, 'texture2DGradEXT($1,pUv,gX,gY)');
  m.onBeforeCompile = s => {
    s.uniforms.heightTex = { value: height }; s.uniforms.disp = DISP; s.uniforms.night = NIGHT; s.uniforms.tSd = { value: ASSETS.surf[0] }; s.uniforms.tSn = { value: ASSETS.surf[1] }; s.uniforms.lay = { value: layer }; s.uniforms.detail = { value: detailTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWh=vec2(position.x+position.z,position.y);'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vWh;uniform highp sampler2DArray tSd,tSn;uniform float lay;uniform sampler2D heightTex,detail;uniform float disp,night;
      float sink(vec2 u,vec2 gx,vec2 gy){return 1.-min(texture2DGradEXT(heightTex,u,gx,gy).r/.6,1.);}
      void main() {`)
      .replace('#include <map_fragment>', `vec2 pUv=vUv,gX=dFdx(vUv),gY=dFdy(vUv);float wallShade=1.,wd=length(vViewPosition);
      vec3 pA=dFdx(-vViewPosition),pB=dFdy(-vViewPosition),wN=normalize(cross(pA,pB)),wV=normalize(vViewPosition);if(dot(wN,wV)<0.)wN=-wN;
      float relief=disp*(1.-smoothstep(45.,75.,wd));
      if(relief>.01){
        vec3 q1=cross(pB,wN),q2=cross(wN,pA);float dt=dot(pA,q1);vec3 gU=(q1*gX.x+q2*gY.x)/dt,gV=(q1*gX.y+q2*gY.y)/dt;float D=.42*relief;
        vec2 dir=-vec2(dot(wV,gU),dot(wV,gV))/max(dot(wV,wN),.22)*D;float n=16.,t=0.,ph=0.,pt=0.,h=sink(vUv,gX,gY);
        for(int i=0;i<16;i++){if(t>=h)break;pt=t;ph=h;t+=1./n;h=sink(vUv+dir*t,gX,gY);}
        if(t>0.){float a=ph-pt,b=t-h;t=mix(pt,t,clamp(a/max(a+b,1e-4),0.,1.));}pUv=vUv+dir*t;
        #if NUM_DIR_LIGHTS > 0
        vec3 L=directionalLights[0].direction;float ln=dot(L,wN);if(ln>.05&&t>.05){vec2 ld=vec2(dot(L,gU),dot(L,gV))/max(ln,.2)*D;for(int i=1;i<8;i++){float r=t*(1.-float(i)/8.);if(sink(pUv+ld*(t-r),gX,gY)<r-.06){wallShade=.5;break;}}}
        #endif
        wallShade*=1.-.22*t*relief;
      }
      ` + chunk('map_fragment') + `
      vec4 rg0=texture2DGradEXT(roughnessMap,pUv,gX,gY);float isWall=smoothstep(.45,.7,rg0.g);vec4 w4=texture(tSd,vec3(pUv*3.1,lay));vec3 wa=pow(w4.rgb,vec3(2.2)),wn=texture(tSn,vec3(pUv*3.1,lay)).rgb;diffuseColor.rgb*=mix(vec3(1.),clamp(wa*(lay>.5?4.4:2.45),0.,1.35),isWall);
      float streak=texture2D(detail,vec2(pUv.x*7.,pUv.y*.35)).g,blot=texture2D(detail,pUv*.6).g;diffuseColor.rgb*=mix(1.,mix(.62,1.08,smoothstep(.30,.62,streak*.6+blot*.45)),isWall*.8);
      // where the plaster has fallen away, the bricks show
      float bn=texture2D(detail,vWh*.045).g*.72+texture2D(detail,vWh*.31).g*.28,bare=lay>.5?0.:isWall*smoothstep(.668,.684,bn),lip=lay>.5?0.:isWall*smoothstep(.645,.668,bn)*(1.-bare);vec4 b4=texture(tSd,vec3(pUv*8.,4.));vec3 bnr=texture(tSn,vec3(pUv*8.,4.)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-lip*.30),pow(b4.rgb,vec3(2.2))*vec3(2.5,2.2,2.),bare);wn=mix(wn,bnr,bare);float aoV=mix(1.,mix(w4.a,b4.a,bare),isWall);
      diffuseColor.rgb*=mix(wallShade,1.,night*.6);`)
      .replace('#include <roughnessmap_fragment>', chunk('roughnessmap_fragment') + '\nroughnessFactor=mix(roughnessFactor,clamp(wn.b,.3,1.),isWall);').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=aoV;reflectedLight.indirectSpecular*=aoV;').replace('#include <normal_fragment_maps>', chunk('normal_fragment_maps') + '\n{vec2 tn=(wn.rg*2.-1.)*mix(.7,1.3,bare)*isWall*(1.-smoothstep(25.,70.,wd));vec3 T=normalize(dFdx(-vViewPosition)*dFdy(pUv.y)-dFdy(-vViewPosition)*dFdx(pUv.y)),Bt=cross(normal,T);normal=normalize(normal+T*tn.x+Bt*tn.y);}').replace('#include <emissivemap_fragment>', chunk('emissivemap_fragment'));
  };
  m.customProgramCacheKey = () => 'relief'; return m;
}
function facade(style) {
  const Q = ASSETS.low ? 2 : 4, big = () => { const c = canvas(256 * Q, 256 * Q); c.getContext('2d').scale(Q, Q); return c; }, hc = big(), rc = big(), hg = hc.getContext('2d'), rg = rc.getContext('2d'); hg.fillStyle = '#999'; hg.fillRect(0, 0, 256, 256); rg.fillStyle = style === 1 ? '#8c8c8c' : '#dcdcdc'; rg.fillRect(0, 0, 256, 256);
  const cut = (x, y, w, h, lev, ro) => { hg.fillStyle = lev; hg.fillRect(x, y, w, h); if (ro) { rg.fillStyle = ro; rg.fillRect(x, y, w, h); } };
  const a = big(), b = big(), g = a.getContext('2d'), e = b.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); e.fillStyle = '#000'; e.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = c * 64, y = r * 64, lit = rnd() < .45, warm = spick(['#ffc26a', '#ffd596', '#f5a24e', '#cfe0e6']);
    if (style === 0) { cut(x, y + 58, 64, 4, '#d0d0d0'); cut(x + 18, y + 14, 28, 32, '#333', '#181818'); for (const s of [9, 46]) for (let k = 0; k < 8; k++) cut(x + s, y + 13 + k * 4, 9, 3, '#c4c4c4', '#909090'); cut(x + 31, y + 14, 2, 32, '#999', '#aaa'); cut(x + 7, y + 46, 50, 4, '#e6e6e6'); }
    else if (style === 1) { cut(x + 3, y + 8, 58, 42, '#5a5a5a', '#101010'); cut(x + 31, y + 8, 2, 42, '#c0c0c0', '#666'); cut(x, y + 54, 64, 5, '#c4c4c4'); }
    else { cut(x, y + 56, 64, 5, '#d8d8d8'); for (const [i, lv, ro] of [[-4, '#d8d8d8', 0], [-2, '#707070', 0], [2, '#2c2c2c', '#1c1c1c']]) for (const [q, c] of [[hg, lv], [rg, ro]]) if (c) { q.fillStyle = c; q.beginPath(); q.moveTo(x + 14 + i, y + 48); q.lineTo(x + 14 + i, y + 26); q.quadraticCurveTo(x + 15 + i, y + 12 + i, x + 32, y + 5 + i); q.quadraticCurveTo(x + 49 - i, y + 12 + i, x + 50 - i, y + 26); q.lineTo(x + 50 - i, y + 48); q.fill(); } cut(x + 10, y + 48, 44, 4, '#eee'); }
    if (style === 0) { // homes: shuttered window, sill, washing on the line
      g.fillStyle = 'rgba(60,20,40,.16)'; g.fillRect(x, y + 58, 64, 4);
      g.fillStyle = '#3b4a5c'; g.fillRect(x + 18, y + 14, 28, 32);
      g.fillStyle = 'rgba(20,70,80,.65)'; g.fillRect(x + 9, y + 13, 9, 34); g.fillRect(x + 46, y + 13, 9, 34);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x + 31, y + 14, 2, 32); g.fillRect(x + 18, y + 28, 28, 2);
      g.fillStyle = 'rgba(40,20,40,.35)'; g.fillRect(x + 7, y + 46, 50, 4);
      if (rnd() < .4) for (let k = 0; k < 4; k++) { g.fillStyle = spick(['#e0246b', '#f7a51c', '#12958e', '#fff6df', '#3b62c4']); g.fillRect(x + 10 + k * 11, y + 50, 9, 6 + rnd() * 6); }
      if (lit) { e.fillStyle = warm; e.fillRect(x + 18, y + 14, 28, 32); }
    } else if (style === 1) { // towers: glass bands
      g.fillStyle = spick(['#4d7f96', '#5b91a6', '#416f88']); g.fillRect(x + 3, y + 8, 58, 42);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(x + 8, y + 50); g.lineTo(x + 30, y + 8); g.lineTo(x + 42, y + 8); g.lineTo(x + 20, y + 50); g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x + 31, y + 8, 2, 42);
      if (lit) { e.fillStyle = warm; e.fillRect(x + (rnd() < .5 ? 3 : 33), y + 8, 28, 42); }
    } else { // old bazaar: arched window
      g.fillStyle = 'rgba(90,20,30,.2)'; g.fillRect(x, y + 56, 64, 5);
      const arch = (q, col, i) => { q.fillStyle = col; q.beginPath(); q.moveTo(x + 14 + i, y + 48); q.lineTo(x + 14 + i, y + 26); q.quadraticCurveTo(x + 15 + i, y + 12 + i, x + 32, y + 5 + i); q.quadraticCurveTo(x + 49 - i, y + 12 + i, x + 50 - i, y + 26); q.lineTo(x + 50 - i, y + 48); q.fill(); };
      arch(g, 'rgba(255,255,255,1)', -4); arch(g, 'rgba(120,40,60,.55)', -2); arch(g, '#4a3448', 2);
      g.fillStyle = 'rgba(255,240,210,.8)'; g.fillRect(x + 31, y + 12, 2, 36); g.fillRect(x + 10, y + 48, 44, 4);
      if (lit) arch(e, warm, 2);
    }
  }
  // fine detail: grilles, curtains, frames, drips under sills
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = c * 64, y = r * 64; g.save();
    if (style === 0) { const gr = g.createLinearGradient(0, y + 14, 0, y + 46); gr.addColorStop(0, '#0b0f13'); gr.addColorStop(1, '#27313a'); g.fillStyle = gr; g.fillRect(x + 18, y + 14, 28, 32); if (rnd() < .6) { g.fillStyle = spick(['rgba(150,60,50,.75)', 'rgba(190,170,130,.8)', 'rgba(60,100,110,.75)']); const w = 5 + rnd() * 7; g.fillRect(x + 18, y + 14, w, 32); g.fillRect(x + 46 - w, y + 14, w, 32); for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 18 + k * w / 5, y + 14, w / 11, 32); g.fillRect(x + 46 - k * w / 5 - 1, y + 14, w / 11, 32); } } for (let k = 0; k < 7; k++) { const bx = x + 20 + k * 4; g.fillStyle = 'rgba(24,22,20,.95)'; g.fillRect(bx, y + 14, .55, 32); cutLine(bx, y + 14, .55, 32); } g.fillStyle = 'rgba(24,22,20,.95)'; for (const q of [22, 38]) g.fillRect(x + 18, y + q, 28, .6); g.strokeStyle = 'rgba(226,218,200,.95)'; g.lineWidth = 1.5; g.strokeRect(x + 17.4, y + 13.4, 29.2, 33.2); for (const s of [9, 46]) for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + s, y + 16 + k * 4, 9, .8); } }
    if (style === 1) { for (const s of [3, 17.5, 33, 47]) { g.fillStyle = 'rgba(190,196,200,.9)'; g.fillRect(x + s, y + 8, .7, 42); } g.fillStyle = 'rgba(10,18,24,.42)'; g.fillRect(x + 3, y + 8, 58, 42); g.fillStyle = 'rgba(205,200,190,.9)'; g.fillRect(x + 3, y + 34, 58, .8); if (rnd() < .5) { g.fillStyle = 'rgba(214,205,186,.55)'; g.fillRect(x + (rnd() < .5 ? 4 : 34), y + 9, 26, 8 + rnd() * 20); } }
    if (style === 2) { g.fillStyle = 'rgba(28,18,18,.9)'; for (let k = 0; k < 6; k++) g.fillRect(x + 19 + k * 5, y + 20, .6, 28); for (const q of [26, 37]) g.fillRect(x + 16, y + q, 32, .6); }
    for (let k = 0; k < 9; k++) { const dx = x + 6 + rnd() * 52, L = 5 + rnd() * 14, gr = g.createLinearGradient(0, y + 50, 0, y + 50 + L); gr.addColorStop(0, 'rgba(52,40,30,.30)'); gr.addColorStop(1, 'rgba(52,40,30,0)'); g.fillStyle = gr; g.fillRect(dx, y + 50, .8 + rnd() * 2.4, L); } g.restore(); }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = c * 64, y = r * 64, q = e.createLinearGradient(0, y + 6, 0, y + 52); q.addColorStop(0, 'rgba(0,0,0,.10)'); q.addColorStop(.45, 'rgba(20,8,0,.45)'); q.addColorStop(1, 'rgba(10,4,0,.82)'); e.fillStyle = q; e.fillRect(x, y, 64, 64); const w = 5 + rnd() * 9; e.fillStyle = 'rgba(60,20,8,.62)'; e.fillRect(x + 16, y, w, 64); e.fillRect(x + 48 - w, y, w, 64); e.fillStyle = 'rgba(0,0,0,.85)'; if (style !== 1) for (let k = 0; k < 7; k++) e.fillRect(x + 19 + k * 4.4, y, .7, 64); e.fillRect(x + 31, y, 2, 64); }
  function cutLine(x, y, w, h) { rg.fillStyle = '#707070'; rg.fillRect(x, y, w, h); }
  const T = (c, lin) => { const t = new THREE.CanvasTexture(c); if (!lin) t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return reliefWall(T(hc, 1), { roughness: 1, metalness: 0, roughnessMap: T(rc, 1), normalMap: normalFrom(hc, 1.5 * Q * .8, .02, rc), map: T(a), emissiveMap: T(b), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide }, style === 1 ? 5 : 0);
}
const SIGNS = [['चाय अड्डा', 'Chai Adda'], ['गोल मिठाई', 'Gol Mithai'], ['राजा किराना', 'Raja Kirana'], ['लस्सी जंक्शन', 'Lassi Junction'], ['मोबाइल रिपेयर', 'Mobile Repair'], ['रंगीला साड़ी', 'Rangeela Sarees'], ['डोसा दरबार', 'Dosa Darbar'], ['पुस्तक घर', 'Book House'], ['चूड़ी महल', 'Bangle Mahal'], ['पान कॉर्नर', 'Paan Corner'], ['डिस्को टीवी', 'Disco Electronics'], ['समोसा सम्राट', 'Samosa Samrat'], ['मसाला मार्ट', 'Masala Mart'], ['स्टार सैलून', 'Star Salon'], ['पतंग वाला', 'Kite Corner'], ['जलेबी घर', 'Jalebi Ghar'], ['साइकिल वर्क्स', 'Cycle Works'], ['फोटो स्टूडियो', 'Photo Studio'], ['दवाखाना', 'Medical Store'], ['तूफ़ान टेलर', 'Toofan Tailors'],
  ['मीरा ताई टिफ़िन', "Meera Tai's Tiffin"], ['पप्पू गैराज', 'Pappu Garage'], ['पुलिस चौकी', 'Police Chowki'], ['अस्पताल', 'City Hospital'], ['गुल्लू सेठ', 'Gullu Seth & Co'], ['हॉर्न बजाओ', 'Honk, then honk again'], ['नींबू पानी', 'Nimbu Pani, ice cold'], ['धीरे चलो', 'Drive slow, eat more']];
const SC = [['#d81e5b', '#ffe08a'], ['#0f8b8d', '#fff3d1'], ['#f29f05', '#5b1235'], ['#5b1f69', '#ffd166'], ['#1d4e89', '#ffffff'], ['#b3261e', '#fff3d1'], ['#fff3d1', '#b3135a']];
const signCanvas = canvas(1024, 1024), signTex = new THREE.CanvasTexture(signCanvas); signTex.anisotropy = 4; signTex.encoding = THREE.sRGBEncoding;
function drawSigns() {
  const g = signCanvas.getContext('2d');
  SIGNS.forEach((s, i) => {
    const x = i % 4 * 256, y = (i / 4 | 0) * 128, [bg, fg] = i === 22 ? ['#1d3f8f', '#fff'] : i === 23 ? ['#ffffff', '#c4122f'] : SC[i % SC.length];
    g.fillStyle = bg; g.fillRect(x, y, 256, 128); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 7, y + 7, 242, 114);
    g.fillStyle = fg; g.textAlign = 'center'; g.font = '800 50px "Baloo 2","Kohinoor Devanagari",sans-serif'; g.fillText(s[0], x + 128, y + 66, 224);
    g.font = '700 27px "Baloo 2",sans-serif'; g.fillText(s[1], x + 128, y + 104, 224);
  });
  signTex.needsUpdate = true;
}
drawSigns();
if (document.fonts) Promise.all([document.fonts.load('800 50px "Baloo 2"', 'चाय A')]).then(drawSigns, () => { });

// eight open shopfronts, painted with shelves, goods, a counter and hanging stock
const shopCanvas = canvas(2048, 1024), shopTex = new THREE.CanvasTexture(shopCanvas); shopTex.encoding = THREE.sRGBEncoding; shopTex.anisotropy = 8;
(() => { const g = shopCanvas.getContext('2d'), R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, sh = (x, y, w, h, a, b, v) => { const q = g.createLinearGradient(x, y, v ? x : x + w, v ? y + h : y); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
  for (let n = 0; n < 8; n++) { g.save(); g.translate(n % 4 * 512, (n >> 2) * 512); g.beginPath(); g.rect(0, 0, 512, 512); g.clip();
    sh(0, 0, 512, 512, ['#8d8168', '#7c8a80', '#93796a', '#85806f'][n % 4], '#3b3129', 1); sh(0, 0, 70, 512, '#1d1713', 'rgba(29,23,19,.25)'); sh(442, 0, 70, 512, 'rgba(29,23,19,.25)', '#1d1713'); sh(0, 440, 512, 72, '#4a4038', '#241d18', 1);
    const cloth = n % 4 === 1, pots = n % 4 === 2; for (let r = 0; r < 4; r++) { const y = 96 + r * 78; R('#3a2718', 62, y, 388, 9); sh(62, y + 9, 388, 26, 'rgba(0,0,0,.55)', 'rgba(0,0,0,0)', 1); let x = 68; while (x < 436) { const w = cloth ? 34 + rnd() * 22 : 9 + rnd() * 17, h = cloth ? 48 : 26 + rnd() * 32, c = `hsl(${rnd() * 360 | 0},${30 + rnd() * 35 | 0}%,${28 + rnd() * 30 | 0}%)`;
      if (cloth) for (let k = 0; k < 6; k++) { R(`hsl(${rnd() * 360 | 0},45%,${26 + rnd() * 26 | 0}%)`, x, y - 8 - k * 8, w, 7); R('rgba(0,0,0,.35)', x, y - 2 - k * 8, w, 1.5); } else if (pots) { const q = g.createLinearGradient(x, 0, x + w * 1.5, 0); q.addColorStop(0, '#4d4a44'); q.addColorStop(.35, '#d2cdc0'); q.addColorStop(1, '#38352f'); g.fillStyle = q; g.beginPath(); g.ellipse(x + w * .75, y - h * .3, w * .75, h * .3, 0, 0, 7); g.fill(); g.fillRect(x + w * .3, y - h * .75, w * .9, h * .4); x += w * .6; } else { R(c, x, y - h, w, h); sh(x, y - h, w, h, 'rgba(255,255,255,.22)', 'rgba(0,0,0,.4)'); R('rgba(240,232,210,.65)', x + 1, y - h * .68, w - 2, h * .3); } x += w + 2 + rnd() * 4; } }
    for (let k = 0; k < 9; k++) { const x = 40 + k * 52 + rnd() * 18, h = 34 + rnd() * 50; R('#1b1714', x + 8, 0, 1.5, 20); for (let q = 0; q < h / 12; q++) { R(`hsl(${(n * 47 + k * 31) % 360},52%,${32 + q * 3}%)`, x, 18 + q * 12, 17, 10); R('rgba(255,255,255,.25)', x + 2, 19 + q * 12, 4, 8); } }
    sh(30, 366, 330, 14, '#9c764c', '#5e4129', 1); sh(36, 380, 318, 102, '#6d4c30', '#2f1f14', 1); R('rgba(190,215,220,.28)', 60, 326, 180, 40); for (let k = 0; k < 9; k++) { g.fillStyle = `hsl(${28 + rnd() * 24},65%,${38 + rnd() * 22}%)`; g.beginPath(); g.ellipse(74 + k * 19, 357, 9, 7, 0, 0, 7); g.fill(); }
    for (let k = 0; k < 4; k++) { const x = 380 + (k % 2) * 44, y = 474 - (k >> 1) * 46; sh(x, y - 44, 42, 44, '#a4875e', '#6b5333', 1); R('#54401f', x, y - 24, 42, 3); }
    g.globalCompositeOperation = 'lighter'; for (const x of [150, 360]) { const q = g.createRadialGradient(x, 70, 3, x, 70, 190); q.addColorStop(0, 'rgba(255,214,150,.75)'); q.addColorStop(.12, 'rgba(255,190,110,.28)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); } g.globalCompositeOperation = 'source-over';
    sh(0, 0, 512, 40, 'rgba(0,0,0,.75)', 'rgba(0,0,0,0)', 1); R('#6e7175', 0, 0, 512, 16); for (let k = 0; k < 4; k++) R('#45484c', 0, k * 4, 512, 1.5); R('#63666a', 0, 0, 12, 512); R('#63666a', 500, 0, 12, 512); g.restore(); } })();

// per-vertex roughness and metalness, so one mesh can hold paint, chrome, glass and rubber
// pressed ground: red ruts, green rubber and scorch, blue craters. See forces.js
const TRK = { value: null }, TRKC = { value: new THREE.Vector3() }, SIGNLIST = [], HITS = [], SIMU = { sim: { value: null }, simC: { value: new THREE.Vector3() } };
const TRACK_GLSL = 'uniform sampler2D trk;uniform vec3 trkC;vec4 track(vec2 p,float l){vec2 d=abs(p-trkC.xy);float k=trkC.z*(1.-smoothstep(20.,23.6,max(d.x,d.y)));return k<=0.?vec4(0.):textureLod(trk,p/51.2,l)*k;}\n';
const WIND = { value: 0 }, WET = { value: 0 }, surfVert = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf;varying vec3 vSurf,vWP,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf;vWP=position;vWN=normal;\n#ifdef USE_INSTANCING\nvWP=(instanceMatrix*vec4(position,1.)).xyz;vWN=normalize(mat3(instanceMatrix)*normal);\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf,vWP,vWN;uniform float wet,night;' + (ASSETS.low ? 'const float disp=0.;' : 'uniform float disp;') + 'uniform sampler2D detail;uniform highp sampler2DArray tSd,tSn;\n' + (ASSETS.low ? '' : TRACK_GLSL + 'float trkS=0.;float rut(vec2 p){vec4 t=track(p,0.);return t.r*trkS*.11+t.b*.40;}') + '\n// how far the ground lies below its surface, in metres: potholes and grit, or the joints between paving tiles\n' + LOCAL_GLSL + 'float dip(vec2 u,float k,vec2 gx,vec2 gy){' + (ASSETS.low ? '' : 'float q=rut(u);') + 'if(k==1.)return ' + (ASSETS.low ? '' : 'q+') + 'smoothstep(.76,.82,texture2DGradEXT(detail,u*.071+.11,gx*.071,gy*.071).g)*.12+(1.-texture2DGradEXT(detail,u*.31,gx*.31,gy*.31).r)*.014;return ' + (ASSETS.low ? '0.' : 'q') + ';}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vSurf.x>=0.)roughnessFactor=vSurf.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(vSurf.x>=0.)metalnessFactor=vSurf.y;'); s.uniforms.wet = WET; s.uniforms.trk = TRK; s.uniforms.trkC = TRKC; s.uniforms.night = NIGHT; s.uniforms.disp = DISP; s.uniforms.detail = { value: detailTex }; s.uniforms.tSd = { value: ASSETS.surf[0] }; s.uniforms.tSn = { value: ASSETS.surf[1] }; };
const surfMat = (m, more, key) => { m.onBeforeCompile = s => { surfVert(s); more && more(s); }; m.customProgramCacheKey = () => 'surf' + key; return m; };
// streets, plaster, grass: grain, stains and bumps come from world position; rain darkens them and fills puddles
const cityMore = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 an=abs(vWN);vec2 wu=an.y>.5?vWP.xz:an.x>.5?vWP.zy:vWP.xy;float kind=floor(vSurf.z+.5),upF=step(.7,vWN.y),nearF=1.-smoothstep(18.,60.,length(vViewPosition));
  ${ASSETS.low ? '' : `float snowy=step(.55,diffuseColor.r)*step(diffuseColor.r*1.04,diffuseColor.b);trkS=upF*max(step(.94,vSurf.x),snowy);vec4 pressed=upF>.5?track(wu,3.5):vec4(0.);`}
  float hole=0.;if(disp>.5&&upF>.5&&(kind==1.||kind==2.${ASSETS.low ? '' : '||vSurf.x>.94'})&&nearF>.01){
    vec2 gx=dFdx(wu),gy=dFdy(wu);vec3 pA=dFdx(-vViewPosition),pB=dFdy(-vViewPosition),gN=normalize(cross(pA,pB)),gV=normalize(vViewPosition);if(dot(gN,gV)<0.)gN=-gN;
    vec3 q1=cross(pB,gN),q2=cross(gN,pA);float dt=dot(pA,q1);vec2 dir=-vec2(dot(gV,(q1*gx.x+q2*gy.x)/dt),dot(gV,(q1*gx.y+q2*gy.y)/dt))/max(dot(gV,gN),.18);
    float mx=(kind==1.?.134:.016)${ASSETS.low ? '' : '+trkS*.11*smoothstep(.004,.05,pressed.r)+.40*smoothstep(.004,.05,pressed.b)'},t=0.,pt=0.,h=dip(wu,kind,gx,gy),ph=h;for(int i=0;i<12;i++){if(t>=h)break;pt=t;ph=h;t+=mx/12.;h=dip(wu+dir*t,kind,gx,gy);}
    if(t>0.){float a=ph-pt,b=t-h;t=mix(pt,t,clamp(a/max(a+b,1e-5),0.,1.));}wu+=dir*t*nearF;if(kind==1.)hole=smoothstep(.02,.1,t);
  }
  vec4 dA=texture2D(detail,wu*.31),dB=texture2D(detail,wu*.027+.37);float gh=dA.r*(kind==1.?.02:kind==3.?.07:kind>3.5?.003:vSurf.x>=0.&&vSurf.x<.5?.0008:.014),gap=0.;
  // photographed surfaces, laid in world space so nothing stretches
  float sc=kind<.5?.24:kind<1.5?.22:kind<2.5?.34:kind<3.5?.21:kind<4.5?.62:kind<5.5?.30:kind<6.5?.62:kind<7.5?.55:kind<8.5?.42:kind<9.5?.62:kind<10.5?.36:kind<11.5?.42:.40;
  vec2 tu=wu*sc,tx=dFdx(vWP.xz)*sc,ty=dFdy(vWP.xz)*sc;vec4 a4=texture(tSd,vec3(tu,kind));vec3 nr=texture(tSn,vec3(tu,kind)).rgb;
  ${ASSETS.low ? '' : `if(upF>.5&&(kind<1.5||kind==3.)){float two=smoothstep(.44,.56,texture2D(detail,wu*.043+.19).g+(dA.r-.5)*.22);if(two>.01){mat2 tr=mat2(.799,.602,-.602,.799)*.87;vec2 t2=tr*tu+vec2(.37,.71);a4=mix(a4,textureGrad(tSd,vec3(t2,kind),tr*tx,tr*ty),two);vec3 n2=textureGrad(tSn,vec3(t2,kind),tr*tx,tr*ty).rgb;n2.rg=vec2(dot(n2.rg-.5,vec2(.799,.602)),dot(n2.rg-.5,vec2(-.602,.799)))+.5;nr=mix(nr,n2,two);}}`}
  vec3 al=a4.rgb;float aoV=a4.a,rust=0.;
  al=pow(al,vec3(2.2));vec3 pc=diffuseColor.rgb;float lum=dot(pc,vec3(.3,.59,.11));
  if(kind==1.){float paint=step(.4,lum),wear=smoothstep(.30,.62,dA.r*.6+dB.g*.55+dot(al,vec3(1.1)));diffuseColor.rgb=mix(al*vec3(1.02,1.,.98),pc*.62,paint*wear*.85);}
  else if(kind==2.)diffuseColor.rgb=al*mix(vec3(1.),pc*1.9,.55);
  else if(kind==3.)diffuseColor.rgb=mix(al*vec3(.95,1.12,.72),pc*.42,.35);
  else if(kind<.5)diffuseColor.rgb=pc*(vSurf.x>=0.&&vSurf.x<.5?.92+.10*al.g:1.)*(vSurf.x>=0.&&vSurf.x<.5?vec3(1.):clamp(al*2.45,0.,1.35));
  else if(kind==4.||kind==12.)diffuseColor.rgb=al*1.15;
  else if(kind==5.)diffuseColor.rgb=pc*al*3.6;
  else if(kind==6.)diffuseColor.rgb=al*(.6+pc/max(lum,.03)*1.15);
  else if(kind==7.){rust=smoothstep(.50,.62,dB.g+(dA.r-.5)*.22);diffuseColor.rgb=mix(al*1.5,vec3(.17,.065,.025)*(.5+dA.r),rust);}
  else if(kind==8.){rust=1.-smoothstep(.035,.10,al.r);diffuseColor.rgb=mix(pc*clamp(al.r*5.2,.4,1.25),al*1.4+vec3(.02,.006,0.),rust);}
  else if(kind==9.)diffuseColor.rgb=pc*1.2*al*4.2;
  else if(kind==10.)diffuseColor.rgb=pc*clamp(al*2.1,0.,1.1);
  else diffuseColor.rgb=pc*al*3.4;
  diffuseColor.rgb*=.72+.56*dB.g;float dirt=(1.-smoothstep(.15,1.5,vWP.y+dA.g*.9))*(1.-upF)*(kind<.5||kind>3.5?1.:0.);diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.44,.36),dirt*.7);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.52,.44),hole);gh-=hole*.05;
  ${ASSETS.low ? '' : `vec4 tk=upF>.5?track(wu,0.):vec4(0.);{float r=tk.r*trkS,rim=exp(-pow((r-.17)/.10,2.))*step(.01,r);gh+=rim*.035-r*.10-tk.b*.50+exp(-pow((tk.b-.06)/.05,2.))*step(.004,tk.b)*.05;diffuseColor.rgb*=mix(vec3(1.),snowy>.5?vec3(.66,.74,.86):vec3(.62,.44,.30),smoothstep(.12,.55,r));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.085,.052)*(.35+dA.r*1.3),smoothstep(.03,.30,tk.b)*.92);diffuseColor.rgb*=1.-tk.g*(kind==1.?.72:.5);}`}
  float gnd=upF*step(.5,kind)*(1.-step(2.5,kind)),pud=gnd*wet*max(smoothstep(.5,.6,dB.g+(dA.r-.5)*.06),hole);float lk=gnd*(1.-step(1.5,kind))*(1.-wet),lv=dB.g+(dA.r-.5)*.05,damp=lk*smoothstep(.70,.75,lv);pud=max(pud,lk*smoothstep(.748,.775,lv));${ASSETS.low ? '' : 'if(kind==1.)pud*=1.-tk.r*.6;'}diffuseColor.rgb*=1.-wet*upF*.38-pud*.25-damp*.42;
  // street lamps stand at the same four spots on every block, so their light can be worked out in place
  vec2 cl=cityLocal(vWP.xz);if(night>.01&&max(abs(cl.x),abs(cl.y))<217.){vec2 lp=abs(mod(vWP.xz+210.,60.)-30.);float ly=5.8-vWP.y,la=0.;if(ly>0.){for(int i=0;i<2;i++){vec3 q=vec3(lp.x-(i==0?24.1:35.9),ly,lp.y-12.);float d2=dot(q,q);la+=pow(ly/sqrt(d2),2.)*26./(d2+8.);}}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.32)*la*night*mix(.3,1.,upF);}`)
  .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(vSurf.x>=0.)metalnessFactor=vSurf.y;if(kind>3.5){roughnessFactor=clamp(nr.b,.12,1.);if(kind==7.||kind==8.){roughnessFactor=mix(kind==7.?.24+nr.b*.3:.42,.92,rust);metalnessFactor*=1.-rust;}if(kind==10.)roughnessFactor=mix(.22,.6,nr.b);}else if(vSurf.y<.5&&roughnessFactor>.5)roughnessFactor=clamp(nr.b*(kind==1.?1.08:1.),.3,1.);roughnessFactor=mix(roughnessFactor,.42,wet*upF*.75);roughnessFactor=mix(roughnessFactor,.5,damp);roughnessFactor=mix(roughnessFactor,.04,pud);')
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if(vSurf.y<.5||kind>3.5){vec2 tn=(nr.rg*2.-1.)*(kind==0.?(vSurf.x>=0.&&vSurf.x<.5?.03:.75):kind>3.5?1.15:1.)*(1.-pud)*(1.-smoothstep(40.,110.,length(vViewPosition)));vec3 wT=an.y>.5?vec3(1.,0.,0.):an.x>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),wB=an.y>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);normal=normalize(normal+(viewMatrix*vec4(wT*tn.x+wB*tn.y,0.)).xyz);}
  {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),bmA=cross(sy,normal),bmB=cross(normal,sx);float dt=dot(sx,bmA);float h2=gh*nearF*(1.-pud);vec3 gr=sign(dt)*(dFdx(h2)*bmA+dFdy(h2)*bmB);normal=normalize(abs(dt)*normal-gr);}`)
  .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=aoV;reflectedLight.indirectSpecular*=aoV*aoV;')
  .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=1.-clamp(max(max(pud*.95,wet*upF*.34*(1.-smoothstep(.55,.95,roughnessFactor))),max(vSurf.x>=0.&&vSurf.x<.10?.55:0.,kind==10.?.34:0.)),0.,.98);'); };
const surfBall = (k, tint = '#fff', metal = 0) => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(tint).convertSRGBToLinear(), metalness: metal }); m.onBeforeCompile = s => { s.uniforms.tSd = { value: ASSETS.surf[0] }; s.uniforms.tSn = { value: ASSETS.surf[1] }; s.uniforms.lay = { value: k }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv*vec2(2.,1.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;uniform highp sampler2DArray tSd,tSn;uniform float lay;').replace('#include <color_fragment>', 'vec4 a4=texture(tSd,vec3(vB,lay));vec3 nr=texture(tSn,vec3(vB,lay)).rgb;diffuseColor.rgb*=pow(a4.rgb,vec3(2.2))*1.35;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(nr.b,.12,1.);').replace('#include <normal_fragment_maps>', 'vec2 tn=nr.rg*2.-1.;vec3 T=normalize(dFdx(-vViewPosition)*dFdy(vB.y)-dFdy(-vViewPosition)*dFdx(vB.y));normal=normalize(normal+T*tn.x+cross(normal,T)*tn.y);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=a4.a;reflectedLight.indirectSpecular*=a4.a;'); }; m.customProgramCacheKey = () => 'ball'; return m; };
const std = o => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, metalness: 0 }, o));
const MAT = {
  city: surfMat(std({ roughness: .88 }), cityMore, 'city'),
  scenery: surfMat(std({ roughness: .82 }), cityMore, 'city'),
  grass: (() => { const m = std({ roughness: .9 }); m.onBeforeCompile = s => { s.uniforms.windT = WIND; s.uniforms.trk = TRK; s.uniforms.trkC = TRKC; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float windT;' + (ASSETS.low ? '' : TRACK_GLSL)).replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + (ASSETS.low ? '' : 'vec4 tk=track((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz,2.);transformed.y*=1.-.86*clamp(smoothstep(.06,.4,tk.r)+smoothstep(.02,.15,tk.b),0.,1.);') + 'float gx=instanceMatrix[3].x*.5+instanceMatrix[3].z*.35;transformed.xz+=vec2(sin(windT*1.8+gx),cos(windT*1.3+gx*1.4))*.22*position.y;\n#endif'); }; m.customProgramCacheKey = () => 'grass'; return m; })(),
  plain: surfMat(std(), null, 'plain'),
  f: [facade(0), facade(1), facade(2)],
  shop: new THREE.MeshStandardMaterial({ roughness: .75, metalness: 0, map: shopTex, emissiveMap: shopTex, emissive: 0xffd9a8, emissiveIntensity: .1, side: THREE.DoubleSide }),
  sign: new THREE.MeshStandardMaterial({ roughness: .38, metalness: 0, map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: .12, side: THREE.DoubleSide }),
  paint: surfMat(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .42, metalness: .12, clearcoat: 1, clearcoatRoughness: .06 }), s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(vSurf.x>=0.)material.clearcoat=0.;'); }, 'paint'),
  glow: new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true, side: THREE.DoubleSide }),
  lamp: new THREE.MeshStandardMaterial({ roughness: .4, color: 0xfff2cc, emissive: 0xffc566, emissiveIntensity: 0 })
};

// ---------- scene ----------
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffc58a, 70, 330);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a5a5a, .6), sun = new THREE.DirectionalLight(0xffe0b0, .9);
// Two sun shadow maps: a sharp one around the player and a wide one for the rest of the view.
// sunFar gives no light of its own, it only carries the second map.
const NEAR = 27, FAR = 170, sunFar = new THREE.DirectionalLight(0, 0);
for (const [l, half, far, bias, nb] of [[sun, NEAR, 320, -.00022, .035], [sunFar, FAR, 640, -.0005, .3]]) { l.castShadow = true; { const q = ASSETS.low ? 1024 : ASSETS.mid || l !== sun ? 2048 : 3072; l.shadow.mapSize.set(q, q); } l.shadow.bias = bias; l.shadow.normalBias = nb; Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far }); }
sunFar.shadow.autoUpdate = false;
// keep each map locked to its own texel grid, so shadow edges do not crawl as the player moves
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _d = new THREE.Vector3();
function aim(l, x, z, half, dist, dx, dy, dz) {
  _d.set(dx, dy, dz).normalize(); _r.set(0, 1, 0).cross(_d).normalize(); _u.copy(_d).cross(_r); const px = half * 2 / l.shadow.mapSize.x, a = x * _r.x + z * _r.z, b = x * _u.x + z * _u.z;
  l.target.position.set(x, 0, z).addScaledVector(_r, Math.round(a / px) * px - a).addScaledVector(_u, Math.round(b / px) * px - b); l.position.copy(l.target.position).addScaledVector(_d, dist);
}
scene.add(hemi, sun, sun.target, sunFar, sunFar.target); // the shadow filter expects sun first, sunFar second
const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, ct: { value: 0 }, cover: { value: 0 }, nk: { value: 0 }, lut: { value: Atmos.tex }, sunP: { value: Atmos.sunP } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,bot,sun,glow;uniform float ct,cover,nk;uniform sampler2D lut;uniform vec3 sunP;
    float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.55);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float up=clamp(v.y,0.,1.);vec3 c=mix(bot,top,1.-exp(-up*3.4));float s=max(dot(v,sun),0.);c=mix(c,bot*1.12,exp(-up*9.)*.55);{vec2 a=normalize(v.xz+1e-5),b=normalize(sunP.xz+1e-5);vec3 air=texture2D(lut,vec2(acos(clamp(dot(a,b),-1.,1.))/3.14159265,sqrt(up)*.984+.008)).rgb;float w=max(nk*.85,cover*.8);c=mix(air,c,w)+c*nk*(1.-w)*.0;}c+=glow*(pow(s,6.)*.05+pow(s,48.)*.12)*(1.-nk*.4);
      float disc=smoothstep(.99975,.99988,s);
      if(v.y>.005){vec2 p=v.xz/(v.y+.16);vec2 q=p*1.25+ct*vec2(.006,.0025);float w=fb(q+fb(q*1.7)*.35),lo=mix(.53,.30,cover),a=smoothstep(lo,lo+.24,w);float thick=smoothstep(lo+.03,lo+.42,w),lit=clamp((w-fb(q+sun.xz*.16+.02))*5.+.55,0.,1.);
        vec3 sh=mix(top,bot,.55)*.62+.02,li=bot*.55+glow*.62+.10*(1.-nk);vec3 cl=mix(sh,li,lit*(1.-thick*.55));cl+=glow*pow(s,14.)*(1.-thick)*.8;float fade=smoothstep(.015,.17,v.y);c=mix(c,cl,a*fade*.92);disc*=1.-a*fade;
        float ci=fb(p*vec2(.55,2.4)+7.+ct*.002);c=mix(c,li*1.05,smoothstep(.52,.85,ci)*.30*fade*(1.-a)*(1.-cover));}
      if(nk>.05&&v.y>0.){vec2 u=v.xz/(v.y+.3)*70.,g=floor(u);vec3 k=fract(vec3(g.xyx)*vec3(.1031,.1030,.0973));k+=dot(k,k.yzx+33.33);k=fract((k.xxy+k.yzz)*k.zyx);float on=step(.955,k.x),big=fract(k.x*971.),r=length(u-g-.25-.5*k.yz),w=max(fwidth(u.x)+fwidth(u.y),.05)*.6;c+=on*smoothstep(w+.04+.05*big,0.,r)*(.25+1.3*big*big*big)*(.8+.2*sin(ct*3.+k.y*40.))*mix(vec3(.65,.78,1.),vec3(1.,.86,.68),k.z)*nk*(1.-cover)*smoothstep(0.,.3,v.y);}
      c+=glow*disc*mix(14.,3.,nk);gl_FragColor=vec4(c,1.);\n#include <encodings_fragment>\n}`
}));
sky.renderOrder = -1; scene.add(sky);
const hillMat = new THREE.MeshBasicMaterial({ color: 0, fog: false }), hills = new THREE.Mesh(new THREE.BufferGeometry(), hillMat); {
  const g = new Geo(), n = 260, H = k => { const a = k / n * 6.2832, w = (f, p) => Math.sin(a * f + p); return 46 + 26 * w(3, 1) + 18 * Math.abs(w(7, 2.2)) + 13 * w(11, .4) + 8 * Math.abs(w(23, 1.7)) + 5 * w(41, 3) + 2.6 * w(83, .9); }; for (let k = 0; k < 130; k++) rnd(); // the same count of draws as before keeps the first city's layout
  // ridged ground instead of a cut-out: rows of points climb to the skyline, with side valleys, and each slope is shaded by its own tilt
  const P = [], Q = [], CO = [], ROW = 12, Lx = .55, Ly = .62, Lz = .56; for (const [r, m, o, d] of [[700, 1, 0, 150], [610, .5, 90, 90]]) { const at = (k, j) => { const a = k / n * 6.2832, t = j / ROW, f = Math.abs(Math.sin(a * 38 + Math.sin(t * 5 + k) * .5 + o)) * .6 + Math.abs(Math.sin(a * 81 + t * 7)) * .4, h = -14 + (H(k + o) * m + 14) * Math.pow(t, .8) * (1 - .30 * f * Math.sin(Math.min(1, t * 1.02) * Math.PI)); return [Math.cos(a) * (r - d * (1 - t)), h, Math.sin(a) * (r - d * (1 - t))]; }, b = P.length / 3; for (let k = 0; k <= n; k++) for (let j = 0; j <= ROW; j++) { const p = at(k % n, j), u = at((k + 1) % n, j), v = at(k % n, j + .5), e = [u[0] - p[0], u[1] - p[1], u[2] - p[2]], q = [v[0] - p[0], v[1] - p[1], v[2] - p[2]]; let nx = q[1] * e[2] - q[2] * e[1], ny = q[2] * e[0] - q[0] * e[2], nz = q[0] * e[1] - q[1] * e[0]; const l = (hyp(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1), c = .80 + .42 * clamp((nx * Lx + ny * Ly + nz * Lz) / l, -.3, 1), haze = 1 - j / ROW, w = (m < 1 ? .86 : 1); P.push(...p); CO.push(...[.90, .98, .94].map(z => lerp(c * w * z, 1.06, haze * .6))); } for (let k = 0; k < n; k++) for (let j = 0; j < ROW; j++) { const q = b + k * (ROW + 1) + j; Q.push(q, q + 1, q + ROW + 1, q + 1, q + ROW + 2, q + ROW + 1); } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3)); hg.setIndex(Q); hillMat.vertexColors = true; hillMat.side = THREE.DoubleSide;
  hills.geometry = hg; hills.scale.set(1.5, 1.25, 1.5); hills.frustumCulled = false; scene.add(hills);
}
const sea = new THREE.Mesh(new THREE.PlaneGeometry(4800, 4800, ASSETS.low ? 110 : 200, ASSETS.low ? 110 : 200), new THREE.MeshStandardMaterial({ color: 0x1f8a96, roughness: .16, metalness: 0, normalMap: (() => { const c = canvas(256, 256), g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { d.data.fill(noiseData[i * 2 + 1] * 255, i * 4, i * 4 + 3); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); const t = normalFrom(c, 7, 0); t.repeat.set(277, 277); return t; })() }));
const SEAT = { value: 0 }, SEAO = { value: new THREE.Vector2() };
// [direction x, z, height, speed, where it fades out]: two long swells, then shorter waves that only exist near the camera
const WAVES = [[.05, -.028, .32, .9, 0, -8.4], [-.024, -.061, .26, .7, 0, -18.3], [.42, .23, .055, 1.55, 1, 1.3], [-.31, .55, .042, 1.8, 1, 4.1], [.83, -.52, .028, 2.4, 1, 2.2], [.35, 1.05, .022, 2.75, 1, 5.7]];
const WAVE_GLSL = 'vec3 waves(vec2 p,float dist){float n=1.-smoothstep(28.,75.,dist),a;vec3 r=vec3(0.);' + WAVES.map(([x, z, h, s, f, o]) => `a=p.x*${x.toFixed(4)}+p.y*${z.toFixed(4)}+seaT*${s.toFixed(3)}+${o.toFixed(3)};r+=vec3(sin(a),cos(a)*${x.toFixed(4)},cos(a)*${z.toFixed(4)})*${h.toFixed(4)}${f ? '*n' : ''};`).join('') + 'return r;}\n', waveH = (x, z) => { let y = 0; const t = SEAT.value; for (const [a, b, h, s, , o] of WAVES) y += h * Math.sin(a * x + b * z + t * s + o); return y; };
const WATER_GLSL = `varying vec3 vWat;uniform float seaT;
  vec2 ripple(vec2 p,float t){vec2 g=vec2(0.);float a=1.,f=1.;for(int i=0;i<5;i++){float k=float(i),q=k*2.399+.6;vec2 d=vec2(cos(q),sin(q));g+=d*cos(dot(p,d)*f*2.1+t*(1.1+k*.37)+k*1.7)*a;a*=.72;f*=1.62;}return g;}
  float caust(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){float k=float(i);q+=vec2(sin(q.y*1.7+t*1.1+k),cos(q.x*1.6-t*.9+k*2.))*.42;c+=pow(1.-abs(sin(q.x*1.9+q.y*1.3+t*.6+k*1.3)),6.);}return c*.62;}
  vec3 refr(vec3 V,vec2 g,float amp){return refract(V,normalize(vec3(-g.x*amp,1.,-g.y*amp)),.7502);}
`;
// rings spreading from strokes and splashes: x, z, age, strength
const RIPS = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 99, 0)), UNDERU = { uC: { value: null }, uD: { value: null }, uP: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector2(1, 1) }, uOn: { value: 0 }, rips: { value: RIPS } }; let ripN = 0;
const ringAt = (x, z, k) => { if (!ASSETS.low) HITS.push([x, z, k]); RIPS[ripN++ % RIPS.length].set(x, z, 0, k); }, ringStep = dt => { for (const r of RIPS) r.z += dt; };
// open sea only: small moving ripples, rings, foam along the walls, light glowing through the crests, and whatever is below the surface
const SIM_GLSL = ASSETS.low ? 'float simH(vec2 p){return 0.;}vec2 simG(vec2 p){return vec2(0.);}float simF(vec2 p){return 0.;}' : 'uniform sampler2D sim;uniform vec3 simC;float simK(vec2 p){vec2 d=abs(p-simC.xy);return simC.z*(1.-smoothstep(15.,18.5,max(d.x,d.y)));}float simH(vec2 p){float k=simK(p);return k<=0.?0.:textureLod(sim,p/38.4,0.).r*k;}vec2 simG(vec2 p){float k=simK(p);if(k<=0.)return vec2(0.);vec2 e=vec2(.15,0.);return vec2(textureLod(sim,(p+e)/38.4,0.).r-textureLod(sim,(p-e)/38.4,0.).r,textureLod(sim,(p+e.yx)/38.4,0.).r-textureLod(sim,(p-e.yx)/38.4,0.).r)/.30*k;}float simF(vec2 p){float k=simK(p);return k<=0.?0.:abs(textureLod(sim,p/38.4,0.).g)*k;}';
const OPEN_GLSL = SIM_GLSL + `uniform sampler2D uC,uD;uniform vec3 uP;uniform vec2 uR;uniform float uOn;uniform vec4 rips[10];
  vec2 rings(vec2 p){vec2 g=vec2(0.);for(int i=0;i<10;i++){float t=rips[i].z;if(t>4.5)continue;vec2 d=p-rips[i].xy;float l=length(d)+1e-3,w=.16+t*.10,x=(l-t*1.15)/w;if(abs(x)>4.)continue;g+=d/l*sin(x*3.4)*exp(-x*x*.42)*rips[i].w*exp(-t*1.05)*smoothstep(0.,.12,t+.05);}return g;}
  vec2 chopN(vec2 p,sampler2D n){return texture2D(n,p*.19+seaT*vec2(.023,.034)).xy+texture2D(n,p.yx*.37-seaT*vec2(.031,.018)).xy+.6*texture2D(n,p*.83+seaT*vec2(-.05,.06)).xy-1.3;}`;
function clearWater(m, floor, refl) { // floor: glsl that gives the floor colour and depth
  m.onBeforeCompile = s => { s.uniforms.seaT = SEAT; m.userData.more && m.userData.more(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWat;').replace('#include <project_vertex>', '#include <project_vertex>\nvWat=(modelMatrix*vec4(transformed,1.)).xyz;');
    const EP = THREE.ShaderChunk.envmap_physical_pars_fragment, EQ = 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );'; // a wave facing you mirrors the low sky, never the ground
    s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', EP.replace(EQ, EQ + 'reflectVec=normalize(vec3(reflectVec.x,abs(reflectVec.y)+.10,reflectVec.z));')).replace('#include <common>', '#include <common>\n' + LOCAL_GLSL + WATER_GLSL + (floor.open ? OPEN_GLSL : '')).replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 V=normalize(vWat-cameraPosition);float dist=length(vWat-cameraPosition),calm=1./(1.+dist*.035);vec2 rp=ripple(vWat.xz,seaT);vec3 T=refr(V,rp,.055*calm);float dep=.5;vec3 deep=vec3(.010,.060,.070),fl=vec3(.3);vec2 q=vWat.xz;${floor.depth}
       float L=min(dep/max(-T.y,.12),40.);q=vWat.xz+T.xz*L;${floor.colour}
       fl*=.62+caust(q*1.15,seaT)*1.15*exp(-dep*.35)*smoothstep(90.,20.,dist);vec3 ab=exp(-L*${floor.absorb});diffuseColor.rgb=fl*ab+deep*(1.-ab);}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec2 rp=ripple(vWat.xz,seaT)*${floor.chop}/(1.+length(vViewPosition)*.05);normal=normalize(normal+(viewMatrix*vec4(-rp.x,0.,-rp.y,0.)).xyz);}`).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=' + (1 - refl).toFixed(2) + ';');
    if (floor.open) { Object.assign(s.uniforms, UNDERU); s.fragmentShader = s.fragmentShader.replace('normal=normalize(normal+(viewMatrix*vec4(-rp.x,0.,-rp.y,0.)).xyz);', 'rp+=chopN(vWat.xz,normalMap)*.42/(1.+length(vViewPosition)*.030)+rings(vWat.xz)*' + (ASSETS.low ? '.5' : '.16') + '+simG(vWat.xz)*1.15;normal=normalize(normal+(viewMatrix*vec4(-rp.x,0.,-rp.y,0.)).xyz);').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {float D=length(vWat-cameraPosition),zs=vViewPosition.z;vec2 sl=abs(cityLocal(vWat.xz));float off=max(sl.x,sl.y)-227.;vec2 sg=simG(vWat.xz),rg=rings(vWat.xz)*${ASSETS.low ? '1.' : '.35'}+sg*.8;
       if(uOn>.5){vec2 s0=gl_FragCoord.xy/uR,rp=ripple(vWat.xz,seaT)*.55+chopN(vWat.xz,normalMap)*2.2+rg*2.6;float z0=uP.x/(uP.y-texture2D(uD,s0).x*uP.z);vec2 s1=s0+rp*vec2(.0075,.011)*clamp((z0-zs)*2.5,0.,1.)*min(1.,5./zs);float z=uP.x/(uP.y-texture2D(uD,s1).x*uP.z);if(z<zs||z>uP.y*.5){s1=s0;z=z0;}
         if(z>zs&&z<uP.y*.5){float L=(z-zs)*D/zs;vec3 ab=exp(-L*vec3(.78,.20,.17));float cs=.86+.40*caust(vWat.xz*1.7,seaT)*exp(-L*.6);totalEmissiveRadiance+=min(texture2D(uC,s1).rgb,vec3(6.))*ab*cs*.94;diffuseColor.rgb*=1.-ab*.95;}}
       #if NUM_DIR_LIGHTS > 0
       vec3 Ls=(vec4(directionalLights[0].direction,0.)*viewMatrix).xyz,Vd=(vWat-cameraPosition)/D;float cr=smoothstep(-.10,.62,vWat.y+1.6);totalEmissiveRadiance+=vec3(.030,.200,.170)*directionalLights[0].color*cr*(.10+.55*pow(max(dot(normalize(Vd.xz),normalize(Ls.xz)),0.),3.))*.35;
       #endif
       float lap=.55+.45*sin(seaT*.9+(sl.x+sl.y)*.35),fo=smoothstep(1.5+lap,.0,off)*smoothstep(.42,.95,caust(vWat.xz*1.25,seaT*.7)+.62*smoothstep(.9,.0,off))+min(.5,dot(rg,rg)*1.1)+smoothstep(1.1,3.4,simF(vWat.xz)+length(sg)*.8)*.45*smoothstep(.25,.75,caust(vWat.xz*2.1,seaT*.8)+.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.87,.88),clamp(fo,0.,.85)*smoothstep(120.,30.,D));}`); } }; m.customProgramCacheKey = () => 'water' + refl + floor.absorb + floor.chop + (floor.open ? 'o' : ''); return m;
}
sea.material.userData.more = s => { s.uniforms.seaO = SEAO; Object.assign(s.uniforms, SIMU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float seaT;uniform vec2 seaO;' + SIM_GLSL + WAVE_GLSL).replace('#include <uv_vertex>', 'vUv=(uvTransform*vec3((position.xy+vec2(seaO.x,-seaO.y-300.))/4800.+.5,1.)).xy;').replace('#include <beginnormal_vertex>', 'vec2 wp=vec2(position.x+seaO.x,-position.y+seaO.y);vec3 sw=waves(wp,length(wp-cameraPosition.xz));vec3 objectNormal=normalize(vec3(-sw.y,sw.z,1.));').replace('#include <begin_vertex>', 'vec3 transformed=vec3(position.xy,position.z+sw.x+simH(wp));'); };
// the water is a disc that travels with you: fine rings close by for real waves, wide ones out to the horizon
sea.geometry = (() => { const A = ASSETS.low ? 72 : ASSETS.mid ? 110 : 168, P = [0, 0, 0], I = [], RR = []; for (let r = .6, d = .6; r < 2500; r += d, d = Math.max(ASSETS.low ? 1.4 : .75, r * (ASSETS.low ? .11 : .052))) RR.push(r); RR.push(2500); RR.forEach(r => { for (let k = 0; k < A; k++) { const a = k / A * 6.283185; P.push(Math.cos(a) * r, Math.sin(a) * r, 0); } }); for (let k = 0; k < A; k++) I.push(0, 1 + k, 1 + (k + 1) % A); for (let i = 0; i < RR.length - 1; i++) for (let k = 0; k < A; k++) { const a = 1 + i * A + k, b = 1 + i * A + (k + 1) % A; I.push(a, a + A, b, b, a + A, b + A); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g; })(); sea.frustumCulled = false;
const seaFollow = c => { const x = Math.round(c.x / 1.5) * 1.5, z = Math.round(c.z / 1.5) * 1.5; SEAO.value.set(x, z); sea.position.set(x, -1.6, z); };
clearWater(sea.material, { open: 1, chop: '.020', absorb: 'vec3(.50,.125,.10)', depth: 'vec2 sl=abs(cityLocal(vWat.xz));float off=max(sl.x,sl.y)-227.;dep=1.7+max(off,0.)*.21+.4*sin(vWat.x*.11)*sin(vWat.z*.09);deep=mix(vec3(.010,.105,.112),vec3(.004,.040,.060),smoothstep(6.,80.,off));', colour: 'float gr=fract(sin(dot(floor(q*3.),vec2(12.9,78.2)))*43758.5);fl=mix(vec3(.46,.36,.22),vec3(.36,.28,.17),.5+.5*sin(q.x*.9+sin(q.y*.7)*2.))*(.9+.2*gr);' }, .9);
sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.6, -300); scene.add(sea);

// ---------- city ----------
const solids = [], sid = (i, j) => (j + 10) * 28 + i + 10; for (let i = 0; i < 28 * 18; i++) solids.push(null); // blocks by map-wide number
const poolMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, metalness: 0, normalMap: sea.material.normalMap, normalScale: new THREE.Vector2(.10, .10) }), POOL = clearWater(poolMat(), { chop: '.022', absorb: 'vec3(.62,.13,.10)', depth: 'dep=.72;deep=vec3(.012,.085,.10);', colour: 'vec2 tl=q/.32,tf=abs(fract(tl)-.5);float h1=fract(sin(dot(floor(tl),vec2(12.9,78.2)))*43758.5);fl=mix(mix(vec3(.10,.36,.42),vec3(.22,.52,.56),h1),vec3(.62,.66,.62),smoothstep(.455,.485,max(tf.x,tf.y)));' }, .92),
  LAGOON = clearWater(poolMat(), { chop: '.030', absorb: 'vec3(.80,.30,.42)', depth: 'dep=1.15+.35*sin(vWat.x*.31)*sin(vWat.z*.27);deep=vec3(.012,.052,.045);', colour: 'float pb=fract(sin(dot(floor(q*4.2),vec2(12.9,78.2)))*43758.5),pr=length(fract(q*4.2)-.5);fl=mix(vec3(.20,.17,.11),mix(vec3(.26,.24,.20),vec3(.42,.38,.31),pb),smoothstep(.46,.34,pr));' }, .9), ICE = new THREE.MeshStandardMaterial({ color: new THREE.Color('#bcd6e2').convertSRGBToLinear(), roughness: .12 }), movers = [], blockMeshes = [];
const chai = [];     // tea stalls: [x,z]
const mapRects = []; // for the minimap
const WALLS = ['#d9a48c', '#dcb873', '#8fb5ab', '#cf9399', '#9db0c4', '#e0d0b0', '#c9805f', '#b3a0b8', '#b3bf98', '#d8cbb8'];
const AWN = ['#a82a4e', '#c98a22', '#1f7a74', '#34569a', '#a5341f'];
// trees: a trunk that forks into branches, with sprays of photographed leaves
function treeGeo(k, far) {
  let sd = 31 + k * 17; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, W = { p: [], n: [], u: [], i: [] }, L = { p: [], n: [], u: [], i: [] }, C = new THREE.Vector3(0, 3.55, 0), V = (x, y, z) => new THREE.Vector3(x, y, z), tips = [];
  const limb = (a, d, r0, r1, len, seg, sides, bend) => { const p = a.clone(), dir = d.clone().normalize(), b = W.p.length / 3, x = V(1, 0, 0).cross(dir).normalize(), pts = []; if (x.lengthSq() < .01) x.set(0, 0, 1); for (let i = 0; i <= seg; i++) { const t = i / seg, r = r0 + (r1 - r0) * t, y = dir.clone().cross(x).normalize(); x.copy(y).cross(dir).normalize(); for (let j = 0; j <= sides; j++) { const q = j / sides * 6.2832, fl = r * (1 + (len > 1.8 && i === 0 ? .45 : 0) + .10 * Math.sin(q * 3 + k + t * 4)), n = x.clone().multiplyScalar(Math.cos(q)).addScaledVector(y, Math.sin(q)); W.p.push(p.x + n.x * fl, p.y + n.y * fl, p.z + n.z * fl); W.n.push(n.x, n.y, n.z); W.u.push(j / sides * Math.max(1, Math.round(r0 * 7)), t * len * .55); } pts.push(p.clone()); if (i < seg) { p.addScaledVector(dir, len / seg); dir.addScaledVector(V(rn() - .5, bend, rn() - .5), .22).normalize(); } } for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const q = b + i * (sides + 1) + j; W.i.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); } return [pts, dir]; };
  const [tr, td] = limb(V(0, -.15, 0), V((rn() - .5) * .25, 1, (rn() - .5) * .25), .24, .15, 2.1, far ? 3 : 7, far ? 5 : 11, .1), fork = tr[tr.length - 1];
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + rn() * .6, up = .55 + rn() * .7, o = tr[tr.length - 1 - (i % 3 === 2 && !far ? 2 : 0)], [q, d] = limb(o, V(Math.cos(a), up, Math.sin(a)), .10, .045, 1.35 + rn() * .5, far ? 2 : 5, far ? 3 : 7, .25); tips.push(...q.slice(-2)); if (!far) for (let j = 0; j < 3; j++) { const b2 = a + (j - 1) * .8 + (rn() - .5) * .4, [r] = limb(q[2 + j % 3], V(Math.cos(b2), .35 + rn() * .9, Math.sin(b2)), .045, .012, .85 + rn() * .45, 3, 4, .2); tips.push(...r.slice(-2)); } }
  const card = (c, s, n0) => { const o = c.clone().sub(C).normalize(), d = o.clone().add(V(rn() - .5, rn() * .7 - .15, rn() - .5)).normalize(), x = V(rn() - .5, rn() - .5, rn() - .5).cross(d).normalize(), b = L.p.length / 3, nn = o.clone().multiplyScalar(.85).add(V(0, .45, 0)).normalize(); for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const p = c.clone().addScaledVector(x, u * s * .5).addScaledVector(d, (v - .3) * s); L.p.push(p.x, p.y, p.z); const m = nn.clone().addScaledVector(p.clone().sub(C).normalize(), .6).normalize(); L.n.push(m.x, m.y, m.z); L.u.push(u * .5 + .5, 1 - v); } L.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const N = far ? 64 : ASSETS.mid ? 190 : 250; for (let i = 0; i < N; i++) { let c; if (i % 2 && tips.length) { c = tips[i * 7 % tips.length].clone().add(V((rn() - .5) * .7, (rn() - .3) * .6, (rn() - .5) * .7)); } else { const a = rn() * 6.283, y = rn() * 1.7 - .55, q = Math.sqrt(Math.max(0, 1 - y * y * .8)), l = .62 + rn() * .38, lob = 1 + .16 * Math.sin(a * 3 + k * 2); c = V(Math.cos(a) * q * 2.05 * l * lob, C.y + y * 1.45 * l, Math.sin(a) * q * 2.05 * l * lob); } card(c, (far ? 1.6 : ASSETS.mid ? 1.05 : .86) + rn() * .45); }
  const G = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); return g; }; return [G(W), G(L)];
}
function palmGeo(far) {
  const W = { p: [], n: [], u: [], i: [] }, L = { p: [], n: [], u: [], i: [] }, H = 5.2, sd = far ? 6 : 12, sg = far ? 4 : 22, cx = t => .55 * t * t; for (let i = 0; i <= sg; i++) { const t = i / sg, r = (.19 - .07 * t + .10 * Math.exp(-t * 14)) * (far ? 1 : 1 + .06 * (i % 2)); for (let j = 0; j <= sd; j++) { const a = j / sd * 6.283; W.p.push(cx(t) + Math.cos(a) * r, t * H, Math.sin(a) * r); W.n.push(Math.cos(a), .1, Math.sin(a)); W.u.push(j / sd * 2, t * 5); } } for (let i = 0; i < sg; i++) for (let j = 0; j < sd; j++) { const q = i * (sd + 1) + j; W.i.push(q, q + sd + 1, q + 1, q + 1, q + sd + 1, q + sd + 2); }
  const n = far ? 11 : 20, m = far ? 4 : 9; for (let k = 0; k < n; k++) { const a = k * 2.39996, lift = .95 - k / n * 1.35, len = 2.35 + (k % 3) * .22, b = L.p.length / 3, dx = Math.cos(a), dz = Math.sin(a); for (let i = 0; i <= m; i++) { const t = i / m, r = t * len * (1 - .12 * t), y = H + lift * r * .75 - (.30 + .10 * (1 - lift)) * r * r * .62, w = .52; for (const s of [-1, 0, 1]) { L.p.push(cx(1) + dx * r - dz * s * w, y - Math.abs(s) * .20, dz * r + dx * s * w); L.n.push(dx * .25 - dz * s * .35, .9, dz * .25 + dx * s * .35); L.u.push(s * .5 + .5, 1 - t); } } for (let i = 0; i < m; i++) for (const s of [0, 1]) { const q = b + i * 3 + s; L.i.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); } }
  const G = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); return g; }; return [G(W), G(L)];
}
const sway = 'float gx=instanceMatrix[3].x*.5+instanceMatrix[3].z*.35;transformed.xz+=vec2(sin(windT*1.3+gx+position.y*.6),cos(windT*1.05+gx*1.4+position.x))*.022*max(position.y-1.2,0.);transformed.y+=sin(windT*2.3+position.x*3.+gx)*.012*step(1.5,position.y);';
function leafMat(map, cut) { const m = new THREE.MeshStandardMaterial({ map, alphaTest: cut, side: THREE.DoubleSide, roughness: .62, envMapIntensity: .55 }), V = s => { s.uniforms.windT = WIND; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float windT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + sway); };
  m.onBeforeCompile = s => { V(s); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if(diffuseColor.a<alphaTest_())discard;').replace('#include <common>', '#include <common>\nfloat alphaTest_(){return ' + cut.toFixed(2) + '*(1.-.55*smoothstep(12.,60.,length(vViewPosition)));}').replace('varying vec3 vViewPosition;', '').replace('#include <common>', 'varying vec3 vViewPosition;\n#include <common>').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    {float b=pow(clamp(dot(-geometry.viewDir,directionalLights[0].direction)*.5+.5,0.,1.),4.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.25,.45)*directionalLights[0].color*(.04+.13*b);}
    #endif`); }; m.customProgramCacheKey = () => 'leaf' + cut; const d = m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: cut }); d.onBeforeCompile = V; d.customProgramCacheKey = () => 'leafd'; return m; }
function needleTex() { // one fir bough: a twig, side twigs, hundreds of needles and a little settled snow
  const c = document.createElement('canvas'), W = 256, H = 512; c.width = W; c.height = H; const g = c.getContext('2d'); let z = 7; const R = () => (z = z * 16807 % 2147483647) / 2147483647; g.lineCap = 'round'; g.fillStyle = 'rgba(52,84,58,0.004)'; g.fillRect(0, 0, W, H);
  const twig = (x, y, a, len, n) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; for (let i = 0; i < n; i++) { const u = i / n, px = x + (ex - x) * u, py = y + (ey - y) * u, k = (13 + R() * 9) * (1 - u * .45); for (const s of [-1, 1]) { const b = a + s * (.55 + R() * .5), v = R(); g.strokeStyle = `rgb(${44 + v * 46 | 0},${82 + v * 58 | 0},${56 + v * 34 | 0})`; g.lineWidth = 2.1; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * k, py + Math.sin(b) * k); g.stroke(); } } g.strokeStyle = '#5d4936'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); return [ex, ey]; };
  for (let i = 0; i < 17; i++) { const y = 4 + i * 27, l = (i < 2 ? 70 : 112) * (1 - Math.pow(i / 18, 1.7)) + 8; for (const s of [-1, 1]) twig(W / 2, y, Math.PI / 2 - s * (.98 - i * .018), l, 12 + l * .32 | 0); } twig(W / 2, 0, Math.PI / 2, 490, 120);
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 150; i++) { const y = R() * H, x = W / 2 + (R() + R() - 1) * 95 * (1 - y / H * .7); g.fillStyle = `rgba(238,244,250,${.35 + R() * .5})`; g.beginPath(); g.ellipse(x, y, 3 + R() * 8, 2 + R() * 5, R() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
function pineGeo(far) { // straight trunk, ring after ring of drooping boughs
  const W = { p: [], n: [], u: [], i: [] }, L = { p: [], n: [], u: [], i: [] }, H = 8.4, sd = far ? 5 : 9; for (const t of [0, 1]) for (let j = 0; j <= sd; j++) { const a = j / sd * 6.283, r = .2 - .17 * t; W.p.push(Math.cos(a) * r, t * H, Math.sin(a) * r); W.n.push(Math.cos(a), 0, Math.sin(a)); W.u.push(j / sd * 2, t * 6); } for (let j = 0; j < sd; j++) W.i.push(j, j + sd + 1, j + 1, j + 1, j + sd + 1, j + sd + 2);
  const T = far ? 10 : 22, M = far ? 2 : 4; for (let k = 0; k < T; k++) { const t = k / (T - 1), y = .95 + t * 7.35, R = 2.3 * Math.pow(1 - t, .86) + .3, n = far ? 6 : 9 - (t * 4 | 0); for (let q = 0; q < n; q++) { const a = (q + .35 * Math.sin(k * 5.1 + q * 2.3)) / n * 6.283 + k * 1.1, dx = Math.cos(a), dz = Math.sin(a), len = R * (.8 + .32 * ((q * 7 + k * 3) % 5) / 5), w = (far ? .62 : .5) * (.35 + len * .42), b = L.p.length / 3;
    for (let i = 0; i <= M; i++) { const u = i / M, x = u * len, h = y + .22 * x - .2 * x * x * (1.15 - t * .5) + .1 * u * u * u * len; for (const s of [-1, 0, 1]) { const sag = s ? .2 * w : 0; L.p.push(dx * x - dz * s * w, h - sag, dz * x + dx * s * w); const nx = dx * .62 - dz * s * .35, nz = dz * .62 + dx * s * .35, m = hyp(nx, .8, nz); L.n.push(nx / m, .8 / m, nz / m); L.u.push(s * .5 + .5, 1 - u); } }
    for (let i = 0; i < M; i++) for (const o of [0, 1]) { const c = b + i * 3 + o; L.i.push(c, c + 3, c + 1, c + 1, c + 3, c + 4); } } }
  const G = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); return g; }; return [G(W), G(L)];
}
const LEAF = leafMat(ASSETS.tex.leaf, .42), FROND = leafMat(ASSETS.tex.frond, .40), PINE = leafMat(needleTex(), .36), BARK = new THREE.MeshStandardMaterial({ roughness: .95 }); PINE.roughness = .9; PINE.envMapIntensity = .3;
BARK.onBeforeCompile = s => { s.uniforms.bd = { value: ASSETS.tex.bark_d }; s.uniforms.bn = { value: ASSETS.tex.bark_n }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;uniform sampler2D bd,bn;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=pow(texture2D(bd,vB).rgb,vec3(2.2))*vec3(1.05,.92,.82);').replace('#include <normal_fragment_maps>', 'vec2 tn=texture2D(bn,vB).rg*2.-1.;vec3 T=normalize(dFdx(-vViewPosition)*dFdy(vB.y)-dFdy(-vViewPosition)*dFdx(vB.y));normal=normalize(normal+T*tn.x*1.1+cross(normal,T)*tn.y*1.1);'); }; BARK.customProgramCacheKey = () => 'bark';
const leaves = []; // canopies the camera should stay out of: [x, z, radius, bottom, top]
// ---------- instancing: one shape, many copies, one draw call ----------
const _s = new THREE.Vector3(), solo = f => { const g = new Geo(); f(g); return g.geometry(); };
class Copies { // fixed scenery. Each frame only the copies in view are sent, and distant ones use a simpler shape
  constructor(near, far, mat, lod = 55, cast = true) { Object.assign(this, { near, far, mat, lod, cast, items: [], groups: new Map() }); }
  add(x, y, z, sx, sy, sz, col = '#fff', rx = 0, ry = 0, rz = 0, r = Math.max(sx, sy, sz)) { const gk = Math.floor(x / 60) * 4096 + Math.floor(z / 60); let q = this.groups.get(gk); if (!q) this.groups.set(gk, q = { x: Math.floor(x / 60) * 60 + 30, z: Math.floor(z / 60) * 60 + 30, L: [] }); q.L.push(this.items[this.items.length] = { m: new THREE.Matrix4().compose(_v.set(x, y, z), typeof rx === 'object' ? _q.copy(rx) : _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)), x, y, z, r, c: new THREE.Color(col).convertSRGBToLinear() }); }
  build() { this.mesh = [this.near, this.far].filter(Boolean).map(g => { const m = new THREE.InstancedMesh(g, this.mat, this.items.length); m.setColorAt(0, _c.set('#fff')); if (this.mat.userData.depth) m.customDepthMaterial = this.mat.userData.depth; m.castShadow = this.cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }); }
  update(cx, cz, fr) {
    const n = [0, 0], M = this.mesh, far = (this.reach || 320) * VIEW, lod = this.lod * (ASSETS.low ? .32 : ASSETS.mid ? .7 : 1); for (const Q of this.groups.values()) if (hyp(cx - Q.x, cz - Q.z) < far + 43) for (const q of Q.L) { const d = hyp(q.x - cx, q.z - cz); if (d >= far || (d > 45 && !fr.intersectsSphere(ball.set(_v.set(q.x, q.y, q.z), q.r * 1.3)))) continue; if (d > lod + 5) q.l = 1; else if (d < lod - 5 || q.l === undefined) q.l = 0; const k = M[1] ? q.l : 0, A = M[k].instanceMatrix.array, e = n[k] * 16; q.m.toArray(A, e); const s = (far - d) / (far * .14); if (s < 1) for (let j = 0; j < 11; j++) A[e + j] *= s; q.c.toArray(M[k].instanceColor.array, n[k] * 3); n[k]++; }
    M.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; for (const a of [m.instanceMatrix, m.instanceColor]) { a.updateRange.count = n[k] * a.itemSize; a.needsUpdate = true; } });
  }
}
const ball = new THREE.Sphere(), SETS = {
  ...(() => { const T = [0, 1, 2].map(k => [treeGeo(k), treeGeo(k, 1)]), P = [palmGeo(), palmGeo(1)]; return { wood: T.map(t => new Copies(t[0][0], t[1][0], BARK, ASSETS.mid ? 38 : 46)), leaf: T.map(t => new Copies(t[0][1], t[1][1], LEAF, ASSETS.mid ? 38 : 46)), palmW: new Copies(P[0][0], P[1][0], BARK, 45), palmL: new Copies(P[0][1], P[1][1], FROND, 45) }; })(),
  ...(() => { const a = pineGeo(), b = pineGeo(1); return { pineW: new Copies(a[0], b[0], BARK, 34), pineL: new Copies(a[1], b[1], PINE, 34) }; })(),
  crate: new Copies(solo(g => { for (const t of [0, 1, 2]) for (const q of [-1, 1]) { g.box(0, .1 + t * .22, q * .6, 1.3, .16, .03, '#8a6540'); g.box(q * .64, .1 + t * .22, 0, .03, .16, 1.2, '#7d5a38'); } for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * .61, .33, b * .57, .06, .66, .06, '#5f4329'); g.box(0, .52, 0, 1.26, .03, 1.18, '#3c2b1c'); }), null, MAT.scenery),
  fruit: new Copies(new THREE.SphereGeometry(1, 12, 9), new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ roughness: .42 }), 14, false),
  ac: new Copies(solo(g => { g.rbox(0, 0, .22, .92, .62, .42, .03, '#cfcabd'); g.cyl(.14, 0, .435, .24, .02, '#3a3d40', 1.57, 0, 0, 20); for (let i = 0; i < 5; i++) g.box(.14, -.2 + i * .1, .45, .46, .012, .01, '#9a978c'); for (let i = 0; i < 6; i++) g.box(-.32, -.2 + i * .08, .435, .16, .02, .012, '#8a877c'); g.box(0, -.36, .2, .95, .04, .5, '#5c5f63'); }), null, MAT.scenery),
  pole: new Copies(solo(g => { g.loft([[0, .15, .15], [.5, .13, .13], [7.6, .085, .085]], '#8d8a82', 12); for (const [y, w] of [[7.2, 1.9], [6.5, 1.5]]) { g.box(0, y, 0, w, .10, .08, '#5b4a3a'); for (const x of [-.46, -.2, .2, .46]) g.cyl(x * w, y + .12, 0, .035, .14, '#b9b2a2', 0, 0, 0, 8); } g.rbox(.28, 5.2, 0, .34, .5, .24, .03, '#6e7276'); g.cyl(.2, 3, .02, .015, 5, '#1b1b1b', 0, 0, 0, 5); }), null, MAT.scenery),
  post: new Copies(solo(g => { DETAIL.lampPost(g); }), null, MAT.scenery),
  lamp: new Copies(solo(g => g.box(1.7, 5.88, 0, .7, .12, .35, '#fff')), null, MAT.lamp, 0, false)
};
// grass: one patch per maidan block, thousands of tufts each, swaying in the vertex shader
const patches = [], tuft = solo(g => { for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * .1, z = Math.sin(a) * .1, w = .035, h = .22 + i % 3 * .07, up = [0, 1, 0]; g.tri([x - Math.sin(a) * w, 0, z + Math.cos(a) * w], [x + Math.sin(a) * w, 0, z - Math.cos(a) * w], [x * 2.6, h, z * 2.6], '#fff', 0, 0, 0, [up, up, up]); } });
function grassPatch(X, Z, hole = 0) {
  const n = 2600, m = new THREE.InstancedMesh(tuft.clone(), MAT.grass, n), cols = ['#6b7d33', '#7f8c40', '#58702c', '#94934c', '#a3965a']; for (let k = 0; k < n; k++) { let x, z; do { x = (rnd() - .5) * 39; z = (rnd() - .5) * 39; } while (Math.abs(x) < 2.3 && Math.abs(z) < 11); const s0 = .7 + rnd() * .8, s = hyp(x, z) < hole ? 0 : s0; m.setMatrixAt(k, _m.compose(_v.set(x, .22, z), _q.setFromEuler(_e.set(0, rnd() * 6, 0)), _s.set(s, s, s))); m.setColorAt(k, _c.set(spick(cols)).convertSRGBToLinear()); }
  m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 29); m.position.set(X, 0, Z); m.receiveShadow = true; scene.add(m); if (ASSETS.low) m.count = 800; else if (ASSETS.mid) m.count = 1800; patches.push(m);
}
const EXTRA = DETAIL.shapes(); Object.assign(SETS, EXTRA); const ALLSETS = [...Object.values(EXTRA), ...SETS.leaf, ...SETS.wood, SETS.palmW, SETS.palmL, SETS.pineW, SETS.pineL, SETS.post, SETS.lamp, SETS.ac, SETS.pole, SETS.crate, SETS.fruit];
const frustum = new THREE.Frustum(); let sceneryT = 0;
function updateScenery(cam) { frustum.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, z } = cam.position; for (const s of ALLSETS) s.update(x, z, frustum); for (const p of patches) { const d = hyp(p.position.x - x, p.position.z - z); p.visible = d < 125; const s = clamp((125 - d) / 30, .02, 1); if (Math.abs(p.scale.y - s) > .01) { p.scale.y = s; p.updateMatrix(); } } { WIRE.uniforms.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / SCREEN.h / (SCREEN.dpr || 1); WIRE.uniforms.fogR.value.set(scene.fog.near, scene.fog.far); } for (const b of blockMeshes) b.visible = hyp(b.userData.x - x, b.userData.z - z) < 445 * VIEW; for (const f of movers) f(WIND.value); }
const plantTree = (...a) => tree(...a);
// overhead wires turn their flat side to the camera and never get thinner than a pixel: far away they fade instead of breaking into dashes
const WIRE = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  uniforms: { px: { value: .001 }, fogC: { value: scene.fog.color }, fogR: { value: new THREE.Vector2(50, 420) } },
  vertexShader: 'attribute vec4 dir;uniform float px;uniform vec2 fogR;varying float vA,vF;void main(){vec4 p=viewMatrix*vec4(position,1.);vec3 d=(viewMatrix*vec4(dir.xyz,0.)).xyz,s=cross(d,p.xyz);float z=max(-p.z,.1),w=max(.014,z*px*.7);p.xyz+=s/max(length(s),1e-4)*dir.w*w;vA=.014/w;vF=smoothstep(fogR.x,fogR.y,z);gl_Position=projectionMatrix*p;}',
  fragmentShader: 'uniform vec3 fogC;varying float vA,vF;void main(){gl_FragColor=vec4(mix(vec3(.011),fogC,vF),vA*(1.-vF*.6));}' });
function wire(W, a, b) { const l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], n = W.p.length / 3; for (const p of [a, b]) for (const s of [-1, 1]) { W.p.push(...p); W.d.push(...d, s); } W.i.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
function tree(g, x, z, s = 1, palm) {
  if (palm === 2) { const ry = rnd() * 6.283, h = .85 + rnd() * .35, v = .8 + rnd() * .35; for (const q of [SETS.pineW, SETS.pineL]) q.add(x, 0, z, s * 1.05, s * h * 1.1, s * 1.05, q === SETS.pineW ? '#a58d78' : '#' + new THREE.Color(Math.min(1, v * .9), Math.min(1, v), Math.min(1, v)).getHexString(), 0, ry, 0, 9 * s); return; }
  const ry = rnd() * 6.283, k = rnd() * 3 | 0, c = '#' + new THREE.Color().setHSL(0, 0, .82 + rnd() * .18).getHexString();
  if (palm) { for (const q of [SETS.palmW, SETS.palmL]) q.add(x, 0, z, s * 1.12, s * (1.05 + rnd() * .3), s * 1.12, q === SETS.palmW ? '#cbbba8' : c, 0, ry, 0, 8); return; }
  leaves.push([x, z, 2 * s, 2.1 * s, 5.1 * s]); SETS.wood[k].add(x, .1, z, s * 1.12, s * 1.12, s * 1.12, '#fff', 0, ry, 0, 6 * s); SETS.leaf[k].add(x, .1, z, s * 1.12, s * 1.12, s * 1.12, c, 0, ry, 0, 6 * s);
}
// the maidan fountain: a round marble basin, two bowls on a stem, and clear water to look through
function fountain(g, X, Z, solid) {
  const ST = '#f3cf9a', MB = '#fff1df', ring = (r0, r1, y0, y1, c, n = 48) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, p = (r, y, t) => [X + Math.cos(t) * r, y, Z + Math.sin(t) * r], N = (t, s) => [Math.cos(t) * s, 0, Math.sin(t) * s], q = (A, B, C, D, na, nb) => { g.tri(A, B, C, c, 0, 0, 0, [na, na, nb]); g.tri(A, C, D, c, 0, 0, 0, [na, nb, nb]); }; q(p(r1, y0, a), p(r1, y1, a), p(r1, y1, b), p(r1, y0, b), N(a, 1), N(b, 1)); q(p(r0, y0, b), p(r0, y1, b), p(r0, y1, a), p(r0, y0, a), N(b, -1), N(a, -1)); g.quad(p(r0, y1, b), p(r1, y1, b), p(r1, y1, a), p(r0, y1, a), c); } },
    turn = (P, c, n = 40) => { for (let k = 0; k < P.length - 1; k++) { const [r0, y0] = P[k], [r1, y1] = P[k + 1], l = hyp(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, p = (r, y, t) => [X + Math.cos(t) * r, y, Z + Math.sin(t) * r], N = t => [Math.cos(t) * nr, ny, Math.sin(t) * nr]; g.tri(p(r0, y0, a), p(r1, y1, a), p(r1, y1, b), c, 0, 0, 0, [N(a), N(a), N(b)]); g.tri(p(r0, y0, a), p(r1, y1, b), p(r0, y0, b), c, 0, 0, 0, [N(a), N(b), N(b)]); } } };
  g.cyl(X, .20, Z, 7.2, .16, '#cfc2ae', 0, 0, 0, 48); ring(4.72, 5.12, .2, .74, ST); ring(4.62, 5.26, .74, .86, MB); ring(5.0, 5.34, .2, .36, MB);
  turn([[.95, .2], [.95, .9], [.62, 1.05], [.36, 1.35], [.30, 1.75], [.42, 1.95], [1.1, 2.06], [1.75, 2.24], [2.02, 2.46], [1.94, 2.48], [1.6, 2.30], [.3, 2.22]], MB); turn([[.26, 2.2], [.20, 2.7], [.30, 2.95], [.62, 3.1], [.88, 3.48], [.82, 3.50], [.5, 3.32], [.08, 3.30], [.07, 3.56], [0, 3.58]], MB);
  const w = (r, y) => { const q = new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), u = q.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * r / 2000, u.getY(k) * r / 2000); const o = new THREE.Mesh(q, POOL); o.position.set(X, y, Z); o.receiveShadow = true; o.userData.x = X; o.userData.z = Z; blockMeshes.push(o); scene.add(o); }; w(4.74, .64); w(1.92, 2.40); w(.8, 3.43);
  solid(0, 0, 10.4, 4.4, .86); solid(0, 0, 4.4, 10.4, .86); solid(0, 0, 7.9, 7.9, .86); solid(0, 0, 2, 2, 3.4); mapRects.push([X - 5, Z - 5, 10, 10, '#4fb3d9']);
}
function buildBlock(i, j) {
  const C = CUR, OX = C.cx * SPAN, OZ = C.cz * SPAN, X = bc(i), Z = bc(j), T = C.map[j - C.cz * 10][i - C.cx * 10], WL = C.walls || WALLS, RF = C.roof || '#b5532c', W0 = [], tree = (g, x, z, s, p) => plantTree(g, x, z, s, p !== undefined ? p : C.tree === 'pine' ? 2 : C.tree && rnd() < C.odds ? 1 : 0), g = new Geo(), F = [new Geo(), new Geo(), new Geo()], S = new Geo(), I = new Geo(), L = new Geo(), box = solids[sid(i, j)] = [];
  const solid = (x, z, w, d, h) => { box.push({ x0: X + x - w / 2, x1: X + x + w / 2, z0: Z + z - d / 2, z1: Z + z + d / 2, h }); };
  const bld = (st, x, z, w, fl, d, col, y0 = 0, plain) => {
    const h = fl * 3.2, f = F[st], a = X + x - w / 2, b = X + x + w / 2, c = Z + z - d / 2, e = Z + z + d / 2, y1 = y0 + h, uw = Math.max(1, Math.round(w / 3.2)) / 4, ud = Math.max(1, Math.round(d / 3.2)) / 4, vh = fl / 4, o = rnd() * 4 | 0;
    const uv = u => [o / 4, 0, o / 4 + u, vh];
    f.quad([a, y0, e], [b, y0, e], [b, y1, e], [a, y1, e], col, uv(uw)); f.quad([b, y0, c], [a, y0, c], [a, y1, c], [b, y1, c], col, uv(uw));
    f.quad([b, y0, e], [b, y0, c], [b, y1, c], [b, y1, e], col, uv(ud)); f.quad([a, y0, c], [a, y0, e], [a, y1, e], [a, y1, c], col, uv(ud));
    g.box(X + x, y1 + .08, Z + z, w + .44, .2, d + .44, '#cfc2ae'); if (h > 4 && !plain) { for (const s of [-1, 1]) { g.box(X + x, y1 + .55, Z + z + s * (d / 2 + .02), w + .24, .8, .18, '#d6cab8'); g.box(X + x + s * (w / 2 + .02), y1 + .55, Z + z, .18, .8, d + .06, '#d6cab8'); }
      if (st !== 1) for (const [px, pz] of [[a + .5, e + .09], [b - .7, c - .09]]) g.cyl(px, y0 + h / 2, pz, .055, h, '#8f8a80', 0, 0, 0, 7);
      const nW = Math.round(w / 3.2), nD = Math.round(d / 3.2), U = w / nW, V = d / nD; for (let f = 2; f < fl; f++) for (let k = 0; k < nW + nD; k++) if (rnd() < (st === 1 ? .10 : .17)) { const yy = y0 + f * 3.2 + (st === 1 ? .42 : .50), side = rnd() < .5 ? 1 : -1; if (k < nW) SETS.ac.add(a + (k + .5) * U + (st === 1 ? .7 : 1.05), yy, side > 0 ? e : c, 1, 1, 1, '#fff', 0, side > 0 ? 0 : Math.PI, 0, 1); else SETS.ac.add(side > 0 ? b : a, yy, c + (k - nW + .5) * V + .9, 1, 1, 1, '#fff', 0, side * Math.PI / 2, 0, 1); } }
    { const sz = Math.sign(z) || 1, sx = Math.sign(x) || 1; if (st !== 1) DETAIL.walls(st, X + x, Z + z, w, d, fl, y0, w === 34 && fl === 1 ? { from: 0, podium: true } : T === 'C' ? { from: 0, mid: sx > 0 ? 1 : 3, door: sz > 0 ? 0 : 2, sink: .0, slab: sz > 0 ? 0 : 2, balcony: .2 } : T === 'B' ? { from: 2, balcony: .3 } : T === 'V' ? { from: 0, pots: true, balcony: .25 } : { from: 1, balcony: .1, sign: 'PHKSR'.includes(T) });
      if (st === 1) { for (let f = 1; f <= fl; f++) g.box(X + x, y0 + f * 3.2 - .06, Z + z, w + .5, .16, d + .5, '#d6cab8'); for (const a2 of [-1, 1]) for (const b2 of [-1, 1]) g.box(X + x + a2 * w / 2, y0 + h / 2, Z + z + b2 * d / 2, .55, h, .55, '#cfc2ae'); const nn = Math.round(w / 6.4); for (let k = 1; k < nn; k++) for (const s of [-1, 1]) g.box(X + x - w / 2 + k * w / nn, y0 + h / 2, Z + z + s * (d / 2 + .12), .22, h, .28, '#cfc2ae'); }
      if (!plain && !(T === 'C' && fl < 4)) DETAIL.roof(X + x, Z + z, w, d, y1 + .18, st === 1 ? .6 : 1); }
    if (!y0 && col) { solid(x, z, w, d, h); mapRects.push([X + x - w / 2, Z + z - d / 2, w, d, col]); } return y1;
  };
  // sign facing dir: 0 +z, 1 +x, 2 -z, 3 -x
  const sign = (n, x, y, z, w, h, dir) => {
    const u = n % 4 / 4, v = 1 - (n / 4 | 0) / 8, c = Math.cos(dir * Math.PI / 2), s = Math.sin(dir * Math.PI / 2), p = (a, b) => [X + x + a * c, y + b, Z + z - a * s];
    S.quad(p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2), '#fff', [u + .002, v - .123, u + .248, v - .002]); if (h < 4) { DETAIL.signFrame(g, X + x, y, Z + z, w, h, dir); const t = [[1, .34, .16], [1, .62, .18], [.25, .85, .62], [1, .24, .46], [.35, .62, 1]][n % 5], o = .9, a = dir * Math.PI / 2; SIGNLIST.push([X + x + Math.sin(a) * o, y, Z + z + Math.cos(a) * o, ...t.map(q => q * (.55 + w * .07))]); }
  };
  const shop = (n, x, y, z, w, h, dir) => { const u = n % 4 / 4, v = 1 - (n >> 2) / 2, c = Math.cos(dir * Math.PI / 2), s = Math.sin(dir * Math.PI / 2), p = (a, b) => [X + x + a * c, y + b, Z + z - a * s]; I.quad(p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2), '#fff', [u + .002, v - .496, u + .248, v - .004]); DETAIL.shop(X + x, y - h / 2, Z + z, dir, n); };
  const tank = (x, y, z) => { g.cyl(X + x, y + 1.1, Z + z, .95, 1.6, '#23262e'); g.cyl(X + x, y + 2, Z + z, .6, .25, '#23262e'); };
  g.box(X, .05, Z, 46, .3, 46, C.snow ? '#dfe7ec' : '#cdb9a2'); g.box(X, .08, Z, 40, .3, 40, T === 'M' ? C.park || '#7fae4c' : 'EFJQZNDA'.includes(T) && C.id !== 0 ? C.map0 && C.snow ? '#dfe7ec' : '#dccab0' : C.inner || '#dccab0');

  if (T === 'C') {
    for (const [x, z] of [[-10.3, -10.3], [10.3, -10.3], [-10.3, 10.3], [10.3, 10.3]]) {
      if (rnd() < .14) { tree(g, X + x - 3, Z + z, 1.2); tree(g, X + x + 4, Z + z + 3, 1); continue; }
      const fl = 2 + (rnd() * 4 | 0), w = 15 + rnd() * 3, d = 15 + rnd() * 3, y = bld(0, x, z, w, fl, d, spick(WL)), sx = Math.sign(x), sz = Math.sign(z);
      if (fl < 4) g.taper(X + x, y + 1.7, Z + z, w + 1.3, 3, d + 1.3, w * .42, d * .16, 0, RF), DETAIL.hip(X + x, Z + z, w, d, y, RF); else { tank(x + 3, y, z - 3); g.box(X + x - 3, y + 1.3, Z + z + 2, 4, 2.2, 3.6, '#e2c7a6'); g.box(X + x - 3, y + 2.5, Z + z + 2, 4.7, .06, 4.4, '#97a3a8', .07); }
      for (let k = 1; k < fl; k++) { g.box(X + x, k * 3.2 + .1, Z + z + sz * (d / 2 + .6), w * .7, .16, 1.2, '#efe2cf'); g.box(X + x, k * 3.2 + .7, Z + z + sz * (d / 2 + 1.15), w * .7, .08, .08, '#8b5a4a'); g.box(X + x, k * 3.2 + .4, Z + z + sz * (d / 2 + 1.15), w * .7, .05, .05, '#8b5a4a'); }
      if (rnd() < .6) { sign(rnd() * 20 | 0, x + sx * (w / 2 + .1), 2.9, z, 5, 1.7, sx > 0 ? 1 : 3); g.box(X + x + sx * (w / 2 + .05), 1.05, Z + z, .12, 2.1, 4.4, '#5d6b78'); }
    }
  } else if (T === 'B') {
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      if (!a && !b) { tree(g, X, Z, 1.5); continue; }
      const x = a * 13.4, z = b * 13.4, fl = 2 + (rnd() * 3 | 0), y = bld(2, x, z, 12.6, fl, 12.6, spick(WL)); if (rnd() < .5) tank(x, y, z); else { g.box(X + x + 2, y + 1.2, Z + z + 1, 4.4, 2, 4, '#e2c7a6'); g.box(X + x + 2, y + 2.3, Z + z + 1, 5.2, .06, 4.9, '#97a3a8', .08); }
      for (const [on, dx, dz, dir] of [[b === 1, 0, 1, 0], [a === 1, 1, 0, 1], [b === -1, 0, -1, 2], [a === -1, -1, 0, 3]]) if (on) {
        const o = 6.35, aw = spick(AWN); sign(rnd() * 20 | 0, x + dx * (o + .30), 3.9, z + dz * (o + .30), 7, 1.9, dir);
        g.box(X + x + dx * o, 1.15, Z + z + dz * o, dx ? .14 : 9.2, 2.3, dz ? .14 : 9.2, '#4a4038'); for (const q of [-1, 0, 1]) shop(rnd() * 8 | 0, x + dx * (o + .09) + (dz ? q * 3 : 0), 1.2, z + dz * (o + .09) + (dx ? q * 3 : 0), 2.9, 2.2, dir);
        DETAIL.awning(g, X + x + dx * o, Z + z + dz * o, dir, 9, aw);
        for (let k = -1; k < 2; k++) if (rnd() < .75) { const px = X + x + dx * (o + .9) + (dz ? k * 2.8 : 0), pz = Z + z + dz * (o + .9) + (dx ? k * 2.8 : 0); SETS.crate.add(px, .2, pz, 1, 1, 1, '#fff', 0, rnd() * .3 - .15, 0, 1.2); const fc = spick(['#d9861a', '#b8321f', '#5b8f3a', '#c9a227', '#7a3b6a', '#c96a2a']); for (let q = 0; q < 34; q++) { const k2 = q < 20 ? 0 : q < 30 ? 1 : 2, m = [5, 4, 2][k2], q2 = q - [0, 20, 30][k2]; SETS.fruit.add(px + (q2 % m - (m - 1) / 2) * .235 + rnd() * .04, .83 + k2 * .15, pz + ((q2 / m | 0) - [1.5, 1, .5][k2]) * .27 + rnd() * .04, .12, .11 + rnd() * .015, .12, '#' + new THREE.Color(fc).offsetHSL(rnd() * .04 - .02, 0, rnd() * .1 - .05).getHexString(), rnd() * 3, rnd() * 3, 0, .5); } }
      }
    }
  } else if (T === 'T') {
    const col = spick(['#f2e6d8', '#cfe0e4', '#f0c9a8', '#d8cbe0']), fl = 8 + (C.tall || 0) + (rnd() * 8 | 0);
    bld(2, 0, 0, 34, 1, 34, '#f0dcc0'); let y = 3.4;
    if (rnd() < .5) { y = bld(1, 0, 0, 20, fl, 20, col, y); g.box(X, y + 1.4, Z, 10, 2.6, 10, col); g.cyl(X, y + 6, Z, .14, 8, '#c8321f', 0, 0, 0, 5); }
    else for (const s of [-1, 1]) { const q = bld(1, s * 8.6, s * 5, 13, fl - (s > 0 ? 3 : 0), 16, s > 0 ? col : '#f7e8d2', y); tank(s * 8.6, q, s * 5); if (s > 0) { g.box(X + 8.6, q + 4.2, Z + 5, .3, 6, .3, '#555'); sign(25 + (rnd() * 3 | 0), 8.6, q + 6, 13.3, 12, 6, 0); g.box(X + 8.6, q + 1.6, Z + 13, .3, 3, .3, '#555'); } }
    for (const s of [-1, 1]) { sign(rnd() * 20 | 0, s * 8, 1.98, 17.2, 7, 1.5, 0); sign(rnd() * 20 | 0, s * 8, 1.98, -17.2, 7, 1.5, 2); }
  } else if (T === 'M') {
    for (let k = -2; k < 3; k++) for (const s of [-1, 1]) { if (rnd() < .8) tree(g, X + k * 8, Z + s * 18, 1 + rnd() * .5); if (rnd() < .6) tree(g, X + s * 18, Z + k * 8, 1 + rnd() * .4); }
    const fo = X === PLACE.fountain[0] && Z === PLACE.fountain[1]; if (!C.bare) grassPatch(X, Z, fo ? 7.4 : 0); if (fo) fountain(g, X, Z, solid); else g.box(X, .26, Z, 3, .04, 20, '#d9b77c'); if (!fo) for (const s of [-1, 1]) for (let k = -1; k < 2; k++) g.cyl(X + k * .14, .7, Z + s * 9, .04, .9, '#fff3d1', 0, 0, 0, 5);
    for (const s of [-1, 1]) { g.box(X + s * 13, .7, Z, .8, .12, 3, '#b3562f'); g.box(X + s * 13.4, 1.1, Z, .1, .7, 3, '#b3562f'); }
  } else if (T === 'G') {
    g.box(X, .6, Z - 4, 28, .8, 24, '#f0d7c0'); g.box(X, 1.1, Z - 4, 25, .6, 21, '#f7e5d4'); for (let k = 0; k < 4; k++) g.box(X, .25 + k * .25, Z + 10.5 - k * .7, 9, .3, 1, '#e8cbb0');
    const tier = (x, z, r, n, y, c) => DETAIL.spire(g, X + x, y, Z + z, r, n * r * .42, c); DETAIL.plinth(g, X, Z - 4, 28, 24, 1.0); DETAIL.plinth(g, X, Z - 4, 25, 21, 1.4);
    g.box(X, 4, Z - 8, 11, 5.4, 11, '#f5b58a'); const t = tier(0, -8, 5.6, 8, 6.7, '#ef8a5b'); g.cyl(X, t + 3.4, Z - 8, .07, 4, '#8b5a2b', 0, 0, 0, 5); g.box(X + .95, t + 4.8, Z - 8, 1.8, 1, .05, '#f77f00');
    for (const s of [-1, 1]) { g.box(X + s * 9, 3, Z - 10, 4, 3.4, 4, '#f5b58a'); tier(s * 9, -10, 2.1, 7, 4.7, '#ef8a5b'); for (let k = 0; k < 3; k++) DETAIL.pillar(g, X + s * 4, 1.4, Z - 1 + k * 2.6, .35, 2.95); }
    for (let k = 0; k < 7; k++) { const q = 1 - k * .125; g.taper(X, 4.6 + k * .34, Z + 1.6, 10.7 * q, .2, 8.6 * q, 10.2 * q, 8.1 * q, 0, k % 2 ? '#fff1df' : '#ef8a5b'); g.box(X, 4.87 + k * .34, Z + 1.6, 9.6 * q, .16, 7.6 * q, '#e88f6a'); } DETAIL.finial(g, X, 6.98, Z + 1.6, .9); g.box(X, 4.5, Z + 1.6, 10.8, .3, 8.8, '#fff1df');
    solid(0, -4, 28, 24, 12); mapRects.push([X - 14, Z - 16, 28, 24, '#f77f00']); tree(g, X - 17, Z + 14, 1.4); tree(g, X + 17, Z + 14, 1.4);
  } else if (LANDMARK[T]) {
    const gable = (x, y, z, w, d, h) => { const a = w / 2 + .7, b = d / 2 + .8, px = X + x, pz = Z + z, lay = (o, c) => { for (const s of [-1, 1]) { g.quad([px - a, y - .5 + o, pz + s * b], [px + a, y - .5 + o, pz + s * b], [px + a, y + h + o, pz], [px - a, y + h + o, pz], c); } }; lay(.1, C.snow ? '#6b4a33' : RF); if (C.snow) { lay(.34, '#eef3f6'); for (const s of [-1, 1]) for (const e of [-1, 1]) g.quad([px + e * a, y - .4, pz + s * b], [px + e * a, y - .16, pz + s * b], [px + e * a, y + h + .34, pz], [px + e * a, y + h + .1, pz], '#eef3f6'); for (const s of [-1, 1]) g.quad([px - a, y - .4, pz + s * b], [px + a, y - .4, pz + s * b], [px + a, y - .16, pz + s * b], [px - a, y - .16, pz + s * b], '#eef3f6'); } for (const e of [-1, 1]) { const q = px + e * (w / 2 + .01); g.tri([q, y, pz - d / 2], [q, y, pz + d / 2], [q, y + h * (d / 2) / b - .1, pz], spick(WL)); } g.box(px, y + h + .14, pz, w + 1.5, .2, .4, C.snow ? '#eef3f6' : '#a5522f'); DETAIL.gable(px, pz, w, d, y, h, RF, C.snow); };
    const pool = (x, z, w, d, y, shore, ice) => { for (const s of [-1, 1]) { g.box(X + x, y / 2 + .1, Z + z + s * d / 2, w + .8, y + .2, .8, ice ? '#dfe7ec' : '#cfc2ae'); g.box(X + x + s * w / 2, y / 2 + .1, Z + z, .8, y + .2, d + .8, ice ? '#dfe7ec' : '#cfc2ae'); } W0.push([X + x, Z + z, w, d, y - .06, ice, shore]); if (!shore) solid(x, z, w + .8, d + .8, y + .4); mapRects.push([X + x - w / 2, Z + z - d / 2, w, d, ice ? '#d4e6ee' : '#3f98a2']); };
    const lamp = (x, y, z, r, h) => L.cyl(x, y, z, r, h, '#fff', 0, 0, 0, 8), kiosk = (x, y, z, r, n) => { for (let k = 0; k < n; k++) { const a = k / n * 6.2832; g.cyl(x + Math.cos(a) * r * .8, y + r * .6, z + Math.sin(a) * r * .8, r * .085, r * 1.2, '#f5b58a', 0, 0, 0, 7); } g.cyl(x, y + r * 1.24, z, r * 1.2, r * .14, '#ef8a5b', 0, 0, 0, 20); g.orb(x, y + r * 1.32, z, r * .92, r * .95, r * .92, '#f7e5d4', 20, 10); g.cone(x, y + r * 2.6, z, r * .1, r * .8, '#f7b733', 8); };
    const glass = (x, z, w, d, h, y0, ry) => { const c = Math.cos(ry), n = Math.sin(ry), px = X + x, pz = Z + z; g.box(px, y0 + h / 2, pz, w, h, d, '#35566b', 0, ry); const F2 = Math.floor(h / 3.6); for (let k = 0; k <= F2; k++) (k % 4 === 3 ? L : g).box(px, y0 + k * 3.6 + .15, pz, w + .12, k % 4 === 3 ? .16 : .3, d + .12, '#8f9aa6', 0, ry); for (const [q, len, o] of [[0, w, d], [1, d, w]]) { const m = Math.round(len / 2.4); for (let k = 0; k <= m; k++) for (const s of [-1, 1]) { const t = k / m * len - len / 2, a = q ? s * o / 2 : t, b = q ? t : s * o / 2; g.box(px + a * c + b * n, y0 + h / 2, pz - a * n + b * c, .12, h, .12, '#8f9aa6', 0, ry); } } };
    LANDMARK[T]({ g, X, Z, C, solid, bld, sign, tank, tree, gable, pool, lamp, kiosk, glass, rnd, seed: rnd() }); if (T !== 'V' && T !== 'Y') mapRects.push([X - 9, Z - 9, 18, 18, { F: '#ef8a5b', J: '#ef8a5b', L: '#b3261e', O: '#3f98a2', I: '#f4f1ea', X: '#c9a23a', Q: '#b0563c', Z: '#35566b', N: '#35566b', D: '#3f98a2', E: '#7fae4c', A: '#3f98a2', U: '#f4f1ea' }[T]]);
  } else { // civic plots: building at the back, open yard in front (+z)
    const o = { P: ['#f2d9a0', 2, 22], H: ['#f4f1ea', 5, 23], K: ['#8fd0c4', 1, 21], S: ['#f39ab0', 2, 20], R: ['#fbe6c3', 3, 24] }[T];
    const y = bld(T === 'H' ? 1 : 2, 0, -9.5, 35, o[1], 19, o[0]); sign(o[2], 0, T === 'K' ? 2.7 : 4.6, T === 'K' ? .74 : .34, 11, 3.2, 0); tank(-10, y, -10);
    if (T === 'P') { g.box(X, 3.2, Z + .3, 35, .5, .3, '#b3261e'); g.cyl(X + 15, 4, Z + 14, .08, 8, '#ddd', 0, 0, 0, 6);['#ff9933', '#ffffff', '#138808'].forEach((c, k) => g.box(X + 16.3, 7.6 - k * .45, Z + 14, 2.4, .45, .05, c)); }
    if (T === 'H') { g.box(X, y + 2, Z - 1, 1, 3.4, .4, '#c4122f'); g.box(X, y + 2, Z - 1, 3.4, 1, .4, '#c4122f'); }
    if (T === 'K') { for (const s of [-1, 0, 1]) g.box(X + s * 11, 1.2, Z + .1, 7, 2.3, .2, '#46525e'); for (let k = 0; k < 4; k++) g.cyl(X - 17, .35 + k * .33, Z + 6, .6, .3, '#23262e'); }
    if (T === 'S') { for (let k = 0; k < 4; k++) { g.cyl(X - 14 + k * 1.3, 1.3, Z + 4, .4, 1, '#cfd6dc'); g.box(X - 14 + k * 1.3, .6, Z + 4, 1.3, .7, 1.2, '#a87346'); } tree(g, X + 16, Z + 15, 1.3); }
    if (T === 'R') { for (const s of [-1, 1]) { g.cyl(X + s * 17, 6, Z - 1, 2, 12, '#f3cf9a'); g.ball(X + s * 17, 12.4, Z - 1, 2.3, '#d81e5b'); g.cone(X + s * 17, 15.3, Z - 1, .3, 2, '#f7b733'); g.box(X + s * 12.5, 1.2, Z + 19, 14, 2.2, .7, '#e88f6a'); solid(s * 12.5, 19, 14, .7, 2.3); } g.ball(X, y + .2, Z - 9, 6, '#d81e5b', .9); g.cone(X, y + 6.4, Z - 9, .5, 3, '#f7b733'); }
  }
  const WR = { p: [], d: [], i: [] };
  // leaning wooden poles with sagging wires along every street
  for (const [sx, sz, d] of [[1, 1, 0], [-1, -1, 0], [1, -1, 1], [-1, 1, 1]]) { const x = X + sx * 22.6, z = Z + sz * 19.4, ry = d ? Math.PI / 2 : 0; SETS.pole.add(x, 0, z, 1, 1, 1, '#fff', .02 * sx, ry, .025 * sz, 9); for (let w = 0; w < 6; w++) { const o = [-.87, -.38, .38, .87, -.55, .55][w], y0 = w < 4 ? 7.34 : 6.64, far = 60, sag = 1.1 + (w * 7 % 5) * .16; let q = null; for (let k = 0; k <= 10; k++) { const t = k / 10, y = y0 - sag * 4 * t * (1 - t), p = d ? [x + t * far * -sx, y, z + o] : [x + o, y, z + t * far * -sz]; if (Math.abs(p[0] - OX) > 222 || Math.abs(p[2] - OZ) > 222) break; if (q) wire(WR, q, p); q = p; } } }
  // street furniture: lamps, trees, a tea stall
  for (const [sx, sz] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) {
    const x = X + sx * 22.4, z = Z + sz * 12; for (const q of [SETS.post, SETS.lamp]) q.add(x, 0, z, 1, 1, 1, '#fff', 0, sx > 0 ? 0 : Math.PI, 0, 7);
    if (T !== 'M' && rnd() < .55) tree(g, X + sx * 21.7, Z + sz * 5, .62 + rnd() * .3);
  }
  DETAIL.street(X, Z, T, C, i, j);
  if (((i + j * 2) % 4 + 4) % 4 === 1 && !'OLYEZ'.includes(T)) {
    const x = X - 16, z = Z + 21.4; chai.push([x, z]); g.box(x, .75, z, 2.4, 1, 1.2, '#1f9c94'); g.box(x, 1.28, z, 2.6, .08, 1.4, '#ffe08a'); g.cyl(x - .6, 1.55, z, .26, .5, '#cfd6dc'); g.cyl(x + .5, 1.45, z, .1, .24, '#c8703a');
    for (const s of [-1, 1]) { g.cyl(x + s * 1.15, 1.6, z - .5, .04, 2.6, '#6b4a33', 0, 0, 0, 5); } g.box(x, 2.9, z + .1, 3, .1, 2, '#e0246b', .16); sign(0, -16, 2.2, 20.7, 2.2, .7, 0);
  }
  if (WR.i.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(WR.p, 3)); q.setAttribute('dir', new THREE.Float32BufferAttribute(WR.d, 4)); q.setIndex(WR.i); const o = new THREE.Mesh(q, WIRE); o.matrixAutoUpdate = false; o.renderOrder = 3; o.userData.x = X; o.userData.z = Z; blockMeshes.push(o); scene.add(o); }
  for (const [q, m] of [[g, MAT.city], [F[0], MAT.f[0]], [F[1], MAT.f[1]], [F[2], MAT.f[2]], [S, MAT.sign], [I, MAT.shop], [L, MAT.lamp]]) if (q.p.length) { const o = new THREE.Mesh(q.geometry(), m); o.castShadow = m !== MAT.sign && m !== MAT.shop && m !== MAT.lamp; o.receiveShadow = true; o.matrixAutoUpdate = false; o.userData.x = X; o.userData.z = Z; blockMeshes.push(o); scene.add(o); }
  for (const [x, z, w, d, y, ice, wild] of W0) { const q = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), u = q.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * w / 4000, u.getY(k) * d / 4000); const o = new THREE.Mesh(q, ice ? ICE : wild ? LAGOON : POOL); o.position.set(x, y, z); o.receiveShadow = true; o.userData.x = x; o.userData.z = z; blockMeshes.push(o); scene.add(o); }
}
function buildCity(C) {
  CUR = C; const OX = C.cx * SPAN, OZ = C.cz * SPAN, g = new Geo(), f = (x, z, w, d, y, c) => g.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], c), W = 2 * (EDGE + 2);
  g.box(0, -1, 0, W, 2, W, '#5b585a');
  for (let r = 0; r <= N; r++) {
    for (let k = -208; k < 209; k += 6) { const q = ((k + 210) % 60 + 60) % 60; if (q < 11 || q > 49) continue; f(road(r), k, .22, 2.6, .012, '#f3ead8'); f(k, road(r), 2.6, .22, .012, '#f3ead8'); }
    for (let s = 0; s <= N; s++) for (let k = -2; k < 3; k++) for (const e of [-1, 1]) { f(road(r) + k * 2.5, road(s) + e * 9, 1.2, 2.4, .012, '#f3ead8'); f(road(r) + e * 9, road(s) + k * 2.5, 2.4, 1.2, .012, '#f3ead8'); }
  }
  // promenade, sea wall and palms, with a gap wherever a bridge leaves the island
  const walk = C.snow ? '#dfe7ec' : '#ecc9a0', kind = C.tree === 'pine' ? 2 : 1;
  for (const s of [-1, 1]) for (const ax of [0, 1]) {
    const open = ax ? hasCity(C.cx, C.cz + s) : hasCity(C.cx + s, C.cz), len = ax ? W - 20 : W, put = (o, y, w, h, c, gap) => { const H = w === .8 ? W / 2 : len / 2; for (const [a, b] of open ? [[-H, -30 - gap], [-30 + gap, H]] : w === .8 && ax && s === (C.cz ? -1 : 1) ? [[-H, 27.6], [32.4, H]] : [[-H, H]]) /* the second gap is where the jetty starts */ ax ? g.box((a + b) / 2, y, s * o, b - a, h, w, c) : g.box(s * o, y, (a + b) / 2, w, h, b - a, c); };
    put(222, .07, 10, .3, walk, 7); put(226.6, .5, .8, 1, '#fff0dc', BRW);
    for (let k = -200; k <= 200; k += 16) { if (open && Math.abs(k + 30) < 13) continue; const q = ax ? [k, s * 223] : [s * 223, k]; tree(g, OX + q[0], OZ + q[1], (.95 + rnd() * .35) * (kind === 2 ? .8 : 1), kind); if (k % 32 === 24) ax ? g.box(k, .6, s * 219.5, 2.6, .12, .8, '#1f9c94') : g.box(s * 219.5, .6, k, .8, .12, 2.6, '#1f9c94'); }
  }
  // bunting strung across the bazaar roads
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (C.map[j][i] === 'B') for (const o of [-14, 0, 14]) for (let k = 0; k < 13; k++) {
    const t = k / 12, y = 7.6 - Math.sin(t * Math.PI) * 1.5, z = bc(j) + 23 + t * 14, x = bc(i) + o; g.tri([x, y, z - .5], [x, y, z + .5], [x, y - .9, z], AWN[k % 5]); g.box(x, y, z, .04, .04, 1.2, '#4c3a44');
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) buildBlock(i + C.cx * 10, j + C.cz * 10);
  if (C.rail) railway(g, C);
  for (const [dx, dz, w, h, lo, hi, snow] of C.ridge || []) ridge(OX + dx * (EDGE + 78 + w / 2), OZ + dz * (EDGE + 78 + w / 2), w, 470, h, dx, lo, hi, snow);
  const m = new THREE.Mesh(g.geometry().translate(OX, 0, OZ), MAT.city); m.receiveShadow = true; m.castShadow = !!C.rail; scene.add(m);
}
// hills, dunes and snow peaks out at sea, behind the city
function ridge(x0, z0, w, len, h, side, lo, hi, snow) {
  const nx = 34, nz = 96, P = [], K = [], U = [], S = [], I = [], a = new THREE.Color(lo).convertSRGBToLinear(), b = new THREE.Color(hi).convertSRGBToLinear(), wh = new THREE.Color('#f4f8fb').convertSRGBToLinear(), hash = (x, y) => { const q = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return q - Math.floor(q); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), s), lerp(hash(i, j + 1), hash(i + 1, j + 1), s), t); }, fb = (x, y) => vn(x, y) * .5 + vn(x * 2.1, y * 2.1) * .26 + vn(x * 4.3, y * 4.3) * .14 + vn(x * 8.9, y * 8.9) * .07;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const u = i / nx, v = j / nz, n = fb(u * w / 62 + h, v * len / 62), e = Math.pow(Math.sin(u * Math.PI), .8) * Math.pow(Math.sin(v * Math.PI), .45), rg = 1 - Math.abs(n * 2 - 1), y = -4 + e * h * (snow < 900 ? rg * .8 + n * .35 : n * 1.35); side ? P.push(x0 + (u - .5) * w, y, z0 + (v - .5) * len) : P.push(x0 + (v - .5) * len, y, z0 + (u - .5) * w); _c.copy(a).lerp(b, clamp(n * 2.2 - .5 + hash(i, j) * .25, 0, 1)); if (y > snow) _c.lerp(wh, clamp((y - snow + n * 14 - 5) / 12, 0, 1)); K.push(_c.r, _c.g, _c.b); U.push(0, 0); S.push(.95, 0, 0); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const q = i * (nz + 1) + j; side ? I.push(q, q + 1, q + nz + 1, q + 1, q + nz + 2, q + nz + 1) : I.push(q, q + nz + 1, q + 1, q + 1, q + nz + 1, q + nz + 2); }
  const g = new THREE.BufferGeometry(); for (const [k, v, c] of [['position', P, 3], ['color', K, 3], ['uv', U, 2], ['surf', S, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, c)); g.setIndex(I); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, MAT.city));
}
// the monorail: a beam on pillars above one street, and a train that glides back and forth
function railway(g, C) {
  const z = road(5), OX = C.cx * SPAN, OZ = C.cz * SPAN; g.box(0, 8.6, z, 440, 1.1, 1.5, '#dfe3e4'); for (let k = -210; k <= 210; k += 30) { if ((k + 210) % 60 === 0) { continue; } g.cyl(k, 4, z, .55, 8, '#cfc2ae', 0, 0, 0, 14); g.box(k, 7.9, z, 1.6, .8, 2.6, '#cfc2ae'); const i = Math.floor((k - R0) / PITCH) + C.cx * 10; for (const j of [4, 5]) { const b = solids[sid(i, j + C.cz * 10)]; if (b) b.push({ x0: OX + k - .5, x1: OX + k + .5, z0: OZ + z - .5, z1: OZ + z + .5, h: 9 }); } }
  for (const x of [-120, 60]) { g.box(x, 7.7, z + 5.6, 26, .4, 6, '#cfd2cf'); g.box(x, 13, z + 3.6, 28, .3, 11, '#6b7780'); for (const e of [-11, 0, 11]) { g.box(x + e, 6.6, z + 8.2, .4, 13, .4, '#8f9aa6'); } g.box(x, 9, z + 8.4, 26, 1.3, .1, '#35566b'); }
  const t = new Geo(); for (let k = -1; k < 2; k++) { t.loft([[.0, 1.35, 5.1, 0, 0, 5], [.9, 1.55, 5.3, 0, 0, 5], [2.4, 1.5, 5.2, 0, 0, 5], [3.1, 1.05, 4.9, 0, 0, 4]], '#eef0f1', 28, k * 10.9, 9.2, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { t.box(k * 10.9, 11, s * 1.55, 9.2, 1.0, .06, '#23262e'); t.box(k * 10.9, 9.9, s * 1.56, 10, .26, .06, '#d81e5b'); } }
  const m = new THREE.Mesh(t.geometry(), MAT.plain); m.castShadow = true; scene.add(m); movers.push(T => { const p = T * .055 % 2, u = p < 1 ? p : 2 - p, e = u * u * (3 - 2 * u); m.position.set(OX - 190 + 380 * e, 0, OZ + z); m.visible = true; });
}
// ---------- bridges ----------
function buildBridge(A, B) {
  const ax = A.cx === B.cx ? 1 : 0, mx = (A.cx + B.cx) / 2 * SPAN - (ax ? 30 : 0), mz = (A.cz + B.cz) / 2 * SPAN - (ax ? 0 : 30), g = new Geo(), L0 = SPAN - 2 * EDGE - 4, b = (u, y, v, l, h, w, c) => ax ? g.box(v, y, u, w, h, l, c) : g.box(u, y, v, l, h, w, c); CUR = A;
  b(0, -.55, 0, L0 + 8, 1.1, BRW * 2, '#5b585a'); for (const s of [-1, 1]) { b(0, .02, s * 8, L0 + 14, .4, 2, '#cdb9a2'); b(0, .8, s * 8.95, L0 + 6, .12, .16, '#4c5560'); b(0, 1.2, s * 8.95, L0 + 6, .14, .2, '#4c5560'); for (let k = -L0 / 2; k <= L0 / 2; k += 3) b(k, .7, s * 8.95, .12, 1.1, .12, '#4c5560'); }
  for (let k = -L0 / 2 + 3; k < L0 / 2; k += 6) b(k, .012, 0, 2.6, .02, .22, '#f3ead8');
  const H = 27, at = L0 * .27; for (const e of [-1, 1]) { for (const s of [-1, 1]) { b(e * at, H / 2 - 4, s * 9.6, 1.9, H + 8, 1.5, '#e2c7a6'); b(e * at, H + .3, s * 9.6, 2.5, .7, 2.1, '#cfc2ae'); } for (const y of [11, 22]) b(e * at, y, 0, 1.3, 1.6, 19, '#e2c7a6'); b(e * at, -3.6, 0, 6, 5.4, 24, '#8d8a82'); }
  const cab = u => { const q = Math.abs(u) / at; return q < 1 ? 5 + (H - 6) * q * q : Math.max(1.4, H - 1 - (Math.abs(u) - at) * (H - 2.4) / (L0 / 2 - at)); }; for (const s of [-1, 1]) for (let u = -L0 / 2; u < L0 / 2 - .1; u += 3) { const y0 = cab(u), y1 = cab(u + 3), l = hyp(3, y1 - y0), t = Math.atan2(y1 - y0, 3); ax ? g.box(s * 9.6, (y0 + y1) / 2, u + 1.5, .26, .26, l, '#8f9aa6', -t) : g.box(u + 1.5, (y0 + y1) / 2, s * 9.6, l, .26, .26, '#8f9aa6', 0, 0, t); if (y0 > 2) b(u, (y0 + .9) / 2, s * 9.6, .07, y0 - .9, .07, '#8f9aa6'); }
  for (let k = -54; k <= 54; k += 27) for (const s of [-1, 1]) { const x = mx + (ax ? s * 8.6 : k), z = mz + (ax ? k : s * 8.6), ry = ax ? (s > 0 ? Math.PI : 0) : (s > 0 ? Math.PI / 2 : -Math.PI / 2); for (const q of [SETS.post, SETS.lamp]) q.add(x, 0, z, 1, 1, 1, '#fff', 0, ry, 0, 7); }
  const m = new THREE.Mesh(g.geometry().translate(mx, 0, mz), MAT.city); m.castShadow = m.receiveShadow = true; scene.add(m);
  // a painted welcome board over the road at each end, seen as you arrive
  for (const [C, e] of [[A, -1], [B, 1]]) { const f = A.cx < B.cx || A.cz < B.cz ? e : -e, u = f * (L0 / 2 - 6), g2 = new Geo(); for (const s of [-1, 1]) ax ? g2.box(s * 8.7, 3.6, u, .35, 7.2, .35, '#4c5560') : g2.box(u, 3.6, s * 8.7, .35, 7.2, .35, '#4c5560'); ax ? g2.box(0, 7.3, u, 17.6, 3.1, .3, '#4c5560') : g2.box(u, 7.3, 0, .3, 3.1, 17.6, '#4c5560'); const o = new THREE.Mesh(g2.geometry().translate(mx, 0, mz), MAT.city); o.castShadow = true; scene.add(o); const p = new THREE.Mesh(new THREE.PlaneGeometry(17, 2.8), welcome(C)); ax ? p.position.set(mx, 7.3, mz + u - f * .2) : p.position.set(mx + u - f * .2, 7.3, mz); p.rotation.y = ax ? (f > 0 ? Math.PI : 0) : (f > 0 ? -Math.PI / 2 : Math.PI / 2); scene.add(p); const q = new THREE.Mesh(p.geometry, welcome(C === A ? B : A, 'Straight ahead')); q.position.copy(p.position); ax ? q.position.z += f * .4 : q.position.x += f * .4; q.rotation.y = p.rotation.y + Math.PI; scene.add(q); }
}
const boards = {}; function welcome(C, line = 'Welcome') {
  if (boards[C.id + line]) return boards[C.id + line]; const c = canvas(1360, 224), t = new THREE.CanvasTexture(c), draw = () => { const g = c.getContext('2d'); g.fillStyle = '#14532d'; g.fillRect(0, 0, 1360, 224); g.strokeStyle = '#f4f1ea'; g.lineWidth = 7; g.strokeRect(12, 12, 1336, 200); g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 92px "Baloo 2",sans-serif'; g.fillText(C.hi, 360, 118, 600); g.fillText(C.name, 980, 100, 640); g.font = '500 40px "Baloo 2",sans-serif'; g.fillText(line, 980, 174, 600); t.needsUpdate = true; };
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; draw(); if (document.fonts) document.fonts.ready.then(draw, () => { }); return boards[C.id + line] = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .18, roughness: .5 });
}
CITIES.forEach((C, k) => { C.id = k; }); for (const C of CITIES) buildCity(C);
for (const A of CITIES) for (const B of CITIES) if ((B.cx === A.cx + 1 && B.cz === A.cz) || (B.cx === A.cx && B.cz === A.cz + 1)) buildBridge(A, B);
CUR = CITIES[0];
// once a block is on the graphics card its working copy can go
for (const m of blockMeshes) { m.geometry.computeBoundingSphere(); for (const k in m.geometry.attributes) m.geometry.attributes[k].onUpload(function () { this.array = null; }); }
// where each city keeps its hospital, garage and police post
for (const C of CITIES) { C.place = {}; C.map.forEach((q, j) => [...q].forEach((T, i) => { if ('HKP'.includes(T)) C.place[T] = [bc(i) + C.cx * SPAN, bc(j) + C.cz * SPAN + 12]; })); }
for (const s of ALLSETS) s.build();

const onKerb = (x, z) => { const c = cityOf(x, z), u = Math.abs(x - c.cx * SPAN), v = Math.abs(z - c.cz * SPAN); if (u > 217 || v > 217) { const b = bridgeAt(x, z); return b < 0 || b >= 7; } const a = Math.abs(((x - R0) % 60 + 60) % 60 - 30), b = Math.abs(((z - R0) % 60 + 60) % 60 - 30); return a < 23 && b < 23; };
const blockAt = (x, z) => { const i = Math.floor((x - R0) / PITCH), j = Math.floor((z - R0) / PITCH); return i < -10 || j < -10 || i > 17 || j > 7 ? null : solids[sid(i, j)]; };
// push a circle out of walls; returns the wall normal or null
function pushOut(o, r) {
  let hit = null; const b = blockAt(o.x, o.z);
  if (b) for (const s of b) {
    const cx = clamp(o.x, s.x0, s.x1), cz = clamp(o.z, s.z0, s.z1), dx = o.x - cx, dz = o.z - cz, d = hyp(dx, dz);
    if (d >= r) continue;
    if (d > 1e-4) { hit = [dx / d, dz / d]; o.x = cx + hit[0] * r; o.z = cz + hit[1] * r; }
    else { const e = [[o.x - s.x0, -1, 0], [s.x1 - o.x, 1, 0], [o.z - s.z0, 0, -1], [s.z1 - o.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; hit = [e[1], e[2]]; o.x += e[1] * (e[0] + r); o.z += e[2] * (e[0] + r); }
  }
  const E = EDGE - r + .8, C = cityOf(o.x, o.z), OX = C.cx * SPAN, OZ = C.cz * SPAN; // the shore stops you, except where a bridge leads off
  for (const [a, b, A, B, nx, nz] of [['x', 'z', OX, OZ, 1, 0], ['z', 'x', OZ, OX, 0, 1]]) { const u = o[a] - A, v = o[b] - B + 30, s = Math.sign(u); if (Math.abs(u) <= E) continue; const out = hasCity(C.cx + s * nx, C.cz + s * nz), lim = BRW - .25 - r; if (out && Math.abs(v) < (Math.abs(u) > E + 1 ? 40 : BRW)) { if (Math.abs(v) > lim) { const t = Math.sign(v); o[b] = B - 30 + t * lim; hit = [-t * nz, -t * nx]; } } else { hit = [-s * nx, -s * nz]; o[a] = A + s * E; } }
  return hit;
}
const inWall = (x, y, z, r = .3) => { const b = blockAt(x, z); return !!b && b.some(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r && y < s.h + r); };

// ---------- time of day: hour, sky top, sky bottom, sun colour, sun strength, ambient ----------
const DAY = [[0, '#0a1020', '#1f2a3d', '#9db4dc', .25, .42], [5, '#18233c', '#4e4a60', '#a9b4dc', .22, .42], [6.5, '#5a7fc0', '#ffb385', '#ffc08a', .6, .55], [9, '#3f9bdc', '#d3ecee', '#fff3da', .6, .47], [15, '#3a8fd4', '#f6e4c4', '#ffedc4', .64, .47], [17.5, '#5877bd', '#ffbd7a', '#ffc37e', .82, .48], [18.8, '#3b4470', '#e08a64', '#ff9a66', .55, .48], [20, '#111a30', '#33374f', '#a3b2dc', .26, .44], [24, '#0a1020', '#1f2a3d', '#9db4dc', .25, .42]];
const c1 = new THREE.Color(), c2 = new THREE.Color(), GREY = new THREE.Color('#8b95a5');
let nightness = 0;
function applySky(h, wet, fx, fz, gx, gz) {
  let k = 0; while (DAY[k + 1][0] < h) k++; const a = DAY[k], b = DAY[k + 1], t = (h - a[0]) / (b[0] - a[0]);
  const mix = (o, n) => o.copy(c1.set(a[n])).lerp(c2.set(b[n]), t);
  nightness = h > 18 ? clamp((h - 18) / 1.3, 0, 1) : h < 6.6 ? clamp((6.6 - h) / 1.2, 0, 1) : 0;
  mix(skyU.top.value, 1); mix(skyU.bot.value, 2); mix(sun.color, 3); const dim = 1 - nightness * .72, air = Atmos.at(h), real = 1 - Math.max(nightness, .22), phys = (o, q, w) => o.lerp(c1.setRGB(Math.min(1, q[0]), Math.min(1, q[1]), Math.min(1, q[2])).convertLinearToSRGB(), w);
  phys(skyU.top.value, air.top, real); phys(skyU.bot.value, air.hor, real); if (h > 6 && h < 19) phys(sun.color, air.sun, .62 * (1 - nightness));
  skyU.top.value.lerp(c1.copy(GREY).multiplyScalar(dim * .75), wet * .8); skyU.bot.value.lerp(c1.copy(GREY).multiplyScalar(dim), wet * .8);
  for (const q of [skyU.top.value, skyU.bot.value, sun.color]) q.convertSRGBToLinear(); WET.value = wet; NIGHT.value = nightness; skyU.cover.value = wet; skyU.nk.value = nightness; skyU.ct.value = WIND.value;
  scene.fog.color.copy(skyU.bot.value); scene.fog.near = 50 * VIEW; scene.fog.far = (420 - wet * 170) * VIEW; hillMat.color.copy(skyU.bot.value).lerp(skyU.top.value, .38);
  hemi.color.copy(skyU.bot.value).lerp(c1.set('#ffffff'), .5); hemi.intensity = lerp(a[5], b[5], t) * .5; sun.intensity = lerp(a[4], b[4], t) * 3 * (1 - wet * .65);
  const day = h > 6 && h < 19, ang = day ? (Math.round(h * 60) / 60 - 6) / 13 * Math.PI : 1.1, dx = Math.cos(ang) * .8, dy = Math.max(.24, Math.sin(ang)), l = hyp(dx, dy, .5);
  aim(sun, fx, fz, NEAR, 150, dx, dy, .5); aim(sunFar, gx, gz, FAR, 300, dx, dy, .5);
  skyU.sun.value.set(dx / l, day ? Math.sin(ang) / l : dy / l, .5 / l).normalize(); skyU.glow.value.copy(sun.color).multiplyScalar(day ? 1 - wet : .3 * (1 - wet));
  for (const m of MAT.f) m.emissiveIntensity = nightness * 2.1; MAT.shop.emissiveIntensity = .10 + nightness * 1.5; MAT.sign.emissiveIntensity = .08 + nightness * .95; MAT.lamp.emissiveIntensity = nightness * 10; sea.material.color.setScalar(1);
}

// image-based light: the sky, sun glow and a ground tone are baked into a reflection map that follows the time and weather
const envScene = new THREE.Scene(), envGround = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide, toneMapped: false })); { const s = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), sky.material); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -2; envScene.add(s, envGround); }
let pmrem = null, envRT = null, envH = -9, envW = -9;
function updateEnv(R, h) {
  Atmos.bake(R); if (Math.abs(h - envH) < (ASSETS.low ? .4 : .12) && Math.abs(WET.value - envW) < .12) return; envH = h; envW = WET.value; pmrem = pmrem || new THREE.PMREMGenerator(R);
  envGround.material.color.copy(skyU.bot.value).multiplyScalar(.3).lerp(c1.set('#6b5548').convertSRGBToLinear().multiplyScalar(1 - nightness * .9), .5); const old = envRT; envRT = pmrem.fromScene(envScene, .02, .1, 100); scene.environment = envRT.texture; if (old) old.dispose();
}
