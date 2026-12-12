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
    sourceSticker:whiteSticker(cube,task.id),
    destination:whiteSticker(cube.apply(moves),task.id)
  };
}

export function edgeCamera(task,cube) {
  const {sourceSticker:[,white],destination:[pos]}=edgePointers(task,cube);
  const faces=white+pos;
  return [faces.includes("L")?-1.75:1.75,1.7,faces.includes("B")?-2.4:2.4];
}

// Resolve each cone tip in the common overlay, even if one is in the rear view.
function tip(stage,kind) {
  const node=stage.querySelector('[data-pointer="'+kind+'"]');
  if(!node) return null;
  const {e,f}=node.firstElementChild.transform.baseVal.getItem(0).matrix;
  const point=new DOMPoint(e,f).matrixTransform(node.ownerSVGElement.getScreenCTM());
  const bounds=stage.getBoundingClientRect();
  return [point.x-bounds.left,point.y-bounds.top];
}

// A partial quadratic Bézier keeps the arrowhead tangent to the growing line.
export function arrowPath([x,y],[u,v],progress) {
  const dx=u-x, dy=v-y, length=Math.hypot(dx,dy);
  const gap=Math.min(.18,9/length);
  const bend=Math.min(.18,28/length);
  const a=x+gap*dx, b=y+gap*dy;
  const cx=(x+u)/2-dy*bend, cy=(y+v)/2+dx*bend;
  const t=progress, s=1-t;
  const endX=s*s*a+2*s*t*cx+t*t*(u-gap*dx);
  const endY=s*s*b+2*s*t*cy+t*t*(v-gap*dy);
  return `M${a},${b} Q${s*a+t*cx},${s*b+t*cy} ${endX},${endY}`;
}

export function pointSequence(stage) {
  const overlay=stage.querySelector("#transfer");
  const paths=overlay.querySelectorAll("g path");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let frame, key, progress=0, from, to;

  function paint() {
    const visible=progress>0 && from && to;
    overlay.toggleAttribute("hidden",!visible);
    if(!visible) return;
    const d=arrowPath(from,to,progress);
    for(const path of paths) path.setAttribute("d",d);
  }
  function refresh() {
    from=tip(stage,"source");
    to=tip(stage,"destination");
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
