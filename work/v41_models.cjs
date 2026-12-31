const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,300));console.error(m.text().slice(0,550))}});
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#showroom');
await t.waitForFunction(()=>glbBank.ready);

await t.waitForFunction(()=>inspection?.actors.length===3);
const run=process.argv[2]||'after41';
await ev(()=>{const a=inspection;cancelAnimationFrame(a.frame);a.panel.hidden=true;a.panel.style.display='none';a.camera.clearViewOffset();a.camera.position.set(0,1.06,3.58);a.camera.lookAt(0,.965,0);a.camera.updateProjectionMatrix();a.hero.rotation.y=Math.PI;

});
for(const [idx,yaw,h] of [[0,.44,1],[2,-1.16,1],[3,.79,1.83],[0,2.56,1.53],[4,.18,1],[1,-.98,1]]){
 const metrics=await ev(([idx,yaw,h])=>{
  const a=inspection;
  a.camera.zoom=h;a.camera.lookAt(0,.96+(h-1)*.56,0);a.camera.updateProjectionMatrix();
  a.actors.forEach((o,i)=>{
   const act=o.actions[['Idle','Walk','Run','Aim','StrafeRight'][idx]];
   o.mesh.visible=true;o.mesh.position.x=(1-i)*(h>1?.68:1.12);o.mesh.rotation.y=yaw;
   o.mixer.stopAllAction();act.reset().play();o.mixer.update(act.getClip().duration*(idx===2?.2:.43))
  });renderer.render(a.stage,a.camera);return [renderer.info.render.calls,renderer.info.render.triangles]
 },[idx,yaw,h]);console.log(idx,metrics);await snap(run+'-'+idx+'-'+h)
}
const rows=await ev(()=>{
 const rows=[];
 for(const o of inspection.actors){
  const bone=n=>o.mesh.getObjectByName(n),pivot=bone('Weapon_Bone').children.find(m=>m.name==='FieldKit');
  for(const name of ['Walk','StrafeLeft','StrafeRight','Advance','Aim','Idle']){
   const act=o.actions[name],clip=act.getClip();o.mixer.stopAllAction();act.reset().play();
   let left=0,right=0,ground=0,travel=0,last;
   for(let i=0;i<40;i++){
    o.mixer.setTime(clip.duration*i/40);inspection.hero.updateMatrixWorld(true);
    const wrist=(s,v)=>bone('Hand_'+s).getWorldPosition(new V()).distanceTo(v.applyMatrix4(pivot.matrixWorld));
    left=Math.max(left,wrist('L',new V(.035,1.185,-.5)));
    right=Math.max(right,wrist('R',new V(.115,1.16,-.28)));
    const feet=['L','R'].map(s=>o.mesh.worldToLocal(bone('Foot_'+s).getWorldPosition(new V())));
    ground=Math.max(ground,Math.abs(Math.min(...feet.map(f=>f.y))-.102));
    if(i<=20){if(last)travel+=feet[0].x-last.x;last=feet[0]}
   }
   rows.push({name,left,right,ground,travel})
  }
 }
 return rows
});
console.log(rows.slice(0,6));
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'?sites#sites');
await t.waitForFunction(()=>inspection?.site===0);
for(const id of [0,1,2,3,4,5]){
 await t.locator('[data-site="'+id+'"]').click();
 await t.waitForFunction(i=>loadedSite===i&&raidRooms.length===1&&raidRooms[0].id===i,id);
 await ev(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 await snap(run+'-site'+id)
}
await t.locator('[data-idx="2"]').click();
await t.waitForFunction(()=>loadedMap===2&&raidRooms.length===1);
await t.locator('[data-idx="0"]').click();
await t.waitForFunction(()=>loadedMap===0&&raidRooms.length===1);
await t.locator('.exSwitch').click();
await t.waitForFunction(()=>loadedSite===-1&&raidRooms.length===6);
await t.locator('[data-action="6"]').click();await t.waitForFunction(()=>inspection.currentClip==='StrafeLeft'&&document.querySelector('[data-action="6"]').classList.contains('lit'));
await snap(run+'-ui');
await t.locator('.exSwitch').click();
await t.locator('.exHead button:last-child').click();
await t.waitForFunction(()=>mode==='home'&&raidRooms.length===6&&loadedSite===-1);
for(const r of rows){
 assert(r.left<.002&&r.right<.002);assert(r.ground<.006);
 if(r.name.startsWith('Strafe'))assert(r.name==='StrafeLeft'?r.travel>.285:r.travel<-.285)
}
const result=await ev(()=>{
 startRaid();mode='still';cameraTick(0);renderRaid();
 const finish=world.children.find(o=>o.userData.merged&&o.geometry.attributes.finish)?.geometry.attributes.finish;
 if(!finish||![1,2,3,4].every(kind=>finish.array.includes(kind)))throw Error('missing architectural surface');
 const e=foes[0];e.reaction=null;e.shotTime=elapsed;
 setEnemyAnim(e,'Advance',0,1);e.mixer.update(.18);
 const chest=e.mixer.getRoot().getObjectByName('Chest'),q=chest.quaternion.clone();
 applyReaction(e);
 if(chest.quaternion.angleTo(q)<.01)throw Error('missing fire response');
 clearReaction(e);
 if(chest.quaternion.angleTo(q)>.001)throw Error('recoil drift');
 const time=e.actions.Advance.time/e.actions.Advance.getClip().duration;
 setEnemyAnim(e,'StrafeLeft',.15,1);
 if(Math.abs(time-e.actions.StrafeLeft.time/e.actions.StrafeLeft.getClip().duration)>.001)throw Error('step phase reset');
 setEnemyAnim(e,'Walk',.1,1);
 e.actions.Walk.time=.61*e.actions.Walk.getClip().duration;
 setEnemyAnim(e,'Run',.14,1);
 if(Math.abs(e.actions.Run.time/e.actions.Run.getClip().duration-.33)>.001)throw Error('lost support leg');
 setEnemyAnim(e,'Walk',.14,1);
 if(Math.abs(e.actions.Walk.time/e.actions.Walk.getClip().duration-.61)>.001)throw Error('round trip drift');
 setEnemyAnim(e,'Aim',.14,0);e.mixer.update(.31);
 const held=chest.quaternion.clone();
 e.shotTime=-5;e.walk=0;
 for(let i=1;i<80;i++){
  elapsed=i*.07;applyReaction(e);
  const angle=held.angleTo(chest.quaternion);
  if(i===10&&!(angle>.005&&angle<.021))throw Error('aim breath');
  clearReaction(e);
  if(held.angleTo(chest.quaternion)>.001)throw Error('breath drift')
 }
 return [raidRooms.length,loadedSite,foes.every(e=>!!e.actions?.StrafeRight&&!!e.actions?.StrafeLeft),foes.length>0]
});
assert.deepEqual(result,[6,-1,true,true]);
assert.deepEqual(errors,[]);
console.log('PASS 3 rigs, grip and planted feet, 6 building views, swap to characters and deploy');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})