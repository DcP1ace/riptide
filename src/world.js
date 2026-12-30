let renderer,scene,cam,light,hemi,sky,ground,world,fxGroup,mobGroup,weaponGroup,cloudMat,loadedMap=-1;
const envMaps=[];
function buildEnvIBL(ren,topHex=0xdcf0ff,midHex=0x8fb6cc,botHex=0x232d33,rimHex=0xffbe82){
if(!ren||!T.PMREMGenerator)return null;
const pmrem=new T.PMREMGenerator(ren),probe=new T.Scene();
probe.background=new T.Color(midHex);
const addPanel=(hex,mult,x,y,z,sx,sy,sz)=>{
const c=new T.Color(hex).multiplyScalar(mult),m=new T.Mesh(geom.box,new T.MeshBasicMaterial({color:c}));
m.position.set(x,y,z);m.scale.set(sx,sy,sz);probe.add(m);return m.material
};
const tempMats=[
addPanel(topHex,2.4,0,14,0,28,1,28),
addPanel(0xffffff,3.3,-11,9,10,9,6,1),
addPanel(rimHex,2.7,12,6,-10,9,6,1),
addPanel(midHex,1.7,-13,3,-8,1,8,14),
addPanel(topHex,1.8,11,4,11,1,7,12),
addPanel(botHex,.75,0,-12,0,30,1,30)
];
const envTex=pmrem.fromScene(probe,.04).texture;
tempMats.forEach(m=>m.dispose());pmrem.dispose();
return envTex
}
if(typeof window!=='undefined'){
window.__RIPTIDE_3D__={
get renderer(){return renderer},
get scene(){return scene},
get studio(){return typeof studio!=='undefined'?studio:null},
get glb(){return typeof glbBank!=='undefined'?glbBank:null},
get mixers(){return typeof activeMixers!=='undefined'?activeMixers:[]}
}}
const view=$('view'),hud=$('hud'),ctx=hud.getContext('2d'),solids=[],spawns=[],exits=[{x:-44,z:-47,name:'西岸栈桥'},{x:46,z:10,name:'东侧闸口'}],core={x:0,z:-9},start={x:0,z:49};
const mapDefs=[
{
id:0,num:'01',name:'雾港码头',en:'FOGHAVEN',time:'08:00',code:'FOGHAVEN / 08:00',
summary:'晨雾笼罩的集装箱深水港区，三座大型库房与高密箱阵交错出多向迂回走廊。',
hazard:'海雾中距 · 集装箱迷宫与三库夹角',
start:{x:0,z:49},core:{x:0,z:-9},
exits:[{x:-44,z:-47,name:'西岸栈桥'},{x:46,z:10,name:'东侧闸口'}],
relays:[{x:-32,z:16,name:'A库中继站'},{x:32,z:-23,name:'B库中继站'}],
sabotage:{x:0,z:-13,name:'中控军火架'},bossPos:{x:2.5,z:-9},
guards:[[0,22],[19,30],[-31,12],[-28,34],[36,7],[-9,-5,1],[5,-13,1],[0,-21],[30,-21],[-29,-29],[12,-41],[40,-35],[-44,-10],[20,-14]],
hardGuards:[[26,29],[-20,24],[7,8,1],[-14,-35,1],[37,16,1],[27,-30,1]],
labels:[[-32,16,'A 仓库'],[32,-23,'B 仓库'],[0,-3,'中控站','#ff9149'],[-44,-40,'西岸栈桥','#65ffcc'],[42,17,'东侧闸口','#65ffcc'],[0,55,'南入口'],[0,-54,'北堆场']],
footprints:[[0,-7,22,18],[-32,16,20,19],[32,-23,20,19],[-12,42,3.3,10],[-21,35,10,3.3],[-32,40,10,3.3],[12,40,3.3,10],[31,35,10,3.3],[13,21,10,3.3],[33,24,10,3.3],[-39,-2,10,3.3],[-30,-15,3.3,10],[16,-27,3.3,10],[0,-32,10,3.3],[34,-44,10,3.3]],
theme:{bg:'#b7c8ce',fog:'#a3b7c2',fogDensity:.0093,groundHex:'#707778',mapFloor:'#24383f',mapWall:'#586f77',cardBg:'#32454c',accent:'#ff9149'}
},
{
id:1,num:'02',name:'潮汐炼厂',en:'TIDAL REFINERY',time:'18:40',code:'TIDAL REFINERY / 18:40',
summary:'落日余晖笼罩的海湾重油裂解厂，球罐群与高耸分馏塔交错出立体管廊火力线。',
hazard:'夕照逆光 · 球罐盲区与长距管廊',
start:{x:0,z:48},core:{x:0,z:-6},
exits:[{x:4,z:-49,name:'北侧管廊闸口'},{x:-45,z:-4,name:'西岸卸油台'}],
relays:[{x:-32,z:14,name:'西裂解中继站'},{x:32,z:-20,name:'东计量中继站'}],
sabotage:{x:0,z:-11,name:'裂解阀军火堆'},bossPos:{x:0,z:9},
guards:[[0,24],[15,28],[-18,28],[-32,10],[27,16],[-15,4],[15,5],[-4,-9,1],[5,-8,1],[0,-21],[-27,-19],[32,-16],[-28,-35],[16,-36],[38,-32]],
hardGuards:[[-26,33],[26,28],[-10,14,1],[11,-14,1],[-16,-31,1],[32,-33,1]],
labels:[[0,-2,'裂解主控','#ff9d47'],[-32,14,'西压缩站'],[32,-20,'东计量站'],[-33,-32,'西球罐区'],[32,34,'东储油区'],[4,-42,'北侧管廊闸口','#65ffcc'],[-42,3,'西岸卸油台','#65ffcc'],[0,54,'南进油口']],
footprints:[[0,-6,24,18],[-32,14,18,16],[32,-20,18,16],[-38,-22,5.6,5.6],[-38,-38,5.6,5.6],[-24,-42,5.6,5.6],[16,-42,5.6,5.6],[32,-44,5.6,5.6],[38,22,5.6,5.6],[38,38,5.6,5.6],[24,42,5.6,5.6],[-20,-24,4.4,4.4],[-20,-34,4.4,4.4],[20,14,4.4,4.4],[20,24,4.4,4.4],[-24,38,10,3.3],[28,4,10,3.3],[20,-32,10,3.3]],
theme:{bg:'#c87d55',fog:'#b86b49',fogDensity:.0091,groundHex:'#766358',mapFloor:'#31231e',mapWall:'#886552',cardBg:'#472c22',accent:'#ff9d47'}
},
{
id:2,num:'03',name:'断桥货运站',en:'BROKEN RAILYARD',time:'22:15',code:'BROKEN RAILYARD / 22:15',
summary:'深夜探照灯下的废弃编组站，坍塌高架桥墩与装甲货运列车构成紧凑巷战走廊。',
hazard:'夜战强光 · 列车窄巷与断桥掩体',
start:{x:0,z:49},core:{x:0,z:-10},
exits:[{x:-46,z:-4,name:'西侧隧道口'},{x:46,z:-32,name:'东站货运月台'}],
relays:[{x:-39,z:-24,name:'西信号楼终端'},{x:39,z:18,name:'东货运台终端'}],
sabotage:{x:0,z:-14.5,name:'调度室弹药柜'},bossPos:{x:0,z:6},
guards:[[0,29],[-19,33],[19,29],[-33,24],[34,28],[-18,12],[18,12],[-3,-12,1],[3,-12,1],[-19,-16],[19,-16],[-39,-28],[0,-29],[-20,-42],[35,-30]],
hardGuards:[[-8,19],[9,19],[-32,-8,1],[33,-6,1],[-6,-38,1],[20,-40,1]],
labels:[[0,-6,'铁路调度所','#6cc4ff'],[-39,-24,'西信号楼'],[39,18,'东货运站'],[0,9,'断桥塌陷区'],[-26,18,'西编组线'],[26,-22,'东编组线'],[-43,3,'西侧隧道口','#65ffcc'],[42,-25,'东站货运月台','#65ffcc'],[0,55,'南道口']],
footprints:[[0,-10,18,16],[-39,-24,16,16],[39,18,16,16],[-26,34,3.4,11],[-26,17,3.4,11],[-26,-12,3.4,11],[-26,-38,3.4,11],[-12,30,3.4,11],[-12,-28,3.4,11],[12,26,3.4,11],[12,-30,3.4,11],[26,35,3.4,11],[26,-12,3.4,11],[26,-32,3.4,11],[-39,6,3.8,4.8],[-19,6,3.8,4.8],[19,6,3.8,4.8],[45,6,3.8,4.8]],
theme:{bg:'#172638',fog:'#192a3d',fogDensity:.0086,groundHex:'#4f5d6e',mapFloor:'#16222f',mapWall:'#56718a',cardBg:'#1a293a',accent:'#6cc4ff'}
},
{
id:3,num:'04',name:'孤岛雷达站',en:'AEGIS ATOLL',time:'05:50',code:'AEGIS ATOLL / 05:50',
summary:'破晓海雾中的礁石悬崖雷达基地，穹顶天线阵、混凝土地堡与停机坪构成开阔高地战。',
hazard:'海雾破晓 · 高地开阔射界与地堡群',
start:{x:0,z:48},core:{x:0,z:-8},
exits:[{x:37,z:-40,name:'停机坪撤离点'},{x:-44,z:38,name:'南岸快艇点'}],
relays:[{x:-34,z:-16,name:'西阵列中继台'},{x:34,z:14,name:'东遥测中继台'}],
sabotage:{x:0,z:-13,name:'雷达主控电源柜'},bossPos:{x:0,z:-27},
guards:[[0,31],[-19,28],[19,29],[-35,25],[36,27],[-10,17],[10,16],[-25,-2],[27,1],[-4,-10,1],[4,-10,1],[-34,-20],[28,-10],[-14,-31],[14,-31],[28,-35]],
hardGuards:[[-28,10],[22,12],[-15,-12,1],[15,-14,1],[-26,-34,1],[4,-40,1]],
labels:[[0,-4,'神盾主地堡','#5ef2c8'],[-34,-16,'西阵列站'],[34,14,'东遥测站'],[-34,24,'南穹顶阵'],[0,-32,'北崖雷达坪'],[37,-33,'停机坪撤离点','#65ffcc'],[-41,45,'南岸快艇点','#65ffcc'],[0,54,'南岸登陆坡']],
footprints:[[0,-8,22,18],[-34,-16,18,16],[34,14,18,16],[-34,18,5.2,5.2],[32,-16,5.2,5.2],[-20,-38,5.2,5.2],[16,-40,5.2,5.2],[-16,14,4.6,3.8],[16,22,4.6,3.8],[-18,-22,4.6,3.8],[18,-22,4.6,3.8],[-26,36,10,3.3],[28,36,10,3.3],[-38,-38,10,3.3],[22,-4,3.3,10]],
theme:{bg:'#adc7cc',fog:'#9dbbc2',fogDensity:.0085,groundHex:'#73807a',mapFloor:'#1e343a',mapWall:'#648387',cardBg:'#243c43',accent:'#5ef2c8'}
}
];
function currentMap(idx=save?.map||0){return mapDefs[idx]||mapDefs[0]}
function syncMapMeta(idx=save?.map||0){
const m=currentMap(idx);
Object.assign(start,m.start);Object.assign(core,m.core);
exits.splice(0,exits.length,...m.exits.map(e=>({...e})));
if(loadedMap!==-1&&loadedMap!==m.id&&(typeof mode==='undefined'||mode==='home')){
solids.length=0;spawns.length=0;if(typeof grid!=='undefined')grid.length=0;loadedMap=-1}
return m}
syncMapMeta(save?.map||0);
let seed=7893;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
// Lower only the 3D buffer under sustained load. Keep the HUD at native resolution.
let renderScale=1,frameWindow=0,frameCount=0;
function pixelBudget(){
 return (save.quality?Math.min(devicePixelRatio,1.45,1700/innerWidth):Math.min(1,1150/innerWidth))*renderScale
}
function paceScene(d){
 if(mode!=='play'||elapsed<1||d>.09||document.hidden){
  frameWindow=frameCount=0;return
 }
 frameWindow+=d;frameCount++;
 if(frameWindow<1.6)return;
 const fps=frameCount/frameWindow;
 frameWindow=frameCount=0;
 const next=fps<49?Math.max(.72,renderScale-.14):fps>69?Math.min(1,renderScale+.07):renderScale;
 if(Math.abs(next-renderScale)<.001)return;
 renderScale=next;renderer.setPixelRatio(pixelBudget())
}
function resize(){
if(!renderer)return;
renderScale=1;frameWindow=frameCount=0;renderer.setPixelRatio(pixelBudget());renderer.setSize(innerWidth,innerHeight,false);
renderer.shadowMap.enabled=!!save.quality;
cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
hud.width=innerWidth*devicePixelRatio;hud.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
}
addEventListener('resize',resize);
function group(parent,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
const geom={box:new T.BoxGeometry(),rod:new T.CylinderGeometry(.5,.5,1,12),orb:new T.SphereGeometry(.5,10,8),cone:new T.ConeGeometry(.5,1,8),rock:cliffGeometry()},mats=new Map(),bmats=new Map();
function mat(color){
if(color.isMaterial)return color;
if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));
return mats.get(color)}
function bmat(color){
if(!bmats.has(color))bmats.set(color,new T.MeshBasicMaterial({color}));
return bmats.get(color)}
function piece(parent,shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
const mesh=new T.Mesh(geom[shape],mat(c));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.set(rx,ry,rz);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh}
const cube=(p,...a)=>piece(p,'box',...a),rod=(p,...a)=>piece(p,'rod',...a),ball=(p,...a)=>piece(p,'orb',...a),basic=color=>new T.MeshBasicMaterial({color});
function tex(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t}
function gritty(base,n,asphalt=false){
let t=tex(n,n,(c,w,h)=>{c.fillStyle=base;c.fillRect(0,0,w,h);
for(let i=0;i<5000;i++){c.fillStyle=rand()<.5?'#00000006':'#ffffff05';c.fillRect(rand()*n,rand()*n,rand()*n*.095,rand()*n*.022)}
let im=c.getImageData(0,0,n,n);for(let i=0;i<im.data.length;i+=4){let f=(rand()-.5)*(asphalt?39:19);for(let j=0;j<3;j++)im.data[i+j]+=f}c.putImageData(im,0,0);
if(asphalt){c.strokeStyle='#242b2e77';c.lineWidth=2;c.strokeRect(1,1,n-2,n-2);for(let j=0;j<20;j++){let x=rand()*n,y=rand()*n;c.beginPath();c.moveTo(x,y);for(let k=0;k<8;k++)c.lineTo(x+=rand()*15-5,y+=rand()*18-8);c.stroke()}}
});t.wrapS=t.wrapT=T.RepeatWrapping;return t}
// Combine fixed parts, retaining their vertex colors and scaled UVs.
function batch(root,grain=false){
root.updateMatrixWorld(true);let inv=root.matrixWorld.clone().invert(),sets=new Map();
root.traverse(o=>{if(!o.isMesh||!o.visible||o.material.map||!o.material.isMeshLambertMaterial)return;let key=grain?1:0;
if(!sets.has(key))sets.set(key,{pos:[],norm:[],col:[],uv:[],indices:[],parts:[]});
let b=sets.get(key),geo=o.geometry,attr=geo.attributes,offset=b.pos.length/3,co=o.material.color,mt=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(mt),v=new V();
for(let i=0;i<attr.position.count;i++){
v.fromBufferAttribute(attr.position,i).applyMatrix4(mt);b.pos.push(v.x,v.y,v.z);
let nx=attr.normal.getX(i),ny=attr.normal.getY(i);
v.fromBufferAttribute(attr.normal,i).applyNormalMatrix(nm);b.norm.push(v.x,v.y,v.z);b.col.push(co.r,co.g,co.b);
if(grain)b.uv.push(attr.uv.getX(i)*(nx?o.scale.z:o.scale.x)*.45,attr.uv.getY(i)*(ny?o.scale.z:o.scale.y)*.45)}
if(geo.index){for(let i of geo.index.array)b.indices.push(offset+i)}else for(let i=0;i<attr.position.count;i++)b.indices.push(offset+i);
b.parts.push(o)});
for(let b of sets.values()){let g=new T.BufferGeometry();for(let [key,x,k] of [['position',b.pos,3],['normal',b.norm,3],['color',b.col,3],['uv',b.uv,2]])if(x.length)g.setAttribute(key,new T.Float32BufferAttribute(x,k));g.setIndex(b.indices);
let m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,map:grain?surface:null}));m.castShadow=m.receiveShadow=true;if(grain)m.material.onBeforeCompile=wallShader;root.add(m);for(let o of b.parts)o.removeFromParent();m.userData.merged=true}
return root}
let surface,shadowMat,poolMat,signs=new Map();
function label(x,y,z,w,h,s,bg='#233939',fg='#e5e6d7',angle=0){
let key=s+bg+fg;if(!signs.has(key))signs.set(key,new T.MeshLambertMaterial({map:tex(512,128,c=>{c.fillStyle=bg;c.fillRect(0,0,512,128);c.fillStyle=fg;c.font='900 88px Arial';c.textAlign='center';c.fillText(s,256,96,476);for(let i=0;i<4000;i++){c.fillStyle='#16232725';c.fillRect(rand()*512,rand()*128,rand()*5,rand()*5)}})}));
let obj=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key));obj.position.set(x,y,z);obj.rotation.y=angle;world.add(obj);return obj}
function shade(parent,x,z,w,d){let sh=new T.Mesh(flat,shadowMat);sh.rotation.x=-Math.PI/2;sh.position.set(x,.024,z);sh.scale.set(w,d,1);parent.add(sh);return sh}
const flat=new T.PlaneGeometry(),sharedGeoms=new Set([...Object.values(geom),flat]);
function block(x,z,w,d,h,color,bottom=0){
let b={x,z,w,d,h:h+bottom,lo:bottom,l:x-w/2,r:x+w/2,t:z-d/2,b:z+d/2};solids.push(b);
if(bottom===0&&w>1&&d>1)shade(world,x,z,w+3,d+3);
return cube(world,color,x,bottom+h/2,z,w,h,d)}
const steel=0x3a4a4e,yellow=0xe3a04a,lightgrey=0xabb6af,rust=0xb15332;
function container(x,z,col,rot=false,stack=false){
let w=rot?3.3:10,d=rot?10:3.3,h=stack?6.2:3.1;
block(x,z,w,d,h,col);
let g=group(world,x,0,z);g.rotation.y=rot?Math.PI/2:0;
for(let k=0;k<h-.1;k+=3.1){
for(let s of [-1,1]){
for(let q of [-1,1]){cube(g,steel,q*4.91,k+1.55,s*1.72,.156,3.05,.135);for(let y of [.17,2.93])cube(g,0xbbb8a4,q*4.91,k+y,s*1.75,.17,.185,.125)}
for(let j of [-1.35,-.42,.42,1.35])for(let y of [.36,1.24,2.72])cube(g,steel,5.064*s,k+y,j,.065,.126,.153);
for(let i=-4.82;i<5;i+=.37)cube(g,col,i,k+1.55,s*1.67,.18,2.93,.095);
for(let j of [.09,3.01])cube(g,steel,0,k+j,s*1.68,10,.13,.12);
for(let j of [-1.35,-.42,.42,1.35])cube(g,lightgrey,5*s,k+1.56,j,.115,2.84,.066);
cube(g,steel,5*s,k+1.56,0,.1,3,.06)}
if(!rot)label(x-1,k+1.9,z+1.73,4,.92,k?'NORTH':'HARBOR',new T.Color(col).getStyle());
else label(x+1.74,k+1.8,z+1,4,.94,'FRT / 09',new T.Color(col).getStyle(),'#ebe1c4',Math.PI/2)
}}
function cover(x,z,w=2.4,d=2,h=1.31){
crateKit(x,z,w,d,h);block(x,z,w,d,h,0x987c58);
for(let i of [-.4,.4])cube(world,0x474941,x+i*w,h/2,z,.13,h+.05,d+.05);
for(let y of [.1,h-.11])cube(world,0xbc9d71,x,y,z,w+.06,.13,d+.08);
for(let i=1;i<5;i++)cube(world,0x77654c,x,h*i/5,z,w,.022,d+.03)}
function warehouse(x,z,w,d,title,col){
let h=6.4;rackRoof(x,z,w,d);
for(let s of [-1,1]){
for(let j of [-1,1]){
block(x+s*w/2,z+j*(d+4)/4,.4,(d-4)/2,h,0x8d9a9b);
block(x+j*(w+6)/4,z+s*d/2,(w-6)/2,.45,h,col);
cube(world,steel,x+j*(w+6)/4,.52,z+s*d/2,(w-6)/2,1.04,.52);
cube(world,yellow,x+j*3,1.9,z+s*d/2,.22,3.8,.58);
for(let t=0;t<5;t++)cube(world,steel,x+j*3,t*.54+.35,z+s*d/2,.24,.2,.6);
cube(world,0x344851,x+j*w*.325,4.8,z+s*d/2,w*.23,1.78,.52);
for(let i=-2;i<=2;i++)cube(world,0x87a6af,x+j*w*.325+i*w*.043,4.8,z+s*d/2,w*.038,1.49,.55);
}
block(x+s*w/2,z,.4,4,2.5,col,3.9);
block(x,z+s*d/2,6,.45,2.5,col,3.9);
for(let i=-w/2;i<=w/2;i+=1)if(Math.abs(i)>3.1)cube(world,col,x+i,2.35,z+s*d/2,.085,2.55,.51);
cube(world,0x202e34,x,6.35,z+s*d/2,w+.6,.36,.76);
label(x,5.16,z+s*(d/2+.245),5.8,1.42,title,'#263338','#ffb559',s===1?0:Math.PI);
cube(world,steel,x,4.04,z+s*d/2,7,.18,2);
cube(world,0xffe2a8,x,3.927,z+s*(d/2+.65),3.5,.07,.17);
for(let j=-d/2;j<=d/2;j+=2)if(Math.abs(j)>2)cube(world,steel,x+s*w/2,3.24,z+j,.52,6.48,.14)
}
block(x,z,w+.8,d+.8,.32,steel,6.38);
cube(world,0x858c89,x,.013,z,w,.026,d);
for(let i=-1;i<=1;i++){cube(world,steel,x,5.95,z+i*d*.33,w,.55,.21);cube(world,0xe4eded,x,5.65,z+i*d*.33,5,.1,.24)}
for(let j of [-1,1]){cover(x+j*(w/2-4),z+4,3,2,1.8);cover(x+j*(w/2-4),z-4,3,2,1.25)}
}
function truck(x,z){truckKit(x,z);
block(x,z,3,7,1.45,0x3a4741);block(x,z-1.3,3,4.35,1.65,0x616a55,1.45);block(x,z+1.55,2.9,1.48,1.33,0x435555,1.45);
cube(world,0x233745,x,2.18,z+2.31,2.65,.85,.05);cube(world,0x313a36,x,2.88,z+1.58,3.05,.14,1.75);
for(let j of [-1,1]){for(let a of [-2.4,-.88,2.3])rod(world,0x20272b,x+j*1.51,.62,z+a,1.18,.41,1.18,0,0,1.57);
cube(world,0xe6cca0,x+j*1.15,1.08,z+3.51,.5,.27,.1)}
for(let i=0;i<5;i++)cube(world,0x171d1e,x,.75+i*.14,z+3.53,1.5,.08,.1)}
function crane(x,z,ang){
let g=group(world,x,0,z);g.rotation.y=ang;
for(let s of [-1,1]){for(let j of [-1,1]){cube(g,rust,s*5,10,j*4,1.2,24,1.15,0,0,s*.13);cube(g,steel,s*6.3,1,j*4,2.2,2,3)}
cube(g,rust,0,21,s*4,41,1.5,1);cube(g,rust,6,26,s*4,.8,12,.8);
for(let a of [-1,1])cube(g,steel,6+a*10,26,s*4,22.5,.16,.16,0,0,-a*.46);
cube(g,steel,-11,16,s*2,.09,10,.09)}
cube(g,yellow,-11,11,0,5,1,5);cube(g,0xd9dcd3,4,19,0,4,3,7);
for(let i=0;i<8;i++)cube(g,rust,-20+i*5,21,0,.72,1,9)}
function yardFence(railCol=yellow){
for(let i of [-1,1]){
for(let j=-54;j<=54;j+=6){
cube(world,steel,i*54,1,j,.13,2,.13);cube(world,steel,j,1,i*58,.13,2,.13)}
for(let h of [.28,.85,1.38]){cube(world,h>1?railCol:steel,54*i,h,0,.14,.12,116);cube(world,h>1?railCol:steel,0,h,i*58,108,.12,.14)}}
}
function exitRings(){
for(let e of exits){for(let i=0;i<28;i++){let a=i*Math.PI/14;cube(world,0x5af5bb,e.x+4*Math.sin(a),.04,e.z+4*Math.cos(a),.72,.04,.22,0,a)}
rod(world,steel,e.x-3,2.6,e.z,.13,5.2,.13);cube(world,0x19b884,e.x-2,4.5,e.z,2,1,.08);
label(e.x-2,4.5,e.z+.05,2,.65,'EXIT','#105e50','#abffcf')}
}
// Map 1: Tidal Refinery builders
function sphereTank(x,z){
block(x,z,5.6,5.6,7.2,0x8f9490).visible=false;shade(world,x,z,8.5,8.5);
ball(world,0xd6d5cc,x,4.7,z,7.4,7.4,7.4);
rod(world,rust,x,4.7,z,7.55,.42,7.55);rod(world,steel,x,4.95,z,7.85,.1,7.85);
for(let i=0;i<6;i++){let a=i*Math.PI/3;rod(world,steel,x+Math.cos(a)*2.9,2.25,z+Math.sin(a)*2.9,.42,4.6,.42)}
rod(world,0x495357,x,.22,z,6.8,.44,6.8);rod(world,steel,x,8.55,z,1.35,.55,1.35);
cube(world,yellow,x,9.1,z,2.1,.12,2.1)}
function distillTower(x,z,h,tag='CRK / 04'){
block(x,z,4.4,4.4,h,0x8a9294).visible=false;shade(world,x,z,7.2,7.2);
rod(world,0xbac0bc,x,h/2,z,4.2,h,4.2);ball(world,0xbac0bc,x,h,z,4.2,2.2,4.2);
for(let y=3.5;y<h-1;y+=4.2){
rod(world,y>h*.55?rust:steel,x,y,z,4.45,.34,4.45);
rod(world,0x313d42,x,y+.55,z,5.2,.12,5.2);
for(let i=0;i<8;i++){let a=i*Math.PI/4;cube(world,yellow,x+Math.cos(a)*2.55,y+.95,z+Math.sin(a)*2.55,.08,.75,.55,0,-a)}}
cube(world,steel,x+2.25,h/2,z,.45,h-.8,.55);
rod(world,0x646e70,x-1.9,h/2+1,z+1.4,.46,h-1,.46);
cube(world,bmat(0xff6b2b),x,h+1.35,z,.28,.28,.28);
label(x,5.2,z+2.2,3.4,.85,tag,'#4e2a1e','#ffd18c')}
function tankerTruck(x,z,rot=false){
let w=rot?8.4:3.2,d=rot?3.2:8.4;
block(x,z,w,d,2.95,0x464e4c).visible=false;
let g=group(world,x,0,z);g.rotation.y=rot?Math.PI/2:0;
cube(g,0x2f373a,0,.72,0,3,8.1,.45);
rod(g,0xd4cfc2,0,1.95,-1.15,2.75,5.3,2.55,Math.PI/2);
rod(g,rust,0,1.95,-1.15,2.81,.75,2.61,Math.PI/2);
cube(g,yellow,0,3.3,-1.15,.9,.14,4.6);
cube(g,0x8c422c,0,1.85,2.65,2.85,1.9,2.1);cube(g,0x21323d,0,2.15,3.72,2.55,.82,.08);
for(let s of [-1,1]){
for(let a of [-3.1,-1.7,1.2,2.9])rod(g,0x1d2326,s*1.52,.58,a,1.14,.42,1.14,0,0,1.57);
cube(g,0xffcf8b,s*1.08,1.08,3.73,.46,.24,.09)}}
function pipeBridge(x1,z1,x2,z2,y=5.2){
let dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),ang=Math.atan2(dx,dz),g=group(world,(x1+x2)/2,y,(z1+z2)/2);
g.rotation.y=ang;
cube(g,steel,0,0,0,2.2,.24,len);
for(let s of [-.75,0,.75])rod(g,s===0?rust:0xbec4be,s,.42,0,.44,len,.44,Math.PI/2);
for(let z=-len/2+1;z<len/2;z+=3.2)cube(g,yellow,0,.55,z,2.35,.85,.14)}
// Map 2: Broken Railyard builders
function railTrack(x,z1=-55,z2=55){
cube(world,0x3a424c,x,.02,(z1+z2)/2,3.1,.04,z2-z1);
for(let z=z1+1;z<z2;z+=1.35)cube(world,0x4c3f34,x,.045,z,2.55,.045,.28);
for(let s of [-.78,.78])cube(world,0x9aa9b4,x+s,.085,(z1+z2)/2,.11,.08,z2-z1)}
function bogies(g){
for(let z of [-3.7,3.7]){
cube(g,0x202830,0,.48,z,2.45,.34,1.9);
for(let s of [-1,1])for(let a of [-.62,.62])rod(g,0x161d23,s*1.02,.44,z+a,.86,.18,.86,0,0,1.57)}}
function boxcar(x,z,col){
block(x,z,3.4,11,3.7,col).visible=false;
let g=group(world,x,0,z);bogies(g);
cube(g,0x26313a,0,.86,0,3.3,.24,10.8);cube(g,col,0,2.32,0,3.26,2.72,10.5);
cube(g,0x2c3942,0,3.74,0,3.38,.18,10.7);
for(let s of [-1,1]){
cube(g,0x232e36,s*1.66,2.28,0,.09,2.46,2.45);
for(let k=-4.6;k<=4.6;k+=.78)if(Math.abs(k)>1.4)cube(g,steel,s*1.65,2.32,k,.08,2.64,.12)}
label(x+1.7,2.55,z,3.8,.86,'RAIL / 07','#1e2d3b','#a8d8ff',Math.PI/2)}
function flatcar(x,z){
block(x,z,3.4,11,2.35,0x495661).visible=false;
let g=group(world,x,0,z);bogies(g);
cube(g,0x2c3740,0,.92,0,3.34,.32,10.8);cube(g,0x6e5b45,0,1.12,0,3.16,.1,10.4);
for(let z2 of [-2.8,2.5]){
cube(g,0x4c6158,0,1.82,z2,2.65,1.3,3.9);
for(let s of [-1,1])cube(g,yellow,s*1.35,1.82,z2,.08,1.34,3.94)}}
function locomotive(x,z,dir=1){
block(x,z,3.4,11,4.05,0x34495e).visible=false;
let g=group(world,x,0,z);if(dir<0)g.rotation.y=Math.PI;bogies(g);
cube(g,0x232d36,0,.94,0,3.38,.36,10.9);
cube(g,0x35506b,0,2.28,-.6,3.12,2.35,8.9);cube(g,yellow,0,1.58,0,3.2,.36,10.3);
cube(g,0x3e5c78,0,2.78,2.5,3.22,2.85,3.1);
cube(g,0x192631,0,3.28,4.08,2.75,.82,.09);
for(let s of [-1,1])cube(g,bmat(0xeef8ff),s*.85,2.05,5.1,.36,.28,.12);
for(let i=-1;i<=1;i++)rod(g,0x20282e,0,3.62,-1.5+i*1.9,1.35,.32,1.35)}
function floodlight(x,z){nightBeam(x,z);
block(x,z,.9,.9,15.5,steel);
cube(world,steel,x,15.6,z,3.4,.42,.9);
cube(world,bmat(0xe8f6ff),x,15.35,z,3.1,.38,.96);
if(poolMat){let p=new T.Mesh(flat,poolMat);p.rotation.x=-Math.PI/2;p.position.set(x,.032,z);p.scale.set(22,22,1);world.add(p)}}
// Map 3: Aegis Atoll builders
function radomeTower(x,z){
block(x,z,5.2,5.2,4.4,0x6e7b7a);
cube(world,0x49585b,x,.35,z,5.8,.7,5.8);cube(world,yellow,x,4.3,z,5.5,.24,5.5);
ball(world,0xe7ece8,x,6.7,z,6.6,6.4,6.6);
rod(world,0xc96b3b,x,4.55,z,6.1,.28,6.1);
rod(world,steel,x,10.7,z,.14,1.9,.14);cube(world,bmat(0xff5b38),x,11.7,z,.24,.24,.24)}
function pillbox(x,z){
block(x,z,4.6,3.8,2.85,0x6d7874);
cube(world,0x515c59,x,2.82,z,5,.32,4.2);
for(let s of [-1,1]){cube(world,0x1d2628,x,1.65,z+s*1.92,3.1,.42,.12);cube(world,0x1d2628,x+s*2.32,1.65,z,.12,.42,2.2)}
for(let i=-1.6;i<=1.6;i+=1.05)ball(world,0x9e8c6c,x+i,3.08,z+1.55,.95,.46,.68)}
function radarDish(x,y,z){
let g=group(world,x,y,z);g.rotation.y=.52;
for(let s of [-1,1])for(let j of [-1,1])cube(g,steel,s*2.4,4.2,j*2.4,.55,8.6,.55,j*-.14,0,s*.14);
cube(g,0x37474d,0,8.6,0,3.8,1.3,3.8);
let head=group(g,0,11.6,0);head.rotation.x=-.36;
rod(head,0xd5dedb,0,0,0,11.2,.48,11.2,Math.PI/2);
rod(head,steel,0,0,-.22,11.5,.28,11.5,Math.PI/2);
rod(head,rust,0,0,.35,3.4,.55,3.4,Math.PI/2);
rod(head,steel,0,0,2.4,.28,4.4,.28,Math.PI/2);
ball(head,yellow,0,0,4.5,.85,.85,.85);
for(let n=0;n<12;n++){let a=n*Math.PI/6,x=Math.cos(a)*5.38,y=Math.sin(a)*5.38;strut(head,lightgrey,0,0,.33,x,y,.33,.077);if(n%3===0)strut(head,steel,0,0,4.45,x,y,.34,.12)}
lampGlow(x,y+17.41,z-1.61,4,0xff5533,1.3,4.2);
cube(g,bmat(0xff5436),0,17.4,-1.6,.34,.34,.34)}
function helipad(x,z){
cube(world,0x495457,x,.04,z,15.5,.08,15.5);
for(let s of [-1,1]){
cube(world,yellow,x+s*6.8,.086,z,.32,.02,13.9);cube(world,yellow,x,.086,z+s*6.8,13.9,.02,.32);
cube(world,0xf0f4ee,x+s*1.9,.09,z,.72,.02,5.6)}
cube(world,0xf0f4ee,x,.09,z,3.9,.02,.76);
for(let sx of [-1,1])for(let sz of [-1,1])cube(world,bmat(0x52ffbe),x+sx*7.3,.16,z+sz*7.3,.32,.18,.32);
rod(world,steel,x+8.2,3.1,z-7.4,.14,6.2,.14);
piece(world,'cone',0xe8652d,x+7.3,5.8,z-7.4,.68,1.9,.68,0,0,1.35)}

