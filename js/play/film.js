const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
export const ROWS = 5, COLS = 12, SEATS = ROWS * COLS, PITCH = 1.7, FRONT = -2.5, LIFT = .38, SCREEN = { z: -11.4, y: 4.55, w: 12, h: 6.75 }, HALL = { w: 9, back: 7, front: -12, top: 9 };
export const library = [
  { id: 'local:christmas-cup', title: 'Christmas Cup · Track tour', file: 'cinema/christmas-cup.mp4', low: 'cinema/christmas-cup-360.mp4', youtubeId: null }
];
export const imported = id => typeof id === 'string' && /^import:[a-f0-9]{64}$/.test(id);
export const hosted = id => library.find(item => item.id === id) || (imported(id) ? {
  id, title:'Imported video', file:'https://pfp-labs-forest.pages.dev/cinema/media/'+id.slice(7)
} : undefined);
export const FILM = { lead: 2500, last: 1.44e7, most: 86400 };
export const slope = (z) => { let h = 0; for (let r = 1; r < ROWS; r++) h += ease(clamp((z - (FRONT + r * PITCH - 1.05)) / .3, 0, 1)) * LIFT; return h; };
export const seatAt = (n) => { const r = Math.floor(n / COLS), c = n % COLS, z = FRONT + r * PITCH; return { x: (c - (COLS - 1) / 2) * .95 + (c < COLS / 2 ? -.7 : .7), y: r * LIFT, z, row: r, col: c }; };
export const embedHost = attempt => attempt === 1 ? 'https://www.youtube.com' : 'https://www.youtube-nocookie.com';
export const videoOf = (text) => { const t = String(text || '').trim().slice(0, 300); if (/^[\w-]{11}$/.test(t)) return { id: t, from: 0 }; const m = t.match(/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([\w-]{11})(?![\w-])/i); if (!m) return null; const q = t.match(/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/); return { id: m[1], from: q ? clamp((+q[1] || 0) * 3600 + (+q[2] || 0) * 60 + (+q[3] || 0), 0, FILM.most) : 0 }; };
export const spotOf = (f, t) => f.on ? f.pos + Math.max(0, t - f.at) / 1000 : f.pos;
const GOOD = [2, 1, 3, 4, 0].flatMap((r) => [5, 6, 4, 7, 3, 8, 2, 9, 1, 10, 0, 11].map((c) => r * COLS + c));
export class Film {
  constructor(room, by) { Object.assign(this, { room, by, loaded: new Set(), rev: 0, chief: 0, id: '', on: false, pos: 0, at: 0, seats: new Map(), met: new Set(), tabs: new Set(), every: false, screen: true }); this.assign(); }
  get boss() { const has = (id) => this.room.players.has(id); return has(this.chief) ? this.chief : this.room.host || (has(this.by) ? this.by : [...this.room.players.values()].find((p) => p.owner)?.id || 0); }
  view() { return { loaded:this.loaded.size, audience:this.room.players.size, rev:this.rev, id: this.id, on: this.on, pos: this.pos, at: this.at, boss: this.boss, seats: [...this.seats], tabs: [...this.tabs], every: this.every, screen: this.screen }; }
  holds(id) { return id === this.boss || this.tabs.has(id); }
  push() { this.room.cast({ t: 'film', ...this.view() }); }
  who(n) { for (const [id, s] of this.seats) if (s === n) return id; return 0; }
  assign() { let news = false; for (const id of [...this.met]) if (!this.room.players.has(id)) { this.loaded.delete(id); this.met.delete(id); this.seats.delete(id); this.tabs.delete(id); news = true; } for (const id of this.room.players.keys()) if (!this.met.has(id)) { this.met.add(id); if (this.every) this.tabs.add(id); const n = GOOD.find((s) => !this.who(s)); if (n !== undefined) this.seats.set(id, n); news = true; } return news; }
  tick(t) { for (const p of this.room.players.values()) p.moved = t; if (this.assign() || this.boss !== this.told || (this.changed && t >= (this.reportAt||0))) { this.changed=false; this.reportAt=t+500; this.told = this.boss; this.push(); } }
  hear(p, m, t) {
    if(m.a==='loaded'){
      if(!this.screen || !this.id || m.rev!==this.rev || m.v!==this.id || typeof m.ok!=='boolean' || this.loaded.has(p.id)===m.ok)return;
      if(m.ok)this.loaded.add(p.id);else this.loaded.delete(p.id);
      this.changed=true;
      return;
    }
    const seat = Number.isInteger(m.n) && m.n >= 0 && m.n < SEATS ? m.n : -1;
    if (m.a === 'sit') { if (seat < 0 || this.who(seat)) return; this.seats.set(p.id, seat); return this.push(); }
    if (m.a === 'stand') { if (this.seats.delete(p.id)) this.push(); return; }
    if (m.a === 'move') { if (!p.owner || seat < 0 || !this.room.players.has(m.id)) return; const other = this.who(seat), old = this.seats.get(m.id); if (other && other !== m.id) { if (old === undefined) this.seats.delete(other); else this.seats.set(other, old); } this.seats.set(m.id, seat); return this.push(); }
    if (m.a === 'tabs') { if (!p.owner && p.id !== this.boss) return; const on = m.on === true; if (m.all === true) { this.every = on; this.tabs = new Set(on ? this.room.players.keys() : []); } else { const q = this.room.players.get(m.id); if (!q) return; if (on) this.tabs.add(q.id); else { this.tabs.delete(q.id); this.every = false; } } return this.push(); }
    if (m.a === 'screen') { if (!p.owner && p.id !== this.boss) return; const on = m.on === true; if (on === this.screen) return; if (!on) { this.was = this.on; this.pos = spotOf(this, t); this.on = false; } else if (this.was && this.id) this.on = true; this.at = t; this.rev++; this.loaded.clear(); this.screen = on; return this.push(); }
    if (m.a === 'take') { if (!p.owner) return; this.chief = p.id; return this.push(); }
    if (m.a === 'give') { if (!p.owner) return; this.chief = this.room.players.has(m.id) ? m.id : 0; return this.push(); }
    if (p.id !== this.boss) return; const set = (pos, on, at = t) => { this.pos = Math.round(clamp(pos, 0, FILM.most) * 1000) / 1000; this.on = on; this.at = at; this.push(); };
    if (!this.screen) return; if (m.a === 'pick') { const v = typeof m.v === 'string' && (/^[\w-]{11}$/.test(m.v) || hosted(m.v)) ? m.v : ''; if (!v || t < (this.next || 0)) return; this.next = t + 800; this.rev++; this.loaded.clear(); this.id = v; return set(Number.isFinite(m.pos) ? m.pos : 0, true, t + FILM.lead); }
    if (!this.id) return; if (m.a === 'play') return this.on ? undefined : set(this.pos, true); if (m.a === 'pause') return this.on ? set(spotOf(this, t), false) : undefined; if (m.a === 'seek' && Number.isFinite(m.pos)) return set(m.pos, this.on);
  }
}
