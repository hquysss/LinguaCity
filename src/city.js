// The static 3D city (ticket 03), styled as a handcrafted architectural exhibition model.
// Each Place is built from local geometry and tagged with userData.placeId.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildStreets, PAVEMENT as PLOT } from './streets.js';
import { crown, trunk, shrub, paper } from './foliage.js';
import { addSky, daylight, moonlight } from './sky.js';
import { addExhibition } from './exhibition.js';
import { PLACES, MAP, RING } from './places.js';
import * as N from './names.js';
import { bakeStreetLights, matte, MatteMaterial, waterMaterial, tickWater } from './materials.js';
import { prefersReducedMotion } from './dom.js';

// Per-Place block shape. w/d/h = width, depth, height of the main body; it faces +z (the default camera).
// wallColor overrides the Place colour on the walls; roofColor: tiles of a gable roof.
// clock/cross/book/cup: the little sign that says what the building is.
const STYLE = {
  school: { w: 7.5, d: 5, h: 5.2, roof: 'gable', roofColor: '#c04c35', clock: true },
  hospital: { w: 6.5, d: 5, h: 6, roof: 'flat', roofColor: '#386ed0', wallColor: '#ecf3f7', cross: true },
  supermarket: { w: 7.5, d: 5, h: 4, roof: 'gable', roofColor: '#c94a35', wallColor: '#f4d58c', awning: true },
  library: { w: 6.5, d: 5, h: 4.1, roof: 'gable', wallColor: '#fff2d8', roofColor: '#255ac1', book: true },
  cafe: { w: 5.5, d: 4.5, h: 3.8, roof: 'gable', wallColor: '#edb95c', roofColor: '#965339', awning: true, cup: true },
};
const PARK_R = RING.r0; // Green Park: the round island inside the ring road
const FOUNTAIN_Z = -1; // fountain towards the back of the island, sign and gate at the front

// Shared by the doors and windows of the five buildings.
function windowGlass() {
  return matte(C.glass, { rough: 0.3, vary: 0.02, bump: 0, emissive: '#ffb445', emissiveIntensity: 0 });
}

// --- Palette: soft, paint-like model colours
const C = {
  trim: '#fcf6e9', stone: '#c3c7c8', wood: '#6e4d36', glass: '#719ad1', roofTile: '#bf5139',
  iron: '#3e4441', plinth: '#bc8958',
};

// --- Graphics quality: low (static shadows, no AO), medium, high. Saved per browser; ?quality= overrides.
// The sun map is drawn once (and every few frames at high for the traffic), so even phones keep shadows.
// ao: half-resolution contact shading from the scene's own depth, no extra scene pass.
export const QUALITY = {
  low: { shadows: 1024, ao: false, pixelRatio: 1 },
  medium: { shadows: 2048, ao: true, pixelRatio: 1.25 },
  high: { shadows: 2048, ao: true, pixelRatio: 2 },
};
function pickQuality() {
  let q = new URLSearchParams(location.search).get('quality');
  try { q ??= localStorage.getItem('lc-quality'); } catch { /* storage blocked */ }
  if (Object.hasOwn(QUALITY, q)) return q;
  const coarse = matchMedia('(pointer: coarse)').matches;
  return coarse || (navigator.hardwareConcurrency ?? 4) < 4 ? 'low' : 'medium';
}

// --- Shared geometries
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 24);
const CONE8 = new THREE.ConeGeometry(1, 1, 8);
const PRISM = (() => {
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
})();
// Bevelled boxes, one geometry per size (a scaled unit box would stretch the bevels).
const rboxes = new Map();
const rbox = (w, h, d, r = 0.05) => {
  const key = [w, h, d, r].join();
  if (!rboxes.has(key)) rboxes.set(key, new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2)));
  return rboxes.get(key);
};
const flat = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (list) => mergeGeometries(list.map(flat));
const parts = (...groups) => mergeGeometries(groups.map((g) => (Array.isArray(g) ? merge(g) : flat(g))), true);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const BLOSSOM = merge(Array.from({ length: 5 }, (_, i) =>
  new THREE.OctahedronGeometry(0.061).scale(0.74, 1, 0.62).translate(0, 0.061, 0).rotateZ(i * Math.PI * 0.4).rotateX(-0.64)));
const ROCK = new THREE.IcosahedronGeometry(1, 0);
// Window: frame, sill, lintel and mullions (group 0) around a pane set into the wall (group 1).
const WINDOW = parts(
  [box(0.92, 0.07, 0.08, 0, 0.5, 0.04), box(0.07, 1.0, 0.08, -0.43, 0, 0.04), box(0.07, 1.0, 0.08, 0.43, 0, 0.04),
    box(1.02, 0.07, 0.16, 0, -0.52, 0.08), box(1.0, 0.12, 0.1, 0, 0.6, 0.05), box(0.04, 0.9, 0.04, 0, 0, 0.03), box(0.8, 0.04, 0.04, 0, 0.1, 0.03)],
  box(0.82, 0.92, 0.02, 0, 0, 0.0),
);
// Park bench: wooden slats (group 0) on iron legs (group 1); the sitter faces +z.
const BENCH = parts(
  [...[-0.14, 0, 0.14].map((z) => box(1.2, 0.04, 0.11, 0, 0.42, z)), box(1.2, 0.1, 0.035, 0, 0.62, -0.23), box(1.2, 0.1, 0.035, 0, 0.78, -0.24)],
  [...[-0.5, 0.5].flatMap((x) => [box(0.05, 0.4, 0.42, x, 0.2, 0), box(0.05, 0.5, 0.05, x, 0.62, -0.25)])],
);
// Street lamp: iron post (group 0), warm lantern (group 1).
const LAMP = parts(
  [new THREE.CylinderGeometry(0.12, 0.15, 0.22, 10).translate(0, 0.11, 0), new THREE.CylinderGeometry(0.058, 0.082, 2.2, 8).translate(0, 1.2, 0),
    new THREE.CylinderGeometry(0.164, 0.128, 0.083, 8).translate(0, 2.3, 0), new THREE.ConeGeometry(0.32, 0.235, 6).rotateY(Math.PI / 4).translate(0, 2.68, 0)],
  new THREE.CylinderGeometry(0.2, 0.134, 0.365, 6).translate(0, 2.435, 0),
);

