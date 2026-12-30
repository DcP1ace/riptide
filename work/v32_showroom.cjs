const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#showroom');
await t.waitForFunction(()=>glbBank.ready);

await t.locator('[data-tier="2"]').click();
await t.locator('[data-action="5"]').click();
for(let i of [1,2,3,4,0]){
 await t.locator('[data-fall="'+i+'"]').click();
 await t.waitForFunction(i=>inspection.fall===i&&inspection.actors[2].actions[inspection.currentClip].paused,i,{timeout:4500});
 if(i===2||i===0)await snap('boss32-'+i)
}
await t.locator('[data-action="2"]').click();assert(await t.locator('.fallOptions').isHidden());
console.log('PASS: showroom, live heavy unit, five falls, return to sprint');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})