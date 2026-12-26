// Seconds on the main player's clock. The original cut remains available for comparison.
import {shots,scene,playback,ease} from "./score.js";
export const storyDuration=143;
const steps=[0,16,33,72,85,100,116];
const captions=[
  [0,"６面そろえたい？"],[1.25,"まずは、お花。"],[3,"デイジー"],
  [5,"黄色の周りに白４枚"],[7.5,"このまま上げる？"],[8.5,"ここはもう白！"],[9.75,"あれ？ まだ３枚"],
  [11,"空けてから上へ"],[13,"デイジー完成！"],
  [16,"花びらの横は？"],[18,"青を合わせて下へ"],[21,"次は緑"],[24,"オレンジも"],[26.5,"最後は赤"],
  [29,"下はどうなった？"],[30.5,"白十字、できた！"],
  [33,"この角を下へ"],[35.25,"右の４手"],[41,"白十字も元どおり！"],[44,"この２つをペアに！"],
  [46.25,"左の４手"],[52,"ペアになった！"],[54,"一緒に入れよう"],[55.5,"もう一度、右の４手"],
  [57,"１組完成！"],[58,"３つのスロット"],[60,"次はオレンジと青"],[64,"２組完成！"],
  [66,"青と赤も"],[71,"３組完成！"],
  [72,"あと１か所は？"],[74,"ここを使おう"],[76,"黄色十字"],[78,"空いたところへ"],
  [80,"ここから上へ"],[82.5,"黄色十字、完成！"],
  [85,"横は合ってる？"],[87.5,"赤とオレンジが逆！"],[90,"黄色十字の位置"],
  [96,"横もそろった！"],[98.4,"反対側も！"],
  [100,"白を上に"],[101.5,"この角を上へ"],[103.5,"ここでも、あの４手"],
  [109.5,"さらに３コーナー"],[111.4,"真下も！"],[113.4,"隣もそろった！"],
  [116,"最後の２コーナー"],[118,"こっちも横向き"],[120,"あと２つ"],[124.5,"あと１つ"],
  [127,"黄色がそろった！"],[129,"横は？"],[130,"最後の半回転！"],
  [131,"６面そろった！"],[137,"次は、あなたの番。"],[139,"まずは、お花から。"]
];

// B replaces a petal. Undo it before the original U' setup.
const attempt=shots[5].cube;
const opening=[...shots.slice(0,5),{cube:attempt,token:"B"},
  {cube:attempt.turn("B"),token:"B'"},...shots.slice(5)];
const landings=[1.5,3,4.75,6.25,7.5,9.75,11,11.7,13,20.5,22,23.5,26,27.5,29];
const cross=scene(11).cube;
const cameras=[
  [0,-42,14],[1.5,31,28],[3,42,38],[8,135,38],[13,135,54],[16,135,54],
  [18,28,26],[20.5,28,26],[22,61,26],[23.5,61,26],[25,151,26],
  [26,151,26],[27.5,219,26],[29,219,26],[30.5,219,-52],[32,219,-52],[34,36,-30]
];
function turnLength(token){return token.endsWith("2")?.85:.56}
function introduction(t){
  const i=landings.findIndex(at=>at>t),next=opening[i];
  const j=cameras.findLastIndex(([at])=>at<=t);
  const a=cameras[j],b=cameras[j+1],f=ease((t-a[0])/(b[0]-a[0]));
  const camera=a.slice(1).map((x,k)=>x+(b[k+1]-x)*f);
  const state={cube:next?.cube??cross,camera,count:t>=30.5?2:t>=13?1:0,fraction:0};
  if(next){
    const len=i===0?1:turnLength(next.token);
    const progress=1+(t-landings[i])/len;
    if(progress>=0){
      state.token=next.token;
      state.fraction=ease(progress);
    }
  }
  if(t>=13 && t<16 || t>=30.5 && t<33){
    state.clearAge=t-(t<16?13:30.5);
    state.focus=ease(state.clearAge/.25)*ease(((t<16?16:33)-t)/.3);
  }
  // Only preview the path on the stationary board, before each B turn.
  if((i===5 && t>=8 || i===8) && !state.token){
    const start=i===5 ? 8 : landings[i-1];
    state.guide={
      blocked:state.cube.sticker("UB","U")==="W",
      progress:ease((t-start)/(i===5 ? .5 : .32)),
      opacity:ease((landings[i]-turnLength(next.token)-t)/.1)
    };
  }else if(t>=7.5 && t<13)state.ringPiece="OW";
  if(t>=16 && t<29){
    const [end,face]=[[20.5,"F"],[23.5,"R"],[26,"B"],[29,"L"]].find(([at])=>t<at);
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
  [34,22],[35,22.5],[36,22.5],[41,24.5],[43,26],[44,27],[47,29],
  [52,31],[53.5,32.5],[54,33],[55.5,35],[57,37],[58,39],
  [61.5,41.5],[62.5,42.5],[64,43.5],[65.5,44.5],[66,45],
  [68.75,47.75],[69,48.75],[70,49.75],[70.25,50.75],[71,51.5],[72,54],
  [73,54.8],[75.5,55.5],[82.5,62.5],[85,65],[90,70],[96,76],[98.4,78.4],
  [100,81],[101.5,82.5],[103.5,85],[109.5,92],[116,98.5],
  [120,102.5],[124.5,107],[127,109.5],[130,111],[131,112],[139,117.5]
];

function solve(t){
  const i=timeline.findLastIndex(([at])=>at<=t);
  const [a,from]=timeline[i],[b,to]=timeline[i+1];
  const {state}=playback(from+(to-from)*(t-a)/(b-a));
  if(t<43.5){
    const mix=ease((t-43)/.5);
    state.camera=[36-16*mix,-30+54*mix];
    if(t>=35 && t<36 || t>=41 && t<43){
      const corner=t<36?"UFR":"DFR";
      state.ringPiece="GOW";
      state.attention={bright:["D:D","DR:D","DF:D","DB:D","DL:D","F:F","R:R",
        ...[...corner].map(face=>corner+":"+face)]};
      state.emphasis=ease(Math.min(t<36?t-35:t-41,t<36?36-t:43-t)/.2);
    }
  }
  state.countIn=t>=35.25 && t<36 || t>=46.25 && t<47;
  if(t>=36 && t<41 || t>=47 && t<52){
    state.teaching=true;
    state.cue=ease(state.beatProgress/.16)*(1-ease(state.fraction/.85));
  }
  if(t>=72 && t<76)state.spare=ease(t-72)*ease(76-t);
  if(t>=82.5 && t<85){
    state.focus=ease((t-82.5)/.2);
    state.clearAge=t-82.5;
  }
  if(t>=131)state.clearAge=t-131;
  return state;
}

export function story(seconds){
  const t=Math.max(0,Math.min(seconds,storyDuration));
  // The closing invitation recalls the exact first goal.
  const recap=t>=139;
  const state=recap?introduction(15):t<34?introduction(t):solve(t);
  if(recap)delete state.clearAge;
  state.step=recap?1:steps.findLastIndex(at=>at<=t)+1;
  state.title=captions.findLast(([at])=>at<=t)[1];
  return state;
}
