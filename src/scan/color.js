import {colors} from "./board.js";

// Use each center as a local reference. Hue is circular and unreliable near gray.
const defaults=[[26,166,78],[210,22,42],[28,72,212],[253,110,13],[236,236,236],[248,227,20]];
function hsv(rgb){
  const [r,g,b]=rgb,hi=Math.max(...rgb),d=hi-Math.min(...rgb);
  const h=!d?0:hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d;
  return [(h*60+360)%360,d/(hi||1)];
}
export function classify(rgb,centers=[]){
  const [h,s]=hsv(rgb);
  const scores=colors.map((color,i)=>{
    const [hue,sat]=hsv(centers[i]||defaults[i]);
    const diff=Math.abs(h-hue);
    const distance=i===4?Math.max(0,s-sat)*140:
      Math.min(diff,360-diff)+Math.max(0,sat-s)*55;
    return {color,distance};
  }).sort((a,b)=>a.distance-b.distance);
  return {color:scores[0].color,unsure:scores[1].distance-scores[0].distance<9 || scores[0].distance>24 || Math.max(...rgb)<45};
}
export function sample(ctx){
  const cell=ctx.canvas.width/3;
  return Array.from({length:9},(_,i)=>{
    const {data}=ctx.getImageData(cell*(i%3+.38),cell*(Math.floor(i/3)+.38),cell*.24,cell*.24);
    return [0,1,2].map(channel=>{
      const a=[];
      for(let j=channel;j<data.length;j+=4)a.push(data[j]);
      return a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
    });
  });
}
