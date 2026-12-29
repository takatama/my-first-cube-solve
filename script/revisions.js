import {pieceAttention,drawCube} from "../src/visual/cube.js";
import {progressAt} from "../src/visual/progress.js";
import {ease} from "../src/visual/ease.js";
import {workSlots} from "../src/engine/conditions.js";
import {pieceKey,stickerGeometry} from "../src/engine/cube.js";

export const labels={title:"見出し",voice:"ナレーション",shot:"演出メモ"};
export const tones={focus:"明るく",built:"中間",dim:"暗く"};
export const version="miris-script171-v1";

// The center is a cue only while it gives the current edge a destination.
// For a solved cross arm keep the side center at the same level as its edge.
function flowerCues(cube,step,focus,move,attention,assembled){
  const edge=focus[0];
  if(edge?.length!==2 || !edge.includes("W") || cube.center("U")!=="Y")return;
  if(step===1){
    attention.bright.push("U:U");
    return;
  }
  if(step!==2)return;
  const color=edge.replace("W","");
  for(const face of "FRBL"){
    const lower="D"+face,center=cube.center(face);
    if(cube.isSolved(lower))assembled.add(face+":"+face);
    if(center!==color)continue;
    const aligned=cube.sticker("U"+face,"U")==="W" && cube.sticker("U"+face,face)===color;
    if(!aligned && !move?.token.startsWith("Dw"))continue;
    attention.bright.push(face+":"+face);
    if(cube.sticker(lower,face)===color)attention.bright.push(lower+":"+face);
  }
}

function outlines(edge,above=false){
  return [...edge].flatMap(f=>above?["U"+edge+":"+f]:[edge+":"+f,"D"+edge+":"+f]);
}

// The selected side colors identify the gap even when the cube is regripped.
// A sticker matching its center by chance is not a completed pair.
function pairCues(cube,scene,reference,attention,assembled){
  const {focus,destination}=scene;
  const colors=pieceKey((focus[0].length===1?focus.join(""):focus[0]).replace("W",""));
  const slots=workSlots(cube),target=slots.find(s=>s.id===colors);
  if(!target)return;
  assembled.clear();
  for(const {edge,corner,solved} of workSlots(reference)){
    if(!solved)continue;
    for(const pos of [edge,corner]){
      const p=cube.locate(reference.piece(pos));
      for(const f of p)assembled.add(p+":"+f);
    }
  }
  for(const f of target.edge){
    const color=cube.center(f),p=cube.locate(color+"W");
    attention.bright.push(f+":"+f);
    // When building or inserting the pair, include both white stickers
    // bordering its destination, following the physical edges through turns.
    for(const face of p){
      if(scene.pairing || cube.sticker(p,face)===color)attention.bright.push(p+":"+face);
    }
  }
  if(destination)attention.destinations=outlines(target.edge,destination==="above");
}

// Only the yellow sticker of each edge contributes to the cross. Preserve
// completed work by piece identity throughout a four-turn sequence.
function yellowCrossCues(cube,reference,attention,assembled){
  attention.bright=[];
  assembled.clear();
  for(const {position:p,face:f} of stickerGeometry){
    const piece=cube.piece(p);
    if(piece.includes("Y")){
      if(p.length<=2 && cube.sticker(p,f)==="Y")attention.bright.push(p+":"+f);
    }else if(p===f || reference.isSolved(reference.locate(piece))){
      assembled.add(p+":"+f);
    }
  }
}

export function stage(scene,i,preview=scene.preview && i===0){
  const {moves,start,step,focus}=scene,move=moves[i];
  const cube=move?.before??moves.at(-1)?.after??start;
  const assembled=step===4?new Set():progressAt({cube,scene,i,move,done:!move});
  const reference=move?.hand?moves[i-move.hand.beat].before:cube;
  const active=preview?[]:scene.split && move?[focus[i<4?0:1]]:focus;
  const attention=pieceAttention(cube,active);
  if(step<=2)flowerCues(cube,step,focus,move,attention,assembled);
  attention.destinations=scene.destinations;
  if(scene.tour)assembled.clear();
  else if(step===3 && focus.length && cube.center("D")==="W"){
    pairCues(cube,scene,reference,attention,assembled);
  }
  else if(step===4)yellowCrossCues(cube,reference,attention,assembled);
  else if(!focus.length)attention.bright=stickerGeometry.map(s=>s.position+":"+s.face);
  function tone(position,face){
    const key=position+":"+face;
    if(attention.bright.includes(key))return "focus";
    return assembled.has(key)?"built":"dim";
  }
  if(scene.preview && !preview)attention.destinations=[];
  return {cube,move,attention,assembled,tone};
}

export function paint(canvas,scene,position,camera,edits,onSticker){
  const i=Math.floor(position),{cube,move,attention,assembled}=stage(scene,i,scene.preview && position===0);
  if(scene.destination==="above" && position>0)attention.destinations=[];
  if(scene.preview && camera[0]<90)attention.destinations=[];
  if(scene.tour){
    const yaw=(camera[0]%360+360)%360;
    const edge=["FR","RB","BL"][Math.floor(yaw/90)];
    attention.destinations=edge?outlines(edge):[];
  }
  attention.overrides=new Map(edits.filter(e=>e.at===i).map(e=>[e.position+":"+e.face,e.after]));
  const ctx=canvas.getContext("2d"),half=canvas.width/2;
  ctx.setTransform(half/235,0,0,half/235,half,half);
  ctx.clearRect(-240,-240,480,480);
  const fraction=ease((position%1-.15)/.8);
  const ring=scene.split && i>=4?{pieces:[scene.focus[1]],color:"W"}:
    scene.follow||scene.ring?{pieces:scene.ringAll?scene.focus:scene.focus.slice(0,1),color:scene.follow||scene.ring}:null;
  drawCube(ctx,{cube,camera,matte:"D1d",token:fraction?move?.token:undefined,assembled,attention,emphasis:.88,
    fraction,onSticker,ring},0);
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
