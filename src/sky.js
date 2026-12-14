import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Painted daylight behind the moving scenery. Keep the horizon bright at walking height.
export function daylight() {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 1024, h = canvas.height = 768;
  const c = canvas.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [[0, '#3298ee'], [0.34, '#85dbff'], [0.66, '#fff1cf'], [1, '#8ddaff']]) {
    sky.addColorStop(at, color);
  }
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.translate(w * 0.27, -h * 0.09);
  const sun = c.createRadialGradient(0, 0, 0, 0, 0, 395);
  sun.addColorStop(0, '#fffde3');
  sun.addColorStop(1, '#fff6dd00');
  c.fillStyle = sun;
  c.fillRect(-w, 0, 2 * w, h);
  const rays = c.createRadialGradient(0, 0, 0, 0, 0, 540);
  rays.addColorStop(0, '#fffde33a');
  rays.addColorStop(1, '#fffde300');
  c.fillStyle = rays;
  for (let i = 0; i < 13; i++) {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 540, i * 0.25, i * 0.25 + 0.035 + (i % 3) * 0.025);
    c.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function part(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function balloon(scene, colors) {
  const group = new THREE.Group();
  scene.add(group);
  // Alternating fabric panels bulge slightly along the seams.
  const shape = new THREE.SphereGeometry(1, 96, 28);
  const { position, uv } = shape.attributes;
  const fabric = [];
  const palette = colors.map(hex => new THREE.Color(hex));
  for (let i = 0; i < position.count; i++) {
    // SphereGeometry offsets UVs slightly at the poles, including below zero.
    const panel = (uv.getX(i) + 1) * 12;
    const y = position.getY(i);
    const radius = (1.34 + 0.34 * y) * (1 - 0.025 * Math.cos(panel * Math.PI * 2));
    position.setXYZ(i, radius * position.getX(i), 1.65 * y, radius * position.getZ(i));
    const color = palette[Math.floor(panel + 0.001) % palette.length];
    fabric.push(color.r, color.g, color.b);
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(fabric, 3));
  shape.computeVertexNormals();
  part(group, shape, new THREE.MeshStandardMaterial({ vertexColors: true }), 0, 0, 0);
  const basket = new THREE.MeshStandardMaterial({ color: '#aa5722' });
  const trim = new THREE.MeshStandardMaterial({ color: '#ffb835' });
  part(group, new THREE.CylinderGeometry(0.46, 0.38, 0.21, 16), trim, 0, -1.57, 0);
  part(group, new THREE.CylinderGeometry(0.32, 0.26, 0.4, 12), basket, 0, -2.4, 0);
  part(group, new THREE.CylinderGeometry(0.35, 0.35, 0.09, 12), trim, 0, -2.2, 0);
  const rope = new THREE.CylinderGeometry(0.026, 0.026, 0.64, 6);
  for (const side of [-1, 1]) part(group, rope, basket, side * 0.3, -1.92, 0).rotation.z = -side * 0.16;
  return group;
}

function clouds(scene) {
  const puffs = [[0, 0.45, 1.45], [-1.32, 0.2, 1.05], [1.32, 0.12, 1.12], [-2.24, -0.14, 0.68], [2.3, -0.16, 0.64]];
  const shape = mergeGeometries(puffs.map(([x, y, r]) =>
    new THREE.SphereGeometry(r, 18, 12).scale(1.16, 0.84, 1).translate(x, y, 0)));
  const white = new THREE.MeshStandardMaterial({ color: '#fffdfa', emissive: '#dcefff', emissiveIntensity: 0.59 });
  return Array.from({ length: 9 }, () => part(scene, shape, white, 0, 0, 0));
}

function flock(scene) {
  // Hinges sit at the centre of the body. A shallow, swept wing still reads in profile.
  const wing = new THREE.Shape();
  wing.moveTo(0, -0.10);
  wing.quadraticCurveTo(0.36, 0.20, 0.8, 0.10);
  wing.quadraticCurveTo(0.47, 0.46, 0, 0.09);
  wing.closePath();
  const geometry = new THREE.ShapeGeometry(wing);
  const ink = new THREE.MeshBasicMaterial({ color: '#25527a', side: THREE.DoubleSide });
  return Array.from({ length: 5 }, () => {
    const bird = new THREE.Group();
    part(bird, geometry, ink, 0, 0, 0).scale.x = -1;
    part(bird, geometry, ink, 0, 0, 0);
    scene.add(bird);
    return bird;
  });
}

export function addSky(scene, depth) {
  const z = -depth / 2;
  const cloudBank = clouds(scene);
  const red = balloon(scene, ['#ff492f', '#ffb321', '#ff482b', '#fff6df']);
  const blue = balloon(scene, ['#007edb', '#fff6df', '#1dbadd', '#ffce42']);
  const birds = flock(scene);
  blue.scale.setScalar(0.78);
  function tick(t) {
    // Pass behind the title rather than in front of the six interactive places.
    cloudBank.forEach((cloud, i) => {
      const far = i < 5;
      const speed = (far ? 0.78 : 1.24) + 0.12 * (i % 3);
      const x = (i * 17 + t * speed) % 92 - 46;
      const height = far ? 11.4 + (i % 3) * 1.85 : -8.6 - (i % 3) * 1.4;
      const scale = far ? 1.08 + (i % 3) * 0.42 : 1.42 + 0.45 * (i % 3);
      cloud.position.set(x, height + 0.45 * Math.sin(i + t * 0.52), far ? z - 6 - i : 16);
      cloud.scale.setScalar(scale);
    });
    red.position.set(-16.1 + 1.84 * Math.sin(t * 0.31), 15.3 + 0.65 * Math.sin(t * 0.97), z + 0.4 + 0.6 * Math.sin(t * 0.41));
    blue.position.set(16.65 + 2.2 * Math.sin(t * 0.26), 13.7 + 0.85 * Math.cos(t * 0.91), z - 1.7 + Math.cos(t * 0.56));

    red.rotation.z = 0.085 * Math.sin(t * 1.17);
    blue.rotation.z = 0.1 * Math.cos(t * 1.32);
    birds.forEach((bird, i) => {
      const x = (t * 4.1 + 25) % 88 - 44;
      const side = i % 2 ? 1 : -1;
      bird.position.set(x - i * 1.12, 15.88 + side * i * 0.28 + 0.42 * Math.sin(t + i), z - 3 - 0.3 * i);
      bird.scale.setScalar(0.85 + 0.05 * i);
      const flap = 0.41 * Math.sin(7 * t + i * 1.7);
      bird.children[0].rotation.z = -flap;
      bird.children[1].rotation.z = flap;
    });
  }
  tick(0);
  return tick;
}

// Screen-space background like daylight(), so the moon stays visible during a walk.
export function moonlight(aspect, texture = new THREE.CanvasTexture(document.createElement('canvas'))) {
  const canvas = texture.image;
  const w = canvas.width = 1280, h = canvas.height = 960;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  ['#101639', '#293a80', '#8367a8', '#253978'].forEach((color, i) => sky.addColorStop(i / 3, color));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const ratio = w / h / aspect;
  for (let i = 1; i < 270; i++) {
    const x = w * ((i * .618034) % 1), y = h * ((i * .32917) % 1);
    const r = i % 9 ? 1.4 : 3;
    ctx.fillStyle = i % 3 ? '#fffde8bb' : '#cfe5ff';
    const dx = Math.min(1.8, ratio), dy = dx / ratio;
    ctx.fillRect(x - r * dx, y - dy, 2 * r * dx, 2 * dy);
    ctx.fillRect(x - dx, y - r * dy, 2 * dx, 2 * r * dy);
  }
  // The background stretches to fill the viewport. Keep the moon round in portrait too.
  ctx.translate(w * (aspect < 1 ? .17 : .32), h * .126);
  ctx.scale(Math.min(1.65, ratio), Math.min(1.65 / ratio, 1));
  const halo = ctx.createRadialGradient(0, 0, 20, 0, 0, 118);
  halo.addColorStop(0, '#fff2bb99');
  halo.addColorStop(1, '#fff6dd00');
  ctx.fillStyle = halo;
  ctx.fillRect(-120, -120, 240, 240);
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, 2 * Math.PI);
  ctx.fillStyle = '#fff8cc';
  ctx.fill();
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
