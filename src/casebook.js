// The investigation runs alongside a normal contract. Only extraction archives a chapter.
const cases=[
 {title:'空车过秤',op:0,site:1,contact:'潮声',proof:'071 次复磅单',pay:4800,
  bio:'封港前，夜航负责港口夜班的车流监控。',
  brief:'封港那夜，071 次列车登记为空车，地磅却多出三吨。值班员把原始磅单塞进了调度室的橙色抽屉。去楼下核对运单，再把副本带回来。',
  voice:'我看了十七遍录像。最后一节车厢的窗子从里面起了雾。',
  extra:'在一楼读取运单',report:'潮声比对完运单，发现三吨货物被填成了空担架。最后一栏盖着潮汐炼厂诊所的转运章。'},
 {title:'第十二张腕带',op:1,site:2,contact:'白鸥',proof:'留观病房转运册',pay:6500,
  bio:'白汐曾在潮汐炼厂急诊值夜班，亲手给转运伤员系上腕带。',
  brief:'诊所登记了十一名伤员，白鸥却领出了十二张腕带。去留观病房找交接簿，再取一组绷带带回去。白鸥能从包装批号查到接收站。',
  voice:'第十二张是我系的。那人醒着，一直把一张车票攥在手里。',
  extra:'带出一组无菌绷带',report:'白鸥认出了绷带上的铁路医务室印章。第十二人是失踪的列车调度员，交接簿上写着断桥货运站。'},
 {title:'被剪断的轨道',op:2,site:5,contact:'铁砧',proof:'断桥道岔底片',pay:8700,
  bio:'掠风护送过 071 次列车。爆炸之后，他一直在找失散的车组。',
  brief:'断桥的证物室藏着道岔相机的底片。港务队派人来清理档案，先后顺序由你决定，带回底片并击倒两名守卫。',
  voice:'桥塌之前，我听见了第二次扳道声。有人把整列车送进了海底支线。',
  extra:'本局击倒两名敌人',report:'铁砧修好了读片机。底片上，调度员扳动道岔，把伤员送进孤岛防空隧道。铁轨尽头亮着雷达站的灯。'},
 {title:'潮线以北',op:3,site:3,contact:'铁砧',proof:'孤岛监听母带',pay:12000,
  bio:'铁锚参与过孤岛雷达站的施工，记得海底支线每一处检修口。',
  brief:'孤岛每隔七十一秒就有一段被干扰的呼叫。拿到监听室的母带，到一楼接通天线。把坐标带出封锁区，白鸥的船在外海等你。',
  voice:'以前检修道闸，工人会敲三短一长。耳机里有人正这么敲。',
  extra:'在一楼接通天线',report:'母带里传来十二个名字。白鸥按坐标靠岸，掠风打开隧道检修门。天亮前，最后一个人登上了救援船。'}
];
function caseIndex(){return Number.isInteger(save.chapter)?clamp(save.chapter,0,cases.length):0}
function chapterHome(){
 const n=caseIndex(),c=cases[n];
 $('chapterBtn').innerHTML='<span>主线　/　'+(c?'0'+(n+1)+'　'+c.title:'071　全章归档')+'</span><small>'+(c?getMapMeta(n).name:'查看结局')+'　❯</small>'
}
function casebook(n=Math.min(caseIndex(),3)){
 if(mode!=='home')return;
 const at=caseIndex(),c=cases[n],o=crew[c.op],done=n<at;
 const tabs=cases.map((v,i)=>'<button '+(i>at?'disabled':'onclick="casebook('+i+')"')+' class="'+(n===i?'on':'')+'"><small>'+(i<at?'已归档':i===at?'调查中':'待解密')+'　/　0'+(i+1)+'</small>'+v.title+'</button>').join('');
 const body='<section class="caseFile" style="--case:'+o.color+'"><div class="caseTabs">'+tabs+'</div><div class="caseScene">'+
 '<aside>'+portrait(c.op)+'<strong>'+o.name+'　<small>'+o.role+'</small></strong><p>'+c.bio+'</p></aside>'+
 '<article><small>'+getMapMeta(n).name+'　/　'+roomTypes[c.site].name+'　·　2F '+secondFloors[c.site]+'</small><h3>'+c.title+'</h3><q>'+c.voice+'</q><p>'+c.brief+'</p>'+
 (done?'<div class="caseProof">已归档　/　'+c.proof+'<p>'+c.report+'</p></div>':
 '<div class="caseProof">本局目标　 ·　 ⓒ '+fmt(c.pay)+'<p>搜完二楼橙色 071 号抽屉，'+c.extra+'，成功撤离。</p></div>')+'</article></div></section>';
 const go=at===4?'':btn('追踪第 '+(at+1)+' 章 · '+getMapMeta(at).name,'trackChapter()','primary');
 dialog('失踪的 071 次列车','断潮调查组　 /　 已归档 '+at+' / 4',body,btn('世界档案','tideHistory()')+btn(c.contact+' · 联络人','tradersDialog('+[1,2,0,0][n]+')')+btn('返回大厅','dismiss()')+go)
}
function trackChapter(){
 if(mode!=='home'||caseIndex()>=4)return;
 save.map=caseIndex();save.track071=true;persist();homeUI();dismiss();toast('已标记 '+roomTypes[cases[save.map].site].name+' · 干员和委托可自由选择')
}
function beginChapter(){
 const n=caseIndex(),c=cases[n];
 if(!c||practice||n!==p.mapId)return;
 const room=raidRooms[c.site];
 p.story={n,c,room,copied:false};
 const b=room.fittings.find(f=>f.key==='071').bag;
 b.meta.name='071 号抽屉 · '+c.proof;b.meta.short='主线 · 071';b.meta.code='CASE 071   /   '+crew[c.op].name;
 if(save.track071)p.pin={x:room.x,z:room.z+4.9,y:2.75,name:room.type.name+' 2F',room}
}
function caseScan(b){
 const s=p.story;
 if(!s||s.copied||b.site!==s.c.site||b.fixture?.key!=='071'||b.found<b.contents.length)return;
 s.copied=true;ding();caseRadio(s,1);
 notice(crew[s.c.op].name+'  /  已复制'+s.c.proof,'#ffcc75');
 if(uiRefs?.title)uiRefs.title.textContent='已复制 · '+s.c.proof
}
function caseExtra(s){
 if(s.n===1)return [...p.bag,...p.secure].some(it=>it?.id==='bandage');
 if(s.n===2)return p.kills>=2;
 return s.room.active
}
function caseNext(s){
 if(!s.copied)return s.room.type.name+' 2F · 搜 071 抽屉';
 if(caseExtra(s))return '证据齐全 · 前往撤离';
 if(s.n===2)return '击倒敌人  '+p.kills+' / 2';
 return s.c.extra
}
function caseHud(W,rect,txt){
 const s=p.story;if(!s)return;
 const ready=s.copied&&caseExtra(s),col=ready?green:'#ffcf82';
 rect(W-252,129,217,59,'#08171ee8');rect(W-252,129,3,59,col);
 txt('主线 0'+(s.n+1)+'　'+s.c.title,W-236,151,14,col);
 txt(caseNext(s),W-236,175,13,white);
 if(s.call?.until>elapsed&&ads<.38){
  const op=crew[s.c.op],x=W/2-214;
  rect(x,87,428,41,'#05131bea');rect(x,87,3,41,op.color);
  txt(op.name,x+13,113,15,op.color);txt(s.call.line,x+59,113,13,white)
 }
}
function closeChapter(win){
 const s=p.story;
 if(!s||s.n!==caseIndex())return '';
 if(!win||!s.copied||!caseExtra(s))return '<p class="caseProof">主线未归档 · '+(!win?'撤离失败，需重新取证':caseNext(s))+'</p>';
 save.chapter=s.n+1;save.money+=s.c.pay;
 return '<div class="caseProof">主线 0'+save.chapter+'　'+s.c.title+'　 /　 归档奖励 +ⓒ '+fmt(s.c.pay)+'<p>'+s.c.report+'</p></div>'
}

