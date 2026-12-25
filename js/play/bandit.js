import { palmHeight, ground, perch } from './world.js';
import { R } from './body.js';
import { wallSide, JUKES, FAKE } from './motion.js';
import * as THREE from '../../lib/three.module.js';
import { loadTex, Gorilla, REST_POSE, clonePose } from '../engine.js';
import * as gilla from '../gilla.js';
import {paint} from '../makeup.js';
import {animOf,sample as animate} from '../anims.js';
const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffffff66'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const halo = (color, size, opacity = 0.6) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };


let lava;
function gameLava(){
  return lava??=loadTex(new URL('../../assets/tex/lavasmall.png',import.meta.url).href).then(source=>{
    const texture=source.clone();
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(2.4,2.4);
    texture.needsUpdate=true;
    return texture;
  });
}
const SIZE={gorilla:1.08,gilla:1.29};
const clampTo=(x,a,b)=>Math.max(a,Math.min(b,x));
const mirror=(s,h)=>{
  if(!h)return h;
  const lat=2*((s.p.x-h.x)*-s.n.z+(s.p.z-h.z)*s.n.x);
  return {x:h.x-s.n.z*lat,y:h.y,z:h.z+s.n.x*lat};
};
export class Bandit {
  constructor(look){
    this.root=new THREE.Group();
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
    const skin=gl?gilla.SKINS.some(([id])=>id===look.fur):['lava','ice','rock'].includes(look.fur)||g.byId.get(look.fur)?.fur;
    this.skin=skin?look.fur:null;
    jobs.push(this.applySkin(g));
    for(const slot of new Set([...g.worn.keys(),...Object.keys(look.worn),...Object.keys(g.token).filter(k=>['hat','face','neck','body','badge','back','bottom','hands','holdL','holdR','chest','tag'].includes(k))])){
      jobs.push(g.wear(slot,look.worn[slot]||null));
    }
    await Promise.allSettled(jobs);
    if(this.look===look)for(const side of ['L','R'])g.setHoldTweak(side,look.tweak[side]);
  }
  get hot(){return !!this.tagged}
  set hot(value){
    if(this.hot===!!value)return;
    this.tagged=!!value;
    if(this.rig.mesh)this.applySkin(this.rig);
  }
  async applySkin(g){
    const version=this.version=(this.version||0)+1;
    if(!this.gl){
      const kind=this.hot?'lava':this.skin;
      await g.setFur(kind);
      if(kind==='lava'){
        const texture=await gameLava();
        if(version===this.version){
          g.bodyMat.map=g.bodyMat.emissiveMap=texture;
          g.bodyMat.needsUpdate=true;
        }
      }
      return;
    }
    await g.setFur(this.skin);
    if(version!==this.version)return;
    if(this.hot){
      const texture=await gameLava();
      if(version!==this.version)return;
      g.bodyMat.map=texture;g.u.uFur.value=0;
    }
    g.bodyMat.emissiveMap=this.hot?g.bodyMat.map:null;
    g.bodyMat.emissive.setHex(this.hot?0xffffff:0);
    g.bodyMat.emissiveIntensity=.7;g.bodyMat.needsUpdate=true;
  }
  react(ev){
    if(this.ev===ev)return 0;
    this.ev=ev;
    const k=ev%8;
    this.act=k;
    if(k===3)this.leap={age:-1};
    else if(k)this.leap=null;
    if(k===2){this.touchdown=clampTo(-this.fell/11,.25,1);this.sqv-=clampTo(-this.fell*.28,.5,4.2);this.launch=0}
    else if(k===4)this.sqv+=1.5;
    else if(k){this.sqv+=k===6?4:k===1?2.2:2.8;this.launch=k===1?.65:1}
    return k;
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
    const view=s.viewYaw??s.yaw;
    let desired=s.yaw;
    if(!s.preview){
      const offset=angle(s.yaw-view);
      desired=view+sin(offset)*.78*clamp(speed/2,0,1);
      if(climb){
        desired=pinch?Math.atan2(-s.n.x,-s.n.z):view;
      }
    }
    const juke=grounded&&!s.preview?s.juke:null;
    const move=juke?juke.kind+juke.side:'';
    if(move!==this.move){this.move=move;this.moveAge=0}else this.moveAge+=dt;
    const spun=juke?smooth(clamp(this.moveAge/JUKES[juke.kind],0,1)):0;
    this.root.rotation.y-=this.twist||0;
    const spin=juke?.kind==='spin'&&!juke.trunk?2*PI*spun*juke.side:0;
    const dance=grounded&&!s.preview&&!juke&&s.emote?animOf(s.emote):null;
    if((dance?.id||null)!==this.dance){this.dance=dance?.id||null;this.danceAt=this.age}
    const act=dance?animate(dance,((this.age-this.danceAt)/dance.dur)%1,REST_POSE,{yaw:0,dist:1,y:0}).pose:null;
    this.twist=spin+(this.sway||0);
    this.camping=(this.camping||0)+((grounded&&s.camp&&!act&&!s.preview?1:0)-(this.camping||0))*(1-Math.exp(-7*dt));
    const turn=angle(desired-this.root.rotation.y);
    this.root.position.copy(s.p);
    this.root.rotation.y+=turn*(reset||s.preview?1:1-Math.exp(-(climb?24:16)*dt));
    this.root.rotation.y+=this.twist;
    this.root.updateMatrixWorld(true);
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
    g.root.updateMatrixWorld(true);
    const pace=this.run,drive=this.drive;
    const bough=grounded&&!s.preview?perch(s.p.x,s.p.y,s.p.z):null;
    const cycle=blend(2.5,5.6,pace)*(bough?.52:1), contact=blend(.42,bough?.34:.25,pace);
    const grab=(v,sign)=>{
      const {a:A,b:E,r}=bough,x=E[0]-A[0],y=E[1]-A[1],z=E[2]-A[2],l=hypot(x,z);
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
    pose.y=(.006*breath-.036)*(1-drive)+drive*(-.021+pace*(.17+.075*cos(2*wave-4*PI*(contact*.5+.25)))-(.022*(1-pace))*sin(2*wave+.2));
    pose.torso=[
      clamp(lookLean+drive*sz*(4+6*pace+2*cos(2*wave))+(fall*7-rise*5)*float,-12,16),
      -drive*(12+6*pace)*cos(wave+.24),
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
    let anchor,elapsed=0,progress=0;
    if(climb){
      anchor=beat?.anchor||(!beat?s.h:null);
      if(this.lastHand!==s.hand||!this.climbing||!beat&&Math.abs(s.h.y-(this.lastGrip??s.h.y))>.12)this.pullStart=this.age;
      elapsed=beat?Math.max(0,beat.duration-(beat.at-s.time)):this.age-this.pullStart;
      progress=clamp(elapsed/(beat?.duration||.42),0,1);
      const shift=(s.hand||1)*cos(progress*PI);
      pose.torso=[(pinch?0:3)+lookLean+5*sin(progress*PI),pinch?0:shift*19,pinch?0:-shift*13];
      pose.y=-.035*cos(progress*2*PI);
    }
    const beside=this.beside=climb&&!pinch?wallSide(s.n,view,this.beside):0;
    const from=beside&&anchor?this.root.worldToLocal(new THREE.Vector3().copy(anchor)):null;
    const crossing=!!from&&from.x*beside<-.12;
    const lean=crossing?.42*beside*sin(PI*clamp(progress*1.1,0,1)):beside?.15*beside*sin(2*PI*progress):leap?-.5*leap.side*sin(PI*clamp(leap.age/.5,0,1)):grounded&&!juke?-drive*(.07+.13*pace)*cos(wave+.24):0;
    this.sway=(this.sway||0)+(lean-(this.sway||0))*(1-Math.exp(-20*dt));
    this.lastHand=s.hand;this.climbing=climb;this.lastGrip=climb?s.h.y:null;
    for(const side of ['L','R']){
      const sign=side==='L'?1:-1,a=pose[side];
      const ph=this.phase+(sign===1?0:.5),u=ph%1;
      const sweep=clamp((u-contact)/(1-contact),0,1),lift=sin(PI*sweep);
      const span=cycle*contact,reach=span*blend(.55,.42,pace);
      const along=u<contact?reach-u*cycle:reach-span+span*smooth(sweep);
      const lateral=sign*(.31+(.085+.17*pace)*lift+.04*pace)-sx*.08;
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
      if(this.camping>.01){
        const c=this.camping;
        a.t=[blend(a.t[0],sign*.235,c),blend(a.t[1],a.t[1]-.01,c),blend(a.t[2],.2,c)];
      }
      a.p=[sign*(.53+.7*lift*(.3+pace)),-.32+(.34+.45*pace)*lift,-1+.35*pace*lift];
      a.d=[[sign*.16+sx*.24,.18*lift-.13*(1-drive),1],[0,-1,.16*lift]];
      a.f=a.i=.18*(1-drive)+.32*lift;
      if(s.mode==='air'){
        const arc=sign*cos(wave);
        const flight=[sign*(.34+.14*fall+.037*arc),.04+.095*rise-.084*fall+.074*arc,.16+.19*arc+.11*fall];
        if(this.launch>0){
          const kick=smooth(this.launch),push=this.act===7?[sign*.3,-.26,.2]:this.act===5?(sign===(s.hand||1)?[sign*.27,-.5,-.16]:[sign*.5,.3,.3]):this.act===1?[sign*.35,-.44,-.1]:[sign*.44,-.02,-.16];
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
        const planting=pinch||!crossing&&(beside?near&&progress<.5:sign!==s.hand);
        const goal=pinch&&sign===1?(anchor?.second||mirror(s,anchor)):anchor;
        const hold=goal&&planting&&Math.hypot(s.p.x-goal.x,s.p.y-goal.y+.14,s.p.z-goal.z)<1.02;
        const u=pinch?clamp((progress-.35)/.65,0,1):near?clamp((progress-.5)/.5,0,1):planting?0:progress;
        const arc=sin(PI*u);
        const target=pinch&&sign===1?(s.second||mirror(s,s.h)):s.h;
        const next=target&&beat?g.root.worldToLocal(new THREE.Vector3().copy(target)).toArray():[sign*.26,.33,.35];
        const high=smooth(clamp(u/.6,0,1));
        strike=planting&&!pinch?0:clamp((u-.72)/.28,0,1)**2;
        if(target&&beat){
          if(pinch)next[0]*=1.25-.25*strike;
          else if(near)next[0]-=sign*.17*(1-strike);
          else next[2]-=.17*(1-strike);
          next[1]+=.05*(1-strike);
        }
        a.t=[blend(sign*.27,next[0],high)+sign*.2*arc,blend(-.42,next[1],high),blend(.1,next[2],high)];
        if(planting&&!pinch){
          a.t=[sign*.25,-.56,.1];
        }
        if(beside&&!near){
          const w=2*PI*progress,idle=progress>=1?sin(this.age*4.6):0;
          a.t=[sign*(.45+.13*sin(w+.5)+.02*idle),.03+.27*sin(w)+.045*idle,.13+.21*cos(w)+.03*idle];
        }
        if(hold){
          const fixed=g.root.worldToLocal(new THREE.Vector3().copy(goal));
          a.t=fixed.toArray();pinned=true;
        }
        a.p=[sign,hold?-.1:.1,-.6];a.f=a.i=hold?.04:arc*.32;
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
          a.p=[sign,.15+.45*sin(w-.4),-.75];a.f=a.i=.24+.2*cos(w);a.d=[[sign*.35,.35*sin(w),1],[sign*-.25,-1,.2*cos(w)]];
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
      const last=this.lastPose?.[side],track=(this.tracks??={})[side]??={v:[0,0,0],off:[0,0,0],planted:false};
      const planted=pinned||!juke&&!act&&grounded&&!!this.palms[side]&&u<contact&&drive>.65;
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
          const w=climb?36+75*strike:act?40:juke?44:grounded?46:leap?32:26,goal=a.t,at=[...last.t];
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
      pose.torso[1]=clamp(pose.torso[1],-15,15);
      pose.torso[2]=clamp(pose.torso[2],-9,9);
    }
    this.lastPose=pose;
    g.applyPose(pose);
    g.b.head.scale.setScalar(this.headless?.001:1);
    if(!s.preview&&!act&&Number.isFinite(s.viewYaw)){
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,view+spin-yaw,0,'YXZ'));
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