function mesh(geo, material, [x, y, z], [sx, sy, sz] = [1, 1, 1], parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent?.add(m);
  return m;
}
// Batch fixed pieces within their owner. Named props, instanced foliage, signs and
// movers retain their identity for picking, model swaps and animation.
function batchScenery(group) {
  const batches = new Map();
  for (const part of group.children) {
    if (!part.isMesh || part.isInstancedMesh || part.name || part.children.length ||
        Array.isArray(part.material) || part.material.transparent) continue;
    if (!batches.has(part.material)) batches.set(part.material, []);
    batches.get(part.material).push(part);
  }
  for (const [material, pieces] of batches) {
    if (pieces.length < 2) continue;
    const geometries = pieces.map((part) => {
      part.updateMatrix();
      const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      return geometry.applyMatrix4(part.matrix);
    });
    const geometry = mergeGeometries(geometries);
    if (geometry) {
      group.remove(...pieces);
      group.add(new THREE.Mesh(geometry, material));
    }
  }
}
// A flat slab whose top sits at height `top`.
const slab = (material, x, z, w, d, top, parent, t = 0.04) => mesh(BOX, material, [x, top - t / 2, z], [w, t, d], parent);

/**
 * One InstancedMesh for many copies. item: [x, y, z, sx, sy, sz, rotY = 0, color?]
 */
function instanced(geo, material, items, name) {
  const im = new THREE.InstancedMesh(geo, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  items.forEach(([x, y, z, sx, sy, sz, r = 0, c], i) => {
    im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, r), new THREE.Vector3(sx, sy, sz)));
    if (c) im.setColorAt(i, col.set(c));
  });
  if (name) im.name = name;
  return im;
}

// Soft sprites keep the light around its source and batch all street lamps into one draw.
let glowTexture;
function lightHalos(positions, color, size, opacity) {
  if (!glowTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
    gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.13)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    glowTexture = new THREE.CanvasTexture(canvas);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color, size, opacity, map: glowTexture, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return new THREE.Points(geometry, material);
}

// Deterministic pseudo-random in [0, 1).
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pick = (list, i) => list[Math.floor(rnd(i) * list.length)];

// --- Signs: every Place's name drawn on one canvas (texture atlas), one offset view per Place.
let signAtlas;
function signMaterial(place) {
  const rows = PLACES.length, rowH = 128;
  if (!signAtlas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = rows * rowH;
    const g = c.getContext('2d');
    PLACES.forEach((p, i) => {
      const y = i * rowH;
      g.fillStyle = p.id === 'park' ? '#b37537' : '#fff8eb'; g.fillRect(0, y, 512, rowH);
      g.fillStyle = p.id === 'park' ? '#b37537' : p.color;
      g.beginPath(); g.roundRect(0, y, 512, rowH, 20); g.fill();
      g.fillStyle = p.id === 'park' ? '#f5ca84' : '#fffbf1';
      g.beginPath(); g.roundRect(9, y + 9, 494, rowH - 18, 14); g.fill();
      g.fillStyle = '#2e3236';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let size = 76;
      const name = p.name.toUpperCase();
      do g.font = `800 ${size--}px system-ui, sans-serif`; while (g.measureText(name).width > 466);
      g.fillText(name, 256, y + rowH / 2 + 4);
    });
    signAtlas = new THREE.CanvasTexture(c);
    signAtlas.colorSpace = THREE.SRGBColorSpace;
    signAtlas.anisotropy = 4;
  }
  const map = signAtlas.clone(); // clones share the image: one upload for all signs
  const i = PLACES.indexOf(place);
  map.repeat.set(1, 1 / rows);
  map.offset.set(0, 1 - (i + 1) / rows);
  return new MatteMaterial({
    map, roughness: 0.95, emissiveMap: map, emissive: '#fff1d6', emissiveIntensity: 0,
  }, [0.03, 0.15, 3, 0]);
}

const awningMats = new Map();
function awningMaterial(color) {
  if (!awningMats.has(color)) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 4;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#efe9dc' : color; g.fillRect(i * 8, 0, 8, 4); }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    awningMats.set(color, new MatteMaterial({ map, roughness: 0.95, metalness: 0 }, [0.06, 0.6, 9, 0]));
  }
  return awningMats.get(color);
}

// Gable roof of overlapping tile courses; ridge along x, slopes towards ±z. One merged geometry per size.
const roofs = new Map();
function tiledRoof(w, d, rh, oh = 0.35) {
  const key = [w, d, rh].join();
  if (roofs.has(key)) return roofs.get(key);
  const half = d / 2 + oh, L = Math.hypot(half, rh), a = Math.atan2(rh, half);
  const n = Math.max(4, Math.round(L / 0.3));
  const rows = [];
  for (const s of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) / n) * L;
      const g = new THREE.BoxGeometry(w + 2 * oh, 0.06, (L / n) * 1.35);
      g.rotateX(s > 0 ? a + 0.07 : Math.PI - a - 0.07);
      g.translate(0, rh - Math.sin(a) * t + 0.06, s * Math.cos(a) * t);
      rows.push(g);
    }
  }
  const ridge = new THREE.BoxGeometry(w + 2 * oh + 0.05, 0.18, 0.18).rotateX(Math.PI / 4).translate(0, rh + 0.1, 0);
  const geo = merge([...rows, ridge]);
  roofs.set(key, geo);
  return geo;
}

// --- One Place = one group at its map position
function placeGroup(place, y) {
  const g = new THREE.Group();
  g.name = `place:${place.id}`; // never a prop name; find buildings via city.buildings / userData.placeId
  g.userData.placeId = place.id;
  g.position.set(place.pos.x, y, place.pos.z);
  return g;
}

// Group the four edges and both labelled faces into just two draws per sign.
const SIGN_BOARD = BOX.clone();
SIGN_BOARD.clearGroups();
SIGN_BOARD.addGroup(0, 24, 0);
SIGN_BOARD.addGroup(24, 12, 1);
function addSign(g, place, w, y, z) {
  const trimM = matte(C.trim, { vary: 0.03, bump: 0.2 });
  const sm = signMaterial(place);
  mesh(SIGN_BOARD, [trimM, sm], [0, y, z], [w, w / 4, 0.08], g).name = N.SIGN;
}

// White picket: a slat with a pointed top, base at y=0.
const PICKET = merge([box(0.08, 0.42, 0.03, 0, 0.21, 0), new THREE.ConeGeometry(0.057, 0.1, 4).rotateY(Math.PI / 4).translate(0, 0.47, 0)]);
const fenceWhite = () => matte('#f1ece1', { vary: 0.04, bump: 0.2 });

