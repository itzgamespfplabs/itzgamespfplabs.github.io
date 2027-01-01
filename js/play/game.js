import {replay} from './replay.js';
import {helpers} from './helpers.js';
import {friends} from './friends.js';
import {tickSnow,aimSnow} from './snow.js';
import * as THREE from '../../lib/three.module.js';
import { makeScene } from './scene.js';
import { Bandit } from './bandit.js';
import { Body, EV, T } from './body.js';
import { tallest, clear, inVoid, ground, reach, spawn, surfaceAt } from './world.js';
import { NEAR, cleanLook, kindOf, lavaY, lavaRest, LAVA, drag as slowed, SLOW, HIDE, huntOf } from './room.js';
import { Party } from './party.js';
import { Disguise } from './prop.js';
import { Jets } from './jet.js';
import { Show, TITLES } from './events.js';
import { Lava, litByLava } from './lava.js';
import { BanShow, loadHammer } from './hammer.js';
import { gravity, R } from './body.js';
import { Bombs } from './bomb.js';
import { Board } from './board.js';
import { MODES, EMOTES, CAMP, pack, readJuke, readEmote, readFeint, DUO } from './motion.js';
import { isBad, tidy, guest, cleanChat } from './names.js';
import { online, quick, newCode, HOST } from './net.js';
import { wake, hush, quiet, setVolumes, prepare, sample, loop, setPace, warm, ambience, listen } from './sound.js';

const $ = (s) => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, dampK = (k, dt) => 1 - Math.exp(-k * dt), read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
function hidden(node,value){
  if(node.hidden!==value)node.hidden=value;
}
const touchy = matchMedia('(pointer:coarse)').matches, root = document.documentElement, from = new URLSearchParams(location.search).get('from');
const lightDevice=touchy||/CrOS/.test(navigator.userAgent)||navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4;
const presets={low:[.8,720000,.5],medium:[1.15,1500000,.7],high:[1.75,4000000,.85]};
const quality=$('#quality'),localTime=$('#localTime');
for(const option of $('#timeChoice').options)localTime.add(option.cloneNode(true));
function preference(control,key,fallback){
  control.value=read(key,fallback);
  if(!control.value)control.value=fallback;
  control.addEventListener('change',()=>{try{localStorage.setItem(key,JSON.stringify(control.value))}catch{}});
}
preference(quality,'pfp-quality',lightDevice?'low':'high');
preference(localTime,'pfp-local-time','room');
const prefs={};
for(const id of ['hitboxes','dynamicHands','comboFx','sensitivity','invertY','baseFov','boostFov','shakeFx','speedLines','adaptive','fxVolume','forestVolume']){
  const control=$('#'+id);
  const defaults={sensitivity:'100',baseFov:'66',fxVolume:'100',forestVolume:'100'};
  preference(control,'pfp-'+id,defaults[id]||control.value);
  const update=()=>{prefs[id]=control.value};
  update();control.addEventListener('change',update);
}
const volumes=()=>setVolumes(+prefs.fxVolume,+prefs.forestVolume);
$('#fxVolume').onchange=$('#forestVolume').onchange=volumes;
volumes();
const canvas=$('#game'),gl=new THREE.WebGLRenderer({canvas,antialias:!lightDevice,powerPreference:'high-performance'});
let ratio,scale=1;
const world = await makeScene(touchy), scene = world.scene, mapParts = scene.children.filter((o) => !o.isLight), cam = new THREE.PerspectiveCamera(68, 1, 0.1, 400);
const size = () => {
  const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
  const [cap,pixels]=presets[quality.value];
  ratio=Math.min(devicePixelRatio,cap,Math.sqrt(pixels/(w*h)))*scale;
  gl.setPixelRatio(ratio);gl.setSize(w,h,false);cam.aspect=w/h; cam.updateProjectionMatrix(); }; addEventListener('resize', size);new ResizeObserver(size).observe(canvas);
function applyGraphics(){
  scale=1;
  gl.shadowMap.enabled=quality.value==='high';
  scene.traverse(m=>{if(m.isDirectionalLight)m.castShadow=gl.shadowMap.enabled});
  size();
}
quality.onchange=applyGraphics;
$('#adaptive').onchange=applyGraphics;
applyGraphics();

const codeInt = (c) => { const [r, g, b] = [...String(c)].map((d) => Math.round((+d / 9) * 255)); return (r << 16) | (g << 8) | b; };
const saved = () => ['cc', 'gl'].flatMap((k) => read(k + '-chars', []).map((c) => ({ ...c, side: k, c: codeInt(c.s?.code || '940') }))).sort((a, b) => (a.side === (from === 'gilla' ? 'gl' : 'cc') ? 0 : 1) - (b.side === (from === 'gilla' ? 'gl' : 'cc') ? 0 : 1));
let me = { name: '',  ...read('bb-me', {}) }, link = null, body = null, mine = 0, mode = 'free', phase = 'play', start = 0, code = '', state = 'menu', yaw = 0.6, pitch = 0.22, view = 5.2, shake = 0, freeze = 0;
const keep = () => localStorage.setItem('bb-me', JSON.stringify(me)), people = new Map(), chosen=()=>saved().find(c=>c.id===(localStorage.getItem('bb-character')??me.from)),look=()=>{
  const char=chosen();
  return cleanLook(char?{...char.s,side:char.side,c:char.c}:{c:0xc96b4a});
};
const model = new Bandit(look()); scene.add(model.root); const stand = spawn(0), idle = { preview:true,p: { x: stand.x, y: ground(stand.x, stand.z) + 0.42, z: stand.z }, v: { x: 0, y: 0, z: 0 }, n: { x: 0, y: 1, z: 0 }, h: { x: 0, y: 0, z: 0 }, mode: 'ground', yaw: 0 };
canvas.addEventListener('pointermove',e=>{
  if(state!=='menu')return;
  const r=canvas.getBoundingClientRect();
  idle.pointer={x:2*(e.clientX-r.left)/r.width-1,y:2*(e.clientY-r.top)/r.height-1};
});
canvas.addEventListener('pointerleave',()=>idle.pointer=null);
canvas.addEventListener('pointerdown',()=>{if(state==='menu')idle.wave=true});
const tabs=[...document.querySelectorAll('[data-pane]')];
function selectPane(id){
  for(const tab of tabs){
    const active=tab.dataset.pane===id;
    tab.setAttribute('aria-pressed',String(active));$('#'+tab.dataset.pane).hidden=!active;
  }
  $('.card').scrollTop=0;$('#identity').hidden=$('#modes').hidden=id==='wardrobe'||id==='settings';$('#msg').textContent='';
}
for(const tab of tabs)tab.onclick=()=>selectPane(tab.dataset.pane);
function menu(){
  const active=chosen(),chars=saved();
  $('#current').textContent=active?.name||'Classic';
  $('#editor').href='./?game='+(active?.side==='gl'?'gilla':'gtag');
  const use=c=>{localStorage.setItem('bb-character',c?.id||'');model.dress(look());menu()};
  $('#mychars').replaceChildren(el('button',{className:'key small',textContent:'Classic',ariaPressed:String(!active),onclick:()=>use(null)}),
    ...chars.map(c=>el('button',{className:'char',ariaPressed:String(c.id===active?.id),onclick:()=>use(c)},el('img',{src:c.shot,alt:''}),el('span',{textContent:c.name}))));
  if(!chars.length)$('#mychars').append(el('p',{className:'none',textContent:'Save a character in the editor to use it here.'}));
}
addEventListener('pageshow',e=>{if(e.persisted&&state==='menu'){menu();model.dress(look())}});
addEventListener('storage',()=>{if(state==='menu'){menu();model.dress(look())}});
let paceWas=1,burnT=0,roomEasy=false,skyMode='auto',host=0,kind='classic',asked='',fuse=0,fuseMs=1,tickAt=0,hissAt=0,cheer=0;
const KIND_TEXT={classic:'Tag with 2–3 players. Infection with 4–10.',bomb:'Tag someone to pass the bomb. Hold it when time runs out and you explode. Last one left wins. 2–10 players.',lava:'Lava rises from the ground. Climb! If you touch it you are out. Last one standing wins. You can practice alone.',hide:'One player counts while everyone hides. Anyone who gets tagged is out. 2–10 players.',prop:'Hide and Seek, but you can turn into trees, branches and rocks from the map. 2–10 players.'};
const kindButtons=[...document.querySelectorAll('[data-kind]')];
function pickKind(id){
  me.kind=kindOf(id);
  for(const b of kindButtons){const on=b.dataset.kind===me.kind;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1}
  $('#kindtext').textContent=KIND_TEXT[me.kind];
}
kindButtons.forEach((b,i)=>{
  b.onclick=()=>{pickKind(b.dataset.kind);keep()};
  b.onkeydown=e=>{
    const step=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1})[e.key];if(!step)return;
    e.preventDefault();const n=kindButtons[(i+step+kindButtons.length)%kindButtons.length];n.focus();n.click();
  };
});
pickKind(me.kind);
function setSky(value){
  skyMode=value||'auto';
  $('#timeChoice').value=skyMode;
}
$('#timeChoice').onchange=e=>{
  if(mine===host&&host)link?.send({t:'sky',sky:e.target.value});
};
const settings=$('#settings');
function pauseTab(open){
  $('#settingsTab').setAttribute('aria-pressed',String(open));
  $('#gameTab').setAttribute('aria-pressed',String(!open));
  $('#pauseGame').hidden=open;$('#friendsPause').hidden=open;
  $('#settingsSlot').hidden=!open;
  if(open){
    $('#settingsSlot').append(settings);
    settings.hidden=false;
    $('#intro').open=false;
  }else if(settings.parentElement!==$('#settingsHome')){
    $('#settingsHome').append(settings);
    settings.hidden=$('[data-pane="settings"]').getAttribute('aria-pressed')!=='true';
  }
  $('#pause>div').scrollTop=0;
}
$('#settingsTab').onclick=()=>pauseTab(true);
$('#gameTab').onclick=()=>pauseTab(false);
for(const button of document.querySelectorAll('[data-group]')){
  button.onclick=()=>{
    for(const tab of document.querySelectorAll('[data-group]')){
      tab.setAttribute('aria-pressed',String(tab===button));
      $('#'+tab.dataset.group).hidden=tab!==button;
    }
  };
}
$('#settingsOpen').onclick=()=>{
  clearInput();
  $('#pause').hidden=false;
  pauseTab(true);
  document.exitPointerLock?.();
};
function useSnow(){
  if(!body||!link||typing||wheel.open||bossOpen||!$('#pause').hidden)return;
  if(performance.now()<freeze||phase==='over')return note('Wait for the round to resume');
  const held=model.snow?.action==='pick';
  if(model.snow&&link.now()-model.snow.at<(held?680:580))return;
  if(!held&&!(body.ride&&show?.race?.inside)&&(body.mode!=='ground'||body.surface!=='snow'||body.juke||body.emote||body.camp))return note('Stand on snow to scoop a snowball');
  link.send({t:'s',s:pack(body)});
  link.send({t:'snow',action:held?'throw':'pick',...aimSnow(cam,people,mine)});
}
$('#snowball').onclick=useSnow;
const say = (t, bad) => { const m = $('#msg'); m.textContent = t; m.classList.toggle('bad', !!bad); };
const nameBox = $('#name'); nameBox.value = me.name || ''; nameBox.oninput = () => { const v = nameBox.value; say(isBad(v) ? 'Pick a different name. That one is not allowed.' : '', true); };
function nameOK() { const n = tidy(nameBox.value); if (!nameBox.value.trim()) { nameBox.value = guest(); me.name = nameBox.value; keep(); return true; } if (isBad(nameBox.value) || isBad(n)) { say('Pick a different name. That one is not allowed.', true); nameBox.focus(); return false; } if (n.length < 2) { say('Your name needs at least 2 letters or numbers.', true); nameBox.focus(); return false; } nameBox.value = n; me.name = n; keep(); return true; }

