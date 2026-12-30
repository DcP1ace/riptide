const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

await ev(()=>{foes.forEach(e=>e.fire=900);window.benchFrames={};for(const name of ['drawHUD','renderRaid','tick','ai','searchMeters']){
 const orig=window[name];window.benchFrames[name]=[];window[name]=(...args)=>{const start=performance.now();const result=orig(...args);benchFrames[name].push(performance.now()-start);return result}
}})
for(const stage of ['move','search','shoot']){
 console.log(stage,await ev(async stage=>{
 if(stage==='search')searchBag();
 if(stage==='shoot'){resume();shoot=true}
 const q=()=>new Promise(r=>requestAnimationFrame(r));for(let j=0;j<10;j++)await q();
 Object.keys(benchFrames).forEach(k=>benchFrames[k]=[]);
 let start=await q(),last=start,times=[];
 while(last-start<2500){if(stage!=='search')p.yaw=Math.sin((last-start)*.003)*.7;let n=await q();times.push(n-last);last=n}
 let out={fps:Math.round(1000*times.length/(last-start)),calls:renderer.info.render.calls,tri:renderer.info.render.triangles};
 for(let [k,ar] of Object.entries({...benchFrames,frame:times})){ar.sort((a,b)=>a-b);if(ar.length)out[k]=[ar.length, ...[.5,.95,.99,1].map(f=>+ar[Math.min(ar.length-1,Math.floor(ar.length*f))].toFixed(2))]}
 return out
 },stage));if(stage==='search')await snap('scanBench')
}
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
