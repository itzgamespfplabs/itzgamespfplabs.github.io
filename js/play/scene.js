import * as THREE from '../../lib/three.module.js';
import { install, extend, cols, trees, lamps, pads, ropes, ground, rng, RW } from './world.js';
import { halo } from './bandit.js';
const M4 = THREE.Matrix4, V = THREE.Vector3, UP = new V(0, 1, 0), col = (h) => new THREE.Color(h);
const PAL = { grassA: col('#3f7f6b'), grassB: col('#6d9a5b'), dirt: col('#a2794f'), cliff: col('#7a5674'), cliff2: col('#b0707a'), bark: col('#5b3f5e'), bark2: col('#7c5468'), rock: col('#8d7f9c'), stone: col('#a99a8f'), wood: col('#c08850'), leaf: ['#ee7c5a', '#f5a552', '#d9596b', '#f0c25e', '#c9507e'].map(col) };
class Build {
  constructor() { this.p = []; this.c = []; }
  add(geo, m, color, vary = 0.08, warp = 0, R = Math.random) {
    const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position, seen = new Map(), v = new V(), t = new THREE.Color();
    for (let i = 0; i < a.count; i += 3) { const k = 1 + (R() - 0.5) * vary * 2; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(a, i + j); if (warp) { const key = `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`; if (!seen.has(key)) seen.set(key, [(R() - 0.5) * warp, (R() - 0.5) * warp, (R() - 0.5) * warp]); const w = seen.get(key); v.x += w[0]; v.y += w[1]; v.z += w[2]; } v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); t.copy(typeof color === 'function' ? color(v) : color).multiplyScalar(k); this.c.push(t.r, t.g, t.b); } }
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); }
}
const span = (a, b) => { const A = new V(...a), d = new V(...b).sub(A), l = d.length(); return [new M4().compose(A, new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l)), new V(1, 1, 1)), l]; };
const tube = (b, p, q, r0, r1, sides, color, R, vary = 0.1) => { const [m, l] = span(p, q), g = new THREE.CylinderGeometry(r1, r0, l + r0 * 0.5, sides, Math.max(1, Math.round(l / 1.6))); g.translate(0, l / 2, 0); b.add(g, m, color, vary, r0 * 0.12, R); };

