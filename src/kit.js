// Extra rigid gear in bind space. Share the merged geometry across patrols.
const kitCache=new Map();
// Select just the body triangles when the close-range gun is on the hand socket.
const bodyOnly=new WeakMap();
function applyRigLod(obj,lod){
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
  const parts={},part=name=>parts[name]=new T.Group(),head=part('Head'),vest=part('Chest'),hip=part('Hips');
  const cloth=[0x635940,0x334250,0x522c2a][tier],edge=[0x9c885f,0x586572,0x8a6250][tier],trim=0x181e21,steel=0x454d4e,band=[0xe18a42,0xa73222,0xb58146][tier];
  // Neck gaiter, respirator, ribbed filter grille and comms set.
  for(let i=0;i<4;i++)ball(vest,i%2?0x343833:0x46483d,0,1.446+i*.016,-.014,.354-i*.023,.096,.3-i*.012,0,0,.06*Math.sin(i));
  ball(head,trim,0,1.571,-.085,.209,.174,.165);
  for(let j=0;j<5;j++)cube(head,steel,0,1.534+j*.014,-.168,.066+j*.006,.005,.009,-.11);
  for(let i of [-1,1]){
   rod(head,trim,i*.075,1.56,-.136,.069,.047,.069,Math.PI/2,-i*.42);
   rod(head,steel,i*.083,1.56,-.158,.052,.012,.052,Math.PI/2,-i*.42);
   rod(head,trim,i*.086,1.56,-.164,.039,.01,.039,Math.PI/2,-i*.42);
   ball(head,trim,i*.114,1.64,.004,.075,.167,.136);
   ball(head,cloth,i*.133,1.64,.004,.061,.136,.111);
   strut(head,steel,i*.142,1.666,.034,i*.121,1.769,-.006,.015);
   cube(head,trim,i*.128,1.734,.001,.02,.041,.158);
   for(let j=-2;j<=2;j++)cube(head,edge,i*.14,1.738,j*.026,.009,.016,.009);
   if(tier===0){
    ball(head,trim,i*.054,1.671,-.115,.138,.084,.082,0,i*.28,i*.1);
    const lens=ball(head,new T.MeshStandardMaterial({color:0xc87127,metalness:.78,roughness:.14,envMapIntensity:.72}),i*.053,1.672,-.138,.119,.064,.076,0,i*.29,i*.09);
    lens.name='AmberLens'
   }
  }
  cube(head,trim,0,1.766,-.15,.08,.078,.027,.18);cube(head,steel,0,1.774,-.162,.048,.042,.025,.18);
  for(let i of [-1,1])strut(head,trim,i*.031,1.758,-.165,i*.118,1.729,-.065,.012);
  // Radio lead and shoulder webbing.
  for(let i of [-1,1]){
   strut(vest,cloth,i*.133,1.436,.026,i*.125,1.359,-.156,.063);
   strut(vest,trim,i*.133,1.449,.03,i*.125,1.375,-.161,.031);
   cube(vest,steel,i*.128,1.382,-.154,.075,.048,.042,.31);
   cube(vest,trim,i*.128,1.382,-.178,.044,.022,.013,.31);
   for(let n=0;n<5;n++)cube(vest,cloth,i*.128,1.127+.044*n,.237,.045,.023,.043);
   cube(vest,cloth,i*.112,1.233,.269,.043,.325,.045);
   cube(vest,trim,i*.112,1.238,.291,.051,.06,.024);
   cube(hip,cloth,i*.181,.87,-.061,.095,.157,.122,0,-i*.23);
   cube(hip,edge,i*.181,.928,-.076,.108,.055,.131,0,-i*.23);
   cube(hip,trim,i*.181,.892,-.142,.023,.086,.018);
   const leg=part('UpperLeg_'+(i>0?'R':'L'));
   for(let j=0;j<2;j++)rod(leg,trim,i*.116,.625+j*.136,0,.186,.034,.207);
   cube(leg,cloth,i*.195,.698,.006,.098,.181,.146);
   cube(leg,edge,i*.213,.755,.006,.086,.064,.151);
  }
  for(let j=0;j<6;j++){
   cube(vest,j%2?cloth:edge,0,1.097+j*.049,.26,.22,.028,.025);
   cube(vest,cloth,0,1.098+j*.046,-.173,.311,.026,.024)
  }
  for(let i=-1;i<=1;i++){
   let x=i*.094;
   cube(vest,trim,x,1.167,-.205,.079,.172,.064);
   cube(vest,cloth,x,1.136,-.212,.091,.143,.078);
   cube(vest,edge,x,1.201,-.216,.089,.026,.086);
   cube(vest,trim,x,1.162,-.256,.024,.11,.013);
   cube(vest,steel,x,1.157,-.266,.036,.026,.012)
  }
  cube(vest,trim,.091,1.333,-.196,.078,.113,.05);
  for(let i=0;i<4;i++)cube(vest,steel,.092,1.312+i*.014,-.224,.053,.006,.01);
  cube(vest,band,.092,1.374,-.223,.046,.008,.006);
  strut(vest,trim,.11,1.354,-.17,.18,1.608,.057,.009);
  strut(vest,trim,.18,1.608,.057,.17,1.763,.115,.006);
  for(const side of [-1,1]){
   const mark=tex(256,64,c=>{
    c.fillStyle='#161d20';c.fillRect(0,0,256,64);c.fillStyle=['#e2c48b','#fe8764','#ffbe62'][tier];c.font='bold 49px monospace';c.fillText(['PORT  07','VOLT  04','WARDEN'][tier],12,50)
   });
   const o=new T.Mesh(flat,new T.MeshLambertMaterial({map:mark}));o.position.set(side>0?0:-.04,1.323,side>0?.287:-.194);
   o.rotation.y=side>0?0:Math.PI;o.scale.set(.162,.046,1);vest.add(o)
  }
  uniformKit(parts,part,tier,cloth,trim,edge,band);
  for(const g of Object.values(parts)){
   if(g===parts.Weapon_Bone)continue;
   batch(g,true);
   g.traverse(o=>{if(o.userData.merged)o.material.onBeforeCompile=sh=>weatherShader(sh,`
    vec2 p=(yardPos.xy+yardPos.z*vec2(.76,.54))*4.5;
    float dye=texture2D(erosion,p).r*.69+texture2D(erosion,p*2.8).r*.31;
    outgoingLight*=.72+.19*smoothstep(.23,.31,dye)+.24*smoothstep(.5,.53,dye)+.2*smoothstep(.61,.65,dye);
   `)})
  }
  kitCache.set(tier,parts)
 }
 mesh.updateMatrixWorld(true);
 for(let [name,src] of Object.entries(kitCache.get(tier))){
  const bone=mesh.getObjectByName(name);if(!bone)continue;
  const kit=src.clone();kit.name='FieldKit';kit.applyMatrix4(bone.matrixWorld.clone().invert());bone.add(kit)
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
  receiverMarks.set(index,new T.MeshLambertMaterial({map:plate}))
 }
 const a=new T.Mesh(flat,receiverMarks.get(index));a.position.set(-.033,-.02,-.121);a.rotation.y=-Math.PI*.5;a.scale.set(.066,.016,1);g.add(a)
}
