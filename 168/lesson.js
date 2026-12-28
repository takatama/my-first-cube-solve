import {Cube,inverse} from "../src/engine/cube.js";
import {pieceTrace} from "../src/engine/geometry.js";
import {ease} from "../src/reel/score.js";
import {drawMidnightFrame} from "../src/reel/render.js";
import {score} from "./score.js";
import {captions} from "./captions.js";

export const duration=360.7;
const tokens=score.flatMap(s=>s.moves.map(m=>m[2]));
const boards=[new Cube().apply(inverse(tokens))];
for(const token of tokens)boards.push(boards.at(-1).turn(token));
let offset=0;
const scenes=score.map(({step,start,moves,focus},index)=>{
  const scene={id:index+1,step,focus,start:start/30,moves,offset,
    landing:(start+moves.at(-1)[1])/30};
  offset+=moves.length;
  return scene;
});
export const chapters=[1,8,12,18,32,38,43,48,55].map(id=>scenes[id-1].start);
const finishes=[7,11,17,25,31,37,42,54,61];
const goals=finishes.map(id=>scenes[id-1].landing);
const hands=[13,15,17,19,21,23,25,27,29,31,32,34,37,45,47,49,50,51,53,57,59];
const lifts=[pieceTrace({sourceSticker:["RB","R"],moves:["B"]}),
  pieceTrace({sourceSticker:["FR","F"],moves:["R"]})];

// Unwrapped angles keep the camera on one continuous path through the
// back of the cube. Hold the front fixed once Step 6 establishes the grip.
const views=[
 [0,32,28],[3,32,28],[5.8,-31,34],[10,-31,34],[11.8,54,-23],[13,54,-23],
 [15.2,39,21],[17.8,39,21],[19.8,128,32],[25,134,44],[31,134,44],[32,91,81],
 [34.1,8,27],[39,8,27],[40.9,79,24],[45.3,79,24],[47,164,25],[49.3,164,25],
 [51,256,24],[55.1,256,24],[56.2,300,-58],[56.9,300,-58],[58.7,387,22],
 [61.1,387,22],[62.4,345,38],[63.6,345,38],[65,396,27],[73.4,396,27],
 [74.3,396,-25],[76.6,431,31],[79.73,431,31],[80.57,328,27],
 [94.99,328,27],[95.83,392,27],[102,392,27],[104,495,32],[105.9,558,8],
 [107.76,558,8],[108.91,395,22],[114.5,395,22],[116.2,406,59],
 [118.9,406,59],[119.8,329,38],[120.16,329,38],[121,393,26],
 [127,393,26],[129.1,427,28],[131.8,392,26],[138.33,392,26],[139.17,328,26],
 [145,328,26],[147,335,53],[148.3,335,53],[149.3,394,44],[151.8,394,28],
 [156.7,394,28],[157.4,396,-24],[159,484,37],[161.2,393,26],
 [168.27,393,26],[169.1,327,26],[173,327,26],[175.7,403,18],[180.7,403,18],
 [182.5,428,32],[184.43,428,32],[185.27,324,32],[193.83,324,32],[194.67,399,38],
 [204.2,399,38],[205.2,401,76],[206.3,401,76],[207.8,442,16],[209,442,16],
 [211.2,283,21],[212.75,358,72],[218,358,72],[220,397,22],[223.7,474,24],
 [225,474,24],[227,360,88],[230.6,360,88],[233.8,390,28],[238.1,390,28],
 [240.1,356,19],[243.2,356,19],[245,397,33],[249.6,397,33],[250.8,414,47],
 [252.4,397,28],[254,397,28],[256,397,-72],[258.6,397,-28],[262,397,-28],
 [263.8,397,28],[267.8,397,28],[270,397,-21],[275.75,397,-29],[277.1,397,29],
 [278.8,397,29],[280.6,397,-27],[287.5,397,-27],[288.3,397,-45],[289.8,397,-45],
 [290.65,397,27],[291.6,397,27],[293,397,-30],[295.5,397,-73],[298,397,-24],
 [301.7,397,32],[304,397,32],[306,397,-17],[308.2,397,-17],[310.5,397,36],
 [312.4,397,36],[314.4,397,-74],[316.8,397,-26],[318.8,345,-35],
 [321.8,345,-35],[323.2,350,-72],[325.7,397,-36],[333.3,397,-36],
 [335.4,348,-42],[337.5,397,-42],[347,397,-42],[350.2,397,-20],
 [352.8,382,18],[354.5,382,18],[357,405,32],[360.7,405,32]
];
function camera(t){
  const i=views.findLastIndex(v=>v[0]<=t);
  const a=views[i],b=views[i+1]??a;
  const p=b===a?0:ease((t-a[0])/(b[0]-a[0]));
  return [1,2].map(j=>a[j]+(b[j]-a[j])*p);
}

