import {recordChecks,requireCoverage} from "./coverage.js";
import test from "node:test";
import assert from "node:assert/strict";
import {Cube} from "../../src/engine/cube.js";
import {checkChapterStart,checkSpace,checkTurnControls,checkStableSelection,checkFrontRight,checkFaceColors,checkRightward,checkRegrip,checkFaceRow,checkGripCue,checkSupport,inferTurn,checkHalfDepth,checkObliqueGuide,checkRestart, checkLift, checkArc, checkQuarterTrace, checkGuide, layout, turn, petals} from "./rules.js";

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

test("reject face-on Daisy views even with both cones present",()=>{
  const pointers=[{kind:"source",at:"DF:D"},{kind:"destination",at:"LF:L"}]
    .map(p=>({...p,main:true,visible:true,inside:true}));
  checkObliqueGuide({F:100,L:73,D:71},pointers);
  for(const areas of [{F:100,L:10,D:16},{F:100,L:20,D:36},{F:100,L:73},{F:100,L:73,U:71}])
    assert.throws(()=>checkObliqueGuide(areas,pointers));
  for(const patch of [{main:false},{inside:false}])
    assert.throws(()=>checkObliqueGuide({F:100,L:73,D:71},[pointers[0],{...pointers[1],...patch}]));
});

test("half turns reject overlays, a reverse arc, exposed rear cap and clipping",()=>{
  const points=[];
  for(const [i,p] of [[0,[226,243]],[16,[173,174]],[32,[151,81]],[48,[173,18]],[64,[226,22]]]) points[i]=p;
  const actual={samples:["arc","cube","destination"],caps:["source"],inside:true,heading:20,headPosition:[215,16],
    points,tips:{source:[226,206],destination:[226,59]}};
  checkHalfDepth(actual);
  for(const patch of [{samples:["arc","destination","destination"]},{caps:["source","destination"]},
    {points:points.slice().reverse()},{inside:false},{heading:180}])
    assert.throws(()=>checkHalfDepth({...actual,...patch}));
});

test("support rejects stale routes, wrong buttons and leaked answers",()=>{
  const route={guide:{source:"DR",destination:"UR",token:inferTurn("DR","UR")},
    selected:"R",note:"白い辺を探そう",suggestions:[],arrow:{},pointers:[{visible:true},{visible:true}]};
  const target={move:"R2"};
  checkSupport(route,target);
  for(const patch of [{note:"右 半回転（R2）"},{suggestions:["R"]},{arrow:null},{guide:null}])
    assert.throws(()=>checkSupport({...route,...patch},target));
  assert.throws(()=>checkSupport(route));
  const full={...target,buttons:true,answer:true};
  checkSupport({...route,suggestions:["R","R2"]},full);
  for(const suggestions of [[],["R","R"],["F","F2"]])
    assert.throws(()=>checkSupport({...route,suggestions},full));
});

test("reject transposed faces, ambiguous grips and stale instructions",()=>{
  const row=[["U","上 U"],["L","左 L"],["F","前 F"],["R","右 R"],["B","奥 B"],["D","下 D"]];
  checkFaceRow(row);
  [row[1],row[3]]=[row[3],row[1]];
  assert.throws(()=>checkFaceRow(row));
  const cue={grips:[{move:"y",label:"←",lit:false},{move:"y'",label:"→",lit:true}],note:"→ で全体を右へ"};
  checkGripCue(cue,"y'");
  assert.throws(()=>checkGripCue(cue));
  assert.throws(()=>checkGripCue({...cue,note:"← で全体を左へ"},"y'"));
  cue.grips[0].lit=true;
  assert.throws(()=>checkGripCue(cue,"y'"));
  cue.grips[1].lit=false;
  assert.throws(()=>checkGripCue(cue,"y'"));
});

test("a right regrip moves smoothly and preserves progress and user history",()=>{
  checkRightward([125,134,156,185,209,234]);
  for(const xs of [[234,209,185,156,134,125],[125,134,156,134,156,185],[125,125,234,234,234],[125,134,null,185,209]])
    assert.throws(()=>checkRightward(xs));
  const before={board:new Cube().apply("x2 F2").snapshot(),progress:"1/4",moves:1,canUndo:true};
  const after={...before,board:turn(before.board,"y'")};
  checkRegrip(before,after,"y'");
  for(const patch of [{board:turn(before.board,"y")},{moves:2},{progress:"2/4"},{canUndo:false}])
    assert.throws(()=>checkRegrip(before,{...after,...patch},"y'"));
});

