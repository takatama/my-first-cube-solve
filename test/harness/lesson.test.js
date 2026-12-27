import test from "node:test";
import assert from "node:assert/strict";
import {frontHint,turnPointers,guideView} from "../../src/lab/guide-view.js";
import {pieceTrace} from "../../src/lab/guidance.js";
import {lesson, crossPrompt, replayDaisy, isUnraisedWhiteEdge, lastLift, sidewaysEdge, practiceGuide, keepDaisyFace, guide, complete, edgeRoute, flowers, recoverCross} from "../../src/lab/lesson.js";
import {checkSpace,pieceColors,checkGuide, petals, turn, moved} from "./rules.js";
import {Cube} from "../../src/engine/cube.js";

test("single target only, including alternative routes and regrips",()=>{
  for(let seed=0;seed<8;seed++) {
    const task=lesson("edge",seed);
    assert.equal(complete(task,task.cube),false);
    assert.equal(edgeRoute(task.cube,task.id).length,1);
    for(const move of ["U","R","F","L","D","B","y","y'","F2","R2"]) {
      const cube=task.cube.turn(move);
      const route=edgeRoute(cube,task.id);
      const final=cube.apply(route);
      const position=final.locate(task.id);
      assert.ok(position.startsWith("U") && final.sticker(position,"U")==="W");
      assert.ok(complete(task,final));
    }
  }
  const task=lesson("edge");
  assert.equal(complete(task,task.cube.turn("F2")),false);
  assert.equal(complete(task,task.cube.apply("R' R' R'")),true);
});
test("15 partial daisies and unseen scrambles, no stale destination",()=>{
  const task=lesson("daisy");
  const boards=Array.from({length:15},(_,i)=>task.cube.apply(["F2","R2","B2","L2"].filter((_,j)=>i>>j&1)));
  boards.push(task.cube.apply("R F2")); // Original mixed Daisy exercise.
  for(let seed=3;seed<103;seed++) boards.push(lesson("daisy",seed).cube);
  for(let cube of boards) {
    for(let i=0;i<32 && !complete(task,cube);i++) {
      const g=guide(task,cube,i);
      checkGuide(g);
      const route=turnPointers(cube,g);
      const [source,f]=route.sourceSticker;
      assert.deepEqual(route.destination,[g.destination,moved(source,g.token)(f)]);
      const camera=guideView(route,[1.55,1.45,2.55]);
      if(g.token.endsWith("2")) assert.equal(camera,null,"opposite normals need a fallback");
      else {
        assert.ok(camera);
        assert.equal(guideView(route,camera),camera,"keep a usable view");
      }
      const previous=flowers(cube);
      const after=turn(cube.snapshot(),g.token);
      cube=cube.turn(g.token);
      assert.deepEqual(cube.snapshot(),after);
      assert.ok(previous.every(id=>flowers(cube).includes(id)));
      assert.equal(flowers(cube).length,petals(after).length);
    }
    assert.equal(petals(cube.snapshot()).length,4);
    assert.ok(complete(task,cube));
  }
});
for(const mode of ["white-cross","three-slots","yellow-cross","yellow-alignment","three-more-corners","final-corners"]) {
  test(mode+" tracked pieces and stage boundary",()=>{
    for(let seed=0;seed<8;seed++) {
      const task=lesson(mode,seed);
      assert.ok(task.actions.length);
      let cube=task.cube;
      for(const [index,step] of task.actions.entries()) {
        const g=guide(task,cube,index);
        checkGuide(g);
        assert.equal(g.token,step.token);
        const next=cube.turn(step.token);
        assert.deepEqual(next.snapshot(),turn(cube.snapshot(),step.token));
        cube=next;
      }
      assert.ok(complete(task,cube,task.actions.length));
      if(mode==="final-corners") for(const face of Object.values(cube.snapshot()))
        assert.equal(new Set(Object.values(face)).size,1);
    }
  });
}
test("white cross hints keep aligned white edges and finish with matching sides",()=>{
  for(let seed=0;seed<64;seed++) {
    const task=lesson("cross",seed);
    let cube=task.cube;
    assert.equal(petals(cube.snapshot()).length,4);
    const solved=c=>["F","R","B","L"].filter(f=>c.D["D"+f]==="W" && c[f]["D"+f]===c[f][f]);
    for(let i=0;i<8 && !complete(task,cube);i++) {
      const g=guide(task,cube,i);
      checkGuide(g);
      const before=solved(cube.snapshot());
      cube=cube.turn(g.token);
      assert.ok(before.every(f=>solved(cube.snapshot()).includes(f)));
    }
    assert.equal(solved(cube.snapshot()).length,4);
    assert.ok(complete(task,cube));
  }
});

