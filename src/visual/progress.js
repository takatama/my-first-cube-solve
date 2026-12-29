import {stickerGeometry} from "../engine/cube.js";

// Identify a sticker by the colors of its piece and its own color. A location
// alone would leave a highlight floating behind when a layer moves.
const identity=(cube,p,f)=>cube.piece(p)+":"+cube.sticker(p,f);
export function progressStickers(board,step){
  const lit=new Set();
  for(const {position:p,face:f} of stickerGeometry){
    const color=board.sticker(p,f);
    const petal=step<=2 && p.length===2 && color==="W" && board.center(f)==="Y";
    const cross=step===2 && p.length===2 && board.piece(p).includes("W") && board.isSolved(p);
    const match=step>=3 && p!==f && color===board.center(f);
    if(petal || cross || match)lit.add(identity(board,p,f));
  }
  return lit;
}

// Judge only at a decision point, never on accidental matches mid-algorithm.
// The reference is taken from the score, so reverse seeks give the same result.
export function progressAt({cube,scene,i,move,done}){
  const reference=!done && move.hand ? scene.moves[i-move.hand.beat].before : cube;
  const lit=progressStickers(reference,scene.step);
  const keys=new Set();
  for(const {position:p,face:f} of stickerGeometry){
    if(lit.has(identity(cube,p,f)))keys.add(p+":"+f);
  }
  return keys;
}
