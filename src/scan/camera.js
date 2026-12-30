import {sample} from "./color.js";

export function camera(onRead,report){
  const $=id=>document.getElementById(id);
  const video=$("video"),canvas=$("photo"),ctx=canvas.getContext("2d",{willReadFrequently:true});
  let source,raf,drag,x,y,request=0;
  function close(){
    request++;
    cancelAnimationFrame(raf);
    video.srcObject?.getTracks().forEach(t=>t.stop());
    video.srcObject=null;
    source?.close?.();
    source=drag=null;
    for(const id of ["guide","photo","capture"])$(id).hidden=true;
    for(const id of ["grid","input","rotate","faces"])$(id).hidden=false;
    $("square").classList.remove("live");
    $("demo").disabled=$("reset").disabled=false;
  }
  function paint(){
    const w=source.videoWidth||source.width,h=source.videoHeight||source.height;
    if(w&&h){
      const scale=540/Math.min(w,h)*Number($("zoom").value);
      ctx.fillStyle="#101829";
      ctx.fillRect(0,0,540,540);
      ctx.drawImage(source,270+x-w*scale/2,270+y-h*scale/2,w*scale,h*scale);
    }
    if(source===video)raf=requestAnimationFrame(paint);
  }
  function open(image){
    report("");
    source=image;x=y=0;
    $("zoom").value=1;
    for(const id of ["guide","photo","capture"])$(id).hidden=false;
    for(const id of ["grid","input","rotate","faces"])$(id).hidden=true;
    $("square").classList.add("live");
    $("demo").disabled=$("reset").disabled=true;
    paint();
  }
  const fail=()=>{close();report("カメラが使えません。許可を確認するか、写真を選んでください。")};
  $("camera").onclick=async()=>{
    const id=++request;
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
      if(id!==request){stream.getTracks().forEach(t=>t.stop());return}
      video.srcObject=stream;
      await video.play();
      if(id===request)open(video);
    }catch{if(id===request)fail()}
  };
  $("load").onclick=()=>$("file").click();
  $("file").onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    const id=++request;
    e.target.value="";
    try{
      const bitmap=await createImageBitmap(file);
      if(id===request)open(bitmap);else bitmap.close();
    }catch{report("画像を開けません。JPEG または PNG を選んでください。")}
  };
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,x,y];
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    const k=540/canvas.clientWidth;
    x=drag[2]+(e.clientX-drag[0])*k;
    y=drag[3]+(e.clientY-drag[1])*k;
    if(source!==video)paint();
  };
  canvas.onlostpointercapture=()=>drag=null;
  $("zoom").oninput=()=>{if(source!==video)paint()};
  $("guide").innerHTML="<i></i>".repeat(9);
  $("take").onclick=()=>{
    const pixels=sample(ctx);
    close();
    onRead(pixels);
  };
  $("cancel").onclick=close;
  window.addEventListener("pagehide",close);
  document.addEventListener("visibilitychange",()=>{if(document.hidden && video.srcObject)close()});
  return close;
}
