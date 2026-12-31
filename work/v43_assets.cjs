// Keep binary exports compatible with the standalone GLB reader.
const assert=require('node:assert/strict'),fs=require('node:fs');
function readGLB(name){
 const file=fs.readFileSync('assets/models/riptide_'+name+'.glb');
 assert.equal(file.toString('ascii',0,4),'glTF');
 assert.equal(file.readUInt32LE(8),file.length);
 const n=file.readUInt32LE(12),doc=JSON.parse(file.subarray(20,20+n)),bin=file.subarray(28+n);
 assert.equal(file.readUInt32LE(20+n),bin.length);
 for(const view of doc.bufferViews){
  assert.equal((view.byteOffset||0)%4,0);
  assert((view.byteOffset||0)+view.byteLength<=bin.length)
 }
 return {doc,bin}
}
const {doc,bin}=readGLB('characters');
let rows=0,rigs=0;
for(const mesh of doc.meshes){
 let skinned=false;
 for(const {attributes} of mesh.primitives){
  const w=doc.accessors[attributes.WEIGHTS_0];
  if(!w)continue;
  skinned=true;
  const normal=doc.accessors[attributes.NORMAL],color=doc.accessors[attributes.COLOR_0];
  assert.equal(normal.componentType,5120);assert(normal.normalized);
  assert.equal(color.count,w.count);assert.equal(color.componentType,5121);assert(color.normalized);
  assert.equal(doc.bufferViews[normal.bufferView].byteStride,4);
  const baseN=doc.bufferViews[normal.bufferView].byteOffset;
  const baseC=doc.bufferViews[color.bufferView].byteOffset;
  for(let i=0;i<w.count;i++){
   const p=baseN+4*i;
   const len=Math.hypot(bin.readInt8(p),bin.readInt8(p+1),bin.readInt8(p+2));
   assert(Math.abs(len-127)<.87,'normal length '+len);
   assert.equal(bin[baseC+i*4+3],255);
  }
  assert.equal(w.componentType,5123);
  assert.equal(w.normalized,true);
  assert.equal(w.type,'VEC4');
  assert.equal(w.count,doc.accessors[attributes.POSITION].count);
  const bv=doc.bufferViews[w.bufferView];
  assert.equal(bv.byteLength,w.count*8);
  const base=(bv.byteOffset||0)+(w.byteOffset||0);
  for(let i=0;i<w.count;i++){
   const p=base+i*8;
   assert.equal(bin.readUInt16LE(p)+bin.readUInt16LE(p+2)+bin.readUInt16LE(p+4)+bin.readUInt16LE(p+6),65535);
   rows++
  }
 }
 if(skinned)rigs++
}
assert.equal(rigs,3);
const scenery=readGLB('scenery').doc;
for(const name of ['CastDivider','Condenser','DoorJamb','GateTruss','HaulerCab','Pine','RainHood',
 'RainLeader','Reeds','RoadPin','SackRow','SignalPost','Sunbreak','VaultHall','FreightWorks','WardBlock','SignalGallery','Casemate','RecordHouse',
 'UtilityTray','EvidenceTray','LockerLeaf','Pedestal','RollCab','OfficeTop','Keyset','Binders','StockRack','TreatmentBed','ScreenCloth','ServiceBench','PatchRack']){
 const node=scenery.nodes.find(n=>n.name===name);
 assert(node,name);
 const mesh=scenery.meshes[node.mesh];
 assert.equal(mesh.primitives.length,1);
 const a=mesh.primitives[0].attributes;
 for(const key of ['NORMAL','COLOR_0'])assert.equal(scenery.accessors[a[key]].count,scenery.accessors[a.POSITION].count)
}
console.log('PASS',rigs,'rigs,',rows,'normalized vertices, 32 scenery meshes with baked colors');
