import test from "node:test";
import assert from "node:assert/strict";
import {cube171,script171} from "../src/reel/lessons/script171.js";
import {sequence} from "../src/engine/hands.js";
import {stickerGeometry} from "../src/engine/cube.js";
import {stage} from "../script/revisions.js";
import {loadFilm} from "../src/reel/film.js";
import {withBrowser} from "./harness/browser.js";

test("yellow cross highlights only the center and four yellow edge stickers throughout each move",()=>{
  let start=cube171;
  for(const row of script171){
    const moves=sequence(start,row.tokens);
    if(row.step===4){
      const s={...row,start,moves};
      for(let i=0;i<=moves.length;i++){
        const {tone,cube,attention}=stage(s,i);
        assert.equal(attention.bright.length,5);
        for(const {position:p,face:f} of stickerGeometry){
          const yellow=cube.sticker(p,f)==="Y";
          if(cube.piece(p).includes("Y"))assert.equal(tone(p,f),yellow&&p.length<=2?"focus":"dim");
          if(p===f && !yellow)assert.equal(tone(p,f),"built");
        }
      }
      if(row.number===47){
        assert.equal(start.key,"YGRWBOYOGRGYYBWRWGWOWBYRGOOBBRYOBRYBGYRRWGYOGWGOWOBWBR");
        const {tone}=stage(s,0);
        for(const key of ["UU","ULU","UFU","UBB","FRF"])assert.equal(tone(key.slice(0,-1),key.at(-1)),"focus");
        for(const key of ["UFRU","FRR","DFRR"])assert.equal(tone(key.slice(0,-1),key.at(-1)),"dim");
        assert.equal(tone("DL","D"),"built");
      }
    }
    start=start.apply(row.tokens);
  }
});

test("mobile Midnight film plays all scenes, pauses, seeks, restarts and returns to the script",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap,advance})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:800,deviceScaleFactor:1,mobile:true});
    await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:`
      Object.defineProperty(AudioContext.prototype,"currentTime",{get:()=>performance.now()/1000});
      AudioContext.prototype.getOutputTimestamp=()=>({
        contextTime:performance.now()/1000,performanceTime:performance.now()
      });`});
    await navigate("script/?play=46","#player[open]");
    const current=()=>evaluate('document.querySelector("#cardNo").textContent');
    const time=()=>evaluate('document.querySelector("#timeline").valueAsNumber');
    assert.equal(await current(),"#46");
    await tap("#toggle");
    await advance(1,300);
    await tap("#toggle");
    const saved=await time();
    await advance(3,500);
    assert.equal(await time(),saved);
    await tap("#later");
    assert.equal(await current(),"#47");
    await tap("#earlier");
    assert.equal(await current(),"#46");
    await evaluate('document.querySelector("#timeline").value=0;document.querySelector("#timeline").dispatchEvent(new Event("input"))');
    assert.equal(await current(),"#1");
    await tap("#toggle");
    const seen=await evaluate(`(async()=>{
      const seen=new Set(),d=document.querySelector("#player");
      for(let i=0;i<900;i++){
        await advanceHarnessClock(1,500);
        seen.add(document.querySelector("#cardNo").textContent);
        if(d.scrollWidth>d.clientWidth || d.scrollHeight>d.clientHeight)return "overflow";
        if(document.querySelector("#toggle").textContent==="再生")break;
      }
      return [...seen]
    })()`);
    assert.deepEqual(seen,script171.map(s=>s.tour?"導入":"#"+s.number));
    assert.equal(await current(),"#90");
    await tap("#toggle");
    assert.equal(await current(),"#1");
    await tap("#exitPlayer");
    assert.equal(await evaluate('document.querySelector("#player").open'),false);
  });
});

