// Slotted, painted chipboard trees. All the layers of a crown share one geometry,
// so we can instance the whole grove, including the leaf prints, in a single draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fibre } from './materials.js';

export const paper = fibre(102, 0.45);
const shape = points => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

function cut(outline, thickness, shade = 1, steps = 4) {
  const g = new THREE.ExtrudeGeometry(outline, { depth: thickness, curveSegments: steps, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  const { position, normal } = g.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    // A warm, exposed edge where the coloured sheet was cut.
    const edge = Math.abs(normal.getZ(i)) < 0.5;
    const value = typeof shade === 'function' ? shade(position.getY(i)) : shade;
    colors.push(value * (edge ? 0.86 : 1), value * (edge ? 0.65 : 1), value * (edge ? 0.55 : 1));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function leaf(x, y, z, angle, size, tone) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(-0.55, 0.46, 0, 1);
  s.quadraticCurveTo(0.55, 0.55, 0, 0);
  return cut(s, 0.012, tone, 3).scale(size, size, 1).rotateZ(angle).translate(x, y, z);
}

// The branches taper into the canopy and the foot flares out at the grass line.
const tree = shape([
  [-0.19, 0], [-0.13, 0.26], [-0.1, 1.22], [-0.43, 1.76], [-0.73, 1.99],
  [-0.44, 1.87], [-0.51, 2.24], [-0.32, 1.87], [-0.07, 1.61],
  [0.02, 2.61], [0.078, 2.15], [0.35, 2.47], [0.089, 2.01], [0.09, 1.44],
  [0.44, 1.74], [0.6, 2.16], [0.56, 1.79], [0.83, 1.92], [0.51, 1.62],
  [0.104, 1.18], [0.12, 0.31], [0.19, 0],
]);
export const trunk = mergeGeometries([
  cut(tree, 0.11).translate(0, 0, 0.152),
  cut(tree, 0.075, 0.82).translate(0, 0, -0.135),
  cut(shape([[-0.13, 0], [-0.09, 1.5], [0.09, 1.5], [0.13, 0]]), 0.21, 0.82),
  cut(shape([[-0.087, 0.16], [-0.053, 0.34], [-0.069, 1.09]]), 0.014, 1.8).translate(0, 0, 0.21),
]);

const oak = new THREE.Shape();
oak.moveTo(0, 0.94);
oak.bezierCurveTo(-0.25, 0.82, -0.62, 0.92, -0.65, 1.24);
oak.bezierCurveTo(-1.04, 1.17, -1.27, 1.73, -0.99, 1.98);
oak.bezierCurveTo(-1.31, 2.27, -1.01, 2.87, -0.65, 2.79);
oak.bezierCurveTo(-0.62, 3.14, -0.4, 3.2, -0.28, 3.17);
oak.bezierCurveTo(0.02, 3.79, 0.77, 3.38, 0.64, 2.89);
oak.bezierCurveTo(1.04, 2.99, 1.26, 2.44, 0.98, 2.18);
oak.bezierCurveTo(1.4, 1.89, 1.06, 1.26, 0.74, 1.35);
oak.bezierCurveTo(0.76, 1.04, 0.37, 0.77, 0, 0.94);

const leaves = [
  cut(oak, 0.2, y => 0.54 + y * 0.225, 7),
  // Angled layers behind the branches preserve the crown in side views.
  cut(oak, 0.145, y => 0.34 + y * 0.22).scale(0.49, 0.84, 1).rotateY(1.4).translate(0, 0.27, -0.565),
];
for (const d of [-1, 1]) {
  const wing = cut(oak, 0.11, y => 0.68 + y * 0.19);
  wing.scale(0.49, 0.45, 1).rotateY(d * 0.45).translate(d * 0.62, 0.68, -0.31);
  leaves.push(wing);
  for (const [x, y, a, size] of [[0.32, 2.71, 0.64, 0.215], [0.78, 2.38, 0.75, 0.18], [0.78, 1.55, 1, 0.14]]) {
    const z = 0.108;
    leaves.push(leaf(d * x, y, z, -d * a, size, 1.9), leaf(d * x, y + 0.04, z, d * 0.22, size * 0.75, 0.48));
  }
}
leaves.push(leaf(0.05, 3.05, 0.11, -0.62, 0.21, 1.55), leaf(-0.02, 3, 0.11, 0.94, 0.14, 1.42));
export const crown = mergeGeometries(leaves);

const hedge = new THREE.Shape();
hedge.moveTo(-0.58, 0);
hedge.bezierCurveTo(-0.73, 0.21, -0.6, 0.47, -0.41, 0.38);
hedge.bezierCurveTo(-0.43, 0.59, -0.23, 0.64, -0.16, 0.55);
hedge.bezierCurveTo(0.04, 0.82, 0.28, 0.64, 0.27, 0.43);
hedge.bezierCurveTo(0.43, 0.55, 0.59, 0.45, 0.57, 0.27);
hedge.bezierCurveTo(0.71, 0.26, 0.68, 0.07, 0.61, 0);
hedge.closePath();
export const shrub = mergeGeometries([
  cut(hedge, 0.14, y => 0.49 + 1.1 * y, 5),
  cut(hedge, 0.105, y => 0.68 + 1.26 * y, 4).scale(0.9, 0.67, 1).rotateX(0.25).translate(0.01, 0, 0.19),
  cut(hedge, 0.12, y => 0.58 + y, 4).scale(0.8, 0.88, 1).rotateY(1.04),
  leaf(-0.26, 0.16, 0.33, 0.57, 0.15, 1.98), leaf(-0.26, 0.17, 0.33, -0.32, 0.13, 1.65),
  leaf(0.21, 0.14, 0.32, -0.85, 0.135, 1.9),
]);
