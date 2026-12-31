// Six sites per map. Centers are surveyed against the mission anchors and existing yards.
const roomPlan=[
 [[-26,63],[14,48],[-36,0],[42,-10],[-26,-51],[36,-49]],
 [[-17,72],[26,50],[-34,-3],[42,-7],[-26,-53],[36,-55]],
 [[-21,74],[21,47],[-38,-1],[42,-7],[-22,-55],[38,-52]],
 [[-15,66],[16,47],[-34,-1],[42,-13],[-21,-50],[36,-57]]
];
const roomTypes=[
 {id:'shop',name:'维修车间',code:'SERVICE',tint:'#ffae53',action:'启动维修台',benefit:'修补 35 护甲',loot:['locker','supply','weapon']},
 {id:'post',name:'货运分拨所',code:'DISPATCH',tint:'#eac489',action:'读取运单',benefit:'定位空投',loot:['supply','parcel','parcel']},
 {id:'med',name:'急救诊所',code:'TRAUMA',tint:'#67edbc',action:'启动急救机',benefit:'恢复 50 生命',loot:['locker','med','med']},
 {id:'com',name:'通信站',code:'SIGNAL',tint:'#66cfff',action:'接通天线',benefit:'侦察 6 秒',loot:['supply','pc','pc']},
 {id:'arms',name:'军械库',code:'ORDNANCE',tint:'#ff8862',action:'解除武器锁',benefit:'补给手雷',loot:['locker','weapon','weapon']},
 {id:'archive',name:'档案馆',code:'RECORDS',tint:'#c7a2ff',action:'解密档案',benefit:'解锁保险箱',loot:['locker','pc','safe']}
];
const raidRooms=[];
let roomLight=null;
function buildRooms(map,site=-1){
 raidRooms.length=0;
 for(const [id,[px,pz]] of roomPlan[map].entries()){
  if(site>=0&&site!==id)continue;
  const type=roomTypes[id],flip=px>0?-1:1;
  const x=site>=0?0:px,z=site>=0?0:pz;
  const r={type,x,z,id,flip,console:{x,z:z-3.14},active:false,open:0,boxes:[]};
  raidRooms.push(r);
  const tint=parseInt(type.tint.slice(1),16),dark=0x202e36,edge=0x455763,trim=0x95a5a3;
  const base=[0x526064,0x997354,0xb6c9c2,0x405569,0x565e4a,0x7a787f][id];
  const X=a=>x+a*flip;
  const B=(col,a,h,b,w,y,d,rx=0,ry=0,rz=0)=>cube(world,col,X(a),h,z+b,w,y,d,rx,ry*flip,rz*flip);
  const R=(col,a,h,b,w,y,d,rx=0,rz=0)=>rod(world,col,X(a),h,z+b,w,y,d,rx,0,rz*flip);
  const wall=(a,b,w,d,h,col=base,lo=0)=>clad(block(X(a),z+b,w,d,h,col,lo),h<1.3||id===4||id===5?1:id===2?4:2);
  const ink='#13212b';
  const sign=(a,h,b,w,v,txt,bg,fg,rot=0)=>label(X(a),h,z+b,w,v,txt,bg,fg,rot*flip);
  // Broad street entrance, a side exit and actual open firing windows.
  const H=[4.3,3.65,3.7,4.1,3.85,4.4][id],gate=id===0||id===1?1.87:1.35;
  B(0x657176,0,.018,0,10.36,.032,8.6);
  wall(0,-4.32,10.62,.24,H);
  r.caseSite=cases[map].site===id;
  if(secondFloors[id])buildDeck(r,{B,sign,H,dark,edge,base,trim,tint,ink,X});
  else wall(0,0,10.95,9.18,.24,dark,H);
  wall(-5.18,-2.35,.24,3.98,H);wall(-5.18,3.12,.24,2.38,H);
  wall(-5.18,.78,.24,2.38,H-2.94,dark,2.94);
  for(let s of [-1,1]){
   wall(5.18,s*3.33,.24,2.04,H);
   const w=5.29-gate,a=s*(gate+w/2);
   wall(a,4.32,w,.24,1.13);wall(a,4.32,w,.24,H-2.47,base,2.47);
   // Continue the jambs from the sill to the top lintel.
   for(let k of [-1,1])wall(a+k*(w/2-.27),4.32,.54,.24,1.34,base,1.13);
   for(let k of [-1,0,1])B(dark,a+k*(w*.5-.47),1.83,4.33,.056,1.42,.27);
   B(edge,a,1.1,4.32,w,.095,.49);
   B(tint,gate*s,1.46,4.39,.126,2.93,.32);
   B(dark,s*5.17,H/2,4.4,.22,H,.26);
   B(tint,a,.6,4.455,w,.21,.045);
   for(let k=0;k<6;k++)B(dark,gate*s,.15+.176*k,4.56,.13,.075,.03);
   for(let v of [-1,1])B(tint,s*5.32,H-.28,v*2.2,.05,.26,4.4);
   B(dark,s*4.79,1.82,-4.13,.35,3.63,.21)
  }
  wall(5.18,0,.24,4.65,1.31);wall(5.18,0,.24,4.65,H-2.44,base,2.44);
  for(let j=-2;j<=2;j++)B(edge,5.18,1.87,j*.91,.28,1.19,.07);
  wall(0,4.32,gate*2,.24,H-2.91,dark,2.91);
  B(tint,0,H+.12,4.615,10.99,.11,.12);
  B(edge,0,2.96,4.82,gate*2+1.1,.135,1.56);
  B(bmat(0xffedbf),0,2.876,5.1,2.52,.05,.09);
  const fascia=H<3.8?5.62:4.58,signY=H<3.8?3.25:H-.29;
  B(dark,0,signY,fascia-.1,6.5,H<3.8?.64:.83,.16);
  sign(0,signY,fascia,6.33,H<3.8?.57:.79,'0'+(id+1)+'   '+type.name+'   /   '+type.code,ink,type.tint);
  if(r.caseSite){
   const clue=['列车调度','医疗转运','道岔底片','应急频段'][map];
   B(dark,-3.307,.651,4.556,2.276,.57,.158);
   sign(-3.307,.651,4.643,2.18,.508,'071  /  '+clue,ink,'#ffca73')
  }
  sign(-5.32,2.58,-2.18,3.4,.77,type.name,ink,type.tint,-Math.PI/2);
  sign(0,2.86,-4.46,5.83,1.04,type.code+'   /   0'+(id+1),ink,type.tint,Math.PI);
  for(let j=0;j<7;j++)B(tint,(j-3)*.41,.047,4.72,.22,.018,.59,0,.39);
  for(let j=0;j<4;j++)B(trim,0,.044,3.86-j*1.34,.079,.009,.71);
  for(let a of [-3.22,0,3.22]){
   B(edge,a,H-.12,0,.15,.25,8.45);
   for(let b of [-2.2,2.2])B(bmat(0xffedc8),a,H-.26,b,.12,.043,2.25)
  }
  // Steel cubby with a powered roller door and terminal. Each has one use per deployment.
  wall(1.91,-3,.17,2.47,2.88,dark);
  wall(3.49,-1.84,3.06,.15,.39,edge,2.51);
  solids.at(-1).lintel=true;
  wall(3.49,-3,3.15,2.29,.12,edge,2.83);
  sign(3.48,2.68,-1.748,2.64,.29,'SECURED    /    03',ink,type.tint);
  wall(0,-3.78,1.51,.74,1.96,dark);
  B(edge,0,1.38,-3.34,1.34,1.09,.14);
  B(dark,0,1.51,-3.25,1.16,.57,.055);
  B(trim,0,.99,-3.2,1.35,.14,.45,.16);
  B(dark,0,1.076,-3.14,.78,.039,.23,.16);
  for(let j=-3;j<=3;j++)B(edge,0,.55+j*.064,-3.39,1.07,.027,.036);
  for(let k of [-1,1])B(tint,k*.692,1.39,-3.299,.068,1.15,.115);
  // A real worktop supports the second, elevated search target.
  const bench=wall(4.02,.92,1.86,2.53,.78,edge);
  const detailedBench=scenery('ServiceBench',X(4.02),0,z+.92);
  if(detailedBench)bench.visible=false;
  r.counter=solids.at(-1);
  if(!detailedBench)B(0xb6bcad,4.02,.79,.92,1.95,.092,2.68);
  if(!detailedBench)for(let k=0;k<3;k++){
   B(dark,3.077,.22+k*.2,.92,.04,.174,2.32);
   B(trim,3.048,.22+k*.2,.92,.04,.045,.64)
  }
  // Open aisle between the two doors and an offset partition protecting the back room.
  wall(-4.11,-1.34,1.82,.16,2.2,base);
  B(tint,-4.11,2.21,-1.34,1.86,.08,.21);
  const floorX=r.deck?-4.18:-3.47,floorZ=r.deck?3.03:3.07;
  wall(floorX,floorZ,r.deck?1.48:2.25,r.deck?2.21:1.57,.117,edge);
  wall(3.49,-3.04,2.24,1.46,.039,dark);
  r.gate=gate;r.shut=false;
  B(dark,-3.84,.97,-1.222,.72,.48,.072);
  sign(-3.84,.895,-1.175,.68,.18,'防护窗',ink,type.tint);
  for(let s of [-1,1]){
   B(edge,s*1.13,1.14,-4.118,.093,2.21,.114);
   B(edge,s*1.13,2.26,-3.65,.093,.139,1.04);
   B(edge,s*1.13,1.58,-3.14,.084,1.32,.09);
   B(edge,s*.954,1,-3.14,.381,.095,.081);
   B(dark,s*1.13,1.44,-3.14,.155,.54,.158);
   B(tint,s*1.13,1.485,-3.14,.17,.107,.171)
  }
  const anchors=[[floorX,floorZ,.118,r.deck?flip*Math.PI/2:Math.PI],[4.02,.92,.837,-Math.PI/2*flip],[3.49,-3.04,.04,0]];
  r.anchors=anchors.map(([a,b,y,yaw],i)=>({x:X(a),z:z+b,y,yaw,ctype:type.loot[i],room:r,slot:i}));
  r.lock={x:X(3.49),z:z-1.84,w:3.09,d:.14,l:X(3.49)-1.545,r:X(3.49)+1.545,t:z-1.91,b:z-1.77,lo:0,h:2.52,shutter:true};
  solids.push(r.lock);
  r.console.room=r;
  furnishRoom(r,{B,R,wall,sign,H:r.deck?r.deck+3.29:H,dark,edge,trim,tint,ink});
  facilityFinish(r,{B,R,H,dark,edge,trim,tint,X,gate});
  frontage(r,H,gate);
  modelFacility(r,{B,R,H,dark,edge,trim,tint,X,gate});
  planFittings(r,{B,wall,X,tint,dark,edge,trim,sign,ink});
 }
}

