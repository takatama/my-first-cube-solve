import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {rate} from "../src/reel/music.js";

export function filmAudio(film){
  const voices=film.recordings.map(url=>{
    const decoded=execFileSync("ffmpeg",["-v","error","-i",fileURLToPath(url),
      "-ac","1","-ar",String(rate),"-f","f32le","-"],{maxBuffer:Math.ceil((film.duration+60)*rate*4)});
    return new Float32Array(decoded.buffer,decoded.byteOffset,decoded.length/4);
  });
  return film.mix(voices);
}
