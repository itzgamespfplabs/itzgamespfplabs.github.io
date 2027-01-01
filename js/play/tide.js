const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const WAVES = [[2.2, 3], [3.6, 4.3], [5, 5.6], [6.4, 7], [7.8, 8.4], [9, 9.8]].map(([fill, crest], i) => ({ t: i * 16, fill, crest }));
export const TIDE = { speed: 13, start: -58, swells: WAVES.slice(1).map((w) => w.t), back: 97, drown: 5.5 };
export const frontAt = (s, n = 0) => TIDE.start + (s - WAVES[n].t) * TIDE.speed;
export const waveNow = (s) => WAVES.filter((w) => s >= w.t).length - 1;
export const nearFront = (s, d) => { let best = -999; for (let n = 0; n < WAVES.length; n++) { const f = frontAt(s, n) - d; if (f > -26 && (best < -26 || f < best)) best = f; } return best < -26 ? frontAt(s) - d : best; };
export function flat(e, d, s, x, z) {
  if (s < 0) return -99; const first = frontAt(s) - d; if (first < -1) return -99; const out = 1 - ease((s - TIDE.back) / 9); let level = -2.2, crest = 0;
  for (let n = 0; n < WAVES.length; n++) { const b = frontAt(s, n) - d; if (b < -3) break; const w = WAVES[n], low = n ? WAVES[n - 1].fill : -2.2; level += (w.fill - low) * ease((b + 1) / 9); if (b < 30) crest += w.crest * Math.exp(-(((b - 4) / (3.6 + n * .7)) ** 2)) * ease((b + 2) / 4); }
  return e.base - 2.2 + (level + 2.2) * out + crest * out + (x === undefined ? 0 : .15 * Math.sin(x * .55 + z * .6 + s * 1.9) * ease((first + 1) / 9) * out);
}
export const waterY = (e, x, z, s) => flat(e, x * Math.sin(e.dir) + z * Math.cos(e.dir), s, x, z);
const hash = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
export const raftLife = (e, i, s) => { const k = e.seed % 997, n = Math.max(2, e.rafts || 6), mine = hash(k, i, 7), t = 1 + hash(k, i, 0) * 2.5; let rank = 0; for (let j = 0; j < n; j++) if (j !== i && hash(k, j, 7) < mine) rank++; const end = 20 + rank / (n - 1) * 84 + (rank && rank < n - 1 ? (hash(k, i, 3) - .5) * 6 : 0); return s < t || s >= end ? null : { j: 0, age: s - t, left: end - s }; };
export const raftAt = (e, i, n, s, j = 0) => { const k = e.seed % 997, a = k + i / n * 6.283 + j * 2.4, r = 6 + 15 * hash(k, i, j + 80); return [e.c[0] * .6 + Math.sin(a + s * .016) * r + Math.sin(s * .23 + i) * .9, e.c[1] * .6 + Math.cos(a + s * .016) * r + Math.cos(s * .19 + i * 2) * .9, a * 1.7 + Math.sin(s * .2 + i) * .25]; };
export const PART = [.86, 1.36], HOLD = 2, SINK = 3.2;
export function partsAt(e, s) {
  const n = e.rafts || 6, k = e.seed % 997, gone = e.gone || [], out = [];
  for (let i = 0; i < n; i++) {
    const L = raftLife(e, i, s); if (!L) continue; const all = L.age + L.left, [x, z, a] = raftAt(e, i, n, s), cs = Math.cos(a), sn = Math.sin(a), rank = [0, 1, 2, 3].map((p) => [hash(k, i * 4 + p, 21), p]).sort((q, r) => q[0] - r[0]).map((q) => q[1]), live = []; let stuck = 0;
    rank.forEach((p, r) => { const key = i * 4 + p; if (gone.includes(key)) return; const off = r < 3 ? all * [.28, .48, .7][r] + (hash(k, key, 5) - .5) * 3 : all, end = Math.min(all, r < 3 ? off + 13 + 5 * hash(k, key, 6) : all); if (L.age >= end) return; const free = L.age >= off ? L.age - off : 0; if (!free) stuck++; live.push({ key, i, p, r, free, left: end - L.age, soon: free ? end - L.age : Math.min(off, end) - L.age }); });
    for (const q of live) { const ox = (q.p & 1 ? 1 : -1) * PART[0], oz = (q.p & 2 ? 1 : -1) * PART[1], far = q.free ? 1 + 2.1 * (1 - Math.exp(-q.free / 3.5)) : 1; q.x = x + (ox * cs + oz * sn) * far; q.z = z + (oz * cs - ox * sn) * far; q.yaw = a + (q.free ? (q.p & 1 ? 1 : -1) * q.free * .05 : 0); q.cx = x; q.cz = z; q.group = q.free || stuck < 2 ? 'p' + q.key : 'r' + i; q.cap = q.free || stuck < 2 ? HOLD : stuck * 3; out.push(q); }
  }
  return out;
}
export function weigh(parts, people) { const sum = {}; for (const b of people) for (const q of parts) { const dx = b.x - q.x, dz = b.z - q.z, cs = Math.cos(q.yaw), sn = Math.sin(q.yaw); if (Math.abs(dx * cs - dz * sn) < PART[0] + .25 && Math.abs(dx * sn + dz * cs) < PART[1] + .25 && (b.top === undefined || b.y > b.top - 2.4 && b.y < b.top + 1.6)) { sum[q.group] = (sum[q.group] || 0) + 1; break; } } return sum; }
