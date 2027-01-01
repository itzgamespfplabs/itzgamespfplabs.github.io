import { THREE } from './engine.js';

const D2R = Math.PI / 180, sin = (p) => Math.sin(p * Math.PI * 2), cos = (p) => Math.cos(p * Math.PI * 2), ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const seatQuat = (s) => new THREE.Quaternion().setFromEuler(new THREE.Euler(s.pitch * D2R, s.yaw * D2R, s.roll * D2R, 'YXZ'));
export const SEAT = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: 1 };
const W = (t, d, n, p, f = 0.1, i = f, th = 0.2) => ({ w: 1, t, d: [d, n], p, f, i, th });
const A = (t, d, n, p, f = 0.1, i = f, th = 0.2) => ({ t, d: [d, n], p, f, i, th });
const who = (seat, torso, head, L, R, y = 0) => ({ seat: { ...SEAT, ...seat }, torso, head, L, R, y });
const fx = (v) => [-v[0], v[1], v[2]];
const flipArm = (a) => ({ ...a, t: fx(a.t), d: a.d.map(fx), p: fx(a.p) });
const flip = (m) => who({ ...m.seat, x: -m.seat.x, yaw: -m.seat.yaw, roll: -m.seat.roll }, [m.torso[0], -m.torso[1], -m.torso[2]], [m.head[0], -m.head[1], -m.head[2]], flipArm(m.R), flipArm(m.L), m.y);
const down = (x, k) => A([x * 0.27 * k, 0.36 - 0.72 * k, 0.05], [0, -1, 0.1], [-x, 0, 0], [x * 0.5, 0, -1], 0.15);
const hip = (x, k) => A([x * 0.25, -0.03, 0.06], [-x * 0.75, -0.35, 0.35], [-x * 0.3, 0.2, -1], [x, 0.1, -0.5], 0.45);
const up = (x, k, h = 0.62, f = 0.05, i = f) => A([x * 0.34 * k, 0.36 + (h - 0.36) * k, 0.12], [x * 0.1, 1, 0], [0, 0, 1], [x, -0.5, -0.3], f, i, 0.2);
const peace = (x, k) => ({ ...up(x, k, 0.5), t: [x * 0.36 * k, 0.36 + 0.14 * k, 0.24], f: 0.05, i: 0.05, th: 0.9 });
const thumb = (x, k) => A([x * 0.36 * k, 0.28, 0.3 * k], [-x * 0.35, 0.1, 0.9], [-x, 0, -0.3], [x, -0.8, -0.3], 1, 1, 0);

