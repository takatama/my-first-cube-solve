// npm run export:reel -- /path/to/reel.mp4
import {spawn,execFileSync} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {withBrowser} from "../test/harness/browser.js";
import {endingTiming} from "../src/reel/narration.js";
import {storyDuration} from "../src/reel/story.js";
import {storyMusic as music,rate,mixEnding} from "../src/reel/music.js";

const spokenFlag=process.argv.find(arg=>arg.startsWith("--spoken-ending"));
const trial=spokenFlag?.split("=")[1]??(spokenFlag?"E":null);
if(spokenFlag && !endingTiming(trial))throw new Error("Expected --spoken-ending[=E|F|G|H|I|J|K|L|M|N|O|P|Q|R|S|T|U|V]");
const spokenEnding=endingTiming(trial);
const duration=spokenEnding?.duration??storyDuration;
const fps=30;
const dir=await mkdtemp(join(tmpdir(),"miris-film-"));
const track=join(dir,"music.f32");
try{
  const pcm=music(spokenEnding);
  if(spokenEnding){
    const mix=(file,timing)=>{
      const decoded=execFileSync("ffmpeg",["-v","error","-i",file,"-ar",String(rate),"-f","f32le","-"],{maxBuffer:8*1024*1024});
      mixEnding(pcm,new Float32Array(decoded.buffer,decoded.byteOffset,decoded.length/4),timing);
    };
    if(spokenEnding.rule)mix("src/reel/rule-ja.wav",spokenEnding.rule);
    if(spokenEnding.align)mix("src/reel/align-ja.wav",spokenEnding.align);
    if(spokenEnding.finish)mix("src/reel/finish-ja.wav",spokenEnding.finish);
    mix("src/reel/ending-ja.wav",spokenEnding.ending??spokenEnding);
  }
  await writeFile(track,Buffer.from(pcm.buffer));
  await withBrowser(async({navigate,evaluate})=>{
    await navigate("ja/","canvas");
    const ff=spawn("ffmpeg",["-loglevel","error","-f","image2pipe","-framerate",String(fps),"-i","-",
      "-f","f32le","-ar",String(rate),"-ac","1","-i",track,"-c:v","libx264","-threads","4","-crf","16",
      "-preset","fast","-pix_fmt","yuv420p","-c:a","aac","-b:a","160k","-movflags","+faststart",
      "-n",process.argv.slice(2).find(arg=>!arg.startsWith("--spoken-ending"))??join(tmpdir(),"miris.mp4")],{stdio:["pipe","inherit","inherit"]});
    const done=once(ff,"close");
    try{
      for(let i=0;i<duration*fps;i++){
        const data=await evaluate(`(async()=>{
          const {drawStory:draw}=await import("/src/reel/render.js");
          const canvas=document.querySelector("canvas");
          draw(canvas,${i/fps},${JSON.stringify(trial)});
          return canvas.toDataURL().split(",")[1];
        })()`);
        await new Promise((resolve,reject)=>ff.stdin.write(Buffer.from(data,"base64"),err=>err?reject(err):resolve()));
      }
    }finally{ff.stdin.end()}
    if((await done)[0]!==0)throw Error("FFmpeg export failed");
  });
}finally{await rm(dir,{recursive:true,force:true})}
