// Ground equipment and operable shutters. Static metalwork uses the yard's shared batch.
const fieldDoors=[];
const zonePaint=[0xe99639,0xe07243,0x4fa2be,0x4ba78c];
const zoneNames=['港区','炼制区','货运区','雷达区'];
function planDoor(x,z,width,height,station=false){
 const hit={x,z,l:x-width/2,r:x+width/2,t:z-.085,b:z+.085,w:width,d:.17,lo:0,h:height,shutter:true};
 solids.push(hit);
 fieldDoors.push({x,z,width,height,station,hit,k:0,target:0});
 const steel=0x24333b;
 for(const s of [-1,1]){
  const a=x+s*(width/2+.014);
  cube(world,steel,a,height*.5,z,.15,height,.21);
  for(let i=0;i<5;i++)cube(world,0xedaa43,a,.34+i*.28,z,.153,.144,.235);
  cube(world,0x152027,a,1.32,z+.15,.21,.36,.16);
  cube(world,0x72e7cb,a,1.4,z+.236,.13,.07,.015)
 }
 cube(world,steel,x,height+.02,z,width+.46,.31,.44);
 for(let i=0;i<3;i++)cube(world,0x849390,x,height-.05+i*.085,z+.226,width+.16,.016,.018);
}
function installShutters(){
 for(const d of fieldDoors){
  const g=d.leaf=group(world,d.x,0,d.z),w=d.width,h=d.height;
  const panel=0x465860;
  cube(g,panel,0,h/2,0,w,h,.09);
  for(let i=.1;i<h;i+=.145){
   cube(g,0x1d2c32,0,i,0,w,.018,.108);
   cube(g,0x647680,0,i+.02,0,w,.012,.109)
  }
  cube(g,0x19252b,0,.105,0,w,.21,.15);
  for(let x=-w/2+.18;x<w/2-.05;x+=.32)cube(g,0xe2a74c,x,.108,0,.155,.18,.158,0,0,-.4);
  for(let s of [-1,1])for(let x of [-.18,.18]){
   const dx=s*.55;
   cube(g,0xdda54f,x,s*.128+1.38,.067,.467,.08,.02,0,0,x<0?.57:-.57);
   if(x>0)cube(g,0x9da7a7,dx,.48,0,.28,.07,.16)
  }
  batch(g,true);
  d.light=lampGlow(d.x,d.height+.12,d.z+.31,.68,0xff9744,.65,3)
 }
}
function placeDoor(d){
 const open=d.k*d.k*(3-2*d.k);
 const before=d.hit.lo;
 d.leaf.scale.y=1-.98*open;
 d.leaf.position.y=d.height*.98*open;
 d.hit.lo=d.leaf.position.y;
 // Once there is headroom the residual header cannot block standing movement.
 if((before<2)!==(d.hit.lo<2))grid.length=0;
 d.light.material.color.setHex(d.target?0x65ffce:0xff9744);
 d.light.pulse=d.k===d.target?0:16;
 d.light.material.opacity=.62
}
function resetDoors(){
 for(const d of fieldDoors){d.k=d.target=0;placeDoor(d)}
 grid.length=0
}
function doorBlocked(d){
 const inside=a=>Math.abs(a.z-d.z)<.6&&Math.abs(a.x-d.x)<d.width/2+.35;
 return inside(p)||foes.some(e=>e.hp>0&&inside(e))
}
function toggleShutter(d){
 if(d.target&&doorBlocked(d))return notice('门下有人 · 无法关闭','#ffb45e');
 d.target=1-d.target;
 mechanical(.67);sound(d.target?186:300,.6,.14,'triangle',d.target?300:148);
 sound(700,.55,.14,'noise');sound(d.target?920:570,.085,.1,'sine',d.target?1340:400)
}
function tickShutters(dt){
 for(const d of fieldDoors){
  if(d.target===d.k)continue;
  if(!d.target&&doorBlocked(d)){d.target=1;notice('检测到阻挡 · 自动回升','#ffb45e')}
  d.k=clamp(d.k+dt*(d.target?1.38:-1.62),0,1);placeDoor(d);
  if(d.k===d.target){sound(134,.21,.26,'triangle',44);mechanical(.45);mirrorLast=lastShade=-1}
 }
}
function checkpoint(idx){
 const z=start.z-4.3,c=zonePaint[idx],ink=0x19262b,silver=0x95a3a3,panel=0x38505a;
 const B=(col,x,y,d,w,h,l,rx=0,ry=0,rz=0)=>cube(world,col,x,y,z+d,w,h,l,rx,ry,rz);
 // A sheltered checkpoint on the service lane. Keep a clear, open route down the highway.
 const dx=-4.73;
 for(let side of [-1,1]){
  block(dx+side*1.95,z-2.19,.18,4.58,3.1,panel);
  block(dx+side*1.52,z,.86,.21,3.12,panel);
  B(c,dx+side*1.52,1.9,.12,.86,.14,.05);
  B(ink,dx+side*1.85,1.55,.13,.16,3.1,.23);
  for(let k=0;k<21;k++)B(ink,dx+side*2.044,1.5,-k*.21,.04,3,.032)
 }
 block(dx,z-4.39,4.04,.18,3.12,panel);
 block(dx,z,2.2,.18,.65,ink,2.5);solids.at(-1).lintel=true;
 block(dx,z-2.08,4.46,5.12,.23,ink,3.1);
 planDoor(dx,z+.04,2.22,2.55,true);
 B(c,dx,3.2,.5,4.42,.132,.09);
 label(dx,2.947,z+.19,2.96,.405,'补给间   /   S–0'+(idx+1),'#1b2c30','#ffcf71');
 label(dx,1.74,z-4.28,2.42,.64,'FIELD SUPPLY','#1f3237','#fece84');
 for(let s of [-1,1]){
  block(dx+s*1.51,z-3.61,.57,1.2,2.51,ink);
  for(let i=0;i<5;i++)B(silver,dx+s*1.51,i*.5+.26,-2.99,.53,.033,.035);
  B(bmat(0xffeac1),dx+s*1.4,2.96,-1.94,.09,.056,2.28)
 }
 // Relocate a roadside crate into the room without increasing the loot economy.
 Object.assign(spawns[0],{x:-.78,z:start.z-2.78,yaw:.15});
 Object.assign(spawns[1],{x:dx,z:z-2.8,yaw:.15});
 const gz=z-2.36;
 const pole=4.25;
 block(pole,gz,.46,.64,4.89,ink);
 const footing=block(pole,gz,1.04,1.18,.83,0x666965);
 const detailed=scenery('SignalPost',pole,0,gz);
 if(detailed)footing.removeFromParent();
 scenery('GateTruss',.53,4.966,gz+1.256);
 scenery('DoorJamb',dx,0,z+.153,0,.817,.888,.771);
 scenery('Condenser',dx+2.069,2.996,z-1.277,Math.PI/2,.87);
 scenery('Condenser',dx+2.069,2.161,z-1.277,Math.PI/2,.87);
 fenceGrass(3.715,gz+.72);fenceGrass(-2.446,z-3.03);
 fenceGrass(3.461,z+.727);fenceGrass(-6.486,z+.346);
 for(const x of [-2.98,pole]){
  B(ink,x,4.03,-2.36,.38,1.8,.57);
  if(x>0&&!detailed)for(let i=0;i<4;i++)B(c,x,.96+i*.34,-2.36,.49,.16,.66);
  for(let s of [-1,1])strut(world,ink,x,3.46,gz+s*.18,x+(x<0?1:-1)*1.18,4.7,gz+s*.18,.148)
 }
 B(ink,.53,4.95,-2.36,9.04,.28,2.35);
 B(c,.53,4.99,-1.17,9.05,.105,.08);
 for(let i=-3.4;i<5;i+=.39)B(panel,i,4.76,-2.36,.09,.12,2.25);
 for(let y of [4.12,4.59])B(ink,.6,y,-2.36,7.64,.133,.22);
 for(let x of [-2.75,3.86]){
  B(ink,x,4.31,-2,.92,.27,.46);
  B(bmat(0xffe8ba),x,4.275,-1.75,.76,.115,.048);
  lampGlow(x,4.26,z-1.69,1.75,0xffd391,.52,0,true);
  B(ink,x,5.15,-2,.27,.17,.27);
  B(bmat(0xf74d22),x,5.36,-2,.16,.27,.16);
  lampGlow(x,5.39,z-1.83,1.25,0xff5929,.8,3.5)
 }
 B(ink,.61,4.29,-2.04,5.95,.96,.2);
 label(.61,4.29,z-1.927,5.81,.83,'0'+(idx+1)+'   /   '+zoneNames[idx]+'安检站    ↑','#152c36','#eaf2ea');
 B(c,4.25,2.41,-1.764,1.45,.64,.13);
 label(4.25,2.41,z-1.68,1.38,.56,'S / 0'+(idx+1),'#172c35','#ffb554');
 for(let s of [-1,1]){
  for(let i=0;i<8;i++)B(0xd4b163,s*(1.62+i*.35),.038,-.82,.19,.016,.94,0,-s*.52);
  const pin=block(s*2.74,z-1.83,.31,.31,1.06,ink);
  if(scenery("RoadPin",s*2.74,0,z-1.83))pin.removeFromParent();else{
  for(let y of [.47,.86])B(c,s*2.74,y,-1.83,.322,.185,.322);
  B(bmat(0xd4f7ea),s*2.74,1.04,-1.83,.33,.057,.33)}
  for(let j=0;j<3;j++)B(0xdccfa4,s*.33,.033,-4.25-j*.79,.858,.012,.138,0,-s*.61)
 }
 B(0xeee1bf,0,.034,-1.14,3.11,.015,.161);
 // Reflective lane divider with sloped skirts.
 const divider=block(4.61,z+.27,2.67,.72,.87,0x8b918e);solids.at(-1).vaultable=true;
 if(scenery("CastDivider",4.61,0,z+.27))divider.removeFromParent();else{
 B(ink,4.61,.61,.651,2.69,.37,.065);
 for(let i=0;i<8;i++)B(c,3.49+i*.32,.61,.695,.159,.321,.045,0,0,-.46);
 for(let s of [-1,1])B(0x606a6b,4.61,.15,.27+s*.38,2.69,.3,.18,s*.28);
 }
 for(let j=0;j<3;j++){
  let a=[-1.08,-.4,.47][j],px=4.24,py=4.64,pz=gz;
  for(let i=1;i<=14;i++){
   const t=i/14,x=4.24+12*t,y=4.64+1.36*t-(1.1+.33*j)*Math.sin(t*Math.PI),q=gz+t*(a-3.6);
   strut(world,ink,px,py,pz,x,y,q,.028);px=x;py=y;pz=q
  }
 }
 block(16.24,gz-3.6,.22,.22,6.35,ink);
 B(ink,16.24,6,-5.96,.16,.165,2.5)
}

