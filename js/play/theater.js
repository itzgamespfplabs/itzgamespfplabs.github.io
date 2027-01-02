import * as THREE from '../../lib/three.module.js';
import { swapWorld } from './world.js';
import { R } from './body.js';
import { tile, sign, Heap } from './circuit.js';
import { Tablet } from './tablet.js';
import { ROWS, COLS, SEATS, PITCH, FRONT, SCREEN, HALL, slope, seatAt, spotOf, videoOf, library, hosted, embedHost } from './film.js';

const V = THREE.Vector3, $ = (q) => document.querySelector(q), up = new V(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; };
let kit; const parts = () => kit ||= import('../../lib/GLTFLoader.js').then((m) => new m.GLTFLoader().loadAsync('models/theater.glb')).then((g) => { const o = {}; g.scene.traverse((m) => { if (m.isMesh) o[m.name] = m.geometry; }); return o; }).catch(() => { kit = null; return null; });
let api; const youtube = () => api ||= new Promise((ok, no) => { if (window.YT?.Player) return ok(window.YT); window.onYouTubeIframeAPIReady = () => ok(window.YT); const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = no; document.head.append(s); setTimeout(no, 12000); }).catch(() => { api = null; return null; });
function carpet() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const k = (i + j) % 16 < 2 || (i - j + 32) % 16 < 2, d = Math.abs(i % 16 - 8) + Math.abs(j % 16 - 8) < 3; x.fillStyle = d ? '#d9a441' : k ? '#7d2636' : ['#4b1726', '#54192a', '#451422'][Math.floor(Math.random() * 3)]; x.fillRect(i, j, 1, 1); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; }
let built; function hall() {
  if (built) return built; const group = new THREE.Group(), heap = new Heap(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new V(1, 1, 1), cols = [], mats = [], lamp = { value: .38 }, lit = (o) => { const m = new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0xffffff, emissiveIntensity: .42, emissiveMap: o.map, ...o }); mats.push(m); return m; }, plain = (l) => lit({ map: tile(l) }), glow = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), { w, back, front, top } = HALL, deep = back - front, mid = (back + front) / 2;
  const wine = plain([0x5a1e2e, 0x642234, 0x521a29]), navy = plain([0x1c1e2c, 0x202334, 0x181a26]), wood = plain([0x5a3726, 0x66402c, 0x4f3021]), gold = plain([0xe0a93a, 0xf0bd4c]), black = plain([0x121318, 0x17191f]), warm = glow(0xffd890), strip = glow(0xffb347), star = glow(0xfff3cf);
  const box = (m, x, y, z, hx, hy, hz, solid) => { heap.add(m, new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), M.makeTranslation(x, y, z)); if (solid) cols.push({ t: 'b', kind: 'stone', c: [x, y, z], h: [hx, hy, hz], yaw: 0, cs: 1, sn: 0 }); };
  const n = 190, pos = [], uv = [], idx = []; for (let j = 0; j <= n; j++) { const z = front + deep * j / n, y = slope(z); for (const s of [-1, 1]) { pos.push(s * w, y, z); uv.push(s * w * .5, z * .5 + y * .5); } if (j < n) { const k = j * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const floor = new THREE.Mesh(g, lit({ map: carpet(), side: THREE.DoubleSide })); floor.receiveShadow = true; group.add(floor);
  for (const s of [-1, 1]) { box(wine, s * (w + .2), top / 2, mid, .2, top / 2, deep / 2 + .4, true); box(wood, s * (w - .04), .9, mid, .06, 1.2, deep / 2); box(gold, s * (w - .07), 2.14, mid, .06, .05, deep / 2); for (let k = 0; k < 5; k++) { const z = front + 3.4 + k * 3.5; box(navy, s * (w - .08), 4.6, z, .1, 1.9, 1.15); box(gold, s * (w - .12), 3.1, z + 1.75, .1, .22, .1); box(warm, s * (w - .2), 3.5, z + 1.75, .12, .2, .12); } }
  box(wine, 0, top / 2, back + .2, w, top / 2, .2, true); box(black, 0, top / 2, front - .2, w, top / 2, .2, true); box(navy, 0, top + .1, mid, w + .4, .1, deep / 2 + .4, true); box(wood, 0, .28, front + .75, w, .28, .75, true); box(gold, 0, .58, front + 1.48, w, .03, .04); box(wood, 0, 5.2, back - .05, 1.3, .7, .1); box(warm, 0, 5.2, back - .17, .5, .22, .04); box(black, 0, top - 1, back - 1.1, .5, .3, .5);
  for (const [x, y, hx, hy] of [[0, SCREEN.y + SCREEN.h / 2 + .14, SCREEN.w / 2 + .28, .14], [0, SCREEN.y - SCREEN.h / 2 - .14, SCREEN.w / 2 + .28, .14], [SCREEN.w / 2 + .14, SCREEN.y, .14, SCREEN.h / 2], [-SCREEN.w / 2 - .14, SCREEN.y, .14, SCREEN.h / 2]]) box(gold, x, y, SCREEN.z - .08, hx, hy, .12);
  for (let i = 0; i < 70; i++) box(star, (Math.random() * 2 - 1) * (w - .5), top - .02, front + 1 + Math.random() * (deep - 2), .03, .02, .03); for (let r = 1; r < ROWS; r++) { const z = FRONT + r * PITCH - 1.04, y = slope(z + .3); for (const x of [-7.4, 0, 7.4]) box(strip, x, y - .03, z + .05, x ? .9 : .42, .02, .03); }
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ color: 0x0b0c12 })); face.position.set(0, SCREEN.y, SCREEN.z); face.frustumCulled = false; group.add(face); const card = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), sign('PFP LABS CINEMA', '#0b0c12', '#ffcf3f', 512, 64)); card.material = new THREE.MeshBasicMaterial({ map: card.material.map, toneMapped: false }); card.position.set(0, SCREEN.y, SCREEN.z + .02); group.add(card); heap.put(group);
  for (let i = 0; i < SEATS; i++) { const s = seatAt(i); cols.push({ t: 'b', kind: 'stone', c: [s.x, s.y + .17, s.z], h: [.4, .17, .32], yaw: 0, cs: 1, sn: 0 }); } for (const s of [-1, 1]) cols.push({ t: 'b', kind: 'stone', c: [s * 7.6, .6, FRONT - 2.2], h: [.7, 1, .5], yaw: 0, cs: 1, sn: 0 });
  parts().then((P) => { if (!P) return; const lam = (tint) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.lamp = lamp; s.fragmentShader = 'uniform float lamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * lamp;'); }; return m; }, many = (geo, list, tint) => { const m = new THREE.InstancedMesh(geo, lam(), list.length); list.forEach(([x, y, z, a, sx = 1, sy = 1, sz = 1], i) => { m.setMatrixAt(i, M.compose(new V(x, y, z), Q.setFromAxisAngle(up, a), new V(sx, sy, sz))); if (tint) m.setColorAt(i, new THREE.Color(tint)); }); m.receiveShadow = true; m.userData.keep = true; m.computeBoundingSphere(); group.add(m); }; const chairs = Array.from({ length: SEATS }, (_, i) => { const s = seatAt(i); return [s.x, s.y, s.z, Math.PI]; }); many(P.chair, chairs); many(P.plush, chairs, 0xb02038); many(P.cart, [[7.6, 0, FRONT - 2.2, -.5], [-7.6, 0, FRONT - 2.2, .5]]); many(P.speaker, [[-7.5, .56, front + .9, .25, 1.3, 1.6, 1.3], [7.5, .56, front + .9, -.25, 1.3, 1.6, 1.3]]); const dz = front + .42, H = top - .6; many(P.drape, [[-7.75, .56, dz, 0, 2.5, H, 1.6], [7.75, .56, dz, 0, 2.5, H, 1.6], ...Array.from({ length: 6 }, (_, i) => [-7.5 + i * 3, top - 1.05, dz + .25, 0, 3, 1.1, 1.8])]); });
  const spawns = Array.from({ length: 10 }, (_, i) => [(i - 4.5) * 1.1, 0, FRONT - 1.6]); const lights = (k) => { for (const m of mats) m.emissiveIntensity = .42 - .35 * k; lamp.value = .38 - .32 * k; warm.color.setHex(0xffd890).multiplyScalar(1 - .8 * k); star.color.setHex(0xfff3cf).multiplyScalar(1 - .45 * k); }; return built = { group, face, card, lights, world: { radius: 24, top: 8.5, ground: (x, z) => slope(z), spawns, cols } };
}
export class Theater {
  constructor(show) { Object.assign(this, { show, map: hall(), g: null, inside: false, big: false, seat: -1, pick: 0, moved: 0, drag: false, cur: '', rate: 1, seekT: 0, stuck: 0, silent: false, trouble: '', ready: false, sig: '', dim: 0 }); this.map.face.onBeforeRender = (_, __, c) => this.cast(c); this.tab = new Tablet(this); this.vol = clamp(Number(localStorage.getItem('bb-film') ?? 60) || 0, 0, 100);
    $('#filmbox').onpointerdown = () => { $('#pause').hidden = true; };
    this.saver=localStorage.getItem('film-save')==='1';
    const saver=$('#filmsave'), paint=()=>{
      saver.setAttribute('aria-pressed',String(this.saver));
      saver.textContent='Data saver '+(this.saver?'on':'off');
      saver.title='360p where available, fewer previews. YouTube chooses quality automatically.';
    };
    paint();
    saver.onclick=()=>{
      this.saver=!this.saver;paint();localStorage.setItem('film-save',this.saver?'1':'0');
      if(hosted(this.cur)?.low)this.restart();
      if(this.tab.open&&!this.tab.now)this.tab.draw();
    };
    $('#filmretry').onclick=()=>{
      if(!this.tap||!this.ready)return this.restart();
      this.tap=false;this.tapped=true;this.stuck=0;this.player.playVideo();
    };
    $('#filmother').onclick=()=>this.tab.alternatives(this.cur,this.failedTitle||this.title||(this.picked?.id===this.cur?this.picked.title:''));
  }
  restart(){
    if(!this.g?.screen||!this.g.id||this.off)return;
    this.attempt=0;
    this.load(this.g.id,spotOf(this.g,this.serverTime));
  }
  async replaceUpload(){
    const original=this.cur,revision=this.revision,ticket=this.ticket,reason=this.trouble;
    this.checked=true;
    this.trouble='Looking for another upload…';
    const match=await this.tab.replacement(original);
    if(this.off||this.ticket!==ticket||this.g?.id!==original||!this.g.screen||this.g.rev!==revision)return;
    if(!match){this.trouble=reason;return}
    this.version=match.id;
    this.tab.x.tell('Trying another upload by the same creator');
    this.restart();
  }
  fail(code){
    if(this.trouble||this.off||!this.g?.screen||this.cur!==this.g.id)return;
    this.tab.availability(this.version||this.cur,code);
    const match=library.find(v=>v.youtubeId===this.cur);
    this.failedTitle=this.title||this.failedTitle;
    this.ticket={};
    if(match&&!this.backup){this.backup=true;return this.playFile(match,this.ticket)}
    this.resetPlayer();
    const why={2:'Invalid video link',100:'Video removed or private',101:'Creator disabled embedding',150:'Creator disabled embedding',153:'YouTube could not verify this site'};
    if(!why[code]&&this.attempt<2){
      this.retryAt=performance.now()+1500*++this.attempt;
      this.trouble='Retrying playback';
    }else this.trouble=why[code]||(hosted(this.cur)?'File expired or unsupported':'Player unavailable. Check Chrome or network settings.');
    if(!this.retryAt&&!this.checked&&!hosted(this.cur)&&code!==153&&code!==2&&code!=='api')this.replaceUpload();
  }
  health(x){
    const g=this.g, active=g.screen&&g.id, boss=this.boss(x), state=$('#filmstate');
    const ok=!!(active&&this.ready&&!this.trouble&&!this.tap&&!this.waitAt&&this.started);
    if(active&&this.report!==ok){
      this.report=ok;this.say(x,{a:'loaded',v:g.id,rev:g.rev,ok});
    }
    const label=!active?'':this.tap?'Playback blocked':this.retryAt?'Retrying '+this.attempt+'/2':this.trouble|| (this.waitAt?'Buffering':this.done?'Finished':ok?(g.on?(this.version?'Playing alternate':'Playing'):'Paused'):'Loading');
    if(state.textContent!==label)state.textContent=label;
    state.dataset.kind=ok?'ok':this.trouble&&!this.retryAt?'bad':'wait';
    const count=$('#filmcount'), text=active&&boss?(g.loaded||0)+'/'+(g.audience||x.people.size)+' loaded':'';
    if(count.textContent!==text)count.textContent=text;
    const retry=$('#filmretry');
    retry.hidden=!active||!(this.tap||this.trouble);
    retry.textContent=this.tap?'Tap to play':'Retry now';
    $('#filmother').hidden=!active||!this.holds(x.mine)||!(this.trouble||this.waitAt);
  }
  take(m) { this.g = m; }
  youtube() { return youtube(); }
  holds(id) { return this.g?.boss === id || !!this.g?.tabs?.includes(id); }
  mySeat(x) { return this.g?.seats.find((s) => s[0] === x.mine)?.[1] ?? -1; }
  boss(x) { return this.g?.boss === x.mine; }
  say(x, m) { x.send({ t: 'film', ...m }); }
  enter(x) {
    this.inside = true; const s = this.show; this.hid = s.parts.filter((o) => o.visible); for (const o of this.hid) o.visible = false; swapWorld(this.map.world); s.scene.add(this.map.group); this.map.group.traverse((o) => { o.userData.keep = true; }); this.body = x.body; this.home = { ...x.body.p }; this.place(x, this.mySeat(x)); if (this.seat < 0) { x.body.put({ x: 0, y: R + .05, z: FRONT - 1.6 }); x.look(0, 1); } x.recenter(); $('#filmbox').hidden = false; $('#film').hidden = false; $('#filmvol').value = this.vol; this.seatMap(x); s.camera = (dt, c) => { if (!this.big) { const p = this.body?.p; if (p && p.z > FRONT - 1.3) { c.position.y = Math.min(HALL.top - .6, c.position.y + .7); c.updateMatrixWorld(); } return false; } const t = Math.tan(c.fov * Math.PI / 360), side = innerWidth > 900 ? 236 : 0, d = Math.max(SCREEN.h / 2 / t / (side ? .8 : .7), SCREEN.w / 2 / t / c.aspect / (.96 - side / innerWidth)), x = side * d * t / innerHeight; c.position.set(x, SCREEN.y, SCREEN.z + d); c.lookAt(x, SCREEN.y, SCREEN.z); return true; };
  }
  leave() { this.off = true; this.tab.free(); clearTimeout(this.timeout); this.map.face.onBeforeRender = () => {}; try { this.player?.destroy(); } catch {} this.player = null; $('#film').hidden = true; $('#film').innerHTML = '<div id="filmslot"></div>'; $('#filmbox').hidden = true; delete this.show.camera; this.show.hold = false; for (const b of this.held || []) b.court = null; if (this.inside) { this.inside = false; swapWorld(null); for (const o of this.hid) o.visible = true; this.map.group.removeFromParent(); this.body?.put({ x: this.home.x, y: this.home.y + .2, z: this.home.z }); } }
  place(x, n) { const was = this.seat; this.seat = n; const b = x.body; if (n >= 0) { const s = seatAt(n); b.put({ x: s.x, y: s.y + .86, z: s.z - .02 }); b.yaw = Math.PI; x.look(0, 1); x.recenter(); this.sat = x.now; this.free = false; x.play('poof', .25); } else if (was >= 0) { const s = seatAt(was), z = s.z - .86; b.put({ x: s.x, y: slope(z) + R + .05, z }); this.show.hold = false; } }
  toggle(x) { if (!this.inside || !x.body) return; if (this.seat >= 0) return this.say(x, { a: 'stand' }); const p = x.body.p, taken = new Set(this.g.seats.map((s) => s[1])); let best = 2.4, n = -1; for (let i = 0; i < SEATS; i++) { if (taken.has(i)) continue; const s = seatAt(i), d = Math.hypot(s.x - p.x, s.z - p.z); if (d < best) { best = d; n = i; } } if (n < 0) x.tell('Walk to an empty seat, or pick one on the seat map'); else this.say(x, { a: 'sit', n }); }
  cast(c) {
    const el = $('#film').firstElementChild, show = this.inside && this.cur && !this.trouble && this.ready; if (!el) return; if (!show || c.position.z < SCREEN.z + .3) { el.style.visibility = 'hidden'; return; } const q0 = $('#game'), w = q0.clientWidth, h = q0.clientHeight, PX = w < 1000 ? 640 : 1280, PY = PX * 9 / 16, s = SCREEN.w / PX, m = this.mx ||= new THREE.Matrix4(); m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply((this.mo ||= new THREE.Matrix4()).set(s, 0, 0, -SCREEN.w / 2, 0, -s, 0, SCREEN.y + SCREEN.h / 2, 0, 0, 1, SCREEN.z + .03, 0, 0, 0, 1)); const e = m.elements, W = (x, y) => e[3] * x + e[7] * y + e[15]; if ([[0, 0], [PX, 0], [0, PY], [PX, PY]].some(([x, y]) => W(x, y) < .15)) { el.style.visibility = 'hidden'; return; }
    const o = [0, 1, 3].map((k) => { const i = k * 4, q = e[i + 3]; return [(e[i] + q) * w / 2, (q - e[i + 1]) * h / 2, 0, q]; }); if (this.wide !== PX) { this.wide = PX; el.style.width = PX + 'px'; el.style.height = PY + 'px'; this.player.setSize?.(PX, PY); } el.style.visibility = 'visible'; el.style.pointerEvents = this.big && !document.pointerLockElement ? 'auto' : 'none'; el.style.transform = `matrix3d(${[...o[0], ...o[1], 0, 0, 1, 0, ...o[2]].map((v) => v.toFixed(8)).join()})`;
  }
  resetPlayer() {
    this.ticket=null;this.retryAt=this.waitAt=0;this.started=this.tap=this.tapped=false;
    clearTimeout(this.timeout);
    try { this.player?.destroy(); } catch {}
    this.player = null;
    this.loud = null;
    this.wide = this.len = this.stuck = this.seekT = 0;
    this.ready = this.done = this.silent = false;
    this.rate = 1;
    this.title = this.trouble = '';
    $('#film').innerHTML = '<div id="filmslot"></div>';
  }
  playFile(item, ticket) {
    this.resetPlayer();
    this.ticket=ticket;
    const v = document.createElement('video');
    v.playsInline = true;
    v.preload = this.saver?'metadata':'auto';
    v.volume = this.vol / 100;
    v.style.objectFit = 'contain';
    v.setAttribute('aria-label',item.title);
    const current = () => !this.off && this.ticket === ticket;
    this.title = item.title;
    v.onloadedmetadata = () => {
      if (!current()) return;
      clearTimeout(this.timeout);
      this.ready = true;
      this.len = v.duration;
      v.currentTime = Math.min(v.duration, spotOf(this.g, this.serverTime));
    };
    v.onerror = () => { if(current())this.fail(); };
    this.timeout=setTimeout(()=>{if(current()&&!this.ready)this.fail()},12000);
    this.player = {
      getPlayerState: () => v.ended ? 0 : v.paused ? 2 : v.readyState < 3 ? 3 : 1,
      getCurrentTime: () => v.currentTime, getDuration: () => v.duration,
      getVideoData: () => ({title:item.title}),
      playVideo: () => v.play().catch(e => {
        if (current() && e.name === 'NotAllowedError' && !v.muted) {
          this.silent = v.muted = true;
          v.play().catch(()=>{if(current())this.tap=true});
        }
      }),
      pauseVideo: () => v.pause(), seekTo: t => { v.currentTime = Math.min(v.duration,Math.max(0,t)); },
      setPlaybackRate: r => { v.playbackRate = r; },
      setVolume: n => { v.volume = n/100; }, isMuted: () => v.muted,
      mute: () => { v.muted = true; }, unMute: () => { v.muted = false; },
      destroy: () => { v.onloadedmetadata = v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); }
    };
    $('#film').replaceChildren(v);
    v.src = this.saver&&item.low||item.file;
  }
  async load(id, from) {
    this.resetPlayer();
    this.cur = id;
    const ticket = this.ticket = {};
    const item = hosted(id);
    if (item) return this.playFile(item,ticket);
    const current = () => !this.off && this.ticket === ticket && this.g?.id === id;
    const fallback = e => { if(current())this.fail(e?.data); };
    const YT = await youtube();
    if (!current()) return;
    if (!YT) return fallback({data:'api'});
    this.timeout = setTimeout(fallback,10000);
    try {
      this.player = new YT.Player('filmslot', {
        width:1280, height:720, videoId:this.version||id, host:embedHost(this.attempt),
        playerVars:{autoplay:1,controls:0,disablekb:1,fs:0,playsinline:1,rel:0,start:Math.floor(from),origin:location.origin},
        events:{
          onReady: e => {
            if (!current()) return;
            clearTimeout(this.timeout);
            this.ready = true;
            e.target.setVolume(this.vol);
          },
          onAutoplayBlocked:()=>{if(current()&&this.g.on){if(this.tapped)this.fail();else this.tap=true}},
          onError:fallback
        }
      });
    } catch { fallback(); }
  }
  sync(x) {
    const f = this.g, p = this.player; this.serverTime = x.now; if (!f.screen) { if (this.cur) { this.resetPlayer(); this.cur = ''; } return; } if (!f.id) return; const want = spotOf(f, x.now); if(f.id!==this.cur||f.rev!==this.revision){
      this.version='';this.checked=false;this.revision=f.rev;this.report=false;this.failedTitle='';this.backup=false;this.noted='';return this.restart();
    }
    if(this.retryAt&&performance.now()>=this.retryAt)return this.load(f.id,want);
     if (!this.ready || this.trouble) return; const loud = this.tab.now ? 0 : this.vol; if (this.loud !== loud) { this.loud = loud; p.setVolume(loud); } const st = p.getPlayerState(), at = p.getCurrentTime() || 0, len = p.getDuration() || 0, d = at - want, now = performance.now(), data = p.getVideoData?.() || {}; this.len = len; this.title = data.title || ''; if (this.title && (data.video_id === (this.version||f.id) || hosted(f.id)) && this.noted !== f.id) { this.noted = f.id; this.tab.seen({ id: this.version||f.id, title: this.title, by: data.author || '', len: data.isLive ? 0 : Math.round(len), live: !!data.isLive }); } if (data.video_id && data.video_id !== (this.version||f.id)) return; const rate = (r) => { if (this.rate !== r) { this.rate = r; p.setPlaybackRate(r); } };
    if(st===1){if(!this.started&&data.video_id)this.tab.availability(data.video_id,0);if(this.waitAt)this.seekT=0;this.tap=false;this.started=true;this.waitAt=0}
    if(!f.on||x.now<f.at){this.waitAt=0;this.tap=false}
    if (len && !data.isLive && want >= len - .4) { this.waitAt=0; if (st === 1) p.pauseVideo(); this.done = true; return; } this.done = false;
    if (!f.on || x.now < f.at) { if (st === 1 || st === 3) p.pauseVideo(); rate(1); if (!data.isLive && Math.abs(d) > .4 && now > this.seekT) { this.seekT = now + 1500; p.seekTo(want, true); } return; }
    if(this.tap)return;
    if(st===3){
      this.waitAt ||= now;
      if(now-this.waitAt>12000)this.fail();
      return;
    }
    if (st !== 1) { if(this.stuck>13){if(this.tapped)this.fail();else this.tap=true;return} p.playVideo(); if (++this.stuck > 7 && !this.silent) { this.silent = true; p.mute(); p.playVideo(); } return; } if (st !== 1) return; this.stuck = 0; if (data.isLive) return; if (Math.abs(d) > 1.1) { if (now > this.seekT) { this.seekT = now + 2600; rate(1); p.seekTo(want + (this.lag || .15), true); } } else if (Math.abs(d) > .22) rate(d > 0 ? .75 : 1.25); else if (Math.abs(d) < .09) rate(1); this.drift = d;
  }
  seatMap(x) { const box = $('#filmseats'); if (!box.childElementCount) { for (let i = 0; i < SEATS; i++) { const b = document.createElement('button'); b.dataset.n = i; if (i % COLS === COLS / 2) b.className = 'aisle'; box.append(b); } } box.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); const n = Number(b.dataset.n), who = this.g.seats.find((s) => s[1] === n)?.[0] || 0, own = x.people.get(x.mine)?.owner; if (own && this.pick) { this.say(x, { a: 'move', id: this.pick, n }); this.pick = 0; } else if (own && who && who !== x.mine) this.pick = who; else if (!who) this.say(x, { a: 'sit', n }); this.sig = ''; }; $('#filmfolk').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); const id = Number(b.dataset.id); this.pick = this.pick === id ? 0 : id; this.sig = ''; }; }
  open(x, text) {
    const t = String(text || '').trim();
    if (!this.g.screen) { x.tell('Turn the big screen on first'); return true; }
    if (/^https:\/\//i.test(t) && /\.(mp4|webm)(?:[?#]|$)/i.test(t)) {
      if (this.importing) { x.tell('Still importing the last video'); return true; } if (t.length > 600) { x.tell('That link is too long'); return true; }
      this.importing = { was: this.g.id, until: performance.now() + 70000 };
      this.say(x, { a: 'import', url: t });
      x.tell('Importing your video. It starts by itself when it is ready');
      return true;
    }
    const v = videoOf(t); if (!v) return false; this.say(x, { a: 'pick', v: v.id, pos: v.from }); return true;
  }
  failed(text) { this.importing = null; this.tab.warn(text === 'Import failed. Check the URL, enabled host and file size.' ? 'That video could not be imported. It has to be on one of your own sites, end in .mp4 or .webm, and be 96 MB or less.' : text); }
  send(x) { const box = $('#filmlink'); if (!this.open(x, box.value)) return x.tell('Paste a YouTube, MP4 or WebM link, or open the tablet'); box.value = ''; box.blur(); }
  volume(v) { this.vol = clamp(Number(v) || 0, 0, 100); localStorage.setItem('bb-film', this.vol); if (this.ready) { this.loud = null; if (this.vol && this.player.isMuted()) { this.player.unMute(); this.silent = false; } } }
  panel(x) {
    const g = this.g, own = !!x.people.get(x.mine)?.owner, boss = this.boss(x), hide = (q, v) => { const e = $(q); if (e.hidden !== v) e.hidden = v; }, set = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; }, name = (id) => id === x.mine ? 'You' : x.people.get(id)?.name || 'Nobody', want = spotOf(g, x.now), now = this.len ? Math.min(want, this.len) : want; set('#filmboss', boss ? 'You have the remote' : `${name(g.boss)} has the remote`); hide('#filmpick', !boss || !g.screen); const has = this.holds(x.mine); hide('#filmtab', !has); if (!has && this.tab.open) { this.tab.show(false); x.tell('Your tablet was turned off'); } if (has && !this.had && !boss) { x.say('You got a tablet!'); x.tell('Press Q to open your tablet'); } this.had = has; const run = own || boss, pal = this.pick && this.holds(this.pick); hide('#filmtabs', !run); set('#filmall', g.every || [...x.people.keys()].every((id) => this.holds(id)) ? 'All tablets off' : 'Tablets for everyone'); hide('#filmone', !this.pick || this.pick === g.boss); set('#filmone', pal ? `Take ${name(this.pick)}'s tablet` : `Give ${name(this.pick)} a tablet`); set('#filmscreen', g.screen ? 'Big screen: on' : 'Big screen: off'); $('#filmscreen').setAttribute('aria-pressed', String(g.screen)); if (this.tab.open && this.sawScreen !== g.screen && !this.tab.now) this.tab.draw(); this.sawScreen = g.screen; if (this.importing && (g.id !== this.importing.was || performance.now() > this.importing.until)) { this.importing = null; if (this.tab.open) this.tab.draw(); } hide('#filmkeys', !boss || !g.id || !g.screen); hide('#filmtake', !own || boss); hide('#filmgive', !own || !boss && !this.pick); set('#filmgive', this.pick ? `Give ${name(this.pick)} the remote` : 'Give it back'); hide('#filmclose', !(own || boss)); hide('#filmfolk', !run); set('#filmplay', g.on ? 'Pause' : 'Play'); set('#filmname', !g.screen ? 'The big screen is off' : this.importing ? 'Importing your video...' : this.trouble ? 'Try another video or the Library' : (g.id ? this.title || 'Loading the video' : boss ? 'Choose a library video or paste a YouTube link' : 'Waiting for a video')); set('#filmtime', g.id && g.screen ? `${clock(now)}${this.len ? ' / ' + clock(this.len) : ''}` : ''); hide('#filmbar', !g.id || !g.screen); const bar = $('#filmbar'); bar.disabled = !boss; bar.max = this.len || 1; if (!this.drag) bar.value = now; hide('#filmsound', !this.silent); set('#filmsit', this.seat >= 0 ? 'Stand up (E)' : 'Sit down (E)'); set('#filmbig', this.big ? 'Small view' : 'Big view'); $('#filmbox').classList.toggle('mini', this.big); set('#filmtip', this.pick ? own ? `Pick a seat or a tablet for ${name(this.pick)}` : `Give or take a tablet for ${name(this.pick)}` : own ? 'Click someone, then a seat, to move them' : 'Click an empty seat to sit there');
    const sig = JSON.stringify([g.seats, g.tabs, g.boss, this.pick, [...x.people.values()].map((p) => [p.id, p.name, p.color])]); if (sig === this.sig) return; this.sig = sig; const by = new Map(g.seats.map(([id, n]) => [n, id])); if (this.pick && !x.people.has(this.pick)) this.pick = 0; for (const b of $('#filmseats').children) { const id = by.get(Number(b.dataset.n)), p = id && x.people.get(id); b.style.background = p ? '#' + (p.color & 0xffffff).toString(16).padStart(6, '0') : ''; b.classList.toggle('me', id === x.mine); b.classList.toggle('on', !!id && id === this.pick); const s = seatAt(Number(b.dataset.n)), t = `Row ${s.row + 1} seat ${s.col + 1}${p ? ', ' + p.name : ''}`; b.title = t; b.setAttribute('aria-label', t); } if (run) { const box = $('#filmfolk'); box.textContent = ''; for (const p of x.people.values()) { const b = document.createElement('button'); b.className = 'key small'; b.dataset.id = p.id; b.textContent = p.id === x.mine ? 'You' : p.name; b.classList.toggle('tabbed', this.holds(p.id)); if (this.holds(p.id)) b.title = 'Has a tablet'; b.setAttribute('aria-pressed', String(p.id === this.pick)); box.append(b); } }
  }
  update(s, dt, x) {
    x.white(Math.max(0, 1 - Math.abs(s - .5) / .45)); if (s < .5 || !x.body || !this.g) return; if (!this.inside) { this.enter(x); x.tell('Press Esc to free your mouse and use the seat map'); } const n = this.mySeat(x), b = x.body; if (n !== this.seat) this.place(x, n); this.show.hold = this.seat >= 0;
    if (this.seat >= 0) { const q = seatAt(this.seat), a = x.axes(), go = Math.abs(a.f) + Math.abs(a.r) > .3 || a.jump; b.p.x = q.x; b.p.y = q.y + .86; b.p.z = q.z - .02; b.v.x = b.v.y = b.v.z = 0; b.yaw = Math.PI; b.mode = 'ground'; b.juke = b.slide = b.beat = null; if (!go) this.free = true; else if (this.free && x.now - this.sat > 500) { this.free = false; this.say(x, { a: 'stand' }); } }
    this.held = []; this.tab.x = x; const seats = new Map(this.g.seats); for (const o of x.people.values()) { const e = o.bandit, q = o.id === x.mine ? b : o.s; if (!e || !q) continue; this.held.push(e); const n = seats.get(o.id), at = n === undefined ? null : seatAt(n); e.court = at && Math.hypot(q.p.x - at.x, q.p.z - at.z) < .5 ? { kind: 'seat', k: 0 } : null; if (e.court) e.root.rotation.set(0, Math.PI, 0); if (this.holds(o.id)) { const calm = !!e.court || Math.hypot(q.v.x, q.v.z) < .25 && q.mode === 'ground' && !q.emote; if (calm) e.court = { kind: e.court ? 'seat' : 'tab', k: 0, tab: true }; this.tab.hold(o.id, e.root, e.root.rotation.y, calm && e.root.visible, e.rig); } } this.tab.sweep();
    this.map.card.visible = !(this.cur && this.ready && !this.trouble); this.dim += ((this.g.on && this.g.id && this.g.screen && !this.done ? 1 : 0) - this.dim) * Math.min(1, dt * 1.3); this.show.dark = this.dim * .5; this.map.lights(this.dim); this.tickT = (this.tickT || 0) - dt; if (this.tickT <= 0) { this.tickT = .3; try { this.sync(x); } catch {} this.health(x); this.panel(x); }
  }
}
