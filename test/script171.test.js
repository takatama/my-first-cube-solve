import test from "node:test";
import assert from "node:assert/strict";
import {Cube,CORNERS} from "../src/engine/cube.js";
import {STEPS,U_EDGES,workSlots} from "../src/engine/conditions.js";
import {cube171,script171} from "../src/reel/lessons/script171.js";
import {withBrowser} from "./harness/browser.js";

const boards=[cube171];
for(const row of script171)for(const t of row.tokens)boards.push(boards.at(-1).turn(t));

test("the read-through reaches seven real milestones and keeps one grip after white goes up",()=>{
  let n=0;
  for(const [i,step] of STEPS.entries()){
    for(const row of script171.filter(r=>r.step===i+1)){
      assert.doesNotMatch(row.title+row.voice,/です|ます|ピース|スロット|エッジ|コーナー|センタ(?!ー)|組/);
      for(const p of row.focus)assert.ok(boards[n].locate(p),p);
      n+=row.tokens.length;
    }
    assert.ok(step.end(boards[n],"GR"),step.id);
  }
  assert.equal(n,171);
  assert.equal(boards[n].key,new Cube().key);
  for(const b of boards.slice(113))assert.deepEqual([b.center("U"),b.center("F")],["W","G"]);
});

test("the spoken decisions are true on the demonstration board",()=>{
  assert.equal(boards[1].sticker("FR","F"),"W");
  assert.equal(boards[4].sticker("UR","U"),"W");
  assert.equal(boards[5].sticker("UR","U"),"O");
  for(const n of [7,10,12,15])assert.ok(boards[n].isPlaced("UF")===false && boards[n].sticker("UF","F")===boards[n].center("F"));
  assert.deepEqual([16,31,52,75].map(n=>workSlots(boards[n]).filter(s=>s.solved).length),[0,1,2,3]);
  assert.equal(boards[32].locate("BO"),"FR");
  assert.equal(boards[32].locate("BOW"),"DFR");
  assert.equal(boards[53].sticker("UFR","U"),"W");
  assert.equal(boards[75].sticker("FR","F"),"Y");
  assert.equal(boards[79].piece("FR"),"GR");
  assert.equal(boards[84].sticker("LF","F"),"Y");
  assert.equal(boards[84].sticker("UL","U"),"Y");
  assert.notEqual(boards[85].sticker("UL","U"),"Y");
  const matches=n=>U_EDGES.filter(p=>boards[n].isSolved(p));
  assert.deepEqual(matches(90),["UF","UB"]);
  assert.deepEqual(matches(100),["UF","UL"]);
  assert.equal(boards[101].locate("RY"),"UL");
  assert.equal(boards[101].locate("BY"),"UB");
  assert.equal(boards[113].piece("UFR"),"GRW");
  assert.equal(boards[119].piece("UFR"),"BRY");
  assert.deepEqual([119,124].map(n=>boards[n].sticker("DF","F")+boards[n].sticker("DR","R")),["RB","OG"]);
  assert.equal(boards[132].sticker("DFR","D"),"Y");
  assert.equal(boards[132].piece("DFR"),"BOY");
  assert.equal(boards[132].piece("UFR"),"GOY");
  assert.equal(boards[136].piece("DFR"),"GOY");
  assert.equal(boards[136].sticker("DFR","D"),"Y");
  assert.deepEqual(CORNERS.filter(p=>!boards[142].isSolved(p)),["UFR","DBL"]);
  assert.equal(boards[152].sticker("DFR","D"),"W");
  assert.equal(boards[169].sticker("DFR","D"),"Y");
});

test("read-through opens at the false finish and replays the four turns on a phone",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap,advance})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:774,deviceScaleFactor:1,mobile:true});
    await navigate("script/#c75","#c90");
    assert.equal(await evaluate("document.body.scrollWidth"),375);
    const pixels=()=>evaluate('document.querySelector("#c75 canvas").toDataURL()');
    const before=await pixels();
    await tap("#c75 button");
    await advance(6,3200);
    assert.notEqual(await pixels(),before);
  });
});

test("the split pair comes out one column at a time without changing the first pair",()=>{
  const {cube,tokens}=script171[33].example(boards[32]);
  const locations=b=>["BO","BOW"].map(p=>b.locate(p));
  assert.deepEqual(locations(cube),["FR","DLF"]);
  const first=cube.apply(tokens.slice(0,4));
  assert.deepEqual(locations(first),["UB","DLF"]);
  assert.deepEqual(locations(first.turn(tokens[4])),["UL","DFR"]);
  const both=cube.apply(tokens);
  assert.deepEqual(locations(both),["UL","UFR"]);
  assert.ok(workSlots(both).find(s=>s.id==="GO").solved);
  assert.deepEqual(locations(boards[36]),["UB","UFR"]);
});

test("the third pair stops only when the tracked white sticker faces down at a four-turn boundary",()=>{
  const row=script171[41];
  assert.equal(row.follow,"W");
  assert.match(row.voice,/白が下を向くまで/);
  assert.doesNotMatch(row.title+row.voice,/[0-9０-９一二三四]+[回組]/);
  for(let n=4;n<=row.tokens.length;n+=4){
    const b=boards[53+n],p=b.locate("BRW");
    assert.equal(p.includes("D") && b.sticker(p,"D")==="W",n===row.tokens.length);
  }
});
