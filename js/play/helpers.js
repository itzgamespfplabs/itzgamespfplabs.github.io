import * as T from '../../lib/three.module.js';
import {R,SIDE} from './body.js';
import {NEAR} from './room.js';

import {Bandit} from './bandit.js';
import {EMOTES} from './motion.js';
import {animOf,sample as animate} from '../anims.js';
import {POSES} from '../poses.js';

export function helpers(scene,gl,model,stand){
  const pool=[],lines=new T.Group();scene.add(lines);
  function circle(group,r,y,color,body=false){
    const points=[];
    for(const axis of [0,1,2])for(let i=0;i<32;i++){
      const angle=Math.PI*i/16,x=Math.cos(angle)*r,z=Math.sin(angle)*r;
      points.push(axis===0?[x,y,z]:axis===1?[x,y+z,0]:[0,y+z,x]);
    }
    const coords=[];
    for(let i=0;i<points.length;i++){
      for(const pos of [points[i],points[i%32===31?i-31:i+1]]){
        const q=[...pos];if(body&&q[1]<0)q[1]*=R/SIDE;coords.push(...q);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    const obj=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false}));
    group.add(obj);return obj;
  }
  function boxes(people,on){
    lines.visible=on;
    if(!on)return;
    let i=0;
    for(const {bandit:b} of people.values()){
      if(!b.root.visible)continue;
      if(!pool[i]){
        const group=new T.Group();lines.add(group);
        circle(group,SIDE,0,0x60ffe1,true);circle(group,.235,.38,0x60ffe1);
        pool.push({group,reach:circle(group,NEAR,0,0xffb837)});
      }
      const {group,reach}=pool[i++];group.visible=true;group.position.copy(b.root.position);reach.visible=b.hot;
    }
    for(;i<pool.length;i++)pool[i].group.visible=false;
  }
  let demo,look,previewScene,camera,at=0;
  const panel=document.getElementById('emoteDemo');
  function preview(index,dt){
    if(index<0){panel.hidden=true;return}
    if(!demo){
      previewScene=new T.Scene();previewScene.background=new T.Color('#17301f');
      const sun=new T.DirectionalLight(0xfff0cc,2.1);sun.position.set(1,3,4);
      previewScene.add(sun,new T.HemisphereLight(0xffffff,0xcca782,1.8));
      camera=new T.PerspectiveCamera(42,1,.04,10);camera.position.set(0,.14,2.75);camera.lookAt(0,.1,0);
      previewScene.position.set(-stand.x,-stand.y,-stand.z);
      look=model.look;demo=new Bandit(look);previewScene.add(demo.root);
    }
    if(look!==model.look){look=model.look;demo.dress(look)}
    demo.hot=model.tagged;demo.clock=Date.now();at+=dt;
    demo.update({mode:'ground',time:at,emote:EMOTES[index][0],p:stand,yaw:0,v:{x:0,y:0,z:0},h:{},n:{y:1}},dt);
    demo.shade.visible=false;
    const size=Math.round(Math.min(innerHeight*.28,innerWidth*.32,194));
    const x=Math.floor((innerWidth-size)/2),y=Math.floor((innerHeight-size)/2);
    panel.hidden=false;panel.style.width=panel.style.height=size+'px';panel.textContent=EMOTES[index][1];
    gl.setScissorTest(true);gl.setScissor(x,y,size,size);gl.setViewport(x,y,size,size);
    gl.render(previewScene,camera);gl.setScissorTest(false);gl.setViewport(0,0,innerWidth,innerHeight);
  }
  let turn=0;const pale=new T.Color('#6f9c7c');
  function emotes(slices,open){
    if(!open)return;
    if(!demo){preview(0,0);panel.hidden=true}
    if(look!==model.look){look=model.look;demo.dress(look)}
    demo.hot=model.tagged;demo.shade.visible=false;demo.root.position.set(stand.x,stand.y,stand.z);demo.root.rotation.y=0;
    const rig=demo.rig,size=Math.min(160,Math.floor(gl.domElement.height/3)),ratio=gl.getPixelRatio(),n=size/ratio;
    if(!rig.b)return;
    const plain=previewScene.background;previewScene.background=pale;camera.fov=29;camera.updateProjectionMatrix();
    gl.setScissorTest(true);gl.setScissor(0,0,n,n);gl.setViewport(0,0,n,n);
    for(let k=0;k<2;k++){
      const i=turn++%slices.length,id=EMOTES[i][0],a=animOf(id),pic=slices[i].querySelector('canvas');if(!a||!pic)continue;
      const m=animate(a,performance.now()/1000/a.dur%1,POSES.find(p=>p.id===(a.pose||'chill')),{yaw:0,pitch:0,dist:2,x:0,y:0});
      rig.applyPose(m.pose);if(demo.gl)rig.express(demo.look.mo);gl.render(previewScene,camera);
      const q=pic.getContext('2d');q.clearRect(0,0,pic.width,pic.height);q.drawImage(gl.domElement,0,gl.domElement.height-size,size,size,0,0,pic.width,pic.height);
    }
    previewScene.background=plain;camera.fov=42;camera.updateProjectionMatrix();gl.setScissorTest(false);gl.setViewport(0,0,innerWidth,innerHeight);
  }
  return {boxes,preview,emotes};
}
