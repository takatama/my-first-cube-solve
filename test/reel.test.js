import {solution} from "../src/reel/solution.js";
import {cross} from "../src/reel/score.js";
import {drawStory} from "../src/reel/render.js";
import test from "node:test";
import assert from "node:assert/strict";
import {stickerGeometry,faceNormals} from "../src/engine/cube.js";
import {turn,petals,moved} from "./harness/rules.js";
import {story,storyDuration,storyGoals,storyTurns} from "../src/reel/story.js";
import {withBrowser,until} from "./harness/browser.js";
import {storyMusic,rate} from "../src/reel/music.js";

const phones=[[320,568],[375,620],[390,844]];

// Record only the drawing operations relevant to each assertion.
function recordingCanvas(methods){
  const noop=()=>{};
  const context=new Proxy({
    createLinearGradient(){return this},
    createRadialGradient(){return this},
    ...methods
  },{get:(obj,key)=>obj[key]??noop});
  return {width:540,height:960,getContext:()=>context};
}

test("main reel frames keep the cube centered, at one scale and clear of text",()=>{
  // Measure the projected cubie faces, independently of camera keyframes.
  // An orthographic projection preserves the longest axis of a unit disk.
  const stack=[];
  let x,y,faces,time;
  const canvas=recordingCanvas({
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
      assert.ok(y+ty+halfHeight<=695,"caption collision at "+time);
    }
  });
  for(let i=0;i<=storyDuration*30;i++){
    time=i/30;
    x=y=faces=0;
    drawStory(canvas,time);
    assert.ok(faces>=9,"missing cube at "+time);
  }
});

