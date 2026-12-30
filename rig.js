// Toofan Nagar: inverse kinematics on the 17-bone body. The walk cycle suggests a pose, then the solver corrects it:
// feet hold their spot on the ground, hands reach what they should be holding, eyes follow whoever is near.
const RIG = { on: true, show: false, reach: 34, P: { x: 0, z: 0, car: null }, hero: null }, rv = Array.from({ length: 14 }, () => new THREE.Vector3()), rq = Array.from({ length: 6 }, () => new THREE.Quaternion()), rm = new THREE.Matrix4(), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0);
const groundAt = (p, x, z) => p.flat ? 0 : onKerb(x, z) ? .22 : 0;
// a rotation whose y axis runs along the bone and whose x axis is the joint's hinge
const boneFrame = (() => { const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); return (q, along, hinge) => { y.copy(along).normalize(); z.crossVectors(hinge, y).normalize(); x.crossVectors(y, z); return q.setFromRotationMatrix(rm.makeBasis(x, y, z)); }; })();
// Two-bone solver. T: target for the tip, pole: the way the knee or elbow points, sgn: +1 knee, -1 elbow, w: how much to apply
function solve(root, mid, tip, T, pole, sgn, w = 1) {
  const [A, D, B, X, M, S] = rv, [qw, qr, qp, ql] = rq, a = mid.position.length(), b = tip.length();
  A.setFromMatrixPosition(root.matrixWorld); D.subVectors(T, A); const d = clamp(D.length(), Math.abs(a - b) + .01, (a + b) * .9995); D.normalize();
  B.copy(pole).addScaledVector(D, -pole.dot(D)); if (B.lengthSq() < 1e-6) return; B.normalize(); X.crossVectors(B, D).multiplyScalar(sgn);
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1); M.copy(D).multiplyScalar(c).addScaledVector(B, Math.sqrt(1 - c * c)); S.copy(D).multiplyScalar(d).addScaledVector(M, -a);
  boneFrame(qw, M, X).multiply(boneFrame(qr, mid.position, XA).invert()); root.parent.getWorldQuaternion(qp); ql.copy(qp.invert()).multiply(qw); root.quaternion.slerp(ql, w);
  root.updateMatrixWorld(true); boneFrame(qw, S, X).multiply(boneFrame(qr, tip, XA).invert()); root.getWorldQuaternion(qp); ql.copy(qp.invert()).multiply(qw); mid.quaternion.slerp(ql, w); mid.updateMatrixWorld(true);
}
const palm = (p, k) => { const e = p.j[k + 1], u = p.j[k], n = Math.hypot(e[0] - u[0], e[1] - u[1], e[2] - u[2]) || 1, l = .285 * p.hip / .935; return (p.tips = p.tips || {})[k] || (p.tips[k] = new THREE.Vector3((e[0] - u[0]) / n * l, (e[1] - u[1]) / n * l, (e[2] - u[2]) / n * l + .03)); };

