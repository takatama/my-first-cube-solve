import {IS,MIRIS} from "./cube.js";

// Count complete, adjacent sequences only within one uninterrupted section.
export function handGroups(moves){
  const hands=Array(moves.length).fill(null);
  for(let i=0;i<moves.length;){
    const matches=seq=>seq.every((token,k)=>moves[i+k]===token);
    const seq=[IS,MIRIS].find(matches);
    if(!seq){i++;continue}
    const start=i;
    while(matches(seq))i+=seq.length;
    const repeats=(i-start)/seq.length;
    for(let j=start;j<i;j++)hands[j]={
      left:seq===MIRIS,beat:(j-start)%seq.length,repeats,
      remaining:repeats-Math.floor((j-start)/seq.length)
    };
  }
  return hands;
}