test("main camera and grip never combine to swing the cube back during a vertical-axis regrip",()=>{
  // Measure the apparent angle, including both the camera and the turning
  // cube. The camera alone can move smoothly while the picture reverses.
  let grip,checked=0;
  for(let i=0;i<=storyDuration*120;i++){
    const t=i/120,state=story(t);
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

test("main yellow sticker ring stays horizontally anchored through the spare-slot regrip",()=>{
  let anchor;
  for(let i=0;i<=60;i++){
    const t=74.5+i/120,ring=[];
    let center;
    const canvas=recordingCanvas({
      transform(a,b,c,d,x){center=x},
      arc(x,y,r){if(r<1)ring.push(center)}
    });
    drawStory(canvas,t);
    assert.equal(ring.length,1);
    anchor??=ring[0];
    assert.ok(Math.abs(ring[0]-anchor)<.01,"ring drift at "+t+"s: "+(ring[0]-anchor));
  }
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
  assert.deepEqual(board(25),cross.snapshot());
  assert.ok(story(27).camera[1]<-35);
  const moves=[];
  const pauses=[[21.25,25],[40,41],[51.5,52.5],[57.25,59.5],[65.75,70.25]];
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

  const expected=solution;
  assert.deepEqual(moves,expected);
  for(const [t,count] of [[11,1],[27,2],[70.5,3],[78,4],[90,5],[103,6],[121,7],[125,7]])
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
  const views=[103,104.475,105.85,107];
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
    assert.equal(s.title,"３か所に角と辺を入れる");
    assert.deepEqual(s.cube.snapshot(),before);
    if(s.slot?.preview>0 && seen.at(-1)!==s.slot.edge)seen.push(s.slot.edge);
  }
  assert.deepEqual(seen,["FR","RB","BL"]);
  for(const [i,t] of [28.75,29.65,30.55].entries()){
    const s=story(t),done=story([52.5,59.5,70.25][i]);
    const colors=(cube,edge)=>[...edge].map(face=>cube.center(face)).sort();
    assert.deepEqual(colors(s.cube,s.slot.edge),colors(done.cube,done.slot.edge));
    assert.equal(s.camera[0]%360,45+90*i);
    assert.equal(s.slot.preview,1);
    let outlines=0;
    const canvas=recordingCanvas({
      setLineDash(pattern){if(pattern.length)outlines++}});
    drawStory(canvas,t);
    assert.equal(outlines,1);
  }
  assert.deepEqual(story(31.5).camera,[36,30]);
  assert.equal(story(31.5).fraction,0);
});

test("main headings use the seven chapters and introduce the slot at the marked destination",()=>{
  const names=["デイジー","白十字","３つのペア","黄色十字","横の色","角を入れる","角の向き"];
  for(const [index,t] of [3,12.6,28.5,71.25,79.5,93,107].entries()){
    const words=[];
    const canvas=recordingCanvas({
      fillText(text){words.push(text)}});
    drawStory(canvas,t);
    assert.equal(words[0],"STEP "+(index+1)+"　"+names[index]);
    if(index)assert.equal(story(t-.01).step,index);
  }
  assert.equal(story(48).title,"ペアができた！");
  for(let t=50.25;t<51.5;t+=.125){
    const s=story(t);
    assert.equal(s.title,"白を手前に、右へ");
    assert.ok(s.attention && s.hand && !s.attention.pairRings && s.emphasis>0);
  }
  assert.equal(story(53).title,"１つ完成！");
  assert.equal(story(54).title,"次はオレンジと青");
  const {cube,title}=story(103);
  assert.equal(title,"白い面が完成！");
  assert.equal(story(103).whiteFaceFocus,1);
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
  for(let t=107;t<110;t+=.25)assert.equal(story(t).title,"その面を下に");
  assert.equal(story(119.5).title,"下段を元に戻す");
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
    assert.equal(result.title,start===34.5?"白が下を向いた！":"ペアができた！");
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
  for(const [t,n] of [[110,2],[114.5,1],[118,0]]){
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
  assert.ok(pcm.subarray(-rate).some(x=>x>.1));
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
    for(const [width,height] of phones){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:true});
      await navigate("ja/?trial=classic&t=8&width="+width,"canvas");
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
    const canvas=recordingCanvas({
      translate(x,y){origin=[x,y]},
      ellipse(){tips.push(origin)},
      stroke(){if(this.strokeStyle==="#ce2133")crosses.push(origin)}
    });
    drawStory(canvas,t);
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
    const canvas=recordingCanvas({
      translate(x,y){height=y},
      fillText(text){if(/^[1-4]$/.test(text))digits.push([Number(text),height,this.fillStyle,this.font])}
    });
    drawStory(canvas,t);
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

test("the right hand marks one white sticker and both orange stickers stay marked through the first slot",()=>{
  for(let frame=32*30;frame<54*30;frame++){
    const t=frame/30;
    const pair=t>=41 && t<53.25;
    const pieces=pair?["GOW","GO"]:["GOW"];
    assert.deepEqual(story(t).ring,t<53.25?{pieces,color:t<41?"W":"O"}:undefined);
    const rings=[];
    let sticker;
    const canvas=recordingCanvas({
      roundRect(x,y,w){if(w===.91 && this.fillStyle.startsWith("#"))sticker=this.fillStyle},
      arc(x,y,r){if(r===.34)rings.push(sticker)}
    });
    drawStory(canvas,t);
    if(pair){
      if(t<43.25)assert.equal(story(t).title,"横の色をそろえる");
      // U' takes the edge behind the right face. U brings it back.
      assert.ok(rings.length>=1 && rings.length<=2,"visible pair at "+t);
      assert.ok(rings.every(color=>color==="#ff8318"),"orange only at "+t);
      if(t<=44.25 || t>=47)assert.equal(rings.length,2,"both stickers at "+t);
      if(t>=45 && t<=46.25)assert.equal(rings.length,1,"hidden edge at "+t);
      continue;
    }
    assert.ok(rings.length<=1,"extra ring at "+t);
    const expected="#fffdf7";
    if(rings.length)assert.equal(rings[0],expected,"wrong sticker at "+t);
    // The first U turn hides the white sticker on the left until U' returns it.
    if(t>=35.5 && t<36.5 || t>=53.25)assert.deepEqual(rings,[],"hidden at "+t);
    if([33,34,37.5,39.5].includes(t))assert.deepEqual(rings,[expected],"visible at "+t);
  }
});

test("distinguish the yellow cross shape from the side alignment",()=>{
  for(const t of [77.5,78,79.4]){
    const {cube,title,clearAge}=story(t);
    assert.equal(title,"十字の形ができた！");
    assert.equal(clearAge,undefined);
    for(const face of "FRBL")assert.equal(cube.sticker("U"+face,"U"),"Y");
    assert.ok([..."FRBL"].some(face=>cube.sticker("U"+face,face)!==cube.sticker(face,face)));
  }
  assert.equal(story(79.5).title,"横の色、何枚合う？");
  for(const face of "FRBL"){
    const {cube}=story(90);
    assert.equal(cube.sticker("U"+face,face),cube.sticker(face,face));
  }
});

test("preview the yellow cross, align the gap, then lift the marked edge",()=>{
  for(const [t,title,badge] of [
    [50.5,"白を手前に、右へ","右の４手"],[52,"右の４手","右の４手"],
    [71.25,"次は黄色十字"],[72,"次は黄色十字"],[73,"この黄色を中段へ","右の４手"],
    [74,"中段の黄色を手前に"],[75.25,"中段の黄色を手前に"],[76,"空けてから上へ"],
    [76.5,"空けてから上へ","左の４手"],[77,"空けてから上へ","左の４手"],
    [77.5,"十字の形ができた！"]
  ]){
    const labels=new Set();
    const canvas=recordingCanvas({
      fillText(text){labels.add(text)}
    });
    drawStory(canvas,t);
    assert.ok(labels.has(title),"heading at "+t);
    assert.deepEqual([...labels].filter(x=>/^[左右]の４手$/.test(x)),badge?[badge]:[],"badge at "+t);
    if(t>=71.25 && t<77.5)assert.equal(story(t).target,"BY");
  }
  assert.equal(story(74).inSlot,true);
  assert.equal(story(75.25).token,"U2");
  assert.equal(story(75.5).title,story(9.5).title);
  const gap=story(75.5).cube;
  assert.equal(gap.locate("BY"),"LF");
  assert.notEqual(gap.sticker("UL","U"),"Y");
  assert.equal(story(77.5).cube.locate("BY"),"UB");
});

test("let viewers find the marked corner before naming the move and shorten the yellow pause",()=>{
  assert.notEqual(story(32.1).title,"白い角を入れ先の上へ");
  for(let i=0;i<6;i++){
    const frame=story(32.25+i/4);
    assert.equal(frame.title,"白い角を入れ先の上へ");
    assert.deepEqual(frame.ring,{pieces:["GOW"],color:"W"});
    assert.equal(frame.emphasis,1);
    assert.equal(frame.cube.sticker("UFR","F"),"W");
    assert.equal(frame.fraction,0);
  }
  assert.equal(story(33.75).title,"右の４手");
  assert.deepEqual(story(33.75).ring,{pieces:["GOW"],color:"W"});
  assert.equal(story(72.25).transition,undefined);
  assert.equal(story(72.75).hand.beat,0);
  assert.ok(story(72.9).fraction>0);
});

test("main badges count remaining complete sets, even after a backward seek",()=>{
  const badge=t=>{
    const labels=[];
    const canvas=recordingCanvas({
      fillText(text){if(text.startsWith("×"))labels.push(text)}
    });
    drawStory(canvas,t);
    return labels;
  };
  for(const [start,end,total] of [[55.25,57.25,2],[62.75,65.75,3],[86,88,2],
    [96,101,5],[110.5,114.5,4],[116,118,2]]){
    for(let i=total*4-1;i>=0;i--){
      const t=start+(i+.5)*(end-start)/(total*4);
      assert.deepEqual(badge(t),["×"+(total-Math.floor(i/4))],"at "+t);
    }
  }
  for(const t of [51,67,71,88.75,101.95,114.75,118])assert.deepEqual(badge(t),[]);
});

test("every main audio cue lands on its visual turn, including holds and regrips",async()=>{

  assert.deepEqual(storyTurns.map(s=>s.token),solution);
  for(const {end,token,hand} of storyTurns){
    const before=story(end-.0001),after=story(end+.0001);
    assert.equal(before.token,token,"at "+end);
    assert.equal(before.hand?.beat,hand?.beat);
    assert.ok(before.fraction>.99);
    assert.deepEqual(after.cube.snapshot(),turn(before.cube.snapshot(),token));
  }
  assert.deepEqual(storyGoals,[11,26.5,52.5,59.5,70.25,77.5,90,103,121]);
  for(const t of storyGoals)assert.notEqual(story(t-.01).title,story(t).title);
});

test("main playback follows audible time across pauses, resume and seeking",async()=>{
  await withBrowser(async({cdp,navigate,tap,evaluate,advance})=>{
    await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:`
      window.rendered=10;window.audible=9.9;
      Object.defineProperty(AudioContext.prototype,"currentTime",{get:()=>rendered});
      AudioContext.prototype.getOutputTimestamp=()=>({contextTime:audible,performanceTime:performance.now()});
    `});
    await navigate("ja/?t=101.5","canvas");
    assert.equal(await evaluate('document.querySelector("input").max'),"301");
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

test("main finish uses upright titles, rounded stickers and a shadow",()=>{
  function finish(paint,t){
    const data={rounded:0,gloss:0,shadow:0,skew:0};
    const canvas=recordingCanvas({
      createLinearGradient(a,b,c,d){
        if(a===-.3 && b===-.46 && c===.22 && d===.46)data.gloss++;
        return this;
      },
      createRadialGradient(x,y,r,u,v,end){if(end===135)data.shadow++;return this},
      transform(a,b,c,d){if(a===1 && b===0 && c===-.11 && d===1)data.skew++},
      roundRect(x,y,w,h,r){if(w===.91 && h===.91 && r===.123)data.rounded++}
    });
    paint(canvas,t);
    return data;
  }
  for(const t of [8.85,31.65,62.3,98.66,122,128]){
    const result=finish(drawStory,t);
    assert.ok(result.rounded>=18 && result.gloss>0,"sticker finish at "+t);
    assert.equal(result.shadow,1);
    assert.equal(result.skew,0);
  }
});

test("all 54 stickers match their face centers before the recap",()=>{
  const board=story(121).cube.snapshot();
  assert.equal(Object.keys(board).length,6);
  for(const [face,stickers] of Object.entries(board)){
    assert.equal(Object.keys(stickers).length,9);
    for(const color of Object.values(stickers))assert.equal(color,stickers[face]);
  }
});

test("language entry preserves the requested time through the English notice",async()=>{
  await withBrowser(async({navigate,evaluate,cdp})=>{
    for(const [language,route] of [["en-US","en"],["ja-JP","ja"]]){
      await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:
        `Object.defineProperty(navigator,"language",{configurable:true,value:"${language}"})`});
      await navigate("?t=34",route==="en"?"main a":"canvas");
      assert.equal(await evaluate("location.pathname+location.search"),"/"+route+"/?t=34");
      if(route==="en")assert.equal(await evaluate('new URL(document.querySelector("a").href).search'),"?t=34");
      else await until(()=>evaluate('document.querySelector("input").value==="34"'),"Japanese seek");
    }
  });
});

test("the daisy ring follows each white edge through its landing and the blocked lift",()=>{
  assert.equal(story(1.8).cube.center("U"),"Y");
  assert.equal(story(1.8).ring,undefined);
  for(const [start,end,piece,landing,destination] of [
    [2,3.6,"BW",3.25,"UL"],[3.6,6.5,"GW",6.25,"UF"],
    [6.5,7.7,"RW",7.5,"UB"],[7.7,11,"OW",11,"UB"]
  ]){
    for(let frame=Math.round(start*30);frame<Math.round(end*30);frame++){
      const t=frame/30,s=story(t);
      assert.deepEqual(s.ring,{pieces:[piece],color:"W"});
      const colors=[];
      let sticker;
      drawStory(recordingCanvas({
        roundRect(x,y,w){if(w===.91 && this.fillStyle.startsWith("#"))sticker=this.fillStyle},
        arc(x,y,r){if(r===.34)colors.push(sticker)}
      }),t);
      assert.deepEqual(colors,["#fffdf7"],"one visible white target at "+t);
    }
    const {cube}=story(landing);
    assert.equal(cube.locate(piece),destination);
    assert.equal(cube.sticker(destination,"U"),"W");
  }
  assert.equal(story(11).ring,undefined);
});

// Compare each triangle on screen to the motion predicted by independent face cycles.
function checkTriangles(t){
  const {token,camera,fraction,cue}=story(t);
  assert.ok(cue>0);
  const triangles=[];
  let basis,angle;
  drawStory(recordingCanvas({
    transform(...matrix){basis=matrix},
    rotate(a){angle=a},
    moveTo(x,y){
      if(x!==0 || y!==.24)return;
      const [a,b,c,d,sx,sy]=basis;
      const u=-Math.sin(angle),v=Math.cos(angle);
      triangles.push({sx,sy,dx:a*u+c*v,dy:b*u+d*v});
    },
    fillText(text){assert.ok(!["上段","下段"].includes(text))}
  }),t);
  const [yaw,pitch]=camera.map(a=>a*Math.PI/180);
  function project([x,y,z]){
    const depth=x*Math.sin(yaw)+z*Math.cos(yaw);
    return [(x*Math.cos(yaw)-z*Math.sin(yaw))*83.215,
      (depth*Math.sin(pitch)-y*Math.cos(pitch))*83.215,
      depth*Math.cos(pitch)+y*Math.sin(pitch)];
  }
  const belt=stickerGeometry.filter(({position,face})=>position.includes(token[0]) && face!==token[0]);
  assert.equal(belt.length,12);
  const radians=fraction*Math.PI/2;
  for(const {position,face,normal} of belt){
    const cycle=moved(position,token);
    function current(f){
      return faceNormals[f].map((v,k)=>f===token[0]?v:
        v*Math.cos(radians)+faceNormals[cycle(f)][k]*Math.sin(radians));
    }
    if(project(current(face))[2]<=.0001)continue;
    const [x,y]=project(normal.map((_,k)=>[...position].reduce((sum,f)=>sum+current(f)[k],current(face)[k]/2)));
    const i=triangles.findIndex(({sx,sy})=>Math.hypot(x-sx,y-sy)<.001);
    const label=token+" "+position+":"+face+" at "+t;
    assert.notEqual(i,-1,label);
    const [{dx,dy}]=triangles.splice(i,1);
    const [tx,ty]=project(current(cycle(face)));
    assert.ok(tx*dx+ty*dy>0 && Math.abs(tx*dy-ty*dx)<.001,label);
  }
  assert.deepEqual(triangles,[],"no marks on the turning face or outside the visible belt");
}

test("both teaching sets mark the visible belt throughout each turn",()=>{
  for(const start of [34.5,44])for(let frame=1;frame<120;frame++){
    if(frame%30)checkTriangles(start+frame/30);
  }
});

test("single layer directions follow the visible belt between four-move groups",()=>{
  const seen=[];
  for(const {end,token,hand} of storyTurns){
    const s=story(end-.01);
    if(end<62.25 || hand || !/^[UD]'?$/.test(token)){
      if(end>=51.5)assert.ok(!s.cue);
      continue;
    }
    for(let frame=1;frame<15;frame++)checkTriangles(end-frame/30);
    seen.push(token);
  }
  assert.deepEqual(seen,["U'","U","U","U'","D","D'","D'","D'"]);
  assert.equal(story(111).title,"右手前の角を直そう");
  assert.equal(story(114).title,"４手は最後まで");
  assert.equal(story(115.1).title,"次は下段だけ");
  assert.equal(story(118).title,"黄色がそろった！");
});

test("each learned four-move set takes one second and uses a common motion curve",()=>{
  const learned=storyTurns.filter(turn=>turn.end>51.5 && turn.hand);
  assert.ok(learned.length>80);
  for(const {end,token,hand} of learned){
    for(const progress of [.05,.5,.95]){
      const s=story(end-(1-progress)*.25);
      assert.equal(s.token,token);
      assert.equal(s.hand.beat,hand.beat);
      assert.ok(Math.abs(s.beatProgress-progress)<1e-9);
      assert.ok(Math.abs(s.fraction-story(84.5+progress*.25).fraction)<1e-9);
    }
  }
});

test("the next slot is framed on a still board before the setup turn",()=>{
  for(const [start,colors,title] of [[54,"OB","次はオレンジと青"],[61,"BR","最後は青と赤"]]){
    const before=story(start).cube.snapshot();
    for(let i=0;i<150;i++){
      const s=story(start+i/120);
      assert.equal(s.title,title);
      assert.equal(s.slot.edge,"FR");
      assert.equal(s.cube.center("F")+s.cube.center("R"),colors);
      assert.deepEqual(s.cube.snapshot(),before);
      assert.ok(!s.token && !s.hand);
      if(i>=42 && i<=108)assert.equal(s.slot.preview,1);
    }
    assert.ok(story(start+1.25).token);
  }
});

test("continuous pans do not brake and restart at a keyframe or regrip",()=>{
  // Unwrap the angle seen by the viewer, including whole-cube y rotations.
  const fps=120, yaw=[0],pitch=[0];
  let last=story(0);
  for(let i=1;i<storyDuration*fps;i++){
    const s=story(i/fps);
    const delta=(s.camera[0]-last.camera[0]+900)%360-180;
    const grip=last.token==="y"?90:last.token==="y'"?-90:0;
    const progress=(s.token===last.token?s.fraction:1)-last.fraction;
    yaw.push(yaw.at(-1)+delta+grip*progress);
    pitch.push(s.camera[1]);
    last=s;
  }
  // Do not backtrack on the way into the first pair or either slot preview.
  for(const [start,end] of [[40,41],[53.5,54.35],[60.5,61.35]]){
    for(let i=start*fps+1;i<=end*fps;i++)
      assert.ok(yaw[i]>yaw[i-1],"interrupted pan at "+i/fps);
  }
  // A real hold, or a change of direction, separates two distinct moves.
  // Flag a near-stop between two substantial same-direction sweeps.
  for(const [name,angles] of Object.entries({yaw,pitch})){
    for(let i=24;i<angles.length-24;i++){
      const before=angles[i-2]-angles[i-24],after=angles[i+24]-angles[i+2];
      if(before*after<=0 || Math.min(Math.abs(before),Math.abs(after))<.1)continue;
      const middle=angles[i+2]-angles[i-2];
      assert.ok(Math.abs(middle)/4>=.3*Math.min(Math.abs(before),Math.abs(after))/22,
        name+" stalled near "+(i/fps).toFixed(3)+"s");
    }
  }
});

test("complete the set before switching layers and show the target underneath",()=>{
  for(const [start,end,piece] of [[96,101,"GOY"],[110.5,114.5,"BRY"],[116,118,"BOY"]]){
    for(let frame=0;frame<(end-start)*30;frame++){
      const s=story(start+frame/30);
      assert.deepEqual(s.ring,{pieces:[piece],color:"Y"});
      assert.ok(s.camera[1]<0);
      assert.notEqual(s.title,"次は下段だけ");
    }
    const landing=story(end);
    assert.equal(landing.cube.piece("DFR"),piece);
    assert.equal(landing.cube.sticker("DFR","D"),"Y");
    assert.equal(landing.hand,null);
    assert.ok(landing.camera[1]<0);
    for(let t=start;t<end;t++){
      const c=story(t).cube;
      assert.ok(c.piece("DFR")!==piece || c.sticker("DFR","D")!=="Y");
    }
  }
  for(const [start,end] of [[101,101.5],[114.5,115.5]]){
    for(let i=0;i<(end-start)*120;i++){
      const s=story(start+i/120);
      assert.equal(s.token,null);
      assert.equal(s.cube.key,story(start).cube.key);
      assert.deepEqual(s.camera,story(start).camera);
    }
    assert.equal(story(end).token,"D'");
  }
});

test("supporting lines never compete with beat numbers, badges or celebrations",()=>{
  for(let frame=0;frame<129*30;frame++){
    const t=frame/30,s=story(t);
    if(!s.hint)continue;
    assert.ok(!(s.hand && t>=50) && !s.teaching && !s.countIn && !(s.clearAge<1.6),"overlap at "+t);
    assert.ok(s.hint.length<=17);
  }
});

test("ending trials keep a common board and show four beat dots only on D",()=>{
  for(const trial of ["A","B","C","D"]){
    for(let beat=0;beat<4;beat++){
      const words=[],dots=[];
      const canvas=recordingCanvas({
        fillText(word){words.push(word)},
        arc(x,y,r){if(r===10 && y===819)dots.push(x)},
      });
      drawStory(canvas,110.55+beat/4,trial);
      assert.equal(words.includes("見本"),trial==="A");
      assert.equal(words.includes("×4"),trial==="A");
      assert.equal(words.includes("黄色を下へ"),trial!=="A");
      assert.equal(dots.length,trial==="D"?4:0);
    }
  }
});

test("narrated trials load one local clip and mix into the seekable track",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap})=>{
    await cdp.send("Page.addScriptToEvaluateOnNewDocument",{source:`
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(when,offset){
        window.sample={offset,pcm:this.buffer.getChannelData(0).slice(108*44100,108*44100+512)};
        return start.call(this,when,offset);
      };
    `});
    const tracks=[];
    for(const trial of ["B","C","D","E","F","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z","AA","AB","AC","AD"]){
      await navigate("ja/?t=106&trial="+trial,"canvas");
      await until(()=>evaluate('!!document.querySelector("canvas").onclick'),"voice ready");
      await tap("#play");
      const info=await evaluate(`({
        offset:sample.offset,pcm:Array.from(sample.pcm),
        clips:performance.getEntriesByType("resource").filter(r=>r.name.endsWith(".wav")).length
      })`);
      assert.equal(info.offset,106);
      assert.equal(await evaluate('document.querySelector("input").max'),({E:"150",F:"147",H:"166",I:"177",J:"175",K:"189",L:"190",M:"203",N:"208",O:"210.5",P:"210.5",Q:"214.5",R:"214.5",S:"216.5",T:"226.5",U:"226.5",V:"241",W:"241",X:"241",Y:"250",Z:"252",AA:"263",AB:"263",AC:"263",AD:"277"})[trial]??"129");
      assert.equal(info.clips,trial==="AD"?10:["AA","AB","AC"].includes(trial)?9:trial==="Z"?8:trial==="Y"?7:trial==="X"?6:trial==="B"?0:trial==="W"?5:trial==="V"?4:["T","U"].includes(trial)?3:["Q","R","S"].includes(trial)?2:1);
      tracks.push(info.pcm);
    }
    assert.notDeepEqual(tracks[0],tracks[1]);
    assert.deepEqual(tracks[1],tracks[2]);
    assert.notDeepEqual(tracks[2],tracks[3]);
    assert.deepEqual(tracks[3],tracks[4]);
  });
});

