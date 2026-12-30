const green='#65ffcc',orange='#ff9149',white='#f5faff',black='#08151bd6';
function art(){
let el=$('miniArt');if(!el)return;
let idx=save.map||0,m=getMapMeta(idx),th=m.theme||{},accent=th.accent||orange;
let s=9187+idx*3571,nr=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
let c=el.getContext('2d');c.fillStyle=th.mapFloor||'#32454c';c.fillRect(0,0,820,270);c.save();c.translate(574,135);c.rotate(-.35+.08*idx);
for(let i=-12;i<=12;i++){
c.beginPath();c.moveTo(-900,i*40);c.lineTo(500,i*40);c.moveTo(i*40,-500);c.lineTo(i*40,500);c.strokeStyle='#a5bec224';c.stroke()}
for(let i=0;i<84;i++){
let x=Math.floor(nr()*18-10)*40+3,y=Math.floor(nr()*12-6)*40+3;
c.fillStyle=nr()<.6?(th.mapWall||'#63797b'):'#3f5259';c.fillRect(x,y,nr()>.5?32:15,nr()*25+9)}
c.strokeStyle='#c5d6dcaa';c.lineWidth=2.6;
let fps=m.footprints||[[0,-7,22,18],[-32,16,20,19],[32,-23,20,19]];
for(let [bx,bz,bw,bd] of fps){c.fillStyle='#1b2c3588';c.fillRect(bx*4.2-bw*2.1,bz*3.6-bd*1.8,bw*4.2,bd*3.6);c.strokeRect(bx*4.2-bw*2.1,bz*3.6-bd*1.8,bw*4.2,bd*3.6)}
if(idx===0){c.fillStyle='#162830';c.fillRect(165,-410,270,780)}
else if(idx===1){c.strokeStyle='#ff9a4b88';for(let r of [34,58,92]){c.beginPath();c.arc(-85,-22,r,0,7);c.stroke()}}
else if(idx===2){c.strokeStyle='#7cb8ff55';c.lineWidth=4;for(let k=-2;k<=2;k++){c.beginPath();c.moveTo(-420,k*26);c.lineTo(360,k*26);c.stroke()}}
else{c.strokeStyle='#65ffcc66';for(let r of [42,78,116]){c.beginPath();c.arc(0,0,r,0,7);c.stroke()}}
c.strokeStyle=accent;c.setLineDash([9,9]);c.lineWidth=3;c.beginPath();c.moveTo(-290,104);c.lineTo(-58,76);c.lineTo(0,0);c.lineTo(132,-120);c.stroke();c.restore();
let grad=c.createLinearGradient(0,0,820,0),bg=th.cardBg||'#0d1a21';
grad.addColorStop(0,bg);grad.addColorStop(.34,bg+'e6');grad.addColorStop(.74,'#0812191c');grad.addColorStop(1,'#08121970');c.fillStyle=grad;c.fillRect(0,0,820,270);
c.save();c.translate(574,135);c.strokeStyle=accent;c.lineWidth=3;c.fillStyle=accent+'26';c.beginPath();c.arc(0,0,54,0,7);c.fill();c.stroke();
c.rotate(.785);c.fillStyle=accent;c.fillRect(-15,-15,30,30);c.strokeStyle='#fff';c.strokeRect(-22,-22,44,44);c.restore()}
art();
function taskStatusLine(){
let id=p?.taskId||0;
if(id===0)return [hasCore()?'✓ 黑匣已回收':'◇ 回收黑匣 · 中控箱',hasCore()?green:orange];
if(id===1){let n=p.uplinks||0;return [n>=2?'✓ 信标 2/2 已激活':'◇ 信标架设 · '+n+' / 2 处',n>=2?green:'#6ee7ff']}
if(id===2)return [p.bossDown?'✓ 首领已击倒':'◇ 斩首行动 · 猎杀首领',p.bossDown?green:'#ff6d52'];
if(id===3){let v=haul().found,need=taskGoalLoot();return [(v>=need?'✓ ':'◇ ')+'样本 ⓒ '+fmt(v)+' / '+fmt(need),v>=need?green:orange]}
if(id===4){let ok=p.sabotaged&&p.kills>=4;return [ok?'✓ 爆破清剿已达成':'◇ 爆破'+(p.sabotaged?'✓':raidBomb?.armed?'起爆':'0/1')+' · 敌 '+Math.min(4,p.kills)+'/4',ok?green:orange]}
let cnt=haul().count,ok=elapsed<=210&&p.kills>=2&&cnt>=3;
return [elapsed>210?'✕ 极速突围已超时':ok?'✓ 达标 · 剩 '+timer(210-elapsed):'◇ '+timer(210-elapsed)+' · 敌'+Math.min(2,p.kills)+'/2 物'+Math.min(3,cnt)+'/3',elapsed>210?'#ff6248':ok?green:orange]
}
function drawSkillHUD(c,W,H,X,Y){
if(boosted(2)||(p.tacPose||0)>.22){
c.save();c.translate(X,Y);
let tacOnly=!boosted(2),pulse=.55+.45*Math.sin(elapsed*18),str=tacOnly?(p.tacPose||0)*.55:1;
for(let i=0;i<18;i++){
let a=i*Math.PI/9+.14*Math.sin(elapsed*3+i),r1=Math.min(W,H)*(.36+(i%3)*.04),r2=r1+(tacOnly?34:48)+(i%2)*24;
c.strokeStyle=(tacOnly?'rgba(195,238,255,':'rgba(255,155,80,')+((.11+.13*pulse)*str)+')';c.lineWidth=1.5+(i%2);
c.beginPath();c.moveTo(Math.cos(a)*r1,Math.sin(a)*r1);c.lineTo(Math.cos(a)*r2,Math.sin(a)*r2);c.stroke()
}
c.restore()
}
if((p.shieldFlash||0)>0||boosted(3)){
let k=clamp((p.shieldFlash||0)*1.1+(boosted(3)?.18:0),0,.85);
c.save();c.strokeStyle='rgba(255,213,113,'+(k*.42)+')';c.lineWidth=1.6;
for(let row=0;row<3;row++)for(let col=-3;col<=3;col++){
let hx=X+col*78+(row%2)*39,hy=H-88-row*44;
if(Math.abs(hx-X)<W*.24&&row>0)continue;
c.beginPath();for(let s=0;s<6;s++){let a=s*Math.PI/3;s?c.lineTo(hx+Math.cos(a)*22,hy+Math.sin(a)*20):c.moveTo(hx+Math.cos(a)*22,hy+Math.sin(a)*20)}
c.closePath();c.stroke()
}
c.restore()
}
}
function paintMap(c,cx,cy,scale,mini=false){
let playing=mode!=='home',mapIdx=playing?(p?.mapId??save.map??0):(save.map||0),m=getMapMeta(mapIdx),th=m.theme||{},accent=th.accent||orange;
let taskId=playing?(p?.taskId||0):(save.task||0),pt=playing?p:(m.start||start);
c.save();c.translate(cx,cy);
if(mini){c.beginPath();c.arc(0,0,75,0,7);c.clip();c.fillStyle='#0b161bea';c.fillRect(-76,-76,152,152);c.rotate(-p.yaw)}
else{c.fillStyle='#101e26';c.fillRect(-270,-270,540,540)}
c.scale(scale,scale);
if(mini)c.translate(-p.x,-p.z);
c.fillStyle=th.mapFloor||'#24383f';c.fillRect(-54,-58,108,116);
c.lineWidth=.2;c.strokeStyle='#ffffff16';
for(let i=-60;i<62;i+=10){c.beginPath();c.moveTo(i,-58);c.lineTo(i,58);c.moveTo(-54,i);c.lineTo(54,i);c.stroke()}
c.strokeStyle='#88989d';c.strokeRect(-54,-58,108,116);
c.fillStyle=th.mapWall||'#586f77';
let useLive=solids.length&&(typeof loadedMap==='undefined'||loadedMap===mapIdx);
if(useLive){for(let b of solids)if(!b.lo)c.fillRect(b.l,b.t,b.w,b.d)}
else{for(let [x,z,w,d] of (m.footprints||[[0,-7,22,18],[-32,16,20,19],[32,-23,20,19]]))c.fillRect(x-w/2,z-d/2,w,d)}
function mark(q,color,sz,shape=0){
if(!q)return;c.fillStyle=color;c.save();c.translate(q.x,q.z);if(shape===1)c.rotate(.785);
if(shape===2){c.beginPath();c.arc(0,0,sz,0,7);c.fill()}else c.fillRect(-sz,-sz,sz*2,sz*2);c.restore()}
if(playing){
for(let b of bags)if(!b.used&&!b.kind)mark(b,'#cee3eaaa',mini?.47:.68);
for(let e of foes)if(e.hp>0&&(e.boss&&dist(p,e)<28||elapsed-scanAt<6&&dist(p,e)<scanRange()))mark(e,e.boss?'#ffd257':'#ff5c46',e.boss?1.75:1.2,2)}
for(let e of (playing?exits:(m.exits||exits))){mark(e,'#62ffc637',4,2);mark(e,green,1.55,1)}
if(taskId===0&&(!playing||!hasCore()))mark(playing?core:(m.core||core),orange,1.8,1);
if(taskId===1){for(let r of (playing?raidRelays:(m.relays||[])))mark(r,r.done?green:'#67e8ff',1.65,1)}
if(taskId===2&&(!playing||!p.bossDown)){let b=playing?foes.find(e=>e.boss&&e.hp>0):m.bossPos;mark(b||m.bossPos,'#ff5940',2,2)}
if(taskId===4&&(!playing||!p.sabotaged))mark(playing?raidBomb:m.sabotage,'#ff7f38',1.85,1);
if((taskId===3||taskId===5)&&!playing)mark(m.core||core,accent,1.5,1);
const vSpec=playing&&typeof raidVault!=='undefined'&&raidVault?{x:raidVault.cx,z:raidVault.cz,name:raidVault.name,open:raidVault.open}:(typeof vaultSpecs!=='undefined'?vaultSpecs[mapIdx]:null);
if(vSpec)mark(vSpec,vSpec.open?green:'#ffd257',1.65,1);
c.save();c.translate(pt.x,pt.z);if(playing)c.rotate(p.yaw);c.fillStyle='#d2faff33';c.beginPath();c.moveTo(0,0);c.arc(0,0,11,-2.22,-.92);c.fill();
c.fillStyle=white;c.beginPath();c.moveTo(0,-2.2);c.lineTo(1.65,1.8);c.lineTo(0,1.04);c.lineTo(-1.65,1.8);c.fill();c.restore();
if(!mini){
c.textAlign='center';c.font='bold 3.6px "Microsoft YaHei"';c.shadowColor='#000';c.shadowBlur=4;
let lbs=m.labels||[[-32,16,'A 仓库'],[32,-23,'B 仓库'],[0,-3,'中控站',orange],[-44,-40,'西岸栈桥',green],[42,17,'东侧闸口',green],[0,55,'南入口'],[0,-54,'北堆场']];
for(let [x,z,s,color] of lbs){c.fillStyle=color||white;c.fillText(s,x,z)}
if(vSpec){c.fillStyle=vSpec.open?green:'#ffd257';c.fillText((vSpec.open?'✓ ':'◆ ')+vSpec.name,vSpec.x,vSpec.z-3.3)}
}
c.restore();
if(mini){c.strokeStyle='#dae8ef66';c.lineWidth=1.5;c.beginPath();c.arc(cx,cy,75,0,7);c.stroke()}
}
function brief(){
let mapIdx=mode==='home'?(save.map||0):(p?.mapId??save.map??0),taskId=mode==='home'?(save.task||0):(p?.taskId||0);
let m=getMapMeta(mapIdx),ct=getTaskMeta(taskId),pay=typeof bounty==='function'?bounty(taskId):9000;
dialog(m.name,(m.code||m.en||'TACTICAL MAP')+'　 /　 '+(save.difficulty?'封锁行动':'常规行动'),'<canvas id="bigmap" width="540" height="540"></canvas><p><span class="mint">◆ 撤离区</span>　<span class="hot">◆ '+ct.name+'</span>　<span style="color:#ffd257">◆ 机密钥匙房</span>　▲ '+(mode==='home'?'部署点':'当前位置　 ▪ 补给箱')+'</p><p>'+(m.summary||'可直接前往任一撤离区，停留 5 秒即可撤离。')+'当前委托「'+ct.name+'」：'+ct.short+'（奖金 ⓒ '+fmt(pay)+'）。</p>',(mode==='home'&&typeof mapsDialog==='function'?btn('切换战区','mapsDialog()'):'')+btn(mode==='home'?'返回大厅':'继续行动','dismiss()','primary'));paintMap($('bigmap').getContext('2d'),270,270,4.38)}
function drawHUD(){
let W=innerWidth,H=innerHeight,X=W*.5,Y=H*.5,c=ctx,scale=clamp(Math.min(W/1410,H/840),Math.min(.7,W/870,H/710),1.5);
c.clearRect(0,0,W,H);c.save();c.scale(scale,scale);W/=scale;H/=scale;X=W/2;Y=H/2;
function rect(x,y,w,h,col=black){c.fillStyle=col;c.fillRect(x,y,w,h)}
function txt(s,x,y,n=15,col=white,align='left',weight=600){c.font=weight+' '+n+'px "Microsoft YaHei",Arial';c.textAlign=align;c.fillStyle=col;c.shadowColor='#000';c.shadowBlur=4;c.fillText(s,x,y);c.shadowBlur=0}
function stroke(x,y,u,v,color=white,l=2){c.lineWidth=l;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
function bar(x,y,w,h,k,col){rect(x,y,w,h,'#94adba50');rect(x,y,w*clamp(k,0,1),h,col)}
let red=damageTime>0||p.hp<32,grad=c.createRadialGradient(X,Y,H*.27,X,Y,W*.62);grad.addColorStop(0,'transparent');grad.addColorStop(1,red?'#a61915bd':'#030d164d');rect(0,0,W,H,grad);
if(damageTime>0){c.save();c.translate(X,Y);c.rotate(damageDir-p.yaw);c.beginPath();c.arc(0,0,124,-1.95,-1.19);c.strokeStyle='#ff573b';c.lineWidth=6;c.stroke();c.restore()}
if(elapsed-scanAt<1.2){c.strokeStyle='#66ffe599';c.lineWidth=3;c.beginPath();c.arc(X,Y,(elapsed-scanAt)*W*.55,0,7);c.stroke()}
drawSkillHUD(c,W,H,X,Y);
if(!practice){
let m=getMapMeta(p.mapId);
paintMap(c,113,112,3.22,true);
txt('N',113-65*Math.sin(p.yaw),116-65*Math.cos(p.yaw),13,white,'center');
rect(39,202,148,32);txt('M　'+m.name,113,224,14,white,'center');
let deg=(p.yaw/rad%360+360)%360;
for(let j=W<1020?-7:-12;j<=(W<1020?7:12);j++){
let a=Math.round(deg/5)*5+j*5,x=X+(a-deg)*4.5,k=(a+360)%360;
rect(x,37,1.6,k%15===0?9:5,'#ffffffa6');if(k%15===0)txt(k%45===0?['北','东北','东','东南','南','西南','西','西北'][k/45]:k,x,31,13,white,'center')}
rect(X-24,51,48,24);txt(Math.round(deg)%360+'°',X,68,15,orange,'center');
let [tLine,tCol]=taskStatusLine();
rect(W-252,34,217,88);rect(W-252,34,3,88,tCol);
txt('撤离倒计时',W-235,63,15);txt(timer(480-elapsed),W-50,65,24,elapsed>420?'#ff6242':white,'right',800);
txt(tLine,W-235,101,14,tCol);
function proj(q,h){let v=new V(q.x,h,q.z).project(cam);return {x:X*(1+v.x),y:Y*(1-v.y),ok:v.z<1&&v.z>0&&Math.abs(v.x)<.89&&Math.abs(v.y)<.82}}
function goal(q,name,col,slot=0){
if(!q)return;
let d=dist(p,q),a=Math.atan2(q.x-p.x,p.z-q.z)-p.yaw,pt=proj(q,3.5),x=pt.x,y=pt.y;
if(d<3.4||ads>.6&&Math.abs(x-X)<185&&Math.abs(y-Y)<150)return;if(pt.ok&&Math.abs(x-X)<100&&Math.abs(y-Y)<90)y=Y-190;
if(!pt.ok){let s=Math.sin(a);x=s>0?W-81:81;y=Y-43-Math.cos(a)*94-slot*58}
txt((pt.ok?'◇':x<X?'◀':'▶')+' '+Math.round(d)+'m',x,y,16,col,'center');txt(name,x,y+18,13,col,'center')}
for(let e of exits)goal(e,e.name,green,0);
if(p.taskId===0&&!hasCore())goal(core,'加密黑匣',orange,1);
else if(p.taskId===1){raidRelays.forEach((r,idx)=>{if(!r.done)goal(r,r.name,'#67e8ff',idx+1)})}
else if(p.taskId===2&&!p.bossDown){let b=foes.find(e=>e.boss&&e.hp>0);if(b)goal(b,'★ 重装首领','#ff5d43',1)}
else if(p.taskId===4&&raidBomb&&!raidBomb.blown)goal(raidBomb,raidBomb.armed?'起爆 '+raidBomb.timer.toFixed(1)+'s':raidBomb.name,'#ff823d',1);
if(typeof raidVault!=='undefined'&&raidVault&&!raidVault.open&&(findVaultKeycard(p.mapId)||dist(p,raidVault)<38))goal(raidVault,'◆ '+raidVault.name,'#ffd257',2);
for(let b of bags)if(!b.used&&dist(b,p)<14&&visible(p,b,p.eye+p.y,.78)){let a=proj(b,1);if(a.ok)txt(b.kind===2?'▼':'▣',a.x,a.y,18,b.kind===1?orange:b.rich?'#ffce78':green,'center')}
for(let e of foes)if(e.hp>0){
let scan=elapsed-scanAt<6&&dist(e,p)<scanRange(),a=proj(e,e.boss?2.52:2.19);
if(a.ok&&(scan||e.boss&&dist(p,e)<30&&e.seen||e.seen&&e.aware>0&&(e.hp<e.max||dist(p,e)<18))){
txt((e.boss?'★ 首领 ':e.strong?'精锐 ':'')+(e.plate?e.grade+'级甲':'破甲')+(scan?' · '+e.pen+'级弹':''),a.x,a.y-7,e.boss?14:13,e.plate?tiers[e.grade][2]:'#ff755b','center');
if(e.plate)bar(a.x-(e.boss?31:21),a.y+7,e.boss?62:42,3,e.plate/armorLine[e.grade-1].dur,tiers[e.grade][2]);
bar(a.x-(e.boss?31:21),a.y,e.boss?62:42,e.boss?5:4,e.hp/e.max,e.boss?'#ffb443':'#ff6d4a')}}
}
let curGun=activeGun(),optic=curGun.fit?.[0]||0,dispK=curGun.disp??1;
const curModel=typeof models!=='undefined'?models[weapon?3:p.kit]:null;
let bloom=Math.max(0,1-(elapsed-p.lastShot)*3.4)*p.burst*1.4+p.recoil*6.5*(curGun.vertical??1);
let rawGap=(8.5+p.bob*9.5+(p.y>0?15:0)+bloom)*dispK*(p.crouch?.68:1)*(1-ads*.68);
p.hudGap=p.hudGap===undefined?rawGap:mix(p.hudGap,rawGap,1-Math.exp(-29*(elapsed-p.gapAt)));p.gapAt=elapsed;
let spread=p.hudGap,hipFade=clamp(1-ads/.82,0,1)*(1-clamp((p.inspect||0)*3,0,1)),tight=dispK<.92||p.crouch;
scopeOverlay(c,W,H,optic);
c.save();c.translate(X,Y);
if(hipFade>.02&&!p.run&&!task){
c.globalAlpha=hipFade;let fin=p.crouch?7:8.5,finCol=tight?'#dcfff3':white;
for(let j=0;j<4;j++){
c.rotate(Math.PI/2);
stroke(spread,0,spread+fin,0,'#0008',3.5);stroke(spread,0,spread+fin,0,finCol,1.75);
if(dispK<.91)stroke(spread,-2.2,spread,2.2,finCol,1.2)
}
c.globalAlpha=1
}
if(!task&&!p.run&&(p.inspect||0)<=0){
let dotAlpha=optic?clamp(1-(ads-.52)/.2,0,1):(curModel?.userData?.isGLB?clamp(1-(ads-.68)/.24,0,1):1);
if(dotAlpha>.02){
c.globalAlpha=dotAlpha;
if(!optic&&ads>.65&&!curModel?.userData?.isGLB){c.fillStyle='#ff4a2745';c.beginPath();c.arc(0,0,5.2,0,7);c.fill()}
c.fillStyle=!optic&&ads>.65?'#ff4a27':white;c.beginPath();c.arc(0,0,!optic&&ads>.65?2.05:1.75,0,7);c.fill();
c.globalAlpha=1
}
}
drawConfirmation(c);
c.restore();
if(practice){drawRange(c,W,H,rect,txt,bar);c.restore();return}
if(p.impactInfo&&elapsed-p.impactInfo.at<.54&&hitType!=='kill'&&(!p.confirm||elapsed-p.confirm.at>.56)){
 const info=p.impactInfo;
 c.save();c.globalAlpha=clamp((.54-elapsed+info.at)*6,0,1);
 rect(X-53,Y+29,106,23,'#07141cb8');txt(info.label,X,Y+46,14,info.color,'center');c.restore()
}
const plateColor=p.armor?tiers[p.gear.body.r][2]:'#ff8167',round=ammoClass();
let repPts=[...p.bag,...p.secure].reduce((n,o)=>n+(o?.gear==='repair'?Math.ceil(o.pts||0):0),0);
let armorDamaged=p.gear.body&&p.armor<armorCap(p.gear.body)-.5;
rect(38,H-116,271,83);rect(38,H-116,4,83,p.hp<33?'#ff6152':green);
txt('✚  '+Math.ceil(p.hp),56,H-80,25);txt(p.armor?p.gear.body.r+'级甲  '+Math.ceil(p.armor):p.gear.body?'已破甲':'无护甲',184,H-81,16,plateColor);bar(57,H-67,114,6,p.hp/100,green);bar(183,H-67,105,6,p.armor/(armorCap(p.gear.body)||1),plateColor);bar(57,H-48,231,3,p.stamina/100,'#d7e2e7');
txt('Tab　背包 '+usedCells(p.bag)+'/'+capacity()+' 格　保 '+usedCells(p.secure)+'/4'+'　 搜获 ⓒ '+fmt(haul().found),40,H-131,16);
rect(W-270,H-116,233,83);rect(W-41,H-116,4,83,tiers[round][2]);
const gunMode=(activeGun().pellets||1)>1?(activeGun().power?activeGun().power+'× ':'')+'霰弹 '+activeGun().pellets+'弹丸':(!weapon&&p.kit===5?(activeGun().power?activeGun().power+'× ':'')+'弹链全自动':activeGun().power?activeGun().power+'× 自动':'全自动');
txt(activeGun().name,W-252,H-80,22);txt(gunMode,W-252,H-55,13,'#b7cdd5');
txt(String(p.ammo[weapon]).padStart(2,'0'),W-119,H-53,p.ammo[weapon]>=100?41:49,p.ammo[weapon]<6?orange:white,'right',800);
txt('/ '+p.reserve[weapon],W-108,H-56,17);txt('['+round+'级弹]',W-106,H-87,14,tiers[round][2]);
if(!weapon){
const avail=typeof availableAmmoTiers==='function'?availableAmmoTiers():[p.pen];
const chips=avail.map(r=>(r===p.pen?'●':'○')+r+'级').join('  ');
rect(W-270,H-146,233,24,'#07131ab8');
txt('B 切弹',W-258,H-129,12.5,avail.length>1?green:'#9bb4bf');
txt(chips,W-48,H-129,12.5,tiers[round][2],'right')
}
txt('1 主武器　2 手枪　R 换弹　击倒 '+p.kills,W-39,weapon?H-131:H-157,14.5,white,'right');
const codState=(p.tacSprint||0)>0?'⚡ 战术冲刺中':(p.inspect||0)>0?'◆ 武器检视中':'I 检视　·　双击Shift / X 战术冲刺';
txt(codState,W-39,weapon?H-151:H-177,12.5,(p.tacSprint||0)>0||(p.inspect||0)>0?green:'#9cb8c4','right');
let ready=cooldown(),active=remaining(),skill=ability();let quickY=W<1020?H-185:H-76;
const quickItems=[
['H　医疗 '+p.heals,white],
['V　修甲 '+(repPts||'0'),repPts&&armorDamaged?'#8fcaff':repPts?'#cce8f8':'#97aeb8'],
['G　手雷 '+p.nades,white],
['Q　'+(active>0?skill.short+Math.ceil(active)+'s':ready>0?Math.ceil(ready)+' s':skill.short),(ready<=0||active>0)?skill.color:white]
];
quickItems.forEach(([s,col],j)=>{let x=X+(j-1.5)*110;rect(x-51,quickY,102,40);txt(s,x,quickY+26,14.5,col,'center')});
bar(X+1.5*110-51,quickY+38,102,3,active>0?active/skill.dur:1-ready/(p.skillCooldown||1),skill.color);
if(active>0){rect(X-84,121,168,29);txt(skill.skill+'　'+active.toFixed(1)+' s',X,141,14,skill.color,'center');if(p.operator!==0){let g=c.createRadialGradient(X,Y,H*.38,X,Y,W*.57);g.addColorStop(0,'transparent');g.addColorStop(1,skill.color+'40');rect(0,0,W,H,g)}}
let promptNode=nearNode&&(!near||dist(p,nearNode.node)<=dist(p,near)+.65);
if((promptNode||near)&&!task&&ads<.5){
let label=promptNode?nearNode.label:near.dropped?'找回地面物品':near.contents&&near.found>0?'继续搜索':near.vaultLoot?'搜索机密金库箱':near.rich?'搜索高价值箱':['搜索补给箱','搜索中控保险箱','搜查战利品'][near.kind];
let wBox=Math.max(228,label.length*17+56);
rect(X-wBox/2,Y+65,wBox,39);txt('F　'+label,X,Y+91,17,promptNode?(nearNode.kind==='vault'?'#ffd257':green):near?.vaultLoot?'#ffd257':white,'center')
}
if(extract>0)evacuationHUD(c,X,Y+117,rect,txt);
else if(task){
let isSwitch=task?.t==='reload'&&task.toPen&&task.toPen!==p.pen;
let tLabel=task.t==='heal'?'正在治疗':task.t==='repair'?'正在修补护甲':task.t==='vault'?'正在刷卡解锁机密室':task.t==='uplink'?'正在上传信标信号':task.t==='plant'?'正在安放脉冲炸药':isSwitch?'更换 '+task.toPen+'级弹':task.dry?'空仓换弹上膛':'战术快速换弹';
let barCol=task?.t==='repair'?'#8fcaff':task?.t==='vault'?'#ffd257':isSwitch?tiers[task.toPen][2]:green;
rect(X-128,Y+117,256,51);txt(tLabel,X,Y+143,16,white,'center');bar(X-108,Y+154,216,4,1-task.left/task.dur,barCol)
}
alerts.forEach((a,i)=>{if(elapsed-a.at<3.4){let y=H-(W<1020?221:182)-i*30;rect(38,y-20,Math.max(195,a.msg.length*16+20),26,'#0611179e');txt(a.msg,48,y,15,a.color)}});
if(!document.pointerLockElement)txt('按住右键拖动视角　·　P 暂停',X,105,15,white,'center');
c.restore()
}
