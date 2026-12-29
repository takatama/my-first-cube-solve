import test from "node:test";
import assert from "node:assert/strict";
import {Cube} from "../src/engine/cube.js";
import {finalCornersDone} from "../src/engine/conditions.js";
import {grids,readBoard} from "../src/scan/board.js";
import {plan,describe} from "../src/scan/plan.js";
import {withBrowser,until} from "./harness/browser.js";

const mixed=new Cube().apply("R U B2 L F' D U R2 F L2 B'");
test("face photographs use front/right/back/left/top/bottom and the instructed up direction",()=>{
  const right=grids(new Cube().turn("R"));
  assert.equal(right[0].join(""),"GGYGGYGGY");
  assert.equal(right[4].join(""),"WWGWWGWWG");
  assert.equal(right[5].join(""),"YYBYYBYYB");
  assert.equal(right[2].join(""),"WBBWBBWBB");
  assert.equal(readBoard(grids(mixed)).key,mixed.key);
});
test("reject bad counts, impossible flips, twists, mirror corners and odd permutations",()=>{
  const invalid=(indices,err)=>{
    const a=grids(new Cube());
    const vals=indices.map(([s,i])=>a[s][i]);
    indices.forEach(([s,i],j)=>a[s][i]=vals[(j+1)%vals.length]);
    assert.throws(()=>readBoard(a),err);
  };
  const bad=grids(mixed);bad[0][0]=bad[0][0]==="R"?"G":"R";
  assert.throws(()=>readBoard(bad),/９枚/);
  invalid([[0,1],[4,7]],/辺の向き/);
  invalid([[0,2],[4,8],[1,0]],/角の向き/);
  invalid([[1,0],[0,2]],/角が/);
  invalid([[0,1],[1,1]],/部品の位置/);
});
test("MirIS solves varied photographed states and every seek retains the exact board",()=>{
  let seed=9173;
  const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  assert.deepEqual(plan(new Cube()),[]);
  for(let i=0;i<120;i++){
    const cube=new Cube().apply(Array.from({length:25},()=>"URFDLB"[(next()>>>9)%6]+["","'","2"][(next()>>>8)%3]));
    let board=readBoard(grids(cube));
    for(const m of plan(board)){
      assert.equal(board.key,m.cube.key);
      assert.ok(describe(m.token));
      board=board.turn(m.token);
      assert.equal(board.key,m.after.key);
    }
    assert.ok(finalCornersDone(board));
  }
});
const paint={G:"#10a665",R:"#cf1630",B:"#154ed0",O:"#fd7618",W:"#eeede5",Y:"#f3da1e"};
test("photograph six simulated faces, edit, solve, seek, and preserve input across demo playback",async()=>{
  await withBrowser(async({navigate,evaluate,cdp,tap})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:740,deviceScaleFactor:1,mobile:true});
    await navigate("scan/","#grid button");
    const faces=grids(mixed);
    for(const face of faces){
      await evaluate(`(async()=>{
        const c=document.createElement("canvas");c.width=c.height=360;
        const ctx=c.getContext("2d");
        ${JSON.stringify(face)}.forEach((v,i)=>{
          ctx.fillStyle=(${JSON.stringify(paint)})[v];
          ctx.fillRect(i%3*120+4,Math.floor(i/3)*120+4,112,112);
        });
        const blob=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.85));
        const dt=new DataTransfer();
        dt.items.add(new File([blob],"face.jpg",{type:"image/jpeg"}));
        const input=document.querySelector("#file");
        input.files=dt.files;
        await input.onchange({target:input});
      })()`);
      await tap("#take");
      await tap("#next");
    }
    assert.equal(await evaluate('document.querySelector("#error").textContent'),"");
    assert.equal(await evaluate('document.querySelector("#position").max'),String(plan(mixed).length));
    assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth"));
    await tap("#one");
    await until(()=>evaluate('document.querySelector("#position").value==="1"'),"one move");
    await tap("#edit");
    await tap("#demo");
    await tap("#edit");
    await tap("#next");
    assert.equal(await evaluate('document.querySelector("#position").value'),"1");
    await evaluate('const slider=document.querySelector("#position");slider.value=slider.max;slider.dispatchEvent(new Event("input"))');
    assert.equal(await evaluate('document.querySelector("#instruction").textContent'),"６面そろった！");
    await tap("#edit");
    await tap("#palette button");
    await tap("#grid button");
    assert.equal(await evaluate('document.querySelector("#grid button").ariaLabel'),"1行1列 緑");
  },{virtual:false});
});

