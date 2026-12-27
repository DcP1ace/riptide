const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'Riptide.html'),modelsDir=path.join(__dirname,'assets','models');
http.createServer((req,res)=>{
 const urlPath=decodeURIComponent((req.url||'/').split('?')[0]);
 if(['/','/index.html','/Riptide.html'].includes(urlPath)){
  if(!fs.existsSync(file)){res.writeHead(404).end();return}
  const stat=fs.statSync(file);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':stat.size,'Cache-Control':'no-store'});
  if(req.method==='HEAD'){res.end();return}
  fs.createReadStream(file).pipe(res);return
 }
 if(urlPath.startsWith('/assets/models/')&&urlPath.endsWith('.glb')){
  const base=path.basename(urlPath),full=path.resolve(modelsDir,base);
  if(!full.startsWith(path.resolve(modelsDir)+path.sep)||!fs.existsSync(full)){res.writeHead(404).end();return}
  const stat=fs.statSync(full);
  res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':stat.size,'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});
  if(req.method==='HEAD'){res.end();return}
  fs.createReadStream(full).pipe(res);return
 }
 res.writeHead(404).end()
}).listen(63841,'127.0.0.1',()=>console.log('http://127.0.0.1:63841/'));
