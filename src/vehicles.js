// Miniature vehicles face +z. Bake the paint, windows, chrome and wheels into
// one vertex-coloured body so the detail costs one draw call per moving vehicle.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as N from './names.js';
import { contact } from './contact.js';

const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 });
const dark = '#202535', rubber = '#24212b', cream = '#fff6d9', chrome = '#d2e2ec';
const glass = '#629bd3', tail = '#d52a2c';

export function makeVehicle(color, variant) {
  const bus = !!variant;
  const pieces = [];
  function part(shape, x, y, z, tint) {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    geo.translate(x, y, z);
    const rgb = new THREE.Color(tint);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(geo);
  }
  function box(x, y, z, w, h, l, tint, r = 0) {
    part(r ? new RoundedBoxGeometry(w, h, l, 1, r) : new THREE.BoxGeometry(w, h, l), x, y, z, tint);
  }
  function wheel(x, z) {
    const d = Math.sign(x);
    const r = bus ? 0.286 : 0.251;
    for (const [radius, width, offset, tint] of [[r, 0.16, 0, rubber], [r * 0.61, 0.03, 0.083, chrome], [r * 0.29, 0.025, 0.102, dark]]) {
      part(new THREE.CylinderGeometry(radius, radius, width, 18).rotateZ(Math.PI / 2), x + offset * d, r, z, tint);
    }
  }
  const length = bus ? 3.68 : 2.49;
  const end = length / 2;
  const axle = bus ? 1.16 : 0.789;
  box(0, 0.43, 0, 1.25, 0.55, length, color, 0.13);
  for (const d of [-1, 1]) {
    wheel(0.56 * d, -axle);
    wheel(0.56 * d, axle);
    box(0, 0.298, d * end, 1.1, 0.117, 0.093, chrome, 0.04);
    box(0, 0.327, d * (end + 0.052), 0.29, 0.126, 0.016, cream);
    box(0.415 * d, 0.526, -end, 0.235, 0.15, 0.053, tail, 0.033);
    part(new THREE.CylinderGeometry(0.102, 0.103, 0.063, 14).rotateX(Math.PI / 2), d * 0.414, 0.528, end, cream);
  }
  box(0, 0.502, end, 0.47, 0.136, 0.035, dark, 0.017);
  box(0, 0.51, end + 0.022, 0.39, 0.026, 0.015, chrome);
  if (bus) {
    box(0, 1.048, 0, 1.246, 0.99, length - 0.02, color, 0.115);
    box(0, 1.53, 0, 1.26, 0.13, length - 0.08, cream, 0.065);
    box(0, 1.61, -0.35, 0.74, 0.095, 1.26, chrome, 0.04);
    for (const d of [-1, 1]) {
      box(0, 1.05, d * (end - 0.012), 1.09, 0.617, 0.048, dark, 0.024);
      box(0, 1.06, d * end, 0.996, 0.52, 0.042, glass, 0.02);
      box(0, 1.419, d * end, 0.56, 0.12, 0.025, dark);
      box(0, 1.42, d * (end + 0.016), 0.321, 0.048, 0.01, '#ffcf53');
      box(d * 0.621, 0.624, 0, 0.026, 0.098, length - 0.27, variant === 'school' ? dark : cream);
      for (let i = 0; i < 6; i++) {
        const door = i === 5 && d === -1;
        const z = -1.385 + i * 0.554;
        box(d * 0.619, door ? 0.815 : 1.064, z, 0.03, door ? 1.11 : 0.628, 0.506, dark);
        box(d * 0.635, 1.066, z, 0.014, 0.51, 0.429, glass);
        if (door) box(d * 0.65, 0.811, z, 0.02, 1.1, 0.031, dark);
      }
    }
  } else {
    // Taper the cabin to the roof. Separate panes leave body-coloured A, B and C pillars.
    function cabin(x, y, z, w, h, l, tint) {
      const geo = new RoundedBoxGeometry(w, h, l, 2, 0.095).translate(x, y, z);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const t = (pos.getY(i) - 0.632) / 0.594;
        pos.setX(i, pos.getX(i) * (1 - t * 0.14));
        pos.setZ(i, pos.getZ(i) * (1 - t * 0.31) - 0.074 * t);
      }
      geo.computeVertexNormals();
      part(geo, 0, 0, 0, tint);
    }
    cabin(0, 0.92, -0.125, 1.158, 0.639, 1.72, color);
    cabin(0, 0.948, -0.128, 1.185, 0.441, 1.542, glass);
    cabin(0, 0.947, -0.125, 1.193, 0.465, 0.095, color);
    cabin(0, 0.94, -0.122, 1.011, 0.439, 1.75, glass);
    for (const d of [-1, 1]) {
      box(d * 0.62, 0.807, 0.502, 0.144, 0.114, 0.176, color, 0.044);
      box(d * 0.625, 0.614, 0.055, 0.035, 0.045, 0.174, chrome);
      box(d * 0.616, 0.26, 0, 0.038, 0.061, 0.998, chrome);
    }
  }
  const obj = new THREE.Group();
  obj.name = bus ? N.BUS : N.CAR;
  obj.userData = { color, variant };
  obj.add(new THREE.Mesh(mergeGeometries(pieces), paint));
  obj.add(contact(1.04, length * 0.76));
  return obj;
}
