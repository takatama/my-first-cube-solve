import {practiceCut,practiceTracks} from "./practice.js";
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
function withRule(trial,base=overlappingEnding,lessons){
  const timing=withDecisions(base,trial,ruleSeconds,lessons);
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
function finishRecording(spareSeconds=0,exampleSeconds=0){
  const extra=spareSeconds+exampleSeconds;
  const timing=withRule("V",narrationTiming(finishLines,schedule),{spareSeconds,exampleSeconds});
  timing.align={cues:[{...alignment.align.cues[0],time:alignment.align.cues[0].time+extra}]};
  timing.cues[3].time=firstSet+extra;
  timing.ending={cues:timing.cues.slice(1,7)};
  timing.finish={cues:[
    {time:timing.landing(101)+.1,from:0,to:7.65},
    {time:timing.landing(102)+.05,from:8.3,to:12.85},
    timing.cues[0],timing.cues[7]
  ]};
  return timing;
}
const guidedFinish=finishRecording();
// First slot only. Cut pauses between phrases, leaving both slow sets
// clear of speech. All times are seconds on V's unchanged clock.
const firstSlot={...guidedFinish,slot:{cues:[
  [28.6,0,2.25],                   // three pairs
  [31.4,2.8,4.14], [32.85,4.7,6.8], // corner above its two colors
  [35.85,7.6,10.72],               // white down, right hand
  [44.35,11.5,12.5], [45.45,13,14.8], // orange to center
  [49.9,15.63,17.38], [51.7,18.32,19.58], // corner on the left
  [57.05,20.53,21.68], [58.28,22.45,25.82], // compare both pairs
  [62.95,26.46,27.67], [64.16,28.1,29.43], // white in front, insert
  [66.7,30.4,31.9], [69.3,32.75,35.5] // compare both insertions
].map(([time,from,to])=>({time,from,to}))}};

// Name the decision before each set, then let the four beats play.
const yellowCross={...firstSlot,cross:{cues:[
  [105.18,.68,1.85], [106.38,2.46,5.82], // right lift
  [112,6.45,8.75],                     // mirrored examples
  [116,9.5,11.43], [118.25,12.14,14.32], // clear the blocked edge
  [122.04,14.88,16.78], [125.1,17.43,18.62], // left lift
  [126.75,19.18,23.2],                 // match side colors
  [130.9,23.7,25.7], [132.95,26.27,28.82], // opposite
  [138.1,29.5,30.83],                 // look again
  [139.65,31.32,35.76], [144.23,37.32,39], // adjacent
  [148.55,39.47,41.56]
].map(([time,from,to])=>({time,from,to}))}};

// Y introduces the spare slot on the resting board. Replace “next yellow”
// with a reminder that the new edge came into that very same slot.
function withSpare(spareSeconds,bridge,exampleSeconds=0){
  const cross=yellowCross.cross.cues.filter(c=>(exampleSeconds || c.time!==116) && (!bridge || c.time>=106.25));
  return {...finishRecording(spareSeconds,exampleSeconds),slot:firstSlot.slot,spareSeconds,bridge,
    cross:{kind:"cross",cues:cross.map(c=>c.time<106.25?c:{...c,time:c.time+spareSeconds+(c.time>=116?exampleSeconds:0)})},
    spare:{cues:[
      ...bridge?[]:[{time:106.55,from:0,to:2.5},{time:109.25,from:2.9,to:5.56}],
      {time:103.1+spareSeconds,from:7.04,to:9.97},
      ...exampleSeconds?[]:[{time:115.85+spareSeconds,from:10.56,to:12.86}]
    ]}
  };
}
const spareSlot=withSpare(9);
// Z carries the three completed pairs into the spare slot before naming the goal.
const slotBridge=withSpare(11,{kind:"bridge",cues:[{time:104.5,from:0,to:9.2}]});

const noYellow=withSpare(11,slotBridge.bridge,11);
noYellow.pickup={kind:"pickup",cues:[
  {time:127.25,from:1.3,to:3.88},
  {time:130.05,from:4.84,to:8.39},
  {time:134.85,from:8.95,to:11.59}
]};

// AD pauses after the initial flip. Shift every AC track on the same clock.
const lead=14;
const later=c=>({...c,time:c.time+lead});
const daisy={...noYellow,cues:noYellow.cues.map(later),lead,duration:noYellow.duration+lead,
  landing:t=>noYellow.landing(t)+(t>1.5?lead:0),
  frame:time=>noYellow.frame(Math.max(Math.min(time,1.5),time-lead)),
  addedTurns:noYellow.addedTurns.map(turn=>({...turn,end:turn.end+lead})),
  intro:{cues:[{time:.15,from:0,to:16.21}]}
};

export const defaultTrial="Midnight";
const practice=new Map(["main","AE","AF","Midnight"].map(version=>[version,practiceCut(daisy,version)]));

// Keep browser playback and MP4 export on the same list of local recordings.
export function voiceTracks(timing){
  if(!timing)return [[new URL("./last-corners.wav",import.meta.url),null]];
  if(timing.source)return practiceTracks(timing,voiceTracks(daisy));
  const tracks=[];
  if(timing.pickup)tracks.push([new URL("./no-yellow-ja.wav",import.meta.url),timing.pickup]);
  if(timing.bridge)tracks.push([new URL("./bridge-ja.wav",import.meta.url),timing.bridge]);
  if(timing.spare)tracks.push([new URL("./spare-ja.wav",import.meta.url),timing.spare]);
  if(timing.cross)tracks.push([new URL("./cross-ja.wav",import.meta.url),timing.cross]);
  if(timing.slot)tracks.push([new URL("./slot-ja.wav",import.meta.url),timing.slot]);
  if(timing.rule)tracks.push([new URL("./rule-ja.wav",import.meta.url),timing.rule]);
  if(timing.align)tracks.push([new URL("./align-ja.wav",import.meta.url),timing.align]);
  if(timing.finish)tracks.push([new URL("./finish-ja.wav",import.meta.url),timing.finish]);
  tracks.push([new URL("./ending-ja.wav",import.meta.url),timing.ending??timing]);
  if(!timing.intro)return tracks;
  const shifted=tracks.map(([url,track])=>[url,{kind:track.kind,cues:track.cues.map(later)}]);
  return [[new URL("./daisy-ja.wav",import.meta.url),timing.intro],...shifted];
}

export function endingTiming(trial){
  if(["D1a","D1b","D1c","D1d","Teal"].includes(trial))return practice.get("main");
  if(practice.has(trial))return practice.get(trial);
  if(trial==="AD")return daisy;
  if(["AA","AB","AC"].includes(trial))return noYellow;
  if(trial==="Z")return slotBridge;
  if(trial==="Y")return spareSlot;
  if(trial==="X")return yellowCross;
  if(trial==="W")return firstSlot;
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
