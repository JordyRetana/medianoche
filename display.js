(() => {
 const $=id=>document.getElementById(id), audio=$('music'), gate=$('enableAudio');
 let wasCelebrating=false, state=null, tracks=[], skew=0, unlocked=false, source='', eventId=null, lastCelebration=0;
 const scene=window.celebrationScene;
 const pad=n=>String(n).padStart(2,'0');
 function clock(){
   const now=Date.now()+skew, year=new Date(now-6*3600000).getUTCFullYear();
   const jan=Date.UTC(year,0,1,6), celebrating=now-jan>=0&&now-jan<60000;
   const secs=Math.max(0,Math.ceil((Date.UTC(year+1,0,1,6)-now)/1000));
   if(celebrating&&lastCelebration!==jan){scene.finale();lastCelebration=jan;}
   const message=$('midnightMessage');message.hidden=!celebrating;message.textContent=celebrating?'¡Feliz Año Nuevo!':'';
   if(celebrating!==wasCelebrating){wasCelebrating=celebrating;syncAudio();}
   $('year').textContent=celebrating?year:year+1;
   $('days').textContent=pad(celebrating?0:Math.floor(secs/86400));
   $('hours').textContent=pad(celebrating?0:Math.floor(secs/3600)%24);
   $('minutes').textContent=pad(celebrating?0:Math.floor(secs/60)%60);
   $('seconds').textContent=pad(celebrating?0:secs%60);
 }
 function syncAudio(){
   if(!state)return;
   audio.volume=state.volume;
   if(!state.playing){audio.pause();gate.hidden=true;return;}
   const track=tracks.find(t=>t.id===state.track);if(!track)return;
   if(source!==track.url){source=track.url;audio.src=source;}
   const now=Date.now()+skew, year=new Date(now-6*3600000).getUTCFullYear(), jan=Date.UTC(year,0,1,6);
   const position=state.track==='builtin'&&state.startedAt<jan&&now>=jan?(now-jan)/1000:state.offset+Math.max(0,(now-state.startedAt)/1000);
   if(Number.isFinite(audio.duration)&&audio.duration>0){
     const wanted=position%audio.duration;
     if(Math.abs(audio.currentTime-wanted)>1.5)audio.currentTime=wanted;
   }
   const attempt=audio.play();
   if(attempt)attempt.then(()=>{unlocked=true;gate.hidden=true;}).catch(()=>{gate.hidden=false;});
 }
 audio.addEventListener('loadedmetadata',syncAudio);
 audio.addEventListener('error',()=>{gate.hidden=false;gate.textContent='Reintentar sonido';});
 gate.addEventListener('click',()=>{if(audio.error)audio.load();syncAudio();});
 $('fullscreen').onclick=async()=>{
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}
 };
 function receive(data){
   skew=data.serverNow-Date.now();tracks=data.tracks;
   const previous=state;state=data.state;
   if(!previous||previous.quality!==state.quality){scene.setQuality(state.quality);window.orbQuality=state.quality;}
   if(!previous||previous.effects!==state.effects)scene.setEnabled(state.effects);
   if(eventId!==null&&eventId!==state.event)scene.finale();
   eventId=state.event;
   if(!previous||previous.track!==state.track||previous.playing!==state.playing||previous.volume!==state.volume)syncAudio();
   clock();
 }
 const events=new EventSource('/api/events');
 events.onmessage=e=>{try{receive(JSON.parse(e.data));}catch{}};
 setInterval(clock,250);
 setInterval(()=>{if(unlocked&&state?.playing)syncAudio();},10000);
 clock();
})();