// Keep the central route clear. The partition shelters a different work bay at each site.
function furnishRoom(r,{B,R,wall,sign,H,dark,edge,trim,tint,ink}){
 const lit=bmat(tint),{id,type}=r;
 B(dark,0,2.58,-3.13,3.18,.59,.16);
 sign(0,2.58,-3.04,3.04,.51,type.action+'   /   03',ink,type.tint);
 sign(-4.11,1.54,-1.241,1.65,.53,'EXIT   '+(r.flip===1?'◀':'▶'),ink,'#8bf3c3');
 B(lit,0,2.07,-4.075,1.74,.058,.11);
 for(let i=0;i<3;i++){
  B(edge,0,.043,-1.57-i*.38,1.42,.012,.22);
  B(tint,.76,.045,-1.57-i*.38,.09,.014,.22)
 }
 B(lit,-5.18,2.87,.78,.31,.084,2.38);
 for(let s of [-1,1]){
  B(dark,s*4.38,H-.51,0,.1,.11,8.4);
  B(edge,s*4.38,H-.26,2,.062,.52,.065);
  B(dark,s*4.48,H+.32,0,.36,.18,8.86);

  for(let i=0;i<5;i++)B(edge,s*4.36,.26+i*.12,-4.46,1.25,.065,.1)
 }
 // Large silhouettes and colour-coded wall treatments are visible from the street.
 const steel=0x384750;
 B(tint,-1.7,2.98,-4.16,6.52,.13,.045);
 for(let i=0;i<4;i++)B(dark,-.39+i*.121,1.51,-3.19,.074,.253,.01);
 for(let s of [-1,1]){
  if(s===1)B(steel,4.92,.16,-.13,.18,.27,7.99);
  else{
   B(steel,-4.92,.16,-2.29,.18,.27,3.77);
   B(steel,-4.92,.16,3.06,.18,.27,2.19)
  }
  B(tint,s*2.55,.042,3.5,.049,.014,1.39);
  B(steel,s*5.21,.25,4.52,.35,.49,.31);
  B(dark,s*1.62,1.32,-4.135,.139,2.6,.105);
  for(let j=0;j<6;j++)B(trim,s*1.62,.37+j*.39,-4.06,.18,.082,.08)
 }
 if(id===0||id===4){
  // Exposed service mains and hazard paint.
  for(let j=0;j<3;j++){
   R(j===1?tint:edge,-2.07-j*.232,1.43,-4.025,.173,2.84,.173);
   R(trim,-2.07-j*.232,2.47,-4.025,.218,.154,.218)
  }
  for(let i=0;i<11;i++)B(tint,2.94+i*.224,.044,-.88,.097,.014,.26,0,.29)
 }else if(id===2){
  B(0x21665c,-3.29,1.97,-4.15,2.02,1.67,.066);
  for(let k of [0,1])B(bmat(0xcaffeb),-3.29,1.97,-4.08,k?1.24:.38,k?.38:1.24,.066);
  for(let s of [-1,1])B(0x38867c,s*2.2,.043,.25,.14,.015,6.7)
 }else if(id===3){
  for(let k=0;k<11;k++){
   B(k%2?edge:tint,-1.29+k*.25,3.48,-4.11,.115,.18+.56*Math.abs(Math.sin(k*2.81)),.07)
  }
 }else{
  for(let s of [-1,1])for(let j=0;j<4;j++){
   B(id===1?0xa7784a:edge,s*(.34+j*.72),H-.71,-4.132,.65,.41,.063);
   B(trim,s*(.34+j*.72),H-.71,-4.092,.28,.098,.032)
  }
 }
 if(id===0){
  // Workshop stacks, tyre rack and twin extraction ducts.
  wall(-3.72,-3.58,2.55,.99,.72,edge);
  B(dark,-3.72,.77,-3.58,2.68,.12,1.08);
  for(let a of [-4.45,-3.72,-2.99]){
   R(0x192128,a,1.35,-3.82,.72,.4,.72,Math.PI/2);
   R(trim,a,1.35,-3.82,.37,.42,.37,Math.PI/2);
   R(dark,a,1.35,-3.82,.19,.425,.19,Math.PI/2)
  }
 }else if(id===1||id===5){
  // Cargo shelving / numbered document binders.
  const rack=wall(-3.68,-3.71,2.63,.86,2.61,dark);
  if(scenery(id===1?'StockRack':'Binders',r.x-3.68*r.flip,0,r.z-3.71))rack.visible=false;
  else for(let j=0;j<4;j++){
   let y=.16+.62*j;
   B(trim,-3.68,y,-3.15,2.68,.06,.62);
   const count=id===1?3:11;
   for(let i=0;i<count;i++){
    const w=2.5/count,a=-4.93+w*(i+.5),h=.39+((i*3+j)%4)*.048;
    B((id===1?[0xb08a57,0x987347,0xcfa773]:[0x4a7181,0x76765b,0x99695a])[(i+j)%3],a,y+h/2+.03,-3.1,w-.035,h,.49);
    B(0xe9dfbc,a,y+.24,-2.848,w*.49,.102,.022)
   }
  }
  if(id===5){
   for(let i=-3;i<=3;i++)B(edge,i*1.45,H+.64,4.28,.29,1,.54);
   B(trim,0,H+1.13,4.29,9.45,.16,.64)
  }
 }else if(id===2){
  const cot=wall(-3.67,-2.94,2.44,1.08,.59,edge);
  if(scenery('TreatmentBed',r.x-3.67*r.flip,0,r.z-2.94,r.flip>0?Math.PI:0,.965))cot.visible=false;
  else{
  B(0xdceddf,-3.67,.68,-2.94,2.48,.19,1.14);
  B(0x419889,-3.21,.83,-2.94,1.48,.09,1.16);
  B(0xf0f0da,-4.52,.86,-2.94,.54,.17,.87,0,0,-.16);
  }
  R(trim,-4.64,1.27,-3.71,.057,2.53,.057);
  B(trim,-4.39,2.48,-3.71,.53,.068,.065);
  B(0x89dccc,-4.18,2.2,-3.71,.22,.48,.14);
  for(let s of [-1,1]){
   B(dark,s*4.09,H+.761,5.058,1.238,1.237,.236);
   for(let k of [0,1])B(lit,s*4.09,H+.761,5.199,k?.917:.318,k?.318:.917,.06)
  }
 }else if(id===3){
  for(let j=0;j<3;j++){
   const a=-4.59+j*.89;
   const rack=wall(a,-3.57,.84,1.18,2.74,dark);
   if(scenery('PatchRack',r.x+a*r.flip,0,r.z-3.57,0,.976,1,1.21))rack.visible=false;
   else for(let i=0;i<12;i++){
    B(edge,a,.21+i*.214,-2.96,.76,.18,.082);
    B(i%3?lit:bmat(0xffae53),a+.24,.21+i*.214,-2.91,.09,.053,.02)
   }
  }
  R(dark,2,H+2.88,-1,.19,5.42,.19);
  for(let j=0;j<5;j++){
   B(trim,2,H+2+j*.79,-1,3.6-j*.53,.08,.08);
   R(tint,2,H+1.79+j*.79,-1,.2,.36,.2)
  }
  R(bmat(0xff4422),2,H+5.61,-1,.21,.26,.21)
 }else{
  for(let i=0;i<3;i++){
   wall(-3.6,-3.62,2.61,.94,.62,0x515c43,i*.62);
   for(let s of [-1,1])B(dark,-3.6+s*.84,.31+i*.62,-3.61,.14,.64,1.01);
   B(tint,-3.6,.3+i*.62,-3.138,.49,.17,.042)
  }
 }
}

