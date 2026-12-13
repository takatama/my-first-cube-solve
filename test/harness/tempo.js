import assert from "node:assert/strict";
import {checkRestart,checkLift,checkObliqueGuide} from "./rules.js";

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
    if(stage.querySelector("#transfer:not([hidden])")) arrow??=now;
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
    if(!stage.querySelector("#transfer:not([hidden])")) turn??=performance.now();
    if(root.dataset.board!==before) return {hold:turn-start,turn:performance.now()-turn};
  }
  throw new Error("Turn did not complete");
}

export async function measureDemo(evaluate,inspect) {
  const steps=[];
  for(let i=0;i<8;i++) {
    const timing=await evaluate("("+untilGuide.toString()+")()");
    const cue=await inspect();
    const ratio=checkObliqueGuide(cue.faceAreas,cue.pointers);
    assert.ok(cue.arrow?.inside && cue.pointers.every(p=>p.visible));
    const finish=await evaluate("("+untilTurn.toString()+")()");
    const result=await inspect();
    checkLift(cue,result);
    assert.equal(result.progress,Math.floor((i+1)/2)+"/4");
    const times={...timing,...finish};
    assert.ok(Object.values(times).every(n=>n>0),JSON.stringify(times));
    const {board,front,guide,pointers,arrow,faceAreas}=cue;
    steps.push({times,ratio,visual:{board,front,guide,pointers,arrow,faceAreas}});
  }
  return steps;
}

function summarize(steps) {
  return Array.from({length:4},(_,i)=>{
    const petal=i+1;
    const a=steps[2*i].times,b=steps[2*i+1].times;
    const sum=key=>a[key]+b[key];
    const pause=sum("pause"),camera=sum("camera"),turn=sum("turn");
    const source=sum("source"),arc=sum("arc"),hold=sum("hold");
    const guide=source+arc+hold;
    return {petal,pause,camera,guide,turn,total:pause+camera+guide+turn,still:pause+source+hold};
  });
}

export async function compareTempos(driver,inspect,width) {
  const {navigate,evaluate,tap}=driver;
  let reference;
  for(const [tempo,expected] of [
    ["default",[7360,6360,6360,6360]],
    ["a",[7360,5260,4160,4160]],
    ["b",[7360,4160,4160,4160]]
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
      if(i<2) assert.deepEqual(step.times,base.times);
    }
    // An accelerated demo must not speed up the practice hint.
    await tap("#practice");
    checkRestart(initial,await inspect());
    await tap("#hint");
    await driver.advance(1,480);
    await driver.advance(1,550);
    assert.equal((await inspect()).arrow,null);
    await driver.advance(1,750);
    const hint=await inspect();
    assert.ok(hint.arrow && hint.pointers.every(p=>p.visible));
  }
}
