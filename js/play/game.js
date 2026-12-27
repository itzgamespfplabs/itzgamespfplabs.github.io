import {replay} from './replay.js';
import {helpers} from './helpers.js';
import {friends} from './friends.js';
import {tickSnow,aimSnow} from './snow.js';
import * as THREE from '../../lib/three.module.js';
import { makeScene } from './scene.js';
import { Bandit } from './bandit.js';
import { Body, EV, T } from './body.js';
import { inVoid, ground, reach, spawn, surfaceAt } from './world.js';
import { NEAR, cleanLook, kindOf } from './room.js';
import { Bombs } from './bomb.js';
import { Board } from './board.js';
import { MODES, EMOTES, CAMP, pack, readJuke, readEmote, readFeint, DUO } from './motion.js';
import { isBad, tidy, guest, cleanChat } from './names.js';
import { online, quick, newCode, HOST } from './net.js';
import { wake, hush, quiet, setVolumes, prepare, sample, ambience, listen } from './sound.js';

const $ = (s) => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, dampK = (k, dt) => 1 - Math.exp(-k * dt), read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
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
const world = await makeScene(touchy), scene = world.scene, cam = new THREE.PerspectiveCamera(68, 1, 0.1, 400);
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
let roomEasy=false,skyMode='auto',host=0,kind='classic',asked='',fuse=0,fuseMs=1,tickAt=0,hissAt=0,cheer=0;
const KIND_TEXT={classic:'Tag with 2–3 players. Infection with 4–10.',bomb:'Tag someone to pass the bomb. Hold it when time runs out and you explode. Last one left wins. 2–10 players.'};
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
  if(!held&&(body.mode!=='ground'||body.surface!=='snow'||body.juke||body.emote||body.camp))return note('Stand on snow to scoop a snowball');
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
function crown(o,on){
  if(!!o.crown===!!on)return;
  if(on){o.crown=label('OWNER','#ffcf3f');o.crown.position.y=o.tag?1.56:1.3;o.bandit.root.add(o.crown)}
  else{o.crown.removeFromParent();o.crown.material.map.dispose();o.crown.material.dispose();o.crown=null}
}
function roster(m) {
  host=m.host||0;
  if(asked){if(asked==='bomb'&&m.kind!=='bomb')line('This server does not have Bomb Tag yet, so this is a normal round.');asked=''}
  kind=kindOf(m.kind);fuse=m.fuse||0;fuseMs=m.fuseMs||1;
  $('#timePanel').hidden=!host||host!==mine;
  setSky(m.sky);
  roomEasy=m.easy===true;mode = m.mode; phase = m.phase; code = m.code; start = m.start; const t = performance.now(), ids = new Set();
  for (const p of m.players) {
    ids.add(p.id); let o = people.get(p.id); if (!o) { o = { id: p.id, buf: [], s: null, bandit: p.id === mine ? model : new Bandit(p.look) }; if (p.id !== mine) { o.tag = label(p.name, '#fff', fur(p.look.c)); o.bandit.root.add(o.tag); o.bandit.root.visible = false; scene.add(o.bandit.root); } people.set(p.id, o); }
    if(p.snow&&o.bandit.snow?.at!==p.snow)o.bandit.snow={action:'pick',at:p.snow};
    crown(o,p.owner);
    if(o.name&&o.name!==p.name){
      retag(o,p.name,p.look.c);
      if(p.id===mine){me.shown=p.name;note('The owner changed your name to '+p.name)}
    }
    if(o.color!==undefined&&o.color!==p.look.c){o.bandit.dress({...o.bandit.look,c:p.look.c});retag(o,p.name,p.look.c)}
    Object.assign(o, { name: p.name, owner: p.owner === true, color: p.look.c, bot: !!p.bot, hot: p.hot, tags: p.tags, best: p.best, out: p.out===true, wins: p.wins||0, free: p.free, safe: t + p.safe, lock: t + p.lock }); o.bandit.out=p.out===true;o.bandit.hot = p.hot ? (mode==='bomb'?'bomb':mode==='tag'?'rock':'lava') : false; if (p.id === mine) freeze = t + p.lock;
  }
  for (const [id, o] of people) if (!ids.has(id)) { crown(o, false); if (id !== mine) o.bandit.free(); people.delete(id); }
  $('#roster-text').textContent='Room '+code+'. '+m.players.map(p=>p.name+(p.hot?mode==='bomb'?' (has the bomb)':' (tagged)':p.out?' (out)':'')).join(', ')+'.';
  board();drawBoss();
}
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function board() {
  const now = link ? link.now() : 0, list = [...people.values()].map((p) => ({ ...p, time: p.hot ? p.best : Math.max(p.best, now - p.free) })).sort((a,b)=>a.id-b.id);
  const hot = list.filter((p) => p.hot), mineP = people.get(mine), t = kind === 'bomb' ? 'Bomb Tag' : mode === 'free' ? 'Free roam' : mode === 'tag' ? 'Tag' : 'Infection'; $('#mode').textContent = t;
  $('#goal').textContent = mode === 'free' ? 'Waiting for players…' : mode === 'bomb' ? bombGoal(hot,mineP,list) : phase === 'over' ? 'Everyone is lava! New round soon.' : mineP?.hot ? (mode==='tag'?'You\'re it! Tag someone.':'You are lava! Tag someone.') : mode === 'tag' ? `${hot[0]?.name || 'Someone'} is it. Run!` : `${hot.length} lava, ${list.length - hot.length} left. Run!`; $('#goal').classList.toggle('hot', !!mineP?.hot && phase === 'play');
  sign?.show(code,mode,roomEasy,list.map(p=>({name:p.name,color:p.color,tags:p.tags,hot:p.hot,bot:p.bot,out:p.out,best:mode==='free'?'':mode==='bomb'?String(p.wins):clock(p.time)})));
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
const REFUSED={slow:'Slow down a little.',again:'You already said that.',blocked:'That message is not allowed.'};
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
  if(!boss||!['kick','ban','unban','bans'].includes(cmd))return line(boss?'Try /kick name, /ban name, /ban name 30m, /unban name or /bans.':'Try /mute name or /unmute name.');
  if(cmd==='bans')return link?.send({t:'bans'});
  if(!rest.trim())return line(`Type a name after /${cmd}.`);
  if(cmd==='unban')return link?.send({t:'unban',name:rest.trim()});
  const find=n=>[...people.values()].find(p=>p.name.toLowerCase()===n.trim().toLowerCase());
  let who=find(rest),mins=0;
  if(!who&&cmd==='ban'){const m=/^(.+?)\s+(\d{1,5})\s*([mhd])$/i.exec(rest);if(m){who=find(m[1]);mins=+m[2]*{m:1,h:60,d:1440}[m[3].toLowerCase()];if(!mins)return line('Use a time like 30m, 2h or 7d.')}}
  if(!who)return line('No player here has that name.');
  link?.send({t:cmd,id:who.id,mins});
}
let bossOpen=false;
const hex=n=>'#'+(n&0xffffff).toString(16).padStart(6,'0');
function showBoss(on){
  if(on&&(state!=='play'||!people.get(mine)?.owner))return;
  if(on===bossOpen)return;
  bossOpen=on;$('#boss').hidden=!on;
  if(on){clearInput();drawBoss();document.exitPointerLock?.()}
  else{typedAt=performance.now();document.activeElement?.blur();if(state==='play'&&!touchy)lockMouse()}
}
function drawBoss(){
  const boss=!!people.get(mine)?.owner;
  $('#bossopen').hidden=!boss;
  if(!boss){if(body)body.soar=false;if(bossOpen)showBoss(false);return}
  if(!bossOpen)return;
  $('#soar').checked=!!body?.soar;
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
      if(id!==mine)for(const [text,m] of [['Kick',{t:'kick'}],['30m',{t:'ban',mins:30}],['Ban',{t:'ban'}]]){
        let armed=0;
        const b=el('button',{className:'key small',textContent:text,title:text==='30m'?'Ban for 30 minutes':text==='Ban'?'Ban until you unban them':'Remove from this room'});
        b.onclick=()=>{
          if(performance.now()<armed){armed=0;return send(m)}
          armed=performance.now()+2500;b.textContent='Sure?';setTimeout(()=>{b.textContent=text},2500);
        };
        r.append(b);
      }
      crowd.append(r);
    }
    const [color,name]=r.children;
    if(document.activeElement!==name)name.value=o.name;
    if(document.activeElement!==color)color.value=hex(o.color);
  }
}
$('#boss').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();showBoss(false)}});
$('#bossopen').onclick=()=>showBoss(true);$('#bossclose').onclick=()=>showBoss(false);
$('#soar').onchange=e=>{if(body)body.soar=e.target.checked&&!!people.get(mine)?.owner;e.target.blur()};
function line(text,name,color,owner){
  const log=$('#chatlog'),row=el('p',{className:name?'':'info'});
  if(owner)row.append(el('b',{textContent:'[OWNER]',className:'boss'}),' ');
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
    return line(String(m.text),String(m.name),BLUE,m.owner===true);
  }
  if(m.t==='note'){if(bossOpen)note(String(m.text));return line(String(m.text))}
  if(m.t==='kicked')return quit(m.ban?banText(m.until):'The owner kicked you from the room.');
  if(m.t==='owner'){
    if(m.ok&&tryKey)localStorage.setItem('bb-owner',tryKey);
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
const sign=world.board?new Board(scene,world.board):null;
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
  const a=i/EMOTES.length*Math.PI*2,b=el('button',{className:'slice',textContent:name,onclick:e=>{e.stopPropagation();perform(i)},onpointerenter:()=>{if(!document.pointerLockElement)pickSlice(i)}});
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
if(e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();return useSnow()}
if(e.code==='KeyO'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&people.get(mine)?.owner){e.preventDefault();return showBoss(!bossOpen)}
if(e.code==='KeyT'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();return openChat()}
if(e.code==='KeyC'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)nextView();
if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey){if(wheel.open)perform(wheel.at);else openWheel()}
if(wheel.open&&/^Digit[1-8]$/.test(e.code))perform(+e.code[5]-1);
if(jukeKeys[e.code]&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)juke=jukeKeys[e.code];
keys.add(e.code); if (e.code === 'KeyR' && !e.repeat && body) body.put(spawn(Math.floor(Math.random() * 10))); if (e.code === 'KeyM' && !e.repeat) { hush(); mutes(); } });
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
const turn = (dx, dy, k) => { k*=prefs.sensitivity/100;if(prefs.invertY==='on')dy=-dy;yaw -= dx * k; pitch = Math.max(-1.15, Math.min(1.25, pitch + dy * k)); };
let drag = null; canvas.addEventListener('pointerdown', (e) => { wake(); if (state !== 'play') return; if(wheel.open&&(document.pointerLockElement||e.pointerType!=='mouse')){perform(wheel.at);return} if (e.pointerType === 'mouse') lockMouse(); if (!drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try{canvas.setPointerCapture(e.pointerId)}catch{} } });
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
  if (state !== 'menu' || !nameOK()) return; prepare(); state = 'joining'; roomEasy=false;const pick=me.kind;asked=kind==='join'?'':pick;const hi = { name: me.name, dev: deviceId(), key: localStorage.getItem('bb-owner') || undefined, look: look(),create:kind==='make',kind:kind==='join'?undefined:pick,easy:kind==='make'&&easier.checked }; root.classList.add('busy');
  try {
    { say('Finding a room...'); let c = kind === 'join' ? $('#code').value.trim().toUpperCase() : kind === 'make' ? newCode() : await quick(pick); if (!/^[A-Z]{4,6}$/.test(c)) { state = 'menu'; root.classList.remove('busy'); return say('A room code is 4 to 6 letters.', true); } link = await online(hi, on, c, kind === 'quick', () => quit('You lost connection to the room.')); }
  } catch (e) { state = 'menu'; root.classList.remove('busy'); return say(e.message === 'banned' ? banText(e.until) : e.message === 'full' ? 'That room is full.' : 'Could not reach the game server. Please retry.', true); }
  root.classList.remove('busy'); say(''); taps.length=0;acc=0;body = new Body(spawn(mine-1)); yaw = Math.atan2(body.p.x, body.p.z); pitch = 0.2; state = 'play';ambience(true); document.body.prepend(canvas);root.dataset.on = 'play';size(); document.activeElement?.blur(); lockMouse(); board();
}
function quit(why = '') { if (state !== 'play') return; take.finish();tools.boxes(people,false);combo=0;dodge=null;tauntT=0;$('#combo').hidden=true;
  closeChat();host=0;pauseTab(false);$('#timePanel').hidden=true;setSky('auto');bombs.clear();fuse=cheer=0;kind='classic';mode='free';model.out=false;model.soot=0;$('#fuse').hidden=true;$('#heat').style.opacity=0;model.snow=null;tickSnow(Infinity);bossOpen=false;$('#boss').hidden=$('#bossopen').hidden=true;$('#crowd').replaceChildren();clearTimeout(answerT);muted.clear();$('#chatlog').replaceChildren(); state = 'menu'; ambience(false);link?.close(); link = null; body = null; for (const [id, o] of people) { crown(o, false); if (id !== mine) o.bandit.free(); } people.clear(); sign?.show('','free',false,[]); $('#roster-text').textContent=''; model.hot = false; clearInput(); document.exitPointerLock?.(); $('#pause').hidden = true; $('#feed').replaceChildren(); $('#preview').append(canvas);root.dataset.on = 'menu';size();easier.checked=false;model.dress(look());say(why, !!why); menu(); }
