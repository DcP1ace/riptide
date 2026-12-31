// Reusable rescue aircraft. Hull sections are ordered nose to tail along local Z.
let airlift=null,aircraft=null;
function buildAirlift(){
 const root=group(scene),ship=group(root),rotor=group(ship,0,1.74,-.24),tail=group(ship,.27,1.59,6.72);
 const paint=0x34474a,trim=0x1a242a,metal=0x778582,mark=0xff782c;
 const glass=new T.MeshStandardMaterial({color:0x183542,metalness:.56,roughness:.16,envMap:scene.environment});
 const sections=[[-3.94,.25,-.39,.24],[-3.62,.74,-.35,.53],[-2.72,1.03,-.04,.95],[-1.83,1.12,.01,1.13],[.94,1.14,.02,1.11],[2.03,.91,.08,.87],[2.97,.45,.28,.45],[6.85,.15,.93,.17]];
 const cross=[[-.62,-1],[.62,-1],[.98,-.54],[1,.36],[.71,.91],[0,1.02],[-.71,.91],[-1,.36],[-.98,-.54]];
 const rings=sections.map(([z,w,y,h])=>cross.map(([a,b])=>[a*w,y+b*h,z]));
 const surfaces=[[],[],[]];
 for(let i=1;i<rings.length;i++)for(let j=0;j<cross.length;j++){
  const k=(j+1)%cross.length,a=rings[i-1],b=rings[i];
  const glazed=(i===2&&j>=3&&j<=6)||(i===3&&(j===2||j===7));
  const faces=surfaces[glazed?1:j===0?2:0];
  faces.push(...a[j],...a[k],...b[k],...a[j],...b[k],...b[j])
 }
 for(let i=0;i<3;i++){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(surfaces[i],3));geo.computeVertexNormals();
  ship.add(new T.Mesh(geo,[mat(paint),glass,mat(trim)][i]))
 }
 function link(a,b,r,col,parent=ship){
  const u=new V(...a),v=new V(...b),mid=u.clone().lerp(v,.5);
  rod(parent,col,mid.x,mid.y,mid.z,r,u.distanceTo(v),r).quaternion.setFromUnitVectors(new V(0,1,0),v.sub(u).normalize())
 }
 for(const j of [3,5,7])link(rings[1][j],rings[2][j],.065,trim);
 ball(ship,trim,0,-.4,-3.85,.63,.43,.38);
 ball(ship,trim,0,-.93,-2.78,.46,.52,.49);
 ball(ship,bmat(0xfff2bc),0,-.97,-3.01,.19,.18,.09);
 cube(ship,trim,0,1.07,-.22,1.35,.49,2.75);
 for(const s of [-1,1]){
  // Cabin door, observation glass, exhaust, step and main gear.
  cube(ship,trim,s*1.11,-.018,-.51,.064,1.58,2.25);
  cube(ship,paint,s*1.15,-.025,-.51,.052,1.49,2.15);
  for(const z of [-1,.02]){
   cube(ship,trim,s*1.18,.29,z,.045,.74,.88);
   cube(ship,glass,s*1.207,.29,z,.03,.635,.785)
  }
  cube(ship,mark,s*1.19,-.34,-.52,.045,.13,2.14);
  cube(ship,metal,s*1.21,-.16,-1.28,.056,.055,.23);
  cube(ship,trim,s*1.14,.77,-.16,.1,.066,2.98);
  cube(ship,metal,s*1.05,-.83,-.46,.42,.058,2.34);
  rod(ship,paint,s*.67,1.04,.43,.62,2.3,.62,Math.PI/2);
  for(const k of [-1,1])rod(ship,trim,s*.67,1.04,.43+1.16*k,.49,.13,.49,Math.PI/2);
  for(let n=0;n<6;n++)cube(ship,trim,s*.98,1.04,.51+n*.12,.045,.31,.05,-.16);
  ball(ship,paint,s*1.03,-.5,1.21,.77,.74,1.83);
  ball(ship,bmat(s>0?0x8effc9:0xff4026),s*1.41,-.45,1.15,.11,.11,.13);
  link([s*.85,-.45,1.11],[s*1.34,-1.51,1.08],.13,trim);
  link([s*.85,-.67,.22],[s*1.34,-1.51,1.08],.075,metal);
  rod(ship,0x11191a,s*1.37,-1.53,1.09,.64,.24,.64,0,0,Math.PI/2);
  rod(ship,metal,s*1.5,-1.53,1.09,.31,.03,.31,0,0,Math.PI/2);
  link([s*.73,.54,-2.85],[s*.8,-.18,-3.58],.045,trim)
 }
 rod(ship,metal,0,-1.28,-2.25,.13,.68,.13);
 rod(ship,trim,0,-1.61,-2.25,.47,.25,.47,0,0,Math.PI/2);
 cube(ship,paint,0,1.46,6.55,.21,2.45,.88,.39);
 cube(ship,mark,0,2.42,6.94,.226,.28,.9,.39);
 cube(ship,paint,0,.68,5.49,3.33,.095,.77);
 for(const s of [-1,1])cube(ship,mark,1.62*s,.68,5.49,.16,.115,.78);
 for(let i=0;i<2;i++)rod(ship,mark,0,.66+i*.05,5.23+i*.29,.64-i*.045,.16,.64-i*.045,1.42);
 rod(ship,trim,0,1.5,-.24,.21,.63,.21);rod(ship,metal,0,1.79,-.24,.65,.14,.65);
 for(let i=0;i<4;i++){
  const arm=group(rotor);arm.rotation.y=i*Math.PI/2;
  cube(arm,trim,3.21,0,0,6.13,.045,.29,.09);
  cube(arm,mark,6.19,0,0,.21,.05,.3);
  cube(arm,metal,.51,0,0,.57,.082,.14);
  const blade=group(tail);blade.rotation.x=i*Math.PI/2;
  cube(blade,trim,0,.59,0,.07,1.11,.14);cube(blade,mark,0,1.13,0,.08,.13,.14)
 }
 const blur=new T.Mesh(new T.RingGeometry(1.35,6.23,64),new T.MeshBasicMaterial({transparent:true,color:0x25333a,opacity:.12,depthWrite:false,side:T.DoubleSide}));
 blur.rotation.x=Math.PI/2;rotor.add(blur);
 const lamp=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:0xff3b16,blending:T.AdditiveBlending,depthWrite:false}));
 lamp.position.set(0,2.72,7);ship.add(lamp);
 const camera=new T.PerspectiveCamera(46,1,.12,580);
 return {root,ship,rotor,tail,lamp,camera}
}