test("spoken cut reserves half a second after each line and preserves all landings",async()=>{
  const {spokenEnding:cut,narrationTiming,endingTiming}=await import("../src/reel/narration.js");
  const {endingVoice}=await import("../src/locales/ja.js");
  assert.equal(cut.duration,150);
  for(const {time,from,to,hold,extra} of cut.cues){
    assert.ok(hold+extra-time>=to-from+.499);
    assert.equal(extra%.5,0);
  }
  const longer=endingVoice.map(([a,b,title],i)=>[a,b+(i===1?1:0),title]);
  const other=narrationTiming(longer);
  assert.equal(other.duration,cut.duration+1);
  for(const timing of [cut,other,endingTiming("F")]){
    for(const {end,token,hand} of storyTurns){
      const t=timing.landing(end);
      const before=story(timing.frame(t-.001).t);
      assert.equal(before.token,token);
      assert.deepEqual(story(timing.frame(t+.001).t).cube.snapshot(),turn(before.cube.snapshot(),token));
      if(hand && end>106)assert.ok(Math.abs(timing.frame(t-.25).t-(end-.25))<1e-6);
    }
    assert.equal(timing.frame(timing.duration).t,storyDuration);
  }
});

test("F reassures during motion and confirms only after the yellow corner lands",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const cut=endingTiming("F");
  const line=cut.cues.find(c=>c.title==="崩れても大丈夫");
  assert.equal(cut.duration,147);
  assert.equal(line.extra,0);
  const end=cut.landing(114.5);
  const start=cut.landing(110.75)-.25; // First quarter-turn starts after the narration hold.
  assert.equal(end-start,4);
  assert.ok(line.time+line.to-line.from<=end-1);
  for(let time=line.time;time<line.time+line.to-line.from;time+=1/30){
    const frame=cut.frame(time);
    assert.equal(frame.title,line.title);
    assert.ok(!frame.holding && story(frame.t).hand);
  }
  assert.equal(cut.frame(end-.25).title,undefined);
  assert.equal(cut.frame(end).title,"下を向いた！");
  assert.equal(story(cut.frame(end).t).cube.sticker("DFR","D"),"Y");
});

test("G keeps F's clock and lets the sticker carry the second repetition",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("G"),endingTiming("F"));
  for(const [time,...expected] of [
    [108,"最後の角"],[113],[115,"黄色を下へ"],
    [118.75,"黄色を下へ","右の４手"],[120,"黄色を下へ","右の４手"],
    [122.5],[124.9],[125,"下段だけ"],[128.8,"下段だけ"],
    [129],[133,"右の４手"],[134.5],[136,"下段を戻す"],[139.3,"６面完成！"]
  ]){
    const labels=new Set();
    drawStory(recordingCanvas({fillText(word){labels.add(word)}}),time,"G");
    assert.deepEqual([...labels],expected,"labels at "+time);
  }
});

test("H teaches both hands and tracks the matching edges back to left and back",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision,liftExample}=await import("../src/reel/decisions.js");
  const cut=endingTiming("H");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson);
    return s;
  }
  assert.equal(cut.duration,166);
  assert.equal(cut.frame(166).t,storyDuration);
  for(const [time,left] of [[44,true],[61,false]]){
    const {cube,choice,ring}=frame(time);
    assert.equal(choice.left,left);
    const corner=left?"DLF":"DFR";
    assert.equal(cube.piece(corner),cube.piece("UF")+"W");
    for(const p of ["UF",corner]){
      assert.ok(ring.pieces.includes(cube.piece(p)));
      assert.equal(cube.sticker(p,"F"),cube.center("F"));
    }
    const {cube:start,target}=liftExample(left,0);
    const edge=left?"LF":"FR";
    assert.equal(start.sticker(edge,"F"),"Y");
    assert.equal(start.piece(edge),target);
    const {cube:end}=liftExample(left,3);
    assert.equal(end.piece("UB"),target);
    for(const face of "FRBL")assert.equal(end.sticker("U"+face,"U"),"Y");
  }
  const matched=frame(100).cube,placed=frame(104.5);
  for(const face of "FRBL"){
    assert.equal(matched.sticker("U"+face,face)===matched.center(face),"RB".includes(face));
  }
  assert.deepEqual(placed.ring.pieces,[matched.piece("UR"),matched.piece("UB")]);
  assert.deepEqual(placed.ring.pieces,[placed.cube.piece("UB"),placed.cube.piece("UL")]);
  assert.equal(placed.cube.key,story(87).cube.key);
  assert.equal(frame(106).cube.key,placed.cube.key);
  assert.deepEqual(cut.addedTurns.map(turn=>turn.end),[88.25,88.5,88.75,89,99.5,104]);
});

