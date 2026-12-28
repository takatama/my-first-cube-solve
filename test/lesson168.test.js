import test from "node:test";
import assert from "node:assert/strict";
import {Cube,EDGES,CORNERS} from "../src/engine/cube.js";
import {lessonAt,duration} from "../168/lesson.js";
import {score} from "../168/score.js";

test("168-move preview preserves the chosen start, all landing states and the final 54 stickers",()=>{
  let cube=lessonAt(0).cube;
  assert.equal(cube.key,"WRGYOBWOGWBYGYGORWRGOYYRBOWBBRBRYYRGOYGWBORWBWGORGWYBO");
  let count=0;
  for(const scene of score){
    for(const [from,to,token] of scene.moves){
      const mid=lessonAt((scene.start+(from+to)/2)/30);
      assert.equal(mid.token,token);
      assert.equal(mid.cube.key,cube.key);
      cube=cube.turn(token);
      count++;
      assert.equal(lessonAt((scene.start+to+.01)/30).cube.key,cube.key);
    }
  }
  assert.equal(count,168);
  assert.equal(lessonAt(duration).cube.key,new Cube().key);
});

test("replay and direct seeks keep the live solve and its decision points",()=>{
  for(const t of [93,166.3]){
    const {review,cube}=lessonAt(t);
    assert.deepEqual(review.sides.map(s=>s.left),[true,false]);
    assert.equal(cube.key,lessonAt(t+.95).cube.key);
  }
  const extracted=lessonAt(116).cube;
  for(const p of ["BO","BOW"])assert.ok(extracted.locate(p).includes("U"));
  const next=lessonAt(288.6).cube;
  assert.equal(next.piece("UFR"),"GRY");
  assert.equal(next.piece("DFR"),"BOY");
  assert.equal(next.sticker("DFR","D"),"Y");
  const final=lessonAt(311).cube;
  assert.ok(EDGES.every(e=>final.isSolved(e)));
  assert.deepEqual(CORNERS.filter(p=>!final.isSolved(p)),["UFR","DBL"]);
});
