const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

const sharp=require('sharp'),screens=[];
console.log(await ev(()=>{
mode='still';const out=[];
for(const k of Object.keys(containerBases)){
 const mesh=containerBases[k].clone(),b={ctype:k,mesh},box=()=>{const a=new T.Box3().setFromObject(mesh);return [...a.min.toArray(),...a.max.toArray()].map(x=>x.toFixed(2)).join(' ')};
 const before=box();openContainerMesh(b);
 if(!b.hasArticulatedOpen||!crateStrips[k]?.naturalWidth)throw Error('Missing articulated preview: '+k);
 out.push([k,before,box()])
}
return out
}));
for(let i=0;i<6;i++){
 await ev(i=>{weapon=i===3?1:0;p.kit=i;p.primary=tune(i,defaultFit());if(i!==3)syncFieldGun(i,defaultFit());ads=1;aim=true;cameraTick(0);renderRaid();drawHUD()},i);
 screens.push({input:await t.screenshot({clip:{x:440,y:228,width:400,height:340}}),left:i%3*400,top:Math.floor(i/3)*340})
}
await sharp({create:{width:1200,height:680,channels:3,background:'black'}}).composite(screens).jpeg().toFile('work/sights.jpg');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})