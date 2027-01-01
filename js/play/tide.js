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
export const raftLife = (e, i, s) => { const k = e.seed % 997; let t = 1 + hash(k, i, 0) * 2.5; for (let j = 0; j < 24; j++) { const w = Math.min(1, t / 95), life = (18 - 9 * w) * (.7 + .6 * hash(k, i, j + 1)), gap = i ? 3 + 17 * w * (.6 + .8 * hash(k, i, j + 40)) : 2.5; if (s < t) return null; if (s < t + life) return { j, age: s - t, left: t + life - s }; t += life + gap; } return null; };
export const raftAt = (e, i, n, s, j = 0) => { const k = e.seed % 997, a = k + i / n * 6.283 + j * 2.4, r = 6 + 15 * hash(k, i, j + 80); return [e.c[0] * .6 + Math.sin(a + s * .016) * r + Math.sin(s * .23 + i) * .9, e.c[1] * .6 + Math.cos(a + s * .016) * r + Math.cos(s * .19 + i * 2) * .9, a * 1.7 + Math.sin(s * .2 + i) * .25]; };
