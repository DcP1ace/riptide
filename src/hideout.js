// Riptide v4.0 Pillar 1 — Tactical Hideout Base Upgrades, Crafting Workshop & 6-Slot GPU Crypto Farm
let hideoutTab='facilities',hideoutTickTimer=null;
const HIDEOUT_GPU_RATE=2400,HIDEOUT_GPU_RAID_BONUS=1500,HIDEOUT_MAX_HOURS=24;

const HIDEOUT_FACILITIES=[
 {
  key:'med',num:'01',code:'MEDBAY // TRIAGE',name:'医疗工作站',accent:'#65ffcc',
  icon:'<path d="M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8z" fill="#65ffcc26" stroke="#65ffcc" stroke-width="2"/><path d="M5 25h6l2.5-5 3.5 9 3-6 2 2h5" fill="none" stroke="#b8ffea" stroke-width="1.8"/>',
  summary:'战地创伤急救、防弹插板复合修补与高阶生物药剂合成中枢。',
  levels:[
   {reqs:[['bandage',2]],cost:1800,perk:'解锁便携修甲包与基础医疗合成'},
   {reqs:[['medkit',1],['vial',1]],cost:4200,perk:'每局出战额外 +1 医疗包，解锁重型修甲包合成'},
   {reqs:[['surgkit',1],['aed',1]],cost:9500,perk:'局内打药/修甲耗时 -20%，解锁除颤仪与大红舱芯合成'}
  ]
 },
 {
  key:'ammo',num:'02',code:'MUNITIONS // CNC',name:'弹药精密台',accent:'#ff9647',
  icon:'<path d="M9 26V13l4-8 4 8v13zm10 0V11l4-7 4 7v15z" fill="#ff964729" stroke="#ff9647" stroke-width="2"/><path d="M6 26h20v3H6z" fill="#ffb87a"/>',
  summary:'数控钨芯车床与高压复装药室，支持 3 至 5 级特种穿甲弹按匣合成。',
  levels:[
   {reqs:[['coil',2]],cost:2000,perk:'解锁 3级穿甲弹 ×60 精密复装合成'},
   {reqs:[['bearing',2],['wrench',1]],cost:4800,perk:'解锁 4级重穿弹 ×60 钨芯压装合成'},
   {reqs:[['chip',1],['battery',2]],cost:10500,perk:'解锁 5级赤潮弹 ×60 顶级穿甲弹合成'}
  ]
 },
 {
  key:'intel',num:'03',code:'SIGINT // CIPHER',name:'情报破译中心',accent:'#67d4ff',
  icon:'<circle cx="16" cy="16" r="11" fill="#67d4ff1c" stroke="#67d4ff" stroke-width="2"/><circle cx="16" cy="16" r="5.5" fill="none" stroke="#67d4ff88" stroke-dasharray="3 2" stroke-width="1.6"/><path d="M16 16l8-6" stroke="#aef2ff" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="2.3" fill="#65ffcc"/>',
  summary:'战区无线电截获、RFID 门禁磁卡克隆与加密悬赏网络增幅终端。',
  levels:[
   {reqs:[['radio',1],['ssd',1]],cost:2400,perk:'行动委托赏金 +12%，解锁当前战区门禁卡合成'},
   {reqs:[['optic',1],['tablet',1]],cost:5600,perk:'行动委托赏金 +24%，局内 M 地图标记未搜刮保险箱'},
   {reqs:[['chip',1],['dogtag',2]],cost:11500,perk:'行动委托赏金 +36%，解锁万能「龙脊密钥」与大红联合成型'}
  ]
 },
 {
  key:'farm',num:'04',code:'HASHFARM // RACK',name:'算力服务器矿场',accent:'#c78cff',
  icon:'<rect x="4" y="6" width="24" height="20" rx="2.5" fill="#c78cff21" stroke="#c78cff" stroke-width="2"/><circle cx="11" cy="16" r="4.3" fill="none" stroke="#e4c7ff" stroke-width="1.7"/><circle cx="21" cy="16" r="4.3" fill="none" stroke="#e4c7ff" stroke-width="1.7"/><path d="M8 26v3h16v-3" stroke="#ffcb76" stroke-width="2"/>',
  summary:'6 槽位液冷工业显卡阵列，提供 24h 离线被动挖矿与成功撤离算力分红。',
  levels:[
   {reqs:[['battery',1],['ssd',1]],cost:3200,perk:'解锁 2 个显卡机架槽位（被动挖矿 + 撤离分红）'},
   {reqs:[['coil',2],['tablet',1]],cost:6800,perk:'扩容至 4 个显卡机架槽位（满载 ⓒ 9,600/小时）'},
   {reqs:[['chip',2]],cost:14000,perk:'满配 6 个显卡机架槽位（满载 ⓒ 14,400/小时 + 撤离 +ⓒ 9,000）'}
  ]
 },
 {
  key:'vault',num:'05',code:'VAULT // GAMMA',name:'军械保险金库',accent:'#ffcb60',
  icon:'<rect x="5" y="5" width="22" height="22" rx="3" fill="#ffcb6021" stroke="#ffcb60" stroke-width="2"/><circle cx="16" cy="16" r="5.5" fill="none" stroke="#ffe59e" stroke-width="2"/><path d="M16 8v3m0 10v3M8 16h3m10 0h3" stroke="#ffe59e" stroke-width="1.8"/>',
  summary:'军械供应链议价金库与高强度防爆个人保险箱（满级永久升级 3×2 伽马箱）。',
  levels:[
   {reqs:[['tape',2]],cost:2200,perk:'改枪台购买枪械配件永久享 9 折优惠'},
   {reqs:[['bar',1]],cost:6500,perk:'改枪台购买枪械配件永久享 8 折优惠'},
   {reqs:[['compass',1],['bar',1]],cost:15000,perk:'改枪配件 75 折 + 个人保险箱永久扩容至 3×2 (6格伽马箱)'}
  ]
 }
];