const stand=(s)=>{
  const yaw=s.yaw||0;
  extend([{t:'b',kind:'wood',c:[s.x,s.y+1.75,s.z],h:[1.9,1.75,.12],yaw,cs:Math.cos(yaw),sn:Math.sin(yaw)}]);
  return s;
};
async function loadMap(){
  const {GLTFLoader}=await import('../../lib/GLTFLoader.js');
  const [data,glb]=await Promise.all([fetch('maps/itzgame.json').then(r=>r.json()),new GLTFLoader().loadAsync('maps/itzgame.glb')]);
  const root=glb.scene,triangles=[],tmp=new V(),q=new V();
  let paintedBoard=null;
  root.updateMatrixWorld(true);
  root.traverse(m=>{
    if(!m.isMesh)return;
    const ref=data.boardSurface, assoc=glb.parser.associations.get(m);
    if(ref&&assoc?.meshes===ref.mesh&&assoc.primitives===ref.primitive&&m.material.name===ref.material)paintedBoard=m;
    const g=m.geometry,attr=g.attributes.position;
    m.receiveShadow=true;
    m.material.side=THREE.DoubleSide;
    m.material.metalness=0;
    m.material.roughness=1;
    if(m.material.map)m.material.map.magFilter=THREE.NearestFilter;
    if(!data.mesh && !m.name.startsWith('GROUND_')&&!m.parent.name.startsWith('GROUND_'))return;
    if(/flame/i.test(m.material.name))return;
    const verts=new Array(attr.count);
    const vert=i=>{
      const j=g.index?g.index.getX(i):i;
      return verts[j]??=new V().fromBufferAttribute(attr,j).applyMatrix4(m.matrixWorld);
    };
    for(let i=0;i<(g.index||attr).count;i+=3){
      const a=vert(i),b=vert(i+1),c=vert(i+2),tri=new THREE.Triangle(a,b,c);
      if(tri.getArea()<1e-8||Math.min(a.y,b.y,c.y)>data.top)continue;
      const n=tri.getNormal(new V());
      if(data.mesh && m.material.name===data.branchMaterial && Math.min(a.y,b.y,c.y)>4.4){
        const [u,v,w]=[[a,b,c],[b,c,a],[c,a,b]].sort((l,r)=>l[0].distanceToSquared(l[1])-r[0].distanceToSquared(r[1]))[0];
        const start=u.clone().lerp(v,.5), width=u.distanceTo(v),length=start.distanceTo(w);
        if(width>.1 && width<.53 && length>1.2 && length<5 && Math.abs(start.y-w.y)<length*.45 && n.y<-.3){
          triangles.push({t:'c',kind:'branch',a:start.toArray(),b:w.toArray(),r:width*.45,sensor:true});
        }
      }
      const mat=m.material.name;
      const doubleWall=Math.abs(a.x-24.7)<4 && Math.abs(a.z-11.15)<3.4 && Math.abs(n.y)<.2;
      const surface=doubleWall?'wood':mat===data.branchMaterial?'bark':
        /pitgroundwinter|079ebb.*_s14$/.test(mat)&&Math.abs(n.y)>.48?'snow':
        /90ade|wood|platform/i.test(mat)||mat.endsWith('_s1')&&Math.abs(n.y)>.65&&Math.min(a.y,b.y,c.y)>3?'wood':'concrete';
      const cliff=mat.includes('dc7a6dd')&&mat.endsWith('_s1')&&!doubleWall&&Math.abs(n.y)<.55;
      triangles.push({t:'tri',kind:'surface',surface,cliff,tri,n,terrain:data.mesh&&surface==='snow',tmp,q,y0:Math.min(a.y,b.y,c.y),y1:Math.max(a.y,b.y,c.y),x0:Math.min(a.x,b.x,c.x),x1:Math.max(a.x,b.x,c.x),z0:Math.min(a.z,b.z,c.z),z1:Math.max(a.z,b.z,c.z)});
    }
  });
  install(data,triangles);
  if(data.boardSurface&&!paintedBoard)console.warn('The configured chalkboard face is missing from this map.');
  return {root, board:paintedBoard||(data.board?stand(data.board):null)};
}
export async function makeScene(small) {
  const scene = new THREE.Scene(), R = rng(9), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), id = new M4();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;vec3 a=vec3(.94,.6,.45),b=vec3(.72,.36,.5),c=vec3(.16,.17,.38);vec3 k=mix(a,b,smoothstep(.0,.28,h));k=mix(k,c,smoothstep(.2,.85,h));float s=max(0.,dot(n,normalize(vec3(-.6,.2,-.75))));k+=vec3(1.,.72,.4)*(pow(s,350.)*1.3+pow(s,9.)*.28);vec2 g=floor(n.xz/(n.y+.35)*70.);float r=fract(sin(dot(g,vec2(12.9,78.2)))*43758.5);k+=step(.994,r)*smoothstep(.35,.8,h)*.7;gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' }));
  scene.add(sky); scene.add(new THREE.HemisphereLight('#ffd9c2', '#4a4a78', 1.75)); const sun = new THREE.DirectionalLight('#ffc58a', 2.7); sun.position.set(-24, 30, -30); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);

  const q=new URLSearchParams(location.search),local=['localhost','127.0.0.1'].includes(location.hostname);
  const course=local&&q.has('dev')&&q.get('map')==='lantern';
  if(!course)try{
    const forest=await loadMap();
    scene.add(forest.root);
    scene.add(new THREE.HemisphereLight('#fff8e9','#bfc4da',1.25));
    return {scene,board:forest.board,tick(t,at){sky.position.copy(at)}};
  }catch(error){console.warn('Using Lantern Hollow fallback',error)}
  if(course){
    const {curves}=await import('/tools/curves.js'),{tris,points}=curves(THREE,ground,trees);
    extend(tris);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:'#b7a08e',flatShading:true,side:THREE.DoubleSide}));
    m.castShadow=m.receiveShadow=true;scene.add(m);
  }
  const land = new Build(), N = small ? 60 : 84, S = (RW + 5) * 2, tri = new THREE.PlaneGeometry(S, S, N, N); tri.rotateX(-Math.PI / 2); const tp = tri.attributes.position; for (let i = 0; i < tp.count; i++) tp.setY(i, ground(tp.getX(i), tp.getZ(i)));
  const mix = col('#000'); land.add(tri, id, (v) => { const d = Math.hypot(v.x, v.z), k = 0.5 + 0.5 * Math.sin(v.x * 0.21 + 2) * Math.cos(v.z * 0.17); mix.copy(PAL.grassA).lerp(PAL.grassB, k); return d < 9 ? mix.lerp(PAL.dirt, 1 - Math.max(0, d - 6) / 3 > 1 ? 1 : Math.max(0, 1 - Math.max(0, d - 6) / 3)) : d > 38 ? mix.lerp(PAL.cliff, Math.min(1, (d - 38) / 5)) : mix; }, 0.05, 0, R);
  const lm = land.mesh(mat); lm.receiveShadow = true; scene.add(lm);

  const cliff = new Build(), rows = 7, seg = 56, pt = (i, j) => { const a = ((i % seg) / seg) * 6.2832, q = rng((i % seg) * 31 + j * 977 + 5), y = 1 + j * 4.1 + (j ? (q() - 0.5) * 2.2 : 0), r = RW + 0.35 + (j ? q() * 1.5 : 0) + j * 0.55; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, cg = []; for (let i = 0; i < seg; i++) for (let j = 0; j < rows; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1), d = pt(i + 1, j + 1); cg.push(...a, ...b, ...c, ...b, ...d, ...c); }
  const cq = new THREE.BufferGeometry(); cq.setAttribute('position', new THREE.Float32BufferAttribute(cg, 3)); cliff.add(cq, id, (v) => mix.copy(PAL.cliff).lerp(PAL.cliff2, Math.min(1, Math.max(0, v.y / 26 + Math.sin(v.y * 1.4) * 0.12))), 0.08, 0, R); const cm = cliff.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); cm.receiveShadow = true; scene.add(cm);

  const solid = new Build(), leaf = new Build(), ink = col('#4a3350');
  cols.forEach((c) => {
    if (c.kind === 'trunk') tube(solid, c.a, c.b, c.r * 1.05, c.r * 0.92, 8, (v) => mix.copy(PAL.bark).lerp(PAL.bark2, 0.5 + 0.5 * Math.sin(v.y * 2.3 + v.x)), R);
    else if (c.kind === 'branch') tube(solid, c.a, c.b, c.bar ? 0.1 : 0.2, c.bar ? 0.1 : 0.09, 6, c.bar ? PAL.wood : PAL.bark2, R);
    else if (c.kind === 'boulder') solid.add(new THREE.IcosahedronGeometry(c.r, 1), new M4().makeTranslation((c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2), PAL.rock, 0.09, c.r * 0.16, R);
    else if (c.kind === 'stem') tube(solid, c.a, [c.b[0], c.b[1] + 0.4, c.b[2]], 0.4, 0.3, 7, col('#f3dfc3'), R);
    else if (c.t === 'b' && c.kind !== 'pad') { const [x, y, z] = c.h, m = new M4().makeRotationY(c.yaw).setPosition(...c.c); if (c.kind === 'wood') { const n = Math.round(x / 0.42); for (let i = 0; i < n; i++) solid.add(new THREE.BoxGeometry((x * 2) / n - 0.05, y * 2, z * 2 - 0.05 - R() * 0.12), m.clone().multiply(new M4().makeTranslation(-x + ((i + 0.5) * x * 2) / n, 0, 0)), PAL.wood, 0.16, 0, R); } else solid.add(new THREE.BoxGeometry(x * 2, y * 2, z * 2, Math.max(1, Math.round(x)), Math.max(2, Math.round(y)), Math.max(1, Math.round(z))), m, c.kind === 'rock' ? (v) => mix.copy(PAL.rock).lerp(PAL.cliff2, 0.35 + 0.35 * Math.sin(v.y * 1.9)) : PAL.stone, 0.08, 0.09, R); }
  });
  for (const [x, y, z] of pads) solid.add(new THREE.SphereGeometry(1.12, 9, 5, 0, 6.2832, 0, 1.57), new M4().makeScale(1, 0.42, 1).setPosition(x, y + 0.58, z), col('#ff6f91'), 0.14, 0, R);
  for (const r of ropes) { const sag = 5; for (let i = 0; i < sag; i++) { const f = (u) => r.a.map((v, j) => v + (r.b[j] - v) * u - (j === 1 ? Math.sin(u * Math.PI) * 0.4 : 0)); tube(solid, f(i / sag), f((i + 1) / sag), 0.05, 0.05, 4, ink, R); } for (const [x, y, z] of r.bars) for (const s of [-0.95, 0.95]) tube(solid, [x + r.side[0] * s, y, z + r.side[1] * s], [x, y + 2, z], 0.025, 0.025, 3, ink, R); }
  for (const t of trees) { const tone = PAL.leaf[Math.floor(t.tone * 4.99)], top = t.pts[3]; solid.add(new THREE.SphereGeometry(t.r * 0.66, 9, 6), new M4().setPosition(...top), PAL.bark2, 0.08, 0.1, R); for (let i = 0; i < 4; i++) { const a = i * 2.1 + t.tone * 6, d = i ? 1.75 : 1.6, s = 1.15 + R() * 0.35; leaf.add(new THREE.IcosahedronGeometry(s, 1), new M4().makeScale(1, 0.62, 1).setPosition(top[0] + Math.cos(a) * d, top[1] - 0.55, top[2] + Math.sin(a) * d), tone, 0.12, 0.3, R); } for (const [, e] of t.branches) if (R() < 0.85) leaf.add(new THREE.IcosahedronGeometry(0.62 + R() * 0.4, 0), new M4().makeScale(1.15, 0.6, 1.15).setPosition(e[0], e[1] + 0.35, e[2]), tone, 0.14, 0.2, R); }
  for (let i = 0; i < (small ? 260 : 620); i++) { const a = R() * 6.283, d = 7 + Math.sqrt(R()) * 33, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.16 + R() * 0.3; leaf.add(new THREE.ConeGeometry(0.1, 1, 3), new M4().makeRotationY(R() * 6).scale(new V(1, s, 1)).setPosition(x, ground(x, z) + s / 2 - 0.03, z), R() < 0.12 ? PAL.leaf[Math.floor(R() * 5)] : PAL.grassB, 0.2, 0, R); }
  const sm = solid.mesh(mat), lf = leaf.mesh(mat); sm.castShadow = sm.receiveShadow = true; lf.castShadow = true; lf.receiveShadow = true; scene.add(sm, lf);

  const lampG = new THREE.IcosahedronGeometry(1, 0), lampM = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: '#ffe08a' }), lamps.length), hang = new Build(); lamps.forEach(([x, y, z, r, up], i) => { lampM.setMatrixAt(i, new M4().makeScale(r, r * 1.25, r).setPosition(x, y, z)); const h = halo('#ffb44d', r * 9, 0.42); h.position.set(x, y, z); scene.add(h); if (up) tube(hang, [x, y, z], [x, up, z], 0.02, 0.02, 3, ink, R); }); scene.add(lampM, hang.mesh(mat));
  const board = stand({ x: 0, y: ground(0, 0), z: 0, yaw: 0.8 });
  return { scene, board, tick(t, at) { sky.position.set(at.x, 0, at.z); const q = 2; sun.target.position.set(Math.round(at.x / q) * q, 2, Math.round(at.z / q) * q); sun.position.copy(sun.target.position).add(A.set(-24, 30, -30)); } };
}
const A = new V();
