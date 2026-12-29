const T = 255;
function palette(frames) {
  const cnt = new Uint32Array(32768), sum = new Float64Array(98304);
  const step = Math.max(1, Math.round(frames.length * frames[0].length / 4 / 1.5e6));
  for (const f of frames) for (let i = 0; i < f.length; i += 4 * step) if (f[i + 3] > 127) {
    const k = f[i] >> 3 << 10 | f[i + 1] >> 3 << 5 | f[i + 2] >> 3; cnt[k]++; sum[k * 3] += f[i]; sum[k * 3 + 1] += f[i + 1]; sum[k * 3 + 2] += f[i + 2];
  }
  const used = []; for (let k = 0; k < 32768; k++) if (cnt[k]) used.push(k);
  const ch = [10, 5, 0], val = (k, c) => k >> ch[c] & 31;
  const box = (l) => { let best = 0, ax = 0, w = 0; for (let c = 0; c < 3; c++) { let a = 31, b = 0; for (const k of l) { const v = val(k, c); if (v < a) a = v; if (v > b) b = v; } if (b - a > best) { best = b - a; ax = c; } } for (const k of l) w += cnt[k]; return { l, ax, w, score: best * Math.sqrt(w) }; };
  let boxes = used.length ? [box(used)] : [];
  while (boxes.length && boxes.length < 255) {
    let bi = 0; for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[bi].score) bi = i;
    const b = boxes[bi]; if (!b.score) break;
    b.l.sort((x, y) => val(x, b.ax) - val(y, b.ax)); let acc = 0, cut = 1;
    for (let i = 0; i < b.l.length - 1; i++) { acc += cnt[b.l[i]]; cut = i + 1; if (acc >= b.w / 2) break; }
    boxes.splice(bi, 1, box(b.l.slice(0, cut)), box(b.l.slice(cut)));
  }
  const pal = new Uint8Array(768);
  boxes.forEach((b, i) => { for (let c = 0; c < 3; c++) { let s = 0; for (const k of b.l) s += sum[k * 3 + c]; pal[i * 3 + c] = Math.round(s / b.w); } });
  return { pal, size: Math.max(1, boxes.length) };
}
class Out {
  constructor() { this.b = new Uint8Array(1 << 20); this.n = 0; }
  byte(v) { if (this.n === this.b.length) { const c = new Uint8Array(this.n * 2); c.set(this.b); this.b = c; } this.b[this.n++] = v; }
  short(v) { this.byte(v & 255); this.byte(v >> 8 & 255); }
  bytes(a) { for (const v of a) this.byte(v); }
}
const dict = new Int16Array(4096 * 256);
function lzw(out, px) {
  out.byte(8); const blk = new Uint8Array(255); let bn = 0, acc = 0, bits = 0, size = 9, next = 258;
  const flush = () => { if (bn) { out.byte(bn); for (let i = 0; i < bn; i++) out.byte(blk[i]); bn = 0; } };
  const emit = (c) => { acc |= c << bits; bits += size; while (bits >= 8) { blk[bn++] = acc & 255; if (bn === 255) flush(); acc >>>= 8; bits -= 8; } };
  dict.fill(0); emit(256); let cur = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = cur << 8 | px[i], d = dict[k];
    if (d) { cur = d; continue; }
    emit(cur);
    if (next < 4096) { if (next === 1 << size) size++; dict[k] = next++; } else { emit(256); dict.fill(0); size = 9; next = 258; }
    cur = px[i];
  }
  emit(cur); if (next === 1 << size && size < 12) size++; emit(257); if (bits > 0) { blk[bn++] = acc & 255; } flush(); out.byte(0);
}
onmessage = ({ data: { frames, n, delay, clear } }) => {
  const fr = frames.map((f) => new Uint8ClampedArray(f)), { pal, size } = palette(fr), near = new Int16Array(32768).fill(-1);
  const find = (r, g, b) => { const k = r >> 3 << 10 | g >> 3 << 5 | b >> 3; let q = near[k]; if (q >= 0) return q; r = (r & 248) + 4; g = (g & 248) + 4; b = (b & 248) + 4; let best = 1e9; for (let i = 0; i < size; i++) { const x = r - pal[i * 3], y = g - pal[i * 3 + 1], z = b - pal[i * 3 + 2], d = 2 * x * x + 4 * y * y + 3 * z * z; if (d < best) { best = d; q = i; } } return (near[k] = q); };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v - 7.5) * 0.6), cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const o = new Out(); o.bytes([71, 73, 70, 56, 57, 97]); o.short(n); o.short(n); o.bytes([0xf7, T, 0]); o.bytes(pal);
  o.bytes([0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0]);
  const note = [..."Made with ItzGame's PFP Labs - https://itzgamespfplabs.github.io"].map((c) => c.charCodeAt(0)); o.bytes([0x21, 0xfe, note.length, ...note, 0]);
  let shown = null;
  fr.forEach((f, fi) => {
    const ix = new Uint8Array(n * n), px = new Uint8Array(n * n);
    for (let i = 0, y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const j = i * 4; if (f[j + 3] < 128) { ix[i] = px[i] = T; continue; }
      const d = bayer[(y & 3) << 2 | x & 3], q = find(cl(f[j] + d) | 0, cl(f[j + 1] + d) | 0, cl(f[j + 2] + d) | 0);
      ix[i] = q; px[i] = !clear && shown && shown[i] === q ? T : q;
    }
    shown = ix; o.bytes([0x21, 0xf9, 4, (clear ? 2 : 1) << 2 | 1]); o.short(delay); o.bytes([T, 0, 0x2c]); o.short(0); o.short(0); o.short(n); o.short(n); o.byte(0);
    lzw(o, px); postMessage({ done: (fi + 1) / fr.length });
  });
  o.byte(0x3b); const gif = o.b.slice(0, o.n).buffer; postMessage({ gif }, [gif]);
};