const HIDEOUT_RECIPES=[
 {
  id:'repairKit',title:'便携护甲维修包',tag:'战地整备',
  gates:[['med',1]],reqs:[['bandage',1],['tape',1]],cost:400,
  desc:'75 点陶瓷修补胶与绑带（1×2 格），局内按 V 或在仓库随时修补受损护甲。',
  make:()=>typeof makeRepairKit==='function'?makeRepairKit(0):{id:'repairKit',gear:'repair',r:2,name:'便携护甲维修包',pts:75,maxPts:75,v:1150}
 },
 {
  id:'repairHeavy',title:'重型复合修甲包',tag:'重甲维护',
  gates:[['med',2]],reqs:[['medkit',1],['tape',1]],cost:900,
  desc:'160 点军用插板维护箱（2×2 格，可入保险箱），持久续航 4–5 级重甲。',
  make:()=>typeof makeRepairKit==='function'?makeRepairKit(1):{id:'repairHeavy',gear:'repair',r:4,name:'重型复合修甲包',pts:160,maxPts:160,v:2700}
 },
 {
  id:'aed',title:'自动除颤仪',tag:'高值医疗',
  gates:[['med',3]],reqs:[['surgkit',1],['battery',1]],cost:2200,
  desc:'传说级急救复苏设备（2×2 格），既可高价出售也可用于合成绝密大红舱芯。',
  make:()=>({...catalog.find(c=>c.id==='aed')})
 },
 {
  id:'ammo3',title:'3级穿甲弹 ×60',tag:'弹药复装',
  gates:[['ammo',1]],reqs:[['coil',1],['bearing',1]],cost:350,
  desc:'钢芯穿甲弹整组 60 发（占 1×1 格），有效击穿常规守卫 3 级防弹插板。',
  make:()=>makeAmmoStack(3,60)
 },
 {
  id:'ammo4',title:'4级重穿弹 ×60',tag:'弹药复装',
  gates:[['ammo',2]],reqs:[['wrench',1],['battery',1]],cost:950,
  desc:'硬化钨芯重穿弹 60 发（占 1×1 格），针对封锁区精锐守卫 4 级重甲。',
  make:()=>makeAmmoStack(4,60)
 },
 {
  id:'ammo5',title:'5级赤潮弹 ×60',tag:'顶级穿甲',
  gates:[['ammo',3]],reqs:[['chip',1],['coil',1]],cost:2600,
  desc:'实验级赤潮超速穿甲弹 60 发（占 1×1 格），正面撕裂重装首领 5 级堡垒甲。',
  make:()=>makeAmmoStack(5,60)
 },
 {
  id:'keycard',title:'当前战区门禁卡 (3/3次)',tag:'门禁克隆',
  gates:[['intel',1]],reqs:[['dogtag',1],['ssd',1]],cost:1600,
  desc:'按当前所选部署战区破译对应机密金库磁卡（3/3 次，1×1 格可存入保险箱）。',
  make:()=>{
   const idx=clamp(Number.isInteger(save.map)?save.map:0,0,3);
   return typeof makeKeycard==='function'?makeKeycard(idx,3):{...asItem(keyLine[idx]),uses:3,maxUses:3}
  }
 },
 {
  id:'biocore',title:'生物复苏舱芯',tag:'绝密大红',
  gates:[['med',3],['intel',3]],reqs:[['aed',2],['chip',1],['surgkit',1]],cost:12000,
  desc:'绝密级高价值生命维持核心（2×2 格），联合医疗与情报满级权限精密封装。',
  make:()=>({...catalog.find(c=>c.id==='biocore')})
 },
 {
  id:'masterKey',title:'龙脊密钥',tag:'万能红卡',
  gates:[['intel',3]],reqs:[['tablet',1],['dogtag',2],['chip',1]],cost:16000,
  desc:'全战区通用最高权限绝密密钥（无限次数，不掉耐久），可刷开任意机密金库。',
  make:()=>({...catalog.find(c=>c.id==='key')})
 }
];

