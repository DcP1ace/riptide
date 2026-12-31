// Riptide v4.0 Pillar 4: 6 COD PBR Weapon Mastery Camo Skins, Red/Gold Collector Vault & 12 Tactical Medals.
const CAMO_SKINS=[
 {
  id:0,name:'原厂军工黑',code:'FACTORY BLACK',price:0,free:true,req:'原厂标配军工阳极氧化涂装',
  swatch:'linear-gradient(135deg,#3b4750 0 52%,#1b2228 52%)',accent:'#9ab0bc',
  check:()=>true,zones:null
 },
 {
  id:1,name:'荒漠猎鹰',code:'DESERT FDE',price:0,free:true,req:'免费战术沙漠陶瓷涂装',
  swatch:'linear-gradient(135deg,#cfb184 0 58%,#2b3137 58%)',accent:'#dfbe8f',
  check:()=>true,
  zones:{
   body:{color:'#ccb084',metalness:.24,roughness:.50},
   barrel:{color:'#2d3339',metalness:.84,roughness:.32},
   accent:{color:'#b88950',metalness:.88,roughness:.25},
   grip:{color:'#5e4d39',metalness:.08,roughness:.76}
  }
 },
 {
  id:2,name:'深海数码',code:'NAVY DIGITAL',price:2400,free:false,req:'累计击倒 5 名敌人解锁（或 ⓒ 2,400 直购）',
  swatch:'linear-gradient(135deg,#39556b 0 42%,#6396b8 42% 68%,#1c2b38 68%)',accent:'#6bc8ff',
  check:()=>(save.kills||0)>=5,
  zones:{
   body:{color:'#4d7390',metalness:.34,roughness:.43},
   barrel:{color:'#22313e',metalness:.86,roughness:.28},
   accent:{color:'#5ec2e6',metalness:.91,roughness:.21},
   grip:{color:'#18232d',metalness:.08,roughness:.75}
  }
 },
 {
  id:3,name:'极地雪鸮',code:'ARCTIC OWL',price:3600,free:false,req:'成功撤离 2 次解锁（或 ⓒ 3,600 直购）',
  swatch:'linear-gradient(135deg,#eef5f9 0 54%,#9cb0bd 54% 74%,#262f37 74%)',accent:'#e3eff7',
  check:()=>(save.wins||0)>=2,
  zones:{
   body:{color:'#dde6ec',metalness:.18,roughness:.44},
   barrel:{color:'#2a333c',metalness:.84,roughness:.30},
   accent:{color:'#e5eef5',metalness:.93,roughness:.20},
   grip:{color:'#20262c',metalness:.08,roughness:.77}
  }
 },
 {
  id:4,name:'赤潮黑曜',code:'CRIMSON OBSIDIAN',price:5800,free:false,req:'击倒 1 名核心首领解锁（或 ⓒ 5,800 直购）',
  swatch:'linear-gradient(135deg,#1b1d22 0 54%,#c92830 54%)',accent:'#ff555f',
  check:()=>(save.bossKillsTotal||0)>=1,
  zones:{
   body:{color:'#252830',metalness:.64,roughness:.27},
   barrel:{color:'#b8292f',metalness:.91,roughness:.22,emissive:0x1c0305,emissiveIntensity:.35},
   accent:{color:'#e3323b',metalness:.95,roughness:.18,emissive:0x280407,emissiveIntensity:.45},
   grip:{color:'#14161b',metalness:.10,roughness:.72}
  }
 },
 {
  id:5,name:'宗师鎏金',code:'DAMASCUS GOLD',price:12000,free:false,req:'累计 15 杀或 5 次撤离解锁（或 ⓒ 12,000 直购）',
  swatch:'linear-gradient(135deg,#ffe596 0%,#eab949 48%,#a6761b 72%,#191b20 72%)',accent:'#ffd464',
  check:()=>(save.kills||0)>=15||(save.wins||0)>=5,
  zones:{
   body:{color:'#efc254',metalness:.96,roughness:.19,emissive:0x1b1203,emissiveIntensity:.22},
   barrel:{color:'#d9a53b',metalness:.95,roughness:.21,emissive:0x140d02,emissiveIntensity:.18},
   accent:{color:'#ffe494',metalness:.99,roughness:.14,emissive:0x221704,emissiveIntensity:.28},
   grip:{color:'#181a20',metalness:.24,roughness:.56}
  }
 }
];