const skyConfigs=[
{hor:[.76,.82,.84],zen:[.22,.43,.56],cld:[.86,.87,.85],sun:[.4,.3,.18],dir:[-.6,.84,.32],light:0xffe6c4,lInt:2.12,lPos:[-46,69,25],hemi:[0xe4f4ff,0x9e9584,1.16],gTint:0xffffff,env:[0xdff2ff,0x96b6c4,0x2a363c,0xffcf96]},
{hor:[.91,.49,.29],zen:[.19,.17,.31],cld:[.95,.65,.41],sun:[.72,.37,.13],dir:[-.8,.28,-.46],light:0xffb673,lInt:2.24,lPos:[-68,36,-38],hemi:[0xffd6b2,0x765647,1.14],gTint:0xffd7bc,env:[0xffcca0,0xb56d4c,0x2e1f1a,0xff9448]},
{hor:[.16,.25,.36],zen:[.05,.09,.17],cld:[.22,.31,.43],sun:[.26,.36,.5],dir:[.48,.72,-.5],light:0xcce4ff,lInt:1.82,lPos:[42,68,-44],hemi:[0xa8cefa,0x465466,1.22],gTint:0x9eb8d8,env:[0x8ec4ff,0x314a66,0x121b26,0x7ad0ff]},
{hor:[.72,.85,.86],zen:[.16,.39,.55],cld:[.94,.85,.79],sun:[.54,.41,.29],dir:[.75,.36,-.55],light:0xffeed9,lInt:2.16,lPos:[64,44,-48],hemi:[0xdff6ff,0x899995,1.18],gTint:0xe5f3ec,env:[0xdaf7f5,0x8ab5bd,0x22363b,0xffe0b2]}
];

