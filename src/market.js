const stock=[
 ...gearDefs.map((it,i)=>({...it,price:[4400,11500,2900][i],desc:['受到的伤害减少 18%。可与防弹衣同时穿戴。','提供 100 点护甲，替换套装配发的防弹衣。','侦察范围增加 15 米。其他干员的技能冷却时间缩短 10%。'][i]})),
 {id:'med',name:'加配医疗包',price:650,r:1,desc:'下局额外携带 1 个医疗包，可加配 3 个。每个恢复 65 点生命。'},
 ...[1,2].map(gun=>({gun,name:guns[gun].name+' 配发权',price:gun===1?14500:23000,r:gun===1?3:4,desc:guns[gun].type+' · '+guns[gun].rpm+' 发/分。永久免除这套装备的出战费，购买后立即选用。'})),
 {id:'pack',name:'战术背囊',r:4,mod:2,price:12000,desc:'背包格数 20 → 30。永久解锁，撤离失败仍然保留。'},
 ...(typeof repairLine!=='undefined'?repairLine:[
  {id:'repairKit',gear:'repair',r:2,name:'便携护甲维修包',pts:75,maxPts:75,v:1150,price:1800,desc:'战地便携陶瓷修补胶与插板绑带，共 75 点护甲维修量。占 1×2 格，局内外均可修补受损护甲。'},
  {id:'repairHeavy',gear:'repair',r:4,name:'重型复合修甲包',pts:160,maxPts:160,v:2700,price:4200,desc:'军用模块化防弹插板维护箱，共 160 点护甲维修量。占 2×2 格（可放入保险箱），多次修补高等级护甲。'}
 ]).map((it,repairIdx)=>({...it,repairIdx})),
 ...[4,5].map(gun=>({gun,name:guns[gun].name+' 配发权',price:gun===4?16800:26500,r:gun===4?3:4,desc:guns[gun].type+' · '+(guns[gun].pellets?guns[gun].dmg+'×'+guns[gun].pellets+' 近距鹿弹破门':'65 发弹链持续火力压制')+'。永久免除出战费（也可通过「铁砧 · 军械官」任务链免费解锁）。'}))
];
function shopArt(it){
 if(it.gun)return rifle(it.gun);
 return itemArt(it)
}
function owns(it){return it.gun?save.licenses[it.gun]:it.mod!=null?save.mods[it.mod]:it.id==='med'&&save.meds>=3}
function market(selling=false,index=0){
 if(mode!=='home')return;
 const list=selling?save.stash:stock;
 if(!list[index])index=0;
 const it=list[index],cost=it&&(selling?it.v:it.price);
 const cards=list.map((g,i)=>{
  const sub=selling&&g.id==='rounds'&&g.count?`×${g.count}发 · ⓒ ${fmt(g.v)}`:selling&&g.gear==='repair'&&g.pts!=null?`${Math.ceil(g.pts)}/${g.maxPts} · ⓒ ${fmt(g.v)}`:selling&&g.gear==='key'&&g.uses!=null?`${g.uses}/${g.maxUses||3}次 · ⓒ ${fmt(g.v)}`:!selling&&owns(g)?(g.id==='med'?'已满':'已拥有'):'ⓒ '+fmt(selling?g.v:g.price);
  return '<button class="listing grade'+g.r+(index===i?' chosen':'')+'" onclick="market('+selling+','+i+')"><div>'+shopArt(g)+'</div><b>'+g.name+'</b><small>'+sub+'</small></button>'
 }).join('');
 let panel='';
 if(it){
 const isRepair=it.gear==='repair',isKey=it.gear==='key',ready=!isRepair&&!isKey&&save.ready[it.gear],permanent=it.gun||it.mod!=null,poor=!selling&&save.money<cost;
 let info=selling?(it.gear?gearText(it)+'　·　':'')+sizes(it).join(' × ')+' 格，出售后获得对应数量的港币。':it.desc;
 let detail=selling?'仓库回收':permanent?'永久解锁':isRepair?'背包补给':it.gear?'下局装备':'下局消耗';
 let note=selling?'已穿戴的装备不会出现在回收列表中。':isRepair?'占 '+sizes(it).join(' × ')+' 格，购买后优先放入出战背包（满格则存入仓库），局内按 V 修补护甲。':it.gear?(ready?'将替换 '+ready.name+'，原装备退回仓库。':'购买后自动穿戴，撤离成功后存入仓库，失败会丢失。'):it.gun?'可在战备库或改枪台自由搭配五槽配件。':it.id==='med'?'下局已加配 '+save.meds+' / 3 个，出发时消耗。':'适用于所有出战套装。';
 let label=selling?'确认出售':owns(it)?(it.id==='med'?'已达上限':'已拥有'):poor?'还差 ⓒ '+fmt(cost-save.money):isRepair?'购买并入包':it.gear?'购买并装备':permanent?'购买并解锁':'购买并携带';
 panel='<div class="deal grade'+it.r+'"><div class="saleArt">'+shopArt(it)+'</div><small>◆ '+tiers[it.r][1]+'　 /　 '+detail+'</small><h2>'+it.name+'</h2><p>'+info+'</p><p>'+note+'</p><div class="payment">'+(selling?'回收价':'售价')+'<b>ⓒ '+fmt(cost)+'</b></div><button id="trade" class="primary" '+(!selling&&(poor||owns(it))?'disabled':'')+' onclick="trade('+selling+','+index+')">'+label+'</button></div>'
 }
 const scroll=$('supplyList')?.dataset.side===String(selling)?$('supplyList').scrollTop:0;
 dialog('交易市场','FOGHAVEN　 /　 港区补给站','<div class="marketNav">'+['购买装备','出售物资'].map((s,i)=>'<button class="'+(!!i===selling?'current':'')+'" onclick="market('+!!i+')">'+s+'</button>').join('')+btn('枪械配件','partStore()','')+btn('护甲与弹药','supply()','')+'<span>余额　<b>ⓒ '+fmt(save.money)+'</b></span></div><div class="exchange"><div id="supplyList" data-side="'+selling+'">'+(cards||'<p>仓库暂无物资。成功撤离或用保险箱带出物品后，可在这里出售。</p>')+'</div>'+panel+'</div>',btn('联络人任务链','tradersDialog()')+btn('战备库','armory()')+btn('返回大厅','dismiss()'));
 $('supplyList').scrollTop=scroll
}
function trade(selling,i,category=null){
 if(mode!=='home')return;
 let it=(selling?save.stash:category?supplyLines[category]:stock)[i];if(!it)return;
 let msg;
 if(selling){save.stash.splice(i,1);save.money+=it.v;msg='已出售 '+it.name+'　+ '+fmt(it.v)}
 else{
 if(owns(it)||save.money<it.price||category&&supplyLocked(it))return;
 save.money-=it.price;
 if(it.gear==='repair'){
  const idx=it.repairIdx??(it.id==='repairHeavy'?1:0);
  const kit=typeof makeRepairKit==='function'?makeRepairKit(idx):{...asItem(it),pts:it.maxPts,maxPts:it.maxPts};
  const where=typeof packLoadoutItem==='function'?packLoadoutItem(kit):(save.stash.push(kit),'stash');
  msg='已购买 '+it.name+'　− '+fmt(it.price)+'　·　'+(where==='loadout'?'已放入出战背包':'已存入仓库')
 }else if(it.gear){
  if(save.ready[it.gear])save.stash.push(save.ready[it.gear]);
  if(it.price)save.ready[it.gear]=asItem(it);else delete save.ready[it.gear];
  msg=it.price?'已购买 '+it.name+'　− '+fmt(it.price):'已恢复 1 级普通弹'
 }else if(it.gun){save.licenses[it.gun]=true;save.kit=it.gun;msg='已购买 '+it.name+'　− '+fmt(it.price)}
 else if(it.mod!=null){save.mods[it.mod]=true;msg='已购买 '+it.name+'　− '+fmt(it.price)}
 else{save.meds++;msg='已购买 '+it.name+'　− '+fmt(it.price)}
 if(fee(save.kit)>save.money){save.kit=0;msg+='　·　余额不足，已切换免费套装'}
 }
 persist();homeUI();audioOn();ding();if(category)supply(category,it.r||i+1);else market(selling,i);toast(msg)
}
