function rareRaysSvg(){
 return '<div class="rays"></div>'
}
let rarityTimer=0,edgeTimer=0;
function reveal(it,idx,tile=null){
 const el=tile||(uiRefs?.finds||$('finds'))?.querySelector('[data-i="'+idx+'"]');
 el?.classList.add('revealed');
 if(!moving&&!hovered&&!selected)inspectItem(it);
 discoverySound(it.r);
 if(it.r>=4){
 rareEffect(it,el);
 feedback('发现 '+it.name+' · '+(it.core?'任务物品':'ⓒ '+fmt(it.v)))
 }else if(!moving)feedback('已找到 '+it.name+'　·　ⓒ '+fmt(it.v)+'　·　点击转移')
}
function rareEffect(it,tile){
 const red=it.r===5,count=red?18:12;
 clearTimeout(rarityTimer);
 $('rarityFx')?.remove();
 const el=document.createElement('div');
 el.id='rarityFx';el.className='grade'+it.r;
 let sparks='';
 for(let j=0;j<count;j++){
  const a=j*(Math.PI*2/count)+.22,s=.56+Math.random()*.58;
  sparks+=`<i style="--dx:${(Math.cos(a)*17.5*s).toFixed(2)}rem;--dy:${(Math.sin(a)*5.8*s).toFixed(2)}rem;--tilt:${a.toFixed(2)}rad;animation-delay:${(Math.random()*.15).toFixed(3)}s"></i>`
 }
 el.innerHTML=rareRaysSvg(red)+'<div class="lootFlash"><span class="flashHalo"></span>'+itemArt(it)+'<div><small>'+(it.core?'委托回收':red?'绝密物资　 /　 RED':'传说物资　 /　 GOLD')+'</small><b>'+it.name+'</b></div><strong>'+(it.core?'委托 +':'ⓒ ')+fmt(it.core?bounty():it.v)+'</strong></div>'+sparks;
 document.body.append(el);
 if(red){
  clearTimeout(edgeTimer);
  $('edgeGlow')?.remove();
  const edge=document.createElement('div');edge.id='edgeGlow';document.body.append(edge);
  edgeTimer=setTimeout(()=>edge.remove(),960)
 }
 tile?.classList.add('rareTile');
 rarityTimer=setTimeout(()=>el.remove(),red?2150:1650)
}
function previewRare(i){
 let it=fieldItems[i];if(!it||it.r<4)return;
 audioOn();discoverySound(it.r);rareEffect(it,document.querySelector('.displayPedestal'))
}
function positionScan(){
 const b=opened;
 if(!b||moving||b.found>=b.contents.length||(b.rows||0)<=6)return;
 const scroller=uiRefs?.crateScroll||$('finds')?.parentElement;
 const it=b.contents[b.found];
 if(!scroller||!it)return;
 const cell=searchCellPx||computeSearchCellPx(),visH=5*cell;
 const top=it.y*cell,bottom=(it.y+sizes(it)[1])*cell;
 if(bottom>crateScrollTop+visH){crateScrollTop=bottom-visH+2;scroller.scrollTop=crateScrollTop}
 else if(top<crateScrollTop){crateScrollTop=top;scroller.scrollTop=crateScrollTop}
}
function tickScan(b){
 const grid=uiRefs?.finds||$('finds');
 const current=activeScanEl&&activeScanEl.parentNode===grid?activeScanEl:(activeScanEl=grid?.querySelector('.scanning')||null);
 if(!current)return;
 const dur=b.durations[b.found]||.3,k=clamp(b.progress/dur,0,1),q=(k*100).toFixed(1);
 if(current._q!==q){current._q=q;current.style.setProperty('--k',k.toFixed(3));current.style.setProperty('--sweep',q+'%')}
 const it=b.contents[b.found];
 if(k>.62&&it.r>=3&&!current._sig){current._sig=1;current.classList.add('signal','grade'+it.r)}
 if(!b.nextRustle||b.nextRustle<=elapsed){
 b.nextRustle=elapsed+.18+Math.random()*.12;
 sound(1100+Math.random()*2000,.15,.105,'noise',0,0,Math.random()*.5-.25)
 }
 if(k>.71&&!b.windup){
 b.windup=true;
 if(it.r>=4)sound(120,dur*.32,.11,'triangle',it.r===5?770:510)
 }
}
function pickupFx(it,to){
 if(!save.motion||!opened)return;
 const idx=opened.contents.indexOf(it);
 const from=(uiRefs?.finds||$('finds'))?.querySelector('[data-i="'+idx+'"]');
 const target=to==='pack'?(uiRefs?.pockets||$('pockets')):to==='safe'?(uiRefs?.vault||$('vault')):(uiRefs?.wearables||document).querySelector('[data-equip="'+to+'"]');
 if(!from||!target||!from.animate)return;
 const a=from.getBoundingClientRect(),b=target.getBoundingClientRect();
 const art=itemArt(it),r=it.r;
 const x0=a.left+a.width/2-28,y0=a.top+a.height/2-28,dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
 queueMicrotask(()=>{
  if(!packOpen())return;
  const icon=document.createElement('div');icon.className='pickupGhost grade'+r;
  icon.innerHTML=art;icon.style.left=x0+'px';icon.style.top=y0+'px';
  document.body.append(icon);
  icon.animate([{transform:'scale(1)'},{transform:'translate('+dx*.48+'px,'+(dy*.48-36)+'px) scale(1.12)',offset:.44},{transform:'translate('+dx+'px,'+dy+'px) scale(.35)',opacity:0}],{duration:285,easing:'ease-out'}).finished.then(()=>icon.remove(),()=>icon.remove())
 })
}
