const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), near = (v) => Math.round(v * 100) / 100;
export const RIM = 3.05, HOOP = 12.2, ARC = 6.6, WIDE = 8.5, LONG = 14.5, BIG = .19, SWEET = .8;
export const HOOPS = { go: 6000, time: 150000, extra: 45000, goal: 21, back: 10000, clock: 20000 };
export const NAMES = ['Orange', 'Blue'];
export const rimOf = (team) => [0, RIM, team ? -HOOP : HOOP];
export const range = (x, z, team) => Math.hypot(x, z - rimOf(team)[2]);
export const meter = (kind, d, tight) => ({ ms: kind === 'dunk' ? 720 : 950, gw: (kind === 'dunk' ? .1 : clamp(.095 - .0045 * d, .02, .085)) * (tight ? .65 : 1) });
function bounce(y, s) { const g = 15; let t = Math.sqrt(Math.max(0, 2 * (y - BIG) / g)); if (s < t) return y - g * s * s / 2; let v = g * t, u = s - t; for (let i = 0; i < 7; i++) { v *= .62; const d = 2 * v / g; if (u < d) return BIG + v * u - g * u * u / 2; u -= d; } return BIG; }
export function ballAt(b, t) {
  const s = Math.max(0, t - b.at) / 1000, k = clamp(s * 1000 / b.ms, 0, 1); if (b.st === 'fly' || b.st === 'pass') return [0, 1, 2].map((i) => b.from[i] + (b.to[i] - b.from[i]) * k + (i === 1 ? 4 * b.h * k * (1 - k) : 0));
  const e = 1 - (1 - k) ** 2; return [b.from[0] + (b.to[0] - b.from[0]) * e, bounce(b.from[1], s), b.from[2] + (b.to[2] - b.from[2]) * e];
}
export class Game {
  constructor(room, go) { Object.assign(this, { room, go, until: go + HOOPS.time, teams: new Map(), score: [0, 0], stats: new Map(), wind: null, over: false, sudden: false, ball: { st: 'loose', from: [0, 2.4, 0], to: [0, 0, 0], at: go, ms: 500 } }); this.assign(); }
  assign() { let news = false; for (const id of this.teams.keys()) if (!this.room.players.has(id)) { this.teams.delete(id); news = true; } const fresh = [...this.room.players.keys()].filter((id) => !this.teams.has(id)).sort(() => Math.random() - .5); for (const id of fresh) { const n = [0, 0]; for (const t of this.teams.values()) n[t]++; this.teams.set(id, n[0] <= n[1] ? 0 : 1); news = true; } return news; }
  view() { return { teams: [...this.teams], score: this.score, ball: this.ball, wind: this.wind, go: this.go, until: this.until, over: this.over, sudden: this.sudden, stats: [...this.stats].map(([id, s]) => [id, s.pts, s.three, s.dunk]) }; }
  push() { this.room.cast({ t: 'hoops', ...this.view() }); }
  foes(id) { const me = this.teams.get(id); return [...this.room.players.values()].filter((p) => p.s && this.teams.get(p.id) !== me && !p.ice); }
  hold(id) { this.ball = { st: 'held', id, at: this.room.now() }; this.wind = null; this.push(); }
  spill(from, to, ms = 900) { this.ball = { st: 'loose', from: from.map(near), to: [near(clamp(to[0], -WIDE + .6, WIDE - .6)), 0, near(clamp(to[2], -LONG + 1, LONG - 1))], at: this.room.now(), ms }; this.wind = null; this.push(); }
  give(team) { const all = [...this.room.players.values()].filter((p) => p.s), own = all.filter((p) => this.teams.get(p.id) === team), pool = own.length ? own : all, end = rimOf(1 - team); if (!pool.length) return this.spill([0, 2, 0], [0, 0, 0]); this.hold(pool.sort((a, b) => flat(a.s, end) - flat(b.s, end))[0].id); }
  on(p, m, t) {
    if (this.over || t < this.go || !p.s || p.ice) return; if (m.a === 'shoot') return this.shoot(p, m, t); if (m.a === 'let') return this.wind?.id === p.id && Number.isFinite(m.v) ? this.let(p, m.v, t) : undefined; if (m.a === 'steal') return this.steal(p, t); if (m.a === 'pass') return this.pass(p, m.id, t);
  }
  shoot(p, m, t) { if (this.ball.st !== 'held' || this.ball.id !== p.id || this.wind) return; const d = range(p.s[0], p.s[2], this.teams.get(p.id)), kind = m.k === 'dunk' && d < 5.4 ? 'dunk' : 'shot', tight = this.foes(p.id).some((o) => flat(o.s, p.s) < 1.8); this.wind = { id: p.id, at: t, kind, d: near(d), ...meter(kind, d, tight) }; this.push(); }
  let(p, v, t) {
    const w = this.wind, real = (t - w.at) / w.ms; if (Math.abs(v - real) > .35) v = real; v = clamp(v, 0, 1.4); const off = Math.abs(v - SWEET), grade = off <= w.gw + .008 ? 2 : off <= w.gw * 2.6 ? 1 : 0, team = this.teams.get(p.id), rim = rimOf(team), from = [p.s[0], p.s[1] + .8, p.s[2]];
    const wall = this.foes(p.id).find((o) => o.s[1] > .9 && flat(o.s, p.s) < 1.9); if (wall && (grade < 2 || Math.random() < .5)) { this.room.cast({ t: 'swat', by: wall.id, id: p.id }); const a = Math.random() * 6.283; return this.spill(from, [p.s[0] + Math.sin(a) * 4, 0, p.s[2] + Math.cos(a) * 4]); }
    const good = grade === 2 || grade === 1 && Math.random() < .74 - .45 * (off - w.gw) / (w.gw * 1.6), a = Math.random() * 6.283, dunk = w.kind === 'dunk', to = good ? rim : [near(Math.sin(a) * .3), RIM + .1, near(rim[2] + Math.cos(a) * .3)];
    this.ball = { st: 'fly', from: from.map(near), to, at: t, ms: Math.round(dunk ? 150 : 620 + w.d * 48), h: dunk ? 0 : near(1.1 + w.d * .17), in: good, by: p.id, team, kind: w.kind, pts: !dunk && w.d >= ARC ? 3 : 2, grade, early: v < SWEET }; this.wind = null; this.push();
  }
  steal(p, t) { const b = this.ball; if (t < (p.swipe || 0)) return; p.swipe = t + 1100; this.room.cast({ t: 'swipe', id: p.id }); const o = b.st === 'held' && this.room.players.get(b.id); if (!o?.s || this.wind || this.teams.get(o.id) === this.teams.get(p.id) || t < b.at + 900 || flat(o.s, p.s) > 2.2 || Math.random() > .5) return; this.room.cast({ t: 'stolen', by: p.id, id: o.id }); this.hold(p.id); }
  pass(p, id, t) { const q = this.room.players.get(id); if (this.ball.st !== 'held' || this.ball.id !== p.id || this.wind || !q?.s || q === p || this.teams.get(id) !== this.teams.get(p.id)) return; const d = flat(q.s, p.s); this.ball = { st: 'pass', from: [p.s[0], p.s[1] + .35, p.s[2]].map(near), to: [q.s[0], q.s[1] + .3, q.s[2]].map(near), at: t, ms: Math.round(180 + d * 38), h: .25, by: p.id, id }; this.push(); }
  tick(t) {
    if (this.over || t < this.go) return; if (this.assign()) this.push(); const b = this.ball, all = [...this.room.players.values()].filter((p) => p.s && !p.ice);
    if (b.st === 'held') { const p = this.room.players.get(b.id); if (!p?.s) this.spill([0, 2.4, 0], [0, 0, 0]); else if (this.wind) { if (t > this.wind.at + this.wind.ms * 1.35) this.let(p, 1.35, t); } else if (new Set(this.teams.values()).size > 1 && t > b.at + HOOPS.clock) { this.room.cast({ t: 'slowpoke', id: p.id }); this.give(1 - this.teams.get(p.id)); } }
    else if (b.st === 'fly') { if (t >= b.at + b.ms) this.land(b, t); }
    else if (b.st === 'pass') { const at = ballAt(b, t), me = this.teams.get(b.by), cut = t > b.at + 120 && all.find((p) => this.teams.get(p.id) !== me && Math.hypot(p.s[0] - at[0], p.s[2] - at[2]) < .8 && Math.abs(p.s[1] - at[1]) < 1.1); if (cut) { this.room.cast({ t: 'stolen', by: cut.id, id: b.by }); this.hold(cut.id); } else if (t >= b.at + b.ms) this.room.players.has(b.id) ? this.hold(b.id) : this.spill(b.to, b.to); }
    else if (b.st === 'net') { if (t >= b.at + b.ms) this.give(b.next); }
    else if (t > b.at + 300) { const at = ballAt(b, t); let best = 1.25, who = 0; for (const p of all) { const d = Math.hypot(p.s[0] - at[0], p.s[2] - at[2]); if (d < best && Math.abs(at[1] - p.s[1]) < 1.15) { best = d; who = p.id; } } if (who) this.hold(who); }
    const [x, y] = this.score, calm = !['fly', 'net'].includes(this.ball.st); if (Math.max(x, y) >= HOOPS.goal || t > this.until && calm && x !== y || this.sudden && x !== y || t > this.until + HOOPS.extra) return this.finish(t); if (t > this.until && calm && !this.sudden) { this.sudden = true; this.push(); }
  }
  land(b, t) {
    const back = -Math.sign(b.to[2]); if (!b.in) { this.room.cast({ t: 'clank', by: b.by, early: b.early, grade: b.grade }); return this.spill([b.to[0], RIM + .2, b.to[2]], [(Math.random() - .5) * 8, 0, b.to[2] + back * (1.5 + Math.random() * 4)], 1100); }
    this.score[b.team] += b.pts; const s = this.stats.get(b.by) || { pts: 0, three: 0, dunk: 0 }; s.pts += b.pts; if (b.pts === 3) s.three++; if (b.kind === 'dunk') s.dunk++; this.stats.set(b.by, s); this.ball = { st: 'net', from: [0, RIM - .1, b.to[2]], to: [0, 0, near(b.to[2] + back * .9)], at: t, ms: 1500, next: 1 - b.team }; this.room.cast({ t: 'bucket', by: b.by, team: b.team, pts: b.pts, kind: b.kind, grade: b.grade }); this.push();
  }
  finish(t) { this.over = true; this.wind = null; const [x, y] = this.score, won = x === y ? -1 : x > y ? 0 : 1; if (won >= 0) for (const [id, team] of this.teams) { const p = this.room.players.get(id); if (p && team === won) p.wins++; } this.room.event.end = t + HOOPS.back; this.push(); this.room.cast({ t: 'hoopover', won, score: this.score }); this.room.roster(); }
}
