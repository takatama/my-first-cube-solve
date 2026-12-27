import "./style.css";
import {faceNormals} from "../engine/cube.js";
import {demonstrate} from "./daisy-demo.js";
import {frontHint,guideView,turnPointers,liftView} from "./guide-view.js";
import {defaultGuideTiming,edgeCamera,edgePointers,pointSequence} from "./guidance.js";
import {cubeSvg, palette, dragView, orbitView} from "../trainer/diagram.js";
import {lesson, replayDaisy, crossPrompt, isUnraisedWhiteEdge, lastLift, sidewaysEdge, practiceGuide, keepDaisyFace, modes, sides, colors, guide, complete, flowers, describe, crossEdges, recoverCross} from "./lesson.js";

const $=selector=>document.querySelector(selector);
const root=$("main"), stage=$("#cube"), mode=$("#mode");
const params=new URLSearchParams(location.search);
for(const [key,label] of Object.entries(modes)) mode.add(new Option(label,key));
mode.value=Object.hasOwn(modes,params.get("mode"))?params.get("mode"):"sandbox";
let seed=Number(params.get("seed"))>>>0;
let task, cube, history, face, hint, feedback, done, back, busy, drag;
let camera, pointers, orbit, previewing, demo, findingEdge, trackedEdge;
const sequence=pointSequence($("#stage"));
const view=()=>back?camera.map(v=>-v):camera;
// Keep the learner's camera. Only the turn thumbnails need the selected center.
function previewView() {
  const angle=view();
  return face && angle.some((v,i)=>v*faceNormals[face][i]<0) ? angle.map(v=>-v) : angle;
}
const conflictingHint=()=>task.mode==="daisy" && face && hint && face!==hint.token[0];
const locked=()=>busy || Boolean(drag);
const nextMode=()=>Object.keys(modes)[Object.keys(modes).indexOf(mode.value)+1];
const parts=["","センター（1色）","エッジ（2色）","コーナー（3色）"];
const label=id=>[...id].map(c=>colors[c]).join("と");
const faces=[..."ULFRBD"];
const suffixes=["'","2",""];
$("#faces").innerHTML=faces.map(f=>'<button data-face="'+f+'"><i></i>'+sides[f]+' '+f+'</button>').join("");
$("#turns").innerHTML=["反時計回り","半回転","時計回り"].map(text=>
  '<button><span aria-hidden="true"></span><strong></strong><small>'+text+'</small></button>').join("");

const guidedPractice=()=>!demo && task.mode==="daisy" && seed===0;

// Leave the initial view intact briefly, as in the demonstration.
// Any interaction cancels the pending frame through sync() or play().
function offerPractice(delay=0,regripRequested=false) {
  if(!guidedPractice() || done) return;
  const regrip=regripRequested && params.get("view")!=="manual";
  const ready=regrip ? cube.turn("y'") : cube;
  const cue=practiceGuide(task,ready);
  if(!cue || (face && cue.token[0]!==face)) return;
  const start=performance.now();
  function offer(now) {
    if(now-start<delay) return orbit=requestAnimationFrame(offer);
    if(regrip) {
      const from=view(),to=liftView("R");
      return moveToHint(from,to,"y'",()=>{
        // Commit only on arrival. Interruption leaves the learner's board intact.
        cube=ready;
        camera=to;
        back=false;
        hint=cue;
        hint.pointers={...turnPointers(cube,hint),half:true};
        sync();
      });
    }
    hint=cue;
    if(params.get("view")==="manual") return sync();
    hint=frontHint(cube,cue);
    showDaisyHint();
  }
  orbit=requestAnimationFrame(offer);
}

