// Riptide v4.0 Pillar 2 — Tactical Corner Leaning (Z/E), 3 Throwables (Frag/Smoke/Flash),
// Fast Stealth Combat Knife (3/K), Scoped Hold-Breath (Shift), 3D Green Tactical Laser (J) & Spatial Footsteps.

let tacSeed=0x51f2a9c3,tacticalThrows=[],smokeClouds=[],knifeGroup=null,knifeTrail=null;
let laserGroup=null,laserBeam=null,laserLine=null,laserDot=null,laserHalo=null,flashBangLight=null,tacFootSide=1;

const TAC_MAX_LEAN=.36,TAC_HEAD_MARGIN=.26,TAC_MAX_BREATH=4.5;
const TAC_THROW_NAMES=['破片手雷','战术封烟弹','震撼闪光弹'];
const TAC_THROW_SHORT=['破片','封烟','闪光'];
const TAC_THROW_COLS=['#ffb469','#92f0d2','#7ef2ff'];

function tacRand(){
 tacSeed=(Math.imul(tacSeed,1664525)+1013904223)>>>0;
 return tacSeed/4294967296
}

function buildKnifeGroup(){
 if(knifeGroup)return knifeGroup;
 const g=new T.Group();
 // Gloved tactical forearm & reverse-grip fist
 const arm=new T.Group();
 const sleeveMat=new T.MeshStandardMaterial({color:0x2f3d44,roughness:.78,metalness:.08});
 const cuffMat=new T.MeshStandardMaterial({color:0x182026,roughness:.62,metalness:.24});
 const gloveMat=new T.MeshStandardMaterial({color:0x1d252a,roughness:.66,metalness:.16});
 const handleMat=new T.MeshStandardMaterial({color:0x1a2026,roughness:.48,metalness:.45});
 const guardMat=new T.MeshStandardMaterial({color:0x2b353e,roughness:.34,metalness:.82});
 const bladeMat=new T.MeshStandardMaterial({color:0x8fa1ad,roughness:.22,metalness:.92});
 const edgeMat=new T.MeshStandardMaterial({color:0xdce8f0,roughness:.14,metalness:.96,emissive:0x101a20});
 const goldMat=new T.MeshStandardMaterial({color:0xdba642,roughness:.28,metalness:.88});

 const mk=(parent,geo,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
  const o=new T.Mesh(geo,m);
  o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);
  o.castShadow=o.receiveShadow=false;o.frustumCulled=false;
  parent.add(o);return o
 };

 // Forearm sweeping in from lower-right
 mk(arm,geom.rod,sleeveMat,.14,-.17,.16,.092,.34,.086,.72,-.28,.54);
 mk(arm,geom.rod,cuffMat,.045,-.055,.045,.096,.052,.092,.72,-.28,.54);
 mk(arm,geom.box,basic(0x5effb8),.056,-.042,.032,.036,.012,.018,.72,-.28,.54);
 mk(arm,geom.orb,gloveMat,.006,-.008,0,.108,.096,.116);
 for(let i=0;i<4;i++){
  mk(arm,geom.box,cuffMat,-.028+.016*i,.012-.008*i,-.042,.022,.068,.034,.18,.12,-.18)
 }
 g.add(arm);

 // Reverse-grip / CQB forward-canted dark-titanium combat knife
 const knife=new T.Group();
 knife.position.set(-.008,.012,-.018);
 knife.rotation.set(.18,.22,-.32);
 // Pommel ring
 const ring=new T.Mesh(new T.TorusGeometry(.019,.0045,8,18),goldMat);
 ring.position.set(0,.076,0);ring.rotation.y=Math.PI/2;ring.castShadow=false;ring.frustumCulled=false;
 knife.add(ring);
 // Contoured G10 handle + grip ribs
 mk(knife,geom.box,handleMat,0,.018,0,.022,.108,.032);
 for(let i=-2;i<=2;i++)mk(knife,geom.box,guardMat,0,.018+i*.018,0,.0245,.006,.034);
 // Crossguard
 mk(knife,geom.box,guardMat,0,-.04,0,.028,.012,.062);
 mk(knife,geom.box,goldMat,0,-.034,0,.029,.004,.044);
 // Tanto combat blade + fuller groove + razor bevel + tip
 mk(knife,geom.box,bladeMat,0,-.138,-.002,.0075,.186,.031);
 mk(knife,geom.box,cuffMat,0,-.118,.003,.0086,.122,.009);
 mk(knife,geom.box,edgeMat,0,-.138,-.0155,.0035,.184,.008);
 const tip=mk(knife,geom.cone,edgeMat,0,-.252,-.005,.008,.052,.031,Math.PI,0,0);
 tip.frustumCulled=false;

 // Subtle translucent slash arc ribbon
 const trailMat=new T.MeshBasicMaterial({color:0xbef7ff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 knifeTrail=new T.Mesh(flat,trailMat);
 knifeTrail.position.set(0,-.16,-.03);
 knifeTrail.scale.set(.055,.24,1);
 knifeTrail.rotation.y=.55;
 knifeTrail.frustumCulled=false;
 knife.add(knifeTrail);

 g.add(knife);
 g.visible=false;
 knifeGroup=g;
 return g
}

function buildLaserGroup(){
 if(laserGroup)return laserGroup;
 const g=new T.Group();
 const beamMat=new T.MeshBasicMaterial({color:0x4dff9e,transparent:true,opacity:.38,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false});
 laserBeam=new T.Mesh(geom.rod,beamMat);
 laserBeam.castShadow=laserBeam.receiveShadow=false;
 laserBeam.frustumCulled=false;
 g.add(laserBeam);

 const lineGeo=new T.BufferGeometry().setFromPoints([new V(0,0,0),new V(0,0,-1)]);
 const lineMat=new T.LineBasicMaterial({color:0xbaffdf,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false});
 laserLine=new T.Line(lineGeo,lineMat);
 laserLine.frustumCulled=false;
 g.add(laserLine);

 const dotMat=new T.MeshBasicMaterial({color:0xd8ffea,transparent:true,opacity:.96,depthWrite:false,fog:false,toneMapped:false});
 laserDot=new T.Mesh(geom.orb,dotMat);
 laserDot.scale.setScalar(.028);
 laserDot.castShadow=laserDot.receiveShadow=false;
 laserDot.frustumCulled=false;
 g.add(laserDot);

 const haloMat=new T.SpriteMaterial({map:typeof haloTex!=='undefined'&&haloTex?haloTex:smokeTex,color:0x4dff9e,transparent:true,opacity:.78,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false});
 laserHalo=new T.Sprite(haloMat);
 laserHalo.scale.setScalar(.16);
 laserHalo.frustumCulled=false;
 g.add(laserHalo);

 g.visible=false;
 laserGroup=g;
 return g
}

function clearTacticalEntities(){
 for(let i=tacticalThrows.length-1;i>=0;i--){
  tacticalThrows[i].mesh?.removeFromParent()
 }
 tacticalThrows.length=0;
 for(let i=smokeClouds.length-1;i>=0;i--){
  const cl=smokeClouds[i];
  if(cl.sprites)for(const s of cl.sprites)s.mesh?.material?.dispose?.();
  cl.group?.removeFromParent()
 }
 smokeClouds.length=0;
 if(flashBangLight)flashBangLight.intensity=0
}

function initRaidTactics(){
 clearTacticalEntities();
 if(!p)return;
 p.lean=0;
 p.leanDir=0;
 p.throwKind=0;
 p.smokes=1;
 p.flashes=1;
 p.melee=0;
 p.meleeHit=false;
 p.breath=TAC_MAX_BREATH;
 p.holdingBreath=false;
 p.breathLock=0;
 p.laser=false;
 p.flashGlaze=0;
 p._camLeanAt=-1;
 if(typeof cam!=='undefined'&&cam){
  buildKnifeGroup();
  if(knifeGroup.parent!==cam)cam.add(knifeGroup);
  knifeGroup.visible=false
 }
 if(typeof fxGroup!=='undefined'&&fxGroup){
  buildLaserGroup();
  if(laserGroup.parent!==fxGroup)fxGroup.add(laserGroup);
  laserGroup.visible=false
 }
 if(typeof scene!=='undefined'&&scene&&!flashBangLight){
  flashBangLight=new T.PointLight(0xdffbff,0,22,1.5);
  scene.add(flashBangLight)
 }
}

function buildThrowCanister(kind){
 const g=new T.Group();
 if(kind===1){
  // M18 Olive-Grey Tactical Smoke Canister
  rod(g,0x576358,0,0,0,.115,.24,.115);
  rod(g,0x232c30,0,.122,0,.118,.024,.118);
  rod(g,0x232c30,0,-.122,0,.118,.024,.118);
  rod(g,0x8be2c4,0,.025,0,.119,.048,.119);
  cube(g,0x9aa8ad,0,.155,0,.048,.045,.048);
  cube(g,0x374349,.055,.04,0,.018,.18,.028)
 }else{
  // M84 Vented Stun Flashbang Canister
  rod(g,0x323e46,0,0,0,.106,.22,.106);
  rod(g,0x7ef2ff,0,.052,0,.112,.032,.112);
  rod(g,0x7ef2ff,0,-.052,0,.112,.032,.112);
  rod(g,0xd4ad53,0,.126,0,.056,.048,.056);
  cube(g,0x8e9da6,.052,.03,0,.016,.165,.026)
 }
 g.traverse(o=>{if(o.isMesh)o.castShadow=false});
 fxGroup.add(g);
 return g
}

function tacticsKeyDown(k){
 if(!p||mode!=='play')return false;
 if(k==='Digit4'){
  p.throwKind=((p.throwKind||0)+1)%3;
  mechanical(.38);
  sound(1680,.045,.085,'triangle',2240);
  notice('已切换投掷物 · '+TAC_THROW_NAMES[p.throwKind],TAC_THROW_COLS[p.throwKind]);
  return true
 }
 if(k==='Digit3'||k==='KeyK'){
  if(!task&&!p.vault&&(p.melee||0)<=0)startMeleeSlash();
  return true
 }
 if(k==='KeyJ'){
  p.laser=!p.laser;
  sound(p.laser?1940:1320,.042,.09,'sine',p.laser?2580:910);
  sound(620,.03,.065,'triangle',420);
  notice('战术绿激光 · '+(p.laser?'已开启':'已关闭'),p.laser?'#5effa3':'#b4ccd8');
  return true
 }
 return false
}

function startMeleeSlash(){
 if(!p||mode!=='play'||task||p.vault||(p.melee||0)>0)return false;
 p.melee=.38;
 p.meleeHit=false;
 p.inspect=0;
 p.tacSprint=0;
 p.tacPending=0;
 shoot=false;
 firing=Math.max(firing,.34);
 sound(3360,.048,.085,'triangle',1780);
 sound(1420,.13,.19,'noise',0,.028);
 sound(255,.11,.13,'sine',92,.032);
 return true
}

function resolveMeleeStrike(){
 if(!p)return;
 const ox=p.x,oy=p.y+p.eye,oz=p.z;
 const fwd=cam?cam.getWorldDirection(new V()):new V(Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch)).normalize();
 const hFx=Math.sin(p.yaw),hFz=-Math.cos(p.yaw);
 const eyeOrig=new V(ox,oy,oz);

 let bestFoe=null,bestScore=-1,bestD2=0;
 for(const e of foes){
  if(!e||e.hp<=0)continue;
  const dx=e.x-p.x,dz=e.z-p.z,d2=Math.hypot(dx,dz);
  if(d2>2.45)continue;
  const ef=e.floor||0;
  if(Math.abs(ef-(p.floor||0))>1.45||Math.abs(p.y-ef)>1.75)continue;
  const to3=new V(dx,(ef+1.36)-oy,dz),len3=to3.length()||1;
  const dot3=to3.dot(fwd)/len3;
  const dot2=d2>.05?(dx*hFx+dz*hFz)/d2:1;
  const dot=Math.max(dot3,dot2);
  if(dot<=.42)continue;
  if(wall(eyeOrig,to3.clone().normalize(),len3)<len3-.16)continue;
  const sc=dot/(.55+d2);
  if(sc>bestScore){bestScore=sc;bestFoe=e;bestD2=d2}
 }

 if(bestFoe){
  p.safe=false;
  const toEx=bestD2>.02?(bestFoe.x-p.x)/bestD2:hFx;
  const toEz=bestD2>.02?(bestFoe.z-p.z)/bestD2:hFz;
  const eFx=Math.sin(bestFoe.yaw||0),eFz=-Math.cos(bestFoe.yaw||0);
  const backstab=(toEx*eFx+toEz*eFz)>-.12;
  const stealth=(bestFoe.aware<=0)||((bestFoe.stunned||0)>0)||backstab;
  const dmg=stealth?260:125;
  const prevHp=bestFoe.hp,prevPlate=bestFoe.plate||0;
  if(!stealth&&bestFoe.plate>0)bestFoe.plate=Math.max(0,bestFoe.plate-26);
  const hitPt=new V(mix(p.x,bestFoe.x,.72),(bestFoe.floor||0)+(stealth?1.54:1.32),mix(p.z,bestFoe.z,.72));
  const broke=prevPlate>0&&!bestFoe.plate;
  if(typeof markReaction==='function')markReaction(bestFoe,fwd,hitPt,stealth,{kick:.036,pellets:1},broke);
  injure(bestFoe,dmg,stealth,true);
  const dealt=prevHp-Math.max(0,bestFoe.hp);
  p.confirm={loss:dealt,wear:prevPlate-(bestFoe.plate||0),hits:1,kills:bestFoe.hp<=0?1:0,point:hitPt,enemy:bestFoe,head:stealth,broke,total:dealt,at:elapsed};
  puff(hitPt.x,hitPt.y,hitPt.z,stealth?0x8e2420:0x94bfd4,bestFoe.hp<=0?1.06:.64,.25);
  sparks(hitPt,stealth?4:8,stealth?3.2:4.6);
  p.vmPitchVel=(p.vmPitchVel||0)-.52;
  p.vmRollVel=(p.vmRollVel||0)+.38;
  if(stealth){
   p.stamina=clamp((p.stamina||0)+18,0,100);
   sound(540,.075,.21,'noise');
   sound(162,.11,.25,'sine',50);
   sound(2460,.058,.11,'triangle',1140,.01);
   notice('◆ 寂静暗杀 · 未惊动周边巡逻',green)
  }else{
   sound(2820,.065,.23,'triangle',940);
   sound(710,.085,.25,'noise');
   sound(146,.1,.23,'sine',48);
   for(const o of foes)if(o!==bestFoe&&o.hp>0&&dist(p,o)<6.5){o.aware=Math.max(o.aware,3.5);o.last={x:p.x,z:p.z}}
  }
  return
 }

 if(practice&&Array.isArray(practice.targets)){
  for(const tg of practice.targets){
   const dx=tg.x-p.x,dz=tg.z-p.z,d2=Math.hypot(dx,dz);
   if(d2>2.65)continue;
   const dot=d2>.05?(dx*hFx+dz*hFz)/d2:1;
   if(dot<=.38)continue;
   practice.shots++;practice.hits++;
   const wear=Math.min(tg.dur,32);tg.dur=Math.max(0,tg.dur-wear);
   practice.lastImpact={loss:125,wear,hits:1,bull:true,tag:tg.dur<=0?'破甲':'快刀斩击',dur:tg.dur};
   hitTime=.22;hitType='head';
   const pt=new V(tg.x,1.54,tg.z+.04);
   sparks(pt,7,4.2);
   sound(2640,.07,.22,'triangle',1120);sound(420,.08,.18,'sine',150);
   break
  }
 }
}

