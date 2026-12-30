import test from "node:test";
import assert from "node:assert/strict";
import {cube171,script171} from "../src/reel/lessons/script171.js";
import {sequence} from "../src/engine/hands.js";
import {IS,MIRIS,moveGeometry,stickerGeometry} from "../src/engine/cube.js";
import {stage} from "../script/revisions.js";
import {loadFilm} from "../src/reel/film.js";
import {withBrowser} from "./harness/browser.js";

test("yellow cross highlights only the center and four yellow edge stickers throughout each move",()=>{
  let start=cube171;
  for(const row of script171){
    const moves=sequence(start,row.tokens);
    if(row.step===4){
      const s={...row,start,moves};
      for(let i=0;i<=moves.length;i++){
        const {tone,cube,attention,move}=stage(s,i);
        const reference=move?.hand?moves[i-move.hand.beat].before:cube;
        assert.equal(attention.bright.length,5);
        for(const {position:p,face:f} of stickerGeometry){
          const yellow=cube.sticker(p,f)==="Y";
          if(cube.piece(p).includes("Y")){
            const matched=p.length===2 && reference.isSolved(reference.locate(cube.piece(p)));
            assert.equal(tone(p,f),yellow&&p.length<=2?"focus":matched?"built":"dim");
          }
          if(p===f && !yellow)assert.equal(tone(p,f),"built");
        }
      }
      if(row.number===47){
        assert.equal(start.key,"YGRWBOYOGRGYYBWRWGWOWBYRGOOBBRYOBRYBGYRRWGYOGWGOWOBWBR");
        const {tone}=stage(s,0);
        for(const key of ["UU","ULU","UFU","UBB","FRF"])assert.equal(tone(key.slice(0,-1),key.at(-1)),"focus");
        for(const key of ["UFRU","FRR","DFRR"])assert.equal(tone(key.slice(0,-1),key.at(-1)),"dim");
        assert.equal(tone("DL","D"),"built");
      }
    }
    start=start.apply(row.tokens);
  }
});

test("mobile Midnight film plays all scenes, pauses, seeks, restarts and returns to the script",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap,advance})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:800,deviceScaleFactor:1,mobile:true});
    await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:`
      Object.defineProperty(AudioContext.prototype,"currentTime",{get:()=>performance.now()/1000});
      AudioContext.prototype.getOutputTimestamp=()=>({
        contextTime:performance.now()/1000,performanceTime:performance.now()
      });`});
    await navigate("script/?play=46","#player[open]");
    const current=()=>evaluate('document.querySelector("#cardNo").textContent');
    const time=()=>evaluate('document.querySelector("#timeline").valueAsNumber');
    assert.equal(await current(),"#46");
    await tap("#toggle");
    await advance(1,300);
    await tap("#toggle");
    const saved=await time();
    await advance(3,500);
    assert.equal(await time(),saved);
    await tap("#later");
    assert.equal(await current(),"#47");
    await tap("#earlier");
    assert.equal(await current(),"#46");
    await evaluate('document.querySelector("#timeline").value=0;document.querySelector("#timeline").dispatchEvent(new Event("input"))');
    assert.equal(await current(),"#1");
    await tap("#toggle");
    const seen=await evaluate(`(async()=>{
      const seen=new Set(),d=document.querySelector("#player");
      for(let i=0;i<900;i++){
        await advanceHarnessClock(1,500);
        seen.add(document.querySelector("#cardNo").textContent);
        if(d.scrollWidth>d.clientWidth || d.scrollHeight>d.clientHeight)return "overflow";
        if(document.querySelector("#toggle").textContent==="再生")break;
      }
      return [...seen]
    })()`);
    assert.deepEqual(seen,script171.map(s=>s.tour?"導入":"#"+s.number));
    assert.equal(await current(),"#90");
    await tap("#toggle");
    assert.equal(await current(),"#1");
    await tap("#exitPlayer");
    assert.equal(await evaluate('document.querySelector("#player").open'),false);
  });
});

