import { Gorilla, THREE, skinTex, ROCK_RED } from './engine.js';
import { POSES as BASE } from './poses.js';
import { ANIMS as MOVES, sample as sampleBase } from './anims.js';

export const DIR = 'gilla-local/';
const tex = new Map();
const load = (n, linear = true) => {
  if (!tex.has(n)) tex.set(n, new THREE.TextureLoader().loadAsync(new URL(`../${DIR}tex/${n}.webp`, import.meta.url).href).then((t) => { t.colorSpace = linear ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }).catch((e) => { tex.delete(n); throw e; }));
  return tex.get(n);
};
const blank = () => { const c = document.createElement('canvas'); c.width = c.height = 4; return new THREE.CanvasTexture(c); };

export const SKINS = [['dragon', 'Dragon (your colour)'], ['reaper', 'Reaper'], ['void', 'Void walker'], ['gold', 'VIP gold']];
export const TAGGERS = [['lava', 'Lava'], ['rock', 'Rock']];
const SKIN = {
  dragon: { t: 'DragonSkin', c: [1, 1, 1], eye: 'slit', tint: 1 },
  reaper: { t: null, c: [0.075, 0.07, 0.085], eye: 'burning' },
  void: { t: null, c: [0.2, 0.07, 0.6], eye: 'star' },
  gold: { t: null, c: [1, 0.68, 0.12], eye: 'yellow', shine: 1 },
};
export const EYES = [['normal', 'Normal'], ['slit', 'Dragon'], ['burning', 'Burning'], ['yellow', 'Yellow'], ['star', 'Stars']];
const EYE = { normal: ['Eye', 0], slit: ['Gilla_SkinEye_Slit', 0.5], burning: ['Gilla_SkinEye_Burning', 1], yellow: ['Gilla_SkinEye_Yellow', 0.6], star: ['Gilla_SkinEye_Star', 1] };

const F = (m = 0, s = 0, b = 0, x = 0, y = 0, c = 0) => ({ m, s, b, x, y, c });
export const FACES = [
  ['normal', 'Normal', F()], ['talk', 'Talking', F(0.45)], ['open', 'Mouth open', F(1)], ['scream', 'Scream', F(0, 1, 1)], ['shock', 'Shocked', F(0.7, 0.2, 1)], ['bugeyes', 'Bug eyes', F(0, 0, 1)],
  ['side', 'Side eye', F(0, 0, 0, 0.9)], ['side2', 'Other side eye', F(0, 0, 0, -0.9)], ['up', 'Eye roll', F(0.1, 0, 0, 0.2, 1)], ['down', 'Guilty', F(0, 0, 0, 0.3, -0.9)],
  ['cross', 'Cross-eyed', F(0.3, 0, 0.3, 0, -0.1, 1)], ['derp', 'Derp', F(0.6, 0, 0.5, 0, 0.2, -1)], ['yawn', 'Yawn', F(0, 0.7, 0, 0, 0.5)], ['terror', 'Terrified', F(0.2, 0.6, 1, -0.6, 0.3)], ['whisper', 'Whisper', F(0.2, 0, 0, 0.7, -0.2)], ['max', 'Too much', F(1, 1, 1, 0, 0.4, 0.4)],
];
export const faceMo = (id) => ({ ...(FACES.find((f) => f[0] === id) || FACES[0])[2] });

const REACH = 0.77, SH = { L: [0.13, 0.363, -0.016], R: [-0.13, 0.363, -0.016] }, SG = { L: [0.147, 0.363, -0.0276], R: [-0.147, 0.363, -0.0276] };
export function refit(o) {
  const y = o.y || 0;
  for (const s of ['L', 'R']) o[s] = { ...o[s], t: o[s].t.map((v, i) => { const up = i === 1 ? y : 0; return SG[s][i] + up + (v - up - SH[s][i]) * REACH; }) };
  return o;
}
const FIX = {
  peekaboo: { L: { t: [0.185, 0.565, 0.235] }, R: { t: [-0.185, 0.565, 0.25] } },
  facepalm: { R: { t: [-0.16, 0.53, 0.235], d: [[0.95, 0.3, 0], [0, 0, -1]] } },
  nosepick: { R: { t: [-0.135, 0.44, 0.285], d: [[0.72, 0.5, -0.45], [0.3, -0.3, -1]] } },
  gasp: { L: { t: [0.165, 0.42, 0.2] }, R: { t: [-0.165, 0.42, 0.2] } },
  think: { R: { t: [-0.13, 0.3, 0.26] } },
};
export const POSES = BASE.map((p) => {
  const q = refit(JSON.parse(JSON.stringify(p))), f = FIX[p.id] || {};
  q.cam.dist *= 0.95; q.cam.y += 0.03;
  for (const s of ['L', 'R']) if (f[s]) Object.assign(q[s], f[s]);
  return { ...q, ...(f.head && { head: f.head }), ...(f.cam && { cam: { ...q.cam, ...f.cam } }) };
});

