import {pieceAttention} from "../visual/cube.js";
import {guidePractice} from "./practice.js";
import {liftExample,slotExample,pairExample,pickupExample,guideDecision,guideSpare} from "./decisions.js";
import {endingTitles,minimalEndingTitle} from "../locales/ja.js";
import {pieceTrace} from "../engine/geometry.js";
import {ease} from "../visual/ease.js";
import {story} from "./story.js";
import {endingTiming} from "./timing.js";

const yellowLift=pieceTrace({sourceSticker:["LF","F"],moves:["L'"]});
// Check the gap above the yellow edge before and after U. This is
// a clearance preview, not the path of the entire four-move sequence.
function previewGap(state,t,lesson){
  if(t<75.5 && lesson==null)return;
  const before=t===75;
  const age=t-(before?75:75.5)+(lesson??0);
  const duration=before?2:.85;
  if(!before && lesson!=null && lesson<1.05){
    // Keep the same angle through both previews, then frame the left side.
    state.camera[0]=-45+33*ease((lesson-.6)/.45);
    if(lesson<.6)state.choice=null;
  }
  if(age>=duration)return;
  state.guide={
    lift:yellowLift,blocked:state.cube.sticker("UL","U")==="Y",
    progress:ease(age/(before ? .5 : .32)),
    opacity:ease(age/.1)*ease((duration-age)/.15)
  };
}

// Keep the two shared colors below the cube. The white sticker is tracked
// on the board. Use the same landings as the taps, even on a direct seek.
const pairCues=[
  {from:45.5,colors:"GO",join:48},
  {from:87.5,colors:"OB",join:57.25},
  {from:101.5,colors:"BR",join:68}
];

function pairAt(cut,elapsed){
  const i=pairCues.findLastIndex(pair=>elapsed>=cut.at(pair.from));
  if(i<0)return;
  const {colors,join}=pairCues[i];
  return {index:i,colors,age:elapsed-cut.goals[2+i],hit:elapsed-cut.landing(join)};
}

function guideDaisy(state,time){
  const corner=state.cube.piece("ULF"),edge=state.cube.piece("LF");
  const choosing=time>=3.3 && time<6.6;
  const goal=time>=13;
  state.title=time<3.3?"黄色の真ん中を上に":choosing?"白いピース、どっち？":
    time<8.9?"角は３色":!goal?"探すのは２色の辺":"黄色の周りに白４つ";
  state.hint=time>=8.9 && !goal?"白と、もう１色":null;
  // Face the seam shared by the two candidates, then rejoin the original orbit.
  const u=Math.max(0,(time-13.3)/2.2),pan=ease(u);
  // Match the original camera velocity (12, 6 degrees/s) at the cut.
  const tangent=2.2*u*u*(u-1);
  state.camera=[-42+73*pan+12*tangent,14+20*ease(time/1.8)-6*pan+6*tangent];
  if(time<1.5)return;
  const pieces=time<3.3?[state.cube.center("U")]:choosing?[corner,edge]:[time<8.9?corner:edge];
  state.attention=pieceAttention(state.cube,pieces);
  state.emphasis=ease((time-1.5)/.35)*(1-pan);
  if(time>=9.8)state.ring={pieces:["BW"],color:"W"};
}

function comparison({examples:age,slots,pairs,dimOthers},trial,night){
  const source=trial==="O" || trial==="P"?"N":trial;
  const offset=night?8*(1-ease((age-(slots?3:0))/.24)):0;
  const labels=!(pairs && age<1.5 || slots && age<(trial!=="I"?4.5:5));
  const sides=[true,false].map(left=>{
    if(pairs)return {...pairExample(left,age,source),dimOthers};
    if(slots)return {...slotExample(left,age,source==="M"?"L":source),dimOthers,
      outline:age<5.5 || age>=6.5?age<5.5:null};
    return {...liftExample(left,age,trial),focus:ease((age-3)/.3)};
  });
  return {sides,labels,offset};
}

