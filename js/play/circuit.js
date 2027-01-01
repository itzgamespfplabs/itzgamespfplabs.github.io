import * as THREE from '../../lib/three.module.js';
import { rng } from './world.js';
import { land, sampler, SIZE, HALF, ease } from './course.js';

const V = THREE.Vector3, hex = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255];
const PAINT = {
  kart: { ground: [0x5c9a3f, 0x4f8a37, 0x69a848, 0x578f3a, 0x74b04e], road: [0x6b6259, 0x746a60, 0x635a52, 0x7d7267], rock: [0x7d7368, 0x6c6359, 0x8d8376], kerb: [0xd8432f, 0xf1ebdd], edge: [0x8a6a42, 0x7b5d39, 0x99774b] },
  ski: { ground: [0xa9bfd6, 0xb6cadf, 0x9bb3cd, 0xb0c5db], road: [0xc4d3e3, 0xb7c8db, 0xccd9e7, 0xadc0d5], rock: [0x6d7686, 0x5c6473, 0x7f8999, 0x525a68], kerb: [0x2f6fe0, 0xf4f8ff], edge: [0x93abc6, 0xa1b7d0] }
};
export const tile = (list, size = 16) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) { x.fillStyle = '#' + list[Math.floor(Math.random() * list.length)].toString(16).padStart(6, '0'); x.fillRect(i, j, 1, 1); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; };
const paint = (size, seed, f) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), R = rng(seed); f((i, j, h, k = 1) => { const [r, g, b] = hex(h); x.fillStyle = `rgb(${Math.min(255, r * k)},${Math.min(255, g * k)},${Math.min(255, b * k)})`; x.fillRect((i % size + size) % size, (j % size + size) % size, 1, 1); }, R); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t, flatShading: true }); };
export const barky = (base, seed) => paint(24, seed, (dot, R) => { for (let i = 0; i < 24; i++) { const k = i % 4 === 0 ? .66 : i % 4 === 2 ? 1.1 : .94; for (let j = 0; j < 24; j++) dot(i, j, base, k * (.94 + R() * .12)); } for (let n = 0; n < 16; n++) { const i = Math.floor(R() * 24), j = Math.floor(R() * 24), l = 2 + Math.floor(R() * 4), k = R() < .5 ? .58 : 1.24; for (let q = 0; q < l; q++) dot(i, j + q, base, k); } });
export const leafy = (base, seed) => paint(24, seed, (dot, R) => { for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) dot(i, j, base, .92 + R() * .12); for (let n = 0; n < 34; n++) { const i = Math.floor(R() * 24), j = Math.floor(R() * 24), k = [.74, .84, 1.14, 1.24][Math.floor(R() * 4)]; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]]) dot(i + a, j + b, base, k); } });
export const rocky = (base, seed) => paint(32, seed, (dot, R) => { for (let by = 0; by < 4; by++) for (let bx = 0; bx < 4; bx++) { const k = .86 + R() * .26, o = by % 2 * 4; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) dot(bx * 8 + i + o, by * 8 + j, base, k * (i === 0 || j === 7 ? .68 : j === 0 ? 1.16 : .95 + R() * .09)); } });
export const sign = (text, back, ink = '#fff', w = 256, h = 64) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = back; x.fillRect(0, 0, w, h); x.fillStyle = ink; x.font = `${Math.floor(h * .62)}px Minecraft, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h * .54); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); };
export class Heap {
  constructor() { this.by = new Map(); }
  add(mat, geo, m) { const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), p = g.attributes.position, n = new V(), a = new V(), b = new V(), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); n.fromBufferAttribute(p, i + 2).sub(a).cross(b).normalize(); const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]; for (let k = i; k < i + 3; k++) { const u = y > x && y > z ? [p.getX(k), p.getZ(k)] : x > z ? [p.getZ(k), p.getY(k)] : [p.getX(k), p.getY(k)]; uv[k * 2] = u[0] * .55; uv[k * 2 + 1] = u[1] * .55; } } let q = this.by.get(mat); if (!q) this.by.set(mat, q = { p: [], uv: [] }); q.p.push(p.array); q.uv.push(uv); }
  put(group) { for (const [mat, q] of this.by) { const n = q.p.reduce((a, b) => a + b.length, 0), p = new Float32Array(n), uv = new Float32Array(n / 3 * 2); let i = 0, j = 0; q.p.forEach((a, k) => { p.set(a, i); i += a.length; uv.set(q.uv[k], j); j += q.uv[k].length; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m); } }
}
export function snowfall(group) {
  const rand = rng(2412), positions = new Float32Array(2100 * 3);
  for (let i = 0; i < positions.length; i++) positions[i] = rand();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const uniforms = { seconds: {value:0}, pixelScale: {value:1} };
  const flakes = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float seconds, pixelScale;
      varying float opacity;
      void main(){
        float phase = position.x*31. + position.z*17.;
        vec3 p = position*vec3(36.,18.,36.);
        p.x += sin(seconds*.85 + phase)*.42 + seconds*.38;
        p.z += cos(seconds*.54 + phase)*.38;
        p.y -= seconds*(1.15 + position.x*.85);
        vec3 span = vec3(36.,18.,36.);
        vec3 diff = mod(p-cameraPosition+span*.5,span)-span*.5;
        float d = length(diff);
        opacity = smoothstep(1.2,3.8,d)*(1.-smoothstep(12.,18.,d))*(1.-smoothstep(7.,9.,abs(diff.y)));
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition+diff,1.);
        gl_PointSize = clamp(pixelScale*(.026+.028*position.z)/max(1.,gl_Position.w),1.5,6.);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        float a = 1.-smoothstep(.21,.5,length(gl_PointCoord-.5));
        gl_FragColor = vec4(.96,.985,1.,a*opacity*.88);
      }`
  }));
  flakes.frustumCulled = false;
  flakes.renderOrder = 20;
  const size = new THREE.Vector2();
  flakes.onBeforeRender = renderer => {
    uniforms.seconds.value = performance.now()*.001;
    uniforms.pixelScale.value = renderer.getDrawingBufferSize(size).y;
  };
  group.add(flakes);
}

