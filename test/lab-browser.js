import assert from "node:assert/strict";
import {writeFile,mkdtemp,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {withBrowser,until} from "./harness/browser.js";
import {compareTempos} from "./harness/tempo.js";
import {checkR2} from "./harness/r2.js";
import {recordChecks,requireCoverage} from "./harness/coverage.js";
import {observe} from "./harness/observe.js";
import {checkChapterStart,pieceColors,checkSpace,checkTurnControls,checkStableSelection,checkFrontRight,checkRightward,checkRegrip,checkGripCue,checkSupport,petals,checkRestart,checkLift,checkFrame,checkQuarterTrace,layout,turn,landing} from "./harness/rules.js";
import {checkBlocked,checkBlockedHalf} from "./harness/blocked.js";
import {move,followText,explore,textInterface} from "./harness/players.js";

const only=process.argv[2]==="--only" ? process.argv[3] : null;
const groups=["sandbox","parts","guide","edge","daisy","tempo","r2","cross","examples","players"];
if(process.argv[2]==="--only") assert.ok(groups.includes(only),"Choose "+groups.join(", "));
if(process.argv[2] && !only) {
  const frames=JSON.parse(await readFile(process.argv[2],"utf8"));
  assert.ok(frames.length);
  frames.forEach(checkFrame);
  console.log("Replayed",frames.length,"observations");
} else {
  await withBrowser(run);
  await withBrowser(async ({evaluate,tap,navigate})=>{
    await navigate("lab/","main[data-mode]");
    const before=await observe(evaluate);
    await tap('[data-face="F"]');
    await tap('[data-move="F"]');
    await until(async()=>!((await observe(evaluate)).busy),"real time turn");
    assert.deepEqual((await observe(evaluate)).board,turn(before.board,"F"));
    if(!only || only==="daisy") {
      await navigate("lab/?mode=daisy","main[data-mode]");
      const initial=await observe(evaluate);
      await until(()=>evaluate("Boolean(document.querySelector('#cube [data-pointer]'))"),"live demonstration");
      await tap("#practice");
      checkRestart(initial,await observe(evaluate));
    }
  },{virtual:false});
  console.log("Lab browser and real time checks passed");
}

async function run(driver) {
  const {cdp,tap,touchPoint,navigate,evaluate,advance}=driver;
  const frames=[];
  const coverage=new Map();
  const inspect=async()=>{
    const frame=await observe(evaluate);
    frames.push(frame);
    recordChecks(coverage,frame,checkFrame(frame));
    return frame;
  };
  const open=async(mode,seed=0)=>{
    await navigate("lab/?mode="+mode+"&seed="+seed,"main[data-mode]");
    const frame=await inspect();
    assert.equal(frame.mode,mode);
    return frame;
  };
  try {
    const sizes=only ? [[390,844]] : [[320,568],[375,620],[390,844]];
    for(const [width,height] of sizes) {
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:true});
      if(!only || only==="sandbox") {
        const start=await open("sandbox");
        const visual=()=>evaluate("document.querySelector('#cube').innerHTML");
        const before=await visual();
        for(const [type,x] of [["touchStart",width/2],["touchMove",width/2+60],["touchEnd",0]]) {
          await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:x?[{x,y:height*.36}]:[]});
        }
        assert.notEqual(await visual(),before);
        await advance(1,249);
        assert.notEqual(await visual(),before);
        await advance(1,1);
        assert.equal(await visual(),before);
        assert.deepEqual((await inspect()).board,start.board);
        await tap("#flip");
        const reverse=await inspect();
        assert.notDeepEqual(reverse.front,start.front);
        for(const face of "ULBDRF") {
          await tap('[data-face="'+face+'"]');
          checkStableSelection(reverse,await inspect(),face);
        }
        await tap("#flip");
        for(const face of "ULBDRF") {
          await tap('[data-face="'+face+'"]');
          const selection=await inspect();
          checkStableSelection(start,selection,face);
          assert.deepEqual(selection.board,start.board);
          assert.equal(selection.moves,0);
          layout(selection,start);
          assert.ok(selection.previews.every(p=>p.arc===p.move));
        }
        await tap('[data-move="F"]',4);
        await advance(1,180);
        assert.notEqual(await visual(),before);
        assert.equal((await observe(evaluate)).busy,true);
        await advance(1,180);
        const after=await inspect();
        assert.equal(after.moves,1);
        assert.deepEqual(after.board,turn(start.board,"F"));
        layout(after,start);
        await tap("#undo");
        assert.deepEqual((await inspect()).board,start.board);
        let state=start.board;
        for(const token of ["y","L'","R2","U","B","D'","y'"]) {
          await move(driver,token);
          state=turn(state,token);
          assert.deepEqual((await inspect()).board,state);
        }
        await tap("#reset");
        assert.deepEqual((await inspect()).board,start.board);
      }
      if(!only || only==="parts") {
        for(const [seed,pos] of ["F","UF","UFR"].entries()) {
          await open("parts",seed);
          const pick=id=>tap('#cube [data-sticker="'+id+'"]');
          await pick(seed?"F:F":"UF:F");
          assert.equal((await inspect()).done,false);
          await pick(pos+":F");
          assert.equal((await inspect()).done,true);
        }
      }
      if(!only || only==="guide") {
        await open("guide");
        await tap('[data-face="R"]');
        checkTurnControls(await inspect(),"R");
        await move(driver,"R");
        assert.ok((await inspect()).done);
      }
      if(!only || only==="edge") {
        for(let seed=0;seed<8;seed++) {
          const from=await open("edge",seed);
          const shown=frame=>frame.pointers.filter(p=>p.visible && p.main).map(p=>p.kind);
          assert.deepEqual(shown(from),["source"]);
          assert.equal(from.arrow,null);
          await advance(1,550);
          const waiting=await inspect();
          assert.deepEqual(shown(waiting),["source"]);
          assert.equal(waiting.arrow,null);
          await advance(1,375);
          const growing=await inspect();
          assert.deepEqual(shown(growing),["source"]);
          assert.ok(growing.arrow.length>0);
          await advance(1,375);
          const to=await inspect();
          assert.deepEqual(shown(to).sort(),["destination","source"]);
          assert.ok(to.arrow.length>growing.arrow.length);
          assert.deepEqual(to.arrow.start,growing.arrow.start);
          await advance(12,1000);
          const settled=await inspect();
          assert.deepEqual(settled.pointers,to.pointers);
          assert.deepEqual(settled.arrow,to.arrow);
          assert.equal(await evaluate("document.querySelector('#stage').getAnimations({subtree:true}).length"),0);
          await tap('[data-face="U"]');
          const picked=await inspect();
          assert.deepEqual(picked.pointers,to.pointers);
          assert.deepEqual(picked.arrow,to.arrow);
          assert.deepEqual(picked.board,to.board);
          assert.deepEqual(from.board,to.board);
          assert.equal(to.moves,0);
          const token=["R","F","L","B"][seed%4]+(seed>=4?"'":"");
          const geometry=kind=>to.pointers.find(p=>p.kind===kind).geometry;
          checkQuarterTrace(token,geometry("source"),geometry("destination"),growing.arrow.end);
          const target=to.pointers.find(p=>p.kind==="destination").at.split(":")[0];
          const source=from.pointers.find(p=>p.kind==="source").at.split(":")[0];
          assert.equal(turn(from.board,token).U[target],"W");
          assert.equal(landing(source,token),target);
        }
        await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
        const reduced=await open("edge");
        assert.ok(reduced.pointers.every(p=>p.visible));
        assert.ok(reduced.arrow.length>0);
        await advance(1,1600);
        const stationary=await inspect();
        assert.deepEqual(stationary.pointers,reduced.pointers);
        assert.deepEqual(stationary.arrow,reduced.arrow);
        await cdp.send("Emulation.setEmulatedMedia",{features:[]});
        const edge=await open("edge");
        assert.equal(edge.guide,null);
        await tap('[data-face="R"]');
        const selected=await inspect();
        assert.equal(selected.selected,"R");
        assert.deepEqual(selected.board,edge.board);
        assert.deepEqual(selected.pointers,edge.pointers);
        await tap('[data-move="R\'"]');
        await advance(6,100);
        assert.equal((await inspect()).done,false);
        await tap("#undo");
        assert.deepEqual((await inspect()).board,edge.board);
        await move(driver,"y");
        await tap("#hint");
        const next=await inspect();
        await move(driver,next.guide.token);
        assert.ok((await inspect()).done);
      }
      if(!only || only==="tempo") await compareTempos(driver,inspect,width);
      if(!only || only==="daisy") {
        const initial=await open("daisy");
        assert.equal(initial.progress,"0/4");
        assert.ok(initial.boxes.some(b=>b.id==="practice"));
        await tap("#practice");
        const support=async(move=null,requested=false)=>{
          await advance(36,100);
          const frame=await inspect();
          const count=petals(frame.board).length;
          const buttons=requested || count===0;
          // A hidden route may ask for a regrip first. Check the same physical
          // move and level of assistance, then undo to keep testing the detour.
          const grip=frame.grips.find(g=>g.lit)?.move;
          if(move && grip) {
            checkGripCue(frame,grip);
            assert.equal(frame.guide,null);
            await driver.tap('[data-move="'+grip+'"]');
            await advance(36,100);
            const aligned=await inspect();
            assert.deepEqual(aligned.board,turn(frame.board,grip));
            assert.equal(aligned.moves,frame.moves+1);
            const expected=landing(move[0],grip)+move.slice(1);
            checkSupport(aligned,{move:expected,buttons,answer:buttons});
            assert.deepEqual(turn(aligned.board,expected),turn(turn(frame.board,move),grip));
            if(move.endsWith("2")){
              assert.ok(aligned.depth);
              assert.equal(petals(turn(aligned.board,expected)).length,count+1);
            }
            await tap("#undo");
            const restored=await inspect();
            assert.deepEqual(restored.board,frame.board);
            assert.equal(restored.selected,frame.selected);
            assert.equal(restored.moves,frame.moves);
            return frame;
          }
          checkSupport(frame,{move,buttons,answer:buttons});
          if(move?.endsWith("2")) {
            assert.ok(frame.depth);
            assert.equal(petals(turn(frame.board,move)).length,count+1);
          }
          return frame;
        };
        const rightward=async color=>{
          const centerX=()=>evaluate(`(() => {
            const p=[...document.querySelectorAll('#cube [data-color="${color}"]')]
              .find(node=>node.dataset.sticker.length===3);
            if(!p) return null;
            const box=p.getBBox();
            return box.x+box.width/2;
          })()`);
          const xs=[await centerX()];
          for(let i=0;i<8;i++) {
            await advance(1,60);
            xs.push(await centerX());
          }
          checkRightward(xs);
        };
        await advance(1,1500);
        await rightward(initial.board.F.F);
        // Do not use move() for the second tap: it would silently reselect the face.
        const repeatTurn=async token=>{
          await tap('[data-move="'+token+'"]');
          await advance(6,100);
          return inspect();
        };
        const first=await support("R2");
        checkFrontRight(first,"B");
        checkRegrip(initial,first,"y'");
        await tap('[data-face="L"]');
        const left=await inspect();
        checkStableSelection(first,left,"L");
        checkSupport(left);
        assert.match(left.note,/左面/);
        await advance(20,100);
        assert.deepEqual(await inspect(),left);
        await tap('[data-face="R"]');
        const restored=await inspect();
        checkStableSelection(first,restored,"R");
        checkSupport(restored,{move:"R2",buttons:true,answer:true});

        await tap("#flip");
        assert.match((await inspect()).note,/実線から点線へ/);
        await tap("#flip");
        await support("R2");
        await tap("#hint");
        const quarter=await support("R",true);
        assert.deepEqual(quarter.board,first.board);
        assert.equal(quarter.canUndo,false);
        await tap('[data-face="B"]');
        const hidden=await inspect();
        checkStableSelection(quarter,hidden,"B");
        checkSupport(hidden);
        await tap("#hint");
        const requested=await support("R",true);
        assert.equal(requested.selected,undefined);
        assert.deepEqual(requested.board,first.board);
        await tap('[data-face="L"]');
        await move(driver,"L2");
        assert.deepEqual((await inspect()).board,turn(first.board,"L2"));
        await tap("#undo");
        const undone=await inspect();
        checkStableSelection(quarter,undone,"L");
        checkSupport(undone);
        await advance(25,100);
        checkStableSelection(quarter,await inspect(),"L");
        await tap("#reset");
        const earlySelection=await inspect();
        await tap('[data-face="F"]');
        await advance(25,100);
        checkStableSelection(earlySelection,await inspect(),"F");
        await tap("#reset");
        await support("R2");
        await tap('[data-face="R"]');
        await support("R2");
        await move(driver,"R2");
        const lifted=await inspect();
        checkTurnControls(lifted);
        assert.deepEqual(lifted.board,turn(first.board,"R2"));
        await advance(1,350);
        await rightward(lifted.board.F.F);
        const second=await support("R2");
        checkFrontRight(second,"O");
        checkRegrip(lifted,second,"y'");
        await tap('[data-face="R"]');
        await support("R2");
        await move(driver,"R2");
        const guidedTwo=await support();
        checkGripCue(guidedTwo,"y'");
        const practiceBoards=[lifted.board,guidedTwo.board];
        for(let i=0;i<2;i++) {
          await move(driver,"y'");
          const ready=await support();
          checkFrontRight(ready,"GR"[i]);
          checkGripCue(ready);
          await move(driver,"R2");
          const next=await support();
          assert.equal(next.progress,(i+3)+"/4");
          practiceBoards.push(next.board);
        }
        // Interrupting the very first regrip leaves the original orientation intact.
        await tap("#reset");
        await advance(1,1500);
        await advance(1,240);
        await tap("#hint");
        const early=await support("F",true);
        assert.deepEqual(early.board,initial.board);
        assert.equal(early.canUndo,false);
        // Choosing another face before the automatic regrip keeps the original orientation.
        await tap("#reset");
        await move(driver,"F2");
        await move(driver,"R2");
        const two=await support();
        checkGripCue(first);
        checkGripCue(second);
        checkGripCue(two,"y'");
        for(const token of ["y","y'"]) {
          await move(driver,token);
          const rotated=await support();
          checkGripCue(rotated);
          assert.deepEqual(rotated.board,turn(two.board,token));
          assert.equal(rotated.progress,"2/4");
          await tap("#undo");
          const restored=await support();
          assert.deepEqual(restored.board,two.board);
          checkGripCue(restored,"y'");
        }
        assert.deepEqual(guidedTwo.front,second.front,"do not aim the camera at the third answer");
        await tap('[data-face="U"]');
        checkGripCue(await inspect());
        await move(driver,"U");
        checkGripCue(await support());
        await tap("#undo");
        assert.deepEqual((await support()).board,two.board);
        await tap("#hint");
        const help=await support("B",true);
        checkGripCue(help,"y");
        assert.deepEqual(help.board,two.board);
        assert.equal(help.moves,two.moves);
        await move(driver,"B");
        await support();
        await tap("#undo");
        assert.equal((await support()).selected,"B","undo keeps the chosen face");
        await move(driver,"F2");
        const lostPetal=await support("F2");
        assert.match(lostPetal.note,/外れ/);
        checkTurnControls(lostPetal,"F");
        checkTurnControls(await repeatTurn("F2"));
        const recovered=await support();
        assert.deepEqual(recovered.board,two.board);
        checkGripCue(recovered);
        await tap("#undo");
        await tap("#undo");
        assert.deepEqual((await support()).board,two.board);
        await tap("#reset");
        assert.deepEqual((await support("R2")).board,first.board);
        for(const direction of ["F","F'"]) {
          await tap("#reset");
          await move(driver,direction);
          checkTurnControls(await support(direction),"F");
          checkTurnControls(await repeatTurn(direction));
          const alternative=await support("R2");
          assert.deepEqual(alternative.board,turn(initial.board,"F2"));
          assert.equal(alternative.moves,2);
        }
        for(const direction of ["R","R'"]) {
          await tap("#reset");
          await support("R2");
          await move(driver,direction);
          const middle=await support(direction);
          checkTurnControls(middle,"R");
          assert.equal(middle.moves,1);
          const raised=await repeatTurn(direction);
          checkTurnControls(raised);
          assert.deepEqual(raised.board,lifted.board);
          const split=await support("R2");
          assert.deepEqual(split.board,second.board);
          assert.equal(split.moves,2);
          await tap("#undo");
          const undoneHalf=await support(direction);
          assert.deepEqual(undoneHalf.board,turn(first.board,direction));
          checkTurnControls(undoneHalf,"R");
          checkTurnControls(await repeatTurn(direction));
        }
        await tap("#reset");
        await support("R2");
        await move(driver,"R");
        const midway=await inspect();
        checkTurnControls(midway,"R");
        const quickRepeat=await repeatTurn("R");
        assert.deepEqual(quickRepeat.board,lifted.board);
        checkTurnControls(quickRepeat);
        await tap("#undo");
        checkTurnControls(await inspect(),"R");
        await tap('[data-face="L"]');
        const switchedFace=await inspect();
        checkStableSelection(midway,switchedFace,"L");
        checkTurnControls(switchedFace,"L");
        await tap("#undo");
        assert.deepEqual((await inspect()).board,first.board);
        await move(driver,"R");
        await move(driver,"y'");
        checkTurnControls(await inspect());
        await tap("#reset");
        await move(driver,"U");
        checkTurnControls(await inspect(),"U");
        checkTurnControls(await repeatTurn("U2"),"U");
        checkTurnControls(await repeatTurn("U"),"U");
        assert.deepEqual((await inspect()).board,initial.board);
        await move(driver,"F2");
        const onePetal=await inspect();
        assert.equal(petals(onePetal.board).length,1);
        checkTurnControls(onePetal);
        for(const [remove,restore] of [["F","F'"],["F2","F2"]]) {
          await move(driver,remove);
          const lost=await inspect();
          assert.equal(petals(lost.board).length,0);
          checkTurnControls(lost,"F");
          const recovered=await repeatTurn(restore);
          assert.deepEqual(recovered.board,onePetal.board);
          checkTurnControls(recovered);
          await tap("#undo");
          checkTurnControls(await inspect(),"F");
          checkTurnControls(await repeatTurn(restore));
        }
        await move(driver,"D2");
        checkTurnControls(await inspect(),"D");
        await tap("#reset");
        checkTurnControls(await inspect());
        await support("R2");
        await move(driver,"R2");
        await advance(1,350);
        await advance(1,240);
        await tap("#undo");
        assert.deepEqual((await support("R2")).board,first.board);
        await move(driver,"R2");
        await advance(1,350);
        await advance(1,240);
        await tap("#hint");
        const interrupted=await support("F",true);
        assert.deepEqual(interrupted.board,lifted.board);
        assert.equal(interrupted.moves,1);
        await tap("#reset");
        await move(driver,"R2");
        await support("F2");
        for(const token of ["F2","L2","B2"]) {
          await move(driver,token);
          await support();
        }
        await open("daisy");
        await tap("#practice");
        for(const token of ["F","F","R","R"]) await move(driver,token);
        const quarters=await support();
        assert.deepEqual(quarters.board,two.board);
        checkGripCue(quarters,"y'");
        let previous=quarters;
        for(const token of ["y'","F2","y'","F2"]) {
          await move(driver,token);
          const current=await support();
          checkGripCue(current);
          assert.deepEqual(current.board,turn(previous.board,token));
          previous=current;
        }
        assert.ok(previous.done);
        await open("daisy");
        const boards=[];
        for(const reduced of [false,true]) {
          if(reduced) {
            await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
            await tap("#replay",2);
            checkRestart(initial,await inspect());
          }
          await advance(1,1500);
          for(let i=0;i<4;i++) {
            const beforeGrip=await inspect();
            if(reduced) await advance(1,480);
            else await rightward(beforeGrip.board.F.F);
            const quick=i>0;
            const midpoint=quick?475:925;
            if(reduced) {
              const immediate=await inspect();
              assert.ok(immediate.arrow && immediate.pointers.every(p=>p.visible));
            } else {
              const start=await inspect();
              assert.equal(start.depth.phase,"source");
              assert.deepEqual(start.pointers.filter(p=>p.visible).map(p=>p.kind),["source"]);
              await advance(1,midpoint);
              const [x,y]=await evaluate(`(() => {
                const path=document.querySelector('#cube [data-arc=front] path');
                const point=path.getPointAtLength(path.getTotalLength());
                return [point.x,point.y];
              })()`);
              assert.ok(Math.hypot(x-151.17,y-81.3)<.5,"arc reaches the middle at half time");
            }
            await advance(1,(quick?750:1350)-(reduced?0:midpoint));
            const cue=await inspect();
            assert.equal(cue.guide.token,"R2");
            checkFrontRight(cue,"BOGR"[i]);
            assert.ok(cue.depth);
            assert.equal(cue.pointers.length,2);
            assert.ok(cue.pointers.every(p=>p.visible && p.inside && p.main));
            assert.ok(cue.arrow.inside);
            assert.deepEqual(beforeGrip.board,i?boards[i-1]:initial.board);
            checkRegrip(beforeGrip,cue,"y'");
            const middle="FR:F";
            const center=id=>`(() => {
              const p=document.querySelector('#cube [data-sticker="${id}"]');
              const b=p.getBBox();
              return [b.x+b.width/2,b.y+b.height/2];
            })()`;
            const expected=await evaluate(center(middle));
            await advance(1,quick?150:350);
            const picture=()=>evaluate("document.querySelector('#cube').innerHTML");
            const still=await picture();
            await advance(1,250);
            assert.equal((await picture())===still,reduced,"turn animation respects reduced motion");
            if(!reduced) {
              // At 90° the original white sticker must occupy the same
              // screen position as the intermediate slot before the turn.
              const actual=await evaluate(center(cue.guide.source+":D"));
              assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<1,middle);
            }
            await advance(1,250);
            const result=await inspect();
            checkLift(cue,result);
            assert.deepEqual(result.board,practiceBoards[i]);
            assert.equal(result.progress,(i+1)+"/4");
            if(reduced) assert.deepEqual(result.board,boards[i]);
            else boards.push(result.board);
            if(i<3) await advance(1,200);
            else if(reduced) assert.ok(result.front.includes("U:U"));
            else {
              assert.deepEqual(result.front,cue.front,"finish the turn before moving the camera");
              // The front center stays in sight as the camera rises. Reject
              // instant cuts, delayed cuts and a change of horizontal angle.
              const [x,startY]=await evaluate(center("F:F"));
              let y=startY;
              for(let sample=0;sample<8;sample++) {
                await advance(1,60);
                const [nextX,nextY]=await evaluate(center("F:F"));
                assert.ok(Math.abs(nextX-x)<1 && nextY>y && nextY-y<15,"continuous reveal");
                y=nextY;
              }
              assert.ok(y-startY>50);
            }
          }
          const end=await inspect();
          assert.deepEqual(end.board,boards[3]);
          assert.ok(end.done && end.front.filter(id=>id.endsWith(":U")).length===9);
          await advance(10,1000);
          assert.deepEqual(await inspect(),end);
        }
        await tap("#practice");
        await advance(1,1500);
        await move(driver,"R");
        checkTurnControls(await inspect(),"R");
        checkTurnControls(await repeatTurn("R"));
        assert.deepEqual((await inspect()).board,boards[0]);
        await advance(1,350);
        const instant=await inspect();
        checkSupport(instant,{move:"R2"});
        assert.deepEqual(instant.board,second.board);
        for(let i=1;i<4;i++) {
          if(i>1) await move(driver,"y'");
          for(let part=0;part<2;part++) {
            const before=await inspect();
            await tap("#hint");
            const hint=await inspect();
            assert.equal(hint.guide.token,"R");
            assert.deepEqual(hint.board,before.board);
            if(part===0) {
              await move(driver,"R");
              checkTurnControls(await inspect(),"R");
            } else checkTurnControls(await repeatTurn("R"));
          }
          assert.deepEqual((await inspect()).board,boards[i]);
        }
        await cdp.send("Emulation.setEmulatedMedia",{features:[]});
        await open("daisy");
        await tap("#practice",2);
        checkRestart(initial,await inspect());
        await move(driver,"F2");
        assert.deepEqual((await inspect()).board,turn(initial.board,"F2"));
        await tap("#undo");
        checkRestart(initial,await inspect());
        const fixedBoards=[];
        for(const token of ["F2","R2","B2","L2"]) {
          await move(driver,token);
          const fixed=await inspect();
          assert.deepEqual(fixed.board,turn(fixedBoards.at(-1) ?? initial.board,token));
          fixedBoards.push(fixed.board);
        }
        assert.ok((await inspect()).done);
        await tap("#reset");
        for(const [i,side] of [..."FRBL"].entries()) {
          await move(driver,side);
          await move(driver,side);
          assert.deepEqual((await inspect()).board,fixedBoards[i],"fixed-orientation half turn");
        }
        await open("daisy");
        await advance(1,1500);
        await advance(1,480);
        await advance(1,1700);
        await advance(1,250);
        await tap("#replay",2);
        checkRestart(initial,await inspect());
        await advance(1,1500);
        await advance(1,200);
        await tap("#practice");
        checkRestart(initial,await inspect());
        await advance(40,2000);
        const afterInterrupt=await support("R2");
        checkRegrip(initial,afterInterrupt,"y'");
        assert.equal(afterInterrupt.moves,0);
        assert.equal(afterInterrupt.canUndo,false);
        await open("daisy");
        await advance(1,1500);
        await evaluate("document.querySelector('#mode').value='sandbox';document.querySelector('#mode').dispatchEvent(new Event('change'))");
        const switched=await inspect();
        assert.equal(switched.mode,"sandbox");
        await advance(40,2000);
        assert.deepEqual(await inspect(),switched);
        const blocked=await open("daisy",1);
        checkSupport(blocked);
        await tap("#hint");
        await advance(1,480);
        await advance(1,1540);
        await tap("#reset");
        await advance(1,3500);
        checkRestart(blocked,await inspect());
        await move(driver,"U'");
        await tap("#hint");
        await advance(1,500);
        const clearHint=await inspect();
        assert.equal(clearHint.guide.token,"R");
        assert.equal(clearHint.depth,null);
        await tap("#reset");
        checkRestart(blocked,await inspect());
        assert.match(blocked.note,/あと1枚.*下/);
        await tap('[data-face="R"]');
        const question=await inspect();
        checkStableSelection(blocked,question,"R");
        assert.match(question.note,/花びら.*どうなる/);
        await tap('[data-move="R2"]');
        await advance(6,100);
        const exchanged=await inspect();
        assert.equal(exchanged.progress,"3/4");
        checkTurnControls(exchanged,"R");
        assert.match(exchanged.note,/入れ替わった.*戻す/);
        await tap("#undo");
        const restoredSpace=await inspect();
        assert.deepEqual(restoredSpace.board,blocked.board);
        assert.equal(restoredSpace.note,question.note);
        checkTurnControls(restoredSpace,"R");
        await tap("#hint");
        await checkBlockedHalf(driver,inspect,restoredSpace);
        const setupHint=await inspect();
        assert.deepEqual(setupHint.board,blocked.board);
        assert.equal(setupHint.moves,0);
        assert.match(setupHint.note,/右上.*空け/);
        checkSpace(blocked.board,turn(blocked.board,setupHint.guide.token),"DR");
        await move(driver,"U");
        assert.doesNotMatch((await inspect()).note,/空いた/);
        for(const [setup,lift] of [["U'","R2"],["D'","F2"],["U'","R"],["U'","R'"]]) {
          await tap("#reset");
          const fresh=await inspect();
          checkRestart(blocked,fresh);
          assert.equal(fresh.note,blocked.note);
          await move(driver,setup);
          const ready=await inspect();
          checkSpace(blocked.board,ready.board,"DR");
          checkTurnControls(ready,setup[0]);
          assert.match(ready.note,/3枚.*空いた/);
          await move(driver,lift);
          if(lift[1]!=="2") await move(driver,lift);
          const solved=await inspect();
          assert.ok(solved.done);
          assert.match(solved.note,/最初の3枚/);
          checkTurnControls(solved,null);
          await tap("#undo");
          assert.equal((await inspect()).done,false);
        }
        await tap("#reset");
        for(const direction of ["R","R'"]) {
          await move(driver,direction);
          assert.match((await inspect()).note,/外れ/);
          await move(driver,direction);
          const splitSwap=await inspect();
          assert.deepEqual(splitSwap.board,exchanged.board);
          assert.match(splitSwap.note,/入れ替わった.*戻す.*2回/);
          await tap("#undo");
          await tap("#undo");
          assert.deepEqual((await inspect()).board,blocked.board);
        }
        await move(driver,"y'");
        await move(driver,"U'");
        assert.match((await inspect()).note,/3枚.*空いた/);
        await move(driver,"B2");
        assert.ok((await inspect()).done);
        const sideways=await open("daisy",2);
        checkSupport(sideways);
        assert.match(sideways.note,/上の段.*向き/);
        assert.match(sideways.note,/花びらになっていない白い辺.*タップ/);
        const pickEdge=id=>tap('#cube [data-sticker="'+id+'"]');
        // Locate the physical edge by both colors, independently of the chosen sticker.
        const checkWhiteRing=async(frame,tracking=true)=>{
          const [position]=frame.stickers.find(([id,color])=>{
            const p=id.split(":")[0];
            return color==="W" && p.length===2 && pieceColors(frame.board,[p])[0]==="BW";
          });
          const marks=await evaluate(`[...document.querySelectorAll("#stage [data-edge-ring]")].map(g=>{
            const circle=g.querySelector("circle"), matrix=circle.getCTM();
            const sticker=g.previousElementSibling;
            const box=sticker.getBBox();
            const center=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(sticker.getCTM());
            const {a,b,c,d,e,f}=matrix;
            return {at:sticker.dataset.sticker,offset:Math.hypot(center.x-e,center.y-f),
              ratio:2*Math.abs(a*d-b*c)/(a*a+b*b+c*c+d*d),visible:g.checkVisibility(),
              main:Boolean(g.closest("#cube"))};
          })`);
          assert.equal(marks.length,tracking?1:0);
          if(tracking) {
            assert.equal(marks[0].at,position);
            assert.equal(marks[0].main,frame.front.includes(position));
            assert.ok(marks[0].visible && marks[0].offset<.2);
            assert.ok(marks[0].ratio>0 && marks[0].ratio<.99,"ring should follow the sticker plane");
            coverage.get(frame.seed).add("ring");
          }
          if(frame.selected) {
            const lit=await evaluate(`[...document.querySelectorAll("#stage [data-sticker]")]
              .filter(s=>getComputedStyle(s).opacity==="1").map(s=>s.dataset.sticker)`);
            assert.deepEqual(lit.sort(),frame.layer.slice().sort());
            assert.equal(await evaluate('document.querySelectorAll("#stage [data-layer]:not([data-sticker])").length'),0);
          }
        };
        const checkDiscovery=async(found=false)=>{
          const frame=await inspect();
          checkRestart(sideways,frame);
          checkSupport(frame);
          assert.equal(frame.progress,"3/4");
          assert.deepEqual(frame.projection,sideways.projection);
          assert.equal(await evaluate('document.querySelectorAll("#faces button:enabled,#grips button:enabled").length'),found?8:0);
          await checkWhiteRing(frame,found);
          if(found) assert.match(frame.note,/見つけた.*横.*中段/);
          return frame;
        };
        await checkDiscovery();
        // Keyboard users must be able to pass discovery without a pointer.
        const key=async(key,code,windowsVirtualKeyCode)=>{
          for(const type of ["rawKeyDown","keyUp"])
            await cdp.send("Input.dispatchKeyEvent",{type,key,code,windowsVirtualKeyCode});
        };
        const tabTo=async id=>{
          for(let i=0;i<32;i++) {
            await key("Tab","Tab",9);
            if(await evaluate("document.activeElement.dataset.sticker")===id) return;
          }
          assert.fail("Cannot tab to "+id);
        };
        await tabTo("UF:F");
        await key("Enter","Enter",13);
        assert.match((await checkDiscovery()).note,/花びら/);
        assert.equal(await evaluate("document.activeElement.dataset.sticker"),"UF:F");
        for(const [id,press] of [["UR:R",[" ","Space",32]],["UR:U",["Enter","Enter",13]]]) {
          await tabTo(id);
          await key(...press);
          await checkDiscovery(true);
          assert.equal(await evaluate("document.querySelectorAll('#cube [tabindex]').length"),0);
          await tap("#reset");
        }
        for(const [sticker,reason] of [["UFR:R",/角/],["UF:F",/花びら/],["F:F",/センター/],["FR:R",/白/]]) {
          await pickEdge(sticker);
          assert.match((await checkDiscovery()).note,reason);
        }
        await tap("#hint");
        assert.match((await checkDiscovery()).note,/横/);
        const point=await evaluate(`(() => {
          const r=document.querySelector('#cube [data-sticker="UR:R"]').getBoundingClientRect();
          return {x:r.x+r.width/2,y:r.y+r.height/2};
        })()`);
        for(const [type,touchPoints] of [["touchStart",[point]],["touchMove",[{...point,x:point.x-45}]],["touchEnd",[]]]) {
          await cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
        }
        await advance(3,100);
        await checkDiscovery();
        await pickEdge("UR:R");
        await checkDiscovery(true);
        await tap("#flip");
        await checkWhiteRing(await inspect());
        await tap("#flip");
        await move(driver,"y");
        await checkWhiteRing(await inspect());
        await tap("#undo");
        await tap('[data-face="R"]');
        await tap('[data-move="R"]');
        await advance(1,180);
        await checkWhiteRing(await inspect());
        await advance(2,100);
        await tap("#undo");
        checkTurnControls(await inspect(),"R");
        await tap("#reset");
        await checkDiscovery();
        await pickEdge("UR:U");
        await checkDiscovery(true);
        await tap('[data-face="R"]');
        const pickedSide=await inspect();
        await checkWhiteRing(pickedSide);
        checkStableSelection(sideways,pickedSide,"R");
        assert.match(pickedSide.note,/横.*中段/);
        await tap("#hint");
        await advance(24,100);
        const frontHint=await inspect();
        await checkWhiteRing(frontHint);
        checkSupport(frontHint,{move:"R'",buttons:true,answer:true});
        assert.deepEqual(frontHint.board,sideways.board);
        assert.equal(frontHint.moves,0);
        assert.match(frontHint.note,/白.*青.*中段/);
        assert.equal(frontHint.pointers.find(p=>p.kind==="source").at,"UR:U");
        assert.equal(frontHint.pointers.find(p=>p.kind==="destination").at,"FR:F");
        for(const [out,setup,lift,position] of [["R'","U","F'","FR"],["R","U'","B","RB"]]) {
          await tap("#reset");
          checkRestart(sideways,await inspect());
          await pickEdge("UR:R");
          await move(driver,out);
          const middle=await inspect();
          await checkWhiteRing(middle);
          checkTurnControls(middle,"R");
          assert.match(middle.note,/中段.*空いて/);
          await move(driver,setup);
          const ready=await inspect();
          await checkWhiteRing(ready);
          checkTurnControls(ready,"U");
          assert.match(ready.note,/3枚.*空いた/);
          for(const frame of [middle,ready]) {
            assert.deepEqual(pieceColors(frame.board,[position]),pieceColors(sideways.board,["UR"]));
            assert.deepEqual(pieceColors(frame.board,petals(frame.board)),pieceColors(sideways.board,petals(sideways.board)));
          }
          await tap("#undo");
          const restoredMiddle=await inspect();
          assert.deepEqual(restoredMiddle.board,middle.board);
          assert.equal(restoredMiddle.note,middle.note);
          await move(driver,setup);
          await move(driver,lift);
          assert.ok((await inspect()).done);
          await checkWhiteRing(await inspect(),false);
          await tap("#undo");
          await checkWhiteRing(await inspect());
        }
        await tap("#reset");
        await pickEdge("UR:U");
        await move(driver,"R2");
        assert.match((await inspect()).note,/下の段.*中段/);
        await move(driver,"R");
        assert.match((await inspect()).note,/中段.*空いて/);
        await tap("#reset");
        await pickEdge("UR:U");
        await move(driver,"R");
        const rearEdge=await inspect();
        await tap("#hint");
        coverage.get(rearEdge.seed).add(await checkBlocked(driver,inspect,rearEdge,"B","RB","R",checkWhiteRing));
        await advance(1,480);
        assert.equal((await inspect()).guide.token,"U'");
        await move(driver,"U'");
        const clearedRear=await inspect();
        await tap("#hint");
        await advance(1,500);
        const rearGrip=await inspect();
        checkGripCue(rearGrip,"y");
        assert.deepEqual(rearGrip.board,clearedRear.board);
        await move(driver,"y");
        await advance(1,500);
        const rearLift=await inspect();
        assert.equal(rearLift.guide.token,"R");
        assert.deepEqual(turn(rearLift.board,"R"),turn(turn(clearedRear.board,"B"),"y"));
        await tap("#undo");
        await tap("#undo");
        await tap("#undo");
        const undoneExit=await inspect();
        assert.deepEqual(undoneExit.board,sideways.board);
        assert.equal(undoneExit.moves,0);
        checkTurnControls(undoneExit,"R");
        await checkWhiteRing(undoneExit);

        await navigate("lab/?mode=daisy&seed=2&example=blocked","main[data-mode]");
        const frontEdge=await inspect();
        assert.deepEqual(frontEdge.board,turn(sideways.board,"R'"));
        await checkWhiteRing(frontEdge);
        await tap("#hint");
        await advance(1,500);
        await advance(1,1600);
        assert.equal(await evaluate('document.querySelectorAll("#cube [data-blocked-cross]").length'),1);
        await tap('[data-face="U"]');
        await advance(1,3000);
        const skipped=await inspect();
        checkSupport(skipped);
        checkTurnControls(skipped,"U");
        await checkWhiteRing(skipped);
        await move(driver,"U");
        await tap("#hint");
        await advance(1,500);
        await advance(1,1600);
        assert.equal(await evaluate('document.querySelectorAll("[data-blocked-cross]").length'),0);
        assert.equal((await inspect()).guide.token,"F'");
        await tap("#reset");
        checkRestart(frontEdge,await inspect());
        await checkWhiteRing(await inspect());
        await navigate("lab/?mode=daisy&seed=3&example=blocked","main[data-mode]");
        const occupied=await inspect();
        await tap("#hint");
        await advance(1,500);
        await advance(1,1600);
        assert.equal(await evaluate('document.querySelectorAll("#cube [data-blocked-cross]").length'),1);
        await tap('[data-face="U"]');
        await advance(1,3000);
        const interruptedWarning=await inspect();
        checkTurnControls(interruptedWarning,"U");
        checkSupport(interruptedWarning);
        checkGripCue(interruptedWarning);
        assert.deepEqual(interruptedWarning.board,occupied.board);
        await move(driver,"U'");
        await tap("#hint");
        await advance(1,500);
        await advance(1,1600);
        assert.equal(await evaluate('document.querySelectorAll("[data-blocked-cross]").length'),0);
        assert.equal((await inspect()).guide.token,"R");
        await tap("#reset");
        checkRestart(occupied,await inspect());
        // Reproduce the original back-face report even if earlier hints change.
        const free=await open("daisy",3);
        for(const token of ["L'","R","F'"]) await move(driver,token);
        const rear=await inspect();
        await tap("#hint");
        await advance(1,500);
        const request=await inspect();
        assert.deepEqual(request.board,rear.board);
        assert.equal(request.moves,rear.moves);
        checkFrontRight(request,rear.board.R.R);
        checkGripCue(request,"y");
        await move(driver,"y");
        await advance(1,500);
        const visible=await inspect();
        checkFrontRight(visible,rear.board.B.B);
        assert.deepEqual(visible.board,turn(rear.board,"y"));
        assert.equal(visible.guide.token,"R");
        await tap("#undo");
        const restoredGrip=await inspect();
        assert.deepEqual(restoredGrip.board,rear.board);
        checkGripCue(restoredGrip,"y");
        await tap("#reset");
        checkRestart(free,await inspect());
        for(let seed=0;seed<4;seed++) {
          let before=await open("daisy",seed);
          if(seed===2) await pickEdge("UR:R");
          if(!seed) {
            await tap("#practice");
            before=await inspect();
          }
          const undoGrips=[];
          let priorLift;
          for(let step=0;!before.done && step<16;step++) {
            await tap("#hint");
            if(seed===1 && step===0) coverage.get(before.seed).add(await checkBlockedHalf(driver,inspect,before));
            else if(seed===2 && before.board.R.FR==="W" && before.board.U.UF==="W") {
              coverage.get(before.seed).add(await checkBlocked(driver,inspect,before,"F'","FR","R",checkWhiteRing));
              await advance(1,480);
              const setup=await inspect();
              await checkWhiteRing(setup);
              assert.equal(setup.guide.token,"U");
            }
            else if(seed===3 && before.board.F.FR==="W" && before.board.U.UR==="W" && before.progress==="3/4")
              coverage.get(before.seed).add(await checkBlocked(driver,inspect,before));
            let start=await inspect();
            if(start.note==="見やすい角度に移動中") {
              await advance(1,480);
              start=await inspect();
            }
            assert.deepEqual(start.board,before.board);
            assert.equal(start.moves,before.moves);
            {
              for(let grips=0; ;grips++) {
                checkFrontRight(start,before.board.R.R);
                const grip=start.grips.find(g=>g.lit)?.move;
                if(!grip) break;
                assert.ok(grips<2,"unnecessary regrips");
                checkGripCue(start,grip);
                assert.equal(start.pointers.length,0);
                await tap('[data-move="'+grip+'"]');
                await advance(1,360);
                const next=await inspect();
                assert.deepEqual(next.board,turn(start.board,grip));
                assert.equal(next.moves,start.moves+1);
                assert.equal(next.progress,start.progress);
                undoGrips.unshift(grip==="y"?"y'":"y");
                before=next;
                // Sample the arc relative to arrival, including a change in elevation.
                if(!next.pointers.length && !next.grips.some(g=>g.lit)) await advance(1,500);
                start=await inspect();
                assert.deepEqual(start.board,before.board);
                assert.equal(start.moves,before.moves);
              }
            }
            assert.equal(start.pointers.length,2);
            assert.ok(start.pointers.every(p=>p.main));
            await advance(1,925);
            const mid=await inspect();
            await advance(1,375);
            const end=await inspect();
            assert.ok(end.pointers.every(p=>p.visible && p.main && p.inside));
            assert.ok(end.arrow.inside);
            assert.equal(end.arrow.path.split("M").length,2,"one continuous path");
            const geometry=kind=>end.pointers.find(p=>p.kind===kind).geometry;
            const token=end.guide.token;
            if(token[0]==="U") {
              const source=end.pointers.find(p=>p.kind==="source").at;
              assert.equal(source.slice(-2),":U");
              assert.equal(end.board.U[source.split(":")[0]],"W","show the existing petal moving");
            }
            coverage.get(end.seed).add(checkQuarterTrace(token,geometry("source"),geometry("destination"),mid.arrow.end));
            {
              await tap('[data-face="'+token[0]+'"]');
              const selected=await inspect();
              checkStableSelection(end,selected,token[0]);
              checkFrontRight(selected,start.board.R.R);
            }
            await move(driver,token);
            before=await inspect();
            assert.deepEqual(before.board,turn(start.board,token));
            checkTurnControls(before,petals(before.board).length>petals(start.board).length ? null : token[0]);
            if(!seed) {
              const originalFace=undoGrips.reduce(landing,token[0]);
              if(step%2===0) priorLift={board:undoGrips.reduce(turn,start.board),side:originalFace};
              else {
                assert.equal(originalFace,priorLift.side);
                assert.deepEqual(undoGrips.reduce(turn,before.board),turn(priorLift.board,priorLift.side+"2"),
                  "two quarter turns reproduce the same physical half turn");
              }
            }
          }
          assert.ok(before.done);
        }
        await navigate("lab/?mode=daisy&view=manual","main[data-mode]");
        await advance(1,1500);
        await advance(1,480);
        const manualDemo=await inspect();
        assert.equal(manualDemo.guide.token,"F2");
        assert.equal(manualDemo.pointers.length,0);
        await tap("#practice");
        await tap("#hint");
        const manual=await inspect();
        assert.match(manual.note,/実線から点線へ/);
        assert.equal(manual.pointers.length,0);
        await open("daisy");
        await tap("#practice");
        await tap("#hint");
        await advance(1,200);
        await tap("#reset");
        checkRestart(initial,await inspect());
        await advance(20,100);
        const restarted=await support("R2");
        checkRegrip(initial,restarted,"y'");
        assert.equal(restarted.moves,0);
        assert.equal(restarted.canUndo,false);
        await move(driver,"F2");
        await tap("#hint");
        await advance(1,500);
        const partial=await inspect();
        assert.notEqual(partial.guide.destination,"UF");
        await move(driver,"F2");
        assert.match((await inspect()).note,/外れ/);
        await tap("#undo");
        assert.deepEqual((await inspect()).board,partial.board);
        for(const token of ["L2","B2","R2"]) await move(driver,token);
        assert.ok((await inspect()).done);
      }
      if(!only || only==="cross") {
        for(const [kind,path] of [
          ["transfer","L' R F' B U' B"],
          ["alternative","R2 L' R F' B U' B"],
          ["regrip","L' R F' B U' y R"]
        ]) {
          await open("daisy",3);
          for(const token of path.split(" ")) await move(driver,token);
          const end=await inspect();
          assert.ok(end.done);
          await tap("#next");
          const start=await inspect();
          checkChapterStart(end,start,"cross");
          assert.match(start.note,/花びら.*センター/);
          assert.equal(start.suggestions.length,0);
          await move(driver,"U");
          await tap("#undo");
          const undone=await inspect();
          assert.deepEqual(undone.board,start.board);
          assert.equal(undone.moves,0);
          assert.equal(undone.canUndo,false);
          assert.equal(undone.selected,"U");
          const checks=coverage.get("cross");
          checks.add(kind);
          await move(driver,"U");
          await tap("#reset");
          checkChapterStart(start,await inspect(),"cross");
          checks.add(kind+"-reset");
          await move(driver,"U");
          await navigate(await evaluate("location.href"),"main[data-mode]");
          checkChapterStart(start,await inspect(),"cross");
          checks.add(kind+"-reload");
        }
        const cross=await open("cross");
        const checks=coverage.get("cross");
        assert.equal(petals(cross.board).length,4);
        checks.add("standalone");
        await tap('[data-face="F"]');
        checkTurnControls(await inspect(),"F");
        await move(driver,"F");
        assert.match((await inspect()).note,/戻す/);
        await tap("#undo");
        assert.deepEqual((await inspect()).board,cross.board);
        checks.add("recovery");
        for(let i=0;i<8;i++) {
          await tap("#hint");
          const guided=await inspect();
          await move(driver,guided.guide.token);
          if((await inspect()).done) break;
        }
        assert.ok((await inspect()).done);
        checks.add("completion");
      }
      if(!only || only==="examples") {
        for(const mode of ["white-cross","three-slots","yellow-cross","yellow-alignment","three-more-corners","final-corners"]) {
          let frame=await open(mode);
          for(let i=0;i<200 && !frame.done;i++) {
            const expected=turn(frame.board,frame.guide.token);
            await tap("#step");
            await advance(6,100);
            const result=await inspect();
            assert.deepEqual(result.board,expected);
            layout(result,frame);
            frame=result;
            if(width!==390) break;
          }
          if(width===390) assert.ok(frame.done);
        }
      }
      requireCoverage(coverage,only);
      if(coverage.size) console.log(width,height,"coverage passed",Object.fromEntries([...coverage].map(([k,v])=>[k,v.size])));
      coverage.clear();
      if(frames.length) console.log(width,height,"passed",frames.length,"frames");
    }
    if(!only || only==="r2") {
      await open("sandbox");
      await checkR2(evaluate);
      console.log("R2 stills passed");
    }
    if(!only || only==="players") {
      for(const mode of ["edge","daisy"]) {
        await open(mode,13);
        const trace=await followText({evaluate,tap:touchPoint,advance});
        assert.ok(trace.length && (await inspect()).done);
        console.log("Visible text with help",mode,trace.length,"actions");
      }
      await open("daisy");
      await tap("#practice");
      const attempts=await explore(textInterface(driver));
      assert.ok(attempts.length && (await inspect()).done);
      console.log("No hints, progress only",attempts.length,"attempts");
    }
    assert.ok(frames.length,"No browser observations");
    if(process.env.LAB_TRACE) await writeFile(process.env.LAB_TRACE,JSON.stringify(frames));
  } catch(error) {
    const dir=await mkdtemp(join(tmpdir(),"lab-failure-"));
    console.error("Failure trace",dir,frames.at(-1)?.mode,frames.at(-1)?.note);
    await writeFile(join(dir,"frames.json"),JSON.stringify(frames));
    await writeFile(join(dir,"screen.png"),Buffer.from((await cdp.send("Page.captureScreenshot")).data,"base64"));
    throw error;
  }
}
