// All short-lived effects follow the simulation clock and share geometry.
let starTex,chipMat,caseMat,shardMat,boltMat,flameLight,blastLight,brassGeo,shardSeed=1,gunSmokeSeed=2463534242;
function nextSmokeRand(){gunSmokeSeed=(Math.imul(gunSmokeSeed,1664525)+1013904223)>>>0;return gunSmokeSeed/4294967296}
function barrelSmokeWisp(pos,scale=1){
 if(!save.quality||(!mistTex&&!smokeTex))return;
 const r1=nextSmokeRand(),r2=nextSmokeRand(),r3=nextSmokeRand();
 const mat=new T.SpriteMaterial({map:mistTex||smokeTex,color:0xc9d5dc,opacity:.22*scale,transparent:true,rotation:r1*6.283,depthWrite:false});
 const vel=new V((r2-.5)*.14,.22+r3*.18,(r1-.5)*.14);
 const m=addFx(new T.Sprite(mat),pos,'burst',.68+r2*.34,{size:.038*scale,alpha:.22*scale,vel,expand:.15*scale});
 m.scale.setScalar(.038*scale)
}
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
 p.barrelHeat=Math.min(1,(p.barrelHeat||0)+((w.pellets||1)>1?.44:.2));
 if(save.quality&&p.burst>=3&&!(ads>.86&&w.power>=2))barrelSmokeWisp(pos,quiet?.72:1);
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
function smoothStep01(x){x=clamp(x,0,1);return x*x*(3-2*x)}
function bellCurve(a,s,e){
 if(a<=s||a>=e)return 0;
 const u=(a-s)/(e-s);
 return Math.sin(Math.PI*u)
}
function resetNodePose(node){
 if(!node?.userData?.homePos)return;
 node.position.copy(node.userData.homePos);
 if(node.userData.homeRot)node.rotation.copy(node.userData.homeRot)
}
function cycleWeapon(g){
 const u=g.userData,idx=u.gunIdx??(weapon?3:p?.kit??0),pistol=idx===3,shotgun=idx===4,lmg=idx===5;
 if(!u.magChecked){
  u.magChecked=true;
  const sockMag=g.getObjectByName('Socket_3')?.children[0]||null;
  const mag=sockMag||u.animMag||null;
  if(mag){u.mag=mag;u.homePos=mag.position.clone();u.homeRot=mag.rotation.clone()}
  if(u.animMag&&u.animMag!==mag&&!u.animMag.userData.homePos){u.animMag.userData.homePos=u.animMag.position.clone();u.animMag.userData.homeRot=u.animMag.rotation.clone()}
  const wpn=g.children[0];
  if(wpn){
   u.wpn=wpn;u.wpnHomeZ=wpn.position.z;
   if(u.animBolt){
    if(!u.animBolt.userData.homePos){u.animBolt.userData.homePos=u.animBolt.position.clone();u.animBolt.userData.homeRot=u.animBolt.rotation.clone()}
    u.bolt=u.animBolt;u.boltHomeZ=u.animBolt.userData.homePos.z
   }else if(boltMat&&!pistol){
    const bolt=new T.Mesh(geom.box,boltMat);
    bolt.position.set(.024,.02,-.088);bolt.scale.set(.015,.018,.074);
    bolt.castShadow=false;bolt.frustumCulled=false;
    wpn.add(bolt);u.bolt=bolt;u.boltHomeZ=-.088
   }
  }
 }
 // 1. True 3D Holographic / Reflex Collimator Parallax on Reticle_3D
 if(u.reticle3D){
  const hp=u.reticle3D.userData.homePos||(u.reticle3D.userData.homePos=u.reticle3D.position.clone());
  const w=typeof activeGun==='function'?activeGun():null;
  const px=clamp(((p?.swayX||0)*1.45-(p?.sideKick||0)*(p?.recoil||0)*1.15-(p?.vmRoll||0)*.24)*ads,-.0125,.0125);
  const py=clamp((-(p?.swayY||0)*1.45-((p?.vmPitch||0)*.34+((w?.kick||.012)*(p?.recoil||0)*1.65)))*ads,-.0095,.0095);
  u.reticle3D.position.set(hp.x+px,hp.y+py,hp.z);
  u.reticle3D.visible=ads>.08
 }
 const isReload=task?.t==='reload',a=isReload?clamp(1-task.left/task.dur,0,1):0,dry=!!task?.dry;
 const ammoNow=p?.ammo?.[pistol?1:0]??1;
 // Reset articulated nodes to rest before applying procedural offsets
 if(u.mag){u.mag.position.copy(u.homePos);u.mag.rotation.copy(u.homeRot)}
 if(u.animMag&&u.animMag!==u.mag)resetNodePose(u.animMag);
 resetNodePose(u.animHandle);
 resetNodePose(u.animShell);
 if(u.animShell)u.animShell.visible=false;
 resetNodePose(u.armL);
 resetNodePose(u.armR);

 // 2. Bolt / Slide / Pump Forend & Charging Handle kinematics
 const pumpT=shotgun&&p?elapsed-(p.pumpAt??-9):9;
 const postPump=(!isReload&&shotgun&&pumpT>.045&&pumpT<.26)?Math.sin(Math.PI*(pumpT-.045)/.215):0;
 const emptyLock=(!shotgun&&!lmg&&ammoNow===0&&(!isReload||(dry&&a<.80)))?1:0;
 let rackWave=0,handleWave=0;
 if(isReload){
  if(shotgun&&dry)rackWave=bellCurve(a,.76,.95);
  else if(lmg){rackWave=bellCurve(a,.79,.95);handleWave=rackWave}
  else if(dry){
   rackWave=a<.80?1:Math.max(0,1-(a-.80)/.05);
   handleWave=pistol?bellCurve(a,.75,.86):bellCurve(a,.72,.86)
  }
 }
 const boltTravel=shotgun?Math.max(postPump,rackWave):Math.max(p?.boltKick||0,emptyLock,rackWave);
 const maxBoltZ=pistol?.036:shotgun?.072:lmg?.062:.054;
 if(u.wpn)u.wpn.position.z=u.wpnHomeZ+(p?.boltKick||0)*(pistol?.022:.011);
 if(u.bolt){
  if(u.animBolt)resetNodePose(u.animBolt);
  u.bolt.position.z=u.boltHomeZ+boltTravel*maxBoltZ
 }
 if(u.animHandle){
  if(pistol)u.animHandle.rotation.x-=handleWave*.35;
  else u.animHandle.position.z+=handleWave*.048
 }

 // 3. Multi-Stage COD Reload Choreography (Magazines, Belt-Box, Shells & Split Left Arm)
 const armL=u.armL;
 if(isReload){
  if(shotgun){
   // SG-12: cradle receiver & feed 3 12ga shells upward through bottom loading gate, then rack pump on dry!
   const reach=smoothStep01(a/.12)*(1-smoothStep01((a-(dry?.73:.88))/.11));
   let feedLift=0,feedFwd=0;
   for(const [s0,s1] of [[.14,.31],[.33,.50],[.52,.69]]){
    const cyc=bellCurve(a,s0,s1);
    if(cyc>0){
     feedLift=cyc;feedFwd=smoothStep01((a-s0)/(s1-s0));
     if(u.animShell){
      u.animShell.visible=true;
      const sh=u.animShell.userData.homePos;
      u.animShell.position.set(sh.x+.01*(1-feedFwd),sh.y-.075*(1-cyc)+.018*feedFwd,sh.z+.03*(1-feedFwd)-.035*feedFwd)
     }
    }
   }
   const pumpRack=dry?bellCurve(a,.76,.95):0;
   if(armL){
    const hp=armL.userData.homePos,hr=armL.userData.homeRot;
    armL.position.set(
     hp.x+.042*reach,
     hp.y-.095*reach+.062*feedLift,
     hp.z+.165*reach-.038*feedLift+pumpRack*.072
    );
    armL.rotation.set(hr.x-.28*reach+.24*feedLift,hr.y+.18*reach,hr.z-.32*reach)
   }
  }else if(lmg){
   // MG-24: unlatch belt box, seat fresh box, sweep hand across top feed tray, rack side charging handle
   const pull=a<.34?smoothStep01((a-.08)/.22):a<.56?1-smoothStep01((a-.36)/.18):0;
   const slap=bellCurve(a,.52,.61);
   for(const mNode of [u.mag,u.animMag]){
    if(!mNode)continue;
    const mh=mNode===u.mag?u.homePos:mNode.userData.homePos,mr=mNode===u.mag?u.homeRot:mNode.userData.homeRot;
    mNode.position.set(mh.x-.085*pull,mh.y-.27*pull+.012*slap,mh.z+.03*pull);
    mNode.rotation.set(mr.x,mr.y,mr.z+.36*pull)
   }
   const tray=bellCurve(a,.58,.77),traySweep=clamp((a-.58)/.19,0,1);
   const rack=bellCurve(a,.79,.95);
   if(armL){
    const hp=armL.userData.homePos,hr=armL.userData.homeRot;
    const boxGrab=smoothStep01(a/.10)*(1-smoothStep01((a-.54)/.08));
    armL.position.set(
     hp.x-.05*pull+tray*(-.045+.11*traySweep)+rack*.055,
     hp.y-.08*boxGrab-.21*pull+tray*.135+rack*.04,
     hp.z+.15*boxGrab+tray*.145+rack*.21
    );
    armL.rotation.set(hr.x-.32*pull+tray*.28,hr.y+tray*(.24-.48*traySweep),hr.z-.22*boxGrab+tray*.42)
   }
  }else{
   // Rifles / SMG / DMR (0,1,2) & Pistol (3: P-12)
   const outEnd=dry?.33:.38,inStart=dry?.36:.41,inEnd=dry?.58:.68;
   const pull=a<outEnd?smoothStep01((a-.08)/(outEnd-.08)):a<inEnd?1-smoothStep01((a-inStart)/(inEnd-inStart)):0;
   const seatTap=bellCurve(a,inEnd-.05,inEnd+.06);
   const dropY=pistol?.23:.29,dropX=pistol?.035:.115;
   for(const mNode of [u.mag,u.animMag]){
    if(!mNode)continue;
    const mh=mNode===u.mag?u.homePos:mNode.userData.homePos,mr=mNode===u.mag?u.homeRot:mNode.userData.homeRot;
    mNode.position.set(mh.x-dropX*pull,mh.y-dropY*pull+.01*seatTap,mh.z+(pistol?.055:.035)*pull);
    mNode.rotation.set(mr.x+(pistol?.18:.08)*pull,mr.y,mr.z+(pistol?.16:.44)*pull)
   }
   if(armL){
    const hp=armL.userData.homePos,hr=armL.userData.homeRot;
    const toMag=smoothStep01(a/.11)*(1-smoothStep01((a-(inEnd+.02))/.10));
    const slapBolt=dry?bellCurve(a,.66,.87):0;
    armL.position.set(
     hp.x+(.038*toMag-.075*pull)+(pistol?.02:.048)*slapBolt,
     hp.y-(pistol?.055:.075)*toMag-dropY*.86*pull+.016*seatTap+(pistol?.045:.082)*slapBolt,
     hp.z+(pistol?.065:.165)*toMag+.035*pull+(pistol?.045:.205)*slapBolt
    );
    armL.rotation.set(
     hr.x-.36*pull+.18*slapBolt,
     hr.y+.14*toMag-.22*slapBolt,
     hr.z-.26*toMag+.38*slapBolt
    )
   }
  }
  return
 }

 // 4. Non-reload Left-Arm Choreography: SG-12 Post-Shot Pump, COD Tac-Sprint One-Handed Drop & Weapon Inspect Cradle
 if(armL&&p){
  const hp=armL.userData.homePos,hr=armL.userData.homeRot;
  const tac=(p.tacPose||0)*(1-ads);
  const insp=(p.inspect||0)>0?2.45-p.inspect:-1;
  const inspEnv=insp>=0?smoothStep01(insp/.26)*(1-smoothStep01((insp-2.12)/.31)):0;
  const inspFlip=insp>=0?smoothStep01((insp-1.08)/.34):0;
  if(postPump>0||tac>.005||inspEnv>.005){
   const swing=Math.sin(p.step*1.15)*tac;
   armL.position.set(
    hp.x-.085*tac+inspEnv*(.032-.075*inspFlip),
    hp.y-.255*tac+Math.abs(swing)*.032-inspEnv*(.058+.035*inspFlip),
    hp.z+postPump*.072+.165*tac+swing*.035+inspEnv*(.115+.03*inspFlip)
   );
   armL.rotation.set(
    hr.x-.46*tac+swing*.18-inspEnv*.22,
    hr.y+.22*tac+inspEnv*(.26-.44*inspFlip),
    hr.z-.32*tac+inspEnv*(.28-.52*inspFlip)
   )
  }
 }
}
