const {chromium}=require('playwright'), {pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
let b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1440,height:900}}),err=[];
t.on('pageerror',e=>{err.push(e);console.error(e)});t.setDefaultTimeout(10000);
const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/'+name+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.locator('.launch').click();await t.waitForFunction(()=>typeof p==='object'&&!!near);
await t.keyboard.press('f');await t.waitForFunction(()=>opened?.found>0);await t.locator('#finds button').first().click();await t.keyboard.press('f');assert.equal(await ev('p.bag.length'),1);
await t.keyboard.press('Tab');assert.equal(await ev('mode'),'bag');await t.locator('.primary:visible').click();
await t.keyboard.press('q');assert.ok(await ev('scanAt>=0'));
let result=await t.evaluate(()=>{
let k=345;Math.random=()=>((k=Math.imul(k,16807)>>>0)/4294967296);
let waypoints=[[0,-9],[0,15],[14,15],[16,11],[45.8,10]];
let points=[],i=0;
for(let j=0;j<5200&&mode==='play';j++){
let a=waypoints[i];let enemy=foes.filter(e=>e.hp>0&&dist(e,p)<30&&visible(p,e,p.eye,1.6)).sort((a,b)=>dist(a,p)-dist(b,p))[0];
held.clear();aim=shoot=!!enemy;
if(enemy){p.yaw=Math.atan2(enemy.x-p.x,p.z-enemy.z);p.pitch=Math.atan2(1.62-p.eye,dist(p,enemy))}
else if(a){
let dx=a[0]-p.x,dz=p.z-a[1];if(Math.hypot(dx,dz)<.58){
if(!i&&near?.kind===1){searchBag();advanceSearch(near.durations[0]+.01);takeOne(0);resume()}if(!i&&!hasCore())throw Error('missing objective');
points.push([p.x,p.z,timer(elapsed),p.kills]);i++;continue}
p.yaw=Math.atan2(dx,dz);p.pitch=0;held.add('KeyW');held.add('ShiftLeft')
}
if(!enemy&&p.hp<64&&p.heals>0)action('heal');
if(!enemy&&p.ammo[0]<8)action('reload');
tick(1/60)
}
return {points,mode,hp:p.hp,elapsed,kills:p.kills,stash:save.stash,length:foes.length,wins:save.wins,cash:save.money,bag:p.bag,pos:[p.x,p.z]}
});
console.log(result);await snap('result');assert.equal(result.wins,1);assert.equal(result.cash,14000);assert.equal(result.stash.length,1);assert.equal(result.length,16);
await t.getByText('返回大厅',{exact:true}).click();await t.locator('.kit').click();
await t.getByText(/全部出售/).click();assert.equal(await ev('save.stash.length'),0);
await t.locator('.dialog').getByText('改枪台',{exact:true}).click();await t.locator('[data-gun="1"]').click();await t.locator('[data-mount="3"]').click();await t.locator('[data-choice="2"]').click();await t.locator('#install').click();
await t.reload();await t.locator('#hard').click();await t.locator('.kit').click();await t.locator('.option').nth(1).click();await t.locator('.close').click();await t.locator('.launch').click();
await t.waitForFunction(()=>typeof p==='object'&&!!near);assert.deepEqual(await ev('[p.kit,foes.length,p.ammo[0],save.mods[0]]'),[1,20,48,true]);
await t.keyboard.press('2');await t.waitForFunction(()=>p.swap===0);await t.keyboard.press('g');assert.equal(await ev('p.nades'),1);await t.keyboard.press('f');await t.waitForFunction(()=>opened?.found>0);await t.locator('#finds button').first().click();await t.keyboard.press('f');
console.log(await ev('({weapon,grenades:p.nades,bag:p.bag})'));
await t.evaluate(()=>{for(let j=0;j<600&&mode==='play';j++)tick(.033)});
console.log(await ev('[mode,p.hp,p.armor,save.raids,save.stash.length]'));if(await ev('mode==="play"'))await ev('for(let i=0;i<16000&&mode==="play";i++)tick(.033)');
assert.deepEqual(await ev('[mode,save.wins,save.raids,save.stash.length]'),['end',1,2,0]);assert.equal(err.length,0);console.log('PASS')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})

