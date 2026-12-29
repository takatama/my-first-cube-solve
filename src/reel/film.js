import {story,storyDuration} from "./story.js";
import {lessonFrame} from "./director.js";
import {defaultTrial,endingTiming,voiceTracks} from "./narration.js";
import {storyMusic,mixEnding} from "./music.js";

// Browser and encoder use the same frame clock, recording order and mix.
// Only load the alternative choreography when it is actually requested.
export async function loadFilm(trial=defaultTrial,edits){
  if(trial==="171")return (await import("./lessons/film171.js")).film171(edits);
  if(trial==="168")return (await import("./lessons/film168.js")).film168;
  const timing=endingTiming(trial);
  const tracks=timing || trial==="C" || trial==="D"?voiceTracks(timing):[];
  return {
    duration:timing?.duration??storyDuration,
    frame:t=>lessonFrame(t,trial),
    recordings:tracks.map(([url])=>url),
    mix(voices){
      const pcm=storyMusic(timing);
      tracks.forEach(([,schedule],i)=>mixEnding(pcm,voices[i],schedule));
      return pcm;
    },
    helpStep:trial==="AE"?t=>timing.source(t).hook?1:story(timing.frame(t).t).step:null
  };
}
