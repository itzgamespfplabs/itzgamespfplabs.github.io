import * as THREE from '../../lib/three.module.js';

const N = 90, warm = new THREE.Color(0xff5a14), low = new THREE.Color(0xff3c08);
export const lit = { y: { value: -99 }, k: { value: 0 }, t: { value: 0 }, s: { value: new THREE.Vector4() }, d: { value: new THREE.Vector4() }, p: { value: 0 }, b: { value: 0 }, bp: { value: new THREE.Vector3() }, bd: { value: new THREE.Vector3(0, 0, 1) }, bc: { value: new THREE.Color(1, 1, 1) } };
const known = new WeakSet();
export function litByLava(m) {
  if (!m || known.has(m) || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial)) return; known.add(m);
  const before = m.onBeforeCompile, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey.bind(m) : () => before.toString();
  m.onBeforeCompile = function (s, r) {
    before.call(this, s, r); s.uniforms.uLavaY = lit.y; s.uniforms.uLavaK = lit.k; s.uniforms.uLavaT = lit.t; s.uniforms.uSpot = lit.s; s.uniforms.uDisco = lit.d; s.uniforms.uBeat = lit.p; s.uniforms.uTorch = lit.b; s.uniforms.uTorchP = lit.bp; s.uniforms.uTorchD = lit.bd; s.uniforms.uTorchC = lit.bc;
    s.vertexShader = 'varying vec3 vLavaAt;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 lavaAt=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        lavaAt=instanceMatrix*lavaAt;
      #endif
      vLavaAt=(modelMatrix*lavaAt).xyz;`);
    s.fragmentShader = 'uniform float uLavaY,uLavaK,uLavaT,uBeat;uniform vec4 uSpot,uDisco;uniform float uTorch;uniform vec3 uTorchP,uTorchD,uTorchC;varying vec3 vLavaAt;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if(uLavaK>.001){
        float lh=max(0.,vLavaAt.y-uLavaY),up=dot(normalize(normal),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
        float lf=(exp(-lh*.16)*.75+exp(-lh*.9)*.9)*(.62-.38*up)*(.9+.1*sin(uLavaT*3.+vLavaAt.x*.7+vLavaAt.z*.5));
        outgoingLight+=(diffuseColor.rgb*.85+.06)*vec3(1.75,.46,.07)*lf*uLavaK;
      }
      if(uDisco.w>.001){
        vec3 dv=vLavaAt-uDisco.xyz;float dr=length(dv);dv/=max(dr,.01);float da=atan(dv.z,dv.x)+uBeat*.35,de=asin(clamp(dv.y,-1.,1.));
        vec2 dg=vec2(da*4.1381,de*5.);vec2 dc=floor(dg),df=fract(dg)-.5;float dh=fract(dc.x*.31+dc.y*.47+uBeat*.06);
        vec3 dk=clamp(abs(fract(dh+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);float ds=smoothstep(.4,.24,length(df))*exp(-dr*.035);float dp=smoothstep(.3,.62,length(dv.xz));ds=mix(.55,ds,dp);dk=mix(clamp(abs(fract(uBeat*.09+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.),dk,dp);
        outgoingLight=mix(outgoingLight,outgoingLight*.62+(diffuseColor.rgb*.8+.1)*dk*ds*1.15,uDisco.w);
      }
      if(uTorch>.001){
        vec3 tv=vLavaAt-uTorchP;float td=length(tv);float ta=dot(tv/max(td,.01),uTorchD);
        outgoingLight+=diffuseColor.rgb*uTorchC*(smoothstep(.86,.965,ta)*1.5/(1.+td*td*.011)+.16*smoothstep(3.2,.4,td))*uTorch;
      }
      if(uSpot.w>.001){
        float sr=length(vLavaAt.xz-uSpot.xz),si=smoothstep(1.6,1.05,sr)*step(uSpot.y-3.,vLavaAt.y)*step(vLavaAt.y,uSpot.y+4.);
        outgoingLight=mix(outgoingLight,outgoingLight*.45+(diffuseColor.rgb*.9+.03)*vec3(1.5,1.35,1.)*si,uSpot.w);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key() + 'lava'; m.needsUpdate = true;
}
export class Lava {
  constructor(scene, calm) {
    this.scene = scene; this.calm = calm; scene.traverse((o) => { for (const m of [o.material].flat()) litByLava(m); }); this.u = { time: { value: 0 }, heat: { value: 1 } }; this.y = -50; this.on = false; this.glow = 0;
    const geo = new THREE.PlaneGeometry(170, 170, 64, 64).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.u.time; s.uniforms.uHeat = this.u.heat;
      s.vertexShader = 'uniform float uTime;varying vec3 vSpot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=sin(position.x*.55+uTime*1.1)*.07+sin(position.z*.7-uTime*.9+position.x*.2)*.07;vSpot=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = `uniform float uTime,uHeat;varying vec3 vSpot;
        float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float tk=floor(uTime*7.)/7.;vec2 px=(floor(vSpot.xz*5.)+.5)/5.;vec2 p=px*vec2(.3,.42);vec2 w=vec2(fb(p*.7+tk*.07),fb(p*.7+7.3-tk*.06));
        float a=fb(p+w*2.4+vec2(tk*.06,-tk*.04)),b=fb(p*1.9-w*1.5-tk*.08),v=a*.62+b*.5+(h2(px)-.5)*.045;
        vec3 c=vec3(.42,.03,.01);c=mix(c,vec3(.74,.07,.0),step(.4,v));c=mix(c,vec3(.98,.2,.01),step(.49,v));c=mix(c,vec3(1.,.42,.03),step(.58,v));c=mix(c,vec3(1.,.72,.14),step(.67,v));c=mix(c,vec3(1.,.93,.5),step(.75,v));
        diffuseColor.rgb=c*uHeat;`);
    };
    this.pool = new THREE.Mesh(geo, mat); this.pool.visible = false; this.pool.frustumCulled = false; this.pool.renderOrder = 2; scene.add(this.pool);
    this.bits = Array.from({ length: N }, () => ({ x: 0, y: -99, z: 0, v: 0, t: 0, a: Math.random() * 6.28 })); const pos = new THREE.BufferGeometry(); const tone = [0xffe07a, 0xffb02e, 0xff7a1c, 0xff4a10].map((h) => new THREE.Color(h)); pos.setAttribute('color', new THREE.Float32BufferAttribute(this.bits.flatMap((b, i) => tone[i % 4].toArray()), 3)); pos.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.sparks = new THREE.Points(pos, new THREE.PointsMaterial({ size: .13, vertexColors: true, fog: false, toneMapped: false })); this.sparks.frustumCulled = false; this.sparks.visible = false; scene.add(this.sparks);
  }
  splash(at, big = false) { let n = big ? 26 : 10; for (const b of this.bits) { if (!n) break; n--; Object.assign(b, { x: at.x + (Math.random() - .5) * .8, y: this.y, z: at.z + (Math.random() - .5) * .8, v: 3 + Math.random() * 4, t: 1.3 }); } }
  update(dt, y, near) {
    this.on = y !== null; this.pool.visible = this.sparks.visible = this.on || this.y > -49; if (!this.pool.visible) return;
    if (this.on) this.y = this.y < -49 ? y : this.y + (y - this.y) * Math.min(1, dt * 6); else { this.y -= dt * 7; if (this.y < -18) { this.y = -50; this.pool.visible = this.sparks.visible = false; return; } }
    lit.y.value = this.y; lit.t.value = this.u.time.value; this.u.time.value += dt * (this.calm.matches ? .35 : 1); this.pool.position.set(Math.round(near.x / 4) * 4, this.y, Math.round(near.z / 4) * 4);
    const p = this.sparks.geometry.attributes.position;
    this.bits.forEach((b, i) => { b.t -= dt; if (b.t <= 0) { const a = Math.random() * 6.28, r = 2 + Math.random() * 17; b.x = near.x + Math.cos(a) * r; b.z = near.z + Math.sin(a) * r; b.y = this.y; b.v = .7 + Math.random() * 1.5; b.t = 1 + Math.random() * 2.2; } b.v -= b.v > 2.4 ? dt * 9 : 0; b.y += b.v * dt; b.x += Math.sin(b.a + b.y * 1.7) * dt * .5; p.setXYZ(i, b.x, b.y, b.z); }); p.needsUpdate = true;
  }
  tint(height) {
    const want = this.on && this.pool.visible ? .35 + .65 * Math.max(0, 1 - Math.abs(height) / 16) : 0; this.glow += (want - this.glow) * .06; lit.k.value += ((this.on ? 1 : this.pool.visible ? .5 : 0) - lit.k.value) * .05; if (this.glow < .01) return;
    this.sky ||= this.scene.children.find((o) => o.isHemisphereLight); if (this.sky) { this.sky.groundColor.lerp(warm, this.glow * .8); this.sky.intensity += this.glow * .55; } if (this.scene.fog) this.scene.fog.color.lerp(low, this.glow * .28);
  }
}
