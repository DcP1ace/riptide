// Yard dressing, road wear and industrial skyline per deployment zone.
function dressing(idx=0){
function beam(parent,a,b,w,col){
let v=b.clone().sub(a),mid=a.clone().lerp(b,.5),o=cube(parent,col,mid.x,mid.y,mid.z,w,v.length(),w);
o.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());return o}
function cones(pts){
for(let [x,z] of pts){
let g=group(world,x,0,z);g.rotation.y=rand()*.64;
for(let a of [-.56,.56]){
cube(g,0x222a2c,a,.048,0,.52,.09,.52);piece(g,'cone',0xe35824,a,.465,0,.48,.83,.48);
rod(g,0xf0eee2,a,.48,0,.25,.135,.25)}}}
function drums(pts,c0=0x405f66,c1=0x83523b){
for(let [x,z] of pts){
for(let i of [0,1]){
let xx=x+i*.86;
rod(world,i?c1:c0,xx,.595,z,.82,1.19,.82);
for(let h of [.06,.31,.85,1.17])rod(world,steel,xx,h,z,.86,.047,.86);
rod(world,0xc7904e,xx,.58,z,.84,.22,.84);
solids.push({x:xx,z,w:.72,d:.72,l:xx-.36,r:xx+.36,t:z-.36,b:z+.36,lo:0,h:1.19})}}}
function scatter(cols,n=360){
for(let k=0;k<n;k++){
let x=rand()*104-52,z=rand()*110-55;
cube(world,cols[k%4],x,.027,z,rand()*.16+.04,.018,rand()*.32,0,rand()*6.28)}}
function hallLights(halls,lampCol=0xf3dfa8){
for(let [x,z] of halls){
for(let q of [-1,1]){
let xx=x+q*8;cube(world,steel,xx,4.52,z,.23,3.6,.22);
cube(world,0x455057,xx,4,z,1.93,.34,.53);
for(let i=0;i<6;i++)cube(world,lampCol,xx-.73+i*.29,3.86,z+.22,.23,.18,.23)}}}

if(idx===0){
for(let k of [-1,1]){
for(let z of [-40,2,42]){
let x=k*55;rod(world,steel,x,9,z,.26,18,.26);cube(world,steel,x,17,z,4,.2,.23);
if(z<40)for(let j of [-1.5,1.5]){
let a=new V(x+j,17,z);for(let i=1;i<=9;i++){let b=new V(x+j,17-3.4*Math.sin(Math.PI*i/9),z+(z<0?42:40)*i/9);beam(world,a,b,.055,0x30383b);a=b}}}
for(let i=0;i<28;i++){
let x=k*(65+rand()*23),z=rand()*180-90,h=4+rand()*11;
rod(world,0x45483e,x,h*.47,z,.4,h,.4);
for(let j=0;j<3;j++)piece(world,'cone',j===0?0x28483f:0x3d5951,x,h*(.56+j*.24),z,h*(.58-j*.1),h*.73,h*(.58-j*.1),0,rand()*3)}
}
for(let i=0;i<70;i++){let x=rand()*150-75,z=-66-rand()*13,h=4+rand()*10;
rod(world,0x46534b,x,h*.46,z,.3,h,.3);
piece(world,'cone',0x28423c,x,h*.78,z,h*.56,h,h*.56)}
for(let j of [-45,-18,19,51]){
let h=23+rand()*13;
rod(world,0x77838a,j,h/2,-86,2.55,h,2.55);
for(let i=0;i<3;i++)rod(world,0xad5946,j,h-1.5-i*4,-86,2.59,2,2.59);
rod(world,steel,j,h,-86,2.96,.95,2.96)}
cones([[-16,36],[17,34],[-10,15],[10,13],[5,43],[-25,29],[30,28],[-14,-29],[26,-9],[-41,-24],[-5,-39],[38,-6]]);
drums([[-9.1,40],[9.2,38],[16,18.25],[-19,9.5],[-37,29],[37,21],[-17,-9],[19,-20],[26,-40],[-32,-24]]);
scatter([0x4c5454,0x929285,0xb2aa92,0x6d6356],480);
for(let k=0;k<38;k++){
let z=rand()*85-48,x=(rand()-.5)*10;
for(let j of [-1,1])cube(world,0x545b59,x+j*.92,.014,z,.13,.007,rand()*5+1,0,.05)}
for(let a of [-1,1]){
for(let j=0;j<12;j++)cube(world,0xc28e40,a*(5.65+j*.33),.028,24,.17,.008,1.45,0,-.36);
for(let i=0;i<9;i++)cube(world,0xd1d1bd,a*(7.5+i*.48),.031,2.2,.25,.01,1.3,0,.35)}
hallLights([[-31,16],[0,-7],[31,-23]]);
return}

