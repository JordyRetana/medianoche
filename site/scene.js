(() => {
  const canvas = document.querySelector('#scene');
  const ctx = canvas.getContext('2d', {alpha:false});
  const backdrop = document.createElement('canvas');
  const bg = backdrop.getContext('2d');
  let w=0,h=0,scale=1, quality='auto', reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let particles=[], rockets=[], last=0, next=0, frame=0, slow=0, autoLow=false, enabled=true;
  const palettes=[
    ['#ffce78','#ff9c50','#fff1bc'], ['#ff697d','#ffb57b','#ffe5a3'],
    ['#66e3ce','#71bcff','#d6ffe1'], ['#b898ff','#ff96b7','#ffe5b7']
  ];
  function rand(seed){let n=seed;return ()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
  function resize(){
    w=innerWidth;h=innerHeight;
    const low=quality==='low'||(quality==='auto'&&autoLow);
    scale=Math.min(devicePixelRatio||1,low?1:1.6);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    ctx.setTransform(scale,0,0,scale,0,0);bg.setTransform(scale,0,0,scale,0,0);
    landscape();
  }
  function landscape(){
    const r=rand(87);
    const sky=bg.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#070e20');sky.addColorStop(.43,'#17213b');
    sky.addColorStop(.69,'#60404a');sky.addColorStop(.81,'#bd7250');sky.addColorStop(1,'#111b2d');
    bg.fillStyle=sky;bg.fillRect(0,0,w,h);
    for(let i=0;i<Math.min(230,w*h/4200);i++){
      bg.globalAlpha=.25+r()*.55;bg.fillStyle='#fff0cf';
      const s=.5+r()*1.4;bg.fillRect(r()*w,r()*h*.67,s,s);
    }
    bg.globalAlpha=1;
    function ridge(base,amp,color,phase){
      bg.beginPath();bg.moveTo(0,h);
      for(let x=0;x<=w+12;x+=8){
        const y=h*base-h*amp*(.5+.26*Math.sin(x/w*12+phase)+.14*Math.sin(x/w*27+phase)+.1*Math.sin(x/w*57));
        bg.lineTo(x,y);
      }
      bg.lineTo(w,h);bg.closePath();bg.fillStyle=color;bg.fill();
    }
    ridge(.78,.15,'#554052',1);ridge(.83,.14,'#34344a',3);ridge(.88,.13,'#20283d',5);
    // A layered, illuminated city along the valley.
    for(let layer=0;layer<3;layer++){
      let x=-10;const base=h*(.90+layer*.055);
      while(x<w){
        const bw=9+r()*(20+layer*12), bh=(12+r()*(28+layer*15))*Math.min(1.4,h/720);
        const y=base-bh;
        bg.fillStyle=['#303247','#222b3d','#131e30'][layer];bg.fillRect(x,y,bw,bh+8);
        bg.fillStyle=['#424052','#30374a','#202b3d'][layer];bg.fillRect(x,y,Math.max(2,bw*.17),bh);
        if(r()>.7){bg.fillStyle='#263044';bg.fillRect(x+bw*.4,y-5,bw*.35,5);}
        for(let yy=y+5;yy<base-3;yy+=7)for(let xx=x+5;xx<x+bw-3;xx+=6){
          if(r()>.52){bg.globalAlpha=.45+r()*.5;bg.fillStyle=r()>.3?'#ffd18a':'#a1cddd';bg.fillRect(xx,yy,2,3);}
        }
        bg.globalAlpha=1;x+=bw+2+r()*5;
      }
    }
    bg.fillStyle='#0c1525';bg.fillRect(0,h*.995,w,h*.01);
  }
  function burst(x,y,z=0){
    if(!enabled)return;
    const low=quality==='low'||(quality==='auto'&&autoLow)||reduced;
    const count=low?40:100;
    const colors=palettes[Math.floor(Math.random()*palettes.length)];
    const speed=75+Math.random()*75;
    for(let i=0;i<count;i++){
      const theta=Math.random()*Math.PI*2, u=Math.random()*2-1, ring=Math.sqrt(1-u*u);
      const v=speed*(.65+Math.random()*.35);
      particles.push({x:0,y:0,z:0,ox:x,oy:y,depth:z,vx:Math.cos(theta)*ring*v,vy:Math.sin(theta)*ring*v,vz:u*v,age:0,life:1.3+Math.random()*1.2,color:colors[Math.floor(Math.random()*colors.length)]});
    }
    if(particles.length>1800)particles.splice(0,particles.length-1800);
  }
  function launch(x=Math.random()*w,y=h*(.12+Math.random()*.35)){
    if(reduced){burst(x,y);return;}
    rockets.push({x,y,startX:x+(Math.random()-.5)*60,startY:h*.91,age:0});
  }

  // Project a pair of spherical fireworks into the scene. Their trails are
  // sampled along the same 3D paths so the bursts retain depth as they expand.
  const crowns=[0,1,2].map((n)=>{
    const r=rand(240+n*73);
    return Array.from({length:160},()=>{
      const a=r()*Math.PI*2,u=r()*2-1,q=Math.sqrt(1-u*u);
      return {x:Math.cos(a)*q,y:Math.sin(a)*q,z:u,velocity:.72+r()*.28,shine:r()};
    });
  });
  function crown(t,n,cx,cy,radius,colors){
    const low=quality==='low'||(quality==='auto'&&autoLow);
    const phase=reduced?.48:((t/1000+n*1.9)%6.8)/6.8;
    const p=Math.min(1,phase*1.75);
    const fade=phase<.52?1:Math.max(0,(1-phase)/.48);
    const spread=radius*(1-Math.pow(1-p,2.1));
    const points=crowns[n];
    for(let i=0;i<points.length;i+=(low||reduced?3:1)){
      const v=points[i],z=1/(1-v.z*.34),len=spread*v.velocity*z;
      const x=cx+v.x*len,y=cy+v.y*len+radius*p*p*.17;
      const trail=.17+.13*v.shine;
      const px=cx+v.x*len*(1-trail),py=cy+v.y*len*(1-trail)+radius*p*p*.09;
      ctx.globalAlpha=fade*(.32+.55*v.shine);
      ctx.strokeStyle=colors[i%colors.length];ctx.lineWidth=low?1.25:1.65;
      ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
      if(v.shine>.66&&!low){ctx.fillStyle='#fff1c5';ctx.fillRect(x-1,y-1,2.3,2.3);}
    }
    ctx.globalAlpha=1;
  }
  const snow=Array.from({length:80},(_,i)=>({
    x:(i*0.61803398875%1),y:(i*.41421356237%1),s:.6+(i%5)*.35,phase:i*1.72
  }));
  function render(t){
    requestAnimationFrame(render);
    if(!last){last=t;return;}
    const elapsed=t-last;
    const low=quality==='low'||(quality==='auto'&&autoLow);
    if(elapsed<(low?48:30))return;
    last=t;const dt=Math.min(elapsed/1000,.075);
    if(quality==='auto'&&!low&&elapsed>70){if(++slow>12){autoLow=true;resize();}}else slow=Math.max(0,slow-1);
    ctx.drawImage(backdrop,0,0,w,h);
    if(enabled){
      const size=Math.min(w*.20,h*.27);
      if(w>760){
        crown(t,0,w*.68,h*.13,size*.48,['#ffd18a','#ff9b55','#fff0b3']);
        crown(t,1,w*.98,h*.32,size*.70,['#ff8091','#ffb66f','#ffe4a5']);
      }else{
        crown(t,0,w*.10,h*.18,size*.72,['#ffd18a','#ff9b55','#fff0b3']);
        crown(t,1,w*.91,h*.23,size*.76,['#ff8091','#ffb66f','#ffe4a5']);
      }
    }
    if(enabled&&!reduced&&t>next){launch(w*(w>760?.58+Math.random()*.4:.08+Math.random()*.84),h*(.05+Math.random()*.25));next=t+(low?2200:1250)+Math.random()*1400;}
    for(let i=rockets.length-1;i>=0;i--){
      const a=rockets[i];a.age+=dt;const p=Math.min(1,a.age/.9);
      const x=a.startX+(a.x-a.startX)*p,y=a.startY+(a.y-a.startY)*p;
      ctx.strokeStyle='#ffcf83';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y+15);ctx.lineTo(x,y);ctx.stroke();
      if(p===1){burst(a.x,a.y);rockets.splice(i,1);}
    }
    ctx.lineCap='round';
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.age+=dt;if(p.age>=p.life){particles.splice(i,1);continue;}
      const a=p.age, f=1-Math.exp(-a*1.15), k=f/1.15;
      const project=(time)=>{
        const depth=1/(1+(p.depth+p.vz*time)/520);
        return [p.ox+p.vx*time*depth,p.oy+(p.vy*time+25*time*time)*depth];
      };
      const [x,y]=project(k),[px,py]=project(Math.max(0,k-.075));
      ctx.globalAlpha=Math.max(.04,1-a/p.life);ctx.strokeStyle=p.color;ctx.lineWidth=low?1.6:2;
      ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
      if(!low&&a<.6){ctx.fillStyle='#fff1c5';ctx.fillRect(x-1,y-1,2,2);}
    }
    ctx.globalAlpha=1;
    // Sparse snow in front of the valley.
    for(let i=0;i<(low?24:65);i++){
      const f=snow[i],time=reduced?0:t*.001;
      const x=((f.x*w+Math.sin(time*.6+f.phase)*18+time*5)%w+w)%w;
      const y=(f.y*h+time*(8+f.s*7))%h;
      ctx.globalAlpha=.18+f.s*.10;ctx.fillStyle='#fff0d7';
      ctx.beginPath();ctx.arc(x,y,f.s,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  window.celebrationScene={
    launch:(x,y)=>launch(x,y),
    finale:()=>{for(let i=0;i<(reduced?3:9);i++)setTimeout(()=>launch(w*(.08+Math.random()*.84),h*(.08+Math.random()*.4)),i*260);},
    setQuality:(q)=>{quality=q;resize();},
    setEnabled:(v)=>{enabled=v;if(!v){particles=[];rockets=[];}}
  };
  canvas.addEventListener('pointerdown',e=>launch(e.clientX,e.clientY));
  addEventListener('resize',resize);resize();requestAnimationFrame(render);
})();
