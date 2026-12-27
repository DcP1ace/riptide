// Snapshot a complete sprint from fixed cameras and check grip and vest clearance.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await b.newPage({viewport:{width:1000,height:640}}),errors=[];
  t.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});t.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#showroom');
  await t.waitForFunction('inspection?.frame>0');
  await t.evaluate(()=>{cancelAnimationFrame(inspection.frame);inspectPick('tier',0);inspectPick('action',2)});
  const result=await t.evaluate(legacy=>{
   const a=inspection,c=a.camera;
   const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=1170;
   const g=sheet.getContext('2d');renderer.setSize(400,440,false);c.clearViewOffset();c.aspect=400/440;c.position.set(0,1.24,3.67);c.lookAt(0,.94,0);c.updateProjectionMatrix();
   const rows=[];
   if(legacy){
    const original=glbBank.characters.animations.find(c=>c.name==='Run');
    for(const r of a.actors)r.actions.Run=r.mixer.clipAction(original)
   }
   for(let j=0;j<3;j++){
    inspectPick('tier',j);inspectPick('action',2);a.hero.rotation.set(0,0,0);
    const r=a.actors[j],o=name=>r.mesh.getObjectByName(name),gun=o('FieldRifle'),clip=r.actions.Run.getClip(),chest=o('Chest');
    const bindChest=chest.children.find(m=>m.name==='FieldKit'),bone=o('Weapon_Bone'),pivot=bone.children.find(m=>m.name==='FieldKit');
    const gunPoints=[];
    gun.updateWorldMatrix(true,true);
    gun.traverseVisible(m=>{
     if(!m.isMesh)return;
     const mat=pivot.matrixWorld.clone().invert().multiply(m.matrixWorld),attr=m.geometry.attributes.position;
     for(let k=0;k<attr.count;k++)gunPoints.push(new V().fromBufferAttribute(attr,k).applyMatrix4(mat))
    });
    const data=[],stats={tier:j,clip:clip.duration,overlap:0,leftError:0,rightError:0,legHits:0};
    const v=new V();
    for(let n=0;n<80;n++){
     r.mixer.setTime(clip.duration*n/80);a.hero.updateMatrixWorld(true);
     const rel=bindChest.matrixWorld.clone().invert().multiply(pivot.matrixWorld);
     const legs=['UpperLeg_L','UpperLeg_R'].map(k=>o(k).children.find(m=>m.name==='FieldKit').matrixWorld.clone().invert().multiply(pivot.matrixWorld));
     const wrist=(k,p)=>o(k).getWorldPosition(new V()).distanceTo(p.applyMatrix4(pivot.matrixWorld));
     stats.leftError=Math.max(stats.leftError,wrist('Hand_L',new V(.035,1.185,-.5)));
     stats.rightError=Math.max(stats.rightError,wrist('Hand_R',new V(.115,1.16,-.28)));
     let count=0,legHits=0;
     for(const p of gunPoints){
      v.copy(p).applyMatrix4(rel);
      if(Math.abs(v.x)<.155&&v.y>1.05&&v.y<1.42&&v.z>-(v.y<1.25?.27:.195)&&v.z<.15)count++;
      for(let q=0;q<2;q++){v.copy(p).applyMatrix4(legs[q]);if(v.y>.44&&v.y<.89&&Math.hypot(v.x-(q?.12:-.12),v.z+.015)<.118)legHits++}
     }
     stats.overlap=Math.max(count,stats.overlap);stats.legHits=Math.max(legHits,stats.legHits);
     if(n%10===0&&j===0)data.push([n,count,legHits,...['Hand_R','Hand_L','LowerArm_R','LowerArm_L','Foot_R','Foot_L'].map(k=>o(k).getWorldPosition(new V()).toArray().map(x=>x.toFixed(2)).join('/'))])
    }
    if(j===0)rows.push(data);
    rows.push(stats);
    for(let i=0;i<5;i++){
     a.hero.rotation.y=Math.PI+[-.57,0,-1.55,1.45,-.75][i];
     r.mixer.setTime(clip.duration*[.81,.28,.75,.28,.05][i]);renderer.render(a.stage,c);
     g.drawImage(renderer.domElement,0,0,400,440,300*i,j*390,300,390)
    }
   }
   return {rows,jpg:sheet.toDataURL('image/jpeg',.92)}
  },process.argv[2]==='legacy');
  fs.writeFileSync('work/'+(process.argv[2]||'sprint')+'.jpg',Buffer.from(result.jpg.split(',')[1],'base64'));
  console.log(result.rows[0].map(a=>a.join(' ')).join('\n'));console.log(result.rows.slice(1));

  if(process.argv[2]==='legacy')return;
  for(const s of result.rows.slice(1)){
   assert.equal(s.overlap,0);assert.equal(s.legHits,0);assert(s.leftError<.006&&s.rightError<.002)
  }
  const transitions=await t.evaluate(()=>{
   const reference=inspection.actors[0].actions.Run.getClip();
   endInspection();save.map=0;save.task=2;startRaid();mode='still';p.swap=0;cameraTick(0);
   const results=[];
   for(const e of [foes[0],foes.find(o=>o.strong&&!o.boss),foes.find(o=>o.boss)]){
    if(e.actions.Run.getClip()!==reference)throw Error('Unexpected sprint clip');
    e.mesh.traverse(m=>applyRigLod(m,2));e.mesh.updateMatrixWorld(true);
    const socket=e.mesh.getObjectByName('Weapon_Bone').children.find(m=>m.name==='FieldKit');
    const torso=e.mesh.getObjectByName('Chest').children.find(m=>m.name==='FieldKit');
    const points=[],v=new V();
    socket.traverseVisible(m=>{
     if(!m.isMesh)return;
     const mat=socket.matrixWorld.clone().invert().multiply(m.matrixWorld),attr=m.geometry.attributes.position;
     for(let k=0;k<attr.count;k++)points.push(new V().fromBufferAttribute(attr,k).applyMatrix4(mat))
    });
    const counts=[];
    for(const name of ['Walk','Run','Aim','Run','Walk']){
     setEnemyAnim(e,name,.18,name==='Run'?1.07:1);
     for(let k=0;k<26;k++){
      e.mixer.update(1/60);e.mesh.updateMatrixWorld(true);
      const rel=torso.matrixWorld.clone().invert().multiply(socket.matrixWorld);
      if(!rel.elements.every(Number.isFinite))throw Error('Invalid transform');
      if(k===0)counts.push({name,max:0});
      let count=0;
      for(const point of points){
       v.copy(point).applyMatrix4(rel);
       if(Math.abs(v.x)<.155&&v.y>1.05&&v.y<1.42&&v.z>-(v.y<1.25?.27:.195)&&v.z<.15)count++
      }
      counts.at(-1).max=Math.max(counts.at(-1).max,count)
     }
    }
    results.push(counts.map(s=>s.max))
   }
   renderRaid();return results
  });
  console.log('Transitions - max overlap by tier',transitions);
  assert(transitions.flat().every(n=>n===0));
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
