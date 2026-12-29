import {camera,initialView,tourAngle,splitPosition} from "./view.js";
import {script171,cube171} from "../src/reel/lessons/script171.js";
import {sequence} from "../src/engine/hands.js";
import {ease} from "../src/visual/ease.js";
import {chapters} from "../src/locales/ja.js";
import {paint} from "./revisions.js";
import {installPlayer} from "./player.js";
import {editor} from "./editor.js";

const main=document.querySelector("main"),scenes=new Map();
let board=cube171,count=0,chapter=0;
for(const row of script171){
  const {step,tokens}=row;
  if(chapter!==step){
    chapter=step;
    document.querySelector("#review").insertAdjacentHTML("beforebegin",`<a href="#s${step}">${step}</a>`);
    main.insertAdjacentHTML("beforeend",`<h2 id="s${step}">STEP ${step}　${step===3?"３か所をそろえる":chapters[step-1]} <button data-play="c${row.number}">ここから再生</button></h2>`);
  }
  addCard(row,board,row.number);
  if(row.example){
    const example=row.example(board);
    addCard({...example,step},example.cube,row.number,true);
  }
  board=board.apply(tokens);
  count+=tokens.length;
}
const edits=editor(scenes);
installPlayer([...scenes.values()].filter(s=>!s.exampleCard));
function jump(){
  const id=location.hash.slice(1);
  const card=document.getElementById(id)??document.querySelector(`[data-alias="${CSS.escape(id)}"]`);
  if(card?.closest("details"))card.closest("details").open=true;
  card?.scrollIntoView();
}
if(location.hash)jump();
window.addEventListener("hashchange",jump);

function addCard(row,start,number,example=false){
  const {step,tokens,follow,endView}=row;
  const panOnly=row.tour || (!tokens.length && endView!=null);
  const moves=sequence(start,tokens);
  const card=document.createElement("article");
  card.id="c"+number+(example?"-example":"");
  if(row.span)card.dataset.alias="c"+(number+row.span-1);
  const range=example?"別例":moves.length?(moves.length===1?count+1:(count+1)+"–"+(count+moves.length))+"手目":count+"手後";
  const label=step+" ／ "+(row.tour?"導入":number)+(row.span?"–"+(number+row.span-1):"");
  card.innerHTML=`<figure><canvas width="400" height="400" aria-label="ハイライトを編集"></canvas>
    ${panOnly?'<button>見渡す</button> ':moves.length?'<button>動かす</button> ':''}<button>視点</button></figure>
    <div><button class="edit">編集</button><a href="#${card.id}"><small>${label}　·　${range}</small></a>
    <h3></h3><p></p><aside></aside><code>${tokens.join(" ")}</code></div>`;
  if(example){
    const panel=document.createElement("details"),summary=document.createElement("summary");
    panel.append(summary,card);
    main.append(panel);
  }else main.append(card);
  const canvas=card.querySelector("canvas");
  const home=initialView(row,start,moves);
  let view=home;
  let id,position=0,manual=false,lights=[];
  let pan=0;
  function angleAt(position,pan){
    const from=camera[home];
    if(row.tour)return tourAngle(pan);
    if(row.split){
      const lookLeft=ease(position-3),back=ease(position-5);
      return [33-66*(lookLeft-back),27];
    }
    if(follow)return [33,27-54*ease(position-moves.length+1)];
    if(endView==null)return from;
    const t=ease(panOnly||row.preview?pan:position/moves.length);
    return from.map((v,i)=>v+(camera[endView][i]-v)*t);
  }
  const angle=()=>manual?camera[view]:angleAt(position,pan);
  const cue=document.createElement("small");
  if(row.preview||row.split)card.querySelector("figure").append(cue);
  function draw(){
    if(row.preview)cue.textContent=position===0?(pan<.5?"行き先":"正面に戻る"):position<1?"持ち替え":"取り出す場所";
    if(row.split)cue.textContent=position<4?"辺を上げる":position<5?"角を右手前へ":position<9?"角を上げる":"２つとも上段";
    paint(canvas,scene,position,angle(),lights);
  }
  const moveMs=endView!=null && Math.abs(camera[home][0]-camera[endView][0])>90?1600:moves.length>4?370:680;
  const motionMs=panOnly?(row.tour?3300:1500):moves.length*moveMs+(row.preview?2400:0);
  function sample(ms){
    const pan=row.preview?Math.max(0,Math.min(1,(ms-850)/1250)):Math.min(1,ms/(row.tour?3300:1500));
    const elapsed=row.preview?Math.max(0,ms-2400):ms;
    const position=row.split?splitPosition(ms):Math.min(moves.length,elapsed/moveMs);
    return {position,pan,camera:angleAt(position,pan)};
  }
  const scene={...row,start,moves,exampleCard:example,motionMs,sample,label:label+(example?"　別例":""),id:card.id,refresh(change,at){
    if(at!=null){cancelAnimationFrame(id);position=at;if(row.preview)pan=at}
    const value=k=>change?.fields[k]?.after??row[k];
    lights=change?.highlights??[];
    scene.display={title:value("title"),voice:value("voice"),lights};
    card.querySelector("h3").textContent=value("title");
    if(example)card.previousElementSibling.textContent="別例　"+value("title");
    const speech=card.querySelector("p");
    speech.textContent=value("voice")||"声を休む";
    speech.style.color=value("voice")?"":"#a7b2c3";
    card.querySelector("aside").textContent=value("shot");
    card.querySelector(".edit").textContent=change?"編集済み":"編集";
    card.classList.toggle("changed",!!change);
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
  if(moves.length||panOnly)buttons[0].onclick=()=>{
    cancelAnimationFrame(id);
    if(panOnly||row.preview||row.split){manual=false;view=initialView(row,start,moves)}
    const begin=performance.now();
    function tick(now){
      const ms=Math.max(0,now-begin);
      ({pan,position}=sample(ms));
      draw();
      if(panOnly?pan<1:position<moves.length)id=requestAnimationFrame(tick);
    }
    tick(begin);
  };
}