test("only the hand on the front white sticker's side inserts each staged pair",async()=>{
  const {IS,MIRIS}=await import("../src/engine/cube.js");
  const {slotExample}=await import("../src/reel/decisions.js");
  for(const [time,left] of [[50,false],[57.75,true],[68.5,true]]){
    const ready=story(time).cube,slot=left?"LF":"FR";
    const edge=ready.home(slot),corner=ready.home("D"+slot);
    assert.equal(ready.locate(corner),"U"+slot);
    assert.equal(ready.sticker("U"+slot,"F"),"W");
    assert.equal(ready.locate(edge),left?"UL":"UR");
    // All four upper-layer offsets, four viewing sides and both hands.
    for(let u=0;u<4;u++)for(let y=0;y<4;y++)for(const hand of [IS,MIRIS]){
      const end=ready.apply(Array(u).fill("U")).apply(Array(y).fill("y")).apply(hand);
      const solved=end.isSolved(end.locate(corner)) && end.isSolved(end.locate(edge));
      assert.equal(solved,u===0 && y===0 && (hand===MIRIS)===left);
    }
    if(time===68.5)continue;
    const setup=slotExample(left,0);
    assert.equal(setup.cube.turn(setup.token).key,ready.key);
    assert.equal(slotExample(left,3).cube.key,ready.key);
    assert.equal(slotExample(left,6.5).cube.key,story(left?59.5:52.5).cube.key);
  }
});

test("I demonstrates both hands before asking and lands the mirrored examples together",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision}=await import("../src/reel/decisions.js");
  const cut=endingTiming("I");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"I");
    return s;
  }
  assert.equal(cut.duration,177);
  assert.equal(cut.frame(177).t,storyDuration);
  assert.equal(cut.cues[0].time,endingTiming("H").cues[0].time+11);
  for(let time=32;time<51;time+=.125){
    const s=frame(time);
    assert.ok(!s.choice);
    assert.doesNotMatch(s.hint??"",/４手/);
  }
  assert.equal(frame(35).title,"右の４手");
  assert.equal(frame(45).title,"左の４手");
  assert.ok(frame(52).slots);
  assert.deepEqual(cut.addedTurns.slice(0,5).map(turn=>turn.end),[54,56.75,57,57.25,57.5]);
  assert.equal(frame(66).title,"角はどっち？");
  assert.equal(frame(68).choice.left,false);
  assert.equal(frame(70).title,"白はどっち？");
  assert.equal(frame(72).choice.left,true);
  assert.equal(frame(72).emphasis,1);
});

test("J finishes the first slot before reviewing both hands without a setup turn",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision,slotExample}=await import("../src/reel/decisions.js");
  const cut=endingTiming("J");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"J");
    return s;
  }
  assert.equal(cut.duration,175);
  assert.equal(cut.frame(175).t,storyDuration);
  assert.equal(cut.landing(52.5),53.5);
  assert.equal(frame(52).examples,undefined);
  assert.equal(frame(53.5).title,"１つ完成！");
  assert.equal(frame(54.5).title,"なぜ右だった？");
  for(const t of [54.5,56,59.5,60.5])assert.equal(frame(t).cube.key,frame(53.5).cube.key);
  for(const left of [true,false]){
    const ready=slotExample(left,frame(56).examples);
    assert.equal(ready.cube.key,story(left?57.75:50).cube.key);
    assert.equal(ready.ring.color,"W");
    assert.equal(slotExample(left,frame(59.5).examples).cube.key,story(left?59.5:52.5).cube.key);
  }
  assert.deepEqual(cut.addedTurns.filter(turn=>turn.end<61).map(turn=>turn.end),[58.75,59,59.25,59.5]);
  assert.equal(frame(64).title,"角はどっち？");
  assert.equal(frame(68).title,"白はどっち？");
});

test("choice badges stay paired and keep the selected hand highlighted during turns",()=>{
  const badges=[];
  const canvas=recordingCanvas({fillText(word){
    if(/^[左右]の４手$/.test(word))badges.push([word,this.globalAlpha]);
  }});
  for(const [trial,offset] of [["I",2],["J",0]]){
    for(const [start,end,left] of [[66.25,67.25,false],[70.75,72.5,true],
      [79.25,81,false],[81.5,84.25,true],[92.5,93.5,true]]){
      for(let time=start;time<end;time+=.125){
        badges.length=0;
        drawStory(canvas,time+offset,trial);
        assert.deepEqual(badges.map(b=>b[0]),["左の４手","右の４手"],trial+" at "+time);
        assert.equal(badges[left?0:1][1],1);
        assert.ok(badges[left?1:0][1]>0 && badges[left?1:0][1]<1);
      }
    }
  }
});

test("slot pans in I through P arrive once and stay still through the decision",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision}=await import("../src/reel/decisions.js");
  for(const trial of ["I","J","K","L","M","N","O","P"]){
    const cut=endingTiming(trial);
    for(const [start,end,travel] of [[53.5,57.25,90],[57.25,59.5,50],[60.5,68,40],[68,70.25,50]]){
      const from=cut.landing(start),until=cut.landing(end);
      let previous,stopped=false,total=0;
      for(let i=from*120;i<=until*120;i++){
        const {t,lesson}=cut.frame(i/120),s=story(t);
        guideDecision(s,t,lesson,trial);
        if(previous){
          const grip=previous.token==="y"?90*((s.token==="y"?s.fraction:1)-previous.fraction):0;
          const step=s.camera[0]-previous.camera[0]+grip;
          const where=trial+" at "+i/120;
          assert.ok(step>=-1e-7 && step<2, "reversal or jump "+where);
          if(total>.01 && Math.abs(step)<1e-7)stopped=true;
          if(stopped)assert.ok(Math.abs(step)<1e-7,"restart "+where);
          total+=step;
        }
        previous=s;
      }
      assert.ok(Math.abs(total-travel)<1e-6);
    }
  }
});

test("K matches each white corner to both lower edges and separates setup from choices",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision}=await import("../src/reel/decisions.js");
  const cut=endingTiming("K");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"K");
    return s;
  }
  assert.equal(cut.duration,189);
  assert.equal(cut.frame(189).t,storyDuration);
  for(const [before,after,piece] of [[32,35,"GOW"],[65,66,"BOW"],[80,82,"BRW"]]){
    const {cube,attention}=frame(before);
    assert.equal([cube.sticker("DF","F"),cube.sticker("DR","R"),"W"].sort().join(""),piece);
    assert.deepEqual(attention.pairRings.slice(0,2),["DF:F","DR:R"]);
    assert.equal(frame(after).cube.piece("UFR"),piece);
  }
  for(const [a,b] of [[66.25,67.25],[83.25,86.25],[98.75,99.75]]){
    for(let time=a;time<b;time+=.125){
      const labels=[];
      drawStory(recordingCanvas({fillText(word){labels.push(word)}}),time,"K");
      assert.ok(labels.includes("右の４手"));
      assert.ok(!labels.includes("左の４手") && !labels.includes("見本"));
    }
  }
  assert.equal(frame(96).target,null);
  assert.equal(frame(97).target,frame(97).cube.piece("UR"));
  assert.equal(frame(102).cube.sticker("LF","F"),"Y");
  assert.equal(frame(102).cube.sticker("UL","U"),"Y");
  assert.notEqual(frame(104).cube.sticker("UL","U"),"Y");
  assert.equal(frame(104).choice.progress,0);
  assert.equal(frame(106.75).choice.left,true);
  for(const face of "FRBL")assert.equal(frame(108).cube.sticker("U"+face,"U"),"Y");
  for(const {end} of storyTurns)assert.equal(cut.frame(cut.landing(end)).t,end);
});

test("L tracks both corner colors, matches orange and solves without the yellow setup",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision,slotExample}=await import("../src/reel/decisions.js");
  const cut=endingTiming("L");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"L");
    return s;
  }
  function colors(time){
    const {cube,attention}=frame(time);
    return attention.pairRings.map(key=>cube.sticker(...key.split(":"))).sort().join("");
  }
  for(let t=31.5;t<36.75;t+=.125)assert.equal(colors(t),"GGOO");
  for(let t=44.25;t<48.5;t+=.125)assert.equal(colors(t),"OO");
  assert.equal(frame(45).cube.locate("GO"),"UB");
  assert.equal(frame(47).cube.locate("GO"),"UR");
  assert.equal(frame(48).cube.locate("GO"),"UF");
  assert.equal(slotExample(false,3,"L").cube.key,frame(cut.landing(50)).cube.key);
  assert.equal(slotExample(true,3,"L").cube.key,frame(cut.landing(57.75)).cube.key);
  let cube=frame(0).cube;
  assert.equal(cut.turns.length,147);
  for(const {end,token} of cut.turns){
    const time=cut.landing(end);
    assert.equal(frame(time-.01).token,token,"turn at "+time);
    cube=cube.turn(token);
    assert.equal(frame(time).cube.key,cube.key,"landing at "+time);
  }
  for(const {position,face} of stickerGeometry)assert.equal(cube.sticker(position,face),cube.center(face));
  const start=frame(96.75).cube;
  assert.equal(start.sticker("FR","R"),"Y");
  for(let t=97;t<101.5;t+=.125)assert.equal(frame(t).cube.key,start.key);
  assert.equal(frame(100).target,start.piece("FR"));
  assert.equal(frame(102).cube.locate(start.piece("FR")),"LF");
  assert.equal(frame(109).cube.key,story(77.5).cube.key);
});

test("M explains the target change and demonstrates both real pair formations",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision,pairExample}=await import("../src/reel/decisions.js");
  const cut=endingTiming("M");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"M");
    return s;
  }
  function marked(time){
    const s=frame(time);
    return s.attention.pairRings.map(key=>s.cube.sticker(...key.split(":"))).sort().join("");
  }
  assert.equal(cut.duration,203);
  assert.equal(cut.frame(203).t,storyDuration);
  assert.equal(marked(36),"GGOO");
  assert.equal(frame(36).title,"この白を下へ");
  assert.equal(marked(36.6),"W");
  assert.equal(marked(92),"BBRR");
  assert.equal(marked(93),"W");
  assert.equal(marked(96.5),"BR");
  assert.equal(marked(99),"BBB");
  assert.equal(frame(58).examples,0);
  for(const left of [true,false]){
    const start=pairExample(left,0),end=pairExample(left,3.5);
    assert.equal(start.cube.key,frame(cut.landing(left?42:56.25)).cube.key);
    assert.equal(end.cube.key,frame(cut.landing(left?48:57.25)).cube.key);
    assert.deepEqual(start.ring.pieces.map(p=>end.cube.locate(p)),[left?"ULF":"UFR","UF"]);
  }
  assert.deepEqual(cut.addedTurns.slice(0,4).map(turn=>turn.end),[60.75,61,61.25,61.5]);
  for(const t of [49,123,131.7])assert.ok(frame(t).keepMatches);
  assert.equal(marked(146),"GO");
  assert.equal(marked(149),"GGOO");
  assert.equal(marked(150.25),"GO");
  assert.equal(marked(151.8),"Y");
  for(const {end} of cut.turns)assert.equal(cut.frame(cut.landing(end)).t,end);
});