function tossTactical(){
 if(!p)return false;
 const kind=p.throwKind||0;
 if(kind===0)return false;
 if(task||p.swap>0){notice('动作完成后再投掷');return true}
 if(kind===1){
  if((p.smokes||0)<=0){
   sound(280,.085,.12,'triangle',185);
   notice('战术封烟弹已耗尽 · 按 4 切换投掷物','#ff9e64');
   return true
  }
  p.inspect=0;p.safe=false;p.smokes--;
  const mesh=buildThrowCanister(1);
  mesh.position.set(p.x,p.eye+p.y,p.z);
  const vel=cam.getWorldDirection(new V()).multiplyScalar(16.5);vel.y+=4.3;
  tacticalThrows.push({kind:1,mesh,vel,life:1.35,wispAt:0});
  mechanical(.42);sound(3100,.12,.2,'noise');
  return true
 }
 if(kind===2){
  if((p.flashes||0)<=0){
   sound(280,.085,.12,'triangle',185);
   notice('震撼闪光弹已耗尽 · 按 4 切换投掷物','#ff9e64');
   return true
  }
  p.inspect=0;p.safe=false;p.flashes--;
  const mesh=buildThrowCanister(2);
  mesh.position.set(p.x,p.eye+p.y,p.z);
  const vel=cam.getWorldDirection(new V()).multiplyScalar(17.5);vel.y+=4.4;
  tacticalThrows.push({kind:2,mesh,vel,life:1.15,wispAt:0});
  mechanical(.45);sound(3350,.11,.2,'noise');
  return true
 }
 return false
}

