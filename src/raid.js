let p,elapsed=0,foes=[],activeMixers=[],bags=[],raidRelays=[],raidBomb=null,raidVault=null,nearNode=null,effects=[],grenades=[],held=new Set(),shoot=false,aim=false,ads=0,near=null,extract=0,alerts=[],hitTime=0,hitType='',damageTime=0,damageDir=0,smoke=0,last=0,foot=0,weapon=0,firing=0,task=null,scanAt=-100,streak=0,drag=null;
const BOSS_TITLES=['铁潮·港务督军','赤焰·裂解重装长','夜枭·铁道装甲官','神盾·孤岛卫戍长'];
const vaultSpecs=[
{x:-26,z:-32,name:'港务机密金库',code:'VAULT // 01'},
{x:-18,z:12,name:'催化剂机密室',code:'VAULT // 02'},
{x:22,z:-6,name:'装甲押运金库',code:'VAULT // 03'},
{x:20,z:-12,name:'深海原型机密室',code:'VAULT // 04'}
];
const activeGun=()=>weapon?guns[3]:p.primary,hasCore=()=>p.bag.some(i=>i.core),timer=t=>String(Math.floor(Math.max(0,t)/60)).padStart(2,'0')+':'+String(Math.floor(Math.max(0,t)%60)).padStart(2,'0');
const getMapMeta=(i=p?.mapId??save.map??0)=>typeof currentMap==='function'?currentMap(i):{id:'foghaven',num:'01',name:'雾港码头',en:'FOGHAVEN / 08:00',code:'FOGHAVEN / 08:00',start,core,exits,relays:[{x:-32,z:16,name:'A库中继站'},{x:32,z:-23,name:'B库中继站'}],sabotage:{x:0,z:-13,name:'中控军火架'},bossPos:{x:2.5,z:-9},guards:[[0,22],[19,30],[-31,12],[-28,34],[36,7],[-9,-5,1],[5,-13,1],[0,-21],[30,-21],[-29,-29],[12,-41],[40,-35],[-44,-10],[20,-14]],hardGuards:[[26,29],[-20,24],[7,8,1],[-14,-35,1],[37,16,1],[27,-30,1]],labels:[[-32,16,'A 仓库'],[32,-23,'B 仓库'],[0,-3,'中控站','#ff9149'],[-44,-40,'西岸栈桥','#65ffcc'],[42,17,'东侧闸口','#65ffcc'],[0,55,'南入口'],[0,-54,'北堆场']],footprints:[[0,-7,22,18],[-32,16,20,19],[32,-23,20,19]],theme:{mapFloor:'#24383f',mapWall:'#586f77',accent:'#ff9149'}};
const getTaskMeta=(i=p?.taskId??save.task??0)=>typeof currentTask==='function'?currentTask(i):[{id:0,num:'01',name:'黑匣回收',base:9000,short:'从中控区带出加密黑匣'},{id:1,num:'02',name:'信标架设',base:11500,short:'激活 2 处战区中继信标'},{id:2,num:'03',name:'斩首行动',base:13500,short:'击倒战区重装指挥官'},{id:3,num:'04',name:'样本搜集',base:10500,short:'单局带出高估价物资'},{id:4,num:'05',name:'爆破清剿',base:14500,short:'引爆军火点并击倒 4 名守卫'},{id:5,num:'06',name:'极速突围',base:12500,short:'3分30秒内携战利品撤离'}][i]||({id:0,num:'01',name:'黑匣回收',base:9000,short:'从中控区带出加密黑匣'});
const taskGoalLoot=()=>save.difficulty?22000:12000;
function taskDone(win=true){
if(!p||!win)return false;
switch(p.taskId||0){
case 0:return hasCore();
case 1:return (p.uplinks||0)>=2;
case 2:return !!p.bossDown;
case 3:return haul().found>=taskGoalLoot();
case 4:return !!p.sabotaged&&p.kills>=4;
case 5:return elapsed<=210&&p.kills>=2&&haul().count>=3;
default:return hasCore()}
}
function notice(msg,color='#edf7fb'){alerts.unshift({msg,color,at:elapsed});alerts.length=Math.min(3,alerts.length)}
function newBag(x,z,kind=0,ctype='supply',yaw=0,anchor=null){
if(!practice&&!anchor)[x,z]=safeSpot(x,z,kind===2?.32:.52);
const isBossDrop=kind===2&&ctype==='bossDrop';
const tpl=kind===1?bagsBase[1]:isBossDrop?(containerBases?.bossDrop||bagsBase[1]):kind===2?bagsBase[2]:(containerBases?.[ctype]||bagsBase[0]);
let mesh=tpl.clone();mesh.position.set(x,anchor?.y||0,z);if(yaw)mesh.rotation.y=yaw;
if(kind===2&&!isBossDrop)mesh.scale.set(.84,.67,.81);
mobGroup.add(mesh);
const bag={x,z,kind,ctype:kind===1?'core':isBossDrop?'bossDrop':kind===2?'drop':ctype,mesh,used:false,bossDrop:isBossDrop,rich:isBossDrop||ctype==='safe'||ctype==='airdrop'||(!kind&&(z<-18||Math.abs(x)>42))};
if(anchor)bag.anchor=anchor;
bags.push(bag);return bag}
function safeSpot(x,z,r=.42){
const hit=(px,pz)=>solids.some(b=>b.lo<2.8&&px>b.l-r&&px<b.r+r&&pz>b.t-r&&pz<b.b+r);
if(!hit(x,z))return [x,z];
for(let d=1;d<=11;d++)for(let a=0;a<8;a++){let px=clamp(x+Math.cos(a*.785)*d,-84,84),pz=clamp(z+Math.sin(a*.785)*d,-90,90);if(!hit(px,pz))return [px,pz]}
return [x,z]
}
function buildRiggedEnemy(strong,boss){
const pack=typeof glbBank!=='undefined'?glbBank.characters:null;
if(!pack)return null;
const rigSrc=pack.byName.get('Char_Rig')||pack.byName.get(boss?'Char_Boss':strong?'Char_Elite':'Char_Guard');
if(!rigSrc)return null;
const mesh=cloneSkinned(rigSrc);
if(Math.hypot(mesh.position.x,mesh.position.y,mesh.position.z)>.6)mesh.position.set(0,0,0);
const want=boss?'Mesh_Boss':strong?'Mesh_Elite':'Mesh_Guard';
const variants=['Mesh_Guard','Mesh_Elite','Mesh_Boss'];
let foundVariant=false;
mesh.traverse(o=>{if(variants.includes(o.name))foundVariant=true});
if(foundVariant){
mesh.traverse(o=>{if(variants.includes(o.name)){const show=o.name===want;o.traverse(c=>{c.visible=show})}})
}
dressRig(mesh,boss?2:strong?1:0);
mesh.userData.heavyArmor=!!boss;
const rootWrap=new T.Group();rootWrap.add(mesh);
const shadow=shade(rootWrap,0,0,boss?2.3:1.9,boss?1.8:1.48);
shadow.userData.baseScale=shadow.scale.clone();
const mixer=new T.AnimationMixer(mesh),actions={};
for(const clip of (pack.animations||[])){
const act=mixer.clipAction(carryClip(clip,mesh));
if(clip.name==='Death'){
 act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;
 for(const [prop,modeKey] of [['FallFront','front'],['FallLeft','left'],['FallRight','right'],['FallHead','head']]){
  const fa=mixer.clipAction(carryClip(clip,mesh,modeKey));
  fa.setLoop(T.LoopOnce,1);fa.clampWhenFinished=true;actions[prop]=fa
 }
}
else if(clip.name==='Flinch'){act.setLoop(T.LoopOnce,1);act.clampWhenFinished=false}
else act.setLoop(T.LoopRepeat,Infinity);
if(clip.name==='Walk')for(const side of flankClips(clip,mesh))actions[side.name]=mixer.clipAction(side);
actions[clip.name]=act
}
activeMixers.push(mixer);
const idle=actions.Idle||Object.values(actions)[0]||null;
if(idle){idle.play();mixer.update(((foes.length*.19)%1.1)+.01)}
return {mesh:rootWrap,mixer,actions,shadow,animState:idle?'Idle':''}
}
function setEnemyAnim(e,name,fade=.16,rate=1){
if(!e.mixer||!e.actions)return;
const next=e.actions[name];if(!next)return;
next.timeScale=rate;
if(e.animState===name)return;
const prev=e.actions[e.animState];
next.reset();
if(prev&&/^(Walk|Advance|Strafe|Run)/.test(name)&&/^(Walk|Advance|Strafe|Run)/.test(e.animState)){
 // Run starts in mid-stance. The other clips start at initial contact.
 const plant=n=>n==='Run'?0:n==='Walk'?.28:n==='Advance'?.255:.265;
 const offset=(name==='Run'||e.animState==='Run')&&!e.mixer.getRoot().userData.customChar?plant(name)-plant(e.animState):0;
 const phase=prev.time/prev.getClip().duration+offset;
 next.time=next.getClip().duration*((phase+1)%1)
}
if(!/^(Death|Fall|Flinch)/.test(name))next.enabled=true;
next.play();
if(prev&&prev!==next)prev.crossFadeTo(next,fade,false);
e.animState=name
}
function spawn(x,z,strong=false,boss=false){
[x,z]=safeSpot(x,z);
let rigged=buildRiggedEnemy(strong,boss),mesh,mixer=null,actions=null,animState='';
if(rigged){mesh=rigged.mesh;mixer=rigged.mixer;actions=rigged.actions;animState=rigged.animState}
else{let base=boss&&hvtBase?hvtBase:strong?eliteBase:soldierBase;mesh=base.clone()}
mesh.position.set(x,0,z);mobGroup.add(mesh);
let hp=boss?310+save.difficulty*60:(strong?155:90)+save.difficulty*18;
const foe={...enemySupply(strong,boss),x,z,mesh,mixer,actions,shadow:rigged?.shadow,animState,hp,max:hp,strong:strong||boss,boss,bossTitle:boss?(BOSS_TITLES[p?.mapId??save?.map??0]||BOSS_TITLES[0]):'',roamRadius:boss?4.5:5,home:{x,z},yaw:Math.random()*6.28,goal:{x,z},aware:0,wait:Math.random(),fire:.87,burst:0,walk:0,flinch:0,last:{x,z},dead:0,stride:1,seen:false};
foes.push(foe);return foe
}
function setRelayActive(mesh){
mesh.traverse(o=>{
if(!o.userData?.beacon)return;
if(o.material?.isMeshStandardMaterial){o.material=o.material.clone();o.material.color.setHex(0x5dffcb);o.material.emissive.setHex(0x45f5be);o.material.emissiveIntensity=1.6}
else o.material=basic(0x5dffcb)
})
}
function clearTempVaults(){
for(let i=solids.length-1;i>=0;i--)if(solids[i].tempVault)solids.splice(i,1);
if(typeof grid!=='undefined')grid.length=0;
raidVault=null
}
function seedVaultSafe(b,slotIdx,mapIdx){
const mult=save.difficulty?1.8:1;
const golds=catalog.filter(it=>it.r===4),reds=catalog.filter(it=>it.r===5);
const pick=arr=>{const it=arr[Math.floor(Math.random()*arr.length)];return {...it,v:Math.round(it.v*mult)}};
const topTier=clamp(4+(mapIdx>=2||save.difficulty||slotIdx?1:0),4,5);
b.contents=slotIdx===0?[
 pick(reds),
 pick(golds),
 asItem(armorLine[topTier-1]),
 makeAmmoStack(5,36+mapIdx*6),
 pick(golds)
]:[
 pick(mapIdx>=2||Math.random()<.45?reds:golds),
 pick(golds),
 asItem(helmetLine[topTier-1]),
 makeAmmoStack(4,48),
 makeRepairKit(1)
];
if(save.difficulty){b.contents[2].v=Math.round(b.contents[2].v*1.8)}
b.durations=b.contents.map(it=>[0,.62,.81,1.04,1.49,2.04][it.r]+.045*(area(it)-1));
b.found=0;b.progress=0;b.extra=false;b.rich=true;b.vaultLoot=true
}
function buildRaidVault(mapIdx){
const spec=vaultSpecs[mapIdx]||vaultSpecs[0],cx=spec.x,cz=spec.z;
const root=group(mobGroup,cx,0,cz),wallCol=0x26343d,trimCol=0x182228,frameCol=0x485b66,goldCol=0xe5a93c;
cube(root,0x1b262d,0,.04,0,4.48,.08,4.48);
cube(root,goldCol,0,.085,2.16,2.1,.02,.16);
cube(root,wallCol,0,1.52,-2.04,4.4,3.04,.34);
for(let s of [-1,1]){
cube(root,wallCol,s*2.04,1.52,0,.34,3.04,4.4);
cube(root,wallCol,s*1.55,1.52,2.04,1.3,3.04,.34);
cube(root,trimCol,s*2.15,1.54,2.15,.22,3.08,.22);
cube(root,trimCol,s*2.15,1.54,-2.15,.22,3.08,.22);
cube(root,goldCol,s*.94,1.36,2.21,.12,2.72,.08);
cube(root,0x1f2b33,s*.88,.11,-.82,1.32,.14,.86)
}
cube(root,wallCol,0,2.86,2.04,1.84,.36,.36);
cube(root,trimCol,0,3.08,0,4.62,.22,4.62);
cube(root,frameCol,0,3.21,0,3.9,.1,3.9);
const signTex=tex(512,112,c=>{
c.fillStyle='#131d23';c.fillRect(0,0,512,112);
c.fillStyle='#f0b142';c.fillRect(0,0,512,12);c.fillRect(0,100,512,12);
c.font='900 56px Consolas,Arial';c.textAlign='center';c.fillStyle='#ffd878';c.fillText(spec.code+' · SECURE',256,74)
});
const sign=new T.Mesh(flat,new T.MeshLambertMaterial({map:signTex}));
sign.position.set(0,2.86,2.24);sign.scale.set(2.1,.44,1);root.add(sign);
const interiorLamp=cube(root,basic(0xffe3a1),0,2.92,-.35,1.9,.05,1.5);interiorLamp.castShadow=false;
const dome=ball(root,basic(0xff3d2e),0,3.34,2.02,.24,.2,.24);dome.userData.beacon=true;
cube(root,0x19232a,1.24,1.32,2.23,.34,.48,.1);
const readerScr=cube(root,basic(0xff4736),1.24,1.38,2.29,.22,.16,.02);readerScr.userData.beacon=true;
const readerLed=ball(root,basic(0xff3628),1.24,1.17,2.29,.07,.07,.04);readerLed.userData.beacon=true;
const doorMesh=group(root,0,0,2.03);
cube(doorMesh,0x354650,0,1.34,0,1.84,2.66,.22);
cube(doorMesh,0x1d282f,0,1.34,0,1.62,2.38,.25);
for(let k=-2;k<=2;k++)cube(doorMesh,k%2?goldCol:0x232f37,k*.3,1.05,.13,.16,.44,.03);
rod(doorMesh,0x95a7b0,.46,1.34,.15,.22,.05,.22,Math.PI/2);
const doorStrip=cube(doorMesh,basic(0xff4736),0,2.26,.14,1.28,.07,.02);doorStrip.userData.beacon=true;
shade(root,0,0,5.6,5.6);
const addSolid=(x,z,w,d,lo,h)=>{const b={x,z,w,d,l:x-w/2,r:x+w/2,t:z-d/2,b:z+d/2,lo,h,tempVault:true};solids.push(b);return b};
addSolid(cx,cz-2.04,4.4,.34,0,3.05);
addSolid(cx-2.04,cz,.34,4.4,0,3.05);
addSolid(cx+2.04,cz,.34,4.4,0,3.05);
addSolid(cx-1.55,cz+2.04,1.3,.34,0,3.05);
addSolid(cx+1.55,cz+2.04,1.3,.34,0,3.05);
addSolid(cx,cz,4.5,4.5,2.88,3.24);
const doorSolid=addSolid(cx,cz+2.04,1.84,.32,0,2.68);
if(typeof grid!=='undefined')grid.length=0;
const safes=[];
for(const [slotIdx,sx] of [[0,-.88],[1,.88]]){
const sm=(containerBases?.safe||bagsBase[1]).clone();sm.position.set(cx+sx,.15,cz-.82);mobGroup.add(sm);
const bag={x:cx+sx,z:cz-.82,kind:0,ctype:'safe',mesh:sm,used:false,rich:true,vaultLoot:true};
seedVaultSafe(bag,slotIdx,mapIdx);
bags.push(bag);safes.push(bag)
}
raidVault={x:cx,z:cz+2.12,cx,cz,mapId:mapIdx,name:spec.name,code:spec.code,open:false,slide:0,mesh:root,doorMesh,doorSolid,safes}
}
function canSwipe(v){return v&&!v.open&&dist(p,v)<3.1&&p.z>=v.z&&visible(p,{x:v.cx,z:v.cz+2.35},p.eye+p.y,1.35)}
function findVaultKeycard(mapIdx=p?.mapId??0){
if(!p)return null;
const all=[...(p.bag||[]),...(p.secure||[])];
return all.find(o=>o&&o.id==='key'&&!o.gear)||all.find(o=>o&&o.gear==='key'&&o.mapId===mapIdx&&(o.uses||0)>0)||null
}
// The element can change before the corresponding pointerlockchange is dispatched.
// Serialize the two transitions so fast F taps cannot consume a stale unlock as Esc.
let releasingView=false,requestingView=false,viewLocked=false,unlockTimer=0;
function releaseForSearch(){
 // A quick double press should keep the same capture. Let the panel paint first.
 clearTimeout(unlockTimer);
 unlockTimer=setTimeout(()=>{unlockTimer=0;if(mode==='search')releaseView()},48)
}
function releaseView(){
 if(requestingView||releasingView)return;
 if(document.pointerLockElement===view){releasingView=true;document.exitPointerLock()}
}
function lock(){
 clearTimeout(unlockTimer);unlockTimer=0;
 if(requestingView||releasingView||document.pointerLockElement===view||!view.requestPointerLock)return;
 requestingView=true;
 try{view.requestPointerLock()?.catch(()=>{requestingView=false})}catch{requestingView=false}
}
function resetKeys(){held.clear();aim=shoot=false;drag=null;if(p)clearMotion()}
function startRaid(test=null){
if(mode!=='home'||airlift)return;
let kit=test?.i??save.kit,g=tune(kit,test?.fit);if(!test&&save.money<fee(kit))return armory();
audioOn();
let mapIdx=test?0:(save.map||0),taskId=test?0:(save.task||0);
if(!renderer||!soldierBase){try{initWorld()}catch(err){console.error(err);return toast('无法启动 3D，请开启浏览器图形加速后刷新')}}
if(typeof buildMap==='function')buildMap(mapIdx);else if(typeof syncMapMeta==='function')syncMapMeta(mapIdx);
clearTempVaults();
let m=getMapMeta(mapIdx);
if(test)Object.assign(start,{x:0,z:49});else if(typeof syncMapMeta==='function')syncMapMeta(mapIdx);
for(const e of foes)e.mesh.traverse(o=>o.skeleton?.dispose());
flameLight.intensity=blastLight.intensity=0;mirrorLast=lastShade=-1;
prepareParts();practice=test;syncFieldGun(kit,g.fit);mobGroup.clear();activeMixers.length=0;effects.forEach(clearFx);effects=[];fxGroup.clear();bags=[];foes=[];grenades=[];alerts=[];raidRelays=[];raidBomb=null;raidVault=null;nearNode=null;
if(skillGroup)skillGroup.visible=false;
let startPen=plannedAmmoTier(),bonusMed=test?0:(typeof hideoutBonusHeals==='function'?hideoutBonusHeals():0);
p={...start,floor:0,pen:startPen,issuedPen:startPen,freeReserve:guns[kit].cap*4,safe:true,y:0,eye:1.62,vy:0,hp:100,armor:g.armor,stamina:100,operator:save.operator,skillAt:-100,skillCooldown:0,burst:0,sideKick:0,lastShot:-2,heals:g.heal+save.meds+bonusMed,nades:2,bag:[],kit,yaw:0,pitch:practice?0:-.093,primary:g,ammo:[g.cap,15],reserve:[guns[kit].cap*4,60],kills:0,eliteKills:0,bossKills:0,vaultsOpened:0,medOrRepairUsed:0,run:false,step:0,bob:0,crouch:false,swap:.34,recoil:0,fovKick:0,boltKick:0,shellClinks:0,tacSprint:0,tacPool:2.8,tacPose:0,tacPending:0,tacFromX:false,lastShiftTap:-9,inspect:0,inspectFlip:false,pumpAt:-9,barrelHeat:0,smokeNext:0,vmPos:0,vmVel:0,vmPitch:0,vmPitchVel:0,vmRoll:0,vmRollVel:0,strafeTilt:0,swayX:0,swayY:0,wasAim:false,mapId:mapIdx,taskId,uplinks:0,bossDown:false,sabotaged:false,skillAnim:null,shieldFlash:0};
if(typeof initRaidTactics==='function')initRaidTactics();
if(practice){p.x=0;p.z=49;practice.grade=3;p.gear={};p.secure=[];setupTargets()}else initGear();weapon=elapsed=extract=firing=ads=damageTime=hitTime=foot=0;near=nearNode=task=null;scanAt=-100;resetDoors();
if(!practice){
for(let s of spawns)newBag(s.x,s.z,0,s.ctype||'supply',s.yaw||0);
stockRooms();
newBag(core.x,core.z,taskId===0?1:0,taskId===0?'core':'safe');if(taskId!==0)bags.at(-1).rich=true;
(m.guards||[[-46,48],[48,46],[-36,18],[38,22],[-58,-20],[36,-26,1],[-22,-64]]).forEach(a=>spawn(...a));
if(save.difficulty)(m.hardGuards||[[-26,40,1],[56,-8,1],[20,-64,1]]).forEach(a=>spawn(...a));
let bp=m.bossPos||{x:2.8,z:-9};
const bossFoe=spawn(bp.x,bp.z,true,true);
bossFoe.bossTitle=BOSS_TITLES[mapIdx]||BOSS_TITLES[0];bossFoe.roamRadius=4.5;
const bg1=spawn(bp.x-2.6,bp.z+1.8,true),bg2=spawn(bp.x+2.6,bp.z-1.8,true);
bg1.coreGuard=bg2.coreGuard=true;bg1.roamRadius=bg2.roamRadius=5.2;
if(taskId===1&&relayBase){
for(let r of (m.relays||[{x:-54,z:24,name:'西货运中继站'},{x:54,z:-34,name:'东港区中继站'}])){
let [rx,rz]=safeSpot(r.x,r.z,.55),mesh=relayBase.clone();mesh.position.set(rx,0,rz);mobGroup.add(mesh);
raidRelays.push({x:rx,z:rz,name:r.name||'战术信标',done:false,mesh})
}}
if(taskId===4&&bombBase){
let sb=m.sabotage||{x:0,z:-13.2,name:'中控军火架'},[bx,bz]=safeSpot(sb.x,sb.z,.65),mesh=bombBase.clone();
mesh.position.set(bx,0,bz);mobGroup.add(mesh);
raidBomb={x:bx,z:bz,name:sb.name||'敌方军火点',armed:false,blown:false,timer:0,beep:0,mesh}
}
buildRaidVault(mapIdx);
beginChapter();
if(typeof initRaidEvents==='function')initRaidEvents(mapIdx);
fieldFocus();
if(typeof warmSearchUI==='function')warmSearchUI();
save.meds=0;save.money-=fee(kit);if(save.money<fee(kit))save.kit=0;persist()}
$('modal').hidden=$('home').hidden=$('toast').hidden=true;view.hidden=hud.hidden=false;
mode='play';resetKeys();resize();lock();warmReports(kit);stageLoadout();last=performance.now();cameraTick(0);sound(210,.23,.14,'triangle',680);
notice((practice?'港区试射场':m.name+' · '+getTaskMeta(taskId).name)+'　·　F 交互　·　中键标记　·　M 地图','#8ef5d1')
}
function leave(){
endAirlift();if(typeof setVmLights==='function')setVmLights(false);
mode='home';$('home').hidden=false;$('modal').hidden=view.hidden=hud.hidden=true;homeUI()
}
function finish(win,reason){
if(mode==='end'||mode==='home')return;
stopMoving();mode='end';opened=null;resetKeys();releaseView();
const summary=haul(win);let kept=summary.keep,loot=summary.found,done=win&&taskDone(true),ct=getTaskMeta(p.taskId),bonus=done?(typeof bounty==='function'?bounty(p.taskId):9000):0;
if(done&&Array.isArray(save.doneTasks)&&!save.doneTasks.includes(p.taskId))save.doneTasks.push(p.taskId);
for(const it of kept)if(typeof syncAmmoValue==='function')syncAmmoValue(it);
for(const it of kept.map(({x,y,rot,carried,...rest})=>rest)){
if(it.id==='rounds'&&typeof packLoadoutAmmo==='function')packLoadoutAmmo(it.r,it.count||MAX_AMMO_STACK,true);
else save.stash.push(it)
}
if(win){save.wins++;save.money+=bonus;save.best=Math.max(save.best,loot+bonus);ding()}
else sound(155,.86,.3,'triangle',37);
save.raids++;save.kills+=p.kills;save.history.unshift({win,gun:guns[p.kit].name,map:getMapMeta(p.mapId).name,task:ct.name,time:timer(elapsed),kills:p.kills,loot:loot+bonus});save.history.length=Math.min(7,save.history.length);
if(!practice&&typeof recordTraderRaid==='function')recordTraderRaid({win,mapId:p.mapId,kit:p.kit,fitted:!!save.fits[p.kit]?.some(Boolean),kills:p.kills,eliteKills:p.eliteKills||0,bossKills:p.bossKills||0,vaultsOpened:p.vaultsOpened||0,vaults:p.vaultsOpened||0,medOrRepairUsed:p.medOrRepairUsed||0,heals:p.medOrRepairUsed||0,loot,rawLoot:loot,taskId:p.taskId,taskDone:done});
const hideoutHtml=!practice&&typeof onHideoutRaidEnd==='function'?(onHideoutRaidEnd(win)||''):'';
const trophyHtml=!practice&&typeof recordTrophyRaid==='function'?(recordTrophyRaid(win,kept,{bossKills:p.bossKills||0,kills:p.kills,mapName:getMapMeta(p.mapId).name,hp:p.hp})||''):'';
p.storyResult=(closeChapter(win)||'')+hideoutHtml+trophyHtml;persist();
p.foundValue=loot;debrief(win,reason,summary,bonus,ct)}
function pause(which='pause'){
if(practice)return quitTrial();
if(mode==='home'||mode==='end')return;
stopMoving();opened=null;mode=which;resetKeys();releaseView();
if(which==='map')return brief();
if(which==='bag')return inventory();
dialog('行动暂停','PAUSED','<p>'+getMapMeta(p.mapId).name+'　 /　剩余 '+timer(480-elapsed)+'　 /　击倒 '+p.kills+'</p><div class="actions">'+btn('战术地图',"pause(\'map\')")+btn('背包',"pause(\'bag\')")+btn('系统设置','settings()')+btn('放弃行动','surrender()')+'</div>',btn('继续行动','resume()','primary'))}
function surrender(){dialog('放弃本次行动？','ABORT','<p>普通背包与穿戴装备将遗失，保险箱物资保留。</p>',btn('取消','pause()')+btn('确认放弃',"finish(false,\'已放弃本次行动\')",'primary'))}
function resume(){if(mode==='home'||mode==='end')return;stopMoving();opened=null;mode='play';$('modal').hidden=true;resetKeys();last=performance.now();lock()}
function availableAmmoTiers(){
if(!p)return [1];
return levels.filter(r=>r===p.pen?(p.ammo[0]+ammoReserveFor(r)>0):ammoReserveFor(r)>0)
}
function switchAmmoTier(targetR,fromUI=false){
if(!p||practice)return false;
if(task){const m='请先完成当前动作';fromUI?feedback(m):notice(m);return false}
const rr=clamp(Math.round(targetR),1,5);
if(weapon!==0){weapon=0;p.burst=0;p.recoil=0;p.swap=.18}
if(rr===p.pen&&p.ammo[0]>0){const m='当前已装填 '+ammoLine[rr-1].name;fromUI?feedback(m):notice(m,tiers[rr][2]);return false}
if(ammoReserveFor(rr)<=0){const m='背包中暂无 '+ammoLine[rr-1].name;fromUI?feedback(m):notice(m,'#ff866b');return false}
if(fromUI&&typeof packOpen==='function'&&packOpen())resume();
let w=p.primary,mag=w.fit?.[3]||0,dur=+(w.load*1.08).toFixed(3);
p.inspect=0;p.tacSprint=0;
task={t:'reload',toPen:rr,left:dur,dur,mag,dry:true,gunIdx:p.kit};
reloadFoley(0,mag,p.kit,true);
notice('正在换装 '+ammoLine[rr-1].name+'…',tiers[rr][2]);
return true
}
function cycleAmmoTier(){
if(!p||practice)return false;
if(task){notice('请先完成当前动作');return false}
const order=[1,2,3,4,5].map(k=>((p.pen-1+k)%5)+1).filter(r=>r!==p.pen);
const next=order.find(r=>bagAmmoStacks(r).length>0)||order.find(r=>ammoReserveFor(r)>0);
if(!next){notice('背包暂无其他等级子弹（当前 '+ammoLine[p.pen-1].name+'）','#b6cfda');sound(340,.07,.09,'triangle',250);return false}
return switchAmmoTier(next,false)
}
function startArmorRepair(kitItem=null,fromUI=false){
if(!p||practice)return false;
if(task){const m='请先完成当前动作';fromUI?feedback(m):notice(m);return false}
if(!p.gear.body){const m='无护甲可修补';fromUI?feedback(m):notice(m,'#ff866b');return false}
const cap=armorCap(p.gear.body);
if(p.armor>=cap-.05){const m='护甲耐久已满 ('+Math.ceil(p.armor)+'/'+cap+')';fromUI?feedback(m):notice(m,'#8fcaff');return false}
const kit=kitItem&&kitItem.gear==='repair'&&(kitItem.pts||0)>0?kitItem:[...p.bag,...p.secure].find(o=>o&&o.gear==='repair'&&(o.pts||0)>0);
if(!kit){const m='背包中没有可用的护甲维修包';fromUI?feedback(m):notice(m,'#ff866b');return false}
if(fromUI&&typeof packOpen==='function'&&packOpen())resume();
const rDur=+((!practice&&typeof hideoutHealScale==='function'?hideoutHealScale():1)*2.4).toFixed(2);
task={t:'repair',kit,left:rDur,dur:rDur};
p.skillAnim={op:3,t:0,dur:.95,fired:false};
if(skillGroup){skillGroup.visible=true;skillGadgets.forEach((g,i)=>g.visible=i===3)}
mechanical(.85,0);sound(1350,.18,.18,'noise',1350,.06);mechanical(.7,.22);
return true
}
function startWeaponInspect(){
if(!p||mode!=='play'||task||shoot||aim||p.run||p.slide>0||p.swap>0||p.skillAnim||ads>.25)return false;
p.inspect=2.45;p.inspectFlip=false;
if(typeof inspectFoley==='function')inspectFoley(0);
return true
}
function action(t){
if(task)return;
p.inspect=0;
let w=activeGun(),gIdx=weapon?3:p.kit;
if(t==='reload'){
if(!weapon&&!practice)syncReserve();
if(p.ammo[weapon]<w.cap&&p.reserve[weapon]>0){
 let mag=w.fit?.[3]||0,dry=p.ammo[weapon]===0||gIdx===5;
 let dur=dry&&gIdx!==5?+(w.load*1.12).toFixed(3):w.load;
 task={t,left:dur,dur,mag,dry,gunIdx:gIdx};
 reloadFoley(0,mag,gIdx,dry);return
}
if(!weapon&&!practice&&p.ammo[0]<w.cap){
const alt=[1,2,3,4,5].map(k=>((p.pen-1+k)%5)+1).find(r=>r!==p.pen&&ammoReserveFor(r)>0);
if(alt){switchAmmoTier(alt,false);return}
}}
if(t==='heal'){if(!p.heals||p.hp>=100)return notice(p.heals?'生命值已满':'医疗包耗尽');const hDur=+((!practice&&typeof hideoutHealScale==='function'?hideoutHealScale():1)*2.4).toFixed(2);task={t,left:hDur,dur:hDur};sound(850,.6,.2,'noise')}
if(t==='repair')startArmorRepair()
}
function toss(){
if(task||p.swap>0||(p.melee||0)>0)return notice('动作完成后再投掷');
if(typeof tossTactical==='function'&&tossTactical())return;
if(!p.nades)return notice('手雷耗尽');
p.inspect=0;p.safe=false;p.nades--;let mesh=ball(fxGroup,0x485032,p.x,p.eye+p.y,p.z,.16,.19,.16),vel=cam.getWorldDirection(new V()).multiplyScalar(17);vel.y+=4.6;
grenades.push({mesh,vel,life:1.75});sound(3200,.12,.2,'noise')}
function tickBomb(d){
for(let i=grenades.length-1;i>=0;i--){let b=grenades[i],v=b.vel,q=b.mesh.position;v.y-=14*d;
let len=v.length(),dir=v.clone().normalize(),stop=wall(q,dir,len*d+.05);
if(stop<len*d+.05){v.multiplyScalar(-.33);v.y=1.2}else q.addScaledVector(v,d);
if(q.y<.1){q.y=.1;v.y=Math.abs(v.y)*.36;v.x*=.73;v.z*=.73}
if((b.life-=d)<=0){
b.mesh.removeFromParent();grenades.splice(i,1);detonate(q);sound(250,.65,1,'triangle',28);sound(1700,.86,1,'noise');
for(let a of [...foes,p]){if(a.hp<=0)continue;let dis=dist(q,a);if(dis>8)continue;
let dir=new V(a.x-q.x,1+(a.floor||0)-q.y,a.z-q.z),len=dir.length();if(wall(q,dir.normalize(),len)<len-.04)continue;
if(a===p)hurt(90*(1-dis/8),q);else injure(a,270*(1-dis/8),false)}
}}}
// Slab intersection shared by bullets, visibility and grenades.
function boxHit(o,v,l,r,lo,hi,t,b){
let a=(l-o.x)/(v.x||1e-9),c=(r-o.x)/(v.x||1e-9),d=(lo-o.y)/(v.y||1e-9),e=(hi-o.y)/(v.y||1e-9),f=(t-o.z)/(v.z||1e-9),g=(b-o.z)/(v.z||1e-9);
let enter=Math.max(Math.min(a,c),Math.min(d,e),Math.min(f,g),0),out=Math.min(Math.max(a,c),Math.max(d,e),Math.max(f,g));return enter<=out?enter:Infinity}
function wall(o,v,max=220){
for(let b of solids){
 if(b.flight||b.stairStop||b.lo>o.y&&v.y<=0||b.h<o.y&&v.y>=0)continue;
 max=Math.min(max,boxHit(o,v,b.l,b.r,b.lo,b.rail?b.h-1.06:b.h,b.t,b.b))
}
max=storeyHit(o,v,max);
if(v.y<0)max=Math.min(max,-o.y/v.y);return max}
function visible(a,b,height=1.56,top=p.eye+p.y){
let orig=new V(a.x,height,a.z),v=new V(b.x,top,b.z).sub(orig),d=v.length();return wall(orig,v.normalize(),d)>=d-.04}
function move(a,dx,dz,r=.35){
let x=a.x,z=a.z;
// Sweep one axis at a time and retain the full tangential step against a wall.
let nx=clamp(x+dx,-86.5,86.5),nz=clamp(z+dz,-92.5,92.5);
const up=a===p&&a.floor>0?stairRoom(a):null,obstacles=up?up.deckWalls:solids;
if(dx)for(const b of obstacles){
 if(!movementWall(b,a,up)||z<=b.t-r||z>=b.b+r)continue;
 if(dx>0&&x<=b.l-r&&nx>b.l-r)nx=b.l-r;
 if(dx<0&&x>=b.r+r&&nx<b.r+r)nx=b.r+r
}
if(dz)for(const b of obstacles){
 if(!movementWall(b,a,up)||nx<=b.l-r||nx>=b.r+r)continue;
 if(dz>0&&z<=b.t-r&&nz>b.t-r)nz=b.t-r;
 if(dz<0&&z>=b.b+r&&nz<b.b+r)nz=b.b+r
}
a.x=nx;a.z=nz;if(a===p&&!practice)followFloor();return Math.hypot(nx-x,nz-z)}
function fire(){
if(p.vault||(p.melee||0)>0||task||firing>0||p.swap>0||p.run||p.slide||p.carry>.16||(p.tacPose||0)>.18)return;
p.tap=0;p.inspect=0;p.tacSprint=0;
let w=activeGun(),muzzle=w.fit?.[1]||0;
if(!p.ammo[weapon]){
if(!weapon&&!practice)syncReserve();
if(p.reserve[weapon])action('reload');
else if(!weapon&&!practice&&[1,2,3,4,5].some(r=>r!==p.pen&&ammoReserveFor(r)>0))cycleAmmoTier();
else{notice('弹药耗尽　按 1 / 2 切换武器');firing=.5}
return}
p.safe=false;spendRound();p.ammo[weapon]--;firing=60/w.rpm+Math.min(0,firing);gunshot(1,0,null,!!w.quiet);p.recoil=1;
p.burst=elapsed-p.lastShot>.32?1:Math.min(p.burst+1,12);p.lastShot=elapsed;
let baseDir=cam.getWorldDirection(new V()),o=cam.position.clone(),spread=(1-ads)*(.009+p.bob*.011)+.0007+(p.burst-1)*(.0014-.001*ads)+(p.y>p.floor?.023:0);spread*=w.disp??1;if(p.crouch)spread*=.68;
if(typeof tacticalSpreadScale==='function')spread*=tacticalSpreadScale();
const nPellets=weapon?1:(w.pellets||1),muzOrigin=muzzleShot(w);
let volley=null;
if(practice)practice.volley=null;
let tracerCol=w.quiet?0x9be4ff:muzzle===1?0xffe4b4:muzzle===2?0xffc875:0xffd488;
for(let e of foes)if(e.hp>0&&dist(p,e)<(w.quiet?14:35)){e.aware=5;e.last={x:p.x,z:p.z}}
for(let pel=0;pel<nPellets;pel++){
let v=baseDir.clone(),cone=nPellets>1?(pel===0?spread*.45:spread+.034*(w.disp??1)*(1-.28*ads)):spread;
v.x+=(Math.random()-.5)*cone;v.y+=(Math.random()-.5)*cone;v.z+=(Math.random()-.5)*cone;v.normalize();
let best=wall(o,v),enemy=null,head=false;
for(let e of foes){
if(e.hp<=0)continue;
let h=boxHit(o,v,e.x-.225,e.x+.225,1.47,1.91,e.z-.22,e.z+.22),a=boxHit(o,v,e.x-.355,e.x+.355,.12,1.47,e.z-.31,e.z+.31);
if(Math.min(h,a)<best){best=Math.min(h,a);enemy=e;head=h<a}
}
if(practice)best=registerShot(o,v,best);
let impact=o.clone().addScaledVector(v,best);
line(muzOrigin,impact,tracerCol,w.quiet?.032:.045);
if(enemy){
 const plate=enemy.plate,hp=enemy.hp;
 p.impactInfo=null;
 const dealt=strikePlate(enemy,w.dmg*(head?2.75:1),head);
 const broke=plate>0&&!enemy.plate;
 markReaction(enemy,v,impact,head,w,broke);
 if(enemy.hp>dealt&&(broke||w.kick>=.024)){
  const push=(broke?.11:.065)*(enemy.boss?.45:1)/Math.sqrt(nPellets);
  enemy.pushX=(enemy.pushX||0)+v.x*push;enemy.pushZ=(enemy.pushZ||0)+v.z*push
 }
 injure(enemy,dealt,head,true);
 volley=addHit(volley,enemy,hp,plate,head,impact)
}
else if(best<210){impactMark(impact,v);sparks(impact,nPellets>1?3:9,nPellets>1?4.4:5.8);puff(impact.x,impact.y,impact.z,0xd0c1a9,nPellets>1?.85:1.5,nPellets>1?.34:.48)}
}
if(volley)confirmHit(volley);else if(practice?.volley)confirmTarget(practice.volley);
let vScale=w.vertical??1,lScale=w.lateral??1;
let kick=w.kick*(1-.4*ads)*(p.crouch?.65:1)*(boosted(2)?.75:1)*(.84+.047*(muzzle===2?.72:1)*p.burst);
let side=kick*(w.side?w.side/w.kick:1)*(Math.sin(p.burst*1.36)*.31+(Math.random()-.5)*.32);
kick=Math.min(kick,1.44-p.pitch);p.pitch+=kick;p.yaw+=side;p.sideKick=side;p.recover=(p.recover||0)+kick*.9;p.drift=(p.drift||0)+side*.76;
// Initial impulse into the shoulder + caliber-scaled micro-FOV punch & bolt cycle.
 const punch=clamp(w.kick*46+(nPellets>1?.32:0),.34,1.52)*(p.crouch?.85:1);
 const kickFov=((nPellets>1?2.35:clamp(.32+w.kick*62,.48,2.15)))*(muzzle===2?.78:1)*(1-ads*.38);
 p.fovKick=clamp((p.fovKick||0)*.42+kickFov,0,3.2);
 p.boltKick=1;
 // Delayed counterstroke of the moving action, independent of the aim ray.
 p.returnForce=punch*(muzzle===2?.74:1);
 p.returnDelay=clamp(24/w.rpm,.027,.062);
 if(!weapon&&p.kit===4&&p.ammo[0]>0){p.pumpAt=elapsed;if(typeof pumpFoley==='function')pumpFoley(.55,.065)}
 p.vmPos=Math.min(.066,p.vmPos+.013*punch);
 p.vmPitch=Math.min(.098,p.vmPitch+.017*punch);
 p.vmVel=Math.min(1.65,(p.vmVel||0)+(.42+w.kick*15)*(.6+vScale*.4));
p.vmPitchVel=Math.min(2.8,(p.vmPitchVel||0)+(.52+w.kick*30)*vScale*(muzzle===2?.74:1));
p.vmRollVel=clamp((p.vmRollVel||0)+side*(muzzle===2?16:32)*lScale,-1.6,1.6);
if(!p.ammo[weapon]&&p.reserve[weapon])action('reload')
}
function injure(e,dmg,head,grouped=false){
if(e.hp<=0)return;
e.hp-=dmg;e.aware=8;e.last={x:p.x,z:p.z};if(e.animState==='Flinch'&&e.flinch<.18)e.actions?.Flinch?.reset().play();
e.flinch=.18;hitTime=.22;hitType=head?'head':'hit';
if(!grouped)sound(head?1750:1120,.08,.17,'sine',440);
if(e.hp<=0){
p.kills++;if(e.boss)p.bossKills=(p.bossKills||0)+1;else if(e.strong)p.eliteKills=(p.eliteKills||0)+1;
hitType='kill';hitTime=.36;
const drop=newBag(e.x,e.z,2,e.boss?'bossDrop':'drop');
drop.enemy={grade:e.grade,pen:e.pen};
if(e.boss){
p.bossDown=true;
const bTitle=e.bossTitle||BOSS_TITLES[p.mapId]||'重装指挥官';
notice('★ 核心首领「'+bTitle+'」已击倒 · 掉落首领重装战利品！'+(p.taskId===2?' 委托达成！':''),'#ffd468');discoverySound(4)
}else{
notice((head?'精准爆头':'击倒')+'　'+(e.strong?'中控精锐':'港区守卫')+'　× '+p.kills,'#ffb46c');
if(p.taskId===4&&p.sabotaged&&p.kills===4)notice('✓ 爆破清剿击倒达标 (4/4) · 前往撤离区！',green);
if(!grouped)sound(307,.25,.27,'triangle',82)
}
if(e.mixer&&e.actions?.Death){e.loot=drop;drop.mesh.visible=false}
}
}
function hurt(n,e){
n*=(boosted(3)?.75:1)*(1-(p.gear.head?.guard||0));const hit=resolvePlate(n,e.pen,p.gear.body?.r,p.armor);
p.armor-=hit.wear;
if(p.gear.body)p.gear.body.dur=p.armor;
if(hit.wear&&!p.armor)notice('护甲破损 · 更换或修复护甲','#ff7863');
p.hp=Math.max(0,p.hp-hit.loss);damageTime=.72;damageDir=Math.atan2(e.x-p.x,p.z-e.z);sound(480,.19,.44,'noise');
if(p.hp<=0)finish(false,'生命体征消失')}
function ai(d){
for(let e of foes){let g=e.mesh;
if(e.hp<=0){
e.dead+=d;
if(e.mixer&&e.actions?.Death){
 if(!e.deathClip){
  if(typeof clearReaction==='function')clearReaction(e);
  e.deathClip=fitFall(e,selectDeathClip(e));g.visible=true;g.rotation.y=-e.yaw;g.position.set(e.x,0,e.z)
 }
 const clip=e.deathClip;
 if(e.animState!==clip)setEnemyAnim(e,clip,.11,(e.boss?.89:clip==='FallHead'?1.08:1)*clamp(1+((e.reaction?.power??1)-1)*.11,.94,1.08));
 if(e.dead<1.6){
  e.mixer.update(d);
  settleBody(e,clip,d)
 }else if(e.loot&&!e.loot.used)e.loot.mesh.visible=true
if(e.dead>4.5)g.visible=false;
continue
}
g.rotation.x=-Math.min(1.53,e.dead*4.5);g.position.y=Math.min(.19,e.dead*.46);if(e.dead>4)g.visible=false;continue}
const stunned=(e.stunned||0)>0;
if(stunned)e.stunned=Math.max(0,e.stunned-d);
const smoked=typeof smokeBlocksSight==='function'&&smokeBlocksSight(e,p,1.56,p.eye+p.y);
let dis=dist(e,p),sight=!stunned&&!smoked&&dis<(save.difficulty?39:32)*(p.crouch&&!e.aware?.62:1)&&visible(e,p);
e.aware-=d;e.wait-=d;e.flinch=Math.max(0,e.flinch-d);e.seen=sight;
if(stunned)e.fire=Math.max(e.fire,.35);
if(sight){e.aware=4;e.last={x:p.x,z:p.z};e.fire-=d;
if(e.fire<=0&&elapsed>3.1&&!(elapsed<15&&p.safe&&dist(p,start)<3.25)){
e.shotTime=elapsed;e.burst++;e.fire=e.burst%3===0?1.35+Math.random()*.75:.23;
let accuracy=clamp(.87-dis*.019+(save.difficulty?.11:0)-(p.run?.16:0)-(p.crouch?.11:0),.16,.95);
let hit=Math.random()<accuracy;
let barrel=new V(e.x,1.41,e.z),to=cam.position.clone();to.y-=.27;if(!hit){to.x+=Math.random()*4-2;to.y+=Math.random()*3-1.5;to.z+=Math.random()*4-2}
barrel.addScaledVector(to.clone().sub(barrel).normalize(),.81);line(barrel,to,0xffb95d,.073);flashAt(barrel,.89);
gunshot(Math.min(.48,5/(dis+1)),Math.sin(Math.atan2(e.x-p.x,p.z-e.z)-p.yaw));
if(hit)hurt((e.strong?15:11)*(save.difficulty?1.18:1),e);if(mode==='end')return
}}else e.fire=Math.max(.6,e.fire);
let alert=e.aware>0;
if(e.wait<0||(!alert&&dist(e,e.goal)<.45)){
e.wait=1+Math.random()*2.6;e.stride=Math.random()<.5?-1:1;
let span=(e.roamRadius??5)*2;
e.goal={x:e.home.x+(Math.random()-.5)*span,z:e.home.z+(Math.random()-.5)*span}}
let goal=alert?e.last:e.goal;
if(alert&&!sight&&dist(e,goal)>1.5){
if(!e.route||elapsed>e.reroute){e.route=pathWaypoint(e,goal);e.reroute=elapsed+2}
while(e.route.length&&dist(e,e.route[0])<.45)e.route.shift();
goal=e.route[0]||goal
}else e.route=null;
let ang=Math.atan2(goal.x-e.x,e.z-goal.z);
// Drive the lower body toward the shortest heading. Shoulders and gaze
// anticipate the turn. Shortest-arc damping avoids a wrap at ±pi.
const error=Math.atan2(Math.sin(ang-e.yaw),Math.cos(ang-e.yaw));
const response=e.boss?10:14,cap=e.boss?4.1:6.4;
const turn=clamp(error*(1-Math.exp(-response*d)),-cap*d,cap*d);
e.yaw+=turn;
const weight=1-Math.exp(-d*(e.boss?9:14));
e.lookLead=mix(e.lookLead||0,clamp(error-turn,-.74,.74),weight);
let speed=alert?(sight?(dis>17?1.65:1.02):2.35):.89;
let heading=sight&&dis<=17?ang+1.57*e.stride:ang;
if(stunned)speed*=.22;
if(e.flinch>0)speed*=e.reaction?.leg ? .04 : .14;
const prevX=e.x,prevZ=e.z;
const vx=e.driveX||0,vz=e.driveZ||0;
const pickup=1-Math.exp(-d*(stunned||e.flinch>0?36:e.boss?9:14));
e.driveX=mix(vx,Math.sin(heading)*speed,pickup);
e.driveZ=mix(vz,-Math.cos(heading)*speed,pickup);
let moved=move(e,e.driveX*d,e.driveZ*d);
const blockedX=Math.abs(e.x-prevX-e.driveX*d)>.00001;
const blockedZ=Math.abs(e.z-prevZ-e.driveZ*d)>.00001;
if(blockedX)e.driveX=0;
if(blockedZ)e.driveZ=0;
if(!e.flinch&&!stunned&&(blockedX||blockedZ)&&moved<d*.12){
 e.wait=0;if(alert)move(e,Math.cos(heading)*1.4*d,Math.sin(heading)*1.4*d)
}
const ax=(e.driveX-vx)/Math.max(.001,d),az=(e.driveZ-vz)/Math.max(.001,d);
e.balance=mix(e.balance||0,clamp(.007*(ax*Math.cos(e.yaw)+az*Math.sin(e.yaw)),-.105,.105),weight);
e.pitchLoad=mix(e.pitchLoad||0,clamp(.005*(ax*Math.sin(e.yaw)-az*Math.cos(e.yaw)),-.075,.075),weight);
e.strideX=(e.x-prevX)/d;e.strideZ=(e.z-prevZ)/d;
if(e.pushX||e.pushZ){
 const k=1-Math.exp(-22*d);
 move(e,e.pushX*k,e.pushZ*k);e.pushX*=1-k;e.pushZ*=1-k;
 if(Math.abs(e.pushX)+Math.abs(e.pushZ)<.001)e.pushX=e.pushZ=0
}
e.walk+=moved*5;
if(e.mixer){
g.position.set(e.x,0,e.z);g.rotation.y=-e.yaw;
const pace=Math.hypot(e.strideX,e.strideZ);
const sideways=e.strideX*Math.cos(e.yaw)+e.strideZ*Math.sin(e.yaw);
const targetAnim=(stunned||e.flinch>.09)&&e.actions?.Flinch?'Flinch':
 sight&&Math.abs(sideways)>Math.max(.25,.67*pace)&&e.actions?.StrafeRight?(sideways>0?'StrafeRight':'StrafeLeft'):
 sight&&pace<.42&&e.actions?.Aim?'Aim':
 sight&&pace>=.42&&e.actions?.Advance?'Advance':
 pace>1.7&&e.actions?.Run?'Run':pace>.14&&e.actions?.Walk?'Walk':'Idle';
const animRate=targetAnim==='Advance'?clamp(pace/1.29,.34,1.55):targetAnim==='Walk'?clamp(pace/.94,.3,1.8):targetAnim==='Run'?clamp(pace/2.2,.85,1.35):
 targetAnim.startsWith('Strafe')?clamp(Math.abs(sideways),.3,1.6):targetAnim==='Aim'?0:1;
// Visibility only throttles skeleton evaluation, never aim, movement or damage.
e.poseTime=(e.poseTime||0)+d;
const cadence=(stunned||e.flinch>0||e.reaction) ? 0 : !g.visible ? .12 : dis>30 ? .05 : dis>16 ? .024 : 0;
if(e.poseTime>=cadence){
 if(typeof clearReaction==='function')clearReaction(e);
 setEnemyAnim(e,targetAnim,targetAnim==='Flinch'?.033:targetAnim==='Idle'?.27:e.boss?.206:.149,animRate);
 e.mixer.update(e.poseTime);e.poseTime=0;applyReaction(e)
}
}else{
g.position.set(e.x,.018+Math.abs(Math.sin(e.walk))*.025,e.z);g.rotation.y=-e.yaw;
if(g.children[0])g.children[0].rotation.x=e.flinch*1.36;
if(g.children[1])g.children[1].rotation.x=Math.sin(e.walk)*.49;
if(g.children[2])g.children[2].rotation.x=-Math.sin(e.walk)*.49
}
}}
function cameraTick(d){
let w=activeGun(),wantAim=aim&&!p.vault&&!task&&!p.run&&p.swap<=0;
if(wantAim)p.inspect=0;
if(wantAim!==!!p.wasAim){
p.wasAim=wantAim;
if(d>0){p.vmRollVel=(p.vmRollVel||0)+(wantAim?-.26:.18)/Math.sqrt(w.center??1);if(w.fit?.some(Boolean))sound(wantAim?520:390,.035,.032,'triangle',wantAim?760:280)}
}
ads=mix(ads,wantAim?1:0,1-Math.exp(-(w.aimRate??24)*d));
settleGun(w,d);
const motion=clamp(save.motion/100,0,1),landing=Math.sin(Math.PI*p.land/.24)*(p.land/.24),run=p.carry*(1-ads),tac=(p.tacPose||0)*(1-ads),slide=p.skid*(1-ads);
let swayStab=clamp(((w.disp??1)+(w.lateral??1))*.5,.52,1.15),strafeIn=p.run||p.slide?0:clamp((p.vx*Math.cos(p.yaw)+p.vz*Math.sin(p.yaw))/4.6,-1,1);
p.strafeTilt=mix(p.strafeTilt||0,strafeIn*.038*(w.strafe??1)*(1-ads*.72),1-Math.exp(-14*d));
p.swayX=mix(p.swayX||0,0,1-Math.exp(-15*d));p.swayY=mix(p.swayY||0,0,1-Math.exp(-15*d));
let fovRush=(boosted(2)?4.5*(1-ads*.85):0)+tac*2.6;
cam.fov=mix(75+(p.rush*5+fovRush)*motion,w.zoom,ads)+(p.fovKick||0)*motion*(1-.46*ads);cam.updateProjectionMatrix();
let rollMul=w.fit?.[1]===2?.22:.42*clamp(w.lateral??1,.6,1.2);
cam.rotation.set(p.pitch,-p.yaw,motion*(Math.sin(p.step)*p.bob*.004*(1+tac*.45)*swayStab*(1-ads*.88)+p.sideKick*p.recoil*rollMul-p.strafeTilt*.14+slide*.027),'YXZ');
cam.position.set(p.x,p.y+p.eye+motion*(Math.sin(p.step*2)*.022*(1+tac*.38)*p.bob*mix(1,swayStab*.14,ads)-landing*.076*(1-ads*.65)),p.z);sky.position.copy(cam.position);cam.updateMatrixWorld();
let index=weapon?3:p.kit,curModel=models[index],u=curModel?.userData||{};
const scopedHide=ads>.86&&w.power>=2;
models.forEach((m,i)=>m.visible=index===i&&!scopedHide);
if(typeof setVmLights==='function')setVmLights((mode==='play'||mode==='search')&&!scopedHide&&!airlift);
let magW=[1,.76,1.08,1.36][w.fit?.[3]||0],isReload=task?.t==='reload';
let dip=task?Math.sin(Math.PI*(task.left/task.dur))*(isReload?magW*.32:1):0;
let rlX=0,rlY=0,rlZ=0,rlPitch=0,rlYaw=0,rlRoll=0;
if(isReload){
 const ra=clamp(1-task.left/task.dur,0,1),rEnv=smoothStep01(ra/.13)*(1-smoothStep01((ra-.88)/.12));
 const isSG=index===4,isLMG=index===5,isPis=index===3,rDry=!!task.dry;
 const seatJolt=bellCurve(ra,isSG?.22:.51,isSG?.68:.63)*(isSG?Math.abs(Math.sin(ra*16))*.5:1);
 const boltSlap=rDry?bellCurve(ra,.74,.88):0;
 const traySlap=isLMG?bellCurve(ra,.68,.78):0;
 rlX=(isPis?-.045:-.03)*rEnv+.018*boltSlap;
 rlY=(isPis?.038:isSG?.026:.014)*rEnv+.022*seatJolt-.024*traySlap;
 rlZ=(isPis?.055:.025)*rEnv-.016*boltSlap;
 rlPitch=(isPis?.24:isSG?.16:isLMG?-.08:.12)*rEnv+.085*seatJolt-.11*traySlap-.06*boltSlap;
 rlYaw=(isSG?.24:.12)*rEnv-.14*boltSlap;
 rlRoll=(isSG?.64:isPis?.52:isLMG?.32:.42)*rEnv-(rDry&&!isSG&&!isLMG?.62*boltSlap:0)
}
let inX=0,inY=0,inZ=0,inPitch=0,inYaw=0,inRoll=0;
if((p.inspect||0)>0){
 const it=2.45-p.inspect;
 const p1=smoothStep01(it/.26)*(1-smoothStep01((it-.96)/.28));
 const p2=smoothStep01((it-1.06)/.28)*(1-smoothStep01((it-2.08)/.34));
 inX=-.085*p1-.045*p2;inY=.072*p1+.054*p2;inZ=.055*p1+.042*p2;
 inPitch=.22*p1+.14*p2;inYaw=.32*p1-.28*p2;inRoll=.66*p1-.56*p2
}
const tacSwing=Math.sin(p.step-.22)*tac,tacBounce=(.5+.5*Math.cos(2*p.step-.35))*tac;
const inertia=motion*(1-ads)**2*(1-dip)*(1-slide);
const driftSide=(p.lagSide||0)*inertia,driftFore=(p.lagFore||0)*inertia;
let sk=p.skillAnim,skPose=0,skCant=0,skDrop=0;
if(sk&&skillGroup){
let u=clamp(sk.t/sk.dur,0,1),env=u<.22?u/.22:u>.74?(1-u)/.26:1;
env=env*env*(3-2*env);skPose=env*(1-ads*.75);
let g=skillGadgets[sk.op],part=g?.userData.part;
skillGroup.visible=!(ads>.8&&w.power>=2);
skillGadgets.forEach((m,i)=>m.visible=i===sk.op);
if(sk.op===0){
skCant=.46*skPose;skDrop=.075*skPose;
g.position.set(mix(-.82,-.24,env),mix(-.88,-.18,env),mix(-.78,-.72,env));
g.rotation.set(mix(.55,.22,env),mix(-.3,.38,env),mix(-.32,-.12,env));
if(part){part.rotation.y=elapsed*8.5;let pulse=sk.fired?1+.26*Math.exp(-(sk.t-.34)*7):1;part.scale.setScalar(pulse)}
if(!sk.fired&&sk.t>=.34){sk.fired=true;sound(1240,.22,.13,'sine',2480);spawnSonarWave(p.x,p.y+.45,p.z,scanRange())}
}else if(sk.op===1){
skCant=.44*skPose;skDrop=.11*skPose;
let plunge=u>.3&&u<.66?Math.sin(Math.PI*(u-.3)/.36):0;
g.position.set(mix(-.82,-.24,env)+plunge*.1,mix(-.84,-.06,env)-plunge*.14,mix(-.76,-.68,env)+plunge*.05);
g.rotation.set(.36+plunge*.24,.44,-.54-plunge*.22);
if(part)part.position.y=(part.userData?.baseY??0)-plunge*.055;
if(!sk.fired&&sk.t>=.38){
sk.fired=true;sound(3100,.13,.16,'noise');sound(440,.16,.13,'sine',820);
p.vmPitchVel=(p.vmPitchVel||0)-.68;p.vmPos=(p.vmPos||0)+.024;
let fwd=cam.getWorldDirection(new V());
for(let i=0;i<7;i++)puff(p.x+fwd.x*1.05+(Math.random()-.5)*.5,p.y+p.eye-.26+Math.random()*.22,p.z+fwd.z*1.05+(Math.random()-.5)*.5,0x58ffcb,.24,.52,.85)
}
}else if(sk.op===2){
skCant=.52*skPose;skDrop=.06*skPose;
let slam=u>.22&&u<.58?Math.sin(Math.PI*(u-.22)/.36):0;
g.position.set(mix(-.84,-.27,env)+slam*.04,mix(-.84,-.15,env)+slam*.03,mix(-.76,-.69,env)-slam*.04);
g.rotation.set(.24-slam*.28,.62,-.18);
if(part)part.position.y=(part.userData?.baseY??.098)-slam*.034;
if(!sk.fired&&sk.t>=.3){
sk.fired=true;sound(185,.26,.15,'sawtooth',640);
p.vmPitchVel=(p.vmPitchVel||0)+.55;p.vmRollVel=(p.vmRollVel||0)+.32;
let tip=new V(-.22,-.12,-1.45).applyMatrix4(cam.matrixWorld);sparks(tip,6,2.4);puff(tip.x,tip.y,tip.z,0xff9640,.34,.32,.9)
}
}else{
skCant=.38*skPose;skDrop=.18*skPose;
let seat=u>.36?clamp((u-.36)/.24,0,1):0,slap=u>.44&&u<.68?Math.sin(Math.PI*(u-.44)/.24):0;
g.position.set(mix(-.82,-.11,env),mix(-.82,-.08,env)-seat*.24,mix(-.8,-.7,env)+seat*.08-slap*.04);
g.rotation.set(.1+seat*.22,-.08,.05);
if(!sk.fired&&sk.t>=.44){
sk.fired=true;p.shieldFlash=.78;
sound(135,.15,.24,'triangle',46);sound(1840,.07,.15,'sine',980);
p.vmPitchVel=(p.vmPitchVel||0)+.92;p.vmRollVel=(p.vmRollVel||0)-.36
}
}
}else if(skillGroup)skillGroup.visible=false;
p.recoil*=Math.exp(-d*([18,25,12,19,14,16][index]||16));
let autoSight=u.sightY,adsX=-(u.sightX||0);
let adsY=autoSight!=null?-autoSight:(weapon?-.103:w.fit?.[0]===1?-.153:-.15);
let adsZ=weapon?-.29:u.has3DReticle&&w.fit?.[0]===1?clamp(-(u.opticZ??-.08)-.285,-.31,-.195):!w.fit?.[0]&&u.isGLB?-.285:-.33;
const cycleTime=(elapsed-p.lastShot-(p.returnDelay||0))/.081;
const counter=cycleTime>0&&cycleTime<1&&!p.swap?
 Math.sin(cycleTime*Math.PI)**2*(p.returnForce||0)*motion*(1-.68*ads):0;
const breathK=p.holdingBreath?.16:1;
let bobK=swayStab*mix(1,.08,ads)*motion*breathK;
weaponGroup.position.set(
mix(.225,adsX,ads)-.004*driftSide+skCant*.16+rlX+inX-run*.038+tac*.052+tacSwing*.028+Math.sin(p.step)*p.bob*(.018+run*.014)*bobK+(p.swayX||0)*(1-ads*.86),
mix(-.23,adsY,ads)-.002*driftFore-skDrop+rlY+inY+tac*.078-tacBounce*.034+Math.cos(p.step*2)*p.bob*.018*bobK+Math.sin(elapsed*1.9)*.003*swayStab*breathK*motion*(1-ads*.88)+(p.swayY||0)*(1-ads*.86)-dip*(isReload?.055:.245)-p.swap*.75-run*.065*(1-tac*.7)-slide*.032-motion*(landing*.052+p.vy*.004)*(1-ads*.86),
mix(-.425,adsZ,ads)+.006*driftFore-counter*.019+rlZ+inZ+tac*.036+(p.recoil*([.055,.04,.078,.05,.088,.062][index]||.06)+(p.vmPos||0)*.38)*(1-.38*ads)
);
weaponGroup.scale.setScalar(.31);weaponGroup.position.multiplyScalar(.31);
let adsSteady=1-ads*(w.fit?.[0]===1?.78:.58);
weaponGroup.rotation.set(
((.01+.012*(w.vertical??1)+w.kick*2.1)*p.recoil+(p.vmPitch||0)*.28)*adsSteady-counter*.012+rlPitch+inPitch+tac*1.16-tacBounce*.12-dip*(isReload?.14:.56)-skDrop*1.4-run*.24*(1-tac)-p.swap-motion*(landing*.083+p.vy*.006)*(1-ads*.9),
.03*(1-ads)+rlYaw+inYaw+run*.36*(1-tac*.55)+tac*.16+tacSwing*.12-skCant*.38-(p.swayX||0)*1.1*(1-ads*.85),
.035*(1-ads)+.009*driftSide+rlRoll+inRoll+dip*.42+skCant*1.02+run*.20*(1-tac*.6)-tac*.26+slide*.25+p.sideKick*p.recoil*(w.fit?.[1]===2?1.8:2.8)-(p.strafeTilt||0)+(p.vmRoll||0)*(1-ads*.65)
);
curModel.userData.flare.visible=false;cycleWeapon(curModel);
if(typeof applyTacticalCamera==='function')applyTacticalCamera();
}
function tick(d){
if(dist(p,start)>3.25)p.safe=false;elapsed+=d;tickAbility(d);if(!practice&&elapsed>=480)return finish(false,'撤离窗口已关闭');
hitTime-=d;damageTime-=d;p.shieldFlash=Math.max(0,(p.shieldFlash||0)-d);firing=firing>0?firing-d:0;p.swap=Math.max(0,p.swap-d);
if(p.skillAnim){
 p.inspect=0;
 if((p.skillAnim.t+=d)>=p.skillAnim.dur){p.skillAnim=null;if(skillGroup)skillGroup.visible=false}
}
if(task)p.inspect=0;
if((p.inspect||0)>0){
 p.inspect=Math.max(0,p.inspect-d);
 if(!p.inspectFlip&&2.45-p.inspect>=1.08){p.inspectFlip=true;if(typeof inspectFoley==='function')inspectFoley(1)}
}
if((p.barrelHeat||0)>0){
 p.barrelHeat=Math.max(0,p.barrelHeat-d*.68);
 if(!shoot&&p.barrelHeat>.34&&elapsed-p.lastShot>.08&&elapsed>(p.smokeNext||0)&&!(ads>.86&&activeGun().power>=2)){
  p.smokeNext=elapsed+.14;
  const fl=models[weapon?3:p.kit]?.userData?.flare;
  if(fl&&typeof barrelSmokeWisp==='function')barrelSmokeWisp(fl.getWorldPosition(new V()),p.barrelHeat*.85)
 }
}
if(task?.t==='reload'){
 const ra=1-task.left/task.dur,rg=task.gunIdx??(weapon?3:p.kit);
 if(rg===4){
  for(const [flag,at] of [['sh1',.24],['sh2',.43],['sh3',.61]]){
   if(!task[flag]&&ra>=at){task[flag]=true;reloadFoley(3,task.mag||0,4,task.dry);p.vmPitchVel=(p.vmPitchVel||0)+.32;p.vmRollVel=(p.vmRollVel||0)+.18}
  }
 }else if(!task.insert&&ra>=(task.dry?.52:.58)){
  task.insert=true;reloadFoley(1,task.mag||0,rg,task.dry);
  p.vmPitchVel=(p.vmPitchVel||0)+.48;p.vmPos=Math.max(-.02,(p.vmPos||0)-.012)
 }
 if(rg===5&&!task.tray&&ra>=.70){
  task.tray=true;reloadFoley(4,task.mag||0,5,true);
  p.vmPitchVel=(p.vmPitchVel||0)-.52;p.vmRollVel=(p.vmRollVel||0)-.22
 }
 if(task.dry&&!task.bolt&&ra>=(rg===5?.84:.79)){
  task.bolt=true;reloadFoley(2,task.mag||0,rg,true);
  p.vmPos=Math.max(-.03,(p.vmPos||0)-.016);p.vmPitchVel=(p.vmPitchVel||0)-.36
 }
}
if(task?.t==='repair'&&!task.mid&&task.left<task.dur*.5){task.mid=true;mechanical(.78);sound(980,.12,.14,'triangle',1420);p.skillAnim={op:3,t:.16,dur:.92,fired:false};if(skillGroup){skillGroup.visible=true;skillGadgets.forEach((g,i)=>g.visible=i===3)}}
if(task?.t==='vault'&&(!canSwipe(task.node)||(!p.bag.includes(task.card)&&!p.secure.includes(task.card)))){task=null;notice('开锁中断 · 请携带钥匙靠近门禁')}
if(task?.t==='terminal'&&(dist(p,task.node)>2.65||!visible(p,task.node,p.eye+p.y,1.51))){
 task=null;notice('已离开终端 · 操作中断','#ffb85e')
}
if(task&&(task.left-=d)<=0){
if(task.t==='reload'){
if(!practice&&weapon===0){
if(task.toPen&&task.toPen!==p.pen){
swapMagazine(task.toPen)
}else{
syncReserve();
const need=activeGun().cap-p.ammo[0];
const take=consumeAmmoRounds(p.pen,Math.min(need,ammoReserveFor(p.pen)));
p.ammo[0]+=take;syncReserve()
}}else{
let n=Math.min(activeGun().cap-p.ammo[weapon],p.reserve[weapon]);p.ammo[weapon]+=n;if(!practice)p.reserve[weapon]-=n
}}
else if(task.t==='heal'){p.hp=Math.min(100,p.hp+65);p.heals--;p.medOrRepairUsed=(p.medOrRepairUsed||0)+1;ding();notice('治疗完成','#75f2d0')}
else if(task.t==='repair'){
const body=p.gear.body,kit=task.kit;
if(body&&kit&&(p.bag.includes(kit)||p.secure.includes(kit))){
const cap=armorCap(body),need=Math.max(0,cap-p.armor),gain=Math.min(kit.pts,need);
p.armor=Math.min(cap,+(p.armor+gain).toFixed(1));body.dur=p.armor;
kit.pts=Math.max(0,+(kit.pts-gain).toFixed(1));
if(kit.pts<=.05){
let idx=p.bag.indexOf(kit);if(idx>=0)p.bag.splice(idx,1);
else{idx=p.secure.indexOf(kit);if(idx>=0)p.secure.splice(idx,1)}
}else syncAmmoValue(kit);
p.medOrRepairUsed=(p.medOrRepairUsed||0)+1;p.shieldFlash=.7;ding();
notice('护甲已修补 +'+Math.ceil(gain)+' · 当前 '+Math.ceil(p.armor)+'/'+cap,'#8fcaff')
}}
else if(task.t==='vault'){
const v=task.node,card=task.card;
if(v&&!v.open&&dist(p,v)<3.1&&card&&(p.bag.includes(card)||p.secure.includes(card))){
v.open=true;p.vaultsOpened=(p.vaultsOpened||0)+1;
const si=solids.indexOf(v.doorSolid);if(si>=0)solids.splice(si,1);
if(typeof grid!=='undefined')grid.length=0;
setRelayActive(v.mesh);
if(card.gear==='key'){
card.uses=Math.max(0,(card.uses??card.maxUses??3)-1);
if(card.uses<=0){
let idx=p.bag.indexOf(card);if(idx>=0)p.bag.splice(idx,1);
else{idx=p.secure.indexOf(card);if(idx>=0)p.secure.splice(idx,1)}
}else syncAmmoValue(card)
}
spawnSonarWave(v.cx,.35,v.cz,15);ding();sound(1680,.22,.15,'sine',2240,.08);mechanical(1.05,.04);
for(let e of foes)if(e.hp>0&&dist(e,v)<20){e.aware=5;e.last={x:v.x,z:v.z}}
notice(card.gear==='key'?'✓ '+v.name+'已开启（密钥剩余 '+card.uses+'/'+(card.maxUses||3)+' 次）· 内含金红物资！':'✓ 龙脊密钥权限通过 · '+v.name+'已开启！','#ffd468')
}}
else if(task.t==='terminal'){activateRoom(task.node.room)}
else if(task.t==='uplink'){
let r=task.node;if(r&&!r.done){
r.done=true;p.uplinks=(p.uplinks||0)+1;setRelayActive(r.mesh);
spawnSonarWave(r.x,.35,r.z,14);ding();sound(1560,.24,.14,'sine',2080,.1);
for(let e of foes)if(e.hp>0&&dist(e,r)<24){e.aware=6;e.last={x:r.x,z:r.z}}
notice(p.uplinks>=2?'✓ 两处中继信标已激活 · 前往撤离区！':'信标已激活 ('+p.uplinks+'/2) · '+r.name,green)
}}else if(task.t==='plant'){
let b=task.node;if(b&&!b.armed&&!b.blown){
b.armed=true;b.timer=3.5;b.beep=0;sound(1480,.12,.18,'sine',1920);
notice('脉冲炸药已启动 · 3.5 秒后起爆，迅速后撤！','#ff944d')
}}
task=null}
if(raidBomb?.armed&&!raidBomb.blown){
raidBomb.timer-=d;raidBomb.beep-=d;
if(raidBomb.beep<=0){
raidBomb.beep=Math.max(.14,raidBomb.timer*.14);sound(1720,.055,.16,'sine',1720);
raidBomb.mesh.traverse(o=>{if(o.userData?.beacon)o.visible=!o.visible})
}
if(raidBomb.timer<=0){
let b=raidBomb;b.armed=false;b.blown=true;p.sabotaged=true;
b.mesh.scale.set(1.08,.34,1.08);b.mesh.traverse(o=>{if(o.userData?.beacon)o.visible=false});
let bp=new V(b.x,1,b.z);detonate(bp,1.55);spawnSonarWave(b.x,.25,b.z,13);
sound(140,.92,1,'triangle',24);sound(92,.78,.75,'sine',22);sound(1480,1.02,.95,'noise');
p.vmPitchVel=(p.vmPitchVel||0)+1.1;p.vmRollVel=(p.vmRollVel||0)+.42;
for(let e of foes)if(e.hp>0){let dis=dist(b,e);if(dis<12)injure(e,340*(1-dis/12),false)}
let pd=dist(b,p);if(pd<6)hurt(Math.min(32,42*(1-pd/6)),b);
if(mode==='end')return;
notice(p.kills>=4?'✓ 军火点已摧毁 · 爆破清剿达成，前往撤离！':'军火点已摧毁 · 继续清剿守卫 ('+p.kills+'/4)',green)
}}
if(raidVault?.open&&raidVault.slide<1){
raidVault.slide=Math.min(1,raidVault.slide+d*2.4);
if(raidVault.doorMesh)raidVault.doorMesh.position.x=-1.56*(1-Math.pow(1-raidVault.slide,2))
}
if(task||p.swap>0)p.tap=0;
motionTick(d);
turnPlayer((held.has('ArrowRight')-held.has('ArrowLeft'))*d*1.9,(held.has('ArrowUp')-held.has('ArrowDown'))*d);
if(typeof tickTactics==='function')tickTactics(d);
cameraTick(d);
if(shoot||p.tap>0)fire();else firing=Math.max(0,firing);
p.tap=Math.max(0,p.tap-d);
tickBomb(d);if(mode==='end')return;ai(d);if(mode==='end')return;tickFX(d);
if(!practice){if(typeof tickRaidEvents==='function')tickRaidEvents(d);if(mode==='end')return;tickShutters(d);tickRooms(d);sectorCheck();if(mode==='play'){fieldFocus();p.canVault=!!vaultRoute()}if(p.pin?.target?.used)p.pin=null}
checkEvac(d)
}
function frame(now){
requestAnimationFrame(frame);if(airlift)return flyOut(now);if(mode!=='play'&&mode!=='search')return;let d=clamp((now-last)/1000,.001,.1);last=now;
paceScene(d);
const steps=Math.ceil(d*30-1e-6),step=d/steps;
for(let i=0;i<steps&&(mode==='play'||mode==='search');i++){tick(step);if(mode==='search')advanceSearch(step)}
if(mode==='end')return;
if(mode!=='search'){renderRaid();drawHUD()}
}
addEventListener('keydown',e=>{
if(e.target.matches('input,select')&&e.code!=='Escape')return;let k=e.code;if(k==='Tab'||k==='Space')e.preventDefault();
if(e.repeat)return;if(airlift){if(k==="Space"||k==="Escape")endAirlift();return}if(mode==="inspect"){if(k==="Escape")endInspection();return}if(packKey(k))return;
if(mode==='home'){if(k==='Escape')dismiss();else if(k==='Space'&&$('modal').hidden)startRaid();return}
if(mode==='end')return;
if(mode==='search'){if(k==='Space'){held.add(k);takeAll()}else if(['Escape','Tab','KeyF'].includes(k))resume();else if(k==='KeyP')pause();return}
if(mode!=='play'){if(['Escape','KeyP','Tab','KeyM'].includes(k))resume();return}
held.add(k);
if(k==='ShiftLeft'||k==='ShiftRight'){
 const gap=elapsed-(p.lastShiftTap??-9);p.lastShiftTap=elapsed;
 if(gap>=0&&gap<=.36)engageTacSprint(false)
}
if(p.vault&&k!=='KeyP'&&k!=='Escape')return;
if(k==='Space')p.jumpBuffer=.105;
if(k==='KeyC'||k==='ControlLeft'||k==='ControlRight')beginSlide();
if(k==='KeyI')startWeaponInspect();
if(k==='KeyL'){p.lamp=!p.lamp;mechanical(.21);mirrorLast=-1}
if(practice){if(["KeyT","KeyY","KeyX"].includes(k))resetRangeArmor(k);if(k==="KeyB")swapTrial();if(k==="Tab"||k==="Escape"||k==="KeyP")quitTrial();if(k==="KeyR")action("reload");if(["KeyJ","Digit3","KeyK"].includes(k)&&typeof tacticsKeyDown==="function")tacticsKeyDown(k);return}
if(typeof tacticsKeyDown==='function'&&tacticsKeyDown(k))return;
if(k==='KeyX')engageTacSprint(true);
if(k==='KeyP'||k==='Escape')pause();
if(k==='Tab')pause('bag');if(k==='KeyM')pause('map');
if(k==='KeyR')action('reload');if(k==='KeyH')action('heal');if(k==='KeyB')cycleAmmoTier();if(k==='KeyV')startArmorRepair();if(k==='KeyQ')useSkill();if(k==='KeyG')toss();if(k==='KeyF')interactF();
if(k==='Digit1'||k==='Digit2')switchGun(k==='Digit2'?1:0)
});
function interactF(){
if(p)p.inspect=0;
if(p.vault)return;
fieldFocus();
if(nearNode){
if(task)return notice('请先完成当前动作');
if(typeof interactRaidEvent==='function'&&interactRaidEvent(nearNode))return;
if(nearNode.kind==='blinds')return toggleBlinds(nearNode.node.room);
if(nearNode.kind==='terminal'){
 p.safe=false;
 task={t:'terminal',node:nearNode.node,left:1.25,dur:1.25};
 mechanical(.45);sound(720,.13,.16,'sine',1160);return
}
if(nearNode.kind==='door')return toggleShutter(nearNode.node);
if(nearNode.kind==='vault'){
if(!canSwipe(nearNode.node))return;
const card=findVaultKeycard(p.mapId);
if(!card){
sound(210,.14,.18,'sawtooth',165);sound(175,.18,.18,'sawtooth',135,.13);
const kName=typeof keyLine!=='undefined'&&keyLine[p.mapId]?keyLine[p.mapId].name:'对应战区门禁卡';
return notice('需要「'+kName+'」或龙脊密钥（联络人任务 / 商店获取）','#ff6e59')
}
p.safe=false;
task={t:'vault',node:nearNode.node,card,left:1.5,dur:1.5};
sound(1380,.09,.15,'sine',1840);sound(920,.12,.12,'triangle',1480,.1);mechanical(.75,.18);
return
}
p.safe=false;
if(nearNode.kind==='uplink'){task={t:'uplink',node:nearNode.node,left:2,dur:2};sound(780,.12,.14,'sine',1180);sound(1320,.14,.12,'triangle',1640,.08)}
else{task={t:'plant',node:nearNode.node,left:1.8,dur:1.8};mechanical(.9);sound(960,.09,.14,'sine',1420,.08)}
return
}
searchBag()
}
function switchGun(w){if(weapon!==w){p.tap=0;p.inspect=0;p.tacSprint=0;weapon=w;task=null;p.returnForce=0;p.burst=0;p.recoil=0;p.swap=.27;mechanical(.63)}}
addEventListener('keyup',e=>held.delete(e.code));
view.onwheel=()=>{if(!practice&&mode==='play'&&!p.vault&&p.swap<=0)switchGun(1-weapon)};
view.oncontextmenu=e=>e.preventDefault();
view.onmousedown=e=>{if(mode!=='play')return;if(!document.pointerLockElement){lock();drag={x:e.clientX,y:e.clientY}}
if(e.button===1){e.preventDefault();pinField();return}
if(e.button===0)pressFire();if(e.button===2)aim=true};
addEventListener('mouseup',e=>{if(e.button===0)shoot=false;if(e.button===2)aim=false;drag=null});
addEventListener('mousemove',e=>{
if(mode!=='play')return;
let dx=e.movementX,dy=e.movementY;
if(!document.pointerLockElement){if(!drag)return;dx=e.clientX-drag.x;dy=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY}}
let sens=.000022*save.sens*mix(1,activeGun().power?Math.max(.22,.82/activeGun().power):.54,ads);turnPlayer(dx*sens,-dy*sens);
p.swayX=clamp((p.swayX||0)-dx*sens*.22,-.022,.022);p.swayY=clamp((p.swayY||0)+dy*sens*.22,-.02,.02)});
document.addEventListener('pointerlockchange',()=>{
 const hadLock=viewLocked;
 viewLocked=document.pointerLockElement===view;
 if(viewLocked){requestingView=false;if(mode!=='play'&&!unlockTimer)releaseView();return}
 if(releasingView){releasingView=false;if(mode==='play')lock();return}
 if(hadLock&&mode==='play')pause()
});
document.addEventListener('pointerlockerror',()=>{
 requestingView=false
});
addEventListener('blur',()=>{if(mode==='play'||mode==='search')pause()});
requestAnimationFrame(frame);
