import {Cube, EDGES, CORNERS, stickerGeometry, faceNormals} from "../engine/cube.js";

export const names={G:"緑",R:"赤",B:"青",O:"オレンジ",W:"白",Y:"黄色"};
export const colors=Object.keys(names);
const solved=new Cube();
const faceOrder="FRBLUD";
export const tops="WWWWBG";
const dot=(p,q)=>p.reduce((s,v,i)=>s+v*q[i],0);
// Look directly at each center, with the specified neighbor above it.
const layout=stickerGeometry.map(({point,face})=>{
  const side=faceOrder.indexOf(face);
  const up=faceNormals["UUUUBF"[side]],right=faceNormals["RBLFRR"[side]];
  return [side,4+dot(point,right)-3*dot(point,up)];
});
export function grids(cube){
  const result=colors.map(()=>[]);
  layout.forEach(([s,i],j)=>result[s][i]=cube.key[j]);
  return result;
}

function inspect(cube,positions){
  const size=positions[0].length, label=size===2?"辺":"角";
  // Give all eight corners the same handedness before counting twists.
  const order=p=>size===3 && p[0]==="D"?p[0]+p[2]+p[1]:p;
  const read=(board,p)=>[...order(p)].map(f=>board.sticker(p,f)).join("");
  const pieces=positions.map(p=>read(solved,p));
  let orientation=0,parity=0;
  const seen=[];
  for(const p of positions){
    const actual=read(cube,p);
    const j=pieces.findIndex(home=>(home+home).includes(actual));
    const description=[...actual].map(c=>names[c]).join("・");
    if(j<0 || seen.includes(j))throw Error(description+" の"+label+"が"+(j<0?"作れません":"重複しています")+"。色と面の向きを確認してください。");
    orientation+=(pieces[j]+pieces[j]).indexOf(actual);
    parity^=seen.filter(k=>k>j).length%2;
    seen.push(j);
  }
  if(orientation%size)throw Error(label+"の向きが不正です。撮影時の上の色を確認してください。");
  return parity;
}
export function readBoard(faces){
  const key=layout.map(([s,i])=>faces[s]?.[i]).join("");
  if(key.length!==54)throw Error("６面のマスをすべて埋めてください。");
  const counts=colors.map(c=>[c,[...key].filter(v=>v===c).length]);
  const wrong=counts.filter(([,n])=>n!==9);
  if(wrong.length)throw Error("各色９枚です。"+wrong.map(([c,n])=>names[c]+n+"枚").join("、")+" を確認してください。");
  const cube=Cube.fromStickers(key);
  if(cube.key.slice(0,6)!==solved.key.slice(0,6))throw Error("中央の色が違います。");
  if(inspect(cube,EDGES)!==inspect(cube,CORNERS))throw Error("部品の位置が不正です。面の向きと色を確認してください。");
  return cube;
}
