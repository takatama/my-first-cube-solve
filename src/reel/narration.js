import {daisy,later} from "./timing.js";
export {defaultTrial,endingTiming,narrationTiming,spokenEnding} from "./timing.js";

// Each line is trimmed independently so the four demonstration beats
// can play in the gaps. Keep the hook and first challenge in both cuts.
export function practiceTracks(cut,tracks){
  const {at,duration}=cut;
  const lines=[
    ...cut.hook?[[.05,0,1.96],[3.32,2.26,4.6]]:[],
    [at(18),5.38,8.12],[at(21.6),8.86,12.9],
    [at(26.7),13.55,17.28],[at(30.5),17.8,21.06],
    [at(32.5)+.1,21.63,25.99],[at(33.9)+.75,26.68,29.05],
    [at(91.5),30.87,33.05],[at(95.8),33.62,36.08],
    [at(101.65),36.65,39.28],[at(106.55),39.88,43.5],
    [at(147.65),44,47.56],
    [at(171.5),48.1,50.13],[at(172.5)+.1,50.4,52.55],[at(173)+.1,52.8,54.64],
    [at(209.25),55.15,60.09],[at(269)+.67,60.62,62.47]
  ];
  const cues=lines.filter(([time])=>time<duration).map(([time,from,to])=>({time,from,to}));
  const result=[[new URL("./practice-ja.wav",import.meta.url),{cues}]];
  for(const [url,track] of tracks){
    let lines=track.cues;
    if(cut.midnight && track.kind==="bridge"){
      // Join two complete phrases at the original breaths.
      const [intro]=lines;
      lines=[{...intro,to:4.1},{...intro,time:intro.time+4.65,from:7.15}];
    }
    if(cut.midnight && track.kind==="cross"){
      // The title gives the condition. Keep “右の４手” after the breath.
      const [lift,...rest]=lines;
      lines=[{...lift,from:4.68},...rest];
    }
    if(cut.midnight && track.kind==="pickup")lines=lines.slice(0,2);
    const shifted=lines.map(c=>({...c,time:at(c.time)})).filter(c=>c.time<duration);
    if(shifted.length)result.push([url,{cues:shifted}]);
  }
  if(!cut.short){
    const guidance=[
      [87.55,0,2.22],[89,2.61,4.49],
      [110.9,5.03,7.9],[112.3,8.43,12.1],
      [115.55,12.62,16.2],
      [188.25,16.58,18.8]
    ];
    result.push([new URL("./pairs-ja.wav",import.meta.url),{
      cues:guidance.map(([time,from,to])=>({time:at(time),from,to}))
    }]);
  }
  return result;
}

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
