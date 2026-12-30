// Vehicles, people and cows: models plus shared physics.
const CARS = {
  scooter: { name: 'Hawa 110', max: 24, acc: 13, turn: 2.7, grip: 9, w: .8, len: 1.9, mass: .35, hp: 60, wr: .32, wheels: [[0, .75], [0, -.7]], seat: [0, .16, -.3], cols: ['#b3123c', '#2b2e33', '#c9ccd0', '#17486b', '#e6e6e2'] },
  auto: { name: 'Teen Pahiya auto', max: 19, acc: 9, turn: 2.6, grip: 8, w: 1.5, len: 2.9, mass: .8, hp: 90, wr: .3, wheels: [[0, 1.12], [-.62, -.85], [.62, -.85]], seat: [0, -.08, .05], cols: ['#1c6b3c', '#1f2a24'] },
  hatch: { name: 'Phurti hatchback', max: 29, acc: 13, turn: 2.2, grip: 7.5, w: 1.7, len: 3.6, mass: 1.1, hp: 110, wr: .33, wheels: [[-.75, 1.1], [.75, 1.1], [-.75, -1.1], [.75, -1.1]], cols: ['#e8e9ea', '#8d1a16', '#9a9da1', '#3c4147', '#1d3f73', '#6d6a63', '#14161a'] },
  taxi: { name: 'Kaali Peeli taxi', max: 27, acc: 11, turn: 2, grip: 7, w: 1.8, len: 4.3, mass: 1.3, hp: 130, wr: .35, wheels: [[-.8, 1.35], [.8, 1.35], [-.8, -1.35], [.8, -1.35]], cols: ['#121214'] },
  suv: { name: 'Seth Deluxe', max: 36, acc: 16, turn: 2, grip: 7, w: 2, len: 4.5, mass: 1.8, hp: 190, wr: .42, wheels: [[-.88, 1.4], [.88, 1.4], [-.88, -1.4], [.88, -1.4]], cols: ['#eceae4', '#3a1220', '#17191d', '#5d6166'] },
  jeep: { name: 'Police jeep', max: 33, acc: 15, turn: 2.2, grip: 7.5, w: 1.8, len: 3.9, mass: 1.6, hp: 160, wr: .42, wheels: [[-.8, 1.2], [.8, 1.2], [-.8, -1.2], [.8, -1.2]], cols: ['#f2f4f7'] },
  truck: { name: 'Rangeela truck', max: 22, acc: 7.5, turn: 1.45, grip: 7, w: 2.5, len: 7.2, mass: 4.5, hp: 300, wr: .55, wheels: [[-1.05, 2.4], [1.05, 2.4], [-1.05, -1.3], [1.05, -1.3], [-1.05, -2.5], [1.05, -2.5]], cols: ['#c8791a', '#9c2430', '#1d6a66'] },
  bus: { name: 'City bus 42', max: 22, acc: 7, turn: 1.35, grip: 7, w: 2.6, len: 8.6, mass: 5, hp: 320, wr: .55, wheels: [[-1.1, 2.8], [1.1, 2.8], [-1.1, -2.6], [1.1, -2.6]], cols: ['#a3271c', '#1f5788'] }
};
const blackMat = new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: .95 }), WHEEL = { scooter: 'scoot', auto: 'steel', hatch: 'alloy', taxi: 'steel', suv: 'alloy', jeep: 'steel', truck: 'heavy', bus: 'heavy' };
const srgb = c => new THREE.Color(c).convertSRGBToLinear(), piece = (n, tint, mat) => { const [a, b] = CARGEO[n], m = new THREE.Mesh(a, mat || CARMAT[n] || CARMAT.base); m.userData.far = b; if (tint) m.userData.tint = tint; m.castShadow = true; return m; };
// a vehicle as posable parts: sculpted body, wheels and, on the jeep, a flashing light bar
function carParts(type, col) {
  const t = CARS[type], g = new THREE.Group(), body = piece(type, srgb(col)), lights = new THREE.Group(); g.add(body, lights);
  if (type === 'jeep') for (const s of [-1, 1]) { const m = new THREE.Mesh(sirenGeo[s > 0 ? 1 : 0], MAT.glow); m.position.set(s * .33, 1.98, 0); lights.add(m); }
  const wheels = t.wheels.map(([wx, wz]) => { const m = piece('wheel_' + WHEEL[type]); m.position.set(wx, t.wr, wz); m.scale.setScalar(t.wr); m.rotation.order = 'YXZ'; m.front = wz > .4; g.add(m); return m; }); return { g, body, lights, wheels };
}
const sirenGeo = ['#ff1c14', '#1c4cff'].map(c => new Geo().rbox(0, 0, 0, .52, .13, .22, .05, c).geometry());
const cars = [];
function spawnCar(type, x, z, h, mode, col) {
  const t = CARS[type], c = { type, t, x, z, h, vx: 0, vz: 0, v: 0, mode, hp: t.hp, steer: 0, stun: 0, stuck: 0, spin: 0 }, q = carParts(type, col || pick(t.cols)); c.mesh = q.g; c.body = q.body; c.lights = q.lights; c.wheels = q.wheels;
  c.circ = t.len > 6 ? [-t.len / 2 + t.w / 2, 0, t.len / 2 - t.w / 2] : t.len < 2 ? [-.35, .35] : [-t.len / 2 + t.w / 2, t.len / 2 - t.w / 2]; c.r = t.w / 2 + .05;
  if (type === 'scooter' || type === 'auto') { c.rider = makePerson(pick(PEOPLE)); seat(c.rider, c); c.mesh.add(c.rider.g); c.rider.g.visible = mode === 'traffic'; }
  c.cruise = { bus: 9, truck: 8.5, auto: 9.5, scooter: 11 }[type] || 11; c.cruise *= .85 + Math.random() * .35;
  c.mesh.traverse(o => o.isMesh && own1(o)); scene.add(c.mesh); cars.push(c); syncCar(c, 0); return c;
}
function removeCar(c) { scene.remove(c.mesh); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); c.gone = true; }
function syncCar(c, dt) {
  const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h); c.spin += vf / c.t.wr * dt; const hl = c.t.len * .34, sx = Math.sin(c.h) * hl, sz = Math.cos(c.h) * hl, k = dt ? Math.min(1, dt * 16) : 1; c.yf = lerp(c.yf || 0, onKerb(c.x + sx, c.z + sz) ? .22 : 0, k); c.yb = lerp(c.yb || 0, onKerb(c.x - sx, c.z - sz) ? .22 : 0, k); c.mesh.rotation.order = 'YXZ'; c.mesh.position.set(c.x, (c.yf + c.yb) / 2, c.z); c.mesh.rotation.y = c.h; c.mesh.rotation.x = Math.atan2(c.yb - c.yf, hl * 2);
  const lean = c.type === 'scooter' ? -c.steer * clamp(vf / 20, -1, 1) * .5 : c.steer * clamp(vf / 25, -1, 1) * .07; c.mesh.rotation.z = lerp(c.mesh.rotation.z, lean, Math.min(1, dt * 8));
  const who = !dt ? null : c === RIG.P.car ? RIG.hero : c.rider; if (who && who.g.parent === c.mesh && (c === RIG.P.car || c.rider.g.visible) && hyp(c.x - RIG.P.x, c.z - RIG.P.z) < RIG.reach && dt) rigRide(who, c, dt);
  c.body.userData.occ = c.hp > 0 && (c === RIG.P.car || c.boss || c.mode === 'traffic' || c.mode === 'cop' || c.mode === 'rival');
  for (const w of c.wheels) { w.rotation.x = c.spin; w.rotation.y = w.front ? c.steer * .45 : 0; }
}
// arcade handling: forward speed is driven, sideways slip bleeds off with grip
function drive(c, thr, st, hand, dt, boost = 1) {
  const t = c.t, s = Math.sin(c.h), k = Math.cos(c.h); let f = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s; const max = t.max * boost;
  if (c.hp <= 0) thr = 0;
  if (thr > 0) f += f < -.5 ? 24 * dt : t.acc * thr * Math.max(0, 1 - f / max) * dt * 1.3; else if (thr < 0) f = f > .5 ? Math.max(0, f - 26 * dt) : Math.max(-max * .32, f + thr * t.acc * .7 * dt);
  f -= f * (thr ? .12 : .75) * dt; if (hand) f -= f * 1.5 * dt; l *= Math.exp(-(hand ? 1.4 : t.grip) * dt);
  c.steer = lerp(c.steer, st, Math.min(1, dt * 9)); c.vx = s * f + k * l; c.vz = k * f - s * l; c.h += c.steer * t.turn * clamp(f / 6, -1, 1) / (1 + Math.abs(f) * .03) * (hand ? 1.45 : 1) * dt; c.v = f; c.slip = l;
  c.x += c.vx * dt; c.z += c.vz * dt;
}
function carWalls(c) { // returns impact speed
  let hit = 0;
  for (const o of c.circ) {
    const s = Math.sin(c.h) * o, k = Math.cos(c.h) * o, p = { x: c.x + s, z: c.z + k }, n = pushOut(p, c.r); if (!n) continue;
    c.x = p.x - s; c.z = p.z - k; const vn = c.vx * n[0] + c.vz * n[1]; if (vn < 0) { hit = Math.max(hit, -vn); c.vx -= n[0] * vn * 1.25; c.vz -= n[1] * vn * 1.25; c.vx *= .93; c.vz *= .93; }
  }
  return hit;
}
function carPair(a, b, onHit) {
  const R = (a.t.len + b.t.len) / 2 + 1; if (Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R) return;
  for (const i of a.circ) for (const j of b.circ) {
    const ax = a.x + Math.sin(a.h) * i, az = a.z + Math.cos(a.h) * i, bx = b.x + Math.sin(b.h) * j, bz = b.z + Math.cos(b.h) * j; let dx = bx - ax, dz = bz - az; const d = hyp(dx, dz) || .01, r = a.r + b.r; if (d >= r) continue;
    dx /= d; dz /= d; const M = a.t.mass + b.t.mass, wa = b.t.mass / M, wb = a.t.mass / M, o = r - d; a.x -= dx * o * wa; a.z -= dz * o * wa; b.x += dx * o * wb; b.z += dz * o * wb;
    const rv = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (rv > 0) { const q = rv * 1.25; a.vx -= dx * q * wa; a.vz -= dz * q * wa; b.vx += dx * q * wb; b.vz += dz * q * wb; if (rv > 2.5) onHit(a, b, rv, (ax + bx) / 2, (az + bz) / 2); }
  }
}

