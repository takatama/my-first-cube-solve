// Fixed demonstration. Each line starts a new step.
export const scramble="L D R' U L F R F2 L B2 L B2 R' B' L' B2 F2 D L U' L' F2 L' B2 F";
export const steps=[
  "x2 L' R F' B U' B",
  "F2 Dw' R2 B2 Dw' L2",
  "U' U R U' R' U y U' L' U L y' U R U' R' y U R U' R' U R U' R' y U' L' U L U' U R U' R' U R U' R' U R U' R' U2 U R U' R' y U' L' U L",
  "U R U' R' y U2 U' L' U L",
  "y' U R U' R' U U R U' R' U R U' R' U U R U' R' U'",
  "x2 y D U R U' R' U R U' R' U R U' R' U R U' R' U R U' R' D' U R U' R'",
  "D' U R U' R' U R U' R' U R U' R' U R U' R' D' U R U' R' U R U' R' D2",
].map(line=>line.split(" "));
export const solution=steps.flat();
