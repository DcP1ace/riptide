const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await snap('lobby35');await t.locator('#chapterBtn').click();await snap('story35');
await t.getByText('世界档案',{exact:true}).click();await snap('history35');
await t.getByText('返回主线',{exact:true}).click();await t.locator('.dialog .primary').click();await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

const press=k=>t.keyboard.press(k);
const wait=fn=>t.waitForFunction(fn,null,{timeout:12000});
await ev(()=>foes.forEach(e=>e.fire=999));
await snap('entry33');
const place=async(x,z,yaw=0,pitch=-.1)=>{
 await ev(([x,z,yaw,pitch])=>{clearMotion();Object.assign(p,{x,z,yaw,pitch,y:0,vy:0,stamina:100});cameraTick(0);fieldFocus()},[x,z,yaw,pitch]);
 await t.waitForTimeout(110)
};
const site=await ev(()=>{const r=raidRooms[1];return {x:r.x,z:r.z,s:r.sx,h:r.deck}});
const {x,z,s,h}=site;
await place(x,z+11,0,.21);await snap('street35');
await place(s,z+3.68,0,.32);await snap('stair35');
await t.keyboard.down('w');await wait(()=>p.floor>1);await snap('climb35');await wait(()=>p.floor===raidRooms[1].deck&&p.z<raidRooms[1].z-3);await t.keyboard.up('w');
await placeUp(x,z-2.52,3.51,-.1);await snap('deck35');
async function placeUp(x,z,yaw,pitch){
 await ev(([x,z,yaw,pitch])=>{clearMotion();Object.assign(p,{x,z,yaw,pitch,vy:0});cameraTick(0);fieldFocus()},[x,z,yaw,pitch]);await t.waitForTimeout(125)
}
await placeUp(x-2,z-1.37,0,-.46);await snap('desk35');
assert(await ev(()=>near?.fixture?.key==='071'));
await press('f');await wait(()=>mode==='search'&&opened.found===opened.contents.length);
await snap('open35');await press('f');await wait(()=>mode==='play');
await snap('drawer35');
await placeUp(s,z-3.43,Math.PI,-.61);await snap('down35');
await t.keyboard.down('w');await wait(()=>p.floor===0&&p.z>raidRooms[1].z+2.53);await t.keyboard.up('w');
console.log('PASS stair traversal both ways, second floor search and return');
assert(await ev(()=>p.story.copied&&!caseExtra(p.story)));
await ev(()=>{finish(true,'缺少运单');leave()});
assert.equal(await ev(()=>caseIndex()),0);
await ev(()=>{startRaid();p.story.copied=true;activateRoom(p.story.room);finish(false,'未撤离');leave()});
assert.equal(await ev(()=>caseIndex()),0);
for(let map=0;map<4;map++){
 const report=await ev(i=>{
  trackChapter();startRaid();foes.forEach(e=>e.fire=999);
  const errors=[],check=(ok,msg)=>{if(!ok)errors.push(msg)};
  check(p.mapId===i&&p.story.n===i&&p.pin.room===p.story.room,'route');
  const count=bags.filter(b=>b.fixture).length;
  const stand=(x,z,y,yaw,pitch)=>{Object.assign(p,{x,z,y,floor:y,vy:0,eye:1.62,yaw,pitch});fieldFocus()};
  for(const r of raidRooms){
   const {x,z,flip,deck}=r;
   if(deck){
    stand(x-6*flip,z+.78,0,0,0);
    move(p,3.14*flip,0);move(p,0,2.83);move(p,2.86*flip,0);move(p,0,1.7);
    check(Math.abs(p.x-x)<.08&&p.z>z+4.85,'side route '+r.id);
    stand(r.sx,z+3.4,0,0,0);
    for(let k=0;k<67;k++)move(p,0,-.1);
    check(p.floor===deck&&p.y===deck,'up '+r.id);
    move(p,1.7*flip,0);check(Math.abs(p.x-x)<.45,'landing '+r.id);
    check(!visible({x:x+flip*.47,z:z+.16},{x:x+flip*.47,z:z+.16},1.6,deck+1.4),'slab '+r.id);
    // The centre mullion is 0.94 m wide. Test solid and clear rays separately.
    const windowSight=u=>visible({x:x+u*flip,z:z+3},{x:x+u*flip,z:z+5.5},deck+1.6,deck+1.6);
    check(!windowSight(0)&&windowSight(1.03)&&windowSight(-1.03),'upper window '+r.id);
    const sy=p.y;move(p,0,1);check(p.y===sy,'walk '+r.id);
    const below=r.boxes[1];
    check(!sameStorey(below)&&!visible({x:below.x,z:below.z},below,sy+1.62,1.4),'occlusion '+r.id);
    stand(r.sx,z-3.44,deck,Math.PI,-.37);
    for(let k=0;k<68;k++)move(p,0,.1);
    check(p.y===0&&p.floor===0,'down '+r.id)
   }
   for(const f of r.fittings){
    const b=f.bag,target=b.aimY;
    let dx=0,dz=1.47;
    if(f.kind==='cabinet'||f.z>z+3.31)dz=-1.38;
    if(f.key==='lower'){dx=-flip*1.52;dz=0}
    stand(f.x+dx,f.z+dz,f.level,Math.atan2(-dx,dz),Math.atan2(target-f.level-1.62,Math.hypot(dx,dz)));
    check(near===b,'focus '+r.id+' '+f.key+' got '+(near?.fixture?.key||near?.ctype||nearNode?.kind));
    if(f.kind!=='loose'){
     prepareBox(b);openContainerMesh(b);animateFurniture(r,.4);
     check(f.k===1&&b.contents.length>=2,'opening '+r.id)
    }
   }
  }
  const s=p.story;
  const b=s.room.fittings.find(f=>f.key==='071').bag;
  caseScan(b);check(!s.copied,'early clue');
  b.found=b.contents.length;caseScan(b);check(s.copied,'copy');
  if(i===0||i===3)activateRoom(s.room);
  if(i===1){
   const pack=p.bag,loose=s.room.fittings.find(f=>f.key==='bandage').bag;
   p.bag=Array.from({length:20},(_,i)=>({id:'tape',x:i%5,y:Math.floor(i/5)}));
   collectLoose(loose);check(!loose.used&&loose.mesh.visible,'pack full');
   p.bag=pack;collectLoose(loose);collectLoose(loose);
   check(loose.used&&p.bag.filter(it=>it===loose.loose).length===1,'pickup once')
  }
  if(i===2)p.kills=2;
  check(caseExtra(s),'extra');
  const previous=save.money;finish(true,'主线结算验证');finish(true,'重复结算');
  check(caseIndex()===i+1&&save.money===previous+s.c.pay,'settle once');
  leave();return {map:i,count,errors}
 },map);
 console.log(report);assert.equal(report.count,32);assert.deepEqual(report.errors,[]);
}
await ev(()=>{operators()});await snap('crew35');
await ev(()=>{tasksDialog()});await snap('jobs35');
await ev(()=>{tradersDialog()});await snap('contacts35');
await t.reload();await t.locator('#chapterBtn').click();await snap('final35');assert.equal(await ev(()=>caseIndex()),4);
console.log('PASS four chapters, extraction gating, persistence, 128 furniture and loose item targets');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})