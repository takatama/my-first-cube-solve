import {liftExample,slotExample,pairExample} from "./decisions.js";
import {chapters,handName} from "../locales/ja.js";
import {ease} from "../visual/ease.js";
import {drawCube,drawFramedCube,outlineSlot,palette,box,ink,cream,lemon,paper,black,blue} from "../visual/cube.js";
import {midnight,handColor,storyLabel,drawRhythm,drawPairCue,midnightClear} from "../visual/midnight.js";
import {lessonFrame} from "./director.js";
export {goalShade} from "../visual/cube.js";

function drawBeats(c,{hand,countIn,fraction,matte,theme}){
  const beat=countIn?-1:hand.beat,accent=matte?theme.accent:hand.left?"#1755d9":"#ff912e";
  const jump=countIn?0:Math.sin(Math.PI*fraction);
  for(let i=0;i<4;i++){
    const active=i===beat,pulse=active?jump:0,r=31+15*pulse;
    c.save();c.translate(120+i*100,778-19*pulse);
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);
    c.fillStyle=active?accent:i<beat?ink:matte?paper:"#dcfff5";c.fill();
    c.lineWidth=active?6:3;c.strokeStyle=ink;c.stroke();
    c.textAlign="center";c.textBaseline="middle";
    c.font="900 "+(40+24*pulse)+"px sans-serif";
    c.fillStyle=i<beat || active && (matte ? theme!==teal : hand.left)?cream:ink;
    c.fillText(String(i+1),0,3);
    if(active){
      if(theme===teal)c.strokeStyle=accent;
      c.globalAlpha=jump;c.lineCap="round";c.beginPath();
      c.moveTo(-19,-59);c.lineTo(-26,-69);c.moveTo(0,-62);c.lineTo(0,-76);
      c.moveTo(19,-59);c.lineTo(26,-69);c.stroke();
    }
    c.restore();
  }
}

function drawMainBackground(c,aside){
  const bg=c.createLinearGradient(0,0,520,930);
  bg.addColorStop(0,aside?"#ffe893":"#67f7da");bg.addColorStop(1,aside?"#ffaf54":"#00caca");
  c.fillStyle=bg;c.fillRect(0,0,540,960);
  c.fillStyle=aside?"#fffcea99":"#acfff549";c.beginPath();c.arc(270,aside?474:492,aside?192:235,0,Math.PI*2);c.fill();
  for(const x of [417,453]){
    c.save();c.translate(x,0);c.rotate(-Math.PI/4);
    box(c,-9,-80,18,300,0,cream);c.restore();
  }
}



function drawProgress(c,step,count,compact,task){
  if(compact){
    box(c,186,115,168,32,16,ink);
    for(let i=0;i<7;i++)box(c,202+20*i,127,16,8,4,i<count?lemon:"#67c9ca");
    return;
  }
  storyLabel(c,"STEP "+step+"　"+(task??chapters[step-1]),203,130,23,cream,246);
  const gap=17;
  for(let i=0;i<7;i++)box(c,455-(7-i)*gap,128,gap-4,7,4,i<count?lemon:"#67c9ca");
}

const teal={background:"#09535b",text:"#fafafa",accent:"#52edff",track:"#497e83",muted:"#b0cbcf"};
const lightTheme={background:paper,text:black,accent:blue,track:"#c3c2c1",muted:"#77777e"};

function matteHeader(c,state,aside,goals,elapsed){
  const {background,text,accent,track}=state.theme;
  const night=state.theme===midnight;
  c.fillStyle=aside?(night?"#442c3d":"#fff1dc"):background;c.fillRect(0,0,540,960);
  if(aside)storyLabel(c,state.task??"黄色を上げる",270,128,30,text);
  else{
    storyLabel(c,"STEP "+state.step+"　"+chapters[state.step-1],178,128,25,text,248);
    for(let i=0;i<7;i++){
      // The first two pair chimes are milestones inside Step 3.
      const age=night?elapsed-goals[i<2?i:i+2]:Infinity;
      const pulse=night && age>=0?Math.sin(Math.PI*ease(age/.36)):0;
      const done=night?age>=0:i<state.count;
      box(c,327+23*i,124-2*pulse,19,7+4*pulse,4,done?(night?text:accent):track);
    }
  }
  const title=state.title;
  if(!title)return;
  const size=Math.min(59,448/title.length);
  if(night){
    const hand=title.match(/[左右]の４手|[左右]$/);
    if(!hand)return storyLabel(c,title,270,205,size,text);
    const x=270-size*title.length/2,i=hand.index;
    if(i)storyLabel(c,title.slice(0,i),x+size*i/2,205,size,text);
    storyLabel(c,title[i],x+size*(i+.5),205,size,handColor(midnight,title[i]==="左"));
    if(i+1<title.length)storyLabel(c,title.slice(i+1),270+size*(i+1)/2,205,size,text);
    return;
  }
  const side=title.match(/[左右]$/)?.[0];
  if(!side)return storyLabel(c,title,270,205,size,text);
  storyLabel(c,title.slice(0,-1),270-size/2,205,size,text);
  storyLabel(c,side,270+size*(title.length-1)/2,205,size,handColor(state.theme,side==="左"));
}

