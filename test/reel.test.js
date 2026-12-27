import test from "node:test";
import assert from "node:assert/strict";
import {turn,petals} from "./harness/rules.js";
import {shots,goals,scene,duration,playback,beats,handGroups} from "../lab/reel/score.js";
import {story,storyDuration,storyGoals,storyTurns} from "../lab/reel/story.js";
import {drawStory} from "../lab/reel/render.js";
import {storyMusic,music,rate} from "../lab/reel/music.js";

test("reel follows a continuous solve through both goals",()=>{
  let board=scene(0).cube.snapshot(),last=0;
  for(const shot of shots){
    assert.ok(shot.start>=last && shot.end>shot.start);
    assert.deepEqual(scene(shot.start).cube.snapshot(),board);
    board=turn(board,shot.token);
    assert.deepEqual(scene(shot.end).cube.snapshot(),board);
    last=shot.end;
  }
  const flower=scene(goals[0]).cube.snapshot();
  assert.equal(petals(flower).length,4);
  assert.equal(board.D.D,"W");
  for(const side of "FRBL"){
    assert.equal(board.D["D"+side],"W");
    assert.equal(board[side]["D"+side],board[side][side]);
  }
  for(const [i,t] of goals.entries()){
    assert.equal(scene(t-.01).count,i);
    assert.equal(scene(t).count,i+1);
    assert.deepEqual(scene(t).cube.snapshot(),scene(t+1).cube.snapshot());
  }
  const pcm=music();
  assert.equal(pcm.length,duration*rate);
  assert.ok(pcm.slice(-rate).some(x=>x>.1));
  assert.ok(pcm.every(x=>Math.abs(x)<1) && pcm.some(x=>x>.1));
});

import {withBrowser,until} from "./harness/browser.js";
test("reel controls, playback and deterministic seeking at each phone size",async()=>{
  await withBrowser(async({cdp,navigate,tap,evaluate})=>{
    for(const [width,height] of [[320,568],[375,620],[390,844]]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:true});
      await navigate("lab/reel/?version=original&width="+width,"canvas");
      await until(()=>evaluate('!!document.querySelector("#play").onclick'),"player ready");
      assert.ok(await evaluate("document.body.scrollHeight<=innerHeight && document.body.scrollWidth<=innerWidth"));
      assert.ok(await evaluate("document.querySelector('nav').scrollWidth<=document.querySelector('nav').clientWidth"));
      await tap("#play");
      await until(()=>evaluate('Number(document.querySelector("input").value)>.1'),"playing");
      await tap("#play");
      await until(()=>evaluate('document.querySelector("#play").textContent==="再生"'),"paused");
      await tap("#mute");
      await until(()=>evaluate('document.querySelector("#mute").textContent==="消音中"'),"muted");
      assert.ok(await evaluate(`(()=>{
        const s=document.querySelector("input");
        const seek=t=>{
          s.value=t;s.dispatchEvent(new Event("input"));
          return document.querySelector("canvas").toDataURL();
        };
        const a=seek(5.6),b=seek(12);
        const align=seek(28),insert=seek(34);
        if(align===insert || align!==seek(28))return false;
        const first=seek(93),second=seek(95),third=seek(97);
        if(first===second || second===third || first!==seek(93))return false;
        const finish=seek(116),nav=document.querySelector("nav");
        if(nav.scrollWidth>nav.clientWidth || finish===seek(110) || finish!==seek(116))return false;
        return a!==b && a===seek(5.6);
      })()`));
      // Inspect painted pixels on both sides of each cut and after a backward seek.
      const backgrounds=await evaluate(`[13.99,14,17,19.99,20,14.5].map(t=>{
        const s=document.querySelector("input");
        s.value=t;s.dispatchEvent(new Event("input"));
        const canvas=document.querySelector("canvas");
        const ctx=new OffscreenCanvas(canvas.width,180).getContext("2d",{willReadFrequently:true});
        ctx.drawImage(canvas,0,0);
        const pixel=(x,y)=>ctx.getImageData(x*2,y*2,1,1).data;
        const [r,g,b]=pixel(33,42);
        const grid=pixel(27,42)[1]<g-5 && pixel(33,54)[1]<g-5;
        const [fr,fg,fb]=pixel(470,62);
        if(r>245 && g>225 && b<226 && grid && fr>230 && fg>165 && fb<100)return "paper";
        if(r<130 && g>190 && b>175 && !grid)return "turquoise";
        return "unknown";
      })`);
      assert.deepEqual(backgrounds,["turquoise","paper","paper","paper","turquoise","paper"],"background at "+width);
      await tap("#reset");
      await until(()=>evaluate('document.querySelector("input").value==="0"'),"reset");
      await navigate("lab/reel/?stills=corners","main.stills");
      assert.ok(await evaluate(`document.querySelectorAll("canvas").length===4 &&
        !document.querySelector("nav") && document.body.scrollWidth<=innerWidth`));
    }
  },{virtual:false});
});

import {draw as paintReel,drawScore as draw,goalShade,drawCornerStill} from "../lab/reel/render.js";

// Record the overlay actually painted on each of the 27 visible stickers.
function shades(t){
  const values=[];
  const context=new Proxy({
    createLinearGradient(){return this},
    createRadialGradient(){return this},
    fill(){
      const match=/^rgba\(0,13,44,(.+)\)$/.exec(this.fillStyle);
      if(match)values.push(Number(match[1]));
    }
  },{get:(object,key)=>object[key]??(()=>{})});
  if(typeof t==="number")draw({width:540,height:960,getContext:()=>context},t);
  else drawCornerStill({width:540,height:960,getContext:()=>context},t);
  assert.equal(values.length,27);
  return values;
}

test("only completed patterns and matching side pairs stay bright during CLEAR",()=>{
  for(const t of [5.6,6,11.6,12,13.9]){
    const values=shades(t);
    assert.equal(values.filter(a=>a===0).length,5);
    assert.equal(values.filter(a=>a===.12).length,t<7?0:4);
    assert.equal(values.filter(a=>a===.64).length,t<7?22:18);
  }
  for(const t of [4.99,6.5,8.2,10.99])assert.ok(Math.max(...shades(t))<.21);
  for(const t of [5.1,6.4,11.1]){
    const peak=Math.max(...shades(t));
    assert.ok(peak>.21 && peak<.64);
  }
});

test("check all 54 positions at each goal, including hidden stickers",()=>{
  for(const [index,time] of goals.entries()){
    const board=scene(time).cube.snapshot();
    const main=index===0?["U","UF","UR","UB","UL"]:["D","DF","DR","DB","DL"];
    const pairs=["F","R","B","L","DF","DR","DB","DL"];
    for(const [face,stickers] of Object.entries(board)){
      for(const p of Object.keys(stickers)){
        const pattern=face===main[0] && main.includes(p);
        const side=index===1 && pairs.includes(p) && face===p.at(-1);
        assert.equal(goalShade(index+1,p,face),pattern ? 0 : side ? .12 : .64,face+":"+p);
      }
    }
  }
});

test("four-beat demonstrations cue the layer only on first viewing",()=>{
  for(const [start,left] of [[14,false],[17,true],[22.5,false],[25.5,true],[28,false]]){
    const tokens=left?["U'","L'","U","L"]:["U","R","U'","R'"];
    for(const [beat,token] of tokens.entries()){
      const t=start+.25+beat*.5;
      const state=scene(t);
      assert.equal(state.token,token);
      assert.equal(state.hand.left,left);
      assert.equal(state.hand.beat,beat);
      assert.equal(state.count,2);
      assert.equal(shades(t).filter(x=>x>.3).length,start<20?12:0);
      const angles=[];
      const ctx=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
        rotate(a){angles.push(a)}},{get:(o,k)=>o[k]??(()=>{})});
      draw({width:540,height:960,getContext:()=>ctx},t);
      // The notebook has only the three triangle rotations. The main reel has two stripes.
      const direction=(left?[-90,0,90,180]:[90,0,-90,180])[beat];
      assert.deepEqual(angles,start<20?Array(3).fill(direction*Math.PI/180):[-Math.PI/4,-Math.PI/4]);
      assert.deepEqual(scene(t+.25).cube.snapshot(),turn(state.cube.snapshot(),token));
    }
  }
});

