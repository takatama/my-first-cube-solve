// Independent face cycles. No imports from the app, solver or renderer.
import assert from "node:assert/strict";
const cycles = {U:"FLBR", D:"FRBL", F:"URDL", B:"ULDR", R:"FUBD", L:"FDBU"};
const sorted = s => [...s].sort().join("");
const positions = "U R F D L B UF UR UB UL DF DR DB DL FR RB BL LF UFR URB UBL ULF DFR DRB DBL DLF".split(" ");
const named = new Map(positions.map(p => [sorted(p),p]));

export function moved(position, token) {
  const layer = token[0];
  const axis = ({x:"R",y:"U",z:"F"})[layer];
  if (!axis && !(token.includes("w") ? !position.includes(layer === "D" ? "U" : "D") : position.includes(layer))) {
    return f => f;
  }
  const cycle = cycles[axis ?? layer];
  const n = token.endsWith("'") ? 3 : token.endsWith("2") ? 2 : 1;
  return face => cycle.includes(face) ? cycle[(cycle.indexOf(face)+n)%4] : face;
}

export function landing(source, token) {
  return named.get(sorted([...source].map(moved(source,token)).join("")));
}

export function turn(before, token) {
  const after = Object.fromEntries([..."URFDLB"].map(f => [f,{}]));
  for (const p of positions) {
    const rotate = moved(p,token);
    for (const f of p) after[rotate(f)][landing(p,token)] = before[f][p];
  }
  return after;
}

export function petals(board) {
  assert.equal(board.U.U,"Y");
  return ["UF","UR","UB","UL"].filter(p => board.U[p] === "W");
}

export function checkGuide({source,destination,token}) {
  assert.ok(source && destination && token, "missing guide");
  assert.notEqual(source,destination,"stationary target");
  assert.equal(destination,landing(source,token),"wrong destination");
  return "guide";
}

export function layout({width,height,scroll,boxes}, previous) {
  assert.ok(boxes.length,"no controls");
  assert.ok(scroll[0] <= width && scroll[1] <= height,"page overflow");
  boxes.forEach(({id,x,y,w,h,hit},i) => {
    assert.ok(hit && x>=0 && y>=0 && x+w<=width+.1 && y+h<=height+.1,id+" unreachable");
    assert.ok(w>=48 && h>=48,id+" target size");
    for (const b of boxes.slice(0,i)) {
      const gap = Math.hypot(Math.max(x-b.x-b.w,b.x-x-w,0),Math.max(y-b.y-b.h,b.y-y-h,0));
      assert.ok(gap>=7.99,id+" too close to "+b.id);
    }
    const earlier = previous?.boxes.find(b=>b.id===id);
    if (earlier) assert.ok(Math.abs(x-earlier.x)<2 && Math.abs(y-earlier.y)<2,id+" shifted");
  });
}

const swatches={R:[232,112,89],B:[87,134,201],G:[61,157,105],W:[255,249,233],O:[244,160,77],Y:[248,207,70]};

export function checkFaceColors({board,buttonColors,faceRow}) {
  for(const [face] of faceRow) {
    const rgb=buttonColors[face]?.match(/\d+/g)?.map(Number);
    assert.deepEqual(rgb,swatches[board[face][face]],"wrong button color for "+face);
  }
  return "controls";
}

export function checkFrontRight({centerX,board},rightColor) {
  assert.ok(centerX.F<centerX.R,"front must appear to the left of right");
  assert.equal(board.R.R,rightColor,"unexpected right center");
  return "orientation";
}

export function checkFaceRow(row) {
  assert.deepEqual(row,[["U","上 U"],["L","左 L"],["F","前 F"],["R","右 R"],["B","奥 B"],["D","下 D"]]);
}

export function checkGripCue({grips,note},expected=null) {
  assert.deepEqual(grips.map(g=>[g.label,g.move]),[["←","y"],["→","y'"]]);
  assert.deepEqual(grips.filter(g=>g.lit).map(g=>g.move),expected ? [expected] : []);
  if(expected) {
    assert.match(note,expected==="y'" ? /→.*全体.*右/ : /←.*全体.*左/);
    assert.doesNotMatch(note,expected==="y'" ? /←/ : /→/);
  } else assert.doesNotMatch(note,/[←→]/);
}

