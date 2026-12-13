// Painted miniature figures face +z. Each rigid section is a single vertex-coloured mesh.
import { fibre } from './materials.js';
import { contact } from './contact.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { PLAYER, PERSON } from './names.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const paint = fibre(285, 0.47);
const outfits = [
  { skin: '#ecb792', hair: '#533630', top: '#b64e3d', pants: '#394c63', accent: '#f8bd5a', style: 'scarf' },
  { skin: '#ac7151', hair: '#352629', top: '#4c7490', pants: '#453a3c', accent: '#ba5742', style: 'beanie' },
  { skin: '#d6986d', hair: '#412a28', top: '#df9f43', pants: '#424e56', accent: '#477b78', style: 'ponytail' },
  { skin: '#f3c09b', hair: '#6a4230', top: '#388577', pants: '#614549', accent: '#e38152', style: 'bun' },
  { skin: '#ebb18a', hair: '#824331', top: '#916294', pants: '#41384d', accent: '#de7c82', style: 'beanie' },
];
const student = { skin: '#f6bc92', hair: '#502f28', top: '#c44734', pants: '#344757', accent: '#e7a231', style: 'backpack' };

function tint(geometry, hex) {
  const color = new THREE.Color(hex);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const detailShape = new THREE.SphereGeometry(1, 7, 5);
const ovalShape = new THREE.SphereGeometry(1, 12, 8);
function oval(x, y, z, rx, ry, rz, color, tilt = 0) {
  const geometry = (rx < 0.02 ? detailShape : ovalShape).clone();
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

// Sweep a tapering lock of hair along a hand-drawn parting.
function lock(points, width, color) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(path, 10, 1, 8);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const centre = path.getPointAt(t);
    const r = width * (0.046 + Math.sin((0.19 + 0.81 * t) * Math.PI) ** 0.72);
    for (let j = i * 9; j < (i + 1) * 9; j++) {
      v.fromBufferAttribute(pos, j).sub(centre).multiplyScalar(r);
      v.z *= 0.64;
      v.add(centre);
      pos.setXYZ(j, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return tint(g, color);
}

// Soft cheeks, a narrower chin, a brushed wash of blush and shadow at the hairline.
function face(skin, hero) {
  const g = new THREE.SphereGeometry(1, hero ? 52 : 20, hero ? 36 : 14);
  const pos = g.attributes.position;
  const colors = [];
  const base = new THREE.Color(skin);
  const rose = new THREE.Color('#d95d49');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), z = pos.getZ(i);
    const x = pos.getX(i) * (0.248 - Math.max(0, -y - 0.37) * 0.042);
    pos.setXYZ(i, x, y * 0.226, z * 0.221);
    const blush = Math.exp(-(((Math.abs(x) - 0.144) / 0.055) ** 2 + ((y + 0.215) / 0.162) ** 2));
    const shade = 1 - 0.38 * Math.max(0, y - 0.08) - 0.3 * Math.max(0, -y - 0.64);
    colors.push(...base.clone().lerp(rose, z > 0 ? 0.62 * blush : 0).multiplyScalar(shade).toArray());
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function woolHat(color, hero) {
  const hat = [
    turned([[0.255, 0.15], [0.272, 0.226], [0.261, 0.28], [0.235, 0.328], [0.17, 0.378],
      [0.089, 0.398], [0.002, 0.406]], 0.96, color),
    turned([[0.251, 0.139], [0.287, 0.151], [0.293, 0.174], [0.289, 0.231], [0.282, 0.244], [0.267, 0.25]], 0.96, color),
    turned([[0.292, 0.175], [0.294, 0.178], [0.293, 0.19], [0.292, 0.192]], 0.96, milk),
    oval(-0.043, 0.43, -0.053, 0.076, 0.068, 0.074, milk),
  ];
  // Rib knit running from the folded cuff towards the pompom.
  const thread = new THREE.Color(color).lerp(new THREE.Color(milk), 0.17);
  const count = hero ? 28 : 18;
  for (let j = 0; j < count; j++) {
    const a = j * 2 * Math.PI / count;
    hat.push(cord([[0, 0.24, 0.258], [0, 0.313, 0.233], [0, 0.372, 0.165], [0, 0.401, 0.061]], 0.0055, thread)
      .scale(1, 1, 1 / 0.96).rotateY(a).scale(1, 1, 0.96));
  }
  if (hero) {
    // A sewn-on cloth label and a small embroidered sun.
    hat.push(ribbon(0, 0.198, 0.282, 0.097, 0.089, 0.014, milk),
      oval(0, 0.2, 0.293, 0.021, 0.021, 0.005, '#c74a32'));
    for (let i = 0; i < 8; i++) {
      hat.push(ribbon(0, 0.031, 0, 0.005, 0.011, 0.005, '#c74a32').rotateZ(i * Math.PI / 4).translate(0, 0.2, 0.294));
    }
  }
  return hat.map(g => g.rotateZ(0.062).translate(0, 0, -0.012));
}

function portrait({ skin, hair, accent, style }) {
  const head = [
    face(skin, style === 'backpack'),
    oval(0, -0.043, 0.217, 0.019, 0.014, 0.014, '#d88965'),
    cord([[-0.042, -0.075, 0.206], [-0.013, -0.089, 0.206], [0.015, -0.087, 0.206],
      [0.046, -0.069, 0.208]], 0.005, '#783832'),
    oval(0, 0.056, -0.071, 0.264, 0.238, 0.218, hair),
    oval(0, 0.149, 0.012, 0.263, 0.17, 0.232, hair),
    lock([[0.11, 0.213, 0.151], [0.023, 0.158, 0.19], [-0.094, 0.122, 0.185], [-0.198, 0.064, 0.145]], 0.061, hair),
    lock([[0.07, 0.204, 0.147], [0.052, 0.151, 0.211], [-0.008, 0.102, 0.214], [-0.07, 0.071, 0.212]], 0.034, hair),
    lock([[0.086, 0.194, 0.17], [0.153, 0.138, 0.173], [0.208, 0.086, 0.115], [0.231, 0, 0.087]], 0.053, hair),
  ];
  const highlight = new THREE.Color(hair).multiplyScalar(1.65);
  head.push(cord([[0.069, 0.186, 0.193], [-0.017, 0.143, 0.229], [-0.107, 0.11, 0.219], [-0.166, 0.084, 0.177]], 0.0035, highlight));
  for (const s of [-1, 1]) {
    head.push(
      oval(s * 0.242, -0.025, 0.014, 0.037, 0.052, 0.036, skin),
      oval(s * 0.256, -0.026, 0.042, 0.013, 0.022, 0.008, '#dc8766'),
      lock([[s * 0.179, 0.166, 0.086], [s * 0.223, 0.078, 0.096], [s * 0.231, -0.033, 0.084]], 0.039, hair),
      oval(s * 0.101, -0.006, 0.201, 0.021, 0.029, 0.013, ink),
      oval(s * 0.101 - 0.004, 0.005, 0.213, 0.007, 0.0075, 0.003, milk),
      cord([[s * 0.076, 0.048, 0.207], [s * 0.101, 0.057, 0.196], [s * 0.125, 0.05, 0.186]], 0.006, hair),
    );
    for (const [x, y] of [[0.12, -0.048], [0.147, -0.04], [0.138, -0.061]]) {
      const z = 0.221 * Math.sqrt(1 - (x / 0.248) ** 2 - (y / 0.226) ** 2);
      head.push(oval(x * s, y, z, 0.0043, 0.0043, 0.0043, '#ac5e43'));
    }
  }
  // Layered tufts at the nape under the folded hat.
  for (let i = -2; i <= 2; i++) {
    const tuft = lock([[0.024, 0.137, -0.217], [0, 0.038, -0.257], [-0.026, -0.073, -0.229],
      [-0.066, -0.137 + 0.006 * i, -0.195]], 0.054, i % 2 ? hair : new THREE.Color(hair).multiplyScalar(1.16));
    head.push(tuft.rotateY(i * 0.414));
  }
  if (style === 'beanie' || style === 'backpack') {
    head.push(...woolHat(accent, style === 'backpack'));
  } else if (style === 'bun' || style === 'ponytail') {
    head.push(oval(0, 0.209, -0.231, 0.106, 0.093, 0.086, accent),
      oval(0, 0.24, -0.304, 0.133, 0.14, 0.13, hair));
    if (style === 'ponytail') head.push(lock([[0, 0.263, -0.291], [0, 0.126, -0.352],
      [0, -0.048, -0.379], [0.06, -0.13, -0.409]], 0.118, hair));
  } else {
    for (const side of [-1, 1]) head.push(tint(new THREE.TorusGeometry(0.066, 0.007, 6, 24).translate(side * 0.101, -0.006, 0.223), ink));
    head.push(ribbon(0, 0.012, 0.225, 0.075, 0.011, 0.012, ink));
  }
  return head;
}

const leather = '#945038';
const teal = '#247875';
const gold = '#ffbc50';

// A flap, two leather stays, brass buckles and a stitched border, all visible
// from the follow camera. Keep them in the same draw as the coat.
function satchel() {
  const bag = [
    ribbon(0, 0.615, -0.184, 0.337, 0.35, 0.173, '#225a5c'),
    ribbon(0, 0.583, -0.221, 0.333, 0.251, 0.143, teal),
    ribbon(0, 0.702, -0.274, 0.346, 0.142, 0.092, '#39938a'),
    ribbon(0, 0.472, -0.221, 0.335, 0.048, 0.14, leather),
    ribbon(0, 0.705, -0.323, 0.087, 0.059, 0.012, milk),
    ribbon(0, 0.705, -0.333, 0.036, 0.036, 0.008, gold),
  ];
  for (let i = -7; i <= 7; i++) bag.push(ribbon(i * 0.02, 0.654, -0.315, 0.011, 0.004, 0.006, milk));
  for (const s of [-1, 1]) {
    const x = s * 0.102;
    bag.push(
      ribbon(x, 0.707, -0.321, 0.034, 0.143, 0.016, leather),
      ribbon(x, 0.588, -0.301, 0.034, 0.129, 0.018, leather),
      ribbon(x, 0.632, -0.319, 0.053, 0.044, 0.02, gold),
      ribbon(x, 0.632, -0.332, 0.034, 0.025, 0.008, leather),
      cord([[s * 0.119, 0.69, -0.21], [s * 0.132, 0.817, -0.03], [s * 0.122, 0.721, 0.114],
        [s * 0.12, 0.614, 0.106], [s * 0.16, 0.55, 0.047]], 0.02, leather),
      ribbon(s * 0.12, 0.641, 0.128, 0.047, 0.02, 0.012, gold),
    );
  }
  return bag;
}

function coat({ skin, top, pants, accent, style }) {
  const trim = new THREE.Color(top).multiplyScalar(0.68);
  const jacket = [
    oval(0, 0.441, 0, 0.157, 0.075, 0.118, pants),
    turned([[0.001, 0.412], [0.181, 0.412], [0.195, 0.436], [0.169, 0.645],
      [0.183, 0.734], [0.14, 0.788], [0.058, 0.816]], 0.78, top),
    turned([[0.191, 0.43], [0.197, 0.439], [0.196, 0.451]], 0.78, trim),
    oval(0, 0.822, 0, 0.078, 0.09, 0.069, skin),
    ribbon(0, 0.594, 0.138, 0.048, 0.344, 0.031, top),
  ];
  for (const y of [0.479, 0.559, 0.639, 0.719]) {
    jacket.push(oval(0, y, 0.157, 0.014, 0.014, 0.009, gold));
  }
  for (const s of [-1, 1]) {
    jacket.push(ribbon(0, 0, 0, 0.081, 0.079, 0.024, trim).rotateY(s * 0.45).translate(s * 0.085, 0.514, 0.127),
      ribbon(0, 0, 0, 0.087, 0.02, 0.033, top).rotateY(s * 0.45).translate(s * 0.085, 0.55, 0.129));
  }
  if (style === 'backpack') jacket.push(...satchel());
  if (style === 'backpack' || style === 'scarf') {
    const wool = style === 'backpack' ? teal : accent;
    jacket.push(
      ribbon(0, 0, 0, 0.088, 0.171, 0.036, wool).rotateZ(-0.2).translate(-0.081, 0.696, 0.156),
      ribbon(0, 0, 0, 0.089, 0.016, 0.038, milk).rotateZ(-0.2).translate(-0.093, 0.639, 0.156),
      oval(0, 0.792, 0, 0.193, 0.068, 0.178, wool, 0.103),
      oval(0, 0.832, 0, 0.179, 0.052, 0.163, wool, -0.096),
      cord([[-0.145, 0.773, 0.113], [-0.069, 0.778, 0.167], [0.034, 0.788, 0.177],
        [0.138, 0.811, 0.123]], 0.005, milk),
    );
  } else {
    jacket.push(turned([[0.148, 0.774], [0.158, 0.802], [0.107, 0.859], [0.078, 0.86]], 0.88, milk));
  }
  return jacket;
}

function sleeve(s, { skin, top }) {
  return [
    turned([[0.056, -0.241], [0.072, -0.213], [0.066, -0.129], [0.078, -0.056],
      [0.073, 0.003], [0.055, 0.036], [0.002, 0.049]], 1.08, top).rotateZ(s * 0.19),
    turned([[0.059, -0.247], [0.071, -0.242], [0.073, -0.211]], 1.03, milk).rotateZ(s * 0.19),
    oval(s * 0.045, -0.277, 0.009, 0.055, 0.056, 0.058, skin),
    oval(s * 0.017, -0.268, 0.051, 0.023, 0.032, 0.028, skin),
  ];
}

function shinParts({ pants }) {
  return [
    turned([[0.068, -0.121], [0.079, -0.063], [0.077, 0.006], [0.072, 0.029]], 1.02, pants),
    turned([[0.078, -0.111], [0.084, -0.105], [0.084, -0.071]], 1.03, '#586570'),
  ];
}

function bootParts() {
  return [
    turned([[0.079, -0.189], [0.074, -0.116], [0.069, -0.111]], 1, leather),
    turned([[0.084, -0.204], [0.084, -0.178], [0.074, -0.149], [0.034, -0.126], [0, -0.123]], 1.52, leather).translate(0, 0, 0.04),
    turned([[0, -0.233], [0.079, -0.233], [0.087, -0.226], [0.087, -0.211]], 1.5, '#482e26').translate(0, 0, 0.04),
    turned([[0.087, -0.211], [0.088, -0.203], [0.084, -0.198]], 1.5, '#dda05c').translate(0, 0, 0.04),
    ...[0, 1].map(i => ribbon(0, -0.128 - i * 0.006, 0.067 + i * 0.027, 0.084, 0.009, 0.011, milk)),
  ];
}

export function makeFigure({ player = false, index = 0, shadows = false } = {}) {
  const outfit = player ? student : outfits[index % outfits.length];
  const root = new THREE.Group();
  const torso = section(coat(outfit), shadows);
  const head = section(portrait(outfit), shadows);
  head.position.y = 1.067;
  torso.add(head);
  root.add(torso, contact(0.389, 0.299));
  const limbs = [];
  const thighLength = 0.205, shinLength = 0.105;
  for (const s of [-1, 1]) {
    const arm = section(sleeve(s, outfit), shadows);
    arm.position.set(s * 0.173, 0.739, 0);
    const thigh = section([
      turned([[0.02, -0.252], [0.066, -0.231], [0.079, -0.19], [0.087, -0.058],
        [0.08, 0.028], [0.002, 0.035]], 1.07, outfit.pants),
    ], shadows);
    thigh.position.set(s * 0.089, 0.438, 0);
    const shin = section(shinParts(outfit), shadows);
    shin.position.y = -thighLength;
    const boot = section(bootParts().map(g => g.translate(0, shinLength, 0)), shadows);
    boot.name = 'boot';
    boot.position.y = -shinLength;
    shin.add(boot);
    thigh.add(shin);
    torso.add(arm, thigh);
    limbs.push({ s, arm, thigh, shin, boot });
  }
  root.name = player ? PLAYER : PERSON;
  root.scale.setScalar(player ? 1.32 : 1.12 + (index % 3) * 0.046);
  function pose(phase, amount = 1) {
    const swing = Math.sin(phase) * amount;
    const angle = 0.49 * swing;
    for (const { s, arm, thigh, shin, boot } of limbs) {
      const bend = Math.max(0, -s * Math.cos(phase)) * amount;
      // Divide the bend over both segments to lift the swinging boot without
      // pushing its sole through the ground at the start of a step.
      shin.rotation.x = bend * 1.07;
      thigh.rotation.x = s * angle - shin.rotation.x * shinLength / (thighLength + shinLength);
      boot.rotation.x = -thigh.rotation.x - shin.rotation.x;
      arm.rotation.x = -0.12 - s * swing * 0.52;
      arm.rotation.z = s * (0.02 + 0.08 * bend);
    }
    torso.rotation.y = 0.08 * swing;
    head.rotation.y = -0.12 * swing;
    head.rotation.z = 0.036 + 0.027 * swing;
    // The planted leg stays straight. Lower the hip by its change in vertical reach.
    torso.position.y = (thighLength + shinLength) * (Math.cos(angle) - 1);
  }
  pose(0, 0);
  return { root, pose };
}
