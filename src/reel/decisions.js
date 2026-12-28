import {Cube,IS,MIRIS,inverse} from "../engine/cube.js";
import {story,storyTurns} from "./story.js";
import {ease} from "./score.js";

// Source seconds, inserted seconds. Pause only between complete actions.
const later=[[75.75,2],[79,4],[87,8]];
const original=[[42,3],[56.25,2],...later];
const guided=(slotCut,fixed)=>[[42,1],slotCut,[56.25,3],[57.75,3],[68.5,1],...later.filter(([at])=>!fixed || at!==79)];

// K adds inspection time at rest, before the original turns begin.
const setupCuts=[[31.5,3],[54.5,1],[62.25,2],[62.75,1.5],[65.75,1.5],[75,2]];
// The negative length skips the four setup moves in L.
const directCuts=[[40,2.5],[40.5,1],[72.25,1.5],[72.75,-1]];
// L starts with a different legal scramble. Rewind the unchanged opening
// from the position after K's yellow setup, caching each board for seeks.
function rewind(turns,board){
  const boards=new Map();
  for(const {end,token} of turns.slice().reverse()){
    boards.set(story(end).cube.key,board);
    board=board.apply(inverse([token]));
  }
  boards.set(story(0).cube.key,board);
  return cube=>boards.get(cube.key)??cube;
}
const directBoard=rewind(storyTurns.filter(turn=>turn.end<=70.25),story(73.75).cube);
const directTurns=storyTurns.filter(turn=>turn.end<=72.75 || turn.end>73.75);
// N lifts twice. A quarter turn before the second lift rejoins L's board.
const twoLiftTurns=storyTurns.map(turn=>turn.end===75.5?{...turn,token:"U"}:turn);
const twoLiftBoard=rewind(twoLiftTurns.filter(turn=>turn.end<=75.5),story(75.5).cube);
const twoLiftCuts=[[40,2.5],[40.5,1],[72.25,3],[73.75,2.5]];
const focusCuts=[[33,1.5],[49,5],[66.25,1],[94.5,2],[95.5,2],[96,1.5]];
const reviewAt=53.5;
const skipSetup=3; // Enter the split screen after the setup turn has landed.
const question=1.5;
const insertAt=5.5;

const pickupStart=6.75;
export function withDecisions(base,trial="H",ruleSeconds=2.5,{spareSeconds=0,exampleSeconds=0}={}){
  const finish=trial==="V",align=finish || trial==="T",sides=align || trial==="S",fixed=sides || trial==="O",twice=trial==="N" || fixed,focus=trial==="M" || twice;
  if(focus)trial="L";
  const review=["J","K","L"].includes(trial),slotAt=review?reviewAt:50;
  const cuts=trial==="H"?original:guided([slotAt,review?6:8],fixed);
  if(trial==="K" || trial==="L"){
    cuts.push(...setupCuts,...(twice?twoLiftCuts:trial==="L"?directCuts:[[72.25,3]]));
    if(focus)cuts.push(...focusCuts);
    if(finish)cuts.push([101,7],[102,4.5]);
    if(align)cuts.push([84.5,1.5],[89.5,1.5]);
    if(sides)cuts.push([83,2]);
    if(fixed){
      // Move the four-second comparison into the first lift's landing.
      for(const [i,[at,length]] of cuts.entries()){
        if(at===72.25)cuts[i]=[at,length+spareSeconds];
        if(at===73.75)cuts[i]=[at,length+4+exampleSeconds];
        if(at===94.5)cuts[i]=[at,ruleSeconds+(align?4.5:length)];
        if(align && at===95.5)cuts[i]=[at,5];
        if(align && at===96)cuts[i]=[at,3];
      }
    }
    cuts.sort((a,b)=>a[0]-b[0]);
  }
  const delay=t=>cuts.reduce((sum,[at,length])=>sum+(t>at?length:0),0);
  const beats=start=>IS.map((token,beat)=>({token,hand:{beat},end:start+(beat+1)/4}));
  const slots=slotAt+delay(slotAt);
  const shift=delay(Infinity);
  const recap=fixed?73.75+delay(73.75)+1.25:79+delay(79),exchange=87+delay(87);
  return {
    duration:base.duration+shift,
    turns:twice?twoLiftTurns:trial==="L"?directTurns:storyTurns,
    cues:base.cues.map(c=>({...c,time:c.time+shift})),
    landing:t=>base.landing(t)+delay(t),
    addedTurns:[
      ...(focus?beats(49+delay(49)+2.5):[]),
      ...(review?beats(slots+question+insertAt-skipSetup):
        trial==="I"?[{token:"U'",end:slots+skipSetup},...beats(slots+insertAt)]:[]),
      ...beats(recap+2),
      ...(exampleSeconds?beats(recap+4+pickupStart):[]),
      {token:"U",end:exchange+1.5},{token:"U'",end:exchange+6}
    ],
    frame(time){
      for(const [at,length] of cuts){
        if(time<at)break;
        if(time<at+length){
          const age=time-at;
          if(at===73.75 && exampleSeconds && age>=5.25){
            if(age<5.25+exampleSeconds)return {t:at,pickup:age-5.25};
            return {t:at,lesson:age-exampleSeconds};
          }
          return {t:at,lesson:age};
        }
        time-=length;
      }
      return base.frame(time);
    }
  };
}

