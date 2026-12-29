// npm run export:reel -- /path/to/reel.mp4
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {withBrowser} from "../test/harness/browser.js";
import {loadFilm} from "../src/reel/film.js";
import {endingTiming} from "../src/reel/timing.js";
import {rate} from "../src/reel/music.js";
import {filmAudio} from "./film-audio.mjs";

const spokenFlag=process.argv.find(arg=>arg.startsWith("--spoken-ending"));
const trial=process.argv.find(a=>a.startsWith("--film="))?.slice(7)??spokenFlag?.split("=")[1]??(spokenFlag?"E":process.argv.includes("--classic")?"classic":undefined);
if(trial && !["classic","168","171"].includes(trial) && !endingTiming(trial))throw Error("Unknown film "+trial);
const film=await loadFilm(trial);
const {duration}=film;
const fps=30;
const clip=process.argv.find(a=>a.startsWith("--clip="))?.slice(7);
const [start,end]=clip?clip.split(",").map(Number):[0,duration];
if(!(0<=start && start<end && end<=duration))throw Error("Expected --clip=start,end within the film");
const first=Math.round(start*fps),last=Math.round(end*fps);
if(first===last)throw Error("Empty clip");
const dir=await mkdtemp(join(tmpdir(),"miris-film-"));
const track=join(dir,"music.f32");
try{
  const pcm=filmAudio(film).subarray(first*rate/fps,last*rate/fps);
  await writeFile(track,Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength));
  await withBrowser(async({navigate,evaluate})=>{
    await navigate("ja/?trial=classic","canvas");
    await evaluate(`(async()=>{
      const {loadFilm}=await import("/src/reel/film.js");
      const {drawLessonFrame}=await import("/src/reel/render.js");
      const film=await loadFilm(${JSON.stringify(trial)});
      const canvas=document.querySelector("canvas");
      window.exportFrame=t=>{
        drawLessonFrame(canvas,film.frame(t));
        return canvas.toDataURL().split(",")[1];
      };
    })()`);
    const ff=spawn("ffmpeg",["-loglevel","error","-f","image2pipe","-framerate",String(fps),"-i","-",
      "-f","f32le","-ar",String(rate),"-ac","1","-i",track,"-c:v","libx264","-threads","4","-crf","16",
      "-preset","fast","-pix_fmt","yuv420p","-c:a","aac","-b:a","160k","-movflags","+faststart",
      "-n",process.argv.slice(2).find(arg=>!arg.startsWith("--"))??join(tmpdir(),"miris.mp4")],{stdio:["pipe","inherit","inherit"]});
    const done=once(ff,"close");
    try{
      for(let i=first;i<last;i++){
        const data=await evaluate(`window.exportFrame(${i/fps})`);
        await new Promise((resolve,reject)=>ff.stdin.write(Buffer.from(data,"base64"),err=>err?reject(err):resolve()));
      }
    }finally{ff.stdin.end()}
    if((await done)[0]!==0)throw Error("FFmpeg export failed");
  });
}finally{await rm(dir,{recursive:true,force:true})}
