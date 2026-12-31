(() => {
 const canvas=document.getElementById('orb'),ctx=canvas.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const TAU=Math.PI*2;
 let size=0,ratio=1,last=0,drag=0,spin=0,active=false,prevX=0,autoLow=true,slowFrames=0,fastFrames=0,previousFrame=0;
 function rotate(p,a,b,c){
   let [x,y,z]=p,co=Math.cos(a),si=Math.sin(a);
   [y,z]=[y*co-z*si,y*si+z*co];
   co=Math.cos(b);si=Math.sin(b);[x,z]=[x*co+z*si,-x*si+z*co];
   co=Math.cos(c);si=Math.sin(c);[x,y]=[x*co-y*si,x*si+y*co];
   return [x,y,z];
 }
 const sphere=(u,v,r)=>[r*Math.cos(v)*Math.cos(u),r*Math.sin(v),r*Math.cos(v)*Math.sin(u)];
 function resize(){
   const r=canvas.getBoundingClientRect();size=Math.min(r.width,r.height);
   ratio=Math.min(devicePixelRatio||1,1.5);
   canvas.width=Math.round(r.width*ratio);canvas.height=Math.round(r.height*ratio);
   ctx.setTransform(ratio,0,0,ratio,0,0);
 }
 new ResizeObserver(resize).observe(canvas);
 canvas.addEventListener('pointerdown',e=>{active=true;prevX=e.clientX;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(active){drag+=(e.clientX-prevX)*.012;prevX=e.clientX;}});
 canvas.addEventListener('pointerup',()=>active=false);
 canvas.addEventListener('pointercancel',()=>active=false);
 function draw(t){
   requestAnimationFrame(draw);
   const started=performance.now();
   const low=window.orbQuality==='low'||window.orbQuality==='auto'&&(autoLow||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4));
   if(previousFrame&&window.orbQuality==='auto'){
     const interval=t-previousFrame;
     if(interval<23){if(++fastFrames>90)autoLow=false;}else{fastFrames=0;if(interval>55)autoLow=true;}
   }
   previousFrame=t;
   if(t-last<(low?42:40))return;
   const dt=Math.min(60,t-last);last=t;
   if(!reduced&&!active)spin+=dt*.00012;
   const rect=canvas.getBoundingClientRect(),W=rect.width,H=rect.height;
   if(!size)return;
   ctx.clearRect(0,0,W,H);
   const cx=W/2,cy=H*.48,S=size*.46;
   const halo=ctx.createRadialGradient(cx,cy,0,cx,cy,S*1.35);
   halo.addColorStop(0,'rgba(244,169,78,.18)');halo.addColorStop(.55,'rgba(219,137,65,.10)');halo.addColorStop(1,'rgba(219,137,65,0)');
   ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
   ctx.save();ctx.translate(cx,H*.88);ctx.scale(1,.18);
   const shadow=ctx.createRadialGradient(0,0,0,0,0,S*.94);
   shadow.addColorStop(0,'rgba(0,0,0,.65)');shadow.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=shadow;ctx.fillRect(-S,-S,S*2,S*2);ctx.restore();
   if(low){
     const R=S*.58*4.8/Math.sqrt(4.8*4.8-.58*.58),turn=spin+drag;
     const project=p=>{const f=4.8/(4.8-p[2]);return [cx+p[0]*S*f,cy-p[1]*S*f];};
     const rings=[
       {r:.83,a:.92,b:.15+Math.sin(turn*.5)*.07,c:-.36,width:.075},
       {r:.96,a:.92,b:.15+Math.sin(turn*.5)*.07,c:-.36,width:.018},
       {r:.72,a:-.55,b:.43,c:.55,width:.022}
     ];
     const parts=rings.map(r=>{
       const pts=[];
       for(let i=0;i<=80;i++){
         const u=i*TAU/80,p=rotate([r.r*Math.cos(u),r.r*Math.sin(u),0],r.a,r.b,r.c);
         pts.push({p,xy:project(p)});
       }
       return {r,pts};
     });
     function ringPass(front){
       for(const {r,pts} of parts){
         ctx.beginPath();
         for(let i=1;i<pts.length;i++){
           const a=pts[i-1],b=pts[i],x=(a.xy[0]+b.xy[0])/2,y=(a.xy[1]+b.xy[1])/2;
           const near=(a.p[2]+b.p[2])/2>.12||Math.hypot(x-cx,y-cy)>R*1.02;
           if(near!==front)continue;
           ctx.moveTo(...a.xy);ctx.lineTo(...b.xy);
         }
         const metal=ctx.createLinearGradient(cx-S,cy-S,cx+S,cy+S);
         metal.addColorStop(0,'#fff0bb');metal.addColorStop(.21,'#d69b51');metal.addColorStop(.4,'#75441f');
         metal.addColorStop(.58,'#eab971');metal.addColorStop(.76,'#fff0ae');metal.addColorStop(1,'#805126');
         ctx.lineCap='butt';ctx.strokeStyle='#57361d';ctx.lineWidth=S*r.width+1.5;ctx.stroke();
         ctx.strokeStyle=metal;ctx.lineWidth=S*r.width;ctx.stroke();
         ctx.strokeStyle='rgba(255,223,159,.5)';ctx.lineWidth=Math.max(.7,S*r.width*.10);ctx.stroke();
       }
     }
     ringPass(false);
     ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.clip();
     const g=ctx.createRadialGradient(cx-R*.45,cy-R*.58,R*.04,cx+R*.3,cy+R*.28,R*1.55);
     g.addColorStop(0,'#87a6af');g.addColorStop(.14,'#4b728a');g.addColorStop(.38,'#254966');g.addColorStop(.68,'#122941');g.addColorStop(1,'#080f23');
     ctx.fillStyle=g;ctx.fillRect(cx-R,cy-R,2*R,2*R);
     const basis=[[1,0,0],[0,1,0],[0,0,1]].map(p=>rotate(p,.18,turn,.08));
     const rot=p=>[0,1,2].map(i=>p[0]*basis[0][i]+p[1]*basis[1][i]+p[2]*basis[2][i]);
     function grid(points){
       ctx.beginPath();let drawing=false;
       for(const p0 of points){
         const p=rot(p0);if(p[2]<.07){drawing=false;continue;}
         const xy=project(p);if(drawing)ctx.lineTo(...xy);else{ctx.moveTo(...xy);drawing=true;}
       }
       ctx.strokeStyle='rgba(231,188,123,.32)';ctx.lineWidth=.8;ctx.stroke();
     }
     for(let j=1;j<9;j++){
       const v=-Math.PI/2+j*Math.PI/9,pts=[];
       for(let i=0;i<=32;i++)pts.push(sphere(i*TAU/32,v,.581));grid(pts);
     }
     for(let j=0;j<16;j++){
       const pts=[];for(let i=0;i<=20;i++)pts.push(sphere(j*TAU/16,-Math.PI/2+i*Math.PI/20,.581));grid(pts);
     }
     ctx.restore();ringPass(true);
     return;
   }
   const faces=[], project=p=>{const f=4.8/(4.8-p[2]);return [cx+p[0]*S*f,cy-p[1]*S*f];};
   const light=[-.43,.68,.59];
   function face(points,kind,engrave=false){
     const a=points[0],b=points[1],c=points[2];
     const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
     let normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
     const len=Math.hypot(...normal)||1;normal=normal.map(n=>n/len);
     const z=points.reduce((s,p)=>s+p[2],0)/points.length;
     const diffuse=Math.max(0,normal.reduce((s,n,i)=>s+n*light[i],0));
     const spec=Math.pow(Math.max(0,normal[0]*-.25+normal[1]*.38+normal[2]*.89),24);
     const rim=Math.pow(1-Math.abs(normal[2]),3);
     let rgb;
     if(kind==='sphere'){
       rgb=[13+diffuse*27+spec*100+rim*12,28+diffuse*48+spec*103+rim*18,48+diffuse*67+spec*96+rim*27];
     }else{
       rgb=[67+diffuse*155+spec*95+rim*30,39+diffuse*113+spec*120+rim*24,20+diffuse*57+spec*130+rim*12];
     }
     faces.push({z,points:points.map(project),color:kind==='mark'?'#f4ce91':'rgb('+rgb.map(n=>Math.min(255,Math.round(n))).join(',')+')',engrave,kind});
   }
   const turn=spin+drag;

   const sphereRot=p=>rotate(p,.18,turn,.08);
   const rings=[
     {r:.83,th:.044,a:.92,b:.15,c:-.36},
     {r:.96,th:.018,a:.92,b:.15,c:-.36},
     {r:.72,th:.014,a:-.55,b:.43,c:.55}
   ];
   for(const ring of rings){
     const count=low?64:112, cross=low?4:8;
     const pt=(u,v)=>rotate([(ring.r+ring.th*Math.cos(v))*Math.cos(u),(ring.r+ring.th*Math.cos(v))*Math.sin(u),ring.th*.72*Math.sin(v)],ring.a,ring.b+Math.sin(turn*.5)*.07,ring.c);
     for(let i=0;i<count;i++)for(let j=0;j<cross;j++){
       const u=i*TAU/count,u1=(i+1)*TAU/count,v=j*TAU/cross,v1=(j+1)*TAU/cross;
       face([pt(u,v),pt(u1,v),pt(u1,v1),pt(u,v1)],'gold');
     }
   }


   // Engraved divisions on the broad equatorial band.
   for(let i=0;i<120;i++){
     const u=i*TAU/120, width=i%5===0?.006:.0028, inner=i%5===0?.802:.818;
     const mark=(angle,r)=>rotate([r*Math.cos(angle),r*Math.sin(angle),.033],.92,.15+Math.sin(turn*.5)*.07,-.36);
     face([mark(u-width,inner),mark(u+width,inner),mark(u+width,.849),mark(u-width,.849)],'mark');
   }
   faces.sort((a,b)=>a.z-b.z);
   function paint(f){
     ctx.beginPath();ctx.moveTo(...f.points[0]);for(let i=1;i<f.points.length;i++)ctx.lineTo(...f.points[i]);ctx.closePath();
     ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.lineWidth=.55;ctx.stroke();
   }
   const R=S*.58*4.8/Math.sqrt(4.8*4.8-.58*.58);
   const front=[],back=[];
   for(const f of faces){
     const mid=f.points.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]);
     const d=Math.hypot(mid[0]-cx,mid[1]-cy)/R;
     // The near side of a ring passes in front of the globe.
     if(f.z>.12||d>=1.02)front.push(f);else back.push(f);
   }
   back.forEach(paint);
   ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.clip();
   const globe=ctx.createRadialGradient(cx-R*.45,cy-R*.58,R*.04,cx+R*.3,cy+R*.28,R*1.55);
   globe.addColorStop(0,'#87a6af');globe.addColorStop(.14,'#4b728a');
   globe.addColorStop(.38,'#254966');globe.addColorStop(.68,'#122941');globe.addColorStop(1,'#080f23');
   ctx.fillStyle=globe;ctx.fillRect(cx-R,cy-R,R*2,R*2);
   const rim=ctx.createRadialGradient(cx,cy,R*.73,cx,cy,R);
   rim.addColorStop(0,'rgba(232,174,102,0)');rim.addColorStop(.88,'rgba(232,174,102,.04)');rim.addColorStop(1,'rgba(246,199,132,.55)');
   ctx.fillStyle=rim;ctx.fillRect(cx-R,cy-R,R*2,R*2);
   function engraved(points,alpha){
     ctx.beginPath();let drawing=false;
     for(const p of points){
       if(p[2]<.07){drawing=false;continue;}
       const [x,y]=project(p);if(drawing)ctx.lineTo(x,y);else{ctx.moveTo(x,y);drawing=true;}
     }
     ctx.strokeStyle='rgba(231,188,123,'+alpha+')';ctx.lineWidth=low?.65:.85;ctx.stroke();
   }

   for(let j=1;j<12;j++){
     const v=-Math.PI/2+j*Math.PI/12,pts=[];
     for(let i=0;i<=96;i++)pts.push(sphereRot(sphere(i*TAU/96,v,.581)));
     engraved(pts,j%3===0?.52:.22);
   }
   for(let j=0;j<24;j++){
     const u=j*TAU/24,pts=[];
     for(let i=0;i<=48;i++)pts.push(sphereRot(sphere(u,-Math.PI/2+i*Math.PI/48,.581)));
     engraved(pts,j%3===0?.52:.22);
   }
   ctx.restore();
   front.forEach(paint);
   if(window.orbQuality==='auto'&&!low){
     if(performance.now()-started>24){if(++slowFrames>8)autoLow=true;}else slowFrames=Math.max(0,slowFrames-1);
   }
   // Two orbiting points provide a clear sense of depth and rotation.
   for(let i=0;i<2;i++){
     const a=turn*1.8+i*Math.PI, p=rotate([.84*Math.cos(a),.84*Math.sin(a),0],.92,.15,-.36);
     if(p[2]<0)continue;
     const [x,y]=project(p),r=Math.max(2,S*.019);
     const g=ctx.createRadialGradient(x-r*.3,y-r*.4,0,x,y,r);
     g.addColorStop(0,'#fff7d3');g.addColorStop(.5,'#eab76c');g.addColorStop(1,'#65401e');
     ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
   }
 }
 resize();requestAnimationFrame(draw);
})();
