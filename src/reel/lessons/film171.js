import {cube171,script171} from "./script171.js";
import {camera as views,shotView,angularDelta} from "./view171.js";
import {pairColors,stagedCube} from "./stage171.js";
import {sequence} from "../../engine/hands.js";
import {ease} from "../../visual/ease.js";
import {timeline,viewAt} from "../timeline.js";
import {storyMusic} from "../music.js";

const milestones=[10,20,32,40,46,54,64,80,89];
const comparisons=[
  {sides:[30,38],task:"ペアを作るとき",title:"下の角と同じ側"},
  {sides:[40,32],task:"ペアを入れるとき",title:"手前の白と同じ側"},
  {sides:[54,49],task:"中段の黄色を上げるとき",title:"黄色と同じ側"}
];

// One tick per quarter second. Keep spoken placeholders independent of the
// turns so measured voice lengths can replace the reading estimates later.
function score(edits){
  const taught=new Set(),windows=[];
  let board=cube171,tick=0,previous;
  const pending=new Set(comparisons);
  const actions=script171.map((row,index)=>{
    const {number:n,tokens}=row;
    const moves=sequence(board,tokens),shot=shotView(row,board,moves);
    const display=edits?.get("c"+n)?.display??{};
    const from=previous??shot.angleAt(0,0);
    const first=shot.angleAt(0,0);
    const delta=angularDelta(from,first);
    const pan=Math.ceil(Math.max(...delta.map(Math.abs))/23);
    previous=views[row.reveal]??shot.angleAt(moves.length,1);
    const slow=moves[0]?.hand && !taught.has(moves[0].hand.left);
    if(slow)taught.add(moves[0].hand.left);
    const reading=Math.ceil((display.voice??row.voice).length*.56);
    let cursor=pan+Math.ceil(shot.previewMs/250);
    if(moves.length)cursor+=slow?(row.join?8:3):Math.max(pan && row.endView!=null?5:2,Math.ceil(reading*.55));
    const times=moves.map(({token,hand},i)=>{
      if(i && /^[xy]/.test(token))cursor+=2;
      const at=cursor;
      const turn=token.endsWith("2")?4:3;
      cursor+=hand?(slow?4:1):n===63?2:Math.max(turn,Math.ceil(shot.moveMs/250));
      return [at,cursor];
    });
    // Freeze the prepared board just before the first example of each choice.
    const next=script171[index+1];
    const comparison=[...pending].find(c=>c.sides.includes(next?.number));
    if(comparison)pending.delete(comparison);
    windows.push([tick,...times]);
    const hold=row.result || row.reveal!=null?9:milestones.includes(n)?7:row.follow?5:3;
    tick+=Math.max(cursor+hold,pan+reading+3,Math.ceil((display.title??row.title).length*.52)+2,n===90?16:0);
    const reviewAt=tick/4;
    if(comparison)tick+=10;
    board=moves.at(-1)?.after??board;
    return {...row,...display,from,delta,pan:pan/4,shot,slow,comparison,reviewAt};
  });
  return timeline(cube171,actions,windows,tick/4,4);
}

