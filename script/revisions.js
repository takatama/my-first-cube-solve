import {drawCube} from "../src/visual/cube.js";
import {stickerGeometry} from "../src/engine/cube.js";
import {stage,stagedCube} from "../src/reel/lessons/stage171.js";
export {stage};

export const labels={title:"見出し",voice:"ナレーション",shot:"演出メモ"};
export const tones={focus:"明るく",built:"中間",dim:"暗く"};
export const version="miris-script171-v1";

export function paint(canvas,scene,position,camera,edits,onSticker){
  const ctx=canvas.getContext("2d"),half=canvas.width/2;
  ctx.setTransform(half/235,0,0,half/235,half,half);
  ctx.clearRect(-240,-240,480,480);
  drawCube(ctx,{...stagedCube(scene,position,camera,edits),onSticker},0);
}

export function stickerChange(scene,at,position,face,after,camera){
  if(!Number.isInteger(at)||at<0||at>scene.moves.length ||
    !stickerGeometry.some(s=>s.position===position && s.face===face) ||
    !Object.hasOwn(tones,after) || !Array.isArray(camera)||camera.length!==2||!camera.every(Number.isFinite))
    throw Error("Invalid sticker");
  const {cube,tone}=stage(scene,at);
  return {at,position,face,piece:cube.piece(position),color:cube.sticker(position,face),
    center:cube.center(face),before:tone(position,face),after,camera,board:cube.key};
}

export function revision(scene,text,highlights,note){
  const fields={};
  for(const name of Object.keys(labels)){
    if(typeof text[name]!=="string")throw Error("Invalid field");
    if(text[name]!==scene[name])fields[name]={before:scene[name],after:text[name]};
  }
  if(!Object.keys(fields).length&&!highlights.length&&!note)return null;
  return {id:scene.id,step:scene.step,originalTitle:scene.title,start:scene.start.key,
    tokens:scene.tokens,focus:scene.focus,fields,highlights,note};
}

// Never apply an old correction to a different board or a changed source line.
export function readPacket(raw,scenes){
  const data=JSON.parse(raw),out=new Map();
  if(data.format!==version||!Array.isArray(data.changes))throw Error("Invalid format");
  for(const entry of data.changes){
    const scene=scenes.get(entry.id);
    if(!scene||out.has(entry.id)||typeof entry.note!=="string")throw Error("Invalid scene");
    const text={...scene};
    for(const key of Object.keys(entry.fields)){
      if(!Object.hasOwn(labels,key))throw Error("Unknown field");
      text[key]=entry.fields[key].after;
    }
    const highlights=entry.highlights.map(h=>stickerChange(scene,h.at,h.position,h.face,h.after,h.camera));
    // Older drafts kept every center at built. Rebase only that default,
    // still checking the original board, sticker and all edited text.
    highlights.forEach((h,i)=>{
      const saved=entry.highlights[i];
      if(h.position===h.face && h.before==="dim" && saved.before==="built")saved.before=h.before;
    });
    const check=revision(scene,text,highlights,entry.note);
    if(!check||JSON.stringify(check)!==JSON.stringify(entry))throw Error("Original changed");
    const remaining=highlights.filter(h=>h.before!==h.after);
    const change=revision(scene,text,remaining,entry.note);
    if(change)out.set(entry.id,change);
  }
  return out;
}
