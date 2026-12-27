const {chromium}=require('playwright'), {pathToFileURL}=require('url'),path=require('path');
(async()=>{let b=await chromium.launch({channel:"chrome",headless:true,args:['--enable-unsafe-swiftshader','--disable-gpu-sandbox','--allow-file-access-from-files']});try{
let t=await b.newPage({viewport:{width:1366,height:768}});t.on('pageerror',e=>console.error(e));t.on('console',m=>console.log(m.type(),m.text().slice(0,470)));t.setDefaultTimeout(7000);
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
let snap=async s=>t.screenshot({path:'work/'+s+'.jpg',quality:90,timeout:20000}),ev=s=>t.evaluate(s);
await snap('home');await t.locator('.kit').click();await snap('kit');await t.locator('.close').click();await t.keyboard.press("Space");await t.waitForTimeout(800);
console.log(await ev('[mode,elapsed,solids.length,renderer?.info.render,document.pointerLockElement?.id,near?.x]'));await snap('fps');
await t.keyboard.press('f');await t.waitForFunction(()=>opened?.found===4);await t.keyboard.press('Space');await t.mouse.down({button:'right'});await t.waitForTimeout(650);await snap('aim');await t.mouse.down();await t.waitForTimeout(1100);await t.mouse.up();await t.mouse.up({button:'right'});console.log(await ev('[mode,elapsed,p.kills,p.ammo,p.bag,p.hp,foes[0].hp]'));
await t.keyboard.press('m');await snap('map');console.log(await ev('[mode,elapsed]'))}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
