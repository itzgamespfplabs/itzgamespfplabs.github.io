import * as THREE from '../../lib/three.module.js';
import { ground } from './world.js';
import { halo } from './bandit.js';

const { sin, cos, PI, min, max, random, exp, hypot } = Math;
const clamp = (x, a, b) => max(a, min(b, x)), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const SIZE = .21, FIT = .74;
const fuseLine = new THREE.CatmullRomCurve3([[0, .22, 0], [.02, .3, 0], [.08, .37, .02], [.16, .37, .05], [.2, .31, .06], [.25, .29, .03], [.31, .34, 0]].map((p) => new THREE.Vector3(...p)));
const STEPS = 30, SIDES = 6;
const shape = {
  ball: new THREE.SphereGeometry(SIZE, 28, 20),
  cap: new THREE.CylinderGeometry(.066, .08, .065, 14),
  rim: new THREE.TorusGeometry(.068, .012, 7, 18),
  rope: new THREE.TubeGeometry(fuseLine, STEPS, .0165, SIDES),
  panel: new THREE.CircleGeometry(.128, 28),
  bezel: new THREE.RingGeometry(.12, .144, 28),
  star: new THREE.BoxGeometry(1, 1, 1),
  shell: new THREE.SphereGeometry(1, 20, 14),
  ring: new THREE.RingGeometry(.8, 1, 48),
};
const rope = (() => {
  const c = document.createElement('canvas'); c.width = 32; c.height = 8; const x = c.getContext('2d');
  x.fillStyle = '#e2c791'; x.fillRect(0, 0, 32, 8); x.fillStyle = '#9b7747'; for (let i = 0; i < 4; i++) x.fillRect(i * 8, 0, 3, 8);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
})();