const sin = (x) => Math.sin(x * Math.PI * 2);
const gm = (id, name, dur, f, face, pose) => ({ id, name, dur, f, face, ...(pose && { full: 1, pose }) });
const own = [
  gm('gscream', 'Scream', 1.1, (p, o) => { o.head[0] -= 8; o.head[2] += 3 * sin(8 * p); o.torso[1] += 2 * sin(6 * p); return 0.02 * sin(4 * p); }, (p) => ({ m: 0, s: 0.85 + 0.15 * sin(5 * p), b: 1, x: 0, y: 0.1, c: 0 })),
  gm('gpanic', 'Run away!', 0.6, MOVES.find((a) => a.id === 'run').f, (p) => ({ m: 0.2, s: 0.75, b: 1, x: 0.7 * sin(p), y: 0, c: 0 }), 'chill'),
  gm('gtalk', 'Talk', 1.6, (p, o) => { o.head[0] += 4 * sin(2 * p); o.head[2] += 4 * sin(p); }, (p, mo) => ({ ...mo, s: 0, m: Math.abs(sin(2.5 * p)) * 0.85 })),
  gm('gparanoid', 'Paranoid', 2.4, (p, o) => { o.head[1] += 30 * sin(p); o.torso[1] += 2 * sin(9 * p); }, (p) => ({ m: 0.15, s: 0, b: 0.5, x: Math.sign(sin(2 * p + 0.1)), y: 0, c: 0 })),
];
export const ANIMS = [...MOVES.slice(0, 12), own[0], own[2], own[3], own[1], ...MOVES.slice(12)];
export function sample(a, p, pose, cam) {
  const m = sampleBase(a, p, pose, cam); if (a.full) { refit(m.pose); if (a.id === 'scratch') { m.pose.R.t[1] += 0.11; m.pose.R.t[0] += 0.02; } } return m;
}

export class Gilla extends Gorilla {
  constructor() { super(); this.dir = DIR; this.bin = 'monkey.bin'; this.reach = 0.6; }

