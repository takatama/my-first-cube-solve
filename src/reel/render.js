import {guidePractice} from "./practice.js";
import {pickupExample,guideDecision,guideSpare,liftExample,slotExample,pairExample} from "./decisions.js";
import {chapters,handName,endingTitles,minimalEndingTitle} from "../locales/ja.js";
import {faceNormals,moveGeometry,stickerGeometry} from "../engine/cube.js";
import {lessonConeHeight,rotatePoint,pieceTrace} from "../engine/geometry.js";
import {ease} from "./score.js";

import {story} from "./story.js";
import {endingTiming} from "./narration.js";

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

function drawCube(c,{matte,dimOthers,keepMatches,camera:[yaw,pitch],guide,daisyFocus,cube,token,fraction,count,cue,slot,yellow,target,ring,compareSides,corner,whiteFaceFocus,showSolvedFaces,showMatchingStickers,matchStrength=1,attention,emphasis=1,transition},focus){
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
          const connected=!attention.columnsOnly && attention.bright.includes(face+":"+face) && alignedSide(cube,position,face);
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
        if(keepMatches && cube.sticker(position,face)===cube.center(face))shade=Math.min(shade,lighting);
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
const yellowLift=pieceTrace({sourceSticker:["LF","F"],moves:["L'"]});
// Check the gap above the yellow edge before and after U. This is
// a clearance preview, not the path of the entire four-move sequence.
function previewGap(state,t,lesson){
  if(t<75.5 && lesson==null)return;
  const before=t===75;
  const age=t-(before?75:75.5)+(lesson??0);
  const duration=before?2:.85;
  if(!before && lesson!=null && lesson<1.05){
    // Keep the same angle through both previews, then frame the left side.
    state.camera[0]=-45+33*ease((lesson-.6)/.45);
    if(lesson<.6)state.choice=null;
  }
  if(age>=duration)return;
  state.guide={
    lift:yellowLift,blocked:state.cube.sticker("UL","U")==="Y",
    progress:ease(age/(before ? .5 : .32)),
    opacity:ease(age/.1)*ease((duration-age)/.15)
  };
}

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

function drawBeats(c,{hand,countIn,fraction,matte,theme}){
  const beat=countIn?-1:hand.beat,accent=matte?theme.accent:hand.left?"#1755d9":"#ff912e";
  const jump=countIn?0:Math.sin(Math.PI*fraction);
  for(let i=0;i<4;i++){
    const active=i===beat,pulse=active?jump:0,r=31+15*pulse;
    c.save();c.translate(120+i*100,778-19*pulse);
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);
    c.fillStyle=active?accent:i<beat?ink:matte?paper:"#dcfff5";c.fill();
    c.lineWidth=active?6:3;c.strokeStyle=ink;c.stroke();
    c.textAlign="center";c.textBaseline="middle";
    c.font="900 "+(40+24*pulse)+"px sans-serif";
    c.fillStyle=i<beat || active && (matte ? theme!==teal : hand.left)?cream:ink;
    c.fillText(String(i+1),0,3);
    if(active){
      if(theme===teal)c.strokeStyle=accent;
      c.globalAlpha=jump;c.lineCap="round";c.beginPath();
      c.moveTo(-19,-59);c.lineTo(-26,-69);c.moveTo(0,-62);c.lineTo(0,-76);
      c.moveTo(19,-59);c.lineTo(26,-69);c.stroke();
    }
    c.restore();
  }
}

function storyLabel(c,words,x,y,size,color,max=462){
  c.save();c.translate(x,y);
  c.font="900 "+size+'px "Noto Sans CJK JP","Hiragino Sans",sans-serif';
  c.textAlign="center";c.textBaseline="middle";c.fillStyle=c.strokeStyle=color;
  c.lineWidth=size*.014;c.lineJoin="round";c.strokeText(words,0,0,max);c.fillText(words,0,0,max);c.restore();
}
function drawMainBackground(c,aside){
  const bg=c.createLinearGradient(0,0,520,930);
  bg.addColorStop(0,aside?"#ffe893":"#67f7da");bg.addColorStop(1,aside?"#ffaf54":"#00caca");
  c.fillStyle=bg;c.fillRect(0,0,540,960);
  c.fillStyle=aside?"#fffcea99":"#acfff549";c.beginPath();c.arc(270,aside?474:492,aside?192:235,0,Math.PI*2);c.fill();
  for(const x of [417,453]){
    c.save();c.translate(x,0);c.rotate(-Math.PI/4);
    box(c,-9,-80,18,300,0,cream);c.restore();
  }
}



