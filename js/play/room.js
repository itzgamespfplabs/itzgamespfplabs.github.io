import { cleanName, cleanChat, tidy, isBad, isStaff } from './names.js';
import { partsAt, weigh, waterY, SINK } from './tide.js';
import { RULES, course } from './course.js';
import { Game, HOOPS } from './ball.js';
import { Film, FILM } from './film.js';
export const MAX = 10, TICK = 80, NEAR = 1.15;
export const KINDS = ['classic', 'bomb', 'lava', 'hide', 'prop'], LAVA = { wait: 7000, under: 3, speed: .1, more: .0022, touch: .3, over: 7000, gap: 2, hold: 15000, rise: 12, rest: 5 }, SHOW = 7400, ZERO = 45000, SIZES = [.45, 1, 1.9], DISCO = 40000, SLOW = { ms: 10000, rate: .4 }, HIDE = { space: 2.5, count: 20000, time: 150000, over: 8000 }, BOMB = { drop: 2400, most: 30000, step: 2500, least: 15000, stun: 650, safe: 1600, boom: 3600, over: 7500, spare: 8000 };
export const HORROR = { space: 2.5, count: 12000, time: 100000, over: 8000 }, UFO = { lift: 3000, moon: 8000, back: 134000, lap: 42000, alive: 13, hearts: 3, down: 5000, mag: 12, spare: 36, most: 120, load: 1500, kill: 10, boss: 30, wave: 12, spark: 5000 };
export const EVENTS = { meteor: { warn: 5000, ms: 40000 }, tornado: { warn: 6000, ms: 86000, full: true }, fireworks: { warn: 4000, ms: 44000 }, tsunami: { warn: 8000, ms: 112000, full: true }, giant: { warn: 2500, ms: 50000 }, ufo: { warn: 5000, ms: 139000, full: true }, horror: { warn: 0, ms: 9e6, full: true }, boss: { warn: 5000, ms: 130000, full: true }, kart: { warn: 5000, ms: 215000, full: true }, ski: { warn: 5000, ms: 155000, full: true }, hoops: { warn: 5000, ms: HOOPS.go + HOOPS.time + HOOPS.extra + 20000, full: true }, theater: { warn: 3000, ms: FILM.last, full: true } };
export const wavesOf = (n) => n < 4 ? 3 : n < 7 ? 4 : 5;
export const packOf = (wave, n) => 2 + wave + Math.round(n * (.9 + .45 * wave));
export const huntOf = (mode) => mode === 'horror' ? HORROR : HIDE;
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
  constructor({ code = '', privateRoom=false, easy=false, kind='classic', now = () => Date.now() } = {}) { this.kind=kindOf(kind);this.fuseAt=0;this.fuseMs=0;this.blown=0;this.flood=null;this.zero=0;this.shown=0;this.disco=0;this.slow=0;this.spot=0;this.seeker=0;this.hideAt=0;this.event=null;this.boss=null;this.raid=null; this.privateRoom=privateRoom;this.sky='auto';this.code = code; this.easy=easy; this.now = now; this.players = new Map(); this.next = 1; this.mode = 'free'; this.phase = 'play'; this.phaseT = 0; this.roundT = now(); }
  get host(){return this.privateRoom?this.players.keys().next().value||0:0}
  get hiding() { return this.mode === 'hide' || this.mode === 'prop' || this.mode === 'horror'; }
  get size() { return this.players.size; }
  join(send, hi = {}, owner = false) {
    if (this.size >= MAX) { send({ t: 'full' }); return 0; }
    const id = this.next++, names = new Set([...this.players.values()].map((p) => p.name.toLowerCase())), base = cleanName(hi.name, owner); let name = base;
    for (let i = 2; names.has(name.toLowerCase()); i++) name = base.slice(0, 10) + i;
    const p = { id, name, owner: owner === true, quiet: owner === true && hi.quiet === true, look: cleanLook(hi.look), top: Number.isFinite(hi.top) ? Math.max(8, Math.min(60, hi.top)) : 20, send, hot: false, out: this.kind==='bomb'&&this.mode==='bomb'&&this.phase!=='over'&&this.blown>0||(this.event?.kind==='tsunami'||this.event?.kind==='tornado')&&this.now()>this.event.at||this.mode==='lava'&&this.phase==='play'&&!!this.flood&&this.now()>this.flood.at||this.hiding&&this.phase==='play'&&this.now()>this.hideAt-huntOf(this.mode).time, fly: false, ice: false, mute: false, mod: false, prop: null, size: 1, wins: 0, tags: 0, best: 0, free: this.now(), lock: 0, safe: 0, s: null, st: 0, moved: this.now(), sus: 0, n: 0, nt: 0 };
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
    const t = this.now(), all = [...this.players.values()], it = this.players.get(this.seeker) || pick(all); this.seeker = 0; const h = huntOf(this.mode); this.hideAt = t + h.count + h.time; this.heat(it, h.count);
    this.cast({ t: 'round', mode: this.mode, id: it.id }); this.roster();
  }
  seek(end = false) {
    if (!this.hiding || this.phase !== 'play') return; const left = this.alive().filter((p) => !p.hot), by = [...this.players.values()].find((p) => p.hot); if (left.length && !end) return;
    this.phase = 'over'; this.phaseT = this.now() + huntOf(this.mode).over; for (const p of left.length ? left : by ? [by] : []) p.wins++; this.cast({ t: 'found', over: true, ids: left.map((p) => p.id), by: by?.id || 0 });
  }

  start(by, kind) {
    const e = Object.hasOwn(EVENTS, String(kind)) ? EVENTS[kind] : null, t = this.now(), me = this.players.get(by); if (!e || !me) return ''; if (kind === 'horror' && this.size < 2) return 'Horror mode needs at least 2 players.';
    if (this.event) this.stop(); this.tided = false; this.load = {}; this.strainAt = 0; const on = [...this.players.values()].filter((p) => p.s), c = on.length ? [0, 2].map((i) => on.reduce((a, p) => a + p.s[i], 0) / on.length) : [0, 0], far = Math.hypot(...c), k = far > 24 ? 24 / far : 1;
    this.event = { kind, by, at: t + e.warn, end: t + e.warn + e.ms, seed: Math.floor(Math.random() * 1e9), c: c.map((v) => Math.round(v * k * 10) / 10) }; this.boss = this.raid = null; if (kind === 'ufo') { const of = wavesOf(this.size); this.event.back = UFO.moon + of * UFO.lap; this.event.end = this.event.at + this.event.back + 5000; this.raid = { of, queue: [], drip: 0, wave: 0, list: [], n: 0, total: 0, next: this.event.at + UFO.moon + 3500, told: 0 }; for (const p of this.players.values()) { p.hearts = UFO.hearts; p.down = 0; p.mag = UFO.mag; p.spare = UFO.spare; p.loadAt = p.dryAt = 0; } }
    if (kind === 'tsunami') { const low = on.map((p) => p.s[1]); Object.assign(this.event, { base: Math.round(Math.max(-10, Math.min(20, low.length ? Math.min(...low) : 0)) * 10) / 10, dir: Math.round(Math.random() * 628) / 100, rafts: 5 + Math.ceil(this.size / 2) }); }
    this.run = null; if (RULES[kind]) { const grid = [...this.players.keys()].sort(() => Math.random() - .5); Object.assign(this.event, { go: this.event.at + RULES[kind].go, grid }); this.run = { marks: new Map(), first: 0, done: 0 }; }
    this.film = kind === 'theater' ? new Film(this, by) : null; this.hoops = null; if (kind === 'hoops') { this.event.go = this.event.at + HOOPS.go; this.hoops = new Game(this, this.event.go); }
    if (kind === 'giant') me.size = 9; if (kind === 'horror') { me.size = 1.5; this.seeker = by; }
    if (kind === 'boss') { const hp = 10 + 14 * this.size; this.boss = { x: this.event.c[0], z: this.event.c[1], yaw: 0, hp, max: hp, act: 'drop', at: this.event.at, next: this.event.at + 5500, tx: 0, tz: 0, dir: 1, balls: [], told: 0 }; }
    this.cast({ t: 'event', ...this.event }); if (e.full) { this.mode = this.modeFor(); this.round(); } else this.roster(); return '';
  }
  stop() {
    const e = this.event; if (!e) return; this.event = this.boss = this.raid = this.run = this.hoops = this.film = null; const p = this.players.get(e.by); if (p && (e.kind === 'giant' || e.kind === 'horror')) p.size = 1; if (e.kind === 'horror') this.seeker = 0;
    this.cast({ t: 'event', kind: e.kind, off: true }); const m = this.modeFor(); if (m !== this.mode) { this.mode = m; this.round(); } else this.roster();
  }
  invade(t) {
    const r = this.raid, e = this.event; if (!r || r.done) return; const all = [...this.players.values()].filter((p) => p.s); if (t > e.at + e.back - 1500) { r.done = true; this.cast({ t: 'raidover', won: false }); return; }
    if (!r.list.length && !r.queue.length && t > r.next) {
      if (r.wave >= r.of) { r.done = true; for (const p of this.players.values()) p.wins++; e.back = t - e.at + 6500; e.end = e.at + e.back + 5000; this.cast({ t: 'raidover', won: true }); this.roster(); return; }
      r.wave++; if (r.wave > 1) for (const p of this.players.values()) { if (p.out) { p.out = false; p.hearts = UFO.hearts; p.mag = UFO.mag; this.cast({ t: 'back', id: p.id }); } this.give(p, UFO.wave); } this.roster(); const size = Math.max(1, all.length), last = r.wave === r.of, n = packOf(r.wave, size);
      for (let i = 0; i < n; i++) { const big = last && !i || size > 5 && r.wave === r.of - 1 && !i; r.queue.push({ big, hp: big ? 14 + 8 * size : 2 + Math.min(3, r.wave) }); }
      r.total = r.queue.reduce((a, q) => a + q.hp, 0); this.cast({ t: 'wave', n: r.wave, of: r.of, last }); r.told = 0;
    }
    for (const p of this.players.values()) this.arm(p, t);
    while (r.queue.length && r.list.length < UFO.alive && (t > r.drip || r.list.length < 4)) { const q = r.queue.shift(), c = all.length ? pick(all).s : [0, 0, 0], a = Math.random() * 6.283, d = 13 + Math.random() * 7; let x = c[0] + Math.sin(a) * d, z = c[2] + Math.cos(a) * d; const k = Math.min(1, 31 / (Math.hypot(x, z) || 1)); r.list.push({ i: ++r.n, x: x * k, z: z * k, yaw: 0, hp: q.hp, max: q.hp, big: q.big, next: t + 1800 + Math.random() * 2500, way: null }); r.drip = t + 450; }
    const up = all.filter((p) => !p.out && !p.ice); for (const q of r.list) {
      if (!up.length) break; let p = up[0], best = 1e9; for (const o of up) { const d = Math.hypot(o.s[0] - q.x, o.s[2] - q.z); if (d < best) { best = d; p = o; } }
      if (!q.way || t > q.swap || Math.hypot(q.way[0] - q.x, q.way[1] - q.z) < .6) { const a = Math.atan2(q.x - p.s[0], q.z - p.s[2]) + (Math.random() - .5) * 2, d = q.big ? 9 : 7 + Math.random() * 6; let x = p.s[0] + Math.sin(a) * d, z = p.s[2] + Math.cos(a) * d; const k = Math.min(1, 32 / (Math.hypot(x, z) || 1)); q.way = [x * k, z * k]; q.swap = t + 2600 + Math.random() * 2000; }
      const x = q.way[0] - q.x, z = q.way[1] - q.z, d = Math.hypot(x, z) || 1, v = (q.big ? .15 : .21 + .025 * r.wave) * Math.min(1, d); q.x += x / d * v; q.z += z / d * v; q.yaw = Math.atan2(p.s[0] - q.x, p.s[2] - q.z);
      if (t > q.next && best < 30) { q.shots = (q.shots || 0) + 1; const burst = q.big ? q.shots % 4 : r.wave > 1 ? q.shots % 2 : 0; q.next = t + (burst ? 260 : q.big ? 1300 : Math.max(1100, 2500 - r.wave * 300) + Math.random() * 1300); const lead = Math.min(.9, best / 19) * (.35 + .13 * r.wave), aim = p.s.slice(0, 3).map((w, i) => w + (p.s[3 + i] || 0) * lead * (i === 1 ? .3 : 1)); this.cast({ t: 'bolt', i: q.i, at: t, from: [q.x, q.z].map((w) => Math.round(w * 100) / 100), to: aim.map((w) => Math.round(w * 100) / 100), big: q.big }); }
    }
    if (t - r.told >= 150) { r.told = t; this.cast({ t: 'raid', wave: r.wave, of: r.of, total: r.total, left: r.list.length + r.queue.length, hp: [...r.list, ...r.queue].reduce((a, q) => a + q.hp, 0), list: r.list.map((q) => [q.i, Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100, Math.round(q.yaw * 100) / 100, q.hp, q.max, q.big ? 1 : 0]) }); }
  }
  ammo(p, plus = 0) { p.send({ t: 'ammo', mag: p.mag, spare: p.spare, plus, load: p.loadAt ? Math.max(1, p.loadAt - this.now()) : 0 }); }
  give(p, n) { p.mag ??= UFO.mag; p.spare = Math.min(UFO.most, (p.spare ?? UFO.spare) + n); p.dryAt = 0; if (!p.mag && !p.loadAt) this.reload(p, this.now()); this.ammo(p, n); }
  reload(p, t) { if (!this.raid || this.raid.done) return; p.mag ??= UFO.mag; p.spare ??= UFO.spare; if (p.loadAt || p.mag >= UFO.mag || !p.spare || t < (p.down || 0)) return; p.loadAt = t + UFO.load; this.ammo(p); this.cast({ t: 'load', id: p.id, ms: UFO.load }); }
  arm(p, t) { if (p.loadAt && t >= p.loadAt) { const n = Math.min(UFO.mag - p.mag, p.spare); p.mag += n; p.spare -= n; p.loadAt = 0; this.ammo(p); } if (p.mag === 0 && p.spare === 0) { p.dryAt ||= t + UFO.spark; if (t >= p.dryAt) this.give(p, 6); } }
  standings() { return [...(this.run?.marks || [])].map(([id, m]) => [id, m.n, m.ms || 0]); }
  gate(p, n, t) {
    const r = this.run, e = this.event; if (!r || r.over || !p.s || t < e.go) return; const c = course(e.kind), m = r.marks.get(p.id) || { n: 0, at: e.go }; if (n !== m.n + 1 || m.ms || n > c.total) return; const g = c.gates[m.n % c.rule.gates], near = Math.hypot(p.s[0] - g.x, p.s[2] - g.z), gap = c.path.length / c.rule.gates / 42 * 1000; if (near > 15 || t - m.at < gap) return;
    m.n = n; m.at = t; if (n === c.total) { m.ms = t - e.go; r.done++; r.first ||= t; if (r.done === 1) p.wins++; } r.marks.set(p.id, m); this.cast({ t: 'race', marks: this.standings() }); if (m.ms) this.roster();
  }
  lap(t) {
    const r = this.run, e = this.event; if (!r || r.over || t < e.go) return; const rule = RULES[e.kind], ids = [...this.players.keys()], left = ids.filter((id) => !r.marks.get(id)?.ms); if (left.length && t < e.go + rule.limit && !(r.first && t > r.first + rule.grace)) return;
    r.over = true; e.end = t + 10000; this.cast({ t: 'raceover', marks: this.standings().filter(([id]) => this.players.has(id)).sort((a, b) => (a[2] || 9e9) - (b[2] || 9e9) || b[1] - a[1]) });
  }
  lose(p, t) { if (p.out) return; p.out = true; this.cast({ t: 'gone', id: p.id, left: this.alive().length }); this.roster(); }
  strain(t) {
    const e = this.event, s = (t - e.at) / 1000; if (s < 2 || t < (this.strainAt || 0)) return; const dt = Math.min(.5, (t - (this.strainAt || t) + 240) / 1000); this.strainAt = t + 240; this.load ||= {}; const parts = partsAt(e, s), sum = weigh(parts, this.alive().filter((p) => p.s).map((p) => ({ x: p.s[0], y: p.s[1], z: p.s[2], top: waterY(e, p.s[0], p.s[2], s) + .7 }))), seen = new Set();
    for (const q of parts) { if (seen.has(q.group)) continue; seen.add(q.group); const over = (sum[q.group] || 0) > q.cap; this.load[q.group] = Math.max(0, (this.load[q.group] || 0) + (over ? dt : -dt * .8)); if (this.load[q.group] >= SINK) { this.load[q.group] = 0; const group = parts.filter((o) => o.group === q.group).sort((a, b) => a.r - b.r); (e.gone ||= []).push(group[0].key); this.cast({ t: 'part', gone: e.gone }); } }
  }
  flooded(t) { const e = this.event; if (e.kind === 'tsunami' && !this.tided) this.strain(t); if (this.tided || t < e.at + 3000) return; const left = this.alive(); if (left.length && t < e.end - 4000) return; this.tided = true; for (const p of left) p.wins++; e.end = Math.min(e.end, t + 4500); this.cast({ t: 'tideover', ids: left.map((p) => p.id) }); this.roster(); }
  blast(p, m, t) {
    const r = this.raid; if (!r || !p.s || p.out || t < (p.pew || 0) || t < (p.down || 0) || p.ice || !num(m.yaw) || !num(m.pitch) || t < this.event.at + UFO.moon) return; p.mag ??= UFO.mag; p.spare ??= UFO.spare; this.arm(p, t); if (p.loadAt) return; if (p.mag <= 0) return this.reload(p, t); p.pew = t + 210; p.mag--; const q = r.list.find((a) => a.i === m.i); let hit = 0;
    if (q) { const x = q.x - p.s[0], z = q.z - p.s[2], d = Math.hypot(x, z), off = Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - m.yaw), Math.cos(Math.atan2(x, z) - m.yaw))); if (d < 48 && (d < 2.5 || off < Math.atan2(q.big ? 2.6 : 1.6, d) + .08)) { hit = q.i; q.hp--; if (q.hp <= 0) { r.list = r.list.filter((a) => a !== q); p.tags++; this.give(p, q.big ? UFO.boss : UFO.kill); if (!r.list.length && !r.queue.length) r.next = t + 3500; r.told = 0; } } }
    if (!p.mag) this.reload(p, t); this.ammo(p);
    this.cast({ t: 'pew', id: p.id, yaw: m.yaw % 6.2832, pitch: clamp(m.pitch, 1.5), i: hit, dead: !!hit && q.hp <= 0 });
  }
  hurt(p, t) { if (!this.raid || this.raid.done || p.out || t < (p.down || 0) || t < (p.sore || 0)) return; p.sore = t + 800; p.hearts = (p.hearts ?? UFO.hearts) - 1; if (p.hearts <= 0) { this.cast({ t: 'hearts', id: p.id, n: 0 }); this.lose(p, t); if (!this.alive().length) { this.raid.done = true; const e = this.event; e.back = t - e.at + 4500; e.end = e.at + e.back + 5000; this.cast({ t: 'raidover', won: false }); this.roster(); } } else this.cast({ t: 'hearts', id: p.id, n: p.hearts }); }
  prowl(t) {
    const b = this.boss, e = this.event; if (!b || t < e.at) return; const aim = () => [...this.players.values()].filter((p) => p.s);
    for (const q of b.balls.filter((q) => t >= q.at)) if (b.hp > 0) { b.hp--; this.cast({ t: 'ouch', by: q.by, hp: b.hp }); } b.balls = b.balls.filter((q) => t < q.at);
    if (b.hp <= 0) { if (b.act !== 'dead') { b.act = 'dead'; b.at = t; e.end = t + 8000; for (const p of this.players.values()) p.wins++; b.told = 0; this.roster(); } }
    else if (t > e.at + 3000) {
      const long = { laser: 3900, slam: 2300 }[b.act]; if (long && t > b.at + long) { b.act = 'walk'; b.at = t; b.next = t + (b.hp < b.max * .35 ? 1500 : 3000) + Math.random() * 1800; } if (b.act === 'drop') { b.act = 'walk'; b.at = t; }
      const all = aim(); let p = this.players.get(b.target); if (!p?.s || t > (b.swap || 0)) { p = all.length ? pick(all) : null; b.target = p?.id; b.swap = t + 6000; }
      if (b.act === 'walk' && p) { const x = p.s[0] - b.x, z = p.s[2] - b.z, d = Math.hypot(x, z), turn = Math.atan2(Math.sin(Math.atan2(x, z) - b.yaw), Math.cos(Math.atan2(x, z) - b.yaw)); b.yaw += Math.max(-.14, Math.min(.14, turn)); if (d > 5) { const v = .08 * (b.hp < b.max * .35 ? 3 : 2); b.x += Math.sin(b.yaw) * v; b.z += Math.cos(b.yaw) * v; const r = Math.hypot(b.x, b.z); if (r > 28) { b.x *= 28 / r; b.z *= 28 / r; } } if (t > b.next) { b.act = d < 8 && Math.random() < .7 ? 'slam' : 'laser'; b.at = t; b.tx = p.s[0]; b.tz = p.s[2]; b.dir = Math.random() < .5 ? -1 : 1; b.yaw = Math.atan2(x, z); b.told = 0; } }
    }
    if (t - b.told >= 150) { b.told = t; this.cast({ t: 'boss', ...this.beast() }); }
  }
  beast() { const b = this.boss, r = (v) => Math.round(v * 100) / 100; return b && { x: r(b.x), z: r(b.z), yaw: r(b.yaw), hp: b.hp, max: b.max, act: b.act, at: b.at, tx: r(b.tx), tz: r(b.tz), dir: b.dir }; }
  snowball(p, yaw, pitch, t) { const b = this.boss; if (!b || b.hp <= 0 || !p.s || t < this.event.at + 1500) return; const x = b.x - p.s[0], z = b.z - p.s[2], d = Math.hypot(x, z), off = Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - yaw), Math.cos(Math.atan2(x, z) - yaw))); if (d < 36 && off < Math.atan2(2.9, d) + .03 && pitch < .5) b.balls.push({ by: p.id, at: t + 275 + d / 20 * 1000 }); }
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
    if (m.act === 'event') return this.start(by, m.kind);
    if (m.act === 'eventoff') { this.stop(); return ''; }
    if (this.event && EVENTS[this.event.kind].full && ['mode', 'again', 'hide'].includes(m.act)) this.stop();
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
  leave(id) { if (!this.players.delete(id)) return; if (this.event?.by === id && (this.event.kind === 'horror' || this.event.kind === 'giant') || this.event?.kind === 'horror' && this.size < 2) this.stop(); this.settle(); }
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
  modeFor() { const e = this.size && this.event; if (e?.kind === 'horror') return 'horror'; if (e && EVENTS[e.kind].full) return 'event'; return this.kind === 'lava' && this.size ? 'lava' : this.size < 2 ? 'free' : this.kind === 'hide' || this.kind === 'prop' ? this.kind : this.kind === 'bomb' ? 'bomb' : this.size < 4 ? 'tag' : 'infection'; }
  settle() { const m = this.modeFor(); if (m !== this.mode) { this.mode = m; this.round(); } else if (m === 'bomb') { this.keepLit(); this.roster(); } else if (m === 'lava') { this.stand(); this.roster(); } else if (m !== 'free' && m !== 'event' && this.phase === 'play' && ![...this.players.values()].some((p) => p.hot)) this.round(); else { this.check(); this.roster(); } }
  heat(p, wait) { const t = this.now(); if (!p.hot) p.best = Math.max(p.best, t - p.free); p.hot = true; p.lock = t + wait; }
  round() {
    const all = [...this.players.values()], t = this.now(); this.phase = 'play'; this.roundT = t;
    for (const p of all) { p.hot = false; p.free = t; p.safe = 0; p.lock = 0; p.out = false; p.prop = null; }
    this.blown = 0; this.fuseAt = 0; this.flood = null; this.hideAt = 0; if (this.slow) { this.slow = 0; this.cast({ t: 'slow', on: false }); } if (this.hiding) return this.hide(); if (this.mode === 'bomb') return this.light(); if (this.mode === 'lava') return this.rise();
    if (this.mode !== 'free' && this.mode !== 'event' && all.length) { const old = this.first, pool = all.filter((p) => p.id !== old), it = pick(pool.length ? pool : all); this.first = it.id; this.heat(it, 2500); }
    this.cast({ t: 'round', mode: this.mode }); this.roster();
  }
  check() { this.seek(); if (this.mode === 'infection' && this.phase === 'play' && [...this.players.values()].every((p) => p.hot)) { this.phase = 'over'; this.phaseT = this.now() + 5000; this.cast({ t: 'over', ms: this.now() - this.roundT }); } }
  tag(by, id) {
    const a = this.players.get(by), b = this.players.get(id), t = this.now();
    if (!a || !b || a === b || t < this.shown || a.ice || this.phase !== 'play' || !a.hot || b.hot || a.out || b.out || this.mode === 'bomb' && t >= this.fuseAt || !a.s || !b.s || t < a.lock || t < b.safe || t < a.sus) return false;
    if (Math.hypot(a.s[0] - b.s[0], a.s[1] - b.s[1], a.s[2] - b.s[2]) > NEAR + 2.2) return false;
    if (this.hiding) { a.tags++; b.out = true; b.prop = null; this.seeker ||= b.id; this.cast({ t: 'found', by, id, left: this.alive().length - 1, ...(this.mode === 'horror' ? { horror: true } : {}) }); this.seek(); this.roster(); return true; }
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
      if(m.action==='pick'&&!p.snow&&[0,31,32].includes(p.s[7])){
        p.snow=t;p.snowReady=t+650;
        this.cast({t:'snow',id,action:'pick',at:t});
      }else if(m.action==='throw'&&p.snow&&num(m.yaw)&&num(m.pitch)){
        p.snow=0;p.snowReady=t+550;this.snowball(p,m.yaw,m.pitch,t);
        this.cast({t:'snow',id,action:'throw',at:t,target:this.players.has(m.target)&&m.target!==id?m.target:0,yaw:m.yaw%(2*Math.PI),pitch:clamp(m.pitch,1.3)});
      }
      return;
    }
    if (m.t === 'pew') return this.blast(p, m, t);
    if (m.t === 'reload') return this.reload(p, t);
    if (m.t === 'film') { if (m.a === 'open') { if (this.host === id && !this.event) this.start(id, 'theater'); return; } if (m.a === 'close') { if (this.film && (p.owner || this.host === id && this.film.boss === id)) this.stop(); return; } return this.film?.hear(p, m, t); }
    if (m.t === 'ball') return this.hoops?.on(p, m, t);
    if (m.t === 'gate') return num(m.n) ? this.gate(p, m.n, t) : undefined;
    if (m.t === 'drown') { if ((this.event?.kind === 'tsunami' || this.event?.kind === 'tornado') && !this.tided && t > this.event.at) this.lose(p, t); return; }
    if (m.t === 'ow') return this.hurt(p, t);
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
    const t = this.now(); if (this.event) { if (this.event.kind === 'boss') this.prowl(t); if (this.event?.kind === 'ufo') this.invade(t); if (this.run) this.lap(t); if (this.hoops) this.hoops.tick(t); if (this.film) this.film.tick(t); if (this.event?.kind === 'tsunami' || this.event?.kind === 'tornado') this.flooded(t); if (this.event && t > this.event.end) this.stop(); } if (this.slow && t > this.slow + SLOW.ms) this.drift(false); if (this.disco && t > this.disco) { this.disco = 0; this.cast({ t: 'disco', on: false }); this.roster(); } if (this.hiding && this.phase === 'play' && t > this.hideAt) { this.seek(true); this.roster(); } if (this.zero && t > this.zero) { this.zero = 0; this.cast({ t: 'zero', on: false }); this.roster(); } if (this.mode === 'lava' && t > this.shown) this.drown(); if (this.phase === 'over' && t > this.phaseT) { if (this.event?.kind === 'horror') this.stop(); else this.round(); } else if (this.mode === 'bomb' && this.phase === 'boom' && t > this.phaseT) this.light(); else if (this.mode === 'bomb' && this.phase === 'play' && t >= this.fuseAt) this.blow();
    const out = []; for (const p of this.players.values()) if (p.s && p.fresh) { out.push([p.id, ...p.s]); p.fresh = false; } if (out.length) this.cast({ t: 'snap', n: t, s: out });
    return [...this.players.values()].filter((p) => t - p.moved > (p.out ? 900000 : 300000)).map((p) => p.id);
  }
  roster() { const t = this.now(), all = ({ t: 'room', host:this.host,sky:this.sky,easy:this.easy, kind: this.kind, fuse: this.mode === 'bomb' && this.phase === 'play' ? this.fuseAt : 0, fuseMs: this.fuseMs, flood: this.mode === 'lava' && this.phase !== 'free' ? this.flood : null, zero: !!this.zero, event: this.event, race: this.run ? this.standings() : undefined, hoops: this.hoops?.view(), film: this.film?.view(), boss: this.beast(), disco: !!this.disco, slow: this.slow, spot: this.players.has(this.spot) ? this.spot : 0, hideAt: this.hiding && this.phase === 'play' ? this.hideAt : 0, mode: this.mode, phase: this.phase, code: this.code, now: t, start: this.roundT, players: [...this.players.values()].map((p) => ({ id: p.id, snow:p.snow||0, name: p.name, owner: p.owner, mod: p.mod, look: p.look, hot: p.hot, out: p.out, fly: p.fly, ice: p.ice, size: p.size, prop: p.prop, wins: p.wins, tags: p.tags, best: p.best, free: p.free, lock: Math.max(0, p.lock - t), safe: Math.max(0, p.safe - t), bot: !!p.bot })) });
    const shy = [...this.players.values()].filter((p) => p.owner && p.quiet).map((p) => p.id);
    for (const q of this.players.values()) q.send(!shy.length && !q.owner && !q.mod ? all : { ...all, players: all.players.map((p) => p.id === q.id && q.owner ? { ...p, quiet: !!q.quiet } : q.owner ? { ...p, mute: !!this.players.get(p.id)?.mute } : { ...p, ...(shy.includes(p.id) ? { owner: false } : {}), ...(q.mod ? { mute: !!this.players.get(p.id)?.mute } : {}) }) });
  }
  cast(m) { for (const p of this.players.values()) p.send(m); }
}
