const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const TIDE = { high: 7.2, speed: 12.5, start: -58, swells: [19, 32, 45], back: 58, drown: 7 };
export const frontAt = (s, n = 0) => n ? TIDE.start + (s - TIDE.swells[n - 1]) * 14 : TIDE.start + s * TIDE.speed;
export function flat(e, d, s, x, z) {
  if (s < 0) return -99; const b = frontAt(s) - d; if (b < -1) return -99;
  const fill = ease((b + 1) / 9), rise = TIDE.high * (.6 + .4 * ease(s / 30)), out = 1 - ease((s - TIDE.back) / 9); let y = -2.2 + (rise + 2.2) * fill * out; y += 4.6 * Math.exp(-(((b - 4) / 3.6) ** 2)) * ease((b + 1) / 3);
  for (let n = 1; n <= 3; n++) { const q = frontAt(s, n) - d; if (q > -14 && q < 14) y += (1.5 + n * .5) * Math.exp(-((q / 4.2) ** 2)) * out; }
  return e.base + y + (x === undefined ? 0 : .15 * Math.sin(x * .55 + z * .6 + s * 1.9)) * fill * out;
}
export const waterY = (e, x, z, s) => flat(e, x * Math.sin(e.dir) + z * Math.cos(e.dir), s, x, z);
export const raftAt = (e, i, n, s) => { const a = e.seed % 7 + i / n * 6.283, r = 7 + (i * 5.3 + e.seed % 5) % 10; return [e.c[0] + Math.sin(a + s * .012) * r + Math.sin(s * .23 + i) * .8, e.c[1] + Math.cos(a + s * .012) * r + Math.cos(s * .19 + i * 2) * .8, a * 1.7 + Math.sin(s * .2 + i) * .25]; };
