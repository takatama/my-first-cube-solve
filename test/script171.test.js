import test from "node:test";
import assert from "node:assert/strict";
import {Cube,CORNERS} from "../src/engine/cube.js";
import {STEPS,U_EDGES,workSlots} from "../src/engine/conditions.js";
import {cube171,script171} from "../src/reel/lessons/script171.js";
import {withBrowser} from "./harness/browser.js";

const boards=[cube171];
const landings=new Map();
for(const row of script171){
  for(const t of row.tokens)boards.push(boards.at(-1).turn(t));
  landings.set(row.number,boards.length-1);
}
// A setup turn in an earlier lesson must not shift every subsequent check.
const after=number=>boards[landings.get(number)];

test("the read-through reaches seven real milestones and keeps one grip after white goes up",()=>{
  let n=0;
  for(const [i,step] of STEPS.entries()){
    for(const row of script171.filter(r=>r.step===i+1)){
      assert.doesNotMatch(row.title+row.voice,/です|ます|ピース|エッジ|コーナー|センタ(?!ー)|組/);
      if(!row.tour)assert.doesNotMatch(row.title+row.voice,/スロット/);
      for(const p of row.focus)assert.ok(p.length===1?"UDFBRL".split("").some(f=>boards[n].center(f)===p):boards[n].locate(p),p);
      n+=row.tokens.length;
    }
    assert.ok(step.end(boards[n],"GR"),step.id);
  }
  assert.equal(n,171);
  assert.equal(boards[n].key,new Cube().key);
  for(const b of boards.slice(landings.get(65)))assert.deepEqual([b.center("U"),b.center("F")],["W","G"]);
});

test("the spoken decisions are true on the demonstration board",()=>{
  assert.equal(boards[1].sticker("FR","F"),"W");
  assert.equal(boards[4].sticker("UR","U"),"W");
  assert.equal(boards[5].sticker("UR","U"),"O");
  for(const n of [7,10,12,15])assert.ok(boards[n].isPlaced("UF")===false && boards[n].sticker("UF","F")===boards[n].center("F"));
  assert.deepEqual([20,32,40,46].map(n=>workSlots(after(n)).filter(s=>s.solved).length),[0,1,2,3]);
  assert.equal(after(33).locate("BO"),"FR");
  assert.equal(after(33).locate("BOW"),"DFR");
  assert.equal(after(41).sticker("UFR","U"),"W");
  assert.equal(after(46).sticker("FR","F"),"Y");
  assert.equal(after(49).piece("FR"),"GR");
  assert.equal(after(52).sticker("LF","F"),"Y");
  assert.equal(after(52).sticker("UL","U"),"Y");
  assert.notEqual(after(53).sticker("UL","U"),"Y");
  const matches=n=>U_EDGES.filter(p=>after(n).isSolved(p));
  assert.deepEqual(matches(55),["UF","UB"]);
  assert.deepEqual(matches(61),["UF","UL"]);
  assert.equal(after(62).locate("RY"),"UL");
  assert.equal(after(62).locate("BY"),"UB");
  assert.equal(after(65).piece("UFR"),"GRW");
  assert.equal(after(71).piece("UFR"),"BRY");
  assert.deepEqual([71,73].map(n=>after(n).sticker("DF","F")+after(n).sticker("DR","R")),["RB","OG"]);
  assert.equal(after(75).sticker("DFR","D"),"Y");
  assert.equal(after(75).piece("DFR"),"BOY");
  assert.equal(after(75).piece("UFR"),"GOY");
  assert.equal(after(77).piece("DFR"),"GOY");
  assert.equal(after(77).sticker("DFR","D"),"Y");
  assert.deepEqual(CORNERS.filter(p=>!after(80).isSolved(p)),["UFR","DBL"]);
  assert.equal(after(85).sticker("DFR","D"),"W");
  assert.equal(after(87).sticker("DFR","D"),"Y");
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
  const {cube,tokens}=script171.find(r=>r.number===34).example(after(33));
  const locations=b=>["BO","BOW"].map(p=>b.locate(p));
  assert.deepEqual(locations(cube),["FR","DLF"]);
  const first=cube.apply(tokens.slice(0,4));
  assert.deepEqual(locations(first),["UB","DLF"]);
  assert.deepEqual(locations(first.turn(tokens[4])),["UL","DFR"]);
  const both=cube.apply(tokens);
  assert.deepEqual(locations(both),["UL","UFR"]);
  assert.ok(workSlots(both).find(s=>s.id==="GO").solved);
  assert.deepEqual(locations(after(34)),["UB","UFR"]);
});

