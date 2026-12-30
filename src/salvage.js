// Inventory records keep the first release's name, v and r fields.
const tiers=[null,['白','普通','#e2ebef'],['蓝','稀有','#65bcff'],['紫','史诗','#cc96ff'],['金','传说','#ffcb60'],['红','绝密','#ff626a']];
const catalog=[
['工业胶带',460,1,'tape'],['铜线圈',560,1,'coil'],['精密轴承',880,1,'bearing'],['机械扳手',740,1,'wrench'],
['军用电池',1280,2,'battery'],['战术电台',1850,2,'radio'],['光纤模块',2300,2,'optic'],['防水相机',2680,2,'camera'],
['热成像镜',4300,3,'scope'],['卫星终端',5900,3,'tablet'],['医疗注射器',3800,3,'vial'],['工业显卡',6800,3,'gpu'],
['实验芯片',8500,4,'chip'],['金质航海表',12600,4,'watch'],['铸金条',16800,4,'bar'],['鎏金罗盘',19600,4,'compass'],
['赤潮晶核',58800,5,'ruby'],['深海皇冠',96600,5,'crown'],['龙脊密钥',128000,5,'key'],['孤岛原型机',168000,5,'server']
].map(([name,v,r,id])=>({name,v,r,id}));
const artPaths={
tape:'<path fill="#566875" d="M19 29v15a25 14 0 0 0 50 0V29"/><ellipse cx="44" cy="29" rx="25" ry="15" fill="#92a1aa"/><ellipse cx="44" cy="29" rx="14" ry="8" fill="#2b353e" stroke="#e5d3ad" stroke-width="5"/><path fill="#768895" d="M52 43 84 32 80 47 51 57Z"/>',
coil:'<path fill="#4d575d" d="M24 13h47v43H24z"/><path fill="#c4cdd0" d="M18 10h59v7H18zm0 41h59v7H18z"/>'+Array.from({length:8},(_,i)=>'<path stroke="'+(i%2?'#ffc188':'#c37444')+'" stroke-width="4" d="M24 '+(19+i*4)+'h47"/>').join('')+'<path stroke="#ffbc79" d="M61 45q24-2 22 14"/>',
bearing:'<circle cx="48" cy="34" r="28" fill="#49525c" stroke="#c2d0dc" stroke-width="6"/><circle cx="48" cy="34" r="14" fill="#111e29" stroke="#92a4b7" stroke-width="5"/>'+Array.from({length:10},(_,i)=>'<circle transform="rotate('+36*i+' 48 34)" cx="48" cy="13" r="4" fill="#e6eeee"/>').join(''),
wrench:'<path fill="#aabcbe" d="M25 46 57 22Q57 4 74 6L64 17l9 8 11-9Q84 34 64 32L33 56Q14 74 12 52Q13 43 25 46Z"/><circle cx="23" cy="55" r="4" fill="#222b31"/><path stroke="#66747a" stroke-width="4" d="M31 47 58 26"/>',
battery:'<path fill="#49584c" d="M20 23h55v34H20z"/><path fill="#93a18d" d="M20 23 30 15h53l-8 8z"/><path fill="#36423e" d="M75 23 83 15v34l-8 8z"/><path fill="#bdc9c8" d="M27 12h10v8H27zm36 0h10v8H63z"/><path fill="#f8c86c" d="M47 26 37 43h9l-2 11 13-17h-9l6-11z"/>',
radio:'<path fill="#18252d" stroke="#80949c" d="M28 20h40v42H28zm5-17h5v17h-5zm21 10h9v7h-9z"/><path fill="#81ccae" d="M34 26h28v10H34z"/><path stroke="#9daeb1" stroke-width="3" d="M36 43h24M36 49h24M36 55h24"/><circle cx="61" cy="16" r="3" fill="#ff7338"/>',
optic:'<path fill="#a9b8c2" d="M12 29 71 16l15 17-57 19z"/><path fill="#536878" d="M29 52 86 33v10L29 61z"/><path fill="#6ba1df" d="M12 29 29 52v9L12 39z"/><path fill="#293a54" d="M20 28 65 18 76 31 33 44Z"/><path stroke="#9bc7e3" d="m35 30 23-6m-19 12 23-7"/>',
camera:'<path fill="#394a52" stroke="#82959b" d="M12 20h71v39H12zm21 0 5-10h23l6 10z"/><circle cx="50" cy="39" r="19" fill="#1c242c" stroke="#a6b6ba" stroke-width="4"/><circle cx="50" cy="39" r="12" fill="#286a87"/><circle cx="46" cy="35" r="5" fill="#b5efff"/><path fill="#e0c68f" d="M17 26h11v6H17z"/>',
scope:'<path fill="#4d5d58" d="M16 18h24l10 9h21v-5h12v26H71v-5H50l-10 8H16z"/><ellipse cx="19" cy="35" rx="10" ry="17" fill="#17516a" stroke="#829595" stroke-width="4"/><path fill="#a1e2f6" d="M14 37q1-17 9-10z"/><path fill="#252f31" d="M52 17h12v35H52zm-16 1h5v33h-5z"/>',
tablet:'<rect x="13" y="10" width="70" height="49" rx="6" fill="#607079"/><path fill="#132c3c" d="M20 17h56v34H20z"/><path stroke="#56d6d6" fill="none" d="M21 39h10l8-16 7 22 7-14 3 8h18M23 21h6"/><circle cx="48" cy="55" r="2" fill="white"/>',
vial:'<g transform="rotate(-30 48 34)"><path fill="#d6e1e4" d="M10 31h18v6H10zm48-6h13v16H58zM7 23h5v22H7z"/><path fill="#79dedb" d="M24 25h37v18H24z"/><path stroke="#c8ebf8" d="M71 34h22M27 29h30"/><path d="M34 43v-6m8 6v-6m8 6v-6"/><path fill="#57576a" d="M20 19h6v30h-6z"/></g>',
gpu:'<path fill="#383f42" stroke="#939da2" d="M8 14h81v40H8z"/><path fill="#e5ae5d" d="M20 54h44v6H20z"/>'+[28,68].map(x=>'<circle cx="'+x+'" cy="34" r="16" fill="#17222d" stroke="#717f84"/>'+Array.from({length:7},(_,i)=>'<path transform="rotate('+i*51.4+' '+x+' 34)" fill="#80949c" d="M'+x+' 34q-10-9 2-14l4 6Z"/>').join('')+'<circle cx="'+x+'" cy="34" r="5" fill="#334650"/>').join(''),
chip:'<path fill="#2a6759" stroke="#f9cd68" stroke-width="4" stroke-dasharray="3 3" d="M22 8h52v52H22z"/><rect x="29" y="14" width="38" height="40" rx="5" fill="#94a4a8"/><path fill="#2d4459" d="M34 20h28v28H34z"/><path stroke="#f7d586" d="M39 25h18m-18 5h11m-11 5h16"/>',
watch:'<path fill="#ac742f" stroke="#eec777" d="M34 2h28v64H34z"/><circle cx="48" cy="34" r="23" stroke="#ffda84" stroke-width="6" fill="#173241"/><path stroke="#ffe7a6" stroke-width="3" d="M48 17v4m0 26v4M31 34h4m26 0h4M38 24l10 10 12-8"/>',
bar:'<path fill="#ffdc7b" d="M10 39 63 14l24 13-51 27z"/><path fill="#bf832b" d="M36 54 87 27l3 10-54 27Z"/><path fill="#e6aa38" d="M10 39 36 54v10L5 48Z"/><path stroke="#b07d23" stroke-width="3" d="m34 35 26-13m-18 17 23-12"/>',
compass:'<circle cx="48" cy="34" r="28" fill="#624529" stroke="#fed881" stroke-width="4"/><circle cx="48" cy="34" r="22" fill="#faf0c0"/><path fill="#825b34" d="m48 13 5 16 16 5-16 5-5 16-5-16-16-5 16-5Z"/><path fill="#d23a32" d="m32 49 13-19 19-11-12 19Z"/>',
ruby:'<path fill="#d73159" d="M9 25 26 9h44l17 16-39 38z"/><path fill="#ff7991" d="M9 25 26 9l9 16L48 9l13 16 9-16 17 16z"/><path fill="#9e153c" d="M35 25h26L48 63z"/><path stroke="#ffcdcc" fill="none" d="M9 25h78M26 9l9 16 13 38 13-38 9-16"/>',
crown:'<path fill="#d69f40" stroke="#ffda7c" d="M14 17 34 36 48 7l14 29 20-19-8 38H22z"/><path fill="#ffdc78" d="M20 47h56v12H20z"/><path fill="#fc3659" d="m48 21 9 13-9 12-9-12z"/><circle cx="28" cy="39" r="4" fill="#cf3544"/><circle cx="68" cy="39" r="4" fill="#cf3544"/>',
key:'<path fill="#e5b650" stroke="#fff2a9" d="M32 30h56v10H78v10H68V40h-6v7H52v-7H32z"/><path fill="#c68928" stroke="#ffe39c" d="M9 34 22 13h13l13 21-14 21H22z"/><path fill="#ef3652" d="m18 34 10-13 10 13-10 12z"/>',
server:'<path fill="#94a0a6" d="M19 15 40 4h38L61 15Z"/><path fill="#4f535f" d="M61 15 78 4v48L61 63z"/><path fill="#222830" stroke="#798b9b" d="M19 15h42v48H19z"/>'+[20,34,48].map(y=>'<rect x="23" y="'+y+'" width="34" height="9" rx="1" fill="#586475"/><rect x="26" y="'+(y+2)+'" width="16" height="4" fill="#ff4355"/>').join(''),
case:'<path fill="#37454b" stroke="#d7b970" stroke-width="3" d="M12 19h72v38H12zm22 0V9h28v10"/><path stroke="#bca56d" d="M12 36h72M23 19v38m50-38v38"/><rect x="39" y="30" width="18" height="12" fill="#ffae48"/>'
};
function fallbackKeySvg(it){
const col=['#ff944d','#ffb84d','#6ec8ff','#ff5e6c'][it.mapId??0]||'#ffcb60';
return `<svg class="itemArt" viewBox="0 0 96 68" aria-hidden="true"><g transform="rotate(-8 48 34)"><rect x="12" y="12" width="72" height="44" rx="5" fill="#182730" stroke="${col}" stroke-width="2.2"/><path fill="${col}" d="M13 20h70v8H13z"/><rect x="20" y="34" width="14" height="11" rx="2" fill="#ffd678"/><path stroke="#9ec0ce" stroke-width="2" d="M40 37h34M40 44h22"/></g></svg>`}
function itemArt(it){
let id=it.id||catalog.find(m=>m.name===it.name)?.id||'case';
if(id==='rounds')return roundArt(it.r);
if((id==='repairKit'||id==='repairHeavy'||it.gear==='repair')&&typeof repairArt==='function')return repairArt(it);
if(it.gear==='key'||/^keycard\d$/.test(id))return typeof keycardArt==='function'?keycardArt(it):fallbackKeySvg(it);
if(sprites[id])return sprite(id);
return '<svg class="itemArt" viewBox="0 0 96 68" aria-hidden="true"><g stroke="#101b21" stroke-width="1.65" stroke-linejoin="round" transform="rotate(-9 48 34)">'+(artPaths[id]||artPaths.case)+'</g></svg>'}
function itemBadgeText(it){
if(it.id==='rounds'&&it.count)return '×'+it.count+'发';
if(it.gear==='repair'&&it.pts!=null)return Math.ceil(it.pts)+'/'+(it.maxPts||Math.ceil(it.pts));
if(it.gear==='key'&&it.uses!=null)return it.uses+'/'+(it.maxUses||3)+'次';
if(it.gear==='body'&&it.dur!=null&&typeof armorCap==='function')return Math.ceil(it.dur)+'/'+armorCap(it);
return ''}
function itemCard(it,command='',hint='',extra=''){
let tag=command?'button':'div',r=it.core?4:it.r,badge=itemBadgeText(it);
return '<'+tag+' class="slot grade'+r+' '+extra+'" '+(command?'onclick="'+command+'"':'')+' title="'+it.name+' · '+sizes(it).join('×')+' 格 · '+(it.core?'任务物品':tiers[r][1])+(badge?' · '+badge:'')+' '+hint+'"><small>'+(it.core?'委托':tiers[r][0])+' · '+sizes(it).join('×')+'</small>'+(badge?'<u class="slotBadge">'+badge+'</u>':'')+itemArt(it)+'<strong>'+it.name+'</strong><span>'+(it.core?'奖金 +'+fmt(bounty()):'ⓒ '+fmt(it.v))+'</span>'+(hint?'<em>'+hint+'</em>':'')+'</'+tag+'>'}
function grades(){
return tiers.slice(1).map(([s,k],i)=>'<span class="grade'+(i+1)+'">◆ '+s+' · '+k+'</span>').join('')}
function items(arr,store=false,readonly=false){
if(!arr.length)return '<p>暂无物资</p>';
return '<div class="itemGrid depot">'+arr.map((it,i)=>{
 const isPackSupply=it.id==='key'||it.gear==='ammo'||it.gear==='repair'||it.gear==='key';
 const cmd=readonly?'':store?(isPackSupply?'inspectStashSupply('+i+')':it.gear?'chooseGear('+i+')':'sell('+i+')'):'';
 const hint=readonly?'':store?(it.gear==='repair'?'修甲 / 入包':isPackSupply?'入包 / 出售':it.gear?'出战 / 出售':'出售'):'';
 return itemCard(it,cmd,hint)
}).join('')+'</div>'}