function buildFoghaven(){shipLoader();
cube(world,0x396176,0,-1.14,0,500,.25,500);
for(let i=0;i<88;i++){let a=rand()*6.28,r=110+rand()*90;piece(world,'rock',0x61767c,Math.cos(a)*r,-5,Math.sin(a)*r,50+rand()*73,30+rand()*89,68,0,a)}
for(let i=0;i<38;i++){let x=rand()*180-90,h=rand()*24+5;cube(world,0x788284,x,h/2,-88-rand()*20,8,h,13)}
yardFence(yellow);
for(let i of [-1,1]){
for(let j of [-44,-14,22,49]){rod(world,steel,52*i,6,j,.26,12,.26);cube(world,steel,52*i,12,j,3,.5,.7);cube(world,0xffefce,52*i,11.8,j+.18,2.8,.45,.5)}
for(let j of [5.2,17.2,42])cube(world,0xc8a353,i*j,.012,0,.13,.018,112);
for(let j of [-39,29])cube(world,0xd8b155,i*29,.012,j,47,.017,.15)}
for(let z=-54;z<58;z+=6)cube(world,0xece2c3,0,.012,z,.19,.015,2.9);
for(let j=0;j<9;j++)cube(world,0xe5e5cd,-4.2+j,0.012,27,.55,.02,2.5);
crane(-29,-66,.27);crane(71,17,1.25);crane(-70,1,-1.1);crane(28,73,-.4);
warehouse(0,-7,22,18,'C  /  CTRL',0x466473);warehouse(-32,16,20,19,'A  /  01',0x577777);warehouse(32,-23,20,19,'B  /  02',0x94715a);
for(let j=0;j<3;j++){let x=-10+j*3;rod(world,0xbebdb0,x,8,-12,2.1,4,2.1);rod(world,rust,x,9.5,-12,2.15,.6,2.15)}
for(let j=0;j<6;j++)cube(world,steel,7,10+j*1.25,-11,.25,8,.25);
for(let j=0;j<4;j++)cube(world,steel,7,11+j*1.5,-11,3-j*.55,.15,.15);
let palette=[0x376075,0xb45132,0x577468,0xb08b45];
[[-12,42,0,1,1],[-21,35,1],[-32,40,2],[-43,33,3,1],[12,40,1,1],[23,47,2],[31,35,0,0,1],[42,40,3,1],[13,21,0],[24,20,3,1],[33,24,1],[39,16,2,1],[-16,14,1,1],[-39,-2,0],[-24,-3,1],[-30,-15,2,1,1],[-43,-21,3],[-18,-23,0,1],[17,-6,2,1],[34,0,0],[16,-27,1,1,1],[-28,-37,1],[0,-32,3],[10,-46,0],[-11,-47,2],[34,-44,2],[44,-37,1,1]].forEach(([x,z,c,r,s])=>container(x,z,palette[c],r,s));
truck(-8,29);truck(19,7);truck(-20,-12);truck(7,-24);truck(35,47);
[[-5,44,3,2,1.4],[7,34,4,2],[4,18,2.1,2,1.9],[-5,10,3,2],[-12,4],[-26,31],[-38,46],[-45,1],[-26,0],[8,5],[29,12],[42,3],[30,-9],[-37,-29],[-8,-24],[24,-39],[6,-40],[-40,36],[15,44],[-25,47],[16,29],[38,30],[48,-18],[-12,-37],[-3,-5,2,2,1],[3,-11]].forEach(a=>cover(...a));
for(let [x,z] of [[-46,22],[28,40],[-36,-37],[47,-7],[-48,-13],[28,6],[17,-39],[-24,-29]]){
block(x,z,4,4,4.7,0x858f93).visible=false;solids.at(-1).h=4.7;
rod(world,lightgrey,x,2.4,z,5,4.8,5);for(let y of [.25,3.8,4.7])rod(world,y===3.8?rust:steel,x,y,z,5.1,.23,5.1)}
for(let [x,z] of [[-1.25,46.85],[8,32],[-22,40],[22,39],[-31,18],[-38,14],[30,21],[24,4],[-13,1],[-38,-10],[8,-6],[-6,-8],[-23,-33],[33,-26],[25,-21],[8,-35],[34,-40],[-42,29],[11,12],[-16,-16],[-4,-45],[45,-26]])spawns.push({x,z});
}