const BLUE = '#4aa8ff', label = (name, ink = '#fff', edge = '#1b1430') => { const c = document.createElement('canvas'), x = c.getContext('2d'), F = '44px Minecraft, monospace'; x.font = F; c.width = Math.ceil(x.measureText(name).width) + 28; c.height = 64; const y = c.getContext('2d'); y.font = F; y.textBaseline = 'middle'; y.textAlign = 'center'; y.lineJoin = 'round'; if (light(edge)) { y.lineWidth = 15; y.strokeStyle = '#1b1430'; y.strokeText(name, c.width / 2, 32); } y.lineWidth = 11; y.strokeStyle = edge; y.strokeText(name, c.width / 2, 32); y.fillStyle = ink; y.fillText(name, c.width / 2, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, fog: false })); s.scale.set((c.width / 64) * 0.34, 0.34, 1); s.position.y = 1.22; return s; };
const fur=n=>'#'+(n&0xffffff).toString(16).padStart(6,'0');
const light=h=>{const n=parseInt(h.slice(1),16);return (n>>16&255)*.3+(n>>8&255)*.59+(n&255)*.11>150};
function retag(o,name,color){
  if(!o.tag)return;
  o.tag.removeFromParent();o.tag.material.map.dispose();o.tag.material.dispose();
  o.tag=label(name,'#fff',fur(color));o.bandit.root.add(o.tag);
}
const hue={value:0};
function royal(){
  const c=document.createElement('canvas'),x=c.getContext('2d'),F='176px Minecraft, monospace',T='OWNER';x.font=F;c.width=Math.ceil(x.measureText(T).width)+120;c.height=256;
  x.font=F;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';const m=c.width/2;
  x.lineWidth=70;x.strokeStyle='#07040d';x.strokeText(T,m,128);x.lineWidth=26;x.strokeStyle='#150d26';x.strokeText(T,m,128);
  const g=x.createLinearGradient(0,58,0,198);g.addColorStop(0,'#fff');g.addColorStop(.48,'#fff');g.addColorStop(.52,'#dcdcdc');g.addColorStop(1,'#c4c4c4');x.fillStyle=g;x.fillText(T,m,128);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.minFilter=THREE.LinearMipmapLinearFilter;
  const mat=new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true,fog:false,toneMapped:false});
  mat.onBeforeCompile=s=>{
    s.uniforms.uHue=hue;
    s.fragmentShader='uniform float uHue;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float lum=dot(diffuseColor.rgb,vec3(.333)),ink=smoothstep(.3,.55,lum),at=vMapUv.x*.85+vMapUv.y*.12-uHue;
      vec3 rb=clamp(abs(mod(at*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);rb=rb*rb*(3.-2.*rb);rb=mix(vec3(1.),rb,.86);
      float shine=exp(-pow((fract(vMapUv.x*.5+vMapUv.y*.08-uHue*1.5)-.5)*22.,2.));
      diffuseColor.rgb=mix(diffuseColor.rgb+rb*.018,rb*(.35+.65*lum)+shine*.55,ink);`);
  };
  mat.customProgramCacheKey=()=>'royal';
  const s=new THREE.Sprite(mat);s.scale.set(c.width/256*.44,.44,1);s.onBeforeRender=()=>{hue.value=calm.matches?0:performance.now()/4200%2};return s;
}
let lavaStop=0,myTag,flood=null,zero=false,wings=false,iced=false,cine=null,lava=null;
let lookT=0,sight=false,scope=0,aimT=0,hammerT=0,ammo={mag:12,spare:36,end:0},hearts=3,downAt=0,firing=false,pewT=0,show=null,event=null,beast=null,shoveT=0,grav=1,props=null,jets=null,swingT=0,pingT=0,party=null,disco=false,slow=0,calmK=1,spotOn=0,hideAt=0,dressT=0;const benched=()=>['lava','bomb','hide','prop','horror'].includes(mode),sneaky=()=>mode==='hide'||mode==='prop'||mode==='horror',lavaNow=()=>slowed(link.now(),slow);
const ghost=()=>(benched()||mode==='event')&&!!people.get(mine)?.out;
let watch=0,watchFrom=0;
const alive=()=>[...people.values()].filter(o=>o.id!==mine&&!o.out&&o.s).sort((a,b)=>a.id-b.id);
function nextWatch(d=1){const l=alive();if(!l.length){watch=0;return}const i=l.findIndex(o=>o.id===watch);watch=l[i<0?(d>0?0:l.length-1):(i+d+l.length)%l.length].id}
function watched(now){if(!ghost()){if(watchFrom){watchFrom=watch=0;if(body){body.soar=wings;body.put(spawn(mine-1));aim.set(body.p.x,body.p.y+.56,body.p.z)}}return null}if(!watchFrom)watchFrom=now+1700;if(now<watchFrom)return null;const o=people.get(watch);if(!o||o.out||!o.s)nextWatch();return people.get(watch)||null}
function setEvent(e){event=e;ammo={mag:12,spare:36,end:0};hearts=3;downAt=0;show??=new Show(scene,calm,[...mapParts,...(signParts||[])]);if(e){show.begin(e);warm(...show.needs)}else{show.end();if(body&&state==='play'&&!body.soar&&!clear(body.p.x,Math.max(body.p.y+.05,ground(body.p.x,body.p.z)+.3),body.p.z,.16))body.put(spawn(mine-1));$('#deep').hidden=$('#flash').hidden=true;sight=false}drawBoss()}
const showWorld={axes:()=>{if(!body||iced||cine||typing||bossOpen||wheel.open||!$('#pause').hidden)return{f:0,r:0,run:false,jump:false};const k=(...a)=>a.some(c=>keys.has(c)),c=v=>Math.max(-1,Math.min(1,v));return{f:c(k('KeyW','ArrowUp')-k('KeyS','ArrowDown')-stick.y),r:c(k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+stick.x),run:k('ShiftLeft','ShiftRight'),jump:k('Space')||jumpTouch}},look:(t,k)=>{if(k<1&&performance.now()<lookT+900)return;yaw+=Math.atan2(Math.sin(t-yaw),Math.cos(t-yaw))*k},send:m=>link?.send(m),pack:()=>pack(body),move:()=>body&&!iced&&!typing&&!bossOpen&&$('#pause').hidden?input():{x:0,z:0,jump:false},drown:()=>link?.send({t:'drown'}),deep:k=>hidden($('#deep'),!k),play:(id,l,at)=>sample(id,l,at||null),loop:(id,l,r)=>loop(id,l>.02&&!cine,l,r),shake:v=>{if(v>0)shake=Math.max(shake,calm.matches?v*.3:v)},white:k=>{const f=$('#flash');if(k>0)f.style.opacity=k;hidden(f,!(k>0))},say:t=>banner(t,'win'),tell:t=>note(t),count:(t,n)=>{if(state!=='play')return;banner(`${t} in ${n}`,'hot');sample('bombTick',.8)},spawn:()=>spawn(mine-1),recenter:()=>{aim.set(body.p.x,body.p.y+.56,body.p.z);sendT=0},
  hurt(v){if(!body||performance.now()<downAt||show?.raidDone||iced)return;link.send({t:'ow'});shake=Math.max(shake,.8);body.v.x+=v.x*.35;body.v.z+=v.z*.35;body.v.y=Math.max(body.v.y,1.6);sample('tagged',.5)},
  shove(v,why){const t=performance.now();if(!body||t<shoveT||iced||cine||ghost())return;shoveT=t+1100;const ev=body.ev;body.put(body.p);body.ev=ev;[body.v.x,body.v.y,body.v.z]=v;body.mode='air';body.fire(EV.pad);shake=Math.max(shake,1);fov+=8;if(why)note(why)}};
function fire(){
  const now=performance.now();if(!show?.armed||!body||now<pewT||now<downAt||iced||cine||!$('#pause').hidden||bossOpen||typing||ammo.end>now)return false;if(ammo.mag<=0){pewT=now+450;firing=false;sample('dry',.6);if(!ammo.spare)note('No shots left! A few more in a moment');else link.send({t:'reload'});return false}pewT=now+230;ammo.mag--;
  const from=new THREE.Vector3(body.p.x,body.p.y+.3,body.p.z),q=show.target(cam,from,sight),d=q?q.g.position.clone().add(new THREE.Vector3(0,q.big?.5:.15,0)).sub(from).normalize():cam.getWorldDirection(new THREE.Vector3());let i=0;if(q)for(const [k,a] of show.army)if(a===q)i=k;
  link.send({t:'pew',yaw:Math.atan2(d.x,d.z),pitch:-Math.asin(d.y),i});return true;
}
canvas.addEventListener('mousedown',e=>{if(show?.hoop?.inside&&state==='play'&&document.pointerLockElement===canvas&&!wheel.open){if(e.button===0)show.hoop.press(showCtx());if(e.button===2)show.hoop.pass(showCtx());return}if(!show?.armed||document.pointerLockElement!==canvas)return;if(e.button===0)firing=true;if(e.button===2){e.preventDefault();sight=true}});addEventListener('mouseup',e=>{if(e.button===0&&document.pointerLockElement===canvas)show?.hoop?.lift(showCtx());if(e.button===0)firing=false;if(e.button===2)sight=false});canvas.addEventListener('contextmenu',e=>e.preventDefault());addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')firing=false});addEventListener('blur',()=>{firing=sight=false});$('#sight').onclick=e=>{sight=!sight;e.target.setAttribute('aria-pressed',String(sight));e.target.blur()};$('#reload').onclick=e=>{e.target.blur();link?.send({t:'reload'})};$('#pew').onpointerdown=e=>{e.preventDefault();e.stopPropagation();firing=true};
function flingKart(){const id=show?.race?.aimed(showCtx());if(id)power('fling',{id});else note('Look at someone to fling them')}
{const film=(q,f)=>{$(q).onclick=e=>{e.currentTarget.blur();const s=show?.film;if(s?.inside)f(s,showCtx())}};
film('#filmall',(s,x)=>s.say(x,{a:'tabs',all:true,on:!(s.g.every||[...x.people.keys()].every(id=>s.holds(id)))}));film('#filmone',(s,x)=>{s.say(x,{a:'tabs',id:s.pick,on:!s.holds(s.pick)});s.pick=0});film('#filmscreen',(s,x)=>s.say(x,{a:'screen',on:!s.g.screen}));film('#filmtab',(s,x)=>s.tab.show(true,x));for(const t of ['keydown','keyup'])$('#tablet').addEventListener(t,e=>{e.stopPropagation();if(t!=='keydown')return;const tab=show?.film?.tab;if(!tab)return;if(e.key==='Escape')tab.wide?tab.fill(false):tab.now?tab.stop():tab.show(false);if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=='INPUT'){e.preventDefault();tab.fill(!tab.wide)}if(tab.now&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();tab.skip(e.key==='ArrowDown'?1:-1)}});film('#filmgo',(s,x)=>s.send(x));film('#filmplay',(s,x)=>s.say(x,{a:s.g.on?'pause':'play'}));film('#filmback',(s,x)=>s.say(x,{a:'seek',pos:Math.max(0,Number($('#filmbar').value)-10)}));film('#filmskip',(s,x)=>s.say(x,{a:'seek',pos:Number($('#filmbar').value)+10}));film('#filmtake',(s,x)=>s.say(x,{a:'take'}));film('#filmgive',(s,x)=>{s.say(x,{a:'give',id:s.pick});s.pick=0});film('#filmclose',(s,x)=>s.say(x,{a:'close'}));film('#filmsit',(s,x)=>s.toggle(x));film('#filmbig',s=>{s.big=!s.big;if(s.big)document.exitPointerLock?.()});film('#filmsound',s=>{s.silent=false;s.player?.unMute();s.volume(s.vol||60)});
$('#filmvol').oninput=e=>show?.film?.volume(e.target.value);$('#filmbar').oninput=()=>{if(show?.film)show.film.drag=true};$('#filmbar').onchange=e=>{const s=show?.film;if(s){s.say(showCtx(),{a:'seek',pos:Number(e.target.value)});setTimeout(()=>{s.drag=false},400)}e.target.blur()};for(const t of ['keydown','keyup'])$('#filmlink').addEventListener(t,e=>{e.stopPropagation();if(t==='keydown'&&e.key==='Enter')show?.film?.send(showCtx());if(t==='keydown'&&e.key==='Escape')e.target.blur()});$('#filmlink').onfocus=()=>clearInput();
$('#filmOpen').onclick=e=>{e.target.blur();link?.send({t:'film',a:event?.kind==='theater'?'close':'open'});$('#pause').hidden=true}}
$('#hoopShoot').onclick=e=>{e.target.blur();show?.hoop?.press(showCtx())};$('#hoopPass').onclick=e=>{e.target.blur();show?.hoop?.pass(showCtx())};$('#raceOut').onclick=e=>{e.target.blur();show?.race?.toggle(showCtx())};$('#raceFling').onclick=e=>{e.target.blur();flingKart()};
function act2(){
  const self=people.get(mine),now=performance.now();if(mode!=='prop'||phase!=='play'||!self||self.out||!body||!props||now<swingT)return;
  const from=new THREE.Vector3(body.p.x,body.p.y+.3,body.p.z);
  if(!self.hot){if(props.crowded(people,mine,body.p,HIDE.space)){swingT=now+300;return note('Too close to another prop. Move away first.')}swingT=now+850;const r=props.pick(cam,from);if(r.as)link.send({t:'prop',as:r.as});else note(r.why);return}
  if(now<freeze)return;swingT=now+450;let id=props.strike(cam,from);
  if(!id){let best=1.9;for(const o of people.values()){if(o.id===mine||o.hot||o.out||!o.s)continue;const x=o.s.p.x-body.p.x,y=o.s.p.y-body.p.y,z=o.s.p.z-body.p.z,d=Math.hypot(x,y,z);if(d<best&&(d<.8||(-Math.sin(yaw)*x-Math.cos(yaw)*z)/d>.5)){best=d;id=o.id}}}
  const o=people.get(id);sample('whoosh',.35);if(o){model.strike(o.bandit);return link.send({t:'tag',id})}
  const hit=props.aim(cam,3,from);if(hit&&!hit.floor&&!props.piece(hit.as)?.bad){swingT=now+1400;freeze=now+1000;shake=.5;sample('bark',.8);note('Nope, that one is real!')}
}
function setWings(on){if(wings===on)return;wings=on;if(body)body.soar=on||!!people.get(mine)?.owner&&$('#soar').checked;if(on)line('You got a jetpack! Space goes up, look down to go down, Shift is faster.')}
function crown(o,on){
  if(!!o.crown===!!on)return;
  if(on){o.crown=royal();o.crown.position.y=o.tag?1.57:1.3;o.bandit.root.add(o.crown)}
  else{o.crown.removeFromParent();o.crown.material.map.dispose();o.crown.material.dispose();o.crown=null}
}
function roster(m) {
  host=m.host||0;
  if(asked){if(asked!=='classic'&&m.kind!==asked)line('This server does not have that gamemode yet, so this is a normal round.');asked=''}
  kind=kindOf(m.kind);flood=m.flood||null;disco=!!m.disco;slow=m.slow||0;spotOn=m.spot||0;hideAt=m.hideAt||0;beast=m.boss||null;if(m.race)show?.race?.score(m.race);if(m.film)show?.film?.take({t:'film',...m.film});if(m.hoops)show?.hoop?.take({t:'hoops',...m.hoops},showCtx());if((m.event?.at||0)!==(event?.at||0))setEvent(m.event||null);else if(event&&m.event)Object.assign(event,m.event);if(!!m.zero!==zero)float(!!m.zero);fuse=m.fuse||0;fuseMs=m.fuseMs||1;
  $('#timePanel').hidden=!host||host!==mine;$('#filmPanel').hidden=!host||host!==mine;$('#filmOpen').textContent=event?.kind==='theater'?'Close':'Open';
  setSky(m.sky);
  roomEasy=m.easy===true;mode = m.mode; phase = m.phase; code = m.code; start = m.start; const t = performance.now(), ids = new Set();
  for (const p of m.players) {
    ids.add(p.id); let o = people.get(p.id); if (!o) { o = { id: p.id, buf: [], s: null, bandit: p.id === mine ? model : new Bandit(p.look) }; if (p.id !== mine) { o.tag = label(p.name, '#fff', fur(p.look.c)); o.bandit.root.add(o.tag); o.bandit.root.visible = false; scene.add(o.bandit.root); } people.set(p.id, o); }
    if(p.snow&&o.bandit.snow?.at!==p.snow)o.bandit.snow={action:'pick',at:p.snow};
    crown(o,p.owner&&p.quiet!==true);if(p.id===mine)myTag=p.owner?p.quiet:undefined;
    if(o.name&&o.name!==p.name){
      retag(o,p.name,p.look.c);
      if(p.id===mine){me.shown=p.name;note('The owner changed your name to '+p.name)}
    }
    if(o.color!==undefined&&o.color!==p.look.c){o.bandit.dress({...o.bandit.look,c:p.look.c});retag(o,p.name,p.look.c)}
    Object.assign(o,{as:Array.isArray(p.prop)?p.prop:null,fly:!!p.fly,ice:!!p.ice,size:p.size||1,mute:!!p.mute,mod:!!p.mod});if(p.id===mine&&iced!==!!p.ice){iced=!!p.ice;note(iced?'You got frozen':'You can move again')}
    Object.assign(o, { name: p.name, owner: p.owner === true, color: p.look.c, bot: !!p.bot, hot: p.hot, tags: p.tags, best: p.best, out: p.out===true, wins: p.wins||0, free: p.free, safe: t + p.safe, lock: t + p.lock }); if(p.out&&!o.wasOut)o.goneAt=t+1700;o.wasOut=!!p.out;o.bandit.out=p.out===true;o.bandit.hot = p.hot ? (mode==='bomb'||mode==='horror'?'bomb':mode==='tag'?'rock':'lava') : false; if (p.id === mine) freeze = t + p.lock;
  }
  for (const [id, o] of people) if (!ids.has(id)) { crown(o, false); if (id !== mine) o.bandit.free(); people.delete(id); }
  $('#roster-text').textContent='Room '+code+'. '+m.players.map(p=>p.name+(p.hot?mode==='bomb'?' (has the bomb)':' (tagged)':p.out?' (out)':'')).join(', ')+'.';
  if([...people.values()].some(o=>o.owner||o.mod)&&!hammerT)hammerT=setTimeout(()=>{loadHammer('ban');loadHammer('kick');warm('slam','whoosh','poof')},6000);setWings(!!people.get(mine)?.fly);board();drawBoss();
}
function float(on){zero=on;if(on&&body&&body.mode==='ground')body.v.y=2.5}
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function board() {
  const now = link ? link.now() : 0, list = [...people.values()].map((p) => ({ ...p, time: p.hot ? p.best : Math.max(p.best, now - p.free) })).sort((a,b)=>a.id-b.id);
  const hot = list.filter((p) => p.hot), mineP = people.get(mine), t = kind === 'bomb' ? 'Bomb Tag' : mode === 'lava' ? 'Floor is Lava' : mode === 'hide' ? 'Hide and Seek' : mode === 'prop' ? 'Prop Hunt' : mode === 'horror' ? 'Horror mode' : mode === 'event' ? TITLES[event?.kind] || 'Live event' : mode === 'free' ? 'Free roam' : mode === 'tag' ? 'Tag' : 'Infection'; $('#mode').textContent = t;
  $('#goal').textContent = mode === 'lava' ? lavaGoal(mineP,list) : mode === 'event' ? eventGoal() : sneaky() ? hideGoal(mineP,list) : mode === 'free' ? 'Waiting for players…' : mode === 'bomb' ? bombGoal(hot,mineP,list) : phase === 'over' ? 'Everyone is lava! New round soon.' : mineP?.hot ? (mode==='tag'?'You\'re it! Tag someone.':'You are lava! Tag someone.') : mode === 'tag' ? `${hot[0]?.name || 'Someone'} is it. Run!` : `${hot.length} lava, ${list.length - hot.length} left. Run!`; $('#goal').classList.toggle('hot', !!mineP?.hot && phase === 'play');
  sign?.show(code,mode,roomEasy,list.map(p=>({name:p.name,color:p.color,tags:p.tags,hot:p.hot,bot:p.bot,out:p.out,best:mode==='free'?'':benched()?String(p.wins):clock(p.time)})));
}
function eventGoal(){
  if(!event||!link)return '';const s=(link.now()-event.at)/1000;if(s<0)return 'Get ready…';
  if(event.kind==='boss')return beast?.hp>0?'Hit it with snowballs! (B)':'You beat the banana boss!';
  if(event.kind==='theater')return'Sit back and watch';
  if(event.kind==='hoops'){const h=show?.hoop?.g;return !h?'Get ready':link.now()<h.go?`Starting in ${Math.ceil((h.go-link.now())/1000)}`:h.over?'Going back soon':h.sudden?'Tied! Next basket wins':'First team to 21 wins'}
  if(event.kind==='kart'||event.kind==='ski'){const r=show?.race;return r?.over?'Going back soon':link.now()<event.go?`Starting in ${Math.ceil((event.go-link.now())/1000)}`:r?.marks.get(mine)?.ms?'You finished! Waiting for the others':event.kind==='kart'?'First to finish 3 laps wins!':'First to the bottom wins!'}
  if(event.kind==='tornado'){const self=people.get(mine),left=[...people.values()].filter(o=>!o.out).length;return self?.out?`${left} still alive`:s<82?`Do not get sucked in! ${Math.ceil(82-s)}`:'The tornado is gone!'}
  if(event.kind==='tsunami'){const self=people.get(mine),left=[...people.values()].filter(o=>!o.out).length;return self?.out?`${left} still alive`:s<4?'Huge wave coming! Climb high or find a raft!':s<101?`Wave ${1+Math.min(5,Math.floor((s+1)/16))} of 6. Stay out of the water!`:'The water is going down!'}
  if(s<8)return 'They are taking you up!';const end=(event.back||98000)/1000;if(s>=end)return 'Back home!';if(show?.raidDone)return `Going home in ${Math.ceil(end-s)}`;
  return people.get(mine)?.out?`You are back next wave. ${show?.raid?.left||0} aliens left`:show?.raid?.left?`${show.raid.left} ${show.raid.left===1?'alien':'aliens'} left. Hearts: ${hearts}`:'Aliens are coming! Click to shoot';
}
function hideGoal(self,list){
  const left=list.filter(p=>!p.out&&!p.hot),it=list.find(p=>p.hot);
  if(mode==='horror'){
    if(phase==='over')return left.length?`${left.length===1?(left[0].id===mine?'You':left[0].name):left.length+' players'} survived the night!`:'The monster got everyone.';
    if(!hideAt||!link)return 'Get ready…';const w=hideAt-huntOf(mode).time-link.now(),end=clock(Math.max(0,hideAt-link.now()));
    return w>0?(self?.hot?`You are the monster. Hunt in ${Math.ceil(w/1000)}`:`Something is coming. Run! ${Math.ceil(w/1000)}`):self?.hot?`Catch them! ${left.length} left. ${end}`:self?.out?`It got you. ${left.length} still alive. ${end}`:`Survive until morning! ${end}`;
  }
  if(phase==='over')return left.length?`${left.length===1?(left[0].id===mine?'You':left[0].name):left.length+' players'} stayed hidden! New round soon.`:'Everyone was found! New round soon.';
  if(!hideAt||!link)return 'Get ready…';const wait=hideAt-huntOf(mode).time-link.now();
  if(wait>0)return self?.hot?`Hiding time: ${Math.ceil(wait/1000)}`:`${it?.name||'The seeker'} is counting. Hide! ${Math.ceil(wait/1000)}`;
  const time=clock(Math.max(0,hideAt-link.now()));return self?.hot?`Find them! ${left.length} hidden. ${time}`:self?.out?`You were found. ${left.length} still hidden. ${time}`:`Stay hidden! ${left.length} left. ${time}`;
}
function lavaGoal(self,list){
  const left=list.filter(p=>!p.out);
  if(phase==='over')return left.length>1?`${left.length} survived! New round soon.`:left[0]?`${left[0].id===mine?'You':left[0].name} survived! New round soon.`:'The lava got everyone. New round soon.';
  if(!flood||!link)return 'Get ready…';const wait=flood.at-lavaNow();
  if(wait>0)return `Lava in ${Math.ceil(wait/1000)}. Climb something!`;
  if(self?.out)return `You are out. ${left.length} left.`;
  const full=lavaY(flood.at,flood.base,lavaNow(),flood.cap)>=flood.cap;if(full)return 'The lava stopped. Hold on a little longer!';
  const rest=lavaRest(flood.at,lavaNow());if(rest)return `The lava stopped! It rises again in ${Math.ceil(rest)}`;
  const gap=body?Math.max(0,body.p.y-lavaY(flood.at,flood.base,lavaNow(),flood.cap)):0;return `Lava is ${gap.toFixed(0)} m below you. ${list.length>1?left.length+' left.':'Keep climbing!'}`;
}
function bombGoal(hot,self,list){
  const left=list.filter(p=>!p.out);
  if(phase==='over')return left.length===1?`${left[0].id===mine?'You':left[0].name} won! New game soon.`:'New game soon.';
  if(phase==='boom')return `${left.length} left. Next bomb coming…`;
  const who=hot.map(p=>p.name).join(' and ');
  if(self?.hot)return 'You have the bomb! Tag someone.';
  return self?.out?`You are out. ${who} ${hot.length>1?'have':'has'} the bomb.`:`${who||'Someone'} ${hot.length>1?'have bombs':'has the bomb'}. Run!`;
}
const names=ids=>ids.map(id=>id===mine?'You':people.get(id)?.name).filter(Boolean).join(' and ');
function explode(ids){
  for(const id of ids){
    const o=people.get(id);if(!o)continue;
    const own=id===mine,at=own&&body?new THREE.Vector3(body.p.x,body.p.y,body.p.z):o.bandit.root.position.clone(),d=own||!body?0:Math.hypot(at.x-body.p.x,at.y-body.p.y,at.z-body.p.z);
    if(!own&&!o.s)continue;
    bombs.boom(at);o.bandit.char();o.bandit.sqv-=5;
    if(own||d>=26)sample('boom',own?1:.45);else sample('boom',1,at);
    shake=Math.max(shake,calm.matches?.25:own?1.7:Math.max(0,1.5-d/11));fov+=own?14:Math.max(0,8-d*.6);
    if(own&&body){
      const ev=body.ev,a=yaw+(Math.random()-.5);body.put(body.p);body.ev=ev;
      body.v.x=Math.sin(a)*5;body.v.z=Math.cos(a)*5;body.v.y=11;body.fire(EV.pad);
    }
  }
}
function tickBomb(now){
  const box=$('#fuse'),live=mode==='bomb'&&phase==='play'&&fuse>0&&!!link;
  box.hidden=!live;
  if(!live){$('#heat').style.opacity=0;return 0}
  const left=Math.max(0,fuse-link.now()),secs=Math.min(left,fuseMs)/1000,self=people.get(mine),text=secs>=10?String(Math.ceil(secs)):secs.toFixed(1);
  if(box.lastChild.textContent!==text)box.lastChild.textContent=text;
  box.style.setProperty('--left',Math.min(1,left/fuseMs).toFixed(3));box.classList.toggle('late',secs<=5);box.classList.toggle('mine',!!self?.hot);
  $('#heat').style.opacity=self?.hot&&left<fuseMs?((calm.matches?.35:.2+.55*bombs.beat)*(1-.55*Math.min(1,secs/15))).toFixed(2):0;
  if(left>=fuseMs||left<=0)return left;
  if(now>=tickAt){
    tickAt=now+(secs>10?1000:secs>5?500:secs>2?250:125);
    for(const o of people.values())if(o.hot){if(o.id===mine)sample('bombTick',.8);else sample('bombTick',secs<5?.95:.7,o.bandit.root.position)}
  }
  if(now>=hissAt){hissAt=now+1050;for(const o of people.values())if(o.hot){if(o.id===mine)sample('bombFuse',.16);else sample('bombFuse',.42,o.bandit.root.position)}}
  return left;
}
let bannerT; const banner = (t, k = '') => { const b = $('#banner'); b.textContent = t; b.className = 'show ' + k; clearTimeout(bannerT); bannerT = setTimeout(() => (b.className = ''), 1900); };
function feed(t) { const l = el('li', { textContent: t }); $('#feed').prepend(l); while ($('#feed').children.length > 4) $('#feed').lastChild.remove(); setTimeout(() => l.remove(), 5000); }
const muted=new Set();let typing=false,typedAt=0,answerT=0,greeted=false;
const REFUSED={slow:'Slow down a little.',again:'You already said that.',blocked:'That message is not allowed.',muted:'You are muted.'};
const deviceId=()=>{let d=localStorage.getItem('bb-id');if(!d){d=crypto.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));localStorage.setItem('bb-id',d)}return d};
const banText=until=>until?`You are banned until ${new Date(until).toLocaleString()}.`:'You are banned from this game.';
let asking=false,tryKey='';
function askKey(){
  openChat();asking=true;
  const s=$('#say');s.type='password';s.placeholder='Owner key';s.setAttribute('aria-label','Owner key');
}
function order(raw){
  const [,word,rest='']=/^\/(\w+)\s*(.*)$/.exec(raw)||[],cmd=word?.toLowerCase(),boss=people.get(mine)?.owner;
  if(cmd==='owner'){
    if(rest.toLowerCase()==='off'){localStorage.removeItem('bb-owner');return link?.send({t:'owner',off:true})}
    return askKey();
  }
  if(!boss&&!(rank()===1&&cmd==='kick')||!['kick','ban','unban','bans'].includes(cmd))return line(boss?'Try /kick name, /ban name, /ban name 30m, /unban name or /bans.':'Try /mute name or /unmute name.');
  if(cmd==='bans')return link?.send({t:'bans'});
  if(!rest.trim())return line(`Type a name after /${cmd}.`);
  if(cmd==='unban')return link?.send({t:'unban',name:rest.trim()});
  const find=n=>[...people.values()].find(p=>p.name.toLowerCase()===n.trim().toLowerCase());
  let who=find(rest),mins=0;
  if(!who&&cmd==='ban'){const m=/^(.+?)\s+(\d{1,5})\s*([mhd])$/i.exec(rest);if(m){who=find(m[1]);mins=+m[2]*{m:1,h:60,d:1440}[m[3].toLowerCase()];if(!mins)return line('Use a time like 30m, 2h or 7d.')}}
  if(!who)return line('No player here has that name.');
  link?.send({t:cmd,id:who.id,mins,show:$('#hammerOn').checked});
}
let bossOpen=false;
const rank=()=>{const o=people.get(mine);return o?.owner?2:o?.mod?1:0};
const hex=n=>'#'+(n&0xffffff).toString(16).padStart(6,'0');
function showBoss(on){
  if(on&&(state!=='play'||!rank()))return;
  if(on===bossOpen)return;
  bossOpen=on;$('#boss').hidden=!on;
  if(!on)dailyPanel.open=false;
  if(on){clearInput();drawBoss();document.exitPointerLock?.()}
  else{typedAt=performance.now();document.activeElement?.blur();if(state==='play'&&!touchy)lockMouse()}
}
const dailyPanel=el('details',{}),dailyTitle=el('summary',{textContent:'Daily players'}),dailyBody=el('div',{});
dailyPanel.style.cssText='flex:none;background:#10231a;border-radius:8px;padding:10px 12px;color:#fff4d1';
dailyTitle.style.cssText='cursor:pointer;color:#ffce49;font-size:18px';
dailyPanel.append(dailyTitle,dailyBody);
$('#boss header').after(dailyPanel);
let dailyTimer;
function loadDaily(){
  if(!bossOpen||rank()!==2||!dailyPanel.open)return;
  dailyBody.textContent='Loading…';
  clearTimeout(dailyTimer);
  dailyTimer=setTimeout(()=>dailyBody.textContent='Could not load. Reopen to retry.',8000);
  link?.send({t:'daily'});
}
dailyPanel.ontoggle=loadDaily;
function showDaily(rows){
  clearTimeout(dailyTimer);
  if(!rows){dailyBody.textContent='Could not load. Reopen to retry.';return}
  dailyBody.replaceChildren();
  const wrap=el('div',{}),table=el('table',{});
  wrap.style.cssText='overflow:auto;max-height:210px;margin:10px 0';
  table.style.cssText='font:13px system-ui;width:100%;text-align:right;border-collapse:collapse;font-variant-numeric:tabular-nums';
  for(const [i,row] of [['UTC','All','Main','GitHub','Pages','StaticHost'],...rows].entries()){
    const tr=table.insertRow();
    for(const [j,value] of row.entries()){
      const cell=tr.insertCell();
      cell.textContent=value;
      cell.style.cssText='padding:6px 4px;white-space:nowrap;border-bottom:1px solid #ffffff20;'+(!j?'text-align:left;':'')+(!i?'position:sticky;top:0;background:#234632;':'')+(j===1?'color:#ffce49;font-weight:bold':'');
    }
  }
  wrap.append(table);
  dailyBody.append(wrap,el('small',{textContent:'Up to 30 days. Counts browsers joining a room. Switching sites or devices can count twice. Today is still in progress.'}));
}
function drawBoss(){
  const boss=rank(),top=boss===2;
  dailyPanel.hidden=!top;
  if(!top){dailyPanel.open=false;dailyBody.replaceChildren()}
  $('#bossopen').hidden=!boss;$('#boss').classList.toggle('helper',boss===1);$('#bossopen').textContent=$('#boss header b').textContent=top?'Owner menu':'Mod menu';$('#boss').setAttribute('aria-label',top?'Owner menu':'Mod menu');
  if(!top&&body&&!wings)body.soar=false;
  if(!boss){if(bossOpen)showBoss(false);return}
  if(!bossOpen)return;
  $('#soar').checked=!!body?.soar;$('#tagged').checked=myTag!==true;$('#tagged').disabled=myTag===undefined;$('#tagged').parentNode.title=myTag===undefined?'The game server needs an update for this':'';
  for(const b of document.querySelectorAll('#bosskinds [data-k]'))b.setAttribute('aria-pressed',String(b.dataset.k===kind));$('#hideOn').setAttribute('aria-pressed',String(kind==='hide'));$('#propOn').setAttribute('aria-pressed',String(kind==='prop'));for(const b of document.querySelectorAll('#live [data-ev]'))b.setAttribute('aria-pressed',String(event?.kind===b.dataset.ev));$('#eventOff').hidden=!event;$('#zeroG').setAttribute('aria-pressed',String(zero));$('#discoOn').setAttribute('aria-pressed',String(disco));$('#slowOn').setAttribute('aria-pressed',String(!!slow));$('#chaos').textContent=[...people.values()].some(o=>o.size!==1)?'Normal sizes':'Size chaos';$('#iceAll').textContent=[...people.values()].some(o=>o.ice)?'Unfreeze everyone':'Freeze everyone';
  const crowd=$('#crowd');
  for(const r of [...crowd.children])if(!people.has(+r.dataset.id))r.remove();
  for(const o of people.values()){
    let r=[...crowd.children].find(q=>+q.dataset.id===o.id);
    if(!r){
      const id=o.id,name=el('input',{maxLength:12,autocomplete:'off',spellcheck:false}),color=el('input',{type:'color'});
      const send=m=>link?.send({id,...m}),rename=()=>{const n=name.value.trim(),now=people.get(id)?.name;if(n&&n!==now)send({t:'edit',name:n});else name.value=now||''};
      name.setAttribute('aria-label','Name');color.setAttribute('aria-label','Color');
      name.onkeydown=e=>{if(e.key==='Enter')name.blur()};name.onblur=()=>{rename();setTimeout(drawBoss,600)};
      color.onchange=()=>send({t:'edit',c:parseInt(color.value.slice(1),16)});
      r=el('div',{className:'mate'},color,name);r.dataset.id=id;
      if(id!==mine){
        const act=(text,f,title)=>{const b=el('button',{className:'key small',textContent:text,title:title||''});b.onclick=()=>{f();b.blur()};return b},pw=(a,x={})=>link?.send({t:'power',act:a,id,...x}),flip=k=>()=>pw(k,{on:!people.get(id)?.[k]});
        const more=el('div',{className:'acts',hidden:true},act('Tag',()=>pw('tag')),act('Fling',()=>pw('fling')),act('Fly',flip('fly')),act('Freeze',flip('ice')),act('Giant',()=>pw('size',{size:people.get(id)?.size>1?1:1.9})),act('Tiny',()=>pw('size',{size:people.get(id)?.size<1?1:.45})),act('Bring here',()=>pw('bring')),act('Go to',()=>{const o=people.get(id);if(o?.s&&body){body.put({x:o.s.p.x+1.4,y:o.s.p.y+.4,z:o.s.p.z});showBoss(false)}}),act('Mute',flip('mute')),act('Make mod',flip('mod'),'Moderator until they leave this lobby'),act('Make seeker',()=>pw('hide'),'Start Hide and Seek with this player as the seeker'),act('Spotlight',()=>pw('spot',{on:spotOn!==id})));[1,2,4,5,6,7,9,10,11].forEach(i=>more.children[i].classList.add('own'));
        const open=act('More',()=>{more.hidden=!more.hidden;open.textContent=more.hidden?'More':'Less'});r.append(open);r.more=more;
      }
      if(id!==mine)for(const [text,m] of [['Kick',{t:'kick'}],['30m',{t:'ban',mins:30}],['Ban',{t:'ban'}]].map(([n,q])=>[n,q.t?{...q,get show(){return $('#hammerOn').checked}}:q])){
        let armed=0;
        const b=el('button',{className:'key small',textContent:text,title:text==='30m'?'Ban for 30 minutes':text==='Ban'?'Ban until you unban them':'Remove from this room'});
        b.onclick=()=>{
          if(performance.now()<armed){armed=0;return send(m)}
          armed=performance.now()+2500;b.textContent='Sure?';setTimeout(()=>{b.textContent=text},2500);
        };
        if(m.t==='ban')b.classList.add('own');r.append(b);
      }
      if(r.more)r.append(r.more);crowd.append(r);
    }
    if(r.more)for(const [i,k] of [[2,'fly'],[3,'ice'],[8,'mute']])r.more.children[i].setAttribute('aria-pressed',String(!!o[k]));if(r.more){r.more.children[4].setAttribute('aria-pressed',String(o.size>1));r.more.children[5].setAttribute('aria-pressed',String(o.size<1))}
    if(r.more){r.more.children[9].textContent=o.mod?'Remove mod':'Make mod';r.more.children[9].setAttribute('aria-pressed',String(!!o.mod));r.more.children[11].setAttribute('aria-pressed',String(spotOn===o.id))}r.classList.toggle('safe',!top&&(o.owner||o.mod));
    const [color,name]=r.children;color.disabled=name.disabled=!top;
    if(document.activeElement!==name)name.value=o.name;
    if(document.activeElement!==color)color.value=hex(o.color);
  }
}
$('#boss').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();showBoss(false)}});
$('#bossopen').onclick=()=>showBoss(true);$('#bossclose').onclick=()=>showBoss(false);
$('#tagged').onchange=e=>{const on=e.target.checked;localStorage.setItem('bb-quiet',on?'0':'1');link?.send({t:'badge',on});e.target.blur()};
$('#specNext').onclick=e=>{nextWatch(1);e.target.blur()};$('#specPrev').onclick=e=>{nextWatch(-1);e.target.blur()};
const power=(act,x={})=>link?.send({t:'power',act,...x});
for(const b of document.querySelectorAll('#bosskinds [data-k]'))b.onclick=()=>{power('mode',{kind:b.dataset.k});b.blur()};
for(const b of document.querySelectorAll('#live [data-ev]'))b.onclick=()=>{power('event',{kind:b.dataset.ev});b.blur();showBoss(false)};$('#eventOff').onclick=e=>{power('eventoff');e.target.blur()};
$('#hideOn').onclick=e=>{power('hide',{kind:'hide'});e.target.blur()};$('#propOn').onclick=e=>{power('hide',{kind:'prop'});e.target.blur()};$('#copy').onclick=e=>{e.target.blur();act2()};$('#discoOn').onclick=e=>{power('disco',{on:!disco});e.target.blur()};$('#chaos').onclick=e=>{power('chaos');e.target.blur()};$('#slowOn').onclick=e=>{power('slow',{on:true});e.target.blur()};
$('#again').onclick=e=>{power('again');e.target.blur()};$('#tagAll').onclick=e=>{power('tag',{all:true});e.target.blur()};$('#flingAll').onclick=e=>{power('fling',{all:true});e.target.blur()};
$('#iceAll').onclick=e=>{power('ice',{all:true,on:![...people.values()].some(o=>o.ice)});e.target.blur()};$('#zeroG').onclick=e=>{power('zero',{on:!zero});e.target.blur()};
$('#shoutForm').onsubmit=e=>{e.preventDefault();const i=$('#shoutText'),text=i.value.trim();if(text){power('say',{text});i.value=''}};
$('#hammerOn').checked=localStorage.getItem('bb-hammer')!=='0';$('#hammerOn').onchange=e=>{localStorage.setItem('bb-hammer',e.target.checked?'1':'0');e.target.blur()};
let shoutT;
function shout(text){const b=$('#shout');b.replaceChildren(el('b',{textContent:'Announcement'}),el('span',{textContent:text}));b.hidden=false;b.classList.remove('in');void b.offsetWidth;b.classList.add('in');clearTimeout(shoutT);shoutT=setTimeout(()=>{b.hidden=true},6500);sample('win',.4)}
$('#soar').onchange=e=>{if(body)body.soar=e.target.checked&&!!people.get(mine)?.owner;e.target.blur()};
function line(text,name,color,owner,mod){
  const log=$('#chatlog'),row=el('p',{className:name?'':'info'});
  if(owner)row.append(el('b',{textContent:'[OWNER]',className:'boss'}),' ');
  else if(mod)row.append(el('b',{textContent:'[MOD]',className:'helper'}),' ');
  if(name)row.append(el('b',{textContent:name+':',style:`color:${color}`}),' ');
  row.append(text);log.append(row);
  while(log.children.length>50)log.firstChild.remove();
  log.scrollTop=log.scrollHeight;
  setTimeout(()=>row.classList.add('old'),9000);
}
function openChat(){
  if(state!=='play'||typing)return;
  clearInput();typing=true;
  $('#chat').classList.add('open');$('#say').value='';$('#say').focus();
  $('#chatlog').scrollTop=$('#chatlog').scrollHeight;
  if(!greeted){greeted=true;line('Enter sends, Esc closes. Type /mute and a name to hide someone. Keep your real name and address private.')}
}
function closeChat(){
  if(!typing)return;
  typing=false;typedAt=performance.now();
  if(asking){const s=$('#say');asking=false;s.value='';s.type='text';s.placeholder='Say something';s.setAttribute('aria-label','Chat message')}
  $('#chat').classList.remove('open');$('#say').blur();
}
function speak(){
  const raw=$('#say').value.trim(),secret=asking,hush=/^\/(mute|unmute)\s+(.+)$/i.exec(raw);
  closeChat();
  if(!raw)return;
  if(secret){tryKey=raw;return link?.send({t:'owner',key:raw})}
  if(hush){
    const name=hush[2].trim().toLowerCase(),who=[...people.values()].find(p=>p.id!==mine&&p.name.toLowerCase()===name);
    if(!who)return line('No player here has that name.');
    const hide=hush[1].toLowerCase()==='mute';
    muted[hide?'add':'delete'](who.id);
    return line(hide?`You will not see messages from ${who.name}.`:`You can see messages from ${who.name} again.`);
  }
  if(raw[0]==='/')return order(raw);
  if(!cleanChat(raw))return line(REFUSED.blocked);
  link?.send({t:'chat',text:raw});
  clearTimeout(answerT);answerT=setTimeout(()=>{if(state==='play')line('This server does not have chat yet.')},3000);
}
$('#say').addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();speak()}
  else if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();closeChat()}
});
$('#say').addEventListener('blur',closeChat);
$('#talk').onclick=openChat;
function on(m) {
  if(m.t==='sky'){setSky(m.sky);return}
  if(m.t==='snow'){
    const o=people.get(m.id);
    if(o)o.bandit.snow=m;
    if(m.action==='pick'){
      if(m.id===mine)sample('snow',.78);
      else if(o?.s)sample('snow',.55,o.s.p);
    }
    return;
  }
  if(m.t==='chat'){
    if(m.id===mine)clearTimeout(answerT);
    if(muted.has(m.id))return;
    return line(String(m.text),String(m.name),BLUE,m.owner===true,m.mod===true);
  }
  if(m.t==='shout'){shout(String(m.text).slice(0,80));return line('Announcement: '+String(m.text).slice(0,80))}
  if(m.t==='event'){if(m.off){if(event)setEvent(null);if(state==='play'&&m.kind!=='horror')banner(`${TITLES[m.kind]||'Event'} is over`)}else{const {t:_,...e}=m;setEvent(e);if(e.kind==='giant'&&e.by===mine)note('You are about to grow!')}return}
  if(m.t==='boss'){beast=m;return}
  if(m.t==='ammo'){ammo={mag:m.mag,spare:m.spare,end:m.load?performance.now()+m.load:0};if(m.plus&&state==='play'){const b=$('#ammo');b.dataset.plus='+'+m.plus;b.classList.remove('got');void b.offsetWidth;b.classList.add('got');sample('reload',.35)}return}
  if(m.t==='load'){const o=people.get(m.id);if(o){o.loadMs=m.ms;o.loadEnd=performance.now()+m.ms}sample('reload',m.id===mine?.8:.35,m.id===mine?null:o?.s?.p);return}
  if(m.t==='film'){show?.film?.take(m);return}
  if(m.t==='found'){show?.film?.tab.found(m);return}
  if(['hoops','bucket','clank','swat','swipe','stolen','slowpoke','hoopover'].includes(m.t)){show?.hoop?.take(m,showCtx());return}
  if(m.t==='race'){show?.race?.score(m.marks);return}
  if(m.t==='raceover'){const r=show?.race;if(r){r.score(m.marks);r.over=m.marks;const i=m.marks.findIndex(q=>q[0]===mine);if(state==='play'){banner(i<0?'The race is over!':i===0?'You won the race!':`You finished ${i+1}${['st','nd','rd'][i]||'th'}!`,i===0?'win':'');if(i===0){sample('win',.7);cheer=performance.now()+2500}}[...m.marks].slice(0,4).reverse().forEach((q,k,l)=>feed(`${l.length-k}. ${people.get(q[0])?.name||'?'} ${q[2]?(q[2]/1000).toFixed(1)+' s':'did not finish'}`))}return}
  if(m.t==='part'){if(event)event.gone=m.gone;return}
  if(m.t==='raid'){show?.troop(m);return}
  if(m.t==='bolt'){show?.bolt(m);return}
  if(m.t==='pew'){show?.pew(m,showCtx());return}
  if(m.t==='wave'){if(state==='play'){banner(m.last?'The alien leader is here!':`Wave ${m.n} of ${m.of}!`,'hot');sample('alien',.8)}return}
  if(m.t==='hearts'){const o=people.get(m.id);if(m.id===mine){hearts=m.n;if(m.n)note(`Hit! ${m.n} ${m.n===1?'heart':'hearts'} left`)}return}
  if(m.t==='gone'){const o=people.get(m.id),sea=event?.kind==='tsunami',wind=event?.kind==='tornado';if(o)feed(wind?`${o.name} got taken by the tornado`:sea?`${o.name} got washed away`:`${o.name} got knocked out`);if(m.id===mine){banner(wind?'The tornado got you!':sea?'The water got you!':'Knocked out!','hot');sample(sea?'splash':'tagged',.8);shake=1}return}
  if(m.t==='back'){if(m.id===mine){hearts=3;banner('You are back in!','win')}return}
  if(m.t==='tideover'){if(state==='play'){const me1=m.ids.includes(mine);const n=event?.kind||'storm';banner(me1?`You survived the ${n}!`:m.ids.length?`${m.ids.length} survived!`:`The ${n} got everyone!`,m.ids.length?'win':'hot');if(m.ids.length)sample('win',.7);if(me1)cheer=performance.now()+2500}return}
  if(m.t==='raidover'){if(show)show.raidDone=true;if(state==='play'){banner(m.won?'You beat the aliens!':'The aliens got away!',m.won?'win':'hot');if(m.won){sample('win',.8);cheer=performance.now()+2500}}return}
  if(m.t==='ouch'){if(beast)beast.hp=m.hp;show?.ouch(showCtx());if(m.by===mine)note(m.hp?'Hit!':'Final hit!');return}
  if(m.t==='prop'){const o=people.get(m.id);if(o)o.as=m.as;if(m.id===mine)sample('poof',.7);return}
  if(m.t==='disco'){if(state==='play')banner(m.on?'Disco time! Everyone dance!':'Disco is over',m.on?'win':'');return}
  if(m.t==='slow'){if(state==='play'){banner(m.on?'Slow motion':'Back to normal speed');if(m.on)sample('whoosh',.7)}return}
  if(m.t==='chaos'){if(state==='play'){banner(m.on?'Size chaos!':'Normal sizes again',m.on?'win':'');sample('poof',.8)}return}
  if(m.t==='found'){
    if(m.over){phase='over';const won=m.ids.includes(mine)||!m.ids.length&&m.by===mine;if(state==='play'){banner(m.ids.length?(m.ids.includes(mine)?'You stayed hidden! You win!':`${names(m.ids)} stayed hidden!`):m.by===mine?'You found everyone!':'Everyone was found!',won?'win':'');sample('win',.7);if(won)cheer=performance.now()+2500}return}
    const a=people.get(m.by),b=people.get(m.id);if(!a||!b)return;if(m.horror){feed(`The monster got ${b.name}`);if(m.id===mine){banner('It got you!','hot');show?.scare(a.bandit);sample('scream',.9)}else{if(m.by===mine)banner(`Got ${b.name}!`);sample('scream',.5,b.bandit.root.position)}return}feed(`${a.name} found ${b.name}`);if(m.id===mine){banner('You were found!','hot');shake=.8}else if(m.by===mine)banner(m.left?`Found ${b.name}! ${m.left} left`:`Found ${b.name}!`,'win');sample('tagged',.7,m.id===mine?null:b.bandit.root.position);return;
  }
  if(m.t==='zero'){float(m.on===true);if(state==='play'){banner(m.on?'ZERO GRAVITY!':'Gravity is back',m.on?'win':'');sample(m.on?'lavaRise':'bombLand',.5)}return}
  if(m.t==='fling'){const o=people.get(m.id);if(m.id===mine&&body&&Array.isArray(m.v)&&m.v.every(Number.isFinite)&&show?.race?.inside&&show.race.fling(m.v,showCtx())){fov+=10;note('The owner flung your '+(event?.kind==='ski'?'skis!':'kart!'))}else if(m.id===mine&&body&&Array.isArray(m.v)&&m.v.every(Number.isFinite)){const ev=body.ev;body.put(body.p);body.ev=ev;[body.v.x,body.v.y,body.v.z]=m.v;body.mode='air';body.fire(EV.pad);shake=1.2;fov+=10;note('The owner flung you!')}if(o)feed(`${o.name} got flung`);sample('boom',.35,m.id===mine?null:o?.bandit.root.position);return}
  if(m.t==='put'){if(body&&Array.isArray(m.p)&&m.p.every(Number.isFinite)){body.put({x:m.p[0],y:Math.max(m.p[1],ground(m.p[0],m.p[2])+.5),z:m.p[2]});note('The owner brought you here')}return}
  if(m.t==='zap'){for(const id of m.ids)people.get(id)?.bandit.fire?.(2);if(m.ids.includes(mine)){banner(mode==='bomb'?'You have the bomb!':'You got tagged!','hot');shake=.8}feed(m.ids.length>1?'The owner tagged everyone':`A moderator tagged ${people.get(m.ids[0])?.name||'someone'}`);sample('tagged',.6);return}
  if(m.t==='burn'){
    for(const id of m.ids){const o=people.get(id);if(!o)continue;feed(`${o.name} fell in the lava`);const at=id===mine&&body?body.p:o.bandit.root.position;lava?.splash(at,true);o.bandit.char?.();sample('lavaOut',id===mine?1:.7,id===mine?null:at)}
    if(m.ids.includes(mine)){banner('You touched the lava!','hot');shake=1.3}else if(state==='play'&&m.left>1)banner(`${m.left} left`);return;
  }
  if(m.t==='dry'){phase='over';const o=people.get(m.id),many=m.ids?.length>1;if(many){if(state==='play'){const me1=m.ids.includes(mine);banner(me1?'You survived!':`${m.ids.length} survived!`,'win');sample('win',.7);if(me1)cheer=performance.now()+2500}return}if(state==='play'){banner(m.id===mine?'You survived!':o?`${o.name} survived!`:`The lava won after ${clock(m.ms)}`,o?'win':'hot');if(o)sample('win',.7);if(m.id===mine)cheer=performance.now()+2500}return}
  if(m.t==='hammer'){
    const a=people.get(m.by),b=people.get(m.id);if(!a||!b||state!=='play'||cine)return;closeWheel();showBoss(false);closeChat();document.exitPointerLock?.();root.dataset.cine='on';$('#cineName').textContent=b.name;const word=m.word==='kick'?'kick':'ban';$('#cineWord').textContent=word==='kick'?'KICKED':'BANNED';
    cine=new BanShow(scene,{word,by:{id:m.by,look:a.bandit.look},who:{id:m.id,look:b.bandit.look},at:m.at,start:performance.now()-Math.max(0,Math.min(900,link.now()-m.now)),ms:m.ms,sound:(id,l)=>sample(id,l),shake:v=>{if(!calm.matches)shake=Math.max(shake,v)}});return;
  }
  if(m.t==='note'){if(show?.film?.importing){show.film.failed(String(m.text));if(!show.film.tab.open)note(String(m.text));return}if(bossOpen)note(String(m.text));return line(String(m.text))}
  if(m.t==='kicked')return quit(m.ban?banText(m.until):'You were kicked from the room.');
  if(m.t==='daily'){if(rank()===2)showDaily(m.rows);return}
  if(m.t==='owner'){
    if(m.ok&&tryKey)localStorage.setItem('bb-owner',tryKey);
    if(m.ok&&localStorage.getItem('bb-quiet')==='1')link?.send({t:'badge',on:false});
    tryKey='';
    return line(m.ok?'You are the owner. Press O for the owner menu, or try /kick name, /ban name, /ban name 30m, /unban name or /bans.':m.off?'Owner mode is off.':'That key is not right.');
  }
  if(m.t==='chatno'){clearTimeout(answerT);return line(REFUSED[m.why]||REFUSED.blocked)}
  if (m.t === 'you') { mine = m.id; me.shown = m.name; code = m.code; } else if (m.t === 'room') roster(m);
  else if (m.t === 'round' && m.mode === 'bomb') {
    mode='bomb';phase='play';cheer=0;
    if(state==='play')setTimeout(()=>{if(mode!=='bomb'||state!=='play')return;const own=m.ids.includes(mine);banner(own?'You have the bomb!':`${names(m.ids)} ${m.ids.length>1?'have bombs':'has the bomb'}!`,own?'hot':'')},30);
  }
  else if(m.t==='drop')banner(m.ids.includes(mine)?'You have the bomb!':`${names(m.ids)} got the bomb!`,m.ids.includes(mine)?'hot':'');
  else if(m.t==='boom'){
    phase='boom';explode(m.ids);
    for(const id of m.ids)feed(`${people.get(id)?.name||'Someone'} exploded`);
    banner(m.ids.includes(mine)?'BOOM! You are out':`BOOM! ${names(m.ids)} exploded`,'hot');
  }
  else if(m.t==='win'){
    phase='over';
    setTimeout(()=>{
      const o=people.get(m.id);if(!o||mode!=='bomb'||phase!=='over'||state!=='play')return;
      banner(m.id===mine?'You win!':`${o.name} wins!`,'win');bombs.party(o.bandit.root.position);sample('win',.7);
      if(m.id===mine)cheer=performance.now()+2500;
    },1500);
  }
  else if(m.t==='round'&&m.mode==='lava'){mode='lava';phase='play';cheer=0;if(state==='play')setTimeout(()=>{if(mode==='lava'&&state==='play'){banner('The floor is lava! Climb!','hot');sample('lavaRise',.9)}},30)}
  else if(m.t==='round'&&(m.mode==='hide'||m.mode==='prop'||m.mode==='horror'||m.mode==='event')){mode=m.mode;phase='play';cheer=0;if(state==='play')setTimeout(()=>{if(mode==='horror'&&state==='play')banner(m.id===mine?'You are the monster!':'Something is watching you…','hot');else if(sneaky()&&state==='play')banner(m.id===mine?'You are the seeker!':mode==='prop'?'Prop Hunt! Become something!':'Hide and Seek! Go hide!',m.id===mine?'hot':'')},30)}
  else if (m.t === 'round') { $('#combo').hidden=true;combo=0;dodge=null;mode = m.mode; if (state === 'play') setTimeout(() => { const p = people.get(mine); if (mode === 'free') return banner('Free roam'); banner(p?.hot ? (mode==='tag'?'You\'re it!':'You start lava!') : mode === 'tag' ? 'Tag! Run!' : 'Infection! Run!', p?.hot ? 'hot' : ''); }, 30); }
  else if(m.t==='ankles'){
    const a=people.get(m.by),b=people.get(m.id);if(!a||!b)return;
    feed(`${a.name} broke ${b.name}'s ankles`);
    b.bandit.stumbleAt=performance.now();
    if(m.by===mine&&prefs.comboFx==='on'){
      const now=performance.now();combo=now-comboAt<12000?combo+1:1;comboAt=now;
      $('#combo').textContent='ANKLE BREAKER  ×'+combo;$('#combo').hidden=false;
    }
    if(m.by!==mine){a.bandit.ankles(b.bandit);sample('ankles',.5,a.bandit.root.position)}
  }
  else if (m.t === 'over') { banner(`Everyone tagged in ${clock(m.ms)}`);sample('everyone'); }
  else if (m.t === 'tag') { const a = people.get(m.by), b = people.get(m.id); if (!a || !b) return; a.bandit.strike(b.bandit);
    if(m.id===mine){combo=0;dodge=null;$('#combo').hidden=true}
    if(mode==='bomb'){
      feed(`${a.name} passed the bomb to ${b.name}`);bombs.pass(m.by,m.id,a.bandit.root.position);tickAt=performance.now()+300;
      sample('bombPass',m.id===mine||m.by===mine?1:.8,m.id===mine||m.by===mine?null:b.bandit.root.position);
      if(m.id===mine){banner('You have the bomb! Pass it!','hot');shake=.7}else if(m.by===mine)banner('Passed it! Now run');
      return;
    }
    feed(`${a.name} tagged ${b.name}`); const taggedAt=performance.now(),actor=b.bandit;
    const sad=taggedAt<actor.slideUntil;
    if(sad){actor.cryAt=taggedAt;actor.slideUntil=0}
    sample(sad?'ohNo':'tagged',m.id===mine?1:.7,m.id===mine?null:actor.root.position); if (m.id === mine) { banner('Tagged! You are faster now', 'hot'); shake = 1;  } else if (m.by === mine) { banner(mode === 'tag' ? 'Got them! Now run' : 'Got them!'); } }
  else if (m.t === 'snap') for (const [id, ...s] of m.s) { if (id === mine) continue; const o = people.get(id); if (!o) continue; o.buf.push({ at: m.n, s }); if (o.buf.length > 20) o.buf.shift(); }
}

const calm=matchMedia('(prefers-reduced-motion: reduce)'),bombs=new Bombs(scene,calm);
const beforeSign=new Set(scene.children);const sign=world.board?new Board(scene,world.board):null;const signParts=scene.children.filter(o=>!beforeSign.has(o));const showCtx=()=>Object.assign(showWorld,{now:link?.now()||0,body,mine,people,cam,props,out:ghost()});
const taps=[];
let juke=null;
const jukeKeys={KeyZ:'slide',KeyQ:'left',KeyE:'right',KeyG:'fake',KeyX:'back',KeyV:'spin'};
const VIEWS=[['near','Close camera'],['far','Far camera'],['eyes','First person'],['front','Front camera']];
let eyes=0,emote=null,hintT=0,hint='';
if(!VIEWS.some(v=>v[0]===me.view))me.view='near';
for(const [id,title] of VIEWS)$('#cameraView').add(new Option(title,id));
$('#cameraView').value=me.view;
$('#cameraView').onchange=e=>{me.view=e.target.value;keep()};
const note=t=>{hint=t;hintT=performance.now()+1300};
function nextView(){
  me.view=VIEWS[(VIEWS.findIndex(v=>v[0]===me.view)+1)%VIEWS.length][0];
  $('#cameraView').value=me.view;keep();note(VIEWS.find(v=>v[0]===me.view)[1]);
}
const wheel={open:false,at:-1,x:0,y:0,since:0};
const slices=EMOTES.map(([id,name],i)=>{
  const a=i/EMOTES.length*Math.PI*2,b=el('button',{className:'slice',onclick:e=>{e.stopPropagation();perform(i)},onpointerenter:()=>{if(!document.pointerLockElement)pickSlice(i)}});
  b.append(el('canvas',{width:132,height:132}),el('span',{textContent:name}));
  b.style.setProperty('--x',Math.sin(a).toFixed(3));b.style.setProperty('--y',(-Math.cos(a)).toFixed(3));
  return b;
});
$('#wheel').append(...slices);
function pickSlice(i){wheel.at=i;slices.forEach((b,k)=>b.classList.toggle('on',k===i))}
function openWheel(){wheel.open=true;wheel.x=wheel.y=0;wheel.since=performance.now();pickSlice(-1);$('#wheel').hidden=false}
function closeWheel(){wheel.open=false;pickSlice(-1);$('#wheel').hidden=true}
function perform(i){
  closeWheel();
  if(i<0||!body)return;
  if(body.mode!=='ground')return note('Stand on something to emote');
  emote=EMOTES[i][0];
}
function steerWheel(dx,dy){
  wheel.x+=dx;wheel.y+=dy;
  const l=Math.hypot(wheel.x,wheel.y),most=110;
  if(l>most){wheel.x*=most/l;wheel.y*=most/l}
  if(l>28)pickSlice((Math.round(Math.atan2(wheel.x,-wheel.y)/(Math.PI*2)*slices.length)+slices.length)%slices.length);
}
$('#code').addEventListener('input',()=>{prepare();sample('keyboard')});
const easier=$('#easy');
easier.checked=false;
const rings=[0,1].map(()=>{
  const m=new THREE.Mesh(new THREE.RingGeometry(.84,1,40),new THREE.MeshBasicMaterial({color:0xffef99,depthTest:false,depthWrite:false,transparent:true}));
  m.renderOrder=99;m.visible=false;scene.add(m);return m;
});
const marker=new THREE.Group();
{
  const m=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false,depthWrite:false,transparent:true});
  for(const [g,c,o] of [[new THREE.RingGeometry(.72,1.12,36),0x17301f,97],[new THREE.RingGeometry(.8,1.04,36),0x8dff7a,98],[new THREE.CircleGeometry(.26,20),0x8dff7a,98]]){
    const q=new THREE.Mesh(g,m(c));q.renderOrder=o;marker.add(q);
  }
  marker.userData.at=new THREE.Vector3();marker.visible=false;scene.add(marker);
}
const keys = new Set(), stick = { x: 0, y: 0 }; let jumpTouch = false;
const playKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => { if(e.code==='Escape'&&state==='play'&&!typing&&!bossOpen&&!wheel.open&&!document.pointerLockElement&&$('#pause').hidden){
    clearInput();$('#pause').hidden=false;return;
  }
  if ($('#friendsPanel').open || typing || state !== 'play' || !$('#pause').hidden || (e.repeat&&!keys.has(e.code))) return; if (playKeys.includes(e.code)) e.preventDefault(); if(e.code==='Space'&&!e.repeat&&!keys.has(e.code))taps.push(e.timeStamp);
if(e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();return show?.armed?void fire():useSnow()}
if(e.code==='KeyO'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&rank()){e.preventDefault();return showBoss(!bossOpen)}
if(e.code==='KeyT'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();return openChat()}
if(e.code==='KeyR'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&show?.armed){link.send({t:'reload'});return}
if(e.code==='KeyC'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)nextView();
if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey){if(wheel.open)perform(wheel.at);else openWheel()}
if(wheel.open&&/^Digit[1-8]$/.test(e.code))perform(+e.code[5]-1);
if(show?.film?.inside&&!e.repeat&&!e.ctrlKey&&!e.metaKey){const f=show.film;if(e.code==='KeyE'){f.toggle(showCtx());return}if(e.code==='KeyQ'){e.preventDefault();clearInput();f.tab.show(!f.tab.open,showCtx());return}if(e.code==='Escape'&&f.tab.open){f.tab.wide?f.tab.fill(false):f.tab.show(false);return}if(e.code==='KeyF'&&f.tab.open){e.preventDefault();f.tab.fill(!f.tab.wide);return}}
if(show?.hoop?.inside&&!e.repeat&&e.code==='KeyE'){show.hoop.pass(showCtx());return}
if(show?.race?.inside&&!e.repeat&&!e.ctrlKey&&!e.metaKey){if(e.code==='KeyE'){show.race.toggle(showCtx());return}if(e.code==='KeyG'&&people.get(mine)?.owner){flingKart();return}}
if(jukeKeys[e.code]&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)juke=jukeKeys[e.code];
keys.add(e.code); if (e.code === 'KeyM' && !e.repeat) { hush(); mutes(); } if(watchFrom&&!e.repeat){if(['ArrowRight','KeyD','Space'].includes(e.code))nextWatch(1);if(['ArrowLeft','KeyA'].includes(e.code))nextWatch(-1)} });
addEventListener('keyup', (e) => { keys.delete(e.code); if(e.code==='KeyF'&&wheel.open&&(wheel.at>=0||performance.now()-wheel.since>350))perform(wheel.at); }); function clearInput(){
  keys.clear(); taps.length=0; juke=emote=null; closeWheel(); jumpTouch=false; drag=null;
  $('#stick').onpointercancel();
  if(body){
    body.buf=body.grab=body.held=0;
    body.was=body.holding=false;
    body.juke=body.want=body.feint=body.emote=null;
    if(body.mode==='ground')body.v.x=body.v.y=body.v.z=0;
    if(body.beat)delete body.beat.input;
  }
}
addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()});
let held=false;
function lockMouse(){
  if(state==='play'){pauseTab(false);$('#pause').hidden=true;$('#intro').open=false;}
  if(touchy||state!=='play'||document.pointerLockElement===canvas)return;
  try{canvas.requestPointerLock?.()?.catch?.(()=>{})}catch{}
}
const turn = (dx, dy, k) => { if(Math.abs(dx)>.5)lookT=performance.now();k*=prefs.sensitivity/100*(1-.5*scope);if(prefs.invertY==='on')dy=-dy;yaw -= dx * k; pitch = Math.max(-1.15, Math.min(1.25, pitch + dy * k)); };
let drag = null; canvas.addEventListener('pointerdown', (e) => { wake(); if (state !== 'play') return; if(mode==='prop'&&!wheel.open&&document.pointerLockElement===canvas&&e.button===0)act2(); if(wheel.open&&(document.pointerLockElement||e.pointerType!=='mouse')){perform(wheel.at);return} if (e.pointerType === 'mouse') lockMouse(); if (!drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try{canvas.setPointerCapture(e.pointerId)}catch{} } });
canvas.addEventListener('pointermove', (e) => { if (state !== 'play') return; if (document.pointerLockElement) return; if (drag?.id === e.pointerId) { turn(e.clientX - drag.x, e.clientY - drag.y, 0.006); drag.x = e.clientX; drag.y = e.clientY; } });
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, (e) => { if (drag?.id === e.pointerId) drag = null; });
canvas.addEventListener('wheel', (e) => { if (state === 'play') view = Math.max(2.6, Math.min(8, view + e.deltaY * 0.004)); }, { passive: true });
document.addEventListener('mousemove',e=>{
  if(state==='play'&&document.pointerLockElement===canvas){if(wheel.open)steerWheel(e.movementX,e.movementY);else turn(e.movementX,e.movementY,.0024)}
});
document.addEventListener('pointerlockchange',()=>{
  drag=null;
  const lost=held&&state==='play'&&!document.pointerLockElement&&!touchy;
  held=document.pointerLockElement===canvas;
  if(lost){if($('#pause').hidden)pauseTab(false);clearInput();$('#intro').open=false;}
  $('#pause').hidden=!lost||typing||bossOpen||performance.now()-typedAt<400;
  if(lost)closeChat();
});
{ const pad = $('#stick'), knob = pad.firstElementChild; let id = null; const mv = (e) => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.style.translate = `${stick.x * 34}px ${stick.y * 34}px`; }; pad.onpointerdown = (e) => { id = e.pointerId; pad.setPointerCapture(id); mv(e); }; pad.onpointermove = (e) => { if (e.pointerId === id) mv(e); }; pad.onlostpointercapture = pad.onpointerup = pad.onpointercancel = () => { id = null; stick.x = stick.y = 0; knob.style.translate = ''; }; $('#juke').onpointerdown = () => { juke = stick.y > .5 ? 'back' : stick.x < -.5 ? 'left' : stick.x > .5 ? 'right' : 'slide'; }; $('#emote').onclick = () => wheel.open ? closeWheel() : openWheel(); $('#camera').onclick = nextView; const j = $('#jump'); j.onpointerdown = (e) => { j.setPointerCapture(e.pointerId); jumpTouch = true;taps.push(e.timeStamp); }; j.onlostpointercapture = j.onpointerup = j.onpointercancel = () => (jumpTouch = false); }
function input() {
  const k = (...a) => a.some((c) => keys.has(c)); let f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - stick.y, r = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + stick.x; const l = Math.max(1, Math.hypot(f, r)); f /= l; r /= l;
  return { x: -Math.sin(yaw) * f + Math.cos(yaw) * r, z: -Math.cos(yaw) * f - Math.sin(yaw) * r, run:k('ShiftLeft','ShiftRight')||Math.hypot(stick.x,stick.y)>.86,jump: k('Space') || jumpTouch };
}

