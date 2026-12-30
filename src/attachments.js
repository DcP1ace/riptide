// All five components use the same meshes in the viewer, store and field.
function partMesh(s,v,idx=0){
 if(s===2&&!v)return new T.Group();
 if(typeof glbBank!=='undefined'){
  const custom=glbBank.customParts?.[s+'_'+v];
  if(custom)return custom.clone(true);
  const glbPart=typeof cloneGLBAsset==='function'?cloneGLBAsset('weapons','Part_'+s+'_'+v):null;
  if(glbPart)return glbPart
 }
 const g=new T.Group(),ink=0x1c252c,metal=0x45515a,steel=0x849297,bronze=0xa58555,hot=0xff883d;
 const paint=[metal,0x60747b,0x87816b,0x414c52][v];
 const box=(...a)=>cube(g,...a);
 const barrel=(color,z,d,len,y=0)=>rod(g,color,0,y,z,d,len,d,Math.PI/2);
 const pin=(color,y,z,d,w)=>rod(g,color,0,y,z,d,w,d,0,0,Math.PI/2);
 const ring=(z,r,w,c)=>{let m=new T.Mesh(new T.TorusGeometry(r,w,8,48),mat(c));m.position.z=z;g.add(m)};
 const edge=(y,z,w,h,d)=>box(steel,0,y,z,w,h,d);
 if(s===0){
 const r=v===1?.047:v===3?.065:v===2?.055:idx===2?.057:.048;
 const length=[.1,.046,.133,.235][v];
 box(ink,0,-.067,0,.094,.019,.134);box(paint,0,-.054,0,.073,.019,.115);
 for(let z of [-.045,.045])pin(steel,-.065,z,.012,.104);
 if(v===1){
 for(let side of [-1,1])box(ink,side*.052,0,0,.012,.106,.045);
 box(metal,0,.05,0,.115,.013,.045);box(hot,0,.058,0,.023,.005,.02);
 box(ink,0,-.045,.028,.085,.016,.055)
 }else{
 for(let j=0;j<=Math.ceil(length/.014);j++)ring(length*(j/Math.ceil(length/.014)-.5),r,.009,j%3?ink:paint);
 for(let z of [-length/2,length/2]){ring(z,r,.012,metal);ring(z+.002,r-.007,.004,0x0f1b20)}
 ring(length/2-.016,r+.007,.004,v===3?bronze:steel);
 if(v===3){ring(-.14,r+.006,.012,ink);ring(-.157,r+.01,.012,paint);ring(-.17,r+.01,.01,ink)}
 rod(g,ink,0,r+.014,0,.048,.028,.048);rod(g,paint,0,r+.029,0,.052,.008,.052);
 for(let side of [-1,1]){
 rod(g,paint,side*(r+.016),0,0,.052,.031,.052,0,0,Math.PI/2);
 rod(g,ink,side*(r+.031),0,0,.043,.007,.043,0,0,Math.PI/2);
 box(hot,side*(r+.036),0,0,.005,.005,.024)
 }
 }
 }else if(s===1){
 const len=[.125,.134,.151,.285][v],d=[.05,.057,.064,.08][v];
 barrel(paint,-len/2,d,len);barrel(ink,-.015,d+.01,.03);barrel(ink,-len,d+.002,.012);
 barrel(0x090d11,-len-.007,d*.62,.004);
 for(let j=0;j<5;j++)barrel(v===3?metal:ink,-len*(.26+j*.14),d+.004,.008);
 if(v===2)for(let j=0;j<3;j++)box(ink,0,.004,-.054-j*.034,d+.003,.027,.014);
 if(v===1)for(let j of [-1,1])box(ink,j*.023,0,-.11,.013,.017,.05);
 if(v===3){barrel(bronze,-.041,d+.003,.009);barrel(ink,-len+.023,d+.002,.026)}
 }else if(s===2){
 if(!v)return g;
 box(ink,0,0,0,.085,.028,.125);pin(steel,0,.035,.012,.089);
 if(v===2){
 rod(g,paint,0,-.09,0,.061,.16,.066);for(let j=0;j<6;j++)rod(g,ink,0,-.055-j*.016,0,.068,.008,.068);
 rod(g,metal,0,-.168,0,.074,.021,.074)
 }else{
 box(paint,0,-.051,.013,.052,.128,.046,-.64);
 if(v===3)box(metal,0,-.051,-.054,.052,.13,.029,.64);
 for(let j=0;j<4;j++)box(ink,0,-.03-j*.017,-.008+j*.013,.056,.006,.051,-.64);
 box(ink,0,-.103,.049,.064,.021,.05)
 }
 }else if(s===3){
 const len=[.2,.158,.242,.106][v];
 box(paint,0,-len/2,0,.079,len,.099);box(ink,0,-len,0,.084,.02,.105);
 for(let j of [-1,1])for(let z of [-.029,0,.029])box(ink,j*.04,-len*.52,z,.003,len*.7,.009);
 if(v===1){box(hot,0,-len+.02,0,.081,.011,.103);box(ink,0,-len-.024,0,.055,.027,.053)}
 if(v===2){edge(-.22,0,.082,.009,.101);box(ink,0,-.177,0,.084,.016,.102)}
 if(v===3){
 pin(ink,-.147,0,.177,.148);pin(paint,-.147,0,.152,.157);pin(ink,-.147,0,.108,.163);pin(steel,-.147,0,.036,.168);
 for(let j=0;j<8;j++)pin(steel,-.147+.065*Math.sin(j*.785),.065*Math.cos(j*.785),.008,.162)
 }
 g.rotation.x=.16
 }else{
 const len=[.23,.177,.24,.265][v];
 barrel(ink,len*.48,.063,len);box(paint,0,.019,len*.61,.079,.052,len*.78);
 box(ink,0,-.034,len,.087,.177,.031,-.07);
 box(paint,0,-.048,len-.018,.075,.137,.024);
 box(metal,0,-.051,len*.57,.048,.026,len*.86,.51);
 if(v!==1)box(paint,0,-.027,len*.73,.072,.083,len*.5);
 if(v===2||v===3){box(ink,0,.046,len*.64,.086,.028,.139);edge(.058,len*.6,.086,.005,.116)}
 if(v===3)box(0x5c6257,0,-.048,.18,.083,.082,.13);
 for(let j=0;j<5;j++)box(ink,0,.02,len-.05-j*.018,.081,.02,.008);
 pin(steel,-.029,len-.034,.013,.09);box(v===1?hot:ink,0,-.01,.044,.089,.058,.012)
 }
 return g
}
function fitMeshes(g,idx,fit,len){
 const mounts=[[0,.15,-.1],[0,.006,-.34-len],[0,-.058,-.24-len*.57],[0,-.052,-.158],[0,0,.092]];
 for(let s=0;s<5;s++){let part=partMesh(s,fit[s],idx);part.position.set(...mounts[s]);g.add(part)}
 for(let side of [-1,1]){
 const face=(c,y,z,h,d)=>cube(g,c,.053*side,y,z,.007,h,d);
 face(0x121a20,.01,-.109,.037,.178);face(0x52616a,.009,-.091,.025,.124);
 face(0x121a20,.009,-.077,.016,.08);face(0x9b7744,.009,-.121,.015,.01);
 for(let j=0;j<5;j++)face(0x17222a,-.032,-.063-j*.013,.022,.006);
 for(let j=0;j<3;j++)face(0xeda457,.018,-.192+j*.009,.018,.005);
 for(let j=0;j<len/.04-1;j++)face(0x657078,.034,-.266-j*.04,.009,.029)
 }
 cube(g,0x222930,0,-.048,-.189,.094,.057,.125);
 cube(g,0x303942,0,-.105,-.07,.032,.012,.115);
 cube(g,0x303942,0,-.077,-.062,.012,.048,.012,-.27);
 cube(g,0x171b1e,0,-.19,.026,.083,.025,.108,-.27);
 for(let j=0;j<5;j++)cube(g,0x353c3e,0,-.102-j*.016,.005+j*.004,.079,.006,.098,-.27);
 for(let z of [-.132,.029])rod(g,0x939fa1,0,-.024,z,.011,.119,.011,0,0,Math.PI/2)
}
function mountGLBSockets(root,wpn,idx,fit){
 const fallback=[[0,.09,-.08],[0,.025,-.4],[0,-.032,-.24],[0,-.048,-.1],[0,.02,.13]];
 let opticNode=null,muzzleNode=null;
 for(let s=0;s<5;s++){
  if(s===2&&!fit[s])continue;
  const part=partMesh(s,fit[s],idx);
  const sock=typeof findGLBChild==='function'?findGLBChild(wpn,'Socket_'+s):null;
  if(sock){sock.add(part)}
  else{part.position.set(...fallback[s]);wpn.add(part)}
  if(s===0)opticNode=part;
  if(s===1)muzzleNode=part
 }
 root.updateMatrixWorld(true);
 const inv=root.matrixWorld.clone().invert();
 let sightX=0,sightY=.134,opticZ=-.08,reticle3D=null;
 if(opticNode){
  reticle3D=typeof findGLBChild==='function'?findGLBChild(opticNode,'Reticle_3D'):null;
  if(!reticle3D)opticNode.traverse(o=>{if(!reticle3D&&/reticle_3d/i.test(o.name||''))reticle3D=o});
  opticNode.traverse(o=>{
   if(!o.isMesh)return;
   const mName=o.material?.name||'';
   if(/optic_glass/i.test(mName)){o.material.depthWrite=false;o.renderOrder=10}
   if(o===reticle3D||/reticle/i.test(mName)){o.material.depthWrite=false;o.renderOrder=12}
  });
  if(reticle3D)reticle3D.userData.homePos=reticle3D.position.clone();
  let aimPrim=reticle3D;
  if(!aimPrim)opticNode.traverse(o=>{
   if(o.isMesh&&/reticle|tritium|optic_glass/i.test((o.name||'')+' '+(o.material?.name||''))&&(!aimPrim||/reticle|tritium/i.test((o.name||'')+' '+(o.material?.name||''))))aimPrim=o
  });
  const targetObj=aimPrim||opticNode,ob=new T.Box3().setFromObject(targetObj);
  if(!ob.isEmpty()){
   ob.applyMatrix4(inv);
   sightX=(ob.min.x+ob.max.x)*.5;
   sightY=aimPrim?(ob.min.y+ob.max.y)*.5:ob.min.y+(ob.max.y-ob.min.y)*(fit[0]===1?.54:.6);
   opticZ=(ob.min.z+ob.max.z)*.5
  }
 }
 let flashPos=new V(0,.02,-.56);
 const fSock=typeof findGLBChild==='function'?findGLBChild(wpn,'Socket_Flash'):null;
 if(fSock){fSock.getWorldPosition(flashPos);flashPos.applyMatrix4(inv)}
 if(muzzleNode){
  const mb=new T.Box3().setFromObject(muzzleNode);
  if(!mb.isEmpty()){mb.applyMatrix4(inv);flashPos.z=Math.min(flashPos.z,mb.min.z-.06)}
 }
 return {sightX,sightY,opticZ,flashPos,reticle3D,has3DReticle:!!reticle3D}
}
function disposeGun(g){
 g.removeFromParent();g.traverse(o=>{if(o.userData.merged){o.geometry.dispose();o.material.dispose()}})
}
function syncFieldGun(idx,fit=save.fits[idx]){
 if(models[idx].userData.fitted===fit.join())return;
 disposeGun(models[idx]);models[idx]=gunModel(idx,fit);weaponGroup.add(models[idx])
}
