const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
let b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
let t=await b.newPage({viewport:{width:1366,height:768}}),err=[];
t.on('pageerror',e=>{err.push(e);console.error(e)});t.setDefaultTimeout(10000);
const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/'+name+'.jpg',quality:93}),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.locator('.launch').click();await wait('near');await press('f');await wait('opened?.found===4');await snap('field');
await ev('foes.forEach(e=>e.fire=300);opened.contents=[{...catalog[3]},{...catalog[16]},{...gearDefs[0]},{...catalog[19]},{...gearDefs[1]},{...gearDefs[2]}];opened.rows=0;opened.found=6;layoutCrate(opened);renderLoadout()');
const move=async (source,zone,x,y,rot=false)=>{
 let a=await t.locator(source).boundingBox(),to=await t.locator(zone).boundingBox(),unit=(await t.locator('#pockets').boundingBox()).width/5;
 await t.mouse.move(a.x+a.width/2,a.y+a.height/2);await t.mouse.down();
 await t.mouse.move(to.x+(x===null?to.width/2:x*unit),to.y+(y===null?to.height/2:y*unit),{steps:6});
 if(rot){await press('r');await snap('rotating')}
 await t.mouse.up()
};
await move('#finds [data-i="0"]','#pockets',.5,1.5,true);
console.log(await ev('p.bag'));assert.deepEqual(await ev('sizes(p.bag[0])'),[1,3]);
await move('#finds [data-i="1"]','#vault',.5,.5);
assert.equal(await ev('p.secure[0]?.id'),'ruby');
await move('#finds [data-i="2"]','[data-equip="head"]',null,null);
assert.equal(await ev('p.gear.head.guard'),.18);
await move('#finds [data-i="3"]','#vault',1,1);assert.equal(await ev('opened.contents[3].id'),'server');
await move('#finds [data-i="3"]','#pockets',2.5,1);
await move('#finds [data-i="4"]','[data-equip="body"]',null,null);
assert.equal(await ev('p.armor'),100);
await move('#finds [data-i="5"]','[data-equip="ears"]',null,null);assert.equal(await ev('scanRange()'),50);
await snap('geared');await t.setViewportSize({width:628,height:628});await snap('gridSmall');
await press('f');await press('Tab');assert.equal(await ev('mode'),'bag');
await t.locator('#pockets .cargo').first().click();await snap('gridBag');await t.setViewportSize({width:1366,height:768});await snap('gridLarge');
await t.locator('.tidy').click();assert.equal(await ev('usedCells(p.bag)'),9);
await ev('hurt(10,{x:1,z:1})');assert.ok(await ev('p.armor>94&&p.armor<95'));
await ev('finish(false,"测试阵亡")');
assert.deepEqual(await ev('save.stash.map(i=>i.id)'),['ruby']);
await snap('saved');await t.reload();assert.equal(await ev('save.stash[0].id'),'ruby');await ev("save.stash.push(...gearDefs.map(g=>({...g})));save.mods[2]=true;armory()");
await snap('armory');await t.locator('.depot .grade3').click();await t.getByText('下局装备').click();assert.equal(await ev('save.ready.head.id'),'helmet');
await t.locator('.readyTile').nth(2).click();await t.getByText('装备',{exact:true}).click();await t.reload();
await t.locator('.launch').click();await wait('near');await press('Tab');
assert.deepEqual(await ev('[scanRange(),p.gear.head.guard,capacity(),Object.keys(save.ready).length]'),[50,.18,30,0]);
await ev('p.bag=[{...catalog[3]},{...catalog[0]},{...catalog[19]},{...catalog[18]},{...catalog[14]},{...catalog[5]},{...catalog[8]}];arrange(p.bag,dims("pack"));renderLoadout()');
await snap('upgraded');await ev("p.bag=[{...catalog[3],x:0,y:0}];renderLoadout()");
await t.locator('#pockets button').click({button:"right"});assert.deepEqual(await ev('sizes(p.bag[0])'),[1,3]);
assert.ok(await t.evaluate(()=>{
 let core={name:"加密黑匣",id:"case",v:0,core:true,x:3,y:0};p.bag.push(core);
 if(planMove(core,'pack','safe'))return false;
 let ruby={...catalog[16],x:0,y:0};p.secure.push(ruby);
 let tiny={...catalog[0],x:1,y:0};p.bag.push(tiny);
 let test=planMove(tiny,'pack','safe',loc(0,0));
 if(!test||test.other!==ruby)return false;commitMove(test);
 if(!p.bag.includes(ruby)||!p.secure.includes(tiny))return false;
 dropLoot('pack',ruby);
 if(!bags.at(-1).dropped||bags.at(-1).contents[0]!==ruby)return false;
 finish(true,"测试成功");return true
}));
assert.deepEqual(await ev('save.stash.map(it=>it.id).sort()'),['helmet','phones','ruby','tape','vest','wrench']);
assert.equal(err.length,0);console.log('PASS: rotate, grid drag, vault, reject oversized, armor, helmet, headset, sort, fail and reload')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
