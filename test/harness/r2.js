// Keep the approved static reference independent of the live half-turn renderer.
import {writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {cubeProjection,cubeSvg} from "../../src/trainer/diagram.js";
import {pieceTrace} from "../../src/lab/guidance.js";
import {turnPointers} from "../../src/lab/guide-view.js";
import {lesson} from "../../src/lab/lesson.js";

function cone(tip,base,facing) {
  const [x,y]=tip.split(",").map(Number);
  const h=Math.abs(Number(base.split(",")[1])-y);
  // Tangents from the apex to the projected rim. Only the near cap is painted.
  const r=8*Math.abs(facing);
  const w=8*Math.sqrt(1-(r/h)**2), t=h-r*r/h;
  return `<g data-part="${facing>0?"from":"to"}" transform="translate(${x} ${y}) scale(1 ${Math.sign(facing)})">
    <path d="M0 0 L${-w} ${t} A8 ${r} 0 1 0 ${w} ${t} Z" stroke="white" stroke-width="3"/>
    <path d="M0 0 V${h+r} A8 ${r} 0 0 0 ${w} ${t} Z" fill="#5b21b6"/>
    ${facing>0?`<ellipse cy="${h}" rx="8" ry="${r}" fill="#a78bfa" stroke="white" stroke-width="1.5"/>`:""}
  </g>`;
}

function arc(points) {
  const d="M"+points.join("L");
  return `<g data-part="arc" fill="none"><path d="${d}" stroke="white" stroke-width="7"/>
    <path d="${d}" stroke="#7c3aed" stroke-width="3.5"/></g>`;
}

export function r2Scene(elevation) {
  const cube=lesson("daisy",0).cube.turn("F2");
  const view=[1.75,elevation,2.4];
  const {project,camera}=cubeProjection(view);
  const trace=pieceTrace(turnPointers(cube,{source:"DR",token:"R2"}));
  const points=trace.map(p=>project(p.center));
  // In these two views the 135° sample clears the silhouette. Split there
  // so the cube itself masks the far arc, including its white outline.
  const split=(points.length-1)*3/4;
  const [x,y]=points.at(-4).split(",").map(Number);
  const [u,v]=points.at(-6).split(",").map(Number);
  const body=cubeSvg(cube,{view,shadow:false,showCue:false});
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="295" viewBox="0 0 360 295" fill="#7c3aed">
    <g id="rear">${arc(points.slice(split))}
      <path data-part="arc" transform="translate(${x} ${y}) rotate(${Math.atan2(y-v,x-u)*180/Math.PI})"
        d="M7 0L-6 -6L-4 0L-6 6Z" stroke="white" stroke-width="1.4"/>
      ${cone(project([1,1.49,0]),points.at(-1),camera[1])}
    </g>
    <g data-part="cube">${body}</g>
    ${arc(points.slice(0,split+1))}
    ${cone(project([1,-1.49,0]),points[0],-camera[1])}
  </svg>`;
}

// Probe the topmost painted geometry at landmarks from the approved stills.
// Keep these independent of the renderer's projection and split point.
function inspect(svg) {
  document.head.replaceChildren();
  document.body.innerHTML=svg;
  const root=document.querySelector("svg");
  function sample(x,y) {
    const p=new DOMPoint(x,y).matrixTransform(root.getScreenCTM());
    return document.elementFromPoint(p.x,p.y)?.closest("[data-part]")?.dataset.part;
  }
  function read() {
    return {
      caps:[...root.querySelectorAll("ellipse")].map(e=>e.parentNode.dataset.part),
      tip:sample(226,56),side:sample(226,22),end:sample(204,16),
      front:sample(151,81)
    };
  }
  const actual=read();
  root.append(root.querySelector("#rear"));
  const overlay=read();
  root.prepend(root.querySelector("#rear"));
  root.querySelector('[data-part="to"]').append(root.querySelector("ellipse").cloneNode());
  return {actual,overlay,bothCaps:read()};
}

export async function checkR2(evaluate) {
  for(const elevation of [-1.7,-2.65]) {
    const svg=r2Scene(elevation);
    const {actual,overlay,bothCaps}=await evaluate(`(${inspect})(${JSON.stringify(svg)})`);
    const near=elevation===-1.7;
    function check(frame) {
      assert.deepEqual(frame.caps,["from"],"only From exposes its base");
      assert.equal(frame.front,"arc","front arc must remain visible");
      if(near) assert.equal(frame.side,"to","To side must remain visible");
      else assert.equal(frame.end,"cube","rear arc must disappear behind the top edge");
      assert.equal(frame.tip,"cube","To tip must be behind the cube");
    }
    check(actual);
    assert.throws(()=>check(overlay),near?/To tip/:/rear arc/);
    assert.throws(()=>check(bothCaps),/only From/);
    if(process.env.R2_STILLS) {
      await writeFile(`${process.env.R2_STILLS}/r2-${near?"standard":"lower"}.svg`,svg);
    }
  }
}
