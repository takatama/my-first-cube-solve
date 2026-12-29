import {paint} from "./revisions.js";
import {ease} from "../src/visual/ease.js";
import {chapters} from "../src/locales/ja.js";

// Provisional reading times for the silent cut. Replay and seeking use the
// same immutable boards and camera paths as the individual review cards.
export function score(scenes){
  let end=0,previous;
  const taught=new Set();
  return scenes.map(scene=>{
    const {title,voice}=scene.display;
    const first=scene.sample(0).camera,from=previous??first;
    const delta=[((first[0]-from[0]+540)%360)-180,first[1]-from[1]];
    const pan=Math.max(...delta.map(Math.abs))*8;
    previous=scene.sample(scene.motionMs).camera;
    const hand=scene.moves[0]?.hand;
    const intro=hand && !taught.has(hand.left);
    if(hand)taught.add(hand.left);
    const motion=hand?scene.moves.length*(intro?1000:300):scene.motionMs;
    const lead=pan+(motion?Math.max(450,voice.length*(intro?0:75)):0);
    const duration=Math.max(lead+motion+680,pan+900+Math.max(title.length,voice.length)*133);
    const start=end;
    end+=duration;
    return {scene,start,end,frame(t){
      const local=Math.max(0,t-start);
      const sample=scene.sample(motion?Math.max(0,Math.min(1,(local-lead)/motion))*scene.motionMs:0);
      if(local<pan)sample.camera=from.map((v,i)=>v+delta[i]*ease(local/pan));
      return sample;
    }};
  });
}

const $=id=>document.getElementById(id);
const time=ms=>Math.floor(ms/60000)+":"+String(Math.floor(ms/1000)%60).padStart(2,"0");

export function installPlayer(scenes){
  const dialog=$("player"),seek=$("timeline"),toggle=$("toggle"),screen=$("screen");
  let cuts,index,at,duration,last,raf,playing=false;
  function draw(t){
    at=Math.max(0,Math.min(duration,t));
    const i=cuts.findLastIndex(c=>c.start<=at);
    const {scene,frame}=cuts[i],{position,camera}=frame(at);
    if(i!==index){
      index=i;
      $("chapter").textContent="STEP "+scene.step+"　"+(scene.step===3?"３か所をそろえる":chapters[scene.step-1]);
      $("cardNo").textContent=scene.tour?"導入":"#"+scene.number;
      $("headline").textContent=scene.display.title;
      $("subtitles").textContent=scene.display.voice;
      $("earlier").disabled=i===0;
      $("later").disabled=i===cuts.length-1;
      $("stepSelect").value=scene.step;
    }
    paint(screen,scene,position,camera,scene.display.lights);
    const move=scene.moves[Math.floor(position)];
    $("beat").textContent=move?.hand?(move.hand.left?"左":"右")+"の４手　"+(move.hand.beat+1)+" / 4":
      move?.token.match(/^[xy]/) && (!scene.preview||position>0)?"持ち替え":"";
    seek.value=at;
    $("clock").textContent=time(at)+" / "+time(duration);
    if(at===duration)run(false);
    else toggle.textContent=playing?"一時停止":"再生";
  }
  function tick(now){
    const elapsed=Math.max(0,now-last);
    last=now;
    draw(at+elapsed*Number($("rate").value));
    if(playing)raf=requestAnimationFrame(tick);
  }
  function run(on){
    cancelAnimationFrame(raf);
    playing=on;
    if(on){
      if(at===duration)draw(0);
      last=performance.now();
      raf=requestAnimationFrame(tick);
    }
    toggle.textContent=playing?"一時停止":at===duration?"もう一度":"再生";
  }
  function open(id){
    cuts=score(scenes);
    duration=cuts.at(-1).end;
    seek.max=duration;
    index=-1;
    dialog.showModal();
    draw(cuts.find(c=>c.scene.id===id)?.start??0);
    run(true);
  }
  toggle.onclick=screen.onclick=()=>run(!playing);
  $("earlier").onclick=()=>draw(cuts[index-1].start);
  $("later").onclick=()=>draw(cuts[index+1].start);
  $("stepSelect").onchange=e=>draw(cuts.find(c=>c.scene.step===Number(e.target.value)).start);
  seek.oninput=()=>draw(Number(seek.value));
  $("exitPlayer").onclick=()=>dialog.close();
  dialog.onclose=()=>{
    run(false);
    document.getElementById(cuts[index].scene.id).scrollIntoView();
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing)run(false)});
  for(const b of document.querySelectorAll("[data-play]"))b.onclick=()=>open(b.dataset.play);
  const query=new URLSearchParams(location.search);
  if(query.has("play"))open("c"+query.get("play"));
}