function buildRefinery(){
cube(world,0x4a3128,0,-1.14,0,500,.25,500);
for(let i=0;i<72;i++){let a=rand()*6.28,r=108+rand()*95;piece(world,'rock',0x5c4338,Math.cos(a)*r,-4,Math.sin(a)*r,48+rand()*68,28+rand()*76,60,0,a)}
for(let i=0;i<34;i++){let x=rand()*180-90,h=rand()*28+8;rod(world,0x594842,x,h/2,-84-rand()*24,4+rand()*5,h,4+rand()*5)}
yardFence(rust);
for(let z=-52;z<=52;z+=6.5)cube(world,0xe0b277,0,.014,z,.2,.015,3.1);
for(let x=-46;x<=46;x+=6.5)cube(world,0xd69f5c,x,.014,9,.28,.015,.18);
warehouse(0,-6,24,18,'PUMP / HQ',0x7c4e3c);
warehouse(-32,14,18,16,'UNIT / W1',0x56686a);
warehouse(32,-20,18,16,'TANK / E2',0x865d43);
for(let x of [-6,0,6]){rod(world,0xc4beb2,x,8.2,-9,2.4,3.8,2.4);rod(world,rust,x,9.4,-9,2.5,.45,2.5)}
[[-38,-22],[-38,-38],[-24,-42],[16,-42],[32,-44],[38,22],[38,38],[24,42]].forEach(([x,z])=>sphereTank(x,z));
[[-20,-24,21,'CRK / N1'],[-20,-34,18,'CRK / N2'],[20,14,22,'FRC / S1'],[20,24,18,'FRC / S2'],[-8,-26,16,'SCR / 01'],[8,-26,16,'SCR / 02']].forEach(a=>distillTower(...a));
pipeBridge(-12,-10,-20,-24,5.3);pipeBridge(12,-10,23,-16,5.3);
pipeBridge(-20,-24,-20,-34,12.2);pipeBridge(20,14,20,24,12.2);pipeBridge(-8,-26,8,-26,10.5);
pipeBridge(-23,16,20,14,5.4);block(-10,15.4,.7,.7,5.4,steel);block(6,14.7,.7,.7,5.4,steel);
[[-13,35,0],[11,29,0],[-18,-6,0],[18,-2,0],[0,-37,1]].forEach(([x,z,r])=>tankerTruck(x,z,!!r));
[[-24,38,0x8c462f,0,0],[-42,34,0x455f63,1,1],[28,4,0xb07c3e,0,0],[44,-4,0x7c4631,1,1],[-38,-8,0x455f63,0,0],[20,-32,0x8c462f,0,0]].forEach(([x,z,c,r,s])=>container(x,z,c,!!r,!!s));
[[-5,41,3,2,1.35],[6,40,3,2,1.35],[-3,27,2.6,2,1.5],[4,21,2.6,2,1.3],[-8,11,3,2,1.4],[8,11,3,2,1.4],[-7,3,2.4,2,1.3],[7,3,2.4,2,1.3],[-24,27,2.6,2,1.35],[-39,1,2.6,2,1.35],[-12,-19,3,2,1.4],[12,-19,3,2,1.4],[-8,-44,3,2,1.35],[11,-35,2.6,2,1.35],[30,12,2.8,2,1.35],[44,10,2.4,2,1.35],[45,-32,2.6,2,1.35]].forEach(a=>cover(...a));
for(let [x,z] of [[-1.3,45.9],[8,36],[-18,35],[-35,34],[16,36],[30,32],[-32,17],[-39,14],[-16,14],[14,14],[33,17],[-4,-6],[4,-3],[-24,-14],[-32,-30],[-15,-36],[0,-28],[14,-25],[32,-23],[39,-20],[24,-38],[-4,-44]])spawns.push({x,z});
}