function buildPlace(place) {
  if (place.id === 'park') return buildPark(place);
  const s = STYLE[place.id];
  const g = placeGroup(place, PLOT);

  const body = matte(s.wallColor ?? place.color, { rough: 0.98, vary: 0.12, bump: 0, scale: 5 });
  const trim = matte(C.trim, { vary: 0.03, bump: 0.2 });
  const stone = matte(C.stone, { vary: 0.08, bump: 0.7, scale: 5 });
  const wood = matte(C.wood, { pattern: 'planks', vary: 0.1 });
  const glass = windowGlass(); // glossy enough to catch the sky
  const front = s.d / 2;

  // Body on a stone base course, corner pilasters, cornice and string courses between floors.
  mesh(rbox(s.w, s.h, s.d, 0.06), body, [0, s.h / 2, 0], undefined, g);
  mesh(rbox(s.w + 0.14, 0.42, s.d + 0.14, 0.05), stone, [0, 0.21, 0], undefined, g);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    mesh(rbox(0.26, s.h, 0.26, 0.04), trim, [x * (s.w / 2), s.h / 2, z * (s.d / 2)], undefined, g);
  }
  for (let y = 2.3; y < s.h - 0.8; y += 1.5) mesh(rbox(s.w + 0.08, 0.09, s.d + 0.08, 0.03), trim, [0, y - 0.3, 0], undefined, g);
  mesh(rbox(s.w + 0.3, 0.2, s.d + 0.3, 0.06), trim, [0, s.h, 0], undefined, g);

  // A shallow stoop and double doors give each street frontage a visible entrance.
  const frame = matte(s.cup ? '#83452e' : '#34568a');
  const handle = matte('#ffbd42', { rough: 0.36 });
  for (let i = 0; i < 3; i++) {
    const depth = 1 - i * 0.28;
    mesh(rbox(2.19 - i * 0.17, 0.112, depth, 0.025), stone, [0, 0.056 + i * 0.11, front + depth / 2], undefined, g);
  }
  const doorY = s.awning ? 2.05 : 2.54;
  mesh(rbox(1.7, doorY, 0.17), trim, [0, doorY / 2, front + 0.04], undefined, g);
  mesh(rbox(1.52, doorY - 0.13, 0.11), frame, [0, doorY / 2, front + 0.128], undefined, g);
  for (const d of [-1, 1]) {
    mesh(rbox(0.626, doorY - 0.62, 0.055, 0.022), s.cup ? wood : glass, [d * 0.36, doorY / 2 + 0.128, front + 0.186], undefined, g);
    mesh(rbox(0.052, 0.28, 0.078, 0.02), handle, [d * 0.115, 1.13, front + 0.25], undefined, g);
  }
  if (!s.awning) mesh(rbox(1.96, 0.16, 0.55), trim, [0, doorY, front + 0.26], undefined, g);

  // Windows on all four sides: one instanced frame mesh and one pane mesh per building.
  const wins = [];
  const shopfront = s.awning;
  const row = (len, y0, place) => {
    const cols = Math.max(1, Math.floor(len / 1.5));
    for (let y = y0; y < s.h - 0.75; y += 1.5) {
      for (let c = 0; c < cols; c++) place((c - (cols - 1) / 2) * (len / cols), y);
    }
  };
  if (!shopfront) {
    for (const d of [-1, 1]) {
      for (const y of s.book ? [1.52] : [1.32, 3.12]) wins.push([d * (s.w / 2 - 1.09), y, front, 0]);
    }
  }
  row(s.w - 0.4, 1.3, (x, y) => wins.push([x, y, -front, Math.PI]));
  for (const side of [1, -1]) row(s.d - 0.4, 1.3, (z, y) => wins.push([side * (s.w / 2), y, -z * side, side * Math.PI / 2]));
  const items = wins.map(([x, y, z, r]) => [x, y, z, r === 0 ? 1.32 : 1, r === 0 ? 1.22 : 1, 1, r]);
  if (items.length) g.add(instanced(WINDOW, [trim, glass], items));

  if (shopfront) {
    // Display windows either side of the door.
    const half = (s.w - 1.6) / 2;
    for (const side of [-1, 1]) {
      const x = side * (0.8 + half / 2);
      mesh(rbox(half - 0.3, 1.25, 0.06, 0.02), glass, [x, 1.25, front + 0.01], undefined, g);
      mesh(rbox(half - 0.14, 0.12, 0.14, 0.03), trim, [x, 0.6, front + 0.05], undefined, g);
      mesh(rbox(half - 0.14, 0.1, 0.1, 0.03), trim, [x, 1.92, front + 0.04], undefined, g);
      mesh(BOX, trim, [x, 1.25, front + 0.04], [0.05, 1.25, 0.05], g);
    }
    // Striped awning with a front valance.
    const a = new THREE.Group();
    a.position.set(0, Math.min(s.h - 1.3, 2.55), front + 0.05);
    a.rotation.x = 0.42;
    const cloth = awningMaterial(place.color);
    mesh(BOX, [trim, trim, cloth, trim, trim, trim], [0, 0, 0.62], [s.w * 0.9, 0.04, 1.25], a);
    const span = s.w * 0.9 / 8;
    const scallop = new THREE.CylinderGeometry(span / 2, span / 2, 0.08, 16, 1, false, Math.PI / 2, Math.PI)
      .rotateX(-Math.PI / 2).scale(1, 0.72, 1).rotateX(-0.42);
    const awning = [];
    for (let i = 0; i < 8; i++) awning.push([(i - 3.5) * span, 0, 1.23, 1, 1, 1, 0, i % 2 ? '#fff5df' : place.color]);
    a.add(instanced(scallop, matte('#ffffff'), awning));
    g.add(a);
  }

  const roofMat = matte(s.roofColor ?? C.roofTile, { pattern: 'tiles', vary: 0.04, bump: 0, scale: 3 });
  const rh = Math.min(1.8, s.d * 0.36);
  if (s.roof === 'gable') {
    mesh(PRISM, body, [0, s.h + 0.1, 0], [s.w, rh, s.d], g);
    mesh(tiledRoof(s.w, s.d, rh), roofMat, [0, s.h + 0.1, 0], undefined, g);
  } else {
    mesh(rbox(s.w + 0.48, 0.29, s.d + 0.48, 0.09), roofMat, [0, s.h + 0.23, 0], undefined, g);
    mesh(rbox(s.w, 0.16, s.d, 0.07), roofMat, [0, s.h + 0.435, 0], undefined, g);
  }
  const dark = matte('#3a3532', { vary: 0.03, bump: 0.1 });
  if (s.clock) {
    // Little clock tower astride the ridge, face to the front.
    const y0 = s.h + 0.45 + rh;
    mesh(rbox(1.57, 2.09, 1.4, 0.05), body, [0, y0 - 0.25, 0], undefined, g);
    mesh(rbox(1.6, 0.14, 1.6, 0.04), trim, [0, y0 + 0.8, 0], undefined, g);
    mesh(new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4), roofMat, [0, y0 + 1.3, 0], [1.15, 0.9, 1.15], g);
    mesh(CYL, trim, [0, y0 + 0.1, 0.72], [0.62, 0.06, 0.62], g).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(0.615, 0.044, 6, 40), dark, [0, y0 + 0.1, 0.75], undefined, g);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      mesh(BOX, dark, [0.492 * Math.sin(a), y0 + 0.1 + 0.492 * Math.cos(a), 0.76], [0.047, 0.089, 0.02], g).rotation.z = -a;
    }
    mesh(BOX, dark, [0, y0 + 0.25, 0.77], [0.06, 0.32, 0.02], g);
    mesh(BOX, dark, [0.1, y0 + 0.1, 0.77], [0.24, 0.05, 0.02], g);
  }
  if (s.cross) {
    const red = matte('#b7473f', { vary: 0.04, bump: 0.2 });
    mesh(rbox(2.54, 2.35, 0.68, 0.12), trim, [0, s.h + 0.77, front - 0.23], undefined, g);
    mesh(rbox(0.56, 1.68, 0.2), red, [0, s.h + 0.83, front + 0.17], undefined, g);
    mesh(rbox(1.68, 0.56, 0.2), red, [0, s.h + 0.83, front + 0.18], undefined, g);
  }
  if (s.book) {
    // An open book on the roof, with a folded spine and ink strokes on each page.
    const page = matte('#fff5dd');
    for (const d of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(d * 0.62, s.h + 1.42, 1.76);
      leaf.rotation.set(-0.53, -d * 0.17, d * 0.12);
      mesh(rbox(1.29, 1.69, 0.16), wood, [0, 0, 0], undefined, leaf);
      mesh(rbox(1.21, 1.58, 0.105), page, [0, 0, 0.1], undefined, leaf);
      for (let i = 0; i < 4; i++) mesh(BOX, wood, [0, 0.48 - i * 0.313, 0.158], [0.82, 0.04, 0.016], leaf);
      batchScenery(leaf);
      g.add(leaf);
    }
  }
  if (s.cup) {
    // Coffee cup on its saucer, sitting on the ridge.
    const y0 = s.h + 0.1 + rh + 0.1;
    const cup = matte('#f3eee3', { vary: 0.03, bump: 0.1 });
    mesh(CYL, cup, [0, y0, 0], [0.93, 0.09, 0.93], g);
    mesh(new THREE.CylinderGeometry(0.72, 0.47, 0.94, 32), cup, [0, y0 + 0.51, 0], undefined, g);
    mesh(CYL, matte('#5a3a28', { vary: 0.05 }), [0, y0 + 0.99, 0], [0.66, 0.02, 0.66], g);
    mesh(new THREE.TorusGeometry(0.286, 0.08, 8, 20), cup, [0.696, y0 + 0.55, 0], undefined, g);
  }

  if (place.id === 'supermarket') {
    const fruit = [];
    for (const side of [-1, 1]) {
      const x = side * 2.2;
      mesh(rbox(1.7, 0.54, 0.82), wood, [x, 0.27, front + 0.56], undefined, g);
      for (let i = 0; i < 10; i++) {
        fruit.push([x - 0.62 + (i % 5) * 0.31, 0.59, front + 0.39 + Math.floor(i / 5) * 0.33,
          0.19, 0.17, 0.19, i, side < 0 ? '#e68530' : '#8ab746']);
      }
    }
    g.add(instanced(ROCK, matte('#ffffff'), fruit));
  }
  addSign(g, place, Math.min(s.w * 0.9, s.awning ? 6.52 : 5.45), s.h - 0.59, front + 0.245);
  return g;
}

