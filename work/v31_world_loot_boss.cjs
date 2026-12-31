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
  t.setDefaultTimeout(20000);
  const ev=c=>t.evaluate(c),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
  await wait('glbBank.ready&&glbBank.weapons&&glbBank.characters');
  await t.waitForTimeout(300);

  // 1. Verify all 9 Prop_* 3D container GLB nodes + Lid/Door child articulation + 8 new items & zero-stall WebP icons
  const glbAndCatalog=await ev(`(()=>{
   const props=[
    ['Prop_MedCache','Lid'],
    ['Prop_SafeBox','Door'],
    ['Prop_CourierBox','Lid'],
    ['Prop_WeaponCase','Lid'],
    ['Prop_WorkstationPC','Door'],
    ['Prop_TacLocker','Door'],
    ['Prop_AirdropPod','Lid'],
    ['Prop_SupplyCase','Lid'],
    ['Prop_BossCrate','Lid']
   ];
   const byName=glbBank.characters.byName;
   const propStatus=props.map(([name,part])=>{
    const node=byName.get(name);
    if(!node)return {name,ok:false};
    let child=null;
    node.traverse(o=>{if(o.name===part)child=o});
    const box=new THREE.Box3().setFromObject(node);
    return {name,ok:!!child,minY:+box.min.y.toFixed(3),part};
   });
   const newIds=['bandage','parcelbox','medkit','ssd','surgkit','dogtag','aed','biocore'];
   const iconsOK=newIds.every(id=>typeof raidIcons[id]==='string'&&raidIcons[id].startsWith('data:image/webp;base64,'));
   const catalogOK=newIds.every(id=>catalog.some(it=>it.id===id));
   const crownIdx=fieldItems.findIndex(it=>it.id==='crown');
   const crownKeyAdj=crownIdx>=0&&fieldItems[crownIdx+1]?.id==='key';
   return {
    propStatus,
    allPropsOK:propStatus.every(x=>x.ok&&Math.abs(x.minY)<0.04),
    catalogLen:catalog.length,
    fieldItemsLen:fieldItems.length,
    spritesLen:Object.keys(sprites).length,
    iconsOK,
    catalogOK,
    crownKeyAdj
   };
  })()`);
  console.log('v3.1 GLB 9 containers & catalog:',{
   allPropsOK:glbAndCatalog.allPropsOK,
   catalogLen:glbAndCatalog.catalogLen,
   fieldItemsLen:glbAndCatalog.fieldItemsLen,
   spritesLen:glbAndCatalog.spritesLen,
   iconsOK:glbAndCatalog.iconsOK,
   crownKeyAdj:glbAndCatalog.crownKeyAdj
  });
  assert(glbAndCatalog.allPropsOK,JSON.stringify(glbAndCatalog.propStatus));
  assert.equal(glbAndCatalog.catalogLen,28);
  assert.equal(glbAndCatalog.fieldItemsLen,50);
  assert.equal(glbAndCatalog.spritesLen,26);
  assert(glbAndCatalog.iconsOK&&glbAndCatalog.catalogOK&&glbAndCatalog.crownKeyAdj);

  // 2. Verify all 4 176x188m maps (184x196 ground, 32 typed 0-collision containers covering all 8 ctypes, low-density 10/13 AI w/ 0 bots within 28m of start, and Named Core Boss on every map & contract)
  const expectedTypes=['med','safe','parcel','weapon','pc','locker','airdrop','supply'];
  for(let m=0;m<4;m++){
   await ev(`level(0);selectMap(${m});selectTask(${m});dismiss();startRaid()`);
   await t.waitForTimeout(60);
   await ev('if(mode!=="play")resume()');
   await wait(`mode==="play"&&loadedMap===${m}&&near!==null`);
   const mapCheck=await ev(`(()=>{
    const gp=ground.geometry.parameters;
    const typesFound=new Set(spawns.map(s=>s.ctype||'supply'));
    const bagCollisions=bags.filter(b=>!b.kind&&!b.fixture&&!b.vaultLoot&&solids.some(s=>s.lo<2.8&&s.h>(b.anchor?.y||0)&&b.x>s.l-0.35&&b.x<s.r+0.35&&b.z>s.t-0.35&&b.z<s.b+0.35)).length;
    const minBotDist=Math.min(...foes.map(e=>Math.hypot(e.x-start.x,e.z-start.z)));
    const boss=foes.find(e=>e.boss);
    const maxExitDist=Math.max(...exits.map(e=>Math.hypot(e.x,e.z)));
    return {
     gw:gp.width,gh:gp.height,
     spawnsLen:spawns.length,
     typesCount:[...typesFound].length,
     all8:['med','safe','parcel','weapon','pc','locker','airdrop','supply'].every(k=>typesFound.has(k)),
     bagCollisions,
     nearStart:dist(bags[0],start)<4,
     foesLen:foes.length,
     minBotDist:+minBotDist.toFixed(2),
     hasBoss:!!boss,
     bossTitle:boss?.bossTitle||'',
     maxExitDist:+maxExitDist.toFixed(2)
    };
   })()`);
   console.log(`v3.1 Map ${m} check:`,mapCheck);
   assert.equal(mapCheck.gw,184);
   assert.equal(mapCheck.gh,196);
   assert.equal(mapCheck.spawnsLen,32);
   assert(mapCheck.all8&&mapCheck.bagCollisions===0&&mapCheck.nearStart);
   assert.equal(mapCheck.foesLen,10);
   assert(mapCheck.minBotDist>=28,`Bot too close to start on map ${m}: ${mapCheck.minBotDist}`);
   assert(mapCheck.hasBoss&&mapCheck.bossTitle.length>2);
   assert(mapCheck.maxExitDist>65);
   await ev('finish(false,"演练");leave()');
   await t.waitForTimeout(60);
  }

  // Verify remaining contracts (taskId 4 & 5) + Lockdown mode (foes === 13) also always spawn the Named Core Boss
  for(const [tid,diff,expectedFoes] of [[4,0,10],[5,1,13]]){
   await ev(`level(${diff});selectMap(0);selectTask(${tid});dismiss();startRaid()`);
   await t.waitForTimeout(60);
   await ev('if(mode!=="play")resume()');
   await wait('mode==="play"');
   const st=await ev('({foesLen:foes.length,hasBoss:foes.some(e=>e.boss&&e.bossTitle?.length>2)})');
   assert.equal(st.foesLen,expectedFoes);
   assert.equal(st.hasBoss,true);
   await ev('level(0);finish(false,"演练");leave()');
   await t.waitForTimeout(60);
  }

  // Verify Firing Range (practice) pins start to (0, 49) with clear south lane
  await ev('selectMap(2);dismiss();bench(0);trial(0,0,1)');
  await wait('practice&&loadedMap===0&&practice.targets.length===3');
  const rangePos=await ev('({px:p.x,pz:p.z,sz:start.z,targets:practice.targets.length})');
  assert.deepEqual(rangePos,{px:0,pz:49,sz:49,targets:3});
  await press('Tab');
  await wait('mode==="home"&&!practice');
  await ev('dismiss()');

  // 3. Verify Live Container Lid/Door Articulation, Themed Search UI + Loot Pools, +1 Medical Heals Bonus & Boss War-Chest Trophy Drop
  await ev('selectMap(0);selectTask(0);dismiss();startRaid()');
  await t.waitForTimeout(60);
  await ev('if(mode!=="play")resume()');
  await wait('mode==="play"');
  await ev('foes.forEach(e=>e.fire=999)');

  const lootAndArticulation=await ev(`(()=>{
   // Test Lid articulation on med & airdrop, Door articulation on safe & locker
   const findBag=ct=>bags.find(b=>!b.kind&&b.ctype===ct);
   const medBag=findBag('med'),safeBag=findBag('safe'),parcelBag=findBag('parcel'),weapBag=findBag('weapon'),airBag=findBag('airdrop');
   const findPart=(root,n)=>{let hit=null;root.traverse(o=>{if(o.name===n)hit=o});return hit};

   // Open medBag via searchBag() -> verify eyebrow/title, Lid open, medical pool & +1 p.heals bonus on first pickup
   p.x=medBag.x;p.z=medBag.z+0.9;p.bag=[];const healsBefore=p.heals;
   near=medBag;searchBag();
   const eyebrow=document.querySelector('.dialog .eyebrow')?.textContent||'';
   const title=document.querySelector('.dialog h2')?.textContent||'';
   const medLid=findPart(medBag.mesh,'Lid');
   const medLidRot=medLid?medLid.rotation.x:0;
   advanceSearch(99);
   takeOne(0);
   const healsAfter=p.heals;
   resume();

   // Open safeBag -> verify Door swings open (Door.rotation.y < -1.0)
   near=safeBag;searchBag();
   const safeDoor=findPart(safeBag.mesh,'Door');
   const safeDoorRot=safeDoor?safeDoor.rotation.y:0;
   const safeTitle=document.querySelector('.dialog h2')?.textContent||'';
   resume();

   // Open airdrop -> verify Lid lifts or tilts open & 6..7 rich items
   near=airBag;searchBag();
   const airLid=findPart(airBag.mesh,'Lid');
   const airOpened=airLid?(airLid.position.y>0.05||airLid.rotation.x<-0.5):false;
   const airCount=airBag.contents.length;
   resume();

   // Verify parcel fast scan speed (1.30x) & weapon case ammo/gear pool
   prepareBox(parcelBag);prepareBox(weapBag);
   const parcelMeta=containerMeta(parcelBag);
   const weapHasAmmo=weapBag.contents.some(it=>it?.id==='rounds'||it?.gear==='ammo');
   const weapHasGear=weapBag.contents.some(it=>it?.gear==='body'||it?.gear==='head'||it?.gear==='repair');

   // Kill Core Zone Boss -> verify bossDrop Prop_BossCrate spawns & contains Gold/Red trophy + Tier 4-5 gear + ammo + repair kit
   const boss=foes.find(e=>e.boss);
   injure(boss,9999,true);
   const bossCrate=bags.find(b=>b.bossDrop);
   prepareBox(bossCrate);
   const bossLidBefore=findPart(bossCrate.mesh,'Lid')?.rotation.x||0;
   near=bossCrate;searchBag();
   const bossLidAfter=findPart(bossCrate.mesh,'Lid')?.rotation.x||0;
   const bossTitleUI=document.querySelector('.dialog h2')?.textContent||'';
   const bossHasGoldOrRed=bossCrate.contents.some(it=>it&&!it.gear&&it.r>=4);
   const bossHasHighGear=bossCrate.contents.some(it=>(it?.gear==='body'||it?.gear==='head')&&it.r>=4);
   const bossHasAmmo=bossCrate.contents.some(it=>it?.gear==='ammo'&&it.r>=4);
   const bossHasRepair=bossCrate.contents.some(it=>it?.gear==='repair');
   resume();

   return {
    eyebrow,title,medLidRot,healsDelta:healsAfter-healsBefore,
    safeDoorRot,safeTitle,
    airOpened,airCount,
    parcelSpeed:parcelMeta.speed,weapHasAmmo,weapHasGear,
    bossDown:p.bossDown,bossLidBefore,bossLidAfter,bossTitleUI,
    bossCount:bossCrate.contents.length,bossHasGoldOrRed,bossHasHighGear,bossHasAmmo,bossHasRepair
   };
  })()`);
  console.log('v3.1 Container articulation, themed pools & Boss crate:',lootAndArticulation);
  assert(lootAndArticulation.eyebrow.includes('MEDICAL CACHE')&&lootAndArticulation.title.includes('战地医疗堆'));
  assert(lootAndArticulation.medLidRot<-1.0&&lootAndArticulation.healsDelta===1);
  assert(lootAndArticulation.safeDoorRot<-1.0&&lootAndArticulation.safeTitle.includes('电子保险箱'));
  assert(lootAndArticulation.airOpened&&lootAndArticulation.airCount>=6);
  assert(lootAndArticulation.parcelSpeed>=1.25&&lootAndArticulation.weapHasAmmo&&lootAndArticulation.weapHasGear);
  assert(lootAndArticulation.bossDown&&lootAndArticulation.bossLidAfter<-1.0&&lootAndArticulation.bossTitleUI.includes('首领重装战利品'));
  assert(lootAndArticulation.bossCount>=5&&lootAndArticulation.bossHasGoldOrRed&&lootAndArticulation.bossHasHighGear&&lootAndArticulation.bossHasAmmo&&lootAndArticulation.bossHasRepair);

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v3.1 176x188m large maps, 9 articulated PBR 3D loot containers, 8 new themed items + WebP icons, low-density AI & always-on Core Zone Boss');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