test("171 inherits Midnight on every landing, comparison, beat and finish",async()=>{
  const film=await loadFilm("171");
  const at=t=>film.frame(t).state;
  const scene=n=>film.scenes.find(s=>s.number===n);
  const moves=film.scenes.flatMap(s=>s.moves);
  assert.equal(moves.length,171);
  let board=cube171;
  for(const m of moves){
    const frame=film.frame((m.at+m.end)/2);
    assert.ok(frame.night);
    assert.equal(frame.state.matte,"D1d");
    assert.equal(frame.state.token,m.token);
    assert.equal(frame.state.cube.key,board.key);
    assert.equal(at(m.end-1e-12).token,m.token);
    board=board.turn(m.token);
    assert.equal(at(m.end).cube.key,board.key);
  }
  assert.ok(Object.values(board.snapshot()).every(face=>new Set(Object.values(face)).size===1));
  for(const n of [26,30]){
    const s=scene(n);
    for(const m of s.moves){
      assert.equal(m.length,1);
      const state=at(m.at+.5);
      assert.ok(state.cue>0);
      assert.equal(state.rhythm.left,n===30);
      assert.equal(state.rhythm.age,m.hand.beat+.5);
    }
  }
  const guides=film.scenes.filter(s=>s.comparison);
  assert.deepEqual(guides.map(s=>s.comparison.task),["ペアを作るとき","ペアを入れるとき","中段の黄色を上げるとき"]);
  for(const guide of guides){
    const t=guide.reviewAt;
    const first=film.scenes.find(s=>guide.comparison.sides.includes(s.number));
    assert.equal(first,guide);
    assert.ok(t>=first.landing+.75);
    assert.equal(film.frame(first.landing).aside,false);
    assert.equal(at(t).cube.key,first.moves.at(-1).after.key);
    assert.equal(film.frame(t).aside,true);
    const {sides,active}=at(t).review;
    assert.equal(active,first.moves[0].hand.left?1:0);
    assert.deepEqual(sides.map(s=>s.camera[0]),[-34,34]);
    assert.equal(sides[1-active].cube.key,first.board.key);
    // The real example played before the cut. Check both hands on every beat.
    for(let beat=0;beat<4;beat++){
      const windows=at(t+1.5+(beat+.5)/4).review.sides;
      const m=first.moves[beat],live=at((m.at+m.end)/2);
      const hands=[...windows];
      hands[1-active]=live;
      assert.deepEqual(hands.map(side=>side.token),[MIRIS[beat],IS[beat]],
        guide.comparison.task+" beat "+(beat+1));
      assert.ok(hands.every(s=>s.fraction>0 && s.fraction<1));
      assert.equal(windows[1-active].fraction,0);
      assert.equal(windows[1-active].cube.key,first.board.key);
    }
    assert.equal(at(t).cube.key,at(t+3.5).cube.key);
    assert.equal(film.frame(t+3.5).aside,false);
  }
  assert.ok(at(scene(21).start).attention.destinations.length);
  assert.equal(at(scene(32).landing).pair.age,0);
  assert.equal(at(scene(47).start).attention.bright.length,5);
  assert.ok(film.frame(scene(51).moves[0].at).pickup);
  assert.equal(at(scene(62).landing).overhead,true);
  assert.equal(at(scene(63).moves[4].at).exchange,1);
  assert.equal(at(scene(87).moves[0].at).limit,"right");
  assert.equal(at(scene(89).landing).clearAge,0);
  let previous=at(0).camera;
  for(let i=1;i<film.duration*10;i++){
    const camera=at(i/10).camera;
    const top=scene(57);
    assert.ok(Math.abs(camera[1])<=(i/10>=top.start && i/10<top.reviewAt?90:48));
    assert.ok(Math.abs((camera[0]-previous[0]+900)%360-180)<19,"yaw jump at "+i/10);
    assert.ok(Math.abs(camera[1]-previous[1])<16,"pitch jump at "+i/10);
    previous=camera;
  }
});

