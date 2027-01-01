import * as THREE from '../../lib/three.module.js';

export const disco={value:new THREE.Vector4()};
const period=20*60*1000;
const phases=[
  [0,3,0x829cfb,0x595382,1.05,0xabc7ff,.72],
  [.17,3,0x829cfb,0x595382,1.05,0xabc7ff,.72],
  [.25,0,0xffcfb3,0x887599,1.85,0xff9967,1.65],
  [.36,1,0xf5f9ff,0xb0a0a1,2.38,0xffedcc,2.38],
  [.64,1,0xf5f9ff,0xb0a0a1,2.38,0xffedcc,2.38],
  [.75,2,0xffbda4,0x916786,1.86,0xff8653,1.82],
  [.84,3,0x829cfb,0x595382,1.05,0xabc7ff,.72],
  [1,3,0x829cfb,0x595382,1.05,0xabc7ff,.72]
].map(([at,tex,sky,ground,fill,key,power])=>({at,tex,sky:new THREE.Color(sky),ground:new THREE.Color(ground),fill,key:new THREE.Color(key),power}));

export async function makeSky(scene,sun){
  const loader=new THREE.TextureLoader(),base=new URL('../../maps/sky/',import.meta.url);
  const fill=new THREE.HemisphereLight();
  scene.add(fill);
  const uniforms={first:{value:null},second:{value:null},weight:{value:0},disco};
  let dome,textures;
  try{
    const [data,...maps]=await Promise.all([
      fetch(new URL('dome.bin',base)).then(r=>{if(!r.ok)throw Error('Missing sky dome');return r.arrayBuffer()}),
      ...['sunrise','day','sunset','night'].map(name=>loader.loadAsync(new URL(name+'.webp',base).href))
    ]);
    textures=maps;
    for(const tex of maps){
      tex.colorSpace=THREE.SRGBColorSpace;
      tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    }
    const buffer=new THREE.InterleavedBuffer(new Float32Array(data),5);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));
    geo.setAttribute('uv',new THREE.InterleavedBufferAttribute(buffer,2,3));
    dome=new THREE.Mesh(geo,new THREE.ShaderMaterial({
      uniforms,side:THREE.DoubleSide,depthWrite:false,
      vertexShader:`varying vec2 coord;
        void main(){
          coord=uv;
          vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position=clip.xyww;
        }`,
      fragmentShader:`varying vec2 coord;
        uniform sampler2D first,second;
        uniform float weight;
        uniform vec4 disco;
        void main(){
          gl_FragColor=vec4(mix(texture2D(first,coord).rgb,texture2D(second,coord).rgb,weight),1.);
          float glow=dot(gl_FragColor.rgb,vec3(.3,.6,.1));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,disco.rgb*(.25+glow*1.3),disco.w);
          #include <colorspace_fragment>
        }`
    }));
    dome.frustumCulled=false;
    dome.renderOrder=-1000;
    scene.add(dome);
  }catch(error){
    scene.background=new THREE.Color();
    console.warn('Sky textures unavailable',error);
  }
  const fixed={sunrise:.25,day:.5,sunset:.75,night:0};
  return (at,now=Date.now(),setting='auto')=>{
    const time=fixed[setting]??(now%period)/period;
    const i=phases.findIndex(x=>x.at>time);
    const a=phases[i-1],b=phases[i];
    const u=THREE.MathUtils.smoothstep(time,a.at,b.at);
    if(dome){
      uniforms.first.value=textures[a.tex];
      uniforms.second.value=textures[b.tex];
      uniforms.weight.value=u;
    }else scene.background.lerpColors(a.sky,b.sky,u);
    fill.color.lerpColors(a.sky,b.sky,u);
    fill.groundColor.lerpColors(a.ground,b.ground,u);
    fill.intensity=THREE.MathUtils.lerp(a.fill,b.fill,u);
    sun.color.lerpColors(a.key,b.key,u);
    sun.intensity=THREE.MathUtils.lerp(a.power,b.power,u);
    const angle=(time-.25)*Math.PI*2;
    sun.target.position.set(Math.round(at.x/2)*2,Math.round(at.y/2)*2,Math.round(at.z/2)*2);
    sun.position.set(33*Math.cos(angle),14+26*Math.abs(Math.sin(angle)),-22).add(sun.target.position);
  };
}
