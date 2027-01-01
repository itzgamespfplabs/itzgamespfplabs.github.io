const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const SIZE = 120, HALF = 60, EDGE = 57;
export const RULES = { kart: { laps: 3, gates: 12, go: 7000, limit: 190000, grace: 35000, name: 'Kart race' }, ski: { laps: 1, gates: 14, go: 7000, limit: 130000, grace: 30000, name: 'Ski race' } };
const LOOP = [[-20, -46, 1.5], [8, -46, 1.5], [34, -42, 2.5], [47, -24, 5], [40, -6, 7], [20, -14, 7], [2, -20, 5], [-8, -6, 4], [6, 8, 5.5], [30, 14, 8], [46, 28, 6], [34, 46, 3], [8, 44, 2], [-10, 30, 3.5], [-26, 18, 2], [-46, 12, 3], [-34, -4, 2], [-48, -24, 2], [-42, -42, 1.5]];
const spline = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function trace(raw, closed) {
  const out = []; let left = 0; for (let i = 0; i < raw.length - (closed ? 0 : 1); i++) { const a = raw[i], b = raw[(i + 1) % raw.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = left; while (t < d) { const u = t / d; out.push({ x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u }); t++; } left = t - d; }
  const n = out.length; out.forEach((p, i) => { const a = out[closed ? (i + n - 2) % n : Math.max(0, i - 2)], b = out[closed ? (i + 2) % n : Math.min(n - 1, i + 2)]; p.h = Math.atan2(b.x - a.x, b.z - a.z); p.i = i; }); return out;
}
const SPIRAL = { r: 9, pitch: 16, turns: 2.6, top: 47, drop: 45 };
function build(kind) {
  const rule = RULES[kind], raw = [], closed = kind === 'kart'; if (closed) for (let i = 0; i < LOOP.length; i++) for (let k = 0; k < 24; k++) { const at = (o) => LOOP[(i + o + LOOP.length) % LOOP.length], [a, b, c, d] = [at(-1), at(0), at(1), at(2)], t = k / 24; raw.push([0, 1, 2].map((q) => spline(a[q], b[q], c[q], d[q], t))); }
  else for (let k = 0; k <= 900; k++) { const t = k / 900 * SPIRAL.turns, r = SPIRAL.r + SPIRAL.pitch * t, a = t * TAU; raw.push([Math.sin(a) * r, Math.cos(a) * r, SPIRAL.top - SPIRAL.drop * Math.max(0, t - .05) / (SPIRAL.turns - .05)]); }
  const path = trace(raw, closed), n = path.length, width = closed ? 4.3 : 4.6, jumps = closed ? [.245, .545, .8] : [.2, .42, .62, .84], pads = (closed ? [.07, .225, .4, .525, .7, .9] : [.1, .3, .52, .74]).map((f) => path[Math.floor(f * n)]);
  for (const j of jumps) { const c = Math.floor(j * n), up = closed ? 1.5 : 1.3; for (let k = -9; k <= 0; k++) { const p = path[(c + k + n) % n]; p.y += up * ease((k + 9) / 9); } for (let k = 1; k <= 2; k++) path[(c + k) % n].y += up * (k === 1 ? .35 : 0); }
  const gates = Array.from({ length: rule.gates }, (_, i) => path[closed ? Math.floor((i + 1) % rule.gates * n / rule.gates) : Math.min(n - 6, Math.floor((i + 1) * (n - 6) / rule.gates))]), start = closed ? 0 : 5;
  const slot = (k) => { const row = closed ? Math.floor(k / 2) : Math.floor(k / 4), p = path[closed ? (n - 4 - row * 3) % n : 7 - row * 3], off = closed ? (k % 2 ? 1.9 : -1.9) : (k % 4 - 1.5) * 1.9; return { x: p.x - Math.cos(p.h) * off, z: p.z + Math.sin(p.h) * off, h: p.h }; };
  return { kind, rule, path, closed, width, pads, gates, jumps, slot, total: rule.gates * rule.laps };
}
const made = {};
export const course = (kind) => made[kind] ||= build(kind);
const noise = (x, z) => Math.sin(x * .13 + 1.3) * Math.cos(z * .11 - .6) + .5 * Math.sin(x * .29 + z * .23) + .25 * Math.sin(z * .53 - x * .41);
export function land(kind) {
  const c = course(kind); if (c.hills) return c; const n = SIZE + 1, H = c.hills = new Float32Array(n * n), D = c.far = new Float32Array(n * n), A = c.arc = new Float32Array(n * n), { path, width: w } = c;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i - HALF, z = j - HALF, k = j * n + i; let best = 1e9, p = path[0]; for (const q of path) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < best) { best = d; p = q; } } const d = Math.sqrt(best); D[k] = d; A[k] = p.i;
    if (kind === 'kart') { const rim = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 51), wild = 3.6 + 1.7 * noise(x, z) + Math.min(9, rim * rim * .34); H[k] = p.y + (wild - p.y) * ease((d - w - .8) / 8) + (d > w && d < w + 1.6 ? .18 : 0); continue; }
    const r = Math.hypot(x, z), a = ((Math.atan2(x, z) / TAU) + 1) % 1, { r: r0, pitch, turns, top } = SPIRAL, m = Math.floor((r - r0) / pitch - a), at = (t) => { if (t < 0) return top; if (t > turns) return 1.4 + .5 * noise(x, z); const f = (q) => path[clamp(q, 0, path.length - 1)]; let near = f(Math.round(t / turns * path.length)), bd = 1e9; for (let q = -40; q <= 40; q++) { const o = f(near.i + q), e = (o.x - x) ** 2 + (o.z - z) ** 2; if (e < bd) { bd = e; } } let hit = null; bd = 1e9; for (const o of path) { const turn = Math.abs(o.i / path.length * turns - t); if (turn > .5) continue; const e = (o.x - x) ** 2 + (o.z - z) ** 2; if (e < bd) { bd = e; hit = o; } } return (hit || near).y; };
    const inner = at(a + m), outer = at(a + m + 1), u = r - (r0 + pitch * (a + m)), t = ease((u - w - 1.1) / (pitch - 2 * w - 1.1)); H[k] = inner + (outer - inner) * t + (a + m >= 0 && a + m <= turns ? 1.05 * ease((u - w + .9) / 1.1) * ease((w + 2.4 - u) / 1.1) : 0);
  }
  return c;
}
export const sampler = (grid) => (x, z) => { const n = SIZE + 1, fx = clamp(x + HALF, 0, SIZE - .0001), fz = clamp(z + HALF, 0, SIZE - .0001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * n + i, a = grid[k], b = grid[k + n], c = grid[k + n + 1], d = grid[k + 1]; return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v); };
export function nearest(c, x, z, from = -1, reach = 30) { let best = 1e9, hit = 0; const n = c.path.length; if (from < 0) { for (const p of c.path) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; hit = p.i; } } } else for (let k = -reach; k <= reach; k++) { const i = c.closed ? (from + k + n) % n : clamp(from + k, 0, n - 1), p = c.path[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; hit = i; } } return [hit, Math.sqrt(best)]; }
export { wrap, clamp, ease };
