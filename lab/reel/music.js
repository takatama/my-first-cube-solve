import {storyDuration,storyTurns,storyGoals} from "./story.js";
import {duration,scoreDuration,slotHolds,yellowStart,shots,goals,beats,slotTimes} from "./score.js";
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
    note(t,.42,.38,x=>wave(51*x+2.9*(1-Math.exp(-35*x))));
    note(t+.04,.65,.21,x=>wave(f*x)+.34*wave(2*f*x));
    note(t+.25,.08,.075,noise);
    if(i%2)note(t,.17,.12,noise);
    if(i<22 && i!==10)pluck(t+.25,f*[4,6,8,6][i%4],.103);
  }
  for(const {end} of turns){
    note(end-.043,.06,.14,noise);
    note(end,.079,.35,t=>noise()*.5+wave(780*t)+.4*wave(1670*t));
  }
  for(const {end,hand} of turns)if(hand)pluck(end,[392,494,587,784][hand.beat],.16);
  for(const goal of clears) [523.25,659.25,784,1046.5].forEach((f,i)=>{
    pluck(goal+i*.089,f,.23);
    pluck(goal+i*.089+.18,f,.055);
  });
  return pcm.map((v,i)=>Math.tanh(v*1.45)*Math.min(1,(pcm.length-i)/22050));
}

// Reuse the recorded timing of the two demonstrations and the slot finish.
function scoreTrack(){
  const source=synthesize(yellowStart,[...shots,...beats],[...goals,...slotTimes.slice(1)]);
  const track=new Float32Array(rate*scoreDuration);
  track.set(source);
  let offset=source.length;
  for(const [start,end] of [
    [12.5,14],[14,17],[23,24],[16,19],[41.5,44],
    [0,5],[32,35.5],[27.5,30],[11,14],[42,44],
    [0,4],[32,35.5],[32,35.5],[11,13],[11,13],[41.5,44],
    [0,4],[32,35.5],[32,35.5],[8.5,11],[11,14],[41.5,44]
  ]){
    const clip=source.subarray(start*rate,end*rate);
    track.set(clip,offset);
    const fade=176;
    for(let i=0;i<fade;i++){
      track[offset+i]*=i/fade;
      track[offset-1-i]*=i/fade;
    }
    offset+=clip.length;
  }
  return track;
}

// Leave the landing sound intact, then reuse a quiet section of the existing
// recording during each hold. Resume at exactly the same sample.
export function music(){
  const source=scoreTrack(),track=new Float32Array(rate*duration);
  let cursor=0,offset=0;
  const fade=176;
  for(const {time,length} of slotHolds){
    const cut=Math.round((time+.12)*rate),n=length*rate;
    track.set(source.subarray(cursor,cut),cursor+offset);
    const start=cut+offset;
    track.set(source.subarray(12*rate,12*rate+n),start);
    for(let i=0;i<fade;i++){
      track[start-1-i]*=i/fade;
      track[start+i]*=i/fade;
      track[start+n-1-i]*=i/fade;
      source[cut+i]*=i/fade;
    }
    cursor=cut;
    offset+=n;
  }
  track.set(source.subarray(cursor),cursor+offset);
  return track;
}

// Render the existing instruments directly against the main cut. Reusing
// mixed clips would also replay their old turn clicks and clear chimes.
export function storyMusic(){
  return synthesize(storyDuration,storyTurns,storyGoals);
}