const blockedStart="y' F' y R F' y R";
function start(entry=null) {
  task=entry ?? lesson(mode.value,seed);
  if(task.mode==="daisy" && seed===3 && params.get("example")==="blocked")
    task.cube=task.cube.apply(blockedStart);
  reset(task.mode==="daisy" && seed===0);
}
function reset(intro=false) {
  demo?.stop();
  demo=null;
  cancelAnimationFrame(orbit);
  sequence.stop();
  cube=task.cube;
  findingEdge=Boolean(task.sideways);
  trackedEdge=null;
  if(task.sideways && params.get("example")==="blocked") {
    trackedEdge=cube.piece("UR");
    cube=cube.turn("R'");
    findingEdge=false;
  }
  history=[];
  face=null;
  camera=task.camera ?? (task.id ? edgeCamera(task,cube) : [1.55,1.45,2.55]);
  back=task.back ?? false;
  busy=done=false;
  feedback="";
  hint=task.mode==="guide" || task.actions ? guide(task,cube,0) : null;
  if(intro) {
    demo={cube,stop:demonstrate(task,camera,params.get("view")==="manual",{
      draw,clear:sequence.stop,tempo:params.get("tempo"),
      show(board,angle,cue,finished=false) {
        camera=angle;
        feedback=cue ? "" : "花びらが1枚増えたよ。";
        demo.cube=board;
        hint=cue;
        done=finished;
        sync();
      }
    })};
  }
  sync();
  offerPractice(1500,true);
}
function draw(angle=view(),token,fraction=0) {
  const focus=task.part && done ? [task.part] : [];
  const reversedLift=hint?.pointers?.half && back;
  const pieceMarks=hint && !hint.next && !conflictingHint() && (!hint.pointers || reversedLift) && !task.id ? {source:hint.source,destination:token?[]:hint.destination} : {};
  const options={focus,pieceMarks,token,fraction,showCue:false,tight:true,shadow:false,
    blockedSticker:pointers?.half && !token ? pointers.blockedSticker : null,
    whiteEdge:trackedEdge && cube.locate(trackedEdge),
    selectedFace:token?.startsWith("y") ? null : face,
    ...(pointers && !pointers.half && !token ? {...pointers,lessonPointers:true} : {})};
  stage.innerHTML=cubeSvg(demo?.cube ?? cube,{...options,view:angle});
  if(findingEdge) {
    stage.firstElementChild.setAttribute("role","group");
    stage.firstElementChild.setAttribute("aria-label","花びらになっていない白い辺を選ぼう");
    for(const sticker of stage.querySelectorAll("[data-sticker]")) {
      const [pos,side]=sticker.dataset.sticker.split(":");
      if(pos.length!==2) continue;
      sticker.setAttribute("tabindex","0");
      sticker.setAttribute("role","button");
      sticker.setAttribute("aria-label",label(cube.piece(pos))+"の辺、"+sides[side]+"面の"+colors[cube.sticker(pos,side)]);
    }
  }
  if(pointers?.sourceSticker[1]==="U" && pointers.moves[0][0]==="U") stage.firstElementChild.setAttribute("viewBox","35 0 290 298");
  else if(previewing && pointers?.half) stage.firstElementChild.setAttribute("viewBox","35 0 290 298");
  else if(demo || hint?.pointers?.half) stage.firstElementChild.setAttribute("viewBox","35 0 290 295");
  $("#flip span").innerHTML=cubeSvg(demo?.cube ?? cube,{...options,view:angle.map(v=>-v)});
  $("#flip small").textContent=demo?"反対側":back?"表を見る":"裏を見る";
  if(pointers && !token && (!pointers.half || previewing || angle===camera)) sequence.refresh(pointers,angle);
}
function spacePrompt(lift) {
  if(!lift) return "白い辺を探して、上げる場所が空いているか見てみよう。";
  if(lift.open) return "下の白の真上が空いているよ。白を上げよう。";
  if(face===lift.face) return "この白を上げると、真上の花びらはどうなるかな？";
  if(!history.length) return "あと1枚だよ。下を向いた白い辺を探そう。";
  return "下の白の真上には、もう花びらがあるよ。どうやって空けよう？";
}

function sidewaysPrompt(edge) {
  if(!edge) return "白い辺を探して、上げる場所が空いているか見てみよう。";
  if(edge.layer==="U") return face===edge.white
    ? "横を向いた白を、いったん中段に出してみよう。"
    : "あと1枚。上の段にある白い辺を探そう。白はどの向きかな？";
  if(edge.layer==="D") return "下の段で白が横を向いているよ。中段に出してみよう。";
  return edge.open ? "花びらは3枚のまま。上げる場所が空いたよ。"
    : "白は中段にあるよ。上げる場所は空いているかな？";
}

