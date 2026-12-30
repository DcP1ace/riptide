const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const t=await b.newPage({viewport:{width:1366,height:768}}),errors=[],ev=c=>t.evaluate(c);
 t.on('pageerror',e=>errors.push(e.message));
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#supply');
 await t.locator('#roundQty').fill('17');await t.locator('.stepBtn').last().click();
 assert.equal(await t.locator('#roundQty').inputValue(),'18');
 await ev('save.ready.ammo=makeAmmoStack(5,1);persist()');await t.reload();
 assert(await ev('!save.ready.ammo&&countRoundsIn(save.loadout,5)===1'));
 const enter=async prep=>{
  await ev(prep+';dismiss();startRaid();foes.forEach(e=>e.fire=999)');
  await t.waitForFunction('mode==="play"&&p.swap<=0',null,{timeout:30000})
 };
 const leave=async success=>{
  await ev('finish('+success+',"演练结束")');
  await t.waitForFunction('!document.pointerLockElement');await ev('leave()')
 };
 await enter('save.task=3;save.ready.body=asItem(armorLine[4])');
 assert.deepEqual(await ev('[p.pen,p.ammo[0],p.reserve[0],haul().found,taskDone(true)]'),[5,1,0,0,false]);
 await leave(true);
 assert(await ev('countRoundsIn(save.stash,5)===1&&save.traders.bestRaid===0&&!save.doneTasks.includes(3)'));
 await enter('save.stash=[];save.loadout=[makeAmmoStack(4,40),makeAmmoStack(5,50)];setChamberPen(1)');
 assert.equal(await ev('p.pen'),1);
 await ev('swapMagazine(4);fire();swapMagazine(5);swapMagazine(1);swapMagazine(5)');
 assert.deepEqual(await ev('[p.ammo[0],p.reserve[0],haul().rounds,haul().found]'),[30,20,89,0]);
 await leave(true);
 assert.deepEqual(await ev('levels.map(r=>countRoundsIn(save.stash,r))'),[0,0,0,39,50]);
 await enter('save.stash=[];save.loadout=[makeAmmoStack(4,60),makeAmmoStack(4,30)];save.kit=5;save.licenses[5]=true;save.fits[5][3]=3');
 assert.equal(await ev('p.ammo[0]'),90);
 await leave(true);
 assert.deepEqual(await ev('save.stash.map(o=>o.count)'),[60,30]);
 await enter('save.kit=0;save.stash=[];save.loadout=[makeAmmoStack(4,60),makeAmmoStack(4,25)];save.chamberPen=4');
 await ev('p.secure.push({...makeAmmoStack(3,15),x:0,y:0});near=bags[0];Object.assign(near,{extra:true,contents:[makeAmmoStack(4,48)],found:1,durations:[0]});layoutCrate(near);searchBag();takeAll()');
 assert.deepEqual(await ev('[mode,haul().found,haul().rounds,countRoundsIn(p.bag,4)]'),['play',48*52+15*20,148,103]);
 await leave(false);
 assert.deepEqual(await ev('levels.map(r=>countRoundsIn(save.stash,r))'),[0,0,15,0,0]);
 await ev('save.stash=[{...catalog[18]}];armory()');
 assert.equal(await ev('eligibleTraderItems(2).length'),0);
 await t.locator('.depot button').first().click();assert(await t.getByText('带入出战背包',{exact:true}).isVisible());
 await ev('armory()');await t.locator('.preflight button').last().click();
 assert.equal(await ev('save.loadout[0].id'),'key');
 for(let map=0;map<4;map++){
  await enter('save.map='+map+';save.loadout=[makeKeycard(save.map,1),'+(map?'makeRepairKit(0)':'save.loadout[0]')+']');
  const result=await ev(`(()=>{
   const v=raidVault,goal={x:v.cx,z:v.cz+3},route=pathWaypoint(start,goal);
   p.x=v.cx;p.z=v.cz+2.65;tick(.01);interactF();
   p.z+=4;tick(.01);const canceled=!task&&!v.open;
   p.z=v.cz+2.65;tick(.01);interactF();
   for(let i=0;i<52;i++)tick(.033);
   return [dist(route.at(-1),goal),canceled,v.open,p.bag.filter(o=>o.gear==='key').length,p.vaultsOpened]
  })()`);
  assert.deepEqual(result,[0,true,true,map?0:1,1]);
  if(map<3)await leave(true)
 }
 await ev('p.bag.push({...catalog[17]},{...catalog[14]});p.kills=5;finish(true,"已从东侧闸口离开")');
 assert.deepEqual(await ev('[save.traders.bestRaid,save.history[0].loot]'),[113400,123900]);
 await t.screenshot({path:'work/report26.jpg',quality:92});
 await t.setViewportSize({width:390,height:844});
 assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth+1'));
 await t.getByText('查看可领奖励',{exact:true}).click();assert(await t.locator('#claimQuestBtn').isEnabled());
 assert.deepEqual(errors,[]);
 console.log('PASS: legacy 1 round, mixed ammo, 100-round magazine, partial stacks, secure loss, all 4 vaults, quest accounting & results')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