test("script preview and Japanese reel match the export canvas, including mid-turn and split screens",async()=>{
  const film=await loadFilm("171");
  const times=[...film.scenes.filter(s=>s.slow).map(s=>s.moves[1].at+.55),
    ...film.scenes.filter(s=>s.comparison).map(s=>s.reviewAt+1.88),
    film.frame(0).goals.at(-1)+.4];
  await withBrowser(async({navigate,evaluate})=>{
    // Keep exact pixels inside the browser to avoid giant failure messages.
    for(const [path,slider,canvas] of [["script/?play=1","#timeline","#screen"],["ja/?trial=171","input","canvas"]]){
      await navigate(path,path.startsWith("script")?"#player[open]":'input[max="'+film.duration+'"]');
      const matches=await evaluate(`(async()=>{
        const {loadFilm}=await import("/src/reel/film.js");
        const {drawLessonFrame}=await import("/src/reel/render.js");
        const film=await loadFilm("171");
        const reference=document.createElement("canvas");
        reference.width=1080;reference.height=1920;
        reference.hidden=true;document.body.append(reference);
        const canvas=document.querySelector("${canvas}"),slider=document.querySelector("${slider}");
        return ${JSON.stringify(times)}.every(t=>{
          slider.value=t;slider.dispatchEvent(new Event("input"));
          drawLessonFrame(reference,film.frame(t));
          return canvas.toDataURL()===reference.toDataURL();
        });
      })()`);
      assert.ok(matches,path);
    }
  });
});

test("local edits change the shared scene without leaking into clean exports",async()=>{
  const edits=new Map([["c4",{display:{title:"確認",voice:"白",lights:[
    {position:"U",face:"U",at:0,after:"dim"}]}}]]);
  const film=await loadFilm("171",edits),t=film.scenes.find(s=>s.number===4).start;
  const frame=film.frame(t);
  assert.equal(frame.subtitle,"白");
  assert.equal(frame.state.title,"確認");
  assert.equal(frame.state.attention.overrides.get("U:U"),"dim");
  assert.notEqual((await loadFilm("171")).frame(t).state.title,"確認");
});

test("171 gives the eye time to settle between sweeps and tracks rotating layers",async()=>{
  const film=await loadFilm("171");
  const fps=24;
  // Keep runs across scene boundaries. A turn of the whole cube counts
  // towards apparent yaw, a layer turn only towards that layer's travel.
  const runs={};
  function track(axis,delta,i){
    if(Math.abs(delta)<1e-6)return;
    const last=runs[axis];
    if(last && last.end===i-1 && last.distance*delta>0){
      last.distance+=delta;
      last.end=i;
      return;
    }
    if(last && Math.abs(last.distance)>=30){
      const gap=(i-1-last.end)/fps;
      if(last.distance*delta>0 || gap>0)
        assert.ok(gap>=1,axis+" restarted after "+gap+"s at "+(i-1)/fps);
    }
    runs[axis]={end:i,distance:delta};
  }
  let prev=film.frame(0).state;
  for(let i=1;i<film.duration*fps;i++){
    const s=film.frame(i/fps).state;
    const yaw=(s.camera[0]-prev.camera[0]+900)%360-180;
    const progress=(s.token===prev.token?s.fraction:1)-prev.fraction;
    const turn=prev.token?moveGeometry(prev.token).turns*90*progress:0;
    track("yaw",yaw+(prev.token?.startsWith("y")?turn:0),i);
    track("pitch",s.camera[1]-prev.camera[1],i);
    if(["D2","U2"].includes(prev.token) && Math.abs(turn)>1e-6)
      assert.ok(Math.abs(yaw+turn)<=Math.abs(turn)+1e-6,"layer outruns its turn at "+i/fps);
    prev=s;
  }
});