function message(suggestGrip) {
  if(demo && !hint) {
    if(done) return "デイジーの完成！ 同じ配置から、今度は自分でやってみよう。";
    if(demo.cube===task.cube) return "お手本 ｜ 白い辺を半回転で下から上へ。";
    return feedback;
  }
  if(done) {
    if(task.mode==="daisy" && seed===1 && history.every(step=>
      flowers(task.cube).every(id=>flowers(step.cube).includes(id)))) {
      return "できました！ 最初の3枚を残して、4枚そろったよ。";
    }
    const success={
      parts:parts[task.part?.length]+"を発見", edge:"白が上を向いたよ。", guide:"白が上を向いたよ。",
      cross:"裏を見て、白十字と横の色を確認しよう。", daisy:"花びらが4枚そろったよ。",
    };
    return "できました！ "+(success[task.mode] ?? "工程が完成しました");
  }
  if(conflictingHint() && !(hint.next && hint.automatic)) return sides[face]+"面を選択中。下の見本で回し方を選ぼう。";
  if(hint?.next) {
    const grip=hint.token==="y'" ? "→ でキューブ全体を右に回そう。" : "← でキューブ全体を左に回そう。";
    return feedback ? feedback+" "+grip : grip;
  }
  if(suggestGrip) return "→ でキューブ全体を右に回して、白い辺を探そう。";
  if(feedback) return feedback;
  if(findingEdge) return "上の段で白の向きを見よう。花びらになっていない白い辺をタップしよう。";
  if(task.mode==="daisy" && seed===1) {
    const lift=lastLift(cube);
    if(!hint) return spacePrompt(lift);
    if(lift && !lift.open && hint.token[0]==="U") {
      const slot={R:"右上",L:"左上",F:"前の上",B:"奥の上"}[lift.face];
      return slot+"を空けよう。花びらは3枚のまま ｜ "+describe(hint.token)+"（"+hint.token+"）";
    }
  }
  if(task.sideways) {
    const edge=sidewaysEdge(cube);
    if(!hint) return sidewaysPrompt(edge);
    if(edge?.layer==="U" && hint.pointers)
      return "白と"+colors[edge.color]+"の辺を中段へ ｜ "+describe(hint.token)+"（"+hint.token+"）";
  }
  if(hint?.visualOnly) return hint.pointers && !(back && hint.pointers.half) ? "矢印を見て、どの面をどう回すか考えよう。" : "実線から点線へ。どの面を回すかな？";
  if(hint && hint.pointers && !(back && hint.pointers.half)) {
    const intent=hint.token[0]==="U" ? "上に空きを作ろう" : hint.destination.includes("U") ? "白を上に向けよう" : "白い辺を中段へ";
    return intent+" ｜ "+describe(hint.token)+"（"+hint.token+"）";
  }
  if(hint) return (task.id?"白い辺を移そう ｜ ":"実線から点線へ ｜ ")+describe(hint.token)+"（"+hint.token+"）";
  if(task.part) return "色の数は、ひとつのパーツについている色の数だよ。";
  if(task.id) return face ? sides[face]+"面を選択中。回し方を選ぼう。" : "白い辺を動かす面を選ぼう。";
  if(task.mode==="cross") return crossPrompt(cube);
  if(task.mode==="daisy") return seed===0 ? "白い角は数えないよ。先に置いた白い辺を残そう。"
    : "初めての配置で、白い辺を4枚集めてみよう。";
  return "回す面を正面から見た向きが基準。ドラッグで周りを確認できます。";
}