test("independent demos leave the original solution intact in step three",()=>{
  let board=scene(13).cube.snapshot();
  assert.deepEqual(scene(20).cube.snapshot(),board);
  for(const token of ["U'","U","R","U'","R'","U","y","U'","L'","U","L"])
    board=turn(board,token);
  assert.deepEqual(scene(27.5).cube.snapshot(),board);
});

test("the preview and each milestone frame the right two pieces and preserve the cross",()=>{
  for(const [n,t] of [20,30,35.5,41.5].entries()){
    const state=scene(t),b=state.cube.snapshot();
    const edge=n<2?"FR":"LF";
    const solved=["FR","RB","BL","LF"].filter(p=>
      b.D["D"+p]==="W" && [...p].every(f=>b[f][p]===b[f][f] && b[f]["D"+p]===b[f][f]));
    assert.equal(solved.length,n);
    assert.equal(solved.includes(edge),n>0);
    for(const side of "FRBL"){
      assert.equal(b.D["D"+side],"W");
      assert.equal(b[side]["D"+side],b[side][side]);
    }
    assert.equal(state.count,n===3?3:2);
    assert.deepEqual(scene(t+1).cube.snapshot(),b);
    assert.deepEqual(state.camera,[n<2?20:-20,24]);
    // Two center columns, plus the visible side of the prior pair.
    const levels=shades(t),connected=n<2?4:6;
    assert.equal(levels.filter(x=>x===0).length,4);
    assert.equal(levels.filter(x=>x===.10).length,connected);
    assert.equal(levels.filter(x=>x===.6).length,27-4-connected);
    const lines=[],words=[];
    const c=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      setLineDash(pattern){lines.push(pattern)},fillText(text){words.push(text)}},
      {get:(o,k)=>o[k]??(()=>{})});
    draw({width:540,height:960,getContext:()=>c},t);
    assert.deepEqual(lines,n?[]:[[11,6]]);
    assert.ok(words.includes(["ここがスロット","１組 完成！","２組 完成！","３組 完成！"][n]));
  }
});

test("each step 3 turn continues the same board and only the final slot advances the gauge",()=>{
  let board=scene(20).cube.snapshot();
  const turns=beats.filter(b=>b.at>=20);
  assert.equal(turns.length,53);
  for(const {at,end,token} of turns){
    const start=scene(at);
    assert.deepEqual(start.cube.snapshot(),board);
    assert.equal(start.count,2);
    assert.equal(start.token,token);
    board=turn(board,token);
    assert.deepEqual(scene(end).cube.snapshot(),board);
  }
  assert.deepEqual(scene(44).cube.snapshot(),board);
  assert.equal(scene(44).count,3);
});

test("the reel keeps Japanese hand names across demos and repetitions, reserving MirIS for the intro",()=>{
  function caption(t,paint=draw){
    const words=[];
    let bars=0;
    const c=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      fillText(text,x,y){if(y===0)words.push(text)},
      roundRect(x,y,w,h){if(y===811 && w===48 && h===9)bars++}
    },{get:(o,k)=>o[k]??(()=>{})});
    paint({width:540,height:960,getContext:()=>c},t);
    return {bars,words:words.filter(w=>/IS|右の４手|左の４手|^×/.test(w))};
  }
  assert.match(caption(.5).words[0],/^MirIS\s+\//);
  for(let t=14;t<20;t+=.25){
    const name=t<17?"右の４手":"左の４手";
    // Two title passes (shadow and text) plus the operation badge.
    assert.deepEqual(caption(t),{bars:4,words:[name,name,name]},"at "+t);
  }
  for(let t=20;t<duration;t+=.125){
    const {hand}=playback(t).state;
    const expected=hand && !(t>=27 && t<29)?[hand.left?"左の４手":"右の４手"]:[];
    if(hand?.repeats>1)expected.push("×"+hand.repeats);
    assert.deepEqual(caption(t,paintReel),{bars:0,words:expected},"at "+t);
  }
  for(const {at,end} of beats.filter(b=>b.at>=22)){
    const t=(at+end)/2;
    const right=[[22.5,24.5],[28,30],[32.25,34.25],[37.25,39.5],[39.75,40.5]];
    const left=[[25.5,27.5],[34.5,35.5],[40.75,41.5]];
    const active=([a,b])=>t>=a && t<b;
    const words=right.some(active)?["右の４手"]:left.some(active)?["左の４手"]:[];
    if(active(right[2]))words.push("×2");
    if(active(right[3]))words.push("×3");
    assert.deepEqual(caption(t),{bars:0,words},"at "+t);
  }
});

test("turns, regrips, opposite hands and incomplete groups break a run",()=>{
  const right=["U","R","U'","R'"],left=["U'","L'","U","L"];
  for(const setup of ["U2","y","U'"]){
    const groups=handGroups([...left,...left,...right,setup,...right,...right.slice(0,3)]);
    assert.deepEqual(groups.map(g=>g?.repeats??0),[2,2,2,2,2,2,2,2,1,1,1,1,0,1,1,1,1,0,0,0]);
  }
});

test("step four takes the same yellow-blue edge through the spare slot",()=>{
  let board=scene(43).cube.snapshot();
  assert.deepEqual(scene(44).cube.snapshot(),board);
  const tokens=["U","R","U'","R'","y","U2","U'","L'","U","L"];
  const ends=[46,46.5,47,47.5,49,49.5,51,51.5,52,52.5];
  for(const [i,t] of ends.entries()){
    const before=scene(t-.1);
    assert.equal(before.count,3);
    assert.equal(before.token,tokens[i]);
    board=turn(board,tokens[i]);
    assert.deepEqual(scene(t).cube.snapshot(),board);
  }
  for(const [t,p,f] of [[44,"UR","R"],[48,"FR","R"],[50,"LF","F"],[51.5,"UL","U"],[52,"UB","U"]]){
    const state=scene(t), b=state.cube.snapshot();
    assert.equal(b[f][p],"Y");
    assert.equal(b[p.replace(f,"")][p],"B");
    assert.equal(state.target,state.cube.piece(p));
  }
  assert.equal(scene(52.5).count,4);
  for(const f of "FRBL")assert.equal(board.U["U"+f],"Y");
  assert.deepEqual(scene(55).cube.snapshot(),board);
  assert.equal(shades(54).filter(a=>a===0).length,5);
  for(const t of [44.8,48,50,54]){
    let rings=0,dashes=0;
    const c=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      arc(x,y,r){if(r<1)rings++},setLineDash(){dashes++}},{get:(o,k)=>o[k]??(()=>{})});
    draw({width:540,height:960,getContext:()=>c},t);
    assert.equal(rings,t<52.5?1:0);
    assert.equal(dashes,t===48?1:0);
  }
});

test("step five compares both sides of the same cross and finishes only after alignment",()=>{
  let board=scene(54).cube.snapshot();
  const pairs=()=>[..."FRBL"].map(f=>board[f]["U"+f]+board[f][f]);
  assert.deepEqual(pairs(),["GG","RO","BB","OR"]);
  assert.deepEqual(scene(55).cube.snapshot(),board);
  const right=["U","R","U'","R'"];
  let t=60;
  for(const [moves,repeats] of [[["y'"],0],[right,1],[["U"],0],[[...right,...right],2],[["U"],0],[right,1],[["U'"],0]]){
    for(const move of moves){
      t+=repeats ? .25 : .5;
      const state=scene(t-.1);
      assert.equal(state.token,move);
      assert.equal(state.count,4);
      assert.equal(state.hand?.repeats??0,repeats);
      if(repeats)assert.equal(state.hand.left,false);
      board=turn(board,move);
      assert.deepEqual(scene(t).cube.snapshot(),board);
    }
  }
  assert.equal(t,66);
  assert.deepEqual(pairs(),["RR","GG","OO","BB"]);
  for(const f of "FRBL")assert.equal(board.U["U"+f],"Y");
  assert.deepEqual(scene(71).cube.snapshot(),board);
  for(const [time,yaw] of [[56,45],[59,225],[67,135],[69.5,315]]){
    assert.equal(scene(time).count,time<66?4:5);
    assert.equal(scene(time).camera[0],yaw);
    const frame=scene(time).cube.snapshot();
    for(const f of "FRBL"){
      assert.equal(frame[f]["D"+f],frame[f][f]);
      assert.equal(frame.D["D"+f],"W");
    }
    const values=shades(time);
    assert.equal(values.filter(a=>a===0).length,6);
    assert.equal(values.filter(a=>a===.24).length,5);
    assert.equal(values.filter(a=>a===.68).length,16);
  }
  assert.ok(music().slice(55*rate).some(v=>v>.1));
});

