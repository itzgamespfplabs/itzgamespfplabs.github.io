import * as THREE from '../lib/three.module.js';

const V = (a) => new THREE.Vector3(...a);
const D2R = Math.PI / 180;
const quat = (e) => new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0] * D2R, e[1] * D2R, e[2] * D2R, 'YXZ'));
const base = new URL('../', import.meta.url).href;

function frame(dir, normal) {
  const y = dir.clone().normalize();
  const x = normal.clone().addScaledVector(y, -normal.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
}

function basis(f, p) {
  const x = V(f).normalize(), y = V(p); y.addScaledVector(x, -y.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
}

const BOOTS = /HAND_BOOTS|ShoesHiTop|DinoFeet/;
const texCache = new Map();
export function loadTex(url, repeat = true) {
  if (!texCache.has(url)) texCache.set(url, new THREE.TextureLoader().loadAsync(url).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }).catch((e) => { texCache.delete(url); throw e; }));
  return texCache.get(url);
}

export const ROCK_RED = [1.12, .014, .006];
const zoomed = new Map();
export function skinTex(kind, repeat) {
  const k = kind + repeat;
  if (!zoomed.has(k)) zoomed.set(k, loadTex(base + `assets/tex/${kind === 'lava' ? 'lavasmall' : 'dirtstones'}.png`).then((t) => { const n = t.clone(); n.repeat.set(repeat, repeat); n.needsUpdate = true; return n; }).catch((e) => { zoomed.delete(k); throw e; }));
  return zoomed.get(k);
}

export const glow = { value: 0, hold: null };
const STOPS = [[0, .16, .85], [.42, .02, .8], [.85, .02, .06], [.9, .22, .01], [.75, .6, .02], [.04, .6, .08], [0, .5, .62]];
function shine(o) {
  const before = o.onBeforeCompile, key = o.customProgramCacheKey();
  o.onBeforeCompile = (s, r) => {
    before.call(o, s, r); s.uniforms.uGlow = glow;
    s.vertexShader = 'uniform float uGlow;varying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=uGlow+normal.y*.11+(determinant(mat3(modelMatrix))<0.?.29:0.);');
    s.fragmentShader = `varying float vGlow;\nvec3 glowAt(float t){vec3 c[${STOPS.length}];${STOPS.map((c, i) => `c[${i}]=vec3(${c.map((v) => v.toFixed(3)).join(',')});`).join('')}float f=fract(t)*${STOPS.length}.;int i=int(f);int j=i+1;if(j>=${STOPS.length})j=0;return mix(c[i],c[j],smoothstep(0.,1.,fract(f)));}\n` + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=glowAt(vGlow);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.3;');
  };
  o.customProgramCacheKey = () => key + 'glow';
}

export const REST_POSE = {
  torso: [0, 0, 0], head: [0, 0, 0], y: 0,
  L: { t: [0.27, -0.38, 0.03], h: [0, 0, 0], p: [0.4, 0, -1], f: 0.1, i: 0.1, th: 0 },
  R: { t: [-0.27, -0.38, 0.03], h: [0, 0, 0], p: [-0.4, 0, -1], f: 0.1, i: 0.1, th: 0 },
};
export const clonePose = (p) => JSON.parse(JSON.stringify(p));

const books = {}, book = (url, read) => books[url] ||= fetch(url).then(read).catch((e) => { delete books[url]; throw e; });
export class Gorilla {
  constructor() {
    this.root = new THREE.Group();
    this.worn = new Map();
    this.pose = clonePose(REST_POSE);
    this.packs = new Map();
    this.mats = new Map();
    this.token = {};
    this.dir = 'assets/'; this.bin = 'gorilla.bin'; this.reach = 0.82;
  }

  async load() {
    const [man, buf] = await Promise.all([
      book(base + this.dir + 'manifest.json', (r) => r.json()),
      book(base + this.dir + this.bin, (r) => r.arrayBuffer()),
    ]);
    this.man = man;
    this.byId = new Map(man.items.map((i) => [i.id, i]));
    const g = man.gorilla;

    this.bones = g.bones.map((b) => { const o = new THREE.Bone(); o.name = b.n; return o; });
    this.rest = {};
    g.bones.forEach((b, i) => {
      this.rest[b.n] = { h: V(b.h), t: V(b.t) };
      const p = b.p >= 0 ? g.bones[b.p].h : [0, 0, 0];
      this.bones[i].position.set(b.h[0] - p[0], b.h[1] - p[1], b.h[2] - p[2]);
      (b.p >= 0 ? this.bones[b.p] : this.root).add(this.bones[i]);
    });
    this.b = Object.fromEntries(this.bones.map((b) => [b.name, b]));
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);

