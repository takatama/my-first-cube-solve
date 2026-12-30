import {viewAt} from "../timeline.js";
import {ease} from "../../visual/ease.js";
export const camera=[[33,27],[-33,27],[33,-27],[-33,-27],[147,27],[-147,27],[147,-27],[-147,-27],[0,45],[33,-19]];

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
  return viewAt([[0,-147,27],[.5,-213,27,-170],[1,-327,27]],t);
}

// Hold on the result of the first hand, then give the regrip its own beat.
export function splitPosition(ms){
  const hand=t=>Math.max(0,Math.min(4,t/370));
  return hand(ms)+Math.max(0,Math.min(1,(ms-2380)/900))+hand(ms-3950);
}

export function angularDelta(from,to){
  // Keep the signed return path at a half turn. Always choosing -180
  // sends the camera around the back twice and doubles a D2 on screen.
  const raw=to[0]-from[0],yaw=((raw+540)%360)-180;
  return [yaw===-180 && raw>0?180:yaw,to[1]-from[1]];
}

export function shotView(row,start,moves){
  const {follow,endView}=row;
  const home=initialView(row,start,moves);
  const panOnly=row.tour || (!moves.length && endView!=null);
  const checkMs=follow?1250:0;
  const checkAt=ms=>ease((ms-500)/750);
  function angleAt(position,pan){
    const from=camera[home];
    if(row.tour)return tourAngle(pan);
    if(row.matches==="find")return viewAt([[0,...from],[.5,90,42,175],[1,...camera[endView]]],pan);
    if(row.matches==="opposite")return viewAt([[0,...from],[.3,90,90],[.7,90,90],[1,...camera[endView]]],pan);
    if(row.split){
      const lookLeft=ease(position-3),back=ease(position-5);
      return [33-66*(lookLeft-back),27];
    }
    if(follow){
      const to=camera[moves[0].hand?9:2];
      return [from[0],from[1]+(to[1]-from[1])*(position>=moves.length?pan:0)];
    }
    if(endView==null)return from;
    // Follow the regrip from the destination to the occupied column.
    // Returning to the front first would replay the same arc backwards.
    const t=ease(panOnly?pan:position/moves.length);
    return from.map((v,i)=>v+angularDelta(from,camera[endView])[i]*t);
  }
  const moveMs=endView!=null && Math.abs(camera[home][0]-camera[endView][0])>90?1600:moves.length>4?370:680;
  const panMs=row.tour?3300:row.matches==="opposite"?4000:1500;
  const pauseMs=row.matches==="opposite"?0:row.preview||panOnly?1250:0;
  const previewMs=pauseMs+(panOnly?panMs:0);
  const landingMs=previewMs+moves.length*moveMs;
  const motionMs=landingMs+checkMs;
  const panAt=seconds=>Math.max(0,Math.min(1,(seconds*1000-pauseMs)/panMs));
  function sample(ms){
    const pan=follow?checkAt(ms-landingMs):panAt(ms/1000);
    const elapsed=row.preview?Math.max(0,ms-previewMs):ms;
    const position=row.split?splitPosition(ms):Math.min(moves.length,elapsed/moveMs);
    return {position,pan,camera:angleAt(position,pan)};
  }
  return {home,panOnly,checkMs,checkAt,previewMs,panAt,angleAt,moveMs,motionMs,sample};
}
