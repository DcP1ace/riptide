// Build tapered clothing panels and seams using rings along each bone.
function fabric(g,color,x,y,z,rings,rx=0,rz=0){
 const pos=[],uv=[],ix=[],N=18;
 rings.forEach(([dy,w,d,shift=0],j)=>{
  for(let i=0;i<=N;i++){
   const a=i/N*Math.PI*2,u=Math.cos(a),v=Math.sin(a),wrinkle=1+.04*Math.sin(6*a+j)*Math.sin(3*a+.3*j);
   pos.push(u*w*wrinkle,dy+Math.sin(a*2+.8*j)*.0055,v*d*wrinkle+shift);uv.push(i/N,dy*2.5);
   const p=i+j*(N+1),q=p+N+1;
   if(i<N&&j<rings.length-1)ix.push(p,q,p+1,q,q+1,p+1)
  }
 });
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
 const o=new T.Mesh(geo,mat(color));o.position.set(x,y,z);o.rotation.set(rx,0,rz);g.add(o)
}
function uniformKit(parts,part,tier,cloth,trim,edge,band){
 const ink=[0x42493b,0x29373f,0x313035][tier],web=[0x535745,0x404d55,0x4e3a39][tier];
 const {Chest:vest,Head:head,Hips:hip}=parts;
 ball(head,0x1e272a,0,1.616,-.008,.235,.353,.278);
 fabric(hip,ink,0,.91,0,[[-.075,.17,.122],[-.04,.191,.146],[.07,.188,.153],[.135,.19,.144],[.18,.185,.133]]);
 fabric(hip,trim,0,.92,0,[[-.042,.195,.159],[.032,.199,.164]]);
 cube(hip,web,0,.921,-.168,.102,.069,.026);
 cube(hip,trim,0,.921,-.182,.067,.036,.012);
 if(tier===1){
  for(let i=0;i<4;i++){
   const x=(i-1.5)*.061,z=-.233+Math.abs(x)*.12;
   rod(head,trim,x,1.676,z+.038,.063,.103,.063,Math.PI/2);
   rod(head,0x465158,x,1.676,z-.012,.061,.014,.061,Math.PI/2);
   rod(head,bmat(0x51ffb7),x,1.676,z-.021,.043,.009,.043,Math.PI/2);
   const led=new T.Sprite(new T.SpriteMaterial({color:0x1bffa9,map:haloTex,transparent:true,opacity:.67,blending:T.AdditiveBlending,depthWrite:false}));
   led.position.set(x,1.676,z-.034);led.scale.setScalar(.19);head.add(led)
  }
 }
 // A fitted helmet shell replaces the exposed dome at the brow.
 fabric(head,ink,0,1.733,0,[[-.024,.14,.157],[-.011,.15,.164],[.008,.149,.169],[.053,.142,.16],[.098,.11,.124],[.126,.067,.08],[.138,.003,.003]]);
 fabric(head,trim,0,1.73,0,[[-.022,.142,.16],[-.014,.151,.17],[.002,.152,.171]]);
 cube(head,trim,0,1.843,.005,.051,.046,.15);
 cube(head,edge,0,1.864,0,.033,.009,.082);
 if(!tier){
  ball(head,trim,0,1.668,-.113,.238,.104,.111);
  cube(head,trim,0,1.672,-.165,.02,.065,.014)
 }
 for(let i of [-1,1]){
  const suffix=i>0?'R':'L',x=.122*i;
  const leg=parts['UpperLeg_'+suffix],shin=part('LowerLeg_'+suffix),foot=part('Foot_'+suffix);
  fabric(leg,ink,x,.5,-.023,[[0,.074,.085],[.036,.085,.094],[.059,.082,.091],[.071,.093,.105],[.084,.084,.098],[.15,.103,.109],[.181,.097,.114],[.252,.106,.12],[.34,.116,.122],[.41,.108,.116]],.052);
  fabric(shin,ink,x,.1,.015,[[.026,.065,.078],[.09,.078,.08],[.12,.07,.072],[.133,.083,.086],[.148,.076,.075],[.17,.09,.084],[.192,.082,.081],[.254,.095,.092],[.302,.091,.09],[.325,.097,.094],[.35,.085,.086],[.405,.079,.08]],-.10);
  for(let y of [.428,.553])rod(shin,trim,x,y,-.023,.188,.028,.209);
  ball(shin,trim,x,.491,-.098,.15,.218,.112);
  ball(shin,web,x,.487,-.124,.122,.164,.079);
  for(let j=-1;j<=1;j++)cube(shin,trim,x,.49+j*.029,-.161,.082,.008,.008);
  ball(foot,trim,x,.079,-.059,.163,.137,.296);
  cube(foot,0x161a1c,x,.029,-.056,.152,.049,.282);
  rod(foot,trim,x,.146,.006,.159,.139,.161);
  for(let j=0;j<5;j++){
   cube(foot,web,x,.112+j*.018,-.122+j*.014,.102,.012,.023,-.29,0,j%2?.09:-.09);
   cube(foot,0x343534,x,.026,-.163+j*.052,.16,.019,.021)
  }
  const upper=part('UpperArm_'+suffix),elbow=part('LowerArm_'+suffix),hand=part('Hand_'+suffix);
  const ez=i>0?-.06:-.17,ey=i>0?1.13:1.14,ex=i>0?.245:-.215;
  ball(upper,ink,i*.213,1.336,-.011,.197,.224,.207);
  fabric(upper,ink,ex,ey,ez,[[-.026,.062,.063],[.03,.079,.077],[.057,.068,.071],[.085,.084,.088],[.12,.078,.085],[.165,.091,.096],[.22,.092,.092],[.258,.079,.082]],i>0?.28:.63,i>0?.15:-.03);
  ball(upper,web,i*.252,1.337,-.014,.163,.211,.213);
  cube(upper,trim,i*.33,1.335,-.03,.022,.094,.128,0,0,i*.18);
  for(let j=-1;j<=1;j++)cube(upper,band,i*.344,1.333+j*.019,-.03,.008,.011,.09,0,0,i*.18);
  ball(elbow,ink,ex,ey,ez,.157,.158,.159);
  ball(elbow,trim,ex+i*.03,ey-.021,ez+.02,.143,.133,.148);
  const start=new V(ex,ey,ez),end=i>0?new V(.115,1.16,-.28):new V(.035,1.185,-.50),dd=end.clone().sub(start),len=dd.length();
  const arm=group(elbow,ex,ey,ez);arm.quaternion.setFromUnitVectors(new V(0,1,0),dd.normalize());
  fabric(arm,ink,0,0,0,[[.01,.07,.072],[len*.25,.076,.074],[len*.47,.068,.069],[len*.61,.074,.069],[len*.67,.062,.062],[len*.75,.068,.062],[len*.86,.056,.06],[len,.043,.047]]);
  rod(arm,trim,0,len-.026,0,.122,.047,.121);
  ball(hand,trim,i>0?.106:.057,1.17,i>0?-.321:-.53,.121,.125,.133);
  for(let j=0;j<4;j++)ball(hand,web,i>0?.082:.043,1.146+j*.019,i>0?-.36:-.564,.085,.026,.064);
  for(let j=0;j<4;j++)cube(hip,trim,i*(.042+j*.045),.95,-.126+j*.009,.034,.067,.046)
 }
 // Replace a distant silhouette with the same socketed carbine on close inspection.
 let rifle=gunModel(tier===0?0:tier===1?1:2,[tier===2?2:1,tier===1?3:2,0,tier===2?3:0,1],true);
 rifle.userData={};rifle.position.set(.1,1.214,-.304);rifle.scale.setScalar(.95);rifle.name='FieldRifle';
 part('Weapon_Bone').add(rifle)
}
