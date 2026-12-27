import {Cube,IS,MIRIS} from "../../src/engine/cube.js";
import {observation} from "../../src/trainer/fixtures.js";

export const yellowStart=44, yellowEnd=52.5, sidesStart=55, cornersStart=71, finalStart=88.5, scoreDuration=107.5;
const movie=observation(4);
const landings=[1.5,2.5,3,3.5,4,4.5,5,8,8.5,9,10,10.5,11];
export const goals=movie.stages.slice(0,2).map(stage=>landings[stage.end-1]);
let cube=movie.cube;
export const shots=movie.moves.slice(0,movie.stages[1].end).map((token,i)=>{
  const end=landings[i],start=end-(i===0?.72:token.endsWith("2")?.43:.34);
  const shot={token,start,end,cube};
  cube=cube.turn(token);
  return shot;
});
export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
// Time, azimuth and elevation. Framing is shared by all steps.
const keys=[[0,-42,14],[1.5,31,28],[3,43,36],[4.6,134,39],
  [5.45,136,55],[6.1,136,55],[7.4,31,26],[8,30,19],
  [9,58,10],[10,150,-19],[11,227,-33],[12,226,-56],[14,209,-49]];
// Orbit only while the board is resting. Take both endpoints from the
// adjacent scenes so a framing adjustment cannot reopen a cut.
function enterStep(state,from,elapsed,length){
  const mix=ease(elapsed/length);
  state.camera=from.camera.map((v,i)=>v+(state.camera[i]-v)*mix);
  state.transition={from,mix};
  return state;
}

export function scene(t){
  if(t>=finalStart)return finalScene(t);
  if(t>=cornersStart)return cornersScene(t);
  if(t>=sidesStart){
    const state=sidesScene(t);
    return t<sidesStart+1 ? enterStep(state,yellowScene(sidesStart),t-sidesStart,1) : state;
  }
  if(t>=yellowStart){
    const state=yellowScene(t);
    return t<yellowStart+.8 ? enterStep(state,handsScene(yellowStart),t-yellowStart,.8) : state;
  }
  if(t>=14)return handsScene(t);
  const shot=shots.find(s=>t<s.end);
  const i=keys.findLastIndex(k=>k[0]<=t);
  const a=keys[i],b=keys[i+1]??a;
  const camera=a.slice(1).map((v,j)=>v+(b[j+1]-v)*ease((t-a[0])/(b[0]-a[0]||1)));
  return {cube:shot?.cube??cube,token:shot?.token,
    fraction:shot?ease((t-shot.start)/(shot.end-shot.start)):0,
    camera,count:goals.filter(at=>at<=t).length};
}

// The two demonstrations each start from their own yellow-up cube.
// Step 3 resumes the observation including every setup move and regrip.
const start3=movie.stages[2].start;
const continuation=movie.moves.slice(start3,movie.stages[2].end);
const sections=[
  {at:14,base:new Cube().turn("x2"),moves:IS},
  {at:17,base:new Cube().turn("x2"),moves:MIRIS}
];
// Keep the original order. Accelerate only after the first pair is complete.
for(const [at,from,to] of [[22,0,16],[32,16,30],[37,30,continuation.length]]){
  sections.push({at,base:cube.apply(continuation.slice(0,from)),moves:continuation.slice(from,to)});
}
// Count complete, adjacent sequences only within one uninterrupted section.
export function handGroups(moves){
  const hands=Array(moves.length).fill(null);
  for(let i=0;i<moves.length;){
    const matches=seq=>seq.every((token,k)=>moves[i+k]===token);
    const seq=[IS,MIRIS].find(matches);
    if(!seq){i++;continue}
    const start=i;
    while(matches(seq))i+=seq.length;
    const repeats=(i-start)/seq.length;
    for(let j=start;j<i;j++)hands[j]={
      left:seq===MIRIS,beat:(j-start)%seq.length,repeats,
      remaining:repeats-Math.floor((j-start)/seq.length)
    };
  }
  return hands;
}

export const beats=sections.flatMap(({at,base,moves})=>{
  const hands=handGroups(moves);
  return moves.map((token,i)=>{
    const hand=hands[i];
    const before=base;
    const length=at<32 ? .5 : at<37 || [0,13,18].includes(i) ? .25 : .1875;
    const end=at+length;
    base=base.turn(token);
    const shot={at,end,token,hand,before,after:base};
    at=end;
    return shot;
  });
});

