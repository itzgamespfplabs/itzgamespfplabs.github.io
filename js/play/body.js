import {slideStep} from './slide.js';
import { wallSide, JUKES, FAKE, EMOTES } from './motion.js';
import { near, around, touch, ground, clear, perch, summit, branches, RW, TOP } from './world.js';
export const R = 0.42, SIDE = 0.3, HOLD = 1.02;
export const FREE = { run: 6.8, jump: 8.8, climb: 4.5, pinch: 6, bounce: 6.1, cap: 11.5 }, HOT = { run: 8.1, jump: 9.6, climb: 5.4, pinch: 7.1, bounce: 7, cap: 13.8 };
export const EV = { jump: 1, land: 2, bounce: 3, grab: 4, fling: 5, pad: 6, vault: 7 };
const G = 23, STAM = 1.7, hits = [], probe = {};

export const T = {
  first:.45, beat:.4, press:.085, lunge:.26, lungeOut:.34, popOut:.62, popTime:.32, dropTime:.34, dropSpeed:6.2, min:.26, perfect:.08, early:.18, late:.25, hold:.24, misses:3, cooldown:.35,
  pinch:.5, extra:.04, easy:1.5, streak:5, faster:.02, variance:.08,
  gap:3.2, pinchGap:2.05, maxChain:5, boost:.02, zig:.46, zigMin:.4, zigUp:1.95, push:1.1, hopUp:.86, bot:.85,
  reach:.09, arm:1.7, close:1.15, grab:.3, perch:.3, stepOff:.3, tip:.4, coyote:.22, catchIn:.95, bob:.1, plant:.14, room:.2, float:.5, swing:.34, strong:1.22, slide:.38, slickHeight:16, slickRadius:20, slickWindow:.9, slickDrag:.35, slipBeat:.33, slipPush:.82,
  far:6, shown:12, wide:.42, steep:.75, highest:2, lowest:-4.5, slow:.83, walk:.55, build:1.1, fade:.45, peel:.16, spare:.35, tight:.3, auto:.95, reachUp:1.15, under:.2, again:.22, retry:.07, funnel:1.6, settleIn:12, turnIn:13,
  high:2.5, edge:.24, camp:.7,
  hang:.62, dead:.5, off:.5, offLucio:.82, ledge:.3, vaultUp:4.8, vaultOut:3.6, aim:.55, carry:.24, flow:.04, glide:5, hug:.95, tire:.04, weakest:.75, crease:.35, near:1.5
};
export function grade(delta, pinch=false, easy=false, first=false) {
  const scale=easy?T.easy:1, extra=pinch?T.extra:0;
  if(Math.abs(delta)<=(T.perfect+extra)*scale+1e-8)return 'Perfect';
  return delta>=-(T.early+extra)*scale-1e-8 && delta<=(first?T.first:T.late+extra)*scale+1e-8?'Good':'Slip';
}

export const girth=y=>SIDE+(R-SIDE)*Math.max(0,Math.min(1,y/.55));