function matteHand(c,left,x,y,strength,theme=lightTheme){
  if(theme===midnight)return midnightCue(c,handName(left),x,strength,handColor(theme,left),{y});
  const {text,track,muted}=theme,accent=handColor(theme,left);
  const color=strength===1?accent:strength===0?muted:text;
  storyLabel(c,handName(left),x,y,35,color,194);
  box(c,x-99,y+36,198,5,2,strength===1?accent:track);
}

function startFrame(canvas,compact,aside,matte){
  const c=canvas.getContext("2d");
  c.setTransform(canvas.width/540,0,0,canvas.height/960,0,0);
  if(matte)return c;
  drawMainBackground(c,aside);
  if(aside)box(c,141,98,258,65,18,ink);
  else if(!compact)box(c,67,107,406,48,24,ink);
  return c;
}


export function drawStory(canvas,time,trial){
  return drawLessonFrame(canvas,lessonFrame(time,trial));
}

export function drawLessonFrame(canvas,frame){
  const {state,trial,night,dark,goals,elapsed,aside,compactHeader,compact,
    short,align,simple,opening,teaser,task,pickup,showHand,flower}=frame;
  if(state.matte)state.theme=night ? midnight : dark && !aside ? teal : lightTheme;
  const c=startFrame(canvas,compactHeader,aside,state.matte);
  if(state.matte)matteHeader(c,state,aside,goals,elapsed);
  else if(opening)storyLabel(c,teaser?"MirIS   /   STEP 1　デイジー":"MirIS   /   7 STEPS",270,129,25,cream);
  else if(aside)storyLabel(c,state.task??"黄色を上げる",270,129,37,cream,230);
  else drawProgress(c,state.step,state.count,compactHeader,task);
  if(!state.matte && state.title){
    const size=state.title.length<=7?64:state.title.length<=9?51:41;
    for(const dy of [3,0])storyLabel(c,state.title,270,208+dy,size,dy?cream:ink,465);
  }
  if(state.examples!=null)return drawExamples(c,state,trial);
  if(aside){
    // Keep labels and hand choices at full size on small screens.
    c.save();c.translate(270,474);c.scale(.76,.76);c.translate(-270,-474);
  }
  drawFramedCube(c,state,state.focus??0);
  if(aside)c.restore();
  if(night && state.limit)return midnightLimit(c,state.limit,state.previewMove);
  if(simple && state.limit)return drawChoice(c,null,state.previewMove??state.limit);
  if(state.limit)return drawLimit(c,state.limit,trial==="P",state.previewMove);
  const pairScene=night && state.step===3;
  if(state.pair && drawPairCue(c,state.pair))return;
  if(state.rhythm)return drawRhythm(c,state.rhythm.age,state.rhythm.left);
  const handY=pairScene?777:749;
  // This cutaway fixes the empty slot at front right. There is no side to choose.
  if(night && pickup && state.choice)return matteHand(c,false,270,749,1,state.theme);
  if(state.matte && state.choice){
    const {left,progress}=state.choice;
    for(const side of [true,false])matteHand(c,side,side?150:390,handY,progress<.5?null:Number(side===left),state.theme);
    return;
  }
  if(state.choice)return drawChoice(c,state.choice);
  if(state.overhead)drawDestinations(c,night);
  if(state.exchange!=null)return drawExchange(c,state.exchange,align,night);
  if(flower!=null){
    // Foreshadow the first goal without cutting away from the scramble.
    c.save();c.translate(270,758);
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      const distance=42+24*(1-ease((flower-i*.12)/.32));
      box(c,-20,distance-20,40,40,9,ink);
      box(c,-17,distance-17,34,34,6,cream);
    }
    box(c,-20,-20,40,40,9,ink);
    box(c,-17,-17,34,34,6,palette.Y);
    c.restore();
  }else if(state.countIn || state.teaching){
    drawBeats(c,state);
  }else if(state.clearAge!=null && state.clearAge<1.6){
    c.save();
    c.globalAlpha=1-ease((state.clearAge-1.3)/.3);
    if(night)midnightClear(c,state.clearAge,state.step===7);
    else drawClear(c,state.clearAge,compact);
    c.restore();
  }else if(showHand && state.hand && !state.corner){
    if(state.matte)return matteHand(c,state.hand.left,270,handY,1,state.theme);
    drawHand(c,state,short);
    if(short && trial==="D"){
      for(let i=0;i<4;i++){
        c.beginPath();
        c.arc(219+34*i,819,10,0,2*Math.PI);
        c.fillStyle=i<=state.hand.beat?ink:"#ffffff9c";
        c.fill();
      }
    }
  }else if(state.hint){
    if(state.matte)return storyLabel(c,state.hint,270,handY-4,30,state.theme.text);
    const width=Math.min(480,state.hint.length*30+40);
    box(c,270-width/2,715,width,65,20,ink);
    storyLabel(c,state.hint,270,745,30,cream,width-28);
  }
}