export const slotTimes=[20,30,35.5,41.5];
const resumes=[22,32,37,Infinity];
const slotAngle=20;
const slotCamera=side=>[side*slotAngle,24];

function handsScene(t){
  const demo=t<20;
  const milestone=slotTimes.findIndex((at,i)=>t>=at && t<resumes[i]);
  const shot=beats.findLast(b=>b.at<=t);
  const count=t>=slotTimes[3]?3:2;
  if(milestone>=0){
    const left=milestone>=2;
    // The next slot is on the other side of the same front face. Cross
    // over on the still board, after the outline and before the U' turn.
    if(milestone===2 && t>=resumes[2]-.5){
      const progress=ease(1+(t-resumes[2])*2);
      return {cube:shot.after,count,fraction:0,slotCaption:milestone,
        camera:slotCamera(2*progress-1)};
    }
    return {cube:milestone===0?cube:shot.after,count,fraction:0,
      camera:slotCamera(left?-1:1),
      slot:{index:milestone,edge:left?"LF":"FR"}};
  }
  const active=t<shot.end;
  const length=shot.end-shot.at;
  const regrip=shot.token.startsWith("y");
  const motion=regrip?length:length===.5?.25:length*.89;
  const fraction=ease(1+(t-shot.end)/motion);
  // During a grip change, interpolate between the adjacent four-move
  // groups in lockstep with the cube. Same-handed groups keep one view.
  let side=shot.hand?.left?-1:1;
  if(regrip){
    const from=beats.findLast(b=>b.end<=shot.at && b.hand)?.hand.left?-1:1;
    const to=beats.find(b=>b.at>=shot.end && b.hand)?.hand.left?-1:1;
    side=from+(to-from)*fraction;
  }
  const camera=demo?[shot.hand.left?-36:36,30]:slotCamera(side);
  return {cube:active?shot.before:shot.after,token:active?shot.token:null,
    fraction:active?fraction:0,count,camera,demo,
    hand:(active||demo)?shot.hand:null,beatProgress:(t-shot.at)/length,left:t>=17,
    cue:demo && active ? ease((t-shot.at)/.08)*(1-ease(fraction/.85)) : 0};
}

// Follow the only yellow edge facing sideways when the three slots are done.
const yellowBase=beats.at(-1).after;
const yellowTarget=yellowBase.piece("UR");
const stage=movie.stages[3];
const moves=movie.moves.slice(stage.start,stage.end);
const groups=handGroups(moves);
const yellowTurns=moves.map((token,i)=>({
  token,hand:groups[i],length:.5,before:yellowBase.apply(moves.slice(0,i)),
  at:45.5+i*.5+(i>=4?1:0)+(i>=6?1:0)
}));
const yellowGrip=yellowTurns.find(turn=>turn.token==="y");
const yellowResult=yellowBase.apply(moves);
function yellowScene(t){
  const next=yellowTurns.find(b=>t<b.at+b.length);
  const active=next && t>=next.at;
  // Rotate the grip and camera together so the tracked sticker stays
  // anchored. Only face turns have a lead-in before the motion starts.
  const orbit=ease((t-yellowGrip.at)/.5);
  const fraction=!active ? 0 : next===yellowGrip ? orbit : ease((t-next.at-.16)/.34);
  const inSlot=t>=47.5 && t<yellowGrip.at;
  const lower=ease((t-46.5)/1);
  const rise=ease((t-51)/1.5);
  return {yellow:true,target:next?yellowTarget:null,inSlot,
    count:t>=yellowEnd?4:3,cube:next?.before??yellowResult,
    token:active?next.token:null,fraction,hand:active?next.hand:null,
    camera:[48-3*lower-90*orbit,35-12*lower+10*orbit+24*rise]};
}

