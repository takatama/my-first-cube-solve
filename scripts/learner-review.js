import {sequence} from "../src/engine/hands.js";
import {workSlots} from "../src/engine/conditions.js";
import {camera,initialView} from "../src/reel/lessons/view171.js";

// Only use information exposed so far for prerequisites. A single card of
// lookahead detects a return to an earlier target or the opposite view.
export function review(rows,start,shownPair=false){
  const cards=rows.map((row,i)=>{
    const moves=sequence(start,row.tokens),end=moves.at(-1)?.after??start;
    const pitch=camera[initialView(row,start,moves)][1];
    const card={...row,id:"c"+(row.number??i+1),start,end,pitch,findings:[]};
    start=end;
    return card;
  });
  for(const [i,c] of cards.entries()){
    const prev=cards[i-1],next=cards[i+1];
    const {step,title,voice,tokens,focus,findings,start,end}=c;
    const text=title+"。"+voice;
    if(prev?.step===step && next?.step===step){
      const lost=prev.focus.filter(p=>!focus.includes(p)&&next.focus.includes(p));
      if(lost.length)findings.push(["focus",lost.join("・")+" を外して次に戻す理由は？"]);
      if(!tokens.length && prev.pitch===next.pitch && prev.pitch!==c.pitch && !prev.follow)
        findings.push(["view","操作前に一度だけ上下の視点を変える必要は？"]);
    }
    if(/上段を回|上段だけで/.test(text) && tokens.some(t=>/^[xy]/.test(t)) && !tokens.some(t=>t.startsWith("U")))
      findings.push(["action","上段の回転を説明するが、見本は持ち替え。区別できる？"]);
    if(step===3 && !shownPair && /完成したペア|ペアが完成して|角だけ正しく/.test(text))
      findings.push(["prerequisite","ペアを入れる実演より先に完成済みの判断が必要？"]);
    if(step===3 && tokens.length){
      const before=workSlots(start).filter(s=>s.solved).map(s=>s.id);
      if(workSlots(end).some(s=>s.solved&&!before.includes(s.id)))shownPair=true;
    }
    c.shownPair=shownPair;
    if(step===6 && /上の角に黄色があれ/.test(text) && !start.piece("UFR").includes("Y"))
      findings.push(["branch","右手前の上の角に黄色がない。見本の判断を先にできる？"]);
    if(step===7 && /同じ面にあれ/.test(text)){
      const corners=focus.filter(p=>p.length===3).map(p=>start.locate(p));
      if(corners.length===2 && ![...corners[0]].some(f=>corners[1].includes(f)))
        findings.push(["branch","注目する２角は対角。共通の面がある例を先に見せる？"]);
    }
  }
  return cards;
}
