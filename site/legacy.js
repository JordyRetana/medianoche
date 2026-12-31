(function(){
 function el(id){return document.getElementById(id);}
 function pad(n){return n<10?'0'+n:String(n);}
 var audio=document.createElement('audio'), unlocked=false, lastYear=0;
 audio.preload='none';
 function play(){
   audio.src='./el-ano-viejo.mp3';
   try{var p=audio.play();if(p&&p.catch)p.catch(function(){el('legacyAudio').style.display='inline-block';});}catch(e){}
 }
 el('legacyAudio').onclick=function(){
   if(audio.src.indexOf('el-ano-viejo')>=0){try{audio.play();}catch(e){};return;}
   audio.src='./silencio.wav';
   try{
     var p=audio.play();
     if(p&&p.then)p.then(function(){audio.pause();unlocked=true;el('legacyAudio').style.display='none';},function(){});
     else {unlocked=true;el('legacyAudio').style.display='none';}
   }catch(e){}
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
   if(celebrate&&lastYear!==year){lastYear=year;play();}
 }
 tick();setInterval(tick,500);
})();
