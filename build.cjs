const fs=require('fs'),read=f=>fs.readFileSync('src/'+f,'utf8');
const sheets=[0,1,2].map(i=>{
 let buf=fs.readFileSync('src/atlas'+i+'.png');
 return '<image id="lootPage'+i+'" width="'+buf.readUInt32BE(16)+'" height="'+buf.readUInt32BE(20)+'" href="data:image/png;base64,'+buf.toString('base64')+'"/>'
}).join('');
let body=read('shell.html').replace('@SHEETS',()=>sheets).replace('@STYLE',()=>read('style.css')+read('loot.css')+read('inventory.css')+read('operations.css')+read('reveal.css')+read('bench.css')).replace('@CREW',()=>fs.readFileSync('src/crew.png').toString('base64')).replace('@HERO',()=>fs.readFileSync('src/port.png').toString('base64')).replace('@THREE',()=> '/*'+read('THREE-LICENSE.txt')+'*/'+read('three.min.js')).replace('@CODE',()=>['ui','fittings','world','models','detail','raid','art','salvage','search','packing','inventory','operators','market','reveal','sfx','attachments','viewer','bench','range','hud'].map(k=>read(k+'.js')).join('\n'));
fs.writeFileSync('Riptide.html',body);