test("corner stills show the same white piece and exactly three newly solved corners",async()=>{
  const {cornerStills}=await import("../lab/reel/score.js");
  assert.equal(cornerStills.length,4);
  let board=scene(71).cube.snapshot();
  const right=["U","R","U'","R'"];
  const moves=["x2","y","D",...Array(5).fill(right).flat(),"D'",...right];
  for(const [i,state] of cornerStills.entries()){
    if(i<2)for(const m of i===0?moves.slice(0,2):moves.slice(2))board=turn(board,m);
    assert.deepEqual(state.cube.snapshot(),board);
    const pos=["DFR","UFR","DFR","DLF"][i];
    assert.equal(state.corner,pos);
    assert.equal(state.cube.isSolved(pos),i!==0);
    assert.equal(state.cube.piece(pos),["GRW","GRW","GRY","GOY"][i]);
    const values=shades(state);
    assert.equal(values.filter(v=>v===0).length,3);
    assert.equal(values.filter(v=>v===.68).length,24);
  }
});

test("step six keeps the last two corners for step seven and reveals three without turns",()=>{
  let board=scene(70).cube.snapshot();
  const right=["U","R","U'","R'"];
  let at=71;
  for(const [moves,length,count] of [[["x2"],1,0],[["y"],.5,0],[["D"],.5,0],
    [Array(5).fill(right).flat(),.25,5],[["D'"],.5,0],[right,.25,1]]){
    if(at===72.5)at=75;
    for(const token of moves){
      const state=scene(at+length/2);
      assert.equal(state.token,token);
      assert.equal(state.count,5);
      assert.equal(state.hand?.repeats??0,count);
      assert.deepEqual(state.cube.snapshot(),board);
      board=turn(board,token);
      at+=length;
      assert.deepEqual(scene(at).cube.snapshot(),board);
    }
  }
  assert.equal(at,82);
  const unsolved=Object.keys(board.U).concat(Object.keys(board.D),["FR","RB","BL","LF"])
    .filter(p=>[...p].some(f=>board[f][p]!==board[f][f]));
  assert.deepEqual(unsolved.sort(),["DBL","DRB"]);
  for(let t=82;t<=88.5;t+=.125){
    assert.deepEqual(scene(t).cube.snapshot(),board);
    assert.equal(scene(t).count,6);
    assert.ok(!scene(t).token);
  }
  for(const [t,pos] of [[73,"DFR"],[83,"UFR"],[85,"DFR"],[87,"DLF"]]){
    assert.equal(scene(t).corner,pos);
    assert.equal(shades(t).filter(v=>v===0).length,3);
    const dark=t===73?24:t===83?1:3;
    assert.equal(shades(t).filter(v=>v===.68).length,dark);
    assert.equal(shades(t).filter(v=>v===.36).length,24-dark);
  }
  assert.ok(duration>=88);
});

test("step seven preserves the solve, showing both twists before the final half turn",()=>{
  let board=scene(88).cube.snapshot();
  for(const [t,pos] of [[89.5,"DBL"],[91.5,"DRB"]]){
    assert.deepEqual(scene(t).cube.snapshot(),board);
    assert.equal(scene(t).corner,pos);
    assert.equal(shades(t).filter(v=>v===0).length,3);
    assert.notEqual(board.D[pos],board.D.D);
  }
  const right=["U","R","U'","R'"];
  let at=92.5;
  for(const [tokens,length,repeats] of [[["D'"],.5,0],[Array(4).fill(right).flat(),.25,4],
    [["D'"],.5,0],[Array(2).fill(right).flat(),.25,2],[["D2"],1,0]]){
    for(const token of tokens){
      if(token==="D2"){
        assert.equal(at,99.5);
        assert.deepEqual(scene(100).cube.snapshot(),board);
        assert.ok(Object.values(board.D).every(v=>v===board.D.D));
        assert.notEqual(board.F.DF,board.F.F);
        at=101;
      }
      const state=scene(at+length/2);
      assert.equal(state.count,6);
      assert.equal(state.token,token);
      assert.equal(state.hand?.repeats??0,repeats);
      if(repeats)assert.equal(state.hand.left,false);
      assert.deepEqual(state.cube.snapshot(),board);
      board=turn(board,token);
      at+=length;
      assert.deepEqual(scene(at).cube.snapshot(),board);
    }
  }
  assert.equal(at,102);
  for(const [face,stickers] of Object.entries(board)){
    assert.equal(Object.keys(stickers).length,9);
    assert.ok(Object.values(stickers).every(v=>v===stickers[face]));
  }
  assert.equal(scene(101.99).count,6);
  for(const t of [102,103,106,duration]){
    assert.equal(scene(t).count,7);
    assert.deepEqual(scene(t).cube.snapshot(),board);
    assert.ok(Math.max(...shades(t))<.21);
  }
  assert.deepEqual(scene(103).camera.slice(0,2),[45,-29]);
  assert.deepEqual(scene(106).camera.slice(0,2),[225,29]);
});

for(const [cut,length,paint] of [["original",duration,paintReel],["main",storyDuration,drawStory]]){
test(cut+" reel frames keep the cube centered, at one scale and clear of text",()=>{
  // Measure the projected cubie faces, independently of camera keyframes.
  // An orthographic projection preserves the longest axis of a unit disk.
  const stack=[];
  let x,y,faces,time;
  const ctx=new Proxy({
    createRadialGradient(){return this},createLinearGradient(){return this},
    save(){stack.push([x,y])},restore(){[x,y]=stack.pop()},
    translate(dx,dy){x+=dx;y+=dy},
    transform(a,b,c,d,tx,ty){
      if(Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d))<3)return;
      faces++;
      assert.ok(x===270 && y===474,"cube center at "+time);
      const scale=(Math.hypot(a+d,b-c)+Math.hypot(a-d,b+c))/2;
      assert.ok(Math.abs(scale-83.215)<.01,"cubie scale at "+time);
      const halfWidth=.503*(Math.abs(a)+Math.abs(c));
      const halfHeight=.503*(Math.abs(b)+Math.abs(d));
      assert.ok(Math.abs(tx)+halfWidth<270,"side clipping at "+time);
      assert.ok(y+ty-halfHeight>=255,"title collision at "+time);
      assert.ok(y+ty+halfHeight<=(sceneSlot?676:695),"caption collision at "+time);
    }
  },{get:(o,k)=>o[k]??(()=>{})});
  let sceneSlot;
  for(let i=0;i<=length*30;i++){
    time=i/30;
    x=y=faces=0;
    sceneSlot=cut==="original" && playback(time).state.slot;
    paint({width:540,height:960,getContext:()=>ctx},time);
    assert.ok(faces>=9,"missing cube at "+time);
  }
});

}

test("completion previews share one daisy frame, with three distinct endings on phones and desktop",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap})=>{
    for(const [width,height] of [[320,568],[375,620],[390,844],[1280,800]]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<800});
      await navigate("lab/reel/?stills=finish&width="+width+"#B","main.finish");
      assert.ok(await evaluate(`document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight &&
        !document.querySelector("input") && document.querySelectorAll("canvas").length===3`));
      if(width<800){
        for(const id of ["B","C","A"]){
          if(id!=="B")await tap('a[href="#'+id+'"]');
          await until(()=>evaluate(`document.querySelector("#${id} canvas").clientWidth>0 &&
            Array.from(document.querySelectorAll("canvas")).filter(c=>c.clientWidth).length===1`),"show "+id);
        }
      }else assert.ok(await evaluate('Array.from(document.querySelectorAll("canvas")).every(c=>c.clientWidth>0)'));
    }
    assert.deepEqual(await evaluate(`(()=>{
      const crop=(y,h)=>new Set(Array.from(document.querySelectorAll("canvas"),canvas=>{
        const part=document.createElement("canvas");
        part.width=1080;part.height=h;
        part.getContext("2d").drawImage(canvas,0,-y);
        return part.toDataURL();
      })).size;
      return [crop(0,1390),crop(1400,350)];
    })()`),[1,3]);
  },{virtual:false});
});

