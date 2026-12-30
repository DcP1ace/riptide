/* Transient, low pressure pulse, mechanical action and two delayed port reflections.
   Each flavor gets several noise takes baked on first use to keep automatic fire light. */
const reports=new Map();
function reportBuffer(kind,take){
 const id=kind*4+take;
 if(reports.has(id))return reports.get(id);
 const [freq,body,tail,attack,metal]=([
 [128,.113,.48,.87,1980],[175,.066,.32,.68,2630],[92,.185,.81,1,1350],[203,.087,.36,.73,3100],[117,.1,.56,.57,1240],
 [74,.215,.74,1.08,1520],[106,.138,.54,.93,2860]
 ][kind]||[128,.113,.48,.87,1980]);
 const sr=ac.sampleRate,buf=ac.createBuffer(1,Math.ceil(sr*tail),sr),out=buf.getChannelData(0);
 let lp=0,mid=0,air=0,bass=0,phase=0,action=0;
 for(let j=0;j<out.length;j++){
 let t=j/sr,n=Math.random()*2-1,bolt=t-body*.4;
 lp+=.043*(n-lp);mid+=.23*(n-mid);air+=.71*(n-air);bass+=.016*(n-bass);
 phase+=Math.PI*2*freq*(.68+2.5*Math.exp(-t*84))/sr;
 action=bolt<0?0:((air-mid)*.55+Math.sin(6.283*metal*bolt)*.1)*Math.exp(-bolt*143);
 let snap=(air-mid)*1.48*Math.exp(-t*93)+(mid-lp)*2.45*Math.exp(-t*49);
 let punch=(Math.sin(phase)*.51+lp*3.4)*Math.exp(-t*4/body);
 let echo=(bass*3.5+lp*.93+mid*.35)*Math.exp(-t*6/tail);
 out[j]=Math.tanh((snap+punch+action+echo)*attack)*Math.min(1,j/6)*Math.min(1,(out.length-j)/200)
 }
 reports.set(id,buf);return buf
}
// Build one take per idle interval rather than synthesizing every first burst on the input path.
function warmReports(kit){
 if(!ac||!save.vol||!window.requestIdleCallback)return;
 const current=p,queue=[];
 for(const kind of [kit===4?5:kit===5?6:kit,3,4]){
  for(let i=0;i<4;i++)if(!reports.has(kind*4+i))queue.push([kind,i])
 }
 function next(deadline){
  if(current!==p||!queue.length||!save.vol||mode==='end'||mode==='home')return;
  if(deadline.timeRemaining()>=4&&mode==='play')reportBuffer(...queue.shift());
  if(queue.length)requestIdleCallback(next,{timeout:350})
 }
 if(queue.length)requestIdleCallback(next)
}
function gunshot(gain=1,pan=0,preview=null,quiet=null){
 if(!ac||!save.vol)return;
 const enemyShot=preview===null&&gain!==1;
 const gunIdx=enemyShot?-1:(preview??(weapon?3:p.kit));
 const kind=enemyShot?4:(gunIdx===4?5:gunIdx===5?6:gunIdx);
 let fit=(!enemyShot&&gunIdx!==3)?(preview===null?activeGun().fit:save.fits?.[gunIdx]):null;
 let silenced=!enemyShot&&(quiet??(preview===null?!!activeGun().quiet:fit?.[1]===3));
 let buf=reportBuffer(kind,Math.floor(Math.random()*4));
 const play=(delay,level,balance,speed,low)=>{
 const src=ac.createBufferSource(),v=ac.createGain(),side=ac.createStereoPanner();
 src.buffer=buf;src.playbackRate.value=speed*(.975+.05*Math.random());v.gain.value=level*gain;
 if(low){let f=ac.createBiquadFilter();f.frequency.value=low;src.connect(f);f.connect(v)}else src.connect(v);
 side.pan.value=clamp(balance,-1,1);v.connect(side);side.connect(master);src.start(ac.currentTime+delay)
 };
 master.gain.value=save.vol*.008;
 const lowAmmo=()=>{if(preview===null&&!enemyShot&&p.ammo[weapon]<5)sound(2670,.06,.095,'triangle',1630,.032)};
 const extraFoley=()=>{
  if(!enemyShot&&gunIdx!==4){
   const returnAt=[.046,.032,.068,.039,0,.053][gunIdx]||.047;
   const force=gain*(silenced?.105:.075);
   sound(gunIdx===1?3100:2300,.029,force,'noise',0,returnAt,pan+.11);
   sound(gunIdx===2?148:208,.042,force*.95,'triangle',92,returnAt+.004,pan+.07)
  }
  if(gunIdx===4){sound(silenced?68:78,.115,.24*gain,'sine',32,0,pan);mechanical((silenced?.38:.5)*gain,.15)}
  else if(gunIdx===5){sound(3920,.042,.085*gain,'triangle',2460,.022,pan+.14);sound(5180,.028,.05*gain,'sine',4080,.036,pan+.18)}
 };
 if(silenced){
 play(0,.38,pan,1.16,1020);play(.042,.1,pan+.18,.76,540);
 sound(164,.082,.24*gain,'sine',44,0,pan);sound(92,.065,.16*gain,'triangle',38,.005,pan);
 sound(2450,.044,.15*gain,'noise',2450,.002,pan);mechanical(.48*gain,.012);extraFoley();lowAmmo();return
 }
 play(0,.97,pan,1,kind===4?3300:0);
 play(.066,.21,pan-.45,.87,1640);play(.149,.14,pan+.53,.74,960);
 if(fit?.[1]===2){sound(195,.055,.15*gain,'triangle',58,.002,pan);sound(3600,.034,.11*gain,'noise',3600,.003,pan)}
 else if(fit?.[1]===1)sound(2840,.048,.045*gain,'sine',2420,.008,pan);
 extraFoley();lowAmmo()
}
function reloadFoley(stage,mag=0,gunIdx=-1,dry=true){
 const g=gunIdx>=0?gunIdx:(typeof weapon!=='undefined'&&weapon?3:typeof p==='object'&&p?p.kit:0);
 if(stage===3){
  // SG-12 12ga shell brass-latch feed click
  sound(1840,.048,.14,'triangle',1120);sound(3280,.032,.09,'sine',2640,.012);sound(240,.055,.13,'sine',110,.008);
  return
 }
 if(stage===4){
  // MG-24 disintegrating brass belt drape + feed-tray top cover slam
  for(let k=0;k<4;k++)sound(3420+k*290,.034,.075,'triangle',2280+k*180,k*.026,.12);
  mechanical(1.15,.11);sound(142,.095,.22,'sine',54,.115);
  return
 }
 if(g===3&&stage===2){
  // P-12 crisp steel pistol slide release snap
  sound(2960,.045,.16,'triangle',1740);sound(1420,.055,.15,'sine',620,.01);mechanical(.68,.006);
  return
 }
 if(g===4&&stage===2){
  pumpFoley(.95);return
 }
 if(!mag){
 if(stage===0){mechanical(.85);sound(1520,.038,.09,'triangle',880,.012)}
 else if(stage===1){mechanical(1.3);sound(196,.062,.16,'sine',78,.014)}
 else if(dry){mechanical(.82);sound(2480,.052,.15,'triangle',1340,.008);sound(2180,.13,.28,'noise')}
 return
 }
 if(mag===1){
 if(stage===0){mechanical(.76);sound(1680,.038,.11,'triangle',920,.01)}
 else if(stage===1){mechanical(1.12);sound(1920,.042,.13,'sine',1180,.014)}
 else if(dry){mechanical(.76);sound(2650,.11,.26,'noise');sound(1780,.045,.13,'triangle',920,.012)}
 }else if(mag===2){
 if(stage===0)mechanical(.92);
 else if(stage===1){mechanical(1.35);sound(185,.07,.16,'sine',72,.02)}
 else if(dry){mechanical(.84);sound(2360,.05,.14,'triangle',1260,.01);sound(2120,.14,.3,'noise')}
 }else{
 if(stage===0){mechanical(1.05);sound(148,.11,.22,'sine',52,.018)}
 else if(stage===1){mechanical(1.45);sound(126,.13,.26,'triangle',46,.015);sound(940,.065,.12,'sine',610,.05)}
 else if(dry){mechanical(.95);sound(1860,.16,.34,'noise');sound(162,.08,.18,'sine',64,.02)}
 }
}
function pumpFoley(level=.82,delay=0){
 sound(2340,.048,.14*level,'triangle',1180,delay);
 sound(310,.065,.15*level,'sine',115,delay+.01);
 sound(2780,.052,.16*level,'triangle',1640,delay+.085);
 sound(240,.06,.14*level,'sine',96,delay+.092)
}
function tacSprintFoley(){
 sound(210,.095,.12,'triangle',86);
 sound(1320,.055,.07,'sine',760,.015)
}
function inspectFoley(phase=0){
 if(!phase){
  sound(420,.075,.085,'triangle',220);
  sound(1860,.042,.065,'sine',1240,.035)
 }else{
  sound(360,.08,.08,'triangle',195);
  sound(2240,.038,.06,'sine',1580,.03)
 }
}
function mechanical(level=1,delay=0){
 sound(4200,.066,.38*level,'noise',0,delay);
 sound(1270,.043,.14*level,'triangle',550,delay);
 sound(1600,.093,.34*level,'noise',0,delay+.038);
 sound(260,.08,.16*level,'sine',94,delay+.036)
}
let lastClinkAt=-1,clinkStep=0;
function shellClink(impactSpeed=1){
 if(typeof p==='object'&&p)p.shellClinks=(p.shellClinks||0)+1;
 if(!ac||!save.vol||elapsed-lastClinkAt<.15)return;
 lastClinkAt=elapsed;clinkStep=(clinkStep+1)%5;
 const base=[2760,3020,2630,3180,2870][clinkStep],g=clamp(impactSpeed*.024,.02,.068);
 const pan=[.22,.34,.16,.3,.25][clinkStep];
 sound(base,.058,g,'sine',base*.96,0,pan);
 sound(base*1.53,.042,g*.62,'triangle',base*1.48,.003,pan);
 sound(base*2.18,.026,g*.34,'sine',base*2.12,.02,pan+.06)
}
function discoverySound(r){
 if(r<4){sound(1200,.085,.22,'noise');sound(330+r*128,.15,.15,'sine',490+r*185,.02);return}
 const red=r===5;
 sound(red?145:240,red?.86:.41,red?.48:.29,'sine',red?34:83);
 sound(red?2250:3600,.38,.36,'noise');
 if(red){sound(98,.5,.15,'triangle',690,.02);sound(610,.76,.31,'noise',0,.18)}
 const ring=red?[452,905,1438,2264,3160]:[890,1338,2240,3042];
 ring.forEach((hz,i)=>sound(hz,(red?1.56:1.04)-i*.08,.17/(1+i*.4),'sine',hz*1.005,i*(red?.062:.035),(i%2?1:-1)*.42));
 for(let j=0;j<(red?12:6);j++)sound(1920+Math.random()*2100,.21,.038,'sine',3100+j*90,.11+j*.041,Math.sin(j*4)*.7)
}
