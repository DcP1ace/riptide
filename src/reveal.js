function reveal(it,idx){
 const tile=$('finds')?.querySelector('[data-i="'+idx+'"]');
 tile?.classList.add('revealed');
 if(!moving&&!hovered&&!selected)inspectItem(it);
 discoverySound(it.r);
 if(it.r>=4){
 rareEffect(it,tile);
 feedback('发现 '+it.name+' · '+(it.core?'任务物品':'ⓒ '+fmt(it.v)))
 }else if(!moving)feedback('已找到 '+it.name+'　·　ⓒ '+fmt(it.v)+'　·　点击转移')
}
function rareEffect(it,tile){
 const red=it.r===5;
 $('rarityFx')?.remove();
 const el=document.createElement('div');
 el.id='rarityFx';el.className='grade'+it.r;
 el.innerHTML='<div class="rays"></div><div class="lootFlash">'+itemArt(it)+'<div><small>'+ (it.core?'委托回收':red?'绝密物资　 /　 RED':'传说物资　 /　 GOLD')+'</small><b>'+it.name+'</b></div><strong>'+(it.core?'委托 +':'ⓒ ')+fmt(it.core?bounty():it.v)+'</strong></div>';
 for(let j=0;j<(red?42:24);j++){
 let particle=document.createElement('i'),a=j*2.4,s=.5+Math.random()*.65;
 particle.style.cssText='--dx:'+Math.cos(a)*18*s+'rem;--dy:'+Math.sin(a)*6*s+'rem;--tilt:'+a+'rad;animation-delay:'+Math.random()*.18+'s';
 el.append(particle)
 }
 document.body.append(el);
 if(red){
 $('edgeGlow')?.remove();const edge=document.createElement('div');edge.id='edgeGlow';document.body.append(edge);setTimeout(()=>edge.remove(),960)
 }
 tile?.classList.add('rareTile');
 setTimeout(()=>el.remove(),red?2150:1650)
}
function previewRare(i){
 let it=fieldItems[i];if(!it||it.r<4)return;
 audioOn();discoverySound(it.r);rareEffect(it,document.querySelector('.displayPedestal'))
}
function positionScan(){
 const focus=$('finds')?.querySelector('.scanning'),scroller=focus?.closest('.cratescroll');
 if(!focus||!scroller||moving)return;
 const top=focus.offsetTop,bottom=top+focus.offsetHeight;
 if(bottom>scroller.scrollTop+scroller.clientHeight)scroller.scrollTop=bottom-scroller.clientHeight+2;
 else if(top<scroller.scrollTop)scroller.scrollTop=top
}
function tickScan(b){
 const current=$('finds').querySelector('.scanning');if(!current)return;
 const k=clamp(b.progress/b.durations[b.found],0,1);
 current.style.setProperty('--sweep',k*100+'%');
 if(k>.62&&b.contents[b.found].r>=3)current.classList.add('signal','grade'+b.contents[b.found].r);
 if(!b.nextRustle||b.nextRustle<=elapsed){
 b.nextRustle=elapsed+.18+Math.random()*.12;
 sound(1100+Math.random()*2000,.15,.105,'noise',0,0,Math.random()*.5-.25)
 }
 if(k>.71&&!b.windup){
 b.windup=true;const it=b.contents[b.found];
 if(it.r>=4)sound(120,b.durations[b.found]*.32,.11,'triangle',it.r===5?770:510)
 }
}

function pickupFx(it,to){
 const idx=opened.contents.indexOf(it);
 const from=$('finds')?.querySelector('[data-i="'+idx+'"]');
 const target=to==='pack'?$('pockets'):to==='safe'?$('vault'):document.querySelector('[data-equip="'+to+'"]');
 if(!from||!target||!save.motion||!from.animate)return;
 const a=from.getBoundingClientRect(),b=target.getBoundingClientRect();
 const icon=document.createElement('div');icon.className='pickupGhost grade'+it.r;
 icon.innerHTML=itemArt(it);icon.style.left=a.left+a.width/2-28+'px';icon.style.top=a.top+a.height/2-28+'px';
 document.body.append(icon);
 const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
 icon.animate([{transform:'scale(1)'},{transform:'translate('+dx*.48+'px,'+(dy*.48-36)+'px) scale(1.12)',offset:.44},{transform:'translate('+dx+'px,'+dy+'px) scale(.35)',opacity:0}],{duration:285,easing:'ease-out'}).finished.then(()=>icon.remove(),()=>icon.remove())
}
