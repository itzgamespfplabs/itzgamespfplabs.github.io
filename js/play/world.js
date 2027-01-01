export let RW = 44, TOP = 21;
export const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let map=null,away=null;
export function ground(x,z){
  if(away)return away.ground(x,z);
  if(map){
    let g=map.floor;
    for(const c of terrain.get(key(x,z))||NONE){
      if(!c.terrain||Math.abs(c.n.y)<.55||x<c.x0||x>c.x1||z<c.z0||z>c.z1)continue;
      const {a}=c.tri,y=a.y-((x-a.x)*c.n.x+(z-a.z)*c.n.z)/c.n.y;
      if(y>g && y<=4 && c.tri.containsPoint(c.tmp.set(x,y,z)))g=y;
    }
    return g;
  }
  const d = Math.hypot(x, z), rim = Math.max(0, d - 35) / 9;
  return (0.95 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.23 + z * 0.19)) * ease(5, 14, d) + rim * rim * 2.6;
}
export let cols = [];
export const trees = [], lamps = [], pads = [], ropes = [];
const cap = (kind, a, b, r, extra) => cols.push({ t: 'c', kind, a, b, r, ...extra }) - 1;
const box = (kind, c, h, yaw = 0, extra) => cols.push({ t: 'b', kind, c, h, yaw, cs: Math.cos(yaw), sn: Math.sin(yaw), ...extra }) - 1;

