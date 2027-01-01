import * as THREE from '../../lib/three.module.js';
import { rng } from './world.js';
import { Bandit } from './bandit.js';
import { clonePose, REST_POSE } from '../engine.js';

const FUR = [[0xff8a2c, 0xe8641c, 0xffb14d, 0xd9532a, 0xffa03a, 0xc96b4a], [0x3f9cff, 0x2563d8, 0x6cc4ff, 0x2f7fb8, 0x5a7cff, 0x39b5d6]];
const HATS = [['XOrangeTopHat', 'ORANGE_POMPOM_HAT', 'BASEBALL_CAP', 'HatBaseballFlames', 'PARTY_HAT'], ['XBlueTopHat', 'BLUE_POMPOM_HAT', 'XBlueHighTopHat', 'XBaseballCap2', 'XChillyPomPomHat']];
const MORE = ['PropellerCap', 'ROCKIN_MOHAWK', 'HatBaseballBackward_LHAEP', 'CHEFS_HAT', 'COWBOY_HAT', 'CLOWN_CAP', 'FLOWER_CROWN', 'WizardHat_LHADR', 'SWEATBAND', 'XLampShadeHat', 'UNICORN_CROWN', null];
const FACES = ['SunGlasses', null, 'HEART_GLASSES', 'X3DGlasses', null, 'XBigStarGlasses', 'EyeGlassNerd_LFADC', 'ROUND_SUNGLASSES', null], BODIES = ['XBaseballJersey1', null, 'XBaseballJersey2', 'XBeachBallersJersey', null, 'XBaseballJersey3', 'UglySweater', 'XBaseballJersey4'], NECKS = ['BASIC_SCARF', null, 'BOWTIE', null, 'NECK_SCARF'], HANDS = [null, 'XGiantFoamHand', null, 'XStarBalloon', 'FINGER_FLAG_RIGHT', null, 'PartyHorn_LMABS__RIGHT'];
const { sin, cos, abs, max, min, PI } = Math, ease = (k) => k * k * (3 - 2 * k);
const MOVES = {
  sit(p, a) { p.y = .012 * sin(a * 2); p.torso = [3, 0, 2 * sin(a * .7)]; p.L.t = [.2, -.2 + .01 * sin(a * 2), .3]; p.R.t = [-.2, -.2, .3]; },
  lean(p, a) { p.torso = [16, 0, 0]; p.head = [-12, 0, 0]; const j = .02 * sin(a * 22); p.L.t = [.09, .14 + j, .34]; p.R.t = [-.09, .14 - j, .34]; },
  clap(p, a) { const o = abs(sin(a * 8.5)); p.y = .05 * o; p.torso = [4, 0, 4 * sin(a * 4)]; p.L.t = [.05 + .17 * o, .16, .4]; p.R.t = [-.05 - .17 * o, .16, .4]; for (const s of ['L', 'R']) p[s].d = [[0, .5, 1], [s === 'L' ? -1 : 1, 0, 0]]; return .05; },
  jump(p, a) { const u = abs(sin(a * 5.2)); p.y = .03; p.torso = [-4, 0, 7 * sin(a * 5.2)]; p.head = [-12, 0, 0]; p.L.t = [.24 + .1 * sin(a * 10), .5 + .1 * u, .12]; p.R.t = [-.24 + .1 * sin(a * 10), .5 + .1 * u, .12]; for (const s of ['L', 'R']) p[s].d = [[0, 1, .2], [s === 'L' ? -1 : 1, 0, 0]]; return .08 + .3 * u; },
  pump(p, a) { const u = .5 + .5 * sin(a * 9); p.torso = [0, 14, -5 + 7 * u]; p.R.t = [-.2, .22 + .36 * u, .24]; p.L.t = [.3, -.12, .2]; p.R.f = p.R.i = p.R.th = .95; p.R.d = [[0, 1, .2], [1, 0, 0]]; return .06 + .1 * u; },
  dance(p, a) { const b = sin(a * 6.4), u = abs(sin(a * 6.4)); p.torso = [0, 12 * sin(a * 3.2), 13 * b]; p.head = [0, 0, -9 * b]; p.L.t = [.3, .24 + .26 * b, .24]; p.R.t = [-.3, .24 - .26 * b, .24]; return .07 + .09 * u; },
  wave(p, a, f) { const u = ease(max(0, sin(f.w * PI))); p.torso = [10 - 16 * u, 0, 0]; p.L.t = [.22, -.15 + .72 * u, .3 - .16 * u]; p.R.t = [-.22, -.15 + .72 * u, .3 - .16 * u]; for (const s of ['L', 'R']) p[s].d = [[0, 1, .3], [s === 'L' ? -1 : 1, 0, 0]]; return .28 * u; },
  sad(p, a) { p.torso = [17, 0, 0]; p.head = [20, 15 * sin(a * 3.2), 0]; p.y = -.03; p.L.t = [.13, .33, .22]; p.R.t = [-.13, .33, .22]; },
  grump(p, a) { p.torso = [6, 0, 0]; p.head = [8, 14 * sin(a * 2.4), 0]; p.L.t = [-.1, .04, .32]; p.R.t = [.1, .08, .34]; }
};
const V = THREE.Vector3, ball = new V(), sphere = new THREE.Sphere(new V(), 1.1), view = new THREE.Frustum(), M = new THREE.Matrix4(), HAPPY = ['jump', 'pump', 'clap', 'jump', 'dance'], LOW = ['sad', 'grump', 'sad'];
export class Fans {
  constructor(seats, few) {
    this.group = new THREE.Group(); this.list = []; this.off = false; this.age = 0; const r = rng(Math.floor(Math.random() * 1e9)), n = [0, 0], most = few ? 6 : 16, pick = (a, i) => a[(i + Math.floor(r() * 2)) % a.length], order = seats.map((s) => [r() + s.row * .16, s]).sort((a, b) => a[0] - b[0]).map((s) => s[1]); this.todo = [];
    for (const s of order) { const team = s.team < 0 ? r() < .5 ? 0 : 1 : s.team, i = n[team]; if (i >= most || this.todo.some((q) => q.s.row === s.row && abs(q.s.z - s.z) < .7 && q.s.x * s.x > 0)) continue; n[team]++; const worn = {}, add = (k, v) => { if (v) worn[k] = v; }; add('hat', i % 2 ? pick(MORE, i + team * 5) : HATS[team][(i >> 1) % HATS[team].length]); add('face', pick(FACES, i + team * 4)); add('body', pick(BODIES, i + team * 3)); if (!worn.body) add('neck', pick(NECKS, i)); add('holdR', HANDS[(i + team * 3) % HANDS.length]); this.todo.push({ s, team, look: { c: FUR[team][Math.floor(r() * 6)], side: 'cc', face: 'classic', fur: null, eye: null, worn, makeup: {}, mo: {}, tweak: { L: {}, R: {} } }, k: .92 + r() * .2, beat: .88 + r() * .26, age: r() * 9 }); }
  }
  look(cam) { (this.eye ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }
  spawn() { const q = this.todo.shift(), b = new Bandit(q.look), f = { ...q, b, mood: 'sit', until: 0, lift: 0, acc: 0, w: 0, pose: clonePose(REST_POSE) }; b.shade.visible = false; b.root.position.set(q.s.x, q.s.y, q.s.z); b.root.rotation.y = q.s.yaw; b.root.scale.setScalar(.01); f.in = 0; b.ready.then((g) => { if (this.off) return; f.g = g; g.root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }); this.group.add(b.root); this.list.push(f); }
  set(f, mood, ms, wait = 0) { f.next = { mood, ms, at: this.age + wait }; }
  score(team, big) { for (const f of this.list) { if (f.team === team) this.set(f, HAPPY[Math.floor(Math.random() * HAPPY.length)], big ? 4.2 : 2.6, Math.random() * .35); else this.set(f, LOW[Math.floor(Math.random() * LOW.length)], big ? 3.2 : 2, .15 + Math.random() * .4); } if (big) this.ripple = { team, at: this.age + 4.4 }; }
  win(team) { this.ripple = null; for (const f of this.list) this.set(f, team < 0 ? 'clap' : f.team === team ? ['jump', 'dance', 'jump', 'pump', 'dance'][Math.floor(Math.random() * 5)] : LOW[Math.floor(Math.random() * 3)], 30, Math.random() * .3); this.party = team; }
  update(dt, cam, at, tense) {
    this.age += dt; this.wait = (this.wait || 0) - dt; if (this.todo.length && this.wait <= 0) { this.wait = .14; this.spawn(); } ball.copy(at); view.setFromProjectionMatrix(this.eye || M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const rip = this.ripple, sweep = rip ? (this.age - rip.at) * 9 - 10 : -99; if (sweep > 13) this.ripple = null;
    for (const f of this.list) {
      if (!f.g?.mesh) continue; if (f.next && this.age >= f.next.at) { f.mood = f.next.mood; f.until = this.age + f.next.ms; f.next = null; f.swap = this.party === f.team ? this.age + 2 + Math.random() * 2 : 0; } if (f.swap && this.age > f.swap) { f.mood = HAPPY[Math.floor(Math.random() * 5)]; f.swap = this.age + 2 + Math.random() * 2; }
      f.acc += dt; sphere.center.copy(f.b.root.position); const far = f.b.root.position.distanceTo(cam.position); if (!view.intersectsSphere(sphere)) { f.b.root.visible = false; continue; } f.b.root.visible = true; if (f.acc < (far > 20 ? .05 : .028)) continue; const step = min(.1, f.acc); f.acc = 0; f.age += step * f.beat; f.in = min(1, f.in + step * 3);
      let mood = this.age < f.until ? f.mood : 'sit'; f.w = 0; if (mood === 'sit') { const d = sweep - f.s.z; if (rip && d > 0 && d < 5) { mood = 'wave'; f.w = d / 5; } else if (tense === f.team) mood = 'lean'; else if (sin(f.age * .31 + f.s.z) > .93) mood = 'clap'; }
      const p = clonePose(REST_POSE), up = MOVES[mood](p, f.age * 1, f) || 0, rate = 1 - Math.exp(-step * (mood === 'sit' || mood === 'sad' ? 7 : 16)), q = f.pose, mix = (a, b) => a + (b - a) * rate; if (mood === 'sit' || mood === 'lean' || mood === 'clap') { const dx = ball.x - f.s.x, dz = ball.z - f.s.z, yaw = Math.atan2(dx, dz) - f.s.yaw; p.head[1] += max(-58, min(58, Math.atan2(sin(yaw), cos(yaw)) * 57)); }
      q.y = mix(q.y, p.y || 0); for (const k of ['torso', 'head']) q[k] = q[k].map((v, i) => mix(v, p[k][i])); for (const k of ['L', 'R']) q[k] = { ...p[k], t: q[k].t.map((v, i) => mix(v, p[k].t[i])) }; f.g.applyPose(q); f.lift = mix(f.lift, up); f.b.root.position.y = f.s.y + f.lift; f.b.root.scale.setScalar(max(.01, ease(f.in) * f.k));
    }
  }
  free() { this.off = true; this.group.removeFromParent(); for (const f of this.list) f.b.free(); this.list = []; this.todo = []; }
}