// Both examples are legal positions. The left example is the actual shot.
// Build the opposite example backwards from the same complete yellow cross.
const cross=story(84.5).cube;
const examples=[story(75.75).cube,cross.apply(inverse(IS))];
// The same symmetric cross, one mirrored set away on each side.
const symmetricCross=new Cube().turn("x2").turn("U2");
const symmetricStarts=[IS,MIRIS].map(moves=>symmetricCross.apply(inverse(moves)));
export function liftExample(left,age,trial){
  const moves=left?MIRIS:IS;
  const initial=(trial==="O" || trial==="P")?symmetricStarts[Number(left)]:left?examples[0]:trial==="N"?twoLiftBoard(story(72.75).cube):examples[1];
  return {...fourMoves(initial,moves,age-2),camera:[left?-31:31,36],
    target:initial.piece(left?"LF":"FR"),yellow:true,count:3};
}

function fourMoves(initial,moves,elapsed){
  const beat=Math.min(4,Math.max(0,elapsed*4)),i=Math.floor(beat);
  return {cube:initial.apply(moves.slice(0,i)),token:moves[i],
    fraction:ease((beat-i-.12)/.88)};
}

// The original cut starts with a sideways yellow above the open slot.
// Use it only as a cutaway, then return to the main board after the comparison.
const pickupBoard=story(72.75).cube;
export function pickupExample(age,midnight=false){
  const elapsed=age-pickupStart;
  const pan=ease((age-3)/1.5),moving=elapsed>=0 && elapsed<1;
  return {...fourMoves(pickupBoard,IS,elapsed),step:4,count:3,task:"別の配置",
    camera:[45-14*pan,23+10*pan],yellow:age>=3,inSlot:!moving,
    attention:age<3?{bright:["FR:F","FR:R"],columnsOnly:true}:null,
    slot:age>=3 && age<4.5?{edge:"FR",preview:1-pan}:null,
    target:age>=4.5?pickupBoard.piece("UR"):null,
    title:age<3?"中段に黄色がない？":midnight && elapsed>=0?"黄色を中段へ":
      elapsed<1?"空きスロットを右手前に":"黄色が中段に来た！",
    choice:age>=4.5 && elapsed<0?{left:false,progress:ease((age-5.25)/.35)}:null,
    hand:moving?{left:false,beat:Math.floor(elapsed*4)}:null};
}

// Rewind the two real inserts by one setup turn. Both examples land together.
const inserts=[story(50).cube,story(57.75).cube];
export function slotExample(left,age,trial){
  const board=inserts[Number(left)],side=left?"L":"R";
  const ready=trial==="N"?twoLiftBoard(board):trial==="L"?directBoard(board):board;
  const turn=left?"U":"U'",corner=left?"ULF":"UFR";
  const pair=[ready.piece(corner),ready.piece("U"+side)];
  const state=age<3?
    {cube:ready.turn(left?"U'":"U"),token:turn,fraction:ease(age-2),
      cue:ease((age-1.75)/.25)*ease((3-age)/.2)}:
    fourMoves(ready,left?MIRIS:IS,age-insertAt);
  const {cube}=state;
  const bright=["F:F",side+":"+side];
  for(const piece of pair){
    const p=cube.locate(piece);
    for(const f of p)bright.push(p+":"+f);
  }
  return {...state,camera:[left?-30:30,26],attention:{bright,columnsOnly:true},
    ring:age<3?{pieces:pair,color:ready.center(side)}:{pieces:[pair[0]],color:"W"},
    emphasis:.85};
}

function choose(s,left,pair,age,length){
  const side=left?"L":"R",corner=left?"DLF":"DFR";
  const mix=ease(Math.min(age,length-age)/.45);
  if(!pair)s.camera=[s.camera[0]*(1-mix)+(left?-12:12)*mix,s.camera[1]];
  const bright=pair?["UF:F","UF:U","F:F",corner+":F",corner+":"+side,side+":"+side]:
    ["LF:F","UL:U","U:U"];
  s.attention={bright};
  s.emphasis=pair ? .86*mix : 1;
  if(pair)s.ring={pieces:[s.cube.piece("UF"),s.cube.piece(corner)],color:s.cube.center("F")};
  else s.yellow=false;
  s.title=pair?"角はどっち？":"黄色はどっち？";
  s.choice={left,progress:ease((age-length*.38)/.4)};
  if(s.choice.progress>0)s.title=pair?"角のある側を使う":"黄色のある側を使う";
}