function sync() {
  previewing=false;
  cancelAnimationFrame(orbit);
  orbit=null;
  const board=demo?.cube ?? cube;
  $("#demo").hidden=!demo;
  $("#actions").hidden=Boolean(demo);
  $("#flip").disabled=Boolean(demo);
  const n=history.length;
  const {actions,part,id}=task;
  Object.assign(root.dataset,{mode:mode.value,done,busy,board:JSON.stringify(board.snapshot()),moves:n});
  const cross=task.mode==="cross";
  const guarded=cross && recoverCross(cube,history.at(-1)?.cube);
  const rotationDisabled=done || guarded || findingEdge;
  const goal=demo ? "黄色のまわりに、白い花びらを4枚集めよう" :
    part ? parts[part.length]+"をタップしよう" :
    id ? label(id)+"の辺の白を、黄色の隣で上向きに" :
    actions ? modes[mode.value].replace("のお手本","")+"のお手本" :
    cross ? "横の色も合わせて、下に白十字を作ろう" :
    task.mode==="daisy" ? "黄色の周りに白い辺を4枚集めよう" : "面を選んで回してみよう";
  $("#goal").textContent=goal;
  let progress=n+"手";
  if(actions) progress=n+"/"+actions.length;
  if(cross) progress=crossEdges(cube).length+"/4";
  if(task.mode==="daisy") progress=flowers(board).length+"/4";
  if(part) progress=done?"1/1":"0/1";
  $("#progress").textContent=progress;
  pointers=task.id && !done ? edgePointers(task,cube,hint) : conflictingHint() ? null : hint?.pointers ?? null;
  // This is an introduction to a control, independent of the solution.
  // Undoing the regrip restores the invitation along with the board.
  const suggestGrip=guidedPractice() && !face && !hint && flowers(cube).length===2 &&
    !history.some(previous=>flowers(previous.cube).length>=2);
  $("#note").textContent=message(suggestGrip);
  $("#faces").hidden=$("#turns").hidden=Boolean(demo || actions || part);
  $("#walk").hidden=!actions;
  $("#walk p").textContent=actions?.[n]?.reason ?? "";
  $("#step").textContent=hint ? describe(hint.token)+"  "+hint.token : "完了";
  $("#step").disabled=done;
  const suggested=conflictingHint() || hint?.visualOnly ? null : hint?.token;
  for(const button of $("#faces").children) {
    const f=button.dataset.face;
    button.setAttribute("aria-pressed",String(f===face));
    button.firstChild.style.background=palette[cube.center(f)];
    button.classList.toggle("suggest",suggested?.[0]===f);
    button.disabled=rotationDisabled;
  }
  const preview=previewView();
  [...$("#turns").children].forEach((button,i)=>{
    const token=face && face+suffixes[i];
    if(token) button.dataset.move=token;
    else delete button.dataset.move;
    button.querySelector("strong").textContent=token ?? ["↶","180°","↷"][i];
    button.querySelector("span").innerHTML=token ? cubeSvg(cube,{
      view:preview,token,turnArc:true,miniature:true,tight:true,dim:true,shadow:false,label:describe(token)
    }) : "";
    button.classList.toggle("suggest",Boolean(token && suggested===token));
    button.disabled=!token || rotationDisabled;
  });
  $("#undo").disabled=!n;
  $("#hint").disabled=Boolean(actions || done || task.mode==="sandbox");
  $("#next").textContent=advanceMode()?"次の練習":"別の問題";
  $("#undo").classList.toggle("suggest",cross && recoverCross(cube,history.at(-1)?.cube));
  $("#grips").hidden=Boolean(demo || actions || part);
  for(const b of $("#grips").children) {
    b.disabled=rotationDisabled;
    const grip=hint?.next && (!face || hint.automatic) ? hint.token : suggestGrip ? "y'" : null;
    b.classList.toggle("suggest",b.dataset.move===grip);
  }
  draw();
  if(conflictingHint()) sequence.hide();
  else if(!pointers) sequence.stop();
  else sequence.show(pointers);
}
function animate(ms,render,finish,afterSync) {
  busy=true;
  root.dataset.busy="true";
  const start=performance.now();
  function tick(now) {
    const t=Math.min(1,Math.max(0,(now-start)/ms));
    if(t<1) {
      render(t*t*(3-2*t));
      requestAnimationFrame(tick);
    } else {
      busy=false;
      finish();
      sync();
      afterSync?.();
    }
  }
  requestAnimationFrame(tick);
}
function play(token) {
  if(locked() || done) return;
  if(task.mode==="cross" && recoverCross(cube,history.at(-1)?.cube)) return;
  sequence.stop();
  cancelAnimationFrame(orbit);
  previewing=false;
  const previous={cube,face,back,hint,feedback,camera,trackedEdge,token};
  if(hint?.token!==token && !hint?.pointers?.half) hint=null;
  animate(token.endsWith("2")?520:360,t=>draw(view(),token,t),()=>{
    const before=cube;
    history.push(previous);
    cube=cube.turn(token);
    if(trackedEdge && flowers(cube).includes(trackedEdge)) trackedEdge=null;
    if(task.mode!=="daisy" || !keepDaisyFace(before,cube,token)) face=null;
    done=complete(task,cube,history.length);
    hint=!done && (task.actions || task.mode==="guide") ? guide(task,cube,history.length) : null;
    feedback="";
    if(task.mode==="cross") {
      if(recoverCross(cube,history.at(-1)?.cube)) feedback="花びらか白十字が外れたよ。「戻す」で元に戻そう。";
      else if(crossEdges(cube).length>crossEdges(before).length) feedback="横の色もそろったよ。次の花びらを探そう。";
    }
    if(task.mode==="daisy") {
      const lost=flowers(before).filter(id=>!flowers(cube).includes(id));
      const prior=history.at(-2);
      const split=seed===1 && !token.endsWith("2") && prior?.token===token && lastLift(prior.cube);
      if(split && split.face===token[0] && !split.open) {
        feedback="花びらが入れ替わったよ。「戻す」を2回押すと元に戻るよ。";
      } else if(seed===1 && lost.length && flowers(before).length===flowers(cube).length) {
        feedback="花びらが入れ替わったよ。「戻す」で上げる前に戻れるよ。";
      } else if(seed===1 && "UD".includes(token[0]) && lastLift(cube)?.open) {
        feedback="花びらは3枚のまま。下の白の真上が空いたよ。";
      } else if(lost.length) feedback=label(lost[0])+"の花びらが外れたよ。「戻す」でやり直せます。";
      else if(guidedPractice() && token.startsWith("y") && flowers(cube).length===2) {
        feedback="白い辺を見つけたら、上の空きに運ぼう。";
      } else if(flowers(cube).length>flowers(before).length) {
        if(!guidedPractice() || flowers(cube).length>=2) feedback="白い辺が増えたよ。次の空きを探そう。";
      }
    }
    if(task.mode==="edge" && !done) feedback="白が上を向くように矢印を見てみよう。";
  },()=>{
    if(previous.hint?.next && previous.hint.token===token) {
      feedback="";
      hint=previous.hint.next;
      return showDaisyHint();
    }
    if(!guidedPractice()) return;
    // Regrip only on the first demonstrated lift, including R R and R' R'.
    const firstLift=!flowers(previous.cube).length && cube.key===task.firstLift;
    offerPractice(350,firstLift);
  });
}
function advanceMode() {
  if(!nextMode()) return false;
  if(task.mode==="sandbox" || task.actions) return true;
  return done && (task.part ? seed%3===2 : task.mode==="guide" || seed>=(task.mode==="daisy"?3:2));
}
function change(newMode,newSeed,carry=false) {
  const query=new URLSearchParams({mode:newMode,seed:newSeed>>>0});
  let entry=null;
  if(carry) {
    entry={mode:"cross",cube,camera,back};
    const moves=history.map(step=>step.token);
    if(seed===3 && params.get("example")==="blocked") moves.unshift(blockedStart);
    query.set("from",seed);
    query.set("path",moves.join(" "));
    query.set("camera",camera.join(","));
    if(back) query.set("back","1");
  }
  mode.value=newMode;
  seed=newSeed>>>0;
  params.delete("example");
  window.history.replaceState(null,"","?"+query);
  start(entry);
}
mode.onchange=()=>locked()?mode.value=task.mode:change(mode.value,0);
// Chromium may suppress the synthetic click immediately after a touch drag.
// Handle touch releases directly, leaving mouse and keyboard activation to click.
root.addEventListener("pointerup",event=>{
  if(event.pointerType!=="touch" || !event.isPrimary) return;
  const button=event.target.closest("button");
  if(button?.contains(document.elementFromPoint(event.clientX,event.clientY))) activate(event);
});
root.addEventListener("click",event=>{
  if(event.pointerType!=="touch" && !event.sourceCapabilities?.firesTouchEvents) activate(event);
});
function previewBlocked(lift,setup) {
  const route=turnPointers(cube,lift);
  const tilt=lift.token.endsWith("2") ? 480 : 0;
  const to=tilt ? liftView(lift.token[0]) : guideView(route,view());
  if(tilt) route.half=true;
  if(!to || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    hint=setup;
    return showDaisyHint();
  }
  // This is a hypothetical move. Keep it out of controls and undo history.
  hint=face=null;
  sync();
  previewing=true;
  const from=view();
  back=false;
  camera=to;
  function begin() {
    pointers=route;
    draw();
    sequence.show(route);
    $("#note").textContent="この白い辺を上げると、どうなるかな？";
    const start=performance.now();
    const arcEnd=defaultGuideTiming.source+defaultGuideTiming.arc;
    const markAt=arcEnd+tilt+220;
    const upper=[to[0],-to[1],to[2]];
    function tick(now) {
      // Keep the half-turn trace attached to the stationary cube throughout.
      if(tilt && camera===to && now-start>arcEnd) {
        const t=Math.min(1,(now-start-arcEnd)/tilt);
        if(t===1) camera=upper;
        draw(t===1 ? upper : orbitView(to,upper,t*t*(3-2*t)));
      }
      const elapsed=now-start-markAt;
      if(elapsed>=950) {
        hint=setup;
        sequence.stop();
        return showDaisyHint();
      }
      if(elapsed>=0) {
        if(!route.blockedSticker) {
          route.blockedSticker=route.destination;
          draw();
          $("#note").textContent="上げたい場所に、もう花びらがあるね。";
        }
        const scale=1+.14*Math.max(0,1-elapsed/180)**2;
        $("#cube [data-blocked-cross]").setAttribute("transform","scale("+scale+")");
      }
      orbit=requestAnimationFrame(tick);
    }
    orbit=requestAnimationFrame(tick);
  }
  if(to===from) begin();
  else moveToHint(from,to,null,begin);
}

