import {faceNormals,stickerGeometry} from "../engine/cube.js";
import {guide,complete} from "./lesson.js";
import {guideView,turnPointers} from "./guide-view.js";
import {orbitView,cubeProjection} from "../trainer/diagram.js";

// Pan just enough during the turn to bring the arriving white sticker
// to the midpoint of the target cubie's currently visible upper rim.
function arrivalShift([position,face],layer,start,end) {
  const {point,normal}=stickerGeometry.find(s=>s.position===position && s.face===face);
  const rim=point.map((v,i)=>v+.48*normal[i]+.475*layer[i]);
  const sticker=point.map((v,i)=>v+.49*normal[i]);
  const project=(view,p)=>cubeProjection(view).project(p).split(",").map(Number);
  const to=project(end,sticker);
  return project(start,rim).map((v,i)=>v-to[i]);
}

// Playback owns one pending frame. The lesson's immutable starting cube is
// shared with practice, but turns only replace the local playback cube.
export function demonstrate(task,initialView,manual,{show,draw,clear}) {
  let cube=task.cube, camera=initialView, frame, pan=[0,0];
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
    // The intermediate cube is used only to look ahead.
    const middle=cube.turn(first.token);
    const second=guide(task,middle,1);
    const pair=/^[FRBL]$/.test(first.token) && second?.token===first.token && second.source===first.destination;
    const hint=pair ? {...first,token:first.token+"2",destination:second.destination} : first;
    const startRoute=!manual && turnPointers(cube,first);
    let target=startRoute && guideView(startRoute,camera);
    let end;
    if(pair && target) {
      const normal=faceNormals[first.token];
      target=target.map((v,i)=>normal[i] || Math.sign(v)*(i===1 ? .16 : .10));
      end=target.map((v,i)=>i===1?-v:v);
      const route=turnPointers(cube,hint);
      hint.pointers={...route,endView:end,arrivalShift:arrivalShift(route.destination,normal,target,end)};
    } else if(target) hint.pointers=startRoute;
    const offset=hint.pointers?.arrivalShift ?? [0,0];
    const framing=t=>offset.map(v=>(t-.5)*v);
    phase(480,()=>{
      if(target) camera=target;
      show(cube,camera,hint,false,framing(0));
      phase(1700,()=>{
        clear();
        phase(pair?1200:500,()=>{
          if(end) camera=end;
          cube=cube.turn(hint.token);
          const done=complete(task,cube);
          pan=framing(1);
          show(cube,camera,null,done,pan);
          if(!done) phase(500,next);
          else if(end) {
            // Once the white sticker has landed, show all four petals.
            const top=camera.map((v,i)=>i===1 ? .8 : v);
            phase(500,()=>show(cube,top,null,true),
              t=>draw(orbitView(camera,top,t),null,0,pan.map(v=>v*(1-t))));
          }
        },t=>draw(end?orbitView(camera,end,t):camera,hint.token,t,framing(t)));
      });
    },t=>{ if(target) draw(orbitView(camera,target,t),null,0,pan.map((v,i)=>v*(1-t)-offset[i]*t/2)); });
  }
  phase(1500,next);
  return ()=>cancelAnimationFrame(frame);
}
