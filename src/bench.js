const benchGuns=[0,1,2,4,5];
const benchPresets=[
 {name:'机动快瞄',fit:[1,1,1,1,1],note:'1× 红点 + 轻量化五件套，零成本快瞄突击'},
 {name:'稳控压枪',fit:[2,2,2,2,2],note:'2× 棱镜 + 补偿器 + 扩容，中距连射压枪'},
 {name:'潜行远射',fit:[3,3,3,2,3],note:'4× 远山 + 消音器 + 三角握把，14 米隐蔽点射'}
];
let storeSlotFilter='all';
const benchModMult=()=>typeof hideoutModDiscount==='function'?hideoutModDiscount():1;
const benchPartCost=it=>!it?.price?0:Math.round(it.price*benchModMult());
function unlockBenchPart(it){
 if(!it||partOwned(it)||mode!=='home')return false;
 const cost=benchPartCost(it);
 if(save.money<cost)return false;
 if(cost===it.price)return unlockPart(it);
 save.money-=cost;save.parts.push(it.id);
 if(it.choice===2&&it.slot===3)save.mods[0]=true;
 if(it.choice===2&&it.slot===1)save.mods[1]=true;
 return true
}
function partFxList(it){
 const fx=it.fx||{},up=[],down=[],pct=x=>(x>0?'+':'−')+Math.abs(x)+'%';
 if(fx.power)up.push([fx.power+'× '+(fx.power===1?'红点':'倍镜'),'info']);
 if(fx.quiet)up.push(['消音 14m','up']);
 if(fx.vertical!=null&&fx.vertical===fx.lateral){
  const d=Math.round((fx.vertical-1)*100);
  (d<0?up:down).push(['双后坐 '+pct(d),d<0?'up':'down']);
 }else{
  if(fx.vertical!=null){const d=Math.round((fx.vertical-1)*100);(d<0?up:down).push(['垂直后坐 '+pct(d),d<0?'up':'down'])}
  if(fx.lateral!=null){const d=Math.round((fx.lateral-1)*100);(d<0?up:down).push(['水平后坐 '+pct(d),d<0?'up':'down'])}
 }
 if(fx.disp!=null){const d=Math.round((fx.disp-1)*100);(d<0?up:down).push(['散布 '+pct(d),d<0?'up':'down'])}
 if(fx.rounds){const r=fx.rounds;(r>0?up:down).push(['弹匣 '+(r>0?'+':'−')+Math.abs(r),r>0?'up':'down'])}
 if(fx.reload!=null){const d=Math.round((fx.reload-1)*100);(d<0?up:down).push(['换弹 '+pct(d),d<0?'up':'down'])}
 if(fx.aimTime!=null){const d=Math.round((fx.aimTime-1)*100);(d<0?up:down).push(['开镜 '+pct(d),d<0?'up':'down'])}
 if(fx.strafe!=null){const d=Math.round((fx.strafe-1)*100);(d>0?up:down).push(['移速 '+pct(d),d>0?'up':'down'])}
 if(fx.center!=null){const d=Math.round((fx.center-1)*100);(d>0?up:down).push(['回正 '+pct(d),d>0?'up':'down'])}
 const list=up.concat(down);
 return list.length?list:[['原厂均衡','neutral']]
}
function partFxBadges(it,limit=4){
 return '<span class="fxTags">'+partFxList(it).slice(0,limit).map(([t,k])=>'<em class="fxBadge fx-'+k+'">'+t+'</em>').join('')+'</span>'
}
function comparison(i,fit,installed){
 const isPreview=fit.join()!==installed.join();
 const from=tune(i,isPreview?installed:defaultFit()),to=tune(i,fit);
 const capMax=i===5?105:60;
 const measures=[
 ['垂直后坐',g=>g.vertical*100,'%',0,true,135],
 ['水平后坐',g=>g.lateral*100,'%',0,true,135],
 ['开镜耗时',g=>Math.log(10)*1000/g.aimRate,' ms',0,true,410],
 ['换弹耗时',g=>g.load,' s',2,true,3.6],
 ['弹匣容量',g=>g.cap,' 发',0,false,capMax],
 ['开镜移速',g=>2.65*g.strafe,' m/s',2,false,3.5],
 ['射击散布',g=>100*g.disp,'%',0,true,125],
 ['回正速度',g=>100*g.center,'%',0,false,150]
 ];
 return '<div class="gCompare"><div class="metricHead">性能对比<small>对比'+(isPreview?'已装配':'原厂')+'</small></div>'+measures.map(([name,get,unit,n,lower,max])=>{
 let v=+get(to).toFixed(n),old=+get(from).toFixed(n),change=+(v-old).toFixed(n);
 let tone=change===0?'':(change<0)===lower?'up':'down';
 return '<div class="metric '+tone+'"><div>'+name+'<small>'+(change?(change>0?'+':'')+change:'')+'</small><b>'+v+unit+'</b></div><div class="gauge"><i style="width:'+Math.min(100,v/max*100)+'%"></i><u style="left:'+Math.min(100,old/max*100)+'%"></u></div></div>'
 }).join('')+'</div>'
}
function forwardCustomGLB(buf,i,s,v,fileName=''){
 if(typeof window==='undefined'||typeof window.importCustomGLB!=='function')return toast('当前环境未启用 GLB 导入模块');
 const fnSrc=String(window.importCustomGLB);
 const target=/typeof\s+\w+\s*===\s*['"]string['"]/.test(fnSrc)&&!/\.gun|\.slot/.test(fnSrc)?'Weapon_'+i:{gun:i,gunIdx:i,slot:s,slotIdx:s,choice:v,name:fileName};
 Promise.resolve(window.importCustomGLB(buf,target)).then(()=>{
  if(mode==='home'&&$('rigScene'))bench(i,s,v);
 }).catch(()=>toast('GLB 模型解析失败，请检查文件格式'))
}
function openBenchGLB(i,s,v=(save.fits[i]||defaultFit())[s]){
 if(typeof window!=='undefined'&&typeof window.pickCustomGLB==='function')return window.pickCustomGLB(i,s);
 const input=document.createElement('input');
 input.type='file';input.accept='.glb,.gltf,model/gltf-binary';
 input.onchange=()=>{
  const f=input.files?.[0];if(!f)return;
  f.arrayBuffer().then(buf=>forwardCustomGLB(buf,i,s,v,f.name));
 };
 input.click()
}
function bindBenchRig(i,s,v){
 if(typeof document==='undefined')return;
 const rig=document.querySelector('.workArea .rig');
 if(rig){
  let depth=0;
  rig.ondragenter=e=>{e.preventDefault();depth++;rig.classList.add('dropOver')};
  rig.ondragover=e=>{e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';rig.classList.add('dropOver')};
  rig.ondragleave=()=>{if(--depth<=0){depth=0;rig.classList.remove('dropOver')}};
  rig.ondrop=e=>{
   e.preventDefault();depth=0;rig.classList.remove('dropOver');
   const f=[...(e.dataTransfer?.files||[])].find(x=>/\.glb$/i.test(x.name))||e.dataTransfer?.files?.[0];
   if(!f)return;
   f.arrayBuffer().then(buf=>forwardCustomGLB(buf,i,s,v,f.name));
  }
 }
 if(typeof studio!=='undefined'&&studio?.canvas&&!studio.canvas.onwheel){
  let z=studio.camera?.zoom||1;
  studio.canvas.onwheel=e=>{
   e.preventDefault();
   z=clamp(z*(e.deltaY>0?.92:1.09),.65,2.3);
   studio.camera.zoom=z;studio.camera.updateProjectionMatrix();
   studio.render.render(studio.stage,studio.camera)
  };
  const reset=studio.canvas.ondblclick;
  studio.canvas.ondblclick=e=>{z=studio.camera.zoom=1;studio.camera.updateProjectionMatrix();reset?.(e)}
 }
}
function bench(i=save.kit,s=0,v=(save.fits[i]||defaultFit())[s],preview=null,presetIdx=-1){
 if(mode!=='home')return;
 if(!benchGuns.includes(i))i=save.kit;
 if(!save.fits[i])save.fits[i]=defaultFit();
 const scroll=document.querySelector('.dialog:has(.workArea)')?.scrollTop||0;
 const current=save.fits[i],fit=preview?preview.slice():current.slice();
 if(!preview)fit[s]=v;
 const it=mountTable[s][v],owned=partOwned(it),gun=tune(i,fit);
 const gunsBar=benchGuns.map(j=>{const g=guns[j];return '<button data-gun="'+j+'" class="'+(j===i?'current':'')+'" onclick="bench('+j+','+s+')">'+g.name+(j===save.kit?' <small>出战</small>':'')+'</button>'}).join('');
 const presetBar='<div class="presetBar"><span class="presetTitle">推荐配装</span>'+benchPresets.map((pr,k)=>{
  const exact=current.join()===pr.fit.join(),isPrev=!exact&&fit.join()===pr.fit.join();
  const cost=pr.fit.reduce((sum,c,sl)=>{const pt=mountTable[sl][c];return sum+(partOwned(pt)?0:benchPartCost(pt))},0);
  const ownedN=pr.fit.filter((c,sl)=>partOwned(mountTable[sl][c])).length;
  const sub=exact?'✓ 已装配':cost===0?(pr.fit.every((c,sl)=>!mountTable[sl][c].price)?'免费满配':'一键装配'):'已拥有 '+ownedN+'/5 · ⓒ '+fmt(cost);
  return '<button type="button" data-preset="'+k+'" class="presetBtn'+(exact?' activePreset':isPrev?' previewPreset':'')+'" title="'+pr.note+'" onclick="applyBenchPreset('+i+','+k+','+s+')"><b>'+pr.name+'</b><small>'+sub+'</small></button>'
 }).join('')+'</div>';
 const camoBar=typeof gunsmithCamoBar==='function'?gunsmithCamoBar(i,s,v):'';
 const sockets=mountNames.map((name,j)=>{
  const previewSlot=fit[j]!==current[j];
  return '<button data-mount="'+j+'" class="'+(s===j?'chosenMount':'')+(previewSlot?' previewMount':'')+'" onclick="bench('+i+','+j+')"><small>0'+(j+1)+'　'+name+'</small><b>'+mountTable[j][fit[j]].name+'</b></button>'
 }).join('');
 let choices=mountTable[s].map((o,j)=>'<button class="component grade'+o.r+(j===v?' focusMod':'')+'" data-choice="'+j+'" onclick="bench('+i+','+s+','+j+')">'+componentArt(o)+'<span class="compBody"><b>'+o.name+'</b>'+partFxBadges(o,3)+'<small>'+(j===current[s]?'✓ 已装配':partOwned(o)?'可装配':'ⓒ '+fmt(benchPartCost(o)))+'</small></span></button>').join('');
 const itCost=benchPartCost(it),singleOn=current[s]===v,disabled=singleOn||!owned&&itCost>save.money;
 let apply=singleOn?'已装配':owned?(v?'安装配件':'恢复原配'):disabled?'还差 ⓒ '+fmt(itCost-save.money):'购买并安装　ⓒ '+fmt(itCost);
 let presetAction='';
 if(presetIdx>=0&&benchPresets[presetIdx]){
  const pr=benchPresets[presetIdx],missing=pr.fit.map((c,sl)=>mountTable[sl][c]).filter(pt=>!partOwned(pt));
  const need=missing.reduce((sum,pt)=>sum+benchPartCost(pt),0);
  if(missing.length>1)presetAction='<button type="button" class="secondary presetBuyBtn" '+(need>save.money?'disabled':'')+' onclick="buyBenchPreset('+i+','+presetIdx+','+s+')">'+(need>save.money?'整套差 ⓒ '+fmt(need-save.money):'配齐整套　ⓒ '+fmt(need))+'</button>'
 }
 let canEquip=fee(i)<=save.money;
 const modCount=fit.filter(Boolean).length;
 const caption=guns[i].type+'　/　'+(fit.join()===current.join()?'已装配':presetIdx>=0?'方案预览 · '+benchPresets[presetIdx].name:'试装预览');
 const content='<div class="benchBar">'+gunsBar+'<span>余额　<b>ⓒ '+fmt(save.money)+'</b></span></div>'+presetBar+camoBar+
 '<div class="workArea"><div class="gLeft"><div class="rig"><div class="rigCorners" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="rigScene"></div><div class="rigCaption"><span>'+caption+'</span><em class="pbrTag">PBR GLTF 2.0</em></div><div class="rigTelemetry">ACES HDR · MOD '+modCount+'/5</div><div class="rigDropHint">松开以载入自定义 .GLB 武器 / 配件模型</div><div class="rigTools"><small>滚轮缩放 / 拖动旋转 · 双击复位</small><button type="button" class="glbBtn" title="从本机加载自定义 .glb 模型（支持直接拖入检视窗）" onclick="openBenchGLB('+i+','+s+','+v+')">导入 .GLB</button>'+btn('免费试射','trial('+i+','+s+','+v+')','tryGun')+btn('试听枪声','audioOn();gunshot(1,0,'+i+','+!!gun.quiet+')')+'</div></div>'+
 '<div class="mounts">'+sockets+'</div></div>'+comparison(i,fit,current)+'</div>'+
 '<div class="components">'+choices+'</div><div class="gDecision"><div class="decisionCopy"><div class="decisionHead"><b>'+it.name+'</b>'+partFxBadges(it)+'</div><p>'+it.desc+'</p></div><div class="decisionBtns">'+presetAction+'<button id="install" class="primary" '+(disabled?'disabled':'')+' onclick="mountOn('+i+','+s+','+v+')">'+apply+'</button></div></div>';
 dialog('改枪台','GUNSMITH　 /　 '+guns[i].name,content,
 '<span class="remember">配件五把主武器永久通用，改装按枪保存</span>'+(typeof trophyDialog==='function'?btn('涂装与收藏','trophyDialog("camos")'):'')+btn('配件市场','partStore('+i+','+s+','+Math.max(2,v)+')')+
 btn('恢复原厂','resetGun('+i+')')+(i===save.kit?'':'<button class="secondary" onclick="deployGun('+i+')" '+(!canEquip?'disabled':'')+'>'+(canEquip?'设为出战':'套装余额不足')+(fee(i)?' · '+fmt(fee(i))+'/局':'')+'</button>')+btn('完成','dismiss()','primary'));
 previewGun(i,fit);if(typeof studio!=='undefined'&&studio)studio.refresh=()=>bench(i,s,v,preview,presetIdx);bindBenchRig(i,s,v);
 const dlg=document.querySelector(".dialog");if(dlg)dlg.scrollTop=scroll
}
function applyBenchPreset(i,k,s=0){
 if(mode!=='home'||!benchPresets[k])return;
 if(!save.fits[i])save.fits[i]=defaultFit();
 const pr=benchPresets[k],before=save.fits[i].join();
 const missing=[];
 pr.fit.forEach((c,sl)=>{
  const pt=mountTable[sl][c];
  if(partOwned(pt))installPart(i,pt);else missing.push(pt)
 });
 const changed=save.fits[i].join()!==before;
 if(changed){persist();homeUI();audioOn();mechanical(.72)}
 if(!missing.length){
  bench(i,s,pr.fit[s]);
  toast(guns[i].name+'　·　'+(changed?'已装配推荐配装「'+pr.name+'」':'当前已装配「'+pr.name+'」'));
  return
 }
 bench(i,missing[0].slot,missing[0].choice,pr.fit,k);
 toast('预览「'+pr.name+'」'+(changed?' · 已自动装上拥有配件':' · 还差 '+missing.length+' 件未解锁'))
}
function buyBenchPreset(i,k,s=0){
 if(mode!=='home'||!benchPresets[k])return;
 if(!save.fits[i])save.fits[i]=defaultFit();
 const pr=benchPresets[k],parts=pr.fit.map((c,sl)=>mountTable[sl][c]);
 const need=parts.reduce((sum,pt)=>sum+(partOwned(pt)?0:benchPartCost(pt)),0);
 if(need>save.money)return toast('余额不足');
 parts.forEach(pt=>{if(!partOwned(pt))unlockBenchPart(pt);installPart(i,pt)});
 let fallback=save.money<fee(save.kit);
 if(fallback)save.kit=0;
 persist();homeUI();audioOn();mechanical(.82);
 bench(i,s,pr.fit[s]);
 toast(guns[i].name+'　·　已配齐「'+pr.name+'」'+(fallback?'　余额不足，已切换免费套装':''))
}
function deployGun(i){
 if(mode!=='home'||fee(i)>save.money)return;
 save.kit=i;persist();homeUI();bench(i);toast('已设为出战　'+guns[i].name)
}
function resetGun(i){
 if(mode!=='home')return;
 save.fits[i]=defaultFit();persist();homeUI();bench(i);toast('已恢复原厂，解锁的配件仍可使用')
}
function mountOn(i,s,v,store=false){
 if(mode!=='home')return;
 if(!save.fits[i])save.fits[i]=defaultFit();
 const it=mountTable[s][v];
 if(!partOwned(it)&&!unlockBenchPart(it))return toast('余额不足');
 installPart(i,it);let fallback=save.money<fee(save.kit);
 if(fallback)save.kit=0;
 persist();homeUI();audioOn();mechanical(.72);
 if(store)partStore(i,s,v,storeSlotFilter);else bench(i,s,v);
 toast(guns[i].name+'　·　'+it.name+(fallback?'　余额不足，已切换免费套装':''))
}
function mountAllGuns(i,s,v){
 if(mode!=='home')return;
 const it=mountTable[s][v];
 if(!partOwned(it)&&!unlockBenchPart(it))return toast('余额不足');
 for(let gIdx=0;gIdx<Math.max(save.fits.length,6);gIdx++){
  if(!save.fits[gIdx])save.fits[gIdx]=defaultFit();
  installPart(gIdx,it)
 }
 let fallback=save.money<fee(save.kit);
 if(fallback)save.kit=0;
 persist();homeUI();audioOn();mechanical(.78);
 partStore(i,s,v,storeSlotFilter);
 toast('全部主武器均已安装　·　'+it.name+(fallback?'　余额不足，已切换免费套装':''))
}
function partStore(i=save.kit,s=0,v=2,filter='all'){
 if(mode!=='home')return;
 if(!benchGuns.includes(i))i=save.kit;
 if(!save.fits[i])save.fits[i]=defaultFit();
 storeSlotFilter=filter;
 if(!mountTable[s]?.[v]?.price)v=2;
 if(filter!=='all'&&s!==filter){s=filter;v=save.fits[i][s]>=2?save.fits[i][s]:2}
 const shown=filter==='all'?allParts:allParts.filter(o=>o.slot===filter);
 const it=mountTable[s][v],itCost=benchPartCost(it),owned=partOwned(it),mounted=save.fits[i][s]===v,poor=!owned&&save.money<itCost;
 const allMounted=benchGuns.every(gIdx=>save.fits[gIdx]?.[s]===v);
 const filterArg=filter==='all'?"'all'":filter;
 const nav='<div class="marketNav">'+btn('购买装备','market()','')+btn('出售物资','market(true)','')+btn('枪械配件','partStore('+i+')','current')+btn('护甲与弹药','supply()','')+'<span>余额　<b>ⓒ '+fmt(save.money)+'</b></span></div>';
 const pills='<div class="partFilters">'+[['all','全部 '+allParts.length],...mountNames.map((n,idx)=>[idx,n])].map(([k,label])=>'<button type="button" data-slot-filter="'+k+'" class="'+(filter===k?'activeFilter':'')+'" onclick="partStore('+i+','+(k==='all'?s:k)+','+(k==='all'?v:((save.fits[i]?.[k]||0)>=2?save.fits[i][k]:2))+','+(k==='all'?"'all'":k)+')">'+label+'</button>').join('')+'</div>';
 let cards=shown.map(o=>{
  const onGuns=benchGuns.filter(gIdx=>save.fits[gIdx]?.[o.slot]===o.choice).map(gIdx=>guns[gIdx].name);
  const status=save.fits[i][o.slot]===o.choice?'✓ 已装 '+guns[i].name+(onGuns.length>1?' +'+(onGuns.length-1):''):partOwned(o)?(onGuns.length?'已装 '+onGuns.slice(0,2).join('/')+(onGuns.length>2?'+':''):'已拥有'):'ⓒ '+fmt(benchPartCost(o));
  return '<button class="listing partCard grade'+o.r+(it===o?' chosen':'')+'" data-part="'+o.id+'" onclick="partStore('+i+','+o.slot+','+o.choice+','+filterArg+')"><div>'+componentArt(o)+'</div><span class="partMeta">'+mountNames[o.slot]+'</span><b>'+o.name+'</b>'+partFxBadges(o,2)+'<small class="'+(partOwned(o)?'ownedTag':'')+'">'+status+'</small></button>'
 }).join('');
 let detail='<div class="deal grade'+it.r+'"><div class="saleArt">'+componentArt(it)+'</div><small>◆ '+mountNames[s]+'　/　永久解锁 · 五把主武器通用</small><h2>'+it.name+'</h2>'+partFxBadges(it)+'<p>'+it.desc+'</p><div class="fitTarget">'+benchGuns.map(j=>{
  const g=guns[j],eq=save.fits[j]?.[s]===v,cur=save.fits[j]?.[s]||0;
  return '<button class="'+(i===j?'current':'')+(eq?' equippedGun':'')+'" onclick="partStore('+j+','+s+','+v+','+filterArg+')"><span>'+g.name+'</span><small>'+(eq?'✓ 已装':cur?mountTable[s][cur].name:'原配')+'</small></button>'
 }).join('')+'</div><div class="payment">售价<b>'+(owned?'已解锁 · ⓒ '+fmt(itCost):'ⓒ '+fmt(itCost)+(itCost<it.price?' <small>('+Math.round(benchModMult()*100)+'% 优惠)</small>':''))+'</b></div><button class="primary" id="trade" '+(poor||mounted?'disabled':'')+' onclick="mountOn('+i+','+s+','+v+',true)">'+(mounted?'已装配至 '+guns[i].name:poor?'还差 ⓒ '+fmt(itCost-save.money):owned?'安装至 '+guns[i].name:'购买并安装至 '+guns[i].name)+'</button><button class="secondary equipAllBtn" '+(poor||allMounted?'disabled':'')+' onclick="mountAllGuns('+i+','+s+','+v+')">'+(allMounted?'✓ 全部主武器均已装配':poor?'余额不足以解锁':owned?'一键装至全部主武器':'购买并装至全部主武器')+'</button></div>';
 const scroll=$('supplyList')?.dataset.side==='mods'?$('supplyList').scrollTop:null;
 dialog('交易市场','FOGHAVEN　 /　 港区补给站',nav+pills+'<div class="exchange"><div id="supplyList" data-side="mods">'+cards+'</div>'+detail+'</div>',btn('前往改枪台','bench('+i+','+s+','+v+')')+btn('联络人','tradersDialog()')+btn('返回大厅','dismiss()'));
 if(typeof studio!=='undefined'&&studio)studio.refreshStore=()=>partStore(i,s,v,filter);
 if(scroll!=null&&$('supplyList'))$('supplyList').scrollTop=scroll;else $('supplyList')?.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
}
