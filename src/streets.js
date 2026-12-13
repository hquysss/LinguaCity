// The asphalt is one sheet. The raised city blocks cut out a continuous roundabout,
// two side streets, two approaches either side of the median and a front street.
import * as THREE from 'three';
import { MAP, RING } from './places.js';
import { matte } from './materials.js';

export const PAVEMENT = 0.18;
export const ROAD = 0.05;
const half = MAP.width / 2;
const outer = RING.r1;
const side = 2.05, junction = -4.9;
const front = 12.65;
const verge = 16.45;

// Trace the inside edges first. Use these same arcs for the kerbstones and for walking.
function rear() {
  const s = new THREE.Shape();
  s.moveTo(-half, junction - side);
  s.lineTo(-11, junction - side);
  s.quadraticCurveTo(-outer, junction - side, -outer, -8.1);
  s.bezierCurveTo(-outer, -9.1, -6.7, -outer, -3.6, -outer);
  s.lineTo(3.6, -outer);
  s.bezierCurveTo(6.7, -outer, outer, -9.1, outer, -8.1);
  s.quadraticCurveTo(outer, junction - side, 11, junction - side);
  s.lineTo(half, junction - side);
  return s;
}
function shop(d) {
  const s = new THREE.Shape();
  s.moveTo(half * d, junction + side);
  s.lineTo(11 * d, junction + side);
  s.bezierCurveTo(9.15 * d, junction + side, 10.14 * d, 4.12, 7.3 * d, 7.25);
  s.quadraticCurveTo(6.55 * d, 8.17, 6.55 * d, 9.35);
  s.lineTo(6.55 * d, 11.2);
  s.quadraticCurveTo(6.55 * d, front, 8.1 * d, front);
  s.lineTo(half * d, front);
  return s;
}
function median() {
  const s = new THREE.Shape();
  s.moveTo(0, outer);
  s.bezierCurveTo(2.1, outer, 2.45, 9.73, 2.45, 11.1);
  s.quadraticCurveTo(2.45, front, 1.2, front);
  s.lineTo(-1.2, front);
  s.quadraticCurveTo(-2.45, front, -2.45, 11.1);
  s.bezierCurveTo(-2.45, 9.73, -2.1, outer, 0, outer);
  return s;
}
const blocks = [rear(), shop(-1), shop(1), median()];
const outlines = blocks.map(block => block.getSpacedPoints(Math.round(block.getLength() / 1.02)));
blocks[0].lineTo(half, -MAP.depth / 2);
blocks[0].lineTo(-half, -MAP.depth / 2);
const polygons = blocks.map(s => s.getPoints(14));

export function groundHeight(x, z) {
  if (z >= verge) return PAVEMENT;
  for (const points of polygons) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a.y > z) !== (b.y > z) && x < (b.x - a.x) * (z - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    if (inside) return PAVEMENT;
  }
  return ROAD;
}

export function buildStreets(root, instanced, box) {
  const asphalt = matte('#514d56', { vary: 0.16, bump: 0.48, scale: 10 });
  const stone = matte('#e2cfac', { pattern: 'pavers', vary: 0.07, bump: 0.35 });
  const grass = matte('#9fbe50', { vary: 0.14, bump: 0.85, scale: 2 });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(MAP.width, ROAD, MAP.depth), asphalt);
  sheet.position.y = ROAD / 2;
  sheet.name = 'roundabout';
  sheet.renderOrder = 2;
  root.add(sheet);
  for (const block of blocks) {
    const geometry = new THREE.ExtrudeGeometry(block, { depth: PAVEMENT, bevelEnabled: false, curveSegments: 14 });
    geometry.rotateX(Math.PI / 2).translate(0, PAVEMENT, 0);
    const plot = new THREE.Mesh(geometry, block === blocks[3] ? grass : stone);
    plot.name = 'sidewalks';
    plot.renderOrder = 1;
    root.add(plot);
  }
  const lip = MAP.depth / 2 - verge;
  const border = new THREE.Mesh(new THREE.BoxGeometry(MAP.width, PAVEMENT, lip), grass);
  border.position.set(0, PAVEMENT / 2, verge + lip / 2);
  root.add(border);

  const edges = [], marks = [];
  const frontEdge = Array.from({ length: MAP.width + 1 }, (_, i) => new THREE.Vector2(i - half, verge));
  for (const chain of [...outlines, frontEdge]) {
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1], b = chain[i];
      edges.push([(a.x + b.x) / 2, 0.131, (a.y + b.y) / 2, a.distanceTo(b) - 0.018, 0.168, 0.25,
        Math.atan2(a.y - b.y, b.x - a.x), i % 4 === 0 ? '#bdad97' : '#fff3d9']);
    }
  }
  root.add(instanced(box, matte('#ffffff'), edges, 'curbs'));
  const paint = (x, z, w, l, yaw = 0) => marks.push([x, ROAD + 0.006, z, w, 0.012, l, yaw]);
  const radius = (RING.r0 + outer) / 2;
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    paint(Math.cos(a) * radius, Math.sin(a) * radius, 0.135, 0.81, -a);
  }
  for (const d of [-1, 1]) {
    // Leave the dashed line clear of the zebra crossings and the junctions.
    for (let i = 0; i < 7; i++) {
      const step = (i - 3) * 0.51;
      paint(10.95 * d, junction + step, 1.58, 0.275);
      paint((4.5 + step) * d, 10.1, 0.275, 1.52);
    }
    for (let x = 12.85; x < half; x += 1.95) paint(x * d, junction, 1, 0.135);
    for (let x = 7.25; x < half; x += 1.9) if (Math.abs(x - 9.1) > 1.3) paint(x * d, 14.55, 1, 0.135);
    paint(4.5 * d, 11.85, 0.135, 0.85);
    for (let i = 0; i < 6; i++) paint(9.1 * d, 13.18 + i * 0.545, 1.32, 0.27);
  }
  for (let i = -1; i <= 1; i++) paint(i * 1.9, 14.55, 1, 0.135);
  root.add(instanced(box, matte('#fff9e8', { vary: 0.06 }), marks, 'markings'));
}
