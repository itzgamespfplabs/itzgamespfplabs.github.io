import * as THREE from '../../lib/three.module.js';
import { ground } from './world.js';
import { frontAt } from './tide.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), tint = [new THREE.Color(0xffffff), new THREE.Color(0xa9e4f5)];
export class Wreck {
  constructor(show, props) {
    this.show = show; this.props = props; this.bits = []; this.queue = []; this.items = []; this.crash = 0;
    for (const q of props?.loot() || []) { const tier = Math.min(3, Math.max(0, (q.size < 4 ? 0 : q.size < 8 ? 1 : q.size < 15 ? 2 : 3) - (Math.random() < .25 ? 1 : 0))); this.items.push({ set: q.set, c: q.c, size: q.size, tier }); }
  }
  place() { const a = Math.random() * 6.283, r = 36 * Math.sqrt(Math.random()); return [Math.sin(a) * r, Math.cos(a) * r]; }
  smash(o) {
    const c = o.box.getCenter(new V()), s = o.box.getSize(new V()), size = s.length(); this.show.dropped.push(this.show.free([o])); let mesh = null; if (size > .55 && (this.bits.length < 150 || size > 2.2 && this.bits.length < 190)) { mesh = this.props.lump([o], c); mesh.position.copy(c); this.show.stage.add(mesh); }
    this.show.dropped.push(this.props.hide(o)); if (!mesh) return; const d = [Math.sin(this.show.ev.dir), Math.cos(this.show.ev.dir)], long = s.y > s.x && s.y > s.z, flat = new THREE.Quaternion(); if (long) flat.setFromUnitVectors(UP, new V(Math.random() - .5, .08, Math.random() - .5).normalize());
    this.bits.push({ g: mesh, v: new V(d[0] * 7 + (Math.random() - .5) * 4, 1.5 + Math.random() * 3, d[1] * 7 + (Math.random() - .5) * 4), spin: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5 / (1 + size * .25)), flat, turn: (Math.random() - .5) * .5, sink: Math.min(.5, (long ? Math.min(s.x, s.z) : s.y) * .22), lag: 1 / (1 + size * .12), ph: Math.random() * 6.3, at: this.place() });
  }
  update(s, dt, x, W) {
    const e = this.show.ev, dx = Math.sin(e.dir), dz = Math.cos(e.dir), q = new THREE.Quaternion(), near = x.body?.p;
    this.items = this.items.filter((i) => { if (frontAt(s, i.tier) - (i.c.x * dx + i.c.z * dz) < 1.5) return true; this.queue.push(...i.set); if (i.size > 3 && s > this.crash) { this.crash = s + .3; const w = W(i.c.x, i.c.z); x.play(i.size > 7 ? 'meteor' : 'bark', .5, i.c); this.show.burst(new V(i.c.x, Math.max(w, i.c.y - 1), i.c.z), 16, 7, tint, .8, 10, 4); if (near && Math.hypot(near.x - i.c.x, near.z - i.c.z) < 11) x.shake(.55); } return false; });
    for (let n = 0; n < 14 && this.queue.length; n++) this.smash(this.queue.shift());
    for (const b of this.bits) {
      const p = b.g.position, w = W(p.x, p.z), y = w - b.sink, wet = p.y < y + .25 && w > -50; let run = .5; for (let n = 0; n < 4; n++) { const f = frontAt(s, n) - (p.x * dx + p.z * dz); if (f > -1 && f < 12) run = 6.5 + n; }
      const r0 = Math.hypot(b.at[0] - p.x, b.at[1] - p.z), home = run < 1 && r0 > 3 ? Math.min(4.2, r0 * .2) / r0 : 0;
      if (wet) { const k = Math.min(1, dt * 2.2 * b.lag); b.v.x += ((b.at[0] - p.x) * home + dx * run + Math.sin(s * .3 + b.ph) * .5 - b.v.x) * k; b.v.z += ((b.at[1] - p.z) * home + dz * run + Math.cos(s * .27 + b.ph) * .5 - b.v.z) * k; b.v.y += ((y - p.y) * 5 - b.v.y) * Math.min(1, dt * 6); b.spin.multiplyScalar(1 - Math.min(1, dt * 1.8)); q.setFromAxisAngle(UP, b.ph + s * b.turn).multiply(b.flat); b.g.quaternion.slerp(q, Math.min(1, dt * 1.3 * b.lag)); }
      else { b.v.y -= 15 * dt; const f = ground(p.x, p.z) + b.sink + .05; if (p.y + b.v.y * dt < f) { p.y = f; b.v.set(b.v.x * .8, 0, b.v.z * .8); b.spin.multiplyScalar(.85); } }
      p.addScaledVector(b.v, dt); const h = Math.hypot(p.x, p.z); if (h > 46) { p.x *= 46 / h; p.z *= 46 / h; b.v.x *= .4; b.v.z *= .4; } b.g.rotateX(b.spin.x * dt); b.g.rotateY(b.spin.y * dt); b.g.rotateZ(b.spin.z * dt);
    }
  }
}