test("camera preview samples the live grid and releases the video track",async()=>{
  await withBrowser(async({navigate,evaluate,tap})=>{
    await navigate("scan/","#grid button");
    await evaluate(`
      const mock=document.createElement("canvas");
      mock.width=mock.height=360;
      const c=mock.getContext("2d");
      const timer=setInterval(()=>{
        c.fillStyle="#10a665";c.fillRect(0,0,360,360);
        c.fillStyle="#154ed0";c.fillRect(0,0,120,120);
      },40);
      const feed=mock.captureStream(25);
      navigator.mediaDevices.getUserMedia=async()=>feed;
    `);
    await tap("#camera");
    await until(()=>evaluate('document.querySelector("#photo").getContext("2d").getImageData(90,90,1,1).data[2]>180'),"camera ready");
    await tap("#take");
    assert.equal(await evaluate('clearInterval(timer);feed.getTracks()[0].readyState'),"ended");
    assert.equal(await evaluate('document.querySelector("#grid button").ariaLabel'),"1行1列 青");
    await tap("#rotate");
    assert.equal(await evaluate('document.querySelector("#grid button:nth-child(3)").ariaLabel'),"1行3列 青");
    await tap("#demo");
    await tap("#play");
    await until(()=>evaluate('document.querySelector("#position").value==="1"'),"auto play");
    await tap("#play");
    await tap("#prev");
    await tap("#edit");
  },{virtual:false});
});

test("scan shows the top center and stops on beat four even after a seek or a pause",async()=>{
  await withBrowser(async({navigate,evaluate,advance,cdp,tap})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:320,height:640,deviceScaleFactor:1,mobile:true});
    await navigate("scan/?demo=hand","#chapters option");
    const value=()=>evaluate('Number(document.querySelector("#position").value)');
    const first=await value();
    assert.ok(first>0);
    assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth"));
    await tap("#sound");
    await tap("#group");
    for(let beat=0;beat<4;beat++){
      await advance(4,50);
      assert.equal(await value(),first+beat);
      await advance(1,50);
      assert.equal(await value(),first+beat+1);
    }
    await tap("#prev");
    assert.equal(await evaluate('document.querySelector("#group").textContent'),"残り1手");
    await tap("#group");
    await advance(20,100);
    assert.equal(await value(),first+4);
    const moves=plan(new Cube().apply("R U2 B' D L F' U F2 D2 R' L U2 R2 B F U' D' L' B2 R"));
    const repeated=moves.findIndex(m=>m.hand?.repeats>1);
    assert.ok(repeated>0);
    const seek=i=>evaluate(`{const s=document.querySelector("#position");s.value=${i};s.dispatchEvent(new Event("input"))}`);
    await seek(repeated);
    await tap("#group");
    await advance(7,50);
    await tap("#play");
    await advance(60,100);
    assert.ok(await value()>repeated&&await value()<repeated+4);
    await tap("#group");
    await advance(65,100);
    assert.equal(await value(),repeated+4);
    await seek(0);
    assert.ok(await evaluate('document.querySelector("#group").disabled'));
    await tap("#edit");
    for(const [n,color] of [[1,"白"],[5,"青"],[6,"緑"]]){
      await tap("#faces button:nth-child("+n+")");
      assert.equal(await evaluate('document.querySelector("#topLabel").textContent'),"上面の中央は"+color);
    }
  });
});

test("the 168-move script uses the same four-beat clock, exact board and solved finish",async()=>{
  const {example168}=await import("../src/scan/example168.js");
  const {drawMove}=await import("../src/scan/render.js");
  const {advance}=await import("../src/scan/clock.js");
  const {cube,moves}=example168();
  assert.equal(cube.key,"WRGYOBWOGWBYGYGORWRGOYYRBOWBBRBRYYRGOYGWBORWBWGORGWYBO");
  assert.equal(moves.length,168);
  const ctx=new Proxy({},{get:(o,k)=>o[k]??(()=>{})});
  const canvas={width:540,height:540,getContext:()=>ctx};
  let board=cube;
  for(const m of moves){
    assert.equal(m.cube.key,board.key);
    drawMove(canvas,board,m,.5);
    board=board.turn(m.token);
    assert.equal(m.after.key,board.key);
  }
  assert.equal(board.key,new Cube().key);
  for(const piece of ["BO","BOW"])assert.match(moves[33].cube.locate(piece),/U/);
  assert.equal(moves[139].token,"F2");
  assert.equal(moves[167].token,"F2");
  for(const speed of [.5,1,1.5,2]){
    let n=29,progress=0,elapsed=0;
    for(;n<33;elapsed+=17){
      const next=advance(moves[n],"group",progress,17,speed);
      progress=next.progress;
      if(next.landed)assert.equal(next.stop,++n===33);
      assert.ok(elapsed<2100);
    }
    assert.ok(elapsed>=1000/speed && elapsed<1000/speed+17);
  }
});

test("the authored extraction is seekable without replacing the camera input",async()=>{
  await withBrowser(async({navigate,advance,tap,evaluate})=>{
    await navigate("scan/?demo=168&move=29","#chapters option");
    await tap("#sound");
    await tap("#group");
    await advance(20,50);
    assert.equal(await evaluate('document.querySelector("#position").value'),"33");
    await tap("#edit");
    assert.equal(await evaluate('document.querySelector("#next").textContent'),"次の面へ");
  });
});
