// Positive edits hold a settled frame. Negative edits remove a stationary span.
// Landing times map to the start of a hold, so taps never slip to its end.
export function editClock(end,edits,hook=0){
  const at=t=>edits.reduce((sum,[start,len])=>sum+(start<t?Math.max(start-t,len):0),hook+t);
  function source(time){
    let t=time-hook;
    for(const [start,len] of edits){
      if(t<start)break;
      if(t<start+len)return {time:start,paused:true};
      t-=len;
    }
    return {time:Math.min(Math.round(t*1e6)/1e6,end-.01)};
  }
  return {at,source,duration:at(end)};
}
