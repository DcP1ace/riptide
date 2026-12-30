let opened=null;
const countLeft=b=>b.contents.filter(Boolean).length;
const containerName=b=>b.dropped?'地面物品':b.kind===1?'中控保险箱':b.kind===2?'守卫战利品':b.rich?'高价值物资箱':'港区补给箱';
function dropItem(rich,force=0){
let weights=rich?(save.difficulty?[8,23,35,27,7]:[15,32,33,17,3]):save.difficulty?[28,36,23,11,2]:[47,32,15,5,1];
let n=Math.random()*100,r=1;while(r<5&&n>=weights[r-1]){n-=weights[r-1];r++}
let pool=catalog.filter(it=>it.r===(force||r)),it=pool[Math.floor(Math.random()*pool.length)];
return {...it,v:Math.round(it.v*(save.difficulty?1.8:1))}}
function prepareBox(b){
if(b.contents)return;
let entry=dist(b,start)<4;
let count=b.kind===2?2+Math.floor(Math.random()*2):b.rich?5+Math.floor(Math.random()*3):entry?4:3+Math.floor(Math.random()*3);
b.contents=Array.from({length:count},(_,i)=>dropItem(b.rich||b.kind===1,entry&&i<2?i+1:0));
if(entry||b.kind===2||Math.random()<.4){let idx=entry?2:count-1;b.contents[idx]=entry&&b.kind===0?{...gearDefs[0]}:supplyDrop(b);if(save.difficulty)b.contents[idx].v=Math.round(b.contents[idx].v*1.8)}
if(b.kind===1)b.contents[0]={name:'加密黑匣',r:4,v:0,core:true,id:'case'};
b.durations=b.contents.map(it=>it.core?.96:[0,.33,.46,.66,1.08,1.52][it.r]+.026*(area(it)-1));
b.found=0;b.progress=0;b.extra=false}
function searchBag(){
 if(mode!=='play'||!near||near.used||near.vaultLoot&&!raidVault?.open)return;
 if(task)return notice('请先完成当前动作');
 opened=near;let b=opened;prepareBox(b);layoutCrate(b);
 b.knownIndex=-1;b.meterIndex=-1;b.meterAt=0;
 mode='search';resetKeys();releaseView();
 b.mesh.scale.y=b.kind===2?.56:.8;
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
 if(it){grid.insertAdjacentHTML('beforeend',packTile(it,idx,'box'));tile=grid.lastElementChild}
 if(b.found<b.contents.length){
  grid.insertAdjacentHTML('beforeend',packTile(b.contents[b.found],b.found,'box',false));
  activeScanEl=grid.lastElementChild
 }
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
 else if(!b.kind&&Math.random()<.36){p.heals++;notice('附加补给　医疗包 +1')}
 }}