function popSmokeCloud(pos){
 const grp=new T.Group();
 grp.position.set(pos.x,pos.y,pos.z);
 fxGroup.add(grp);
 // Resting spent canister
 rod(grp,0x525d53,0,.06,0,.1,.22,.1,Math.PI/2,.4,.2);
 const sprites=[],mapTex=(typeof mistTex!=='undefined'&&mistTex)||smokeTex;
 const count=typeof save!=='undefined'&&save.quality?20:11;
 const shades=[0xd8e3e8,0xc4d2d9,0xe4eef2,0xb6c5cd];
 for(let i=0;i<count;i++){
  const u1=tacRand(),u2=tacRand(),u3=tacRand();
  const ang=i*2.39996+u1*.55,rad=(.22+.78*Math.sqrt((i+.5)/count))*4.35;
  const ox=Math.cos(ang)*rad,oz=Math.sin(ang)*rad,oy=.72+u2*2.45+(1-rad/4.6)*.85;
  const mat=new T.SpriteMaterial({
   map:mapTex,
   color:shades[i%shades.length],
   transparent:true,
   opacity:0,
   rotation:u3*6.283,
   depthWrite:false
  });
  const sp=new T.Sprite(mat);
  sp.position.set(ox*.18,oy*.25,oz*.18);
  const baseScale=3.2+u1*2.4;
  sp.scale.setScalar(baseScale*.22);
  sp.frustumCulled=false;
  grp.add(sp);
  sprites.push({mesh:sp,ox,oy,oz,scale:baseScale,spin:(u2-.5)*.38,phase:u3*6.283,alpha:.54+u1*.22})
 }
 smokeClouds.push({x:pos.x,y:pos.y,z:pos.z,r:5.6,life:14,max:14,group:grp,sprites});
 sound(410,.11,.22,'triangle',155);
 sound(2350,.85,.26,'noise');
 sound(1220,1.3,.2,'noise',1220,.16);
 notice('☁ 战术烟幕已展开 · 遮蔽敌方视线 14 秒','#92f0d2')
}