test("the sideways example actually starts with a sideways white edge",()=>{
  const {cube}=lesson("daisy",2);
  assert.equal(petals(cube.snapshot()).length,3);
  assert.ok(["UF","UR","UB","UL"].some(p=>cube.sticker(p,p[1])==="W"));
});

test("a cross edge cannot silently become a petal again",()=>{
  const solved=new Cube().turn("x2");
  assert.equal(recoverCross(solved.turn("y"),solved),false);
  assert.equal(recoverCross(solved.turn("F2"),solved),true);
});

test("the cone base follows a half turn then changes axis without jumping",()=>{
  const path=pieceTrace({sourceSticker:["UF","U"],moves:["F2","D"]});
  const quarter=(path.length-1)/3;
  // The entire F2 arc must clear the corners of a 3×3 face.
  for(const {center:[x,y,z]} of path.slice(0,2*quarter+1)) {
    assert.ok(Math.hypot(x,y)>1.5*Math.SQRT2);
    assert.ok(Math.abs(Math.hypot(x,y)-2.23)<1e-6 && z===1);
  }
  const centers=[[0,2.23,1],[2.23,0,1],[0,-2.23,1],[1,-2.23,0]];
  centers.forEach((expected,i)=>{
    const {center}=path[i*quarter];
    assert.ok(center.every((x,j)=>Math.abs(x-expected[j])<1e-6));
  });
});

// Independent quarter-turn axes and intermediate sticker normals.
for(const [face,axis,mid] of [
  ["F",[0,0,1],[-1,0,0]], ["R",[1,0,0],[0,0,1]],
  ["B",[0,0,-1],[1,0,0]], ["L",[-1,0,0],[0,0,-1]]
]) test(face+"2 continues two matching quarter turns on one circle",()=>{
  const previous=[..."FRBL".split(face)[0]].map(f=>f+"2");
  const cube=lesson("daisy",0).cube.apply(previous);
  const pointers=turnPointers(cube,{source:"D"+face,token:face+"2"});
  assert.deepEqual(pointers.sourceSticker,["D"+face,"D"]);
  assert.deepEqual(pointers.destination,["U"+face,"U"]);
  const half=pieceTrace(pointers);
  const twice=pieceTrace({...pointers,moves:[face,face]});
  assert.equal(half.length,twice.length);
  assert.ok(half.length>=3);
  half.forEach(({center,normal},i)=>{
    const angle=Math.PI*i/(half.length-1);
    const expected=[mid[0]*Math.sin(angle),-Math.cos(angle),mid[2]*Math.sin(angle)];
    for(let j=0;j<3;j++) {
      assert.ok(Math.abs(normal[j]-expected[j])<1e-6);
      assert.ok(Math.abs(center[j]-axis[j]-2.23*expected[j])<1e-6);
      assert.ok(Math.abs(center[j]-twice[i].center[j])<1e-6);
    }
  });
});

test("practice follows current progress after detours and protects existing petals",()=>{
  const task=lesson("daisy");
  const moves=["U","D","F","R","B","L","F2","R2","F'","R'","y"];
  for(const a of moves) for(const b of moves) for(const c of moves) {
    const cube=task.cube.apply([a,b,c]);
    const board=cube.snapshot();
    const count=petals(board).length;
    const cue=practiceGuide(task,cube);
    if(count>=2) {
      assert.equal(cue,null);
      continue;
    }
    checkGuide(cue);
    assert.equal(cue.visualOnly,count===1);
    const after=turn(board,cue.token);
    const colors=(state)=>petals(state).map(p=>state[p[1]][p]);
    assert.ok(colors(board).every(color=>colors(after).includes(color)));
    if(cue.half) {
      assert.equal(board.D[cue.source],"W");
      assert.equal(petals(after).length,count+1);
      assert.deepEqual(after,turn(turn(board,cue.token[0]),cue.token[0]));
    }
  }
});

test("Daisy keeps the face on ties and losses, clears it on progress or regrip",()=>{
  const moves=[..."UDFRBL"].flatMap(f=>[f,f+"'",f+"2"]).concat("y","y'");
  const start=lesson("daisy").cube;
  for(const a of moves) for(const b of moves) {
    const cube=start.apply([a,b]);
    const board=cube.snapshot();
    const count=petals(board).length;
    for(const token of moves) {
      const once=turn(board,token);
      const expected=!token.startsWith("y") && petals(once).length<=count;
      assert.equal(keepDaisyFace(cube,cube.turn(token),token),expected,[a,b,token].join(" "));
    }
  }
});