function festive(group,c,high,far,spots,trees) {
  snowfall(group);
  const rand = rng(2512), pines = trees.slice(), presents = [], snowmen = [], set = [], bulbs = [];
  const up = new V(0,1,0);
  const colors = [0xff3737,0xffdc49,0x24ee83,0x4abaff,0xff62cd].map(v=>new THREE.Color(v));
  function place(x,z,scale,yaw,man) {
    const y = high(x,z)-.1;
    const matrix = new THREE.Matrix4().compose(new V(x,y,z),new THREE.Quaternion().setFromAxisAngle(up,yaw),new V(scale,scale,scale));
    if(man) snowmen.push(matrix);
    else {
      pines.push(matrix);
      presents.push(matrix);
    }
    set.push([x,z]);
  }
  for (let i=0;i<c.path.length;i+=Math.ceil(c.path.length/24)){
    const p=c.path[i];
    for(const side of [-1,1]){
      const man = (i===0 ? side===1 : rand()<.48);
      const w = side*(c.width+(man?(i===0?2.75:1.65):3.1)+rand()*.65);
      const x=p.x-Math.cos(p.h)*w,z=p.z+Math.sin(p.h)*w;
      if(far(x,z)<c.width+(man?1.25:2.6)||Math.max(Math.abs(x),Math.abs(z))>54||
         spots.some(([a,b])=>Math.hypot(a-x,b-z)<2.1)||set.some(([a,b])=>Math.hypot(a-x,b-z)<4)) continue;
      if(Math.abs(high(x+.7,z)-high(x-.7,z))+Math.abs(high(x,z+.7)-high(x,z-.7))>1.3)continue;
      place(x,z,man?1+rand()*.4:1.05+rand()*.54,man?Math.atan2(p.x-x,p.z-z):rand()*6.28,man);
    }
  }
  const cords = [];
  for(const [j,p] of [c.path[0],...c.gates.slice(0,-1)].entries()){
    const width=c.width+(j?.35:1), y=high(p.x,p.z)+(j?5.3:5.07);
    if(j) for(const side of [-1,1]){
      const x=p.x-Math.cos(p.h)*width*side,z=p.z+Math.sin(p.h)*width*side;
      cords.push(x,high(x,z)+2.5,z,x,y,z);
    }
    let last;
    for(let i=0;i<=24;i++){
      const u=i/12-1,x=p.x-Math.cos(p.h)*width*u,z=p.z+Math.sin(p.h)*width*u;
      const h=y-(1-u*u)*(j?1.15:.5);
      if(last)cords.push(...last,x,h,z);
      last=[x,h,z];
      bulbs.push([x,h-.06,z,i%2?.082:.105,colors[(i+j)%colors.length]]);
    }
  }
  return holidayProps(group,pines,presents,snowmen,cords,bulbs);
}