function detonateFlashbang(pos){
 const center=pos.clone();center.y+=.32;
 if(flashBangLight){
  flashBangLight.position.copy(center);
  flashBangLight.intensity=24;
  flashBangLight.distance=18
 }
 const hTex=(typeof haloTex!=='undefined'&&haloTex)||smokeTex;
 if(typeof spriteBurst==='function'){
  if(typeof starTex!=='undefined'&&starTex)spriteBurst(center,starTex,0xffffff,6.2,.14,1,null,true,2.4);
  spriteBurst(center,hTex,0x9ef8ff,12.5,.28,.96,null,true,4.5);
  spriteBurst(center,smokeTex,0xe8ffff,2.4,.55,.65,new V(0,.6,0),false,3.2)
 }
 const ring=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0x9ef8ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.position.set(pos.x,pos.y+.08,pos.z);fxGroup.add(ring);
 effects.push({mesh:ring,maxR:11.2,time:.28,life:.28,ring:true});

 sound(195,.46,.9,'triangle',38);
 sound(2950,.52,.82,'noise');
 sound(3860,.62,.15,'sine',2940,.035);

 const losOrig=new V(pos.x,pos.y+.25,pos.z);
 let stunnedCount=0;
 for(const e of foes){
  if(!e||e.hp<=0)continue;
  const d2=Math.hypot(e.x-pos.x,e.z-pos.z),dy=Math.abs(((e.floor||0)+1.45)-pos.y),d3=Math.hypot(d2,dy);
  if(d3>11.5)continue;
  const losDir=new V(e.x-losOrig.x,((e.floor||0)+1.52)-losOrig.y,e.z-losOrig.z),losLen=losDir.length();
  const hasLOS=losLen<.06||wall(losOrig,losDir.normalize(),losLen)>=losLen-.12;
  if(!hasLOS&&d3>=4.5)continue;
  const dur=e.boss?2.8:4.4;
  e.stunned=Math.max(e.stunned||0,dur);
  e._prevStun=e.stunned;
  e.flinch=Math.max(e.flinch||0,.35);
  e.fire=Math.max(e.fire||0,e.stunned);
  e.seen=false;
  if(e.actions?.Flinch&&typeof setEnemyAnim==='function')setEnemyAnim(e,'Flinch',.04,.75);
  stunnedCount++
 }

 if(p&&cam){
  const pd=Math.hypot(p.x-pos.x,p.z-pos.z);
  if(pd<6.8){
   const toF=new V(pos.x-cam.position.x,center.y-cam.position.y,pos.z-cam.position.z),fl=toF.length()||1;
   const look=toF.clone().divideScalar(fl).dot(cam.getWorldDirection(new V()));
   if(look>.25&&wall(cam.position,toF.normalize(),fl)>=fl-.12){
    p.flashGlaze=Math.max(p.flashGlaze||0,clamp((1-pd/7.2)*look*.55,.12,.45))
   }
  }
 }

 if(stunnedCount>0){
  hitTime=Math.max(hitTime,.24);hitType='hit';
  notice('⚡ 震撼闪光命中 · 致盲压制 '+stunnedCount+' 名敌军','#7ef2ff')
 }
}

function smokeBlocksSight(a,b,hA,hB){
 if(!smokeClouds.length||!a||!b)return false;
 const ay=hA!==undefined?hA:(a===p?(p.y||0)+(p.eye||1.56):(a.y||a.floor||0)+1.56);
 const by=hB!==undefined?hB:(b===p?(p.y||0)+(p.eye||1.56):(b.y||b.floor||0)+1.56);
 const dx=b.x-a.x,dy=by-ay,dz=b.z-a.z;
 const lenSq=dx*dx+dy*dy+dz*dz;
 for(let i=0;i<smokeClouds.length;i++){
  const c=smokeClouds[i];
  if(c.life<=0)continue;
  const rad=c.life<.45?5.4*(c.life/.45):5.4;
  const cx=c.x,cy=(c.y||0)+1.35,cz=c.z;
  const t=lenSq>1e-6?clamp(((cx-a.x)*dx+(cy-ay)*dy+(cz-a.z)*dz)/lenSq,0,1):0;
  const px=a.x+dx*t-cx,py=ay+dy*t-cy,pz=a.z+dz*t-cz;
  if(px*px+py*py+pz*pz<=rad*rad)return true
 }
 return false
}