function matchEdges(s,a){
  const matched=s.cube.turn("U");
  const pair=[matched.piece("UR"),matched.piece("UB")];
  s.camera=[45+90*ease(a/.8)-135*ease((a-3)/1.5)+45*ease((a-7)/1),
    28+62*ease((a-3)/1.5)-62*ease((a-7)/1)];
  s.title=a<1.5?"上段を回して探す":a<3?"中央と合う２辺":a<4.5?"この２枚を追って":"上段だけで左と奥へ";
  if(a>=1.5)s.cube=matched;
  if(a>=1.5 && a<3){
    const column=["R:R","B:B","UR:R","UB:B"];
    s.attention={bright:column,pairRings:column,columnsOnly:true};
    s.emphasis=ease((a-1.5)/.22);
  }
  if(a>=3 && a<7.5){
    s.ring={pieces:pair,color:"Y"};
    s.attention={bright:["R:R","B:B","UR:R","UB:B","UR:U","UB:U","UL:U","U:U"]};
    s.emphasis=.8*ease((a-1.5)/.3)*ease((7.5-a)/.4);
  }
  if(a>=1 && a<1.5 || a>=5 && a<6){
    s.token=a<1.5?"U":"U'";
    s.fraction=ease(a<1.5?(a-1)*2:a-5);
    if(a<1.5)s.cue=ease((a-1)/.08)*ease((1.5-a)/.1);
  }
  if(a>=6)s.cube=matched.turn("U'");
  if(a>=4.5 && a<7)s.overhead=true;
  if(a>=6)s.title="左と奥に置いたら";
}

function teachInsertion(s,t,age,review){
  if(review && t===reviewAt && age!=null){
    s.title="なぜ右だった？";
    if(age>=question){
      s.slots=true;
      s.examples=age-question+skipSetup;
      s.title=age<3?"手前の白に注目":"白と同じ側の４手";
    }
    return;
  }
  if(t>=32 && t<33.75)s.hint="白を手前に";
  if(t>=41 && t<43.25){
    s.title=t<42?"辺と中央を合わせる":"次は左の４手";
    s.hint=null;
  }
  if(t>=48 && t<50){
    s.hint="白を手前に持ち替える";
    if(t>=49)s.ring={pieces:["GOW"],color:"W"};
  }
  if(t>=50 && t<51.5){
    s.title=review?"角を点線の真上へ":"白が右にある";
    s.emphasis=1;
    s.ring={pieces:["GOW"],color:"W"};
    if(age!=null){
      s.examples=age;
      s.slots=true;
      s.title=age<1.75?"２色で入れ先を探す":age<3.25?"角を点線の真上へ":
        age<5?"白を手前に":age<6.5?"白と同じ側の４手":"ペアが入った！";
    }
  }
  if(review && t>=51.5 && t<52.5)s.ring={pieces:["GOW"],color:"W"};
  if(t>=57.25 && t<58.5 || t>=68 && t<69.25){
    const second=t<60,ready=t>=(second?57.75:68.5);
    s.insertReady=ready;
    s.title=ready?"白と同じ側の４手":"白を手前に";
    s.ring={pieces:[second?"BOW":"BRW"],color:"W"};
    if(ready)s.emphasis=1;
    if(ready && second){
      s.choice={left:true,progress:age==null?1:ease((age-1.5)/.35)};
      if(!s.choice.progress)s.title="白はどっち？";
    }
  }
}

export function guideDecision(s,t,age,trial="H"){
  const finish=trial==="V",align=finish || trial==="T",sides=align || trial==="S",paced=sides || trial==="P",fixed=paced || trial==="O",twice=trial==="N" || fixed,focus=trial==="M" || twice;
  if(focus)trial="L";
  const extended=trial==="K" || trial==="L";
  const setup=extended && (setupCuts.some(([at])=>at===t) || t===72.25 || directCuts.some(([at])=>at===t));
  if(twice && (t<75.5 || t>=126))s.cube=twoLiftBoard(s.cube);
  else if(!twice && trial==="L" && (t<72.75 || t>=126))s.cube=directBoard(s.cube);
  const hold=focus && focusCuts.some(([at])=>at===t) || twice && t===73.75;
  decisions(s,t,setup || hold?undefined:age,trial);
  if(extended)guideSetup(s,t,age);
  if(trial==="L")guideDirect(s,t,age);
  if(focus)guideFocus(s,t,age);
  const replay=fixed && t===73.75 && age!=null && age>=1.25;
  if(twice)guideGoals(s,t,replay?Math.max(1.25,age-4):age);
  if(fixed){
    if(replay && age<5.25){
      s.examples=age-1.25;
      s.title=s.examples<2?"中段の黄色と同じ側":"どちらも十字に";
    }
    guideFixed(s,t,age);
    if(paced)guidePace(s,t,age);
    if(sides)guideMatches(s,t,age);
    if(align)guideAlignment(s,t,age);
    if(finish)guideFinish(s,t,age);
  }
}

