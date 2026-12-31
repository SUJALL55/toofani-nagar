// Toofan Nagar: jumping, diving, swimming and climbing out of the water.
// Hands follow paths set out round the shoulder and the elbows are solved from them, so a stroke bends where a real one does.
const Moves = (() => {
  const GR = 11, q = Array.from({ length: 5 }, () => new THREE.Quaternion()), E = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), O = new THREE.Vector3(), W = new THREE.Vector3(), H = new THREE.Vector3();
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = x => x - Math.floor(x);
  const to = (b, x, y, z, w = 1) => { q[0].setFromEuler(E.set(x, y, z)); w >= 1 ? b.quaternion.copy(q[0]) : b.quaternion.slerp(q[0], w); };
  // a value that passes through a at take-off, b at the top and c just before landing
  const arc3 = (r, a, b, c) => r > 0 ? lerp(b, a, r * (.6 + .4 * r)) : lerp(b, c, -r * (.6 - .4 * r));

  // ---------- jumping on land ----------
  // r: 1 leaving the ground, 0 at the top, -1 coming down. The legs either tuck and reach for the ground, or stride.
  function air(p, r, run, w) {
    r = clamp(r, -1.15, 1); const A = (a, b, c, d, e, f) => lerp(arc3(r, a, b, c), arc3(r, d, e, f), run), L = p.lead || 1;
    p.pelvis.rotation.x = lerp(p.pelvis.rotation.x, A(.02, .10, .08, .10, .10, .04), w); to(p.body, A(-.06, .20, .24, .06, .16, .22), 0, 0, w); to(p.head, A(-.10, -.06, .16, -.12, -.10, .10), 0, 0, w);
    for (const [l, k, f, u, e, h, sd, i] of [[p.lL, p.kL, p.fL, p.aL, p.eL, p.hL, 1, 0], [p.lR, p.kR, p.fR, p.aR, p.eR, p.hR, -1, 1]]) {
      const lead = sd === L; if (p.air) { lead ? to(l, A(-.02, -.62, -.36, -1.18, -1.10, -.52), 0, sd * .05, w) : to(l, A(.06, -.50, -.30, .50, .34, -.10), 0, sd * .05, w); to(k, lead ? A(.08, .88, .42, 1.30, .72, .16) : A(.08, .80, .40, .30, .98, .86), 0, 0, w); to(f, lead ? A(.80, .45, -.02, .10, .10, -.20) : A(.80, .45, 0, .95, .70, .25), 0, 0, w); }
      const x = lead ? A(-2.25, -1.45, -.60, .62, .50, .12) : A(-2.25, -1.45, -.60, -1.15, -.95, -.45); to(u, x, 0, sd * A(.16, .42, .62, .14, .34, .52), w); to(e, A(-.55, -.65, -.62, -1.35, -1.15, -.80), sd * .3, 0, w); to(h, 0, sd * .3, 0, w); if (w > .5) curl(p, i, lerp(.35, .9, run));
    }
  }
  // knees and hips folding under the weight; the feet are put back on the ground by the leg solver
  function squat(p, d) { if (Math.abs(d) < .002) return; p.pelvis.position.y -= d; const a = Math.acos(clamp(1 - Math.max(0, d) / .86, -1, 1)); for (const [l, k, f] of [[p.lL, p.kL, p.fL], [p.lR, p.kR, p.fR]]) { l.rotation.x -= a; k.rotation.x += a * 2; f.rotation.x -= a; } p.pelvis.rotation.x += d * .9; p.body.rotation.x += d * 1.5; p.head.rotation.x -= d * 1.6; for (const u of [p.aL, p.aR]) u.rotation.x += d * 3.2; for (const e of [p.eL, p.eR]) e.rotation.x -= d * 2; }

  // ---------- in the water ----------
  // One arm through a front crawl. Time, then out from the shoulder, towards the head, and towards the chest side, in arm lengths.
  const CRAWL = [[0, -.02, .80, .26], [.12, .00, .97, .14], [.26, .10, .82, .46], [.38, .10, .38, .74], [.50, .00, -.18, .74], [.60, .08, -.66, .42], [.67, .18, -.86, .02], [.76, .46, -.46, -.40], [.86, .44, .18, -.44], [.94, .18, .60, -.14]];
  const path = (K, u, o) => { u = wrap(u); let i = K.length - 1; while (K[i][0] > u) i--; const n = K.length, a = K[(i + n - 1) % n], b = K[i], c = K[(i + 1) % n], d = K[(i + 2) % n], dt = wrap(c[0] - b[0]), f = wrap(u - b[0]) / dt, p0 = wrap(b[0] - a[0]), p1 = wrap(d[0] - c[0]); for (let k = 1; k < 4; k++) { const m = (c[k] - a[k]) / (p0 + dt) * dt, n = (d[k] - b[k]) / (dt + p1) * dt; o[k - 1] = b[k] + f * (m + f * (3 * (c[k] - b[k]) - 2 * m - n + f * (2 * (b[k] - c[k]) + m + n))); } return o; };
  const o1 = [0, 0, 0], o2 = [0, 0, 0];
  // put a hand at a place given round its own shoulder; the pole says which way the elbow points
  function hand(p, i, v, pole, w = 1) { const u = i ? p.aR : p.aL, e = i ? p.eR : p.eL, sd = i ? -1 : 1, tip = palm(p, i ? 5 : 3), R = e.position.length() + tip.length(); T.copy(u.position); T.x += sd * v[0] * R; T.y += v[1] * R; T.z += v[2] * R; p.body.localToWorld(T); O.set(sd * pole[0], pole[1], pole[2]).applyQuaternion(p.body.getWorldQuaternion(q[1])).normalize(); solve(u, e, tip, T, O, -1, w); }
  // lay the body out: heading, tilt from upright towards face down, roll about its own length, middle of the body at (x, y, z)
  const MID = .98;
  function lay(p, x, y, z, h, tilt, roll) { const g = p.g, k = MID * p.hip / .935; g.quaternion.setFromAxisAngle(Y, h).multiply(q[2].setFromAxisAngle(X, tilt)).multiply(q[3].setFromAxisAngle(Y, roll)); O.set(0, k, 0).applyQuaternion(g.quaternion); g.position.set(x - O.x, y - O.y, z - O.z); }
  function limp(p) { for (const b of p.bones) b.rotation.set(0, 0, 0); p.pelvis.position.set(...p.j[0]); }
  /* s: x, y, z of the middle, h heading, tilt, c stroke count, m 0 treading to 1 swimming, under 0..1 gliding below, t time, press: arms push down after a feet-first entry */
  function swim(p, s) {
    const { c, m, under: U, t } = s, L = p.lead = 1, R = .62 * m * (1 - U), roll = -R * Math.cos(6.28318 * (c - .17)), cyc = Math.floor(c), f = c - cyc, br = cyc % 2 ? 0 : m * (1 - U) * ss(.04, .15, f) * (1 - ss(.34, .47, f)), tr = (1 - m) * (1 - U); void L;
    limp(p); lay(p, s.x, s.y, s.z, s.h, s.tilt, roll * .6); p.body.rotation.set(-.05 * m + .07 * tr - .06 * U, roll * .4, .05 * m * Math.sin(6.28318 * (c - .17))); p.head.rotation.set(lerp(-.26 * m, .02, br) - .05 * tr + .22 * U * (s.press ? 0 : 1), -roll * (1 - br) * .95 - br * 1.02, br * -.10);
    const k6 = 6.28318 * 3 * c; // six kicks to every pair of strokes
    for (const [l, k, a, sd] of [[p.lL, p.kL, p.fL, 1], [p.lR, p.kR, p.fR, -1]]) {
      const th = k6 + (sd > 0 ? 0 : Math.PI), e = t * 4.4 + (sd > 0 ? 0 : Math.PI), d = t * 9, dk = s.press ? 0 : 1;
      l.rotation.x = m * (1 - U) * (-.075 - .15 * Math.sin(th)) + tr * (-.72 + .34 * Math.sin(e)) + U * (dk * -.14 * Math.sin(d) - .02); l.rotation.y = tr * sd * (.20 + .20 * Math.cos(e)); l.rotation.z = sd * (.03 + tr * .24);
      k.rotation.x = m * (1 - U) * (.13 + .13 * Math.cos(th + 1.27)) + tr * (1.02 + .46 * Math.sin(e - 1.5)) + U * (.12 + dk * .16 * (1 + Math.cos(d + 1.27)) * .5); a.rotation.x = m * (1 - U) * (.95 + .16 * Math.sin(th - .6)) + tr * (.25 + .3 * Math.sin(e + .6)) + U * 1.0;
    }
    p.g.updateMatrixWorld(true);
    for (const i of [0, 1]) {
      const u = wrap(c + i * .5), a = path(CRAWL, u, o1), w = t * 2.9 + i * .5, sw = Math.sin(w), rec = ss(.60, .72, u) * (1 - ss(.92, 1, u)), pr = s.press || 0;
      const tv = [.42 + .30 * sw, -.42 + .05 * Math.cos(w * 2), .60 - .10 * sw], gv = pr ? [lerp(.62, .30, pr), lerp(.62, -.80, pr), .22] : [-.27, .955, .05];
      for (let k = 0; k < 3; k++) o2[k] = a[k] * m * (1 - U) + tv[k] * tr + gv[k] * U; hand(p, i, o2, [.62 * m * (1 - U) + .8 * tr + .6 * U, lerp(.45, .10, rec) * m - .35 * tr, lerp(-.30, -.95, rec) * m - .25 * tr - .2 * U]);
      const h = i ? p.hR : p.hL, sd = i ? -1 : 1; h.rotation.set(m * (1 - U) * (rec * .35 - .15 * (1 - rec)) + tr * (-.35), sd * tr * .3 * Math.cos(w), 0); curl(p, i, lerp(.10, .42, rec * m) + .12 * tr);
    }
    p.g.updateMatrixWorld(true);
  }
  // falling towards the water: head first along the path of the dive, or feet first with the arms out for balance
  function drop(p, s) { // s: x, y, z, h, tilt, t since leaving the edge, dive, vault hand target or null
    limp(p); lay(p, s.x, s.y, s.z, s.h, s.tilt, 0); const d = s.dive ? 1 : 0, tk = Math.sin(clamp(s.t / .5, 0, 1) * Math.PI), wd = ss(.0, .5, s.t), j = Math.sin(s.t * 13) * .10 * (1 - d);
    p.body.rotation.x = d * (.30 * tk) + (1 - d) * .10; p.head.rotation.x = d * lerp(-.2, .25, wd) + (1 - d) * .12;
    for (const [l, k, a, sd] of [[p.lL, p.kL, p.fL, 1], [p.lR, p.kR, p.fR, -1]]) { l.rotation.set(-(d ? .95 : .85) * tk - (1 - d) * (.12 + sd * j), 0, sd * .04); k.rotation.x = (d ? 1.05 : 1.25) * tk + (1 - d) * .16; a.rotation.x = .3 + .75 * wd; }
    p.g.updateMatrixWorld(true); for (const i of [0, 1]) { const sd = i ? -1 : 1; hand(p, i, d ? [lerp(.25, -.27, wd), lerp(.10, .955, wd), lerp(.85, .05, wd)] : [.72 + j * sd, lerp(.05, .55, wd) - j, .38], [.7, -.3, -.35]); curl(p, i, d ? .1 : .3); (i ? p.hR : p.hL).rotation.set(0, 0, 0); }
    if (s.vault) { O.set(-Math.cos(s.h), .2, Math.sin(s.h)); solve(p.aR, p.eR, palm(p, 5), W.copy(s.vault), O, -1, 1 - ss(.20, .34, s.t)); } p.g.updateMatrixWorld(true);
  }
  // hauling out: reach for the edge, pull until the arms lock at the hips, bring a knee over, stand
  function climb(p, s) { // s: u 0..1, edge [x, y, z], h, feet x, y, z
    const u = s.u, pull = ss(.12, .55, u), knee = ss(.46, .66, u) * (1 - ss(.80, 1, u)), up = ss(.78, 1, u), lean = .16 + .50 * Math.sin(ss(.30, .92, u) * Math.PI); limp(p); p.g.quaternion.setFromAxisAngle(Y, s.h); p.g.position.set(s.x, s.y, s.z); p.pelvis.rotation.x = lean * .45; p.body.rotation.x = lean * .75; p.head.rotation.x = lerp(-.55, -lean * .4, pull) * (1 - up);
    const kick = Math.sin(u * 30) * .22 * (1 - pull); p.lL.rotation.x = -lean * .4 + kick - 1.75 * knee; p.kL.rotation.x = .25 - kick + 1.95 * knee; p.lR.rotation.x = -lean * .4 - kick - .85 * knee * ss(.60, .80, u) + .25 * knee; p.kR.rotation.x = .25 + kick + 1.25 * knee; p.fL.rotation.x = .5 * (1 - knee) * (1 - up); p.fR.rotation.x = .6 * (1 - up); p.lL.rotation.z = .06 + .22 * knee; p.g.updateMatrixWorld(true);
    const S = Math.sin(s.h), K = Math.cos(s.h), w = ss(0, .12, u) * (1 - ss(.74, .90, u)); for (const i of [0, 1]) { const sd = i ? -1 : 1, a = i ? p.aR : p.aL; a.rotation.set(-.35 * (1 - up), 0, sd * .18); (i ? p.eR : p.eL).rotation.x = -.45; p.g.updateMatrixWorld(true); H.set(s.edge[0] + K * sd * .26, s.edge[1] + .02, s.edge[2] - S * sd * .26); O.set(K * sd * .55 - S * .6, lerp(-.5, .35, pull), -S * sd * .55 - K * .6).normalize(); solve(a, i ? p.eR : p.eL, palm(p, i ? 5 : 3), H, O, -1, w); (i ? p.hR : p.hL).rotation.x = -.9 * pull * w; curl(p, i, .5 * w + .2); } p.g.updateMatrixWorld(true);
  }
  // joints never snap from one pose to the next: each follows its target quickly, and no faster than a limb can turn
  function ease(p, dt, k, legs = true) { const L = p.was || (p.was = p.bones.map(b => b.quaternion.clone())); p.bones.forEach((b, i) => { if (k && i && (legs || i < 7 || i > 12)) { const an = L[i].angleTo(b.quaternion), f = Math.min(1 - Math.exp(-dt * k), an > 1e-4 ? 13 * dt / an : 1); q[4].copy(b.quaternion); b.quaternion.copy(L[i]).slerp(q[4], f); } L[i].copy(b.quaternion); }); if (k) p.g.updateMatrixWorld(true); }
  const tipOf = (p, i, v) => { const e = i ? p.eR : p.eL; return e.localToWorld(v.copy(palm(p, i ? 5 : 3))); };
  return { GR, MID, air, squat, swim, drop, climb, ease, ss, tipOf };
})();

