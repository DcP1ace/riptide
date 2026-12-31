// Dynamic Raid Events (v4.0 Pillar 3): Field Bounty Hit-Squad Transponder,
// Conditional Fast-Extraction Point & C-130 Cargo Flyover + Parachute Royal Airdrop.
// Non-destructive: never mutates spawns/exits/fieldDoors/raidRooms/solids, never calls Math.random().
let raidEvents=null,eventGroup=null;
const _evtApi=(()=>{
 let evtSeed=0x51f15e7d;
 function evtRand(){
  evtSeed=(Math.imul(evtSeed,1664525)+1013904223)>>>0;
  return evtSeed/4294967296
 }
 function evtPick(arr){
  return arr[Math.floor(evtRand()*arr.length)%arr.length]
 }
 function evtWeighted(pairs){
  let total=0;for(const [,w] of pairs)total+=w;
  let roll=evtRand()*total;
  for(const [id,w] of pairs){if((roll-=w)<=0)return id}
  return pairs[pairs.length-1][0]
 }

 // Surveyed per-map sites (>8.8m..23.9m clear of solids, rooms, vaults, spawns, start & exits).
 const EVT_MAP_PLAN=[
  {
   bounty:{x:36,z:6,name:'东翼悬赏电台',yaw:-.65},
   fastExfil:{x:-76,z:0,name:'西岸装甲快艇栈台',kind:'boat',yaw:-Math.PI/2,code:'FAST EXFIL // BOAT'},
   drop:{x:-40,z:-18,name:'★ 皇家赤潮空投'}
  },
  {
   bounty:{x:-40,z:-30,name:'西裂解悬赏电台',yaw:.52},
   fastExfil:{x:76,z:34,name:'东湾装甲快艇栈台',kind:'boat',yaw:Math.PI/2,code:'FAST EXFIL // BOAT'},
   drop:{x:40,z:26,name:'★ 皇家赤潮空投'}
  },
  {
   bounty:{x:-18,z:24,name:'断桥中继悬赏台',yaw:2.6},
   fastExfil:{x:74,z:46,name:'东线重载装甲轨道车',kind:'rail',yaw:0,code:'FAST EXFIL // RAIL'},
   drop:{x:20,z:-56,name:'★ 皇家赤潮空投'}
  },
  {
   bounty:{x:-28,z:36,name:'南岭悬赏电台',yaw:2.45},
   fastExfil:{x:76,z:8,name:'东礁装甲快艇栈台',kind:'boat',yaw:Math.PI/2,code:'FAST EXFIL // BOAT'},
   drop:{x:16,z:-42,name:'★ 皇家赤潮空投'}
  }
 ];

 const signCache=new Map();
 let domeOuterGeo=null,domeInnerGeo=null,propBlurGeo=null,propBlurMat=null;
 function signMat(key,w,h,drawFn){
  if(!signCache.has(key)){
   signCache.set(key,new T.MeshLambertMaterial({map:tex(w,h,drawFn)}))
  }
  return signCache.get(key)
 }
 function signPlane(parent,key,pw,ph,tw,th,drawFn){
  const m=new T.Mesh(flat,signMat(key,tw,th,drawFn));
  m.scale.set(pw,ph,1);parent.add(m);return m
 }
 function glowSprite(parent,x,y,z,size,hex,opacity=.85){
  const mapTex=(typeof haloTex!=='undefined'&&haloTex)||(typeof smokeTex!=='undefined'&&smokeTex)||null;
  const sp=new T.Sprite(new T.SpriteMaterial({
   map:mapTex,color:hex,blending:T.AdditiveBlending,transparent:true,opacity,depthWrite:false,fog:false,toneMapped:false
  }));
  sp.position.set(x,y,z);sp.scale.setScalar(size);parent.add(sp);return sp
 }
 function evtPuff(x,y,z,color,size=1.5,time=.48,up=1.25){
  if(typeof fxGroup==='undefined'||!fxGroup||typeof effects==='undefined')return;
  const mapTex=(typeof mistTex!=='undefined'&&mistTex)||(typeof smokeTex!=='undefined'&&smokeTex)||null;
  const mesh=new T.Sprite(new T.SpriteMaterial({map:mapTex,color,rotation:evtRand()*6.283185,transparent:true,depthWrite:false}));
  mesh.position.set(x,y,z);fxGroup.add(mesh);
  effects.push({mesh,size,time,life:time,up,smoke:true})
 }
 function evtHasDogtag(){
  if(typeof p!=='object'||!p)return false;
  const all=[...(p.bag||[]),...(p.secure||[])];
  return all.some(it=>it&&(it.id==='dogtag'||it.name==='特勤身份牌'))
 }
 function scaleEvtItem(it){
  if(!it)return it;
  const copy={...it};
  if(copy.id==='rounds'||copy.gear==='ammo'||copy.gear==='repair'||copy.gear==='key'){
   return typeof syncAmmoValue==='function'?syncAmmoValue(copy):copy
  }
  if(typeof save==='object'&&save?.difficulty&&!copy.core&&!copy.issued)copy.v=Math.round(copy.v*1.8);
  return copy
 }
 function pickCatalogItem(id){
  const base=(typeof catalog!=='undefined'&&catalog.find(it=>it.id===id))||{id,name:id,v:5400,r:3};
  return scaleEvtItem(base)
 }
 function computeDurations(contents,spd=0.94){
  return contents.map(it=>{
   const cells=typeof area==='function'?area(it):1;
   return +(([0,.33,.46,.66,1.08,1.52][it.r||3]+.026*(cells-1))/spd).toFixed(3)
  })
 }

 // 1. Sculpted 3D Field Bounty Transponder (military comms table + orange/crimson transceiver + whip antenna + beacon)
 function buildBountyTransponder(x,z,yaw=0){
  const root=group(eventGroup,x,0,z);root.rotation.y=yaw;
  const body=group(root);
  const dark=0x1c262d,slate=0x374750,olive=0x465347,orangeHex=0xe46428,crimsonHex=0xc82924,silver=0x9fb0b6;
  // Ground tactical pad + crimson perimeter chevrons
  cube(body,0x222d34,0,.025,0,2.24,.05,1.64);
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8;
   cube(body,i%2?crimsonHex:orangeHex,Math.sin(a)*1.95,.032,Math.cos(a)*1.95,.44,.03,.14,0,a)
  }
  // Folding military field table legs & cross-braces
  for(const sx of [-.68,.68])for(const sz of [-.38,.38]){
   rod(body,dark,sx,.42,sz,.07,.84,.07,sz*.08,0,-sx*.06);
   cube(body,orangeHex,sx,.06,sz,.12,.1,.12)
  }
  strut(body,slate,-.66,.18,-.36,.66,.76,-.36,.045);
  strut(body,slate,.66,.18,.36,-.66,.76,.36,.045);
  cube(body,olive,0,.85,0,1.62,.07,.96);
  cube(body,dark,0,.89,0,1.66,.035,1.0);
  for(const sx of [-.81,.81])cube(body,orangeHex,sx,.87,0,.05,.085,1.02);
  // Heavy crate & power battery under table
  cube(body,0x35423b,-.36,.22,.04,.64,.38,.52);
  cube(body,orangeHex,-.36,.26,.31,.42,.07,.02);
  cube(body,0x26323a,.42,.18,-.05,.48,.30,.44);
  for(const s of [-.12,.12])rod(body,silver,.42+s,.35,-.05,.05,.06,.05);
  // Ruggedized orange/crimson AN/PRC transceiver unit on tabletop
  cube(body,crimsonHex,-.16,1.08,-.04,.74,.38,.52);
  cube(body,orangeHex,-.16,1.28,-.04,.70,.05,.48);
  cube(body,dark,-.16,1.08,.23,.66,.31,.04);
  for(let k=-2;k<=2;k++)cube(body,slate,-.16+k*.13,1.09,-.31,.05,.32,.04);
  for(let k=0;k<3;k++)rod(body,silver,.06+k*.075,.98,.26,.048,.04,.048,Math.PI/2);
  // Tactical handset & Aux frequency box
  cube(body,dark,.44,1.01,.05,.36,.22,.42);
  cube(body,orangeHex,.44,1.13,.05,.32,.03,.38);
  cube(body,0x151c20,.36,.95,.32,.14,.07,.24,0,.28,0);
  // Mast base + tall segmented whip antenna
  cube(body,dark,-.64,1.06,-.28,.22,.36,.22);
  rod(body,slate,-.64,1.62,-.28,.085,.92,.085);
  rod(body,silver,-.64,2.42,-.28,.046,.86,.046);
  rod(body,0xd7e3e8,-.64,3.04,-.28,.024,.58,.024);
  for(const y of [1.95,2.35])cube(body,orangeHex,-.64,y,-.28,.28,.035,.04);
  batch(body);

  const scr=signPlane(root,'evt_bounty_scr',.42,.21,256,128,(c,w,h)=>{
   c.fillStyle='#14080a';c.fillRect(0,0,w,h);
   c.strokeStyle='#ff5e48';c.lineWidth=6;c.strokeRect(5,5,w-10,h-10);
   c.fillStyle='#ff7b59';c.font='900 32px Consolas,Arial';c.textAlign='center';
   c.fillText('HIT // 16,000',w/2,46);
   c.strokeStyle='#ff3d2e';c.lineWidth=3.5;c.beginPath();
   for(let i=0;i<20;i++){const px=18+i*11.5,py=88+Math.sin(i*1.35)*18*(i%3?1:.4);i?c.lineTo(px,py):c.moveTo(px,py)}
   c.stroke()
  });
  scr.position.set(-.25,1.11,.255);

  const placard=signPlane(root,'evt_bounty_tag',1.18,.26,512,112,(c,w,h)=>{
   c.fillStyle='#1b0c0e';c.fillRect(0,0,w,h);
   c.fillStyle='#ff5a42';c.fillRect(0,0,w,12);c.fillRect(0,h-12,w,12);
   c.fillStyle='#ffd573';c.font='900 50px Consolas,"Microsoft YaHei",Arial';c.textAlign='center';
   c.fillText('BOUNTY // 悬赏电台',w/2,73)
  });
  placard.position.set(0,.68,.49);

  const beaconMat=new T.MeshBasicMaterial({color:0xff3b2f});
  const beaconMesh=ball(root,beaconMat,-.64,3.36,-.28,.19,.19,.19);
  beaconMesh.castShadow=false;
  const ledMesh=ball(root,beaconMat,.44,1.18,.22,.08,.08,.08);
  ledMesh.castShadow=false;
  const halo=glowSprite(root,-.64,3.36,-.28,2.6,0xff3b2f,.9);
  shade(root,0,0,2.7,2.1);
  return {root,beaconMat,beaconMesh,ledMesh,halo,scr}
 }

 // 2. Sculpted 3D Conditional Fast-Extraction Point (Boat Jetty + Assault Speedboat OR Heavy Armored Railcar)
 function buildFastExfilPoint(x,z,kind,yaw,codeLabel){
  const root=group(eventGroup,x,0,z);root.rotation.y=yaw;
  const body=group(root);
  const cyanHex=0x48e8ff,goldHex=0xf2ba49,dark=0x19252d,hull=0x263945,steelCol=0x495c66;
  // Illuminated Cyan-Gold perimeter ring (radius 3.6m, clear playable pad at center)
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12;
   cube(body,i%2?cyanHex:goldHex,Math.sin(a)*3.6,.036,Math.cos(a)*3.6,.64,.04,.19,0,a)
  }
  cube(body,0x20303a,0,.022,0,3.2,.044,3.2);
  for(const s of [-1.35,1.35]){
   cube(body,goldHex,s,.05,0,.12,.02,2.7);
   cube(body,cyanHex,0,.05,s,2.7,.02,.12)
  }
  // Strobe mast & FAST EXFIL sign board at back edge of pad
  rod(body,steelCol,-2.35,2.2,-1.6,.14,4.4,.14);
  cube(body,dark,-1.42,3.75,-1.6,1.96,.78,.11);
  cube(body,goldHex,-1.42,4.16,-1.6,2.0,.07,.13);
  for(const sx of [-2.35,2.35]){
   rod(body,dark,sx,.42,1.55,.24,.84,.24);
   cube(body,goldHex,sx,.76,1.55,.27,.12,.27)
  }

  const craft=group(root,0,0,-3.25);
  const craftBody=group(craft);
  if(kind==='rail'){
   // Heavy Armored Railcar / Tactical Draisine on steel rail bed
   cube(craftBody,0x2d353e,0,.04,0,6.6,.08,2.5);
   for(let k=-3;k<=3;k++)cube(craftBody,0x4b3d31,k*.95,.09,0,.28,.06,2.2);
   for(const sz of [-.76,.76])cube(craftBody,0x9fb0bc,0,.14,sz,6.5,.08,.11);
   for(const bx of [-1.85,1.85]){
    cube(craftBody,0x1a222a,bx,.38,0,1.45,.28,1.92);
    for(const wx of [-.46,.46])for(const wz of [-.86,.86]){
     rod(craftBody,0x12181e,bx+wx,.32,wz,.58,.16,.58,Math.PI/2)
    }
   }
   cube(craftBody,0x263646,0,.98,0,5.4,1.02,2.14);
   cube(craftBody,0x34495d,0,1.66,-.05,4.35,.62,1.92);
   cube(craftBody,goldHex,0,1.18,1.09,4.9,.14,.04);
   cube(craftBody,cyanHex,0,.72,1.09,4.4,.08,.04);
   // Cowcatcher plows & roof turret cupola
   for(const s of [-1,1]){
    piece(craftBody,'cone',0x202c37,s*2.95,.68,0,.95,.85,1.95,0,0,-s*Math.PI/2);
    cube(craftBody,goldHex,s*2.74,.54,0,.12,.22,2.04)
   }
   rod(craftBody,0x2b3d4e,0,2.12,0,1.35,.34,1.35);
   cube(craftBody,dark,0,2.32,0,.92,.12,.92);
   batch(craftBody);
   for(const sx of [-1.1,0,1.1]){
    const slit=cube(craft,basic(0x6cf4ff),sx,1.68,.98,.64,.16,.03);slit.castShadow=false
   }
   for(const s of [-1,1]){
    const hl=ball(craft,basic(0xfff1c2),s*2.72,1.04,.62,.18,.18,.12);hl.castShadow=false
   }
  }else{
   // Mooring timber/steel jetty + Armored Stealth Assault Speedboat (CB90 / RHIB interceptor)
   cube(body,0x3a4850,0,.12,-1.75,2.4,.18,1.45);
   for(let k=-2;k<=2;k++)cube(body,0x6e5a44,0,.22,-1.25-k*.24,2.26,.04,.18);
   // Speedboat hull
   cube(craftBody,hull,0,.44,0,5.2,.62,1.96);
   piece(craftBody,'cone',hull,3.05,.52,0,1.92,1.35,.64,0,0,-Math.PI/2);
   cube(craftBody,dark,0,.62,0,4.8,.28,2.18);
   cube(craftBody,goldHex,0,.58,1.11,4.2,.11,.04);
   cube(craftBody,cyanHex,.35,.42,1.02,3.6,.07,.04);
   // Armored pilot house & radar arch
   cube(craftBody,0x314754,.35,1.06,0,2.15,.68,1.52);
   cube(craftBody,0x172833,1.22,1.08,0,.48,.46,1.38,0,0,-.34);
   cube(craftBody,steelCol,-.72,1.62,0,.18,.68,1.46);
   cube(craftBody,goldHex,-.72,1.98,0,.32,.09,1.56);
   // Twin aft outboard/waterjet cowlings + bow gun shield
   for(const sz of [-.52,.52])cube(craftBody,0x182229,-2.68,.58,sz,.56,.74,.44);
   cube(craftBody,steelCol,1.95,.96,0,.38,.42,.72);
   rod(craftBody,dark,2.28,1.02,0,.07,.68,.07,0,0,Math.PI/2);
   batch(craftBody);
   const glass=cube(craft,basic(0x63f0ff),1.46,1.1,0,.06,.28,1.18,0,0,-.34);glass.castShadow=false;
   const mastLed=ball(craft,basic(0xffb84d),-.72,2.12,0,.14,.14,.14);mastLed.castShadow=false
  }
  batch(body);

  for(const side of [1,-1]){
   const sg=signPlane(root,'evt_exfil_'+kind,1.86,.66,512,176,(c,w,h)=>{
    c.fillStyle='#071821';c.fillRect(0,0,w,h);
    c.fillStyle='#4ef2ff';c.fillRect(0,0,w,14);
    c.fillStyle='#f5be4f';c.fillRect(0,h-14,w,14);
    c.fillStyle='#67f5ff';c.font='900 44px Consolas,Arial';c.textAlign='center';
    c.fillText(codeLabel,w/2,68);
    c.fillStyle='#ffe18c';c.font='bold 42px "Microsoft YaHei",Arial';
    c.fillText(kind==='rail'?'⚡ 装甲轨道闪撤':'⚡ 装甲快艇闪撤',w/2,132)
   });
   sg.position.set(-1.42,3.75,-1.6+side*.066);
   if(side<0)sg.rotation.y=Math.PI
  }

  const beaconMat=new T.MeshBasicMaterial({color:0x5ef2ff});
  const beaconMesh=ball(root,beaconMat,-2.35,4.52,-1.6,.24,.24,.24);
  beaconMesh.castShadow=false;
  const halo=glowSprite(root,-2.35,4.52,-1.6,3.2,0x5ef2ff,.95);
  shade(root,0,0,4.8,4.8);
  return {root,craft,beaconMat,beaconMesh,halo}
 }

 // 3. Sculpted 3D Twin-Turboprop C-130 Tactical Transport Aircraft
 function buildCargoAircraft(){
  if(!propBlurGeo){
   propBlurGeo=new T.RingGeometry(.22,1.62,28);
   propBlurMat=new T.MeshBasicMaterial({color:0xd8e8ef,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false})
  }
  const plane=group(eventGroup,0,62,120);
  const body=group(plane);
  const hull=0x394952,belly=0x232e35,crimson=0xc9312a,amber=0xf29b38,dark=0x141d23;
  // Fuselage + nose radome + stepped cockpit + upswept open cargo tail
  rod(body,hull,0,0,.4,2.55,10.8,2.45,Math.PI/2);
  cube(body,belly,0,-.72,.3,2.35,.72,10.2);
  ball(body,hull,0,-.12,-5.35,2.25,2.05,2.6);
  ball(body,dark,0,-.34,-6.55,1.28,1.12,1.35);
  cube(body,crimson,0,.22,-1.2,2.62,.32,9.4);
  // Open rear cargo ramp & upswept empennage
  rod(body,hull,0,.46,6.8,1.92,4.2,1.72,Math.PI/2-.16);
  cube(body,belly,0,-.48,5.65,1.88,.14,2.6,.34);
  // Vertical tailfin & high horizontal tailplane
  cube(body,hull,0,2.55,8.05,.32,3.4,2.35,-.22);
  cube(body,crimson,0,3.95,8.42,.35,.52,1.95,-.22);
  cube(body,amber,0,2.75,8.18,.36,.32,2.1,-.22);
  cube(body,hull,0,1.22,8.15,6.8,.22,1.65);
  // High main wing + twin turboprop nacelles + sponson landing gear pods
  cube(body,hull,0,1.18,-.45,18.6,.34,2.45);
  cube(body,crimson,0,1.20,-.95,18.2,.12,.42);
  for(const s of [-1,1]){
   cube(body,crimson,s*9.35,1.22,-.45,.28,.44,2.55);
   cube(body,belly,s*1.38,-.78,-.2,0.72,.82,3.6);
   for(const ex of [3.85,6.95]){
    rod(body,belly,s*ex,.96,-1.15,1.02,2.75,1.02,Math.PI/2);
    cube(body,amber,s*ex,.96,-2.22,1.06,.18,.28)
   }
  }
  batch(body);
  // Illuminated cockpit glass + navigation strobes + 4 spinning propellers
  const glass=cube(plane,basic(0x8cf4ff),0,.58,-5.15,1.58,.46,.92,.28);glass.castShadow=false;
  const rotors=[];
  for(const s of [-1,1]){
   const navCol=s<0?0xff3828:0x4effb8;
   ball(plane,basic(navCol),s*9.48,1.24,-.55,.32,.32,.32).castShadow=false;
   glowSprite(plane,s*9.48,1.24,-.55,2.4,navCol,.8);
   for(const ex of [3.85,6.95]){
    const hub=group(plane,s*ex,.96,-2.62);
    ball(hub,amber,0,0,-.12,.42,.42,.52);
    for(let b=0;b<4;b++){
     const a=b*Math.PI/2;
     cube(hub,dark,Math.cos(a)*.82,Math.sin(a)*.82,0,1.45,.16,.04,0,0,a)
    }
    const blur=new T.Mesh(propBlurGeo,propBlurMat);
    hub.add(blur);
    rotors.push(hub)
   }
  }
  ball(plane,basic(0xff3b28),0,-1.22,.2,.36,.36,.36).castShadow=false;
  glowSprite(plane,0,-1.22,.2,4.2,0xff482e,.95);
  plane.traverse(o=>{if(o.isMesh)o.castShadow=false});
  return {plane,rotors}
 }

 // 4. Sculpted 3D Dome Parachute + Suspension Rigging + Prop_AirdropPod
 function buildParachuteDrop(){
  if(!domeOuterGeo){
   domeOuterGeo=new T.SphereGeometry(3.15,18,10,0,Math.PI*2,0,Math.PI*.52);
   domeInnerGeo=new T.SphereGeometry(3.09,18,8,0,Math.PI*2,0,Math.PI*.52)
  }
  const rig=group(eventGroup,0,58,0);
  const rigPod=((typeof containerBases!=='undefined'&&containerBases?.airdrop)||buildProceduralContainer('airdrop')).clone();
  rig.add(rigPod);
  const podGlow=glowSprite(rigPod,0,1.35,0,3.2,0xff8e3c,.95);

  const canopyGroup=group(rig,0,6.15,0);
  const outer=new T.Mesh(domeOuterGeo,mat(0xd9412a));
  const inner=new T.Mesh(domeInnerGeo,new T.MeshLambertMaterial({color:0x331916,side:T.BackSide}));
  canopyGroup.add(outer,inner);
  // Blaze-orange tactical canopy ribs & apex vent collar
  const trim=group(canopyGroup);
  rod(trim,0xf49d37,0,3.08,0,1.15,.16,1.15);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,r=3.02;
   cube(trim,i%2?0xf59d3d:0x1f282e,Math.cos(a)*r*.72,2.05,Math.sin(a)*r*.72,.16,.12,2.25,-.62,Math.atan2(Math.cos(a),Math.sin(a)),0)
  }
  batch(trim);

  // 8 suspension rigging lines connecting canopy skirt to the airdrop pod harness
  const cords=group(rig);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   const tx=Math.cos(a)*3.08,tz=Math.sin(a)*3.08;
   const bx=Math.cos(a)*.52,bz=Math.sin(a)*.52;
   strut(cords,0xc8d3d8,bx,1.12,bz,tx,6.05,tz,.028)
  }
  batch(cords);
  return {rig,rigPod,canopyGroup,cords,podGlow}
 }

 // Deterministic 6-item Royal Crimson Airdrop loot table (Purple/Gold/Red + Grade 4-5 ammo/armor)
 function stockRoyalAirdrop(b,mapIdx){
  const hd=!!(typeof save==='object'&&save?.difficulty);
  const redId=evtWeighted([['ruby',32],['biocore',26],['crown',22],['server',12],['key',8]]);
  const goldId=evtWeighted([['bar',28],['compass',28],['aed',22],['watch',12],['chip',10]]);
  const armorTier=hd||evtRand()<.55?5:4;
  const helmTier=hd||evtRand()<.45?5:4;
  const ammoTier=hd||evtRand()<.68?5:4;
  const armorIt=scaleEvtItem(asItem(armorLine[armorTier-1]));
  const ammoIt=makeAmmoStack(ammoTier,ammoTier===5?48:60);
  const fifthIt=evtRand()<.58?scaleEvtItem(asItem(helmetLine[helmTier-1])):makeRepairKit(1);
  const sixthIt=evtRand()<.45?makeKeycard(mapIdx):pickCatalogItem(evtWeighted([['gpu',28],['dogtag',24],['tablet',18],['scope',16],['surgkit',14]]));
  b.contents=[pickCatalogItem(redId),pickCatalogItem(goldId),armorIt,ammoIt,fifthIt,sixthIt];
  b.durations=computeDurations(b.contents,0.92);
  b.found=0;b.progress=0;b.extra=false;b.rich=true;b.royalDrop=true
 }

 // Deterministic Hunter War-Case upgrade on the last defeated Crimson Hunter
 function upgradeHunterWarCase(lastHunter,mapIdx){
  let drop=lastHunter?.loot||bags.slice().reverse().find(b=>b.kind===2&&!b.hunterCase&&dist(b,lastHunter)<2.4);
  if(!drop){
   const [dx,dz]=safeSpot(lastHunter.x,lastHunter.z,.42);
   drop=newBag(dx,dz,2,'bossDrop')
  }
  if(drop.mesh)drop.mesh.removeFromParent();
  const tpl=(typeof containerBases!=='undefined'&&(containerBases.bossDrop||containerBases.weapon))||bagsBase[1];
  const warMesh=tpl.clone();
  warMesh.position.set(drop.x,drop.anchor?.y||0,drop.z);
  warMesh.visible=true;
  eventGroup.add(warMesh);
  glowSprite(warMesh,0,.95,0,2.4,0xff5942,.88);
  drop.mesh=warMesh;
  if(lastHunter)lastHunter.loot=drop;
  drop.ctype='bossDrop';
  drop.bossDrop=true;
  drop.hunterCase=true;
  drop.rich=true;
  drop.used=false;
  drop.rows=0;
  drop.meta={name:'★ 赤潮猎手战利品箱',code:'CRIMSON HUNTER WAR-CASE',short:'猎手战箱',icon:'★',color:'#ff6b57',speed:0.96};
  const useRed=!!(typeof save==='object'&&save?.difficulty)||evtRand()<.55;
  const trophyId=useRed?evtWeighted([['ruby',34],['biocore',28],['crown',22],['server',10],['key',6]]):evtWeighted([['bar',32],['compass',30],['aed',22],['watch',16]]);
  const gearIt=scaleEvtItem(asItem((evtRand()<.6?armorLine:helmetLine)[4-1]));
  drop.contents=[
   makeKeycard(mapIdx),
   pickCatalogItem('dogtag'),
   pickCatalogItem(trophyId),
   makeAmmoStack(5,45),
   gearIt
  ];
  drop.durations=computeDurations(drop.contents,0.96);
  drop.found=0;drop.progress=0;drop.extra=false;
  return drop
 }

 // Survey 2 flanking positions 34-42m from player in clear playable terrain
 function pickHunterSpawns(count=2){
  const chosen=[];
  const baseAng=Math.atan2(-p.x,-p.z);
  const offsets=[.55,-.58,1.18,-1.22,.18,1.82,-1.85,2.45,-2.48,3.1];
  const radii=[37.5,35.2,40.2];
  for(const off of offsets){
   if(chosen.length>=count)break;
   const a=baseAng+off;
   for(const r of radii){
    const cx=clamp(p.x+Math.sin(a)*r,-82,82),cz=clamp(p.z+Math.cos(a)*r,-88,88);
    const [sx,sz]=safeSpot(cx,cz,.58);
    const d=Math.hypot(sx-p.x,sz-p.z);
    if(d<34||d>42)continue;
    if(chosen.some(o=>Math.hypot(o[0]-sx,o[1]-sz)<10))continue;
    chosen.push([sx,sz]);break
   }
  }
  while(chosen.length<count){
   const dir=chosen.length%2?1:-1;
   const a=Math.atan2(-p.x||dir,-p.z||-1)+dir*.42*chosen.length;
   const [sx,sz]=safeSpot(clamp(p.x+Math.sin(a)*37,-82,82),clamp(p.z+Math.cos(a)*37,-88,88),.55);
   chosen.push([sx,sz])
  }
  return chosen
 }

 function startFlyover(dr){
  if(!dr||dr.triggered)return;
  dr.triggered=true;
  dr.flying=true;
  dr.planeY=62;
  dr.planeZ=120;
  dr.rumbleAt=typeof elapsed==='number'?elapsed:0;
  const built=buildCargoAircraft();
  dr.planeMesh=built.plane;
  dr.rotors=built.rotors;
  dr.planeMesh.position.set(dr.x,dr.planeY,dr.planeZ);
  sound(68,.55,.2,'sawtooth',52);
  sound(102,.52,.16,'triangle',78,.04);
  sound(1040,.12,.14,'sine',1480,.08);
  notice('✈ 战略运输机掠过上空 · 皇家赤潮空投正在伞降！','#ff9d42')
 }

 function init(mapIdx=0){
  if(typeof practice!=='undefined'&&practice){raidEvents=null;return null}
  if(typeof mobGroup==='undefined'||!mobGroup)return null;
  if(eventGroup&&eventGroup.parent)eventGroup.removeFromParent();
  eventGroup=group(mobGroup);
  const mIdx=clamp(Number(mapIdx)||0,0,EVT_MAP_PLAN.length-1);
  evtSeed=(0x51f15e7d^Math.imul(mIdx+1,0x9e3779b1))>>>0;
  const cfg=EVT_MAP_PLAN[mIdx];

  const [bx,bz]=safeSpot(cfg.bounty.x,cfg.bounty.z,.9);
  const bProps=buildBountyTransponder(bx,bz,cfg.bounty.yaw||0);
  const bountyObj={
   x:bx,z:bz,name:cfg.bounty.name,
   active:false,done:false,doneAt:-99,reward:16000,
   hunters:[],aliveCount:0,lastKilled:null,warCase:null,
   mesh:bProps.root,props:bProps
  };

  const [ex,ez]=safeSpot(cfg.fastExfil.x,cfg.fastExfil.z,.9);
  const eProps=buildFastExfilPoint(ex,ez,cfg.fastExfil.kind,cfg.fastExfil.yaw||0,cfg.fastExfil.code);
  const fastExfilObj={
   x:ex,z:ez,name:cfg.fastExfil.name,kind:cfg.fastExfil.kind,cost:3000,
   extracting:false,done:false,timer:2.5,dur:2.5,paid:0,usedDogtag:false,
   mesh:eProps.root,props:eProps
  };

  const [dx,dz]=safeSpot(cfg.drop.x,cfg.drop.z,.9);
  const dropObj={
   x:dx,z:dz,name:cfg.drop.name,dropAt:82,
   triggered:false,flying:false,released:false,descending:false,chuteActive:false,landed:false,
   planeY:62,planeZ:120,y:58,podY:58,curZ:dz,releaseStartZ:dz+16,
   collapse:0,rumbleAt:0,trailAt:0,smokeAt:0,smokeStep:0,
   planeMesh:null,rotors:null,chuteMesh:null,rigPod:null,canopyGroup:null,cords:null,flareMesh:null,bag:null
  };

  raidEvents={mapId:mIdx,bounty:bountyObj,fastExfil:fastExfilObj,drop:dropObj};
  return raidEvents
 }

 function consider(considerFn){
  if(!raidEvents||!p||(typeof practice!=='undefined'&&practice)||typeof considerFn!=='function')return;
  const b=raidEvents.bounty;
  if(b&&!b.active&&!b.done){
   considerFn(b,'bounty','启动赤潮悬赏电台 · 猎杀赏金 ⓒ 16,000',3.0,1.25)
  }
  const ex=raidEvents.fastExfil;
  if(ex&&!ex.extracting&&!ex.done){
   const hasDogtag=evtHasDogtag();
   considerFn(ex,'fastExfil',hasDogtag?'凭特勤身份牌免费闪撤 (2.5s)':'呼叫极速撤离 · ⓒ 3,000 (2.5s)',3.6,1.35)
  }
 }

 function interact(nodeInfo){
  if(!raidEvents||!nodeInfo||!p||(typeof practice!=='undefined'&&practice))return false;
  if(nodeInfo.kind==='bounty'){
   const b=raidEvents.bounty;
   if(!b||b.active||b.done)return true;
   b.active=true;
   b.activatedAt=elapsed;
   p.safe=false;
   const coords=pickHunterSpawns(2);
   b.hunters=coords.map(([hx,hz],idx)=>{
    const e=spawn(hx,hz,true,false);
    e.hunter=true;
    e.hunterTitle='★ 赤潮猎手';
    e.hunterCallsign=idx===0?'血鸦':'鬼影';
    e.hp=e.max=210;
    e.grade=save.difficulty?5:4;
    e.pen=save.difficulty?5:4;
    e.plate=armorLine[e.grade-1].dur;
    e.roamRadius=18;
    e.aware=25;
    e.last={x:p.x,z:p.z};
    e.goal={x:p.x,z:p.z};
    if(e.mesh){
     const tag=ball(e.mesh,basic(0xff2e24),-.14,1.62,.18,.075,.075,.075);
     tag.castShadow=false;
     glowSprite(e.mesh,-.14,1.62,.18,.85,0xff3528,.85)
    }
    return e
   });
   b.aliveCount=b.hunters.length;
   if(typeof spawnSonarWave==='function')spawnSonarWave(b.x,.35,b.z,24);
   sound(740,.15,.22,'sawtooth',980);
   sound(520,.19,.22,'sawtooth',890,.15);
   sound(1180,.24,.18,'triangle',610,.31);
   notice('⚠ 赤潮猎杀组已切入战区 · 歼灭两名猎手领 ⓒ 16,000 赏金！','#ff6b57');
   return true
  }
  if(nodeInfo.kind==='fastExfil'){
   const ex=raidEvents.fastExfil;
   if(!ex||ex.extracting||ex.done)return true;
   const hasDogtag=evtHasDogtag();
   if(!hasDogtag&&save.money<3000){
    sound(210,.14,.18,'sawtooth',155);
    sound(170,.18,.18,'sawtooth',128,.12);
    notice('账户余额不足 ⓒ 3,000（或携带特勤身份牌免费通行）','#ff755e');
    return true
   }
   p.safe=false;
   if(!hasDogtag){
    save.money-=3000;ex.paid=3000;ex.usedDogtag=false;persist()
   }else{
    ex.paid=0;ex.usedDogtag=true
   }
   ex.extracting=true;
   ex.timer=2.5;
   ex.dur=2.5;
   if(ex.kind==='rail'){
    sound(196,.42,.23,'sawtooth',190);
    sound(247,.44,.19,'sawtooth',240,.03);
    sound(680,.18,.14,'sine',1120,.14)
   }else{
    sound(146,.45,.24,'sawtooth',140);
    sound(185,.45,.20,'triangle',178,.02);
    sound(420,.26,.14,'sine',920,.12)
   }
   notice(hasDogtag?'⚡ 特勤身份牌验证通过 · 免费极速撤离启动 (2.5s)！':'⚡ 已支付 ⓒ 3,000 · 极速撤离接应启动 (2.5s)！','#5ef2ff');
   return true
  }
  return false
 }

 function triggerDrop(){
  if(!raidEvents?.drop||(typeof practice!=='undefined'&&practice))return false;
  const dr=raidEvents.drop;
  if(!dr.triggered){
   dr.dropAt=typeof elapsed==='number'?elapsed:0;
   startFlyover(dr)
  }
  return true
 }

 function tick(d){
  if(!raidEvents||!p||(typeof practice!=='undefined'&&practice)||mode==='home'||mode==='end')return;
  const t=elapsed;

  // 1. Bounty transponder beacon & Crimson Hunter settlement
  const b=raidEvents.bounty;
  if(b){
   const pulse=b.done?1:(.35+.65*Math.pow(.5+.5*Math.sin(t*(b.active?11:4.2)),3));
   if(b.props?.halo)b.props.halo.material.opacity=pulse*(b.active?.98:.78);
   if(b.active&&!b.done){
    let alive=0;
    for(const h of b.hunters){
     if(!h)continue;
     if(h.hp>0){
      alive++;
      h._evtWasAlive=true;
      if(h.aware<12){h.aware=12;h.last={x:p.x,z:p.z}}
     }else if(h._evtWasAlive){
      h._evtWasAlive=false;
      b.lastKilled=h
     }
    }
    b.aliveCount=alive;
    if(b.hunters.length>0&&alive===0){
     b.done=true;
     b.doneAt=t;
     save.money+=16000;
     persist();
     if(b.props?.beaconMat)b.props.beaconMat.color.setHex(0x65ffcc);
     if(b.props?.halo)b.props.halo.material.color.setHex(0x65ffcc);
     const lastH=b.lastKilled||b.hunters[b.hunters.length-1];
     b.warCase=upgradeHunterWarCase(lastH,raidEvents.mapId);
     ding();
     if(typeof discoverySound==='function')discoverySound(4);
     notice('★ 赤潮猎杀组全灭 · 赏金 +ⓒ 16,000 已汇入账户！','#ffd468')
    }
   }
  }

  // 2. Fast-Exfil craft idle motion, strobe & 2.5s countdown
  const ex=raidEvents.fastExfil;
  if(ex){
   const ep=.3+.7*Math.pow(.5+.5*Math.sin(t*(ex.extracting?14:3.6)),4);
   if(ex.props?.halo)ex.props.halo.material.opacity=ep*.95;
   if(ex.props?.craft){
    if(ex.kind==='boat'){
     ex.props.craft.position.y=Math.sin(t*2.1)*.055;
     ex.props.craft.rotation.z=Math.sin(t*1.55)*.022
    }else if(ex.extracting){
     ex.props.craft.position.y=Math.sin(t*36)*.008
    }
   }
   if(ex.extracting&&!ex.done){
    const gap=dist(p,ex);
    if(gap>4.5){
     ex.extracting=false;
     ex.timer=2.5;
     sound(320,.2,.14,'triangle',108);
     if(ex.paid>0){
      const refund=ex.paid;ex.paid=0;
      save.money+=refund;persist();
      notice('已离开极速撤离区 · 撤离中断，ⓒ '+fmt(refund)+' 已退还','#ffbc76')
     }else{
      notice('已离开极速撤离区 · 闪撤接应已中断','#ffbc76')
     }
    }else if(gap<=4.2){
     const prevSec=Math.ceil(ex.timer);
     ex.timer=Math.max(0,ex.timer-d);
     const nextSec=Math.ceil(ex.timer);
     if(nextSec!==prevSec&&nextSec>0){
      sound(760+(3-nextSec)*145,.11,.14,'sine',980+(3-nextSec)*145)
     }
     if(ex.timer<=0){
      ex.done=true;ex.extracting=false;ex.paid=0;
      const reason=ex.kind==='rail'?'已乘装甲轨道车完成极速撤离':'已乘快艇完成极速撤离';
      finish(true,reason);
      if(typeof beginAirlift==='function')beginAirlift(ex,p.foundValue);
      return
     }
    }
   }
  }

  // 3. C-130 Cargo Flyover & Parachute Royal Airdrop
  const dr=raidEvents.drop;
  if(dr){
   if(!dr.triggered&&t>=dr.dropAt){
    startFlyover(dr)
   }
   if(dr.flying&&dr.planeMesh){
    dr.planeZ-=38*d;
    dr.planeMesh.position.set(dr.x,dr.planeY,dr.planeZ);
    dr.planeMesh.rotation.z=Math.sin(t*1.7)*.024;
    if(dr.rotors)for(const r of dr.rotors)r.rotation.z+=d*44;
    if(t>=dr.rumbleAt){
     dr.rumbleAt=t+.26;
     const d3=Math.hypot(dr.x-p.x,dr.planeZ-p.z,dr.planeY);
     const gain=clamp(.15*(92/(d3+34)),.018,.15);
     const dop=1+clamp((dr.planeZ-p.z)/145,-.18,.22);
     const pan=clamp(Math.sin(Math.atan2(dr.x-p.x,p.z-dr.planeZ)-p.yaw),-.9,.9);
     sound(58*dop,.30,gain,'sawtooth',54*dop,0,pan);
     sound(87*dop,.28,gain*.82,'triangle',82*dop,.02,pan)
    }
    const releaseZ=clamp(dr.z+16,-90,108);
    if(!dr.released&&dr.planeZ<=releaseZ){
     dr.released=true;
     dr.descending=true;
     dr.chuteActive=true;
     dr.y=dr.podY=58;
     dr.releaseStartZ=dr.planeZ;
     dr.curZ=dr.planeZ;
     dr.trailAt=t;
     const ch=buildParachuteDrop();
     dr.chuteMesh=ch.rig;
     dr.rigPod=ch.rigPod;
     dr.canopyGroup=ch.canopyGroup;
     dr.cords=ch.cords;
     dr.chuteMesh.position.set(dr.x,58,dr.curZ);
     sound(165,.22,.16,'triangle',68);
     sound(310,.28,.11,'sine',140,.05)
    }
    if(dr.planeZ<=-120){
     dr.flying=false;
     dr.planeMesh.visible=false
    }
   }
   if(dr.descending&&dr.chuteMesh){
    dr.podY=Math.max(0,dr.podY-6.2*d);
    dr.y=dr.podY;
    const frac=1-dr.podY/58;
    dr.curZ=mix(dr.releaseStartZ,dr.z,Math.min(1,frac*1.35));
    const sway=Math.sin(t*2.15)*.075*clamp(dr.podY/10,0,1);
    dr.chuteMesh.position.set(dr.x,dr.podY,dr.curZ);
    dr.chuteMesh.rotation.set(sway*.6,Math.sin(t*.85)*.25,sway);
    if(t>=dr.trailAt){
     dr.trailAt=t+.34;
     evtPuff(dr.x,dr.podY+1.3,dr.curZ,0xff5238,1.35,1.1,1.5)
    }
    if(dr.podY<=0){
     dr.descending=false;
     dr.chuteActive=false;
     dr.landed=true;
     dr.collapse=.001;
     dr.smokeAt=t;
     dr.curZ=dr.z;
     dr.chuteMesh.position.set(dr.x,0,dr.z);
     dr.chuteMesh.rotation.set(0,0,0);
     if(dr.rigPod)dr.rigPod.visible=false;
     const tpl=(typeof containerBases!=='undefined'&&containerBases?.airdrop)||buildProceduralContainer('airdrop');
     const bagMesh=tpl.clone();
     bagMesh.position.set(dr.x,0,dr.z);
     eventGroup.add(bagMesh);
     const bag={
      x:dr.x,z:dr.z,kind:0,ctype:'airdrop',mesh:bagMesh,
      used:false,rich:true,royalDrop:true,
      meta:{name:'★ 皇家赤潮空投',code:'ROYAL CRIMSON AIRDROP',short:'皇家空投',icon:'✦',color:'#ff9d42',speed:0.92}
     };
     stockRoyalAirdrop(bag,raidEvents.mapId);
     bags.push(bag);
     dr.bag=bag;
     const flare=group(eventGroup,dr.x+.78,0,dr.z+.52);
     rod(flare,0xc82b24,0,.14,0,.09,.28,.09,.18,0,-.14);
     ball(flare,basic(0xff4a36),-.03,.30,.04,.11,.11,.11).castShadow=false;
     dr.flareHalo=glowSprite(flare,-.03,.34,.04,2.1,0xff4632,.95);
     dr.flareMesh=flare;
     for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      evtPuff(dr.x+Math.cos(a)*.95,.24,dr.z+Math.sin(a)*.95,0xcbbca5,2.2,.95,.9)
     }
     for(let i=0;i<3;i++){
      evtPuff(dr.x+.78,.35+i*.55,dr.z+.52,0xff4636,2.3,2.8,2.4)
     }
     sound(118,.34,.25,'triangle',36);
     sound(880,.15,.15,'sine',1340,.08);
     notice('✦ 皇家赤潮空投已着陆 · 红烟信标处可搜刮 6 件高阶金红战备！','#ff9d42')
    }
   }
   if(dr.landed){
    if(dr.collapse>0&&dr.collapse<1&&dr.chuteMesh){
     dr.collapse=Math.min(1,dr.collapse+d*.62);
     const k=dr.collapse*dr.collapse*(3-2*dr.collapse);
     if(dr.canopyGroup){
      dr.canopyGroup.position.y=mix(6.15,.18,k);
      dr.canopyGroup.scale.set(1+k*.18,mix(1,.08,k),1+k*.18)
     }
     if(dr.cords)dr.cords.scale.y=Math.max(.02,1-k);
     if(dr.collapse>=1)dr.chuteMesh.visible=false
    }
    if(dr.bag&&!dr.bag.used){
     if(t>=dr.smokeAt){
      dr.smokeAt=t+.44;
      evtPuff(dr.x+.78,.34,dr.z+.52,(dr.smokeStep++%2)?0xff4636:0xff7848,2.35,3.1,2.45)
     }
    }else if(dr.flareHalo){
     dr.flareHalo.visible=false
    }
   }
  }
 }

 // 4. M Tactical Map & Minimap Event Plotting (world-coordinate space inside paintMap)
 function drawMap(c,mini=false,mapIdx=0){
  if(!c)return;
  const playing=typeof mode!=='undefined'&&mode!=='home';
  if(playing&&typeof practice!=='undefined'&&practice)return;
  const mIdx=clamp(Number(mapIdx??(playing?p?.mapId:save?.map)??0)||0,0,EVT_MAP_PLAN.length-1);
  const live=playing&&raidEvents&&raidEvents.mapId===mIdx?raidEvents:null;
  const cfg=EVT_MAP_PLAN[mIdx];
  const ex=live?live.fastExfil:cfg.fastExfil;
  const b=live?live.bounty:cfg.bounty;
  const dr=live?live.drop:null;
  const t=typeof elapsed==='number'?elapsed:0;

  c.save();
  function diamond(x,z,sz,col){
   c.save();c.translate(x,z);c.rotate(.785);c.fillStyle=col;c.fillRect(-sz,-sz,sz*2,sz*2);c.restore()
  }
  function ring(x,z,r,fillCol,strokeCol,lw=.55){
   c.beginPath();c.arc(x,z,r,0,Math.PI*2);
   if(fillCol){c.fillStyle=fillCol;c.fill()}
   if(strokeCol){c.strokeStyle=strokeCol;c.lineWidth=lw;c.stroke()}
  }

  // Fast Exfil (#5ef2ff)
  if(ex&&!ex.done){
   ring(ex.x,ex.z,5.0,'rgba(94,242,255,0.18)','#5ef2ff99',mini?.5:.65);
   diamond(ex.x,ex.z,mini?1.85:2.25,'#5ef2ff');
   diamond(ex.x,ex.z,mini?.82:1.05,'#ffd257')
  }

  // Bounty Transponder (#ff6b57)
  if(b){
   const bCol=b.done?'#65ffcc':b.active?'#ff4436':'#ff6b57';
   ring(b.x,b.z,4.0,b.done?'rgba(101,255,204,0.12)':'rgba(255,107,87,0.17)',bCol+'aa',mini?.48:.6);
   diamond(b.x,b.z,mini?1.65:2.05,bCol)
  }

  // C-130 Flyover + Descending/Landed Royal Airdrop (#ff9d42)
  if(dr){
   if(dr.flying){
    c.save();
    c.setLineDash([2.4,2.0]);c.strokeStyle='#ff9d4288';c.lineWidth=mini?.5:.65;
    c.beginPath();c.moveTo(dr.x,92);c.lineTo(dr.x,-92);c.stroke();
    c.setLineDash([]);
    if(Math.abs(dr.planeZ)<=94){
     c.translate(dr.x,dr.planeZ);
     c.fillStyle='#ffd275';
     c.beginPath();c.moveTo(0,-3.2);c.lineTo(2.9,1.8);c.lineTo(0,.8);c.lineTo(-2.9,1.8);c.closePath();c.fill()
    }
    c.restore()
   }
   if(dr.descending||(dr.landed&&(!dr.bag||!dr.bag.used))){
    const pr=3.6+1.8*((t*1.4)%1);
    ring(dr.x,dr.z,pr,'rgba(255,157,66,0.18)','#ff9d42cc',mini?.55:.72);
    diamond(dr.x,dr.z,mini?1.95:2.35,'#ff9d42');
    ring(dr.x,dr.z,mini?.85:1.05,'#fff2c6',null)
   }
  }

  // Live Crimson Hunter Radar Pings (#ff3d33)
  const hunters=live?.bounty?.active&&!live.bounty.done?foes.filter(e=>e.hunter&&e.hp>0):[];
  for(const h of hunters){
   const pulseR=2.2+2.3*((t*1.85)%1);
   ring(h.x,h.z,pulseR,'rgba(255,62,48,0.18)','#ff4c3ecc',mini?.5:.65);
   ring(h.x,h.z,mini?1.6:2.0,'#ff3d33',null);
   diamond(h.x,h.z,mini?.75:.95,'#ffd257')
  }

  // Crisp full-map text labels (!mini)
  if(!mini){
   c.textAlign='center';c.font='bold 5.0px "Microsoft YaHei"';c.shadowColor='#000';c.shadowBlur=4;
   if(ex&&!ex.done){c.fillStyle='#5ef2ff';c.fillText('⚡ 极速撤离',ex.x,ex.z-5.6)}
   if(b){
    c.fillStyle=b.done?'#65ffcc':'#ff6b57';
    c.fillText(b.done?'✓ 悬赏已结':b.active?'⚔ 猎杀交战':'📡 悬赏台',b.x,b.z-5.0)
   }
   if(dr&&(dr.descending||(dr.landed&&(!dr.bag||!dr.bag.used)))){
    c.fillStyle='#ff9d42';
    c.fillText(dr.descending?'✦ 皇家空投(伞降)':'✦ 皇家空投',dr.x,dr.z-5.3)
   }
   for(const h of hunters){
    c.fillStyle='#ff5847';
    c.fillText('☠ 赤潮猎手',h.x,h.z-3.5)
   }
  }
  c.restore()
 }

 // 5. Clean Non-Intrusive HUD Waypoints, Hunter Tags, Event Pills & Fast-Exfil Countdown
 function drawHUD(c,W,H,X,Y,proj,goal,rect,txt){
  if(!raidEvents||!p||(typeof practice!=='undefined'&&practice)||!c)return;
  const cx=typeof X==='number'?X:W/2,cy=typeof Y==='number'?Y:H/2;
  const rectFn=typeof rect==='function'?rect:(x,y,w,h,col='#08151bd6')=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const txtFn=typeof txt==='function'?txt:(s,x,y,n=15,col='#f5faff',align='left',weight=600)=>{
   c.font=weight+' '+n+'px "Microsoft YaHei",Arial';c.textAlign=align;c.fillStyle=col;
   c.shadowColor='#000';c.shadowBlur=4;c.fillText(s,x,y);c.shadowBlur=0
  };
  const projFn=typeof proj==='function'?proj:(q,h)=>{
   const v=new V(q.x,h,q.z).project(cam);
   return {x:cx*(1+v.x),y:cy*(1-v.y),ok:v.z<1&&v.z>0&&Math.abs(v.x)<.89&&Math.abs(v.y)<.82}
  };
  const goalFn=typeof goal==='function'?goal:null;

  const {bounty:b,fastExfil:ex,drop:dr}=raidEvents;

  // World-space directional goals
  if(goalFn){
   if(ex&&!ex.done&&(ex.extracting||evtHasDogtag()||dist(p,ex)<66)){
    goalFn(ex,'⚡ '+(ex.kind==='rail'?'极速轨道撤离':'极速快艇撤离'),'#5ef2ff',2)
   }
   if(b&&!b.active&&!b.done&&dist(p,b)<60){
    goalFn(b,'📡 悬赏电台','#ff6b57',3)
   }
   if(b?.active&&!b.done){
    for(const h of b.hunters)if(h&&h.hp>0){
     if(dist(p,h)>=16)goalFn(h,'☠ 赤潮猎手','#ff5242',2)
    }
   }
   if(dr){
    if(dr.descending){
     goalFn({x:dr.x,z:dr.z,y:Math.min(dr.podY+1.5,26)},'✦ 皇家空投 '+Math.ceil(dr.podY)+'m','#ff9d42',1)
    }else if(dr.landed&&dr.bag&&!dr.bag.used&&dist(p,dr)<95){
     goalFn(dr,'✦ 皇家赤潮空投','#ff9d42',1)
    }
   }
  }

  // On-screen Crimson Hunter tactical callout tag
  if(b?.active&&!b.done){
   for(const h of b.hunters)if(h&&h.hp>0&&dist(p,h)<48){
    const pt=projFn(h,2.36);
    if(pt.ok&&!(ads>.62&&Math.abs(pt.x-cx)<120&&Math.abs(pt.y-cy)<100)){
     txtFn('☠ '+(h.hunterTitle||'★ 赤潮猎手'),pt.x,pt.y-23,13.5,'#ff5e4d','center',800)
    }
   }
  }

  // Non-intrusive top-right event status pills (stacked cleanly below task/story box)
  const pills=[];
  if(b?.active&&!b.done){
   const alive=b.hunters.filter(h=>h&&h.hp>0).length;
   pills.push(['⚔ 赤潮猎杀组　'+alive+' / 2 存活','#ff5c4a','+ⓒ 16,000'])
  }else if(b?.done&&elapsed-b.doneAt<9){
   pills.push(['✓ 悬赏赏金已汇入','#65ffcc','+ⓒ 16,000'])
  }
  if(dr){
   if(dr.descending){
    pills.push(['✦ 皇家空投伞降中','#ff9d42',Math.ceil(dr.podY)+' m'])
   }else if(dr.flying){
    pills.push(['✈ 战略运输机掠空','#ff9d42','空投进场'])
   }else if(dr.landed&&dr.bag&&!dr.bag.used){
    pills.push(['✦ 皇家赤潮空投已着陆','#ff9d42',Math.round(dist(p,dr))+' m'])
   }
  }
  let py=p.story?195:129;
  for(const [labelTxt,col,rightTxt] of pills){
   rectFn(W-252,py,217,27,'#07151ce6');
   rectFn(W-252,py,3,27,col);
   txtFn(labelTxt,W-240,py+18,12.5,col,'left',700);
   if(rightTxt)txtFn(rightTxt,W-43,py+18,12,'#e9f6fb','right',700);
   py+=32
  }

  // Fast-Exfil 2.5s Countdown Bar (sits cleanly at center-lower evac slot when active)
  if(ex?.extracting&&!ex.done&&(typeof extract==='undefined'||extract<=0)){
   const gap=dist(p,ex),paused=gap>4.2;
   const barCol=paused?'#ffbc68':'#5ef2ff';
   const prog=clamp(1-ex.timer/(ex.dur||2.5),0,1);
   const by=cy+117;
   rectFn(cx-172,by,344,62,'#041821ee');
   rectFn(cx-172,by,3,62,barCol);
   txtFn(paused?'⚠ 请回到撤离圈内 (4.2m)':'⚡ 极速撤离  /  '+ex.name,cx-154,by+26,15,paused?barCol:'#f5faff','left',700);
   txtFn(ex.timer.toFixed(1)+' s',cx+154,by+27,21,barCol,'right',800);
   for(let i=0;i<32;i++){
    rectFn(cx-154+i*9.65,by+42,7.4,6,i<prog*32?barCol:'#63d8ec33')
   }
  }
 }

 return {init,consider,interact,tick,triggerDrop,drawMap,drawHUD}
})();
function initRaidEvents(mapIdx){return _evtApi.init(mapIdx)}
function considerRaidEvents(consider){return _evtApi.consider(consider)}
function interactRaidEvent(nearNode){return _evtApi.interact(nearNode)}
function tickRaidEvents(d){return _evtApi.tick(d)}
function triggerAirDropNow(){return _evtApi.triggerDrop()}
function drawRaidEventsMap(c,mini,mapIdx){return _evtApi.drawMap(c,mini,mapIdx)}
function drawRaidEventsHUD(c,W,H,X,Y,proj,goal,rect,txt){return _evtApi.drawHUD(c,W,H,X,Y,proj,goal,rect,txt)}
