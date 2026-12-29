import test from "node:test";
import assert from "node:assert/strict";
import {cube171} from "../src/reel/lessons/script171.js";
import {review} from "../scripts/learner-review.js";

const row=(step,focus,tokens=[],title="",voice="")=>({step,focus,tokens,title,voice});
const rules=c=>c.findings.map(([rule])=>rule);

test("the original daisy detour is detected even if the draft is later rewritten",()=>{
  const start=cube171.apply(["x2","R"]);
  const rows=[row(1,["OW","BW"],["F"]),row(1,["GW"]),row(1,["BW"],["L'"])];
  assert.deepEqual(rules(review(rows,start)[1]),["focus","view"]);
  rows[1]=row(1,["BW"]);
  assert.deepEqual(rules(review(rows,start)[1]),[]);
  rows[2].step=2;
  rows[1]=row(1,["GW"]);
  assert.deepEqual(rules(review(rows,start)[1]),[]);
});

test("a regrip cannot demonstrate an upper turn and a future pair cannot teach an earlier exception",()=>{
  const start=cube171.apply(["x2"]);
  const cards=review([
    row(3,[],[], "完成したペアはそのまま"),
    row(3,[],["y"],"","上段を回そう"),
    row(3,[],["U","y"],"","上段を回そう")
  ],start);
  assert.deepEqual(cards.map(rules),[["prerequisite"],["action"],[]]);
});

test("conditional examples depend on the actual corner colors and locations",()=>{
  const start=cube171.apply(["x2"]);
  const corners=["UFR","DBL","DFR"].map(p=>start.piece(p));
  const pair=(a,b)=>row(7,[a,b],[],"","同じ面にあれば");
  assert.deepEqual(review([pair(corners[0],corners[1]),pair(corners[0],corners[2])],start).map(rules),
    [["branch"],[]]);
  const upper=row(6,[],[],"上の角に黄色があれば");
  for(const cube of [start,start.turn("x2")]){
    assert.deepEqual(rules(review([upper],cube)[0]),cube.piece("UFR").includes("Y")?[]:["branch"]);
  }
});
