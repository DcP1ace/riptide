const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

const locked=()=>t.waitForFunction(()=>mode==='play'&&document.pointerLockElement===view,null,{timeout:3200});
const searching=()=>t.waitForFunction(()=>mode==='search'&&!document.pointerLockElement,null,{timeout:3200});
await ev(()=>{foes.forEach(e=>e.fire=900)});
await locked();
await t.keyboard.press('f');await searching();
assert(await ev(()=>uiRefs.cratePreview.querySelector('img')?.naturalWidth>0));
await t.waitForTimeout(565);await snap('crate32');
await t.keyboard.press('f');await locked();
for(let i=0;i<15;i++){
 await t.keyboard.press('f');await t.keyboard.press('f');await locked()
}
const yaw=await ev(()=>p.yaw);
await t.mouse.move(450,350);await t.mouse.move(541,352,{steps:3});
await t.waitForFunction(y=>p.yaw!==y,yaw,{timeout:2000});
await ev(()=>{near.contents=[{...catalog[0]}];near.rows=near.found=near.progress=0;near.durations=[.65]});
await t.keyboard.press('f');await searching();await t.keyboard.down('Space');await locked();await t.keyboard.up('Space');
assert(await ev(()=>p.bag.some(o=>o.id===catalog[0].id)&&!p.jumpBuffer));
const report=await ev(()=>{
 const saved=solids.splice(0),a={x:0,z:0};
 solids.push({l:1,r:2,t:-2,b:2,lo:0,h:3});
 move(a,4,.7);move(a,.1,.6);
 const e=foes[0];e.yaw=0;e.x=.53;e.z=0;
 const clip=fitFall(e,'FallRight');
 solids.splice(0,1,...saved);
 const enemy=foes[1],rig=enemy.mixer.getRoot();
 const knee=rig.getObjectByName('LowerLeg_R');
 clearReaction(enemy);
 // Quaternion.angleTo assumes unit quaternions. GLB paths carry float32 roundoff.
 const rotation=()=>knee.quaternion.clone().normalize();
 const original=rotation();
 enemy.yaw=0;
 markReaction(enemy,new V(0,0,1),new V(enemy.x+.1,.56,enemy.z),false,p.primary,false);
 applyReaction(enemy);
 const bend=rotation().angleTo(original);
 clearReaction(enemy);
 const residual=rotation().angleTo(original);
 injure(enemy,9999,false);
 const loot=enemy.loot,hidden=!loot.mesh.visible;
 for(let i=0;i<85;i++)ai(1/60);
 return {slide:a,clip,hidden,bend,residual,shadow:enemy.shadow.position.length(),landed:enemy.landed,visible:loot.mesh.visible}
});
console.log(report);
assert(Math.abs(report.slide.x-.65)<.001&&Math.abs(report.slide.z-1.3)<.001);
assert.notEqual(report.clip,'FallRight');
assert(report.hidden&&report.landed&&report.visible&&report.shadow>.25);
assert(report.bend>.09&&report.residual<1e-5);
console.log('PASS: F / Space, pointer lock, mouse turn, sliding, wall-aware fall and delayed loot');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})