import {drawStory as draw} from "./render.js";
import {storyDuration as duration} from "./story.js";
import {storyMusic,rate} from "./music.js";
const $=s=>document.querySelector(s);
const canvas=$("canvas"),slider=$("input");
const params=new URLSearchParams(location.search);
canvas.setAttribute("aria-label","デイジーから６面完成までの"+duration+"秒の動画");
let audio,buffer,source,gain,start,id,time=0,muted=false;
function show(t){
  time=t;slider.value=t;
  $("output").textContent=t.toFixed(1)+" / "+duration+"秒";
  draw(canvas,t);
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
    buffer.copyToChannel(storyMusic(),0);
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
canvas.onclick=$("#play").onclick=play;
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