test("first slot cues follow the green-orange pair and the same destination across regrips",async()=>{
  const {slotViews}=await import("../lab/reel/score.js");
  assert.deepEqual(slotViews.map(v=>v.time),[24.5,25.5,27.5,28]);
  for(const [i,view] of slotViews.entries()){
    const state=scene(view.time),cube=state.cube;
    assert.equal(state.fraction,0);
    assert.equal(cube.locate("GOW"),["DFR","DLF","ULF","UFR"][i]);
    assert.equal(cube.locate("GO"),["UB","UF","UF","UR"][i]);
    assert.deepEqual(view.bright,[
      ["DF:F","DFR:F","DFR:R","DR:R"],
      ["UF:F","UF:U","F:F","L:L","DLF:F","DLF:L"],
      ["ULF:U","ULF:F","ULF:L","UF:U","UF:F"],
      ["UFR:U","UFR:F","UFR:R","UR:U","UR:R","F:F","R:R"]
    ][i]);
    if(i===1 || i===3){
      const left=i===1;
      assert.equal(state.hand.left,left);
      assert.equal(state.camera[0]<0,left);
      assert.equal(cube.sticker("F","F"),left?"O":"G");
      assert.equal(cube.sticker(left?"L":"R",left?"L":"R"),left?"G":"O");
      assert.equal(cube.sticker(left?"UF":"UFR","F"),left?"O":"W");
    }
    const shades=[],labels=[],lines=[];
    let dashed=false;
    const c=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      fill(){if(this.fillStyle==="rgba(0,13,44,0)")shades.push(1)},
      fillText(s){labels.push(s)},setLineDash(pattern){dashed=pattern.length>0},
      moveTo(x){lines.push(x)},lineTo(x){lines.push(x)}
    },{get:(o,k)=>o[k]??(()=>{})});
    draw({width:540,height:960,getContext:()=>c},view.time,view);
    assert.equal(shades.length,view.bright.length);
    assert.deepEqual(labels.filter(s=>s.endsWith("の４手")),i===3?["右の４手"]:[]);
    assert.equal(dashed,i===3);
    if(i===1)assert.ok(labels.includes("この２つをペアに！"));
    if(dashed){
      assert.equal(lines.length,6);
      assert.ok(lines[0]>60);
      assert.ok(Math.min(...lines)<lines[0] && Math.max(...lines)>lines[0]);
    }
  }
});

test("all four slot views are reachable on a phone and visible together on desktop",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap})=>{
    for(const [width,height] of [[320,568],[375,620],[390,844],[1240,720]]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<800});
      await navigate("lab/reel/?stills=slots&width="+width,"main.slots");
      assert.ok(await evaluate('document.querySelectorAll("figure canvas").length===4 && !document.querySelector("input")'));
      for(const id of "ABCD"){
        if(width<800)await tap('a[href="#'+id+'"]');
        await until(()=>evaluate(`document.querySelector("#${id} canvas").clientWidth>0`),"slot view "+id);
        assert.ok(await evaluate("document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight"));
      }
    }
  },{virtual:false});
});

test("playback pauses on aligned stickers and keeps every original turn in order",async()=>{
  let extra=0;
  for(const [time,length,side,piece] of [[24.5,1.5,null,"GO"],[25.5,2,"L","GO"],
    [27.5,1.5,null,"GO"],[28,2,"R","GO"],[34.5,1,"L","BO"],[39.75,1,"R","BR"],[40.75,1,"L","BR"]]){
    const start=time+extra,mid=start+length/2;
    const {state}=playback(mid);
    for(const t of [start,mid,start+length-.01]){
      assert.deepEqual(playback(t).state.cube.snapshot(),scene(time).cube.snapshot());
      assert.equal(playback(t).state.fraction,0);
    }
    assert.equal(state.attention.time,time);
    const cube=state.cube;
    if(side){
      assert.equal(state.hand.left,side==="L");
      assert.equal(state.camera[0],side==="L"?-20:20);
      assert.equal([cube.sticker("F","F"),cube.sticker(side,side)].sort().join(""),piece);
      if(cube.locate(piece)==="UF"){
        assert.equal(cube.sticker("UF","F"),cube.sticker("F","F"));
        assert.equal(cube.sticker("UF","U"),cube.sticker(side,side));
      }else{
        const pos=side==="L"?"ULF":"UFR";
        assert.equal(cube.locate(piece+"W"),pos);
        assert.equal(cube.sticker(pos,"F"),"W");
        for(const face of ["U",side])assert.equal(cube.sticker(pos,face),cube.sticker("U"+side,face));
      }
    }
    const labels=[],outline=[];
    let dashed=false;
    const c=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      moveTo(x){outline.push(x)},lineTo(x){outline.push(x)},
      fillText(s){labels.push(s)},setLineDash(){dashed=true}},{get:(o,k)=>o[k]??(()=>{})});
    paintReel({width:540,height:960,getContext:()=>c},mid);
    assert.equal(dashed,!!side && time!==25.5);
    if(time===25.5)assert.ok(labels.includes("この２つをペアに！"));
    else if(side){
      assert.equal(outline.length,6);
      assert.ok(side==="L"?outline[0]<-60:outline[0]>60);
      assert.ok(labels.includes(side==="L"?"左の４手":"右の４手"));
    }
    extra+=length;
    assert.equal(playback(start+length).time,time);
  }
  assert.equal(duration,117.5);
  let prev=0;
  for(let i=0;i<=duration*32;i++){
    const {time,state}=playback(i/32);
    assert.ok(time>=prev && time-prev<=1/32);
    assert.deepEqual(state.cube.snapshot(),scene(time).cube.snapshot());
    prev=time;
  }
  assert.equal(prev,107.5);
});

test("step three holds its view through decisions, turns and completed slots",()=>{
  // Score intervals measured in playback seconds, including the seven pauses.
  const transitions=[[26.5,27,1],[32.5,33,-1],[41.25,41.5,1],[44.5,45,-1],[49.5,49.75,1]];
  for(let i=20*120;i<54*120;i++){
    const t=i/120,{state}=playback(t);
    const [yaw,pitch]=state.camera;
    assert.equal(pitch,24,"pitch at "+t);
    const change=transitions.find(([a,b])=>t>=a && t<b);
    if(!change){
      const left=transitions.filter(([,b])=>t>=b).length%2;
      assert.equal(yaw,left?-20:20,"fixed view at "+t);
    }else{
      const [start,,sign]=change;
      if(start===44.5){
        assert.equal(state.fraction,0);
        assert.ok(!state.token && !state.slot);
      }else{
        assert.equal(state.token,sign===1?"y":"y'");
        assert.ok(Math.abs(yaw-sign*20*(1-2*state.fraction))<1e-8,"turn sync at "+t);
      }
      const prev=playback(t-1/120).state.camera[0];
      assert.ok(sign*(prev-yaw)>=-1e-8,"no reversal at "+t);
      assert.ok(Math.abs(prev-yaw)<2.5,"no jump at "+t);
    }
    if(state.hand)assert.equal(yaw,state.hand.left?-20:20);
    if(state.slot)assert.equal(yaw,state.slot.edge==="LF"?-20:20);
  }
});

test("only the notebook cuts away from the continuous board and camera",()=>{
  const cuts=[];
  let prev=playback(0).state;
  for(let i=1;i<=duration*120;i++){
    const t=i/120,{state}=playback(t);
    const yaw=Math.abs((state.camera[0]-prev.camera[0]+900)%360-180);
    const pitch=Math.abs(state.camera[1]-prev.camera[1]);
    if(yaw>5 || pitch>5)cuts.push(t);
    if(state.cube!==prev.cube && ![14,17,20].includes(t)){
      const b=prev.cube.snapshot();
      const expected=prev.token && prev.fraction>.99 ? turn(b,prev.token) : b;
      assert.deepEqual(state.cube.snapshot(),expected,"board at "+t);
    }
    prev=state;
  }
  assert.deepEqual(cuts,[14,17,20]);
  assert.deepEqual(scene(14-.001).cube.snapshot(),scene(20).cube.snapshot());
});

