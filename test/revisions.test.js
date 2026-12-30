import test from "node:test";
import assert from "node:assert/strict";
import {cube171,script171} from "../src/reel/lessons/script171.js";
import {sequence} from "../src/engine/hands.js";
import {readPacket,revision,stage,stickerChange,version} from "../script/revisions.js";
import {withBrowser,until} from "./harness/browser.js";

test("revisions preserve silence, physical stickers and the exact board between four-move sets",()=>{
  const start=cube171.apply(script171.slice(0,script171.findIndex(r=>r.number===42)).flatMap(row=>row.tokens)),row=script171.find(r=>r.number===42);
  const scene={...row,start,id:"c42",moves:sequence(start,row.tokens)};
  const scenes=new Map([[scene.id,scene]]);
  assert.equal(revision(scene,scene,[],""),null);
  const board=start.apply(row.tokens.slice(0,4));
  const h=stickerChange(scene,4,"UFR","F","focus",[33,27]);
  assert.equal(h.board,board.key);
  assert.equal(h.piece,board.piece("UFR"));
  assert.equal(h.before,stage(scene,4).tone("UFR","F"));
  const edit=revision(scene,{...scene,voice:""},[h],"白が下を向くまで");
  assert.deepEqual(edit.fields.voice,{before:scene.voice,after:""});
  const read=()=>readPacket(JSON.stringify({format:version,changes:[edit]}),scenes);
  assert.deepEqual(read().get("c42"),edit);
  h.board=start.key;
  assert.throws(read,/Original changed/);
  h.board=board.key;
  edit.fields.voice.before="別の文";
  assert.throws(read,/Original changed/);
});

test("mobile script edits survive reload and JSON import, with reversible sticker taps",async()=>{
  await withBrowser(async({cdp,navigate,evaluate,tap})=>{
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:375,height:774,deviceScaleFactor:1,mobile:true});
    await navigate("script/#c42","#c90");
    await tap("#c42 .edit");
    await evaluate(`for(const [key,v] of [["voice","<短く>"],["note","意図"]]){
      const el=document.getElementById(key);el.value=v;el.dispatchEvent(new Event("input"))
    }`);
    await tap("#lightTab");
    await tap("[data-tone=dim]");
    await tap("#board");
    const saved=()=>evaluate(`localStorage.getItem("${version}")`);
    const raw=await saved(),edit=JSON.parse(raw).changes[0];
    assert.equal(edit.note,"意図");
    assert.equal(edit.fields.voice.after,"<短く>");
    assert.equal(edit.highlights[0].after,"dim");
    await tap("#board");
    assert.equal(JSON.parse(await saved()).changes[0].highlights.length,0);
    await evaluate('document.querySelector("#undo").click()');
    assert.equal(await saved(),raw);
    await navigate("script/?reload#c42","#c90");
    assert.equal(await evaluate('document.querySelector("#c42 p").textContent'),"<短く>");
    await evaluate("localStorage.clear()");
    await navigate("script/?restore#c42","#c90");
    await tap("#review");
    await evaluate(`{
      const file=document.querySelector("#file"),dt=new DataTransfer();
      dt.items.add(new File([${JSON.stringify(raw)}],"edit.json"));
      file.files=dt.files;file.dispatchEvent(new Event("change"));
    }`);
    await until(async()=>await saved()===raw,"read revision");
    await tap("#diff button:last-of-type");
    assert.equal(await evaluate('document.querySelector("#editor").open && !document.querySelector("#lights").hidden'),true);
  });
});

test("centers follow the current goal and older center edits preserve the script",()=>{
  const scene={...script171.find(r=>r.number===42),start:cube171,moves:[],id:"c42",focus:["BO"]};
  for(const step of [1,2,3,4,5,6,7]){
    const state=stage({...scene,step},0);
    for(const f of "UDFBRL"){
      const crossTone=cube171.center(f)==="Y"?"focus":"built";
      const connected=step>=5 && "UBR".includes(f);
      assert.equal(state.tone(f,f),step===4?crossTone:connected?"built":"dim");
    }
  }
  assert.equal(stage({...scene,focus:[cube171.center("F")]},0).tone("F","F"),"focus");
  const h=stickerChange(scene,0,"F","F","dim",[33,27]);
  h.before="built";
  const entry=revision(scene,{...scene,voice:"短く"},[h],"");
  const restored=readPacket(JSON.stringify({format:version,changes:[entry]}),new Map([[scene.id,scene]]));
  assert.deepEqual(restored.get(scene.id).highlights,[]);
  assert.equal(restored.get(scene.id).fields.voice.after,"短く");
});

