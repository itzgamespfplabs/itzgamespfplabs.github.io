import * as T from '../../lib/three.module.js';
import {around,near,touch} from './world.js';
// Sample the closest supporting triangle once per plant. Reuse its normal while the palm is locked.
const inv=new T.Matrix4(),probe={},pt=new T.Vector3(),normal=new T.Vector3(),tangent=new T.Vector3();
export function contactPose(g,a,track,palm,sign,wall,dt){
  pt.fromArray(a.t);g.root.localToWorld(pt);
  if(!track.surface||track.surface.distanceToSquared(pt)>.0064||track.wall!==wall){
    track.surface??=new T.Vector3();track.surface.copy(pt);track.wall=wall;
    track.normal??=new T.Vector3();track.normal.set(0,0,0);
    let best=.18;
    for(const c of around(pt.x,pt.z,pt.y)){
      if(c.t!=='tri'||!near(c,pt.x,pt.y,pt.z,best))continue;
      touch(c,pt.x,pt.y,pt.z,probe);
      if(probe.d>=best||(!wall&&Math.abs(c.n.y)<.45))continue;
      best=probe.d;track.normal.copy(c.n);
      if(wall?track.normal.dot(probe)<0:track.normal.y<0)track.normal.negate();
      track.branch=c.surface==='bark';
    }
    track.depth=.07-best;
  }
  if(track.normal.lengthSq()<.5)return;
  normal.copy(track.normal);
  pt.addScaledVector(normal,Math.max(-.035,Math.min(.085,track.depth)));
  if(palm&&!wall)pt.lerp(palm,.35);
  g.root.worldToLocal(pt);
  normal.transformDirection(inv.copy(g.root.matrixWorld).invert());
  tangent.set(sign*.16,wall?1:0,wall?0:1).projectOnPlane(normal).normalize();
  const k=1-Math.exp(-32*dt);
  for(let i=0;i<3;i++){
    a.t[i]+=(pt.getComponent(i)-a.t[i])*k;
    a.d[0][i]+=(tangent.getComponent(i)-a.d[0][i])*k;
    a.d[1][i]+=(-normal.getComponent(i)-a.d[1][i])*k;
  }
  a.f+=( (track.branch?.58:.1)-a.f)*k;a.i=a.f*.8;
}

