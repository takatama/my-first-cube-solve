export const camera=[[33,27],[-33,27],[33,-27],[-33,-27],[147,27],[-147,27],[147,-27],[-147,-27]];

export function initialView({focus,step,tokens,view:fixed},start,moves){
  if(fixed!=null)return fixed;
  const pos=focus[0]?.length>1?start.locate(focus[0]):"";
  let view=(pos.includes("B")?4:0)+(pos.includes("L")?1:0)+(pos.includes("D")?2:0);
  if(moves[0]?.hand)view=(moves[0].hand.left?1:0)+(step>=6?2:0);
  if(step===5 || tokens[0]==="F2")view=0;
  return view;
}
