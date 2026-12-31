const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

const press=k=>t.keyboard.press(k);
const wait=fn=>t.waitForFunction(fn,null,{timeout:4500});
await ev(()=>foes.forEach(e=>e.fire=999));
await snap('entry33');
const place=async(x,z,yaw=0,pitch=-.1)=>{
 await ev(([x,z,yaw,pitch])=>{clearMotion();Object.assign(p,{x,z,yaw,pitch,y:0,vy:0,stamina:100});cameraTick(0);fieldFocus()},[x,z,yaw,pitch]);
 await t.waitForTimeout(110)
};
const door=await ev(()=>{const d=fieldDoors.find(d=>d.station);return {x:d.x,z:d.z}});
assert(await ev(()=>fieldDoors.length===3&&near===bags[0]));
await place(0,82,Math.PI);
assert(await ev(()=>!near&&!nearNode));
await press('f');assert.equal(await ev(()=>mode),'play');
await place(door.x,door.z+2.4,0,.08);
assert.equal(await ev(()=>nearNode?.kind),'door');
await snap('door33');
assert(await ev(()=>!visible(p,bags[1],p.eye,.6)));
await press('f');await wait(()=>fieldDoors.find(d=>d.station).k===1);
assert(await ev(()=>visible(p,bags[1],p.eye,.6)));
await press('l');await wait(()=>fieldLight.intensity>0);await snap('open33');await press('l');
await t.keyboard.down('w');await wait(()=>p.z<fieldDoors.find(d=>d.station).z+.28);await t.keyboard.up('w');
await place(door.x,door.z+.12,0,.08);
assert(await ev(()=>doorBlocked(fieldDoors.find(d=>d.station))));
await ev(()=>toggleShutter(fieldDoors.find(d=>d.station)));
assert.equal(await ev(()=>fieldDoors.find(d=>d.station).target),1);
await place(door.x,door.z-.89,0,-.44);
assert(await ev(()=>near===bags[1]));
await t.mouse.down({button:'middle'});await t.mouse.up({button:'middle'});
assert(await ev(()=>p.pin?.target===bags[1]));
await press('f');await wait(()=>mode==='search'&&opened===bags[1]&&opened.found>=1);
await press('f');await wait(()=>mode==='play');
await place(door.x,door.z-1,Math.PI);await press('f');
await wait(()=>fieldDoors.find(d=>d.station).k===0);
await place(door.x,door.z+1);
const stop=await ev(()=>{move(p,0,-2);return p.z});
assert(stop>door.z);
await place(4.61,82-4.3+.27+1.05,0,-.22);
assert(await ev(()=>p.canVault));await snap('vault33');
await press('Space');await wait(()=>p.vault&&p.y>.42);await wait(()=>!p.vault);
assert(await ev(()=>p.z<77.4&&p.y===0));
await place(4.61,82-4.3+.27+1.05,0,-.22);
assert(await ev(()=>{const t=vaultRoute();if(!t)return false;const z=t.z+t.dz;solids.push({l:4,r:5,t:z-.1,b:z+.1,h:2.4,lo:0});const blocked=vaultRoute()===null;solids.pop();return blocked}));
console.log('PASS: focus, shutter occlusion, walk-through, anti-crush, indoor loot, pin, cover vault and blocked landing');
await ev(()=>{mode="still";});
for(let map=0;map<4;map++){
 const results=await ev(i=>{
  buildMap(i);resetDoors();
  return {doors:fieldDoors.length,spawns:spawns.length,conflict:spawns.some(o=>solids.some(s=>s.lo<2&&o.x>s.l-.35&&o.x<s.r+.35&&o.z>s.t-.35&&o.z<s.b+.35)),room:fieldDoors.some(d=>d.station)}
 },map);
 console.log(map,results);assert(results.doors===3&&results.spawns===32&&results.room&&!results.conflict);
}
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})