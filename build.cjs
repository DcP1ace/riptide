const fs=require('fs'),path=require('path'),read=f=>fs.readFileSync('src/'+f,'utf8');
const sheets=[0,1,2].map(i=>{
 let buf=fs.readFileSync('src/atlas'+i+'.png');
 return '<image id="lootPage'+i+'" width="'+buf.readUInt32BE(16)+'" height="'+buf.readUInt32BE(20)+'" href="data:image/png;base64,'+buf.toString('base64')+'"/>'
}).join('');
const embed={};
for(const [k,rel] of [['weapons','assets/models/riptide_weapons.glb'],['characters','assets/models/riptide_characters.glb'],['scenery','assets/models/riptide_scenery.glb']]){
 const p=path.join(__dirname,rel);
 if(fs.existsSync(p))embed[k]=fs.readFileSync(p).toString('base64')
}
const embedCode=Object.keys(embed).length?'window.__GLB_EMBED__='+JSON.stringify(embed)+';\n':'';
const modules=['gltf','ui','fittings','world','models','detail','feedback','extraction','motion','raid','art','salvage','search','packing','ballistics','manifest','inventory','operators','market','supply','traders','reveal','sfx','attachments','viewer','bench','range','hud','weather','structures','kit','impact','inspection','uniform','coast','sprint','field','facades','scenery','architecture','rooms','decks','casebook','hideout','tactics','events','trophy'];
let body=read('shell.html').replace('@SHEETS',()=>sheets).replace('@STYLE',()=>read('style.css')+read('loot.css')+read('inventory.css')+read('operations.css')+read('reveal.css')+read('bench.css')+read('inspection.css')+read('supply.css')+read('manifest.css')+read('hideout.css')+read('trophy.css')).replace('@CREW',()=>fs.readFileSync('src/crew.png').toString('base64')).replace('@HERO',()=>fs.readFileSync('src/port.png').toString('base64')).replace('@THREE',()=>'/*'+read('THREE-LICENSE.txt')+'*/'+read('three.min.js')).replace('@CODE',()=>embedCode+'const crateFrames='+read('crate-frames.json')+';const raidIcons='+read('icons.json')+';\n'+modules.map(k=>read(k+'.js')).join('\n'));
fs.writeFileSync('Riptide.html',body);
