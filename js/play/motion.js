export const MODES = ['ground', 'air', 'climb', 'pinch', 'swing'];
export const JUKES = { slide: .62, left: .2, right: .2, fake: .36, back: .26, spin: .4 }, FAKE = .14;
const NAMES = Object.keys(JUKES);
export const jukeCode = (j) => 5 + NAMES.indexOf(j.kind) * 2 + (j.side < 0);
export const readJuke = (n) => NAMES[(n - 5) >> 1] ? { kind: NAMES[(n - 5) >> 1], side: (n - 5) % 2 ? -1 : 1 } : null;
export const EMOTES = [['wave', 'Wave'], ['groove', 'Dance'], ['clap', 'Clap'], ['jump', 'Victory jump'], ['pound', 'Chest pound'], ['flexing', 'Flex'], ['headbang', 'Headbang'], ['come', 'Come here']];
export const readEmote = (n) => EMOTES[n - 20]?.[0] || null;
export const CAMP = 19, FEINT = { branch: 17, wall: 18 };
export const DUO = 2.5;
export const readFeint = (s) => s[7] === FEINT.branch ? { kind: 'branch' } : s[7] === FEINT.wall ? { kind: s[4] < -1.5 ? 'drop' : 'wall' } : null;
export function wallSide(n, view, prev = 0) {
  if (!Number.isFinite(view)) return 0;
  const fx = Math.sin(view), fz = Math.cos(view), l = Math.hypot(n.x, n.z) || 1;
  const side = (-n.x * fz + n.z * fx) / l, ahead = -(n.x * fx + n.z * fz) / l;
  return Math.abs(side) > (prev && Math.sign(side) === prev ? 0.36 : 0.55) || ahead < 0 ? (side < 0 ? -1 : 1) : 0;
}
const r2 = (x) => Math.round(x * 100) / 100;
export const pack = (b) => {
  const grip=b.beat?.anchor||b.h;
  return [b.p.x, b.p.y, b.p.z, b.v.x, b.v.y, b.v.z, b.yaw, b.ride ? (b.ride === 'kart' ? 31 : 32) : b.soar ? 30 : b.slide ? (b.slide.stairs?29:28) : b.feint ? FEINT[b.feint.kind] || FEINT.wall : b.juke ? jukeCode(b.juke) : b.camp ? CAMP : b.emote ? 20 + EMOTES.findIndex((e) => e[0] === b.emote) : b.duo && b.mode === 'climb' ? DUO : MODES.indexOf(b.mode), b.n.x, b.n.y, b.n.z, b.slide?.t??grip.x, grip.y, grip.z, b.ev,b.viewYaw??b.yaw,b.viewPitch??0,b.hand??1].map(r2);
};
