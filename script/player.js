import {loadFilm} from "../src/reel/film.js";
import {playback} from "../src/reel/playback.js";

// The script dialog adds navigation and passes the editor's current draft.
// The reel owns the canvas, audio clock, seek behavior and transport.
export function installPlayer(edits){
  const $=id=>document.getElementById(id);
  const dialog=$("player");
  let player,scenes,index;
  function onFrame({state}){
    const i=scenes.findIndex(s=>s.number===state.id);
    if(index===i)return;
    index=i;
    $("cardNo").textContent=scenes[i].tour?"導入":"#"+state.id;
    $("chapter").textContent="STEP "+state.step;
    $("stepSelect").value=state.step;
    $("earlier").disabled=i===0;
    $("later").disabled=i===scenes.length-1;
  }
  async function open(id,autoplay){
    const film=await loadFilm("171",edits);
    scenes=film.scenes;
    index=-1;
    const offset=scenes.find(s=>"c"+s.number===id)?.start??0;
    dialog.showModal();
    $("mute").textContent="音あり";
    player=playback(film,{canvas:$("screen"),slider:$("timeline"),button:$("toggle"),
      mute:$("mute"),output:$("clock"),speed:$("rate"),offset,onFrame});
    if(autoplay)player.play();
  }
  $("earlier").onclick=()=>player.seek(scenes[index-1].start,true);
  $("later").onclick=()=>player.seek(scenes[index+1].start,true);
  $("stepSelect").onchange=e=>player.seek(scenes.find(s=>s.step===Number(e.target.value)).start,true);
  $("exitPlayer").onclick=()=>dialog.close();
  dialog.onclose=()=>{
    player.dispose();
    document.getElementById("c"+scenes[index].number).scrollIntoView();
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&dialog.open)player.stop()});
  for(const b of document.querySelectorAll("[data-play]"))b.onclick=()=>open(b.dataset.play,true);
  const query=new URLSearchParams(location.search);
  if(query.has("play"))open("c"+query.get("play"),false);
}