test("the third pair stops only when the tracked white sticker faces down at a four-turn boundary",()=>{
  const row=script171.find(r=>r.number===42);
  assert.equal(row.follow,"W");
  assert.match(row.voice,/白が下を向くまで/);
  assert.doesNotMatch(row.title+row.voice,/[0-9０-９一二三四]+[回組]/);
  for(let n=4;n<=row.tokens.length;n+=4){
    const b=boards[landings.get(41)+n],p=b.locate("BRW");
    assert.equal(p.includes("D") && b.sticker(p,"D")==="W",n===row.tokens.length);
  }
});

test("the second petal stays in view until it lands and the separate underside example rejoins the flower",async()=>{
  const {review}=await import("../scripts/learner-review.js");
  const cards=review(script171,cube171);
  for(const c of cards.slice(3,5)){
    assert.deepEqual(c.focus,["BW"]);
    assert.equal(c.ring,"W");
    assert.equal(c.view,1);
    assert.deepEqual(c.findings,[]);
  }
  assert.equal(cards[3].start.sticker("DF","F"),"W");
  assert.equal(cards[4].start.sticker("LF","F"),"W");
  assert.equal(cards[4].end.sticker("UL","U"),"W");
  const {cube,tokens}=cards[8].example(cards[8].start);
  assert.equal(cube.sticker("DL","D"),"W");
  assert.notEqual(cube.sticker("UL","U"),"W");
  assert.equal(cube.turn(tokens[0]).sticker("LF","F"),"W");
  assert.equal(cube.apply(tokens).key,cards[9].start.key);
});

test("the first pair is taught before exceptions, and alternatives use real boards",async()=>{
  const {review}=await import("../scripts/learner-review.js");
  const cards=review(script171,cube171);
  assert.deepEqual(cards.find(c=>c.number===21).focus,["G","O"]);
  assert.deepEqual(cards.find(c=>c.number===22).focus,["GOW"]);
  const c=cards.find(c=>c.number===32),example=c.example(c.start);
  assert.equal(c.shownPair,true);
  assert.ok(example.cube.isSolved("DLF"));
  assert.equal(example.cube.locate("GO"),"UF");
  assert.equal(example.cube.apply(example.tokens).key,cards.find(c=>c.number===31).start.key);
  assert.deepEqual(review([{...example,step:3}],example.cube,c.shownPair)[0].findings,[]);
  const last=cards.find(c=>c.number===83).example();
  assert.deepEqual(CORNERS.filter(p=>!last.cube.isSolved(p)).sort(),["DFR","DLF"]);
  for(const p of last.focus)assert.ok(last.cube.locate(p).includes("D"));
  assert.deepEqual(cards.flatMap(c=>c.findings).filter(([r])=>["action","branch","prerequisite"].includes(r)),[]);
});

