import {halfGuide} from "./half-guide.js";
import {moveGeometry,stickerGeometry} from "../engine/cube.js";
import {cubeProjection,lessonConeHeight,rotatePoint} from "../trainer/diagram.js";
import {edgeRoute} from "./lesson.js";

const whiteSticker=(cube,id)=>{
  const p=cube.locate(id);
  return [p,[...p].find(f=>cube.sticker(p,f)==="W")];
};

// Without a hint, show one possible goal, not the controls for reaching it.
// With a hint, illustrate the next turn, which can be a setup move.
export function edgePointers(task,cube,hint) {
  const moves=hint ? [hint.token] : edgeRoute(cube,task.id);
  return {
    moves,
    sourceSticker:whiteSticker(cube,task.id),
    destination:whiteSticker(cube.apply(moves),task.id)
  };
}

export function edgeCamera(task,cube) {
  const {sourceSticker:[,white],destination:[pos]}=edgePointers(task,cube);
  const faces=white+pos;
  return [faces.includes("L")?-1.75:1.75,1.7,faces.includes("B")?-2.4:2.4];
}

// Rotate the cone base around the face axis at fixed angular intervals. Each segment
// starts where the preceding turn ended, including changes of rotation axis.
export function pieceTrace({sourceSticker:[position,face],moves}) {
  const sticker=stickerGeometry.find(s=>s.position===position && s.face===face);
  let normal=sticker.normal;
  let center=sticker.point.map((x,i)=>x+(.49+lessonConeHeight)*normal[i]);
  const points=[{center,normal}];
  for(const token of moves) {
    const {axis,turns}=moveGeometry(token);
    const steps=32*Math.abs(turns);
    for(let i=1;i<=steps;i++) {
      const angle=turns*Math.PI/2*i/steps;
      points.push({center:rotatePoint(center,axis,angle),normal:rotatePoint(normal,axis,angle)});
    }
    ({center,normal}=points.at(-1));
  }
  return points;
}

function screenTrace(stage,trace,angle) {
  const bounds=stage.getBoundingClientRect();
  const views=[angle,angle.map(x=>-x)].map((view,i)=>{
    const svg=stage.querySelector(i?"#flip svg":"#cube svg");
    return {...cubeProjection(view),matrix:svg.getScreenCTM()};
  });
  return trace.map(({center,normal})=>{
    const side=normal.reduce((sum,n,i)=>sum+n*views[0].camera[i],0)>=.02 ? 0 : 1;
    const {project,matrix}=views[side];
    const point=new DOMPoint(...project(center).split(",").map(Number)).matrixTransform(matrix);
    return {x:point.x-bounds.left,y:point.y-bounds.top,side};
  });
}

// Leave space for the cone bases. If the sticker goes behind the cube,
// continue the path in the rear view without drawing across the controls.
function arrowPath(points,progress) {
  const last=points.length-1;
  function inset(i,step) {
    const p=points[i], q=points[i+step];
    return Math.min(3,8/Math.max(.01,Math.hypot(p.x-q.x,p.y-q.y)));
  }
  const start=Math.min(inset(0,1),inset(last,-1));
  const end=start+(last-2*start)*progress;
  let d="",side;
  function append(t) {
    const i=Math.floor(t),p=points[i],q=points[i+1];
    const f=p.side===q.side?t-i:0;
    d+=(side===p.side?"L":"M")+(p.x+f*(q.x-p.x))+","+(p.y+f*(q.y-p.y));
    side=p.side;
  }
  append(start);
  for(let i=Math.floor(start)+1;i<end;i++) append(i);
  append(end);
  return d;
}

export const defaultGuideTiming={source:550,arc:750};

export function pointSequence(stage) {
  const overlay=stage.querySelector("#transfer");
  const paths=overlay.querySelectorAll("g path");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let half, frame, key, progress=0, trace, angle, points;
  // Let the current cue finish offscreen so reselecting its face never replays it.
  let hidden=false;
  function hide() {
    hidden=true;
    overlay.setAttribute("hidden","");
  }

  function paint() {
    if(hidden) return;
    if(half) {
      overlay.setAttribute("hidden","");
      return half(progress);
    }
    const visible=progress>0 && points;
    overlay.toggleAttribute("hidden",!visible);
    if(!visible) return;
    const d=arrowPath(points,progress);
    for(const path of paths) path.setAttribute("d",d);
  }
  function refresh(pointers,view) {
    if(pointers) {
      hidden=false;
      trace=pieceTrace(pointers);
      angle=view;
      half=pointers.half ? halfGuide(stage.querySelector("#cube svg"),view,trace,pointers) : null;
    }
    if(!half) points=screenTrace(stage,trace,angle);
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    key=null;
    progress=0;
    delete stage.dataset.phase;
    paint();
  }
  function show({sourceSticker,destination,timing=defaultGuideTiming}) {
    const next=sourceSticker.join(":")+"→"+destination.join(":");
    if(key===next) return;
    stop();
    key=next;
    const start=performance.now();
    function tick(now) {
      const elapsed=now-start;
      const t=reduced.matches ? 1 : Math.min(1,Math.max(0,(elapsed-timing.source)/timing.arc));
      progress=t*t*(3-2*t);
      const phase=t===0?"source":t<1?"arrow":"complete";
      if(stage.dataset.phase!==phase) stage.dataset.phase=phase;
      paint();
      if(t<1) frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  new ResizeObserver(()=>{ if(key) refresh(); }).observe(stage);
  return {show,stop,refresh,hide};
}
