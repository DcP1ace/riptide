// Each trigger pull produces one confirmation, even when several pellets connect.
function addHit(v,enemy,hp,plate,head,point){
 v??={loss:0,wear:0,hits:0,kills:0,point,enemy};
 v.loss+=hp-Math.max(0,enemy.hp);v.wear+=plate-enemy.plate;v.hits++;
 v.broke||=plate>0&&!enemy.plate;v.head||=head;
 if(head||enemy.hp<=0){v.point=point;v.enemy=enemy}
 if(enemy.hp<=0)v.kills++;
 return v
}
function confirmHit(v){
 const {point,head,kills,wear,broke,enemy}=v;
 const armored=wear>0;
 const prev=p.confirm;
 const sum=prev?.enemy===enemy&&elapsed-prev.at<.34?prev.total:0;
 p.confirm={...v,total:v.loss+sum,at:elapsed};
 hitTime=kills?.38:.21;hitType=kills?'kill':head?'head':'hit';
 puff(point.x,point.y,point.z,armored?0x97bfd3:0xb09473,kills?1.12:.65,.24);
 sparks(point,broke?13:armored?6:2,broke?6:3.4);
 if(broke||head)spriteBurst(point,starTex,broke?0x8de8ff:0xffb974,.46,.11,.88,new V(),true);
 playContact(head,armored,broke,kills);
 if(kills){
  const chain=elapsed-(p.elim?.at??-10)<3.5?p.elim.count:0;
  p.elim={count:chain+kills,head,at:elapsed,label:enemy.boss?'重装指挥官':enemy.strong?'中控精锐':'港区守卫'}
 }
}
function confirmTarget(v){
 hitTime=.2;hitType=v.bull?'head':'hit';
 p.confirm={...v,at:elapsed,head:v.bull,range:true,total:v.loss,broke:v.tag==='破甲'};
 playContact(v.bull,v.wear>0,v.tag==='破甲',false)
}
function playContact(head,armor,crack,kill){
 sound(armor?3200:670,.072,.29,'noise');
 sound(armor?340:165,.093,.21,'triangle',65);
 if(armor)sound(2130,.105,.105,'sine',1270,.008);
 if(crack){
  sound(5700,.19,.27,'noise',0,.032);
  sound(1290,.19,.15,'triangle',360,.038)
 }
 if(head)sound(2770,.19,.18,'sine',1510,.018);
 if(kill){
  sound(212,.31,.36,'sine',48,.028);
  sound(1480,.075,.18,'noise',0,.075);sound(920,.21,.15,'triangle',510,.085)
 }
}
function drawConfirmation(c){
 const v=p.confirm,age=v?elapsed-v.at:10,kill=hitType==='kill';
 const color=kill?'#ff6248':v?.broke?'#73e5ff':hitType==='head'?'#ffd681':v?.wear?'#a7dbff':'#fff';
 c.save();
 if(hitTime>0){
  const t=clamp(hitTime/(kill?.38:.21),0,1);
  c.save();c.globalAlpha=Math.min(1,t*3);c.rotate(Math.PI/4);
  const gap=7+7*t*t,len=(kill?14:9)*(.8+.2*t);
  for(let i=0;i<4;i++){
   c.rotate(Math.PI/2);
   c.fillStyle='#05121bd9';c.fillRect(gap-1,-2.5,len+2,5);
   c.fillStyle=color;c.fillRect(gap,-1.4,len,2.8);
   if(kill||v?.head)c.fillRect(gap+3,2.6,len*.7,1.5)
  }
  c.restore()
 }
 c.textAlign='left';c.shadowColor='#000';c.shadowBlur=4;
 if(age<.56){
  const x=39+5*Math.exp(-age*28),y=-16-age*30;
  c.globalAlpha=clamp((.56-age)*6,0,1);
  c.font='900 23px Consolas,monospace';c.fillStyle=color;
  c.fillText(Math.round(v.total),x,y);
  c.font='bold 13px "Microsoft YaHei",sans-serif';
  let kind=v.broke?'破甲':v.head?(v.range?'靶心':'爆头'):v.wear?'命中护甲':'命中';
  if(v.hits>1)kind+=' ×'+v.hits;
  c.fillText(kind,x,y+17)
 }
 const e=p.elim;
 if(e&&elapsed-e.at<1.38){
  const a=elapsed-e.at,dy=6*Math.exp(-a*23);
  c.translate(0,76+dy);c.globalAlpha=clamp((1.38-a)*3.6,0,1);
  const bg=c.createLinearGradient(-145,0,145,0);
  bg.addColorStop(0,'#07141700');bg.addColorStop(.34,'#071417de');bg.addColorStop(.66,'#071417de');bg.addColorStop(1,'#07141700');
  c.fillStyle=bg;c.fillRect(-145,-22,290,35);
  c.fillStyle=e.head?'#ffd685':'#ff7956';c.fillRect(-28,-23,56,2);
  c.font='bold 15px "Microsoft YaHei",sans-serif';c.textAlign='center';
  c.fillText((e.head?'爆头击倒':'击倒')+'   '+e.label+(e.count>1?'   '+e.count+' 连杀':''),0,1)
 }
 c.restore()
}
