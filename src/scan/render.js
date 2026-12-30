import {drawCube,pieceAttention} from "../visual/cube.js";
import {drawRhythm,midnightClear} from "../visual/midnight.js";
import {ease} from "../visual/ease.js";
import {names} from "./board.js";

// The clock supplies progress. No DOM, playback state or authored timestamps.
export function drawMove(canvas,cube,m,progress,view,clearAge=1){
  const c=canvas.getContext("2d");
  const fraction=ease((progress-.28)/.62);
  c.setTransform(canvas.width/540,0,0,canvas.height/540,0,0);
  c.clearRect(0,0,540,540);
  c.save();
  c.translate(270,235);
  drawCube(c,{cube,matte:"D1d",camera:view??[32,24],token:m?.token,fraction,
    cue:m&&!view&&!m.regrip?1-fraction:0,emphasis:view||m?.regrip?0:.46,
    attention:m?.pieces.length?pieceAttention(cube,m.pieces):null},0);
  c.restore();
  if(m?.hand){
    c.save();c.translate(0,-318);
    drawRhythm(c,m.hand.beat+Math.min(1.08,progress*1.1),m.hand.left);
    c.restore();
  }else if(m?.regrip){
    c.font="bold 25px system-ui";
    c.textAlign="center";
    c.fillStyle="#ffad66";
    c.fillText("持ち替え後　上は"+names[m.after.center("U")]+"　手前は"+names[m.after.center("F")],270,501);
  }else if(!m){
    c.save();c.translate(0,-255);
    midnightClear(c,clearAge,true);
    c.restore();
  }
}
