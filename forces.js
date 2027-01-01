// Toofan Nagar: forces and light in the air. Springs under every vehicle, ground that keeps tyre tracks, footprints and craters,
// a water surface solved as a real wave field, slow motion, and beams and glowing signs that light the air and walls around them.

// ---------- the shape of the road under a wheel ----------
const Craters = [];
const Road = (() => {
  // the same noise the road shader uses for potholes, so a wheel drops exactly where a hole is drawn
  const blot = (x, z) => { const u = ((x * .071 + .11) % 1 + 1) % 1 * 256 - .5, v = (1 - ((z * .071 + .11) % 1 + 1) % 1) * 256 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (p, r) => noiseData[((r + 256) % 256 * 256 + (p + 256) % 256) * 2 + 1]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  return { at(x, z) { const k = onKerb(x, z); let y = k ? .22 : 0; if (!k) { const h = clamp((blot(x, z) - .76) / .06, 0, 1); y -= h * h * (3 - 2 * h) * .12; } for (const c of Craters) { const d = hyp(x - c[0], z - c[1]) / c[2]; if (d < 1) y -= .34 * (1 - d * d) * (1 - d * d); } return y; } };
})();

// ---------- suspension: a spring and damper at each wheel carry a body that heaves, pitches and rolls ----------
const Ride = (() => {
  // [spring rate in rad/s, damping, height of the weight above the axles, wheel travel]
  const SET = { scooter: [12, .34, .30, .10], auto: [10.5, .26, .46, .11], hatch: [10, .34, .34, .12], taxi: [8.2, .24, .42, .14], suv: [8.8, .30, .56, .16], jeep: [9.4, .26, .58, .17], truck: [8, .24, .95, .18], bus: [7.2, .24, 1.0, .18] }, G = 9.8;
  const geo = {}; const shape = t => { const W = t.wheels, n = W.length, zc = W.reduce((s, w) => s + w[1], 0) / n; return { n, zc, kz: W.reduce((s, w) => s + (w[1] - zc) ** 2, 0) / n * 1.15, kx: W.reduce((s, w) => s + w[0] ** 2, 0) / n * 1.25 }; };
  return {
    on: true,
    step(c, dt, vf) {
      const t = c.t, [w, z, hg, tr] = SET[c.type], q = geo[c.type] || (geo[c.type] = shape(t)), s = Math.sin(c.h), k = Math.cos(c.h); let S = c.su;
      if (!S) { S = c.su = { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, g: t.wheels.map(([a, b]) => Road.at(c.x + k * a + s * b, c.z - s * a + k * b)), o: [], vf, h: c.h, al: 0, at: 0 }; S.y = S.g.reduce((a, b) => a + b, 0) / q.n; }
      S.al = lerp(S.al, clamp((vf - S.vf) / dt, -18, 18), Math.min(1, dt * 14)); S.at = lerp(S.at, clamp(angDiff(c.h, S.h) / dt * vf, -13, 13), Math.min(1, dt * 12)); S.vf = vf; S.h = c.h; let jolt = 0;
      const rate = t.wheels.map(([a, b], i) => { const g = Road.at(c.x + k * a + s * b, c.z - s * a + k * b), was = S.g[i]; S.g[i] = lerp(was, g, 1 - Math.exp(-dt * 34)); return (S.g[i] - was) / dt; }), N = Math.max(1, Math.ceil(dt * 240)), h = dt / N;
      for (let m = 0; m < N; m++) {
        let F = 0, tp = 0, rl = 0; t.wheels.forEach(([a, b], i) => { const zz = b - q.zc, comp = S.g[i] - (S.y - S.p * zz + S.r * a), v = S.vy - S.vp * zz + S.vr * a - rate[i]; let f = G + w * w * comp - 2 * z * w * v; if (comp > tr) f += w * w * 7 * (comp - tr); f = Math.max(0, f); jolt = Math.max(jolt, f); F += f; tp += f * zz; rl += f * a; }); // a tyre can push the body up but never pull it down
        S.vy += (F / q.n - G) * h; S.vp += (-tp / q.n - S.al * hg * .8) / q.kz * h; if (q.kx > .05) S.vr += (rl / q.n + S.at * hg * .42) / q.kx * h; S.y += S.vy * h; S.p += S.vp * h; S.r += S.vr * h;
      }
      S.p = clamp(S.p, -.2, .2); S.r = clamp(S.r, -.16, .16); if (Math.abs(S.p) >= .2) S.vp *= .5; if (Math.abs(S.r) >= .16) S.vr *= .5; S.y = clamp(S.y, -.4, 2.5); c.jolt = jolt / G;
      c.mesh.rotation.order = 'YXZ'; c.mesh.position.set(c.x, S.y + S.p * q.zc, c.z); c.mesh.rotation.x = S.p; if (q.kx > .05) c.mesh.rotation.z = S.r;
      c.wheels.forEach((o, i) => { const [a, b] = t.wheels[i]; o.position.y = t.wr + clamp(S.g[i] - (S.y - S.p * (b - q.zc) + (q.kx > .05 ? S.r * a : 0)), -tr, tr * 1.25); });
    },
    rest(c) { if (!c.su) return; c.su = null; c.wheels.forEach(o => o.position.y = c.t.wr); },
    toss(x, z, r, v) { for (const c of cars) { const d = hyp(c.x - x, c.z - z); if (c.su && d > .5 && d < r) { const k = (1 - d / r) * v / Math.max(.8, c.t.mass * .6); c.su.vy += k; c.su.vr += (Math.random() - .5) * k * .5; c.su.vp += (Math.random() - .5) * k * .3; } } }
  };
})();

// ---------- ground that gives way: a map of ruts, rubber and craters that wraps round the player ----------
// red: how deep soft ground is pressed. green: rubber and scorching. blue: craters, which break any surface.
const Ground = (() => {
  const on = !ASSETS.low, SIZE = 51.2, N = ASSETS.mid ? 1024 : 2048, CELL = 1.6, PX = N / 32, MAX = 400, L = []; let rt = null, ci = null, cj = null, f1 = 0, f2 = 0, mesh, sc, cm, fade, fs; const v = new THREE.Vector3();
  const init = R => {
    rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, stencilBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc = new THREE.Scene(); fs = new THREE.Scene();
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const n of ['aS', 'aT']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage));
    mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 aS,aT;varying vec2 q,m;varying vec3 k;void main(){q=position.xy;m=q*aS.zw;k=aT.yzw;float s=sin(aT.x),c=cos(aT.x);vec2 o=vec2(m.x*c+m.y*s,-m.x*s+m.y*c);gl_Position=vec4((aS.xy+o/' + SIZE.toFixed(1) + ')*2.-1.,0.,1.);}',
      fragmentShader: `varying vec2 q,m;varying vec3 k;float h1(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5);}
        void main(){vec2 a=abs(q);vec3 o=vec3(0.);
          if(k.x<.5){float e=1.-smoothstep(.72,1.,a.x),tr=.5+.5*sin((k.z+m.y)*62.+abs(m.x)*40.);o.r=k.y*e*(.72+.28*tr*step(a.x,.8))*(1.-smoothstep(.85,1.,a.y));}
          else if(k.x<1.5){vec2 p=q;float sole=length((p-vec2(0.,.30))/vec2(.86,.66)),heel=length((p-vec2(0.,-.62))/vec2(.66,.36)),d=min(sole,heel);o.r=k.y*(1.-smoothstep(.62,1.,d))*(.84+.16*sin(p.y*34.));}
          else if(k.x<2.5){float r=length(q),n=.5+.5*sin(atan(q.y,q.x)*7.+k.z)*.5+h1(q*9.)*.25,b=max(0.,1.-r*r*3.2*(.86+.28*n));o.b=b*b*k.y;o.r=.17*exp(-pow((r-.62)/.10,2.));o.g=(1.-smoothstep(.18,.98,r*(.72+n*.5)))*.9;}
          else{float e=1.-smoothstep(.55,1.,a.x);o.g=k.y*e*(.7+.3*h1(vec2(m.x*60.,k.z*9.)))*(1.-smoothstep(.8,1.,a.y));}
          gl_FragColor=vec4(o,1.);}` })); mesh.frustumCulled = false; sc.add(mesh);
    fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Vector3() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,0.);}', depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); fade.frustumCulled = false; fs.add(fade); TRK.value = rt.texture;
  };
  // type 0 tyre, 1 shoe or hoof, 2 crater, 3 rubber; half width and half length in metres
  const stamp = (x, z, w, l, a, type, k, e = 0) => { if (on && L.length < MAX - 4) L.push([x, z, w, l, a, type, k, e]); };
  const soft = (x, z) => onKerb(x, z), cx = () => TRKC.value.x, cz = () => TRKC.value.y;
  const tyres = c => {
    if (Math.abs(c.x - cx()) > 24 || Math.abs(c.z - cz()) > 24) { c.tk = null; return; } const s = Math.sin(c.h), k = Math.cos(c.h), W = c.tk || (c.tk = []), slide = Math.abs(c.slip || 0) > 2.8 || (c.mode === 'player' && Ground.brake && hyp(c.vx, c.vz) > 5), wd = c.type === 'scooter' ? .05 : c.t.len > 6 ? .15 : .085;
    c.t.wheels.forEach(([a, b], i) => { const x = c.x + k * a + s * b, z = c.z - s * a + k * b, o = W[i]; if (!o) { W[i] = [x, z, 0]; return; } const dx = x - o[0], dz = z - o[1], d = hyp(dx, dz); if (d < .2) return; if (d < 3) { const A = Math.atan2(dx, dz), mx = (x + o[0]) / 2, mz = (z + o[1]) / 2; o[2] = (o[2] + d) % 100; if (soft(mx, mz)) stamp(mx, mz, wd * 1.9, d / 2 + .07, A, 0, Math.min(.98, .68 + c.t.mass * .12), o[2]); else { if (WET.value > .2) stamp(mx, mz, wd, d / 2 + .05, A, 0, .5, o[2]); if (slide && b < .4) stamp(mx, mz, wd, d / 2 + .05, A, 3, clamp(.3 + Math.abs(c.slip || 0) * .07, .3, .8), o[2]); } } o[0] = x; o[1] = z; });
  };
  const feet = p => { const g = p.g; if (!g.visible || Math.abs(g.position.x - cx()) > 18 || Math.abs(g.position.z - cz()) > 18) return; const T = p.trod || (p.trod = [[0, 0], [0, 0]]); [p.fL, p.fR].forEach((f, i) => { v.setFromMatrixPosition(f.matrixWorld); if (v.y - g.position.y > .125 || v.y < -.5) return; const o = T[i], d = hyp(v.x - o[0], v.z - o[1]); if (d < .28) return; o[0] = v.x; o[1] = v.z; const h = g.rotation.y; stamp(v.x + Math.sin(h) * .07, v.z + Math.cos(h) * .07, .055, .145, h, 1, .55); }); };
  return {
    on, brake: 0, stamp, init,
    crater(x, z, r) { Craters.push([x, z, r * .56, 0]); if (Craters.length > 6) Craters.shift(); stamp(x, z, r, r, Math.random() * 6, 2, 1, Math.random() * 6); },
    clear() { ci = null; },
    draw(R, px, pz, walkers, cows) {
      if (!on) return; if (!rt) init(R); const i = Math.floor(px / CELL), j = Math.floor(pz / CELL), was = R.getRenderTarget(), ac = R.autoClear, col = R.getClearColor(new THREE.Color()).clone(), al = R.getClearAlpha(), now = G0.t; TRKC.value.set((i + .5) * CELL, (j + .5) * CELL, 1);
      R.autoClear = false; R.setClearColor(0, 0); const wipe = (x, y, w, h) => { rt.scissorTest = true; rt.scissor.set(x, y, w, h); R.setRenderTarget(rt); R.clear(true, false, false); rt.scissorTest = false; rt.scissor.set(0, 0, N, N); };
      if (ci === null || Math.abs(i - ci) > 15 || Math.abs(j - cj) > 15) { wipe(0, 0, N, N); for (const c of cars) c.tk = null; } else { const m = a => ((a % 32) + 32) % 32; for (let a = ci; a !== i;) { a += Math.sign(i - ci); wipe(m(a + (i > ci ? 15 : -16)) * PX, 0, PX, N); } for (let a = cj; a !== j;) { a += Math.sign(j - cj); wipe(0, m(a + (j > cj ? 15 : -16)) * PX, N, PX); } } ci = i; cj = j;
      for (const c of cars) tyres(c); for (const p of walkers) feet(p); for (const c of cows) { const d = c.trod ? hyp(c.x - c.trod[0], c.z - c.trod[1]) : 9; if (d > .42) { c.trod = [c.x, c.z]; c.tside = -(c.tside || 1); for (const [f, o] of [[.55, .14], [-.55, -.14]]) { const s = Math.sin(c.h), k = Math.cos(c.h), e = o * c.tside; stamp(c.x + s * f + k * e, c.z + k * f - s * e, .06, .07, c.h, 1, .7); } } }
      const A = mesh.geometry.attributes, a = A.aS.array, b = A.aT.array; let n = 0; for (const [x, z, w, l, t, ty, k, e] of L) { const u = x / SIZE - Math.floor(x / SIZE), q = z / SIZE - Math.floor(z / SIZE), m = (w + l) / SIZE; for (const ox of [0, u < m ? 1 : u > 1 - m ? -1 : 9]) for (const oz of [0, q < m ? 1 : q > 1 - m ? -1 : 9]) { if (ox === 9 || oz === 9 || n >= MAX) continue; a.set([u + ox, q + oz, w, l], n * 4); b.set([t, ty, k, e], n * 4); n++; } } L.length = 0;
      R.setRenderTarget(rt); const upd = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; if (now - f1 > .42 || now < f1) { f1 = now; f2 = (f2 + 1) % 3; fade.material.uniforms.c.value.set(1 / 255, f2 ? 1 / 255 : 0, f2 ? 0 : 1 / 255); R.render(fs, cm); for (const c of Craters) c[3] += .42; while (Craters.length && Craters[0][3] > 200) Craters.shift(); }
      if (n) { mesh.geometry.instanceCount = n; A.aS.needsUpdate = A.aT.needsUpdate = true; R.render(sc, cm); } R.shadowMap.autoUpdate = upd; R.setRenderTarget(was); R.setClearColor(col, al); R.autoClear = ac;
    }, get rt() { return rt; }
  };
})();
const G0 = { t: 0 };

