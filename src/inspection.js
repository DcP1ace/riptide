// Standalone character inspection. Never charges a deployment or edits the stash.
let inspection=null;
function inspectActors(){
 if(mode!=='home')return;
 if(!glbBank.characters)return toast('当前版本未载入角色模型');
 try{if(!renderer)initWorld()}catch(err){console.error(err);return toast('请开启浏览器图形加速')}
 resetKeys();mode='inspect';$('modal').hidden=$('home').hidden=hud.hidden=true;view.hidden=false;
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
 stage.add(new T.HemisphereLight(0xffffff,0x707e89,1.18));
 for(let [x,y,z,col,k] of [[-2,3,3,0xffdead,2.2],[2,2,-2,0x96d9ff,2.3],[-2,1,-1,0xff873e,2.1]]){
  const l=new T.DirectionalLight(col,k);l.position.set(x,y,z);stage.add(l)
 }
 const a=inspection={panel,stage,camera,hero,deck,bg,tier:1,action:0,idx:0,angle:-.57,zoom:1,grab:null,last:performance.now(),frame:0,actors:[],charge:0};
 for(let i=0;i<3;i++){
  const rig=buildRiggedEnemy(i>0,i===2);rig.mesh.traverse(o=>applyRigLod(o,2));hero.add(rig.mesh);a.actors.push(rig);
  activeMixers.splice(activeMixers.indexOf(rig.mixer),1)
 }
 for(const e of foes)e.mesh.traverse(o=>o.skeleton?.dispose());
 foes=[];mobGroup.clear();activeMixers.length=0;effects.forEach(clearFx);effects=[];fxGroup.clear();
 flameLight.intensity=blastLight.intensity=elapsed=0;weaponGroup.visible=false;skillGroup.visible=false;
 const btns=(names,key)=>names.map((n,i)=>'<button data-'+key+'="'+i+'" onclick="inspectPick(\''+key+'\','+i+')">'+n+'</button>').join('');
 panel.innerHTML='<div class="exHead"><span class="bars"></span> RIPTIDE　 /　FIELD INTEL　 <b>02.2</b><button onclick="endInspection()">返回大厅　×</button></div>'+
 '<div class="exBody"><div class="exCode"></div><h1></h1><div class="exOptions">'+btns(['港区守卫','中控精锐','重装首领'],'tier')+'</div>'+
 '<h4>骨骼动作</h4><div class="exOptions">'+btns(['待机','巡逻','冲刺','瞄准','受击','倒地'],'action')+'</div>'+
 '<h4>战区光照</h4><div class="exOptions">'+btns(mapDefs.map(m=>m.name),'idx')+'</div>'+
 '<div class="exDemo"><button onclick="inspectBlast()">爆炸演示</button><button onclick="endInspection(true)">免费试射　↗</button></div></div>'+
 '<div class="exHelp">拖动旋转　 /　滚轮缩放　 /　双击复位</div>';
 panel.onpointerdown=e=>{if(e.target.closest('button'))return;panel.setPointerCapture(e.pointerId);a.grab=e.clientX};
 panel.onpointermove=e=>{if(a.grab==null)return;a.angle+=(e.clientX-a.grab)*.013;a.grab=e.clientX};
 panel.onlostpointercapture=()=>a.grab=null;
 panel.onwheel=e=>{if(!e.target.closest('.exBody'))a.zoom=clamp(a.zoom*Math.exp(-e.deltaY*.0012),.88,2.75)};
 panel.ondblclick=e=>{if(!e.target.closest('button')){a.angle=-.57;a.zoom=1}};
 inspectPick('idx',save.map);inspectPick('tier',1);resize();inspectionLoop(performance.now())
}
function inspectPick(key,v){
 const a=inspection;a[key]=v;
 if(key==='idx'){
  buildMap(v);mirrorLast=-1;a.stage.environment=scene.environment;
  cam.position.set(0,1.25,start.z-.72);cam.rotation.set(-.072,0,0);cam.fov=58;cam.updateProjectionMatrix();sky.position.copy(cam.position);
  a.dirty=true
 }else{
  if(key==='tier')a.action=0;
  a.actors.forEach((r,i)=>r.mesh.visible=i===a.tier);
  const r=a.actors[a.tier],clip=['Idle','Walk','Run','Aim','Flinch','Death'][a.action];
  r.mixer.stopAllAction();r.actions[clip]?.reset().play();r.mixer.update(.001);
  a.panel.querySelector('h1').textContent=['港区守卫','中控精锐','重装首领'][a.tier];
  a.panel.querySelector('.exCode').textContent=['01  /  HARBOR GUARD','02  /  NIGHT RECON','03  /  HEAVY WARDEN'][a.tier]
 }
 for(const k of ['tier','action','idx'])a.panel.querySelectorAll('[data-'+k+']').forEach(b=>b.classList.toggle('lit',+b.dataset[k]===a[k]))
}
function inspectBlast(){
 const a=inspection;if(!a||a.charge>2.52)return;
 audioOn();sound(210,.55,.66,'triangle',28);sound(1600,.68,.52,'noise');
 detonate(new V(-.7,.32,cam.position.z-8),1.1);a.charge=3.2
}
function inspectionLoop(now){
 const a=inspection;if(!a)return;
 const dt=Math.min(.065,(now-a.last)*.001);a.last=now;elapsed+=dt;
 a.actors[a.tier].mixer.update(dt);a.hero.rotation.y=Math.PI+a.angle;
 const c=a.camera;c.aspect=cam.aspect;c.position.set(0,1.25,3.69/a.zoom);c.lookAt(0,.96+Math.max(0,1-1/a.zoom)*.84,0);c.updateProjectionMatrix();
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
 a.stage.traverse(o=>o.skeleton?.dispose());a.deck.dispose();a.bg.geometry.dispose();a.bg.material.dispose();a.panel.remove();
 weaponGroup.visible=true;effects.forEach(clearFx);effects=[];blastLight.intensity=0;leave();
 if(shootNow)trial(save.kit,0,save.fits[save.kit][0])
}
