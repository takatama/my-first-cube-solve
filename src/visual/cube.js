import {faceNormals,moveGeometry,stickerGeometry} from "../engine/cube.js";
import {lessonConeHeight,rotatePoint,pieceTrace} from "../engine/geometry.js";
import {ease} from "./ease.js";

const ink="#071d42",cream="#fffcea",lemon="#fff223";
const palette={W:"#fffdf7",Y:"#ffda0b",R:"#fc3143",O:"#ff8318",G:"#17cb66",B:"#176bfa"};
const paper="#fcfaf7",black="#171719",blue="#153cfa";
const matteColors={W:"#ffffff",Y:"#ffeb13",R:"#ff3449",O:"#ff801b",G:"#00d59a",B:"#146eff"};
const rad=Math.PI/180;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const pieces=new Map();
for(const {point,position,face} of stickerGeometry){
  if(!pieces.has(position)) pieces.set(position,{point,position,faces:[]});
  pieces.get(position).faces.push(face);
}
function box(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function goalShade(step,position,face){
  const layer=step===1?"U":"D";
  if(face===layer && position.length<=2)return 0;
  if(step===2 && "FRBL".includes(face) && (position===face || position==="D"+face))return .12;
  return .64;
}

function markTurn(c,move,n,u,v){
  // The side normal turns toward the next face around the layer.
  const tangent=rotatePoint(n,move.axis,Math.sign(move.turns)*Math.PI/2);
  const x=dot(tangent,u),y=dot(tangent,v);
  c.save();
  c.rotate(Math.atan2(-x,y));
  c.beginPath();c.moveTo(0,.24);c.lineTo(-.21,-.16);c.lineTo(.21,-.16);c.closePath();
  c.lineWidth=.057;c.lineJoin="round";c.strokeStyle=ink;c.stroke();c.fillStyle="white";c.fill();
  c.restore();
}

// One projected cubie, in the 540 × 960 design grid.
const unit=89*.935;
function drawFramedCube(c,state,focus){
  {
    c.save();c.translate(270,690);c.scale(state.matte?1.18:1,state.matte ? .19 : .135);
    const shadow=c.createRadialGradient(0,0,0,0,0,135);
    shadow.addColorStop(0,state.matte?"#30251c30":"#071d423f");shadow.addColorStop(1,state.matte?"#30251c00":"#071d4200");
    c.fillStyle=shadow;c.fillRect(-135,-135,270,270);c.restore();
  }
  c.save();c.translate(270,474);
  drawCube(c,state,focus);
  if(state.transition?.from.slot && state.transition.mix<.25){
    // Fade the old outline before its side goes behind the front face.
    c.globalAlpha=1-ease(state.transition.mix*4);
    outlineSlot(c,state.camera,false);
  }
  else if(state.attention && state.hand && !state.attention.pairRings && !state.attention.cornerOnly){
    c.globalAlpha=state.emphasis??1;
    outlineSlot(c,state.camera,true);
  }
  else if(state.slot?.preview!=null){
    c.globalAlpha=state.inSlot ? 1 : state.slot.preview;
    // The outline is projected in the local quadrant of the visible slot.
    outlineSlot(c,[state.camera[0]%90,state.camera[1]],true);
  }
  else if(state.slot || state.inSlot)outlineSlot(c,state.camera,state.inSlot || state.slot.index===0);
  c.restore();
}

// Keep the cross and solved neighboring slots connected to a lit center.
function alignedSide(cube,position,face){
  if(!"FRBL".includes(face))return false;
  if(position==="D"+face)return cube.sticker(position,face)===cube.sticker(face,face);
  const edge=position.replace("D","");
  return edge.length===2 && !edge.includes("U") && cube.sticker("D"+edge,"D")===cube.sticker("D","D")
    && [...edge].every(f=>cube.sticker(edge,f)===cube.sticker(f,f)
      && cube.sticker("D"+edge,f)===cube.sticker(f,f));
}

function slotShade(cube,slot,position,face){
  if(position===slot.edge || position==="D"+slot.edge)return 0;
  return slot.edge.includes(face) && (position===face || alignedSide(cube,position,face)) ? .10 : .60;
}

function yellowShade(cube,position,face,marked,focus){
  const top=face==="U" && position.length<=2 && cube.sticker(position,face)==="Y";
  return marked || top ? 0 : .39+.25*focus;
}

// Work in local sticker coordinates so reflections follow each turning face.
// Keep the highlights under the rings and direction markers.
function stickerFinish(c){
  const gloss=c.createLinearGradient(-.3,-.46,.22,.46);
  gloss.addColorStop(0,"#ffffff26");gloss.addColorStop(.36,"#ffffff0d");
  gloss.addColorStop(.79,"#06163409");gloss.addColorStop(1,"#02183028");
  const edge=c.createLinearGradient(0,-.46,0,.46);
  edge.addColorStop(0,"#ffffff88");edge.addColorStop(.2,"#ffffff25");
  edge.addColorStop(.8,"#1e284022");edge.addColorStop(1,"#08163055");
  return {gloss,edge};
}

function drawCube(c,{matte,dimOthers,keepMatches,assembled,onSticker,camera:[yaw,pitch],guide,daisyFocus,cube,token,fraction,count,cue,slot,yellow,target,ring,compareSides,corner,whiteFaceFocus,showSolvedFaces,showMatchingStickers,matchStrength=1,attention,emphasis=1,transition},focus){
  const finish=matte?null:stickerFinish(c);
  const half=.455,radius=.123;
  const a=yaw*rad,b=pitch*rad;
  const eye=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
  const right=[Math.cos(a),0,-Math.sin(a)];
  const down=[Math.sin(a)*Math.sin(b),-Math.cos(b),Math.cos(a)*Math.sin(b)];
  const X=p=>unit*dot(p,right),Y=p=>unit*dot(p,down);
  const solvedFaces=new Set();
  if(showSolvedFaces){
    for(const [face,stickers] of Object.entries(cube.snapshot())){
      if(Object.values(stickers).every(color=>color===stickers[face]))solvedFaces.add(face);
    }
  }
  const move=moveGeometry(token||"U");
  const rotate=p=>rotatePoint(p,move.axis,move.turns*Math.PI/2*fraction);
  // Parallel planes separate the three slices even mid-turn. Paint the far slice first.
  const sorted=Array.from(pieces.values(),piece=>{
    const transform=move.includes(piece.point)?rotate:p=>p;
    const center=transform(piece.point);
    return {...piece,transform,center,order:dot(center,eye)+10*center[move.axis]*Math.sign(eye[move.axis])};
  }).sort((a,b)=>a.order-b.order);
  for(const {position,faces,center,transform} of sorted){
    const tracked=ring?.pieces.includes(cube.piece(position));
    for(const [face,normal] of Object.entries(faceNormals)){
      const n=transform(normal);
      if(dot(n,eye)<.0001)continue;
      const u=transform(normal[0]?faceNormals.F:faceNormals.R);
      const v=transform(normal[1]?faceNormals.F:faceNormals.U);
      c.save();
      c.transform(X(u),Y(u),X(v),Y(v),X(center)+X(n)/2,Y(center)+Y(n)/2);
      // Camera-space diffuse light follows the rotating normal, including regrips.
      const light=matte?Math.max(0,.78*dot(n,eye)-.52*dot(n,down)-.34*dot(n,right)):0;
      const resin=15+Math.round(light*24);
      box(c,-.503,-.503,1.006,1.006,.068,matte?`rgb(${resin},${resin},${resin+2})`:"#101729");
      if(faces.includes(face)){
        const color=cube.sticker(position,face);
        box(c,-half,-half,2*half,2*half,radius,(matte?matteColors:palette)[color]);
        const lighting=.077+.05*n[0]-.046*n[1]-.027*n[2];
        let shade=focus ? lighting*(1-focus)+goalShade(count,position,face)*focus : lighting;
        const ringHere=tracked && cube.sticker(position,face)===ring.color;
        const marked=target && cube.piece(position)===target && cube.sticker(position,face)==="Y";
        if(daisyFocus){
          const petal=face==="U" && position.length===2 && cube.sticker(position,face)==="W";
          if(!ringHere && position!=="U" && !petal)shade+=daisyFocus*(.42-shade);
        }
        if(attention){
          const lit=attention.bright.includes(position+":"+face);
          const connected=!assembled && !attention.columnsOnly && attention.bright.includes(face+":"+face) && alignedSide(cube,position,face);
          shade+=((lit ? 0 : connected ? .10 : .62)-shade)*emphasis;
        }
        if(corner){
          const matched=showMatchingStickers && cube.sticker(position,face)===cube.sticker(face,face);
          const lift=solvedFaces.has(face) ? 1 : matched ? matchStrength : 0;
          shade=position===corner ? 0 : .68*(1-lift)+.36*lift;
          if(whiteFaceFocus && face==="U")shade*=1-whiteFaceFocus;
        }
        if(compareSides){
          const column="FRBL".includes(face) && (position===face || position==="U"+face || position==="D"+face);
          shade=column ? 0 : face==="U" && position.length<=2 ? .24 : .68;
        }
        if(yellow)shade=yellowShade(cube,position,face,marked,focus);
        if(slot)shade+=(slotShade(cube,slot,position,face)-shade)*(slot.preview??1);
        if(transition){
          const {from,mix}=transition;
          const old=from.slot ? slotShade(from.cube,from.slot,position,face) :
            yellowShade(from.cube,position,face,false,1);
          shade=old+(shade-old)*mix;
        }
        if(cue && !ringHere && !position.includes(token[0]) && !(attention?.keepRingsLit && attention.pairRings.includes(position+":"+face)))shade+=(1-shade)*.41*cue;
        // The current target stays brightest. Keep the built area readable
        // behind it, including during the lead-in arrows of the next move.
        if(assembled && (position===face || assembled.has(position+":"+face))){
          shade=Math.min(shade,lighting+.085);
        }
        if(keepMatches && cube.sticker(position,face)===cube.center(face))shade=Math.min(shade,lighting);
        // The script editor picks the same transformed sticker we paint.
        if(onSticker)onSticker(position,face,c.getTransform());
        const override=attention?.overrides?.get(position+":"+face);
        if(override)shade=override==="focus" ? 0 : override==="built" ? lighting+.085 : .62;
        const circled=marked || ringHere || (!ring && attention?.pairRings?.includes(position+":"+face));
        if(matte && matte!=="D1d"){
          // Follow the same sticker as the ring, even while it turns out of view.
          const strength=ring ? 1 : attention?.pairRings?.length ? emphasis : 0;
          let dim=dimOthers && !circled ? .36*strength*dimOthers : 0;
          if(matte==="D1c" && !circled && (position!==face || face==="U") && !alignedSide(cube,position,face)){
            // Compress the original teaching contrast, leaving material shading to D1a.
            dim=Math.min(.22,Math.max(0,shade-.14)*.46);
          }
          c.fillStyle="rgba(24,18,30,"+(dim+(1-dim)*.075*(1-light))+")";c.fill();
        }else{
          // D1d uses the original overlay unchanged, including during turns.
          box(c,-half,-half,2*half,2*half,radius,"rgba(0,13,44,"+shade+")");
        }
        if(matte){
          c.lineWidth=.017;c.strokeStyle="#00000028";c.stroke();
        }else{
          c.fillStyle=finish.gloss;c.fill();
          c.strokeStyle=finish.edge;c.lineWidth=.027;
          c.stroke();
        }
        if(attention?.destinations?.includes(position+":"+face)){
          c.setLineDash([.14,.09]);
          c.beginPath();c.roundRect(-.39,-.39,.78,.78,.1);
          if(matte){c.lineWidth=.10;c.strokeStyle=black;c.stroke();}
          c.lineWidth=.065;c.strokeStyle=matte?lemon:cream;c.stroke();
        }
        const triangle=cue && transform===rotate && normal[move.axis]===0;
        if(circled){
          if(attention && !ringHere)c.globalAlpha=emphasis;
          if(transition)c.globalAlpha=ease((transition.mix-.35)/.55);
          c.beginPath();c.arc(0,0,triangle && ring?.color==="Y" ? .39 : .34,0,Math.PI*2);
          c.strokeStyle=cream;c.lineWidth=.119;c.stroke();
          c.strokeStyle=ink;c.lineWidth=.068;c.stroke();
        }
        if(triangle){
          c.globalAlpha=cue;
          markTurn(c,move,n,u,v);
        }
      }
      c.restore();
    }
  }
  if(guide)drawLift(c,guide,X,Y);
}

// Use the same projected quarter turn and cone clearance as the Lab lessons.
const daisyLift=pieceTrace({sourceSticker:["RB","R"],moves:["B"]});
function drawLift(c,{blocked,progress,opacity,lift=daisyLift},X,Y){
  const project=p=>[X(p),Y(p)];
  const tip=({center,normal})=>project(center.map((v,i)=>v-lessonConeHeight*normal[i]));
  function stroke(width,color){
    c.lineJoin=c.lineCap="round";
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function cone(point){
    const [x,y]=tip(point),[u,v]=project(point.center),h=Math.hypot(u-x,v-y);
    c.save();c.translate(x,y);c.rotate(Math.atan2(x-u,v-y));
    c.beginPath();c.moveTo(0,0);c.lineTo(-14,h);c.lineTo(14,h);c.closePath();
    stroke(7,cream);c.fillStyle="#7c3aed";c.fill();
    c.beginPath();c.moveTo(0,0);c.lineTo(0,h);c.lineTo(14,h);
    c.fillStyle="#5b21b6";c.fill();
    c.beginPath();c.ellipse(0,h,14,9,0,0,2*Math.PI);
    c.fillStyle="#a78bfa";c.fill();stroke(3,cream);
    c.restore();
  }
  c.save();c.globalAlpha=opacity;
  c.beginPath();
  c.moveTo(...project(lift[0].center));
  for(let i=1;i<lift.length && i<=(lift.length-1)*progress;i++)
    c.lineTo(...project(lift[i].center));
  stroke(13,cream);stroke(7,"#7c3aed");
  cone(lift[0]);
  if(progress===1){
    cone(lift.at(-1));
    if(blocked){
      c.translate(...tip(lift.at(-1)));
      c.beginPath();c.moveTo(-13,-13);c.lineTo(13,13);c.moveTo(-13,13);c.lineTo(13,-13);
      stroke(16,cream);stroke(9,"#ce2133");
    }
  }
  c.restore();
}

// Project the two visible faces of the slot. The shared vertical seam
// moves off center as the viewer looks more directly at the front face.
function outlineSlot(c,[yaw,pitch],dashed){
 const side=Math.sign(yaw),a=Math.abs(yaw)*rad,b=pitch*rad;
 const front=unit*Math.cos(a),lateral=unit*Math.sin(a);
 const x=side*1.5*(front-lateral),height=unit*Math.cos(b);
 const top=1.5*(front+lateral)*Math.sin(b)-.5*height;
 const fx=x-side*front,fy=top-lateral*Math.sin(b);
 const sx=x+side*lateral,sy=top-front*Math.sin(b);
 const [rx,ry,lx,ly]=side>0?[sx,sy,fx,fy]:[fx,fy,sx,sy];
 c.beginPath();c.moveTo(x,top);c.lineTo(rx,ry);c.lineTo(rx,ry+2*height);
 c.lineTo(x,top+2*height);c.lineTo(lx,ly+2*height);c.lineTo(lx,ly);c.closePath();
 c.lineJoin="round";c.strokeStyle=ink;c.lineWidth=8;c.stroke();
 if(dashed)c.setLineDash([11,6]);
 c.strokeStyle=lemon;c.lineWidth=4;c.stroke();
}


export {drawCube,drawFramedCube,outlineSlot,matteColors,palette,box,ink,cream,lemon,paper,black,blue};

// Translate piece identities into the current faces, also after a direct seek.
export function pieceAttention(cube,pieces){
  const bright=[];
  for(const piece of pieces){
    const pos=piece.length===1?Object.keys(faceNormals).find(f=>cube.center(f)===piece):cube.locate(piece);
    for(const f of pos)bright.push(pos+":"+f);
  }
  return {bright,columnsOnly:true};
}
