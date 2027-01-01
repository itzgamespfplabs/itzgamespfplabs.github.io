import * as THREE from '../../lib/three.module.js'

const url=new URL('../../models/moon.glb',import.meta.url)
async function load(){
  if(url.protocol==='file:' && typeof process!=='undefined'){
    const bytes=await (await import('node:fs/promises')).readFile(url)
    return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  }
  const response=await fetch(url)
  if(!response.ok)throw Error('Moon model unavailable')
  return response.arrayBuffer()
}
const data=await load(),header=new DataView(data)
if(header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==data.byteLength)throw Error('Incomplete moon model')
const size=header.getUint32(12,true),offset=28+size
const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)))
const parts=doc.meshes[0].primitives
function array(id){
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView]
  const Type=a.componentType===5123?Uint16Array:Float32Array
  return new Type(data,offset+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT)
}
const cols=[],radius=40,top=42
for(const [name,width] of [['boxes',6],['capsules',7]]){
  const [start,count]=doc.extras[name]
  const raw=new Int32Array(data,offset+start,count*width)
  for(let i=0;i<raw.length;i+=width){
    const row=Array.from(raw.subarray(i,i+width),v=>v/1000)
    const a=row.slice(0,3),b=row.slice(3,6)
    if(width===6)cols.push({t:'b',kind:'stone',c:a,h:b,yaw:0,cs:1,sn:0})
    else{
      if(a.every((v,k)=>v===b[k]))b[1]+=.001
      cols.push({t:'c',kind:row[6]>.2?'boulder':'branch',a,b,r:row[6]})
    }
  }
}

