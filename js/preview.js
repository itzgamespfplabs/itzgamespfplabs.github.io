import { THREE, makeLights, clonePose, REST_POSE } from './engine.js';

const N = 224, SIZE = 160, REEL = 112, FRAMES = 10, AWAY = ['holdL', 'holdR', 'chest', 'back'];

export function previews({ twin, main, gl, idle, state, hex, paint, sample, poses, GILLA }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.05, 30), up = GILLA ? 0.05 : 0;
  const light = makeLights(scene); light.sun.shadow.mapSize.set(512, 512);
  const all = new Set(), wearing = {};
  let ready = null, running = false, last = '', me = null, meKey = '';

  const start = () => (ready ||= twin.load().then(() => { twin.packs = main.packs; twin.mats = main.mats; scene.add(twin.root); }));

  async function dress(w) {
    if (wearing.code !== w.code) { twin.setColor(hex(w.code)); wearing.code = w.code; }
    if (wearing.fur !== w.fur) { await twin.setFur(w.fur); wearing.fur = w.fur; }
    const face = JSON.stringify([w.face, w.eye, w.makeup, GILLA && w.fur]);
    if (wearing.face !== face) {
      if (GILLA) { await twin.setEyes(w.eye); twin.setPaint(paint(w.makeup)); } else await twin.setFace(w.face, (img) => paint(img, w.makeup));
      wearing.face = face;
    }
    await Promise.all([...new Set([...twin.worn.keys(), ...Object.keys(w.worn)])].map((s) => twin.wear(s, w.worn[s] || null)));
    for (const s of 'LR') twin.setHoldTweak(s, w.tweak[s]);
    if (GILLA) twin.express(w.mo);
  }

  function shoot(c, x, n, pose, v, sq = 0) {
    const a = v.yaw * Math.PI / 180, b = v.pitch * Math.PI / 180, t = new THREE.Vector3(v.x * Math.cos(a), v.y, -v.x * Math.sin(a)), W = gl.domElement.width;
    twin.applyPose(pose); twin.root.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5); twin.root.updateMatrixWorld(true);
    cam.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(Math.max(0.6, v.dist)).add(t); cam.lookAt(t); cam.updateMatrixWorld();
    gl.setScissorTest(true); gl.setScissor(0, 0, N, N); gl.setViewport(0, 0, N, N);
    gl.render(scene, cam);
    gl.setScissorTest(false); gl.setViewport(0, 0, W, W);
    const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.clearRect(x, 0, n, n); q.drawImage(gl.domElement, 0, W - N, N, N, x, 0, n, n);
  }

  const reach = () => { const p = clonePose(REST_POSE); p.R.t = [-0.25, 0.08, 0.36]; p.L.t = [0.25, 0.08, 0.36]; return p; };
  function frame(job) {
    const i = job.id && main.byId.get(job.id), lo = i?.lo, ex = i?.ex, big = ex ? Math.max(...ex) : 0, V = (yaw, pitch, dist, y, x = 0) => ({ yaw, pitch, dist, x, y });
    if (job.kind === 'both') return [reach(), V(0, 6, 2.15, 0.24)];
    if (job.kind === 'fur') return [clonePose(REST_POSE), V(20, 6, 2, 0.2)];
    if (job.kind !== 'wear') return [clonePose(REST_POSE), V(12, 2, 0.95, 0.5 + up)];
    if (job.slot === 'hat') { const top = Math.max(0.68 + up, lo[1] + ex[1]), h = Math.max(top - 0.36, ex[0] * 0.95); return [clonePose(REST_POSE), V(22, 6, (h + 0.07) / 0.5, (top + 0.36) / 2)]; }
    if (job.slot === 'face') return [clonePose(REST_POSE), V(28, 5, Math.max(0.95, big / 0.46), 0.52 + up)];
    if (job.slot === 'neck') return [clonePose(REST_POSE), V(16, 4, Math.max(1.05, big / 0.42), 0.36 + up)];
    if (job.slot === 'badge') return [clonePose(REST_POSE), V(8, 3, Math.max(0.75, big / 0.3), lo[1] + ex[1] / 2, (lo[0] + ex[0] / 2) * 0.7)];
    if (job.slot === 'back') return [clonePose(REST_POSE), V(152, 8, Math.max(1.6, (Math.max(ex[0], ex[1]) + 0.12) / 0.5), THREE.MathUtils.clamp(lo[1] + ex[1] / 2, 0.1, 0.5))];
    if (job.slot === 'bottom') return [clonePose(REST_POSE), V(24, 8, Math.max(1.35, big / 0.45), 0.04)];
    if (job.slot === 'body') return [clonePose(REST_POSE), V(16, 5, 1.7, 0.2)];
    if (job.slot === 'hands') return [reach(), V(0, 14, 2, 0.1)];
    if (job.slot === 'chest') return [clonePose(REST_POSE), V(16, 6, Math.max(1.9, big / 0.45), 0.22)];
    const s = job.slot === 'holdL' ? 1 : -1; return [reach(), big < 0.32 ? V(-14 * s, 6, 1.15, 0.2, s * 0.17) : V(-12 * s, 6, THREE.MathUtils.clamp(1.3 + big * 0.75, 1.45, 3), 0.27, s * 0.12)];
  }

  function want(job) {
    const S = state(), w = { code: S.code, fur: S.fur, face: S.face, eye: S.eye, makeup: S.makeup, mo: S.mo, worn: { ...S.worn }, tweak: S.tweak };
    const calm = () => { for (const s of AWAY) delete w.worn[s]; };
    if (job.kind === 'wear') { if (!job.slot.startsWith('hold') && job.slot !== 'chest') calm(); w.worn[job.slot] = job.id; if (job.slot.startsWith('hold') && S.worn[job.slot] !== job.id) w.tweak = { ...S.tweak, [job.slot.slice(-1)]: {} }; }
    else if (job.kind === 'both') { calm(); w.worn.holdL = w.worn.holdR = job.id; w.tweak = { L: {}, R: {} }; }
    else if (job.kind === 'fur') { calm(); w.fur = job.fur; }
    else if (job.kind === 'face') { calm(); Object.assign(w, job.set); if (!job.gear) { delete w.worn.face; } }
    return w;
  }
  function keyOf(c) {
    const S = state(), j = c.job, w = want(j); let more = 0;
    if (j.kind === 'anim' && !j.anim.full || j.kind === 'scene') more = [S.pose, S.cam];
    return JSON.stringify([w, more]);
  }
  const breathe = () => new Promise((ok) => requestAnimationFrame(ok));
  const free = async () => { while (!idle() || gl.domElement.width < N) await new Promise((ok) => setTimeout(ok, 120)); };

  function drop(id) {
    if (Object.values(state().worn).includes(id)) return;
    for (const p of main.byId.get(id)?.parts || []) main.mats.get(p.m)?.then((m) => { if (![...main.worn.values()].some((w) => w.objs.some((o) => o.material.map === m.map))) m.map?.dispose(); }, () => {});
  }

  async function make(c, key) {
    const j = c.job, S = state(), w = want(j);
    if (j.kind === 'scene') {
      const im = await j.image(); await free();
      if (meKey !== key) { await dress(w); me ||= document.createElement('canvas'); me.width = me.height = SIZE; shoot(me, 0, SIZE, clonePose(S.pose), S.cam); meKey = key; }
      const q = c.getContext('2d'); c.width = c.height = SIZE; q.imageSmoothingQuality = 'high';
      if (im.width) { const k = Math.max(SIZE / im.width, SIZE / im.height); q.drawImage(im, (SIZE - im.width * k) / 2, (SIZE - im.height * k) / 2, im.width * k, im.height * k); }
      else { const gr = q.createLinearGradient(0, 0, 0, SIZE); gr.addColorStop(0, im.a); gr.addColorStop(1, im.b); q.fillStyle = gr; q.fillRect(0, 0, SIZE, SIZE); }
      q.drawImage(me, 0, 0); return;
    }
    await dress(w); await free();
    if (j.kind === 'anim') {
      const a = j.anim, base = a.full ? poses.find((p) => p.id === a.pose).cam : S.cam, t = document.createElement('canvas'); t.width = REEL * FRAMES; t.height = REEL;
      for (let f = 0; f < FRAMES; f++) {
        await pace();
        const m = sample(a, f / FRAMES, S.pose, base); if (GILLA) twin.express(a.face ? a.face(f / FRAMES, S.mo) : S.mo); shoot(t, f * REEL, REEL, m.pose, m.cam, m.sq);
      }
      c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); return;
    }
    const [pose, v] = j.kind === 'pose' ? [clonePose(j.pose), j.pose.cam] : frame(j);
    c.width = c.height = SIZE; shoot(c, 0, SIZE, pose, v);
    if (j.id) drop(j.id);
  }

  let spent = 0;
  const pace = async () => { if (performance.now() - spent > 11) { await breathe(); await free(); spent = performance.now(); } };
  const asked = new Set();
  function prime() {
    for (const c of all) {
      const i = c.seen && !c.key && c.job.id && main.byId.get(c.job.id); if (!i || asked.has(i.id)) continue; asked.add(i.id);
      main.pack(i.pack).catch(() => {}); for (const p of i.parts) main.material(p.m).catch(() => {});
    }
  }

  async function pump() {
    if (running) return; running = true;
    try {
      await start();
      for (;;) {
        prime();
        let next = null, key = '';
        for (const c of all) { if (!c.isConnected) { all.delete(c); eye.unobserve(c.parentNode); continue; } if (!c.seen) continue; key = keyOf(c); if (c.key !== key) { next = c; break; } }
        if (!next) break;
        await pace(); await free();
        if (!next.isConnected || !next.seen) continue;
        next.key = key;
        try { await make(next, key); next.parentNode?.classList.add('on'); } catch (e) { console.warn('preview', e); }
      }
    } catch (e) { console.warn('preview', e); ready = null; }
    running = false;
  }
  const eye = new IntersectionObserver((es) => { for (const e of es) e.target.lastChild.seen = e.isIntersecting; pump(); }, { rootMargin: '80px' });
  setInterval(() => { if (document.hidden || !all.size || running) return; const S = state(), now = JSON.stringify(S); if (now === last) pump(); last = now; }, 250);

  return (job, first) => {
    const c = document.createElement('canvas'), box = document.createElement('span'); c.job = job; c.width = c.height = 1;
    box.className = job.kind === 'anim' ? 'pv film' : 'pv'; if (job.kind === 'anim') c.style.animationDuration = job.anim.dur + 's';
    box.append(first || document.createElement('i'), c); all.add(c); eye.observe(box); return box;
  };
}
