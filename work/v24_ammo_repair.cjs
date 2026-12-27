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
  t.setDefaultTimeout(15000);
  const ev=c=>t.evaluate(c),click=(s,n=0)=>t.locator(s).nth(n).click(),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#supply');
  await ev('save.money=40000;save.loadout=[];save.stash=[];persist();supply("ammo",4)');

  // 1. Per-round ammo purchasing: exact coin math & 60-round 1x1 cell stacking (17 + 58 = 75 -> 60 + 15 in 2 cells)
  await t.locator('#roundQty').fill('17');
  await t.locator('#roundQty').dispatchEvent('input');
  assert(await ev('$("ammoTotal").textContent.includes("1,360")'));
  await click('#trade');
  assert.deepEqual(await ev('[save.money,usedLoadoutCells(),save.loadout.map(o=>[o.r,o.count])]'),[38640,1,[[4,17]]]);

  await t.locator('#roundQty').fill('58');
  await t.locator('#roundQty').dispatchEvent('input');
  await click('#trade');
  assert.deepEqual(await ev('[save.money,usedLoadoutCells(),save.loadout.map(o=>[o.r,o.count])]'),[34000,2,[[4,60],[4,15]]]);

  // Buy 45 rounds of Tier 2 ammo (45 * 12 = 540) & set Tier 4 as starter chambered ammo
  await click('[data-rank="2"]');
  await t.locator('#roundQty').fill('45');
  await t.locator('#roundQty').dispatchEvent('input');
  await click('#trade');
  assert.deepEqual(await ev('[save.money,usedLoadoutCells(),plannedAmmoTier()]'),[33460,3,2]);
  await click('[data-rank="4"]');
  await click('.firstTierBtn');
  assert.equal(await ev('plannedAmmoTier()'),4);

  // Repair Kit store tab: buy 1x2 portable repair kit (1800) + 2x2 heavy repair kit (4200) -> 3 + 2 + 4 = 9 cells
  await click('.supplyTabs button',3);
  await click('#trade');
  await click('[data-repair="1"]');
  await click('#trade');
  assert.deepEqual(await ev('[save.money,usedLoadoutCells()]'),[27460,9]);

  // Mobile 390x844 responsive zero horizontal overflow on supply tabs & armory loadout tray
  await t.setViewportSize({width:390,height:844});
  assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth+1'));
  await click('.supplyTabs button',0);
  assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth+1'));
  await ev('armory()');
  assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth+1'));
  await t.setViewportSize({width:1366,height:768});

  // 2. Out-of-raid stash armor repair
  await ev(`
   save.ready.body={id:'vest',gear:'body',name:'4级重型防弹衣',r:4,dur:55,v:9600};
   save.stash.push(makeRepairKit(0,75));
   persist();supply('repair',2);
  `);
  await click('.repairNowBtn');
  assert.deepEqual(await ev('[save.ready.body.dur,save.stash[0].pts]'),[100,30]);
  await ev('save.stash=[];persist();dismiss()');

  // 3. Deploy into raid: verify real backpack grid cells, initial mag drawn from smallest stack first (75 -> 30 mag + 45 in 1 cell)
  await click('.launch');
  await wait('mode==="play"&&!practice&&p.swap<=0');
  await ev('foes.forEach(e=>e.fire=999)');
  const initRaid=await ev(`({
   pen:p.pen,mag:p.ammo[0],res:p.reserve[0],
   cells:usedCells(p.bag),
   t4Stacks:p.bag.filter(o=>o.id==='rounds'&&o.r===4).map(o=>o.count),
   t2Stacks:p.bag.filter(o=>o.id==='rounds'&&o.r===2).map(o=>o.count),
   repairs:p.bag.filter(o=>o.gear==='repair').map(o=>[o.id,o.pts])
  })`);
  assert.deepEqual(initRaid,{pen:4,mag:30,res:45,cells:8,t4Stacks:[45],t2Stacks:[45],repairs:[['repairKit',75],['repairHeavy',160]]});

  // Tab backpack: split ammo stack, drag-merge stacks back together, and store 2x2 heavy repair kit in Safe Box
  await press('Tab');
  await wait('mode==="bag"&&!!$("pockets")');
  assert(await ev('[...document.querySelectorAll(".tileMeta")].some(el=>el.textContent==="×45发")'));
  const t4Idx=await ev('p.bag.findIndex(o=>o.id==="rounds"&&o.r===4)');
  await click(`#pockets [data-i="${t4Idx}"]`);
  await t.getByText('拆分一半',{exact:true}).click();
  assert.deepEqual(await ev('p.bag.filter(o=>o.id==="rounds"&&o.r===4).map(o=>o.count).sort((a,b)=>b-a)'),[23,22]);

  // Drag-merge the two partial Tier 4 stacks back into 45 (1 cell)
  const [idxA,idxB]=await ev('p.bag.map((o,i)=>o.id==="rounds"&&o.r===4?i:-1).filter(i=>i>=0)');
  const boxA=await t.locator(`#pockets [data-i="${idxA}"]`).boundingBox();
  const boxB=await t.locator(`#pockets [data-i="${idxB}"]`).boundingBox();
  await t.mouse.move(boxB.x+boxB.width/2,boxB.y+boxB.height/2);
  await t.mouse.down();
  await t.mouse.move(boxA.x+boxA.width/2,boxA.y+boxA.height/2,{steps:6});
  await t.mouse.up();
  assert.deepEqual(await ev('p.bag.filter(o=>o.id==="rounds"&&o.r===4).map(o=>o.count)'),[45]);

  // Move 2x2 heavy repair kit into 2x2 Safe Box
  const heavyIdx=await ev('p.bag.findIndex(o=>o.id==="repairHeavy")');
  await click(`#pockets [data-i="${heavyIdx}"]`);
  await t.getByText('存入保险箱',{exact:true}).click();
  assert.equal(await ev('p.secure.length===1&&p.secure[0].id==="repairHeavy"&&usedCells(p.bag)===4'),true);
  await press('Tab');
  await wait('mode==="play"');

  // 4. In-raid B key bullet tier switching: unloads remaining 22 rounds of Tier 4 back into backpack (45+22 = 60+7) & loads 30 rounds of Tier 2
  await ev('p.ammo[0]=22;syncReserve()');
  await press('b');
  assert.equal(await ev('task?.t==="reload"&&task?.toPen===2'),true);
  await wait('task===null&&p.pen===2');
  const afterSwap=await ev(`({
   pen:p.pen,mag:p.ammo[0],res:p.reserve[0],
   t4Total:p.bag.filter(o=>o.id==='rounds'&&o.r===4).reduce((n,o)=>n+o.count,0),
   t2Total:p.bag.filter(o=>o.id==='rounds'&&o.r===2).reduce((n,o)=>n+o.count,0)
  })`);
  assert.deepEqual(afterSwap,{pen:2,mag:30,res:15,t4Total:67,t2Total:15});

  // Consume remaining 15 rounds of Tier 2 via reload and verify its 1x1 cell is freed from p.bag
  await ev('p.ammo[0]=10;syncReserve()');
  await press('r');
  await wait('task===null');
  assert.deepEqual(await ev('[p.ammo[0],p.reserve[0],p.bag.filter(o=>o.id==="rounds"&&o.r===2).length]'),[25,0,0]);

  // Switch back to Tier 4 from Tab inventory via 装填此弹种 (B)
  await press('Tab');
  await wait('mode==="bag"');
  const swapIdx=await ev('p.bag.findIndex(o=>o.id==="rounds"&&o.r===4)');
  await click(`#pockets [data-i="${swapIdx}"]`);
  await t.getByText('装填此弹种 (B)',{exact:true}).click();
  await wait('mode==="play"&&task===null&&p.pen===4');
  assert.equal(await ev('p.ammo[0]===30&&p.bag.some(o=>o.id==="rounds"&&o.r===2&&o.count===25)'),true);

  // 5. In-raid V key & Tab inventory Armor Repair Kit (2.4s + 3D plate animation + kit depletion freeing 1x2 cells)
  await ev('p.armor=p.gear.body.dur=30');
  await press('v');
  assert.equal(await ev('task?.t==="repair"&&p.skillAnim?.op===3'),true);
  await wait('task===null');
  assert.deepEqual(await ev('[p.armor,p.gear.body.dur,p.bag.find(o=>o.id==="repairKit")?.pts]'),[100,100,5]);

  // Deplete the remaining 5 pts on portable repairKit via Tab inventory -> verify 1x2 cells freed automatically!
  await ev('p.armor=p.gear.body.dur=80');
  const cellsBefore=await ev('usedCells(p.bag)');
  await press('Tab');
  await wait('mode==="bag"');
  const repIdx=await ev('p.bag.findIndex(o=>o.id==="repairKit")');
  await click(`#pockets [data-i="${repIdx}"]`);
  await t.getByText('修补护甲 (V)',{exact:true}).click();
  await wait('mode==="play"&&task===null');
  assert.deepEqual(await ev('[p.armor,p.gear.body.dur,p.bag.some(o=>o.id==="repairKit"),usedCells(p.bag)]'),[85,85,false,cellsBefore-2]);

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v2.4 per-round ammo store, 1x1 cell stacking/split/merge, B bullet tier swap, V & Tab armor repair kits');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
