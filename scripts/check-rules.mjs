// Run in a temporary directory with the archived rules and current cube.js.
// See docs/rules.md. This does not bundle the old solver into the player.
import assert from "node:assert/strict";
import {Cube,IS,EDGES,CORNERS,inverse} from "./src/engine/cube.js";
import {planStep,solveScramble} from "./src/engine/solver.js";
import {scramble} from "./src/engine/scramble.js";

function checkSolved(cube){
  for(const [face,stickers] of Object.entries(cube.snapshot())){
    assert.equal(Object.keys(stickers).length,9);
    for(const color of Object.values(stickers))assert.equal(color,stickers[face]);
  }
}

const solved=new Cube(),states=new Map([[solved.key,solved]]);
// A, D, A, D', A⁴ cycles three corners. A², D, A⁻², D' changes twists.
// Neither disturbs the edges or the other three upper corners.
const twice=[...IS,...IS];
const generators=["D","D'","D2"].flatMap(d=>[
  [...IS,d,...IS,...inverse([d]),...twice,...twice],
  [...twice,d,...inverse(twice),...inverse([d])]
]);
const endings={};
for(let cube of states.values()){
  assert([...EDGES,"ULF","UBL","URB"].every(p=>cube.isSolved(p)));
  for(const sequence of generators){
    const next=cube.apply(sequence);
    if(!states.has(next.key))states.set(next.key,next);
  }
  for(const step of ["three-more-corners","final-corners"]){
    if(step==="final-corners"){
      const bad=CORNERS.filter(p=>!cube.isSolved(p));
      assert(bad.length===0 || bad.length===2 && bad.every(p=>cube.isPlaced(p)));
      const kind=!bad.length?"done":bad.every(p=>p.includes("D"))?"bottom":
        [...bad[0]].some(face=>bad[1].includes(face))?"side":"diagonal";
      endings[kind]=(endings[kind]??0)+1;
    }
    for(const action of planStep(cube,step,"GR")){
      assert.equal(action.step,step);
      cube=cube.apply(action.operations.map(o=>o.token));
    }
  }
  checkSolved(cube);
}
assert.equal(states.size,60*3**4);
console.log("Corner states",states.size,endings);

const counts={},starts=new Set();
for(let seed=0;seed<12000;seed++){
  const {moves}=scramble({seed,length:25});
  starts.add(solved.apply(moves).key);
  const {cube,rules,stages}=solveScramble(moves,{record:false});
  assert.equal(stages.length,7);
  checkSolved(cube);
  for(const rule of rules)counts[rule]=(counts[rule]??0)+1;
}
assert.equal(starts.size,12000);
console.log("Seven-stage starts",starts.size,counts);