test("a look behind returns along the same arc and lower turns land at the next hand's viewpoint",async()=>{
  const film=await loadFilm("171");
  const yaw=t=>film.frame(t).state.camera[0];
  for(const [i,s] of film.scenes.entries()){
    const next=film.scenes[i+1];
    if(!next)break;
    if(s.tokens[0]?.startsWith("D") && next.moves[0]?.hand){
      const [x,y]=film.frame(s.landing).state.camera;
      const [u,v]=film.frame(next.moves[0].at).state.camera;
      assert.ok((x-u)%360===0 && y===v,
        "camera reset between bottom turn and hand at "+s.landing);
    }
    if(s.shot.panOnly && !s.tour && next.pan){
      const out=(yaw(next.start-.01)-yaw(s.start)+900)%360-180;
      if(Math.abs(out)<179)continue;
      // Sample inside both arcs to distinguish the two paths to the same pose.
      const away=yaw(s.start+s.shot.previewMs/1000-.4)-yaw(s.start);
      const back=yaw(next.start+.4)-yaw(next.start);
      assert.ok(away*back<0,"full orbit on return from "+s.start);
    }
  }
});

test("the first pair shows a real mismatch, keeps the edge in front and aligns the center",async()=>{
  const film=await loadFilm("171");
  const pair=film.scenes.filter(s=>s.step===3 && !s.tour);
  const [corner,hand,align,join]=pair.filter(s=>s.moves.length);
  const camera=t=>film.frame(t).state.camera;
  assert.deepEqual(corner.tokens,["U'"]);
  assert.deepEqual(camera(corner.moves[0].at),camera(hand.start));
  assert.deepEqual(camera(corner.landing),camera(hand.start));
  assert.ok(camera(hand.landing)[1]>0 && camera(hand.landing+1.25)[1]<0);
  assert.ok(film.frame(align.start-.25).subtitle.includes("手前"));
  assert.ok(align.board.isSolved("DFR"));
  assert.equal(align.board.locate("GO"),"UF");
  assert.notEqual(align.board.sticker("UF","F"),align.board.center("F"));
  assert.deepEqual(align.tokens,["Dw'"]);
  const aligned=align.moves[0].after;
  assert.equal(aligned.key,align.board.apply(["U'","y"]).key);
  assert.equal(aligned.locate("GO"),"UF");
  assert.equal(aligned.sticker("UF","F"),aligned.center("F"));
  assert.equal(join.board.key,aligned.key);
  assert.equal(join.moves[0].hand.left,true);
  assert.deepEqual(camera(align.moves[0].at),camera(align.landing));
  assert.equal(film.frame(align.moves[0].at).state.pair.colors,"GO");
});

test("pair markers distinguish alignment, joining and insertion on both sides",async()=>{
  const film=await loadFilm("171");
  const frame=t=>film.frame(t).state;
  const pair=film.scenes.filter(s=>s.step===3 && !s.tour);
  const [,,align,join]=pair.filter(s=>s.moves.length);
  for(let t=join.start;t<join.moves[0].at-.75;t+=.125)
    assert.deepEqual(frame(t).choice,{left:true,progress:1});
  assert.deepEqual(frame(align.moves[0].at).attention.pairRings,["UF:F"]);
  assert.deepEqual(frame(align.landing).attention.pairRings,["UF:F","F:F"]);
  for(const s of pair){
    const state=frame(s.start);
    const colors=state.pair.colors;
    const slot=[..."FRBL"].map((f,i)=>f+"RBLF"[i]).find(p=>s.board.home(p)===[...colors].sort().join(""));
    assert.ok(slot && s.focus.every(p=>[...p].every(c=>c==="W" || colors.includes(c))));
    if(!s.comparison)continue;
    const [left,right]=frame(s.reviewAt).review.sides;
    for(const side of [left,right]){
      const {cube,ring,attention}=side;
      const corner=ring.pieces.find(p=>p.length===3);
      if(cube.locate(corner).includes("D")){
        assert.equal(ring.color,cube.center("F"));
        assert.deepEqual(ring.pieces.map(p=>cube.locate(p).length).sort(),[2,3]);
      }else{
        assert.equal(ring.color,"W");
        assert.equal(attention.destinations.length,4);
        for(const key of attention.destinations){
          const position=key.split(":")[0];
          assert.equal(cube.home(position).replace("W",""),corner.replace("W",""));
        }
      }
    }
  }
});

