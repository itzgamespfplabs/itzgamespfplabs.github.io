import * as THREE from '../../lib/three.module.js';

const stride=12*3, block=4;

function partition(mesh,vertices){
  const source=mesh.geometry, index=source.index;
  const boxes=[];
  for(let i=0;i<index.count;i+=stride){
    const box=new THREE.Box3();
    const end=Math.min(i+stride,index.count);
    for(let j=i;j<end;j++)box.expandByPoint(vertices[index.array[j]]);
    boxes.push(box.expandByScalar(.012));
  }
  const regions=[];
  for(let i=0;i<boxes.length;i+=block){
    const bounds=new THREE.Box3();
    for(let j=i;j<Math.min(i+block,boxes.length);j++)bounds.union(boxes[j]);
    regions.push(bounds);
  }
  return {boxes,regions};
}

function prepare(mesh,{boxes,regions}){
  const source=mesh.geometry;
  const proxy=new THREE.Mesh(source,mesh.material);
  proxy.matrixWorld.copy(mesh.matrixWorld);
  const draw=new THREE.BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))draw.setAttribute(name,attr);
  const indices=source.index;
  const visible=new THREE.BufferAttribute(new indices.array.constructor(indices.count),1);
  visible.setUsage(THREE.DynamicDrawUsage);
  draw.setIndex(visible);
  draw.boundingBox=source.boundingBox;
  draw.boundingSphere=source.boundingSphere;
  mesh.geometry=draw;
  const flags=new Uint8Array(boxes.length);
  const previous=new Int8Array(regions.length);
  let version=-1;
  function update(frustum,moved){
    let changed=version!==indices.version;
    if(!moved&&!changed)return;
    if(moved)for(let k=0;k<regions.length;k++){
      const region=regions[k],a=region.min,b=region.max;
      let state=1;
      for(const p of frustum.planes){
        const {x,y,z}=p.normal;
        const lo=x*(x<0?b.x:a.x)+y*(y<0?b.y:a.y)+z*(z<0?b.z:a.z)+p.constant;
        if(lo>=0)continue;
        if(x*(x<0?a.x:b.x)+y*(y<0?a.y:b.y)+z*(z<0?a.z:b.z)+p.constant<0){state=0;break}
        state=-1;
      }
      const start=k*block,end=Math.min(start+block,boxes.length);
      if(state>=0){
        if(previous[k]!==state){flags.fill(state,start,end);changed=true}
      }else for(let i=start;i<end;i++){
        const on=frustum.intersectsBox(boxes[i])?1:0;
        if(on!==flags[i]){flags[i]=on;changed=true}
      }
      previous[k]=state;
    }
    if(!changed)return;
    version=indices.version;
    let count=0;
    for(let i=0;i<flags.length;){
      if(!flags[i]){i++;continue}
      const start=i*stride;
      while(flags[++i]){}
      const end=Math.min(indices.count,i*stride);
      visible.array.set(indices.array.subarray(start,end),count);
      count+=end-start;
    }
    draw.setDrawRange(0,count);
    if(count){
      visible.clearUpdateRanges();
      visible.addUpdateRange(0,count);
      visible.needsUpdate=true;
    }
  }
  proxy.raycast=function(ray,hits){
    try{
      for(let i=0;i<regions.length;){
        if(!ray.ray.intersectsBox(regions[i])){i++;continue}
        const start=i*stride*block;
        while(++i<regions.length&&ray.ray.intersectsBox(regions[i])){}
        source.setDrawRange(start,i*stride*block-start);
        THREE.Mesh.prototype.raycast.call(this,ray,hits);
      }
    }finally{source.setDrawRange(0,Infinity)}
  };
  return {proxy,update};
}

function mergePieces(root,looks,tasks){
  const groups=new Map();
  for(const mesh of looks){
    const g=mesh.geometry,mat=mesh.material;
    if(!g.index||g.index.count>240||mesh.children.length||mesh.castShadow||mat.transparent||
       mesh.matrixWorld.determinant()<=0||!g.attributes.uv||!g.attributes.normal||
       Object.keys(g.attributes).length!==3)continue;
    let group=groups.get(mat);
    if(!group)groups.set(mat,group=[]);
    group.push(mesh);
  }
  for(const [material,meshes] of groups){
    if(meshes.length<4)continue;
    const geometry=new THREE.BufferGeometry();
    const pos=[],uv=[],norm=[],idx=[],pieces=[],v=new THREE.Vector3(),n=new THREE.Matrix3();
    const inverse=root.matrixWorld.clone().invert();
    for(const mesh of meshes){
      const m=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
      const g=mesh.geometry,offset=pos.length/3;
      n.getNormalMatrix(m);
      for(let j=0;j<g.attributes.position.count;j++){
        v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m);
        pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(n);
        norm.push(v.x,v.y,v.z);
        uv.push(g.attributes.uv.getX(j),g.attributes.uv.getY(j));
      }
      pieces.push({src:g.index,version:g.index.version,base:offset,first:idx.length});
      for(const i of g.index.array)idx.push(i+offset);
      mesh.visible=false;
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(idx);
    const batch=new THREE.Mesh(geometry,material);
    batch.receiveShadow=true;
    tasks.push(()=>{
      for(const part of pieces){
        const {src,base,first}=part;
        if(src.version===part.version)continue;
        for(let i=0;i<src.count;i++)geometry.index.array[first+i]=src.array[i]+base;
        part.version=src.version;
        geometry.index.needsUpdate=true;
      }
    });
    root.add(batch);
  }
}

export function forestBatches(){
  const groups=new Map();
  return {
    add(mesh,vertices){
      const g=mesh.geometry;
      if(!g.index||g.index.count<2400||mesh.castShadow||mesh.material.transparent||mesh.isSkinnedMesh||mesh.isInstancedMesh)return;
      groups.set(mesh,partition(mesh,vertices));
    },
    attach(scene,root,looks){
      const tasks=[];
      mergePieces(root,looks,tasks);
      for(let i=0;i<looks.length;i++){
        const mesh=looks[i],boxes=groups.get(mesh);
        if(!boxes)continue;
        const {proxy,update}=prepare(mesh,boxes);
        looks[i]=proxy;
        tasks.push(update);
      }
      const matrix=new THREE.Matrix4(),last=new THREE.Matrix4(),frustum=new THREE.Frustum();
      scene.onBeforeRender=(renderer,scene,camera)=>{
        if(!root.visible)return;
        matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        const moved=!matrix.equals(last);
        if(moved){
          last.copy(matrix);
          frustum.setFromProjectionMatrix(matrix);
        }
        for(const update of tasks)update(frustum,moved);
      };
    }
  };
}
