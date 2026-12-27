// Quality is also the combat class. Legacy vests and helmets already have r=4 / 3.
const levels=[1,2,3,4,5];
const MAX_AMMO_STACK=60;
const ammoUnitPrice=[2,12,32,80,175];
const ammoUnitValue=[1,7,20,52,115];
const armorLine=levels.map(r=>({
 id:'vest',gear:'body',r,name:r+'级'+['轻型甲','巡逻甲','复合甲','重型防弹衣','堡垒甲'][r-1],
 dur:[45,75,95,100,140][r-1],v:[460,1650,4100,9600,19200][r-1],price:[650,2200,5400,11500,24800][r-1]
}));
const helmetLine=levels.map(r=>({
 id:'helmet',gear:'head',r,name:r+'级'+['轻盔','巡逻盔','复合头盔','重盔','堡垒盔'][r-1],
 guard:[.06,.12,.18,.23,.28][r-1],v:[330,1100,3800,7200,14300][r-1],price:[480,1450,4400,8900,17600][r-1]
}));
const ammoLine=levels.map(r=>({
 id:'rounds',gear:'ammo',r,name:r+'级'+['普通弹','强化弹','穿甲弹','重穿弹','赤潮弹'][r-1],
 count:MAX_AMMO_STACK,unitPrice:ammoUnitPrice[r-1],unitValue:ammoUnitValue[r-1],
 v:[0,450,1250,3200,7200][r-1],price:[0,750,1900,4800,10500][r-1]
}));
const repairLine=[
 {id:'repairKit',gear:'repair',r:2,name:'便携护甲维修包',pts:75,maxPts:75,v:1150,price:1800,desc:'战地便携陶瓷修补胶与插板绑带，共 75 点护甲维修量。占 1×2 格，局内外均可修补受损护甲。'},
 {id:'repairHeavy',gear:'repair',r:4,name:'重型复合修甲包',pts:160,maxPts:160,v:2700,price:4200,desc:'军用模块化防弹插板维护箱，共 160 点护甲维修量。占 2×2 格（可放入保险箱），多次修补高等级护甲。'}
];
const supplyLines={body:armorLine,head:helmetLine,ammo:ammoLine,repair:repairLine};
const asItem=({price,desc,...item})=>item;
const fieldItems=catalog.concat(gearDefs,...Object.values(supplyLines).flat().filter(it=>it.price&&!gearDefs.some(g=>it.id===g.id&&it.r===g.r)).map(asItem));
function syncAmmoValue(it){
 if(!it)return it;
 if(it.id==='rounds'||it.gear==='ammo'){
  it.id='rounds';it.gear='ammo';
  it.r=clamp(Math.round(it.r||1),1,5);
  it.count=clamp(Math.round(it.count??MAX_AMMO_STACK),1,MAX_AMMO_STACK);
  it.name=ammoLine[it.r-1].name;
  it.v=Math.max(1,Math.round(it.count*ammoUnitValue[it.r-1]))
 }else if(it.gear==='repair'||it.id==='repairKit'||it.id==='repairHeavy'){
  const def=repairLine[it.id==='repairHeavy'?1:0];
  it.id=def.id;it.gear='repair';it.r=def.r;it.name=def.name;
  it.maxPts=it.maxPts||def.maxPts;
  it.pts=clamp(+(it.pts??def.pts),0,it.maxPts);
  it.v=Math.max(1,Math.round(def.v*(Math.max(0,it.pts)/it.maxPts)))
 }
 return it
}
function makeAmmoStack(r=1,count=MAX_AMMO_STACK){
 const rr=clamp(Math.round(r),1,5),c=clamp(Math.round(count),1,MAX_AMMO_STACK);
 return syncAmmoValue({id:'rounds',gear:'ammo',r:rr,name:ammoLine[rr-1].name,count:c,v:Math.max(1,Math.round(c*ammoUnitValue[rr-1]))})
}
function makeRepairKit(idx=0,pts){
 const def=repairLine[idx?1:0];
 return syncAmmoValue({...asItem(def),pts:pts??def.maxPts,maxPts:def.maxPts})
}
function ensureLoadout(){
 if(!Array.isArray(save.loadout))save.loadout=[];
 for(let i=save.loadout.length-1;i>=0;i--){
  const it=save.loadout[i];
  if(!it){save.loadout.splice(i,1);continue}
  syncAmmoValue(it);
  if(it.gear==='repair'&&it.pts<=.05)save.loadout.splice(i,1)
 }
 return save.loadout
}
function usedLoadoutCells(){return usedCells(ensureLoadout())}
function mergeAmmoIntoArray(arr,r,rounds,cellLimit=Infinity,usedFn=null){
 let rem=Math.max(0,Math.round(rounds)),added=0;
 for(const it of arr){
  if(rem<=0)break;
  if(it&&it.id==='rounds'&&it.r===r&&(it.count||0)<MAX_AMMO_STACK){
   const d=Math.min(rem,MAX_AMMO_STACK-it.count);
   it.count+=d;syncAmmoValue(it);rem-=d;added+=d
  }
 }
 while(rem>0){
  if(usedFn&&usedFn()+1>cellLimit)break;
  const take=Math.min(rem,MAX_AMMO_STACK);
  arr.push(makeAmmoStack(r,take));rem-=take;added+=take
 }
 return added
}
function packLoadoutAmmo(r,totalRounds,preferStash=false){
 ensureLoadout();
 const rr=clamp(Math.round(r),1,5);
 let rem=Math.max(0,Math.round(totalRounds)),packed=0,stashed=0;
 if(!preferStash){
  packed=mergeAmmoIntoArray(save.loadout,rr,rem,capacity(),usedLoadoutCells);
  rem-=packed
 }
 if(rem>0)stashed=mergeAmmoIntoArray(save.stash,rr,rem,Infinity,null);
 return {packed,stashed}
}
function packLoadoutItem(it){
 if(!it)return 'stash';
 ensureLoadout();
 const clean=(({x,y,rot,...rest})=>rest)(it);
 syncAmmoValue(clean);
 if(clean.id==='rounds'){
  const res=packLoadoutAmmo(clean.r,clean.count||MAX_AMMO_STACK,false);
  return res.packed>0?'loadout':'stash'
 }
 if(usedLoadoutCells()+area(clean)<=capacity()){save.loadout.push(clean);return 'loadout'}
 save.stash.push(clean);return 'stash'
}
function moveStashToLoadout(i){
 ensureLoadout();
 const it=save.stash[i];if(!it)return false;
 syncAmmoValue(it);
 if(it.id==='rounds'){
  const mergeRoom=save.loadout.reduce((n,o)=>n+(o?.id==='rounds'&&o.r===it.r?MAX_AMMO_STACK-o.count:0),0);
  const freeRoom=Math.max(0,capacity()-usedLoadoutCells())*MAX_AMMO_STACK;
  const canTake=Math.min(it.count||MAX_AMMO_STACK,mergeRoom+freeRoom);
  if(canTake<=0)return false;
  packLoadoutAmmo(it.r,canTake,false);
  it.count=(it.count||MAX_AMMO_STACK)-canTake;
  if(it.count<=0)save.stash.splice(i,1);else syncAmmoValue(it);
  if(!save.chamberPen)save.chamberPen=it.r;
  persist();return true
 }
 if(usedLoadoutCells()+area(it)>capacity())return false;
 save.stash.splice(i,1);
 const {x,y,rot,...clean}=it;save.loadout.push(clean);
 persist();return true
}
function moveLoadoutToStash(i){
 ensureLoadout();
 const [it]=save.loadout.splice(i,1);if(!it)return false;
 if(it.id==='rounds')packLoadoutAmmo(it.r,it.count||MAX_AMMO_STACK,true);
 else{const {x,y,rot,...clean}=it;save.stash.push(clean)}
 persist();return true
}
function repairStashArmor(armorObj=chosenVest()){
 ensureLoadout();
 if(!armorObj||armorObj.gear!=='body')return {ok:false,gain:0,msg:'当前没有可修补的护甲'};
 const cap=armorCap(armorObj),need=Math.max(0,cap-(armorObj.dur??cap));
 if(need<=.05)return {ok:false,gain:0,msg:'护甲耐久已满 ('+cap+'/'+cap+')'};
 let rem=need;
 for(const list of [save.stash,save.loadout]){
  for(let i=0;i<list.length&&rem>.05;i++){
   const k=list[i];
   if(!k||k.gear!=='repair'||(k.pts||0)<=0)continue;
   const d=Math.min(rem,k.pts);
   k.pts=Math.max(0,+(k.pts-d).toFixed(1));rem-=d;
   if(k.pts<=.05){list.splice(i--,1)}else syncAmmoValue(k)
  }
 }
 const gain=+(need-rem).toFixed(1);
 if(gain<=0)return {ok:false,gain:0,msg:'仓库与出战背包中没有护甲维修包'};
 armorObj.dur=Math.min(cap,+(armorObj.dur+gain).toFixed(1));
 persist();
 return {ok:true,gain,msg:'护甲已修补 +'+Math.ceil(gain)+'（当前 '+Math.ceil(armorObj.dur)+'/'+cap+'）'}
}
const issuedVest=i=>({...asItem(armorLine[i]),issued:true,name:(i+1)+'级配发甲',v:0});
const chosenVest=()=>save.ready.body||issuedVest(save.kit);
const armorCap=it=>it?armorLine[it.r-1].dur:0;
const ammoClass=(n=weapon)=>n?1:p.pen;
const armorLabel=()=>p.gear.body?p.gear.body.r+'级甲 '+Math.ceil(p.armor)+'/'+armorCap(p.gear.body):'无护甲';
ensureLoadout();
for(const g of [...save.stash,...save.loadout,...Object.values(save.ready)]){
 if(!g)continue;
 if(g.id==='vest'||g.id==='helmet')g.name=supplyLines[g.gear][g.r-1].name;
 else if(g.id==='rounds'||g.gear==='ammo'||g.gear==='repair')syncAmmoValue(g)
}
// Shared by live hits, the comparison panel and the range. A final hit can only
// be absorbed in proportion to remaining durability. Blasts retain old behavior.
function resolvePlate(damage,pen,grade,dur){
 if(!grade||dur<=0||damage<=0)return {loss:damage,wear:0,tag:''};
 const gap=pen-grade;
 const absorbed=pen?[.96,.94,.9,.76,.52,.24,.08,.04,.02][4+clamp(gap,-4,4)]:.68;
 const cost=pen?damage*(.69+.065*clamp(gap,-2,2)):damage*absorbed;
 const wear=Math.min(dur,cost);
 return {loss:damage*(1-absorbed*wear/cost),wear,tag:wear===dur?'破甲':gap>0?'穿透':gap===0?'削甲':'阻挡'}
}
function strikePlate(e,dmg,head){
 if(head||!e.plate)return dmg;
 const hit=resolvePlate(dmg,ammoClass(),e.grade,e.plate);
 e.plate-=hit.wear;
 p.impactInfo={at:elapsed,label:e.grade+'级甲 · '+hit.tag,color:hit.tag==='破甲'?'#ffb34a':tiers[e.grade][2]};
 if(!e.plate)sound(1730,.14,.2,'triangle',295);
 return hit.loss
}
function enemySupply(strong,boss){
 const grade=boss?5:(strong?3:1)+Number(save.difficulty);
 return {grade,pen:boss?4+Number(save.difficulty):grade,plate:armorLine[grade-1].dur}
}
function supplyDrop(box){
 if(box.enemy){
  const {grade,pen}=box.enemy;
  if(Math.random()<.14)return makeRepairKit(grade>=4&&Math.random()<.45?1:0);
  if(pen>1&&Math.random()<.45)return makeAmmoStack(pen,18+Math.floor(Math.random()*25));
  return asItem((Math.random()<.6?armorLine:helmetLine)[grade-1])
 }
 const high=box.rich||box.kind===1;
 const r=clamp(1+Number(save.difficulty)+Number(high)+Math.floor(Math.random()**2*3),1,5);
 const roll=Math.random();
 if(roll<.14)return makeRepairKit((high||r>=4)&&Math.random()<.48?1:0);
 if(roll<.26)return {...gearDefs[2]};
 if(roll<.5)return asItem(helmetLine[r-1]);
 if(roll<.74||r===1)return asItem(armorLine[r-1]);
 return makeAmmoStack(r,20+Math.floor(Math.random()*29))
}
function repairArt(it){
 const id=it?.id==='repairHeavy'?'repairHeavy':'repairKit';
 return '<svg class="itemArt" viewBox="0 0 96 68" aria-hidden="true"><g stroke="#101b21" stroke-width="1.65" stroke-linejoin="round" transform="rotate(-9 48 34)">'+artPaths[id]+'</g></svg>'
}
function roundArt(r){
 const tint=tiers[r][2];
 return `<svg class="itemArt" viewBox="0 0 160 100" aria-hidden="true">
 <g transform="rotate(-9 80 50)">
 <path fill="#354149" stroke="#0b151b" stroke-width="2" d="M9 30L29 13H114L123 65L97 85H9Z"/>
 <path fill="#6d7a7e" d="M10 30L29 14H115L96 30Z"/>
 <path fill="#18252b" d="M96 30L115 14L123 65L96 85Z"/>
 <path fill="${tint}" d="M10 35H96V44H10ZM35 30L54 14H68L49 30Z"/>
 <path fill="#15232b" d="M15 48H91V79H15Z"/>
 <text x="21" y="69" font-family="Consolas" font-size="16" fill="${tint}" font-weight="bold">RT-0${r}</text>
 <path stroke="#b6c7cc" stroke-dasharray="1 2 4 1" d="M23 74H82"/>
 ${[99,114,129].map((x,i)=>`<g transform="translate(${x},${15+i*3}) rotate(13)">
 <path fill="#955335" d="M2 26V15L6 0L10 15V26Z"/><path fill="#ffc994" d="M4 23L6 3V23Z"/>
 <path fill="${tint}" d="M2 16L6 0L10 16Z"/>
 <path fill="#9d6e34" stroke="#583b20" d="M2 22H10V31L12 36V69H0V36L2 31Z"/>
 <path fill="#ebbf68" d="M3 23H8V32L9 36V64H2V36L3 32Z"/>
 <path fill="#fff6c5" d="M4 23H6V64H4Z"/><path stroke="#422b18" stroke-width="2" d="M0 65H12"/><path stroke="#ffe090" d="M0 68H12"/></g>`).join('')}</g></svg>`
}
