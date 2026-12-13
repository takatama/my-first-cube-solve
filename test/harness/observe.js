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
    const [pos,f]=node.dataset.at.split(":");
    let target,face;
    if(node.dataset.pointer==="destination" && !svg.querySelector('[data-sticker="'+node.dataset.at+'"]')) {
      // Read the upper rim from the plastic behind the visible side sticker.
      const side=svg.querySelector('[data-sticker="'+pos+":"+pos[1]+'"]');
      const body=side.previousElementSibling.getAttribute("d");
      const edges=[...body.matchAll(/(?:M|Q[-.\d]+,[-.\d]+ )([-.\d]+),([-.\d]+) L([-.\d]+),([-.\d]+)/g)]
        .map(match=>match.slice(1).map(Number))
        .map(([a,b,c,d])=>[(a+c)/2,(b+d)/2]);
      target=edges.sort((a,b)=>a[1]-b[1])[0];
      const [x,y]=center("D:D");
      face=[360-x,298-y];
    } else {
      target=center(node.dataset.at);
      face=center(f+":"+f);
    }
    const bounds=document.querySelector("#stage").getBoundingClientRect();
    const matrix=svg.getScreenCTM();
    const point=new DOMPoint(...target).matrixTransform(matrix);
    const screen=[point.x-bounds.x,point.y-bounds.y];
    const origin=new DOMPoint(180,149).matrixTransform(matrix);
    const faceCenter=new DOMPoint(...face).matrixTransform(matrix);
    const radius=[faceCenter.x-origin.x,faceCenter.y-origin.y];
    const cap=node.querySelector("[data-watch-cone] path:last-child").getBoundingClientRect();
    const base=cap.width ? [cap.x+cap.width/2-bounds.x,cap.y+cap.height/2-bounds.y] : null;
    return {screen,radius,base,scale:matrix.a,tip:[marker.e,marker.f],target,outward:[rotation.c,rotation.d],face};
  }
  function inside(node) {
    const box=node.getBoundingClientRect(),svg=node.ownerSVGElement.getBoundingClientRect();
    return box.left>=svg.left && box.right<=svg.right && box.top>=svg.top && box.bottom<=svg.bottom;
  }
  const pointers=[...document.querySelectorAll("#stage [data-pointer]")].map(node=>({
    geometry:node.querySelector("[data-watch-cone]") ? pointerGeometry(node) : null,
    color:getComputedStyle(node.querySelector("[data-watch-cone] path") ?? node).fill,
    inside:inside(node),kind:node.dataset.pointer,at:node.dataset.at,cone:Boolean(node.querySelector("[data-watch-cone]")),
    visible:getComputedStyle(node).display!=="none",main:Boolean(node.closest("#cube"))
  }));
  const line=document.querySelector("#transfer g path[marker-end]");
  const xy=({x,y})=>[x,y];
  function cubeOutline() {
    const svg=document.querySelector("#cube svg");
    const matrix=line.getScreenCTM().inverse().multiply(svg.getScreenCTM());
    return [...svg.querySelectorAll(":scope > path:not([data-sticker])")].flatMap(path=>
      [...path.getAttribute("d").matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([,x,y])=>
        xy(new DOMPoint(+x,+y).matrixTransform(matrix))));
  }
  const arrow=line.getClientRects().length ? {
    outline:mode==="daisy" && token?.endsWith("2") ? cubeOutline() : undefined,
    inside:inside(line),
    length:line.getTotalLength(), path:line.getAttribute("d"),
    color:getComputedStyle(line).stroke,
    headColor:getComputedStyle(document.querySelector("#arrowhead path")).fill,
    head:line.getAttribute("marker-end"),
    start:xy(line.getPointAtLength(0)),
    end:xy(line.getPointAtLength(line.getTotalLength()))
  } : null;
  const selected=document.querySelector("#faces [aria-pressed=true]")?.dataset.face;
  const layer=[...document.querySelectorAll("#stage [data-layer]")].map(node=>node.dataset.layerSticker);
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
  const front=[...document.querySelectorAll("#cube [data-sticker]")].map(s=>s.dataset.sticker).sort();
  const canUndo=!document.querySelector("#undo").disabled;
  const upperEdges={};
  if(mode==="daisy" && !document.querySelector("#demo").hidden) {
    for(const sticker of document.querySelectorAll('#cube [data-sticker$=":U"]')) {
      const {x,y,width,height}=sticker.getBoundingClientRect();
      const bounds=document.querySelector("#stage").getBoundingClientRect();
      upperEdges[sticker.dataset.sticker]=[x+width/2-bounds.x,y+height/2-bounds.y];
    }
  }
  return {front,upperEdges,canUndo,mode,pointers,arrow,obscured,selected,layer,previews,board:JSON.parse(board),busy:busy==="true",moves:Number(moves),done:done==="true",
    progress:document.querySelector("#progress").textContent,note,stickers,
    guide:source || destination || token ? {source:source ?? at("source"),destination:destination ?? at("destination"),token}:null,
    width:innerWidth,height:innerHeight,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],boxes};
}
export const observe=evaluate=>evaluate("("+read.toString()+")()");

// During a turn the sticker IDs still name the pre-turn positions.
export const movingCone=evaluate=>evaluate(`(() => {
  const cone=document.querySelector("#cube [data-pointer=source]");
  if(!cone) return null;
  const svg=cone.ownerSVGElement;
  const sticker=svg.querySelector('[data-sticker="'+cone.dataset.at+'"]');
  const cap=cone.querySelector("[data-watch-cone] path:last-child").getBoundingClientRect();
  const stage=document.querySelector("#stage").getBoundingClientRect();
  const bounds=svg.getBoundingClientRect();
  return {white:sticker.dataset.color==="W",
    inside:cap.left>=bounds.left && cap.right<=bounds.right && cap.top>=bounds.top && cap.bottom<=bounds.bottom,
    base:[cap.x+cap.width/2-stage.x,cap.y+cap.height/2-stage.y]};
})()`);