function drawProgress(c,step,count,compact,task){
  if(compact){
    box(c,186,115,168,32,16,ink);
    for(let i=0;i<7;i++)box(c,202+20*i,127,16,8,4,i<count?lemon:"#67c9ca");
    return;
  }
  storyLabel(c,"STEP "+step+"　"+(task??chapters[step-1]),203,130,23,cream,246);
  const gap=17;
  for(let i=0;i<7;i++)box(c,455-(7-i)*gap,128,gap-4,7,4,i<count?lemon:"#67c9ca");
}

const midnight={background:"#101829",text:"#fafafa",accent:"#52edff",right:"#ffad66",track:"#3b465c",muted:"#a7b2c3",inactive:"#a7b2c34d"};
const handColor=(theme,left)=>left ? theme.accent : theme.right??theme.accent;

// The four notes sound at the ends of turns, one second apart. Use story
// time even after a seek so the previous digit can settle over the next cue.
function drawRhythm(c,age,left){
  const accent=handColor(midnight,left);
  c.save();
  c.globalAlpha=ease((age+.75)/.18)*ease((4.46-age)/.18);
  for(let i=0;i<4;i++){
    const phase=age-i,hit=phase-1;
    const active=age>=(i===0?0:i+.14) && age<i+1.14;
    const load=ease((phase-.68)/.16);
    const pop=ease((hit+.16)/.16);
    const settle=ease(hit/.20);
    const scale=1+.12*ease(phase/.18)-.20*load+.49*pop-.45*settle+.04*ease((hit-.2)/.10);
    c.save();
    c.translate(120+100*i,802-8*(pop-settle));
    if(hit>=0 && hit<.26){
      c.save();c.globalAlpha*=.65*(1-ease(hit/.26));
      c.beginPath();c.arc(0,0,45+15*ease(hit/.26),0,2*Math.PI);
      c.strokeStyle=accent;c.lineWidth=2;c.stroke();c.restore();
    }
    c.scale(scale,scale);
    c.beginPath();c.arc(0,0,31,0,2*Math.PI);
    c.fillStyle=active?accent:hit>=0?midnight.track:paper;c.fill();
    storyLabel(c,String(i+1),0,0,39,hit>=.14?paper:midnight.background);
    c.restore();
  }
  c.restore();
}

// Keep the two shared colors below the cube. The white sticker is tracked
// on the board. Use the same landings as the taps, even on a direct seek.
const pairCues=[
  {from:45.5,colors:"GO",join:48},
  {from:87.5,colors:"OB",join:57.25},
  {from:101.5,colors:"BR",join:68}
];
function drawPairCue(c,cut,elapsed){
  const i=pairCues.findLastIndex(pair=>elapsed>=cut.at(pair.from));
  if(i<0)return;
  const {colors,join}=pairCues[i];
  const age=elapsed-cut.goals[2+i];
  if(age>=0){
    if(age>=.98)return;
    drawChecks(c,i+1,age);
    return true;
  }
  drawPairColors(c,i,colors,age,elapsed-cut.landing(join));
}

function drawPairColors(c,i,colors,age,hit){
  const gap=32-12*ease((hit+.16)/.16);
  const pulse=ease(hit/.08)-ease((hit-.08)/.16);
  // Shrink into the position of the new check on the last turn.
  const insert=ease((age+.18)/.18);
  const size=36*(1+.12*pulse)*(1-insert);
  const x=270+74*(i-1)*insert,y=711+46*insert;
  for(const side of [-1,1]){
    const dx=side*gap*(1-insert);
    box(c,x+dx-size/2,y-size/2,size,size,size/6,matteColors[colors[side<0?0:1]]);
  }
}