// ---------- people ----------
const PEOPLE = [], CLOTHS = ['#8a4b3c', '#c9bda4', '#3f5d7a', '#b98a2e', '#2f6d68', '#7d2f47', '#e4dccb', '#5f7a4a', '#8c6fa0', '#c46a3a', '#4a4f58', '#a9b7bd'], LEGS = ['#2f343c', '#5a4636', '#8b8272', '#27303f', '#3f3a34', '#cfc6b4'], SARIS = [['#9c1f3f', '#d19a2c'], ['#1f6f6b', '#c4572a'], ['#c9781d', '#7a1f3d'], ['#4b3a86', '#cf9a35'], ['#2f7a4a', '#c93a4a'], ['#b8406f', '#2f5f7a'], ['#d9c9a5', '#8f1f2c'], ['#2b5fa0', '#d0a03a']];
for (let i = 0; i < 24; i++) { const a = ['m1', 'f1', 'm2', 'm3', 'f2', 'm1', 'm4', 'f1', 'm2', 'f2'][i % 10], w = a[0] === 'f', s = SARIS[(i * 3 + 1) % 8]; PEOPLE.push({ a, kind: w ? 'sari' : a === 'm3' || a === 'm4' ? 'kurta' : 'shirt', top: w ? s[0] : CLOTHS[i * 5 % 12], leg: w || a === 'm4' ? s[1] : LEGS[i * 7 % 6] }); }
const LOOK = { hero: { a: 'chiku', kind: 'hero' }, cop: { a: 'cop', kind: 'cop' }, goon: { a: 'goon', kind: 'goon' }, meera: { a: 'meera', kind: 'sari' }, pappu: { a: 'pappu', kind: 'turban' }, rocky: { a: 'rocky', kind: 'shirt' }, seth: { a: 'seth', kind: 'kurta' } };
const stickGeo = new Geo().cyl(0, -.33, .32, .015, .9, '#6b4423', 1.5708, 0, 0, 10).geometry();
function makePerson(o) {
  const H = HUMAN[o.a], g = new THREE.Group(), B = BONES.map(() => new THREE.Object3D()), p = { g, look: o, bones: B, ph: Math.random() * 6, idle: Math.random() * 9, tA: srgb(o.top || '#fff'), tB: srgb(o.leg || '#fff'), hip: H.j[0][1], j: H.j };
  B.forEach((b, i) => { const q = PARENT[i], j = H.j[i], k = q < 0 ? [0, 0, 0] : H.j[q]; b.position.set(j[0] - k[0], j[1] - k[1], j[2] - k[2]); (q < 0 ? g : B[q]).add(b); });
  [p.pelvis, p.body, p.head, p.aL, p.eL, p.aR, p.eR, p.lL, p.kL, p.fL, p.lR, p.kR, p.fR] = B; g.userData.person = p; g.rotation.order = 'YXZ'; if (o.kind === 'cop') { const m = new THREE.Mesh(stickGeo, MAT.plain); m.castShadow = true; m.position.set(0, .06, .03); p.eR.add(m); } animate(p, 0, 0); return p;
}
// sit a person on a scooter or in an auto: hips on the seat, hands to the bars
function seat(p, c) { const s = c.type === 'scooter', y = s ? .99 : .86, z = s ? -.17 : .02; p.g.position.set(0, y - p.j[7][1], z); p.g.rotation.set(0, 0, 0); poseSit(p, c.type); c.mesh.add(p.g); }
function poseSit(p, type) {
  const s = type === 'scooter'; for (const b of p.bones) b.rotation.set(0, 0, 0); p.pelvis.position.y = p.j[0][1]; p.pelvis.rotation.x = s ? .08 : -.06; p.body.rotation.x = s ? .24 : .12; p.head.rotation.x = s ? -.26 : -.06;
  p.lL.rotation.set(s ? -1.28 : -1.42, 0, s ? .10 : .16); p.lR.rotation.set(s ? -1.28 : -1.42, 0, s ? -.10 : -.16); p.kL.rotation.x = p.kR.rotation.x = s ? 1.22 : 1.25; p.fL.rotation.x = p.fR.rotation.x = .1;
  p.aL.rotation.set(s ? -.78 : -.62, 0, .10); p.aR.rotation.set(s ? -.78 : -.62, 0, -.10); p.eL.rotation.set(-.62, 0, 0); p.eR.rotation.set(-.62, 0, 0);
}
function animate(p, sp, dt) {
  const w = p.look.kind === 'sari', _ = p.idle += dt, mv = clamp(sp / 1.6, 0, 1), run = clamp((sp - 3) / 4, 0, 1), reach = 2 * (p.hip - p.j[9][1]) * Math.sin(Math.max(.12, mv * lerp(w ? .27 : .46, w ? .5 : .92, run))), stride = p.half = reach / 2, turn = p.ph += sp * dt * clamp(Math.PI / reach, 1.8, 6.6), still = 1 - mv, a = Math.sin(p.ph), k = Math.cos(p.ph), amp = mv * lerp(w ? .27 : .46, w ? .5 : .92, run), br = Math.sin(p.idle * 1.6), sw = Math.sin(p.idle * .43), bend = mv * lerp(w ? .38 : .95, w ? .8 : 1.75, run);
  const L = (l, kn, f, s) => { const c = s * k, q = s * a; l.rotation.set(-q * amp - run * .22 - Math.max(0, c) * mv * .10, 0, still * s * .02); kn.rotation.x = Math.max(0, c + .15) * bend + .04 + run * .12; f.rotation.x = clamp(q * amp * .55 + (c < 0 ? 0 : -.12 * mv) - kn.rotation.x * .22, -.5, .45); }; L(p.lL, p.kL, p.fL, 1); L(p.lR, p.kR, p.fR, -1);
  const sg = lerp(.62, .92, run) * amp; p.aL.rotation.set(a * sg - run * .1, 0, .05 + still * br * .012); p.aR.rotation.set(-a * sg - run * .1, 0, -.05 - still * br * .012); p.eL.rotation.set(-.14 - run * 1.35 - Math.max(0, -a) * mv * .28, 0, 0); p.eR.rotation.set(-.14 - run * 1.35 - Math.max(0, a) * mv * .28, 0, 0);
  p.pelvis.position.y = p.j[0][1] - mv * (.018 + .03 * run) + Math.abs(k) * mv * lerp(.026, .06, run); p.pelvis.rotation.set(0, -a * .10 * mv, still * sw * .018 + k * .035 * mv); p.body.rotation.set(run * .17 + still * br * .006, a * .17 * mv, -still * sw * .02 - k * .03 * mv); p.head.rotation.set(-run * .12 + still * Math.sin(p.idle * .7) * .03, -a * .07 * mv + still * Math.sin(p.idle * .31) * .22, still * sw * .01);
  if (p.punch > 0) { p.punch -= dt; const q = Math.sin(clamp(p.punch / .3, 0, 1) * Math.PI), h = p.hand ? p.aL : p.aR, e = p.hand ? p.eL : p.eR, o = p.hand ? p.eR : p.eL; h.rotation.x = -1.5 * q; e.rotation.x = -.16 - (1 - q) * 1.5; o.rotation.x = -1.7; p.body.rotation.y = (p.hand ? -1 : 1) * .5 * q; }
  if (dt) { // blinking, and a mouth that moves when talking, shouting or hit
    p.bt = (p.bt === undefined ? Math.random() * 4 : p.bt) - dt; if (p.bt < 0) p.bt = 1.8 + Math.random() * 4; const b = p.bt < .16 ? 1 - Math.abs(p.bt - .08) / .08 : 0; p.lid = Math.max(b, p.down ? .92 : 0, p.snap > 0 ? .7 : 0); const T = p.talk > 0 ? (p.talk -= dt, .25 + .55 * Math.abs(Math.sin(p.idle * 9.5) * Math.sin(p.idle * 4.3 + 1))) : p.snap > 0 ? .8 : p.punch > 0 ? .55 : p.flee > 0 ? .5 + .3 * Math.sin(p.idle * 7) : 0; p.jaw = lerp(p.jaw || 0, T, Math.min(1, dt * 16)); }
  if (dt) { p.far = !p.flat && !p.close && hyp(p.g.position.x - RIG.P.x, p.g.position.z - RIG.P.z) > RIG.reach; if (!p.far) rigGaze(p, p.gaze, dt); rigWalk(p, sp, dt, mv, run); }
}
const peds = [];
function spawnPed(role, x, z, look) { const p = Object.assign(makePerson(look || pick(PEOPLE)), { role, x, z, h: Math.random() * 6, hp: role === 'goon' ? 60 : role === 'cop' ? 50 : 30, down: 0, flee: 0, cd: 0, sp: 1.2 + Math.random() * .7 }); p.g.position.set(x, .2, z); scene.add(p.g); peds.push(p); return p; }
function removePed(p) { scene.remove(p.g); const i = peds.indexOf(p); if (i >= 0) peds.splice(i, 1); p.gone = true; }

