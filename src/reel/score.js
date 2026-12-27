import {Cube,IS,MIRIS} from "../engine/cube.js";
import {scramble,steps} from "./solution.js";

const yellowStart=44, yellowEnd=52.5, sidesStart=55, cornersStart=71, finalStart=88.5;
let board=new Cube().apply(scramble);
export const shots=steps[0].concat(steps[1]).map(token=>{
  const cube=board;
  board=board.turn(token);
  return {token,cube};
});
export const cross=board;
const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
function enterStep(state,from,elapsed,length){
  const mix=ease(elapsed/length);
  state.camera=from.camera.map((v,i)=>v+(state.camera[i]-v)*mix);
  state.transition={from,mix};
  return state;
}

function scene(t){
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
  return handsScene(t);
}

const continuation=steps[2];
const sections=[];
// Keep the original order. Accelerate only after the first pair is complete.
for(const [at,from,to] of [[22,0,16],[32,16,30],[37,30,continuation.length]]){
  sections.push({at,base:cross.apply(continuation.slice(0,from)),moves:continuation.slice(from,to)});
}
// Count complete, adjacent sequences only within one uninterrupted section.
function handGroups(moves){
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

const beats=sections.flatMap(({at,base,moves})=>{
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

const slotTimes=[20,30,35.5,41.5];
const resumes=[22,32,37,Infinity];
const slotAngle=20;
const slotCamera=side=>[side*slotAngle,24];

function handsScene(t){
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
    return {cube:milestone===0?cross:shot.after,count,fraction:0,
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
  const camera=slotCamera(side);
  return {cube:active?shot.before:shot.after,token:active?shot.token:null,
    fraction:active?fraction:0,count,camera,hand:active?shot.hand:null,
    beatProgress:(t-shot.at)/length,cue:0};
}
// Follow the only yellow edge facing sideways when the three slots are done.
const yellowBase=beats.at(-1).after;
const yellowTarget=yellowBase.piece("UR");
const moves=steps[3];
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
const sideMoves=steps[4];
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
  let yaw=45;
  if(t<60){
    yaw+=180*ease((t-57)/.85)-180*ease((t-59.25)/.75);
  }else if(done){
    yaw=135+180*ease((t-sideEnd-2)/.85);
  }else{
    yaw+=90*ease((t-sideEnd+.5)/.5);
  }
  return {sides:true,compareSides:!active,cube:next?.before??sideBoard,count:done?5:4,
    camera:[yaw,28],token:active?next.token:null,hand:active?next.hand:null,
    fraction:ease((progress-.12)/.88),beatProgress:progress};
}

// Step 6 storyboard. Only the camera moves between the three solved views.
const cornerMoves=steps[5];
const cornerBoard=n=>sideBoard.apply(cornerMoves.slice(0,n));
const before=cornerBoard(2),after=cornerBoard(28);
const cornerStills=[
  [before,"DFR",45,-29],
  [after,"UFR",45,29],
  [after,"DFR",45,-29],
  [after,"DLF",-45,-29]
].map(([cube,corner,yaw,pitch])=>({cube,corner,camera:[yaw,pitch],fraction:0,count:cube===after?6:5}));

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
  return {token,hand,cube,beatProgress:progress,count:5,
    camera:[yaw,pitch],fraction:ease((progress-.12)/.88)};
}

// Keep the two twists in the same solve. Pause on the solid yellow face
// before the last D2 aligns its side colors with their centers.
const finalMoves=steps[6];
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
    return {...base,cube:after,corner:first?"DBL":"DRB",camera:[yaw,-29]};
  }
  const next=finalTurns.find(turn=>t<turn.at+turn.length);
  if(!next){
    const age=t-finalTime,orbit=ease((age-1.4)/1.7);
    return {...base,count:7,cube:finalBoard,clearAge:age,
      camera:[45+180*orbit,-29+58*orbit]};
  }
  const {token,hand,cube,at,length}=next;
  const progress=clamp((t-at)/length);
  const yaw=135-90*ease((t-92.5)/.5);
  const pitch=-29+58*ease((t-92.5)/.75)-58*ease((t-99.5)/.7);
  return {...base,cube,token:t<at?null:token,hand,beatProgress:progress,
    fraction:ease((progress-.12)/.88),camera:[yaw,pitch]};
}

// First-slot storyboard. Freeze the real board before each next turn.
const slotViews=[
  {time:24.5,bright:["DF:F","DFR:F","DFR:R","DR:R"]},
  {time:25.5,pairRings:["UF:F","DLF:F"],
    bright:["UF:F","UF:U","F:F","L:L","DLF:F","DLF:L"]},
  {time:27.5,bright:["ULF:U","ULF:F","ULF:L","UF:U","UF:F"]},
  {time:28,bright:["UFR:U","UFR:F","UFR:R","UR:U","UR:R","F:F","R:R"]}
];

// Play the existing score unchanged between holds. The later pairs approach
// from the other side. Keep the second pair's two consecutive sets together.
const insertLeft=["ULF:U","ULF:F","ULF:L","UL:U","UL:L","F:F","L:L"];
const slotHolds=[
  ...slotViews.map((view,i)=>({...view,length:i%2?2:1.5})),
  {time:34.5,length:1,bright:insertLeft},
  {time:39.75,length:1,bright:["UF:F","UF:U","F:F","R:R","DFR:F","DFR:R"]},
  {time:40.75,length:1,bright:insertLeft}
];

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

export const solutionTurns=[
  ...beats,
  ...yellowTurns,...sideTurns,...cornerTurns,...finalTurns
].map(({token,hand,end,at,length})=>{
  const landing=end??at+length;
  const delay=slotHolds.reduce((sum,h)=>sum+(h.time<landing?h.length:0),0);
  return {token,hand,end:landing+delay};
});
