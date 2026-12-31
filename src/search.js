let opened=null;
const countLeft=b=>b.contents.filter(Boolean).length;
const CONTAINER_TYPES={
 med:{name:'战地医疗堆',code:'MEDICAL CACHE',short:'医疗堆',icon:'✚',color:'#68f7c8',speed:1.12},
 safe:{name:'电子保险箱',code:'SECURITY SAFE',short:'保险箱',icon:'◈',color:'#ffd257',speed:0.86},
 parcel:{name:'特快快递盒',code:'EXPRESS PARCEL',short:'快递盒',icon:'⬡',color:'#f2be84',speed:1.30},
 weapon:{name:'重型武器箱',code:'ARSENAL CASE',short:'武器箱',icon:'▰',color:'#a4e098',speed:0.95},
 pc:{name:'加密机箱电脑',code:'WORKSTATION PC',short:'机箱电脑',icon:'▣',color:'#6fd6ff',speed:1.05},
 locker:{name:'战术储物柜',code:'TACTICAL LOCKER',short:'储物柜',icon:'▤',color:'#ccb8ff',speed:1.08},
 airdrop:{name:'战略空投舱',code:'STRATEGIC AIRDROP',short:'战略空投',icon:'✦',color:'#ff8e47',speed:0.84},
 supply:{name:'工业物资箱',code:'LOGISTICS SUPPLY',short:'物资箱',icon:'▣',color:'#cee3ea',speed:1.0},
 dropped:{name:'地面丢弃物',code:'DROPPED CARGO',short:'丢弃物',icon:'▼',color:'#d6e6ee',speed:1.4},
 vault:{name:'机密金库保险箱',code:'CLASSIFIED VAULT SAFE',short:'金库箱',icon:'◈',color:'#ffd257',speed:0.82},
 core:{name:'中控黑匣保险箱',code:'CORE BLACKBOX SAFE',short:'中控箱',icon:'◈',color:'#ff9149',speed:0.92},
 bossDrop:{name:'★ 首领重装战利品',code:'BOSS WAR CHEST',short:'首领箱',icon:'★',color:'#ff6e54',speed:0.85},
 guardDrop:{name:'守卫战术背囊',code:'COMBAT PACK',short:'战利品',icon:'▼',color:'#ffb978',speed:1.06}
};
function containerMeta(b){
 if(!b)return CONTAINER_TYPES.supply;
 if(b.meta)return b.meta;
 if(b.dropped)return CONTAINER_TYPES.dropped;
 if(b.vaultLoot)return CONTAINER_TYPES.vault;
 if(b.kind===1)return CONTAINER_TYPES.core;
 if((b.kind===2&&b.bossDrop)||b.bossDrop||b.ctype==='bossDrop')return CONTAINER_TYPES.bossDrop;
 if(b.kind===2)return CONTAINER_TYPES.guardDrop;
 if(b.ctype&&CONTAINER_TYPES[b.ctype])return CONTAINER_TYPES[b.ctype];
 return CONTAINER_TYPES.supply
}
const containerName=b=>containerMeta(b).name;
function scaleRaidItem(it){
 if(!it)return it;
 const copy={...it};
 if(copy.id==='rounds'||copy.gear==='ammo'||copy.gear==='repair'||copy.gear==='key')return syncAmmoValue(copy);
 if(save.difficulty&&!copy.core&&!copy.issued)copy.v=Math.round(copy.v*1.8);
 return copy
}
function pickSalvageId(id){
 const found=catalog.find(it=>it.id===id)||catalog[0];
 return scaleRaidItem(found)
}
function pickWeightedIds(pairs){
 let total=0;for(const [,w] of pairs)total+=w;
 let roll=Math.random()*total;
 for(const [id,w] of pairs){if((roll-=w)<=0)return pickSalvageId(id)}
 return pickSalvageId(pairs[pairs.length-1][0])
}
function rollMapKeycard(){
 const cur=clamp(p?.mapId??save?.map??0,0,3);
 const mapId=Math.random()<.72?cur:Math.floor(Math.random()*4);
 return makeKeycard(mapId)
}
function dropItem(rich,force=0){
 let weights=rich?(save.difficulty?[8,23,35,27,7]:[15,32,33,17,3]):save.difficulty?[28,36,23,11,2]:[47,32,15,5,1];
 let n=Math.random()*100,r=1;while(r<5&&n>=weights[r-1]){n-=weights[r-1];r++}
 let pool=catalog.filter(it=>it.r===(force||r)),it=pool[Math.floor(Math.random()*pool.length)];
 return {...it,v:Math.round(it.v*(save.difficulty?1.8:1))}
}
function prepareBox(b){
 if(b.contents)return;
 const entry=dist(b,start)<4&&!b.kind;
 const hd=!!save.difficulty;
 if(b.fixture)b.contents=furnitureLoot(b);
 else if(entry){
  const count=4;
  b.contents=Array.from({length:count},(_,i)=>dropItem(b.rich||b.kind===1,i<2?i+1:0));
  b.contents[2]=scaleRaidItem(gearDefs[0]);
 }else if(b.kind===1){
  const count=4+Math.floor(Math.random()*2);
  b.contents=[{name:'加密黑匣',r:4,v:0,core:true,id:'case'}];
  for(let i=1;i<count;i++){
   if(i===count-1&&Math.random()<.24)b.contents.push(rollMapKeycard());
   else b.contents.push(pickWeightedIds([['dogtag',20],['ssd',16],['chip',20],['watch',15],['bar',13],['compass',11],['ruby',2.5],['biocore',1.8],['crown',1.2]]))
  }
 }else if((b.kind===2&&b.bossDrop)||b.bossDrop||b.ctype==='bossDrop'){
  const count=5+Math.floor(Math.random()*2);
  const redWin=Math.random()<(hd?.58:.42);
  const trophy=redWin?pickWeightedIds([['ruby',32],['biocore',26],['crown',22],['server',12],['key',8]]):pickWeightedIds([['bar',28],['compass',28],['aed',24],['chip',10],['watch',10]]);
  const gearTier=(hd||Math.random()<.46)?5:4;
  const armorOrHelm=scaleRaidItem(asItem((Math.random()<.6?armorLine:helmetLine)[gearTier-1]));
  const ammo=makeAmmoStack((hd||Math.random()<.45)?5:4,38+Math.floor(Math.random()*23));
  const rep=makeRepairKit(1);
  const fifth=Math.random()<.62?rollMapKeycard():pickWeightedIds([['dogtag',32],['aed',24],['bar',22],['compass',22]]);
  b.contents=[trophy,armorOrHelm,ammo,rep,fifth];
  if(count>5)b.contents.push(pickWeightedIds([['dogtag',30],['chip',24],['watch',20],['aed',16],['biocore',6],['ruby',4]]))
 }else if(b.kind===2){
  const count=2+Math.floor(Math.random()*2);
  b.contents=Array.from({length:count},(_,i)=>i===count-1?scaleRaidItem(supplyDrop(b)):pickWeightedIds([['bandage',24],['tape',16],['battery',16],['medkit',14],['radio',12],['dogtag',b.enemy?.grade>=3?18:7],['watch',4]]))
 }else{
  const ct=b.ctype||'supply';
  if(ct==='med'){
   const count=3+Math.floor(Math.random()*3);
   const medPool=[['bandage',28],['medkit',26],['vial',17],['surgkit',16],['aed',hd?10:7],['biocore',hd?3.2:1.8]];
   b.contents=[pickWeightedIds([['bandage',34],['medkit',36],['vial',15],['surgkit',15]])];
   for(let i=1;i<count;i++){
    if(i===count-1&&Math.random()<.18)b.contents.push(makeRepairKit(0));
    else b.contents.push(pickWeightedIds(medPool))
   }
  }else if(ct==='safe'){
   const count=4+Math.floor(Math.random()*3);
   const safePool=[['dogtag',20],['chip',19],['watch',18],['bar',15],['compass',13],['ssd',8],['ruby',hd?4.2:2.8],['biocore',hd?3.0:2.0],['crown',hd?2.5:1.6],['key',hd?1.4:.9]];
   const lead=Math.random()<(hd?.20:.12)?pickWeightedIds([['ruby',34],['biocore',26],['crown',24],['key',16]]):pickWeightedIds([['watch',28],['bar',26],['compass',24],['chip',22]]);
   b.contents=[lead];
   for(let i=1;i<count;i++){
    if(i===count-1){
     const r=Math.random();
     if(r<.22)b.contents.push(rollMapKeycard());
     else if(r<.36)b.contents.push(makeAmmoStack(Math.random()<.35?5:4,24+Math.floor(Math.random()*25)));
     else b.contents.push(pickWeightedIds(safePool))
    }else b.contents.push(pickWeightedIds(safePool))
   }
  }else if(ct==='parcel'){
   const count=3+Math.floor(Math.random()*2);
   const parcelPool=[['parcelbox',32],['tape',17],['battery',15],['camera',14],['ssd',13],['tablet',7],['watch',2]];
   b.contents=[pickWeightedIds([['parcelbox',64],['ssd',20],['camera',16]])];
   for(let i=1;i<count-1;i++)b.contents.push(pickWeightedIds(parcelPool));
   const luck=Math.random();
   if(luck<(hd?.038:.025))b.contents.push(pickWeightedIds([['ruby',28],['biocore',26],['crown',22],['server',14],['key',10]]));
   else if(luck<(hd?.115:.085))b.contents.push(pickWeightedIds([['watch',28],['chip',24],['aed',20],['bar',14],['compass',14]]));
   else b.contents.push(pickWeightedIds(parcelPool))
  }else if(ct==='weapon'){
   const count=4+Math.floor(Math.random()*2);
   const rAmmo=clamp(2+Number(hd)+(b.rich&&Math.random()<.55?1:0)+(Math.random()<.3?1:0),2,5);
   const rGear=clamp(2+Number(hd)+(b.rich||Math.random()<.5?1:0)+(Math.random()<.24?1:0),2,5);
   const gRoll=Math.random();
   const gearPiece=gRoll<.42?scaleRaidItem(asItem(armorLine[rGear-1])):gRoll<.78?scaleRaidItem(asItem(helmetLine[rGear-1])):makeRepairKit(rGear>=4?1:0);
   b.contents=[makeAmmoStack(rAmmo,26+Math.floor(Math.random()*29)),gearPiece];
   if(Math.random()<.58)b.contents.push(makeAmmoStack(clamp(rAmmo+(Math.random()<.4?1:0),2,5),20+Math.floor(Math.random()*26)));
   while(b.contents.length<count)b.contents.push(pickWeightedIds([['scope',38],['radio',28],['battery',24],['dogtag',10]]))
  }else if(ct==='pc'){
   const count=3+Math.floor(Math.random()*3);
   const pcPool=[['ssd',26],['optic',20],['battery',14],['tablet',13],['gpu',15],['chip',hd?12:9],['server',hd?4.5:2.8]];
   b.contents=[pickWeightedIds([['ssd',44],['optic',24],['gpu',18],['chip',14]])];
   while(b.contents.length<count)b.contents.push(pickWeightedIds(pcPool))
  }else if(ct==='locker'){
   const count=3+Math.floor(Math.random()*2);
   const lockerPool=[['dogtag',24],['tape',17],['radio',17],['bandage',18],['watch',10],['parcelbox',8],['medkit',6]];
   b.contents=[];
   if(Math.random()<(hd?.32:.28))b.contents.push(rollMapKeycard());
   if(b.contents.length<count&&Math.random()<.34)b.contents.push(Math.random()<.3?scaleRaidItem(gearDefs[2]):makeAmmoStack(2+Math.floor(Math.random()*2),18+Math.floor(Math.random()*21)));
   while(b.contents.length<count)b.contents.push(pickWeightedIds(lockerPool))
  }else if(ct==='airdrop'){
   const count=6+Math.floor(Math.random()*2);
   const gTier=clamp(3+Number(hd)+(Math.random()<.48?1:0)+(Math.random()<.25?1:0),3,5);
   const protection=scaleRaidItem(asItem((Math.random()<.58?armorLine:helmetLine)[gTier-1]));
   const hiAmmo=makeAmmoStack(Math.random()<(hd?.56:.4)?5:4,42+Math.floor(Math.random()*19));
   const airValuables=[['scope',13],['tablet',13],['gpu',14],['surgkit',10],['dogtag',10],['chip',11],['aed',9],['bar',7],['compass',6],['ruby',3],['biocore',2.4],['crown',1.6],['server',1.2]];
   b.contents=[protection,hiAmmo,makeRepairKit(1)];
   while(b.contents.length<count)b.contents.push(pickWeightedIds(airValuables))
  }else{
   const count=b.rich?5+Math.floor(Math.random()*3):3+Math.floor(Math.random()*3);
   const supPool=b.rich?[['coil',10],['bearing',10],['wrench',10],['battery',15],['radio',13],['optic',13],['camera',11],['scope',7],['gpu',6],['chip',4],['ruby',1]]:[['tape',20],['coil',16],['bearing',14],['wrench',14],['parcelbox',10],['bandage',8],['battery',8],['radio',5],['optic',5]];
   b.contents=Array.from({length:count},()=>pickWeightedIds(supPool));
   if(Math.random()<.4)b.contents[count-1]=scaleRaidItem(supplyDrop(b))
  }
 }
 const spd=entry?1:(containerMeta(b).speed||1);
 b.durations=b.contents.map(it=>it.core?.96:+(([0,.33,.46,.66,1.08,1.52][it.r]+.026*(area(it)-1))/spd).toFixed(3));
 b.found=0;b.progress=0;b.extra=false
}
function openContainerMesh(b){
 if(!b?.mesh)return;
 if(b.fixture){b.hasArticulatedOpen=true;mechanical(.71);return}
 let lid=null,door=null;
 b.mesh.traverse(o=>{
  if(o===b.mesh||/_p\d+$/.test(o.name||''))return;
  const nm=o.name||'';
  if(!lid&&(nm==='Lid'||/^Lid(\.\d+|_|$)/i.test(nm)||/_Lid(\.\d+)?$/i.test(nm)))lid=o;
  if(!door&&(nm==='Door'||/^Door(\.\d+|_|$)/i.test(nm)||/_Door(\.\d+)?$/i.test(nm)))door=o
 });
 if(lid){
  if(lid.userData.baseY===undefined)lid.userData.baseY=lid.position.y;
  if(b.ctype==='airdrop'){lid.position.y=lid.userData.baseY+.18;lid.rotation.x=-.38}
  else lid.rotation.x=-1.12;
  b.hasArticulatedOpen=true
 }else if(door){
  door.rotation.y=-1.25;
  b.hasArticulatedOpen=true
 }else{
  b.mesh.scale.y=b.kind===2?.56:.82
 }
}
function searchBag(){
 if(mode!=='play'||!near||near.locked||near.used||near.vaultLoot&&!raidVault?.open)return;
 if(task)return notice('请先完成当前动作');
 if(near.loose)return collectLoose(near);
 opened=near;let b=opened;prepareBox(b);layoutCrate(b);
 b.knownIndex=-1;b.meterIndex=-1;b.meterAt=0;
 mode='search';resetKeys();releaseForSearch();
 openContainerMesh(b);
 openLoadout();sound(850,.2,.18,'noise')
}
function advanceSearch(dt){
let b=opened;if(!b||mode!=='search')return;
if(b.found<b.contents.length){
 const quick=held.has('Space')&&!moving;
 b.progress+=dt*(quick?(b.contents[b.found]?.r>=4?1.18:1.65):1);
 while(b.found<b.contents.length&&b.progress>=b.durations[b.found]){
 let idx=b.found++,it=b.contents[idx];b.progress-=b.durations[idx];
 b.windup=false;
 const grid=uiRefs?.finds||$('finds');
 if(activeScanEl&&activeScanEl.parentNode===grid)activeScanEl.remove();
 else grid.querySelector('.scanning')?.remove();
 activeScanEl=null;
 let tile=null;
 if(it){
  const html=packTile(it,idx,'box');
  grid.insertAdjacentHTML('beforeend',html);tile=grid.lastElementChild;
  grid.tileMap.set(it,{node:tile,html})
 }
 if(b.found<b.contents.length){
  const item=b.contents[b.found],html=packTile(item,b.found,'box',false);
  grid.insertAdjacentHTML('beforeend',html);
  activeScanEl=grid.lastElementChild;
  grid.tileMap.set(item,{html,node:activeScanEl})
 }
 caseScan(b);
  if(it){reveal(it,idx,tile);b.sweepAt=elapsed+(it.r>=4?.32:.14)}
 positionScan()
 }
}
 if(held.has('Space')&&!moving&&b.sweepAt&&elapsed>=b.sweepAt){
  b.sweepAt=0;takeAll();if(mode!=='search')return
 }
 if(b.found!==b.meterIndex||elapsed>=(b.meterAt||0)||damageTime>.68){
  b.meterIndex=b.found;b.meterAt=elapsed+1/50;searchMeters()
 }
}
function searchMeters(){
let b=opened,n=b.contents.length,r=uiRefs;
tickScan(b);
let status=b.found===n?'搜索完成':'搜索中 '+(b.found+1)+' / '+n;
const scanLbl=r?.scanLabel||$('scanLabel');
if(scanLbl&&r?.lastStatus!==status){if(r)r.lastStatus=status;scanLbl.textContent=status}
let count=b.found<n?Math.floor(100*b.progress/b.durations[b.found])+'%':'剩余 '+countLeft(b)+' 件';
const scanNum=r?.scanNumber||$('scanNumber');
if(scanNum&&r?.lastCount!==count){if(r)r.lastCount=count;scanNum.textContent=count}
const quick=held.has('Space');
const label=quick?'快速搜取':b.found===n?'全部拾取':'拾取已发现';
const pickLbl=r?.pickupLabel||$('pickupLabel');
if(pickLbl&&r?.lastPick!==label){if(r)r.lastPick=label;pickLbl.textContent=label}
const totalEl=r?.crateTotal||$('crateTotal'),takeBtn=r?.takeAll||$('takeAll');
if(b.knownIndex!==b.found||!totalEl?.textContent){
 const known=b.contents.slice(0,b.found).filter(Boolean);
 b.knownIndex=b.found;if(takeBtn)takeBtn.disabled=!known.length;
 if(totalEl)totalEl.textContent='ⓒ '+fmt(value(known))
}
let armor=armorLabel(),armorEl=r?.armorLabel||$('armorLabel');
if(armorEl&&r?.lastArmor!==armor){
 if(r)r.lastArmor=armor;armorEl.textContent=armor;
 let body=r?.bodyText||(r?.wearables||document).querySelector('[data-equip=body] b');
 if(body&&p.gear.body)body.textContent=gearText(p.gear.body)
}
let k=b.found<n?(b.found+b.progress/b.durations[b.found])/n:1;
const progEl=r?.scanProgress||$('scanProgress');
if(progEl)progEl.style.transform='scaleX('+k+')';
let alertOn=damageTime>0;
let msg=(alertOn?'受击中！按 F 返回　':p.safe&&elapsed<15?'保护 '+Math.ceil(15-elapsed)+'s　':'')+'生命 '+Math.ceil(p.hp)+'　 /　'+timer(480-elapsed);
const dangerEl=r?.danger||$('danger');
if(dangerEl){
 if(r?.lastDanger!==msg){if(r)r.lastDanger=msg;dangerEl.textContent=msg}
 if(r?.lastAlert!==alertOn){if(r)r.lastAlert=alertOn;dangerEl.classList.toggle('alert',alertOn)}
}
}
function rewardPickup(b,it){
 if(it.core){
 spawn(15,-13,true);spawn(-14,1,true);for(let e of foes.slice(-2)){e.aware=13;e.last={x:p.x,z:p.z}}
 notice('中控警报　两名精锐正在赶来','#ff9761');}
 if(!b.extra){
 b.extra=true;
 if(b.kind===2){p.reserve[0]+=20;if(p.gear.body){p.armor=Math.min(armorCap(p.gear.body),p.armor+12);p.gear.body.dur=p.armor}notice(p.pen+'级主武器弹药 +20',tiers[p.pen][2])}
 else if(!b.kind&&b.ctype==='med'){p.heals++;notice('战地医疗补给 · 医疗包 +1','#68f7c8')}
 else if(!b.kind&&Math.random()<.36){p.heals++;notice('附加补给　医疗包 +1')}
 }}
