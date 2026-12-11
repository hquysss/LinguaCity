// Printed paper cut-outs on the back and front edges of the exhibition model.
import * as THREE from 'three';
import { matte } from './materials.js';

const navy = '#163d82', cream = '#fff6d9', kraft = '#dfab6e';
function card(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * 64);
  canvas.height = Math.ceil(height * 64);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({ map: texture, roughness: 1, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), face);
}

function lettering(c, text, x, y, size, color, border = 0) {
  c.font = '900 ' + size + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (border) {
    c.strokeStyle = '#9e704a';
    c.lineWidth = border + 0.13;
    c.strokeText(text, x, y + 0.12);
    c.strokeStyle = cream;
    c.lineWidth = border;
    c.strokeText(text, x, y);
  }
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function ribbon(c) {
  c.fillStyle = '#bc793f';
  for (const side of [1, -1]) {
    c.save();
    c.translate(16, 0);
    c.scale(side, 1);
    c.beginPath();
    c.moveTo(6, 4.45); c.lineTo(10.8, 4.8); c.lineTo(10.1, 5.4);
    c.lineTo(10.6, 6.05); c.lineTo(6, 5.65); c.closePath(); c.fill();
    c.restore();
  }
  c.fillStyle = '#f3c17a';
  c.beginPath();
  c.moveTo(7, 4.35); c.quadraticCurveTo(16, 3.45, 25, 4.35);
  c.lineTo(24.7, 5.75); c.quadraticCurveTo(16, 4.87, 7.3, 5.75);
  c.closePath(); c.fill();
  lettering(c, 'Smart City – Smart Learning', 16, 4.72, 0.82, '#503326');
}

function skylineTitle(c) {
  ribbon(c);
  const title = 'LINGUA CITY';
  c.font = '900 3.25px system-ui, sans-serif';
  const advance = [...title].map(ch => c.measureText(ch).width + 0.035);
  let left = 16 - advance.reduce((a, b) => a + b, 0) / 2;
  [...title].forEach((ch, i) => {
    const x = left + advance[i] / 2;
    const dx = x - 16;
    c.save();
    c.translate(x, 2.46 + dx * dx * 0.006);
    c.rotate(Math.atan(dx * 0.012));
    lettering(c, ch, 0, 0, 3.25, navy, 0.27);
    c.restore();
    left += advance[i];
  });
  // Circular graphics printed on separate cream medallions.
  for (const x of [3.4, 28.6]) {
    c.beginPath(); c.arc(x, 3, 1.42, 0, 2 * Math.PI);
    c.fillStyle = x < 16 ? '#ffcb51' : '#5daac3';
    c.fill(); c.strokeStyle = cream; c.lineWidth = 0.18; c.stroke();
  }
  c.strokeStyle = navy; c.lineWidth = 0.12;
  c.beginPath(); c.arc(3.4, 2.8, 0.64, 0.62, 2.52, true);
  c.lineTo(3.1, 3.6); c.lineTo(3.7, 3.6); c.lineTo(3.92, 3.16); c.stroke();
  c.beginPath(); c.moveTo(3.16, 3.84); c.lineTo(3.64, 3.84); c.stroke();
  c.beginPath(); c.arc(28.6, 3, 1.04, 0, 2 * Math.PI);
  c.ellipse(28.6, 3, 0.47, 1.04, -0.25, 0, 2 * Math.PI); c.stroke();
  c.beginPath(); c.moveTo(27.59, 3.23); c.lineTo(29.61, 2.77); c.stroke();
}

function learnPlate(c) {
  c.fillStyle = kraft;
  c.beginPath(); c.roundRect(0.05, 0.05, 16.9, 2.84, 0.28); c.fill();
  c.strokeStyle = '#986841'; c.lineWidth = 0.033;
  c.beginPath(); c.roundRect(0.2, 0.2, 16.6, 2.54, 0.2); c.stroke();
  lettering(c, 'L.E.A.R.N', 8.5, 0.93, 1.34, navy);
  const labels = ['Locate', 'Explore', 'Apply', 'Resolve', 'Network'];
  const colors = ['#f39aab', '#f3a455', '#afca76', '#b7a4dd', '#85c7e3'];
  labels.forEach((label, i) => {
    const x = 0.62 + i * 3.19;
    c.fillStyle = colors[i];
    c.beginPath(); c.roundRect(x, 1.76, 3.0, 0.73, 0.34); c.fill();
    lettering(c, label, x + 1.5, 2.12, 0.45, '#242f3c');
  });
}

function paperCloud() {
  const outline = new THREE.Shape();
  outline.moveTo(-2.7, 0);
  outline.quadraticCurveTo(-3.3, 1.2, -1.92, 1.26);
  outline.bezierCurveTo(-2, 2.85, 0.15, 2.98, 0.65, 1.55);
  outline.quadraticCurveTo(2.12, 2.22, 2.3, 0.95);
  outline.quadraticCurveTo(3.4, 0.75, 2.85, 0);
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline, { depth: 0.12, bevelEnabled: false });
}

export function addExhibition(scene, depth) {
  const z = -depth / 2;
  const title = card(32, 6.25, skylineTitle);
  title.position.set(0, 10.8, z + 0.7);
  scene.add(title);
  const cloud = paperCloud();
  for (const [x, y, scale] of [[-14.8, 10.4, 0.88], [10.2, 12.2, 0.78], [17.1, 8.5, 0.54]]) {
    const cutout = new THREE.Mesh(cloud, matte('#fff7e8'));
    cutout.scale.setScalar(scale);
    cutout.position.set(x, y, z - 0.15);
    scene.add(cutout);
  }
  const timber = matte('#b48855', { pattern: 'planks' });
  for (const x of [-7.5, 7.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9.8, 0.22), timber);
    post.position.set(x, 4.9, z + 0.54);
    scene.add(post);
  }
  const plate = card(17, 3, learnPlate);
  plate.rotation.x = -0.62;
  plate.position.set(0, 0.03, depth / 2 + 0.77);
  scene.add(plate);
}
