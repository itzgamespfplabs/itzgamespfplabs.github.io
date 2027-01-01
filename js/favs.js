const KEY = 'pfp-favs', BLANK = () => ({ items: {}, order: [], cols: [] });
const okKey = (k) => typeof k === 'string' && /^(wear|fur|pose|duo|anim|moves|face|bg|look):[\w./ -]{1,90}$/.test(k);
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);

function clean(box) {
  const o = BLANK(); if (!box || typeof box !== 'object') return o;
  for (const [k, v] of Object.entries(box.items || {})) if (okKey(k)) o.items[k] = { t: +v?.t || 0, n: +v?.n || 0 };
  o.order = [...new Set([...(Array.isArray(box.order) ? box.order : []), ...Object.keys(o.items)])].filter((k) => o.items[k]);
  for (const c of Array.isArray(box.cols) ? box.cols.slice(0, 60) : []) { const keys = [...new Set((c?.keys || []).filter((k) => o.items[k]))]; o.cols.push({ id: text(c?.id, 40) || crypto.randomUUID(), name: text(c?.name, 24) || 'Collection', cover: keys.includes(c?.cover) ? c.cover : null, keys }); }
  return o;
}

export function favourites(game) {
  let all; const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; all = { v: 1, gt: clean(d.gt), gl: clean(d.gl) }; } catch { all = { v: 1, gt: BLANK(), gl: BLANK() }; } };
  read(); const heard = new Set(); let full = false;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(all)); full = false; } catch { full = true; } for (const f of heard) f(); };
  addEventListener('storage', (e) => { if (e.key === KEY) { read(); for (const f of heard) f(); } });
  const my = () => all[game], col = (id) => my().cols.find((c) => c.id === id);
  return {
    get full() { return full; }, listen: (f) => heard.add(f),
    has: (k) => !!my().items[k], count: () => Object.keys(my().items).length, cols: () => my().cols, col,
    toggle(k) { const b = my(); if (b.items[k]) { delete b.items[k]; b.order = b.order.filter((x) => x !== k); for (const c of b.cols) { c.keys = c.keys.filter((x) => x !== k); if (c.cover === k) c.cover = null; } } else { b.items[k] = { t: Date.now(), n: 0 }; b.order.unshift(k); } save(); return !!b.items[k]; },
    used(k) { const i = my().items[k]; if (i) { i.n++; save(); } },
    list(sort = 'new', id = null, name = (k) => k) {
      const b = my(), from = id ? [...(col(id)?.keys || [])] : [...b.order], at = (k) => b.items[k] || { t: 0, n: 0 };
      if (sort === 'new') from.sort((x, y) => at(y).t - at(x).t); else if (sort === 'old') from.sort((x, y) => at(x).t - at(y).t); else if (sort === 'az') from.sort((x, y) => name(x).localeCompare(name(y))); else if (sort === 'used') from.sort((x, y) => at(y).n - at(x).n || at(y).t - at(x).t);
      return from;
    },
    place(keys, id) { const b = my(); if (id) { const c = col(id); if (c) c.keys = keys; } else b.order = keys; save(); },
    addCol(name) { const c = { id: crypto.randomUUID(), name: text(name, 24) || 'Collection', cover: null, keys: [] }; my().cols.push(c); save(); return c; },
    rename(id, name) { const c = col(id); if (c && text(name, 24)) { c.name = text(name, 24); save(); } },
    drop(id) { const b = my(); b.cols = b.cols.filter((c) => c.id !== id); save(); },
    shift(id, d) { const l = my().cols, i = l.findIndex((c) => c.id === id), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; save(); },
    put(id, keys) { const c = col(id); if (c) { c.keys = [...new Set([...c.keys, ...keys.filter((k) => my().items[k])])]; save(); } },
    take(id, keys) { const c = col(id); if (c) { c.keys = c.keys.filter((k) => !keys.includes(k)); if (keys.includes(c.cover)) c.cover = null; save(); } },
    cover(id, k) { const c = col(id); if (c) { c.cover = k; save(); } },
    dump: () => all,
    merge(d) {
      let n = 0;
      for (const s of ['gt', 'gl']) { const a = all[s], b = clean(d?.[s]); for (const k of b.order) if (!a.items[k]) { a.items[k] = b.items[k]; a.order.push(k); n++; } for (const c of b.cols) { const same = a.cols.find((x) => x.id === c.id || x.name === c.name); if (same) same.keys = [...new Set([...same.keys, ...c.keys])]; else a.cols.push(c); } }
      save(); return n;
    },
  };
}

const STAR = 'M12.00 3.50L14.97 8.81L20.94 10.00L16.80 14.46L17.53 20.50L12.00 17.95L6.47 20.50L7.20 14.46L3.06 10.00L9.03 8.81z';
export function star(cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'staricon ' + cls);
  s.innerHTML = `<path class="rim" d="${STAR}"/><path class="body" d="${STAR}"/><path class="shine" d="M12 6.6L10.3 10.3L6.4 10.9"/>`; return s;
}