{
  const R = rng(41), keep = [[0, 0, 9.5], [23, -15, 9], [-24, 16, 6.5]];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box('stone', [sx * 3.4, 5.6, sz * 3.4], [0.85, 7, 0.85]);
  box('wood', [0, 5.4, 0], [2.3, 0.16, 2.3]);
  box('wood', [0, 12.75, 0], [4.6, 0.18, 4.6]);
  for (const s of [-1, 1]) { box('stone', [s * 5.75, 3.4, 0], [0.55, 4.6, 1.5]); box('stone', [0, 2.6, s * 5.75], [1.5, 3.8, 0.55]); }
  lamps.push([0, 15.2, 0, 1.5], [0, 4.5, 0, 0.5]);

  const yaw = 0.5, cs = Math.cos(yaw), sn = Math.sin(yaw), at = (u, v) => [23 + u * cs + v * sn, -15 - u * sn + v * cs];
  [[-5.4, 7.5], [-2.65, 9.2], [0.1, 6.6], [3.7, 8.6], [6.45, 5.4]].forEach(([u, h], i) => { const [x, z] = at(u, i % 2 ? 0.9 : -0.9); box('rock', [x, ground(x, z) + h / 2 - 1, z], [0.62, h / 2 + 1, 4.4], yaw); lamps.push([x, ground(x, z) + h + 0.45, z, 0.32]); });

  for (const [x, z, r] of [[-24, 16, 2.6], [-20.6, 17.6, 1.7], [-26.5, 12.4, 1.9], [-22.4, 12.8, 1.2], [13, 25, 2.1], [10.2, 26.4, 1.4], [-9, -28, 2.3], [-6.2, -26.4, 1.3], [33, 9, 2.4], [-35, -6, 2.5]]) cap('boulder', [x, ground(x, z) + r * 0.25, z], [x, ground(x, z) + r * 0.45, z], r);
  for (const [x, z] of [[9, 9.5], [-11, -9], [-30, 24], [27, 21], [30, -26], [-14, 30]]) { const y = ground(x, z); pads.push([x, y, z]); cap('stem', [x, y - 0.4, z], [x, y + 0.35, z], 0.34); box('pad', [x, y + 0.82, z], [0.95, 0.2, 0.95]); }

  for (let n = 0; n < 4000 && trees.length < 25; n++) {
    const a = R() * 6.283, d = 9 + R() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (keep.some(([u, v, r]) => Math.hypot(x - u, z - v) < r) || pads.some((p) => Math.hypot(x - p[0], z - p[2]) < 3) || trees.some((t) => Math.hypot(x - t.x, z - t.z) < 7.2)) continue;
    const H = 9.5 + R() * 5, r = 0.52 + R() * 0.3, y = ground(x, z) - 0.6, pts = [[x, y, z]];
    let la = R() * 6.283;
    for (let i = 1; i < 4; i++) { la += R() - 0.5; const p = pts[i - 1]; pts.push([p[0] + Math.cos(la) * 0.55, p[1] + (H + 0.6) / 3, p[2] + Math.sin(la) * 0.55]); }
    const T = { x, z, H, r, pts, branches: [], tone: R() };
    for (let i = 0; i < 3; i++) cap('trunk', pts[i], pts[i + 1], r * (1 - i * 0.17), { tree: trees.length });
    const count = 6 + Math.floor(R() * 3); let ba = R() * 6.283;
    for (let i = 0; i < count; i++) {
      ba += 2.4 + (R() - 0.5) * 0.5;
      const f = 0.33 + (i / count) * 0.62, k = Math.min(2, Math.floor(f * 3)), u = f * 3 - k, p = pts[k].map((v, j) => v + (pts[k + 1][j] - v) * u), L = (3 + R() * 2.1) * (1 - f * 0.25), up = 0.1 + R() * 0.24, e = [p[0] + Math.cos(ba) * L, p[1] + up * L, p[2] + Math.sin(ba) * L];
      T.branches.push([p, e]); cap('branch', p, e, 0.17, { tree: trees.length });
      if (R() < 0.3) { const q = p.map((v, j) => v + (e[j] - v) * 0.72); lamps.push([q[0], q[1] - 0.75, q[2], 0.24, q[1]]); }
    }
    trees.push(T);
  }
  const used = new Set();
  const pairs = []; trees.forEach((a, i) => trees.forEach((b, j) => { if (j > i) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 9 && d < 16) pairs.push([d, i, j]); } }));
  pairs.sort((a, b) => b[0] - a[0]);
  for (const [d, i, j] of pairs) {
    if (ropes.length >= 8 || used.has(i) || used.has(j)) continue;
    const a = trees[i], b = trees[j], dx = (b.x - a.x) / d, dz = (b.z - a.z) / d, y = Math.max(ground(a.x, a.z), ground(b.x, b.z)) + 5.4, mid = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    if (Math.hypot(...mid) < 9 || Math.hypot(mid[0] - 23, mid[1] + 15) < 9) continue;
    used.add(i); used.add(j);
    const n = Math.floor((d - 3) / 3.1), bars = [];
    for (let k = 0; k < n; k++) { const s = d / 2 + (k - (n - 1) / 2) * 3.1, x = a.x + dx * s, z = a.z + dz * s; cap('branch', [x - dz * 1.1, y, z + dx * 1.1], [x + dz * 1.1, y, z - dx * 1.1], 0.1, { bar: 1 }); bars.push([x, y, z]); }
    ropes.push({ a: [a.x, y + 2.2, a.z], b: [b.x, y + 2.2, b.z], bars, side: [-dz, dx] });
  }
  for (const i of [3, 11, 17]) { const t = trees[i]; if (!t) continue; const p = t.pts[1]; box('wood', [p[0], p[1] + 1.2, p[2]], [2.3, 0.14, 2.3], t.tone * 3, { deck: 1 }); lamps.push([p[0] + 1.9, p[1] + 1.9, p[2] + 1.2, 0.26]); }
}