// ---------- cows ----------
const COWS = ['#efe6d8', '#a9805c', '#d3c3ac'];
const cows = [];
function spawnCow(x, z) { const m = piece('cow', srgb(COWS[cows.length % 3])); own1(m); scene.add(m); cows.push({ m, x, z, h: Math.random() * 6, t: 0, go: 0 }); }

// ---------- particles ----------
const PN = 260, pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.6, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .62, depthWrite: false }), PN), parts = []; pMesh.frustumCulled = false; scene.add(pMesh);
for (let i = 0; i < PN; i++) { parts.push({ life: 0 }); pMesh.setColorAt(i, _c.set('#fff')); } let pi = 0;
function puff(x, y, z, col, n = 1, sp = 2, size = .25, life = .8, grav = 0) { if (!grav) return Smoke.puff(x, y, z, col, n, sp, size, life); for (let i = 0; i < n; i++) { const p = parts[pi], a = Math.random() * 6.283, e = Math.random() * 2 - .6; Object.assign(p, { x, y, z, vx: Math.cos(a) * sp * Math.random(), vy: e * sp, vz: Math.sin(a) * sp * Math.random(), life: life * (.6 + Math.random() * .6), size, grav }); p.max = p.life; pMesh.setColorAt(pi, _c.set(col).convertSRGBToLinear()); pMesh.instanceColor.needsUpdate = true; pi = (pi + 1) % PN; } }
function updateParts(dt) { Smoke.update(dt); for (let i = 0; i < PN; i++) { const p = parts[i]; if (p.life > 0) { p.life -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } const s = p.life > 0 ? p.size * (p.grav ? p.life / p.max : 1.5 - p.life / p.max * .8) : 0; _m.makeScale(s, s, s); if (s) _m.setPosition(p.x, p.y, p.z); pMesh.setMatrixAt(i, _m); } pMesh.instanceMatrix.needsUpdate = true; }