const storyJobs=[
 '潮声要从中控黑匣中找回被删的港口录像。',
 '夜航需要两处信标，才能分辨求救声来自哪条支线。',
 '掠风认出了当晚下令封桥的指挥官。',
 '白鸥要用回收物资换一艘能进浅湾的救援船。',
 '铁砧查到了巡逻队用来封锁铁路线的军火点。',
 '白汐要赶在封锁队换班之前把物资送出去。'
];
const witnessNotes=[
 '道岔用的机械计数器是我装的。谁改过记录，拆开一看就知道。',
 '地磅上报的重量可以改，可司机口袋里还有复写联。',
 '有多少人就备多少件救生衣。这一趟，少一件都不行。'
];
const fieldCalls=[
 ['运单上写着空车。上楼找原始磅单。','磅单多出三吨。带出去，我能查到是谁盖的章。'],
 ['药柜旁有绷带。去二楼找十二号腕带的记录。','车票还夹在名册里。核对绷带，别把它落下。'],
 ['证物室在二楼。楼下有人，留条退路。','道岔朝海边开着。这条线在地图上消失了。'],
 ['楼上的母带还在。天线一通，就能听清他们的位置。','听，三短一长。把信号带出去，船还在等。']
];
function tideHistory(){
 if(mode!=='home')return;
 const pages=[
  ['封锁前一夜','北湾靠一条铁路维系。雾港卸下原油，潮汐炼厂发出燃料，断桥调度货列。孤岛雷达站是海上船队唯一的导航台。'],
  ['凌晨 02:17','一场赤潮逼近港口，港务督军下令封湾。载着诊所伤员的 071 次列车驶上断桥，爆炸随即切断了铁路。天亮时，客运名册和失踪报告一起消失了。'],
  ['封锁第七天','港口广播仍在循环播放“全员已撤离”。夜航却在一条废弃频段上听见了呼救。白汐带来一叠腕带，掠风画出了最后见到列车的位置，铁锚认出了电台的检修报码。']
 ];
 dialog('北湾封锁事件','断潮调查组　 /　 案卷 071',
  '<div class="tideHistory">'+pages.map(([time,body])=>'<h3>'+time+'</h3><p>'+body+'</p>').join('')+
  '<h3>行动联络人</h3>'+traderDefs.map((who,i)=>'<button onclick="tradersDialog('+i+')"><b style="color:'+who.accent+'">'+who.name+'</b>　'+witnessNotes[i]+'</button>').join('')+'</div>',
  btn('行动委托','tasksDialog()')+btn('返回主线','casebook()','primary'))
}
function caseRadio(s,idx){
 s.call={line:fieldCalls[s.n][idx],until:elapsed+5};
 sound(1280,.047,.046,'sine',900);sound(570,.09,.045,'noise')
}
function sectorCheck(){
 const s=p.story;
 if(!s||s.visited||dist(p,s.room)>8)return;
 s.visited=true;
 if(!s.copied)caseRadio(s,0)
}
