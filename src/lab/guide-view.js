import {faceNormals,moveGeometry} from "../engine/cube.js";
import {cubeProjection} from "../trainer/diagram.js";
import {pieceTrace} from "./guidance.js";

const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);

// Follow the same physical sticker, even when a setup move clears a slot.
// A sticker parallel to the turn axis would trace a circle inside the face.
export function turnPointers(cube,{source,token}) {
  const {axis}=moveGeometry(token);
  if(!faceNormals[token[0]] || !source.includes(token[0])) return null;
  const after=cube.turn(token);
  const end=after.locate(cube.piece(source));
  const faces=[...source].filter(f=>!faceNormals[f][axis]);
  const face=faces.find(f=>cube.sticker(source,f)==="W") ?? faces[0];
  if(!face) return null;
  const target=[...end].find(f=>after.sticker(end,f)===cube.sticker(source,face));
  return {sourceSticker:[source,face],destination:[end,target],moves:[token]};
}

// Test the entire arc in the tight SVG viewBox, leaving room for both caps.
// Keep a usable view, otherwise minimize the angle from the current camera.
export function guideView(pointers,current,{quarterOrbit=false}={}) {
  const trace=pieceTrace(pointers);
  const face=faceNormals[pointers.moves[0][0]];
  const origin=cubeProjection(current).camera;
  function fits(view) {
    const {camera,project}=cubeProjection(view);
    if(dot(camera,face)<.32) return false;
    return trace.every(({center,normal})=>{
      if(dot(camera,normal)<.2) return false;
      const [x,y]=project(center).split(",").map(Number);
      return x>=52 && x<=308 && y>=28 && y<=270;
    });
  }
  if(!quarterOrbit && fits(current)) return current;
  // Equal horizontal components and a matching vertical radius give ±45°.
  const direction=quarterOrbit ? [1,Math.SQRT2,1] : [1.75,1.7,2.4];
  const views=Array.from({length:8},(_,k)=>direction.map((v,i)=>k&(1<<i)?-v:v));
  return views.sort((a,b)=>dot(origin,b)-dot(origin,a)).find(fits) ?? null;
}
