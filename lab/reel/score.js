import {Cube,IS,MIRIS} from "../../src/engine/cube.js";
import {observation} from "../../src/trainer/fixtures.js";

export const duration=26.5;
const movie=observation(4);
const landings=[1.5,2.5,3,3.5,4,4.5,5,8,8.5,9,10,10.5,11];
export const goals=movie.stages.slice(0,2).map(stage=>landings[stage.end-1]);
let cube=movie.cube;
export const shots=movie.moves.slice(0,movie.stages[1].end).map((token,i)=>{
  const end=landings[i],start=end-(i===0?.72:token.endsWith("2")?.43:.34);
  const shot={token,start,end,cube};
  cube=cube.turn(token);
  return shot;
});
export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
// time, azimuth, elevation, pixels per cubie in the 540x960 design grid
const keys=[[0,-42,14,68],[1.5,31,28,82],[3,43,36,80],[4.6,134,39,78],
  [5.45,136,55,86],[6.1,136,55,86],[7.4,31,26,79],[8,30,19,80],
  [9,58,10,80],[10,150,-19,79],[11,227,-33,80],[12,226,-56,86],[14,209,-49,88]];
export function scene(t){
  if(t>=14)return handsScene(t);
  const shot=shots.find(s=>t<s.end);
  const i=keys.findLastIndex(k=>k[0]<=t);
  const a=keys[i],b=keys[i+1]??a;
  const camera=a.slice(1).map((v,j)=>v+(b[j+1]-v)*ease((t-a[0])/(b[0]-a[0]||1)));
  return {cube:shot?.cube??cube,token:shot?.token,
    fraction:shot?ease((t-shot.start)/(shot.end-shot.start)):0,
    camera,count:goals.filter(at=>at<=t).length};
}

// The two demonstrations each start from their own yellow-up cube.
// Step 3 resumes the observation including every setup move and regrip.
const start3=movie.stages[2].start;
const continuation=movie.moves.slice(start3,start3+11);
const sections=[
  {at:14,base:new Cube().turn("x2"),moves:IS,groups:[0]},
  {at:17,base:new Cube().turn("x2"),moves:MIRIS,groups:[0]},
  {at:20,base:cube,moves:continuation,groups:[1,7]}
];
export const beats=sections.flatMap(({at,base,moves,groups})=>
  moves.map((token,i)=>{
    const group=groups.find(g=>i>=g && i<g+4);
    const hand=group===undefined?null:{left:moves[group]==="U'",beat:i-group};
    const before=base.apply(moves.slice(0,i));
    return {at:at+i*.5,end:at+(i+1)*.5,token,hand,before,after:before.turn(token)};
  }));

function handsScene(t){
  const demo=t<20;
  const section=sections.findLast(s=>s.at<=t);
  const shot=beats.findLast(b=>b.at<=t);
  const active=t<shot.end;
  const fraction=ease((t-shot.at-.25)/.25);
  const yaw=demo?(shot.hand.left?-36:36):36-72*ease((t-22.5));
  return {cube:active?shot.before:shot.after,token:active?shot.token:null,
    fraction:active?fraction:0,count:2,camera:[yaw,30,79],demo,
    hand:(active||demo)?shot.hand:null,left:section.at===17,
    cue:demo && active ? ease((t-shot.at)/.08)*(1-ease(fraction/.85)) : 0};
}
