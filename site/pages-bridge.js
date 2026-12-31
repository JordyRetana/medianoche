(() => {
 const $=id=>document.getElementById(id);
 const defaults=()=>({quality:'auto',effects:true,track:'builtin',volume:.65,playing:true,offset:0,startedAt:Date.now(),event:0});
 const builtin={id:'builtin',name:'Auld Lang Syne',url:'./auld-lang-syne.wav'};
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
     $('pairCode').textContent=code;$('pairStatus').textContent='Código disponible';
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
   if(!tracks.some(t=>t.id===state.track))state.track='builtin';
   publish();connect();
 };
 $('pairButton').onclick=()=>$('pairDialog').showModal();
 $('copyPair').disabled=true;
 $('copyPair').onclick=async()=>{
   const link=new URL('./control.html',location.href);link.hash='pair='+encodeURIComponent(code);
   try{await navigator.clipboard.writeText(link.href);$('pairStatus').textContent='Enlace copiado';}
   catch{$('pairStatus').textContent='Copiá el código para conectarte.';}
 };
 addEventListener('pagehide',()=>peer?.destroy());
})();
