const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

const metrics=await ev(async()=>{
 foes.forEach(e=>e.fire=900);
 const wait=()=>new Promise(r=>requestAnimationFrame(r)),out=[];
 for(let n=0;n<3;n++){
  const b=near;prepareBox(b);b.contents=[1,2,3,4,5].map(r=>({...catalog.find(it=>it.r===r)}));b.durations=[.32,.4,.45,.55,.65];b.rows=0;b.found=b.progress=0;
  let start=await wait(),last=start,frames=[],slow=[];
  searchBag();
  while(last-start<2600){
   let t=await wait(),d=t-last;frames.push(d);if(d>18)slow.push([Math.round(t-start),Math.round(d),b.found,Math.round(100*b.progress)]);
   last=t
  }
  if(b.found!==5)throw Error("Search did not finish");
  frames.sort((a,b)=>a-b);out.push([frames.length,frames[Math.floor(frames.length*.99)],Math.max(...frames),JSON.stringify(slow)]);resume()
 }
 return out
});
console.table(metrics.map(([frames,p99,max,slow])=>({frames,p99,max,slow})));
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})