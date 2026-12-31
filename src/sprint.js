// Bake the run and its adjoining grip poses once. All offsets use model bind space (Y up, -Z forward).
// A single rigid transform drives both wrists and the original weapon socket.
const runCache=new WeakMap(),sideSources=new WeakMap();
function flankClips(walk,rig){
 if(!sideSources.has(walk)){
  sideSources.set(walk,['StrafeLeft','StrafeRight','Advance'].map(name=>new T.AnimationClip(name,name==='Advance'?.8:.6,[])))
 }
 return sideSources.get(walk).map(clip=>carryClip(clip,rig))
}
const fallCache=()=>({back:new WeakMap(),front:new WeakMap(),left:new WeakMap(),right:new WeakMap(),head:new WeakMap()});
const fallCaches=fallCache(),heavyFalls=fallCache();
function carryClip(source,rig,fallMode=source.name==='Death'?'back':''){
 const modeKey=fallMode===1?'back':fallMode===-1?'front':fallMode||'';
 // Account for the deep plate carrier before solving arms and feet against the floor.
 const heavy=rig.userData.heavyArmor;
 const cache=modeKey?(heavy?heavyFalls:fallCaches)[modeKey]:runCache;
 const lateral=source.name==='StrafeLeft'?-1:source.name==='StrafeRight'?1:0;
 const advancing=source.name==='Advance',idle=source.name==='Idle';
 const running=source.name==='Run',aiming=source.name==='Aim',walking=advancing||source.name==='Walk'||!!lateral;
 if(!modeKey&&!running&&!aiming&&!walking&&source.name!=='Idle')return source;
 if(cache.has(source))return cache.get(source);
 const names=['Hips','Spine','Chest','Neck','Head',...['L','R'].flatMap(s=>['UpperArm_','LowerArm_','Hand_','UpperLeg_','LowerLeg_','Foot_'].map(k=>k+s))];
 const bones=Object.fromEntries(names.map(n=>[n,rig.getObjectByName(n)]));
 if(names.some(n=>!bones[n]))return source;
 const Q=T.Quaternion,rest={},keys={},count=idle?96:running?64:48;
 rig.updateMatrixWorld(true);
 for(const [name,b] of Object.entries(bones)){
  rest[name]={p:b.getWorldPosition(new V()),q:b.getWorldQuaternion(new Q()),parent:b.parent.getWorldQuaternion(new Q())}
 }
 function rotation(name,parentDelta,delta){
  const r=rest[name],local=r.parent.clone().invert().multiply(parentDelta.clone().invert()).multiply(delta).multiply(r.q).normalize();
  const values=keys[name+'.quaternion']??=[];
  if(values.length&&local.dot(new Q().fromArray(values,values.length-4))<0)local.set(-local.x,-local.y,-local.z,-local.w);
  values.push(...local.toArray())
 }
 function solve(u,l,end,origin,goal,pole,parentDelta,endDelta){
  const a=rest[l].p.clone().sub(rest[u].p),b=rest[end].p.clone().sub(rest[l].p);
  const axis=goal.clone().sub(origin),reach=clamp(axis.length(),Math.abs(a.length()-b.length())+.0001,a.length()+b.length()-.0001);
  axis.normalize();pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along=(a.lengthSq()-b.lengthSq()+reach*reach)/(2*reach);
  const bend=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a.lengthSq()-along*along)));
  const upper=new Q().setFromUnitVectors(a.normalize(),bend.clone().normalize());
  const lower=new Q().setFromUnitVectors(b.normalize(),axis.multiplyScalar(reach).sub(bend).normalize());
  rotation(u,parentDelta,upper);rotation(l,upper,lower);rotation(end,lower,endDelta)
 }
 if(modeKey){
  const times=[],I=new Q(),q=(x,y=0,z=0)=>new Q().setFromEuler(new T.Euler(x,y,z,'YXZ'));
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const dur=modeKey==='head'?.98:modeKey==='front'?1.06:modeKey==='back'?1.12:1.08;
  const clipName={back:'Death',front:'FallFront',left:'FallLeft',right:'FallRight',head:'FallHead'}[modeKey];
  const steps=52;
  for(let i=0;i<=steps;i++){
   const t=i/steps;times.push(t*dur);
   let hip,pelvis,spineQ,chest,neck,skull;
   if(modeKey==='back'){
    // Shot from front: right foot staggers back to catch balance, left knee buckles, upper back whips onto deck.
    const stepBack=smooth((t-.02)/.24),fold=smooth((t-.11)/.42),drop=smooth((t-.34)/.36),fall=smooth((t-.18)/.55);
    const shock=Math.sin(Math.PI*clamp(t/.20,0,1)),settle=Math.sin(Math.PI*clamp((t-.69)/.18,0,1));
    hip=new V(.065*fold,.94-.28*fold-(heavy?.337:.44)*drop+.026*settle,.15*stepBack+.25*drop);
    pelvis=q(1.46*fall+.08*shock,.17*fall,.06*fold);
    spineQ=q(1.49*fall+.15*shock-.04*settle,.20*fall,.08*fold);
    chest=q(1.53*fall+.25*shock-.09*settle-.12*(fold-drop),.24*fall+.11*shock,.11*fold);
    neck=q(1.56*fall+.34*shock-.14*settle,.19*fall,.12*fold);
    skull=q(1.49*fall+.42*shock-.16*settle,.26*fall,.28*drop);
    rotation('Hips',I,pelvis);rotation('Spine',pelvis,spineQ);rotation('Chest',spineQ,chest);
    rotation('Neck',chest,neck);rotation('Head',neck,skull);
    (keys['Hips.position']??=[]).push(...hip.toArray());
    const socket=name=>rest[name].p.clone().sub(rest.Hips.p).applyQuaternion(pelvis).add(hip);
    for(const side of ['L','R']){
     const s=side==='R'?1:-1,leg='UpperLeg_'+side,arm='UpperArm_'+side;
     const catchLift=s>0?Math.sin(Math.PI*clamp((t-.02)/.24,0,1))*.065:0;
     const slide=smooth((t-(s>0?.04:.26))/.50);
     const foot=new V(s*(.125+.13*slide),.112+catchLift+.038*drop,.02+(s>0?.26*stepBack-.42*drop:-.46*slide));
     const pole=new V(s*(.14+.36*fold),.24+.76*slide,-1+.85*slide);
     solve(leg,'LowerLeg_'+side,'Foot_'+side,socket(leg),foot,pole,pelvis,q(1.12*drop,-s*.28*drop));
     const shoulder=rest[arm].p.clone().sub(rest.Chest.p).applyQuaternion(chest).add(socket('Chest'));
     const reach=smooth((t-.12+s*.045)/.56);
     const palm=shoulder.clone().add(new V(-.09,-.16,-(s>0?.32:.48)).applyQuaternion(chest));
     palm.lerp(new V(s*(s>0?.58:.64),s>0?.155:.125,s>0?.48:.96),reach);
     solve(arm,'LowerArm_'+side,'Hand_'+side,shoulder,palm,new V(s*.92,.28,.28),chest,q(.06+.12*reach,.26-s*reach*1.45,.14*reach))
    }
   }else if(modeKey==='front'){
    // Shot from behind: spine arches, knees drop to asphalt first (t~0.38), torso pitches face-down with head turned aside.
    const knee=smooth((t-.04)/.33),drop=smooth((t-.33)/.38),fall=smooth((t-.14)/.56);
    const shock=Math.sin(Math.PI*clamp(t/.19,0,1)),settle=Math.sin(Math.PI*clamp((t-.68)/.18,0,1));
    hip=new V(-.05*fall,.94-.42*knee-(heavy?.263:.295)*drop+.022*settle,-.18*knee-.26*drop);
    pelvis=q(-1.44*fall-.07*shock,-.12*fall,-.05*knee);
    spineQ=q(-1.47*fall-.16*shock+.05*settle,-.15*fall,-.07*knee);
    chest=q(-1.50*fall-.24*shock+.09*settle+.16*(knee-drop),-.18*fall-.08*shock,-.09*knee);
    neck=q(-1.42*fall-.28*shock+.11*settle,.18*drop,-.08*fall);
    skull=q(-1.32*fall-.34*shock+.13*settle,.48*drop,.22*drop);
    rotation('Hips',I,pelvis);rotation('Spine',pelvis,spineQ);rotation('Chest',spineQ,chest);
    rotation('Neck',chest,neck);rotation('Head',neck,skull);
    (keys['Hips.position']??=[]).push(...hip.toArray());
    const socket=name=>rest[name].p.clone().sub(rest.Hips.p).applyQuaternion(pelvis).add(hip);
    for(const side of ['L','R']){
     const s=side==='R'?1:-1,leg='UpperLeg_'+side,arm='UpperArm_'+side;
     const slide=smooth((t-.16-s*.03)/.54);
     const foot=new V(s*(.125+.11*slide),.116+.046*slide,.04+slide*(.46+s*.05));
     const pole=new V(s*(.24+.54*drop),.16*(1-.65*drop),-1+.55*drop);
     solve(leg,'LowerLeg_'+side,'Foot_'+side,socket(leg),foot,pole,pelvis,q(-.32*slide,-s*.24*slide));
     const shoulder=rest[arm].p.clone().sub(rest.Chest.p).applyQuaternion(chest).add(socket('Chest'));
     const reach=smooth((t-.10+s*.04)/.54);
     const palm=shoulder.clone().add(new V(-.09,-.16,-(s>0?.32:.48)).applyQuaternion(chest));
     palm.lerp(new V(s*(s>0?.52:.42),s>0?(heavy?.198:.171):.125,-(s>0?.92:.68)),reach);
     solve(arm,'LowerArm_'+side,'Hand_'+side,shoulder,palm,new V(s*.88,.45,.32),chest,q(-.18*reach,.22-s*reach*1.25,.12*reach))
    }
   }else if(modeKey==='left'||modeKey==='right'){
    // Lateral flank hit: corkscrew chest twist, near leg buckles under, hip & shoulder roll onto side.
    const dir=modeKey==='right'?1:-1;
    const twist=smooth((t-.02)/.30),fold=smooth((t-.06)/.40),drop=smooth((t-.30)/.38),fall=smooth((t-.14)/.55);
    const shock=Math.sin(Math.PI*clamp(t/.20,0,1)),settle=Math.sin(Math.PI*clamp((t-.68)/.18,0,1));
    hip=new V(dir*(.16*fold+.32*drop),.94-.31*fold-(heavy?.294:.405)*drop+.022*settle,.08*drop);
    pelvis=q(.22*fall,-dir*.28*fall,-dir*(1.41*fall+.08*shock));
    spineQ=q(.24*fall,-dir*(.34*twist+.08*fall),-dir*(1.44*fall+.14*shock-.05*settle));
    chest=q(.26*fall+.08*shock,-dir*(.42*twist+.06*fall),-dir*(1.47*fall+.22*shock-.085*settle));
    neck=q(.22*fall,-dir*.36*fall,-dir*(1.49*fall+.30*shock-.11*settle));
    skull=q(.18*fall,-dir*.28*fall,-dir*(1.38*fall+.36*shock-.13*settle));
    rotation('Hips',I,pelvis);rotation('Spine',pelvis,spineQ);rotation('Chest',spineQ,chest);
    rotation('Neck',chest,neck);rotation('Head',neck,skull);
    (keys['Hips.position']??=[]).push(...hip.toArray());
    const socket=name=>rest[name].p.clone().sub(rest.Hips.p).applyQuaternion(pelvis).add(hip);
    for(const side of ['L','R']){
     const s=side==='R'?1:-1,nearSide=s===dir,leg='UpperLeg_'+side,arm='UpperArm_'+side;
     const slide=smooth((t-(nearSide?.14:.22))/.52);
     const foot=new V(s*.12-dir*(nearSide?.12:.22)*slide,.116+(nearSide?.02:.052)*slide,.03+(nearSide?-.18:.16)*slide);
     const pole=new V(dir*.28+s*.36,.48,-.82+.42*slide);
     solve(leg,'LowerLeg_'+side,'Foot_'+side,socket(leg),foot,pole,pelvis,q(.28*slide,-dir*.42*slide));
     const shoulder=rest[arm].p.clone().sub(rest.Chest.p).applyQuaternion(chest).add(socket('Chest'));
     const reach=smooth((t-.10+(nearSide?0:.07))/.55);
     const palm=shoulder.clone().add(new V(-.09,-.16,-(s>0?.32:.48)).applyQuaternion(chest));
     palm.lerp(new V(dir*(nearSide?.72:.34),nearSide?(heavy&&s>0?.157:.13):.165,nearSide?-.26:-.54),reach);
     solve(arm,'LowerArm_'+side,'Hand_'+side,shoulder,palm,new V(s*.85,.42,-.25),chest,q(.08*reach,-dir*.75*reach,.16*reach))
    }
   }else{
    // FallHead: instant lights-out headshot! Violent helmet snap + immediate vertical dual-knee fold & slump.
    const snap=Math.sin(Math.PI*clamp(t/.17,0,1)),buckle=smooth(t/.30),slump=smooth((t-.22)/.44);
    const settle=Math.sin(Math.PI*clamp((t-.62)/.18,0,1));
    hip=new V(.13*slump,.94-.46*buckle-(heavy?.171:.255)*slump+.02*settle,-.04*buckle+.24*slump);
    pelvis=q(1.36*slump+.06*buckle,-.22*slump,-.28*slump);
    spineQ=q(1.41*slump+.12*snap,-.25*slump,-.31*slump);
    chest=q(1.46*slump+.24*snap-.08*settle,-.28*slump,-.34*slump);
    neck=q(1.50*slump+.44*snap-.12*settle,-.20*slump,-.30*slump);
    skull=q(1.44*slump+.62*snap-.14*settle,-.12*slump,-.22*slump);
    rotation('Hips',I,pelvis);rotation('Spine',pelvis,spineQ);rotation('Chest',spineQ,chest);
    rotation('Neck',chest,neck);rotation('Head',neck,skull);
    (keys['Hips.position']??=[]).push(...hip.toArray());
    const socket=name=>rest[name].p.clone().sub(rest.Hips.p).applyQuaternion(pelvis).add(hip);
    for(const side of ['L','R']){
     const s=side==='R'?1:-1,leg='UpperLeg_'+side,arm='UpperArm_'+side;
     const slide=smooth((t-.14)/.48);
     const foot=new V(s*(.13+.12*slide)+.06*slump,.116+.028*slump,-.02-(.22+s*.04)*slide);
     const pole=new V(s*(.28+.26*buckle),.56,-.88+.52*slump);
     solve(leg,'LowerLeg_'+side,'Foot_'+side,socket(leg),foot,pole,pelvis,q(.86*slump,-s*.26*slump));
     const shoulder=rest[arm].p.clone().sub(rest.Chest.p).applyQuaternion(chest).add(socket('Chest'));
     const dropArm=smooth((t-.05+s*.025)/.46);
     const palm=shoulder.clone().add(new V(-.09,-.16,-(s>0?.32:.48)).applyQuaternion(chest));
     palm.lerp(new V(s*(s>0?.52:.44)+.10*slump,s>0?.135:.125,s>0?.16:.04),dropArm);
     solve(arm,'LowerArm_'+side,'Hand_'+side,shoulder,palm,new V(s*.92,.26,.28),chest,q(.12*dropArm,-s*dropArm*1.1,.18*dropArm))
    }
   }
  }
  const tracks=Object.entries(keys).map(([name,v])=>new (name.endsWith('.position')?T.VectorKeyframeTrack:T.QuaternionKeyframeTrack)(name,times,v));
  const result=new T.AnimationClip(clipName,dur,tracks);
  cache.set(source,result);return result
 }
 // Foot path for a full stride. Both legs run the same cycle half a period apart.
 // Entries are forward position, ankle height and toe angle at uniform intervals.
 const stride=[
  [.015,.103,0],[-.083,.103,0],[-.183,.121,-.085],[-.286,.176,-.36],
  [-.405,.247,-.71],[-.51,.34,-1.03],[-.54,.428,-1.28],[-.481,.481,-1.34],
  [-.348,.488,-1.25],[-.185,.445,-1.03],[-.002,.372,-.73],[.16,.292,-.39],
  [.281,.215,-.073],[.304,.153,.105],[.215,.113,.095],[.115,.103,0]
 ].map(q=>new V(...q));
 const path=new T.CatmullRomCurve3(stride,true,'catmullrom',.5);
 const duration=idle?5.4:source.duration;
 const times=[],identity=new Q(),grip=new V(.1,1.21,-.30);
 for(let k=0;k<=count;k++){
  times.push(duration*k/count);
  const phase=2*Math.PI*k/count,s=Math.sin(phase),bounce=Math.cos(phase*2);
  let hip,pelvis;
  if(running){
   // Sink after heel strike, extend through toe-off, transfer to the opposite hip.
   pelvis=new Q().setFromEuler(new T.Euler(-.127,-.106*Math.sin(phase+.19),-.046*Math.cos(phase),'YXZ'));
   hip=new V(-.022*Math.cos(phase-.09),.895-.029*Math.cos(phase*2-.27)-.004*Math.cos(phase*4),-.019);
   rotation('Hips',identity,pelvis);
   (keys['Hips.position']??=[]).push(...hip.toArray());
  }
  const raised=aiming||advancing||!!lateral;
  // Unequal inhale/exhale, a delayed weapon response and brief eye-line holds.
  const breath=idle?Math.sin(2*phase-.22*Math.sin(2*phase)):.27*s;
  const scan=idle?Math.tanh(2.2*Math.sin(phase-.67)):0;
  const shift=idle?Math.sin(phase+.38):0;
  const lag=Math.sin(phase-.43),load=Math.cos(2*phase-.31);
  const u=k/count,rem=Math.max(0,u*15-2)/13;
  const kick=aiming?(u<2/15?u*7.5:Math.exp(-3.6*rem)*Math.cos(rem*2.2)*(1-rem)):0;
  const orient=(x,y,z)=>new Q().setFromEuler(new T.Euler(x,y,z,'YXZ'));
  // One stride clock drives the pelvis, spine and head. The chest turns against
  // the planting leg, and the head absorbs most of the vertical impulse.
  if(running){
   const drive=Math.sin(phase+.26),settle=Math.cos(phase*2-.41);
   const spine=orient(-.207+.023*settle,-.044*drive,-.026*Math.cos(phase-.08));
   const chest=orient(-.259+.026*Math.cos(phase*2-.57),.088*drive,.037*Math.cos(phase-.27));
   const neck=orient(-.268+.013*load,.041*lag,.023*Math.cos(phase-.48));
   const head=orient(-.081+.018*Math.cos(phase*2-.87),.039*Math.sin(phase-.45),.012*lag);
   rotation('Spine',pelvis,spine);rotation('Chest',spine,chest);
   rotation('Neck',chest,neck);rotation('Head',neck,head);
  }else{
   // Move the shoulders independently of the pelvis, keeping sight and head level.
   const sway=walking?Math.sin(phase-.12):shift*.79;
   const turn=walking&&!lateral?.072*Math.cos(phase-.095):.022*sway;
   pelvis=orient(-.048-.01*load,turn,-.033*sway);
   hip=new V(-(lateral?.033:.024)*sway,raised?.852-.009*load:.891-.014*load,.005);
   if(!walking)hip.y=aiming?.865-.005*kick:.903+.004*breath+.004*shift;
   rotation('Hips',identity,pelvis);
   (keys['Hips.position']??=[]).push(...hip.toArray());
   const spine=orient(raised?-.135:-.104+.018*breath,.015*lag,-.017*sway);
   const chest=orient(raised?-.176+.027*kick+.01*load:-.123+.025*breath-.018*load,
    raised?-.156-.019*lag:.043-(walking?.083:.036)*Math.cos(phase-.27)+.048*scan,raised?-.064+.013*sway:.011*sway);
   const neck=orient(raised?-.259:-.22+.026*breath,scan*.077,raised?-.165:-.019*shift);
   rotation('Spine',pelvis,spine);rotation('Chest',spine,chest);rotation('Neck',chest,neck);
   rotation('Head',neck,orient(raised?-.072+.011*kick:-.074+.028*breath,
    raised?0:idle?.249*scan+.02*Math.sin(phase*3):.043*s,raised?-.19:.025*lag))

  }
  // Carry just in front of the pouches. Keep the butt by the right shoulder.
  const carry=new Q().setFromEuler(new T.Euler(-.081+.041*Math.cos(2*phase-.85),.668+.059*lag,.043*Math.sin(phase-.78),'YXZ'));
  const center=new V(.128-.012*Math.cos(phase-.34),1.299-.019*Math.cos(phase*2-.78),-.39+.008*Math.sin(phase*2-.35));
  if(!running){
   // Match the stock clearance during the blend, even at full aim recoil.
   if(raised){
    center.set(.166+.006*lag,1.494-.007*kick+.005*load,-.37+.018*kick-.004*s);
    carry.copy(orient(.151+.036*kick-.008*load,.161+.008*lag,.062-.013*s))
   }else{
    center.set(.165+.009*lag,1.273+(walking?.012*load:.008*breath),-.377+.009*s);
    carry.copy(orient(-.127+.024*load+.012*breath,.36+.042*lag,.032*s))
   }
  }
  for(const side of ['L','R']){
   const u='UpperArm_'+side,l='LowerArm_'+side,h='Hand_'+side;
   const goal=rest[h].p.clone().sub(grip).applyQuaternion(carry).add(center);
   const swing=running?.108*lag:walking?.052*lag:.024*breath;
   const pole=side==='R'?new V(.428+swing,-1,.14+swing):new V(-.56+swing,-1,.17-swing);
   solve(u,l,h,rest[u].p,goal,pole,identity,carry);

   const sign=side==='R'?1:-1,thigh='UpperLeg_'+side;
   const socket=rest[thigh].p.clone().sub(rest.Hips.p).applyQuaternion(pelvis).add(hip);
   const f=(k/count+(sign>0?.5:0))%1;
   if(!running){
    // Constant ground speed in support, smooth return with toe clearance in swing.
    // Hermite swing joins the support phase at the same horizontal speed.
    // Start unloading at toe-off, raise the heel, catch the next step heel first.
    const stance=lateral?.53:advancing?.51:.56,t=Math.max(0,(f-stance)/(1-stance));
    const lift=Math.sin(Math.PI*t)**1.38,join=(1-stance)/stance;
    const arc=f<stance?.5-f/stance:(1+join)*t*t*(3-2*t)-join*t-.5;
    const reach=walking?arc*stance*duration*(lateral?1:advancing?1.29:.94):0;
    const roll=walking&&!lateral?-.263*Math.sin(2*Math.PI*t)*(.86+.31*Math.cos(Math.PI*t)):0;
    const clearance=lateral?.055:.078+.019*Math.cos(Math.PI*t);
    const ankle=new V(sign*(lateral?.214:raised?.176:.135)+lateral*reach+sign*.014*lift,
     .102+(walking?lift*clearance:0),lateral||aiming?sign*.101:idle?sign*.084:-reach);
    const foot=orient(roll,-sign*(raised?.176:.109)+.065*lift*sign,0);
    solve(thigh,'LowerLeg_'+side,'Foot_'+side,socket,ankle,new V(.23*sign,0,-1),pelvis,foot);
    continue
   }
   const step=path.getPoint(f);
   const recovery=Math.max(0,Math.sin(2*Math.PI*(f-.177)));
   const ankle=new V(sign*(.103+.033*recovery),Math.max(step.y-.024*recovery,.103),-step.x);
   const shoe=new Q().setFromEuler(new T.Euler(step.z,-sign*.045,0,'YXZ'));
   solve(thigh,'LowerLeg_'+side,'Foot_'+side,socket,ankle,new V(.055*sign,0,-1),pelvis,shoe)
  }
 }
 const tracks=source.tracks.filter(tr=>!(tr.name in keys));
 for(const [name,values] of Object.entries(keys)){
  const Track=name.endsWith('.position')?T.VectorKeyframeTrack:T.QuaternionKeyframeTrack;
  tracks.push(new Track(name,times,values))
 }
 const clip=new T.AnimationClip(source.name,duration,tracks);
 runCache.set(source,clip);return clip
}
