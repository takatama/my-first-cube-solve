import {guide,complete} from "./lesson.js";
import {faceNormals} from "../engine/cube.js";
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
    // Seed 0 has four white stickers facing down. The two quarter turns
    // for each edge are one continuous half turn in the demonstration.
    const {source}=guide(task,cube,0);
    const face=source[1];
    const token=face+"2";
    const after=cube.turn(token);
    const destination=after.locate(cube.piece(source));
    const hint={source,destination,token};
    // Both ends of the white sticker's path cannot face the viewer at once.
    // Follow the other sticker of the same edge on the turning face.
    if(!manual) hint.pointers={sourceSticker:[source,face],destination:[destination,face],moves:[token]};
    const [x,,z]=faceNormals[face];
    const below=manual ? camera : [x+.36*z,-.38,z-.36*x];
    const above=manual ? camera : [below[0],.72,below[2]];
    phase(480,()=>{
      show(cube,below,hint);
      phase(1700,()=>{
        clear();
        phase(900,finishTurn,t=>draw(below,token,t));
      });
    },t=>{ if(!manual) draw(orbitView(camera,below,t)); });

    function finishTurn() {
      cube=after;
      const done=complete(task,cube);
      show(cube,below,null,done);
      phase(480,()=>{
        camera=above;
        show(cube,camera,null,done);
        if(!done) phase(500,next);
      },t=>{ if(!manual) draw(orbitView(below,above,t)); });
    }
  }
  phase(1500,next);
  return ()=>cancelAnimationFrame(frame);
}
