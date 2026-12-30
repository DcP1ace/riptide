const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
t.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,250))});
const ev=s=>t.evaluate(s),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

assert(await ev(()=>{
 const w=hud.width,s=renderer.getPixelRatio();
 const old=elapsed;elapsed=2;
 for(let i=0;i<110;i++)paceScene(1/30);
 const reduced=renderScale===.72&&renderer.getPixelRatio()<s&&w===hud.width;
 for(let i=0;i<840;i++)paceScene(1/120);
 elapsed=old;return reduced&&renderScale===1
}));
await ev(()=>{
 foes.forEach(e=>e.fire=999);
 const box=near;prepareBox(box);
 box.contents=[1,3,4,5].map(r=>({...catalog.find(it=>it.r===r)}));
 box.durations=[.31,1.5,1,1.1];box.extra=true;window.fixture=box
});
await t.keyboard.press('f');
await t.waitForFunction(()=>opened.found===1);
await t.keyboard.press('Space');
assert(await ev('p.bag.length===1&&mode==="search"&&!opened.contents[0]&&countLeft(opened)===3'));
await t.waitForFunction(()=>opened.found===2);
await ev('window.firstTile=document.querySelector("#finds button")');
await t.waitForFunction(()=>opened.found===3);
assert(await ev('firstTile.isConnected&&document.querySelector("#rarityFx.grade4")!==null'));
await t.waitForFunction(()=>opened.found===4);
await snap('red28');
await t.keyboard.press('Space');
assert(await ev('p.bag.length===4&&mode==="play"&&fixture.used'));
await ev(()=>{
 const box=near=bags.find(b=>!b.used&&b.kind===0);
 prepareBox(box);box.contents=[1,2,1].map(r=>({...catalog.find(it=>it.r===r&&area(it)<=2)}));
 box.durations=[.5,.5,.5];box.extra=true;searchBag()
});
await t.keyboard.down('Space');await t.waitForFunction(()=>mode==='play',null,{timeout:4000});await t.keyboard.up('Space');
assert(await ev('p.bag.length===7&&!held.has("Space")'));
const combat=await ev(()=>{
 const foe=foes[0];Object.assign(foe,{x:p.x,z:p.z-5,hp:90,plate:1,wait:5});
 p.yaw=0;p.pitch=-.11;cameraTick(0);fire();
 const body={broke:p.confirm?.broke,total:p.confirm?.total,plate:foe.plate};
 ai(.01);ai(.01);const flinch=foe.actions?.Flinch?.time;
 firing=0;p.yaw=p.pitch=0;cameraTick(0);fire();drawHUD();
 return {body,flinch,dead:foe.hp<=0,head:p.confirm?.head,kill:p.elim?.count}
});
console.log(combat);assert(combat.body.broke&&combat.body.total>30&&combat.flinch>.01&&combat.dead&&combat.head&&combat.kill===1);
await snap('kill28');
const check=await ev(()=>{
 const e=exits[1],x=p.x,z=p.z;
 p.x=e.x;p.z=e.z;checkEvac(2);const entered=extract===2;
 p.x=x;p.z=z;checkEvac(.01);const aborted=!extract&&!airlift;
 p.x=e.x;p.z=e.z;checkEvac(3.7);return {entered,aborted}
});
assert(check.entered&&check.aborted);await snap('zone28');
await t.waitForFunction(()=>airlift?.drawn);
const settled=await ev('JSON.stringify(save)');
assert(await ev('mode==="end"&&save.wins===1&&save.stash.length>=7&&JSON.stringify(JSON.parse(localStorage.getItem(key)))===JSON.stringify(save)'));
await t.waitForTimeout(1150);await snap('lift28');
await t.keyboard.press('Space');
assert(await ev('!airlift&&!$("modal").hidden&&save.raids===1&&cam.visible&&mobGroup.visible&&fxGroup.visible&&!aircraft.root.visible'));
assert.equal(await ev('JSON.stringify(save)'),settled);
await t.getByText('返回大厅',{exact:true}).click();
await ev(()=>{location.hash='evac'});
await t.getByText('播放演示',{exact:true}).click();
await t.waitForFunction(()=>airlift?.drawn);
await t.waitForFunction(()=>!airlift&&mode==='home');
assert.equal(await ev('JSON.stringify(save)'),settled);
console.log('PASS: partial loot, retained cells, rare drops, held Space, armor/head/kill, interrupted exit, settlement, skip and preview');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
