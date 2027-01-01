import * as THREE from '../../lib/three.module.js';
import { ground } from './world.js';
import { frontAt, WAVES } from './tide.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), tint = [new THREE.Color(0xffffff), new THREE.Color(0xa9e4f5)];
export class Wreck {
  constructor(show, props) {
    this.show = show; this.props = props; this.bits = []; this.queue = []; this.items = []; this.falls = []; this.crash = 0;
    for (const q of props?.loot() || []) { const tall = this.tall(q), tier = Math.max(0, tall ? Math.floor(Math.random() * 4) : (q.size < 3 ? 0 : q.size < 6 ? 1 : q.size < 11 ? 2 : q.size < 18 ? 3 : 4) - (Math.random() < .3 ? 1 : 0)); this.items.push({ set: q.set, c: q.c, size: q.size, tier, tall }); }
  }
  tall(q) { const b = new THREE.Box3(); for (const o of q.set) b.union(o.box); const s = b.getSize(new V()), t = q.set.reduce((m, o) => o.box.max.y - o.box.min.y > m.box.max.y - m.box.min.y ? o : m), w = t.box.getSize(new V()); return w.y > 2.4 && w.y > Math.max(w.x, w.z) * 1.15 && b.min.y - ground(q.c.x, q.c.z) < 2.5 ? { foot: new V((t.box.min.x + t.box.max.x) / 2, b.min.y, (t.box.min.z + t.box.max.z) / 2), high: s.y } : null; }
  topple(i) { const g = new THREE.Group(), m = this.props.lump(i.set, i.tall.foot); g.add(m); g.position.copy(i.tall.foot); this.show.stage.add(g); for (const o of i.set) this.show.dropped.push(this.show.free([o]), this.props.hide(o)); const a = this.show.ev.dir + (Math.random() - .5) * .9; this.falls.push({ g, i, t: 0, axis: new V(Math.cos(a), 0, -Math.sin(a)), time: 1.1 + i.tall.high * .06 }); }
  split(f) { const q = f.g.quaternion, foot = f.g.position; for (const o of f.i.set) { const c = o.box.getCenter(new V()), at = c.clone().sub(foot).applyQuaternion(q).add(foot); this.smash(o, at, q); } f.g.removeFromParent(); f.g.traverse((m) => m.geometry?.dispose()); }
  toss(mesh, v, sink = .1) { this.show.stage.add(mesh); this.bits.push({ g: mesh, v, spin: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5), flat: mesh.quaternion.clone(), turn: (Math.random() - .5) * .5, sink, lag: .8, ph: Math.random() * 6.3, at: this.place() }); }
  place() { const a = Math.random() * 6.283, r = 36 * Math.sqrt(Math.random()); return [Math.sin(a) * r, Math.cos(a) * r]; }
  smash(o, at = null, turn = null) {
    const c = o.box.getCenter(new V()), s = o.box.getSize(new V()), size = s.length(); if (!at) this.show.dropped.push(this.show.free([o])); let mesh = null; if (size > .55 && (this.bits.length < 150 || size > 2.2 && this.bits.length < 190)) { mesh = this.props.lump([o], c); mesh.position.copy(at || c); if (turn) mesh.quaternion.copy(turn); this.show.stage.add(mesh); }
    if (!at) this.show.dropped.push(this.props.hide(o)); if (!mesh) return; const d = [Math.sin(this.show.ev.dir), Math.cos(this.show.ev.dir)], long = s.y > s.x && s.y > s.z, flat = new THREE.Quaternion(); if (long) flat.setFromUnitVectors(UP, new V(Math.random() - .5, .08, Math.random() - .5).normalize());
    this.bits.push({ g: mesh, v: new V(d[0] * 7 + (Math.random() - .5) * 4, 1.5 + Math.random() * 3, d[1] * 7 + (Math.random() - .5) * 4), spin: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5 / (1 + size * .25)), flat, turn: (Math.random() - .5) * .5, sink: Math.min(.5, (long ? Math.min(s.x, s.z) : s.y) * .22), lag: 1 / (1 + size * .12), ph: Math.random() * 6.3, at: this.place() });
  }
  update(s, dt, x, W) {
    const e = this.show.ev, dx = Math.sin(e.dir), dz = Math.cos(e.dir), q = new THREE.Quaternion(), near = x.body?.p;
    this.items = this.items.filter((i) => { if (frontAt(s, i.tier) - (i.c.x * dx + i.c.z * dz) < 1.5) return true; if (i.tall) this.topple(i); else this.queue.push(...i.set); if (i.size > 3 && s > this.crash) { this.crash = s + .3; const w = W(i.c.x, i.c.z); x.play(i.size > 7 ? 'meteor' : 'bark', .5, i.c); this.show.burst(new V(i.c.x, Math.max(w, i.c.y - 1), i.c.z), 16, 7, tint, .8, 10, 4); if (near && Math.hypot(near.x - i.c.x, near.z - i.c.z) < 11) x.shake(.55); } return false; });
    this.falls = this.falls.filter((f) => { f.t += dt; const u = Math.min(1, f.t / f.time), a = 1.5 * u * u; f.g.quaternion.setFromAxisAngle(f.axis, a); f.g.position.x += dx * dt * 3 * u; f.g.position.z += dz * dt * 3 * u; if (u < 1) return true; const p = f.g.position, w = W(p.x + dx * 3, p.z + dz * 3); this.show.burst(new V(p.x + dx * 3, Math.max(w, p.y), p.z + dz * 3), 26, 8, tint, .9, 10, 5); x.play('splash', .8, p); if (near && Math.hypot(near.x - p.x, near.z - p.z) < 14) x.shake(.7); this.split(f); return false; });
    for (let n = 0; n < 14 && this.queue.length; n++) this.smash(this.queue.shift());
    for (const b of this.bits) {
      const p = b.g.position, w = W(p.x, p.z), y = w - b.sink, wet = p.y < y + .25 && w > -50; let run = .5; for (let n = 0; n < WAVES.length; n++) { const f = frontAt(s, n) - (p.x * dx + p.z * dz); if (f > -1 && f < 12) run = 6.5 + n; }
      const r0 = Math.hypot(b.at[0] - p.x, b.at[1] - p.z), home = run < 1 && r0 > 3 ? Math.min(4.2, r0 * .2) / r0 : 0;
      if (wet) { const k = Math.min(1, dt * 2.2 * b.lag); b.v.x += ((b.at[0] - p.x) * home + dx * run + Math.sin(s * .3 + b.ph) * .5 - b.v.x) * k; b.v.z += ((b.at[1] - p.z) * home + dz * run + Math.cos(s * .27 + b.ph) * .5 - b.v.z) * k; b.v.y += ((y - p.y) * 5 - b.v.y) * Math.min(1, dt * 6); b.spin.multiplyScalar(1 - Math.min(1, dt * 1.8)); q.setFromAxisAngle(UP, b.ph + s * b.turn).multiply(b.flat); b.g.quaternion.slerp(q, Math.min(1, dt * 1.3 * b.lag)); }
      else { b.v.y -= 15 * dt; const f = ground(p.x, p.z) + b.sink + .05; if (p.y + b.v.y * dt < f) { p.y = f; b.v.set(b.v.x * .8, 0, b.v.z * .8); b.spin.multiplyScalar(.85); } }
      p.addScaledVector(b.v, dt); const h = Math.hypot(p.x, p.z); if (h > 46) { p.x *= 46 / h; p.z *= 46 / h; b.v.x *= .4; b.v.z *= .4; } b.g.rotateX(b.spin.x * dt); b.g.rotateY(b.spin.y * dt); b.g.rotateZ(b.spin.z * dt);
    }
  }
}
