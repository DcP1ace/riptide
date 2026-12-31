// Static structures are folded into the same vertex-color buffer as the yard.
function strut(g,c,x,y,z,X,Y,Z,r){
 const dir=new V(X-x,Y-y,Z-z),m=cube(g,c,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,dir.length(),r);
 m.quaternion.setFromUnitVectors(new V(0,1,0),dir.normalize());return m
}
function shipLoader(){
 const g=group(world,22,0,-24),red=0xac4928,edge=0xda7037;
 g.rotation.y=-.24;
 for(let s of [-1,1]){
  const z=s*2.3;
  for(let i of [-1,1]){
   strut(g,red,i*6,6,z,i*3,22,z,1.15);
   strut(g,steel,i*5,8,z,-i*3,19,z,.24);
   strut(g,0x32373a,1,29,z,i*14,20.2,z,.08);
   strut(g,0x32373a,1,29,z,i*20,20.2,z,.07)
  }
  strut(g,red,-4,19,z,1,30,z,.64);strut(g,red,6,19,z,1,30,z,.64);
  for(let j=0;j<6;j++)cube(g,edge,1,21+j*1.4,z,7.2-j*1.12,.12,.12);
  for(let y of [17.2,19.7])cube(g,red,-2,y,z,44,.52,.46);
  for(let j=-24;j<20;j+=2)strut(g,edge,j,j%4?17.2:19.7,z,j+2,j%4?19.7:17.2,z,.19);
  for(let j=-24;j<=20;j+=2)cube(g,steel,j,20.42,z,.085,1.16,.085);
  cube(g,steel,-2,21,z,44,.09,.09);
  cube(g,steel,-12,13,z*.52,.072,8.2,.072);
  cube(g,steel,-14,13,z*.52,.072,8.2,.072)
 }
 for(let x of [-23,-13,1,18])cube(g,steel,x,17,0,1,.5,5.2);
 cube(g,red,10,17.6,0,8,3.5,5.6);cube(g,lightgrey,10,18.53,0,8.2,1.32,5.8);
 cube(g,yellow,-13,9,0,4.1,.67,3.15);cube(g,steel,-13,8.58,0,3.4,.25,3.1);
 cube(g,0xdfb465,-4,16.3,2.4,2.9,2.6,2.8);cube(g,0x283a44,-4,16.52,2.4,3,1.25,2.9);
 cube(g,steel,1,30,0,1,.45,5.5);
 lampGlow(23,30.3,-23,4,0xff3311,1.3,4);
 // Exhaust stack behind the east loading line.
 rod(world,0x635951,22,6,-47,2.42,13,2.42);
 for(let h of [8,10,12])rod(world,rust,22,h,-47,2.5,.76,2.5)
}
function rackRoof(x,z,w,d){
 const g=group(world,x,0,z),s=w*.5;
 for(let j of [-1,1]){
  const f=j*(d/2+.34);
  for(let k=0;k<=w;k+=2)cube(g,steel,k-s,7.22,f,.072,1.12,.072);
  for(let y of [6.85,7.32,7.77])cube(g,y===7.77?yellow:steel,0,y,f,w,.065,.065);
  for(let i of [-1,1]){
   cube(g,steel,i*(s-.25),3.35,f,.21,6.62,.23);
   cube(g,steel,i*w*.325,5.79,f,w*.24,.14,.5);
   cube(g,steel,i*w*.325,4.84,f,w*.24,.064,.12);
   for(let n=0;n<4;n++)cube(g,0x576267,i*3.59,1.46+n*.1,f,.7,.046,.1);
   cube(g,steel,i*(s-1.23),3.34,f,.14,6.68,.13);
   for(let y of [.42,2.85,5.53])cube(g,lightgrey,i*(s-1.23),y,f,.22,.097,.17);
   strut(g,steel,i*3.13,5.13,f,i*3.13,4.08,f+j*.61,.09)
  }
  cube(g,bmat(0xffde9d),0,3.91,f+j*.47,3.42,.095,.23);
  lampGlow(x,3.87,z+f+j*.72,4.5,0xffad53,.95).scale.y=1.75
 }
 for(let i of [-1,1]){
  const q=i*(s-2);
  cube(g,0x657678,q,7.33,1,2.7,1.29,2.3);
  cube(g,0x2e3940,q,8.04,1,2.91,.16,2.48);
  for(let k=0;k<6;k++)cube(g,steel,q,6.91+k*.169,2.18,2.42,.094,.1)
 }
 const q=s-1.64;for(let i of [-.32,.32])cube(g,steel,q+i,4.62,d*.5+.53,.081,6.6,.074);
 for(let y=1.52;y<7.9;y+=.36)cube(g,lightgrey,q,y,d*.5+.54,.69,.056,.056)
}
function crateKit(x,z,w,d,h){
 for(let k of [-1,1]){
  const f=z+k*(d*.5+.044);
  strut(world,0x98744c,x-w*.37,.19,f,x+w*.37,h-.19,f,.097);
  for(let i of [-1,1]){
   cube(world,0x3d3931,x+i*w*.4,h*.65,f,.18,.19,.062);
   for(let y of [.1,h-.1])cube(world,0x544d40,x+i*w*.4,y,f,.19,.14,.046)
  }
  cube(world,0xbbae8d,x+w*.18,h*.69,f,.43,.235,.032);
  for(let n=0;n<7;n++)cube(world,0x303b3a,x+w*.18-.155+n*.048,h*.71,f+k*.024,.015+.01*(n%3),.105,.01)
 }
}
function truckKit(x,z){
 const g=group(world,x,0,z),ink=0x20272a,paint=0x505d4f;
 cube(g,ink,0,.47,3.61,3.2,.31,.34);cube(g,paint,0,1.48,2.89,2.98,.17,1.24);
 cube(g,ink,0,2.14,2.36,.095,1.19,.12);cube(g,steel,0,2.74,2.44,3.19,.097,.42);
 for(let s of [-1,1]){
  cube(g,paint,s*1.53,1.15,2.38,.44,.29,1.83);cube(g,ink,s*1.46,2.21,1.6,.073,.85,1.08);
  cube(g,steel,s*1.64,2.48,2.18,.42,.067,.06);cube(g,ink,s*1.85,2.31,2.19,.14,.48,.2);
  strut(g,ink,s*.95,1.78,2.36,s*.3,2.09,2.36,.044);
  cube(g,0x787457,s*1.19,.49,3.8,.29,.19,.05);
  for(let n=0;n<5;n++)cube(g,0x384137,s*1.52,2.25,.74-n, .083,1.74,.145);
  for(let q of [-2.4,-.88,2.3]){
   rod(g,0x566359,s*1.73,.61,q,.73,.12,.73,0,0,1.57);
   rod(g,ink,s*1.78,.61,q,.38,.21,.38,0,0,1.57);
   for(let j=0;j<12;j++)cube(g,ink,s*1.57,.61+Math.cos(j*.524)*.57,q+Math.sin(j*.524)*.57,.37,.066,.16,j*.524)
  }
  cube(g,bmat(0xffdea1),s*1.15,1.09,3.585,.34,.14,.04);
  lampGlow(x+s*1.15,1.11,z+3.68,2.8,0xffce84,loadedMap===2?1.6:.64)
 }
}
const shaftGeo=new T.CylinderGeometry(.9,6.6,15.1,24,1,true);sharedGeoms.add(shaftGeo);
const shaftMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 uniforms:{dust:climate.erosion,clockSec:climate.clockSec},
 vertexShader:`varying vec3 spotWS,beamNormal;varying float height;
 void main(){
  height=uv.y;spotWS=(modelMatrix*vec4(position,1.)).xyz;
  beamNormal=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(spotWS,1.);
 }`,
 fragmentShader:`uniform sampler2D dust;uniform float clockSec;
 varying vec3 spotWS,beamNormal;varying float height;
 void main(){
  vec3 eye=cameraPosition-spotWS;
  float edge=abs(dot(normalize(eye),normalize(beamNormal)));
  float mist=texture2D(dust,spotWS.xy*.039+spotWS.z*.021+vec2(.008,-.004)*clockSec).r;
  float volume=smoothstep(0.,.73,edge)*smoothstep(.0,.15,height)*smoothstep(.35,3.,length(eye));
  float light=(.019+.125*pow(height,3.))*volume*(.55+.91*mist);
  gl_FragColor=vec4(.55,.78,1.,light);
 }`});
function nightBeam(x,z){
 const o=new T.Mesh(shaftGeo,shaftMaterial);o.position.set(x,7.6,z);world.add(o);
 lampGlow(x,15.15,z,16,0xa3dfff,1.25);
 lampGlow(x,15.15,z,23,0x88bdff,.59).scale.y=2.6
}
