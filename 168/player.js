import {drawLesson,duration,chapters} from "./lesson.js";
import audioUrl from "./audio.m4a";

const $=selector=>document.querySelector(selector);
const canvas=$("canvas"),slider=$("input"),select=$("select");
const audio=new Audio(audioUrl);
const initial=Number(new URLSearchParams(location.search).get("t"));
let frame;
function show(t){
  t=Math.min(duration,t);
  drawLesson(canvas,t);
  slider.value=t;
  $("output").textContent=t.toFixed(1)+" / "+duration+"秒";
  select.selectedIndex=chapters.findLastIndex(at=>at<=t);
}
function paint(){
  show(audio.currentTime);
  if(!audio.paused)frame=requestAnimationFrame(paint);
}
function seek(t){
  audio.pause();
  audio.currentTime=t;
  show(t);
}
async function toggle(){
  if(!audio.paused)return audio.pause();
  if(audio.ended || audio.currentTime>=duration)seek(0);
  try{await audio.play()}catch{$("#play").textContent="再試行"}
}
audio.onplaying=()=>{
  cancelAnimationFrame(frame);
  $("#play").textContent="停止";
  paint();
};
audio.onpause=()=>{
  cancelAnimationFrame(frame);
  $("#play").textContent="再生";
};
audio.onended=()=>show(duration);
$("#play").onclick=canvas.onclick=toggle;
$("#reset").onclick=()=>seek(0);
$("#mute").onclick=()=>{
  audio.muted=!audio.muted;
  $("#mute").textContent=audio.muted?"消音中":"音あり";
};
slider.oninput=()=>seek(+slider.value);
select.onchange=()=>seek(chapters[select.selectedIndex]);
seek(initial>=0 && initial<duration?initial:0);
