// Floating displays at the back and front of the city.
import * as THREE from 'three';
import { LEARN_STEPS } from './learning.js';

const navy = '#0e3871';
const PX = 80; // texture pixels per scene unit

function artwork(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * PX);
  canvas.height = Math.ceil(height * PX);
  const c = canvas.getContext('2d');
  c.scale(canvas.width / width, canvas.height / height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  draw(c, texture);
  const face = new THREE.MeshBasicMaterial({
    map: texture, toneMapped: false, alphaTest: 0.38, alphaToCoverage: true, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), face);
}

function skylineTitle() {
  // Draw the same vector artwork as the welcome screen at the texture's full resolution.
  const width = 25, height = width * 198 / 960;
  return artwork(width, height, (c, texture) => {
    const logo = document.querySelector('#welcome img');
    const paint = () => {
      c.drawImage(logo, 0, 0, width, height);
      texture.needsUpdate = true;
    };
    if (logo.naturalWidth) paint();
    else logo.addEventListener('load', paint, { once: true });
  });
}

function lettering(c, text, x, y, size, color) {
  // Measure in texture pixels. Browsers round glyph metrics at sub-pixel font sizes.
  c.save();
  c.translate(x, y);
  c.scale(1 / PX, 1 / PX);
  c.font = '1000 ' + size * PX + 'px "Nunito Variable", system-ui, sans-serif';
  c.textAlign = 'center';
  const { actualBoundingBoxAscent, actualBoundingBoxDescent } = c.measureText(text);
  c.fillStyle = color;
  c.fillText(text, 0, (actualBoundingBoxAscent - actualBoundingBoxDescent) / 2);
  c.restore();
}

function disc(c, x, y, radius, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, 2 * Math.PI);
  c.fill();
}

// A solid, bevelled rim keeps the signs readable from oblique angles.
function displaySign(w, h, r, draw) {
  const shape = new THREE.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  shape.absarc(x, y, r, 0, Math.PI / 2);
  shape.absarc(-x, y, r, Math.PI / 2, Math.PI);
  shape.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI);
  shape.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI);
  shape.closePath();
  const frame = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16, bevelThickness: 0.065, bevelSize: 0.08, bevelSegments: 3, curveSegments: 6,
  });
  frame.translate(0, 0, -0.225);
  const sign = new THREE.Mesh(frame, new THREE.MeshStandardMaterial({ color: '#ffc53d', roughness: 0.42 }));
  const face = artwork(w, h, c => {
    const screen = c.createLinearGradient(0, 0, 0, h);
    screen.addColorStop(0, '#235ca5');
    screen.addColorStop(1, '#092655');
    c.beginPath();
    c.roundRect(0, 0, w, h, r);
    c.fillStyle = screen;
    c.fill();
    c.lineWidth = 0.1;
    c.strokeStyle = '#ffefab';
    c.stroke();
    draw(c);
  });
  face.position.z = 0.012;
  sign.add(face);
  return sign;
}

function learnPlate(c) {
  // Network lives on the physical model only, after the four in-app steps.
  const labels = [...LEARN_STEPS.map(step => step.label), 'Network'];
  const spacing = 3.6, first = 2.1, y = 1.16;
  c.strokeStyle = '#bce6ff';
  c.lineWidth = 0.08;
  c.lineCap = 'round';
  c.setLineDash([0.12, 0.2]);
  c.beginPath();
  c.moveTo(first, y);
  c.lineTo(first + spacing * (labels.length - 1), y);
  c.stroke();
  const gold = c.createLinearGradient(0, y - 0.75, 0, y + 0.75);
  gold.addColorStop(0, '#fff58a');
  gold.addColorStop(1, '#ffb51e');
  labels.forEach((label, i) => {
    const x = first + i * spacing;
    disc(c, x, y + 0.08, 0.79, '#071f49');
    disc(c, x, y, 0.76, '#fff9da');
    disc(c, x, y, 0.70, gold);
    lettering(c, label[0], x, y, 1.23, navy);
    lettering(c, label, x, 2.45, 0.72, '#ffffff');
  });
}

