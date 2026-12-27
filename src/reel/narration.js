import {endingVoice} from "../locales/ja.js";
import {storyDuration} from "./story.js";

// [original cue, next action]. Reuse any available lead-in before adding
// whole half-beats. Each landing belongs to the action preceding the hold.
const windows=[
  [106.5,110], [110.5,110.5], [110.5,110.5],
  [114.5,114.5], [114.5,114.5], [114.5,115.5],
  [116,116], [118.5,120]
];

export function narrationTiming(lines){
  let delay=0;
  const cues=windows.map(([start,at],i)=>{
    const [from,to,title]=lines[i];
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
      return {t,title:cue.title,holding:time>=cue.hold,progress:(time-cue.time)/(cue.hold+cue.extra-cue.time)};
    }
  };
}
export const spokenEnding=narrationTiming(endingVoice);
