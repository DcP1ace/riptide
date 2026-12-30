let moving=null,selected=null,hovered=null;
const packOpen=()=>mode==='search'||mode==='bag';
function feedback(s){if($('hint'))$('hint').textContent=s}
function gearLabel(z){return {ammo:'主武器弹药',head:'头盔',body:'护甲',ears:'耳机',repair:'护甲维修包',key:'门禁卡'}[z]}
function origin(it){return ['pack','safe','box',...equipKeys].find(z=>activeItem(z,it))}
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
 let el=$(id),[w,h]=dims(z);el.style.setProperty('--cols',w);el.style.setProperty('--rows',h);
 el.innerHTML='<div class="lattice"></div>'+listOf(z).map((it,i)=>it?packTile(it,i,z,z!=='box'||i<opened.found):'').join('');if(z==='box')positionScan()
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
function inventory(){openLoadout()}
function openLoadout(){
 selected=hovered=null;
 let search=mode==='search';$('modal').hidden=false;
 $('modal').innerHTML=`<div class="dialog loadout ${search?'isSearch':''}">
 <div class="invHead"><div><div class="eyebrow"><span class="bars"></span> ${search?'FIELD SEARCH':'INVENTORY'}</div><h2>${search?containerName(opened):'战术背包'}</h2></div>
 <div id="danger"></div><button class="secondary" onclick="resume()">返回战斗　<kbd>${search?'F':'Tab'}</kbd></button></div>
 <div class="manifest">
 <div class="kitRail"><div class="rackHead"><b>出战装备</b><small id="armorLabel"></small></div><div id="wearables"></div></div>
 <div class="packRail"><div class="rackHead"><b>背包 <span id="packCount"></span></b><button class="tidy" onclick="organize()">自动整理</button></div>
 <div class="cargoGrid" id="pockets" data-grid="pack"></div>
 <div class="lockTray"><div class="cargoGrid" id="vault" data-grid="safe"></div><div class="lockCopy"><b><i>▣</i> 个人保险箱</b><span id="insured"></span><p>阵亡保留 · 任务物品除外</p></div></div>
 </div>
 <div class="inspectRail">
 ${search?'<div class="rackHead"><b id="scanLabel">搜索中</b><span class="crateReadout"><b id="crateTotal"></b><i id="scanNumber"></i></span></div><div class="meter"><div id="scanProgress"></div></div><div class="cratescroll"><div class="cargoGrid" id="finds" data-grid="box"></div></div>':'<div class="rackHead"><b>物品详情</b><span>INSPECT</span></div><div class="previewItem" id="previewItem"></div>'}
 <div id="facts"></div>
 <div class="slotActions" id="slotActions"></div>
 ${search?'':'<div id="tossZone">拖到此处丢在脚边</div>'}
 </div></div>
 <div class="invFoot"><div class="para"><div class="gradeList">${grades()}</div><p id="hint">拖拽移动 · R / 右键旋转 · ${search?'点击转移 · 长按空格快速搜取':'点击选中物品'}</p></div>
 <div class="total"><small>本局搜获</small><b id="packValue"></b></div>
 ${search?'<button id="takeAll" class="primary" onclick="takeAll()"><span id="pickupLabel">拾取已发现</span> <kbd>SPACE</kbd></button>':'<button class="primary" onclick="resume()">继续行动</button>'}
 </div></div>`;
 renderLoadout()
}
function inspectItem(it){
 if(!$('facts'))return;
 if(!it||!origin(it)){
 if(opened){const last=opened.contents.slice(0,opened.found).filter(Boolean).at(-1);if(last)return inspectItem(last)}
 $('facts').innerHTML='<p>'+(opened?'长按空格快速搜取 · 拖到保险箱可保留':'点击物品查看占地、价值和操作')+'</p>';
 if($('previewItem'))$('previewItem').innerHTML=itemArt({id:'pack'});
 return}
 let [w,h]=sizes(it);
 if($('previewItem'))$('previewItem').innerHTML='<div class="grade'+it.r+'">'+itemArt(it)+'</div>';
 $('facts').innerHTML='<div class="grade'+it.r+'"><strong>'+it.name+'</strong><span>'+w+' × '+h+' 格</span></div><div><span>'+(it.core?'任务物品':tiers[it.r][1])+(it.gear?' · '+gearText(it):'')+'</span><b>'+(it.core?'奖金 ⓒ '+fmt(bounty()):it.issued?'配发':'ⓒ '+fmt(it.v))+'</b></div>'
}
function renderLoadout(){
 if(!packOpen()||!$('pockets'))return;
 if(selected&&!origin(selected))selected=null;hovered=null;
 $('wearables').innerHTML=equipMarkup();
 $('armorLabel').textContent=armorLabel();
 paintCells('pack','pockets');paintCells('safe','vault');
 $('packCount').textContent=usedCells(p.bag)+' / '+capacity();
 $('packValue').textContent='ⓒ '+fmt(haul().found);
 $('insured').textContent=usedCells(p.secure)+' / 4 格　ⓒ '+fmt(value(p.secure));
 if(opened){opened.knownIndex=-1;paintCells('box','finds');searchMeters()}
 else $('danger').textContent='生命 '+Math.ceil(p.hp)+'　/　'+timer(480-elapsed);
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
 $('slotActions').innerHTML=actions.join('')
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
 let [w,h]=sizes(m.it,m.rot),cell=$('pockets').getBoundingClientRect().width/5;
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
