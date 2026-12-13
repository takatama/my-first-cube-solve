import assert from "node:assert/strict";
import {writeFile,mkdtemp,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {withBrowser,until} from "./harness/browser.js";
import {observe} from "./harness/observe.js";
import {checkTracking,trackedElevation,checkRestart,checkLift,checkFrame,checkQuarterTrace,layout,turn,landing} from "./harness/rules.js";
import {move,followText,explore,textInterface} from "./harness/players.js";

const only=process.argv[2]==="--only" ? process.argv[3] : null;
const groups=["sandbox","parts","guide","edge","daisy","cross","examples","players"];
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
  const inspect=async()=>{
    const frame=await observe(evaluate);
    frames.push(frame);
    checkFrame(frame);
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
        for(const face of "ULBDRF") {
          await tap('[data-face="'+face+'"]');
          const selection=await inspect();
          assert.equal(selection.selected,face);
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
      if(!only || only==="daisy") {
        const initial=await open("daisy");
        assert.equal(initial.progress,"0/4");
        assert.ok(initial.boxes.some(b=>b.id==="practice"));
        const boards=[];
        for(const reduced of [false,true]) {
          if(reduced) {
            await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
            await tap("#replay",2);
            checkRestart(initial,await inspect());
          }
          await advance(1,1500);
          let rest,landingPointer;
          for(let i=0;i<8;i++) {
            if(i%2 && !reduced) {
              let angle=trackedElevation(landingPointer);
              assert.ok(Math.abs(angle+45)<.1,"start 45 degrees below");
              for(let sample=1;sample<=3;sample++) {
                await advance(1,200);
                // At the horizon the top and bottom stickers are edge-on.
                const moving=await observe(evaluate);
                checkTracking(rest,moving,landingPointer.at);
                const tilt=trackedElevation(moving.pointers[0]);
                assert.ok(tilt>angle && tilt<45);
                if(sample===2) assert.ok(Math.abs(tilt)<.1);
                angle=tilt;
                assert.equal(moving.note.includes("見やすい向き"),i===1);
              }
              await advance(1,200);
            } else await advance(1,i%2?800:480);
            if(reduced) {
              const immediate=await inspect();
              assert.ok(immediate.arrow && immediate.pointers.every(p=>p.visible));
            }
            await advance(1,1350);
            const cue=await inspect();
            assert.equal(cue.pointers.length,2);
            assert.match(cue.guide.token,/^[FRBL]$/);
            if(i%2) {
              const source=cue.pointers.find(p=>p.kind==="source");
              assert.equal(source.at,landingPointer.at);
              assert.ok(Math.abs(trackedElevation(source)-trackedElevation(landingPointer)-90)<.1);
            }
            landingPointer=cue.pointers.find(p=>p.kind==="destination");
            assert.ok(cue.pointers.every(p=>p.visible && p.inside && p.main));
            assert.ok(cue.arrow.inside);
            assert.deepEqual(cue.board,i?boards[i-1]:initial.board);
            await advance(1,350);
            const picture=()=>evaluate("document.querySelector('#cube').innerHTML");
            const still=await picture();
            await advance(1,250);
            assert.equal((await picture())===still,reduced,"turn animation respects reduced motion");
            await advance(1,250);
            const result=await inspect();
            rest=result;
            checkLift(cue,result);
            assert.equal(result.progress,Math.floor((i+1)/2)+"/4");
            if(reduced) assert.deepEqual(result.board,boards[i]);
            else boards.push(result.board);
            await advance(1,500);
          }
          const end=await inspect();
          assert.ok(end.done && end.front.filter(id=>id.endsWith(":U")).length===9);
          await advance(10,1000);
          assert.deepEqual(await inspect(),end);
        }
        await cdp.send("Emulation.setEmulatedMedia",{features:[]});
        await tap("#practice",2);
        checkRestart(initial,await inspect());
        await move(driver,"F2");
        assert.deepEqual((await inspect()).board,boards[1]);
        await tap("#undo");
        checkRestart(initial,await inspect());
        for(const token of ["F2","R2","B2","L2"]) await move(driver,token);
        assert.ok((await inspect()).done);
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
        await advance(40,2000);
        checkRestart(initial,await inspect());
        await open("daisy");
        for(const ms of [1500,480,1700,500,500,400]) await advance(1,ms);
        assert.equal((await observe(evaluate)).pointers.length,1);
        await tap("#practice");
        await advance(40,2000);
        checkRestart(initial,await inspect());
        await open("daisy");
        await advance(1,1500);
        await evaluate("document.querySelector('#mode').value='sandbox';document.querySelector('#mode').dispatchEvent(new Event('change'))");
        const switched=await inspect();
        assert.equal(switched.mode,"sandbox");
        await advance(40,2000);
        assert.deepEqual(await inspect(),switched);
        for(let seed=0;seed<4;seed++) {
          let before=await open("daisy",seed);
          if(!seed) {
            await tap("#practice");
            before=await inspect();
          }
          for(let step=0;!before.done && step<16;step++) {
            await tap("#hint");
            await advance(1,500);
            const start=await inspect();
            assert.deepEqual(start.board,before.board);
            assert.equal(start.moves,before.moves);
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
            checkQuarterTrace(token,geometry("source"),geometry("destination"),mid.arrow.end);
            await move(driver,token);
            before=await inspect();
            assert.deepEqual(before.board,turn(start.board,token));
            if(!seed) assert.deepEqual(before.board,boards[step],"practice reproduces demonstration");
          }
          assert.ok(before.done);
        }
        await navigate("lab/?mode=daisy&view=manual","main[data-mode]");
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
        await advance(1,2000);
        assert.equal((await inspect()).guide,null,"interrupted camera must not restore a hint");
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
        const cross=await open("cross");
        await move(driver,"F");
        assert.match((await inspect()).note,/戻す/);
        await tap("#undo");
        assert.deepEqual((await inspect()).board,cross.board);
        for(let i=0;i<8;i++) {
          await tap("#hint");
          const guided=await inspect();
          await move(driver,guided.guide.token);
          if((await inspect()).done) break;
        }
        assert.ok((await inspect()).done);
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
      if(frames.length) console.log(width,height,"passed",frames.length,"frames");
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
