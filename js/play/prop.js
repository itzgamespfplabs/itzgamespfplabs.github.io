import * as THREE from '../../lib/three.module.js';
import { ground } from './world.js';
import { R } from './body.js';

const ray = new THREE.Raycaster(), V = THREE.Vector3;
export class Disguise {
  constructor(scene, list, calm) { this.scene = scene; this.calm = calm; this.list = list; this.links = new Map(); this.worn = new Map(); this.made = new Map(); this.puffs = []; this.glow = new THREE.Group(); this.glow.visible = false; scene.add(this.glow); this.ink = new THREE.MeshBasicMaterial({ color: 0x2f8dff, transparent: true, opacity: .5, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }); this.lookT = 0; }
  link(i) {
    if (this.links.has(i)) return this.links.get(i); const g = this.list[i]?.geometry; if (!g) return null;
    const pos = g.attributes.position, n = (g.index || pos).count, ids = new Map(), spot = new Uint32Array(pos.count), up = []; for (let k = 0; k < pos.count; k++) { const key = Math.round(pos.getX(k) * 500) + ',' + Math.round(pos.getY(k) * 500) + ',' + Math.round(pos.getZ(k) * 500); let j = ids.get(key); if (j === undefined) { j = up.length; ids.set(key, j); up.push(j); } spot[k] = j; }
    const find = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; }, at = (k) => spot[g.index ? g.index.getX(k) : k]; for (let k = 0; k < n; k += 3) { const a = find(at(k)); up[find(at(k + 1))] = a; up[find(at(k + 2))] = a; }
    const all = new Map(), v = new V(), M = this.list[i].matrixWorld; for (let f = 0; f * 3 < n; f++) { const c = find(at(f * 3)); let q = all.get(c); if (!q) all.set(c, q = { i, faces: [], box: new THREE.Box3() }); q.faces.push(f); for (let k = 0; k < 3; k++) q.box.expandByPoint(v.fromBufferAttribute(pos, g.index ? g.index.getX(f * 3 + k) : f * 3 + k).applyMatrix4(M)); }
    const l = { n, all, of: (face) => find(at(face * 3)) }; this.links.set(i, l); return l;
  }
  cut({ i, faces }) {
    const src = this.list[i], g = src.geometry, idx = []; for (const f of faces) for (let k = 0; k < 3; k++) idx.push(g.index ? g.index.getX(f * 3 + k) : f * 3 + k); const geo = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) { const arr = new Float32Array(idx.length * a.itemSize); idx.forEach((v, k) => { for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.getComponent(v, c); }); geo.setAttribute(name, new THREE.Float32BufferAttribute(arr, a.itemSize)); }
    return { geo: geo.applyMatrix4(src.matrixWorld), mat: src.material };
  }
  foot(q) { const g = this.list[q.i].geometry, p = g.attributes.position, M = this.list[q.i].matrixWorld, v = new V(), top = q.box.min.y + Math.max(.15, (q.box.max.y - q.box.min.y) * .12), b = new THREE.Box3(); for (const f of q.faces) for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, g.index ? g.index.getX(f * 3 + k) : f * 3 + k).applyMatrix4(M); if (v.y <= top) b.expandByPoint(v); } return b; }
  piece([i, face]) {
    const l = this.link(i); if (!l || face * 3 >= l.n) return null; const id = l.of(face), key = i + ':' + id; if (this.made.has(key)) return this.made.get(key);
    const q = l.all.get(id), s = q.box.getSize(new V()), wide = Math.max(s.x, s.z), base = this.foot(q), b = base.getSize(new V()), baseWide = Math.max(b.x, b.z); let out;
    if (s.length() < .3) out = { bad: 'small' }; else if (q.faces.length > 24000 || wide > 9 || s.y < .09 || wide > 5 && s.y < wide * .2 || s.y > 2.4 && baseWide > 2.6) out = { bad: 'big' };
    else {
      const set = [q], c = base.getCenter(new V()), e = new THREE.Box3(), t = new V(), z = new V(); let count = q.faces.length;
      if (s.y > 2.6 && baseWide < 2.2 && baseWide < s.y * .6) for (let pass = 0; pass < 3; pass++) for (let m = 0; m < this.list.length; m++) for (const o of this.link(m)?.all.values() || []) {
        if (set.includes(o) || count + o.faces.length > 24000) continue; o.box.getCenter(t); o.box.getSize(z); if (Math.hypot(t.x - c.x, t.z - c.z) > 3.4 || Math.max(z.x, z.z) > 6.5 || o.box.min.y < q.box.min.y + s.y * .15) continue; e.copy(o.box).expandByScalar(.12); if (set.some((w) => w.box.intersectsBox(e))) { set.push(o); count += o.faces.length; }
      }
      const parts = set.map((o) => this.cut(o)); for (const p of parts) { p.geo.translate(-c.x, -q.box.min.y - Math.min(.06, s.y * .05), -c.z); p.geo.computeBoundingSphere(); } out = { set, parts, size: s, home: new V(c.x, q.box.min.y + Math.min(.06, s.y * .05), c.z) };
    }
    this.made.set(key, out); return out;
  }
  hide(q) { const g = this.list[q.i].geometry; if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, k) => k)); const a = g.index.array, old = []; for (const f of q.faces) for (let k = 0; k < 3; k++) { old.push(a[f * 3 + k]); a[f * 3 + k] = a[q.faces[0] * 3]; } for (let k = 0; k < 3; k++) a[q.faces[0] * 3 + k] = old[0]; g.index.needsUpdate = true; return () => { q.faces.forEach((f, n) => { for (let k = 0; k < 3; k++) a[f * 3 + k] = old[n * 3 + k]; }); g.index.needsUpdate = true; }; }
  loot() {
    const out = [], used = new Set(); for (let i = 0; i < this.list.length; i++) for (const q of this.link(i)?.all.values() || []) { const s = q.box.getSize(new V()), wide = Math.max(s.x, s.z), c = q.box.getCenter(new V()), low = q.box.min.y - ground(c.x, c.z); if (used.has(q) || s.length() < .25 || s.length() > 46 || wide > 24 || q.faces.length > 16000 || low < .6 && s.y < wide * .14 || wide > 16 && s.y > 9) continue; let set = [q]; if (s.y > 2.6) { const p = this.piece([i, q.faces[0]]); if (p?.set) set = p.set; } if (set.some((o) => used.has(o))) continue; set.forEach((o) => used.add(o)); out.push({ set, c, size: s.length() }); } return out;
  }
  lump(set, c) {
    const by = new Map(); for (const o of set) { const p = this.cut(o); p.geo.translate(-c.x, -c.y, -c.z); if (!by.has(p.mat)) by.set(p.mat, []); by.get(p.mat).push(p.geo); } const g = new THREE.Group();
    for (const [mat, list] of by) { let geo = list[0]; if (list.length > 1) { geo = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(list[0].attributes)) { if (!list.every((q) => q.attributes[name])) continue; const arr = new Float32Array(list.reduce((n, q) => n + q.attributes[name].array.length, 0)); let at = 0; for (const q of list) { arr.set(q.attributes[name].array, at); at += q.attributes[name].array.length; } geo.setAttribute(name, new THREE.Float32BufferAttribute(arr, a.itemSize)); } } g.add(new THREE.Mesh(geo, mat)); } return g;
  }
  aim(cam, far, from = null) {
    ray.setFromCamera({ x: 0, y: 0 }, cam); ray.far = far + 9; const hit = ray.intersectObjects(this.list, false).find((h) => !from || h.point.distanceTo(from) < far); if (!hit) return null;
    const i = this.list.indexOf(hit.object), n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); return { as: [i, hit.faceIndex], point: hit.point, floor: Math.abs(n.y) > .5 && Math.abs(hit.point.y - ground(hit.point.x, hit.point.z)) < .2 };
  }
  pick(cam, from) { const hit = this.aim(cam, 26, from); if (!hit) return { why: 'Look at a tree, a branch or a rock.' }; if (hit.floor) return { why: 'You cannot be the ground. Look at a tree, a branch or a rock.' }; const p = this.piece(hit.as); return !p || p.bad ? { why: p?.bad === 'small' ? 'That is too small to hide as.' : 'You cannot be a wall or the floor. Look at a tree, a branch or a rock.' } : { as: hit.as }; }
  puff(at) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7, depthWrite: false })); m.position.copy(at); m.userData.t = 0; this.scene.add(m); this.puffs.push(m); }
  crowded(people, mine, p, space) { for (const o of people.values()) if (o.id !== mine && o.as && !o.out && !o.hot && o.s && Math.hypot(o.s.p.x - p.x, o.s.p.y - p.y, o.s.p.z - p.z) < space) return true; return false; }
  select(on, now, cam, from, tight) {
    if (!on) { this.glow.visible = false; this.held = null; this.lookT = 0; return; } this.ink.color.setHex(tight ? 0xff3434 : 0x2f8dff); this.ink.opacity = (this.calm.matches ? .45 : .4 + .12 * Math.sin(now / 170)); if (now < this.lookT) return; this.lookT = now + 130;
    const r = this.pick(cam, from), p = r.as ? this.piece(r.as) : null; if (p === this.held) return; this.held = p; this.glow.clear(); this.glow.visible = !!p; if (!p) return; for (const q of p.parts) { const m = new THREE.Mesh(q.geo, this.ink); m.renderOrder = 3; this.glow.add(m); } this.glow.position.copy(p.home);
  }
  strike(cam, from) { ray.setFromCamera({ x: 0, y: 0 }, cam); ray.far = 14; const all = [...this.worn.values()].filter((w) => w.mesh.visible && !w.own), hit = ray.intersectObjects(all.map((w) => w.mesh), true).find((h) => h.point.distanceTo(from) < 3.4); return hit ? all.find((w) => w.mesh === hit.object.parent).id : 0; }
  update(dt, people, mine, me, on, see) {
    for (const [id, w] of this.worn) { const o = people.get(id); if (!on || !o?.as || o.out || o.hot || w.key !== o.as.join()) { this.puff(w.mesh.position.clone().setY(w.mesh.position.y + .5)); w.mesh.removeFromParent(); if (w.own) w.mesh.children.forEach((m) => m.material.dispose()); this.worn.delete(id); } }
    if (on) for (const o of people.values()) {
      const s = o.id === mine ? me : o.s; if (!o.as || o.out || o.hot || !s) continue; let w = this.worn.get(o.id);
      if (!w) { const p = this.piece(o.as); if (!p || p.bad) continue; const own = o.id === mine, mesh = new THREE.Group(); for (const q of p.parts) { const mat = own ? q.mat.clone() : q.mat; if (own) { mat.transparent = true; mat.opacity = .45; } const m = new THREE.Mesh(q.geo, mat); m.castShadow = m.receiveShadow = true; mesh.add(m); } w = { id: o.id, mesh, key: o.as.join(), own, yaw: s.yaw, pop: 0 }; w.from = s.yaw; this.scene.add(mesh); this.worn.set(o.id, w); this.puff(new V(s.p.x, s.p.y + .3, s.p.z)); }
      w.mesh.position.set(s.p.x, s.p.y - R, s.p.z); if (Math.hypot(s.v.x, s.v.z) > .6) w.yaw += Math.atan2(Math.sin(s.yaw - w.yaw), Math.cos(s.yaw - w.yaw)) * Math.min(1, dt * 8); w.mesh.rotation.y = w.yaw - w.from; w.pop = Math.min(1, w.pop + dt * 4); const k = 1 - (1 - w.pop) ** 3; w.mesh.scale.set(k, k * (1 + .12 * Math.sin(w.pop * 3.14)), k);
    }
    this.puffs = this.puffs.filter((m) => { const t = m.userData.t += dt * 2.6; m.scale.setScalar(.5 + t * 1.4); m.material.opacity = .7 * (1 - t); if (t < 1) return true; m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); return false; });
  }
  has(id) { return this.worn.has(id); }
}
