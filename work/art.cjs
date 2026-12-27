const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 let t=await b.newPage({viewport:{width:1280,height:800}}),errors=[];
 t.on('pageerror',e=>errors.push(e));t.setDefaultTimeout(7500);
 const snap=name=>t.screenshot({path:'work/'+name+'.jpg',quality:95});
 await t.goto(pathToFileURL(path.resolve('Riptide.html')).href);
 await t.locator('.kit').click();await t.getByText('物资图鉴').click();assert.equal(await t.locator('#shelf .renderArt').count(),31);assert.equal(await t.locator('#shelf button').count(),37);
 await t.locator('#itemQuery').fill('皇冠');await t.locator('#shelf button').click();await snap('crown');
 await t.getByText('下一件',{exact:true}).click();assert.equal(await t.locator('.specs h2').innerText(),'龙脊密钥');
 await t.getByText('返回图鉴',{exact:true}).click();assert.equal(await t.locator('#itemQuery').inputValue(),'皇冠');
 await t.setViewportSize({width:628,height:628});await t.locator('#shelf button').click();await snap('crownsmall');
 await t.setViewportSize({width:1330,height:970});await t.evaluate(()=>{
 const ids=Object.keys(sprites);if(ids.length!==26)throw Error('incomplete atlas');
 $('modal').innerHTML='<div style="display:grid;grid-template-columns:repeat(6,208px);gap:8px">'+ids.map(id=>'<div style="display:flex;flex-direction:column;justify-content:center;align-items:center;height:181px;background:#314453">'+itemArt({id})+'<small>'+id+'</small></div>').join('')+'</div>'
 });
 await snap('allitems');assert.equal(errors.length,0);console.log('PASS: 26 generated sprites, gallery, enlarged view, browsing, filter restore')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