function installRooms(){
 if(!roomLight){roomLight=new T.PointLight(0xffecd2,0,7,2);scene.add(roomLight)}
 for(const r of raidRooms){
  installBlinds(r);installFittings(r);
  const {x,z}=r.lock,g=r.leaf=group(world,x,0,z);
  cube(g,0x374954,0,1.26,0,3.08,2.52,.1);
  for(let i=0;i<16;i++)cube(g,0x1c2b32,0,.12+i*.15,.05,3.08,.022,.021);
  for(let i=-4;i<=4;i++)cube(g,0xecac4a,i*.32,.14,.058,.16,.24,.023,0,0,-.42);
  for(let s of [-1,1])cube(g,0xf3c070,s*.16,1.35,.075,.43,.115,.031,0,0,s*-.57);
  batch(g,true);
  r.indicator=cube(world,bmat(0xff6b39),x,2.88,z+.11,1.73,.061,.062);
  r.screen=cube(world,bmat(0xff962f),r.x,1.51,r.z-3.21,1,.401,.03);
 }
}
function setCabinet(r,t){
 r.open=t;
 const y=2.47*t*t*(3-2*t);
 if((r.lock.lo<2)!==(y<2))grid.length=0;
 r.leaf.position.y=r.lock.lo=y;r.leaf.scale.y=1-y/2.52;
 const box=r.boxes[2];
 box.locked=t<1;box.mesh.visible=t>0&&!box.used;
 r.indicator.material=r.screen.material=bmat(r.active?0x50ffbf:0xff943b)
}
function stockRooms(){
 for(const r of raidRooms){
  r.active=r.shut=false;setBlinds(r,0);
  r.lootGroup=group(mobGroup);
  r.boxes=r.anchors.map(a=>{
   const b=newBag(a.x,a.z,0,a.ctype,a.yaw,a);
   r.lootGroup.add(b.mesh);
   return b
  });
  setCabinet(r,0);stockFittings(r)
 }
}
function tickRooms(d){
 for(const r of raidRooms){
  animateFurniture(r,d);
  if(r.shield!==Number(r.shut)){
   setBlinds(r,clamp(r.shield+(r.shut?1:-1)*d*1.9,0,1));
   if(r.shield===Number(r.shut)){mechanical(.43);mirrorLast=lastShade=-1}
  }
  if(!r.active||r.open===1)continue;
  setCabinet(r,Math.min(1,r.open+d*1.56));
  if(r.open===1){mechanical(.52);mirrorLast=lastShade=-1}
 }
 if(p.pin?.room&&dist(p,p.pin)<3.5)p.pin=null
}
function roomLighting(){
 if(!roomLight)return;
 roomLight.intensity=0;
 const tour=mode==='inspect'&&inspection?.site>=0&&inspection.roomView;
 if(!tour&&(practice||!p||mode==='inspect'))return;
 const eye=tour?cam.position:p;
 for(const r of raidRooms){
  const x=Math.abs(eye.x-r.x),z=Math.abs(eye.z-r.z);
  const nearby=x*x+z*z<42*42;
  if(r.lootGroup)r.lootGroup.visible=nearby;
  r.movingParts.visible=nearby;
  r.screen.visible=r.indicator.visible=r.switchLight.visible=nearby;
  if(x>6||z>5.2||airlift)continue;
  roomLight.color.setHex([0xffe1b6,0xffefce,0xddfff7,0xd5ecff,0xffdfc4,0xffecda][r.id]);
  roomLight.position.set(r.x,3.1+(tour?inspection.previewFloor:p.floor||0),r.z-.56);
  roomLight.intensity=Math.min(1,6-x,5.2-z)*(r.active?3.25:2.4)
 }
}
function activateRoom(r){
 if(r.active)return;
 r.active=true;
 let msg='';
 switch(r.type.id){
  case 'shop':{
   const n=p.gear.body?clamp(armorCap(p.gear.body)-p.armor,0,35):0;
   if(n){p.armor+=n;p.gear.body.dur=p.armor;p.medOrRepairUsed++}
   msg=n?'护甲 +'+Math.ceil(n):p.gear.body?'护甲完好':'未穿戴护甲';break
  }
  case 'post':{
   const b=bags.find(b=>b.ctype==='airdrop'&&!b.used);
   if(typeof triggerAirDropNow==='function')triggerAirDropNow();
   if(b)p.pin={x:b.x,z:b.z,y:1.65,name:'战略空投',target:b};
   msg=b?'已标记空投':'空投已搜空';break
  }
  case 'med':{
   const n=clamp(100-p.hp,0,50);
   if(n){p.hp+=n;p.medOrRepairUsed++}
   msg=n?'生命 +'+Math.ceil(n):'生命已满';break
  }
  case 'com':scanAt=elapsed;spawnSonarWave(r.x,.3,r.z,scanRange());msg='区域侦察 6 秒';break;
  case 'arms':p.nades++;if(typeof restockTactical==='function')restockTactical();msg='手雷 +1';break;
  case 'archive':msg='档案保险箱已解密';break
 }
 sound(880,.15,.15,'sine',1370);mechanical(.74);sound(260,.57,.12,'triangle',110);
 notice(msg+'  ·  03 号柜已解锁',r.type.tint)
}

