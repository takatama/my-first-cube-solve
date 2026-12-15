import {defaultGuideTiming} from "./guidance.js";
import {flowers,complete} from "./lesson.js";
import {turnPointers,liftView} from "./guide-view.js";
import {orbitView} from "../trainer/diagram.js";

// Only the explanation and the pause before the next cue vary. Keep the
// original camera and face rotation durations even for repeated examples.
const normal={...defaultGuideTiming,hold:400,pause:500};
const medium={source:400,arc:600,hold:300,pause:350};
const quick={source:250,arc:450,hold:200,pause:200};

function timingFor(tempo,count) {
  if(count===0) return normal;
  if(tempo==="a") return count===1 ? medium : quick;
  return tempo==="normal" ? normal : quick;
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
    const count=flowers(cube).length;
    const timing=timingFor(tempo,count);
    const regrip=count>0 && !manual;
    const face=manual ? "FRBL"[count] : "F";
    const hint={source:"D"+face,destination:"U"+face,token:face+"2"};
    const ready=regrip ? cube.turn("y'") : cube;
    const route=!manual && turnPointers(ready,hint);
    const target=route && liftView(face);
    if(target) hint.pointers={...route,timing,half:true};
    phase(480,()=>{
      cube=ready;
      if(target) camera=target;
      show(cube,camera,hint);
      phase(timing.source+timing.arc+timing.hold,()=>{
        clear();
        phase(500,()=>{
          cube=cube.turn(hint.token);
          const done=complete(task,cube);
          if(!done) {
            show(cube,camera,null);
            return phase(timingFor(tempo,flowers(cube).length).pause,next);
          }
          // Keep the same two side faces in sight while revealing the top.
          const result=manual ? camera : [camera[0],-camera[1],camera[2]];
          const finish=()=>show(cube,result,null,true);
          if(manual || reduced.matches) return finish();
          show(cube,camera,null,true);
          phase(480,finish,t=>draw(orbitView(camera,result,t)));
        },t=>draw(camera,hint.token,t));
      });
    },t=>{
      if(regrip) draw(camera,"y'",t);
      else if(target) draw(orbitView(camera,target,t));
    });
  }
  phase(1500,next);
  return ()=>cancelAnimationFrame(frame);
}
