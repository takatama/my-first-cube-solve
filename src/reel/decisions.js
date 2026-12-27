import {IS,MIRIS,inverse} from "../engine/cube.js";
import {story} from "./story.js";
import {ease} from "./score.js";

// Source seconds, inserted seconds. Pause only between complete actions.
const later=[[75.75,2],[79,4],[87,8]];
const original=[[42,3],[56.25,2],...later];
const guided=slotCut=>[[42,1],slotCut,[56.25,3],[57.75,3],[68.5,1],...later];

const reviewAt=53.5;
const skipSetup=3; // Enter the split screen after the setup turn has landed.
const question=1.5;
const insertAt=5.5;

export function withDecisions(base,trial="H"){
  const review=trial==="J",slotAt=review?reviewAt:50;
  const cuts=trial==="H"?original:guided([slotAt,review?6:8]);
  const delay=t=>cuts.reduce((sum,[at,length])=>sum+(t>at?length:0),0);
  const beats=start=>IS.map((token,beat)=>({token,hand:{beat},end:start+(beat+1)/4}));
  const slots=slotAt+delay(slotAt);
  const shift=delay(Infinity);
  const recap=79+delay(79),exchange=87+delay(87);
  return {
    duration:base.duration+shift,
    cues:base.cues.map(c=>({...c,time:c.time+shift})),
    landing:t=>base.landing(t)+delay(t),
    addedTurns:[
      ...(review?beats(slots+question+insertAt-skipSetup):
        trial==="I"?[{token:"U'",end:slots+skipSetup},...beats(slots+insertAt)]:[]),
      ...beats(recap+2),
      {token:"U",end:exchange+1.5},{token:"U'",end:exchange+6}
    ],
    frame(time){
      for(const [at,length] of cuts){
        if(time<at)break;
        if(time<at+length)return {t:at,lesson:time-at};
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
export function liftExample(left,age){
  const moves=left?MIRIS:IS,initial=examples[left?0:1];
  return {...fourMoves(initial,moves,age-2),camera:[left?-31:31,36],
    target:initial.piece(left?"LF":"FR"),yellow:true,count:3};
}

function fourMoves(initial,moves,elapsed){
  const beat=Math.min(4,Math.max(0,elapsed*4)),i=Math.floor(beat);
  return {cube:initial.apply(moves.slice(0,i)),token:moves[i],
    fraction:ease((beat-i-.12)/.88)};
}

// Rewind the two real inserts by one setup turn. Both examples land together.
const inserts=[story(50).cube,story(57.75).cube];
export function slotExample(left,age){
  const ready=inserts[Number(left)],side=left?"L":"R";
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
  const teachSlots=trial!=="H",review=trial==="J";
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