const TROPHY_DROP_HINTS={
 server:'加密机箱电脑 / 核心首领战利品 / 机密金库',
 key:'电子保险箱 / 核心首领战利品 / 皇家空投',
 crown:'电子保险箱 / 机密金库 / 特快快递盲盒',
 biocore:'战地医疗堆 / 电子保险箱 / 特勤基地合成',
 ruby:'电子保险箱 / 战略空投舱 / 核心首领战利品',
 compass:'电子保险箱 / 战略空投舱 / 核心首领',
 bar:'电子保险箱 / 机密金库 / 核心首领',
 aed:'战地医疗堆 / 战略空投舱 / 医疗工作站合成',
 watch:'战术储物柜 / 电子保险箱 / 特快快递盒',
 chip:'加密机箱电脑 / 电子保险箱 / 战略空投舱'
};

const MEDAL_DEFS=[
 {id:'first_exfil',num:'01',name:'初入封锁区',icon:'◈',desc:'在任意战区完成首次成功撤离',max:1,reward:5000,cur:()=>Math.min(1,save.wins||0)},
 {id:'ten_kills',num:'02',name:'十人斩',icon:'✦',desc:'累计在行动中击倒 10 名武装守卫',max:10,reward:8000,cur:()=>Math.min(10,save.kills||0)},
 {id:'boss_slayer',num:'03',name:'首领终结者',icon:'★',desc:'击倒战区核心区常驻重装首领 1 次',max:1,reward:12000,cur:()=>Math.min(1,(save.bossKillsTotal||0)+(save.doneTasks?.includes(2)?1:0))},
 {id:'red_hunter',num:'04',name:'绝密大红猎手',icon:'◆',desc:'成功带出 1 件红色绝密品质藏品',max:1,reward:15000,cur:()=>Math.min(1,Math.max(save.redExtracted||0,Object.keys(save.collection||{}).filter(k=>catalog.find(c=>c.id===k)?.r===5).length))},
 {id:'case_071',num:'05',name:'071真相调查员',icon:'▣',desc:'推进并归档至少 1 章「071 次列车」主线案卷',max:1,reward:10000,cur:()=>Math.min(1,Number(save.chapter)||0)},
 {id:'veteran_exfil',num:'06',name:'百战撤离王',icon:'✪',desc:'累计完成 10 次成功撤离行动',max:10,reward:18000,cur:()=>Math.min(10,save.wins||0)},
 {id:'master_gunsmith',num:'07',name:'五槽满配枪匠',icon:'▰',desc:'为任意主武器装满全部 5 个改装配件槽',max:5,reward:9000,cur:()=>Math.min(5,Math.max(0,...(Array.isArray(save.fits)?save.fits:[]).map(f=>Array.isArray(f)?f.filter(Boolean).length:0)))},
 {id:'vault_breaker',num:'08',name:'机密金库破门人',icon:'⬡',desc:'刷卡解锁战区机密钥匙房累计 2 次',max:2,reward:11000,cur:()=>Math.min(2,save.traders?.vaults||0)},
 {id:'hideout_eng',num:'09',name:'特勤基地工程师',icon:'✚',desc:'在特勤基地累计升级设施等级达 3 级',max:3,reward:10000,cur:()=>{const h=save.hideout;return Math.min(3,h?(h.med||0)+(h.ammo||0)+(h.intel||0)+(h.farm||0)+(h.vault||0):0)}},
 {id:'tycoon_100k',num:'10',name:'十万巨富',icon:'ⓒ',desc:'账户余额或单局最高撤离收益达到 ⓒ 100,000',max:100000,reward:16000,cur:()=>Math.min(100000,Math.max(save.money||0,save.best||0))},
 {id:'ghost_flawless',num:'11',name:'无伤幽灵撤离',icon:'◇',desc:'以满生命值 (100 HP) 状态完成撤离 1 次',max:1,reward:14000,cur:()=>Math.min(1,save.flawlessWins||0)},
 {id:'breaktide_grand',num:'12',name:'破潮大满贯',icon:'♛',desc:'点亮 5 种金红藏品或达成 5 项行动委托',max:5,reward:25000,cur:()=>Math.min(5,Math.max(Object.keys(save.collection||{}).length,(save.doneTasks||[]).length))}
];

let selectedVaultId='';
const camoPatternCache=new Map();

function ensureTrophy(){
 if(!Array.isArray(save.camos)||save.camos.length<6){
  const prev=Array.isArray(save.camos)?save.camos:[];
  save.camos=[0,1,2,3,4,5].map(i=>clamp(Math.trunc(Number(prev[i])||0),0,5))
 }else{
  for(let i=0;i<6;i++)save.camos[i]=clamp(Math.trunc(Number(save.camos[i])||0),0,5)
 }
 if(!save.unlockedCamos||typeof save.unlockedCamos!=='object'||Array.isArray(save.unlockedCamos))save.unlockedCamos={};
 if(!save.collection||typeof save.collection!=='object'||Array.isArray(save.collection))save.collection={};
 if(!save.medals||typeof save.medals!=='object'||Array.isArray(save.medals))save.medals={};
 save.bossKillsTotal=Math.max(0,Math.trunc(Number(save.bossKillsTotal)||0));
 save.redExtracted=Math.max(0,Math.trunc(Number(save.redExtracted)||0));
 save.flawlessWins=Math.max(0,Math.trunc(Number(save.flawlessWins)||0));
 return save
}

