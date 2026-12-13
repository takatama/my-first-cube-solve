import {moveGeometry,stickerGeometry} from "../engine/cube.js";
import {orbitView,cubeProjection,lessonConeHeight,rotatePoint} from "../trainer/diagram.js";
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

function screenTrace(stage,trace,angle,endView,shift) {
  const bounds=stage.getBoundingClientRect();
  const views=[angle,angle.map(x=>-x)].map((view,i)=>{
    const svg=stage.querySelector(i?"#flip svg":"#cube svg");
    return {...cubeProjection(view),matrix:svg.getScreenCTM()};
  });
  function projectAt(i) {
    const {center,normal}=trace[i];
    const t=i/(trace.length-1);
    const visible=normal.reduce((sum,n,k)=>sum+n*views[0].camera[k],0)>=.02;
    const side=endView || visible ? 0 : 1;
    const {project}=endView ? cubeProjection(orbitView(angle,endView,t)) : views[side];
    const [x,y]=project(center).split(",").map(Number);
    const coords=shift ? new DOMPoint(x+t*shift[0],y+t*shift[1]) : new DOMPoint(x,y);
    const point=coords.matrixTransform(views[side].matrix);
    return {x:point.x-bounds.left,y:point.y-bounds.top,side};
  }
  if(!endView) return trace.map((_,i)=>projectAt(i));
  // A half superellipse rounds the corners without lengthening either
  // cone. Keep the projected cap positions at 0°, 90° and 180°.
  const last=trace.length-1;
  const start=projectAt(0),middle=projectAt(last/2),end=projectAt(last);
  const exponent=4.8;
  return trace.map((_,i)=>{
    const t=i*Math.PI/last;
    const s=Math.sin(t),c=Math.cos(t);
    const r=(Math.abs(s)**exponent+Math.abs(c)**exponent)**(-1/exponent);
    function coord(k) {
      const center=(start[k]+end[k])/2;
      return center+r*(c*(start[k]-center)+s*(middle[k]-center));
    }
    return {x:coord("x"),y:coord("y"),side:0};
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

export function pointSequence(stage) {
  const overlay=stage.querySelector("#transfer");
  const paths=overlay.querySelectorAll("g path");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let frame, key, progress=0, trace, angle, endView, shift, points;

  function paint() {
    const visible=progress>0 && points;
    overlay.toggleAttribute("hidden",!visible);
    if(!visible) return;
    const d=arrowPath(points,progress);
    for(const path of paths) path.setAttribute("d",d);
  }
  function refresh(pointers,view) {
    if(pointers) {
      trace=pieceTrace(pointers);
      angle=view;
      endView=pointers.endView;
      shift=pointers.arrivalShift;
    }
    points=screenTrace(stage,trace,angle,endView,shift);
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    key=null;
    progress=0;
    delete stage.dataset.phase;
    paint();
  }
  function show({sourceSticker,destination}) {
    const next=sourceSticker.join(":")+"→"+destination.join(":");
    if(key===next) return;
    stop();
    key=next;
    const start=performance.now();
    function tick(now) {
      const elapsed=now-start;
      const t=reduced.matches ? 1 : Math.min(1,Math.max(0,(elapsed-550)/750));
      progress=t*t*(3-2*t);
      const phase=t===0?"source":t<1?"arrow":"complete";
      if(stage.dataset.phase!==phase) stage.dataset.phase=phase;
      paint();
      if(t<1) frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  new ResizeObserver(()=>{ if(key) refresh(); }).observe(stage);
  return {show,stop,refresh};
}
