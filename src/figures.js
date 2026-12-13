// Painted miniature figures face +z. Each rigid section is a single vertex-coloured mesh.
import { contact } from './contact.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { PLAYER, PERSON } from './names.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const outfits = [
  { skin: '#e7b48d', hair: '#47332e', top: '#e74743', pants: '#394c63', accent: '#ffc764', style: 'scarf' },
  { skin: '#a76e51', hair: '#342e30', top: '#507caf', pants: '#494354', accent: '#ff9755', style: 'beanie' },
  { skin: '#d59b72', hair: '#523b35', top: '#e1a149', pants: '#445569', accent: '#437d82', style: 'ponytail' },
  { skin: '#f0c4a1', hair: '#684336', top: '#169b83', pants: '#514a50', accent: '#ed7849', style: 'bun' },
  { skin: '#f1b284', hair: '#7f4230', top: '#9c65cc', pants: '#423958', accent: '#ffafbd', style: 'beanie' },
];
const student = { skin: '#ffc398', hair: '#422839', top: '#1765c6', pants: '#36435b', accent: '#ffad23', style: 'backpack' };

function tint(geometry, hex) {
  const color = new THREE.Color(hex);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function oval(x, y, z, rx, ry, rz, color, tilt = 0) {
  const geometry = new THREE.SphereGeometry(1, 14, 10);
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

const milk = '#fff6e2';
const ink = '#302137';

function ribbon(x, y, z, w, h, d, color) {
  return tint(mergeVertices(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.35)).translate(x, y, z), color);
}
function cord(points, radius, color) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return tint(new THREE.TubeGeometry(path, 10, radius, 6), color);
}

function portrait({ skin, hair, accent, style, top }) {
  const head = [
    tint(new THREE.SphereGeometry(1, 24, 16).scale(0.235, 0.225, 0.214), skin),
    oval(0, -0.027, 0.212, 0.026, 0.02, 0.022, skin),
    cord([[-0.044, -0.068, 0.198], [0, -0.087, 0.2], [0.044, -0.068, 0.198]], 0.0065, '#883d34'),
    oval(0, 0.061, -0.065, 0.261, 0.24, 0.218, hair),
    oval(0, 0.135, 0.002, 0.256, 0.17, 0.239, hair),
    oval(-0.096, 0.164, 0.161, 0.154, 0.067, 0.078, hair, 0.44),
    oval(0.127, 0.177, 0.151, 0.116, 0.062, 0.075, hair, -0.53),
    oval(-0.012, 0.155, 0.187, 0.09, 0.048, 0.053, hair, 0.68),
  ];
  for (const s of [-1, 1]) {
    head.push(
      oval(s * 0.229, -0.016, 0.012, 0.042, 0.056, 0.046, skin),
      oval(s * 0.214, 0.074, 0.09, 0.038, 0.096, 0.056, hair, s * 0.23),
      oval(s * 0.094, 0.024, 0.195, 0.023, 0.036, 0.018, ink),
      oval(s * 0.094 - 0.006, 0.036, 0.211, 0.007, 0.008, 0.004, milk),
      oval(s * 0.098, 0.083, 0.178, 0.035, 0.009, 0.012, hair, -s * 0.14),
      oval(0, -0.038, 0, 0.032, 0.016, 0.009, '#ee8b75').rotateY(s * 0.59).translate(s * 0.136, 0, 0.171),
    );
  }
  if (style === 'beanie') {
    head.push(oval(0, 0.2, -0.02, 0.267, 0.176, 0.252, accent), oval(0, 0.168, 0, 0.283, 0.066, 0.266, accent),
      oval(0, 0.38, -0.045, 0.067, 0.063, 0.067, milk), ribbon(0, 0.177, 0.266, 0.069, 0.062, 0.012, milk));
  } else if (style === 'bun' || style === 'ponytail') {
    head.push(oval(0, 0.163, -0.257, 0.094, 0.093, 0.086, accent),
      oval(0, 0.15, -0.319, 0.132, 0.135, 0.128, hair));
    if (style === 'ponytail') head.push(oval(0, 0.012, -0.309, 0.102, 0.159, 0.093, hair));
  } else if (style === 'backpack') {
    // Baseball cap with a curved brim and embroidered patch.
    head.push(oval(0, 0.209, -0.018, 0.274, 0.164, 0.262, top),
      oval(0, 0.199, 0.22, 0.254, 0.028, 0.163, top), oval(0, 0.373, -0.014, 0.033, 0.02, 0.034, accent),
      oval(0, 0.274, 0.222, 0.054, 0.051, 0.014, accent),
      ribbon(-0.007, 0.28, 0.238, 0.014, 0.046, 0.01, milk), ribbon(0.006, 0.261, 0.238, 0.035, 0.012, 0.01, milk));
  } else {
    for (const s of [-1, 1]) {
      head.push(tint(new THREE.TorusGeometry(0.069, 0.008, 6, 24).translate(s * 0.092, 0.016, 0.222), ink));
    }
    head.push(ribbon(0, 0.021, 0.222, 0.06, 0.011, 0.012, ink));
  }
  return head;
}

