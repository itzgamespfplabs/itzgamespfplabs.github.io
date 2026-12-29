const N = 128;
let base = null;
export function pattern() {
  if (base) return base;
  let s = 0x50465031;
  const next = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  const soft = (a, sig) => {
    const h = Math.ceil(sig * 3), k = []; let sum = 0;
    for (let i = -h; i <= h; i++) { const v = Math.exp(-i * i / (2 * sig * sig)); k.push(v); sum += v; }
    const pass = (src, dx, dy) => { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (let i = -h; i <= h; i++) v += k[i + h] * src[(y + dy * i + N) % N * N + (x + dx * i + N) % N]; o[y * N + x] = v / sum; } return o; };
    return pass(pass(a, 1, 0), 0, 1);
  };
  const a = Float32Array.from({ length: N * N }, () => next() < 2147483648 ? -1 : 1), f = soft(a, 0.95), g = soft(a, 2.4);
  let e = 0; for (let i = 0; i < f.length; i++) { f[i] -= g[i]; e += f[i] * f[i]; } e = Math.sqrt(e / f.length);
  return (base = f.map((v) => Math.max(-2, Math.min(2, v / e))));
}
const steps = (n, m) => { const i0 = new Uint16Array(n), i1 = new Uint16Array(n), t = new Float32Array(n); for (let i = 0; i < n; i++) { const p = Math.max(0, Math.min(m - 1, (i + 0.5) * m / n - 0.5)), a = Math.floor(p), f = p - a; i0[i] = a; i1[i] = Math.min(m - 1, a + 1); t[i] = f * f * (3 - 2 * f); } return { i0, i1, t }; };
export function mark(d, n, low = 0.8, high = 2.6) {
  const p = pattern(), M = 64, sum = new Float32Array(M * M), sq = new Float32Array(M * M), cnt = new Float32Array(M * M), hop = Math.max(1, n >> 9);
  for (let y = 0; y < n; y += hop) for (let x = 0; x < n; x += hop) { const i = (y * n + x) * 4; if (d[i + 3] < 8) continue; const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, c = (y * M / n | 0) * M + (x * M / n | 0); sum[c] += l; sq[c] += l * l; cnt[c]++; }
  let seen = 0; for (const v of cnt) seen += v; const lift = Math.max(1, Math.min(1.6, Math.sqrt(0.4 / Math.max(0.05, seen / Math.ceil(n / hop) ** 2))));
  const amp = sum.map((v, i) => { const c = cnt[i] || 1, m = v / c; return lift * Math.min(high, low + 0.22 * Math.sqrt(Math.max(0, sq[i] / c - m * m))); });
  const a = steps(n, N), b = steps(n, M), row = new Float32Array(N), pow = new Float32Array(M);
  for (let y = 0; y < n; y++) {
    const y0 = a.i0[y] * N, y1 = a.i1[y] * N, ty = a.t[y], v0 = b.i0[y] * M, v1 = b.i1[y] * M, tv = b.t[y];
    for (let x = 0; x < N; x++) row[x] = p[y0 + x] * (1 - ty) + p[y1 + x] * ty;
    for (let x = 0; x < M; x++) pow[x] = amp[v0 + x] * (1 - tv) + amp[v1 + x] * tv;
    for (let x = 0, i = y * n * 4; x < n; x++, i += 4) {
      if (!d[i + 3]) continue;
      const tx = a.t[x], tu = b.t[x], q = row[a.i0[x]] * (1 - tx) + row[a.i1[x]] * tx, g = pow[b.i0[x]] * (1 - tu) + pow[b.i1[x]] * tu, v = q * g;
      const w = v;
      d[i] = Math.round(d[i] + w); d[i + 1] = Math.round(d[i + 1] + w); d[i + 2] = Math.round(d[i + 2] + w + q * (0.9 + 0.5 * g));
    }
  }
}
export const NOTE = "Made with ItzGame's PFP Labs - https://itzgamespfplabs.github.io";
let table = null;
const crc = (b) => { table ||= Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }); let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
export async function sign(blob) {
  const all = new Uint8Array(await blob.arrayBuffer()), text = new TextEncoder().encode('tEXtSoftware\0' + NOTE), out = new Uint8Array(text.length + 8), v = new DataView(out.buffer);
  v.setUint32(0, text.length - 4); out.set(text, 4); v.setUint32(text.length + 4, crc(text));
  return new Blob([all.subarray(0, 33), out, all.subarray(33)], { type: 'image/png' });
}
