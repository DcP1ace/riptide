// Player motion uses seconds and world-space metres. Input edges are consumed once.
function clearMotion(){
 p.lagSide=p.lagFore=p.lastVX=p.lastVZ=0;
 p.vx=p.vz=p.speed=p.carry=p.rush=p.slide=p.skid=p.land=p.jumpBuffer=p.tap=p.fovKick=p.boltKick=0;
 p.tacSprint=p.tacPose=p.tacPending=p.inspect=0;p.tacPool=2.8;p.tacFromX=p.inspectFlip=false;
 p.run=false;p.bob=p.strafeTilt=p.swayX=p.swayY=0
}
function engageTacSprint(fromX=false){
 if(!p||mode!=='play')return false;
 p.inspect=0;
 if(p.crouch||p.slide>0||task||p.swap>0||aim||shoot||p.stamina<=18||(p.tacPool??2.8)<=.35)return false;
 p.lastShot=Math.min(p.lastShot??-2,elapsed-.17);
 if(held.has('KeyW')&&!held.has('KeyS')){
  p.tacSprint=Math.min(2.8,p.tacPool??2.8);p.tacPending=0;p.tacFromX=fromX;
  if(typeof tacSprintFoley==='function')tacSprintFoley();
  return true
 }
 p.tacPending=.28;p.tacFromX=fromX;
 return false
}
function pressFire(){
 shoot=true;p.inspect=0;p.tacSprint=0;p.tacPending=0;
 if(task||p.swap>0||firing>0)return;
 if(p.run||p.slide||p.carry>.16||(p.tacPose||0)>.18){
  p.tap=.15;
  return
 }
 // Include pointer movement since the previous rendered frame.
 cameraTick(0);fire()
}
function beginSlide(){
 const v=Math.hypot(p.vx,p.vz);
 p.inspect=0;p.tacSprint=0;p.tacPending=0;
 if(!held.has('KeyW')||!p.run||p.y>p.floor||p.vy||v<5.6||p.stamina<12||task||p.swap||shoot||aim||p.tap||elapsed<(p.slideReady||0))return;
 p.slide=.5;p.slideReady=elapsed+1.05;
 p.vx*=8.6/v;p.vz*=8.6/v;
 p.stamina-=12;p.run=false;
 sound(175,.32,.16,'noise',75);sound(88,.1,.09,'triangle',46)
}
function motionTick(d){
 if(p.vault){vaultStep(d);return}
 if(p.jumpBuffer>0&&!held.has('KeyS')){
  const route=vaultRoute();
  if(route){
   clearMotion();p.vault=route;p.stamina-=9;
   sound(500,.15,.14,'noise');sound(174,.11,.14,'triangle',81,.12);
   vaultStep(d);return
  }
 }
 const f=+held.has('KeyW')-held.has('KeyS'),s=+held.has('KeyD')-held.has('KeyA');
 const low=held.has('KeyC')||held.has('ControlLeft')||held.has('ControlRight');
 const trigger=shoot||p.tap>0,ready=trigger||aim||elapsed-p.lastShot<.16;
 if(ready||task||p.swap||f<0)p.slide=0;
 if(p.jumpBuffer>0&&p.y===p.floor&&!p.vy&&(!low||p.slide)){
  p.vy=6.5;p.slide=0;p.jumpBuffer=0;p.land=0
 }
 p.jumpBuffer=Math.max(0,p.jumpBuffer-d);
 if(p.vy||p.y>p.floor){
  p.y+=p.vy*d-10*d*d;p.vy-=20*d;
  if(p.y<=p.floor){
   p.y=p.floor;p.vy=0;p.land=.24;
   sound(105,.105,.14,'triangle',48);sound(250,.11,.1,'noise',115);foot=.84
  }
 }else p.land=Math.max(0,p.land-d);
 p.crouch=p.y===p.floor&&(low||p.slide>0);
 p.eye=mix(p.eye,p.slide?.89:p.crouch?1.04:1.62,1-Math.exp(-(p.slide?21:16)*d));
 const boost=boosted(2),shiftKey=held.has('ShiftLeft')||held.has('ShiftRight');
 if((p.tacPending||0)>0){
  p.tacPending=Math.max(0,p.tacPending-d);
  if(f>0&&(shiftKey||p.tacFromX)&&!p.crouch&&!ready&&!task&&p.stamina>18){
   p.tacSprint=Math.min(2.8,p.tacPool??2.8);p.tacPending=0;
   if(typeof tacSprintFoley==='function')tacSprintFoley()
  }
 }
 const shift=shiftKey||((p.tacSprint||0)>0&&f>0);
 p.run=shift&&f>0&&!p.crouch&&!ready&&!task&&p.stamina>(p.run?0:15);
 if(!p.run||ready||task||p.swap>0||p.slide>0||p.crouch||f<=0||p.stamina<=18){p.tacSprint=0;p.tacFromX=false}
 if(p.run&&(p.tacSprint||0)>0){p.tacSprint=Math.max(0,p.tacSprint-d);p.tacPool=p.tacSprint;if(!p.tacSprint)p.tacFromX=false}
 else if(!p.run)p.tacPool=Math.min(2.8,(p.tacPool??2.8)+d*1.15);
 if(p.run||ready||task||p.slide>0)p.inspect=0;
 const isTac=p.run&&(p.tacSprint||0)>0;
 const speed=(p.run?7.6*(isTac?1.13:1):p.crouch?2.2:aim?2.65*(activeGun().strafe??1):4.6)*(task?.62:1)*(boost?1.3:1);
 const ox=p.x,oz=p.z;
 if(p.slide){
  const v=Math.hypot(p.vx,p.vz),dt=Math.min(d,p.slide);
  const decel=Math.min(12.8,v/dt),travel=v*d-decel*dt*(d-dt/2);
  move(p,p.vx*travel/v,p.vz*travel/v);
  p.vx*=1-decel*dt/v;p.vz*=1-decel*dt/v;
  p.slide=p.slide-d<1e-6||v-decel*dt<.05?0:p.slide-d
 }else{
  const k=speed/(Math.hypot(f,s)||1),sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
  const tx=(f*sn+s*cs)*k,tz=(s*sn-f*cs)*k;
  const reverse=tx*p.vx+tz*p.vz<0;
  const rate=p.y>p.floor?7:!f&&!s?52:reverse?44:p.run?18:31;
  // Integrate velocity over the frame, including the final centimetres of braking.
  const blend=1-Math.exp(-rate*d),ax=(tx-p.vx)*blend,az=(tz-p.vz)*blend;
  move(p,tx*d-ax/rate,tz*d-az/rate);
  p.vx+=ax;p.vz+=az;
  if(Math.abs(p.vx)<.008)p.vx=0;
  if(Math.abs(p.vz)<.008)p.vz=0
 }
 if(practice){p.x=clamp(p.x,-4,4);p.z=clamp(p.z,44,53)}
 const dx=p.x-ox,dz=p.z-oz,moved=Math.hypot(dx,dz);
 p.speed=moved/d;
 // Apply an impulse from the actual change in horizontal velocity, including wall stops.
 // Decay in hand space so a mouse turn cannot pull the sights off target.
 const deltaX=dx/d-(p.lastVX||0),deltaZ=dz/d-(p.lastVZ||0),sink=Math.exp(-d*15);
 p.lastVX=dx/d;p.lastVZ=dz/d;
 p.lagSide=clamp(((p.lagSide||0)+deltaX*Math.cos(p.yaw)+deltaZ*Math.sin(p.yaw))*sink,-3.4,3.4);
 p.lagFore=clamp(((p.lagFore||0)+deltaX*Math.sin(p.yaw)-deltaZ*Math.cos(p.yaw))*sink,-3.8,3.8);
 if(!dx)p.vx=0;if(!dz)p.vz=0;
 if(p.speed<.05){p.run=false;p.slide=0}
 p.stamina=clamp(p.stamina+(p.slide?0:p.run&&!boost?(isTac?-21:-15):10)*d,0,100);
 const sprint=p.run?clamp(p.speed/7,0,1):0;
 p.rush=mix(p.rush,sprint,1-Math.exp(-11*d));
 const raise=clamp((activeGun().aimRate??24)*1.9,21,42);
 p.carry=mix(p.carry,sprint,1-Math.exp(-(ready?raise:p.run?14:19)*d));
 p.tacPose=mix(p.tacPose||0,isTac?1:0,1-Math.exp(-(ready?34:isTac?18:16)*d));
 p.skid=mix(p.skid,p.slide?1:0,1-Math.exp(-(ready?30:17)*d));
 const stepping=p.y===p.floor&&!p.slide&&p.speed>.08;
 if(stepping){
  p.step+=moved*(isTac?1.96:1.79);foot-=moved*(isTac?1.12:1);
  if(foot<=0){
   if(typeof tacticalFootstep==='function')tacticalFootstep(p.run,p.crouch);
   else sound(isTac?215:p.run?240:290,.115,p.crouch?.065:isTac?.24:p.run?.2:.14,'noise');
   foot+=Math.PI/1.79
  }
 }
 p.bob=mix(p.bob,stepping?Math.min(1.35,p.speed/6):0,1-Math.exp(-(stepping?15:25)*d))
}
function turnPlayer(yaw,pitch){
 // Counter-steering spends pending return first so the sight stays where the player put it.
 if(pitch<0)p.recover=Math.max(0,(p.recover||0)+pitch);
 if(yaw*p.drift<0)p.drift=Math.sign(p.drift)*Math.max(0,Math.abs(p.drift)-Math.abs(yaw));
 p.yaw+=yaw;p.pitch=clamp(p.pitch+pitch,-1.44,1.44)
}
function springAxis(pos,vel,rate,d){
 const k=(p[vel]+rate*p[pos])*d,decay=Math.exp(-rate*d);
 p[pos]=(p[pos]+k)*decay;p[vel]=(p[vel]-rate*k)*decay
}
function settleGun(w,d){
 const center=w.center??1,age=elapsed-p.lastShot;
 const early=clamp(.065-age+d,0,d);
 const ease=1-Math.exp(-(early*3.2+(d-early)*14.5)*Math.pow(center,1.28));
 p.pitch=clamp(p.pitch-(p.recover||0)*ease,-1.44,1.44);p.recover=(p.recover||0)*(1-ease);
 p.yaw-=(p.drift||0)*ease;p.drift=(p.drift||0)*(1-ease);
 const rate=16*Math.sqrt(center);
 springAxis('vmPos','vmVel',rate,d);
 springAxis('vmPitch','vmPitchVel',rate,d);
 springAxis('vmRoll','vmRollVel',rate*.88,d);
 p.fovKick=(p.fovKick||0)*Math.exp(-24*d);
 p.boltKick=(p.boltKick||0)*Math.exp(-42*d)
}
