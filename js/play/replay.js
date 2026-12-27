import {reach} from './world.js';
import * as T from '../../lib/three.module.js';
import {Bandit} from './bandit.js';
const $=s=>document.getElementById(s);
const slots=['torso','head',...['L','R'].flatMap(s=>['upper_arm','forearm','hand'].map(k=>k+'.'+s))];
const fingers=['L','R'].flatMap(s=>['f_middle','f_index'].flatMap(n=>['01','02','03'].map(i=>n+'_'+i+'_'+s)).concat('thumb_01_'+s));
const skins=[false,'rock','lava','bomb'];
// 40 signed shorts + 14 packed pairs for finger bends. 10 samples/sec, no pixels.
const stride=54,capacity=100;
let db;
function store(){
  return db??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('pfp-last-replay',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('take');
    req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
  });
}
function clock(ms){
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
}
function track(){
  return {count:0,times:new Uint32Array(capacity),offset:new Uint32Array(capacity+1),data:new Int16Array(capacity*10*stride)};
}
function capture(data,i,id,b){
  const g=b.rig,p=b.root.position;
  data[i++]=id;data[i++]=Math.round(p.x*400);data[i++]=Math.round(p.y*400);data[i++]=Math.round(p.z*400);
  data[i++]=Math.round((b.root.rotation.y%(2*Math.PI))*5000);
  data[i++]=Math.round(g.b.torso.position.y*10000);data[i++]=skins.indexOf(b.tagged);data[i++]=b.out?1:0;
  for(const name of slots){
    const q=g.b[name].quaternion;
    data[i++]=q.x*32767;data[i++]=q.y*32767;data[i++]=q.z*32767;data[i++]=q.w*32767;
  }
  for(const name of fingers){
    const q=g.b[name]?.quaternion;
    data[i++]=q?Math.round(q.x*15)&31|(Math.round(q.y*15)&31)<<5|(Math.round(q.z*15)&31)<<10:0;
  }
}
const q1=new T.Quaternion(),q2=new T.Quaternion();
function finger(q,v){
  const x=(v<<27>>27)/15,y=(v<<22>>27)/15,z=(v<<17>>27)/15;
  return q.set(x,y,z,Math.sqrt(Math.max(0,1-x*x-y*y-z*z))).normalize();
}
function pose(b,a,i,d,j,u){
  const g=b.rig;
  if(!g?.b?.torso)return;
  if(Math.abs(a[i+1]-d[j+1])+Math.abs(a[i+3]-d[j+3])>2000)u=0;
  const lerp=k=>a[i+k]+(d[j+k]-a[i+k])*u;
  b.root.position.set(lerp(1)/400,lerp(2)/400,lerp(3)/400);
  const delta=(d[j+4]-a[i+4])/5000;
  b.root.rotation.y=a[i+4]/5000+Math.atan2(Math.sin(delta),Math.cos(delta))*u;
  g.b.torso.position.y=lerp(5)/10000;b.hot=skins[a[i+6]]||false;b.out=!!a[i+7];
  i+=8;j+=8;
  for(const name of slots){
    q1.fromArray(a,i).normalize();q2.fromArray(d,j).normalize();
    g.b[name].quaternion.slerpQuaternions(q1,q2,u);i+=4;j+=4;
  }
  for(const name of fingers)g.b[name]?.quaternion.slerpQuaternions(finger(q1,a[i++]),finger(q2,d[j++]),u);
}
export function replay({scene,cam,canvas,gl,world,open,close,notify}){
  let take=null,chunk=null,start=0,last=0,dirty=false,enabled=localStorage.getItem('autoReplay')==='on',writing=Promise.resolve();
  let active=false,playing=false,time=0,frames=[],actors=new Map(),keys=new Set(),marks=[],recorder,drag=null;
  const target=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(0,1,0);
  let yaw=0,pitch=.3,dist=4,free=false;
  $('autoReplay').value=enabled?'on':'off';
  $('autoReplay').onchange=()=>{
    enabled=$('autoReplay').value==='on';localStorage.setItem('autoReplay',enabled?'on':'off');
    if(!enabled)finish();
  };
  function flush(){
    if(!take||!dirty)return;
    const meta={...take,players:{...take.players}},index=meta.index;
    const data={count:chunk.count,times:chunk.times.slice(0,chunk.count),offset:chunk.offset.slice(0,chunk.count+1),data:chunk.data.slice(0,chunk.offset[chunk.count])};
    dirty=false;
    writing=writing.then(async()=>{
      const db=await store();
      await new Promise((ok,no)=>{
        const tx=db.transaction('take','readwrite'),s=tx.objectStore('take');
        if(!index)s.clear();
        // Keep only the most recent 180 batches (roughly 30 minutes at 10 Hz).
        if(index>=180)s.delete(index-180);
        s.put(data,index);s.put(meta,'meta');tx.oncomplete=ok;tx.onabort=()=>no(tx.error);
      });
    }).catch(()=>{enabled=false;$('autoReplay').value='off';notify('Replay storage unavailable')});
  }
  function finish(){flush();take=chunk=null}
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  function sample(now,people,mine,sky,mode){
    if(!enabled||now-last<99||!people.size||!people.get(mine)?.bandit.rig?.b?.torso)return;
    if(!take){
      start=now;chunk=track();take={players:{},mine,sky,mode,date:Date.now(),index:0,duration:0};
    }

    if(chunk.count===capacity){flush();take.index++;chunk=track()}
    last=now;take.duration=Math.round(now-start);
    const n=chunk.count++;chunk.times[n]=take.duration;
    let i=chunk.offset[n];
    for(const [id,o] of people){
      const b=o.bandit;
      if(!b.rig?.b?.torso||(!b.root.visible&&id!==mine))continue;
      take.players[id]??={look:b.look,name:o.name};
      capture(chunk.data,i,id,b);i+=stride;
    }
    chunk.offset[n+1]=i;dirty=true;
    if(n===49||n===99)flush();
  }
  let roster={},sky='day',skyClock=0;
  function actorFor(id){
    if(!actors.has(id)){
      const actor=new Bandit(roster[id].look);
      actor.shade.visible=false;actor.root.visible=false;actors.set(id,actor);scene.add(actor.root);
    }
    return actors.get(id);
  }
  function renderAt(){
    let lo=0,hi=frames.length;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(frames[mid].t<=time)lo=mid;else hi=mid}
    const a=frames[lo],b=frames[lo+1]||a,u=Math.min(1,(time-a.t)/Math.max(1,b.t-a.t));
    for(const actor of actors.values())actor.root.visible=false;
    for(let i=a.start;i<a.end;i+=stride){
      const id=a.data[i],actor=actorFor(id);
      if(!actor)continue;
      actor.root.visible=true;let j=b.start;
      while(j<b.end&&b.data[j]!==id)j+=stride;
      pose(actor,a.data,i,j<b.end?b.data:a.data,j<b.end?j:i,u);
    }
    if(actors.size>12)for(const [id,b] of actors)if(!b.root.visible){b.free();actors.delete(id)}
    $('scrub').value=time;$('stamp').textContent=clock(time)+' / '+clock(+$('scrub').max);
  }
  function play(on){playing=on;$('transport').textContent=on?'Pause':'Play'}
  function stopVideo(){if(recorder?.state==='recording')recorder.stop()}
  $('deleteReplay').onclick=async()=>{
    if(!confirm('Delete the last replay from this browser?'))return;
    try{
      await writing;
      const database=await store();
      const tx=database.transaction('take','readwrite');
      tx.objectStore('take').clear();
      tx.oncomplete=()=>{$('takeInfo').textContent='Replay deleted.'};
    }catch{$('takeInfo').textContent='Could not delete the replay.'}
  };
  function drawKeys(){
    $('keyCount').textContent=marks.length+' keys';
    $('keyMarks').replaceChildren(...marks.map(k=>{
      const dot=document.createElement('button');dot.title='Jump to '+clock(k.t);dot.setAttribute('aria-label',dot.title);
      dot.style.left=(100*k.t/+$('scrub').max)+'%';
      dot.onclick=()=>{play(false);time=k.t;$('lens').value='track';free=false;renderAt()};
      return dot;
    }));
  }
  function exit(){
    stopVideo();active=false;play(false);keys.clear();frames=[];marks=[];roster={};drag=null;drawKeys();
    for(const b of actors.values())b.free();
    actors.clear();$('studio').hidden=true;close();
  }
  $('openReplay').onclick=async()=>{
    $('openReplay').disabled=true;
    try{
      await writing;
      const database=await store();
      const chunks=await new Promise((ok,no)=>{const req=database.transaction('take').objectStore('take').getAll();req.onsuccess=()=>ok(req.result);req.onerror=no});
      const meta=chunks.pop();
      if(!meta?.duration){$('takeInfo').textContent='Turn on Auto replay, play a game, then leave to watch it.';return}
      frames=[];
      for(const c of chunks)for(let i=0;i<c.count;i++)frames.push({t:c.times[i],data:c.data,start:c.offset[i],end:c.offset[i+1]});
      $('focusActor').replaceChildren();
      roster=meta.players;sky=meta.sky;skyClock=meta.date;
      const first=frames[0].t;
      for(const f of frames)f.t-=first;
      meta.duration-=first;
      const present=new Set();
      for(const c of chunks)for(let i=0;i<c.data.length;i+=stride)present.add(c.data[i]);
      for(const id of present)$('focusActor').add(new Option(roster[id].name,id));
      $('focusActor').value=String(meta.mine);$('scrub').max=meta.duration;
      $('studio').hidden=false;open();active=true;time=0;free=false;dist=4;pitch=.28;
      $('lens').value='orbit';$('rate').value='1';$('keyCount').textContent='0 keys';
      renderAt();yaw=actorFor(meta.mine).root.rotation.y+Math.PI;
      await Promise.allSettled([...actors.values()].map(b=>b.ready));
      if(active)play(true);
    }catch(e){if(actors.size)exit();$('takeInfo').textContent='Replay unavailable on this device.';console.warn(e)}
    finally{$('openReplay').disabled=false}
  };
  $('exitReplay').onclick=exit;
  $('transport').onclick=()=>{if(time>=+$('scrub').max)time=0;play(!playing)};
  $('scrub').oninput=e=>{play(false);time=+e.target.value;renderAt()};
  $('lens').onchange=()=>{free=$('lens').value==='free'};
  $('focusActor').onchange=()=>{free=false;$('lens').value='orbit'};
  $('addKey').onclick=()=>{
    marks=marks.filter(k=>Math.abs(k.t-time)>50);
    marks.push({t:time,p:cam.position.clone(),q:cam.quaternion.clone()});marks.sort((a,b)=>a.t-b.t);drawKeys();
  };
  $('clearKeys').onclick=()=>{marks=[];drawKeys();$('lens').value='orbit';free=false};
  $('recordClip').disabled=!window.MediaRecorder||!canvas.captureStream;
  $('recordClip').onclick=()=>{
    if(recorder?.state==='recording')return stopVideo();
    if(time>=+$('scrub').max)time=0;
    const data=[],stream=canvas.captureStream(30);
    try{
      const codec='video/webm;codecs=vp8';
      recorder=new MediaRecorder(stream,{videoBitsPerSecond:4000000,...(MediaRecorder.isTypeSupported(codec)?{mimeType:codec}:{})});
      recorder.onerror=e=>console.warn('Clip error',e.error);
      recorder.ondataavailable=e=>{if(e.data.size)data.push(e.data)};
      recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());$('recordClip').textContent='Record clip';
        if(!data.length){$('recordClip').textContent='Retry recording';return}
        const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(data,{type:data[0].type}));
        a.download='PFP-replay.'+(data[0].type.includes('mp4')?'mp4':'webm');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
      };
      recorder.start(1000);$('recordClip').textContent='Stop & save';play(true);
    }catch(e){console.warn(e);stream.getTracks().forEach(t=>t.stop());$('recordClip').textContent='Unavailable'}
  };
  canvas.addEventListener('pointerdown',e=>{if(active){drag=e.pointerId;canvas.setPointerCapture(drag)}});
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('pointermove',e=>{if(active&&drag===e.pointerId){
    yaw-=e.movementX*.006;pitch=Math.max(-1.5,Math.min(1.5,pitch+e.movementY*.006))
  }});
  canvas.addEventListener('wheel',e=>{if(active)dist=Math.max(.8,Math.min(18,dist+e.deltaY*.005))});
  addEventListener('keydown',e=>{
    if(!active)return;
    if(e.code==='Escape')return exit();
    if(e.code==='Space'&&e.target.matches('input,select,button'))return;
    if(e.code==='Space'&&!e.repeat){e.preventDefault();$('transport').click()}
    keys.add(e.code);
  });
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  function frame(dt,now){
    if(!active)return false;
    if(playing)time=Math.min(+$('scrub').max,time+dt*1000*+$('rate').value);
    renderAt();
    const focus=actors.get(+$('focusActor').value);
    const visible=focus?.root.visible?focus:[...actors.values()].find(a=>a.root.visible);
    if(visible){target.copy(visible.root.position);target.y+=.23}
    cam.fov=65;cam.updateProjectionMatrix();
    if($('lens').value==='track'&&marks.length){
      const i=marks.findIndex(m=>m.t>=time),b=marks[i<0?marks.length-1:i],a=i>0?marks[i-1]:b;
      const u=Math.max(0,Math.min(1,(time-a.t)/Math.max(1,b.t-a.t)));
      cam.position.lerpVectors(a.p,b.p,u);cam.quaternion.slerpQuaternions(a.q,b.q,u);
    }else if(free){
      cam.rotation.set(-pitch,yaw,0,'YXZ');cam.getWorldDirection(forward);right.crossVectors(forward,up).normalize();
      const k=n=>Number(keys.has('Key'+n)),speed=dt*(keys.has('ShiftLeft')?13:5);
      cam.position.addScaledVector(forward,(k('W')-k('S'))*speed).addScaledVector(right,(k('D')-k('A'))*speed);
      cam.position.y+=(k('E')-k('Q'))*speed;
    }else{
      const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
      const safe=reach(target.x,target.y,target.z,dx,dy,dz,dist);
      cam.position.set(dx,dy,dz).multiplyScalar(safe).add(target);
      cam.lookAt(target)
    }
    world.tick(time/1000,target,skyClock+time,$('localTime').value==='room'?sky:$('localTime').value);gl.render(scene,cam);
    if(time>=+$('scrub').max){play(false);stopVideo()}
    return true;
  }
  return {sample,finish,frame};
}
