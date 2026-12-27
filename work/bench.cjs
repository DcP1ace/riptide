const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 let t=await b.newPage({viewport:{width:1366,height:768}}),err=[];
 t.on('pageerror',e=>{err.push(e);console.error(e)});t.setDefaultTimeout(12000);
 const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/'+name+'.jpg',quality:92}),click=(s,n=0)=>t.locator(s).nth(n).click(),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
 await click('nav button',4);await snap('factory15');assert.equal(await t.locator('#rigScene canvas').count(),1);
 
 await click('[data-choice="3"]');let old=await ev("JSON.stringify(save)");
 await click('.tryGun');await wait('practice&&p.swap===0');await snap('range15');
 await t.mouse.down();await wait('practice.shots>=5');await t.mouse.up();assert(await ev('practice.hits>0'));
 await press('b');assert(await ev('practice.original&&!p.primary.power'));await press('b');assert(await ev('p.primary.power===4'));
 await t.mouse.down({button:'right'});await wait('ads>.97');await snap('rangeAim15');await t.mouse.up({button:'right'});
 await press('Tab');await wait('mode==="home"&&!practice');assert.equal(await ev("JSON.stringify(save)"),old);
 await click('[data-choice="2"]');await snap('try15');await click('#install');
 assert.deepEqual(await ev('[save.money,save.fits[0][0],save.fits[1][0]]'),[3200,2,0]);
 await click('[data-mount="3"]');await click('[data-choice="3"]');assert(await t.locator('#install').isDisabled());
 await click('[data-choice="1"]');await click('#install');await click('[data-mount="2"]');
 await t.getByText('配件市场',{exact:true}).click();await snap('parts15');
 await click('#trade');assert.equal(await ev('save.money'),1000);await click('.fitTarget button',1);await click('#trade');assert.deepEqual(await ev('[save.money,save.fits[1][2]]'),[1000,2]);
 await press('Escape');await t.reload();assert.deepEqual(await ev('save.fits[0]'),[2,0,2,1,0]);
 await ev('localStorage.setItem(key,JSON.stringify({money:60000,mods:[true,true,true],wins:8}))');
 await t.reload();assert(await ev('save.wins===8&&save.fits.every(f=>f.join()==="0,2,0,2,0")&&capacity()===30'));
 await ev('bench(0)');for(let j=0;j<5;j++){await click('[data-mount="'+j+'"]');await click('[data-choice="3"]');await click('#install')}
 await snap('build15');assert.deepEqual(await ev('save.fits[0]'),[3,3,3,3,3]);
 let pos=await t.locator('#rigScene').boundingBox();await t.mouse.move(pos.x+100,pos.y+100);await t.mouse.down();await t.mouse.move(pos.x+170,pos.y+115,{steps:5});await t.mouse.up();assert(await ev('turn>-.6'));
 await t.setViewportSize({width:628,height:628});await snap('small15');
 await t.setViewportSize({width:390,height:844});await snap('phone15');await ev("partStore(0,3,3)");await snap('phoneMarket15');
 await t.setViewportSize({width:1366,height:768});await t.reload();await click('.launch');await wait('near&&p.swap===0');
 await snap('hip15');assert(await ev('p.primary.quiet&&p.primary.cap===48&&p.ammo[0]===48&&p.primary.power===4&&p.primary.load>2&&p.primary.strafe<1'));
 await t.mouse.down({button:'right'});await wait('ads>.975');await snap('scope15');assert(await ev('cam.fov<24&&!models[0].visible'));await t.mouse.up({button:'right'});
 await t.mouse.down();await wait('p.ammo[0]<46');await t.mouse.up();await press('r');await wait('!task');assert.equal(await ev('p.ammo[0]'),48);
 await ev("finish(false,'演练');leave();resetGun(0);dismiss()");await t.reload();
 assert(await ev('save.fits[0].every(v=>!v)&&save.fits[1][1]===2&&partOwned(mountTable[1][3])'));
 await ev('bench(0,0,1)');await click('#install');await press('Escape');await click('.launch');await wait('near');await t.mouse.down({button:'right'});await wait('ads>.985');await snap('redDot15');await t.mouse.up({button:'right'});
 await ev("finish(false,'演练');leave();mountOn(0,0,2);dismiss()");await click('.launch');await wait('near');assert(await ev('models[0].userData.fitted===save.fits[0].join()'));
 await t.mouse.down({button:'right'});await wait('ads>.97');await snap('two15');
 assert.equal(err.length,0);
 assert(await ev('guns.slice(0,3).every((_,i)=>Array.from({length:1024},(_,j)=>tune(i,defaultFit().map((_,s)=>(j>>(2*s))&3))).every(g=>g.kick>0&&g.side>0&&g.load>0&&g.zoom>0&&g.aimRate>0&&g.cap>0&&g.disp>0&&g.strafe>0&&g.center>0))'));
 console.log('PASS: 3072 builds, free trial, gun bench, rotate, store, cross-weapon ownership, funds, save migration, reset, scoped ADS, reload, next raid model')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
