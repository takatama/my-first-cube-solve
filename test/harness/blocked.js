import assert from "node:assert/strict";
import {checkQuarterTrace,petals,turn} from "./rules.js";

// Verify the counterfactual using sticker cycles rather than the solver.
export async function checkBlocked(driver,inspect,before,token="R",source="FR",white="F",checkTarget) {
  const slot="U"+token[0];
  const {advance,evaluate}=driver;
  const read=async()=>{
    const frame=await inspect();
    assert.deepEqual(frame.board,before.board);
    assert.equal(frame.moves,before.moves);
    assert.equal(frame.canUndo,before.canUndo);
    if(checkTarget) await checkTarget(frame);
    assert.deepEqual(frame.suggestions,[]);
    assert.ok(!frame.grips.some(g=>g.lit));
    return frame;
  };
  const size=()=>evaluate(`(() => {
    const mark=document.querySelector("#cube [data-blocked-cross]");
    if(!mark) return 0;
    const r=mark.getBoundingClientRect();
    const box=document.querySelector('#cube [data-sticker="${slot}:U"]').getBoundingClientRect();
    if(Math.hypot(r.x+r.width/2-box.x-box.width/2,r.y+r.height/2-box.y-box.height/2)>1) return -1;
    const m=mark.getScreenCTM();
    return Math.abs(m.a*m.d-m.b*m.c)/(m.a*m.a+m.b*m.b+m.c*m.c+m.d*m.d)<.47 ? r.width : -1;
  })()`);
  if((await inspect()).note==="見やすい角度に移動中") await advance(1,500);
  const start=await read();
  assert.equal(start.guide.token,token);
  assert.equal(start.pointers.find(p=>p.kind==="source").at,source+":"+white);
  assert.equal(start.pointers.find(p=>p.kind==="destination").at,slot+":U");
  assert.equal(start.board[white][source],"W");
  assert.equal(start.board.U[slot],"W");
  assert.equal(petals(turn(start.board,token)).length,petals(start.board).length);
  assert.equal(start.arrow,null);
  await advance(1,925);
  const mid=await read();
  assert.ok(!mid.pointers.find(p=>p.kind==="destination").visible);
  await advance(1,375);
  const end=await read();
  assert.ok(end.pointers.every(p=>p.visible && p.main && p.inside));
  const geometry=k=>end.pointers.find(p=>p.kind===k).geometry;
  checkQuarterTrace(token,geometry("source"),geometry("destination"),mid.arrow.end);
  assert.equal(await size(),0);
  await advance(1,240);
  await read();
  const peak=await size();
  await advance(1,200);
  const settled=await size();
  assert.ok(settled>0 && peak>settled*1.1,"projected cross should settle at the occupied destination");
  await advance(1,400);
  assert.equal(await size(),settled);
  await read();
  await advance(1,400);
  assert.equal(await size(),0);
  return source==="FR" ? "blocked-front" : "blocked-rear";
}

// The lower view is covered by checkHalfDepth. During the tilt the two
// endpoints mirror one another across the horizontal center of the SVG.
export async function checkBlockedHalf({advance,evaluate},inspect,before) {
  await advance(1,480);
  const start=await inspect();
  assert.equal(start.guide?.token,"R2");
  assert.equal(start.board.D.DR,"W");
  assert.equal(start.board.U.UR,"W");
  assert.deepEqual(start.suggestions,[]);
  assert.equal(start.pointers.find(p=>p.kind==="source").at,"DR:D");
  assert.equal(start.pointers.find(p=>p.kind==="destination").visible,false);
  await advance(1,1300);
  const lower=await inspect();
  assert.ok(lower.depth && lower.arrow);
  const sample=()=>evaluate(`(() => {
    const svg=document.querySelector("#cube svg");
    const center=node=>{
      const b=node.getBBox(),m=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(node.getScreenCTM());
      return m.matrixTransform(svg.getScreenCTM().inverse());
    };
    const mark=svg.querySelector("[data-blocked-cross]");
    const sticker=svg.querySelector('[data-sticker="UR:U"]');
    const dest=svg.querySelector('[data-pointer="destination"]');
    const tip=dest.transform.baseVal.getItem(0).matrix;
    const paths=[...svg.querySelectorAll('[data-arc] path:nth-child(2)')];
    const base=dest.querySelector("ellipse");
    const segments=paths.map(p=>p.getAttribute("d").slice(1).split("L").map(x=>x.split(",").map(Number)));
    if(segments[0][0][0]<segments[1][0][0]) segments.reverse();
    const hit=(x,y)=>{
      const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
      const el=document.elementFromPoint(p.x,p.y);
      return el.closest("[data-pointer]")?.dataset.pointer ?? (el.closest("[data-arc]")?"arc":"cube");
    };
    return {board:JSON.parse(document.querySelector("main").dataset.board),
      points:[...segments[0],...segments[1].slice(1)],
      y:tip.f,x:tip.e,cap:!!base,inside:paths.every(p=>p.getBBox().y>3 && p.getBBox().y+p.getBBox().height<295),
      aligned:sticker && Math.hypot(center(sticker).x-tip.e,center(sticker).y-tip.f)<.2,
      samples:[hit(151,217),hit(226,242),hit(226,276)],
      cross:mark && [center(mark).x,center(mark).y,mark.getBoundingClientRect().width]};
  })()`);
  const radius=Math.hypot(1.75,2.4);
  for(let i=0;i<8;i++){
    await advance(1,60);
    const frame=await sample();
    assert.deepEqual(frame.board,before.board);
    assert.equal(frame.points.length,65);
    assert.ok(frame.inside);
    const t=(i+1)/8;
    const elevation=(2*t*t*(3-2*t)-1)*Math.atan2(1.7,radius);
    const expected=149-57*(1.49*Math.cos(elevation)-1.75/radius*Math.sin(elevation));
    assert.ok(Math.abs(frame.x-226)<.5 && Math.abs(frame.y-expected)<.1);
    // Independent circle in the right layer, projected at the measured tilt.
    for(let j=0;j<=64;j++){
      const a=j*Math.PI/64,z=2.23*Math.sin(a);
      const x=180+57*(2.4-1.75*z)/radius;
      const y=149+57*(2.23*Math.cos(a)*Math.cos(elevation)+(1.75+2.4*z)/radius*Math.sin(elevation));
      assert.ok(Math.hypot(frame.points[j][0]-x,frame.points[j][1]-y)<.1,"detached half arc");
    }
    assert.equal(frame.cross,null);
  }
  const top=await sample();
  assert.ok(top.aligned && top.cap);
  assert.deepEqual(top.samples,["arc","cube","source"]);
  await advance(1,220);
  const peak=await sample();
  await advance(1,200);
  const settled=await sample();
  assert.ok(Math.hypot(settled.cross[0]-top.x,settled.cross[1]-top.y)<.2);
  assert.ok(peak.cross[2]>settled.cross[2]*1.1);
  await advance(1,600);
  assert.deepEqual((await sample()).cross,settled.cross);
  await advance(1,150);
  await advance(1,480);
  assert.equal(await evaluate('document.querySelectorAll("[data-blocked-cross]").length'),0);
  const setup=await inspect();
  assert.deepEqual(setup.board,before.board);
  assert.equal(setup.moves,before.moves);
  assert.equal(setup.canUndo,before.canUndo);
  return "blocked-half";
}
