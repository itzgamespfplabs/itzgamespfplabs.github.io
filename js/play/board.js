import * as THREE from '../../lib/three.module.js';

// Hand-drawn 5x7 dot lettering. No game fonts, textures, or network dependencies.
const glyphs = {
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],
 E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,14],H:[17,17,17,31,17,17,17],
 I:[14,4,4,4,4,4,14],J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],
 Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
 U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],3:[30,1,1,14,1,1,30],
 4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],6:[14,16,16,30,17,17,14],7:[31,1,2,4,4,8,8],
 8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],' ':[0,0,0,0,0,0,0],'/':[1,1,2,4,8,16,16],
 ':':[0,0,4,0,4,0,0],'-':[0,0,0,14,0,0,0],'.':[0,0,0,0,0,0,4],'_':[0,0,0,0,0,0,31],
};
const white='#fbfaf0', soft='#d0dcca';
const rgb=n=>'#'+(n&0xffffff).toString(16).padStart(6,'0');
function write(c, value, x, y, px=2, color=white, max=Infinity) {
 const s=String(value).toUpperCase(), letters=[...s];c.fillStyle=color;
 // Preserve real international names rather than transliterating or substituting '?'.
 if(letters.some(ch=>!glyphs[ch])){c.font='bold '+(px*9)+'px ui-monospace, monospace';c.textBaseline='top';c.fillText(String(value),x,y-2,Number.isFinite(max)?max:470);return;}
 const w=Math.max(1,(letters.length*6-1)*px);c.save();c.translate(x,y);if(w>max)c.scale(max/w,1);
 for(let i=0;i<letters.length;i++){const rows=glyphs[letters[i]];for(let j=0;j<7;j++)for(let k=0;k<5;k++)if(rows[j]&(16>>k))c.fillRect((6*i+k)*px,j*px,px,px);}
 c.restore();
}

// Generate decal UVs from the transformed green surface, not the atlas UVs.
// Its two halves are not coplanar: reuse the original triangles, indices and parent.
export function inkGeometry(mesh) {
 mesh.updateWorldMatrix(true,false);
 const g=mesh.geometry.clone(), pos=g.getAttribute('position'), ix=g.getIndex(), pts=[];
 for(let i=0;i<pos.count;i++)pts.push(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld));
 const n=new THREE.Vector3(), a=new THREE.Vector3(), b=new THREE.Vector3();
 for(let i=0;i<(ix?.count??pos.count);i+=3){
  const [p,q,r]=[0,1,2].map(j=>pts[ix?ix.getX(i+j):i+j]);n.add(a.subVectors(q,p).cross(b.subVectors(r,p)));
 }
 n.normalize();const right=new THREE.Vector3(0,1,0).cross(n).normalize(),up=n.clone().cross(right).normalize();
 const us=pts.map(p=>p.dot(right)),vs=pts.map(p=>p.dot(up)),x0=Math.min(...us),x1=Math.max(...us),y0=Math.min(...vs),y1=Math.max(...vs);
 const uv=[];for(let i=0;i<pts.length;i++)uv.push((us[i]-x0)/(x1-x0),(vs[i]-y0)/(y1-y0));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;
}
export class Board {
 constructor(scene,anchor) {
  this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=512;
  this.map=new THREE.CanvasTexture(this.canvas);this.map.colorSpace=THREE.SRGBColorSpace;
  this.map.magFilter=THREE.NearestFilter;this.map.minFilter=THREE.LinearMipmapLinearFilter;this.map.anisotropy=4;
  const chalk=new THREE.MeshBasicMaterial({map:this.map,toneMapped:false,transparent:true,alphaTest:.02,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  if(anchor.isMesh){
   this.ink=new THREE.Mesh(inkGeometry(anchor),chalk);anchor.add(this.ink);
  }else{
   // Legacy BOARD_ empties / procedural development course have no painted mesh.
   const root=new THREE.Group();root.position.set(anchor.x,anchor.y,anchor.z);root.rotation.y=anchor.yaw||0;scene.add(root);
   const wood=new THREE.MeshLambertMaterial({color:'#6b4630'}), green=new THREE.MeshLambertMaterial({color:'#174428'});
   for(const [w,h,d,x,y] of [[3.44,2.64,.14,0,2.02],[.2,3.5,.2,-1.8,1.75],[.2,3.5,.2,1.8,1.75]]){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wood);m.position.set(x,y,0);root.add(m);
   }
   for(const side of [1,-1]){
    const face=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.4),green);face.position.set(0,2.02,side*.074);face.rotation.y=side<0?Math.PI:0;root.add(face);
    this.ink=new THREE.Mesh(face.geometry,chalk);face.add(this.ink);
   }
  }
  this.ink.name='PFP_RosterInk';this.show('', 'free', false, []);
 }
 show(code,mode,easy,players) {
  const key=JSON.stringify([code,mode,easy,players]);if(key===this.key)return;this.key=key;
  const c=this.canvas.getContext('2d');c.clearRect(0,0,512,512);
  write(c,code?'ROOM '+code:'PFP LABS',22,28,4,white,300);
  write(c,players.length+'/10',405,32,3);
  write(c,({tag:'TAG',infection:'INFECTION',free:'FREE ROAM'})[mode]+(easy?' / EASY':''),23,72,2,soft);
  c.fillStyle=soft;c.fillRect(22,99,468,2);
  for(const [s,x] of [['PLAYER',23],['COLOR',247],['STATE',318],['TAGS',390],['BEST',448]])write(c,s,x,114,2);
  players.slice(0,10).forEach((p,i)=>{
   const y=147+i*31;
   write(c,p.name,23,y,3,white,210);
   c.fillStyle=white;c.fillRect(263,y+1,19,19);c.fillStyle=rgb(p.color);c.fillRect(265,y+3,15,15);
   write(c,p.hot?(mode==='tag'?'IT':'LAVA'):(p.bot?'BOT':'-'),318,y+4,2,p.hot?'#ffcd94':soft);
   write(c,p.tags,396,y+4,2,white,39);write(c,p.best||'-',448,y+4,2,soft,45);
  });
  this.map.needsUpdate=true;
 }
}
