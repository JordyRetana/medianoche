(() => {
 const $=id=>document.getElementById(id);
 const redirect=new URL('./control.html',location.href);redirect.search='';redirect.hash='';
 const redirectUri=redirect.href,tokenUrl='https://accounts.spotify.com/api/token',apiRoot='https://api.spotify.com/v1';
 const keys={client:'medianoche-spotify-client',token:'medianoche-spotify-token',flow:'medianoche-spotify-flow'};
 const status=t=>{$('spotifyStatus').textContent=t;};
 let tokens=null,client=localStorage.getItem(keys.client)||'',refreshing=null;
 try{tokens=JSON.parse(sessionStorage.getItem(keys.token)||'null');}catch{}
 $('spotifyRedirect').textContent=redirectUri;$('spotifyClient').value=client;
 const validClient=id=>/^[a-f0-9]{32}$/i.test(id);
 function show(){
   $('spotifyLogin').hidden=!!tokens;$('spotifyLogout').hidden=!tokens;$('spotifyControls').hidden=!tokens;
 }
 function forget(){
   tokens=null;sessionStorage.removeItem(keys.token);show();
   $('spotifyResults').replaceChildren();$('spotifyNow').textContent='';
 }
 function saveTokens(data){
   tokens={access:data.access_token,refresh:data.refresh_token||tokens?.refresh,expires:Date.now()+Number(data.expires_in||3600)*1000};
   sessionStorage.setItem(keys.token,JSON.stringify(tokens));show();
 }
 function base64(bytes){
   let s='';for(const b of bytes)s+=String.fromCharCode(b);
   return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 function random(){return base64(crypto.getRandomValues(new Uint8Array(48)));}
 async function tokenRequest(params){
   const r=await fetch(tokenUrl,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params)});
   if(!r.ok)throw Error('Spotify no pudo validar la sesión. Volvé a conectar.');
   return r.json();
 }
 async function access(){
   if(!tokens)throw Error('Conectá Spotify primero.');
   if(tokens.expires>Date.now()+60000)return tokens.access;
   if(!tokens.refresh)throw Error('La sesión venció. Volvé a conectar.');
   if(!refreshing)refreshing=tokenRequest({grant_type:'refresh_token',refresh_token:tokens.refresh,client_id:client})
     .then(saveTokens).catch(e=>{forget();throw e;}).finally(()=>{refreshing=null;});
   await refreshing;return tokens.access;
 }
 async function api(path,method='GET',body,retry=true){
   const token=await access(),headers={Authorization:'Bearer '+token};
   if(body!==undefined)headers['Content-Type']='application/json';
   const r=await fetch(apiRoot+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
   if(r.status===401&&retry&&tokens?.refresh){tokens.expires=0;return api(path,method,body,false);}
   if(r.status===403)throw Error('Spotify rechazó la acción. Revisá Premium, los permisos y el acceso a la app.');
   if(r.status===404)throw Error('No hay un dispositivo disponible. Abrí Spotify y reproducí algo primero.');
   if(r.status===429)throw Error('Spotify limitó las solicitudes. Esperá '+(r.headers.get('Retry-After')||'unos')+' segundos.');
   if(!r.ok)throw Error('Spotify devolvió un error ('+r.status+').');
   return r.status===204?null:r.json();
 }
 async function refreshDevices(){
   try{
     const old=$('spotifyDevice').value,data=await api('/me/player/devices');
     const first=document.createElement('option');first.value='';first.textContent='Dispositivo activo';
     const opts=(data?.devices||[]).filter(d=>d.id&&!d.is_restricted).map(d=>{
       const o=document.createElement('option');o.value=d.id;o.textContent=d.name+(d.is_active?' · activo':'');return o;
     });
     $('spotifyDevice').replaceChildren(first,...opts);
     if(opts.some(o=>o.value===old))$('spotifyDevice').value=old;
     const playing=await api('/me/player');
     $('spotifyNow').textContent=playing?.item?((playing.is_playing?'Sonando · ':'Pausado · ')+playing.item.name+' — '+(playing.item.artists||[]).map(a=>a.name).join(', ')):'Sin reproducción activa';
     status(opts.length?'Dispositivos actualizados.':'Abrí Spotify en el dispositivo que querés controlar.');
   }catch(e){status(e.message);}
 }
 function deviceQuery(){
   const id=$('spotifyDevice').value;return id?'?device_id='+encodeURIComponent(id):'';
 }
 async function command(path,method,body){
   try{
     await api('/me/player/'+path+deviceQuery(),method,body);
     status('Comando enviado a Spotify.');
   }catch(e){status(e.message);}
 }
 $('saveSpotifyClient').onclick=()=>{
   const id=$('spotifyClient').value.trim();
   if(!validClient(id)){status('Ingresá un Client ID válido de 32 caracteres hexadecimales.');return;}
   if(id!==client)forget();client=id;localStorage.setItem(keys.client,id);status('Configuración guardada.');
 };
 $('spotifyLogin').onclick=async()=>{
   if(!validClient(client)){$('spotifySetup').open=true;status('Guardá primero el Client ID de tu aplicación.');return;}
   try{
     const verifier=random(),state=random();
     const challenge=base64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
     sessionStorage.setItem(keys.flow,JSON.stringify({verifier,state,client}));
     const q=new URLSearchParams({client_id:client,response_type:'code',redirect_uri:redirectUri,
       scope:'user-read-playback-state user-modify-playback-state',state,code_challenge_method:'S256',code_challenge:challenge});
     location.assign('https://accounts.spotify.com/authorize?'+q);
   }catch{status('No se pudo iniciar la autorización. Usá la página HTTPS.');}
 };
 $('spotifyLogout').onclick=()=>{forget();sessionStorage.removeItem(keys.flow);status('Spotify desconectado de este panel.');};
 $('spotifyRefresh').onclick=refreshDevices;
 $('spotifyPlay').onclick=()=>command('play','PUT');
 $('spotifyPause').onclick=()=>command('pause','PUT');
 $('spotifyNext').onclick=()=>command('next','POST');
 $('spotifyPrev').onclick=()=>command('previous','POST');
 $('spotifySearchForm').onsubmit=async e=>{
   e.preventDefault();const q=$('spotifyQuery').value.trim();if(!q)return;
   status('Buscando…');$('spotifyResults').replaceChildren();
   try{
     const data=await api('/search?'+new URLSearchParams({q,type:'track',limit:'10'}));
     const items=data?.tracks?.items||[];
     for(const track of items){
       if(!track.uri)continue;
       const li=document.createElement('li'),label=document.createElement('span'),play=document.createElement('button');
       label.textContent=track.name+' — '+(track.artists||[]).map(a=>a.name).join(', ');
       play.type='button';play.textContent='Reproducir';play.onclick=()=>command('play','PUT',{uris:[track.uri]});
       li.append(label,play);$('spotifyResults').append(li);
     }
     status(items.length?'Resultados de Spotify.':'No se encontraron canciones.');
   }catch(err){status(err.message);}
 };
 async function callback(){
   const q=new URLSearchParams(location.search),code=q.get('code'),error=q.get('error');
   if(!code&&!error)return false;
   const returned=q.get('state');history.replaceState(null,'',location.pathname);
   let flow;try{flow=JSON.parse(sessionStorage.getItem(keys.flow)||'null');}catch{}
   sessionStorage.removeItem(keys.flow);
   if(error){status('La autorización fue cancelada o rechazada.');return true;}
   if(!flow||flow.state!==returned||flow.client!==client){status('La sesión de autorización no coincide. Intentá conectar otra vez.');return true;}
   try{
     saveTokens(await tokenRequest({grant_type:'authorization_code',code,redirect_uri:redirectUri,client_id:client,code_verifier:flow.verifier}));
     status('Spotify conectado.');await refreshDevices();
   }catch(e){forget();status(e.message);}
   return true;
 }
 show();
 callback().then(handled=>{if(!handled&&tokens)status('Spotify conectado. Podés actualizar los dispositivos.');}).catch(e=>status(e.message));
})();
