import {layerCue,storyDuration,storyTurns,storyGoals} from "./story.js";
export const rate=44100;
function synthesize(duration,turns,clears){
  const pcm=new Float32Array(rate*duration);
  const wave=x=>Math.sin(2*Math.PI*x);
  let seed=9;
  const noise=()=>((seed=seed*16807%2147483647)/1073741824-1);
  function note(at,len,gain,fn){
    for(let i=0,k=Math.round(at*rate);i<len*rate && k+i<pcm.length;i++){
      const t=i/rate;
      pcm[k+i]+=gain*fn(t)*Math.min(1,t*800)*Math.exp(-5*t/len);
    }
  }
  const pluck=(at,f,g)=>note(at,.85,g,t=>wave(f*t+.09*wave(f*2*t)*Math.exp(-18*t))+.2*wave(f*3*t));
  for(let i=0;i<duration*2;i++){
    const t=i/2,f=[130.81,110,87.31,98,130.81,87.31,130.81][(i>>2)%7];
    // Leave room for the prediction, the underside reveal and the last turn.
    if(t===8.5 || t===26 || t===120.5)continue;
    note(t,.42,.38,x=>wave(51*x+2.9*(1-Math.exp(-35*x))));
    note(t+.04,.65,.21,x=>wave(f*x)+.34*wave(2*f*x));
    note(t+.25,.08,.075,noise);
    if(i%2)note(t,.17,.12,noise);
    if((t<7.5 && i!==10) || (t>=9 && t<11))pluck(t+.25,f*[4,6,8,6][i%4],.103);
  }
  for(const turn of turns){
    const {end}=turn;
    // A short, hollow tap separates the setup turns from the four-note pattern.
    if(layerCue(turn,end)){
      note(end,.13,.22,t=>wave(330*t+2*(1-Math.exp(-65*t))));
    }
    note(end-.043,.06,.14,noise);
    note(end,.079,.35,t=>noise()*.5+wave(780*t)+.4*wave(1670*t));
  }
  for(const {end,hand} of turns)if(hand)pluck(end,[392,494,587,784][hand.beat],.16);
  for(const goal of clears) [523.25,659.25,784,1046.5].forEach((f,i)=>{
    pluck(goal+i*.089,f,.23);
    pluck(goal+i*.089+.18,f,.055);
  });
  // Let the last existing chime ring through the full-cube reveal.
  note(clears.at(-1)+.267,2.4,.13,t=>wave(523.25*t)+.5*wave(1046.5*t));
  return pcm.map((v,i)=>Math.tanh(v*1.45)*Math.min(1,(pcm.length-i)/22050));
}
export function storyMusic(){
  return synthesize(storyDuration,storyTurns,storyGoals);
}

// Mix once on the same sample clock as the landing cues, including after seeks.
export function mixEnding(track,voice){
  const start=106*rate;
  for(let i=0;i<voice.length;i++){
    const fade=Math.min(1,i/(rate*.4),(voice.length-1-i)/(rate*.25));
    const mixed=track[start+i]*(1-.69*fade)+1.18*voice[i];
    track[start+i]=Math.max(-1,Math.min(1,mixed));
  }
}
