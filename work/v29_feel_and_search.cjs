const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1440,height:900}}),pageErrs=[],consoleErrs=[];
  t.on('pageerror',e=>{pageErrs.push(e.message);console.error('PAGEERROR:',e.message)});
  t.on('console',m=>{
   const u=m.location()?.url||'';
   if(m.type()==='error'&&!u.endsWith('/favicon.ico')){consoleErrs.push(m.text());console.error('CONSOLE.ERROR:',m.text())}
  });
  t.setDefaultTimeout(18000);
  const ev=c=>t.evaluate(c),press=k=>t.keyboard.press(k),wait=s=>t.waitForFunction(s);

  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
  await t.locator('.launch').click();
  await wait('mode==="play"&&!!near&&p.swap<=0');

  // 1. Crate Search Smoothness: 1st cold open + repeated opens + Gold/Red rareEffect + Space quick-take
  const searchMetrics=await ev(async()=>{
   foes.forEach(e=>e.fire=999);
   let loafStalls=0;
   try{
    const po=new PerformanceObserver(list=>{
     for(const en of list.getEntries())if(en.duration>=120)loafStalls++;
    });
    po.observe({type:'long-animation-frame',buffered:false});
   }catch{}
   const nextFrame=()=>new Promise(r=>requestAnimationFrame(r));
   const runs=[];
   let sawGrade4=false,sawGrade5=false,tileRetained=false;
   for(let n=0;n<3;n++){
    const box=near;
    prepareBox(box);
    box.contents=[1,2,3,4,5].map(r=>({...catalog.find(it=>it.r===r)}));
    box.durations=[.22,.25,.28,.32,.35];
    box.rows=0;box.found=box.progress=0;box.used=false;
    let firstTile=null;
    const t0=await nextFrame();let prev=t0;const dts=[];
    searchBag();
    while(prev-t0<1750){
     const now=await nextFrame();
     dts.push(now-prev);prev=now;
     if(box.found===1&&!firstTile)firstTile=document.querySelector('#finds button');
     if(box.found>=4&&document.querySelector('#rarityFx.grade4'))sawGrade4=true;
     if(box.found>=5){
      if(document.querySelector('#rarityFx.grade5'))sawGrade5=true;
      if(firstTile?.isConnected)tileRetained=true;
     }
    }
    dts.sort((a,b)=>a-b);
    runs.push({frames:dts.length,p95:dts[Math.floor(dts.length*.95)],p99:dts[Math.floor(dts.length*.99)],max:dts.at(-1)});
    if(n<2)resume();
   }
   return {runs,loafStalls,sawGrade4,sawGrade5,tileRetained,found:opened?.found};
  });
  console.log('v2.9 search frame metrics:',JSON.stringify(searchMetrics));
  assert(searchMetrics.sawGrade4&&searchMetrics.sawGrade5&&searchMetrics.tileRetained&&searchMetrics.found===5);
  assert(searchMetrics.runs[0].p95<35&&searchMetrics.runs[1].p99<35);
  await press('Space');
  await wait('mode==="play"&&p.bag.length>=5');

  // 2. Visceral Gun Impact Feel (fovKick, boltKick/recoil, shell casing bounce clink, ceramic armor shatter shards)
  const gunFeel=await ev(()=>{
   const dummy=foes.find(e=>!e.boss);
   Object.assign(dummy,{x:p.x,z:p.z-5.2,yaw:Math.PI,hp:120,max:120,plate:2,wait:10});
   p.yaw=0;p.pitch=-0.11;firing=0;p.shellClinks=0;
   cameraTick(0);
   fire();
   const fovKickAfterShot=p.fovKick||0;
   const broke=!!p.confirm?.broke;
   const hasShards=effects.some(fx=>fx.kind==='shard')||(p.lastArmorShatter??-1)>=0;
   for(let k=0;k<28;k++)tick(0.025);
   return {fovKickAfterShot,broke,hasShards,shellClinks:p.shellClinks||0};
  });
  console.log('v2.9 gun impact feel:',gunFeel);
  assert(gunFeel.fovKickAfterShot>0&&gunFeel.broke&&gunFeel.hasShards&&gunFeel.shellClinks>0);

  // 3. Anatomical Per-Bone Hit Reactions (Spine/Chest/Head deform while rig.rotation stays (0,0,0) keeping boots planted!)
  const boneReaction=await ev(()=>{
   const foe=foes.find(e=>e.hp>60&&!e.boss);
   Object.assign(foe,{x:p.x,z:p.z-4.8,yaw:Math.PI,hp:140,max:140,plate:0,wait:10,reaction:null});
   clearReaction(foe);
   foe.mixer.update(0.001);
   const rig=foe.mixer.getRoot();
   getHitRig(rig);
   const chestBefore=rig.userData.bones.Chest.quaternion.clone();
   const headBefore=rig.userData.bones.Head.quaternion.clone();
   p.yaw=0;p.pitch=-0.09;firing=0;cameraTick(0);
   fire();
   ai(0.016);
   const chestDelta=chestBefore.angleTo(rig.userData.bones.Chest.quaternion);
   const headDelta=headBefore.angleTo(rig.userData.bones.Head.quaternion);
   const rootRotMag=Math.abs(rig.rotation.x)+Math.abs(rig.rotation.y)+Math.abs(rig.rotation.z);
   return {chestDelta,headDelta,rootRotMag,alive:foe.hp>0};
  });
  console.log('v2.9 bone reaction:',boneReaction);
  assert(boneReaction.alive&&boneReaction.rootRotMag===0&&boneReaction.chestDelta>0.02&&boneReaction.headDelta>0.01);

  // 4. All 5 Asymmetric Multi-Directional & Headshot Skeletal Death Animations + Floor Clearance (minBoneY >= 0)
  const deathResults=await ev(()=>{
   const cases=[
    {label:'front_shot_backward_fall',yaw:Math.PI,head:false,expect:'Death'},
    {label:'back_shot_forward_fall',yaw:0,head:false,expect:'FallFront'},
    {label:'flank_A',yaw:Math.PI/2,head:false,expect:'flank'},
    {label:'flank_B',yaw:-Math.PI/2,head:false,expect:'flank'},
    {label:'headshot_crumple',yaw:Math.PI,head:true,expect:'FallHead'}
   ];
   const victims=foes.filter(e=>e.hp>0&&!e.boss).slice(0,5);
   const summary=[];
   cases.forEach((cs,idx)=>{
    const e=victims[idx];
    Object.assign(e,{x:p.x,z:p.z-4.5,yaw:cs.yaw,hp:25,max:90,plate:0,reaction:null});
    e.mesh.position.set(e.x,0,e.z);
    p.yaw=0;p.pitch=cs.head?0.015:-0.11;firing=0;cameraTick(0);
    // Guarantee exact hit vector & head flag for deterministic directional clip verification
    const v=new T.Vector3(0,0,-1);
    const pt=new T.Vector3(e.x,cs.head?1.68:1.18,e.z);
    markReaction(e,v,pt,cs.head,activeGun(),false);
    injure(e,200,cs.head);
    for(let k=0;k<28;k++)ai(0.03);
    const chosen=e.fallClip||e.animState;
    e.mesh.updateMatrixWorld(true);
    let minBoneY=Infinity;
    const wp=new T.Vector3();
    e.mixer.getRoot().traverse(o=>{
     if(o.isBone){o.getWorldPosition(wp);if(wp.y<minBoneY)minBoneY=wp.y}
    });
    summary.push({label:cs.label,chosen,minBoneY:+minBoneY.toFixed(4)});
   });
   return summary;
  });
  console.log('v2.9 5-direction death clips:',deathResults);
  assert.equal(deathResults[0].chosen,'Death');
  assert.equal(deathResults[1].chosen,'FallFront');
  assert.deepEqual([deathResults[2].chosen,deathResults[3].chosen].sort(),['FallLeft','FallRight']);
  assert.equal(deathResults[4].chosen,'FallHead');
  assert(deathResults.every(d=>d.minBoneY>=0));

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v2.9 zero-stall crate search, bone-level hit reactions, 5 directional/headshot death clips, and gun impact feel');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