function buildRailyard(){
cube(world,0x101923,0,-1.14,0,500,.25,500);
for(let i=0;i<54;i++){let x=rand()*210-105,z=i%2?-84-rand()*28:82+rand()*24,h=10+rand()*26;cube(world,0x1d2b3a,x,h/2,z,9+rand()*8,h,11)}
yardFence(0x5da9e9);
for(let x of [-26,-12,12,26])railTrack(x);
for(let z=-48;z<=48;z+=8)cube(world,0x8ea4b8,0,.014,z,.18,.015,3.2);
// West tunnel portal & East cargo platform trim
cube(world,0x3c4a57,-52.5,3.8,-4,3,7.6,12);cube(world,0x0b1118,-51,2.8,-4,.4,5.4,7.8);
label(-50.7,6.1,-4,4.6,1,'TUNNEL W','#162636','#8ad8ff',Math.PI/2);
cube(world,0x46525c,50.5,.35,-32,5,.7,18);
warehouse(0,-10,18,16,'RAIL / CTRL',0x3b5369);
warehouse(-39,-24,16,16,'YARD / W3',0x4c5d6b);
warehouse(39,18,16,16,'PLAT / E4',0x5c5349);
// Collapsed Highway Overpass across z = 6
for(let px of [-39,-19,19,45]){
block(px,6,3.8,4.8,9,0x67737d);cube(world,0x525e68,px,8.6,6,5.2,.8,9.8)}
for(let s of [-1,1]){
let cx=s*35.5;
block(cx,6,37,9.6,1.1,0x737f88,8.9);
for(let side of [-4.6,4.6])cube(world,0x8e99a2,cx,10.35,6+side,37,.85,.42);
for(let r=0;r<7;r++)rod(world,rust,s*17-s*.8,9.45,2.2+r*1.25,.12,2.4,.12,0,0,1.57)}
// Tilted fractured ramp & fallen slabs
let ramp=group(world,-14.5,4.4,6);ramp.rotation.z=.52;
cube(ramp,0x6a7680,0,0,0,8.2,.95,8.6);
for(let [x,z] of [[-20,42],[20,42],[-34,22],[19,18],[-19,-20],[19,-20],[-20,-46],[20,-46]])floodlight(x,z);
boxcar(-26,34,0x3b556b);flatcar(-26,17);boxcar(-26,-12,0x7a4434);boxcar(-26,-38,0x475e58);
boxcar(-12,30,0x6e4738);locomotive(-12,-28,1);
flatcar(12,26);locomotive(12,-30,-1);
boxcar(26,35,0x3b556b);flatcar(26,-12);boxcar(26,-32,0x7a4434);
[[-7,13,3.6,2.2,1.55],[7,13,3.6,2.2,1.55],[-7,0,3.2,2,1.4],[7,0,3.2,2,1.4],[-5,40,3,2,1.35],[5,38,3,2,1.35],[0,24,3.2,2,1.45],[-19,28,2.6,2,1.35],[20,33,2.6,2,1.35],[-38,34,3,2,1.4],[39,36,3,2,1.4],[-18,-38,2.8,2,1.35],[0,-34,3.2,2,1.45],[38,-14,3,2,1.4],[-40,-42,3,2,1.35],[38,-44,3,2,1.35]].forEach(a=>cover(...a));
for(let [x,z] of [[1.3,46.85],[-8,36],[8,34],[-33,36],[33,38],[-19,18],[19,24],[39,21],[33,18],[-34,14],[-4,6],[-2.5,-10],[2.5,-7],[-19,-10],[19,-10],[-39,-21],[-33,-24],[-19,-30],[0,-26],[19,-30],[36,-24],[4,-44]])spawns.push({x,z});
}