test("171 inherits Midnight on every landing, comparison, beat and finish",async()=>{
  const film=await loadFilm("171");
  const at=t=>film.frame(t).state;
  const scene=n=>film.scenes.find(s=>s.number===n);
  const moves=film.scenes.flatMap(s=>s.moves);
  assert.equal(moves.length,171);
  let board=cube171;
  for(const m of moves){
    const frame=film.frame((m.at+m.end)/2);
    assert.ok(frame.night);
    assert.equal(frame.state.matte,"D1d");
    assert.equal(frame.state.token,m.token);
    assert.equal(frame.state.cube.key,board.key);
    assert.equal(at(m.end-1e-12).token,m.token);
    board=board.turn(m.token);
    assert.equal(at(m.end).cube.key,board.key);
  }
  assert.ok(Object.values(board.snapshot()).every(face=>new Set(Object.values(face)).size===1));
  for(const n of [26,30]){
    const s=scene(n);
    for(const m of s.moves){
      assert.equal(m.length,1);
      const state=at(m.at+.5);
      assert.ok(state.cue>0);
      assert.equal(state.rhythm.left,n===30);
      assert.equal(state.rhythm.age,m.hand.beat+.5);
    }
  }
  for(const n of [38,40,54]){
    const t=scene(n).reviewAt;
    assert.ok(film.frame(t).aside);
    const sides=at(t+1.1).review.sides;
    assert.deepEqual(sides.map(s=>s.camera[0]),[-34,34]);
    assert.ok(sides.every(s=>s.fraction>0 && s.fraction<1));
    assert.equal(at(t).cube.key,at(t+2.3).cube.key);
  }
  assert.ok(at(scene(21).start).attention.destinations.length);
  assert.equal(at(scene(32).landing).pair.age,0);
  assert.equal(at(scene(47).start).attention.bright.length,5);
  assert.ok(film.frame(scene(51).moves[0].at).pickup);
  assert.equal(at(scene(62).landing).overhead,true);
  assert.equal(at(scene(63).moves[4].at).exchange,1);
  assert.equal(at(scene(87).moves[0].at).limit,"right");
  assert.equal(at(scene(89).landing).clearAge,0);
  let previous=at(0).camera;
  for(let i=1;i<film.duration*10;i++){
    const camera=at(i/10).camera;
    assert.ok(Math.abs(camera[1])<=48);
    assert.ok(Math.abs((camera[0]-previous[0]+900)%360-180)<19,"yaw jump at "+i/10);
    assert.ok(Math.abs(camera[1]-previous[1])<16,"pitch jump at "+i/10);
    previous=camera;
  }
});

test("script preview and Japanese reel match the export canvas, including mid-turn and split screens",async()=>{
  const film=await loadFilm("171");
  const times=[...film.scenes.filter(s=>s.slow).map(s=>s.moves[1].at+.55),
    ...film.scenes.filter(s=>s.comparison).map(s=>s.reviewAt+1.1),
    film.frame(0).goals.at(-1)+.4];
  await withBrowser(async({navigate,evaluate})=>{
    // Keep exact pixels inside the browser to avoid giant failure messages.
    for(const [path,slider,canvas] of [["script/?play=1","#timeline","#screen"],["ja/?trial=171","input","canvas"]]){
      await navigate(path,path.startsWith("script")?"#player[open]":'input[max="'+film.duration+'"]');
      const matches=await evaluate(`(async()=>{
        const {loadFilm}=await import("/src/reel/film.js");
        const {drawLessonFrame}=await import("/src/reel/render.js");
        const film=await loadFilm("171");
        const reference=document.createElement("canvas");
        reference.width=1080;reference.height=1920;
        reference.hidden=true;document.body.append(reference);
        const canvas=document.querySelector("${canvas}"),slider=document.querySelector("${slider}");
        return ${JSON.stringify(times)}.every(t=>{
          slider.value=t;slider.dispatchEvent(new Event("input"));
          drawLessonFrame(reference,film.frame(t));
          return canvas.toDataURL()===reference.toDataURL();
        });
      })()`);
      assert.ok(matches,path);
    }
  });
});

test("local edits change the shared scene without leaking into clean exports",async()=>{
  const edits=new Map([["c4",{display:{title:"確認",voice:"白",lights:[
    {position:"U",face:"U",at:0,after:"dim"}]}}]]);
  const film=await loadFilm("171",edits),t=film.scenes.find(s=>s.number===4).start;
  const frame=film.frame(t);
  assert.equal(frame.subtitle,"白");
  assert.equal(frame.state.title,"確認");
  assert.equal(frame.state.attention.overrides.get("U:U"),"dim");
  assert.notEqual((await loadFilm("171")).frame(t).state.title,"確認");
});