// Four-point glints drift upwards and fade by shrinking, leaving the lettering clear.
function sparkles(heading, plate) {
  const star = new THREE.Shape();
  star.moveTo(0, 1);
  star.quadraticCurveTo(0.08, 0.1, 0.78, 0);
  star.quadraticCurveTo(0.08, -0.1, 0, -1);
  star.quadraticCurveTo(-0.08, -0.1, -0.78, 0);
  star.quadraticCurveTo(-0.08, 0.1, 0, 1);
  const geometry = new THREE.ShapeGeometry(star, 5);
  const material = new THREE.MeshBasicMaterial({ color: '#fff396', side: THREE.DoubleSide });
  const pose = new THREE.Object3D();
  const groups = [heading, plate].map(parent => {
    const stars = new THREE.InstancedMesh(geometry, material, 10);
    stars.frustumCulled = false;
    parent.add(stars);
    return stars;
  });
  return t => groups.forEach((stars, row) => {
    for (let i = 0; i < stars.count; i++) {
      const phase = (t * 0.36 + i * 0.37) % 1;
      const side = i % 2 ? 1 : -1;
      const x = (row ? 9.6 : 11.8) + 1.4 * Math.sin(i * 13 + phase * 2);
      const y = row ? 0.8 + phase * 1.7 : 0.2 + phase * 5.2;
      pose.position.set(side * x, y, 0.45);
      pose.rotation.z = 0.28 * Math.sin(t * 2 + i);
      pose.scale.setScalar((row ? 0.29 : 0.49) * Math.sin(phase * Math.PI) ** 2);
      pose.updateMatrix();
      stars.setMatrixAt(i, pose.matrix);
    }
    stars.instanceMatrix.needsUpdate = true;
  });
}

export function addExhibition(scene, depth, lightHalos) {
  const heading = new THREE.Group();
  const title = skylineTitle();
  title.position.set(0, 3.26, 0.2);
  // Sweep a narrow glint over the opaque parts of the logo without redrawing the canvas.
  const shine = { value: -1 };
  title.material.onBeforeCompile = shader => {
    shader.uniforms.shine = shine;
    shader.fragmentShader = 'uniform float shine;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float dist = abs(vMapUv.x - vMapUv.y * 0.08 - shine);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.48 * (1.0 - smoothstep(0.0, 0.085, dist)));
    `);
  };
  const motto = displaySign(18, 1.56, 0.72, (c) => {
    lettering(c, 'Smart City – Smart Learning', 9, 0.78, 0.97, '#ffffff');
    for (const x of [1, 17]) disc(c, x, 0.78, 0.16, '#ffda56');
  });
  heading.add(title, motto, lightHalos([-8, 0, 0.04, 8, 0, 0.04], '#ffe987', 2.1, 0.66));
  heading.position.set(0, 9.68, -depth / 2 + 0.7);
  const plate = displaySign(18.6, 3.15, 0.48, learnPlate);
  plate.rotation.x = -0.52;
  plate.position.set(0, 0.5, depth / 2 + 1.45);
  const pulse = lightHalos([0, 0, 0], '#fff59e', 1.46, 0.9);
  pulse.position.set(-7.2, 0.41, 0.05);
  plate.add(pulse);
  scene.add(heading, plate);
  const twinkles = sparkles(heading, plate);
  twinkles(0);
  return t => {
    twinkles(t);
    shine.value = (t % 5.5) * 0.68 - 0.3;
    heading.rotation.z = 0.014 * Math.sin(t * 1.4);
    plate.rotation.x = -0.52 + 0.045 * Math.sin(t * 1.65);
    heading.position.y = 9.68 + Math.sin(t * 1.52) * 0.42;
    plate.position.y = 0.5 + Math.sin(t * 1.82) * 0.3;
    pulse.position.x = -7.2 * Math.cos(t * 0.85);
  };
}
