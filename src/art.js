// Sprite coordinates in the original transparent sheets. Store each PNG only once.
// Keep small decoded WebP textures pinned in Blink's image cache during raids.
let warmingSearchUI=false,iconPinStrip=null;
const iconCache=Object.values(raidIcons).map(url=>{
 const img=new Image();img.decoding='async';img.src=url;img.decode?.().catch(()=>{});return img
});
function warmLootIcons(){
 if(iconPinStrip||!document.body)return;
 iconPinStrip=document.createElement('div');
 iconPinStrip.id='iconWarmStrip';
 iconPinStrip.setAttribute('aria-hidden','true');
 iconPinStrip.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:.008;pointer-events:none;z-index:4;contain:strict';
 for(const img of iconCache){
  img.width=img.height=16;
  iconPinStrip.append(img);
  img.decode?.().catch(()=>{})
 }
 document.body.append(iconPinStrip)
}
const sprites={
 tape:[0,0,15,371,379],coil:[0,376,30,728,363],bearing:[0,731,18,1063,369],wrench:[0,1066,48,1448,322],
 battery:[0,5,381,376,722],radio:[0,454,360,649,725],optic:[0,691,403,1069,696],camera:[0,1071,388,1448,699],
 scope:[0,0,746,368,1069],tablet:[0,373,725,736,1062],vial:[0,748,705,1028,1075],gpu:[0,1048,736,1448,1065],
 chip:[1,4,34,376,351],watch:[1,399,3,704,382],bar:[1,715,50,1101,355],compass:[1,1105,5,1448,368],
 ruby:[1,0,395,362,697],crown:[1,363,383,725,696],key:[1,725,406,1090,631],server:[1,1091,369,1448,711],
 helmet:[1,4,711,376,1079],vest:[1,377,705,723,1086],phones:[1,734,701,1068,1086],case:[1,1080,728,1448,1064],
 pack:[2,62,0,790,878],med:[2,1013,132,1663,769]
};
function raidIconTag(id){
 return '<img draggable="false" decoding="sync" class="itemArt renderArt art-'+id+'" style="object-fit:contain" alt="" src="'+raidIcons[id]+'">'
}
function sprite(id){
 if(raidIcons[id]&&(mode==='search'||mode==='bag'||mode==='play'||mode==='end'||warmingSearchUI))return raidIconTag(id);
 if(!sprites[id]&&raidIcons[id])return raidIconTag(id);
 const [page,x,y,r,b]=sprites[id],w=r-x,h=b-y;
 return '<svg class="itemArt renderArt art-'+id+'" viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><svg width="'+w+'" height="'+h+'" style="width:'+w+'px;height:'+h+'px;max-width:none;overflow:hidden"><use href="#lootPage'+page+'" x="-'+x+'" y="-'+y+'"/></svg></svg>'
}
function inspectCatalog(i){
 const it=fieldItems[i], [w,h]=sizes(it);
 let html='<div class="heroLoot grade'+it.r+'"><div class="displayPedestal">'+itemArt(it)+'</div><div class="specs"><div class="rarityName">◆ '+tiers[it.r][0]+' · '+tiers[it.r][1]+'</div><h2>'+it.name+'</h2><div class="line">常规估价<b>ⓒ '+fmt(it.v)+'</b></div><div class="line">背包占地<b>'+w+' × '+h+' 格</b></div><div class="line">个人保险箱<b>'+(w<=2&&h<=2?'可以放入':'尺寸过大')+'</b></div>'+(it.gear||it.id==='key'?'<div class="line">'+(it.id==='key'?'通用密钥':gearLabel(it.gear))+'<b>'+gearText(it)+'</b></div>':'')+'</div></div>';
 dialog('物资详情','FIELD INDEX　 /　 '+String(i+1).padStart(2,'0')+' OF '+fieldItems.length,html,(it.r>=4?btn('预览声光','previewRare('+i+')'):'')+btn('上一件','inspectCatalog('+(i+fieldItems.length-1)%fieldItems.length+')')+btn('下一件','inspectCatalog('+(i+1)%fieldItems.length+')')+btn('返回图鉴','backToItems()','primary'))
}
let lastShelf=null;
function zoomItem(i){lastShelf={query:$('itemQuery').value,tier:$('tierFilter').value,scroll:$('shelf').scrollTop};inspectCatalog(i)}
function backToItems(){showcase(false);if(lastShelf){$('itemQuery').value=lastShelf.query;$('tierFilter').value=lastShelf.tier;filterGoods();$('shelf').scrollTop=lastShelf.scroll}}