test("last downward edge is blocked until the learner makes room",()=>{
  const task=lesson("daisy",1);
  const board=task.cube.snapshot();
  assert.equal(petals(board).length,3);
  assert.equal(board.D.DR,"W");
  assert.equal(board.U.UR,"W");
  const swap=turn(board,"R2");
  assert.equal(petals(swap).length,3);
  assert.notDeepEqual(pieceColors(board,petals(board)),pieceColors(swap,petals(swap)));
  for(const [setup,face] of [["U'","R"],["D'","F"]]) {
    const ready=turn(board,setup);
    checkSpace(board,ready,"DR");
    const final=turn(ready,face+"2");
    assert.equal(petals(final).length,4);
    for(const direction of [face,face+"'"]) assert.deepEqual(turn(turn(ready,direction),direction),final);
  }
  for(const path of ["","R2","R","U","y","y'","U U U","F L B"]) {
    let cube=task.cube.apply(path);
    for(let i=0;i<24 && !complete(task,cube);i++) {
      const hint=guide(task,cube);
      checkGuide(hint);
      const before=cube.snapshot(), after=turn(before,hint.token);
      const kept=pieceColors(after,petals(after));
      assert.ok(pieceColors(before,petals(before)).every(id=>kept.includes(id)));
      cube=cube.turn(hint.token);
      assert.deepEqual(cube.snapshot(),after);
    }
    assert.equal(petals(cube.snapshot()).length,4);
  }
});

test("a last lift is open exactly when a direct half turn completes the Daisy",()=>{
  const task=lesson("daisy",1);
  const moves=[..."UDFRBL"].flatMap(f=>[f,f+"'",f+"2"]).concat("y","y'");
  for(const a of moves) for(const b of moves) for(const c of moves) {
    const cube=task.cube.apply([a,b,c]);
    const board=cube.snapshot(), lift=lastLift(cube);
    const source=["DR","DL","DF","DB"].find(p=>board.D[p]==="W");
    assert.equal(Boolean(lift),petals(board).length===3 && Boolean(source));
    if(!lift) continue;
    assert.equal(lift.face,source[1]);
    assert.equal(lift.open,petals(turn(board,lift.face+"2")).length===4);
    if(!lift.open) checkSpace(board,turn(board,guide(task,cube).token),source);
  }
});

test("the sideways hint brings the same edge into view and recovers after detours",()=>{
  const task=lesson("daisy",2);
  const board=task.cube.snapshot();
  const first=guide(task,task.cube);
  assert.equal(first.source,"UR");
  assert.equal(first.destination,"FR");
  assert.equal(turn(board,first.token).R.FR,"W");
  assert.deepEqual(pieceColors(board,["UR"]),pieceColors(turn(board,first.token),["FR"]));
  for(const path of ["","R","R'","R2","R' U'","R U","y","y'","F2","B L"]) {
    let cube=task.cube.apply(path);
    for(let i=0;i<24 && !complete(task,cube);i++) {
      const g=guide(task,cube);
      checkGuide(g);
      const before=cube.snapshot(), after=turn(before,g.token);
      const kept=pieceColors(after,petals(after));
      assert.ok(pieceColors(before,petals(before)).every(id=>kept.includes(id)));
      cube=cube.turn(g.token);
      assert.deepEqual(cube.snapshot(),after);
    }
    assert.equal(petals(cube.snapshot()).length,4,path);
  }
});

test("middle-edge space agrees with actual quarter turns after turns and regrips",()=>{
  const start=lesson("daisy",2).cube;
  const moves=[..."UDFRBL"].flatMap(f=>[f,f+"'",f+"2"]).concat("y","y'");
  for(const a of moves) for(const b of moves) for(const c of moves) {
    const cube=start.apply([a,b,c]), board=cube.snapshot();
    const edge=sidewaysEdge(cube);
    const count=petals(board).length;
    if(count!==3 || ["DF","DR","DB","DL"].some(p=>board.D[p]==="W")) {
      assert.equal(edge,null);
      continue;
    }
    const top=["UF","UR","UB","UL"].find(p=>board[p[1]][p]==="W");
    const bottom=["DF","DR","DB","DL"].find(p=>board[p[1]][p]==="W");
    const p=top ?? bottom;
    if(p) {
      assert.deepEqual(edge,{layer:p[0],white:p[1],color:board[p[0]][p]});
    } else {
      const open=["F","R","B","L"].some(f=>[f,f+"'"].some(m=>petals(turn(board,m)).length===4));
      assert.deepEqual(edge,{layer:"middle",open});
    }
  }
});

