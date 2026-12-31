// Capture matching views in live raid lighting. Keep camera coordinates tied to room axes.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1120,height:665}}),errors=[];
  const tag=process.argv[2]||'inside45';
  t.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,650))});
  t.on('pageerror',e=>errors.push(e.message));
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#inside');
  await t.waitForFunction(()=>window.document.querySelector('[data-room-view="1"].lit')&&roomLight.intensity>0);
  await t.screenshot({path:'work/'+tag+'-tour.jpg',quality:90});
  await t.locator('[data-room-view="3"]').click();
  await t.waitForFunction(()=>raidRooms[0].fittings.some(f=>f.key==='cupboard'&&f.k===1));
  await t.screenshot({path:'work/'+tag+'-closet.jpg',quality:90});
  await t.locator('[data-site="1"]').click();
  await t.locator('[data-room-view="2"]').click();
  await t.waitForFunction(()=>raidRooms[0].fittings.some(f=>f.kind==='drawer'&&f.k===1));
  await t.screenshot({path:'work/'+tag+'-tray.jpg',quality:90});
  const count=await t.evaluate(()=>{
   const a=inspection;
   cancelAnimationFrame(a.frame);
   let count=0;
   for(let i=0;i<6;i++){
    inspectPick('site',i);
    const r=raidRooms[0];
    for(const k of r.deck?[1,2,3]:[1,2]){
     inspectPick('room-view',k);
     for(let j=0;j<18;j++)inspectRoom(a,r,.05);
     if(!Number.isFinite(cam.quaternion.w))throw Error('bad camera');
     if(k>1&&!r.fittings.some(f=>f.k===1))throw Error('bad fixture '+i);
     if(r.fittings.some(f=>f.bag))throw Error('preview stocked loot');
     count++
    }
   }
   inspectPick('site',-1);endInspection();return count
  });
  assert.equal(count,16);
  assert.deepEqual(errors,[]);
  console.log('PASS 16 interior previews, cabinet, drawer, exit without spawning loot')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})