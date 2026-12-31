// Local +Z is the street. B and X mirror the model at sites on the east bank.
// All structural trim is batched with the building, never with animated shutters.
function modelFacility(r,{B,R,H,dark,edge,trim,tint,X,gate}){
 const shell=scenery(['VaultHall','FreightWorks','WardBlock','SignalGallery','Casemate','RecordHouse'][r.id],r.x,0,r.z);
 const {id,deck:D,z}=r,roof=D?D+3.53:H+.24;
 const steel=0x35434b,shadow=0x17232b,ivory=0xd4dcd2,concrete=0x92978d;
 const pair=[-1,1],rib=[0x9c653b,0x6b4940,0x28796f,0x2c4b65,0x41493b,0x747370][id];
 const bar=(c,a,h,b,u,y,v,w)=>strut(world,c,X(a),h,z+b,X(u),y,z+v,w);
 for(const s of pair){
  // Masonry plinth, recessed window header and rolled edge on the hanging canopy.
  const span=5.29-gate,m=s*(gate+span/2);
  B(steel,m,.145,4.472,span,.29,.14);
  B(edge,m,2.52,4.51,span,.115,.29);
  B(shadow,m,2.62,4.5,span,.095,.16);
  B(rib,s*(gate+.21),1.48,4.49,.19,2.88,.19);
  B(dark,s*(gate+.41),2.99,5.02,.115,.18,1.24);
  bar(steel,s*(gate+.4),2.38,4.5,s*(gate+.4),2.91,5.31,.082);
  // Exterior uprights frame the real window openings and stop at the eaves.
  for(const end of pair){
   B(rib,s*5.185,roof*.5,end*4.326,.355,roof,.49);
   for(const y of [.38,H-.19,roof-.26])B(edge,s*5.185,y,end*4.326,.408,.124,.544)
  }
  // Folded channel jambs and a gutter return on the gable ends.
  for(const v of [-1,1]){
   B(steel,m+v*(span/2-.505),1.819,4.468,.08,1.396,.147);
   B(trim,m+v*(span/2-.506),2.507,4.663,.13,.075,.026)
  }
  for(const k of [-1,0,1])B(steel,m+k*.754,.69,4.482,.038,.796,.044);
  const p=s*4.968;
  R(steel,p,roof/2,-4.565,.142,roof,.142);
  for(let y=.55;y<roof;y+=2.4)R(trim,p,y,-4.565,.164,.108,.164);
  B(rib,5.328*s,.168,-2.544,.112,.33,3.78);
  B(rib,5.328*s,.168,3.12,.112,.33,2.31);
  B(edge,s*5.394,roof-.087,0,.29,.17,9.25);
  if(D){
   B(steel,s*5.33,D+2.405,0,.62,.12,8.98);
   for(let k of [-3.96,-3.12,0,3.12,3.96])B(rib,s*5.35,D+1.66,k,.21,3.25,.14);
   for(let j=0;j<4;j++)B(steel,s*3.83,D+2.49+j*.13,4.512,1.57,.079,.19,.23);
   B(rib,s*4.72,D+1.64,4.495,.334,3.28,.29)
  }
 }
 // Suspended conduit and lamp housings on the underside of the entrance.
 for(const a of [-.95,0,.95])B(steel,a,2.831,5.1,.04,.145,.161);
 for(const s of pair){
  B(edge,1.32*s,2.847,5.09,.147,.127,.223);
  B(steel,1.32*s,2.833,4.75,.065,.062,.69);
  B(edge,(gate+.19)*s,2.016,4.605,.145,.38,.088);
  B(tint,(gate+.19)*s,2.08,4.655,.095,.129,.025);
  for(let i=0;i<3;i++)B(shadow,(gate+.19)*s,1.991-i*.043,4.655,.096,.019,.02)
 }
 B(rib,0,2.957,5.55,gate*2+1.19,.146,.128);
 if(D){
  B(shadow,0,D+.945,4.516,9.4,.115,.375);
  B(edge,0,D+2.319,4.626,9.78,.098,.513);
  for(let k=-2;k<=2;k++){
   B(id===2?ivory:rib,k*1.61,D+1.149,4.55,.128,2.292,.276);
   B(tint,k*1.61,D+.36,4.699,.129,.3,.036)
  }
 }
 // Recessed rear service panels prevent the blind wall reading as one slab.
 for(let j=-4;j<=4;j++){
  if(Math.abs(j)>2||D)B(edge,j*1.01,D?D+1.71:1.33,-4.468,.055,D?3.12:2.49,.089);
  if(D)B(j%2?steel:rib,j*1.01,D+2,-4.493,.92,1.66,.1)
 }
 if(id===0||id===1){
  // Workshop truss and a pair of asymmetrical north-light bays at the depot.
  const depot=id===1;
  if(!shell)for(const c of depot?[-2.67,2.67]:[0]){
   const half=depot?2.67:5.44,rise=depot?1.56:1.91,peak=c+(depot?1.72:0);
   const ridge=roof+rise;
   for(const s of pair){
    const tip=c+half*s,dx=tip-peak,angle=Math.atan(-rise/dx);
    const length=Math.hypot(dx,rise);
    B(depot&&s===1?0x86a6a5:steel,(tip+peak)/2,roof+rise*.5,0,length+.187,.147,9.53,0,0,angle);
    for(let i=0;i<=6;i++){
     const t=i/6;
     B(edge,tip-dx*t,roof+t*rise+.078,0,.074,.094,9.56,0,0,angle)
    }
    for(const end of pair){
     const face=end*4.49;
     // A cut triangular end panel shares a plane with the wall, behind the truss.
     const g=new T.BufferGeometry(),a=X(tip),b=X(peak);
     g.setAttribute('position',new T.Float32BufferAttribute([a,roof,z+face,b,roof,z+face,b,ridge,z+face],3));
     g.setAttribute('uv',new T.Float32BufferAttribute([0,0,Math.abs(dx),0,Math.abs(dx),rise],2));
     g.setIndex((b-a)*end>0?[0,1,2]:[0,2,1]);g.computeVertexNormals();
     world.add(new T.Mesh(g,mat(depot?0x885d46:0x46565b)));
     bar(rib,tip,roof,end*4.695,peak,ridge,end*4.695,.174);
     for(let j=1;j<=3;j++){
      const h=rise*j/4,a=tip-dx*j/4;
      B(steel,a,roof+h/2,end*4.57,.097,h,.143);
      if(Math.abs(dx)>2)bar(trim,a,roof,end*4.57,a+dx/4,roof+h-rise/4,end*4.57,.064)
     }
    }
   }
   B(rib,peak,ridge+.09,0,.253,.145,9.68);
   for(const end of pair)B(steel,peak,roof+rise*.5,end*4.58,.159,rise,.19)
  }
  if(!depot){
   if(!shell)for(let j=-4;j<=4;j++)B(trim,0,roof+.85+j*.092,4.74,1.95,.046,.12,.2);
   // Travelling overhead hoist with paired flanges and a raised chain block.
   for(const h of [3.51,3.79])B(rib,0,h,1.82,10.14,.055,.503);
   B(steel,0,3.65,1.82,10.14,.26,.125);
   B(tint,-1.86,3.403,1.82,.924,.226,.619);
   R(dark,-1.86,3.18,1.82,.389,.68,.389,0,Math.PI/2);
   for(const s of pair){
    R(steel,-1.86+s*.33,3.18,1.82,.517,.075,.517,0,Math.PI/2);
    B(dark,-1.86+s*.12,2.937,1.82,.038,.44,.047)
   }
   B(rib,-1.86,2.759,1.82,.42,.177,.24);
   for(let x of [-3.8,-2.79]){
    R(edge,x,roof+1.66,-2,.642,2.7,.642);
    R(steel,x,roof+3.06,-2,.88,.156,.88);
    for(let y of [2.36,2.74])R(rib,x,roof+y,-2,.669,.198,.669)
   }
  }else{
   for(const s of pair){
    for(let j=0;j<4;j++)B(0xbd885b,3.61*s,2.72-j*.048,4.49+j*.30,2.88,.082,.334,.155);
    for(let j=-1;j<=1;j++)bar(steel,3.63*s+j*1.22,2.58,5.39,3.63*s+j*1.22,3.34,4.45,.047)
   }
  }
 }else if(id===2){
  // Insulated medical facade, deep sun visor, twin air handlers on a service plinth.
  if(!shell)B(rib,0,D+.51,4.515,10.24,.67,.132);
  if(!shell)B(ivory,0,D+.79,4.617,10.71,.098,.16);
  B(ivory,0,D+2.362,4.885,10.58,.146,.913);
  for(const s of pair){
   for(let j=0;j<3;j++)B(ivory,s*(3.697+j*.485),2.985,4.535,.456,.561,.158);
   if(!shell)B(rib,s*5.31,roof+.265,0,.23,.54,9.18);
   if(!shell)B(ivory,s*5.31,roof+.56,0,.28,.09,9.31);
   for(let j=0;j<5;j++)B(ivory,s*5.42,D+.563,(j-2)*1.7,.218,.7,1.64);
  }
  if(!shell)B(ivory,0,roof+.37,4.273,6.84,.79,.25);
  B(edge,0,roof+.135,1.08,5.05,.293,2.65);
  B(trim,0,roof+.97,1.08,4.74,1.52,2.31);
  B(steel,0,roof+1.77,1.08,4.95,.116,2.51);
  for(const s of pair){
   const a=1.16*s;
   R(shadow,a,roof+.99,2.249,1.35,.095,1.35,Math.PI/2);
   for(let i=0;i<5;i++)B(edge,a,roof+.99,2.322,.097,1.32,.052,0,0,Math.PI*i/5);
   R(trim,a,roof+.99,2.359,.39,.139,.39,Math.PI/2);
   B(steel,2.82*s,roof+.78,.81,.689,1.56,1.03);
   B(trim,2.82*s,roof+1.59,.81,.736,.125,1.09)
  }
 }else if(id===3){
  // Reinforced antenna mast. The offset parabolic reflector has a front and a shell.
  for(const s of pair){
   bar(steel,2+s*1.17,roof,-1,2,roof+5.21,-1,.114);
   bar(edge,2,roof,s*1.17-1,2,roof+5.21,-1,.091);
   for(let j=0;j<4;j++)bar(trim,2+s*(1.17-.24*j),roof+1.07*j,-1,2-s*(.93-.24*j),roof+1.07*(j+1),-1,.048);
   B(steel,s*4.04,D*.705,4.53,1.17,.4,.16);
   for(let i=-2;i<=2;i++)B(tint,s*4.04+i*.194,D*.705,4.625,.076,.157+.052*(i+2),.035);
  }
  const a=-2.21,b=1.28,h=roof+1.82;
  R(steel,a,roof+.86,b,1.01,1.729,1.01);
  R(edge,a,roof+.159,b,2.05,.318,2.05);
  R(tint,a,roof+1.32,b,1.027,.129,1.027);
  const point=(radius,theta,depth=.231*radius*radius)=>{
   const v=new V(radius*Math.cos(theta),radius*Math.sin(theta),depth);
   v.applyEuler(new T.Euler(-.613,-.43*r.flip,0,'YXZ'));
   return v.add(new V(X(a),h,z+b))
  };
  const rings=6,n=28,span=1.93;
  for(const front of [true,false]){
   const pos=[],uv=[],index=[];
   for(let j=0;j<=rings;j++)for(let i=0;i<n;i++){
    const rad=span*j/rings,t=i*2*Math.PI/n;
    pos.push(...point(rad,t,.231*rad*rad-(front?0:.092)).toArray());
    uv.push(rad*Math.cos(t),rad*Math.sin(t));
    if(j===0)continue;
    const k=(j-1)*n+i,l=(j-1)*n+(i+1)%n;
    index.push(k,k+n,l+n);
    if(j>1)index.push(k,l+n,l)
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setIndex(front?index:index.reverse());g.computeVertexNormals();
   world.add(new T.Mesh(g,mat(front?ivory:edge)))
  }
  const spoke=(c,x,y,w)=>strut(world,c,...x.toArray(),...y.toArray(),w);
  const focal=point(0,0,1.45);
  for(let i=0;i<n;i++){
   const t=i*2*Math.PI/n;
   spoke(steel,point(span,t),point(span,t+2*Math.PI/n),.139);
   if(i%7===0)spoke(edge,point(span,t),focal,.06)
  }
  spoke(steel,focal,point(0,0,1.79),.34);
  spoke(tint,point(0,0,1.79),point(0,0,1.88),.24)
 }else if(id===4){
  // Battered concrete corner plates and a low armoured observation cupola.
  for(const s of pair){
   for(const e of pair){
    B(concrete,s*5.233,1.84,e*4.332,.49,3.78,.57,0,0,s*.043);
    for(let j=0;j<3;j++)B(steel,s*5.278,1.27+j*.92,e*4.333,.56,.09,.63)
   }
   for(let j=-1;j<=1;j++){
    B(0x717762,s*4.037+j*.429,3.051,4.517,.41,.823,.167);
    B(steel,s*4.037+j*.429,3.051,4.635,.078,.54,.082,0,0,.24)
   }
   B(edge,s*5.27,roof+.317,0,.36,.653,8.41)
  }
  // Stagger seams and flatten the contact faces between sandbags.
  if(glbBank.scenery){
   for(let row=0;row<2;row++)for(let j=-1;j<=1;j++)
    scenery('SackRow',X(j*3.064+row*.22),roof+.315*row,r.z+4.078,row?.027:0,1.023,1,1)
  }else for(let row=0;row<2;row++)for(let i=-4;i<=4;i++){
   const a=i*1.032+(row?.207:-.207),y=roof+.152+.311*row;
   const sack=ball(world,i%3?0x918365:0xa99b79,X(a),y,z+4.088,1.23,.385,.879);
   sack.rotation.y=.067*Math.sin(3*i+row);
   B(0x776d54,a,y,4.099,1.064,.031,.885,0,.067*Math.sin(3*i+row))
  }
  if(!shell){
  R(steel,-.81,roof+.181,-.07,5.75,.37,4.76);
  R(0x666d54,-.81,roof+.638,-.07,5.33,.659,4.46);
  R(shadow,-.81,roof+1.185,-.07,4.82,.47,3.97);
  R(0x71775f,-.81,roof+1.568,-.07,5.67,.346,4.78);
  R(steel,-.81,roof+1.81,-.07,5.03,.165,4.16);
  for(let i=0;i<12;i++){
   const t=i*Math.PI/6;
   B(edge,-.81+2.441*Math.cos(t),roof+1.186,-.07+2.017*Math.sin(t),.164,.51,.157)
  }
  }
  for(let i=0;i<2;i++)R(steel,.66+i*.31,roof+2.53,.01,.045,1.87+i*.55,.045)
 }else{
  // Archive stacks beneath an elevated fire reservoir.
  if(!shell)for(let j=-3;j<=3;j++){
   const a=j*1.45;
   B(concrete,a,roof+.451,4.5,.365,1.013,.42);
   B(steel,a,roof+.666,4.722,.185,.326,.035)
  }
  for(const s of pair){
   B(concrete,4.891*s,roof/2,4.513,.321,roof,.315);
   for(const v of [-3.72,-2.89,2.89,3.72])B(concrete,5.411*s,D+1.711,v,.21,3.31,.129)
  }
  const a=-1.8,b=-.62;
  for(const s of pair)for(const k of pair){
   B(steel,a+s*1.1,roof+.829,b+k*1.1,.163,1.72,.163);
   bar(edge,a+s*1.1,roof,b+k*1.1,a-s*1.1,roof+1.62,b+k*1.1,.093)
  }
  B(steel,a,roof+1.688,b,3.69,.198,3.69);
  R(0x967354,a,roof+2.884,b,3.25,2.245,3.25);
  for(let i=0;i<4;i++)R(steel,a,roof+1.906+.641*i,b,3.32,.106,3.32);
  piece(world,'cone',edge,X(a),roof+4.282,z+b,3.88,.738,3.88);
  for(const s of pair)R(steel,a+s*.362,roof+2.133,b+1.75,.068,4.28,.068);
  for(let j=0;j<12;j++)B(trim,a,roof+.29+j*.34,b+1.75,.771,.05,.05)
 }
}