function restockTactical(){
 if(p){
  p.smokes=(p.smokes||0)+1;
  p.flashes=(p.flashes||0)+1
 }
}

function tacticalSpreadScale(){
 if(!p)return 1;
 if(p.holdingBreath)return .65;
 if(p.laser&&ads<.5)return .82;
 return 1
}

function computeMaxLean(sgn){
 const oy=p.y+p.eye;
 const rx=Math.cos(p.yaw)*sgn,rz=Math.sin(p.yaw)*sgn;
 const fx=Math.sin(p.yaw),fz=-Math.cos(p.yaw);
 const dir=new V(rx,0,rz);
 let hit=.76;
 for(const off of [0,.12,-.12]){
  const orig=new V(p.x+fx*off,oy,p.z+fz*off);
  hit=Math.min(hit,wall(orig,dir,.76));
  if(typeof storeyHit==='function')hit=Math.min(hit,storeyHit(orig,dir,hit))
 }
 return clamp(hit-TAC_HEAD_MARGIN,0,TAC_MAX_LEAN)
}

function tickTactics(d){
 if(!p)return;
 if(flashBangLight&&flashBangLight.intensity>0){
  flashBangLight.intensity*=Math.exp(-d*14);
  if(flashBangLight.intensity<.02)flashBangLight.intensity=0
 }
 if((p.flashGlaze||0)>0)p.flashGlaze=Math.max(0,p.flashGlaze-d*1.25);

 // 1. Tactical Corner Leaning (KeyZ Left / KeyE Right) with zero-clipping lateral wall clamp
 const canLean=mode==='play'&&!p.run&&!p.slide&&!p.vault;
 const wantLean=canLean?((held.has('KeyE')?1:0)-(held.has('KeyZ')?1:0)):0;
 p.leanDir=wantLean;
 const prevLean=p.lean||0;
 let nextLean=mix(prevLean,wantLean*TAC_MAX_LEAN,1-Math.exp(-16*d));
 if(!wantLean&&Math.abs(nextLean)<.0005)nextLean=0;
 if(Math.abs(nextLean)>.0005){
  const sgn=Math.sign(nextLean),maxLean=computeMaxLean(sgn);
  nextLean=sgn*Math.min(Math.abs(nextLean),maxLean)
 }
 p.lean=nextLean;
 if(p._camLeanAt===elapsed&&cam&&Math.abs(nextLean-prevLean)>1e-6){
  const dl=nextLean-prevLean;
  cam.position.x+=Math.cos(p.yaw)*dl;
  cam.position.z+=Math.sin(p.yaw)*dl;
  cam.rotation.z-=dl*.30;
  if(typeof sky!=='undefined'&&sky)sky.position.copy(cam.position);
  cam.updateMatrixWorld()
 }

 // 2. Scoped Hold-Breath (Shift while ads > 0.72 && !p.run)
 if((p.breathLock||0)>0)p.breathLock=Math.max(0,p.breathLock-d);
 const shiftHeld=held.has('ShiftLeft')||held.has('ShiftRight');
 const wantSprint=held.has('KeyW')&&!held.has('KeyS')&&!aim&&!p.crouch;
 const wasHolding=!!p.holdingBreath;
 const allowBreath=mode==='play'&&shiftHeld&&ads>.72&&!p.run&&!wantSprint&&!p.slide&&!p.vault&&!task&&(p.breathLock||0)<=0;
 if(allowBreath&&(wasHolding?(p.breath||0)>.02:(p.breath??TAC_MAX_BREATH)>.2)){
  if(!wasHolding){
   p.holdingBreath=true;
   sound(280,.13,.05,'sine',415);
   sound(175,.15,.04,'triangle',138)
  }
  p.breath=Math.max(0,(p.breath??TAC_MAX_BREATH)-d);
  const damp=Math.exp(-18*d)*.15+.15*(1-Math.exp(-18*d));
  p.swayX=(p.swayX||0)*damp;
  p.swayY=(p.swayY||0)*damp;
  p.bob=(p.bob||0)*.15;
  if(p.breath<=.02){
   p.holdingBreath=false;
   p.breathLock=.85;
   sound(355,.17,.055,'triangle',165)
  }
 }else{
  if(wasHolding){
   p.holdingBreath=false;
   sound(315,.1,.04,'sine',195)
  }
  p.breath=Math.min(TAC_MAX_BREATH,(p.breath??TAC_MAX_BREATH)+d*1.35)
 }

 // 3. Fast Stealth Combat Knife timer & impact window
 if((p.melee||0)>0){
  p.melee=Math.max(0,p.melee-d);
  if(p.melee<=.23&&!p.meleeHit){
   p.meleeHit=true;
   resolveMeleeStrike()
  }
 }

 // 4. Active Smoke / Flashbang Canister Flight Physics
 for(let i=tacticalThrows.length-1;i>=0;i--){
  const b=tacticalThrows[i],v=b.vel,q=b.mesh.position;
  v.y-=14*d;
  const len=v.length();
  if(len>1e-5){
   const dir=v.clone().divideScalar(len),stop=wall(q,dir,len*d+.05);
   if(stop<len*d+.05){
    v.multiplyScalar(-.33);v.y=1.2;
    sound(1460,.045,.08,'triangle',690)
   }else q.addScaledVector(v,d)
  }
  if(q.y<.1){
   if(Math.abs(v.y)>.9)sound(1180,.045,.075,'triangle',540);
   q.y=.1;v.y=Math.abs(v.y)*.36;v.x*=.73;v.z*=.73
  }
  b.mesh.rotation.x+=d*7.4;b.mesh.rotation.z+=d*5.1;
  if(b.kind===1&&(b.wispAt-=d)<=0){
   b.wispAt=.065;
   if(typeof save!=='undefined'&&save.quality&&(typeof mistTex!=='undefined'||typeof smokeTex!=='undefined')){
    const sm=new T.Sprite(new T.SpriteMaterial({map:mistTex||smokeTex,color:0xcad6dc,transparent:true,opacity:.35,rotation:tacRand()*6.28,depthWrite:false}));
    sm.position.copy(q);sm.scale.setScalar(.22);fxGroup.add(sm);
    effects.push({mesh:sm,size:.45,time:.38,life:.38,up:.65,smoke:true})
   }
  }
  if((b.life-=d)<=0){
   const hitPos=q.clone();
   b.mesh.removeFromParent();
   tacticalThrows.splice(i,1);
   if(b.kind===1)popSmokeCloud(hitPos);
   else detonateFlashbang(hitPos)
  }
 }

 // 5. Volumetric Smoke Screen Billowing & Lifetime
 for(let i=smokeClouds.length-1;i>=0;i--){
  const cl=smokeClouds[i];
  cl.life-=d;
  if(cl.life<=0){
   for(const s of cl.sprites)s.mesh.material.dispose();
   cl.group.removeFromParent();
   smokeClouds.splice(i,1);
   continue
  }
  const age=cl.max-cl.life;
  const grow=age<.68?smoothStep01(age/.68):1;
  const fade=cl.life<2.4?smoothStep01(cl.life/2.4):1;
  for(let j=0;j<cl.sprites.length;j++){
   const s=cl.sprites[j],m=s.mesh;
   const drift=.16*Math.sin(age*.85+s.phase);
   m.position.set(
    s.ox*grow+drift,
    s.oy*(.3+.7*grow)+age*.045,
    s.oz*grow+.14*Math.cos(age*.75+s.phase)
   );
   m.scale.setScalar(s.scale*(.28+.78*grow+(1-fade)*.24));
   m.material.opacity=s.alpha*Math.min(1,age*3.4)*fade;
   m.material.rotation+=s.spin*d
  }
 }

 // 6. Enemy Stun Timer Maintenance (safe against single or dual tick with ai())
 for(let i=0;i<foes.length;i++){
  const e=foes[i];
  if(!e||e.hp<=0||!(e.stunned>0)){if(e)e._prevStun=0;continue}
  if(e._prevStun===undefined||!(e.stunned<e._prevStun-1e-6)){
   e.stunned=Math.max(0,e.stunned-d)
  }
  e._prevStun=e.stunned;
  if(e.stunned>0)e.fire=Math.max(e.fire||0,Math.min(e.stunned,.42))
 }
}