// Three glazed bowls with rolled stone rims, a finial and falling water jets.
function fountain() {
  const f = new THREE.Group();
  f.name = N.FOUNTAIN;
  const china = matte('#e5f4ff', { vary: 0.035, bump: 0.15 });
  const tile = matte('#52a9d6', { vary: 0.045, bump: 0.1 });
  const water = waterMaterial();
  const profile = (points, material) => {
    const curve = points.map(([r, y]) => new THREE.Vector2(r, y));
    mesh(new THREE.LatheGeometry(curve, 56), material, [0, 0, 0], undefined, f);
  };
  profile([[0, 0], [2.06, 0], [2.06, 0.2], [1.95, 0.31], [2, 0.52], [2.1, 0.61], [2.1, 0.71], [1.91, 0.71], [1.89, 0.58]], china);
  profile([[1.96, 0.28], [2.02, 0.5], [2.08, 0.55]], tile);
  profile([[0.64, 0.59], [0.66, 0.75], [0.44, 0.87], [0.34, 1.2], [0.52, 1.36], [1.18, 1.51], [1.29, 1.76],
    [1.15, 1.76], [1.14, 1.65]], china);
  profile([[0.35, 1.65], [0.36, 1.85], [0.23, 1.97], [0.21, 2.32], [0.72, 2.51], [0.78, 2.71], [0.66, 2.71], [0.64, 2.56]], china);
  for (const [r, y] of [[2, 0.71], [1.22, 1.76], [0.72, 2.71]]) {
    mesh(new THREE.TorusGeometry(r, 0.082, 8, 56).rotateX(Math.PI / 2), china, [0, y, 0], undefined, f);
    mesh(new THREE.CylinderGeometry(r - 0.06, r - 0.06, 0.06, 56), water, [0, y - 0.078, 0], undefined, f);
  }
  const streams = [];
  for (const [r, y, end, bottom, count] of [[1.22, 1.76, 1.7, 0.62, 10], [0.71, 2.71, 0.99, 1.68, 6]]) {
    for (let i = 0; i < count; i++) {
      const a = (i + 0.5) * Math.PI * 2 / count;
      const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(r - 0.15, y - 0.05, 0),
        new THREE.Vector3(end - 0.05, y + 0.58, 0), new THREE.Vector3(end, bottom, 0));
      streams.push(new THREE.TubeGeometry(arc, 12, 0.033, 5).rotateY(a));
      streams.push(new THREE.TorusGeometry(0.115, 0.019, 5, 12).rotateX(Math.PI / 2).translate(end, bottom + 0.045, 0).rotateY(a));
    }
  }
  const spray = new THREE.MeshStandardMaterial({ color: '#89e5ff', roughness: 0.12, metalness: 0.08 });
  mesh(mergeGeometries(streams), spray, [0, 0, 0], undefined, f);
  profile([[0.13, 2.6], [0.09, 3.05], [0.17, 3.34], [0.14, 3.51], [0, 3.67]], water);
  batchScenery(f);
  return f;
}