export function film171(edits){
  const {scenes,at,duration}=score(edits);
  const byNumber=new Map(scenes.map(s=>[s.number,s]));
  const landing=n=>byNumber.get(n).landing;
  const goals=milestones.map(landing);
  const pairStarts=scenes.filter(s=>s.step===3 && s.destination==="slot").map(s=>s.start);
  const turns=scenes.flatMap(s=>{
    if(!s.comparison)return s.moves;
    // Both windows land together. Sound the four beats just once.
    const replay=byNumber.get(s.comparison.sides[0]).moves;
    return [...s.moves,...replay.map((m,i)=>({...m,end:s.reviewAt+.75+(i+1)/4}))];
  });
  function main(point){
    const {t,scene:s,i,move,progress,done,age,lead}=point;
    const {number:n,step,moves,shot}=s;
    const local=t-s.start,elapsed=local-s.pan;
    const fraction=done?0:ease((progress-(s.slow?.22:0))/(s.slow?.78:1));
    const index=done?moves.length:i;
    const position=index+fraction;
    const pan=shot.panAt(elapsed);
    let camera=elapsed<0?s.from.map((v,j)=>v+s.delta[j]*ease(local/s.pan)):
      shot.angleAt(done?moves.length:i+Math.max(0,progress),pan);
    if(s.reveal!=null && done)camera=viewAt([[1.25,...camera],[2.25,...views[s.reveal]]],age);
    if(n===90)camera=viewAt([[0,...s.from],[2,213,-27,135],[4,393,27]],local);
    const state=stagedCube({...s,start:s.board},position,camera,s.lights,fraction,index);
    Object.assign(state,{id:n,step,title:s.title});
    if(!done && !/^[xyz]/.test(move.token) && (!move.hand || s.slow))
      state.cue=ease(((t-move.at)*30+8)/6)*ease((move.end-t)*30/4);
    if(done && milestones.includes(n))state.clearAge=age;
    if(step===3 && !s.tour){
      const index=pairStarts.findLastIndex(start=>start<=t);
      state.pair={index,colors:pairColors(s.focus),hit:t-landing([30,38,44][index]),age:t-goals[2+index]};
      if(s.reveal!=null && done)state.attention.destinations=["FR:F","FR:R","DFR:F","DFR:R"];
    }

    if(s.result && done && age>=.46)state.title=s.result;
    if(s.insert && done){
      const edge=state.cube.locate(s.focus.find(p=>p.length===2));
      if(state.cube.isSolved(edge) && state.cube.isSolved("D"+edge))state.slot={edge};
    }
    if(s.join && !moves.length)state.choice={progress:0};
    if(n===62)state.overhead=true;
    if(n>=58 && n<=60)state.exchange=[0,1,1.5][n-58];
    if(n===63)state.exchange=done?-1:i<4?0:i===4?1:1.5;
    if(s.slow && lead>=-.75 && age<.46)state.rhythm={age:lead,left:moves[0].hand.left};
    else if(s.join && s.slow && lead<-.75)state.choice={left:move.hand.left,progress:1};
    else if(step<5 && !done && move.hand && lead>=-1.75)
      state.choice={left:move.hand.left,progress:lead<-.85?0:1};
    if(n===25)state.choice={left:false,progress:local<1?0:1};
    if(n===66)state.limit="both";
    if(step>=6 && !done && (move.hand || move.token.startsWith("D")))
      state.limit=lead<-.85?"both":move.hand?"right":"bottom";
    return state;
  }
  function frame(elapsed){
    const point=at(elapsed),{scene:s,t}=point,state=main(point);
    const age=t-s.reviewAt;
    if(s.comparison && age>=0){
      const {task,title,sides}=s.comparison;
      state.task=task;
      state.title=title;
      state.review={task,title,sides:sides.map((number,index)=>{
        const example=byNumber.get(number),start=example.moves[0].at;
        const pos=Math.min(1,Math.max(0,age-.75));
        return {...main(at(start+(example.landing-start)*pos)),camera:[index?34:-34,21],cue:0};
      })};
    }
    let subtitle=state.review?"":s.voice;
    if(s.slow){
      const phrases=subtitle.match(/[^。]+。?/gu);
      if(phrases?.length===4)subtitle=point.lead<-.75?"":phrases[Math.max(0,Math.min(3,Math.floor(t-s.moves[0].at)))];
    }
    if(s.result && point.done && point.age>=.46)subtitle="";
    return {state,night:true,elapsed:t,goals,aside:!!state.review,flower:s.number<=2?t:null,
      pickup:s.number===51,subtitle};
  }
  const timing={duration,turns,goals,landing:t=>t,breaks:[],accents:[30,38,44].map(landing)};
  return {duration,scenes,frame,recordings:[],mix:()=>storyMusic(timing)};
}
