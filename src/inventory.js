let moving=null,selected=null,hovered=null,loadoutDom=null,uiRefs=null,activeScanEl=null,crateScrollTop=0,searchCellPx=0,warmHost=null,searchUiWarmed=false,modalObserverReady=false;
// Cache the authored GLB opening sequences alongside the item thumbnails.
const crateStrips=Object.fromEntries(Object.entries(crateFrames).map(([key,url])=>{
 const strip=new Image();strip.alt='';strip.src=url;strip.decode?.().catch(()=>{});return [key,strip]
}));
function showContainer(b){
 const slot=uiRefs.cratePreview;
 const strip=b&&crateStrips[b.bossDrop?'bossDrop':b.ctype];
 slot.opening?.cancel();slot.opening=null;
 slot.hidden=!strip;
 if(!strip){slot.replaceChildren();return}
 if(slot.firstElementChild!==strip)slot.replaceChildren(strip);
 if(!b.previewed&&save.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  slot.opening=strip.animate([{transform:'translateX(0)'},{transform:'translateX(-93.75%)'}],{duration:490,easing:'steps(15,end)'})
 }
 b.previewed=true
}
const packOpen=()=>mode==='search'||mode==='bag';
function feedback(s){const h=uiRefs?.hint||$('hint');if(h)h.textContent=s}
function gearLabel(z){return {ammo:'主武器弹药',head:'头盔',body:'护甲',ears:'耳机',repair:'护甲维修包',key:'门禁卡'}[z]}
function origin(it){return ['pack','safe','box',...equipKeys].find(z=>activeItem(z,it))}
function computeSearchCellPx(){
 const vw=innerWidth/100,vh=innerHeight/100,rem=clamp(Math.min(vw*1.14,vh*1.87),12,20);
 let c=Math.min(6.1*vw,9.25*vh,5.65*rem);
 if(innerWidth<=1000||innerHeight<=680)c=Math.min(6.35*vw,9.1*vh);
 if(innerWidth<=780)c=Math.min(6.5*vw,9.4*vh);
 if(innerWidth<=570)c=8.7*vw;
 if(innerWidth>=780&&typeof p!=='undefined'&&p&&dims('pack')[1]>=6)c=Math.min(6*vw,7.6*vh,5*rem);
 if(innerHeight<=550)c=Math.min(6.25*vw,9.7*vh);
 return searchCellPx=c
}
addEventListener('resize',()=>{searchCellPx=0});
function cleanupWarmHost(){
 if(!warmHost)return;
 if(loadoutDom&&loadoutDom.parentNode===warmHost)loadoutDom.remove();
 warmHost.remove();warmHost=null
}
function syncSearchModalClass(){
 const m=$('modal');if(!m)return;
 if(!m.hidden)cleanupWarmHost();
 const isLoadout=!m.hidden&&!!loadoutDom&&m.firstElementChild===loadoutDom;
 const isSearch=isLoadout&&loadoutDom.classList.contains('isSearch');
 m.classList.toggle('loadoutModal',isLoadout);
 m.classList.toggle('searchModal',isSearch);
 document.body.classList.toggle('searchModal',isSearch);
 if(!isSearch)activeScanEl=null;
 if(m.hidden&&!searchUiWarmed)requestAnimationFrame(warmSearchUI)
}
function ensureModalObserver(){
 if(modalObserverReady||!$('modal'))return;
 modalObserverReady=true;
 new MutationObserver(syncSearchModalClass).observe($('modal'),{attributes:true,attributeFilter:['hidden'],childList:true})
}
function ensureLoadoutDom(){
 if(loadoutDom)return loadoutDom;
 const root=document.createElement('div');
 root.className='dialog loadout';
 root.innerHTML=`<div class="invHead"><div class="cratePreview" hidden></div><div><div class="eyebrow"><span class="bars"></span> <span data-ref="eyebrow">FIELD SEARCH</span></div><h2 data-ref="title">战术背包</h2></div>
 <div id="danger"></div><button class="secondary" onclick="resume()">返回战斗　<kbd data-ref="backKey">F</kbd></button></div>
 <div class="manifest">
 <div class="kitRail"><div class="rackHead"><b>出战装备</b><small id="armorLabel"></small></div><div id="wearables"></div></div>
 <div class="packRail"><div class="rackHead"><b>背包 <span id="packCount"></span></b><button class="tidy" onclick="organize()">自动整理</button></div>
 <div class="cargoGrid" id="pockets" data-grid="pack"></div>
 <div class="lockTray"><div class="cargoGrid" id="vault" data-grid="safe"></div><div class="lockCopy"><b><i>▣</i> 个人保险箱</b><span id="insured"></span><p>阵亡保留 · 任务物品除外</p></div></div>
 </div>
 <div class="inspectRail" data-ref="inspectRail"></div></div>
 <div class="invFoot" data-ref="invFoot"><div class="para"><div class="gradeList">${grades()}</div><p id="hint"></p></div>
 <div class="total"><small>本局搜获</small><b id="packValue"></b></div></div>`;
 const mk=html=>{const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild};
 const searchHead=mk('<div class="rackHead"><b id="scanLabel">搜索中</b><span class="crateReadout"><b id="crateTotal"></b><i id="scanNumber"></i></span></div>');
 const searchMeter=mk('<div class="meter"><div id="scanProgress"></div></div>');
 const crateScroll=mk('<div class="cratescroll"><div class="cargoGrid" id="finds" data-grid="box"></div></div>');
 const bagHead=mk('<div class="rackHead"><b>物品详情</b><span>INSPECT</span></div>');
 const previewItem=mk('<div class="previewItem" id="previewItem"></div>');
 const facts=mk('<div id="facts"></div>');
 const slotActions=mk('<div class="slotActions" id="slotActions"></div>');
 const tossZone=mk('<div id="tossZone">拖到此处丢在脚边</div>');
 const takeAllBtn=mk('<button id="takeAll" class="primary" onclick="takeAll()"><span id="pickupLabel">拾取已发现</span> <kbd>SPACE</kbd></button>');
 const bagResume=mk('<button class="primary" onclick="resume()">继续行动</button>');
 crateScroll.addEventListener('scroll',()=>{crateScrollTop=crateScroll.scrollTop},{passive:true});
 const q=s=>root.querySelector(s);
 uiRefs={
  root,mode:null,bodyText:null,cratePreview:q('.cratePreview'),
  eyebrow:q('[data-ref="eyebrow"]'),title:q('[data-ref="title"]'),backKey:q('[data-ref="backKey"]'),
  danger:q('#danger'),armorLabel:q('#armorLabel'),wearables:q('#wearables'),
  packCount:q('#packCount'),pockets:q('#pockets'),vault:q('#vault'),insured:q('#insured'),
  inspectRail:q('[data-ref="inspectRail"]'),invFoot:q('[data-ref="invFoot"]'),
  hint:q('#hint'),packValue:q('#packValue'),
  searchHead,searchMeter,crateScroll,
  finds:crateScroll.firstElementChild,
  scanLabel:searchHead.querySelector('#scanLabel'),
  crateTotal:searchHead.querySelector('#crateTotal'),
  scanNumber:searchHead.querySelector('#scanNumber'),
  scanProgress:searchMeter.firstElementChild,
  bagHead,previewItem,facts,slotActions,tossZone,
  takeAll:takeAllBtn,pickupLabel:takeAllBtn.querySelector('#pickupLabel'),bagResume,
  lastStatus:'',lastCount:'',lastPick:'',lastArmor:'',lastDanger:'',lastAlert:null
 };
 return loadoutDom=root
}
function configureLoadoutMode(search){
 const r=uiRefs;
 if(r.mode!==search){
  r.mode=search;
  loadoutDom.classList.toggle('isSearch',search);
  r.backKey.textContent=search?'F':'Tab';
  if(search){
   r.inspectRail.replaceChildren(r.searchHead,r.searchMeter,r.crateScroll,r.facts,r.slotActions);
   if(r.bagResume.parentNode===r.invFoot)r.invFoot.replaceChild(r.takeAll,r.bagResume);
   else if(r.takeAll.parentNode!==r.invFoot)r.invFoot.append(r.takeAll)
  }else{
   r.inspectRail.replaceChildren(r.bagHead,r.previewItem,r.facts,r.slotActions,r.tossZone);
   if(r.takeAll.parentNode===r.invFoot)r.invFoot.replaceChild(r.bagResume,r.takeAll);
   else if(r.bagResume.parentNode!==r.invFoot)r.invFoot.append(r.bagResume)
  }
 }
 r.lastStatus=r.lastCount=r.lastPick=r.lastArmor=r.lastDanger='';r.lastAlert=null;
 const meta=search&&opened&&typeof containerMeta==='function'?containerMeta(opened):null;
 r.eyebrow.textContent=search?(meta?.code||'FIELD SEARCH'):'INVENTORY';
 if(r.eyebrow.parentNode)r.eyebrow.parentNode.style.color=meta?.color||'';
 showContainer(search?opened:null);
 r.title.textContent=meta?meta.name:search&&opened?containerName(opened):'战术背包';
 r.hint.textContent='拖拽移动 · R / 右键旋转 · '+(search?'点击转移 · 长按空格快速搜取':'点击选中物品');
 if(search){if(crateScrollTop)r.crateScroll.scrollTop=0;crateScrollTop=0;r.crateTotal.textContent=''}
}
function warmSearchUI(){
 if(typeof warmLootIcons==='function')warmLootIcons();
 ensureModalObserver();ensureLoadoutDom();computeSearchCellPx();
 if(searchUiWarmed||!$('modal')?.hidden||packOpen()||!document.body)return;
 searchUiWarmed=true;
 cleanupWarmHost();
 warmHost=document.createElement('div');
 warmHost.id='searchWarmHost';
 warmHost.setAttribute('aria-hidden','true');
 warmHost.style.cssText='position:fixed;inset:0;display:flex;align-items:center;justify-content:center;opacity:.008;pointer-events:none;z-index:4;contain:strict';
 warmingSearchUI=true;
 try{
  loadoutDom.classList.remove('dialog');
  configureLoadoutMode(true);
  showContainer({ctype:'supply',previewed:true});
  uiRefs.title.textContent='港区补给箱';
  // Prime the actual font/weight pairs, including the fallback currency glyph.
  // These fields used to stay empty until opening or revealing the first item.
  uiRefs.crateTotal.textContent=uiRefs.packValue.textContent='ⓒ 12,345';
  uiRefs.insured.textContent='0 / 4 格　ⓒ 0';
  uiRefs.danger.textContent='保护 15s　生命 100　/　07:59';
  uiRefs.scanNumber.textContent='100%';
  uiRefs.pickupLabel.textContent='拾取已发现';
  uiRefs.facts.innerHTML='<div class="grade1"><strong>机械扳手</strong><span>3 × 1 格</span></div><div><span>普通</span><b>ⓒ 740</b></div>';
  uiRefs.hint.textContent='已找到 机械扳手　·　ⓒ 740　·　点击转移';
  uiRefs.wearables.innerHTML='<div class="wearSet"><button class="wear bare"><span>头盔</span>'+sprite('helmet')+'<b>未装备</b></button><button class="wear grade4"><span>护甲</span>'+sprite('vest')+'<b>4级 100/100</b></button><button class="wear grade2"><span>耳机</span>'+sprite('phones')+'<b>侦察 +15 m</b></button><div class="wear grade1"><span>背负</span>'+sprite('pack')+'<b>轻型 · 20 格</b></div></div><button class="equipGun live"><span><kbd>1</kbd> 主武器</span>'+rifle(0)+'<b>AR-17</b></button><button class="equipGun"><span><kbd>2</kbd> 副武器</span>'+itemArt({id:'sidearm'})+'<b>P-12</b></button><div class="utilities"><button>'+sprite('med')+'治疗 ×2</button><button>'+itemArt({id:'nade'})+'手雷 ×2</button><button>'+itemArt({id:'repairKit'})+'修甲 ×0</button></div>';
  uiRefs.pockets.style.setProperty('--cols',5);uiRefs.pockets.style.setProperty('--rows',4);
  uiRefs.pockets.innerHTML='<div class="lattice"></div><button class="cargo grade1" style="grid-column:1/span 1;grid-row:1/span 1"><div class="drawing">'+sprite('tape')+'</div><b>工业胶带</b><small>1×1</small></button><button class="cargo grade2" style="grid-column:2/span 2;grid-row:1/span 1"><div class="drawing">'+sprite('battery')+'</div><b>军用电池</b><small>2×1</small></button><button class="cargo grade3" style="grid-column:4/span 2;grid-row:1/span 1"><div class="drawing">'+sprite('scope')+'</div><b>热成像镜</b><small>2×1</small></button>';
  uiRefs.vault.style.setProperty('--cols',2);uiRefs.vault.style.setProperty('--rows',2);
  uiRefs.vault.innerHTML='<div class="lattice"></div>';
  uiRefs.finds.style.setProperty('--cols',5);uiRefs.finds.style.setProperty('--rows',4);
  uiRefs.finds.innerHTML='<div class="lattice"></div><button class="cargo grade4 revealed rareTile" style="grid-column:1/span 1;grid-row:1/span 1"><div class="drawing">'+sprite('chip')+'</div><em class="lootPrice">8,500</em><b>实验芯片</b><small>1×1</small></button><button class="cargo grade5 revealed rareTile" style="grid-column:2/span 1;grid-row:1/span 1"><div class="drawing">'+sprite('ruby')+'</div><em class="lootPrice">58,800</em><b>赤潮晶核</b><small>1×1</small></button><div class="slot unknown scanning signal grade4" style="grid-column:3/span 1;grid-row:1/span 2;--k:.65;--sweep:65%"><i class="lens"></i><span class="scanArt">'+sprite('watch')+'</span></div><div class="slot unknown scanning signal grade5" style="grid-column:4/span 2;grid-row:1/span 2;--k:.75;--sweep:75%"><i class="lens"></i><span class="scanArt">'+sprite('crown')+'</span></div>';
  const fx4=document.createElement('div');
  fx4.className='rarityWarm grade4';
  fx4.innerHTML=(typeof rareRaysSvg==='function'?rareRaysSvg(false):'')+'<div class="lootFlash"><span class="flashHalo"></span>'+sprite('chip')+'<div><small>传说物资</small><b>实验芯片</b></div><strong>ⓒ 8,500</strong></div><i style="--dx:6rem;--dy:2rem;--tilt:1rad"></i>';
  const fx5=document.createElement('div');
  fx5.className='rarityWarm grade5';
  fx5.innerHTML=(typeof rareRaysSvg==='function'?rareRaysSvg(true):'')+'<div class="lootFlash"><span class="flashHalo"></span>'+sprite('ruby')+'<div><small>绝密物资</small><b>赤潮晶核</b></div><strong>ⓒ 58,800</strong></div><i style="--dx:6rem;--dy:2rem;--tilt:1rad"></i>';
  const edgeWarm=document.createElement('div');
  edgeWarm.className='edgeGlowWarm';
  warmHost.append(loadoutDom,fx4,fx5,edgeWarm);
  document.body.append(warmHost);
  // Keep the samples for several paints, including a busy initial scene load.
 }finally{
  warmingSearchUI=false
 }
 const currentHost=warmHost;
 let framesLeft=6;
 requestAnimationFrame(function warmed(){
  if(currentHost!==warmHost)return;
  if(--framesLeft)return requestAnimationFrame(warmed);
  loadoutDom.classList.add('dialog');
  cleanupWarmHost()
 })
}
function tileBadge(it,z){
 if(it.id==='rounds')return '<em class="tileMeta">×'+(it.count??MAX_AMMO_STACK)+'发</em>';
 if(it.gear==='repair')return '<em class="tileMeta">'+Math.ceil(it.pts??it.maxPts)+'/'+(it.maxPts||75)+'</em>';
 if(it.gear==='body')return '<em class="tileMeta">'+Math.ceil(z==='body'?p.armor:it.dur)+'/'+armorCap(it)+'</em>';
 return ''
}
function packTile(it,i,z,known=true){
 let [w,h]=sizes(it),style='grid-column:'+(it.x+1)+' / span '+w+';grid-row:'+(it.y+1)+' / span '+h;
 if(!known&&i!==opened.found)return '';
 if(!known)return '<div class="slot unknown scanning" style="'+style+'"><i class="lens"></i><span class="scanArt">'+itemArt(it)+'</span></div>';
 return '<button class="cargo grade'+it.r+(it.rot?' rotated':'')+(it===selected?' selected':'')+(w===1?' thin':'')+(h===1?' short':'')+'" style="'+style+'" data-zone="'+z+'" data-i="'+i+'" aria-label="'+it.name+' '+w+'×'+h+'"><div class="drawing">'+itemArt(it)+'</div>'+tileBadge(it,z)+(z==='box'&&!it.core?'<em class="lootPrice">'+fmt(it.v)+'</em>':'')+'<b>'+it.name+'</b><small>'+w+'×'+h+'</small></button>'
}
function paintCells(z,id){
 let el=(uiRefs&&uiRefs[id])||$(id),[w,h]=dims(z);el.style.setProperty('--cols',w);el.style.setProperty('--rows',h);
 if(z==='box'&&uiRefs?.crateScroll)uiRefs.crateScroll.classList.toggle('rows6',h===6);
 // Keep unaffected tiles (and their reveal animations) mounted after a transfer.
 if(!el.firstElementChild?.classList.contains('lattice')||!el.tileMap){
  el.innerHTML='<div class="lattice"></div>';el.tileMap=new Map()
 }
 const keep=new Map();
 listOf(z).forEach((it,i)=>{
  if(!it)return;
  const html=packTile(it,i,z,z!=='box'||i<opened.found);
  if(!html)return;
  const old=el.tileMap.get(it);
  if(old?.html===html&&old.node.parentNode===el)keep.set(it,old);
  else{
   el.insertAdjacentHTML('beforeend',html);
   keep.set(it,{html,node:el.lastElementChild})
  }
 });
 for(const [it,record] of el.tileMap)if(record!==keep.get(it))record.node.remove();
 el.tileMap=keep;
 if(z==='box'){activeScanEl=el.querySelector('.scanning');positionScan()}
}
function equipMarkup(){
 let pieces=equipKeys.map(z=>{let it=p.gear[z];return '<button class="wear '+(it?'grade'+it.r:'bare')+'" data-equip="'+z+'" '+(it?'data-zone="'+z+'" data-i="0"':'')+'><span>'+gearLabel(z)+'</span>'+itemArt(it||{id:{head:'helmet',body:'vest',ears:'phones'}[z]})+'<b>'+(it?gearText(it):'未装备')+'</b></button>'}).join('');
 let repPts=[...p.bag,...p.secure].reduce((n,o)=>n+(o?.gear==='repair'?Math.ceil(o.pts||0):0),0);
 return '<div class="wearSet">'+pieces+'<div class="wear grade1"><span>背负</span>'+itemArt({id:'pack'})+'<b>'+(save.mods[2]?'战术':'轻型')+' · '+capacity()+' 格</b></div></div>'+
 [0,1].map(n=>'<button class="equipGun '+(weapon===n?'live':'')+'" '+(n===0?'data-gun-drop="0" ':'')+'onclick="switchGun('+n+');renderLoadout();feedback(fitSummary(p.kit))"><span><kbd>'+(n+1)+'</kbd> '+(n?'副武器':'主武器 · '+fitLabel(p.kit))+'</span>'+(n?itemArt({id:'sidearm'}):rifle(p.kit))+'<b>'+(n?'P-12':p.primary.name)+' · <span class="bulletGrade grade'+ammoClass(n)+'">'+ammoClass(n)+'级弹</span>　'+p.ammo[n]+' / '+p.reserve[n]+'</b></button>').join('')+
 '<div class="utilities"><button onclick="useSupply(0)">'+itemArt({id:'med'})+'治疗 ×'+p.heals+'</button><button onclick="useSupply(1)">'+itemArt({id:'nade'})+'手雷 ×'+p.nades+'</button><button onclick="useSupply(2)">'+itemArt({id:'repairKit'})+'修甲 '+(repPts?repPts+'':'×0')+'</button></div>'
}
function useSupply(n){
 if(n===2)return startArmorRepair(null,true);
 if(n)return feedback('回到战斗后按 G 投掷手雷');
 if(p.hp>=100||!p.heals)return feedback(p.heals?'生命已满':'医疗包耗尽');
 resume();action('heal')
}
// Lay out the real equipment during deployment. No loot rolls, game state changes or input handlers.
function stageLoadout(){
 const m=$('modal');
 if(practice||!m.hidden||mode!=='play'||opened)return;
 ensureLoadoutDom();cleanupWarmHost();ensureModalObserver();
 selected=hovered=null;
 loadoutDom.classList.add('dialog','staged');
 configureLoadoutMode(true);
 if(near)showContainer({ctype:near.ctype,previewed:true});
 const grid=uiRefs.finds;
 grid.innerHTML='<div class="lattice"></div>';grid.tileMap=new Map();
 grid.style.setProperty('--cols',5);grid.style.setProperty('--rows',5);
 m.replaceChildren(loadoutDom);
 renderLoadout(true)
}
function inventory(){openLoadout()}
function openLoadout(){
 selected=hovered=null;activeScanEl=null;
 if(typeof warmLootIcons==='function')warmLootIcons();
 ensureModalObserver();ensureLoadoutDom();cleanupWarmHost();
 loadoutDom.classList.remove('staged');loadoutDom.classList.add('dialog');
 let search=mode==='search',m=$('modal');
 loadoutDom.classList.toggle('pack6',dims('pack')[1]>=6);
 configureLoadoutMode(search);
 computeSearchCellPx();
 if(m.firstElementChild!==loadoutDom)m.replaceChildren(loadoutDom);
 m.hidden=false;
 syncSearchModalClass();
 renderLoadout()
}
function inspectItem(it){
 const factsEl=uiRefs?.facts||$('facts');
 if(!factsEl)return;
 const prevEl=!opened&&(uiRefs?.previewItem||$('previewItem'));
 if(!it||!origin(it)){
 if(opened){
  for(let k=opened.found-1;k>=0;k--)if(opened.contents[k])return inspectItem(opened.contents[k])
 }
 factsEl.innerHTML='<p>'+(opened?'长按空格快速搜取 · 拖到保险箱可保留':'点击物品查看占地、价值和操作')+'</p>';
 if(prevEl)prevEl.innerHTML=itemArt({id:'pack'});
 return}
 let [w,h]=sizes(it);
 if(prevEl)prevEl.innerHTML='<div class="grade'+it.r+'">'+itemArt(it)+'</div>';
 factsEl.innerHTML='<div class="grade'+it.r+'"><strong>'+it.name+'</strong><span>'+w+' × '+h+' 格</span></div><div><span>'+(it.core?'任务物品':tiers[it.r][1])+(it.gear?' · '+gearText(it):'')+'</span><b>'+(it.core?'奖金 ⓒ '+fmt(bounty()):it.issued?'配发':'ⓒ '+fmt(it.v))+'</b></div>'
}
function renderLoadout(staging=false){
 const r=uiRefs;
 if((!packOpen()&&staging!==true)||!(r?.pockets?.isConnected||$('pockets')))return;
 if(selected&&!origin(selected))selected=null;hovered=null;
 if(loadoutDom)loadoutDom.classList.toggle('pack6',dims('pack')[1]>=6);
 const wearEl=r?.wearables||$('wearables');
 const markup=equipMarkup();
 if(!r||markup!==r.lastEquipment){wearEl.innerHTML=markup;if(r)r.lastEquipment=markup}
 if(r)r.bodyText=wearEl.querySelector('[data-equip=body] b');
 const arm=armorLabel();
 if(r)r.lastArmor=arm;
 (r?.armorLabel||$('armorLabel')).textContent=arm;
 paintCells('pack','pockets');paintCells('safe','vault');
 (r?.packCount||$('packCount')).textContent=usedCells(p.bag)+' / '+capacity();
 (r?.packValue||$('packValue')).textContent='ⓒ '+fmt(haul().found);
 (r?.insured||$('insured')).textContent=usedCells(p.secure)+' / 4 格　ⓒ '+fmt(value(p.secure));
 if(opened){opened.knownIndex=-1;paintCells('box','finds');searchMeters()}
 else{
  const msg='生命 '+Math.ceil(p.hp)+'　/　'+timer(480-elapsed);
  if(r){r.lastDanger=msg;r.lastAlert=false}
  const dEl=r?.danger||$('danger');dEl.textContent=msg;dEl.classList.remove('alert')
 }
 inspectItem(selected);
 let z=selected&&origin(selected),actions=[];
 if(z){
 if(selected.id==='rounds'&&(z==='pack'||z==='safe')){
  const sameFull=selected.r===p.pen&&p.ammo[0]>=p.primary.cap;
  actions.push(btn(sameFull?'当前已装填':'装填此弹种 (B)','loadSelectedAmmo()',sameFull?'secondary':'primary'));
  if((selected.count||0)>1)actions.push(btn('拆分一半','splitAmmoStack()'))
 }
 if(selected.gear==='repair'&&(z==='pack'||z==='safe'))actions.push(btn('修补护甲 (V)','startArmorRepair(selected,true)','primary'));
 if(!equipped(z)&&equipped(selected.gear))actions.push(btn('装备',"selectedMove('"+selected.gear+"')"));
 if(z!=='pack')actions.push(btn('放入背包',"selectedMove('pack')"));
 if(z!=='safe'&&allowed(selected,'safe'))actions.push(btn('存入保险箱',"selectedMove('safe')"));
 if(!equipped(z)&&sizes(selected)[0]!==sizes(selected)[1])actions.push(btn('旋转','rotateInPlace(origin(selected),selected)'));
 if(!opened&&!selected.core)actions.push(btn('丢弃','dropLoot(origin(selected),selected)'))
 }
 (r?.slotActions||$('slotActions')).innerHTML=actions.join('')
}
function loadSelectedAmmo(){
 if(!selected||selected.id!=='rounds')return;
 if(selected.r===p.pen){
  if(p.ammo[0]>=p.primary.cap)return feedback('当前弹匣已满 ('+selected.name+')');
  if(weapon!==0)switchGun(0);
  resume();action('reload');return
 }
 switchAmmoTier(selected.r,true)
}
function splitAmmoStack(it=selected){
 const z=it&&origin(it);
 if(!it||it.id!=='rounds'||(it.count||0)<=1||(z!=='pack'&&z!=='safe'))return feedback('至少 2 发才可拆分');
 const half=Math.floor(it.count/2),probe=makeAmmoStack(it.r,half);
 let destZ=z,pos=firstFit(probe,listOf(z),dims(z));
 if(!pos&&z==='safe'){destZ='pack';pos=firstFit(probe,p.bag,dims('pack'))}
 if(!pos)return feedback('没有空闲格子可放置拆分出的弹药');
 it.count-=half;syncAmmoValue(it);
 const piece={...probe,...pos};moveCarried(it,piece,half);
 listOf(destZ).push(piece);selected=piece;syncReserve();
 sound(680,.1,.12,'triangle',520);renderLoadout();
 feedback('已拆分为 '+it.count+' 发 + '+half+' 发')
}
function selectedMove(z){if(selected)transfer(selected,origin(selected),z)}
function readTile(el){
 let node=el?.closest?.('[data-zone]');if(!node)return null;
 let z=node.dataset.zone,it=listOf(z)[+node.dataset.i];return activeItem(z,it)?{node,it,z}:null
}
function selectTile(it,z){
 if(opened&&z==='box'){selected=it;renderLoadout();transfer(it,z,'pack');return}
 if(opened&&z==='pack'&&!it.core){selected=it;renderLoadout();transfer(it,z,'box');return}
 selected=it;renderLoadout()
}
function stopMoving(){
 moving=null;hovered=null;$('ghost')?.remove();$('landing')?.remove();document.querySelectorAll('.lifting,.accept,.reject').forEach(e=>e.classList.remove('lifting','accept','reject'))
}
function beginDrag(e){
 if(!packOpen()||e.button!==0)return;
 let entry=readTile(e.target);if(!entry)return;
 e.preventDefault();stopMoving();
 let {node,it,z}=entry,rect=node.getBoundingClientRect();
 moving={it,z,rot:!!it.rot,x:e.clientX,y:e.clientY,dx:(e.clientX-rect.left)/rect.width,dy:(e.clientY-rect.top)/rect.height,pointer:e.pointerId,active:false};
 selected=it;inspectItem(it)
}
function dragPreview(x,y){
 let m=moving;if(!m)return;
 if(!m.active&&Math.hypot(x-m.x,y-m.y)<4)return;
 m.active=true;m.x=x;m.y=y;
 let ghost=$('ghost');
 if(!ghost){
 ghost=document.createElement('div');ghost.id='ghost';ghost.className='cargo grade'+m.it.r;
 ghost.innerHTML='<div class="drawing">'+itemArt(m.it)+'</div><b>'+m.it.name+'</b>';document.body.append(ghost);
 document.querySelector('[data-zone="'+m.z+'"][data-i="'+listOf(m.z).indexOf(m.it)+'"]')?.classList.add('lifting')
 }
 $('landing')?.remove();document.querySelectorAll('.accept,.reject').forEach(e=>e.classList.remove('accept','reject'));
 let under=document.elementFromPoint(x,y),node=under?.closest('[data-grid],[data-equip],[data-gun-drop],#tossZone');
 let [w,h]=sizes(m.it,m.rot),cell=(uiRefs?.pockets||$('pockets')).getBoundingClientRect().width/5;
 ghost.classList.toggle('rotated',m.rot);
 Object.assign(ghost.style,{width:w*cell+'px',height:h*cell+'px',left:x-m.dx*w*cell+'px',top:y-m.dy*h*cell+'px'});
 m.plan=null;m.drop=false;m.loadAmmo=0;m.repairWith=null;
 if(!node)return;
 if(node.id==='tossZone'){m.drop=!m.it.core;node.classList.add(m.drop?'accept':'reject');return}
 if(node.dataset.gunDrop==='0'&&m.it.id==='rounds'&&(m.z==='pack'||m.z==='safe')){
  const ok=m.it.r!==p.pen||p.ammo[0]<p.primary.cap;
  m.loadAmmo=ok?m.it.r:0;node.classList.add(ok?'accept':'reject');
  feedback(ok?'松开装填 '+m.it.name:'当前弹匣已是满载 '+m.it.name);return
 }
 let dest=node.dataset.grid||node.dataset.equip;
 if(dest==='body'&&m.it.gear==='repair'&&(m.z==='pack'||m.z==='safe')){
  const ok=!!(p.gear.body&&p.armor<armorCap(p.gear.body)-.05&&(m.it.pts||0)>0);
  m.repairWith=ok?m.it:null;node.classList.add(ok?'accept':'reject');
  feedback(ok?'松开使用 '+m.it.name+' 修补护甲':'当前护甲无需或无法修补');return
 }
 if(equipped(dest)){
 m.plan=planMove(m.it,m.z,dest);node.classList.add(m.plan?'accept':'reject');return
 }
 let rect=node.getBoundingClientRect(),[cols,rows]=dims(dest),step=rect.width/cols;
 let cx=Math.round((x-rect.left)/step-m.dx*w),cy=Math.round((y-rect.top)/step-m.dy*h);
 let at=loc(clamp(cx,0,Math.max(0,cols-w)),clamp(cy,0,Math.max(0,rows-h)),m.rot);
 m.plan=planMove(m.it,m.z,dest,at);
 feedback(m.it.name+' · '+w+'×'+h+'　'+(m.plan?(m.plan.merge?'松开合并至 '+m.plan.other.count+' 发':m.plan.other?'松开交换 '+m.plan.other.name:'松开放置'):'此处无法放置'));
 let hint=document.createElement('div');hint.id='landing';hint.className=m.plan?'accept':'reject';
 Object.assign(hint.style,{left:at.x*step+'px',top:at.y*step+'px',width:w*step+'px',height:h*step+'px'});node.append(hint)
}
function rotateHeld(){
 if(moving){
 let m=moving;[m.dx,m.dy]=[1-m.dy,m.dx];m.rot=!m.rot;m.active=true;dragPreview(m.x,m.y);return}
 let it=hovered||selected;if(it&&origin(it))rotateInPlace(origin(it),it)
}
document.addEventListener('pointerdown',beginDrag);
document.addEventListener('pointermove',e=>{
 if(!packOpen())return;
 if(moving){dragPreview(e.clientX,e.clientY);return}
 let item=readTile(e.target)?.it||null;
 if(item!==hovered){hovered=item;inspectItem(item||selected)}
});
document.addEventListener('pointerup',e=>{
 if(!moving||e.pointerId!==moving.pointer||e.button!==0)return;
 if(moving.active)dragPreview(e.clientX,e.clientY);
 let m=moving;stopMoving();
 if(!packOpen()||!activeItem(m.z,m.it))return;
 if(!m.active)return selectTile(m.it,m.z);
 if(m.drop)return dropLoot(m.z,m.it);
 if(m.loadAmmo){selected=m.it;return loadSelectedAmmo()}
 if(m.repairWith)return startArmorRepair(m.repairWith,true);
 if(!commitMove(m.plan)){renderLoadout();feedback(m.it.core?'黑匣只能放在战术背包里':'位置不合适，物品已留在原位')}
});
document.addEventListener('pointercancel',stopMoving);
document.addEventListener('contextmenu',e=>{
 if(!packOpen())return;e.preventDefault();
 if(moving)return rotateHeld();
 let tile=readTile(e.target);if(tile)rotateInPlace(tile.z,tile.it)
});
window.addEventListener('blur',stopMoving);
function packKey(k){
 if(!packOpen())return false;
 if(k==='KeyR'){rotateHeld();return true}
 if(moving&&k==='Escape'){stopMoving();renderLoadout();feedback('已取消移动');return true}
 if(moving)return true;
 if(k==='Digit1'||k==='Digit2'){switchGun(k==='Digit2'?1:0);renderLoadout();feedback(fitSummary(p.kit));return true}
 if(!opened&&k==='KeyB'){if(selected?.id==='rounds')loadSelectedAmmo();else{resume();cycleAmmoTier()}return true}
 if(!opened&&k==='KeyV'){startArmorRepair(selected?.gear==='repair'?selected:null,true);return true}
 return false
}
requestAnimationFrame(()=>warmSearchUI());
