import { cleanName, cleanChat, tidy, isBad, isStaff } from './names.js';
export const MAX = 10, TICK = 80, NEAR = 1.15;
export const KINDS = ['classic', 'bomb', 'lava', 'hide', 'prop'], LAVA = { wait: 7000, under: 3, speed: .1, more: .0022, touch: .3, over: 7000, gap: 2, hold: 15000, rise: 12, rest: 5 }, SHOW = 7400, ZERO = 45000, SIZES = [.45, 1, 1.9], DISCO = 40000, SLOW = { ms: 10000, rate: .4 }, HIDE = { space: 2.5, count: 20000, time: 150000, over: 8000 }, BOMB = { drop: 2400, most: 30000, step: 2500, least: 15000, stun: 650, safe: 1600, boom: 3600, over: 7500, spare: 8000 };
export const bombs = (left) => left < 2 ? 0 : left < 6 ? 1 : 2;
export const kindOf = (k) => KINDS.includes(k) ? k : 'classic';
const rising = (s) => { const c = LAVA.rise + LAVA.rest; return Math.floor(s / c) * LAVA.rise + Math.min(LAVA.rise, s % c); };
export const lavaRest = (at, t) => { const s = (t - at) / 1000 % (LAVA.rise + LAVA.rest); return t > at && s > LAVA.rise ? LAVA.rise + LAVA.rest - s : 0; };
export const lavaY = (at, base, t, cap = 99) => t < at ? base + (t - at) / LAVA.wait * 1.2 : Math.min(cap, base + LAVA.speed * rising((t - at) / 1000) + LAVA.more * rising((t - at) / 1000) ** 2);
export const drag = (t, slow) => slow ? t - (1 - SLOW.rate) * Math.max(0, Math.min(SLOW.ms, t - slow)) : t;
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
  constructor({ code = '', privateRoom=false, easy=false, kind='classic', now = () => Date.now() } = {}) { this.kind=kindOf(kind);this.fuseAt=0;this.fuseMs=0;this.blown=0;this.flood=null;this.zero=0;this.shown=0;this.disco=0;this.slow=0;this.spot=0;this.seeker=0;this.hideAt=0; this.privateRoom=privateRoom;this.sky='auto';this.code = code; this.easy=easy; this.now = now; this.players = new Map(); this.next = 1; this.mode = 'free'; this.phase = 'play'; this.phaseT = 0; this.roundT = now(); }
  get host(){return this.privateRoom?this.players.keys().next().value||0:0}
  get hiding() { return this.mode === 'hide' || this.mode === 'prop'; }
  get size() { return this.players.size; }
  join(send, hi = {}, owner = false) {
    if (this.size >= MAX) { send({ t: 'full' }); return 0; }
    const id = this.next++, names = new Set([...this.players.values()].map((p) => p.name.toLowerCase())), base = cleanName(hi.name, owner); let name = base;
    for (let i = 2; names.has(name.toLowerCase()); i++) name = base.slice(0, 10) + i;
    const p = { id, name, owner: owner === true, quiet: owner === true && hi.quiet === true, look: cleanLook(hi.look), top: Number.isFinite(hi.top) ? Math.max(8, Math.min(60, hi.top)) : 20, send, hot: false, out: this.kind==='bomb'&&this.mode==='bomb'&&this.phase!=='over'&&this.blown>0||this.mode==='lava'&&this.phase==='play'&&!!this.flood&&this.now()>this.flood.at||this.hiding&&this.phase==='play'&&this.now()>this.hideAt-HIDE.time, fly: false, ice: false, mute: false, mod: false, prop: null, size: 1, wins: 0, tags: 0, best: 0, free: this.now(), lock: 0, safe: 0, s: null, st: 0, moved: this.now(), sus: 0, n: 0, nt: 0 };
    this.players.set(id, p); send({ t: 'you', id, name, code: this.code, now: this.now() });
    if (this.modeFor() === this.mode && this.mode === 'infection') this.heat(p, 1500); 
    this.settle(); return id;
  }
  rise() {
    const low = [...this.players.values()].filter((p) => p.s).map((p) => p.s[1]), base = Math.max(-10, Math.min(20, low.length ? Math.min(...low) : 0)) - LAVA.under;
    const tops = [...this.players.values()].map((p) => p.top).sort((a, b) => a - b), cap = Math.max(base + 6, (tops[tops.length >> 1] ?? 20) - LAVA.gap); this.flood = { at: this.now() + LAVA.wait, base, cap, full: 0 }; this.cast({ t: 'round', mode: 'lava' }); this.roster();
  }
  drown() {
    const t = this.now(), w = drag(t, this.slow); if (this.phase !== 'play' || !this.flood || w < this.flood.at) return;
    const y = lavaY(this.flood.at, this.flood.base, w, this.flood.cap), ids = []; for (const p of this.alive()) if (p.s && !p.fly && p.s[1] - LAVA.touch < y) { p.out = true; p.best = Math.max(p.best, t - this.flood.at); ids.push(p.id); }
    if (ids.length) { this.cast({ t: 'burn', ids, left: this.alive().length }); this.stand(); this.roster(); }
    if (this.phase === 'play' && y >= this.flood.cap) { this.flood.full ||= t; if (t - this.flood.full >= LAVA.hold) { this.stand(true); this.roster(); } }
  }
  stand(end = false) {
    if (this.mode !== 'lava' || this.phase !== 'play') return; const left = this.alive(); if (!end && (left.length > 1 || left.length && this.size < 2)) return;
    this.phase = 'over'; this.phaseT = this.now() + LAVA.over; for (const p of left) p.wins++; this.cast({ t: 'dry', id: left[0]?.id || 0, ids: left.map((p) => p.id), ms: this.flood ? Math.max(0, this.now() - this.flood.at) : 0 });
  }
  drift(on) {
    const t = this.now(); if (on === !!this.slow) return;
    if (on) { this.slow = t; const d = SLOW.ms * (1 - SLOW.rate); if (this.fuseAt) this.fuseAt += d; if (this.hideAt) this.hideAt += d; } else { if (this.flood) this.flood.at += t - drag(t, this.slow); this.slow = 0; }
    this.cast({ t: 'slow', on }); this.roster();
  }
  hide() {
    const t = this.now(), all = [...this.players.values()], it = this.players.get(this.seeker) || pick(all); this.seeker = 0; this.hideAt = t + HIDE.count + HIDE.time; this.heat(it, HIDE.count);
    this.cast({ t: 'round', mode: this.mode, id: it.id }); this.roster();
  }
  seek(end = false) {
    if (!this.hiding || this.phase !== 'play') return; const left = this.alive().filter((p) => !p.hot), by = [...this.players.values()].find((p) => p.hot); if (left.length && !end) return;
    this.phase = 'over'; this.phaseT = this.now() + HIDE.over; for (const p of left.length ? left : by ? [by] : []) p.wins++; this.cast({ t: 'found', over: true, ids: left.map((p) => p.id), by: by?.id || 0 });
  }

  hammer(by, id, word = 'ban') {
    const a = this.players.get(by), b = this.players.get(id), t = this.now(); if (!a || !b || !b.s || t < this.shown) return 0;
    if (this.slow) this.drift(false); if (this.hideAt) this.hideAt += SHOW; this.shown = t + SHOW; this.fuseAt += this.fuseAt ? SHOW : 0; if (this.flood) { this.flood.at += SHOW; if (this.flood.full) this.flood.full += SHOW; } this.phaseT += SHOW;
    this.cast({ t: 'hammer', by, id, word, at: b.s.slice(0, 3), now: t, ms: SHOW }); this.roster(); return SHOW;
  }
  below(by, id) { const me = this.players.get(by), p = this.players.get(id); return !!me && !!p && p !== me && !p.owner && (me.owner || me.mod && !p.mod); }
  power(by, m) {
    const me = this.players.get(by), t = this.now(); if (!me?.owner && !me?.mod || t < this.shown) return '';
    if (!me.owner) { if (!['tag', 'ice', 'mute'].includes(m.act) || m.all === true) return 'Only the owner can do that.'; if (this.players.has(m.id) && !this.below(by, m.id)) return 'You cannot do that to this player.'; }
    if (m.act === 'mod') { const p = this.players.get(m.id); if (!p) return 'That player already left.'; if (p.owner) return ''; if (p.mod !== (m.on === true)) { p.mod = m.on === true; p.send({ t: 'note', text: p.mod ? 'You are a moderator until you leave this lobby. Press O for the mod menu.' : 'You are not a moderator anymore.' }); this.roster(); } return p.mod ? `${p.name} is a moderator until they leave.` : `${p.name} is not a moderator anymore.`; } const all = m.all === true, them = all ? [...this.players.values()].filter((p) => p !== me) : [this.players.get(m.id)].filter(Boolean);
    const who = all ? 'everyone' : them[0]?.name; if (!all && !them.length && ['tag', 'fling', 'fly', 'ice', 'size', 'bring', 'mute'].includes(m.act)) return 'That player already left.';
    if (m.act === 'mode') { this.kind = kindOf(m.kind); this.mode = this.modeFor(); this.flood = null; this.round(); return ''; }
    if (m.act === 'disco') { this.disco = m.on === true ? t + DISCO : 0; this.cast({ t: 'disco', on: !!this.disco }); this.roster(); return ''; }
    if (m.act === 'slow') { if (m.on === true) this.drift(true); return ''; }
    if (m.act === 'chaos') { const all = [...this.players.values()], on = all.every((p) => p.size === 1); for (const p of all) p.size = on ? Math.round((Math.random() < .5 ? .4 + Math.random() * .4 : 1.25 + Math.random()) * 100) / 100 : 1; this.cast({ t: 'chaos', on }); this.roster(); return ''; }
    if (m.act === 'spot') { this.spot = m.on === true && this.players.has(m.id) ? m.id : 0; this.roster(); return ''; }
    if (m.act === 'hide') { if (this.size < 2) return 'This mode needs at least 2 players.'; this.kind = m.kind === 'prop' || m.kind === undefined && this.kind === 'prop' ? 'prop' : 'hide'; this.seeker = this.players.has(m.id) ? m.id : 0; this.mode = this.kind; this.round(); return ''; }
    if (m.act === 'again') { this.round(); return ''; }
    if (m.act === 'zero') { this.zero = m.on === true ? t + ZERO : 0; this.cast({ t: 'zero', on: !!this.zero }); this.roster(); return ''; }
    if (m.act === 'say') { const text = cleanChat(m.text); if (!text) return 'That message is not allowed.'; this.cast({ t: 'shout', text }); return ''; }
    if (m.act === 'tag') {
      if (!['tag', 'infection', 'bomb'].includes(this.mode) || this.phase !== 'play') return 'Tagging works in Tag, Infection and Bomb Tag.';
      const pool = them.filter((p) => !p.out); if (!pool.length) return 'Nobody to tag.';
      if (!all && this.mode !== 'infection') for (const p of this.players.values()) if (p.hot) { p.hot = false; p.free = t; p.lock = 0; }
      for (const p of pool) this.heat(p, 1000); if (all && me.hot) { me.hot = false; me.free = t; } this.cast({ t: 'zap', ids: pool.map((p) => p.id) }); this.check(); this.roster(); return '';
    }
    if (m.act === 'fling') { for (const p of them) { const a = Math.random() * 6.283, k = 9 + Math.random() * 4; p.sus = t + 2500; this.cast({ t: 'fling', id: p.id, v: [Math.cos(a) * k, 14.5, Math.sin(a) * k] }); } return ''; }
    if (m.act === 'bring') { if (!me.s) return ''; them.forEach((p, i) => { const a = i * 2.4 + .6; p.sus = t + 1500; p.send({ t: 'put', p: [me.s[0] + Math.cos(a) * 1.7, me.s[1] + .5, me.s[2] + Math.sin(a) * 1.7] }); }); return ''; }
    if (m.act === 'fly' || m.act === 'ice' || m.act === 'mute') { for (const p of them) p[m.act] = m.on === true; this.roster(); return m.act === 'mute' ? `${who} ${m.on === true ? 'cannot chat now' : 'can chat again'}.` : ''; }
    if (m.act === 'size') { if (SIZES.includes(m.size)) for (const p of them) p.size = m.size; this.roster(); return ''; }
    return '';
  }
  badge(id, on) { const p = this.players.get(id); if (p?.owner && p.quiet === on) { p.quiet = !on; this.roster(); } }
  crown(id, on) { const p = this.players.get(id); if (p && p.owner !== on) { p.owner = on; if (on) p.mod = false; this.roster(); } }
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
  alive() { return [...this.players.values()].filter((p) => !p.out); }
  light() {
    const t = this.now(), left = this.alive(), want = bombs(left.length), fresh = left.filter((p) => !this.lit?.includes(p.id)), pool = fresh.length >= want ? fresh : left;
    this.phase = 'play'; this.lit = [];
    for (const p of left) { p.hot = false; p.safe = p.lock = 0; }
    while (this.lit.length < want) { const p = pick(pool.filter((q) => !q.hot)); this.heat(p, BOMB.drop); this.lit.push(p.id); }
    this.fuseMs = Math.max(BOMB.least, BOMB.most - BOMB.step * this.blown); this.fuseAt = t + BOMB.drop + this.fuseMs;
    this.cast({ t: 'round', mode: 'bomb', ids: this.lit, blown: this.blown }); this.roster();
  }
  keepLit() {
    if (this.phase === 'over') return;
    const left = this.alive(), t = this.now();
    if (left.length < 2) return this.win(left[0]);
    if (this.phase !== 'play') return;
    const want = bombs(left.length), hot = left.filter((p) => p.hot);
    while (hot.length > want) { const p = hot.pop(); p.hot = false; p.lock = 0; }
    if (hot.length < want) {
      const ids = [];
      while (hot.length < want) { const p = pick(left.filter((q) => !q.hot)); this.heat(p, BOMB.stun); hot.push(p); ids.push(p.id); }
      this.fuseAt = Math.max(this.fuseAt, t + BOMB.spare); this.cast({ t: 'drop', ids });
    }
  }
  blow() {
    const ids = [];
    for (const p of this.alive()) if (p.hot) { p.hot = false; p.out = true; p.lock = 0; ids.push(p.id); }
    this.blown++; const left = this.alive(); this.cast({ t: 'boom', ids, left: left.length });
    if (left.length < 2) return this.win(left[0]);
    this.phase = 'boom'; this.phaseT = this.now() + BOMB.boom; this.roster();
  }
  win(p) {
    this.phase = 'over'; this.phaseT = this.now() + BOMB.over;
    for (const q of this.players.values()) { q.hot = false; q.lock = 0; }
    if (p) { p.wins++; this.cast({ t: 'win', id: p.id }); } this.roster();
  }
  modeFor() { return this.kind === 'lava' && this.size ? 'lava' : this.size < 2 ? 'free' : this.kind === 'hide' || this.kind === 'prop' ? this.kind : this.kind === 'bomb' ? 'bomb' : this.size < 4 ? 'tag' : 'infection'; }
  settle() { const m = this.modeFor(); if (m !== this.mode) { this.mode = m; this.round(); } else if (m === 'bomb') { this.keepLit(); this.roster(); } else if (m === 'lava') { this.stand(); this.roster(); } else if (m !== 'free' && this.phase === 'play' && ![...this.players.values()].some((p) => p.hot)) this.round(); else { this.check(); this.roster(); } }
  heat(p, wait) { const t = this.now(); if (!p.hot) p.best = Math.max(p.best, t - p.free); p.hot = true; p.lock = t + wait; }
  round() {
    const all = [...this.players.values()], t = this.now(); this.phase = 'play'; this.roundT = t;
    for (const p of all) { p.hot = false; p.free = t; p.safe = 0; p.lock = 0; p.out = false; p.prop = null; }
    this.blown = 0; this.fuseAt = 0; this.flood = null; this.hideAt = 0; if (this.slow) { this.slow = 0; this.cast({ t: 'slow', on: false }); } if (this.hiding) return this.hide(); if (this.mode === 'bomb') return this.light(); if (this.mode === 'lava') return this.rise();
    if (this.mode !== 'free' && all.length) { const old = this.first, pool = all.filter((p) => p.id !== old), it = pick(pool.length ? pool : all); this.first = it.id; this.heat(it, 2500); }
    this.cast({ t: 'round', mode: this.mode }); this.roster();
  }
  check() { this.seek(); if (this.mode === 'infection' && this.phase === 'play' && [...this.players.values()].every((p) => p.hot)) { this.phase = 'over'; this.phaseT = this.now() + 5000; this.cast({ t: 'over', ms: this.now() - this.roundT }); } }
  tag(by, id) {
    const a = this.players.get(by), b = this.players.get(id), t = this.now();
    if (!a || !b || a === b || t < this.shown || a.ice || this.phase !== 'play' || !a.hot || b.hot || a.out || b.out || this.mode === 'bomb' && t >= this.fuseAt || !a.s || !b.s || t < a.lock || t < b.safe || t < a.sus) return false;
    if (Math.hypot(a.s[0] - b.s[0], a.s[1] - b.s[1], a.s[2] - b.s[2]) > NEAR + 2.2) return false;
    if (this.hiding) { a.tags++; b.out = true; b.prop = null; this.seeker ||= b.id; this.cast({ t: 'found', by, id, left: this.alive().length - 1 }); this.seek(); this.roster(); return true; }
    a.tags++; this.heat(b, this.mode === 'bomb' ? BOMB.stun : 1500);
    if (this.mode === 'bomb') { a.hot = false; a.free = t; a.safe = t + BOMB.safe; }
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
    } else if (m.t === 'prop') {
      const a = m.as; if (this.mode !== 'prop' || this.phase !== 'play' || p.hot || p.out || t < (p.propAt || 0) || !Array.isArray(a) || a.length !== 2 || !a.every((n) => Number.isInteger(n) && n >= 0 && n < 4e6)) return;
      if (p.s && this.alive().some((q) => q !== p && q.prop && q.s && Math.hypot(p.s[0] - q.s[0], p.s[1] - q.s[1], p.s[2] - q.s[2]) < HIDE.space)) return;
      p.propAt = t + 800; p.prop = [a[0], a[1]]; this.cast({ t: 'prop', id, as: p.prop });
    } else if (m.t === 'ankles') {
      const q = this.players.get(m.id);
      if (!q || q === p || p.out || p.hot || !q.hot || !p.s || !q.s || this.phase !== 'play' || t < (p.taunt || 0) || Math.hypot(p.s[0] - q.s[0], p.s[1] - q.s[1], p.s[2] - q.s[2]) > 14) return;
      p.taunt = t + 3500; this.cast({ t: 'ankles', by: id, id: m.id });
    } else if (m.t === 'tag' && num(m.id)) this.tag(id, m.id);
    else if (m.t === 'chat') this.chat(id, m.text);
  }
  chat(id, raw) {
    const p = this.players.get(id), t = this.now(), said = p.said = (p.said || []).filter((q) => t - q.at < 10000), last = said.at(-1);
    if (last && (t - last.at < 700 || said.length >= 5)) return p.send({ t: 'chatno', why: 'slow' });
    if (p.mute) return p.send({ t: 'chatno', why: 'muted' });
    const text = cleanChat(raw);
    if (!text) return p.send({ t: 'chatno', why: 'blocked' });
    if (said.some((q) => q.text === text)) return p.send({ t: 'chatno', why: 'again' });
    said.push({ at: t, text }); p.moved = t;
    this.cast({ t: 'chat', id, name: p.name, owner: p.owner && !p.quiet, mod: p.mod, text });
  }
  tick() {
    const t = this.now(); if (this.slow && t > this.slow + SLOW.ms) this.drift(false); if (this.disco && t > this.disco) { this.disco = 0; this.cast({ t: 'disco', on: false }); this.roster(); } if (this.hiding && this.phase === 'play' && t > this.hideAt) { this.seek(true); this.roster(); } if (this.zero && t > this.zero) { this.zero = 0; this.cast({ t: 'zero', on: false }); this.roster(); } if (this.mode === 'lava' && t > this.shown) this.drown(); if (this.phase === 'over' && t > this.phaseT) this.round(); else if (this.mode === 'bomb' && this.phase === 'boom' && t > this.phaseT) this.light(); else if (this.mode === 'bomb' && this.phase === 'play' && t >= this.fuseAt) this.blow();
    const out = []; for (const p of this.players.values()) if (p.s && p.fresh) { out.push([p.id, ...p.s]); p.fresh = false; } if (out.length) this.cast({ t: 'snap', n: t, s: out });
    return [...this.players.values()].filter((p) => t - p.moved > (p.out ? 900000 : 300000)).map((p) => p.id);
  }
  roster() { const t = this.now(), all = ({ t: 'room', host:this.host,sky:this.sky,easy:this.easy, kind: this.kind, fuse: this.mode === 'bomb' && this.phase === 'play' ? this.fuseAt : 0, fuseMs: this.fuseMs, flood: this.mode === 'lava' && this.phase !== 'free' ? this.flood : null, zero: !!this.zero, disco: !!this.disco, slow: this.slow, spot: this.players.has(this.spot) ? this.spot : 0, hideAt: this.hiding && this.phase === 'play' ? this.hideAt : 0, mode: this.mode, phase: this.phase, code: this.code, now: t, start: this.roundT, players: [...this.players.values()].map((p) => ({ id: p.id, snow:p.snow||0, name: p.name, owner: p.owner, mod: p.mod, look: p.look, hot: p.hot, out: p.out, fly: p.fly, ice: p.ice, size: p.size, prop: p.prop, wins: p.wins, tags: p.tags, best: p.best, free: p.free, lock: Math.max(0, p.lock - t), safe: Math.max(0, p.safe - t), bot: !!p.bot })) });
    const shy = [...this.players.values()].filter((p) => p.owner && p.quiet).map((p) => p.id);
    for (const q of this.players.values()) q.send(!shy.length && !q.owner && !q.mod ? all : { ...all, players: all.players.map((p) => p.id === q.id && q.owner ? { ...p, quiet: !!q.quiet } : q.owner ? { ...p, mute: !!this.players.get(p.id)?.mute } : { ...p, ...(shy.includes(p.id) ? { owner: false } : {}), ...(q.mod ? { mute: !!this.players.get(p.id)?.mute } : {}) }) });
  }
  cast(m) { for (const p of this.players.values()) p.send(m); }
}