class Bomb {
  constructor(scene) {
    const g = this.root = new THREE.Group(), body = this.body = new THREE.Group(), M = (o) => new THREE.MeshPhongMaterial(o);
    this.skin = M({ color: 0x23242e, specular: 0x9aa4c4, shininess: 70 });
    const steel = M({ color: 0x8f98a8, specular: 0xffffff, shininess: 60 }), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
    add(shape.ball, this.skin); add(shape.cap, steel, 0, .215); add(shape.rim, steel, 0, .243).rotation.x = PI / 2;
    this.rope = add(shape.rope.clone(), new THREE.MeshLambertMaterial({ map: rope })); this.whole = shape.rope.index.count;
    const c = this.canvas = document.createElement('canvas'); c.width = c.height = 128;
    this.screen = new THREE.CanvasTexture(c); this.screen.colorSpace = THREE.SRGBColorSpace;
    add(shape.panel, new THREE.MeshBasicMaterial({ map: this.screen, fog: false }), 0, -.005, SIZE * .92 + .012); add(shape.bezel, steel, 0, -.005, SIZE * .92 + .014);
    this.spark = new THREE.Group(); body.add(this.spark);
    this.heart = halo(0xfff3c0, .17, 1); this.flare = halo(0xff8a1e, .42, .8); this.spark.add(this.heart, this.flare);
    this.aura = halo(0xff2a12, 1.25, 0); g.add(this.aura);
    g.add(body); scene.add(g); this.vel = new THREE.Vector3(); this.lean = new THREE.Vector3(); this.leanV = new THREE.Vector3(); this.sq = this.sqv = 0; this.text = '';
  }
  show(text, hot) {
    if (text === this.text) return; this.text = text;
    const x = this.canvas.getContext('2d'); x.fillStyle = hot ? '#4d0906' : '#190706'; x.fillRect(0, 0, 128, 128);
    x.font = `${text.length > 1 ? 74 : 88}px Minecraft, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = hot ? '#fff0b0' : '#ff4b32'; x.fillText(text, 66, 70);
    this.screen.needsUpdate = true;
  }
  free() { this.root.removeFromParent(); this.rope.geometry.dispose(); this.screen.dispose(); this.root.traverse((o) => { if (o.material && o.material.map !== rope) o.material.dispose?.(); }); }
}

export class Bombs {
  constructor(scene, calm) {
    this.scene = scene; this.calm = calm; this.held = new Map(); this.bits = []; this.puffs = []; this.waves = []; this.left = 0; this.beat = 0;
    this.mesh = new THREE.InstancedMesh(shape.star, new THREE.MeshBasicMaterial({ fog: false }), 260); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(this.mesh);
    this.pool = Array.from({ length: 44 }, () => { const s = halo(0xffffff, 1, 0); s.visible = false; scene.add(s); return s; });
    this.shells = Array.from({ length: 2 }, () => {
      const m = (geo, color) => { const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending })); q.visible = false; scene.add(q); return q; };
      return { ball: m(shape.shell, 0xffd27a), ring: m(shape.ring, 0xffb347) };
    });
    this.o = new THREE.Object3D(); this.q = new THREE.Vector3();
  }
  bit(p, v, size, color, life, o = {}) { if (this.bits.length < 260) this.bits.push({ p: p.clone(), v, size, color: new THREE.Color(color), life, age: 0, spin: random() * 9, g: 14, drag: .6, ...o }); }
  puff(p, v, from, to, color, life, o = {}) { const s = this.pool.pop(); if (!s) return; s.material.color.set(color); s.material.blending = o.smoke ? THREE.NormalBlending : THREE.AdditiveBlending; s.material.needsUpdate = true; s.position.copy(p); s.visible = true; s.material.opacity = 0; this.puffs.push({ s, v, from, to, life, age: -(o.wait || 0), top: o.top ?? 1 }); }
  burst(p, n, speed, colors, size, life, o) { for (let i = 0; i < n; i++) { const a = random() * PI * 2, u = random() * 1.5 - .4, r = Math.sqrt(max(0, 1 - u * u)), s = speed * (.45 + random() * .75); this.bit(p, new THREE.Vector3(cos(a) * r * s, u * s + speed * .25, sin(a) * r * s), size * (.6 + random() * .8), colors[Math.floor(random() * colors.length)], life * (.6 + random() * .6), o); } }
  pass(from, to, start) {
    const b = this.held.get(from) || new Bomb(this.scene); this.held.delete(from); this.held.get(to)?.free();
    if (!b.root.parent || !b.at) b.root.position.copy(start).y += .6;
    b.at = b.root.position.clone(); b.state = 'fly'; b.age = 0; b.since = 0; this.held.set(to, b); this.burst(b.at, 10, 2.4, [0xffe08a, 0xff9d2e], .035, .4);
  }
  boom(p, seen) {
    const at = p.clone(); at.y += .5; const k = this.calm.matches ? .5 : 1;
    this.burst(at, 46 * k, 10, [0xfff0b0, 0xffb02e, 0xff6a1f, 0xff3b1a], .085, .9); this.burst(at, 22 * k, 8, [0x2a2a33, 0x4a4652, 0x17171d], .13, 1.7, { bounce: true, g: 20 });
    for (let i = 0; i < 9 * k; i++) { const a = random() * PI * 2, r = random() * .7; this.puff(this.q.set(at.x + cos(a) * r, at.y + random() * .9 - .2, at.z + sin(a) * r), new THREE.Vector3(cos(a) * 2.4, 1.4 + random() * 2, sin(a) * 2.4), 1.1, 3.3, [0xffe9a0, 0xffa733, 0xff5a1c][i % 3], .42 + random() * .25); }
    for (let i = 0; i < 12 * k; i++) { const a = random() * PI * 2, r = .4 + random() * .7; this.puff(this.q.set(at.x + cos(a) * r, at.y + random() * .7, at.z + sin(a) * r), new THREE.Vector3(cos(a) * 1.1, .9 + random() * 1.3, sin(a) * 1.1), .9, 2.9, [0x4b4852, 0x67636d, 0x35333b][i % 3], 1.5 + random(), { smoke: true, wait: .1 + random() * .15, top: .6 }); }
    const w = this.shells.pop(); if (w) { const y = ground(p.x, p.z); w.ball.position.copy(at); w.ring.position.set(p.x, Math.abs(p.y - y) < 1.5 ? y + .12 : p.y, p.z); w.ring.rotation.x = -PI / 2; w.ball.visible = w.ring.visible = true; this.waves.push({ w, age: 0 }); }
  }
  party(p) { const at = p.clone(); at.y += .9; this.burst(at, 90, 6.5, [0xffc93c, 0xff5d73, 0x55d6ff, 0x7dff8a, 0xc58bff, 0xffffff], .075, 3, { g: 5.5, drag: 2.2, flat: true, bounce: true }); }
  clear() {
    for (const b of this.held.values()) b.free(); this.held.clear(); this.bits.length = 0; this.mesh.count = 0;
    for (const f of this.puffs) { f.s.visible = false; this.pool.push(f.s); } this.puffs.length = 0; for (const { w } of this.waves) { w.ball.visible = w.ring.visible = false; this.shells.push(w); } this.waves.length = 0;
  }
  update(dt, people, on, left, whole, cam, land) {
    for (const [id, b] of this.held) { const o = people.get(id); if (on && o?.hot) b.since = 0; else if (!on || !o || (b.since += dt) > .5) { b.free(); this.held.delete(id); } }
    if (on) for (const o of people.values()) if (o.hot && !this.held.has(o.id) && o.bandit.root.visible) { const b = new Bomb(this.scene); b.state = 'drop'; b.age = b.since = 0; b.at = o.bandit.root.position.clone(); b.at.y += 7; this.held.set(o.id, b); }
    const secs = left / 1000, near = 1 - clamp(secs / whole, 0, 1), rate = secs > 10 ? 1 : secs > 5 ? 2 : secs > 2 ? 4 : 8;
    this.beat = secs > whole ? 0 : exp(-((((whole - secs) * rate) % 1 + 1) % 1) * 5);
    for (const [id, b] of this.held) {
      const who = people.get(id).bandit, h = who.root.position, g = b.root, was = this.q.copy(g.position).clone(); b.age += dt;
      const goal = who.bombSpot(new THREE.Vector3()); if (b.slot !== who.bombIn) { if (b.slot !== undefined && b.state === 'sit') { b.gap = g.position.clone().sub(goal); b.hop = 1; } b.slot = who.bombIn; }
      if (b.state === 'drop') { const u = min(1, b.age / .62); g.position.copy(goal).y += 7 * (1 - u * u); b.body.rotation.x = (1 - u) * 5; if (u === 1) { b.state = 'sit'; b.sqv = -3.4; who.sqv -= 3; this.burst(g.position, 14, 3, [0xffe08a, 0xffffff], .04, .45); land?.(id, h); } }
      else if (b.state === 'fly') { const u = min(1, b.age / .3), k = smooth(u); g.position.lerpVectors(b.at, goal, k); g.position.y += 1.05 * sin(PI * u); b.body.rotation.x = -PI * 2 * k; if (u === 1) { b.state = 'sit'; b.sqv = -3; who.sqv -= 2; this.burst(g.position, 12, 2.6, [0xffe08a, 0xff9d2e], .04, .4); } }
      else { g.position.copy(goal); b.body.rotation.x = 0; if (b.gap) { b.hop = max(0, b.hop - dt / .22); g.position.addScaledVector(b.gap, smooth(b.hop)).y += .3 * sin(PI * b.hop); if (!b.hop) b.gap = null; } }
      if (dt > 0 && b.state === 'sit') { const vx = clamp((g.position.x - was.x) / dt, -14, 14), vz = clamp((g.position.z - was.z) / dt, -14, 14); b.vel.lerp(this.q.set(vx, 0, vz), 1 - exp(-10 * dt)); }
      for (let r = min(dt, .05); r > 0; r -= 1 / 120) { const s = min(r, 1 / 120); b.sqv += (-260 * b.sq - 13 * b.sqv) * s; b.sq = clamp(b.sq + b.sqv * s, -.35, .35); for (const a of ['x', 'z']) { b.leanV[a] += ((-b.vel[a] * .024 - b.lean[a]) * 110 - 9 * b.leanV[a]) * s; b.lean[a] += b.leanV[a] * s; } }
      const swell = FIT * (1 + this.beat * (.05 + .13 * near)), shiver = secs < 3 && !this.calm.matches ? .008 : 0; b.body.scale.set(swell * (1 - b.sq * .5), swell * (1 + b.sq), swell * (1 - b.sq * .5));
      g.position.x += (random() - .5) * shiver; g.position.z += (random() - .5) * shiver;
      const dx = cam.position.x - g.position.x, dz = cam.position.z - g.position.z; g.rotation.y = Math.atan2(dx, dz); b.body.rotation.z = clamp(-(b.lean.x * cos(g.rotation.y) - b.lean.z * sin(g.rotation.y)) * 1.3, -.5, .5);
      b.skin.emissive.setRGB(this.beat * (.25 + .75 * near), this.beat * .05, 0); b.aura.material.opacity = this.beat * (.12 + .5 * near);
      const u = 1 - .86 * near, n = max(1, Math.round(STEPS * u)); b.rope.geometry.setDrawRange(0, min(b.whole, n * SIDES * 6)); fuseLine.getPoint(n / STEPS, b.spark.position);
      const f = .75 + random() * .5; b.heart.scale.setScalar(.15 * f); b.flare.scale.setScalar(.4 * f); b.show(String(clamp(Math.ceil(secs), 0, Math.ceil(whole))), secs <= 5);
      if (random() < dt * (this.calm.matches ? 8 : 34)) { b.spark.getWorldPosition(this.q); this.bit(this.q, new THREE.Vector3((random() - .5) * 2.2, .6 + random() * 1.8, (random() - .5) * 2.2), .022 + random() * .02, random() < .5 ? 0xffe9a0 : 0xff9d2e, .32, { g: 9 }); }
    }
    let n = 0;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]; b.age += dt; if (b.age >= b.life) { this.bits.splice(i, 1); continue; }
      b.v.multiplyScalar(exp(-b.drag * dt)); b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt);
      if (b.bounce) { const y = ground(b.p.x, b.p.z) + b.size * .5; if (b.p.y < y) { b.p.y = y; b.v.y = Math.abs(b.v.y) * .35; b.v.x *= .6; b.v.z *= .6; b.spin *= .7; } }
      const s = b.size * min(1, (b.life - b.age) / (b.life * .35)); this.o.position.copy(b.p); this.o.rotation.set(b.age * b.spin, b.age * b.spin * .7, 0); this.o.scale.set(s, s, b.flat ? s * .15 : s); this.o.updateMatrix(); this.mesh.setMatrixAt(n, this.o.matrix); this.mesh.setColorAt(n++, b.color);
    }
    this.mesh.count = n; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
    for (let i = this.puffs.length - 1; i >= 0; i--) { const f = this.puffs[i]; f.age += dt; if (f.age < 0) continue; const u = f.age / f.life; if (u >= 1) { f.s.visible = false; this.pool.push(f.s); this.puffs.splice(i, 1); continue; } f.v.multiplyScalar(exp(-2 * dt)); f.s.position.addScaledVector(f.v, dt); f.s.scale.setScalar(f.from + (f.to - f.from) * (1 - (1 - u) ** 3)); f.s.material.opacity = f.top * min(1, u * 12) * (1 - u) ** 1.4; }
    for (let i = this.waves.length - 1; i >= 0; i--) { const k = this.waves[i]; k.age += dt; const u = k.age / .55; if (u >= 1) { k.w.ball.visible = k.w.ring.visible = false; this.shells.push(k.w); this.waves.splice(i, 1); continue; } const e = 1 - (1 - u) ** 3; k.w.ball.scale.setScalar(.3 + 2.3 * e); k.w.ball.material.opacity = .75 * (1 - u) ** 2; k.w.ring.scale.setScalar(.4 + 6.4 * e); k.w.ring.material.opacity = .8 * (1 - u); }
  }
}
