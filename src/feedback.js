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
 puff(point.x,point.y,point.z,broke?0x7ad6f0:armored?0x94bfd4:0x7d2924,kills?1.14:.68,.26);
 if(!armored||kills)puff(point.x,point.y+.04,point.z,0xa37864,kills?.82:.48,.22,.65);
 sparks(point,broke?15:armored?7:head?4:1,broke?6.4:armored?3.8:2.6);
 if(broke&&typeof armorShards==='function')armorShards(point,12);
 if(broke||head)spriteBurst(point,starTex,broke?0x7ceeff:0xffcf70,broke?.58:.5,.12,.92,new V(),true);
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
 if(armor){
  sound(3450,.068,.28,'noise');
  sound(390,.088,.21,'triangle',88);
  sound(2280,.105,.11,'sine',1340,.006)
 }else{
  sound(590,.082,.27,'noise');
  sound(146,.105,.25,'sine',46);
  sound(240,.072,.15,'triangle',74,.008)
 }
 if(crack){
  sound(5800,.19,.29,'noise',0,.024);
  sound(1460,.19,.17,'triangle',310,.03);
  sound(195,.14,.22,'sine',52,.018)
 }
 if(head){
  sound(2920,.18,.2,'sine',1620,.012);
  sound(1940,.12,.12,'triangle',1180,.022)
 }
 if(kill){
  sound(192,.32,.38,'sine',42,.024);
  sound(1480,.078,.19,'noise',0,.07);sound(920,.21,.15,'triangle',490,.082)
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

const hitQuatA=new T.Quaternion(),hitQuatB=new T.Quaternion(),hitQuatC=new T.Quaternion(),hitEuler=new T.Euler(0,0,0,'YXZ');
function getHitRig(rig){
 if(rig.userData.hitRig)return rig.userData.hitRig;
 const order=['Spine','Chest','Neck','Head','UpperArm_L','UpperArm_R'],entries=[];
 for(const name of order){
  const bone=rig.getObjectByName(name);if(!bone)continue;
  const ancestors=[];let cur=bone;
  while(cur&&cur!==rig){ancestors.push(cur);cur=cur.parent}
  ancestors.reverse();
  entries.push({name,bone,ancestors,inv:new T.Quaternion(),active:false})
 }
 rig.userData.bones=Object.fromEntries(entries.map(it=>[it.name,it.bone]));
 return rig.userData.hitRig=entries
}
function clearReaction(e){
 const rig=e?.mixer?.getRoot?.();if(!rig)return;
 rig.rotation.set(0,0,0);rig.position.set(0,0,0);
 const list=rig.userData.hitRig;if(!list)return;
 for(let i=list.length-1;i>=0;i--){
  const it=list[i];
  if(it.active){it.bone.quaternion.multiply(it.inv);it.active=false}
 }
}
function applyBoneModelDelta(entry,rx,ry,rz){
 if(!entry||Math.abs(rx)+Math.abs(ry)+Math.abs(rz)<1e-5)return;
 hitEuler.set(rx,ry,rz,'YXZ');
 hitQuatA.setFromEuler(hitEuler);
 hitQuatB.identity();
 for(let i=0;i<entry.ancestors.length;i++)hitQuatB.multiply(entry.ancestors[i].quaternion);
 hitQuatC.copy(hitQuatB).invert().multiply(hitQuatA).multiply(hitQuatB).normalize();
 entry.bone.quaternion.multiply(hitQuatC);
 entry.inv.copy(hitQuatC).invert();
 entry.active=true
}
function markReaction(e,v,point,head,w,broke=false){
 const sn=Math.sin(e.yaw),cs=Math.cos(e.yaw);
 const side=v.x*cs+v.z*sn,back=v.z*cs-v.x*sn;
 const relX=(point.x-e.x)*cs+(point.z-e.z)*sn,relZ=(point.z-e.z)*cs-(point.x-e.x)*sn;
 const torqueY=clamp((relZ*side-relX*back)*3.2-side*.42,-1.15,1.15);
 const shotgun=(w.pellets||1)>1?.34:0;
 const power=clamp(.62+w.kick*20+shotgun+(head?.26:0)+(broke?.32:0),.68,1.65)*(e.boss?.72:1);
 const flank=Math.abs(side)>Math.abs(back)*1.12?(side>0?'right':'left'):'';
 e.reaction={at:elapsed,head:!!head,broke:!!broke,side,back,front:back<0,flank,struckRight:relX>=0,twist:torqueY,power}
}
function selectDeathClip(e){
 const r=e.reaction,acts=e.actions;
 if(!acts)return 'Death';
 if(r?.head&&acts.FallHead)return 'FallHead';
 if(r?.flank==='left'&&acts.FallLeft)return 'FallLeft';
 if(r?.flank==='right'&&acts.FallRight)return 'FallRight';
 if(r?.front&&acts.FallFront)return 'FallFront';
 return 'Death'
}
function applyReaction(e){
 const rig=e?.mixer?.getRoot?.();if(!rig)return;
 rig.rotation.set(0,0,0);rig.position.set(0,0,0);
 const hit=e.reaction;
 if(!hit||e.hp<=0)return;
 const t=Math.max(0,elapsed-hit.at);
 if(t>.38){e.reaction=null;return}
 const list=getHitRig(rig),byName=Object.fromEntries(list.map(it=>[it.name,it]));
 const te=t+.018,win=clamp((.38-t)*14,0,1)*hit.power;
 const env=(1-Math.exp(-te*72))*Math.exp(-8.2*t)*Math.cos(t*14.5)*win;
 const tLag=Math.max(0,te-.02);
 const whip=(1-Math.exp(-tLag*64))*Math.exp(-7.6*Math.max(0,t-.018))*Math.cos(Math.max(0,t-.018)*13.5)*win;
 if(hit.head){
  applyBoneModelDelta(byName.Spine,hit.back*env*.08,hit.twist*env*.10,-hit.side*env*.07);
  applyBoneModelDelta(byName.Chest,hit.back*env*.14,hit.twist*env*.16,-hit.side*env*.12);
  applyBoneModelDelta(byName.Neck,hit.back*env*.28,hit.twist*env*.24,-hit.side*env*.22);
  applyBoneModelDelta(byName.Head,hit.back*(env*.26+whip*.24),hit.twist*whip*.32,-hit.side*(env*.20+whip*.18))
 }else{
  const fold=hit.broke&&hit.back>0?-.09*env:0;
  applyBoneModelDelta(byName.Spine,hit.back*env*.14+fold,hit.twist*env*.18,-hit.side*env*.13);
  applyBoneModelDelta(byName.Chest,hit.back*env*.24-fold*.5,hit.twist*env*.34,-hit.side*env*.21);
  applyBoneModelDelta(byName.Neck,hit.back*whip*.18,hit.twist*whip*.16,-hit.side*whip*.15);
  applyBoneModelDelta(byName.Head,hit.back*whip*.24,hit.twist*whip*.20,-hit.side*whip*.16);
  const arm=hit.struckRight?byName.UpperArm_R:byName.UpperArm_L,s=hit.struckRight?1:-1;
  applyBoneModelDelta(arm,hit.back*env*.34,hit.twist*env*.26,-s*Math.abs(env)*.24-hit.side*env*.14)
 }
}
