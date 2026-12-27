const stock=[
 ...gearDefs.map((it,i)=>({...it,price:[4400,11500,2900][i],desc:['受到的伤害减少 18%。可与防弹衣同时穿戴。','提供 100 点护甲，替换套装配发的防弹衣。','侦察范围增加 15 米。其他干员的技能冷却时间缩短 10%。'][i]})),
 {id:'med',name:'加配医疗包',price:650,r:1,desc:'下局额外携带 1 个医疗包，可加配 3 个。每个恢复 65 点生命。'},
 ...[1,2].map(gun=>({gun,name:guns[gun].name+' 配发权',price:gun===1?14500:23000,r:gun===1?3:4,desc:guns[gun].type+' · '+guns[gun].rpm+' 发/分。永久免除这套装备的出战费，购买后立即选用。'})),
 {id:'pack',name:'战术背囊',r:4,mod:2,price:12000,desc:'背包格数 20 → 30。永久解锁，撤离失败仍然保留。'}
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
 const cards=list.map((g,i)=>'<button class="listing grade'+g.r+(index===i?' chosen':'')+'" onclick="market('+selling+','+i+')"><div>'+shopArt(g)+'</div><b>'+g.name+'</b><small>'+(!selling&&owns(g)?g.id==='med'?'已满':'已拥有':'ⓒ '+fmt(selling?g.v:g.price))+'</small></button>').join('');
 let panel='';
 if(it){
 const ready=save.ready[it.gear],permanent=it.gun||it.mod!=null,poor=!selling&&save.money<cost;
 let info=selling?(it.gear?gearText(it)+'　·　':'')+sizes(it).join(' × ')+' 格，出售后获得对应数量的港币。':it.desc;
 let detail=selling?'仓库回收':permanent?'永久解锁':it.gear?'下局装备':'下局消耗';
 let note=selling?'已穿戴的装备不会出现在回收列表中。':it.gear?(ready?'将替换 '+ready.name+'，原装备退回仓库。':'购买后自动穿戴，撤离成功后存入仓库，失败会丢失。'):it.gun?'可在战备库切换套装。':it.id==='med'?'下局已加配 '+save.meds+' / 3 个，出发时消耗。':'适用于所有出战套装。';
 let label=selling?'确认出售':owns(it)?(it.id==='med'?'已达上限':'已拥有'):poor?'还差 ⓒ '+fmt(cost-save.money):it.gear?'购买并装备':permanent?'购买并解锁':'购买并携带';
 panel='<div class="deal grade'+it.r+'"><div class="saleArt">'+shopArt(it)+'</div><small>◆ '+tiers[it.r][1]+'　 /　 '+detail+'</small><h2>'+it.name+'</h2><p>'+info+'</p><p>'+note+'</p><div class="payment">'+(selling?'回收价':'售价')+'<b>ⓒ '+fmt(cost)+'</b></div><button id="trade" class="primary" '+(!selling&&(poor||owns(it))?'disabled':'')+' onclick="trade('+selling+','+index+')">'+label+'</button></div>'
 }
 const scroll=$('supplyList')?.dataset.side===String(selling)?$('supplyList').scrollTop:0;
 dialog('交易市场','FOGHAVEN　 /　 港区补给站','<div class="marketNav">'+['购买装备','出售物资'].map((s,i)=>'<button class="'+(!!i===selling?'current':'')+'" onclick="market('+!!i+')">'+s+'</button>').join('')+btn('枪械配件','partStore()','')+'<span>余额　<b>ⓒ '+fmt(save.money)+'</b></span></div><div class="exchange"><div id="supplyList" data-side="'+selling+'">'+(cards||'<p>仓库暂无物资。成功撤离或用保险箱带出物品后，可在这里出售。</p>')+'</div>'+panel+'</div>',btn('战备库','armory()')+btn('返回大厅','dismiss()'));
 $('supplyList').scrollTop=scroll
}
function trade(selling,i){
 if(mode!=='home')return;
 let it=(selling?save.stash:stock)[i];if(!it)return;
 let msg;
 if(selling){save.stash.splice(i,1);save.money+=it.v;msg='已出售 '+it.name+'　+ '+fmt(it.v)}
 else{
 if(owns(it)||save.money<it.price)return;
 save.money-=it.price;
 if(it.gear){
 if(save.ready[it.gear])save.stash.push(save.ready[it.gear]);
 let {price,desc,...gear}=it;save.ready[it.gear]=gear
 }else if(it.gun){save.licenses[it.gun]=true;save.kit=it.gun}
 else if(it.mod!=null)save.mods[it.mod]=true;
 else save.meds++;
 msg='已购买 '+it.name+'　− '+fmt(it.price);
 if(fee(save.kit)>save.money){save.kit=0;msg+='　·　余额不足，已切换免费套装'}
 }
 persist();homeUI();audioOn();ding();market(selling,i);toast(msg)
}
