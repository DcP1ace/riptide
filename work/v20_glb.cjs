const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),http=require('http'),assert=require('node:assert/strict');

function headCheck(url){
 return new Promise((resolve,reject)=>{
  const req=http.request(url,{method:'HEAD'},res=>{resolve({status:res.statusCode,type:res.headers['content-type']||'',len:+res.headers['content-length']})});
  req.on('error',reject);req.end();
 });
}

(async()=>{
 let baseUrl='http://127.0.0.1:63841',ephemeral=null;
 try{
  const h=await headCheck(baseUrl+'/assets/models/riptide_weapons.glb');
  if(h.status!==200)throw Error('need ephemeral');
 }catch{
  const fs=require('fs'),root=path.resolve('.');
  ephemeral=http.createServer((req,res)=>{
   const u=decodeURIComponent((req.url||'/').split('?')[0]);
   if(u==='/'||u==='/Riptide.html'){const f=path.join(root,'Riptide.html');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':fs.statSync(f).size});if(req.method==='HEAD')return res.end();return fs.createReadStream(f).pipe(res)}
   if(u.startsWith('/assets/models/')&&u.endsWith('.glb')){const f=path.join(root,u);if(!fs.existsSync(f)){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':fs.statSync(f).size});if(req.method==='HEAD')return res.end();return fs.createReadStream(f).pipe(res)}
   res.writeHead(404).end();
  });
  await new Promise(r=>ephemeral.listen(0,'127.0.0.1',r));
  baseUrl='http://127.0.0.1:'+ephemeral.address().port;
 }

 const wHead=await headCheck(baseUrl+'/assets/models/riptide_weapons.glb');
 const cHead=await headCheck(baseUrl+'/assets/models/riptide_characters.glb');
 assert.equal(wHead.status,200);assert(wHead.type.includes('model/gltf-binary')&&wHead.len>500000);
 assert.equal(cHead.status,200);assert(cHead.type.includes('model/gltf-binary')&&cHead.len>500000);

 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1366,height:768}}),pageErrs=[],consoleErrs=[];
  t.on('pageerror',e=>{pageErrs.push(e);console.error('PAGEERROR:',e)});
  t.on('console',m=>{
   const u=m.location()?.url||'';
   if(m.type()==='error'&&!u.endsWith('/favicon.ico')){consoleErrs.push(m.text()+' @'+u);console.error('CONSOLE.ERROR:',m.text(),u)}
  });
  t.setDefaultTimeout(16000);
  const ev=c=>t.evaluate(c),wait=s=>t.waitForFunction(s);

  // 1. HTTP mode: external .glb fetch + Gunsmith PBR Studio + 5-slot sockets + custom .glb import
  await t.goto(baseUrl+'/Riptide.html#bench');
  await wait('glbBank.ready&&glbBank.weapons&&glbBank.characters&&!$("modal").hidden');
  const benchPBR=await ev(`(()=>{
   let stdMats=0,normMaps=0,sockets=0;
   studio.stage.traverse(o=>{
    if(o.name&&/^Socket_[0-4]$/.test(o.name))sockets++;
    if(o.isMesh&&o.material?.isMeshStandardMaterial){stdMats++;if(o.material.normalMap)normMaps++}
   });
   return {
    pbrTag:!!document.querySelector('.pbrTag'),
    glbBtn:!!document.querySelector('.glbBtn'),
    studioACES:studio.render.toneMapping===THREE.ACESFilmicToneMapping,
    studioEnv:!!studio.stage.environment,
    stdMats,normMaps,sockets,
    charAnims:glbBank.characters.animations.map(a=>a.name).sort()
   };
  })()`);
  assert(benchPBR.pbrTag&&benchPBR.glbBtn&&benchPBR.studioACES&&benchPBR.studioEnv);
  assert(benchPBR.stdMats>=5&&benchPBR.normMaps>=1&&benchPBR.sockets>=5);
  assert.deepEqual(benchPBR.charAnims,['Aim','Death','Flinch','Idle','Run','Walk']);

  await t.locator('[data-preset="0"]').click();
  const z0=await ev('studio.camera.zoom');
  const box=await t.locator('#rigScene').boundingBox();
  await t.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await t.mouse.wheel(0,-180);
  await wait(`studio.camera.zoom>${z0}`);

  const imported=await ev(`(async()=>{
   const buf=await fetch('assets/models/riptide_weapons.glb').then(r=>r.arrayBuffer());
   const res=await window.importCustomGLB(buf,{gun:0,slot:1,choice:1,asPart:true});
   const ok=!!res&&!!glbBank.customParts['1_1'];
   delete glbBank.customParts['1_1'];
   refreshAllGLBModels();
   return ok;
  })()`);
  assert.equal(imported,true);

  // 2. Live Raid PBR IBL + SkinnedMesh + AnimationMixer across Guard, Elite & Boss (Idle / Walk / Aim / Death)
  await ev('selectMap(0);selectTask(2);dismiss();startRaid()');
  await wait('mode==="play"&&foes.some(e=>e.boss)&&window.__RIPTIDE_3D__?.renderer');
  const raid3D=await ev(`(()=>{
   const r3=window.__RIPTIDE_3D__;
   let skinned=0,stdWorld=0;
   mobGroup.traverse(o=>{
    if(o.isSkinnedMesh)skinned++;
    if(o.isMesh&&o.material?.isMeshStandardMaterial)stdWorld++;
   });
   const guard=foes.find(e=>!e.strong),elite=foes.find(e=>e.strong&&!e.boss),boss=foes.find(e=>e.boss);
   return {
    aces:r3.renderer.toneMapping===THREE.ACESFilmicToneMapping,
    env:!!r3.scene.environment,
    mixers:r3.mixers?.length||foes.filter(e=>e.mixer).length,
    skinned,stdWorld,
    indepSkeletons:guard.mesh!==elite.mesh&&boss.mixer!==guard.mixer
   };
  })()`);
  assert(raid3D.aces&&raid3D.env&&raid3D.mixers>=10&&raid3D.skinned>=10&&raid3D.stdWorld>=20&&raid3D.indepSkeletons);

  await ev('foes.forEach(e=>e.fire=999)');
  await wait('foes.every(e=>e.mixer&&e.mixer.time>0.08)');
  const deathCheck=await ev(`(()=>{
   const target=foes.find(e=>!e.boss);
   target.seen=true;target.aware=4;
   for(let k=0;k<6;k++)tick(0.03);
   injure(target,500,true);
   for(let k=0;k<12;k++)tick(0.03);
   return {hp:target.hp,mixerTime:target.mixer.time};
  })()`);
  assert(deathCheck.hp<=0&&deathCheck.mixerTime>0.2);

  // 3. Offline file:// protocol check: synchronous __GLB_EMBED__ works with 0 CORS errors
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#parts');
  await wait('glbBank.ready&&glbBank.weapons&&glbBank.characters&&!$("modal").hidden');
  assert.equal(await ev('document.querySelectorAll("#supplyList [data-part]").length===10&&!!glbBank.weapons.byName.get("Weapon_2")'),true);

  assert.equal(pageErrs.length,0);
  assert.equal(consoleErrs.length,0);
  console.log('PASS: v2.0 HTTP & file:// PBR GLB loader, ACES+IBL, 5-slot GLB sockets, custom GLB import, SkinnedMesh + AnimationMixer enemies');
 }finally{
  await b.close();
  if(ephemeral)ephemeral.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
