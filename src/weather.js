// After Rain. Shared tileable fBm field packs erosion, gravel and ripple normals.
let patina,reflection,mirrorCam,contactMap,mirrorLast=-1,atmos=[],mistTex,haloTex;
const climate={eyeWS:{value:new V()},project:{value:new T.Matrix4()},poolView:{value:null},contact:{value:null},erosion:{value:null},clockSec:{value:0},wet:{value:0},sunVec:{value:new V()},sunTint:{value:new T.Color()}};
function noiseField(){
 const n=512,h=new Float32Array(n*n),bytes=new Uint8Array(n*n*4);
 for(let m=4;m<=n;m*=2){
  const a=Float32Array.from({length:m*m},()=>rand()-.5),at=(x,y)=>a[(y%m)*m+x%m],s=m/n;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=x*s|0,j=y*s|0,u=x*s-i,v=y*s-j;
   h[y*n+x]+=mix(mix(at(i,j),at(i+1,j),u*u*(3-2*u)),mix(at(i,j+1),at(i+1,j+1),u*u*(3-2*u)),v*v*(3-2*v))*Math.pow(4/m,.6)
  }
 }
 for(let i=0;i<h.length;i++){
  bytes[i*4]=clamp(126+h[i]*155,0,255);bytes[i*4+1]=rand()*255;
  bytes[i*4+2]=clamp(128+(h[i]-h[i+1===h.length?0:i+1])*1700,0,255);
  bytes[i*4+3]=clamp(128+(h[i]-h[(i+n)%h.length])*1700,0,255)
 }
 const t=new T.DataTexture(bytes,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
function initWeather(){
 patina=climate.erosion.value=noiseField();
 mirrorCam=new T.PerspectiveCamera();reflection=new T.WebGLRenderTarget(640,360);climate.poolView.value=reflection.texture;
 ground.material.onBeforeCompile=roadShader;
 haloTex=tex(128,128,c=>{let a=c.createRadialGradient(64,64,0,64,64,64);for(let [k,v] of [[0,'#fff'],[.055,'#fff9'],[.18,'#fff4'],[.48,'#fff1'],[1,'#fff0']])a.addColorStop(k,v);c.fillStyle=a;c.fillRect(0,0,128,128)});
 mistTex=tex(256,256,c=>{const a=c.createImageData(256,256);for(let i=0;i<65536;i++){let x=i%256,y=i>>8,k=(x+512*y)*4,v=patina.image.data[k]/255;let r=Math.hypot(x-128,y-128)/128;a.data.set([255,255,255,255*Math.max(0,1-r*r)*(v*v*1.5)],i*4)}c.putImageData(a,0,0)})
}
function weatherShader(sh,body){
 Object.assign(sh.uniforms,climate);
 sh.vertexShader='varying vec3 yardPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nyardPos=(modelMatrix*vec4(position,1.)).xyz;');
 sh.fragmentShader='varying vec3 yardPos; uniform sampler2D erosion,poolView,contact; uniform mat4 project; uniform float wet,clockSec;uniform vec3 eyeWS,sunVec,sunTint;\n'+sh.fragmentShader.replace('#include <output_fragment>',body+'\n#include <output_fragment>')
}
function roadShader(sh){weatherShader(sh,`
 vec2 xz=yardPos.xz;
 vec4 coarse=texture2D(erosion,xz*.073);
 vec4 grit=texture2D(erosion,xz*.31);
 vec2 baked=texture2D(contact,xz/vec2(184.,-196.)+.5).rg;
 float cavity=baked.r;
 float lamps=max(0.,cavity-baked.g);
 vec4 stone=texture2D(erosion,xz*1.23);
 float scar=1.-smoothstep(.003,.033,abs(grit.r-.53+(stone.r-.5)*.19));
 scar*=smoothstep(.47,.73,coarse.a)*smoothstep(.38,.54,stone.r);
 float depth=coarse.r*.71+grit.r*.23+grit.g*.06;
 float pool=smoothstep(.542,.621,depth)*wet;
 vec3 E=normalize(eyeWS-yardPos);
 vec4 clip=project*vec4(yardPos,1.);
 vec2 coord=clip.xy/max(.0001,clip.w)*.5+.5;
 vec2 ripples=texture2D(erosion,xz*vec2(.14,.57)+clockSec*.009).ba-.5;
 coord+=((grit.ba-.5)*.018+ripples*.011)*vec2(.6,1.);
 vec3 glint=texture2D(poolView,clamp(coord,.005,.995)).rgb;
 vec3 normalR=normalize(vec3((grit.b-.5)*.38,1.,(grit.a-.5)*.38));
 float highlight=max(0.,dot(normalR,normalize(E+sunVec)));
 float fresnel=.15+.55*pow(1.-max(.0,E.y),3.);
 outgoingLight*=mix(.22,.95,grit.r)*(.68+coarse.r*.64)*(.76+grit.g*.48);
 outgoingLight*=1.-.43*scar;
 outgoingLight*=.83+.34*stone.g;
 outgoingLight+=sunTint*pow(highlight,68.)*.18*wet*(.16+pool);
 outgoingLight=mix(outgoingLight,glint*.75+vec3(.008,.015,.018),pool*fresnel+.028*wet);
 outgoingLight*=cavity;
 outgoingLight+=vec3(.46,.279,.119)*lamps*(.68+.39*grit.r+.41*pool);
`)}
function wallShader(sh){weatherShader(sh,`
 if(eyeWS.y<0. && yardPos.y<.07)discard;\n vec2 uvY=vec2(yardPos.x+yardPos.z,yardPos.y);
 float dust=texture2D(erosion,uvY*vec2(.41,.08)).r;
 vec4 fleck=texture2D(erosion,(uvY+yardPos.xz*.43)*.32);
 float wear=(dust*.55+fleck.r*.34+fleck.g*.11);
 float occlusion=smoothstep(-.24,1.05,yardPos.y+.42*(wear-.5));
 outgoingLight*=mix(.39,1.,occlusion)*(.51+.76*wear);
 outgoingLight=mix(outgoingLight,vec3(.074,.042,.028),.38*smoothstep(.67,.81,wear));
 outgoingLight+=vec3(.03,.038,.044)*smoothstep(.76,.88,fleck.g)*wear;
 // Diffuse bounce on the lower part of walls near warm pools of light.
 vec2 bounced=texture2D(contact,yardPos.xz/vec2(184.,-196.)+.5).rg;
 outgoingLight+=vec3(.143,.082,.036)*max(0.,bounced.r-bounced.g)*(1.-smoothstep(1.1,3.8,yardPos.y));
`)}
function contactBake(){
 if(contactMap)contactMap.dispose();
 contactMap=climate.contact.value=tex(1024,1024,c=>{
 c.fillStyle='white';c.fillRect(0,0,1024,1024);c.translate(512,512);c.scale(1024/184,1024/196);
 for(let b of solids)if(!b.lo){
  for(let i=1;i<=9;i++){let r=i*i*.024;c.fillStyle='rgba(0,0,0,'+(.19-.018*i)+')';c.fillRect(b.l-r,b.t-r,b.w+r*2,b.d+r*2)}
 }
 // Red stores contact occlusion. The difference to green stores threshold lighting.
 c.globalCompositeOperation='multiply';
 function pool(x,z,w=1.24,d=1){
  c.save();c.translate(x,z);c.scale(w,d);
  const lamp=c.createRadialGradient(0,0,.15,0,0,2.72);
  lamp.addColorStop(0,'rgba(255,0,255,.82)');lamp.addColorStop(.46,'rgba(255,0,255,.42)');
  lamp.addColorStop(1,'rgba(255,0,255,0)');c.fillStyle=lamp;c.fillRect(-3,-3,6,6);c.restore()
 }
 for(const r of raidRooms)pool(r.x,r.z+5.34);
 // Warm downlights on both checkpoint and gantry. Use actual locations so
 // inspection scenes or omitted routes never produce a pool with no fixture.
 for(const a of atmos)if(a.downlight){
  const p=a.o.position;pool(p.x,p.z,1.13,1.49)
 }
 });contactMap.encoding=T.LinearEncoding;contactMap.anisotropy=1
}
// Shared luminous plume, distorted by rising noise in sprite UVs.
let flareTexture;
function stackFlare(x,y,z){
 if(!flareTexture)flareTexture=tex(128,256,c=>{
  const data=c.createImageData(128,256);
  for(let j=0;j<256;j++)for(let i=0;i<128;i++){
   const t=1-j/256,side=(i/128-.49)*2-.17*t-.12*t*Math.sin(t*11);
   const k=Math.max(0,1-Math.abs(side)/(.34+.28*Math.sin(t*4))-.56*t);
   data.data.set([255,99+154*k,14+165*k*k,255*Math.pow(k,.56)],(j*128+i)*4)
  }
  c.putImageData(data,0,0)
 });
 const m=new T.SpriteMaterial({map:flareTexture,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false});
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{gust:climate.erosion,sec:climate.clockSec});
  sh.fragmentShader='uniform sampler2D gust;uniform float sec;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=vUv;
   vec2 f=p*vec2(.57,1.18)-vec2(0.,sec*.87);
   float swirl=texture2D(gust,f).r-.5;
   p.x+=swirl*(.18+.76*p.y);
   p.y+=p.y*.52*(texture2D(gust,f*.54).r-.45);
   diffuseColor*=texture2D(map,clamp(p,0.,1.));
   diffuseColor.a*=1.-smoothstep(.67,1.,p.y);
  `)
 };
 const o=new T.Sprite(m);o.position.set(x,y-.21,z);o.center.set(.5,0);o.scale.set(7,7.5,1);
 world.add(o);atmos.push({o,intensity:1});lampGlow(x,y+1,z,13,0xff8734,.84,8);
 vapour(x,y+3.5,z,7,0x352d2d,.49,8)
}
function lampGlow(x,y,z,size,color,intensity=1,pulse=0,downlight=false){
 const o=new T.Sprite(new T.SpriteMaterial({map:haloTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true,color,opacity:intensity,fog:false,toneMapped:false}));
 o.position.set(x,y,z);o.scale.setScalar(size);world.add(o);atmos.push({o,pulse,intensity,downlight});return o
}
function vapour(x,y,z,sz,color=0x52616b,alpha=.35,n=12){
 for(let i=0;i<n;i++){
  const o=new T.Sprite(new T.SpriteMaterial({map:mistTex,transparent:true,color,depthWrite:false}));
  world.add(o);atmos.push({o,x,y,z,sz,alpha,phase:i/n})
 }
}
function setWeather(idx){
 lastShade=mirrorLast=-1;contactBake();airborne.material.uniforms.dustTint.value.setHex([0xffda9f,0xffaf62,0x91cfff,0xcefff8][idx]);
 light.target.position.set(0,0,0);
 light.intensity*=[.94,1,.57,1][idx];hemi.intensity*=[.72,.69,.54,.7][idx];
 renderer.toneMappingExposure=[.99,1,.91,.99][idx];
 scene.fog.color.setHex([0x95aab5,0xc68b6b,0x324f69,0xacc6c9][idx]);
 if(idx===0){
  light.position.set(-43,37,-76);light.color.setHex(0xffdcac);

  sky.material.uniforms.uZenith.value.set(.085,.245,.37);
  sky.material.uniforms.uHorizon.value.set(.77,.81,.82);
  vapour(-8,9.9,-12,8,0xa4adb0,.44);
  vapour(22,13,-47,15,0x3b444a,.78,18);
  lampGlow(7,17.2,-11,2.5,0xff3813,1,2.5)
 }
 climate.sunVec.value.copy(light.position).normalize();
 climate.sunTint.value.copy(light.color).multiplyScalar(idx===2?.13:.7);
 sky.material.uniforms.uSunDir.value.copy(climate.sunVec.value);
 if(idx===1)vapour(-25,15,-46,20,0x4d3c39,.73);
 if(idx===2)vapour(14,1,5,6,0x637990,.44);
 if(idx===3)vapour(-31,3,-37,15,0xdbeaf1,.35)
}
let lastShade=-1;
const mirroredEye=new V(),mirrorScale=new V(1,-1,1);
const renderFrustum=new T.Frustum(),actorBounds=new T.Sphere(new V(),1.65),projectionView=new T.Matrix4();
// Centre the sun camera on the play area in light space. Snap to whole shadow
// texels to keep the silhouettes stationary while the player moves.
const shadeRight=new V(),shadeUp=new V(),shadeAnchor=new V();
function focusSun(){
 const site=loadedSite>=0,half=site?16:56,step=2*half/light.shadow.mapSize.x;
 const lens=light.shadow.camera,sun=climate.sunVec.value;
 if(lens.right!==half){
  Object.assign(lens,{left:-half,right:half,top:half,bottom:-half,near:.5,far:310});
  lens.updateProjectionMatrix()
 }
 if(site)shadeAnchor.set(raidRooms[0].x,3,raidRooms[0].z);
 else{
  cam.getWorldDirection(shadeAnchor);
  shadeAnchor.multiplyScalar(13).add(cam.position);shadeAnchor.y=2.5
 }
 shadeRight.set(sun.z,0,-sun.x).normalize();shadeUp.crossVectors(sun,shadeRight);
 const x=shadeAnchor.dot(shadeRight),y=shadeAnchor.dot(shadeUp);
 shadeAnchor.addScaledVector(shadeRight,Math.round(x/step)*step-x);
 shadeAnchor.addScaledVector(shadeUp,Math.round(y/step)*step-y);
 light.target.position.copy(shadeAnchor);
 light.position.copy(shadeAnchor).addScaledVector(sun,152);
 light.target.updateMatrixWorld()
}
function renderRaid(target=null){
 flushParts();
 roomLighting();
 if(fieldLight)fieldLight.intensity=(mode==='play'||mode==='search')&&p?.lamp&&!airlift?3.15:0;
 const t=elapsed;
 airborne.visible=!!save.quality;climate.clockSec.value=t;climate.wet.value=save.quality?[1,.65,1,.72][loadedMap]:0;
 for(let a of atmos){
  if(a.sz){
   const k=(a.phase+t*.081)%1;
   a.o.position.set(a.x+k*k*a.sz*1.75,a.y+k*a.sz*1.35,a.z+Math.sin(k*5)*.6);
   a.o.material.opacity=a.alpha*(1-k)*Math.min(1,k*13);
   a.o.material.rotation=a.phase*26+k*1.4;a.o.scale.setScalar(a.sz*(.32+k*1.24))
  }else if(a.pulse)a.o.material.opacity=a.intensity*(.06+.94*Math.pow(.5+.5*Math.sin(t*a.pulse),8))
 }
 trimScenery(cam);
 for(let e of foes)if(e.hp>0){actorBounds.center.set(e.x,1,e.z);e.mesh.visible=renderFrustum.intersectsSphere(actorBounds);if(e.mesh.visible&&e.mixer){const r=cam.position.distanceToSquared(actorBounds.center),lod=r<(save.quality?130:36)?2:r<(save.quality?720:180)?1:0;if(e.detailed!==lod){e.detailed=lod;e.mesh.traverse(o=>applyRigLod(o,lod))}}}
 if(save.quality&&(mirrorLast<0||t<mirrorLast||t-mirrorLast>.084||cam.position.distanceToSquared(mirroredEye.copy(mirrorCam.position).multiply(mirrorScale))>.64)){
  mirrorLast=t;const mc=mirrorCam;
  mc.position.copy(cam.position);mc.position.y*=-1;mc.rotation.set(-cam.rotation.x,cam.rotation.y,-cam.rotation.z,'YXZ');
  mc.fov=Math.min(112,cam.fov+14);mc.aspect=cam.aspect;mc.near=.05;mc.far=cam.far;mc.updateProjectionMatrix();mc.updateMatrixWorld();
  climate.project.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);
  const hidden=[ground,cam,mobGroup,fxGroup,airborne],states=hidden.map(o=>o.visible);
  hidden.forEach(o=>o.visible=false);
  const auto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
  climate.eyeWS.value.copy(mc.position);try{renderer.setRenderTarget(reflection);renderer.render(scene,mc)}
  finally{renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=auto;hidden.forEach((o,i)=>o.visible=states[i])}
 }
 // Cache the sun pass independently of the first-person weapon and HUD.
 const refresh=target||lastShade<0||t<lastShade||t-lastShade>=.05;
 renderer.shadowMap.autoUpdate=!!refresh;
 if(refresh){lastShade=t;if(save.quality)focusSun()}
 climate.eyeWS.value.copy(cam.position);if(target)renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.shadowMap.autoUpdate=true;if(target)renderer.setRenderTarget(null)
}