function isCamoUnlocked(camoIdx){
 ensureTrophy();
 const sk=CAMO_SKINS[camoIdx];
 if(!sk)return false;
 if(sk.free||save.unlockedCamos[camoIdx])return true;
 if(sk.check()){save.unlockedCamos[camoIdx]=true;return true}
 return false
}

function getGunCamo(i=save?.kit||0){
 ensureTrophy();
 const idx=clamp(Math.trunc(Number(i)||0),0,5);
 return clamp(save.camos[idx]||0,0,5)
}

function getCamoPatternTex(kind){
 if(camoPatternCache.has(kind))return camoPatternCache.get(kind);
 if(typeof document==='undefined'||typeof T==='undefined')return null;
 const cv=document.createElement('canvas');
 cv.width=cv.height=128;
 const c=cv.getContext('2d');
 let s=49157+kind*8191;
 const nr=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 if(kind===0){
  // Neutral bright micro-grain carrier so MeshStandardMaterial.color renders true to value while retaining normal/roughness maps
  c.fillStyle='#f2f4f6';c.fillRect(0,0,128,128);
  for(let i=0;i<900;i++){
   c.fillStyle=nr()<.5?'rgba(0,0,0,0.045)':'rgba(255,255,255,0.045)';
   c.fillRect(nr()*128,nr()*128,2+nr()*8,1+nr()*3)
  }
 }else if(kind===1){
  // Desert FDE subtle multi-tone Cerakote micro-fleck
  c.fillStyle='#f3eee6';c.fillRect(0,0,128,128);
  for(let i=0;i<60;i++){
   c.fillStyle=i%2?'rgba(155,124,82,0.18)':'rgba(255,248,236,0.22)';
   c.fillRect(nr()*128,nr()*128,10+nr()*26,6+nr()*16)
  }
 }else if(kind===2){
  // Maritime Navy crisp digital pixel blocks
  c.fillStyle='#cbdce8';c.fillRect(0,0,128,128);
  const cols=['#7aa9c9','#ffffff','#496a84','#9fd0ee'];
  for(let i=0;i<135;i++){
   c.fillStyle=cols[i%4];
   const gx=Math.floor(nr()*16)*8,gy=Math.floor(nr()*16)*8,gw=(1+Math.floor(nr()*3))*8,gh=(1+Math.floor(nr()*2))*8;
   c.fillRect(gx,gy,gw,gh)
  }
 }else if(kind===3){
  // Arctic Winter splinter camouflage shards
  c.fillStyle='#f3f7fa';c.fillRect(0,0,128,128);
  const cols=['#ffffff','#b8c9d4','#7b909e','#dce7ee'];
  for(let i=0;i<44;i++){
   c.fillStyle=cols[i%4];
   const x=nr()*128,y=nr()*128;
   c.beginPath();c.moveTo(x,y);c.lineTo(x+14+nr()*28,y-8+nr()*18);c.lineTo(x+4+nr()*22,y+12+nr()*22);c.closePath();c.fill()
  }
 }else if(kind===4){
  // Black-Ops forged carbon weave + subtle crimson veins
  c.fillStyle='#cfd3dc';c.fillRect(0,0,128,128);
  for(let y=0;y<128;y+=8)for(let x=0;x<128;x+=8){
   c.fillStyle=((x+y)/8)%2?'#aeb4c0':'#e2e6ef';
   c.fillRect(x,y,8,8)
  }
  c.strokeStyle='rgba(255,64,76,0.55)';c.lineWidth=1.6;
  for(let i=0;i<9;i++){
   let x=nr()*128,y=nr()*128;
   c.beginPath();c.moveTo(x,y);for(let k=0;k<4;k++){x+=nr()*26-8;y+=nr()*26-8;c.lineTo(x,y)}c.stroke()
  }
 }else{
  // COD Mastery 24K Brushed Damascus Gold contour waves
  c.fillStyle='#f7ebc8';c.fillRect(0,0,128,128);
  for(let y=0;y<128;y+=2){
   c.fillStyle=y%4?'rgba(255,250,230,0.28)':'rgba(196,144,36,0.22)';
   c.fillRect(0,y,128,1)
  }
  c.strokeStyle='rgba(255,255,240,0.38)';c.lineWidth=1.35;
  for(let k=0;k<11;k++){
   const base=k*12;
   c.beginPath();
   for(let x=0;x<=128;x+=8)c.lineTo(x,base+Math.sin(x*.09+k)*5.5);
   c.stroke()
  }
 }
 const t=new T.CanvasTexture(cv);
 t.wrapS=t.wrapT=T.RepeatWrapping;
 if(T.sRGBEncoding)t.encoding=T.sRGBEncoding;
 camoPatternCache.set(kind,t);
 return t
}