function showcase(store=false){
 dialog(store?'仓库物资':'物资图鉴',store?'STORAGE　 /　 ⓒ '+fmt(value(save.stash)):'FIELD INDEX　 /　 常规行动估价',
 '<div class="findBar"><input id="itemQuery" placeholder="搜索物品名称" autocomplete="off" oninput="filterGoods()"><select id="tierFilter" aria-label="物品品质" onchange="filterGoods()"><option value="0">全部品质</option>'+tiers.slice(1).map(([s,k],i)=>'<option value="'+(i+1)+'">'+s+' · '+k+'</option>').join('')+'</select></div><div id="shelf" class="itemGrid depot" data-store="'+Number(store)+'"></div>',
 btn('返回战备库','armory()','primary'));filterGoods()}
function filterGoods(){
let q=$('itemQuery').value.trim(),r=Number($('tierFilter').value),store=$('shelf').dataset.store==='1';
let list=(store?save.stash:fieldItems).map((it,i)=>({it,i})).filter(({it})=>(!r||it.r===r)&&it.name.includes(q)).sort((a,b)=>b.it.v-a.it.v);
$('shelf').innerHTML=list.map(({it,i})=>itemCard(it,store?it.id==='key'||['key','ammo','repair'].includes(it.gear)?'inspectStashSupply('+i+')':it.gear?'chooseGear('+i+')':'sellMatch('+i+')':'zoomItem('+i+')',store?it.gear||it.id==='key'?'整备 / 出售':'出售':'放大查看')).join('')||'<p style="grid-column:1/-1">没有匹配的物品</p>'}
function sellMatch(i){let [it]=save.stash.splice(i,1);if(!it)return;save.money+=it.v;persist();homeUI();filterGoods();document.querySelector('.dialog .eyebrow').innerHTML='STORAGE　 /　 ⓒ '+fmt(value(save.stash));toast('已出售 '+it.name+'　+'+fmt(it.v))}