function buildPark(place) {
  const g = placeGroup(place, 0);
  const R = PARK_R, TOP = 0.38;
  const curb = matte('#edce9c', { vary: 0.08, bump: 0.4, scale: 6 });
  const pavers = matte('#f6d9a4', { pattern: 'pavers', vary: 0.08, bump: 0.6 });
  const wood = matte('#b77943', { pattern: 'planks', vary: 0.12 });
  const iron = matte(C.iron, { rough: 0.6, vary: 0.03, bump: 0.1 });
  mesh(annulus(R - 0.22, R, TOP + 0.025), curb, [0, 0, 0], undefined, g);
  mesh(new THREE.CylinderGeometry(R - 0.19, R - 0.19, TOP, 96), matte('#9ac448', { vary: 0.12 }), [0, TOP / 2, 0], undefined, g);
  mesh(annulus(2.84, 3.68, TOP + 0.025), pavers, [0, 0, FOUNTAIN_Z], undefined, g);
  mesh(annulus(2.08, 2.82, TOP + 0.24), wood, [0, 0, FOUNTAIN_Z], undefined, g);
  slab(pavers, 0, 4.08, 1.56, 3.25, TOP + 0.035, g, 0.05);
  const f = fountain();
  f.position.set(0, TOP + 0.2, FOUNTAIN_Z);
  g.add(f);

  const bushes = [], flowers = [], posts = [], rails = [];
  const n = 36, ring = R - 0.33;
  for (let i = 2; i <= n - 2; i++) {
    const a = i * Math.PI * 2 / n;
    posts.push([ring * Math.sin(a), TOP, ring * Math.cos(a), 2.9, 1.98, 3, a]);
    if (i === n - 2) continue;
    const mid = a + Math.PI / n;
    for (const y of [0.28, 0.66]) rails.push([(ring - 0.05) * Math.sin(mid), TOP + y, (ring - 0.05) * Math.cos(mid), 0.98, 0.122, 0.075, mid]);
  }
  g.add(instanced(PICKET, fenceWhite(), posts, 'park-fence'));
  g.add(instanced(BOX, fenceWhite(), rails, 'park-rails'));
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    const s = 0.67 + 0.23 * rnd(i + 92);
    bushes.push([2.48 * Math.sin(a), TOP + 0.22, FOUNTAIN_Z + 2.48 * Math.cos(a), s, s, s, a, pick(BUSH_GREENS, i)]);
  }
  for (let i = 0; i < 44; i++) {
    const a = i * Math.PI / 22;
    if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue;
    const s = 0.58 + 0.52 * rnd(i + 6);
    const x = Math.sin(a) * 4.98, z = Math.cos(a) * 4.98;
    bushes.push([x, TOP, z, s, s, s, a, pick(GREENS, i + 15)]);
    for (let k = -1; k <= 1; k++) {
      flowers.push([x + k * 0.18, TOP + s * (0.602 - Math.abs(k) * 0.081), z + 0.26 * s,
        1.3, 1.3, 1.3, k * 0.44, pick(FLOWERS, i + k)]);
    }
  }
  g.add(instanced(shrub, paper, bushes, 'park-bushes'));
  g.add(instanced(BLOSSOM, matte('#ffffff'), flowers, 'flowers'));
  g.add(instanced(ROCK, matte('#ffdb53'), flowers.map(([x, y, z]) => [x, y + 0.02, z + 0.024, 0.054, 0.054, 0.054]), 'pollen'));
  g.add(instanced(BENCH, [wood, iron], [-1, 1].map(d => [d * 2.34, TOP, 2.85, 1.46, 1.22, 1.32, -d * 0.85]), 'benches'));
  for (const x of [-1.57, 1.57]) mesh(BOX, wood, [x, TOP + 0.77, R - 0.68], [0.14, 1.54, 0.14], g);
  addSign(g, place, 4.65, TOP + 1.65, R - 0.55);
  return g;
}

// Flat ring (sidewalk, curb): from radius r0 to r1, h high, base at y=0.
const annulus = (r0, r1, h) => {
  const s = new THREE.Shape().absarc(0, 0, r1, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, Math.PI * 2, true));
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 64 }).rotateX(-Math.PI / 2);
};

