import assert from "node:assert/strict";
import {checkGripCue,turn,checkRegrip,checkRestart,checkLift,checkObliqueGuide} from "./rules.js";

// Observe the DOM at 10 ms intervals on the harness clock. Stop at each
// completed guide so the normal browser audit can inspect its geometry.
async function untilGuide() {
  const stage=document.querySelector("#stage");
  const picture=document.querySelector("#cube svg");
  const start=performance.now();
  let camera,source,arrow;
  while(performance.now()-start<10000) {
    await window.advanceHarnessClock(1,10);
    const now=performance.now();
    if(picture!==document.querySelector("#cube svg")) camera??=now-10;
    if(stage.querySelector("#cube [data-pointer=source]")) source??=now;
    if(stage.querySelector("[data-head]")?.getClientRects().length) arrow??=now;
    if(stage.dataset.phase==="complete") {
      return {pause:camera-start,camera:source-camera,source:arrow-source,arc:now-arrow};
    }
  }
  throw new Error("Guide did not complete");
}

async function untilTurn() {
  const stage=document.querySelector("#stage"),root=document.querySelector("main");
  const start=performance.now(),before=root.dataset.board;
  let turn;
  while(performance.now()-start<10000) {
    await window.advanceHarnessClock(1,10);
    if(!stage.querySelector("[data-head]")?.getClientRects().length) turn??=performance.now();
    if(root.dataset.board!==before) return {hold:turn-start,turn:performance.now()-turn};
  }
  throw new Error("Turn did not complete");
}

export async function measureDemo(evaluate,inspect) {
  const steps=[];
  let previous=await inspect();
  for(let i=0;i<4;i++) {
    const timing=await evaluate("("+untilGuide.toString()+")()");
    const cue=await inspect();
    assert.equal(cue.guide.token,"R2");
    checkRegrip(previous,cue,"y'");
    const ratio=checkObliqueGuide(cue.faceAreas,cue.pointers,cue.depth);
    assert.ok(cue.arrow?.inside && cue.pointers.every(p=>p.visible));
    const finish=await evaluate("("+untilTurn.toString()+")()");
    const result=await inspect();
    checkLift(cue,result);
    previous=result;
    assert.equal(result.progress,(i+1)+"/4");
    const times={...timing,...finish};
    assert.ok(Object.values(times).every(n=>n>0),JSON.stringify(times));
    const {board,front,guide,pointers,arrow,depth,faceAreas}=cue;
    steps.push({times,ratio,visual:{board,front,guide,pointers,arrow,depth,faceAreas}});
  }
  return steps;
}

function summarize(steps) {
  return Array.from({length:4},(_,i)=>{
    const petal=i+1;
    const {pause,camera,turn,source,arc,hold}=steps[i].times;
    const guide=source+arc+hold;
    return {petal,pause,camera,guide,turn,total:pause+camera+guide+turn,still:pause+source+hold};
  });
}

export async function compareTempos(driver,inspect,width) {
  const {navigate,evaluate,tap}=driver;
  let reference;
  for(const [tempo,expected] of [
    ["default",[4180,2080,2080,2080]],
    ["normal",[4180,3180,3180,3180]],
    ["a",[4180,2630,2080,2080]],
    ["b",[4180,2080,2080,2080]]
  ]) {
    await navigate("lab/?mode=daisy"+(tempo==="default"?"":"&tempo="+tempo),"main[data-mode]");
    const initial=await inspect();
    const steps=await measureDemo(evaluate,inspect);
    const rows=summarize(steps);
    const total=rows.reduce((sum,row)=>sum+row.total,0);
    assert.equal(total,await evaluate("performance.now()"));
    if(width===390) {
      console.log("Daisy",tempo,total+" ms","minimum area ratio",Math.min(...steps.map(s=>s.ratio)).toFixed(3));
      console.table(rows);
    }
    assert.deepEqual(rows.map(row=>row.total),expected,tempo+" petal times (ms)");
    reference??=steps;
    for(const [i,step] of steps.entries()) {
      const base=reference[i];
      assert.deepEqual(step.visual,base.visual,"only timing may change");
      assert.equal(step.times.camera,base.times.camera);
      assert.equal(step.times.turn,base.times.turn);
      if(i===0) assert.deepEqual(step.times,base.times);
    }
    // An accelerated demo must not speed up the practice hint.
    await driver.advance(1,240);
    await tap("#practice");
    await driver.advance(2,500);
    checkRestart(initial,await inspect());
    await tap("#hint");
    // The early request precedes practice's automatic regrip. Follow the
    // explicit cue before timing the same 550 ms + 750 ms guide.
    const cue=await inspect();
    checkGripCue(cue,"y'");
    assert.deepEqual(cue.board,initial.board);
    assert.equal(cue.moves,0);
    await tap(`[data-move="y'"]`);
    await driver.advance(1,360);
    const aligned=await inspect();
    assert.deepEqual(aligned.board,turn(initial.board,"y'"));
    assert.equal(aligned.moves,1);
    await driver.advance(1,480);
    await driver.advance(1,550);
    assert.equal((await inspect()).arrow,null);
    await driver.advance(1,750);
    const hint=await inspect();
    assert.ok(hint.arrow && hint.pointers.every(p=>p.visible));
  }
}
