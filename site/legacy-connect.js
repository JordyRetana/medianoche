(function(){
 function el(id){return document.getElementById(id);}
 var dialog=el('pairDialog'),ready=false,loading=false;
 function message(t){el('pairStatus').innerHTML=t;}
 function load(src,ok,fail){
   var s=document.createElement('script'),done=false;
   s.src=src;
   s.onload=s.onreadystatechange=function(){
     if(!done&&(!s.readyState||s.readyState==='loaded'||s.readyState==='complete')){done=true;ok();}
   };
   s.onerror=function(){if(!done){done=true;fail();}};
   document.getElementsByTagName('head')[0].appendChild(s);
 }
 function failed(){loading=false;message('No se pudo cargar la vinculación. Revisá la conexión y volvé a intentar.');}
 function uuid(){
   var c=window.crypto||window.msCrypto,a=new Uint8Array(16),s='',i;
   c.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
   for(i=0;i<16;i++){if(i===4||i===6||i===8||i===10)s+='-';s+=('0'+a[i].toString(16)).slice(-2);}
   return s;
 }
 function init(){
   var c=window.crypto||window.msCrypto;
   if(!c||!c.getRandomValues){loading=false;message('Este navegador no permite una vinculación segura. Probá un navegador actualizado o un dispositivo HDMI.');return;}
   if(!window.crypto)try{window.crypto=c;}catch(e){}
   if(!c.randomUUID)try{c.randomUUID=uuid;}catch(e){}
   load('./adapter-legacy.js',function(){
     if(!window.RTCPeerConnection){loading=false;message('Este televisor no admite WebRTC para vincular el teléfono. Abrí la pantalla en un dispositivo HDMI compatible.');return;}
     load('./peer-legacy.js',function(){
       load('./bridge-legacy.js',function(){
         try{
           window.startPagesDisplay(window.legacyReceive).then(function(){ready=true;loading=false;},failed);
         }catch(e){failed();}
       },failed);
     },failed);
   },failed);
 }
 el('legacyPair').onclick=function(){
   dialog.className='legacy-open';dialog.setAttribute('open','open');
   if(ready||loading)return;
   loading=true;message('Preparando vinculación…');el('copyPair').disabled=true;
   load('./core-legacy.js',init,failed);
 };
 el('closePair').onclick=function(){dialog.className='';dialog.removeAttribute('open');return false;};
 el('copyPair').onclick=function(){
   message('Escaneá el QR con la cámara del teléfono.');
 };
})();
