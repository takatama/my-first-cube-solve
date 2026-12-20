import assert from "node:assert/strict";
import {checkQuarterTrace,petals,turn} from "./rules.js";

// Verify the counterfactual using sticker cycles rather than the solver.
export async function checkBlocked(driver,inspect,before) {
  const {advance,evaluate}=driver;
  const read=async()=>{
    const frame=await inspect();
    assert.deepEqual(frame.board,before.board);
    assert.equal(frame.moves,before.moves);
    assert.equal(frame.canUndo,before.canUndo);
    assert.deepEqual(frame.suggestions,[]);
    assert.ok(!frame.grips.some(g=>g.lit));
    return frame;
  };
  const size=()=>evaluate(`(() => {
    const mark=document.querySelector("#cube [data-blocked-cross]");
    if(!mark) return 0;
    const r=mark.getBoundingClientRect();
    const box=document.querySelector('#cube [data-sticker="UR:U"]').getBoundingClientRect();
    if(Math.hypot(r.x+r.width/2-box.x-box.width/2,r.y+r.height/2-box.y-box.height/2)>1) return -1;
    const m=mark.getScreenCTM();
    return Math.abs(m.a*m.d-m.b*m.c)/(m.a*m.a+m.b*m.b+m.c*m.c+m.d*m.d)<.47 ? r.width : -1;
  })()`);
  if((await inspect()).note==="見やすい角度に移動中") await advance(1,500);
  const start=await read();
  assert.equal(start.guide.token,"R");
  assert.equal(start.pointers.find(p=>p.kind==="source").at,"FR:F");
  assert.equal(start.pointers.find(p=>p.kind==="destination").at,"UR:U");
  assert.equal(start.board.F.FR,"W");
  assert.equal(start.board.U.UR,"W");
  assert.equal(petals(turn(start.board,"R")).length,petals(start.board).length);
  assert.equal(start.arrow,null);
  await advance(1,925);
  const mid=await read();
  assert.ok(!mid.pointers.find(p=>p.kind==="destination").visible);
  await advance(1,375);
  const end=await read();
  assert.ok(end.pointers.every(p=>p.visible && p.main && p.inside));
  const geometry=k=>end.pointers.find(p=>p.kind===k).geometry;
  checkQuarterTrace("R",geometry("source"),geometry("destination"),mid.arrow.end);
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
}
