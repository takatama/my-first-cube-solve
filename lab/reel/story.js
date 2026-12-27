// Seconds on the main player's clock. The original cut remains available for comparison.
import {solutionTurns,shots,scene,playback,ease} from "./score.js";
export const storyDuration=131;
const steps=[0,12.6,29,70,81,95,109];
// An empty title clears the previous caption until the next cue.
const captions=[
  [0,"６面そろえたい？"],[1.25,"まずは、お花。"],[3,"デイジー"],
  [5,"黄色の周りに白４枚"],[7.5,"このまま上げる？"],
  [9,"空けてから上へ"],[11,"デイジー完成！"],
  [12.6,"次は白十字"],[14,"花びらの横の色を"],[16,"センターに合わせて下へ"],[19,"緑もセンターに合わせて"],[21.25,""],
  [25,"下はどうなった？"],[26.5,"白十字、できた！"],
  [29,"次は３つのスロット"],[31.25,"緑とオレンジの角を下へ"],[33.25,"右の４手"],[39,"白十字も元どおり！"],[42,"この２つをペアに！"],
  [44.25,"左の４手"],[50,"一緒に入れよう"],[52,"ここがスロット"],[53.5,""],
  [55,"１つ完成！"],[56,"あと２つ"],[58,""],[62,"２つ完成！"],
  [64,""],[69,"３つ完成！"],
  [70,"次は黄色十字"],[74,"空きを合わせて"],[76.5,"ここから上へ"],[78.5,"十字の形ができた！"],
  [81,"次は横の色を合わせよう"],[83.5,"赤とオレンジが逆！"],[86,""],
  [92,"横もそろった！"],
  [95,"次は白い面"],[96.5,"この角を上へ"],[98.5,"ここでも、あの４手"],
  [104.5,"白い面が完成！"],[106.4,""],
  [109,"黄色が横向きの角は２つ"],[112,""],
  [121.5,"最後の半回転！"],
  [123,"６面そろった！"],[126.5,"次は、あなたの番。"],[128,"お花を作ってみよう"]
];

const landings=[1.5,3,4.75,6.25,7.5,9.7,11,18.5,19.9,21.25,23.35,24.15,25];
const cross=scene(11).cube;
const cameras=[
  [0,-42,14],[1.5,31,28],[3,42,38],[8,135,38],[11,135,54],[14,135,54],
  [16,28,26],[18.5,28,26],[19.9,61,26],[21.25,61,26],[22.5,151,26],
  [23.35,151,26],[24.15,219,26],[25,219,26],[26.5,219,-52],[28,219,-52],[30,36,30]
];
// Teach the first half turn at full length, then shorten each repeat.
const halfTurns={F2:.85,R2:.75,B2:.65,L2:.55};
const crossTurns=shots.flatMap(({token},i)=>
  halfTurns[token] ? [{end:landings[i],face:token[0]}] : []);
function turnLength(token){return halfTurns[token]??.56}
function introduction(t){
  const i=landings.findIndex(at=>at>t),next=shots[i];
  const j=cameras.findLastIndex(([at])=>at<=t);
  const a=cameras[j],b=cameras[j+1],f=ease((t-a[0])/(b[0]-a[0]));
  const camera=a.slice(1).map((x,k)=>x+(b[k+1]-x)*f);
  const state={cube:next?.cube??cross,camera,count:t>=26.5?2:t>=11?1:0,fraction:0};
  if(next){
    const len=i===0?1:turnLength(next.token);
    const progress=1+(t-landings[i])/len;
    if(progress>=0){
      state.token=next.token;
      state.fraction=ease(progress);
    }
  }
  if(t>=11 && t<14 || t>=26.5 && t<29){
    state.clearAge=t-(t<14?11:26.5);
    state.focus=ease(state.clearAge/.25)*ease(((t<14?14:29)-t)/.3);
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
  if(t>=14 && t<25){
    const {end,face}=crossTurns.find(turn=>t<turn.end);
    if(state.cube.sticker("U"+face,face)===state.cube.sticker(face,face)){
      state.attention={bright:["U"+face+":U","U"+face+":"+face,face+":"+face]};
      state.emphasis=ease((end-t-turnLength(face+"2"))/.25)*ease((t-end+2.4)/.3);
    }
  }
  return state;
}

// [main cut, original player]. Duplicate source times hold the board.
// Keep the regrips and compress the later holds rather than dropping turns.
const timeline=[
  [30,22],[31,22.5],[34,22.5],[39,24.5],[41,26],[42,27],[45,29],
  [50,31],[51.5,32.5],[52,33],[53.5,35],[55,37],[56,39],
  [59.5,41.5],[60.5,42.5],[62,43.5],[63.5,44.5],[64,45],
  [66.75,47.75],[67,48.75],[68,49.75],[68.25,50.75],[69,51.5],[70,54],
  [71,54.8],[71.5,55.5],[78.5,62.5],[81,65],[86,70],[92,76],[93.1,78],[93.95,78.85],
  [95,81],[96.5,82.5],[98.5,85],[104.5,92],
  // Trim the holds between the three corner views, keeping the camera sweeps.
  [106.75,94.25],[107.5,95.55],[108.2,96.25],[109,98.5],
  [110.75,100.5],[112,102.5],[116.5,107],[119,109.5],[122,111],[123,112],[124.2,113.4],[125.6,115.1],[128,117.5]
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
export const storyGoals=[11,26.5,55,62,69,78.5,92,104.5,123];

function solve(t){
  const i=timeline.findLastIndex(([at])=>at<=t);
  const [a,from]=timeline[i],[b,to]=timeline[i+1];
  const {state}=playback(from+(to-from)*(t-a)/(b-a));
  if(t<41.5){
    const mix=ease((t-41)/.5);
    // Hold the top and both side faces in view until the fourth turn lands.
    const reveal=ease((t-39)/.75);
    state.camera=[36-16*mix,30-60*reveal+54*mix];
    if(t>=31 && t<34 || t>=39 && t<41){
      const corner=t<34?"UFR":"DFR";
      state.attention={cornerOnly:true,bright:["D:D","DR:D","DF:D","DB:D","DL:D","F:F","R:R",
        ...[...corner].map(face=>corner+":"+face)]};
      state.emphasis=ease(Math.min(t<34?t-31:t-39,t<34?34-t:41-t)/.2);
    }
  }
  // Keep tracking the same cubies across turns, holds and the regrip.
  if(t>=31 && t<42)state.trackedRings={GOW:"W"};
  if(t>=42 && t<55.75)state.trackedRings={GOW:"O",GO:"O"};
  state.countIn=t>=33.25 && t<34 || t>=44.25 && t<45;
  if(t>=34 && t<39 || t>=45 && t<50){
    state.teaching=true;
    state.cue=ease(state.beatProgress/.16)*(1-ease(state.fraction/.85));
  }
  if(t>=78.5 && t<81)state.focus=ease((t-78.5)/.2);
  if(t>=104.5 && t<106.4)state.whiteFaceFocus=ease((106.4-t)/.4);
  if(t>=123)state.clearAge=t-123;
  return state;
}

export function story(seconds){
  const t=Math.max(0,Math.min(seconds,storyDuration));
  // The closing invitation recalls the exact first goal.
  const recap=t>=128;
  const state=recap?introduction(13):t<30?introduction(t):solve(t);
  if(recap)delete state.clearAge;
  state.step=recap?1:steps.findLastIndex(at=>at<=t)+1;
  state.title=captions.findLast(([at])=>at<=t)[1];
  return state;
}