    const geo = new THREE.BufferGeometry();
    const f = (o, n, s) => new THREE.BufferAttribute(new Float32Array(buf, o, n * s), s);
    geo.setAttribute('position', f(g.pos, g.nv, 3));
    geo.setAttribute('normal', f(g.nor, g.nv, 3));
    geo.setAttribute('uv', f(g.uv, g.nv, 2));
    geo.setAttribute('uv1', f(g.uv2, g.nv, 2));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, g.j, g.nv * 4), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, g.w, g.nv * 4), 4, true));
    const total = g.groups.reduce((a, b) => a + b, 0);
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, g.idx, total), 1));
    let s = 0;
    g.groups.forEach((n, i) => { geo.addGroup(s, n, i); s += n; });

    if (g.morphs) { geo.morphAttributes.position = g.morphs.map((o) => f(o, g.nv, 3)); geo.morphTargetsRelative = true; }
    const mats = await this.dress(geo);
    this.mesh = new THREE.SkinnedMesh(geo, mats);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.root.add(this.mesh);
    this.mesh.bind(this.skeleton, new THREE.Matrix4());

    this.grip = {}; this.hq = {};
    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? 1 : -1, h = this.rest['hand.' + side].h, down = basis([0, -1, 0], [-sx, 0, 0]), o = new THREE.Group();
      this.hq[side] = new THREE.Quaternion();
      if (g.morphs) {
        const d = this.rest['f_index_02_' + side].h.clone().add(this.rest['f_middle_02_' + side].h).multiplyScalar(0.5).sub(h), n = new THREE.Vector3(-d.y, d.x, 0).multiplyScalar(-1);
        this.hq[side].copy(basis(d.toArray(), n.multiplyScalar(n.x * sx > 0 ? -1 : 1).toArray()).multiply(down.invert()));
        o.position.set(-sx * 0.03, -0.075, 0.005).applyQuaternion(this.hq[side]);
      } else o.position.set(sx * 0.252 - h.x, -0.505 - h.y, -0.022 - h.z);
      o.quaternion.copy(this.hq[side]).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
      this.b['hand.' + side].add(o);
      this.grip[side] = o;
    }
    this.applyPose(this.pose);
    return this;
  }

  async dress() {
    const [face, fur] = await Promise.all([loadTex(base + 'faces/classic.png'), loadTex(base + 'assets/tex/lightfur.png')]);
    this.fur = fur;
    const M = (o) => new THREE.MeshLambertMaterial(o);
    this.faceMat = M({ map: face });
    this.chestMat = M({ map: fur });
    this.bodyMat = M({ map: fur, color: 0xffffff });
    return [this.faceMat, this.chestMat, this.bodyMat];
  }

  applyPose(p) {
    this.pose = p;
    const b = this.b, R = this.rest;
    const tq = quat(p.torso);
    b.torso.quaternion.copy(tq);
    b.torso.position.set(0, p.y || 0, 0);
    b.head.quaternion.copy(quat(p.head));
    for (const s of ['L', 'R']) {
      const a = p[s], sx = s === 'L' ? 1 : -1;
      const S0 = R['upper_arm.' + s].h, E0 = R['forearm.' + s].h, H0 = R['hand.' + s].h;
      const S = S0.clone().applyQuaternion(tq).add(b.torso.position);
      const la = E0.distanceTo(S0), lb = H0.distanceTo(E0);
      const to = V(a.t).sub(S);
      const d = THREE.MathUtils.clamp(to.length(), 0.12, (la + lb) * 0.999);
      to.normalize();
      const pole = V(a.p).applyQuaternion(tq);
      const side = pole.clone().addScaledVector(to, -pole.dot(to));
      if (side.lengthSq() < 1e-6) side.set(0, 0, -1);
      side.normalize();
      const ca = THREE.MathUtils.clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1);
      const E = to.clone().multiplyScalar(la * ca).addScaledVector(side, la * Math.sqrt(1 - ca * ca)).add(S);
      const H = to.clone().multiplyScalar(d).add(S);
      const n0 = new THREE.Vector3().crossVectors(E0.clone().sub(S0), H0.clone().sub(S0));
      const n1 = new THREE.Vector3().crossVectors(E.clone().sub(S), H.clone().sub(S));
      if (n1.lengthSq() < 1e-10) n1.crossVectors(side, to);
      const qu = frame(E.clone().sub(S), n1).multiply(frame(E0.clone().sub(S0), n0).invert());
      const qf = frame(H.clone().sub(E), n1).multiply(frame(H0.clone().sub(E0), n0).invert());
      const he = a.h;
      const Q = this.hq[s], Qi = Q.clone().invert(), like = (q) => Q.clone().multiply(q).multiply(Qi);
      let qh = a.w ? quat(he) : qf.clone().multiply(quat(he));
      const holds = !a.snowGrip && this.worn.get('hold' + s)?.item.space === 'hand';
      const d2 = holds ? [[sx * 0.12, 0.04, 1], [-sx, 0, 0.12]] : a.d;
      if (d2) qh = basis(d2[0], d2[1]).multiply(basis([0, -1, 0], [-sx, 0, 0]).invert()).multiply(quat(he)).multiply(Qi);
      b['upper_arm.' + s].quaternion.copy(tq.clone().invert().multiply(qu));
      b['forearm.' + s].quaternion.copy(qu.clone().invert().multiply(qf));
      b['hand.' + s].quaternion.copy(qf.clone().invert().multiply(qh));
      const g = !a.snowGrip && this.worn.has('hold' + s) && this.gripOf(s);
      const f = g ? Math.max(a.f, g) : a.f, i = g ? Math.max(a.i, g) : a.i, th = g ? Math.max(a.th, g) : a.th;
      for (const [n, c] of [['f_index', i], ['f_middle', f]]) {
        for (const [k, m] of [['01', 62], ['02', 74], ['03', 58]]) b[`${n}_${k}_${s}`].quaternion.copy(like(quat([0, 0, -sx * m * c])));
      }
      b['thumb_01_' + s].quaternion.copy(like(quat([12 * th, -sx * 38 * th, 0])));
      b['thumb_02_' + s].quaternion.copy(like(quat([18 * th, -sx * 30 * th, 0])));
      b['thumb_03_' + s].quaternion.copy(like(quat([14 * th, -sx * 22 * th, 0])));
      const tuck = BOOTS.test(this.worn.get('hands')?.id || '') ? 0.3 : 1;
      for (const n of ['f_index_01_', 'f_middle_01_', 'thumb_01_']) b[n + s].scale.setScalar(tuck);
      this.hand = this.hand || {}; this.hand[s] = H;
    }
  }

  gripOf(s) { const w = this.worn.get('hold' + s); return w && w.item.space === 'hand' ? (w.item.g === 'compact' ? 0.55 : 0.85) : 0; }

  setColor(hex) { this.color = new THREE.Color(hex); if (!this.special) this.bodyMat.color.copy(this.color); }

  async setFace(name, paint) {
    const k = (this.token.facePic = {});
    const t = await loadTex(base + `faces/${name}.png`);
    if (this.token.facePic !== k) return;
    const c = paint?.(t.image), old = this.painted; this.painted = null;
    if (c) { const n = (this.painted = t.clone()); n.source = new THREE.Source(c); n.needsUpdate = true; }
    this.faceMat.map = this.painted || t; this.faceMat.needsUpdate = true; old?.dispose();
  }

  async setFur(kind) {
    const k = (this.token.furSkin = {});
    let body = this.fur, chest = this.fur, cc = [1, 1, 1], ch = 0, special = !!kind;
    if (kind === 'lava' || kind === 'rock') body = await skinTex(kind, kind === 'lava' ? 2.4 : 2);
    else if (kind === 'ice') body = await loadTex(base + 'assets/tex/iceberg1.png');
    else if (kind && this.byId.has(kind)) {
      const f = this.byId.get(kind).fur;
      body = await loadTex(base + `assets/tex/${f.body}.webp`);
      if (f.chest) chest = await loadTex(base + `assets/tex/${f.chest}.webp`); else chest = null;
      cc = f.chestc; ch = 1;
    } else special = false;
    if (this.token.furSkin !== k) return;
    this.special = special;
    const chan = (t, c) => { if (!t || t.channel === c) return t; const n = t.clone(); n.channel = c; return n; };
    this.bodyMat.map = chan(body, ch);
    this.chestMat.map = chan(chest, ch);
    this.chestMat.color.setRGB(...cc);
    this.bodyMat.color.copy(special ? new THREE.Color(1, 1, 1) : this.color || new THREE.Color(1, 1, 1));
    if (kind === 'rock') this.bodyMat.color.setRGB(...ROCK_RED);
    this.bodyMat.emissive.set(kind === 'lava' ? 0xffffff : 0);
    this.bodyMat.emissiveMap = kind === 'lava' ? this.bodyMat.map : null;
    this.bodyMat.emissiveIntensity = 0.7;
    this.bodyMat.needsUpdate = this.chestMat.needsUpdate = true;
  }

  pack(n) {
    if (!this.packs.has(n)) this.packs.set(n, fetch(base + this.dir + `packs/${n}.bin`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .catch((e) => { this.packs.delete(n); throw e; }));
    return this.packs.get(n);
  }

  async material(i) {
    if (!this.mats.has(i)) this.mats.set(i, (async () => {
      const m = this.man.mats[i];
      const o = new (m.metal || m.gloss ? THREE.MeshPhongMaterial : THREE.MeshLambertMaterial)({ side: m.cull ? THREE.FrontSide : THREE.DoubleSide });
      o.shadowSide = THREE.DoubleSide;
      o.color.setRGB(...m.c);
      if (m.t) o.map = await loadTex(base + this.dir + `tex/${m.t}.webp`);
      if (this.dir !== 'assets/' && o.map) { o.map.magFilter = THREE.LinearFilter; o.map.needsUpdate = true; }
      if (m.metal) { o.specular.set(0xb8a070); o.shininess = 45; o.color.multiplyScalar(1.25); }
      if (m.gloss) { o.specular.set(0x34383f); o.shininess = 34; }
      if (m.vr) this.finish?.(o);
      if (m.glow) shine(o);
      if (Array.isArray(m.e)) o.emissive.setRGB(...m.e);
      else if (m.e) { o.emissiveMap = await loadTex(base + `assets/tex/${m.e}.webp`); o.emissive.set(0xffffff); }
      if (m.mode === 'cutout') o.alphaTest = 0.5;
      if (m.mode === 'blend') { o.transparent = true; o.opacity = m.a; o.depthWrite = false; }
      return o;
    })().catch((e) => { this.mats.delete(i); throw e; }));
    return this.mats.get(i);
  }

  async build(item) {
    const [buf, mats] = await Promise.all([this.pack(item.pack), Promise.all(item.parts.map((p) => this.material(p.m)))]);
    return item.parts.map((p, n) => {
      const q = new Uint16Array(buf, p.p, p.n * 3), pos = new Float32Array(p.n * 3);
      for (let i = 0; i < pos.length; i++) pos[i] = item.lo[i % 3] + (q[i] / 65535) * item.ex[i % 3];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, p.no, p.n * 3), 3, true));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, p.u, p.n * 2), 2));
      geo.setIndex(new THREE.BufferAttribute(p.n < 65536 ? new Uint16Array(buf, p.i, p.k) : new Uint32Array(buf, p.i, p.k), 1));
      let o;
      if (p.j !== undefined) {
        geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, p.j, p.n * 4), 4));
        geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, p.w, p.n * 4), 4, true));
        o = new THREE.SkinnedMesh(geo, mats[n]);
        o.bind(this.skeleton, new THREE.Matrix4());
      } else o = new THREE.Mesh(geo, mats[n]);
      if (this.man.mats[p.m].glow) o.onBeforeRender = () => { glow.value = glow.hold ?? performance.now() / 9000 % 1; };
      o.frustumCulled = false;
      o.castShadow = this.man.mats[p.m].mode !== 'blend';
      o.receiveShadow = true;
      return o;
    });
  }

  async wear(slot, id) {
    const k = (this.token[slot] = {});
    const cur = this.worn.get(slot);
    if (cur && cur.id === id) return cur.group;
    const item = id && this.byId.get(id);
    const objs = item ? await this.build(item) : [];
    if (this.token[slot] !== k) return null;
    const old = this.worn.get(slot);
    if (old) { old.group.removeFromParent(); old.objs.forEach((o) => o.geometry.dispose()); this.worn.delete(slot); }
    if (!item) { this.applyPose(this.pose); return null; }
    const group = new THREE.Group();
    group.add(...objs);
    if (item.mirror && slot === 'holdR') objs.forEach((o) => { o.scale.x = -1; });
    if (item.space === 'hand') (this.grip[slot === 'holdL' ? 'L' : 'R']).add(group);
    else if (item.space === 'head' || item.space === 'torso') {
      const bn = this.b[item.space], h = this.rest[item.space].h;
      objs.forEach((o) => o.position.copy(h).negate());
      bn.add(group);
    } else this.root.add(group);
    this.worn.set(slot, { id, item, objs, group });
    this.applyPose(this.pose);
    return group;
  }

  setHoldTweak(side, t) {
    const w = this.worn.get('hold' + side);
    if (w && w.item.space === 'hand') w.group.rotation.set((t?.flip ? Math.PI : 0) + (t?.tilt || 0) * D2R, (t?.spin || 0) * D2R, 0, 'XYZ');
  }
}

export function makeLights(scene) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb0a596, 2.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.0);
  sun.position.set(-0.9, 1.9, 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 0.1, far: 6 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.006; sun.shadow.radius = 3;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xcfe6ff, 0.7);
  rim.position.set(1.6, 0.8, -1.4);
  scene.add(rim);
  return { sun, rim, hemi };
}

export { THREE };
