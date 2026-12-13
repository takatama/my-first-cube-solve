import {guide,complete} from "./lesson.js";
import {guideView,turnPointers} from "./guide-view.js";
import {orbitView} from "../trainer/diagram.js";

// Playback owns one pending frame. The lesson's immutable starting cube is
// shared with practice, but turns only replace the local playback cube.
export function demonstrate(task,initialView,manual,{show,draw,clear}) {
  let cube=task.cube, camera=initialView, frame;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  function phase(ms,finish,render) {
    const start=performance.now();
    function tick(now) {
      const t=Math.max(0,(now-start)/ms);
      if(t>=1) return finish();
      if(render && !reduced.matches) render(t*t*(3-2*t));
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function next() {
    const first=guide(task,cube,0);
    // Combine only consecutive turns of the same face tracking the same edge.
    // The intermediate cube is used for planning the original two views only.
    const middle=cube.turn(first.token);
    const second=guide(task,middle,1);
    const pair=/^[FRBL]$/.test(first.token) && second?.token===first.token && second.source===first.destination;
    const hint=pair ? {...first,token:first.token+"2",destination:second.destination} : first;
    const startRoute=!manual && turnPointers(cube,first);
    const target=startRoute && guideView(startRoute,camera);
    const endRoute=pair && target && turnPointers(middle,second);
    const end=endRoute && guideView(endRoute,target);
    if(end) hint.pointers={...turnPointers(cube,hint),endView:end};
    else if(target && !pair) hint.pointers=startRoute;
    phase(480,()=>{
      if(target) camera=target;
      show(cube,camera,hint);
      phase(1700,()=>{
        clear();
        phase(pair?1200:500,()=>{
          if(end) camera=end;
          cube=cube.turn(hint.token);
          const done=complete(task,cube);
          show(cube,camera,null,done);
          if(!done) phase(500,next);
        },t=>draw(end?orbitView(camera,end,t):camera,hint.token,t));
      });
    },t=>{ if(target) draw(orbitView(camera,target,t)); });
  }
  phase(1500,next);
  return ()=>cancelAnimationFrame(frame);
}
