import {pieceAttention} from "../../visual/cube.js";
import {progressAt} from "../../visual/progress.js";
import {ease} from "../../visual/ease.js";
import {workSlots} from "../../engine/conditions.js";
import {EDGES,pieceKey,stickerGeometry} from "../../engine/cube.js";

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
export function pairColors(focus){
  return (focus[0].length===1?focus.join(""):focus[0]).replace("W","");
}

function pairCues(cube,scene,reference,attention,assembled){
  const {focus,destination}=scene;
  const colors=pieceKey(pairColors(focus));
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
  if(scene.alignEdge){
    const edge=cube.locate(colors);
    const side=[...edge].find(f=>f!=="U");
    attention.pairRings=[edge+":"+side];
    if(cube.sticker(edge,side)===cube.center(side))attention.pairRings.push(side+":"+side);
    attention.keepRingsLit=true;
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
      else if(p.length===2 && reference.isSolved(reference.locate(piece)))assembled.add(p+":"+f);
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
  // Match the center to its connected edge at the same decision point as
  // the other built stickers, even when a four-turn set breaks the column.
  if(step>=5){
    for(const edge of EDGES)for(const f of edge){
      if(reference.sticker(edge,f)===reference.center(f))assembled.add(f+":"+f);
    }
  }
  if(scene.remaining){
    const gap=workSlots(cube).find(slot=>!slot.solved);
    if(gap)attention.destinations=outlines(gap.edge);
  }
  function tone(position,face){
    const key=position+":"+face;
    if(attention.bright.includes(key))return "focus";
    return assembled.has(key)?"built":"dim";
  }
  if(scene.preview && !preview)attention.destinations=[];
  return {cube,move,attention,assembled,tone};
}

export function stagedCube(scene,position,camera,edits=[],turnFraction,i=Math.floor(position)){
  const {cube,move,attention,assembled}=stage(scene,i,scene.preview && position===0);
  if(scene.destination==="above" && position>0)attention.destinations=[];
  if(scene.preview && camera[0]<90)attention.destinations=[];
  if(scene.tour){
    const yaw=(camera[0]%360+360)%360;
    const edge=["FR","RB","BL"][Math.floor(yaw/90)];
    attention.destinations=edge?outlines(edge):[];
  }
  if(scene.step===5 && scene.focus.length){
    const rings=[];
    for(const piece of scene.focus){
      if(piece.length===1)continue;
      const pos=cube.locate(piece),side=[...pos].find(f=>cube.sticker(pos,f)!=="Y");
      const matches=pos.includes("U") && side!=="U" && cube.sticker(pos,side)===cube.center(side);
      if(scene.matches==="opposite" || scene.matches==="carry"){
        rings.push(pos+":U");
      }else{
        rings.push(pos+":"+side);
        if(scene.matches && matches)rings.push(side+":"+side,pos+":U");
      }
    }
    attention.pairRings=rings;
    attention.keepRingsLit=true;
  }
  attention.overrides=new Map(edits.filter(e=>e.at===i).map(e=>[e.position+":"+e.face,e.after]));
  const fraction=turnFraction??ease(scene.preview?position%1:(position%1-.15)/.8);
  let ring=scene.split && i>=4?{pieces:[scene.focus[1]],color:"W"}:
    scene.follow||scene.ring?{pieces:scene.ringAll?scene.focus:scene.focus.slice(0,1),color:scene.follow||scene.ring}:null;
  if(scene.join){
    ring={pieces:scene.focus.map(pieceKey),color:scene.start.center("F")};
  }
  if(scene.insert && position===0){
    ring={pieces:[pieceKey(scene.focus[0])],color:"W"};
    const target=workSlots(cube).find(slot=>slot.id===pieceKey(pairColors(scene.focus)));
    if(target)attention.destinations=outlines(target.edge);
  }
  return {cube,camera,matte:"D1d",token:turnFraction!=null || fraction?move?.token:undefined,assembled,attention,emphasis:.88,
    fraction,ring};
}