test("N shows the purpose of each set and lifts an open yellow edge before a blocked one",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision,liftExample,pairExample,slotExample}=await import("../src/reel/decisions.js");
  const cut=endingTiming("N");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"N");
    return s;
  }
  assert.equal(cut.duration,208);
  assert.equal(cut.frame(208).t,storyDuration);
  for(const time of [39,76.5,95]){
    const s=frame(time);
    assert.equal(s.task,"角を下へ");
    assert.ok(!s.choice);
    assert.equal(s.hand.left,false);
  }
  for(const time of [54,60,78,100])assert.equal(frame(time).task,"ペアを作る");
  for(const time of [65,68,71,83,104])assert.equal(frame(time).task,"ペアを入れる");
  for(let time=35;time<126;time+=.125)assert.doesNotMatch(frame(time).title,/どっち|なぜ/);
  for(const left of [true,false]){
    assert.equal(pairExample(left,0,"N").cube.key,frame(cut.landing(left?42:56.25)).cube.key);
    assert.equal(slotExample(left,3,"N").cube.key,frame(cut.landing(left?57.75:50)).cube.key);
    assert.equal(liftExample(left,0,"N").cube.key,frame(cut.landing(left?76.5:72.75)).cube.key);
  }
  const yellows=c=>Array.from("FRBL").filter(f=>c.sticker("U"+f,"U")==="Y").length;
  const first=frame(108),second=frame(115);
  assert.equal(first.cube.sticker("FR","F"),"Y");
  assert.notEqual(first.cube.sticker("UR","U"),"Y");
  assert.equal(second.cube.sticker("LF","F"),"Y");
  assert.equal(second.cube.sticker("UL","U"),"Y");
  assert.equal(frame(116.75).token,"U");
  assert.notEqual(frame(117).cube.sticker("UL","U"),"Y");
  assert.deepEqual([108,111,115,117,121].map(t=>yellows(frame(t).cube)),[2,3,3,3,4]);
  let cube=frame(0).cube;
  for(const {end,token} of cut.turns){
    const time=cut.landing(end);
    assert.equal(frame(time-.01).token,token);
    cube=cube.turn(token);
    assert.equal(frame(time).cube.key,cube.key,"landing at "+time);
  }
  for(const {position,face} of stickerGeometry)assert.equal(cube.sticker(position,face),cube.center(face));
});

test("O mirrors both cross finishes and keeps a fixed grip after setup",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision,liftExample}=await import("../src/reel/decisions.js");
  const {IS}=await import("../src/engine/cube.js");
  const cut=endingTiming("O");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"O");
    return s;
  }
  assert.equal(frame(112).examples,0);
  assert.ok(frame(116).examples==null);
  assert.equal(frame(111).cube.key,frame(116).cube.key);
  assert.deepEqual(cut.addedTurns.filter(m=>m.end>114 && m.end<=115).map(m=>m.end),[114.25,114.5,114.75,115]);
  const mirror=f=>f==="R"?"L":f==="L"?"R":f;
  for(const age of [0,2.125,2.375,2.625,2.875,3]){
    const [a,b]=[true,false].map(left=>liftExample(left,age,"O"));
    assert.equal(a.camera[0],-b.camera[0]);
    assert.equal(a.fraction,b.fraction);
    for(const {position,face} of stickerGeometry){
      const color=a.cube.sticker(position,face);
      assert.equal(b.cube.sticker(position.replace(/[RL]/g,mirror),mirror(face)),({R:"O",O:"R"})[color]??color);
    }
    const count=c=>Array.from("FRBL").filter(f=>c.sticker("U"+f,"U")==="Y").length;
    if(age===0 || age===3)for(const s of [a,b])assert.equal(count(s.cube),age===3?4:3);
  }
  for(const time of [128,136.5]){
    const s=frame(time);
    assert.equal(s.keepMatches,false);
    assert.equal(s.attention.columnsOnly,true);
    assert.equal(s.attention.bright.length,17);
    for(const key of ["U:U","UF:U","UF:F","F:F","DF:F"])assert.ok(s.attention.bright.includes(key));
  }
  const moves=cut.turns.filter(m=>m.end>94.5);
  while(moves.length){
    const bottom=moves[0].token.startsWith("D");
    const group=moves.splice(0,bottom?1:4);
    if(!bottom)assert.deepEqual(group.map(m=>m.token),IS);
    for(const {end} of group){
      const s=frame(cut.landing(end)-.01);
      assert.equal(s.limit,bottom?"bottom":"right");
      assert.deepEqual(s.camera,frame(cut.landing(end)-.24).camera);
    }
  }
  for(let time=150;time<202.5;time+=.05)assert.equal(frame(time).camera[0],45);
});

test("P keeps the solve clock and distinguishes watching, turning and locked actions",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("P"),endingTiming("O"));
  function labels(time){
    const words=new Map();
    drawStory(recordingCanvas({
      fillText(label){words.set(label,this.font)}
    }),time,"P");
    return words;
  }
  for(const time of [92.5,93.5,94.5,95.5,96.2])assert.ok(labels(time).has("白が下を向くまで"));
  for(let time=110.75;time<118.5;time+=.125)assert.ok(!labels(time).has("あと１枚！"));
  assert.ok(labels(113).has("中段の黄色と同じ側"));
  assert.ok(labels(116).has("次の黄色を手前に"));
  assert.ok(labels(189).has("次の角を右手前へ"));
  for(const [time,bottom,right] of [
    [151,34,34],[153,28,28],[156,34,28],[160,28,34],[164.75,34,28],
    [179,28,34],[187,28,28],[189,34,28],[193,28,34],[199,34,28]
  ]){
    const words=labels(time);
    assert.ok(words.get("下段だけ").includes(bottom+"px"),"bottom at "+time);
    assert.ok(words.get("右の４手").includes(right+"px"),"right at "+time);
  }
});

test("Q names the two moves at rest and shifts every subsequent landing and line together",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const p=endingTiming("P"),q=endingTiming("Q");
  const [rule]=q.rule.cues;
  assert.equal(rule.time,150.1);
  assert.ok(rule.time+rule.to-rule.from<156.5);
  for(const {end} of p.turns)assert.equal(q.landing(end),p.landing(end)+(end>94.5?4:0));
  assert.deepEqual(q.cues.map(c=>c.time),p.cues.map(c=>c.time+4));
  for(const [time,bottom,right,title] of [
    [151,34,34,"持ち替えない"],[153,34,28,"使うのはこの２つ"],
    [154.5,28,34,"使うのはこの２つ"],[156,34,34,"使うのはこの２つ"],
    [157,28,28,"角の緑とオレンジ"]
  ]){
    assert.equal(q.frame(time).t,94.5);
    const labels=new Map();
    drawStory(recordingCanvas({fillText(label){labels.set(label,this.font)}}),time,"Q");
    assert.ok(labels.has(title));
    assert.ok(labels.get("下段だけ").includes(bottom+"px"));
    assert.ok(labels.get("右の４手").includes(right+"px"));
  }
});

test("R previews the same gap on both sides of U and reuses the hand badges",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("R"),endingTiming("Q"));
  function frame(time){
    const cones=[],crosses=[],labels=new Map(),stack=[];
    let origin;
    drawStory(recordingCanvas({
      save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
      translate(x,y){origin=[x,y]},
      ellipse(){cones.push(origin)},
      stroke(){if(this.strokeStyle==="#ce2133")crosses.push(origin)},
      fillText(label){labels.set(label,[this.globalAlpha,this.font,origin])}
    }),time,"R");
    return {cones,crosses,labels};
  }
  const before=frame(119.3),after=frame(121.5);
  assert.equal(before.cones.length,2);
  assert.deepEqual(before.cones,after.cones);
  assert.deepEqual(before.crosses,[before.cones[1]]);
  assert.deepEqual(after.crosses,[]);
  for(const t of [118.25,120.75,122,124.5])assert.equal(frame(t).cones.length,0);
  assert.deepEqual(frame(164).labels.get("下段だけ"),frame(109).labels.get("左の４手"));
  assert.deepEqual(frame(160).labels.get("右の４手"),frame(123).labels.get("右の４手"));
  assert.equal(frame(164).labels.get("下段だけ")[0],.55);
  assert.equal(frame(164).labels.get("右の４手")[0],1);
});

test("S carries matching side colors onto the same yellow edges before each exchange",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision}=await import("../src/reel/decisions.js");
  const cut=endingTiming("S"),base=endingTiming("R");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"S");
    return s;
  }
  const matched=(time,face)=>{
    const {cube,attention}=frame(time),edge="U"+face;
    assert.equal(cube.sticker(edge,face),cube.center(face));
    assert.ok(attention.pairRings.includes(edge+":"+face));
    assert.ok(attention.pairRings.includes(face+":"+face));
    return cube.piece(edge);
  };
  const opposite=[matched(128,"F"),matched(130,"B")];
  assert.ok(frame(130).attention.pairRings.includes("UF:U"));
  const top=frame(131.5);
  assert.deepEqual(top.camera,[270,90]);
  assert.deepEqual(top.attention.pairRings,["UF:U","UB:U"]);
  assert.deepEqual(frame(133.75).ring.pieces,opposite);
  const adjacent=[matched(138.5,"R"),matched(138.5,"B")];
  for(const time of [139.5,141,142,143]){
    const s=frame(time);
    assert.deepEqual(s.ring.pieces,adjacent);
    assert.equal(s.ring.color,"Y");
  }
  assert.deepEqual(adjacent.map(p=>frame(143).cube.locate(p)).sort(),["UB","UL"]);
  let previous=225;
  for(let i=0;i<=420;i++){
    const s=frame(130.5+i/120);
    const grip=i===420?1:s.token==="y'"?s.fraction:0;
    const yaw=s.camera[0]-90*grip;
    const step=(yaw-previous+540)%360-180;
    assert.ok(step>=-1e-6 && step<1,"unexpected camera reversal or jump");
    previous=yaw;
  }
  for(const {end} of cut.turns)assert.equal(cut.landing(end),base.landing(end)+(end>83?2:0));
  assert.equal(cut.rule.cues[0].time,base.rule.cues[0].time+2);
  assert.deepEqual(cut.cues.map(c=>c.time),base.cues.map(c=>c.time+2));
});