// --- Scenery: plinth, plots, connected roads, markings, planting, furniture, skyline
function buildScenery(root) {
  const W = MAP.width, D = MAP.depth;
  const iron = matte(C.iron, { rough: 0.6, vary: 0.03, bump: 0.1 });
  const wood = matte('#b87842', { pattern: 'planks', vary: 0.12 });
  const buildingsOnly = PLACES.filter((p) => p.id !== 'park');

  // Draw the large ground layers last, top to bottom. Depth testing can then
  // reject fragments already covered by buildings, trees or the road.
  // Exhibition plinth: walnut base on a darker foot, the model board on top.
  mesh(rbox(W + 0.6, 1.4, D + 0.6, 0.12), matte(C.plinth, { pattern: 'planks', vary: 0.12, bump: 0.4, scale: 3 }), [0, -0.72, 0], undefined, root).renderOrder = 3;
  mesh(rbox(W + 1.6, 0.35, D + 1.6, 0.1), matte('#996f49', { vary: 0.06 }), [0, -1.55, 0], undefined, root).renderOrder = 4;
  buildStreets(root, instanced, BOX);

  // The timber base has a planted lip on the near side of the boulevard.
  const pickets = [], rails = [];
  for (const d of [-1, 1]) {
    for (let x = 10; x <= 19.6; x += 0.78) pickets.push([d * x, PLOT, 17.72, 3.4, 1.8, 3.4]);
    for (const y of [0.24, 0.56]) rails.push([d * 14.78, PLOT + y, 17.69, 9.6, 0.105, 0.08]);
  }
  root.add(instanced(PICKET, fenceWhite(), pickets, 'front-fence'));
  root.add(instanced(BOX, fenceWhite(), rails, 'rails'));

  // Groups of street trees flank the facades rather than masking them.
  const spots = [], lawns = [];
  for (const d of [-1, 1]) {
    for (const [x, z, s] of [
      [18.55, -15, 1.85], [17, -16.4, 1.46], [7.8, -15.2, 1.62], [6.1, -12.8, 1.2],
      [18.6, -10.6, 1.36],
      [18.25, 4.3, 1.55], [17.95, 0.5, 1.13], [12.85, 0.48, 0.66], [18.55, 8.9, 1.18], [8.65, 7.7, 0.8],
    ]) spots.push([x * d, z, s]);
    for (const [x, z, w, l] of [[13, -15.97, 13.9, 3.95], [18.76, -12.32, 2.32, 8.2], [6.72, -13.5, 4.15, 6.18],
      [18.47, 7.85, 2.84, 9.25], [17.9, 0.55, 2.54, 3.29], [12.75, 0.55, 2.86, 3.29], [13.8, 3.93, 7.38, 3.15],
      [8.32, 9.6, 2.68, 3.35]]) lawns.push([d * x, PLOT, z, w, 0.09, l]);
  }
  root.add(instanced(rbox(1, 1, 1, 0.08), matte('#97be4c',{vary:0.15, bump:0.8}), lawns, 'lawns'));
  const trees = spots.map(([x, z, s], i) => [
    x, PLOT, z, s * (0.83 + 0.24 * rnd(i + 6)), s * (0.91 + 0.19 * rnd(i)), s,
    -Math.sign(x) * (0.08 + 0.4 * rnd(i + 50)),
  ]);
  root.add(instanced(trunk, paper, trees.map(t => [...t, '#815039']), N.TREE_TRUNKS));
  root.add(instanced(crown, paper, trees.map((t, i) => [...t, pick(GREENS, i + 7)]), N.TREES));

  // Bushes with flowers at each building's front corners and under the groves.
  const bushes = [], flowers = [];
  const bush = (x, y0, z, s, i) => {
    bushes.push([x, y0, z, s, s * (0.8 + 0.3 * rnd(i)), s, rnd(i) - 0.5, pick(BUSH_GREENS, i)]);
    for (let k = 0; k < 4; k++) {
      const a = rnd(i * 7 + k) * 6.28, r = 0.45 * s + 0.15 * rnd(i + k);
      flowers.push([x + Math.cos(a) * r, y0 + 0.06, z + Math.sin(a) * r, 1, 1, 1, 0, pick(FLOWERS, i * 3 + k)]);
    }
  };
  let bi = 0;
  for (const [x, z, size] of spots) {
    bush(x + Math.sign(x) * size * 0.33, PLOT, z + size * 0.25, size * 0.56, bi++);
  }
  for (const p of buildingsOnly) {
    const s = STYLE[p.id];
    for (const side of [-1, 1]) bush(p.pos.x + side * (s.w / 2 + 0.6), PLOT, p.pos.z + s.d / 2 - 0.4, 0.7, bi++);
  }
  for (const d of [-1, 1]) {
    for (const [x, z] of [[18.8, 17.1], [17, 17.3], [12.3, 17.1], [10.2, 17.3], [8.8, 17.25], [1.35, 11.2], [0.45, 11.35],
      [17.62, -10.5], [16.8, -10.94], [10.28, -10.81], [9.42, -10.66],
      [17.8, -0.44], [13.14, -0.5], [12.01, 0.09], [12.54, 1.56], [6.45, -11.15], [5.26, -11.1], [17.7, 11.5], [18.7, 11.4], [8.05, 8.8]]) {
      bush(d * x, PLOT, z, 0.84 + rnd(bi) * 0.63, bi++);
    }
  }
  root.add(instanced(shrub, paper, bushes, 'bushes'));
  root.add(instanced(BLOSSOM, matte('#ffffff', { vary: 0.08, bump: 0.3, rough: 0.8 }), flowers, 'flowers'));

  // Street furniture: library bench, cafe terrace (parasol table, two chairs) and chalkboard.
  const lib = PLACES.find((p) => p.id === 'library'), cafe = PLACES.find((p) => p.id === 'cafe');
  const benches = [[lib.pos.x - 2, PLOT, lib.pos.z + STYLE.library.d / 2 + 0.8, 1.58, 1.36, 1.4, 0]];
  for (const d of [-1, 1]) {
    benches.push([d * 12.8, PLOT, 2.44, 1.56, 1.28, 1.31, 0],
      [d * 17.88, PLOT, -1.49, 1.56, 1.28, 1.31, Math.PI]);
  }
  root.add(instanced(BENCH, [wood, iron], benches, 'benches'));
  const cf = STYLE.cafe, tx = cafe.pos.x - cf.w / 2 - 0.45, tz = cafe.pos.z + cf.d / 2 + 0.6;
  const cream = matte('#f3eee3', { vary: 0.03, bump: 0.1 });
  mesh(CYL, iron, [tx, PLOT + 0.35, tz], [0.04, 0.7, 0.04], root);
  mesh(CYL, cream, [tx, PLOT + 0.72, tz], [0.42, 0.04, 0.42], root);
  mesh(CYL, iron, [tx, PLOT + 1.2, tz], [0.03, 1.0, 0.03], root);
  mesh(CONE8, awningMaterial(cafe.color), [tx, PLOT + 2.02, tz], [1.26, 0.53, 1.26], root);
  for (const side of [-1, 1]) {
    const cx = tx + side * 0.7;
    mesh(rbox(0.4, 0.05, 0.4, 0.02), wood, [cx, PLOT + 0.45, tz], undefined, root);
    mesh(rbox(0.05, 0.45, 0.4, 0.02), wood, [cx + side * 0.18, PLOT + 0.68, tz], undefined, root);
    for (const [lx, lz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) mesh(BOX, iron, [cx + lx, PLOT + 0.22, tz + lz], [0.03, 0.45, 0.03], root);
  }
  const board = new THREE.Group();
  board.position.set(cafe.pos.x + 1.6, PLOT, cafe.pos.z + cf.d / 2 + 0.85);
  board.rotation.y = -0.3;
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.rotation.x = side * 0.22;
    mesh(rbox(0.6, 0.85, 0.04, 0.02), wood, [0, 0.44, side * 0.03], undefined, leaf);
    mesh(BOX, matte('#2f3a34', { vary: 0.05, bump: 0.2 }), [0, 0.47, side * 0.055], [0.48, 0.65, 0.01], leaf);
    board.add(leaf);
  }
  const chalk = [];
  for (let i = 0; i < 5; i++) chalk.push([0, 0.68 - i * 0.11, 0.061, i === 0 ? 0.3 : 0.21 + 0.16 * rnd(i), 0.024, 0.01]);
  board.children[1].add(instanced(BOX, cream, chalk));
  board.scale.setScalar(1.33);
  root.add(board);

  const lamps = [];
  for (const d of [-1, 1]) {
    for (const [x, z] of [[5.5, -9.94], [17.6, -7.58], [10.1, -7.79], [7.18, 11.9], [18.86, 11.98]]) {
      lamps.push([d * x, PLOT, z, 1.32, 1.22, 1.32]);
    }
  }
  const lantern = matte('#fff7cd', { rough: 0.5, vary: 0, bump: 0, emissive: '#ffcf65', emissiveIntensity: 0 });
  root.add(instanced(LAMP, [iron, lantern], lamps, 'lamps'));
  const illuminate = bakeStreetLights(lamps);
  // PointsMaterial scales by half the viewport height, without the camera's FOV.
  const halos = lightHalos(lamps.flatMap(([x, y, z, , sy]) => [x, y + 2.435 * sy, z]), '#ffb134', 12.8, .9);
  halos.name = 'street-halos';
  root.add(halos);

  // Skyline backdrop: flat cardboard towers in blues and greys along the back edge, windows on the front row.
  const towers = [], windows = [];
  const zb = -D / 2 + 0.1;
  for (const [layer, z, hMin, hVar, cols] of [[0, zb, 6.2, 5.7, SKY_BACK], [1, zb + 0.3, 3, 2.5, SKY_FRONT]]) {
    let x = -W / 2 + 0.2, i = layer * 40;
    while (x < W / 2 - 0.5) {
      const w = Math.min(1.8 + 1.8 * rnd(i), W / 2 - 0.2 - x), h = hMin + hVar * rnd(i + 17);
      towers.push([x + w / 2, h / 2, z, w, h, 0.1, 0, pick(cols, i)]);
      for (let wy = 0.9; wy < h - 0.5; wy += 0.8) {
        for (let wx = -w / 2 + 0.45; wx < w / 2 - 0.3; wx += 0.6) windows.push([x + w / 2 + wx, wy, z + 0.06, 0.28, 0.4, 0.02]);
      }
      x += w + (layer ? 0.4 + 0.6 * rnd(i + 5) : 0.05);
      i++;
    }
  }
  root.add(instanced(BOX, matte('#ffffff', { vary: 0.05, bump: 0.2, scale: 3 }), towers, 'skyline'));
  root.add(instanced(BOX, matte('#e6ecef', { vary: 0.04, bump: 0.1, emissive: '#ffc777', emissiveIntensity: 0 }), windows, 'skyline-windows'));

  return night => {
    illuminate(night);
    lantern.emissiveIntensity = night ? 5 : 0;
    halos.visible = night;
  };
}
const SKY_BACK = ['#729bc9', '#98bad6', '#8eaac9', '#7299c0'];
const SKY_FRONT = ['#7f98b2', '#8e9aa6', '#6f8aa6', '#9aa7b3', '#86a0b8'];
const GREENS = ['#639d50', '#abbd49', '#238364', '#c4ce52', '#498e55'];
const BUSH_GREENS = ['#428949', '#79a944', '#33795b'];
const FLOWERS = ['#e76e85', '#fff0d2', '#af70c1', '#efb83f', '#f49363'];

