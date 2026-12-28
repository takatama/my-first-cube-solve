import {drawStory as draw} from "./render.js";
import {endingTiming,voiceTracks} from "./narration.js";
import {storyDuration} from "./story.js";
import {storyMusic,rate,mixEnding} from "./music.js";
const $=s=>document.querySelector(s);
const canvas=$("canvas"),slider=$("input");
const params=new URLSearchParams(location.search);
const trial=params.get("trial");
const timing=endingTiming(trial);
const duration=timing?.duration??storyDuration;
let recordings=[];
canvas.setAttribute("aria-label","デイジーから６面完成までの"+duration+"秒の動画");
let audio,buffer,source,gain,start,id,time=0,muted=false;
function show(t){
  time=t;slider.value=t;
  $("output").textContent=t.toFixed(1)+" / "+duration+"秒";
  draw(canvas,t,trial);
}
function stop(){
  cancelAnimationFrame(id);
  source?.stop();source=null;
  $("#play").textContent="再生";
}
// The context renders ahead of the speakers. Interpolate its reported
// output position to this frame, without getting ahead of rendered audio.
function audibleTime(){
  const stamp=audio.getOutputTimestamp?.();
  if(!stamp?.performanceTime)return audio.currentTime-(audio.outputLatency||0);
  const elapsed=(performance.now()-stamp.performanceTime)/1000;
  return Math.min(audio.currentTime,stamp.contextTime+Math.max(0,elapsed));
}
function frame(){
  const clock=audibleTime();
  show(Math.min(duration,Math.max(time,clock-start)));
  if(time>=duration)stop();
  else id=requestAnimationFrame(frame);
}
function play(){
  if(source)return stop();
  if(!audio){
    audio=new AudioContext();
    gain=audio.createGain();gain.connect(audio.destination);
    buffer=audio.createBuffer(1,rate*duration,rate);
    const track=storyMusic(timing);
    for(const [voice,schedule] of recordings)mixEnding(track,voice,schedule);
    buffer.copyToChannel(track,0);
  }
  audio.resume();
  gain.gain.value=muted?0:1;
  source=audio.createBufferSource();source.buffer=buffer;source.connect(gain);
  if(time>=duration)time=0;
  const when=audio.currentTime;
  start=when-time;
  source.start(when,time);
  $("#play").textContent="停止";
  frame();
}

$("#reset").onclick=()=>{stop();show(0)};
$("#mute").onclick=()=>{
  muted=!muted;
  if(gain)gain.gain.value=muted?0:1;
  $("#mute").textContent=muted?"消音中":"音あり";
};
slider.oninput=()=>{stop();show(+slider.value)};
slider.max=duration;
const offset=Number(params.get("t"));
show(offset>=0 && offset<duration?offset:0);

async function prepare(){
  const button=$("#play");
  if(trial==="C" || trial==="D" || timing){
    button.disabled=true;
    button.textContent="読込中";
    try{
      const decode=async url=>{
        const response=await fetch(url);
        const decoder=new OfflineAudioContext(1,1,rate);
        return (await decoder.decodeAudioData(await response.arrayBuffer())).getChannelData(0);
      };
      recordings=await Promise.all(voiceTracks(timing).map(async([url,schedule])=>
        [await decode(url),schedule]));
    }catch{
      button.textContent="音声再読込";
      button.disabled=false;
      button.onclick=prepare;
      return;
    }
    button.disabled=false;
    button.textContent="再生";
  }
  canvas.onclick=button.onclick=play;
}
prepare();
