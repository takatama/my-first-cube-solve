import {editClock} from "./clock.js";
import {storyGoals} from "./story.js";

// Source seconds in AD. Insert only on a settled board. A turn lands
// before its pause, while the next move starts after it.
const checks=[212.5,213.5,214.5,215.5,246,247,248,260];
function pauses(midnight){
  const exchange=midnight?2:2.5;
  return [
    [18.75,1],[22.5,2.5],[30.5,2.5],[32.5,2.5],[33.9,2.5],
    [88.5,1],[89.45,1],[91.5,midnight?1:1.5],[107.25,midnight?3:3.5],
    [111.5,1.5],[112.95,2],[116.45,2],[147.65,3.5],
    [171.5,exchange],[172.5,exchange],[173,2],[183,.5],[211.49,3],
    ...(midnight?[[125.75,-2.5],[132,-2],[149.5,-2.5]]:checks.map(at=>[at,.5]))
  ].sort(([a],[b])=>a-b);
}
export function practiceCut(ad,version){
  const midnight=version==="Midnight",short=version==="AF",hook=version==="main" || midnight?0:6;
  const edits=pauses(midnight);
  const {at,source:body,duration}=editClock(short?26.5:272.5,edits,hook);
  function source(time){
    if(hook && time<2)return {time:53,hook:true};
    if(hook && time<3)return {time:53+(time-2)*4,hook:true};
    if(time<hook)return {time:269+time-3,hook:true};
    return body(time);
  }
  const landing=t=>at(ad.landing(t));
  const turns=ad.turns.filter(turn=>landing(turn.end)<duration);
  const addedTurns=[
    ...hook?ad.turns.filter(turn=>turn.end>34.5 && turn.end<=38.5)
      .map((turn,i)=>({...turn,end:2.25+i/4})):[],
    ...short?[]:ad.addedTurns.map(turn=>({...turn,end:at(turn.end)}))
  ];
  return {midnight,short,hook,source,at,duration,landing,turns,addedTurns,
    frame:time=>ad.frame(source(time).time),
    goals:[...hook?[3]:[],...storyGoals.map(landing).filter(t=>t<duration)],
    breaks:[...hook?[2,2.5]:[],at(22.5)+2.5,at(40)],
    accents:short?[]:[at(173),at(183.5)]};
}

function mark(s,face,match){
  const side="U"+face+":"+face,center=face+":"+face;
  s.attention={columnsOnly:true,bright:["U"+face+":U",side,center],pairRings:[side,center]};
  s.emphasis=match?1:.8;
}

export function guidePractice(s,{time:t,paused,hook},elapsed,midnight){
  if(hook){
    s.task="MirIS";
    s.title=elapsed<3?"この４手、覚えられる？":"６面そろえよう";
    if(elapsed<2){s.countIn=true;s.token=null;s.cue=0;}
    return;
  }
  if(t>=18.75 && t<20.25)s.title="横向きの白は中段へ";
  if(t>=28 && t<32.5){
    s.hint=null;
    s.title=t<30.5?"花びらの横は青":t<31.4?"真ん中も青！":"青の面を半回転";
    if(t>=29.6 && t<31.4)mark(s,"F",true);
  }
  if(t>=32.5 && t<35.25){
    s.title=t<33.9?"緑の下は赤":"緑が合った！";
    s.hint=t<33.9?"下の２段を一緒に回す":"緑の面を半回転";
    if(paused)mark(s,"R",t===33.9);
  }
  if(t>=35.25 && t<37.35)s.title="オレンジも半回転";
  if(t>=37.35 && t<39)s.title=midnight?"赤を合わせて半回転":t<38.15?"赤を合わせる":"赤も半回転";
  if(t>=87.5 && t<91.25)s.title=t<89?"２組目はオレンジと青":"角の白を下へ";
  if(t>=91.25 && t<92.5)s.title="下の角はどっち？";
  if(t>=101.5 && t<103.25)s.title="青と赤を探そう";
  if(t>=110.9 && t<112.25)s.title="青をセンターに";
  if(t>=112.25 && t<115)s.title="下の角は右";
  if(t>=115.5 && t<118.25)s.title="手前の白は左";
  if(t>=147.65 && t<147.75){
    s.title="真上も黄色ならよける";
    s.attention={bright:["UR:U"],pairRings:["UR:U"],columnsOnly:true};
    s.target=null;
  }
  if(t>=163 && t<166.5)s.hint="４枚合えば次へ";
  if(t>=171.5 && t<174 || !midnight && t>=182 && t<184.5){
    const middle=s.exchange>=1 && s.exchange<1.5;
    s.title=middle?"上段だけ左へ90°":s.exchange<1?"右の４手":"もう一度、右の４手";
  }
  if(t>=188.25 && t<191){
    s.step=6;
    s.title="白のセンターを上に";
    s.hint=null;
  }
  if(t>=269)s.title="６面そろった！";
  if(!paused)return;
  s.token=s.hand=null;
  s.cue=0;
  if(t===211.49)s.title="４手ごとに確認";
  if(checks.includes(t)){
    s.title="黄色は下？";
    s.choice=null;
  }
}
