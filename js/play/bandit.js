import {contactPose} from './contact.js';
import {slidePose} from './slide.js';
import { palmHeight, ground, perch } from './world.js';
import { R } from './body.js';
import { wallSide, JUKES, FAKE } from './motion.js';
import {snowPose,followSnow} from './snow.js';
import * as THREE from '../../lib/three.module.js';
import { skinTex, ROCK_RED, Gorilla, REST_POSE, clonePose } from '../engine.js';
import * as gilla from '../gilla.js';
import {paint} from '../makeup.js';
import {animOf,sample as animate} from '../anims.js';
const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffffff66'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const halo = (color, size, opacity = 0.6) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };


const rockTint=new THREE.Color(...ROCK_RED);
const gameLava=()=>skinTex('lava',3.4);
const SIZE={gorilla:1.08,gilla:1.29};
const clampTo=(x,a,b)=>Math.max(a,Math.min(b,x));
const plain=v=>v==='bomb'?false:v;
const mirror=(s,h)=>{
  if(!h)return h;
  const lat=2*((s.p.x-h.x)*-s.n.z+(s.p.z-h.z)*s.n.x);
  return {x:h.x-s.n.z*lat,y:h.y,z:h.z+s.n.x*lat};
};
export class Bandit {
  constructor(look){
    this.root=new THREE.Group();this.palmOut=new THREE.Vector3();this.grips={L:0,R:0};this.bombIn=1;this.bombHand=1;
    this.age=0;this.nextGesture=.35;this.gaze=[0,0];this.ev=-1;this.sq=this.sqv=this.phase=this.launch=this.slip=this.fell=0;
    this.shade=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:glow,color:0,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    this.shade.renderOrder=1;this.root.add(this.shade);
    this.dress(look);
  }
  shadow(s){
    const {x,z}=s.p,grounded=s.mode==='ground',low=s.p.y-R;
    const at=(u,w)=>grounded?palmHeight(u,w,low):ground(u,w);
    const y=at(x,z),e=.22,up=Math.max(0,low-y),fade=Math.max(0,1-up/3);
    this.shade.visible=fade>0;
    if(!fade)return;
    const n=new THREE.Vector3(at(x-e,z)-at(x+e,z),2*e,at(x,z-e)-at(x,z+e)).normalize();
    n.applyAxisAngle(new THREE.Vector3(0,1,0),-this.root.rotation.y);
    this.shade.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);
    this.shade.position.set(0,y-s.p.y+.02,0);
    this.shade.scale.setScalar(1.55-.5*(1-fade));
    this.shade.material.opacity=.6*fade;
  }
  async dress(look){
    this.look=look;
    const gl=look.side==='gl';
    if(!this.rig || gl!==this.gl){
      this.disposeRig();
      this.gl=gl;
      this.rig=gl?new gilla.Gilla():new Gorilla();
      this.ready=this.rig.load().then(g=>{
        g.root.scale.setScalar(gl?SIZE.gilla:SIZE.gorilla);
        g.root.position.y=gl?-.355:-.29;
        if(g===this.rig)this.root.add(g.root);
        return g;
      });
    }
    const g=await this.ready;
    if(this.look!==look)return;
    g.setColor(look.c);
    const jobs=[];
    if(gl){
      g.express(look.mo);
      g.setPaint(gilla.paint(look.makeup));
      jobs.push(g.setEyes(gilla.EYES.some(([id])=>id===look.eye)?look.eye:null));
    }else jobs.push(g.setFace(look.face,img=>paint(img,look.makeup)).catch(()=>g.setFace('classic')));
    const skin=gl?[...gilla.SKINS,...gilla.TAGGERS].some(([id])=>id===look.fur):['lava','ice','rock'].includes(look.fur)||g.byId.get(look.fur)?.fur;
    this.skin=skin?look.fur:null;
    jobs.push(this.applySkin(g));
    for(const slot of new Set([...[...g.worn.keys()].filter(k=>k!=='jet'),...Object.keys(look.worn),...Object.keys(g.token).filter(k=>['hat','face','neck','body','badge','back','bottom','hands','holdL','holdR','chest','tag'].includes(k))])){
      jobs.push(g.wear(slot,look.worn[slot]||null));
    }
    await Promise.allSettled(jobs);
    if(this.look===look)for(const side of ['L','R'])g.setHoldTweak(side,look.tweak[side]);
  }
  get hot(){return !!this.tagged}
  set hot(value){
    if(this.tagged===value)return;
    const before=plain(this.tagged);
    this.tagged=value;
    if(this.rig.mesh&&before!==plain(value))this.applySkin(this.rig);
  }
  async applySkin(g){
    const version=this.version=(this.version||0)+1,tagged=plain(this.tagged);
    if(!this.gl){
      const kind=tagged||this.skin;
      await g.setFur(kind);
      if(version!==this.version)return;
      if(kind==='rock'&&!tagged)g.bodyMat.color.setHex(0xffffff);
      return;
    }
    const bare=tagged&&gilla.TAGGERS.some(([id])=>id===this.skin);
    await g.setFur(bare?null:this.skin);
    if(version!==this.version)return;
    if(this.skin==='rock')g.u.uSkinTint.value.setHex(0xffffff);
    if(tagged){
      const texture=tagged==='rock'
        ?await skinTex('rock',1)
        :await gameLava();
      if(version!==this.version)return;
      if(tagged==='rock'){
        // Gilla shares a material across fur, face and chest. Only replace the fur.
        g.bodyMat.map=g.furTex;
        g.bodyMat.color.setHex(0xffffff);
        g.bodyMat.specular.setHex(0);
        g.u.uRock={value:texture};
        g.u.uRockTint={value:rockTint};
      }else g.bodyMat.map=texture;
      g.u.uFur.value=0;
    }
    const rock=tagged==='rock';
    if(!g.baseShader)g.baseShader=g.bodyMat.onBeforeCompile;
    g.bodyMat.onBeforeCompile=rock?function(shader,renderer){
      g.baseShader.call(this,shader,renderer);
      shader.fragmentShader='uniform sampler2D uRock; uniform vec3 uRockTint;\n'+shader.fragmentShader.replace(
        'vec4 mk=', 'diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uRock,vMapUv*3.).rgb*uRockTint,rm);vec4 mk=');
    }:g.baseShader;
    const glow=tagged==='lava';
    g.bodyMat.emissiveMap=glow?g.bodyMat.map:null;
    g.bodyMat.emissive.setHex(glow?0xffffff:0);
    g.bodyMat.emissiveIntensity=.7;g.bodyMat.needsUpdate=true;
  }
  bombSpot(out){
    const g=this.rig;
    if(!g.mesh)return out.copy(this.root.position).setY(this.root.position.y+.6);
    if(!this.bombIn){
      const y=this.root.rotation.y;
      return g.b.torso.getWorldPosition(out).add(this.palmOut.set(-Math.sin(y)*.4,.27,-Math.cos(y)*.4));
    }
    const side=this.bombIn>0?'L':'R',hand=g.b['hand.'+side],x=side==='R'?.03:-.03;
    out.set(x,-.09,.005).applyQuaternion(g.hq[side]);hand.localToWorld(out);
    hand.getWorldPosition(this.palmOut);this.palmOut.subVectors(out,this.palmOut).normalize();
    return out.addScaledVector(this.palmOut,.145);
  }
  char(){this.soot=1}
  mood(dt,heat){
    const g=this.rig,mats=[g.mesh?.material].flat().filter(Boolean);
    if(!mats.length)return;
    if(this.soot>0||this.sooty){
      this.soot=Math.max(0,(this.soot||0)-dt/4.5);
      const k=1-.9*Math.min(1,this.soot*1.8),was=this.sooty||new Map(),next=new Map();
      for(const m of mats){
        const old=was.get(m),base=old&&m.color.equals(old.now)?old.base:m.color.clone();
        m.color.copy(base).multiplyScalar(k);next.set(m,{base,now:m.color.clone()});
      }
      this.sooty=this.soot>0?next:null;
    }
    const m=g.bodyMat;
    if(this.tagged==='bomb'&&!m.emissiveMap){m.emissive.setRGB(heat*.75,heat*.04,0);this.flush=true}
    else if(this.flush){if(!m.emissiveMap)m.emissive.setHex(0);this.flush=false}
    this.ghost=(this.ghost||0)+((this.out?1:0)-(this.ghost||0))*(1-Math.exp(-3*dt));
    const faint=this.out||this.ghost>.02;
    if(!faint&&!this.faint)return;
    const all=new Set();g.root.traverse(o=>{if(o.isMesh)for(const q of [o.material].flat())all.add(q)});
    this.faint=faint?this.faint||new Map():this.faint;
    for(const q of all){
      let o=this.faint.get(q);
      if(!o){o={t:q.transparent,a:q.opacity};this.faint.set(q,o)}
      const clear=faint||o.t;
      if(q.transparent!==clear){q.transparent=clear;q.needsUpdate=true}
      q.opacity=faint?o.a*(1-.68*this.ghost):o.a;
    }
    if(!faint)this.faint=null;
  }
  react(ev){
    if(this.ev===ev)return 0;
    this.ev=ev;
    const k=ev%8;
    this.act=k;
    if(k===3)this.leap={age:-1};
    else if(k)this.leap=null;
    if(k===5&&!(this.fling?.age<.2))this.fling={age:-1};
    else if(k===1||k===3||k===7)this.fling=null;
    if(k===2){this.touchdown=clampTo(-this.fell/11,.25,1);this.sqv-=clampTo(-this.fell*.28,.5,4.2);this.launch=0}
    else if(k===4)this.sqv+=1.5;
    else if(k){this.sqv+=k===6?4:k===1?2.2:2.8;this.launch=k===1?.65:1}
    return k;
  }
  strike(who){
    if(!who||this.touch?.age<.25)return;
    this.touch={who,age:0,at:who.root.position.clone()};this.watch={who,age:0};
    who.sqv+=1.6;
  }
  ankles(who){
    if(!who||who===this)return;
    this.mock={who,age:0,at:who.root.position.clone(),side:0};this.glance=null;this.sqv+=2.4;
  }
  seek(list){
    let best=2.7,at=null;
    if(this.hot)for(const o of list){
      if(o===this||o.hot||o.out||!o.root.visible)continue;
      const d=o.root.position.distanceTo(this.root.position);
      if(d<best){best=d;at=o.root.position}
    }
    this.prey=at;this.near=best;
    this.chaser=this.hot?null:this.chasedBy(list);
  }
  chasedBy(list){
    const {hypot}=Math,me=this.moving,go=me?hypot(me.x,me.y,me.z):0;
    let best=8,who=null;
    if(go<2.5)return null;
    for(const o of list){
      if(o===this||!o.hot||!o.root.visible||!o.moving)continue;
      const x=o.root.position.x-this.root.position.x,y=o.root.position.y-this.root.position.y,z=o.root.position.z-this.root.position.z,d=hypot(x,y,z);
      if(d>=best||d<.5)continue;
      const behind=-(x*me.x+y*me.y+z*me.z)/(d*go),after=-(x*o.moving.x+y*o.moving.y+z*o.moving.z)/d;
      if(behind>.35&&after>1.5){best=d;who=o}
    }
    return who;
  }
  lookBack(dt,yaw,turn){
    const {abs,sin,cos}=Math,angle=v=>Math.atan2(sin(v),cos(v)),now=this.clock??Date.now(),slot=Math.floor(now/1400),n=Math.abs(sin(slot*12.9898+(this.num||0)*78.233)*43758.5453)%1;
    let k=this.glance;
    if(k&&((k.age+=dt)>.95||!k.who.root.visible||!k.who.hot))k=this.glance=null;
    if(!k&&this.chaser&&!this.watch&&this.rolled!==slot&&abs(turn)<1.2){
      this.rolled=slot;
      if(n<.45){
        const p=this.chaser.root.position,b=angle(Math.atan2(p.x-this.root.position.x,p.z-this.root.position.z)-yaw);
        k=this.glance={who:this.chaser,age:0,side:abs(b)>2.9?(n<.225?-1:1):Math.sign(b)||1};
      }
    }
    return k;
  }
  landing(s){
    const g=s.guide;
    if(g?.seen){
      const left=Math.max(0,g.at-(s.time||0)),y=s.p.y+s.v.y*left-11.5*left*left,c=perch(g.tx,y,g.tz);
      return c?{c,left,x:g.tx,z:g.tz}:null;
    }
    if(s.v.y>1.5)return null;
    for(let t=0;t<.3;t+=.05){
      const x=s.p.x+s.v.x*t,y=s.p.y+s.v.y*t-11.5*t*t,z=s.p.z+s.v.z*t,c=perch(x,y,z);
      if(c)return {c,left:t,x,z};
    }
    return null;
  }
  idlePose(p,s,dt){
    const t=this.age, sin=Math.sin;
    if(s.wave||t>this.nextGesture){
      this.gesture=s.wave||this.lastGesture==null?0:(this.lastGesture+1+Math.floor(Math.random()*3))%4;
      this.lastGesture=this.gesture;
      this.start=t;this.nextGesture=t+3.1+Math.random()*2.2;
      s.wave=false;
    }
    const u=t-(this.start??-8),smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    const blend=smooth(u/.42)*smooth((2.42-u)/.48);
    const shift=sin(t*1.35)+.32*sin(t*2.7+.3);
    const breath=sin(t*2.3);
    const glance=this.gesture===1?blend:0,inspect=this.gesture===2?blend:0;
    const targetX=s.pointer?.x??(sin(t*1.1)*.26-.6*glance+.46*inspect);
    const targetY=s.pointer?.y??(.09*breath+.45*inspect-.21*glance);
    const ease=1-Math.exp(-7*dt);
    this.gaze[0]+=(targetX-this.gaze[0])*ease;this.gaze[1]+=(targetY-this.gaze[1])*ease;
    const nod=this.gesture===3?blend*sin(7*u):0;
    p.y=.012*breath+.008*shift-.02*Math.abs(nod);
    p.torso=[1.2*breath+3*inspect,6*shift+this.gaze[0]*9,4*shift];
    p.head=[-4+this.gaze[1]*20+9*nod,this.gaze[0]*25-3*shift,-3*shift+3*sin(t*.83)];
    for(const side of ['L','R']){
      const a=p[side],sign=side==='L'?1:-1;
      a.t=[sign*(.295+.017*breath),-.05+.017*sign*shift,.085+sign*.044*sin(t*1.21)];
      a.f=a.i=.24+.08*sin(t*1.75+sign);
      a.p=[sign*.85,0,-1];
      if(!blend)continue;
      let goal,dir;
      if(this.gesture===0&&sign===1){
        goal=[.445+.105*sin(u*9),.51+.04*sin(u*5),.23];dir=[[.5*sin(u*9+.5),1,0],[0,0,1]];
      }else if(this.gesture===1&&sign===-1){
        goal=[-.31,.39+.035*sin(11*u),.055];dir=[[0,1,0],[1,0,0]];
      }else if(this.gesture===2&&sign===1){
        goal=[.21+.04*sin(5*u),.265,.48];dir=[[0,1,.1],[0,0,-1]];
      }else if(this.gesture===3){
        goal=[sign*(.42+.046*nod),.15+.04*nod,.33];dir=[[sign*.25,0,1],[0,1,0]];
      }
      if(goal){
        a.t=a.t.map((v,i)=>v+(goal[i]-v)*blend);
        if(blend>.24)a.d=dir;
        a.f=a.i=(1-blend)*.25;
      }
    }
  }
  update(s,dt){
    this.age+=dt;this.planted=false;
    const g=this.rig;
    if(!g.mesh)return;
    const {sin,cos,PI,abs,hypot}=Math, clamp=THREE.MathUtils.clamp;
    const blend=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
    const angle=x=>Math.atan2(sin(x),cos(x));
    const pose=clonePose(REST_POSE),beat=s.beat;
    const pinch=s.mode==='pinch',climb=pinch||s.mode==='climb',grounded=s.mode==='ground';
    const dx=s.p.x-this.root.position.x,dz=s.p.z-this.root.position.z;
    const distance=hypot(dx,dz),speed=hypot(s.v.x,s.v.z);
    const reset=distance>1.3||this.preview!==!!s.preview||s.time<this.lastTime;
    this.preview=!!s.preview;this.lastTime=s.time;
    if(reset){this.sq=this.sqv=this.launch=this.slip=this.fell=0;this.drive=0;this.run=0;this.air=0;this.palms={};this.lastPose=null;this.phase=0}
    if(this.court?.kind==='seat'&&Number.isFinite(s.viewYaw)){const d=Math.atan2(Math.sin(s.viewYaw-s.yaw),Math.cos(s.viewYaw-s.yaw));s={...s,viewYaw:s.yaw+(Math.abs(d)>1.9?0:Math.max(-1.1,Math.min(1.1,d)))}}
    const view=s.viewYaw??s.yaw;
    let desired=s.yaw;
    if(!s.preview){
      const offset=angle(s.yaw-view);
      desired=view+sin(offset)*.78*clamp(speed/2,0,1);
      if(climb){
        const into=Math.atan2(-s.n.x,-s.n.z);
        desired=pinch?into:s.duo?view+clamp(angle(into-view),-.62,.62):view;
      }
    }
    const juke=grounded&&!s.preview?s.juke:null;
    const move=juke?juke.kind+juke.side:'';
    if(move!==this.move){this.move=move;this.moveAge=0}else this.moveAge+=dt;
    const spun=juke?smooth(clamp(this.moveAge/JUKES[juke.kind],0,1)):0;
    this.root.rotation.y-=this.twist||0;
    if(this.mock){
      const m=this.mock;m.age+=dt;
      if(m.who.root.visible)m.at.copy(m.who.root.position);
      if(m.age>2.05||s.slide||s.preview||this.hot||this.cryAt!=null)this.mock=null;
    }
    const mock=juke||s.preview?null:this.mock;
    const jab=t=>t<0?0:t<.09?smooth(t/.09):Math.exp(-(t-.09)*7);
    const beatOne=mock?jab(mock.age-.12):0,beatTwo=mock?jab(mock.age-.68):0,said=Math.max(beatOne,beatTwo);
    const mocking=mock?smooth(clamp(mock.age/.1,0,1))*(1-smooth(clamp((mock.age-1.7)/.35,0,1))):0;
    const taunt=mock?Math.atan2(mock.at.x-s.p.x,mock.at.z-s.p.z):0;
    const spin=juke?.kind==='spin'&&!juke.trunk?2*PI*spun*juke.side:0;
    const dance=grounded&&!s.preview&&!juke&&s.emote?animOf(s.emote):null;
    if((dance?.id||null)!==this.dance){this.dance=dance?.id||null;this.danceAt=this.age}
    const act=dance?animate(dance,((this.age-this.danceAt)/dance.dur)%1,REST_POSE,{yaw:0,dist:1,y:0}).pose:null;
    this.twist=spin+(this.sway||0);
    this.camping=(this.camping||0)+((grounded&&s.camp&&!act&&!s.preview?1:0)-(this.camping||0))*(1-Math.exp(-7*dt));
    if(s.slide)desired=Math.atan2(-.509,-.861);
    if(mock&&!climb&&mock.age<1.75)desired=taunt;
    const turn=angle(desired-this.root.rotation.y);
    this.root.position.copy(s.p);
    this.root.rotation.y+=turn*(reset||s.preview?1:1-Math.exp(-(climb?24:16)*dt));
    this.root.rotation.y+=this.twist;
    this.root.updateWorldMatrix(true,false);
    const yaw=this.root.rotation.y;
    const weight=1-Math.exp(-19*dt);
    let leap=s.mode==='air'?this.leap:null;
    if(!leap)this.leap=null;
    else if(leap.age<0){
      const at=this.root.worldToLocal(new THREE.Vector3().copy(s.h));
      leap.age=0;leap.at=new THREE.Vector3().copy(s.h);
      leap.side=abs(at.x)>.24?Math.sign(at.x):0;
      leap.wall=at.setY(0).normalize().clone();
    }else leap.age+=dt;
    if(s.mode!=='air')this.fling=null;
    else if(s.shove&&this.fling?.key!==s.shove)this.fling={age:-1,key:s.shove};
    const fling=this.fling;
    if(fling){
      if(fling.age<0){fling.age=0;fling.at=new THREE.Vector3().copy(s.h);fling.hand=s.hand||1}
      else fling.age+=dt;
    }
    const land=s.mode==='air'&&!s.preview&&!leap&&!s.soar?this.landing(s):null;
    const active=grounded||s.mode==='air'&&abs(s.v.y)<2&&this.air<.06;
    this.air=grounded?0:this.air+dt;
    this.run=blend(this.run,clamp((speed-3.7)/2.6,0,1),1-Math.exp(-9*dt));
    this.drive=blend(this.drive,active?clamp(speed/2,0,1):0,weight);
    if(this.climbing&&!climb&&s.mode==='air'&&s.v.y<-1)this.slip=1;
    if(climb&&this.climbing&&this.lastHand!==s.hand)this.sqv+=1.3;
    if(grounded||climb||s.mode==='swing')this.slip=0;
    this.fell=s.mode==='air'?Math.min(this.fell,s.v.y):grounded?this.fell*Math.exp(-12*dt):0;
    this.touchdown=Math.max(0,(this.touchdown||0)-dt*4);
    const slowing=grounded&&!reset?clamp(((this.wasSpeed??speed)-speed)/Math.max(dt,.004)/45,0,1):0;
    this.brake=blend(this.brake||0,slowing,1-Math.exp(-22*dt));this.wasSpeed=speed;
    this.launch=Math.max(0,this.launch-dt*2.7);this.slip=Math.max(0,this.slip-dt*2);
    for(let left=dt;left>0;left-=1/120){
      const h=Math.min(left,1/120);
      this.sqv+=(-340*this.sq-23*this.sqv)*h;this.sq=clampTo(this.sq+this.sqv*h,-.2,.16);
    }
    const base=this.gl?SIZE.gilla:SIZE.gorilla,squash=s.preview?0:this.sq;
    g.root.scale.set(base,base,base);
    g.root.updateWorldMatrix(false,false);
    const pace=this.run,drive=this.drive;
    const bough=grounded&&!s.preview?perch(s.p.x,s.p.y,s.p.z):null;
    const pro=bough||juke?0:pace,cycle=blend(2.5,bough?5.6:2.95,pace)*(bough?.52:1), contact=blend(.42,bough?.34:.27,pace);
    const grab=(v,sign,on=bough)=>{
      const {a:A,b:E,r}=on,x=E[0]-A[0],y=E[1]-A[1],z=E[2]-A[2],l=hypot(x,z);
      const k=clamp(((v.x-A[0])*x+(v.z-A[2])*z)/(l*l),0,1),face=x*sin(yaw)+z*cos(yaw)<0?-1:1;
      const side=abs(x*sin(yaw)+z*cos(yaw))>l*.5?sign*face*r*.7:0;
      v.x=A[0]+x*k+z/l*side;v.z=A[2]+z*k-x/l*side;v.y=A[1]+y*k+r*(side?.72:1);
      return v;
    };
    const step=reset?0:Math.min(distance,dt*12);
    const prev=this.phase;
    if(!climb&&speed>.04)this.phase+=step/cycle;
    this.planted=!juke&&grounded&&speed>.35&&Math.floor(this.phase*2)>Math.floor(prev*2);
    const wave=2*PI*this.phase,load=cos(wave-.86);
    const direction=Math.atan2(s.v.x,s.v.z)-yaw;
    const sx=sin(direction),sz=cos(direction);
    const pitch=clamp(s.viewPitch||0,-1.15,1.25);
    const lookLean=clamp((pitch-clamp(pitch,-.21,.31))*12,-10,9);
    const fall=clamp(-s.v.y/9,0,1),rise=clamp(s.v.y/9,0,1);
    const float=clamp((this.air-.025)*10,0,1);
    const breath=sin(this.age*2.7);
    this.shadow(s);
    pose.y=(.006*breath-.036)*(1-drive)+drive*(-.021+pace*((bough?.17:.095)+(bough?.075:.022)*cos(2*wave-4*PI*(contact*.5+.25)))-(.022*(1-pace))*sin(2*wave+.2));
    pose.torso=[
      clamp(lookLean+drive*sz*(4+6*pace+2*cos(2*wave))+(fall*7-rise*5)*float,-12,16),
      -drive*(12+6*pace+6*pro)*cos(wave+.24),
      drive*(-load*8-sx*11-clamp(turn*18,-13,13))+breath*1.1
    ];
    pose.y+=grounded?squash*.5:0;
    if(juke)pose.y=juke.kind==='slide'||juke.kind==='back'?-.036:.06;
    if(s.mode==='air'&&this.launch>0){
      const kick=smooth(this.launch);
      pose.torso[0]+=this.act===7?17*kick:this.act===3?-15*kick:9*kick;
      if(this.act===5)pose.torso[1]+=(s.hand||1)*22*kick;
    }
    if(s.mode==='swing'){
      const grip=this.root.worldToLocal(new THREE.Vector3().copy(s.h)),up=Math.max(.2,grip.y);
      pose.torso=[clamp(Math.atan2(grip.z,up)*36,-40,40),(s.hand||1)*16,clamp(-Math.atan2(grip.x,up)*30,-26,26)];
    }
    const touch=this.touch;
    if(touch){
      touch.age+=dt;
      if(touch.who.root.visible&&touch.who.root.position.distanceTo(this.root.position)<2.6)touch.at.copy(touch.who.root.position);
      if(touch.age>.5||reset)this.touch=null;
    }
    const carry=this.tagged==='bomb'&&!s.preview,busy=pinch||climb&&s.duo||s.mode==='swing';
    if(climb&&!busy&&s.hand)this.bombHand=-s.hand;else if(this.snow)this.bombHand=1;
    this.bombIn=busy||climb&&this.snow&&this.bombHand<0?0:this.bombHand;
    const prey=touch?touch.at:this.prey;
    let wish=0;
    const reachAt=this.reachAt??=new THREE.Vector3(0,.4,.6);
    if(prey&&!juke&&!act&&!s.preview){
      const to=g.root.worldToLocal(prey.clone().setY(prey.y+.12)),flat=hypot(to.x,to.z)||1;
      to.x-=to.x/flat*.2;to.z-=to.z/flat*.2;
      if(touch||to.z>-.25*flat){
        reachAt.copy(to);
        wish=touch?1-smooth(clamp((touch.age-.3)/.2,0,1)):smooth(clamp((2.5-this.near)/1.1,0,1))*.9;
        const wall=climb&&!pinch?s.hand||1:0;
        if(wall)this.tagHand=-wall;
        else if((this.tagging||0)<.08)this.tagHand=abs(to.x)>.12?Math.sign(to.x):-(s.hand||1);
        else if(!touch&&to.x*this.tagHand<-.35)this.tagHand*=-1;
      }
    }
    if(carry&&this.bombIn)this.tagHand=this.bombIn;
    this.tagging=(this.tagging||0)+(wish-(this.tagging||0))*(1-Math.exp(-(touch?34:9)*dt));
    const tagging=this.tagging;
    if(tagging>.01){
      const push=touch?1:.55;
      pose.torso[1]=blend(pose.torso[1],-this.tagHand*15,tagging*push);
      pose.torso[0]=blend(pose.torso[0],6,tagging*push);
    }
    const talking=mocking>.01&&!act&&!pinch&&!(climb&&s.duo)&&s.mode!=='swing'&&!s.feint;
    if(talking){
      if(!mock.side){
        const at=g.root.worldToLocal(mock.at.clone());
        mock.side=climb?-(s.hand||1):abs(at.x)>.35&&at.z>0?Math.sign(at.x):-1;
      }
      if(climb&&mock.side===(s.hand||1))mock.side=-(s.hand||1);
      if(!climb){
        pose.torso[0]=blend(pose.torso[0],2+6*said,mocking);
        pose.torso[1]=blend(pose.torso[1],-mock.side*(8+6*said),mocking);
        pose.torso[2]=blend(pose.torso[2],mock.side*4*sin(mock.age*5),mocking*(1-drive*.6));
        pose.y+=(.05*said+.012*sin(mock.age*15)*(1-said))*mocking;
      }
    }
    const feint=s.preview?null:s.feint,feintDir=new THREE.Vector3();
    this.feintAge=feint?(this.feintAge||0)+dt:0;
    if(feint){
      const l=hypot(s.v.x,s.v.z);
      if(l>.4)this.feintWay={x:s.v.x/l,z:s.v.z/l};
      const w=feint.x!==undefined?feint:this.feintWay||{x:sin(yaw),z:cos(yaw)};
      feintDir.set(w.x*cos(yaw)-w.z*sin(yaw),0,w.x*sin(yaw)+w.z*cos(yaw));
      if(feint.kind==='branch'){pose.torso[0]=9;pose.torso[2]=-feintDir.x*9;pose.y=-.06}
    }
    let anchor,elapsed=0,progress=0;
    if(climb){
      anchor=beat?.anchor||(!beat?s.h:null);
      if(this.lastHand!==s.hand||!this.climbing||!beat&&Math.abs(s.h.y-(this.lastGrip??s.h.y))>.12){this.pullStart=this.age}
      if(beat?beat!==this.lastBeat:this.pullStart===this.age)this.pulls=(this.pulls||0)+1;
      this.lastBeat=beat;
      elapsed=beat?Math.max(0,beat.duration-(beat.at-s.time)):this.age-this.pullStart;
      progress=clamp(elapsed/(beat?.duration||.42),0,1);
      const shift=(s.hand||1)*cos(progress*PI);
      pose.torso=[(pinch?0:3)+lookLean+5*sin(progress*PI),pinch?0:shift*19,pinch?0:-shift*13];
      pose.y=-.035*cos(progress*2*PI);
    }
    const beside=this.beside=climb&&!pinch&&!s.duo?s.hand||1:0;
    const from=beside&&anchor?this.root.worldToLocal(new THREE.Vector3().copy(anchor)):null;
    const crossing=!!from&&from.x*beside<-.12;
    const lean=crossing?.42*beside*sin(PI*clamp(progress*1.1,0,1)):beside?.15*beside*sin(2*PI*progress):leap?-.5*leap.side*sin(PI*clamp(leap.age/.5,0,1)):grounded&&!juke?-drive*(.07+.13*pace)*cos(wave+.24):0;
    this.sway=(this.sway||0)+(lean-(this.sway||0))*(1-Math.exp(-20*dt));
    this.lastHand=s.hand;this.climbing=climb;this.lastGrip=climb?s.h.y:null;
    const worried=this.tagged==='bomb'&&grounded&&!juke&&!act&&!s.preview&&!talking&&!this.snow?(1-drive)*(1-tagging):0;
    this.worry=(this.worry||0)+(worried-(this.worry||0))*(1-Math.exp(-11*dt));
    const worry=this.worry,fret=7+11*(this.panic||0);
    if(worry>.01){pose.y+=.018*sin(this.age*fret*2)*worry;pose.torso[2]=blend(pose.torso[2],5*sin(this.age*fret),worry)}
    for(const side of ['L','R']){
      const sign=side==='L'?1:-1,a=pose[side];
      const ph=this.phase+(sign===1?0:.5-.07*pro),u=ph%1;
      const sweep=clamp((u-contact)/(1-contact),0,1),lift=sin(PI*sweep);
      const span=cycle*contact,reach=span*blend(.55,bough?.42:.36,pace);
      const along=u<contact?reach-u*cycle:reach-span+span*smooth(sweep);
      const lateral=sign*(.31+(.085+.17*pace)*lift+.04*pace-.1*pro)-sx*.08;
      const scale=g.root.scale.x;
      const foot=new THREE.Vector3((lateral+sx*along*.65)/scale,0,(.095+sz*along)/scale);
      g.root.localToWorld(foot);
      let palm=this.palms[side];
      if(grounded&&u<contact&&speed>.2){
        if(!palm||palm.step!==Math.floor(ph)||Math.hypot(palm.x-foot.x,palm.z-foot.z)>(bough?.55:.27)){
          palm=this.palms[side]=foot.clone();
          palm.step=Math.floor(ph);
          if(bough)grab(palm,sign).y+=.045;
          else palm.y=palmHeight(palm.x,palm.z,s.p.y-R)+.063;
        }
        foot.copy(palm);
      }else{
        this.palms[side]=null;
        foot.y=(bough?grab(foot.clone(),sign).y:grounded?palmHeight(foot.x,foot.z,s.p.y-R):s.p.y-R)+.063;
      }
      const local=g.root.worldToLocal(foot);
      let rest=-.047+sign*.009*breath;
      if(grounded){
        const spot=g.root.localToWorld(new THREE.Vector3(sign*.285,0,.12));
        if(bough)grab(spot,sign).y+=.03;
        else spot.y=palmHeight(spot.x,spot.z,s.p.y-R)+.036;
        rest=g.root.worldToLocal(spot);
      }
      if(!rest.isVector3)rest=new THREE.Vector3(sign*.285,rest,.12);
      else if(!bough)rest.set(sign*.285,rest.y,.12);
      a.t=[blend(rest.x,local.x,drive),blend(rest.y,local.y+lift*(bough?.17+.1*pace:.19+.2*pace),drive),blend(rest.z,local.z,drive)];
      if(pro>.01&&grounded&&u>=contact){
        const back=reach-span,ahead=smooth(clamp((sweep-.3)/.7,0,1)),trail=.42*sin(PI*clamp(sweep/.6,0,1));
        const go=back+(reach-back)*ahead-trail,out=sign*(.24+.44*sin(PI*Math.min(1,sweep*.95)));
        const up=.44*sin(PI*clamp((sweep-.08)/.92,0,1)),k=pro*drive;
        a.t=[blend(a.t[0],(out*sz+sx*go*.75)/scale,k),blend(a.t[1],local.y+up,k),blend(a.t[2],(.06+sz*go-out*sx*.3)/scale,k)];
      }
      if(this.camping>.01){
        const c=this.camping;
        a.t=[blend(a.t[0],sign*.235,c),blend(a.t[1],a.t[1]-.01,c),blend(a.t[2],.2,c)];
      }
      a.p=[sign*(.53+.7*lift*(.3+pace)),-.32+(.34+.45*pace)*lift,-1+.35*pace*lift];
      if(pro>.01)a.p=[blend(a.p[0],sign*(.75+.35*lift),pro),blend(a.p[1],-.2+.95*lift,pro),blend(a.p[2],-.75+.4*lift,pro)];
      a.d=[[sign*.16+sx*.24,.18*lift-.13*(1-drive),1],[0,-1,.16*lift]];
      a.f=a.i=.18*(1-drive)+.32*lift;
      if(s.mode==='air'){
        const arc=sign*cos(wave);
        const flight=[sign*(.34+.14*fall+.037*arc),.04+.095*rise-.084*fall+.074*arc,.16+.19*arc+.11*fall];
        if(this.launch>0){
          const kick=smooth(this.launch),mount=smooth(clamp((1-this.launch)/.55,0,1)),push=this.act===7?[sign*.3,blend(.3,-.5,mount),blend(.44,.02,mount)]:this.act===5?(sign===(s.hand||1)?[sign*.27,-.5,-.16]:[sign*.5,.3,.3]):this.act===1?[sign*.35,-.44,-.1]:[sign*.44,-.02,-.16];
          for(let i=0;i<3;i++)flight[i]=blend(flight[i],push[i],kick);
        }
        const panic=Math.max(smooth(this.slip),clamp((-s.v.y-9)/7,0,.75));
        if(panic>0){
          const spin=this.age*17+(sign===1?0:2.1);
          const wild=[sign*(.43+.05*cos(spin)),.34+.13*sin(spin),.12+.15*cos(spin)];
          for(let i=0;i<3;i++)flight[i]=blend(flight[i],wild[i],panic);
        }
        a.t=a.t.map((v,i)=>blend(v,flight[i],float));
      }
      if(grounded&&!juke){
        const give=this.touchdown*(1-.75*drive),slow=this.brake*(1-lift);
        a.t[0]+=sign*.13*give;a.t[2]+=.2*give;
        a.p[1]+=.75*give;
        a.t[0]+=sx*.12*slow;a.t[2]+=sz*.17*slow;
      }
      let pinned=false,strike=0;
      if(climb){
        const near=beside===sign;
        const planting=pinch||!crossing&&(beside?near&&progress<.42:sign!==s.hand);
        const goal=pinch&&sign===1?(anchor?.second||mirror(s,anchor)):anchor;
        const hold=goal&&planting&&Math.hypot(s.p.x-goal.x,s.p.y-goal.y+.14,s.p.z-goal.z)<1.02;
        const u=pinch?clamp((progress-.35)/.65,0,1):near?clamp((progress-.42)/.58,0,1):planting?0:progress;
        const arc=sin(PI*u);
        const target=pinch&&sign===1?(s.second||mirror(s,s.h)):s.h;
        const next=target&&beat?g.root.worldToLocal(new THREE.Vector3().copy(target)).toArray():[sign*.26,.33,.35];
        const high=smooth(clamp(u/.6,0,1)),tuck=near?smooth(clamp(u/.42,0,1)):0,out=smooth(clamp((u-.34)/.6,0,1));
        strike=planting&&!pinch?0:clamp((u-.72)/.28,0,1)**2;
        if(target&&beat){
          if(pinch)next[0]*=1.25-.25*strike;
          else if(near)next[0]-=sign*.17*(1-strike);
          else next[2]-=.17*(1-strike);
          next[1]+=.05*(1-strike);
        }
        a.t=[blend(sign*.27,next[0],high)+sign*.2*arc,blend(-.42,next[1],high),blend(.1,next[2],high)];
        if(near&&!planting){
          const style=(this.pulls||0)%4,top=[.8,.46,.7,.58][style],wide=[.42,.52,.36,.48][style];
          const bent=[blend(sign*.27,sign*.36,tuck),blend(-.46,.1,tuck),blend(.04,.22,tuck)];
          const lifted=smooth(clamp((u-.24)/.38,0,1)),hit=smooth(clamp((u-.7)/.3,0,1));
          a.t=bent.map((v,i)=>blend(blend(v,[sign*wide,top,.2][i],lifted),next[i],hit));
        }
        if(planting&&!pinch){
          a.t=[sign*.27,-.52,near?.02:.1];
        }
        if(beside&&!near){
          const w=2*PI*progress,idle=progress>=1?sin(this.age*4.6):0;
          const loose=(this.pulls||0)%3;
          a.t=[sign*([.4,.5,.36][loose]+.05*sin(w+.7)+.015*idle),[-.32,-.16,-.26][loose]+.1*sin(w+.3)+.03*idle,[.02,.1,-.12][loose]+.1*cos(w)+.025*idle];
        }
        if(hold){
          const fixed=g.root.worldToLocal(new THREE.Vector3().copy(goal));
          a.t=fixed.toArray();pinned=true;
        }
        a.p=[sign,hold?(near?.35*(1-progress*1.6):-.1):near&&!planting?.15+.5*tuck*(1-.5*out):.1,-.6];a.f=a.i=hold?.04:arc*.32;
        if(crossing){
          const rising=smooth(clamp((progress-.18)/.5,0,1)),tuck=sin(PI*clamp(progress/.62,0,1));
          if(sign===beside){
            const wall=target&&beat?next:[sign*.62,.12,.12];
            strike=clamp((progress-.7)/.3,0,1)**2;
            a.t=[blend(sign*.3,wall[0]-sign*.14*(1-strike),rising),blend(-.12,wall[1]+.12*(1-strike),rising)+.1*tuck,blend(.2,wall[2],rising)+.16*tuck];
            a.p=[sign*.7,.55*(1-strike),-.7];a.f=a.i=.42*tuck*(1-strike);
          }else{
            const home=smooth(clamp((progress-.62)/.38,0,1));
            const grip=g.root.worldToLocal(new THREE.Vector3().copy(anchor)),far=hypot(s.p.x-anchor.x,s.p.y-anchor.y+.14,s.p.z-anchor.z);
            if(progress<.45&&far<1.02){a.t=grip.toArray();pinned=true;a.f=a.i=.04}
            else{
              const drop=smooth(clamp((progress-.3)/.4,0,1));
              a.t=[sign*blend(blend(.6,.5,drop),.34,home),blend(blend(-.2,-.42,drop),-.06,home),blend(-.06,.16,home)];
              a.f=a.i=.1+.3*home;
            }
            a.p=[sign,blend(-.3,.3,home),-.6];
          }
        }
        a.d=[[0,1,.04],pinch?[-sign,0,.35]:near||crossing?[sign,0,.1]:[0,0,1]];
        if(beside&&!near&&!crossing){
          const w=2*PI*progress;
          a.p=[sign,.12+.22*sin(w-.4),-.75];a.f=a.i=.26+.1*cos(w);a.d=[[sign*.3,-.35+.25*sin(w),1],[sign*-.3,-1,.1*cos(w)]];
        }
      }else if(s.mode==='swing'||beat?.kind==='catch'&&beat.input){
        if(sign===(s.mode==='swing'?s.hand:-s.branchHand)){
          a.t=g.root.worldToLocal(new THREE.Vector3().copy(s.h)).toArray();
          a.f=a.i=.05;a.d=[[0,.25,1],[0,-1,.2]];pinned=true;
        }else{
          const drift=clamp((s.v.x*sin(yaw)+s.v.z*cos(yaw))/7,-1,1);
          a.t=[sign*.4,.06+.12*rise,.2+.2*drift];
        }
      }else if(s.contact?.until>=s.time&&sign===s.contact.hand){
        a.t=g.root.worldToLocal(new THREE.Vector3().copy(s.contact)).toArray();
      }
      if(s.mode==='air'&&!leap&&(fling||land)&&beat?.kind!=='catch'){
        const since=fling?fling.age:.5,lead=fling?.hand||s.hand||1,left=land?land.left:1;
        const ready=smooth(clamp((.25-left)/.19,0,1));
        const spread=[sign*(.58+.03*sin(this.age*3+sign)),-.1+.1*rise-.03*fall,.14];
        let to=spread,lift=.3;
        if(sign===lead&&fling){
          const far=hypot(s.p.x-fling.at.x,s.p.y+.14-fling.at.y,s.p.z-fling.at.z);
          if(since<.24&&far<1){to=g.root.worldToLocal(fling.at.clone()).toArray();pinned=since>.03;lift=-.1}
          else{
            const back=smooth(clamp((since-.16)/.26,0,1));
            to=[sign*.3,-.44,-.24].map((v,i)=>blend(v,spread[i],back));lift=blend(-.2,.3,back);
          }
        }else{
          const cock=smooth(clamp(since/.24,0,1));
          to=spread.map((v,i)=>blend(v,[sign*.55,.24,.27][i],cock));lift=.3+.35*cock;
        }
        if(land&&ready>0&&!pinned){
          const spot=new THREE.Vector3(land.x+cos(yaw)*sign*.26+sin(yaw)*.1,0,land.z-sin(yaw)*sign*.26+cos(yaw)*.1);
          grab(spot,sign,land.c).y+=.03;g.root.worldToLocal(spot);
          const from=new THREE.Vector3(sign*.17,.4,0),dir=spot.sub(from);
          dir.setLength(Math.min(dir.length(),.8)).add(from);
          const amount=ready*(sign===-lead?1:.6);
          to=to.map((v,i)=>blend(v,dir.getComponent(i),amount));lift=blend(lift,-.05,amount);
        }
        a.t=to;a.p=[sign,lift,-.6];a.d=[[sign*.25,-.12,1],[0,-1,.1]];a.f=a.i=.14-.09*ready;
      }
      if(leap){
        const t=leap.age,push=!leap.side||sign===leap.side,w=leap.wall;
        const far=hypot(s.p.x-leap.at.x,s.p.y-leap.at.y+.14,s.p.z-leap.at.z);
        const trail=smooth(clamp((t-.06)/.2,0,1)),ready=smooth(clamp((t-.34)/.26,0,1)),swing=sin(PI*clamp(t/.42,0,1));
        const set=[sign*.42,.06+.07*rise-.05*fall,.3];
        if(push){
          if(t<.14&&far<1.02){a.t=g.root.worldToLocal(leap.at.clone()).toArray();pinned=true}
          else{
            const back=[sign*.24+w.x*.42,blend(-.12,-.34,trail),.04+w.z*.4];
            a.t=back.map((v,i)=>blend(v,set[i],ready));
          }
          a.p=[sign,blend(-.25,.2,ready),-.6];a.f=a.i=blend(.05,.22,ready);
        }else{
          const over=[sign*(.46+.1*swing),.02+.36*swing,.12+.3*swing];
          a.t=over.map((v,i)=>blend(v,set[i],ready));
          a.p=[sign,.5*swing,-.7];a.f=a.i=.16+.3*swing;
        }
        a.d=[[sign*.3,.5,1],[0,-.6,1]];
      }
      if(juke){
        const k=juke.kind,turned=k==='fake'&&this.moveAge>=FAKE;
        const way=k==='left'?1:k==='right'?-1:turned?-juke.side:juke.side;
        const down=(x,z)=>{
          const spot=g.root.localToWorld(new THREE.Vector3(x,0,z));
          spot.y=palmHeight(spot.x,spot.z,s.p.y-R)+.04;
          return g.root.worldToLocal(spot).toArray();
        };
        const open=[sign*.62,.3,.12];
        if(k==='slide')a.t=sign===way?down(sign*.34,.5):down(sign*.5,-.34);
        else if(k==='back')a.t=down(sign*.3,.52);
        else if(k==='spin')a.t=juke.trunk&&sign===-way?g.root.worldToLocal(new THREE.Vector3().copy(s.h)).toArray():open;
        else if(k==='fake'&&!turned)a.t=sign===way?[sign*.66,.12,.3]:[sign*.4,-.02,.1];
        else a.t=sign===-way?down(sign*.6,.02):open;
        a.p=[sign,.25,-.6];a.d=[[sign*.3,0,1],[0,-1,0]];a.f=a.i=.06;
      }
      if(act){
        const e=act[side];
        a.t=[...e.t];a.p=[...e.p];a.f=e.f;a.i=e.i;a.th=e.th||0;
        if(e.d)a.d=e.d.map(v=>[...v]);
      }
      if(worry>.01&&sign!==this.bombIn){
        const w=this.age*fret+(sign===1?0:PI*.6),up=[sign*(.4+.06*cos(w)),.56+.1*sin(w),.16+.05*cos(w*.5)];
        a.t=a.t.map((v,i)=>blend(v,up[i],worry));a.p=a.p.map((v,i)=>blend(v,[sign,.1,-.35][i],worry));
        a.d=[[sign*.25,1,.1],[-sign*.8,.35,.1]];a.f=blend(a.f,.12,worry);a.i=blend(a.i,.08,worry);
      }
      if(feint){
        const age=this.feintAge,go=smooth(clamp(age/.1,0,1)),lead=s.hand>0?-1:1;
        if(feint.kind==='branch'){
          if(sign===lead)a.t=[blend(sign*.4,feintDir.x*.6+sign*.12,go),blend(0,.42,go),blend(.1,feintDir.z*.72,go)];
          else a.t=g.root.worldToLocal(new THREE.Vector3().copy(s.h)).toArray();
          a.p=[sign,sign===lead?.45:.1,-.6];
        }else{
          const wall=wallSide(s.n,view,0)||s.hand||1,far=hypot(s.p.x-s.h.x,s.p.y+.14-s.h.y,s.p.z-s.h.z);
          if(feint.kind==='drop'){const w=age*24+sign;a.t=[sign*(.46+.05*sin(w)),blend(.2,.66,go)+.05*cos(w),.16];}
          else if(sign===wall)a.t=far<1.05?g.root.worldToLocal(new THREE.Vector3().copy(s.h)).toArray():[sign*.68,.22,.05];
          else a.t=[blend(sign*.45,sign*.72,go),blend(-.1,.42,go),blend(.1,.34,go)];
          a.p=[sign,.3,-.6];
        }
        a.d=[[sign*.4,.2,1],[0,-1,.1]];a.f=a.i=.06;pinned=false;
      }
      if(talking&&sign===mock.side){
        const from=new THREE.Vector3(sign*.17,.4,0),dir=g.root.worldToLocal(mock.at.clone().setY(mock.at.y+.22)).sub(from).normalize();
        const t=mock.age,cock=1-smooth(clamp((t-.05)/.1,0,1)),pull=smooth(clamp((t-.5)/.1,0,1))*(1-smooth(clamp((t-.65)/.09,0,1)));
        const wag=smooth(clamp((t-.85)/.15,0,1))*sin((t-.85)*17)*.055,far=.83-.42*Math.max(cock,pull);
        const point=from.clone().addScaledVector(dir,far);
        point.y+=.1*Math.max(cock,pull)+wag;point.x+=sign*.1*Math.max(cock,pull);
        a.t=a.t.map((v,i)=>blend(v,point.getComponent(i),mocking));
        a.p=a.p.map((v,i)=>blend(v,[sign*.9,-.25,-.35][i],mocking));
        a.d=[[dir.x,dir.y+wag*1.5,dir.z],[-sign*.45,-.85,.1]];
        a.f=blend(a.f,1,mocking);a.i=blend(a.i,0,mocking);a.th=.6*mocking;pinned=false;
      }
      const grip=this.grips[side]+=((carry&&sign===this.bombIn?1:0)-this.grips[side])*(1-Math.exp(-(carry?17:9)*dt));
      if(grip>.01){
        const fear=this.panic||0,shake=.02*fear*sin(this.age*41),bob=.02*sin(this.age*2.4)+.035*drive*cos(2*wave);
        const hold=[sign*(.43+.07*fear)+shake,.3+.09*fear+bob,.2-.04*fear+.05*drive];
        a.t=a.t.map((v,i)=>blend(v,hold[i],grip));a.p=a.p.map((v,i)=>blend(v,[sign*.8,-.7,-.4][i],grip));
        a.d=[[sign*.3,.05,1],[0,1,0]];a.f=blend(a.f,.2,grip);a.i=blend(a.i,.2,grip);a.th=.1*grip;pinned=false;
      }
      if(tagging>.01&&sign===this.tagHand){
        const from=new THREE.Vector3(sign*.17,.38,.02),dir=reachAt.clone().sub(from),len=dir.length()||1;
        const pull=touch?smooth(clamp((touch.age-.2)/.22,0,1)):0,open=touch?1-.45*pull:.72;
        dir.multiplyScalar(Math.min(len,.86*open)/len).add(from);
        if(touch)dir.y+=.05*sin(PI*clamp(touch.age/.12,0,1))-.16*pull;
        const flat=reachAt.clone().sub(from).normalize();
        a.t=a.t.map((v,i)=>blend(v,dir.getComponent(i),tagging));
        a.p=a.p.map((v,i)=>blend(v,[sign*.8,-.15,-.5][i],tagging));
        a.d=[[flat.x,flat.y+.25,flat.z],[-sign*.25,-.75,.55]];
        a.f=blend(a.f,touch&&touch.age<.2?.02:.16,tagging);a.i=blend(a.i,.02,tagging);
        pinned=false;
      }
      const last=this.lastPose?.[side],track=(this.tracks??={})[side]??={v:[0,0,0],off:[0,0,0],planted:false};
      const planted=pinned||!juke&&!act&&grounded&&!(talking&&sign===mock.side)&&grip<.2&&!!this.palms[side]&&u<contact&&drive>.65;
      if(planted&&this.dynamicHands!==false&&!s.slide&&!s.preview&&!this.snow&&a.d)
        contactPose(g,a,track,palm,sign,climb,dt);
      if(!last){track.v.fill(0);track.off.fill(0)}
      else{
        if(planted){
          const fade=Math.exp(-30*dt);
          for(let i=0;i<3;i++){
            track.off[i]=track.planted&&track.palm===palm?track.off[i]*fade:(last.t[i]-a.t[i])*fade;
            a.t[i]+=track.off[i];
            track.v[i]=clamp((a.t[i]-last.t[i])/Math.max(dt,.004),-5,5)*.6;
          }
        }else{
          const w=talking&&sign===mock.side?48:feint?46:tagging>.3&&sign===this.tagHand?(touch?58:26):s.mode==='air'&&(fling||land)?38:climb?36+75*strike:act?40:juke?44:worry>.3?30:grip>.3?42:grounded?46+16*pro:leap?32:26,goal=a.t,at=[...last.t];
          for(let left=dt;left>1e-6;left-=1/240){
            const h=Math.min(left,1/240);
            for(let i=0;i<3;i++){track.v[i]+=((goal[i]-at[i])*w*w-1.6*w*track.v[i])*h;at[i]+=track.v[i]*h}
          }
          a.t=at;
        }
        const soft=1-Math.exp(-(planted?38:23)*dt);
        a.p=a.p.map((v,i)=>blend(last.p[i],v,soft));
        a.f=blend(last.f,a.f,soft);a.i=blend(last.i,a.i,soft);
        if(last.d)a.d=a.d.map((q,k)=>q.map((v,i)=>blend(last.d[k][i],v,soft)));
      }
      track.planted=planted;track.palm=palm;
    }
    if(this.camping>.01){
      const c=this.camping;
      pose.y-=(.085+.006*sin(this.age*1.7))*c;pose.torso[2]+=1.6*sin(this.age*.9)*c;
    }
    if(act){
      pose.torso=[...act.torso];pose.head=[...act.head];pose.y=(act.y||0)-.01;
    }
    if(s.preview)this.idlePose(pose,s,dt);
    else if(this.lastPose){
      pose.torso=pose.torso.map((v,i)=>blend(this.lastPose.torso[i],v,weight));
      pose.y=blend(this.lastPose.y,pose.y,weight);
    }
    if(!s.preview&&!act){
      pose.torso[0]=clamp(pose.torso[0],-10,9);
      pose.torso[1]=clamp(pose.torso[1],-15-8*pro,15+8*pro);
      pose.torso[2]=clamp(pose.torso[2],-9,9);
    }
    if(!act&&this.glancing>.01&&this.glance)pose.torso[1]=clamp(pose.torso[1]+9*this.glance.side*this.glancing,-20,20);
    this.lastPose=this.snow?clonePose(pose):pose;
    if(s.slide||this.cryAt!=null){
      this.lastPose=clonePose(pose);
      slidePose(this,s,pose);
    }
    if(this.stumbleAt!=null){
      const t=(performance.now()-this.stumbleAt)/1000;
      if(t>=.78)this.stumbleAt=null;
      else if(grounded&&!act&&!s.slide){
        const k=smooth(clamp(t/.14,0,1))*smooth(clamp((.78-t)/.4,0,1));
        this.lastPose=clonePose(pose);
        pose.torso[0]+=k*22;pose.torso[2]+=k*16*sin(10*t);pose.y-=k*.1;
        for(const side of ['L','R']){
          const sign=side==='L'?1:-1,a=pose[side];
          a.t=a.t.map((v,i)=>blend(v,[sign*.66,.17+sign*.25*sin(12*t),.41][i],k));
        }
      }
    }
    this.jet=(this.jet||0)+((s.soar?1:0)-(this.jet||0))*(1-Math.exp(-7*dt));
    if(this.jet>.01){
      const k=this.jet,wob=sin(this.age*3.1),fast=clamp(hypot(s.v.x,s.v.z)/14,0,1);
      if(pose===this.lastPose)this.lastPose=clonePose(pose);
      pose.torso=[blend(pose.torso[0],2+2*wob,k),blend(pose.torso[1],0,k),blend(pose.torso[2],4*sin(this.age*2.2),k)];pose.y=blend(pose.y||0,.03*wob,k);
      for(const side of ['L','R']){const sign=side==='L'?1:-1,a=pose[side],to=[sign*(.4+.05*fast),-.12+.05*wob+.1*fast,.1-.3*fast];a.t=a.t.map((v,i)=>blend(v,to[i],k))}
    }
    if(this.court){
      const c=this.court,k=c.k,L=pose.L,R=pose.R;if(pose===this.lastPose)this.lastPose=clonePose(pose);
      const set=(l,r)=>{if(l)pose.L={...L,t:l,d:[[0,1,.3],[-1,0,0]],f:.35,i:.3,th:.3};if(r)pose.R={...R,t:r,d:[[0,1,.3],[1,0,0]],f:.35,i:.3,th:.3}};
      if(c.kind==='dribble')pose.R={...R,t:[-.36,.1+.14*k,.34],d:[[0,-.2,1],[0,-1,0]],f:.25,i:.2,th:.3};
      else if(c.kind==='shot')set([.13,.34+.3*k,.26],[-.13,.34+.3*k,.24]);
      else if(c.kind==='dunk')set([.3,.2+.1*k,.2],[-.12,.34+.42*k,.26]);
      else if(c.kind==='after')c.dunk?set([.14,.72-.1*k,.4],[-.14,.72-.1*k,.4]):set([.16,.62-.2*k,.3],[-.1,.74-.25*k,.34]);
      else if(c.kind==='seat'||c.kind==='tab'){const w=.012*Math.sin(this.age*1.7);pose.y=w;pose.torso=[-5,0,0];for(const side of ['L','R']){const q=side==='L'?1:-1;pose[side]={...pose[side],t:c.tab?[q*.27,.24+w,.36]:[q*.36,-.1+w,.2],d:c.tab?[[-q*.15,.5,.85],[-q,.1,0]]:[[0,-.1,1],[0,-1,0]],p:c.tab?[q*.8,-1,-.3]:pose[side].p,f:c.tab?.7:.3,i:c.tab?.65:.3,th:c.tab?.35:.2}}if(c.tab)pose.head=[14,0,0]}
      else if(c.kind==='swipe')pose.R={...R,t:[-.1+.24*Math.sin(k*3.1),.3,.5],d:[[0,.3,1],[0,-1,0]],f:.1,i:.1,th:.2};
    }
    if(s.ride){
      const t=this.rideTurn||0,push=this.ridePush||0,cyc=sin(this.age*7);if(pose===this.lastPose)this.lastPose=clonePose(pose);
      if(s.ride==='kart'){pose.y=.15;pose.torso=[-2,-7*t,-5*t];for(const side of ['L','R']){const k=side==='L'?1:-1,a=t*1.3,c=Math.cos(a)*k,q=Math.sin(a)*k;pose[side]={...pose[side],t:[.165*c,.4-.13*q,.3+.08*q],d:[[0,.35,1],[0,-1,.35]],f:.85,i:.85,th:.7}}}
      else{pose.y=this.tucked?-.02:.05+.02*cyc*push;pose.torso=[6,-5*t,-9*t];for(const side of ['L','R']){const k=side==='L'?1:-1;pose[side]={...pose[side],t:push?[k*.33,.14+.1*cyc,.26+.26*cyc]:[k*.36,.12-.06*k*t,.24],d:[[0,-.2,1],[-k,0,0]],f:.85,i:.85,th:.7}}}
    }
    if(this.armed&&!s.emote&&s.mode!=='climb'&&s.mode!=='pinch'){const a=pose.R,up=-(s.viewPitch||0);if(pose===this.lastPose)this.lastPose=clonePose(pose);pose.R={...a,t:[-.17,.2+.3*sin(up),.46*cos(up)],p:[-1,-.6,-.2],d:[[0,sin(up),cos(up)],[1,0,0]],f:.75,i:.35,th:.6}}
    snowPose(this,s,pose);
    g.applyPose(pose);
    followSnow(this,this.root.parent);
    g.b.head.scale.setScalar(this.headless?.001:1);
    if(!s.preview&&!act&&Number.isFinite(s.viewYaw)){
      const seen=this.watch;
      if(seen&&((seen.age+=dt)>1.3||!seen.who.root.visible||seen.who.root.position.distanceTo(this.root.position)>9))this.watch=null;
      const eyeOn=this.watch?this.watch.who.root.position:this.prey;
      let turnTo=angle(view+spin-yaw),tiltTo=pitch,care=0;
      if(worry>.01){const u=sin(this.age*1.9);const peek=smooth(clamp(u*2-.3+(this.panic||0),0,1))*worry;turnTo+=(this.bombIn*.75-turnTo)*peek+.12*sin(this.age*(3+5*(this.panic||0)))*worry;tiltTo+=(-.12-tiltTo)*peek}
      if(eyeOn){
        const ex=eyeOn.x-this.root.position.x,ey=eyeOn.y-this.root.position.y,ez=eyeOn.z-this.root.position.z,flat=hypot(ex,ez);
        const bearing=angle(Math.atan2(ex,ez)-yaw);
        if(flat>.15)this.stare={yaw:clamp(bearing,-1.35,1.35),pitch:clamp(-Math.atan2(ey,flat),-.9,.9)};
        care=this.watch?1-smooth(clamp((this.watch.age-.95)/.35,0,1)):abs(bearing)<2?smooth(clamp((2.7-this.near)/1,0,1)):0;
      }
      this.staring=(this.staring||0)+(care-(this.staring||0))*(1-Math.exp(-(this.watch?18:8)*dt));
      if(this.staring>.01&&this.stare){
        turnTo+=angle(this.stare.yaw-turnTo)*this.staring;
        tiltTo=blend(tiltTo,this.stare.pitch,this.staring);
      }
      this.moving={x:s.v.x,y:s.v.y,z:s.v.z};
      let sass=0;
      if(mocking>.01&&!juke){
        const ex=mock.at.x-this.root.position.x,ey=mock.at.y-this.root.position.y,ez=mock.at.z-this.root.position.z,flat=hypot(ex,ez);
        const t=mock.age,shake=smooth(clamp((t-.95)/.12,0,1))*(1-smooth(clamp((t-1.6)/.15,0,1)))*sin((t-.95)*19);
        const b=flat>.2?clamp(angle(Math.atan2(ex,ez)-yaw),-1.9,1.9):0;
        turnTo+=(b+.2*shake-turnTo)*mocking;
        tiltTo=blend(tiltTo,clamp(-Math.atan2(ey,Math.max(flat,.3)),-.8,.8)+.24*said-.06,mocking);
        sass=(mock.side||-1)*.16*mocking*smooth(clamp((t-.6)/.2,0,1));
      }
      if(this.gl){
        const open=mock?Math.max(smooth(clamp((mock.age-.1)/.06,0,1))*(1-smooth(clamp((mock.age-.54)/.08,0,1))),smooth(clamp((mock.age-.66)/.06,0,1))*(1-smooth(clamp((mock.age-1.7)/.18,0,1)))*(.8+.2*sin(mock.age*22))):0;
        const mo=this.look.mo||{};
        if(open>.01){g.express({s:0,b:0,x:0,y:0,c:0,...mo,m:Math.max(mo.m||0,open)});this.spoke=true}
        else if(this.spoke){g.express({m:0,s:0,b:0,x:0,y:0,c:0,...mo});this.spoke=false}
      }
      const back=mock?null:this.lookBack(dt,yaw,turnTo);
      let turned=0;
      if(back){
        const at=back.who.root.position,ex=at.x-this.root.position.x,ey=at.y-this.root.position.y,ez=at.z-this.root.position.z,flat=hypot(ex,ez);
        let b=angle(Math.atan2(ex,ez)-yaw)*back.side;
        if(b<-1)b+=2*PI;
        this.over={yaw:back.side*(flat<.4?1.2:clamp(b,0,1.9)),pitch:clamp(-Math.atan2(ey,Math.max(flat,.3)),-.7,.7)};
        turned=1-smooth(clamp((back.age-.6)/.3,0,1));
      }
      this.glancing=(this.glancing||0)+(turned-(this.glancing||0))*(1-Math.exp(-15*dt));
      if(this.glancing>.01&&this.over){
        turnTo+=(this.over.yaw-turnTo)*this.glancing;
        tiltTo=blend(tiltTo,this.over.pitch,this.glancing);
      }
      if(this.cryAt!=null){
        const c=(performance.now()-this.cryAt)/1000;
        if(c>=1.85)this.cryAt=null;
        else{
          const k=smooth(clamp(c/.28,0,1))*smooth(clamp((1.85-c)/.42,0,1));
          tiltTo=blend(tiltTo,.46+.115*sin(c*16),k);
          turnTo=blend(turnTo,.12*sin(c*10),k);
        }
      }
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltTo,turnTo,sass,'YXZ'));
      g.b.head.quaternion.copy(g.b.torso.quaternion).invert().multiply(q);
    }
  }
  free(){this.shade.geometry.dispose();this.shade.material.dispose();this.root.removeFromParent();this.disposeRig()}
  disposeRig(){
    if(!this.ready)return;
    this.rig.root.removeFromParent();
    this.ready.then(g=>{g.skeleton.dispose();g.root.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat())m?.dispose()})});
  }
}