// Follow the front center through changing face visibility and paint order.
function frontShade(t){
  const [yaw,pitch]=playback(t).state.camera.map(a=>a*Math.PI/180);
  const x=-1.5*83.215*Math.sin(yaw),y=1.5*83.215*Math.cos(yaw)*Math.sin(pitch);
  let center=false,value;
  const c=new Proxy({
    createLinearGradient(){return this},createRadialGradient(){return this},
    transform(a,b,c,d,tx,ty){center=Math.hypot(tx-x,ty-y)<.01},
    fill(){
      const m=/^rgba\(0,13,44,(.+)\)$/.exec(this.fillStyle);
      if(center && m)value=Number(m[1]);
    }
  },{get:(o,k)=>o[k]??(()=>{})});
  paintReel({width:540,height:960,getContext:()=>c},t);
  assert.ok(Number.isFinite(value),"front center at "+t);
  return value;
}

for(const [start,from,to,shade] of [[54,[-20,24],[48,35],.39],[65,[-45,57],[45,28],0]]){
  test("stationary board, smooth camera and lighting at "+start+"s",()=>{
    const before=playback(start-.01).state;
    assert.deepEqual(before.camera,from);
    let previous=from,lastShade=frontShade(start-.01);
    for(let i=0;i<=120;i++){
      const t=start+i/120,{state}=playback(t);
      assert.deepEqual(state.cube.snapshot(),before.cube.snapshot());
      assert.ok(!state.token && !state.fraction);
      for(const k of [0,1]){
        const delta=state.camera[k]-previous[k];
        assert.ok(delta*Math.sign(to[k]-from[k])>=-1e-8 && Math.abs(delta)<1.5,"camera at "+t);
      }
      const level=frontShade(t);
      assert.ok(Math.abs(level-lastShade)<.025,"lighting at "+t);
      lastShade=level;
      previous=state.camera;
    }
    assert.deepEqual(previous,to);
    assert.equal(lastShade,shade);
  });
}

for(const [cut,length,frame,paint,gripStart] of [
  ["original",duration,t=>playback(t).state,paintReel,58.5],
  ["main",storyDuration,story,drawStory,72.5]
]){
test(cut+" camera and grip never combine to swing the cube back during a vertical-axis regrip",()=>{
  // Measure the apparent angle, including both the camera and the turning
  // cube. The camera alone can move smoothly while the picture reverses.
  let grip,checked=0;
  for(let i=0;i<=length*120;i++){
    const t=i/120,state=frame(t);
    if(grip && state.token!==grip.token){
      const end=state.camera[0]+grip.turn;
      const travel=grip.travel+Math.abs(end-grip.last);
      assert.ok(travel<=Math.abs(end-grip.start)+.01,"backtracking at "+grip.time+"s: "+travel+" degrees");
      checked++;
      grip=null;
    }
    if(!/^y/.test(state.token))continue;
    const yaw=state.camera[0];
    grip??={time:t,token:state.token,turn:state.token==="y"?90:-90,start:yaw,last:yaw,travel:0};
    const apparent=yaw+grip.turn*state.fraction;
    grip.travel+=Math.abs(apparent-grip.last);
    grip.last=apparent;
  }
  assert.equal(checked,8);
});

test(cut+" yellow sticker ring stays horizontally anchored through the spare-slot regrip",()=>{
  let anchor;
  for(let i=0;i<=60;i++){
    const t=gripStart+i/120,ring=[];
    let center;
    const c=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      transform(a,b,c,d,x){center=x},
      arc(x,y,r){if(r<1)ring.push(center)}
    },{get:(o,k)=>o[k]??(()=>{})});
    paint({width:540,height:960,getContext:()=>c},t);
    assert.equal(ring.length,1);
    anchor??=ring[0];
    assert.ok(Math.abs(ring[0]-anchor)<.01,"ring drift at "+t+"s: "+(ring[0]-anchor));
  }
});

}

test("slot highlights connect centers to the cross and keep earlier completed columns visible",()=>{
  // Read the actual canvas overlays at the two center columns and the
  // previous slot, independently of the renderer's sticker selection.
  for(const [t,previous] of [[20,false],[28,false],[34,false],[37.5,false],
    [42,true],[44,true],[48.25,true],[50.5,true],[52,true]]){
    const {camera,cube}=playback(t).state;
    const [yaw,pitch]=camera.map(a=>a*Math.PI/180);
    const side=yaw<0?"L":"R",sign=Math.sign(yaw);
    const overlays=[];
    let x,y;
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      transform(a,b,c,d,tx,ty){x=tx;y=ty},
      fill(){
        const m=/^rgba\(0,13,44,(.+)\)$/.exec(this.fillStyle);
        if(m)overlays.push([x,y,Number(m[1])]);
      }
    },{get:(o,k)=>o[k]??(()=>{})});
    paintReel({width:540,height:960,getContext:()=>ctx},t);
    function shade(a,b,z){
      const px=83.215*(a*Math.cos(yaw)-z*Math.sin(yaw));
      const py=83.215*((a*Math.sin(yaw)+z*Math.cos(yaw))*Math.sin(pitch)-b*Math.cos(pitch));
      return overlays.find(([x,y])=>Math.hypot(px-x,py-y)<.01)?.[2];
    }
    for(const f of ["F",side]){
      assert.equal(cube.sticker("D"+f,f),cube.sticker(f,f));
      for(const b of [0,-1]){
        const level=f==="F"?shade(0,b,1.5):shade(1.5*sign,b,0);
        assert.ok(level<=.12,"center column "+f+" at "+t+" row "+b);
      }
    }
    for(const b of [0,-1]){
      const level=sign>0 ? shade(-1,b,1.5) : shade(1.5*sign,b,-1);
      assert.ok(previous?level<=.12:level>=.55,"outer column at "+t);
    }
  }
});

test("corner comparison keeps the corner brightest and lifts only complete faces",async()=>{
  const {cornerStills}=await import("../lab/reel/score.js");
  for(const [i,state] of cornerStills.slice(1).entries()){
    const board=state.cube.snapshot();
    const complete=Object.keys(board).filter(f=>Object.values(board[f]).every(color=>color===board[f][f]));
    assert.deepEqual(complete.sort(),["F","U"]);
    const lifted=i===0?16:8;
    const levels=shades({...state,showSolvedFaces:true});
    assert.equal(levels.filter(v=>v===0).length,3);
    assert.equal(levels.filter(v=>v>=.25 && v<=.45).length,lifted);
    assert.equal(levels.filter(v=>v===.68).length,24-lifted);
  }
});

test("corner still C lights matching stickers even on unfinished faces",async()=>{
  const {cornerStills}=await import("../lab/reel/score.js");
  for(const state of cornerStills.slice(1)){
    const board=state.cube.snapshot();
    const visible=[...state.corner];
    const wrong=visible.flatMap(f=>Object.values(board[f]).filter(color=>color!==board[f][f])).length;
    const original=shades(state),faces=shades({...state,showSolvedFaces:true});
    const levels=shades({...state,showMatchingStickers:true});
    assert.equal(levels.filter(v=>v===.68).length,wrong);
    assert.equal(levels.filter(v=>v===.36).length,24-wrong);
    for(const [i,v] of levels.entries()){
      assert.equal(v===0,original[i]===0);
      if(faces[i]===.36)assert.equal(v,.36);
    }
  }
});

test("corner lighting comparison switches in place on phones and fits on desktop",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap})=>{
    for(const [width,height] of [[320,568],[390,844],[1280,800]]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<800});
      await navigate("lab/reel/?stills=faces&width="+width+"#C","main.faces");
      assert.ok(await evaluate(`document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight &&
        document.querySelector("#C canvas").clientWidth>0 &&
        new Set([...document.querySelectorAll("canvas")].map(c=>c.toDataURL())).size===3`));
      for(const id of ["B","A","C"]){
        if(width<800)await tap('a[href="#'+id+'"]');
        await until(()=>evaluate('document.querySelector("#'+id+' canvas").clientWidth>0'),"corner view "+id);
      }
    }
  });
});

test("step six reveals matching colors once and holds still C through both camera moves",async()=>{
  const {cornerStills}=await import("../lab/reel/score.js");
  for(const [i,still] of cornerStills.slice(1).entries()){
    assert.deepEqual(shades(playback(93+2*i).state),shades({...still,showMatchingStickers:true}));
  }
  let previous=frontShade(92);
  assert.equal(previous,.68);
  for(let i=1;i<=780;i++){
    const t=92+i/120,current=frontShade(t);
    if(t<=92.3 || t===98.5)assert.equal(current,.68);
    if(t>=93 && t<=98)assert.equal(current,.36);
    assert.ok(Math.abs(current-previous)<.015,"lighting jump at "+t);
    assert.ok(t<=98?current<=previous:current>=previous,"lighting reversed at "+t);
    previous=current;
  }
});