function classifyCamoZone(mName){
 if(/POLYMER_STIPPLE|TACTICAL_RUBBER/i.test(mName))return 'grip';
 if(/BRONZE|CHROME_BOLT|ANODIZED_ORANGE|SHELL_CRIMSON|GOLD_ARMOR/i.test(mName))return 'accent';
 if(/PARKERIZED_STEEL|TITANIUM_SLATE/i.test(mName))return 'barrel';
 return 'body'
}

function shouldSkipCamoMaterial(m){
 const mat=m.material;
 if(!mat||mat.isMeshBasicMaterial||mat.isShaderMaterial)return true;
 if(mat.transparent&&(mat.opacity??1)<.98)return true;
 const mName=mat.name||'';
 if(!mName&&mat.map&&m.scale&&m.scale.x<.09&&m.scale.y<.04)return true;
 return /RIPSTOP|GLOVE|SLEEVE|BORE_VOID|OPTIC_GLASS|TRITIUM|RETICLE|GLOW_|PMAG_WINDOW|BRASS_CARTRIDGE|COPPER_FMJ|MED_GLASS/i.test(mName)
}

function applyGunCamo(gunRoot,gunIdx=0){
 if(!gunRoot)return gunRoot;
 const camoIdx=getGunCamo(gunIdx),skin=CAMO_SKINS[camoIdx]||CAMO_SKINS[0];
 const u=gunRoot.userData||{};
 function visit(node){
  if(!node)return;
  if(node===u.arms||node===u.flare||node===u.reticle3D)return;
  const nm=node.name||'';
  if(/^(FPS_Arms|Arm_L|Arm_R|Reticle_3D|Anim_Shell)/i.test(nm))return;
  if(node.isMesh&&node.material&&!shouldSkipCamoMaterial(node)){
   if(camoIdx===0&&!node.userData.camoCloned){
    // Leave original factory GLB material completely untouched when camo is 0
   }else{
    if(!node.userData.camoCloned){
     const orig=node.material;
     node.userData.origCamo={
      color:orig.color?orig.color.clone():null,
      map:orig.map||null,
      metalness:orig.metalness,
      roughness:orig.roughness,
      emissive:orig.emissive?orig.emissive.clone():null,
      emissiveIntensity:orig.emissiveIntensity??1
     };
     node.material=orig.clone();
     node.userData.camoCloned=true
    }
    const mat=node.material,orig=node.userData.origCamo;
    if(camoIdx===0){
     if(orig.color&&mat.color)mat.color.copy(orig.color);
     if(mat.map!==orig.map){mat.map=orig.map;mat.needsUpdate=true}
     if(orig.metalness!==undefined)mat.metalness=orig.metalness;
     if(orig.roughness!==undefined)mat.roughness=orig.roughness;
     if(orig.emissive&&mat.emissive){mat.emissive.copy(orig.emissive);mat.emissiveIntensity=orig.emissiveIntensity}
    }else if(skin.zones){
     const zKey=classifyCamoZone(mat.name||''),z=skin.zones[zKey]||skin.zones.body;
     if(mat.color)mat.color.set(z.color);
     if(mat.isMeshStandardMaterial){
      const nextMap=orig.map?getCamoPatternTex(zKey==='body'?camoIdx:0):null;
      if(orig.map&&nextMap&&mat.map!==nextMap){mat.map=nextMap;mat.needsUpdate=true}
      mat.metalness=z.metalness;
      mat.roughness=z.roughness;
      if(mat.emissive){
       mat.emissive.setHex(z.emissive||0x000000);
       mat.emissiveIntensity=z.emissiveIntensity??1
      }
     }
    }
   }
  }
  const ch=node.children;
  if(ch)for(let i=0;i<ch.length;i++)visit(ch[i])
 }
 visit(gunRoot);
 u.camoIdx=camoIdx;
 return gunRoot
}

