// Keep the four landings on one clock. Carry sub-frame overshoot to the next
// move, but never jump over a beat after a browser stall or a background tab.
export function advance(move,mode,progress,elapsed,speed){
  const grouped=mode==="group";
  const duration=grouped?250:(move.first?1700:1050)+(move.token.endsWith("2")?270:0);
  const value=progress+Math.max(0,Math.min(100,elapsed))*speed/duration;
  if(value<1-1e-9)return {progress:value,landed:false};
  const stop=mode==="one" || grouped && move.hand.beat===3;
  return {progress:grouped&&!stop?Math.max(0,value-1):0,landed:true,stop};
}
