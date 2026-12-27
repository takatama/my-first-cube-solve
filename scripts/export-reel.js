// npm run export:reel -- /path/to/reel.mp4
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {withBrowser} from "../test/harness/browser.js";
import {storyDuration as duration} from "../lab/reel/story.js";
import {storyMusic as music,rate} from "../lab/reel/music.js";

const fps=30;
const dir=await mkdtemp(join(tmpdir(),"miris-film-"));
const track=join(dir,"music.f32");
try{
  await writeFile(track,Buffer.from(music().buffer));
  await withBrowser(async({navigate,evaluate})=>{
    await navigate("lab/reel/","canvas");
    const ff=spawn("ffmpeg",["-loglevel","error","-f","image2pipe","-framerate",String(fps),"-i","-",
      "-f","f32le","-ar",String(rate),"-ac","1","-i",track,"-c:v","libx264","-threads","4","-crf","16",
      "-preset","fast","-pix_fmt","yuv420p","-c:a","aac","-b:a","160k","-movflags","+faststart",
      "-n",process.argv[2]??join(tmpdir(),"miris.mp4")],{stdio:["pipe","inherit","inherit"]});
    const done=once(ff,"close");
    try{
      for(let i=0;i<duration*fps;i++){
        const data=await evaluate(`(async()=>{
          const {drawStory:draw}=await import("/lab/reel/render.js");
          const canvas=document.querySelector("canvas");
          draw(canvas,${i/fps});
          return canvas.toDataURL().split(",")[1];
        })()`);
        await new Promise((resolve,reject)=>ff.stdin.write(Buffer.from(data,"base64"),err=>err?reject(err):resolve()));
      }
    }finally{ff.stdin.end()}
    if((await done)[0]!==0)throw Error("FFmpeg export failed");
  });
}finally{await rm(dir,{recursive:true,force:true})}
