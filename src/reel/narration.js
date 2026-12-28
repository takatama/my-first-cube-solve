import {withDecisions} from "./decisions.js";
import {endingVoice} from "../locales/ja.js";
import {storyDuration} from "./story.js";

// [original cue, next action]. Reuse any available lead-in before adding
// whole half-beats. Each landing belongs to the action preceding the hold.
const windows=[
  [106.5,110], [110.5,110.5], [110.5,110.5],
  [114.5,114.5], [114.5,114.5], [114.5,115.5],
  [116,116], [118.5,120]
];

export function narrationTiming(lines,schedule=windows){
  let delay=0;
  const cues=schedule.map(([start,at,line],i)=>{
    const [from,to,title]=lines[line??i];
    const time=start+delay,hold=at+delay;
    const extra=Math.max(0,Math.ceil((time+to-from+.5-hold)*2)/2);
    delay+=extra;
    return {time,from,to,title,at,hold,extra};
  });
  return {
    duration:storyDuration+delay,
    cues,
    landing(t){
      return cues.reduce((time,c)=>c.at<t?time+c.extra:time,t);
    },
    frame(time){
      const cue=cues.findLast(c=>c.time<=time);
      if(!cue || time>=cue.hold+cue.extra){
        const elapsed=cue?cue.hold+cue.extra-cue.at:0;
        return {t:time-elapsed};
      }
      const t=cue.at+Math.min(0,time-cue.hold);
      const title=cue.extra===0 && time>=cue.time+cue.to-cue.from?undefined:cue.title;
      return {t,title,holding:time>=cue.hold,progress:(time-cue.time)/(cue.hold+cue.extra-cue.time)};
    }
  };
}
export const spokenEnding=narrationTiming(endingVoice);

// Give reassurance after the third turn has disturbed the top, then confirm
// the landing. Reuse both recordings without adding a pause during the moves.
const overlap=windows.slice();
overlap[3]=[111.25,114.5,4];
overlap[4]=[114.5,114.5,3];
const overlappingEnding=narrationTiming(endingVoice,overlap);
const decisions=withDecisions(overlappingEnding);
const slots=withDecisions(overlappingEnding,"I");
const review=withDecisions(overlappingEnding,"J");
const setup=withDecisions(overlappingEnding,"K");
const direct=withDecisions(overlappingEnding,"L");
const focus=withDecisions(overlappingEnding,"M");
const goals=withDecisions(overlappingEnding,"N");
const fixed=withDecisions(overlappingEnding,"O");
// Q lets the Japanese rule finish at natural speed before finding the corner.
const ruleSeconds=6.5;
function withRule(trial,base=overlappingEnding){
  const timing=withDecisions(base,trial,ruleSeconds);
  timing.rule={
    cues:[{time:timing.landing(94.5)+.1,from:0,to:6.32}],
    extra:ruleSeconds-2.5
  };
  return timing;
}
const spokenRule=withRule("O"),matches=withRule("S");
const alignment=withRule("T");
alignment.align={cues:[{time:alignment.landing(94.5)+ruleSeconds+.2,from:0,to:9.88}]};
// Keep T's visual clock and cue indices. Start reassurance on beat one
// of the first right-hand set after the bottom edges are aligned.
const firstSet=alignment.landing(96.25)-.25;
const early={...alignment,cues:alignment.cues.map((cue,i)=>i===3?{...cue,time:firstSet}:cue)};
// V uses the new recording for the two transitions while retaining the
// original corner instructions and the early reassurance on their own track.
const finishLines=endingVoice.slice();
finishLines[0]=[13.25,18.05,"下の角の向き"];
finishLines[7]=[18.55,23.78,"辺とセンターを合わせる"];
const schedule=overlap.slice();
schedule[0]=[105,110];
schedule[7]=[119,120];
const guidedFinish=withRule("V",narrationTiming(finishLines,schedule));
guidedFinish.align=alignment.align;
guidedFinish.cues[3].time=firstSet;
guidedFinish.ending={cues:guidedFinish.cues.slice(1,7)};
guidedFinish.finish={cues:[
  {time:guidedFinish.landing(101)+.1,from:0,to:7.65},
  {time:guidedFinish.landing(102)+.05,from:8.3,to:12.85},
  guidedFinish.cues[0],guidedFinish.cues[7]
]};
export function endingTiming(trial){
  if(trial==="V")return guidedFinish;
  if(trial==="U")return early;
  if(trial==="T")return alignment;
  if(trial==="S")return matches;
  if(trial==="Q" || trial==="R")return spokenRule;
  if(trial==="O" || trial==="P")return fixed;
  if(trial==="N")return goals;
  if(trial==="M")return focus;
  if(trial==="L")return direct;
  if(trial==="K")return setup;
  if(trial==="J")return review;
  if(trial==="I")return slots;
  if(trial==="H")return decisions;
  return trial==="F" || trial==="G"?overlappingEnding:trial==="E"?spokenEnding:null;
}