// One check for a chapter, three for the individual pairs.
function drawChecks(c,count,age,total=3){
  c.save();
  c.globalAlpha=ease((.98-age)/.18);
  for(let i=0;i<total;i++){
    const done=i<count,latest=i===count-1;
    c.save();c.translate(270+74*(i-(total-1)/2),757);
    const pulse=latest?ease(age/.089)-ease((age-.089)/.178):0;
    c.scale(1+.18*pulse,1+.18*pulse);
    c.beginPath();c.arc(0,0,23,0,2*Math.PI);
    c.lineWidth=3;c.strokeStyle=midnight.track;
    if(done){
      c.fillStyle=paper;c.fill();
      c.beginPath();c.moveTo(-10,0);c.lineTo(-3,7);c.lineTo(11,-7);
      c.lineWidth=4;c.lineCap=c.lineJoin="round";c.strokeStyle=midnight.background;
    }
    c.stroke();c.restore();
  }
  c.restore();
}

const teal={background:"#09535b",text:"#fafafa",accent:"#52edff",track:"#497e83",muted:"#b0cbcf"};
const lightTheme={background:paper,text:black,accent:blue,track:"#c3c2c1",muted:"#77777e"};

function matteHeader(c,state,aside,goals,elapsed){
  const {background,text,accent,track}=state.theme;
  const night=state.theme===midnight;
  c.fillStyle=aside?(night?"#442c3d":"#fff1dc"):background;c.fillRect(0,0,540,960);
  if(aside)storyLabel(c,state.task??"黄色を上げる",270,128,30,text);
  else{
    storyLabel(c,"STEP "+state.step+"　"+chapters[state.step-1],178,128,25,text,248);
    for(let i=0;i<7;i++){
      // The first two pair chimes are milestones inside Step 3.
      const age=night?elapsed-goals[i<2?i:i+2]:Infinity;
      const pulse=night && age>=0?Math.sin(Math.PI*ease(age/.36)):0;
      const done=night?age>=0:i<state.count;
      box(c,327+23*i,124-2*pulse,19,7+4*pulse,4,done?(night?text:accent):track);
    }
  }
  const title=state.title;
  if(!title)return;
  const size=Math.min(59,448/title.length);
  if(night){
    const hand=title.match(/[左右]の４手|[左右]$/);
    if(!hand)return storyLabel(c,title,270,205,size,text);
    const x=270-size*title.length/2,i=hand.index;
    if(i)storyLabel(c,title.slice(0,i),x+size*i/2,205,size,text);
    storyLabel(c,title[i],x+size*(i+.5),205,size,handColor(midnight,title[i]==="左"));
    if(i+1<title.length)storyLabel(c,title.slice(i+1),270+size*(i+1)/2,205,size,text);
    return;
  }
  const side=title.match(/[左右]$/)?.[0];
  if(!side)return storyLabel(c,title,270,205,size,text);
  storyLabel(c,title.slice(0,-1),270-size/2,205,size,text);
  storyLabel(c,side,270+size*(title.length-1)/2,205,size,handColor(state.theme,side==="左"));
}

function matteHand(c,left,x,y,strength,theme=lightTheme){
  if(theme===midnight)return midnightCue(c,handName(left),x,strength,handColor(theme,left),{y});
  const {text,track,muted}=theme,accent=handColor(theme,left);
  const color=strength===1?accent:strength===0?muted:text;
  storyLabel(c,handName(left),x,y,35,color,194);
  box(c,x-99,y+36,198,5,2,strength===1?accent:track);
}

function startFrame(canvas,compact,aside,matte){
  const c=canvas.getContext("2d");
  c.setTransform(canvas.width/540,0,0,canvas.height/960,0,0);
  if(matte)return c;
  drawMainBackground(c,aside);
  if(aside)box(c,141,98,258,65,18,ink);
  else if(!compact)box(c,67,107,406,48,24,ink);
  return c;
}