function evacuationEntry(){
 dialog('撤离演示','RIPTIDE　 /　 AIRLIFT','<p>预览当前战区的空中接应动画。演示不会消耗装备或改变战绩。</p>',btn('返回大厅','dismiss()')+btn('播放演示','previewAirlift()','primary'))
}
function previewAirlift(){
 if(mode!=='home'||airlift)return;
 audioOn();if(!renderer)initWorld();
 if(loadedMap!==save.map)buildMap(save.map||0);
 $('home').hidden=true;view.hidden=hud.hidden=false;resize();
 beginAirlift(exits[1],null)
}
function beginAirlift(exit,total){
 if(airlift)return;
 aircraft??=buildAirlift();
 const {root}=aircraft;
 $('rarityFx')?.remove();$('edgeGlow')?.remove();
 root.position.set(exit.x,0,exit.z);root.rotation.y=Math.atan2(-exit.z,exit.x);root.visible=true;
 airlift={exit,total,preview:total===null,start:performance.now(),beat:0,offset:new V(),focus:new V()};
 cam.visible=mobGroup.visible=fxGroup.visible=false;
 $('modal').hidden=true;flameLight.intensity=blastLight.intensity=0;
 sound(460,.85,.3,'noise');sound(115,.65,.35,'triangle',42)
}
function endAirlift(){
 if(!airlift)return;
 const demo=airlift.preview;
 aircraft.root.visible=false;cam.visible=mobGroup.visible=fxGroup.visible=true;
 sky.position.copy(cam.position);climate.eyeWS.value.copy(cam.position);lastShade=mirrorLast=-1;
 airlift=null;
 ctx.clearRect(0,0,innerWidth,innerHeight);
 if(demo){view.hidden=hud.hidden=true;$('home').hidden=false;evacuationEntry()}
 else{renderRaid();$('modal').hidden=false}
}
function flyOut(now){
 const a=airlift,t=Math.max(0,(now-a.start)/1000);
 if(t>=4.5)return endAirlift();
 const {root,ship,rotor,tail,lamp,camera}=aircraft;
 const u=t/4.5,pan=clamp(save.motion/75,0,1);
 ship.position.set(-u*u*12,11+u*25+Math.sin(u*Math.PI)*3,-u*u*31);
 ship.rotation.set(-.07-.14*Math.sin(u*3),u*.38,-.13*Math.sin(u*4),'YXZ');
 rotor.rotation.y=t*24;tail.rotation.x=-t*57;lamp.scale.setScalar(.23+1.8*Math.pow(Math.max(0,Math.cos(t*8)),12));
 const angle=-.68+pan*(1.73*u),r=(14.1+u*u*21)*Math.max(1,1.55/innerWidth*innerHeight);
 a.offset.set(Math.cos(angle)*r,1.28+u*7,Math.sin(angle)*r).add(ship.position);
 a.focus.copy(ship.position);a.focus.y-=.36+u*2.8;a.focus.z+=.75;
 camera.position.copy(root.localToWorld(a.offset));camera.lookAt(root.localToWorld(a.focus));
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 sky.position.copy(camera.position);climate.eyeWS.value.copy(camera.position);climate.clockSec.value=elapsed+t;
 trimScenery(camera);
 renderer.shadowMap.autoUpdate=!a.drawn;renderer.render(scene,camera);renderer.shadowMap.autoUpdate=true;
 if(!a.drawn){a.drawn=true;a.start=performance.now()}
 if(t>=a.beat){
  a.beat=t+.089;const volume=.21*(1-u*.82);
  sound(119,.114,volume,'triangle',44);sound(460,.135,volume*1.6,'noise',0,.016)
 }
 const c=ctx,w=innerWidth,h=innerHeight,s=Math.min(w/1280,h/720),pad=64*s;
 c.save();c.clearRect(0,0,w,h);
 const fade=c.createLinearGradient(0,h*.49,0,h*.94);
 fade.addColorStop(0,'#03101a00');fade.addColorStop(1,'#03101bf2');c.fillStyle=fade;c.fillRect(0,h*.49,w,h*.51);
 c.fillStyle='#040b0f';c.fillRect(0,0,w,h*.082);c.fillRect(0,h*.918,w,h*.082);
 c.fillStyle=green;c.fillRect(0,h*.918,w*u,2*s);
 c.textBaseline='middle';c.font='bold '+16*s+'px Consolas,monospace';c.fillStyle='#b9d0ce';
 c.fillText('R I P T I D E    /    '+(a.preview?'PREVIEW':'EXFIL')+'     ●  07',pad,h*.041);
 c.textAlign='right';c.fillText(getMapMeta(loadedMap).name+'    /    '+a.exit.name,w-pad,h*.041);
 c.fillText('空格跳过   [ SPACE ]',w-pad,h*.959);
 c.textAlign='left';c.globalAlpha=clamp((t-.38)*2.8,0,1);
 c.translate(pad-40*s*(1-c.globalAlpha),h*.796);
 c.fillStyle=green;c.font='bold '+17*s+'px Consolas';c.fillText('///   EXTRACTION   CONFIRMED',0,-68*s);
 c.fillStyle='#f6fffc';c.font='900 '+56*s+'px "Microsoft YaHei",sans-serif';c.fillText('撤离成功',0,-14*s);
 c.font='bold '+18*s+'px "Microsoft YaHei",sans-serif';
 c.fillText(a.preview?'接应完成    /    演示模式':'行动用时  '+timer(elapsed)+'      击倒  '+p.kills+'      搜获估价  ⓒ '+fmt(Math.round(a.total*(1-Math.pow(1-clamp((t-.54)/1.3,0,1),3)))),1,42*s);
 c.restore();
 c.save();c.fillStyle='rgba(2,9,15,'+clamp(Math.max(1-t*4,(t-4.08)*2.45),0,1)+')';c.fillRect(0,0,w,h);c.restore()
}
function checkEvac(d){
 const zone=!practice&&exits.find(e=>dist(e,p)<4);
 if(!zone){
  if(extract>0){sound(320,.2,.12,'triangle',105);notice('已离开撤离区 · 接应中断','#ffbc76')}
  extract=0;p.exitName=null;return
 }
 const before=extract;
 extract+=d;p.exitName=zone.name;
 if(!before||Math.floor(extract)!==Math.floor(before))sound(620+Math.floor(extract)*105,.13,.13,'sine',810);
 if(extract>=5){
  finish(true,'已从'+zone.name+'离开');
  beginAirlift(zone,p.foundValue)
 }
}
function evacuationHUD(c,x,y,rect,txt){
 const left=Math.max(0,5-extract);
 rect(x-166,y,332,62,'#03171dea');rect(x-166,y,3,62,green);
 txt('接应中   /   '+p.exitName,x-148,y+27,16,white);
 txt(left.toFixed(1)+' s',x+148,y+28,21,green,'right',800);
 for(let i=0;i<40;i++)rect(x-148+i*7.45,y+42,5.6,6,i<extract*8?green:'#a2dbc339')
}
