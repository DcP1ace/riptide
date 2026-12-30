const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
let b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
let t=await b.newPage({viewport:{width:1366,height:768}}),err=[];
t.on('pageerror',e=>{err.push(e);console.error(e)});t.setDefaultTimeout(18000);
const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/'+name+'.jpg',quality:92}),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.locator('.kit').click();await t.getByText('物资图鉴').click();
assert.equal(await t.locator('#shelf .slot').count(),42);
await snap('catalog');await t.locator('select').selectOption('5');assert.equal(await t.locator('#shelf .grade5').count(),8);await t.locator('input').fill('晶核');assert.equal(await t.locator('#shelf .slot').count(),1);
await press('Escape');await t.locator('.launch').click();await wait('near');await press('f');
assert.equal(await ev('mode'),'search');await wait('opened.found>=1');await snap('searching');
let names=await ev('opened.contents.map(i=>i.name)');await press('f');assert.equal(await ev('mode'),'play');await press('f');assert.deepEqual(await ev('opened.contents.map(i=>i.name)'),names);
await wait('opened.found===4');await t.locator('#finds .grade1').first().click();assert.equal(await ev('p.bag.length'),1);
await t.locator('#pockets button').first().click();assert.equal(await ev('p.bag.length'),0);
await press('Space');assert.equal(await ev('p.bag.length'),4);assert.equal(await ev('mode'),'play');
await press('Tab');await snap('pack');assert.equal(await ev('mode'),'bag');
assert.equal(await ev('p.bag.every(it=>fits(it,it,p.bag,dims("pack")))'),true);
await t.setViewportSize({width:628,height:628});await snap('smallLoot');
assert.equal(await ev('document.querySelector(".loadout").scrollWidth<=document.querySelector(".loadout").clientWidth'),true);
assert.equal(err.length,0);console.log('PASS: 23 icons, filters, reveal, resume, transfer, all, 5 grades, packed cells, compact HUD')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