let CELL = 4;
let centers=null,grid=new Map(), terrain=new Map(), layers=new Map(), branchTiles=[];
const key = (x, z) => (Math.floor(x / CELL) + 64) * 256 + Math.floor(z / CELL) + 64;
export let branches=[];
function branchIndex(radius){
  const tiles=new Map();
  for(const c of branches){
    const d=radius+c.half+c.r;
    for(let i=Math.floor((c.mx-d)/4);i<=Math.floor((c.mx+d)/4);i++)
      for(let j=Math.floor((c.mz-d)/4);j<=Math.floor((c.mz+d)/4);j++){
        const key=i*256+j;
        let list=tiles.get(key);
        if(!list)tiles.set(key,list=[]);
        list.push(c);
      }
  }
  return tiles;
}
let missing=0,version=0;const swept=new Map(),boughs=new WeakMap();
const alive=list=>{
  if(!missing||!list.length)return list;
  let e=boughs.get(list);
  if(!e||e.v!==version)boughs.set(list,e={v:version,list:list.filter(c=>!c.gone)});
  return e.list;
};
export function localBranches(x,z,radius){
  if(!branchTiles.length||radius>12)return alive(branches);
  const tiles=branchTiles[radius<=2?0:radius<=6.5?1:2];
  return alive(tiles.get(Math.floor(x/4)*256+Math.floor(z/4))||NONE);
}
export function lift(boxes,pad=.14){
  const taken=[];
  for(const b of boxes){
    for(const c of inRegion(b.min,b.max,pad)){
      if(c.gone)continue;
      const m=c.t==='tri'?[(c.x0+c.x1)/2,(c.y0+c.y1)/2,(c.z0+c.z1)/2]:c.t==='c'?[0,1,2].map(i=>(c.a[i]+c.b[i])/2):c.c;
      if(m[0]<b.min.x-pad||m[0]>b.max.x+pad||m[1]<b.min.y-pad||m[1]>b.max.y+pad||m[2]<b.min.z-pad||m[2]>b.max.z+pad)continue;
      if(c.t==='tri'&&!c.sensor&&Math.abs(c.n.y)>.6&&c.y1<b.min.y+.1)continue;
      c.gone=true;taken.push(c);
    }
  }
  if(taken.length){missing+=taken.length;version++}
  return()=>{if(!taken.length)return;for(const c of taken)c.gone=false;missing-=taken.length;version++;taken.length=0};
}
function index(){
  centers=null;
  branches=cols.filter(c=>c.kind==='branch');
  for(const c of branches){c.mx=(c.a[0]+c.b[0])/2;c.mz=(c.a[2]+c.b[2])/2;c.half=Math.hypot(c.b[0]-c.a[0],c.b[2]-c.a[2])/2}

  branchTiles=branches.length>64?[2,6.5,12].map(branchIndex):[];
grid.clear();terrain.clear();layers.clear();
cols.forEach((c, i) => {
  c.i = i; let x0, x1, z0, z1; const m = c.t==='tri'?.85:3.3;
  if(c.t==='tri')({x0,x1,z0,z1}=c);
  else
  if (c.t === 'c') { x0 = Math.min(c.a[0], c.b[0]) - c.r; x1 = Math.max(c.a[0], c.b[0]) + c.r; z0 = Math.min(c.a[2], c.b[2]) - c.r; z1 = Math.max(c.a[2], c.b[2]) + c.r; } else { const e = Math.hypot(c.h[0], c.h[2]); x0 = c.c[0] - e; x1 = c.c[0] + e; z0 = c.c[2] - e; z1 = c.c[2] + e; }
  for (let x = Math.floor((x0 - m) / CELL); x <= Math.floor((x1 + m) / CELL); x++) for (let z = Math.floor((z0 - m) / CELL); z <= Math.floor((z1 + m) / CELL); z++) { const k = key(x * CELL, z * CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c);
    if(c.terrain){
      if(!terrain.has(k))terrain.set(k,[]);
      terrain.get(k).push(c);
    }
  }
});
}
index();
export function extend(list){
  CELL=1.25;
  for(const c of list)cols.push(c);
  index();
}
export function swapWorld(next){
  if(next&&!away){
    away={ground:next.ground,spawns:next.spawns,cols,pads:pads.slice(),RW,TOP,map,CELL,centers,grid,terrain,layers,branches,branchTiles};
    cols=next.cols.map(c=>({...c}));
    grid=new Map();terrain=new Map();layers=new Map();
    pads.length=0;RW=next.radius;TOP=next.top;map=null;CELL=1.25;
    index();
  }else if(!next&&away){
    ({cols,RW,TOP,map,CELL,centers,grid,terrain,layers,branches,branchTiles}=away);
    pads.push(...away.pads);
    away=null;
  }
}
export function install(data,triangles){
  const next=data.cols.map(c=>c.t==='b'?{...c,cs:Math.cos(c.yaw),sn:Math.sin(c.yaw)}:c);
  if(data.spawns.length<10||!data.radius||!data.top)throw Error('Incomplete map');
  CELL=1.25;map=data;RW=data.radius;TOP=data.top;
  cols.length=0;
  for(const c of next)cols.push(c);
  for(const c of triangles)cols.push(c);
  index();
}
export const tallest=()=>{let y=0;const wood=cols.filter(c=>c.kind==='trunk'||c.kind==='branch');for(const c of wood.length?wood:cols)y=Math.max(y,c.t==='c'?Math.max(c.a[1],c.b[1])+c.r:c.t==='tri'?c.y1:c.c[1]+c.h[1]);return Math.min(y,TOP)};
const NONE = [];
export const movers=[];
export function around(x,z,y){
  const list=still(x,z,y);if(!movers.length)return list;
  const near=movers.filter(c=>Math.hypot(c.c[0]-x,c.c[2]-z)<6);return near.length?list.concat(near):list;
}
export function* inRegion(min,max,pad){
  if(!centers){
    centers=new Map();
    for(const c of cols){
      if(c.terrain)continue;
      const x=c.t==='tri'?(c.x0+c.x1)/2:c.t==='c'?(c.a[0]+c.b[0])/2:c.c[0];
      const z=c.t==='tri'?(c.z0+c.z1)/2:c.t==='c'?(c.a[2]+c.b[2])/2:c.c[2];
      const cell=key(x,z);
      let list=centers.get(cell);
      if(!list)centers.set(cell,list=[]);
      list.push(c);
    }
  }
  const x0=Math.floor((min.x-pad)/CELL),x1=Math.floor((max.x+pad)/CELL);
  const z0=Math.floor((min.z-pad)/CELL),z1=Math.floor((max.z+pad)/CELL);
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
    const list=centers.get(key(i*CELL,j*CELL));
    if(list)yield* list;
  }
}
function still(x,z,y){
  const cell=key(x,z),all=grid.get(cell)||NONE;
  if(missing&&!away){
    let e=swept.get(cell);
    if(!e||e.v!==version||e.all!==all)swept.set(cell,e={v:version,all,list:all.filter(c=>!c.gone),levels:new Map()});
    if(e.list.length<480||y===undefined)return e.list;
    const n=Math.floor(y/2);let part=e.levels.get(n);
    if(!part)e.levels.set(n,part=e.list.filter(c=>c.t!=='tri'||c.y0<=n*2+3.2&&c.y1>=n*2-1.2));
    return part;
  }
  if(all.length<480||y===undefined)return all;
  const level=Math.floor(y/2),k=cell*128+level;
  let slice=layers.get(k);
  if(!slice){
    slice=all.filter(c=>c.t!=='tri'||c.y0<=level*2+3.2&&c.y1>=level*2-1.2);
    layers.set(k,slice);
  }
  return slice;
}

