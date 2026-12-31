// Optional procedural cloth ring helper & complementary tactical optical halos + close-range socketed FieldRifle.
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
function uniformKit(parts,part,tier){
 const {Head:head,Chest:vest}=parts;
 // Tier 0 (港区守卫 — Shadow Company Assault): subtle rear helmet Hel-Star IR strobe micro-glow
 if(tier===0){
  const ir=new T.Sprite(new T.SpriteMaterial({color:0xff9a3c,map:haloTex,transparent:true,opacity:.42,blending:T.AdditiveBlending,depthWrite:false}));
  ir.position.set(0,1.8,.078);ir.scale.setScalar(.085);head.add(ir)
 }
 // Tier 1 (中控精锐 — Tier-1 Night-Ops Ghost): 4 additive cyan-emerald phosphor halos aligned to GPNVG-18 quad objective lenses
 if(tier===1){
  const quad=[[-.084,1.684,-.212],[-.033,1.684,-.224],[.033,1.684,-.224],[.084,1.684,-.212]];
  for(const [qx,qy,qz] of quad){
   const led=new T.Sprite(new T.SpriteMaterial({color:0x28ffc2,map:haloTex,transparent:true,opacity:.58,blending:T.AdditiveBlending,depthWrite:false}));
   led.position.set(qx*.953,qy-.035,qz*.96-.013);led.scale.setScalar(.135);head.add(led)
  }
 }
 // Tier 2 (重装首领 — COD EOD Juggernaut Warden): narrow armored visor-slit amber-crimson bloom + rear transponder beacon halo
 if(tier===2){
  for(const sx of [-.048,0,.048]){
   const vs=new T.Sprite(new T.SpriteMaterial({color:0xff3b1f,map:haloTex,transparent:true,opacity:.46,blending:T.AdditiveBlending,depthWrite:false}));
   vs.position.set(sx,1.667,-.188);vs.scale.set(.12,.065,1);head.add(vs)
  }
  const mast=new T.Sprite(new T.SpriteMaterial({color:0xff2e1a,map:haloTex,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false}));
  mast.position.set(-.125,1.845,.245);mast.scale.setScalar(.13);vest.add(mast)
 }
 // Close-range LOD 2 socketed PBR rifle on Weapon_Bone (exact bind coordinates preserved for sprint.js IK & clearance)
 const rifle=gunModel(tier===0?0:tier===1?1:2,[tier===2?2:1,tier===1?3:2,0,tier===2?3:0,1],true);
 rifle.userData={};rifle.position.set(.1,1.214,-.304);rifle.scale.setScalar(.95);rifle.name='FieldRifle';
 part('Weapon_Bone').add(rifle)
}