  async dress(geo) {
    const [fur, mask, eye] = await Promise.all([load('Fur'), load('FurMask', false), load('Eye')]);
    this.furTex = fur;
    this.u = { uMask: { value: mask }, uPaint: { value: blank() }, uTint: { value: new THREE.Color(1, 1, 1) }, uFur: { value: 1 }, uEdge: { value: 0.9 }, uSkin: { value: blank() }, uSkinTint: { value: new THREE.Color(1, 1, 1) }, uSkinZoom: { value: 1 }, uSkinOn: { value: 0 }, uSkinGlow: { value: 0 } };
    this.bodyMat = new THREE.MeshPhongMaterial({ map: fur, specular: 0x000000, shininess: 40 });
    this.bodyMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.fragmentShader = 'uniform sampler2D uMask,uPaint,uSkin;uniform vec3 uTint,uSkinTint;uniform float uFur,uEdge,uSkinZoom,uSkinOn,uSkinGlow;\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat rm=texture2D(uMask,vMapUv).r,fm=rm*uFur;diffuseColor.rgb*=mix(vec3(.82),uTint*.8+vec3(.035),fm);vec3 sk=texture2D(uSkin,vMapUv*uSkinZoom).rgb*uSkinTint;diffuseColor.rgb=mix(diffuseColor.rgb,sk,rm*uSkinOn);vec4 mk=texture2D(uPaint,vMapUv);diffuseColor.rgb=mix(diffuseColor.rgb,mk.rgb,mk.a);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=sk*rm*uSkinOn*uSkinGlow*(1.-mk.a);')
        .replace('#include <opaque_fragment>', 'float rimE=smoothstep(.62,.8,1.-abs(dot(normalize(normal),normalize(vViewPosition))))*smoothstep(.15,.5,normal.x);outgoingLight+=rimE*uEdge*rm;\n#include <opaque_fragment>');
    };
    this.eyeMat = new THREE.MeshPhongMaterial({ map: eye, specular: 0x666666, shininess: 90, emissive: 0x000000 });
    return [this.bodyMat, this.eyeMat];
  }

  finish(o) {
    o.onBeforeCompile = (s) => { s.uniforms.uEdge = this.u.uEdge; s.fragmentShader = 'uniform float uEdge;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float rimE=smoothstep(.62,.85,1.-abs(dot(normalize(normal),normalize(vViewPosition))))*smoothstep(.15,.5,normal.x);outgoingLight+=rimE*uEdge*(.1+.45*max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));\n#include <opaque_fragment>'); };
    o.customProgramCacheKey = () => 'edge';
  }

  setColor(hex) { this.color = new THREE.Color(hex); if (!this.special) this.u.uTint.value.copy(this.color); }

  async setFur(kind) {
    const k = (this.token.furSkin = {}), s = SKIN[kind], t = s?.t ? await load(s.t) : this.furTex, tagger = TAGGERS.some(([id]) => id === kind), skin = tagger ? await skinTex(kind, 1) : null;
    if (this.token.furSkin !== k) return;
    const u = this.u; u.uSkinOn.value = tagger ? 1 : 0; if (tagger) { u.uSkin.value = skin; u.uSkinZoom.value = kind === 'lava' ? 3.4 : 3; u.uSkinGlow.value = kind === 'lava' ? 0.7 : 0; u.uSkinTint.value.setRGB(...(kind === 'rock' ? ROCK_RED : [1, 1, 1])); }
    this.special = tagger || !!s && !s.tint; this.skinEye = s?.eye;
    this.bodyMat.map = t; this.u.uFur.value = s && !s.tint ? 0 : 1; this.u.uTint.value.copy(!tagger && this.color || new THREE.Color(1, 1, 1));
    this.bodyMat.color.setRGB(...(s ? s.c : [1, 1, 1])); if (s?.shine) this.bodyMat.color.multiplyScalar(1.3);
    this.bodyMat.specular.set(s?.shine ? 0xffe08a : 0); this.bodyMat.needsUpdate = true;
    await this.setEyes(this.eyePick);
  }

  async setEyes(id) {
    this.eyePick = id; const k = (this.token.eyes = {}), [n, glow] = EYE[id || this.skinEye || 'normal'], t = await load(n);
    if (this.token.eyes !== k) return;
    this.eyeMat.map = t; this.eyeMat.emissiveMap = glow ? t : null; this.eyeMat.emissive.setScalar(glow); this.eyeMat.needsUpdate = true;
  }

  setPaint(c) { const t = c ? new THREE.CanvasTexture(c) : blank(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.u.uPaint.value.dispose(); this.u.uPaint.value = t; }

  async wear(slot, id) { const r = await super.wear(slot, id); if (slot === 'face' && this.mood) this.express(this.mood); return r; }

  express(o) {
    this.mood = o; const i = this.mesh.morphTargetInfluences; i[0] = Math.min(o.m, 1 - o.s * 0.6); i[1] = o.s; i[2] = this.worn.get('face')?.item.vr ? 0 : o.b;
    for (const [s, x] of [['L', 1], ['R', -1]]) this.b['eye.' + s].rotation.set(-o.y * 0.42, o.x * 0.5 - o.c * x * 0.42, 0, 'YXZ');
  }
}

