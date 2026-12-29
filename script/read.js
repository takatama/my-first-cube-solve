import {script171,cube171} from "../src/reel/lessons/script171.js";
import {sequence} from "../src/engine/hands.js";
import {ease} from "../src/visual/ease.js";
import {chapters} from "../src/locales/ja.js";
import {paint} from "./revisions.js";
import {editor} from "./editor.js";

const main=document.querySelector("main"),scenes=new Map();
let board=cube171,count=0,chapter=0;
for(const [index,row] of script171.entries()){
  const {step,tokens}=row;
  if(chapter!==step){
    chapter=step;
    document.querySelector("#review").insertAdjacentHTML("beforebegin",`<a href="#s${step}">${step}</a>`);
    main.insertAdjacentHTML("beforeend",`<h2 id="s${step}">STEP ${step}　${chapters[step-1]}</h2>`);
  }
  addCard(row,board,index+1);
  if(row.example){
    const example=row.example(board);
    addCard({...example,step},example.cube,index+1,true);
  }
  board=board.apply(tokens);
  count+=tokens.length;
}
const edits=editor(scenes);
if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();

function addCard(row,start,number,example=false){
  const {step,tokens,focus,follow}=row;
  const moves=sequence(start,tokens);
  const card=document.createElement("article");
  card.id="c"+number+(example?"-example":"");
  const range=example?"別例":moves.length?(moves.length===1?count+1:(count+1)+"–"+(count+moves.length))+"手目":count+"手後";
  const label=step+" ／ "+number+(example?"　別例":"");
  card.innerHTML=`<figure><canvas width="400" height="400" aria-label="ハイライトを編集"></canvas>
    ${moves.length?'<button>動かす</button> ':''}<button>視点</button></figure>
    <div><button class="edit">編集</button><a href="#${card.id}"><small>${step} ／ ${number}　·　${range}</small></a>
    <h3></h3><p></p><aside></aside><code>${tokens.join(" ")}</code></div>`;
  main.append(card);
  const canvas=card.querySelector("canvas");
  const camera=[[33,27],[-33,27],[33,-27],[-33,-27],[147,27],[-147,27],[147,-27],[-147,-27]];
  const pos=focus.length?start.locate(focus[0]):"";
  let view=(pos.includes("B")?4:0)+(pos.includes("L")?1:0)+(pos.includes("D")?2:0);
  if(moves[0]?.hand)view=(moves[0].hand.left?1:0)+(step>=6?2:0);
  if(step===5 || tokens[0]==="F2")view=0;
  let id,position=0,manual=false,lights=[];
  const angle=()=>follow&&!manual?[33,27-54*ease(position-moves.length+1)]:camera[view];
  const draw=()=>paint(canvas,scene,position,angle(),lights);
  const scene={...row,start,moves,label,id:card.id,refresh(change,at){
    if(at!=null){cancelAnimationFrame(id);position=at}
    const value=k=>change?.fields[k]?.after??row[k];
    card.querySelector("h3").textContent=value("title");
    const speech=card.querySelector("p");
    speech.textContent=value("voice")||"声を休む";
    speech.style.color=value("voice")?"":"#a7b2c3";
    card.querySelector("aside").textContent=value("shot");
    card.querySelector(".edit").textContent=change?"編集済み":"編集";
    card.classList.toggle("changed",!!change);
    lights=change?.highlights??[];
    draw();
  }};
  scenes.set(scene.id,scene);
  const open=light=>{
    cancelAnimationFrame(id);
    position=Math.round(position);draw();
    edits.open(scene,light,position,angle());
  };
  canvas.onclick=()=>open(true);
  card.querySelector(".edit").onclick=()=>open(false);
  const buttons=card.querySelectorAll("figure button");
  buttons[buttons.length-1].onclick=()=>{manual=true;view=(view+1)%camera.length;draw()};
  if(moves.length)buttons[0].onclick=()=>{
    cancelAnimationFrame(id);
    const begin=performance.now();
    function tick(now){
      position=Math.min(moves.length,Math.max(0,(now-begin)/(moves.length>4?370:680)));
      draw();
      if(position<moves.length)id=requestAnimationFrame(tick);
    }
    tick(begin);
  };
}
