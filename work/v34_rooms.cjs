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
const wait=fn=>t.waitForFunction(fn,null,{timeout:12000});
await ev(()=>foes.forEach(e=>e.fire=999));
await snap('entry33');
const place=async(x,z,yaw=0,pitch=-.1)=>{
 await ev(([x,z,yaw,pitch])=>{clearMotion();Object.assign(p,{x,z,yaw,pitch,y:0,vy:0,stamina:100});cameraTick(0);fieldFocus()},[x,z,yaw,pitch]);
 await t.waitForTimeout(110)
};
const {x,z}=await ev(()=>({x:raidRooms[0].x,z:raidRooms[0].z}));
await press('m');await wait(()=>mode==='map');await snap('map34');
const mapRect=await t.locator('#bigmap').boundingBox();
await t.mouse.click(mapRect.x+mapRect.width*(.5+2.68*x/540),mapRect.y+mapRect.height*(.5+2.68*z/540));
assert(await ev(()=>mode==='play'&&p.pin?.room===raidRooms[0]));
await place(x+4,z+14,-.39,.057);await snap('street34');
await place(x,z+5.52);await t.keyboard.down('w');await wait(()=>p.z<raidRooms[0].z+3.12);await t.keyboard.up('w');
await place(x,z+3.6,0,-.05);await snap('inside34');
await place(x-3.84,z+.65,0,-.23);
assert(await ev(()=>nearNode?.kind==='blinds'));
await press('f');await wait(()=>raidRooms[0].shield===1);await snap('blinds34');
await press('f');await wait(()=>raidRooms[0].shield===0);
await place(x,z-1.36,0,0);
assert(await ev(()=>nearNode?.kind==='terminal'&&raidRooms[0].boxes[2].locked));
await press('f');await wait(()=>task?.t==='terminal');
await place(x,z+.9);await wait(()=>!task);
assert(await ev(()=>!raidRooms[0].active));
await place(x,z-1.36,0,-.06);await press('f');
await t.waitForFunction(()=>raidRooms[0].open===1,null,{timeout:24000});
await place(x+.5,z+1.4,.43,-.1);await snap('opened34');
await place(x+3.49,z-.64,0,-.43);
assert(await ev(()=>near===raidRooms[0].boxes[2]));
await press('f');await wait(()=>mode==='search'&&opened===raidRooms[0].boxes[2]);await snap('loot34');await press('f');await wait(()=>mode==='play');
console.log('PASS map click, walk-in, F cancel, F unlock, cabinet loot and return');
for(let map=0;map<4;map++){
 const summary=await ev(i=>{
  mode='home';level(0);selectMap(i);selectTask(i);dismiss();startRaid();foes.forEach(e=>e.fire=999);
  const problems=[];
  function check(ok,s){if(!ok)problems.push(s)}
  check(raidRooms.length===6&&bags.filter(b=>b.anchor).length===18,'stock');
  for(const r of raidRooms){
   const {x,z,flip:f,id,boxes:b}=r;
   const aimAt=(a,c,yaw=0,pitch=-.24)=>{
    Object.assign(p,{x:x+a*f,z:z+c,yaw:yaw*f,pitch,y:0,eye:1.62});
    fieldFocus()
   };
   check(!r.active&&r.open===0&&r.lock.lo===0&&!b[2].mesh.visible&&b[2].locked,'reset '+id);
   aimAt(0,5.4);move(p,0,-4);check(p.z<z+2,'front '+id);
   aimAt(-6.14,.78);move(p,f*3,0);check(Math.abs(p.x-x)<3.5,'side '+id);
   aimAt(-3.84,.65);
   check(nearNode?.kind==='blinds','switch '+id);
   const gap=()=>visible({x:x+3.56,z:z+2.6},{x:x+3.56,z:z+6.1},1.65,1.65);
   check(gap(),'window blocked '+id);
   toggleBlinds(r);tickRooms(.64);check(!gap(),'shield failed '+id);
   toggleBlinds(r);tickRooms(.64);check(gap(),'shield stuck '+id);
   aimAt(-3.47,1.35,Math.PI);check(near===b[0],'floor '+id);
   aimAt(2.02,.92,Math.PI/2);check(near===b[1],'table '+id);
   aimAt(3.49,-.7);check(!near&&!visible(p,b[2],p.eye,.6),'closed '+id);
   aimAt(0,-5,Math.PI);check(!nearNode&&!near,'through-wall '+id);
   aimAt(0,-1.3);check(nearNode?.node===r.console,'terminal '+id);
   p.hp=24;p.armor=0;const n=p.nades;
   activateRoom(r);activateRoom(r);tickRooms(.75);
   if(id===0&&p.gear.body)check(p.armor===Math.min(35,armorCap(p.gear.body)),'repair');
   if(id===1)check(p.pin?.target?.ctype==='airdrop','pin');
   if(id===2)check(p.hp===74,'heal');
   if(id===3)check(scanAt===elapsed,'scan');
   if(id===4)check(p.nades===n+1,'grenade');
   if(id===5)check(b[2].ctype==='safe','safe');
   aimAt(3.49,-.7);check(near===b[2]&&b[2].mesh.visible&&!b[2].locked,'unlocked '+id);
   for(const bag of b)check(!solids.some(s=>s.lo<2.2&&s.h>bag.anchor.y&&bag.x>s.l-.36&&bag.x<s.r+.36&&bag.z>s.t-.36&&bag.z<s.b+.36),'clipping '+id+' '+bag.ctype)
  }
  return {map:loadedMap,rooms:raidRooms.length,boxes:bags.filter(b=>b.anchor).length,problems}
 },map);
 console.log(summary);assert.equal(summary.map,map);assert.deepEqual(summary.problems,[]);
 if(map===2){
  const loc=await ev(()=>{
   mode='home';startRaid();foes.forEach(e=>e.fire=999);
   const r=raidRooms[2];
   return {x:r.x,z:r.z,reset:raidRooms.every(r=>!r.shut&&!r.shield&&!r.active&&r.boxes[2].locked&&!r.boxes[2].mesh.visible)}
  });
  assert(loc.reset);
  await place(loc.x,loc.z+3.3,-.26,-.06);
  await t.waitForFunction(()=>roomLight.intensity>1);
  await snap('night34')
 }
}
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})