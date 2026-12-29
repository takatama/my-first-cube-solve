import test from "node:test";
import assert from "node:assert/strict";
import {Cube} from "../src/engine/cube.js";
import {timeline} from "../src/reel/timeline.js";
import {loadFilm} from "../src/reel/film.js";
import {track} from "../src/reel/lessons/film168.js";
import {withBrowser,until} from "./harness/browser.js";

test("a different edit can hold or retime the same moves without changing a landing",()=>{
  const cube=new Cube(),actions=[{tokens:["U","R"]}];
  const a=timeline(cube,actions,[[0,[0,15],[15,30]]],2);
  const b=timeline(cube,actions,[[0,[0,15],[45,60]]],2);
  assert.equal(a.at(1).cube.key,b.at(2).cube.key);
  assert.equal(b.at(1).cube.key,cube.turn("U").key);
  assert.throws(()=>timeline(cube,actions,[[0,[0,15],[14,30]]],2),/timing/);
  assert.throws(()=>timeline(cube,actions,[[0,[0,15]]],2),/count/);
});

test("film 168 keeps every landing, the side-by-side replays and the final solve on arbitrary seeks",async()=>{
  const film=await loadFilm("168");
  const at=t=>film.frame(t).state;
  let cube=at(0).cube;
  assert.equal(cube.key,"WRGYOBWOGWBYGYGORWRGOYYRBOWBBRBRYYRGOYGWBORWBWGORGWYBO");
  const moves=track.scenes.flatMap(s=>s.moves);
  assert.equal(moves.length,168);
  for(const {at:start,end,token} of moves){
    const mid=at((start+end)/2);
    assert.equal(mid.token,token);
    assert.equal(mid.cube.key,cube.key);
    cube=cube.turn(token);
    assert.equal(at(end).cube.key,cube.key);
  }
  assert.equal(at(film.duration).cube.key,new Cube().key);
  for(const t of [166.3,93]){
    assert.deepEqual(at(t).review.sides.map(s=>s.left),[true,false]);
    assert.equal(at(t).cube.key,at(t+.95).cube.key);
  }
  assert.equal(at(288.6).cube.piece("UFR"),"GRY");
  assert.equal(at(288.6).cube.sticker("DFR","D"),"Y");
});

test("play and seek the alternative film in the main Japanese player",async()=>{
  await withBrowser(async({navigate,evaluate,tap,advance})=>{
    await navigate("ja/?trial=168&t=92","canvas");
    await until(()=>evaluate('!!document.querySelector("canvas").onclick || document.querySelector("#play").textContent==="音声再読込"'),"recording loaded");
    assert.equal(await evaluate('document.querySelector("#play").textContent'),"再生");
    assert.equal(await evaluate('document.querySelector("input").max'),"360.7");
    await tap("#play");
    await advance(3,100);
    assert.equal(await evaluate('document.querySelector("#play").textContent'),"停止");
    for(const t of [360.7,166.3,93,66]){
      await evaluate(`{const s=document.querySelector("input");s.value=${t};s.dispatchEvent(new Event("input"))}`);
      assert.equal(await evaluate('document.querySelector("output").textContent'),t.toFixed(1)+" / 360.7秒");
    }
  });
});
