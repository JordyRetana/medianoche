'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=__dirname, data=process.env.DATA_DIR||path.join(root,'data'), uploads=path.join(data,'audio');
fs.mkdirSync(uploads,{recursive:true});
const token=process.env.CONTROL_TOKEN||crypto.randomBytes(24).toString('base64url');
if(!process.env.CONTROL_TOKEN)console.log('Token temporal del panel:',token);
const hash=s=>crypto.createHash('sha256').update(s).digest();
const expected=hash(token);
const valid=req=>{const a=req.headers.authorization||'';return a.startsWith('Bearer ')&&crypto.timingSafeEqual(hash(a.slice(7)),expected);};
const defaults={quality:'auto',effects:true,track:'builtin',volume:0.65,playing:true,offset:0,startedAt:Date.now(),event:0};
let state={...defaults};
try{state={...defaults,...JSON.parse(fs.readFileSync(path.join(data,'state.json'),'utf8'))};}catch{}
let tracks=[];
try{tracks=JSON.parse(fs.readFileSync(path.join(data,'tracks.json'),'utf8'));}catch{}
const builtin={id:'builtin',name:'Auld Lang Syne',url:'/auld-lang-syne.wav'};
const catalog=()=>[builtin,...tracks];
const clients=new Set();
function snapshot(){return {state,tracks:catalog(),serverNow:Date.now()};}
function publish(){const msg='data: '+JSON.stringify(snapshot())+'\n\n';for(const res of clients)res.write(msg);}
function save(){fs.writeFileSync(path.join(data,'state.json'),JSON.stringify(state));}
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
function read(req,limit){return new Promise((resolve,reject)=>{
 const chunks=[];let size=0;
 req.on('data',c=>{size+=c.length;if(size>limit){reject(Error('Archivo demasiado grande'));req.destroy();}else chunks.push(c);});
 req.on('end',()=>resolve(Buffer.concat(chunks)));req.on('error',reject);
});}
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.webp':'image/webp'};
function serve(req,res,file){
 const ext=path.extname(file).toLowerCase();
 let stat;try{stat=fs.statSync(file);}catch{return json(res,404,{error:'No encontrado'});}
 if(!stat.isFile())return json(res,404,{error:'No encontrado'});
 const headers={'Content-Type':types[ext]||'application/octet-stream','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
 let start=0,end=stat.size-1,code=200;
 if(req.headers.range){
   const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
   if(!m)return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();
   start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),end):end;
   if(start>end||start>=stat.size)return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();
   code=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;
 }
 headers['Content-Length']=end-start+1;res.writeHead(code,headers);
 if(req.method==='HEAD')return res.end();
 fs.createReadStream(file,{start,end}).pipe(res);
}
const files=new Set(['index.html','control.html','styles.css','scene.js','orb.js','display.js','control.js','auld-lang-syne.wav']);
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost'), p=url.pathname;
 if(req.method==='GET'&&p==='/api/state')return json(res,200,snapshot());
 if(req.method==='GET'&&p==='/api/events'){
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
   res.write('data: '+JSON.stringify(snapshot())+'\n\n');clients.add(res);
   const heartbeat=setInterval(()=>res.write(': keepalive\n\n'),20000);
   req.on('close',()=>{clearInterval(heartbeat);clients.delete(res);});return;
 }
 if(p.startsWith('/api/')&&req.method==='POST'){
   if(!valid(req))return json(res,401,{error:'Token incorrecto'});
   if(p==='/api/auth')return json(res,200,{ok:true});
   if(p==='/api/control'){
     let patch;try{patch=JSON.parse((await read(req,8192)).toString());}catch{return json(res,400,{error:'Solicitud inválida'});}
     if(['auto','low','high'].includes(patch.quality))state.quality=patch.quality;
     if(typeof patch.effects==='boolean')state.effects=patch.effects;
     if(typeof patch.volume==='number'&&Number.isFinite(patch.volume))state.volume=Math.max(0,Math.min(1,patch.volume));
     if(catalog().some(t=>t.id===patch.track)&&patch.track!==state.track){state.track=patch.track;state.offset=0;state.startedAt=Date.now();}
     if(typeof patch.playing==='boolean'&&patch.playing!==state.playing){
       if(!patch.playing)state.offset+=Math.max(0,(Date.now()-state.startedAt)/1000);
       state.playing=patch.playing;state.startedAt=Date.now();
     }
     if(patch.finale===true)state.event++;
     save();publish();return json(res,200,snapshot());
   }
   if(p==='/api/upload'){
     const name=decodeURIComponent(String(req.headers['x-file-name']||''));
     const ext=path.extname(name).toLowerCase();
     if(!['.mp3','.wav','.ogg','.m4a'].includes(ext))return json(res,400,{error:'Formato no admitido'});
     const body=await read(req,20*1024*1024);
     if(body.length<16)return json(res,400,{error:'Audio vacío o inválido'});
     const id=crypto.randomUUID(), filename=id+ext;
     fs.writeFileSync(path.join(uploads,filename),body);
     tracks.push({id,name:name.slice(0,90),url:'/audio/'+filename});
     fs.writeFileSync(path.join(data,'tracks.json'),JSON.stringify(tracks));
     publish();return json(res,201,snapshot());
   }
 }
 if(req.method==='GET'||req.method==='HEAD'){
   if(p.startsWith('/audio/')){
     const filename=p.slice(7);
     if(/^[a-f0-9-]{36}\.(mp3|wav|ogg|m4a)$/.test(filename)&&tracks.some(t=>t.url==='/audio/'+filename))return serve(req,res,path.join(uploads,filename));
     return json(res,404,{error:'No encontrado'});
   }
   const name=p==='/'?'index.html':p==='/control'?'control.html':p.slice(1);
   if(files.has(name))return serve(req,res,path.join(root,name));
 }
 return json(res,404,{error:'No encontrado'});
 }catch(e){if(!res.headersSent&&!res.destroyed)json(res,400,{error:'No se pudo completar la solicitud'});}
});
server.listen(Number(process.env.PORT??3000),'0.0.0.0',()=>console.log('Medianoche CR en http://localhost:'+server.address().port));
