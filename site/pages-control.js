(() => {
 const $=id=>document.getElementById(id);
 let peer,conn,latest,signature='';
 const feedback=s=>{$('feedback').textContent=s;};
 function render(data){
   latest=data;const s=data.state;
   const sig=data.tracks.map(t=>t.id+':'+t.name).join('|');
   if(sig!==signature){
     for(const id of ['track','midnightTrack']){
       const options=data.tracks.map(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name;return o;});
       const empty=document.createElement('option');empty.value='';empty.textContent='Sin pista';
       $(id).replaceChildren(empty,...options);
     }
     signature=sig;
   }
   $('track').value=s.track;$('midnightTrack').value=s.midnightTrack||'';$('quality').value=s.quality;$('effects').checked=s.effects;
   if(document.activeElement!==$('volume')){$('volume').value=Math.round(s.volume*100);$('volumeValue').textContent=Math.round(s.volume*100)+'%';}
 }
 function change(patch){
   if(!conn?.open){feedback('Conectá primero la pantalla.');return;}
   conn.send({type:'control',patch});feedback('Cambio enviado.');
 }
 function reset(){
   $('login').hidden=false;$('panel').hidden=true;
   if(conn){conn.close();conn=null;}
   if(peer){peer.destroy();peer=null;}
 }
 function join(code){
   if(!/^mc-[a-f0-9-]{36}$/.test(code)){feedback('Revisá el código de vinculación.');return;}
   reset();feedback('Conectando…');peer=new Peer();
   peer.on('open',()=>{
     conn=peer.connect(code,{reliable:true});
     conn.on('open',()=>{sessionStorage.setItem('medianoche-pair-code',code);feedback('Recibiendo configuración…');});
     conn.on('data',m=>{if(m.type==='state'){render(m.data);$('login').hidden=true;$('panel').hidden=false;feedback('Pantalla conectada.');}if(m.type==='notice')feedback(m.text);});
     conn.on('close',()=>{reset();feedback('La pantalla se desconectó.');});
     conn.on('error',()=>{reset();feedback('No se pudo conectar.');});
   });
   peer.on('error',()=>{reset();feedback('No se pudo conectar. Revisá el código y la red.');});
 }
 $('login').onsubmit=e=>{e.preventDefault();join($('token').value.trim());};
 $('logout').onclick=()=>{sessionStorage.removeItem('medianoche-pair-code');reset();feedback('Control desconectado.');};
 $('track').onchange=()=>{if($('track').value)change({track:$('track').value});};
 $('midnightTrack').onchange=()=>change({midnightTrack:$('midnightTrack').value});
 $('quality').onchange=()=>change({quality:$('quality').value});
 $('effects').onchange=()=>change({effects:$('effects').checked});
 $('play').onclick=()=>{const track=$('track').value;if(track)change({track,playing:true});};$('pause').onclick=()=>change({playing:false});
 $('volume').oninput=()=>{$('volumeValue').textContent=$('volume').value+'%';};
 $('volume').onchange=()=>change({volume:Number($('volume').value)/100});
 $('finale').onclick=()=>change({finale:true});
 $('sendAudio').onclick=async()=>{
   const file=$('upload').files[0];
   if(!conn?.open||!file){feedback('Seleccioná una pista y conectá la pantalla.');return;}
   if(file.size>20*1024*1024){feedback('El archivo supera 20 MB.');return;}
   $('sendAudio').disabled=true;feedback('Enviando pista…');
   try{
     const channel=conn;channel.send({type:'uploadStart',name:file.name,size:file.size});
     for(let at=0;at<file.size;at+=16384){
       while(channel.open&&channel.dataChannel?.bufferedAmount>262144)await new Promise(r=>setTimeout(r,30));
       if(!channel.open)throw Error('Conexión cerrada');
       channel.send({type:'uploadChunk',bytes:await file.slice(at,at+16384).arrayBuffer()});
     }
     channel.send({type:'uploadEnd'});$('upload').value='';
   }
   catch{feedback('No se pudo enviar la pista.');}
   finally{$('sendAudio').disabled=false;}
 };

 function searches(){
   const q=encodeURIComponent($('searchSong').value.trim());
   $('searchYoutube').href='https://www.youtube.com/results?search_query='+q;
   $('searchSpotify').href='https://open.spotify.com/search/'+q;
 }
 $('searchSong').oninput=searches;searches();
 let links=[];
 try{links=JSON.parse(localStorage.getItem('medianoche-links')||'[]');}catch{}
 function showLinks(){
   $('savedLinks').replaceChildren(...links.map(url=>{
     const li=document.createElement('li'),a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
     a.textContent=new URL(url).hostname+' · Abrir';li.append(a);return li;
   }));
 }
 $('saveLink').onclick=()=>{
   try{
     const u=new URL($('externalLink').value);
     if(u.protocol!=='https:'||!['youtube.com','www.youtube.com','music.youtube.com','youtu.be','open.spotify.com'].includes(u.hostname))throw Error();
     if(!links.includes(u.href))links.push(u.href);
     localStorage.setItem('medianoche-links',JSON.stringify(links));$('externalLink').value='';showLinks();feedback('Enlace guardado.');
   }catch{feedback('Usá un enlace HTTPS de YouTube o Spotify.');}
 };
 showLinks();
 const code=new URLSearchParams(location.hash.slice(1)).get('pair');
 if(code){$('token').value=code;history.replaceState(null,'',location.pathname);join(code);}
 else {const saved=sessionStorage.getItem('medianoche-pair-code');if(saved){$('token').value=saved;join(saved);}}
 addEventListener('pagehide',()=>peer?.destroy());
})();
