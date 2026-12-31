const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
test('control autenticado, sincronización y audio',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'medianoche-test-'));
 const child=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:'0',CONTROL_TOKEN:'test-secret',DATA_DIR:dir}});
 let base;
 try{
   base=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Servidor no inició')),10000);
     child.stdout.on('data',chunk=>{const m=String(chunk).match(/localhost:(\d+)/);if(m){clearTimeout(timer);resolve('http://127.0.0.1:'+m[1]);}});
     child.on('error',reject);
   });
   const post=(route,body,auth='test-secret',headers={})=>fetch(base+route,{method:'POST',headers:{Authorization:'Bearer '+auth,...headers},body});
   assert.equal((await fetch(base)).status,200);
   assert.equal((await fetch(base+'/control')).status,200);
   assert.equal((await post('/api/control','{}','incorrect')).status,401);
   assert.equal((await post('/api/auth','')).status,200);
   const abort=new AbortController();
   const stream=await fetch(base+'/api/events',{signal:abort.signal});
   const reader=stream.body.getReader();
   const first=new TextDecoder().decode((await reader.read()).value);
   assert.match(first,/data:/);
   const update=await (await post('/api/control',JSON.stringify({quality:'low',volume:.3,playing:false,finale:true}))).json();
   assert.equal(update.state.quality,'low');assert.equal(update.state.volume,.3);assert.equal(update.state.playing,false);assert.equal(update.state.event,1);
   const event=new TextDecoder().decode((await reader.read()).value);
   assert.match(event,/"quality":"low"/);abort.abort();
   const wav=fs.readFileSync(path.join(__dirname,'..','auld-lang-syne.wav'));
   const upload=await post('/api/upload',wav,'test-secret',{'X-File-Name':'test.wav'});
   assert.equal(upload.status,201);
   const data=await upload.json(),track=data.tracks.at(-1);
   const select=await (await post('/api/control',JSON.stringify({track:track.id,playing:true}))).json();
   assert.equal(select.state.track,track.id);assert.equal(select.state.playing,true);
   const range=await fetch(base+track.url,{headers:{Range:'bytes=0-43'}});
   assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,44);
   assert.equal((await fetch(base+'/data/state.json')).status,404);
   assert.equal((await fetch(base+'/audio/invalid.wav')).status,404);
 }finally{
   child.kill();await new Promise(resolve=>child.once('close',resolve));
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
