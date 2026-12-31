// Capture matching views in live raid lighting. Keep camera coordinates tied to room axes.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1120,height:665}}),errors=[];
  const tag=process.argv[2]||'inside45';
  t.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,650))});
  t.on('pageerror',e=>errors.push(e.message));
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
  await t.waitForFunction(()=>glbBank.ready);
  await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&p.swap<=0);
  await t.evaluate(()=>{
   mode='still';hud.hidden=true;weaponGroup.visible=false;mobGroup.visible=false;
   cam.clearViewOffset();cam.fov=72;cam.updateProjectionMatrix()
  });
  const sites=[
   [0,'workshop',.1,3.57,-1.34,-2.2,1.43],
   [1,'desk',2.05,-.86,2.57,-3.66,1.03,1],
   [2,'ward',.83,2.94,3.65,1.18,1.21,1],
   [3,'signal',1.15,2.59,3.66,.68,1.11,1],
   [4,'armory',1.71,2.41,4.02,2.06,1.04],
   [5,'archive',.62,-1.17,3.52,.44,1.26,1],
   [2,'cabinet',-2.06,1.36,-3.43,3.61,1.24,1,true],
   [1,'open',2.59,-1.75,2.34,-3.14,.74,1,true]
  ];
  for(const row of sites){
   const info=await t.evaluate(([id,key,x,z,gx,gz,h,up,open])=>{
    const r=raidRooms[id],y=up?r.deck:0;
    Object.assign(p,{x:r.x+x*r.flip,z:r.z+z,y,floor:y});
    cam.position.set(p.x,y+1.63,p.z);cam.lookAt(r.x+gx*r.flip,h+y,r.z+gz);
    sky.position.copy(cam.position);
    const f=r.fittings.find(f=>f.key===(key==='cabinet'?'cupboard':'071'));
    if(open){
     f.bag.hasArticulatedOpen=true;
     for(let i=0;i<25;i++)animateFurniture(r,1/60);
     if(f.k!==1)throw Error('incomplete open');
    }
    lastShade=mirrorLast=-1;renderRaid();
    return [renderer.info.render.calls,renderer.info.render.triangles,roomLight.intensity,r.flip]
   },row);
   console.log(row[1],info);
   assert(info[2]>0);
   await t.screenshot({path:'work/'+tag+'-'+row[1]+'.jpg',quality:90})
  }
  // Replay a direction reversal on the spawn road without opening fire.
  const rates=await t.evaluate(()=>{
   const actor=foes.find(e=>e.mixer&&!e.boss),results=[];
   foes=[actor];
   Object.assign(p,{x:start.x,z:start.z,y:0,floor:0});
   for(const fps of [30,60,120]){
    const dt=1/fps;
    Object.assign(actor,{x:start.x,z:start.z-2,yaw:.04,wait:20,fire:20,aware:0,
     stride:1,driveX:0,driveZ:0,lookLead:0,pitchLoad:0,balance:0});
    let peak=0,lead=0,lean=0,mid,first;
    for(let i=0;i<fps*2;i++){
     const yaw=actor.yaw;
     if(i===fps)actor.stride=-1;
     elapsed+=dt;ai(dt);
     if(i===fps-1)mid=actor.driveX;
     if(i===fps)first=actor.driveX;
     peak=Math.max(peak,Math.abs(actor.yaw-yaw)/dt);
     lead=Math.max(lead,Math.abs(actor.lookLead));lean=Math.max(lean,Math.abs(actor.balance))
    }
    if(!actor.seen||peak>6.401||lead<.1||lean<.005||mid*first<=0||mid*actor.driveX>=0)
     throw Error('bad turn '+JSON.stringify({fps,peak,lead,lean,mid,first,end:actor.driveX}));
    results.push({fps,peak,lead,lean})
   }
   return results
  });
  console.log('PASS turn limits and lateral weight transfer',rates);
  assert.deepEqual(errors,[]);
  console.log('PASS live interiors, drawer and hinged cupboard')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
