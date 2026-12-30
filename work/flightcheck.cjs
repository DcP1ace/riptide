const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
t.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,250))});
const ev=s=>t.evaluate(s),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href+'#evac');

await t.getByText('播放演示',{exact:true}).click();
await t.waitForFunction(()=>airlift?.drawn);
await t.keyboard.press('Escape');
const result=await ev(()=>{
 const checked=[];
 for(let map=0;map<4;map++){
  buildMap(map);
  for(const exit of exits){
   beginAirlift(exit,null);
   for(const time of [0,1.2,2.2,3.5,4.2]){
    flyOut(airlift.start+time*1000);
    const {camera,ship}=aircraft;
    const center=ship.getWorldPosition(new V()).project(camera);
    if(!(Math.abs(center.x)<.4&&Math.abs(center.y)<.5&&center.z<1))throw Error('framing '+exit.name);
   }
   checked.push(exit.name);endAirlift()
  }
 }
 return checked
});
assert.equal(result.length,8);
assert(await ev('!airlift&&mode==="home"&&save.raids===0'));
console.log('PASS: framing for 8 exits',result);
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