function drawRoomMap(c,map,mini,playing){
 c.save();
 c.lineWidth=mini?.64:.53;c.textAlign='center';c.font='bold 4.6px "Microsoft YaHei"';
 for(const [id,[x,z]] of roomPlan[map].entries()){
  const type=roomTypes[id],active=playing&&raidRooms[id]?.active;
  c.strokeStyle=active?'#71ffc5':type.tint;
  c.strokeRect(x-5.32,z-4.42,10.64,8.84);
  c.fillStyle=c.strokeStyle;c.fillRect(x-1.4,z+4.2,2.8,1.05);
  if(!mini){
   const label=(active?'✓ ':'')+type.name+(secondFloors[id]?' 2F':''),w=c.measureText(label).width+3;
   c.fillStyle='#09141df2';c.fillRect(x-w/2,z-11.2,w,6.3);
   c.fillStyle=c.strokeStyle;c.fillText(label,x,z-6.46)
  }
 }
 c.restore()
}
function bindRoomMap(canvas){
 function hit(e){
  const a=canvas.getBoundingClientRect(),x=((e.clientX-a.left)/a.width-.5)*540/2.68,z=((e.clientY-a.top)/a.height-.5)*540/2.68;
  return raidRooms.find(r=>Math.abs(x-r.x)<(z<r.z-4?14:6.1)&&z>r.z-11.5&&z<r.z+5.8)
 }
 canvas.onmousemove=e=>{
  const r=hit(e);
  canvas.style.cursor=r?'pointer':'';
  canvas.title=r?r.type.name+' · '+(r.active?'已启用':r.type.benefit):''
 };
 canvas.onclick=e=>{
  const r=hit(e);if(!r||mode!=='map')return;
  p.pin={x:r.x,z:r.z+4.9,y:2.75,name:r.type.name,room:r};
  resume();sound(860,.14,.14,'sine',1390);notice('已标记 '+r.type.name+' 入口',r.type.tint)
 }
}

