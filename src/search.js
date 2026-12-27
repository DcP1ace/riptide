let opened=null;
const countLeft=b=>b.contents.filter(Boolean).length;
const containerName=b=>b.dropped?'地面物品':b.kind===1?'中控保险箱':b.kind===2?'守卫战利品':b.rich?'高价值物资箱':'港区补给箱';
function dropItem(rich,force=0){
let weights=rich?(save.difficulty?[8,23,35,27,7]:[15,32,33,17,3]):save.difficulty?[28,36,23,11,2]:[47,32,15,5,1];
let n=Math.random()*100,r=1;while(r<5&&n>=weights[r-1]){n-=weights[r-1];r++}
let pool=catalog.filter(it=>it.r===(force||r)),it=pool[Math.floor(Math.random()*pool.length)];
return {...it,v:Math.round(it.v*(save.difficulty?1.8:1))}}
function prepareBox(b){
if(b.contents)return;
let entry=dist(b,start)<4;
let count=b.kind===2?2+Math.floor(Math.random()*2):b.rich?5+Math.floor(Math.random()*3):entry?4:3+Math.floor(Math.random()*3);
b.contents=Array.from({length:count},(_,i)=>dropItem(b.rich||b.kind===1,entry&&i<2?i+1:0));
if(entry||b.kind===2||Math.random()<.4){let idx=entry?2:count-1;b.contents[idx]=entry&&b.kind===0?{...gearDefs[0]}:supplyDrop(b);if(save.difficulty)b.contents[idx].v=Math.round(b.contents[idx].v*1.8)}
if(b.kind===1)b.contents[0]={name:'加密黑匣',r:4,v:0,core:true,id:'case'};
b.durations=b.contents.map(it=>it.core?1.25:[0,.62,.81,1.04,1.49,2.04][it.r]+.045*(area(it)-1));
b.found=0;b.progress=0;b.extra=false}
function searchBag(){
 if(mode!=='play'||!near||near.used)return;
 if(task)return notice('请先完成当前动作');
 opened=near;let b=opened;prepareBox(b);layoutCrate(b);
 mode='search';resetKeys();if(document.pointerLockElement)document.exitPointerLock();
 b.mesh.scale.y=b.kind===2?.56:.8;
 openLoadout();sound(850,.2,.18,'noise')
}
function advanceSearch(dt){
let b=opened;if(!b||mode!=='search')return;
if(b.found<b.contents.length){
 b.progress+=dt;
 while(b.found<b.contents.length&&b.progress>=b.durations[b.found]){
 let idx=b.found++,it=b.contents[idx];b.progress-=b.durations[idx];
 b.windup=false;paintCells('box','finds');reveal(it,idx)
 }
}
 searchMeters()
}
function searchMeters(){
let b=opened,n=b.contents.length;
tickScan(b);
let status=b.found===n?'搜索完成':'搜索中 '+(b.found+1)+' / '+n;
if($('scanLabel').textContent!==status)$('scanLabel').textContent=status;
let count=b.found<n?Math.floor(100*b.progress/b.durations[b.found])+'%':'剩余 '+countLeft(b)+' 件';if($('scanNumber').textContent!==count)$('scanNumber').textContent=count;
$('takeAll').disabled=b.found!==n||!countLeft(b);
let armor=armorLabel();if($('armorLabel').textContent!==armor){$('armorLabel').textContent=armor;let body=document.querySelector('[data-equip=body] b');if(body&&p.gear.body)body.textContent=gearText(p.gear.body)}

let k=b.found<n?(b.found+b.progress/b.durations[b.found])/n:1;
$('scanProgress').style.width=100*k+'%';
let msg=(damageTime>0?'受击中！按 F 返回　':p.safe&&elapsed<15?'保护 '+Math.ceil(15-elapsed)+'s　':'')+'生命 '+Math.ceil(p.hp)+'　 /　'+timer(480-elapsed);
if($('danger').textContent!==msg)$('danger').textContent=msg;
$('danger').className=damageTime>0?'alert':'';
}
function rewardPickup(b,it){
 if(it.core){
 spawn(15,-13,true);spawn(-14,1,true);for(let e of foes.slice(-2)){e.aware=13;e.last={x:p.x,z:p.z}}
 notice('中控警报　两名精锐正在赶来','#ff9761');}
 if(!b.extra){
 b.extra=true;
 if(b.kind===2){p.reserve[0]+=20;if(p.gear.body){p.armor=Math.min(armorCap(p.gear.body),p.armor+12);p.gear.body.dur=p.armor}notice(p.pen+'级主武器弹药 +20',tiers[p.pen][2])}
 else if(!b.kind&&Math.random()<.36){p.heals++;notice('附加补给　医疗包 +1')}
 }}
