import {script171,cube171} from "../src/reel/lessons/script171.js";
import {drawCube,pieceAttention} from "../src/visual/cube.js";
import {sequence} from "../src/engine/hands.js";
import {ease} from "../src/visual/ease.js";
import {chapters} from "../src/locales/ja.js";

const main=document.querySelector("main");
let board=cube171,count=0,chapter=0;
for(const [index,row] of script171.entries()){
  const {step,tokens}=row;
  if(chapter!==step){
    chapter=step;
    document.querySelector("nav").insertAdjacentHTML("beforeend",`<a href="#s${step}">${step}</a>`);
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

function addCard({step,tokens,focus,title,voice,shot,follow},start,number,example=false){
  const moves=sequence(start,tokens);
  const card=document.createElement("article");
  card.id="c"+number+(example?"-example":"");
  const range=example?"別例":moves.length?(moves.length===1?count+1:(count+1)+"–"+(count+moves.length))+"手目":count+"手後";
  card.innerHTML=`<figure><canvas width="400" height="400"></canvas>
    ${moves.length?'<button>動かす</button> ':''}<button>視点</button></figure>
    <div><a href="#${card.id}"><small>${step} ／ ${number}　·　${range}</small></a>
    <h3>${title}</h3><p>${voice||"<em>声を休む</em>"}</p>
    <aside>${shot}</aside><code>${tokens.join(" ")}</code></div>`;
  main.append(card);

  const canvas=card.querySelector("canvas"),ctx=canvas.getContext("2d");
  const camera=[[33,27],[-33,27],[33,-27],[-33,-27],[147,27],[-147,27],[147,-27],[-147,-27]];
  // Start on the tracked piece. A manual view stays fixed through the shot.
  const pos=focus.length?start.locate(focus[0]):"";
  const back=pos.includes("B"),left=pos.includes("L");
  let view=(back?4:0)+(left?1:0)+(pos.includes("D")?2:0);
  if(moves[0]?.hand)view=(moves[0].hand.left?1:0)+(step>=6?2:0);
  if(step===5 || tokens[0]==="F2")view=0;
  let id,position=0,manual=false;
  function draw(){
    const move=moves[Math.floor(position)],cube=move?.before??moves.at(-1)?.after??start;
    ctx.setTransform(.85,0,0,.85,200,200);
    ctx.clearRect(-240,-240,480,480);
    const angle=follow && !manual?[33,27-54*ease(position-moves.length+1)]:camera[view];
    drawCube(ctx,{cube,camera:angle,ring:follow?{pieces:focus,color:follow}:null,matte:"D1d",token:move?.token,
      fraction:ease((position%1-.15)/.8),attention:focus.length?pieceAttention(cube,focus):null,emphasis:.66},0);
  }
  const buttons=card.querySelectorAll("button");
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
  draw();
}
if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