const mutes=()=>{$('#mute').value=quiet?'off':'on'};
$('#mute').onchange=()=>{wake();hush();mutes()};mutes();
async function enter(kind) {
  if (state !== 'menu' || !nameOK()) return; prepare(); state = 'joining'; roomEasy=false;const pick=me.kind;asked=kind==='join'?'':pick;const hi = { name: me.name, top: tallest(), dev: deviceId(), key: localStorage.getItem('bb-owner') || undefined, quiet: localStorage.getItem('bb-quiet') === '1', look: look(),create:kind==='make',kind:kind==='join'?undefined:pick,easy:kind==='make'&&easier.checked }; root.classList.add('busy');
  try {
    { say('Finding a room...'); let c = kind === 'join' ? $('#code').value.trim().toUpperCase() : kind === 'make' ? newCode() : await quick(pick); if (!/^[A-Z]{4,6}$/.test(c)) { state = 'menu'; root.classList.remove('busy'); return say('A room code is 4 to 6 letters.', true); } link = await online(hi, on, c, kind === 'quick', () => quit('You lost connection to the room.')); }
  } catch (e) { state = 'menu'; root.classList.remove('busy'); return say(e.message === 'banned' ? banText(e.until) : e.message === 'full' ? 'That room is full.' : 'Could not reach the game server. Please retry.', true); }
  root.classList.remove('busy'); say(''); taps.length=0;acc=0;body = new Body(spawn(mine-1)); yaw = Math.atan2(body.p.x, body.p.z); pitch = 0.2; state = 'play';ambience(true); document.body.prepend(canvas);root.dataset.on = 'play';size(); document.activeElement?.blur(); lockMouse(); board();
}
function quit(why = '') { if (state !== 'play') return; take.finish();tools.boxes(people,false);combo=0;dodge=null;tauntT=0;$('#combo').hidden=true;
  if(event)setEvent(null);beast=null;flood=null;disco=false;slow=spotOn=hideAt=0;float(false);wings=iced=false;closeChat();host=0;pauseTab(false);$('#timePanel').hidden=$('#filmPanel').hidden=true;setSky('auto');bombs.clear();fuse=cheer=0;kind='classic';mode='free';model.out=false;model.soot=0;$('#fuse').hidden=true;$('#heat').style.opacity=0;model.snow=null;tickSnow(Infinity);bossOpen=false;$('#boss').hidden=$('#bossopen').hidden=true;$('#crowd').replaceChildren();clearTimeout(answerT);muted.clear();$('#chatlog').replaceChildren(); state = 'menu'; ambience(false);link?.close(); link = null; body = null; for (const [id, o] of people) { crown(o, false); if (id !== mine) o.bandit.free(); } people.clear(); sign?.show('','free',false,[]); $('#roster-text').textContent=''; model.hot = false; clearInput(); document.exitPointerLock?.(); $('#pause').hidden = true; $('#feed').replaceChildren(); $('#preview').append(canvas);root.dataset.on = 'menu';size();easier.checked=false;model.dress(look());say(why, !!why); menu(); }
