// Optional asset refresh after changing the atlas or vector salvage art. The normal build consumes the checked-in cache.
const fs=require('fs'),path=require('path'),vm=require('vm');
let sharp;
try{sharp=require('sharp')}catch{
 sharp=require(path.join(process.env.LOCALAPPDATA||path.join(process.env.USERPROFILE||'','AppData','Local'),'npm-cache','_npx','08091f3289af7fc0','node_modules','sharp'))
}
const root=path.resolve(__dirname,'..');
const coords=fs.readFileSync(path.join(root,'src/art.js'),'utf8').match(/const sprites=({[^;]+});/)[1];
async function bakeShadowWebp(fg){
 const {width:w,height:h}=fg.info,sh=Buffer.alloc(w*h*4);
 for(let i=0;i<fg.data.length;i+=4)sh[i+3]=Math.round(fg.data[i+3]*.56);
 const cw=w+12,ch=h+12;
 const shadow=await sharp(sh,{raw:{width:w,height:h,channels:4}}).extend({top:7,bottom:5,left:6,right:6,background:{r:0,g:0,b:0,alpha:0}}).blur(2.6).png().toBuffer();
 const fgPng=await sharp(fg.data,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
 const buf=await sharp({create:{width:cw,height:ch,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:shadow,left:0,top:0},{input:fgPng,left:5,top:4}]).webp({quality:88}).toBuffer();
 return 'data:image/webp;base64,'+buf.toString('base64')
}
(async()=>{
 const icons={};
 for(const [,id,page,x,y,r,b] of coords.matchAll(/(\w+):\[(\d+),(\d+),(\d+),(\d+),(\d+)\]/g)){
  const fg=await sharp(path.join(root,'src/atlas'+page+'.png')).extract({left:+x,top:+y,width:r-x,height:b-y}).resize(180,180,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  icons[id]=await bakeShadowWebp(fg)
 }
 const sandbox={};
 vm.runInNewContext(fs.readFileSync(path.join(root,'src/salvage.js'),'utf8')+'\n;this.__out={catalog,artPaths};',sandbox);
 const {catalog,artPaths}=sandbox.__out;
 for(const it of catalog){
  if(icons[it.id]||!artPaths[it.id])continue;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="132" viewBox="-4 -4 104 76"><g stroke="#101b21" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" transform="rotate(-9 48 34)">${artPaths[it.id]}</g></svg>`;
  const fg=await sharp(Buffer.from(svg)).resize(180,132,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  icons[it.id]=await bakeShadowWebp(fg)
 }
 fs.writeFileSync(path.join(root,'src/icons.json'),JSON.stringify(icons))
})()
