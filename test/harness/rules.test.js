import test from "node:test";
import assert from "node:assert/strict";
import {Cube} from "../../src/engine/cube.js";
import {checkShortCone,checkOutside,checkDemoTurn,checkTrackedCone,checkRestart, checkLift, checkArc, checkQuarterTrace, checkGuide, layout, turn, petals} from "./rules.js";

test("face cycles independently predict every sticker",()=>{
  const cube = new Cube().apply("F2 U B' R D2 L");
  for(const face of [..."URFDLBxyz","Dw","Uw"]) for(const suffix of ["","'","2"]) {
    const token=face+suffix;
    assert.deepEqual(turn(cube.snapshot(),token),cube.turn(token).snapshot(),token);
  }
});
test("a stale or reversed marker fails even when present",()=>{
  const guide={source:"DR",destination:"UR",token:"R2"};
  checkGuide(guide);
  for(const destination of ["UF","DR",null]) assert.throws(()=>checkGuide({...guide,destination}));
  assert.throws(()=>checkGuide({source:"FR",destination:"UR",token:"R'"}));
});
test("white corners are not petals",()=>{
  const board=new Cube().apply("x2 F2").snapshot();
  board.U.UFR="W";
  assert.deepEqual(petals(board),["UF"]);
});
test("reject occlusion, small targets, shifts, overlap and missing controls",()=>{
  const a={id:"A",x:0,y:0,w:48,h:48,hit:true};
  const b={...a,x:56,id:"B"};
  const base={width:320,height:568,scroll:[320,568],boxes:[a,b]};
  layout(base);
  for(const patch of [{hit:false},{w:47},{x:58},{x:55},{x:300}])
    assert.throws(()=>layout({...base,boxes:[a,{...b,...patch}]},base));
  assert.throws(()=>layout({...base,boxes:[]}));
});

test("miniature arrow geometry distinguishes quarter, inverse and half turns",()=>{
  const clockwise=[[0,-50],[30,10]];
  checkArc("F",clockwise);
  checkArc("F2",[[0,-50],[0,50]]);
  assert.throws(()=>checkArc("F'",clockwise),/winding/);
  assert.throws(()=>checkArc("F2",clockwise),/half turn/);
  assert.throws(()=>checkArc("F",[[0,0],[10,50]]),/collapsed/);
});

test("a straight chord or reversed turn cannot pass the white edge guide",()=>{
  const from={screen:[100,50],radius:[0,-50],base:[100,25]},to={base:[175,100]};
  checkQuarterTrace("F",from,to,[153.03,46.97]);
  assert.throws(()=>checkQuarterTrace("F",from,to,[135.36,64.64]),/45°/);
  assert.throws(()=>checkQuarterTrace("F",from,to,[137.5,62.5]),/45°/);
  assert.throws(()=>checkQuarterTrace("F'",from,to,[153.03,46.97]),/winding/);
});

test("reject leaked playback state and reversed views",()=>{
  const frame={board:new Cube().turn("x2").snapshot(),front:["U:U","F:F","R:R"],moves:0,canUndo:false,done:false,guide:null};
  checkRestart(frame,frame);
  for(const patch of [{board:turn(frame.board,"F")},{front:["D:D","B:B","L:L"]},{moves:1},{canUndo:true},{done:true}])
    assert.throws(()=>checkRestart(frame,{...frame,...patch}));
});
test("reject a different edge, a reversed turn and false progress",()=>{
  const board=new Cube().turn("x2").snapshot();
  const before={board,guide:{source:"DF",destination:"LF",token:"F"},pointers:[{kind:"source",at:"DF:D"}]};
  const after={board:turn(board,"F"),progress:"0/4",moves:0,canUndo:false};
  checkLift(before,after);
  assert.throws(()=>checkLift({...before,pointers:[{kind:"source",at:"DR:D"}]},after));
  assert.throws(()=>checkLift(before,{...after,board:turn(board,"F'")}));
  assert.throws(()=>checkLift(before,{...after,progress:"4/4"}));
});

test("one half turn must lift the original white sticker and follow the arc",()=>{
  const board=new Cube().turn("x2").snapshot();
  const cue={board,front:["DR:D"],guide:{source:"DR",destination:"UR",token:"R2"}};
  const after={board:turn(board,"R2"),front:["UR:U"]};
  checkDemoTurn(cue,after);
  assert.throws(()=>checkDemoTurn({...cue,guide:{...cue.guide,token:"R"}},after));
  assert.throws(()=>checkDemoTurn(cue,{...after,board:turn(board,"R")}));
  const cone={white:true,inside:true,base:[40,20]};
  checkTrackedCone(cone,[40,20]);
  assert.throws(()=>checkTrackedCone({...cone,white:false},[40,20]));
  assert.throws(()=>checkTrackedCone(cone,[70,20]));
});

test("arc clearance includes the white edge and arrowhead between samples",()=>{
  const outline=[[0,0],[100,0],[100,100],[0,100],[50,50]];
  checkOutside({outline,path:"M50,120L-20,120L-20,-20L50,-20"});
  for(const path of ["M50,120L50,-20","M-4,120L-4,-20","M-20,-7L50,-7"])
    assert.throws(()=>checkOutside({outline,path}),/overlaps/);
});

test("half-turn cones stay short at different screen scales",()=>{
  for(const scale of [.7,1.2]) {
    checkShortCone({base:[0,42*scale],screen:[0,0],scale});
    assert.throws(()=>checkShortCone({base:[0,90*scale],screen:[0,0],scale}));
  }
});
