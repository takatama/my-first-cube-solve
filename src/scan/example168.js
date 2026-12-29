import {actions168,cube168} from "../reel/lessons/steps168.js";
import {compile} from "./plan.js";

export function example168(){
  const actions=actions168.map(({step,focus,tokens,caption:[title,hint]})=>({
    chapter:step-1,pieces:focus,tokens,
    reason:hint?title+(/[？！]$/.test(title)?"　":"。")+hint:title
  }));
  return {cube:cube168,moves:compile(cube168,actions)};
}