function ensureHideout(){
 const raw=save.hideout&&typeof save.hideout==='object'?save.hideout:null;
 if(!raw){
  save.hideout={med:0,ammo:0,intel:0,farm:0,vault:0,gpus:0,lastClaim:Date.now(),minedTotal:0,crafted:0};
  return save.hideout
 }
 raw.med=clamp(Math.floor(Number(raw.med)||0),0,3);
 raw.ammo=clamp(Math.floor(Number(raw.ammo)||0),0,3);
 raw.intel=clamp(Math.floor(Number(raw.intel)||0),0,3);
 raw.farm=clamp(Math.floor(Number(raw.farm)||0),0,3);
 raw.vault=clamp(Math.floor(Number(raw.vault)||0),0,3);
 raw.gpus=clamp(Math.floor(Number(raw.gpus)||0),0,6);
 raw.lastClaim=Number(raw.lastClaim)>0?Number(raw.lastClaim):Date.now();
 raw.minedTotal=Math.max(0,Math.floor(Number(raw.minedTotal)||0));
 raw.crafted=Math.max(0,Math.floor(Number(raw.crafted)||0));
 return raw
}

// Zero-regression read-only getters: never mutate `save` at Lv.0 / fresh profile.
function hideoutSafeDims(){
 return (save.hideout?.vault||0)>=3?[3,2]:[2,2]
}
function hideoutBonusHeals(){
 return (save.hideout?.med||0)>=2?1:0
}
function hideoutHealScale(){
 return (save.hideout?.med||0)>=3?0.8:1
}
function hideoutBountyMult(){
 const lv=clamp(Math.floor(Number(save.hideout?.intel)||0),0,3);
 return lv?+(1+0.12*lv).toFixed(2):1
}
function hideoutModDiscount(){
 const lv=clamp(Math.floor(Number(save.hideout?.vault)||0),0,3);
 return [1,0.9,0.8,0.75][lv]
}
function hideoutIntelLevel(){
 return clamp(Math.floor(Number(save.hideout?.intel)||0),0,3)
}

function hideoutResolveId(it){
 if(!it||it.core||it.issued)return '';
 if(it.id)return it.id;
 const c=catalog.find(m=>m.name===it.name);
 return c?c.id:''
}
function hideoutEligibleIndices(itemId){
 const arr=Array.isArray(save.stash)?save.stash:[];
 const found=[];
 for(let i=0;i<arr.length;i++){
  const it=arr[i];
  if(!it||it.core||it.issued||it.gear)continue;
  if(hideoutResolveId(it)===itemId)found.push({idx:i,v:Number(it.v)||0})
 }
 found.sort((a,b)=>a.v-b.v||a.idx-b.idx);
 return found.map(x=>x.idx)
}
function hideoutStashCount(itemId){
 return hideoutEligibleIndices(itemId).length
}
function hideoutCatalogMeta(itemId){
 return catalog.find(c=>c.id===itemId)||{id:itemId,name:itemId,v:0,r:1}
}
function hideoutItemArt(it){
 const id=it?.id||hideoutResolveId(it);
 if(id&&id!=='rounds'&&typeof raidIconTag==='function'&&typeof raidIcons==='object'&&raidIcons&&raidIcons[id])return raidIconTag(id);
 return itemArt(it)
}
function hideoutCanAfford(reqs,moneyCost){
 if((save.money||0)<moneyCost)return false;
 const agg=new Map();
 for(const [id,n] of reqs)agg.set(id,(agg.get(id)||0)+n);
 for(const [id,n] of agg)if(hideoutStashCount(id)<n)return false;
 return true
}
function hideoutConsume(reqs,moneyCost){
 if(!hideoutCanAfford(reqs,moneyCost))return false;
 const agg=new Map();
 for(const [id,n] of reqs)agg.set(id,(agg.get(id)||0)+n);
 const drop=[];
 for(const [id,n] of agg){
  const idxList=hideoutEligibleIndices(id);
  if(idxList.length<n)return false;
  for(let k=0;k<n;k++)drop.push(idxList[k])
 }
 drop.sort((a,b)=>b-a).forEach(i=>save.stash.splice(i,1));
 save.money-=moneyCost;
 if(typeof fee==='function'&&fee(save.kit)>save.money)save.kit=0;
 return true
}

function hideoutMiningSnapshot(now=Date.now()){
 const raw=save.hideout;
 const farm=clamp(Math.floor(Number(raw?.farm)||0),0,3);
 const maxSlots=farm*2;
 const gpus=clamp(Math.floor(Number(raw?.gpus)||0),0,6);
 const lastClaim=Number(raw?.lastClaim)>0?Number(raw.lastClaim):now;
 const elapsedMs=gpus>0?clamp(now-lastClaim,0,HIDEOUT_MAX_HOURS*3600000):0;
 const hours=elapsedMs/3600000;
 const hourly=gpus*HIDEOUT_GPU_RATE;
 const exact=hours*hourly;
 const claimable=Math.floor(exact);
 const cap=HIDEOUT_MAX_HOURS*hourly;
 return {farm,maxSlots,gpus,elapsedMs,hours,hourly,exact,claimable,cap,raidBonus:gpus*HIDEOUT_GPU_RAID_BONUS}
}

function onHideoutRaidEnd(win){
 if(win!==true||!(save.hideout?.gpus>0))return '';
 const h=ensureHideout();
 if(!h.gpus)return '';
 const bonus=HIDEOUT_GPU_RAID_BONUS*h.gpus;
 save.money+=bonus;
 h.minedTotal+=bonus;
 persist();
 return `<div class="caseProof">算力矿场分红　/　${h.gpus} 张工业显卡在线　+ⓒ ${fmt(bonus)}</div>`
}