if(idx===1){
for(let [fx,fz,h] of [[-42,-78,36],[8,-82,41],[48,-76,34],[74,-22,32],[-72,18,30]]){
rod(world,0x6d5f58,fx,h/2,fz,2.1,h,2.1);
for(let y=h-3;y>8;y-=6)rod(world,rust,fx,y,fz,2.45,1.2,2.45);
piece(world,'cone',bmat(0xff9638),fx,h+2.2,fz,2.6,4.6,2.6);
ball(world,bmat(0xffe08c),fx,h+1.1,fz,1.3,2.1,1.3)}
for(let k of [-1,1])for(let z=-48;z<=48;z+=16){
rod(world,steel,k*52.5,5.5,z,.24,11,.24);cube(world,0xffcf8b,k*52,10.8,z,2.2,.38,.52)}
cones([[-8,44],[9,43],[-20,21],[16,21],[-16,-14],[16,-12],[-28,-12],[28,-8],[10,-46],[-38,22]]);
drums([[-9.5,33],[15,23],[-27,4],[25,9],[-15,-24],[15,-19],[28,-36],[-29,-46]],0x9a542f,0x3c585e);
scatter([0x5a463c,0x857061,0x3a322e,0xa3876c],360);
hallLights([[0,-6],[-32,14],[32,-20]],0xffcf88);
return}

if(idx===2){
for(let z of [-38,-18,22,40]){
for(let s of [-1,1])rod(world,steel,s*31,3.8,z,.32,7.6,.32);
cube(world,steel,0,7.4,z,62.4,.28,.32);
for(let x of [-26,-12,12,26]){
lampGlow(x,6.85,z+.34,3.5,x*z>0?0x4dffb5:0xff4622,.97);cube(world,0x1d2730,x,6.85,z,.55,.85,.38);
cube(world,bmat(x*z>0?0x4dffb5:0xff5542),x,6.85,z+.22,.24,.24,.08)}}
for(let k of [-1,1])for(let i=0;i<22;i++){
let x=k*(66+rand()*24),z=rand()*170-85,h=5+rand()*11;
rod(world,0x27323d,x,h*.46,z,.36,h,.36);piece(world,'cone',0x1b2d34,x,h*.78,z,h*.54,h*.85,h*.54)}
cones([[-9,44],[9,43],[-16,23],[16,18],[-33,6],[33,6],[-16,-24],[16,-24],[-9,-44],[30,-42]]);
drums([[-16,38],[16,38],[-33,29],[33,31],[-33,-14],[32,-18],[-9,-34],[9,-38]],0x354d63,0x7d4c38);
scatter([0x313d4a,0x5a6875,0x232d38,0x7c8894],400);
hallLights([[0,-10],[-39,-24],[39,18]],0xd4ebff);
return}

