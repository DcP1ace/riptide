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
  t.setDefaultTimeout(22000);
  const ev=c=>t.evaluate(c),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
  await wait('glbBank.ready&&glbBank.weapons&&glbBank.characters');
  await t.waitForTimeout(300);

  // 1. Pillar 1: Hideout Lv.0 Zero-Regression Defaults, Facility Upgrades, Crafting Workshop, 6-Slot GPU Farm & 3x2 Gamma Safe
  const hideoutCheck=await ev(`(()=>{
   const lv0={
    safe:dims('safe'),
    heals:hideoutBonusHeals(),
    healScale:hideoutHealScale(),
    bountyMult:hideoutBountyMult(),
    modDisc:hideoutModDiscount(),
    intel:hideoutIntelLevel()
   };
   // Stock salvage materials & credits to upgrade all 5 facilities to Lv.3
   save.money=250000;
   for(const tpl of catalog){
    for(let n=0;n<5;n++)save.stash.push({...tpl});
   }
   hideoutDialog('facilities');
   const upgraded={med:0,ammo:0,intel:0,farm:0,vault:0};
   for(const key of ['med','ammo','intel','farm','vault']){
    for(let step=0;step<3;step++)if(upgradeHideout(key))upgraded[key]++;
   }
   // Craft 5级赤潮弹 x60, 当前战区门禁卡, and 便携护甲维修包
   hideoutDialog('craft');
   const cAmmo5=craftHideout('ammo5');
   const cKey=craftHideout('keycard');
   const cRep=craftHideout('repairKit');
   const hasAmmo5=save.stash.some(it=>it.id==='rounds'&&it.r===5&&it.count===60);
   const hasKey=save.stash.some(it=>it.gear==='key'&&it.uses===3);
   const hasRep=save.stash.some(it=>it.id==='repairKit'&&it.pts===75);

   // Insert 2 GPUs into Crypto Farm, simulate 2h passive mining + raid win dividend, then remove 1 GPU
   hideoutDialog('farm');
   const ins1=insertHideoutGpu(),ins2=insertHideoutGpu();
   save.hideout.lastClaim=Date.now()-2*3600*1000;
   const beforeClaim=save.money;
   claimHideoutMining();
   const passiveGain=save.money-beforeClaim;
   const beforeDiv=save.money;
   const divHtml=onHideoutRaidEnd(true);
   const divGain=save.money-beforeDiv;
   const gpusBeforeRem=save.hideout.gpus;
   removeHideoutGpu();
   const gpusAfterRem=save.hideout.gpus;
   const lv3={
    safe:dims('safe'),
    heals:hideoutBonusHeals(),
    healScale:hideoutHealScale(),
    bountyMult:hideoutBountyMult(),
    modDisc:hideoutModDiscount(),
    intel:hideoutIntelLevel()
   };
   return {
    lv0,upgraded,cAmmo5,cKey,cRep,hasAmmo5,hasKey,hasRep,
    ins1,ins2,passiveGain,divGain,hasDivCard:divHtml.includes('caseProof'),
    gpusBeforeRem,gpusAfterRem,lv3
   };
  })()`);
  console.log('v4.0 Pillar 1 Hideout:',{upgraded:hideoutCheck.upgraded,passiveGain:hideoutCheck.passiveGain,divGain:hideoutCheck.divGain,lv3Safe:hideoutCheck.lv3.safe});
  assert.deepEqual(hideoutCheck.lv0,{safe:[2,2],heals:0,healScale:1,bountyMult:1,modDisc:1,intel:0});
  assert.deepEqual(hideoutCheck.upgraded,{med:3,ammo:3,intel:3,farm:3,vault:3});
  assert(hideoutCheck.cAmmo5&&hideoutCheck.cKey&&hideoutCheck.cRep&&hideoutCheck.hasAmmo5&&hideoutCheck.hasKey&&hideoutCheck.hasRep);
  assert(hideoutCheck.ins1&&hideoutCheck.ins2&&hideoutCheck.passiveGain>=9500&&hideoutCheck.divGain===3000&&hideoutCheck.hasDivCard);
  assert.equal(hideoutCheck.gpusBeforeRem,2);
  assert.equal(hideoutCheck.gpusAfterRem,1);
  assert.deepEqual(hideoutCheck.lv3,{safe:[3,2],heals:1,healScale:0.8,bountyMult:1.36,modDisc:0.75,intel:3});

  // Responsive mobile & zero-sprite-sheet-overflow check on #hideout & #trophy
  const iconBoundsOK=await ev(`(()=>{
   const cleanArt=sel=>[...document.querySelectorAll(sel)].every(el=>{
    const cs=getComputedStyle(el);
    if(el.querySelector('use[href^="#lootPage"]'))return false;
    return cs.overflow==='hidden'&&[...el.children].every(ch=>{
     const cb=ch.getBoundingClientRect();
     return cb.width>0&&cb.width<300&&cb.height>0&&cb.height<220;
    });
   });
   hideoutDialog('facilities');const okFac=cleanArt('.hdIngArt');
   hideoutDialog('craft');const okCraft=cleanArt('.craftArt')&&cleanArt('.hdIngArt');
   hideoutDialog('farm');const okFarm=cleanArt('.gpuSlotArt');
   trophyDialog('vault');const okVault=cleanArt('.vaultArtWrap')&&cleanArt('.vaultSpotlightArt');
   return {okFac,okCraft,okFarm,okVault};
  })()`);
  assert.deepEqual(iconBoundsOK,{okFac:true,okCraft:true,okFarm:true,okVault:true});
  for(const [w,h] of [[1440,900],[628,628],[390,844]]){
   await t.setViewportSize({width:w,height:h});
   await ev('hideoutDialog("facilities")');
   assert(await ev('document.documentElement.scrollWidth<=window.innerWidth+1'),`#hideout overflow ${w}x${h}`);
   await ev('trophyDialog("vault")');
   assert(await ev('document.documentElement.scrollWidth<=window.innerWidth+1'),`#trophy overflow ${w}x${h}`);
  }
  await t.setViewportSize({width:1440,height:900});

  // 2. Pillar 4: 6 COD Weapon Mastery Camo Skins (#bench & Raid Viewmodel) + Collector Trophy Vault & 12 Tactical Medals (#trophy)
  const trophyCheck=await ev(`(()=>{
   dismiss();
   save.money=150000;
   bench(0);
   const hasCamoBar=!!document.querySelector('.camoBar [data-camo="5"]');
   selectBenchCamo(0,5,0,0); // Equip 5: 宗师鎏金 (Damascus Gold)
   const camo5=getGunCamo(0);
   let goldMetal=0,armUntinted=true;
   studio.pivot.children[0].traverse(o=>{
    if(o.isMesh&&o.material?.isMeshStandardMaterial){
     if(o.material.metalness>=0.9)goldMetal++;
    }
   });
   selectBenchCamo(0,0,0,0); // Revert to 0: 原厂军工黑
   const camo0=getGunCamo(0);
   selectBenchCamo(0,5,0,0); // Keep Damascus Gold equipped for raid viewmodel check!
   dismiss();

   // Record extracted Red & Gold treasures + Boss kill & claim Tactical Medal
   save.wins=Math.max(save.wins||0,1);
   const biocore={...catalog.find(c=>c.id==='biocore')};
   const goldbar={...catalog.find(c=>c.id==='bar')};
   const debriefCard=recordTrophyRaid(true,[biocore,goldbar],{bossKills:1,kills:5,mapName:'雾港码头',hp:100});
   trophyDialog('vault');
   const vaultUnlocked=document.querySelectorAll('.vaultTile.unlocked, .trophyCard.unlocked, [data-vault-id]').length;
   const moneyBeforeMedal=save.money;
   trophyDialog('medals');
   claimTrophyMedal('first_exfil');
   const medalGain=save.money-moneyBeforeMedal;
   dismiss();
   return {hasCamoBar,camo5,camo0,goldMetal,armUntinted,hasDebrief:debriefCard.includes('caseProof'),biocoreCount:save.collection?.biocore?.count||0,medalGain};
  })()`);
  console.log('v4.0 Pillar 4 Camos & Trophy Vault:',trophyCheck);
  assert(trophyCheck.hasCamoBar&&trophyCheck.camo5===5&&trophyCheck.camo0===0&&trophyCheck.goldMetal>=2);
  assert(trophyCheck.hasDebrief&&trophyCheck.biocoreCount>=1&&trophyCheck.medalGain===5000);

  // 3. Pillar 2: Tactical Combat (Corner Lean Z/E + Wall Clamp, Volumetric LOS-Blocking Smoke, Flashbang Stun, Stealth Combat Knife, Scoped Hold-Breath & 3D Green Laser)
  await ev('save.map=0;save.task=0;save.difficulty=0;save.kit=0;save.fits[0]=[2,2,1,2,2];persist();startRaid()');
  await t.waitForTimeout(80);
  await ev('if(mode!=="play")resume();$("modal").hidden=true;foes.forEach(e=>e.fire=999)');
  await wait('mode==="play"&&!practice');

  const tacticsCheck=await ev(`(()=>{
   // Verify Raid Viewmodel also received Damascus Gold camo & +1 starting heal from Medbay Lv.2+
   const vmCamo=models[0]?.userData?.camoIdx;
   const bonusHealsOK=p.heals>=3;

   // A. Open-space Right Lean (KeyE) shifts cam.position laterally & rolls camera
   p.x=0;p.z=62;p.yaw=0;p.pitch=0;p.run=false;held.clear();
   cameraTick(0.016);
   const baseCamX=cam.position.x;
   held.add('KeyE');
   for(let k=0;k<25;k++)tick(0.02);
   const openLean=p.lean,leanCamDeltaX=cam.position.x-baseCamX,leanRoll=cam.rotation.z;

   // Wall-clamped Right Lean: place player 0.30m left of solid container wall (-18, 68, w=3.3 -> left face x=-19.65)
   const wallBox=solids.find(s=>s.lo===0&&s.h>2.2&&(s.r-s.l)>2&&(s.b-s.t)>2);
   p.x=wallBox.l-0.31;p.z=(wallBox.t+wallBox.b)/2;p.yaw=0; // Camera right (+X) points straight into wallBox.l!
   for(let k=0;k<25;k++)tick(0.02);
   const clampedLean=p.lean;
   held.clear();
   for(let k=0;k<20;k++)tick(0.02);

   // B. 3D Green Tactical Laser (KeyJ)
   tacticsKeyDown('KeyJ');
   tick(0.02);
   const laserOn=!!p.laser&&!!laserGroup?.visible;

   // C. Scoped 2x Hold-Breath (Shift while ADS > 0.72 & stationary)
   p.x=0;p.z=62;p.yaw=0;p.vx=p.vz=p.speed=0;p.run=false;
   aim=true;
   for(let k=0;k<22;k++)tick(0.02);
   const breathBefore=p.breath;
   held.add('ShiftLeft');
   for(let k=0;k<18;k++)tick(0.02);
   const holdingBreath=p.holdingBreath,spreadScale=tacticalSpreadScale(),breathAfter=p.breath;
   held.clear();aim=false;
   for(let k=0;k<12;k++)tick(0.02);

   // D. Volumetric Smoke Screen (Digit4 -> throwKind=1 -> toss()) blocks AI sight
   tacticsKeyDown('Digit4'); // 0 -> 1 (战术封烟弹)
   const kindSmoke=p.throwKind;
   p.x=0;p.z=60;p.yaw=0;p.pitch=-0.12;
   toss();
   for(let k=0;k<48;k++)tick(0.035);
   const smokeCount=smokeClouds.length;
   const cl=smokeClouds[0];
   const dummyViewer={x:cl.x,z:cl.z+8.5},dummyTarget={x:cl.x,z:cl.z-8.5};
   const blocksLOS=smokeBlocksSight(dummyViewer,dummyTarget,1.56,1.56);

   // E. Stun Flashbang (Digit4 -> throwKind=2 -> toss()) stuns enemy
   tacticsKeyDown('Digit4'); // 1 -> 2 (震撼闪光弹)
   const kindFlash=p.throwKind;
   const guard=foes.find(e=>!e.boss&&e.hp>0);
   p.x=0;p.z=46;p.yaw=0;p.pitch=-0.08;
   guard.x=0;guard.z=39.5;guard.y=0;guard.aware=0;guard.stunned=0;
   guard.mesh.position.set(guard.x,0,guard.z);
   toss();
   for(let k=0;k<42;k++)tick(0.035);
   const stunnedSec=guard.stunned||0;

   // F. Fast Stealth Combat Knife (KeyK -> startMeleeSlash()) silent takedown (bystander 16m behind solid container stays unalerted, unlike 38m gunshot!)
   const victim=foes.find(e=>e!==guard&&!e.boss&&e.hp>0);
   const bystander=foes.find(e=>e!==guard&&e!==victim&&!e.boss&&e.hp>0);
   // Place bystander behind the (-18, 68) shipping container (16m from player, !visible(bystander,p), within gunshot alert range)
   bystander.x=-18;bystander.z=74.5;bystander.aware=0;bystander.seen=false;
   bystander.mesh.position.set(bystander.x,0,bystander.z);
   victim.x=-10;victim.z=64.4;victim.y=0;victim.yaw=0;victim.aware=0;victim.stunned=0;
   victim.mesh.position.set(victim.x,0,victim.z);
   p.x=-10;p.z=66.0;p.yaw=0;p.pitch=0;
   tacticsKeyDown('KeyK');
   const meleeStarted=p.melee>0;
   for(let k=0;k<18;k++)tick(0.025);
   const victimDead=victim.hp<=0,bystanderUnalerted=(bystander.aware||0)<=0;

   return {
    vmCamo,bonusHealsOK,
    openLean,leanCamDeltaX,leanRoll,clampedLean,
    laserOn,holdingBreath,spreadScale,breathDrained:breathAfter<breathBefore,
    kindSmoke,smokeCount,blocksLOS,
    kindFlash,stunnedSec,
    meleeStarted,victimDead,bystanderUnalerted
   };
  })()`);
  console.log('v4.0 Pillar 2 Tactics:',tacticsCheck);
  assert.equal(tacticsCheck.vmCamo,5);
  assert(tacticsCheck.bonusHealsOK);
  assert(tacticsCheck.openLean>0.28&&tacticsCheck.leanCamDeltaX>0.28&&tacticsCheck.leanRoll<-0.07);
  assert(tacticsCheck.clampedLean<0.12,`Expected wall-clamped lean < 0.12, got ${tacticsCheck.clampedLean}`);
  assert(tacticsCheck.laserOn&&tacticsCheck.holdingBreath&&tacticsCheck.spreadScale===0.65&&tacticsCheck.breathDrained);
  assert(tacticsCheck.kindSmoke===1&&tacticsCheck.smokeCount===1&&tacticsCheck.blocksLOS===true);
  assert(tacticsCheck.kindFlash===2&&tacticsCheck.stunnedSec>2.0);
  assert(tacticsCheck.meleeStarted&&tacticsCheck.victimDead&&tacticsCheck.bystanderUnalerted);

  // 4. Pillar 3: Dynamic Raid Events (Field Bounty Hit-Squad +ⓒ 16,000, C-130 Cargo Plane & Parachute Royal Airdrop, VIP Dogtag Fast-Exfil)
  const eventsCheck=await ev(`(()=>{
   // Verify non-destructive baseline counts
   const nonDestructive=spawns.length===32&&exits.length===2&&fieldDoors.length===3&&raidRooms.length===6;

   // A. Move to Field Bounty Transponder & press F
   const bNode=raidEvents.bounty;
   p.x=bNode.x;p.z=bNode.z+1.4;p.yaw=0;
   tick(0.02);
   const focusBounty=nearNode?.kind;
   interactF();
   foes.forEach(e=>e.fire=999);
   const hunters=foes.filter(e=>e.hunter);
   const moneyBeforeBounty=save.money;
   for(const h of hunters)injure(h,9999,true);
   tick(0.03);
   const bountyGain=save.money-moneyBeforeBounty;
   const bountyDone=!!raidEvents.bounty.done;

   // B. Trigger C-130 Cargo Flyover & Parachute Royal Airdrop
   triggerAirDropNow();
   let sawPlane=false,sawChute=false;
   for(let k=0;k<420;k++){
    tick(0.04);
    if(raidEvents.drop.flying&&raidEvents.drop.planeMesh?.visible)sawPlane=true;
    if(raidEvents.drop.descending&&raidEvents.drop.chuteMesh?.visible)sawChute=true;
    if(raidEvents.drop.landed)break;
   }
   const landed=!!raidEvents.drop.landed;
   const royalBag=bags.find(b=>b.royalDrop);
   near=royalBag;searchBag();
   const royalTitle=document.querySelector('.dialog h2')?.textContent||'';
   const royalItems=royalBag?.contents?.length||0;
   resume();

   // C. Conditional Fast-Exfil with VIP的特勤身份牌 (dogtag -> FREE passage, 2.5s extract!)
   p.bag.push({...catalog.find(c=>c.id==='dogtag'),x:0,y:0,rot:false});
   const ex=raidEvents.fastExfil;
   p.x=ex.x;p.z=ex.z+1.2;p.yaw=0;
   tick(0.02);
   const focusExfil=nearNode?.kind;
   const moneyBeforeExfil=save.money,winsBefore=save.wins||0;
   interactF();
   const extractingStarted=!!ex.extracting;
   // Note: finish(true) adds GPU dividend (+1500 for 1 active GPU) + haul, and does NOT deduct 3000 because of VIP dogtag!
   const moneyRightAfterCall=save.money;
   for(let k=0;k<95&&mode==='play';k++)tick(0.035);
   return {
    nonDestructive,
    focusBounty,huntersSpawned:hunters.length,bountyDone,bountyGain,
    sawPlane,sawChute,landed,royalTitle,royalItems,
    focusExfil,extractingStarted,vipFree:moneyRightAfterCall===moneyBeforeExfil,
    finalMode:mode,winsAfter:save.wins
   };
  })()`);
  console.log('v4.0 Pillar 3 Dynamic Raid Events:',eventsCheck);
  assert(eventsCheck.nonDestructive);
  assert.equal(eventsCheck.focusBounty,'bounty');
  assert.equal(eventsCheck.huntersSpawned,2);
  assert(eventsCheck.bountyDone&&eventsCheck.bountyGain===16000);
  assert(eventsCheck.sawPlane&&eventsCheck.sawChute&&eventsCheck.landed&&eventsCheck.royalItems>=6&&eventsCheck.royalTitle.includes('皇家赤潮空投'));
  assert.equal(eventsCheck.focusExfil,'fastExfil');
  assert(eventsCheck.extractingStarted&&eventsCheck.vipFree&&eventsCheck.finalMode==='end');

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v4.0 Breaktide — Hideout & 6-GPU Crypto Farm, 3x2 Gamma Safe, Lean/Smoke/Flash/Knife/Hold-Breath/Laser Tactics, C-130 Parachute Drop & Hit-Squad Events, 6 Weapon Camos & Trophy Vault');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