function highlight(state,scene,t,done){
  const {id,focus,step}=scene,{cube}=state;
  const bright=[],pairRings=[],destinations=[];
  const light=(pos,face,ring=false)=>{
    const key=pos+":"+face;
    bright.push(key);
    if(ring)pairRings.push(key);
  };
  const mark=(piece,colors)=>{
    const p=cube.locate(piece);
    for(const f of p)light(p,f,colors.includes(cube.sticker(p,f)));
  };
  if(step===1){
    state.daisyFocus=id>1?1:0;
    if(focus.length)state.ring={pieces:id===6?["OW"]:focus,color:"W"};
  }
  if(id===6 || id===36){
    const blocked=!done;
    const age=blocked?t-scene.start-.25:t-scene.landing;
    if(age>0 && (t<scene.start+scene.moves[0][0]/30 || done))
      state.guide={lift:lifts[Number(id===36)],blocked,opacity:ease(age/.18),progress:ease(age/.52)};
  }
  if(id===1 || state.clearAge!=null)return;
  if(step===1)return;
  for(const f of "URFDLB")light(f,f);
  if(step===2){
    const [piece]=focus;
    mark(piece,piece.replace("W",""));
    const p=cube.locate(piece);
    const side=[...p].find(f=>"FRBL".includes(f));
    if(side && cube.center(side)===piece.replace("W",""))light(side,side,true);
    for(const side of "FRBL")if(cube.isSolved("D"+side))light("D"+side,side);
  }
  if(step===3){
    const colors=id<18?"GO":id<26?"BO":"BR";
    const corner=colors+"W";
    const paired=[15,17,23,25,29,31].includes(id);
    const edge=[14,22,28].includes(id);
    if(id===18 || id===19){
      mark("BO","BO");mark("BOW","W");
    }else if(edge){
      mark(colors,colors);
      for(const f of "FRBL")if(colors.includes(cube.center(f)))light(f,f,true);
    }else{
      mark(corner,[15,23,29].includes(id)&&!done?colors:"W");
      if(paired)mark(colors,"");
    }
    if([12,20,26].includes(id)){
      for(const f of "FRBL")if(colors.includes(cube.center(f))){
        light("D"+f,f,true);light(f,f);
      }
    }
    if([13,17,21,25,27,31].includes(id)&&!done){
      const p=id===25 || id===31?"DLF":"DFR";
      for(const f of p)if(f!=="D")destinations.push(p+":"+f);
    }
  }
  if(step===4){
    for(const f of "FRBL")light("U"+f,"U");
    mark(id===32?"GY":focus[0],"Y");
    if(id===32)mark("GR","");
    if(id===36&&!done)light("UR","U",true);
  }
  if(step===5){
    state.compareSides=true;
    for(const piece of focus)mark(piece,t>scene.start+4 || id===40?"Y":piece.replace("Y",""));
  }
  if(step>=6){
    const colors=id===43?"W":id===46?"BR":id===48?"GR":id===55?"WY":
      [52,53,56,57].includes(id)?"W":"Y";
    for(const piece of focus)mark(piece,colors);
    if(id===44 && t<255)mark("GRW","W");
    if(id===46 || id===48){
      for(const f of "FRBL"){
        const v=cube.sticker("D"+f,f);
        if(colors.includes(v))light("D"+f,f,true);
      }
      destinations.push("DF:F","DR:R");
    }
    if(id===50 && done)mark("BOY","Y");
    if(id===56 && t>=322 && !done)mark("BOY","Y");
    if(id===54 || id===60)for(const f of "FRBL")light("D"+f,f,true);
    if(id===61)light("F","F",true);
  }
  state.attention={bright,pairRings,destinations,keepRingsLit:true};
  state.emphasis=.88;
}

