// Seconds on the main player's clock. The original cut remains available for comparison.
import {solutionTurns,shots,scene,playback,ease} from "./score.js";
export const storyDuration=141;
const steps=[0,12.6,31,72,83,98,114];
// An empty title clears the previous caption until the next cue.
const captions=[
  [0,"６面そろえたい？"],[1.25,"まずは、お花。"],[3,"デイジー"],
  [5,"黄色の周りに白４枚"],[7.5,"このまま上げる？"],
  [9,"空けてから上へ"],[11,"デイジー完成！"],
  [12.6,"次は白十字"],[14,"花びらの横の色を"],[16,"センターに合わせて下へ"],[19,"緑もセンターに合わせて"],[21.5,""],
  [27,"下はどうなった？"],[28.5,"白十字、できた！"],
  [31,"次は３つのスロット"],[33.25,"緑とオレンジの角を下へ"],[35.25,"右の４手"],[41,"白十字も元どおり！"],[44,"この２つをペアに！"],
  [46.25,"左の４手"],[52,"一緒に入れよう"],[54,"ここがスロット"],[55.5,""],
  [57,"１つ完成！"],[58,"あと２つ"],[60,""],[64,"２つ完成！"],
  [66,""],[71,"３つ完成！"],
  [72,"次は黄色十字"],[76,"空きを合わせて"],[78.5,"ここから上へ"],[80.5,"十字の形ができた！"],
  [83,"次は横の色を合わせよう"],[85.5,"赤とオレンジが逆！"],[88,""],
  [94,"横もそろった！"],
  [98,"次は白い面"],[99.5,"この角を上へ"],[101.5,"ここでも、あの４手"],
  [107.5,"白い面が完成！"],[109.4,""],
  [114,"黄色が横向きの角は２つ"],[118,""],
  [127.5,"最後の半回転！"],
  [129,"６面そろった！"],[135,"次は、あなたの番。"],[137,"お花を作ってみよう"]
];

const landings=[1.5,3,4.75,6.25,7.5,9.7,11,18.5,20,21.5,24,25.5,27];
const cross=scene(11).cube;
const cameras=[
  [0,-42,14],[1.5,31,28],[3,42,38],[8,135,38],[11,135,54],[14,135,54],
  [16,28,26],[18.5,28,26],[20,61,26],[21.5,61,26],[23,151,26],
  [24,151,26],[25.5,219,26],[27,219,26],[28.5,219,-52],[30,219,-52],[32,36,30]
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
  [32,22],[33,22.5],[36,22.5],[41,24.5],[43,26],[44,27],[47,29],
  [52,31],[53.5,32.5],[54,33],[55.5,35],[57,37],[58,39],
  [61.5,41.5],[62.5,42.5],[64,43.5],[65.5,44.5],[66,45],
  [68.75,47.75],[69,48.75],[70,49.75],[70.25,50.75],[71,51.5],[72,54],
  [73,54.8],[73.5,55.5],[80.5,62.5],[83,65],[88,70],[94,76],[96.4,78.4],
  [98,81],[99.5,82.5],[101.5,85],[107.5,92],[114,98.5],
  [118,102.5],[122.5,107],[125,109.5],[128,111],[129,112],[137,117.5]
];

// Invert the player timeline at each landing. The first matching endpoint
// keeps the click on the move that arrived, before any stationary frames.
function landingTime(time){
  const i=timeline.findIndex(([,source])=>source>=time);
  const [a,from]=timeline[i-1],[b,to]=timeline[i];
  return a+(time-from)*(b-a)/(to-from);
}
export const storyTurns=[
  ...landings.map((end,i)=>({end,token:shots[i].token})),
  ...solutionTurns.map(turn=>({...turn,end:landingTime(turn.end)}))
];
export const storyGoals=[11,28.5,57,64,71,80.5,94,107.5,129];

function solve(t){
  const i=timeline.findLastIndex(([at])=>at<=t);
  const [a,from]=timeline[i],[b,to]=timeline[i+1];
  const {state}=playback(from+(to-from)*(t-a)/(b-a));
  if(t<43.5){
    const mix=ease((t-43)/.5);
    // Hold the top and both side faces in view until the fourth turn lands.
    const reveal=ease((t-41)/.75);
    state.camera=[36-16*mix,30-60*reveal+54*mix];
    if(t>=33 && t<36 || t>=41 && t<43){
      const corner=t<36?"UFR":"DFR";
      state.attention={cornerOnly:true,bright:["D:D","DR:D","DF:D","DB:D","DL:D","F:F","R:R",
        ...[...corner].map(face=>corner+":"+face)]};
      state.emphasis=ease(Math.min(t<36?t-33:t-41,t<36?36-t:43-t)/.2);
    }
  }
  // Keep tracking the same cubies across turns, holds and the regrip.
  if(t>=33 && t<44)state.trackedRings={GOW:"W"};
  if(t>=44 && t<57.75)state.trackedRings={GOW:"O",GO:"O"};
  state.countIn=t>=35.25 && t<36 || t>=46.25 && t<47;
  if(t>=36 && t<41 || t>=47 && t<52){
    state.teaching=true;
    state.cue=ease(state.beatProgress/.16)*(1-ease(state.fraction/.85));
  }
  if(t>=80.5 && t<83)state.focus=ease((t-80.5)/.2);
  if(t>=107.5 && t<109.4)state.whiteFaceFocus=ease((109.4-t)/.4);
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