function guideDaisy(state,time){
  const corner=["ULF:U","ULF:L","ULF:F"],edge=["LF:L","LF:F"];
  const choosing=time>=3.3 && time<6.6;
  const goal=time>=13;
  state.title=time<3.3?"黄色の真ん中を上に":choosing?"白いピース、どっち？":
    time<8.9?"角は３色":!goal?"探すのは２色の辺":"黄色の周りに白４つ";
  state.hint=time>=8.9 && !goal?"白と、もう１色":null;
  // Face the seam shared by the two candidates, then rejoin the original orbit.
  const u=Math.max(0,(time-13.3)/2.2),pan=ease(u);
  // Match the original camera velocity (12, 6 degrees/s) at the cut.
  const tangent=2.2*u*u*(u-1);
  state.camera=[-42+73*pan+12*tangent,14+20*ease(time/1.8)-6*pan+6*tangent];
  if(time<1.5)return;
  const bright=time<3.3?["U:U"]:choosing?[...corner,...edge]:time<8.9?corner:edge;
  state.attention={bright,columnsOnly:true};
  state.emphasis=ease((time-1.5)/.35)*(1-pan);
  if(time>=9.8)state.ring={pieces:["BW"],color:"W"};
}

export function drawStory(canvas,time,trial){
  const contrast=trial==="D1b";
  const night=trial==="Midnight",dark=night || trial==="Teal";
  const cut=endingTiming(trial);
  if(dark)trial="D1d";
  const preview=["D1a","D1b","D1c","D1d"].includes(trial) ? trial : null;
  const source=cut?.source?.(time),elapsed=time;
  if(source){trial="AD";time=source.time;}
  const timing=source?endingTiming("AD"):cut;
  const intro=timing?.intro && time<1.5+timing.lead;
  const finish=!!timing?.finish,align=!!timing?.align,matches=align || trial==="S",simple=trial==="R" || matches;
  const {t,title,holding,progress,lesson,pickup}=timing?.frame(time)??{t:time};
  const columns=trial==="AC" || trial==="AD",pickupOnly=trial==="AB";
  if(timing?.rule)trial="P";
  const decisions=["H","I","J","K","L","M","N","O","P"].includes(trial);
  const compact=(trial==="G" || decisions) && t>=106 && t<124.5;
  const state=pickup!=null?pickupExample(pickup,night):story(t);
  const rule=timing?.rule && t===94.5 && lesson!=null;
  if(decisions && pickup==null)guideDecision(state,t,rule?Math.max(0,lesson-timing.rule.extra):lesson,finish?"V":align?"T":matches?"S":trial);
  if(timing?.spare && pickup==null)guideSpare(state,t,lesson,timing.spareSeconds,timing.bridge);
  if(timing?.pickup && t===73.75 && lesson>=5.25){
    // Keep the blue/yellow edge at the same screen position across the cut.
    state.camera[0]=31+14*ease(lesson-5.25);
    state.task="本編に戻る";
  }
  if(timing?.slot && t>=42 && t<43.25){
    // Show the decision before the four beat markers take over.
    const elapsed=lesson??1+t-42;
    state.choice={left:true,progress:ease((elapsed-.9)/.4)};
  }
  if(simple && t>=75 && t<=75.75)previewGap(state,t,lesson);
  if(rule && state.limit==="both"){
    state.title=lesson<2.25?"持ち替えない":"使うのはこの２つ";
    // Indicate the named move without locking either option during the rule.
    if(lesson>=2.45 && lesson<5.35)state.previewMove=lesson<4.25?"bottom":"right";
  }
  const short=compact || t>=106 && t<121 && ["B","C","D","E","F"].includes(trial);
  if(short){
    state.title=compact?minimalEndingTitle(t,time,timing.cues):title??endingTitles.findLast(([at])=>at<=t)[1];
    state.hint=null;
  }
  if(holding){
    state.token=state.hand=null;
    state.cue=0;
    // Keep attention on the corner while the instruction is spoken.
    if(t===110.5 || t===116 || t===114.5){
      state.attention={cornerOnly:true,bright:["DFR:D","DFR:F","DFR:R","D:D"]};
      const focus=Math.sin(Math.PI*progress)**2;
      state.emphasis=.55*focus;
      if(!state.limit)state.camera=[45,-29-11*focus];
    }
  }
  if(state.limit && t>=106 && t<110)state.title="下の角が残り２つ";
  if(trial==="P" && state.limit && t>=110){
    // Cue the next bottom turn as the voice names it, including spoken holds.
    if(t<110.5)state.title="右手前へ";
    if(time>=timing.cues[5].time && t<116){
      state.title="次の角を右手前へ";
      state.limit="bottom";
    }
    if(time>=timing.cues[7].time)state.limit="bottom";
  }
  if(finish && t>=106 && t<121){
    if(t>=118 && t<119)state.title="黄色がそろった！";
    if(t>=119){
      const compare=time>=timing.cues[7].time+2.4;
      state.title=compare?"辺とセンターを合わせる":"最後は下段だけ";
      if(!compare)state.attention=null;
    }
  }
  if(intro)guideDaisy(state,time);
  else if(timing?.intro && t<4.75){
    state.hint=null;
    state.title=t<3.6?"白い辺を上へ":"次の白い辺は？";
    if(t<2)state.ring={pieces:["BW"],color:"W"};
  }
  if(source)guidePractice(state,source,elapsed,night);
  if(night && state.step===6 && source.time===211.49)state.title="黄色が下を向くまで";
  if(night && state.step===7 && state.limit==="right" && source.time>=241 && t<118)state.title="黄色が下を向くまで";
  const aside=columns ? state.examples!=null || pickup!=null : pickupOnly && pickup!=null;
  const compactHeader=compact && !source;

  state.matte=night || state.step===3 ? preview : null;
  if(state.matte)state.theme=night ? midnight : dark && !aside ? teal : lightTheme;
  if(state.matte && contrast){
    // Fade around each pair on the story clock, independent of narration holds.
    const [start,end]=t<54 ? [31.5,53.25] : t<60 ? [54.5,58.5] : [62.25,69.25];
    state.dimOthers=aside ? 1 : ease(Math.min(t-start,end-t)/.25);
  }
  if(state.matte && state.matte!=="D1d" && state.insertReady)state.inSlot=true;
  const c=startFrame(canvas,compactHeader,aside,state.matte);
  if(state.matte)matteHeader(c,state,aside,cut.goals,elapsed);
  else if(t<1.5 || source?.hook)storyLabel(c,cut?.short?"MirIS   /   STEP 1　デイジー":"MirIS   /   7 STEPS",270,129,25,cream);
  else if(aside)storyLabel(c,state.task??"黄色を上げる",270,129,37,cream,230);
  else drawProgress(c,state.step,state.count,compactHeader,source?null:state.task);
  if(!state.matte && state.title){
    const size=state.title.length<=7?64:state.title.length<=9?51:41;
    for(const dy of [3,0])storyLabel(c,state.title,270,208+dy,size,dy?cream:ink,465);
  }
  if(state.examples!=null)return drawExamples(c,state,trial);
  if(aside){
    // Keep labels and hand choices at full size on small screens.
    c.save();c.translate(270,474);c.scale(.76,.76);c.translate(-270,-474);
  }
  drawFramedCube(c,state,state.focus??0);
  if(aside)c.restore();
  if(night && state.limit)return midnightLimit(c,state.limit,state.previewMove);
  if(simple && state.limit)return drawChoice(c,null,state.previewMove??state.limit);
  if(state.limit)return drawLimit(c,state.limit,trial==="P",state.previewMove);
  const pairScene=night && state.step===3;
  if(pairScene){
    if(drawPairCue(c,cut,elapsed))return;
    for(const start of [34.5,44]){
      const age=t-start;
      if(age>=-.75 && age<4.46)return drawRhythm(c,age,start===44);
    }
  }
  const handY=pairScene?777:749;
  // This cutaway fixes the empty slot at front right. There is no side to choose.
  if(night && pickup!=null && state.choice)return matteHand(c,false,270,749,1,state.theme);
  if(state.matte && state.choice){
    const {left,progress}=state.choice;
    for(const side of [true,false])matteHand(c,side,side?150:390,handY,progress<.5?null:Number(side===left),state.theme);
    return;
  }
  if(state.choice)return drawChoice(c,state.choice);
  if(state.overhead)drawDestinations(c,night);
  if(state.exchange!=null)return drawExchange(c,state.exchange,align,night);
  if(timing?.intro?time>=13 && t<3.6:t<1.5){
    // Foreshadow the first goal without cutting away from the scramble.
    drawFlower(c,timing?.intro?time-13:t);
  }else if(state.countIn || state.teaching){
    drawBeats(c,state);
  }else if(state.clearAge!=null && state.clearAge<1.6){
    c.save();
    c.globalAlpha=1-ease((state.clearAge-1.3)/.3);
    if(night)midnightClear(c,state.clearAge,state.step===7);
    else drawClear(c,state.clearAge,compact);
    c.restore();
  }else if(t>=50 && state.hand && !state.corner){
    if(state.matte)return matteHand(c,state.hand.left,270,handY,1,state.theme);
    drawHand(c,state,short);
    if(short && trial==="D"){
      for(let i=0;i<4;i++){
        c.beginPath();
        c.arc(219+34*i,819,10,0,2*Math.PI);
        c.fillStyle=i<=state.hand.beat?ink:"#ffffff9c";
        c.fill();
      }
    }
  }else if(state.hint){
    if(state.matte)return storyLabel(c,state.hint,270,handY-4,30,state.theme.text);
    const width=Math.min(480,state.hint.length*30+40);
    box(c,270-width/2,715,width,65,20,ink);
    storyLabel(c,state.hint,270,745,30,cream,width-28);
  }
}