test("the destination and extraction column share one continuous half turn",async()=>{
  const film=await loadFilm("171");
  const s=film.scenes.find(s=>s.preview && s.tokens[0]==="y2");
  const state=t=>film.frame(t).state;
  assert.equal(state(s.moves[0].at).attention.destinations.length,4);
  const yaw=t=>{
    const frame=state(t);
    return frame.camera[0]+180*(t>=s.landing?1:frame.fraction);
  };
  let travel=0,previous=yaw(s.start);
  for(let i=1;i<=24*(s.landing-s.start);i++){
    const current=yaw(s.start+i/24);
    travel+=Math.abs(current-previous);
    previous=current;
  }
  assert.ok(Math.abs(travel-180)<.01,"apparent rotation: "+travel);
});

test("each new pair shows its two columns and the gap before the first turn",async()=>{
  const film=await loadFilm("171");
  const seen=new Set();
  for(const s of film.scenes.filter(s=>s.step===3 && !s.tour)){
    const colors=[...new Set(s.focus.join("").replaceAll("W",""))].sort().join("");
    if(seen.has(colors))continue;
    const t=s.start+s.pan;
    const turn=film.scenes.find(row=>row.start>=s.start && row.moves.length).moves[0];
    assert.ok(turn.at-t>=1,colors+" needs a still destination before moving");
    for(const time of [t,t+.99]){
      const {attention,cube,camera,pair}=film.frame(time).state;
      const edge=["FR","RB","BL","LF"][Math.floor(((camera[0]%360+360)%360)/90)];
      assert.equal(cube.home(edge),colors);
      assert.equal(pair.index,seen.size);
      assert.deepEqual(attention.destinations,[...edge].flatMap(f=>[edge+":"+f,"D"+edge+":"+f]));
      for(const f of edge)assert.ok(attention.bright.includes(f+":"+f));
    }
    seen.add(colors);
  }
  assert.equal(seen.size,3);
});

test("hands finish before the underside check and result titles wait for the landing",async()=>{
  const film=await loadFilm("171");
  const state=t=>film.frame(t).state;
  for(const s of film.scenes){
    for(const m of s.moves.filter(m=>m.hand)){
      const start=s.moves[s.moves.indexOf(m)-m.hand.beat].at;
      for(const t of [m.at,(m.at+m.end)/2,m.end])
        assert.deepEqual(state(t).camera,state(start).camera);
    }
    if(s.follow){
      assert.deepEqual(state(s.landing+.5).camera,state(s.landing).camera);
      assert.ok(state(s.landing+1.25).camera[1]<0);
    }
    if(s.result){
      assert.notEqual(state(s.landing-.01).title,s.result);
      assert.equal(state(s.reviewAt-.1).title,s.result);
    }
  }
  const intro=film.scenes.find(s=>s.tour),remaining=film.scenes.find(s=>s.remaining);
  assert.match(intro.title,/３つのスロット/);
  assert.match(intro.voice,/１か所残/);
  assert.equal(state(remaining.start).attention.destinations.length,4);
});

test("follow both matching edges over the top and back to the working face",async()=>{
  const film=await loadFilm("171");
  const at=t=>film.frame(t).state;
  const [find,compare,swap]=film.scenes.filter(s=>s.step===5).slice(1);
  const board=find.board;
  const faces=[..."FRBL"].filter(f=>board.isSolved("U"+f));
  assert.deepEqual(faces,["F","B"]);
  for(let t=find.start;t<swap.start;t+=.125){
    const {cube,attention}=at(t);
    assert.equal(cube.key,board.key);
    for(const f of faces){
      assert.ok(attention.pairRings.includes("U"+f+":U"));
      if(t<compare.start){
        assert.ok(attention.pairRings.includes("U"+f+":"+f));
        assert.ok(attention.pairRings.includes(f+":"+f));
      }
    }
  }
  assert.deepEqual(at(find.start).camera,at(swap.start).camera);
  assert.ok(at(compare.start).camera[0]>90);
  for(const offset of [1.25,2,2.75])assert.deepEqual(at(compare.start+offset).camera,[90,90]);
});
