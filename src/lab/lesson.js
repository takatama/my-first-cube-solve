import {Cube, EDGES, CORNERS, FACES} from "../engine/cube.js";
import {STEPS, U_EDGES, D_EDGES, daisyDone, whiteCrossDone} from "../engine/conditions.js";
import {scramble} from "../engine/scramble.js";
import {planStep, solve} from "../engine/solver.js";

export const modes = {
  sandbox:"自由に回す", parts:"パーツを探す", guide:"動きを追う", edge:"白いエッジを1つ", daisy:"デイジー",
  cross:"白十字に挑戦", "white-cross":"白十字のお手本", "three-slots":"3つのスロット", "yellow-cross":"黄色十字",
  "yellow-alignment":"黄色の色合わせ", "three-more-corners":"さらに3つの角", "final-corners":"最後の2つの角",
};
export const colors = {R:"赤",B:"青",W:"白",G:"緑",O:"橙",Y:"黄"};
export const sides = {U:"上",D:"下",L:"左",R:"右",B:"奥",F:"前",Dw:"下2層",Uw:"上2層",y:"全体・上から",x:"全体・右から",z:"全体・前から"};
export function describe(token) {
  const face=token.replace(/['2]$/,"");
  return sides[face]+(token.endsWith("2")?" 半回転":token.endsWith("'")?" 反時計回り":" 時計回り");
}
export const flowers = cube => U_EDGES.filter(p=>cube.sticker(p,"U")==="W").map(p=>cube.piece(p));
export const crossEdges = cube => D_EDGES.filter(p=>cube.isSolved(p));
export function recoverCross(cube,before) {
  const aligned=crossEdges(cube);
  return aligned.length+flowers(cube).length!==4 ||
    Boolean(before && crossEdges(before).some(p=>!aligned.includes(cube.locate(before.piece(p)))));
}
const raised = (cube,id) => flowers(cube).includes(id);
export function isUnraisedWhiteEdge(cube,position) {
  if(!EDGES.includes(position)) return false;
  const id=cube.piece(position);
  return id.includes("W") && !raised(cube,id);
}

const turns = FACES.flatMap(face=>[face,face+"'",face+"2"]);

// A single edge has only 24 distinct oriented positions.
export function edgeRoute(cube,id) {
  const seen=new Set();
  const queue=[{cube,path:[]}];
  for(const item of queue) {
    if(raised(item.cube,id)) return item.path;
    const p=item.cube.locate(id);
    const key=p+item.cube.sticker(p,p[0]);
    if(seen.has(key)) continue;
    seen.add(key);
    for(const token of turns) if(p.includes(token[0]))
      queue.push({cube:item.cube.turn(token),path:[...item.path,token]});
  }
  throw new Error("Unreachable edge");
}

export function lesson(mode,seed=0) {
  const base=new Cube().turn("x2");
  if(mode==="sandbox") return {mode,cube:base};
  if(mode==="parts") return {mode,cube:base,part:["F","UF","UFR"][seed%3]};
  if(mode==="edge" || mode==="guide") {
    const face=["R","F","L","B"][seed%4];
    const cube=base.turn(face+(seed%8>=4?"'":""));
    return {mode,cube,id:base.piece("D"+face)};
  }
  if(mode==="daisy") {
    if(seed===0) {
      // Recognize the four demonstrated positions by board, not input history.
      const rightLifts=new Set();
      let ready=base,firstLift;
      for(let i=0;i<4;i++) {
        ready=ready.turn("y'");
        rightLifts.add(ready.key);
        ready=ready.turn("R2");
        if(i===0) firstLift=ready.key;
      }
      return {mode,cube:base,rightLifts,firstLift};
    }
    const fixed=["","F2 B2 L2 U","F2 R2 B2 L2 F U' R"];
    const cube=seed<fixed.length ? base.apply(fixed[seed]) : new Cube().apply(scramble({seed}).moves).turn("x2");
    return {mode,cube:daisyDone(cube)?base:cube,sideways:seed===2};
  }
  if(mode==="cross") {
    const initial=new Cube().apply(scramble({seed}).moves).turn("x2");
    const moves=planStep(initial,"daisy").flatMap(a=>a.operations.map(o=>o.token));
    return {mode,cube:initial.apply(moves)};
  }
  // Choose a non-empty worked example for the selected MirIS stage.
  for(let offset=0;offset<64;offset++) {
    const start=new Cube().apply(scramble({seed:(seed+offset)>>>0}).moves);
    const {history,stages}=solve(start);
    const stage=stages.find(s=>s.step===mode);
    if(!stage) continue;
    const actions=history.slice(stage.from,stage.to).flatMap(a=>a.operations.map(({token})=>({token,reason:a.reason,focus:a.focus})));
    if(!actions.length) continue;
    const cube=start.apply(history.slice(0,stage.from).flatMap(a=>a.operations.map(o=>o.token)));
    return {mode,cube,actions,work:stage.workSlot};
  }
  throw new Error("No example for "+mode);
}

export function complete(task,cube,index) {
  if(task.id) return raised(cube,task.id);
  if(task.mode==="daisy") return daisyDone(cube);
  if(task.mode==="cross") return whiteCrossDone(cube);
  if(task.actions) return index===task.actions.length && STEPS.find(s=>s.id===task.mode).end(cube,task.work);
  return false;
}

// Track a physical piece through one move, including setup moves that clear a space.
export function guide(task,cube,index) {
  let action=task.actions?.[index];
  if(task.id) action={token:edgeRoute(cube,task.id)[0],focus:[{piece:task.id}]};
  if(task.mode==="daisy") {
    // The optional hint splits the demonstrated R2 at the same white edge.
    if(task.rightLifts?.has(cube.key)) return {source:"DR",destination:"FR",token:"R"};
    // Bring the sideways edge to the visible front-right slot. After a
    // different turn or regrip, use the solver on the actual board.
    if(task.sideways && flowers(cube).length===3 && cube.sticker("UR","R")==="W")
      return {source:"UR",destination:"FR",token:"R'"};
    const next=planStep(cube,"daisy").find(a=>a.operations.length);
    if(next) action={...next,token:next.operations[0].token};
  }
  if(task.mode==="cross" && !recoverCross(cube)) {
    // Rotate U to match the side sticker. Only then drop the aligned edge.
    const top=U_EDGES.filter(p=>cube.sticker(p,"U")==="W");
    const aligned=top.find(p=>cube.sticker(p,p[1])===cube.center(p[1]));
    if(!top.length) return null;
    const piece=cube.piece(aligned ?? top[0]);
    const token=aligned ? aligned[1]+"2" : ["U","U'","U2"].find(move=>{
      const after=cube.turn(move);
      const p=after.locate(piece);
      return after.sticker(p,p[1])===after.center(p[1]);
    });
    action={token,focus:[{piece}]};
  }
  if(!action?.token) return null;
  const {token,reason,focus}=action;
  const after=cube.turn(token);
  const targets=focus.map(f=>cube.locate(f.piece)).filter(Boolean);
  const petals=task.mode==="daisy" ? flowers(cube).map(id=>cube.locate(id)) : [];
  const candidates=[...targets,...petals,...EDGES,...CORNERS];
  const source=candidates.find(p=>after.locate(cube.piece(p))!==p);
  const destination=after.locate(cube.piece(source));
  const cue={token,reason,source,destination};
  // Independent practice previews the visible slot. In the sideways exercise
  // the chosen edge can also be at the back or have moved after a regrip.
  const middle=targets[0];
  if(task.mode==="daisy" && token[0]==="U" && action.rule==="lift-with-space" &&
     (task.sideways || middle==="FR")) {
    const lift=action.operations.at(-1).token;
    const slot="U"+lift[0];
    const premature=cube.turn(lift);
    if(cube.sticker(slot,"U")==="W" && after.sticker(slot,"U")!=="W" &&
       premature.piece(slot)===cube.piece(middle) && premature.sticker(slot,"U")==="W")
      cue.blockedLift={token:lift,source:middle};
  }
  return cue;
}

function canLiftDirectly(cube,face) {
  return "FRBL".includes(face) && cube.sticker("D"+face,"D")==="W" &&
    cube.sticker("U"+face,"U")!=="W";
}

// A regrip changes the face name. A bottom turn can bring the edge
// under a different opening. Always locate it on the current board.
export function lastLift(cube) {
  if(flowers(cube).length!==3) return null;
  const source=D_EDGES.find(p=>cube.sticker(p,"D")==="W");
  if(!source) return null;
  const face=source[1];
  return {face,open:canLiftDirectly(cube,face)};
}

// Only the other face of a middle edge can turn its white sticker up.
export function sidewaysEdge(cube) {
  if(flowers(cube).length!==3) return null;
  const position=EDGES.find(p=>[...p].some(f=>"FRBL".includes(f) && cube.sticker(p,f)==="W"));
  if(!position) return null;
  const white=[...position].find(f=>cube.sticker(position,f)==="W");
  const other=[...position].find(f=>f!==white);
  if(other==="U" || other==="D") return {layer:other,white,color:cube.sticker(position,other)};
  return {layer:"middle",open:cube.sticker("U"+other,"U")!=="W"};
}

export function keepDaisyFace(before,after,token) {
  return !token.startsWith("y") && flowers(after).length<=flowers(before).length;
}

// Combine only a direct lift. Setup moves and sideways whites retain
// the solver's single operation, including after a learner's detour.
export function practiceGuide(task,cube) {
  const count=flowers(cube).length;
  if(count>=2) return null;
  const next=guide(task,cube);
  if(!next) return null;
  const face=next.token[0];
  const destination="U"+face;
  const lift=next.source==="D"+face && canLiftDirectly(cube,face);
  return {...next,...(lift ? {token:face+"2",destination,half:true} : {}),
    automatic:true,visualOnly:count===1};
}

// Only accept positions reachable by learner controls from a Daisy exercise.
export function replayDaisy(seed,path) {
  if(!Number.isInteger(seed) || seed<3 || seed>0xffffffff ||
     !/^[URFDLBy]['2]?(?: [URFDLBy]['2]?)*$/.test(path)) return null;
  const cube=lesson("daisy",seed).cube.apply(path);
  return daisyDone(cube) ? cube : null;
}

export function crossPrompt(cube) {
  const matched=U_EDGES.some(p=>cube.sticker(p,"U")==="W" && cube.sticker(p,p[1])===cube.center(p[1]));
  return matched ? "花びらの横と、その下のセンターが同じ色のところはどこかな？"
    : "花びらの横とセンターを見比べよう。上段を回すと、どこが同じ色になるかな？";
}
