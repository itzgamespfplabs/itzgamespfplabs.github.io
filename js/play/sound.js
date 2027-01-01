let effects=1;
let ac, out; export let quiet = localStorage.getItem('cc-mute') === '1';
export const hush = () => { quiet = !quiet; if(out)out.gain.value=quiet?0:.32*effects;syncForest(); localStorage.setItem('cc-mute', quiet ? '1' : '0'); return quiet; };
export function wake() { if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = quiet?0:0.32*effects; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); }
const files={wee:'wee.mp3',ohNo:'oh-no.mp3',tagged:'tagged.mp3',ankles:'ankles.mp3',bombTick:'bomb-tick.wav',bombFuse:'bomb-fuse.wav',bombPass:'bomb-pass.wav',bombLand:'bomb-land.wav',boom:'boom.mp3',win:'win.wav',disco:'disco.wav',tornado:'tornado.wav',beam:'beam.mp3',meteor:'meteor.mp3',fall:'fall.mp3',teleport:'teleport.mp3',ufo:'ufo.wav',dread:'dread.wav',heart:'heart.mp3',scream:'scream.mp3',laser:'laser.mp3',stomp:'stomp.mp3',whistle:'whistle.mp3',burst:'burst.mp3',roar:'roar.mp3',pew:'pew.mp3',zap:'zap.mp3',reload:'reload.mp3',dry:'dry.mp3',alien:'alien.mp3',jet:'jet.wav',lavaRise:'lavaRise.mp3',lavaOut:'lavaOut.mp3',slam:'ban-hammer.wav',whoosh:'whoosh.wav',poof:'poof.mp3',everyone:'everyone-tagged.wav',keyboard:'keyboard.ogg',wood:'wood.wav',concrete:'concrete.mp3',snow:'snow.wav',bark:'bark.wav',slide:'slide.wav',metal:'metal.wav'};
const clips=new Map();
for(const [id,file] of Object.entries(files)){
  const bytes=fetch('sfx/'+file).then(r=>r.arrayBuffer());
  clips.set(id,{bytes});
}
const forest=new Audio('sfx/forest.wav');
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
  for(const clip of clips.values())clip.ready??=clip.bytes.then(b=>ac.decodeAudioData(b)).catch(()=>null);
}
let pace=1;const loops=new Map();
export function setPace(k){pace=k;for(const l of loops.values())if(l.source)l.source.playbackRate.value=k}
export async function loop(id,on,level=.5){
  let l=loops.get(id);
  if(!on){if(l){loops.delete(id);if(l.source){l.gain.gain.setTargetAtTime(0,ac.currentTime,.25);l.source.stop(ac.currentTime+1.2)}}return}
  if(l){if(l.gain)l.gain.gain.setTargetAtTime(level,ac.currentTime,.06);return}
  if(!ac)return;
  l={};loops.set(id,l);prepare();const buffer=await clips.get(id).ready;if(!buffer||loops.get(id)!==l)return;
  l.source=ac.createBufferSource();l.gain=ac.createGain();l.source.buffer=buffer;l.source.loop=true;l.source.playbackRate.value=pace;l.gain.gain.value=level;l.source.connect(l.gain).connect(out);l.source.start();
}
const ear={x:0,y:0,z:0};
function vector(obj,key,x,y,z){
  const time=ac.currentTime;
  obj[key+'X'].setTargetAtTime(x,time,.012);
  obj[key+'Y'].setTargetAtTime(y,time,.012);
  obj[key+'Z'].setTargetAtTime(z,time,.012);
}
export function listen(camera,p){
  if(!ac)return;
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
  if(!clip.ready)prepare();
  const buffer=await clip.ready;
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
