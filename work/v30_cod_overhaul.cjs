const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1440,height:900}}),pageErrs=[],consoleErrs=[];
  t.on('pageerror',e=>{pageErrs.push(e.message);console.error('PAGEERROR:',e.message)});
  t.on('console',m=>{
   const u=m.location()?.url||'';
   if(m.type()==='error'&&!u.endsWith('/favicon.ico')){consoleErrs.push(m.text());console.error('CONSOLE.ERROR:',m.text())}
  });
  t.setDefaultTimeout(18000);
  const ev=c=>t.evaluate(c),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
  await wait('glbBank.ready&&glbBank.weapons&&glbBank.characters');
  await t.waitForTimeout(350); // Allow async 512x512 createImageBitmap decodes

  // 1. Upgraded .GLB Node Contracts, 512x512 PBR Maps, Non-Crushed HDR envMapIntensity & Custom Character .GLB Import
  const assetCheck=await ev(`(()=>{
   const wBank=glbBank.weapons.byName,cBank=glbBank.characters.byName;
   const hasChild=(root,n)=>{let ok=false;root?.traverse(o=>{if(o.name===n)ok=true});return ok};
   const weaponsOK=[0,1,2,3,4,5].every(i=>{
    const w=wBank.get('Weapon_'+i);
    return w&&hasChild(w,'Anim_Bolt')&&(i===4||hasChild(w,'Anim_Handle'));
   });
   const armsOK=['FPS_Arms_Rifle','FPS_Arms_Pistol'].every(k=>{
    const a=wBank.get(k);return a&&hasChild(a,'Arm_L')&&hasChild(a,'Arm_R');
   });
   const holo=wBank.get('Part_0_1'),reticleOK=hasChild(holo,'Reticle_3D');
   const extraOK=hasChild(wBank.get('Weapon_3'),'Anim_Mag')&&hasChild(wBank.get('Weapon_4'),'Anim_Shell')&&hasChild(wBank.get('Weapon_5'),'Anim_Mag');
   let tex512=0,goodEnv=0;
   glbBank.weapons.root.traverse(o=>{
    const m=o.material;
    if(m?.isMeshStandardMaterial){
     if(m.envMapIntensity>=0.5)goodEnv++;
     if(m.map?.image?.width===512&&m.map?.image?.height===512)tex512++;
    }
   });
   const charRig=cBank.get('Char_Rig');
   const charsOK=['Mesh_Guard','Mesh_Elite','Mesh_Boss'].every(n=>hasChild(charRig,n));
   return {weaponsOK,armsOK,reticleOK,extraOK,tex512,goodEnv,charsOK};
  })()`);
  console.log('v3.0 GLB & 512px PBR check:',assetCheck);
  assert(assetCheck.weaponsOK&&assetCheck.armsOK&&assetCheck.reticleOK&&assetCheck.extraOK&&assetCheck.charsOK);
  assert(assetCheck.tex512>=5&&assetCheck.goodEnv>=10);

  // Model Inspector (#inspection) custom character .GLB live import & reset round-trip
  await ev('inspectActors()');
  await wait('mode==="inspect"&&!!document.querySelector("#inspection .charGlbBtn")');
  const charImported=await ev(`(async()=>{
   const buf=b64ToArrayBuffer(window.__GLB_EMBED__.characters);
   await window.importCustomGLB(buf,{type:'character',tier:1,name:'custom_ghost.glb'});
   const active=!!glbBank.customChars?.[1]&&!document.querySelector('.charResetBtn').disabled;
   resetInspectionCharGLB();
   const cleared=!glbBank.customChars?.[1]&&document.querySelector('.charResetBtn').disabled;
   endInspection(false);
   return {active,cleared};
  })()`);
  assert.deepEqual(charImported,{active:true,cleared:true});

  // Equip 1x Holo Sight (Part_0_1) on AR-17 and deploy into Raid
  await ev('save.fits[0]=[1,2,1,2,2];save.kit=0;persist();startRaid()');
  await wait('mode==="play"&&!practice&&p.swap<=0');
  await ev('foes.forEach(e=>e.fire=999)');

  // 2. Multi-Stage COD Mechanical Reload (Bolt Lock-Back on Empty, Arm_L Detach, Mag Pull, Handle Slap & Bolt Slam)
  const reloadCheck=await ev(`(()=>{
   // Check P-12 pistol empty slide lock-back first
   switchGun(1);p.swap=0;p.ammo[1]=0;cameraTick(0.016);
   const p12=models[3].userData,p12LockDelta=p12.bolt.position.z-p12.boltHomeZ;
   // Switch back to AR-17 empty lock-back & dry reload
   switchGun(0);p.swap=0;p.ammo[0]=0;cameraTick(0.016);
   const u=models[0].userData;
   const emptyLockDelta=u.bolt.position.z-u.boltHomeZ;
   action('reload');
   const isDry=!!task?.dry,dur=task.dur;
   // Advance to ~30% (magazine pulled down & Arm_L detached to magwell)
   task.left=dur*0.70;cameraTick(0.016);
   const armPullDist=u.armL.position.distanceTo(u.armL.userData.homePos);
   const magDropY=u.homePos.y-u.mag.position.y;
   // Advance to ~79% (dry charging handle / bolt-catch slap)
   task.left=dur*0.21;cameraTick(0.016);
   const handlePullZ=u.animHandle.position.z-u.animHandle.userData.homePos.z;
   // Finish reload -> bolt slams home & mag refilled
   while(task)tick(0.03);
   cameraTick(0.016);
   const slammedDelta=Math.abs(u.bolt.position.z-u.boltHomeZ);
   return {p12LockDelta,emptyLockDelta,isDry,armPullDist,magDropY,handlePullZ,slammedDelta,ammoAfter:p.ammo[0]};
  })()`);
  console.log('v3.0 COD mechanical reload:',reloadCheck);
  assert(reloadCheck.p12LockDelta>0.03&&reloadCheck.emptyLockDelta>0.04&&reloadCheck.isDry);
  assert(reloadCheck.armPullDist>0.08&&reloadCheck.magDropY>0.12&&reloadCheck.handlePullZ>0.01);
  assert(reloadCheck.slammedDelta<0.005&&reloadCheck.ammoAfter>20);

  // 3. COD Tactical Sprint (Double-Tap Shift -> Muzzle-Up High-Ready Pose, One-Handed Arm_L Drop, Speed > 7.8 m/s & Instant Cancel)
  await ev('p.x=0;p.z=44;p.yaw=0;p.stamina=100;p.tacPool=2.8');
  await t.keyboard.down('w');
  await press('ShiftLeft');
  await t.keyboard.down('ShiftLeft');
  const tacState=await ev(`(()=>{
   for(let k=0;k<18;k++)tick(0.025);
   const u=models[0].userData;
   const armDropY=u.armL.userData.homePos.y-u.armL.position.y;
   return {tacSprint:p.tacSprint,tacPose:p.tacPose,speed:p.speed,pitchX:weaponGroup.rotation.x,armDropY};
  })()`);
  await t.keyboard.up('ShiftLeft');
  await t.keyboard.up('w');
  console.log('v3.0 COD Tac-Sprint:',tacState);
  assert(tacState.tacSprint>0&&tacState.tacPose>0.6&&tacState.speed>7.8&&tacState.pitchX>0.4&&tacState.armDropY>0.12);
  // Instant cancel on ADS/fire
  await ev('held.add("KeyW");held.add("ShiftLeft");engageTacSprint();tick(0.05);pressFire();shoot=false;held.clear();tick(0.02)');
  assert.equal(await ev('p.tacSprint'),0);

  // 4. COD Weapon Inspect (KeyI -> Left Roll -> Right Receiver Roll -> Instant Cancel on Aim/Fire)
  await ev('p.vx=p.vz=p.speed=p.carry=p.tacPose=p.tap=0;p.lastShot=elapsed-1;p.run=false;aim=false;shoot=false;task=null;p.swap=0;tick(0.05)');
  await press('i');
  const inspectState=await ev(`(()=>{
   const startInsp=p.inspect;
   for(let k=0;k<22;k++)tick(0.03); // ~0.66s Phase 1 left roll
   const rollPhase1=weaponGroup.rotation.z;
   for(let k=0;k<36;k++)tick(0.03); // ~1.74s Phase 2 right roll
   const rollPhase2=weaponGroup.rotation.z;
   aim=true;tick(0.02); // Instant cancel on ADS
   const afterAim=p.inspect;
   aim=false;tick(0.05);
   return {startInsp,rollPhase1,rollPhase2,afterAim};
  })()`);
  console.log('v3.0 COD Weapon Inspect:',inspectState);
  assert(inspectState.startInsp>2&&inspectState.rollPhase1>0.3&&inspectState.rollPhase2<-0.2&&inspectState.afterAim===0);

  // 5. True 3D Optical Collimator Parallax ADS on 1x Holo Sight (Part_0_1 Reticle_3D)
  const parallaxADS=await ev(`(()=>{
   aim=true;
   for(let k=0;k<25;k++)tick(0.02);
   const g=models[0],u=g.userData,ret=u.reticle3D,hp=ret.userData.homePos;
   p.swayX=0.008;p.swayY=-0.006;
   cycleWeapon(g);
   const dx=ret.position.x-hp.x,dy=ret.position.y-hp.y;
   // Spy on 2D canvas stroke/arc calls during scopeOverlay(1) when has3DReticle is true
   const ctx=$('hud').getContext('2d');
   let arcCalls=0;const origArc=ctx.arc.bind(ctx);
   ctx.arc=(...args)=>{arcCalls++;return origArc(...args)};
   scopeOverlay(ctx,1440,900,1);
   ctx.arc=origArc;
   aim=false;
   return {ads,gunVis:g.visible,has3D:u.has3DReticle,retVis:ret.visible,dx,dy,arcCalls};
  })()`);
  console.log('v3.0 3D Holo Parallax ADS:',parallaxADS);
  assert(parallaxADS.ads>0.95&&parallaxADS.gunVis&&parallaxADS.has3D&&parallaxADS.retVis);
  assert(Math.abs(parallaxADS.dx)>0.001&&Math.abs(parallaxADS.dy)>0.001&&parallaxADS.arcCalls===0);

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v3.0 COD 512px PBR GLBs, custom char GLB import, multi-stage mechanical reloads, Tac-Sprint, KeyI Inspect & 3D Holo Parallax ADS');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
