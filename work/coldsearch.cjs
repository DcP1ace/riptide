// Each pass uses a new Chrome process and starts searching at the first available crate.
// node work/coldsearch.cjs [passes] [html...] alternates the order of compared builds.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
async function run(file){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const t=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  t.on('pageerror',e=>errors.push(e.message.slice(0,150)));
  await t.goto(pathToFileURL(path.resolve(file)).href);
  await t.waitForFunction(()=>glbBank.ready);
  await t.locator('.launch').click();
  await t.waitForFunction(()=>mode==='play'&&near&&p.swap<=0);
  const r=await t.evaluate(async()=>{
   foes.forEach(e=>e.fire=900);
   const raf=()=>new Promise(requestAnimationFrame),box=near;
   prepareBox(box);
   box.contents=[1,2,3,4,5].map(r=>({...catalog.find(it=>it.r===r)}));
   box.durations=[.32,.4,.45,.55,.65];box.rows=box.found=box.progress=0;
   let base=await raf(),prev=base,stamps=[],cost=performance.now();
   searchBag();cost=performance.now()-cost;
   while(prev-base<2600){
    let now=await raf();stamps.push([now-base,now-prev,box.found]);prev=now
   }
   const max=(l,h)=>Math.max(...stamps.filter(s=>s[0]>l&&s[0]<=h).map(s=>s[1]));
   const round=n=>+n.toFixed(1);
   return {found:box.found,ms:round(cost),open:round(max(0,250)),first:round(max(250,600)),later:round(max(600,2601)),p99:round(stamps.map(s=>s[1]).sort((a,b)=>a-b)[Math.floor(.99*stamps.length)]),slow:stamps.filter(s=>s[1]>18).map(s=>s.map(round))}
  });
  console.log(path.basename(file),JSON.stringify(r));assert.equal(r.found,5);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
(async()=>{
 const files=process.argv.slice(3);if(!files.length)files.push('Riptide.html');
 for(let n=0;n<Number(process.argv[2]||1);n++){
  for(const file of files)await run(file);
  files.reverse()
 }
})().catch(e=>{console.error(e);process.exitCode=1});
