const crew=[
 {name:'夜航',role:'侦察',skill:'脉冲侦察',short:'侦察',cd:22,dur:6,color:'#78d7ff',desc:'标记 35 米内的敌人，隔墙可见。侦察耳机额外延伸 15 米。',glyph:'target'},
 {name:'白汐',role:'医疗',skill:'应急救护',short:'救护',cd:32,dur:5,color:'#65ffcc',desc:'立即恢复 25 点生命，随后每秒恢复 6 点，持续 5 秒。无需医疗包。',glyph:'aid'},
 {name:'掠风',role:'突击',skill:'疾速突进',short:'突进',cd:26,dur:8,color:'#ff9b50',desc:'回满体力，移动速度提高 30%，冲刺不消耗体力，后坐力降低 25%。',glyph:'go'},
 {name:'铁锚',role:'工程',skill:'紧急加固',short:'加固',cd:30,dur:6,color:'#ffd571',desc:'修复身上防弹衣的 40 点护甲，上限 100。接下来受到的伤害降低 25%。',glyph:'shield'}
];
icons.aid='M9 3h6v6h6v6h-6v6H9v-6H3V9h6z';
icons.shield='M12 2l9 4v6q-1 6-9 10-8-4-9-10V6z M8 12l3 3 5-6';
if(!crew[save.operator])save.operator=0;
const portrait=i=>'<div class="portrait face'+i+'"></div>';
function crewHome(){
 let a=crew[save.operator];
 $('crewPick').innerHTML=portrait(save.operator)+'<div><small>出战干员　/　'+a.role+'</small><b>'+a.name+'　<span>'+a.skill+'</span></b></div><i>'+icon('expand')+'</i>'
}
function selectCrew(i){
 if(!crew[i]||mode!=='home')return;
 save.operator=i;persist();crewHome();operators();audioOn();sound(640,.16,.13,'sine',940)
}
function operators(){
 dialog('选择干员','OPERATORS　 /　 04','<div class="crew">'+crew.map((a,i)=>
 '<button style="--accent:'+a.color+'" class="crewCard '+(i===save.operator?'on':'')+'" onclick="selectCrew('+i+')">'+portrait(i)+
 '<div class="callsign"><small>0'+(i+1)+'　/　'+a.role+'</small><b>'+a.name+'</b></div><div class="skillTitle">'+icon(a.glyph)+a.skill+'</div><p>'+a.desc+'</p><p>'+cases[i].bio+'</p><div class="cool">持续 '+a.dur+' 秒　 ·　冷却 '+a.cd+' 秒</div><div class="pick">'+(i===save.operator?'✓　已选择':'选择干员')+'</div></button>').join('')+'</div>',
 btn('干员主线','casebook()')+'<span class="skillInfo">局内按 <kbd>Q</kbd> 释放技能　·　每局可多次使用</span>'+btn('返回大厅','dismiss()','primary'));
}
const ability=()=>crew[p.operator],remaining=()=>Math.max(0,p.skillAt+ability().dur-elapsed),cooldown=()=>Math.max(0,p.skillAt+p.skillCooldown-elapsed);
const boosted=i=>p.operator===i&&remaining()>0;
function triggerSkillAnim(op){
 if(!p)return;
 p.skillAnim={op,t:0,dur:op===3?.92:.88,fired:false};
 if(skillGroup){skillGroup.visible=true;skillGadgets.forEach((g,i)=>g.visible=i===op)}
}
function useSkill(){
 if(cooldown()>0)return notice(ability().skill+' 冷却中　'+Math.ceil(cooldown())+' 秒');
 if(p.operator===1&&(p.hp>=100||task?.t==='heal'))return notice(p.hp>=100?'生命值已满':'正在使用医疗包');
 if(p.operator===3&&!p.gear.body)return notice('请先穿上防弹衣');
 const a=ability();p.skillAt=elapsed;p.skillCooldown=a.cd*(p.gear.ears&&p.operator!==0?.9:1);
 switch(p.operator){
 case 0:scanAt=elapsed;sound(320,.57,.18,'sine',1470);break;
 case 1:p.hp=Math.min(100,p.hp+25);sound(540,.55,.16,'sine',910);sound(880,.52,.12,'sine',1420,.13);break;
 case 2:p.stamina=100;sound(900,.65,.36,'noise');sound(86,.42,.17,'triangle',310);break;
 case 3:p.gear.body.dur=p.armor=Math.min(armorCap(p.gear.body),p.armor+40);mechanical(1,0);mechanical(.76,.13);break
 }
 triggerSkillAnim(p.operator);
 notice(a.skill+'　'+(p.operator===0?scanRange()+' 米 · ':'')+a.dur+' 秒',a.color)
}
function tickAbility(d){
 if(p.operator!==1)return;
 const healing=clamp(p.skillAt+ability().dur-elapsed+d,0,d);
 if(healing>0)p.hp=Math.min(100,p.hp+6*healing)
}
crewHome();
