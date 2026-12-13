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
    const hint=guide(task,cube,0);
    const route=!manual && turnPointers(cube,hint);
    const target=route && guideView(route,camera);
    if(target) hint.pointers=route;
    phase(480,()=>{
      if(target) camera=target;
      show(cube,camera,hint);
      phase(1700,()=>{
        clear();
        phase(500,()=>{
          cube=cube.turn(hint.token);
          const done=complete(task,cube);
          show(cube,camera,null,done);
          if(!done) phase(500,next);
        },t=>draw(camera,hint.token,t));
      });
    },t=>{ if(target) draw(orbitView(camera,target,t)); });
  }
  phase(1500,next);
  return ()=>cancelAnimationFrame(frame);
}