function normalizeHideoutTab(tab){
 if(tab===1||tab==='craft'||tab==='workshop'||tab==='crafting')return 'craft';
 if(tab===2||tab==='farm'||tab==='mining'||tab==='gpu')return 'farm';
 return 'facilities'
}

function upgradeHideout(facKey){
 if(typeof mode!=='undefined'&&mode!=='home')return false;
 const h=ensureHideout();
 const fac=typeof facKey==='number'?HIDEOUT_FACILITIES[facKey]:HIDEOUT_FACILITIES.find(f=>f.key===facKey||f.name.includes(String(facKey)));
 if(!fac)return false;
 const lv=h[fac.key]||0;
 if(lv>=3){toast(`${fac.name} 已达最高等级 Lv.3`);return false}
 const step=fac.levels[lv];
 if(!hideoutConsume(step.reqs,step.cost)){
  toast('仓库材料或港币不足，无法升级 '+fac.name);
  return false
 }
 h[fac.key]=lv+1;
 if(fac.key==='farm'&&h.gpus===0)h.lastClaim=Date.now();
 persist();homeUI();
 if(typeof audioOn==='function'){audioOn();mechanical(.85);ding()}
 if($('modal')&&!$('modal').hidden&&document.querySelector('.hideoutShell'))hideoutDialog(hideoutTab);
 toast(`✓ ${fac.name} 已升级至 Lv.${lv+1} · ${step.perk}`);
 return true
}

function hideoutGatesMet(gates){
 const h=save.hideout||{};
 return gates.every(([k,lv])=>(h[k]||0)>=lv)
}

function craftHideout(recipeKey){
 if(typeof mode!=='undefined'&&mode!=='home')return false;
 const h=ensureHideout();
 const rec=typeof recipeKey==='number'?HIDEOUT_RECIPES[recipeKey]:HIDEOUT_RECIPES.find(r=>r.id===recipeKey||r.title===recipeKey||r.title.includes(String(recipeKey)));
 if(!rec)return false;
 if(!hideoutGatesMet(rec.gates)){
  const needTxt=rec.gates.map(([k,lv])=>`${HIDEOUT_FACILITIES.find(f=>f.key===k)?.name||k} Lv.${lv}`).join(' + ');
  toast(`设施等级不足（需 ${needTxt}）`);
  return false
 }
 if(!hideoutConsume(rec.reqs,rec.cost)){
  toast('合成材料或工本费不足');
  return false
 }
 const crafted=rec.make();
 if(typeof syncAmmoValue==='function'&&(crafted.id==='rounds'||crafted.gear==='repair'||crafted.gear==='key'))syncAmmoValue(crafted);
 save.stash.push(crafted);
 h.crafted=(h.crafted||0)+1;
 persist();homeUI();
 if(typeof audioOn==='function'){audioOn();mechanical(.72);ding()}
 if($('modal')&&!$('modal').hidden&&document.querySelector('.hideoutShell'))hideoutDialog(hideoutTab);
 const extra=crafted.id==='rounds'?` ×${crafted.count||60}发`:crafted.gear==='key'?` (${crafted.uses||3}/${crafted.maxUses||3}次)`:'';
 toast(`✓ 合成完成 · ${crafted.name}${extra} 已存入仓库`);
 return true
}

function insertHideoutGpu(){
 if(typeof mode!=='undefined'&&mode!=='home')return false;
 const h=ensureHideout(),maxSlots=h.farm*2;
 if(maxSlots<=0){toast('请先将「算力服务器矿场」升级至 Lv.1 解锁显卡插槽');return false}
 if(h.gpus>=maxSlots){toast(`当前矿场机架已满 (${h.gpus}/${maxSlots} 槽位)`);return false}
 const idxList=hideoutEligibleIndices('gpu');
 if(!idxList.length){toast('仓库中没有可用的「工业显卡」');return false}
 const now=Date.now(),snap=hideoutMiningSnapshot(now);
 save.stash.splice(idxList[0],1);
 const prev=h.gpus;
 h.gpus=prev+1;
 if(prev<=0)h.lastClaim=now;
 else h.lastClaim=now-Math.min(HIDEOUT_MAX_HOURS*3600000,(snap.exact/(h.gpus*HIDEOUT_GPU_RATE))*3600000);
 persist();homeUI();
 if(typeof audioOn==='function'){audioOn();mechanical(.8);sound(880,.12,.11,'sine',1320)}
 if($('modal')&&!$('modal').hidden&&document.querySelector('.hideoutShell'))hideoutDialog('farm');
 toast(`✓ 已插入工业显卡 (${h.gpus}/${maxSlots} 在线 · ⓒ ${fmt(h.gpus*HIDEOUT_GPU_RATE)}/小时)`);
 return true
}