test("T previews the exchange, then keeps the two corner colors visible through alignment",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision}=await import("../src/reel/decisions.js");
  const cut=endingTiming("T");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,t===94.5 && lesson!=null?Math.max(0,lesson-cut.rule.extra):lesson,"T");
    return s;
  }
  function active(time){
    const badges=[];
    drawStory(recordingCanvas({
      roundRect(x,y,w,h){if(y===718)badges.push(this.fillStyle)},
      fillText(text){if(text==="右の４手")assert.match(this.font,/34px/)}
    }),time,"T");
    return badges;
  }
  assert.equal(frame(134.75).token,null);
  for(const start of [135.5,146]){
    assert.deepEqual(active(start+.5),active(109));
    assert.deepEqual(active(start+1.25),["#fff223"]);
    assert.deepEqual(active(start+2),["#ff912e"]);
  }
  for(const time of [149,150.25,150.75]){
    const s=frame(time);
    assert.deepEqual(s.camera,[45,28]);
    assert.deepEqual(s.attention.pairRings,[time<150.5?"UF:F":"UR:R","R:R"]);
  }
  const [voice]=cut.align.cues;
  assert.ok(voice.time>cut.rule.cues[0].time+cut.rule.cues[0].to);
  assert.ok(voice.time+voice.to<cut.landing(96)-.5);
  assert.deepEqual(frame(168).attention.destinations,["DF:F","DR:R"]);
  for(const time of [162,165,168,171,172.25,172.5,174]){
    const s=frame(time);
    assert.deepEqual(s.camera,[45,28]);
    assert.deepEqual(s.attention.pairRings.slice(0,2),["UFR:U","UFR:F"]);
    if(time<172)assert.equal(s.fraction,0);
  }
  const landed=frame(172.5);
  assert.deepEqual(landed.attention.pairRings.slice(2),["DF:F","DR:R"]);
  assert.equal(landed.cube.sticker("DF","F"),landed.cube.sticker("UFR","F"));
  assert.equal(landed.cube.sticker("DR","R"),landed.cube.sticker("UFR","U"));
  assert.equal(frame(175.5).camera[1],-29);
  assert.equal(cut.turns.length,151);
  for(const {end} of cut.turns)assert.equal(cut.frame(cut.landing(end)).t,end);
});

test("U reassures on the first right-hand set without retiming T or repeating the line",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {mixEnding}=await import("../src/reel/music.js");
  const base=endingTiming("T"),cut=endingTiming("U");
  assert.equal(cut.frame,base.frame);
  assert.equal(cut.duration,base.duration);
  const [line]=cut.cues.filter(c=>c.title==="崩れても大丈夫");
  assert.equal(line.time,175.5);
  assert.equal(story(cut.frame(line.time).t).hand.beat,0);
  assert.ok(line.time>cut.align.cues[0].time+cut.align.cues[0].to);
  assert.ok(line.time+line.to-line.from<cut.landing(101));
  const track=new Float32Array(cut.duration*rate).fill(.5);
  const voice=new Float32Array(25*rate);
  voice.fill(.25,Math.round(line.from*rate),Math.round(line.to*rate));
  mixEnding(track,voice,cut);
  assert.ok(Math.abs(track[176*rate]-(.5*.28+.25))<1e-5);
  assert.equal(track[199*rate],.5);
});

test("V follows the hidden white corner, then checks the last two twists and side colors",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const {guideDecision}=await import("../src/reel/decisions.js");
  const cut=endingTiming("V");
  function frame(time){
    const {t,lesson}=cut.frame(time),s=story(t);
    guideDecision(s,t,lesson,"V");
    return s;
  }
  const cues=[...cut.ending.cues,...cut.finish.cues].sort((a,b)=>a.time-b.time);
  for(let i=1;i<cues.length;i++){
    const prev=cues[i-1];
    assert.ok(prev.time+prev.to-prev.from<=cues[i].time);
  }
  assert.equal(cues[0].time,175.5);
  assert.equal(frame(181).cube.sticker("DFR","D"),"Y");
  const rear=frame(184);
  assert.equal(rear.cube.sticker("DRB","B"),"W");
  assert.deepEqual(rear.attention.pairRings,["DRB:D"]);
  assert.equal(frame(188.25).token,"D'");
  const front=frame(191);
  assert.equal(front.token,null);
  assert.equal(front.cube.piece("DFR"),rear.cube.piece("DRB"));
  assert.equal(front.cube.sticker("DFR","R"),"W");
  assert.deepEqual(front.attention.destinations,["UFR:U"]);
  const white=frame(194).cube;
  assert.equal(white.piece("UFR"),rear.cube.piece("DRB"));
  assert.ok(Object.values(white.snapshot().U).every(c=>c==="W"));
  assert.deepEqual(frame(199).attention.pairRings,["DBL:D","DRB:D"]);
  const last=frame(232.5),done=frame(233);
  assert.equal(last.token,"D2");
  for(const f of "FRBL"){
    assert.ok(last.attention.pairRings.includes("D"+f+":"+f));
    assert.notEqual(last.cube.sticker("D"+f,f),last.cube.center(f));
    assert.equal(done.cube.sticker("D"+f,f),done.cube.center(f));
  }
  for(const {position,face} of stickerGeometry)assert.equal(done.cube.sticker(position,face),done.cube.center(face));
  for(const {end} of cut.turns)assert.equal(cut.frame(cut.landing(end)).t,end);
  for(let time=155;time<233;time+=.125)assert.equal(frame(time).camera[0],45);
});

test("W explains the two slot choices while leaving both slow sets clear",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const w=endingTiming("W"),v=endingTiming("V");
  assert.equal(w.frame,v.frame);
  assert.equal(w.duration,v.duration);
  const [[url,slot],...rest]=voiceTracks(w);
  assert.match(url.pathname,/slot-ja\.wav$/);
  assert.deepEqual(rest,voiceTracks(v));
  let previous=28.5;
  for(const {time,from,to} of slot.cues){
    assert.ok(time>=previous && to>from);
    previous=time+to-from;
    for(const start of [39,53])assert.ok(previous<=start || time>=start+4);
  }
  assert.ok(previous<=73.5);
  for(const time of [60,71])assert.ok(slot.cues.some(c=>c.time<=time && time<c.time+c.to-c.from));
  function labels(time){
    const words=new Map(),stack=[];
    drawStory(recordingCanvas({
      save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
      fillText(label){words.set(label,this.globalAlpha)}
    }),time,"W");
    return words;
  }
  assert.equal(labels(50.25).get("右の４手"),1);
  assert.equal(labels(51.5).get("左の４手"),1);
  assert.equal(labels(51.5).get("右の４手"),.55);
  assert.ok(labels(53.25).has("1"));
  assert.ok(labels(60).has("下の角と同じ側"));
  assert.ok(labels(71).has("手前の白と同じ側"));
});

test("X explains yellow edges without speaking over the lifts or exchanges",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const x=endingTiming("X"),w=endingTiming("W");
  assert.equal(x.frame,w.frame);
  assert.equal(x.duration,w.duration);
  const [[url,cross],...rest]=voiceTracks(x);
  assert.match(url.pathname,/cross-ja\.wav$/);
  assert.deepEqual(rest,voiceTracks(w));
  let end=105;
  for(const {time,from,to} of cross.cues){
    assert.ok(time>=end && to>from);
    end=time+to-from;
    for(const [start,stop] of [[109.75,110.75],[124,125],[135.5,138],[146,148.5]]){
      assert.ok(end<=start || time>=stop);
    }
  }
  assert.ok(end<=151.25);
  for(const time of [113,119,132,143])assert.ok(cross.cues.some(c=>c.time<=time && time<c.time+c.to-c.from));
});

test("Y follows the spare slot through both lifts and exchanges",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const {guideDecision,guideSpare}=await import("../src/reel/decisions.js");
  const x=endingTiming("X"),y=endingTiming("Y");
  function scene(time){
    const {t,lesson}=y.frame(time),s=story(t);
    guideDecision(s,t,lesson,"V");
    guideSpare(s,t,lesson,y.spareSeconds);
    return s;
  }
  const intro=scene(108);
  assert.equal(intro.slot.edge,"FR");
  assert.equal(intro.target,null);
  assert.equal(intro.choice,null);
  for(const [time,edge,color] of [[113,"FR","GY"],[126,"FR","BY"],[132,"LF","BY"]]){
    const s=scene(time);
    assert.ok(s.inSlot);
    assert.equal(s.cube.piece(edge),color);
    assert.equal(s.target,color);
  }
  assert.equal(scene(122).title,"中段の黄色と同じ側");
  for(const time of [143.5,154.5])assert.ok(scene(time).inSlot);
  for(const {end} of x.turns)assert.equal(y.landing(end),x.landing(end)+(end>72.25?9:0));
  for(const key of ["rule","align","ending","finish"]){
    assert.deepEqual(y[key].cues,x[key].cues.map(c=>({...c,time:c.time+9})));
  }
  const voices=voiceTracks(y).flatMap(([,track])=>track.cues).sort((a,b)=>a.time-b.time);
  let end=0;
  for(const c of voices){
    assert.ok(c.time>=end,"overlap at "+c.time);
    end=c.time+c.to-c.from;
  }
});

test("Z finishes the slot lesson before looking up at the yellow cross",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const y=endingTiming("Y"),z=endingTiming("Z");
  for(const [time,step,title] of [[105.7,3,"３つ完成！"],[108.9,3,"空きスロット"],
    [109.1,4,"上の面に黄色い十字"],[114.1,4,"中段の黄色を手前に"]]){
    const labels=new Set();
    drawStory(recordingCanvas({fillText(text){labels.add(text)}}),time,"Z");
    assert.ok(labels.has(title));
    assert.ok([...labels].some(s=>s.startsWith("STEP "+step)));
  }
  const cues=voiceTracks(z).flatMap(([,track])=>track.cues).sort((a,b)=>a.time-b.time);
  for(const [i,c] of cues.entries())if(i)assert.ok(c.time>=cues[i-1].time+cues[i-1].to-cues[i-1].from);
  for(const {end} of z.turns)assert.equal(z.landing(end),y.landing(end)+(end>72.25?2:0));
});

test("AA brings a sideways yellow down in a separate example, then resumes Z",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const {pickupExample,guideDecision}=await import("../src/reel/decisions.js");
  const z=endingTiming("Z"),aa=endingTiming("AA");
  const start=pickupExample(0),end=pickupExample(8);
  assert.ok(!start.cube.piece("FR").includes("Y"));
  assert.deepEqual(start.attention.bright,["FR:F","FR:R"]);
  assert.equal(start.cube.sticker("UR","R"),"Y");
  assert.equal(end.cube.piece("FR"),start.cube.piece("UR"));
  const main=story(73.75);
  guideDecision(main,73.75,5.25,"V");
  assert.equal(end.cube.turn("U").key,main.cube.key);
  assert.equal(end.cube.piece("FR"),main.target);
  const beats=aa.addedTurns.filter(c=>c.end>127 && c.end<138);
  assert.deepEqual(beats.map(c=>c.end),[134,134.25,134.5,134.75]);
  for(const {token,end:time} of beats){
    const frame=pickupExample(aa.frame(time-.1).pickup);
    assert.equal(frame.token,token);
    assert.equal(frame.target,end.target);
  }
  for(const time of [138,139,141,150,200,262])assert.deepEqual(aa.frame(time),z.frame(time-11));
  for(const {end} of z.turns)assert.equal(aa.landing(end),z.landing(end)+(end>73.75?11:0));
  let until=0;
  for(const c of voiceTracks(aa).flatMap(([,track])=>track.cues).sort((a,b)=>a.time-b.time)){
    assert.ok(c.time>=until);
    until=c.time+c.to-c.from;
    assert.ok(until<=133.75 || c.time>=134.75);
  }
});