// Smallest distance along `dir` from `target` at which every corner is on screen (with a small margin),
// inside the free area: NDC x > free.x0 (menu on the left), y > free.y0 (menu strip at the bottom).
function fitDistance(camera, target, dir, corners, free) {
  const v = new THREE.Vector3();
  const m = 0.03;
  let lo = 5, hi = 400;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    camera.position.copy(target).addScaledVector(dir, mid);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const fits = corners.every((c) => { v.copy(c).project(camera); return v.x > free.x0 + m && v.x < 1 - m && v.y > free.y0 + m && v.y < 1 - m && v.z < 1; });
    if (fits) hi = mid; else lo = mid;
  }
  return hi;
}

/**
 * Mount the city in `container`. Returns null when WebGL is unavailable (the menu still works).
 * @returns {{ scene, camera, renderer, controls, buildings: Map<string, THREE.Object3D>, quality: string, onFrame(fn: (dt:number)=>void): void, setPlaceGlow(id: string|null): void } | null}
 */
export function createCity(container) {
  const quality = pickQuality();
  const Q = QUALITY[quality];
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = Q.shadows > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap; // crisp contact edges; VSM blurred buildings off the ground
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const daySky = daylight();
  let nightSky;
  scene.background = daySky;

  // Low quality uses a constant fill instead of baking the studio and
  // sampling its reflections per pixel, especially costly on mobile GPUs.
  const fill = new THREE.AmbientLight(0xffffff, 1.35);
  if (quality === 'low') {
    scene.add(fill);
  } else {
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.42;
    room.dispose();
    pmrem.dispose();
  }
  const ambient = new THREE.HemisphereLight('#e0efff', '#a6af9f', 0.32);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.8);
  sun.position.set(-28, 21, 10);
  if (Q.shadows) {
    sun.castShadow = true;
    // Only the stationary model casts shadows, drawn once; high quality redraws it for the traffic.
    sun.shadow.autoUpdate = false;
    sun.shadow.needsUpdate = true;
    sun.shadow.mapSize.set(Q.shadows, Q.shadows);
    Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 100 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 1.5; // a narrow penumbra keeps buildings anchored to the ground
  }
  scene.add(sun);

  const setStreetLights = buildScenery(scene);
  batchScenery(scene);
  const buildings = new Map();
  for (const place of PLACES) {
    const b = buildPlace(place);
    batchScenery(b);
    buildings.set(place.id, b);
    scene.add(b);
  }
  const signHalo = lightHalos([0, 0, 0], '#ffd092', 1, 0.42);
  signHalo.visible = false;
  scene.add(signHalo);
  let glowingSign = null;
  if (Q.shadows) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      o.castShadow = !['sidewalks', 'curbs', 'flowers', 'markings', 'skyline-windows'].includes(o.name) && !o.material.transparent;
    });
  }

  // The floating decorations stay out of the cached shadow map and building hit tests.
  const tickSigns = addExhibition(scene, MAP.depth, lightHalos);
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const tickSky = addSky(skyGroup, MAP.depth);
  const skyline = scene.getObjectByName('skyline-windows').material;

  function setNight(night) {
    if (night) nightSky ??= moonlight(container.clientWidth / container.clientHeight);
    scene.background = night ? nightSky : daySky;
    skyGroup.visible = !night;
    sun.color.set(night ? '#92baff' : '#fff1dc');
    sun.intensity = night ? 1.15 : 2.8;
    ambient.color.set(night ? '#a7baff' : '#e0efff');
    ambient.groundColor.set(night ? '#7761a4' : '#a6af9f');
    fill.color.set(night ? '#819dee' : '#ffffff');
    fill.intensity = night ? .75 : 1.35;
    scene.environmentIntensity = night ? .095 : .42;
    windowGlass().emissiveIntensity = night ? 1.45 : 0;
    skyline.emissiveIntensity = night ? .65 : 0;
    setStreetLights(night);
  }
  setNight(document.body.classList.contains('night'));

  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false; // stop at the angle where the drag ends
  controls.enablePan = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.25; // never below the horizon
  controls.minDistance = 14;

  // Contact shading (medium/high): render the scene into a multisampled HDR target whose resolved depth
  // feeds GTAO at half resolution (normals rebuilt from depth, so no second scene pass), then tone map
  // to the screen. Dropped for good if the frame rate stays low at the lowest pixel density.
  let aoOn = Q.ao && renderer.capabilities.isWebGL2;
  let sceneTarget, mixTarget, ao, output;
  if (aoOn) {
    sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, samples: Math.min(4, renderer.capabilities.maxSamples),
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    mixTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    ao = new GTAOPass(scene, camera, 1, 1, { depthTexture: sceneTarget.depthTexture });
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 8 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
    ao.blendIntensity = 0.9;
    output = new OutputPass();
    output.renderToScreen = true;
  }
  const bufferSize = new THREE.Vector2();
  function sizeTargets() {
    if (!aoOn) return;
    renderer.getDrawingBufferSize(bufferSize);
    sceneTarget.setSize(bufferSize.x, bufferSize.y);
    mixTarget.setSize(bufferSize.x, bufferSize.y);
    ao.setSize(Math.max(1, Math.round(bufferSize.x / 2)), Math.max(1, Math.round(bufferSize.y / 2)));
  }
  function dropAo() {
    aoOn = false;
    for (const x of [sceneTarget, mixTarget, ao, output]) x.dispose();
  }
  function draw() {
    if (!aoOn) {
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(sceneTarget);
    renderer.render(scene, camera);
    ao.render(renderer, mixTarget, sceneTarget);
    output.render(renderer, null, mixTarget);
    renderer.setRenderTarget(null);
  }

  // Keep the overview and flights centred in the space beside or above the menu.
  const inset = { left: 0, bottom: 0 };
  let panelOpen = false;
  const menu = document.getElementById('menu');
  let targetInset;
  function measureMenu() {
    const menuRect = menu.getBoundingClientRect();
    const { clientWidth: w, clientHeight: h } = container;
    const out = { left: 0, bottom: 0 };
    if (w > 700) {
      if (menuRect?.width) out.left = Math.min(w * 0.35, menuRect.right);
    } else if (menuRect?.height) out.bottom = Math.min(h * 0.4, h - menuRect.top);
    targetInset = out;
    container.parentElement.style.setProperty('--menu-inset', (w <= 700 ? h - menuRect.top : 0) + 'px');
  }
  function applyOffset() {
    const { clientWidth: w, clientHeight: h } = container;
    const fullW = w + inset.left, fullH = h + inset.bottom;
    camera.aspect = fullW / fullH;
    camera.setViewOffset(fullW, fullH, 0, inset.bottom, w, h);
    camera.updateProjectionMatrix();
  }
  let densityLimit = Q.pixelRatio, slowFrames = 0;
  function sizeBuffers() {
    const { clientWidth: w, clientHeight: h } = container;
    // Cap supersampling on large displays without stretching a sub-CSS-resolution buffer.
    const pixelBudget = Math.max(1, Math.sqrt(4_000_000 / Math.max(1, w * h)));
    renderer.setDrawingBufferSize(w, h, Math.min(devicePixelRatio, densityLimit, pixelBudget));
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    sizeTargets();
  }
  let needsFraming = false;
  function resize() {
    sizeBuffers();
    if (nightSky) moonlight(container.clientWidth / container.clientHeight, nightSky);
    measureMenu();
    Object.assign(inset, targetInset);
    needsFraming = true;
    applyOffset();
  }
  function easeOffset(dt) {
    let moved = false, k;
    for (const key in inset) {
      const d = targetInset[key] - inset[key];
      if (Math.abs(d) < 0.5) { if (d) { inset[key] = targetInset[key]; moved = true; } continue; }
      k ??= prefersReducedMotion() ? 1 : 1 - Math.exp(-dt * 7);
      inset[key] += d * k;
      moved = true;
    }
    if (moved) applyOffset();
  }
  resize();
  // Frame the whole model: target the board centre, back off until the board and its edge are in view.
  const corners = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-0.6, 4]) corners.push(new THREE.Vector3(x * (MAP.width / 2 + 0.3), y, z * (MAP.depth / 2 + 0.3)));
  corners.push(new THREE.Vector3(0, 16.9, -MAP.depth / 2 - 2), new THREE.Vector3(0, -2, MAP.depth / 2 + 2));
  const target = new THREE.Vector3(0, 3.15, 0);
  const dir = new THREE.Vector3(0, 0.5, 0.92).normalize();
  // Preserve the user's orbit and relative zoom on rotation. Wait for a flight or
  // a walk to return to the overview before reframing the board.
  let overviewDistance;
  function frameOverview() {
    const zoom = overviewDistance ? camera.position.distanceTo(target) / overviewDistance : 1;
    const direction = overviewDistance ? camera.position.clone().sub(target).normalize() : dir;
    const free = { x0: -1 + (2 * inset.left) / container.clientWidth, y0: -1 + (2 * inset.bottom) / container.clientHeight };
    overviewDistance = fitDistance(camera, target, direction, corners, free);
    controls.maxDistance = overviewDistance * 1.3;
    camera.position.copy(target).addScaledVector(direction, overviewDistance * zoom);
    needsFraming = false;
  }
  controls.target.copy(target);
  frameOverview();
  controls.update();
  addEventListener('resize', resize);
  new ResizeObserver(measureMenu).observe(menu);

  // Reuse the high-quality sun map between updates. Vehicles still move at the display rate.
  let lastShadowUpdate = -Infinity, framesSinceShadow = 0;
  const ticks = [tickWater, easeOffset];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let skyTime = 0;
  let lastFrame = null;
  document.addEventListener('visibilitychange', () => {
    lastFrame = null;
  });
  function renderFrame(now) {
    if (document.hidden) return;
    const elapsed = lastFrame === null ? 0 : now - lastFrame;
    lastFrame = now;
    // Keep flights moving on slow devices. Walking and traffic cap their own simulation steps.
    const dt = Math.min(elapsed / 1000, 0.2);
    const density = renderer.getPixelRatio();
    // A single fast frame shouldn't mask sustained stutter. Leave isolated
    // shader compilation stalls alone, then trade pixels for motion on slow GPUs.
    slowFrames = Math.max(0, slowFrames + (elapsed > 35 ? 1 : -1));
    if (slowFrames >= 16) {
      if (density <= 1 && aoOn) dropAo();
      else if (density > 0.75) {
        densityLimit = Math.max(density > 1 ? 1 : 0.75, density - 0.25);
        sizeBuffers();
      }
      slowFrames = 0;
    }
    if (quality === 'high' && ++framesSinceShadow >= 3 && now - lastShadowUpdate >= 90) {
      sun.shadow.needsUpdate = true;
      lastShadowUpdate = now;
      framesSinceShadow = 0;
    }
    // The flight can get closer to an entrance than the normal orbit limits.
    if (needsFraming && controls.enabled && controls.target.distanceToSquared(target) < 1e-6) frameOverview();
    if (controls.enabled) controls.update();
    if (!reducedMotion.matches) {
      skyTime += dt;
      tickSigns(skyTime);
      if (skyGroup.visible) tickSky(skyTime);
    }
    for (const fn of ticks) fn(dt);
    draw();
  }
  renderer.setAnimationLoop(renderFrame);

  return {
    scene, camera, renderer, controls, buildings, quality, setNight,
    setPlaceGlow(id) {
      const sign = buildings.get(id)?.getObjectByName(N.SIGN) ?? null;
      if (sign === glowingSign) return;
      if (glowingSign) glowingSign.material[1].emissiveIntensity = 0;
      glowingSign = sign;
      signHalo.visible = !!sign;
      if (!sign) return;
      sign.material[1].emissiveIntensity = 0.38;
      sign.getWorldPosition(signHalo.position);
      signHalo.position.z += sign.scale.z;
      signHalo.material.size = sign.scale.x * 1.45;
    },
    setLearningOpen(open) {
      if (panelOpen === open) return;
      panelOpen = open;
      lastFrame = null;
      // Stop all frame callbacks (traffic, walking, shadows and rendering).
      renderer.setAnimationLoop(open ? null : renderFrame);
    },
    refreshShadows() { sun.shadow.needsUpdate = true; },
    onFrame: (fn) => ticks.push(fn),
  };
}
