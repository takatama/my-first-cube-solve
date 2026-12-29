import {ease} from "../src/visual/ease.js";
export const camera=[[33,27],[-33,27],[33,-27],[-33,-27],[147,27],[-147,27],[147,-27],[-147,-27]];

export function initialView({focus,step,tokens,view:fixed},start,moves){
  if(fixed!=null)return fixed;
  const pos=focus[0]?.length>1?start.locate(focus[0]):"";
  let view=(pos.includes("B")?4:0)+(pos.includes("L")?1:0)+(pos.includes("D")?2:0);
  if(moves[0]?.hand)view=(moves[0].hand.left?1:0)+(step>=6?2:0);
  if(step===5 || tokens[0]==="F2")view=0;
  return view;
}

// Visit the back left and back right first. Finish at the first working slot.
export function tourAngle(t){
  const first=ease((t-.13)/.27),second=ease((t-.55)/.3);
  return [-147-66*first-114*second,27];
}

// Hold on the result of the first hand, then give the regrip its own beat.
export function splitPosition(ms){
  const hand=t=>Math.max(0,Math.min(4,t/370));
  return hand(ms)+Math.max(0,Math.min(1,(ms-2380)/900))+hand(ms-3950);
}
