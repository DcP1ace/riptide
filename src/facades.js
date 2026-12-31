// Extruded, chamfered profiles for folded steel and architectural precast.
// The section is in metres, so changing the span leaves corner radii intact.
function formedBeam(c,from,to,width,depth,bevel=.024){
 const direction=to.clone().sub(from),len=direction.length();
 const w=width/2,d=depth/2,r=Math.min(w*.79,d*.79,bevel);
 const seam=[[-w+r,-d],[w-r,-d],[w,-d+r],[w,d-r],[w-r,d],[-w+r,d],[-w,d-r],[-w,-d+r]];
 const pos=[],uv=[],indices=[];
 function quad(i,j){
  const k=pos.length/3;
  for(const [a,y] of [[i,0],[j,0],[j,len],[i,len]]){
   const [x,z]=seam[a];pos.push(x,y,z);uv.push(x+z,y)
  }
  indices.push(k,k+2,k+1,k,k+3,k+2)
 }
 for(let i=0;i<8;i++)quad(i,(i+1)%8);
 for(const y of [0,len]){
  const k=pos.length/3;
  for(const [x,z] of seam){pos.push(x,y,z);uv.push(x,z)}
  for(let i=1;i<7;i++)indices.push(k,k+i+(y?1:0),k+i+(y?0:1))
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(indices);g.computeVertexNormals();
 const m=new T.Mesh(g,mat(c));m.position.copy(from);
 m.quaternion.setFromUnitVectors(new V(0,1,0),direction.normalize());world.add(m);
 return m
}

// Add surface type at authoring time. It survives the static mesh merge and
// keeps glazing, ribbed steel, cast concrete and ceramic on one draw call.
function clad(mesh,kind=1){mesh.userData.finish=kind;return mesh}
function facilityFinish(r,{B,R,H,dark,edge,trim,tint,X,gate}){
 const D=r.deck,top=D?D+3.53:H+.24,accent=[0xb17140,0x945b3c,0x508e80,0x45687a,0x686e53,0x928975][r.id];
 const steel=0x39454b,metal=0x737e80,bronze=0x926344;
 const p=(x,y,z)=>new V(X(x),y,r.z+z);
 const rail=(color,x,y,z,u,v,b,w,d)=>formedBeam(color,p(x,y,z),p(u,v,b),w,d);
 const pair=[-1,1];
 // Lamellae, gasket returns and splayed brick reveals around the openings.
 for(const s of pair){
  const middle=s*(5.29+gate)/2,span=5.29-gate;
  rail(0x858a83,middle-span/2+.14,1.069,4.56,middle+span/2-.14,1.069,4.56,.119,.331);
  for(const k of pair){
   const u=middle+k*(span/2-.56);
   B(0x252e31,u,1.77,4.466,.064,1.325,.29,0,.29*k);
   B(metal,u,2.391,4.59,.123,.044,.024);
   B(metal,u,1.208,4.59,.123,.044,.024)
  }
  // Kick plates, fasteners and folded drip grooves.
  const post=s*5.152;
  rail(steel,post,.12,4.606,post,top-.17,4.606,.192,.122);
  rail(accent,post,.08,4.629,post,.814,4.629,.28,.163);
  for(const y of [.202,.675,2.37,H-.54,top-.323]){
   R(trim,post,y,4.72,.05,.048,.05,Math.PI/2)
  }
  rail(steel,s*5.331,.17,-4.3,s*5.331,top,-4.3,.21,.24);
  // Insulated conduit runs down to a recessed fuse panel by the secondary exit.
  rail(metal,-5.468,2.765,.78+s*1.112,-5.468,.075,.78+s*1.112,.18,.105);
  if(D){
   rail(metal,s*5.405,D+1.006,-4.31,s*5.405,D+1.006,4.31,.127,.364);
   for(const b of pair){
    for(const dz of [-.88,.88]){
     B(steel,s*5.447,D+2.554,b*1.42+dz,.454,.078,.078,0,0,s*.56)
    }
    B(0x667784,s*5.536,D+2.472,b*1.42,.51,.08,2.33,0,0,-s*.165)
   }
  }
 }
 rail(steel,-5.44,2.88,-.61,-5.44,2.88,2.17,.24,.227);
 B(steel,-5.515,2.968,.78,.64,.1,2.96,0,0,.122);
 B(metal,-5.432,1.571,2.505,.187,.648,.454);
 B(steel,-5.537,1.571,2.505,.068,.571,.379);
 for(let i=0;i<4;i++)B(trim,-5.587,1.39+i*.061,2.5,.053,.024,.25);
 R(metal,-5.42,(top+1.81)/2,2.505,.071,top-1.81,.071);
 // Ventilator, crossed guards, compressor lines and service hatch on the back.
 const u=r.id%2===0?3.42:-3.42;
 rail(steel,u-1.31,.27,-4.65,u+1.31,.27,-4.65,.294,.4);
 clad(B(0x98a29a,u,1.128,-4.606,2.28,1.37,.341),4);
 B(steel,u,1.76,-4.77,2.405,.093,.291);
 R(dark,u-.43,1.095,-4.805,1.045,.122,1.045,Math.PI/2);
 for(let j=0;j<5;j++)B(metal,u-.43,1.095,-4.883,.061,.966,.033,0,0,j*Math.PI/5);
 R(edge,u-.43,1.095,-4.923,.232,.126,.232,Math.PI/2);
 for(let i=0;i<8;i++)B(steel,u+.584,.72+i*.105,-4.818,.807,.049,.123,.22);
 for(let k of pair){
  const x=u+k*.143;
  R(k<0?bronze:metal,x,(top+1.81)/2,-4.661,.081,top-1.81,.081);
  for(let j=2.29;j<top;j+=1.49)R(dark,x,j,-4.661,.107,.089,.107)
 }
 // A weather lip protects the door and leaves room for the rolling shutter.
 const edgeX=gate+.59;
 rail(steel,-edgeX,2.918,5.621,edgeX,2.918,5.621,.115,.154);
 for(let i=-4;i<=4;i++)B(metal,i*edgeX*.21,2.87,5.007,.061,.06,1.064);
 for(const k of pair){
  R(edge,k*edgeX,2.932,5.63,.13,.111,.13,Math.PI/2);
  B(0x172027,k*(gate+.218),.316,4.54,.294,.533,.171);
  for(let i=0;i<3;i++)B(accent,k*(gate+.218),.197+i*.125,4.632,.209,.059,.019,0,0,.332*k)
 }
 // Weatherproof light fittings on articulated brackets. The shades cast down
 // rather than floating a marker at the origin of the doorway.
 const low=H<3.8,sg=low?3.25:H-.29,depth=low?5.62:4.58;
 for(const s of pair){
  const a=s*2.36,h=sg+(low?.358:.456);
  B(steel,a,h-.076,depth-.08,.086,.23,.12);
  B(metal,a,h+.005,depth+.069,.046,.055,.362);
  B(steel,a,h-.039,depth+.257,.624,.124,.211,.32);
  B(bmat(0xffdda0),a,h-.095,depth+.228,.541,.038,.116,.32);
  lampGlow(X(a),h-.146,r.z+depth+.269,1.24,0xffcf82,.385).scale.y=.784
 }
 if((r.id===0||r.id===1)&&!glbBank.scenery){
  // Offset rooftop exhaust, with a curved return and strap collars.
  const y=top+(r.id===0?1.62:1.353);
  for(let u of [2.694,3.334]){
   const bend=new T.Mesh(new T.TorusGeometry(.42,.135,7,12,Math.PI/2),mat(metal));
   bend.position.copy(p(u,y-.42,1.59));bend.rotation.y=Math.PI/2;world.add(bend);
   R(metal,u,y,3.026,.27,2.89,.27,Math.PI/2);
   R(metal,u,y-.997,1.17,.27,1.16,.27);
   for(let b of [1.68,2.65,3.66,4.35])R(steel,u,y,b,.31,.092,.31,Math.PI/2);
   B(steel,u,top+(y-top)/2,4.28,.103,y-top,.141)
  }
  B(steel,3.014,y-.146,4.374,1.421,.742,.409);
  for(let i=0;i<6;i++)B(metal,3.014,y-.411+i*.101,4.607,1.23,.037,.154,.321)
 }
 if(r.id===3||r.id===5){
  // Roof service rail, supports and a kickboard behind the parapet.
  for(const side of pair){
   const a=side*5.152;
   B(steel,a,top+.11,0,.13,.22,8.86);
   for(let i=-3;i<=3;i++)B(metal,a,top+.538,i*1.413,.059,1.079,.059);
   for(const h of [.584,1.073])R(h<1?steel:accent,a,top+h,0,.058,8.61,.058,Math.PI/2)
  }
 }
 // Flanged steel columns, shallow hanging cable runs and suspended fixtures inside.
 for(const s of pair){
  const x=s*4.72,y=H-.29;
  rail(steel,x,.08,-4.02,x,H-.17,-4.02,.228,.25);
  for(let j=0;j<3;j++)R(j===1?bronze:metal,x-s*(.198+j*.139),y,0,.076,8.33,.076,Math.PI/2);
  for(let z of [-3.4,-1.16,1.16,3.4]){
   B(steel,s*4.35,y-.087,z,.772,.067,.111);
   B(steel,s*4.017,H-.187,z,.048,.39,.092)
  }
 }
}

function freightFacade(x,z,w,d,col){
 const steel=0x38464a,cap=0x88928d,gold=0xbb843e;
 // Projecting jambs, sloped bracing and gasketed ribbon windows on both elevations.
 for(const side of [-1,1]){
  const b=z+side*(d/2+.36);
  for(const s of [-1,1]){
   const a=x+s*(w/2-.29),p=x+s*3.21,mid=x+s*w*.325;
   formedBeam(steel,new V(a,.22,b),new V(a,6.4,b),.32,.26);
   formedBeam(steel,new V(p,0,b),new V(p,3.971,b),.209,.194);
   formedBeam(0x778387,new V(mid-w*.124,3.856,b),new V(mid+w*.124,3.856,b),.145,.409);
   for(const v of [-1,1]){
    strut(world,steel,mid+v*w*.089,6.19,b,mid+v*w*.089,5.81,b+side*.611,.058)
   }
   cube(world,steel,mid,5.81,b+side*.244,w*.253,.116,.838,side*.118);
   for(let i=-2;i<=2;i++)cube(world,cap,mid+i*w*.043,5.21,b,.028,.82,.069);
   for(let i=0;i<6;i++){
    const u=i*.232+.28;
    cube(world,gold,p,u,b+side*.116,.195,.107,.044,0,0,s*.36)
   }
   for(let i of [-1,1]){
    const q=a-s*(1.028+i*.096);
    rod(world,i===-1?cap:steel,q,3.11,b+side*.088,.113,6.169,.113);
    for(let y of [.54,2.77,5.87])rod(world,steel,q,y,b+side*.088,.141,.102,.141)
   }
   // Same folded sheets return round the gable with a concrete footing.
   const gx=x+s*(w/2+.237),gz=z+side*(d+4)/4;
   cube(world,steel,gx,.53,gz,.153,1.06,(d-4)/2);
   cube(world,cap,gx,1.108,gz,.216,.089,(d-4)/2);
   strut(world,steel,gx,1.189,z+side*2.33,gx,5.983,z+side*(d/2-.32),.132);
   strut(world,steel,gx,5.983,z+side*2.33,gx,1.189,z+side*(d/2-.32),.132)
  }
  formedBeam(steel,new V(x-3.54,4.115,b+side*.649),new V(x+3.54,4.115,b+side*.649),.216,.19);
  for(let i=-4;i<=4;i++)cube(world,steel,x+i*.74,3.942,b,.073,.122,1.205)
 }
}

// World-space weathering follows the wall across separate lintels and jambs.
// One extra float per static vertex. No extra passes or texture fetches for props.
function facadeShader(sh){
 wallShader(sh);
 sh.vertexShader='attribute float finish;varying vec4 wallData;\n'+sh.vertexShader.replace(
  '#include <begin_vertex>','#include <begin_vertex>\nwallData=vec4(normal,finish);');
 sh.fragmentShader='varying vec4 wallData;\n'+sh.fragmentShader.replace('#include <output_fragment>',`
 if(wallData.w>.5 && abs(wallData.y)<.8){
  vec3 N=normalize(wallData.xyz);
  vec3 E=normalize(eyeWS-yardPos);
  vec2 coord=vec2(abs(N.x)>abs(N.z)?yardPos.z:yardPos.x,yardPos.y);
  vec4 streak=texture2D(erosion,coord*vec2(.48,.039));
  vec4 grain=texture2D(erosion,coord*vec2(.29,.23));
  float rain=smoothstep(.35,.84,streak.r+.12*grain.g);
  float dist=distance(eyeWS,yardPos);
  float pixel=max(fwidth(coord.x),fwidth(coord.y));
  float detail=(1.-smoothstep(16.,56.,dist))*(1.-smoothstep(.016,.077,pixel));
  vec3 patina=mix(vec3(.82,.84,.83),vec3(1.13,1.08,1.02),grain.r);
  outgoingLight*=patina*(1.16-.32*rain);
  if(wallData.w<1.5){
   // Cast panels: recessed form ties, grout reveals, efflorescence and damp plinths.
   vec2 panel=fract(coord/vec2(1.92,.86)+vec2(.25,0.));
   vec2 margin=min(panel,1.-panel)*vec2(1.92,.86);
   float joint=min(margin.x,margin.y);
   float pit=length(margin-vec2(.183,.155));
   float bump=1.-smoothstep(.009,.029,pit);
   float cavity=1.-smoothstep(.002,.013+min(pixel,.04)*.55,joint);
   outgoingLight*=1.-detail*(.48*cavity+.50*bump);
   outgoingLight+=vec3(.043,.037,.031)*detail*(1.-smoothstep(.0,.007,abs(joint-.016)));
   float damp=1.-smoothstep(.14,1.7,coord.y+.66*(grain.r-.58));
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.48,.54,.43),damp*.74);
   outgoingLight+=vec3(.049,.045,.033)*smoothstep(.75,.92,grain.g)*detail;
  }else if(wallData.w<2.5){
   // Corrugated ribs have a narrow turned edge and a dark lap.
   float phase=abs(fract(coord.x*4.1)-.5);
   float ridge=smoothstep(.228,.319,phase)-smoothstep(.357,.427,phase);
   float sheen=1.-smoothstep(.018,.066,abs(phase-.223));
   outgoingLight*=1.+detail*(.185*sheen-.246*ridge-.072*smoothstep(.26,.34,phase));
   float rust=smoothstep(.72,.88,streak.r*.72+grain.g*.21+grain.r*.24);
   outgoingLight=mix(outgoingLight,vec3(.128,.064,.034),rust*.52);
  }else if(wallData.w<3.5){
   vec3 ray=reflect(-E,N);
   float f=pow(1.-abs(dot(N,E)),3.);
   float strip=smoothstep(.105,.12,ray.y+streak.g*.019);
   vec3 skyGlass=mix(vec3(.018,.033,.04),vec3(.157,.223,.25),strip);
   outgoingLight=mix(outgoingLight*.38,skyGlass,.57+.39*f)+vec3(.041)*rain;
  }else if(wallData.w>4.5){
   // Exposed enamel, oxide and rain streaks under the top rail of each freight box.
   float drop=mod(coord.y,3.1);
   float runoff=texture2D(erosion,coord*vec2(1.35,.043)).r;
   float seam=smoothstep(2.1,3.04,drop)+1.-smoothstep(.02,.7,drop);
   float pit=smoothstep(.69,.85,.45*grain.g+.56*runoff+.27*seam);
   float oxide=smoothstep(.64,.86,.63*runoff+.22*streak.r+.14*grain.r+.24*seam);
   outgoingLight*=.78+.32*rain+.15*grain.r;
   outgoingLight=mix(outgoingLight,vec3(.163,.069,.031)*(.42+grain.r),.82*oxide);
   outgoingLight=mix(outgoingLight,vec3(.23,.216,.187),pit*detail*.65);
   float gleam=pow(max(dot(N,normalize(E+sunVec)),0.),22.);
   outgoingLight+=sunTint*gleam*(.07+.09*grain.g)*(1.-oxide);
  }else{
   vec2 tile=abs(fract(coord*vec2(.83,1.66))-.5);
   outgoingLight*=1.-detail*.273*smoothstep(.466,.497,max(tile.x,tile.y));
  }
 }
 #include <output_fragment>`);
}

// Retain a distant industrial horizon when a single building is isolated.
function inspectionQuay(r){
 const {x,z}=r;
 // Three continuous ridgelines behind tanks and gantries. The silhouette is
 // sampled around the orbit centre, with a skirt below the ground plane.
 for(let layer=0;layer<3;layer++){
  const n=192,pos=[],uv=[],ix=[],radius=111+layer*33;
  for(let k=0;k<=n;k++){
   const t=k*Math.PI*2/n,u=t+layer*1.74;
   const y=9+layer*5.6+4*Math.cos(u*7)+2*Math.sin(u*13)+Math.sin(u*32)+.49*Math.cos(u*71);
   for(const h of [-19,y]){
    pos.push(x+radius*Math.cos(t),h,z+radius*Math.sin(t));uv.push(k/n,h/24)
   }
   if(k){const m=2*k;ix.push(m-2,m,m-1,m,m+1,m-1)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  world.add(new T.Mesh(g,mat([0x58686c,0x647c82,0x829298][layer])))
 }
 for(let i=0;i<14;i++){
  const t=i*2*Math.PI/14,h=5+Math.sin(i*7)*1.52;
  const a=x+Math.cos(t)*74,b=z+Math.sin(t)*74;
  for(const j of [-1,1]){
   rod(world,0x59686c,a+j*4,h*.5,b,7.8,h,7.8);
   for(const y of [h*.4,h*.87,h])rod(world,0x333f45,a+j*4,y,b,8,.176,8)
  }
  if(i%3===1){
   rod(world,0x636159,a,h+6,b,1.37,12,1.37);
   for(let j=0;j<3;j++)rod(world,0x994132,a,h+7+j*2,b,1.418,1.05,1.418)
  }
 }
 for(let j of [-1,1]){
  crane(x+44*j,z-48*j,j*.37);
  crane(x-36*j,z-62*j,j*.57);
  const y=.024;
  for(let i=-5;i<=5;i++){
   cube(world,0xc39850,x+i*1.42,y,z+j*6.392,1.12,.022,.082);
   cube(world,0xc39850,x+j*7.814,y,z+i*1.145,.082,.022,.914)
  }
  for(let i=-4;i<=4;i++){
   cube(world,0x263137,x+j*6.186,y,z+i*1.142,.38,.022,1.122);
   for(let k=-3;k<=3;k++)cube(world,0x586165,x+j*6.186,y+.009,z+i*1.142+k*.15,.367,.022,.055)
  }
 }
}
