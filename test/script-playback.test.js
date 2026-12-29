import test from "node:test";
import assert from "node:assert/strict";
import {cube171,script171} from "../src/reel/lessons/script171.js";
import {sequence} from "../src/engine/hands.js";
import {stickerGeometry} from "../src/engine/cube.js";
import {stage} from "../script/revisions.js";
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

test("mobile silent cut plays all scenes, pauses, seeks, restarts and returns to the script",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap,advance})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:800,deviceScaleFactor:1,mobile:true});
    await navigate("script/?play=46","#player[open]");
    const current=()=>evaluate('document.querySelector("#cardNo").textContent');
    const time=()=>evaluate('document.querySelector("#timeline").valueAsNumber');
    assert.equal(await current(),"#46");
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
        if(document.querySelector("#toggle").textContent==="もう一度")break;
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
