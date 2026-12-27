const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const t=await b.newPage({viewport:{width:1366,height:768}}),errors=[];
 t.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,270))});t.setDefaultTimeout(14000);
 const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/grade'+name+'.jpg',quality:90}),hit=s=>t.locator(s).click(),key=k=>t.keyboard.press(k);
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#supply');
 assert.equal(errors.length,0);
 await snap('Store');await hit('[data-rank="5"]');assert(await t.locator('#trade').isDisabled());
 await t.setViewportSize({width:390,height:844});await snap('Phone');assert(await ev('document.querySelector(".dialog").scrollWidth<=document.querySelector(".dialog").clientWidth'));
 await t.setViewportSize({width:1366,height:768});
 await ev('save.ready.body={id:"vest",gear:"body",name:"重型防弹衣",r:4,dur:61,v:9600};save.money=50000;persist()');
 await t.reload();assert.equal(await ev('chosenVest().dur'),61);
 await hit('#trade');
 await hit('.supplyTabs button:nth-child(2)');await hit('[data-rank="5"]');await snap('Armor');await hit('#trade');
 assert.deepEqual(await ev('[save.money,save.stash[0].dur,save.ready.body.dur,plannedAmmoTier(),countRoundsIn(save.loadout,3)]'),[23280,61,140,3,60]);
 await t.reload();await key('Escape');await hit('.kit');await snap('Kit');await key('Escape');
 const grid=await ev('levels.map(a=>levels.map(b=>resolvePlate(34,a,b,armorLine[b-1].dur).loss))');
 for(let a=0;a<5;a++)for(let j=0;j<5;j++){
 assert(grid[a][j]>0&&grid[a][j]<34);if(j)assert(grid[a][j]<grid[a][j-1]);if(a)assert(grid[a][j]>grid[a-1][j])
 }
 assert(await ev('resolvePlate(34,1,5,1).loss>32&&resolvePlate(34,1,5,0).loss===34'));
 await ev('trial(0,0,0)');await t.waitForFunction('practice&&p.swap<=0');await key('t');await key('y');await ev('fire()');await snap('Range');
 assert(await ev('practice.lastImpact.dur<100&&practice.lastImpact.loss>16'));
 await key('x');assert(await ev('practice.targets.every(t=>t.dur===100)&&!practice.lastImpact'));
 assert.deepEqual(await ev('[p.pen,practice.grade,plannedAmmoTier()]'),[4,4,3]);
 await key('Tab');await key('Escape');await hit('.launch');await t.waitForFunction('mode==="play"&&!practice&&p.swap<=0',null,{timeout:30000});
 assert.deepEqual(await ev('[p.armor,p.pen,ammoClass(1),Object.keys(save.ready).length,save.loadout.length,p.ammo[0],p.reserve[0]]'),[140,3,1,0,0,30,30]);
 await ev('foes.forEach(e=>e.fire=900);hurt(10,{x:1,z:1,pen:1})');assert(await ev('p.armor>130&&Math.abs(p.hp-99.6)<1e-6&&p.gear.body.dur===p.armor'));
 await snap('Raid');await key('Tab');await snap('Bag');await key('Tab');
 assert(await ev('(()=>{const e=foes[0];e.z=p.z-5;e.x=p.x;const initial=e.plate;p.pitch=-.11;p.yaw=0;cameraTick(0);fire();return e.hp<e.max-30&&e.plate<initial&&strikePlate(e,90,true)===90})()'));
 await ev('const dummy=foes[0];dummy.plate=1;strikePlate(dummy,10,false);injure(dummy,999,false);prepareBox(bags.at(-1))');
 assert(await ev('p.impactInfo.label.includes("破甲")&&bags.at(-1).contents.some(o=>o.gear)'));
 await ev('p.secure.push(makeAmmoStack(4,42));finish(true,"测试");leave()');
 assert(await ev('save.stash.some(o=>o.gear==="ammo"&&o.r===3&&o.count===30)&&save.stash.some(o=>o.gear==="ammo"&&o.r===4&&o.count===42)&&save.stash.some(o=>o.r===5&&o.dur<140)'));
 await ev('moveStashToLoadout(save.stash.findIndex(g=>g.gear==="ammo"&&g.r===4));setChamberPen(4)');
 assert(await ev('plannedAmmoTier()===4&&countRoundsIn(save.loadout,4)===42'));
 assert.deepEqual(errors,[]);console.log('PASS: 25 combinations, per-round shop, legacy saves, range, live gear, loot and extraction')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