export function holidayProps(group,pines,presents,snowmen,cords,bulbs){
  const cable=new THREE.BufferGeometry();
  cable.setAttribute('position',new THREE.Float32BufferAttribute(cords,3));
  group.add(new THREE.LineSegments(cable,new THREE.LineBasicMaterial({color:0x193834})));
  const lights=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial(),bulbs.length);
  bulbs.forEach(([x,y,z,r,color],i)=>{
    lights.setMatrixAt(i,new THREE.Matrix4().makeScale(r,r*1.35,r).setPosition(x,y,z));
    lights.setColorAt(i,color);
  });
  group.add(lights);
  return import('../../lib/GLTFLoader.js').then(async ({GLTFLoader})=>{
    const {scene}=await new GLTFLoader().loadAsync('models/kart-holiday.glb');
    scene.traverse(m=>{
      if(!m.isMesh)return;
      const list=m.name==='Snowman'?snowmen:m.name==='Gifts'?presents:pines, map=m.material.map;
      map.magFilter=THREE.NearestFilter;
      map.minFilter=THREE.NearestMipmapNearestFilter;
      const options={map,side:THREE.DoubleSide};
      const mat=(m.name==='Lights'||m.name==='Star')?new THREE.MeshBasicMaterial(options):new THREE.MeshLambertMaterial({...options,flatShading:true});
      if(m.name==='Baubles'||m.name==='Gifts'||m.name==='Snowman'){
        for(const matrix of list){
          const part=new THREE.Mesh(m.geometry,mat);
          part.matrixAutoUpdate=false;
          part.matrix.copy(matrix);
          part.matrixWorldNeedsUpdate=true;
          part.userData.keep=true;
          part.receiveShadow=true;
          if(m.name==='Baubles'){
            const lod=new THREE.LOD();
            lod.matrixAutoUpdate=false;
            lod.matrix.copy(matrix);
            lod.matrixWorldNeedsUpdate=true;
            part.matrix.identity();
            lod.userData.keep=true;
            lod.addLevel(part,0);
            lod.addLevel(new THREE.Object3D(),38);
            group.add(lod);
          }else group.add(part);
        }
        return;
      }
      const mesh=new THREE.InstancedMesh(m.geometry,mat,list.length);
      list.forEach((v,i)=>mesh.setMatrixAt(i,v));
      mesh.name=m.name;
      mesh.userData.keep=true;
      mesh.receiveShadow=true;
      group.add(mesh);
    });
  });
}

export const winterTile = async (url, x, y) => {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.repeat.set(x, y);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestMipmapNearestFilter;
    return t;
  };
