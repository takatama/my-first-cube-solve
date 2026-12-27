import {moveGeometry,stickerGeometry} from "./cube.js";
export function rotatePoint([x, y, z], axis, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axis === 0) return [x, y * c + z * s, z * c - y * s];
  if (axis === 1) return [x * c - z * s, y, z * c + x * s];
  return [x * c + y * s, y * c - x * s, z];
}

export const lessonConeHeight = .74;
export function pieceTrace({sourceSticker:[position,face],moves}) {
  const sticker=stickerGeometry.find(s=>s.position===position && s.face===face);
  let normal=sticker.normal;
  let center=sticker.point.map((x,i)=>x+(.49+lessonConeHeight)*normal[i]);
  const points=[{center,normal}];
  for(const token of moves) {
    const {axis,turns}=moveGeometry(token);
    const steps=32*Math.abs(turns);
    for(let i=1;i<=steps;i++) {
      const angle=turns*Math.PI/2*i/steps;
      points.push({center:rotatePoint(center,axis,angle),normal:rotatePoint(normal,axis,angle)});
    }
    ({center,normal}=points.at(-1));
  }
  return points;
}