export function checkFrame(frame) {
  const checked=new Set();
  if(frame.faceRow.length) {
    checkFaceRow(frame.faceRow);
    checked.add(checkFaceColors(frame));
    if(frame.mode==="daisy" && !frame.reverse &&
       (frame.selected || frame.suggestions.length || frame.grips.some(g=>g.lit))) {
      checked.add(checkFrontRight(frame,frame.stickers.find(([id])=>id==="R:R")?.[1]));
    }
  }
  checked.add(checkSelection(frame));
  const purple="rgb(124, 58, 237)";
  if(frame.pointers.length) {
    assert.equal(frame.obscured,false,"rear view overlaps the cube");
    assert.doesNotMatch(frame.note,/今の位置|行き先|次の位置/);
    for(const p of frame.pointers) assert.equal(p.color,purple);
  }
  if(frame.arrow) {
    assert.equal(frame.arrow.color,purple);
    assert.equal(frame.arrow.headColor,purple);
    if(frame.depth) checkHalfDepth(frame.depth);
    else {
      const {start,end,length,head}=frame.arrow;
      assert.equal(head,"url(#arrowhead)");
      const source=frame.pointers.find(p=>p.kind==="source");
      const target=frame.pointers.find(p=>p.kind==="destination");
      assert.ok(source.visible && length>0);
      const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
      assert.ok(distance(source.geometry.base,start)<10,"arrow must start near the source cone base");
      if(target.visible) assert.ok(distance(target.geometry.base,end)<10,"arrow must reach the destination cone base");
    }
    checked.add("arc");
  }
  layout(frame);
  assert.equal(frame.stickers.length,54);
  assert.equal(new Set(frame.stickers.map(([id])=>id )).size,54);
  for (const [id,color,fill] of frame.stickers) {
    const rgb=fill.match(/\d+/g)?.map(Number);
    assert.equal(rgb?.length,3,id+" invalid fill");
    const distance=key=>Math.hypot(...swatches[key].map((v,i)=>v-rgb[i]));
    const nearest=Object.keys(swatches).sort((a,b)=>distance(a)-distance(b))[0];
    assert.ok(nearest===color && distance(nearest)<45,id+" wrong painted color "+fill);
    const [position,face] = id.split(":");
    assert.equal(color,frame.board[face][position],id);
  }
  if (frame.guide) checked.add(checkGuide(frame.guide));
  if(frame.mode==="daisy" && frame.pointers.length) {
    checkObliqueGuide(frame.faceAreas,frame.pointers,frame.depth);
    const at=kind=>frame.pointers.find(p=>p.kind===kind).at.split(":")[1];
    assert.equal(at("destination"),moved(frame.guide.source,frame.guide.token)(at("source")));
  }
  if (!frame.done && ["guide","white-cross","three-slots","yellow-cross","yellow-alignment","three-more-corners","final-corners"].includes(frame.mode))
    assert.ok(frame.guide,"guided exercise has no guide");
  if(frame.done) assert.equal(frame.guide,null,"stale guide after completion");
  if(frame.mode==="cross") {
    const b=frame.board;
    const n=[..."FRBL"].filter(f=>b.D["D"+f]==="W" && b[f]["D"+f]===b[f][f]).length;
    assert.equal(frame.progress,n+"/4");
    assert.equal(frame.done,n===4);
  }
  if (frame.mode==="daisy") {
    const count = petals(frame.board).length;
    assert.equal(frame.progress,count+"/4");
    assert.equal(frame.done,count===4);
    if(frame.done) checked.add("completion");
  }
  return checked;
}

// Choosing a layer may change its emphasis, but not any projected sticker.
export function checkStableSelection(before,after,face) {
  assert.equal(after.selected,face);
  assert.deepEqual(after.board,before.board);
  assert.equal(after.moves,before.moves);
  assert.equal(after.canUndo,before.canUndo);
  assert.equal(after.projection.length,27);
  assert.deepEqual(after.projection,before.projection,"selection changed the main view");
  for(const preview of after.previews) {
    assert.equal(preview.arc,preview.move,"direction missing on a hidden face");
    assert.ok(preview.stickers.some(([id])=>id===face+":"+face),"preview hides the selected face");
  }
}

// The scenario names the next usable face independently of the app's hint.
export function checkTurnControls(frame,expected=null) {
  assert.equal(frame.selected ?? null,expected,"unexpected face after turn");
  const moves=expected ? [expected+"'",expected+"2",expected] : [];
  assert.deepEqual(frame.previews.filter(p=>!p.disabled).map(p=>p.move),moves,
    "wrong set of available turns");
}

