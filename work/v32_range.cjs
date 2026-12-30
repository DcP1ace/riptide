const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#range');
await t.waitForFunction(()=>glbBank.ready);

await t.getByRole('button',{name:'进入试射场'}).click();
await t.waitForFunction(()=>mode==='play'&&practice&&p.swap<=0);
for(const original of [true,false]){
 await t.keyboard.press('b');
 await t.waitForFunction(flag=>practice.original===flag&&p.swap<=0,original,{timeout:3000});
 assert.equal(await ev(()=>p.z),49);
 await t.mouse.down({button:'right'});await t.waitForFunction(()=>ads>.96,null,{timeout:2000});
 await t.mouse.down();await t.mouse.up();
 await t.waitForFunction(()=>practice.hits>0,null,{timeout:2000});
 console.log(await ev(()=>({original:practice.original,z:p.z,hit:practice.hits,delay:p.returnDelay,force:p.returnForce})));
 await t.mouse.up({button:'right'});
}
console.log('PASS: range, original/modified swap, ADS shot registration');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})