// Compare the same two pairs of centers before and after the positioning moves.
const sidesStage=movie.stages[4];
const sideMoves=movie.moves.slice(sidesStage.start,sidesStage.end);
const sideHands=handGroups(sideMoves);
let sideBoard=yellowResult,sideEnd=60;
const sideTurns=sideMoves.map((token,i)=>{
  const hand=sideHands[i],length=hand ? .25 : .5;
  const turn={token,hand,before:sideBoard,at:sideEnd,length};
  sideBoard=sideBoard.turn(token);
  sideEnd+=length;
  return turn;
});
function sidesScene(t){
  const next=sideTurns.find(b=>t<b.at+b.length);
  const active=next && t>=next.at;
  const done=t>=sideEnd;
  const progress=active?(t-next.at)/next.length:0;
  let yaw=45,caption="";
  if(t<60){
    yaw+=180*ease((t-57)/.85)-180*ease((t-59.25)/.75);
    caption=t<57.4?"緑はぴったり。隣は？":"赤とオレンジが逆だ！";
  }else if(done){
    yaw=135+180*ease((t-sideEnd-2)/.85);
    caption=t<sideEnd+2.4?"横の色がそろった！":"反対側もぴったり！";
  }else{
    yaw+=90*ease((t-sideEnd+.5)/.5);
  }
  return {sides:true,compareSides:!active,caption,cube:next?.before??sideBoard,count:done?5:4,
    camera:[yaw,28],token:active?next.token:null,hand:active?next.hand:null,
    fraction:ease((progress-.12)/.88),beatProgress:progress};
}

// Step 6 storyboard. Only the camera moves between the three solved views.
const cornerStart=movie.stages[5].start;
const cornerBoard=n=>sideBoard.apply(movie.moves.slice(cornerStart,cornerStart+n));
const before=cornerBoard(2),after=cornerBoard(28);
export const cornerStills=[
  [before,"DFR",45,-29,"白・緑・赤の角を上へ"],
  [after,"UFR",45,29,"１つ目、上に入った！"],
  [after,"DFR",45,-29,"２つ目、真下も！"],
  [after,"DLF",-45,-29,"３つ目、隣もそろった！"]
].map(([cube,corner,yaw,pitch,caption])=>({cube,corner,camera:[yaw,pitch],caption,fraction:0,count:cube===after?6:5}));

// The observation groups all remaining turns together. Stop at six solved
// corners, before the last two are oriented by the remaining 27 moves.
const cornerMoves=movie.moves.slice(cornerStart,cornerStart+28);
const cornerHands=handGroups(cornerMoves);
let cornerTime=cornersStart;
const cornerTurns=cornerMoves.map((token,i)=>{
  if(i===2)cornerTime+=2.5;
  const hand=cornerHands[i],length=i===0 ? 1 : hand ? .25 : .5;
  const turn={token,hand,at:cornerTime,length,cube:cornerBoard(i)};
  cornerTime+=length;
  return turn;
});

function cornersScene(t){
  const next=cornerTurns.find(turn=>t<turn.at+turn.length);
  if(!next){
    const elapsed=t-cornerTime;
    const view=elapsed<1.9 ? 1 : elapsed<3.9 ? 2 : 3;
    const yaw=45-90*ease((elapsed-3.55)/.7);
    const pitch=29-58*ease((elapsed-1.55)/.7);
    // Reveal the progress once, keeping it steady while the camera moves.
    const matchStrength=ease((elapsed-.35)/.5)*ease((finalStart-t)/.5);
    return {...cornerStills[view],camera:[yaw,pitch],showMatchingStickers:true,matchStrength};
  }
  if(t<next.at)return cornerStills[0];
  const {token,hand,cube,at,length}=next;
  const progress=(t-at)/length;
  const yaw=-45+90*ease((t-cornersStart)/1.5);
  const pitch=28-57*ease((t-cornersStart)/1.5)+58*ease((t-75)/.9);
  const caption=hand ? "" : t<75 ? "白を上に持ち替えよう" :
    token==="D" ? "下の段を回そう" : "下の段を戻そう";
  return {token,hand,cube,caption,beatProgress:progress,count:5,
    camera:[yaw,pitch],fraction:ease((progress-.12)/.88)};
}

