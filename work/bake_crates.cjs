const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const t=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
t.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,250));errors.push(e.message)});
const ev=(s,a)=>t.evaluate(s,a),snap=n=>t.screenshot({path:'work/'+n+'.jpg',quality:90});
await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
await t.waitForFunction(()=>glbBank.ready);
await t.locator('.launch').click();await t.waitForFunction(()=>mode==='play'&&!!near&&p.swap<=0);

// Render the actual articulated GLB once at build-authoring time; the browser only composites a strip.
const frames=await ev(()=>{
 mode='still';
 const stage=new T.Scene(),r=new T.WebGLRenderer({alpha:true,antialias:true}),out={};
 r.setSize(192,128);r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;
 stage.environment=scene.environment;stage.add(new T.HemisphereLight(0xf4fbff,0x94a2ad,1.8));
 const sun=new T.DirectionalLight(0xfff1dc,2.5);sun.position.set(-4,6,3);stage.add(sun);
 const c=new T.OrthographicCamera(-1.5,1.5,1,-1,.01,20);
 for(const [ctype,src] of Object.entries(containerBases)){
  const mesh=src.clone(),parts=[];stage.add(mesh);
  mesh.traverse(o=>parts.push({o,x:o.rotation.x,y:o.rotation.y,h:o.position.y}));
  openContainerMesh({mesh,ctype});
  const moving=parts.filter(({o,x,y,h})=>x!==o.rotation.x||y!==o.rotation.y||h!==o.position.y);
  assertPart(moving.length===1,ctype);
  const {o,x,y,h}=moving[0],end=o.rotation.clone(),height=o.position.y;
  const center=new T.Box3().setFromObject(mesh).getCenter(new V());
  c.position.copy(center).add(new V(2.6,2.7,5));c.lookAt(center);c.updateMatrixWorld();
  const size=new T.Box3().setFromObject(mesh).applyMatrix4(c.matrixWorldInverse).getSize(new V());
  c.zoom=Math.min(2.95/size.x,1.97/size.y);c.updateProjectionMatrix();
  out[ctype]=[];
  for(let i=0;i<16;i++){
   const t=i/15,k=1-Math.pow(1-t,3)*Math.cos(2.9*t);
   o.rotation.x=mix(x,end.x,k);o.rotation.y=mix(y,end.y,k);o.position.y=mix(h,height,k);
   r.render(stage,c);out[ctype].push(r.domElement.toDataURL().split(',')[1])
  }
  mesh.removeFromParent()
 }
 r.dispose();return out;
 function assertPart(ok,k){if(!ok)throw Error('Missing pivot '+k)}
});
const sharp=require('sharp'),sheet={};
for(const [k,tiles] of Object.entries(frames)){
 const buf=await sharp({create:{width:3072,height:128,channels:4,background:'#0000'}})
 .composite(tiles.map((s,i)=>({input:Buffer.from(s,'base64'),left:i*192,top:0}))).webp({quality:80}).toBuffer();
 sheet[k]='data:image/webp;base64,'+buf.toString('base64')
}
require('fs').writeFileSync('src/crate-frames.json',JSON.stringify(sheet));
console.log(Object.keys(sheet));
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})