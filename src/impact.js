// All short-lived effects follow the simulation clock and share geometry.
let starTex,chipMat,caseMat,shardMat,boltMat,flameLight,blastLight,brassGeo,shardSeed=1;
const impactAxis=new V(0,0,1),sparkAxis=new V(0,1,0);
function initImpact(){
 flameLight=new T.PointLight(0xffad54,0,2.4,2);blastLight=new T.PointLight(0xff7b2e,0,14,1.5);
 scene.add(flameLight,blastLight);
 starTex=tex(256,256,c=>{
  c.translate(128,128);c.globalCompositeOperation='lighter';
  for(let i=0;i<31;i++){
   c.rotate(2.4);c.save();c.scale(i%6?.12+rand()*.54:.98,.018+rand()*.052);
   const g=c.createRadialGradient(0,0,0,0,0,126);g.addColorStop(0,'#ffffdf');g.addColorStop(.35,'#ffad3aaf');g.addColorStop(1,'#fa561200');
   c.fillStyle=g;c.fillRect(-127,-127,254,254);c.restore()
  }
 });
 const chip=tex(128,128,c=>{
  c.translate(64,64);
  for(let i=0;i<100;i++){c.rotate(1.69);c.fillStyle=i%2?'#221d19be':'#d1b5959f';c.fillRect(8+rand()*43,0,rand()*10,rand()*5)}
  for(let j=0;j<3;j++){
   c.fillStyle=['#332f29aa','#a19680','#0b0e0f'][j];c.beginPath();
   for(let i=0;i<33;i++){let r=[36,26,18][j]+rand()*9;c.lineTo(Math.cos(i*.19635)*r,Math.sin(i*.19635)*r)}
   c.fill()
  }
 });
 chipMat=new T.MeshBasicMaterial({map:chip,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
 brassGeo=new T.LatheGeometry([[0,-.5],[.5,-.5],[.5,-.43],[.39,-.42],[.39,-.37],[.49,-.35],[.48,.22],[.34,.33],[.34,.5],[.27,.5],[.27,.33],[0,.28]].map(v=>new T.Vector2(...v)),12);
 caseMat=new T.MeshStandardMaterial({color:0xebac50,metalness:.85,roughness:.27,emissive:0x4a2202});
 shardMat=new T.MeshStandardMaterial({color:0x2a3d4a,metalness:.62,roughness:.32,emissive:0x164a5e});
 boltMat=new T.MeshStandardMaterial({color:0x9aa6ad,metalness:.88,roughness:.24})
}
// The simulation keeps individual lifetimes. Render one draw per material instead of per fragment.
const fxBatches=new Map(),fxSpare=new Map(),sparkDir=new V();
function prepareParts(){
 // Upload the instance buffers during deployment so the first round needs no new instanced shaders.
 for(const [shape,material,limit] of [[geom.box,flashMat,160],[geom.box,sparkMat,160],[flat,chipMat,220],[brassGeo,caseMat,52],[geom.box,shardMat,96]]){
  if(fxBatches.has(material))continue;
  const part=instancePart(shape,material,limit);
  fxSpare.get(material).push(part);
  part.batch.userData.warm=true
 }
}
function instancePart(geometry,material,limit){
 if(!fxBatches.has(material)){
  const batch=new T.InstancedMesh(geometry,material,limit);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;batch.count=0;
  fxBatches.set(material,batch);fxSpare.set(material,[])
 }
 const part=fxSpare.get(material).pop()||new T.Object3D();
 part.quaternion.identity();part.scale.setScalar(1);
 part.batch=fxBatches.get(material);
 return part
}
function flushParts(){
 for(const batch of fxBatches.values())batch.count=0;
 for(let j=effects.length-1;j>=0;j--){
  const part=effects[j].mesh,batch=part.batch;
  if(!batch||batch.count>=batch.instanceMatrix.count)continue;
  part.updateMatrix();batch.setMatrixAt(batch.count++,part.matrix)
 }
 for(const batch of fxBatches.values()){
  if(batch.userData.warm){
   batch.userData.warm=false;
   if(!batch.count)batch.setMatrixAt(batch.count++,new T.Matrix4().makeTranslation(0,-1000,0))
  }
  batch.visible=batch.count>0;
  if(!batch.visible)continue;
  if(batch.parent!==fxGroup)fxGroup.add(batch);
  batch.instanceMatrix.needsUpdate=true
 }
}
function addFx(mesh,pos,kind,time,opts={}){
 mesh.position.copy(pos);if(!mesh.batch)fxGroup.add(mesh);effects.push({mesh,kind,time,life:time,...opts});return mesh
}
function spriteBurst(pos,map,color,size,time,alpha,vel=null,add=true,expand=0){
 const mat=new T.SpriteMaterial({map,color,opacity:alpha,transparent:true,blending:add?T.AdditiveBlending:T.NormalBlending,rotation:Math.random()*6.28,depthWrite:false,toneMapped:false});
 const m=addFx(new T.Sprite(mat),pos,'burst',time,{size,alpha,vel,expand});m.scale.setScalar(size);return m
}
function flashAt(pos,scale){
 spriteBurst(pos,starTex,0xffc167,scale,.067,.98);
 spriteBurst(pos,haloTex,0xff9c3a,scale*2.1,.094,.86);
 spriteBurst(pos,smokeTex,0xfff4c9,scale*.25,.054,.96)
}
function muzzleShot(w){
 const gun=models[weapon?3:p.kit],pos=gun.userData.flare.getWorldPosition(new V());
 const quiet=w.quiet||w.fit?.[1]===1,sc=(weapon?.106:.147)*(1-ads*.66)*(.8+Math.random()*.38);
 if(!(ads>.86&&w.power>=2)){
  if(!quiet)flashAt(pos,sc);
  if(save.quality)spriteBurst(pos,mistTex,0xe5ddd2,.052,.44,quiet?.12:.46,new V(.08,.14,0),false,.106)
 }
 flameLight.position.copy(pos);flameLight.intensity=quiet?0:2.65;
 const forward=cam.getWorldDirection(new V());
 if(save.quality){
  const origin=new V(.04,.018,-.109).applyMatrix4(gun.matrixWorld);
  const vel=new V(1.12+Math.random()*.67,.6+Math.random()*.45,-.31-Math.random()*.4).applyQuaternion(cam.quaternion);
  const m=addFx(instancePart(brassGeo,caseMat,52),origin,'case',2.25,{vel,spin:22+Math.random()*31});
  m.scale.set(.006,.019,.006);m.quaternion.copy(cam.quaternion);m.rotateX(1.1);
 }
 return ads>.76?cam.position.clone().addScaledVector(forward,.85):pos
}
function impactMark(pos,dir){
 const normal=new V(0,1,0);let offset=.035;
 if(pos.y>.002){
  let matched=false;
  for(const b of solids){
   if(pos.x<b.l-.002||pos.x>b.r+.002||pos.z<b.t-.002||pos.z>b.b+.002||pos.y<b.lo-.002||pos.y>b.h+.002)continue;
   for(const [val,x,y,z] of [[pos.x-b.l,-1,0,0],[pos.x-b.r,1,0,0],[pos.z-b.t,0,0,-1],[pos.z-b.b,0,0,1],[pos.y-b.h,0,1,0],[pos.y-b.lo,0,-1,0]]){
    if(Math.abs(val)<.002&&x*dir.x+y*dir.y+z*dir.z<0){normal.set(x,y,z);matched=true;offset=b.h===3.1||b.h===6.2?.126:.025;break}
   }
   if(matched)break
  }
  if(!matched)return
 }
 const m=addFx(instancePart(flat,chipMat,220),pos.clone().addScaledVector(normal,offset),'chip',save.quality?16:4);
 m.quaternion.setFromUnitVectors(impactAxis,normal);m.rotateZ(Math.random()*6);m.scale.setScalar(.113+Math.random()*.045)
}
function fragments(pos,count,power){
 const n=save.quality?count:Math.ceil(count*.36);
 for(let i=0;i<n;i++){
  const r=Math.random()*power,theta=Math.random()*6.28;
  const vel=new V(Math.cos(theta)*r,Math.random()*power,Math.sin(theta)*r);
  const m=addFx(instancePart(geom.box,i%3?flashMat:sparkMat,160),pos,'ember',.11+Math.random()*Math.min(.68,power*.066),{vel});
  m.scale.set(.012,.05,.012)
 }
}
function armorShards(pos,count=12){
 const n=save.quality?count:Math.ceil(count*.5);
 if(p)p.lastArmorShatter=elapsed;
 for(let i=0;i<n;i++){
  shardSeed=(Math.imul(shardSeed,1664525)+1013904223)>>>0;
  const u1=shardSeed/4294967296;
  shardSeed=(Math.imul(shardSeed,1664525)+1013904223)>>>0;
  const u2=shardSeed/4294967296;
  const theta=i*2.39996+u1*.7,spd=1.9+u2*3.4;
  const vel=new V(Math.cos(theta)*spd,1.1+u1*2.6,Math.sin(theta)*spd);
  const m=addFx(instancePart(geom.box,shardMat,96),pos,'shard',.62+u2*.38,{vel,spin:14+u1*24});
  m.scale.set(.036+u1*.018,.048+u2*.02,.011);
  m.rotation.set(u1*3.1,theta,u2*3.1)
 }
}
function detonate(pos,size=1){
 const center=pos.clone();center.y+=.39;
 blastLight.position.copy(center);blastLight.intensity=19*size;blastLight.distance=15*size;
 flashAt(center,5*size);fragments(center,47,12*size);
 spriteBurst(center,haloTex,0xff8d25,11*size,.42,1);
 for(let i=0;i<(save.quality?16:7);i++){
  const a=i*2.4,v=new V(Math.sin(a),Math.random()*1.75,Math.cos(a)).multiplyScalar(size*(1+Math.random()*2.4));
  spriteBurst(center,mistTex,i%2?0xff7018:0xffce63,1.37*size,.27+Math.random()*.47,1.55,v.clone().multiplyScalar(1.48),true,2.64*size);
  spriteBurst(center,mistTex,i%2?0x333539:0x68605b,1.13*size,1.32+Math.random()*1.58,1.2,v,false,5.3*size)
 }
 const ring=new T.Mesh(new T.RingGeometry(.95,1,56),new T.MeshBasicMaterial({color:0xffd398,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;addFx(ring,new V(pos.x,.078,pos.z),'pressure',.32,{ring:true,maxR:7.7*size})
}
function animateImpact(e,d){
 const k=e.life/e.time,m=e.mesh;
 if(e.kind==='burst'){
  if(e.vel)m.position.addScaledVector(e.vel,d);
  m.scale.setScalar(e.size+(1-k)*e.expand);m.material.opacity=e.alpha*k;
  if(e.expand)m.material.rotation+=d*.47
 }else if(e.kind==='case'||e.kind==='ember'||e.kind==='shard'){
  const v=e.vel;v.y-=9.81*d;m.position.addScaledVector(v,d);
  const floorY=e.kind==='shard'?.024:.048;
  if(m.position.y<floorY){
   if(e.kind==='case'&&!e.bounced){e.bounced=true;if(typeof shellClink==='function')shellClink(Math.abs(v.y))}
   m.position.y=floorY;v.y=Math.abs(v.y)*.34;v.x*=.68;v.z*=.68;
   if(e.spin)e.spin*=.48
  }
  if(e.kind==='case'||e.kind==='shard'){m.rotateZ(d*e.spin);m.rotateX(d*e.spin*.72)}
  else{m.quaternion.setFromUnitVectors(sparkAxis,sparkDir.copy(v).normalize());m.scale.set(.017*k,.018*v.length()*k,.017*k)}
 }else if(e.kind==='pressure'){m.scale.setScalar((1-k*k)*e.maxR);m.material.opacity=k*.55}
}
function cycleWeapon(g){
 const u=g.userData;
 if(!u.magChecked){
  u.magChecked=true;const mag=g.getObjectByName('Socket_3')?.children[0];
  if(mag){u.mag=mag;u.homePos=mag.position.clone();u.homeRot=mag.rotation.clone()}
  const wpn=g.children[0];
  if(wpn){
   u.wpn=wpn;u.wpnHomeZ=wpn.position.z;
   if(boltMat&&!weapon){
    const bolt=new T.Mesh(geom.box,boltMat);
    bolt.position.set(.024,.02,-.088);bolt.scale.set(.015,.018,.074);
    bolt.castShadow=false;bolt.frustumCulled=false;
    wpn.add(bolt);u.bolt=bolt;u.boltHomeZ=-.088
   }
  }
 }
 const rack=task?.t==='reload'?Math.sin(Math.PI*clamp((1-task.left/task.dur-.74)/.22,0,1)):0;
 const blow=Math.max(p?.boltKick||0,rack);
 if(u.wpn)u.wpn.position.z=u.wpnHomeZ+blow*(weapon?.026:.012);
 if(u.bolt)u.bolt.position.z=u.boltHomeZ+blow*.058;
 if(!u.mag)return;
 const a=task?.t==='reload'?clamp(1-task.left/task.dur,0,1):0;
 const k=Math.sin(Math.PI*clamp((a-.12)/.48,0,1));
 u.mag.position.copy(u.homePos);u.mag.rotation.copy(u.homeRot);
 u.mag.position.y-=.26*k;u.mag.position.x-=.118*k;u.mag.rotation.z+=.46*k
}