export function near(c,x,y,z,r){
  return c.t!=='tri'||(x>=c.x0-r&&x<=c.x1+r&&z>=c.z0-r&&z<=c.z1+r&&y>=c.y0-r&&y<=c.y1+r);
}
export function topAt(x,z,y,depth){
  let best=-Infinity;
  const g=ground(x,z);
  if(g<=y&&g>=y-depth)best=g;
  for(const c of around(x,z,y)){
    if(c.sensor||c.kind==='branch')continue;
    let h=-Infinity;
    if(c.t==='tri'){
      if(Math.abs(c.n.y)<.5||x<c.x0||x>c.x1||z<c.z0||z>c.z1||c.y0>y||c.y1<y-depth)continue;
      const {a}=c.tri,at=a.y-((x-a.x)*c.n.x+(z-a.z)*c.n.z)/c.n.y;
      if(c.tri.containsPoint(c.tmp.set(x,at,z)))h=at;
    }else if(c.t==='b'){
      const rx=x-c.c[0],rz=z-c.c[2];
      if(Math.abs(rx*c.cs-rz*c.sn)<=c.h[0]&&Math.abs(rx*c.sn+rz*c.cs)<=c.h[2])h=c.c[1]+c.h[1];
    }else{
      if(x<Math.min(c.a[0],c.b[0])-c.r||x>Math.max(c.a[0],c.b[0])+c.r||z<Math.min(c.a[2],c.b[2])-c.r||z>Math.max(c.a[2],c.b[2])+c.r)continue;
      for(let q=y;q>=y-depth&&q>best;q-=.04)if(touch(c,x,q,z,T).d<=0){h=q;break}
    }
    if(h<=y&&h>=y-depth&&h>best)best=h;
  }
  return best;
}
export function summit(x,y,z){
  let cx=x,cz=z,top=y,far=0;
  for(let pass=0;pass<2;pass++){
    const pts=[];
    let high=-Infinity,rim=0,open=0;
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
      const d=Math.hypot(i,j)*.2;
      if(d>1.25)continue;
      const px=cx+i*.2,pz=cz+j*.2,h=topAt(px,pz,y+.5,1.7);
      pts.push([px,pz,h]);
      if(h>high)high=h;
      if(d>1){rim++;if(h<y-.9)open++}
    }
    const on=pts.filter(q=>q[2]>high-.35);
    if(!Number.isFinite(high)||pass&&open<rim*.8)return null;
    if(!pass){
      cx=on.reduce((s,q)=>s+q[0],0)/on.length;cz=on.reduce((s,q)=>s+q[1],0)/on.length;
    }else{
      far=Math.max(...on.map(q=>Math.hypot(q[0]-cx,q[1]-cz)));
      if(far>.95)return null;
    }
    top=high;
  }
  return top-ground(cx,cz)>2.5?{x:cx,y:topAt(cx,cz,top+.05,.6),z:cz,r:far}:null;
}
export function palmHeight(x,z,expected){
  if(away||movers.length){const y=topAt(x,z,expected+.34,.72);if(Number.isFinite(y))return y}
  if(!map){const g=ground(x,z);return Math.abs(g-expected)<.6?g:expected}
  let best=.31,height=expected;
  for(const c of around(x,z,expected)){
    if(c.t!=='tri'||Math.abs(c.n.y)<.57||x<c.x0||x>c.x1||z<c.z0||z>c.z1||expected<c.y0-best||expected>c.y1+best)continue;
    const {a}=c.tri,y=a.y-((x-a.x)*c.n.x+(z-a.z)*c.n.z)/c.n.y;
    if(Math.abs(y-expected)<best&&c.tri.containsPoint(c.tmp.set(x,y,z))){height=y;best=Math.abs(y-expected)}
  }
  return height;
}
export function touch(c, x, y, z, o) {
  if(c.t==='tri'){
    const v=c.tmp.set(x,y,z);
    c.tri.closestPointToPoint(v,c.q);
    const d=v.sub(c.q).length();
    if(d<1e-7)v.copy(c.n);else v.divideScalar(d);
    o.x=v.x;o.y=v.y;o.z=v.z;o.d=d;o.qx=c.q.x;o.qy=c.q.y;o.qz=c.q.z;
    return o;
  }
  if (c.t === 'c') {
    const [ax, ay, az] = c.a, bx = c.b[0] - ax, by = c.b[1] - ay, bz = c.b[2] - az, l = bx * bx + by * by + bz * bz;
    const t = l ? Math.min(1, Math.max(0, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / l)) : 0, qx = ax + bx * t, qy = ay + by * t, qz = az + bz * t;
    let nx = x - qx, ny = y - qy, nz = z - qz, d = Math.hypot(nx, ny, nz); if (d < 1e-6) { nx = 0; ny = 1; nz = 0; d = 1; }
    o.x = nx / d; o.y = ny / d; o.z = nz / d; o.d = d - c.r; o.qx = qx; o.qy = qy; o.qz = qz; return o;
  }
  const rx = x - c.c[0], ry = y - c.c[1], rz = z - c.c[2], lx = rx * c.cs - rz * c.sn, lz = rx * c.sn + rz * c.cs, [hx, hy, hz] = c.h;
  const ex = Math.max(-hx, Math.min(hx, lx)), ey = Math.max(-hy, Math.min(hy, ry)), ez = Math.max(-hz, Math.min(hz, lz));
  let nx = lx - ex, ny = ry - ey, nz = lz - ez, d = Math.hypot(nx, ny, nz);
  if (d > 1e-6) { nx /= d; ny /= d; nz /= d; } else {
    const px = hx - Math.abs(lx), py = hy - Math.abs(ry), pz = hz - Math.abs(lz); nx = ny = nz = 0;
    if (py <= px && py <= pz) { ny = Math.sign(ry) || 1; d = -py; } else if (px <= pz) { nx = Math.sign(lx) || 1; d = -px; } else { nz = Math.sign(lz) || 1; d = -pz; }
  }
  o.x = nx * c.cs + nz * c.sn; o.y = ny; o.z = -nx * c.sn + nz * c.cs; o.d = d; o.qx = x - o.x * d; o.qy = y - o.y * d; o.qz = z - o.z * d; return o;
}
const T = {};
export function perch(x,y,z){
  let best=.68,found=null;
  for(const c of localBranches(x,z,.7)){
    if(Math.hypot(c.mx-x,c.mz-z)>c.half+.7||c.half<.3)continue;
    touch(c,x,y,z,T);
    if(T.d<best&&T.y>.6){best=T.d;found=c}
  }
  return found;
}
export function clear(x, y, z, r, thin = false) {
  if (y - ground(x, z) < r || Math.hypot(x, z) > RW - r) return false;
  for (const c of around(x,z,y)) if (!c.sensor && !(thin && c.kind === 'branch') && near(c,x,y,z,r) && touch(c, x, y, z, T).d < r) return false;
  return true;
}
export function reach(x, y, z, dx, dy, dz, len) { let d = 0.4; for (; d < len; d += 0.2) if (!clear(x + dx * d, y + dy * d, z + dz * d, 0.16, true)) return Math.max(0.5, d - 0.25); return len; }
export function spawn(k) { if(away){const [x,y,z]=away.spawns[k%away.spawns.length];return {x,y:y+.5,z}} if(map){const [x,y,z]=map.spawns[k%map.spawns.length];return {x,y,z}} const a = k * 2.399 + 0.7, d = 8.2 + (k % 3) * 1.3; for (let i = 0; i < 30; i++) { const x = Math.cos(a + i * 0.4) * d, z = Math.sin(a + i * 0.4) * d, y = ground(x, z) + 0.6; if (clear(x, y, z, 0.5)) return { x, y, z }; } return { x: 8, y: 3, z: 8 }; }

export function inVoid(p){
  return map?.mesh&&p.y<=map.floor+.421&&ground(p.x,p.z)===map.floor;
}

export function surfaceAt(p){
  let nearest=.58,surface='snow';
  for(const c of around(p.x,p.z,p.y)){
    if(c.sensor||!near(c,p.x,p.y,p.z,nearest))continue;
    const h=touch(c,p.x,p.y,p.z,T);
    if(h.y>.5&&h.d<nearest){nearest=h.d;surface=c.surface||({wood:'wood',trunk:'bark',branch:'bark'}[c.kind]||'concrete')}
  }
  return surface;
}
