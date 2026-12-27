// Slots store local option indices. Only ownership is shared across guns.
const mountNames=['瞄准镜','枪口','握把','弹匣','枪托'];
const mountTable=[
 [
 ['原配瞄具',0,'保留武器原有视野与开镜速度。',{}],
 ['微光红点',0,'1× 红点，开镜耗时 −18%，视野开阔。',{power:1,aimTime:.82}],
 ['棱镜 2×',1800,'2× 环形分划，开镜耗时 +8%，散布 −10%。',{power:2,aimTime:1.08,disp:.9}],
 ['远山 4×',4800,'4× 十字分划，开镜耗时 +25%，散布 −22%。',{power:4,aimTime:1.25,disp:.78}]
 ],[
 ['标准枪口',0,'标准枪声与枪口火光。',{}],
 ['消焰器',0,'抑制枪口火光，水平后坐 −10%。',{lateral:.90}],
 ['枪口补偿器',8500,'垂直与水平后坐均降低 28%。',{vertical:.72,lateral:.72}],
 ['静默消音器',5200,'枪声警戒范围缩至 14 米，隐藏火光，开镜耗时 +10%。',{quiet:true,aimTime:1.1}]
 ],[
 ['无前握把',0,'保留原厂操控。',{}],
 ['轻型斜握把',0,'开镜耗时 −12%，水平后坐 +6%。',{aimTime:.88,lateral:1.06}],
 ['垂直握把',2200,'垂直后坐 −20%，开镜移速 −6%。',{vertical:.8,strafe:.94}],
 ['稳定三角握把',3400,'水平后坐 −30%，散布 −12%，开镜耗时 +8%。',{lateral:.7,disp:.88,aimTime:1.08}]
 ],[
 ['标准弹匣',0,'原配容量与换弹速度。',{}],
 ['快拔弹匣',0,'换弹耗时 −22%，容量 −3 发。',{reload:.78,rounds:-3}],
 ['扩容弹匣',6000,'容量 +8 发，保持标准换弹速度。',{rounds:8}],
 ['大容量弹鼓',7800,'容量 +18 发，换弹耗时 +24%，开镜耗时 +16%。',{rounds:18,reload:1.24,aimTime:1.16}]
 ],[
 ['原装枪托',0,'保留原厂机动性与回正速度。',{}],
 ['轻量枪托',0,'开镜移速 +18%，垂直后坐 +10%。',{strafe:1.18,vertical:1.1}],
 ['缓冲枪托',2600,'垂直后坐 −12%，回正速度 +25%，开镜耗时 +6%。',{vertical:.88,center:1.25,aimTime:1.06}],
 ['重型枪托',4100,'双向后坐 −18%，开镜移速 −14%，散布 −10%。',{vertical:.82,lateral:.82,strafe:.86,disp:.9}]
 ]
].map((group,slot)=>group.map(([name,price,desc,fx],choice)=>({name,price,desc,fx,slot,choice,id:'mount'+slot+'_'+choice,r:price>=5000?4:price>=2500?3:price?2:1})));
const allParts=mountTable.flat().filter(it=>it.price);
const primaryGuns=[0,1,2,4,5];
const defaultFit=()=>[0,0,0,0,0];
const partOwned=it=>!!it&&(!it.price||save.parts.includes(it.id));
function initFits(){
 save.parts=Array.isArray(save.parts)?save.parts:[];
 const first=!Array.isArray(save.fits),legacy=defaultFit();
 for(const [index,slot] of [[0,3],[1,1]]){
 const id=mountTable[slot][2].id;
 if(save.mods[index]&&!save.parts.includes(id))save.parts.push(id);
 if(save.mods[index])legacy[slot]=2
 }
 const total=Math.max(guns.length,6);
 save.fits=Array.from({length:total},(_,i)=>mountTable.map((table,s)=>{
 let v=first?legacy[s]:save.fits[i]?.[s];return Number.isInteger(v)&&partOwned(table[v])?v:0
 }))
}
initFits();
function tune(i,fit=save.fits[i]||defaultFit()){
 const g=guns[i],fx=fit.map((k,s)=>mountTable[s][k||0].fx);
 const factor=k=>fx.reduce((v,o)=>v*(o[k]??1),1);
 const power=fx[0].power,zoom=power?Math.atan(Math.tan(75*rad/2)/power)*2/rad:g.zoom;
 const vertical=factor('vertical'),lateral=factor('lateral');
 const magDelta=i===4?[0,-2,4,8][fit[3]||0]:i===5?[0,-15,20,35][fit[3]||0]:(fx[3].rounds||0);
 return {...g,fit:fit.slice(),power,zoom,quiet:!!fx[1].quiet,vertical,lateral,
 kick:g.kick*vertical,side:g.kick*lateral,cap:Math.max(1,g.cap+magDelta),load:g.load*factor('reload'),
 aimRate:([16,23,11,26,18,10][i]||15)/factor('aimTime'),disp:factor('disp'),strafe:factor('strafe'),center:factor('center')}
}
function installPart(i,it){
 if(!it||!partOwned(it))return;
 if(!save.fits[i])save.fits[i]=defaultFit();
 save.fits[i][it.slot]=it.choice
}
function unlockPart(it){
 if(!it||partOwned(it)||save.money<it.price||mode!=='home')return false;
 save.money-=it.price;save.parts.push(it.id);
 if(it.choice===2&&it.slot===3)save.mods[0]=true;
 if(it.choice===2&&it.slot===1)save.mods[1]=true;
 return true
}
function fitLabel(i){const f=save.fits[i]||defaultFit(),n=f.filter(Boolean).length;return n?'改装 '+n+'/5':'原厂'}
function fitSummary(i){return (save.fits[i]||defaultFit()).map((v,s)=>v?mountTable[s][v].name:'').filter(Boolean).join(' · ')||'原厂配置'}
