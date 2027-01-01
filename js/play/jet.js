import * as THREE from '../../lib/three.module.js';

const N = 90, V = THREE.Vector3;
function flame(c, r, h) { const g = new THREE.ConeGeometry(r, h, 10, 1, true).rotateX(Math.PI).translate(0, -h / 2, 0), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ forceSinglePass: true, color: c, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); return m; }
export class Jets {
  constructor(scene, calm) {
    this.scene = scene; this.calm = calm; this.on = new Map(); const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    this.bits = Array.from({ length: N }, () => ({ p: new V(0, -99, 0), v: new V(), t: 0 })); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.smoke = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: .3, vertexColors: true, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.smoke.visible = false; this.smoke.frustumCulled = false; scene.add(this.smoke); this.next = 0;
  }
  async equip(b, j) {
    const g = await b.ready, id = b.gl ? 'Jetpack' : 'XSciFiJetpack', group = await g.wear('jet', id).catch(() => null); if (!group || j.off) { if (j.off) g.wear('jet', null); return; }
    const box = new THREE.Box3(), q = new THREE.Box3(); for (const o of group.children) { o.geometry.computeBoundingBox(); o.updateMatrix(); box.union(q.copy(o.geometry.boundingBox).applyMatrix4(o.matrix)); } const s = box.getSize(new V()), m = box.getCenter(new V());
    j.group = group; j.fires = [-1, 1].map((k) => { const f = new THREE.Group(), r = s.x * .15; f.add(flame(0xff5a10, r, s.y * .95), flame(0xffc23a, r * .7, s.y * .68), flame(0xe8f4ff, r * .4, s.y * .4)); f.position.set(m.x + k * s.x * .27, box.min.y + s.y * .06, m.z); group.add(f); return f; }); j.size = s.y;
  }
  update(dt, list, sound) {
    if (!list.length && !this.on.size && !this.smoke.visible) return 0;
    const seen = new Set(), at = new V(); let near = 0;
    for (const { b, s, own, far } of list) {
      seen.add(b); let j = this.on.get(b); if (!j) { j = { pop: 0, push: .4, rig: b.rig }; this.on.set(b, j); this.equip(b, j); sound('poof', own ? .6 : .3); } else if (j.rig !== b.rig) { j.off = true; this.on.delete(b); continue; }
      const back = b.rig.worn?.get('back'); if (back) { back.group.visible = false; j.back = back; } const go = Math.hypot(s.v.x, s.v.y, s.v.z), want = Math.min(1, .35 + go * .05 + Math.max(0, s.v.y) * .09); j.push += (want - j.push) * Math.min(1, dt * 7); near = Math.max(near, (own ? .55 : .7 * Math.max(0, 1 - far / 22)) * (.55 + .45 * j.push));
      if (!j.group) continue; j.pop = Math.min(1, j.pop + dt * 2.6); const u = j.pop, e = u >= 1 ? 1 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; j.group.scale.setScalar(Math.max(.01, e)); j.t = (j.t || 0) + dt;
      j.fires.forEach((f, i) => { const k = this.calm.matches ? 1 : .86 + .14 * Math.sin(j.t * 47 + i * 2) + .1 * Math.sin(j.t * 83 + i); f.scale.set(.85 + .25 * j.push, (.35 + 1.05 * j.push) * k * u, .85 + .25 * j.push); });
      if (b.root.visible) { j.add = (j.add || 0) + dt * (14 + 26 * j.push); while (j.add > 1) { j.add--; const f = j.fires[this.next & 1], o = this.bits[this.next = (this.next + 1) % N]; f.getWorldPosition(at); o.p.copy(at).y -= .12 + .2 * j.push; o.v.set((Math.random() - .5) * .9 + s.v.x * .25, -2.2 - 2.4 * j.push, (Math.random() - .5) * .9 + s.v.z * .25); o.t = 1; } }
    }
    for (const [b, j] of this.on) if (!seen.has(b)) { j.off = true; if (j.back) j.back.group.visible = true; for (const f of j.fires || []) { f.removeFromParent(); f.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); } if (j.rig === b.rig) b.rig.wear?.('jet', null).catch(() => {}); this.on.delete(b); }
    let active = false;
    const p = this.smoke.geometry.attributes.position, c = this.smoke.geometry.attributes.color; this.bits.forEach((o, i) => { if (o.t > 0) { o.t -= dt * 2.1; o.v.multiplyScalar(1 - dt * 2.5); o.p.addScaledVector(o.v, dt); } const k = Math.max(0, o.t); if(k) active = true; p.setXYZ(i, o.p.x, k ? o.p.y : -99, o.p.z); c.setXYZ(i, k * (.5 + .5 * k), k * k * .55, k ** 4 * .35); }); this.smoke.visible = active; if(active) p.needsUpdate = c.needsUpdate = true; return near;
  }
}