// Keep the confirmation below the board. Only the final turn gets a burst.
function midnightClear(c,age,final){
  if(!final)return drawChecks(c,1,age,1);
  const travel=ease(age/.68);
  for(let i=0;i<24;i++){
    // Leave a gap above and below for the title and six stickers.
    if(Math.abs(Math.sin(i*Math.PI/12))<.45)continue;
    c.save();c.translate(270,474);c.rotate(i*Math.PI/12);
    c.globalAlpha*=1-travel;
    box(c,-2,216+(36+i%3*12)*travel,4,6+18*Math.sin(Math.PI*travel),2,
      [midnight.accent,paper,midnight.right][i%3]);
    c.restore();
  }
  for(const [i,color] of Object.values(matteColors).entries()){
    const t=age-i*.064;
    if(t<0)continue;
    const scale=ease(t/.14)+.16*Math.sin(Math.PI*ease(t/.3));
    c.save();c.translate(270+(i-2.5)*48,755);c.scale(scale,scale);
    box(c,-16,-16,32,32,6,color);
    c.restore();
  }
}

function drawClear(c,age,compact){
  for(let i=0;i<28;i++){
    const a=i*2.4,r=192+ease(age/.56)*(48+i%6*14);
    c.save();c.translate(270+r*Math.cos(a),485+r*Math.sin(a)+age*age*72);
    c.rotate(a+age*5);c.globalAlpha=1-ease(age/1.4);
    box(c,-4,-9,8,18,1,[lemon,cream,ink,"#ff6b69"][i%4]);c.restore();
  }
  if(compact)return;
  const s=.65+.35*ease(age/.15)+.13*Math.sin(Math.PI*ease(age/.32));
  c.save();c.translate(270,763);c.rotate(-.064);c.scale(s,s);c.transform(1,0,-.2,1,0,0);
  box(c,-161,-35,330,85,4,cream);box(c,-165,-42,330,85,4,lemon);
  storyLabel(c,"CLEAR!",0,-5,68,ink,300);c.restore();
}

