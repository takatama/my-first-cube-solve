// Compress steep keyframes before interpolation. Clamping the sampled angle
// instead would stop the camera abruptly and create a flat spot in a pan.
export function readableViews(keys){
  return keys.map(([time,yaw,pitch,...velocity])=>{
    const angle=Math.abs(pitch);
    const bounded=angle<=36?angle:36+12*Math.tanh((angle-36)/12);
    return [time,yaw,Math.sign(pitch)*bounded,...velocity];
  });
}
