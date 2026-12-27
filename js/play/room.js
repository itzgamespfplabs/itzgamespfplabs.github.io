import { cleanName, cleanChat, tidy, isBad, isStaff } from './names.js';
export const MAX = 10, TICK = 80, NEAR = 1.15;
const num = (x) => typeof x === 'number' && Number.isFinite(x), pick = (a) => a[Math.floor(Math.random() * a.length)];
const item=v=>typeof v==='string' && /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,95}$/.test(v)?v:null;
const clamp=(v,n=1)=>num(v)?Math.max(-n,Math.min(n,v)):0;
export function cleanLook(l){
  const c=Number.isInteger(l?.c)&&l.c>=0&&l.c<=0xffffff?l.c:0xc96b4a;
  const worn={},makeup={},mo={},tweak={};
  for(const slot of ['hat','face','neck','body','badge','back','bottom','hands','holdR','holdL','chest','tag']){
    const id=item(l?.worn?.[slot]);if(id)worn[slot]=id;
  }
  for(const part of ['blush','shadow','lips','lashes','extra']){
    const pair=l?.makeup?.[part];
    if(Array.isArray(pair)&&item(pair[0])&&typeof pair[1]==='string'&&/^#[a-f0-9]{6}$/i.test(pair[1]))makeup[part]=[pair[0],pair[1]];
  }
  for(const key of ['m','s','b','x','y','c'])mo[key]=clamp(l?.mo?.[key]);
  for(const k of ['L','R']){
    const a=l?.tweak?.[k];tweak[k]={flip:a?.flip===true,tilt:clamp(a?.tilt,360),spin:clamp(a?.spin,360)};
  }
  return {c,side:l?.side==='gl'?'gl':'cc',face:item(l?.face)||'classic',fur:item(l?.fur),eye:item(l?.eye),worn,makeup,mo,tweak};
}
export class Room {
  constructor({ code = '', privateRoom=false, easy=false, now = () => Date.now() } = {}) { this.privateRoom=privateRoom;this.sky='auto';this.code = code; this.easy=easy; this.now = now; this.players = new Map(); this.next = 1; this.mode = 'free'; this.phase = 'play'; this.phaseT = 0; this.roundT = now(); }
  get host(){return this.privateRoom?this.players.keys().next().value||0:0}
  get size() { return this.players.size; }
  join(send, hi = {}, owner = false) {
    if (this.size >= MAX) { send({ t: 'full' }); return 0; }
    const id = this.next++, names = new Set([...this.players.values()].map((p) => p.name.toLowerCase())), base = cleanName(hi.name, owner); let name = base;
    for (let i = 2; names.has(name.toLowerCase()); i++) name = base.slice(0, 10) + i;
    const p = { id, name, owner: owner === true, look: cleanLook(hi.look), send, hot: false, tags: 0, best: 0, free: this.now(), lock: 0, safe: 0, s: null, st: 0, moved: this.now(), sus: 0, n: 0, nt: 0 };
    this.players.set(id, p); send({ t: 'you', id, name, code: this.code, now: this.now() });
    if (this.modeFor() === this.mode && this.mode === 'infection') this.heat(p, 1500); 
    this.settle(); return id;
  }
  crown(id, on) { const p = this.players.get(id); if (p && p.owner !== on) { p.owner = on; this.roster(); } }
  edit(id, { name, c } = {}) {
    const p = this.players.get(id); if (!p) return 'That player already left.';
    if (name !== undefined) {
      const n = typeof name === 'string' ? tidy(name) : '';
      if (n.length < 2 || isBad(name) || !p.owner && isStaff(name)) return 'That name is not allowed.';
      if ([...this.players.values()].some((q) => q !== p && q.name.toLowerCase() === n.toLowerCase())) return 'Someone here already has that name.';
      p.name = n;
    }
    if (c !== undefined) { if (!Number.isInteger(c) || c < 0 || c > 0xffffff) return 'That color does not work.'; p.look = { ...p.look, c }; }
    this.roster(); return '';
  }
  leave(id) { if (this.players.delete(id)) this.settle(); }
  modeFor() { return this.size < 2 ? 'free' : this.size < 4 ? 'tag' : 'infection'; }
  settle() { const m = this.modeFor(); if (m !== this.mode) { this.mode = m; this.round(); } else if (m !== 'free' && this.phase === 'play' && ![...this.players.values()].some((p) => p.hot)) this.round(); else { this.check(); this.roster(); } }
  heat(p, wait) { const t = this.now(); if (!p.hot) p.best = Math.max(p.best, t - p.free); p.hot = true; p.lock = t + wait; }
  round() {
    const all = [...this.players.values()], t = this.now(); this.phase = 'play'; this.roundT = t;
    for (const p of all) { p.hot = false; p.free = t; p.safe = 0; p.lock = 0; }
    if (this.mode !== 'free' && all.length) { const old = this.first, pool = all.filter((p) => p.id !== old), it = pick(pool.length ? pool : all); this.first = it.id; this.heat(it, 2500); }
    this.cast({ t: 'round', mode: this.mode }); this.roster();
  }
  check() { if (this.mode === 'infection' && this.phase === 'play' && [...this.players.values()].every((p) => p.hot)) { this.phase = 'over'; this.phaseT = this.now() + 5000; this.cast({ t: 'over', ms: this.now() - this.roundT }); } }
  tag(by, id) {
    const a = this.players.get(by), b = this.players.get(id), t = this.now();
    if (!a || !b || a === b || this.phase !== 'play' || !a.hot || b.hot || !a.s || !b.s || t < a.lock || t < b.safe || t < a.sus) return false;
    if (Math.hypot(a.s[0] - b.s[0], a.s[1] - b.s[1], a.s[2] - b.s[2]) > NEAR + 2.2) return false;
    a.tags++; this.heat(b, 1500);
    if (this.mode === 'tag') { a.hot = false; a.free = t; a.safe = t + 2500; }
    this.cast({ t: 'tag', by, id }); this.check(); this.roster(); return true;
  }
  on(id, m) {
    const p = this.players.get(id), t = this.now(); if (!p || !m || typeof m !== 'object') return;
    if (t - p.nt > 1000) { p.nt = t; p.n = 0; } if (++p.n > 40) return;
    if(m.t==='sky'){
      if(this.host!==id||!['auto','sunrise','day','sunset','night'].includes(m.sky)||this.sky===m.sky)return;
      this.sky=m.sky;
      this.cast({t:'sky',sky:this.sky});
      return;
    }
    if(m.t==='snow'){
      if(!p.s||t<p.lock||this.phase!=='play'||t<(p.snowReady||0))return;
      if(m.action==='pick'&&!p.snow&&p.s[7]===0){
        p.snow=t;p.snowReady=t+650;
        this.cast({t:'snow',id,action:'pick',at:t});
      }else if(m.action==='throw'&&p.snow&&num(m.yaw)&&num(m.pitch)){
        p.snow=0;p.snowReady=t+550;
        this.cast({t:'snow',id,action:'throw',at:t,target:this.players.has(m.target)&&m.target!==id?m.target:0,yaw:m.yaw%(2*Math.PI),pitch:clamp(m.pitch,1.3)});
      }
      return;
    }
    if (m.t === 's') {
      const s = m.s; if (!Array.isArray(s) || ![15,18].includes(s.length) || !s.every(num) || Math.abs(s[0]) > 60 || Math.abs(s[2]) > 60 || s[1] < -10 || s[1] > 65) return;
      if (p.s) { const d = Math.hypot(s[0] - p.s[0], s[1] - p.s[1], s[2] - p.s[2]); if (d > 3.5 + (24 * Math.min(1500, t - p.st)) / 1000) p.sus = t + 1500; if (d > 0.05) p.moved = t; }
      p.s = s; p.st = t; p.fresh = true;
    } else if (m.t === 'ankles') {
      const q = this.players.get(m.id);
      if (!q || q === p || p.hot || !q.hot || !p.s || !q.s || this.phase !== 'play' || t < (p.taunt || 0) || Math.hypot(p.s[0] - q.s[0], p.s[1] - q.s[1], p.s[2] - q.s[2]) > 14) return;
      p.taunt = t + 3500; this.cast({ t: 'ankles', by: id, id: m.id });
    } else if (m.t === 'tag' && num(m.id)) this.tag(id, m.id);
    else if (m.t === 'chat') this.chat(id, m.text);
  }
  chat(id, raw) {
    const p = this.players.get(id), t = this.now(), said = p.said = (p.said || []).filter((q) => t - q.at < 10000), last = said.at(-1);
    if (last && (t - last.at < 700 || said.length >= 5)) return p.send({ t: 'chatno', why: 'slow' });
    const text = cleanChat(raw);
    if (!text) return p.send({ t: 'chatno', why: 'blocked' });
    if (said.some((q) => q.text === text)) return p.send({ t: 'chatno', why: 'again' });
    said.push({ at: t, text }); p.moved = t;
    this.cast({ t: 'chat', id, name: p.name, owner: p.owner, text });
  }
  tick() {
    const t = this.now(); if (this.phase === 'over' && t > this.phaseT) this.round();
    const out = []; for (const p of this.players.values()) if (p.s && p.fresh) { out.push([p.id, ...p.s]); p.fresh = false; } if (out.length) this.cast({ t: 'snap', n: t, s: out });
    return [...this.players.values()].filter((p) => t - p.moved > 300000).map((p) => p.id);
  }
  roster() { const t = this.now(); this.cast({ t: 'room', host:this.host,sky:this.sky,easy:this.easy, mode: this.mode, phase: this.phase, code: this.code, now: t, start: this.roundT, players: [...this.players.values()].map((p) => ({ id: p.id, snow:p.snow||0, name: p.name, owner: p.owner, look: p.look, hot: p.hot, tags: p.tags, best: p.best, free: p.free, lock: Math.max(0, p.lock - t), safe: Math.max(0, p.safe - t), bot: !!p.bot })) }); }
  cast(m) { for (const p of this.players.values()) p.send(m); }
}
