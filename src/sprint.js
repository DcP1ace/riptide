// Bake the run and its adjoining grip poses once. All offsets use model bind space (Y up, -Z forward).
// A single rigid transform drives both wrists and the original weapon socket.
const runCache=new WeakMap();
function carryClip(source,rig){
 const running=source.name==='Run',aiming=source.name==='Aim',walking=source.name==='Walk';
 if(!running&&!aiming&&!walking&&source.name!=='Idle')return source;
 if(runCache.has(source))return runCache.get(source);
 const names=['Hips','Chest',...['L','R'].flatMap(s=>['UpperArm_','LowerArm_','Hand_','UpperLeg_','LowerLeg_','Foot_'].map(k=>k+s))];
 const bones=Object.fromEntries(names.map(n=>[n,rig.getObjectByName(n)]));
 if(names.some(n=>!bones[n]))return source;
 const Q=T.Quaternion,rest={},keys={},count=40;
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
 // Foot path for a full stride. Both legs run the same cycle half a period apart.
 // Entries are forward position, ankle height and toe angle at uniform intervals.
 const stride=[
  [.015,.103,0],[-.083,.103,0],[-.183,.121,-.085],[-.286,.176,-.36],
  [-.405,.247,-.71],[-.51,.34,-1.03],[-.54,.428,-1.28],[-.481,.481,-1.34],
  [-.348,.488,-1.25],[-.185,.445,-1.03],[-.002,.372,-.73],[.16,.292,-.39],
  [.281,.215,-.073],[.304,.153,.105],[.215,.113,.095],[.115,.103,0]
 ].map(q=>new V(...q));
 const path=new T.CatmullRomCurve3(stride,true,'catmullrom',.5);
 const times=[],identity=new Q(),grip=new V(.1,1.21,-.30);
 for(let k=0;k<=count;k++){
  times.push(source.duration*k/count);
  const phase=2*Math.PI*k/count,s=Math.sin(phase),bounce=Math.cos(phase*2);
  let hip,pelvis;
  if(running){
   // Balance the torso over the stance foot. Preserve the spine and head animation.
   pelvis=new Q().setFromEuler(new T.Euler(-.105,-.085*s,-.031*Math.cos(phase),'YXZ'));
   hip=new V(-.016*Math.cos(phase),.899-.034*bounce,-.016);
   rotation('Hips',identity,pelvis);
   (keys['Hips.position']??=[]).push(...hip.toArray());
  }
  // Carry just in front of the pouches. Keep the butt by the right shoulder.
  const carry=new Q().setFromEuler(new T.Euler(-.038+.035*bounce,.68+.04*s,.025*s,'YXZ'));
  const center=new V(.131+.006*s,1.301+.012*bounce,-.384+.006*Math.sin(phase*2));
  if(!running){
   // Match the stock clearance during the blend, even at full aim recoil.
   if(aiming){
    const u=k/count,rem=Math.max(0,u*15-2)/13;
    const kick=u<2/15?u*7.5:Math.exp(-3.6*rem)*Math.cos(rem*2.2)*(1-rem);
    center.set(.166,1.487-.016*kick,-.371+.026*kick);
    carry.setFromEuler(new T.Euler(.20-.095*kick,.045,-.025,'YXZ'))
   }else{
    center.set(.165,1.282+(walking?.011:.005)*bounce,-.376);
    carry.setFromEuler(new T.Euler(.026*bounce,.35+.03*s,0,'YXZ'))
   }
  }
  for(const side of ['L','R']){
   const u='UpperArm_'+side,l='LowerArm_'+side,h='Hand_'+side;
   const goal=rest[h].p.clone().sub(grip).applyQuaternion(carry).add(center);
   const pole=side==='R'?new V(.52,-1,.12):new V(-.68,-1,.14);
   solve(u,l,h,rest[u].p,goal,pole,identity,carry);
   if(!running)continue;
   const sign=side==='R'?1:-1,thigh='UpperLeg_'+side;
   const socket=rest[thigh].p.clone().sub(rest.Hips.p).applyQuaternion(pelvis).add(hip);
   const step=path.getPoint((k/count+(sign>0?.5:0))%1);
   const ankle=new V(sign*.119,Math.max(step.y,.103),-step.x);
   const shoe=new Q().setFromEuler(new T.Euler(step.z,-sign*.045,0,'YXZ'));
   solve(thigh,'LowerLeg_'+side,'Foot_'+side,socket,ankle,new V(.055*sign,0,-1),pelvis,shoe)
  }
 }
 const tracks=source.tracks.filter(tr=>!(tr.name in keys));
 for(const [name,values] of Object.entries(keys)){
  const Track=name.endsWith('.position')?T.VectorKeyframeTrack:T.QuaternionKeyframeTrack;
  tracks.push(new Track(name,times,values))
 }
 const clip=new T.AnimationClip(source.name,source.duration,tracks);
 runCache.set(source,clip);return clip
}
