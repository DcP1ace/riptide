const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
let t=await b.newPage({viewport:{width:1366,height:768}}),errors=[];
t.on('pageerror',e=>{errors.push(e);console.error(e)});t.setDefaultTimeout(14000);
const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/'+name+'.jpg',quality:90}),hit=(s,n=0)=>t.locator(s).nth(n).click(),key=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await ev('localStorage.setItem(key,JSON.stringify({money:5000,wins:7,stash:[],mods:[false,false,false]}))');await t.reload();
assert.deepEqual(await ev('[save.wins,save.operator,save.meds,fee(0)]'),[7,0,0,0]);
await hit('.kit');for(let i=0;i<4;i++)await hit('.audition button',i);assert.equal(await ev('reports.size'),4);await key('Escape');
await snap('lobby14');await hit('#crewPick');await snap('squad14');await hit('.crewCard',1);await key('Escape');
await hit('nav button',3);await snap('market14');
await hit('.listing',1);assert(await t.locator('#trade').isDisabled());await hit('.listing',2);await hit('#trade');
await hit('.listing',3);await hit('#trade');assert.deepEqual(await ev('[save.money,save.meds,save.ready.ears.id]'),[1450,1,'phones']);
await t.setViewportSize({width:390,height:844});await snap('marketPhone14');await key('Escape');await snap('phone14');await hit('#crewPick');await snap('crewPhone14');
await t.setViewportSize({width:1366,height:768});await t.reload();
await hit('.launch');await wait('near');
assert.deepEqual(await ev('[p.gear.ears.id,p.operator,p.heals,save.meds]'),['phones',1,3,0]);
await ev('p.hp=30;foes.forEach(e=>e.fire=200)');await key('q');await key('q');
assert(await ev('p.hp>=55&&p.hp<75&&cooldown()<=28.8&&scanAt===-100'));
await ev("prepareBox(near);near.contents=[catalog[12],catalog[17],catalog[0]].map(o=>({...o}));near.durations=[1.5,2,2];");
await key('f');assert.equal(await t.locator('#finds .unknown').count(),1);
await wait('opened.found===1');await t.waitForTimeout(330);await snap('gold14');await wait('opened.found===2');await t.waitForTimeout(330);await snap('red14');
assert(await ev('p.hp<=85.001&&p.hp>=55&&opened.found===2'));
await wait('opened.found===3');await key('Space');assert.equal(await ev('p.bag.length'),3);
await ev('finish(true,"演练");leave();market(true)');await hit('#trade');assert.equal(await ev('save.stash.length'),3);
await ev('market(true,0)');await hit('#trade');await hit('.marketNav button');await hit('.listing',5);await hit('#trade');await hit('.listing',1);await hit('#trade');await hit('.marketNav button',2);await hit('[data-part=mount3_2]');await hit('#trade');
assert(await ev('save.kit===2&&fee(2)===0&&save.mods[0]&&save.ready.body.dur===100'));
const money=await ev('save.money');await t.reload();await hit('#crewPick');await hit('.crewCard',3);await key('Escape');await hit('.launch');await wait('near&&p.swap===0');
assert.deepEqual(await ev('[save.money,p.armor,p.ammo[0]]'),[money,100,24]);
await ev('p.armor=39');await key('q');assert.equal(await ev('p.armor'),79);
await t.mouse.down();await wait('p.ammo[0]<23');await t.mouse.up();await key('r');await wait('task===null');assert.equal(await ev('p.ammo[0]'),24);
let peaks=await ev('Array.from({length:5},(_,i)=>{let data=reportBuffer(i,1).getChannelData(0);return Math.max(...data.map(Math.abs))})');assert(peaks.every(n=>n>.25&&n<=1));console.log('Report peaks',peaks);
await ev('finish(false,"演练");leave();selectCrew(2);dismiss()');await hit('.launch');await wait('near');await key('q');
assert(await ev('boosted(2)&&!boosted(3)&&p.stamina===100&&scanAt===-100'));
await ev('finish(false,"演练");leave();armory();showcase(false);inspectCatalog(17)');await t.getByText('预览声光').click();await t.waitForTimeout(330);await snap('preview14');
assert.equal(errors.length,0);console.log('PASS: market, credit limits, gear carry, medical, abilities, search, red/gold, firing, audio, reload, storage');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
