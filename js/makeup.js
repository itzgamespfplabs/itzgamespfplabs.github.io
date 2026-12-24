// Pixel makeup painted on top of a face texture. Positions are on the 64-wide face grid.
const EYES = [[22, 31, -1], [39, 31, 1]], MID = 30.5;
const ell = (x, y, cx, cy, rx, ry) => Math.hypot((x - cx) / rx, (y - cy) / ry);
const soft = (d, a) => (d >= 1 ? 0 : d > 0.7 ? a * 0.55 : a);
const at = (list) => (x, y) => (list.some(([a, b]) => a === x && b === y) ? 1 : 0);
const mirror = (l) => [...l, ...l.map(([x, y]) => [61 - x, y])];

export const PARTS = [
  { id: 'blush', name: 'Blush', kinds: [['soft', 'Soft'], ['round', 'Big circles'], ['lines', 'Shy lines'], ['heart', 'Hearts']], colours: ['#ff5f8a', '#ff8a5c', '#e0405e', '#c86bff'] },
  { id: 'shadow', name: 'Eyeshadow', kinds: [['lid', 'Lid'], ['full', 'All around'], ['wing', 'Swoosh']], colours: ['#b04dff', '#2fa8ff', '#ff5fb0', '#ffc53c', '#33c46f'] },
  { id: 'lips', name: 'Lipstick', kinds: [['neat', 'Neat'], ['big', 'Smudged']], colours: ['#e3152f', '#ff4fa0', '#8a1f4d', '#e8765a', '#2b2030'] },
  { id: 'lashes', name: 'Lashes', kinds: [['cute', 'Cute'], ['wing', 'Winged'], ['mega', 'Mega']], colours: ['#0a0809', '#5a2a12', '#3b3bd6'] },
  { id: 'extra', name: 'Extras', kinds: [['freckles', 'Freckles'], ['mole', 'Beauty mark'], ['nose', 'Clown nose'], ['stripes', 'War paint'], ['tash', 'Moustache'], ['tears', 'Tears']], colours: ['#7a3d1c', '#0a0809', '#ff2a2a', '#ffffff', '#35b8ff'] },
];
export const EXTRA_COLOUR = { freckles: '#7a3d1c', mole: '#0a0809', nose: '#ff2a2a', stripes: '#ff2a2a', tash: '#0a0809', tears: '#35b8ff' };
export const KITS = [
  ['Cute', { blush: ['soft', '#ff5f8a'], lashes: ['cute', '#0a0809'], lips: ['neat', '#ff4fa0'] }],
  ['Glam', { blush: ['soft', '#ff8a5c'], shadow: ['wing', '#b04dff'], lashes: ['wing', '#0a0809'], lips: ['neat', '#e3152f'], extra: ['mole', '#0a0809'] }],
  ['Shy', { blush: ['lines', '#ff5f8a'] }],
  ['Clown', { blush: ['round', '#e0405e'], shadow: ['full', '#2fa8ff'], lips: ['big', '#e3152f'], extra: ['nose', '#ff2a2a'] }],
  ['Goth', { shadow: ['full', '#3a2a4a'], lashes: ['wing', '#0a0809'], lips: ['neat', '#2b2030'], extra: ['tears', '#0a0809'] }],
  ['Got dressed in the dark', { blush: ['round', '#ff8a5c'], shadow: ['full', '#33c46f'], lashes: ['mega', '#3b3bd6'], lips: ['big', '#ff4fa0'], extra: ['tash', '#0a0809'] }],
];

