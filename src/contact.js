import * as THREE from 'three';

// A feathered footprint anchors moving pieces even when only static objects cast shadows.
const disc = new THREE.RingGeometry(0.001, 1, 24, 8).rotateX(-Math.PI / 2);
const positions = disc.attributes.position;
const tint = [];
for (let i = 0; i < positions.count; i++) {
  const r = Math.hypot(positions.getX(i), positions.getZ(i));
  tint.push(0.03, 0.025, 0.06, 0.48 * Math.max(0, 1 - r * r) ** 2);
}
disc.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4));
const shadow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
export function contact(width, length) {
  const m = new THREE.Mesh(disc, shadow);
  m.scale.set(width, 1, length);
  m.position.y = 0.023;
  return m;
}
