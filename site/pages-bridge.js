(() => {
 const $=id=>document.getElementById(id);
 const defaults=()=>({quality:'auto',effects:true,track:'',midnightTrack:'ano-viejo',volume:.65,playing:false,offset:0,startedAt:Date.now(),event:0,lastYear:0});
 const builtin={id:'ano-viejo',name:'Tony Camargo · El Año Viejo',url:'./el-ano-viejo.mp3'};
 const clients=new Set();
 let state,tracks=[builtin],peer,code='';
 function db(){
   return new Promise((resolve,reject)=>{
     const r=indexedDB.open('medianoche-pages',1);
     r.onupgradeneeded=()=>r.result.createObjectStore('tracks',{keyPath:'id'});
     r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
   });
 }
 async function storedTracks(){
   const d=await db();
   return new Promise((resolve,reject)=>{
     const tx=d.transaction('tracks','readonly'),r=tx.objectStore('tracks').getAll();
     r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.oncomplete=()=>d.close();
   });
 }
 async function storeTrack(t){
   const d=await db();
   return new Promise((resolve,reject)=>{
     const tx=d.transaction('tracks','readwrite');tx.objectStore('tracks').put(t);
     tx.oncomplete=()=>{d.close();resolve();};tx.onerror=()=>reject(tx.error);
   });
 }
 function snapshot(){return {state:{...state},tracks:[...tracks],serverNow:Date.now()};}
 function publish(){
   try{localStorage.setItem('medianoche-state',JSON.stringify(state));}catch{}
   window.pagesReceive(snapshot());
   for(const c of clients)if(c.open)try{c.send({type:'state',data:snapshot()});}catch{}
 }
 function apply(p){
   if(!p||typeof p!=='object')return;
   if(['auto','low','high'].includes(p.quality))state.quality=p.quality;
   if(typeof p.effects==='boolean')state.effects=p.effects;
   if(typeof p.volume==='number'&&Number.isFinite(p.volume))state.volume=Math.max(0,Math.min(1,p.volume));
   if(p.midnightTrack===''||tracks.some(t=>t.id===p.midnightTrack))state.midnightTrack=p.midnightTrack;
   if(tracks.some(t=>t.id===p.track)&&p.track!==state.track){state.track=p.track;state.offset=0;state.startedAt=Date.now();}
   if(typeof p.playing==='boolean'&&p.playing!==state.playing){
     if(!p.playing)state.offset+=Math.max(0,(Date.now()-state.startedAt)/1000);
     state.playing=p.playing;state.startedAt=Date.now();
   }
   if(p.finale===true)state.event++;
   publish();
 }
 async function upload(m,c){
   const ext=String(m.name||'').toLowerCase().split('.').pop();
   if(!['wav','mp3','ogg','m4a'].includes(ext)||!(m.bytes instanceof ArrayBuffer)||m.bytes.byteLength<16||m.bytes.byteLength>20*1024*1024)throw Error('Archivo inválido');
   const mime={wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',m4a:'audio/mp4'}[ext];
   const blob=new Blob([m.bytes],{type:mime}),id=crypto.randomUUID(),name=String(m.name).slice(0,90);
   await storeTrack({id,name,blob});
   tracks.push({id,name,url:URL.createObjectURL(blob)});publish();
   if(c.open)c.send({type:'notice',text:'Pista agregada.'});
 }
 function connect(){
   code='mc-'+crypto.randomUUID();
   peer=new Peer(code);
   peer.on('open',()=>{
     drawQr();$('pairStatus').textContent='Listo para escanear';
     $('copyPair').disabled=false;
   });
   peer.on('connection',c=>{
     let transfer=null;
     if(clients.size>=4){c.close();return;}
     clients.add(c);
     c.on('open',()=>{c.send({type:'state',data:snapshot()});$('pairStatus').textContent='Control conectado';});
     c.on('data',async m=>{
       try{
         if(m?.type==='control')apply(m.patch);

         if(m?.type==='uploadStart'){
           if(!Number.isInteger(m.size)||m.size<16||m.size>20*1024*1024)throw Error('Tamaño inválido');
           transfer={name:String(m.name||''),size:m.size,received:0,parts:[]};
         }
         if(m?.type==='uploadChunk'){
           const bytes=m.bytes instanceof ArrayBuffer?m.bytes:ArrayBuffer.isView(m.bytes)?m.bytes.buffer.slice(m.bytes.byteOffset,m.bytes.byteOffset+m.bytes.byteLength):null;
           if(!transfer||!bytes||bytes.byteLength>16384||transfer.received+bytes.byteLength>transfer.size)throw Error('Bloque inválido');
           transfer.parts.push(bytes);transfer.received+=bytes.byteLength;
         }
         if(m?.type==='uploadEnd'){
           if(!transfer||transfer.received!==transfer.size)throw Error('Transferencia incompleta');
           const bytes=new Uint8Array(transfer.size);let at=0;
           for(const part of transfer.parts){bytes.set(new Uint8Array(part),at);at+=part.byteLength;}
           const name=transfer.name;transfer=null;await upload({name,bytes:bytes.buffer},c);
         }
       }catch{if(c.open)c.send({type:'notice',text:'No se pudo guardar el audio.'});}
     });
     c.on('close',()=>{clients.delete(c);$('pairStatus').textContent=clients.size?'Control conectado':'Sin controles conectados';});
     c.on('error',()=>clients.delete(c));
   });
   peer.on('disconnected',()=>{if(!peer.destroyed)peer.reconnect();});
   peer.on('error',()=>{$('pairStatus').textContent='No se pudo conectar al servicio de enlace.';$('copyPair').disabled=true;});
 }
 window.startPagesDisplay=async receive=>{
   window.pagesReceive=receive;state=defaults();
   try{state={...state,...JSON.parse(localStorage.getItem('medianoche-state')||'{}')};}catch{}
   try{
     const saved=await storedTracks();
     tracks.push(...saved.map(t=>({id:t.id,name:t.name,url:URL.createObjectURL(t.blob)})));
   }catch{}
   if(!tracks.some(t=>t.id===state.track)){state.track='';state.playing=false;}
   if(!tracks.some(t=>t.id===state.midnightTrack))state.midnightTrack='ano-viejo';
   publish();connect();checkMidnight();
 };

 function link(){
   const u=new URL('./control.html',location.href);u.hash='pair='+encodeURIComponent(code);return u.href;
 }
 function drawQr(){
   const qr=qrcode(0,'M');qr.addData(link());qr.make();
   const canvas=$('pairQr'),ctx=canvas.getContext('2d'),n=qr.getModuleCount(),border=4,cell=Math.floor(320/(n+border*2));
   const width=cell*(n+border*2);canvas.width=canvas.height=width;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,width,width);ctx.fillStyle='#101522';
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+border)*cell,(y+border)*cell,cell,cell);
 }
 function checkMidnight(){
   if(!state)return;
   const now=Date.now(),year=new Date(now-6*3600000).getUTCFullYear(),jan=Date.UTC(year,0,1,6);
   if(now>=jan&&now-jan<60000&&state.lastYear!==year&&tracks.some(t=>t.id===state.midnightTrack)){
     state.lastYear=year;state.track=state.midnightTrack;state.offset=0;state.startedAt=jan;state.playing=true;state.event++;publish();
   }
 }
 window.pagesEnded=()=>{if(state?.playing){state.playing=false;state.offset=0;state.startedAt=Date.now();publish();}};
 setInterval(checkMidnight,500);
 $('pairButton').onclick=()=>$('pairDialog').showModal();
 $('copyPair').disabled=true;
 $('copyPair').onclick=async()=>{
   try{await navigator.clipboard.writeText(link());$('pairStatus').textContent='Enlace copiado';}
   catch{$('pairStatus').textContent='Escaneá el QR para conectarte.';}
 };
 addEventListener('pagehide',()=>peer?.destroy());
})();
