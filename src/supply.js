let supplyQty=60;
function plannedAmmoTier(){
 const lo=typeof ensureLoadout==='function'?ensureLoadout():(Array.isArray(save.loadout)?save.loadout:[]);
 const stacks=lo.filter(o=>o?.id==='rounds'&&o.count>0);
 if(save.chamberPen&&stacks.some(o=>o.r===save.chamberPen))return save.chamberPen;
 if(stacks.length)return stacks[0].r;
 return save.ready?.ammo?.r||1
}
const prepared=z=>z==='ammo'?ammoLine[plannedAmmoTier()-1]:save.ready[z]||(z==='body'?chosenVest():null);
const gradeTag=(r,kind)=>`<b class="bulletGrade grade${r}">${r}级${kind}</b>`;
function countRoundsIn(arr,tier){
 return (arr||[]).reduce((n,o)=>n+(o?.id==='rounds'&&o.r===tier?(o.count||0):0),0)
}
function totalRepairPts(){
 const lo=typeof ensureLoadout==='function'?ensureLoadout():(save.loadout||[]);
 return [...lo,...save.stash].reduce((n,o)=>n+(o?.gear==='repair'?(o.pts||0):0),0)
}
function ammoUnitCost(r){
 return (typeof ammoUnitPrice!=='undefined'?ammoUnitPrice[r-1]:ammoLine[r-1]?.unitPrice)||[2,12,32,80,175][r-1]
}
function supplyLocked(it){
 if(!it||it.gear==='ammo'||it.gear==='repair')return false;
 const now=prepared(it.gear);
 return now?.r===it.r&&(it.gear!=='body'||now.dur>=it.dur)
}
function supplyChart(it){
 const w=tune(save.kit),ammo=it.gear==='ammo',helmet=it.gear==='head';
 const rows=levels.map(r=>{
  const grade=ammo?r:it.r;
  const loss=helmet?w.dmg*(1-helmetLine[r-1].guard):resolvePlate(w.dmg,ammo?it.r:r,grade,armorLine[grade-1].dur).loss;
  return `<div class="grade${r}"><b>${r}级${helmet?'盔':ammo?'甲':'弹'}</b><i><em style="height:${100*loss/w.dmg}%"></em></i><strong>${loss.toFixed(1)}</strong></div>`
 }).join('');
 return `<div class="plateReadout"><span>${w.name}　/　${helmet?'仅穿头盔':'满甲'}首发伤害</span><b>基础 ${w.dmg}</b></div><div class="plateBars">${rows}</div>`
}
function setSupplyQty(val,tier=3,fromInput=false){
 const maxStack=typeof MAX_AMMO_STACK!=='undefined'?MAX_AMMO_STACK:60;
 supplyQty=clamp(Math.round(Number(val)||1),1,300);
 if(!fromInput){supply('ammo',tier);return}
 const unit=ammoUnitCost(tier),cost=unit*supplyQty,poor=save.money<cost;
 const used=typeof usedLoadoutCells==='function'?usedLoadoutCells():0;
 if($('ammoQuote'))$('ammoQuote').textContent=`单价 ⓒ ${fmt(unit)} / 发 × ${supplyQty} 发 · 占 ${Math.ceil(supplyQty/maxStack)} 格（每格上限 ${maxStack} 发） · 背包 ${used}/${capacity()} 格`;
 if($('ammoTotal'))$('ammoTotal').textContent='ⓒ '+fmt(cost);
 const tr=$('trade');
 if(tr){
  tr.disabled=poor;
  tr.textContent=poor?'还差 ⓒ '+fmt(cost-save.money):'按发购买入包 · ⓒ '+fmt(cost);
 }
 document.querySelectorAll('.roundPresets [data-qty]').forEach(b=>b.classList.toggle('activeQty',Number(b.dataset.qty)===supplyQty))
}
function setChamberPen(tier){
 if(mode!=='home')return;
 save.chamberPen=tier;
 if(tier===1&&save.ready?.ammo){save.stash.push(save.ready.ammo);delete save.ready.ammo}
 persist();homeUI();supply('ammo',tier);toast('已设 '+ammoLine[tier-1].name+' 为开局首发弹种')
}
function buyAmmoRounds(tier,qty=null){
 if(mode!=='home')return;
 const n=clamp(Math.round(Number(qty??$('roundQty')?.value??supplyQty)||1),1,300);
 supplyQty=n;
 const unit=ammoUnitCost(tier),cost=unit*n;
 if(save.money<cost)return toast('余额不足');
 save.money-=cost;
 const res=typeof packLoadoutAmmo==='function'?packLoadoutAmmo(tier,n):{packed:n,stashed:0};
 save.chamberPen=tier;
 let msg=`已购入 ${ammoLine[tier-1].name} ${n} 发　− ⓒ ${fmt(cost)}`;
 msg+=res?.stashed?` · 入包 ${res.packed} 发，余 ${res.stashed} 发存入仓库`:' · 已装入出战背包';
 if(fee(save.kit)>save.money){save.kit=0;msg+=' · 余额不足，已切换免费套装'}
 persist();homeUI();audioOn();ding();supply('ammo',tier);toast(msg)
}
function buyRepairKit(idx=0,inSupply=true){
 if(mode!=='home')return;
 const list=supplyLines.repair||[];
 const def=list[idx];if(!def||save.money<def.price)return toast('余额不足');
 save.money-=def.price;
 const kit=typeof makeRepairKit==='function'?makeRepairKit(idx):{...asItem(def),pts:def.maxPts,maxPts:def.maxPts};
 const where=typeof packLoadoutItem==='function'?packLoadoutItem(kit):(save.stash.push(kit),'stash');
 let msg=`已购买 ${def.name}　− ⓒ ${fmt(def.price)} · ${where==='loadout'?'已放入出战背包':'背包已满，已存入仓库'}`;
 if(fee(save.kit)>save.money){save.kit=0;msg+=' · 余额不足，已切换免费套装'}
 persist();homeUI();audioOn();ding();if(inSupply)supply('repair',def.r);toast(msg)
}
function quickRepairVest(originView='supply',rank=2){
 if(mode!=='home')return;
 const vest=chosenVest();
 if(!vest||vest.dur>=armorCap(vest))return toast('当前出战护甲耐久已满');
 if(typeof repairStashArmor!=='function')return;
 const res=repairStashArmor(vest);
 if(!res?.ok)return toast(res?.msg||'暂无可用护甲维修包');
 persist();homeUI();audioOn();ding();
 if(originView==='supply')supply('repair',rank);else armory();
 toast(res.msg||`已修补 ${vest.name} +${Math.ceil(res.gain)}`)
}
function supply(z='ammo',r=3){
 if(mode!=='home')return;
 if(!supplyLines[z])z='ammo';
 const list=supplyLines[z],ammo=z==='ammo',helmet=z==='head',isRepair=z==='repair';
 const it=list.find(g=>g.r===r)||list[r-1]||list[0],selR=it.r,itemIdx=list.indexOf(it);
 const lo=typeof ensureLoadout==='function'?ensureLoadout():(save.loadout||[]);
 const used=typeof usedLoadoutCells==='function'?usedLoadoutCells():0;
 const maxStack=typeof MAX_AMMO_STACK!=='undefined'?MAX_AMMO_STACK:60;
 const nav=`<div class="marketNav">${btn('购买装备','market()','')+btn('出售物资','market(true)','')+btn('枪械配件','partStore()','')+btn('护甲与弹药','supply()','current')}<span>余额　<b>ⓒ ${fmt(save.money)}</b></span></div>`;
 const tabDefs=[['ammo','主武器弹药'],['body','护甲'],['head','头盔'],...(supplyLines.repair?[['repair','护甲维修包']]:[])];
 const tabs=tabDefs.map(([k,label])=>btn(label,`supply('${k}',${k==='repair'?2:selR})`,z===k?'active':'')).join('');
 const rows=list.map((g,idx)=>{
  if(ammo){
   const inBag=countRoundsIn(lo,g.r),inStash=countRoundsIn(save.stash,g.r),u=ammoUnitCost(g.r);
   const isFirst=plannedAmmoTier()===g.r&&(inBag>0||g.r===1);
   return `<button class="supplyRow grade${g.r}" data-rank="${g.r}" aria-pressed="${selR===g.r}" onclick="supply('ammo',${g.r})">
   <span class="rankNo">0${g.r}</span>${itemArt(g)}<div><b>${g.name}${isFirst?' <em class="chamberPill">首发</em>':''}</b><small>穿透 ${g.r} 级 · 背包 ${inBag} 发${inStash?' · 仓库 '+inStash+' 发':''}</small></div>
   <span class="rankPrice">ⓒ ${fmt(u)}<small>/发</small></span></button>`
  }
  if(isRepair){
   const bagN=lo.filter(o=>o?.id===g.id).length,stashN=save.stash.filter(o=>o?.id===g.id).length,[w,h]=sizes(g);
   return `<button class="supplyRow grade${g.r}" data-rank="${g.r}" data-repair="${idx}" aria-pressed="${selR===g.r}" onclick="supply('repair',${g.r})">
   <span class="rankNo">0${idx+1}</span>${itemArt(g)}<div><b>${g.name}</b><small>${w}×${h} 格 · 维修 ${g.maxPts} 点${bagN+stashN?' · 已备 '+(bagN+stashN)+' 件':''}</small></div>
   <span class="rankPrice">ⓒ ${fmt(g.price)}</span></button>`
  }
  return `<button class="supplyRow grade${g.r}" data-rank="${g.r}" aria-pressed="${selR===g.r}" onclick="supply('${z}',${g.r})">
  <span class="rankNo">0${g.r}</span>${itemArt(g)}<div><b>${g.name}</b><small>${helmet?'减伤 '+Math.round(g.guard*100)+'%':'耐久 '+g.dur}</small></div>
  <span class="rankPrice">${supplyLocked(g)?'<em>✓ 已配备</em>':g.price?'ⓒ '+fmt(g.price):'免费配发'}</span></button>`
 }).join('');
 let detail='';
 if(ammo){
  const unit=ammoUnitCost(selR),cost=unit*supplyQty,poor=save.money<cost;
  const inBag=countRoundsIn(lo,selR),canSetFirst=(inBag>0||selR===1)&&plannedAmmoTier()!==selR;
  const presets=[10,30,60,120].map(n=>`<button type="button" data-qty="${n}" class="${supplyQty===n?'activeQty':''}" onclick="setSupplyQty(${n},${selR})">${n} 发${n===60?' (1格)':''}</button>`).join('');
  detail=`<div class="deal grade${selR}">
  <div class="saleArt">${itemArt(it)}<b>LV. 0${selR}</b></div>
  <h2>${it.name}</h2>${supplyChart(it)}
  <div class="roundPicker">
   <div class="roundPresets">${presets}</div>
   <div class="roundStep">
    <button type="button" class="stepBtn" onclick="setSupplyQty(${Math.max(1,supplyQty-1)},${selR})">−1</button>
    <input id="roundQty" type="number" min="1" max="300" value="${supplyQty}" aria-label="购买发数" oninput="setSupplyQty(this.value,${selR},true)">
    <button type="button" class="stepBtn" onclick="setSupplyQty(${Math.min(300,supplyQty+1)},${selR})">+1</button>
    ${canSetFirst?`<button type="button" class="secondary firstTierBtn" onclick="setChamberPen(${selR})">设为首发弹种</button>`:''}
   </div>
   <div id="ammoQuote" class="ammoQuote">单价 ⓒ ${fmt(unit)} / 发 × ${supplyQty} 发 · 占 ${Math.ceil(supplyQty/maxStack)} 格（每格上限 ${maxStack} 发） · 背包 ${used}/${capacity()} 格</div>
  </div>
  <div class="payment">首发 ${ammoLine[plannedAmmoTier()-1].name} · 本档已备 ${inBag} 发<b id="ammoTotal">ⓒ ${fmt(cost)}</b></div>
  <button class="primary" id="trade" ${poor?'disabled':''} onclick="buyAmmoRounds(${selR})">${poor?'还差 ⓒ '+fmt(cost-save.money):'按发购买入包 · ⓒ '+fmt(cost)}</button></div>`
 }else if(isRepair){
  const vest=chosenVest(),vCap=armorCap(vest),damaged=vest&&vest.dur<vCap,pts=totalRepairPts(),poor=save.money<it.price,[w,h]=sizes(it);
  detail=`<div class="deal grade${selR}">
  <div class="saleArt">${itemArt(it)}<b>${w}×${h}</b></div>
  <h2>${it.name}</h2>
  <div class="repairSpecs">
   <div><span>单包维修总量</span><b>${it.maxPts} 点耐久</b></div>
   <div><span>背包格位占用</span><b>${w} × ${h} 格${w<=2&&h<=2?'（可入保险箱）':''}</b></div>
   <div><span>当前出战护甲</span><b>${vest.name} · ${Math.ceil(vest.dur)}/${vCap}</b></div>
   <div><span>库存可用维修量</span><b>${Math.ceil(pts)} 点 · 背包 ${used}/${capacity()} 格</b></div>
  </div>
  <p>${it.desc}</p>
  ${damaged&&pts>0?`<button type="button" class="secondary repairNowBtn" onclick="quickRepairVest('supply',${selR})">用库存维修包立即修满护甲（+${Math.ceil(vCap-vest.dur)}）</button>`:''}
  <div class="payment">单件售价<b>ⓒ ${fmt(it.price)}</b></div>
  <button class="primary" id="trade" ${poor?'disabled':''} onclick="buyRepairKit(${itemIdx},true)">${poor?'还差 ⓒ '+fmt(it.price-save.money):'购买维修包入包 · ⓒ '+fmt(it.price)}</button></div>`
 }else{
  const now=prepared(z),blocked=supplyLocked(it);
  const desc=helmet?'持续减伤，可与护甲叠加。撤离成功后存回仓库，失败会遗失。':'等级越高，越能抵挡低级弹。耐久耗尽后失效，局内可按 V 使用护甲维修包修补。';
  const label=blocked?'已配备':it.price>save.money?'还差 ⓒ '+fmt(it.price-save.money):!it.price?'恢复免费配发':'购买并穿戴';
  detail=`<div class="deal grade${selR}">
  <div class="saleArt">${itemArt(it)}<b>LV. 0${selR}</b></div>
  <h2>${it.name}</h2>${supplyChart(it)}<p>${desc}</p>
  <div class="payment">下局已配　${now?.name||'无'}<b>${it.price?'ⓒ '+fmt(it.price):'免费'}</b></div>
  <button class="primary" id="trade" ${blocked||it.price>save.money?'disabled':''} onclick="trade(false,${selR-1},'${z}')">${label}</button></div>`
 }
 const footNote=ammo?'按发购买的子弹以 1×1 格（每格最多 60 发）装入背包，局内按 B 可切换不同等级子弹。':isRepair?'维修包占背包格位，局内按 V 或在 Tab 背包拖至护甲即可修补耐久。':save.ready[z]?'替换后，原装备退回仓库。':'白、蓝、紫、金、红对应 1 至 5 级。';
 const listHtml=`<div class="supplyMenu${isRepair?' repairMenu':''}"><div class="supplyTabs">${tabs}</div>${rows}<p>${footNote}</p></div>`;
 dialog('交易市场','FOGHAVEN　 /　 港区补给站',nav+'<div class="exchange supplyExchange">'+listHtml+detail+'</div>',btn('战备库','armory()')+btn('返回大厅','dismiss()'))
}