// Keep the two twists in the same solve. Pause on the solid yellow face
// before the last D2 aligns its side colors with their centers.
const finalMoves=movie.moves.slice(cornerStart+cornerMoves.length);
const finalHands=handGroups(finalMoves);
let finalTime=92.5,finalBoard=after;
const finalTurns=finalMoves.map((token,i)=>{
  const hand=finalHands[i],length=hand ? .25 : token==="D2" ? 1 : .5;
  if(token==="D2")finalTime+=1.5;
  const turn={token,hand,cube:finalBoard,at:finalTime,length};
  finalTime+=length;
  finalBoard=finalBoard.turn(token);
  return turn;
});

function finalScene(t){
  const base={final:true,count:6,fraction:0};
  if(t<finalTurns[0].at){
    const first=t<90.5;
    const yaw=-45-90*ease((t-finalStart)/.65)-90*ease((t-90.15)/.7);
    return {...base,cube:after,corner:first?"DBL":"DRB",camera:[yaw,-29],
      caption:first?"黄色が横を向いてる":"こっちも横向き！"};
  }
  const next=finalTurns.find(turn=>t<turn.at+turn.length);
  if(!next){
    const age=t-finalTime,orbit=ease((age-1.4)/1.7);
    return {...base,count:7,cube:finalBoard,clearAge:age,
      camera:[45+180*orbit,-29+58*orbit],caption:"６面そろった！"};
  }
  const {token,hand,cube,at,length}=next;
  const progress=clamp((t-at)/length);
  const yaw=135-90*ease((t-92.5)/.5);
  const pitch=-29+58*ease((t-92.5)/.75)-58*ease((t-99.5)/.7);
  return {...base,cube,token:t<at?null:token,hand,beatProgress:progress,
    fraction:ease((progress-.12)/.88),camera:[yaw,pitch],
    caption:hand?"":token!=="D2"?"下の段を回そう":t<at?"黄色はそろった。横は？":"下の段を半回転！"};
}

// First-slot storyboard. Freeze the real board before each next turn.
export const slotViews=[
  {time:24.5,name:"下の段",caption:"下の段で２色がそろった！",bright:["DF:F","DFR:F","DFR:R","DR:R"]},
  {time:25.5,name:"辺を合わせる",caption:"この２つをペアに！",pairRings:["UF:F","DLF:F"],
    bright:["UF:F","UF:U","F:F","L:L","DLF:F","DLF:L"]},
  {time:27.5,name:"ペア",caption:"辺と角が上でペアに！",bright:["ULF:U","ULF:F","ULF:L","UF:U","UF:F"]},
  {time:28,name:"入れる",caption:"白を手前に。枠は右",bright:["UFR:U","UFR:F","UFR:R","UR:U","UR:R","F:F","R:R"]}
];

// Play the existing score unchanged between holds. The later pairs approach
// from the other side. Keep the second pair's two consecutive sets together.
const insertLeft=["ULF:U","ULF:F","ULF:L","UL:U","UL:L","F:F","L:L"];
export const slotHolds=[
  ...slotViews.map((view,i)=>({...view,length:i%2?2:1.5})),
  {time:34.5,length:1,caption:"白を手前に。枠は左",bright:insertLeft},
  {time:39.75,length:1,caption:"青を縦に。枠は右",bright:["UF:F","UF:U","F:F","R:R","DFR:F","DFR:R"]},
  {time:40.75,length:1,caption:"白を手前に。枠は左",bright:insertLeft}
];
export const duration=slotHolds.reduce((t,view)=>t+view.length,scoreDuration);

export function playback(t){
  for(const view of slotHolds){
    if(t<view.time)break;
    const elapsed=t-view.time;
    if(elapsed<view.length){
      const state=scene(view.time);
      const weight=ease(Math.min(elapsed,view.length-elapsed)/.2);
      state.attention=view;
      state.emphasis=weight;
      return {time:view.time,state};
    }
    t-=view.length;
  }
  return {time:t,state:scene(t)};
}

// A landing at the start of a hold is heard before that hold. Exclude the
// two standalone demonstrations, which the main cut never visits.
export const solutionTurns=[
  ...beats.filter(b=>b.at>=slotTimes[0]),
  ...yellowTurns,...sideTurns,...cornerTurns,...finalTurns
].map(({token,hand,end,at,length})=>{
  const landing=end??at+length;
  const delay=slotHolds.reduce((sum,h)=>sum+(h.time<landing?h.length:0),0);
  return {token,hand,end:landing+delay};
});
