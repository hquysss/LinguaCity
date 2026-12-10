// Painted miniature figures face +z. Each rigid section is a single vertex-coloured mesh.
import * as THREE from 'three';
import { PLAYER, PERSON } from './names.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const outfits = [
  { skin: '#e7b48d', hair: '#47332e', top: '#be5549', pants: '#394c63', accent: '#ffc764', style: 'scarf' },
  { skin: '#a76e51', hair: '#342e30', top: '#507caf', pants: '#494354', accent: '#e7af57', style: 'beanie' },
  { skin: '#d59b72', hair: '#523b35', top: '#e1a149', pants: '#445569', accent: '#437d82', style: 'ponytail' },
  { skin: '#f0c4a1', hair: '#684336', top: '#498c80', pants: '#514a50', accent: '#da8351', style: 'scarf' },
];
const student = { skin: '#dfad86', hair: '#42332f', top: '#427a9a', pants: '#36435b', accent: '#bc633f', style: 'backpack' };

function tint(geometry, hex) {
  const color = new THREE.Color(hex);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function oval(x, y, z, rx, ry, rz, color, tilt = 0) {
  const geometry = new THREE.SphereGeometry(1, 16, 12);
  return tint(geometry.scale(rx, ry, rz).rotateZ(tilt).translate(x, y, z), color);
}

// Radius/height pairs form the continuous outline of the jacket and its collar.
function turned(profile, depth, color) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20);
  return tint(geometry.scale(1, 1, depth), color);
}

function section(parts, shadows) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), paint);
  mesh.castShadow = shadows;
  return mesh;
}

export function makeFigure({ player = false, index = 0, shadows = false } = {}) {
  const { skin, hair, top, pants, accent, style } = player ? student : outfits[index % outfits.length];
  const cream = '#fff1d6', shoes = '#57423d';
  const body = [
    oval(0, 0.47, 0, 0.155, 0.10, 0.103, pants),
    turned([[0, 0.48], [0.146, 0.48], [0.167, 0.51], [0.151, 0.68], [0.177, 0.78], [0.147, 0.82], [0.072, 0.85]], 0.74, top),
    oval(0, 0.853, 0, 0.071, 0.09, 0.065, skin),
    oval(0, 1.017, 0.012, 0.159, 0.185, 0.146, skin),
    oval(0, 1.005, 0.156, 0.032, 0.034, 0.032, skin),
    oval(0, 1.057, -0.066, 0.146, 0.142, 0.103, hair),
    oval(0, 1.109, -0.018, 0.163, 0.112, 0.146, hair),
    oval(-0.057, 1.126, 0.087, 0.106, 0.044, 0.072, hair, 0.22),
    turned([[0.095, 0.826], [0.086, 0.846], [0.075, 0.856]], 0.83, cream),
  ];
  const smile = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.034, 0.963, 0.147), new THREE.Vector3(0, 0.939, 0.154), new THREE.Vector3(0.034, 0.963, 0.147));
  body.push(tint(new THREE.TubeGeometry(smile, 8, 0.005, 5, false), '#985946'));
  for (const side of [-1, 1]) {
    body.push(oval(side * 0.153, 1.012, 0.004, 0.029, 0.042, 0.029, skin),
      oval(side * 0.065, 1.074, 0.137, 0.024, 0.007, 0.008, hair, side * -0.12),
      oval(side * 0.064, 1.04, 0.145, 0.014, 0.019, 0.012, '#352e30'));
  }
  if (style === 'beanie') {
    body.push(oval(0, 1.152, -0.008, 0.171, 0.111, 0.15, accent),
      oval(0, 1.114, 0.001, 0.18, 0.042, 0.156, accent),
      oval(0, 1.268, -0.008, 0.042, 0.037, 0.042, cream));
  } else if (style === 'ponytail') {
    body.push(oval(0, 1.097, -0.146, 0.052, 0.047, 0.046, accent),
      oval(0, 1.032, -0.178, 0.068, 0.098, 0.049, hair));
  } else if (style === 'scarf') {
    body.push(oval(0, 0.84, 0.008, 0.105, 0.038, 0.087, accent),
      oval(0, 0, 0, 0.032, 0.089, 0.024, accent, 0.25).rotateX(-0.34).translate(0.055, 0.768, 0.123));
  } else if (style === 'backpack') {
    body.push(oval(0, 0.67, -0.128, 0.146, 0.155, 0.085, accent),
      oval(0, 0.632, -0.191, 0.10, 0.065, 0.03, '#d58250'));
    for (const side of [-1, 1]) body.push(oval(side * 0.107, 0.727, 0.079, 0.021, 0.104, 0.021, accent, -side * 0.1));
  }

  const root = new THREE.Group();
  const torso = section(body, shadows);
  root.add(torso);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const arm = section([
      oval(side * 0.015, -0.08, 0, 0.062, 0.108, 0.061, top, side * 0.12),
      oval(side * 0.029, -0.196, 0.008, 0.043, 0.086, 0.043, skin),
      oval(side * 0.028, -0.265, 0.02, 0.046, 0.052, 0.043, skin),
    ], shadows);
    arm.position.set(side * 0.156, 0.78, 0);
    const leg = section([
      oval(0, -0.181, 0, 0.078, 0.222, 0.081, pants),
      oval(0, -0.387, 0.039, 0.073, 0.066, 0.112, shoes),
      oval(0, -0.428, 0.045, 0.075, 0.028, 0.114, cream),
    ], shadows);
    leg.position.set(side * 0.083, 0.456, 0);
    torso.add(arm, leg);
    arms.push(arm);
    legs.push(leg);
  }
  root.name = player ? PLAYER : PERSON;
  root.scale.setScalar(player ? 1.43 : 1.0 + (index % 3) * 0.045);

  function pose(phase, amount = 1) {
    const swing = Math.sin(phase) * amount;
    legs[0].rotation.x = swing * 0.48;
    legs[1].rotation.x = -swing * 0.48;
    arms[0].rotation.x = -swing * 0.43;
    arms[1].rotation.x = swing * 0.43;
    torso.position.y = -0.03 * swing * swing;
  }
  return { root, pose };
}
