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

export function checkFrame(frame) {
  checkSelection(frame);
  const purple="rgb(124, 58, 237)";
  if(frame.pointers.length) {
    assert.equal(frame.obscured,false,"rear view overlaps the cube");
    assert.doesNotMatch(frame.note,/今の位置|行き先|次の位置/);
    for(const p of frame.pointers) assert.equal(p.color,purple);
  }
  if(frame.arrow) {
    assert.equal(frame.arrow.color,purple);
    assert.equal(frame.arrow.headColor,purple);
    const {start,end,length,head}=frame.arrow;
    assert.equal(head,"url(#arrowhead)");
    const source=frame.pointers.find(p=>p.kind==="source");
    const target=frame.pointers.find(p=>p.kind==="destination");
    assert.ok(source.visible && length>0);
    const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
    assert.ok(distance(source.geometry.base,start)<10,"arrow must start near the source cone base");
    if(frame.mode==="daisy" && frame.guide.token.endsWith("2")) {
      for(const p of frame.pointers.filter(p=>p.visible)) checkShortCone(p.geometry);
      checkOutside(frame.arrow);
      assert.ok(source.main && target.main && frame.arrow.inside);
      assert.equal(target.at,frame.guide.destination+":U");
    }
    if(target.visible) assert.ok(distance(target.geometry.base,end)<10,"arrow must reach the destination cone base");
  }
  layout(frame);
  assert.equal(frame.stickers.length,54);
  const swatches={R:[232,112,89],B:[87,134,201],G:[61,157,105],W:[255,249,233],O:[244,160,77],Y:[248,207,70]};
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
  if (frame.guide) checkGuide(frame.guide);
  if(frame.mode==="daisy" && frame.pointers.length) {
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
  }
}

export function checkSelection({selected,layer,previews,board,mode,done,pointers}) {
  if(!selected) {
    assert.equal(layer.length,0);
    assert.ok(previews.length===3 && previews.every(p=>p.disabled && !p.move));
  } else {
    const expected=positions.filter(p=>p.includes(selected)).flatMap(p=>[...p].map(f=>p+":"+f));
    assert.deepEqual([...layer].sort(),expected.sort(),"selected layer must include all 21 stickers");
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
    for(const pointer of pointers) {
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
}

// The projected face can be oblique, but clockwise winding in screen space
// and opposite endpoints on a half turn survive orthographic projection.
export function checkArc(move,[[x,y],[u,v]]) {
  assert.ok(Math.min(Math.hypot(x,y),Math.hypot(u,v))>10,"collapsed arrow");
  if(move.endsWith("2")) assert.ok(Math.hypot(x+u,y+v)<2,"not a half turn");
  else assert.ok((x*v-y*u)*(move.endsWith("'")?-1:1)>0,"wrong arrow winding");
}

// Measure the rotation axis from the sticker and face centers, then use
// the rendedestination cone bases to predict the projected 45° position.
export function checkQuarterTrace(move,source,target,tip) {
  const axis=source.screen.map((x,i)=>x-source.radius[i]);
  const [a,b]=[source,target].map(({base})=>base.map((x,i)=>x-axis[i]));
  checkArc(move,[a,b]);
  const expected=axis.map((x,i)=>x+(a[i]+b[i])*Math.SQRT1_2);
  assert.ok(Math.hypot(...expected.map((x,i)=>x-tip[i]))<1,"arrow misses the 45° position");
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

export function checkDemoTurn(cue,after) {
  const {token,source,destination}=cue.guide;
  assert.match(token,/^[FRBL]2$/);
  assert.equal(source,"D"+token[0]);
  assert.equal(destination,"U"+token[0]);
  assert.deepEqual(after.board,turn(turn(cue.board,token[0]),token[0]));
  assert.equal(petals(after.board).length,petals(cue.board).length+1);
  assert.ok(cue.front.includes(source+":D") && after.front.includes(destination+":U"));
}

export function checkTrackedCone(point,expected) {
  assert.ok(point && point.white && point.inside,"keep the white sticker visible");
  assert.ok(Math.hypot(...point.base.map((v,i)=>v-expected[i]))<10,"cone must follow the arrow");
}

// Use the convex silhouette of the rendered plastic, including the gaps
// between cubies. Test the white stroke and the wider moving arrowhead.
export function checkOutside({outline,path}) {
  const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
  function chain(points) {
    const result=[];
    for(const p of points) {
      while(result.length>=2 && cross(result.at(-2),result.at(-1),p)<=0) result.pop();
      result.push(p);
    }
    return result.slice(0,-1);
  }
  const sorted=[...outline].sort(([x,y],[u,v])=>x-u || y-v);
  const hull=[...chain(sorted),...chain(sorted.reverse())];
  assert.ok(hull.length>=3,"missing cube silhouette");
  const edges=hull.map((p,i)=>{
    const q=hull[(i+1)%hull.length];
    const length=Math.hypot(q[0]-p[0],q[1]-p[1]);
    return point=>-cross(p,q,point)/length;
  });
  assert.equal(path.split("M").length,2,"broken semicircle");
  const points=path.slice(1).split("L").map(pair=>pair.split(",").map(Number));
  // The head travels the entire path as the arc grows. Allow for its
  // 7px half-width, the cube stroke, and the half-pixel sample spacing.
  assert.ok(points.length>=2);
  for(let i=points.length-1;i>0;i--) {
    const [x,y]=points[i],dx=points[i-1][0]-x,dy=points[i-1][1]-y;
    const length=Math.hypot(dx,dy),n=Math.max(1,Math.ceil(length*2));
    for(let j=0;j<=n;j++) {
      const p=[x+dx*j/n,y+dy*j/n];
      const gap=Math.max(...edges.map(edge=>edge(p)));
      assert.ok(gap>9,"arrow overlaps cube at "+p+" gap "+gap);
    }
  }
}

export function checkShortCone({base,screen,scale}) {
  const length=Math.hypot(...base.map((v,i)=>v-screen[i]))/scale;
  assert.ok(length<=.74*57+1,"half-turn cone exceeds quarter-turn length");
}
