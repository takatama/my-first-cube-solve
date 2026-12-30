// Golden master from main d4a1652, captured before moving the drawing and timing code.
// Run in the same Node/FFmpeg environment when comparing two revisions.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {filmAudio} from "./film-audio.mjs";
import {loadFilm} from "../src/reel/film.js";
import {drawLessonFrame} from "../src/reel/render.js";

const cut=await loadFilm();
assert.equal(cut.duration,301);
const calls=createHash("sha256");
let records=[];
const ctx=new Proxy({},{
  get(target,name){
    if(name in target)return target[name];
    return (...args)=>{records.push([name,...args]);return ctx};
  },
  set(target,name,value){
    records.push(["set",name,value]);
    target[name]=value;
    return true;
  }
});
const canvas={width:1080,height:1920,getContext:()=>ctx};
for(let i=0;i<cut.duration*4;i++){
  records=[];
  drawLessonFrame(canvas,cut.frame(i/4));
  calls.update(JSON.stringify(records));
}
assert.equal(calls.digest("hex"),"e9a8bc077bfe64eca5dbe82d60a371adaef16638a5ca63755289c7072d23efed","Midnight canvas commands");
console.log("Midnight: 1,204 sampled frames match");
const pcm=filmAudio(cut);
assert.equal(createHash("sha256").update(pcm).digest("hex"),"a5ce65d2f80e68709d13914cf8e5033c725b0b18e6d82d1aa49af9dc6007fc63","Midnight mixed PCM");
console.log("Midnight: all 301 seconds of mixed PCM match");
