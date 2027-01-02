import * as THREE from '../../lib/three.module.js';
import { library, hosted, imported, videoOf, embedHost } from './film.js';

const $ = (q) => document.querySelector(q), OWN = ['library', 'recent', 'saved'], DAY = 23 * 36e5, okChan = (c) => /^UC[\w-]{22}$/.test(c || '') ? c : '', good = (id) => /^[\w-]{11}$/.test(id) || !!hosted(id), short = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n), time = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(Math.floor(s % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; };
const WHY = { key: 'YouTube search is not set up yet. You can still paste a link at the top, or use Recent and Saved.', limit: 'The searches for today are used up. Recent, Saved and links still work.', down: 'YouTube did not answer. Please try again.', words: 'Please search for something else.', wait: 'One moment, then try again.', gone: 'This channel could not be opened.', slow: 'You searched a lot. Wait a few minutes, or scroll the tabs.' };
export class Tablet {
  constructor(film) {
    this.hiddenVideos=new Map();
    this.videoChecks=new Map();
    this.badThumbs=new Map();
    this.batch=new Map();
    this.thumbObserver=new MutationObserver(records=>{
      const changed=new Set();
      for(const r of records){
        const card=r.target.closest?.('.tape');
        if(card?.checkPreview)changed.add(card);
      }
      for(const card of changed)card.checkPreview();
    });
    try{
      const cached=JSON.parse(localStorage.getItem('film-hidden-v1')||'[]');
      for(const [id,until] of cached.slice(-300)){
        if(/^[-_a-zA-Z0-9]{11}$/.test(id)&&Number.isFinite(until)&&until>Date.now())this.hiddenVideos.set(id,until);
      }
    }catch{}
    this.film = film; this.all = new Map(); this.open = this.wide = this.real = false; this.tab = 'videos'; this.q = ''; this.got = new Map(); this.n = 0; let s = null; try { s = JSON.parse(localStorage.getItem('bb-tapes')); } catch {} const ok = (l) => (Array.isArray(l) ? l : []).filter((v) => v && good(v.id) && (!imported(v.id) || Date.now() - v.at < DAY)).map((v) => ({ at: Number(v.at) || 0, id: v.id, title: String(v.title || '').slice(0, 120), by: String(v.by || '').slice(0, 60), len: Number(v.len) || 0, live: !!v.live, ch: okChan(v.ch) })); this.recent = ok(s?.recent).slice(0, 40); this.saved = ok(s?.saved).slice(0, 100);
    for(const b of document.querySelectorAll('.tabfull'))b.onclick=()=>{b.blur();this.fill(!this.wide);if(this.now)$('#tabview').focus({preventScroll:true})};
    document.onfullscreenchange=()=>{if(this.wide&&this.real&&!document.fullscreenElement)this.fill(false)};
    $('#tabother').onclick=()=>this.alternatives(this.now.id,this.now.title);
    $('#tabretry').onclick=()=>{
      if(this.tap){this.tap=false;$('#tabretry').hidden=true;this.label();this.yt?.playVideo();return}
      this.end();this.watch(this.now,this.row,this.tall);
    };
    const grid=$('#tabgrid');
    let lastY=0;
    grid.onscroll=()=>{
      const down=grid.scrollTop>lastY;
      lastY=grid.scrollTop;
      if(down && lastY>0 && grid.scrollHeight-lastY-grid.clientHeight<180 && !this.got.get(this.key())?.moreError)this.more();
    };
    $('#tabtabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; this.chan = null; this.tab = b.dataset.tab; this.msg = ''; this.load(); }; $('#tabgrid').onclick = (e) => { const b = e.target.closest('button'), id = b?.closest('[data-id]')?.dataset.id, v = id && this.list().find((q) => q.id === id); if (!v) return; if (b.classList.contains('chan')) this.visit(v.ch, v.by); else if (b.classList.contains('star')) { this.star(v); this.draw(); } else this.play(v); }; $('#tabform').onsubmit = (e) => { e.preventDefault(); this.search(); }; $('#tabclose').onclick = () => this.show(false); $('#tabback').onclick = () => this.stop(); $('#chanback').onclick = () => { this.chan = null; this.msg = ''; this.load(); }; $('#chanmore').onclick = () => this.more(); $('#tabsee').onclick = () => { const v = this.now; if (v?.ch) { this.stop(); this.visit(v.ch, v.by); } }; $('#chankinds').onclick = (e) => { const b = e.target.closest('[data-kind]'); if (b && this.chan) { this.chan.kind = b.dataset.kind; this.draw(); } }; $('#tabprev').onclick = () => this.skip(-1); $('#tabnext').onclick = () => this.skip(1); $('#tabstar').onclick = (e) => { e.currentTarget.blur(); if (this.now) { this.star(this.now); this.label(); } }; $('#tabcast').onclick = () => { const v = this.now; if (v) { this.stop(); this.cast(v); } }; $('#tabwhere').onclick = (e) => { e.currentTarget.blur(); this.own = !this.own; this.draw(); };
    $('#shortplay').onclick=()=>{
      if(!this.yt||!this.up)return;
      if(this.yt.getPlayerState()===1)this.yt.pauseVideo();
      else this.yt.playVideo();
    };
    $('#shortsound').onclick=()=>{
      if(!this.yt||!this.up)return;
      this.shortMuted=!this.yt.isMuted();
      if(this.shortMuted)this.yt.mute();
      else{
        this.yt.unMute();
        if(!this.yt.getVolume())this.yt.setVolume(this.film.vol||60);
      }
      this.shortControls();
    };
    $('#tabview').onwheel=e=>{
      if(!this.now||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
      const side=$('#tabside');
      if(side.contains(e.target)&&side.scrollHeight>side.clientHeight+1)return;
      e.preventDefault();
      const now=performance.now(),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
      if(!this.wheelAt||now-this.wheelAt>160){
        this.wheelTravel=0;
        this.wheelUsed=false;
      }
      this.wheelAt=now;
      this.wheelTravel+=delta;
      if(this.wheelUsed||Math.abs(this.wheelTravel)<32)return;
      this.wheelUsed=true;
      this.skip(Math.sign(this.wheelTravel));
    };
    let y = null; $('#tabview').ontouchstart = (e) => { y = e.touches[0].clientY; }; $('#tabview').ontouchend = (e) => { const d = y === null ? 0 : e.changedTouches[0].clientY - y; y = null; if (Math.abs(d) > 50) this.skip(d < 0 ? 1 : -1); };
  }
  keep() { try { localStorage.setItem('bb-tapes', JSON.stringify({ recent: this.recent, saved: this.saved })); } catch {} }
  star(v) { const i = this.saved.findIndex((q) => q.id === v.id); if (i >= 0) this.saved.splice(i, 1); else this.saved.unshift({ id: v.id, title: v.title, by: v.by, len: v.len, live: v.live, ch: v.ch || '', at: Date.now() }); this.saved.length = Math.min(100, this.saved.length); this.keep(); }
  seen(v) { const had = this.recent.find((q) => q.id === v.id); this.recent = [{ ...v, at: imported(v.id) && had?.at || Date.now() }, ...this.recent.filter((q) => q.id !== v.id)].slice(0, 40); this.keep(); if (this.open && this.tab === 'recent') this.draw(); }
  show(on, x = this.x) { if (on && !this.film.holds(x.mine)) { x.tell('You do not have a tablet yet'); return; } this.x = x; if (this.open === on) return; this.open = on; $('#tablet').hidden = !on; if (on) { document.exitPointerLock?.(); this.load(); $('#tabsearch').focus({ preventScroll: true }); } else { this.fill(false); this.stop(); this.msg = ''; this.clear(); document.activeElement?.blur(); } }
  fill(on) {
    if (this.wide === on || on && !this.open) return;
    this.wide = on; $('#tablet').classList.toggle('wide', on);
    for (const b of document.querySelectorAll('.tabfull')) { b.textContent = on ? 'Exit full screen' : 'Full screen'; b.setAttribute('aria-pressed', String(on)); }
    if (!on) { if (this.real && document.fullscreenElement) document.exitFullscreen().catch(() => {}); this.real = false; return; }
    if (document.fullscreenElement) return;
    document.documentElement.requestFullscreen?.()?.then(() => { if (this.wide) this.real = true; else document.exitFullscreen().catch(() => {}); }).catch(() => {});
  }
  mine() { return !this.film.boss(this.x) || !this.film.g.screen || !!this.own; }
  checked(id,state,ms=900000){
    this.videoChecks.set(id,{state,until:performance.now()+ms});
  }
  refreshGrid(){
    if(!this.open||this.off||this.now)return;
    const grid=$('#tabgrid'),y=grid.scrollTop;
    this.draw();
    grid.scrollTop=y;
  }
  prepare(videos){
    if(!this.open||this.off||!videos.length)return;
    if(this.playerCheck==='failed'&&performance.now()>this.playerRetry)this.playerCheck=null;
    if(!this.playerCheck){
      this.playerCheck='checking';
      this.film.youtube().then(yt=>{
        this.playerCheck=yt?.Player?'ok':'failed';
        this.playerRetry=performance.now()+30000;
        this.refreshGrid();
      });
    }
    const ids=[...new Set(videos.map(v=>v.id))].filter(id=>{
      const check=this.videoChecks.get(id);
      return !(check?.until>performance.now());
    });
    for(let i=0;i<ids.length;i+=50){
      const part=ids.slice(i,i+50),n=++this.n;
      for(const id of part)this.checked(id,'checking',15000);
      const timer=setTimeout(()=>this.batch.get(n)?.({err:'down'}),12000);
      this.batch.set(n,m=>{
        clearTimeout(timer);
        this.batch.delete(n);
        const allowed=Array.isArray(m.allowed)?new Set(m.allowed):null;
        for(const id of part){
          if(this.videoChecks.get(id)?.state!=='checking')continue;
          if(!allowed)this.checked(id,'failed',30000);
          else this.checked(id,allowed.has(id)?'ok':'blocked');
        }
        this.refreshGrid();
      });
      this.film.say(this.x,{a:'find',k:'check',ids:part.join(','),n});
    }
  }
  previewError(id){
    return (this.badThumbs.get(id)||0)>performance.now();
  }
  retryNotice(message){
    const note=$('#tabnote');
    note.hidden=false;note.textContent=message+' ';
    const retry=document.createElement('button');
    retry.className='key small';retry.type='button';retry.textContent='Try again';
    retry.onclick=()=>{
      if(this.playerCheck==='failed')this.playerCheck=null;
      for(const [id,v] of this.videoChecks)if(v.state==='failed')this.videoChecks.delete(id);
      this.badThumbs.clear();this.load();
    };
    note.append(retry);
  }
  inspectSoon(check){
    (this.previews ||= []).push(check);
    if(this.previewFrame)return;
    const run=()=>{
      const start=performance.now();
      let count=0;
      while(this.previews.length&&count++<4&&performance.now()-start<2)this.previews.shift()();
      this.previewFrame=this.previews.length?requestAnimationFrame(run):0;
    };
    this.previewFrame=requestAnimationFrame(run);
  }
  blockedArt(img){
    if(!this.sample){
      const canvas=document.createElement('canvas');
      canvas.width=64;canvas.height=36;
      this.sample=canvas.getContext('2d',{willReadFrequently:true});
    }
    const ctx=this.sample;
    if(!ctx)return false;
    try{
      ctx.clearRect(0,0,64,36);
      ctx.drawImage(img,0,0,64,36);
      return this.blockedSymbol(ctx.getImageData(0,0,64,36).data);
    }catch{
      this.sample=null;
      return false;
    }
  }
  previewFeatures(rgba){
    let ring=0,sections=0,left=0,right=0,other=0,outside=0,neutral=0;
    for(let i=0;i<2304;i++){
      const x=(i%64)-31.5,y=(i>>6)-17.5,r2=x*x+y*y;
      const r=rgba[i*4],g=rgba[i*4+1],b=rgba[i*4+2];
      if(r2>110&&Math.max(r,g,b)-Math.min(r,g,b)<64&&Math.max(r,g,b)<205)neutral++;
      if(Math.min(g,b)-r<32||Math.max(g,b)<110||Math.abs(g-b)>77)continue;
      if(r2>110){outside++;continue}
      if(r2>=20){
        ring++;
        sections|=1<<((x>0?1:0)|(y>0?2:0)|(Math.abs(x)>Math.abs(y)?4:0));
      }else if(Math.abs(x+y)<=2){if(x<0)left++;else right++}
      else other++;
    }
    let arcs=0;
    for(;sections;sections&=sections-1)arcs++;
    return [neutral/1960,Math.min(1,outside/90),Math.min(1,ring/35),arcs/8,
      Math.min(1,left/4),Math.min(1,right/4),Math.min(1,other/15)];
  }
  blockedSymbol(rgba){
    const [gray,spill,ring,arcs,left,right,fill]=this.previewFeatures(rgba);
    const logOdds=-12.92130+4.53296*gray-3.02559*spill+3.04124*ring+
      2.41593*arcs+2.49684*left+2.59760*right-5.91261*fill;
    return logOdds>-.8;
  }
  preview(card,img,id){
    const grid=$('#tabgrid'), small=this.film.saver;
    const src='https://i.ytimg.com/vi/'+id+'/'+(small?'default':'mqdefault')+'.jpg';
    const button=img.parentElement, count=card.childElementCount, parts=button.childElementCount;
    const active=()=>card.parentElement===grid&&this.open&&!this.off;
    const reject=()=>{
      if(!active())return;
      this.badThumbs.set(id,performance.now()+120000);
      if(this.badThumbs.size>500)this.badThumbs.delete(this.badThumbs.keys().next().value);
      card.remove();
      if(!grid.childElementCount)this.retryNotice('No usable previews here.');
    };
    const intact=()=>img.parentElement===button&&button.parentElement===card&&
      img.src===src&&!img.srcset&&!img.hidden&&!button.hidden&&button.childElementCount===parts&&
      card.childElementCount===count&&!card.querySelector('iframe,object,embed');
    card.checkPreview=()=>{
      if(!active())return;
      if(!intact())return reject();
      if(!card.inert){
        const style=getComputedStyle(img);
        if(style.display==='none'||style.visibility==='hidden'||style.opacity==='0'||
           style.backgroundImage!=='none'||style.content.startsWith('url('))reject();
      }
    };
    card.inert=true;
    card.classList.add('checking-preview');
    img.crossOrigin='anonymous';img.loading='lazy';img.decoding='async';img.alt='';img.referrerPolicy='no-referrer';
    img.onerror=reject;
    img.onload=async()=>{
      if(!active())return;
      if(!intact()||img.naturalWidth!==(small?120:320)||img.naturalHeight!==(small?90:180))return reject();
      try{await img.decode()}catch{return reject()}
      if(!active())return;
      this.inspectSoon(()=>{
        if(!active())return;
        if(!intact()||this.blockedArt(img))return reject();
        card.inert=false;
        card.classList.remove('checking-preview');
      });
    };
    img.src=src;
  }
  blocked(id){
    return (this.hiddenVideos.get(id)||0)>Date.now();
  }
  availability(id,code){
    if(!/^[-_a-zA-Z0-9]{11}$/.test(id))return;
    if(code===0){
      this.checked(id,'ok');
      this.badThumbs.delete(id);
      if(!this.hiddenVideos.delete(id))return;
    }else{
      if(![100,101,150].includes(code))return;
      this.hiddenVideos.delete(id);
      this.hiddenVideos.set(id,Date.now()+86400000);
      if(this.hiddenVideos.size>300)this.hiddenVideos.delete(this.hiddenVideos.keys().next().value);
    }
    try{localStorage.setItem('film-hidden-v1',JSON.stringify([...this.hiddenVideos]))}catch{}
    if(this.open&&!this.now){
      const grid=$('#tabgrid'),y=grid.scrollTop;
      this.draw();grid.scrollTop=y;
    }
  }
  replacement(id,retry=true){
    if(!this.x||!/^[-_a-zA-Z0-9]{11}$/.test(id))return Promise.resolve(null);
    const n=++this.n;
    return new Promise(resolve=>{
      const pending=this.pending ||= new Map();
      const timer=setTimeout(()=>{pending.delete(n);resolve(null)},9000);
      pending.set(n,m=>{
        clearTimeout(timer);pending.delete(n);
        if(m.err==='wait'&&retry&&!this.off){setTimeout(()=>resolve(this.off?null:this.replacement(id,false)),850);return}
        const v=m.list?.[0];
        resolve(!m.unverified&&v&&!this.blocked(v.id)&&v.id!==id&&/^[-_a-zA-Z0-9]{11}$/.test(v.id)?v:null);
      });
      this.film.say(this.x,{a:'find',k:'alternate',q:id,n});
    });
  }
  alternatives(id,title){
    const known=[...this.got.values()].flatMap(g=>g.list||[]).find(v=>v.id===id);
    this.stop();this.exclude=id;this.chan=null;this.msg='';this.own=false;
    const words=hosted(id)?'':(title||known?.title||this.q||'').slice(0,80);
    this.tab=words?'videos':'library';this.q=words;$('#tabsearch').value=words;
    if(this.open)this.load();else this.show(true);
  }
  problem(reason,tap=false,again=false){
    if(!this.now)return;
    clearTimeout(this.timer);
    this.tap=tap;
    if(again&&this.round<2){
      const turn=this.turn;
      this.label('Retrying '+(++this.round)+'/2');
      this.timer=setTimeout(()=>{
        if(this.now&&turn===this.turn){
          const from=this.now.live?0:this.yt?.getCurrentTime?.()||this.now.from||0;
          this.end();
          this.watch({...this.now,from},this.row,this.tall,true);
        }
      },this.round*1500);
      return;
    }
    if(!tap&&again&&!hosted(this.now.id)&&!this.up)this.end();
    if(!tap&&!this.now.live&&!hosted(this.now.id)&&!this.switched&&!/verification|Invalid|reach YouTube/.test(reason)){
      const turn=this.turn, original=this.now;
      this.switched=true;
      const at=this.yt?.getCurrentTime?.()||original.from||0;
      this.label('Looking for another upload by this creator...');
      this.replacement(original.id).then(v=>{
        if(this.now!==original||this.turn!==turn||this.off||this.yt?.getPlayerState?.()===1)return;
        if(!v)return this.problem(reason);
        const row=this.row.map(item=>item.id===original.id?v:item);
        this.end();this.round=0;this.watch({...v,from:at},row,this.tall,true);
        this.x.tell('Trying another upload by the same creator');
      });
      return;
    }
    this.label(reason);
    $('#tabretry').hidden=false;$('#tabretry').textContent=tap?'Tap to play':'Retry';
    $('#tabother').hidden=tap;
  }
  search() { this.exclude=''; this.msg = ''; const box = $('#tabsearch'), t = box.value.trim(); if (this.mine() && /[./]/.test(t)) { const v = videoOf(t); if (v) { box.value = ''; return this.watch({ id: v.id, title: '', by: '', from: v.from }, [], t.includes('/shorts/')); } if (/\.(mp4|webm)(\?|#|$)/i.test(t)) return this.warn('Importing plays on the big screen. The one with the remote can do that.'); } if (!this.mine() && /[./]/.test(t) && this.film.open(this.x, t)) { box.value = ''; if (!this.film.importing) return this.show(false); this.tab = 'library'; return this.load(); } if (/^https?:/i.test(t)) return this.warn('That link does not work here. Use YouTube, or a link that ends in .mp4 or .webm.'); this.chan = null; this.q = t.slice(0, 80); if (OWN.includes(this.tab)) this.tab = 'videos'; this.load(); }
  play(v) { if (this.mine()) return this.watch(v, this.list().slice(), this.chan ? this.chan.kind === 'shorts' : this.tab === 'shorts'); this.cast(v); }
  shortControls(state){
    const show=this.tall&&this.now&&!hosted(this.now.id)&&this.up&&this.yt;
    $('#shortkeys').hidden=!show;
    if(!show)return;
    const playing=(state??this.yt.getPlayerState?.())===1;
    $('#shortplay').textContent=playing?'Pause':'Play';
    $('#shortsound').textContent=this.yt.isMuted?.()?'Unmute':'Mute';
  }
  watch(v, list, tall, retry=false) {
    clearTimeout(this.timer);this.tap=false;if(!retry){this.round=0;this.switched=false;}
    $('#tabother').hidden=$('#tabretry').hidden=true;
    if(this.yt&&(!!tall!==!!this.tall||this.playerHost!==embedHost(this.round)))this.end();
    this.now = v; this.row = list; this.tall = tall; this.shortControls(); this.clear(); $('#tablet').classList.add('playing'); $('#tabview').hidden = false; $('#tabview').focus({ preventScroll: true }); $('#tabplay').classList.toggle('tall', !!tall); this.label(); const t = this.turn = {}; const item=hosted(v.id),file=this.film.saver&&item?.low||item?.file; if (v.title) this.seen({ id: v.id, title: v.title, by: v.by || '', len: v.len || 0, live: !!v.live, ch: v.ch || '' });
    if (file) { this.end(); const q = document.createElement('video'); q.onerror=()=>{if(this.file===q)this.problem('Video unavailable or expired',false,true)};q.src = file; q.controls = q.autoplay = q.playsInline = true; $('#tabplay').replaceChildren(q); this.file = q; return; }
    if (this.yt && this.up) { this.timer=setTimeout(()=>{if(this.turn===t&&this.yt?.getPlayerState?.()===-1)this.problem('Video did not start',false,true)},12000); this.yt.loadVideoById({ videoId: v.id, startSeconds: v.from || 0 }); return; } this.end(); const d = document.createElement('div'); d.id = 'tabslot'; $('#tabplay').replaceChildren(d);
    this.timer=setTimeout(()=>{if(this.turn===t&&!this.up)this.problem('Player unavailable. Check Chrome or network settings.',false,true)},14000);
    this.film.youtube().then((YT) => { if (this.turn !== t || !this.now || this.yt) return; if (!YT) return this.problem('Could not reach YouTube',false,true); this.playerHost=embedHost(this.round);this.yt = new YT.Player('tabslot', { width: 640, height: 360, videoId: this.now.id, host: this.playerHost, playerVars: { controls: this.tall?0:1, autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(this.now.from || 0), origin: location.origin }, events: { onReady: (e) => { if(e.target!==this.yt)return;clearTimeout(this.timer);this.up = true; if (!this.now) return; e.target.setVolume(this.film.vol);
      if(this.tall&&this.shortMuted)e.target.mute();
      this.shortControls();
      const loaded=e.target.getVideoData?.()?.video_id;
      if(loaded&&loaded!==this.now.id)e.target.loadVideoById(this.now.id);
      else if(e.target.getPlayerState?.()!==1)e.target.playVideo(); }, onStateChange: (e) => { if (!this.now||e.target!==this.yt) return; if(e.data===-1)return; this.shortControls(e.data); clearTimeout(this.timer); if(e.data===3)this.timer=setTimeout(()=>this.problem('Buffering timed out',false,true),15000); if (e.data === 1) { if(e.target.getVideoData?.()?.video_id===this.now.id)this.availability(this.now.id,0); this.tap=false;$('#tabretry').hidden=$('#tabother').hidden=true;this.label(); const q = this.yt.getVideoData?.(); if (q?.title && q.video_id === this.now.id && !this.now.title) { Object.assign(this.now, { title: q.title, by: q.author || '' }); this.seen({ id: q.video_id, title: q.title, by: q.author || '', len: Math.round(this.yt.getDuration() || 0), live: !!q.isLive }); this.label(); } } if (e.data === 0 && this.tall) { this.yt.seekTo(0); this.yt.playVideo(); } }, onAutoplayBlocked:e=>{if(e.target===this.yt)this.problem('Autoplay paused',true)},onError:e=>{
      if(e.target!==this.yt||!this.now)return;
      const active=e.target.getVideoData?.()?.video_id;
      if(active&&active!==this.now.id)return;
      this.availability(this.now.id,e.data);
      if(this.blocked(this.now.id))this.end();
      const why={2:'Invalid video link',100:'Video private or removed',101:'Creator disabled embedding',150:'Creator disabled embedding',153:'Site verification failed'};
      this.problem(why[e.data]||'Player unavailable',false,!why[e.data]);
    } } }); }).catch(()=>{if(this.turn===t)this.problem('Player unavailable',false,true)});
  }
  skip(n){
    const row=(this.row||[]).filter(v=>v.id===this.now?.id||(!this.blocked(v.id)&&!this.previewError(v.id)));
    const i=row.findIndex(v=>v.id===this.now?.id);
    if(i<0)return;
    const g=this.got.get(this.key());
    if(n>0&&i===row.length-1&&g?.next){
      g.advance=this.turn;
      this.label('Loading more...');
      this.more(true);
      return;
    }
    if(row.length>=2)this.watch(row[(i+n+row.length)%row.length],row,this.tall);
  }
  extendRow(g){
    const advance=g.advance;
    g.advance=null;
    if(!this.now||!this.row?.length)return;
    const had=new Set(this.row.map(v=>v.id));
    const extra=this.list().filter(v=>!had.has(v.id));
    this.row.push(...extra);
    if(advance===this.turn){
      if(extra.length)return this.skip(1);
      this.label(g.moreError||(g.next?'No matches here. Press Next again.':'End of results'));
    }else this.label();
  }
  label(text) { const v = this.now, l = this.row || [], on = v && this.saved.some((q) => q.id === v.id); $('#tabtitle').textContent = text || v?.title || 'Loading...'; $('#tabprev').hidden = $('#tabnext').hidden = l.length < 2; if(l.length&&this.got.get(this.key())?.next)$('#tabnext').hidden=false; $('#tabstar').textContent = on ? '\u2605 Saved' : '\u2606 Save'; $('#tabsee').hidden = !okChan(v?.ch); $('#tabsee').textContent = 'Channel: ' + (v?.by || ''); $('#tabcast').hidden = !(this.film.boss(this.x) && this.film.g.screen); }
  end() { clearTimeout(this.timer);try { this.yt?.destroy(); } catch {} this.yt = null; this.up = false; this.shortControls(); if (this.file) { this.file.pause(); this.file.removeAttribute('src'); this.file.load(); this.file = null; } $('#tabplay').textContent = ''; }
  stop() { if (!this.now) return; this.now = null; this.wheelAt=0; this.bad = 0; this.end(); $('#tabview').hidden = true; $('#tablet').classList.remove('playing'); if (this.open) this.draw(); }
  cast(v) { this.film.picked=v; this.show(false); this.film.say(this.x, { a: 'pick', v: v.id, pos: 0 }); this.x.tell('Starting ' + v.title.slice(0, 60)); }
  clear() {
    this.thumbObserver.disconnect();
    cancelAnimationFrame(this.previewFrame);
    this.previewFrame=0;
    this.previews=[]; for (const v of document.querySelectorAll('#tabgrid video')) { v.removeAttribute('src'); v.load(); } $('#tabgrid').textContent = ''; }
  warn(t) { this.msg = t; if (this.open) this.draw(); }
  visit(id, name) { if (!okChan(id)) return; this.chan = { id, name, kind: '' }; this.msg = ''; this.load(); }
  pageButton(g){
    const button=$('#chanmore');
    button.hidden=!g?.next;
    button.disabled=!!g?.wait;
    button.textContent=g?.wait?'Loading...':g?.moreError?'Try again':this.chan?'Show older videos':'Show more results';
  }
  more(advance=false){
    const k=this.key(),g=this.got.get(k);
    if(!this.open||(this.now&&!advance)||!g?.next||g.wait||this.playerCheck==='failed')return;
    g.wait=true;
    g.at=performance.now();
    g.moreError='';
    this.pageButton(g);
    this.ask(k,this.chan?{k:'channel',c:this.chan.id,pt:g.next}:{k:this.tab,q:this.q,pt:g.next});
  }
  ask(k,m,again=false){
    const n=++this.n;
    const timer=setTimeout(()=>this.found({n,err:'down'}),12000);
    (this.asks ||= new Map()).set(n,{k,m,again,timer,group:this.got.get(k)});
    this.film.say(this.x,{a:'find',...m,n});
  }
  key() { return this.chan ? 'channel|' + this.chan.id : this.tab + '|' + this.q.toLowerCase(); }
  candidates(){
    return this.sourceList().filter(v=>!this.blocked(v.id)&&!(this.tab==='videos'&&!this.chan&&v.id===this.exclude));
  }
  list(){
    return this.candidates().filter(v=>hosted(v.id)||(
      this.playerCheck==='ok'&&this.videoChecks.get(v.id)?.state==='ok'&&!this.previewError(v.id)
    ));
  }
  sourceList() { if (this.chan) { const l = this.got.get(this.key())?.list || [], k = this.chan.kind; return l.filter((v) => k === 'live' ? v.live : k === 'shorts' ? !v.live && v.len <= 180 : k === 'videos' ? !v.live && v.len > 180 : true); } return this.tab === 'library' ? [...library.map((v) => ({ id: v.id, title: v.title, by: 'PFP Labs library' })), ...this.recent.filter((v) => imported(v.id)).map((v) => ({ ...v, by: 'Imported, kept for a day' }))] : this.tab === 'recent' ? this.recent : this.tab === 'saved' ? this.saved : this.got.get(this.key())?.list || []; }
  load() {
    const now=performance.now();
    for(const [id,v] of this.videoChecks)if(v.until<=now)this.videoChecks.delete(id);
    for(const [key,g] of this.got)if(now-g.at>900000&&!g.wait&&!g.busy)this.got.delete(key);
    const k = this.key(), own = !this.chan && OWN.includes(this.tab), g = this.got.get(k); if (!own && (!g || g.err || performance.now() - g.at > 9e5)) { this.got.set(k, { busy: true, at: performance.now() }); this.ask(k, this.chan ? { k: 'channel', c: this.chan.id } : { k: this.tab, q: this.q }); } this.draw(); }
  found(m) {
    if(this.batch.has(m.n))return this.batch.get(m.n)(m);
    if(this.pending?.has(m.n))return this.pending.get(m.n)(m);
    const req=this.asks?.get(m.n);
    if(!req)return;
    clearTimeout(req.timer);
    this.asks.delete(m.n);
    const {k,group:g}=req,here=this.open&&this.key()===k;
    if(g!==this.got.get(k))return;
    if(m.err==='wait'&&!req.again){
      setTimeout(()=>{
        if(this.got.get(k)!==g)return;
        if(!this.off&&this.open&&this.key()===k)this.ask(k,req.m,true);
        else if(g.list)g.wait=false;
        else this.got.delete(k);
      },800);
      return;
    }
    const list=(m.list||[]).filter(v=>/^[a-zA-Z0-9_-]{11}$/.test(v.id)).map(v=>({...v,ch:okChan(v.ch)}));
    for(const v of list)this.checked(v.id,m.unverified?'failed':'ok',m.unverified?30000:900000);
    if(m.err){
      if(g.list){
        g.wait=false;
        g.moreError=WHY[m.err]||WHY.down;
        if(here&&this.now)this.extendRow(g);
        else if(here)this.draw(true);
      }else{
        this.got.set(k,{err:m.err,at:0});
        if(here)this.draw();
      }
      return;
    }
    const append=!!req.m.pt;
    if(!append)Object.assign(g,{list:[],busy:false,at:performance.now(),page:m.page,pages:new Set()});
    const had=new Set(g.list.map(v=>v.id));
    for(const v of list)if(!had.has(v.id)){had.add(v.id);g.list.push(v)}
    g.pages.add(req.m.pt||'');
    g.next=g.pages.has(m.next)?'':m.next||'';
    g.wait=false;
    if(here&&append&&this.now)this.extendRow(g);
    else if(here)this.draw(append);
  }
  draw(append=false) {
    if (this.now) return; const where = $('#tabwhere'), can = this.film.boss(this.x) && this.film.g.screen; where.hidden = !can; where.textContent = this.own ? 'Plays on: my tablet' : 'Plays on: big screen';
    const videos=this.candidates().filter(v=>!hosted(v.id));
    this.prepare(videos);
    for (const b of document.querySelectorAll('#tabtabs [data-tab]')) b.setAttribute('aria-pressed', String(!this.chan && b.dataset.tab === this.tab)); const grid = $('#tabgrid'), note = $('#tabnote'), list = this.list(), g = this.got.get(this.key()), ch = this.chan, own = !ch && OWN.includes(this.tab); grid.classList.toggle('tall', ch ? ch.kind === 'shorts' : this.tab === 'shorts'); $('#tabchan').hidden = !ch; this.pageButton(g); if (ch) { const p = g?.page, pic = $('#chanpic'); $('#channame').textContent = p?.name || ch.name || 'Channel'; $('#chaninfo').textContent = p ? [p.subs ? short(p.subs) + ' subscribers' : '', p.count ? short(p.count) + ' videos' : ''].filter(Boolean).join(' - ') : ''; pic.hidden = !p?.pic; if (p?.pic && pic.src !== p.pic) pic.src = p.pic; for (const b of document.querySelectorAll('#chankinds [data-kind]')) b.setAttribute('aria-pressed', String(b.dataset.kind === ch.kind)); } if(!append){this.clear();grid.scrollTop=0} note.textContent = this.msg ? this.msg : ch ? g?.busy ? 'Opening the channel...' : g?.err ? WHY[g.err] || WHY.down : list.length ? '' : ch.kind ? 'None in the newest videos.' + (g?.next ? ' Try older ones.' : '') : 'No videos here.' : this.tab === 'library' ? this.film.importing ? 'Importing your video. It starts by itself when it is ready.' : 'To import your own video, paste its link at the top. It must end in .mp4 or .webm, be 96 MB or less, and come from one of your own sites.' : own ? list.length ? '' : this.tab === 'recent' ? 'Videos you watch in the theater show up here.' : 'Press the star on a video to save it here.' : g?.busy ? 'Looking on YouTube...' : g?.err ? WHY[g.err] || WHY.down : list.length ? '' : 'Nothing found. Try other words.'; if(!list.length&&this.sourceList().some(v=>this.blocked(v.id)))note.textContent='Unavailable videos are hidden on this device for 24 hours.';
    if(videos.length&&!this.msg){
      const has=state=>videos.some(v=>this.videoChecks.get(v.id)?.state===state);
      if(this.playerCheck==='failed')this.retryNotice('YouTube is unavailable here. Library videos still work.');
      else if(this.playerCheck==='checking'||has('checking'))note.textContent='Checking video availability...';
      else if(has('failed'))this.retryNotice('Some videos could not be checked.');
      else if(!list.length&&videos.some(v=>this.previewError(v.id)))this.retryNotice('No usable previews here.');
      else if(!list.length)note.textContent='No playable videos here.';
    }
    if(g?.moreError)note.textContent=g.moreError;
    else if(!list.length&&g?.next&&!videos.length)note.textContent='No matches on this page. More results are available.';
    note.hidden = !note.textContent;
    const existing=append?new Set(Array.from(grid.children,c=>c.dataset.id)):null;
    const saved = new Set(this.saved.map((v) => v.id)); for (const v of list) {
      if(existing?.has(v.id))continue; const c = document.createElement('div'); c.className = 'tape'; c.dataset.id = v.id; const b = document.createElement('button'); b.className = 'pick'; b.setAttribute('aria-label', 'Play ' + v.title); const file = hosted(v.id)?.file, i = document.createElement(file ? 'video' : 'img'); if (file&&this.film.saver) { i.preload='none';i.setAttribute('aria-label',v.title);i.style.background='#19382b'; } else if (file) { i.muted = true; i.preload = 'metadata'; i.playsInline = true; i.tabIndex = -1; i.src = file + '#t=2'; } const l = document.createElement('span'); l.className = v.live ? 'len live' : 'len'; l.textContent = v.live ? 'LIVE' : v.len ? time(v.len) : ''; l.hidden = !l.textContent; const t = document.createElement('b'); t.textContent = v.title || v.id; const d = document.createElement('small'); d.textContent = [okChan(v.ch) ? '' : v.by, v.live && v.now ? short(v.now) + ' watching' : v.views ? short(v.views) + ' views' : ''].filter(Boolean).join(' - '); b.append(i, l, t, d); const s = document.createElement('button'); s.className = 'star'; const on = saved.has(v.id); s.textContent = on ? '\u2605' : '\u2606'; s.setAttribute('aria-pressed', String(on)); s.setAttribute('aria-label', (on ? 'Remove ' : 'Save ') + v.title); c.append(b); if (okChan(v.ch) && !ch) { const h = document.createElement('button'); h.className = 'chan'; h.textContent = v.by || 'Channel'; h.setAttribute('aria-label', 'Open channel ' + (v.by || '')); c.append(h); } if (!imported(v.id)) c.append(s); if(!file)this.preview(c,i,v.id); grid.append(c); }
    this.thumbObserver.observe(grid,{subtree:true,childList:true,attributes:true,attributeFilter:['src','srcset','hidden','style','class']});
  }
  prop() {
    if (this.g) return this.g.clone(); const g = this.g = new THREE.Group(), c = document.createElement('canvas'); c.width = 64; c.height = 44; const x = c.getContext('2d'); x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, 64, 44); x.fillStyle = '#e02a2a'; x.fillRect(0, 0, 64, 7); x.fillStyle = '#fff'; x.fillRect(3, 2, 20, 3); ['#3f9cff', '#ffb02c', '#54b84a', '#b65ae0', '#ff6a5a', '#2fb8b0'].forEach((q, i) => { const a = 3 + i % 3 * 20, b = 10 + Math.floor(i / 3) * 17; x.fillStyle = q; x.fillRect(a, b, 18, 10); x.fillStyle = '#9a9a9a'; x.fillRect(a, b + 11, 14, 2); }); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; const body = new THREE.Mesh(new THREE.BoxGeometry(.46, .33, .024), new THREE.MeshLambertMaterial({ color: 0x23262e, flatShading: true })), face = new THREE.Mesh(new THREE.PlaneGeometry(.42, .29), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })), cam = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .01), new THREE.MeshLambertMaterial({ color: 0x9aa4b2 })); face.position.z = .0135; cam.position.set(.18, .11, -.016); g.add(body, face, cam); g.traverse((o) => { o.userData.keep = true; }); return g;
  }
  hold(id, root, yaw, on, rig) { let g = this.all.get(id); if (!g) { g = this.prop(); this.all.set(id, g); this.film.map.group.add(g); } g.userData.seen = true; const b = rig?.b; g.visible = on && !!b; if (!g.visible) return; const s = root.scale.x || 1, l = this.hl ||= new THREE.Vector3(), r = this.hr ||= new THREE.Vector3(); root.updateMatrixWorld(true); b['hand.L'].getWorldPosition(l); b['hand.R'].getWorldPosition(r); g.position.copy(l).add(r).multiplyScalar(.5); g.position.x += Math.sin(yaw) * .07 * s; g.position.y += .09 * s; g.position.z += Math.cos(yaw) * .07 * s; g.rotation.set(-.55, yaw + Math.PI, 0, 'YXZ'); g.scale.setScalar(s * Math.max(.7, Math.min(1.15, (l.distanceTo(r) - .03 * s) / (.46 * s)))); }
  sweep() { for (const [id, g] of this.all) { if (!g.userData.seen) { g.removeFromParent(); this.all.delete(id); } g.userData.seen = false; } }
  free() { this.off=true;this.show(false); this.end(); for (const g of this.all.values()) g.removeFromParent(); this.all.clear(); }
}
