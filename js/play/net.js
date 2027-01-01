export const LIVE = location.hostname.endsWith('.workers.dev') && location.hostname.startsWith('pfp-labs.') ? 'wss://branch-bandits.' + location.hostname.slice(9) : 'wss://pfp-labs-forest.pages.dev';
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const HOST = local && new URLSearchParams(location.search).has('dev') ? 'ws://127.0.0.1:8787' : LIVE;
export async function quick(kind) { const r = await fetch(HOST.replace(/^ws/, 'http') + '/quick' + (kind && kind !== 'classic' ? '?mode=' + kind : ''), { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('quick'); return (await r.json()).code; }
export const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
export function online(hi, on, code, pub, gone) {
  return new Promise((ok, no) => {
    const ws = new WebSocket(`${HOST}/room/${code}${pub ? '?pub=1' : ''}`); let off = 0, open = false, best = 1e9, closed = false; const wait = setTimeout(() => { ws.close(); no(new Error('slow')); }, 9000);
    const link = { now: () => performance.now() + off, send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)), step() {}, close() { closed = true; ws.close(); } };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', ...hi }));
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } const stamp = m.now || (m.t === 'snap' ? m.n : 0); if (stamp > 1e9) { const d = stamp - performance.now(); if (best > 1e8 || Math.abs(d - off) > 1500) off = d; else off += (d - off) * 0.05; best = 0; } if (m.t === 'full') { clearTimeout(wait); closed = true; ws.close(); return no(new Error('full')); } if (m.t === 'banned') { clearTimeout(wait); closed = true; ws.close(); return no(Object.assign(new Error('banned'), { until: m.until })); } if (m.t === 'you' && !open) { open = true; clearTimeout(wait); ok(link); } on(m); };
    ws.onclose = () => { clearTimeout(wait); if (!open) no(new Error('down')); else if (!closed) gone(); };
  });
}