function drawHand(c,{hand,beatProgress},short){
  const {left,beat,remaining}=hand;
  const accent=left?"#1755d9":"#ff912e",fg=left?"white":ink;
  const multiple=!short && hand.repeats>1;
  const width=multiple?356:230;
  c.save();c.translate(270,749);c.transform(1,0,-.12,1,0,0);
  box(c,4-width/2,-33,width,78,12,ink);
  box(c,-width/2,-39,width,78,12,cream);
  box(c,6-width/2,-33,218,66,8,accent);
  c.restore();
  storyLabel(c,handName(left),multiple?207:270,746,39,fg,191);
  if(multiple){
    const pulse=beat===3?Math.sin(Math.PI*beatProgress):0;
    storyLabel(c,"見本",380,726,20,ink);
    storyLabel(c,"×"+remaining,380,756,36+4*pulse,ink,104);
  }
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

function drawChoice(c,choice,mode){
  const {left,progress}=choice??{progress:1};
  for(const side of [true,false]){
    const x=side?150:390;
    const chosen=mode?mode==="both" || mode===(side?"bottom":"right"):side===left;
    const bottom=mode && side;
    c.save();
    c.globalAlpha=chosen?1:1-.45*progress;
    box(c,x-101,714,202,70,16,ink);
    if(chosen){
      c.globalAlpha=progress;
      box(c,x-97,718,194,62,12,bottom?lemon:side?"#1755d9":"#ff912e");
      c.globalAlpha=1;
    }
    storyLabel(c,bottom?"下段だけ":handName(side),x,747,34,chosen && (bottom || !side) && progress>.5?ink:cream);
    c.restore();
  }
}

function drawExamples(c,{examples:age,slots,pairs,matte,dimOthers,theme},trial){
  const review=trial!=="I";
  const source=trial==="O" || trial==="P"?"N":trial;
  for(const left of [true,false]){
    const offset=theme===midnight?8*(1-ease((age-(slots?3:0))/.24)):0;
    const x=left?142-offset:398+offset;
    c.save();c.translate(x,472);c.scale(.63,.63);
    if(pairs)drawCube(c,{...pairExample(left,age,source),matte,dimOthers},0);
    else if(slots){
      const state=slotExample(left,age,source==="M"?"L":source);
      drawCube(c,{...state,matte,dimOthers},0);
      if(age<5.5 || age>=6.5)outlineSlot(c,state.camera,age<5.5);
    }else drawCube(c,{...liftExample(left,age,trial),matte},ease((age-3)/.3));
    c.restore();
    if(pairs && age<1.5 || slots && age<(review?4.5:5))continue;
    if(matte){matteHand(c,left,x,674,1,theme);continue;}
    box(c,x-97,644,194,64,14,left?"#1755d9":"#ff912e");
    storyLabel(c,handName(left),x,674,34,left?cream:ink);
  }
}

function drawDestinations(c,night){
  // With yaw zero the back edge is screen-up and the left edge screen-left.
  for(const [x,y,label] of [[270,264,"奥"],[54,474,"左"],[270,684,"手前"]]){
    if(night){
      if(label==="手前")storyLabel(c,label,x,y-2,26,midnight.muted);
      else midnightCue(c,label,x,true,midnight.accent,{width:54,y:y-2});
      continue;
    }
    box(c,x-40,y-26,80,52,12,ink);
    storyLabel(c,label,x,y-2,31,label==="手前"?cream:lemon);
  }
}

function drawExchange(c,time,align,night){
  const active=time<0 || time>=2.5?-1:time<1?0:time<1.5?1:2;
  for(const [i,label] of ["右の４手","上を左へ","右の４手"].entries()){
    const x=110+160*i;
    if(night){
      midnightCue(c,label,x,active<0?null:active===i,i===1?midnight.accent:midnight.right,{width:144});
      continue;
    }
    if(align){
      const current=active===i;
      c.save();
      c.globalAlpha=active<0 || current?1:.55;
      box(c,x-77,714,154,70,16,ink);
      if(current)box(c,x-73,718,146,62,12,i===1?lemon:"#ff912e");
      storyLabel(c,label,x,747,34,current?ink:cream,140);
      c.restore();
      continue;
    }
    box(c,x-76,716,152,66,12,active===i?lemon:ink);
    storyLabel(c,label,x,747,29,active===i?ink:cream);
  }
}

function midnightCue(c,label,x,active,accent,{width=198,y=749}={}){
  const color=active==null?midnight.text:active?accent:midnight.inactive;
  storyLabel(c,label,x,y,35,color,width-4);
  if(active || active==null)box(c,x-width/2,y+36,width,5,2,active?accent:midnight.track);
}

function midnightLimit(c,mode,preview){
  for(const [key,x,label,color] of [["bottom",150,"下段だけ",midnight.text],["right",390,"右の４手",midnight.right]]){
    const active=preview?preview===key:mode==="both" || mode===key;
    midnightCue(c,label,x,active,color);
  }
}

function drawLimit(c,mode,paced,preview){
  for(const [key,x,label,color] of [["bottom",149,"下段だけ",lemon],["right",391,"右の４手","#ff912e"]]){
    const active=preview?preview===key:mode==="both" || mode===key;
    if(paced && !active){
      // Keep the positions stable. The inactive label loses its button
      // outline and gains a lock, so color is not the only signal.
      const locked=!preview && mode!=="idle";
      const muted="#336171";
      box(c,x-98,721,196,56,14,"#bcd9da");
      if(locked){
        c.beginPath();c.arc(x-69,746,8,Math.PI,2*Math.PI);
        c.strokeStyle=muted;c.lineWidth=4;c.stroke();
        box(c,x-81,745,24,18,4,muted);
      }
      storyLabel(c,label,x+(locked?15:0),747,28,muted);
      continue;
    }
    box(c,x-106,714,212,70,16,ink);
    if(active)box(c,x-102,718,204,62,12,color);
    storyLabel(c,label,x,747,34,active?ink:cream);
  }
}

function drawFlower(c,age){
    c.save();c.translate(270,758);
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      const distance=42+24*(1-ease((age-i*.12)/.32));
      box(c,-20,distance-20,40,40,9,ink);
      box(c,-17,distance-17,34,34,6,cream);
    }
    box(c,-20,-20,40,40,9,ink);
    box(c,-17,-17,34,34,6,palette.Y);
    c.restore();
}