function updateTacticalLaser(){
 if(!laserGroup)buildLaserGroup();
 const active=!!(p&&p.laser&&(mode==='play'||mode==='search')&&(p.melee||0)<=0&&!airlift);
 if(!active||!cam||!fxGroup){
  if(laserGroup)laserGroup.visible=false;
  return
 }
 const w=typeof activeGun==='function'?activeGun():null;
 const scopeFade=(w&&w.power>=2)?clamp(1-(ads-.55)/.28,0,1):mix(1,.58,ads);
 if(scopeFade<=.015){laserGroup.visible=false;return}
 if(laserGroup.parent!==fxGroup)fxGroup.add(laserGroup);

 weaponGroup.updateMatrixWorld(true);
 const curModel=models[weapon?3:p.kit];
 const fl=curModel?.userData?.flare;
 const railLocal=fl?new V((fl.position.x||0)+.032,(fl.position.y||.02)+.012,(fl.position.z||-.32)*.68):new V(.032,.028,-.22);
 const origin=curModel?railLocal.applyMatrix4(curModel.matrixWorld):cam.position.clone();

 const camO=cam.position,dir=cam.getWorldDirection(new V());
 let best=wall(camO,dir,48);
 for(let i=0;i<foes.length;i++){
  const e=foes[i];
  if(!e||e.hp<=0)continue;
  const h=boxHit(camO,dir,e.x-.225,e.x+.225,1.47,1.91,e.z-.22,e.z+.22);
  const a=boxHit(camO,dir,e.x-.355,e.x+.355,.12,1.47,e.z-.31,e.z+.31);
  const m=Math.min(h,a);
  if(m<best)best=m
 }
 if(practice&&Array.isArray(practice.targets)){
  for(const tg of practice.targets){
   const t=(tg.z-camO.z)/(dir.z||1e-9);
   if(t>0&&t<best){
    const px=camO.x+dir.x*t,py=camO.y+dir.y*t;
    if(Math.hypot(px-tg.x,py-1.62)<=.71)best=t
   }
  }
 }
 const endPt=camO.clone().addScaledVector(dir,best);
 const dotPt=camO.clone().addScaledVector(dir,Math.max(.08,best-.025));
 const seg=endPt.clone().sub(origin),segLen=seg.length();
 if(segLen<.04){laserGroup.visible=false;return}

 laserGroup.visible=true;
 const mid=origin.clone().addScaledVector(seg,.5);
 laserBeam.position.copy(mid);
 laserBeam.scale.set(.0038,segLen,.0038);
 laserBeam.quaternion.setFromUnitVectors(new V(0,1,0),seg.clone().divideScalar(segLen));
 laserBeam.material.opacity=.34*scopeFade;

 const posAttr=laserLine.geometry.attributes.position;
 posAttr.setXYZ(0,origin.x,origin.y,origin.z);
 posAttr.setXYZ(1,endPt.x,endPt.y,endPt.z);
 posAttr.needsUpdate=true;
 laserLine.material.opacity=.76*scopeFade;

 const hitValid=best<47.9;
 laserDot.visible=laserHalo.visible=hitValid;
 if(hitValid){
  const distScale=clamp(.018+best*.0011,.018,.065);
  laserDot.position.copy(dotPt);
  laserDot.scale.setScalar(distScale);
  laserDot.material.opacity=.95*scopeFade;
  laserHalo.position.copy(dotPt);
  laserHalo.scale.setScalar(distScale*5.6);
  laserHalo.material.opacity=.74*scopeFade
 }
}

