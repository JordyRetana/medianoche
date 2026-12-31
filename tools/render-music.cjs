const fs=require('node:fs');
const {Midi}=require('@tonejs/midi');
const path=require('node:path');
const root=path.join(__dirname,'..');
const midi=new Midi(fs.readFileSync(path.join(root,'score','horetzky31.mid')));
const rate=44100, length=Math.ceil((midi.duration+2)*rate);
const left=new Float32Array(length),right=new Float32Array(length);
for(const track of midi.tracks)for(const n of track.notes){
 const start=Math.round(n.time*rate),dur=Math.round(n.duration*rate);
 const freq=440*Math.pow(2,(n.midi-69)/12), pan=.35+.3*(n.midi-45)/35;
 const count=Math.min(length-start,dur+Math.round(.55*rate));
 const amp=.20*(n.velocity||.7);
 for(let i=0;i<count;i++){
   const t=i/rate, release=i>dur?Math.exp(-(i-dur)/(.12*rate)):1;
   const env=(1-Math.exp(-t*900))*Math.exp(-t*(2.0+freq/600))*release;
   let v=0;
   for(let h=1;h<=7;h++){
     const partial=Math.pow(h,-1.65)*Math.exp(-t*h*.85);
     v+=partial*Math.sin(2*Math.PI*freq*h*(1+h*h*.000035)*t);
   }
   const sample=v*env*amp;
   left[start+i]+=sample*(1-pan*.45);right[start+i]+=sample*(.65+pan*.45);
 }
}
// Short room reflections, added from the dry signal.
const dryL=left.slice(),dryR=right.slice();
for(const [delay,gain] of [[.029,.12],[.047,.09],[.079,.07],[.113,.045],[.173,.025]]){
 const d=Math.round(delay*rate);
 for(let i=d;i<length;i++){left[i]+=dryR[i-d]*gain;right[i]+=dryL[i-d]*gain;}
}
let peak=0;for(let i=0;i<length;i++)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
const gain=.88/peak, out=Buffer.alloc(44+length*4);
out.write('RIFF');out.writeUInt32LE(36+length*4,4);out.write('WAVE',8);out.write('fmt ',12);
out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(2,22);out.writeUInt32LE(rate,24);
out.writeUInt32LE(rate*4,28);out.writeUInt16LE(4,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(length*4,40);
for(let i=0;i<length;i++){out.writeInt16LE(Math.round(left[i]*gain*32767),44+i*4);out.writeInt16LE(Math.round(right[i]*gain*32767),46+i*4);}
fs.writeFileSync(path.join(root,'auld-lang-syne.wav'),out);