export function checkSelection({depth,selected,layer,layerOutlines,layerOpacity,previews,board,mode,done,pointers}) {
  if(!selected) {
    assert.equal(layer.length,0);
    assert.ok(previews.length===3 && previews.every(p=>p.disabled && !p.move));
  } else {
    const expected=positions.filter(p=>p.includes(selected)).flatMap(p=>[...p].map(f=>p+":"+f));
    assert.deepEqual([...layer].sort(),expected.sort(),"selected layer must include all 21 stickers");
    assert.equal(layerOutlines,0,"face selection added outlines");
    assert.equal(layerOpacity.length,54);
    for(const [id,opacity] of layerOpacity) {
      if(expected.includes(id)) assert.equal(opacity,1,id+" should stay bright");
      else assert.ok(opacity>0 && opacity<1,id+" must remain visible but dimmed");
    }
    assert.deepEqual(previews.map(p=>p.move),[selected+"'",selected+"2",selected]);
    for(const preview of previews) {
      assert.equal(preview.cue,preview.move);
      if(preview.arc) checkArc(preview.move,preview.geometry);
      assert.equal(preview.triangles,preview.move.endsWith("2")?12:6);
      assert.equal(preview.stickers.length,27);
      for(const [id,color] of preview.stickers) {
        const [p,f]=id.split(":");
        assert.equal(color,board[f][p]);
      }
    }
  }
  if(((mode==="edge" || mode==="guide") && !done) || (mode==="daisy" && pointers.length)) {
    assert.deepEqual(pointers.map(p=>p.kind).sort(),["destination","source"]);
    assert.ok(pointers.every(p=>p.cone));
    if(depth) {
      assert.equal(mode,"daisy");
      assert.equal(pointers.find(p=>p.kind==="source").at.slice(-2),":D");
      assert.equal(pointers.find(p=>p.kind==="destination").at.slice(-2),":U");
    } else for(const pointer of pointers) {
      const {tip,target,outward,face}=pointer.geometry;
      assert.ok(Math.hypot(tip[0]-target[0],tip[1]-target[1])<1,"cone misses sticker");
      // The renderer projects the origin to (180,149). The corresponding
      // face center is on the same normal as the cone.
      const x=face[0]-180,y=face[1]-149;
      assert.ok((x*outward[0]+y*outward[1])/Math.hypot(x,y)>.999,"cone off normal");
    }
    const [p,f]=pointers.find(p=>p.kind==="source").at.split(":");
    if(mode==="daisy") assert.ok([...p].some(side=>board[side][p]==="W"));
    else assert.equal(board[f][p],"W");
    assert.ok(pointers.some(p=>p.visible));
  } else assert.equal(pointers.length,0);
  return selected ? "selection" : "clear";
}

// The projected face can be oblique, but clockwise winding in screen space
// and opposite endpoints on a half turn survive orthographic projection.
export function checkArc(move,[[x,y],[u,v]]) {
  assert.ok(Math.min(Math.hypot(x,y),Math.hypot(u,v))>10,"collapsed arrow");
  if(move.endsWith("2")) assert.ok(Math.hypot(x+u,y+v)<2,"not a half turn");
  else assert.ok((x*v-y*u)*(move.endsWith("'")?-1:1)>0,"wrong arrow winding");
}

// Measure the rotation axis from the sticker and face centers, then use
// the rendered cone bases to predict the projected 45° position.
export function checkQuarterTrace(move,source,target,tip) {
  // For a cone on the turning face the circle is above that face. Its
  // center is offset from the cone base by the sticker-to-center vector.
  const axis=source.side===move[0]
    ? source.base.map((x,i)=>x+source.faceScreen[i]-source.screen[i])
    : source.screen.map((x,i)=>x-source.radius[i]);
  const [a,b]=[source,target].map(({base})=>base.map((x,i)=>x-axis[i]));
  checkArc(move,[a,b]);
  const expected=axis.map((x,i)=>x+(a[i]+b[i])*Math.SQRT1_2);
  assert.ok(Math.hypot(...expected.map((x,i)=>x-tip[i]))<1,"arrow misses the 45° position");
  return "quarter";
}

export function checkRestart(initial,current) {
  assert.deepEqual(current.board,initial.board,"initial sticker positions");
  assert.deepEqual(current.front,initial.front,"initial view");
  assert.equal(current.moves,0);
  assert.equal(current.canUndo,false);
  assert.equal(current.done,false);
  assert.equal(current.guide,null);
}

export function checkLift(before,after) {
  const {source,destination,token}=before.guide;
  checkGuide(before.guide);
  assert.equal(source.length,2);
  const white=[...source].find(f=>before.board[f][source]==="W");
  assert.ok(white,"track a white edge");
  assert.equal(before.pointers.find(p=>p.kind==="source").at,source+":"+white);
  assert.deepEqual(after.board,turn(before.board,token));
  assert.equal(after.board[moved(source,token)(white)][destination],"W");
  assert.equal(after.progress,petals(after.board).length+"/4");
  assert.equal(after.moves,0);
  assert.equal(after.canUndo,false);
}

