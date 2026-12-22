import test from "node:test";
import assert from "node:assert/strict";
import {turn,petals} from "./harness/rules.js";
import {shots,goals,scene,duration} from "../lab/reel/score.js";
import {music,rate} from "../lab/reel/music.js";

test("reel follows a continuous solve through both goals",()=>{
  let board=scene(0).cube.snapshot(),last=0;
  for(const shot of shots){
    assert.ok(shot.start>=last && shot.end>shot.start);
    assert.deepEqual(scene(shot.start).cube.snapshot(),board);
    board=turn(board,shot.token);
    assert.deepEqual(scene(shot.end).cube.snapshot(),board);
    last=shot.end;
  }
  const flower=scene(goals[0]).cube.snapshot();
  assert.equal(petals(flower).length,4);
  assert.equal(board.D.D,"W");
  for(const side of "FRBL"){
    assert.equal(board.D["D"+side],"W");
    assert.equal(board[side]["D"+side],board[side][side]);
  }
  for(const [i,t] of goals.entries()){
    assert.equal(scene(t-.01).count,i);
    assert.equal(scene(t).count,i+1);
    assert.deepEqual(scene(t).cube.snapshot(),scene(t+1).cube.snapshot());
  }
  const pcm=music();
  assert.equal(pcm.length,duration*rate);
  assert.ok(pcm.every(x=>Math.abs(x)<1) && pcm.some(x=>x>.1));
});

import {withBrowser,until} from "./harness/browser.js";
test("reel controls, playback and deterministic seeking at each phone size",async()=>{
  await withBrowser(async({cdp,navigate,tap,evaluate})=>{
    for(const [width,height] of [[320,568],[375,620],[390,844]]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:true});
      await navigate("lab/reel/?width="+width,"canvas");
      await until(()=>evaluate('!!document.querySelector("#play").onclick'),"player ready");
      assert.ok(await evaluate("document.body.scrollHeight<=innerHeight && document.body.scrollWidth<=innerWidth"));
      await tap("#play");
      await until(()=>evaluate('Number(document.querySelector("input").value)>.1'),"playing");
      await tap("#play");
      await until(()=>evaluate('document.querySelector("#play").textContent==="再生"'),"paused");
      await tap("#mute");
      await until(()=>evaluate('document.querySelector("#mute").textContent==="消音中"'),"muted");
      assert.ok(await evaluate(`(()=>{
        const s=document.querySelector("input");
        const seek=t=>{
          s.value=t;s.dispatchEvent(new Event("input"));
          return document.querySelector("canvas").toDataURL();
        };
        const a=seek(5.6),b=seek(12);
        return a!==b && a===seek(5.6);
      })()`));
      await tap("#reset");
      await until(()=>evaluate('document.querySelector("input").value==="0"'),"reset");
    }
  },{virtual:false});
});