export function makeFigure({ player = false, index = 0, shadows = false } = {}) {
  const outfit = player ? student : outfits[index % outfits.length];
  const { skin, top, pants, accent, style } = outfit;
  const body = [
    oval(0, 0.434, 0, 0.16, 0.077, 0.123, pants),
    turned([[0.001, 0.429], [0.169, 0.429], [0.183, 0.467], [0.157, 0.666], [0.181, 0.734], [0.14, 0.788], [0.058, 0.808]], 0.78, top),
    turned([[0.18, 0.45], [0.186, 0.464], [0.182, 0.478]], 0.78, milk),
    oval(0, 0.812, 0, 0.078, 0.086, 0.069, skin),
    oval(0, 0.792, 0, 0.129, 0.043, 0.11, style === 'scarf' ? accent : milk),
    ribbon(0, 0.617, 0.135, 0.013, 0.288, 0.023, milk),
  ];
  if (style === 'backpack') {
    body.push(
      ribbon(0, 0.624, -0.182, 0.322, 0.342, 0.175, accent),
      ribbon(0, 0.588, -0.272, 0.258, 0.141, 0.063, '#ec712f'),
      ribbon(0, 0.624, -0.305, 0.214, 0.018, 0.01, milk),
      ribbon(0.078, 0.603, -0.315, 0.014, 0.039, 0.013, ink),
      oval(0, 0.742, -0.276, 0.058, 0.058, 0.013, milk),
      oval(0, 0.742, -0.286, 0.039, 0.039, 0.009, top),
    );
    for (const s of [-1, 1]) {
      body.push(cord([[s * 0.113, 0.69, -0.21], [s * 0.117, 0.8, -0.03], [s * 0.109, 0.732, 0.113], [s * 0.106, 0.61, 0.116], [s * 0.154, 0.545, 0.047]], 0.024, accent));
    }
  } else if (style === 'scarf') {
    body.push(ribbon(0.068, 0.708, 0.139, 0.077, 0.176, 0.034, accent));
  }
  const root = new THREE.Group();
  const torso = section(body, shadows);
  const head = section(portrait(outfit), shadows);
  head.position.y = 1.051;
  torso.add(head);
  root.add(torso, contact(0.389, 0.299));
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = section([
      oval(s * 0.022, -0.098, 0, 0.076, 0.145, 0.081, top, s * 0.18),
      oval(s * 0.043, -0.21, 0.015, 0.068, 0.047, 0.073, milk),
      oval(s * 0.045, -0.264, 0.041, 0.061, 0.074, 0.065, skin),
      oval(s * 0.024, -0.252, 0.092, 0.032, 0.041, 0.032, skin),
    ], shadows);
    arm.position.set(s * 0.178, 0.745, 0);
    const thigh = section([oval(0, -0.096, 0, 0.085, 0.147, 0.093, pants)], shadows);
    thigh.position.set(s * 0.088, 0.438, 0);
    const shin = section([
      oval(0, -0.051, 0, 0.077, 0.116, 0.081, pants),
      oval(0, -0.13, 0, 0.075, 0.054, 0.072, milk),
      oval(0, -0.169, 0.039, 0.086, 0.072, 0.135, player ? '#e85a39' : top),
      oval(0, -0.206, 0.042, 0.09, 0.027, 0.138, milk),
      ribbon(0, -0.126, 0.113, 0.098, 0.021, 0.043, milk),
    ], shadows);
    shin.position.y = -0.205;
    thigh.add(shin);
    torso.add(arm, thigh);
    limbs.push({ s, arm, thigh, shin });
  }
  root.name = player ? PLAYER : PERSON;
  root.scale.setScalar(player ? 1.37 : 1.12 + (index % 3) * 0.046);
  function pose(phase, amount = 1) {
    const swing = Math.sin(phase) * amount;
    for (const { s, arm, thigh, shin } of limbs) {
      const bend = Math.max(0, s * Math.cos(phase)) * amount;
      thigh.rotation.x = s * swing * 0.54 - bend * 0.28;
      shin.rotation.x = bend * 0.75;
      arm.rotation.x = -0.12 - s * swing * 0.54;
    }
    torso.rotation.y = 0.08 * swing;
    head.rotation.y = -0.12 * swing;
    torso.position.y = -0.047 * swing * swing;
  }
  pose(0, 0);
  return { root, pose };
}