$('#quick').onclick = () => enter('quick'); $('#make').onclick = () => enter('make'); $('#join').onclick = () => enter('join'); $('#code').onkeydown = (e) => { if (e.key === 'Enter') enter('join'); }; nameBox.onkeydown = (e) => { if (e.key === 'Enter') enter($('#private').hidden?'quick':'make'); }; $('#leave').onclick = $('#leave2').onclick = () => quit(); $('#back').onclick = lockMouse;
if (!HOST) { for (const s of ['#quick', '#make', '#join', '#code']) $(s).disabled = true; $('#soon').hidden = false; }
if (from) $('#home').href = './?game=' + (from === 'gilla' ? 'gilla' : 'gtag');

const mix = (a, b, t) => a + (b - a) * t;
function remote(o, now) {
  const b = o.buf; if (!b.length) return null; const t = now - 130; let i = b.length - 1; while (i > 0 && b[i].at > t) i--; const a = b[i], c = b[Math.min(i + 1, b.length - 1)], u = c === a ? 0 : Math.max(0, Math.min(1, (t - a.at) / (c.at - a.at))), late = c === a ? Math.max(0, Math.min(0.15, (t - a.at) / 1000)) : 0, s = a.s, q = c.s, far = Math.hypot(q[0] - s[0], q[2] - s[2]) > 5, m = (k) => (far ? q[k] : mix(s[k], q[k], u)), l = u > 0.5 ? q : s;
  const st = o.s || (o.s = { p: {}, v: {}, n: {}, h: {} }); st.p.x = m(0) + s[3] * late; st.p.y = m(1); st.p.z = m(2) + s[5] * late; st.v.x = m(3); st.v.y = m(4); st.v.z = m(5); st.yaw = l[6]; st.slide=l[7]===28||l[7]===29?{stairs:l[7]===29,t:s[7]===q[7]?m(11):l[11]}:null; st.juke = readJuke(l[7]); st.emote = readEmote(l[7]); st.camp = l[7] === CAMP; st.feint = readFeint(l); st.mode = st.slide?'ground':st.feint ? st.feint.kind === 'branch' ? 'ground' : 'climb' : st.juke || st.emote || st.camp ? 'ground' : l[7] === DUO ? 'climb' : MODES[l[7]] || 'air'; st.duo = l[7] === DUO; st.n.x = l[8]; st.n.y = l[9]; st.n.z = l[10]; st.h.x = l[11]; st.h.y = l[12]; st.h.z = l[13]; st.ev=l[14];st.soar=l[7]===30;st.ride=l[7]===31?'kart':l[7]===32?'ski':null;if(st.ride)st.mode='ground';
  if(s.length===18&&q.length===18){
    st.viewYaw=s[15]+Math.atan2(Math.sin(q[15]-s[15]),Math.cos(q[15]-s[15]))*u;
    st.viewPitch=m(16);st.hand=l[17]<0?-1:1;
  }
  return st;
}
let dodge=null,tauntT=0,combo=0,comboAt=-Infinity;
function dodged(now){
  const p=body.p;let best=5.5;
  for(const o of people.values()){
    if(o.id===mine||!o.hot||!o.s||!o.bandit.root.visible)continue;
    const x=p.x-o.s.p.x,y=p.y-o.s.p.y,z=p.z-o.s.p.z,d=Math.hypot(x,y,z)||1,to=(x*o.s.v.x+y*o.s.v.y+z*o.s.v.z)/d;
    if(d<best&&(to>1||d<2)){best=d;dodge={id:o.id,at:now,d}}
  }
}
function brag(now){
  const o=people.get(dodge.id),age=now-dodge.at;
  if(age>1400||!o?.hot||!o.s||people.get(mine)?.hot||phase!=='play'){dodge=null;return}
  if(age<350||body.juke||body.feint||now<tauntT)return;
  const x=body.p.x-o.s.p.x,y=body.p.y-o.s.p.y,z=body.p.z-o.s.p.z,d=Math.hypot(x,y,z)||1,v=Math.hypot(o.s.v.x,o.s.v.y,o.s.v.z);
  const missed=v<1||(x*o.s.v.x+y*o.s.v.y+z*o.s.v.z)/(d*v)<.72||d>dodge.d+1;
  if(d>10||d<NEAR||!missed)return;
  dodge=null;tauntT=now+4000;
  model.ankles(o.bandit);sample('ankles',.55);link.send({t:'ankles',id:o.id});
}
let rush=0;
const streaks=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,fog:false}));
const gusts=Array.from({length:34},()=>({a:Math.random()*Math.PI*2,r:1.7+Math.random()*2.2,z:Math.random()*11,l:.7+Math.random()*1.3}));
streaks.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(gusts.length*6),3));
streaks.frustumCulled=false;streaks.visible=false;scene.add(streaks);
const ahead=new THREE.Vector3();
function wind(dt,pace){
  const facing=pace>.1?-(Math.sin(yaw)*body.v.x+Math.cos(yaw)*body.v.z)/pace*(me.view==='front'?-1:1):0,show=calm.matches||prefs.speedLines==='off'?0:Math.max(0,rush-.4)/.6*Math.max(0,facing);
  streaks.visible=show>.02;
  if(!streaks.visible)return;
  streaks.material.opacity=.6*show;
  streaks.position.copy(cam.position);
  ahead.set(body.v.x,body.v.y*.5,body.v.z).add(cam.position);streaks.lookAt(ahead);
  const at=streaks.geometry.attributes.position;
  gusts.forEach((g,i)=>{
    g.z-=dt*(14+pace*1.6);
    if(g.z<-1){g.z=10+Math.random()*2;g.a=Math.random()*Math.PI*2}
    const x=Math.cos(g.a)*g.r,y=Math.sin(g.a)*g.r;
    at.setXYZ(i*2,x,y,g.z);at.setXYZ(i*2+1,x,y,g.z+g.l*(.6+rush*.8));
  });
  at.needsUpdate=true;
}
const aim = new THREE.Vector3(), eye = new THREE.Vector3(), look1 = new THREE.Vector3(), look2 = new THREE.Vector3(); let rideCamera=0,last = performance.now(), acc = 0, sendT = 0, boardT = 0, stepP = 0, dist = 5, fov = 68, sentStill = 0, tagT = 0, frames = 0;
export const debug = { get body() { return body; }, people, keys, quit, get mode() { return mode; }, set yaw(v) { yaw = v; }, get props(){return props},get beast(){return beast},get show(){return show},get yaw() { return yaw; }, set pitch(v) { pitch = v; }, gl, get link() { return link; }, get mine() { return mine; }, get fps() { return 1 / avg; } }; let avg = 1 / 60;
function impact(player,surface,volume,point,now){
  if(surface==='metal'){
    if(now<(player.nextMetal??0))return;
    player.nextMetal=now+380;
  }
  sample(surface,volume,point);
}
function footsteps(player,state,point,now,landed=false){
  if(state.ride||state.slide&&!state.slide.stairs)return;
  const floor=state.mode==='ground';
  if(point&&!landed&&!player.planted&&(point.x<4||point.x>10||point.z<7||point.z>15||point.y>6.1)){
    player.onMetal=false;
    return;
  }
  const surface=state===body?state.surface:floor||landed?surfaceAt(state.p):null;
  const metal=floor&&surface==='metal';
  const entry=metal&&!player.onMetal;
  player.onMetal=metal;
  if(entry||landed||player.planted){
    const gain=(entry||landed)?.88:.68;
    impact(player,surface||'snow',point?gain*.72:gain,point,now);
  }
}
const fpsToggle=$('#showFps'),fpsCounter=$('#fpsCounter');
fpsToggle.value=read('pfp-fps',false)===true?'on':'off';
fpsCounter.hidden=fpsToggle.value!=='on';
let fpsStart=null,fpsFrames=0;
function resetFps(){
  fpsStart=null;
  fpsFrames=0;
  fpsCounter.textContent='– FPS';
}
fpsToggle.onchange=()=>{
  fpsCounter.hidden=fpsToggle.value!=='on';
  resetFps();
  try{localStorage.setItem('pfp-fps',JSON.stringify(!fpsCounter.hidden))}catch{}
};
document.addEventListener('visibilitychange',resetFps);
function sampleFps(now){
  if(fpsStart===null){fpsStart=now;return}
  fpsFrames++;
  const elapsed=now-fpsStart;
  if(elapsed<500)return;
  fpsCounter.textContent=Math.round(1000*fpsFrames/elapsed)+' FPS';
  fpsFrames=0;
  fpsStart=now;
}
function slideEffects(actor,s,now,point){
  const riding=s.slide&&!s.slide.stairs;
  if(riding&&!actor.riding){
    actor.slideUntil=0;
    sample('wee',1,point);
  }
  if(!riding&&actor.riding&&actor.rideTime>1.25)actor.slideUntil=now+3000;
  actor.riding=!!riding;
  actor.rideTime=riding?s.slide.t:0;
}
const tools=helpers(scene,gl,model,idle.p);
const take=replay({scene,cam,canvas,gl,world,notify:note,
  open(){
    clearInput();state='replay';root.dataset.on='replay';document.body.prepend(canvas);
    model.root.visible=false;streaks.visible=false;tools.boxes(people,false);size();
  },
  close(){
    state='menu';root.dataset.on='menu';$('#preview').append(canvas);
    model.root.visible=true;size();menu();
  }
});
friends({getRoom:()=>state==='play'?code:null,getName:()=>nameBox.value.trim()||me.shown||me.name||'Player',
  join:c=>{$('#code').value=c;selectPane('online');enter('join')}});
