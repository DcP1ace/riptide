// Standalone character inspection. Never charges a deployment or edits the stash.
let inspection=null;
function buildInspectionActors(a){
 for(const old of a.actors){
  old.mesh.traverse(o=>o.skeleton?.dispose());
  a.hero.remove(old.mesh)
 }
 a.actors.length=0;
 for(let i=0;i<3;i++){
  const rig=buildRiggedEnemy(i>0,i===2);
  rig.mesh.traverse(o=>applyRigLod(o,2));
  a.hero.add(rig.mesh);
  a.actors.push(rig);
  const mxIdx=activeMixers.indexOf(rig.mixer);
  if(mxIdx>=0)activeMixers.splice(mxIdx,1)
 }
}
function syncInspectionCharButtons(){
 const a=inspection;if(!a?.panel)return;
 const resetBtn=a.panel.querySelector('.charResetBtn');
 const hasCustom=!!glbBank.customChars?.[a.tier];
 if(resetBtn){
  resetBtn.disabled=!hasCustom;
  resetBtn.style.opacity=hasCustom?'1':'.48';
  resetBtn.textContent=hasCustom?'恢复默认':'默认干员'
 }
}
function refreshInspectionActors(focusTier=inspection?.tier){
 const a=inspection;if(!a)return;
 const keepAction=a.action;
 buildInspectionActors(a);
 if(Number.isInteger(focusTier)&&focusTier>=0&&focusTier<=2)a.tier=focusTier;
 inspectPick('tier',a.tier);
 if(keepAction>0)inspectPick('action',keepAction);
 a.dirty=true;syncInspectionCharButtons()
}
function pickInspectionCharGLB(){
 const tier=inspection?inspection.tier:1;
 if(typeof window!=='undefined'&&typeof window.pickCustomGLB==='function'){
  window.pickCustomGLB({type:'character',tier})
 }
}
function resetInspectionCharGLB(){
 if(!inspection)return;
 if(typeof window!=='undefined'&&typeof window.resetCustomCharGLB==='function'){
  window.resetCustomCharGLB(inspection.tier)
 }
 syncInspectionCharButtons()
}
function inspectActors(){
 if(mode!=='home')return;
 if(!glbBank.characters)return toast('当前版本未载入角色模型');
 try{if(!renderer)initWorld()}catch(err){console.error(err);return toast('请开启浏览器图形加速')}
 resetKeys();mode='inspect';$('modal').hidden=$('home').hidden=hud.hidden=true;view.hidden=false;
 document.querySelectorAll('#inspection').forEach(el=>el.remove());
 const panel=document.createElement('section');panel.id='inspection';document.body.append(panel);
 const stage=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.02,16),deck=new T.WebGLRenderTarget(704,396,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 deck.texture.generateMipmaps=true;deck.texture.minFilter=T.LinearMipmapLinearFilter;
 const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{plate:{value:deck.texture}},depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader:`varying vec2 st;uniform sampler2D plate;
  void main(){vec3 v=vec3(0.);
   for(int i=0;i<12;i++){float a=float(i)*2.4;v+=texture2D(plate,st+vec2(cos(a)*.57,sin(a))*.0026*sqrt(float(i)),2.).rgb;}
   gl_FragColor=vec4(pow(v/12.,vec3(.54))*.82,1.);}`
 }));bg.frustumCulled=false;bg.renderOrder=-100;stage.add(bg);
 const hero=new T.Group();stage.add(hero);
 stage.add(new T.HemisphereLight(0xeef6ff,0x87979f,1.39));
 for(let [x,y,z,col,k] of [[-2.1,3.1,3.1,0xfff0d6,2.35],[2.2,2.2,-2.1,0x9adfff,2.55],[-2.1,1.1,-1.2,0xff944d,1.85]]){
  const l=new T.DirectionalLight(col,k);l.position.set(x,y,z);stage.add(l)
 }
 const a=inspection={panel,stage,camera,hero,deck,bg,roomView:0,site:-1,orbit:.44,tilt:.23,tier:1,action:0,fall:0,idx:0,angle:-.57,zoom:1,grab:null,last:performance.now(),frame:0,actors:[],charge:0};
 for(const e of foes)e.mesh.traverse(o=>o.skeleton?.dispose());
 foes=[];mobGroup.clear();activeMixers.length=0;effects.forEach(clearFx);effects=[];fxGroup.clear();
 buildInspectionActors(a);
 flameLight.intensity=blastLight.intensity=elapsed=0;weaponGroup.visible=false;skillGroup.visible=false;
 const btns=(names,key)=>names.map((n,i)=>'<button data-'+key+'="'+i+'" onclick="inspectPick(\''+key+'\','+i+')">'+n+'</button>').join('');
 panel.innerHTML='<div class="exHead"><span class="bars"></span> RIPTIDE　 /　FIELD INTEL　 <b>04.5</b><button class="exSwitch" onclick="inspectPick(\'site\',inspection.site<0?0:-1)">建筑检视　↗</button><button onclick="endInspection()">返回大厅　×</button></div>'+
 '<div class="exBody"><div class="exCode"></div><h1></h1><div class="exOptions exSites" hidden>'+btns(roomTypes.map(r=>r.name),'site')+'</div><div class="exRoomView" hidden><h4>检视视角</h4><div class="exOptions exSites">'+btns(['外立面','进入室内','拉开抽屉','打开柜门'],'room-view')+'</div></div><div class="exPeople"><div class="exOptions">'+btns(['港区守卫','中控精锐','重装首领'],'tier')+'</div>'+
 '<h4>骨骼动作</h4><div class="exOptions">'+btns(['待机','巡逻','冲刺','瞄准','受击','倒地','左移','右移','推进'],'action')+'</div>'+
 '<div class="exOptions fallOptions" hidden>'+btns(['后仰','前扑','左倒','右倒','跪倒'],'fall')+'</div>'+
 '</div><h4>战区光照</h4><div class="exOptions">'+btns(mapDefs.map(m=>m.name),'idx')+'</div>'+
 '<div class="exPeople"><h4>角色模组</h4><div class="exOptions" style="grid-template-columns:1.35fr .95fr"><button type="button" class="charGlbBtn" title="导入自定义 .glb 角色模型并覆盖当前兵种（支持直接拖入窗口）" onclick="pickInspectionCharGLB()">导入角色 .GLB</button><button type="button" class="charResetBtn" onclick="resetInspectionCharGLB()">默认干员</button></div>'+
 '<div class="exDemo"><button onclick="inspectBlast()">爆炸演示</button><button onclick="endInspection(true)">免费试射　↗</button></div></div></div>'+
 '<div class="exDropBanner" style="display:none;position:absolute;inset:1.4rem;border:2px dashed #ff9358;background:#07141dcc;pointer-events:none;align-items:center;justify-content:center;font:700 1.25rem Consolas,sans-serif;color:#ffb482;letter-spacing:.12em;z-index:8">松开以载入自定义角色 .GLB（自动归一 1.82m 身高 · 战局同步生效）</div>'+
 '<div class="exHelp">拖动旋转　 /　滚轮缩放　 /　双击复位　 /　支持拖入角色 .GLB</div>';
 panel.onpointerdown=e=>{if(e.target.closest('button'))return;panel.setPointerCapture(e.pointerId);a.grab=e.clientX;a.grabY=e.clientY};
 panel.onpointermove=e=>{
  if(a.grab==null)return;
  if(a.site>=0&&a.roomView){
   a.orbit+=(e.clientX-a.grab)*.004/a.zoom;
   a.tilt=clamp(a.tilt+(e.clientY-a.grabY)*.004/a.zoom,-1.32,1.69)
  }else if(a.site>=0){
   a.orbit-=(e.clientX-a.grab)*.009;
   a.tilt=clamp(a.tilt+(e.clientY-a.grabY)*.007,-.09,1.34)
  }else a.angle+=(e.clientX-a.grab)*.013;
  a.grab=e.clientX;a.grabY=e.clientY
 };
 panel.onlostpointercapture=()=>a.grab=null;
 panel.onwheel=e=>{if(!e.target.closest('.exBody'))a.zoom=clamp(a.zoom*Math.exp(-e.deltaY*.0012),.88,2.75)};
 panel.ondblclick=e=>{if(!e.target.closest('button')){a.orbit=.44;a.tilt=.23;a.angle=-.57;a.zoom=1}};
 const dropBanner=panel.querySelector('.exDropBanner');
 let dragDepth=0;
 panel.ondragenter=e=>{e.preventDefault();if(a.site>=0)return;dragDepth++;if(dropBanner)dropBanner.style.display='flex'};
 panel.ondragover=e=>{e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';if(dropBanner)dropBanner.style.display='flex'};
 panel.ondragleave=()=>{if(--dragDepth<=0){dragDepth=0;if(dropBanner)dropBanner.style.display='none'}};
 panel.ondrop=e=>{
  e.preventDefault();if(a.site>=0)return;dragDepth=0;if(dropBanner)dropBanner.style.display='none';
  const f=[...(e.dataTransfer?.files||[])].find(x=>/\.(glb|gltf)$/i.test(x.name))||e.dataTransfer?.files?.[0];
  if(!f||typeof window.importCustomGLB!=='function')return;
  window.importCustomGLB(f,{type:'character',tier:a.tier,name:f.name})
 };
 inspectPick('idx',save.map);inspectPick('tier',1);if(location.hash==='#sites')inspectPick('site',0);
 if(location.hash==='#inside'){inspectPick('site',2);inspectPick('room-view',1)}
 resize();inspectionLoop(performance.now())
}
function inspectPick(key,v){
 const a=inspection;if(!a)return;
 if(key==='room-view'){a.roomView=v;resetRoomView(a);return}
 a[key]=v;
 if(key==='site'||key==='idx'){
  buildMap(a.idx,a.site);mirrorLast=-1;a.stage.environment=scene.environment;
  cam.position.set(0,1.25,start.z-.72);cam.rotation.set(-.072,0,0);cam.fov=58;cam.updateProjectionMatrix();sky.position.copy(cam.position);
  if(key==='site'){
   const site=v>=0;
   a.panel.querySelector('.exSwitch').textContent=site?'人物检视　↗':'建筑检视　↗';
   a.panel.querySelector('.exSites').hidden=!site;
   a.panel.querySelectorAll('.exPeople').forEach(el=>el.hidden=site);
   a.panel.querySelector('.exHelp').textContent=site?'拖动环绕　 /　上下拖动俯瞰　 /　滚轮缩放　 /　双击复位':'拖动旋转　 /　滚轮缩放　 /　双击复位　 /　支持拖入角色 .GLB';
   a.zoom=1;a.orbit=.44;a.tilt=.23;
   if(site){
    effects.forEach(clearFx);effects=[];a.charge=blastLight.intensity=0;
    a.panel.querySelector('h1').textContent=roomTypes[v].name;
    a.panel.querySelector('.exCode').textContent='0'+(v+1)+'  /  '+roomTypes[v].code+'   ·   '+(raidRooms[0].deck?'双层':'单层')
   }else inspectPick('action',a.action)
  }
  resetRoomView(a);a.dirty=true
 }else{
  if(key==='tier')a.action=0;
  a.actors.forEach((r,i)=>r.mesh.visible=i===a.tier);
  a.panel.querySelector('.fallOptions').hidden=a.action!==5;
  const fall=['Death','FallFront','FallLeft','FallRight','FallHead'][a.fall];
  const r=a.actors[a.tier],clip=['Idle','Walk','Run','Aim','Flinch',fall,'StrafeLeft','StrafeRight','Advance'][a.action];
  a.currentClip=clip;r.mixer.stopAllAction();r.actions[clip]?.reset().play();
  const rigRoot=r.mixer.getRoot?.()||r.mesh.children?.[0];
  const cc=rigRoot?.userData?.customChar;
  if(cc&&typeof syncCustomCharAction==='function'){cc.state='';syncCustomCharAction(cc,clip)}
  r.mixer.update(.001);
  a.panel.querySelector('h1').textContent=['港区守卫','中控精锐','重装首领'][a.tier];
  a.panel.querySelector('.exCode').textContent=['01  /  SHADOW ASSAULT','02  /  NIGHT-OPS GHOST','03  /  EOD JUGGERNAUT'][a.tier];
  syncInspectionCharButtons()
 }
 for(const k of ['tier','action','fall','idx','site'])a.panel.querySelectorAll('[data-'+k+']').forEach(b=>b.classList.toggle('lit',+b.dataset[k]===a[k]))
}
function inspectBlast(){
 const a=inspection;if(!a||a.charge>2.52)return;
 audioOn();sound(210,.55,.66,'triangle',28);sound(1600,.68,.52,'noise');
 detonate(new V(-.7,.32,cam.position.z-8),1.1);a.charge=3.2
}
// Preview the actual level and hinge transforms without stocking loot or charging a raid.
function inspectRoom(a,r,dt){
 const views=[[.1,3.57,-1.34,-2.2,1.43],[2.05,-.86,2.57,-3.66,1.03],
  [.83,2.94,3.65,1.18,1.21],[1.15,2.59,3.66,.68,1.11],
  [1.71,2.41,4.02,2.06,1.04],[.62,-1.17,3.52,.44,1.26]];
 const [x,z,gx,gz,h]=views[r.id];
 let level=r.deck||0;
 if(a.roomView===1){
  cam.position.set(r.x+x*r.flip,level+1.63,r.z+z);
  cam.lookAt(r.x+gx*r.flip,level+h,r.z+gz)
 }else{
  const f=r.fittings.find(q=>a.roomView===3?q.key==='cupboard':r.deck?['071','desk'].includes(q.key):q.key==='lower');
  level=f.level;
  const locker=f.kind==='cabinet';
  const length=locker?2.25:1.54,side=(locker?.73:.49)*r.flip;
  cam.position.set(f.x+Math.sin(f.yaw)*length+Math.cos(f.yaw)*side,
   level+1.57,f.z+Math.cos(f.yaw)*length-Math.sin(f.yaw)*side);
  cam.lookAt(f.x,f.h+.06,f.z);
  a.previewTime+=dt;
  if(a.previewTime>.32&&f.k!==1)slideFixture(f,dt)
 }
 cam.rotation.order='YXZ';cam.rotation.y+=a.orbit-.44;cam.rotation.x=clamp(cam.rotation.x+a.tilt-.23,-1.45,1.45);
 cam.fov=72/a.zoom;sky.position.copy(cam.position);
 a.previewFloor=level
}
function resetRoomView(a){
 a.previewTime=0;a.zoom=1;a.orbit=.44;a.tilt=.23;
 const r=raidRooms[0];
 if(a.site>=0){
  if(!r.deck&&a.roomView===3)a.roomView=2;
  a.panel.querySelector('[data-room-view="3"]').hidden=!r.deck;
  a.panel.querySelector('.exHelp').textContent=a.roomView?'拖动环视　 /　滚轮缩放　 /　双击复位　 /　再次点选可重播':'拖动环绕　 /　上下拖动俯瞰　 /　滚轮缩放　 /　双击复位';
  for(const f of r.fittings)if(f.kind!=='loose'){f.k=0;slideFixture(f,0)}
 }
 a.panel.querySelector('.exRoomView').hidden=a.site<0;
 a.panel.querySelectorAll('[data-room-view]').forEach(b=>b.classList.toggle('lit',+b.dataset.roomView===a.roomView))
}
function inspectionLoop(now){
 const a=inspection;if(!a)return;
 const dt=Math.min(.065,(now-a.last)*.001);a.last=now;elapsed+=dt;
 if(a.site>=0){
  const r=raidRooms[0],h=[3.45,4.56,4.46,6.45,3.18,6.13][a.site];
  if(a.roomView)inspectRoom(a,r,dt);
  else{
  const dist=(r.id===3||r.id===5?25:r.deck?22.5:20.5)*Math.max(1,1.56/cam.aspect)/a.zoom,flat=dist*Math.cos(a.tilt);
  cam.position.set(r.x+flat*Math.sin(a.orbit),Math.max(.45,h+dist*Math.sin(a.tilt)),r.z+flat*Math.cos(a.orbit));
  cam.lookAt(r.x,h-.4,r.z);sky.position.copy(cam.position);cam.fov=46;
  }
  cam.setViewOffset(innerWidth,innerHeight,-innerWidth*.157,0,innerWidth,innerHeight);
  renderRaid();cam.clearViewOffset();a.frame=requestAnimationFrame(inspectionLoop);return
 }
 a.actors[a.tier].mixer.update(dt);a.hero.rotation.y=Math.PI+a.angle;
 const r=a.actors[a.tier];
 const progress=a.action===5?clamp(((r.actions[a.currentClip]?.time||0)-.23)*2.2,0,1):0;
 a.focus=mix(a.focus||0,progress,1-Math.exp(-dt*9));
 fitBodyShadow(r.shadow,a.currentClip,a.focus);
 const [dx,dz]=fallPaths[a.currentClip]||[0,0];
 a.hero.position.x=mix(a.hero.position.x,(dx*Math.cos(a.angle)+dz*Math.sin(a.angle))*.42*a.focus,1-Math.exp(-dt*13));
 const c=a.camera;c.aspect=cam.aspect;c.position.set(0,1.25+a.focus*1.14,(3.89-.21*a.focus)/a.zoom);c.lookAt(0,.915-.56*a.focus+Math.max(0,1-1/a.zoom)*.84,0);c.updateProjectionMatrix();
 c.setViewOffset(innerWidth,innerHeight,-innerWidth*.157,0,innerWidth,innerHeight);
 if(a.charge>0){tickFX(dt);a.charge-=dt;a.dirty=true}
 if(a.dirty||now-(a.paint||0)>160){
  if(a.charge<=0&&effects.length){effects.forEach(clearFx);effects=[];blastLight.intensity=0}
  a.paint=now;a.dirty=false;renderRaid(a.deck)
 }
 renderer.render(a.stage,c);a.frame=requestAnimationFrame(inspectionLoop)
}
function endInspection(shootNow=false){
 const a=inspection;if(!a)return;inspection=null;cancelAnimationFrame(a.frame);
 if(a.site>=0){cam.clearViewOffset();buildMap(save.map)}
 a.stage.traverse(o=>o.skeleton?.dispose());a.deck.dispose();a.bg.geometry.dispose();a.bg.material.dispose();a.panel.remove();
 weaponGroup.visible=true;effects.forEach(clearFx);effects=[];blastLight.intensity=0;leave();
 if(shootNow)trial(save.kit,0,save.fits[save.kit][0])
}
