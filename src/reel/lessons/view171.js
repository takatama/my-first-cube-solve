import {ease} from "../../visual/ease.js";
export const camera=[[33,27],[-33,27],[33,-27],[-33,-27],[147,27],[-147,27],[147,-27],[-147,-27],[0,45]];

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

export function angularDelta(from,to){
  return [((to[0]-from[0]+540)%360)-180,to[1]-from[1]];
}

export function shotView(row,start,moves){
  const {follow,endView}=row;
  const home=initialView(row,start,moves);
  const panOnly=row.tour || (!moves.length && endView!=null);
  function angleAt(position,pan){
    const from=camera[home];
    if(row.tour)return tourAngle(pan);
    if(row.split){
      const lookLeft=ease(position-3),back=ease(position-5);
      return [33-66*(lookLeft-back),27];
    }
    if(follow){
      const span=Math.min(3,moves.length);
      return [33,27-54*ease(1+(position-moves.length)/span)];
    }
    if(endView==null)return from;
    const t=ease(panOnly||row.preview?pan:position/moves.length);
    return from.map((v,i)=>v+angularDelta(from,camera[endView])[i]*t);
  }
  const moveMs=endView!=null && Math.abs(camera[home][0]-camera[endView][0])>90?1600:moves.length>4?370:680;
  const motionMs=panOnly?(row.tour?3300:1500):moves.length*moveMs+(row.preview?2400:0);
  function sample(ms){
    const pan=row.preview?Math.max(0,Math.min(1,(ms-850)/1250)):Math.min(1,ms/(row.tour?3300:1500));
    const elapsed=row.preview?Math.max(0,ms-2400):ms;
    const position=row.split?splitPosition(ms):Math.min(moves.length,elapsed/moveMs);
    return {position,pan,camera:angleAt(position,pan)};
  }
  return {home,panOnly,angleAt,moveMs,motionMs,sample};
}