export class Body {
  constructor(p) { this.v = { x: 0, y: 0, z: 0 }; this.n = { x: 0, y: 1, z: 0 }; this.h = { x: 0, y: 0, z: 0 }; this.put(p); }
  put(p) { this.p = { x: p.x, y: p.y, z: p.z }; this.v.x = this.v.y = this.v.z = 0; Object.assign(this, { time:0, slide:null,slideCooldown:0, juke:null, want:null, emote:null, mark:null, markT:0, side:0, hugT:-1, soar:!!this.soar, nest:null, nestAt:0, nestT:0, keep:null, edgeT:0, campT:0, camp:false, pace:0, lead:{x:0,z:0}, offWall:0, peeled:null, lid:null, rest:0, held:0, holding:false, grab:0, autoT:0, tipT:0, shove:null, feint:null, lone:false, duo:false, calmT:0, away:null, guide:null, perch:0, spot:null, bough:null, boughT:-1, offT:0, offer:null, wall:null, opposite:null, second:null, target:null, two:false, slick:false, beat:null, streak:0, misses:0, hand:1, branchHand:1, result:null, contact:null, yaw: 0, mode: 'air', stam: STAM, coy: 0, buf: 0, held: 0, lock: 0, steer: 0, chain: 0, chainT: 0, swings: 0, tired: 0, hugging:false, skip: -1, skipT: 0, bar: null, ev: 0, evs: [], was: false, idle: 0 }); }
  fire(k) { this.ev = (Math.floor(this.ev / 8) + 1) * 8 + k; this.evs.push(k); }
  step(dt, inp, hot, slow = 1) {
    const base = hot ? HOT : FREE, K = {...base, top: base.run, run: base.run * (T.slow + (1 - T.slow) * this.pace)}, { p, v } = this;
    let wx = inp.x, wz = inp.z; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
    this.time+=dt;
    if(slideStep(this,dt,wx,wz,inp.jump))return;
    if(!this.beat)this.slick=false;
    this.lone=inp.run===false;this.duo=inp.run===true;
    this.momentum(dt,wx,wz,inp.run===false);
    const press=inp.press ?? (!('press' in inp) && inp.jump && !this.was ? this.time : null);
    if(press!=null && !this.beat){if(this.lock<=0)this.buf=.14;this.grab=T.grab}
    this.held=inp.jump?this.held+dt:0;this.holding=this.held>T.hold;
    this.grab-=dt;
    this.press=press;
    this.rest-=dt;
    if(inp.juke&&JUKES[inp.juke])this.want={kind:inp.juke,until:this.time+(this.mode==='ground'?.18:.7)};
    if(this.want?.until<this.time)this.want=null;
    if(inp.emote&&this.mode==='ground'&&EMOTES.some(e=>e[0]===inp.emote))this.emote=inp.emote;
    if(this.emote&&(wx||wz||press!=null||this.juke||this.mode!=='ground'))this.emote=null;
    if(this.time>=this.markT){this.markT=this.time+.06;this.mark=this.sight(wx,wz,K)}
    this.was = inp.jump;
    this.buf -= dt; this.coy -= dt; this.lock -= dt; this.steer -= dt; this.chainT -= dt; this.skipT -= dt; if (this.chainT < 0) this.chain = 0;
    if(this.soar){this.glide(dt,wx,wz,inp);this.solve();return}
    if(this.shove)this.shoving();
    else if(this.feint)this.feinting(wx,wz,K);
    else if(this.beat)this.rhythm(dt,wx,wz,K);
    else this.move(dt,inp,wx,wz,K,slow);
    const s = Math.hypot(v.x, v.z); if (s > K.cap) { v.x *= K.cap / s; v.z *= K.cap / s; } v.y = Math.max(-19, Math.min(15, v.y));
    if(this.mode!=='ground')this.juke=null;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    this.solve();
    const calm=this.mode==='ground'&&(this.nest||this.bough)&&!this.juke&&!this.emote&&Math.hypot(v.x,v.z)<.3&&(!wx&&!wz||this.keep);
    this.campT=calm?(this.campT||0)+dt:0;this.camp=this.campT>T.camp;
  }
  roost(at,x,z,sp,dt){
    const {p,v}=this,i=Math.hypot(x,z),k=this.keep;
    if(k){
      if(i<.1||(x*k.x+z*k.z)/(i*Math.hypot(k.x,k.z))<.8)this.keep=null;
      else{k.x=x;k.z=z}
    }
    const ox=p.x-at.x,oz=p.z-at.z,off=Math.hypot(ox,oz),a=1-Math.exp(-18*dt);
    let tx=0,tz=0;
    if(i<.1||this.keep){
      const pull=Math.min(2.2,off*8)/(off||1);
      tx=-ox*pull;tz=-oz*pull;this.edgeT=0;
    }else if((ox*x+oz*z)/i>Math.max(.06,at.r-.15)){
      this.edgeT=(this.edgeT||0)+dt;
      if(this.edgeT>T.edge){tx=x*sp;tz=z*sp}
    }else{this.edgeT=0;tx=x*sp*.5;tz=z*sp*.5}
    v.x+=(tx-v.x)*a;v.z+=(tz-v.z)*a;
  }
  glide(dt,x,z,inp){
    const {p,v}=this,at=this.gaze(),go=inp.run?22:10,a=1-Math.exp(-9*dt);
    this.mode='air';this.beat=this.shove=this.feint=this.offer=this.mark=this.guide=this.nest=this.bough=this.juke=this.emote=null;this.camp=false;
    this.buf=this.grab=this.coy=0;
    const flat=at?Math.hypot(at.x,at.z)||1:1,ahead=at?(x*at.x+z*at.z)/flat:0,sink=at?at.y*ahead:0;
    const tx=x*go*(at&&ahead>.5?flat:1),tz=z*go*(at&&ahead>.5?flat:1),ty=sink*go+(inp.jump?go*.7:0);
    v.x+=(tx-v.x)*a;v.y+=(ty-v.y)*a;v.z+=(tz-v.z)*a;
    p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
  }
  momentum(dt,wx,wz,walk){
    if(this.mode!=='ground'||this.juke)return;
    const {v}=this,s=Math.hypot(v.x,v.z),i=Math.hypot(wx,wz);
    const along=i>.1&&this.bough&&s>1?1:i>.1&&s>.5?(v.x*wx+v.z*wz)/(s*i):0;
    const l=this.lead,ease=1-Math.exp(-5*dt),same=i>.1&&Math.hypot(l.x,l.z)>.2?(l.x*wx+l.z*wz)/(Math.hypot(l.x,l.z)*i):1;
    l.x+=(wx-l.x)*ease;l.z+=(wz-l.z)*ease;
    if(same<.8&&!this.bough)this.gain(-dt*4*(1-same));
    if(i<.1||s<1&&this.pace>.1||walk)this.gain(-dt/T.fade);
    else if(along>.6)this.gain(dt/T.build);
    else this.gain(-dt*1.6*(1-along));
  }
  gain(x){this.pace=Math.max(0,Math.min(1,this.pace+x))}
  letGo(x,z,K){
    const {v,n}=this,i=Math.hypot(x,z)||1,nx=n.x,nz=n.z;
    this.peeled={x:nx,z:nz,at:this.beat?.at,until:this.time+T.spare};
    this.mode='air';this.beat=this.contact=this.second=this.opposite=null;this.two=false;
    this.lock=.3;this.streak=this.chain=this.offWall=this.buf=this.coy=0;
    v.x=x/i*K.run*.6+nx*.8;v.z=z/i*K.run*.6+nz*.8;v.y=Math.max(-1,Math.min(1,v.y));
  }
  spring(nx,nz,x,z,K,perfect){
    const {v}=this,side=z*nx-x*nz,power=perfect?T.strong:1;
    this.mode='air';this.beat=null;this.lock=.2;this.steer=.21;this.peeled=null;
    let gx=nx-nz*side*T.aim,gz=nz+nx*side*T.aim;
    const gl=Math.hypot(gx,gz)||1;gx/=gl;gz/=gl;
    this.spot=null;this.gain(.1);
    if(this.fly(gx,gz,K.bounce*power*1.1,.88,T.highest,null,K)){this.fire(EV.bounce);return}
    const push=perfect?T.push:1;
    v.x=gx*K.bounce*push;v.z=gz*K.bounce*push;v.y=K.jump*T.hopUp*push;this.fire(EV.bounce);
  }
  scan(range) {
    const { p } = this; let n = 0;
    for(const c of around(p.x,p.z,p.y)){
      if(c.sensor||!near(c,p.x,p.y,p.z,1.06))continue;
      const o=touch(c,p.x,p.y,p.z,hits[n]??={});
      if(o.d<(c.t==='tri'?1.06:R+range)){o.c=c;n++}
    }
    const d = Math.hypot(p.x, p.z); if (d > RW - R - range) { const o = hits[n++]??={}; o.x = -p.x / d; o.y = 0; o.z = -p.z / d; o.d = RW - d; o.c = null; o.qx = p.x - o.x * o.d; o.qy = p.y; o.qz = p.z - o.z * o.d; }
    return n;
  }
  move(dt, inp, wx, wz, K, slow) {
    const { p, v } = this, n = this.scan(T.gap), g = ground(p.x, p.z);
    this.offer=this.bough=null;
    this.surface='snow';
    const grounded=this.mode==='ground'||v.y<.8;
    const tolerance=this.mode==='ground'?.045:.009;
    let floor=grounded&&p.y-g<R+tolerance, support=null, wall=null, other=null, pad=false;
    const upright=h=>h.c&&h.c.kind!=='branch'&&Math.abs(h.y)<.48&&
      (h.c.t!=='tri'||Math.abs(h.c.n.y)<.46&&Math.abs(h.c.n.x*h.x+h.c.n.z*h.z)>.8)&&
      !(h.c.r<.3&&h.c.kind!=='trunk');
    for(let i=0;i<n;i++){
      const h=hits[i];
      if(grounded&&h.y>.61&&h.d<R+tolerance){
        floor=true;
        if(!support||h.d<support.d)support=h;
        if(h.c?.kind==='pad')pad=true;
      }
      if(upright(h)&&(!wall||h.d<wall.d))wall=h;
    }
    if(support)this.surface=support.c?.surface||({wood:'wood',branch:'bark',trunk:'bark'}[support.c?.kind]||'concrete');
    if(wall&&(wx||wz||this.buf>0)){
      for(let i=0;i<n;i++){
        const h=hits[i];
        if(h!==wall&&upright(h)&&this.across(h.x*wall.x+h.z*wall.z,h.d)&&(!other||h.d<other.d))other=h;
      }
      if(wall.c.t==='tri'&&wall.d<1.06){
        const far=this.faceAcross(wall.x,wall.z,wall.d);
        if(far&&(!other||far.d<other.d))other=far;
      }
    }
    const hill=support?Math.max(-.28,Math.min(.18,wx*support.x+wz*support.z)):0;
    const sp = (inp.run===false?K.top*T.walk:K.run) * slow * (1+hill);
    if(!floor&&this.peeled){
      if(this.time>this.peeled.until)this.peeled=null;
      else if(this.press!=null)return this.spring(this.peeled.x,this.peeled.z,wx||wz?wx:this.peeled.x,wx||wz?wz:this.peeled.z,K,Math.abs(this.press-this.peeled.at)<=T.perfect);
    }
    if(this.nest&&!floor&&this.time-this.nestAt>.15)this.nest=null;
    if (pad) { v.y = 14.5; this.mode = 'air'; this.coy = 0; this.stam = STAM; this.fire(EV.pad); return; }
    const push=wall?-(wx*wall.x+wz*wall.z):0;
    const gap=other?wall.d+other.d:Infinity;
    const mesh=wall?.c.t==='tri';
    const inReach=wall&&wall.d<R+(mesh?.16:.32);
    const intent=push>.32||this.buf>0;
    if(!floor&&!this.beat&&this.lock<=0&&this.coy<=0&&!(inReach&&push>.32)&&!(push>.7&&wall.c.kind!=='boulder'&&wall.d<R+.75)&&this.branch(wx,wz,K)){
      this.rhythm(dt,wx,wz,K);return;
    }
    if(!this.beat&&this.lock<=0&&wall&&((inReach&&intent)||gap<T.pinchGap&&this.buf>0)&&(!mesh||this.wallAbove(wall))){
      if((mesh||inp.run!=null)&&this.press==null&&!this.holding&&!(this.mode==='air'&&this.buf>0)){
        this.offer={x:wall.qx,y:p.y+T.plant,z:wall.qz};
      }else{
        this.wall=wall.c; this.opposite=gap<T.gap && wall.c?other.c:null;
        this.set(wall);this.gap=gap;this.angle=other?1+wall.x*other.x+wall.z*other.z:0;
        this.misses=this.streak=this.side=0;this.hugT=-1;this.buf=this.coy=this.grab=0;this.guide=null;
        this.schedule('wall',0,true);
        this.rhythm(dt,wx,wz,K);return;
      }
    }
    if (floor) {
      this.beat=null;
      const next=this.nest||this.juke||!(inp.run===true||this.holding||this.buf>0)||!(wx||wz)?null:perch(p.x,p.y,p.z);
      if(next){
        if(this.mode!=='ground')this.autoT=this.time;
        else if(this.lastBough!==next||this.time-this.boughT>.1)this.autoT=this.time+T.again;
        if(!this.want&&(this.buf>0||this.time>=this.autoT&&this.time>=this.calmT)){
          this.autoT=this.time+T.retry;
          if(this.slap(next,wx,wz,K))return;
        }
      }
      const trick=this.want&&this.rest<=0&&!this.juke&&!this.nest?perch(p.x,p.y,p.z):null;
      if(trick&&this.dodge(trick,wx,wz,K))return;
      if (this.mode !== 'ground') { this.fire(EV.land); this.mode = 'ground'; if(perch(p.x,p.y,p.z))this.perch=this.time+T.perch; }
      this.guide=null;
      if(!support||support.c?.kind==='branch'||p.y-g<T.high)this.nest=null;
      else if(this.nest?Math.hypot(p.x-this.nest.x,p.z-this.nest.z)>this.nest.r+.5||Math.abs(p.y-R-this.nest.y)>.6:!(this.time<this.nestT)){
        this.nestT=this.time+.1;this.nest=null;
        if(!perch(p.x,p.y,p.z))this.nest=summit(p.x,p.y-R,p.z);
        if(this.nest){this.keep=wx||wz?{x:wx,z:wz}:null;this.edgeT=0;this.evs.push('nest')}
      }
      const nest=this.nest;
      if(nest)this.nestAt=this.time;
      const bough=this.bough=nest?null:perch(p.x,p.y,p.z);
      if(bough){this.boughT=this.time;this.lastBough=bough}
      this.stam = STAM; this.coy = bough?T.coyote:0.1; this.chain = this.tired = 0;if(!bough)this.swings=0;
      const pace=Math.hypot(v.x,v.z),along=v.x*wx+v.z*wz;
      const a=1-Math.exp(-dt*(along<0?21:pace>sp*1.05&&along>pace*.6?T.glide:16));
      if(this.want&&this.rest<=0&&!this.juke)this.startJuke(wx,wz);
      if(this.juke)this.runJuke(dt,wx,wz,K);
      else if(nest)this.roost(nest,wx,wz,sp,dt);
      else if(wx||wz){
        v.x+=(wx*sp-v.x)*a;v.z+=(wz*sp-v.z)*a;
      }else{
        const stop=pace<.25?0:Math.exp(-14*dt);
        v.x*=stop;v.z*=stop;
      }
      if(bough&&!this.juke)this.balance(bough,wx,wz,sp,dt);
      else this.offT=0;
      if(this.buf>0){
        if(bough&&(wx||wz)){
          const go=K.run*(1+this.swings*T.flow);
          this.swings=Math.min(T.maxChain,this.swings+1);v.x=wx*go;v.z=wz*go;
        }
        return this.hop(K,wx,wz,bough);
      }
      v.y=support?-(v.x*support.x+v.z*support.z)/support.y:0;
      if(!support&&Math.hypot(v.x,v.z)>.02)v.y=(ground(p.x+v.x*dt,p.z+v.z*dt)-g)/dt;
      v.y=Math.max(-sp,Math.min(sp,v.y));
      return;
    }
    if(this.buf>0 && this.coy>0)return this.hop(K,wx,wz,this.time-this.boughT<.3?this.lastBough:null);
    this.mode='air';
    if(this.guide){
      const i=Math.hypot(wx,wz);
      const past=(p.x-this.guide.tx)*this.guide.x+(p.z-this.guide.tz)*this.guide.z;
      const left=this.guide.at-this.time;
      if(this.guide.seen&&left>.05){
        const a=1-Math.exp(-9*dt),most=K.top*1.5,gx=(this.guide.tx-p.x)/left,gz=(this.guide.tz-p.z)/left,l=Math.max(1,Math.hypot(gx,gz)/most);
        v.x+=(gx/l-v.x)*a;v.z+=(gz/l-v.z)*a;
      }else if(past>-.04&&past<.4){v.x=(this.guide.tx-p.x)*20;v.z=(this.guide.tz-p.z)*20}
      if(this.time<this.guide.end&&(i<.1||this.guide.firm||(wx*this.guide.x+wz*this.guide.z)/i>(this.guide.seen?-.5:.1))){v.y-=G*dt;return}
      this.guide=null;
    }
    const settled=v.y<0&&this.lock<=0&&!this.holding&&this.grab<=0&&this.settle(wx,wz,dt);
    if (!settled && (wx || wz) && this.steer < 0) {
      const top = Math.max(sp, Math.hypot(v.x, v.z)); v.x += wx * 24 * dt; v.z += wz * 24 * dt; const s = Math.hypot(v.x, v.z); if (s > top) { v.x *= top / s; v.z *= top / s; }
    }
    v.y -= G * dt * (inp.jump && Math.abs(v.y) < 1.7 ? T.hang : v.y > 0 && !inp.jump && this.steer < 0 ? 1.9 : v.y < 0 ? 1.12 : 1);
  }
  startJuke(wx,wz){
    const {v,p}=this,kind=this.want.kind,view=this.viewYaw??this.yaw??0;
    this.want=null;
    const fx=Math.sin(view),fz=Math.cos(view),speed=Math.hypot(v.x,v.z),lead=Math.hypot(wx,wz);
    let x=lead>.1?wx/lead:speed>1?v.x/speed:fx,z=lead>.1?wz/lead:speed>1?v.z/speed:fz;
    const lateral=x*fz-z*fx;
    let side=Math.abs(lateral)>.3?Math.sign(lateral):-(this.lastSide||1),trunk=null;
    if(kind==='left'||kind==='right'){
      side=kind==='left'?1:-1;
      const ahead=(speed>1?.45:0)*(x*fx+z*fz);
      x=fz*side+fx*ahead;z=-fx*side+fz*ahead;
    }else if(kind==='back'){x=-x;z=-z}
    else if(kind==='fake'){x=fz*side+fx*.25;z=-fx*side+fz*.25}
    else if(kind==='spin'){
      let near=null;
      for(let i=0,n=this.scan(1.1);i<n;i++){
        const h=hits[i];
        if(h.c&&h.c.kind!=='branch'&&Math.abs(h.y)<.48&&h.d<R+1.1&&(!near||h.d<near.d))near=h;
      }
      if(near){
        const l=Math.hypot(near.x,near.z)||1,nx=near.x/l,nz=near.z/l,run=x*-nz+z*nx;
        side=run<0?-1:1;
        if(near.c.t==='c'&&near.c.kind==='trunk')trunk=near.c;
        else{x=nz*side+nx*.6;z=-nx*side+nz*.6}
      }else{
        const c=Math.cos(.95),s=Math.sin(.95)*side,ox=x;
        x=x*c+z*s;z=z*c-ox*s;
      }
    }
    const l=Math.hypot(x,z)||1;
    this.lastSide=side;
    this.juke={kind,side,trunk,t:0,x:x/l,z:z/l};
    this.rest=JUKES[kind]+.8;
    this.evs.push('juke');
  }
  runJuke(dt,wx,wz,K){
    const {v,p,juke:j}=this,go0=(K.run+K.top)/2,u=j.t/JUKES[j.kind];
    let x=j.x,z=j.z,go=1.3;
    if(j.kind==='slide'){
      go=1.28-.4*u;
      j.x+=wx*2.2*dt;j.z+=wz*2.2*dt;
      const l=Math.hypot(j.x,j.z)||1;j.x/=l;j.z/=l;
    }else if(j.kind==='fake'){
      if(j.t<FAKE)go=.85;
      else{
        const view=this.viewYaw??this.yaw??0,fx=Math.sin(view),fz=Math.cos(view),ahead=x*fx+z*fz;
        x=2*ahead*fx-x;z=2*ahead*fz-z;go=1.4;
      }
    }else if(j.kind==='back')go=1.2;
    else if(j.trunk){
      const o=touch(j.trunk,p.x,p.y,p.z,probe),l=Math.hypot(o.x,o.z)||1,fix=Math.max(-3,Math.min(3,(R+.12-o.d)*9))/go0;
      x=-o.z/l*j.side+o.x/l*fix;z=o.x/l*j.side+o.z/l*fix;go=1.15;
      this.h.x=o.qx;this.h.y=p.y+T.plant;this.h.z=o.qz;
    }
    const a=1-Math.exp(-55*dt);
    v.x+=(x*go0*go-v.x)*a;v.z+=(z*go0*go-v.z)*a;
    j.t+=dt;
    if(j.t>=JUKES[j.kind])this.juke=null;
  }
  across(dot,d){return dot<-.65||dot<T.crease&&d<T.near}
  wallAbove(h){
    const y=this.p.y+.48;
    for(const c of around(h.qx,h.qz,y)){
      if(c.t!=='tri'||!near(c,h.qx,y,h.qz,.23)||Math.abs(c.n.y)>.52||Math.abs(c.n.x*h.x+c.n.z*h.z)<.7)continue;
      if(touch(c,h.qx,y,h.qz,probe).d<.23)return true;
    }
    return false;
  }
  set(h) { this.n.x = h.x; this.n.y = h.y; this.n.z = h.z; this.h.x = h.qx; this.h.y = h.qy; this.h.z = h.qz; }
  settle(wx,wz,dt){
    const {p,v}=this,i=Math.hypot(wx,wz);
    let best=i>.1?T.funnel:T.catchIn,at=null;
    for(const c of branches){
      if(this.skipT>0&&c.i===this.skip||c.half<.3||Math.hypot(c.mx-p.x,c.mz-p.z)>c.half+best)continue;
      const o=touch(c,p.x,p.y,p.z,{}),dx=o.qx-p.x,dz=o.qz-p.z,l=Math.hypot(dx,dz),dy=p.y-o.qy-c.r-R;
      if(l<best&&dy>-.1&&dy<2.5&&(i<.1||l<.12||(dx*wx+dz*wz)/(l*i)>.2)){best=l;at={dx,dz,l,dy}}
    }
    if(!at)return false;
    const down=-v.y,t=Math.max(.05,(Math.sqrt(down*down+2*G*Math.max(0,at.dy))-down)/G),k=Math.min(1,7/Math.max(.01,at.l/t));
    const ease=1-Math.exp(-T.settleIn*dt);
    v.x+=(at.dx/t*k-v.x)*ease;v.z+=(at.dz/t*k-v.z)*ease;
    return true;
  }
  balance(c,wx,wz,sp,dt){
    const {p,v}=this,x=c.b[0]-c.a[0],z=c.b[2]-c.a[2],l=Math.hypot(x,z);
    if(l<.3)return;
    const ax=x/l,az=z/l,i=Math.hypot(wx,wz),dot=wx*ax+wz*az,along=Math.abs(dot);
    if(i>.1&&along<i*.4&&this.time>this.perch){
      this.offT+=dt;
      if(this.offT>T.stepOff)return;
    }else this.offT=0;
    if(i>.1&&along>=i*.4){
      const way=Math.sign(dot),end=way>0?c.b:c.a,left=((end[0]-p.x)*ax+(end[2]-p.z)*az)*way;
      this.tipT=left<.45?this.tipT+dt:0;
      const want=left<.45&&this.tipT<T.tip?way*Math.min(sp*i,Math.max(0,left-.12)*7):way*sp*i,now=v.x*ax+v.z*az,add=(want-now)*(1-Math.exp(-(want*now<0?30:16)*dt));
      v.x+=ax*add;v.z+=az*add;
    }else if(i>.1){
      const now=v.x*ax+v.z*az,cut=now*Math.exp(-20*dt)-now;
      v.x+=ax*cut;v.z+=az*cut;
    }
    const off=(p.x-c.a[0])*-az+(p.z-c.a[2])*ax,side=v.x*-az+v.z*ax,fix=Math.max(-3,Math.min(3,-off*11))-side;
    v.x+=-az*fix;v.z+=ax*fix;
  }
  gaze(){
    const a=this.viewYaw,b=this.viewPitch||0;
    return Number.isFinite(a)?{x:Math.sin(a)*Math.cos(b),y:-Math.sin(b),z:Math.cos(a)*Math.cos(b)}:null;
  }
  sight(wx,wz,K){
    const at=this.gaze();
    if(!at||this.guide)return null;
    const flat=Math.hypot(at.x,at.z)||1,lead=(wx*at.x+wz*at.z)/flat;
    const loose=this.mode!=='ground'||!!this.bough||!!this.nest;
    if(!loose&&lead<.3)return null;
    if(this.beat?.kind==='wall'&&(at.x*this.n.x+at.z*this.n.z)/flat<.25)return null;
    if(this.mode==='air'&&!this.beat&&this.coy<=0&&!this.offer?.branch)return null;
    return this.pick(wx,wz,K,this.bough||this.target&&this.beat?.kind==='catch'&&this.target||null,loose?T.wide:T.tight,true);
  }
  heading(x,z){
    const at=this.gaze(),i=Math.hypot(x,z);
    if(i<.2)return at;
    if(!at)return {x:x/i,y:0,z:z/i};
    const flat=Math.hypot(at.x,at.z)||1,same=(x*at.x+z*at.z)/(flat*i),tilt=same>.3?at.y:0,k=Math.sqrt(1-tilt*tilt)/i;
    return {x:x*k,y:tilt,z:z*k};
  }
  pick(x,z,K,from,wide,show=false){
    const at=this.heading(x,z);
    if(!at)return null;
    const s=this.lookBranch(K.top*1.3,wide,from,show,at);
    if(s&&!s.no||!from&&!this.nest)return s;
    return this.lookBranch(K.top*1.3,T.auto,from,false,at,true)||s;
  }
  onward(s,from){
    const {p}=this,x=p.x+s.x*s.l,z=p.z+s.z*s.l,y=p.y+s.dy-R;
    for(const c of branches){
      if(c===s.c||c===from)continue;
      const dx=c.mx-x,dz=c.mz-z,l=Math.hypot(dx,dz),dy=(c.a[1]+c.b[1])/2-y;
      if(l>1.6&&l<T.far&&dy<1.4&&dy>-3&&dx*s.x+dz*s.z>l*.6)return true;
    }
    return false;
  }
  slap(c,x,z,K){
    const {p,v}=this,i=Math.hypot(x,z);
    this.spot={x:p.x,y:p.y-R-c.r,z:p.z};
    const s=this.pick(x,z,K,c,T.wide);
    if(!s||s.no)return false;
    const l=Math.hypot(v.x,v.z)||1,o=touch(c,p.x+v.x/l*.12,p.y,p.z+v.z/l*.12,{});
    this.skip=c.i;this.skipT=.45;
    this.hand=this.branchHand=this.hand>0?-1:1;
    Object.assign(this.h,{x:o.qx,y:o.qy+c.r,z:o.qz});this.n.x=0;this.n.y=1;this.n.z=0;
    this.contact={...this.h,surface:'bark',hand:this.hand,second:null,until:this.time+.16};
    this.lastBough=c;this.boughT=this.time;this.bough=this.offer=null;
    this.buf=this.coy=this.grab=0;this.stam=STAM;this.gain(.06);
    this.mode='air';this.lock=.08;
    this.guide=this.mark=null;
    this.shove={s,at:this.time,x:v.x,y:Math.max(v.y,-4),z:v.z,tx:p.x+s.x*s.l,ty:p.y+s.dy,tz:p.z+s.z*s.l};
    v.y=this.shove.y;this.evs.push('slap');
    return i>0;
  }
  dodge(c,x,z,K){
    const kind=this.want.kind,view=this.viewYaw??this.yaw??0,fx=Math.sin(view),fz=Math.cos(view),{p}=this;
    const i=Math.hypot(x,z),ax=i>.1?x/i:fx,az=i>.1?z/i:fz;
    if(kind==='fake'){
      this.want=null;this.rest=.9;this.mode='ground';this.beat=this.guide=this.mark=this.offer=null;
      const o=touch(c,p.x,p.y,p.z,{});
      Object.assign(this.h,{x:o.qx,y:o.qy+c.r,z:o.qz});
      this.feint={kind:'branch',at:this.time,x:ax,z:az,c,from:{x:o.qx,y:o.qy+c.r+R,z:o.qz}};
      this.v.x=this.v.y=this.v.z=0;this.evs.push('juke');
      return true;
    }
    const way=kind==='left'?[fz,-fx]:kind==='right'?[-fz,fx]:kind==='back'?[-ax,-az]:null;
    if(!way||!this.slap(c,way[0],way[1],K))return false;
    this.want=null;this.rest=.6;this.calmT=this.time+this.shove.s.time+.5;this.evs.push('juke');
    return true;
  }
  feinting(x,z,K){
    const {p,v,n,feint:f}=this,t=this.time-f.at,i=Math.hypot(x,z);
    if(f.kind==='branch'){
      const k=t/T.lunge;
      if(k<1){
        const go=T.lungeOut*Math.PI/2/T.lunge*Math.cos(Math.PI/2*k);
        v.x=f.x*go;v.z=f.z*go;v.y=-.5*Math.sin(2*Math.PI*k);
        return;
      }
      this.feint=null;
      const side=this.lastSide=-(this.lastSide||1),turned=i>.1&&(x*f.x+z*f.z)/i<.5;
      const ways=[[-f.x,-f.z],[f.z*side,-f.x*side],[-f.z*side,f.x*side]];
      if(turned)ways.unshift([x,z]);
      for(const [a,b] of ways)if(this.slap(f.c,a,b,K)){this.calmT=this.time+this.shove.s.time+.5;return}
      const {c}=f,ex=c.b[0]-c.a[0],ey=c.b[1]-c.a[1],ez=c.b[2]-c.a[2],l=Math.hypot(ex,ez)||1,way=ex*f.x+ez*f.z>0?-1:1;
      const at=((f.from.x-c.a[0])*ex+(f.from.z-c.a[2])*ez)/(l*l),to=Math.max(.1,Math.min(.92,at+way*1.1/l));
      const dx=c.a[0]+ex*to-p.x,dz=c.a[2]+ez*to-p.z,far=Math.hypot(dx,dz)||.01,dy=c.a[1]+ey*to+c.r+R+.04-p.y,time=.42;
      this.calmT=this.time+time+.4;this.mode='air';this.coy=0;
      this.launch({x:dx/far,z:dz/far,l:far,go:far/time,up:dy/time+G*time/2,time,seen:true,firm:true});
      this.fire(EV.jump);
      return;
    }
    const wall=this.wall,drop=f.kind==='drop',k=t/(drop?T.dropTime:T.popTime);
    const o=wall&&touch(wall,p.x,p.y,p.z,{});
    if(!o||Math.abs(o.y)>.6||o.d>1.7||p.y-ground(p.x,p.z)<R+.08){this.feint=null;this.beat=null;this.mode='air';return}
    if(k<1){
      const out=drop?.16:T.popOut,span=drop?T.dropTime:T.popTime,want=f.d+out*Math.sin(Math.PI*k),go=(want-o.d)*24;
      const side=drop?0:.9*Math.sin(2*Math.PI*k)*f.side;
      v.x=n.x*go-n.z*side;v.z=n.z*go+n.x*side;
      v.y=drop?-T.dropSpeed*Math.sin(Math.PI*Math.min(1,k*1.15)):1.2*Math.cos(Math.PI*k);
      return;
    }
    this.feint=null;this.set(o);this.misses=0;
    this.schedule('wall',0,true);
    Object.assign(this.h,{x:o.qx,y:p.y+T.plant,z:o.qz});
    v.x=v.y=v.z=0;
  }
  trick(){
    const kind=this.want?.kind;
    if(kind!=='fake'&&kind!=='back'||this.rest>0||this.beat?.zig)return false;
    const {p}=this,o=this.wall&&touch(this.wall,p.x,p.y,p.z,{});
    if(!o)return false;
    this.want=null;this.rest=.8;this.buf=0;this.two=false;this.opposite=this.contact=this.second=null;
    this.beat=null;this.mode='climb';this.hugging=false;this.streak=0;
    this.feint={kind:kind==='fake'?'wall':'drop',at:this.time,d:Math.max(SIDE,Math.min(.8,o.d)),side:this.hand||1};
    this.evs.push('juke');
    return true;
  }
  shoving(){
    const {p,v,shove:q}=this,k=Math.min(1,(this.time-q.at)/T.press),e=k*k*(3-2*k),{s}=q;
    if(k<1){
      v.x=q.x+(s.x*s.go-q.x)*e;v.z=q.z+(s.z*s.go-q.z)*e;v.y=q.y+(s.up*.85-q.y)*e;
      return;
    }
    this.shove=null;
    const dx=q.tx-p.x,dz=q.tz-p.z,l=Math.hypot(dx,dz)||1,dy=q.ty-p.y;
    this.launch({...s,x:dx/l,z:dz/l,l,dy,go:l/s.time,up:dy/s.time+G*s.time/2});
    this.fire(EV.fling);
  }
  lookBranch(fast,wide,from,show=false,at=this.gaze(),auto=false){
    if(!at)return null;
    const {p}=this,yaw=Math.atan2(at.x,at.z),tilt=Math.asin(at.y),list=[],most=show?T.shown:T.far;
    let beyond=null;
    for(const c of branches){
      if(c===from||Math.hypot(c.mx-p.x,c.mz-p.z)>most+c.half)continue;
      for(const t of [.2,.35,.5,.65,.8,.92]){
        const x=c.a[0]+(c.b[0]-c.a[0])*t,y=c.a[1]+(c.b[1]-c.a[1])*t,z=c.a[2]+(c.b[2]-c.a[2])*t;
        const dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz),dy=y+c.r+R+.06-p.y;
        if(l<1.3||l>most)continue;
        const off=Math.abs(Math.atan2(Math.sin(Math.atan2(dx,dz)-yaw),Math.cos(Math.atan2(dx,dz)-yaw))),up=Math.abs(Math.atan2(y-p.y-.56,l)-tilt);
        if(off>wide||up>(auto?T.reachUp:T.steep))continue;
        const cost=off+up*(auto?.3:.6)+l*.012;
        if(l>T.far||dy>T.highest||dy<T.lowest){
          if(show&&off<.16&&up<.22&&(!beyond||cost<beyond.cost))beyond={px:x,py:y+c.r,pz:z,cost,no:true};
          continue;
        }
        list.push({c,seen:true,x:dx/l,z:dz/l,l,dy,px:x,py:y+c.r,pz:z,cost});
      }
    }
    if(auto)for(const s of list)s.cost+=(Math.abs(s.l-3.4)>1.4?.12:0)+Math.max(0,-s.dy-.3)*.14;
    list.sort((a,b)=>a.cost-b.cost);
    if(auto){
      const best=new Map();
      for(const s of list)if(!best.has(s.c)&&best.size<8){best.set(s.c,s);if(!this.onward(s,from))s.cost+=.3}
      list.sort((a,b)=>a.cost-b.cost);
    }
    for(const s of list.slice(0,auto?16:10)){
      const arc=this.lob(s,fast,T.highest);
      if(arc)return {...s,...arc};
    }
    return beyond;
  }
  lob(s,fast,high){
    const {p}=this;
    for(let apex=Math.max(s.seen?.5:.7,s.dy+(s.seen?.3:.4));apex<=high+.7;apex+=.3){
      const up=Math.sqrt(2*G*apex),time=up/G+Math.sqrt(2*(apex-s.dy)/G),go=s.l/time;
      if(go>fast)continue;
      let open=true;
      const parts=s.seen?Math.ceil(s.l/.4):8;
      for(let i=1;i<parts-1&&open;i++){
        const t=time*i/parts;
        open=clear(p.x+s.x*go*t,p.y+up*t-G*t*t/2,p.z+s.z*go*t,s.seen&&i>1?SIDE+.03:.33,true);
      }
      if(open&&s.seen)open=this.free(s,go,up,time);
      if(open)return {go,up,time};
    }
    return null;
  }
  free(s,go,up,time){
    const {p}=this,from=up/G;
    for(const c of branches){
      if(c===s.c||c===this.bough||c===this.target||Math.hypot(c.mx-p.x,c.mz-p.z)>s.l+c.half+R)continue;
      for(let t=from;t<time-.03;t+=.035){
        const o=touch(c,p.x+s.x*go*t,p.y+up*t-G*t*t/2,p.z+s.z*go*t,probe);
        if(o.d<R+.02)return false;
      }
    }
    return true;
  }
  launch(s){
    const {p}=this;
    this.v.x=s.x*s.go;this.v.z=s.z*s.go;this.v.y=s.up+G/240;
    this.guide={x:s.x,z:s.z,tx:p.x+s.x*s.l,tz:p.z+s.z*s.l,at:this.time+s.time,end:this.time+s.time+.16,seen:s.seen,firm:s.firm};
    this.mark=null;
    return true;
  }
  fly(gx,gz,fast,cone,high,from,K,wide=T.wide){
    const at=this.gaze();
    if(at){
      const s=this.pick(gx,gz,K,from,wide);
      if(s&&!s.no)return this.launch(s);
    }
    return this.aimBranch(gx,gz,fast,cone,high,from);
  }
  aimBranch(gx,gz,fast,cone,high,from){
    const {p}=this,g=Math.hypot(gx,gz);
    if(g<.2)return false;
    gx/=g;gz/=g;
    const list=[],spot=from?this.spot:null;
    for(const c of branches){
      if(c===from||Math.hypot(c.mx-p.x,c.mz-p.z)>T.far+c.half)continue;
      for(const t of [.3,.45,.6,.75,.88]){
        const x=c.a[0]+(c.b[0]-c.a[0])*t,y=c.a[1]+(c.b[1]-c.a[1])*t,z=c.a[2]+(c.b[2]-c.a[2])*t;
        const dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz),dy=y+c.r+R+.06-p.y;
        if(l<1.4||l>T.far||dy>high||dy<T.lowest)continue;
        const cos=(dx*gx+dz*gz)/l;
        if(cos<cone||spot&&Math.hypot(x-spot.x,y-spot.y,z-spot.z)<1.3)continue;
        list.push({x:dx/l,z:dz/l,l,dy,cost:l*(1+5*(1-cos))+Math.abs(dy)*.35});
      }
    }
    list.sort((a,b)=>a.cost-b.cost);
    for(const s of list.slice(0,6)){
      const arc=this.lob(s,fast,high);
      if(arc)return this.launch({...s,...arc});
    }
    return false;
  }
  hop(K,x=0,z=0,from=null) {
    this.grab=0;
    if(from?.kind==='branch'){this.skip=from.i;this.skipT=.45}
    if(from?.kind==='branch')this.spot={x:this.p.x,y:this.p.y-R-from.r,z:this.p.z};
    const on=from?.kind==='branch'||!!this.nest;
    this.nest=this.keep=null;
    if(on||x||z?this.fly(x,z,K.top*1.3,on?.72:.9,T.highest,from?.kind==='branch'?from:null,K,on?T.wide:T.tight):false){
      this.buf=this.coy=0;this.mode='air';this.fire(EV.jump);return;
    }
    this.v.y = K.jump; this.buf = 0; this.coy = 0; this.mode = 'air'; this.fire(EV.jump); }
  schedule(kind,duration,first=false,base=this.time) {
    this.beat={kind,at:base+duration,duration,first};
    this.two=!!this.opposite && kind==='wall';
    if(kind==='catch')this.hugging=false;
    this.mode=kind==='catch'?'air':this.hugging?'pinch':'climb';
  }
  branch(wx,wz,K){
    const {p,v}=this,speed=Math.hypot(v.x,v.z),i=Math.hypot(wx,wz);
    const gx=i>.2?wx/i:speed>1?v.x/speed:0,gz=i>.2?wz/i:speed>1?v.z/speed:0;
    let best=Infinity,bar,point;
    for(const c of branches){
      if(this.skipT>0&&(c.i===this.skip||c.sensor&&this.skipT>.28)||Math.hypot(c.mx-p.x,c.mz-p.z)>c.half+T.arm+c.r)continue;
      const o=touch(c,p.x,p.y+.3,p.z,{});
      if(o.d>T.arm||o.qy<p.y-1.15||o.qy>p.y-T.under)continue;
      const l=Math.hypot(o.qx-p.x,o.qz-p.z),ahead=l>.3?((o.qx-p.x)*gx+(o.qz-p.z)*gz)/l:1;
      if(ahead<-.1&&o.d>.9)continue;
      const cost=o.d-ahead*.5;
      if(cost<best){best=cost;bar=c;point=o}
    }
    if(!bar)return false;
    const tap=this.press!=null||this.grab>0;
    if(!tap){
      this.offer={x:point.qx,y:point.qy,z:point.qz,branch:true};
      if(!this.holding||this.guide||i<.2||point.d>T.close)return false;
      const keep=[v.x,v.y,v.z,this.spot];
      this.spot={x:point.qx,y:point.qy,z:point.qz};
      const next=this.fly(wx,wz,K.top*1.3,.6,T.highest,bar,K);
      [v.x,v.y,v.z,this.spot]=keep;this.guide=null;
      if(!next)return false;
    }
    this.guide=null;this.offer=null;
    this.set(point);this.target=bar;this.grab=this.buf=0;
    this.schedule('catch',T.reach);
    this.beat.input={at:this.time,x:wx,z:wz};
    this.beat.grade=tap&&point.d<=T.close?'Perfect':'Good';
    const pull=Math.max(0,point.d-.9)/T.reach;
    v.x=v.x*.7-point.x*pull;v.y=v.y*.5-point.y*pull;v.z=v.z*.7-point.z*pull;
    return true;
  }
  carryOn(){
    const {p,n}=this;
    let best=R+.5,next=null;
    for(const c of around(p.x,p.z,p.y)){
      if(c===this.wall||c.t==='tri'||c.sensor||c.kind==='branch'||c.kind==='pad')continue;
      const q=touch(c,p.x,p.y,p.z,{});
      if(q.d<best&&Math.abs(q.y)<T.ledge&&q.x*n.x+q.z*n.z>.7){best=q.d;next=q;next.c=c}
    }
    return next;
  }
  peak(){
    const {p,n}=this,l=Math.hypot(n.x,n.z)||1,top=summit(p.x-n.x/l*.5,p.y+.5,p.z-n.z/l*.5);
    if(!top)return null;
    const dx=top.x-p.x,dz=top.z-p.z,far=Math.hypot(dx,dz)||.01,dy=top.y+R+.03-p.y,apex=Math.max(dy,0)+.3;
    if(far>1.8||dy>1.6||!clear(top.x,top.y+R+.08,top.z,R-.05,true))return null;
    const up=Math.sqrt(2*G*apex),time=up/G+Math.sqrt(2*(apex-dy)/G);
    return {x:dx/far,z:dz/far,l:far,go:far/time,up,time,seen:true,firm:true};
  }
  vault(x,z,K){
    const {v,n}=this,l=Math.hypot(n.x,n.z)||1,top=this.peak();
    this.mode='air';this.beat=this.contact=this.second=this.opposite=null;
    this.two=false;this.lock=.25;this.steer=.18;this.buf=this.coy=0;
    if(top){this.launch(top);this.fire(EV.vault);return}
    v.x=-n.x/l*T.vaultOut+x*K.run*.25;v.z=-n.z/l*T.vaultOut+z*K.run*.25;v.y=T.vaultUp;
    this.fire(EV.vault);
  }
  drop(){
    this.mode='air';this.beat=this.bar=null;this.lock=T.cooldown;
    this.v.y=-2;this.streak=this.chain=this.buf=this.coy=0;
  }
  regrab(){
    const {p,n}=this;
    let best=1.15,at=null;
    for(const c of around(p.x,p.z,p.y)){
      if(c.sensor||c.kind==='branch'||c.kind==='pad'||!near(c,p.x,p.y,p.z,best))continue;
      const q=touch(c,p.x,p.y,p.z,{});
      if(q.d>=best||Math.abs(q.y)>.45||q.x*n.x+q.z*n.z<.15||c.t==='tri'&&(Math.abs(c.n.y)>.5||Math.abs(q.x*c.n.x+q.z*c.n.z)<.6))continue;
      best=q.d;at=q;at.c=c;
    }
    return at;
  }
  blendIn(o,dt){
    const {n}=this,a=1-Math.exp(-T.turnIn*dt);
    let x=n.x+(o.x-n.x)*a,z=n.z+(o.z-n.z)*a;
    const flat=Math.hypot(x,z);
    if(n.x*o.x+n.z*o.z<-.2||flat<.2)return this.set(o);
    const y=n.y+(o.y-n.y)*a,l=Math.hypot(x,y,z);
    n.x=x/l;n.y=y/l;n.z=z/l;
    this.h.x=o.qx;this.h.y=o.qy;this.h.z=o.qz;
  }
  faceAcross(nx,nz,dist){
    const p=this.p;
    let best=null;
    for(const [u,w] of [[0,0],[.5,0],[1.4,0],[2.3,0],[0,1],[0,-1]])for(const c of around(p.x+nx*u-nz*w,p.z+nz*u+nx*w,p.y)){
      if(c.t!=='tri'||!near(c,p.x,p.y,p.z,T.gap-dist)||Math.abs(c.n.y)>.45||nx*c.n.x+nz*c.n.z>.92||nx*c.n.x+nz*c.n.z<-1.01)continue;
      const q=touch(c,p.x,p.y,p.z,{}),dot=q.x*nx+q.z*nz;
      if(q.d+dist>T.gap||q.d+dist<2*R-.05||!this.across(dot,q.d)||Math.abs(q.y)>.3||Math.abs(q.x*c.n.x+q.z*c.n.z)<.8)continue;
      if(!best||q.d<best.d){best=q;best.c=c}
    }
    return best;
  }
  hug(o){
    const {p,n}=this,c=this.wall,y=p.y+T.plant,l=Math.hypot(n.x,n.z)||1,nx=n.x/l,nz=n.z/l;
    if(!o||!c)return null;
    if(c.t==='c'){
      if(c.r>T.hug||c.r<.2||Math.abs(c.b[1]-c.a[1])<Math.hypot(c.b[0]-c.a[0],c.b[2]-c.a[2]))return null;
      const k=c.r,cx=o.qx,cz=o.qz,side=s=>({x:cx+(nx*.35-nz*s*.937)*k,y,z:cz+(nz*.35+nx*s*.937)*k});
      return {left:side(1),right:side(-1)};
    }
    if(c.t==='b')return null;
    const find=s=>{
      let best=.62,at=null;
      const tx=-nz*s,tz=nx*s,px=p.x-nx*(o.d+.3)+tx*(T.hug+.1),pz=p.z-nz*(o.d+.3)+tz*(T.hug+.1);
      for(const f of around(px,pz,y)){
        if(f.t!=='tri'||!near(f,px,y,pz,best)||Math.abs(f.n.y)>.5)continue;
        const q=touch(f,px,y,pz,{});
        if(q.d<best&&q.x*tx+q.z*tz>.75&&Math.abs(q.x*f.n.x+q.z*f.n.z)>.8){best=q.d;at={x:q.qx,y,z:q.qz}}
      }
      return at;
    };
    const left=find(1),right=left&&find(-1);
    return right?{left,right}:null;
  }
  alongWall(x,z){
    const {n}=this,i=Math.hypot(x,z),yaw=this.viewYaw;
    if(!this.duo||this.two||i<.1||!Number.isFinite(yaw)||(x*n.x+z*n.z)/i>.5)return null;
    const l=Math.hypot(n.x,n.z)||1,nx=n.x/l,nz=n.z/l,lat=(z*nx-x*nz)/i,look=Math.cos(yaw)*nx-Math.sin(yaw)*nz;
    const way=Math.abs(lat)>.6?Math.sign(lat):Math.abs(look)>.5?Math.sign(look):0;
    return way?{x:-nz*way*.96-nx*.28,z:nx*way*.96-nz*.28}:null;
  }
  rhythm(dt,x,z,K){
    const lane=this.beat.kind==='wall'?this.alongWall(x,z):null;
    if(lane){x=lane.x;z=lane.z}
    const {beat:b,time:t,p,v,h,n}=this, left=b.at-t, wall=b.kind==='wall';
    if(wall&&this.want&&this.trick())return this.feinting(x,z,K);
    if(wall){
      let o=this.wall?touch(this.wall,p.x,p.y,p.z,{}):null;
      if(this.wall?.t==='tri'){
        let best=Infinity;
        for(const c of around(p.x-n.x*o.d,p.z-n.z*o.d,p.y)){
          if(c.t!=='tri'||!near(c,p.x,p.y,p.z,this.two?T.gap:1.3)||Math.abs(c.n.y)>.54)continue;
          const q=touch(c,p.x,p.y,p.z,{});
          if(q.d<best && Math.abs(c.n.x*n.x+c.n.z*n.z)>.65 && q.x*n.x+q.z*n.z>.76 && Math.abs(q.y)<.56){
            best=q.d;this.wall=c;o=q;
          }
        }
      }
      if(o && o.y>T.ledge && this.wall.t!=='tri'){
        const next=this.carryOn();
        if(next){this.wall=next.c;o=next}
      }
      const tilt=this.wall?.t==='tri'?this.wall.n.y*Math.sign(this.wall.n.x*n.x+this.wall.n.z*n.z):0;
      if(o && o.y-tilt>T.ledge && b.rise>0 && !b.zig && (x*n.x+z*n.z<(this.two?-.32:.32)||!this.two&&this.holding&&this.peak()))return this.vault(x,z,K);
      if((!o||Math.abs(o.y)>.65||o.d>(this.two?T.gap:1.3))&&!b.zig){
        const again=this.regrab();
        if(again){this.wall=again.c;o=again}
      }
      if(o && (Math.abs(o.y)>.65 || o.d>(this.two?T.gap:1.3))){
        this.streak=0;this.beat=null;this.mode='air';this.lock=.18;this.contact=this.second=null;return;
      }
      if(o){if(b.zig)this.set(o);else this.blendIn(o,dt)}
      this.slick=!!(this.wall?.slippery || this.wall?.cliff&&p.y>=T.slickHeight&&Math.hypot(p.x,p.z)>=T.slickRadius);
      if(this.opposite?.t==='tri')this.opposite=this.faceAcross(n.x,n.z,o.d)?.c||null;
      const q=this.opposite && touch(this.opposite,p.x,p.y,p.z,{});
      if(q && (Math.abs(q.y)>.6 || q.d+o?.d>T.gap))this.opposite=null;
      this.two=!!this.opposite;
      if(q&&this.two)this.far={x:q.x,z:q.z};
      if(this.two)this.gap=q.d+(o?.d??R);
      const lat=z*n.x-x*n.z;
      let arms=!this.two&&!this.lone&&(this.hugging||b.hit||b.first)&&Math.abs(lat)<.75?this.hug(o):null;
      if(arms){this.hugT=t;this.grips=arms}
      else if(this.hugging&&!this.lone&&!this.two&&Math.abs(lat)<.75&&t-this.hugT<.14)arms=this.grips;
      this.hugging=!!arms;this.mode=arms?'pinch':'climb';
      const beside=this.side=arms||this.two||this.duo?0:wallSide(n,this.viewYaw,this.side);
      if(this.lone&&!beside&&!this.two&&b.first&&!b.hit&&Number.isFinite(this.viewYaw)){
        const lean=n.z*Math.sin(this.viewYaw)-n.x*Math.cos(this.viewYaw);
        if(Math.abs(lean)>.12)this.hand=Math.sign(lean);
      }
      if(beside&&!b.hit)this.hand=beside;
      const d=o?.d??R, mid=beside?R+T.room:R;
      const lateral=z*n.x-x*n.z;
      const u=b.duration?Math.max(0,Math.min(1,1-left/b.duration)):0;
      const stroke=(1-u)*(1.7+.9*u),pull=G*(arms?T.float:1);
      const single=!b.lucio&&!b.zig&&!arms&&b.rise>0;
      const sway=single&&!beside?this.hand*.24*stroke/b.duration:0;
      const recoil=single?T.bob*Math.sin(Math.PI*u):0;
      const normal=b.zig?(mid-d)/Math.max(dt,left):(mid+recoil-d)*16;
      const turn=b.lucio?lateral:Math.sign(lateral)*Math.max(0,Math.abs(lateral)-T.dead)/(1-T.dead);
      const side=turn*K.run*(b.lucio?.94-.62*b.lift:beside?.4:.52)+sway;
      v.x=n.x*normal-n.z*side;v.z=n.z*normal+n.x*side;
      v.y=left<=0?0:b.rise>0?b.rise/b.duration+pull*(left-b.duration/2):(b.rise||0)*stroke/b.duration;
      if(this.slick)v.y-=T.slickDrag;
      const lid=this.lid;
      if(lid&&t-lid.at<.05&&v.y>0){
        const flat=Math.hypot(lid.x,lid.z)||1,go=Math.min(4.5,-v.y*lid.y/flat);
        const into=v.x*lid.x/flat+v.z*lid.z/flat;
        if(into<go){v.x+=lid.x/flat*(go-into);v.z+=lid.z/flat*(go-into)}
      }
      const along=beside?0:b.lucio?Math.sign(lateral)*.46:this.hand*.30;
      Object.assign(h,{x:p.x-n.x*d-n.z*along,y:p.y+T.plant,z:p.z-n.z*d+n.x*along});
      this.second=null;
      if(arms){Object.assign(h,arms.right);this.second=arms.left}
    }else if(b.kind==='catch'){
      if(b.hit){
        const hold=Math.exp(-7*dt);
        v.x*=hold;v.z*=hold;v.y=(v.y-G*.25*dt)*hold;
      }else v.y-=G*dt;
      if(left<=0&&!b.hit){
        if(Math.hypot(p.x-h.x,p.y-h.y,p.z-h.z)>1.9){this.beat=null;this.buf=0;return}
        this.hand=this.branchHand*=-1;
      }
    }
    if(left<=1e-8&&!b.hit){
      b.hit=true;this.evs.push('slap');
      this.contact={...h,surface:wall?this.wall?.surface||'wood':'bark',hand:this.hand,second:this.mode==='pinch'?this.second:null,until:t+.065};
      if(b.kind==='catch')this.contact.hand=this.branchHand;
    }
    if(this.press!=null&&!b.input){
      const e=(this.press-b.at)/(wall&&this.slick?T.slickWindow:1);
      if(e>=0||grade(e,wall&&this.hugging,this.easy)!=='Slip')b.input={at:this.press,x,z};
    }
    if(wall&&this.holding&&b.hit&&!b.input)b.input={at:b.at,x,z,auto:true};
    if(wall&&!b.input&&!this.holding){
      const face=x*n.x+z*n.z,other=this.two&&this.far?x*this.far.x+z*this.far.z:1;
      const free=face>.3&&other>-.3||this.misses>0&&(x||z)&&face>-.35&&other>-.35;
      this.offWall=free?this.offWall+dt:0;
      if(this.offWall>T.peel)return this.letGo(x,z,K);
    }else this.offWall=0;
    const input=b.input, facing=(input?.x??x)*n.x+(input?.z??z)*n.z, leave=wall && facing>(b.lucio?T.offLucio:T.off);
    const away=leave&&!(input?.auto&&b.hit&&!this.slick&&!this.two&&[1.2,2.6].some(up=>summit(p.x-n.x*.6,p.y+up,p.z-n.z*.6)));
    const pinch=wall&&this.hugging&&!away;
    const slick=wall&&this.slick;
    const off=(input?.at??t)-b.at;
    const result=!wall?b.grade:input?.auto?'Good':grade(off/(slick?T.slickWindow:1),pinch,this.easy,b.first&&!slick);
    if(result==='Slip'&&(input||left<0))return this.fail(pinch);
    if(!input||!b.hit)return;
    const perfect=result==='Perfect',power=perfect?T.strong:1;
    this.feedback(result);
    if(slick){this.result.label='Slip slap • '+result;this.evs.push('slide')}
    this.misses=0;this.streak=perfect?this.streak+1:0;
    if(!wall){
      const l=Math.hypot(v.x,v.z)||1,steer=Math.hypot(input.x,input.z)>.2;
      const gx=steer?input.x:v.x/l,gz=steer?input.z:v.z/l;
      const go=K.run*power*(1+this.swings*T.flow);
      const lift=Math.max(1.1,Math.min(2,h.y-p.y+R+this.target.r+.4));
      this.swings=Math.min(T.maxChain,this.swings+1);
      this.gain(perfect?.15:.08);
      this.release();this.mode='air';this.beat=null;this.lock=.08;this.steer=.14;
      this.spot={...h};
      if(this.fly(gx,gz,K.top*(perfect?1.4:1.3),steer?.6:.8,T.highest,this.target,K)){this.fire(EV.fling);return}
      v.x=gx*go;v.z=gz*go;v.y=Math.sqrt(2*G*lift)*(perfect?1.07:1);this.fire(EV.fling);
      return;
    }
    if(!this.side&&!this.lone||this.two)this.hand*=-1;
    if(this.two&&!this.far)this.far=this.n;
    const zig=this.two&&facing>-.6&&(!away||input.x*this.far.x+input.z*this.far.z<-.3);
    if(away&&!zig){
      return this.spring(n.x,n.z,input.x,input.z,K,perfect);
    }
    if(zig){
      this.chain=Math.min(T.maxChain,this.chain+1);this.chainT=1.4;
      [this.wall,this.opposite]=[this.opposite,this.wall];this.fire(EV.bounce);
    }else if(!perfect)this.chain=0;
    this.tired=perfect||zig||pinch?Math.max(0,this.tired-1):this.tired+1;
    const speed=1+this.chain*T.boost;
    const factor=this.two?1+T.variance*Math.max(-1,Math.min(1,(this.gap-2.1)*.8+this.angle)):1;
    const lucio=!this.two&&Math.abs(input.z*n.x-input.x*n.z)>.6;
    const duration=Math.max(zig?T.zigMin:T.min,((zig?T.zig:pinch?T.pinch:slick?T.slipBeat:lucio?T.min:T.beat)-Math.floor(this.streak/T.streak)*T.faster)*factor/speed);
    this.schedule('wall',duration,false,b.first?t:b.at);
    this.mode=pinch?'pinch':'climb';
    this.beat.anchor=this.contact;
    this.beat.zig=zig;
    this.beat.lucio=lucio;
    const lift=this.beat.lift=lucio&&Number.isFinite(this.viewPitch)?Math.max(0,Math.min(1,(.32-this.viewPitch)/.5)):0;
    this.beat.rise=(lucio?K.climb*(Number.isFinite(this.viewPitch)?T.min*(.55+.2*lift):.24):zig?T.zigUp*K.pinch/FREE.pinch:pinch?K.pinch*T.pinch*.727:K.climb*T.beat*.74)*(zig?perfect?T.push:1:power)*speed;
    if(!zig&&!pinch)this.beat.rise*=Math.max(T.weakest,1-this.tired*T.tire);
    if(slick)this.beat.rise*=T.slipPush;
    this.beat.duration=this.beat.at-t;
    if(pinch&&this.chain)this.chainT=1.4;
    if(zig){
      const o=touch(this.wall,p.x,p.y,p.z,{});
      this.set(o);v.x=-n.x*(o.d-R)/this.beat.duration;v.z=-n.z*(o.d-R)/this.beat.duration;
    }
  }
  feedback(label){
    this.result={label,until:this.time+.32,point:{...this.h}};this.evs.push(label);
  }
  release(){
    this.skip=this.target.i;this.skipT=.45;
  }
  fail(pinch){
    this.feedback('Slip');this.streak=this.chain=0;this.gain(-.3);
    if(this.beat.kind==='wall'&&++this.misses<T.misses){this.schedule('wall',pinch?T.pinch:T.beat);this.beat.rise=-T.slide;return;}
    if(this.beat.kind!=='wall')this.release();
    this.drop();
  }
  solve() {
    const { p, v } = this, o = probe;
    for (let it = 0; it < 4; it++) {
      let hit = false;
      const parts=2;
      for(let part=0;part<parts;part++){
        const dy=part?.38:0,wide=part?.235:R;
        for(const c of around(p.x,p.z,p.y)){
          if(c.sensor||!near(c,p.x,p.y+dy,p.z,wide)||this.skipT>.12&&c.i===this.skip||this.beat?.input&&this.beat.kind==='catch'&&c===this.target)continue;
          touch(c,p.x,p.y+dy,p.z,o);
          const r=part?wide:girth(o.y);
          if(o.d>=r||c.kind==='branch'&&(this.beat?.kind==='wall'||v.y>.3&&o.y<.6))continue;
          const k=r-o.d+.0001;
          p.x+=o.x*k;p.y+=o.y*k;p.z+=o.z*k;
          const d=v.x*o.x+v.y*o.y+v.z*o.z;
          if(o.y<-.08&&o.y>-.9&&this.beat?.kind==='wall')this.lid={x:o.x,y:o.y,z:o.z,at:this.time};
          if(d<0){v.x-=o.x*d;v.y-=o.y*d;v.z-=o.z*d}
          hit=true;
        }
      }
      if (!hit) break;
    }
    const g = ground(p.x, p.z) + R; if (p.y < g) { p.y = g; if (v.y < 0) v.y = 0; } 
    const d = Math.hypot(p.x, p.z); if (d > RW - R) { const k = (RW - R) / d, nx = -p.x / d, nz = -p.z / d, i = v.x * nx + v.z * nz; p.x *= k; p.z *= k; if (i < 0) { v.x -= nx * i; v.z -= nz * i; } }
    if (p.y > TOP) { p.y = TOP; if (v.y > 0) v.y = 0; }
  }
}