export const DUO_POSES = [
  ['friends', 'Best friends', (k) => { const a = who({ x: -0.25, roll: -4 }, [0, 4, 0], [0, 6, -7], W([0.3, 0.37, -0.1], [0.55, 0.25, 0.8], [-0.3, -0.9, 0.3], [0, -0.1, -1], 0.35), thumb(-1, k)); const b = flip(a); b.R = W([-0.27, 0.34, -0.16], [-0.55, 0.25, 0.8], [0.3, -0.9, 0.3], [0, -0.3, -1], 0.35); b.L = peace(1, k); return [a, b]; }],
  ['bump', 'Fist bump', (k) => { const a = who({ x: -0.2 - 0.4 * k, yaw: 48 }, [4, 6, 0], [2, -16, 0], hip(1, k), W([-0.128 - (k - 0.76) * 0.03, 0.33, 0.14], [1, 0.02, 0], [0, 0, -1], [-0.2, -1, 0.1], 1, 1, 0.9)); return [a, flip(a)]; }],
  ['five', 'High five', (k) => { const a = who({ x: -0.16 - 0.34 * k, yaw: 40 }, [0, 4, -4], [-10, -10, 0], hip(1, k), W([-0.032 + (k - 0.76) * 0.06, 0.42 + 0.26 * k, 0.12], [0.03, 1, 0], [1, 0, 0], [-0.5, -1, 0.2], 0, 0, 0.1)); return [a, flip(a)]; }],
  ['backs', 'Back to back', (k) => { const a = who({ x: -0.15, yaw: -58 }, [-4, 0, 0], [-4, 22, 0], A([-0.13, 0.1, 0.27], [-1, 0.2, 0.05], [0, 0, -1], [1, -0.7, 0.3], 0.5), A([0.12, 0.17, 0.22], [1, 0.25, 0.05], [0, 0, -1], [-1, -0.6, 0.3], 0.5)); return [a, flip(a)]; }],
  ['selfie', 'Selfie', (k) => { const a = who({ x: -0.2, roll: -9, z: 0.04 }, [0, 8, 0], [-4, 2, -6], W([0.26, 0.36, -0.12], [0.5, 0.25, 0.8], [-0.3, -0.9, 0.3], [0, -0.1, -1], 0.35), A([-0.3 * k, 0.5, 0.36 + 0.26 * k], [0.2, 0.65, 0.7], [0.3, -0.5, 0.6], [-1, -0.7, 0], 0.55, 0.3, 0.3)); const b = who({ x: 0.22, roll: 8 }, [0, -8, 0], [-4, -4, 8], peace(1, k), hip(-1, k)); return [a, b]; }],
  ['hug', 'Hug', (k) => { const a = who({ x: -0.15, z: 0.05, yaw: 62 }, [6, 0, 0], [4, -6, -12], W([0.27, 0.34, -0.2], [0.55, 0, 0.8], [-0.6, 0, 0.7], [-0.2, 0.3, -1], 0.3), W([0.3, 0.2, 0.2], [0.75, 0.15, -0.6], [-0.5, 0, -0.8], [-0.2, -0.5, 1], 0.3)); const b = who({ x: 0.15, z: -0.07, yaw: -62 }, [6, 0, 0], [4, 6, 12], W([-0.28, 0.27, 0.22], [-0.75, 0.15, -0.6], [0.5, 0, -0.8], [0.2, -0.5, 1], 0.3), W([-0.27, 0.36, -0.2], [-0.55, 0, 0.8], [0.6, 0, 0.7], [0.2, 0.3, -1], 0.3)); return [a, b]; }],
  ['point', 'Pointing', (k) => { const a = who({ x: -0.2 - 0.3 * k, yaw: 24 }, [0, 8, 0], [0, 14, 0], W([-0.2, 0.34, 0.2], [1, 0.12, 0.05], [0, 0, -1], [0.1, -1, -0.2], 1, 0, 0.8), hip(-1, k)); const b = flip(a); b.R.t = [0.2, 0.46, 0.2]; b.R.d[0] = [-1, 0.05, 0.05]; return [a, b]; }],
  ['carry', 'Carry', (k) => { const a = who({ x: 0, z: -0.06 }, [-8, 0, 0], [6, 14, 0], W([0.2, -0.16, 0.34], [-0.35, 0.1, 0.9], [0, 1, -0.1], [1, -0.7, -0.4], 0.35), W([-0.24, -0.16, 0.34], [0.35, 0.1, 0.9], [0, 1, -0.1], [-1, -0.7, -0.4], 0.35)); const b = who({ x: -0.2, y: -0.02, z: 0.32, yaw: 6, pitch: -10, roll: -76 }, [0, 0, 8], [-4, 0, 24], A([0.22 * k, 0.72 * k + 0.08, 0.2], [0.1, 1, 0.1], [0, 0, 1], [1, 0.2, 0], 0.05), W([0.2, 0.3, 0.1], [0.1, 0.5, -1], [-0.6, -0.6, 0], [1, 0.1, 0.5], 0.3)); return [a, b]; }],
  ['fight', 'Play fight', (k) => { const a = who({ x: -0.16 - 0.3 * k, yaw: 52 }, [10, -10, 0], [-4, -6, 0], A([0.12, 0.36, 0.34], [-0.25, 0.55, 0.8], [-0.9, 0, -0.4], [1, -1, 0], 1, 1, 0.9), A([-0.14, 0.3, 0.3 + 0.1 * k], [0.15, 0.5, 0.85], [0.9, 0, -0.4], [-1, -1, 0], 1, 1, 0.9)); return [a, flip(a)]; }],
  ['heart', 'Heart', (k) => { const a = who({ x: -0.3, yaw: 8, roll: -3 }, [0, 6, 0], [0, 10, -6], W([-0.066 + (k - 0.76) * 0.13, 0.36, 0.32], [-0.12, 1, 0], [1, 0.12, 0], [-0.1, -1, 0.1], 0.6, 0.6, 0), hip(-1, k)); return [a, flip(a)]; }],
  ['laugh', 'Laughing', (k) => { const a = who({ x: -0.3, yaw: 14 }, [24, 0, -8], [8, 0, -10], A([0.14, 0.02, 0.2], [-1, 0.1, 0.1], [0, 0, -1], [1, -0.3, -0.2], 0.3), A([-0.2, -0.08, 0.3], [0.8, -0.3, 0.3], [0.2, -0.5, -1], [-1, 0, -0.3], 0.3)); const b = who({ x: 0.32, yaw: -22 }, [-8, 0, 4], [-16, 6, 6], A([0.1, 0.06, 0.2], [-1, 0.1, 0.1], [0, 0, -1], [1, -0.4, -0.2], 0.3), W([0.12, 0.36, 0.3], [-1, 0.05, 0.1], [0, 0, -1], [0, -1, -0.2], 1, 0, 0.8)); return [a, b]; }],
  ['piggy', 'Piggyback', (k) => { const a = who({ z: 0.06 }, [14, 0, 0], [-16, 0, 0], W([0.26, -0.02, -0.12], [-0.4, 0.1, -0.9], [-0.6, 0.8, 0], [1, 0, 0.2], 0.4), W([-0.26, -0.02, -0.12], [0.4, 0.1, -0.9], [0.6, 0.8, 0], [-1, 0, 0.2], 0.4)); const b = who({ y: 0.24, z: -0.13 }, [14, 0, 0], [-10, 0, 9], W([0.1, 0.36, 0.28], [-0.45, -0.75, 0.2], [0, 0, -1], [1, 0.25, 0.1], 0.3), W([-0.1, 0.36, 0.28], [0.45, -0.75, 0.2], [0, 0, -1], [-1, 0.25, 0.1], 0.3)); return [a, b]; }],
  ['shake', 'Handshake', (k) => { const a = who({ x: -0.18 - 0.34 * k, yaw: 46 }, [4, 4, 0], [2, -12, 0], hip(1, k), W([-0.062, 0.2, 0.165], [1, 0.05, -0.05], [0, 0, -1], [-0.2, -1, 0], 0.5, 0.4, 0.3)); const b = who({ x: 0.18 + 0.34 * k, yaw: -46 }, [4, -4, 0], [2, 12, 0], hip(1, k), W([0.062, 0.2, 0.125], [-1, 0.05, 0.05], [0, 0, 1], [0.2, -1, 0], 0.5, 0.4, 0.3)); return [a, b]; }],
  ['bomb', 'Photobomb', (k) => { const a = who({ x: -0.16, yaw: 6 }, [0, 0, 0], [0, 0, -6], hip(1, k), peace(-1, k)); const b = who({ x: 0.24, y: 0.14, z: -0.42, roll: -12, yaw: -8 }, [0, 0, 0], [-6, 0, -10], up(1, k, 0.74), up(-1, k, 0.74)); return [a, b]; }],
  ['win', 'Victory', (k) => { const a = who({ x: -0.34 }, [-4, 0, -3], [-12, 8, 0], W([-0.05, 0.4 + 0.38 * k, 0.06], [0.1, 1, 0], [1, 0, 0], [-0.2, -0.4, 0.6], 0.1), A([-0.3 * k, 0.36 + 0.44 * k, 0.08], [-0.1, 1, 0], [0.3, 0, 1], [-1, -0.3, -0.2], 1, 1, 0.9)); return [a, flip(a)]; }],
].map(([id, name, at]) => ({ id, name, at }));
const pose = Object.fromEntries(DUO_POSES.map((p) => [p.id, p.at]));
const sway = (m, a, p) => { m.torso = [m.torso[0], m.torso[1], m.torso[2] + a * sin(p)]; m.y += 0.012 * (1 + cos(2 * p)) / 2; };
const shift = (arm, dx, dy = 0, dz = 0) => ({ ...arm, t: [arm.t[0] + dx, arm.t[1] + dy, arm.t[2] + dz] });

