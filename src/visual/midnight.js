import {box,matteColors,paper} from "./cube.js";
import {ease} from "./ease.js";

function storyLabel(c,words,x,y,size,color,max=462){
  c.save();c.translate(x,y);
  c.font="900 "+size+'px "Noto Sans CJK JP","Hiragino Sans",sans-serif';
  c.textAlign="center";c.textBaseline="middle";c.fillStyle=c.strokeStyle=color;
  c.lineWidth=size*.014;c.lineJoin="round";c.strokeText(words,0,0,max);c.fillText(words,0,0,max);c.restore();
}
const midnight={background:"#101829",text:"#fafafa",accent:"#52edff",right:"#ffad66",track:"#3b465c",muted:"#a7b2c3",inactive:"#a7b2c34d"};
const handColor=(theme,left)=>left ? theme.accent : theme.right??theme.accent;

// The four notes sound at the ends of turns, one second apart. Use story
// time even after a seek so the previous digit can settle over the next cue.
function drawRhythm(c,age,left){
  const accent=handColor(midnight,left);
  c.save();
  c.globalAlpha=ease((age+.75)/.18)*ease((4.46-age)/.18);
  for(let i=0;i<4;i++){
    const phase=age-i,hit=phase-1;
    const active=age>=(i===0?0:i+.14) && age<i+1.14;
    const load=ease((phase-.68)/.16);
    const pop=ease((hit+.16)/.16);
    const settle=ease(hit/.20);
    const scale=1+.12*ease(phase/.18)-.20*load+.49*pop-.45*settle+.04*ease((hit-.2)/.10);
    c.save();
    c.translate(120+100*i,802-8*(pop-settle));
    if(hit>=0 && hit<.26){
      c.save();c.globalAlpha*=.65*(1-ease(hit/.26));
      c.beginPath();c.arc(0,0,45+15*ease(hit/.26),0,2*Math.PI);
      c.strokeStyle=accent;c.lineWidth=2;c.stroke();c.restore();
    }
    c.scale(scale,scale);
    c.beginPath();c.arc(0,0,31,0,2*Math.PI);
    c.fillStyle=active?accent:hit>=0?midnight.track:paper;c.fill();
    storyLabel(c,String(i+1),0,0,39,hit>=.14?paper:midnight.background);
    c.restore();
  }
  c.restore();
}

// age is relative to insertion, hit to the landing that joins the two pieces.
export function drawPairCue(c,{index:i,colors,age,hit}){
  if(age>=0){
    if(age>=.98)return;
    drawChecks(c,i+1,age);
    return true;
  }
  const gap=32-12*ease((hit+.16)/.16);
  const pulse=ease(hit/.08)-ease((hit-.08)/.16);
  // Shrink into the position of the new check on the last turn.
  const insert=ease((age+.18)/.18);
  const size=36*(1+.12*pulse)*(1-insert);
  const x=270+74*(i-1)*insert,y=711+46*insert;
  for(const side of [-1,1]){
    const dx=side*gap*(1-insert);
    box(c,x+dx-size/2,y-size/2,size,size,size/6,matteColors[colors[side<0?0:1]]);
  }
}

// One check for a chapter, three for the individual pairs.
function drawChecks(c,count,age,total=3){
  c.save();
  c.globalAlpha=ease((.98-age)/.18);
  for(let i=0;i<total;i++){
    const done=i<count,latest=i===count-1;
    c.save();c.translate(270+74*(i-(total-1)/2),757);
    const pulse=latest?ease(age/.089)-ease((age-.089)/.178):0;
    c.scale(1+.18*pulse,1+.18*pulse);
    c.beginPath();c.arc(0,0,23,0,2*Math.PI);
    c.lineWidth=3;c.strokeStyle=midnight.track;
    if(done){
      c.fillStyle=paper;c.fill();
      c.beginPath();c.moveTo(-10,0);c.lineTo(-3,7);c.lineTo(11,-7);
      c.lineWidth=4;c.lineCap=c.lineJoin="round";c.strokeStyle=midnight.background;
    }
    c.stroke();c.restore();
  }
  c.restore();
}

function midnightClear(c,age,final){
  if(!final)return drawChecks(c,1,age,1);
  const travel=ease(age/.68);
  for(let i=0;i<24;i++){
    // Leave a gap above and below for the title and six stickers.
    if(Math.abs(Math.sin(i*Math.PI/12))<.45)continue;
    c.save();c.translate(270,474);c.rotate(i*Math.PI/12);
    c.globalAlpha*=1-travel;
    box(c,-2,216+(36+i%3*12)*travel,4,6+18*Math.sin(Math.PI*travel),2,
      [midnight.accent,paper,midnight.right][i%3]);
    c.restore();
  }
  for(const [i,color] of Object.values(matteColors).entries()){
    const t=age-i*.064;
    if(t<0)continue;
    const scale=ease(t/.14)+.16*Math.sin(Math.PI*ease(t/.3));
    c.save();c.translate(270+(i-2.5)*48,755);c.scale(scale,scale);
    box(c,-16,-16,32,32,6,color);
    c.restore();
  }
}


export {midnight,handColor,storyLabel,drawRhythm,midnightClear};
