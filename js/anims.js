// Premade looping moves. f(p, o, c): p runs 0 to 1, o is the pose to change, c the camera. Returns extra squash.
import { POSES } from './poses.js';
const TAU = Math.PI * 2, sin = (x) => Math.sin(x * TAU), cos = (x) => Math.cos(x * TAU);
const base = (id) => { const p = POSES.find((q) => q.id === id); return JSON.parse(JSON.stringify({ torso: p.torso, head: p.head, L: p.L, R: p.R })); };
const lift = (o, y) => { o.y = (o.y || 0) + y; o.L.t[1] += y; o.R.t[1] += y; };
const hand = (o, s, t, f, palm, elbow, curl, th = curl) => { o[s] = { t, d: [f, palm], h: [0, 0, 0], p: elbow, i: curl, f: curl, th }; };
const both = (o, fn) => { for (const [s, x] of [['L', 1], ['R', -1]]) hand(o, s, ...fn(x)); };
function keys(p, k) {   // eased keyframes [[time, value], ...]
  for (let i = 1; i < k.length; i++) if (p <= k[i][0]) { const u = (p - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * u * u * (3 - 2 * u); }
  return k.at(-1)[1];
}

export const ANIMS = [
  // --- these keep whatever pose is set
  { id: 'breathe', name: 'Breathe', dur: 2.4, f: (p, o) => { lift(o, 0.012 * sin(p)); o.torso[0] += 1.5 * sin(p); o.head[0] -= 2 * sin(p); return 0.014 * sin(p); } },
  { id: 'bounce', name: 'Bounce', dur: 0.8, f: (p, o) => { const b = Math.sin(p * Math.PI); lift(o, 0.13 * b); o.head[0] -= 6 * b; return 0.08 * (b - 0.6); } },
  { id: 'sway', name: 'Sway', dur: 2, f: (p, o) => { o.torso[2] += 9 * sin(p); o.head[2] -= 15 * sin(p); lift(o, 0.02 * cos(2 * p)); } },
  { id: 'nod', name: 'Nod', dur: 1.2, f: (p, o) => { o.head[0] += 7 + 13 * sin(2 * p); } },
  { id: 'shake', name: 'Shake head', dur: 1.2, f: (p, o) => { o.head[1] += 28 * sin(2 * p); } },
  { id: 'look', name: 'Look around', dur: 3.2, f: (p, o) => { const k = keys(p, [[0, 0], [0.12, 1], [0.4, 1], [0.58, -1], [0.86, -1], [1, 0]]); o.head[1] += 42 * k; o.torso[1] += 9 * k; } },
  { id: 'headbang', name: 'Headbang', dur: 0.6, f: (p, o) => { o.head[0] += 6 + 26 * cos(p); o.torso[0] += 5 * cos(p); lift(o, -0.02 * cos(p)); } },
  { id: 'spin', name: 'Spin', dur: 3, f: (p, o, c) => { c.yaw += 360 * p; } },
  { id: 'peek', name: 'Pop up', dur: 2.2, f: (p, o) => { lift(o, keys(p, [[0, 0], [0.4, 0], [0.54, -1.5], [0.64, -1.5], [0.8, 0.12], [0.9, -0.02], [1, 0]])); return keys(p, [[0, 0], [0.64, 0], [0.74, 0.12], [0.86, -0.06], [1, 0]]); } },
  { id: 'zoom', name: 'Zoom punch', dur: 1.2, f: (p, o, c) => { c.dist *= keys(p, [[0, 1], [0.16, 0.66], [0.5, 0.7], [1, 1]]); c.y += keys(p, [[0, 0], [0.16, 0.1], [0.5, 0.1], [1, 0]]); } },
  { id: 'shiver', name: 'Shiver', dur: 0.5, f: (p, o) => { o.torso[1] += 3 * sin(4 * p); o.head[2] += 3 * cos(4 * p); lift(o, 0.004 * sin(6 * p)); } },
  { id: 'still', name: 'Hold still', dur: 2, f: () => 0 },
  // --- these bring their own pose
  { id: 'wave', name: 'Wave', dur: 1, full: 1, pose: 'wave', f: (p, o) => { o.R.d[0] = [-0.1 + 0.6 * sin(p), 1, 0.05]; o.R.t[0] += 0.05 * sin(p); o.head[2] += 4 * sin(p); } },
  { id: 'groove', name: 'Groove', dur: 1.4, full: 1, pose: 'both', f: (p, o) => { const s = sin(p); both(o, (x) => [[x * 0.34, 0.14 + x * 0.15 * s, 0.42], [-x * 0.4, 0.5, 0.8], [-x, 0, 0.4], [x, -0.7, -0.3], 1]); o.torso = [2, 14 * s, 7 * s]; o.head = [4 * cos(2 * p), -8 * s, -12 * s]; lift(o, 0.04 * Math.abs(cos(p))); } },
  { id: 'roof', name: 'Hands up', dur: 0.8, full: 1, pose: 'cheer', f: (p, o) => { const k = sin(p); both(o, (x) => [[x * 0.4, 0.62 + 0.12 * k, 0.16], [x * 0.7, 0.3, -0.6], [0, 1, 0.3], [x, -0.2, 0], 0.1]); o.torso = [0, 0, 0]; o.head = [-6 - 6 * k, 0, 0]; lift(o, 0.03 * k); } },
  { id: 'clap', name: 'Clap', dur: 0.7, full: 1, pose: 'both', f: (p, o) => { const k = 0.5 + 0.5 * cos(p); both(o, (x) => [[x * (0.06 + 0.2 * k), 0.2, 0.46], [x * 0.25 * k, 0.8, 0.6], [-x, 0, 0], [x, -0.6, -0.1], 0.05, 0.1]); o.head = [3 * sin(p), 0, 5]; o.torso = [0, 0, 0]; } },
  { id: 'jump', name: 'Victory jump', dur: 0.9, full: 1, pose: 'cheer', f: (p, o) => { const b = Math.sin(p * Math.PI); both(o, (x) => [[x * 0.42, 0.62 + 0.2 * b, 0.14], [x * 0.3, 1, 0], [0, 0, 1], [x, 0, -0.2], 0.05, 0]); lift(o, 0.18 * b - 0.05); o.head[0] = -10 * b; return 0.09 * (b - 0.6); } },
  { id: 'run', name: 'Run', dur: 0.7, full: 1, pose: 'chill', f: (p, o) => { const s = sin(p); both(o, (x) => [[x * 0.3, 0.02 + 0.12 * x * s, 0.18 + 0.3 * x * s], [-x * 0.1, 0, 1], [-x, 0, 0], [x * 0.6, -0.4, -1], 1]); o.torso = [12, -16 * s, 3 * s]; o.head = [-10, 14 * s, 0]; lift(o, 0.06 * Math.abs(cos(p))); } },
  { id: 'climb', name: 'Climb', dur: 1.3, full: 1, pose: 'climb', f: (p, o) => { const s = sin(p); both(o, (x) => [[x * 0.3, 0.55 + 0.27 * x * s, 0.3], [0, 1, 0.25], [0, -0.2, 1], [x, -0.3, -0.1], 0.4 + 0.3 * x * cos(p)]); o.torso = [0, -8 * s, 8 * s]; o.head = [-14, 8 * s, 0]; lift(o, 0.03 * cos(2 * p)); } },
  { id: 'punch', name: 'Punches', dur: 0.8, full: 1, pose: 'both', f: (p, o) => { both(o, (x) => { const k = Math.max(0, x * sin(p)) ** 1.6; return [[x * (0.24 - 0.1 * k), 0.24 + 0.08 * k, 0.36 + 0.38 * k], [-x * 0.2, 0.15, 1], [-x * (1 - k), -k, 0], [x, -0.7, -0.2], 1]; }); o.torso = [4, -18 * sin(p), 0]; o.head = [2, 14 * sin(p), 0]; } },
  { id: 'pound', name: 'Chest pound', dur: 0.5, full: 1, pose: 'both', f: (p, o) => { both(o, (x) => { const k = 0.5 + 0.5 * x * sin(p); return [[x * (0.13 + 0.1 * k), 0.16, 0.27 + 0.14 * k], [-x, 0.15, 0], [0, 0, -1], [x, -0.1, 0], 1]; }); o.torso = [-5, 4 * sin(p), 0]; o.head = [-10, 0, 0]; } },
  { id: 'flexing', name: 'Flex', dur: 1.4, full: 1, pose: 'flex', f: (p, o) => { const k = sin(p); o.L.t[1] += 0.05 * k; o.R.t[1] += 0.05 * k; o.L.t[0] -= 0.05 * k; o.R.t[0] += 0.05 * k; o.torso[1] = 10 * k; o.head[1] = 16 * k; return 0.015 * k; } },
  { id: 'come', name: 'Come here', dur: 0.8, full: 1, pose: 'show', f: (p, o) => { const k = 0.5 + 0.5 * sin(p); hand(o, 'R', [-0.34, 0.2 + 0.05 * k, 0.46], [-0.1, 0.25 + 0.6 * k, 1], [0, 1, -0.2], [-1, -0.9, -0.2], 0.05 + 0.85 * k, 0); o.head = [-4 * k, -4, -6]; } },
  { id: 'scratch', name: 'Head scratch', dur: 0.9, full: 1, pose: 'think', f: (p, o) => { hand(o, 'R', [-0.25 + 0.025 * sin(2 * p), 0.56 + 0.02 * cos(2 * p), 0.1], [1, 0.1, 0], [0.35, -1, 0], [-1, 0.1, -0.1], 0.3 + 0.2 * sin(2 * p), 0.2); o.head = [6, 6, 10]; o.torso = [0, 0, 0]; } },
];
export const animOf = (id) => ANIMS.find((a) => a.id === id);
/** Pose, camera and squash at one moment of a loop. */
export function sample(a, p, pose, cam) {
  const o = a.full ? base(a.pose) : JSON.parse(JSON.stringify(pose)), c = { ...cam };
  const sq = a.f(p, o, c) || 0; return { pose: o, cam: c, sq };
}