function removeHideoutGpu(){
 if(typeof mode!=='undefined'&&mode!=='home')return false;
 const h=ensureHideout();
 if(h.gpus<=0){toast('当前机架没有已安装的工业显卡');return false}
 const now=Date.now(),snap=hideoutMiningSnapshot(now);
 let settled=0;
 h.gpus--;
 if(h.gpus<=0){
  if(snap.claimable>0){
   settled=snap.claimable;
   save.money+=settled;
   h.minedTotal+=settled
  }
  h.lastClaim=now
 }else{
  h.lastClaim=now-Math.min(HIDEOUT_MAX_HOURS*3600000,(snap.exact/(h.gpus*HIDEOUT_GPU_RATE))*3600000)
 }
 const tpl=catalog.find(c=>c.id==='gpu')||{name:'工业显卡',v:6800,r:3,id:'gpu'};
 save.stash.push({...tpl});
 persist();homeUI();
 if(typeof audioOn==='function'){audioOn();mechanical(.68)}
 if($('modal')&&!$('modal').hidden&&document.querySelector('.hideoutShell'))hideoutDialog('farm');
 toast(settled>0?`已取回工业显卡至仓库（同步结算算力收益 +ⓒ ${fmt(settled)}）`:'已取回 1 张工业显卡至仓库');
 return true
}

function claimHideoutMining(){
 if(typeof mode!=='undefined'&&mode!=='home')return 0;
 const h=ensureHideout(),now=Date.now(),snap=hideoutMiningSnapshot(now);
 if(snap.claimable<=0){toast('当前累计算力收益不足 ⓒ 1，请稍候领取');return 0}
 const gain=snap.claimable,rem=Math.max(0,snap.exact-gain);
 save.money+=gain;
 h.minedTotal+=gain;
 h.lastClaim=h.gpus>0&&snap.hours<HIDEOUT_MAX_HOURS?now-(rem/(h.gpus*HIDEOUT_GPU_RATE))*3600000:now;
 persist();homeUI();
 if(typeof audioOn==='function'){audioOn();ding()}
 if($('modal')&&!$('modal').hidden&&document.querySelector('.hideoutShell'))hideoutDialog(hideoutTab);
 toast(`✓ 已领取算力矿场收益　+ⓒ ${fmt(gain)}`);
 return gain
}

function hideoutFormatTimer(ms){
 const s=Math.max(0,Math.floor(ms/1000));
 const hh=String(Math.floor(s/3600)).padStart(2,'0');
 const mm=String(Math.floor((s%3600)/60)).padStart(2,'0');
 const ss=String(s%60).padStart(2,'0');
 return `${hh}:${mm}:${ss}`
}

function stopHideoutTicker(){
 if(hideoutTickTimer){clearInterval(hideoutTickTimer);hideoutTickTimer=null}
}
function tickHideoutDom(){
 const modal=$('modal');
 const shell=modal&&!modal.hidden?modal.querySelector('.hideoutShell'):null;
 if(!shell){stopHideoutTicker();return}
 const snap=hideoutMiningSnapshot(Date.now());
 const bYield=$('hideoutBannerYield');
 if(bYield)bYield.textContent=`ⓒ ${fmt(snap.claimable)}`;
 const tabBadge=$('hideoutFarmBadge');
 if(tabBadge){
  tabBadge.textContent=snap.claimable>0?`+ⓒ ${fmt(snap.claimable)}`:`${snap.gpus}/${snap.maxSlots} GPU`;
  tabBadge.classList.toggle('ready',snap.claimable>0)
 }
 const liveMain=$('hideoutLiveYield');
 if(liveMain)liveMain.textContent=`ⓒ ${fmt(snap.claimable)}`;
 const liveSub=$('hideoutLiveSub');
 if(liveSub)liveSub.textContent=snap.gpus>0?`.${String(Math.floor((snap.exact%1)*100)).padStart(2,'0')}  ·  缓冲 ${hideoutFormatTimer(snap.elapsedMs)} / 24:00:00`:'机架待机中 · 插入工业显卡后自动开始 24h 算力挖矿';
 const bar=$('hideoutBufferBar');
 if(bar)bar.style.width=`${Math.min(100,(snap.hours/HIDEOUT_MAX_HOURS)*100).toFixed(2)}%`;
 const claimBtn=$('claimMiningBtn');
 if(claimBtn){
  const off=snap.claimable<=0;
  if(claimBtn.disabled!==off)claimBtn.disabled=off;
  const want=snap.claimable>0?`领取算力收益　+ⓒ ${fmt(snap.claimable)}`:'领取算力收益';
  if(claimBtn.textContent!==want)claimBtn.textContent=want
 }
}
function startHideoutTicker(){
 stopHideoutTicker();
 hideoutTickTimer=setInterval(tickHideoutDom,250)
}

