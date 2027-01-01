import * as THREE from '../../lib/three.module.js';
import { Bandit } from './bandit.js';
import { ground, clear } from './world.js';
import { R } from './body.js';
import { REST_POSE, clonePose } from '../engine.js';
import { animOf, sample as animate } from '../anims.js';
import { POSES } from '../poses.js';

export const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, span = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const arm = (t, d, palm, p, f = 1) => ({ t, h: [0, 0, 0], d: [d, palm], p, f, i: f, th: f });
const P = (torso, head, L, Rt) => ({ torso, head, y: 0, L, R: Rt }), loose = () => clonePose(REST_POSE).L;
const CARRY = P([0, 0, 0], [0, 0, 0], loose(), arm([-.2, .16, .3], [-.05, .75, .65], [1, 0, 0], [-.7, -1, -.2]));
export const WIND = P([-16, 8, 0], [10, -6, 0], arm([.02, .72, .06], [0, .9, -.45], [-1, 0, 0], [1, .2, .3]), arm([-.12, .78, .02], [0, .85, -.55], [1, 0, 0], [-1, .2, .3])), SLAM = P([34, 0, 0], [-16, 0, 0], arm([.07, .0, .52], [0, -.8, .6], [-1, 0, 0], [1, .2, 0]), arm([-.06, -.04, .6], [0, -.8, .6], [1, 0, 0], [-1, .2, 0]));
export const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : typeof a === 'number' ? a + ((b ?? a) - a) * k : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map((n) => [n, n in (b || {}) ? mix(a[n], b[n], k) : a[n]])) : a;
const models = {};
export const loadHammer = (w = 'ban') => models[w] ||= import('../../lib/GLTFLoader.js').then((m) => new m.GLTFLoader().loadAsync(`models/${w}-hammer.glb`)).then((g) => { let mesh; g.scene.traverse((o) => { if (o.isMesh) mesh = o; }); mesh.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); mesh.castShadow = true; return mesh; }).catch(() => { models[w] = null; return null; });
function prop(w) { const g = new THREE.Group(); loadHammer(w).then((m) => { if (!m) return; const o = m.clone(); o.position.y = .62; g.add(o); }); return g; }
export class BanShow {
  constructor(scene, { word, by, who, at, start, ms, sound, shake }) {
    Object.assign(this, { scene, by, who, start, ms, sound, shake, t: 0, done: new Set() }); this.stage = new THREE.Group(); scene.add(this.stage);
    const y0 = ground(at[0], at[2]), flat = (a) => { let bad = 0; for (let d = .8; d <= 4.4; d += .6) { const x = at[0] + Math.sin(a) * d, z = at[2] + Math.cos(a) * d, g = ground(x, z); bad += Math.abs(g - y0) * 2 + (clear(x, g + .8, z, .4) ? 0 : 2); const cx = at[0] + Math.sin(a + 1.15) * d, cz = at[2] + Math.cos(a + 1.15) * d; bad += clear(cx, ground(cx, cz) + 1.2, cz, .3) ? 0 : 1; } return bad; };
    this.angle = Array.from({ length: 16 }, (_, i) => i / 16 * Math.PI * 2).map((a) => [flat(a), a]).sort((p, q) => p[0] - q[0])[0][1]; this.at = new THREE.Vector3(at[0], y0 + R, at[2]);
    this.boss = new Bandit(by.look); this.bad = new Bandit(who.look); this.stage.add(this.boss.root, this.bad.root); this.boss.shade.visible = this.bad.shade.visible = false; this.hammer = prop(word);
    this.boss.ready.then((g) => { this.gap = 1 / g.root.scale.x; this.hammer.scale.setScalar(this.gap * .8); g.grip.R.add(this.hammer); }); this.stage.visible = false;
    const dust = new THREE.MeshBasicMaterial({ color: 0xe9dfc8, transparent: true, opacity: 0, depthWrite: false }); this.puffs = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 0), dust); m.userData = { a: i / 22 * 6.283, s: .7 + Math.random() * .8 }; this.stage.add(m); return m; }); this.dust = dust;
  }
  once(k, f) { if (!this.done.has(k)) { this.done.add(k); f(); } }
  smirk() { const g = this.boss.rig; if (this.boss.gl) g.express({ m: .12, s: 0, b: 0, x: .55, y: -.25, c: 0 }); else g.setFace('smug').catch(() => {}); }
  update(now, cam, veil) {
    const t = this.t = (now - this.start) / 1000, end = this.ms / 1000; if (t > end) return false; veil(t < .35 ? t / .35 : t < .8 ? 1 - (t - .35) / .45 : t > end - .45 ? (t - end + .45) / .45 : 0);
    this.stage.visible = t > .35 && t < end - .05; const a = this.angle, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), walk = span(t, .5, 2.35), far = 4.3 - 3.05 * walk, B = this.boss.root, V = this.bad.root;
    B.position.copy(this.at).addScaledVector(dir, far); B.position.y = ground(B.position.x, B.position.z) + R; const turn = ease(span(t, 4.75, 5.2)), face = a + Math.PI, look = a + 1.15; B.rotation.y = face + ((look - face + Math.PI * 3) % (Math.PI * 2) - Math.PI) * turn; V.position.copy(this.at); V.rotation.y = a;
    const rig = this.boss.rig, foe = this.bad.rig;
    if (rig.b) {
      let p; if (walk < 1) { const m = animate(animOf('run'), t * 1.35 % 1, REST_POSE, { yaw: 0, pitch: 0, dist: 1, x: 0, y: 0 }).pose; p = mix(CARRY, { ...CARRY, L: { ...CARRY.L, t: m.L.t }, torso: [5, m.torso[1] * .5, m.torso[2]] }, 1); p.y = Math.abs(Math.sin(t * 8.5)) * .035; }
      else if (t < 2.95) p = mix(CARRY, WIND, ease(span(t, 2.35, 2.85))); else if (t < 3.14) p = mix(WIND, SLAM, span(t, 2.97, 3.1) ** 2); else if (t < 4.7) p = mix(SLAM, CARRY, ease(span(t, 3.95, 4.55))); else { const up = clonePose(POSES.find((q) => q.id === 'thumbsup')); const thumb = { ...up.R, t: [-up.R.t[0], up.R.t[1], up.R.t[2]], p: [-up.R.p[0], up.R.p[1], up.R.p[2]], d: up.R.d.map((v) => [-v[0], v[1], v[2]]), f: 1, i: 1, th: 0 }; p = mix(CARRY, { ...CARRY, L: thumb, torso: [0, -6, 0], head: [0, 4 + Math.sin(t * 5) * 2, 7] }, ease(span(t, 4.8, 5.25))); p.L = mix({ ...thumb, t: CARRY.L.t }, thumb, ease(span(t, 4.8, 5.25))); }
      rig.applyPose(p);
    }
    if (foe.b) { const q = clonePose(REST_POSE), fear = t > 1.2 && t < 3.06 ? 1 : 0; q.head = [fear * -10, Math.sin(t * 34) * 2.5 * fear, 0]; q.torso = [-6 * fear, 0, Math.sin(t * 40) * fear]; if (t > 2.3 && t < 3.06) for (const [k, x] of [['L', 1], ['R', -1]]) q[k] = arm([x * .18, .58, .26], [-x * .2, .9, .2], [0, 0, 1], [x, -.3, 0], .1); foe.applyPose(q); }
    const hit = span(t, 3.08, 3.15), gone = ease(span(t, 4.05, 4.45)), wob = t > 3.15 && t < 3.7 ? Math.sin((t - 3.15) * 30) * .05 * (1 - (t - 3.15) / .55) : 0, s = this.bad.gl ? .45 : .45; V.scale.set((1 + .75 * hit) * (1 - gone) + .001, 1 - .92 * hit + wob, (1 + .75 * hit) * (1 - gone) + .001); V.position.y = this.at.y - s * .92 * hit; V.visible = gone < .99;
    if (t > 2.93) this.once('whoosh', () => this.sound('whoosh', .9)); if (t > 3.08) this.once('slam', () => { this.shake(1.5); this.sound('slam', 1); }); if (t > 4.1) this.once('pop', () => this.sound('poof', .8)); if (t > 4.7) this.once('smirk', () => { this.smirk(); this.sound('win', .55); });
    const k = t < 4.05 ? span(t, 3.08, 3.9) : span(t, 4.08, 4.8); this.dust.opacity = k > 0 && k < 1 ? .85 * (1 - k) : 0; for (const m of this.puffs) { const { a: w, s: z } = m.userData, r = t < 4.05 ? .4 + 1.9 * Math.sqrt(k) * z : .15 + .9 * Math.sqrt(k) * z; m.position.copy(this.at).add(new THREE.Vector3(Math.cos(w) * r, -R + .12 + (t < 4.05 ? .5 : 1.3) * k * z, Math.sin(w) * r)); m.scale.setScalar(z * (1 - k * .5)); m.visible = this.dust.opacity > 0; }
    const mid = this.at.clone().addScaledVector(dir, 1.1 + .6 * (1 - walk)), close = ease(span(t, 4.65, 5.25)), eye = mid.clone().addScaledVector(side, 4.6 - .9 * walk).addScaledVector(dir, .9 + .5 * walk); eye.y = this.at.y + 1.05 - .25 * walk; const hero = B.position.clone().add(new THREE.Vector3(Math.sin(look) * 1.75, .42, Math.cos(look) * 1.75)), aim = mid.clone(); aim.y = this.at.y + .2; const star = B.position.clone().add(new THREE.Vector3(0, .24, 0));
    eye.lerp(hero, close); aim.lerp(star, close); eye.y = Math.max(eye.y, ground(eye.x, eye.z) + .3); if (t > 3.08 && t < 3.5) { const q = (3.5 - t) * .28; eye.x += (Math.random() - .5) * q; eye.y += (Math.random() - .5) * q; } cam.position.copy(eye); cam.lookAt(aim); return true;
  }
  end() { this.stage.removeFromParent(); this.hammer.removeFromParent(); this.boss.free?.(); this.bad.free?.(); }
}