function mainFrame(time){
  const t=Math.max(0,Math.min(duration,time));
  const scene=scenes.findLast(s=>s.start<=t);
  const {id,step,moves,offset,landing,start}=scene;
  const frame=(t-start)*30;
  const i=moves.findIndex(m=>frame<m[1]);
  const done=i<0,age=t-landing;
  const cube=boards[offset+(done?moves.length:i)];
  const [from,to,token]=moves[done?moves.length-1:i];
  const slow=id===13 || id===15;
  const progress=(frame-from)/(to-from);
  const fraction=done?0:ease((progress-(slow?.22:0))/(slow?.78:1));
  const [title,hint,after]=captions[id-1];
  const state={id,cube,step,token:done?null:token,fraction,camera:camera(t),
    title:done&&after?after:title,hint:done?null:hint};
  const lead=(frame-moves[0][0])/30;
  const isHand=hands.includes(id);
  if(!done && !'xyz'.includes(token[0]) && (!isHand || slow)){
    state.cue=ease((frame-from+8)/6)*ease((to-frame)/4);
  }
  if(done && finishes.includes(id))state.clearAge=Math.max(0,age);
  if(id===1 || id===2)state.flower=t;
  if((id===9 || id===11) && frame>=moves[0][1] && !done){
    state.title="合ったら半回転";
    state.hint=null;
  }
  if(id===12 && t<59.7)state.title="３組入れよう";
  if(step===3){
    const index=id<18?0:id<26?1:2;
    state.pair={index,join:scenes[[14,22,28][index]].landing};
  }
  if(id===18 && t<104.5)state.hint="オレンジと青を探そう";
  if(id===19 && done)state.hint="別々なら、１個ずつ確認";
  if(id===27 && lead>=0&&!done)state.hint="見本　右の４手 × "+(3-Math.floor(i/4));
  if(id===14 && t<76.1)state.title="白が下を向いた";
  if(id===32 && t<176.7)state.title="残りの１か所";
  if(id===38 && t>=210)state.title="向かい合う２辺";
  if(id===38 || id===41){
    state.exchange=lead<-.45||done?-1:i<4?0:i===4?1:1.5;
  }
  if(isHand && step<6){
    state.left=moves[0][2]==="U'";
    if(slow && lead>=-.75 && age<.46){
      state.rhythm=lead;
      state.title=state.left?"左の４手":"右の４手";
    }else if(id!==27 && !done && (lead>=-1.7 || [15,23,25,29,31,34,37].includes(id))){
      state.choice=lead<-.95?"both":state.left?"left":"right";
    }
  }
  if(id===43 && t<247.6)state.hint="白い面で合わない角を探そう";
  if(id===44 && t>255)state.title="下の角を真下へ";
  if(id===50 && done)state.hint="緑と赤の角は上にある";
  if(id===55 && t<312.9)state.hint="同じ面にあれば、その面を下に";
  if(id===55 && t>=314 && !done)state.title="緑の面を半回転";
  if(id===56 && t>322)state.hint="もう一つは黄色";
  if((id>=44&&id<=54 || id>=56&&id<=60)&&!done){
    if(lead>=-1.5 || !state.hint)state.limit=lead<-.85?"both":isHand?"right":"bottom";
  }
  highlight(state,scene,t,done);
  return state;
}
// Replay the corresponding moments of this very solve while the narration
// compares the two sides. The underlying board is at rest in both windows.
export function lessonAt(t){
  const frame=mainFrame(t);
  const making=t>=92.9 && t<95;
  const inserting=t>=166 && t<168.26;
  if(making || inserting){
    const age=t-(making?92.9:166);
    frame.review={
      title:making?"下の角と同じ側":"手前の白と同じ側",
      task:making?"ペアを作るとき":"ペアを入れるとき",
      sides:(making?[15,23]:[25,17]).map(id=>{
        const s=scenes[id-1];
        const end=s.landing,start=s.start+s.moves[0][0]/30;
        const pos=Math.min(1,Math.max(0,(age-.82)/1.06));
        const side=mainFrame(start+(end-start)*pos);
        // Keep both examples facing the viewer throughout the replay.
        side.camera=[side.left?-34:34,21];
        side.cue=0;
        return side;
      })
    };
  }
  if(frame.id===40 && t>=227)frame.overhead=true;
  return frame;
}

export function drawLesson(canvas,t){
  drawMidnightFrame(canvas,lessonAt(t),goals,t);
}
