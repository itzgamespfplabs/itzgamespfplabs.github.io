import { Gorilla, THREE, makeLights, clonePose, loadTex, REST_POSE, glow } from './engine.js';
import * as gtPoses from './poses.js';
import * as gtAnims from './anims.js';
import * as gilla from './gilla.js';
import { MORE_FACES } from './faces.js';
import { PARTS, KITS, EXTRA_COLOUR, paint } from './makeup.js';
import { LOOKS, shade } from './shaders.js';
import { mark as stamp, sign } from './mark.js';
import { previews } from './preview.js';

const GILLA = document.documentElement.dataset.game === 'gilla';
const { POSES } = GILLA ? gilla : gtPoses, { ANIMS, sample } = GILLA ? gilla : gtAnims;
const animOf = (id) => ANIMS.find((a) => a.id === id);
const DIR = GILLA ? gilla.DIR : 'assets/', THUMBS = DIR + 'thumbs/', KEY = GILLA ? 'gl-state' : 'cc-state', FONT = 'Minecraft';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.style.cssText = v;
    else if (k in n && k !== 'list') n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter((k) => k != null));
  return n;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const copy = (o) => JSON.parse(JSON.stringify(o));
const still = matchMedia('(prefers-reduced-motion: reduce)');

const SFX = ['click', 'click2', 'tab', 'equip', 'equip2', 'remove', 'open', 'save', 'error', 'tick', 'whoosh', 'roll'];
let ac, muted = localStorage.getItem('cc-mute') === '1';
const buffers = {};
function wakeAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new AudioContext(); } catch { return; }
  for (const n of SFX) fetch(`sfx/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => { buffers[n] = b; }).catch(() => {});
}
addEventListener('pointerdown', wakeAudio, { capture: true });
addEventListener('keydown', wakeAudio, { capture: true });
let lastTick = 0;
function play(n, vol = 0.5) {
  if (muted || !ac || !buffers[n]) return;
  if (n === 'tick') { const t = performance.now(); if (t - lastTick < 45) return; lastTick = t; }
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buffers[n]; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = vol;
  s.connect(g).connect(ac.destination); s.start();
}

const FACES = GILLA ? gilla.FACES : [['classic', 'Classic'], ['happy', 'Happy'], ['laughing', 'Laughing'], ['starry', 'Starry eyes'], ['smug', 'Smug'], ['goofy', 'Goofy'], ['silly', 'Silly'], ['bored', 'Bored'], ['tired', 'Tired'], ['serious', 'Serious'], ['sideeye', 'Side eye'], ['worried', 'Worried'], ['sad', 'Sad'], ['dizzy', 'Dizzy'], ['angry', 'Angry'], ['grumpy', 'Grumpy'], ['blocky', 'Blocky'], ['simple', 'Simple'], ['glow', 'Glowing'], ...MORE_FACES];
const FIRST_FACES = 19; let allFaces = false;
const BGS = GILLA ? [['gilla/storeroom', 'Storeroom'], ['gilla/redhall', 'Red hall'], ['gilla/mines', 'Blue mines'], ['gilla/caves', 'Purple caves'], ['gilla/vault', 'Vault'], ['gilla/lockers', 'Lockers'], ['gilla/tunnel', 'Long tunnel'], ['gilla/boiler', 'Boiler room'], ['gilla/metro', 'Platform'], ['gilla/carpark', 'Car park'], ['gilla/yellow', 'Yellow room'], ['gilla/rotten', 'Rotten room'], ['gilla/burnt', 'Burnt room'], ['gilla/night', 'Night camp']] : [['hill', 'Hill'], ['forest', 'Forest'], ['rocks', 'Rocks'], ['cloudhill', 'Cloud hill'], ['mountain', 'Mountain'], ['meadow', 'Meadow'], ['stump', 'Stump'], ['sky', 'Sky'], ['bigsky', 'Big sky'], ['blockclouds', 'Block clouds'], ['blocksky', 'Block sky'], ['galaxy', 'Galaxy']];
const COLOURS = [['900', 'Red'], ['940', 'Orange'], ['990', 'Yellow'], ['090', 'Green'], ['020', 'Dark green'], ['199', 'Teal'], ['059', 'Sky blue'], ['009', 'Blue'], ['409', 'Purple'], ['919', 'Pink'], ['743', 'Salmon'], ['420', 'Brown'], ['999', 'White'], ['444', 'Grey'], ['000', 'Black']];
const FILLS = GILLA ? [['#3a4150', '#0b0d12'], ['#b3121d', '#1a0406'], ['#58d043', '#0d2a12'], ['#19b7e6', '#04141f'], ['#a13be0', '#14041f'], ['#ffc21a', '#3a2600'], ['#e9edf2', '#8a92a0'], ['#ffffff', '#ffffff'], ['#000000', '#000000']] : [['#ffc93c', '#ff7a3c'], ['#5ec8ff', '#2f6bff'], ['#8be36b', '#1f7a4d'], ['#ff8fc7', '#8b4dff'], ['#f3f1dc', '#c9bd94'], ['#454b63', '#12141f'], ['#ff5a4d', '#7a1030'], ['#ffffff', '#ffffff'], ['#000000', '#000000']];
const SLOTS = GILLA ? [['hat', 'Hats', 'hat'], ['face', 'Face', 'face'], ['vr', 'VR', 'vr'], ['neck', 'Neck', 'neck'], ['body', 'Suits', 'body'], ['badge', 'Badges', 'badge'], ['back', 'Back', 'back'], ['bottom', 'Bottom', 'bottom'], ['holdR', 'Right hand', 'hold'], ['holdL', 'Left hand', 'hold'], ['tag', 'Name tag', 'tag']] : [['hat', 'Hats', 'hat'], ['face', 'Face', 'face'], ['vr', 'VR', 'vr'], ['neck', 'Neck', 'neck'], ['body', 'Shirts', 'body'], ['badge', 'Badges', 'badge'], ['back', 'Back', 'back'], ['bottom', 'Pants', 'bottom'], ['hands', 'Gloves', 'hands'], ['holdR', 'Right hand', 'hold'], ['holdL', 'Left hand', 'hold'], ['chest', 'Big gear', 'hold']];
const RANKS = [['owner', 'OWNER', '#ff1c3c', '#ffb3bd', 0.5], ['mod', 'MODERATOR', '#00f59b', '#b4ffe2'], ['creator', 'CONTENT CREATOR', '#ff2bbd', '#ffb8ea'], ['vip', 'VIP', '#ffc61a', '#fff4cc', 0, 0.5], ['og', 'OG', '#ff8a1c', '#ffddb0', 0, 0.5]];
const TABS = [['colour', 'Colour'], ['face', 'Face'], ['wear', 'Wear'], ['pose', 'Pose'], ['animate', 'Animate'], ['shaders', 'Shaders'], ['scene', 'Scene']];

const poseOf = (id) => { const p = POSES.find((q) => q.id === id) || POSES[0]; return { y: p.y || 0, torso: [...p.torso], head: [...p.head], L: copy(p.L), R: copy(p.R) }; };
const DEFAULT = {
  code: '940', fur: null, face: 'classic', makeup: {}, worn: {}, tweak: { L: {}, R: {} },
  poseId: 'wave', pose: poseOf('wave'), cam: { ...POSES.find((p) => p.id === 'wave').cam },
  bg: { type: 'img', id: 'forest', a: '#ffc93c', b: '#ff7a3c', blur: 0, zoom: 1, x: 0.5, y: 0.5, dim: 0 },
  outline: 0, fx: null, tag: '', tagSize: 1, tagColour: '#ffffff',
  shadow: { a: 50, blur: 22, dist: 16 }, anim: null, speed: 1, look: null, lookAmt: 1, lookOn: 'all',
};
if (GILLA) { Object.assign(DEFAULT, { code: '090', face: 'open', mo: gilla.faceMo('open'), eye: null, rank: null, rankText: '', rankColour: '#ffffff' }); Object.assign(DEFAULT.bg, { id: 'gilla/storeroom', a: '#3a4150', b: '#0b0d12' }); }
function valid(s) {
  if (!s || typeof s !== 'object') return copy(DEFAULT);
  const o = { ...copy(DEFAULT), ...s, bg: { ...DEFAULT.bg, ...s.bg }, tweak: { L: {}, R: {}, ...s.tweak }, makeup: { ...s.makeup }, shadow: { ...DEFAULT.shadow, ...s.shadow } };
  if (!/^\d{3}$/.test(o.code) || !o.pose?.L?.t || !o.pose?.R?.t || !Number.isFinite(o.cam?.dist)) return copy(DEFAULT);
  if (o.bg.type === 'upload') o.bg.type = 'img';
  if (GILLA) { o.mo = { ...DEFAULT.mo, ...s.mo }; o.rankText = String(o.rankText || '').slice(0, 16); if (o.rank !== 'own' && !RANKS.some((r) => r[0] === o.rank)) o.rank = null; }
  return o;
}
let S;
try { S = valid(JSON.parse(localStorage.getItem(KEY))); } catch { S = copy(DEFAULT); }
const history = [];
let saveT;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {  } }, 250); }
let lastKey = '', lastAt = 0;
function mark(key = '') {
  const t = performance.now();
  if (key && key === lastKey && t - lastAt < 1000) { lastAt = t; persist(); return; }
  lastKey = key; lastAt = t;
  history.push(JSON.stringify(S)); if (history.length > 60) history.shift();
  $('#undo').disabled = false; persist();
}

const g = GILLA ? new gilla.Gilla() : new Gorilla();
const scene = new THREE.Scene();
const cam3 = new THREE.PerspectiveCamera(28, 1, 0.05, 30);
const view = $('#view'), ctx = view.getContext('2d');
let gl;
const spring = {};
let live = null, vel = null, dirty = true, squash = 0, squashV = 0;
const flat = (o) => [...o.torso, ...o.head, o.y || 0, ...['L', 'R'].flatMap((s) => [...o[s].t, ...(o[s].h || [0, 0, 0]), ...o[s].p, o[s].i, o[s].f, o[s].th, ...handDir(o[s], s)])];
function handDir(a, s) { return a.d ? [...a.d[0], ...a.d[1]] : [0, -1, 0, s === 'L' ? -1 : 1, 0, 0]; }
function unflat(v) {
  let i = 0; const take = (n) => v.slice(i, (i += n));
  const o = { torso: take(3), head: take(3), y: v[i++] };
  for (const s of ['L', 'R']) { o[s] = { t: take(3), h: take(3), p: take(3), i: clamp(v[i++], 0, 1.05), f: clamp(v[i++], 0, 1.05), th: clamp(v[i++], 0, 1.05) }; o[s].d = [take(3), take(3)]; }
  return o;
}
const camList = (c) => [c.yaw, c.pitch, c.dist, c.x, c.y];
const target = () => [...flat(S.pose), ...camList(S.cam)];
const N = () => live.length - 5;
function bump(a = 1) { if (!still.matches) squashV += 2.2 * a; dirty = true; }

function placeCamera(c) {
  const a = c[0] * Math.PI / 180, b = c[1] * Math.PI / 180, d = Math.max(0.7, c[2]);
  const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  const t = new THREE.Vector3(0, c[4], 0).addScaledVector(right, c[3]);
  cam3.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(t);
  cam3.lookAt(t); cam3.updateMatrixWorld();
}

const images = new Map();
const picture = async (url) => { const im = new Image(); im.src = url; await im.decode(); return im; };
function image(url) {
  if (!images.has(url)) {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { im.ok = true; dirty = true; }; im.src = url; images.set(url, im);
  }
  return images.get(url);
}
let upload = null;
function paintBg(c, n) {
  const b = S.bg;
  if (b.type === 'none') return;
  if (b.type === 'fill') {
    const gr = c.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, b.a); gr.addColorStop(1, b.b);
    c.fillStyle = gr; c.fillRect(0, 0, n, n); return;
  }
  const im = b.type === 'upload' ? upload : image(`bg/${b.id}.webp`);
  if (!im || (im instanceof Image && !im.ok)) { c.fillStyle = '#20432b'; c.fillRect(0, 0, n, n); return; }
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, pad = b.blur ? 1 + b.blur * 0.006 : 1;
  const k = Math.max(n / w, n / h) * b.zoom * pad;
  c.save();
  if (b.blur) c.filter = `blur(${b.blur * n / 900}px)`;
  c.imageSmoothingQuality = 'high';
  c.drawImage(im, (n - w * k) * b.x, (n - h * k) * b.y, w * k, h * k);
  c.restore();
  if (b.dim) { c.fillStyle = `rgba(0,0,0,${b.dim / 100})`; c.fillRect(0, 0, n, n); }
}

const sil = document.createElement('canvas'), layer = document.createElement('canvas');
let lights = null, litBy;
const lookOf = () => LOOKS.find((l) => l.id === S.look);
function light(l) {
  if (!lights || litBy === l) return; litBy = l;
  const k = l || { sun: 0xfff4e0, sunI: 2, pos: [-0.9, 1.9, 1.7], hemi: 2.8, rim: 0.7 };
  lights.sun.color.set(k.sun); lights.sun.intensity = k.sunI; lights.sun.position.set(...k.pos); lights.hemi.intensity = k.hemi; lights.rim.intensity = k.rim;
}
function compose(c, n, p = 0, look = lookOf(), solid = false, empty = false) {
  if (gl.domElement.width !== n) gl.setSize(n, n, false);
  light(look?.light);
  gl.render(scene, cam3);
  if (layer.width !== n) layer.width = layer.height = n;
  const q = layer.getContext('2d'); q.clearRect(0, 0, n, n);
  const only = look && S.lookOn === 'monke';
  if (S.outline) {
    if (sil.width !== n) sil.width = sil.height = n;
    const w = sil.getContext('2d'); w.globalCompositeOperation = 'source-over'; w.clearRect(0, 0, n, n); w.drawImage(gl.domElement, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#fff'; w.fillRect(0, 0, n, n);
    const r = S.outline * n / 900, steps = 24;
    for (let i = 0; i < steps; i++) q.drawImage(sil, Math.cos(i / steps * 2 * Math.PI) * r, Math.sin(i / steps * 2 * Math.PI) * r);
  }
  q.drawImage(gl.domElement, 0, 0);
  const monke = only ? shade(layer, look, S.lookAmt, p) : layer;
  c.clearRect(0, 0, n, n); if (!empty) paintBg(c, n);
  const h = S.shadow;
  c.save();
  if (h.a && !solid) { const k = n / 900; c.shadowColor = `rgba(0,0,0,${h.a / 100})`; c.shadowBlur = h.blur * k * 2; c.shadowOffsetX = h.dist * 0.7 * k; c.shadowOffsetY = h.dist * k; }
  c.drawImage(monke, 0, 0); c.restore();
  if (look && !only) { const out = shade(c.canvas, look, S.lookAmt, p); c.clearRect(0, 0, n, n); c.drawImage(out, 0, 0); }
}

let fxSprite = null, fxFrames = {};
async function setFx(name) {
  if (fxSprite) { fxSprite.removeFromParent(); fxSprite = null; }
  if (!name) { dirty = true; return; }
  if (!fxFrames[name]) {
    const t = await new THREE.TextureLoader().loadAsync(`faces/fx_${name}.png`);
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.repeat.set(1 / 3, 1); t.offset.x = 1 / 3; fxFrames[name] = t;
  }
  if (S.fx !== name) return;
  if (fxSprite) fxSprite.removeFromParent();
  fxSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxFrames[name], transparent: true, depthTest: false }));
  fxSprite.scale.setScalar(0.24); fxSprite.position.set(0.17, 0.33, 0.1); g.b.head.add(fxSprite); dirty = true;
}

let tagMesh = null;
const TW = 28, TH = 6;
function drape() {
  if (!tagMesh?.visible) return;
  const h = g.rest.torso.h, w = 0.4 * S.tagSize, ht = w * 0.2, y0 = 0.215, tris = [];
  for (const o of [g.mesh, ...(g.worn.get('body')?.objs || [])]) {
    const P = o.geometry.attributes.position.array, I = o.geometry.index.array;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      if (Math.max(P[a + 2], P[b + 2], P[c + 2]) < 0 || Math.min(P[a], P[b], P[c]) > w / 2 || Math.max(P[a], P[b], P[c]) < -w / 2 || Math.min(P[a + 1], P[b + 1], P[c + 1]) > y0 + ht || Math.max(P[a + 1], P[b + 1], P[c + 1]) < y0 - ht) continue;
      tris.push([P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]]);
    }
  }
  const at = (x, y) => { let z = -1; for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of tris) {
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-12) continue;
    const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
    if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) z = Math.max(z, u * az + v * bz + (1 - u - v) * cz);
  } return z; };
  const pos = tagMesh.geometry.attributes.position, nx = TW + 1, ny = TH + 1, Z = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) Z.push(at((i / TW - 0.5) * w, y0 + (0.5 - j / TH) * ht));
  const col = Array.from({ length: nx }, (_, i) => { let m = -1; for (let j = 0; j < ny; j++) m = Math.max(m, Z[j * nx + i]); return m; });
  const top = Math.max(...col); for (let i = 0; i < nx; i++) if (col[i] < top - 0.09) col[i] = top - 0.09;
  const soft = col.map((_, i) => { let s = 0, k = 0; for (let e = -4; e <= 4; e++) if (col[i + e] !== undefined) { s += col[i + e]; k++; } return s / k; });
  const push = Math.max(...col.map((v, i) => v - soft[i]));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pos.setXYZ(j * nx + i, (i / TW - 0.5) * w - h.x, y0 + (0.5 - j / TH) * ht - h.y, soft[i] + Math.min(push, 0.03) + 0.004 - h.z);
  pos.needsUpdate = true; dirty = true;
}
const fixedFur = () => S.fur && !(GILLA && S.fur === 'dragon');
let plate = null, plateH = 0, plateP = 0;
const PLATE = 0.84 / 1024, PW = 1024, PH = 320;
const rankOn = () => { if (S.rank === 'own') { const t = S.rankText.trim(), c = S.rankColour; return t ? [t, c, '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.3 + 178).toString(16).padStart(2, '0')).join('')] : null; } const r = RANKS.find((x) => x[0] === S.rank); return r ? r.slice(1) : null; };
async function setPlate() {
  await document.fonts.load(`60px ${FONT}`);
  if (!plate) {
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    plate = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); plate.center.set(0.5, 0); plate.renderOrder = 9; scene.add(plate);
  }
  paintPlate(0); plate.visible = !!plateH; plate.scale.set(PW * PLATE * S.tagSize, PH * PLATE * S.tagSize, 1); dirty = true;
}
function paintPlate(p) {
  plateP = p;
  const c = plate.material.map.image.getContext('2d'), rank = rankOn(); c.clearRect(0, 0, PW, PH); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  let y = PH - 20, top = 0;
  const line = (t, ink) => {
    let px = 104; c.font = `${px}px ${FONT}, monospace`; const w = c.measureText(t).width; if (w > PW - 24) { px *= (PW - 24) / w; c.font = `${px}px ${FONT}, monospace`; }
    const cap = c.measureText('H').actualBoundingBoxAscent; c.fillStyle = ink(Math.min(w, PW - 24)); c.fillText(t, PW / 2, y); top = PH - y + cap; y -= cap * 1.72;
  };
  if (S.tag) line(S.tag, () => S.tagColour);
  if (rank) line(rank[0], (w) => {
    const g2 = c.createLinearGradient((PW - w) / 2, 0, (PW + w) / 2, 0), n = rank[4] || Math.max(1, Math.round(w / 520)), a = new THREE.Color(rank[1]), b = new THREE.Color(rank[2]);
    for (let i = 0; i <= 24; i++) g2.addColorStop(i / 24, a.clone().lerp(b, 0.5 + 0.5 * Math.cos((i / 24 * n - p + (rank[3] || 0)) * Math.PI * 2)).getStyle());
    return g2;
  });
  plateH = top * PLATE * S.tagSize; plate.material.map.needsUpdate = true;
}
const headTop = () => Math.max(0.3, ...['hat', 'face'].map((k) => g.byId.get(S.worn[k])).filter(Boolean).map((i) => i.lo[1] + i.ex[1] - g.rest.head.h.y)) + 0.025;
function roomy(v) { if (!plate?.visible) return v; const a = plateH + headTop() - 0.3; return [v[0], v[1], v[2] + a / 2 / Math.tan(cam3.fov * Math.PI / 360), v[3], v[4] + a / 2]; }
function placePlate(p = 0) {
  if (!plate?.visible) return;
  if (p !== plateP && rankOn()) paintPlate(p);
  const m = g.b.head.matrixWorld.elements, n = Math.hypot(m[4], m[5], m[6]), h = headTop(), u = m[5] / n;
  plate.position.set(m[12] + m[4] / n * h, u > 0 ? m[13] + u * h + 0.05 * (1 - u) : g.b.torso.matrixWorld.elements[13] + 0.2, m[14]); plate.updateMatrixWorld();
}
async function setTag(text) {
  if (GILLA) return setPlate();
  await document.fonts.load(`60px ${FONT}`);
  if (text !== S.tag) return;
  if (!tagMesh) {
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 256;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    tagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, TW, TH), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    tagMesh.frustumCulled = false; g.b.torso.add(tagMesh);
  }
  const cv = tagMesh.material.map.image, c = cv.getContext('2d'), W = cv.width, Y = cv.height;
  c.clearRect(0, 0, W, Y); c.textAlign = 'center'; c.textBaseline = 'middle';
  let px = 176; do { px -= 4; c.font = `${px}px ${FONT}, monospace`; } while (c.measureText(text).width > 880 && px > 40);
  const rgb = [1, 3, 5].map((i) => parseInt(S.tagColour.slice(i, i + 2), 16)), pale = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 > 110;
  c.lineJoin = 'round'; c.lineWidth = px * 0.24; c.strokeStyle = pale ? '#15100a' : '#ffffff'; c.strokeText(text, W / 2, Y / 2); c.fillStyle = S.tagColour; c.fillText(text, W / 2, Y / 2);
  tagMesh.material.map.needsUpdate = true; tagMesh.visible = !!text; drape(); dirty = true;
}

let phase = 0, mix = 1, from = null, busy = false, extra = 0;
const playing = () => (tab !== 'pose' && animOf(S.anim)) || null;
const moment = (a, p) => { const m = sample(a, p, S.pose, S.cam); return { v: [...flat(m.pose), ...camList(m.cam)], sq: m.sq }; };
function startAnim() { phase = 0; mix = 0; from = live && live.slice(); dirty = true; }
function fxFrame(p) { if (GILLA) { const a = playing(); g.express(a?.face ? a.face(p, S.mo) : S.mo); } if (fxSprite) fxSprite.material.map.offset.x = (playing() ? Math.floor(p * 6) % 3 : 1) / 3; }
let prev = 0, lampAt = 0;
function tickFrame(now) {
  requestAnimationFrame(tickFrame);
  const dt = Math.min(0.033, (now - prev) / 1000 || 0.016); prev = now;
  if (!live || busy) { glow.hold ??= glow.value; return; }
  glow.hold = still.matches ? 0 : null;
  const lamp = !still.matches && ['holdL', 'holdR'].some((s) => g.byId.get(S.worn[s])?.id === 'VRPSVRPad');
  if (lamp && now - lampAt > 48) { lampAt = now; dirty = true; }
  const an = playing();
  if (an) {
    phase = (phase + dt * S.speed / an.dur) % 1; mix = Math.min(1, mix + dt / 0.3);
    const m = moment(an, phase), k = from ? mix * mix * (3 - 2 * mix) : 1;
    live = k < 1 ? m.v.map((v, i) => from[i] + (v - from[i]) * k) : m.v; vel.fill(0); extra = m.sq * k;
    squashV += (-squash * 420 - squashV * 15) * dt; squash += squashV * dt; dirty = false; draw(phase); return;
  }
  if (extra) { extra = 0; dirty = true; }
  const to = target(); let moving = false;
  if (still.matches) { if (live.some((v, i) => v !== to[i])) moving = true; live = to; vel.fill(0); squash = squashV = 0; }
  else {
    const cut = N();
    for (let sub = 0; sub < 2; sub++) for (let i = 0; i < live.length; i++) {
      const drag = i >= cut && dragging, k = i >= cut ? 260 : 240, c = i >= cut ? 30 : 17, h = dt / 2;
      if (drag) { live[i] = to[i]; vel[i] = 0; moving = true; continue; }
      vel[i] += ((to[i] - live[i]) * k - vel[i] * c) * h; live[i] += vel[i] * h;
      if (Math.abs(to[i] - live[i]) > 1e-4 || Math.abs(vel[i]) > 1e-3) moving = true;
    }
    squashV += (-squash * 420 - squashV * 15) * dt; squash += squashV * dt;
    if (Math.abs(squash) > 1e-4 || Math.abs(squashV) > 1e-3) moving = true; else squash = squashV = 0;
  }
  if (!moving && !dirty) return;
  dirty = false;
  draw();
}
function draw(p = 0) {
  const cut = N();
  g.applyPose(unflat(live.slice(0, cut)));
  const q = squash + extra; g.root.scale.set(1 - q * 0.5, 1 + q, 1 - q * 0.5); fxFrame(p);
  placeCamera(roomy(live.slice(cut)));
  g.root.updateMatrixWorld(true); placePlate(p);
  compose(ctx, view.width, p);
  if (!$('#handles').hidden) placeHandles();
}
function placeHandles() {
  const v = new THREE.Vector3();
  for (const h of document.querySelectorAll('.handle')) {
    const k = h.dataset.h;
    if (k === 'head') g.b.head.getWorldPosition(v).add(new THREE.Vector3(0, 0.2, 0)); else g.b['hand.' + k].getWorldPosition(v);
    v.project(cam3);
    h.style.transform = `translate(${clamp((v.x + 1) / 2, 0.06, 0.94) * view.clientWidth}px,${clamp((1 - v.y) / 2, 0.06, 0.94) * view.clientHeight}px)`;
  }
}

const hex = (code) => '#' + [...code].map((d) => Math.round(d / 9 * 255).toString(16).padStart(2, '0')).join('');
let toastT;
function toast(t) { const n = $('#toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove('on'), 2600); }
const fail = () => { play('error'); toast('That did not load. Try again.'); };
function tweakHold(s) { g.setHoldTweak(s, S.tweak[s]); dirty = true; }
const putFace = () => GILLA ? g.setEyes(S.eye).then(() => { g.setPaint(gilla.paint(S.makeup)); dirty = true; }) : g.setFace(S.face, (img) => paint(img, S.makeup)).then(() => { dirty = true; });
const shots = new Map(), shotCam = new THREE.PerspectiveCamera(20, 1, 0.05, 30), shotQueue = new Set();
let shotGen = 0, dressing = 0, shotEye = null, shotRun = false;
shotCam.position.set(0.3, 0.5, 1.48); shotCam.lookAt(0, 0.44, 0); shotCam.updateMatrixWorld();
const shotKey = () => JSON.stringify([shotGen, S.code, S.fur, S.makeup]);
const redress = () => { shotGen++; askShots(); };
const blocks = new Map();
function inTheWay(slot, w) {
  if (slot !== 'hat') return slot === 'face' || slot.startsWith('hold') || slot === 'chest';
  if (!blocks.has(w.id)) blocks.set(w.id, w.objs.some((o) => {
    const P = o.geometry.attributes.position.array, I = o.geometry.index.array;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = (P[a] + P[b] + P[c]) / 3;
      if (Math.abs(x) < 0.07 && Math.max(P[a + 2], P[b + 2], P[c + 2]) > 0.1 && Math.min(P[a + 1], P[b + 1], P[c + 1]) < 0.49 && Math.max(P[a + 1], P[b + 1], P[c + 1]) > 0.38) return true;
    }
    return false;
  }));
  return blocks.get(w.id);
}
function faceShot(f) {
  if (!shots.has(f)) { const c = document.createElement('canvas'); c.width = c.height = 192; c.face = f; shots.set(f, c); }
  return shots.get(f);
}
function askShots() {
  if (GILLA || tab !== 'face') return;
  const k = shotKey();
  for (const c of shots.values()) if (c.seen && c.isConnected && c.key !== k) shotQueue.add(c);
  if (shotQueue.size && !shotRun) { shotRun = true; requestAnimationFrame(pumpShots); }
}
function watchShots(list) {
  shotEye?.disconnect(); shotQueue.clear();
  shotEye = new IntersectionObserver((es) => { for (const e of es) { e.target.seen = e.isIntersecting; if (!e.isIntersecting) shotQueue.delete(e.target); } askShots(); }, { rootMargin: '200px' });
  list.forEach((c) => { c.seen = false; shotEye.observe(c); });
}
async function pumpShots() {
  if (tab !== 'face') shotQueue.clear();
  if (!shotQueue.size) { shotRun = false; return; }
  if (live && !busy && !dressing && gl.domElement.width >= 256) {
    const batch = [...shotQueue].slice(0, 4); batch.forEach((c) => shotQueue.delete(c));
    const got = await Promise.all(batch.map((c) => loadTex(`faces/${c.face}.png`).catch(() => null)));
    if (busy || dressing) batch.forEach((c) => shotQueue.add(c)); else drawShots(batch, got);
  }
  requestAnimationFrame(pumpShots);
}
function drawShots(batch, got) {
  const k = shotKey(), pose = g.pose, scale = g.root.scale.clone(), map = g.faceMat.map, n = 256, W = gl.domElement.width, hid = [];
  const hide = (o) => { if (o?.visible) { o.visible = false; hid.push(o); } };
  for (const [slot, w] of g.worn) if (inTheWay(slot, w)) hide(w.group);
  hide(fxSprite);
  g.applyPose(REST_POSE); g.root.scale.setScalar(1); g.root.updateMatrixWorld(true);
  gl.setViewport(0, 0, n, n);
  batch.forEach((c, i) => {
    c.key = k; const t = got[i]; if (!t) return;
    const made = paint(t.image, S.makeup); let own = null;
    if (made) { own = t.clone(); own.source = new THREE.Source(made); own.needsUpdate = true; }
    g.faceMat.map = own || t; gl.render(scene, shotCam); gl.shadowMap.autoUpdate = false;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, c.width, c.height); x.drawImage(gl.domElement, 0, W - n, n, n, 0, 0, c.width, c.height);
    own?.dispose();
  });
  gl.shadowMap.autoUpdate = true; gl.setViewport(0, 0, W, W);
  g.faceMat.map = map; hid.forEach((o) => { o.visible = true; });
  g.applyPose(pose); g.root.scale.copy(scale); g.root.updateMatrixWorld(true);
}
async function apply() {
  dressing++;
  try { await applyAll(); } finally { dressing--; redress(); }
}
async function applyAll() {
  g.setColor(hex(S.code)); dirty = true;
  const jobs = [putFace(), g.setFur(S.fur), setFx(S.fx)];
  for (const [slot] of SLOTS) jobs.push(g.wear(slot, S.worn[slot] || null).then(() => { if (slot.startsWith('hold')) tweakHold(slot.slice(-1)); }));
  const r = await Promise.allSettled(jobs);
  if (r.some((x) => x.status === 'rejected')) fail();
  await setTag(S.tag).catch(() => {});
  dirty = true;
}
async function wear(slot, id) {
  mark();
  if (id && S.worn[slot] !== id) S.worn[slot] = id; else { delete S.worn[slot]; id = null; }
  if (slot === 'holdL' || slot === 'holdR') S.tweak[slot.slice(-1)] = {};
  play(id ? pick(['equip', 'equip2']) : 'remove'); persist(); refresh();
  try { await g.wear(slot, id); redress(); if (slot.startsWith('hold')) tweakHold(slot.slice(-1)); if (slot === 'body') drape(); bump(id ? 1 : -0.6); } catch { delete S.worn[slot]; refresh(); fail(); }
}

const inHands = (id) => S.worn.holdL === id && S.worn.holdR === id;
async function pair(id) {
  mark(); const on = !inHands(id);
  for (const k of 'LR') { if (on) S.worn['hold' + k] = id; else delete S.worn['hold' + k]; S.tweak[k] = {}; }
  play(on ? pick(['equip', 'equip2']) : 'remove'); persist(); refresh();
  try { await Promise.all(['L', 'R'].map(async (k) => { await g.wear('hold' + k, on ? id : null); tweakHold(k); })); redress(); bump(on ? 1 : -0.6); } catch { delete S.worn.holdL; delete S.worn.holdR; refresh(); fail(); }
}

let tab = 'colour', sub = 'hat', query = '', marks = [];
const thumbIndex = {};
const live2 = (n, f) => { marks.push([n, f]); n.setAttribute('aria-pressed', !!f()); return n; };
function refresh() { for (const [n, f] of marks) n.setAttribute('aria-pressed', !!f()); for (const f of hooks) f(); }
let hooks = [];
const key = (label, onclick, cls = '') => el('button', { className: 'key ' + cls, type: 'button', onclick }, label);
function slider(label, min, max, step, get, set, fmt = (v) => Math.round(v)) {
  const out = el('output', {}, String(fmt(get())));
  const inp = el('input', { type: 'range', min, max, step, value: get(), 'aria-label': label, oninput: () => { mark('s:' + label); set(+inp.value); out.textContent = fmt(+inp.value); play('tick', 0.25); dirty = true; } });
  inp.value = get(); hooks.push(() => { inp.value = get(); out.textContent = fmt(get()); });
  return el('label', { className: 'sl' }, label, inp, out);
}
let look3 = null;
const live3 = (job, first) => (look3 ? look3(job, first) : first || el('i'));
const onMe = (i, slot, id = i.id) => live3(slot === 'both' ? { kind: 'both', id } : { kind: 'wear', slot, id }, sprite(i.vr ? 'vr' : i.slot, id));
function sprite(slot, id, cols = 14) {
  const { i, rows } = thumbIndex[slot + id];
  return el('i', { style: `background-image:url(${THUMBS}${slot}.webp);background-size:${cols * 100}% ${rows * 100}%;background-position:${i % cols / (cols - 1) * 100}% ${rows > 1 ? Math.floor(i / cols) / (rows - 1) * 100 : 0}%` });
}
const strip = (sheet, i, n) => el('i', { style: `background-image:url(${THUMBS}${sheet}.webp);background-size:${n * 100}% 100%;background-position:${i / (n - 1) * 100}% 0` });
const tile = (pic, label, on, onclick) => live2(el('button', { className: 'tile', type: 'button', onclick, title: label }, pic, el('small', {}, label)), on);

function textAndColour(label, empty, max, textKey, colourKey) {
  const name = el('input', { type: 'text', maxLength: max, value: S[textKey], placeholder: empty, 'aria-label': label, oninput: () => { mark(textKey); S[textKey] = name.value.toUpperCase(); setTag(S.tag); refresh(); } });
  const col = el('input', { type: 'color', value: S[colourKey], 'aria-label': `${label} colour`, oninput: () => { mark(colourKey); S[colourKey] = col.value; setTag(S.tag); } });
  hooks.push(() => { col.value = S[colourKey]; if (document.activeElement !== name) name.value = S[textKey]; });
  return el('div', { className: 'row', style: 'margin-bottom:12px' }, name, col);
}
const nameControls = (title) => [el('h3', {}, title), textAndColour(title, 'No name', 12, 'tag', 'tagColour'), slider('Name size', 0.6, 1.5, 0.05, () => S.tagSize, (v) => { S.tagSize = v; GILLA ? setPlate() : drape(); }, (v) => Math.round(v * 100))];
const rankControls = () => {
  const choose = (r) => { mark(); const on = S.rank === r; S.rank = on ? null : r; play(on ? 'remove' : 'equip'); setPlate(); refresh(); };
  const own = textAndColour('Your own tag', 'Type anything', 16, 'rankText', 'rankColour'); own.addEventListener('input', () => { S.rank = S.rankText.trim() ? 'own' : null; setPlate(); refresh(); });
  return [el('h3', {}, 'Tag'), el('div', { className: 'sub ranks' }, live2(el('button', { type: 'button', onclick: () => { if (S.rank) choose(S.rank); } }, 'No tag'), () => !S.rank),
    ...RANKS.map(([r, n, a, b]) => live2(el('button', { type: 'button', style: `--a:${a};--b:${b}`, onclick: () => choose(r) }, el('span', {}, n)), () => S.rank === r)),
    live2(el('button', { type: 'button', onclick: () => { if (S.rankText.trim()) choose('own'); else own.querySelector('input').focus(); } }, 'Your own'), () => S.rank === 'own')),
  el('h3', {}, 'Your own tag'), own];
};

const PANELS = {
  colour() {
    const sw = el('div', { className: 'swatch' });
    const box = el('input', { type: 'text', id: 'codebox', inputMode: 'numeric', maxLength: 3, autocomplete: 'off', 'aria-label': 'Colour code, three digits', oninput: () => {
      box.value = box.value.replace(/\D/g, ''); if (box.value.length === 3) setCode(box.value);
    }, onblur: () => { box.value = S.code; } });
    const sync = () => { sw.style.background = fixedFur() ? '#8a8a7a' : hex(S.code); if (document.activeElement !== box || box.value.length === 3) box.value = S.code; };
    hooks.push(sync); sync();
    const lanes = ['Red', 'Green', 'Blue'].map((n, r) => {
      const knob = el('span', { className: 'knob' }), track = el('div', { className: 'track' }, ...Array.from({ length: 10 }, (_, i) => el('i', { style: `bottom:${i / 9 * 100}%` })), knob);
      const lane = el('div', { className: 'lane', role: 'slider', tabIndex: 0, 'aria-label': n, 'aria-orientation': 'vertical', 'aria-valuemin': 0, 'aria-valuemax': 9 }, track);
      const put = (d) => { d = clamp(d, 0, 9); if (fixedFur() || +S.code[r] !== d) setCode(S.code.slice(0, r) + d + S.code.slice(r + 1), 'lane' + r); };
      const at = (e) => { const b = track.getBoundingClientRect(); put(Math.round((b.bottom - e.clientY) / b.height * 9)); };
      let held = false;
      lane.addEventListener('pointerdown', (e) => { if (e.button) return; held = true; lastKey = ''; lane.classList.add('held'); lane.setPointerCapture(e.pointerId); at(e); });
      lane.addEventListener('pointermove', (e) => { if (held) at(e); });
      const drop = () => { if (held) play('click2', 0.35); held = false; lane.classList.remove('held'); };
      lane.addEventListener('pointerup', drop); lane.addEventListener('pointercancel', drop);
      lane.addEventListener('keydown', (e) => {
        const v = +S.code[r], d = { ArrowUp: v + 1, ArrowRight: v + 1, ArrowDown: v - 1, ArrowLeft: v - 1, Home: 0, End: 9 }[e.key] ?? (/^\d$/.test(e.key) ? +e.key : null);
        if (d !== null) { e.preventDefault(); put(d); }
      });
      const show = () => {
        const v = +S.code[r], c = (d) => hex(S.code.slice(0, r) + d + S.code.slice(r + 1));
        knob.style.bottom = `${v / 9 * 100}%`; knob.textContent = v; lane.setAttribute('aria-valuenow', v); track.style.background = `linear-gradient(to top,${c(0)},${c(9)})`;
      };
      hooks.push(show); show();
      return el('div', { className: 'lanebox' }, lane, el('b', {}, n));
    });
    const skin = async (k) => { mark(); S.fur = S.fur === k ? null : k; play(S.fur ? 'equip' : 'remove'); persist(); refresh(); try { await g.setFur(S.fur); bump(); } catch { fail(); } };
    return [
      el('h3', {}, 'Colour code'), el('div', { className: 'mixer' }, el('div', { className: 'lanes' }, ...lanes), el('div', { className: 'code' }, sw, box)),
      el('h3', {}, 'Quick colours'), el('div', { className: 'grid', style: '--w:72px' }, ...COLOURS.map(([c, n]) => tile(el('span', { className: 'dot', style: `background:${hex(c)}` }), n, () => !fixedFur() && S.code === c, () => setCode(c)))),
      el('h3', {}, 'Special fur'), el('div', { className: 'grid' },
        ...[['lava', 'Lava', 'lavasmall', '#fff'], ['rock', 'Rock', 'dirtstones', '#ff2114']].map(([k, n, t, c]) => tile(live3({ kind: 'fur', fur: k }, el('i', { style: `background:url(assets/tex/${t}.png) 0 0/45% repeat ${c};background-blend-mode:multiply;image-rendering:pixelated;border-radius:5px` })), n, () => S.fur === k, () => skin(k))),
        ...GILLA ? gilla.SKINS.map(([k, n], i) => tile(live3({ kind: 'fur', fur: k }, strip('skins', i, gilla.SKINS.length)), n, () => S.fur === k, () => skin(k))) : [['ice', 'Ice', 'iceberg1']].map(([k, n, t]) => tile(live3({ kind: 'fur', fur: k }, el('img', { src: `assets/tex/${t}.png`, className: 'px', alt: '' })), n, () => S.fur === k, () => skin(k))),
        ...g.man.items.filter((i) => i.slot === 'fur').map((i) => tile(live3({ kind: 'fur', fur: i.id }, sprite('fur', i.id)), i.name, () => S.fur === i.id, () => skin(i.id)))),
    ];
  },
  face() {
    const doll = (snd) => { play(snd); persist(); refresh(); putFace().catch(fail); };
    const part = (p) => {
      const last = () => S.makeup[p.id]?.[1] || p.colours[0];
      const custom = el('input', { type: 'color', value: last(), 'aria-label': `${p.name} colour`, oninput: () => { mark('mk' + p.id); S.makeup[p.id] = [S.makeup[p.id]?.[0] || p.kinds[0][0], custom.value]; refresh(); putFace().catch(fail); } });
      hooks.push(() => { custom.value = last(); });
      const wear = (k, c) => { mark(); if (k) S.makeup[p.id] = [k, c]; else delete S.makeup[p.id]; doll(k ? pick(['equip', 'equip2']) : 'remove'); };
      return [el('h3', {}, p.name), el('div', { className: 'grid' }, tile(live3({ kind: 'face', set: { get makeup() { const m = { ...S.makeup }; delete m[p.id]; return m; } } }), 'None', () => !S.makeup[p.id], () => { if (S.makeup[p.id]) wear(null); else play('click'); }),
        ...p.kinds.map(([k, n]) => tile(live3({ kind: 'face', set: { get makeup() { return { ...S.makeup, [p.id]: [k, p.id === 'extra' ? S.makeup.extra?.[0] === k ? last() : EXTRA_COLOUR[k] : last()] }; } } }), n, () => S.makeup[p.id]?.[0] === k, () => wear(k, p.id === 'extra' ? EXTRA_COLOUR[k] : last())))),
      el('div', { className: 'pots' }, ...p.colours.map((c) => live2(el('button', { type: 'button', className: 'pot', style: `--c:${c}`, 'aria-label': `${p.name} colour ${c}`, onclick: () => wear(S.makeup[p.id]?.[0] || p.kinds[0][0], c) }), () => S.makeup[p.id]?.[1] === c)), custom)];
    };
    const mo = (label, k, min) => slider(label, min, 1, 0.05, () => S.mo[k], (v) => { S.mo[k] = v; S.face = 'custom'; refresh(); }, (v) => Math.round(v * 100));
    const more = el('button', { type: 'button', className: 'key small', onclick: () => { allFaces = !allFaces; play('click'); refresh(); } });
    const name = () => { more.textContent = allFaces ? 'Show fewer faces' : `Show all ${FACES.length} faces`; }; hooks.push(name); name();
    const top = GILLA ? [
      el('h3', {}, 'Face'), el('div', { className: 'grid' }, ...FACES.map(([f, n, m], i) => tile(live3({ kind: 'face', set: { mo: m } }, strip('faces', i, FACES.length)), n, () => S.face === f, () => { mark(); S.face = f; S.mo = { ...m }; play('click'); dirty = true; bump(0.7); refresh(); }))),
      el('h3', {}, 'Eyes'), el('div', { className: 'grid' }, ...[[null, 'Match fur'], ...gilla.EYES].map(([e, n]) => tile(live3({ kind: 'face', set: { eye: e, mo: gilla.faceMo('normal') } }), n, () => S.eye === e, () => { mark(); S.eye = e; play('click'); refresh(); putFace().catch(fail); }))),
      el('h3', {}, 'Make your own face'), mo('Open mouth', 'm', 0), mo('Scream', 's', 0), mo('Bulge eyes', 'b', 0), mo('Look sideways', 'x', -1), mo('Look up / down', 'y', -1), mo('Cross eyes', 'c', -1),
    ] : [
      el('h3', {}, 'Face'), el('div', { className: 'grid' }, ...FACES.map(([f, n], i) => {
        const t = tile(faceShot(f), n, () => S.face === f, async () => {
          mark(); S.face = f; play('click'); refresh(); try { await putFace(); bump(0.7); } catch { fail(); }
        });
        if (i >= FIRST_FACES) { const show = () => { t.style.display = allFaces || S.face === f ? '' : 'none'; }; hooks.push(show); show(); }
        return t;
      })), el('div', { className: 'row' }, more),
    ];
    if (!GILLA) { hooks.push(askShots); watchShots(FACES.map(([f]) => faceShot(f))); }
    return [...top,
      el('h3', {}, 'Mood mark'), el('div', { className: 'row' }, ...[[null, 'None'], ...(GILLA ? [['anger', 'Angry']] : [['vein', 'Angry'], ['anger', 'Shouting']]), ['puzzled', 'Puzzled']].map(([f, n]) => live2(key(n, () => { mark(); S.fx = f; play('click'); refresh(); setFx(f).catch(fail); }), () => S.fx === f))),
      el('h3', {}, 'Makeup'), el('div', { className: 'grid' }, ...KITS.map(([n, k]) => tile(live3({ kind: 'face', set: { makeup: k } }), n, () => JSON.stringify(S.makeup) === JSON.stringify(k), () => { mark(); S.makeup = copy(k); doll('equip2'); bump(0.6); }))), el('div', { className: 'row', style: 'margin-top:12px' }, key('Wash off', () => { if (!Object.keys(S.makeup).length) return play('error'); mark(); S.makeup = {}; doll('remove'); }, 'small')),
      ...PARTS.flatMap(part),
    ];
  },
  wear() {
    const list = el('div', { className: 'grid' }), tools = el('div'), tagBox = GILLA && el('div', {}, ...nameControls('Name tag'), ...rankControls());
    const holdSide = () => (sub === 'holdL' ? 'L' : sub === 'holdR' ? 'R' : null);
    const fill = () => {
      if (GILLA) { const on = sub === 'tag' && !query.trim(); tagBox.hidden = !on; list.hidden = on; if (on) return; }
      marks = marks.filter(([n]) => !list.contains(n));
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = g.man.items.filter((i) => i.slot !== 'fur' && (words.length ? words.every((w) => i.name.toLowerCase().includes(w)) : i.slot === SLOTS.find((s) => s[0] === sub)[2] && (i.slot !== 'hold' || !!i.chest === (sub === 'chest'))));
      if (sub === 'vr' && !words.length) {
        const all = g.man.items.filter((i) => i.vr);
        list.replaceChildren(el('h3', {}, 'Headsets'), ...all.filter((i) => i.slot === 'face').map((i) => tile(onMe(i, 'face'), i.name, () => S.worn.face === i.id, () => wear('face', i.id))),
          el('h3', {}, 'Controllers, both hands'), ...all.filter((i) => i.slot === 'hold').map((i) => tile(onMe(i, 'both'), i.name, () => inHands(i.id), () => pair(i.id))));
        return;
      }
      list.replaceChildren(...hits.map((i) => {
        const slot = i.slot === 'hold' ? (i.chest ? 'chest' : holdSide() ? sub : 'holdR') : i.slot;
        return tile(onMe(i, slot), i.name, () => S.worn[slot] === i.id, () => { if (sub !== slot) { sub = slot; refresh(); } wear(slot, i.id); });
      }));
      if (!hits.length) list.append(el('p', { className: 'empty' }, 'Nothing matches. Try a shorter word.'));
    };
    let shown;
    const twist = () => {
      const s = holdSide(), id = s && S.worn['hold' + s]; if (shown === (id || '') + s) return; shown = (id || '') + s; tools.replaceChildren();
      if (!id) return;
      const set = (k) => (v) => { S.tweak[s][k] = v; tweakHold(s); };
      tools.append(el('div', { className: 'tweak' }, slider('Tilt', -180, 180, 5, () => S.tweak[s].tilt || 0, set('tilt')), slider('Spin', -180, 180, 5, () => S.tweak[s].spin || 0, set('spin')),
        el('div', { className: 'row' }, live2(key('Flip', () => { mark(); S.tweak[s].flip = !S.tweak[s].flip; play('click2'); tweakHold(s); refresh(); }, 'small'), () => S.tweak[s].flip))));
    };
    const tabs = el('div', { className: 'sub' }, ...SLOTS.map(([s, n]) => live2(el('button', { type: 'button', onclick: () => { sub = s; query = ''; find.value = ''; play('tab', 0.35); fill(); refresh(); $('#body').scrollTop = 0; } }, n), () => sub === s)));
    hooks.push(() => SLOTS.forEach(([s], i) => tabs.children[i].classList.toggle('has', s === 'tag' ? !!(S.tag || rankOn()) : s === 'vr' ? Object.values(S.worn).some((id) => g.byId.get(id)?.vr) : !!S.worn[s])), twist);
    const find = el('input', { type: 'search', placeholder: 'Search all cosmetics', 'aria-label': 'Search all cosmetics', value: query, oninput: () => { query = find.value; fill(); } });
    const off = key('Take all off', () => { if (!Object.keys(S.worn).length) return play('error'); mark(); S.worn = {}; play('remove'); refresh(); apply(); bump(-0.8); }, 'small');
    fill(); hooks.at(-2)(); twist();
    return [tabs, el('div', { className: 'find' }, find, off), tools, ...(GILLA ? [tagBox] : []), list];
  },
  pose() {
    const rows = Math.ceil(POSES.length / 4), card = (p) => { const i = POSES.indexOf(p); return tile(
      live3({ kind: 'pose', pose: p }, el('i', { style: `background-image:url(${THUMBS}poses.webp);background-size:400% ${rows * 100}%;background-position:${i % 4 / 3 * 100}% ${Math.floor(i / 4) / (rows - 1) * 100}%` })),
      p.name, () => S.poseId === p.id, () => { mark(); S.poseId = p.id; S.pose = poseOf(p.id); S.cam = { ...p.cam }; if (animOf(S.anim)?.full) S.anim = null; play('whoosh', 0.4); bump(0.6); refresh(); }); };
    const hand = (s, n) => [el('h3', {}, n),
      slider('Point finger', 0, 1, 0.05, () => S.pose[s].i, (v) => { S.pose[s].i = v; }, (v) => Math.round(v * 100)),
      slider('Other finger', 0, 1, 0.05, () => S.pose[s].f, (v) => { S.pose[s].f = v; }, (v) => Math.round(v * 100)),
      slider('Thumb', 0, 1, 0.05, () => S.pose[s].th, (v) => { S.pose[s].th = v; }, (v) => Math.round(v * 100)),
      slider('Bend wrist', -90, 90, 5, () => S.pose[s].h[0], (v) => { S.pose[s].h[0] = v; }),
      slider('Turn wrist', -180, 180, 5, () => S.pose[s].h[1], (v) => { S.pose[s].h[1] = v; }),
      slider('Reach forward', -0.3, 0.8, 0.02, () => S.pose[s].t[2], (v) => { S.pose[s].t[2] = v; }, (v) => Math.round(v * 100))];
    return [
      el('h3', {}, 'Poses'), el('div', { className: 'grid' }, ...POSES.filter((p) => !p.fun).map(card)),
      el('h3', {}, 'Funny poses'), el('div', { className: 'grid' }, ...POSES.filter((p) => p.fun).map(card)),
      el('h3', {}, 'Make your own'), el('p', { className: 'empty', style: 'padding:0;margin:0 0 14px' }, 'Drag the Head and Hand circles on the picture, then adjust here.'),
      slider('Turn body', -60, 60, 1, () => S.pose.torso[1], (v) => { S.pose.torso[1] = v; }),
      slider('Lean', -40, 40, 1, () => S.pose.torso[2], (v) => { S.pose.torso[2] = v; }),
      slider('Tilt head', -45, 45, 1, () => S.pose.head[2], (v) => { S.pose.head[2] = v; }),
      ...hand('R', 'Right hand'), ...hand('L', 'Left hand'),
    ];
  },
  animate() {
    const go = (id) => {
      mark(); play(id ? 'whoosh' : 'click', 0.4); const old = animOf(S.anim), a = animOf(id); S.anim = id;
      if (a?.full) S.cam = { ...POSES.find((p) => p.id === a.pose).cam }; else if (old?.full) S.cam = { ...(POSES.find((p) => p.id === S.poseId) || POSES[0]).cam };
      startAnim(); refresh();
    };
    const card = (a) => tile(live3({ kind: 'anim', anim: a }, el('i', { className: 'reel', style: `background-image:url(${THUMBS}anims.webp);--row:${ANIMS.indexOf(a) / (ANIMS.length - 1) * 100}%;--dur:${a.dur}s;--rows:${ANIMS.length}` })), a.name, () => S.anim === a.id, () => go(S.anim === a.id ? null : a.id));
    return [
      el('div', { className: 'row', style: 'margin-bottom:18px' }, key('Save GIF', openGif, 'go'), live2(key('Stop', () => go(null)), () => !S.anim)),
      slider('Speed', 0.4, 2, 0.1, () => S.speed, (v) => { S.speed = v; }, (v) => v.toFixed(1) + 'x'),
      el('h3', {}, 'Full moves'), el('div', { className: 'grid' }, ...ANIMS.filter((a) => a.full).map(card)),
      el('h3', {}, 'Moves that keep your pose'), el('div', { className: 'grid' }, ...ANIMS.filter((a) => !a.full).map(card)),
    ];
  },
  shaders() {
    const none = el('canvas'), shots = LOOKS.map((l) => [el('canvas'), l]);
    const paint = () => {
      const n = 200, t = el('canvas'); t.width = t.height = n; const on = S.lookOn; S.lookOn = 'all';
      for (const [c, l] of [[none, null], ...shots]) { c.width = c.height = n; const amt = S.lookAmt; S.lookAmt = 1; try { compose(t.getContext('2d'), n, 0.2, l); } finally { S.lookAmt = amt; } c.getContext('2d').drawImage(t, 0, 0); }
      S.lookOn = on; dirty = true;
    };
    const set = (id) => { mark(); S.look = S.look === id ? null : id; play(S.look ? 'equip2' : 'click'); dirty = true; bump(0.4); refresh(); };
    setTimeout(() => { if (none.isConnected && live) paint(); }, 30);
    return [
      el('div', { className: 'grid' }, tile(none, 'None', () => !S.look, () => { if (S.look) set(S.look); }), ...shots.map(([c, l]) => tile(c, l.name, () => S.look === l.id, () => set(l.id)))),
      el('h3', {}, 'Adjust'), slider('Strength', 0.1, 1, 0.05, () => S.lookAmt, (v) => { S.lookAmt = v; }, (v) => Math.round(v * 100)),
      el('div', { className: 'row' }, ...[['all', 'Whole picture'], ['monke', 'Monke only']].map(([k, n]) => live2(key(n, () => { mark(); S.lookOn = k; play('click'); dirty = true; refresh(); }), () => S.lookOn === k))),
    ];
  },
  scene() {
    const set = (o, snd = 'click') => { mark(); Object.assign(S.bg, o); play(snd); dirty = true; refresh(); };
    const colour = (k, n) => { const c = el('input', { type: 'color', value: S.bg[k], oninput: () => { mark('c' + k); S.bg.type = 'fill'; S.bg[k] = c.value; dirty = true; refresh(); } }); hooks.push(() => { c.value = S.bg[k]; }); return el('label', { className: 'c' }, c, n); };
    return [
      el('h3', {}, 'Your own background'), el('div', { className: 'row' }, key('Upload image', () => { play('open'); $('#file').click(); }, 'go'), upload && live2(key('Use my upload', () => set({ type: 'upload' })), () => S.bg.type === 'upload')),
      el('h3', {}, 'Places'), el('div', { className: 'grid' }, ...BGS.map(([b, n]) => tile(live3({ kind: 'scene', image: () => picture(`bg/${b}_t.webp`) }, el('img', { src: `bg/${b}_t.webp`, alt: '', loading: 'lazy' })), n, () => S.bg.type === 'img' && S.bg.id === b, () => set({ type: 'img', id: b, zoom: 1, x: 0.5, y: 0.5 })))),
      el('h3', {}, 'Plain colours'), el('div', { className: 'grid', style: '--w:64px' }, ...FILLS.map(([a, b]) => live2(el('button', { className: 'tile', type: 'button', 'aria-label': `Colour ${a} to ${b}`, onclick: () => set({ type: 'fill', a, b }) }, live3({ kind: 'scene', image: async () => ({ a, b }) }, el('span', { className: 'dot', style: `background:linear-gradient(${a},${b})` }))), () => S.bg.type === 'fill' && S.bg.a === a && S.bg.b === b))),
      el('div', { className: 'row', style: 'margin-top:14px' }, colour('a', 'Top'), colour('b', 'Bottom'), live2(key('See-through', () => set({ type: 'none' })), () => S.bg.type === 'none')),
      el('h3', {}, 'Adjust'),
      slider('Blur', 0, 30, 1, () => S.bg.blur, (v) => { S.bg.blur = v; }), slider('Zoom', 1, 3, 0.05, () => S.bg.zoom, (v) => { S.bg.zoom = v; }, (v) => v.toFixed(1)),
      slider('Left / right', 0, 1, 0.01, () => S.bg.x, (v) => { S.bg.x = v; }, (v) => Math.round(v * 100)), slider('Up / down', 0, 1, 0.01, () => S.bg.y, (v) => { S.bg.y = v; }, (v) => Math.round(v * 100)),
      slider('Darken', 0, 80, 1, () => S.bg.dim, (v) => { S.bg.dim = v; }), slider('White outline', 0, 16, 1, () => S.outline, (v) => { S.outline = v; }),
      el('h3', {}, 'Drop shadow'), slider('Darkness', 0, 100, 5, () => S.shadow.a, (v) => { S.shadow.a = v; }), slider('Softness', 0, 60, 1, () => S.shadow.blur, (v) => { S.shadow.blur = v; }), slider('Distance', 0, 80, 1, () => S.shadow.dist, (v) => { S.shadow.dist = v; }),
      ...(GILLA ? [] : nameControls('Name on chest')),
    ];
  },
};
function setCode(c, key = '') {
  if (S.code === c && !fixedFur()) { play('click', 0.4); return; }
  mark(key); const had = fixedFur(); S.code = c; if (had) S.fur = null; play(key ? 'tick' : pick(['click', 'click2']), 0.5); g.setColor(hex(c)); if (had) g.setFur(null).then(() => { dirty = true; }); bump(key ? 0.2 : 0.5); refresh();
}
function show(t) {
  const was = playing(); tab = t; if (playing() && !was) startAnim(); marks = marks.filter(([n]) => n.id === 'circle'); hooks = [];
  for (const b of $('#tabs').children) { const on = b.dataset.t === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
  $('#body').replaceChildren(...PANELS[t]().filter(Boolean)); $('#body').scrollTop = 0; $('#body').setAttribute('aria-labelledby', 'tab-' + t);
  $('#handles').hidden = t !== 'pose'; dirty = true;
}
$('#tabs').append(...TABS.map(([t, n]) => el('button', { type: 'button', role: 'tab', id: 'tab-' + t, 'data-t': t, onclick: () => { play('tab', 0.4); show(t); } }, n)));
$('#tabs').addEventListener('keydown', (e) => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
  const i = (TABS.findIndex((t) => t[0] === tab) + d + TABS.length) % TABS.length; show(TABS[i][0]); $('#tabs').children[i].focus(); play('tab', 0.4);
});

let dragging = false;
const ptrs = new Map();
view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('pointerdown', (e) => { if (!live) return; if (!ptrs.size) mark('cam'); ptrs.set(e.pointerId, [e.clientX, e.clientY]); view.setPointerCapture(e.pointerId); dragging = true; });
view.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1], c = S.cam, unit = 2 * c.dist * Math.tan(14 * Math.PI / 180) / view.clientWidth;
  if (ptrs.size === 2) {
    const o = [...ptrs].find(([id]) => id !== e.pointerId)[1];
    const a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
    c.dist = clamp(c.dist * a / Math.max(b, 1), 0.9, 6); c.x -= dx * unit / 2; c.y += dy * unit / 2;
  } else if (e.buttons & 2 || e.shiftKey) { c.x -= dx * unit; c.y += dy * unit; }
  else { c.yaw -= dx * 0.4; c.pitch = clamp(c.pitch + dy * 0.3, -60, 80); }
  c.x = clamp(c.x, -1.2, 1.2); c.y = clamp(c.y, -0.8, 1.4);
  ptrs.set(e.pointerId, [e.clientX, e.clientY]); persist();
});
const lift = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) dragging = false; };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
view.addEventListener('wheel', (e) => { e.preventDefault(); mark('zoom'); S.cam.dist = clamp(S.cam.dist * Math.exp(clamp(e.deltaY, -120, 120) * 0.0012), 0.9, 6); }, { passive: false });

for (const h of document.querySelectorAll('.handle')) {
  const k = h.dataset.h; let at = null;
  const move = (dx, dy) => {
    S.poseId = 'custom';
    if (k === 'head') { S.pose.head[1] = clamp(S.pose.head[1] + dx * 0.5, -80, 80); S.pose.head[0] = clamp(S.pose.head[0] + dy * 0.4, -45, 45); }
    else {
      const w = g.b['hand.' + k].getWorldPosition(new THREE.Vector3());
      const depth = -w.applyMatrix4(cam3.matrixWorldInverse).z, u = 2 * depth * Math.tan(14 * Math.PI / 180) / view.clientWidth;
      const r = new THREE.Vector3().setFromMatrixColumn(cam3.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam3.matrixWorld, 1);
      const t = new THREE.Vector3(...S.pose[k].t).addScaledVector(r, dx * u).addScaledVector(up, -dy * u);
      const sh = g.b['upper_arm.' + k].getWorldPosition(new THREE.Vector3()); t.sub(sh).clampLength(0.14, g.reach).add(sh);
      S.pose[k].t = t.toArray();
    }
    refresh(); persist(); dirty = true;
  };
  h.addEventListener('pointerdown', (e) => { mark(); at = [e.clientX, e.clientY]; h.setPointerCapture(e.pointerId); play('click', 0.35); });
  h.addEventListener('pointermove', (e) => { if (!at) return; move(e.clientX - at[0], e.clientY - at[1]); at = [e.clientX, e.clientY]; });
  const end = () => { if (at) play('click2', 0.35); at = null; };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  h.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (d) { e.preventDefault(); mark('h' + k); move(...d); play('tick', 0.3); } });
}

$('#undo').onclick = () => {
  const s = history.pop(); $('#undo').disabled = !history.length; if (!s) return;
  S = JSON.parse(s); lastKey = ''; play('click2'); if (S.bg.type === 'upload' && !upload) S.bg.type = 'img'; persist(); show(tab); apply(); bump(-0.5);
};
$('#reset').onclick = () => { mark(); S = copy(DEFAULT); play('remove'); persist(); show(tab); apply(); bump(-1); toast('Fresh start. Undo brings it back.'); };
$('#mute').onclick = () => { muted = !muted; localStorage.setItem('cc-mute', muted ? '1' : '0'); muteLabel(); play('click'); };
const muteLabel = () => { $('#mute').textContent = muted ? 'Sound off' : 'Sound on'; $('#mute').setAttribute('aria-pressed', muted); };
$('#circle').onclick = () => { const off = $('#frame').classList.toggle('nocircle'); $('#circle').setAttribute('aria-pressed', !off); play('click'); };
$('#recentre').onclick = () => { mark(); S.cam = { ...(POSES.find((p) => p.id === (animOf(S.anim)?.pose || S.poseId)) || POSES[0]).cam }; play('whoosh', 0.4); };
$('#random').onclick = () => {
  mark(); play('roll');
  const items = g.man.items, of = (s) => pick(items.filter((i) => i.slot === s && !i.chest)).id, r = Math.random;
  S.code = Array.from({ length: 3 }, () => Math.floor(r() * 10)).join(''); S.fur = null; S.fx = null; S.face = r() < 0.4 && !GILLA ? 'classic' : pick(FACES)[0]; if (GILLA) { S.mo = gilla.faceMo(S.face); S.eye = null; }
  S.worn = {}; S.tweak = { L: {}, R: {} };
  if (r() < 0.8) S.worn.hat = of('hat'); if (r() < 0.45) S.worn.face = of('face'); if (r() < 0.6) S.worn.body = of('body'); else if (r() < 0.6) S.worn.badge = of('badge');
  if (r() < 0.15) S.worn.back = of('back');
  const hold = r() < 0.5, p = pick(POSES.filter((q) => !!q.hold === hold));
  if (hold) { S.worn.holdR = of('hold'); if (p.id === 'both') S.worn.holdL = of('hold'); }
  S.poseId = p.id; S.pose = poseOf(p.id); if (!animOf(S.anim)?.full) S.cam = { ...p.cam }; S.bg = { ...DEFAULT.bg, type: 'img', id: pick(BGS)[0] };
  persist(); show(tab); apply().then(() => bump(1.2));
};
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !/^(text|search)$/.test(e.target.type || '')) { e.preventDefault(); if (!$('#undo').disabled) $('#undo').click(); } });

async function useFile(f) {
  if (!f) return;
  if (!f.type.startsWith('image/')) { play('error'); return toast('Pick an image file, like a PNG or JPG.'); }
  try {
    const bm = await createImageBitmap(f), k = Math.min(1, 2560 / Math.max(bm.width, bm.height));
    const c = el('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close();
    mark(); upload = c; Object.assign(S.bg, { type: 'upload', zoom: 1, x: 0.5, y: 0.5 }); persist(); play('equip2'); bump(0.6); show('scene'); toast('Background added');
  } catch { play('error'); toast('That image could not be opened. Try a PNG or JPG.'); }
}
$('#file').onchange = (e) => { useFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragstart', (e) => e.preventDefault());
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (live && !e.dataTransfer.types.includes('text/uri-list') && e.dataTransfer.files.length) useFile(e.dataTransfer.files[0]); });

const HOMED = navigator.standalone === true && !!navigator.canShare;
let held = null;
async function give(blob, name, line) {
  const file = new File([blob], name, { type: blob.type });
  if (HOMED && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); play('save'); line.textContent = 'Done.'; return true; }
    catch (e) { line.textContent = e.name === 'AbortError' ? '' : 'Ready. Tap the button once more to save it.'; return e.name === 'AbortError'; }
  }
  const url = URL.createObjectURL(blob); el('a', { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  play('save'); line.textContent = 'Saved to your downloads.'; return true;
}
let size = 1024;
let bare = false; const isBare = () => bare || S.bg.type === 'none';
const bareRow = (box, then) => {
  const list = [[false, 'With background'], [true, 'Transparent']].map(([v, n]) => el('button', { className: 'key small', type: 'button', onclick: () => { bare = v; play('click'); sync(); then(); } }, n));
  const sync = () => { list[0].disabled = S.bg.type === 'none'; list.forEach((b, i) => b.setAttribute('aria-pressed', isBare() === !!i)); };
  $(box).append(...list); return sync;
};
$('#sizes').append(...[512, 1024, 2048].map((n) => el('button', { className: 'key small', type: 'button', 'aria-pressed': n === size, onclick: (e) => { size = n; play('click'); for (const b of $('#sizes').children) b.setAttribute('aria-pressed', b === e.currentTarget); } }, `${n} px`)));
function freeze() { const a = playing(); if (!a) { live = target(); extra = 0; } vel.fill(0); squash = squashV = 0; draw(a ? phase : 0); }
function render(n) {
  freeze();
  const c = el('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); compose(x, n, playing() ? phase : 0, lookOf(), isBare(), isBare()); dirty = true;
  const d = x.getImageData(0, 0, n, n); stamp(d.data, n); x.putImageData(d, 0, 0);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(sign(b)) : no(new Error('no image'))), 'image/png'));
}
$('#save').onclick = () => {
  play('open'); $('#saymsg').textContent = ''; $('#saver').showModal(); busy = true; syncBare(); preview();
};
function preview() {
  freeze(); const t = el('canvas'); t.width = t.height = 640; compose(t.getContext('2d'), 640, playing() ? phase : 0, lookOf(), isBare(), isBare());
  const c = $('#shot').getContext('2d'); c.clearRect(0, 0, 320, 320); c.imageSmoothingQuality = 'high'; c.drawImage(t, 0, 0, 320, 320);
}
const syncBare = bareRow('#bare', () => { $('#saymsg').textContent = ''; preview(); });
$('#dl').onclick = async () => {
  try {
    const key = `${size}${isBare()}`, blob = held?.key === key ? held.blob : await render(size);
    held = await give(blob, `${GILLA ? 'gilla' : 'monke'}-pfp-${fixedFur() ? 'special' : S.code}.png`, $('#saymsg')) ? null : { key, blob };
  } catch { play('error'); $('#saymsg').textContent = 'Could not make the picture. Try a smaller size.'; }
};
$('#copy').onclick = async () => {
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': render(size) })]); play('save'); $('#saymsg').textContent = 'Copied. Paste it anywhere.'; }
  catch { play('error'); $('#saymsg').textContent = 'This browser blocked copying. Use Download PNG.'; }
};
$('#saver').addEventListener('close', () => { held = null; busy = false; dirty = true; });
$('#shut').onclick = () => { play('click2'); $('#saver').close(); };

let gifSize = 400, gifFps = 20, gifUrl = null, gifBlob = null, job = 0;
const choose = (box, list, get, set) => $(box).append(...list.map(([v, n]) => el('button', { className: 'key small', type: 'button', 'aria-pressed': v === get(), onclick: (e) => { set(v); play('click'); for (const b of $(box).children) b.setAttribute('aria-pressed', b === e.currentTarget); } }, n)));
choose('#gsizes', [[256, '256 px'], [400, '400 px'], [512, '512 px']], () => gifSize, (v) => { gifSize = v; });
choose('#gfps', [[10, 'Choppy'], [20, 'Normal'], [25, 'Smooth']], () => gifFps, (v) => { gifFps = v; });
const syncGifBare = bareRow('#gbare', () => { if (!$('#gdl').hidden) { $('#gout').hidden = $('#gdl').hidden = true; $('#gmsg').textContent = 'Press Make GIF again.'; } });
function openGif() {
  if (!animOf(S.anim)) { play('error'); toast('Pick a move first, then save it as a GIF.'); if (tab !== 'animate') show('animate'); return; }
  play('open'); $('#gmsg').textContent = 'Pick a size, then make it.'; $('#gout').hidden = true; $('#gdl').hidden = true; $('#gbar').hidden = true; syncGifBare(); $('#gifer').showModal();
}
$('#gif').onclick = openGif;
$('#gmake').onclick = async () => {
  if (!animOf(S.anim)) return openGif();
  const a = animOf(S.anim), me = ++job, n = gifSize, delay = Math.round(100 / gifFps), count = Math.max(4, Math.round(a.dur / S.speed * 100 / delay)), bar = $('#gbar'), clear = isBare();
  $('#gmake').disabled = true; $('#gdl').hidden = true; bar.hidden = false; bar.value = 0; $('#gmsg').textContent = 'Filming...'; busy = true; play('click');
  let w;
  try {
    const c = el('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }), frames = [];
    squash = squashV = 0; vel.fill(0); const tint = glow.value, laps = a.dur / S.speed >= 4 ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const p = i / count; glow.hold = laps ? (tint + p) % 1 : (tint + 1 + 0.13 * Math.sin(p * Math.PI * 2)) % 1; const m = moment(a, p); live = m.v; extra = m.sq;
      const cut = N(); g.applyPose(unflat(live.slice(0, cut))); g.root.scale.set(1 - extra * 0.5, 1 + extra, 1 - extra * 0.5); fxFrame(p); placeCamera(roomy(live.slice(cut))); g.root.updateMatrixWorld(true); placePlate(p);
      compose(x, n, p, lookOf(), clear, clear); const d = x.getImageData(0, 0, n, n).data; stamp(d, n, 1.2, 3); frames.push(d.buffer); bar.value = (i + 1) / count * 0.5;
      if (i % 3 === 2) await new Promise((r) => setTimeout(r));
      if (me !== job) return;
    }
    busy = false; $('#gmsg').textContent = 'Building the GIF...';
    const gif = await new Promise((ok, no) => {
      w = new Worker(new URL('./gif.js', import.meta.url)); w.onerror = no;
      w.onmessage = ({ data }) => { if (me !== job) { w.terminate(); ok(null); } else if (data.gif) ok(data.gif); else bar.value = 0.5 + data.done * 0.5; };
      w.postMessage({ frames, n, delay, clear }, frames);
    });
    if (!gif || me !== job) return;
    if (gifUrl) URL.revokeObjectURL(gifUrl);
    gifBlob = new Blob([gif], { type: 'image/gif' }); gifUrl = URL.createObjectURL(gifBlob); $('#gout').src = gifUrl; $('#gout').hidden = false; $('#gdl').hidden = false;
    $('#gmsg').textContent = `Ready: ${count} frames, ${(gif.byteLength / 1048576).toFixed(1)} MB.`; play('save');
  } catch (e) { console.error(e); if (me === job) { play('error'); $('#gmsg').textContent = 'Could not make the GIF. Try a smaller size.'; } }
  finally { w?.terminate(); if (me === job) { busy = false; bar.hidden = true; $('#gmake').disabled = false; dirty = true; } }
};
$('#gdl').onclick = () => give(gifBlob, `${GILLA ? 'gilla' : 'monke'}-${S.anim}.gif`, $('#gmsg'));
$('#gshut').onclick = () => { job++; play('click2'); $('#gifer').close(); };
$('#gifer').addEventListener('close', () => { if ($('#gifer').open) return; job++; busy = false; $('#gmake').disabled = false; dirty = true; });

(async () => {
  try {
    gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.setPixelRatio(1); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
    await g.load();
  } catch (e) {
    console.error(e); $('#load span').textContent = location.protocol === 'file:' ? 'Open this with the Start file, not by double-clicking the page.' : 'The 3D view could not start. Reload, or try another browser.'; return;
  }
  scene.add(g.root); lights = makeLights(scene);
  const bySlot = {};
  for (const i of g.man.items) (bySlot[i.vr ? 'vr' : i.slot] ||= []).push(i.id);
  for (const [s, ids] of Object.entries(bySlot)) ids.forEach((id, i) => { thumbIndex[s + id] = { i, rows: Math.ceil(ids.length / 14) }; });
  for (const [s, id] of Object.entries(S.worn)) if (!g.byId.has(id)) delete S.worn[s];
  if (S.fur && !(GILLA ? [...gilla.SKINS, ...gilla.TAGGERS].map((k) => k[0]) : ['lava', 'ice', 'rock']).includes(S.fur) && !g.byId.has(S.fur)) S.fur = null;
  look3 = previews({ twin: GILLA ? new gilla.Gilla() : new Gorilla(), main: g, gl, idle: () => live && !busy && !dressing, state: () => S, hex, paint: GILLA ? gilla.paint : paint, sample, poses: POSES, GILLA });
  live = target(); vel = new Array(live.length).fill(0);
  if (HOMED) $('#dl').textContent = $('#gdl').textContent = 'Save or share';
  $('#undo').disabled = true; muteLabel(); show('colour');
  await apply(); draw(); startAnim(); bump(1.4); $('#load').classList.add('gone');
  requestAnimationFrame(tickFrame);
})();

const libraryKey=GILLA?'gl-chars':'cc-chars';
const library=$('#library'),statusLine=$('#libraryStatus');
function entries(){
  const list=JSON.parse(localStorage.getItem(libraryKey)||'[]');
  if(!Array.isArray(list))throw Error('Invalid character list');
  return list;
}
function listCharacters(){
  try{
    const list=entries();
    statusLine.textContent=list.length?'Select a name to load a design.':'Save your current design here.';
    $('#characterList').replaceChildren(...list.map(c=>el('div',{},
      el('img',{src:c.shot,alt:''}),
      key(c.name,async()=>{
        mark();S=valid(copy(c.s));lastKey='';persist();show(tab);library.close();await apply();bump(.5);
      }),
      key('Play',()=>{
        localStorage.setItem('bb-character',c.id);
        location.href='play.html?from='+(GILLA?'gilla':'gtag');
      }),
      key('Delete',()=>{
        if(!confirm('Delete '+c.name+'?'))return;
        try{localStorage.setItem(libraryKey,JSON.stringify(entries().filter(o=>o.id!==c.id)));listCharacters()}
        catch{statusLine.textContent='Could not delete the character.'}
      })
    )));
  }catch{statusLine.textContent='Could not read the character library.'}
}
$('#characters').onclick=()=>{listCharacters();library.showModal()};
$('#newCharacter').onsubmit=e=>{
  e.preventDefault();
  const field=$('#characterName'),name=field.value.trim();
  if(!name)return;
  try{
    freeze();
    const c=el('canvas',{width:128,height:128});
    compose(c.getContext('2d'),128,playing()?phase:0);dirty=true;
    const item={id:crypto.randomUUID(),name,s:copy(S),shot:c.toDataURL('image/webp',.84)};
    localStorage.setItem(libraryKey,JSON.stringify([item,...entries()]));
    field.value='';listCharacters();
    statusLine.textContent=S.bg.type==='upload'?'Saved. Uploaded backgrounds are session-only.':'Saved '+name;
  }catch{statusLine.textContent='Could not save. Check browser storage and try again.'}
};
