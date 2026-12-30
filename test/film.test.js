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

test("168 preserves completed work and follows the same physical stickers through all four beats",async()=>{
  const {frame}=await loadFilm("168");
  const {stickerGeometry}=await import("../src/engine/cube.js");
  function ids({cube,assembled}){
    const result=new Set();
    for(const {position:p,face:f} of stickerGeometry){
      if(assembled.has(p+":"+f))result.add(cube.piece(p)+":"+cube.sticker(p,f));
    }
    return result;
  }
  let groups=0;
  for(const scene of track.scenes){
    for(const m of scene.moves){
      if(m.hand?.beat!==0)continue;
      const expected=ids(frame(m.at).state);
      const index=scene.moves.indexOf(m);
      for(const turn of scene.moves.slice(index,index+4).reverse()){
        const s=frame((turn.at+turn.end)/2).state;
        assert.deepEqual(ids(s),expected,"scene "+scene.id+" beat "+turn.hand.beat);
      }
      groups++;
    }
  }
  assert.equal(groups,31);
  const pairs=frame(151).state;
  for(const k of ["DF:F","DR:R","DL:L","DB:B","BL:B","BL:L","DBL:D","DBL:B","DBL:L","LF:L","LF:F","DLF:D","DLF:L","DLF:F"])
    assert.ok(pairs.assembled.has(k),k);
  assert.ok(!pairs.assembled.has("FR:F"));
  const yellow=frame(198).state;
  assert.ok(yellow.assembled.has("UR:U"));
  assert.ok(!yellow.assembled.has("UB:U"));
  assert.ok(!yellow.attention.bright.includes("UB:U"));
});

test("camera retains side area throughout 168 and shows three readable faces for both exchanges",async()=>{
  const film=await loadFilm("168");
  const exchanges=new Set();
  for(let i=0;i<film.duration*30;i++){
    const s=film.frame(i/30).state;
    const [yaw,pitch]=s.camera.map(a=>a*Math.PI/180);
    // Projected area of a unit face under the renderer's orthographic camera.
    const top=Math.sin(pitch),front=Math.cos(yaw)*Math.cos(pitch),right=Math.sin(yaw)*Math.cos(pitch);
    assert.ok(Math.abs(top)<=.75,"steep pitch at "+i/30);
    if(s.exchange>=0){
      exchanges.add(s.id);
      assert.ok(Math.min(top,front,right)>.35,"hidden exchange face at "+i/30);
    }
    if(s.overhead)assert.ok(top>.60 && front>.60,"unreadable destination at "+i/30);
  }
  assert.equal(exchanges.size,2);
});

test("the exchange overlay leaves the built area brighter than unrelated stickers",async()=>{
  const {drawCube}=await import("../src/visual/cube.js");
  const {frame}=await loadFilm("168");
  const shades=[];
  const ctx=new Proxy({
    fill(){
      const overlay=/^rgba\(0,13,44,([\d.]+)\)$/.exec(this.fillStyle);
      if(overlay)shades.push(Number(overlay[1]));
    }
  },{get:(o,k)=>o[k]??(()=>{})});
  drawCube(ctx,frame(212.6).state,0);
  assert.equal(shades.length,27);
  assert.ok(shades.some(v=>v<.04),"missing target");
  assert.ok(shades.filter(v=>v>=.04 && v<.26).length>=12,"lost assembled area");
  assert.ok(shades.some(v=>v>.5),"missing contrast");
});
