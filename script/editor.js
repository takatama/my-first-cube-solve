import {labels,tones,version,paint,revision,stickerChange,readPacket} from "./revisions.js";
import {names} from "../src/scan/board.js";

const $=id=>document.getElementById(id);
const describe=h=>`${h.at}手後　${[...h.piece].map(c=>names[c]).join("・")}の${names[h.color]}　${tones[h.before]} → ${tones[h.after]}`;

export function editor(scenes){
  const dialog=$("editor"),share=$("share"),board=$("board");
  let changes=new Map(),scene,at,camera,lights,original,hits,brush="focus",history=[];
  let writable=true;
  const packet=()=>JSON.stringify({format:version,changes:[...changes.values()]},null,2);
  try{
    const raw=localStorage.getItem(version);
    if(raw)changes=readPacket(raw,scenes);
  }catch{
    writable=false;
    alert("保存済みの変更を読めません。上書きせず、このページ内だけで編集します。閉じる前にJSONを保存してください。");
  }
  function persist(){
    if(writable)try{localStorage.setItem(version,packet())}catch{writable=false}
    $("save").textContent=writable?"端末に保存済み":"未保存・JSON保存を";
    $("save").classList.toggle("error",!writable);
    count();
  }
  function count(){
    $("review").textContent="変更 "+changes.size;
  }
  count();
  for(const s of scenes.values())s.refresh(changes.get(s.id));

  const fields={};
  for(const [key,name] of Object.entries(labels)){
    const label=document.createElement("label");
    label.innerHTML=name+`<textarea id="${key}" rows="${key==="title"?1:3}"></textarea><span class="before"></span>`;
    $("words").append(label);
    fields[key]=$(key);
    fields[key].oninput=save;
  }
  $("note").oninput=save;

  function save(){
    const text={};
    for(const [k,input] of Object.entries(fields)){
      text[k]=input.value;
      input.nextElementSibling.textContent=scene[k]===text[k]?"":"元　"+(scene[k]||"（なし）");
    }
    const next=revision(scene,text,lights,$("note").value);
    if(next)changes.set(scene.id,next);
    else changes.delete(scene.id);
    $("reset").disabled=!next;
    $("undo").disabled=!history.length;
    persist();
  }
  function fill(change){
    for(const [k,field] of Object.entries(fields)){
      field.value=change?.fields[k]?.after??scene[k];
      field.nextElementSibling.textContent=change?.fields[k]?"元　"+(scene[k]||"（なし）"):"";
    }
    $("note").value=change?.note??"";
    lights=change?.highlights??[];
    $("reset").disabled=!change;
    $("undo").disabled=!history.length;
  }
  function open(s,light=false,index=0,angle=[33,27]){
    scene=s;at=index;camera=angle;original=false;history=[];
    $("sceneLabel").textContent="STEP "+s.label;
    $("scrub").max=s.moves.length;
    $("steps").hidden=!s.moves.length;
    $("save").textContent=writable?"自動保存":"未保存・JSON保存を";
    fill(changes.get(s.id));
    tab(light);
    dialog.showModal();
    dialog.scrollTop=0;
  }
  function tab(light){
    $("lights").hidden=!light;
    $("words").hidden=light;
    $("textTab").setAttribute("aria-pressed",!light);
    $("lightTab").setAttribute("aria-pressed",light);
    $("undo").hidden=!light;
    if(light)render();
  }
  $("textTab").onclick=()=>tab(false);
  $("lightTab").onclick=()=>tab(true);
  $("close").onclick=()=>dialog.close();
  dialog.onclose=()=>scene.refresh(changes.get(scene.id),at);
  $("reset").onclick=()=>{
    if(!confirm("この場面の文章、明暗、メモをすべて原案に戻しますか？"))return;
    history=[];original=false;fill(null);save();render();
  };
  function render(message){
    hits=[];
    paint(board,scene,at,camera,original?[]:lights,(p,f,m)=>hits.push([p,f,m.inverse()]));
    $("prev").disabled=!at;
    $("next").disabled=at===scene.moves.length;
    $("scrub").value=at;
    $("pos").textContent=(at?at+"手後":"開始前")+" / "+scene.moves.length+"手";
    $("original").textContent=original?"修正に戻る":"原案を見る";
    $("original").setAttribute("aria-pressed",original);
    for(const b of document.querySelectorAll("[data-tone]")){
      b.setAttribute("aria-pressed",b.dataset.tone===brush);
      b.disabled=original;
    }
    const n=lights.filter(h=>h.at===at).length;
    $("feedback").textContent=original?"原案を表示中":message||`この盤面の変更 ${n}枚　／　場面全体 ${lights.length}枚`;
  }
  $("prev").onclick=()=>{at--;render()};
  $("next").onclick=()=>{at++;render()};
  $("scrub").oninput=e=>{at=Number(e.target.value);render()};
  $("turnView").onclick=()=>{camera=[(camera[0]+90)%360,camera[1]];render()};
  $("tilt").onclick=()=>{camera=[camera[0],-camera[1]];render()};
  $("original").onclick=()=>{original=!original;render()};
  for(const b of document.querySelectorAll("[data-tone]"))b.onclick=()=>{brush=b.dataset.tone;render()};
  board.onclick=e=>{
    if(original)return;
    const bounds=board.getBoundingClientRect();
    const point=new DOMPoint((e.clientX-bounds.left)*board.width/bounds.width,(e.clientY-bounds.top)*board.height/bounds.height);
    const hit=hits.findLast(([, ,inverse])=>{
      const {x,y}=point.matrixTransform(inverse);
      return Math.abs(x)<=.455 && Math.abs(y)<=.455;
    });
    if(!hit)return;
    const [p,f]=hit;
    const same=h=>h.at===at && h.position===p && h.face===f;
    const old=lights.find(same);
    const change=brush==="auto"?null:stickerChange(scene,at,p,f,brush,camera);
    const remove=!change||change.before===brush||old?.after===brush;
    if(remove&&!old)return render("既にその明るさです");
    history.push({at,lights,camera});
    lights=lights.filter(h=>!same(h));
    if(!remove)lights.push(change);
    save();render(remove?"自動に戻しました":describe(change));
  };
  $("undo").onclick=()=>{
    ({at,lights,camera}=history.pop());
    original=false;save();render();
  };

  function review(){
    $("diff").replaceChildren();
    $("download").disabled=$("copy").disabled=!changes.size;
    $("fallback").hidden=true;
    $("status").textContent=changes.size?changes.size+"場面を変更":"まだ変更はありません";
    for(const entry of changes.values()){
      const s=scenes.get(entry.id),div=document.createElement("div");
      const jump=document.createElement("button");
      jump.textContent=s.label+"　"+s.title;
      const visit=h=>{
        share.close();
        const panel=$(s.id).closest("details");
        if(panel)panel.open=true;
        $(s.id).scrollIntoView();
        open(s,!!h,h?.at,h?.camera);
      };
      jump.onclick=()=>visit();
      div.append(jump);
      for(const [k,{before,after}] of Object.entries(entry.fields)){
        div.append("\n"+labels[k]+"　元　"+(before||"（なし）")+"\n変更後　"+(after||"（なし）")+"\n");
      }
      for(const h of entry.highlights){
        const link=document.createElement("button");
        link.textContent=describe(h);
        link.onclick=()=>visit(h);
        div.append("\n",link);
      }
      if(entry.note)div.append("\n意図　"+entry.note);
      $("diff").append(div);
    }
  }
  $("review").onclick=()=>{review();share.showModal();share.scrollTop=0};
  $("back").onclick=()=>share.close();
  $("download").onclick=()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([packet()],{type:"application/json"}));
    a.download="MirIS-171-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  $("copy").onclick=async()=>{
    try{await navigator.clipboard.writeText(packet());$("status").textContent="コピーしました"}
    catch{
      $("fallback").hidden=false;$("fallback").value=packet();$("fallback").select();
      $("status").textContent="選択した変更内容をコピーしてください";
    }
  };
  $("load").onclick=()=>$("file").click();
  $("file").onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    e.target.value="";
    try{
      const incoming=readPacket(await file.text(),scenes);
      if(!incoming.size)throw Error("Empty");
      const overlap=[...incoming.keys()].filter(k=>changes.has(k)).length;
      if(overlap&&!confirm(overlap+"場面の変更をファイルの内容で置き換えますか？"))return;
      for(const [k,v] of incoming){changes.set(k,v);scenes.get(k).refresh(v)}
      persist();review();
      $("status").textContent=incoming.size+"場面を読み込みました"+(writable?"":"（端末に保存できません）");
    }catch{$("status").textContent="この原案に対応する変更ファイルを選んでください。"}
  };
  return {open};
}