function decisions(s,t,age,trial){
  const teachSlots=trial!=="H",review=["J","K","L"].includes(trial);
  // Land directly at the working angle. Only the outline fades during the
  // preview, so neither the preview nor the question reverses the pan.
  if(t>=53.5 && t<55.25){
    const grip=t<54?s.fraction:1;
    s.camera[0]=20+90*(ease((t-53.5)/.7)-grip);
  }
  if(t>=60.5 && t<62.25)s.camera[0]=-20+40*ease((t-60.5)/.7);
  // Keep the same two positions through the answer and all four turns.
  if(s.hand && t>=50 && t<77.5 && !(t>=62.75 && t<65.75)){
    s.choice={left:s.hand.left,progress:1};
  }
  if(teachSlots && (t<55.25 || t>=57.25 && t<71.25))return teachInsertion(s,t,age,review);
  if(t>=41 && t<43.25){
    s.hint=null;
    s.title=t<42?"辺と中央を合わせる":"角のある側を使う";
    if(t>=42)s.choice={left:true,progress:1};
  }
  if(t>=55.25 && t<57.25){
    s.title=t<56.25?"角を入れる":"ペアを作る";
    if(t>=56.25)s.ring={pieces:["BOW","BO"],color:"O"};
  }
  if(t>=73.75 && t<76.5)s.hint=null;
  if(t>=75.75 && t<76.5){
    s.title="黄色のある側を使う";
    s.choice={left:true,progress:1};
  }
  if(t>=89.5 && t<90)s.title="上段を合わせる";
  if(t>=84 && t<89.5){
    s.title=t<87?"向かい合うなら１度交換":"手前と右を交換";
    s.exchange=(t<87?t-84.5:t-87);
  }
  if(age==null)return;
  Object.assign(s,{hand:null,token:null,fraction:0,cue:0,hint:null,exchange:null});
  if(t===42)choose(s,true,true,age,3);
  if(t===56.25)choose(s,false,true,age,teachSlots?3:2);
  if(t===75.75)choose(s,true,false,age,2);
  if(t===79){
    s.title=age<2?"黄色を手前に":"同じ側の４手";
    s.examples=age;
  }
  if(t===87)matchEdges(s,age);
}

// The two bottom edges identify the gap even if the corner is twisted.
// Follow its stickers by piece identity while the top turns into position.
function showGap(s,piece){
  const p=s.cube.locate(piece);
  const edges=["DF:F","DR:R"];
  const bright=[...edges,...[...p].map(face=>p+":"+face)];
  s.slot=s.ring=null;
  const white=[...p].find(face=>s.cube.sticker(p,face)==="W");
  s.attention={bright,columnsOnly:true,pairRings:[...edges,p+":"+white]};
  s.emphasis=.83;
}

function guideSetup(s,t,age){
  if(t>=31.5 && t<33.75){
    showGap(s,"GOW");
    s.title=age!=null && age<1.5?"下段の辺は緑とオレンジ":"同じ２色の角を真上へ";
    s.hint=t<32?"白・緑・オレンジの角":"白を手前に";
    if(t<32)s.fraction=ease((t-31.5)/.5);
  }
  if(t>=54.5 && t<56.25){
    if(t<55.25){
      showGap(s,"BOW");
      s.title="白い角はもう真上";
    }else{
      s.choice=null;
      s.hand={...s.hand,repeats:1};
      s.ring={pieces:["BOW"],color:"W"};
    }
  }
  if(t>=60.5 && t<62.75){
    s.hint=null;
    if(t>=62.25){
      showGap(s,"BRW");
      s.title="青と赤の間の真上へ";
      s.hint="白・青・赤の角";
    }
  }
  if(t>=62.75 && t<65.75){
    s.title="白が上なら右を３回";
    s.hand={...s.hand,repeats:1};
    if(age!=null){
      showGap(s,"BRW");
      s.title="今度は白が上";
    }
  }
  if(t>=65.75 && t<66.25){
    s.title="次は青と赤の辺";
    s.ring={pieces:["BR"],color:"R"};
    s.hint="青を手前の中央へ";
  }
  if(t>=71.25 && t<72.75){
    s.title="黄色い辺で十字";
    if(t<72.25 || age!=null && age<1.5){
      s.target=null;
      s.focus=ease((t-71.25)/.8);
      s.hint="黄色い辺を４枚上へ";
    }else{
      s.title="横向きの黄色を中段へ";
      s.inSlot=true;
      s.hint="残した場所に黄色がない";
    }
  }
  if(t>=72.75 && t<73.75){
    s.title="横向きの黄色を中段へ";
    s.choice=null;
  }
  if(t>=73.75 && t<75)s.title="中段の黄色を手前に";
  if(t>=75 && t<75.75){
    s.title="真上の黄色をよける";
    s.ring={pieces:[s.cube.piece(t<75.5?"UL":"UR")],color:"Y"};
  }
  if(t>=75.75 && t<77.5)s.title=s.choice.progress?"中段の黄色と同じ側":"中段の黄色はどっち？";
}