function hideoutIngChips(reqs,moneyCost){
 const parts=reqs.map(([id,need])=>{
  const meta=hideoutCatalogMeta(id),have=hideoutStashCount(id),ok=have>=need;
  return `<div class="hdIng ${ok?'ingOk':'ingLack'}" data-ing="${id}">
   <span class="hdIngArt">${hideoutItemArt(meta)}</span>
   <div class="hdIngCopy"><b>${meta.name}</b><small class="${ok?'ok':'lack'}">已拥有 ${have} / 需要 ${need}</small></div>
  </div>`
 });
 const moneyOk=(save.money||0)>=moneyCost;
 parts.push(`<div class="hdIng hdIngFee ${moneyOk?'ingOk':'ingLack'}">
  <span class="hdFeeGlyph">ⓒ</span>
  <div class="hdIngCopy"><b>港币经费</b><small class="${moneyOk?'ok':'lack'}">已拥有 ${fmt(save.money)} / 需要 ${fmt(moneyCost)}</small></div>
 </div>`);
 return `<div class="hdIngList">${parts.join('')}</div>`
}

function renderHideoutFacilities(h){
 return `<div class="facilityGrid">${HIDEOUT_FACILITIES.map(f=>{
  const lv=h[f.key]||0,next=f.levels[lv],maxed=lv>=3;
  const canUp=!maxed&&hideoutCanAfford(next.reqs,next.cost);
  const pips=[1,2,3].map(n=>`<i class="${n<=lv?'on':n===lv+1?'next':''}">Lv.${n}</i>`).join('');
  const milestones=f.levels.map((m,idx)=>{
   const st=idx<lv?'done':idx===lv?'cur':'lock';
   return `<div class="hdMile ${st}"><span>${idx<lv?'✓':'0'+(idx+1)}</span><p>${m.perk}</p></div>`
  }).join('');
  const extraBtn=f.key==='farm'&&lv>0?`<button type="button" class="secondary hdJumpBtn" onclick="hideoutDialog('farm')">打开矿场 (${h.gpus}/${lv*2})</button>`:'';
  return `<article class="facilityCard ${maxed?'isMax':canUp?'canUp':''}" data-facility="${f.key}" style="--fac:${f.accent}">
   <div class="facHead">
    <svg class="facEmblem" viewBox="0 0 32 32" aria-hidden="true">${f.icon}</svg>
    <div class="facTitle"><small>${f.num}　/　${f.code}</small><h3>${f.name}</h3></div>
    <div class="facPips">${pips}</div>
   </div>
   <p class="facDesc">${f.summary}</p>
   <div class="facMiles">${milestones}</div>
   ${maxed?`<div class="facMaxBox">✓ 设施已满级运行（Lv.3 MAX）</div>`:`<div class="facReqBox"><div class="facReqHead"><span>下一阶段：<b>Lv.${lv} → Lv.${lv+1}</b></span><em>ⓒ ${fmt(next.cost)}</em></div>${hideoutIngChips(next.reqs,next.cost)}</div>`}
   <div class="facFoot">
    ${extraBtn}
    <button type="button" class="${maxed?'secondary':canUp?'primary':'secondary'} facUpBtn" data-upgrade="${f.key}" ${maxed||!canUp?'disabled':''} onclick="upgradeHideout('${f.key}')">${maxed?'✓ 已达最高等级 Lv.3':canUp?`升级至 Lv.${lv+1}　·　ⓒ ${fmt(next.cost)}`:`材料不足　·　升级 Lv.${lv+1}`}</button>
   </div>
  </article>`
 }).join('')}</div>`
}

function hideoutOwnedOutputCount(preview){
 const lo=Array.isArray(save.loadout)?save.loadout:[];
 const all=[...lo,...(save.stash||[])];
 if(preview.id==='rounds')return all.reduce((n,o)=>n+(o?.id==='rounds'&&o.r===preview.r?(o.count||0):0),0)+' 发';
 return all.filter(o=>o&&(o.id===preview.id||hideoutResolveId(o)===preview.id)).length+' 件'
}

function renderHideoutWorkshop(h){
 const curMap=getMapList()[clamp(save.map||0,0,3)];
 return `<div class="craftGrid">${HIDEOUT_RECIPES.map(r=>{
  const preview=r.make();
  const [w,ht]=sizes(preview);
  const gatesOk=hideoutGatesMet(r.gates);
  const affordOk=hideoutCanAfford(r.reqs,r.cost);
  const ready=gatesOk&&affordOk;
  const gateBadges=r.gates.map(([k,lv])=>{
   const fac=HIDEOUT_FACILITIES.find(f=>f.key===k);
   const ok=(h[k]||0)>=lv;
   return `<span class="hdGate ${ok?'ok':'lock'}">${ok?'✓':'🔒'} ${fac?.name||k} Lv.${lv}</span>`
  }).join('');
  const subTitle=r.id==='keycard'?`当前目标战区：${curMap.name} → ${preview.name}`:r.desc;
  return `<article class="craftCard grade${preview.r} ${ready?'isReady':!gatesOk?'isLocked':''}" data-recipe="${r.id}">
   <div class="craftTop">
    <div class="craftArt">${hideoutItemArt(preview)}</div>
    <div class="craftMeta">
     <div class="craftBadges"><em class="craftTag">${r.tag}</em><small>◆ ${tiers[preview.r][1]} · ${w}×${ht}格</small></div>
     <h3>${r.title}</h3>
     <span class="craftVal">估值 ⓒ ${fmt(preview.v)}　·　库存 ${hideoutOwnedOutputCount(preview)}</span>
    </div>
   </div>
   <p class="craftDesc">${subTitle}</p>
   <div class="craftGateRow">${gateBadges}</div>
   ${hideoutIngChips(r.reqs,r.cost)}
   <button type="button" class="${ready?'primary':'secondary'} craftBtn" data-craft="${r.id}" ${ready?'':'disabled'} onclick="craftHideout('${r.id}')">${!gatesOk?'设施等级未解锁':affordOk?`立即合成　·　ⓒ ${fmt(r.cost)}`:'库存材料或港币不足'}</button>
  </article>`
 }).join('')}</div>`
}

