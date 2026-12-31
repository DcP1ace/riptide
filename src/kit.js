// Lightweight bind-space tactical rig accents, LOD rifle swap & custom character GLB attachment.
// Complements high-detail PBR Mesh_Guard / Mesh_Elite / Mesh_Boss without burying GLB helmets or armor.
const kitCache=new Map();
// Select just the body triangles when the close-range socketed gun is active on Weapon_Bone.
const bodyOnly=new WeakMap();
function applyRigLod(obj,lod){
 if(obj.userData?.hiddenByCustomChar){obj.visible=false;return}
 if(obj.name==='FieldKit')obj.visible=lod>0;
 if(obj.name==='FieldRifle')obj.visible=lod===2;
 if(!obj.isSkinnedMesh||!obj.visible)return;
 if(!obj.fullGeo)obj.fullGeo=obj.geometry;
 const geo=obj.fullGeo;
 if(lod<2||!geo.index){obj.geometry=geo;return}
 if(!bodyOnly.has(geo)){
  const weaponIndex=obj.skeleton.bones.findIndex(o=>o.name==='Weapon_Bone'),ix=geo.index.array,out=[];
  for(let i=0;i<ix.length;i+=3)if(geo.attributes.skinIndex.getX(ix[i])!==weaponIndex)out.push(ix[i],ix[i+1],ix[i+2]);
  if(out.length===ix.length)bodyOnly.set(geo,geo);
  else{const body=new T.BufferGeometry();body.attributes=geo.attributes;body.setIndex(out);body.boundingSphere=geo.boundingSphere;bodyOnly.set(geo,body)}
 }
 obj.geometry=bodyOnly.get(geo)
}
function dressRig(mesh,tier){
 if(!kitCache.has(tier)){
  // Preserve bind-space FieldKit anchors on Head, Chest, Hips, UpperLeg_L/R & Weapon_Bone (required by sprint.js / sprint.cjs)
  const parts={},part=name=>parts[name]=new T.Group();
  const head=part('Head'),vest=part('Chest');
  part('Hips');part('UpperLeg_L');part('UpperLeg_R');
  const cloth=[0x3b4036,0x27323c,0x3c2524][tier],edge=[0x9c885f,0x586572,0xc59246][tier],trim=0x161c20,band=[0xe18a42,0xc83228,0xd99b38][tier];

  // Crisp PBR callsign stencil patch flush on rear assault pack / plate carrier (does not occlude front/side PBR plates)
  const mark=tex(256,64,c=>{
   c.fillStyle='#12181c';c.fillRect(0,0,256,64);
   c.strokeStyle=['#b9985a','#cc382e','#d89d3c'][tier];c.lineWidth=4;c.strokeRect(4,4,248,56);
   c.fillStyle=['#ebd09a','#ff8a70','#ffd074'][tier];c.font='bold 42px Consolas,monospace';
   c.fillText(['SHADOW 07','GHOST  04','WARDEN 01'][tier],16,46)
  });
  mark.encoding=T.sRGBEncoding;
  const patchMat=new T.MeshStandardMaterial({map:mark,roughness:.72,metalness:.08,envMapIntensity:.65});
  const backTag=new T.Mesh(flat,patchMat);
  backTag.position.set(0,tier===2?1.34:1.31,[.241,.263,.346][tier]);
  backTag.scale.set(.138,.038,1);
  vest.add(backTag);

  // Tier 0 subtle ballistic amber lens highlight micro-node inside glasses frame (non-occluding)
  if(tier===0){
   const lensMat=new T.MeshStandardMaterial({color:0xd87b28,metalness:.88,roughness:.12,envMapIntensity:1.15,transparent:true,opacity:.38,depthWrite:false});
   const lens=new T.Mesh(geom.ball,lensMat);
   lens.position.set(0,1.637,-.126);lens.scale.set(.152,.042,.048);lens.name='AmberLens';
   head.add(lens)
  }

  uniformKit(parts,part,tier,cloth,trim,edge,band);
  for(const g of Object.values(parts)){
   if(g===parts.Weapon_Bone)continue;
   batch(g,true)
  }
  kitCache.set(tier,parts)
 }

 const hasCustom=typeof glbBank!=='undefined'&&!!glbBank.customChars?.[tier];
 if(hasCustom){
  mesh.traverse(o=>{
   if(/^Mesh_(Guard|Elite|Boss)/.test(o.name)){
    o.visible=false;o.userData.hiddenByCustomChar=true;
    o.traverse(c=>{c.visible=false;c.userData.hiddenByCustomChar=true})
   }
  })
 }

 mesh.updateMatrixWorld(true);
 for(let [name,src] of Object.entries(kitCache.get(tier))){
  const bone=mesh.getObjectByName(name);if(!bone)continue;
  const kit=src.clone();kit.name='FieldKit';kit.applyMatrix4(bone.matrixWorld.clone().invert());
  if(hasCustom){
   kit.traverse(c=>{if(c!==kit){c.visible=false;c.userData.hiddenByCustomChar=true}})
  }
  bone.add(kit)
 }

 if(hasCustom&&typeof instantiateCustomCharacter==='function'){
  instantiateCustomCharacter(tier,mesh)
 }
}
const receiverMarks=new Map();
function stampGun(g,index){
 if(index===3)return;
 if(!receiverMarks.has(index)){
  const label=(['AR-17','VX-9','LR-62','P-12','SG-12','MG-24'][index]||guns[index]?.name||'RT-00')+' // RT';
  const serial=['07   013–82','04   119–40','09   062–15','01   012–00','12   084–19','24   205–65'][index]||'07   013–82';
  const plate=tex(512,128,c=>{
   c.fillStyle='#1b2226';c.fillRect(0,0,512,128);
   c.fillStyle='#ffa24c';for(let i=0;i<3;i++)c.fillRect(15+19*i,14,11,100);
   c.fillStyle='#ece3cd';c.font='bold 58px monospace';c.fillText(label,85,64);
   c.font='bold 32px monospace';c.fillText('MFG.  '+serial,88,107)
  });
  plate.encoding=T.sRGBEncoding;
  receiverMarks.set(index,new T.MeshStandardMaterial({map:plate,roughness:.42,metalness:.65,envMapIntensity:1.05}))
 }
 const a=new T.Mesh(flat,receiverMarks.get(index));a.position.set(-.033,-.02,-.121);a.rotation.y=-Math.PI*.5;a.scale.set(.066,.016,1);g.add(a)
}