// ---------- water as a fluid: the wave equation on a grid round the player, pushed by hulls, swimmers, splashes and rain ----------
const Fluid = (() => {
  const on = !ASSETS.low, N = 256, SIZE = 38.4, K = 10, F = Array.from({ length: K }, () => new THREE.Vector4()), D = Array.from({ length: K }, () => new THREE.Vector4()); let a = null, b, sc, cm, m, idle = true, age = 0;
  const init = () => { const o = { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }; a = new THREE.WebGLRenderTarget(N, N, o); b = a.clone(); cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc = new THREE.Scene();
    m = new THREE.ShaderMaterial({ uniforms: { S: { value: null }, c: { value: new THREE.Vector2() }, F: { value: F }, D: { value: D }, n: { value: 0 }, dt: { value: 1 / 60 }, t: { value: 0 }, wet: WET }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LOCAL_GLSL + `varying vec2 v;uniform sampler2D S;uniform vec2 c;uniform vec4 F[${K}],D[${K}];uniform int n;uniform float dt,t,wet;
      const float SZ=${SIZE.toFixed(1)},E=1./${N}.;vec2 at(vec2 u){return c+(fract(u-c/SZ+.5)-.5)*SZ;}bool land(vec2 p){vec2 l=abs(cityLocal(p));return max(l.x,l.y)<227.;}
      float H(vec2 u,float h){return land(at(u))?h:texture2D(S,u).r;} // walls send waves back
      void main(){vec2 p=at(v);if(land(p)){gl_FragColor=vec4(0.);return;}vec2 s=texture2D(S,v).rg;float h=s.r,w=s.g;
        float lap=(H(v+vec2(E,0.),h)+H(v-vec2(E,0.),h)+H(v+vec2(0.,E),h)+H(v-vec2(0.,E),h))*.2*1.0+(H(v+vec2(E,E),h)+H(v-vec2(E,E),h)+H(v+vec2(E,-E),h)+H(v+vec2(-E,E),h))*.05-h;
        float dx=SZ*E,cc=2.7;w+=lap*cc*cc/(dx*dx)*dt*1.0;
        for(int i=0;i<${K};i++){if(i>=n)break;vec2 d=p-F[i].xy,q=vec2(d.x*D[i].z+d.y*D[i].w,d.x*-D[i].w+d.y*D[i].z)/vec2(D[i].x,F[i].z);float g=exp(-dot(q,q));w+=F[i].w*g*dt;w+=D[i].y*q.y*g*dt;}
        if(wet>.2){vec2 g=floor(v*${N}./3.);float r=fract(sin(dot(g+floor(t*11.)*7.,vec2(12.98,78.2)))*43758.5);if(r>.9975)w-=1.1*wet;}
        vec2 e=abs(fract(v-c/SZ+.5)-.5);float edge=smoothstep(.49,.40,max(e.x,e.y));w*=exp(-dt*.55);h+=w*dt;h*=exp(-dt*.10)*mix(.86,1.,edge);w*=mix(.86,1.,edge);gl_FragColor=vec4(clamp(h,-.7,.7),clamp(w,-5.,5.),0.,1.);}` }); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q); };
  return {
    on, get state() { return a; },
    // boats and bodies: x, z, half width, half length, heading, lift, bow push
    step(R, P, dt, boats) {
      if (!on) return; const c = cityOf(P.x, P.z), near = Math.max(Math.abs(P.x - c.cx * SPAN), Math.abs(P.z - c.cz * SPAN)) > 196; SIMU.simC.value.z = near ? 1 : 0; if (!near) { HITS.length = 0; idle = true; return; } if (!a) init(); const was = R.getRenderTarget(), upd = R.shadowMap.autoUpdate, ac = R.getClearColor(new THREE.Color()).clone(), al = R.getClearAlpha(); R.shadowMap.autoUpdate = false;
      if (idle) { idle = false; R.setClearColor(0, 0); for (const t of [a, b]) { R.setRenderTarget(t); R.clear(); } R.setClearColor(ac, al); } let n = 0; const put = (x, z, w, l, h, lift, push) => { if (n >= K || hyp(x - P.x, z - P.z) > 19) return; F[n].set(x, z, l, lift); D[n++].set(w, push, Math.cos(h), -Math.sin(h)); };
      for (const q of boats) { const v = q.v || 0; if (hyp(q.vx, q.vz) > .25) put(q.x + Math.sin(q.h) * q.t.len * .12, q.z + Math.cos(q.h) * q.t.len * .12, q.t.w * .5, q.t.len * .42, q.h, -Math.abs(v) * .22, v * 1.15); } if (P.sea === 'swim' && P.sp > .3) put(P.x, P.z, .34, .8, P.h, -.3, P.sp * 1.3); while (HITS.length) { const [x, z, k] = HITS.pop(); put(x, z, .42 + k * .25, .42 + k * .25, 0, -k * 1.9 / Math.max(dt, .004) * .9, 0); }
      const u = m.uniforms, N2 = dt > .021 ? 2 : 1; u.n.value = n; u.c.value.set(P.x, P.z); u.dt.value = Math.min(dt, .04) / N2; for (let i = 0; i < N2; i++) { u.S.value = a.texture; u.t.value = (age += dt / N2) % 500; R.setRenderTarget(b); R.render(sc, cm); [a, b] = [b, a]; u.n.value = i ? n : n; } SIMU.sim.value = a.texture; SIMU.simC.value.x = P.x; SIMU.simC.value.y = P.z; R.setRenderTarget(was); R.shadowMap.autoUpdate = upd;
    }
  };
})();