function buildAtoll(){
cube(world,0x2a586b,0,-1.18,0,540,.25,540);
for(let i=0;i<36;i++){let a=i*Math.PI/18,r=62+rand()*16;piece(world,'rock',0x5c6966,Math.cos(a)*r,-2.2,Math.sin(a)*r,24+rand()*18,12+rand()*18,24+rand()*16,0,a)}
for(let i=0;i<64;i++){let a=rand()*6.28,r=115+rand()*95;piece(world,'rock',0x566c72,Math.cos(a)*r,-5,Math.sin(a)*r,42+rand()*70,26+rand()*75,55,0,a)}
yardFence(0x5edbc0);
helipad(37,-40);
cube(world,0x586564,-46,.04,38,11,.08,11);
warehouse(0,-8,22,18,'AEGIS / CMD',0x4f6368);
radarDish(0,6.65,-8);
warehouse(-34,-16,18,16,'ARRAY / W1',0x587175);
ball(world,0xe6ebe7,-34,8.6,-16,6.2,5.6,6.2);
warehouse(34,14,18,16,'TELE / E2',0x5e7068);
[[-34,18],[32,-16],[-20,-38],[16,-40]].forEach(([x,z])=>radomeTower(x,z));
[[-16,14],[16,22],[-18,-22],[18,-22]].forEach(([x,z])=>pillbox(x,z));
truck(-10,33);truck(12,36);
[[-26,36,0x4c645c,0,0],[28,36,0x4c645c,0,0],[-38,-38,0x3d5866,0,0],[22,-4,0x6b6752,1,0]].forEach(([x,z,c,r,s])=>container(x,z,c,!!r,!!s));
[[-5,40,3.2,1.8,1.25],[5,40,3.2,1.8,1.25],[0,27,3.4,1.8,1.3],[-6,14,3,1.8,1.25],[6,12,3,1.8,1.25],[-25,4,3,1.8,1.25],[44,-8,2.8,1.8,1.25],[-7,-23,3,1.8,1.25],[7,-23,3,1.8,1.25],[0,-35,3.4,1.8,1.3],[-8,-45,3,1.8,1.25],[26,-29,2.8,1.8,1.25]].forEach(a=>cover(...a));
for(let [x,z] of [[-1.25,45.85],[8,36],[-16,36],[-34,32],[22,32],[38,32],[0,20],[-24,16],[34,17],[28,14],[-18,2],[16,2],[-3,-8],[3,-5],[-34,-13],[-28,-16],[38,-16],[-28,-30],[-4,-27],[14,-28],[-14,-44],[26,-42]])spawns.push({x,z});
}