test("the first pair cue circles only the orange edge and corner before the left moves",()=>{
  function inspect(t){
    const rings=[],words=[];
    let center,dashed=false;
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      transform(a,b,c,d,x,y){center=[x,y]},
      arc(x,y,r){if(r<1)rings.push(center)},
      setLineDash(){dashed=true},
      fillText(s){words.push(s)}
    },{get:(o,k)=>o[k]??(()=>{})});
    paintReel({width:540,height:960,getContext:()=>ctx},t);
    return {rings,words:[...new Set(words)],dashed};
  }
  // Front face centers, projected at -20 degrees yaw and 24 degrees pitch.
  const yaw=-20*Math.PI/180,pitch=24*Math.PI/180;
  for(const t of [27.2,28,28.8]){
    const {rings,words,dashed}=inspect(t);
    assert.equal(rings.length,2);
    assert.deepEqual(words,["STEP  03 / 07","この２つをペアに！"]);
    assert.equal(dashed,false);
    const {cube}=playback(t).state;
    for(const [pos,x,y,piece] of [["UF",0,1,"GO"],["DLF",-1,-1,"GOW"]]){
      assert.equal(cube.piece(pos),piece);
      assert.equal(cube.sticker(pos,"F"),"O");
      const px=83.215*(x*Math.cos(yaw)-1.5*Math.sin(yaw));
      const py=83.215*((x*Math.sin(yaw)+1.5*Math.cos(yaw))*Math.sin(pitch)-y*Math.cos(pitch));
      assert.ok(rings.some(([u,v])=>Math.hypot(u-px,v-py)<.01),pos);
    }
  }
  for(const t of [26.99,29,32,34,42,48,50])assert.deepEqual(inspect(t).rings,[]);
  assert.ok(inspect(29).words.includes("左の４手"));
});

test("the main cut keeps every solution move and skips the blocked lift",async()=>{
  assert.equal(storyDuration,129);
  const board=t=>story(t).cube.snapshot();
  assert.equal(petals(board(8)).length,3);
  assert.deepEqual(board(10),turn(board(8),"U'"));
  assert.equal(petals(board(10)).length,3);
  assert.deepEqual(board(11),turn(board(10),"B"));
  assert.equal(petals(board(11)).length,4);
  assert.equal(story(8.85).title,"このまま上げる？");
  assert.equal(story(9.5).title,"空けてから上へ");
  assert.equal(story(11).title,"デイジー完成！");
  assert.deepEqual(board(126),board(11));
  for(let t=14;t<25;t+=.025)assert.ok(story(t).camera[1]>0);
  assert.deepEqual(board(25),scene(11).cube.snapshot());
  assert.ok(story(27).camera[1]<-35);
  const moves=[];
  const pauses=[[21.25,25],[38.5,41],[51.5,53],[56,60],[62,67],[84,90],[104.4,107],[110,119.5]];
  let prev=story(0);
  for(let i=1;i<126*120;i++){
    const t=i/120,s=story(t);
    assert.equal(s.title==="",pauses.some(([start,end])=>t>=start && t<end),"caption pause at "+t);
    assert.ok(!s.demo && s.title.length<=13,"caption at "+t);
    if(s.cube!==prev.cube){
      const before=prev.cube.snapshot();
      if(prev.token && prev.fraction>.97){
        assert.deepEqual(s.cube.snapshot(),turn(before,prev.token),"turn at "+t);
        moves.push(prev.token);
      }else assert.deepEqual(s.cube.snapshot(),before,"board at "+t);
    }
    const yaw=Math.abs((s.camera[0]-prev.camera[0]+900)%360-180);
    assert.ok(yaw<5 && Math.abs(s.camera[1]-prev.camera[1])<5,"camera at "+t);
    prev=s;
  }
  const {observation}=await import("../src/trainer/fixtures.js");
  const expected=observation(4).moves;
  assert.deepEqual(moves,expected);
  for(const [t,count] of [[11,1],[27,2],[67.5,3],[77,4],[90,5],[103,6],[121,7],[125,7]])
    assert.equal(story(t).count,count,"progress at "+t);
});

test("each white cross repeat is shorter and still shows the matching center",()=>{
  let previous=14,interval=Infinity,length=Infinity;
  for(const [face,end] of [["F",18.5],["R",21.25],["B",23.35],["L",25]]){
    let frames=0,matched=false;
    for(let i=Math.ceil(previous*120);i<end*120;i++){
      const s=story(i/120);
      if(s.token===face+"2")frames++;
      if(s.emphasis>.5 && s.attention?.bright.includes(face+":"+face)){
        assert.equal(s.cube.sticker("U"+face,face),s.cube.center(face));
        matched=true;
      }
    }
    assert.ok(matched && frames>0 && frames<length && end-previous<interval,face);
    interval=end-previous;
    previous=end;
    length=frames;
  }
});

test("shorter end views keep all three corners and both sides of the solved cube",()=>{
  const views=[102.5,104.4,105.85,107];
  for(const [i,corner] of ["UFR","DFR","DLF"].entries()){
    assert.equal(story((views[i]+views[i+1])/2).corner,corner);
    if(i)assert.ok(views[i+1]-views[i]<views[i]-views[i-1]);
  }
  assert.deepEqual(story(121).camera,[45,-29]);
  assert.deepEqual(story(123.6).camera,[225,29]);
  assert.deepEqual(story(121).cube.snapshot(),story(125.99).cube.snapshot());
});

test("the slot tour shows the three destinations in solve order on the intact cross",()=>{
  const before=story(28.5).cube.snapshot();
  const seen=[];
  for(let i=0;i<90;i++){
    const t=28.5+i/30,s=story(t);
    assert.equal(s.title,"次は３つのスロット");
    assert.deepEqual(s.cube.snapshot(),before);
    if(s.slot?.preview>0 && seen.at(-1)!==s.slot.edge)seen.push(s.slot.edge);
  }
  assert.deepEqual(seen,["FR","RB","BL"]);
  for(const [i,t] of [28.75,29.65,30.55].entries()){
    const s=story(t),done=story([53,60,67][i]);
    const colors=(cube,edge)=>[...edge].map(face=>cube.center(face)).sort();
    assert.deepEqual(colors(s.cube,s.slot.edge),colors(done.cube,done.slot.edge));
    assert.equal(s.camera[0]%360,45+90*i);
    assert.equal(s.slot.preview,1);
    let outlines=0;
    const ctx=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      setLineDash(pattern){if(pattern.length)outlines++}},{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    assert.equal(outlines,1);
  }
  assert.deepEqual(story(31.5).camera,[36,30]);
  assert.equal(story(31.5).fraction,0);
});