test("AB marks the alternate position and AC also marks each side-by-side comparison",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("AB"),endingTiming("AA"));
  const colors=[],labels=[],scales=[];
  const canvas=recordingCanvas({
    addColorStop(_,color){colors.push(color)},
    fillText(text){labels.push(text)},
    scale(x,y){if(x===y)scales.push(x)}
  });
  function frame(time,trial){
    colors.length=labels.length=scales.length=0;
    drawStory(canvas,time,trial);
    return {background:colors.slice(0,2),header:labels[0],small:scales.includes(.76)};
  }
  assert.equal(endingTiming("AC"),endingTiming("AB"));
  const warm=frame(128,"AB").background;
  for(const [start,end,header] of [[58,63,"ペアを作る"],[69,73.5,"ペアを入れる"],[123,127,"黄色を上げる"]]){
    for(const time of [start,end-.01]){
      assert.deepEqual(frame(time,"AC"),{background:warm,header,small:false});
    }
    for(const time of [end,start-.01])assert.deepEqual(frame(time,"AC"),frame(time,"AB"));
  }
  for(const time of [127,133.9,137.99,138,126.99,132,140]){
    const original=frame(time,"AA"),current=frame(time,"AB");
    if(time>=127)assert.deepEqual(frame(time,"AC"),current);
    if(time<127 || time>=138)assert.deepEqual(current,original);
    else{
      assert.notDeepEqual(current.background,original.background);
      assert.equal(current.header,"別の配置");
      assert.ok(current.small && !original.small);
    }
  }
});

test("AD holds the two white candidates before lifting the blue edge and resumes AC",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const ad=endingTiming("AD"),ac=endingTiming("AC");
  const {cube}=story(ad.frame(6).t);
  assert.equal(cube.sticker("U","U"),"Y");
  assert.equal(cube.sticker("ULF","U"),"W");
  assert.equal(cube.sticker("LF","F"),"W");
  assert.equal(cube.piece("LF"),"BW");
  assert.equal(story(ad.frame(ad.landing(3.25)).t).cube.sticker("UL","U"),"W");
  for(let t=1.5;t<=ac.duration;t+=.25)assert.deepEqual(ad.frame(t+14),ac.frame(t));
  for(const [i,[,track]] of voiceTracks(ac).entries()){
    assert.deepEqual(voiceTracks(ad)[i+1][1].cues,track.cues.map(c=>({...c,time:c.time+14})));
  }
});

test("AE and AF keep narration separate and land on the same boards as AD",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const original=endingTiming("AD");
  for(const trial of ["AE","AF"]){
    const cut=endingTiming(trial);
    assert.equal(cut.turns.length,trial==="AE"?151:7);
    const cues=voiceTracks(cut).flatMap(([,track])=>track.cues).sort((a,b)=>a.time-b.time);
    let end=0;
    for(const {time,from,to} of cues){
      assert.ok(time>=end-.001 && to>from);
      end=time+to-from;
    }
    assert.ok(end<=cut.duration);
    for(const turn of cut.turns){
      const t=original.landing(turn.end);
      assert.deepEqual(cut.frame(cut.landing(turn.end)),original.frame(t));
    }
    const canvas=recordingCanvas({});
    for(let time=0;time<=cut.duration;time+=.25)drawStory(canvas,time,trial);
    const last=story(cut.frame(cut.duration).t);
    assert.equal(last.count,trial==="AE"?7:1);
  }
});

test("the web lesson offers help for the current chapter and the short cut ends at the flower",async()=>{
  await withBrowser(async({navigate,evaluate,tap,cdp})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:320,height:568,deviceScaleFactor:1,mobile:true});
    await navigate("ja/?trial=AE&t=46","dialog");
    await tap("nav button:last-child");
    assert.match(await evaluate('document.querySelector("dialog[open] h2").textContent'),/白十字/);
    await tap("dialog button");
    assert.equal(await evaluate('document.querySelector("input").value'),"46");
    await navigate("ja/?trial=AF&t=35","canvas");
    await until(()=>evaluate('!!document.querySelector("canvas").onclick'),"short cut ready");
    assert.equal(await evaluate('document.querySelector("input").max'),"36");
    assert.equal(await evaluate('!!document.querySelector("dialog")'),false);
  });
});

test("the default lesson removes only the six-second preview and its audio",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const main=endingTiming("main"),ae=endingTiming("AE");
  assert.equal(main.duration,314);
  for(let t=0;t<=main.duration;t+=.25)assert.deepEqual(main.source(t),ae.source(t+6));
  assert.deepEqual(main.goals,ae.goals.slice(1).map(t=>t-6));
  assert.equal(main.addedTurns.length,ae.addedTurns.length-4);
  const cues=cut=>voiceTracks(cut).flatMap(([,track])=>track.cues);
  const expected=cues(ae).filter(c=>c.time>=6);
  assert.equal(cues(main).length,expected.length);
  cues(main).forEach(({time,from,to},i)=>{
    assert.ok(Math.abs(time+6-expected[i].time)<1e-6);
    assert.deepEqual([from,to],[expected[i].from,expected[i].to]);
  });
});

test("the corner check starts during the tilt and finishes before the first set",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const cut=endingTiming("main");
  const check=voiceTracks(cut)[0][1].cues.find(c=>c.from===55.15);
  const first=cut.landing(96.25)-.25;
  assert.ok(check.time>cut.landing(96));
  assert.ok(check.time+check.to-check.from<first);
  assert.equal(cut.frame(check.time).t,96);
  assert.ok(cut.frame(check.time).lesson<1.75);
  for(let n=1;n<=4;n++){
    const end=cut.landing(96+n);
    assert.ok(cut.source(end+.49).paused);
    assert.ok(!cut.source(end+.51).paused);
  }
});

test("practice keeps the chapter visible across pair decisions and the final corners",()=>{
  const labels=time=>{
    const words=[];
    drawStory(recordingCanvas({fillText(text){words.push(text)}}),time,"main");
    return words;
  };
  for(const time of [99,130,133,138])assert.ok(labels(time).includes("STEP 3　３つのペア"));
  for(const time of [223,224.5])assert.ok(labels(time).includes("白のセンターを上に"));
  assert.ok(labels(226).includes("持ち替えない"));
  assert.ok(labels(289).includes("STEP 7　角の向き"));
});

test("the third pair keeps one white-down cue across twelve uninterrupted moves",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  const cut=endingTiming("main");
  const start=cut.at(107.25)+3.5;
  const beats=cut.turns.map(turn=>cut.landing(turn.end)).filter(t=>t>start).slice(0,12);
  assert.deepEqual(beats,Array.from({length:12},(_,i)=>start+(i+1)/4));
  for(let t=cut.at(106.5);t<start+3;t+=.125){
    const words=[];
    drawStory(recordingCanvas({fillText(text){words.push(text)}}),t,"main");
    assert.ok(words.includes("白が下を向くまで"));
  }
});

test("D1a keeps the main timeline and removes sticker gloss only in STEP 3",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("D1a"),endingTiming("main"));
  function gradients(time,trial){
    let count=0;
    drawStory(recordingCanvas({createLinearGradient(){count++;return this}}),time,trial);
    return count;
  }
  for(const time of [64.5,94,139,141]){
    assert.ok(gradients(time,"main")>0);
    assert.equal(gradients(time,"D1a"),0);
  }
  for(const time of [25,175])assert.equal(gradients(time,"D1a"),gradients(time,"main"));
});

function shades(time,trial){
  const values=[];
  drawStory(recordingCanvas({fill(){
    const match=/^rgba\(24,18,30,([^)]+)\)$/.exec(this.fillStyle);
    if(match)values.push(Number(match[1]));
  }}),time,trial);
  return values;
}

test("D1b preserves circled stickers and fades surrounding colors back before insertion",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("D1b"),endingTiming("D1a"));
  for(const time of [77,84,94,139]){
    const base=shades(time,"D1a"),focused=shades(time,"D1b");
    assert.ok(focused.some((a,i)=>a===base[i]));
    assert.ok(focused.some((a,i)=>a>base[i]+.25));
  }
  const peak=t=>Math.max(...shades(t,"D1b"));
  assert.ok(peak(140.5)>peak(140.625) && peak(140.625)>peak(140.75));
  assert.deepEqual(shades(141,"D1b"),shades(141,"D1a"));
});

test("D1c keeps the cross and solved slots bright at each landing",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("D1c"),endingTiming("D1a"));
  // Two visible center/cross columns plus the visible faces of completed pairs.
  for(const [time,bright] of [[92,8],[115.5,10],[142,10]]){
    const base=shades(time,"D1a"),progress=shades(time,"D1c");
    assert.equal(progress.length,27);
    assert.equal(progress.filter((v,i)=>v===base[i]).length,bright);
    assert.ok(progress.every((v,i)=>v>=base[i] && v-base[i]<=.22));
  }
});

test("Midnight preserves overlays and slot cues across all chapters, D1d and Teal through Step 3",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("D1d"),endingTiming("main"));
  function overlays(time,trial){
    const values=[];
    drawStory(recordingCanvas({
      fill(){
        if(String(this.fillStyle).startsWith("rgba(0,13,44,"))values.push(this.fillStyle);
      },
      setLineDash(dash){if(dash[0]===11)values.push("slot")}
    }),time,trial);
    return values;
  }
  const night=endingTiming("Midnight"),reference=endingTiming("main");
  for(let t=0;t<night.duration;t+=.25){
    const {time}=night.source(t);
    const mainTime=t+(reference.at(time)-night.at(time));
    const main=overlays(mainTime,"main");
    assert.ok(main.length>0);
    if(mainTime>=53.5 && mainTime<148){
      assert.deepEqual(overlays(mainTime,"D1d"),main,"at "+t);
      assert.deepEqual(overlays(mainTime,"Teal"),main,"at "+t);
    }
    assert.deepEqual(overlays(t,"Midnight"),main,"at "+t);
  }
});

test("Teal keeps the comparison warm and changes only Step 3 main scenes",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("Teal"),endingTiming("main"));
  function background(time){
    const colors=[];
    drawStory(recordingCanvas({fillRect(){colors.push(this.fillStyle)}}),time,"Teal");
    return colors[0];
  }
  assert.equal(background(77),"#09535b");
  assert.equal(background(84),"#fff1dc");
  assert.equal(background(115.5),"#09535b");
  for(const time of [30,180])assert.notEqual(background(time),"#09535b");
});

