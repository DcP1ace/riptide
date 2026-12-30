const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const t=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
 t.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,270))});
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#range');
 await t.getByText('进入试射场',{exact:true}).click();
 await t.waitForFunction(()=>practice&&p.swap<=0);
 await t.keyboard.down('Shift');await t.keyboard.down('w');
 await t.waitForFunction(()=>p.run&&p.speed>6);
 await t.mouse.click(710,430);await t.keyboard.up('w');await t.keyboard.up('Shift');
 await t.waitForFunction(()=>p.burst===1&&p.speed<.01);
 assert.equal(await t.evaluate(()=>p.ammo[0]),29);
 const metrics=await t.evaluate(()=>{
  const frames=(n,hz=60)=>{for(let i=0;i<n;i++)tick(1/hz)};
  const reset=(i=0,fit=defaultFit())=>{
   resetKeys();practice.original=true;practice.fit=fit;p.kit=i;
   swapTrial();frames(18);p.z=51
  };
  const key=code=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
  const up=code=>document.body.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));
  const down=()=>view.onmousedown({button:0,clientX:0,clientY:0});
  const release=()=>window.dispatchEvent(new MouseEvent('mouseup',{button:0}));
  const check=(ok,note)=>{if(!ok)throw Error(note)};
  const run=()=>{held.add('KeyW');held.add('ShiftLeft');frames(12);check(p.run,'sprint')};
  const data=[];
  for(const hz of [30,60,120]){
   reset();held.add('KeyW');held.add('ShiftRight');frames(1,hz);
   const entry=cam.fov;
   frames(hz/3-1,hz);
   const before=p.z,full=cam.fov;
   down();release();frames(hz/6,hz);
   const tap=p.primary.cap-p.ammo[0];
   check(tap===1&&entry<76&&full>78&&full<79,'tap / FOV '+hz+' '+[tap,entry,full]);
   reset();held.add('KeyD');frames(hz/3,hz);const x=p.x;
   held.clear();frames(hz/6,hz);const stop=p.x-x;
   check(p.speed<.01&&stop<.1&&stop>0,'stop '+[p.speed,stop]);
   reset();run();const z=p.z;key('KeyC');up('KeyC');held.clear();
   frames(hz/2,hz);const slide=z-p.z;
   check(!p.slide&&Math.abs(slide-2.7)<.01,'slide length '+[slide,p.slide]);
   reset();key('Space');up('Space');frames(hz/3,hz);
   const height=p.y;frames(hz/3,hz);
   check(height>1&&p.y===0&&p.land>0,'jump/land');
   reset();down();frames(hz/2,hz);release();
   const count=p.primary.cap-p.ammo[0],pitch=p.pitch;frames(hz/2,hz);
   check(count===6&&p.pitch<pitch*.35,'recovery');
   data.push({hz,entry,full,before,tap,stop,slide,height,count,pitch,rest:p.pitch})
  }
  const gunsTest=[];
  for(const i of [0,1,2,4,5]){
   reset(i);run();down();release();
   let n=0;while(!p.burst&&n<20){frames(1,120);n++}
   check(p.ammo[0]===p.primary.cap-1,'sprint tap '+i);
   held.clear();frames(30);aim=true;let a=0;
   while(ads<.9&&a<60){frames(1,120);a++}
   check(Math.abs(a/120-Math.log(10)/p.primary.aimRate)<1/120,'ADS '+i);
   gunsTest.push({name:p.primary.name,tapMs:Math.round(n*1000/120),adsMs:Math.round(a*1000/120)})
  }
  reset();run();key('KeyC');frames(5);check(p.slide>0,'slide entry');
  aim=true;frames(1);check(!p.slide&&ads>0,'slide ADS cancel');
  reset();run();key('KeyC');frames(6);down();release();frames(7);
  check(!p.slide&&p.ammo[0]===29,'slide tap');
  reset();run();key('KeyC');frames(4);key('Space');frames(1);check(p.y>0&&!p.slide,'slide jump');
  reset();run();p.z=44.2;key('KeyC');frames(6);
  check(p.z===44&&!p.slide&&p.speed===0&&p.vz===0,'slide wall');
  reset();run();down();release();switchGun(1);frames(20);check(p.ammo[1]===15&&!p.tap,'switch cancel');switchGun(0);
  reset();run();down();release();resetKeys();const pos=p.z;frames(20);
  check(p.z===pos&&p.ammo[0]===30,'cancel stale inputs');
  reset();down();release();const base=p.pitch;turnPlayer(0,-base);frames(30);
  check(Math.abs(p.pitch)<1e-6,'overcompensation');
  reset(0,[1,2,2,0,2]);down();release();check(p.pitch<base*.65,'mod recoil');
  reset();save.motion=0;run();check(cam.fov===75&&cam.position.y===p.eye&&cam.rotation.z===0,'no shake');
  reset();save.motion=75;run();key('KeyC');frames(7);renderRaid();drawHUD();
  mode='pause';
  return {data,gunsTest}
 });
 console.table(metrics.data);console.table(metrics.gunsTest);
 const delta=k=>Math.max(...metrics.data.map(r=>r[k]))-Math.min(...metrics.data.map(r=>r[k]));
 assert(delta('stop')<.001&&delta('before')<.001&&delta('rest')<.0001);
 await t.screenshot({path:'work/motion.jpg',quality:85});
 await t.evaluate(()=>{settings()});
 const slider=t.locator('input[type=range]').last();
 await slider.fill('0');assert.equal(await t.evaluate(()=>JSON.parse(localStorage.getItem(key)).motion),0);
 assert.deepEqual(errors,[]);console.log('PASS: motion, ADS, tap, slide cancels, recoil, settings');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