test("front and right must agree with the screen and painted controls",()=>{
  const frame={board:{F:{F:"O"},R:{R:"B"}},centerX:{F:125,R:235},faceRow:[["F"],["R"]],
    buttonColors:{F:"rgb(244, 160, 77)",R:"rgb(87, 134, 201)"}};
  checkFrontRight(frame,"B");
  checkFaceColors(frame);
  assert.throws(()=>checkFrontRight(frame,"O"));
  assert.throws(()=>checkFrontRight({...frame,centerX:{F:235,R:125}},"B"));
  assert.throws(()=>checkFaceColors({...frame,buttonColors:{...frame.buttonColors,R:frame.buttonColors.F}}));
});

test("reject camera jumps, shifted stickers and blind turn previews on selection",()=>{
  const before={board:{},moves:0,canUndo:false,projection:Array.from({length:27},(_,i)=>[String(i),i,10,20,20])};
  const preview={move:"L",arc:"L",stickers:[["L:L","G"]]};
  const after={...before,selected:"L",previews:[preview]};
  checkStableSelection(before,after,"L");
  for(const patch of [{projection:before.projection.map(([id,...box])=>["back"+id,...box])},
    {projection:before.projection.map(([id,x,...box])=>[id,x+1,...box])},
    {previews:[{...preview,arc:null}]},{previews:[{...preview,stickers:[["R:R","B"]]}]}])
    assert.throws(()=>checkStableSelection(before,{...after,...patch},"L"));
});

test("reject a lost choice, inactive turn buttons and a stale selection",()=>{
  const active={selected:"R",previews:["R'","R2","R"].map(move=>({move,disabled:false}))};
  const idle={previews:Array.from({length:3},()=>({disabled:true}))};
  checkTurnControls(active,"R");
  checkTurnControls(idle);
  assert.throws(()=>checkTurnControls(idle,"R"));
  assert.throws(()=>checkTurnControls({...idle,selected:"R"},"R"));
  assert.throws(()=>checkTurnControls({...active,selected:"L"},"R"));
  assert.throws(()=>checkTurnControls(active));
  assert.throws(()=>checkTurnControls({previews:active.previews}));
});

test("a free destination requires the same waiting edge and the same protected pieces",()=>{
  const board=new Cube().apply("x2 F2 B2 L2 U").snapshot();
  for(const token of ["U'","D'"]) checkSpace(board,turn(board,token),"DR");
  for(const token of ["U","R2","R"]) assert.throws(()=>checkSpace(board,turn(board,token),"DR"));
  const swapped=turn(turn(board,"R2"),"U'");
  assert.equal(petals(swapped).length,3);
  assert.throws(()=>checkSpace(board,swapped,"DR"));
});

test("coverage rejects skipped exercises and individual checks even with other passing frames",()=>{
  const records=new Map();
  const frame={faceRow:[["R"]],mode:"daisy",selected:"R",suggestions:["R"],guide:{},arrow:{}};
  const checks=new Set(["controls","orientation","selection","guide","arc"]);
  for(const seed of [0,1,2,3]) {
    assert.throws(()=>requireCoverage(records,"daisy"),/Missing Daisy/);
    recordChecks(records,{...frame,seed},checks);
    recordChecks(records,{...frame,seed,done:true,guide:null},new Set([...checks,"completion"]));
    records.get(seed).add("quarter");
    if(seed===1) records.get(seed).add("blocked-half");
    if(seed===2 || seed===3) records.get(seed).add("blocked-front");
    if(seed===2) {
      records.get(seed).add("blocked-rear");
      records.get(seed).add("ring");
    }
    for(const omitted of checks)
      assert.throws(()=>recordChecks(records,{...frame,seed},new Set([...checks].filter(c=>c!==omitted))),/Unchecked/);
  }
  requireCoverage(records,"daisy");
  assert.throws(()=>requireCoverage(records),/Missing sandbox/);
  for(const mode of ["sandbox","guide","edge","cross"])
    recordChecks(records,{...frame,mode},checks);
  for(const check of ["transfer","alternative","regrip","transfer-reset","transfer-reload","alternative-reset","alternative-reload","regrip-reset","regrip-reload","standalone","recovery","completion"]) {
    assert.throws(()=>requireCoverage(records),new RegExp(check));
    records.get("cross").add(check);
  }
  requireCoverage(records);
  records.get(2).delete("orientation");
  assert.throws(()=>requireCoverage(records,"daisy"),/Daisy 3 checks: orientation/);
});

test("chapter boundary rejects sticker, view and history changes",()=>{
  const cube=new Cube().apply("x2 F2 R2 B2 L2");
  const start={board:cube.snapshot(),projection:[["U",1,2,3,4]],mode:"cross",moves:0,canUndo:false};
  checkChapterStart(start,start,"cross");
  const bad=structuredClone(start.board);
  bad.F.F="W";
  for(const change of [{board:bad},{board:cube.turn("y").snapshot()},{projection:[]},
      {moves:1},{canUndo:true},{selected:"F"},{guide:{}},{done:true}])
    assert.throws(()=>checkChapterStart(start,{...start,...change},"cross"));
});