test("both stickers of the unraised white edge count, including after regrips",()=>{
  const task=lesson("daisy",2);
  for(const move of ["","y","y'","y2"]) {
    const cube=move ? task.cube.turn(move) : task.cube;
    const board=cube.snapshot();
    let accepted=0;
    for(const stickers of Object.values(board)) for(const position of Object.keys(stickers)) {
      const expected=position.length===2 && pieceColors(board,[position])[0].includes("W") &&
        !petals(board).includes(position);
      assert.equal(isUnraisedWhiteEdge(cube,position),expected,position);
      if(expected) accepted++;
    }
    assert.equal(accepted,2);
  }
});

test("Daisy hints keep the physical turn and edge across manual regrips",()=>{
  for(let seed=0;seed<103;seed++) {
    const task=lesson("daisy",seed);
    let cube=task.cube;
    for(let i=0;i<24 && !complete(task,cube);i++) {
      const original=guide(task,cube,i);
      const edge=cube.piece(original.source);
      let expected=turn(cube.snapshot(),original.token);
      let cue=frontHint(cube,original);
      for(let count=0;cue.next;count++) {
        assert.ok(count<2);
        assert.match(cue.token,/^y'?$/);
        expected=turn(expected,cue.token);
        cube=cube.turn(cue.token);
        cue=cue.next;
      }
      checkGuide(cue);
      assert.equal(cube.piece(cue.source),edge);
      if(cue.token!=="U2") {
        const camera=guideView(turnPointers(cube,cue),[1.55,1.45,2.55]);
        assert.ok(camera[0]>0 && camera[2]>0);
      }
      cube=cube.turn(cue.token);
      assert.deepEqual(cube.snapshot(),expected);
    }
    assert.equal(petals(cube.snapshot()).length,4);
  }
});

test("a blocked preview shows a real petal exchange and stops after making space",()=>{
  const task=lesson("daisy",3);
  const blocked=task.cube.apply("y' F' y R F' y R");
  const cue=guide(task,blocked);
  const before=blocked.snapshot();
  const premature=turn(before,cue.blockedLift.token);
  const cleared=turn(before,cue.token);
  const after=turn(cleared,cue.blockedLift.token);
  assert.equal(before.U.UR,"W");
  assert.equal(premature.U.UR,"W");
  assert.notEqual(premature.R.UR,before.R.UR);
  assert.equal(petals(premature).length,3);
  assert.notEqual(cleared.U.UR,"W");
  assert.equal(petals(after).length,4);
  assert.equal(guide(task,blocked.turn(cue.token)).blockedLift,undefined);
});

test("the sideways warning follows the same white edge after either exit and regrips",()=>{
  const task=lesson("daisy",2);
  const edge=task.cube.piece("UR");
  for(const exit of ["R'","R"]) for(const grip of [[],["y"],["y'"],["y","y"]]) {
    const cube=task.cube.turn(exit).apply(grip);
    const setup=guide(task,cube);
    const lift=setup.blockedLift;
    assert.ok(lift,"missing blocked lift after "+[exit,...grip].join(" "));
    assert.equal(cube.piece(lift.source),edge);
    const destination="U"+lift.token[0];
    const board=cube.snapshot(),premature=turn(board,lift.token);
    assert.equal(board.U[destination],"W");
    assert.equal(premature.U[destination],"W");
    assert.deepEqual(pieceColors(premature,[destination]),[edge]);
    assert.equal(petals(premature).length,3);
    const cleared=turn(board,setup.token);
    assert.notEqual(cleared.U[destination],"W");
    assert.equal(petals(turn(cleared,lift.token)).length,4);
    assert.equal(guide(task,cube.turn(setup.token)).blockedLift,undefined);
  }
});

test("cross discovery follows actual side matches after regrips and upper turns",()=>{
  const seen=new Set();
  for(const path of ["L' R F' B U' B","R2 L' R F' B U' B","L' R F' B U' y R"]) {
    const start=replayDaisy(3,path);
    assert.equal(start.key,lesson("daisy",3).cube.apply(path).key);
    for(const base of [start,new Cube().apply("x2 F2 R2 B2 L2")]) {
      for(const grip of ["","y","y2","y'"]) for(const up of ["","U","U2","U'"]) {
        const cube=base.apply(grip).apply(up);
        const b=cube.snapshot();
        const n=[..."FRBL"].filter(f=>b[f]["U"+f]===b[f][f]).length;
        seen.add(n);
        assert.equal(crossPrompt(cube).includes("上段"),n===0);
      }
    }
  }
  assert.deepEqual(seen,new Set([0,1,2,4]));
  for(const path of ["","F","x2","bad","F U ?"]) assert.equal(replayDaisy(3,path),null);
});
