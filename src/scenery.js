// Static Blender kit, indexed once per deployment. Coordinates use metres.
const kitPlacements=new Map(),buildingMats=new Map();
function scenery(name,x,y,z,yaw=0,sx=1,sy=sx,sz=sx){
 const src=glbBank.scenery?.byName.get(name);
 if(!src?.isMesh)return false;
 const list=kitPlacements.get(name)||[];
 list.push(new T.Matrix4().makeRotationY(yaw).scale(new V(sx,sy,sz)).setPosition(x,y,z));
 kitPlacements.set(name,list);return true
}
function plantPine(x,z,h){
 if(!scenery('Pine',x,-.08,z,x*.51+z,h)){
  rod(world,0x45483e,x,h*.47,z,.4,h,.4);
  piece(world,'cone',0x28483c,x,h*.78,z,h*.54,h*.85,h*.54)
 }
}
const interiorParts=new Set(['Pedestal','RollCab','OfficeTop','Keyset','Binders','StockRack','TreatmentBed','ScreenCloth','ServiceBench','PatchRack']);
const scenicBatches=[];
let fixtureMat;
function attachFixture(parent,name){
 const source=glbBank.scenery?.byName.get(name);
 if(!source?.isMesh)return false;
 if(!fixtureMat){fixtureMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.56,envMapIntensity:.57,side:T.DoubleSide});
  fixtureMat.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 trayWS;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrayWS=(modelMatrix*vec4(transformed,1.)).xyz;');
   sh.fragmentShader='varying vec3 trayWS;\n'+sh.fragmentShader;
   injectPlan(sh,'trayWS')
  }
 }
 const panel=new T.Mesh(source.geometry,fixtureMat);
 sharedGeoms.add(source.geometry);
 panel.name=name;panel.castShadow=panel.receiveShadow=true;
 parent.add(panel);
 return true
}
function attachScenery(){
 scenicBatches.length=0;
 for(const [name,matrices] of kitPlacements){
  const src=glbBank.scenery.byName.get(name);
  const foliage=name==='Reeds'||name==='Pine',sack=name==='SackRow';
  const masonry=['WardBlock','Casemate','RecordHouse','FreightWorks'].includes(name);
  const inside=interiorParts.has(name);
  const kind=inside?'furnishing':foliage?'plant':sack?'canvas':masonry?'masonry':'iron';
  if(!buildingMats.has(kind)){
   const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:inside?.091:foliage||sack||masonry?.015:.29,
    roughness:inside?.79:foliage||sack||masonry?.93:.63,side:T.DoubleSide,envMapIntensity:foliage?.23:.65});
   mat.extensions={derivatives:true};
   mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tCoast:climate.clockSec,wearMap:climate.erosion});
    const wind=foliage?`vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(.29*wp.z+.41*wp.x+tCoast*2.2)+.45*sin(wp.x*.89+tCoast*4.3);
      transformed.x+=gust*.048*position.y*min(1.,1./length(instanceMatrix[1].xyz));`:'';
    shader.vertexShader='uniform float tCoast;varying vec3 kitWS;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n'+wind+'\nkitWS=(instanceMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 kitWS;uniform sampler2D wearMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 plane=vec2(kitWS.x+.69*kitWS.z,kitWS.y-.34*kitWS.z);
     vec4 tarnish=texture2D(wearMap,plane*.62);
     diffuseColor.rgb*=.73+.44*tarnish.r+.15*tarnish.g;
     vec3 n=abs(normalize(cross(dFdx(kitWS),dFdy(kitWS))));
     vec2 face=vec2(n.z>n.x?kitWS.x:kitWS.z,kitWS.y);
     float drip=texture2D(wearMap,face*vec2(.38,.034)).r;
     diffuseColor.rgb*=mix(vec3(.71,.66,.6),vec3(1.09),smoothstep(.125,.786,drip));
     diffuseColor.rgb*=.68+.32*smoothstep(.025,.5,kitWS.y);
    `)
    if(inside)injectPlan(shader,'kitWS');
   };
   mat.customProgramCacheKey=()=>kind;
   buildingMats.set(kind,mat)
  }
  const object=new T.InstancedMesh(src.geometry,buildingMats.get(kind),matrices.length);
  sharedGeoms.add(src.geometry);object.name='Scenery_'+name;object.userData.scenic=true;
  matrices.forEach((m,i)=>object.setMatrixAt(i,m));
  if(!src.geometry.boundingSphere)src.geometry.computeBoundingSphere();
  const bounds=matrices.map(m=>{
   const b=src.geometry.boundingSphere.clone().applyMatrix4(m);
   b.radius+=foliage?.35:2.8;
   return b
  });
  object.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const range=inside?26**2:name==='Reeds'?42**2:name==='Condenser'?68**2:Infinity;
  scenicBatches.push({object,matrices,bounds,range,indices:matrices.map((_,i)=>i)});
  object.frustumCulled=false;object.castShadow=!foliage;object.receiveShadow=true;world.add(object)
 }
 kitPlacements.clear()
}
// Compact visible placements into the existing buffer, retaining nearby shadow casters.
// After a turn only changed ranges need rewriting. No allocations on the render path.
function trimScenery(camera){
 camera.updateMatrixWorld();
 renderFrustum.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(const {object,matrices,bounds,indices,range} of scenicBatches){
  let n=0,dirty=false;
  for(let i=0;i<bounds.length;i++){
   const sphere=bounds[i],d=camera.position.distanceToSquared(sphere.center);
   if(d>range || (d>144 && !renderFrustum.intersectsSphere(sphere)))continue;
   if(indices[n]!==i){indices[n]=i;object.setMatrixAt(n,matrices[i]);dirty=true}
   n++
  }
  object.count=n;object.visible=n>0;
  if(dirty)object.instanceMatrix.needsUpdate=true
 }
}
function frontage(r,H,gate){
 const {x,z,id,flip,deck}=r;
 const low=H<3.8;
 const wide=gate/1.35;
 scenery('DoorJamb',x,0,z+4.57,0,wide,1,1);
 scenery('RainHood',x,low?2.872:3.025,z+4.49,0,wide,low?.6:1,low?.797:1);
 const bay=(5.29-gate)/2;
 for(const s of [-1,1]){
  const a=x+s*(gate+bay);
  if(id!==1)scenery('Sunbreak',a,2.744,z+4.469,0,(bay-.217)/1.28,.78,.79);
  if(deck)scenery('Sunbreak',x+s*3.539,deck+2.337,z+4.454,0,.793,.85,.89);
  if(id!==4)scenery('RainLeader',x+s*(id===2?4.618:5.247),0,z+(id===2?4.947:4.726),0,1,(deck?deck+3.36:H+.12)/3.93,1);
  const units=deck?2:1;
  for(let k=0;k<units;k++)scenery('Condenser',x+5.33*s,H-.86+k*2.61,z-3.233,s*Math.PI/2,1.03);
  for(let j=0;j<4;j++){
   scenery('Reeds',x+s*(4.96-j*.498),.022,z+4.693+.036*Math.sin(j*7),.34*j,.58+.27*Math.cos(j+id),.61+.49*Math.sin(j*4+id)**2,.78);
   scenery('Reeds',x+5.428*s,.015,z-3.79+j*.513,j*1.12,.966)
  }
 }
 if(id===0||id===4)scenery('Condenser',x-3.85*flip,H-.92,z+4.48,0,.78)
}
function fenceGrass(x,z){
 for(let i=0;i<4;i++)scenery('Reeds',x+i*.496,.013,z+.061*Math.sin(i*2.6),i*.93,.56+.4*Math.cos(i*2)**2)
}
