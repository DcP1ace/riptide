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
const tag=process.argv[2]||'v44';
await ev(()=>{cancelAnimationFrame(inspection.frame);inspection.panel.style.display='none';cam.clearViewOffset();cam.fov=65;cam.updateProjectionMatrix()});
for(const map of [0,1,2,3]){
 const info=await ev(idx=>{
  inspectPick('idx',idx);
  const sun=sky.material.uniforms.uSunDir.value;
  if(sun.distanceTo(climate.sunVec.value)>1e-6)throw Error('Sun/sky mismatch');
  cam.fov=65;cam.position.set(start.x,1.61,start.z);cam.lookAt(start.x,2.37,start.z-25);cam.updateProjectionMatrix();sky.position.copy(cam.position);
  renderRaid();
  return [renderer.info.render.calls,renderer.info.render.triangles,raidRooms.length,start.x,start.z,world.children.filter(o=>o.userData.scenic).length,renderer.shadowMap.enabled]
 },map);
 console.log(map,info);assert.equal(info[2],6);
 assert.equal(info[5],[18,18,18,17][map]);
 assert(info[1]<400000,'Unexpected geometry count in the spawn view');
 await snap(tag+'-spawn'+map);
 const invariant=await ev(()=>{
  const facing=cam.quaternion.clone();
  const snapshot=()=>scenicBatches.map(({object})=>Array.from(object.instanceMatrix.array.subarray(0,object.count*16)));
  const before=snapshot();
  cam.rotateY(Math.PI);trimScenery(cam);
  const behind=snapshot();
  cam.quaternion.copy(facing);trimScenery(cam);
  const after=snapshot();
  return [JSON.stringify(before)===JSON.stringify(after),before.some((a,k)=>a.length!==behind[k].length),
   scenicBatches.every(({object})=>!!object.geometry.attributes.color),
   light.shadow.camera.right];
 });
 assert.deepEqual(invariant,[true,true,true,56]);
 for(const id of map===0?[0,1,4]:[map===1?3:map===2?5:2]){
  await ev(id=>{const r=raidRooms[id],x=r.x,z=r.z;
   cam.position.set(x+3*r.flip,1.72,z+(id===2?9.5:13));cam.lookAt(x,3.5,z+3);cam.updateProjectionMatrix();sky.position.copy(cam.position);renderRaid()
  },id);await snap(tag+'-street'+id)
 }
}
await ev(()=>{
 save.quality=0;renderer.shadowMap.enabled=false;renderRaid();
 save.quality=1;renderer.shadowMap.enabled=true;lastShade=-1;renderRaid()
});
assert.deepEqual(errors,[]);
console.log('PASS four map views, six facilities, sun alignment, visibility on turn, graphics settings');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
