// Seconds on the main player's clock. The original cut remains available for comparison.
import {solutionTurns,shots,scene,playback,ease} from "./score.js";
export const storyDuration=129;
const steps=[0,12.6,28.5,68,79,93,107];
// An empty title clears the previous caption until the next cue.
const captions=[
  [0,"６面そろえたい？"],[1.25,"まずは、お花。"],[3,"デイジー"],
  [5,"黄色の周りに白４枚"],[7.5,"このまま上げる？"],
  [9,"空けてから上へ"],[11,"デイジー完成！"],
  [12.6,"次は白十字"],[14,"花びらの横の色を"],[16,"センターに合わせて下へ"],[19,"緑もセンターに合わせて"],[21.25,""],
  [25,"下はどうなった？"],[26.5,"白十字、できた！"],
  [28.5,"次は３つのスロット"],[32.25,"緑とオレンジの角を下へ"],[33.75,"右の４手"],[38.5,""],[41,"この２つをペアに！"],
  [43.25,"左の４手"],[48,"一緒に入れよう"],[50,"ここがスロット"],[51.5,""],
  [53,"１つ完成！"],[54,"あと２つ"],[56,""],[60,"２つ完成！"],
  [62,""],[67,"３つ完成！"],
  [68,"次は黄色十字"],[69.5,"この黄色を中段へ"],[71.5,"上の段を回して"],[73.5,"空けてから上へ"],[76.5,"十字の形ができた！"],
  [79,"次は横の色を合わせよう"],[81.5,"赤とオレンジが逆！"],[84,""],
  [90,"横もそろった！"],
  [93,"次は白い面"],[94.5,"この角を上へ"],[96.5,"ここでも、あの４手"],
  [102.5,"白い面が完成！"],[104.4,""],
  [107,"黄色が横向きの角は２つ"],[110,""],
  [119.5,"最後の半回転！"],
  [121,"６面そろった！"],[124.5,"次は、あなたの番。"],[126,"お花を作ってみよう"]
];

const landings=[1.5,3,4.75,6.25,7.5,9.7,11,18.5,19.9,21.25,23.35,24.15,25];
const cross=scene(11).cube;
// Hold each empty slot at the front seam, then finish the orbit at FR.
const tour=[[28.5,405,"FR"],[29.4,495,"RB"],[30.3,585,"BL"]];
const cameras=[
  [0,-42,14],[1.5,31,28],[3,42,38],[8,135,38],[11,135,54],[14,135,54],
  [16,28,26],[18.5,28,26],[19.9,61,26],[21.25,61,26],[22.5,151,26],
  [23.35,151,26],[24.15,219,26],[25,219,26],[26.5,219,-52],[27.6,219,-52],
  ...tour.flatMap(([at,yaw])=>[[at,yaw,18],[at+.5,yaw,18]]),
  [31.5,756,30]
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
  if(t>=11 && t<14 || t>=26.5 && t<28.5){
    state.clearAge=t-(t<14?11:26.5);
    state.focus=ease(state.clearAge/.25)*ease(((t<14?14:28.5)-t)/.3);
  }
  for(const [at,,edge] of tour){
    const age=t-at;
    if(age>=0 && age<.5)state.slot={edge,preview:ease(Math.min(age,.5-age)/.08)};
  }
  // Only preview the path on the stationary board, before and after making room.
  if((i===5 && t>=8 || i===6) && !state.token){
    const start=i===5 ? 8 : landings[i-1];
    state.guide={
      blocked:state.cube.sticker("UB","U")==="W",
      progress:ease((t-start)/(i===5 ? .5 : .32)),
      opacity:ease((landings[i]-turnLength(next.token)-t)/.1)
    };
  }else if(t>=7.5 && t<11)state.ring={pieces:["OW"],color:"W"};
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
  [31.5,22],[32,22.5],[34.5,22.5],[38.5,24.5],[40,26],[41,27],[44,29],
  [48,31],[49.5,32.5],[50,33],[51.5,35],[53,37],[54,39],
  [57.5,41.5],[58.5,42.5],[60,43.5],[61.5,44.5],[62,45],
  [64.75,47.75],[65,48.75],[66,49.75],[66.25,50.75],[67,51.5],[68,54],
  [69,54.8],[69.5,55.5],[76.5,62.5],[79,65],[84,70],[90,76],[91.1,78],[91.95,78.85],
  [93,81],[94.5,82.5],[96.5,85],[102.5,92],
  // Trim the holds between the three corner views, keeping the camera sweeps.
  [104.75,94.25],[105.5,95.55],[106.2,96.25],[107,98.5],
  [108.75,100.5],[110,102.5],[114.5,107],[117,109.5],[120,111],[121,112],[122.2,113.4],[123.6,115.1],[126,117.5]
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
export const storyGoals=[11,26.5,53,60,67,76.5,90,102.5,121];

function solve(t){
  const i=timeline.findLastIndex(([at])=>at<=t);
  const [a,from]=timeline[i],[b,to]=timeline[i+1];
  const {state}=playback(from+(to-from)*(t-a)/(b-a));
  if(t<40.5){
    const mix=ease((t-40)/.5);
    // Hold the top and both side faces in view until the fourth turn lands.
    const reveal=ease((t-38.5)/.75);
    state.camera=[36-16*mix,30-60*reveal+54*mix];
    if(t>=32 && t<34.5 || t>=38.5 && t<40){
      const corner=t<34.5?"UFR":"DFR";
      state.attention={cornerOnly:true,bright:["D:D","DR:D","DF:D","DB:D","DL:D","F:F","R:R",
        ...[...corner].map(face=>corner+":"+face)]};
      state.emphasis=ease(Math.min(t<34.5?t-32:t-38.5,t<34.5?34.5-t:40-t)/.2);
    }
  }
  // Follow the same stickers across turns. A hidden sticker stays hidden.
  if(t>=32 && t<41)state.ring={pieces:["GOW"],color:"W"};
  if(t>=41 && t<50)state.ring={pieces:["GOW","GO"],color:"O"};
  if(t>=50 && t<53.75)state.ring={pieces:["GOW"],color:"O"};
  if(t>=41 && t<43.25)state.emphasis=1;
  state.countIn=t>=33.75 && t<34.5 || t>=43.25 && t<44;
  if(t>=34.5 && t<38.5 || t>=44 && t<48){
    // Preview the direction for a quarter beat. The number follows the turn.
    state.teaching=true;
    state.fraction=ease((state.beatProgress-.25)/.75);
    state.cue=ease(state.beatProgress/.16)*(1-ease(state.fraction/.85));
  }
  if(t>=76.5 && t<79)state.focus=ease((t-76.5)/.2);
  if(t>=102.5 && t<104.4)state.whiteFaceFocus=ease((104.4-t)/.4);
  if(t>=121)state.clearAge=t-121;
  return state;
}

export function story(seconds){
  const t=Math.max(0,Math.min(seconds,storyDuration));
  // The closing invitation recalls the exact first goal.
  const recap=t>=126;
  const state=recap?introduction(13):t<31.5?introduction(t):solve(t);
  if(recap)delete state.clearAge;
  state.step=recap?1:steps.findLastIndex(at=>at<=t)+1;
  state.title=captions.findLast(([at])=>at<=t)[1];
  return state;
}
