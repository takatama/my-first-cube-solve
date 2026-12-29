import {sequence} from "../engine/hands.js";
import {solve} from "../engine/solver.js";
import {STEPS,finalCornersDone} from "../engine/conditions.js";

const directions={
  U:["上段","左","右"],D:["下段","右","左"],Dw:["下２段","右","左"],
  R:["右面","上","下"],L:["左面","下","上"],
  F:["手前","時計回り","反時計回り"],B:["奥の面","反時計回り","時計回り"],
  x:["全体","奥","手前"],y:["全体","左","右"],z:["全体","時計回り","反時計回り"]
};
export function describe(token){
  const [name,forward,back]=directions[token.replace(/[2']/,"")];
  if(token==="x2")return "全体を奥へ半回転";
  if(token==="y2")return "全体を左へ半回転";
  if(token==="z2")return "全体を時計回りに半回転";
  return name+"を"+(token.endsWith("2")?"半回転":(token.endsWith("'")?back:forward)+"へ");
}

// Build from physical pieces and action boundaries, independent of the film clock.
export function plan(start){
  return compile(start,solve(start).history.map(action=>({
    chapter:Math.max(0,STEPS.findIndex(s=>s.id===action.step)),
    reason:action.reason,
    pieces:action.focus.map(f=>f.piece),
    tokens:action.operations.map(o=>o.token)
  })));
}

export function compile(start,actions){
  const moves=[];
  let cube=start;
  for(const {chapter,reason,pieces,tokens} of actions){
    const turns=sequence(cube,tokens);
    for(const [i,{before,after,hand,token}] of turns.entries()){
      moves.push({chapter,reason,token,cube:before,after,hand,first:i===0,
        regrip:"xyz".includes(token[0]),pieces});
      cube=after;
    }
  }
  if(!finalCornersDone(cube))throw Error("完成を確認できませんでした。");
  return moves;
}