function guideDirect(s,t,age){
  if(t>=31.5 && t<33.75){
    const p=s.cube.locate("GOW");
    const colors=[...p].filter(face=>s.cube.sticker(p,face)!=="W");
    s.attention.pairRings=["DF:F","DR:R",...colors.map(face=>p+":"+face)];
  }
  if(t>=40 && t<41){
    // See the orange sticker on the back edge before it reaches the right.
    const before=t<40.5,pan=before && age!=null?ease(age/1.1):1;
    const grip=before?0:s.fraction;
    s.camera=[36+89*pan-145*grip,-30+54*pan];
    if(before)s.fraction=age==null?ease((t-40)*2):0;
    const edge=before?"UB":"UR";
    s.ring=null;
    s.attention={columnsOnly:true,bright:[edge+":U",edge+":"+edge[1],"R:R"],
      pairRings:[edge+":"+edge[1],"R:R"]};
    s.emphasis=.9*pan;
    s.title=before && age!=null && age<1.25?"緑とオレンジの辺":"辺とセンターを合わせる";
  }
  if(t>=41 && t<42){
    s.title="オレンジがそろった！";
    s.ring=null;
    s.attention={bright:["UF:U","UF:F","F:F"],columnsOnly:true,pairRings:["UF:F","F:F"]};
  }
  if(t>=71.25 && t<72.75){
    const pan=ease(t-71.25);
    s.camera=[-20+65*pan,24-pan];
    s.title="黄色い辺で十字";
    s.hint="黄色い辺を４枚上へ";
    s.target=null;
    if(t>=72.25 && (age==null || age>=.5)){
      s.title="中段の黄色を手前に";
      s.hint=null;
      s.target=s.cube.piece("FR");
      s.inSlot=true;
    }
  }
}

// The two real examples share an orange center and differ in the side
// of the white corner. Follow both orange stickers as the pair forms.
const pairStarts=[story(56.25).cube,story(42).cube];
export function pairExample(left,age,trial){
  const board=pairStarts[Number(left)],corner=left?"DLF":"DFR";
  const cube=trial==="N"?twoLiftBoard(board):directBoard(board);
  const state=fourMoves(cube,left?MIRIS:IS,age-2.5);
  const pieces=[cube.piece(corner),cube.piece("UF")];
  const bright=pieces.map(piece=>{
    const p=state.cube.locate(piece);
    return p+":"+[...p].find(f=>state.cube.sticker(p,f)==="O");
  });
  return {...state,camera:[left?-24:24,27],ring:{pieces,color:"O"},
    attention:{bright},emphasis:.75,keepMatches:true};
}

function markColors(s,keys){
  s.ring=null;
  s.attention={bright:keys,pairRings:keys,columnsOnly:true};
  s.emphasis=.9;
}

function guideFocus(s,t,age){
  s.keepMatches=t>=40 && t<48 || t>=79.5 && t<93;
  if(t>=33 && t<33.75){
    s.title="この白を下へ";
    s.hint=null;
    if(age==null || age>=.4){
      s.attention.pairRings=["UFR:F"];
      s.attention.bright=["UFR:F","D:D"];
    }
  }
  if(t>=48 && t<49)s.hint=null;
  if(t===49 && age!=null){
    s.examples=age;
    s.pairs=true;
    s.title=age<1.5?"下の角はどっち？":age<3.5?"角と同じ側の４手":"上段にペア完成！";
  }
  if(t>=54.5 && t<55.25){
    markColors(s,["DF:F","DR:R","UFR:U","UFR:R"]);
    if(age==null || age>=.65){
      s.title="白を下へ";
      markColors(s,["UFR:F"]);
    }
  }
  if(t>=62.25 && t<62.75)markColors(s,["DF:F","DR:R","ULF:L","ULF:F"]);
  if(t===62.75 && age!=null){
    s.title=age<.7?"青と赤の真上！":"上の白を下へ";
    s.hand=null;
    markColors(s,age<.7?["DF:F","DR:R","UFR:F","UFR:R"]:["UFR:U"]);
  }
  if(t>=62.75 && t<65.75 && age==null)s.title="白を下へ・右を３回";
  if(t>=65.75 && t<66.25){
    if(age!=null && age<.6){
      s.title="角が入った！";
      s.hint=null;
      markColors(s,["DFR:F","DFR:R"]);
    }else{
      markColors(s,["UB:U","UB:B","F:F"]);
      s.title="青をセンターに合わせる";
      s.hint=null;
    }
    s.keepMatches=true;
  }
  if(t>=66.25 && t<68){
    s.title="青のペアを上へ";
    s.ring={pieces:["BRW","BR"],color:"B"};
    s.keepMatches=true;
    if(t<67)markColors(s,["UF:F","F:F","DFR:F"]);
  }
  if(t>=94.5 && t<96 || t===96 && age!=null){
    s.corner=s.hint=s.hand=null;
    s.keepMatches=true;
    if(t<95.5){
      s.title="角の緑とオレンジ";
      markColors(s,["UFR:U","UFR:F"]);
      s.camera=[45-90*ease(t-94.5),28-57*ease(t-94.5)];
    }else if(t<96){
      s.title=age!=null?"同じ色の下の辺":"２辺を角の下へ";
      s.camera=[-45+90*s.fraction,-29];
      markColors(s,age!=null?["L:L","F:F","DL:L","DF:F"]:["DL:L","DF:F"]);
    }else{
      s.title=age<.85?"２辺が角の下に":"黄色を下へ";
      markColors(s,age<1.05?["DF:F","DR:R","UFR:F"]:["UFR:R"]);
    }
  }
  if(t>=96 && t<101 && age==null){
    s.title="黄色が下を向くまで";
    s.hand={...s.hand,repeats:1};
  }
}

