import assert from "node:assert/strict";

// This inventory is independent of the scenario loops and application code.
// Count only completed checks, never a navigation or an attempted scenario.
const controls=["controls","selection"];
const daisy=[...controls,"orientation","guide","arc","quarter","completion"];
const required=new Map([
  ["sandbox",controls],["guide",controls],["edge",controls],["cross",[...controls,"transfer","alternative","regrip","transfer-reset","transfer-reload","alternative-reset","alternative-reload","regrip-reset","regrip-reload","standalone","recovery","completion"]],
  [0,daisy],
  [1,[...daisy,"blocked-half"]],
  [2,[...daisy,"blocked-front","blocked-rear","ring"]],
  [3,[...daisy,"blocked-front"]]
]);

export function requireCoverage(records,only) {
  for(const [key,rules] of required) {
    const mode=typeof key==="number" ? "daisy" : key;
    if(only && only!==mode) continue;
    const label=mode==="daisy" ? "Daisy "+(key+1) : mode;
    const missing=rules.filter(rule=>!records.get(key)?.has(rule));
    assert.deepEqual(missing,[],"Missing "+label+" checks: "+missing.join(", "));
  }
}

export function recordChecks(records,frame,checked) {
  if(!frame.faceRow.length) return;
  const isDaisy=frame.mode==="daisy";
  const key=isDaisy ? frame.seed : frame.mode;
  const rules=records.get(key) ?? new Set();
  records.set(key,rules);
  const requireCheck=name=>{
    assert.ok(checked.has(name),"Unchecked "+name+" in "+frame.mode+" seed "+frame.seed);
    rules.add(name);
  };
  requireCheck("controls");
  if(frame.selected) requireCheck("selection");
  if(!isDaisy || frame.reverse) return;
  if(frame.suggestions.length || frame.grips.some(g=>g.lit) || frame.selected)
    requireCheck("orientation");
  if(frame.guide && frame.suggestions.length) {
    requireCheck("guide");
    if(frame.arrow) requireCheck("arc");
  }
  if(frame.done) requireCheck("completion");
}
