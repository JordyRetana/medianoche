(() => {
 const canvas=document.getElementById('orb'),ctx=canvas.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,TAU=Math.PI*2;
 const sheets=Array.from({length:4},(_,i)=>{const image=new Image();image.src='./tree-'+i+'.webp';return image;});
 let W=0,H=0,ratio=1,last=0,spin=0,drag=0,active=false,px=0,autoLow=true,fast=0,prev=0;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function resize(){
   const r=canvas.getBoundingClientRect();W=r.width;H=r.height;ratio=Math.min(devicePixelRatio||1,1.5);
   canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
 }
 new ResizeObserver(resize).observe(canvas);
 canvas.onpointerdown=e=>{active=true;px=e.clientX;canvas.setPointerCapture(e.pointerId);};
 canvas.onpointermove=e=>{if(active){drag+=(e.clientX-px)*.012;px=e.clientX;}};
 canvas.onpointerup=canvas.onpointercancel=()=>{active=false;};
 function draw(t){
   requestAnimationFrame(draw);
   if(prev&&t-prev<23){if(++fast>90)autoLow=false;}else{fast=0;if(prev&&t-prev>55)autoLow=true;}
   prev=t;
   const low=window.orbQuality==='low'||window.orbQuality!=='high'&&(autoLow||navigator.hardwareConcurrency<=4);
   if(t-last<(low?48:33))return;
   const dt=Math.min(60,t-last);last=t;if(!reduced&&!active)spin+=dt*.00016;
   if(!W||!H)return;
   ctx.clearRect(0,0,W,H);
   if(low){
     const angle=Math.max(-1.25,Math.min(1.25,(reduced?0:Math.sin(t*.00085)*1.25)+drag));
     const frame=Math.round((angle+1.25)/2.5*63),sheet=sheets[Math.floor(frame/16)],cell=frame%16;
     if(sheet.complete&&sheet.naturalWidth){ctx.drawImage(sheet,(cell%4)*400,Math.floor(cell/4)*400,400,400,0,0,W,H);return;}
   }
   const S=Math.min(W,H)*.48,cx=W/2,cy=H*.50,ang=spin+drag,co=Math.cos(ang),si=Math.sin(ang);
   const tilt=.15,ct=Math.cos(tilt),st=Math.sin(tilt);
   const transform=p=>{const x=p[0]*co+p[2]*si,z=-p[0]*si+p[2]*co;return [x,p[1]*ct-z*st,p[1]*st+z*ct];};
   const untransform=p=>{const y=p[1]*ct+p[2]*st,z=-p[1]*st+p[2]*ct;return [p[0]*co-z*si,y,p[0]*si+z*co];};
   const project=p=>{const k=4.6/(4.6-p[2]);return [cx+p[0]*S*k,cy-p[1]*S*k];};
   const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,S*1.2);
   glow.addColorStop(0,'rgba(255,186,92,.16)');glow.addColorStop(.6,'rgba(218,131,58,.07)');glow.addColorStop(1,'rgba(218,131,58,0)');
   ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
   ctx.save();ctx.translate(cx,cy+S*.89);ctx.scale(1,.18);
   const shadow=ctx.createRadialGradient(0,0,0,0,0,S*.7);
   shadow.addColorStop(0,'rgba(0,0,0,.65)');shadow.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=shadow;ctx.fillRect(-S,-S,2*S,2*S);ctx.restore();
   const items=[];
   function poly(raw,kind){
     const p=raw.map(transform),a=p[0],b=p[1],c=p[2];
     const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
     const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
     const len=Math.hypot(...n)||1;
     const light=clamp((n[0]*-.4+n[1]*.7+n[2]*.57)/len*.5+.5,0,1);
     const spec=Math.pow(clamp((n[0]*-.25+n[1]*.35+n[2]*.9)/len,0,1),15);
     const base=kind==='gold'?[96,53,23]:kind==='mint'?[18,67,45]:[9,48,35];
     const lit=kind==='gold'?[155,135,89]:kind==='mint'?[61,123,72]:[48,112,67];
     const rgb=base.map((v,i)=>Math.round(clamp(v+lit[i]*light+spec*(kind==='gold'?70:25),0,255)));
     items.push({z:p.reduce((s,q)=>s+q[2],0)/p.length,xy:p.map(project),color:'rgb('+rgb.join(',')+')'});
   }
   function point(r,y,a){return [r*Math.cos(a),y,r*Math.sin(a)];}
   function bead(raw,r,color,lit){
     const p=transform(raw),xy=project(p);
     items.push({z:p[2],xy,r:S*r*4.6/(4.6-p[2]),bead:color,lit});
   }
   const N=low?24:40;
   // Turned brass base.
   for(let i=0;i<N;i++){
     const a=i*TAU/N,b=(i+1)*TAU/N;
     poly([point(.41,-.86,a),point(.41,-.86,b),point(.42,-.78,b),point(.42,-.78,a)],'gold');
     poly([point(.42,-.78,a),point(.42,-.78,b),point(.30,-.72,b),point(.30,-.72,a)],'gold');
   }
   // Five overlapping, serrated boughs.
   for(let k=0;k<5;k++){
     const y=-.72+k*.255,r=.65-k*.104,top=y+.49-k*.018;
     for(let i=0;i<N;i++){
       const a=i*TAU/N+k*.31,b=(i+1)*TAU/N+k*.31;
       const ra=r*(i%2?.90:1),rb=r*((i+1)%2?.90:1);
       const ya=y+(i%2?.025:-.022),yb=y+((i+1)%2?.025:-.022);
       const A=point(ra,ya,a),B=point(rb,yb,b),C=point(r*.46,y+.24,b),D=point(r*.46,y+.24,a);
       poly([A,B,C],'green');poly([A,C,D],'green');
       poly([D,C,[0,top,0]],'green');
     }
     // Layered branch tips catch the light along the edge of each bough.
     const branches=low?20:40;
     for(let i=0;i<branches;i++){
       const a=i*TAU/branches+k*.4;
       const tip=point(r*(1.01+.025*Math.sin(i*2.7)),y-.023,a),left=point(r*.92,y+.035,a-.045),right=point(r*.92,y+.035,a+.045),ridge=point(r*.89,y+.065,a);
       poly([tip,left,ridge],'mint');poly([tip,ridge,right],'green');
     }
     for(let i=0;i<8;i++){
       const a=i*TAU/8+k*.77+.08*Math.sin(i*3.4+k);
       bead(point(r*.94,y+.035,a),.035+(i%3)*.003-k*.002,i%3===0?'#ca4053':'#edb85d','#fff3c7');
     }
   }
   // A winding gold garland and warm lights.
   const steps=low?100:160;
   for(let i=0;i<steps;i++){
     const f=i/steps,g=(i+1)/steps,a=f*TAU*3.5+.4,b=g*TAU*3.5+.4;
     const r=.56*(1-f*.79),r1=.56*(1-g*.79),y=-.65+f*1.24,y1=-.65+g*1.24;
     poly([point(r,y,a),point(r1,y1,b),point(r1,y1+.018,b),point(r,y+.018,a)],'gold');
     if(i%4===0)bead(point(r,y-.015,a),.013,'#ffd578','#fff8dc');
   }
   // Faceted five-point star, with a raised centre.
   const star=[];
   for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.054:.125;star.push([Math.cos(a)*r,.78+Math.sin(a)*r,0]);}
   for(let i=0;i<10;i++){
     const a=star[i],b=star[(i+1)%10];
     poly([a,b,[0,.78,.046]].map(untransform),'gold');poly([b,a,[0,.78,-.038]].map(untransform),'gold');
   }
   items.sort((a,b)=>a.z-b.z);
   for(const o of items){
     if(o.bead){
       const [x,y]=o.xy,r=o.r;
       if(o.bead==='#ffd578'){
         const halo=ctx.createRadialGradient(x,y,0,x,y,r*3.5);halo.addColorStop(0,'rgba(255,216,137,.48)');halo.addColorStop(1,'rgba(255,182,75,0)');ctx.fillStyle=halo;ctx.fillRect(x-r*3.5,y-r*3.5,r*7,r*7);
       }
       const g=ctx.createRadialGradient(x-r*.35,y-r*.45,0,x,y,r);
       g.addColorStop(0,o.lit);g.addColorStop(.38,o.bead);g.addColorStop(1,'#513020');
       ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();continue;
     }
     ctx.beginPath();ctx.moveTo(...o.xy[0]);for(let i=1;i<o.xy.length;i++)ctx.lineTo(...o.xy[i]);ctx.closePath();
     ctx.fillStyle=o.color;ctx.fill();ctx.strokeStyle=o.color;ctx.lineWidth=.65;ctx.stroke();
   }
 }
 resize();requestAnimationFrame(draw);
})();
