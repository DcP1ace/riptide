// Optional asset refresh after changing the atlas. The normal build consumes the checked-in cache.
const sharp=require('sharp'),fs=require('fs');
const coords=fs.readFileSync('src/art.js','utf8').match(/const sprites=({[^;]+});/)[1];
(async()=>{
 const icons={};
 for(const [,id,page,x,y,r,b] of coords.matchAll(/(\w+):\[(\d+),(\d+),(\d+),(\d+),(\d+)\]/g)){
  const fg=await sharp('src/atlas'+page+'.png').extract({left:+x,top:+y,width:r-x,height:b-y}).resize(180,180,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h}=fg.info,sh=Buffer.alloc(w*h*4);
  for(let i=0;i<fg.data.length;i+=4)sh[i+3]=Math.round(fg.data[i+3]*.56);
  const cw=w+12,ch=h+12;
  const shadow=await sharp(sh,{raw:{width:w,height:h,channels:4}}).extend({top:7,bottom:5,left:6,right:6,background:{r:0,g:0,b:0,alpha:0}}).blur(2.6).png().toBuffer();
  const fgPng=await sharp(fg.data,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
  const buf=await sharp({create:{width:cw,height:ch,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:shadow,left:0,top:0},{input:fgPng,left:5,top:4}]).webp({quality:88}).toBuffer();
  icons[id]='data:image/webp;base64,'+buf.toString('base64')
 }
 fs.writeFileSync('src/icons.json',JSON.stringify(icons))
})()
