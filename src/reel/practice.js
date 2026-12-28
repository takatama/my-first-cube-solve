import {storyGoals} from "./story.js";

// Source seconds in AD. Insert only on a settled board. A turn lands
// before its pause, while the next move starts after it.
const checks=[212.5,213.5,214.5,215.5,246,247,248,260];
const pauses=[
  [18.75,1],[22.5,2.5],[30.5,2.5],[32.5,2.5],[33.9,2.5],
  [88.5,1],[89.45,1],[91.5,1.5],[107.25,3.5],
  [111.5,1.5],[112.95,2],[116.45,2],[147.65,3.5],
  [171.5,2.5],[172.5,2.5],[173,2],[183,.5],[211.49,3],
  ...checks.map(at=>[at,.5])
].sort(([a],[b])=>a-b);
export function practiceCut(ad,version){
  const midnight=version==="Midnight",short=version==="AF",hook=version==="main" || midnight?0:6;
  // Trim only stationary parts of the cross introduction, first lift cue and alternate
  // result. Both corner chapters use continuous four-move sets.
  const edits=midnight?[...pauses.filter(([t])=>!checks.includes(t)),[125.75,-2.5],[132,-2],[149.5,-2.5]].sort(([a],[b])=>a-b):pauses;
  const at=t=>edits.reduce((sum,[start,len])=>sum+(start<t?Math.max(start-t,len):0),hook+t);
  const duration=at(short?26.5:272.5);
  function source(time){
    if(hook && time<2)return {time:53,hook:true};
    if(hook && time<3)return {time:53+(time-2)*4,hook:true};
    if(time<hook)return {time:269+time-3,hook:true};
    let t=time-hook;
    for(const [start,len] of edits){
      if(t<start)break;
      if(t<start+len)return {time:start,paused:true};
      t-=len;
    }
    return {time:Math.min(Math.round(t*1e6)/1e6,short?26.49:272.49)};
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

// Each line is trimmed independently so the four demonstration beats
// can play in the gaps. Keep the hook and first challenge in both cuts.
export function practiceTracks(cut,tracks){
  const {at,duration}=cut;
  const lines=[
    ...cut.hook?[[.05,0,1.96],[3.32,2.26,4.6]]:[],
    [at(18),5.38,8.12],[at(21.6),8.86,12.9],
    [at(26.7),13.55,17.28],[at(30.5),17.8,21.06],
    [at(32.5)+.1,21.63,25.99],[at(33.9)+.75,26.68,29.05],
    [at(91.5),30.87,33.05],[at(95.8),33.62,36.08],
    [at(101.65),36.65,39.28],[at(106.55),39.88,43.5],
    [at(147.65),44,47.56],
    [at(171.5),48.1,50.13],[at(172.5)+.1,50.4,52.55],[at(173)+.1,52.8,54.64],
    [at(209.25),55.15,60.09],[at(269)+.67,60.62,62.47]
  ];
  const cues=lines.filter(([time])=>time<duration).map(([time,from,to])=>({time,from,to}));
  const result=[[new URL("./practice-ja.wav",import.meta.url),{cues}]];
  for(const [url,track] of tracks){
    let lines=track.cues;
    if(cut.midnight && track.kind==="bridge"){
      // Join two complete phrases at the original breaths.
      const [intro]=lines;
      lines=[{...intro,to:4.1},{...intro,time:intro.time+4.65,from:7.15}];
    }
    if(cut.midnight && track.kind==="cross"){
      // The title gives the condition. Keep “右の４手” after the breath.
      const [lift,...rest]=lines;
      lines=[{...lift,from:4.68},...rest];
    }
    if(cut.midnight && track.kind==="pickup")lines=lines.slice(0,2);
    const shifted=lines.map(c=>({...c,time:at(c.time)})).filter(c=>c.time<duration);
    if(shifted.length)result.push([url,{cues:shifted}]);
  }
  if(!cut.short){
    const guidance=[
      [87.55,0,2.22],[89,2.61,4.49],
      [110.9,5.03,7.9],[112.3,8.43,12.1],
      [115.55,12.62,16.2],
      [188.25,16.58,18.8]
    ];
    result.push([new URL("./pairs-ja.wav",import.meta.url),{
      cues:guidance.map(([time,from,to])=>({time:at(time),from,to}))
    }]);
  }
  return result;
}

function mark(s,face,match){
  const side="U"+face+":"+face,center=face+":"+face;
  s.attention={columnsOnly:true,bright:["U"+face+":U",side,center],pairRings:[side,center]};
  s.emphasis=match?1:.8;
}

export function guidePractice(s,{time:t,paused,hook},elapsed){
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
  if(t>=35.25 && t<39)s.title=t<37.35?"オレンジも半回転":t<38.15?"赤を合わせる":"赤も半回転";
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
  if(t>=171.5 && t<174 || t>=182 && t<184.5){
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