// Independent from the one-use terminal. A local switch shields both street windows.
function installBlinds(r){
 const g=r.blinds=group(world,r.x,0,r.z+4.32);
 const w=5.29-r.gate-1.08;
 r.panes=[];
 for(const s of [-1,1]){
  const a=s*(r.gate+.54+w/2),x=r.x+a,z=r.z+4.32;
  const pane={x,z,w,d:.114,l:x-w/2,r:x+w/2,t:z-.057,b:z+.057,lo:2.47,h:2.47};
  solids.push(pane);r.panes.push(pane);
  cube(g,0x445863,a,.67,0,w,1.34,.112);
  for(let i=0;i<9;i++)cube(g,0x1c2c34,a,.13+i*.145,0,w,.021,.135);
  for(let k=-2;k<=2;k++)cube(g,0xecaf59,a+k*.33,.094,0,.16,.142,.148,0,0,.42)
 }
 batch(g,true);
 const x=r.x-3.84*r.flip,z=r.z-1.125;
 r.switch={x,z,room:r};
 r.switchLight=cube(world,bmat(0x71ffcc),x,1.11,z-.055,.37,.077,.024);
 setBlinds(r,0)
}
function setBlinds(r,t){
 r.shield=t;
 const k=t*t*(3-2*t);
 r.blinds.visible=k>0;
 r.blinds.scale.y=k;
 r.blinds.position.y=2.47-k*1.34;
 for(const pane of r.panes)pane.lo=r.blinds.position.y;
 r.switchLight.material=bmat(r.shut?0xff9449:0x71ffcc)
}
function toggleBlinds(r){
 r.shut=!r.shut;
 mechanical(.59);sound(r.shut?320:140,.52,.14,'triangle',r.shut?140:320);
 notice(r.shut?'正面防护窗关闭中':'正面防护窗升起中',r.type.tint)
}