function showDaisyHint() {
  if(hint.next) return sync();
  const from=view();
  const route=turnPointers(cube,hint);
  const to=route && (hint.half ? liftView(hint.token[0]) : guideView(route,from));
  if(!to) return sync();
  hint.pointers=hint.half ? {...route,half:true} : route;
  camera=to;
  back=false;
  if(to===from) return sync();
  moveToHint(from,to,null,sync);
}
function moveToHint(from,to,token,finish) {
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
  sequence.stop();
  pointers=null;
  if(previewing) draw(from); // Clear the warning before the camera starts moving.
  $("#note").textContent=token ? "キューブ全体を右に持ち替えています。" : "見やすい角度に移動中";
  const start=performance.now();
  function tick(now) {
    const t=Math.max(0,(now-start)/480);
    if(t>=1) return finish();
    const eased=t*t*(3-2*t);
    draw(orbitView(from,to,eased),token,eased);
    orbit=requestAnimationFrame(tick);
  }
  orbit=requestAnimationFrame(tick);
}
function activate(event) {
  const b=event.target.closest("button");
  if(!b || b.disabled || locked()) return;
  if(demo) {
    if(b.id==="practice") reset();
    if(b.id==="replay") reset(true);
    return;
  }
  if(b.dataset.face) {
    if(previewing && (camera[0]<0 || camera[2]<0)) camera=[1.75,1.7,2.4];
    if(hint?.next && hint.automatic) hint=null;
    face=b.dataset.face;
    feedback="";
  }
  if(b.dataset.move) return play(b.dataset.move);
  if(b.id==="step") return play(hint.token);
  if(b.id==="reset") return task.mode==="daisy" || task.mode==="cross" ? reset() : start();
  if(b.id==="next") return advanceMode()?change(nextMode(),0,task.mode==="daisy" && done):change(task.mode,seed+1);
  if(b.id==="flip") back=!back;
  if(b.id==="undo" && history.length) {
    sequence.stop();
    ({cube,face,back,hint,feedback,camera,trackedEdge}=history.pop());
    done=false;
    if(guidedPractice() && !hint?.automatic) {
      hint=null;
      sync();
      return offerPractice();
    }
  }
  if(b.id==="hint") {
    cancelAnimationFrame(orbit);
    feedback="";
    if(task.mode==="cross" && recoverCross(cube,history.at(-1)?.cube)) feedback="「戻す」で直前の盤面に戻ろう。";
    else if(findingEdge) {
      back=false;
      feedback="上の段で白が横を向いている辺を探そう。どちらの色をタップしてもいいよ。";
    }
    else if(task.part) { back=false; feedback="正面の"+[null,"真ん中","上の中央","右上"] [task.part.length]+"を見てみよう。"; }
    else {
      hint=guide(task,cube,history.length);
      if(task.mode==="daisy" && seed===1 && hint?.token[0]==="U" && !previewing && params.get("view")!=="manual") {
        const lift=lastLift(cube);
        if(lift && !lift.open)
          return previewBlocked({source:"D"+lift.face,token:lift.face+"2"},hint);
      }
      if(task.sideways && hint?.blockedLift && !previewing && params.get("view")!=="manual" &&
         cube.piece(hint.blockedLift.source)===trackedEdge)
        return previewBlocked(hint.blockedLift,hint);
      if(task.mode==="daisy" && hint && params.get("view")!=="manual") {
        const lift=hint.blockedLift;
        hint=frontHint(cube,hint);
        back=false;
        if(seed>=3 && lift && !previewing)
          return previewBlocked(lift,hint);
      }
      if(conflictingHint()) face=null;
      if(task.mode==="daisy" && hint && params.get("view")!=="manual") return showDaisyHint();
    }
  }
  sync();
}
stage.onpointerdown=e=>{
  if(demo || locked() || !e.isPrimary) return;
  // Touch hit testing can snap to an adjacent focusable edge.
  const target=findingEdge ? document.elementFromPoint(e.clientX,e.clientY) : e.target;
  if(orbit) sync();
  drag={x:e.clientX,y:e.clientY,pointer:e.pointerId,position:target?.dataset.sticker?.split(":")[0]};
  stage.setPointerCapture(e.pointerId);
};
stage.onpointermove=e=>{
  if(drag?.pointer!==e.pointerId) return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(drag.camera || Math.hypot(dx,dy)>6) {
    drag.camera=dragView(view(),dx,dy);
    draw(drag.camera);
  }
};
stage.onpointercancel=stage.onpointerup=e=>{
  if(drag?.pointer!==e.pointerId) return;
  const {camera,position}=drag;
  drag=null;
  if(camera) return animate(250,t=>draw(orbitView(camera,view(),t)),()=>{});
  if(position && e.type==="pointerup") pickPart(position);
};
function activateSticker(event) {
  const id=event.target.dataset.sticker;
  if(!findingEdge || !id || locked()) return;
  event.preventDefault();
  if(event.repeat) return;
  pickPart(id.split(":")[0]);
  // sync() replaces the SVG. Keep the learner's place after a wrong guess.
  const next=findingEdge ? stage.querySelector('[data-sticker="'+id+'"]') : $("#faces button");
  next.focus({preventScroll:true});
}
stage.addEventListener("keydown",event=>{
  if(event.key==="Enter" || event.key===" ") activateSticker(event);
});
stage.addEventListener("click",event=>{
  if(event.detail===0) activateSticker(event);
});
function pickPart(position) {
  if(findingEdge) {
    if(isUnraisedWhiteEdge(cube,position)) {
      findingEdge=false;
      trackedEdge=cube.piece(position);
      feedback="見つけたね！ 白が横を向いているね。いったん中段に出してみよう。";
    } else if(position.length!==2) {
      feedback=position.length===3 ? "それは角だよ。白い辺をタップしよう。" : "それはセンターだよ。白い辺をタップしよう。";
    } else {
      feedback=cube.piece(position).includes("W") ? "そこはもう花びらだよ。残りの白い辺を探そう。" : "この辺に白はないよ。白い辺を探そう。";
    }
    sync();
  } else if(task.part && !done) {
    done=position.length===task.part.length;
    if(done) task.part=position;
    feedback="それは"+parts[position.length]+"だよ。もう一度探そう。";
    sync();
  }
}
function restoredEntry() {
  if(mode.value!=="cross" || !params.has("path")) return null;
  const cube=replayDaisy(Number(params.get("from")),params.get("path"));
  if(!cube) return null;
  const angle=(params.get("camera") ?? "").split(",").map(Number);
  const camera=angle.length===3 && angle.every(v=>Math.abs(v)>=0.5 && Math.abs(v)<=4) ? angle : undefined;
  return {mode:"cross",cube,camera,back:params.get("back")==="1"};
}
start(restoredEntry());