$('#quick').onclick = () => enter('quick'); $('#make').onclick = () => enter('make'); $('#join').onclick = () => enter('join'); $('#code').onkeydown = (e) => { if (e.key === 'Enter') enter('join'); }; nameBox.onkeydown = (e) => { if (e.key === 'Enter') enter($('#private').hidden?'quick':'make'); }; $('#leave').onclick = $('#leave2').onclick = () => quit(); $('#back').onclick = lockMouse;
if (!HOST) { for (const s of ['#quick', '#make', '#join', '#code']) $(s).disabled = true; $('#soon').hidden = false; }
if (from) $('#home').href = './?game=' + (from === 'gilla' ? 'gilla' : 'gtag');

const mix = (a, b, t) => a + (b - a) * t;
function remote(o, now) {
  const b = o.buf; if (!b.length) return null; const t = now - 130; let i = b.length - 1; while (i > 0 && b[i].at > t) i--; const a = b[i], c = b[Math.min(i + 1, b.length - 1)], u = c === a ? 0 : Math.max(0, Math.min(1, (t - a.at) / (c.at - a.at))), late = c === a ? Math.max(0, Math.min(0.15, (t - a.at) / 1000)) : 0, s = a.s, q = c.s, far = Math.hypot(q[0] - s[0], q[2] - s[2]) > 5, m = (k) => (far ? q[k] : mix(s[k], q[k], u)), l = u > 0.5 ? q : s;
  const st = o.s || (o.s = { p: {}, v: {}, n: {}, h: {} }); st.p.x = m(0) + s[3] * late; st.p.y = m(1); st.p.z = m(2) + s[5] * late; st.v.x = m(3); st.v.y = m(4); st.v.z = m(5); st.yaw = l[6]; st.slide=l[7]===28||l[7]===29?{stairs:l[7]===29,t:s[7]===q[7]?m(11):l[11]}:null; st.juke = readJuke(l[7]); st.emote = readEmote(l[7]); st.camp = l[7] === CAMP; st.feint = readFeint(l); st.mode = st.slide?'ground':st.feint ? st.feint.kind === 'branch' ? 'ground' : 'climb' : st.juke || st.emote || st.camp ? 'ground' : l[7] === DUO ? 'climb' : MODES[l[7]] || 'air'; st.duo = l[7] === DUO; st.n.x = l[8]; st.n.y = l[9]; st.n.z = l[10]; st.h.x = l[11]; st.h.y = l[12]; st.h.z = l[13]; st.ev=l[14];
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
const aim = new THREE.Vector3(), eye = new THREE.Vector3(), look1 = new THREE.Vector3(), look2 = new THREE.Vector3(); let rideCamera=0,last = performance.now(), acc = 0, sendT = 0, boardT = 0, stepP = 0, dist = 5, fov = 68, sentStill = 0, tagT = 0, slow = 0, frames = 0;
export const debug = { get body() { return body; }, people, keys, quit, get mode() { return mode; }, set yaw(v) { yaw = v; }, get yaw() { return yaw; }, set pitch(v) { pitch = v; }, gl, get link() { return link; }, get mine() { return mine; }, get fps() { return 1 / avg; } }; let avg = 1 / 60;
function impact(player,surface,volume,point,now){
  if(surface==='metal'){
    if(now<(player.nextMetal??0))return;
    player.nextMetal=now+380;
  }
  sample(surface,volume,point);
}
function footsteps(player,state,point,now,landed=false){
  if(state.slide&&!state.slide.stairs)return;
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
    const self = people.get(mine), hot = !!self?.hot, frozen = !$('#pause').hidden || performance.now() < freeze || phase === 'over' && mode !== 'bomb'; const inp = frozen ? { x: 0, z: 0, jump: false } : input(); acc = Math.min(0.1, acc + dt); while (acc > 1 / 120) { const startMs=now-acc*1000;
      inp.press=null;
      if(taps.length && taps[0]<=startMs+1000/120){
        const at=taps.shift();if(!frozen)inp.press=body.time+(at-startMs)/1000;
      }
      if(frozen)body.juke=body.want=body.feint=body.emote=null;else{inp.juke=juke;inp.emote=emote}
      juke=emote=null;
      if(cheer&&body.mode==='ground'&&!inp.x&&!inp.z&&!inp.jump){if(now<cheer)inp.emote='jump';cheer=0}
      body.easy=roomEasy;
      body.step(1 / 120, inp, hot);
      if(inVoid(body.p)){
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
    if (hot && !frozen && phase === 'play' && now > tagT) for (const o of people.values()) if (o.id !== mine && !o.hot && !o.out && o.s && now > o.safe && Math.hypot(o.s.p.x - body.p.x, o.s.p.y - body.p.y, o.s.p.z - body.p.z) < NEAR) { link.send({ t: 'tag', id: o.id }); tagT = now + 180; model.strike(o.bandit); break; }
    const how=body.result?.until>body.time?body.result.label:body.beat?({wall:body.slick?'Slippery • keep tapping or hold Space':body.mode==='pinch'?'Hug and push down':body.duo&&body.beat.lucio?'Lucio! Look up to go higher':body.two?'Tap to jump across':'Tap on contact',catch:'Tap to push off the branch'})[body.beat.kind]:body.offer?body.offer.branch?'Tap to push off the branch':'Tap to plant on the wall':!touchy&&!held?'Click and drag to look around':'';
    $('#tip').textContent=wheel.open?'':now<hintT?hint:how;
    if (now > boardT) { boardT = now + 500; board(); }
    const k = Math.max(0, (performance.now() < freeze ? freeze - performance.now() : 0) / 1000); $('#frost').style.opacity = Math.min(0.55, k);
  }
  const first=state==='play'&&body&&me.view==='eyes'&&!body.emote;
  eyes=state==='play'&&body?Math.max(0,Math.min(1,eyes+(first?dt:-dt)*7)):0;
  model.headless=eyes>.6;
  const own=people.get(mine);if(own?.crown)own.crown.visible=eyes<.05;
  const crowd=[...people.values()].map(o=>{o.bandit.num=o.id;return o.bandit});for(const b of crowd)b.seek(state==='play'&&phase==='play'?crowd:[]);
  const serverTime=link?.now()??Date.now(),fuseLeft=tickBomb(now),bombOn=mode==='bomb'&&phase==='play'&&!!link;
  if(!people.has(mine))model.mood(dt,0);
  for(const o of people.values()){o.bandit.panic=bombOn?Math.max(0,1-fuseLeft/8000):0;o.bandit.mood(dt,bombs.beat*(.07+.7*o.bandit.panic));if(o.tag)o.tag.material.opacity=o.out?.45:1}
  model.clock=serverTime;
  const snowText=model.snow?.action==='pick'?'Throw':'Snowball';
  if($('#snowball').textContent!==snowText)$('#snowball').textContent=snowText;
  if(body)slideEffects(model,s,now,null);
  else {model.riding=false;model.slideUntil=0;model.cryAt=null}
  model.dynamicHands=prefs.dynamicHands==='on';
  model.update(s, dt);
  if(body)footsteps(model,body,null,now);
  else {model.onMetal=false;model.nextMetal=0}
  if(link)for(const o of people.values()){
    if(o.id===mine)continue;
    const st=remote(o,link.now()),player=o.bandit;
    player.root.visible=!!st;
    if(!st)continue;
    const k=player.react(st.ev);
    player.clock=serverTime;
    slideEffects(player,st,now,st.p);
    player.dynamicHands=model.dynamicHands;
    player.update(st,dt);
    if(k===EV.fling)sample('bark',.48,st.p);
    if(k===EV.bounce)impact(player,surfaceAt(st.p),.5,st.p,now);
    if(body&&Math.hypot(body.p.x-st.p.x,body.p.y-st.p.y,body.p.z-st.p.z)<28)
      footsteps(player,st,st.p,now,k===EV.land);
  }
  bombs.update(dt,people,bombOn,fuseLeft,fuseMs/1000,cam,(id,at)=>sample('bombLand',id===mine?1:.9,id===mine?null:at));
  if (state === 'play' && body) {
    eye.set(body.p.x, body.p.y + 0.56, body.p.z); if (aim.distanceTo(eye) > 6) aim.copy(eye); aim.x += (eye.x - aim.x) * dampK(26, dt); aim.z += (eye.z - aim.z) * dampK(26, dt); aim.y += (eye.y - aim.y) * dampK(15, dt);
    const front=me.view==='front'?-1:1,far=me.view==='far'?1.75:1;
    const riding=body.slide&&!body.slide.stairs;
    // Keep the player's heading. Lift the chase camera above the ladder.
    const lift=riding&&front===1&&eyes<.1?Math.min(1,body.slide.t/.52):0;
    rideCamera+=(lift-rideCamera)*dampK(lift>rideCamera?15:5,dt);
    const follow=rideCamera*rideCamera*(3-2*rideCamera);
    const cameraPitch=pitch+Math.max(0,.91-pitch)*follow;
    const cp = Math.cos(cameraPitch), dx = Math.sin(yaw) * cp*front, dy = Math.sin(cameraPitch), dz = Math.cos(yaw) * cp*front, r = reach(aim.x, aim.y, aim.z, dx, dy, dz, view*far*(1-.36*follow)); dist += (r - dist) * dampK(r < dist ? 24 : 5, dt); shake = Math.max(0, shake - dt * 2.4); const q = prefs.shakeFx==='on'?shake*shake*.16:0;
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
    model.root.visible = eyes>.6 || dist > 0.9 || !!body.beat;
    const pace=Math.hypot(body.v.x,body.v.z),fast=Math.max(0,Math.min(1,(pace-4.2)/3))*(body.lone?.3:1);
    const chute=riding?Math.min(1,body.slide.t/.55,(1.56-body.slide.t)/.26):0;
    const targetRush=Math.max(fast,chute);
    rush+=(targetRush-rush)*dampK(targetRush>rush?7:3.5,dt);
    const want=+prefs.baseFov+(prefs.boostFov==='on'?Math.min(4,pace*.8)+(calm.matches?4:20)*rush+(calm.matches?0:3)*chute:0);
    fov+=(want-fov)*dampK(8,dt);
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
  const reticle=$('#snowAim');
  reticle.hidden=!body||model.snow?.action!=='pick'||!$('#pause').hidden;
  if(!reticle.hidden)reticle.classList.toggle('target',!!aimSnow(cam,people,mine).target);
  if(body)listen(cam,body.p);
  tickSnow(serverTime,people,(from,to)=>{
    const target=people.get(to);
    if(to===mine)sample('snow',.9);
    else if(target?.s)sample('snow',.75,target.s.p);
    if(from===mine||to===mine){
      note(from===mine?'Hit '+people.get(to).name+'!':'Snowball from '+(people.get(from)?.name||'another player'));
    }
  });
  if(body&&state==='play')take.sample(now,people,mine,localTime.value==='room'?skyMode:localTime.value,mode);
  tools.boxes(people,state==='play'&&prefs.hitboxes==='on');
  world.tick(tt, s.p, serverTime,localTime.value==="room"?skyMode:localTime.value); gl.render(scene, cam);
  tools.preview(wheel.open?wheel.at:-1,dt);
}
root.dataset.on = 'menu'; menu(); await document.fonts.load('20px Minecraft').catch(() => {}); requestAnimationFrame(frame); $('#load').remove();
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') window.bb = debug;