// ---------- standing, walking, running ----------
// how far the ankle moves forward and up when the foot rolls over the heel (pitch < 0) or the ball (pitch > 0)
const roll = (th, r, z) => { const c = Math.cos(th), s = Math.sin(th), b = th > 0 ? .13 * z : -.05 * z; return [b - b * c + r * s, b * s + r * c - r]; };
function rigWalk(p, sp, dt, mv, run) {
  const g = p.g; p.dots = null; if (!RIG.on || !dt || p.air || p.lie > .04 || p.far) { p.foot = null; p.gy = undefined; return; }
  const gy = g.position.y; p.gy = p.gy === undefined || Math.abs(p.gy - gy) > .6 ? gy : lerp(p.gy, gy, Math.min(1, dt * 11)); g.position.y = p.gy; g.updateMatrixWorld(true);
  const s = Math.sin(g.rotation.y), k = Math.cos(g.rotation.y), z = p.hip / .935, F = p.foot || (p.foot = [{ ox: 0, oy: 0, oz: 0 }, { ox: 0, oy: 0, oz: 0 }]), legs = [[p.lL, p.kL, p.fL, 1, 9], [p.lR, p.kR, p.fR, -1, 12]], still = mv < .06; let low = 9, drop = 0; p.dots = [];
  legs.forEach(([hip, , ankle, sd, j], i) => {
    const f = F[i], a = rv[6].setFromMatrixPosition(ankle.matrixWorld), stance = still || p.gs[i] < 1, rest = p.j[j][1]; f.pitch = still ? 0 : p.fp[i]; const [ux, uy] = roll(f.pitch, rest, z), gx = s * ux, gz = k * ux; let lift = 0;
    if (stance) {
      if (!f.lock) { f.lock = true; f.fx = a.x + f.ox - gx; f.fz = a.z + f.oz - gz; f.oy = Math.max(0, (f.y || 0) - ((f.g || 0) + rest + uy)); if (p.close && run > .35 && !p.flat && typeof Smoke !== 'undefined') Smoke.dust(f.fx, groundAt(p, f.fx, f.fz) + .05, f.fz); }
      if (p.tread) { f.fx -= s * sp * dt; f.fz -= k * sp * dt; } f.x = f.fx + gx; f.z = f.fz + gz; let ex = a.x - f.x, ez = a.z - f.z, e = Math.hypot(ex, ez);
      if (still) { if (e > .15) f.step = true; if (e < .02) f.step = false; if (f.step && !F[1 - i].step) { const q = Math.min(1, dt * 8); f.fx += ex * q; f.fz += ez * q; f.x += ex * q; f.z += ez * q; lift = Math.min(.06, e * .45); } else if (f.step && i) f.step = false; }
      const lim = still ? .4 : lerp(.24, .30, run) * z; if (e > lim) { const m = (e - lim) / e; f.fx += ex * m; f.fz += ez * m; f.x += ex * m; f.z += ez * m; } f.ox = f.x - a.x; f.oz = f.z - a.z; f.oy *= Math.exp(-26 * dt);
    } else { if (f.lock) { f.lock = false; f.oy = (f.y || a.y) - a.y; } const q = Math.exp(-lerp(8, 13, run) * dt); f.ox *= q; f.oy *= q; f.oz *= q; f.x = a.x + f.ox; f.z = a.z + f.oz; }
    const gr = groundAt(p, f.x, f.z); f.g = f.g === undefined ? gr : lerp(f.g, gr, Math.min(1, dt * (stance ? 30 : 16))); if (stance) low = Math.min(low, f.g);
    const floor = f.g + rest + uy; f.y = stance ? floor + f.oy + lift : Math.max(a.y + f.oy, floor + .016 * Math.sin(Math.PI * clamp(p.gs[i] - 1, 0, 1)));
    if (stance) { const h = rv[7].setFromMatrixPosition(hip.matrixWorld), L = (p.j[j - 1][1] - rest + (p.j[j - 2][1] - p.j[j - 1][1])) * .996, dx = f.x - h.x, dz = f.z - h.z; drop = Math.max(drop, h.y - f.y - Math.sqrt(Math.max(.05, L * L - dx * dx - dz * dz))); }
  });
  p.sink = lerp(p.sink || 0, clamp(Math.max(drop, low < 9 ? (p.gy - low) * .8 : 0), 0, .2), Math.min(1, dt * lerp(16, 24, run))); p.pelvis.position.y -= p.sink; p.pelvis.updateMatrixWorld(true);
  const out = lerp(.16, .09, mv) * (1 - run * .7);
  legs.forEach(([hip, knee, ankle, sd], i) => { const f = F[i], T = rv[8].set(f.x, f.y, f.z), pole = rv[9].set(s + k * sd * out, 0, k - s * sd * out); solve(hip, knee, ankle.position, T, pole, 1); const q = rq[4].setFromAxisAngle(YA, g.rotation.y + sd * out).multiply(rq[5].setFromAxisAngle(XA, f.pitch)); knee.getWorldQuaternion(rq[3]).invert(); ankle.quaternion.copy(rq[3].multiply(q)); ankle.updateMatrixWorld(true); p.dots.push([f.x, f.y - .05, f.z, f.lock ? 1 : 0]); });
  if (p.punch > 0 && p.aim) { const L = p.hand, h = L ? p.aL : p.aR, e = L ? p.eL : p.eR, o = L ? 1 : -1, w = Math.sin(clamp(p.punch / .3, 0, 1) * Math.PI); solve(h, e, palm(p, L ? 3 : 5), p.aim, rv[9].set(-s * .6 + k * o * .5, -.7, -k * .6 - s * o * .5), -1, Math.min(1, w * 1.3)); p.dots.push([p.aim.x, p.aim.y, p.aim.z, 1]); }
}
// turn the head, and a little of the chest, towards a point
function rigGaze(p, T, dt) {
  if (!dt) return; let y = 0, x = 0, on = 0; if (RIG.on && T && !(p.lie > .04)) { p.body.updateWorldMatrix(true, false); const v = p.body.worldToLocal(rv[10].copy(T)).sub(p.head.position); v.y -= .1; y = Math.atan2(v.x, v.z); x = -Math.atan2(v.y, Math.hypot(v.x, v.z)); if (Math.abs(y) < 1.75) on = 1; }
  const q = Math.min(1, dt * 5); p.gw = lerp(p.gw || 0, on, q); if (on) { p.gyaw = lerp(p.gyaw || 0, clamp(y, -1.15, 1.15), q); p.gpit = lerp(p.gpit || 0, clamp(x, -.5, .45), q); } if (p.gw < .01) return;
  p.head.rotation.y = lerp(p.head.rotation.y, p.gyaw * .78, p.gw); p.head.rotation.x = lerp(p.head.rotation.x, p.gpit, p.gw); p.body.rotation.y += p.gyaw * .22 * p.gw;
}
// ---------- riding: hands on the grips, feet on the board, lean and look into the turn ----------
const HOLD = { scooter: { hand: [.31, 1.075, .315], foot: [.115, .44, .17] }, auto: { hand: [.31, 1.085, .535], foot: [.17, .45, .52] } };
function rigRide(p, c, dt) {
  const H = HOLD[c.type]; if (!H) return; const st = clamp(c.steer || 0, -1, 1), q = Math.min(1, dt * 7), v = Math.min(1, Math.abs(c.v || 0) / 8); p.lean = lerp(p.lean || 0, st * v, q); poseSit(p, c.type); curl(p, 0, 1.3); curl(p, 1, 1.3); p.dots = null; if (!RIG.on) return;
  p.body.rotation.z = p.lean * .10; p.body.rotation.y = p.lean * .12; p.body.rotation.x += .04 * v; p.head.rotation.y = p.lean * .55; p.head.rotation.z = p.lean * .10; c.mesh.updateMatrixWorld(true);
  const s = Math.sin(c.h), k = Math.cos(c.h); p.dots = [];
  for (const o of [1, -1]) {
    const T = c.mesh.localToWorld(rv[8].set(H.hand[0] * o, H.hand[1], H.hand[2])); p.dots.push([T.x, T.y, T.z, 1]); solve(o > 0 ? p.aL : p.aR, o > 0 ? p.eL : p.eR, palm(p, o > 0 ? 3 : 5), T, rv[9].set(-s * .35 + k * o * .55, -.75, -k * .35 - s * o * .55), -1);
    const K = c.mesh.localToWorld(rv[8].set(H.foot[0] * o, H.foot[1], H.foot[2])), an = o > 0 ? p.fL : p.fR, kn = o > 0 ? p.kL : p.kR; p.dots.push([K.x, K.y - .05, K.z, 1]); solve(o > 0 ? p.lL : p.lR, kn, an.position, K, rv[9].set(s + k * o * .22, .55, k - s * o * .22), 1); c.mesh.getWorldQuaternion(rq[4]); kn.getWorldQuaternion(rq[3]).invert(); an.quaternion.copy(rq[3].multiply(rq[4])); an.updateMatrixWorld(true);
  }
}

