const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1366,height:768}}),pageErrs=[],consoleErrs=[];
  t.on('pageerror',e=>{pageErrs.push(e);console.error('PAGEERROR:',e)});
  t.on('console',m=>{
   const u=m.location()?.url||'';
   if(m.type()==='error'&&!u.endsWith('/favicon.ico')){consoleErrs.push(m.text());console.error('CONSOLE.ERROR:',m.text())}
  });
  t.setDefaultTimeout(16000);
  const ev=c=>t.evaluate(c),click=(s,n=0)=>t.locator(s).nth(n).click(),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  // 1. Verify PBR GLB Weapon_4 (SG-12) & Weapon_5 (MG-24), 5120 builds, mag scaling, 8-pellet shotgun & LMG combat
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#bench');
  await wait('glbBank.ready&&glbBank.weapons&&!$("modal").hidden');
  const glbCheck=await ev(`(()=>{
   const w4=glbBank.weapons.byName.get('Weapon_4'),w5=glbBank.weapons.byName.get('Weapon_5');
   const socks=root=>[0,1,2,3,4].every(s=>{let ok=false;root.traverse(o=>{if(o.name==='Socket_'+s)ok=true});return ok});
   const all5120=primaryGuns.every(gi=>Array.from({length:1024},(_,j)=>tune(gi,[0,1,2,3,4].map(s=>(j>>(2*s))&3))).every(g=>g.kick>0&&g.load>0&&g.cap>0&&g.aimRate>0&&g.disp>0));
   const sgCaps=[0,1,2,3].map(m=>tune(4,[0,0,0,m,0]).cap);
   const mgCaps=[0,1,2,3].map(m=>tune(5,[0,0,0,m,0]).cap);
   return {has4:!!w4,has5:!!w5,s4:w4&&socks(w4),s5:w5&&socks(w5),all5120,sgCaps,mgCaps,vest4:issuedVest(4).dur,vest5:issuedVest(5).dur};
  })()`);
  assert.deepEqual(glbCheck,{has4:true,has5:true,s4:true,s5:true,all5120:true,sgCaps:[8,6,12,16],mgCaps:[65,50,85,100],vest4:95,vest5:100});

  // Switch to SG-12 in Gunsmith & test 8-pellet buckshot in Free Firing Range
  await click('[data-gun="4"]');
  await click('.tryGun');
  await wait('practice&&p.swap<=0&&p.kit===4');
  await ev('p.yaw=0;p.pitch=0;cameraTick(0);fire()');
  const sgRange=await ev('({ammo:p.ammo[0],shots:practice.shots,hits:practice.hits,pelletsOnPaper:practice.group.length})');
  assert.equal(sgRange.ammo,7);
  assert.equal(sgRange.shots,8);
  assert(sgRange.hits>=2&&sgRange.pelletsOnPaper===sgRange.hits);
  assert(await ev('practice.lastImpact.hits===practice.hits&&Math.abs(practice.lastImpact.loss-resolvePlate(16*practice.hits,p.pen,practice.grade,95).loss)<1e-6'));
  await press('Tab');
  await wait('mode==="home"&&!practice');

  // Test SG-12 single-kill guard (no multi-pellet double kill) & MG-24 65-round belt in live raid
  await ev('save.licenses[4]=true;save.licenses[5]=true;save.kit=4;dismiss();startRaid()');
  await wait('mode==="play"&&p.swap<=0');
  const sgKill=await ev(`(()=>{
   foes.forEach(e=>e.fire=999);
   const g=foes.find(e=>!e.strong);
   g.x=p.x;g.z=p.z-3.2;g.hp=35;g.plate=0;
   p.yaw=0;p.pitch=-0.06;cameraTick(0);
   const bagsBefore=bags.length;
   fire();
   return {ammo:p.ammo[0],kills:p.kills,dead:g.hp<=0,bagDelta:bags.length-bagsBefore};
  })()`);
  assert.deepEqual(sgKill,{ammo:7,kills:1,dead:true,bagDelta:1});
  await ev('finish(false,"演练");leave()');
  await t.waitForTimeout(60);
  await ev('save.kit=5;startRaid()');
  await wait('mode==="play"&&p.swap<=0');
  assert.deepEqual(await ev('[p.kit,p.ammo[0],p.armor]'),[5,65,100]);
  await ev('fire()');
  assert.equal(await ev('p.ammo[0]'),64);
  await ev('finish(false,"演练");leave()');
  await t.waitForTimeout(60);

  // 2. 3D Locked Security Vault Rooms (raidVault), Keycard Store (#keys), 3->2 uses, Gold/Red safes & Master Key
  await ev('location.hash="#keys"');
  await wait('!$("modal").hidden&&document.querySelectorAll(".supplyTabs button").length===5');
  await t.setViewportSize({width:390,height:844});
  assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth+1'));
  await t.setViewportSize({width:1366,height:768});

  await ev('selectMap(0);dismiss();save.kit=0;startRaid()');
  await wait('mode==="play"&&!!raidVault');
  await ev('foes.forEach(e=>e.fire=999);p.x=raidVault.cx;p.z=raidVault.cz+2.55;tick(0.02)');
  // Door collider physically blocks walking into locked vault
  await ev('for(let k=0;k<20;k++)move(p,0,-0.2)');
  assert(await ev('p.z>raidVault.cz+1.9&&nearNode?.kind==="vault"&&!raidVault.open'));
  // Pressing F without keycard denies entry
  await press('f');
  assert.equal(await ev('task===null&&!raidVault.open'),true);

  // Place Foghaven Keycard (3/3 uses) into Safe Box and swipe F
  await ev('p.secure.push({...makeKeycard(0,3),x:0,y:0,rot:false});tick(0.02)');
  await press('f');
  assert.equal(await ev('task?.t==="vault"'),true);
  await wait('raidVault.open===true&&task===null');
  // Verify card decremented 3 -> 2, vault counter incremented, doorway now open, and 2 guaranteed Red/Gold safes inside
  await ev('for(let k=0;k<18;k++)move(p,0,-0.2)');
  const vaultOpened=await ev(`({
   inside:p.z<raidVault.cz+0.8,
   uses:p.secure[0].uses,
   vaultsOpened:p.vaultsOpened,
   safesCount:raidVault.safes.length,
   hasRed:raidVault.safes[0].contents.some(it=>it.r===5),
   hasGold:raidVault.safes[0].contents.some(it=>it.r===4)
  })`);
  assert.deepEqual(vaultOpened,{inside:true,uses:2,vaultsOpened:1,safesCount:2,hasRed:true,hasGold:true});
  await ev('finish(false,"演练");leave()');
  await t.waitForTimeout(60);

  // Master Key (龙脊密钥 catalog[18]) unlocks Map 1 vault without consuming itself
  await ev('selectMap(1);dismiss();startRaid()');
  await wait('mode==="play"&&!!raidVault');
  await ev('foes.forEach(e=>e.fire=999);p.bag.push({...catalog[18],x:0,y:0,rot:false});p.x=raidVault.cx;p.z=raidVault.cz+2.55;tick(0.02)');
  await press('f');
  await wait('raidVault.open===true&&task===null');
  assert.equal(await ev('p.bag.some(it=>it.id==="key")'),true);
  await ev('finish(false,"演练");leave()');

  // 3. 3-Faction Trader Progressive Quest Chains (#traders: 3 traders x 3 stages = 9 quests)
  await ev(`
   save.money=10000;save.licenses=[true,false,false,true,false,false];save.mods=[false,false,false];
   save.loadout=[];save.stash=[];save.traders=null;ensureTraders();persist();
   location.hash='#traders';tradersDialog(0);
  `);
  await wait('!$("modal").hidden&&document.querySelectorAll("[data-trader]").length===3');
  await t.setViewportSize({width:390,height:844});
  assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth+1'));
  await t.setViewportSize({width:1366,height:768});

  // Trader 0 (铁砧): 3 stages -> unlocks SG-12 & MG-24 permanent licenses
  await ev('recordTraderRaid({win:true,mapId:0,kills:5,eliteKills:1,bossKills:1,loot:15000});tradersDialog(0)');
  for(let s=0;s<3;s++)await click('#claimQuestBtn');
  assert.deepEqual(await ev('[save.traders.stage[0],save.licenses[4],save.licenses[5],fee(4),fee(5)]'),[3,true,true,0,0]);

  // Trader 1 (潮声): Stage 0 turn-in 2 r>=2 items -> Stage 1 vault -> Stage 2 turn-in 1 r>=4 item -> permanent 0.9 discount
  await ev('save.stash.push({...catalog[4]},{...catalog[5]},{...catalog[12]});recordTraderRaid({win:true,mapId:1,kills:2,vaultsOpened:1,loot:28000})');
  await click('[data-trader="1"]');
  await click('#submitLootBtn');
  await click('#claimQuestBtn');
  await click('#claimQuestBtn');
  await click('#submitLootBtn');
  await click('#claimQuestBtn');
  assert.deepEqual(await ev('[save.traders.stage[1],traderDiscount()]'),[3,0.9]);

  // Trader 2 (白鸥): Stage 0 heal/repair -> Stage 1 2 maps -> 30-slot pack -> Stage 2 >=25000 raid -> 9/9 MAX
  await ev('recordTraderRaid({win:true,mapId:1,kills:2,medOrRepairUsed:1,loot:28000})');
  await click('[data-trader="2"]');
  for(let s=0;s<3;s++)await click('#claimQuestBtn');
  assert.deepEqual(await ev('[save.traders.stage,capacity()]'),[[3,3,3],30]);

  // Verify 9-折 traderDiscount() applies live in #supply ammo & keycards (Tier 4 ammo 80 -> 72)
  await ev('supply("ammo",4)');
  assert.equal(await ev('ammoUnitCost(4)>=72&&document.querySelector(".supplyRow[data-rank=\'4\']").textContent.includes("72")'),true);

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v2.5 SG-12 & MG-24 PBR GLB weapons, 3D locked keycard vault rooms, and 9/9 3-faction trader quest chains');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