function buildMap(idx=save?.map||0){
const m=currentMap(idx);idx=m.id;
if(renderer&&loadedMap===idx&&solids.length>0){syncMapMeta(idx);return m}
if(world){
world.traverse(o=>{if(!o.isMesh)return;if(o.geometry&&!sharedGeoms.has(o.geometry))o.geometry.dispose();if(o.userData.merged&&o.material)o.material.dispose()});
for(const a of atmos)a.o.material.dispose();atmos.length=0;world.clear()}
solids.length=0;spawns.length=0;if(typeof grid!=='undefined')grid.length=0;
loadedMap=idx;seed=7893+idx*4099;syncMapMeta(idx);
const sc=skyConfigs[idx]||skyConfigs[0];
if(scene){
scene.fog.color.set(m.theme.fog);scene.fog.density=m.theme.fogDensity;
scene.background.set(m.theme.bg);
if(renderer){if(!envMaps[idx])envMaps[idx]=buildEnvIBL(renderer,...sc.env);scene.environment=envMaps[idx]}
light.color.setHex(sc.light);light.intensity=sc.lInt;light.position.set(...sc.lPos);
hemi.color.setHex(sc.hemi[0]);hemi.groundColor.setHex(sc.hemi[1]);hemi.intensity=sc.hemi[2];
ground.material.color.setHex(sc.gTint);
const u=sky.material.uniforms;
u.uHorizon.value.set(...sc.hor);u.uZenith.value.set(...sc.zen);u.uCloud.value.set(...sc.cld);
u.uSunCol.value.set(...sc.sun);u.uSunDir.value.set(...sc.dir).normalize()}
if(world){
[buildFoghaven,buildRefinery,buildRailyard,buildAtoll][idx]();
exitRings();dressing(idx);batch(world,true);setWeather(idx)}
return m}