// An orthographic cube projects all stickers on one face at equal area.
// Compare the three center stickers so the rule is independent of zoom.
export function checkObliqueGuide(areas,pointers,depth) {
  const sizes=Object.values(areas);
  assert.equal(sizes.length,3,"three visible faces required");
  const ratio=Math.min(...sizes)/Math.max(...sizes);
  assert.ok(ratio>=.60,"foreshortened face: "+ratio);
  for(const kind of ["source","destination"]) {
    const p=pointers.find(p=>p.kind===kind);
    assert.ok(p?.main && (areas[p.at.split(":")[1]] || (depth && kind==="destination" && p.at.endsWith(":U") && areas.D)),kind+" must be on the main cube");
    if(p.visible) assert.ok(p.inside,kind+" clipped");
  }
  return ratio;
}

// All four approved views differ by a rotation about the vertical axis.
// These landmarks are measured in the reference SVG, independent of zoom.
export function checkHalfDepth({samples,caps,points,tips,inside,heading,headPosition}) {
  assert.deepEqual(samples,["arc","cube","destination"],"incorrect depth");
  assert.deepEqual(caps,["source"],"back-facing cone base");
  assert.ok(inside,"half turn clipped");
  assert.ok(heading>0 && heading<45,"arrow direction");
  const near=([x,y],[u,v])=>assert.ok(Math.hypot(x-u,y-v)<.5,"half turn geometry");
  [[226,242.6],[173.1,174.25],[151.17,81.3],[173.1,18.24],[226,22]].forEach((p,i)=>near(points[i*16],p));
  near(headPosition,[215.07,15.71]);
  near(tips.source,[226,206]);
  near(tips.destination,[226,58.6]);
}

// Check the learner's visible choices independently of how help was requested.
export function checkSupport(frame,{move=null,buttons=false,answer=false}={}) {
  const {guide,selected,suggestions,note,pointers,arrow}=frame;
  assert.equal(guide?.token ?? null,move,"wrong guidance for this stage");
  const expected=buttons ? [move[0],...(selected===move[0]?[move]:[])] : [];
  assert.deepEqual(suggestions,expected,"unexpected suggested controls");
  if(!answer) assert.doesNotMatch(note,/[URFDLB]|半回転|時計回り/);
  if(!move) {
    assert.equal(guide,null);
    assert.equal(pointers.length,0);
    assert.equal(arrow,null);
  } else {
    checkGuide(guide);
    assert.ok(arrow && pointers.length===2 && pointers.every(p=>p.visible),"missing visible route");
  }
}

// A moving edge's two positions determine the layer and angle, even
// when the lesson deliberately withholds the notation from the learner.
export function inferTurn(source,destination) {
  const face=[...source].find(f=>destination.includes(f));
  return [face,face+"'",face+"2"].find(t=>face && landing(source,t)===destination);
}

// Sample the same colored center across a change of face names.
export function checkRightward(xs) {
  assert.ok(xs.length>=5 && xs.every(Number.isFinite),"lost center while moving right");
  assert.ok(xs[0]<180 && xs.at(-1)>180,"center must cross the screen");
  for(let i=1;i<xs.length;i++) {
    const delta=xs[i]-xs[i-1];
    assert.ok(delta>0 && delta<32,"reversed or discontinuous horizontal movement: "+xs);
  }
}

export function checkRegrip(before,after,token) {
  assert.deepEqual(after.board,turn(before.board,token),"wrong regrip");
  assert.equal(after.progress,before.progress);
  assert.equal(after.moves,before.moves,"automatic regrip counted as input");
  assert.equal(after.canUndo,before.canUndo);
}

// Compare physical pieces even when a whole layer changes position.
export function pieceColors(board,positions) {
  return positions.map(p=>sorted([...p].map(f=>board[f][p]))).sort();
}

export function checkSpace(before,after,source) {
  const target=pieceColors(before,[source]);
  assert.equal(before.D[source],"W");
  assert.equal(before.U["U"+source[1]],"W");
  assert.deepEqual(pieceColors(after,petals(after)),pieceColors(before,petals(before)));
  const below=["DF","DR","DB","DL"].find(p=>after.D[p]==="W" &&
    pieceColors(after,[p])[0]===target[0]);
  assert.ok(below,"lost the waiting edge");
  assert.notEqual(after.U["U"+below[1]],"W","still blocked");
}

export function checkChapterStart(before,after,mode) {
  assert.equal(after.mode,mode);
  assert.equal(Object.values(before.board).flatMap(Object.values).length,54);
  assert.deepEqual(after.board,before.board,"chapter changed stickers");
  assert.equal(after.reverse,before.reverse);
  // The note may wrap differently. Compare sticker geometry within the stage.
  const shape=frame=>frame.projection.map(([id,x,y,w,h])=>
    [id,...[x-frame.projection[0][1],y-frame.projection[0][2],w,h].map(v=>v.toFixed(2))]);
  assert.deepEqual(shape(after),shape(before));
  assert.equal(after.moves,0);
  assert.equal(after.canUndo,false);
  assert.ok(!after.selected && !after.guide && !after.done);
}
