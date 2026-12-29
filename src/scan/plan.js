import {IS,MIRIS} from "../engine/cube.js";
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
  const moves=[];
  let cube=start;
  for(const action of solve(start).history){
    const {step,reason,operations,focus}=action;
    const chapter=Math.max(0,STEPS.findIndex(s=>s.id===step));
    let hand=null;
    operations.forEach(({token},i)=>{
      if(!hand){
        const seq=[IS,MIRIS].find(a=>a.every((v,k)=>operations[i+k]?.token===v));
        if(seq)hand={left:seq===MIRIS,beat:0};
      }
      const after=cube.turn(token);
      moves.push({chapter,reason,token,cube,after,hand,first:i===0,regrip:operations[i].kind==="regrip",
        pieces:focus.map(f=>f.piece)});
      if(hand)hand=hand.beat===3?null:{...hand,beat:hand.beat+1};
      cube=after;
    });
  }
  if(!finalCornersDone(cube))throw Error("完成を確認できませんでした。");
  return moves;
}
