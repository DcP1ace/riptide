// Vertical circulation. The same footprint drives the stairwell, player support and railings.
const secondFloors={1:'调度室',2:'留观病房',3:'监听室',5:'证物室'};
const stair={a:-1.51,half:.76,start:2.42,end:-2.58};
function stairRoom(a){
 return raidRooms.find(r=>r.deck&&Math.abs(a.x-r.x)<5.28&&Math.abs(a.z-r.z)<4.39)
}
function floorBounds(x,z,w,d,lo,h){
 return {x,z,w,d,l:x-w/2,r:x+w/2,t:z-d/2,b:z+d/2,lo,h}
}
function walkSurface(a){
 const r=stairRoom(a);
 if(!r)return 0;
 const z=a.z-r.z,offset=Math.abs(a.x-r.sx);
 if(offset<stair.half&&z>=stair.end&&z<=stair.start)
  return r.deck*(stair.start-z)/(stair.start-stair.end);
 return a.floor>=r.deck-.75?r.deck:0
}
function followFloor(){
 const y=walkSurface(p);
 p.y=y+Math.max(0,p.y-(p.floor||0));p.floor=y
}
function buildDeck(r,{B,sign,H,dark,edge,base,trim,tint,ink,X}){
 const {id,x,z}=r,D=r.deck=H+.24;
 const {a,half,start,end}=stair;
 r.sx=X(a);r.deckWalls=[];r.deckTrace=[];r.steps=[];
 const solid=(u,v,w,d,low,h)=>floorBounds(X(u),z+v,w,d,low,low+h);
 const top=(u,v,w,d,h,c=base,low=0)=>{
  const skin=clad(B(c,u,D+low+h/2,v,w,h,d),id===2?4:id===1||id===3?2:1);
  const q=solid(u,v,w,d,D+low,h);
  r.deckTrace.push(q);if(low<1.9)r.deckWalls.push(q);return skin
 };
 // Four slabs leave a full head-height opening over the risers.
 const slab=(l,right,t,b)=>{
  const u=(l+right)/2,v=(t+b)/2;
  B(0x4b5960,u,H+.12,v,right-l,.24,b-t);
  r.deckTrace.push(solid(u,v,right-l,b-t,H,.24))
 };
 slab(-5.47,a-half,-4.59,4.59);slab(a+half,5.47,-4.59,4.59);
 slab(a-half,a+half,-4.59,end);slab(a-half,a+half,start,4.59);
 // AI stays on the ground. For players only the front of the flight is open.
 const flight=solid(a,(start+end)/2,half*2,start-end,0,D);
 flight.flight=true;solids.push(flight);
 const stop=solid(a,end,half*2,.06,0,D);stop.stairStop=true;solids.push(stop);
 const count=21,dz=(start-end)/count;
 for(let i=0;i<count;i++){
  const h=(i+1)*D/count,v=start-(i+.5)*dz;
  B(i%2?0x52646a:0x607278,a,h/2,v,half*2,h,dz);
  B(i%4===0?tint:trim,a,h-.018,v+dz*.5,.015+half*2,.038,.046);
  r.steps.push(solid(a,v,half*2,dz,0,h))
 }
 for(const s of [-1,1]){
  const u=a+s*half;
  const rail=solid(u,(start+end)/2,.079,start-end,0,D+1.06);
  rail.rail=true;solids.push(rail);r.deckWalls.push(rail);
  B(dark,u,D/2,(start+end)/2,.064,D,start-end);
  for(let j=0;j<=5;j++)B(edge,u,D+.54,end+j,.078,1.08,.078);
  for(const h of [.45,1.06])B(h>1?tint:edge,u,D+h,(start+end)/2,.085,.081,start-end);
  B(tint,u,D/2+.87,(start+end)/2,.085,.077,Math.hypot(D,start-end),Math.atan2(D,start-end))
 }
 top(a,start,half*2,.09,1.03,dark);
 r.deckWalls.at(-1).stairLip=true;
 B(tint,a,D+1.04,start,half*2,.08,.13);
 sign(a,D+.58,start+.059,1.42,.43,'↑  2F',ink,r.type.tint);
 sign(a,D+.59,start-.059,1.42,.43,'1F  ↓',ink,r.type.tint,Math.PI);
 for(let j=0;j<3;j++)for(const s of [-1,1])B(tint,a+s*.136,.046,3.55-.32*j,.339,.015,.068,0,-s*.51);
 // Window bays have a solid sill, open middle and concrete lintel.
 top(0,-4.32,10.62,.24,3.29);
 top(0,4.32,10.62,.24,.99);top(0,4.32,10.62,.24,1.02,base,2.27);
 for(let k=-3;k<=3;k++){
  top(k*1.61,4.32,k%3===0?.94:.123,.256,1.28,edge,.99)
 }
 for(const s of [-1,1]){
  top(s*5.18,0,.24,8.64,1.08);top(s*5.18,0,.24,8.64,.9,base,2.39);
  for(let k of [-3.42,0,3.42])top(s*5.18,k,.24,k?1.65:.35,1.31,base,1.08);
  B(tint,5.33*s,D+2.85,0,.1,.18,8.82);
  B(edge,s*5.18,D+1,0,.45,.11,8.61);
  for(let k of [-1,1])B(dark,s*5.17,D+1.61,k*4.32,.36,3.31,.33)
 }
 top(0,0,11.07,9.34,.24,dark,3.29);
 B(tint,0,D+3.4,4.69,11.09,.12,.084);
 B(dark,0,D+2.73,4.47,5.34,.75,.13);
 sign(0,D+2.73,4.55,5.1,.64,'2F   /   '+secondFloors[id],ink,r.type.tint);
 for(const u of [-3.48,0,3.48])for(const v of [-2,2]){
  B(edge,u,D+3.21,v,.35,.156,2.56);
  B(bmat(id===2?0xdffffa:0xffefcc),u,D+3.11,v,.24,.05,2.31)
 }
 for(let j=0;j<12;j++)B(edge,2.15,D+.007,-3.9+j*.69,5.64,.012,.022);
 // Upper rooms share a safe landing and clear line to the search desk.
 const pale=0xd0d5c7;
 const desk=top(2.98,-3.64,3.61,1.02,.82,edge);
 r.office=scenery('OfficeTop',X(2.98),D,z-3.64);
 if(r.office){
  desk.visible=false;
  scenery('Keyset',X(1.96),D+.895,z-3.32)
 }else B(pale,2.98,D+.85,-3.64,3.74,.087,1.13);
 for(const u of [1.46,2.61,3.76])B(edge,u,D+1.95,-4.126,.06,1.87,.12);
 sign(2.91,D+2.49,-4.12,3.28,.57,secondFloors[id]+(r.caseSite?' /  071':' /  02'),ink,r.type.tint);
 // Left-hand supply wall.
 for(let i=0;i<2;i++){
  const v=-1.55+i*2.88;
  const shelf=top(-4.74,v,.58,2.24,2.34,dark);
  if(scenery(id===5?'Binders':'StockRack',X(-4.637),D,z+v,r.flip*Math.PI/2,.856,.92,.946)){
   shelf.visible=false;continue
  }
  for(let j=0;j<4;j++){
   B(trim,-4.4,D+.14+.53*j,v,.48,.042,2.27);
   for(let k=0;k<4;k++){
    const h=.26+.067*((j+k+id)%3);
    B([0x997551,0x566d65,0x87887e][(k+id+j)%3],-4.32,D+.16+h/2+.53*j,v+(k-1.5)*.527,.31,h,.478);
    B(pale,-4.154,D+.32+.53*j,v+(k-1.5)*.527,.02,.071,.21)
   }
  }
 }
 if(id===2){
  for(let j=0;j<2;j++){
   const v=-.26+j*2.44;
   const bed=top(3.54,v,2.54,1.14,.52,edge);
   if(scenery('TreatmentBed',X(3.54),D,z+v,r.flip===1?0:Math.PI)){
    bed.visible=false;continue
   }
   B(pale,3.54,D+.62,v,2.51,.19,1.12);
   B(0x37867d,3.1,D+.751,v,1.59,.098,1.12);
   B(0xe8ecdd,4.41,D+.805,v,.59,.186,.88,0,0,.15);
   for(let s of [-1,1])B(trim,3.5+s*1.27,D+.56,v,.071,1.05,1.21)
  }
  const screen=top(3.74,.96,2.6,.093,2.32,0x539c97);
  if(scenery('ScreenCloth',X(3.74),D,z+.96))screen.visible=false;
  else for(let j=0;j<15;j++)B(0x71aaa8,2.5+j*.17,D+1.22,.96,.065,2.23,.12);
 }else if(id===3){
  top(3.46,.41,2.97,1.26,.86,edge);
  for(let j=0;j<3;j++){
   const u=2.54+j*.93;
   B(dark,u,D+1.23,.82,.836,.65,.094);
   B(0x36828b,u,D+1.24,.883,.75,.513,.024);
   for(let k=0;k<8;k++)B(0x73dfcb,u-.31+k*.089,D+1.17,.903,.046,.19+.129*Math.sin(k+j),.036)
  }
  for(let j=0;j<2;j++){
   const rack=top(4.53,2.51+j*.96,.84,.91,2.74,dark);
   if(scenery('PatchRack',X(4.53),D,z+2.51+j*.96,-r.flip*Math.PI/2))rack.visible=false;
   else for(let k=0;k<10;k++)B(trim,4.07,D+.27+k*.245,2.51+j*.96,.098,.063,.77)
  }
 }else if(id===1){
  for(let j=0;j<3;j++){
   const v=2.56-j*1.41;
   top(4.22,v,1.39,1.27,1.04+j*.38,0x9d734f);
   for(let s of [-1,1])B(dark,4.22+s*.38,D+.533+j*.19,v,.081,1.067+j*.38,1.29)
  }
  top(1.86,1.48,2.08,.86,.82,0x756655);
  for(let k=0;k<4;k++)B(pale,1.35+.18*k,D+.83+k*.008,1.48,.54,.014,.36,0,k*.23)
 }else{
  for(let v of [-.28,2.15]){
   const books=top(3.59,v,2.85,.74,2.31,0x574e4a);
   if(scenery('Binders',X(3.59),D,z+v,v<0?0:Math.PI,1.083,.906,.854))books.visible=false;
   else for(let i=0;i<4;i++)for(let j=0;j<13;j++){
    B([0x905542,0x466568,0x80745e,0x646578][(i+j)%4],2.32+j*.21,D+.34+i*.54,v,.185,.436,.83)
   }
  }
 }
 for(let i=0;i<5;i++)B(tint,.19,D+.019,-3.53+.33*i,.094,.016,.195)
}

