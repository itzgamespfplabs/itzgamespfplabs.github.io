const dev = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('dev');
const HOST = dev ? 'ws://127.0.0.1:8787' : location.hostname.endsWith('.workers.dev') && location.hostname.startsWith('pfp-labs.') ? 'wss://branch-bandits.' + location.hostname.slice(9) : 'wss://pfp-labs-forest.pages.dev';

export const OPEN = dev;
const ABC = 'BCDFGHJKLMNPQRSTVWXZ', KEY = 'pfp-duo-room';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => ABC[n % 20]).join('');
export const tidyCode = (v) => [...String(v || '').toUpperCase()].filter((c) => ABC.includes(c)).join('').slice(0, 6);
export const remembered = () => { try { const o = JSON.parse(sessionStorage.getItem(KEY)); return o?.code ? o : null; } catch { return null; } };

export function together({ game, on, look, scene }) {
  let ws = null, code = '', token = '', me = -1, tries = 0, stop = true, timer = 0, sentLook = '', sentScene = '', wait = 0, name = '', create = false;
  const keep = () => { try { if (stop) sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, JSON.stringify({ code, token, name })); } catch {  } };
  const say = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  function open() {
    clearTimeout(timer); const s = ws = new WebSocket(`${HOST}/duo/${code}`); let ok = false; on({ t: 'state', s: tries ? 'again' : 'joining' });
    s.onopen = () => { const l = look(me < 0 ? (create ? 0 : 1) : me); sentLook = JSON.stringify(l); say({ t: 'hi', token, name, game, create: create && me < 0, fresh: true, look: l, scene: create || me === 0 ? scene() : undefined }); };
    s.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (s !== ws) return; if (m.t === 'in') { ok = true; tries = 0; me = m.i; keep(); } if (m.t === 'no' || m.t === 'end') { stop = true; keep(); } on(m, me); };
    s.onclose = (e) => { if (s !== ws) return; ws = null; if (stop) return; if (e.code === 4000) { stop = true; keep(); return on({ t: 'state', s: 'moved' }); } if (!ok && !tries && me < 0) { stop = true; return on({ t: 'state', s: 'down' }); } if (++tries > 12) { stop = true; keep(); return on({ t: 'state', s: 'lost' }); } on({ t: 'state', s: 'again' }); timer = setTimeout(open, Math.min(8000, 500 * 1.6 ** tries)); };
  }
  return {
    get code() { return code; }, get me() { return me; }, get live() { return !stop; },
    start(c, n, make, tok) { this.leave(true); code = c; name = n; create = make; token = tok || crypto.randomUUID(); me = -1; tries = 0; stop = false; open(); },
    push() {
      if (stop || me < 0) return; clearTimeout(wait);
      wait = setTimeout(() => { if (ws?.readyState !== 1) return; const l = JSON.stringify(look(me)); if (l !== sentLook) { sentLook = l; ws.send(`{"t":"look","look":${l}}`); } if (me === 0) { const c = JSON.stringify(scene()); if (c !== sentScene) { sentScene = c; ws.send(`{"t":"scene","scene":${c}}`); } } }, 110);
    },
    leave(quiet = false) { if (stop) return; stop = true; say({ t: 'bye' }); const s = ws; ws = null; clearTimeout(timer); clearTimeout(wait); setTimeout(() => s?.close(), 200); keep(); me = -1; if (!quiet) on({ t: 'state', s: 'left' }); },
  };
}