// Name the task before showing a hand. The pair and insertion recaps
// point to the visible cues, without asking about the hidden white face.
function guideGoals(s,t,age){
  if(t>=31.5 && t<70.25){
    // Recaps belong to the action that just finished.
    const [make,insert]=t<reviewAt || t===reviewAt && age!=null?[40,49]:
      t<60.5?[56.25,57.25]:[65.75,68];
    s.task=t<make?"角を下へ":t<insert || s.pairs?"ペアを作る":"ペアを入れる";
  }
  if(t>=33 && t<38.5)s.title=t<33.75?"角の白を下へ":"右の４手で下へ";
  if(t>=42 && t<48)s.title=t<43.25?"下の角は左":"左の４手";
  if(t===49 && age!=null)s.title=age<1.5?"上の辺と下の角":age<3.5?"下の角と同じ側":"ペアができた！";
  if(t>=49 && t<50 && age==null){
    s.title="ペアを入れる";
    s.hint="白を手前に";
  }
  if(t>=50 && t<52.5)s.title="ペアを点線の中へ";
  if(t===reviewAt && age!=null)s.title=age<1.5?"ペアが入った！":age<3?"手前の白に注目":"手前の白と同じ側";
  if(t>=55.25 && t<56.25)s.title="角の白を下へ";
  if(t>=56.25 && t<57.25)s.title=s.choice.progress?"下の角と同じ側":"上の辺と下の角";
  if(t>=57.75 && t<59.5 || t>=68.5 && t<70.25)
    s.title=s.choice.progress?"手前の白と同じ側":"手前の白に注目";
  if(t>=66.25 && t<68)s.title="上段にペアを作る";

  if(t>=71.25 && t<73.75){
    const pan=ease(t-71.25);
    s.camera=[-20+36*pan,24+9*pan];
    s.target=null;
    if(t<72.25 || age!=null && age<.5)return;
    s.target="GY";
    s.hint=null;
    s.inSlot=false;
    s.title=age!=null && age<1.75?"中段の黄色を上へ":"黄色が右なら右の４手";
    s.choice={left:false,progress:age==null?1:ease((age-1.45)/.35)};
  }
  if(t>=73.75 && t<74.5){
    const landed=age!=null && age<1.25;
    s.target=landed?"GY":"BY";
    s.inSlot=!landed;
    s.title=landed?"あと１枚！":"次の黄色を手前に";
    const pan=ease((age??2.5)-1.25);
    s.camera=[16+29*pan,33-10*pan];
  }
  if(t>=74.5 && t<75)s.title="次の黄色を手前に";
  if(t>=75 && t<75.5){
    s.token="U";
    s.title=age!=null && age<1?"真上も黄色！":"上段を回してよける";
    s.cue=age==null?ease((t-75)/.1)*ease((75.5-t)/.1):0;
  }
  if(t>=75.5 && t<77.5){
    s.ring=null;
    s.title=t<75.75 || !s.choice.progress?"真上が空いた！":"黄色が左なら左の４手";
  }
  if(t===79 && age!=null)s.title=age<2?"中段の黄色を上へ":"黄色と同じ側";
}

