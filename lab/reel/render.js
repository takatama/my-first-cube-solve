import {faceNormals,moveGeometry,stickerGeometry} from "../../src/engine/cube.js";
import {rotatePoint} from "../../src/trainer/diagram.js";
import {scene,goals,ease} from "./score.js";

const ink="#071d42",cream="#fffcea",lemon="#fff223";
const palette={W:"#fffdf7",Y:"#ffda0b",R:"#fc3143",O:"#ff8318",G:"#17cb66",B:"#176bfa"};
const rad=Math.PI/180;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const pieces=new Map();
for(const {point,position,face} of stickerGeometry){
  if(!pieces.has(position)) pieces.set(position,{point,position,faces:[]});
  pieces.get(position).faces.push(face);
}
function box(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function goalShade(step,position,face){
  const layer=step===1?"U":"D";
  if(face===layer && position.length<=2)return 0;
  if(step===2 && "FRBL".includes(face) && (position===face || position==="D"+face))return .12;
  return .64;
}

function drawCube(c,{camera:[yaw,pitch,size],cube,token,fraction,count},focus){
  const a=yaw*rad,b=pitch*rad;
  const eye=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
  const right=[Math.cos(a),0,-Math.sin(a)];
  const down=[Math.sin(a)*Math.sin(b),-Math.cos(b),Math.cos(a)*Math.sin(b)];
  const X=p=>.935*size*dot(p,right),Y=p=>.935*size*dot(p,down);
  const move=moveGeometry(token||"U");
  const rotate=p=>rotatePoint(p,move.axis,move.turns*Math.PI/2*fraction);
  // Parallel planes separate the three slices even mid-turn. Paint the far slice first.
  const sorted=Array.from(pieces.values(),piece=>{
    const transform=move.includes(piece.point)?rotate:p=>p;
    const center=transform(piece.point);
    return {...piece,transform,center,order:dot(center,eye)+10*center[move.axis]*Math.sign(eye[move.axis])};
  }).sort((a,b)=>a.order-b.order);
  for(const {position,faces,center,transform} of sorted){
    for(const [face,normal] of Object.entries(faceNormals)){
      const n=transform(normal);
      if(dot(n,eye)<.0001)continue;
      const u=transform(normal[0]?faceNormals.F:faceNormals.R);
      const v=transform(normal[1]?faceNormals.F:faceNormals.U);
      c.save();
      c.transform(X(u),Y(u),X(v),Y(v),X(center)+X(n)/2,Y(center)+Y(n)/2);
      box(c,-.503,-.503,1.006,1.006,.048,"#101729");
      if(faces.includes(face)){
        box(c,-.463,-.463,.926,.926,.098,palette[cube.sticker(position,face)]);
        const lighting=.077+.05*n[0]-.046*n[1]-.027*n[2];
        const shade=focus ? lighting*(1-focus)+goalShade(count,position,face)*focus : lighting;
        box(c,-.463,-.463,.926,.926,.098,"rgba(0,13,44,"+shade+")");
        c.strokeStyle="#ffffff46";c.lineWidth=.012;c.stroke();
      }
      c.restore();
    }
  }
}
function label(c,words,x,y,size,color,max=462,weight=900){
  c.save();c.translate(x,y);c.transform(1,0,-.11,1,0,0);
  c.font=weight+" "+size+'px "Noto Sans CJK JP","Hiragino Sans",sans-serif';
  c.textAlign="center";c.textBaseline="middle";c.fillStyle=c.strokeStyle=color;
  c.lineWidth=size*.032;c.lineJoin="round";c.strokeText(words,0,0,max);c.fillText(words,0,0,max);c.restore();
}
export function draw(canvas,t){
  const c=canvas.getContext("2d"),state=scene(t);
  c.setTransform(canvas.width/540,0,0,canvas.height/960,0,0);
  const bg=c.createLinearGradient(0,0,520,930);
  bg.addColorStop(0,"#67f7da");bg.addColorStop(1,"#00caca");
  c.fillStyle=bg;c.fillRect(0,0,540,960);
  c.fillStyle="#acfff549";c.beginPath();c.arc(270,492,235,0,Math.PI*2);c.fill();
  for(const x of [417,453]){
    c.save();c.translate(x,0);c.rotate(-Math.PI/4);
    box(c,-9,-80,18,300,0,cream);c.restore();
  }
  const changeAt=6.5;
  const intro=t<1.65,second=t>=changeAt;
  const age=t-goals[Number(second)],clear=age>=0;
  box(c,67,107,406,48,24,ink);
  label(c,intro?"MirIS   /   7 STEPS":second?"STEP  02 / 07":"STEP  01 / 07",intro?270:166,129,25,cream,180);
  if(!intro)for(let i=0;i<7;i++)box(c,273+i*26,128,20,7,4,i<state.count?lemon:"#67c9ca");
  const title=intro?"6面そろえる？":second?"白十字":"デイジー";
  const slide=38*(1-ease((t-(intro?0:second?changeAt:1.65))/.22));
  for(const dy of [6,0])label(c,title,270+slide,209+dy,intro?62:80,dy?cream:ink,450);
  c.save();c.translate(270,699);c.scale(1,.105);
  const shadow=c.createRadialGradient(0,0,0,0,0,174);
  shadow.addColorStop(0,"#0033466b");shadow.addColorStop(1,"#00484400");
  c.fillStyle=shadow;c.fillRect(-180,-180,360,360);c.restore();
  const focus=ease(age/.2)*(second?1:ease((changeAt-t)/.2));
  c.save();c.translate(270,484+4*Math.sin(t*Math.PI));drawCube(c,state,focus);c.restore();
  if(clear){
    for(let i=0;i<28;i++){
      const a=i*2.4,r=192+ease(age/.56)*(48+i%6*14);
      c.save();c.translate(270+r*Math.cos(a),485+r*Math.sin(a)+age*age*72);
      c.rotate(a+age*5);c.globalAlpha=1-ease(age/1.4);
      box(c,-4,-9,8,18,1,[lemon,cream,ink,"#ff6b69"][i%4]);c.restore();
    }
    const s=.65+.35*ease(age/.15)+.13*Math.sin(Math.PI*ease(age/.32));
    c.save();c.translate(270,763);c.rotate(-.064);c.scale(s,s);c.transform(1,0,-.2,1,0,0);
    box(c,-161,-35,330,85,4,cream);box(c,-165,-42,330,85,4,lemon);
    label(c,"CLEAR!",0,-5,68,ink,300);c.restore();
  }else{
    label(c,intro?"はじめの２ステップ":second?"横の色を合わせて、下へ":"黄色のまわりに白を４枚",270,756,31,ink,452);
  }
}