// ---------- time ramping: the clock eases down for the big moments, or while you ask for it ----------
const Ramp = {
  k: 1, charge: 1, held: false, low: 1, left: 0, rest: 0, wait: 0, auto: true,
  hit(low, len, wait = 0) { if (!this.auto || this.rest > 0) return; Object.assign(this, { low, left: len, rest: 9, wait }); },
  toggle() { if (!this.held && this.charge < .2) return false; this.held = !this.held; return true; },
  step(raw, live) { if (!live) { this.k = 1; this.left = 0; this.held = false; return 1; } raw = Math.min(raw, .05); this.rest -= raw; if (this.wait > 0) this.wait -= raw; else this.left -= raw; if (this.held) { this.charge -= raw / 5; if (this.charge <= 0) { this.charge = 0; this.held = false; } } else this.charge = Math.min(1, this.charge + raw / 9);
    const want = this.held ? .28 : this.left > 0 && this.wait <= 0 ? this.low : 1; this.k += (want - this.k) * (1 - Math.exp(-raw * (want < this.k ? 15 : 4.5))); if (Math.abs(this.k - 1) < .004 && want === 1) this.k = 1; return this.k; }
};

// ---------- lights that reach the air and the surfaces near them ----------
const Glow = (() => {
  const on = !ASSETS.low, n = ASSETS.mid ? 10 : 16, signs = SIGNLIST, LP = Array.from({ length: n }, () => new THREE.Vector4()), LC = Array.from({ length: n }, () => new THREE.Vector4()), HP = Array.from({ length: 4 }, () => new THREE.Vector4()), HD = Array.from({ length: 4 }, () => new THREE.Vector4()), M4 = new THREE.Matrix4(); let mats = null, vol, tmp, emi, w = 0, h = 0, num = 0, heads = 0;
  const DEP = 'varying vec2 v;uniform sampler2D D;uniform vec4 P;uniform vec2 T,px;uniform mat4 IV;float Z(vec2 u){return P.x/(P.y-texture2D(D,u).x*P.z);}';
  const make = () => { const U = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, { value: x }])), base = { D: null, P: new THREE.Vector4(), T: new THREE.Vector2(), px: new THREE.Vector2(), IV: new THREE.Matrix4(), LP, LC, n: 0, HP, HD, hn: 0 }, mk = (o, f) => new THREE.ShaderMaterial({ uniforms: U({ ...base, ...o }), vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    return {
      vol: mk({ SN: null, SF: null, MN: new THREE.Matrix4(), MF: new THREE.Matrix4(), sunD: new THREE.Vector3(), sunC: new THREE.Color(), den: .01, tN: detailTex, t: 0 }, '#include <packing>\n' + DEP + `uniform vec4 LP[${n}],LC[${n}],HP[4],HD[4];uniform int n,hn;uniform sampler2D SN,SF,tN;uniform mat4 MN,MF;uniform vec3 sunD,sunC;uniform float den,t;
        float lit(vec3 p){vec3 a=(MN*vec4(p,1.)).xyz;if(all(lessThan(abs(a.xy-.5),vec2(.48)))&&a.z<1.)return step(a.z-.0006,unpackRGBAToDepth(texture2D(SN,a.xy)));vec3 b=(MF*vec4(p,1.)).xyz;if(all(lessThan(abs(b.xy-.5),vec2(.49)))&&b.z<1.)return step(b.z-.0012,unpackRGBAToDepth(texture2D(SF,b.xy)));return 1.;}
        void main(){vec3 o=IV[3].xyz,r=mat3(IV)*vec3((v*2.-1.)*T,-1.);float k=length(r);r/=k;float L=min(Z(v)*k,400.);vec3 acc=vec3(0.);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
          float s=dot(sunC,vec3(1.));if(s>.002||hn>0){float far=min(L,hn>0&&s<.01?52.:90.),c=dot(r,sunD),ph=.10+.90*pow(max(0.,.5+.5*c),9.),a=0.;for(int i=0;i<STEPS;i++){float q=(float(i)+j)/float(STEPS),t1=far*q*q*.75+far*q*.25,dt=far*(1.5*q+.25)/float(STEPS);vec3 p=o+r*t1;float d=den*exp(-max(p.y,0.)*.055)*(.45+1.1*texture2D(tN,p.xz*.018+p.y*.03+t*vec2(.004,.002)).g);
              if(s>.002)acc+=sunC*lit(p)*ph*d*dt;for(int h=0;h<4;h++){if(h>=hn)break;vec3 e=p-HP[h].xyz;float l=length(e),q2=dot(e,HD[h].xyz)/max(l,.01);acc+=vec3(1.,.90,.68)*HP[h].w*smoothstep(.90,.985,q2)*smoothstep(.1,1.2,l)/(1.+l*l*.022)*(1.-smoothstep(30.,46.,l))*d*dt*2.3;}}}
          for(int i=0;i<${n};i++){if(i>=n)break;vec3 e=LP[i].xyz-o;float b=dot(e,r),h2=max(dot(e,e)-b*b,0.)+.035,h=sqrt(h2),I=(atan((L-b)/h)-atan(-b/h))/h;float y=(o.y+r.y*clamp(b,0.,L))-LP[i].y;float cone=LC[i].w<.01?mix(.30,1.,smoothstep(.5,-1.2,y)):1.;acc+=LC[i].rgb*I*cone*(1.-smoothstep(LP[i].w*.35,LP[i].w,h))*den*1.5;}
          gl_FragColor=vec4(min(acc,vec3(6.)),1.);}`.replace(/STEPS/g, ASSETS.mid ? '12' : '16')),
      soft: mk({ S: null }, DEP + 'uniform sampler2D S;void main(){float z=Z(v),w=0.;vec3 a=vec3(0.);for(int x=0;x<4;x++)for(int y=0;y<4;y++){vec2 u=v+(vec2(x,y)-1.5)*px*1.35;float q=1./(.15+abs(Z(u)-z)/max(z*.10,.3));a+=texture2D(S,u).rgb*q;w+=q;}gl_FragColor=vec4(a/w,1.);}'),
      emi: mk({}, DEP + `uniform vec4 LP[${n}],LC[${n}],HP[4],HD[4];uniform int n,hn;vec3 pos(vec2 u){float z=Z(u);return vec3((u*2.-1.)*T*z,-z);}
        void main(){vec3 p=pos(v);gl_FragColor=vec4(0.,0.,0.,1.);if(p.z<-120.)return;vec3 a1=pos(v+vec2(px.x,0.))-p,a2=p-pos(v-vec2(px.x,0.)),b1=pos(v+vec2(0.,px.y))-p,b2=p-pos(v-vec2(0.,px.y)),N=normalize(cross(abs(a1.z)<abs(a2.z)?a1:a2,abs(b1.z)<abs(b2.z)?b1:b2));if(dot(N,p)>0.)N=-N;N=mat3(IV)*N;vec3 w=(IV*vec4(p,1.)).xyz,c=vec3(0.);
          for(int i=0;i<${n};i++){if(i>=n)break;if(LC[i].w<.01)continue;vec3 e=LP[i].xyz-w;float d2=dot(e,e),d=sqrt(d2);c+=LC[i].rgb*LC[i].w*(.18+.82*max(dot(N,e/d),0.))/(1.+d2*.55)*(1.-smoothstep(LP[i].w*.5,LP[i].w,d));}
          for(int h=1;h<4;h++){if(h>=hn)break;vec3 e=w-HP[h].xyz;float l=length(e);c+=vec3(1.,.88,.64)*HP[h].w*smoothstep(.90,.985,dot(e,HD[h].xyz)/max(l,.01))*(.25+.75*max(-dot(N,e/l),0.))*smoothstep(.3,1.5,l)/(1.+l*l*.03)*(1.-smoothstep(26.,42.,l))*1.6;}
          gl_FragColor=vec4(min(c,vec3(8.)),1.);}`) }; };
  const c0 = new THREE.Color();
  return {
    on, signs, get num() { return num; },
    gather(cam, P, G, night, lit) { // the brightest and nearest few
      if (!on) return; const X = cam.position.x, Z = cam.position.z, C = [], add = (x, y, z, r, g, b, rad, surf, k) => { const d = hyp(x - X, z - Z); if (d < 85) C.push([(r + g + b) * k / (1 + d * d * .01), x, y, z, r, g, b, rad, surf]); };
      if (night > .03) { const c = cityOf(X, Z), ox = c.cx * SPAN, oz = c.cz * SPAN; for (let i = Math.floor((X - ox - 60 + 210) / 60); i <= Math.floor((X - ox + 60 + 210) / 60); i++) for (let j = Math.floor((Z - oz - 60 + 210) / 60); j <= Math.floor((Z - oz + 60 + 210) / 60); j++) { const bx = i * 60 - 180, bz = j * 60 - 180; if (Math.abs(bx) > 185 || Math.abs(bz) > 185) continue; for (const a of [-24.1, 24.1]) for (const b of [-12, 12]) add(ox + bx + a, 5.55, oz + bz + b, 1.0 * night, .66 * night, .32 * night, 9, 0, 1); } for (const s of signs) if (Math.abs(s[0] - X) < 60 && Math.abs(s[2] - Z) < 60) add(s[0], s[1], s[2], s[3] * night, s[4] * night, s[5] * night, 9, 1, 1.5); }
      heads = 0; const H = []; for (const c of cars) { if (c.hp <= 0) { if (c.dead > 0) { const f = .75 + .25 * Math.sin(G.t * 23 + c.x) * Math.sin(G.t * 11); add(c.x, 1.7, c.z, 3.4 * f, 1.25 * f, .25 * f, 13, 1, 3); } continue; } const d = hyp(c.x - X, c.z - Z); if (d > 60 || c.boat) continue; const s = Math.sin(c.h), k = Math.cos(c.h), B = c.t.len / 2, run = c === P.car || c.mode === 'traffic' || c.mode === 'cop' || c.mode === 'rival';
        if (run && night > .15) { const br = c.su && c.su.al < -3 ? 1.5 : .5; add(c.x - s * (B + .25), .75, c.z - k * (B + .25), br * night, .05 * night, .03 * night, 5, 1, 1.2); H.push([c === P.car ? -1 : d, c.x + s * (B + .05), c.type === 'scooter' ? .95 : .8, c.z + k * (B + .05), s, k]); }
        if (c.mode === 'cop' && lit) { const q = (G.t * 6 | 0) % 2, e = .35 + .65 * night; add(c.x, 2.2, c.z, q ? .1 * e : 2.4 * e, .08 * e, q ? 2.6 * e : .1 * e, 14, 1, 2); } }
      H.sort((a, b) => a[0] - b[0]); const own = H.length && H[0][0] === -1; if (!own) HP[0].w = 0, heads = 1; for (const [, x, y, z, s, k] of H) { if (heads > 3) break; HP[heads].set(x, y, z, night); HD[heads].set(s * .995, -.085, k * .995, 0).normalize(); heads++; } if (heads === 1 && !own) heads = 0;
      if (P.flashK > .05) add(P.flashX, 1.8, P.flashZ, P.flashK * 2, P.flashK * 1.1, P.flashK * .4, 20, 1, 4); C.sort((a, b) => b[0] - a[0]); num = Math.min(n, C.length); for (let i = 0; i < num; i++) { const c = C[i]; LP[i].set(c[1], c[2], c[3], c[7]); LC[i].set(c[4], c[5], c[6], c[8]); }
    },
    run(post, cam, P4, t, sunD, sunC, den) {
      const R = post.R, W = post.w >> 1, Hh = post.h >> 1; if (!mats) mats = make(); if (w !== W || h !== Hh) { w = W; h = Hh; for (const q of [vol, tmp, emi]) q && q.dispose(); const mk = () => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }); vol = mk(); tmp = mk(); emi = mk(); }
      const ty = Math.tan(cam.fov * Math.PI / 360); for (const k in mats) { const u = mats[k].uniforms; u.D.value = post.scn.depthTexture; u.P.value.copy(P4); u.T.value.set(ty * cam.aspect, ty); u.px.value.set(1 / w, 1 / h); u.IV.value.copy(cam.matrixWorld); u.n.value = num; u.hn.value = heads; }
      const u = mats.vol.uniforms, sn = sun.shadow.map, sf = sunFar.shadow.map; u.SN.value = sn && sn.texture; u.SF.value = sf && sf.texture; u.MN.value.copy(sun.shadow.matrix); u.MF.value.copy(sunFar.shadow.matrix); u.sunD.value.copy(sunD).normalize(); u.sunC.value.copy(sunC); u.den.value = den; u.t.value = t % 900; post.pass(mats.vol, tmp); mats.soft.uniforms.S.value = tmp.texture; post.pass(mats.soft, vol); const some = num > 0 || heads > 1; if (some) post.pass(mats.emi, emi); return [vol.texture, some ? emi.texture : null];
    }
  };
})();
