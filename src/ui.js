const $=id=>document.getElementById(id),T=THREE,V=T.Vector3,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k,fmt=x=>Math.floor(x).toLocaleString('en-US'),rad=Math.PI/180,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
T.ColorManagement.legacyMode=false;
const icons={
coin:'M12 2 21 7v10l-9 5-9-5V7z M15 9H9v6h6',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.2',
gear:'M10 2h4l.7 2.6 2 .9 2.4-1.1 2.2 3.5-1.7 2.1v4l1.7 2.1-2.2 3.5-2.4-1.1-2 .9L14 22h-4l-.7-2.6-2-.9-2.4 1.1-2.2-3.5L4.4 14v-4L2.7 7.9l2.2-3.5 2.4 1.1 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
pin:'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
expand:'M14 4h6v6m-7 1 7-7M4 14v6h6m-6 0 7-7',
target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
go:'M5 5l7 7-7 7m8-14 7 7-7 7'};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='go'?2.8:1.8)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
for(let j=0;j<40;j++)$('embers').innerHTML+='<i style="bottom:'+Math.random()*14+'%;right:'+Math.random()*55+'%;animation-duration:'+(4+Math.random()*8)+'s;animation-delay:-'+Math.random()*10+'s"></i>';
const guns=[
{name:'AR-17',type:'突击步枪',cost:0,dmg:34,rpm:680,cap:30,zoom:52,kick:.012,load:1.8,armor:45,heal:2},
{name:'VX-9',type:'冲锋枪',cost:1600,dmg:27,rpm:970,cap:40,zoom:59,kick:.007,load:1.48,armor:75,heal:3},
{name:'LR-62',type:'精确射手步枪',cost:2800,dmg:88,rpm:270,cap:16,zoom:31,kick:.028,load:2.15,armor:95,heal:3},
{name:'P-12',type:'手枪',dmg:28,rpm:375,cap:15,zoom:62,kick:.019,load:1.25},
{name:'SG-12',type:'战术霰弹枪',cost:2200,dmg:16,pellets:8,rpm:210,cap:8,zoom:55,kick:.032,load:2.05,armor:95,heal:3},
{name:'MG-24',type:'轻机枪',cost:3400,dmg:39,rpm:760,cap:65,zoom:48,kick:.014,load:2.85,armor:100,heal:3}];
function rifle(n){
if(n===4)return '<svg viewBox="0 0 270 82" fill="#adbdc3" stroke="#172329" stroke-width="1.4"><path d="M8 27h48v13H36L14 58H6z M48 30h26v7H48z M68 22h76v22H94l-7 25-15-1 8-24-12-2z M142 23h88v9h-88z M142 33h80v8h-80z M230 24h18v7h-18z M70 18h148v4H70z"/><path fill="#5d727c" d="M74 26h62v10H74z M150 34h56v6h-56z"/><path fill="#e5563d" d="M84 28h5v8h-5zm8 0h5v8h-5zm8 0h5v8h-5zm8 0h5v8h-5zm8 0h5v8h-5z"/><path fill="#ffd27d" d="M84 34h5v2h-5zm8 0h5v2h-5zm8 0h5v2h-5zm8 0h5v2h-5zm8 0h5v2h-5z"/></svg>';
if(n===5)return '<svg viewBox="0 0 270 82" fill="#adbdc3" stroke="#172329" stroke-width="1.4"><path d="M6 25h46v16H35L15 56H6z M48 28h20v10H48z M64 19h84v27H96l-7 24-15-1 8-23-18-2z M148 22h78v16h-78z M226 26h28v7h-28z M72 14h68v5H72z"/><rect x="104" y="45" width="36" height="27" rx="3" fill="#4f6359"/><path fill="#eab85c" d="M110 38h4v8h-4zm6 0h4v8h-4zm6 0h4v8h-4zm6 0h4v8h-4zm6 0h4v8h-4z"/><path stroke="#3c4d54" stroke-width="2" d="M156 26h62M156 32h62M196 38l-14 22m18-22 10 22"/><path fill="#f2874c" d="M74 22h24v4H74z"/></svg>';
let idx=n>=0&&n<3?n:0,end=[224,195,247][idx],m=[25,31,20][idx];
return '<svg viewBox="0 0 270 82" fill="#adbdc3" stroke="#172329" stroke-width="1.4"><path d="M6 25h47v14H35L12 58H5z M41 29h35v8H41z M65 22h76v25H95l-6 25-15-1 8-24-15-3z M89 46h24v11H92z M110 43h'+m+'l8 30-22 5z M130 25h'+(end-156)+'v17H130z M'+(end-26)+' 31h30v6h-30z M'+end+' 28h18v11h-18z M64 18H'+(end-28)+'v6H64z M'+(end-42)+' 17v-7h6v9z"/><path fill="#61757e" d="M11 32h21L11 49z M70 27h61v10H70z M94 47h12v6H94z M137 30h'+(end-170)+'v6H137z"/><path d="'+(idx===2?'M67 3h20v3h44V2h19v13h-20v-3H87v3H67z M93 11h7v9h-7z M115 11h7v9h-7z':'M87 19v-5h7V5h21v10h4v4z')+'"/><path stroke="#475961" d="M7 26v30m110-8 8 25m0-25 7 23'+Array.from({length:Math.floor((end-173)/7)},(_,i)=>'M'+(143+i*7)+' 23v18').join('')+'"/><path fill="#f2874c" d="M69 39h14v4H69z M103 29h21v4h-21z"/></svg>'}
const taskDefs=[
{id:0,num:'01',name:'黑匣回收',base:9000,tag:'核心回收',short:'从中控区带出加密黑匣',desc:'潜入主控核心打开橙色保险箱，带出加密黑匣并撤离。拾取黑匣会惊动两名精锐增援。'},
{id:1,num:'02',name:'信标架设',base:11500,tag:'电子侦察',short:'激活 2 处战区中继信标',desc:'前往战区两处通讯中继终端按 F 完成信号上传（每处 2 秒），并活着撤离。'},
{id:2,num:'03',name:'斩首行动',base:13500,tag:'高危猎杀',short:'击倒战区重装指挥官',desc:'定位并消灭由精锐护卫的重装首领，搜刮其战利品并成功撤离。'},
{id:3,num:'04',name:'样本搜集',base:10500,tag:'高值搜刮',short:'单局带出高估价物资',desc:'单局成功撤离时，本局新搜获的物资总估价达到 ⓒ 12,000（封锁行动 ⓒ 22,000）。'},
{id:4,num:'05',name:'爆破清剿',base:14500,tag:'特种破坏',short:'引爆军火点并击倒 4 名守卫',desc:'在敌方军火囤积点按 F 安放脉冲炸药将其摧毁，并在本局至少击倒 4 名守卫后撤离。'},
{id:5,num:'06',name:'极速突围',base:12500,tag:'限时突袭',short:'3分30秒内携战利品撤离',desc:'在开局 03:30 内击倒至少 2 名敌人并携带至少 3 件物资完成闪电撤离。'}
];
const fallbackMapMeta=[
{num:'01',name:'雾港码头',en:'FOGHAVEN',time:'08:00',summary:'晨雾笼罩的深水集装箱港区，东西双仓库拱卫中央主控站。',hazard:'集装箱巷战 · 视野均衡',exits:[{name:'西岸栈桥'},{name:'东侧闸口'}],accent:'#ff8a47',cardBg:'#172b35'},
{num:'02',name:'潮汐炼厂',en:'TIDAL REFINERY',time:'18:40',summary:'黄昏逆光下的沿海石化裂解厂，分馏高塔、空中管廊与球罐群交错。',hazard:'黄昏暮色 · 管廊立体掩体',exits:[{name:'北侧管廊闸口'},{name:'西岸卸油台'}],accent:'#ffa24b',cardBg:'#2a1d19'},
{num:'03',name:'断桥货运站',en:'BROKEN RAILYARD',time:'22:15',summary:'深夜探照灯切割的铁路编组场，坍塌高架断桥横跨装甲货运列车线。',hazard:'夜间照明 · 车厢狭长通道',exits:[{name:'西侧隧道口'},{name:'东站货运月台'}],accent:'#6ec8ff',cardBg:'#111d2d'},
{num:'04',name:'孤岛雷达站',en:'AEGIS ATOLL',time:'05:50',summary:'破晓海雾中的悬崖军事雷达站，设核心地堡、雷达穹顶与海岸停机坪。',hazard:'开阔射界 · 战壕掩体推进',exits:[{name:'停机坪撤离点'},{name:'南岸快艇点'}],accent:'#65ffcc',cardBg:'#112829'}
];
let save={licenses:[true,false,false,true,false,false],meds:0,operator:0,map:0,task:0,doneTasks:[],loadout:[],chamberPen:null,money:5000,kit:0,difficulty:0,stash:[],wins:0,raids:0,kills:0,best:0,sens:100,motion:75,vol:48,quality:1,history:[],ready:{},mods:[false,false,false]},key='riptide.local.1',mode='home',messageTimer;
try{Object.assign(save,JSON.parse(localStorage.getItem(key)))}catch{}
save.licenses=[true,false,false,true,false,false].map((d,i)=>i===0||i===3?true:Boolean(Array.isArray(save.licenses)&&save.licenses[i]));
if(![0,1,2,4,5].includes(save.kit))save.kit=0;
save.map=Number.isInteger(save.map)&&save.map>=0&&save.map<4?save.map:0;
save.task=Number.isInteger(save.task)&&save.task>=0&&save.task<taskDefs.length?save.task:0;
save.doneTasks=Array.isArray(save.doneTasks)?[...new Set(save.doneTasks.filter(n=>Number.isInteger(n)&&n>=0&&n<taskDefs.length))]:[];
save.loadout=Array.isArray(save.loadout)?save.loadout:[];
const currentTask=(i=save.task||0)=>taskDefs[i]||taskDefs[0];
const bounty=(i=save.task||0)=>Math.round(currentTask(i).base*(save.difficulty?2:1)*(typeof hideoutBountyMult==='function'?hideoutBountyMult():1));
function getMapList(){
return fallbackMapMeta.map((fb,i)=>{
const m=typeof mapDefs!=='undefined'&&mapDefs[i]?mapDefs[i]:fb;
const sub=m.en&&m.time&&!String(m.en).includes(m.time)?m.en+'  /  '+m.time:(m.code&&String(m.code).length>3?m.code:fb.en+'  /  '+fb.time);
return {i,num:m.num||fb.num,name:m.name||fb.name,sub,time:m.time||fb.time,summary:m.summary||fb.summary,hazard:m.hazard||fb.hazard,exits:(m.exits||fb.exits).map(e=>e.name).join(' · '),accent:m.theme?.accent||fb.accent,cardBg:m.theme?.cardBg||fb.cardBg}
})}
function mapBannerSvg(i){
const paths=[
'<path d="M0 74h320v18H0z" fill="#0b1820"/><path d="M24 44h52v30H24zm62 10h48v20H86zm132-6h66v26h-66z" fill="#35505e"/><path d="M154 16h8v58h-8zm-26 8h72v5h-72zm58 5v24" stroke="#8fb1bf" stroke-width="2.4" fill="none"/>',
'<path d="M0 74h320v18H0z" fill="#170f0d"/><circle cx="76" cy="54" r="20" fill="#593c31"/><circle cx="122" cy="57" r="17" fill="#4a3129"/><path d="M178 16h18v58h-18zm32 10h16v48h-16zm26-14h14v62h-14z" fill="#6d4838"/><path d="M166 34h92" stroke="#ffb067" stroke-width="2.5"/>',
'<path d="M0 74h320v18H0z" fill="#09111b"/><path d="M0 30l136 12v10L0 40zm184 16l136-14v10l-136 14z" fill="#374b61"/><path d="M98 40h16v34H98zm106 2h16v32h-16z" fill="#253445"/><path d="M36 56h72v16H36zm132 0h78v16h-78z" fill="#4b647d"/><path d="M156 12v62m-12-60h24" stroke="#8bd3ff" stroke-width="2"/>',
'<path d="M0 74h320v18H0z" fill="#091c1e"/><path d="M14 74l34-28h196l38 28z" fill="#234347"/><circle cx="96" cy="40" r="18" fill="#9ec5c8"/><path d="M80 46h32v14H80zm68-6h56v22h-56z" fill="#395d62"/><path d="M176 14v26m-18-18a22 22 0 0 0 36 0" stroke="#79ffe0" stroke-width="2.4" fill="none"/>'
];
return '<svg viewBox="0 0 320 90" preserveAspectRatio="none" aria-hidden="true">'+paths[i]+'</svg>'}
function persist(){try{localStorage.setItem(key,JSON.stringify(save))}catch{$('status').textContent='本局临时存档'}}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('toast').hidden=true,2400)}
const fee=i=>save.licenses[i]?0:guns[i].cost;
function homeUI(){
save.licenses=[true,false,false,true,false,false].map((d,i)=>i===0||i===3?true:Boolean(Array.isArray(save.licenses)&&save.licenses[i]));
if(![0,1,2,4,5].includes(save.kit))save.kit=0;
save.map=Number.isInteger(save.map)&&save.map>=0&&save.map<4?save.map:0;
save.task=Number.isInteger(save.task)&&save.task>=0&&save.task<taskDefs.length?save.task:0;
if(typeof syncMapMeta==='function')syncMapMeta(save.map);
const m=getMapList()[save.map],t=currentTask(),done=save.doneTasks.includes(t.id);
if($('mapTag'))$('mapTag').textContent='部署区域  '+m.num+' / 04';
if($('mapTitle'))$('mapTitle').textContent=m.name;
if($('mapCode'))$('mapCode').textContent=m.sub;
if(typeof art==='function')art();
chapterHome();$('credits').textContent=fmt(save.money);$('weapon').innerHTML=rifle(save.kit);
let g=guns[save.kit];$('gunName').textContent=g.name+'  ·  '+fitLabel(save.kit);$('cost').textContent=fee(save.kit)?'ⓒ '+fmt(g.cost)+'/局':save.kit?'永久配发':'免费配发';
if($('gunMods'))$('gunMods').innerHTML=gradeTag(chosenVest().r,'甲')+'　'+gradeTag(prepared('ammo').r,'弹')+'　'+fitSummary(save.kit);
if($('taskCount'))$('taskCount').textContent=t.num+' / 06'+(done?' · ✓':'')+' ❯';
if($('taskTitle'))$('taskTitle').textContent=t.name;
if($('taskShort'))$('taskShort').textContent=(done?'✓ 已达成 · ':'')+t.short;
$('bounty').innerHTML=icon('coin')+' +'+fmt(bounty());
$('easy').className=save.difficulty?'':'sel';$('hard').className=save.difficulty?'sel':'';
}
function mapsDialog(){
if(mode!=='home')return;
const list=getMapList();
const cards='<div class="mapGrid">'+list.map((m,i)=>'<button type="button" data-map="'+i+'" style="--accent:'+m.accent+';--cardBg:'+m.cardBg+'" class="mapOption '+(i===save.map?'on':'')+'" onclick="selectMap('+i+')"><div class="mapBanner">'+mapBannerSvg(i)+'<span class="zoneTag">ZONE '+m.num+'</span><em class="zoneTime">'+m.time+'</em></div><div class="mapBody"><div class="mapHead"><b>'+m.name+'</b><small>'+m.sub+'</small></div><p>'+m.summary+'</p><div class="mapMeta"><span>撤离点：'+m.exits+'</span><small>'+m.hazard+'</small></div></div><div class="pick">'+(i===save.map?'✓　当前部署战区':'选择此战区部署')+'</div></button>').join('')+'</div>';
dialog('选择部署战区','DEPLOYMENT ZONES　 /　 04',cards,'<span class="skillInfo">各战区均设机密钥匙房、独立守卫布防与双撤离点</span>'+btn('战术平面图','brief()')+btn('行动委托','tasksDialog()')+btn('联络人任务链','tradersDialog()')+btn('返回大厅','dismiss()','primary'))}
function selectMap(i){
const list=getMapList();
if(!list[i]||mode!=='home')return;
save.map=i;persist();homeUI();mapsDialog();
if(typeof audioOn==='function'){audioOn();sound(520,.14,.12,'sine',820)}
toast('已切换部署战区　·　'+list[i].name)}
function tasksDialog(){
if(mode!=='home')return;
const cards='<div class="taskGrid">'+taskDefs.map((t,i)=>{
const done=save.doneTasks.includes(t.id),on=i===save.task;
return '<button type="button" data-task="'+i+'" class="taskCard '+(on?'on':'')+(done?' doneTask':'')+'" onclick="selectTask('+i+')"><div class="taskCardHead"><span class="taskNum">'+t.num+'　/　'+t.tag+'</span>'+(done?'<em class="taskDoneBadge">✓ 已达成</em>':'<em class="taskOpenBadge">可选悬赏</em>')+'</div><div class="taskCardTitle"><b>'+t.name+'</b><span class="taskPay">ⓒ +'+fmt(bounty(i))+(save.difficulty?' <small>×2</small>':'')+'</span></div><p>'+storyJobs[i]+t.desc+'</p><div class="pick">'+(on?'✓　当前出战委托':'接取此项委托')+'</div></button>'
}).join('')+'</div>';
dialog('行动委托','CONTRACTS　 /　 06　 ·　 已达成 '+save.doneTasks.length+' / 6',cards,'<span class="skillInfo">'+(save.difficulty?'封锁行动已生效：全部委托赏金 ×2':'开启「封锁行动」可使全部委托赏金翻倍（×2）')+'</span>'+btn('联络人任务链','tradersDialog()')+btn('选择战区','mapsDialog()')+btn('返回大厅','dismiss()','primary'))}
function selectTask(i){
if(!taskDefs[i]||mode!=='home')return;
save.task=i;persist();homeUI();tasksDialog();
if(typeof audioOn==='function'){audioOn();sound(610,.14,.12,'sine',930)}
toast('已接取委托　·　'+taskDefs[i].name+'（赏金 ⓒ +'+fmt(bounty(i))+'）')}
function level(n){save.difficulty=n;persist();homeUI();toast(n?'封锁行动 · 精锐增援，物资价值 ×1.8，委托赏金 ×2':'常规行动 · 标准守卫，物资价值 ×1')}
function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>toast('请使用 F11 切换全屏'))}
const btn=(s,f,c='secondary')=>'<button class="'+c+'" onclick="'+f+'">'+s+'</button>',stats=arr=>'<div class="stats">'+arr.map(([a,b])=>'<div class="stat"><small>'+a+'</small><b>'+b+'</b></div>').join('')+'</div>';
function dialog(title,caption,html,actions='',closable=true){
$('modal').hidden=false;$('modal').innerHTML='<div class="dialog">'+(closable?btn('×','dismiss()','close'):'')+'<div class="eyebrow"><span class="bars"></span>'+caption+'</div><h2>'+title+'</h2>'+html+(actions?'<div class="actions">'+actions+'</div>':'')+'</div>'}
function dismiss(){if(mode==='end')return;if(mode==='home')$('modal').hidden=true;else resume()}
const capacity=()=>save.mods[2]?30:20;
function loadoutTrayMarkup(){
const lo=typeof ensureLoadout==='function'?ensureLoadout():(save.loadout=Array.isArray(save.loadout)?save.loadout:[]);
const used=typeof usedLoadoutCells==='function'?usedLoadoutCells():usedCells(lo);
const vest=chosenVest(),vCap=armorCap(vest),damagedVest=vest&&vest.dur<vCap;
const damagedStash=save.stash.findIndex(g=>g?.gear==='body'&&g.dur<armorCap(g));
const repairBtn=damagedVest?btn(`修补护甲 (${Math.ceil(vest.dur)}/${vCap})`,'armoryRepairVest(-1)','secondary repairQuick'):damagedStash>=0?btn('修补仓库护甲',`armoryRepairVest(${damagedStash})`,'secondary repairQuick'):'';
const grid=lo.length?'<div class="itemGrid loadoutTray">'+lo.map((it,idx)=>itemCard(it,'unloadToStash('+idx+')','移回仓库')).join('')+'</div>':'<p class="trayEmpty">暂未携带占格弹药、门禁卡或维修包（默认配发 1 级普通弹备弹；按发购买的弹药、钥匙卡与修甲包将在此占格入局）。</p>';
return `<div class="trayHead"><h3>下局背包物资　<span>${used} / ${capacity()} 格</span></h3><div class="trayActions">${repairBtn}${btn('门禁钥匙',"supply('key',"+(save.map+1)+")")}${btn('补充弹药 / 修甲包',"supply('ammo')")}</div></div>${grid}`}
function unloadToStash(idx){
if(mode!=='home')return;
if(typeof moveLoadoutToStash==='function')moveLoadoutToStash(idx);
else{const [it]=save.loadout.splice(idx,1);if(it)save.stash.push(it)}
persist();homeUI();armory();toast('已移回仓库')}
function packFromStash(idx){
if(mode!=='home')return;
const it=save.stash[idx];if(!it)return;
const used=typeof usedLoadoutCells==='function'?usedLoadoutCells():usedCells(save.loadout||[]);
const canMerge=it.id==='rounds'&&(save.loadout||[]).some(o=>o?.id==='rounds'&&o.r===it.r&&o.count<(typeof MAX_AMMO_STACK!=='undefined'?MAX_AMMO_STACK:60));
if(!canMerge&&used+area(it)>capacity())return toast('出战背包空间不足');
if(it.id==='rounds')save.chamberPen=it.r;
if(typeof moveStashToLoadout==='function')moveStashToLoadout(idx);
else{save.stash.splice(idx,1);save.loadout.push(it)}
persist();homeUI();if(typeof audioOn==='function'){audioOn();mechanical(.65)}armory();toast('已装入出战背包 · '+it.name)}
function armoryRepairVest(stashIdx=-1,backToIdx=-1){
if(mode!=='home')return;
const target=stashIdx<0?chosenVest():save.stash[stashIdx];
if(!target||target.dur>=armorCap(target))return toast('护甲耐久已满');
if(typeof repairStashArmor!=='function')return;
const res=repairStashArmor(target);
if(!res?.ok){supply('repair',2);return toast(res?.msg||'暂无可用护甲维修包，可在商店选购')}
persist();homeUI();if(typeof audioOn==='function'){audioOn();ding()}
if(backToIdx>=0&&save.stash[backToIdx]?.gear==='repair')inspectStashSupply(backToIdx);else armory();
toast(res.msg||`护甲已修补 +${Math.ceil(res.gain)}`)}
function inspectStashSupply(i){
const it=save.stash[i];if(!it)return;
const isRepair=it.gear==='repair',isKey=it.gear==='key'||it.id==='key',vest=chosenVest(),canFix=isRepair&&vest&&vest.dur<armorCap(vest);
const maxStack=typeof MAX_AMMO_STACK!=='undefined'?MAX_AMMO_STACK:60;
const copy=isKey?`${gearText(it)}　·　占 ${sizes(it).join(' × ')} 格（可放入 2×2 保险箱）。带入对应战区后靠近机密钥匙房按 F 即可刷卡解锁金红物资室。`:isRepair?`${gearText(it)}　·　占 ${sizes(it).join(' × ')} 格。带入战局后可按 V 修补受损护甲，也可直接在此修补当前护甲。`:`${gearText(it)}　·　占 ${sizes(it).join(' × ')} 格（单格上限 ${maxStack} 发）。带入战局后可按 B 切换不同等级子弹。`;
dialog(it.name,'SUPPLY',items([it],false,true)+`<p>${copy}</p>`,btn('返回','armory()')+btn('出售　ⓒ '+fmt(it.v),'sell('+i+')')+(canFix?btn(`修补当前护甲 (${Math.ceil(vest.dur)}/${armorCap(vest)})`,`armoryRepairVest(-1,${i})`):'')+btn('带入出战背包','packFromStash('+i+')','primary'))}
function armory(){
const armoryGuns=[0,1,2,4,5],bonusMed=typeof hideoutBonusHeals==='function'?hideoutBonusHeals():0;
dialog('出战套装','LOADOUT &nbsp; / &nbsp; ⓒ '+fmt(save.money),'<div class="cards armoryCards">'+armoryGuns.map(i=>{const g=guns[i],vestTier=[1,2,3,1,3,4][i]||3,dmgTxt=g.pellets?g.dmg+'×'+g.pellets:g.dmg;return '<button class="option '+(i===save.kit?'selected':'')+'" onclick="equip('+i+')">'+rifle(i)+'<b>'+g.name+' · '+g.type+'</b><p>伤害 '+dmgTxt+'　弹匣 '+tune(i).cap+'<br>射速 '+g.rpm+' / 分<br>配发 '+vestTier+'级甲 · '+g.armor+'　医疗包 ×'+(g.heal+save.meds+bonusMed)+'</p><div class="armoryFit'+(save.fits[i]?.some(Boolean)?'':' stockFit')+'"><span>'+fitLabel(i)+'</span><small>'+fitSummary(i)+'</small></div><h3>'+(fee(i)?'ⓒ '+fmt(g.cost)+' / 局':i?'永久配发':'免费配发')+'</h3>'+(i===save.kit?'✓ 已装备 · '+fitLabel(i)+'':'选择套装')+'</button>'}).join('')+'</div>'+'<div class="audition">'+guns.map((g,i)=>btn('试听 '+g.name,'audioOn();gunshot(1,0,'+i+')')).join('')+btn('护甲与弹药','supply()')+'</div>'+prepLine()+preflight()+loadoutTrayMarkup()+'<h3>仓库　'+save.stash.length+' 件</h3>'+items(save.stash,true)+'<p>点击仓库防具可穿戴出战，点击弹药、门禁卡或维修包可装入出战背包（局内按 B 切弹、按 V 修甲、靠近机密钥匙房按 F 刷卡）。每局另配手枪和两枚手雷。</p>',(typeof hideoutDialog==='function'?btn('特勤基地','hideoutDialog()'):'')+btn('联络人','tradersDialog()')+btn('交易市场','market()')+btn('物资图鉴','showcase(false)')+(save.stash.length?btn('搜索仓库','showcase(true)'):'')+btn('改枪台','bench()')+(save.stash.length?btn('全部出售　ⓒ '+fmt(value(save.stash)),'sell(-1)'):'')+btn('完成','dismiss()','primary'))}
function equip(i){if(!guns[i]||i===3)return;if(save.money<fee(i))return toast('余额不足，可出售仓库物资或完成军械官任务解锁配发权');save.kit=i;persist();homeUI();armory()}
const value=a=>a.reduce((v,b)=>v+b.v,0);
function sell(i){let sum=value(i<0?save.stash.splice(0):save.stash.splice(i,1));save.money+=sum;persist();homeUI();armory();toast('出售成功　+ '+fmt(sum))}
function archive(){
const tDone=typeof ensureTraders==='function'?ensureTraders().stage.reduce((a,b)=>a+b,0):0;
dialog('行动档案','SERVICE RECORD',stats([['行动次数',save.raids],['成功撤离',save.wins],['累计击倒',save.kills],['最高带出',fmt(save.best)],['达成委托',save.doneTasks.length+' / 6'],['联络人进度',tDone+' / 9']])+'<h3>近期记录</h3>'+(save.history.map(x=>'<div class="line"><b class="'+(x.win?'mint':'hot')+'">'+(x.win?'成功撤离':'行动失败')+'</b> '+x.gun+'　'+x.time+'　击倒 '+x.kills+'　ⓒ '+fmt(x.loot)+'</div>').join('')||'<p>完成首次行动后会在这里留下记录。</p>'),(typeof trophyDialog==='function'?btn('大红收藏馆','trophyDialog()'):'')+(typeof hideoutDialog==='function'?btn('特勤基地','hideoutDialog()'):'')+btn('联络人任务链','tradersDialog()')+btn('返回大厅','dismiss()','primary'))}
function settings(){
dialog('系统设置','SETTINGS',[['鼠标灵敏度','sens',15,220],['音效音量','vol',0,100],['镜头晃动','motion',0,100]].map(([s,k,min,max])=>`<label class="opt">${s} <input type="range" min="${min}" max="${max}" value="${save[k]}" oninput="save.${k}=+this.value;this.nextElementSibling.textContent=this.value+'%';persist();if(master)master.gain.value=save.vol*.008"><span>${save[k]}%</span></label>`).join('')+'<div class="opt">画质　<span>流畅模式降低分辨率，关闭动态阴影和路面积水反射</span>'+btn(save.quality?'画质优先':'流畅模式','quality()')+'</div>',btn('操作指南','help()')+btn('完成','dismiss()','primary'))}
function quality(){save.quality=1-save.quality;persist();if(renderer)resize();settings()}
function help(){
dialog('行动指南','FIELD MANUAL','<p>在大厅可进入「特勤基地」升级五大基地设施、使用搜刮材料合成 5 级赤潮弹/门禁卡/除颤仪、插入工业显卡运行算力矿场并扩容 3×2 伽马保险箱；在「行动档案 → 大红收藏馆」或「改枪台」可解锁 6 款武器涂装与 12 枚荣誉勋章。局内新增 Z/E 探头侧倾、3/K 战术快刀暗杀、4 切换破片雷/封烟弹/闪光弹、J 战术绿激光与高倍镜 Shift 屏息稳镜，以及运输机伞降皇家空投、赤潮悬赏电台与极速闪撤点。</p><p>点击大厅主线可追踪 071 号列车。按 M 点击彩色设施标记入口，2F 表示有楼梯。抽屉和柜子按 F 搜索，散件按 F 直接装包。室内有两处普通物资，按 F 操作终端还能打开 03 号柜。侧门旁的开关可升降正面防护窗。</p><div class="guide">'+['移动|W A S D','射击 / 瞄准|左键 / 右键','探头侧倾|Z / E','冲刺 / 战术冲刺|Shift / 双击Shift 或 X','高倍镜屏息稳镜|开镜按住 Shift','蹲伏 / 滑铲|C / 冲刺中按 C','跳跃 / 翻越低掩体|空格','战术快刀 / 背刺暗杀|3 / K','切换投掷物（雷/烟/闪）|4','投掷当前战术物|G','战术绿激光 / 战术照明|J / L','武器检视|I','开箱 / 卷帘门 / 刷卡 / 悬赏台|F','标记 / 再按取消|鼠标中键','拾取已发现 / 快速搜取|点按 / 长按空格','换弹 / 切换子弹等级|R / B','主武器 / 手枪|1 / 2','医疗包 / 护甲维修包|H / V','干员技能|Q','战术地图 / 背包|M / Tab','暂停 / 跳过撤离演出|Esc / P / 空格','切换全屏|F11'].map(x=>'<div class="line">'+x.split('|')[0]+'<kbd>'+x.split('|')[1]+'</kbd></div>').join('')+'</div>',btn('明白','dismiss()','primary'))}