// All contextual actions share one selection and one line-of-sight rule.
function fieldFocus(){
 near=null;nearNode=null;
 if(practice||p.vault)return;
 const sx=Math.sin(p.yaw),sz=-Math.cos(p.yaw),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),eye=p.eye+p.y;
 let best=Infinity;
 function consider(obj,kind,label,radius,h,x=obj.x,z=obj.z){
  const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
  if(d>radius||Math.abs(h-eye)>2.32)return;
  const forward=dx*sx+dz*sz,dy=h-eye;
  if(d>.7&&forward<d*.21)return;
  const alignment=(forward*cp+dy*sp)/Math.max(.01,Math.hypot(d,dy));
  const score=d*.48+(1-alignment)*3.9+(kind==='door'?.24:0);
  if(score>=best)return;
  if(kind==='vault'){if(!canSwipe(obj))return}
  else if(!visible(p,{x,z},eye,h))return;
  best=score;
  near=kind==='box'?obj:null;
  nearNode=near?null:{kind,node:obj,label,x,z,height:h}
 }
 for(const b of bags){
  if(!b.mesh.visible||b.locked||b.used||b.vaultLoot&&!raidVault?.open)continue;
  if(!sameStorey(b))continue;
  consider(b,'box','',b.fixture?2.33:3.05,b.aimY??(b.anchor?.y||0)+(b.ctype==='locker'||b.ctype==='airdrop'?1.15:.6))
 }
 for(const r of raidRooms){
  if(!r.active)consider(r.console,'terminal',r.type.action+' · 解锁 03',2.45,1.51);
  consider(r.switch,'blinds',(r.shut?'升起':'关闭')+'正面防护窗',2.35,1.08)
 }
 for(const d of fieldDoors){
  if(Math.abs(d.z-p.z)>2.9)continue;
  const x=clamp(p.x,d.hit.l+.22,d.hit.r-.22),z=d.z+(p.z<d.z?-.14:.14);
  consider(d,'door',(d.target?'关闭':'开启')+(d.station?'补给间':'仓库卷帘门'),2.8,1.38,x,z)
 }
 if(p.taskId===1)for(const r of raidRelays)if(!r.done)consider(r,'uplink','架设信号 · '+r.name,2.8,1.15);
 if(p.taskId===4&&raidBomb&&!raidBomb.armed&&!raidBomb.blown)consider(raidBomb,'plant','安放脉冲炸药 · '+raidBomb.name,3.2,.72);
 if(raidVault&&!raidVault.open&&dist(p,raidVault)<3.1){
  const has=!!findVaultKeycard(p.mapId);
  consider(raidVault,'vault',(has?'刷卡开启 · ':'需要门禁卡 · ')+raidVault.name,3.1,1.35)
 }
 if(typeof considerRaidEvents==='function')considerRaidEvents(consider)
}
function fieldPrompt(c,W,H,rect,txt,stroke){
 const q=near||nearNode;if(task||ads>.55||practice)return;
 if(!q){
  if(p.canVault){
   rect(W/2-70,H/2+65,140,33,'#08151ae6');rect(W/2-70,H/2+65,3,33,green);
   txt('空格   翻越掩体',W/2,H/2+87,15,white,'center')
  }
  return
 }
 const cm=near&&hudContainerMeta(near),tone=cm?.color||(q.kind==='vault'?'#ffd257':green);
 const count=near?.contents?.length||0,found=near?.found||0;
 const action=near?near.loose?'拾取':near.dropped?'找回':found&&found===count?'拾取':found?'继续搜索':'搜索':q.label;
 const label=near?action+'  '+cm.name:action;
 const h=near?near.aimY??(near.anchor?.y||0)+(near.ctype==='locker'?1.75:near.ctype==='airdrop'?1.45:.88):q.height;
 const v=new V(q.x,h,q.z).project(cam);
 if(v.z>1||v.z<0)return;
 const px=(1+v.x)*W/2,py=(1-v.y)*H/2;
 const gap=dist(p,q).toFixed(1)+' m';
 const w=Math.max(198,Math.min(415,label.length*16+129)),left=clamp(px-w/2,26,W-w-26);
 let y=clamp(py-67,118,H-222);
 if(Math.abs(px-W*.5)<w*.5+18&&y<H*.5+14&&y+43>H*.5-14)y=H*.5-87;
 c.save();
 if(px>2&&px<W-2&&py>0&&py<H-30){
  const link=clamp(px,left+16,left+w-16);
  stroke(link,y+43,px,py-7,tone,1);
  c.translate(px,py);c.rotate(Math.PI/4);rect(-5,-5,10,10,'#0c181e');rect(-3,-3,6,6,tone);c.rotate(-Math.PI/4);c.translate(-px,-py)
 }
 rect(left,y,w,43,'#07131de8');rect(left,y,3,43,tone);
 rect(left+11,y+8,27,27,tone);txt('F',left+24.5,y+27,16,'#08151a','center',900);
 txt(label,left+48,y+27,15,white,'left',700);
 txt(gap,left+w-11,y+26,13,tone,'right',700);
 if(count){
  const part=(w-4)/count;
  for(let j=0;j<count;j++)rect(left+3+j*part,y+40,part-2,3,j<found?tone:'#748992')
 }
 c.restore()
}
function pinField(){
 if(mode!=='play'||practice)return;
 const o=cam.position,v=cam.getWorldDirection(new V());
 let hit=wall(o,v,125),target=null;
 for(const b of bags){
  if(b.used||!b.mesh.visible||b.locked||b.vaultLoot&&!raidVault?.open)continue;
  const base=b.fixture?b.aimY-.23:b.anchor?.y||0,t=boxHit(o,v,b.x-.58,b.x+.58,base,base+(b.ctype==='locker'?1.85:.98),b.z-.58,b.z+.58);
  if(t<hit){hit=t;target=b}
 }
 const pos=o.clone().addScaledVector(v,hit);
 if(!target&&(hit>=125||Math.abs(pos.x)>87||Math.abs(pos.z)>93||pos.y>18)){
  if(p.pin){p.pin=null;sound(540,.1,.12,'sine',260)}
  else notice('对准地面、设施或物资，按鼠标中键标记');
  return
 }
 const next=target?{x:target.x,z:target.z,y:target.aimY??1.2+(target.anchor?.y||0),target,name:hudContainerMeta(target).name}:{x:pos.x,z:pos.z,y:Math.max(.25,pos.y),name:'位置标记'};
 p.pin=p.pin&&dist(p.pin,next)<1.8?null:next;
 sound(p.pin?860:510,.14,.14,'sine',p.pin?1390:310)
}

