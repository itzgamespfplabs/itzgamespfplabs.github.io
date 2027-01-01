import * as THREE from '../../lib/three.module.js';
import { lit } from './lava.js';
import { disco } from './sky.js';

const beam = (r0, r1, h, c) => {
  const geo = new THREE.CylinderGeometry(r0, r1, h, 32, 1, true).translate(0, -h / 2, 0), n = geo.attributes.position, k = [];
  for (let i = 0; i < n.count; i++) { const v = n.getY(i) > -h / 2 ? 1 : .05; k.push(v, v, v); } geo.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ forceSinglePass: true, color: c, vertexColors: true, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); m.frustumCulled = false; return m;
};
export class Party {
  constructor(scene, calm) {
    this.scene = scene; this.calm = calm; this.on = 0; this.hue = new THREE.Color(); this.light = 0;
    this.ball = new THREE.Group(); const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 90 + Math.random() * 165; x.fillStyle = `rgb(${v},${v},${Math.min(255, v + 20)})`; x.fillRect(i * 2, j * 2, 1.8, 1.8); }
    const map = new THREE.CanvasTexture(c); map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; this.globe = new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 14), new THREE.MeshBasicMaterial({ map })); this.cord = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 6), new THREE.MeshBasicMaterial({ color: 0x222222 })); this.cord.position.y = 3.4; this.ball.add(this.globe, this.cord);
    this.beams = Array.from({ length: 6 }, () => { const m = beam(.06, .7, 9, 0xffffff); this.ball.add(m); return m; }); this.ball.visible = false; scene.add(this.ball);
    this.cone = beam(.35, 1.5, 12, 0xfff2c4); this.cone.material.opacity = .34; this.cone.visible = false; scene.add(this.cone); this.at = new THREE.Vector3(); this.home = null;
  }
  update(dt, t, on, near, spot) {
    this.on += ((on ? 1 : 0) - this.on) * Math.min(1, dt * 3); if (!on && this.on < .01) this.on = 0; const k = this.calm.matches ? .25 : 1; t *= k;
    lit.d.value.set(this.at.x, this.at.y, this.at.z, this.on); lit.p.value = t; disco.value.set(0, 0, 0, 0); this.ball.visible = this.on > 0;
    if (this.on) {
      const want = this.at.clone().set(near.x, near.y + 4.2, near.z); if (!this.home || this.at.distanceTo(want) > 30) this.at.copy(want); this.home = true; this.at.lerp(want, Math.min(1, dt * .8)); this.ball.position.copy(this.at); this.ball.position.y += (1 - this.on) * 5; this.globe.rotation.y = t * .6;
      this.beams.forEach((m, i) => { const a = i / 6 * 6.283 + t * .45; m.rotation.set(0, a, 0); m.rotateX(.65 + .3 * Math.sin(t * .7 + i * 1.7)); m.material.color.setHSL((i / 6 + t * .05) % 1, 1, .55); m.material.opacity = .17 * this.on; });
      this.hue.setHSL(t * .09 % 1, .85, .6); disco.value.set(this.hue.r, this.hue.g, this.hue.b, this.on * .75);
    } else this.home = null;
    this.light += ((spot ? 1 : 0) - this.light) * Math.min(1, dt * 5); if (spot) { const g = this.beamAt ||= new THREE.Vector3(spot.x, spot.y, spot.z); g.distanceTo(spot) > 8 ? g.copy(spot) : g.lerp(this.tmp ? this.tmp.copy(spot) : this.tmp = new THREE.Vector3().copy(spot), Math.min(1, dt * 14)); } else if (this.light < .01) { this.beamAt = null; this.light = 0; }
    this.cone.visible = this.light > .01; if (this.beamAt) { this.cone.position.copy(this.beamAt); this.cone.position.y += 11.6; this.cone.material.opacity = .3 * this.light; lit.s.value.set(this.beamAt.x, this.beamAt.y, this.beamAt.z, this.light); } else lit.s.value.w = 0;
  }
  tint() {
    if (!this.on) return; this.sky ||= this.scene.children.find((o) => o.isHemisphereLight); if (this.sky) { this.sky.color.lerp(this.hue, .6 * this.on); this.sky.groundColor.lerp(this.hue, .35 * this.on); } if (this.scene.fog) this.scene.fog.color.lerp(this.hue, .4 * this.on);
  }
}
