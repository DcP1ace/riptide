function ensureTraders(){
 const base={stage:[0,0,0],kills:0,eliteKills:0,vaults:0,heals:0,maps:[],bestRaid:0,bestWinKills:0,submitted:[0,0,0]};
 const raw=save.traders&&typeof save.traders==='object'?save.traders:{};
 const stage=[0,1,2].map(i=>clamp(Number.isInteger(raw.stage?.[i])?raw.stage[i]:0,0,3));
 const submitted=[0,1,2].map(i=>Math.max(0,Number(raw.submitted?.[i])||0));
 const maps=Array.isArray(raw.maps)?[...new Set(raw.maps.filter(m=>Number.isInteger(m)&&m>=0&&m<4))]:[];
 save.traders={
  stage,submitted,maps,
  kills:Math.max(0,Number(raw.kills)||0),
  eliteKills:Math.max(0,Number(raw.eliteKills)||0),
  vaults:Math.max(0,Number(raw.vaults)||0),
  heals:Math.max(0,Number(raw.heals)||0),
  bestRaid:Math.max(0,Number(raw.bestRaid)||0),
  bestWinKills:Math.max(0,Number(raw.bestWinKills)||0)
 };
 return save.traders
}
ensureTraders();
function traderDiscount(){
 return ensureTraders().stage[1]>=3?0.9:1
}
function traderEmblem(i){
 const art=[
  '<polygon points="28,4 50,16 50,40 28,52 6,40 6,16" fill="#2a1912" stroke="#ff8e47" stroke-width="2.2"/><path d="M16 35h24l-3-7H19zm4-11h16v-5l5-3v-3H15v3l5 3zm6 11v8h4v-8z" fill="#ffb17a"/>',
  '<circle cx="28" cy="28" r="23" fill="#0d202c" stroke="#67d4ff" stroke-width="2.2"/><circle cx="28" cy="28" r="14" fill="none" stroke="#67d4ff66" stroke-dasharray="4 3" stroke-width="1.6"/><path d="M28 11v17l13 8" stroke="#8ce2ff" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="28" cy="28" r="3.5" fill="#65ffcc"/>',
  '<rect x="6" y="6" width="44" height="44" rx="10" fill="#0e2623" stroke="#65ffcc" stroke-width="2.2"/><path d="M24 15h8v9h9v8h-9v9h-8v-9h-9v-8h9z" fill="#7dffda"/><path d="M12 43c6-4 26-4 32 0" stroke="#65ffcc88" stroke-width="1.8" fill="none"/>'
 ];
 return '<svg class="traderSvg" viewBox="0 0 56 56" aria-hidden="true">'+art[i]+'</svg>'
}
const traderDefs=[
 {
  id:0,num:'01',name:'铁砧 · 军械官',code:'ANVIL // 武装军械',accent:'#ff8e47',
  bio:'掌管港区重火力配发与特种破门弹药库，只向在实战交火中证明实力的行动员开放霰弹枪与轻机枪授权。',
  perk:'完成全部阶段解锁 SG-12 与 MG-24 永久免费出战配发权',
  quests:[
   {
    title:'初试锋芒',goal:'累计击倒 3 名守卫',max:3,
    cur:tr=>Math.min(3,tr.kills),
    rewardText:'ⓒ 6,500 · 3级穿甲弹 ×60发',
    rewards:['ⓒ 6,500','3级穿甲弹 ×60发'],
    grant(){save.money+=6500;if(typeof packLoadoutAmmo==='function')packLoadoutAmmo(3,60)}
   },
   {
    title:'近距破门',goal:'单局击倒 5 名敌人并成功撤离',max:5,
    cur:tr=>Math.min(5,tr.bestWinKills),
    rewardText:'ⓒ 12,000 · SG-12 永久配发权 · 雾港中控门禁卡',
    rewards:['ⓒ 12,000','SG-12 战术霰弹枪配发权','雾港中控门禁卡 (3/3次)'],
    grant(){
     save.money+=12000;save.licenses[4]=true;
     const card=typeof makeKeycard==='function'?makeKeycard(0,3):{id:'keycard0',gear:'key',mapId:0,r:4,name:'雾港中控门禁卡',uses:3,maxUses:3,v:9200};
     if(typeof packLoadoutItem==='function')packLoadoutItem(card);else save.stash.push(card)
    }
   },
   {
    title:'钢铁洪流',goal:'累计击倒 2 名精锐守卫或重装首领',max:2,
    cur:tr=>Math.min(2,tr.eliteKills),
    rewardText:'ⓒ 22,000 · MG-24 永久配发权 · 4级重穿弹 ×120发',
    rewards:['ⓒ 22,000','MG-24 轻机枪配发权','4级重穿弹 ×120发'],
    grant(){
     save.money+=22000;save.licenses[5]=true;
     if(typeof packLoadoutAmmo==='function')packLoadoutAmmo(4,120)
    }
   }
  ]
 },
 {
  id:1,num:'02',name:'潮声 · 情报商',code:'TIDELINE // 黑市情报',accent:'#67d4ff',
  bio:'熟悉四座战区的加密门禁网络与高价值机密金库，收购稀有战利品并提供各战区高权限门禁磁卡。',
  perk:'满级特权：商店按发买弹与购买门禁钥匙永久享 9 折优惠',
  quests:[
   {
    title:'物资筹措',goal:'上交 2 件蓝色及以上战利品（保留密钥）',max:2,submitMinR:2,
    cur:tr=>Math.min(2,tr.submitted[1]),
    rewardText:'ⓒ 8,500 · 炼厂裂解密钥卡 · 便携护甲维修包',
    rewards:['ⓒ 8,500','炼厂裂解密钥卡 (3/3次)','便携护甲维修包'],
    grant(){
     save.money+=8500;
     const card=typeof makeKeycard==='function'?makeKeycard(1,3):{id:'keycard1',gear:'key',mapId:1,r:4,name:'炼厂裂解密钥卡',uses:3,maxUses:3,v:10500};
     const kit=typeof makeRepairKit==='function'?makeRepairKit(0):{id:'repairKit',gear:'repair',r:2,name:'便携护甲维修包',pts:75,maxPts:75,v:1150};
     if(typeof packLoadoutItem==='function'){packLoadoutItem(card);packLoadoutItem(kit)}else save.stash.push(card,kit)
    }
   },
   {
    title:'密室寻踪',goal:'在战区内刷卡开启 1 次机密钥匙房',max:1,
    cur:tr=>Math.min(1,tr.vaults),
    rewardText:'ⓒ 16,000 · 断桥调度磁卡 · 4级重型防弹衣',
    rewards:['ⓒ 16,000','断桥调度磁卡 (3/3次)','4级重型防弹衣'],
    grant(){
     save.money+=16000;
     const card=typeof makeKeycard==='function'?makeKeycard(2,3):{id:'keycard2',gear:'key',mapId:2,r:4,name:'断桥调度磁卡',uses:3,maxUses:3,v:11200};
     if(typeof packLoadoutItem==='function')packLoadoutItem(card);else save.stash.push(card);
     if(typeof armorLine!=='undefined')save.stash.push({...asItem(armorLine[3])})
    }
   },
   {
    title:'赤潮机密',goal:'上交 1 件金色或红色战利品（保留密钥）',max:1,submitMinR:4,
    cur:tr=>Math.min(1,tr.submitted[1]),
    rewardText:'ⓒ 28,000 · 孤岛地堡最高密钥 · 永久弹药/钥匙 9 折特权',
    rewards:['ⓒ 28,000','孤岛地堡最高密钥 (红卡)','永久特权：弹药与钥匙 9 折'],
    grant(){
     save.money+=28000;
     const card=typeof makeKeycard==='function'?makeKeycard(3,3):{id:'keycard3',gear:'key',mapId:3,r:5,name:'孤岛地堡最高密钥',uses:3,maxUses:3,v:15000};
     if(typeof packLoadoutItem==='function')packLoadoutItem(card);else save.stash.push(card)
    }
   }
  ]
 },
 {
  id:2,num:'03',name:'白鸥 · 后勤处',code:'GULL // 战地后勤',accent:'#65ffcc',
  bio:'负责前线干员的医疗救援、防弹插板维护与战区撤离保障，提供大容量战术背囊与顶级堡垒重甲。',
  perk:'完成阶段任务可直接获取 30 格战术背囊与 5 级堡垒重甲',
  quests:[
   {
    title:'战地整备',goal:'在局内使用 1 次医疗包或护甲维修包',max:1,
    cur:tr=>Math.min(1,tr.heals),
    rewardText:'ⓒ 7,500 · 重型复合修甲包 (2×2) · 加配医疗包 ×2',
    rewards:['ⓒ 7,500','重型复合修甲包 (160点)','下局加配医疗包 ×2'],
    grant(){
     save.money+=7500;save.meds=Math.min(3,(save.meds||0)+2);
     const kit=typeof makeRepairKit==='function'?makeRepairKit(1):{id:'repairHeavy',gear:'repair',r:4,name:'重型复合修甲包',pts:160,maxPts:160,v:2700};
     if(typeof packLoadoutItem==='function')packLoadoutItem(kit);else save.stash.push(kit)
    }
   },
   {
    title:'跨区巡航',goal:'累计在 2 个不同战区地图成功撤离',max:2,
    cur:tr=>Math.min(2,tr.maps.length),
    rewardText:'ⓒ 14,000 · 战术背囊 (30格) 永久解锁 · 4级重盔',
    rewards:['ⓒ 14,000','战术背囊 30格（已拥有折现 ⓒ 12,000）','4级重盔'],
    grant(){
     save.money+=14000+(save.mods[2]?12000:0);save.mods[2]=true;
     if(typeof helmetLine!=='undefined')save.stash.push({...asItem(helmetLine[3])})
    }
   },
   {
    title:'绝境专家',goal:'单局撤离带出新搜获物资 ≥ ⓒ 25,000',max:25000,
    cur:tr=>Math.min(25000,tr.bestRaid),
    rewardText:'ⓒ 30,000 · 5级堡垒甲 · 5级赤潮弹 ×60发',
    rewards:['ⓒ 30,000','5级堡垒甲 (140耐久)','5级赤潮弹 ×60发'],
    grant(){
     save.money+=30000;
     if(typeof armorLine!=='undefined')save.stash.push({...asItem(armorLine[4])});
     if(typeof packLoadoutAmmo==='function')packLoadoutAmmo(5,60)
    }
   }
  ]
 }
];
function eligibleTraderItems(minR){
 return save.stash.map((it,idx)=>({it,idx})).filter(({it})=>it&&!it.core&&!it.issued&&!it.gear&&it.id!=='key'&&(it.r||1)>=minR).sort((a,b)=>(a.it.v||0)-(b.it.v||0))
}
function traderQuestReadyCount(){
 const tr=ensureTraders();
 return traderDefs.reduce((n,td,idx)=>{
  const q=td.quests[tr.stage[idx]];
  return n+(q&&q.cur(tr)>=q.max?1:0)
 },0)
}
function recordTraderRaid(stats={}){
 const tr=ensureTraders();
 tr.kills+=Math.max(0,Number(stats.kills)||0);
 tr.eliteKills+=Math.max(0,(Number(stats.eliteKills)||0)+(Number(stats.bossKills)||0));
 tr.vaults+=Math.max(0,Number(stats.vaultsOpened)||0);
 tr.heals+=Math.max(0,Number(stats.medOrRepairUsed)||0);
 if(stats.win){
  if(Number.isInteger(stats.mapId)&&stats.mapId>=0&&stats.mapId<4&&!tr.maps.includes(stats.mapId))tr.maps.push(stats.mapId);
  tr.bestRaid=Math.max(tr.bestRaid,Number(stats.loot)||0);
  tr.bestWinKills=Math.max(tr.bestWinKills,Number(stats.kills)||0)
 }
}
function submitTraderLoot(tIdx=1){
 if(mode!=='home')return;
 const tr=ensureTraders(),td=traderDefs[tIdx];if(!td)return;
 const q=td.quests[tr.stage[tIdx]];
 if(!q?.submitMinR)return;
 const need=q.max-q.cur(tr);
 if(need<=0)return toast('上交数量已满，请直接领取奖励');
 const candidates=eligibleTraderItems(q.submitMinR).slice(0,need);
 if(!candidates.length)return toast('仓库暂无符合品质要求的非穿戴搜刮物资');
 const names=candidates.map(c=>c.it.name);
 candidates.map(c=>c.idx).sort((a,b)=>b-a).forEach(idx=>save.stash.splice(idx,1));
 tr.submitted[tIdx]=(tr.submitted[tIdx]||0)+candidates.length;
 persist();homeUI();if(typeof audioOn==='function'){audioOn();mechanical(.7)}
 tradersDialog(tIdx);
 toast(`已向「${td.name.split(' · ')[0]}」提交：${names.join('、')}`)
}
function claimTraderQuest(tIdx=0){
 if(mode!=='home')return;
 const tr=ensureTraders(),td=traderDefs[tIdx];if(!td)return;
 const st=tr.stage[tIdx],q=td.quests[st];
 if(!q||q.cur(tr)<q.max)return toast('尚未达成当前阶段目标');
 q.grant();
 tr.stage[tIdx]=st+1;
 tr.submitted[tIdx]=0;
 persist();homeUI();if(typeof audioOn==='function'){audioOn();ding()}
 tradersDialog(tIdx);
 toast(`已领取「${q.title}」奖励 · ${q.rewardText}`)
}
function tradersDialog(tIdx=0){
 if(mode!=='home')return;
 const tr=ensureTraders();
 if(!traderDefs[tIdx])tIdx=0;
 const td=traderDefs[tIdx],st=tr.stage[tIdx],q=td.quests[st];
 const tabs='<div class="traderTabs">'+traderDefs.map((d,i)=>{
  const s=tr.stage[i],aq=d.quests[s],ready=aq&&aq.cur(tr)>=aq.max;
  return `<button type="button" data-trader="${i}" style="--accent:${d.accent}" class="traderTab ${i===tIdx?'on':''}" onclick="tradersDialog(${i})">${traderEmblem(i)}<div class="traderMeta"><small>${d.code}</small><b>${d.name}</b><span>信赖 Lv.${s+1}${s>=3?' · 满级':''}${ready?' · <em>可领奖</em>':''}</span></div></button>`
 }).join('')+'</div>';
 const chain='<div class="questChain">'+td.quests.map((item,idx)=>{
  const state=idx<st?'done':idx===st?'active':'locked';
  const prog=idx<st?'✓ 已达成':idx===st?`${fmt(item.cur(tr))} / ${fmt(item.max)}`:'待解锁';
  return `<div class="chainStep ${state}" data-stage="${idx}"><div class="chainHead"><span>STAGE 0${idx+1}</span><em>${prog}</em></div><b>《${item.title}》</b><p>${item.goal}</p><small>奖励：${item.rewardText}</small></div>`
 }).join('')+'</div>';
 let detail='';
 if(!q){
  detail=`<div class="questDetail" style="--accent:${td.accent}"><div class="dossierTag">◆ TRUST LV.4 MAX　/　全部委托已达成</div><h3>${td.name} · 最高信赖达成</h3><p>${td.bio}</p><div class="maxPerkBox">✓ ${td.perk}${tIdx===1?'（商店已激活 9 折特权）':''}</div></div>`
 }else{
  const cur=q.cur(tr),pct=Math.min(100,Math.round(cur/q.max*100)),ready=cur>=q.max;
  const elig=q.submitMinR?eligibleTraderItems(q.submitMinR):[];
  const submitBtn=q.submitMinR&&!ready?`<button type="button" id="submitLootBtn" class="secondary submitLootBtn" ${elig.length?'':'disabled'} onclick="submitTraderLoot(${tIdx})">${elig.length?`提交仓库达标物资（可用 ${elig.length} 件 · 优先低估值）`:'仓库暂无达标搜刮物资'}</button>`:'';
  detail=`<div class="questDetail" style="--accent:${td.accent}">
   <div class="dossierTag">◆ STAGE 0${st+1} OF 03　/　${td.code}</div>
   <h3>《${q.title}》</h3>
   <p class="traderBio">${td.bio}　「${witnessNotes[tIdx]}」</p>
   <div class="questGoalBox">
    <div class="goalRow"><span>当前目标：<b>${q.goal}</b></span><strong>${q.max>=1000?'ⓒ '+fmt(cur)+' / '+fmt(q.max):cur+' / '+q.max}</strong></div>
    <div class="questMeter"><i style="width:${pct}%"></i></div>
   </div>
   <div class="questRewards">${q.rewards.map(r=>`<span>◆ ${r}</span>`).join('')}</div>
   <p class="perkHint">联络人专长：${td.perk}</p>
   <div class="questBtns">${submitBtn}<button type="button" id="claimQuestBtn" class="primary" ${ready?'':'disabled'} onclick="claimTraderQuest(${tIdx})">${ready?'领取阶段奖励':'达成目标后可领取'}</button></div>
  </div>`
 }
 const totalDone=tr.stage.reduce((a,b)=>a+b,0);
 dialog('联络人任务链',`FACTION CONTACTS　 /　 总进度 ${totalDone} / 9${traderDiscount()<1?'　 ·　 9折特权生效中':''}`,tabs+`<div class="traderBoard">${chain}${detail}</div>`,btn('门禁钥匙',"supply('key',1)")+btn('战备库','armory()')+btn('返回大厅','dismiss()','primary'))
}
