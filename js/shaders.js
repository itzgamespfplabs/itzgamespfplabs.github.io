// Picture shaders. One WebGL pass over a finished canvas. t runs 0 to 1 and every effect loops cleanly.
const sunny = { sun: 0xffe2a8, sunI: 3.2, pos: [-1.6, 1.5, 1.2], hemi: 2, rim: 1.4 };
export const LOOKS = [
  ['sunny', 'Sunny', 1, sunny], ['sunset', 'Sunset', 2, { sun: 0xffb070, sunI: 2.9, pos: [-2, 0.5, 0.9], hemi: 1.4, rim: 1.6 }], ['night', 'Moonlight', 3, { sun: 0x9ec4ff, sunI: 2.6, pos: [1.6, 1.6, 0.6], hemi: 1.3, rim: 2.4 }],
  ['dream', 'Dreamy', 4], ['toon', 'Cartoon', 5], ['comic', 'Comic dots', 6], ['sketch', 'Sketch', 7], ['pixel', 'Pixel', 8], ['pocket', 'Green screen', 9],
  ['vhs', 'Old tape', 10], ['crt', 'Old TV', 11], ['glitch', 'Glitch', 12], ['holo', 'Hologram', 13], ['neon', 'Neon', 14], ['heat', 'Heat vision', 15], ['noir', 'Black & white', 16], ['rainbow', 'Rainbow', 17],
].map(([id, name, m, light]) => ({ id, name, m, light }));

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D s;uniform float t,a;uniform int m;
#define TAU 6.2831853
const float U=1./900.;
vec4 T(vec2 u){vec4 c=texture2D(s,u);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);return vec4(c.a>0.?c.rgb/c.a:vec3(0.),c.a);}
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
float H(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float E(vec2 u,float w){float g=0.;vec4 a1=T(u+vec2(w,0.)),a2=T(u-vec2(w,0.)),b1=T(u+vec2(0.,w)),b2=T(u-vec2(0.,w));
 g=length(a1.rgb*a1.a-a2.rgb*a2.a)+length(b1.rgb*b1.a-b2.rgb*b2.a);return g+(abs(a1.a-a2.a)+abs(b1.a-b2.a))*.6;}
vec3 B(vec2 u,float r){vec3 c=vec3(0.);float n=0.;for(int i=0;i<28;i++){float f=float(i),q=sqrt((f+.5)/28.)*r;vec4 x=texture2D(s,u+vec2(cos(f*2.39996),sin(f*2.39996))*q);c+=x.rgb;n+=x.a;}return c/28.;}
vec3 sat(vec3 c,float k){return mix(vec3(L(c)),c,k);}
vec3 hue(vec3 c,float h){float x=cos(h*TAU),y=sin(h*TAU);vec3 k=vec3(.57735);return c*x+cross(k,c)*y+k*dot(k,c)*(1.-x);}
vec3 bloom(vec2 u,float r,float th){vec3 b=B(u,r)*.6+B(u,r*.4)*.4;return max(b-th,0.)/(1.-th);}
void main(){vec2 u=v;vec4 o=T(u),c=o;float d=distance(v,vec2(.5)),st=floor(t*12.);
 if(m==1){c.rgb=sat(pow(o.rgb,vec3(1.12))*vec3(1.1,1.03,.92),1.2)+bloom(u,.05,.45)*vec3(.6,.5,.3);c.rgb*=1.05-d*d*.5;}
 else if(m==2){c.rgb=sat(o.rgb,1.1)*mix(vec3(1.04,.74,.7),vec3(1.12,.9,.74),v.y)+bloom(u,.07,.4)*vec3(.75,.4,.2);c.rgb*=1.08-d*d*.9;}
 else if(m==3){c.rgb=sat(o.rgb,.55)*vec3(.42,.58,1.02)+bloom(u,.06,.45)*vec3(.3,.45,.9);c.rgb*=1.1-d*d*1.1;}
 else if(m==4){vec3 b=B(u,.03);c.rgb=1.-(1.-o.rgb*vec3(1.,.94,1.))*(1.-b*vec3(.6,.48,.62));c.rgb=mix(c.rgb,vec3(1.,.82,.95),.1);}
 else if(m==5){vec3 b=B(u,.004)/max(o.a,.01);b=mix(o.rgb,b,step(.95,o.a));float l=max(L(b),.001),q=(floor(l*4.5)+.6)/4.5;c.rgb=sat(b*q/l,1.35);c.rgb*=1.-smoothstep(.4,.75,E(u,2.2*U))*.92;}
 else if(m==6){float l=L(o.rgb);vec2 g=mat2(.866,-.5,.5,.866)*v*95.;float r=length(fract(g)-.5),k=smoothstep(r-.06,r+.06,(1.-l)*.62);c.rgb=sat(floor(o.rgb*4.+.5)/4.,1.4)*1.12;c.rgb=mix(c.rgb,c.rgb*.42,k*step(l,.72));c.rgb*=1.-smoothstep(.45,.8,E(u,2.*U));}
 else if(m==7){vec2 j=vec2(H(vec2(floor(t*6.),1.)),H(vec2(floor(t*6.),2.)))*.004;float l=L(o.rgb),e=smoothstep(.12,.6,E(u+j,1.6*U));float h1=smoothstep(.35,.6,abs(fract((v.x+v.y)*90.)-.5)*2.),h2=smoothstep(.35,.6,abs(fract((v.x-v.y)*90.)-.5)*2.);
  float k=1.;if(l<.5)k*=mix(.62,1.,h1);if(l<.26)k*=mix(.55,1.,h2);c.rgb=vec3(.97,.95,.89)*k*(1.-e*.85)*(.97+.03*H(v*700.));}
 else if(m==8){float n=84.;u=(floor(v*n)+.5)/n;c=T(u);c.a=step(.5,c.a);c.rgb=floor(sat(c.rgb,1.2)*7.+.5)/7.;}
 else if(m==9){float n=120.;vec2 g=floor(v*n);c=T((g+.5)/n);c.a=step(.5,c.a);float l=L(c.rgb)*1.1+(mod(g.x+g.y,2.)-.5)*.12;c.rgb=l<.25?vec3(.06,.16,.1):l<.5?vec3(.18,.38,.2):l<.75?vec3(.5,.66,.22):vec3(.8,.88,.5);}
 else if(m==10){float y=floor(v.y*300.);u.x+=(H(vec2(y,st))-.5)*.004+sin(v.y*9.+t*TAU)*.0018;float bar=smoothstep(.05,0.,abs(fract(v.y+t)-.5));u.x+=bar*(H(vec2(y,st+3.))-.5)*.05;
  vec4 x=T(u+vec2(.005,0.)),y1=T(u),z=T(u-vec2(.006,0.));c=vec4(x.r*x.a,y1.g*y1.a,z.b*z.a,max(y1.a,max(x.a,z.a)));c.rgb/=max(c.a,.01);c.rgb=sat(c.rgb,.8)*vec3(1.04,1.,.95)+.03;c.rgb*=.9+.1*sin(v.y*900.);c.rgb+=(H(v*500.+st)-.5)*.14+bar*.12;}
 else if(m==11){vec2 q=v*2.-1.;q*=1.+.07*dot(q.yx,q.yx);u=q*.5+.5;c=T(u);vec3 b=B(u,.012);c.rgb=c.rgb*.85+b*.4;c.rgb*=.78+.22*sin(u.y*TAU*150.);float x=mod(floor(v.x*450.),3.);c.rgb*=x<1.?vec3(1.2,.9,.9):x<2.?vec3(.9,1.2,.9):vec3(.9,.9,1.2);vec2 w=smoothstep(vec2(0.),vec2(.012),u)*smoothstep(vec2(0.),vec2(.012),1.-u);c.rgb*=w.x*w.y*(1.12-d*.6);if(o.a>0.)c.a=max(c.a,o.a*(1.-w.x*w.y));}
 else if(m==12){float y=floor(v.y*22.),r=H(vec2(y,st)),k=step(.72,r)*(H(vec2(y,st+9.))-.5)*.16;u.x+=k;float w=.006+abs(k)*.12;vec4 x=T(u+vec2(w,0.)),y1=T(u),z=T(u-vec2(w,0.));c.a=max(y1.a,max(x.a,z.a));c.rgb=vec3(x.r*x.a,y1.g*y1.a,z.b*z.a)/max(c.a,.01);c.rgb=mix(c.rgb,c.brg,step(.93,H(vec2(floor(v.x*9.),y+st*7.))));}
 else if(m==13){float l=L(o.rgb),e=smoothstep(.15,.8,E(u,1.8*U));float sc=.62+.38*sin((v.y*110.+t*4.)*TAU*.5);c.rgb=vec3(.12,.75,1.)*(l*1.25+.12)*sc+e*vec3(.5,.95,1.);c.rgb*=.93+.07*sin(t*TAU*3.);c.rgb+=smoothstep(.06,0.,abs(fract(v.y-t)-.5))*.25;c.a=o.a*(.72+.28*sc);}
 else if(m==14){float e=smoothstep(.1,.7,E(u,2.*U)),g=0.;for(int i=0;i<10;i++){float f=float(i);g+=smoothstep(.2,.9,E(u+vec2(cos(f*.628),sin(f*.628))*.009,2.5*U));}vec3 h=.55+.45*cos(TAU*(v.y*.7+v.x*.4-t+vec3(0.,.33,.67)));c.rgb=o.rgb*vec3(.1,.08,.18)+h*(e*1.2+g*.07);}
 else if(m==15){float l=clamp(L(o.rgb)*1.15+.02*sin(v.y*40.+t*TAU),0.,1.);c.rgb=l<.25?mix(vec3(.02,0.,.2),vec3(.35,0.,.6),l*4.):l<.5?mix(vec3(.35,0.,.6),vec3(.95,.15,.3),l*4.-1.):l<.75?mix(vec3(.95,.15,.3),vec3(1.,.65,.05),l*4.-2.):mix(vec3(1.,.65,.05),vec3(1.,1.,.85),l*4.-3.);}
 else if(m==16){float l=smoothstep(.04,.9,L(o.rgb));c.rgb=vec3(l)*(1.12-d*d*1.4)+(H(v*600.+st)-.5)*.1;}
 else if(m==17){c.rgb=hue(sat(o.rgb,1.25),t+v.y*.55+v.x*.25);}
 c.rgb=clamp(c.rgb,0.,1.);vec4 x=vec4(c.rgb*c.a,c.a),y=vec4(o.rgb*o.a,o.a);gl_FragColor=mix(y,x,a);}`;

let cv, gl, loc, tex;
function setup() {
  cv = document.createElement('canvas');
  gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  if (!gl) return;
  const pr = gl.createProgram();
  for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); gl = null; return; }
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  loc = Object.fromEntries(['t', 'a', 'm'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
}
/** Runs a look over a square canvas and returns the canvas holding the result. */
export function shade(src, look, amount = 1, t = 0) {
  if (!cv) setup();
  if (!gl || !look) return src;
  const n = src.width; if (cv.width !== n) cv.width = cv.height = n;
  gl.viewport(0, 0, n, n); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.uniform1f(loc.t, t); gl.uniform1f(loc.a, amount); gl.uniform1i(loc.m, look.m);
  gl.drawArrays(gl.TRIANGLES, 0, 3); return cv;
}
