import {draw as originalDraw,drawStory,drawScore,drawCornerStill} from "./render.js";
import {duration as originalDuration,cornerStills,slotViews} from "./score.js";
import {storyDuration} from "./story.js";
import {music,storyMusic,rate} from "./music.js";
const $=s=>document.querySelector(s);
const canvas=$("canvas"),slider=$("input");
const original=new URLSearchParams(location.search).get("version")==="original";
const duration=original?originalDuration:storyDuration;
const draw=original?originalDraw:drawStory;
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
  const clock=original?performance.now()/1000:audibleTime();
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
    buffer.copyToChannel(original?music():storyMusic(),0);
  }
  audio.resume();
  gain.gain.value=muted?0:1;
  source=audio.createBufferSource();source.buffer=buffer;source.connect(gain);
  if(time>=duration)time=0;
  const when=audio.currentTime;
  start=(original?performance.now()/1000:when)-time;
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
const offset=Number(new URLSearchParams(location.search).get("t"));
show(offset>=0 && offset<duration?offset:0);

if(new URLSearchParams(location.search).get("stills")==="corners"){
  document.title="MirIS｜さらに３コーナー・静止画";
  const main=$("main");
  main.className="stills";
  main.replaceChildren(...cornerStills.map(state=>{
    const frame=canvas.cloneNode();
    frame.setAttribute("aria-label",state.caption);
    drawCornerStill(frame,state);
    return frame;
  }));
}

const stills=new URLSearchParams(location.search).get("stills");
if(stills==="finish" || stills==="slots" || stills==="faces"){
  const faces=stills==="faces";
  const index=Number(new URLSearchParams(location.search).get("corner"));
  const pose=cornerStills[[1,2,3].includes(index)?index:1];
  const slots=stills==="slots";
  document.title=faces?"MirIS｜角と面の比較":slots?"MirIS｜１組目のスロット":"MirIS｜デイジー完成の３案";
  const main=$("main"),links=document.createElement("nav");
  links.setAttribute("aria-label",slots?"注目する場所":"完成演出の比較");
  main.className=faces?"finish faces":slots?"finish slots":"finish";
  main.replaceChildren(links);
  const options=faces?[["A","角のみ",pose],["B","角とそろった面",{...pose,showSolvedFaces:true}],
    ["C","角とそろった色",{...pose,showMatchingStickers:true}]]:
    slots?slotViews.map((v,i)=>["ABCD"[i],v.name,v]):[["A","達成感"],["B","形を覚える"],["C","次の目標"]];
  for(const [id,name,view] of options){
    const link=document.createElement("a"),figure=document.createElement("figure");
    link.href="#"+id;
    link.textContent=slots?name:id+(faces?" ":"　")+name;
    links.append(link);
    figure.id=id;
    const frame=canvas.cloneNode();
    frame.setAttribute("aria-label",view?.caption??id+"案　デイジー完成　"+name);
    if(faces)drawCornerStill(frame,view);
    else drawScore(frame,view?.time??5.8,view??id);
    figure.append(frame);
    main.append(figure);
  }
}
