let models=[],soldierBase,eliteBase,skillGroup,skillGadgets=[],hvtBase,relayBase,bombBase,vmLights=null,bulletGeo=new T.SphereGeometry(1,6,4),sparkMat=basic(0xffc462),flashMat=basic(0xffe697),smokeTex,bagsBase;
function rememberNodePose(node){
 if(node&&!node.userData.homePos){node.userData.homePos=node.position.clone();node.userData.homeRot=node.rotation.clone()}
 return node
}
function gunModel(idx,fit=save.fits[idx],display=false){
let pistol=idx===3;
let customWpn=typeof glbBank!=='undefined'?glbBank.customGuns?.[idx]:null;
let glbWpn=customWpn?customWpn.clone(true):(typeof cloneGLBAsset==='function'?cloneGLBAsset('weapons','Weapon_'+idx):null);
if(glbWpn){
let g=new T.Group();g.add(glbWpn);
let sightX=0,sightY=.105,opticZ=-.08,flashPos=new V(0,.03,-.32),reticle3D=null,has3DReticle=false;
if(!pistol){
const meta=mountGLBSockets(g,glbWpn,idx,fit);
sightX=meta.sightX||0;sightY=meta.sightY;opticZ=meta.opticZ??-.08;flashPos=meta.flashPos;reticle3D=meta.reticle3D||null;has3DReticle=!!meta.has3DReticle
}else{
g.updateMatrixWorld(true);
const inv=g.matrixWorld.clone().invert();
let trit=null;glbWpn.traverse(o=>{if(o.isMesh&&/tritium/i.test(o.material?.name||''))trit=o});
const wb=new T.Box3().setFromObject(trit||glbWpn);
if(!wb.isEmpty()){wb.applyMatrix4(inv);sightX=(wb.min.x+wb.max.x)*.5;sightY=trit?(wb.min.y+wb.max.y)*.5:Math.max(.055,wb.max.y-.01);flashPos.set(0,.035,-.19)}
const fSock=typeof findGLBChild==='function'?findGLBChild(glbWpn,'Socket_Flash'):null;
if(fSock){fSock.getWorldPosition(flashPos);flashPos.applyMatrix4(inv)}
}
const findPart=name=>rememberNodePose(typeof findGLBChild==='function'?findGLBChild(glbWpn,name):null);
const animBolt=findPart('Anim_Bolt'),animHandle=findPart('Anim_Handle'),animMag=findPart('Anim_Mag'),animShell=findPart('Anim_Shell');
if(!customWpn)stampGun(g,idx);
let armL=null,armR=null,arms=null;
if(!display){
arms=typeof cloneGLBAsset==='function'?cloneGLBAsset('weapons',pistol?'FPS_Arms_Pistol':'FPS_Arms_Rifle',false):null;
if(arms){
 g.add(arms);
 armL=rememberNodePose(typeof findGLBChild==='function'?findGLBChild(arms,'Arm_L'):arms.getObjectByName('Arm_L'));
 armR=rememberNodePose(typeof findGLBChild==='function'?findGLBChild(arms,'Arm_R'):arms.getObjectByName('Arm_R'))
}
g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.frustumCulled=false}})
}else{
g.traverse(o=>{if(o.isMesh)o.castShadow=false})
}
let flare=piece(g,'cone',flashMat,flashPos.x,flashPos.y,flashPos.z,.118,.27,.118,-Math.PI/2);flare.visible=false;
Object.assign(g.userData,{flare,fitted:fit?.join(),gunIdx:idx,sightX,sightY,opticZ,reticle3D,has3DReticle,animBolt,animHandle,animMag,animShell,arms,armL,armR,isGLB:true});
return g
}
let g=new T.Group(),metal=0x2d363c,black=0x141b20,grey=0x596365,stock=[0x474f50,0x28363d,0x7a7056,0x2f3a3f][idx],len=[.33,.185,.43,.02][idx],end=-.24-len;
let box=(...a)=>cube(g,...a),tube=(c,x,y,z,r,l)=>rod(g,c,x,y,z,r,l,r,Math.PI/2);
box(metal,0,0,-.095,.102,.118,.31);box(grey,0,.047,-.1,.104,.022,.27);
box(stock,0,-.046,-.11,.109,.032,.29);
box(black,0,-.115,.008,.077,.162,.096,-.27);
for(let s of [-1,1]){
box(black,s*.052,.01,-.1,.008,.029,.127);
box(grey,s*.056,.011,-.11,.011,.014,.082);
for(let i=0;i<4;i++)rod(g,black,s*.056,-.03,.015-i*.059,.012,.009,.012,0,0,1.57)}
if(!pistol){
tube(metal,0,-.004,.089,.072,.11);fitMeshes(g,idx,fit,len);
box(stock,0,0,-.24-len/2,.093,.1,len);
for(let i=0;i<len/.028;i++)for(let s of [-1,1])box(black,s*.047,0,-.255-i*.028,.004,.044,.016);
tube(black,0,.006,end-.072,.038,.154);
for(let i=0;i<(len+.27)/.02;i++)box(black,0,.066,.033-i*.02,.082,.016,.012);
box(0xe88c38,-.056,.01,.014,.005,.023,.015);box(0xe88c38,0,.065,-.006,.019,.005,.01);
}else{
box(metal,0,.035,-.134,.103,.083,.292);box(black,0,.09,-.26,.014,.031,.022);
for(let i of [-1,1])box(black,i*.032,.09,.004,.025,.03,.031)}
function arm(x,y,z,X,Y,Z){
let a=new V(x,y,z),b=new V(X,Y,Z),v=b.clone().sub(a);
let sleeve=rod(g,0x505b4c,(x+X)/2,(y+Y)/2,(z+Z)/2,.14,v.length(),.135);sleeve.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());
ball(g,0x20292b,X,Y,Z,.153,.157,.17);
for(let i=0;i<4;i++)box(0x353e3d,X-.048,Y-.02,Z-.054+i*.032,.065,.092,.029,0,0,-.2)}
if(!display){arm(.27,-.53,.36,.026,-.129,.037);arm(-.35,-.5,.19,-.036,-.068,pistol?-.035:-.27-len*.44);
gunDetails(g,idx)}batch(g);g.userData.fitted=fit?.join();g.traverse(o=>{if(o.isMesh)o.castShadow=false});
let flare=piece(g,'cone',flashMat,0,.002,pistol?-.34:end-(fit[1]===3?.48:.31),.118,.27,.118,-Math.PI/2);flare.visible=false;
g.userData.flare=flare;return g}
function soldier(elite=false){
let root=new T.Group(),torso=group(root,0,.91,0),suit=elite?0x2f3c42:0x545548,vest=0x1c2024,band=elite?0xff3421:0xff8a27,trim=elite?0x95372a:0x726851;
ball(torso,suit,0,.29,0,.63,.72,.41);cube(torso,vest,0,.31,0,.5,.49,.36);
cube(torso,trim,0,.295,.22,.45,.54,.21);cube(torso,vest,0,.29,.313,.4,.22,.064);
for(let j of [-1,0,1])cube(torso,trim,j*.145,.23,-.215,.119,.208,.092);
ball(torso,vest,0,.72,-.05,.365,.43,.345);ball(torso,0x444b47,0,.833,-.033,.42,.287,.407);
cube(torso,vest,0,.738,-.192,.355,.114,.099);cube(torso,0xd87633,0,.751,-.245,.28,.05,.018);
cube(torso,band,0,.421,-.193,.235,.057,.022);cube(torso,band,0,.389,.353,.236,.062,.019);
for(let i of [-1,1]){
ball(torso,suit,i*.306,.384,-.108,.215,.248,.484,.65);
ball(torso,band,i*.314,.365,-.14,.223,.156,.19);
ball(torso,vest,i*.224,.315,-.361,.166,.185,.493,0,.77*i);
ball(torso,vest,i*.203,.764,-.05,.067,.19,.135);
}
cube(torso,0x151c20,.102,.422,-.48,.121,.144,.751);
rod(torso,vest,.102,.431,-.889,.067,.311,.067,1.57);
cube(torso,vest,.103,.324,-.542,.089,.252,.119);
cube(torso,vest,.103,.524,-.466,.067,.095,.181);
if(elite){cube(torso,0x222427,0,.814,-.214,.226,.097,.174);for(let i of [-1,1])cube(torso,trim,i*.31,.475,-.03,.22,.115,.29)}
batch(torso);
for(let j of [-1,1]){let leg=group(root,j*.144,.94,0);
ball(leg,suit,0,-.239,0,.238,.597,.254);ball(leg,suit,0,-.65,.014,.223,.565,.236);
cube(leg,vest,0,-.5,-.081,.158,.18,.127);
cube(leg,vest,0,-.833,-.048,.207,.213,.315);batch(leg)}
shade(root,0,0,1.9,1.48);return root}
function buildSkillGadget(op){
const glbName=['Skill_0_Scanner','Skill_1_Injector','Skill_2_Throttle','Skill_3_Plate'][op];
const glbSkill=typeof cloneGLBAsset==='function'?cloneGLBAsset('weapons',glbName,false):null;
if(glbSkill){
let g=new T.Group();
if(Math.hypot(glbSkill.position.x,glbSkill.position.y,glbSkill.position.z)>.6)glbSkill.position.set(0,0,0);
g.add(glbSkill);
let part=null;
glbSkill.traverse(o=>{if(!part&&/holo|ring|radar|plunger|lever|cap|plate/i.test(o.name)&&o!==glbSkill)part=o});
if(part)part.userData.baseY=part.position.y;
if(!part&&op===0){
part=new T.Group();
const sb=new T.Box3().setFromObject(glbSkill),c=sb.getCenter(new V());
part.position.set(c.x,sb.max.y+.035,c.z);
let r1=new T.Mesh(new T.TorusGeometry(.062,.005,8,32),basic(0x66f2ff));r1.rotation.x=Math.PI/2;part.add(r1);
let r2=new T.Mesh(new T.TorusGeometry(.036,.0038,8,24),basic(0xd0ffff));r2.rotation.x=Math.PI/2;part.add(r2);
g.add(part)
}
g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;o.frustumCulled=false}});
g.userData.part=part;g.userData.isGLB=true;g.visible=false;return g
}
let g=new T.Group(),sleeveCol=[0x36474f,0x354d48,0x4a3d34,0x42443c][op],accent=[0x64dcff,0x58ffcb,0xff9442,0xffd262][op];
let arm=(ax,ay,az,hx,hy,hz)=>{
let a=new V(ax,ay,az),b=new V(hx,hy,hz),dir=b.clone().sub(a),len=dir.length();
let sl=rod(g,sleeveCol,(ax+hx)/2,(ay+hy)/2,(az+hz)/2,.132,len,.126);
sl.quaternion.setFromUnitVectors(new V(0,1,0),dir.clone().normalize());
for(let [t,r,h,c] of [[.74,.142,.055,0x1a2226],[.83,.138,.022,accent],[.91,.13,.042,0x232d32]]){
let m=a.clone().lerp(b,t),band=rod(g,c,m.x,m.y,m.z,r,h,r);
band.quaternion.setFromUnitVectors(new V(0,1,0),dir.clone().normalize())
}
ball(g,0x1d2529,hx,hy,hz,.142,.135,.152);
for(let i=0;i<4;i++)cube(g,0x2d373b,hx+.036,hy+.018-.024*i,hz-.038+.016*i,.078,.026,.042,0,.18,-.25);
cube(g,0x2a3438,hx+.045,hy+.052,hz+.025,.058,.032,.045,.2,.3,.35)
};
let part=new T.Group();
if(op===0){
arm(-.44,-.48,.28,-.06,-.05,-.02);
let wrist=group(g,-.035,.032,-.025);wrist.rotation.set(.34,.28,-.22);
cube(wrist,0x1b262e,0,0,0,.135,.046,.175);cube(wrist,0x526773,0,.024,0,.118,.012,.156);
cube(wrist,basic(0x164a5e),0,.031,0,.098,.006,.132);
for(let i=-2;i<=2;i++)cube(wrist,basic(i===0?0xd8ffff:0x5ce6ff),i*.016,.035,-.01,.008,.004,.095);
cube(wrist,0x2b3942,-.062,.028,-.06,.014,.055,.018);cube(wrist,basic(0x78f0ff),-.062,.06,-.06,.016,.016,.016);
part.position.set(-.032,.092,-.03);
let ring1=new T.Mesh(new T.TorusGeometry(.068,.0055,8,32),basic(0x66f2ff));ring1.rotation.x=Math.PI/2;part.add(ring1);
let ring2=new T.Mesh(new T.TorusGeometry(.041,.004,8,24),basic(0xc6ffff));ring2.rotation.x=Math.PI/2;part.add(ring2);
for(let j=0;j<4;j++){let tick=cube(part,basic(0x74f2ff),Math.cos(j*1.57)*.058,0,Math.sin(j*1.57)*.058,.018,.005,.005,0,-j*1.57);tick.castShadow=false}
ball(part,basic(0xe8ffff),0,0,0,.022,.022,.022);g.add(part)
}else if(op===1){
arm(-.42,-.46,.26,-.03,-.02,0);
let body=group(g,-.01,.02,-.01);body.rotation.set(.22,.14,-.48);
rod(body,0x26343a,0,0,0,.056,.23,.056);rod(body,0x8fa3aa,0,.095,0,.062,.038,.062);
rod(body,0x8fa3aa,0,-.095,0,.064,.034,.064);
rod(body,basic(0x49f7c2),0,.008,0,.046,.142,.046);rod(body,basic(0xd2fff0),0,.022,0,.024,.11,.024);
for(let i=-2;i<=2;i++)cube(body,0x162328,.026,i*.026,0,.01,.005,.026);
rod(body,0xc4d4da,0,-.132,0,.024,.052,.024);rod(body,basic(0x65ffcc),0,-.155,0,.034,.012,.034);
rod(part,0xbfd0d6,0,.145,0,.022,.075,.022);rod(part,0x26353b,0,.182,0,.054,.018,.054);
rod(part,basic(0x5dffcb),0,.193,0,.04,.009,.04);
body.add(part)
}else if(op===2){
arm(-.43,-.46,.26,-.035,-.03,0);
let pack=group(g,-.015,.018,-.015);pack.rotation.set(.28,.22,-.28);
cube(pack,0x232b31,0,0,0,.105,.185,.095);cube(pack,0x49565e,0,.01,.046,.082,.145,.014);
for(let i of [-1,1])rod(pack,0xc97b3e,i*.054,0,-.01,.02,.15,.02);
cube(pack,basic(0xff943b),0,.008,-.046,.064,.118,.014);cube(pack,basic(0xffe6bd),0,.008,-.05,.028,.092,.01);
for(let i=-1;i<=1;i++)cube(pack,0xff8c38,0,-.045+i*.026,.052,.068,.01,.006,0,0,.28);
part.position.set(0,.098,0);
cube(part,0x343f46,0,.02,0,.084,.036,.078);cube(part,basic(0xffa44c),0,.042,0,.058,.018,.052);
pack.add(part)
}else{
arm(-.45,-.45,.28,-.11,-.04,.02);
let carrier=group(g,.01,.015,-.02);carrier.rotation.set(.14,-.12,.06);
part.position.set(0,0,0);
cube(part,0x2f3a41,0,0,0,.27,.30,.036);cube(part,0x4d5b63,0,.01,.016,.235,.26,.014);
cube(part,0x171f24,0,0,-.018,.255,.285,.012);
for(let s of [-1,1]){
cube(part,0x232c32,s*.115,.12,0,.046,.065,.04,0,0,s*-.45);
cube(part,0xffcb57,s*.088,0,.023,.016,.21,.008)
}
cube(part,0xffcb57,0,.108,.023,.155,.018,.009);cube(part,basic(0xffe28a),0,.076,.024,.125,.012,.008);
cube(part,0x20292f,0,-.045,.024,.145,.085,.012);
for(let i=-1;i<=1;i++)cube(part,0x73838c,i*.042,-.045,.031,.022,.058,.008);
carrier.add(part)
}
g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false});
g.userData.part=part;g.visible=false;return g
}
function buildMissionProps(){
let boss=new T.Group(),torso=group(boss,0,1.03,0),suit=0x261d22,vest=0x15191e,gold=0xf2bc4e,red=0xc92e27;
ball(torso,suit,0,.32,0,.74,.82,.49);cube(torso,vest,0,.34,0,.59,.57,.43);
cube(torso,red,0,.33,.25,.53,.6,.24);cube(torso,gold,0,.46,-.22,.34,.065,.03);
cube(torso,basic(0xff3b30),0,.35,-.225,.19,.075,.025);
for(let j of [-1,0,1])cube(torso,gold,j*.17,.24,-.245,.13,.22,.098);
ball(torso,vest,0,.8,-.05,.42,.48,.4);cube(torso,0x2c3238,0,.92,-.04,.48,.26,.46);
cube(torso,gold,0,.97,-.24,.32,.055,.05);cube(torso,basic(0xff362b),0,.83,-.27,.31,.062,.024);
cube(torso,0x1d2328,-.14,.74,.22,.08,.48,.08);rod(torso,0x8d9aa1,-.14,1.18,.22,.022,.56,.022);
ball(torso,basic(0xff4133),-.14,1.47,.22,.065,.065,.065);
for(let i of [-1,1]){
ball(torso,suit,i*.38,.43,-.11,.28,.31,.54,.62);cube(torso,red,i*.4,.52,-.04,.28,.14,.34);
cube(torso,gold,i*.41,.58,-.04,.25,.045,.31);ball(torso,vest,i*.26,.34,-.39,.19,.21,.54,0,.75*i)
}
cube(torso,0x141a1e,.12,.45,-.55,.145,.17,.88);rod(torso,gold,.12,.46,-1.04,.082,.36,.082,1.57);
batch(torso);
for(let j of [-1,1]){
let leg=group(boss,j*.17,1.06,0);
ball(leg,suit,0,-.27,0,.28,.67,.3);ball(leg,suit,0,-.73,.015,.26,.63,.28);
cube(leg,gold,0,-.56,-.095,.185,.2,.145);cube(leg,vest,0,-.93,-.055,.24,.24,.35);batch(leg)
}
shade(boss,0,0,2.35,1.85);hvtBase=boss;

let glbRelay=typeof cloneGLBAsset==='function'?cloneGLBAsset('characters','Prop_Relay'):null;
if(glbRelay){
let g=new T.Group(),hasB=false;g.add(glbRelay);
g.traverse(o=>{
if(o.userData?.beacon)hasB=true;
else if(o.isMesh&&/screen|led|lamp|beacon/i.test(o.name+' '+o.material?.name)){o.userData.beacon=true;hasB=true}
});
if(!hasB){let lamp=ball(g,basic(0xff6b2e),0,1.95,0,.13,.13,.13);lamp.userData.beacon=true}
shade(g,0,0,1.8,1.8);relayBase=g
}else{
let rel=new T.Group();
cube(rel,0x232f36,0,.11,0,.92,.22,.92);cube(rel,0x3c4d56,0,.58,0,.64,.74,.54);
cube(rel,0x1a242a,0,.66,.28,.5,.46,.04);
for(let s of [-1,1])cube(rel,0xe3963e,s*.29,.58,0,.08,.68,.56);
rod(rel,0x7e9098,0,1.38,-.06,.09,.96,.09);
let dish=rod(rel,0xb9c7cc,0,1.62,.12,.54,.08,.54,1.05,.35);dish.castShadow=true;
rod(rel,0x51626b,0,1.95,-.06,.032,.65,.032);batch(rel);
let scr=cube(rel,basic(0xff8c42),0,.68,.305,.42,.28,.02),lamp=ball(rel,basic(0xff6b2e),0,2.29,-.06,.16,.16,.16);
scr.userData.beacon=lamp.userData.beacon=true;shade(rel,0,0,1.8,1.8);relayBase=rel
}

let glbBomb=typeof cloneGLBAsset==='function'?cloneGLBAsset('characters','Prop_Bomb'):null;
if(glbBomb){
let g=new T.Group(),hasB=false;g.add(glbBomb);
g.traverse(o=>{
if(o.userData?.beacon)hasB=true;
else if(o.isMesh&&/c4|led|det|beacon|charge/i.test(o.name+' '+o.material?.name)){o.userData.beacon=true;hasB=true}
});
if(!hasB){let charge=ball(g,basic(0xff3b28),0,1.02,.22,.12,.12,.12);charge.userData.beacon=true}
shade(g,0,0,2.3,1.8);bombBase=g
}else{
let bmb=new T.Group();
cube(bmb,0x3b473b,0,.34,0,1.46,.68,1.04);cube(bmb,0x20282a,0,.71,0,1.5,.08,1.08);
for(let s of [-1,1]){
cube(bmb,0xe39b3b,s*.54,.35,0,.12,.7,1.07);
rod(bmb,0x59665a,s*.31,.94,0,.34,1.16,.34,Math.PI/2);
piece(bmb,'cone',0xc9382b,s*.31,.94,-.69,.34,.26,.34,-Math.PI/2)
}
cube(bmb,0x242d33,0,.92,.22,.36,.24,.28);batch(bmb);
let charge=ball(bmb,basic(0xff3b28),0,1.08,.26,.15,.15,.15);charge.userData.beacon=true;
shade(bmb,0,0,2.3,1.8);bombBase=bmb
}
}
function spawnSonarWave(x,y,z,maxR=35){
let mesh=new T.Mesh(new T.TorusGeometry(1,.045,8,48),new T.MeshBasicMaterial({color:0x66f3ff,transparent:true,depthWrite:false}));
mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);fxGroup.add(mesh);
effects.push({mesh,maxR,time:.95,life:.95,ring:true})
}
function setVmLights(on){
 if(!vmLights)return;
 vmLights.visible=!!on
}
function buildModels(){
models=guns.map((_,i)=>gunModel(i));models.forEach(m=>weaponGroup.add(m));
if(!vmLights&&cam){
 vmLights=group(cam);
 const mk=(hex,intensity,dist,x,y,z)=>{const l=new T.PointLight(hex,intensity,dist,2);l.position.set(x,y,z);vmLights.add(l);return l};
 mk(0xd8eeff,1.28,.62,-.18,.23,.04);
 mk(0xfff1de,.92,.64,.22,.13,-.16);
 mk(0xffb478,.46,.58,0,-.22,-.18);
 vmLights.visible=false
}
skillGroup=group(cam);skillGroup.scale.setScalar(.34);skillGroup.visible=false;
skillGadgets=[0,1,2,3].map(buildSkillGadget);skillGadgets.forEach(m=>skillGroup.add(m));
soldierBase=soldier();eliteBase=soldier(true);buildMissionProps();
bagsBase=['Prop_SupplyCase','Prop_CoreSafe','Prop_LootDrop'].map((propName,i)=>{
const glbProp=typeof cloneGLBAsset==='function'?cloneGLBAsset('characters',propName):null;
if(glbProp){
let g=new T.Group();g.add(glbProp);if(i===0)caseStencil(g);
shade(g,0,0,i===2?1.55:2.1,i===2?1.15:1.42);return g
}
let color=[0x4b6050,0xb0702c,0x443b34][i],g=new T.Group();cube(g,color,0,.283,0,1.24,.53,.73);
for(let j of [-1,1]){cube(g,0x212c2c,j*.46,.294,0,.105,.57,.78);cube(g,0xc6c7a8,j*.3,.38,.376,.099,.149,.032)}
cube(g,0x212c2c,0,.38,0,1.27,.05,.75);cube(g,i===1?0xffad3e:0xb7d7c5,0,.556,0,.49,.025,.28);
cube(g,0x202a2c,0,.58,0,.29,.035,.06);batch(g);cube(g,basic(i===1?0xff9b30:0x72ffda),0,.419,.389,.35,.069,.028);
shade(g,0,0,2.2,1.46);return g});
smokeTex=tex(96,96,c=>{let p=c.createRadialGradient(48,48,1,48,48,48);p.addColorStop(0,'#fffe');p.addColorStop(1,'#fff0');c.fillStyle=p;c.fillRect(0,0,96,96)})
}
let ac,noise,master;
function audioOn(){try{if(!ac){ac=new AudioContext();master=ac.createGain();let limiter=ac.createDynamicsCompressor();limiter.threshold.value=-11;limiter.knee.value=8;limiter.ratio.value=6;limiter.attack.value=.003;limiter.release.value=.15;master.connect(limiter);limiter.connect(ac.destination);noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);let b=noise.getChannelData(0);for(let j=0;j<b.length;j++)b[j]=Math.random()*2-1}ac.resume()}catch{}}
function sound(f=440,len=.16,gain=.12,type='sine',last=f,delay=0,pan=0){
if(!ac||!save.vol)return;
let at=ac.currentTime+delay,src=type==='noise'?ac.createBufferSource():ac.createOscillator(),v=ac.createGain(),p=ac.createStereoPanner();
master.gain.value=save.vol*.008;
if(type==='noise'){src.buffer=noise;let q=ac.createBiquadFilter();q.type='lowpass';q.frequency.value=f;src.connect(q);q.connect(v)}
else{src.type=type;src.frequency.setValueAtTime(f,at);src.frequency.exponentialRampToValueAtTime(last,at+len);src.connect(v)}
p.pan.value=clamp(pan,-1,1);v.gain.setValueAtTime(gain,at);v.gain.exponentialRampToValueAtTime(.0001,at+len);v.connect(p);p.connect(master);if(type==='noise'){src.loop=true;src.start(at,Math.random()*.65)}else src.start(at);src.stop(at+len+.02)}
function ding(){sound(900,.12,.1);sound(1270,.18,.09,'sine',1270,.09)}
function puff(x,y,z,color,size=1.5,time=.48,up=1.25){
let mesh=new T.Sprite(new T.SpriteMaterial({map:mistTex||smokeTex,color,rotation:Math.random()*6.28,transparent:true,depthWrite:false}));mesh.position.set(x,y,z);fxGroup.add(mesh);effects.push({mesh,size,time,life:time,up,smoke:true})}
function line(a,b,color,time=.06){
let m=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),new T.LineBasicMaterial({color,transparent:true}));fxGroup.add(m);effects.push({mesh:m,time,life:time,line:true})}
function sparks(pos,n=6,power=3){fragments(pos,n,power)}
function clearFx(e){
 if(e.mesh.batch){
  const pool=fxSpare.get(e.mesh.batch.material);
  if(pool.length<e.mesh.batch.instanceMatrix.count)pool.push(e.mesh);
  return
 }
 e.mesh.removeFromParent();if(e.line||e.smoke||e.ring||e.kind==="burst")e.mesh.material.dispose();if(e.line||e.ring)e.mesh.geometry.dispose()}
function tickFX(d){
flameLight.intensity*=Math.exp(-d*30);blastLight.intensity*=Math.exp(-d*8);
if(Math.floor(elapsed*6)!==Math.floor((elapsed-d)*6))for(let e of exits)puff(e.x-2.7,.35,e.z,0x20e994,4,4,2.05);
for(let j=effects.length-1;j>=0;j--){let e=effects[j],m=e.mesh;e.life-=d;
if(e.life<=0){clearFx(e);effects.splice(j,1);continue}
if(e.kind){animateImpact(e,d);continue}
if(e.smoke){let k=e.life/e.time;m.position.y+=d*e.up;m.position.x+=d*.44;m.scale.setScalar(e.size*(1.25-k));m.material.opacity=.72*k}
else if(e.ring){let k=1-e.life/e.time,r=1+k*e.maxR;m.scale.set(r,r,1);m.material.opacity=(1-k)*.78}
else if(e.line)m.material.opacity=e.life/e.time;
else {e.vel.y-=d*9.8;m.position.addScaledVector(e.vel,d)}}
}
