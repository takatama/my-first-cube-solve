import {script171,cube171} from "../src/reel/lessons/script171.js";
import {review} from "./learner-review.js";

const all=process.argv.includes("--all");
const cards=review(script171,cube171);
let count=0;
function print(c,id){
  if(all||c.findings.length)console.log(`STEP ${c.step} /script/#${id}　${c.title}`);
  if(all)console.log(c.voice||"（無言）", "注目",c.focus.join("・")||"全体","操作",c.tokens.join(" ")||"静止");
  for(const [rule,reason] of c.findings){
    console.log("  ["+rule+"]",reason);
    count++;
  }
}
for(const c of cards){
  print(c,c.id);
  if(c.example){
    const example=c.example(c.start);
    print(review([{...example,step:c.step}],example.cube,c.shownPair)[0],c.id+"-example");
  }
}
console.log(`本編${cards.length}場面、別例${cards.filter(c=>c.example).length}場面。初心者レビューの確認候補 ${count}件（自動判定の合否とは別）`);