function frame(now) {
  if(!fpsCounter.hidden && state==='play')sampleFps(now);
  else if(fpsStart!==null)resetFps();
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(0.05, Math.max(0.001, raw)); last = now; if (raw < 0.2) { avg += (raw - avg) * 0.03; if (prefs.adaptive==='on' && ++frames > 200 && avg > 1 / 38 && ratio > presets[quality.value][2]) { scale *= Math.max(presets[quality.value][2]/ratio,.85); frames = 60; size(); } }
  if(take.frame(dt,now))return;
  if(!$('#combo').hidden&&(prefs.comboFx==='off'||now-comboAt>2400))$('#combo').hidden=true;
  link?.step(); let s = idle, tt = now / 1000;
  if (state === 'play' && body) {
    const self = people.get(mine), hot = !!self?.hot, frozen = !!cine || iced || now < downAt || ghost() || !$('#pause').hidden || performance.now() < freeze || phase === 'over' && !benched(); const inp = frozen ? { x: 0, z: 0, jump: false } : input(); acc = Math.min(0.1, acc + dt); while (acc > 1 / 120) { const startMs=now-acc*1000;
      inp.press=null;
      if(taps.length && taps[0]<=startMs+1000/120){
        const at=taps.shift();if(!frozen)inp.press=body.time+(at-startMs)/1000;
      }
      if(frozen)body.juke=body.want=body.feint=body.emote=null;else{inp.juke=juke;inp.emote=emote}
      juke=emote=null;
      if(cheer&&body.mode==='ground'&&!inp.x&&!inp.z&&!inp.jump){if(now<cheer)inp.emote='jump';cheer=0}
      if(disco&&!frozen&&!inp.emote&&!body.emote&&body.mode==='ground'&&!inp.x&&!inp.z&&!inp.jump&&!inp.press)inp.emote='groove';
      body.easy=roomEasy;
      if((!watchFrom||now<watchFrom)&&!show?.hold)body.step(calmK / 120, inp, hot);
      if(!watchFrom&&inVoid(body.p)){
        body.put(spawn(mine-1));
        clearInput();
        acc=0;
        banner('Back in the forest');
        break;
      }
      acc -= 1 / 120;
    }
    body.viewYaw=yaw+Math.PI;body.viewPitch=pitch;
    if (Math.hypot(inp.x, inp.z) > 0.1) body.yaw = Math.atan2(inp.x, inp.z);
    for (const k of body.evs) {
      if(k==='juke')dodged(now);
      if(k==='juke')impact(model,body.surface||'snow',.88,null,now);
      else if(k==='slap')impact(model,body.contact?.surface||'bark',1,null,now);
      else if(k==='nest')note('Treetop! Stay here to camp, Space to jump off');
      else if(k===EV.land)impact(model,body.surface||'snow',.88,null,now);
      if (k === EV.bounce || k === EV.fling || k === EV.pad) fov += 4; } body.evs.length = 0; s = body; model.react(body.ev);
    if(dodge)brag(now);
    const sp = Math.hypot(body.v.x, body.v.z);
    if (now > sendT) { const still = sp < 0.05 && Math.abs(body.v.y) < 0.05 && body.mode === 'ground'; if (!still || now > sentStill || body.sentEmote!==body.emote || body.sentCamp!==body.camp || Math.abs(body.sentYaw-body.viewYaw)+Math.abs(body.sentPitch-body.viewPitch)>.025) { body.sentYaw=body.viewYaw;body.sentPitch=body.viewPitch;body.sentEmote=body.emote;body.sentCamp=body.camp;link.send({ t: 's', s: pack(body) }); sentStill = now + 1000; } sendT = now + 95; }
    if(mode==='lava'&&phase==='play'&&flood&&!self?.out&&!body.soar&&link&&lavaNow()>flood.at&&body.p.y-LAVA.touch-.05<lavaY(flood.at,flood.base,lavaNow(),flood.cap)&&now>burnT){burnT=now+500;sendT=0;shake=Math.max(shake,.5)}
    if (hot && !frozen && mode !== 'prop' && phase === 'play' && now > tagT) for (const o of people.values()) if (o.id !== mine && !o.hot && !o.out && o.s && now > o.safe && Math.hypot(o.s.p.x - body.p.x, o.s.p.y - body.p.y, o.s.p.z - body.p.z) < NEAR) { link.send({ t: 'tag', id: o.id }); tagT = now + 180; model.strike(o.bandit); break; }
    const how=body.result?.until>body.time?body.result.label:body.beat?({wall:body.slick?'Slippery • keep tapping or hold Space':body.mode==='pinch'?'Hug and push down':body.duo&&body.beat.lucio?'Lucio! Look up to go higher':body.two?'Tap to jump across':'Tap on contact',catch:'Tap to push off the branch'})[body.beat.kind]:body.offer?body.offer.branch?'Tap to push off the branch':'Tap to plant on the wall':!touchy&&!held?'Click and drag to look around':'';
    const seen=people.get(watch);const tip=$('#tip'),message=wheel.open?'':now<hintT?hint:mode==='prop'&&phase==='play'&&!self?.out&&!watchFrom&&!touchy?(hot?'Click on things to check them':self?.as?'Stand still! Click something else to change':'Click a tree, branch or rock to become it'):watchFrom?'':how;if(tip.textContent!==message)tip.textContent=message;{const on=!!watchFrom&&now>=watchFrom,b=$('#spec');hidden(b,!on);if(on){const l=alive(),n=seen?seen.name:'Nobody left',k=seen?`${l.indexOf(seen)+1} of ${l.length}`:'';if($('#specName').textContent!==n){$('#specName').textContent=n;$('#specName').style.color=seen?'#'+(seen.color&0xffffff).toString(16).padStart(6,'0'):'#fff'}if($('#specCount').textContent!==k)$('#specCount').textContent=k;const w=event?.kind==='ufo'?'You come back next wave':'You are out this round';if($('#specInfo').textContent!==w)$('#specInfo').textContent=w;$('#specPrev').disabled=$('#specNext').disabled=l.length<2}}
    if (now > boardT) { boardT = now + 500; board(); }
    const k = Math.max(0, (performance.now() < freeze ? freeze - performance.now() : 0) / 1000); $('#frost').style.opacity = Math.min(0.55, k);
  }
  const seeing=state==='play'&&body?watched(now):null;
  const first=state==='play'&&body&&me.view==='eyes'&&!body.emote&&!((people.get(mine)?.size||1)>3)&&!watchFrom&&!props?.has(mine);
  eyes=state==='play'&&body?Math.max(0,Math.min(1,eyes+(first?dt:-dt)*7)):0;
  model.headless=eyes>.6;
  const own=people.get(mine);if(own?.crown)own.crown.visible=eyes<.05&&scope<.25;
  for(const o of people.values()){const k=o.size||1,r=o.bandit.root;o.grow=(o.grow||1)+(k-(o.grow||1))*dampK(8,dt);r.scale.setScalar(Math.abs(o.grow-1)<.004?1:o.grow)}
  const crowd=[...people.values()].map(o=>{o.bandit.num=o.id;return o.bandit});for(const b of crowd)b.seek(state==='play'&&phase==='play'&&!sneaky()?crowd:[]);
  const self1=people.get(mine),serverTime=link?.now()??Date.now(),fuseLeft=tickBomb(now),bombOn=mode==='bomb'&&phase==='play'&&!!link;
  if(!people.has(mine))model.mood(dt,0);
  for(const o of people.values()){o.bandit.panic=bombOn?Math.max(0,1-fuseLeft/8000):0;o.bandit.mood(dt,bombs.beat*(.07+.7*o.bandit.panic));if(o.tag)o.tag.material.opacity=o.out?.45:1;const secret=sneaky()&&phase==='play'&&!o.hot&&!o.out&&o.id!==mine&&!self1?.out;if(o.tag)o.tag.visible=!secret;if(o.crown&&o.id!==mine)o.crown.visible=!secret}
  model.clock=serverTime;
  const snowText=model.snow?.action==='pick'?'Throw':'Snowball';
  if($('#snowball').textContent!==snowText)$('#snowball').textContent=snowText;
  if(body)slideEffects(model,s,now,null);
  else {model.riding=false;model.slideUntil=0;model.cryAt=null}
  model.dynamicHands=prefs.dynamicHands==='on';
  calmK+=((slow?SLOW.rate:1)-calmK)*dampK(6,dt);if(Math.abs(calmK-(slow?SLOW.rate:1))<.01)calmK=slow?SLOW.rate:1;if(calmK!==paceWas){paceWas=calmK;setPace(.5+.5*calmK)}
  model.update(s, dt*calmK);
  if(body)footsteps(model,body,null,now);
  else {model.onMetal=false;model.nextMetal=0}
  if(link)for(const o of people.values()){
    if(o.id===mine)continue;
    const st=remote(o,link.now()),player=o.bandit;
    player.root.visible=!!st&&!props?.has(o.id)&&!(o.out&&(benched()||mode==='event')&&now>(o.goneAt||0));
    if(!st)continue;
    const k=player.react(st.ev);
    player.clock=serverTime;
    slideEffects(player,st,now,st.p);
    player.dynamicHands=model.dynamicHands;
    player.update(st,dt*calmK);
    if(k===EV.fling)sample('bark',.48,st.p);
    if(k===EV.bounce)impact(player,surfaceAt(st.p),.5,st.p,now);
    if(body&&!props?.has(o.id)&&Math.hypot(body.p.x-st.p.x,body.p.y-st.p.y,body.p.z-st.p.z)<28)
      footsteps(player,st,st.p,now,k===EV.land);
  }
  bombs.update(dt,people,bombOn,fuseLeft,fuseMs/1000,cam,(id,at)=>sample('bombLand',id===mine?1:.9,id===mine?null:at));
  if (state === 'play' && body) {
    const spot=seeing?.s?.p||body.p;eye.set(spot.x, spot.y + 0.56*Math.max(1,people.get(seeing?watch:mine)?.grow||1), spot.z); if (aim.distanceTo(eye) > 6) aim.copy(eye); aim.x += (eye.x - aim.x) * dampK(26, dt); aim.z += (eye.z - aim.z) * dampK(26, dt); aim.y += (eye.y - aim.y) * dampK(15, dt);
    const front=me.view==='front'?-1:1,far=me.view==='far'?1.75:1;
    const riding=body.slide&&!body.slide.stairs;
    // Keep the player's heading. Lift the chase camera above the ladder.
    const lift=riding&&front===1&&eyes<.1?Math.min(1,body.slide.t/.52):0;
    rideCamera+=(lift-rideCamera)*dampK(lift>rideCamera?15:5,dt);
    const follow=rideCamera*rideCamera*(3-2*rideCamera);
    const cameraPitch=pitch+Math.max(0,.91-pitch)*follow;
    const cp = Math.cos(cameraPitch), dx = Math.sin(yaw) * cp*front, dy = Math.sin(cameraPitch), dz = Math.cos(yaw) * cp*front, big=Math.max(1,people.get(mine)?.grow||1),r = big>2.5?view*far*(1+(big-1)*.4):reach(aim.x, aim.y, aim.z, dx, dy, dz, view*far*(1-.36*follow)*(1-.5*scope)); dist += (r - dist) * dampK(r < dist ? 24 : 5, dt); shake = Math.max(0, shake - dt * 2.4); const q = prefs.shakeFx==='on'?shake*shake*.16:0;
    cam.position.set(aim.x + dx * dist + (Math.random() - 0.5) * q, Math.max(ground(aim.x + dx * dist, aim.z + dz * dist) + 0.2, aim.y + dy * dist) + (Math.random() - 0.5) * q, aim.z + dz * dist); cam.lookAt(aim.x, aim.y, aim.z);
    if(eyes>0){
      const e=eyes*eyes*(3-2*eyes),fx=-Math.sin(yaw),fz=-Math.cos(yaw);
      look1.set(body.p.x+fx*.07,body.p.y+.3,body.p.z+fz*.07);
      cam.position.lerp(look1,e);
      look2.set(fx*cp,-Math.sin(pitch),fz*cp).add(cam.position);
      if(front<0)cam.lookAt(look2.lerp(aim,1-e));else cam.lookAt(look2);
    }
    const close=eyes>.6?.04:.1;
    if(cam.near!==close){cam.near=close;cam.updateProjectionMatrix()}
    model.root.visible = !props?.has(mine)&&!(watchFrom&&now>watchFrom)&&(eyes>.6 || dist > 0.9 || !!body.beat);
    const pace=Math.hypot(body.v.x,body.v.z),fast=Math.max(0,Math.min(1,(pace-4.2)/3))*(body.lone?.3:1);
    const chute=riding?Math.min(1,body.slide.t/.55,(1.56-body.slide.t)/.26):0;
    const targetRush=Math.max(fast,chute);
    rush+=(targetRush-rush)*dampK(targetRush>rush?7:3.5,dt);
    const want=+prefs.baseFov+(prefs.boostFov==='on'?Math.min(4,pace*.8)+(calm.matches?4:20)*rush+(calm.matches?0:3)*chute:0);
    scope+=((sight&&show?.armed&&!ghost()?1:0)-scope)*dampK(13,dt);if(scope<.002)scope=0;$('#dot').classList.toggle('scoped',scope>.5);
    fov+=(want*(1-.42*scope)-fov)*dampK(8+8*scope,dt);if(scope&&eyes<.5){const k=scope*.5;cam.updateMatrix();const m=cam.matrix.elements;cam.position.x+=m[0]*k;cam.position.y+=m[1]*k+.1*scope;cam.position.z+=m[2]*k}
    wind(dt,pace);
  } else { const a = 0.35 + Math.sin(tt * 0.25) * 0.25, w = innerWidth > 860; model.root.visible = true; const side = 0; cam.position.set(stand.x + Math.sin(a) * 2.28, idle.p.y + 0.55, stand.z + Math.cos(a) * 2.28); aim.set(stand.x + Math.cos(a) * -side, idle.p.y + 0.24, stand.z - Math.sin(a) * -side); cam.lookAt(aim); rush=rideCamera=0;streaks.visible=false; fov += (52 - fov) * dampK(5, dt); idle.yaw = a; }
  if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
  rings.forEach((ring,i)=>{
    const hit=body?.contact?.until>=body?.time?body?.contact:null;
    const target=i?(hit?.second||(body?.mode==='pinch'?body.second:null)):hit||body?.offer||body?.h;
    ring.visible=!!(target&&(hit||body?.beat||body?.offer));
    if(!ring.visible)return;
    const left=hit||body.offer?0:Math.max(0,body.beat.at-body.time);
    ring.position.copy(target);ring.quaternion.copy(cam.quaternion);
    ring.scale.setScalar(.115+Math.min(1,left/T.beat)*.33);
    ring.material.color.setHex(left>0?(body.slick?0x80ccff:0xffef99):0x5dffed);
  });
  const goal=state==='play'&&body&&$('#pause').hidden?body.mark:null;
  marker.visible=!!goal;
  if(goal){
    for(const q of marker.children.slice(1))q.material.color.setHex(goal.no?0xff6a4d:0x8dff7a);
    marker.children[2].visible=!goal.no;
    const at=marker.userData.at,jump=Math.hypot(at.x-goal.px,at.y-goal.py,at.z-goal.pz)>2.5,k=jump?1:dampK(22,dt);
    at.x+=(goal.px-at.x)*k;at.y+=(goal.py-at.y)*k;at.z+=(goal.pz-at.z)*k;
    marker.position.set(at.x,at.y+.03,at.z);marker.quaternion.copy(cam.quaternion);
    marker.scale.setScalar(Math.max(.2,cam.position.distanceTo(marker.position)*.034)*(1+.1*Math.sin(tt*7)));
  }
  const reticle=$('#snowAim');if(show?.armed&&now>aimT){aimT=now+90;const q=body&&show.target(cam,new THREE.Vector3(body.p.x,body.p.y+.3,body.p.z),sight);$('#dot').dataset.tone=q?'no':''}
  hidden(reticle,!body||model.snow?.action!=='pick'||!$('#pause').hidden);
  if(!reticle.hidden)reticle.classList.toggle('target',!!aimSnow(cam,people,mine).target);
  if(body)listen(cam,seeing?.s?.p||body.p);
  tickSnow(serverTime,people,(from,to)=>{
    const target=people.get(to);
    if(to===mine)sample('snow',.9);
    else if(target?.s)sample('snow',.75,target.s.p);
    if(to===mine)show?.race?.slowed();
    if(from===mine||to===mine){
      note(from===mine?'Hit '+people.get(to).name+'!':'Snowball from '+(people.get(from)?.name||'another player'));
    }
  });
  if(body&&state==='play')take.sample(now,people,mine,localTime.value==='room'?skyMode:localTime.value,mode);
  lava??=new Lava(scene,calm);const level=mode==='lava'&&flood&&link&&state==='play'?lavaY(flood.at,flood.base,Math.min(lavaNow(),phase==='over'?lavaStop||=lavaNow():(lavaStop=0,Infinity)),flood.cap):null;lava.update(dt,level,seeing?.s?.p||(body?body.p:s.p));
  props??=new Disguise(scene,world.looks||[],calm);jets??=new Jets(scene,calm);const hunt=mode==='prop'&&state==='play';props.update(dt*calmK,people,mine,body,hunt&&phase==='play');
  if(hunt||event?.kind==='tornado'||event?.kind==='tsunami')props.prepare();
  {const fl=[];if(state==='play'&&body){if(body.soar&&!watchFrom)fl.push({b:model,s:body,own:true});for(const o of people.values())if(o.id!==mine&&o.s?.soar&&o.bandit.root.visible)fl.push({b:o.bandit,s:o.s,far:Math.hypot(o.s.p.x-body.p.x,o.s.p.y-body.p.y,o.s.p.z-body.p.z)})}const loud=jets.update(dt*calmK,fl,(id,l)=>sample(id,l));loop('jet',loud>.02&&!cine,loud)}
  {const can=hunt&&phase==='play'&&!self1?.out&&$('#pause').hidden&&!bossOpen;hidden($('#dot'),!can&&!show?.armed);{const pickable=can&&!self1?.hot,tight=pickable&&props.crowded(people,mine,body.p,HIDE.space);props.select(pickable,now,cam,pickable?new THREE.Vector3(body.p.x,body.p.y+.3,body.p.z):null,tight);const dot=$('#dot'),tone=pickable?tight?'no':props.held?'yes':'':'';if(dot.dataset.tone!==tone)dot.dataset.tone=tone}const b=$('#copy');hidden(b,!can);if(can){const t=self1?.hot?'Check':self1?.as?'Change':'Become this';if(b.textContent!==t)b.textContent=t}if(can&&link&&hideAt&&link.now()>hideAt-HIDE.time){const slot=Math.floor((hideAt-link.now())/25000);if(slot!==pingT){pingT=slot;for(const o of people.values())if(props.has(o.id)&&o.id!==mine&&o.s)sample('bombTick',1,o.s.p)}}}
  party??=new Party(scene,calm);const star=spotOn&&state==='play'?(spotOn===mine?body?.p:people.get(spotOn)?.s?.p):null,fun=disco&&state==='play';party.update(dt,now/1000,fun,seeing?.s?.p||(body?body.p:s.p),star);loop('disco',fun&&!cine,.55);
  if((level!==null||fun||star||event)&&now>dressT){dressT=now+700;for(const o of people.values())o.bandit.root.traverse(q=>{for(const m of [q.material].flat())litByLava(m)})}
  {const wait=sneaky()&&phase==='play'&&hideAt&&link&&self1?.hot&&state==='play'?hideAt-huntOf(mode).time-link.now():0,b=$('#blind');hidden(b,!(wait>0));if(wait>0){const n=String(Math.ceil(wait/1000));if(b.lastChild.textContent!==n)b.lastChild.textContent=n}}
  tools.boxes(people,state==='play'&&prefs.hitboxes==='on'&&!sneaky());
  world.tick(tt, s.p, serverTime,show?.race?.inside||show?.hoop?.inside||show?.film?.inside?"day":localTime.value==="room"?skyMode:localTime.value);party.tint();
  show??=new Show(scene,calm,[...mapParts,...(signParts||[])]);if(state==='play'){show.state(beast);show.update(dt*calmK,showCtx())}else if(event)setEvent(null);show.light(dt,cam,seeing?.s?.p?cam.position:body?new THREE.Vector3(body.p.x,body.p.y+.35,body.p.z):cam.position);
  {const g=zero?.1:show.moon?.17:1;if(g!==grav){grav=g;gravity(g)}const gale=event?.kind==='tornado',sea=(event?.kind==='tsunami'&&show.breath<5.4||gale&&show.breath<4.99)&&show.breath!=null&&!ghost()&&state==='play',raid=show.armed&&show.raid.list.length?show.raid:null,on=event?.kind==='boss'&&beast&&state==='play'&&link.now()>event.at,b=$('#bossbar');hidden(b,!on&&!raid&&!sea);if(on||raid||sea){const t=sea?gale?'You got sucked in!':'Get out of the water!':raid?`Wave ${raid.wave} of ${raid.of}`:'Banana boss';if(b.firstChild.textContent!==t)b.firstChild.textContent=t;b.style.setProperty('--hp',sea?Math.max(0,show.breath/(gale?5:5.5)):raid?raid.hp/Math.max(1,raid.total):Math.max(0,beast.hp/beast.max))}hidden($('#pew'),!show.armed);hidden($('#reload'),!show.armed);hidden($('#sight'),!show.armed);if(!show.armed)sight=false;{const a=$('#ammo'),busy=ammo.end>now;hidden(a,!show.armed);if(show.armed){const t=busy?'Reloading':String(ammo.mag),u=busy?'':' / '+ammo.spare;if(a.children[0].textContent!==t)a.children[0].textContent=t;if(a.children[1].textContent!==u)a.children[1].textContent=u;a.classList.toggle('low',!busy&&ammo.mag<=3);a.classList.toggle('busy',busy);a.style.setProperty('--load',busy?1-(ammo.end-now)/1500:ammo.mag/12)}}if(firing)fire()}lava.tint(level!==null?cam.position.y-level:99);
  if(cine){const veil=$('#veil'),hide=[cine.by.id,cine.who.id].map(id=>people.get(id)?.bandit.root).filter(Boolean);for(const r of hide)r.visible=false;const on=cine.update(now,cam,v=>{veil.style.opacity=v});root.classList.toggle('slammed',cine.t>3.08&&cine.t<4.9);if(!on||state!=='play'){cine.end();cine=null;veil.style.opacity=0;delete root.dataset.cine;root.classList.remove('slammed')}}
  const tall=[...people.values()].filter(o=>Math.abs((o.grow||1)-1)>=.004);for(const o of tall)o.bandit.root.position.y+=(o.grow-1)*R;
  if(!cine&&show.camera(dt,cam)&&!show.race)model.root.visible=false;
  tools.emotes(slices,wheel.open);gl.render(scene, cam);for(const o of tall)o.bandit.root.position.y-=(o.grow-1)*R;
}
root.dataset.on = 'menu'; menu(); await document.fonts.load('20px Minecraft').catch(() => {}); requestAnimationFrame(frame); $('#load').remove();
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') window.bb = debug;
