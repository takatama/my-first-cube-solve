// Independent face cycles. No imports from the app, solver or renderer.
import assert from "node:assert/strict";

const cycles = {U:"FLBR", D:"FRBL", F:"URDL", B:"ULDR", R:"FUBD", L:"FDBU"};
const sorted = s => [...s].sort().join("");
const positions = "U R F D L B UF UR UB UL DF DR DB DL FR RB BL LF UFR URB UBL ULF DFR DRB DBL DLF".split(" ");
const named = new Map(positions.map(p => [sorted(p),p]));

export function moved(position, token) {
  const layer = token[0];
  const axis = ({x:"R",y:"U",z:"F"})[layer];
  if (!axis && !(token.includes("w") ? !position.includes(layer === "D" ? "U" : "D") : position.includes(layer))) {
    return f => f;
  }
  const cycle = cycles[axis ?? layer];
  const n = token.endsWith("'") ? 3 : token.endsWith("2") ? 2 : 1;
  return face => cycle.includes(face) ? cycle[(cycle.indexOf(face)+n)%4] : face;
}

export function landing(source, token) {
  return named.get(sorted([...source].map(moved(source,token)).join("")));
}

export function turn(before, token) {
  const after = Object.fromEntries([..."URFDLB"].map(f => [f,{}]));
  for (const p of positions) {
    const rotate = moved(p,token);
    for (const f of p) after[rotate(f)][landing(p,token)] = before[f][p];
  }
  return after;
}

export function petals(board) {
  assert.equal(board.U.U,"Y");
  return ["UF","UR","UB","UL"].filter(p => board.U[p] === "W");
}