test("main headings use the practice chapters and introduce the slot at the marked destination",()=>{
  const names=["デイジー","白十字","3つのスロット","黄色十字","黄色十字の位置","さらに3コーナー","最後の2コーナー"];
  for(const [index,t] of [3,12.6,28.5,68,79,93,107].entries()){
    const words=[];
    const ctx=new Proxy({createLinearGradient(){return this},createRadialGradient(){return this},
      fillText(text){words.push(text)}},{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    assert.equal(words[0],"STEP "+(index+1)+"　"+names[index]);
    if(index)assert.equal(story(t-.01).step,index);
  }
  assert.equal(story(48).title,"一緒に入れよう");
  for(let t=50.25;t<51.5;t+=.125){
    const s=story(t);
    assert.equal(s.title,"ここがスロット");
    assert.ok(s.attention && s.hand && !s.attention.pairRings && s.emphasis>0);
  }
  assert.equal(story(53).title,"１つ完成！");
  assert.equal(story(54).title,"あと２つ");
  const {cube,title}=story(102.5);
  assert.equal(title,"白い面が完成！");
  assert.equal(story(102.5).whiteFaceFocus,1);
  assert.ok(story(104.2).whiteFaceFocus<1 && story(104.2).whiteFaceFocus>0);
  assert.equal(story(104.4).whiteFaceFocus,undefined);
  for(const pos of ["U","UF","UR","UB","UL","UFR","URB","UBL","ULF"])assert.equal(cube.sticker(pos,"U"),"W");
});

test("teach the center match, then show both side colors before the right hand",()=>{
  for(const [t,face,color] of [[16,"F","B"],[20,"R","G"]]){
    const {cube,title}=story(t);
    assert.match(title,/センター/);
    assert.equal(cube.sticker(face,face),color);
    assert.equal(cube.sticker("U"+face,face),color);
  }
  const {cube,camera}=story(32.25);
  assert.ok(camera.every(angle=>angle>=20 && angle<=45));
  for(const [face,side] of [["U","F"],["R","R"]]){
    assert.equal(cube.sticker("UFR",face),cube.sticker("D"+side,side));
    assert.equal(cube.sticker("UFR",face),cube.sticker(side,side));
  }
  for(let t=32.25;t<=38.5;t+=.125)assert.deepEqual(story(t).camera,camera);
  assert.ok(story(39).camera[1]<0);
  for(let t=107;t<110;t+=.25)assert.equal(story(t).title,"黄色が横向きの角は２つ");
  assert.equal(story(119.5).title,"最後の半回転！");
});

test("name each hand before teaching its four moves on the real cross",()=>{
  for(const [start,tokens,name] of [[34.5,["U","R","U'","R'"],"右の４手"],[44,["U'","L'","U","L"],"左の４手"]]){
    assert.equal(story(start-.5).title,name);
    for(const [beat,token] of tokens.entries()){
      const frame=story(start+beat+.25);
      assert.ok(frame.teaching && frame.cue>.9);
      assert.equal(frame.hand.beat,beat);
      assert.equal(frame.token,token);
      assert.equal(frame.title,name);
    }
    const result=story(start+4);
    assert.equal(result.title,start===34.5?"":"一緒に入れよう");
    for(const face of "FRBL"){
      assert.equal(result.cube.sticker("D"+face,"D"),"W");
      assert.equal(result.cube.sticker("D"+face,face),result.cube.sticker(face,face));
    }
  }
  for(const [t,corner,edge] of [[33.5,"UFR","FR"],[39,"DFR","UB"],[42,"DLF","UF"],
    [48.5,"ULF","UF"],[50.5,"UFR","UR"],[53,"DFR","FR"]]){
    assert.equal(story(t).cube.locate("GOW"),corner);
    assert.equal(story(t).cube.locate("GO"),edge);
  }
  assert.deepEqual(story(42).attention.pairRings,["UF:F","DLF:F"]);
  for(const [t,n] of [[110,2],[114.5,1],[117,0]]){
    const {cube}=story(t);
    assert.equal(["DFR","DLF","DRB","DBL"].filter(p=>cube.sticker(p,"D")!=="Y").length,n);
  }
});

test("main PCM has a click at every landing and stays free of old turn cues",()=>{
  const pcm=storyMusic();
  // Measure the 780 Hz attack independently of the bass and drums.
  function click(at){
    let x=0,y=0;
    const n=Math.round(rate*.022);
    for(let i=0;i<n;i++){
      const angle=2*Math.PI*780*i/rate,v=pcm[Math.round(at*rate)+i];
      x+=v*Math.cos(angle);
      y+=v*Math.sin(angle);
    }
    return 2*Math.hypot(x,y)/n;
  }
  for(const {end} of storyTurns)assert.ok(click(end)>.14,"missing click at "+end);
  for(const at of [5,7,30,31,34,110,124.5])assert.ok(click(at)<.07,"stray click at "+at);
  assert.equal(pcm.length,129*rate);
  assert.ok(pcm.every(x=>Number.isFinite(x) && Math.abs(x)<1));
  assert.ok(pcm.slice(-rate).some(x=>x>.1));
});

test("main cut plays, seeks, finishes and restarts on each phone size",async()=>{
  await withBrowser(async({cdp,navigate,tap,evaluate,advance})=>{
    // Advance the output clock with the harness rather than the host sound card.
    await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:`
      Object.defineProperty(AudioContext.prototype,"currentTime",{get:()=>performance.now()/1000});
      AudioContext.prototype.getOutputTimestamp=()=>({
        contextTime:performance.now()/1000,performanceTime:performance.now()
      });
    `});
    for(const [width,height] of [[320,568],[375,620],[390,844]]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:true});
      await navigate("lab/reel/?t=8&width="+width,"canvas");
      await until(()=>evaluate('!!document.querySelector("#play").onclick'),"main player ready");
      assert.equal(await evaluate('document.querySelector("output").textContent'),"8.0 / 129秒");
      assert.ok(await evaluate(`(()=>{
        const slider=document.querySelector("input"),canvas=document.querySelector("canvas");
        const seek=t=>{
          slider.value=t;slider.dispatchEvent(new Event("input"));
          return canvas.toDataURL();
        };
        const pair=seek(42),left=seek(48.5),solved=seek(123.5),end=seek(127);
        return slider.max==="129" && new Set([pair,left,solved,end]).size===4 &&
          pair===seek(42) && end===seek(127) && document.body.scrollWidth<=innerWidth &&
          document.body.scrollHeight<=innerHeight;
      })()`));
      await tap("#mute");
      await tap("#play");
      await advance(4,1000);
      assert.equal(await evaluate('document.querySelector("output").textContent'),"129.0 / 129秒");
      await tap("#play");
      await advance(1,500);
      assert.equal(await evaluate('document.querySelector("output").textContent'),"0.5 / 129秒");
      await tap("#reset");
    }
  });
});

test("the daisy guide points from RB to UB and crosses only the occupied landing",()=>{
  for(const [t,blocked] of [[8.85,true],[10.25,false]]){
    const {cube,camera,fraction}=story(t);
    assert.equal(fraction,0);
    assert.equal(cube.sticker("RB","R"),"W");
    assert.equal(cube.sticker("UB","U")==="W",blocked);
    const [a,b]=camera.map(x=>x*Math.PI/180);
    const project=(x,y,z)=>[83.215*(x*Math.cos(a)-z*Math.sin(a)),
      83.215*((x*Math.sin(a)+z*Math.cos(a))*Math.sin(b)-y*Math.cos(b))];
    const tips=[],crosses=[];
    let origin;
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      translate(x,y){origin=[x,y]},
      ellipse(){tips.push(origin)},
      stroke(){if(this.strokeStyle==="#ce2133")crosses.push(origin)}
    },{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    assert.equal(tips.length,2);
    const ends=[project(1.49,0,-1),project(0,1.49,-1)];
    for(const [i,[x,y]] of tips.entries())assert.ok(Math.hypot(x-ends[i][0],y-ends[i][1])<.01);
    assert.deepEqual(crosses,blocked?[tips[1]]:[]);
  }
  for(const t of [9.5,10.8,11,11.45,13])assert.ok(!story(t).guide);
});

test("the numbered beat bounces once per turn and clears on both results",()=>{
  function numbers(t){
    const digits=[];
    let height;
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      translate(x,y){height=y},
      fillText(text){if(/^[1-4]$/.test(text))digits.push([Number(text),height,this.fillStyle,this.font])}
    },{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    return digits;
  }
  for(const start of [34.5,44]){
    assert.deepEqual(numbers(start-.5).map(([n])=>n),[1,2,3,4]);
    for(let i=0;i<4;i++){
      const at=start+i,peak=numbers(at+.625);
      assert.equal(peak.length,4);
      assert.equal(story(at+.25).fraction,0);
      assert.equal(story(at+.625).fraction,.5);
      assert.equal(numbers(at+.25)[i][1],778);
      assert.equal(peak[i][1],759);
      assert.equal(numbers(at+.25)[i][3],"900 40px sans-serif");
      assert.equal(peak[i][3],"900 64px sans-serif");
      assert.ok(peak[i][1]<numbers(at+.5)[i][1]);
      assert.ok(peak[i][1]<numbers(at+.9)[i][1]);
      assert.ok(peak.every(([n,y])=>n===i+1 || y>peak[i][1]));
    }
    assert.deepEqual(numbers(start+4),[]);
  }
});