// Painted concrete lane blocks create short crossings in the open approaches.
function roadworks(idx){
 const accent=zonePaint[idx],ink=0x18252c;
 const sites=[[3.65,59],[-3.85,51],[3.65,16],[-3.35,-35],[3.4,-56],[-3.85,-72]];
 for(const [x,z] of sites){
  if(solids.some(s=>s.lo<2&&x>s.l-2.2&&x<s.r+2.2&&z>s.t-1.6&&z<s.b+1.6)||
    spawns.some(b=>Math.abs(x-b.x)<3&&Math.abs(z-b.z)<2))continue;
  const plinth=block(x,z,3.46,.57,1.04,0x828988);solids.at(-1).vaultable=true;
  const cast=scenery("CastDivider",x,0,z,0,1.296,1.193,.925);
  if(cast)plinth.removeFromParent();
  for(const s of [-1,1]){
   if(!cast){
   cube(world,0x696f6f,x,.17,z+s*.29,3.46,.34,.25,s*.23);
   cube(world,ink,x,.75,z+s*.294,3.47,.39,.045);
   for(let i=-4;i<=4;i++)cube(world,accent,x+i*.36,.75,z+s*.322,.155,.338,.032,0,0,s*.47)}
   for(let k=0;k<5;k++)cube(world,0xbcaa71,x+1.46*s,.036,z+(k-2)*.54,.69,.019,.103,0,.4*s);
   const end=x+1.45*s;
   cube(world,ink,end,1.1,z,.26,.13,.26);
   rod(world,bmat(0xff932c),end,1.24,z,.123,.176,.123);
   rod(world,ink,end,1.35,z,.15,.04,.15)
  }
  shade(world,x,z,5,1.9)
 }
 // Break up long sightlines with signed overhead service routes outside the free shooting lane.
 for(const [z,sign] of [[38,'中控区   ↑   CORE'],[-27,'作业区   ↑   NORTH']]){
  if(solids.some(b=>b.lo<2&&Math.abs(b.z-z)<b.d/2+.8&&Math.abs(Math.abs(b.x)-5.1)<b.w/2+.9))continue;
  for(const side of [-1,1]){
   const a=side*5.1;
   block(a,z,.28,.45,5.25,ink);
   for(let i=0;i<4;i++)cube(world,accent,a,.35+.44*i,z,.31,.25,.47);
   for(let s of [-1,1])strut(world,ink,a,3.65,z+.1*s,a-1.36*side,5.1,z+.1*s,.108)
  }
  for(const y of [4.9,5.4])cube(world,ink,0,y,z,10.6,.158,.48);
  for(let i=-8;i<=8;i++)cube(world,ink,i*.625,5.15,z,.08,.76,.13,0,0,i%2?.81:-.81);
  for(const side of [-1,1]){
   label(0,5.18,z+side*.28,4.97,1.13,side===1?sign:'南部入口   ↑   SOUTH','#18343d','#f6dfb1',side===1?0:Math.PI)
  }
  for(let x of [-4.78,4.78]){
   cube(world,bmat(0xffe3ae),x,4.77,z,.6,.09,.28);
   lampGlow(x,4.74,z+.24,1.48,0xffbd72,.48,0,true)
  }
 }
}
// Find a clear route across the short axis, including clearance for the head and landing.
function vaultRoute(){
 if(practice||p.y||p.vy||p.slide||p.crouch||p.stamina<9||p.swap||task||aim||shoot||p.skillAnim||p.vault)return null;
 const fx=Math.sin(p.yaw),fz=-Math.cos(p.yaw);
 for(const b of solids){
  if(!b.vaultable||b.h>1.52||Math.abs(b.x-p.x)>3.4||Math.abs(b.z-p.z)>3.4)continue;
  const alongX=Math.abs(fx)>Math.abs(fz),sign=Math.sign(alongX?fx:fz);
  const size=alongX?b.w:b.d,side=alongX?b.d:b.w;
  const edge=((alongX?b.x-p.x:b.z-p.z)*sign)-size*.5;
  if(size>2.1||edge<.28||edge>1.16||Math.abs(alongX?b.z-p.z:b.x-p.x)>side*.5-.12)continue;
  const length=edge+size+.71,dx=alongX?sign*length:0,dz=alongX?0:sign*length;
  const x=p.x+dx,z=p.z+dz;
  if(Math.abs(x)>86.4||Math.abs(z)>92.4)continue;
  if(solids.some(q=>q!==b&&q.lo<b.h+2&&Math.min(x,p.x)<q.r+.38&&Math.max(x,p.x)>q.l-.38&&Math.min(z,p.z)<q.b+.38&&Math.max(z,p.z)>q.t-.38))continue;
  if(foes.some(e=>e.hp>0&&Math.hypot(e.x-x,e.z-z)<.86))continue;
  return {x:p.x,z:p.z,dx,dz,h:b.h,t:0,duration:.38+.06*length+.066*b.h}
 }
 return null
}
function vaultStep(d){
 const a=p.vault;
 a.t=Math.min(1,a.t+d/a.duration);
 const u=a.t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const phase=smooth((u-.11)/.77);
 p.x=a.x+a.dx*phase;p.z=a.z+a.dz*phase;
 p.y=(a.h+.08)*(smooth(u/.36)-smooth((u-.64)/.36));
 p.eye=1.62-.52*Math.sin(u*Math.PI);p.vy=0;
 p.carry=.8*Math.sin(Math.PI*u);p.speed=0;
 if(u>=1){
  p.vault=null;p.land=.24;p.y=0;p.carry=0;p.eye=1.62;
  sound(132,.12,.15,'triangle',48);sound(370,.13,.14,'noise');foot=.82
 }
}

