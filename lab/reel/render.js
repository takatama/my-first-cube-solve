import {chapters} from "../../src/trainer/lessons.js";
import {faceNormals,moveGeometry,stickerGeometry} from "../../src/engine/cube.js";
import {pieceTrace} from "../../src/lab/guidance.js";
import {lessonConeHeight,rotatePoint} from "../../src/trainer/diagram.js";
import {scene,playback,goals,ease,yellowEnd,cornersStart} from "./score.js";

import {story} from "./story.js";

const ink="#071d42",cream="#fffcea",lemon="#fff223";
const palette={W:"#fffdf7",Y:"#ffda0b",R:"#fc3143",O:"#ff8318",G:"#17cb66",B:"#176bfa"};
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

function markTurn(c,token){
  // Local sticker axes on the front face point right and up.
  c.save();
  c.rotate(({U:Math.PI/2,"U'":-Math.PI/2,R:0,"L'":0,"R'":Math.PI,L:Math.PI})[token]);
  c.beginPath();c.moveTo(0,.24);c.lineTo(-.21,-.16);c.lineTo(.21,-.16);c.closePath();
  c.lineWidth=.057;c.lineJoin="round";c.strokeStyle=ink;c.stroke();c.fillStyle="white";c.fill();
  c.restore();
}

// One projected cubie, in the 540 × 960 design grid.
const unit=89*.935;
function drawFramedCube(c,state,focus,polished=false){
  if(polished){
    c.save();c.translate(270,690);c.scale(1,.135);
    const shadow=c.createRadialGradient(0,0,0,0,0,135);
    shadow.addColorStop(0,"#071d423f");shadow.addColorStop(1,"#071d4200");
    c.fillStyle=shadow;c.fillRect(-135,-135,270,270);c.restore();
  }
  c.save();c.translate(270,474);
  drawCube(c,state,focus,polished);
  if(state.transition?.from.slot && state.transition.mix<.25){
    // Fade the old outline before its side goes behind the front face.
    c.globalAlpha=1-ease(state.transition.mix*4);
    outlineSlot(c,state.camera,false);
  }
  else if(state.attention && state.hand && !state.attention.pairRings && !state.ringPiece && !state.attention.cornerOnly){
    c.globalAlpha=state.emphasis??1;
    outlineSlot(c,state.camera,true);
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

function drawCube(c,{camera:[yaw,pitch],guide,cube,token,fraction,count,cue,slot,yellow,target,ringPiece,trackedRings,compareSides,corner,whiteFaceFocus,showSolvedFaces,showMatchingStickers,matchStrength=1,attention,emphasis=1,transition},focus,polished){
  const finish=polished?stickerFinish(c):null;
  const half=polished?.455:.463,radius=polished?.123:.098;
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
    // Prefer the teaching sticker. When it turns away, mark the most
    // visible sticker on this cubie, using the same rotation as the mesh.
    let ringFace;
    const color=trackedRings?.[cube.piece(position)];
    if(color){
      const facing=f=>dot(transform(faceNormals[f]),eye);
      const preferred=faces.find(f=>cube.sticker(position,f)===color);
      ringFace=facing(preferred)>.18 ? preferred :
        faces.reduce((best,f)=>facing(f)>facing(best)?f:best);
    }
    for(const [face,normal] of Object.entries(faceNormals)){
      const n=transform(normal);
      if(dot(n,eye)<.0001)continue;
      const u=transform(normal[0]?faceNormals.F:faceNormals.R);
      const v=transform(normal[1]?faceNormals.F:faceNormals.U);
      c.save();
      c.transform(X(u),Y(u),X(v),Y(v),X(center)+X(n)/2,Y(center)+Y(n)/2);
      box(c,-.503,-.503,1.006,1.006,polished?.068:.048,"#101729");
      if(faces.includes(face)){
        box(c,-half,-half,2*half,2*half,radius,palette[cube.sticker(position,face)]);
        const lighting=.077+.05*n[0]-.046*n[1]-.027*n[2];
        let shade=focus ? lighting*(1-focus)+goalShade(count,position,face)*focus : lighting;
        const marked=target && cube.piece(position)===target && cube.sticker(position,face)==="Y";
        if(attention){
          const lit=attention.bright.includes(position+":"+face);
          const connected=attention.bright.includes(face+":"+face) && alignedSide(cube,position,face);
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
        if(slot)shade=slotShade(cube,slot,position,face);
        if(transition){
          const {from,mix}=transition;
          const old=from.slot ? slotShade(from.cube,from.slot,position,face) :
            yellowShade(from.cube,position,face,false,1);
          shade=old+(shade-old)*mix;
        }
        if(cue && face!==ringFace && !position.includes(token[0]))shade+=(1-shade)*.41*cue;
        box(c,-half,-half,2*half,2*half,radius,"rgba(0,13,44,"+shade+")");
        if(finish){
          c.fillStyle=finish.gloss;c.fill();
          c.strokeStyle=finish.edge;c.lineWidth=.027;
        }else{
          c.strokeStyle="#ffffff46";c.lineWidth=.012;
        }
        c.stroke();
        const fixedRing=ringPiece && cube.piece(position)===ringPiece && cube.sticker(position,face)==="W";
        if(marked || fixedRing || face===ringFace || (!trackedRings && attention?.pairRings?.includes(position+":"+face))){
          if(attention && !ringFace)c.globalAlpha=emphasis;
          if(transition)c.globalAlpha=ease((transition.mix-.35)/.55);
          c.beginPath();c.arc(0,0,.34,0,Math.PI*2);
          c.strokeStyle=cream;c.lineWidth=.119;c.stroke();
          c.strokeStyle=ink;c.lineWidth=.068;c.stroke();
        }
        if(cue && face==="F" && position.includes(token[0])){
          c.globalAlpha=cue;
          markTurn(c,token);
        }
      }
      c.restore();
    }
  }
  if(guide)drawLift(c,guide,X,Y);
}

// Use the same projected quarter turn and cone clearance as the Lab lessons.
const lift=pieceTrace({sourceSticker:["RB","R"],moves:["B"]});
function drawLift(c,{blocked,progress,opacity},X,Y){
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

function drawBeats(c,{hand,countIn,beatProgress}){
  const beat=countIn?-1:hand.beat,accent=hand.left?"#1755d9":"#ff912e";
  const jump=Math.sin(Math.PI*Math.min(1,beatProgress/.4));
  for(let i=0;i<4;i++){
    const active=i===beat,r=active?42+4*jump:31;
    c.save();c.translate(120+i*100,active?771-12*jump:778);
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);
    c.fillStyle=active?accent:i<beat?ink:"#dcfff5";c.fill();
    c.lineWidth=active?6:3;c.strokeStyle=ink;c.stroke();
    c.textAlign="center";c.textBaseline="middle";
    c.font="900 "+(active?64:40)+"px sans-serif";
    c.fillStyle=i<beat || active && hand.left?cream:ink;
    c.fillText(String(i+1),0,3);
    if(active){
      c.globalAlpha=jump;c.lineCap="round";c.beginPath();
      c.moveTo(-19,-59);c.lineTo(-26,-69);c.moveTo(0,-62);c.lineTo(0,-76);
      c.moveTo(19,-59);c.lineTo(26,-69);c.stroke();
    }
    c.restore();
  }
}

function storyLabel(c,words,x,y,size,color,max){
  label(c,words,x,y,size,color,max,900,true);
}
function label(c,words,x,y,size,color,max=462,weight=900,upright=false){
  c.save();c.translate(x,y);if(!upright)c.transform(1,0,-.11,1,0,0);
  c.font=weight+" "+size+'px "Noto Sans CJK JP","Hiragino Sans",sans-serif';
  c.textAlign="center";c.textBaseline="middle";c.fillStyle=c.strokeStyle=color;
  c.lineWidth=size*(upright?.014:.032);c.lineJoin="round";c.strokeText(words,0,0,max);c.fillText(words,0,0,max);c.restore();
}
function drawNotebook(c){
  const paper=c.createLinearGradient(0,0,0,960);
  paper.addColorStop(0,"#fff6d9");paper.addColorStop(1,"#ffe390");
  c.fillStyle=paper;c.fillRect(0,0,540,960);
  c.fillStyle="#87551c16";
  for(let x=0;x<=540;x+=27)c.fillRect(x,0,1,960);
  for(let y=0;y<=960;y+=27)c.fillRect(0,y,540,1);
  c.fillStyle="#fffdf860";c.beginPath();c.arc(270,492,235,0,Math.PI*2);c.fill();
  c.fillStyle="#28d8c6";c.beginPath();c.moveTo(451,0);c.lineTo(540,89);c.lineTo(540,0);c.fill();
  c.fillStyle="#f7c346";c.beginPath();c.moveTo(451,0);c.lineTo(540,89);c.lineTo(451,89);c.fill();
}

function drawMainBackground(c){
  const bg=c.createLinearGradient(0,0,520,930);
  bg.addColorStop(0,"#67f7da");bg.addColorStop(1,"#00caca");
  c.fillStyle=bg;c.fillRect(0,0,540,960);
  c.fillStyle="#acfff549";c.beginPath();c.arc(270,492,235,0,Math.PI*2);c.fill();
  for(const x of [417,453]){
    c.save();c.translate(x,0);c.rotate(-Math.PI/4);
    box(c,-9,-80,18,300,0,cream);c.restore();
  }
}

const handName=left=>left?"左の４手":"右の４手";

function drawProgress(c,step,count,named=false){
  if(named)storyLabel(c,"STEP "+step+"　"+chapters[step-1].short,203,130,23,cream,246);
  else label(c,"STEP  0"+step+" / 07",166,129,25,cream,180);
  const gap=named?17:26;
  for(let i=0;i<7;i++)box(c,455-(7-i)*gap,128,gap-(named?4:6),7,4,i<count?lemon:"#67c9ca");
}

function startFrame(canvas,demo=false){
  const c=canvas.getContext("2d");
  c.setTransform(canvas.width/540,0,0,canvas.height/960,0,0);
  if(demo)drawNotebook(c);
  else drawMainBackground(c);
  box(c,67,107,406,48,24,ink);
  return c;
}

export function drawStory(canvas,t){
  const state=story(t),c=startFrame(canvas);
  if(t<3)storyLabel(c,"MirIS   /   7 STEPS",270,129,25,cream);
  else drawProgress(c,state.step,state.count,true);
  if(state.title){
    const size=Math.min(68,458/state.title.length);
    for(const dy of [3,0])storyLabel(c,state.title,270,208+dy,size,dy?cream:ink,465);
  }
  drawFramedCube(c,state,state.focus??0,true);
  if(state.countIn || state.teaching){
    drawBeats(c,state);
  }else if(state.clearAge!=null && state.clearAge<1.6){
    c.save();
    c.globalAlpha=1-ease((state.clearAge-1.3)/.3);
    drawClear(c,state.clearAge,storyLabel);
    c.restore();
  }else if(t>=54 && state.hand && !state.corner){
    drawHand(c,state,state.hand.remaining,storyLabel);
  }
}

export function draw(canvas,t){
  const {time,state}=playback(t);
  drawScore(canvas,time,undefined,state);
}

export function drawScore(canvas,t,preview,state=scene(t)){
  if(t>=cornersStart)return drawCornerStill(canvas,state);
  const c=startFrame(canvas,state.demo);
  if(preview?.bright)state.attention=preview;
  const extended=t>=14;
  const changeAt=6.5;
  const intro=t<1.65,second=t>=changeAt;
  const age=t-(state.yellow?yellowEnd:goals[Number(second)]);
  const clear=(!extended || state.yellow) && age>=0;
  if(state.demo)label(c,"基本の動き",270,129,25,cream);
  else if(intro)label(c,"MirIS   /   7 STEPS",270,129,25,cream,180);
  else drawProgress(c,state.sides?5:state.yellow?4:extended?3:second?2:1,state.count);
  const pairCue=state.attention?.pairRings;
  const title=pairCue?state.attention.caption:state.sides?"黄色十字の位置":state.yellow?"黄色十字":state.demo?handName(state.left):extended?"３つのスロット":intro?"6面そろえる？":second?"白十字":"デイジー";
  const slide=38*(1-ease((t-(intro?0:second?changeAt:1.65))/.22));
  for(const dy of [6,0])label(c,title,270+slide,209+dy,extended?(state.demo||state.yellow?74:60):intro?62:80,dy?cream:ink,450);
  c.save();c.translate(270,699);c.scale(1,.105);
  const shadow=c.createRadialGradient(0,0,0,0,0,174);
  shadow.addColorStop(0,"#0033466b");shadow.addColorStop(1,"#00484400");
  c.fillStyle=shadow;c.fillRect(-180,-180,360,360);c.restore();
  const focus=state.yellow?ease(age/.2):extended?0:ease(age/.2)*(second?1:ease((changeAt-t)/.2));
  drawFramedCube(c,state,focus);
  if(pairCue)return;
  if(state.attention){
    if(state.hand)drawHand(c,state);
    label(c,state.attention.caption,270,state.hand?825:750,31,ink,474);
    return;
  }
  if(preview)return drawFinishPreview(c,preview);
  if(state.slot || state.slotCaption!=null)return drawSlotCaption(c,state.slot?.index??state.slotCaption);
  if(state.caption)label(c,state.caption,270,754,37,ink,456);
  else if(state.yellow && !clear && !state.hand){
    const text=state.inSlot?"残したスロットへ":state.token?"位置を合わせよう":
      t<45.5?"あと１枚は横向き":"ここから上へ！";
    label(c,text,270,754,37,ink,456);
  }
  else if(extended && !clear)drawHand(c,state);
  else if(clear)drawClear(c,age);
  else{
    label(c,intro?"７ステップで挑戦！":second?"横の色を合わせて、下へ":"黄色のまわりに白を４枚",270,756,31,ink,452);
  }
}

function drawClear(c,age,write=label){
  for(let i=0;i<28;i++){
    const a=i*2.4,r=192+ease(age/.56)*(48+i%6*14);
    c.save();c.translate(270+r*Math.cos(a),485+r*Math.sin(a)+age*age*72);
    c.rotate(a+age*5);c.globalAlpha=1-ease(age/1.4);
    box(c,-4,-9,8,18,1,[lemon,cream,ink,"#ff6b69"][i%4]);c.restore();
  }
  const s=.65+.35*ease(age/.15)+.13*Math.sin(Math.PI*ease(age/.32));
  c.save();c.translate(270,763);c.rotate(-.064);c.scale(s,s);c.transform(1,0,-.2,1,0,0);
  box(c,-161,-35,330,85,4,cream);box(c,-165,-42,330,85,4,lemon);
  write(c,"CLEAR!",0,-5,68,ink,300);c.restore();
}

function drawHand(c,{demo,hand,token,beatProgress},count=hand?.repeats,write=label){
  if(!hand){
    const text=token?.startsWith("y")?"持ち替えよう":token?"上の段を合わせよう":"４手を組み合わせよう";
    label(c,text,270,756,30,ink,455);
    return;
  }
  const {left,beat}=hand;
  const accent=left?"#1755d9":"#ff912e",fg=left?"white":ink;
  if(!demo){
    const multiple=hand.repeats>1;
    const width=multiple?356:230;
    c.save();c.translate(270,749);c.transform(1,0,-.12,1,0,0);
    box(c,4-width/2,-33,width,78,12,ink);
    box(c,-width/2,-39,width,78,12,cream);
    box(c,6-width/2,-33,218,66,8,accent);
    c.restore();
    write(c,handName(left),multiple?207:270,746,39,fg,191);
    if(multiple){
      const pulse=beat===3?Math.sin(Math.PI*beatProgress):0;
      write(c,"×"+count,380,744,46+5*pulse,ink,104);
    }
    return;
  }
  const direction={U:"上段を左へ","U'":"上段を右へ",R:"右面を上へ","R'":"右面を下へ","L'":"左面を上へ",L:"左面を下へ"};
  c.save();c.translate(270,747);c.transform(1,0,-.12,1,0,0);
  box(c,-174,-33,356,78,12,ink);
  box(c,-178,-39,356,78,12,cream);
  box(c,-172,-33,156,66,8,accent);
  c.restore();
  label(c,handName(left),176,744,32,fg,136);
  label(c,direction[token]??"４手で１回",346,745,28,ink,168);
  for(let j=0;j<4;j++)box(c,159+58*j,811,48,9,4,j===beat?accent:j<beat?ink:"#a28d68");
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

function drawSlotCaption(c,index){
 c.save();c.translate(270,724);c.rotate(-.045);c.transform(1,0,-.11,1,0,0);
 box(c,-153,-29,314,68,6,ink);box(c,-157,-34,314,68,6,lemon);
 label(c,["ここがスロット","１組 完成！","２組 完成！","３組 完成！"][index],0,-3,41,ink,280);c.restore();
 label(c,["上が辺、下が角。２つで１組","緑とオレンジが縦にそろった","オレンジと青もそろった","青と赤もそろった！"][index],270,807,28,ink,474);
}

export function drawCornerStill(canvas,state){
  const c=startFrame(canvas);
  drawProgress(c,state.final?7:6,state.count);
  const title=state.count===7?"６面そろった！":state.final?"最後の２コーナー":"さらに３コーナー";
  for(const dy of [6,0])label(c,title,270,209+dy,58,dy?cream:ink,450);
  drawFramedCube(c,state,0);
  if(state.clearAge!=null)drawClear(c,state.clearAge);
  else if(state.hand)drawHand(c,state);
  else label(c,state.caption,270,754,37,ink,456);
}

// Static design review only. The regular timeline keeps its CLEAR animation.
function drawFinishPreview(c,variant){
  c.save();
  c.translate(270,768);
  if(variant==="A"){
    c.rotate(-.065);
    // A cut-paper burst with a dark offset and a cream edge.
    for(const [offset,fill,stroke] of [[9,ink,ink],[0,lemon,cream]]){
      c.beginPath();
      for(let i=0;i<36;i++){
        const a=i*Math.PI/18,r=i%2?.77:1;
        c.lineTo(210*r*Math.cos(a),offset+62*r*Math.sin(a));
      }
      c.closePath();c.lineJoin="round";c.lineWidth=7;
      c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.stroke();
    }
    label(c,"できた！",6,-4,63,ink,282);
    for(const sign of [-1,1])for(let i=-1;i<=1;i++){
      c.save();c.translate(sign*230,30*i);c.rotate(sign*i*.58);
      box(c,-13,-4,26,8,4,i?cream:ink);c.restore();
    }
  }else if(variant==="B"){
    box(c,-215,-46,430,106,53,ink);
    box(c,-215,-53,430,106,53,cream);
    box(c,-203,-41,82,82,41,ink);
    // A four-petal icon mirrors the highlighted edge stickers.
    for(const [x,y] of [[0,-22],[22,0],[0,22],[-22,0]])box(c,x-171,y-9,18,18,6,cream);
    box(c,-171,-9,18,18,5,lemon);
    label(c,"デイジー完成！",41,-21,34,ink,278);
    label(c,"黄色のまわりに白が４枚",41,19,24,ink,284,700);
  }else{
    label(c,"デイジー完成！",0,-37,44,ink,362);
    box(c,-164,4,328,68,34,ink);
    label(c,"次は", -104,36,25,cream,65);
    label(c,"白十字",11,36,37,lemon,124);
    c.beginPath();c.moveTo(94,38);c.lineTo(132,38);c.moveTo(116,23);
    c.lineTo(132,38);c.lineTo(116,53);c.lineWidth=6;c.lineCap="round";c.strokeStyle=cream;c.stroke();
  }
  c.restore();
}