// ---------- the skeleton, drawn over the body ----------
class BoneView {
  constructor(scene) { const g = new THREE.CylinderGeometry(0, .16, .82, 4, 1).translate(0, .59, 0), h = new THREE.CylinderGeometry(.16, 0, .18, 4, 1).translate(0, .09, 0), M = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }), N = 640; this.N = N; this.sets = [new THREE.InstancedMesh(g, M('#fff'), N), new THREE.InstancedMesh(h, M('#fff'), N), new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), M('#fff'), N)]; this.sets.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 900 + i; m.setColorAt(0, _c.set('#fff')); m.count = 0; scene.add(m); }); }
  begin() { this.b = this.s = 0; }
  bone(a, b, col) { if (this.b >= this.N) return; const d = rv[11].subVectors(b, a), l = d.length(); if (l < .01) return; rq[0].setFromUnitVectors(YA, d.normalize()); const w = Math.min(l, .3); rm.compose(a, rq[0], rv[12].set(w, l, w)); for (const m of [this.sets[0], this.sets[1]]) { m.setMatrixAt(this.b, rm); m.setColorAt(this.b, _c.set(col)); } this.b++; }
  dot(a, r, col) { if (this.s >= this.N) return; rm.makeScale(r, r, r).setPosition(a); this.sets[2].setMatrixAt(this.s, rm); this.sets[2].setColorAt(this.s++, _c.set(col)); }
  add(p) {
    const W = this.w || (this.w = Array.from({ length: 17 }, () => new THREE.Vector3())), e = this.e || (this.e = new THREE.Vector3()); p.bones.forEach((b, i) => W[i].setFromMatrixPosition(b.matrixWorld)); const L = '#3fd0ff', R = '#ffb03a', C = '#f4f7fa';
    for (const [a, b, c] of [[0, 1, C], [1, 2, C], [1, 3, L], [3, 4, L], [1, 5, R], [5, 6, R], [0, 7, L], [7, 8, L], [8, 9, L], [0, 10, R], [10, 11, R], [11, 12, R]]) this.bone(W[a], W[b], c);
    this.bone(W[2], p.head.localToWorld(e.set(0, .2, .02)), C); this.bone(W[4], W[13], L); this.bone(W[13], W[15], L); this.bone(W[15], p.nL.localToWorld(e.copy(HUMAN[p.look.a].tip[0])), L); this.bone(W[6], W[14], R); this.bone(W[14], W[16], R); this.bone(W[16], p.nR.localToWorld(e.copy(HUMAN[p.look.a].tip[1])), R); this.bone(W[9], p.fL.localToWorld(e.set(0, -.045, .15)), L); this.bone(W[12], p.fR.localToWorld(e.set(0, -.045, .15)), R);
    for (const w of W) this.dot(w, .021, '#fff'); for (const [x, y, z, on] of p.dots || []) this.dot(e.set(x, y, z), on ? .04 : .025, on ? '#ff2e6e' : '#8f98a3');
  }
  end() { this.sets.forEach((m, i) => { m.count = i < 2 ? this.b : this.s; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); }
}
