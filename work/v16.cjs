const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1366,height:768}}),pageErrs=[],consoleErrs=[];
  t.on('pageerror',e=>{pageErrs.push(e);console.error('PAGEERROR:',e)});
  t.on('console',m=>{if(m.type()==='error'){consoleErrs.push(m.text());console.error('CONSOLE.ERROR:',m.text())}});
  t.setDefaultTimeout(15000);
  const ev=c=>t.evaluate(c),click=(s,n=0)=>t.locator(s).nth(n).click(),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  // 1. #maps & #tasks hash routing, dialogs, lockdown x2 scaling, and responsive layout
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#maps');
  assert.equal(await t.locator('[data-map]').count(),4);
  for(const [w,h] of [[1366,768],[628,628],[390,844]]){
   await t.setViewportSize({width:w,height:h});
   assert(await ev('document.documentElement.scrollWidth<=window.innerWidth+1'),`mapsDialog overflow ${w}x${h}`);
  }
  await t.setViewportSize({width:1366,height:768});
  await click('[data-map="2"]');
  assert.equal(await ev('save.map===2&&$("mapTitle").textContent.includes("断桥货运站")'),true);

  await ev('dismiss();location.hash="#tasks"');
  await wait('!$("modal").hidden&&document.querySelectorAll("[data-task]").length===6');
  for(const [w,h] of [[1366,768],[628,628],[390,844]]){
   await t.setViewportSize({width:w,height:h});
   assert(await ev('document.documentElement.scrollWidth<=window.innerWidth+1'),`tasksDialog overflow ${w}x${h}`);
  }
  await t.setViewportSize({width:1366,height:768});
  assert.deepEqual(await ev('taskDefs.map((_,i)=>bounty(i))'),[9000,11500,13500,10500,14500,12500]);
  await ev('level(1)');
  assert.deepEqual(await ev('taskDefs.map((_,i)=>bounty(i))'),[18000,23000,27000,21000,29000,25000]);
  await ev('level(0);dismiss()');

  // 2. All 4 3D extraction maps + firing range always pinning Map 0
  const fogColors=new Set();
  for(let m=0;m<4;m++){
   await ev(`selectMap(${m});dismiss();startRaid()`);
   await wait(`mode==="play"&&loadedMap===${m}&&near!==null`);
   const info=await ev('({loadedMap,mapId:p.mapId,solids:solids.length,spawns:spawns.length,exits:exits.length,fog:scene.fog.color.getHexString(),foes:foes.length})');
   assert.equal(info.loadedMap,m);
   assert.equal(info.mapId,m);
   assert(info.solids>40&&info.spawns===32&&info.exits===2&&info.foes===10);
   fogColors.add(info.fog);
   await ev('finish(false,"演练");leave()');
  }
  assert.equal(fogColors.size,4);
  // Firing range when save.map===3 still uses Map 0 south range
  await ev('bench(0);trial(0,0,2)');
  await wait('practice&&loadedMap===0&&practice.targets.length===3');
  await press('Tab');
  await wait('mode==="home"&&!practice');
  await ev('dismiss()');

  // 3. All 4 First-Person 3D Operator Q Skill Action Animations
  for(let op=0;op<4;op++){
   await ev(`selectCrew(${op});dismiss();selectMap(${op});dismiss();startRaid()`);
   await wait('mode==="play"&&p.swap<=0');
   await ev('foes.forEach(e=>e.fire=999);p.hp=60;p.armor=20');
   await press('q');
   const st=await ev(`({
    animOp:p.skillAnim?.op,
    groupVis:skillGroup.visible,
    visMask:skillGadgets.map(g=>g.visible),
    hp:p.hp,armor:p.armor,scan:scanAt>-10,boost2:boosted(2),fov:cam.fov
   })`);
   assert.equal(st.animOp,op);
   assert.equal(st.groupVis,true);
   assert.deepEqual(st.visMask,[0,1,2,3].map(i=>i===op));
   if(op===0){
    assert(st.scan);
    await wait('p.skillAnim?.fired===true&&effects.some(e=>e.ring)');
   }else if(op===1){
    assert(st.hp>=85&&st.hp<88);
    await wait('p.skillAnim?.fired===true');
   }else if(op===2){
    assert(st.boost2);
    await wait('p.skillAnim?.fired===true&&cam.fov>77');
   }else if(op===3){
    assert.equal(st.armor,45);
    await wait('p.skillAnim?.fired===true&&p.shieldFlash>0');
   }
   await wait('p.skillAnim===null&&!skillGroup.visible');
   await ev('finish(false,"演练");leave()');
  }
  // Scoped ADS (>=2x) hides skillGroup cleanly during active skill animation
  await ev('mountOn(0,0,2);dismiss();selectCrew(0);dismiss();startRaid()');
  await wait('mode==="play"&&p.swap<=0');
  await t.mouse.down({button:'right'});
  await wait('ads>0.95');
  await press('q');
  await wait('!!p.skillAnim&&p.skillAnim.t>0&&!skillGroup.visible');
  await t.mouse.up({button:'right'});
  await ev('finish(false,"演练");leave()');

  // 4. All 6 Playable Tactical Contracts & Bounty Settlement
  await ev('save.doneTasks=[];save.money=20000;persist()');

  // Contract 0: 黑匣回收 (+9000)
  await ev('selectMap(0);selectTask(0);dismiss();startRaid()');
  await wait('mode==="play"');
  assert.equal(await ev('bags.some(b=>b.kind===1)&&!taskDone(true)'),true);
  const m0=await ev('save.money');
  await ev('p.bag.push({id:"case",name:"加密黑匣",r:4,v:0,core:true,x:0,y:0,rot:false});assertCore=taskDone(true);finish(true,"测试撤离");leave()');
  assert.equal(await ev('save.money-('+m0+')===9000&&save.doneTasks.includes(0)'),true);

  // Contract 1: 信标架设 (+11500) with real F uplink interactions on Map 1
  await ev('selectMap(1);selectTask(1);dismiss();startRaid()');
  await wait('mode==="play"&&raidRelays.length===2');
  await ev('foes.forEach(e=>e.fire=999)');
  for(let idx=0;idx<2;idx++){
   await ev(`p.x=raidRelays[${idx}].x;p.z=raidRelays[${idx}].z+1.2;tick(0.02)`);
   assert.equal(await ev('nearNode?.kind'), 'uplink');
   await press('f');
   assert.equal(await ev('task?.t'), 'uplink');
   await wait(`raidRelays[${idx}].done===true&&p.uplinks===${idx+1}`);
  }
  const m1=await ev('save.money');
  await ev('finish(true,"测试撤离");leave()');
  assert.equal(await ev('save.money-('+m1+')===11500&&save.doneTasks.includes(1)'),true);

  // Contract 2: 斩首行动 (+13500) with Boss Commander spawn & takedown on Map 2
  await ev('selectMap(2);selectTask(2);dismiss();startRaid()');
  await wait('mode==="play"&&foes.some(e=>e.boss)');
  await ev('foes.forEach(e=>e.fire=999);const boss=foes.find(e=>e.boss);injure(boss,500,true)');
  assert.equal(await ev('p.bossDown&&taskDone(true)'),true);
  const m2=await ev('save.money');
  await ev('finish(true,"测试撤离");leave()');
  assert.equal(await ev('save.money-('+m2+')===13500&&save.doneTasks.includes(2)'),true);

  // Contract 3: 样本搜集 (+10500) on Map 3
  await ev('selectMap(3);selectTask(3);dismiss();startRaid()');
  await wait('mode==="play"');
  assert.equal(await ev('taskDone(true)'),false);
  const m3=await ev('save.money');
  await ev('p.bag.push({...catalog[17],x:0,y:0,rot:false});finish(true,"测试撤离");leave()');
  assert.equal(await ev('save.money>(' + m3 + '+10500-1)&&save.doneTasks.includes(3)'),true);

  // Contract 4: 爆破清剿 (+14500) with real F bomb plant + 3.5s detonation + 4 kills on Map 1
  await ev('selectMap(1);selectTask(4);dismiss();startRaid()');
  await wait('mode==="play"&&raidBomb!==null');
  await ev('foes.forEach(e=>e.fire=999);p.x=raidBomb.x;p.z=raidBomb.z+1.3;tick(0.02)');
  assert.equal(await ev('nearNode?.kind'),'plant');
  await press('f');
  assert.equal(await ev('task?.t'),'plant');
  await wait('raidBomb.armed===true');
  await ev('p.z+=8');
  await wait('raidBomb.blown===true&&p.sabotaged===true',{timeout:8000});
  await ev('foes.filter(e=>e.hp>0).slice(0,4).forEach(e=>injure(e,500,false))');
  assert.equal(await ev('p.kills>=4&&taskDone(true)'),true);
  const m4=await ev('save.money');
  await ev('finish(true,"测试撤离");leave()');
  assert.equal(await ev('save.money-('+m4+')===14500&&save.doneTasks.includes(4)'),true);

  // Contract 5: 极速突围 (+12500) on Map 3
  await ev('selectMap(3);selectTask(5);dismiss();startRaid()');
  await wait('mode==="play"');
  const m5=await ev('save.money');
  await ev('foes.slice(0,2).forEach(e=>injure(e,500,false));p.bag.push({...catalog[0],x:0,y:0,rot:false},{...catalog[1],x:1,y:0,rot:false},{...catalog[2],x:2,y:0,rot:false});finish(true,"测试撤离");leave()');
  assert.equal(await ev('save.money-('+m5+')===12500&&save.doneTasks.length===6'),true);

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v1.6 4 3D extraction maps, 6 tactical contracts + F uplink/plant/boss/settlement, 4 3D operator Q skill animations, responsive UI');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