// Keep the confirmation below the board. Only the final turn gets a burst.
function drawClear(c,age,compact){
  for(let i=0;i<28;i++){
    const a=i*2.4,r=192+ease(age/.56)*(48+i%6*14);
    c.save();c.translate(270+r*Math.cos(a),485+r*Math.sin(a)+age*age*72);
    c.rotate(a+age*5);c.globalAlpha=1-ease(age/1.4);
    box(c,-4,-9,8,18,1,[lemon,cream,ink,"#ff6b69"][i%4]);c.restore();
  }
  if(compact)return;
  const s=.65+.35*ease(age/.15)+.13*Math.sin(Math.PI*ease(age/.32));
  c.save();c.translate(270,763);c.rotate(-.064);c.scale(s,s);c.transform(1,0,-.2,1,0,0);
  box(c,-161,-35,330,85,4,cream);box(c,-165,-42,330,85,4,lemon);
  storyLabel(c,"CLEAR!",0,-5,68,ink,300);c.restore();
}

function drawHand(c,{hand,beatProgress},short){
  const {left,beat,remaining}=hand;
  const accent=left?"#1755d9":"#ff912e",fg=left?"white":ink;
  const multiple=!short && hand.repeats>1;
  const width=multiple?356:230;
  c.save();c.translate(270,749);c.transform(1,0,-.12,1,0,0);
  box(c,4-width/2,-33,width,78,12,ink);
  box(c,-width/2,-39,width,78,12,cream);
  box(c,6-width/2,-33,218,66,8,accent);
  c.restore();
  storyLabel(c,handName(left),multiple?207:270,746,39,fg,191);
  if(multiple){
    const pulse=beat===3?Math.sin(Math.PI*beatProgress):0;
    storyLabel(c,"見本",380,726,20,ink);
    storyLabel(c,"×"+remaining,380,756,36+4*pulse,ink,104);
  }
}

function drawChoice(c,choice,mode){
  const {left,progress}=choice??{progress:1};
  for(const side of [true,false]){
    const x=side?150:390;
    const chosen=mode?mode==="both" || mode===(side?"bottom":"right"):side===left;
    const bottom=mode && side;
    c.save();
    c.globalAlpha=chosen?1:1-.45*progress;
    box(c,x-101,714,202,70,16,ink);
    if(chosen){
      c.globalAlpha=progress;
      box(c,x-97,718,194,62,12,bottom?lemon:side?"#1755d9":"#ff912e");
      c.globalAlpha=1;
    }
    storyLabel(c,bottom?"下段だけ":handName(side),x,747,34,chosen && (bottom || !side) && progress>.5?ink:cream);
    c.restore();
  }
}

