import {faceNormals,moveGeometry} from "../engine/cube.js";
import {cubeProjection} from "../trainer/diagram.js";
import {pieceTrace} from "./guidance.js";

// The four congruent views used by halfGuide's depth split.
export function liftView(face) {
  const [x,,z]=faceNormals[face];
  return [1.75*x-2.4*z,-1.7,1.75*z+2.4*x];
}

const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);

// Follow the same physical sticker, even when a setup move clears a slot.
// For an upper turn follow the petal itself, keeping both ends on top.
export function turnPointers(cube,{source,token}) {
  const {axis}=moveGeometry(token);
  if(!faceNormals[token[0]] || !source.includes(token[0])) return null;
  const after=cube.turn(token);
  const end=after.locate(cube.piece(source));
  const faces=[...source].filter(f=>!faceNormals[f][axis]);
  const face=token[0]==="U" ? "U" : faces.find(f=>cube.sticker(source,f)==="W") ?? faces[0];
  if(!face) return null;
  const target=[...end].find(f=>after.sticker(end,f)===cube.sticker(source,face));
  return {sourceSticker:[source,face],destination:[end,target],moves:[token]};
}

// Test the entire arc in the tight SVG viewBox, leaving room for both caps.
// Keep a usable view, otherwise minimize the angle from the current camera.
export function guideView(pointers,current) {
  const trace=pieceTrace(pointers);
  if(pointers.sourceSticker[1]==="U" && pointers.moves[0][0]==="U") {
    if(pointers.moves[0]==="U2") return null;
    const top=[1.75,2.6,2.4];
    return top.every((v,i)=>v===current[i]) ? current : top;
  }
  const face=faceNormals[pointers.moves[0][0]];
  const origin=cubeProjection(current).camera;
  function fits(view) {
    const components=view.map(Math.abs);
    if(Math.min(...components)<.60*Math.max(...components)) return false;
    const {camera,project}=cubeProjection(view);
    if(dot(camera,face)<.32) return false;
    return trace.every(({center,normal})=>{
      if(dot(camera,normal)<.2) return false;
      const [x,y]=project(center).split(",").map(Number);
      return x>=52 && x<=308 && y>=28 && y<=270;
    });
  }
  if(fits(current)) return current;
  const views=Array.from({length:8},(_,k)=>[1.75,1.7,2.4].map((v,i)=>k&(1<<i)?-v:v));
  return views.sort((a,b)=>dot(origin,b)-dot(origin,a)).find(fits) ?? null;
}

// Keep F and R in their familiar screen positions. Plan manual regrips,
// preserving both the physical edge and the physical turn across each one.
export function frontHint(cube,hint) {
  // The entire upper layer is visible from above. U2 keeps its two-view marks.
  if(hint.token[0]==="U") return hint;
  const edge=cube.piece(hint.source),center=cube.center(hint.token[0]);
  for(const grips of [[],["y'"],["y"],["y'","y'"]]) {
    const ready=cube.apply(grips);
    const face=Object.keys(faceNormals).find(f=>ready.center(f)===center);
    const token=face+hint.token.slice(1);
    const source=ready.locate(edge);
    const cue={...hint,source,token,destination:ready.turn(token).locate(edge)};
    const route=turnPointers(ready,cue);
    const view=hint.half ? liftView(face) : route && guideView(route,[1.75,1.7,2.4]);
    if(view && view[0]>0 && view[2]>0)
      return grips.reduceRight((next,token)=>({token,next,automatic:hint.automatic}),cue);
  }
  throw new Error("No front view for "+hint.token+" from "+hint.source);
}