function renderHideoutFarm(h){
 const snap=hideoutMiningSnapshot(Date.now());
 const stashGpus=hideoutStashCount('gpu');
 const gpuMeta=hideoutCatalogMeta('gpu');
 const slots=Array.from({length:6},(_,i)=>{
  const idx=i+1,unlocked=idx<=snap.maxSlots,online=idx<=snap.gpus,needLv=Math.ceil(idx/2);
  if(online){
   return `<div class="gpuSlot online" data-slot="${idx}">
    <div class="gpuSlotHead"><span>PCIe-0${idx}</span><em>● 运行中 · 42.5 MH/s</em></div>
    <div class="gpuSlotArt">${hideoutItemArt(gpuMeta)}</div>
    <div class="gpuSlotFoot"><b>工业显卡 #0${idx}</b><small>+ⓒ ${fmt(HIDEOUT_GPU_RATE)} / 小时</small></div>
   </div>`
  }
  if(unlocked){
   return `<button type="button" class="gpuSlot empty" data-slot="${idx}" ${stashGpus>0?'':'disabled'} onclick="insertHideoutGpu()">
    <div class="gpuSlotHead"><span>PCIe-0${idx}</span><em>○ 空闲热插拔槽</em></div>
    <div class="gpuEmptyPlus">+</div>
    <div class="gpuSlotFoot"><b>${stashGpus>0?'点击插入工业显卡':'仓库暂无工业显卡'}</b><small>支持随时无损取回</small></div>
   </button>`
  }
  return `<div class="gpuSlot locked" data-slot="${idx}">
   <div class="gpuSlotHead"><span>PCIe-0${idx}</span><em>🔒 未通电</em></div>
   <div class="gpuLockedText">需算力矿场 Lv.${needLv}</div>
   <div class="gpuSlotFoot"><button type="button" class="hdInlineLink" onclick="hideoutDialog('facilities')">前往升级设施 ❯</button></div>
  </div>`
 }).join('');
 const canInsert=snap.maxSlots>0&&snap.gpus<snap.maxSlots&&stashGpus>0;
 const canRemove=snap.gpus>0;
 return `<div class="farmBoard">
  <div class="gpuRackPanel">
   <div class="rackTitleRow">
    <div><small>LIQUID-COOLED 6-BLADE SERVER ARRAY</small><h3>工业显卡阵列机架　<span>${snap.gpus} / ${snap.maxSlots} 在线（总上限 6 槽）</span></h3></div>
    <div class="hdIng ${stashGpus>0?'ingOk':'ingLack'} gpuStockPill">
     <span class="hdIngArt">${hideoutItemArt(gpuMeta)}</span>
     <div class="hdIngCopy"><b>仓库工业显卡</b><small class="${stashGpus>0?'ok':'lack'}">已拥有 ${stashGpus} / 需要 1</small></div>
    </div>
   </div>
   <div class="gpuRackGrid">${slots}</div>
   <div class="gpuActionRow">
    <button type="button" id="insertGpuBtn" data-gpu-action="insert" class="${canInsert?'primary':'secondary'}" ${canInsert?'':'disabled'} onclick="insertHideoutGpu()">插入显卡${stashGpus?`（可用 ${stashGpus}）`:''}</button>
    <button type="button" id="removeGpuBtn" data-gpu-action="remove" class="secondary" ${canRemove?'':'disabled'} onclick="removeHideoutGpu()">取回显卡</button>
    ${h.farm<3?`<button type="button" class="secondary" onclick="hideoutDialog('facilities')">扩容矿场机架 (Lv.${h.farm}/3)</button>`:''}
   </div>
  </div>
  <aside class="miningConsole">
   <div class="consoleTag">◆ PASSIVE HASHRATE TELEMETRY　/　24H BUFFER</div>
   <h3>算力收益结算中心</h3>
   <div class="yieldDisplay">
    <small>当前可领算力收益</small>
    <strong id="hideoutLiveYield">ⓒ ${fmt(snap.claimable)}</strong>
    <span id="hideoutLiveSub">${snap.gpus>0?`.${String(Math.floor((snap.exact%1)*100)).padStart(2,'0')}  ·  缓冲 ${hideoutFormatTimer(snap.elapsedMs)} / 24:00:00`:'机架待机中 · 插入工业显卡后自动开始 24h 算力挖矿'}</span>
   </div>
   <div class="bufferMeter"><i id="hideoutBufferBar" style="width:${Math.min(100,(snap.hours/HIDEOUT_MAX_HOURS)*100).toFixed(2)}%"></i></div>
   <div class="consoleSpecs">
    <div><span>在线总算力</span><b>${snap.gpus} 张显卡 · ${(snap.gpus*42.5).toFixed(1)} MH/s</b></div>
    <div><span>被动挖矿速率</span><b>ⓒ ${fmt(snap.hourly)} / 小时（2,400/卡）</b></div>
    <div><span>24h 缓存上限</span><b>ⓒ ${fmt(snap.cap)}</b></div>
    <div><span>单局成功撤离分红</span><b class="mint">+ⓒ ${fmt(snap.raidBonus)} / 局（1,500/卡）</b></div>
    <div><span>历史累计矿场收益</span><b class="gold">ⓒ ${fmt(h.minedTotal)}</b></div>
   </div>
   <p class="consoleHint">说明：搜刮带出的紫色「工业显卡」可随时插入机架赚取离线港币与每局撤离分红，也可随时点击「取回显卡」无损退回仓库出售或交易。</p>
   <button type="button" id="claimMiningBtn" data-gpu-action="claim" class="primary" ${snap.claimable>0?'':'disabled'} onclick="claimHideoutMining()">${snap.claimable>0?`领取算力收益　+ⓒ ${fmt(snap.claimable)}`:'领取算力收益'}</button>
  </aside>
 </div>`
}

