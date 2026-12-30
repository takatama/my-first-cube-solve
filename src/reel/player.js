import {chapters,alternatives} from "../locales/ja.js";
import {loadFilm} from "./film.js";
import {playback} from "./playback.js";
const $=s=>document.querySelector(s);
const canvas=$("canvas"),slider=$("input");
const params=new URLSearchParams(location.search);
const trial=params.get("trial") || undefined;
const film=await loadFilm(trial);
const player=playback(film,{canvas,slider,button:$("#play"),mute:$("#mute"),output:$("output"),
  offset:Number(params.get("t"))});
$("#reset").onclick=()=>player.seek(0);

// The web lesson can pause for case-specific help without changing the film.
if(film.helpStep){
  const help=document.createElement("button"),dialog=document.createElement("dialog");
  help.textContent="別の配置";
  $("nav").append(help);
  dialog.innerHTML='<h2></h2><p></p><form method="dialog"><button>閉じる</button></form>';
  $("main").append(dialog);
  help.onclick=()=>{
    player.stop();
    const step=film.helpStep(player.time);
    dialog.querySelector("h2").textContent="STEP "+step+"　"+chapters[step-1];
    dialog.querySelector("p").textContent=alternatives[step-1];
    dialog.showModal();
  };
}
if(trial==="AF")canvas.setAttribute("aria-label","最初の花を作る36秒の動画");