// idx === 3: Aegis Atoll
rod(world,0xdadfd8,-76,13,-80,3.8,26,3.8);rod(world,0xb54c38,-76,19,-80,3.95,4.2,3.95);
rod(world,0x2c393d,-76,27,-80,4.3,2.4,4.3);ball(world,bmat(0xfff3b8),-76,27.2,-80,2.2,2,2.2);
for(let i=0;i<44;i++){let a=i*Math.PI/22,r=60+rand()*8;cube(world,0xd8ecee,Math.cos(a)*r,-1.04,Math.sin(a)*r,8+rand()*6,.04,2.4,0,-a)}
for(let k of [-1,1])for(let z of [-36,0,36]){
rod(world,steel,k*52.5,5.2,z,.22,10.4,.22);rod(world,0x9fb2b5,k*52.5,12.2,z,.07,4.2,.07);
cube(world,bmat(0x66ffd2),k*52.5,14.4,z,.22,.22,.22)}
cones([[-9,44],[9,44],[-16,24],[24,26],[-26,-8],[28,-22],[-12,-36],[12,-45]]);
drums([[-19,40],[19,40],[-42,10],[43,26],[-43,-28],[43,-22],[-26,-45],[8,-46]],0x496661,0x7a6548);
scatter([0x5a6864,0x8c9891,0xaab3a8,0x495654],360);
hallLights([[0,-8],[-34,-16],[34,14]],0xdff8f0);
}
function gunDetails(g,n){
let black=0x192023,iron=0x333c3f,nickel=0x657073;
let part=(...a)=>cube(g,...a);
if(n!==3){
for(let j of [-1,1]){
part(iron,j*.045,.042,.049,.023,.029,.022);
}
part(iron,0,.025,.058,.089,.063,.014);part(black,0,.028,.068,.069,.038,.009);
for(let i of [-1,1])rod(g,nickel,.033*i,.025,.069,.009,.012,.009,1.57);
part(iron,0,.002,.125,.079,.056,.11);
for(let i=0;i<4;i++)part(black,0,.032,.086+i*.019,.067,.005,.01);
}
let a=new V(-.35,-.5,.19),b=new V(-.036,-.068,n===3?-.035:-.27-[.33,.185,.43][n]*.44),v=b.clone().sub(a).normalize();
for(let [t,w,h,c] of [[.76,.164,.1,0x313a32],[.795,.174,.045,black],[.83,.167,.018,0x676c59],[.884,.149,.055,0x222a2b]]){
let m=a.clone().lerp(b,t);let o=rod(g,c,m.x,m.y,m.z,w,h,w);o.quaternion.setFromUnitVectors(new V(0,1,0),v)}
}
function pathWaypoint(e,target){
let tx=Math.round(target.x),tz=Math.round(target.z),x=Math.round(e.x),z=Math.round(e.z);
if(!grid.length){
 // Rasterize obstacle footprints once per change rather than testing every cell against every solid.
 grid.length=107*115;grid.fill(0);
 for(const b of solids)if(b.lo<2){
  const left=Math.max(-53,Math.floor(b.l-.42)+1),right=Math.min(53,Math.ceil(b.r+.42)-1);
  if(left>right)continue;
  for(let j=Math.max(-57,Math.floor(b.t-.42)+1);j<=57&&j<b.b+.42;j++){
   const row=(j+57)*107+53;
   grid.fill(1,row+left,row+right+1)
  }
 }
}
let id=(i,j)=>(j+57)*107+i+53,from=id(x,z),to=id(tx,tz);
let prev=new Int32Array(grid.length).fill(-1),queue=[from],best=from,score=Infinity;prev[from]=from;
for(let k=0;k<queue.length;k++){
let a=queue[k],dx=a%107-53-tx,dz=Math.floor(a/107)-57-tz,s=dx*dx+dz*dz;
if(s<score){best=a;score=s}if(a===to)break;
for(let b of [a-1,a+1,a-107,a+107])if(prev[b]===-1&&!grid[b]&&Math.abs(a%107-b%107)<2){prev[b]=a;queue.push(b)}
}
let route=[];while(best!==from){route.push({x:best%107-53,z:Math.floor(best/107)-57});best=prev[best]}
return route.reverse()}
const grid=[];
