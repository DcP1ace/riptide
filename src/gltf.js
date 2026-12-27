// Zero-dependency glTF 2.0 binary (.glb) loader, PBR texture decoder, SkeletonUtils.clone & custom GLB importer.
const glbBank={weapons:null,characters:null,customGuns:{},customParts:{},ready:false};
let glbRefreshTimer=null;
function scheduleGLBRefresh(){
 clearTimeout(glbRefreshTimer);
 glbRefreshTimer=setTimeout(()=>{
  if(typeof thumbs!=='undefined')thumbs.clear();
  if(typeof studio!=='undefined'&&studio&&typeof mode!=='undefined'&&mode==='home'&&!$('modal')?.hidden){
   if($('rigScene')&&studio.refresh)studio.refresh();else if($('supplyList')?.dataset.side==='mods')studio.refreshStore?.();else studio.paint?.()
  }
 },45)
}
function makeFallbackCanvas(hex){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=c.height=2;
 const g=c.getContext('2d');g.fillStyle=hex;g.fillRect(0,0,2,2);return c
}
function b64ToArrayBuffer(b64){
 const bin=atob(b64),len=bin.length,out=new Uint8Array(len);
 for(let i=0;i<len;i++)out[i]=bin.charCodeAt(i);
 return out.buffer
}
function parseGLB(buffer){
 const TR=THREE;
 const raw=buffer instanceof ArrayBuffer?buffer:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);
 const dv=new DataView(raw);
 if(dv.byteLength<20||dv.getUint32(0,true)!==0x46546c67)throw Error('Invalid GLB header');
 const total=dv.getUint32(8,true),jsonLen=dv.getUint32(12,true);
 if(dv.getUint32(16,true)!==0x4e4f534a)throw Error('Missing GLB JSON chunk');
 const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,jsonLen)));
 let binChunk=null,pos=20+jsonLen;
 while(pos+8<=total&&pos+8<=dv.byteLength){
  const cLen=dv.getUint32(pos,true),cType=dv.getUint32(pos+4,true);
  if(cType===0x004e4942){binChunk=new Uint8Array(raw,pos+8,Math.min(cLen,dv.byteLength-(pos+8)));break}
  pos+=8+cLen
 }
 const buffers=(gltf.buffers||[]).map((b,i)=>{
  if(i===0&&binChunk&&!b.uri)return binChunk;
  if(b.uri&&b.uri.startsWith('data:')){
   const comma=b.uri.indexOf(',');
   return new Uint8Array(b64ToArrayBuffer(b.uri.slice(comma+1)))
  }
  return binChunk||new Uint8Array(0)
 });
 const CTYPE={5120:[Int8Array,1,'getInt8'],5121:[Uint8Array,1,'getUint8'],5122:[Int16Array,2,'getInt16'],5123:[Uint16Array,2,'getUint16'],5125:[Uint32Array,4,'getUint32'],5126:[Float32Array,4,'getFloat32']};
 const TSIZE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
 function readViewBytes(bvIdx){
  const bv=gltf.bufferViews[bvIdx],src=buffers[bv.buffer||0];
  return src.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength)
 }
 function readAccessor(accIdx){
  const acc=gltf.accessors[accIdx],[Arr,bpe,getter]=CTYPE[acc.componentType],itemSize=TSIZE[acc.type],count=acc.count*itemSize;
  if(acc.bufferView===undefined)return new Arr(count);
  const bv=gltf.bufferViews[acc.bufferView],src=buffers[bv.buffer||0];
  const start=src.byteOffset+(bv.byteOffset||0)+(acc.byteOffset||0),stride=bv.byteStride||0,tight=itemSize*bpe;
  let out;
  if(!stride||stride===tight){
   if(start%bpe===0&&!acc.sparse)out=new Arr(src.buffer,start,count);
   else out=new Arr(src.buffer.slice(start,start+count*bpe))
  }else{
   out=new Arr(count);
   const v=new DataView(src.buffer,start,acc.count*stride);
   for(let i=0;i<acc.count;i++){
    const row=i*stride;
    for(let k=0;k<itemSize;k++)out[i*itemSize+k]=bpe===1?v[getter](row+k*bpe):v[getter](row+k*bpe,true)
   }
  }
  if(acc.sparse){
   out=out.slice();
   const sp=acc.sparse,[IdxArr,ibpe]=CTYPE[sp.indices.componentType];
   const ibv=gltf.bufferViews[sp.indices.bufferView],isrc=buffers[ibv.buffer||0];
   const istart=isrc.byteOffset+(ibv.byteOffset||0)+(sp.indices.byteOffset||0);
   const idx=new IdxArr(isrc.buffer.slice(istart,istart+sp.count*ibpe));
   const vbv=gltf.bufferViews[sp.values.bufferView],vsrc=buffers[vbv.buffer||0];
   const vstart=vsrc.byteOffset+(vbv.byteOffset||0)+(sp.values.byteOffset||0);
   const vals=new Arr(vsrc.buffer.slice(vstart,vstart+sp.count*tight));
   for(let i=0;i<sp.count;i++)for(let k=0;k<itemSize;k++)out[idx[i]*itemSize+k]=vals[i*itemSize+k]
  }
  if(acc.normalized&&Arr!==Float32Array){
   const f=new Float32Array(out.length),div=acc.componentType===5121?255:acc.componentType===5123?65535:acc.componentType===5120?127:32767;
   for(let i=0;i<out.length;i++)f[i]=Math.max(-1,out[i]/div);
   return f
  }
  return out
 }
 const texCache=new Map();
 function loadTex(info,isSRGB,isNormal=false){
  if(!info||info.index===undefined)return null;
  const key=info.index+'_'+(isSRGB?'s':'l')+(isNormal?'n':'');
  if(texCache.has(key))return texCache.get(key);
  const tDef=gltf.textures?.[info.index];if(!tDef)return null;
  const imgDef=gltf.images?.[tDef.source];if(!imgDef)return null;
  const tex=new TR.Texture(makeFallbackCanvas(isNormal?'#8080ff':'#ffffff'));
  tex.flipY=false;
  tex.encoding=isSRGB?TR.sRGBEncoding:TR.LinearEncoding;
  const smp=tDef.sampler!==undefined?gltf.samplers?.[tDef.sampler]:null;
  const wrap=w=>w===33071?TR.ClampToEdgeWrapping:w===33648?TR.MirroredRepeatWrapping:TR.RepeatWrapping;
  tex.wrapS=wrap(smp?.wrapS);tex.wrapT=wrap(smp?.wrapT);tex.anisotropy=4;
  texCache.set(key,tex);
  let blob=null;
  if(imgDef.bufferView!==undefined){
   const bytes=readViewBytes(imgDef.bufferView);
   blob=new Blob([bytes.slice()],{type:imgDef.mimeType||'image/png'})
  }else if(imgDef.uri&&imgDef.uri.startsWith('data:')){
   const comma=imgDef.uri.indexOf(',');
   blob=new Blob([b64ToArrayBuffer(imgDef.uri.slice(comma+1))],{type:'image/png'})
  }
  if(blob&&typeof document!=='undefined'){
   if(typeof createImageBitmap==='function'){
    createImageBitmap(blob,{imageOrientation:'none',premultiplyAlpha:'none'}).then(bmp=>{
     tex.image=bmp;tex.needsUpdate=true;scheduleGLBRefresh()
    }).catch(()=>{})
   }else if(typeof URL!=='undefined'){
    const url=URL.createObjectURL(blob),im=new Image();
    im.onload=()=>{URL.revokeObjectURL(url);tex.image=im;tex.needsUpdate=true;scheduleGLBRefresh()};
    im.src=url
   }
  }
  return tex
 }
 const matCache=new Map();
 function buildMat(matIdx,hasColor){
  const key=(matIdx??-1)+'_'+(hasColor?1:0);
  if(matCache.has(key))return matCache.get(key);
  const m=matIdx!==undefined?gltf.materials?.[matIdx]:null,pbr=m?.pbrMetallicRoughness||{};
  const cf=pbr.baseColorFactor||[1,1,1,1];
  const mrTex=loadTex(pbr.metallicRoughnessTexture,false);
  const params={
   name:m?.name||'',
   color:new TR.Color(cf[0],cf[1],cf[2]),
   opacity:cf[3]??1,
   metalness:pbr.metallicFactor??(m?1:.15),
   roughness:pbr.roughnessFactor??(m?1:.65),
   map:loadTex(pbr.baseColorTexture,true),
   roughnessMap:mrTex,
   metalnessMap:mrTex,
   normalMap:loadTex(m?.normalTexture,false,true),
   aoMap:loadTex(m?.occlusionTexture,false),
   emissive:m?.emissiveFactor?new TR.Color(m.emissiveFactor[0],m.emissiveFactor[1],m.emissiveFactor[2]):new TR.Color(0x000000),
   emissiveMap:loadTex(m?.emissiveTexture,true),
   emissiveIntensity:m?.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1,
   side:m?.doubleSided?TR.DoubleSide:TR.FrontSide,
   vertexColors:!!hasColor,
   envMapIntensity:1.2
  };
  if(m?.normalTexture?.scale!==undefined)params.normalScale=new TR.Vector2(m.normalTexture.scale,m.normalTexture.scale);
  if(m?.occlusionTexture?.strength!==undefined)params.aoMapIntensity=m.occlusionTexture.strength;
  if(m?.alphaMode==='BLEND'){params.transparent=true;params.depthWrite=false}
  else if(m?.alphaMode==='MASK')params.alphaTest=m.alphaCutoff??.5;
  params.envMapIntensity=.84;
  if(/MAT_(GUARD|ELITE|BOSS|TAC_BLACK|BALACLAVA|BACKPACK|PELICAN|VAULT|C4|GUNMETAL)/.test(params.name)&&!/GLOW|PATCH|CRIMSON|GOLD|ORANGE/.test(params.name)){
   params.color.convertSRGBToLinear();params.envMapIntensity=.26;
  }
  const mat=new TR.MeshStandardMaterial(params);
  mat.onBeforeCompile=sh=>{
   sh.fragmentShader=sh.fragmentShader.replace(
    '#include <aomap_fragment>',
    '#include <aomap_fragment>\nreflectedLight.directDiffuse*=0.34;\nreflectedLight.indirectDiffuse*=0.36;'
   )
  };
  matCache.set(key,mat);return mat
 }
 function buildPrimMesh(prim,isSkinned,name){
  const geo=new TR.BufferGeometry(),at=prim.attributes||{};
  if(at.POSITION!==undefined)geo.setAttribute('position',new TR.Float32BufferAttribute(Float32Array.from(readAccessor(at.POSITION)),3));
  if(at.NORMAL!==undefined)geo.setAttribute('normal',new TR.Float32BufferAttribute(Float32Array.from(readAccessor(at.NORMAL)),3));
  if(at.TEXCOORD_0!==undefined)geo.setAttribute('uv',new TR.Float32BufferAttribute(Float32Array.from(readAccessor(at.TEXCOORD_0)),2));
  if(at.TEXCOORD_1!==undefined)geo.setAttribute('uv2',new TR.Float32BufferAttribute(Float32Array.from(readAccessor(at.TEXCOORD_1)),2));
  else if(at.TEXCOORD_0!==undefined&&gltf.materials?.[prim.material]?.occlusionTexture)geo.setAttribute('uv2',geo.getAttribute('uv'));
  if(at.TANGENT!==undefined)geo.setAttribute('tangent',new TR.Float32BufferAttribute(Float32Array.from(readAccessor(at.TANGENT)),4));
  let hasColor=false;
  if(at.COLOR_0!==undefined){
   const cAcc=gltf.accessors[at.COLOR_0],item=TSIZE[cAcc.type];
   let col=readAccessor(at.COLOR_0);
   if(!(col instanceof Float32Array)){
    const div=cAcc.componentType===5121?255:cAcc.componentType===5123?65535:1,f=new Float32Array(col.length);
    for(let i=0;i<col.length;i++)f[i]=col[i]/div;
    col=f
   }else col=Float32Array.from(col);
   geo.setAttribute('color',new TR.Float32BufferAttribute(col,item));hasColor=true
  }
  if(isSkinned&&at.JOINTS_0!==undefined&&at.WEIGHTS_0!==undefined){
   const jArr=Uint16Array.from(readAccessor(at.JOINTS_0));
   const wRaw=Float32Array.from(readAccessor(at.WEIGHTS_0));
   for(let i=0;i<wRaw.length;i+=4){
    const s=wRaw[i]+wRaw[i+1]+wRaw[i+2]+wRaw[i+3];
    if(s>1e-6){wRaw[i]/=s;wRaw[i+1]/=s;wRaw[i+2]/=s;wRaw[i+3]/=s}else wRaw[i]=1
   }
   geo.setAttribute('skinIndex',new TR.Uint16BufferAttribute(jArr,4));
   geo.setAttribute('skinWeight',new TR.Float32BufferAttribute(wRaw,4))
  }
  if(prim.indices!==undefined){
   const idx=readAccessor(prim.indices);
   const Copy=idx instanceof Uint32Array?Uint32Array:idx instanceof Uint16Array?Uint16Array:Uint16Array;
   geo.setIndex(new TR.BufferAttribute(Copy.from(idx),1))
  }
  if(!geo.getAttribute('normal'))geo.computeVertexNormals();
  geo.computeBoundingBox();geo.computeBoundingSphere();
  const mat=buildMat(prim.material,hasColor);
  const mesh=isSkinned?new TR.SkinnedMesh(geo,mat):new TR.Mesh(geo,mat);
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
  if(isSkinned)mesh.frustumCulled=false;
  mesh.userData.glbShared=true;return mesh
 }
 const jointSet=new Set();
 (gltf.skins||[]).forEach(sk=>(sk.joints||[]).forEach(j=>jointSet.add(j)));
 const nodeDefs=gltf.nodes||[],skinnedNodes=[];
 const nodes=nodeDefs.map((nd,i)=>{
  const name=nd.name||('glbNode_'+i),isSkinned=nd.skin!==undefined;
  let obj;
  if(nd.mesh!==undefined){
   const mDef=gltf.meshes[nd.mesh],prims=mDef.primitives||[];
   if(prims.length===1&&!jointSet.has(i)){
    obj=buildPrimMesh(prims[0],isSkinned,name);
    if(isSkinned)skinnedNodes.push({nodeIdx:i,skinIdx:nd.skin,meshes:[obj]})
   }else{
    obj=jointSet.has(i)?new TR.Bone():new TR.Group();obj.name=name;
    const list=prims.map((pr,pIdx)=>{const pm=buildPrimMesh(pr,isSkinned,name+'_p'+pIdx);obj.add(pm);return pm});
    if(isSkinned)skinnedNodes.push({nodeIdx:i,skinIdx:nd.skin,meshes:list})
   }
  }else{
   obj=jointSet.has(i)?new TR.Bone():new TR.Group();obj.name=name
  }
  if(nd.matrix){
   const mt=new TR.Matrix4().fromArray(nd.matrix);
   mt.decompose(obj.position,obj.quaternion,obj.scale)
  }else{
   if(nd.translation)obj.position.fromArray(nd.translation);
   if(nd.rotation)obj.quaternion.fromArray(nd.rotation);
   if(nd.scale)obj.scale.fromArray(nd.scale)
  }
  if(nd.extras&&typeof nd.extras==='object'){
   Object.assign(obj.userData,nd.extras);
   obj.traverse(o=>{if(o!==obj)Object.assign(o.userData,nd.extras)})
  }
  return obj
 });
 nodeDefs.forEach((nd,i)=>(nd.children||[]).forEach(ch=>nodes[i].add(nodes[ch])));
 const root=new TR.Group();root.name='GLBRoot';
 const scDef=gltf.scenes?.[gltf.scene||0];
 if(scDef)(scDef.nodes||[]).forEach(n=>root.add(nodes[n]));
 else nodes.forEach((n)=>{if(!n.parent)root.add(n)});
 root.updateMatrixWorld(true);
 for(const item of skinnedNodes){
  const skDef=gltf.skins[item.skinIdx],bones=skDef.joints.map(j=>nodes[j]);
  let inverses;
  if(skDef.inverseBindMatrices!==undefined){
   const ibm=readAccessor(skDef.inverseBindMatrices);
   inverses=bones.map((_,b)=>new TR.Matrix4().fromArray(ibm,b*16))
  }else inverses=bones.map(b=>b.matrixWorld.clone().invert());
  for(const sm of item.meshes){
   const skeleton=new TR.Skeleton(bones,inverses.map(m=>m.clone()));
   sm.bind(skeleton,sm.matrixWorld)
  }
 }
 const animations=(gltf.animations||[]).map((aDef,aIdx)=>{
  const tracks=[];
  for(const ch of (aDef.channels||[])){
   const smp=aDef.samplers[ch.sampler],tgt=ch.target;
   if(!tgt||tgt.node===undefined||!nodes[tgt.node])continue;
   const tNode=nodes[tgt.node];
   if(!tNode.name)tNode.name='glbNode_'+tgt.node;
   const times=Float32Array.from(readAccessor(smp.input));
   let vals=Float32Array.from(readAccessor(smp.output));
   const stride=tgt.path==='rotation'?4:3;
   if(smp.interpolation==='CUBICSPLINE'&&vals.length===times.length*stride*3){
    const flat=new Float32Array(times.length*stride);
    for(let k=0;k<times.length;k++)for(let c=0;c<stride;c++)flat[k*stride+c]=vals[k*stride*3+stride+c];
    vals=flat
   }
   const interp=smp.interpolation==='STEP'?TR.InterpolateDiscrete:TR.InterpolateLinear;
   if(tgt.path==='rotation')tracks.push(new TR.QuaternionKeyframeTrack(tNode.name+'.quaternion',times,vals,interp));
   else if(tgt.path==='translation')tracks.push(new TR.VectorKeyframeTrack(tNode.name+'.position',times,vals,interp));
   else if(tgt.path==='scale')tracks.push(new TR.VectorKeyframeTrack(tNode.name+'.scale',times,vals,interp))
  }
  return new TR.AnimationClip(aDef.name||('Anim_'+aIdx),-1,tracks)
 });
 const byName=new Map();
 nodes.forEach(n=>{if(n.name&&!byName.has(n.name))byName.set(n.name,n)});
 return {root,nodes,byName,animations,json:gltf}
}
function cloneSkinned(source){
 const TR=THREE,map=new Map(),srcList=[],dstList=[],clone=source.clone(true);
 (function walk(a,b){
  map.set(a,b);
  if(a.isSkinnedMesh){srcList.push(a);dstList.push(b)}
  for(let i=0;i<a.children.length;i++)walk(a.children[i],b.children[i])
 })(source,clone);
 clone.updateMatrixWorld(true);
 for(let i=0;i<srcList.length;i++){
  const sMesh=srcList[i],dMesh=dstList[i];
  const bones=sMesh.skeleton.bones.map(b=>map.get(b)||b);
  const inv=sMesh.skeleton.boneInverses.map(m=>m.clone());
  dMesh.bind(new TR.Skeleton(bones,inv),dMesh.matrixWorld);
  dMesh.frustumCulled=false
 }
 return clone
}
function cloneGLBAsset(pack,name,zeroGalleryOffset=true){
 const src=glbBank[pack]?.byName.get(name);
 if(!src)return null;
 let hasSkin=false;src.traverse(o=>{if(o.isSkinnedMesh)hasSkin=true});
 const c=hasSkin?cloneSkinned(src):src.clone(true);
 if(zeroGalleryOffset&&Math.hypot(c.position.x,c.position.y,c.position.z)>.6)c.position.set(0,0,0);
 return c
}
function findGLBChild(root,name){
 let hit=null;
 root.traverse(o=>{if(!hit&&o.name===name)hit=o});
 return hit
}
function refreshAllGLBModels(){
 glbBank.ready=!!(glbBank.weapons||glbBank.characters);
 if(typeof thumbs!=='undefined')thumbs.clear();
 if(typeof buildModels==='function'&&typeof weaponGroup!=='undefined'&&weaponGroup){
  weaponGroup.clear();
  if(typeof skillGroup!=='undefined'&&skillGroup)skillGroup.removeFromParent();
  buildModels();
  if(typeof p!=='undefined'&&p&&typeof syncFieldGun==='function')syncFieldGun(p.kit,p.primary?.fit||save.fits[p.kit])
 }
 if(typeof studio!=='undefined'&&studio?.paint)studio.paint();
 if(typeof mode!=='undefined'&&mode==='home'&&typeof $==='function'&&!$('modal')?.hidden&&$('rigScene')&&typeof bench==='function'){
  const gBtn=document.querySelector('[data-gun].on,[data-gun].sel'),mBtn=document.querySelector('[data-mount].on,[data-mount].sel'),cBtn=document.querySelector('[data-choice].on,[data-choice].sel');
  if(gBtn)bench(+gBtn.dataset.gun,mBtn?+mBtn.dataset.mount:0,cBtn?+cBtn.dataset.choice:undefined)
 }
}
function bootGLBAssets(){
 try{
  if(typeof window!=='undefined'&&window.__GLB_EMBED__){
   if(window.__GLB_EMBED__.weapons&&!glbBank.weapons)glbBank.weapons=parseGLB(b64ToArrayBuffer(window.__GLB_EMBED__.weapons));
   if(window.__GLB_EMBED__.characters&&!glbBank.characters)glbBank.characters=parseGLB(b64ToArrayBuffer(window.__GLB_EMBED__.characters));
   glbBank.ready=!!(glbBank.weapons||glbBank.characters)
  }
 }catch(e){console.warn('Embedded GLB init skipped:',e)}
 if((!glbBank.weapons||!glbBank.characters)&&typeof location!=='undefined'&&(location.protocol==='http:'||location.protocol==='https:')&&typeof fetch==='function'){
  Promise.all([
   fetch('assets/models/riptide_weapons.glb').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),
   fetch('assets/models/riptide_characters.glb').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
  ]).then(([wBuf,cBuf])=>{
   let changed=false;
   if(wBuf){try{glbBank.weapons=parseGLB(wBuf);changed=true}catch(e){console.warn('weapons.glb parse:',e)}}
   if(cBuf){try{glbBank.characters=parseGLB(cBuf);changed=true}catch(e){console.warn('characters.glb parse:',e)}}
   if(changed)refreshAllGLBModels()
  })
 }
}
bootGLBAssets();
window.importCustomGLB=async function(input,target=null,slotArg=null,choiceArg=null){
 try{
  const TR=THREE;
  const buf=input instanceof ArrayBuffer?input:ArrayBuffer.isView(input)?input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength):typeof input?.arrayBuffer==='function'?await input.arrayBuffer():null;
  if(!buf)throw Error('未读取到有效的 GLB 二进制数据');
  const parsed=parseGLB(buf);
  let gunIdx=typeof save!=='undefined'?save.kit:0,slotIdx=slotArg,choiceIdx=choiceArg,asPart=false;
  if(typeof target==='number')gunIdx=target;
  else if(typeof target==='string'){
   const low=target.toLowerCase();
   if(low.startsWith('part')){const m=low.match(/(\d+)_(\d+)/);if(m){slotIdx=+m[1];choiceIdx=+m[2];asPart=true}}
   else if(low.startsWith('weapon_')||low.startsWith('gun')){const m=low.match(/(\d+)/);if(m)gunIdx=+m[1]}
  }else if(target&&typeof target==='object'){
   gunIdx=target.gun??target.gunIdx??target.i??gunIdx;
   slotIdx=target.slot??target.slotIdx??target.s??slotIdx;
   choiceIdx=target.choice??target.v??choiceIdx;
   const nm=String(target.name||'');
   if(target.type==='part'||target.asPart||/^(part_|optic|scope|sight|muzzle|silencer|suppressor|grip|mag|drum|stock)/i.test(nm))asPart=true
  }
  const model=parsed.root;model.updateMatrixWorld(true);
  const box=new TR.Box3().setFromObject(model),sz=box.getSize(new TR.Vector3()),ctr=box.getCenter(new TR.Vector3());
  const maxDim=Math.max(sz.x,sz.y,sz.z)||1,goal=asPart?.19:[.68,.5,.84,.23][gunIdx]||.68;
  const holder=new TR.Group(),norm=new TR.Group();
  model.position.sub(ctr);norm.add(model);
  if(maxDim>goal*1.85||maxDim<goal*.32)norm.scale.setScalar(goal/maxDim);
  holder.add(norm);
  if(asPart&&Number.isInteger(slotIdx)){
   const ch=Number.isInteger(choiceIdx)&&choiceIdx>0?choiceIdx:(typeof save!=='undefined'?save.fits[gunIdx]?.[slotIdx]||1:1);
   glbBank.customParts[slotIdx+'_'+ch]=holder;
   if(typeof thumbs!=='undefined')thumbs.delete('mount'+slotIdx+'_'+ch)
  }else{
   glbBank.customGuns[gunIdx]=holder
  }
  refreshAllGLBModels();
  if(typeof previewGun==='function'&&typeof $==='function'&&$('rigScene'))previewGun(gunIdx,save.fits[gunIdx]);
  if(typeof toast==='function')toast('✓ 已载入自定义 PBR GLB 模型');
  return holder
 }catch(err){
  console.error(err);
  if(typeof toast==='function')toast('GLB 解析失败：'+(err.message||'格式无效'));
  return null
 }
};
window.pickCustomGLB=function(gunIdx=typeof save!=='undefined'?save.kit:0,slotIdx=null,choiceIdx=null){
 const inp=document.createElement('input');
 inp.type='file';inp.accept='.glb,.gltf,model/gltf-binary';
 inp.onchange=async()=>{if(inp.files?.[0])await window.importCustomGLB(inp.files[0],{gun:gunIdx,slot:slotIdx,choice:choiceIdx})};
 inp.click()
};
