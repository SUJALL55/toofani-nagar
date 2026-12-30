// Birds that flock. No bird knows the plan: each one looks only at neighbours a few metres away and follows three rules
// (keep apart, match their heading, stay with the group), plus dodging walls, people, vehicles and the cheel.
const birdGeo = (body, wing, tip, beak) => {
  const g = new Geo(); g.loft([[-.2, .012, .008], [-.1, .045, .04], [.02, .07, .065], [.12, .05, .055, .01], [.17, .035, .04, .02]], body, 8, 0, 0, 0, 1.5708); g.orb(0, .045, .2, .042, .042, .048, tip, 8, 6); g.cone(0, .035, .262, .014, .05, beak, 5);
  g.quad([-.03, 0, -.14], [.03, 0, -.14], [.075, .005, -.32], [-.075, .005, -.32], wing); for (const s of [-1, 1]) { g.quad([s * .03, .035, .12], [s * .03, .035, -.08], [s * .27, .035, -.1], [s * .25, .035, .13], wing); g.quad([s * .25, .035, .13], [s * .27, .035, -.1], [s * .5, .035, -.12], [s * .47, .035, .02], tip); }
  return g.geometry();
};
const birdMat = (() => { // wings beat in the vertex shader; flap = (angle, how far they are spread)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 flap;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float wx=abs(position.x),onWing=step(.029,wx)*step(.03,position.y)*step(position.z,.14)*step(-.13,position.z);
    if(onWing>.5){float a=flap.x*(1.+.5*step(.3,wx)),r=(wx-.03)*mix(.16,1.,flap.y);transformed.x=sign(position.x)*(.03+r*cos(a));transformed.y+=r*sin(a)-(1.-flap.y)*wx*.08;transformed.z-=(1.-flap.y)*wx*.35;}`); };
  m.customProgramCacheKey = () => 'bird'; return m;
})();
class Flock {
  constructor(o) {
    Object.assign(this, { sep: 1.1, loose: 3, view: 5.5, max: 11, min: 5, lo: 7, hi: 24, roam: 34, size: 1, spots: null }, o); this.t = 0; this.air = 0; this.a = Math.random() * 6;
    const m = this.mesh = new THREE.InstancedMesh(this.geo.clone(), birdMat, this.n); m.geometry.setAttribute('flap', this.fl = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 2), 2)); m.castShadow = true; m.frustumCulled = false; scene.add(m);
    this.b = Array.from({ length: this.n }, () => { const q = { id: Math.random() * 100, ph: Math.random() * 6, h: Math.random() * 6, bank: 0, t: Math.random() * 3, alarm: 0, up: 9, sz: this.size * (.9 + Math.random() * .2) }; if (this.spots) { const s = this.spot(); Object.assign(q, { x: s[0], y: s[1], z: s[2], vx: 0, vy: 0, vz: 0, ground: true }); } else Object.assign(q, { x: this.x + (Math.random() - .5) * 14, y: this.lo + 5 + Math.random() * 5, z: this.z + (Math.random() - .5) * 14, vx: 6, vy: 0, vz: Math.random() * 4, ground: false }); return q; });
  }
  spot() { const [x0, x1, z0, z1] = this.spots; return [lerp(x0, x1, Math.random()), .26, lerp(z0, z1, Math.random())]; }
  takeoff(q, tx, tz) { q.ground = false; q.goal = null; q.up = 0; const dx = q.x - tx, dz = q.z - tz, d = hyp(dx, dz) || 1; q.vx = dx / d * 3 + Math.random() * 2 - 1; q.vz = dz / d * 3 + Math.random() * 2 - 1; q.vy = 4 + Math.random() * 2.5; if (this.air <= 0) { this.air = 11 + Math.random() * 7; this.rose = true; } }
  update(dt, threats, hunter) {
    this.t += dt; this.a += dt * .16; const B = this.b, tx = this.x + Math.cos(this.a) * this.roam, tz = this.z + Math.sin(this.a * 1.3) * this.roam, ty = lerp(this.lo, this.hi, .5 + .35 * Math.sin(this.a * 2.1)), V2 = this.view ** 2, S = this.sep * this.size;
    const calm = this.spots && !threats.some(t => hyp(t.x - this.x, t.z - (this.spots[2] + this.spots[3]) / 2) < 20); if (this.air > 0) { this.air -= dt; if (this.air <= 0 && !calm) this.air = 3; } const landing = this.spots && this.air <= 0;
    for (const q of B) {
      q.up += dt;
      if (q.ground) {
        for (const t of threats) { const d = hyp(q.x - t.x, q.z - t.z); if (d < t.r) { this.takeoff(q, t.x, t.z); break; } } if (!q.ground) continue;
        if (q.alarm > 0) { q.alarm -= dt; if (q.alarm <= 0) { this.takeoff(q, q.ax, q.az); continue; } } else for (const o of B) if (o.up < .25 && !o.ground && (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 12) { q.alarm = .04 + Math.random() * .16; q.ax = o.x - o.vx; q.az = o.z - o.vz; break; } // panic passes from bird to bird
        q.t -= dt; if (q.t < 0) { q.t = .6 + Math.random() * 2.5; q.walk = Math.random() < .55; q.h += (Math.random() - .5) * 2.4; } if (q.walk) { const [x0, x1, z0, z1] = this.spots; q.x += Math.sin(q.h) * .5 * dt; q.z += Math.cos(q.h) * .5 * dt; if (q.x < x0 || q.x > x1 || q.z < z0 || q.z > z1) { q.h += 3.14; q.x = clamp(q.x, x0, x1); q.z = clamp(q.z, z0, z1); } } continue;
      }
      let ax = 0, ay = 0, az = 0, n = 0, cx = 0, cy = 0, cz = 0, mx = 0, my = 0, mz = 0;
      for (const o of B) { if (o === q || o.ground) continue; const dx = o.x - q.x, dy = o.y - q.y, dz = o.z - q.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > V2) continue; n++; cx += dx; cy += dy; cz += dz; mx += o.vx; my += o.vy; mz += o.vz; if (d2 < S * S) { const d = Math.sqrt(d2) || .01, k = (S / d - 1) * 9 / d; ax -= dx * k; ay -= dy * k; az -= dz * k; } }
      if (n) { ax += cx / n * 1.1 + (mx / n - q.vx) * 1.5; ay += cy / n * 1.1 + (my / n - q.vy) * 1.5; az += cz / n * 1.1 + (mz / n - q.vz) * 1.5; }
      ax += Math.sin(this.t * 1.3 + q.id) * this.loose; ay += Math.sin(this.t * 1.7 + q.id * 2.3) * this.loose * .5; az += Math.cos(this.t * 1.1 + q.id * 1.7) * this.loose; // every bird has a little will of its own
      let max = this.max, min = this.min;
      if (landing && q.up > 2) { q.goal = q.goal || this.spot(); const g = q.goal, dx = g[0] - q.x, dy = g[1] - q.y, dz = g[2] - q.z, d = hyp(dx, dz), D = Math.hypot(d, dy); if (D < .45) { Object.assign(q, { ground: true, y: g[1], vx: 0, vy: 0, vz: 0, goal: null, alarm: 0 }); continue; } max = Math.min(max, 1.5 + D * .9); min = 0; const k = max / D; ax = ax * .25 + (dx * k - q.vx) * 3; ay = ay * .25 + ((dy + Math.min(d * .3, 5)) * k - q.vy) * 3; az = az * .25 + (dz * k - q.vz) * 3; }
      else { const dx = tx - q.x, dz = tz - q.z, d = hyp(dx, dz); ax += dx / (d || 1) * Math.min(4, d * .14); az += dz / (d || 1) * Math.min(4, d * .14); ay += clamp((ty - q.y) * .5, -3, 4); q.goal = null; }
      for (const t of threats) { const dx = q.x - t.x, dz = q.z - t.z, d = hyp(dx, dz); if (d < t.r + 2 && q.y < 5) { ax += dx / (d || 1) * 12; az += dz / (d || 1) * 12; ay += 9; if (landing) { this.air = 6; } } }
      if (hunter) { const dx = q.x - hunter.x, dy = q.y - hunter.y, dz = q.z - hunter.z, d = Math.hypot(dx, dy, dz); if (d < 11) { const k = (11 - d) * 4 / (d || 1); ax += dx * k; ay += dy * k * .6; az += dz * k; max *= 1.35; } }
      // look ahead for buildings: turn away from the wall and climb
      for (const look of [.35, .9]) { const X = q.x + q.vx * look, Y = q.y + q.vy * look, Z = q.z + q.vz * look, bl = blockAt(X, Z), w = bl && bl.find(s => X > s.x0 - 1.2 && X < s.x1 + 1.2 && Z > s.z0 - 1.2 && Z < s.z1 + 1.2 && Y < s.h + 1.5); if (w) { const ox = X - (w.x0 + w.x1) / 2, oz = Z - (w.z0 + w.z1) / 2, d = hyp(ox, oz) || 1; ax += ox / d * 26; az += oz / d * 26; ay += w.h - Y < 9 ? 24 : 6; break; } }
      if (q.y < 2.2 && !landing) ay += 14;
      const A = Math.hypot(ax, ay, az), AM = 32; if (A > AM) { ax *= AM / A; ay *= AM / A; az *= AM / A; } const h0 = Math.atan2(q.vx, q.vz); q.vx += ax * dt; q.vy += ay * dt; q.vz += az * dt; q.vy = clamp(q.vy, -6, 7);
      const v = Math.hypot(q.vx, q.vy, q.vz) || .01, k = v > max ? max / v : v < min ? min / v : 1; q.vx *= k; q.vy *= k; q.vz *= k; q.x += q.vx * dt; q.y = Math.max(.26, q.y + q.vy * dt); q.z += q.vz * dt;
      const p = { x: q.x, z: q.z }, bl = blockAt(q.x, q.z), w = bl && bl.find(s => q.x > s.x0 - .3 && q.x < s.x1 + .3 && q.z > s.z0 - .3 && q.z < s.z1 + .3 && q.y < s.h); if (w) { if (w.h - q.y < 1.5) q.y = w.h; else { const e = [[q.x - w.x0, -1, 0], [w.x1 - q.x, 1, 0], [q.z - w.z0, 0, -1], [w.z1 - q.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; q.x += e[1] * (e[0] + .35); q.z += e[2] * (e[0] + .35); if (e[1]) q.vx = Math.abs(q.vx) * e[1]; else q.vz = Math.abs(q.vz) * e[2]; } }
      q.h = Math.atan2(q.vx, q.vz); q.bank = lerp(q.bank, clamp(-angDiff(q.h, h0) / dt * .3, -1, 1), Math.min(1, dt * 6)); q.climb = clamp(q.vy / v, -.8, .8);
    }
    this.draw(dt);
  }
  draw(dt) {
    const F = this.fl.array; this.b.forEach((q, i) => {
      const peck = q.ground && !q.walk ? Math.max(0, Math.sin(this.t * 7 + q.ph * 9)) * .75 : 0, beat = this.glide ? .12 : q.ground ? 0 : clamp(.55 + (q.climb || 0) * .8, .15, 1); q.ph += dt * (q.ground ? 0 : (this.glide ? 2.2 : 19 + (q.climb || 0) * 9)); _e.set(q.ground ? peck : -Math.asin(q.climb || 0) * .8, q.h, q.ground ? 0 : q.bank, 'YXZ'); _m.compose(_v.set(q.x, q.y + (q.ground ? .03 : 0), q.z), _q.setFromEuler(_e), _s.set(q.sz, q.sz, q.sz)); this.mesh.setMatrixAt(i, _m);
      q.open = lerp(q.open || 0, q.ground ? 0 : 1, Math.min(1, dt * 10)); F[i * 2] = q.ground ? 0 : Math.sin(q.ph) * beat * 1.1 + .12; F[i * 2 + 1] = q.open;
    }); _e.order = 'XYZ'; this.mesh.instanceMatrix.needsUpdate = true; this.fl.needsUpdate = true;
  }
}
const few = matchMedia('(pointer:coarse)').matches ? .45 : 1, count = n => Math.round(n * few);
const Birds = {
  pigeons: new Flock({ n: count(130), geo: birdGeo('#7f8794', '#9aa3ae', '#4a5261', '#d9a08a'), x: bc(2), z: bc(2) + 4, spots: [bc(2) - 13, bc(2) + 13, bc(2) + 12, bc(2) + 20], lo: 15, hi: 27, roam: 26, size: 1.35 }),
  parakeets: new Flock({ n: count(100), geo: birdGeo('#4fae3c', '#3d9636', '#8fd05a', '#d8321f'), x: bc(3) + 30, z: bc(3) + 30, lo: 8, hi: 17, roam: 30, max: 13, min: 7, sep: 1.9, loose: 6, view: 6.5, size: 1.3 }),
  gulls: new Flock({ n: count(46), geo: birdGeo('#f7f7f4', '#dfe5ea', '#4b5563', '#f2a516'), x: 268, z: bc(4), lo: 6, hi: 16, roam: 34, view: 9, sep: 2.4, max: 10, min: 5, size: 2 }),
  cheel: new Flock({ n: 1, geo: birdGeo('#6b4428', '#7d5334', '#3a2415', '#2a2018'), x: bc(3) + 30, z: bc(3) + 30, lo: 22, hi: 30, roam: 24, max: 9, min: 6, size: 3.6, glide: true }),
  hunt: 9, prey: null,
  scare(x, z, r) { for (const q of this.pigeons.b) if (q.ground && hyp(q.x - x, q.z - z) < r) { q.alarm = .02 + Math.random() * .2; q.ax = x; q.az = z; } },
  update(dt, threats) {
    if (dt <= 0) return; const c = this.cheel, k = c.b[0]; this.hunt -= dt; if (this.hunt < -5) { this.hunt = 10 + Math.random() * 8; this.prey = null; Object.assign(c, { max: 9, lo: 22, hi: 30 }); } if (this.hunt < 0) { if (!this.prey) this.prey = pick(this.parakeets.b); const p = this.prey, d = Math.hypot(p.x - k.x, p.y - k.y, p.z - k.z) || 1; Object.assign(c, { max: 19, lo: p.y, hi: p.y }); k.vx += (p.x - k.x) / d * 48 * dt; k.vy += (p.y - k.y) / d * 48 * dt; k.vz += (p.z - k.z) / d * 48 * dt; }
    this.pigeons.update(dt, threats); this.parakeets.update(dt, threats, k); this.gulls.update(dt, []); c.update(dt, []);
  }
};