// Steps use continuous support for movement and stepped silhouettes for gunfire.
function storeyHit(o,v,max){
 for(const r of raidRooms){
  if(!r.deck)continue;
  // Run the detailed ray test only inside a storey's bounding box.
  if(boxHit(o,v,r.x-5.55,r.x+5.55,r.deck-.25,r.deck+3.55,r.z-4.69,r.z+4.69)<max){
   for(const q of r.deckTrace)max=Math.min(max,boxHit(o,v,q.l,q.r,q.lo,q.h,q.t,q.b))
  }
  if(boxHit(o,v,r.sx-stair.half,r.sx+stair.half,0,r.deck,r.z+stair.end,r.z+stair.start)>=max)continue;
  for(const q of r.steps)max=Math.min(max,boxHit(o,v,q.l,q.r,q.lo,q.h,q.t,q.b))
 }
 return max
}
function movementWall(q,a,up){
 if(up)return !q.stairLip||a.floor===up.deck;
 if(q.flight&&a===p)return false;
 return q.lo<(q.shutter||q.lintel?2:2.8)
}

// Furniture stays in the world batch. Only handles, sliding trays, doors and pickups move.
const deskTitles=['工具抽屉','运单抽屉','药品抽屉','值班抽屉','军需抽屉','档案抽屉'];
const looseIds=['coil','tape','bandage','battery','radio','ssd'];
function planFittings(r,{B,wall,X,tint,dark,edge,trim,sign,ink}){
 const {id,deck:D,z,flip}=r;
 r.fittings=[];
 function add(kind,a,h,b,yaw,level,name,key){
  r.fittings.push({x:X(a),z:z+b,h,yaw,level,name,key,kind})
 }
 function loose(a,h,b,level,item){
  add('loose',a,h,b,.12*flip,level,'',item)
 }
 const bank=wall(4.67,3.19,.73,1.47,1.02,edge);
 if(scenery('RollCab',X(4.292),0,z+3.19,-flip*Math.PI/2))bank.visible=false;
 else{
 B(trim,4.67,1.055,3.19,.78,.085,1.52);
 for(let j=0;j<2;j++){
  B(dark,4.29,.22+j*.283,3.19,.043,.256,1.31);
  B(trim,4.25,.22+j*.283,3.19,.058,.04,.51)
 }
 }
 add('drawer',4.24,.824,3.19,-flip*Math.PI/2,0,deskTitles[id],'lower');
 loose(2.61,.048,3.84,0,looseIds[id]);
 if(!D)return;
 for(let j=0;j<2;j++){
  const u=1.99+j*1.92;
  if(!scenery('Pedestal',X(u),D,z-3.105)){
  B(dark,u,D+.29,-3.105,1.38,.434,.052);
  B(trim,u,D+.3,-3.064,.43,.046,.071);
  }
  add('drawer',u,D+.666,-3.049,0,D,j?'值班员抽屉':r.caseSite?'071 号抽屉':'办公抽屉',j?'staff':r.caseSite?'071':'desk')
 }
 B(dark,1.96,D+.914,-3.86,1.32,.067,.27);
 B(edge,1.96,D+1.24,-3.89,.063,.73,.09);
 B(dark,1.96,D+1.52,-3.83,1.37,.822,.119);
 B(0x2e5d65,1.96,D+1.52,-3.76,1.23,.714,.04);
 sign(1.96,D+1.53,-3.72,1.15,.34,r.caseSite?'FILE 071':'LOCAL',ink,r.type.tint);
 for(let j=0;j<3;j++)B(0xe1d9bf,3.22,D+.912+j*.02,-3.82,.57,.026,.43,0,.17*j);
 loose(4.27,D+.91,-3.45,D,['','radio','bandage','battery','','ssd'][id]);
 loose(1.46,D+.04,3.34,D,['','battery','vial','ssd','','tape'][id]);
 const x=-3.36;
 const shell=(u,v,w,d,h,c,lo=0)=>{
  B(c,u,D+lo+h/2,v,w,h,d);
  const q=floorBounds(X(u),z+v,w,d,D+lo,D+lo+h);r.deckTrace.push(q);r.deckWalls.push(q)
 };
 shell(x,4.065,1.42,.16,2.27,dark);
 for(const s of [-1,1])shell(x+s*.675,3.75,.078,.77,2.24,edge);
 for(let j=0;j<5;j++)shell(x,3.75,1.38,.784,.061,trim,.044+j*.55);
 for(let k=0;k<3;k++)B(0xa08a64,x+.18,D+.74+k*.55,3.86,.72,.24,.33);
 add('cabinet',x,D+1.16,3.3,Math.PI,D,['','寄存柜','药品柜','器材柜','','卷宗柜'][id],'cupboard');
}
function installFittings(r){
 const g=r.movingParts=group(world);
 for(const f of r.fittings){
  const m=f.mesh=group(g,f.x,f.h,f.z);m.rotation.y=f.yaw;
  const B=(...args)=>cube(m,...args),ink=0x17242e,metal=0x728388,gold=0xf6ad47,white=0xe2e7d9;
  if(f.kind==='drawer'){
   if(attachFixture(m,f.key==='071'?'EvidenceTray':'UtilityTray')){f.origin=m.position.clone();continue}
   B(ink,0,0,0,1.288,.289,.087);
   B(f.key==='071'?0xc57732:metal,0,0,.048,1.25,.245,.035);
   B(ink,0,0,.098,.477,.058,.082);
   B(white,.43,.02,.076,.21,.084,.024);
   B(gold,-.536,0,.08,.062,.143,.022);
   B(ink,0,-.139,-.245,1.19,.037,.51);
   for(let s of [-1,1])B(metal,s*.59,-.043,-.25,.036,.22,.5)
  }else if(f.kind==='cabinet'){
   // hinge on the left instead of rotating around the center
   m.position.x+=.664;
   if(attachFixture(m,'LockerLeaf')){f.origin=m.position.clone();continue}
   B(0x384e5c,.664,0,0,1.326,2.24,.086);
   B(metal,.664,.09,.041,1.209,1.91,.033);
   B(gold,1.14,-.04,.109,.053,.37,.099);
   for(let j=0;j<5;j++)B(ink,.68,.51+j*.083,.077,.77,.041,.034)
  }else{
   if(f.key==='coil'||f.key==='tape'||f.key==='vial'){
    const vial=f.key==='vial';
    rod(m,vial?0xd9e4d6:f.key==='coil'?0xba6b34:0x4d5851,0,vial?.15:.068,0,vial?.123:.31,vial?.3:.136,vial?.123:.31);
    rod(m,vial?0x30b8a1:ink,0,vial?.317:.139,0,.119,.046,.119)
   }else{
    const med=f.key==='bandage',flat=f.key==='ssd';
    B(med?white:ink,0,flat?.034:.085,0,.312,flat?.068:.17,.228);
    B(med?0xb63835:gold,0,flat?.07:.174,0,.086,.012,.224);
    if(med)B(0xb63835,0,.181,0,.24,.01,.071);
    if(f.key==='radio')B(ink,-.123,.294,0,.025,.4,.027);
    if(f.key==='battery')for(let s of [-1,1])B(metal,s*.105,.192,0,.044,.044,.044)
   }
  }
  batch(m,true);f.origin=m.position.clone()
 }
}
function stockFittings(r){
 for(const f of r.fittings){
  const {mesh,kind,x,z,key,h,name,level}=f;
  mesh.position.copy(f.origin);mesh.rotation.y=f.yaw;mesh.visible=true;f.k=0;
  const loose=kind==='loose'?pickSalvageId(key):null;
  const meta={name:loose?.name||name,short:loose?.name||name,code:loose?'FIELD ITEM':kind==='drawer'?'DESK DRAWER':'CABINET',color:loose?tiers[loose.r][2]:key==='071'?'#ffbe61':'#b3e0e9',icon:loose?'◆':kind==='drawer'?'▤':'▥',speed:1.34};
  const b=f.bag={x,z,mesh,kind:0,ctype:kind,used:false,fixture:f,level,meta,loose,extra:true,site:r.id,aimY:h+(loose?.09:0)};
  bags.push(b)
 }
}
function animateFurniture(r,d){
 for(const f of r.fittings){
  if(!f.bag?.hasArticulatedOpen||f.k===1)continue;
  slideFixture(f,d)
 }
}
function slideFixture(f,d){
  f.k=Math.min(1,f.k+(f.kind==='cabinet'?2.65:3.18)*d);
  // Smooth pull followed by a short, damped contact with the stop.
  const t=f.k,a=Math.min(1,t/.81);
  const u=a*a*(3-2*a)+(t>.81?.018*Math.sin(Math.PI*(t-.81)/.19)**2:0);
  if(f.kind==='cabinet')f.mesh.rotation.y=f.yaw-u*1.49;
  else{
   f.mesh.position.x=f.origin.x+Math.sin(f.yaw)*u*.375;
   f.mesh.position.z=f.origin.z+Math.cos(f.yaw)*u*.375
  }
}
function collectLoose(b){
 if(b.used)return;
 const it=b.loose,pos=firstFit(it,p.bag,dims('pack'));
 if(!pos)return notice('背包空间不足 · 物资留在原处','#ffae5e');
 placeIn('pack',it,pos);b.used=true;b.mesh.visible=false;near=null;
 mechanical(.36);sound(850,.083,.084,'sine',1210);notice('拾取  '+it.name+'  ·  ⓒ '+fmt(it.v),b.meta.color)
}
function furnitureLoot(b){
 const pools=[['coil','bearing','wrench','tape'],['parcelbox','tape','camera','battery'],['bandage','medkit','vial','surgkit'],['battery','radio','ssd','optic'],['wrench','scope','bearing','radio'],['ssd','camera','tablet','optic']];
 const pool=pools[b.site];
 return Array.from({length:b.ctype==='cabinet'?3:2},(_,i)=>pickSalvageId(pool[Math.floor(Math.random()*(i?4:2))]))
}

function sameStorey(b){
 return Math.abs((b.level??(b.dropped?b.anchor?.y:0)??0)-(p.floor||0))<1.52
}
