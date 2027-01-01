const CACHE = 'pfp-labs-1';
const ROOT = new URL('./', self.location).href;
const SHELL = [
  './', 'style.css', 'app.webmanifest', 'icons/icon-192.png',
  'fonts/Minecraft-Regular.otf', 'fonts/BlackOpsOne-Regular.ttf',
  'img/gtag.webp', 'gilla-local/thumbs/card.webp', 'assets/manifest.json', 'gilla-local/manifest.json',
  'lib/three.module.js', 'lib/three.core.js',
  ...['install', 'app', 'engine', 'poses', 'anims', 'gilla', 'faces', 'makeup', 'shaders', 'gif', 'mark', 'preview', 'favs', 'duo', 'together'].map((f) => `js/${f}.js`),
];
const SKIP = ['maps/', 'play', 'studio.css', 'js/play/', 'audio/', 'sw.js'];

const path = (url) => url.startsWith(ROOT) ? url.slice(ROOT.length).split(/[?#]/)[0] : null;
const wanted = (url) => { const p = path(url); return p !== null && !SKIP.some((s) => p.startsWith(s)); };
const keyOf = (url) => { const p = path(url); return ROOT + (p === 'index.html' ? '' : p); };

async function keep(url, res) {
  if (res.status !== 200 || res.type !== 'basic' || res.redirected) return;
  try { await (await caches.open(CACHE)).put(keyOf(url), res); } catch {}
}
const add = (url) => fetch(url, { cache: 'no-cache' }).then((r) => keep(url, r)).catch(() => {});

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all(SHELL.map((f) => add(new URL(f, ROOT).href))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('pfp-labs-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.keep)) return;
  e.waitUntil((async () => {
    const box = await caches.open(CACHE);
    for (const url of new Set(e.data.keep)) if (wanted(url) && !(await box.match(keyOf(url)))) await fetch(url).then((r) => keep(url, r)).catch(() => {});
  })());
});
self.addEventListener('fetch', (e) => {
  const q = e.request;
  if ((q.method !== 'GET' && q.method !== 'HEAD') || q.headers.has('range') || !wanted(q.url)) return;
  const live = fetch(q).then((r) => { if (q.method === 'GET') e.waitUntil(keep(q.url, r.clone())); return r; });
  e.respondWith((async () => {
    const saved = () => caches.open(CACHE).then((c) => c.match(keyOf(q.url)));
    const slow = new Promise((ok) => setTimeout(ok, 6000)).then(saved).then((r) => r || live);
    try { return await Promise.race([live, slow]); }
    catch (err) { const r = await saved(); if (r) return r; throw err; }
  })());
});
