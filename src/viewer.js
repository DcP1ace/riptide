let studio,turn=-1.30,tilt=.067;
const thumbs=new Map();
function getStudio(){
 if(studio)return studio;
 const render=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 render.outputEncoding=T.sRGBEncoding;render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=.92;
 const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
 if(typeof buildEnvIBL==='function')stage.environment=buildEnvIBL(render,0xdcf0ff,0x6fa9cc,0x152028,0xffad66);
 camera.position.set(0,0,4);const pivot=group(stage);
 stage.add(new T.HemisphereLight(0xdaf0ff,0x8e99a4,2.1));
 for(const [x,y,z,col,k] of [[-1.2,2.2,2.1,0xe6f3ff,3.9],[1.3,1.1,-1.1,0xffcb9c,4.4],[-1.1,-1,.6,0x7ac4ff,1.65]]){
 let l=new T.DirectionalLight(col,k);l.position.set(x,y,z);stage.add(l)
 }
 studio={render,stage,camera,pivot,canvas:render.domElement,paint:null};return studio
}
function poseRig(yaw,pitch,w,h,span){
 const {render,stage,camera,pivot,canvas}=getStudio();
 pivot.rotation.set(pitch,yaw,0,'XYZ');
 let aspect=w/h;
 if(canvas.width!==w||canvas.height!==h)render.setSize(w,h,false);
 camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-span/2;
 camera.updateProjectionMatrix();render.render(stage,camera)
}
function loadRig(model){
 let {pivot}=getStudio();
 if(pivot.children.length)disposeGun(pivot.children[0]);
 const box=new T.Box3().setFromObject(model);
 model.position.copy(box.getCenter(new V())).negate();pivot.add(model);
 return box.getSize(new V())
}
function componentArt(it){
 if(!it.choice&&it.slot===2)return '<span class="emptyPart">—</span>';
 if(!thumbs.has(it.id)){
 try{
 let mesh=partMesh(it.slot,it.choice);
 const wrapper=new T.Group();wrapper.add(mesh);batch(wrapper);
 let size=loadRig(wrapper);
 poseRig(it.slot===0?-1.02:-1.16,.25,264,160,Math.max(size.y+.25*size.x,(size.z+.45*size.x)/1.65)*1.22);
 thumbs.set(it.id,studio.canvas.toDataURL())
 }catch{return icon('gear')}
 }
 return '<img class="modIcon" draggable="false" alt="" src="'+thumbs.get(it.id)+'">'
}
function previewGun(i,fit){
 const host=$('rigScene');if(!host)return;
 try{
 const size=loadRig(gunModel(i,fit,true)),{canvas}=studio;
 host.append(canvas);
 const paint=()=>{
 if(!host.isConnected||canvas.parentNode!==host)return;
 const w=host.clientWidth,h=host.clientHeight;if(!h||!w)return;
 poseRig(turn,tilt,w*2,h*2,Math.max(size.y*1.12,(size.z+.14)*h/w))
 };
 studio.paint=paint;paint();let dragId=null,px=0,py=0;
 canvas.onpointerdown=e=>{px=e.clientX;py=e.clientY;dragId=e.pointerId;canvas.setPointerCapture(dragId)};
 canvas.onpointermove=e=>{if(e.pointerId!==dragId)return;
 turn+=(e.clientX-px)*.012;tilt=clamp(tilt+(e.clientY-py)*.012,-1.2,1.2);px=e.clientX;py=e.clientY;paint()};
 canvas.onlostpointercapture=()=>dragId=null;
 canvas.ondblclick=()=>{turn=-1.30;tilt=.067;studio.camera.zoom=1;studio.camera.updateProjectionMatrix();paint()};
 studio.observer?.disconnect();studio.observer=new ResizeObserver(paint);studio.observer.observe(host)
 }catch{host.innerHTML=rifle(i)}
}
function scopeOverlay(c,W,H,k){
 if(!k||ads<.65)return;
 const curModel=typeof models!=='undefined'&&typeof p==='object'&&p?models[weapon?3:p.kit]:null;
 if(k===1&&curModel?.userData?.has3DReticle)return;
 c.save();c.translate(W/2,H/2);c.globalAlpha=clamp((ads-.65)/.26,0,1);
 const line=(x,y,a,b,color,width=1.5)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()};
 const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 if(k===1){
 let lens=c.createRadialGradient(-7,-8,2,0,0,34);
 lens.addColorStop(0,'#7cf3ff10');lens.addColorStop(.78,'#359bb816');lens.addColorStop(1,'#0000');
 dot(0,0,34,lens);
 for(const [w,col] of [[3.6,'#ff381f38'],[1.45,'#ff4b30']]){
 c.strokeStyle=col;c.lineWidth=w;
 for(let j=0;j<4;j++){
 let a=j*Math.PI/2;
 c.beginPath();c.arc(0,0,17.5,a-.31,a+.31);c.stroke();
 c.beginPath();c.moveTo(Math.cos(a)*17.5,Math.sin(a)*17.5);c.lineTo(Math.cos(a)*22.5,Math.sin(a)*22.5);c.stroke()
 }
 }
 dot(0,9.5,.95,'#ff5a3cc4');
 let halo=c.createRadialGradient(0,0,.6,0,0,10.5);
 halo.addColorStop(0,'#ff422682');halo.addColorStop(.42,'#ff32182e');halo.addColorStop(1,'#ff281000');
 dot(0,0,10.5,halo);dot(0,0,2.2,'#ff3d24');dot(0,0,.95,'#ffe8e0')
 }else{
 const r=Math.min(W,H)*(k===3?.385:.42);
 const eyeX=typeof p==='object'&&p?clamp(((p.swayX||0)*880+(p.strafeTilt||0)*220-(p.vmRoll||0)*82),-r*.15,r*.15):0;
 const eyeY=typeof p==='object'&&p?clamp((-(p.swayY||0)*880+((p.vmPitch||0)*145+(p.recoil||0)*13)),-r*.15,r*.15):0;
 c.beginPath();c.rect(-W/2,-H/2,W,H);c.arc(0,0,r,0,Math.PI*2,true);c.fillStyle=k===3?'#02070af7':'#040a0dd8';c.fill('evenodd');
 let glass=c.createRadialGradient(eyeX*1.3,eyeY*1.3,r*.46,0,0,r);
 glass.addColorStop(0,'#4598aa00');glass.addColorStop(.78,'#37768c1e');glass.addColorStop(.92,'#04101798');glass.addColorStop(1,'#00070be8');
 dot(0,0,r,glass);
 if(Math.hypot(eyeX,eyeY)>.6){
  let shadow=c.createRadialGradient(eyeX*1.85,eyeY*1.85,r*.66,0,0,r*1.02);
  shadow.addColorStop(0,'#0000');shadow.addColorStop(.82,'#01060942');shadow.addColorStop(1,'#010508d8');
  dot(0,0,r,shadow)
 }
 c.lineCap='round';
 c.beginPath();c.arc(-eyeX*.22,-eyeY*.22,r*.91,-2.56,-1.74);c.strokeStyle='#7ef0ff1c';c.lineWidth=r*.052;c.stroke();
 c.beginPath();c.arc(-eyeX*.22,-eyeY*.22,r*.942,-2.62,-1.68);c.strokeStyle='#b8f8ff32';c.lineWidth=1.5;c.stroke();
 c.beginPath();c.arc(eyeX*.18,eyeY*.18,r*.895,.48,1.08);c.strokeStyle=k===3?'#68ffd818':'#ff9f681a';c.lineWidth=r*.036;c.stroke();
 c.lineCap='butt';
 c.beginPath();c.arc(0,0,r+4,0,Math.PI*2);c.lineWidth=14;c.strokeStyle='#0a1116';c.stroke();
 c.beginPath();c.arc(0,0,r-2,0,Math.PI*2);c.lineWidth=4.5;c.strokeStyle='#18242c';c.stroke();
 c.beginPath();c.arc(0,0,r-6.5,0,Math.PI*2);c.lineWidth=1.4;c.strokeStyle='#3d5562b0';c.stroke();
 const ink='#0e1418f2';
 if(k===2){
 for(const s of [-1,1]){
 line(s*33,0,s*r,0,ink,1.25);line(s*r*.67,0,s*r,0,ink,4.4);
 for(let a=3;a<=8;a++)line(s*a*r/12,-(a%2?3:6.5),s*a*r/12,a%2?3:6.5,ink,1.1)
 }
 line(0,33,0,r,ink,1.25);line(0,r*.67,0,r,ink,4.4);line(0,-33,0,-r*.72,'#0e1418b5',1.05);
 for(let a=3;a<=8;a++)line(-(a%2?3:6.5),a*r/12,a%2?3:6.5,a*r/12,ink,1.1);
 c.lineCap='round';
 for(const [w,col] of [[5.4,'#ff582236'],[2.15,'#ff632b']]){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,24,-Math.PI*1.31,Math.PI*.31);c.stroke()
 }
 c.lineCap='butt';
 line(-31,0,-24,0,'#ff632b',1.6);line(24,0,31,0,'#ff632b',1.6);
 let glow=c.createRadialGradient(0,0,.5,0,0,8);
 glow.addColorStop(0,'#ff4e2268');glow.addColorStop(1,'#ff4e2200');
 dot(0,0,8,glow);dot(0,0,2,'#ff5626');dot(0,0,.9,'#ffe6dc');
 for(const [y,sz] of [[11,1.25],[20,1.15],[30,1.05]])dot(0,y,sz,'#ff6832d8')
 }else{
 for(let j=0;j<4;j++){
 c.save();c.rotate(j*Math.PI/2);
 line(0,11,0,r,ink,1.15);line(0,r*(j===2?.82:.7),0,r,ink,j===2?3.2:4.8);
 for(let a=1;a<=9;a++)if(j!==2||a<=6){
 let u=a*r/14,w=a%2?2.8:6.6;
 line(-w,u,w,u,ink,j===2?.9:1.1)
 }
 c.restore()
 }
 c.fillStyle='#0e1519cc';c.font='bold 10px Consolas,Arial';c.textAlign='center';
 for(const m of [2,4,6]){let u=m*r/14;c.fillText(m,-u,13);c.fillText(m,u,13);c.fillText(m,12,u+3.5)}
 for(let j=1;j<=4;j++){
 let y=j*2*r/14,span=j*6.5+4;
 line(-span,y,span,y,ink,1);dot(-span-6,y,1.1,ink);dot(span+6,y,1.1,ink)
 }
 let glow=c.createRadialGradient(0,0,.5,0,0,9.5);
 glow.addColorStop(0,'#ff3e2264');glow.addColorStop(1,'#ff3e2200');dot(0,0,9.5,glow);
 for(const [w,col] of [[3.5,'#ff3a2040'],[1.35,'#ff4e30']]){
 line(-9,0,-2.6,0,col,w);line(2.6,0,9,0,col,w);line(0,-9,0,-2.6,col,w);line(0,2.6,0,9,col,w)
 }
 dot(0,0,1.35,'#ff5536');dot(0,0,.7,'#ffe8e0')
 }
 const tag=(x,y,s,col)=>{
 c.fillStyle='#040d12b8';c.fillRect(x-44,y-12,88,17);
 c.strokeStyle='#6ad9ef38';c.lineWidth=1;c.strokeRect(x-44,y-12,88,17);
 c.fillStyle=col;c.font='bold 11.5px Consolas,"Microsoft YaHei"';c.textAlign='center';c.fillText(s,x,y+.5)
 };
 tag(-r*.32,r*.79,k===3?'4×  远山 FFP':'2×  棱镜瞄具','#9ef4ff');
 tag(r*.32,r*.79,k===3?'MIL · 300M':'BDC · 100M','#cbe7efbb')
 }
 c.restore()
}
