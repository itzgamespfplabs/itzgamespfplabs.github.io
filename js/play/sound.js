let effects=1;
let ac, out; export let quiet = localStorage.getItem('cc-mute') === '1';
export const hush = () => { quiet = !quiet; if(out)out.gain.value=quiet?0:.32*effects;syncForest(); localStorage.setItem('cc-mute', quiet ? '1' : '0'); return quiet; };
export function wake() { if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = quiet?0:0.32*effects; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); }
const files={wee:'wee.mp3',ohNo:'oh-no.mp3',tagged:'tagged.mp3',ankles:'ankles.mp3',bombTick:'clock.mp3',bombFuse:'bomb-fuse.mp3',bombPass:'bomb-pass.mp3',bombLand:'bomb-land.mp3',boom:'boom.mp3',win:'win.mp3',disco:'disco.mp3',tornado:'tornado.mp3',beam:'beam.mp3',wave:'wave.mp3',siren:'siren.mp3',splash:'splash.mp3',sea:'sea.mp3',meteor:'meteor.mp3',fall:'fall.mp3',teleport:'teleport.mp3',ufo:'ufo.mp3',dread:'dread.mp3',heart:'heart.mp3',scream:'scream.mp3',laser:'laser.mp3',stomp:'stomp.mp3',whistle:'whistle.mp3',burst:'burst.mp3',roar:'roar.mp3',pew:'pew.mp3',zap:'zap.mp3',kart:'kart.mp3',ski:'ski.mp3',skid:'skid.mp3',horn:'horn.mp3',cheer:'cheer.mp3',bounce:'bounce.mp3',swish:'swish.mp3',rim:'rim.mp3',squeak:'squeak.mp3',reload:'reload.mp3',dry:'dry.mp3',alien:'alien.mp3',jet:'jet.mp3',lavaRise:'lavaRise.mp3',lavaOut:'lavaOut.mp3',slam:'ban-hammer.mp3',whoosh:'whoosh.mp3',poof:'poof.mp3',everyone:'everyone-tagged.mp3',keyboard:'keyboard.ogg',wood:'wood.mp3',concrete:'concrete.mp3',snow:'snow.mp3',bark:'bark.mp3',slide:'slide.mp3',metal:'metal.mp3'};
const clips=new Map();
const later=new Set('bounce swish rim squeak kart ski skid horn cheer boom disco tornado beam wave siren splash sea meteor fall teleport ufo dread heart scream laser stomp whistle burst roar pew zap alien reload dry jet lavaRise lavaOut slam whoosh poof bombFuse bombPass bombLand'.split(' ')),span={"dread":14.0,"tornado":10.5,"ufo":9.0,"sea":8.3,"disco":8.1356,"jet":2.31184,"kart":2.0,"ski":5.5};
const pull=id=>{const c=clips.get(id);if(c)c.bytes??=fetch('sfx/'+files[id]).then(r=>r.arrayBuffer());return c};
for(const id of Object.keys(files)){clips.set(id,{});if(!later.has(id))pull(id)}
const ready=id=>{const c=pull(id);if(!c)return null;if(!ac)wake();return c.ready??=c.bytes.then(b=>ac.decodeAudioData(b)).catch(()=>null)};
export const warm=(...ids)=>{for(const id of ids)if(files[id])ready(id)};
const forest=new Audio();forest.preload='none';forest.src='sfx/forest.mp3';
forest.loop=true;forest.volume=.36;
export function setVolumes(fx,ambient){
  effects=fx/100;
  if(out)out.gain.value=quiet?0:.32*effects;
  forest.volume=.36*ambient/100;
}
let inside=false;
function syncForest(){
  if(inside&&!quiet&&!document.hidden)forest.play().catch(()=>{});
  else forest.pause();
}
export function ambience(on){inside=on;syncForest()}
document.addEventListener('visibilitychange',syncForest);
export function prepare(){
  wake();
  for(const id of clips.keys())if(!later.has(id))ready(id);
}
let pace=1;const loops=new Map();
export function setPace(k){pace=k;for(const l of loops.values())if(l.source)l.source.playbackRate.value=k*(l.rate??1)}
export async function loop(id,on,level=.5,rate=1){
  let l=loops.get(id);
  if(!on){if(l){loops.delete(id);if(l.source){l.gain.gain.setTargetAtTime(0,ac.currentTime,.25);l.source.stop(ac.currentTime+1.2)}}return}
  if(l){if(l.source&&Math.abs(rate-(l.rate??1))>.015){l.rate=rate;l.source.playbackRate.setTargetAtTime(rate*pace,ac.currentTime,.05)}if(l.gain&&Math.abs(level-(l.now??-1))>.012){l.now=level;l.gain.gain.setTargetAtTime(level,ac.currentTime,.06)}return}
  if(!ac)return;
  l={};loops.set(id,l);const buffer=await ready(id);if(!buffer||loops.get(id)!==l)return;
  l.source=ac.createBufferSource();l.gain=ac.createGain();l.source.buffer=buffer;l.source.loop=true;if(span[id]&&buffer.duration>span[id]+.15){l.source.loopStart=.1;l.source.loopEnd=.1+span[id]}l.source.playbackRate.value=pace;l.gain.gain.value=level;l.source.connect(l.gain).connect(out);l.source.start();
}
const ear={x:0,y:0,z:0};
function vector(obj,key,x,y,z){
  const time=ac.currentTime;
  obj[key+'X'].setTargetAtTime(x,time,.012);
  obj[key+'Y'].setTargetAtTime(y,time,.012);
  obj[key+'Z'].setTargetAtTime(z,time,.012);
}
let heard=0;
export function listen(camera,p){
  if(!ac||performance.now()<heard)return;heard=performance.now()+30;
  ear.x=p.x;ear.y=p.y+.3;ear.z=p.z;
  camera.updateMatrixWorld();
  const e=camera.matrixWorld.elements,l=ac.listener;
  if(l.forwardX){
    vector(l,'position',ear.x,ear.y,ear.z);
    vector(l,'forward',-e[8],-e[9],-e[10]);
    vector(l,'up',e[4],e[5],e[6]);
  }else{
    l.setPosition(ear.x,ear.y,ear.z);
    l.setOrientation(-e[8],-e[9],-e[10],e[4],e[5],e[6]);
  }
}
export async function sample(id,level=1,point=null){
  if(quiet)return;
  const pos=point&&[point.x,point.y,point.z];
  if(pos){
    const distance=Math.hypot(pos[0]-ear.x,pos[1]-ear.y,pos[2]-ear.z);
    if(distance>=28)return;
    level*=Math.min(1,(28-distance)/10);
  }
  const clip=clips.get(id);
  if(!clip)return;
  const buffer=await ready(id);
  if(!buffer||quiet)return;
  const source=ac.createBufferSource(), gain=ac.createGain();
  source.buffer=buffer;source.playbackRate.value=pace;gain.gain.value=level;
  source.connect(gain);
  if(pos&&ac.createPanner){
    const pan=ac.createPanner();
    pan.panningModel='HRTF';
    pan.distanceModel='inverse';
    pan.refDistance=2.6;
    pan.maxDistance=28;
    pan.rolloffFactor=1.15;
    if(pan.positionX){
      pan.positionX.value=pos[0];pan.positionY.value=pos[1];pan.positionZ.value=pos[2];
    }else pan.setPosition(...pos);
    gain.connect(pan).connect(out);
    source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect()};
  }else gain.connect(out);
  source.start();
}
