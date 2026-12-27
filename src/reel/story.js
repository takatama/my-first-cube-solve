import {captions,hints} from "../locales/ja.js";
import {solutionTurns,shots,cross,playback,ease} from "./score.js";
export const storyDuration=129;
const steps=[0,12.6,28.5,71.25,79.5,93,107];

const landings=[1.5,3.25,4.75,6.25,7.5,9.7,11,18.5,19.9,21.25,23.35,24.15,25];
// Hold each empty slot at the front seam, then finish the orbit at FR.
const tour=[[28.5,405,"FR"],[29.4,495,"RB"],[30.3,585,"BL"]];
const cameras=[
  [0,-42,14],[1.5,31,28,12,6],[3,42,38,12,0],[8,135,38],[11,135,54],[14,135,54],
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
  // Optional yaw/pitch speeds (degrees per second) carry motion through
  // intermediate keys. Other keys ease into a deliberate stop.
  const a=cameras[j],b=cameras[j+1],dt=b[0]-a[0],u=(t-a[0])/dt;
  const camera=[1,2].map(k=>a[k]+(b[k]-a[k])*ease(u)
    +dt*u*(1-u)*((1-u)*(a[k+2]??0)-u*(b[k+2]??0)));
  const state={cube:next?.cube??cross,camera,count:t>=26.5?2:t>=11?1:0,fraction:0};
  if(next){
    const len=i===0?1:i===1?.8:turnLength(next.token);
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
  // Track a sticker by identity, even when two turns are needed to lift it.
  if(t>=1.5 && t<11){
    const piece=t<3.6?"BW":t<6.5?"GW":t<7.7?"RW":"OW";
    if(t>=2)state.ring={pieces:[piece],color:"W"};
    state.daisyFocus=ease((t-1.5)/.25)*ease((11-t)/.25);
  }
  // Only preview the path on the stationary board, before and after making room.
  if((i===5 && t>=8 || i===6) && !state.token){
    const start=i===5 ? 8 : landings[i-1];
    state.guide={
      blocked:state.cube.sticker("UB","U")==="W",
      progress:ease((t-start)/(i===5 ? .5 : .32)),
      opacity:ease((landings[i]-turnLength(next.token)-t)/.1)
    };
  }
  if(t>=14 && t<25){
    const {end,face}=crossTurns.find(turn=>t<turn.end);
    if(state.cube.sticker("U"+face,face)===state.cube.sticker(face,face)){
      state.attention={bright:["U"+face+":U","U"+face+":"+face,face+":"+face]};
      state.emphasis=ease((end-t-turnLength(face+"2"))/.25)*ease((t-end+2.4)/.3);
    }
  }
  return state;
}

// [main cut, animation score]. Duplicate source times hold the board.
// Keep the regrips and compress the later holds rather than dropping turns.
const timeline=[
  [31.5,22],[32,22.5],[34.5,22.5],[38.5,24.5],[40,26],[41,27],[44,29],
  [48,31],[49.5,32.5],[50,33],[51.5,35],[52.5,37],[53.5,39],
  // Hold the next destination after the regrip. Each learned set takes one second.
  [54,39.25],[55.25,39.25],[57.25,41.25],[57.75,41.5],[58.5,42.5],[59.5,43.5],
  [60.5,44.5],[61,45],[62.25,45],[62.75,45.25],[65.75,47.5],
  [66.25,47.75],[67,48.75],[68,49.5],[68.5,49.75],[69.25,50.75],[70.25,51.5],
  [71.25,54],[72.25,54.8],[72.75,55.5],[73.75,57.5],[74.5,58.5],
  [75.5,59.5],[76.5,60.5],[77.5,62.5],[79.5,65],[84,70],[90,76],[91.1,78],[91.95,78.85],
  [93,81],[94.5,82.5],[95.5,85],[101,90.5],[101.5,90.5],[103,92],
  // Trim the holds between the three corner views, keeping the camera sweeps.
  [104.75,94.25],[105.5,95.55],[106.2,96.25],[107,98.5],
  [108.75,100.5],[110,102.5],[114.5,107],[115.5,107],[118,109.5],[120,111],[121,112],[122.2,113.4],[123.6,115.1],[126,117.5]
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
// Isolated layer turns connect four-move groups. Share the cue with audio.
export function layerCue({token,hand},time){
  return time>=62.25 && !hand && /^[UD]'?$/.test(token);
}
export const storyGoals=[11,26.5,52.5,59.5,70.25,77.5,90,103,121];

function solve(t){
  const i=timeline.findLastIndex(([at])=>at<=t);
  const [a,from]=timeline[i],[b,to]=timeline[i+1];
  const {state}=playback(from+(to-from)*(t-a)/(b-a));
  if(t<40.5){
    const mix=ease((t-40)/.5);
    // Hold the top and both side faces in view until the fourth turn lands.
    const reveal=ease((t-38.5)/.75);
    state.camera=[36,30-60*reveal+54*mix];
    if(t>=32 && t<34.5 || t>=38.5 && t<40){
      const corner=t<34.5?"UFR":"DFR";
      state.attention={cornerOnly:true,bright:["D:D","DR:D","DF:D","DB:D","DL:D","F:F","R:R",
        ...[...corner].map(face=>corner+":"+face)]};
      state.emphasis=ease(Math.min(t<34.5?t-32:t-38.5,t<34.5?34.5-t:40-t)/.2);
    }
  }
  // Follow the same stickers across turns. A hidden sticker stays hidden.
  if(t>=32 && t<41)state.ring={pieces:["GOW"],color:"W"};
  if(t>=41 && t<53.25)state.ring={pieces:["GOW","GO"],color:"O"};
  if(t>=41 && t<43.25)state.emphasis=1;
  state.countIn=t>=33.75 && t<34.5 || t>=43.25 && t<44;
  if(t>=34.5 && t<38.5 || t>=44 && t<48){
    // Preview the direction for a quarter beat. The number follows the turn.
    state.teaching=true;
    state.fraction=ease((state.beatProgress-.25)/.75);
    state.cue=ease(state.beatProgress/.16)*ease((1-state.beatProgress)/.2);
  }
  if(from===to && t>=54 && t<71){
    // Both destinations are on the front right after the camera has settled.
    const age=t-a;
    const reveal=ease(Math.min(age,b-t)/.35);
    state.camera=[20+25*reveal,24];
    state.slot={edge:"FR",preview:reveal};
    state.token=state.hand=null;
    state.fraction=0;
  }
  // Interpolate the visible yaw once across the join. Subtract any
  // rotation already supplied by a whole-cube regrip.
  if(t>=40 && t<41){
    const grip=t<40.5?0:state.fraction;
    state.camera[0]=36+34*ease(t-40)-90*grip;
  }else if(t>=53.5 && t<54.35){
    const grip=t<54?state.fraction:1;
    state.camera[0]=20+115*ease((t-53.5)/.85)-90*grip;
  }else if(t>=60.5 && t<61.35){
    state.camera[0]=-20+65*ease((t-60.5)/.85);
  }else if(t>=83.325 && t<84.5){
    const grip=t<84?0:state.fraction;
    state.camera[0]=225-270*ease((t-83.325)/1.175)+90*grip;
  }
  // Reuse the same motion curve as well as the same beat length.
  if(t>=51.5 && state.hand && state.token){
    const {end}=storyTurns.find(turn=>turn.end>t);
    state.beatProgress=1-(end-t)/.25;
    state.fraction=ease((state.beatProgress-.12)/.88);
  }
  if(layerCue(state,t)){
    const progress=state.beatProgress;
    state.fraction=ease((progress-.3)/.7);
    state.cue=ease(progress/.12)*ease((1-progress)/.2);
  }
  if(t>=77.5 && t<79.5)state.focus=ease((t-77.5)/.2);
  if(t>=103 && t<104.4)state.whiteFaceFocus=ease((104.4-t)/.4);
  // Keep the target in sight at the end of each complete set. The extra
  // second comes from the yellow reveal, so the last half turn stays on beat.
  if(t>=62.25 && t<65.75)state.ring={pieces:["BRW"],color:"W"};
  if(t>=96 && t<101.5){
    state.attention={cornerOnly:true,bright:["DF:F","DR:R","DFR:D","DFR:F","DFR:R","UFR:U","UFR:F","UFR:R"]};
    state.emphasis=.6*ease((t-96)/.2)*ease((101.5-t)/.2);
  }
  if(t>=94.5 && t<101.5)state.ring={pieces:["GOY"],color:"Y"};
  if(t>=101.5 && t<103)state.ring={pieces:["GRW"],color:"W"};
  if(t>=107 && t<118){
    const piece=t<108.75 || t>=115.5?"BOY":"BRY";
    state.ring={pieces:[piece],color:"Y"};
  }
  if(t>=93 && from===to){
    state.token=null;
    state.fraction=0;
  }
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
  state.hint=hints.find(([start,end])=>t>=start && t<end)?.[2];
  state.title=captions.findLast(([at])=>at<=t)[1];
  return state;
}