function setGunCamo(i,camoIdx){
 ensureTrophy();
 const idx=clamp(Math.trunc(Number(i)||0),0,5),c=clamp(Math.trunc(Number(camoIdx)||0),0,5);
 save.unlockedCamos[c]=true;
 save.camos[idx]=c;
 if(typeof models!=='undefined'&&models?.[idx])applyGunCamo(models[idx],idx);
 if(typeof studio!=='undefined'&&studio?.pivot?.children?.[0]&&typeof $==='function'&&$('rigScene')){
  applyGunCamo(studio.pivot.children[0],idx);
  studio.paint?.()
 }
 persist();
 return c
}

function gunsmithCamoBar(gunIdx,s=0,v=0){
 ensureTrophy();
 const cur=getGunCamo(gunIdx);
 const chips=CAMO_SKINS.map((sk,idx)=>{
  const unlocked=isCamoUnlocked(idx),on=cur===idx;
  const sub=on?'✓ 已涂装':unlocked?(sk.free?'免费':'已解锁'):'ⓒ '+fmt(sk.price);
  return `<button type="button" data-camo="${idx}" class="camoChip${on?' activeCamo':''}${unlocked?'':' lockedCamo'}" title="${sk.name} · ${sk.req}" onclick="selectBenchCamo(${gunIdx},${idx},${s},${v})"><i class="camoSwatch" style="background:${sk.swatch}"></i><span class="camoCopy"><b>${sk.name}</b><small>${sub}</small></span></button>`
 }).join('');
 return `<div class="camoBar" data-gun-camo="${gunIdx}"><span class="presetTitle">武器涂装</span><div class="camoTrack">${chips}</div><button type="button" class="camoVaultLink" onclick="trophyDialog('vault')" title="打开大红收藏馆与荣誉勋章墙">收藏馆 ❯</button></div>`
}

function selectBenchCamo(gunIdx,camoIdx,s=0,v=0){
 if(mode!=='home')return;
 ensureTrophy();
 const gIdx=clamp(Math.trunc(Number(gunIdx)||0),0,5),cIdx=clamp(Math.trunc(Number(camoIdx)||0),0,5);
 const sk=CAMO_SKINS[cIdx];if(!sk)return;
 let bought=false;
 if(!isCamoUnlocked(cIdx)){
  if((save.money||0)<sk.price){
   if(typeof audioOn==='function'){audioOn();sound(300,.08,.1,'triangle',210)}
   return toast(`未解锁「${sk.name}」 · ${sk.req}`)
  }
  save.money-=sk.price;
  save.unlockedCamos[cIdx]=true;
  bought=true;
  if(typeof fee==='function'&&fee(save.kit)>save.money)save.kit=0
 }
 save.camos[gIdx]=cIdx;
 if(typeof models!=='undefined'&&models?.[gIdx])applyGunCamo(models[gIdx],gIdx);
 persist();if(typeof homeUI==='function')homeUI();
 if(typeof audioOn==='function'){
  audioOn();
  if(bought&&typeof ding==='function')ding();
  if(typeof mechanical==='function')mechanical(.78)
 }
 if(typeof bench==='function'&&$('rigScene'))bench(gIdx,s,v);
 else if(typeof refreshAllGLBModels==='function')refreshAllGLBModels();
 toast(`${guns[gIdx]?.name||'武器'} · ${bought?`已解锁并涂装「${sk.name}」 (−ⓒ ${fmt(sk.price)})`:`已切换涂装「${sk.name}」`}`)
}

function countClaimableMedals(){
 ensureTrophy();
 return MEDAL_DEFS.reduce((n,m)=>n+(!save.medals[m.id]&&m.cur()>=m.max?1:0),0)
}

function getVaultTreasures(){
 return catalog.filter(it=>it.r>=4).slice().sort((a,b)=>b.r-a.r||b.v-a.v)
}

function trophyItemArt(it){
 const id=it?.id||catalog.find(c=>c.name===it?.name)?.id;
 return id&&typeof raidIconTag==='function'&&typeof raidIcons==='object'&&raidIcons?.[id]?raidIconTag(id):itemArt(it)
}

