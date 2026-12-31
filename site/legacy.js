(function(){
 function el(id){return document.getElementById(id);}
 function pad(n){return n<10?'0'+n:String(n);}
 function status(t){el('legacyStatus').innerHTML=t;}
 var audio=el('legacyPlayer'),lastYear=0,source='',playing=false,testTimer=null,bridge=false,heard=false;
 function start(url,offset){
   if(source!==url){source=url;audio.src=url;}
   function seek(){try{if(offset>0)audio.currentTime=offset;}catch(e){}}
   seek();
   try{
     var p=audio.play();
     if(p&&p.then)p.then(function(){status('Sonido reproduciéndose.');},function(){status('El navegador bloqueó el sonido. Tocá Probar sonido.');});
   }catch(e){status('No se pudo reproducir el audio.');}
 }
 audio.onplaying=function(){heard=true;status('Sonido reproduciéndose.');};
 audio.onerror=function(){status('No se pudo abrir el audio. Revisá el volumen y la conexión.');};
 audio.onended=function(){playing=false;if(window.pagesEnded)window.pagesEnded();status('Audio finalizado.');};
 el('legacyAudio').onclick=function(){
   if(testTimer)clearTimeout(testTimer);
   playing=false;heard=false;start('./el-ano-viejo.mp3',0);
   testTimer=setTimeout(function(){if(!playing){audio.pause();if(heard)status('Prueba terminada.');else status('No se detectó reproducción. Revisá el volumen y probá de nuevo.');}},6000);
 };
 window.legacyReceive=function(data){
   bridge=true;
   var s=data.state,track=null,i;
   for(i=0;i<data.tracks.length;i++)if(data.tracks[i].id===s.track)track=data.tracks[i];
   if(testTimer)clearTimeout(testTimer);
   try{audio.volume=s.volume;}catch(e){}
   if(s.playing&&track){
     if(!playing||source!==track.url){
       playing=true;start(track.url,Math.max(0,s.offset+(Date.now()-s.startedAt)/1000));
     }
   }else if(playing){playing=false;audio.pause();status('Sonido en pausa.');}
 };
 function tick(){
   if((' '+document.body.className+' ').indexOf(' modern ')>=0)return;
   var now=new Date().getTime(),year=new Date(now-21600000).getUTCFullYear();
   var jan=Date.UTC(year,0,1,6),celebrate=now>=jan&&now-jan<60000;
   var s=Math.max(0,Math.ceil((Date.UTC(year+1,0,1,6)-now)/1000));
   el('legacyYear').innerHTML=celebrate?year:year+1;
   el('legacyDays').innerHTML=pad(celebrate?0:Math.floor(s/86400));
   el('legacyHours').innerHTML=pad(celebrate?0:Math.floor(s/3600)%24);
   el('legacyMinutes').innerHTML=pad(celebrate?0:Math.floor(s/60)%60);
   el('legacySeconds').innerHTML=pad(celebrate?0:s%60);
   el('legacyMessage').innerHTML=celebrate?'¡Feliz Año Nuevo!':'';
   if(celebrate&&lastYear!==year){lastYear=year;if(!bridge){playing=true;start('./el-ano-viejo.mp3',0);}}
 }
 var phase=0,frames=[],frameOrder=[0,1,2,3,4,5,4,3,2,1],frameTick=0;
 setTimeout(function(){
   if((' '+document.body.className+' ').indexOf(' modern ')>=0)return;
   for(var j=0;j<6;j++){frames[j]=new Image();frames[j].src='./legacy-frame-'+j+'.png';}
 },1000);
 function animate(){
   if((' '+document.body.className+' ').indexOf(' modern ')>=0)return;
   phase+=.10;
   el('legacyTree').style.left=(51.6+Math.sin(phase)*.48)+'%';
   el('legacyTree').style.opacity=String(.96+.04*Math.cos(phase*2));
   if(++frameTick%4===0){
     var f=frames[frameOrder[Math.floor(frameTick/4)%frameOrder.length]];
     if(f&&f.complete&&f.naturalWidth)el('legacyTree').src=f.src;
   }
 }
 tick();setInterval(tick,500);setInterval(animate,120);
})();
