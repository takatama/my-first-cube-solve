import {cubeProjection,lessonConeHeight} from "../trainer/diagram.js";

function cone(tip,base,facing,kind,at) {
  const [x,y]=tip.split(",").map(Number);
  const h=Math.abs(Number(base.split(",")[1])-y);
  // Tangents from the apex to the projected rim. Only the near cap is painted.
  const r=8*Math.abs(facing);
  const w=8*Math.sqrt(1-(r/h)**2), t=h-r*r/h;
  return `<g data-pointer="${kind}" data-at="${at.join(":")}" fill="#7c3aed" transform="translate(${x} ${y}) scale(1 ${Math.sign(facing)})">
    <path d="M0 0 L${-w} ${t} A8 ${r} 0 1 0 ${w} ${t} Z" stroke="white" stroke-width="3"/>
    <path d="M0 0 V${h+r} A8 ${r} 0 0 0 ${w} ${t} Z" fill="#5b21b6"/>
    ${facing>0?`<ellipse cy="${h}" rx="8" ry="${r}" fill="#a78bfa" stroke="white" stroke-width="1.5"/>`:""}
  </g>`;
}

function arc(side) {
  return `<g data-arc="${side}" fill="none"><path stroke="white" stroke-width="7"/>
    <path stroke="#7c3aed" stroke-width="3.5"/></g>`;
}

// Only for the four congruent, fixed Daisy views. At 135° the entire
// stroke clears the silhouette, so the cube can mask the remaining arc.
export function halfGuide(svg,view,trace,{sourceSticker,destination}) {
  const {project,camera}=cubeProjection(view);
  const points=trace.map(p=>project(p.center));
  const tip=({center,normal})=>project(center.map((v,i)=>v-lessonConeHeight*normal[i]));
  const last=points.length-1, split=last*3/4;
  svg.insertAdjacentHTML("afterbegin",arc("rear")+cone(tip(trace.at(-1)),points.at(-1),camera[1],"destination",destination));
  svg.insertAdjacentHTML("beforeend",arc("front")+cone(tip(trace[0]),points[0],-camera[1],"source",sourceSticker));
  const front=svg.querySelector('[data-arc="front"]');
  const rear=svg.querySelector('[data-arc="rear"]');
  rear.insertAdjacentHTML("beforeend",'<path data-head fill="#7c3aed" d="M7 0L-6 -6L-4 0L-6 6Z" stroke="white" stroke-width="1.4"/>');
  const head=rear.lastElementChild;
  function paint(group,segment) {
    group.style.display=segment.length>1 ? "" : "none";
    for(const path of group.querySelectorAll("path:not([data-head])"))
      path.setAttribute("d",segment.length ? "M"+segment.join("L") : "");
  }
  return progress=>{
    const end=Math.ceil(progress*last);
    paint(front,points.slice(0,Math.min(end,split)+1));
    paint(rear,points.slice(split,end+1));
    const index=Math.max(1,Math.min(end,last-3));
    (index>split ? rear : front).append(head);
    const [x,y]=points[index].split(",").map(Number);
    const [u,v]=points[Math.max(0,index-2)].split(",").map(Number);
    head.setAttribute("transform",`translate(${x} ${y}) rotate(${Math.atan2(y-v,x-u)*180/Math.PI})`);
  };
}