function recordTrophyRaid(win,keptItems=[],stats={}){
 ensureTrophy();
 save.bossKillsTotal+=(Math.max(0,Math.trunc(Number(stats.bossKills)||0)));
 const newFinds=[];
 if(win){
  if((Number(stats.hp)||0)>=99.5)save.flawlessWins=(save.flawlessWins||0)+1;
  for(const it of (keptItems||[])){
   if(!it||it.core||it.issued||it.gear||it.id==='rounds'||(it.r!==4&&it.r!==5))continue;
   const id=it.id||catalog.find(c=>c.name===it.name)?.id;
   if(!id||!catalog.some(c=>c.id===id&&c.r>=4))continue;
   const isFirst=!save.collection[id];
   const rec=save.collection[id]||{count:0,firstMap:stats.mapName||'雾港码头',bestVal:0};
   rec.count=(rec.count||0)+1;
   rec.bestVal=Math.max(rec.bestVal||0,Number(it.v)||0);
   if(!rec.firstMap&&stats.mapName)rec.firstMap=stats.mapName;
   save.collection[id]=rec;
   if(it.r===5)save.redExtracted=(save.redExtracted||0)+1;
   if(isFirst&&!newFinds.some(x=>x.id===id))newFinds.push({id,name:it.name,r:it.r,v:it.v})
  }
 }
 CAMO_SKINS.forEach((sk,idx)=>{if(!sk.free&&sk.check())save.unlockedCamos[idx]=true});
 persist();
 if(!win||!newFinds.length)return '';
 const tags=newFinds.map(x=>`${x.r===5?'【绝密大红】':'【传说金藏】'}${x.name}`).join('、');
 const ready=countClaimableMedals();
 return `<div class="caseProof">★ 大红收藏馆新图鉴点亮　/　${tags}<p>已永久载入特勤收藏馆${ready?` · 当前有 ${ready} 枚荣誉勋章可领取奖金`:''}。</p></div>`
}

function claimTrophyMedal(medalId){
 if(mode!=='home')return;
 ensureTrophy();
 const m=MEDAL_DEFS.find(x=>x.id===medalId);
 if(!m)return;
 if(save.medals[m.id])return toast('该勋章奖金已领取');
 if(m.cur()<m.max)return toast('尚未达成该勋章条件');
 save.medals[m.id]=true;
 save.money=(save.money||0)+m.reward;
 persist();if(typeof homeUI==='function')homeUI();
 if(typeof audioOn==='function'){audioOn();if(typeof ding==='function')ding()}
 trophyDialog('medals');
 toast(`★ 荣誉勋章「${m.name}」达成 · 奖金 +ⓒ ${fmt(m.reward)}`)
}

function claimAllTrophyMedals(){
 if(mode!=='home')return;
 ensureTrophy();
 let sum=0,cnt=0;
 for(const m of MEDAL_DEFS){
  if(!save.medals[m.id]&&m.cur()>=m.max){
   save.medals[m.id]=true;sum+=m.reward;cnt++
  }
 }
 if(!cnt)return toast('暂无可领取的勋章奖励');
 save.money=(save.money||0)+sum;
 persist();if(typeof homeUI==='function')homeUI();
 if(typeof audioOn==='function'){audioOn();if(typeof ding==='function')ding()}
 trophyDialog('medals');
 toast(`★ 已一键领取 ${cnt} 枚勋章奖金 · +ⓒ ${fmt(sum)}`)
}

function inspectVaultTreasure(id,triggerFx=false){
 if(mode!=='home')return;
 selectedVaultId=id;
 trophyDialog('vault');
 if(triggerFx){
  const it=catalog.find(c=>c.id===id);
  if(it&&typeof rareEffect==='function'){
   if(typeof audioOn==='function')audioOn();
   if(typeof discoverySound==='function')discoverySound(it.r);
   rareEffect(it,document.querySelector('.vaultSpotlightArt'))
  }
 }
}

function equipOverviewCamo(gunIdx,camoIdx){
 if(mode!=='home')return;
 ensureTrophy();
 const gIdx=clamp(Math.trunc(Number(gunIdx)||0),0,5),cIdx=clamp(Math.trunc(Number(camoIdx)||0),0,5);
 const sk=CAMO_SKINS[cIdx];if(!sk)return;
 let bought=false;
 if(!isCamoUnlocked(cIdx)){
  if((save.money||0)<sk.price)return toast(`未解锁「${sk.name}」 · ${sk.req}`);
  save.money-=sk.price;save.unlockedCamos[cIdx]=true;bought=true;
  if(typeof fee==='function'&&fee(save.kit)>save.money)save.kit=0
 }
 save.camos[gIdx]=cIdx;
 if(typeof models!=='undefined'&&models?.[gIdx])applyGunCamo(models[gIdx],gIdx);
 persist();if(typeof homeUI==='function')homeUI();
 if(typeof audioOn==='function'){audioOn();if(bought&&typeof ding==='function')ding();if(typeof mechanical==='function')mechanical(.75)}
 trophyDialog('camos');
 toast(`${guns[gIdx]?.name||'武器'} · ${bought?`已解锁并涂装「${sk.name}」`:`已装备「${sk.name}」`}`)
}