test("reviewed flower and cross cues follow colors through turns and regrips",()=>{
  let start=cube171;
  const expected={
    11:["F"],12:["F"],13:["","F"],14:["R","L"],15:["F","B"],
    16:["R","FB"],17:["F","LR"],18:["","FLR"],19:["R","FBL"],20:["F","RBL"]
  };
  for(const row of script171.filter(r=>r.step<=2)){
    const scene={...row,start,moves:sequence(start,row.tokens)};
    const {tone}=stage(scene,0);
    if(row.step===1 && row.number>1){
      assert.equal(tone("U","U"),"focus");
      assert.equal(stage(scene,scene.moves.length).tone("U","U"),"focus");
    }
    if(row.step===2){
      const [bright,built=""]=expected[row.number];
      for(const f of "FRBLUD")
        assert.equal(tone(f,f),bright.includes(f)?"focus":built.includes(f)?"built":"dim",row.number+f);
      if([19,20].includes(row.number)){
        const p=row.number===19?"DR":"DF";
        assert.equal(tone(p,p[1]),"focus");
        assert.equal(tone(p,"D"),"dim");
      }
    }
    start=start.apply(row.tokens);
  }
});

test("a different grip moves the green cue and the completed arms with their centers",()=>{
  const start=cube171.apply(script171.filter(r=>r.number<19).flatMap(r=>r.tokens)).turn("y");
  const row=script171.find(r=>r.number===19);
  const {tone}=stage({...row,start,moves:sequence(start,row.tokens)},0);
  assert.equal(start.center("F"),"G");
  assert.equal(tone("F","F"),"focus");
  assert.equal(tone("DF","F"),"focus");
  assert.equal(tone("DF","D"),"dim");
  for(const face of "RBL")assert.equal(tone(face,face),"built");
});

test("pair instruction keeps the two side columns, hides incidental matches and delays the edge",()=>{
  let start=cube171;
  for(const row of script171){
    const scene={...row,start,moves:sequence(start,row.tokens)};
    if(row.number>=21 && row.number<=24){
      const {attention,assembled,tone}=stage(scene,0);
      assert.equal(assembled.size,0);
      assert.deepEqual(new Set(attention.bright),new Set([
        "F:F","R:R","DF:F","DR:R",...(row.number===21?[]:["ULF:U","ULF:L","ULF:F"])
      ]));
      for(const face of "UR")assert.equal(tone("UR",face),"dim");
      assert.equal(tone("DF","D"),"dim");
    }
    if(row.number===28){
      const {tone}=stage(scene,1);
      for(const face of "FL"){
        assert.equal(tone(face,face),"focus");
        assert.equal(tone("D"+face,face),"focus");
      }
    }
    if(row.number===33){
      assert.equal(stage(scene,0).tone("FR","F"),"built");
      break;
    }
    start=start.apply(row.tokens);
  }
});

test("the corner stays visible during alignment and both bordering whites follow each pair",()=>{
  let start=cube171;
  for(const row of script171){
    const scene={...row,start,moves:sequence(start,row.tokens)};
    if(row.number===28){
      for(const at of [0,1]){
        const {cube,tone}=stage(scene,at);
        const corner=cube.locate("GOW");
        for(const face of corner)assert.equal(tone(corner,face),"focus");
        for(const face of "FRBL")assert.equal(tone("D"+face,"D"),"dim");
      }
    }
    if([29,30,31,32,38,39,40,44,45,46].includes(row.number)){
      const colors=row.number<=32?"GO":row.number<=40?"BO":"BR";
      for(let at=0;at<=scene.moves.length;at++){
        const {cube,tone}=stage(scene,at);
        for(const color of "GOBR"){
          const p=cube.locate(color+"W");
          const white=[...p].find(f=>cube.sticker(p,f)==="W");
          assert.equal(tone(p,white),colors.includes(color)?"focus":"dim",row.number+" at "+at);
        }
      }
    }
    start=start.apply(row.tokens);
  }
});

test("aligned columns retain their center tone throughout the last four steps",()=>{
  let start=cube171;
  for(const row of script171){
    const moves=sequence(start,row.tokens);
    if(row.step>=4){
      for(let i=0;i<=moves.length;i++){
        const {cube,tone,move}=stage({...row,start,moves},i);
        const reference=move?.hand?moves[i-move.hand.beat].before:cube;
        for(const side of "FRBL")for(const layer of "UD"){
          if(reference.isSolved(layer+side)){
            assert.notEqual(tone(side,side),"dim",row.number+" "+side);
            const pos=cube.locate(reference.piece(layer+side));
            const face=[...pos].find(f=>cube.sticker(pos,f)===reference.center(side));
            assert.notEqual(tone(pos,face),"dim",row.number+" "+pos);
          }
        }
      }
    }
    start=start.apply(row.tokens);
  }
});
