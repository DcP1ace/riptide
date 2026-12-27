// Faceted eroded ridges. The horizon mesh is shared by all distant outcrops.
function cliffGeometry(){
 const N=36,S=8,pos=[],uv=[],ix=[];
 for(let j=0;j<=S;j++)for(let i=0;i<=N;i++){
  const a=i/N*Math.PI*2,k=j/S,base=.5*Math.pow(1-k,.66);
  let f=Math.sin(5*a+2*k)*.12+Math.sin(11*a-k)*.095+Math.sin(23*a+3*k)*.05;
  const r=base*(1+f+.041*Math.sin(19*k+7*a));
  pos.push(r*Math.cos(a)+.122*k,k*.81-.33+(.028*Math.sin(a*7)+.056*Math.cos(a*3-3*k)+.019*Math.sin(a*17+2*k))*Math.sin(k*3.14159),r*Math.sin(a)-.061*k);
  uv.push(i/N,k);
  const p=i+j*(N+1),q=p+N+1;if(i<N&&j<S)ix.push(p,q,p+1,q,q+1,p+1)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
}
function caseStencil(g){
 const tag=tex(512,288,c=>{
  c.fillStyle='#172222';c.fillRect(0,0,512,288);c.strokeStyle='#98a899';c.lineWidth=5;c.strokeRect(9,9,494,270);
  c.fillStyle='#ecdb9a';c.font='bold 32px Arial';c.fillText('RT  /  PORT LOGISTICS',30,53);
  c.fillStyle='#ccdac7';c.font='900 100px Arial';c.fillText('SUPPLY',29,158);
  c.fillStyle='#94aca2';c.font='bold 24px monospace';c.fillText('CARGO  71-B    GROSS  42 KG',32,198);
  for(let n=0;n<75;n++)c.fillRect(33+6*n,213,1+n%5,42);
  c.fillStyle='#1822216b';for(let n=0;n<1200;n++)c.fillRect(rand()*512,rand()*288,rand()*7,rand()*4)
 });
 const plate=new T.Mesh(flat,new T.MeshLambertMaterial({map:tag}));plate.scale.set(.54,.32,1);plate.rotation.x=-Math.PI/2;plate.position.y=.551;g.add(plate);
 const edge=group(g);
 for(let s of [-1,1]){
  for(let k of [-.254,.254])cube(edge,0x242b2b,0,.548,k,1.1,.021,.026);
  cube(edge,0x333b39,s*.467,.552,0,.078,.028,.686);
  for(let k=0;k<5;k++)cube(edge,0xb89758,s*.467,.566,.1-k*.045,.075,.008,.019,0,.29)
 }
 batch(edge)
}
let airborne;
function createDust(){
 const coords=new Float32Array(1200*3);for(let j=0;j<coords.length;j++)coords[j]=rand();
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(coords,3));
 const m=new T.ShaderMaterial({uniforms:{clockSec:climate.clockSec,dustTint:{value:new T.Color()}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float clockSec;varying float alpha;
 void main(){vec3 d=fract(position+clockSec*vec3(.018,.005,.009))-.5;
 d.y+=.012*sin(position.z*510.+clockSec);d*=vec3(26.,12.,26.);
 vec4 v=viewMatrix*vec4(cameraPosition+d,1.);
 alpha=smoothstep(.4,3.,-v.z)*(1.-smoothstep(5.,11.,length(d)))*(.5+.5*sin(position.x*120.+clockSec*1.4));
 gl_Position=projectionMatrix*v;gl_PointSize=clamp(8./max(.1,-v.z),1.,3.);}`,
 fragmentShader:`varying float alpha;uniform vec3 dustTint;
 void main(){gl_FragColor=vec4(dustTint,.43*alpha*(1.-smoothstep(.05,.48,length(gl_PointCoord-.5))));}`});
 airborne=new T.Points(g,m);airborne.frustumCulled=false;scene.add(airborne)
}
