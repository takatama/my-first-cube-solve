import {sequence} from "../engine/hands.js";
import {ease} from "../visual/ease.js";

// Accept either measured in/out points or a duration rule in local ticks.
function timedMoves(cube,tokens,origin,times,limit,fps,id){
  if(typeof times!=="function" && times.length!==tokens.length)
    throw Error("Turn count in scene "+id);
  let cursor=0;
  return sequence(cube,tokens).map((move,i)=>{
    const [from,to]=typeof times==="function"?times(move,i,cursor):times[i];
    if(!(from>=cursor && to>from && origin+to<=limit))
      throw Error("Invalid timing in scene "+id);
    cursor=to;
    const at=(origin+from)/fps,end=(origin+to)/fps;
    return {...move,at,end,length:end-at};
  });
}

// Resolve the physical solve once, in order, before applying any camera or text.
export function timeline(start,actions,edit,duration,fps=30){
  if(edit.length!==actions.length || !actions.length || edit[0][0]!==0)
    throw Error("Expected one edit per action, starting at zero");
  let cube=start;
  const scenes=actions.map((action,index)=>{
    const [origin,...windows]=edit[index],limit=edit[index+1]?.[0]??duration*fps;
    const times=typeof windows[0]==="function"?windows[0]:windows;
    const moves=timedMoves(cube,action.tokens,origin,times,limit,fps,index+1);
    const board=cube;
    cube=moves.at(-1)?.after??board;
    return {...action,id:index+1,board,start:origin/fps,moves,landing:moves.at(-1)?.end??origin/fps};
  });
  function at(time){
    const t=Math.max(0,Math.min(duration,time));
    const scene=scenes.findLast(s=>s.start<=t);
    if(!scene.moves.length)return {t,scene,i:0,done:true,age:t-scene.start,cube:scene.board,token:null,progress:0};
    const i=scene.moves.findIndex(m=>t<m.end),done=i<0;
    const move=done?scene.moves.at(-1):scene.moves[i];
    const progress=(t-move.at)/(move.end-move.at);
    const lead=t-scene.moves[0].at,age=t-scene.landing;
    return {t,scene,i,done,move,lead,age,progress,
      cube:done?move.after:move.before,token:done?null:move.token};
  }
  return {scenes,at,duration};
}

// Optional angular velocities allow a continuous orbit through a keyframe.
export function viewAt(keys,t){
  const j=keys.findLastIndex(([at])=>at<=t);
  const a=keys[Math.max(0,j)],b=keys[j+1];
  if(!b || j<0)return a.slice(1,3);
  const dt=b[0]-a[0],u=(t-a[0])/dt;
  return [1,2].map(k=>a[k]+(b[k]-a[k])*ease(u)
    +dt*u*(1-u)*((1-u)*(a[k+2]??0)-u*(b[k+2]??0)));
}