const EY = [[480, 1578, -1], [750, 1580, 1]], MX = 612;
export function paint(look) {
  const on = Object.entries(look || {}); if (!on.length) return null;
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'); x.scale(2048 / 1932, 2048 / 1932); x.lineCap = x.lineJoin = 'round';
  const blob = (px, py, rx, ry, col, a = 1, soft = 0) => { x.save(); x.globalAlpha = a; x.fillStyle = col; if (soft) x.filter = `blur(${soft}px)`; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, 7); x.fill(); x.restore(); };
  const line = (pts, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(...pts[0]); if (pts.length === 3) x.quadraticCurveTo(...pts[1], ...pts[2]); else x.lineTo(...pts[1]); x.stroke(); };
  const sides = (f) => EY.forEach(([a, b, s]) => f(a, b, s));
  const ring = (a, b, r0, r1, from, to, col, al = 0.9, soft = 5) => { x.save(); x.globalAlpha = al; x.filter = `blur(${soft}px)`; x.strokeStyle = col; x.lineWidth = r1 - r0; x.lineCap = 'butt'; x.beginPath(); x.arc(a, b, (r0 + r1) / 2, from, to); x.stroke(); x.restore(); };
  const DO = {
    blush: { soft: (k) => sides((a, b, s) => blob(a + s * 30, b + 150, 66, 36, k, 0.75, 12)), round: (k) => sides((a, b, s) => blob(a + s * 34, b + 152, 50, 44, k, 0.95)),
      lines: (k) => sides((a, b, s) => [-34, 0, 34].forEach((d) => line([[a + s * 30 + d + 9, b + 128], [a + s * 30 + d - 9, b + 172]], 9, k))),
      heart: (k) => sides((a, b, s) => { const u = a + s * 32, v = b + 142; x.fillStyle = k; x.beginPath(); x.moveTo(u, v + 40); x.bezierCurveTo(u - 62, v - 4, u - 30, v - 46, u, v - 12); x.bezierCurveTo(u + 30, v - 46, u + 62, v - 4, u, v + 40); x.fill(); }) },
    shadow: { lid: (k) => sides((a, b) => ring(a, b, 88, 142, Math.PI * 1.02, Math.PI * 1.98, k)), full: (k) => sides((a, b) => ring(a, b, 88, 138, 0, 7, k)),
      wing: (k) => sides((a, b, s) => { ring(a, b, 88, 142, Math.PI * 1.02, Math.PI * 1.98, k); x.save(); x.globalAlpha = 0.9; x.filter = 'blur(4px)'; x.fillStyle = k; x.beginPath(); x.moveTo(a + s * 84, b + 20); x.lineTo(a + s * 200, b - 110); x.lineTo(a + s * 90, b - 90); x.fill(); x.restore(); }) },
    lips: { neat: (k) => { line([[500, 1779], [724, 1779]], 40, k); }, big: (k) => { line([[478, 1782], [MX, 1772], [748, 1776]], 78, k); blob(735, 1800, 40, 24, k); } },
    lashes: Object.fromEntries([['cute', [-70, -45, -20], 52], ['wing', [-12], 88], ['mega', [-160, -135, -110, -85, -60, -35, -10, 40, 70, 100], 74]].map(([n, l, len]) => [n, (k) => sides((a, b, s) => {
      x.save(); x.strokeStyle = k; x.lineWidth = 15; x.beginPath(); x.arc(a, b, 98, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); x.restore();
      l.forEach((d) => { const t = d * Math.PI / 180, e = t - 0.16, u = [a + s * Math.cos(t) * 96, b + Math.sin(t) * 96]; line([u, [a + s * Math.cos(e) * (96 + len), b + Math.sin(e) * (96 + len)]], n === 'wing' ? 20 : 11, k); }); })])),
    extra: { freckles: (k) => sides((a, b, s) => [[-10, 128], [24, 142], [58, 126], [4, 164], [44, 170], [78, 150]].forEach(([u, v]) => blob(a + s * u, b + v, 7, 7, k, 0.9))), mole: (k) => blob(770, 1752, 11, 11, k),
      nose: (k) => blob(MX, 1716, 58, 44, k), stripes: (k) => sides((a, b, s) => [128, 160].forEach((v) => line([[a - s * 30, b + v], [a + s * 100, b + v - 14]], 17, k))),
      tash: (k) => { x.fillStyle = k; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(MX, 1742); x.bezierCurveTo(MX + s * 60, 1728, MX + s * 100, 1760, MX + s * 158, 1716); x.bezierCurveTo(MX + s * 140, 1776, MX + s * 70, 1778, MX, 1762); x.fill(); } },
      tears: (k) => sides((a, b, s) => { x.fillStyle = k; const u = a + s * 14, v = b + 104; x.beginPath(); x.moveTo(u, v); x.bezierCurveTo(u + 34, v + 52, u + 22, v + 80, u, v + 80); x.bezierCurveTo(u - 22, v + 80, u - 34, v + 52, u, v); x.fill(); }) },
  };
  for (const p of ['blush', 'shadow', 'lips', 'lashes', 'extra']) if (look[p]) DO[p][look[p][0]]?.(look[p][1]);
  return c;
}
