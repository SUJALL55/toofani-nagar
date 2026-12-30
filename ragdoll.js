// Toofan Nagar: bodies that fall. Sixteen weighted points joined by rods stand in for the skeleton, meet the ground, kerbs and
// walls, and drive the same 13 bones. Getting up blends from wherever the body came to rest back into the walk cycle.
const RAG = (() => {
  const RODS = [[0, 10], [0, 13], [10, 13], [0, 1], [1, 10], [1, 13], [1, 4], [1, 7], [4, 7], [1, 2], [2, 4], [2, 7], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [13, 14], [14, 15], [4, 10, .3], [7, 13, .3], [4, 13, .3], [7, 10, .3], [0, 2, .3], [3, 4, .22], [3, 7, .22], [3, 1, .22]];
  const APART = [[3, 0, .5], [12, 15, .17], [11, 14, .15], [6, 0, .21], [9, 0, .21], [6, 1, .21], [9, 1, .21], [5, 0, .2], [8, 0, .2], [10, 12, .34], [13, 15, .34], [4, 6, .22], [7, 9, .22], [3, 12, .5], [3, 15, .5], [11, 1, .32], [14, 1, .32], [6, 9, .12]];
  const RAD = [.12, .12, .09, .105, .09, .05, .04, .09, .05, .04, .10, .065, .06, .10, .065, .06], INV = [.6, .6, .8, .9, .8, 1.2, 1.5, .8, 1.2, 1.5, .7, 1, 1.3, .7, 1, 1.3], H = 1 / 120;
  const v = () => new THREE.Vector3(), qn = () => new THREE.Quaternion(), A = v(), B = v(), C = v(), D = v(), X = v(), Y = v(), qP = qn(), qC = qn(), qH = qn(), qT = qn(), qS = qn(), qU = qn(), qI = qn(), o = { x: 0, z: 0 };
  const rest = p => { const K = 'r' + p.look.a; if (rest[K]) return rest[K]; const J = p.j.map(j => new THREE.Vector3(...j)), t = (i, k) => J[i].clone().add(palm(p, k)), P = [J[0], J[1], J[2], J[2].clone().add(new THREE.Vector3(0, .2, .02)), J[3], J[4], t(4, 3), J[5], J[6], t(6, 5), J[7], J[8], J[9], J[10], J[11], J[12]], f = (a, b, l, r) => boneFrame(qn(), A.subVectors(P[b], P[a]), B.subVectors(P[l], P[r])).invert(), d = (a, b) => P[b].clone().sub(P[a]).normalize();
    return rest[K] = { P, L: RODS.map(([a, b]) => P[a].distanceTo(P[b])), pel: f(0, 1, 10, 13), chest: f(1, 2, 4, 7), head: f(2, 3, 4, 7), dir: [d(4, 5), d(5, 6), d(7, 8), d(8, 9), d(10, 11), d(11, 12), d(13, 14), d(14, 15)] }; };
  const RISE = 1.35, KNEEL = [.45, .30, -.35, -.75, -.55, -.5, -.45, -1.75, 1.6, .1, -.75, 1.6, .5];
  const LIMB = [['aL', 'eL', 4, 5, 6, 0], ['aR', 'eR', 7, 8, 9, 2], ['lL', 'kL', 10, 11, 12, 4], ['lR', 'kR', 13, 14, 15, 6]];
  const S = {
    // vel(height 0..1, point, out) fills the starting velocity of each point
    fall(p, vel) {
      const r = rest(p), g = p.g; g.updateMatrixWorld(true); const W = (b, l) => l ? b.localToWorld(l.clone()) : v().setFromMatrixPosition(b.matrixWorld);
      const P = [W(p.pelvis), W(p.body), W(p.head), W(p.head, new THREE.Vector3(0, .2, .02)), W(p.aL), W(p.eL), W(p.eL, palm(p, 3)), W(p.aR), W(p.eR), W(p.eR, palm(p, 5)), W(p.lL), W(p.kL), W(p.fL), W(p.lR), W(p.kR), W(p.fR)], y0 = g.position.y;
      const O = P.map((q, i) => { vel(clamp((q.y - y0) / 1.65, 0, 1), i, C.set(0, 0, 0)); return q.clone().addScaledVector(C, -H); }); p.rag = { P, O, r, wide: p.look.kind === 'sari' ? .34 : .95, acc: 0, still: 0, t: 0, hard: 0, asleep: false }; p.up = 0; p.snap = 0; p.lie = 1; p.foot = null; p.kx = p.kz = 0; p.punch = 0; this.apply(p);
    },
    shove(dx, dz, sp, up, legs) { const l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l, j = Math.random() * 1.4 - .7; return (h, i, c) => { const k = sp * (legs ? 1.25 - h * .7 : .35 + h * .85); c.set(x * k - z * j * h, up * (legs ? .7 + h * .5 : 1), z * k + x * j * h); }; },
    step(p, dt) {
      const R = p.rag; R.t += dt; if (R.asleep) return; R.acc = Math.min(R.acc + dt, .05); let hit = 0, n = 0;
      while (R.acc >= H && n++ < 6) { R.acc -= H; hit = Math.max(hit, this.sub(R)); }
      let mv = 0; for (let i = 0; i < 16; i++) mv = Math.max(mv, R.P[i].distanceTo(R.O[i]) / H); R.still = mv < .22 ? R.still + dt : 0; if (R.still > .45 || R.t > 4) R.asleep = true;
      this.apply(p); return hit;
    },
    sub(R) {
      const { P, O, r } = R, calm = R.t < 1.1 ? .9975 : Math.max(.86, .9975 - (R.t - 1.1) * .09), grip = R.t < .9 ? .90 : .55; let hit = 0;
      for (let i = 0; i < 16; i++) { const a = P[i], b = O[i]; A.subVectors(a, b).multiplyScalar(calm); const m = A.length(); if (m > .16) A.multiplyScalar(.16 / m); b.copy(a); a.add(A); a.y -= 9.8 * H * H; }
      for (let k = 0; k < 9; k++) {
        RODS.forEach(([a, b, s = 1], i) => { A.subVectors(P[b], P[a]); const d = A.length() || 1e-4, f = (d - r.L[i]) / d * s / (INV[a] + INV[b]); P[a].addScaledVector(A, f * INV[a]); P[b].addScaledVector(A, -f * INV[b]); });
        for (const [a, b, l] of APART) { A.subVectors(P[b], P[a]); const d = A.length() || 1e-4; if (d < l) { const f = (d - l) / d * .5; P[a].addScaledVector(A, f); P[b].addScaledVector(A, -f); } }
        for (const [a, b, l] of [[12, 15, R.wide], [11, 14, R.wide * .8]]) { A.subVectors(P[b], P[a]); const d = A.length() || 1e-4; if (d > l) { const f = (d - l) / d * .4; P[a].addScaledVector(A, f); P[b].addScaledVector(A, -f); } }
        for (const [a, b, c, sg, l, q] of [[10, 11, 12, 1, 10, 13], [13, 14, 15, 1, 10, 13], [4, 5, 6, -1, 4, 7], [7, 8, 9, -1, 4, 7]]) { A.subVectors(P[b], P[a]); B.subVectors(P[c], P[b]); X.subVectors(P[l], P[q]).normalize(); if (C.crossVectors(A, B).dot(X) * sg < 0) { D.addVectors(P[a], P[c]).multiplyScalar(.5).sub(P[b]).multiplyScalar(.35); P[b].add(D); P[a].addScaledVector(D, -.5); P[c].addScaledVector(D, -.5); } }
        for (let i = 0; i < 16; i++) { const a = P[i], f = (onKerb(a.x, a.z) ? .22 : 0) + RAD[i]; if (a.y < f) { const w = (O[i].y - a.y) / H; if (!k && w > 1.2 && i < 11) hit = Math.max(hit, w); a.y = f; } }
      }
      for (let i = 0; i < 16; i++) { const a = P[i], b = O[i], f = (onKerb(a.x, a.z) ? .22 : 0) + RAD[i]; if (a.y <= f + .004) { a.y = Math.max(a.y, f); b.y = a.y; b.x = a.x - (a.x - b.x) * grip; b.z = a.z - (a.z - b.z) * grip; } o.x = a.x; o.z = a.z; if (pushOut(o, RAD[i])) { a.x = b.x = o.x; a.z = b.z = o.z; } }
      return hit;
    },
    apply(p) {
      const { P, r } = p.rag, g = p.g; p.x = P[0].x; p.z = P[0].z; g.position.set(p.x, onKerb(p.x, p.z) ? .22 : 0, p.z); g.rotation.set(0, 0, 0);
      boneFrame(qP, A.subVectors(P[1], P[0]), B.subVectors(P[10], P[13])).multiply(r.pel); boneFrame(qC, A.subVectors(P[2], P[1]), B.subVectors(P[4], P[7])).multiply(r.chest); boneFrame(qH, A.subVectors(P[3], P[2]), B.subVectors(P[4], P[7])).multiply(r.head);
      p.pelvis.position.subVectors(P[0], g.position); p.pelvis.quaternion.copy(qP); p.body.quaternion.copy(qI.copy(qP).invert()).multiply(qC); p.head.quaternion.copy(qI.copy(qC).invert()).multiply(qH);
      for (const [u, l, a, b, c, d] of LIMB) { const par = a < 10 ? qC : qP; qI.copy(par).invert(); qS.setFromUnitVectors(r.dir[d], A.subVectors(P[b], P[a]).normalize().applyQuaternion(qI)); p[u].quaternion.copy(qS); qU.copy(par).multiply(qS); qI.copy(qU).invert(); qS.setFromUnitVectors(r.dir[d + 1], A.subVectors(P[c], P[b]).normalize().applyQuaternion(qI)); p[l].quaternion.copy(qS); }
      p.fL.rotation.set(.35, 0, 0); p.fR.rotation.set(.35, 0, 0);
    },
    rise(p) {
      const R = p.rag; if (!R) return; const P = R.P, g = p.g; X.subVectors(P[4], P[7]); Y.subVectors(P[2], P[0]); const up = C.crossVectors(X, Y).y > 0 ? -1 : 1; p.h = Math.atan2(Y.x * up, Y.z * up); p.g.updateMatrixWorld(true); B.setFromMatrixPosition(p.pelvis.matrixWorld); p.pelvis.getWorldQuaternion(qP);
      g.rotation.set(0, p.h, 0); g.updateMatrixWorld(true); p.pelvis.position.copy(g.worldToLocal(B)); p.pelvis.quaternion.copy(qI.copy(g.quaternion).invert()).multiply(qP); p.from = { y: p.pelvis.position.clone(), q: p.bones.map(b => b.quaternion.clone()) }; p.rag = null; p.up = RISE; p.pelvis.position.x = p.j[0][0]; p.pelvis.position.z = p.j[0][2];
    },
    // call after animate(): lying, then up on one knee, then standing
    blend(p) {
      if (!(p.up > 0) || !p.from) return; const t = 1 - p.up / RISE, e = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, a = e(t / .52), b = e((t - .46) / .54), f = p.from, ks = p.look.kind === 'sari' ? .8 : 1; p.lie = 1 - b;
      p.bones.forEach((q, i) => { qT.setFromAxisAngle(XA, (KNEEL[i] || 0) * (i > 6 ? ks : 1)); qS.copy(f.q[i]).slerp(qT, a).slerp(q.quaternion, b); q.quaternion.copy(qS); });
      D.set(p.j[0][0], p.pelvis.position.y, p.j[0][2]); C.set(D.x, (ks < 1 ? .68 : .60) * p.hip / .935, D.z); p.pelvis.position.copy(f.y).lerp(C, a).lerp(D, b);
    },
    clear(p) { p.rag = p.from = null; p.up = p.lie = p.down = p.snap = p.blood = 0; p.kx = p.kz = 0; p.pelvis.position.set(...p.j[0]); }
  };
  return S;
})();
