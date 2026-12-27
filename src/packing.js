// Positions are top-left cells. Validate a whole move (including exchanges) before changing ownership.
const footprints={coil:[2,1],wrench:[3,1],battery:[2,1],radio:[1,2],optic:[2,1],camera:[2,1],scope:[2,1],tablet:[2,2],vial:[1,2],gpu:[3,1],bar:[2,1],compass:[2,2],crown:[2,2],key:[2,1],server:[3,2],case:[2,2],helmet:[2,2],vest:[3,2],phones:[2,1]};
const sizes=(it,rot=it.rot)=>{let [w,h]=footprints[it.id||catalog.find(i=>i.name===it.name)?.id]||[1,1];return rot?[h,w]:[w,h]};
const area=it=>sizes(it).reduce((a,b)=>a*b),usedCells=a=>a.reduce((n,o)=>n+(o?area(o):0),0);
const gearDefs=[
 {id:'helmet',gear:'head',r:3,name:'复合头盔',v:3800,guard:.18},
 {id:'vest',gear:'body',r:4,name:'重型防弹衣',v:9600,dur:100},
 {id:'phones',gear:'ears',r:2,name:'侦察耳机',v:2400,boost:15}];
const equipKeys=['head','body','ears'],equipped=z=>equipKeys.includes(z);
Object.assign(artPaths,{
 helmet:'<path fill="#8f9d83" d="M14 39Q12 9 46 8 77 7 81 35l-6 15-15-5-8 12-21-3-5-12Z"/><path fill="#35413b" d="M13 31 82 27v9L12 42ZM30 39h20v19H30Z"/><path fill="#1d292d" d="M60 19h13v21H60z"/><path stroke="#e1cb86" stroke-width="3" d="M19 36l10-1m23-3 5-1"/>',
 vest:'<path fill="#808463" d="M22 5h15q11 20 22 0h15l-1 19 9 7-5 31H19l-5-31 9-7Z"/><path fill="#39443d" d="M31 18h34v23H31zM19 44h58v13H19z"/><path stroke="#bbb297" stroke-width="3" d="M35 24h26m-26 6h26m-26 6h26M26 7v15m44-15v15"/><path fill="#79816a" d="M24 40h13v19H24zm17 0h14v19H41zm18 0h13v19H59z"/>',
 phones:'<path fill="none" stroke="#96aab1" stroke-width="7" d="M19 40C16-4 80-4 78 40"/><path fill="#556965" stroke="#171e22" stroke-width="4" d="M11 31h19v27H11zm55 0h19v27H66z"/><path fill="none" stroke="#a1b4ac" stroke-width="3" d="M72 45q1 18-24 16"/><path stroke="#b5ddb6" d="M16 42h9m47 0h8"/>',
 pack:'<rect x="20" y="12" width="56" height="51" rx="10" fill="#596e62"/><path fill="#38473f" d="M25 30h46v28H25zM35 6h26v8H35Z"/><path stroke="#a4ae99" stroke-width="4" d="M34 13v44m28-44v44M23 22h50"/>',
 sidearm:'<path fill="#849299" d="M9 13h76v17H39l-6 29H12l7-29H9z"/><path fill="#414b50" d="M13 17h66v7H13zm8 17h13l-5 21H16z"/>',
 med:'<path fill="#497766" d="M16 12h64v45H16z"/><path stroke="#edfff8" stroke-width="9" d="M48 20v29M34 34h28"/>',
 nade:'<path fill="#859265" d="M37 20h22l9 12-4 24-15 7-17-7-5-24Z"/><path fill="#9ca49a" d="M37 20V7h24l11 21-6 3-10-11z"/><path fill="none" d="M30 33h34M29 45h37M48 21v37"/>'
});
function initGear(){
 p.secure=[];p.gear={head:null,body:{...gearDefs[1],name:'配发护甲',issued:true,dur:p.armor,v:0,r:1},ears:null,...save.ready};p.armor=p.gear.body.dur;save.ready={}
}
function scanRange(){return 35+(p.gear.ears?.boost||0)}
function recovered(win){return (win?[...p.bag,...Object.values(p.gear),...p.secure]:p.secure).filter(o=>o&&!o.core&&!o.issued)}
function gearText(it){return it.guard?'减伤 '+Math.round(it.guard*100)+'%':it.boost?(save.operator===0?'侦察 +'+it.boost+' m':'冷却 −10%'):it.gear==='body'?'护甲 '+Math.ceil(it.dur):it.core?'撤离交付':it.issued?'配发':'ⓒ '+fmt(it.v)}
const dims=z=>z==='safe'?[2,2]:z==='pack'?[5,capacity()/5]:[5,opened?.rows||6];
const listOf=z=>z==='pack'?p.bag:z==='safe'?p.secure:z==='box'?opened?.contents||[]:[p.gear[z]];
const loc=(x,y,rot=false)=>({x,y,rot:!!rot});
function overlap(a,aa,b,bb){
 let [w,h]=sizes(a,aa.rot),[u,v]=sizes(b,bb.rot);
 return aa.x<bb.x+u&&bb.x<aa.x+w&&aa.y<bb.y+v&&bb.y<aa.y+h
}
function fits(it,pos,arr,[w,h],except=null){
 let [a,b]=sizes(it,pos.rot);
 return pos.x>=0&&pos.y>=0&&pos.x+a<=w&&pos.y+b<=h&&!arr.some(o=>o&&o!==it&&o!==except&&overlap(it,pos,o,o))
}
function firstFit(it,arr,bounds,rot=it.rot,turn=true){
 for(let r of (turn?[!!rot,!rot]:[!!rot]))for(let y=0;y<bounds[1];y++)for(let x=0;x<bounds[0];x++){
 let a=loc(x,y,r);if(fits(it,a,arr,bounds))return a}
 return null
}
function arrange(arr,bounds,sort=true){
 let plan=[],entries=arr.filter(Boolean);
 if(sort)entries.sort((a,b)=>area(b)-area(a)||b.v-a.v);
 for(let it of entries){let pos=firstFit(it,plan,bounds,false);if(!pos)return false;plan.push({...it,...pos})}
 entries.forEach((it,i)=>Object.assign(it,loc(plan[i].x,plan[i].y,plan[i].rot)));return true
}
function organize(){if(!arrange(p.bag,dims('pack')))return feedback('无法进一步整理，原布局已保留');sound(620,.1,.14);renderLoadout();feedback('已按占地大小整理背包')}
function layoutCrate(b){
 if(b.rows)return;
 arrange(b.contents,[5,48],false);b.rows=Math.max(4,...b.contents.filter(Boolean).map(o=>o.y+sizes(o)[1]))
}
function allowed(it,z){
 if(equipped(z))return it.gear===z;
 if(it.core&&z!=='pack')return false;
 return z!=='safe'||!it.issued
}
function activeItem(z,it){return it&&listOf(z).includes(it)&&(z!=='box'||opened&&opened.contents.indexOf(it)<opened.found)}
function planMove(it,from,to,at=null){
 if(!activeItem(from,it)||!allowed(it,to)||to==='box'&&!opened)return null;
 let target=listOf(to),pos=at||(!equipped(to)&&firstFit(it,target,dims(to)));
 if(!equipped(to)&&!pos)return null;
 let clashes=equipped(to)?target.filter(Boolean):target.filter(o=>o&&o!==it&&overlap(it,pos,o,o));
 if(clashes.length>1)return null;
 let other=clashes[0],back=null;
 if(!equipped(to)&&!fits(it,pos,target,dims(to),other))return null;
 if(other){
 if(!activeItem(to,other)||!allowed(other,from)||other===it)return null;
 if(!equipped(from)){
 let source=listOf(from).filter(o=>o&&o!==it&&o!==other);
 if(from===to)source.push({...it,...pos});
 back=loc(it.x,it.y,other.rot);
 if(!fits(other,back,source,dims(from)))back=firstFit(other,source,dims(from));
 if(!back)return null
 }}
 return {it,from,to,pos,other,back}
}
function removeFrom(z,it){
 if(equipped(z)){if(z==='body')it.dur=p.armor;p.gear[z]=null;return}
 let a=listOf(z),i=a.indexOf(it);if(z==='box')a[i]=null;else a.splice(i,1)
}
function placeIn(z,it,pos){
 if(equipped(z)){p.gear[z]=it;return}
 Object.assign(it,pos);let a=listOf(z);
 if(z==='box'){
 let j=a.indexOf(null);if(j>=0)a[j]=it;
 else{a.splice(opened.found,0,it);opened.durations.splice(opened.found,0,0);opened.found++}
 }else a.push(it)
}
function commitMove(plan,silent=false){
 if(!plan)return false;
 let {it,from,to,pos,other,back}=plan;
 removeFrom(from,it);if(other)removeFrom(to,other);
 placeIn(to,it,pos);if(other)placeIn(from,other,back);
 if(from==='body'||to==='body')p.armor=p.gear.body?.dur||0;
 let pickup=from==='box'&&to!=='box'?it:to==='box'&&other&&from!=='box'?other:null;
 if(pickup)rewardPickup(opened,pickup);
 if(!silent){
 selected=it;let text=other?'已交换 · '+it.name:to==='safe'?'已存入保险箱 · '+it.name:equipped(to)?'已装备 · '+it.name:to==='box'?'已放回 · '+it.name:'已放入背包 · '+it.name;
 if(pickup?.core)text='黑匣已入包，注意精锐增援';
 finishMove(text)
 }
 return true
}
function finishMove(text){
 if(opened&&!countLeft(opened)){opened.used=true;opened.mesh.scale.y=.29;opened.mesh.children.forEach(o=>{if(o.material?.isMeshBasicMaterial&&!o.material.map)o.visible=false});near=null;notice(text,green);ding();resume();return}
 sound(680,.12,.125,'triangle',380);renderLoadout();feedback(text)
}
function transfer(it,from,to){
 if(!allowed(it,to))return feedback(it.core?'任务黑匣只能存放在背包中':'这个栏位不能放入该物品');
 let plan=planMove(it,from,to);
 if(!plan)return feedback('没有足够的连续空格，可旋转或整理背包');
 commitMove(plan)
}
function takeOne(i){let it=opened?.contents[i];if(activeItem('box',it))transfer(it,'box','pack')}
function takeAll(){
 let b=opened;if(mode!=='search'||!b||b.found!==b.contents.length)return;
 let choices=b.contents.filter(Boolean).sort((a,b)=>Number(!!b.core)-Number(!!a.core)||b.v-a.v);
 let all=[];for(let it of choices)if(commitMove(planMove(it,'box','pack'),true))all.push(it);
 if(!all.length)return feedback('没有可用空间，试试整理或放入保险箱');
 finishMove('已拾取 '+all.length+' 件 · ⓒ '+fmt(value(all))+(countLeft(b)?' · 余件空间不足':''))
}
function rotateInPlace(z,it){
 if(!it||equipped(z))return;
 let [w,h]=sizes(it);if(w===h)return feedback('正方形物品无需旋转');
 let bounds=dims(z),next=loc(Math.min(it.x,bounds[0]-h),Math.min(it.y,bounds[1]-w),!it.rot);
 if(!fits(it,next,listOf(z),bounds))return feedback('旋转后空间不足，拖动时按 R 可调整方向');
 Object.assign(it,next);selected=it;renderLoadout();feedback('已旋转 · '+it.name)
}
function dropLoot(z,it){
 if(it.core||z==='box'||!activeItem(z,it))return feedback('不能丢弃这件物品');
 removeFrom(z,it);if(z==='body')p.armor=0;
 newBag(p.x+.2,p.z,2);let b=bags.at(-1);
 Object.assign(b,{contents:[it],found:1,durations:[0],progress:0,extra:true,dropped:true});
 layoutCrate(b);selected=null;renderLoadout();feedback('已丢在脚边，靠近后按 F 可以找回')
}
function prepLine(){
 let fields=equipKeys.map(z=>{
 let it=save.ready[z],title=it?it.name:z==='body'?'配发护甲':'未装备';
 return '<button class="readyTile '+(it?'grade'+it.r:'')+'" onclick="selectSlot(\''+z+'\')">'+itemArt(it||{id:{head:'helmet',body:'vest',ears:'phones'}[z]})+'<span>'+gearLabel(z)+'<b>'+title+'</b></span></button>'
 });
 return '<h3>下次出战</h3><div class="readyRow">'+fields.join('')+'</div>'
}
function selectSlot(z){
 let it=save.ready[z];
 let rows=save.stash.map((g,i)=>g.gear===z?'<div class="line"><b class="r'+g.r+'">'+g.name+'</b>'+gearText(g)+btn('装备','readyGear('+i+')')+'</div>':'').join('');
 dialog(gearLabel(z),'EQUIPMENT','<p>当前　'+(it?it.name+'　'+gearText(it):z==='body'?'配发护甲':'未装备')+'</p>'+(rows||'<p>仓库暂无同类装备，可以从港区补给箱和守卫战利品中搜寻。</p>'),(it?btn('卸入仓库',"unready('"+z+"')"):'')+btn('交易市场','market()')+btn('返回战备库','armory()','primary'))
}
function chooseGear(i){
 let it=save.stash[i];if(!it?.gear)return;
 dialog(it.name,'EQUIPMENT',items([it],false,true)+'<p>'+gearText(it)+'　·　带入下一局，撤离失败会遗失。更换下来的装备自动退回仓库。</p>',btn('返回','armory()')+btn('出售　ⓒ '+fmt(it.v),'sell('+i+')')+btn('下局装备','readyGear('+i+')','primary'))
}
function readyGear(i){
 let it=save.stash[i];if(!it?.gear)return;
 if(it.gear==='body'&&it.dur<=0)return toast('护甲耐久已耗尽');
 save.stash.splice(i,1);if(save.ready[it.gear])save.stash.push(save.ready[it.gear]);save.ready[it.gear]=it;persist();armory();toast('下局装备 · '+it.name)
}
function unready(z){if(!save.ready[z])return;save.stash.push(save.ready[z]);delete save.ready[z];persist();armory()}