// In steps 6 and 7 only the layer turns, never the viewpoint, should
// move the visible centers sideways. Tilt only between complete actions.
function guideFixed(s,t,age){
  if(t>=79.5 && t<93){
    s.keepMatches=false;
    if(s.compareSides || t===87 && age!=null){
      s.compareSides=false;
      const bright=["U:U","UF:U","UR:U","UB:U","UL:U"];
      for(const f of "FRBL")bright.push("U"+f+":"+f,f+":"+f,"D"+f+":"+f);
      s.attention={bright,columnsOnly:true,pairRings:s.attention?.pairRings};
      s.emphasis=.95;
    }
  }
  if(t<94.5 || t>=121)return;
  const pitch=28-57*ease(t-94.5)+58*ease((t-103)/.8)
    -84*ease((t-104.4)/1.1)+26*ease(t-109);
  s.camera=[45,pitch];
  s.hint=null;
  s.limit=s.hand?"right":s.token?.startsWith("D")?"bottom":"both";
  if(t===94.5 && age!=null && age<2.5){
    s.title="持ち替えずにこの２つ";
    s.attention=null;
  }
  if(t>=95.5 && t<96){
    s.title="下段を右へ";
    markColors(s,["DL:L","DF:F"]);
  }
  if(t===96 && age!=null)s.limit="both";
  if(t>=101 && t<102)s.title="下段を左へ";
  if(t>=102 && t<103)s.title="白い面を戻す";
  if(t>=104.4 && t<110){
    s.title="下の角が残り２つ";
    s.corner=null;
    s.keepMatches=false;
    markColors(s,["DBL:D","DRB:D"]);
  }
  if(t>=110 && t<110.5 || t>=115.5 && t<116){
    markColors(s,["DRB:D"]);
  }
  if(s.token?.startsWith("D"))s.cue=1;
}

// Keep one instruction across the preview and the action. The colors and
// rings can change without asking the viewer to read another instruction.
function guidePace(s,t,age){
  if(t===reviewAt && age!=null && age<question)s.title="１つ完成！";
  if(t>=reviewAt && t<54.5 && age==null || t===54.5 && age!=null && age<.65)
    s.title="オレンジと青の真上";
  else if(t>=54.5 && t<56.25)s.title="角の白を下へ";
  if(t>=62.25 && t<62.75 || t===62.75 && age!=null && age<.7)
    s.title="青と赤の真上へ";
  else if(t>=62.75 && t<65.75)s.title="白が下を向くまで";
  if(t>=65.75 && t<66.25)s.title=age!=null && age<.6?"":"青をセンターに";
  if(t>=57.25 && t<57.75)s.title="手前の白に注目";
  if(t>=68 && t<68.5)s.title="";
  if(t===73.75 && age!=null && age<1.25)s.title="";
  if(t===87 && age!=null){
    s.title=age<1.5?"上段を回して探す":age<4.5?"センターと合う２辺":"上段だけで左と奥へ";
  }
  if(t>=89.5 && t<90.75)s.title="上段を合わせる";
  if(t>=94.5 && t<121){
    // Only the introductory rule shows both controls as available.
    if(t===94.5 && age!=null && age<2.5)return;
    if(t===96 && age!=null){
      s.title=age<1.05?"２辺が角の下に":"黄色が下を向くまで";
      s.limit=age<1.05?"idle":"right";
    }else if(t>=101 && t<102)s.limit="bottom";
    else if(s.limit==="both")s.limit="idle";
  }
}

// Carry the first match on top while looking around the back. Both
// comparisons finish overhead before the next instruction appears.
function guideMatches(s,t,age){
  if(t===87 && age!=null){
    if(age>=3 && age<4.5)s.title="隣り合う２枚！";
    return;
  }
  if(t<79.5 || t>=84.5)return;
  const elapsed=age??(t<83?t-83:2+t-83);
  const overhead=ease(elapsed/.85);
  if(elapsed>=0){
    // Continue the pan by 90 degrees, including the y' regrip.
    const leave=ease((elapsed-2)/1.5);
    s.camera=[225+45*(overhead+leave)+(t>=84?90*s.fraction:0),28+62*(overhead-leave)];
  }
  if(t>=84){
    s.ring={pieces:["UF","UB"].map(edge=>s.cube.piece(edge)),color:"Y"};
    return;
  }
  s.title=elapsed<0?"横の色、何枚合う？":"向かい合う２枚！";
  s.hint=elapsed<0?"上段を回して２枚以上探す":elapsed>=1?"残した１か所を右手前に":null;
  const rings=[];
  for(const face of ["F","B"]){
    const edge="U"+face;
    if(s.cube.sticker(edge,face)!==s.cube.center(face))continue;
    if(face==="F"?t<80.2:t<81.95)continue;
    if(face==="F"?t<81.2:elapsed<0)rings.push(edge+":"+face,face+":"+face);
    else rings.push(edge+":U");
  }
  s.attention.pairRings=rings;
}

