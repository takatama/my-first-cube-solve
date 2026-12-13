import {defaultGuideTiming} from "./guidance.js";
import {flowers,guide,complete} from "./lesson.js";
import {guideView,turnPointers} from "./guide-view.js";
import {orbitView} from "../trainer/diagram.js";

// Only the explanation and the pause before the next cue vary. Keep the
// original camera and face rotation speeds even for repeated examples.
const normal={...defaultGuideTiming,hold:400,pause:500};
const medium={source:400,arc:600,hold:300,pause:350};
const quick={source:250,arc:450,hold:200,pause:200};

function timingFor(tempo,count) {
  if(count===0) return normal;
  if(tempo==="a") return count===1 ? medium : quick;
  return tempo==="b" ? quick : normal;
}

// Playback owns one pending frame. The lesson's immutable starting cube is
// shared with practice, but turns only replace the local playback cube.
export function demonstrate(task,initialView,manual,{show,draw,clear,tempo}) {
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
    const timing=timingFor(tempo,flowers(cube).length);
    const hint=guide(task,cube,0);
    const route=!manual && turnPointers(cube,hint);
    const target=route && guideView(route,camera);
    if(target) hint.pointers={...route,timing};
    phase(480,()=>{
      if(target) camera=target;
      show(cube,camera,hint);
      phase(timing.source+timing.arc+timing.hold,()=>{
        clear();
        phase(500,()=>{
          cube=cube.turn(hint.token);
          const done=complete(task,cube);
          show(cube,camera,null,done);
          if(!done) phase(timingFor(tempo,flowers(cube).length).pause,next);
        },t=>draw(camera,hint.token,t));
      });
    },t=>{ if(target) draw(orbitView(camera,target,t)); });
  }
  phase(1500,next);
  return ()=>cancelAnimationFrame(frame);
}