test("Midnight accents one beat at each landing and counts inserted pairs",()=>{
  function frame(time){
    const beats=[],labels=new Map();
    let size,radius,checks=0;
    drawStory(recordingCanvas({
      scale(x){size=x},
      beginPath(){radius=null},
      arc(x,y,r){radius=r},
      fill(){
        if(radius===31)beats.push({size,color:this.fillStyle});
        if(radius===23)checks++;
      },
      fillText(text){labels.set(text,this.fillStyle)}
    }),time,"Midnight");
    return {beats,checks,labels};
  }
  for(const [start,color] of [[64,"#ffad66"],[78,"#52edff"]]){
    for(let i=0;i<4;i++){
      const t=start+i+1;
      const {beats}=frame(t);
      assert.equal(beats.length,4);
      assert.equal(beats[i].color,color);
      assert.ok(beats[i].size>1.35);
      assert.ok(frame(t-.1).beats[i].size<beats[i].size);
      assert.ok(frame(t+.1).beats[i].size<beats[i].size);
      if(i<3)for(const dt of [.1,.2]){
        const after=frame(t+dt).beats;
        assert.equal(after.filter(b=>b.color===color).length,1);
        assert.equal(after[dt<.14?i:i+1].color,color);
      }
    }
    assert.equal(frame(start+4.5).beats.length,0);
  }
  for(const t of [85,96]){
    const {labels}=frame(t);
    assert.equal(labels.get("左の４手"),"#52edff");
    assert.equal(labels.get("右の４手"),"#ffad66");
  }
  for(const [i,t] of [91.5,114.5,140.75].entries()){
    assert.equal(frame(t-.05).checks,0);
    assert.equal(frame(t+.05).checks,i+1);
  }
});

test("Midnight keeps chapter, comparison and final cues consistent when seeking",async()=>{
  const {endingTiming}=await import("../src/reel/narration.js");
  assert.equal(endingTiming("Midnight").duration,301);
  function frame(t,aside=false){
    let background,shape,done=0;
    const labels=new Map(),colors=[];
    drawStory(recordingCanvas({
      fillRect(){background??=this.fillStyle},
      beginPath(){shape=null},
      roundRect(x,y,w,h){shape=[w,h]},
      fill(){
        if(shape?.[0]===19 && this.fillStyle==="#fafafa")done++;
        if(shape?.[0]===32 && shape[1]===32)colors.push(this.fillStyle);
      },
      fillText(label){labels.set(label,this.fillStyle)}
    }),t,"Midnight");
    assert.equal(background,aside?"#442c3d":"#101829");
    return {done,labels,colors};
  }
  for(const [i,t] of [0,35,75,151,189,236,296].entries()){
    assert.ok([...frame(t).labels.keys()][0].startsWith("STEP "+(i+1)+"　"));
    assert.equal(frame(t).done,i);
  }
  assert.equal(new Set(frame(298.2).colors).size,6);
  assert.equal(frame(297.4).colors.length,0);
  assert.equal(frame(297.5).done,7);
  assert.ok(frame(166,true).labels.has("別の配置"));
  assert.equal(frame(156,true).labels.get("左の４手"),"#52edff");
  assert.equal(frame(193.5).labels.get("上を左へ"),"#52edff");
  assert.equal(frame(239).labels.get("右の４手"),"#ffad66");
});

test("Midnight teaches the angle once and keeps the goal visible during the second exchange",()=>{
  function exchange(time){
    let x,y,title;
    const active=[];
    drawStory(recordingCanvas({
      translate(left,at){x=left;y=at},
      fillText(label){
        if(y===205)title=label;
        if(y===749 && ["#ffad66","#52edff"].includes(this.fillStyle))active.push([x,label]);
      }
    }),time,"Midnight");
    return {title,active};
  }
  assert.equal(exchange(195).title,"上段だけ左へ90°");
  for(const [time,x,label] of [[207,110,"右の４手"],[208,270,"上を左へ"],[209,430,"右の４手"]]){
    assert.deepEqual(exchange(time),{title:"手前と右を交換",active:[[x,label]]});
  }
});

test("Midnight distinguishes destinations and keeps both move labels fixed without locks",()=>{
  function frame(t){
    let x;
    const labels=new Map();
    drawStory(recordingCanvas({
      translate(at){x=at},
      fillText(label){labels.set(label,[x,this.fillStyle])},
      roundRect(x,y,w,h){assert.ok(w!==20 || h!==16 || y!==745)}
    }),t,"Midnight");
    return labels;
  }
  const overhead=frame(204);
  assert.deepEqual(overhead.get("左"),[54,"#52edff"]);
  assert.deepEqual(overhead.get("奥"),[270,"#52edff"]);
  assert.deepEqual(overhead.get("手前"),[270,"#a7b2c3"]);
  assert.deepEqual(frame(106.5).get("左の４手"),[150,"#fafafa"]);
  assert.deepEqual(frame(107.5).get("左の４手"),[150,"#a7b2c34d"]);
  assert.deepEqual(frame(193.5).get("右の４手"),[430,"#a7b2c34d"]);
  for(const t of [239,266,275]){
    const labels=frame(t);
    assert.deepEqual(labels.get("下段だけ"),[150,t===266?"#fafafa":"#a7b2c34d"]);
    assert.deepEqual(labels.get("右の４手"),[390,t===266?"#a7b2c34d":"#ffad66"]);
  }
});

test("Midnight keeps the pair colors on the main board and runs the last sets without pauses",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const cut=endingTiming("Midnight");
  function frame(t){
    const pair=[],titles=[];
    let chip;
    drawStory(recordingCanvas({
      beginPath(){chip=false},
      roundRect(x,y,w,h){chip=y===693 && w===36 && h===36},
      fill(){if(chip)pair.push(this.fillStyle)},
      fillText(label){titles.push(label)}
    }),t,"Midnight");
    return {pair,titles};
  }
  assert.deepEqual(frame(65).pair,["#00d59a","#ff801b"]);
  assert.deepEqual(frame(84).pair,[]);
  assert.deepEqual(frame(101).pair,["#ff801b","#146eff"]);
  assert.deepEqual(frame(131).pair,["#146eff","#ff3449"]);
  assert.deepEqual(frame(144).pair,[]);
  for(const t of [48.5,49.75])assert.ok(frame(t).titles.includes("赤を合わせて半回転"));
  assert.ok(frame(169).titles.includes("真上も黄色ならよける"));
  for(const t of [169.25,169.75,170.5])assert.ok(frame(t).titles.includes("黄色を中段へ"));
  for(let t=159;t<171;t+=.125){
    const {titles}=frame(t);
    assert.ok(!titles.includes("左の４手"));
    if(t>=163.5 && t<170.25)assert.ok(titles.includes("右の４手"));
  }
  for(let t=236;t<245;t+=.125)assert.ok(frame(t).titles.includes("黄色が下を向くまで"));
  for(const [start,end] of [[240,245],[273.5,277.5],[287.5,289.5]]){
    for(let t=start;t<end;t+=.125){
      assert.ok(!cut.source(t).paused);
      assert.ok(frame(t).titles.includes("黄色が下を向くまで"));
    }
  }
  const cues=voiceTracks(cut).flatMap(([,track])=>track.cues).sort((a,b)=>a.time-b.time);
  for(const [i,c] of cues.entries())assert.ok(c.time+c.to-c.from<=(cues[i+1]?.time??cut.duration)+.001,"at "+c.time);
});

test("Midnight joins each pair on beat four and lands it in the matching check",()=>{
  function chips(time){
    const shapes=[];
    drawStory(recordingCanvas({
      roundRect(x,y,w,h){
        if(y>680 && y<757 && w===h && w<=41)shapes.push({x:x+w/2,y:y+h/2,w});
      }
    }),time,"Midnight");
    return shapes;
  }
  for(const [i,[join,insert]] of [[82,91.5],[109.25,114.5],[135.5,140.75]].entries()){
    const before=chips(join-.2),after=chips(join);
    assert.deepEqual(before.map(s=>s.x),[238,302]);
    assert.deepEqual(after.map(s=>s.x),[250,290]);
    assert.ok(chips(join+.08)[0].w>after[0].w);
    const last=chips(insert-.001);
    assert.ok(last.every(s=>Math.abs(s.x-(196+74*i))<1 && s.y>756 && s.w<1));
    assert.equal(last.length,2);
    assert.deepEqual(chips(insert),[]);
  }
});

test("Midnight trims yellow cross lines even when the build renames the WAVs",async()=>{
  const {endingTiming,voiceTracks}=await import("../src/reel/narration.js");
  const {practiceTracks}=await import("../src/reel/narration.js");
  const cut=endingTiming("Midnight");
  const renamed=voiceTracks(endingTiming("AD")).map(([,track],i)=>[new URL("https://example.org/assets/"+i+".wav"),track]);
  const cues=practiceTracks(cut,renamed).flatMap(([,track])=>track.cues)
    .filter(c=>c.time>=141 && c.time<181).sort((a,b)=>a.time-b.time);
  assert.deepEqual(cues.filter(c=>c.time<148).map(c=>[c.from,c.to]),[[0,4.1],[7.15,9.2]]);
  assert.deepEqual(cues.find(c=>c.from===4.68),{time:151.38,from:4.68,to:5.82});
  assert.ok(!cues.some(c=>c.time>=170 && c.time<171));
  for(const [i,c] of cues.entries())assert.ok(c.time+c.to-c.from<=(cues[i+1]?.time??181.75)+.001);
});

test("a rounded-down decoded WAV cannot introduce NaN into the following line",async()=>{
  const {mixEnding}=await import("../src/reel/music.js");
  const pcm=new Float32Array(rate);
  mixEnding(pcm,new Float32Array(rate/2-1).fill(.5),{cues:[{time:0,from:0,to:.5}]});
  assert.ok(pcm.every(Number.isFinite));
  assert.equal(pcm[rate/4],.5);
});

test("editing the lesson clock holds a landing before its pause and skips only the trimmed span",async()=>{
  const {editClock}=await import("../src/reel/clock.js");
  const clock=editClock(10,[[2,1.5],[6,-1]]);
  assert.equal(clock.duration,10.5);
  assert.equal(clock.at(2),2);
  assert.deepEqual(clock.source(3),{time:2,paused:true});
  assert.deepEqual(clock.source(3.5),{time:2});
  assert.equal(clock.at(7),7.5);
  assert.deepEqual(clock.source(7.5),{time:7});
  for(const t of [0,1.5,4.75,8,9.75])assert.equal(clock.source(clock.at(t)).time,t);
});