function trophyDialog(tab='vault'){
 if(mode!=='home')return;
 ensureTrophy();
 if(!['vault','medals','camos'].includes(tab))tab='vault';
 const treasures=getVaultTreasures();
 const unlockedList=treasures.filter(it=>save.collection[it.id]?.count>0);
 const totalExtractedVal=treasures.reduce((s,it)=>s+(save.collection[it.id]?.count||0)*it.v,0);
 const readyMedals=countClaimableMedals();
 const claimedMedals=MEDAL_DEFS.filter(m=>save.medals[m.id]).length;
 const unlockedCamoCount=CAMO_SKINS.filter((_,i)=>isCamoUnlocked(i)).length;

 const nav=`<div class="trophyTabs">
  <button type="button" data-trophy-tab="vault" class="${tab==='vault'?'on':''}" onclick="trophyDialog('vault')"><small>COLLECTOR VAULT</small><b>大红收藏馆 <span>${unlockedList.length}/${treasures.length}</span></b></button>
  <button type="button" data-trophy-tab="medals" class="${tab==='medals'?'on':''}" onclick="trophyDialog('medals')"><small>TACTICAL MEDALS</small><b>荣誉勋章墙 <span>${claimedMedals}/${MEDAL_DEFS.length}${readyMedals?` · <em>可领 ${readyMedals}</em>`:''}</span></b></button>
  <button type="button" data-trophy-tab="camos" class="${tab==='camos'?'on':''}" onclick="trophyDialog('camos')"><small>ARSENAL CAMOS</small><b>武器涂装总览 <span>${unlockedCamoCount}/${CAMO_SKINS.length}</span></b></button>
 </div>`;

 let body='';
 if(tab==='vault'){
  const focus=treasures.find(it=>it.id===selectedVaultId)||unlockedList[0]||treasures[0];
  const fRec=focus?save.collection[focus.id]:null;
  const inStashCount=focus?save.stash.filter(o=>o&&o.id===focus.id).length:0;
  const spotlight=focus?`<div class="vaultSpotlight grade${focus.r} ${fRec?'isUnlocked':'isLocked'}">
   <div class="vaultSpotlightArt">${trophyItemArt(focus)}</div>
   <div class="vaultSpotlightInfo">
    <span class="vaultBadge">${fRec?(focus.r===5?'★ 已收录 · 绝密大红藏品':'◆ 已收录 · 传说金藏'):'CLASSIFIED // 未收录机密藏品'}</span>
    <h3>${focus.name}</h3>
    <p>产出途径：<b>${TROPHY_DROP_HINTS[focus.id]||'高危核心保险箱 / 战略空投舱'}</b></p>
    <div class="vaultMetrics">
     <div><small>常规估价</small><b>ⓒ ${fmt(focus.v)}</b></div>
     <div><small>占格尺寸</small><b>${sizes(focus).join(' × ')} 格</b></div>
     <div><small>累计带出</small><b>${fRec?'×'+fRec.count:'0 件'}${inStashCount?` (仓库 ×${inStashCount})`:''}</b></div>
     <div><small>${fRec?'首次带出战区':'最高单件记录'}</small><b>${fRec?fRec.firstMap:'待撤离解锁'}</b></div>
    </div>
    ${fRec?`<div class="vaultSpotBtns">${btn('预览金红声光',`inspectVaultTreasure('${focus.id}',true)`,'primary')}</div>`:''}
   </div>
  </div>`:'';
  const cards=treasures.map(it=>{
   const rec=save.collection[it.id],stashN=save.stash.filter(o=>o&&o.id===it.id).length;
   const chosen=focus?.id===it.id;
   return `<button type="button" data-treasure="${it.id}" class="vaultCard grade${it.r} ${rec?'unlocked':'locked'}${chosen?' chosenCard':''}" onclick="inspectVaultTreasure('${it.id}')">
    <div class="vaultCardTop"><span>${it.r===5?'绝密 · 红':'传说 · 金'}</span><em>${rec?'×'+rec.count:stashN?'库存×'+stashN:'未点亮'}</em></div>
    <div class="vaultArtWrap">${trophyItemArt(it)}</div>
    <strong>${it.name}</strong>
    <small>${rec?'ⓒ '+fmt(rec.bestVal||it.v)+' · '+rec.firstMap:(TROPHY_DROP_HINTS[it.id]||'电子保险箱 / 首领掉落').split(' / ')[0]}</small>
   </button>`
  }).join('');
  body=`<div class="trophyStats">
   <div><small>馆藏点亮进度</small><b>${unlockedList.length} / ${treasures.length} 种</b></div>
   <div><small>累计带出大红</small><b class="hot">${save.redExtracted} 件</b></div>
   <div><small>历史馆藏总估值</small><b class="mint">ⓒ ${fmt(totalExtractedVal)}</b></div>
   <div><small>核心首领击杀</small><b>${save.bossKillsTotal} 次</b></div>
  </div>${spotlight}<div class="vaultGrid">${cards}</div>`
 }else if(tab==='medals'){
  const totalRewardClaimed=MEDAL_DEFS.reduce((s,m)=>s+(save.medals[m.id]?m.reward:0),0);
  const batchBtn=readyMedals>0?`<button type="button" id="claimAllMedalsBtn" class="primary" onclick="claimAllTrophyMedals()">一键领取 ${readyMedals} 枚勋章奖金</button>`:'';
  const cards=MEDAL_DEFS.map(m=>{
   const cur=m.cur(),claimed=!!save.medals[m.id],ready=!claimed&&cur>=m.max;
   const pct=Math.min(100,Math.round(cur/m.max*100));
   const progTxt=m.max>=1000?`ⓒ ${fmt(cur)} / ${fmt(m.max)}`:`${cur} / ${m.max}`;
   return `<div data-medal="${m.id}" class="medalCard ${claimed?'isClaimed':ready?'isReady':'isPending'}">
    <div class="medalHead"><span class="medalIcon">${m.icon}</span><div><small>MEDAL ${m.num}</small><b>${m.name}</b></div><em>+ⓒ ${fmt(m.reward)}</em></div>
    <p>${m.desc}</p>
    <div class="medalProg"><span>${claimed?'✓ 已授勋归档':progTxt}</span><div class="medalBar"><i style="width:${pct}%"></i></div></div>
    <button type="button" data-claim-medal="${m.id}" class="${ready?'primary':'secondary'} medalClaimBtn" ${ready?'':'disabled'} onclick="claimTrophyMedal('${m.id}')">${claimed?'✓ 奖金已领取':ready?'领取奖金 ⓒ '+fmt(m.reward):'未达成 ('+pct+'%)'}</button>
   </div>`
  }).join('');
  body=`<div class="trophyBanner"><div><b>特勤荣誉授勋台</b><span>已授勋 ${claimedMedals} / ${MEDAL_DEFS.length} 枚　·　累计领奖 ⓒ ${fmt(totalRewardClaimed)}　·　当前余额 ⓒ ${fmt(save.money)}</span></div>${batchBtn}</div><div class="medalGrid">${cards}</div>`
 }else{
  const cards=guns.map((g,gIdx)=>{
   const cur=getGunCamo(gIdx),curSk=CAMO_SKINS[cur],isPrimary=gIdx!==3;
   const swatches=CAMO_SKINS.map((sk,cIdx)=>{
    const unl=isCamoUnlocked(cIdx),on=cur===cIdx;
    return `<button type="button" data-equip-camo="${cIdx}" class="miniCamoBtn${on?' on':''}${unl?'':' locked'}" title="${sk.name} · ${unl?'点击装备':sk.req}" onclick="equipOverviewCamo(${gIdx},${cIdx})"><i style="background:${sk.swatch}"></i><span>${sk.name.slice(0,2)}</span></button>`
   }).join('');
   return `<div data-arsenal-gun="${gIdx}" class="arsenalCamoCard">
    <div class="arsenalCamoHead"><div><b>${g.name}</b><small>${g.type}</small></div><em style="color:${curSk.accent}">${curSk.name}</em></div>
    <div class="arsenalSvg">${gIdx===3?itemArt({id:'sidearm'}):rifle(gIdx)}</div>
    <div class="miniCamoRow">${swatches}</div>
    <div class="arsenalFoot"><span>${isPrimary?fitSummary(gIdx):'配发战术副武器 · 支持涂装同步'}</span>${isPrimary?btn('3D 改枪台',`bench(${gIdx})`):''}</div>
   </div>`
  }).join('');
  body=`<div class="trophyBanner"><div><b>PBR 武器大师涂装总览</b><span>杀敌、撤离与猎杀首领均可免费解锁涂装，也可使用港币直接解锁；局内按 <kbd>I</kbd> 可检视涂装细节</span></div>${btn('打开 3D 改枪台','bench()','primary')}</div><div class="arsenalCamoGrid">${cards}</div>`
 }

 const caption=`TROPHY & MASTERY　 /　 馆藏 ${unlockedList.length}/${treasures.length}　 ·　 勋章 ${claimedMedals}/${MEDAL_DEFS.length}　 ·　 ⓒ ${fmt(save.money)}`;
 const hideoutBtn=typeof hideoutDialog==='function'?btn('特勤基地','hideoutDialog()'):'';
 dialog('大红收藏馆与荣誉墙',caption,nav+body,hideoutBtn+btn('物资图鉴','showcase(false)')+btn('改枪台','bench()')+btn('行动档案','archive()')+btn('返回大厅','dismiss()','primary'))
}
