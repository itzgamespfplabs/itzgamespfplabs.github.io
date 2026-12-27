/* Local coordinates along the centre of mesh 238, measured from the steep bend. */
const X=.509,Z=.86076,clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
const path=[[0,1.3,4.84],[.28,.78,4.84],[.57,0,4.272],[.84,-.8,3.062],[1.04,-1.78,2.278],[1.21,-2.7,1.854],[1.42,-3.84,1.854],[1.56,-4.48,1.60]];
function point(t){
  let i=1;
  while(i<path.length-1&&t>path[i][0])i++;
  const a=path[i-1],b=path[i],prev=path[i-2]||a,next=path[i+1]||b,h=b[0]-a[0],u=clamp((t-a[0])/h);
  return [1,2].map(k=>a[k]+(b[k]-a[k])*ease(u)+h*u*(1-u)*((1-u)*(b[k]-prev[k])/(b[0]-prev[0])-u*(next[k]-a[k])/(next[0]-a[0])));
}
export function slideStep(b,dt,wx,wz,jump){
  const {p,v}=b,forward=-wx*X-wz*Z;
  let r=b.slide;
  if(!r){
    if(forward<.55||jump||b.soar||b.beat||b.mode!=='ground'||b.time<b.slideCooldown)return false;
    const dx=p.x-7.356,dz=p.z-11.594,d=dx*X+dz*Z,l=dx*Z-dz*X;
    if(Math.abs(l)>.44)return false;
    const stairs=d>=2.64&&d<=3.25&&p.y>2.42&&p.y<3.12;
    if(!stairs&&!(d>.54&&d<1.6&&Math.abs(p.y-5.26)<.28))return false;
    r=b.slide={stairs,t:0,d,l,y:p.y};
    b.juke=b.feint=b.emote=b.want=null;b.buf=b.grab=0;
  }
  let d,y,l=0;
  if(r.stairs){
    if(jump||forward<-.25||Math.abs(wx*Z-wz*X)>.75){
      b.slide=null;b.slideCooldown=b.time+.4;b.mode='air';v.y=jump?5:0;v.x=X*2;v.z=Z*2;return true;
    }
    r.t=clamp(r.t+Math.max(0,forward)*dt/1.48);
    const u=r.t;
    d=r.d+(2.67-r.d)*ease(u*5)-.68*u-.69*ease((u-.78)/.22);
    y=r.y+(5.26-r.y)*ease(u/.93)+.035*Math.sin(u*10*Math.PI);
    l=r.l*(1-ease(u*4));
    if(u>=1){b.slide=null;b.mode='ground';v.x=v.y=v.z=0}
  }else{
    r.t=Math.min(1.56,r.t+dt);
    [d,y]=point(r.t);
    const k=1-ease(r.t/.32);
    d+=(r.d-1.3)*k;y+=.42+(r.y-5.26)*k;l=r.l*k;
  }
  const x=7.356+X*d+Z*l,z=11.594+Z*d-X*l;
  v.x=(x-p.x)/dt;v.y=(y-p.y)/dt;v.z=(z-p.z)/dt;
  Object.assign(p,{x,y,z});b.surface='metal';b.mode='ground';
  if(!r.stairs&&r.t>=1.56){
    b.slide=null;b.slideCooldown=b.time+.5;b.mode='air';v.x=-X*4;v.z=-Z*4;v.y=-1;
  }
  return true;
}
export function slidePose(actor,s,pose){
  const r=s.slide,t=r?.t||0,c=actor.cryAt==null?99:(performance.now()-actor.cryAt)/1000;
  const cry=ease(c/.26)*ease((1.85-c)/.42),sob=Math.sin(16*c)*.65+Math.sin(23*c)*.35;
  const ride=r&&!r.stairs?ease(t/.33)*ease((1.56-t)/.32):0;
  const climb=r?.stairs?ease(t/.15)*ease((1-t)/.16):0;
  if(!ride&&!climb&&!cry)return;
  const mix=(a,b,k)=>a+(b-a)*k;
  const drop=ease((t-.25)/.45)*(1-ease((t-.8)/.46));
  const settle=Math.exp(-((t-1.19)**2)/.016);
  pose.torso[0]=mix(mix(pose.torso[0],-6-12*drop+9*settle,ride),14+4*sob,cry);
  pose.torso[1]=mix(pose.torso[1],3*Math.sin(5*t),ride);
  pose.torso[2]=mix(pose.torso[2],3*Math.sin(6*t),ride)+cry*2*sob;
  // The uphill edge rises behind the hips at the steepest bend.
  const bend=ease((t-.47)/.24)*(1-ease((t-.83)/.18));
  const clearance=actor.gl?.008+.146*bend+.045*drop:.032+.178*bend+.15*drop;
  const edge=r&&!r.stairs ? .07*(1-ride):0;
  pose.y=mix(pose.y,clearance-.012*settle,ride)+edge-cry*(.035+.014*sob);
  for(const side of ['L','R']){
    const sign=side==='L'?1:-1,a=pose[side],wave=Math.sin(8*t+sign*.8),step=sign*Math.sin(t*5*Math.PI);
    const target=cry?[sign*(.135+.032*Math.sin(12*c)),.32+.035*Math.sin(13*c+sign),.295]:ride?[sign*(.43+.06*wave+.105*settle),.64+.1*drop+.055*wave-.15*settle,.23-.21*drop+.09*Math.cos(7*t+sign*.45)]:[sign*.31,.22+.31*step,.42];
    const k=cry||ride||climb;
    a.t=a.t.map((v,i)=>mix(v,target[i],k));
    if(r&&!r.stairs)a.t[1]=Math.max(a.t[1],actor.gl ? -.03 : -.08);
    a.f=a.i=mix(a.f,cry?.86:ride?.02:.45,k);
    if(r&&!r.stairs)a.p=[sign*.85,.35,-.3];
    a.d=cry?[[0,1,0],[0,0,-1]]:ride?[[sign*.26,1,0],[0,0,1]]:[[0,1,0],[0,0,1]];
  }
}