function hideoutDialog(tab=hideoutTab){
 if(typeof mode!=='undefined'&&mode!=='home')return;
 hideoutTab=normalizeHideoutTab(tab);
 const h=ensureHideout(),snap=hideoutMiningSnapshot(Date.now());
 const totalLv=HIDEOUT_FACILITIES.reduce((n,f)=>n+(h[f.key]||0),0);
 const upReady=HIDEOUT_FACILITIES.reduce((n,f)=>{
  const lv=h[f.key]||0;
  return n+(lv<3&&hideoutCanAfford(f.levels[lv].reqs,f.levels[lv].cost)?1:0)
 },0);
 const craftReady=HIDEOUT_RECIPES.reduce((n,r)=>n+(hideoutGatesMet(r.gates)&&hideoutCanAfford(r.reqs,r.cost)?1:0),0);
 const sDims=hideoutSafeDims();
 const banner=`<div class="hideoutBanner">
  <div class="hdStat"><small>基地建设度</small><b>Lv.${totalLv} <span>/ 15</span></b></div>
  <div class="hdStat"><small>个人保险箱</small><b class="${sDims[0]===3?'gold':''}">${sDims[0]}×${sDims[1]} (${sDims[0]*sDims[1]}格${sDims[0]===3?'伽马':''})</b></div>
  <div class="hdStat"><small>医疗与修甲</small><b>+${hideoutBonusHeals()} 药 · ${Math.round(hideoutHealScale()*100)}%耗时</b></div>
  <div class="hdStat"><small>赏金 / 改枪折扣</small><b>+${Math.round((hideoutBountyMult()-1)*100)}% · ${Math.round(hideoutModDiscount()*100)}%价</b></div>
  <div class="hdStat"><small>矿场待领收益</small><b id="hideoutBannerYield" class="mint">ⓒ ${fmt(snap.claimable)}</b></div>
 </div>`;
 const tabs=`<div class="hideoutTabs">
  <button type="button" data-hideout-tab="facilities" class="hdTab ${hideoutTab==='facilities'?'on':''}" onclick="hideoutDialog('facilities')">
   <b>基地设施</b><small>5 大模块升级</small>${upReady?`<em class="ready">${upReady} 可升级</em>`:`<em>Lv.${totalLv}/15</em>`}
  </button>
  <button type="button" data-hideout-tab="craft" class="hdTab ${hideoutTab==='craft'?'on':''}" onclick="hideoutDialog('craft')">
   <b>合成工坊</b><small>弹药 / 修甲 / 密钥 / 大红</small>${craftReady?`<em class="ready">${craftReady} 可合成</em>`:`<em>已造 ${h.crafted}</em>`}
  </button>
  <button type="button" data-hideout-tab="farm" class="hdTab ${hideoutTab==='farm'?'on':''}" onclick="hideoutDialog('farm')">
   <b>算力矿场</b><small>6 槽工业显卡挖矿</small><em id="hideoutFarmBadge" class="${snap.claimable>0?'ready':''}">${snap.claimable>0?`+ⓒ ${fmt(snap.claimable)}`:`${snap.gpus}/${snap.maxSlots} GPU`}</em>
  </button>
 </div>`;
 const body=hideoutTab==='craft'?renderHideoutWorkshop(h):hideoutTab==='farm'?renderHideoutFarm(h):renderHideoutFacilities(h);
 const trophyBtn=typeof trophyDialog==='function'?btn('大红收藏馆','trophyDialog()'):'';
 dialog(
  '特勤基地',
  `TACTICAL HIDEOUT　 /　 余额 ⓒ ${fmt(save.money)}　 ·　 仓库 ${save.stash.length} 件`,
  `<div class="hideoutShell">${banner}${tabs}${body}</div>`,
  btn('战备库','armory()')+btn('交易市场','market()')+btn('改枪台','bench()')+trophyBtn+btn('返回大厅','dismiss()','primary')
 );
 startHideoutTicker()
}