const bins=Array.from({length:104*104},()=>[])
for(const part of parts){
  if(!['floor','terrain'].includes(part.extras.part))continue
  const p=array(part.attributes.POSITION),idx=array(part.indices)
  for(let k=0;k<idx.length;k+=3){
    const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3
    const x=p[a],z=p[a+2],u=p[b]-x,v=p[b+2]-z,w=p[c]-x,r=p[c+2]-z
    const det=u*r-v*w
    if(Math.abs(det)<1e-8)continue
    const face={x,z,y:p[a+1],dy:p[b+1]-p[a+1],ey:p[c+1]-p[a+1],u:u/det,v:v/det,w:w/det,r:r/det}
    const left=Math.max(-52,Math.floor(x+Math.min(0,u,w))),right=Math.min(51,x+Math.max(0,u,w))
    const near=Math.max(-52,Math.floor(z+Math.min(0,v,r))),far=Math.min(51,z+Math.max(0,v,r))
    for(let i=left;i<=right;i++)for(let j=near;j<=far;j++)bins[i+52+(j+52)*104].push(face)
  }
}
function ground(x,z){
  const list=bins[Math.floor(x)+52+(Math.floor(z)+52)*104]
  let best=0
  if(list)for(const f of list){
    const dx=x-f.x,dz=z-f.z,s=dx*f.r-dz*f.w,t=dz*f.u-dx*f.v
    if(s>=-1e-8&&t>=-1e-8&&s+t<=1.00000001)best=Math.max(best,f.y+s*f.dy+t*f.ey)
  }
  return best
}
const spawns=[]
for(let i=0;i<10;i++){
  const x=(i%5)*2.5,z=i<5?-5:-7.5
  spawns.push([x,ground(x,z),z])
}
export const moon={radius,top,spawns,ground,cols}
const {sin,cos}=Math,tau=Math.PI*2
function batch(){
  const p=[],c=[]
  function point(x,y,z,color){
    p.push(x,y,z)
    c.push(color.r,color.g,color.b)
  }
  function mesh(parent,name,material){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3))
    if(material.isMeshLambertMaterial)g.computeVertexNormals()
    const m=new THREE.Mesh(g,material)
    m.name=name
    parent.add(m)
    return m
  }
  return {point,mesh}
}
const color=n=>new THREE.Color(n)
const lit=()=>new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})
const glow=()=>new THREE.MeshBasicMaterial({vertexColors:true,fog:false})
const animations=new WeakMap()
export async function buildMoon(scene){
  const group=new THREE.Group()
  group.name='Moon'
  const textures=await Promise.all(doc.images.map(async img=>{
    if(typeof document==='undefined')return null
    const v=doc.bufferViews[img.bufferView]
    const src=URL.createObjectURL(new Blob([new Uint8Array(data,offset+v.byteOffset,v.byteLength)],{type:img.mimeType}))
    try{
      const tex=await new THREE.TextureLoader().loadAsync(src)
      tex.flipY=false
      tex.wrapS=tex.wrapT=THREE.RepeatWrapping
      tex.colorSpace=THREE.SRGBColorSpace
      return tex
    }finally{URL.revokeObjectURL(src)}
  }))
  for(const part of parts){
    const g=new THREE.BufferGeometry(),p=array(part.attributes.POSITION)
    g.setAttribute('position',new THREE.BufferAttribute(p,3))
    g.setAttribute('uv',new THREE.BufferAttribute(array(part.attributes.TEXCOORD_0),2))
    g.setIndex(new THREE.BufferAttribute(array(part.indices),1))
    const colors=new Uint8Array(p.length)
    for(let i=0;i<p.length;i+=3){
      const k=Math.min(255,201+p[i+1]*5)
      colors[i]=k
      colors[i+1]=Math.min(255,k+6)
      colors[i+2]=255
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3,true))
    g.computeVertexNormals()
    const material=lit()
    material.side=THREE.DoubleSide
    material.map=textures[part.material]
    const mesh=new THREE.Mesh(g,material)
    mesh.name=part.extras.part
    group.add(mesh)
  }
  let seed=9701
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sky=new THREE.Mesh(new THREE.BoxGeometry(118,73,118),new THREE.MeshBasicMaterial({color:0x05061a,side:THREE.BackSide,fog:false}))
  sky.position.y=27.5
  sky.name='Space'
  group.add(sky)
  const stars=batch()
  for(let i=0;i<1450;i++){
    const a=rand()*tau,y=rand()*2-1,r=Math.sqrt(1-y*y)
    const dir=new THREE.Vector3(r*cos(a),y,r*sin(a))
    const center=dir.clone().multiplyScalar(Math.min(58/Math.abs(dir.x),58/Math.abs(dir.z),35/Math.abs(y)))
    center.y+=27
    const u=new THREE.Vector3(-sin(a),0,cos(a)),v=dir.clone().cross(u)
    const size=.03+rand()**7*.19,t=color([0xffffff,0x93caff,0xffdbad][i%3])
    for(const k of [0,1,2,0,2,3]){
      const q=center.clone().addScaledVector(u,size*cos(k*tau/4)).addScaledVector(v,size*sin(k*tau/4))
      stars.point(q.x,q.y,q.z,t)
    }
  }
  const spark=glow()
  spark.side=THREE.DoubleSide
  stars.mesh(group,'Stars',spark)
  const planet=batch(),sphere=new THREE.IcosahedronGeometry(8,13),p=sphere.attributes.position
  for(let i=0;i<p.count;i+=3){
    const x=p.getX(i)/8,y=p.getY(i)/8,z=p.getZ(i)/8
    const land=sin(7*x+3*z)+cos(8*y-2*x)+.44*sin(17*z+9*y)+.23*cos(33*x)
    const cloud=sin(32*y+5*sin(x*4)+3*z)+cos(9*x+5*z)
    const t=color(Math.abs(y)>.88||cloud>1.48?0xf0fbff:land>.64?0x54c5a0:land>.38?0x40b8d7:0x256bdf)
    t.multiplyScalar(.26+.74*Math.max(0,.45+.6*y-.6*x))
    for(let j=i;j<i+3;j++)planet.point(p.getX(j),p.getY(j),p.getZ(j),t)
  }
  sphere.dispose()
  const earth=planet.mesh(group,'Earth',glow())
  earth.position.set(13,34,-49)
  animations.set(group,{earth})
  moonTick(group,0)
  return group
}

export function moonTick(group,seconds){
  const parts=animations.get(group)
  if(!parts)return
  parts.earth.rotation.y=seconds*.045

}



