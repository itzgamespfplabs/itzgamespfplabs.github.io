const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const WAVES = [{ t: 0, fill: 2.4, crest: 2.8 }, { t: 19, fill: 4.3, crest: 4.4 }, { t: 38, fill: 6.3, crest: 6.4 }, { t: 57, fill: 8.5, crest: 9 }];
export const TIDE = { speed: 13, start: -58, swells: WAVES.slice(1).map((w) => w.t), back: 80, drown: 7 };
export const frontAt = (s, n = 0) => TIDE.start + (s - WAVES[n].t) * TIDE.speed;
export const waveNow = (s) => WAVES.filter((w) => s >= w.t).length - 1;
export const nearFront = (s, d) => { let best = -999; for (let n = 0; n < WAVES.length; n++) { const f = frontAt(s, n) - d; if (f > -26 && (best < -26 || f < best)) best = f; } return best < -26 ? frontAt(s) - d : best; };
export function flat(e, d, s, x, z) {
  if (s < 0) return -99; const first = frontAt(s) - d; if (first < -1) return -99; const out = 1 - ease((s - TIDE.back) / 9); let level = -2.2, crest = 0;
  for (let n = 0; n < WAVES.length; n++) { const b = frontAt(s, n) - d; if (b < -3) break; const w = WAVES[n], low = n ? WAVES[n - 1].fill : -2.2; level += (w.fill - low) * ease((b + 1) / 9); if (b < 30) crest += w.crest * Math.exp(-(((b - 4) / (3.6 + n * .7)) ** 2)) * ease((b + 2) / 4); }
  return e.base - 2.2 + (level + 2.2) * out + crest * out + (x === undefined ? 0 : .15 * Math.sin(x * .55 + z * .6 + s * 1.9) * ease((first + 1) / 9) * out);
}
export const waterY = (e, x, z, s) => flat(e, x * Math.sin(e.dir) + z * Math.cos(e.dir), s, x, z);
export const raftAt = (e, i, n, s) => { const a = e.seed % 7 + i / n * 6.283, r = 7 + (i * 5.3 + e.seed % 5) % 10; return [e.c[0] + Math.sin(a + s * .012) * r + Math.sin(s * .23 + i) * .8, e.c[1] + Math.cos(a + s * .012) * r + Math.cos(s * .19 + i * 2) * .8, a * 1.7 + Math.sin(s * .2 + i) * .25]; };
