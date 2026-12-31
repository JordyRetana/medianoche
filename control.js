(() => {
 const $=id=>document.getElementById(id);
 let token=sessionStorage.getItem('medianoche-token')||'', latest=null;
 const feedback=s=>{$('feedback').textContent=s;};
 async function request(path,body,extra={}){
   const r=await fetch(path,{method:'POST',headers:{Authorization:'Bearer '+token,...extra},body});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Error de conexión');return data;
 }
 async function change(patch){
   try{const data=await request('/api/control',JSON.stringify(patch),{'Content-Type':'application/json'});render(data);feedback('Cambio enviado a las pantallas.');}
   catch(e){feedback(e.message);if(e.message==='Token incorrecto')logout();}
 }
 function render(data){
   latest=data;const s=data.state;
   const signature=data.tracks.map(t=>t.id+':'+t.name).join('|');
   if($('track').dataset.signature!==signature){
     $('track').replaceChildren(...data.tracks.map(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name;return o;}));
     $('track').dataset.signature=signature;
   }
   $('track').value=s.track;$('quality').value=s.quality;$('effects').checked=s.effects;
   if(document.activeElement!==$('volume')){$('volume').value=Math.round(s.volume*100);$('volumeValue').textContent=Math.round(s.volume*100)+'%';}
 }
 async function login(){
   try{
     await request('/api/auth','');sessionStorage.setItem('medianoche-token',token);
     $('login').hidden=true;$('panel').hidden=false;feedback('Acceso concedido.');
     const r=await fetch('/api/state');render(await r.json());
   }catch(e){feedback(e.message);logout(false);}
 }
 function logout(clear=true){
   sessionStorage.removeItem('medianoche-token');token='';$('token').value='';
   $('login').hidden=false;$('panel').hidden=true;if(clear)feedback('Sesión cerrada.');
 }
 $('login').addEventListener('submit',e=>{e.preventDefault();token=$('token').value;login();});
 $('logout').onclick=()=>logout();
 $('track').onchange=()=>change({track:$('track').value});
 $('quality').onchange=()=>change({quality:$('quality').value});
 $('effects').onchange=()=>change({effects:$('effects').checked});
 $('play').onclick=()=>change({playing:true});$('pause').onclick=()=>change({playing:false});
 $('volume').oninput=()=>{$('volumeValue').textContent=$('volume').value+'%';};
 $('volume').onchange=()=>change({volume:Number($('volume').value)/100});
 $('finale').onclick=()=>change({finale:true});
 $('sendAudio').onclick=async()=>{
   const file=$('upload').files[0];if(!file){feedback('Selecciona un archivo de audio.');return;}
   if(file.size>20*1024*1024){feedback('El archivo supera 20 MB.');return;}
   $('sendAudio').disabled=true;feedback('Subiendo pista…');
   try{
     const data=await request('/api/upload',file,{'X-File-Name':encodeURIComponent(file.name)});
     render(data);$('upload').value='';feedback('Pista agregada. Selecciónala en la lista.');
   }catch(e){feedback(e.message);}finally{$('sendAudio').disabled=false;}
 };
 const events=new EventSource('/api/events');
 events.onmessage=e=>{if(!$('panel').hidden)try{render(JSON.parse(e.data));}catch{}};
 if(token)login();
})();