// Keep both colors of the corner visible until their two edges arrive.
// Only then tilt down to show the yellow sticker's next destination.
function guideAlignment(s,t,age){
  if(t===84.5 && age!=null || t===87 && age>=7.25){
    s.exchange=-1;
    s.title=t===84.5?"向かい合うなら１度交換":"手前と右を交換";
  }
  if(t>=89.5 && t<93){
    s.camera[0]=45+270*ease((t-90.75)/1.9);
    if(t<90.75){
      s.title="上段の緑をセンターへ";
      markColors(s,[t<90?"UF:F":"UR:R","R:R"]);
      s.attention.keepRingsLit=true;
    }
  }
  if(t<94.5 || t>96 || t===96 && age==null || t===94.5 && age!=null && age<2.5)return;
  const corner=["UFR:U","UFR:F"],edges=["DF:F","DR:R"];
  s.keepMatches=false;
  s.camera=[45,28];
  if(t<95.5){
    s.title=age!=null && age<4.4?"右上の角":"緑とオレンジ";
    markColors(s,corner);
  }else if(t<96){
    const ready=age==null || age>=3.4;
    s.title="角の真下に同じ２色";
    s.limit=ready?"bottom":"idle";
    s.cue=ready?1:0;
    markColors(s,corner);
    s.attention.keepRingsLit=true;
    if(!ready)s.attention.destinations=edges;
    else s.attention.bright=[...corner,"DL:L","DF:F"];
  }else{
    const tilt=ease((age-1.75)/1.25);
    s.camera[1]-=57*tilt;
    s.title=age<1.75?"角の真下に同じ２色":"黄色が下を向くまで";
    s.limit=age<1.75?"idle":"right";
    markColors(s,age<1.75?[...corner,...edges]:["UFR:R"]);
  }
}

// The white sticker on the rear corner is hidden until the bottom turns.
// Follow its visible underside first, then switch to white on arrival.
function guideFinish(s,t,age){
  if(t>=101 && t<102){
    const landed=age!=null && age<2;
    const ready=age==null || age>=4.5;
    s.title=landed?"黄色が下を向いた！":ready?"右手前へ":"右奥の角";
    s.limit=ready?"bottom":"idle";
    markColors(s,landed?["DFR:D","DFR:F","DF:F","DFR:R","DR:R"]:["DRB:D"]);
    if(landed)s.attention.pairRings=["DFR:D"];
    else s.attention.bright=["DRB:D","DRB:R"];
    s.camera[1]=-29-21*(age==null?1:ease((age-1.5)/.75));
  }
  if(t>=102 && t<103){
    s.camera[1]=-50+79*(age==null?1:ease(age/1.5));
    s.title=age!=null && age<1.5?"白が見えた！":"白を上に戻す";
    if(age!=null){
      s.token=s.hand=null;
      s.limit=age<1.5?"idle":"right";
      markColors(s,["DFR:R"]);
      if(age>=1.5)s.attention.destinations=["UFR:U"];
    }
  }
  if(t>=103 && t<110){
    s.camera[1]=29-84*ease((t-106)/1.25)+26*ease(t-109);
    if(t<106){
      s.title="白い面が完成！";
      s.corner=s.attention=null;
      s.ring={pieces:["GRW"],color:"W"};
    }
  }
  if(t>=119 && t<122){
    // Mark every edge so the incoming colors stay marked across the half turn.
    const keys=[..."FRBL"].flatMap(f=>[f+":"+f,"D"+f+":"+f]);
    markColors(s,keys);
    s.attention.keepRingsLit=true;
    if(t>=121){
      s.keepMatches=true;
      s.emphasis=.9*(1-ease((t-121)/.85));
    }
  }
}

// Show the same unfinished column before each lift and both exchanges.
// The column stays put when the edge inside it changes.
export function guideSpare(s,t,age,extra,bridge){
  if(t>=71.25 && t<72.25){
    const pan=ease(t-71.25);
    s.camera=[-20+65*pan,24-pan];
  }
  if(t===72.25 && age!=null && age<extra+.5){
    const front=ease((age-(extra-3))/1.6);
    const up=bridge?ease((age-4)/1.5):front;
    s.camera=[45-29*front,23+10*up];
    s.slot=up===1?null:{edge:"FR",preview:ease(age/.35)*(1-up)};
    const goal=bridge?"上の面に黄色い十字":"ここから黄色を上へ";
    s.title=age<2.75?"空きスロット":age<extra-3.25?goal:"中段の黄色を手前に";
    s.hint=null;
    s.target=age<(bridge?3.5:extra-3.25)?null:s.cube.piece("FR");
    s.choice=null;
  }
  if(t>=72.25 && t<72.75 || t>=75 && t<76.5)s.inSlot=true;
  if(bridge && (t>=71.25 && t<72.25 || t===72.25 && age<2.75)){
    s.step=3;
    s.title=t<72.25?"３つ完成！":"空きスロット";
    s.hint=null;
  }
  if(t>=83 && t<84 && s.hint)s.hint="空きスロットを右手前に";
  if(t===84.5 && age!=null || t===87 && age>=7.25)s.inSlot=true;
}