let fieldLight;
function mountFieldLight(){
 // Leave a single cone in the scene to keep the shader set stable when switching.
 fieldLight=new T.SpotLight(0xfff1d7,0,22,.345,.76,1.5);
 fieldLight.position.set(.16,-.08,-.22);
 fieldLight.target.position.set(0,0,-7);
 cam.add(fieldLight,fieldLight.target)
}

// Shadows share the same alpha texture. Their order is immaterial (all are black).
// The same batching also covers repeated non-moving marker lamps.
function batchYardProps(){
 const sets=new Map();
 for(const mesh of world.children){
  if(!mesh.isMesh||!mesh.visible||mesh.isInstancedMesh)continue;
  if(!(mesh.material===shadowMat||mesh.material.isMeshBasicMaterial&&!mesh.material.map&&!mesh.material.transparent&&sharedGeoms.has(mesh.geometry)))continue;
  const key=mesh.geometry.id+'/'+mesh.material.id;
  if(!sets.has(key))sets.set(key,[]);
  sets.get(key).push(mesh)
 }
 for(const list of sets.values()){
  if(list.length<3)continue;
  const first=list[0],packed=new T.InstancedMesh(first.geometry,first.material,list.length);
  packed.castShadow=first.castShadow;packed.receiveShadow=first.receiveShadow;
  packed.frustumCulled=false;
  list.forEach((mesh,i)=>{mesh.updateMatrix();packed.setMatrixAt(i,mesh.matrix);mesh.removeFromParent()});
  world.add(packed)
 }
}
