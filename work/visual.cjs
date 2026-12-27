const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const t=await b.newPage({viewport:{width:1280,height:720}}),err=[],id=process.argv[2]||'v21';
 t.on('pageerror',e=>{err.push(e);console.error(e)});t.on('console',m=>{if(m.type()==='error'){err.push(m.text());console.log(m.text().slice(0,1800))}});
 t.setDefaultTimeout(30000);
 const ev=code=>t.evaluate(code),snap=name=>t.screenshot({path:'work/'+id+name+'.jpg',quality:92,timeout:30000});
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#bench');
 await t.waitForFunction('glbBank.ready&&studio?.paint');
 await t.waitForTimeout(1600);await snap('studio');
 await ev('save.map=0;save.task=2;startRaid();mode="still";p.swap=0;cameraTick(0);renderRaid();drawHUD()');
 await snap('field');

 console.log(await ev('({draw:renderer.info.render,shapes:renderer.info.memory,device:renderer.getContext().getParameter(renderer.getContext().getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),gun:models[0].userData.isGLB})'));
 await ev('p.z=26;cameraTick(0);renderRaid();drawHUD()');await snap('guard');await ev('foes[0].mesh.rotation.y=Math.PI;p.z=23.85;p.pitch=-.22;cameraTick(0);renderRaid();drawHUD()');await snap('front');await ev('p.pitch=0');
 await ev('p.z=49;cameraTick(0);aim=true;for(let i=0;i<28;i++)cameraTick(.016);renderRaid();drawHUD()');await snap('aim');
 await ev('aim=false;ads=0;cameraTick(0);fire();cameraTick(.015);tickFX(.015);renderRaid();drawHUD()');await snap('fire');await ev('detonate(new V(2,.2,40));for(let i=0;i<6;i++)tickFX(.025);renderRaid();drawHUD()');await snap('blast');
 if(id!=='base'){
 assert(await ev('effects.some(e=>e.kind==="case")&&effects.some(e=>e.kind==="pressure")'));
 for(let i=1;i<=3;i++){
 await ev('leave();save.map='+i+';startRaid();mode="still";p.swap=0;cameraTick(0);renderRaid();drawHUD()');await snap('map'+i)
 }
 }
 await ev('save.quality=0;resize();aim=false;shoot=true;p.swap=0;foes.forEach(e=>e.fire=50);for(let k=0;k<48;k++){tick(.016);if(k%10===0)renderRaid()}shoot=false;renderRaid();drawHUD()');
 assert(await ev('p.ammo[0]<p.primary.cap-2&&!renderer.shadowMap.enabled&&climate.wet.value===0&&!airborne.visible&&!effects.some(e=>e.kind==="case")'));
 await snap('low');
 assert.equal(err.length,0);console.log('PASS',id)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