// a thick upper lid with flicks above it; dx runs from the nose outwards
const lash = (flicks, low = []) => (x, y) => (EYES.some(([a, b, o]) => { const u = (x - a) * o, v = b - y, d = Math.hypot(u, v); return (v > 2 && d > 5.6 && d < 7.4) || flicks.some(([p, q]) => p === Math.round(u) && q === v) || low.some(([p, q]) => p === Math.round(u) && q === v); }) ? 1 : 0);
const up = (n, h) => Array.from({ length: h }, (_, i) => [n + (n > 2 ? Math.ceil(i / 2) : n < -1 ? -Math.floor(i / 2) : 0), 6 + i]);
const LASH = {
  cute: lash([...up(1, 3), ...up(4, 3), ...up(6, 2)]), wing: lash([[6, 4], [7, 4], [7, 5], [8, 5], [8, 6], [9, 6], [9, 7], [6, 5], [7, 3], [6, 3]]),
  mega: lash([...up(-4, 4), ...up(-1, 4), ...up(2, 4), ...up(5, 5), ...up(7, 4)], [[-3, -7], [-3, -8], [0, -8], [0, -9], [3, -7], [3, -8], [6, -5], [7, -6]]),
};
const HEART = [[0, 0], [2, 0], [-1, 0], [3, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [1, 3]].map(([x, y]) => [18 + x, 37 + y]);
const MASK = {
  blush: {
    soft: (x, y) => Math.max(...[19.5, 41.5].map((c) => soft(ell(x, y, c, 39, 5.6, 3.4), 0.95))),
    round: (x, y) => Math.max(...[19.5, 41.5].map((c) => (ell(x, y, c, 38.6, 5, 4.6) < 1 ? 1 : 0))),
    lines: at(mirror([[15, 39], [15, 38], [16, 37], [16, 36], [18, 41], [18, 40], [19, 39], [19, 38], [21, 42], [21, 41], [22, 40], [22, 39]])), heart: at(mirror(HEART)),
  },
  shadow: {
    lid: (x, y) => Math.max(...EYES.map(([a, b]) => (y < b - 1 && y > 22 ? (ell(x, y, a, b, 8.6, 8.4) < 1 && ell(x, y, a, b, 5.4, 5.4) > 1 ? 0.85 : 0) : 0))),
    full: (x, y) => Math.max(...EYES.map(([a, b]) => (ell(x, y, a, b, 8.6, 8.8) < 1 && ell(x, y, a, b, 5.4, 5.4) > 1 ? 0.85 : 0))),
    wing: (x, y) => Math.max(MASK.shadow.lid(x, y), ...EYES.map(([a, b, s]) => { const u = (x - a) * s, v = b - y; return u > 5 && u < 12 && v > u - 7 && v < u - 1.5 ? 0.85 : 0; })),
  },
  lips: { neat: (x, y) => (ell(x, y, MID, 56, 7.4, 2.7) < 1 ? 0.92 : 0), big: (x, y) => (ell(x, y, MID + 0.6, 56, 9.2, 4.3 + (x % 3) * 0.4) < 1 ? 0.92 : 0) },
  lashes: LASH,
  extra: {
    freckles: at(mirror([[18, 39], [20, 38], [21, 40], [23, 39], [25, 41], [25, 48], [27, 50], [24, 51]])), mole: at([[36, 50], [37, 50], [36, 51], [37, 51]]),
    nose: (x, y) => (ell(x, y, MID, 44, 5.2, 4.4) < 1 ? 1 : 0), stripes: (x, y) => ((x >= 14 && x <= 23) || (x >= 38 && x <= 47) ? (y === 36 || y === 37 || y === 39 || y === 40 ? 0.95 : 0) : 0),
    tash: (x, y) => { const u = Math.abs(x - MID); return u < 9.5 && y >= 48.5 + u * 0.12 - (u > 7.5 ? 2 : 0) && y <= 52.4 - u * 0.12 - (u > 7.5 ? 1 : 0) && u > 0.4 ? 1 : 0; },
    tears: at(mirror([[20, 36], [20, 37], [20, 38], [21, 37], [21, 38], [21, 39], [20, 39], [21, 40], [20, 40], [22, 39], [22, 40], [22, 41], [21, 41]])),
  },
};
const FLAT = { lashes: 1, extra: 1 };

/** Returns a canvas with the makeup on, or null when there is none to put on. */
export function paint(img, look) {
  const on = PARTS.filter((p) => look?.[p.id] && MASK[p.id][look[p.id][0]]);
  if (!on.length) return null;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data, k = 64 / c.width;
  for (const p of on) {
    const [kind, col] = look[p.id], m = MASK[p.id][kind], rgb = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
    const solid = FLAT[p.id] || kind === 'lines' || kind === 'heart';
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      const v = m(Math.round(i * k), Math.round(j * k)); if (!v) continue;
      const o = (j * c.width + i) * 4, l = (a[o] * 0.3 + a[o + 1] * 0.59 + a[o + 2] * 0.11) / 255;
      if (p.id === 'lips' && l > 0.85) continue;         // teeth stay clean
      const t = solid && kind !== 'nose' ? 1 : Math.min(1.15, Math.max(l / 0.6, p.id === 'blush' ? 0.8 : 0));   // keep the face's own shading and lines
      for (let q = 0; q < 3; q++) a[o + q] = a[o + q] * (1 - v) + Math.min(255, rgb[q] * (kind === 'nose' ? 0.75 + 0.25 * t : t)) * v;
    }
  }
  x.putImageData(d, 0, 0); return c;
}