function applyTacticalCamera(){
 if(!p||!cam)return;
 // 1. Hold-breath extra micro-stabilization on viewmodel
 if(p.holdingBreath){
  p.swayX=(p.swayX||0)*.15;
  p.swayY=(p.swayY||0)*.15;
  p.bob=(p.bob||0)*.15
 }

 // 2. Corner Leaning camera lateral shift & roll + viewmodel tactical cant
 const lean=p.lean||0;
 if(Math.abs(lean)>1e-5){
  cam.position.x+=Math.cos(p.yaw)*lean;
  cam.position.z+=Math.sin(p.yaw)*lean;
  cam.rotation.z-=lean*.30;
  if(typeof sky!=='undefined'&&sky)sky.position.copy(cam.position);
  cam.updateMatrixWorld();
  if(weaponGroup){
   weaponGroup.position.x+=lean*.012;
   weaponGroup.position.y-=Math.abs(lean)*.008;
   weaponGroup.rotation.z-=lean*.24
  }
 }
 p._camLeanAt=elapsed;

 // 3. Fast Stealth Combat Knife foreground slash choreography
 if(!knifeGroup&&cam)buildKnifeGroup();
 if(knifeGroup){
  if(knifeGroup.parent!==cam)cam.add(knifeGroup);
  if((p.melee||0)>0){
   const u=clamp(1-p.melee/.38,0,1);
   const dipEnv=Math.sin(Math.PI*u);
   if(weaponGroup){
    weaponGroup.position.y-=.145*dipEnv;
    weaponGroup.position.x-=.042*dipEnv;
    weaponGroup.rotation.x-=.56*dipEnv;
    weaponGroup.rotation.z+=.36*dipEnv
   }
   knifeGroup.visible=true;
   let kx,ky,kz,rx,ry,rz,trailAlpha=0;
   if(u<.22){
    const k=smoothStep01(u/.22);
    kx=mix(.24,.27,k);ky=mix(-.25,-.035,k);kz=mix(-.42,-.36,k);
    rx=mix(.45,-.22,k);ry=mix(-.35,-.52,k);rz=mix(-.28,-.72,k)
   }else if(u<.60){
    const k=smoothStep01((u-.22)/.38);
    kx=mix(.27,-.26,k);ky=mix(-.035,-.155,k);kz=mix(-.36,-.45-.05*Math.sin(Math.PI*k),k);
    rx=mix(-.22,.34,k);ry=mix(-.52,.68,k);rz=mix(-.72,.78,k);
    trailAlpha=Math.sin(Math.PI*k)*.46
   }else{
    const k=smoothStep01((u-.60)/.40);
    kx=mix(-.26,-.18,k);ky=mix(-.155,-.36,k);kz=mix(-.45,-.38,k);
    rx=mix(.34,.62,k);ry=mix(.68,.24,k);rz=mix(.78,.32,k)
   }
   knifeGroup.position.set(kx,ky,kz);
   knifeGroup.rotation.set(rx,ry,rz);
   if(knifeTrail)knifeTrail.material.opacity=trailAlpha
  }else{
   knifeGroup.visible=false
  }
 }

 // 4. 3D Green Tactical Laser projection
 updateTacticalLaser()
}

function tacticalFootstep(isRun,isCrouch){
 // IMPORTANT: Calls sound(..., 'noise') EXACTLY ONCE per step (matching original motion.js)
 // and uses tacRand() + oscillator layers so route.cjs PRNG stream stays 100% untouched!
 tacFootSide=-tacFootSide;
 const jit=tacRand()-.5,pan=tacFootSide*.11;
 const isTac=!!(isRun&&p&&(p.tacSprint||0)>0);
 const vol=isCrouch?.46:isTac?1.35:isRun?1.14:.82;
 const onUpperDeck=!!(p&&(p.floor||0)>.25);
 const inRoom=!!(!onUpperDeck&&!practice&&p&&typeof raidRooms!=='undefined'&&raidRooms.some(r=>Math.abs(p.x-r.x)<5.28&&Math.abs(p.z-r.z)<4.39));

 if(onUpperDeck){
  // 2F steel grate / stairs: metallic boot scrape + hollow grate clank + high steel ring
  sound(1460+jit*170,.068,.092*vol,'noise',0,0,pan);
  sound(645+jit*52,.064,.108*vol,'triangle',265,0,pan);
  sound(1980+jit*130,.046,.05*vol,'sine',1250,.008,-pan*.5)
 }else if(inRoom){
  // Indoor concrete facility: resonant floor thud + enclosed room reflection
  sound((isRun?420:485)+jit*44,.088,.108*vol,'noise',0,0,pan);
  sound(118+jit*12,.105,.142*vol,'sine',52,0,pan);
  sound(248+jit*20,.074,.064*vol,'triangle',128,.022,-pan)
 }else{
  // Outdoor wet harbor asphalt / gravel grit
  sound((isTac?235:isRun?258:308)+jit*28,.11,.14*vol,'noise',0,0,pan);
  sound(96+jit*10,.074,.082*vol,'sine',44,0,pan)
 }
}

