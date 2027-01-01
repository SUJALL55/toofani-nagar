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
const srgb = c => new THREE.Color(c).convertSRGBToLinear(), piece = (n, tint, mat) => { const [a, b, mid] = CARGEO[n], m = new THREE.Mesh(a, mat || CARMAT[n] || CARMAT.base); m.userData.far = b; m.userData.mid = mid; if (tint) m.userData.tint = tint; m.castShadow = true; return m; };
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
  const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h); c.spin += vf / c.t.wr * dt; const sprung = typeof Ride !== 'undefined' && Ride.on && dt > 0 && hyp(c.x - RIG.P.x, c.z - RIG.P.z) < 75; if (sprung) Ride.step(c, dt, vf); else if (c.su) Ride.rest(c); const hl = c.t.len * .34, sx = Math.sin(c.h) * hl, sz = Math.cos(c.h) * hl, k = dt ? Math.min(1, dt * 16) : 1; c.yf = lerp(c.yf || 0, onKerb(c.x + sx, c.z + sz) ? .22 : 0, k); c.yb = lerp(c.yb || 0, onKerb(c.x - sx, c.z - sz) ? .22 : 0, k); c.mesh.rotation.order = 'YXZ'; c.mesh.rotation.y = c.h; if (!sprung) { c.mesh.position.set(c.x, (c.yf + c.yb) / 2, c.z); c.mesh.rotation.x = Math.atan2(c.yb - c.yf, hl * 2); }
  const lean = c.type === 'scooter' ? -c.steer * clamp(vf / 20, -1, 1) * .5 : c.steer * clamp(vf / 25, -1, 1) * .07; if (!sprung || c.type === 'scooter') c.mesh.rotation.z = lerp(c.mesh.rotation.z, lean, Math.min(1, dt * 8));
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
    c.x = p.x - s; c.z = p.z - k; const vn = c.vx * n[0] + c.vz * n[1]; c.wall = { x: p.x - n[0] * c.r, z: p.z - n[1] * c.r, nx: n[0], nz: n[1], vx: c.vx - n[0] * vn, vz: c.vz - n[1] * vn }; if (vn < 0) { hit = Math.max(hit, -vn); c.vx -= n[0] * vn * 1.25; c.vz -= n[1] * vn * 1.25; c.vx *= .93; c.vz *= .93; }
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
  [p.pelvis, p.body, p.head, p.aL, p.eL, p.aR, p.eR, p.lL, p.kL, p.fL, p.lR, p.kR, p.fR, p.hL, p.hR, p.nL, p.nR] = B; g.userData.person = p; g.rotation.order = 'YXZ'; if (o.kind === 'cop') { const m = new THREE.Mesh(stickGeo, MAT.plain); m.castShadow = true; m.position.set(0, .06, .03); p.eR.add(m); } animate(p, 0, 0); return p;
}
// sit a person on a scooter or in an auto: hips on the seat, hands to the bars
function seat(p, c) { const s = c.type === 'scooter', y = s ? .99 : .86, z = s ? -.17 : .02; p.g.position.set(0, y - p.j[7][1], z); p.g.rotation.set(0, 0, 0); poseSit(p, c.type); c.mesh.add(p.g); }
function poseSit(p, type) {
  const s = type === 'scooter'; for (const b of p.bones) b.rotation.set(0, 0, 0); p.pelvis.position.y = p.j[0][1]; p.pelvis.rotation.x = s ? .08 : -.06; p.body.rotation.x = s ? .24 : .12; p.head.rotation.x = s ? -.26 : -.06;
  p.lL.rotation.set(s ? -1.28 : -1.42, 0, s ? .10 : .16); p.lR.rotation.set(s ? -1.28 : -1.42, 0, s ? -.10 : -.16); p.kL.rotation.x = p.kR.rotation.x = s ? 1.22 : 1.25; p.fL.rotation.x = p.fR.rotation.x = .1;
  p.aL.rotation.set(s ? -.78 : -.62, 0, .10); p.aR.rotation.set(s ? -.78 : -.62, 0, -.10); p.eL.rotation.set(-.62, 0, 0); p.eR.rotation.set(-.62, 0, 0);
}
// Joint angles of a real stride, in degrees. Ten samples: the first five while the foot is on the ground, the last five while it swings.
const GAIT = { hip: [[28, 22, 12, 1, -9, -5, 11, 24, 31, 30], [35, 28, 15, -1, -15, -21, -5, 23, 45, 44]], knee: [[5, 17, 14, 7, 11, 39, 60, 55, 30, 8], [17, 34, 38, 30, 19, 19, 60, 98, 86, 42]], foot: [[-19, -1, 0, 3, 17, 49, 52, 29, 1, -18], [-5, 0, 0, 8, 32, 58, 78, 71, 33, -3]] };
const gaitAt = (T, s, r) => { s = (s % 2 + 2) % 2 * 5; const i = s | 0, f = s - i, c = q => { const a = q[(i + 9) % 10], b = q[i], d = q[(i + 1) % 10], e = q[(i + 2) % 10]; return b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }; return (r <= 0 ? c(T[0]) : r >= 1 ? c(T[1]) : lerp(c(T[0]), c(T[1]), r)) * .0174533; };
function animate(p, sp, dt) {
  const w = p.look.kind === 'sari', V = p.own || (p.own = { arm: .8 + Math.random() * .4, len: .95 + Math.random() * .1, hip: w ? 1.5 : .85 + Math.random() * .3, t: Math.random() * 9 }), size = p.hip / .935;
  p.idle += dt; p.vs = dt ? lerp(p.vs || 0, sp, Math.min(1, dt * 9)) : sp; const v = p.vs, mv = clamp(v / .8, 0, 1), still = 1 - mv, run = p.run = clamp((v - 2.5) / 1.5, 0, 1), fast = clamp((v - 3) / 4, 0, 1);
  const stride = p.half = 1.15 * size * V.len * (w ? .84 : 1) * Math.pow(Math.max(v, .35), lerp(.46, .60, run)), duty = lerp(lerp(.63, .56, clamp((v - 1.2) / 1.2, 0, 1)), lerp(.36, .28, fast), run); p.ph += 6.28318 * sp * dt / stride;
  const g = ((p.ph / 6.28318 - .25) % 1 + 1) % 1, a = Math.sin(p.ph), k = -Math.cos(p.ph), A = mv * (w ? .78 : 1) * lerp(clamp(stride / 1.5, .45, 1.22), clamp(stride / 3.7, .7, 1.12), run), S = p.gs || (p.gs = [0, 0]), P = p.fp || (p.fp = [0, 0]), acc = clamp((sp - v) * .05, -.10, .13), lean = lerp(.035, .10 + .09 * fast, run) * mv + acc, D = .0174533;
  // turning: lean into the bend
  const ry = p.g.rotation.y; if (dt) { let d = ry - (p.ry === undefined ? ry : p.ry); d = Math.atan2(Math.sin(d), Math.cos(d)); p.bank = lerp(p.bank || 0, clamp(d / dt * v * .012, -.16, .16), Math.min(1, dt * 6)); } p.ry = ry;
  const T = V.t + p.idle, br = Math.sin(T * 1.55), rest = still * Math.tanh(3 * Math.sin(T * .23)), sw = Math.sin(T * .61), bob = mv * lerp(-.016 + .020 * Math.sin(12.5664 * (g - .175)), -.034 + .036 * Math.sin(12.5664 * (g - .265)), run) * size;
  p.pelvis.position.set(p.j[0][0] + .020 * k * mv * (1 - run * .5) + rest * .030, p.j[0][1] + bob - still * .008, p.j[0][2]);
  p.pelvis.rotation.set(lean * .35, -a * lerp(.075, .13, run) * mv * V.hip, (k * .042 * V.hip * mv + rest * .050) - (p.bank || 0) * .4);
  p.body.rotation.set(lean * .65 + still * (.012 * br + .015), a * lerp(.15, .30, run) * mv + still * sw * .03, -k * .034 * V.hip * mv - rest * .060 - (p.bank || 0) * .6);
  p.head.rotation.set(-lean * .85 + still * Math.sin(T * .7) * .025 + .012 * mv * Math.sin(12.5664 * g), -a * lerp(.07, .15, run) * mv + still * Math.sin(T * .31) * .20, rest * .02 + (p.bank || 0) * .7);
  const leg = (l, kn, f, i, sd) => { const c = (g + i * .5) % 1, s = S[i] = c < duty ? c / duty : 1 + (c - duty) / (1 - duty), h = gaitAt(GAIT.hip, s, run), n = gaitAt(GAIT.knee, s, run), t = P[i] = gaitAt(GAIT.foot, s, run) * mv; l.rotation.set(-(.10 + (h - .10) * A / Math.max(mv, .01)) * mv - lean * .35, 0, sd * .012); kn.rotation.set(n * lerp(.55, 1, Math.min(1, A)) * mv + .05 * still, 0, 0); f.rotation.set(clamp(t - l.rotation.x - kn.rotation.x - lean * .35, -.75, .9), 0, 0); };
  leg(p.lL, p.kL, p.fL, 0, 1); leg(p.lR, p.kR, p.fR, 1, -1);
  // arms hang and swing against the legs; elbow, wrist and fingers each trail the joint above
  if (dt) { p.tg = lerp(p.tg || 0, p.talk > 0 ? 1 : 0, Math.min(1, dt * 5)); } const tg = (p.tg || 0) * still, crl = lerp(.30, 1.2, run);
  const arm = (u, e, h, n, i, sd) => { const c = 6.28318 * (g + i * .5), s = -Math.cos(c - .20), s1 = -Math.cos(c - .75), s2 = Math.sin(c - 1.1), t = tg * (sd < 0 ? 1 : .45), gs = Math.sin(T * 2.3 + sd), gt = Math.sin(T * 3.7 + sd * 2);
    const x = mv * (lerp(-3 + (s > 0 ? 15 : 19) * s * V.arm * Math.min(1.25, A), -12 + (s > 0 ? 27 : 36) * s, run)) + still * (2 + 1.2 * br * .5 + sw * 1.2 * sd), el = mv * lerp(13 + 9 * (s1 + 1) * V.arm, 92 + 15 * s1, run) + still * (13 + 2 * sw * sd);
    u.rotation.set(-x * D - t * (.42 + .10 * gs), -sd * (.10 + run * (.34 + .16 * s) + t * .25), sd * (.075 + .09 * run + still * .010 * br + t * .06)); e.rotation.set(-el * D - t * (1.05 + .28 * gt), sd * (lerp(.28, .62, run) * mv + .22 * still + t * .3), 0);
    if (h) { h.rotation.set(mv * lerp(.10, .12, run) * s2 - t * .15 * gt, sd * (lerp(.22, .52, run) * mv + .18 * still + t * .5), -sd * (.06 + .05 * run) + sd * t * .25 * (1 + gs)); curl(p, i, crl * (1 - t * .7) + .05 * s1 * mv); } };
  arm(p.aL, p.eL, p.hL, p.nL, 0, 1); arm(p.aR, p.eR, p.hR, p.nR, 1, -1);
  if (p.punch > 0) { p.punch -= dt; const q = Math.sin(clamp(p.punch / .3, 0, 1) * Math.PI), h = p.hand ? p.aL : p.aR, e = p.hand ? p.eL : p.eR, o = p.hand ? p.eR : p.eL, ou = p.hand ? p.aR : p.aL; h.rotation.set(-1.5 * q, 0, 0); e.rotation.x = -.16 - (1 - q) * 1.5; ou.rotation.x = -.55; o.rotation.x = -1.9; p.body.rotation.y = (p.hand ? -1 : 1) * .5 * q; p.pelvis.rotation.y += (p.hand ? -1 : 1) * .18 * q; curl(p, 0, 1.45); curl(p, 1, 1.45); for (const b of [p.hL, p.hR]) b.rotation.set(0, 0, 0); }
  if (dt) { // blinking, and a mouth that moves when talking, shouting or hit
    p.bt = (p.bt === undefined ? Math.random() * 4 : p.bt) - dt; if (p.bt < 0) p.bt = 1.8 + Math.random() * 4; const b = p.bt < .16 ? 1 - Math.abs(p.bt - .08) / .08 : 0; p.lid = Math.max(b, p.down ? .92 : 0, p.snap > 0 ? .7 : 0); const T = p.talk > 0 ? (p.talk -= dt, .25 + .55 * Math.abs(Math.sin(p.idle * 9.5) * Math.sin(p.idle * 4.3 + 1))) : p.snap > 0 ? .8 : p.punch > 0 ? .55 : p.flee > 0 ? .5 + .3 * Math.sin(p.idle * 7) : 0; p.jaw = lerp(p.jaw || 0, T, Math.min(1, dt * 16));
    if (p.squat) Moves.squat(p, p.squat);
    p.far = !p.flat && !p.close && hyp(p.g.position.x - RIG.P.x, p.g.position.z - RIG.P.z) > RIG.reach; if (!p.far) rigGaze(p, p.gaze, dt); rigWalk(p, sp, dt, mv, run); }
}
// close the fingers of one hand: 0 flat, 1.45 a fist
function curl(p, i, a) { const n = i ? p.nR : p.nL; if (n) n.quaternion.setFromAxisAngle(HUMAN[p.look.a].hinge[i], a); }

const peds = [];
function spawnPed(role, x, z, look) { const p = Object.assign(makePerson(look || pick(PEOPLE)), { role, x, z, h: Math.random() * 6, hp: role === 'goon' ? 60 : role === 'cop' ? 50 : 30, down: 0, flee: 0, cd: 0, sp: 1.2 + Math.random() * .7 }); p.g.position.set(x, .2, z); scene.add(p.g); peds.push(p); return p; }
function removePed(p) { scene.remove(p.g); const i = peds.indexOf(p); if (i >= 0) peds.splice(i, 1); p.gone = true; }


// ---------- particles ----------
function puff(x, y, z, col, n = 1, sp = 2, size = .25, life = .8, grav = 0) { if (!grav) Smoke.puff(x, y, z, col, n, sp, size, life); else Crash.burst(x, y, z, col, n * 3, sp, life * 1.3, grav, size * .10); }
function updateParts(dt) { Smoke.update(dt); Crash.update(dt); }
