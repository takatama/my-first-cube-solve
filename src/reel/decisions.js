import {IS,MIRIS,inverse} from "../engine/cube.js";
import {story} from "./story.js";
import {ease} from "./score.js";

// Source seconds, inserted seconds. Pause only between complete actions.
const cuts=[[42,3],[56.25,2],[75.75,2],[79,4],[87,8]];
const delay=t=>cuts.reduce((sum,[at,length])=>sum+(t>at?length:0),0);

export function withDecisions(base){
  const shift=delay(Infinity);
  const recap=79+delay(79),exchange=87+delay(87);
  return {
    duration:base.duration+shift,
    cues:base.cues.map(c=>({...c,time:c.time+shift})),
    landing:t=>base.landing(t)+delay(t),
    addedTurns:[
      ...IS.map((token,beat)=>({token,hand:{beat},end:recap+2+(beat+1)/4})),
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
  const beat=Math.min(4,Math.max(0,(age-2)*4)),i=Math.floor(beat);
  return {cube:initial.apply(moves.slice(0,i)),camera:[left?-31:31,36],
    target:initial.piece(left?"LF":"FR"),yellow:true,token:moves[i],
    fraction:ease((beat-i-.12)/.88),count:3};
}

function choose(s,left,pair,age,length){
  const side=left?"L":"R",corner=left?"DLF":"DFR";
  const mix=ease(Math.min(age,length-age)/.45);
  s.camera=[s.camera[0]*(1-mix)+(left?-12:12)*mix,s.camera[1]];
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

export function guideDecision(s,t,age){
  if(t>=41 && t<43.25){
    s.hint=null;
    s.title=t<42?"辺と中央を合わせる":"角のある側を使う";
    if(t>=42)s.choice={left:true,progress:1};
  }
  if(t>=55.25 && t<57.25){
    s.title=t<56.25?"角を入れる":"ペアを作る";
    if(t>=56.25)s.ring={pieces:["BOW","BO"],color:"O"};
    if(s.hand)s.hand={...s.hand,repeats:1};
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
  if(t===56.25)choose(s,false,true,age,2);
  if(t===75.75)choose(s,true,false,age,2);
  if(t===79){
    s.title=age<2?"黄色を手前に":"同じ側の４手";
    s.examples=age;
  }
  if(t===87)matchEdges(s,age);
}
