const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1366,height:768}}),pageErrs=[],consoleErrs=[];
  t.on('pageerror',e=>{pageErrs.push(e);console.error('PAGEERROR:',e)});
  t.on('console',m=>{if(m.type()==='error'){consoleErrs.push(m.text());console.error('CONSOLE.ERROR:',m.text())}});
  t.setDefaultTimeout(14000);
  const ev=c=>t.evaluate(c),click=(s,n=0)=>t.locator(s).nth(n).click(),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  // 1. Direct #bench hash route opens Gunsmith Workbench immediately
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#bench');
  assert.equal(await ev('!$("modal").hidden&&document.querySelectorAll("#rigScene canvas").length===1'),true);
  assert.equal(await t.locator('.presetBar [data-preset]').count(),3);
  assert(await t.locator('.fxBadge').count()>0);

  // 2. Tactical Presets in Gunsmith Workbench (free starter [1,1,1,1,1] + paid preview & batch unlock)
  await click('[data-preset="0"]');
  assert.deepEqual(await ev('[save.money,save.fits[0]]'),[5000,[1,1,1,1,1]]);
  assert(await ev('$("gunMods").textContent.includes("微光红点")'));
  await click('[data-preset="1"]');
  assert.equal(await t.locator('.presetBuyBtn').count(),1);
  assert(await t.locator('.presetBuyBtn').isDisabled());
  await ev('save.money=45000;persist();bench(0)');
  await click('[data-preset="1"]');
  assert.equal(await t.locator('.presetBuyBtn').isDisabled(),false);
  await click('.presetBuyBtn');
  assert.deepEqual(await ev('save.fits[0]'),[2,2,2,2,2]);

  // 3. Direct #parts hash route & Slot Filter Pills in Trading Market -> 枪械配件
  await ev('dismiss();location.hash="#parts"');
  await wait('!$("modal").hidden&&document.querySelectorAll(".partFilters [data-slot-filter]").length===6');
  assert.equal(await t.locator('#supplyList [data-part]').count(),10);
  assert.equal(await t.locator('#supplyList [data-part="mount3_2"]').count(),1);
  for(let sl=0;sl<5;sl++){
   await click('[data-slot-filter="'+sl+'"]');
   assert.equal(await t.locator('#supplyList [data-part]').count(),2);
   assert(await ev('[...document.querySelectorAll("#supplyList [data-part]")].every(el=>el.dataset.part.startsWith("mount'+sl+'_"))'));
  }
  await click('[data-slot-filter="all"]');
  assert.equal(await t.locator('#supplyList [data-part]').count(),10);
  await click('[data-part="mount1_3"]');
  await click('.equipAllBtn');
  assert.deepEqual(await ev('primaryGuns.map(i=>save.fits[i][1])'),[3,3,3,3,3]);

  // Responsive zero-overflow check across desktop, compact, and mobile viewports
  for(const [w,h] of [[1366,768],[628,628],[390,844]]){
   await t.setViewportSize({width:w,height:h});
   assert(await ev('document.documentElement.scrollWidth<=window.innerWidth+1'),`partStore overflow at ${w}x${h}`);
   await ev('bench(0)');
   assert(await ev('document.documentElement.scrollWidth<=window.innerWidth+1'),`bench overflow at ${w}x${h}`);
   await ev('partStore(0)');
  }
  await t.setViewportSize({width:1366,height:768});

  // 4. Live Shot-Grouping Paper Target & Feel Telemetry HUD in Free Firing Range
  await ev('bench(0)');
  await click('.tryGun');
  await wait('practice&&p.swap===0');
  await t.mouse.down({button:'right'});
  await wait('ads>.96');
  await t.mouse.down();
  await wait('practice.shots>=6');
  await t.mouse.up();
  await t.mouse.up({button:'right'});
  const rangeState=await ev(`(()=>{
   const ctx=$('hud').getContext('2d'),img=ctx.getImageData(44,170,240,170).data;
   let painted=0;for(let i=3;i<img.length;i+=16)if(img[i]>20)painted++;
   return {shots:practice.shots,hits:practice.hits,groupLen:practice.group.length,heads:practice.heads,painted};
  })()`);
  assert(rangeState.hits>0&&rangeState.groupLen===rangeState.hits&&rangeState.painted>80);
  await press('b');
  assert.deepEqual(await ev('[practice.original,practice.shots,practice.hits,practice.heads,practice.group.length]'),[true,0,0,0,0]);
  await press('Tab');
  await wait('mode==="home"&&!practice&&!$("modal").hidden');

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v1.5 #bench/#parts hash routes, tactical presets, slot filter pills, equip-all, responsive fit, shot-grouping HUD');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
