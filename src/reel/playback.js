import {drawLessonFrame} from "./render.js";
import {rate} from "./music.js";

export function playback(film,{canvas,slider,button,mute,output,offset=0,speed,onFrame}){
  const {duration}=film;
  let recordings=[];
  canvas.setAttribute("aria-label","デイジーから６面完成までの"+duration+"秒の動画");
  let audio,buffer,source,gain,start,origin,tempo,id,time=0,muted=false;
  function show(t){
    time=t;slider.value=t;
    output.textContent=t.toFixed(1)+" / "+duration+"秒";
    const image=film.frame(t);
    drawLessonFrame(canvas,image);
    onFrame?.(image);
  }
  function stop(){
    cancelAnimationFrame(id);
    source?.stop();source=null;
    button.textContent="再生";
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
    show(Math.min(duration,Math.max(time,origin+(clock-start)*tempo)));
    if(time>=duration)stop();
    else id=requestAnimationFrame(frame);
  }
  function play(){
    if(source)return stop();
    if(!audio){
      audio=new AudioContext();
      gain=audio.createGain();gain.connect(audio.destination);
      buffer=audio.createBuffer(1,rate*duration,rate);
      buffer.copyToChannel(film.mix(recordings),0);
      recordings=[];
    }
    audio.resume();
    gain.gain.value=muted?0:1;
    source=audio.createBufferSource();source.buffer=buffer;source.connect(gain);
    if(time>=duration)time=0;
    const when=audio.currentTime;
    tempo=Number(speed?.value??1);
    source.playbackRate.value=tempo;
    origin=time;
    start=when;
    source.start(when,time);
    button.textContent="停止";
    frame();
  }

  mute.onclick=()=>{
    muted=!muted;
    if(gain)gain.gain.value=muted?0:1;
    mute.textContent=muted?"消音中":"音あり";
  };
  function seek(t,resume=false){
    const restart=resume && source;
    stop();show(t);
    if(restart)play();
  }
  slider.oninput=()=>seek(+slider.value);
  if(speed)speed.onchange=()=>seek(time,true);
  slider.max=duration;
  show(offset>=0 && offset<duration?offset:0);

  async function prepare(){
    if(film.recordings.length){
      button.disabled=true;
      button.textContent="読込中";
      try{
        const decode=async url=>{
          const response=await fetch(url);
          const decoder=new OfflineAudioContext(1,1,rate);
          return (await decoder.decodeAudioData(await response.arrayBuffer())).getChannelData(0);
        };
        recordings=await Promise.all(film.recordings.map(decode));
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

  return {seek,stop,play,get time(){return time},dispose(){stop();audio?.close()}};
}