function winter(ground, stone, cap) {
  const tile = winterTile;
  const surfaces = Promise.all([tile('maps/kart-snow.webp', .36, .54), tile('maps/kart-stone.webp', .24, .39)]).then(([grass, rock]) => {
    stone.map.dispose(); stone.map = rock;
    cap.map.dispose(); cap.map = grass;
    const mask = ground.map.userData.zones;
    ground.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { turf: {value:grass}, cliff: {value:rock}, zones: {value:mask} });
      const varying = 'varying vec3 coursePoint; varying float wallSide;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        coursePoint = position;
        wallSide = smoothstep(-.25,.25,abs(normal.x)-abs(normal.z));
      `);
      shader.fragmentShader = varying + 'uniform sampler2D turf, cliff, zones;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 area = texture2D(zones, vMapUv).rg;
        vec3 meadow = texture2D(turf, coursePoint.xz * vec2(.198,.297)).rgb;
        vec2 repeatRock = vec2(.132,.2145);
        vec3 crag = mix(texture2D(cliff, coursePoint.xy * repeatRock).rgb,
                        texture2D(cliff, coursePoint.zy * repeatRock).rgb, wallSide);
        diffuseColor.rgb = diffuseColor.rgb * max(0.,1.-area.x-area.y) + meadow*area.x + crag*area.y;
      `);
    };
    ground.needsUpdate = true;
  });
  return surfaces;

}
function carpet(c, high) {
  const px = 1280, k = px / SIZE, cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d'), img = x.createImageData(px, px), d = img.data, far = sampler(c.far), P = PAINT[c.kind], pal = Object.fromEntries(Object.entries(P).map(([n, l]) => [n, l.map(hex)])), R = rng(77), grain = new Uint8Array(px * px); for (let i = 0; i < grain.length; i++) grain[i] = R() * 255;
  const zones = c.kind === "kart" ? new Uint8Array(px * px * 2) : null;
  const n = SIZE + 1; for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const X = (i + .5) / k - HALF, Z = (j + .5) / k - HALF, q = far(X, Z), g = grain[(j >> 1) * px + (i >> 1)], e = (j * px + i) * 4, steep = Math.hypot(high(X + .7, Z) - high(X - .7, Z), high(X, Z + .7) - high(X, Z - .7)) / 1.4; let set, mul = 1; const arc = c.arc[Math.round(Z + HALF) * n + Math.round(X + HALF)];
    if (q < c.width - .45) { set = pal.road; if (c.kind === 'ski') mul = Math.floor(q * 2.2) % 2 ? .965 : 1; else if (q < .14 && arc % 6 < 3) { set = pal.kerb; d[e] = 232; d[e + 1] = 222; d[e + 2] = 190; d[e + 3] = 255; continue; } } else if (q < c.width + .15) { const b = pal.kerb[Math.floor(arc / 2) % 2]; d[e] = b[0]; d[e + 1] = b[1]; d[e + 2] = b[2]; d[e + 3] = 255; continue; } else if (steep > 1.05) set = pal.rock; else if (q < c.width + 1.1) set = pal.edge; else set = pal.ground;
    if (zones && (set === pal.ground || set === pal.rock)) zones[(e >> 1) + (set === pal.rock ? 1 : 0)] = 255;
    const t = set[g % set.length], s = mul * (.95 + (g >> 4) / 160); d[e] = Math.min(255, t[0] * s); d[e + 1] = Math.min(255, t[1] * s); d[e + 2] = Math.min(255, t[2] * s); d[e + 3] = 255;
  }
  x.putImageData(img, 0, 0); const at = (p, f) => { x.save(); x.translate((p.x + HALF) * k, (p.z + HALF) * k); x.rotate(-p.h); f(); x.restore(); };
  const line = c.closed ? [c.path[0]] : [c.path[10], c.path[c.path.length - 6]]; for (const p of line) at(p, () => { const w = c.width * 2, s = .55; for (let a = 0; a < w / s; a++) for (let b = 0; b < 3; b++) { x.fillStyle = (a + b) % 2 ? '#16181c' : '#f4f4f0'; x.fillRect((-c.width + a * s) * k, (b - 1.5) * s * k, s * k + 1, s * k + 1); } });
  for (const p of c.pads) at(p, () => { x.fillStyle = '#3a2410'; x.fillRect(-1.5 * k, -1.9 * k, 3 * k, 3.8 * k); for (let b = 0; b < 3; b++) { x.fillStyle = b === 1 ? '#ffe45c' : '#ff9a2c'; x.beginPath(); const y = (b * 1.15 - 1.5) * k; x.moveTo(-1.2 * k, y); x.lineTo(0, y + .85 * k); x.lineTo(1.2 * k, y); x.lineTo(1.2 * k, y + .55 * k); x.lineTo(0, y + 1.4 * k); x.lineTo(-1.2 * k, y + .55 * k); x.fill(); } });
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = zones ? THREE.NearestMipmapNearestFilter : THREE.LinearMipmapLinearFilter; t.anisotropy = zones ? 1 : 4; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
  if (zones) {
    const mask = new THREE.DataTexture(zones, px, px, THREE.RGFormat);
    mask.magFilter = THREE.NearestFilter;
    mask.minFilter = THREE.NearestMipmapNearestFilter;
    mask.generateMipmaps = mask.needsUpdate = true;
    t.userData.zones = mask;
  }
  return t;
}
const built = {};
export function circuit(kind) {
  if (built[kind]) return built[kind]; const c = land(kind), high = sampler(c.hills), far = sampler(c.far), snow = kind === 'ski', R = rng(snow ? 31 : 12), cols = [], group = new THREE.Group(), heap = new Heap(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), mat = (l, o = {}) => new THREE.MeshLambertMaterial({ map: tile(l), flatShading: true, ...o });
  const bark = snow ? barky(0x7b5238, 5) : null, leafs = snow ? [mat([0xbccde0, 0xaec1d7, 0xc8d6e6]), leafy(0x3f7a58, 6)] : [leafy(0x4f9a3a, 7)], stone = rocky(snow ? 0x7c8698 : 0x8b8378, 10), plank = mat([0xb07a42, 0xbd874c, 0xa16d39]), red = mat([0xd8432f, 0xe2523d, 0xc63826]), white = mat([0xf4f4f0, 0xe8e8e2]), dark = mat([0x2a2e36, 0x343943]);
  const n = SIZE + 1, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; pos.set([i - HALF, c.hills[k], j - HALF], k * 3); uv.set([i / SIZE, j / SIZE], k * 2); if (i < SIZE && j < SIZE) idx.push(k, k + n, k + 1, k + n, k + n + 1, k + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const floor = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: carpet(c, high), flatShading: true })); floor.receiveShadow = true; floor.castShadow = snow; group.add(floor);
  const up = new V(0, 1, 0), beam = (m, a, b, r0, r1, sides = 7) => { const A = new V(...a), B = new V(...b), L = A.distanceTo(B); heap.add(m, new THREE.CylinderGeometry(r1, r0, L, sides, Math.max(1, Math.round(L / 2))), M.compose(A.clone().lerp(B, .5), Q.setFromUnitVectors(up, B.clone().sub(A).normalize()), new V(1, 1, 1))); }, block = (m, x, y, z, hx, hy, hz, yaw = 0, solid = true) => { heap.add(m, new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), M.compose(new V(x, y, z), Q.setFromAxisAngle(up, yaw), new V(1, 1, 1))); if (solid) cols.push({ t: 'b', kind: 'stone', c: [x, y, z], h: [hx, hy, hz], yaw, cs: Math.cos(yaw), sn: Math.sin(yaw) }); };
  for (let k = -56; k <= 56; k += 4) for (const [ax, az, yaw] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]]) { const d = 57.6 + R() * 1.2, x = ax ? ax * d : k, z = az ? az * d : k; if (far(x, z) < c.width + 2.5) continue; const y = high(x, z), h = (snow ? 3 : 4.5) + R() * 4, deep = 1.5 + R(); block(stone, x, y + h / 2 - 1.5, z, yaw ? 2.15 : deep, h / 2 + 1, yaw ? deep : 2.15, 0, false); if (R() < .6) { const X = x - ax * 1.9, Z = z - az * 1.9, low = Math.min(high(X - ax * .9, Z - az * .9), high(X, Z)) - .6, tall = Math.max(1, (y + h * .4 - low) / 2); block(stone, X, low + tall, Z, yaw ? 1.3 : .9, tall, yaw ? .9 : 1.3, 0, false); } if (!snow) heap.add(leafs[0], new THREE.BoxGeometry(yaw ? 4.4 : deep * 2 + .2, .35, yaw ? deep * 2 + .2 : 4.4), M.makeTranslation(x, y + h - .4, z)); }
  const trees = [], variation = rng(527);
  const spots = []; for (let t = 0; t < 2600 && spots.length < (snow ? 46 : 74); t++) { const x = (R() * 2 - 1) * 58, z = (R() * 2 - 1) * 58, q = far(x, z), slope = Math.hypot(high(x + 1, z) - high(x - 1, z), high(x, z + 1) - high(x, z - 1)) / 2; if (q < c.width + (snow ? 3.1 : 3) || slope > (snow ? 1.5 : .9) || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 4.6)) continue; if (snow && Math.hypot(x, z) < 14) continue; spots.push([x, z]); }
  for (const [x, z] of spots) { const y = high(x, z) - .4, h = snow ? 4.5 + R() * 3 : 6 + R() * 4.5, r = snow ? .36 + R() * .2 : .58 + R() * .34, bend = [(R() - .5) * 1.2, (R() - .5) * 1.2]; if (!snow && R() < .16) { const s = .7 + R() * 1.1; heap.add(stone, new THREE.IcosahedronGeometry(s, 0), M.compose(new V(x, y + s * .5, z), Q.setFromAxisAngle(up, R() * 6), new V(1.2, .8, 1))); cols.push({ t: 'c', kind: 'boulder', a: [x, y + s * .5, z], b: [x, y + s * .5 + .01, z], r: s * .85 }); continue; }
    if (!snow) {
      const yaw = variation() * Math.PI * 2;
      const height = 1.65 + variation() * 1.35;
      const width = Math.min(1.42 + variation() * .93, (far(x,z) - c.width - .4) / 1.5);
      const depth = width * (.88 + variation() * .22);
      const base = y + .18;
      const matrix = new THREE.Matrix4().compose(new V(x,base,z),Q.setFromAxisAngle(up,yaw),new V(width,height,depth));
      trees.push(matrix);
      cols.push({t:'c',kind:'trunk',a:[x,base,z],b:[x,base+height*4.2,z],r:.175*Math.max(width,depth)});
      continue;
    }
    const top = [x + bend[0], y + h, z + bend[1]]; beam(bark, [x, y, z], top, r * 1.1, r * .72, 8); beam(bark, [x, y, z], [x + bend[0] * .1, y + 1.5, z + bend[1] * .1], r * 1.65, r * 1.02, 8); cols.push({ t: 'c', kind: 'trunk', a: [x, y, z], b: top, r });
    for (let k = 0; k < 4; k++) { const f = .35 + k * .2, w = 2.1 - k * .45, yy = y + h * f; heap.add(leafs[1], new THREE.ConeGeometry(w, 1.7, 7), M.compose(new V(x + bend[0] * f, yy + .6, z + bend[1] * f), Q.setFromAxisAngle(up, k), new V(1, 1, 1))); heap.add(leafs[0], new THREE.ConeGeometry(w * .72, .95, 7), M.compose(new V(x + bend[0] * f, yy + 1.06, z + bend[1] * f), Q.setFromAxisAngle(up, k), new V(1, 1, 1))); }
  }
  const arch = (p, text, back) => { const w = c.width + 1, y = high(p.x, p.z), rx = -Math.cos(p.h), rz = Math.sin(p.h); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) block(k % 2 ? white : red, p.x + rx * w * s, y + .55 + k * 1.05, p.z + rz * w * s, .34, .53, .34, p.h, true); const m = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + .9, 1.25, .5), [dark, dark, dark, dark, sign(text, back, '#fff', 512, 64), sign(text, back, '#fff', 512, 64)]); m.position.set(p.x, y + 5.7, p.z); m.rotation.y = p.h + Math.PI; m.castShadow = true; group.add(m); };
  if (c.closed) arch(c.path[0], 'PFP LABS CHRISTMAS CUP', '#b3122a'); else { arch(c.path[10], 'START', '#2f6fe0'); arch(c.path[c.path.length - 6], 'FINISH', '#b3122a'); }
  const poles = []; c.gates.forEach((p, i) => { if (c.closed && i === c.gates.length - 1 || !c.closed && i === c.gates.length - 1) return; const w = c.width + .35, rx = -Math.cos(p.h), rz = Math.sin(p.h), flagM = new THREE.MeshLambertMaterial({ color: 0xffc93c, side: THREE.DoubleSide, emissive: 0x3a2400 }); for (const s of [-1, 1]) { const x = p.x + rx * w * s, z = p.z + rz * w * s, y = high(x, z); beam(white, [x, y - .2, z], [x, y + 2.7, z], .07, .06, 5); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .68).translate(-.52 * s, 0, 0), flagM); f.position.set(x, y + 2.3, z); f.rotation.y = p.h + Math.PI; group.add(f); } poles.push(flagM); });
  for (let i = 0; i < c.path.length; i += 9) { const p = c.path[i], q = c.path[c.closed ? (i + 9) % c.path.length : Math.min(c.path.length - 1, i + 9)], bend = Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h)); if (Math.abs(bend) < .42 || snow) continue; const s = Math.sign(bend) > 0 ? 1 : -1, w = c.width + 1.5, x = p.x - Math.cos(p.h) * w * s, z = p.z + Math.sin(p.h) * w * s, y = high(x, z); block(plank, x, y + .42, z, .12, .42, 1.1, p.h, true); const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .8), this_arrow(s > 0)); m.position.set(x - Math.cos(p.h) * -.14 * s, y + .46, z + Math.sin(p.h) * -.14 * s); m.rotation.y = p.h + (s > 0 ? Math.PI / 2 : -Math.PI / 2); group.add(m); }
  if (!snow) { const p = c.path[12], w = c.width + 4.2; for (let k = 0; k < 3; k++) for (let i = -2; i <= 2; i++) { const x = p.x - Math.cos(p.h) * (w + k * 1.1) + Math.sin(p.h) * i * 2.4, z = p.z + Math.sin(p.h) * (w + k * 1.1) + Math.cos(p.h) * i * 2.4, y = high(p.x, p.z); if (Math.abs(x) > 58 || Math.abs(z) > 58) continue; block(plank, x, y + .2 + k * .55, z, .55, .3 + k * .28, 1.18, p.h, true); } }
  for (const [x, z, a, b] of [[0, -59.2, 60, .6], [0, 59.2, 60, .6], [-59.2, 0, .6, 60], [59.2, 0, .6, 60]]) cols.push({ t: 'b', kind: 'stone', c: [x, 30, z], h: [a, 40, b], yaw: 0, cs: 1, sn: 0 });
  heap.put(group);
  const ready = snow ? Promise.resolve() : Promise.all([winter(floor.material, stone, leafs[0]), festive(group,c,high,far,spots,trees)]);
  ready.catch(error => console.warn('Christmas circuit assets unavailable', error));
  const slots = Array.from({ length: 10 }, (_, i) => { const s = c.slot(i); return [s.x, high(s.x, s.z), s.z]; }); return built[kind] = { c, ready, group, poles, high, far, world: { radius: 84, top: snow ? 62 : 40, ground: high, spawns: slots, cols } };
}
function this_arrow(left) { const c = document.createElement('canvas'); c.width = 64; c.height = 24; const x = c.getContext('2d'); x.fillStyle = '#16181c'; x.fillRect(0, 0, 64, 24); x.fillStyle = '#ffc93c'; for (let k = 0; k < 4; k++) for (let j = 0; j < 20; j++) { const o = j < 10 ? j : 19 - j, u = k * 16 + 3 + (left ? 9 - o : o) * .8; x.fillRect(Math.floor(u), 2 + j, 5, 1); } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: 0x332200 }); }
