const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const t=await b.newPage({viewport:{width:1366,height:768}}),errs=[];
 t.on('pageerror',e=>{errs.push(e);console.log(e.message.slice(0,300))});
 t.on('console',m=>{if(m.type()==='error'){errs.push(m.text());console.log(m.text().slice(0,350))}});
 t.setDefaultTimeout(12000);
 const ev=c=>t.evaluate(c),snap=async n=>{await t.waitForTimeout(400);await t.screenshot({path:'work/inspect'+n+'.jpg',quality:93})};
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#showroom');
 await t.waitForFunction('mode==="inspect"&&inspection.frame>0');
 const balance=await ev('save.money');
 await snap('main');
 await t.locator('[data-tier="2"]').click();await t.locator('[data-idx="2"]').click();await t.locator('[data-action="3"]').click();await snap('boss');
 await t.getByText('爆炸演示',{exact:true}).click();await snap('blast');
 await t.locator('[data-tier="0"]').click();await t.mouse.move(920,470);await t.mouse.wheel(0,-575);await snap('guard');
 await t.keyboard.press('Escape');assert(await ev('mode==="home"&&save.money==='+balance));await snap('home');
 await t.getByText('模型检视',{exact:true}).click();await t.locator('.exDemo button:last-child').click();
 await t.waitForFunction('mode==="play"&&!!practice&&p.swap<=0');
 await ev('fire();');await t.waitForTimeout(60);await ev('action("reload")');
 await t.waitForFunction('task?.t==="reload"&&task.left<task.dur*.7');
 assert(await ev('!!models[p.kit].userData.mag&&models[p.kit].userData.mag.position.y<-.01'));
 await t.waitForFunction('!task');assert(await ev('p.ammo[0]===activeGun().cap'));
 console.log(await ev('({device:renderer.getContext().getParameter(renderer.getContext().getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),calls:renderer.info.render.calls})'));
 console.log(await ev('new Promise(r=>{const start=performance.now();let frames=0;function measure(t){frames++;if(t-start>=2400)r({frames,ms:t-start,fps:frames*1000/(t-start)});else requestAnimationFrame(measure)}requestAnimationFrame(measure)})'));
 assert.equal(errs.length,0);console.log('PASS inspection, rig actions, free trial, mag & reload')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
