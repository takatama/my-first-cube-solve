import {observation} from "../../src/trainer/fixtures.js";

export const duration=14;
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
  const shot=shots.find(s=>t<s.end);
  const i=keys.findLastIndex(k=>k[0]<=t);
  const a=keys[i],b=keys[i+1]??a;
  const camera=a.slice(1).map((v,j)=>v+(b[j+1]-v)*ease((t-a[0])/(b[0]-a[0]||1)));
  return {cube:shot?.cube??cube,token:shot?.token,
    fraction:shot?ease((t-shot.start)/(shot.end-shot.start)):0,
    camera,count:goals.filter(at=>at<=t).length};
}
