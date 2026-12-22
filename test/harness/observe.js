import {inferTurn} from "./rules.js";

// Serialize plain observations so rules can also run on saved traces.
function read() {
  const root=document.querySelector("main");
  const {mode,board,busy,moves,done}=root.dataset;
  const stickers=[...document.querySelectorAll("#cube [data-sticker],#flip [data-sticker]")].map(s=>[s.dataset.sticker,s.dataset.color,getComputedStyle(s).fill]);
  const marker=kind=>document.querySelector('[data-piece-mark="'+kind+'"]')?.dataset.markedSticker.split(":")[0];
  const source=marker("source"), destination=marker("destination");
  const note=document.querySelector("#note").textContent;
  const token=note.match(/（([A-Za-z]+['2]?)）/)?.[1];
  function pointerGeometry(node) {
    const marker=node.firstElementChild.transform.baseVal.getItem(0).matrix;
    const rotation=node.firstElementChild.transform.baseVal.getItem(1).matrix;
    const svg=node.ownerSVGElement;
    function center(id) {
      const {x,y,width,height}=svg.querySelector('[data-sticker="'+id+'"]').getBBox();
      return [x+width/2,y+height/2];
    }
    const f=node.dataset.at.split(":")[1];
    const box=svg.querySelector('[data-sticker="'+node.dataset.at+'"]').getBoundingClientRect();
    const bounds=document.querySelector("#stage").getBoundingClientRect();
    const screen=[box.x+box.width/2-bounds.x,box.y+box.height/2-bounds.y];
    const origin=new DOMPoint(180,149).matrixTransform(svg.getScreenCTM());
    const faceCenter=new DOMPoint(...center(f+":"+f)).matrixTransform(svg.getScreenCTM());
    const radius=[faceCenter.x-origin.x,faceCenter.y-origin.y];
    const cap=node.querySelector("[data-watch-cone] path:last-child").getBoundingClientRect();
    const base=cap.width ? [cap.x+cap.width/2-bounds.x,cap.y+cap.height/2-bounds.y] : null;
    return {screen,radius,base,side:f,faceScreen:[faceCenter.x-bounds.x,faceCenter.y-bounds.y],tip:[marker.e,marker.f],target:center(node.dataset.at),outward:[rotation.c,rotation.d],
      face:center(f+":"+f)};
  }
  function inside(node) {
    const box=node.getBoundingClientRect(),svg=node.ownerSVGElement.getBoundingClientRect();
    return box.left>=svg.left && box.right<=svg.right && box.top>=svg.top && box.bottom<=svg.bottom;
  }
  const svg=document.querySelector("#cube svg");
  const head=svg.querySelector("[data-head]");
  function halfGeometry(node) {
    const m=node.transform.baseVal.getItem(0).matrix;
    return {tip:[m.e,m.f]};
  }
  const pointers=[...document.querySelectorAll("#stage [data-pointer]")].map(node=>({
    geometry:head ? halfGeometry(node) : node.querySelector("[data-watch-cone]") ? pointerGeometry(node) : null,
    color:getComputedStyle(node.querySelector("[data-watch-cone] path") ?? node).fill,
    inside:inside(node),kind:node.dataset.pointer,at:node.dataset.at,cone:Boolean(head ? node.querySelector("path") : node.querySelector("[data-watch-cone]")),
    visible:getComputedStyle(node).display!=="none",main:Boolean(node.closest("#cube"))
  }));
  const line=document.querySelector("#transfer g path[marker-end]");
  const xy=({x,y})=>[x,y];
  let arrow=line.getClientRects().length ? {
    inside:inside(line),
    length:line.getTotalLength(), path:line.getAttribute("d"),
    color:getComputedStyle(line).stroke,
    headColor:getComputedStyle(document.querySelector("#arrowhead path")).fill,
    head:line.getAttribute("marker-end"),
    start:xy(line.getPointAtLength(0)),
    end:xy(line.getPointAtLength(line.getTotalLength()))
  } : null;
  let depth=head ? {phase:document.querySelector("#stage").dataset.phase} : null;
  if(depth?.phase==="complete") {
    const parts=[...svg.querySelectorAll("[data-arc],[data-pointer]")];
    const matrix=svg.getScreenCTM();
    function sample(x,y) {
      const p=new DOMPoint(x,y).matrixTransform(matrix);
      const hit=document.elementFromPoint(p.x,p.y);
      return hit.closest("[data-pointer]")?.dataset.pointer ??
        (hit.closest("[data-arc]") ? "arc" : hit.closest("[data-sticker]") ? "cube" : null);
    }
    const path=side=>svg.querySelector('[data-arc="'+side+'"] path:nth-child(2)');
    const points=side=>path(side).getAttribute("d").slice(1).split("L").map(pair=>pair.split(",").map(Number));
    const box=svg.getBoundingClientRect();
    depth={...depth,
      samples:[sample(151,81),sample(226,56),sample(226,22)],
      caps:[...svg.querySelectorAll("[data-pointer] ellipse")].map(n=>n.parentNode.dataset.pointer),
      tips:Object.fromEntries(pointers.map(p=>[p.kind,p.geometry.tip])),
      points:[...points("front"),...points("rear").slice(1)],
      headPosition:[head.transform.baseVal.getItem(0).matrix.e,head.transform.baseVal.getItem(0).matrix.f],
      heading:head.transform.baseVal.getItem(1).angle,
      inside:parts.every(n=>{
        const b=n.getBoundingClientRect(),pad=3.5*matrix.a;
        return b.top-pad>=box.top && b.bottom+pad<=box.bottom && b.left-pad>=box.left && b.right+pad<=box.right;
      })
    };
    arrow={inside:depth.inside,color:getComputedStyle(path("front")).stroke,headColor:getComputedStyle(head).fill};
  }
  const selected=document.querySelector("#faces [aria-pressed=true]")?.dataset.face;
  const layer=[...document.querySelectorAll("#stage [data-layer]")].map(node=>node.dataset.layerSticker);
  const layerOutlines=document.querySelectorAll("#stage [data-layer]:not([data-sticker])").length;
  const layerOpacity=selected ? [...document.querySelectorAll("#stage [data-sticker]")].map(s=>
    [s.dataset.sticker,Number(getComputedStyle(s).opacity)]) : [];
  function arcGeometry(button) {
    const path=button.querySelector("[data-turn-arc] path");
    if(!path) return null;
    const face=button.dataset.move[0];
    const box=button.querySelector('[data-sticker="'+face+':'+face+'"]').getBBox();
    const points=path.getAttribute("d").match(/-?[\d.]+,-?[\d.]+/g).map(s=>s.split(",").map(Number));
    return [points[0],points.at(-1)].map(([x,y])=>[x-box.x-box.width/2,y-box.y-box.height/2]);
  }
  const previews=[...document.querySelectorAll("#turns button")].map(b=>({
    disabled:b.disabled, move:b.dataset.move, cue:b.querySelector("[data-cue]")?.dataset.direction,
    geometry:arcGeometry(b),arc:b.querySelector("[data-turn-arc]")?.dataset.turnArc,
    triangles:b.querySelectorAll("polygon").length,
    stickers:[...b.querySelectorAll("[data-sticker]")].map(n=>[n.dataset.sticker,n.dataset.color])
  }));
  const at=kind=>pointers.find(p=>p.kind===kind)?.at.split(":")[0];
  const boxes=[...document.querySelectorAll("button,select")].filter(b=>b.getClientRects().length).map(b=>{
    const {x,y,width:w,height:h}=b.getBoundingClientRect();
    const hit=[.2,.5,.8].every(u=>[.2,.5,.8].every(v=>b.contains(document.elementFromPoint(x+w*u,y+h*v))));
    return {id:b.id||(b.dataset.face?"face-"+b.dataset.face:b.closest("#turns")?"turn-"+[...b.parentNode.children].indexOf(b):b.dataset.move),x,y,w,h,hit};
  });
  const flip=document.querySelector("#flip").getBoundingClientRect();
  const obscured=pointers.length>0 && [...document.querySelectorAll("#cube svg > path")].some(path=>{
    const rect=path.getBoundingClientRect();
    return rect.right>flip.left && rect.bottom>flip.top;
  });
  const projection=[...document.querySelectorAll("#cube [data-sticker]")].map(n=>{
    const {x,y,width,height}=n.getBoundingClientRect();
    return [n.dataset.sticker,x,y,width,height];
  });
  const front=[...document.querySelectorAll("#cube [data-sticker]")].map(s=>s.dataset.sticker).sort();
  // Sample the painted paths, not axis-aligned bounding boxes. An oblique
  // sticker can have a large bounding box even when almost edge-on.
  const faceAreas={};
  if(mode==="daisy" && pointers.length) {
    for(const path of document.querySelectorAll("#cube [data-sticker]")) {
      const id=path.dataset.sticker;
      if(id.length!==3) continue;
      const length=path.getTotalLength();
      const matrix=path.getScreenCTM();
      const points=Array.from({length:48},(_,i)=>path.getPointAtLength(i*length/48).matrixTransform(matrix));
      faceAreas[id[0]]=Math.abs(points.reduce((area,p,i)=>{
        const q=points[(i+1)%points.length];
        return area+p.x*q.y-p.y*q.x;
      },0))/2;
    }
  }
  const canUndo=!document.querySelector("#undo").disabled;
  const highlighted=b=>b.getClientRects().length && getComputedStyle(b).backgroundColor==="rgb(255, 220, 113)";
  const row=id=>[...document.querySelectorAll(id+" button")].filter(b=>b.getClientRects().length)
    .sort((a,b)=>{
      // Narrow screens wrap the six choices onto two rows.
      const first=a.getBoundingClientRect(),second=b.getBoundingClientRect();
      return first.top-second.top || first.left-second.left;
    });
  const faceRow=row("#faces").map(b=>[b.dataset.face,b.innerText.trim()]);
  const buttonColors=Object.fromEntries(row("#faces").map(b=>[b.dataset.face,getComputedStyle(b.querySelector("i")).backgroundColor]));
  const centerX={};
  for(const p of document.querySelectorAll("#cube [data-sticker]")) {
    if(p.dataset.sticker.length!==3) continue;
    const box=p.getBoundingClientRect();
    centerX[p.dataset.sticker[0]]=box.left+box.width/2;
  }
  const grips=row("#grips").map(b=>({move:b.dataset.move,label:b.innerText.trim(),lit:Boolean(highlighted(b))}));
  const suggestions=[...document.querySelectorAll("#faces button,#turns button")]
    .filter(highlighted)
    .map(b=>b.dataset.face || b.dataset.move);
  const seed=Number(new URL(location.href).searchParams.get("seed"));
  const reverse=document.querySelector("#flip small").textContent==="表を見る";
  return {seed,reverse,projection,buttonColors,centerX,faceRow,grips,suggestions,depth,front,faceAreas,canUndo,mode,pointers,arrow,obscured,selected,layer,layerOutlines,layerOpacity,previews,board:JSON.parse(board),busy:busy==="true",moves:Number(moves),done:done==="true",
    progress:document.querySelector("#progress").textContent,note,stickers,
    guide:source || destination || token || (mode==="daisy" && pointers.length) ? {source:source ?? at("source"),destination:destination ?? at("destination"),token}:null,
    width:innerWidth,height:innerHeight,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],boxes};
}
export async function observe(evaluate) {
  const frame=await evaluate("("+read.toString()+")()");
  const g=frame.guide;
  if(g?.source && g.destination && !g.token) g.token=inferTurn(g.source,g.destination);
  return frame;
}