export function lessonFrame(time,trial){
  const contrast=trial==="D1b";
  const night=trial==="Midnight",dark=night || trial==="Teal";
  const cut=endingTiming(trial);
  if(dark)trial="D1d";
  const preview=["D1a","D1b","D1c","D1d"].includes(trial) ? trial : null;
  const source=cut?.source?.(time),elapsed=time;
  if(source){trial="AD";time=source.time;}
  const timing=source?endingTiming("AD"):cut;
  const intro=timing?.intro && time<1.5+timing.lead;
  const finish=!!timing?.finish,align=!!timing?.align,matches=align || trial==="S",simple=trial==="R" || matches;
  const {t,title,holding,progress,lesson,pickup}=timing?.frame(time)??{t:time};
  const columns=trial==="AC" || trial==="AD",pickupOnly=trial==="AB";
  if(timing?.rule)trial="P";
  const decisions=["H","I","J","K","L","M","N","O","P"].includes(trial);
  const compact=(trial==="G" || decisions) && t>=106 && t<124.5;
  const state=pickup!=null?pickupExample(pickup,night):story(t);
  const rule=timing?.rule && t===94.5 && lesson!=null;
  if(decisions && pickup==null)guideDecision(state,t,rule?Math.max(0,lesson-timing.rule.extra):lesson,finish?"V":align?"T":matches?"S":trial);
  if(timing?.spare && pickup==null)guideSpare(state,t,lesson,timing.spareSeconds,timing.bridge);
  if(timing?.pickup && t===73.75 && lesson>=5.25){
    // Keep the blue/yellow edge at the same screen position across the cut.
    state.camera[0]=31+14*ease(lesson-5.25);
    state.task="本編に戻る";
  }
  if(timing?.slot && t>=42 && t<43.25){
    // Show the decision before the four beat markers take over.
    const elapsed=lesson??1+t-42;
    state.choice={left:true,progress:ease((elapsed-.9)/.4)};
  }
  if(simple && t>=75 && t<=75.75)previewGap(state,t,lesson);
  if(rule && state.limit==="both"){
    state.title=lesson<2.25?"持ち替えない":"使うのはこの２つ";
    // Indicate the named move without locking either option during the rule.
    if(lesson>=2.45 && lesson<5.35)state.previewMove=lesson<4.25?"bottom":"right";
  }
  const short=compact || t>=106 && t<121 && ["B","C","D","E","F"].includes(trial);
  if(short){
    state.title=compact?minimalEndingTitle(t,time,timing.cues):title??endingTitles.findLast(([at])=>at<=t)[1];
    state.hint=null;
  }
  if(holding){
    state.token=state.hand=null;
    state.cue=0;
    // Keep attention on the corner while the instruction is spoken.
    if(t===110.5 || t===116 || t===114.5){
      state.attention={cornerOnly:true,bright:["DFR:D","DFR:F","DFR:R","D:D"]};
      const focus=Math.sin(Math.PI*progress)**2;
      state.emphasis=.55*focus;
      if(!state.limit)state.camera=[45,-29-11*focus];
    }
  }
  if(state.limit && t>=106 && t<110)state.title="下の角が残り２つ";
  if(trial==="P" && state.limit && t>=110){
    // Cue the next bottom turn as the voice names it, including spoken holds.
    if(t<110.5)state.title="右手前へ";
    if(time>=timing.cues[5].time && t<116){
      state.title="次の角を右手前へ";
      state.limit="bottom";
    }
    if(time>=timing.cues[7].time)state.limit="bottom";
  }
  if(finish && t>=106 && t<121){
    if(t>=118 && t<119)state.title="黄色がそろった！";
    if(t>=119){
      const compare=time>=timing.cues[7].time+2.4;
      state.title=compare?"辺とセンターを合わせる":"最後は下段だけ";
      if(!compare)state.attention=null;
    }
  }
  if(intro)guideDaisy(state,time);
  else if(timing?.intro && t<4.75){
    state.hint=null;
    state.title=t<3.6?"白い辺を上へ":"次の白い辺は？";
    if(t<2)state.ring={pieces:["BW"],color:"W"};
  }
  if(source)guidePractice(state,source,elapsed,night);
  if(night && state.step===6 && source.time===211.49)state.title="黄色が下を向くまで";
  if(night && state.step===7 && state.limit==="right" && source.time>=241 && t<118)state.title="黄色が下を向くまで";
  const aside=columns ? state.examples!=null || pickup!=null : pickupOnly && pickup!=null;
  const compactHeader=compact && !source;

  state.matte=night || state.step===3 ? preview : null;
  if(state.matte && contrast){
    // Fade around each pair on the story clock, independent of narration holds.
    const [start,end]=t<54 ? [31.5,53.25] : t<60 ? [54.5,58.5] : [62.25,69.25];
    state.dimOthers=aside ? 1 : ease(Math.min(t-start,end-t)/.25);
  }
  if(state.matte && state.matte!=="D1d" && state.insertReady)state.inSlot=true;
  if(night && state.step===3){
    state.pair=pairAt(cut,elapsed);
    for(const start of [34.5,44]){
      const age=t-start;
      if(age>=-.75 && age<4.46)state.rhythm={age,left:start===44};
    }
  }
  if(state.examples!=null)state.review=comparison(state,trial,night);
  return {state,trial,night,dark,goals:cut?.goals,elapsed,aside,compactHeader,compact,
    short,align,simple,opening:t<1.5 || source?.hook,teaser:cut?.short,
    task:source?null:state.task,pickup:pickup!=null,showHand:t>=50,
    flower:timing?.intro?time>=13 && t<3.6?time-13:null:t<1.5?t:null};
}
