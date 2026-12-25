let ac, out; export let quiet = localStorage.getItem('cc-mute') === '1';
export const hush = () => { quiet = !quiet; if(out)out.gain.value=quiet?0:.32;syncForest(); localStorage.setItem('cc-mute', quiet ? '1' : '0'); return quiet; };
export function wake() { if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = quiet?0:0.32; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); }
const files={tagged:'tagged.mp3',everyone:'everyone-tagged.wav',keyboard:'keyboard.ogg',wood:'wood.wav',concrete:'concrete.mp3',snow:'snow.wav',bark:'bark.wav',slide:'slide.wav'};
const clips=new Map();
for(const [id,file] of Object.entries(files)){
  const bytes=fetch('sfx/'+file).then(r=>r.arrayBuffer());
  clips.set(id,{bytes});
}
const forest=new Audio('sfx/forest.wav');
forest.loop=true;forest.volume=.36;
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
export async function sample(id,level=1){
  if(quiet)return;
  const clip=clips.get(id);
  if(!clip)return;
  if(!clip.ready)prepare();
  const buffer=await clip.ready;
  if(!buffer||quiet)return;
  const source=ac.createBufferSource(), gain=ac.createGain();
  source.buffer=buffer;gain.gain.value=level;
  source.connect(gain).connect(out);source.start();
}
