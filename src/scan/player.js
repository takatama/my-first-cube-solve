import {FACES} from "../engine/cube.js";
import {drawCube,drawRhythm,matteColors} from "../reel/render.js";
import {chapters} from "../locales/ja.js";
import {names} from "./board.js";
import {describe,plan} from "./plan.js";

const $=id=>document.getElementById(id);
const ease=x=>x*x*(3-2*x);

export function player(exit,save){
  const canvas=$("cube"),c=canvas.getContext("2d");
  let moves,start,index,frame,progress,previous,mode,drag,audio,muted=false,demo;
  function tap(beat,finished){
    if(!audio||muted)return;
    const play=(frequency,at)=>{
      const osc=audio.createOscillator(),gain=audio.createGain();
      osc.frequency.value=frequency;
      gain.gain.setValueAtTime(.09,at);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.24);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);osc.stop(at+.25);
    };
    if(finished)[523,659,784,1046].forEach((f,i)=>play(f,audio.currentTime+i*.09));
    else play([392,494,587,784][beat]||330,audio.currentTime);
  }

  function draw(view=[32,24]){
    const m=moves[index],cube=m?.cube||moves.at(-1)?.after||start;
    const fraction=ease(Math.max(0,Math.min(1,(progress-.28)/.62)));
    const bright=[];
    for(const p of m?.pieces||[]){
      const location=p.length===1?FACES.find(f=>cube.center(f)===p):cube.locate(p);
      for(const f of location)bright.push(location+":"+f);
    }
    c.setTransform(canvas.width/540,0,0,canvas.height/540,0,0);
    c.clearRect(0,0,540,540);
    c.save();
    c.translate(270,235);
    drawCube(c,{cube,matte:"D1d",camera:view,token:m?.token,fraction,
      cue:m&&!drag&&!m.regrip?1-fraction:0,emphasis:drag||m?.regrip?0:.46,
      attention:bright.length?{bright,columnsOnly:true}:null},0);
    c.restore();
    if(m?.hand){
      c.save();c.translate(0,-318);
      drawRhythm(c,m.hand.beat+Math.min(1.08,progress*1.1),m.hand.left);
      c.restore();
    }else if(m?.regrip){
      c.font="bold 25px system-ui";
      c.textAlign="center";
      c.fillStyle="#ffad66";
      c.fillText("持ち替え後　上は"+names[m.after.center("U")]+"　手前は"+names[m.after.center("F")],270,501);
    }else if(!m){
      Object.values(matteColors).forEach((color,i)=>{
        c.fillStyle=color;c.beginPath();c.roundRect(159+i*38,474,30,30,6);c.fill();
      });
    }
  }
  function display(){
    const m=moves[index],cube=m?.cube||moves.at(-1)?.after||start;
    $("instruction").textContent=m?describe(m.token):"６面そろった！";
    $("grip").textContent="上は"+names[cube.center("U")]+"　手前は"+names[cube.center("F")]+
      (m?.hand?"　／　"+(m.hand.left?"左":"右")+"の４手":"");
    $("grip").style.color=m?.hand&&!m.hand.left?"#ffad66":"";
    $("purpose").textContent=m?m.reason:
      moves.length?"最後までできました。":"すでに完成しています。";
    $("count").textContent=index+" / "+moves.length+" 手完了";
    $("position").value=index;
    $("chapters").value=m?.chapter??7;
    $("prev").disabled=index===0&&!progress&&!mode;
    $("one").disabled=!m;
    const hand=m?.hand;
    $("group").disabled=!hand;
    $("group").textContent=hand?.beat?"残り"+(4-hand.beat)+"手":"４手進む";
    $("group").style.color=hand?(hand.left?"var(--a)":"#ffad66"):"";
    $("play").disabled=!moves.length;
    $("play").textContent=mode?"一時停止":m?"連続再生":"最初から";
    draw();
  }
  function pause(){
    cancelAnimationFrame(frame);
    mode=null;
    display();
  }
  function seek(n){
    index=Math.max(0,Math.min(moves.length,n));
    progress=0;
    pause();
    if(!demo)save(index);
  }
  function tick(now){
    const m=moves[index];
    const length=(m.first?1700:1050)+(m.token.endsWith("2")?270:0);
    progress+=Math.min(100,now-previous)*Number($("speed").value)/length;
    previous=now;
    if(progress>=1){
      progress=0;
      index++;
      tap(m.hand?.beat,index===moves.length);
      if(!demo)save(index);
      if(mode==="one" || (mode==="group" && m.hand.beat===3) || index===moves.length)return pause();
      display();
    }else draw();
    frame=requestAnimationFrame(tick);
  }
  function run(kind){
    if(mode&&kind==="auto")return pause();
    if(index===moves.length)seek(0);
    if(!moves.length)return;
    if(!muted && window.AudioContext){
      audio??=new AudioContext();
      audio.resume().catch(()=>{});
    }
    cancelAnimationFrame(frame);
    mode=kind;
    previous=performance.now();
    display();
    frame=requestAnimationFrame(tick);
  }
  $("prev").onclick=()=>seek(progress?index:index-1);
  $("one").onclick=()=>run("one");
  $("group").onclick=()=>run("group");
  $("play").onclick=()=>run("auto");
  $("edit").onclick=()=>{pause();exit()};
  $("position").oninput=e=>seek(Number(e.target.value));
  $("chapters").onchange=e=>seek(Number(e.target.selectedOptions[0].dataset.index));
  $("sound").onclick=()=>{
    muted=!muted;
    $("sound").textContent=muted?"消音中":"音あり";
  };
  canvas.onpointerdown=e=>{
    if(mode)return pause();
    canvas.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY];
  };
  canvas.onpointermove=e=>{
    if(drag)draw([32+(drag[0]-e.clientX)*.9,Math.max(-89,Math.min(89,24+(e.clientY-drag[1])*.9))]);
  };
  canvas.onlostpointercapture=()=>{drag=null;draw()};
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&mode)pause()});
  return (cube,n,example=false)=>{
    start=cube;
    demo=example;
    moves=plan(cube);
    $("position").max=moves.length;
    const select=$("chapters");
    select.replaceChildren();
    function chapter(value,label,i){
      const option=new Option(label,value);
      option.dataset.index=i;
      select.add(option);
    }
    moves.forEach(({chapter:id},i)=>{
      if(id!==moves[i-1]?.chapter)chapter(id,"STEP "+(id+1)+"　"+chapters[id],i);
    });
    chapter(7,"６面完成",moves.length);
    seek(n==="hand"?moves.findIndex(m=>m.hand):n);
  };
}