// ---------- what lies under the surface ----------
// People, boats and jetties are drawn once more on their own; the sea then bends, tints and dims that picture by how much water is in the way.
const Under = (() => {
  const LAYER = 6, S = ASSETS.small ? .6 : 1, on = !ASSETS.low; let rt = null, W = 0, H = 0; const size = new THREE.Vector2(), col = new THREE.Color();
  return {
    draw(R, scene, cam, show, things) {
      const U = UNDERU; U.uOn.value = 0; if (!on || !show) return; R.getDrawingBufferSize(size); const w = Math.max(2, size.x * S | 0), h = Math.max(2, size.y * S | 0);
      if (!rt || w !== W || h !== H) { if (rt) rt.dispose(); W = w; H = h; rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: false }); rt.depthTexture = new THREE.DepthTexture(w, h); rt.depthTexture.type = THREE.UnsignedIntType; }
      for (const o of things) o.traverse(m => m.layers.enable(LAYER)); const mask = cam.layers.mask, up = R.shadowMap.autoUpdate, a = R.getClearAlpha(); R.getClearColor(col); cam.layers.set(LAYER); R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.setRenderTarget(null); R.setClearColor(col, a); R.shadowMap.autoUpdate = up; cam.layers.mask = mask;
      U.uC.value = rt.texture; U.uD.value = rt.depthTexture; U.uP.value.set(cam.near * cam.far, cam.far, cam.far - cam.near); U.uR.value.copy(size); U.uOn.value = 1;
    }
  };
})();