test("a phone can follow the second petal and look around a stationary board",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap,advance})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:774,deviceScaleFactor:1,mobile:true});
    await navigate("script/#c4","#c90");
    const pixels=id=>evaluate(`document.querySelector("#c${id} canvas").toDataURL()`);
    await tap("#c4 figure button");
    await advance(6,1000);
    assert.ok(await pixels(4)===await pixels(5));
    assert.equal(await evaluate('document.querySelector("#c6")'),null);
    await tap("#c5 figure button");
    await advance(6,1000);
    assert.ok(await pixels(4)!==await pixels(5));
    assert.equal(await evaluate('document.querySelector("#c10-example").closest("details").open'),false);
    await navigate("script/?demo#c10-example","#c90");
    assert.equal(await evaluate('document.querySelector("#c10-example").closest("details").open'),true);
    await evaluate('document.querySelector("#c24").scrollIntoView()');
    await tap("#c24 figure button");
    await advance(6,1000);
    assert.ok(await pixels(24)===await pixels(25));
    for(const n of [56,81]){
      await evaluate(`document.querySelector("#c${n}").scrollIntoView()`);
      const before=await pixels(n);
      await tap("#c"+n+" figure button:last-child");
      await tap("#c"+n+" figure button");
      await advance(8,1800);
      const after=await pixels(n);
      assert.ok(after!==before);
      await tap("#c"+n+" figure button");
      await advance(8,1800);
      assert.ok(await pixels(n)===after);
    }
  });
});

test("the three destinations lead to the selected slot without moving the cube or naming pairs early",async()=>{
  const {tourAngle}=await import("../src/reel/lessons/view171.js");
  const intro=script171.find(r=>r.tour);
  assert.deepEqual(intro.tokens,[]);
  assert.deepEqual([0,.5,1].map(t=>(tourAngle(t)[0]+360)%360),[213,147,33]);
  const first=script171.find(r=>r.step===3 && /ペア/.test(r.title+r.voice));
  assert.equal(first.number,29);
  assert.ok(after(26).isSolved("DFR"));
  assert.equal(after(26).locate("GO"),"UF");
});

test("show where the pair belongs before pointing to its actual pieces, and keep the extra hand in the example",async()=>{
  const {stage}=await import("../script/revisions.js");
  const {review}=await import("../scripts/learner-review.js");
  const cards=review(script171,cube171);
  const prep=cards.find(c=>c.number===33),lift=cards.find(c=>c.number===34);
  const {sequence}=await import("../src/engine/hands.js");
  prep.moves=sequence(prep.start,prep.tokens);
  const target=stage(prep,0);
  assert.deepEqual(target.attention.destinations,["RB:R","DRB:R","RB:B","DRB:B"]);
  assert.equal(target.tone("BL","B"),"dim");
  assert.equal(target.tone("DBL","L"),"dim");
  const ready=stage(prep,1);
  assert.deepEqual(ready.attention.destinations,[]);
  assert.equal(ready.tone("FR","F"),"focus");
  assert.equal(ready.tone("DFR","R"),"focus");
  assert.equal(ready.cube.key,lift.start.key);
  assert.equal(lift.tokens.length,4);
  assert.doesNotMatch(lift.title+lift.voice+lift.shot,/別の列|ずつ|もう一度/);
  assert.doesNotMatch(script171.map(r=>r.voice).join(""),/[１1一][か箇ヶ]所ずつ/);
  const alt=lift.example(lift.start);
  assert.match(alt.voice,/辺.*角.*持ち替え.*もう一度.*右の４手/);
  const demo={...alt,step:3,start:alt.cube,moves:sequence(alt.cube,alt.tokens)};
  assert.equal(stage(demo,0).tone("DLF","L"),"dim");
  assert.equal(stage(demo,4).tone("DLF","L"),"focus");
  assert.equal(stage(demo,5).tone("DFR","F"),"focus");
  assert.equal(stage(demo,9).tone("UL","U"),"focus");
});

test("the split demonstration pauses on each side of the regrip",async()=>{
  const {splitPosition}=await import("../src/reel/lessons/view171.js");
  assert.deepEqual([0,1480,2000,2380,2830,3280,3800,3950,5430,6000].map(splitPosition),
    [0,4,4,4,4.5,5,5,5,9,9]);
});