test("main hand demonstrations mark only the chosen corner sticker when visible",()=>{
  for(let frame=32*30;frame<54*30;frame++){
    const t=frame/30;
    const pair=t>=41 && t<43.25;
    assert.deepEqual(story(t).ring,!pair && t<53.75?{piece:"GOW",color:t<41?"W":"O"}:undefined);
    const rings=[];
    let sticker;
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      roundRect(x,y,w){if(w===.91 && this.fillStyle.startsWith("#"))sticker=this.fillStyle},
      arc(x,y,r){if(r===.34)rings.push(sticker)}
    },{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    if(pair){
      assert.equal(story(t).title,"この２つをペアに！");
      assert.deepEqual(rings,["#ff8318","#ff8318"],"pair at "+t);
      continue;
    }
    assert.ok(rings.length<=1,"extra ring at "+t);
    const expected=t<41?"#fffdf7":"#ff8318";
    if(rings.length)assert.equal(rings[0],expected,"wrong sticker at "+t);
    // The first U turn hides the white sticker on the left until U' returns it.
    if(t>=35.5 && t<36.5 || t>=53.75)assert.deepEqual(rings,[],"hidden at "+t);
    if([33,34,37.5,39.5,43.25,44,46,48,50,53].includes(t))assert.deepEqual(rings,[expected],"visible at "+t);
  }
});

test("distinguish the yellow cross shape from the side alignment",()=>{
  for(const t of [76.5,77,78.9]){
    const {cube,title,clearAge}=story(t);
    assert.equal(title,"十字の形ができた！");
    assert.equal(clearAge,undefined);
    for(const face of "FRBL")assert.equal(cube.sticker("U"+face,"U"),"Y");
    assert.ok([..."FRBL"].some(face=>cube.sticker("U"+face,face)!==cube.sticker(face,face)));
  }
  assert.equal(story(79).title,"次は横の色を合わせよう");
  for(const face of "FRBL"){
    const {cube}=story(90);
    assert.equal(cube.sticker("U"+face,face),cube.sticker(face,face));
  }
});

test("preview the yellow cross, align the gap, then lift the marked edge",()=>{
  for(const [t,title,badge] of [
    [50.5,"ここがスロット","右の４手"],[52,"右の４手","右の４手"],
    [68,"次は黄色十字"],[69,"次は黄色十字"],[70,"この黄色を中段へ","右の４手"],
    [72,"上の段を回して"],[73.25,"上の段を回して"],[74.25,"空けてから上へ"],
    [74.5,"空けてから上へ","左の４手"],[76,"空けてから上へ","左の４手"],
    [76.5,"十字の形ができた！"]
  ]){
    const labels=new Set();
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      fillText(text){labels.add(text)}
    },{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    assert.ok(labels.has(title),"heading at "+t);
    assert.deepEqual([...labels].filter(x=>/^[左右]の４手$/.test(x)),badge?[badge]:[],"badge at "+t);
    if(t>=68 && t<76.5)assert.equal(story(t).target,"BY");
  }
  assert.equal(story(72).inSlot,true);
  assert.equal(story(73.25).token,"U2");
  assert.equal(story(73.5).title,story(9.5).title);
  const gap=story(73.5).cube;
  assert.equal(gap.locate("BY"),"LF");
  assert.notEqual(gap.sticker("UL","U"),"Y");
  assert.equal(story(76.5).cube.locate("BY"),"UB");
});

test("let viewers find the marked corner before naming the move and shorten the yellow pause",()=>{
  assert.notEqual(story(32.1).title,"緑とオレンジの角を下へ");
  for(let i=0;i<6;i++){
    const frame=story(32.25+i/4);
    assert.equal(frame.title,"緑とオレンジの角を下へ");
    assert.deepEqual(frame.ring,{piece:"GOW",color:"W"});
    assert.equal(frame.emphasis,1);
    assert.equal(frame.cube.sticker("UFR","F"),"W");
    assert.equal(frame.fraction,0);
  }
  assert.equal(story(33.75).title,"右の４手");
  assert.deepEqual(story(33.75).ring,{piece:"GOW",color:"W"});
  assert.equal(story(69).transition,undefined);
  assert.equal(story(69.5).hand.beat,0);
  assert.ok(story(69.75).fraction>0);
});

test("main badges count remaining complete sets, even after a backward seek",()=>{
  const badge=t=>{
    const labels=[];
    const ctx=new Proxy({
      createLinearGradient(){return this},createRadialGradient(){return this},
      fillText(text){if(text.startsWith("×"))labels.push(text)}
    },{get:(o,k)=>o[k]??(()=>{})});
    drawStory({width:540,height:960,getContext:()=>ctx},t);
    return labels;
  };
  for(const [start,end,total] of [[54.35,57.15,2],[62.25,64.5,3],[86,88,2],
    [97,101.21,5],[110.5,114.5,4],[115,117,2]]){
    for(let i=total*4-1;i>=0;i--){
      const t=start+(i+.5)*(end-start)/(total*4);
      assert.deepEqual(badge(t),["×"+(total-Math.floor(i/4))],"at "+t);
    }
  }
  for(const t of [51,67,71,88.75,101.95,114.75,117])assert.deepEqual(badge(t),[]);
});

test("every main audio cue lands on its visual turn, including holds and regrips",async()=>{
  const {observation}=await import("../src/trainer/fixtures.js");
  assert.deepEqual(storyTurns.map(s=>s.token),observation(4).moves);
  for(const {end,token,hand} of storyTurns){
    const before=story(end-.0001),after=story(end+.0001);
    assert.equal(before.token,token,"at "+end);
    assert.equal(before.hand?.beat,hand?.beat);
    assert.ok(before.fraction>.99);
    assert.deepEqual(after.cube.snapshot(),turn(before.cube.snapshot(),token));
  }
  assert.deepEqual(storyGoals,[11,26.5,53,60,67,76.5,90,102.5,121]);
  for(const t of storyGoals)assert.notEqual(story(t-.01).title,story(t).title);
});

test("main playback follows audible time across pauses, resume and seeking",async()=>{
  await withBrowser(async({cdp,navigate,tap,evaluate,advance})=>{
    await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:`
      window.rendered=10;window.audible=9.9;
      Object.defineProperty(AudioContext.prototype,"currentTime",{get:()=>rendered});
      AudioContext.prototype.getOutputTimestamp=()=>({contextTime:audible,performanceTime:performance.now()});
    `});
    await navigate("lab/reel/?t=101.5","canvas");
    await until(()=>evaluate('!!document.querySelector("#play").onclick'),"main player ready");
    const position=()=>evaluate('Number(document.querySelector("input").value)');
    await tap("#play");
    await evaluate("rendered=11.1;audible=11");
    await advance(1,1300);
    assert.equal(await position(),102.5);
    await tap("#play");
    await evaluate("rendered=15;audible=14.9");
    await advance(1,4000);
    assert.equal(await position(),102.5);
    await tap("#play");
    await evaluate("rendered=15.6;audible=15.5");
    await advance(1,800);
    assert.equal(await position(),103);
    await evaluate('const slider=document.querySelector("input");slider.value=36;slider.dispatchEvent(new Event("input"))');
    await tap("#play");
    await evaluate("rendered=16.95;audible=16.85");
    await advance(1,1500);
    assert.equal(await position(),37.25);
  });
});

test("the side reveal keeps one caption and the recap invites a first solve",()=>{
  assert.equal(story(91.5).title,"横もそろった！");
  assert.equal(story(126).title,"お花を作ってみよう");
  assert.equal(petals(story(126).cube.snapshot()).length,4);
});

test("main finish uses upright titles, rounded stickers and a shadow without restyling the original",()=>{
  function finish(paint,t){
    const data={rounded:0,gloss:0,shadow:0,skew:0};
    const ctx=new Proxy({
      createLinearGradient(a,b,c,d){
        if(a===-.3 && b===-.46 && c===.22 && d===.46)data.gloss++;
        return this;
      },
      createRadialGradient(x,y,r,u,v,end){if(end===135)data.shadow++;return this},
      transform(a,b,c,d){if(a===1 && b===0 && c===-.11 && d===1)data.skew++},
      roundRect(x,y,w,h,r){if(w===.91 && h===.91 && r===.123)data.rounded++}
    },{get:(o,k)=>o[k]??(()=>{})});
    paint({width:540,height:960,getContext:()=>ctx},t);
    return data;
  }
  for(const t of [8.85,31.65,62.3,98.66,122,128]){
    const result=finish(drawStory,t);
    assert.ok(result.rounded>=18 && result.gloss>0,"sticker finish at "+t);
    assert.equal(result.shadow,1);
    assert.equal(result.skew,0);
  }
  const old=finish(paintReel,28);
  assert.ok(old.skew>0);
  assert.equal(old.rounded+old.gloss+old.shadow,0);
});
