// Seconds on the main player's clock. The original cut remains available for comparison.
import {shots,scene,playback,ease} from "./score.js";
export const storyDuration=141;
const steps=[0,14,31,70,83,98,114];
const captions=[
  [0,"６面そろえたい？"],[1.25,"まずは、お花。"],[3,"デイジー"],
  [5,"黄色の周りに白４枚"],[7.5,"このまま上げる？"],
  [9,"空けてから上へ"],[11,"デイジー完成！"],
  [14,"花びらの横は？"],[16,"青を合わせて下へ"],[19,"次は緑"],[22,"オレンジも"],[24.5,"最後は赤"],
  [27,"下はどうなった？"],[28.5,"白十字、できた！"],
  [31,"この角を下へ"],[33.25,"右の４手"],[39,"白十字も元どおり！"],[42,"この２つをペアに！"],
  [44.25,"左の４手"],[50,"ペアになった！"],[52,"一緒に入れよう"],[53.5,"もう一度、右の４手"],
  [55,"１組完成！"],[56,"３つのスロット"],[58,"次はオレンジと青"],[62,"２組完成！"],
  [64,"青と赤も"],[69,"３組完成！"],
  [70,"あと１か所は？"],[72,"ここを使おう"],[74,"黄色十字"],[76,"空いたところへ"],
  [78,"ここから上へ"],[80.5,"黄色十字、完成！"],
  [83,"横は合ってる？"],[85.5,"赤とオレンジが逆！"],[88,"黄色十字の位置"],
  [94,"横もそろった！"],[96.4,"反対側も！"],
  [98,"白を上に"],[99.5,"この角を上へ"],[101.5,"ここでも、あの４手"],
  [107.5,"さらに３コーナー"],[109.4,"真下も！"],[111.4,"隣もそろった！"],
  [114,"最後の２コーナー"],[116,"こっちも横向き"],[118,"あと２つ"],[122.5,"あと１つ"],
  [125,"黄色がそろった！"],[127,"横は？"],[128,"最後の半回転！"],
  [129,"６面そろった！"],[135,"次は、あなたの番。"],[137,"まずは、お花から。"]
];

const landings=[1.5,3,4.75,6.25,7.5,9.7,11,18.5,20,21.5,24,25.5,27];
const cross=scene(11).cube;
const cameras=[
  [0,-42,14],[1.5,31,28],[3,42,38],[8,135,38],[11,135,54],[14,135,54],
  [16,28,26],[18.5,28,26],[20,61,26],[21.5,61,26],[23,151,26],
  [24,151,26],[25.5,219,26],[27,219,26],[28.5,219,-52],[30,219,-52],[32,36,-30]
];
function turnLength(token){return token.endsWith("2")?.85:.56}
function introduction(t){
  const i=landings.findIndex(at=>at>t),next=shots[i];
  const j=cameras.findLastIndex(([at])=>at<=t);
  const a=cameras[j],b=cameras[j+1],f=ease((t-a[0])/(b[0]-a[0]));
  const camera=a.slice(1).map((x,k)=>x+(b[k+1]-x)*f);
  const state={cube:next?.cube??cross,camera,count:t>=28.5?2:t>=11?1:0,fraction:0};
  if(next){
    const len=i===0?1:turnLength(next.token);
    const progress=1+(t-landings[i])/len;
    if(progress>=0){
      state.token=next.token;
      state.fraction=ease(progress);
    }
  }
  if(t>=11 && t<14 || t>=28.5 && t<31){
    state.clearAge=t-(t<14?11:28.5);
    state.focus=ease(state.clearAge/.25)*ease(((t<14?14:31)-t)/.3);
  }
  // Only preview the path on the stationary board, before and after making room.
  if((i===5 && t>=8 || i===6) && !state.token){
    const start=i===5 ? 8 : landings[i-1];
    state.guide={
      blocked:state.cube.sticker("UB","U")==="W",
      progress:ease((t-start)/(i===5 ? .5 : .32)),
      opacity:ease((landings[i]-turnLength(next.token)-t)/.1)
    };
  }else if(t>=7.5 && t<11)state.ringPiece="OW";
  if(t>=14 && t<27){
    const [end,face]=[[18.5,"F"],[21.5,"R"],[24,"B"],[27,"L"]].find(([at])=>t<at);
    if(state.cube.sticker("U"+face,face)===state.cube.sticker(face,face)){
      state.attention={bright:["U"+face+":U","U"+face+":"+face,face+":"+face]};
      state.emphasis=ease((end-t-.85)/.25)*ease((t-end+2.4)/.3);
    }
  }
  return state;
}

// [main cut, original player]. Duplicate source times hold the board.
// Keep the regrips and compress the later holds rather than dropping turns.
const timeline=[
  [32,22],[33,22.5],[34,22.5],[39,24.5],[41,26],[42,27],[45,29],
  [50,31],[51.5,32.5],[52,33],[53.5,35],[55,37],[56,39],
  [59.5,41.5],[60.5,42.5],[62,43.5],[63.5,44.5],[64,45],
  [66.75,47.75],[67,48.75],[68,49.75],[68.25,50.75],[69,51.5],[70,54],
  [71,54.8],[73.5,55.5],[80.5,62.5],[83,65],[88,70],[94,76],[96.4,78.4],
  [98,81],[99.5,82.5],[101.5,85],[107.5,92],[114,98.5],
  [118,102.5],[122.5,107],[125,109.5],[128,111],[129,112],[137,117.5]
];

function solve(t){
  const i=timeline.findLastIndex(([at])=>at<=t);
  const [a,from]=timeline[i],[b,to]=timeline[i+1];
  const {state}=playback(from+(to-from)*(t-a)/(b-a));
  if(t<41.5){
    const mix=ease((t-41)/.5);
    state.camera=[36-16*mix,-30+54*mix];
    if(t>=33 && t<34 || t>=39 && t<41){
      const corner=t<34?"UFR":"DFR";
      state.ringPiece="GOW";
      state.attention={bright:["D:D","DR:D","DF:D","DB:D","DL:D","F:F","R:R",
        ...[...corner].map(face=>corner+":"+face)]};
      state.emphasis=ease(Math.min(t<34?t-33:t-39,t<34?34-t:41-t)/.2);
    }
  }
  state.countIn=t>=33.25 && t<34 || t>=44.25 && t<45;
  if(t>=34 && t<39 || t>=45 && t<50){
    state.teaching=true;
    state.cue=ease(state.beatProgress/.16)*(1-ease(state.fraction/.85));
  }
  if(t>=70 && t<74)state.spare=ease(t-70)*ease(74-t);
  if(t>=80.5 && t<83){
    state.focus=ease((t-80.5)/.2);
    state.clearAge=t-80.5;
  }
  if(t>=129)state.clearAge=t-129;
  return state;
}

export function story(seconds){
  const t=Math.max(0,Math.min(seconds,storyDuration));
  // The closing invitation recalls the exact first goal.
  const recap=t>=137;
  const state=recap?introduction(13):t<32?introduction(t):solve(t);
  if(recap)delete state.clearAge;
  state.step=recap?1:steps.findLastIndex(at=>at<=t)+1;
  state.title=captions.findLast(([at])=>at<=t)[1];
  return state;
}
