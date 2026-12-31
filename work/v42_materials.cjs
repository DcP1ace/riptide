// Reject a silent Blender export regression: space changes can clear generated images.
const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const glb=fs.readFileSync('assets/models/riptide_characters.glb');
assert.equal(glb.toString('ascii',0,4),'glTF');
assert.equal(glb.readUInt32LE(8),glb.length);
assert(glb.length<=6*1024*1024,'Character GLB above the offline asset budget');
const jsonBytes=glb.readUInt32LE(12);
const doc=JSON.parse(glb.subarray(20,20+jsonBytes));
const maps=doc.images.filter(img=>/_(nm|orm)_/.test(img.name));
assert.equal(maps.length,8);
for(const image of maps){
 const view=doc.bufferViews[image.bufferView],start=jsonBytes+28+(view.byteOffset||0);
 const png=glb.subarray(start,start+view.byteLength),blocks=[];
 assert.equal(png.toString('ascii',1,4),'PNG');
 for(let p=8;p+12<=png.length;){
  const size=png.readUInt32BE(p);
  if(png.toString('ascii',p+4,p+8)==='IDAT')blocks.push(png.subarray(p+8,p+8+size));
  p+=size+12
 }
 // PNG row filters encode a flat fill as long runs of zero residuals.
 // Inspect data rather than compressed size, which varies between Blender builds.
 const raw=zlib.inflateSync(Buffer.concat(blocks));
 let changes=0;
 for(const v of raw)if(v>4)changes++;
 assert(changes>raw.length*.01,image.name+' is blank or flat');
}
console.log('PASS',maps.length,'non-empty surface maps,',(glb.length/1048576).toFixed(2),'MiB');