export const DUO_MOVES = [
  ['bump', 'Fist bump', 1.6, (k, p) => { const [a] = pose.bump(k), q = Math.max(0, cos(p)) ** 0.5, hit = Math.exp(-(((p + 0.5) % 1 - 0.5) ** 2) * 900); a.R = shift(a.R, -0.24 * (1 - q), 0.05 * (1 - q), 0.02); a.torso[0] += 4 * q; a.torso[1] -= 10 * (1 - q); a.head[0] += 7 * hit - 3; a.y = -0.01 * q; return [a, flip(a)]; }],
  ['five', 'High five', 1.5, (k, p) => { const [a] = pose.five(k), q = ease((cos(p) + 0.45) / 1.1); a.R = shift(a.R, -0.24 * (1 - q), -0.14 * (1 - q), 0.16 * (1 - q)); a.R.d = [[0.12 - 0.5 * (1 - q), 1, 0], [1, 0.3 * (1 - q), 0]]; a.torso[1] -= 12 * (1 - q); a.head[0] -= 6 * q; a.y = 0.05 * q; return [a, flip(a)]; }],
  ['shake', 'Handshake', 0.9, (k, p) => { const [a, b] = pose.shake(k), d = 0.045 * sin(p); a.R = shift(a.R, 0, d); b.R = shift(b.R, 0, d); a.torso[0] += 3 * sin(p); b.torso[0] += 3 * sin(p); a.head[0] += 5 * sin(p + 0.1); b.head[0] += 5 * sin(p + 0.2); return [a, b]; }],
  ['hug', 'Hug', 2, (k, p) => { const [a, b] = pose.hug(k), q = 0.5 + 0.5 * cos(p); for (const [m, s] of [[a, -1], [b, 1]]) { m.seat.x += s * 0.025 * (1 - q); m.seat.roll += 4 * sin(p); m.head[2] += s * -4 * q; for (const h of ['L', 'R']) { m[h] = shift(m[h], 0, 0.03 * sin(p + (h === 'L' ? 0 : 0.5))); m[h].f = m[h].i = 0.2 + 0.25 * q; } } return [a, b]; }],
  ['dance', 'Dance together', 1, (k, p) => { const a = who({ x: -0.2 - 0.32 * k }, [0, 14 * sin(p), 9 * sin(p)], [6 * cos(2 * p), -8 * sin(p), -7 * sin(p)], A([0.34 * k, 0.32 + 0.24 * k * sin(p), 0.3 * k], [-0.1, 0.8, 0.5], [-0.6, 0, 0.6], [1, -0.7, -0.3], 0.4 + 0.4 * sin(p)), A([-0.34 * k, 0.32 - 0.24 * k * sin(p), 0.3 * k], [0.1, 0.8, 0.5], [0.6, 0, 0.6], [-1, -0.7, -0.3], 0.4 - 0.4 * sin(p)), 0.03 * Math.abs(sin(p))); return [a, { ...a, seat: { ...a.seat, x: -a.seat.x } }]; }],
  ['rps', 'Rock paper scissors', 3, (k, p) => { const go = p < 0.6, hop = go ? Math.abs(Math.sin(p / 0.6 * Math.PI * 3)) : 0, set = (m, x, show) => { m.R = W([x * (0.16 + 0.05), 0.2 + 0.16 * hop, 0.2], [-x, go ? 0.25 * hop : 0, 0.15], [0, go ? 0 : -1, go ? -1 : -0.2], [x * 0.2, -1, 0], ...(go ? [1, 1, 0.9] : show)); m.head[0] += go ? 5 * hop : x < 0 ? -8 : 12; m.torso[0] += go ? 3 * hop : x < 0 ? -4 : 8; }; const a = who({ x: -0.18 - 0.36 * k, yaw: 44 }, [4, 4, 0], [4, -10, 0], hip(1, k), hip(-1, k)), b = who({ x: 0.18 + 0.36 * k, yaw: -44 }, [4, -4, 0], [4, 10, 0], hip(1, k), hip(-1, k)); set(a, -1, [1, 1, 0.9]); set(b, 1, [0.05, 0.05, 0.9]); return [a, b]; }],
  ['wave', 'Wave together', 1, (k, p) => { const a = who({ x: -0.27, yaw: 6 }, [0, 0, 3 * sin(p)], [0, 4, -5 + 5 * sin(p)], W([0.3, 0.37, -0.1], [0.55, 0.25, 0.8], [-0.3, -0.9, 0.3], [0, -0.1, -1], 0.35), A([(-0.36 - 0.07 * sin(p)) * k, 0.36 + 0.3 * k, 0.14], [-0.45 * sin(p), 1, 0], [0, 0, 1], [-1, -0.6, -0.3], 0.08 + 0.1 * cos(p))); const b = flip(a); b.R = W([-0.27, 0.34, -0.16], [-0.55, 0.25, 0.8], [0.3, -0.9, 0.3], [0, -0.3, -1], 0.35); return [a, b]; }],
  ['box', 'Play fight', 1.2, (k, p) => { const [a, b] = pose.fight(k), jab = Math.max(0, sin(p)) ** 2, back = Math.max(0, -sin(p)) ** 2; const hit = (m, o, j, x) => { m.R = { ...m.R, t: [m.R.t[0] + 0.1 * j, m.R.t[1] + 0.06 * j, m.R.t[2] + 0.26 * k * j] }; m.torso[1] += 16 * j * 1; o.torso[0] -= 14 * j; o.head[0] -= 12 * j; o.seat.x += x * 0.04 * j; }; hit(a, b, jab, 1); hit(b, a, back, -1); a.y = b.y = 0.015 * Math.abs(cos(p)); return [a, b]; }],
  ['laugh', 'Laugh together', 0.8, (k, p) => { const [a, b] = pose.laugh(k), h = 0.5 + 0.5 * sin(2 * p); a.torso[0] += 6 * h; a.y = 0.018 * h; a.head[0] += 6 * sin(2 * p + 0.2); b.torso[0] -= 5 * h; b.y = 0.018 * (1 - h); b.head[0] -= 6 * h; b.R = shift(b.R, -0.03 * h, 0.03 * sin(p)); return [a, b]; }],
  ['nod', 'Nod along', 1, (k, p) => { const [a, b] = pose.friends(k); a.head[0] += 13 * sin(p); b.head[0] += 13 * sin(p); sway(a, 2, p); sway(b, 2, p); a.R = shift(a.R, 0, 0.02 * sin(p)); return [a, b]; }],
].map(([id, name, dur, f]) => ({ id, name, dur, f }));

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export function settle(m) {
  const q = seatQuat(m.seat).invert(), s = m.seat, V = (v) => new THREE.Vector3(...v), arm = (a) => {
    if (!a.w) return { t: [...a.t], h: [0, 0, 0], d: a.d.map(unit), p: [...a.p], f: a.f, i: a.i, th: a.th };
    return { t: V(a.t).sub(new THREE.Vector3(s.x, s.y, s.z)).applyQuaternion(q).divideScalar(s.s).toArray(), h: [0, 0, 0], d: a.d.map((v) => V(unit(v)).applyQuaternion(q).toArray()), p: V(a.p).applyQuaternion(q).toArray(), f: a.f, i: a.i, th: a.th };
  };
  const lift = m.y || 0, put = (a) => { const r = arm(a); if (!a.w) r.t[1] += lift; return r; };
  return { seat: { ...s }, pose: { y: lift, torso: m.torso, head: m.head, L: put(m.L), R: put(m.R) } };
}
export const stage = (spec) => spec.map(settle);
export const DUO_CAM = { yaw: 0, pitch: 4, dist: 3.5, x: 0, y: 0.24 };
