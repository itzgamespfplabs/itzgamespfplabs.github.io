import * as THREE from '../../lib/three.module.js';
import { ground } from './world.js';
import { frontAt, WAVES } from './tide.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), tint = [new THREE.Color(0xffffff), new THREE.Color(0xa9e4f5)];
const cuts = new WeakMap();
export function chunks(g) {
  if (cuts.has(g)) return cuts.get(g); const p = g.attributes.position, c = g.attributes.color, n = (g.index || p).count, at = (k) => g.index ? g.index.getX(k) : k, ids = new Map(), up = [], id = (v) => { const key = [p.getX(v), p.getY(v), p.getZ(v)].map((q) => Math.round(q * 400)).join(); let j = ids.get(key); if (j === undefined) { j = up.length; ids.set(key, j); up.push(j); } return j; }, find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const spot = Array.from({ length: p.count }, (_, v) => id(v)); for (let k = 0; k < n; k += 3) { const a = find(spot[at(k)]); up[find(spot[at(k + 1)])] = a; up[find(spot[at(k + 2)])] = a; }
  const sets = new Map(); for (let k = 0; k < n; k += 3) { const a = find(spot[at(k)]); if (!sets.has(a)) sets.set(a, []); sets.get(a).push(k); } const out = [], v = new V();
  const build = (tris) => { const pos = [], col = [], box = new THREE.Box3(); for (const k of tris) for (let q = 0; q < 3; q++) { const i = at(k + q); v.fromBufferAttribute(p, i); box.expandByPoint(v); pos.push(v.x, v.y, v.z); col.push(c.getX(i), c.getY(i), c.getZ(i)); } const m = box.getCenter(new V()), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.translate(-m.x, -m.y, -m.z); geo.computeVertexNormals(); out.push({ geo, at: m }); };
  for (const tris of sets.values()) { const box = new THREE.Box3(); for (const k of tris) for (let q = 0; q < 3; q++) box.expandByPoint(v.fromBufferAttribute(p, at(k + q))); const s = box.getSize(new V()), m = box.getCenter(new V()); if (s.length() < .3) continue; const axis = s.x > s.z ? 'getX' : 'getZ', mid = s.x > s.z ? m.x : m.z; if (Math.max(s.x, s.z) > 3.2) { const a = [], b = []; for (const k of tris) ((p[axis](at(k)) + p[axis](at(k + 1)) + p[axis](at(k + 2))) / 3 < mid ? a : b).push(k); build(a); build(b); } else build(tris); }
  cuts.set(g, out); return out;
}
export function quarters(g) {
  const p = g.attributes.position, c = g.attributes.color, n = (g.index || p).count, at = (k) => g.index ? g.index.getX(k) : k, pos = [[], [], [], []], col = [[], [], [], []]; for (let k = 0; k < n; k += 3) { const v = [at(k), at(k + 1), at(k + 2)], x = v.reduce((a, i) => a + p.getX(i), 0), z = v.reduce((a, i) => a + p.getZ(i), 0), high = v.reduce((a, i) => a + p.getY(i), 0) / 3, q = Math.abs(z) < .4 && x > -.4 && high > .13 ? 1 : (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0), ox = q & 1 ? .86 : -.86, oz = q & 2 ? 1.36 : -1.36; for (const i of v) { pos[q].push(p.getX(i) - ox, p.getY(i), p.getZ(i) - oz); col[q].push(c.getX(i), c.getY(i), c.getZ(i)); } }
  return pos.map((a, q) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col[q], 3)); o.computeVertexNormals(); return o; });
}
export class Wreck {
  constructor(show, props) {
    this.show = show; this.props = props; this.bits = []; this.queue = []; this.items = []; this.falls = []; this.crash = 0;
    for (const q of props?.loot() || []) { const tall = this.tall(q), tier = Math.max(0, tall ? Math.floor(Math.random() * 4) : (q.size < 3 ? 0 : q.size < 6 ? 1 : q.size < 11 ? 2 : q.size < 18 ? 3 : 4) - (Math.random() < .3 ? 1 : 0)); this.items.push({ set: q.set, c: q.c, size: q.size, tier, tall }); }
  }
  tall(q) { const b = new THREE.Box3(); for (const o of q.set) b.union(o.box); const s = b.getSize(new V()), t = q.set.reduce((m, o) => o.box.max.y - o.box.min.y > m.box.max.y - m.box.min.y ? o : m), w = t.box.getSize(new V()); return w.y > 2.4 && w.y > Math.max(w.x, w.z) * 1.15 && b.min.y - ground(q.c.x, q.c.z) < 2.5 ? { foot: new V((t.box.min.x + t.box.max.x) / 2, b.min.y, (t.box.min.z + t.box.max.z) / 2), high: s.y } : null; }
  topple(i) { const g = new THREE.Group(), m = this.props.lump(i.set, i.tall.foot); g.add(m); g.position.copy(i.tall.foot); this.show.stage.add(g); for (const o of i.set) this.show.dropped.push(this.show.free([o]), this.props.hide(o)); const a = this.show.ev.dir + (Math.random() - .5) * .9; this.falls.push({ g, i, t: 0, axis: new V(Math.cos(a), 0, -Math.sin(a)), time: 1.1 + i.tall.high * .06 }); }
  split(f) { const q = f.g.quaternion, foot = f.g.position; for (const o of f.i.set) { const c = o.box.getCenter(new V()), at = c.clone().sub(foot).applyQuaternion(q).add(foot); this.smash(o, at, q); } f.g.removeFromParent(); f.g.traverse((m) => m.geometry?.dispose()); }
  toss(mesh, v, sink = .1) { this.show.stage.add(mesh); this.bits.push({ g: mesh, v, spin: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5), flat: mesh.quaternion.clone(), turn: (Math.random() - .5) * .5, sink, lag: .8, left: 5 + Math.random() * 3, keep: true, ph: Math.random() * 6.3, at: this.place() }); }
  place() { const a = Math.random() * 6.283, r = 36 * Math.sqrt(Math.random()); return [Math.sin(a) * r, Math.cos(a) * r]; }
  smash(o, at = null, turn = null) {
    const c = o.box.getCenter(new V()), s = o.box.getSize(new V()), size = s.length(); if (!at) this.show.dropped.push(this.show.free([o])); let mesh = null; if (size > .55 && (this.bits.length < 75 || size > 2.2 && this.bits.length < 100)) { mesh = this.props.lump([o], c); mesh.position.copy(at || c); if (turn) mesh.quaternion.copy(turn); this.show.stage.add(mesh); }
    if (!at) this.show.dropped.push(this.props.hide(o)); if (!mesh) return; const d = [Math.sin(this.show.ev.dir), Math.cos(this.show.ev.dir)], long = s.y > s.x && s.y > s.z, flat = new THREE.Quaternion(); if (long) flat.setFromUnitVectors(UP, new V(Math.random() - .5, .08, Math.random() - .5).normalize());
    this.bits.push({ g: mesh, v: new V(d[0] * 7 + (Math.random() - .5) * 4, 1.5 + Math.random() * 3, d[1] * 7 + (Math.random() - .5) * 4), spin: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5 / (1 + size * .25)), flat, turn: (Math.random() - .5) * .5, sink: Math.min(.5, (long ? Math.min(s.x, s.z) : s.y) * .22), lag: 1 / (1 + size * .12), left: 13 + Math.random() * 9, ph: Math.random() * 6.3, at: this.place() });
  }
  update(s, dt, x, W) {
    const e = this.show.ev, dx = Math.sin(e.dir), dz = Math.cos(e.dir), q = new THREE.Quaternion(), near = x.body?.p;
    this.items = this.items.filter((i) => { if (frontAt(s, i.tier) - (i.c.x * dx + i.c.z * dz) < 1.5) return true; if (i.tall) this.topple(i); else this.queue.push(...i.set); if (i.size > 3 && s > this.crash) { this.crash = s + .3; const w = W(i.c.x, i.c.z); x.play(i.size > 7 ? 'meteor' : 'bark', .5, i.c); this.show.burst(new V(i.c.x, Math.max(w, i.c.y - 1), i.c.z), 16, 7, tint, .8, 10, 4); if (near && Math.hypot(near.x - i.c.x, near.z - i.c.z) < 11) x.shake(.55); } return false; });
    this.falls = this.falls.filter((f) => { f.t += dt; const u = Math.min(1, f.t / f.time), a = 1.5 * u * u; f.g.quaternion.setFromAxisAngle(f.axis, a); f.g.position.x += dx * dt * 3 * u; f.g.position.z += dz * dt * 3 * u; if (u < 1) return true; const p = f.g.position, w = W(p.x + dx * 3, p.z + dz * 3); this.show.burst(new V(p.x + dx * 3, Math.max(w, p.y), p.z + dz * 3), 26, 8, tint, .9, 10, 5); x.play('splash', .8, p); if (near && Math.hypot(near.x - p.x, near.z - p.z) < 14) x.shake(.7); this.split(f); return false; });
    for (let n = 0; n < 14 && this.queue.length; n++) this.smash(this.queue.shift());
    this.bits = this.bits.filter((b) => { b.left -= dt; if (b.left > 0) return true; b.sink += dt * (.5 - b.left * .8); if (b.left > -3.2) return true; b.g.removeFromParent(); if (!b.keep) b.g.traverse((m) => m.geometry?.dispose()); return false; });
    for (const b of this.bits) {
      const p = b.g.position, w = W(p.x, p.z), y = w - b.sink, wet = p.y < y + .25 && w > -50; let run = .5; for (let n = 0; n < WAVES.length; n++) { const f = frontAt(s, n) - (p.x * dx + p.z * dz); if (f > -1 && f < 12) run = 6.5 + n; }
      const r0 = Math.hypot(b.at[0] - p.x, b.at[1] - p.z), home = run < 1 && r0 > 3 ? Math.min(4.2, r0 * .2) / r0 : 0;
      if (wet) { const k = Math.min(1, dt * 2.2 * b.lag); b.v.x += ((b.at[0] - p.x) * home + dx * run + Math.sin(s * .3 + b.ph) * .5 - b.v.x) * k; b.v.z += ((b.at[1] - p.z) * home + dz * run + Math.cos(s * .27 + b.ph) * .5 - b.v.z) * k; b.v.y += ((y - p.y) * 5 - b.v.y) * Math.min(1, dt * 6); b.spin.multiplyScalar(1 - Math.min(1, dt * 1.8)); q.setFromAxisAngle(UP, b.ph + s * b.turn).multiply(b.flat); b.g.quaternion.slerp(q, Math.min(1, dt * 1.3 * b.lag)); }
      else { b.v.y -= 15 * dt; const f = ground(p.x, p.z) + b.sink + .05; if (p.y + b.v.y * dt < f) { p.y = f; b.v.set(b.v.x * .8, 0, b.v.z * .8); b.spin.multiplyScalar(.85); } }
      p.addScaledVector(b.v, dt); const h = Math.hypot(p.x, p.z); if (h > 46) { p.x *= 46 / h; p.z *= 46 / h; b.v.x *= .4; b.v.z *= .4; } b.g.rotateX(b.spin.x * dt); b.g.rotateY(b.spin.y * dt); b.g.rotateZ(b.spin.z * dt); this.show.veil(b.g, x.cam); if (near) { const nx = p.x - near.x, nz = p.z - near.z, n = Math.hypot(nx, nz); if (n < 1.6 && Math.abs(p.y - near.y) < 1.6) { b.v.x += nx / (n || 1) * dt * 9; b.v.z += nz / (n || 1) * dt * 9; } }
    }
  }
}