// A second timeline can share Midnight's art direction without mapping its
// moves or its soundtrack to the original demonstration's timestamps.
export function drawMidnightFrame(canvas,state,goals,time){
  const c=startFrame(canvas,false,false,true);
  state.theme=midnight;
  state.matte="D1d";
  if(state.review){
    const {task,title,sides}=state.review;
    matteHeader(c,{...state,task,title},true,goals,time);
    sides.forEach((side,index)=>{
      const x=index?398:142;
      c.save();c.translate(x,472);c.scale(.63,.63);
      drawCube(c,{...side,matte:state.matte},0);
      c.restore();
      matteHand(c,side.left,x,674,1,midnight);
    });
    return;
  }
  matteHeader(c,state,false,goals,time);
  drawFramedCube(c,state,0);
  if(state.overhead)return drawDestinations(c,true);
  if(state.flower!=null)return drawFlower(c,state.flower);
  if(state.clearAge!=null){
    if(state.step===3)return drawChecks(c,state.pair.index+1,state.clearAge);
    if(state.clearAge<1.2 || state.step===7)return midnightClear(c,state.clearAge,state.step===7);
    return;
  }
  if(state.pair){
    const {index,join}=state.pair;
    drawPairColors(c,index,pairCues[index].colors,time-goals[index+2],time-join);
  }
  if(state.rhythm!=null)return drawRhythm(c,state.rhythm,state.left);
  if(state.exchange!=null)return drawExchange(c,state.exchange,true,true);
  if(state.limit)return midnightLimit(c,state.limit);
  if(state.choice){
    for(const left of [true,false]){
      const selected=state.choice==="both"?null:Number(state.choice===(left?"left":"right"));
      matteHand(c,left,left?150:390,state.pair?788:749,selected,midnight);
    }
  }else if(state.hint)storyLabel(c,state.hint,270,state.pair?786:749,30,midnight.text);
}
