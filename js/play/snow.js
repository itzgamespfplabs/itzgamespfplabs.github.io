import * as THREE from '../../lib/three.module.js';
import {GLTFLoader} from '../../lib/GLTFLoader.js';
import {clear,palmHeight} from './world.js';
import {R} from './body.js';

let template;
const shots=[];
const smooth=THREE.MathUtils.smoothstep;
const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
const v=new THREE.Vector3();
new GLTFLoader().load(new URL('../../maps/snowball.glb',import.meta.url).href,g=>{
  g.scene.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.center();
    o.material.metalness=0;
    o.material.roughness=1;
    template=new THREE.Mesh(o.geometry,o.material);
  });
});

export function snowPose(b,s,pose){
  const m=b.snow;
  const g=b.rig,a=pose.R;
  if(g.grip?.R)g.grip.R.visible=!m;
  if(!m||!template)return;
  const t=(b.clock-m.at)/1000,throwing=m.action==='throw';
  if(!b.ball){b.ball=template.clone();b.root.add(b.ball)}
  const ball=b.ball;
  const ready=[-.28,.26,.38];
  let goal=ready,strength=1;
  if(throwing){
    const wind=smooth(t,0,.17),release=smooth(t,.17,.31);
    goal=mix(mix(ready,[-.39,.53,-.22],wind),[-.23,.38,.63],release);
    strength=1-smooth(t,.31,.57);
    pose.torso[1]+=16*wind-28*release;
  }else if(t<.68){
    const dip=smooth(t,0,.29),lift=smooth(t,.31,.68);
    const scoop=g.root.localToWorld(v.set(-.27,0,.28));
    scoop.y=palmHeight(scoop.x,scoop.z,s.p.y-R)+.055;
    goal=mix(g.root.worldToLocal(scoop).toArray(),ready,lift);
    strength=dip;
    pose.y-=.068*dip*(1-lift);
    pose.torso[0]+=9*dip*(1-lift);
    pose.torso[2]+=7*dip*(1-lift);
  }
  if(!throwing&&t>.68&&(s.emote||s.mode==='climb'||s.mode==='pinch'||s.mode==='swing'))strength=0;
  a.t=mix(a.t,goal,strength);
  const grip=throwing?1-smooth(t,.23,.30):smooth(t,.24,.41);
  a.snowGrip=true;
  a.i=.10+.54*grip;a.f=.10+.56*grip;a.th=.04+.86*grip;
  if(strength>.1){
    a.p=[-1,-.38,-.55];a.d=[[.15,0,1],[0,1,0]];

  }
  ball.visible=throwing?t<.275:t>.27;
  ball.scale.setScalar((b.gl?.90:.85)*(throwing?1:smooth(t,.27,.39)));
  if(throwing&&t>.57){b.snow=null;ball.visible=false}
}

export function followSnow(b,scene){
  const m=b.snow,ball=b.ball;
  if(!m||!ball){if(ball)ball.visible=false;return}
  const hand=b.rig.b['hand.R'];
  if(b.gl)v.set(.051,-.079,.001);else v.set(.038,-.092,.006);
  v.applyQuaternion(b.rig.hq.R);
  ball.position.copy(b.root.worldToLocal(hand.localToWorld(v)));
  ball.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion())).premultiply(b.root.getWorldQuaternion(new THREE.Quaternion()).invert());
  if(m.action!=='throw'||m.launched||b.clock<m.at+275)return;
  m.launched=true;
  const mesh=template.clone();
  mesh.scale.copy(ball.scale);
  ball.getWorldPosition(mesh.position);
  scene.add(mesh);
  const c=Math.cos(m.pitch);
  const velocity=new THREE.Vector3(c*Math.sin(m.yaw)*19,2.1-19*Math.sin(m.pitch),c*Math.cos(m.yaw)*19);
  shots.push({mesh,from:m.id,target:m.target,start:m.at+275,elapsed:0,velocity});
}

const dir=new THREE.Vector3(),offset=new THREE.Vector3();
export function aimSnow(cam,people,mine){
  cam.getWorldDirection(dir);
  const aim={yaw:Math.atan2(dir.x,dir.z),pitch:-Math.asin(dir.y),target:0};
  let nearest=32;
  for(const [id,o] of people){
    if(id===mine||!o.s||!o.bandit.root.visible)continue;
    offset.copy(o.s.p).sub(cam.position);offset.y+=.11;
    const dist=offset.dot(dir);
    if(dist<.1||dist>=nearest||offset.lengthSq()-dist*dist>(.46+.012*dist)**2)continue;
    let visible=true;
    for(let d=.12;d<dist-.3;d+=.14){
      v.copy(cam.position).addScaledVector(dir,d);
      if(!clear(v.x,v.y,v.z,.075)){visible=false;break}
    }
    if(visible){nearest=dist;aim.target=id}
  }
  return aim;
}

export function tickSnow(now,people,onHit){
  for(let i=shots.length-1;i>=0;i--){
    const q=shots[i],p=q.mesh.position,age=(now-q.start)/1000;
    let done=age>3;
    if(!done&&q.target&&q.elapsed===0){
      const o=people.get(q.target),s=o?.s;
      if(s){
        const flight=Math.max(.095,Math.min(1.5,p.distanceTo(s.p)/20));
        q.velocity.copy(s.p).sub(p);
        q.velocity.y+=.11+8.5*flight*flight;
        q.velocity.addScaledVector(s.v,Math.min(flight,.45)).divideScalar(flight);
        q.velocity.clampLength(0,30);
      }
    }
    while(!done&&q.elapsed<age){
      const dt=Math.min(.005,age-q.elapsed);
      p.addScaledVector(q.velocity,dt);q.velocity.y-=17*dt;q.elapsed+=dt;
      done=!clear(p.x,p.y,p.z,.05);
      if(!done)for(const [id,o] of people){
        if(id===q.from||!o.bandit.root.visible&& !o.s)continue;
        const center=o.bandit.root.position;
        if(Math.hypot(p.x-center.x,p.y-center.y-.11,p.z-center.z)<.485){
          done=true;onHit(q.from,id);break;
        }
      }
    }
    q.mesh.rotation.x=age*9;
    if(done){q.mesh.removeFromParent();shots.splice(i,1)}
  }
}
