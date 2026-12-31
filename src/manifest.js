// Raid-only provenance. Free issue stays out of the trading economy. Every other
// round is either brought in (carried) or found in the current raid.
function moveCarried(src,dst,n){
 const amount=Math.min(src.carried||0,n);
 src.carried=(src.carried||0)-amount;
 dst.carried=(dst.carried||0)+amount
}
function spendRound(){
 if(weapon||practice)return;
 if(p.freeMag>0)p.freeMag--;
 else if(p.carried>0)p.carried--
}
function magazineCargo(){
 let count=Math.max(0,p.ammo[0]-p.freeMag),carried=Math.min(count,p.carried),out=[];
 while(count>0){
  const take=Math.min(count,MAX_AMMO_STACK),own=Math.min(take,carried);
  out.push({...makeAmmoStack(p.pen,take),carried:own});
  count-=take;carried-=own
 }
 return out
}
function swapMagazine(tier){
 if(!ammoReserveFor(tier)){notice('换弹已取消 · 目标弹药已移出背包');return}
 const prior=magazineCargo(),free=p.freeMag;
 p.ammo[0]=p.freeMag=p.carried=0;
 p.pen=tier;
 // Free the destination stack's grid cell before returning the old magazine.
 p.ammo[0]=consumeAmmoRounds(tier,Math.min(p.primary.cap,ammoReserveFor(tier)));
 p.freeReserve+=free;
 for(const stack of prior)storeAmmoRounds(stack.r,stack.count,stack.carried);
 syncReserve();
 notice('已换装 '+ammoLine[tier-1].name+' · 备弹 '+p.reserve[0]+' 发',tiers[tier][2])
}
function haul(win=true){
 const keep=recovered(win);
 let found=0,count=0,returned=0,rounds=0;
 const ammo=[0,0,0,0,0,0];
 for(const it of keep){
  if(it.id==='rounds'){
   const own=Math.min(it.count,it.carried||0);
   ammo[it.r]+=it.count-own;
   returned+=own*ammoUnitValue[it.r-1];rounds+=it.count
  }else if(it.carried)returned+=it.v;
  else{found+=it.v;count++}
 }
 for(const r of levels){
  found+=ammo[r]*ammoUnitValue[r-1];
  count+=Math.ceil(ammo[r]/MAX_AMMO_STACK)
 }
 return {keep,found,returned,count,rounds}
}
function raidIssue(){
 p.freeMag=p.carried=0;p.issuedPen=1;
 const requested=plannedAmmoTier();
 const queued=ensureLoadout().splice(0);
 // Plan large footprints first while preserving the player's supply use order.
 const placed=arrange(queued,dims('pack'));
 for(const g of Object.values(p.gear))if(g&&!g.issued)g.carried=true;
 for(const item of queued){
  const pos=placed?loc(item.x,item.y,item.rot):firstFit(item,p.bag,dims('pack'));
  if(pos)p.bag.push({...item,...pos,carried:item.id==='rounds'?item.count:true});
  else save.stash.push(item)
 }
 const tiersInBag=p.bag.filter(g=>g.id==='rounds').map(g=>g.r);
 p.pen=requested===1||tiersInBag.includes(requested)?requested:tiersInBag[0]||1;
 if(!tiersInBag.length){
  p.freeReserve=guns[p.kit].cap*4;
  p.freeMag=p.ammo[0]=p.primary.cap
 }else{
  p.freeReserve=tiersInBag.includes(1)?0:guns[p.kit].cap*2;
  p.ammo[0]=consumeAmmoRounds(p.pen,Math.min(p.primary.cap,ammoReserveFor(p.pen)))
 }
 delete save.chamberPen;syncReserve()
}
function debrief(win,reason,summary,bonus,contract){
 const {keep,found,returned,rounds}=summary;
 const tr=ensureTraders(),next=traderDefs.findIndex((td,i)=>{
  const q=td.quests[tr.stage[i]];return q&&q.cur(tr)>=q.max
 });
 const rows=traderDefs.map((td,i)=>{
  const q=td.quests[tr.stage[i]],progress=q?q.cur(tr)/q.max:1;
  const status=!q?'已满级':progress>=1?'可领奖':fmt(q.cur(tr))+' / '+fmt(q.max);
  return `<button style="--accent:${td.accent}" onclick="leave();tradersDialog(${i})"><span>${td.name.split(' ')[0]}　${q?.title||'最高信赖'}</span><b>${status}</b><i style="width:${100*progress}%"></i></button>`
 }).join('');
 const info=`<div class="raidReport"><small>${reason}　·　${getMapMeta(p.mapId).name}　/　${timer(elapsed)}　·　击倒 ${p.kills}</small>
 <div class="haulStats"><div>本局搜获估价<b>ⓒ ${fmt(found)}</b></div><div>自带物资回收<b>ⓒ ${fmt(returned)}</b></div><div>${contract.name} · 奖金<b>+ ${fmt(bonus)}</b></div></div>
 ${p.storyResult||''}
 <div class="contactTrack">${rows}</div>
 <h3>${win?'入库清单':'保险箱保留'}　·　${rounds} 发弹药　/　${p.vaultsOpened} 座金库已开启</h3>
 ${keep.length?items(keep,false,true):'<p>没有带回物资</p>'}</div>`;
 const claim=next<0?'':btn('查看可领奖励','leave();tradersDialog('+next+')');
 dialog(win?'成功撤离':'行动失败',win?'EXTRACTION COMPLETE':'SIGNAL LOST',info,btn('返回大厅','leave()')+(p.story?btn('主线档案','leave();casebook()'):'')+claim+btn('整备下一局','leave();armory()')+btn('再次行动','leave();startRaid()','primary'),false)
}

function preflight(){
 const lo=ensureLoadout(),r=plannedAmmoTier(),cap=tune(save.kit).cap;
 const stock=countRoundsIn(lo,r),any=lo.some(it=>it.id==='rounds');
 const total=stock||guns[save.kit].cap*(any?2:4)+(any?0:cap);
 const magazine=Math.min(total,cap),reserve=total-magazine;
 const map=save.map,usable=g=>g.id==='key'||(g.gear==='key'&&g.mapId===map&&g.uses>0);
 const entry=lo.find(g=>g.id==='key')||lo.find(usable),slot=save.stash.findIndex(usable);
 const access=entry?entry.id==='key'?'通用密钥 · 无限次':'门禁卡 · 余 '+entry.uses+' 次':slot>=0?'从仓库带入 →':lo.some(g=>g.gear==='key')?'卡片与战区不符 →':'未带门禁卡 →';
 const keys=entry||slot<0?"supply('key',"+(map+1)+")":'packFromStash('+slot+')';
 return `<div class="preflight">
 <button onclick="supply('ammo',${r})"><small>首发装填　/　${guns[save.kit].name}</small><b>${gradeTag(r,'弹')}　${magazine} + ${reserve} 备弹</b></button>
 <button onclick="${keys}"><small>${getMapList()[map].name}　/　${vaultSpecs[map].name}</small><b class="${entry?'mint':'hot'}">${access}</b></button></div>`
}
