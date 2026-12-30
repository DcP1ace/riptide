let practice=null;
function rangeEntry(){
 const i=save.kit;
 dialog('港区试射场','FREE PRACTICE　 /　'+guns[i].name,
 '<p>使用当前配装，不消耗港币或装备。按 B 对比原厂手感，按 Tab 返回改枪台。</p><div class="guide">'+
 ['冲刺|Shift + W','冲刺中滑铲|C','跳跃|空格','瞄准 / 射击|右键 / 左键'].map(x=>'<div class="line"><span>'+x.split('|')[0]+'</span><kbd>'+x.split('|')[1]+'</kbd></div>').join('')+'</div>',
 btn('改枪台','bench()')+btn('进入试射场','trial('+i+',0,'+save.fits[i][0]+')','primary'))
}
function trial(i,s,v){
 if(mode!=='home')return;
 const fit=save.fits[i].slice();fit[s]=v;
 startRaid({i,s,v,fit,original:false,shots:0,hits:0,heads:0,group:[],targets:[],marks:[]})
}
function setupTargets(){
 for(let [x,z] of [[-3.4,40],[0,31],[3.8,22]]){
 const root=group(mobGroup,x,1.62,z);
 cube(root,0x34424a,0,-.86,-.14,.16,1.7,.17);cube(root,0x202b33,0,-1.53,0,.95,.18,.64);
 cube(root,0x27323a,0,0,-.09,1.52,1.64,.15);
 for(const [j,d] of [1.42,1.32,1.06,.96,.71,.59,.34,.16].entries()){
 rod(root,[0xe8eee7,0x263038,0xe8eee7,0x263038,0xe8eee7,0x263038,0xff672a,0xffda88][j],0,0,j*.003,d,.02,d,Math.PI/2)
 }
 practice.targets.push({x,z:z+.034,dur:armorLine[practice.grade-1].dur})
 }
}
function resetRangeArmor(k){
 if(k==='KeyT')p.pen=p.pen%5+1;
 if(k==='KeyY')practice.grade=practice.grade%5+1;
 for(const target of practice.targets)target.dur=armorLine[practice.grade-1].dur;
 practice.lastImpact=null
}
function registerShot(o,v,d){
 practice.shots++;
 for(const target of practice.targets){
 const t=(target.z-o.z)/v.z;if(t<=0||t>d)continue;
 const point=o.clone().addScaledVector(v,t);
 let offset=Math.hypot(point.x-target.x,point.y-1.62);
 if(offset>.71)continue;
 const bull=offset<.17;
 const impact=resolvePlate(p.primary.dmg,p.pen,practice.grade,target.dur);
 target.dur-=impact.wear;
 const prior=practice.volley;
 practice.lastImpact=practice.volley={loss:(prior?.loss||0)+impact.loss,wear:(prior?.wear||0)+impact.wear,hits:(prior?.hits||0)+1,tag:prior?.tag==='破甲'?'破甲':impact.tag,dur:target.dur};
 practice.hits++;if(bull)practice.heads=(practice.heads||0)+1;
 practice.group=practice.group||[];
 practice.group.push({x:clamp((point.x-target.x)/.71,-1,1),y:clamp((1.62-point.y)/.71,-1,1),bull});
 if(practice.group.length>48)practice.group.shift();
 hitTime=.16;hitType=bull?'head':'hit';
 const dot=ball(mobGroup,bull?0x202628:0xff7733,point.x,point.y,target.z+.01,.057,.057,.025);
 practice.marks.push(dot);if(practice.marks.length>100)practice.marks.shift().removeFromParent();
 sound(bull?1750:930,.16,.15,'sine',510,.048);if(bull)sound(2620,.11,.08,'sine',2640,.06);return t
 }
 return d
}
function swapTrial(){
 resetRangeArmor();practice.original=!practice.original;practice.hits=practice.shots=practice.heads=0;practice.group=[];
 practice.marks.forEach(m=>m.removeFromParent());practice.marks=[];
 const fit=practice.original?defaultFit():practice.fit;
 p.primary=tune(p.kit,fit);syncFieldGun(p.kit,fit);
 p.ammo[0]=p.primary.cap;p.burst=p.recover=p.recoil=p.drift=p.pitch=p.yaw=p.x=0;p.z=start.z;
 p.vmPos=p.vmVel=p.vmPitch=p.vmPitchVel=p.vmRoll=p.vmRollVel=0;
 clearMotion();p.slideReady=p.y=p.vy=ads=0;p.lastShot=-2;p.eye=1.62;p.crouch=false;p.stamina=100;
 p.swap=.24;task=null;shoot=false;firing=0;hitTime=0;mechanical(.7)
}
function quitTrial(){
 if(!practice)return;
 const {i,s,v}=practice;
 practice=null;resetKeys();leave();releaseView();bench(i,s,v)
}
function drawRange(c,W,H,rect,txt,bar){
 const {shots,hits,targets,original}=practice,heads=practice.heads||0,grp=practice.group||[],w=p.primary;
 const accent=original?'#d5dfea':green;
 rect(32,30,308,82);rect(32,30,4,82,accent);
 txt('港区试射场　/　'+(original?'原厂基准':'试装配置'),51,59,19,original?white:green);
 txt('命中 '+hits+' / '+shots+' ('+(shots?Math.round(100*hits/shots):0)+'%)　·　靶心 '+heads,51,90,15);
 c.save();if(W<1080&&ads>.65)c.globalAlpha=.42;
 rect(32,122,276,238);rect(32,122,276,2,original?'#9eb4c066':'#65ffcc88');
 txt('实时弹着靶纸',50,145,13,'#b6cfda');txt('手感遥测',164,145,13,accent);
 const cx=96,cy=224,R=52;
 c.fillStyle='#101c23';c.beginPath();c.arc(cx,cy,R,0,Math.PI*2);c.fill();
 for(const [f,col] of [[1,'#8fb0be45'],[.74,'#8fb0be33'],[.5,'#8fb0be45']]){
 c.strokeStyle=col;c.lineWidth=1.1;c.beginPath();c.arc(cx,cy,R*f,0,Math.PI*2);c.stroke()
 }
 c.fillStyle='#ff672a38';c.strokeStyle='#ff7a3ecc';c.lineWidth=1.3;c.beginPath();c.arc(cx,cy,R*.24,0,Math.PI*2);c.fill();c.stroke();
 c.fillStyle='#ffda8899';c.beginPath();c.arc(cx,cy,R*.1,0,Math.PI*2);c.fill();
 c.strokeStyle='#ffffff22';c.lineWidth=1;c.beginPath();c.moveTo(cx-R,cy);c.lineTo(cx+R,cy);c.moveTo(cx,cy-R);c.lineTo(cx,cy+R);c.stroke();
 if(grp.length>=2){
 let mx=0,my=0,radSum=0;
 for(const pt of grp){mx+=pt.x;my+=pt.y}mx/=grp.length;my/=grp.length;
 for(const pt of grp)radSum+=Math.hypot(pt.x-mx,pt.y-my);
 const avgR=radSum/grp.length,spreadCm=Math.max(1,Math.round(avgR*142));
 c.save();c.setLineDash([3,3]);c.strokeStyle='#65ffccbb';c.lineWidth=1.3;
 c.beginPath();c.arc(cx+mx*R,cy+my*R,clamp(avgR*R,4,R),0,Math.PI*2);c.stroke();c.restore();
 txt('散布 ⌀ '+spreadCm+' cm',cx,300,13,green,'center')
 }else txt(grp.length?'首着已记录':'射击记录弹着',cx,300,12.5,'#93aeb9','center');
 grp.forEach((pt,idx)=>{
 const px=cx+pt.x*R,py=cy+pt.y*R,latest=idx===grp.length-1;
 if(latest){c.strokeStyle='#ffffffd8';c.lineWidth=1.4;c.beginPath();c.arc(px,py,4.7,0,Math.PI*2);c.stroke()}
 c.fillStyle=pt.bull?'#ffd86b':'#ff783c';c.strokeStyle='#071015cc';c.lineWidth=.9;
 c.beginPath();c.arc(px,py,2.5,0,Math.PI*2);c.fill();c.stroke()
 });
 txt('爆头 / 十环  '+heads,cx,323,12.5,heads?orange:'#8aa5b1','center');
 txt('按 B 切换清零对比',cx,345,11.5,'#7f9aa6','center');
 const adsMs=Math.round(Math.log(10)*1000/w.aimRate),baseMs=Math.round(Math.log(10)*1000/tune(p.kit,defaultFit()).aimRate);
 const vPct=Math.round((w.vertical??1)*100),hPct=Math.round((w.lateral??1)*100),dPct=Math.round((w.disp??1)*100),cPct=Math.round((w.center??1)*100);
 const rows=[
 ['开镜耗时',adsMs+' ms',adsMs/360,adsMs<baseMs?green:adsMs>baseMs?orange:white],
 ['垂直后坐',vPct+'%',vPct/130,vPct<100?green:vPct>100?orange:white],
 ['水平后坐',hPct+'%',hPct/130,hPct<100?green:hPct>100?orange:white],
 ['腰射散布',dPct+'%',dPct/130,dPct<100?green:dPct>100?orange:white]
 ];
 rows.forEach(([label,val,fill,col],idx)=>{
 const y=174+idx*41;
 txt(label,164,y,12.5,'#b9d0da');txt(val,296,y,13,col,'right',700);
 bar(164,y+7,132,4,fill,col)
 });
 const muzTag=w.quiet?'消音 14m':w.fit?.[1]===2?'补偿稳控':w.fit?.[1]===1?'消焰隐蔽':'标准枪口';
 const tailTag=cPct!==100?' · 回正 '+cPct+'%':Math.round((w.strafe??1)*100)!==100?' · 机动 '+Math.round((w.strafe??1)*100)+'%':'';
 txt(muzTag+tailTag,164,345,12,w.quiet||cPct>100?green:'#9cb7c3');
 c.restore();
 const testGrade=practice.grade,example=resolvePlate(w.dmg*(w.pellets||1),p.pen,testGrade,armorLine[testGrade-1].dur);
 rect(W-275,119,243,125);
 txt('T　'+p.pen+'级弹',W-254,148,16,tiers[p.pen][2]);
 txt('Y　'+testGrade+'级甲',W-146,148,16,tiers[testGrade][2]);
 txt((w.pellets?'全中　伤害 ':'满甲首发　伤害 ')+example.loss.toFixed(1)+'　磨损 '+example.wear.toFixed(1),W-254,177,14);
 const recent=practice.lastImpact;
 txt(recent?(w.pellets?recent.hits+'中':recent.tag||'无甲')+'　伤害 '+recent.loss.toFixed(1)+'　余甲 '+Math.ceil(recent.dur):'命中靶纸可查看剩余耐久',W-254,202,14,recent?green:'#a3c2cf');
 txt('T / Y 切换等级　X 重置靶甲',W-254,229,13,'#a3c2cf');
 rect(W-275,30,243,80);txt('B　切换原厂 / 试装',W-254,61,16);txt('Tab　返回改枪台',W-254,91,16);
 const state=p.slide?'滑铲':p.y?'腾空':p.crouch?'蹲伏':p.run?'冲刺':p.speed<.05?'静止':aim?'瞄准移动':'移动';
 rect(33,H-148,295,42);txt(state+'   '+p.speed.toFixed(1)+' m/s',50,H-121,15,accent);txt(p.slide?'空格起跳 · 右键开镜':'冲刺中按 C 滑铲',311,H-121,14,white,'right');
 rect(33,H-102,295,66);txt('左键射击　右键瞄准　R 换弹',50,H-75,16);txt('不限备弹　·　不消耗港币和装备',50,H-51,14,'#a3c2cf');
 rect(W-272,H-102,240,66);txt(w.name,W-253,H-76,18);txt(w.load.toFixed(2)+' s 换弹',W-253,H-51,14);txt(p.ammo[0]+' / '+w.cap,W-50,H-60,28,white,'right');
 if(task){bar(W/2-108,H*.66,216,5,1-task.left/task.dur,green);txt('正在换弹',W/2,H*.66-14,16,white,'center')}
 if(ads<.55)for(let target of targets){
 const pt=new V(target.x,2.75,target.z).project(cam);
 if(pt.z>0&&pt.z<1)txt(Math.round(dist(p,target))+' m',W*(1+pt.x)/2,H*(1-pt.y)/2,15,white,'center')
 }
}
