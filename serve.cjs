const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'Riptide.html');
http.createServer((req,res)=>{
 if(!['/','/Riptide.html'].includes(req.url)){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)
}).listen(63841,'127.0.0.1',()=>console.log('http://127.0.0.1:63841/'));