function drawTacticsHUD(c,W,H,X,Y,proj,rect,txt,bar){
 if(!p||!c)return;
 if(typeof proj==='function'&&proj.length>=4){
  bar=txt;txt=rect;rect=proj;proj=null
 }
 const rFn=typeof rect==='function'?rect:(x,y,w,h,col='#08151bd6')=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const tFn=typeof txt==='function'?txt:(s,x,y,n=15,col=white,align='left',weight=600)=>{
  c.font=weight+' '+n+'px "Microsoft YaHei",Arial';c.textAlign=align;c.fillStyle=col;
  c.shadowColor='#000';c.shadowBlur=4;c.fillText(s,x,y);c.shadowBlur=0
 };
 const bFn=typeof bar==='function'?bar:(x,y,w,h,k,col)=>{rFn(x,y,w,h,'#94adba50');rFn(x,y,w*clamp(k,0,1),h,col)};
 const pFn=typeof proj==='function'?proj:(q,h)=>{
  const v=new V(q.x,h,q.z).project(cam);
  return {x:X*(1+v.x),y:Y*(1-v.y),ok:v.z<1&&v.z>0&&Math.abs(v.x)<.89&&Math.abs(v.y)<.82}
 };

 // 1. Volumetric smoke screen peripheral mist veil & flashbang self-glaze
 if(smokeClouds.length){
  let smokeInside=0;
  const py=p.y+p.eye;
  for(let i=0;i<smokeClouds.length;i++){
   const cl=smokeClouds[i],d=Math.hypot(p.x-cl.x,p.z-cl.z);
   if(d<cl.r&&Math.abs(py-(cl.y+1.4))<3.6){
    const fade=cl.life<2.4?cl.life/2.4:1;
    smokeInside=Math.max(smokeInside,clamp(1-d/cl.r,.25,1)*fade)
   }
  }
  if(smokeInside>.02){
   const g=c.createRadialGradient(X,Y,H*.14,X,Y,W*.58);
   g.addColorStop(0,'rgba(198,214,222,'+(smokeInside*.16).toFixed(3)+')');
   g.addColorStop(1,'rgba(182,198,208,'+(smokeInside*.52).toFixed(3)+')');
   rFn(0,0,W,H,g)
  }
 }
 if((p.flashGlaze||0)>.01){
  rFn(0,0,W,H,'rgba(225,252,255,'+clamp(p.flashGlaze,0,.55).toFixed(3)+')')
 }

 // 2. Stunned Enemy HUD Icons (⚡ 震撼致盲)
 if(!practice&&cam){
  for(let i=0;i<foes.length;i++){
   const e=foes[i];
   if(!e||e.hp<=0||!(e.stunned>0)||dist(p,e)>44)continue;
   const a=pFn(e,e.boss?2.88:2.46);
   if(!a.ok)continue;
   const maxS=e.boss?2.8:4.4,lbl='⚡ 震撼致盲 '+e.stunned.toFixed(1)+'s';
   rFn(a.x-54,a.y-22,108,19,'#06151ee6');
   tFn(lbl,a.x,a.y-8,12,'#7ef5ff','center',700);
   bFn(a.x-44,a.y-1,88,2.8,e.stunned/maxS,'#7ef5ff')
  }
 }

 // 3. Scoped Hold-Breath Bar (屏息稳镜 when ads > 0.72)
 if(ads>.72&&!p.run){
  const by=Y+(p.impactInfo&&elapsed-p.impactInfo.at<.54?62:48);
  const ratio=clamp((p.breath??TAC_MAX_BREATH)/TAC_MAX_BREATH,0,1);
  const col=p.holdingBreath?'#65ffcc':(p.breathLock||0)>0?'#ff866b':'#b8d8e6';
  const lbl=p.holdingBreath?'● 屏息稳镜中':(p.breathLock||0)>0?'○ 换气恢复中':'[Shift] 屏息稳镜';
  rFn(X-76,by,152,24,'#06131bcc');
  tFn(lbl,X,by+14,11.5,col,'center',700);
  bFn(X-66,by+18,132,3.2,ratio,col)
 }

 // 4. Compact Throwable Selector Chip & Tactical Status Strip ([4] 破片×2 · 封烟×1 · 闪光×1 | 🟢 激光 | 探头)
 const tk=p.throwKind||0;
 const counts=[p.nades||0,p.smokes||0,p.flashes||0];
 const lean=p.lean||0;
 const leanTag=lean<-.04?'◀ 左探头':lean>.04?'右探头 ▶':'';
 const laserTag=p.laser?'🟢 激光':'';
 const quickY=practice?H-42:(W<1020?H-214:H-105);
 const hasExtra=!!(leanTag||laserTag);
 const chipW=practice?240:(hasExtra?392:312);
 const cx0=X-chipW/2;

 rFn(cx0,quickY,chipW,24,'#06131bd8');
 rFn(cx0,quickY,3,24,TAC_THROW_COLS[tk]);

 if(!practice){
  tFn('[4]',cx0+10,quickY+16,12,'#9ab7c4','left',700);
  let ox=cx0+36;
  for(let i=0;i<3;i++){
   const sel=tk===i,s=(sel?'● ':'')+TAC_THROW_SHORT[i]+'×'+counts[i];
   tFn(s,ox,quickY+16,12.5,sel?TAC_THROW_COLS[i]:(counts[i]>0?'#c7dce6':'#6d8591'),'left',sel?800:600);
   ox+=sel?72:62
  }
  tFn('[3] 快刀',ox+2,quickY+16,11.5,(p.melee||0)>0?green:'#9ab7c4','left',600);
  if(hasExtra){
   const badge=[laserTag,leanTag].filter(Boolean).join(' · ');
   tFn(badge,cx0+chipW-10,quickY+16,12,leanTag?'#ffd573':'#5effa3','right',700)
  }
 }else{
  const parts=['[3/K] 快刀',p.laser?'🟢 [J] 激光已开':'[J] 绿激光',leanTag||'[Z/E] 探头'];
  tFn(parts.join('  ·  '),X,quickY+16,12,p.laser||leanTag?green:'#b9d2de','center',600)
 }
}