function initWorld(){
renderer=new T.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'});renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.shadowMap.type=T.PCFSoftShadowMap;
scene=new T.Scene();scene.fog=new T.FogExp2(0xa3b7c2,.0093);scene.background=new T.Color(0xb7c8ce);
cam=new T.PerspectiveCamera(76,1,.035,420);scene.add(cam);cam.rotation.order='YXZ';resize();
hemi=new T.HemisphereLight(0xe4f4ff,0xaca18c,1.08);scene.add(hemi);
light=new T.DirectionalLight(0xffe4be,1.76);light.position.set(-46,69,25);light.castShadow=true;
Object.assign(light.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:.5,far:205});light.shadow.mapSize.set(2048,2048);light.shadow.normalBias=.028;light.shadow.bias=-.00022;scene.add(light);
world=group(scene);fxGroup=group(scene);mobGroup=group(scene);weaponGroup=group(cam);
surface=gritty('#efefef',256);
shadowMat=new T.MeshBasicMaterial({map:tex(128,128,c=>{let a=c.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'#000b');a.addColorStop(.48,'#0006');a.addColorStop(1,'#0000');c.fillStyle=a;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false});
poolMat=new T.MeshBasicMaterial({map:tex(128,128,c=>{let a=c.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'#cde8ff42');a.addColorStop(.5,'#8cc4ff1c');a.addColorStop(1,'#0000');c.fillStyle=a;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false});
let t=gritty('#707778',512,true);t.repeat.set(17,18);
ground=new T.Mesh(new T.PlaneGeometry(114,122),new T.MeshLambertMaterial({map:t}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
sky=new T.Mesh(new T.SphereGeometry(320,36,28),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
uniforms:{
cloudTime:climate.clockSec,uHorizon:{value:new V(.76,.82,.84)},uZenith:{value:new V(.22,.43,.56)},uCloud:{value:new V(.86,.87,.85)},
uSunCol:{value:new V(.4,.3,.18)},uSunDir:{value:new V(-.6,.84,.32).normalize()}},
vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 p;uniform float cloudTime;uniform vec3 uHorizon,uZenith,uCloud,uSunCol,uSunDir;
float hash(vec2 a){return fract(sin(dot(a,vec2(32.7,71.3)))*4189.37);}
float n(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(p);float h=max(.01,d.y);vec2 u=d.xz/(h+.07)*2.3+vec2(.015,.006)*cloudTime;float v=n(u)*.53+n(u*2.)*.27+n(u*5.)*.13+n(u*11.)*.07;vec3 c=mix(uHorizon,uZenith,min(1.,h*1.7));c=mix(c,uCloud,smoothstep(.34,.72,v)*smoothstep(0.,.32,h));float s=max(0.,dot(d,uSunDir));gl_FragColor=vec4(c+uSunCol*(pow(s,14.)*.54+pow(s,148.)*.9+pow(s,1600.)*3.),1.);}`}));
scene.add(sky);
initWeather();createDust();initImpact();buildModels();buildMap(save?.map||0);
}
