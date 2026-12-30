const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

const result=await ev(()=>{
 mode='still';
 const out=[];
 for(let tier=0;tier<3;tier++){
 const r=buildRiggedEnemy(tier>0,tier===2),g=r.mesh;
 for(const clip of ['Death','FallFront','FallLeft','FallRight','FallHead']){
  r.mixer.stopAllAction();const act=r.actions[clip];act.reset().play();
  const samples=[];
  for(let j=0;j<=20;j++){
   r.mixer.update(j?act.getClip().duration/20:0);g.updateMatrixWorld(true);
   let min=10,part='',n=0;
   const v=new V();
   g.traverseVisible(m=>{
    if(!m.isSkinnedMesh)return;
    m.skeleton.update();
    const attr=m.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
     v.fromBufferAttribute(attr,i);(m.applyBoneTransform||m.boneTransform).call(m,i,v);v.applyMatrix4(m.matrixWorld);
     if(v.y<min){min=v.y;part=m.name}if(v.y<-.02)n++
    }
   });
   samples.push([Math.round(min*100),n,Math.round(g.getObjectByName('Head').getWorldPosition(v).y*100),part])
  }
  out.push({tier,clip,minCm:Math.min(...samples.map(s=>s[0])),below:samples.reduce((n,s)=>n+s[1],0),headCm:samples.at(-1)[2],part:samples.at(-1)[3]})
 }
 }
 return out
});console.table(result);
assert.equal(result.length,15);
assert(result.every(s=>!s.below&&s.headCm<45));
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})