function drawExamples(c,{examples:age,slots,pairs,matte,dimOthers,theme},trial){
  const review=trial!=="I";
  const source=trial==="O" || trial==="P"?"N":trial;
  for(const left of [true,false]){
    const offset=theme===midnight?8*(1-ease((age-(slots?3:0))/.24)):0;
    const x=left?142-offset:398+offset;
    c.save();c.translate(x,472);c.scale(.63,.63);
    if(pairs)drawCube(c,{...pairExample(left,age,source),matte,dimOthers},0);
    else if(slots){
      const state=slotExample(left,age,source==="M"?"L":source);
      drawCube(c,{...state,matte,dimOthers},0);
      if(age<5.5 || age>=6.5)outlineSlot(c,state.camera,age<5.5);
    }else drawCube(c,{...liftExample(left,age,trial),matte},ease((age-3)/.3));
    c.restore();
    if(pairs && age<1.5 || slots && age<(review?4.5:5))continue;
    if(matte){matteHand(c,left,x,674,1,theme);continue;}
    box(c,x-97,644,194,64,14,left?"#1755d9":"#ff912e");
    storyLabel(c,handName(left),x,674,34,left?cream:ink);
  }
}

function drawDestinations(c,night){
  // With yaw zero the back edge is screen-up and the left edge screen-left.
  for(const [x,y,label] of [[270,264,"奥"],[54,474,"左"],[270,684,"手前"]]){
    if(night){
      if(label==="手前")storyLabel(c,label,x,y-2,26,midnight.muted);
      else midnightCue(c,label,x,true,midnight.accent,{width:54,y:y-2});
      continue;
    }
    box(c,x-40,y-26,80,52,12,ink);
    storyLabel(c,label,x,y-2,31,label==="手前"?cream:lemon);
  }
}

function drawExchange(c,time,align,night){
  const active=time<0 || time>=2.5?-1:time<1?0:time<1.5?1:2;
  for(const [i,label] of ["右の４手","上を左へ","右の４手"].entries()){
    const x=110+160*i;
    if(night){
      midnightCue(c,label,x,active<0?null:active===i,i===1?midnight.accent:midnight.right,{width:144});
      continue;
    }
    if(align){
      const current=active===i;
      c.save();
      c.globalAlpha=active<0 || current?1:.55;
      box(c,x-77,714,154,70,16,ink);
      if(current)box(c,x-73,718,146,62,12,i===1?lemon:"#ff912e");
      storyLabel(c,label,x,747,34,current?ink:cream,140);
      c.restore();
      continue;
    }
    box(c,x-76,716,152,66,12,active===i?lemon:ink);
    storyLabel(c,label,x,747,29,active===i?ink:cream);
  }
}

function midnightCue(c,label,x,active,accent,{width=198,y=749}={}){
  const color=active==null?midnight.text:active?accent:midnight.inactive;
  storyLabel(c,label,x,y,35,color,width-4);
  if(active || active==null)box(c,x-width/2,y+36,width,5,2,active?accent:midnight.track);
}

function midnightLimit(c,mode,preview){
  for(const [key,x,label,color] of [["bottom",150,"下段だけ",midnight.text],["right",390,"右の４手",midnight.right]]){
    const active=preview?preview===key:mode==="both" || mode===key;
    midnightCue(c,label,x,active,color);
  }
}

function drawLimit(c,mode,paced,preview){
  for(const [key,x,label,color] of [["bottom",149,"下段だけ",lemon],["right",391,"右の４手","#ff912e"]]){
    const active=preview?preview===key:mode==="both" || mode===key;
    if(paced && !active){
      // Keep the positions stable. The inactive label loses its button
      // outline and gains a lock, so color is not the only signal.
      const locked=!preview && mode!=="idle";
      const muted="#336171";
      box(c,x-98,721,196,56,14,"#bcd9da");
      if(locked){
        c.beginPath();c.arc(x-69,746,8,Math.PI,2*Math.PI);
        c.strokeStyle=muted;c.lineWidth=4;c.stroke();
        box(c,x-81,745,24,18,4,muted);
      }
      storyLabel(c,label,x+(locked?15:0),747,28,muted);
      continue;
    }
    box(c,x-106,714,212,70,16,ink);
    if(active)box(c,x-102,718,204,62,12,color);
    storyLabel(c,label,x,747,34,active?ink:cream);
  }
}
