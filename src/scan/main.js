import {plan} from "./plan.js";
import {Cube} from "../engine/cube.js";
import {matteColors} from "../visual/cube.js";
import {names,colors,tops,readBoard} from "./board.js";
import {classify} from "./color.js";
import {camera} from "./camera.js";
import {player} from "./player.js";

const $=id=>document.getElementById(id);
const key="miris.scan.v1";
const blank=()=>colors.map(c=>Array.from({length:9},(_,i)=>i===4?c:null));
let manual=blank(),samples=colors.map(()=>null),side=0,paint="G",saved=0;
try{
  const data=JSON.parse(localStorage.getItem(key));
  if(data)({manual,samples,side,saved}=data);
}catch{}
function save(){
  try{localStorage.setItem(key,JSON.stringify({manual,samples,side,saved}))}catch{}
}
function report(text){$("error").textContent=text}
const close=camera(pixels=>{
  samples[side]=pixels;
  manual[side]=blank()[side];
  update(true);
  const color=classify(pixels[4]).color;
  if(color!==colors[side])report("中央が"+names[color]+"に見えます。"+names[colors[side]]+"の面か確認してください。");
},report);
function button(label,fn){
  const b=document.createElement("button");
  b.setAttribute("aria-label",label);b.onclick=fn;
  return b;
}
const complete=face=>face.every(Boolean);
let faces;
function update(changed=false){
  report("");
  if(changed)saved=0;
  const centers=samples.map(row=>row?.[4]);
  const guesses=manual.map((row,s)=>row.map((color,i)=>color||!samples[s]?
    {color}:classify(samples[s][i],centers)));
  faces=guesses.map(row=>row.map(g=>g.color));
  $("faces").replaceChildren(...colors.map((c,s)=>{
    const b=button(names[c]+"の面",()=>{side=s;update()});
    b.setAttribute("aria-pressed",side===s);
    for(const color of faces[s]){
      const tile=document.createElement("i");
      tile.style.background=matteColors[color]||"#42516b";
      b.append(tile);
    }
    return b;
  }));
  $("face").textContent=(side+1)+" / 6　"+names[colors[side]]+"の面";
  $("topColor").style.background=matteColors[tops[side]];
  $("topLabel").textContent="上面の中央は"+names[tops[side]];
  $("grid").replaceChildren(...guesses[side].map(({color,unsure},i)=>{
    const b=button((Math.floor(i/3)+1)+"行"+(i%3+1)+"列 "+(names[color]||"未入力"),()=>{
      manual[side][i]=paint;
      update(true);
    });
    if(unsure)b.className="unsure";
    b.style.background=matteColors[color]||"#243149";
    b.disabled=i===4;
    b.textContent=i===4?"中央":color?"":"＋";
    return b;
  }));
  $("palette").replaceChildren(...colors.map(color=>{
    const b=button(names[color],()=>{paint=color;update()});
    b.style.background=matteColors[color];
    b.setAttribute("aria-pressed",paint===color);
    return b;
  }));
  const ambiguous=guesses[side].some(g=>g.unsure);
  $("help").textContent=ambiguous?"点線は色の候補です。色を選び、マスをタップして確定。":
    names[paint]+"を選択中。マスをタップして入力・修正。";
  $("rotate").disabled=!faces[side].some((c,i)=>i!==4&&c);
  $("back").disabled=side===0;
  $("next").textContent=faces.every(complete)?saved?"続きから再生へ":"６面を確認して再生へ":"次の面へ";
  save();
}
const start=player(()=>{$("playback").hidden=true;$("editor").hidden=$("demo").hidden=false;update()},n=>{saved=n;save()});
function show(cube,index=0,example=false,prepared){
  close();
  try{
    const moves=prepared??plan(cube);
    start(cube,moves,index==="hand"?moves.findIndex(m=>m.hand):index,example);
    $("editor").hidden=$("demo").hidden=true;
    $("playback").hidden=false;
    window.scrollTo(0,0);
  }catch{report("手順を作れませんでした。配色を確認してください。")}
}
$("next").onclick=()=>{
  if(!complete(faces[side]))return report("この面に未入力のマスがあります。");
  if(!faces.every(complete)){
    do{side=(side+1)%6}while(complete(faces[side]));
    update();
    return;
  }
  try{show(readBoard(faces),saved)}catch(e){report(e.message)}
};
$("rotate").onclick=()=>{
  for(const list of [manual,samples])if(list[side])list[side]=[6,3,0,7,4,1,8,5,2].map(i=>list[side][i]);
  update(true);
};
$("back").onclick=()=>{side--;update()};
function demo(index=0){show(new Cube().apply("R U2 B' D L F' U F2 D2 R' L U2 R2 B F U' D' L' B2 R"),index,true);}
$("demo").onclick=()=>demo();
$("reset").onclick=()=>{
  if(!confirm("６面の入力と再生位置を消去しますか？"))return;
  manual=blank();samples=colors.map(()=>null);side=0;paint="G";update(true);
};
update();
const params=new URLSearchParams(location.search);
if(params.get("demo")==="hand")demo("hand");
if(params.get("demo")==="168"){
  const {example168}=await import("./example168.js");
  const {cube,moves}=example168();
  show(cube,Number.parseInt(params.get("move"),10)||0,true,moves);
}
