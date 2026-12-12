// The static 3D city (ticket 03), styled as a handcrafted architectural exhibition model.
// Each Place is built from local geometry and tagged with userData.placeId.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { addExhibition } from './exhibition.js';
import { PLACES, MAP, RING } from './places.js';
import * as N from './names.js';
import { matte, MatteMaterial, waterMaterial, tickWater } from './materials.js';
import { prefersReducedMotion } from './dom.js';

// Per-Place block shape. w/d/h = width, depth, height of the main body; it faces +z (the default camera).
// wallColor overrides the Place colour on the walls; roofColor: tiles of a gable roof.
// clock/cross/book/cup: the little sign that says what the building is.
const STYLE = {
  school: { w: 7.5, d: 5, h: 5.2, roof: 'gable', roofColor: '#c04c35', clock: true },
  hospital: { w: 6.5, d: 5, h: 6, roof: 'flat', wallColor: '#ecf3f7', cross: true },
  supermarket: { w: 7.5, d: 5, h: 4, roof: 'gable', roofColor: '#c94a35', wallColor: '#f4d58c', awning: true },
  library: { w: 6.5, d: 5, h: 4.5, roof: 'gable', wallColor: '#fff2d8', roofColor: '#3264ad', book: true },
  cafe: { w: 5.5, d: 4.5, h: 3.8, roof: 'gable', wallColor: '#edb95c', roofColor: '#a25133', awning: true, cup: true },
};
const PLOT = 0.15; // buildings stand on raised pavement plots this high
const PARK_R = RING.r0; // Green Park: the round island inside the ring road
const FOUNTAIN_Z = -1; // fountain towards the back of the island, sign and gate at the front

// --- Palette: soft, paint-like model colours
const C = {
  trim: '#fcf6e9', stone: '#c3c7c8', wood: '#6e4d36', glass: '#55686f', roofTile: '#bf5139',
  flatRoof: '#929ca3', grass: '#68a741', lawn: '#77b748', pave: '#d3d6d4', curb: '#e7e8e5',
  asphalt: '#454b54', paint: '#ffffff', iron: '#3e4441', plinth: '#bc8958', trunk: '#745035',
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

// Foliage: several lumpy spheres merged into one cluster.
function cluster(blobs, detail = 1) {
  const g = merge(blobs.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, detail).translate(x, y, z)));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.07 * Math.sin(x * 7.1 + y * 3.3) * Math.cos(z * 6.7 - y * 2.1);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const smooth = mergeVertices(g); // shared vertices → soft, rounded clumps instead of facets
  smooth.computeVertexNormals();
  return smooth;
}
const CROWN = cluster([[0, 0.15, 0, 0.82], [0.58, -0.15, 0.22, 0.6], [-0.55, -0.1, 0.28, 0.62], [0.08, -0.2, -0.58, 0.62], [-0.25, 0.62, -0.12, 0.58], [0.35, 0.5, 0.35, 0.5]]);
const TRUNK = new THREE.CylinderGeometry(0.65, 1, 1, 7);
const BUSH = cluster([[0, 0.28, 0, 0.4], [0.36, 0.2, 0.1, 0.3], [-0.33, 0.22, 0.06, 0.32], [0.05, 0.2, -0.3, 0.3]]);
const BLOSSOM = new THREE.IcosahedronGeometry(0.07, 0);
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
  [new THREE.CylinderGeometry(0.12, 0.15, 0.22, 10).translate(0, 0.11, 0), new THREE.CylinderGeometry(0.04, 0.06, 2.2, 8).translate(0, 1.2, 0),
    new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).translate(0, 2.3, 0), new THREE.ConeGeometry(0.2, 0.18, 4).rotateY(Math.PI / 4).translate(0, 2.68, 0)],
  box(0.2, 0.3, 0.2, 0, 2.45, 0),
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
      g.fillStyle = p.color;
      g.beginPath(); g.roundRect(0, y, 512, rowH, 20); g.fill();
      g.fillStyle = '#fffbf1';
      g.beginPath(); g.roundRect(9, y + 9, 494, rowH - 18, 14); g.fill();
      g.fillStyle = '#2e3236';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let size = 66;
      const name = p.name.toUpperCase();
      do g.font = `800 ${size--}px system-ui, sans-serif`; while (g.measureText(name).width > 440);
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

// Name sign: a thin board, readable from front and back.
function addSign(g, place, w, y, z) {
  const trimM = matte(C.trim, { vary: 0.03, bump: 0.2 });
  const sm = signMaterial(place);
  mesh(BOX, [trimM, trimM, trimM, trimM, sm, sm], [0, y, z], [w, w / 4, 0.08], g).name = N.SIGN;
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
  const glass = matte(C.glass, { rough: 0.3, vary: 0.02, bump: 0 }); // glossy enough to catch the sky
  const front = s.d / 2;

  // Body on a stone base course, corner pilasters, cornice and string courses between floors.
  mesh(rbox(s.w, s.h, s.d, 0.06), body, [0, s.h / 2, 0], undefined, g);
  mesh(rbox(s.w + 0.14, 0.42, s.d + 0.14, 0.05), stone, [0, 0.21, 0], undefined, g);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    mesh(rbox(0.26, s.h, 0.26, 0.04), trim, [x * (s.w / 2), s.h / 2, z * (s.d / 2)], undefined, g);
  }
  for (let y = 2.3; y < s.h - 0.8; y += 1.5) mesh(rbox(s.w + 0.08, 0.09, s.d + 0.08, 0.03), trim, [0, y - 0.3, 0], undefined, g);
  mesh(rbox(s.w + 0.3, 0.2, s.d + 0.3, 0.06), trim, [0, s.h, 0], undefined, g);

  // Door: stone step, frame, recessed wooden leaf, little hood.
  mesh(rbox(1.7, 0.16, 0.6, 0.04), stone, [0, 0.08, front + 0.3], undefined, g);
  mesh(rbox(1.3, 2.05, 0.1, 0.03), trim, [0, 1.03, front + 0.02], undefined, g);
  mesh(rbox(0.96, 1.8, 0.06, 0.02), wood, [0, 1.0, front + 0.05], undefined, g);
  if (!s.awning) mesh(rbox(1.5, 0.1, 0.45, 0.03), trim, [0, 2.12, front + 0.22], undefined, g);

  // Windows on all four sides: one instanced frame mesh and one pane mesh per building.
  const wins = [];
  const shopfront = s.awning;
  const row = (len, y0, place) => {
    const cols = Math.max(1, Math.floor(len / 1.5));
    for (let y = y0; y < s.h - 0.75; y += 1.5) {
      for (let c = 0; c < cols; c++) place((c - (cols - 1) / 2) * (len / cols), y);
    }
  };
  if (!shopfront) row(s.w - 0.4, 1.3, (x, y) => { if (y > 2.2 || Math.abs(x) > 1.1) wins.push([x, y, front, 0]); });
  row(s.w - 0.4, 1.3, (x, y) => wins.push([x, y, -front, Math.PI]));
  for (const side of [1, -1]) row(s.d - 0.4, 1.3, (z, y) => wins.push([side * (s.w / 2), y, -z * side, side * Math.PI / 2]));
  const items = wins.map(([x, y, z, r]) => [x, y, z, 1, 1, 1, r]);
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
    const valance = mesh(BOX, [trim, trim, trim, trim, cloth, trim], [0, -0.12, 1.24], [s.w * 0.9, 0.24, 0.03], a);
    valance.rotation.x = -0.42;
    g.add(a);
  }

  const roofMat = matte(s.roofColor ?? C.roofTile, { pattern: 'tiles', vary: 0.04, bump: 0, scale: 3 });
  const rh = Math.min(1.8, s.d * 0.36);
  if (s.roof === 'gable') {
    mesh(PRISM, body, [0, s.h + 0.1, 0], [s.w, rh, s.d], g);
    mesh(tiledRoof(s.w, s.d, rh), roofMat, [0, s.h + 0.1, 0], undefined, g);
  } else {
    // Flat roof: gravel deck behind a parapet, a plant box and a vent.
    const deck = matte(C.flatRoof, { vary: 0.15, bump: 1.2, scale: 9 });
    slab(deck, 0, 0, s.w - 0.1, s.d - 0.1, s.h + 0.12, g, 0.04);
    for (const [x, z, w, d] of [[0, front, s.w + 0.3, 0.16], [0, -front, s.w + 0.3, 0.16], [s.w / 2, 0, 0.16, s.d + 0.3], [-s.w / 2, 0, 0.16, s.d + 0.3]]) {
      mesh(rbox(w, 0.42, d, 0.04), trim, [x, s.h + 0.25, z], undefined, g);
    }
    const unit = matte('#b9b5ab', { vary: 0.05, bump: 0.3 });
    mesh(rbox(1.0, 0.5, 0.75, 0.06), unit, [-s.w / 4, s.h + 0.35, -s.d / 6], undefined, g);
    mesh(CYL, unit, [s.w / 4, s.h + 0.3, -s.d / 5], [0.16, 0.4, 0.16], g);
  }
  const dark = matte('#3a3532', { vary: 0.03, bump: 0.1 });
  if (s.clock) {
    // Little clock tower astride the ridge, face to the front.
    const y0 = s.h + 0.1 + rh;
    mesh(rbox(1.4, 1.6, 1.4, 0.05), body, [0, y0, 0], undefined, g);
    mesh(rbox(1.6, 0.14, 1.6, 0.04), trim, [0, y0 + 0.8, 0], undefined, g);
    mesh(new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4), roofMat, [0, y0 + 1.3, 0], [1.15, 0.9, 1.15], g);
    mesh(CYL, trim, [0, y0 + 0.1, 0.72], [0.5, 0.06, 0.5], g).rotation.x = Math.PI / 2;
    mesh(BOX, dark, [0, y0 + 0.25, 0.77], [0.06, 0.32, 0.02], g);
    mesh(BOX, dark, [0.1, y0 + 0.1, 0.77], [0.24, 0.05, 0.02], g);
  }
  if (s.cross) {
    const red = matte('#b7473f', { vary: 0.04, bump: 0.2 });
    mesh(rbox(1.7, 1.7, 0.12, 0.05), trim, [0, s.h + 1.0, 0], undefined, g);
    mesh(rbox(0.45, 1.3, 0.2, 0.04), red, [0, s.h + 1.0, 0], undefined, g);
    mesh(rbox(1.3, 0.45, 0.2, 0.04), red, [0, s.h + 1.0, 0], undefined, g);
  }
  if (s.book) {
    // Open book above the door: blue cover behind two tilted pages.
    mesh(rbox(1.5, 0.56, 0.05, 0.02), roofMat, [0, 2.72, front + 0.08], undefined, g);
    const page = matte('#f6f1e4', { vary: 0.03, bump: 0.1 });
    for (const side of [-1, 1]) mesh(rbox(0.66, 0.48, 0.04, 0.02), page, [side * 0.33, 2.74, front + 0.2], undefined, g).rotation.y = -side * 0.35;
  }
  if (s.cup) {
    // Coffee cup on its saucer, sitting on the ridge.
    const y0 = s.h + 0.1 + rh + 0.1;
    const cup = matte('#f3eee3', { vary: 0.03, bump: 0.1 });
    mesh(CYL, cup, [0, y0, 0], [0.7, 0.07, 0.7], g);
    mesh(new THREE.CylinderGeometry(0.5, 0.36, 0.65, 20), cup, [0, y0 + 0.36, 0], undefined, g);
    mesh(CYL, matte('#5a3a28', { vary: 0.05 }), [0, y0 + 0.67, 0], [0.45, 0.02, 0.45], g);
    mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 16), cup, [0.5, y0 + 0.4, 0], undefined, g);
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
  addSign(g, place, Math.min(s.w * 0.95, 5.2), s.h - 0.7, front + 0.12);
  return g;
}

// Green Park: the round grass island inside the ring road, fenced, with the fountain at the back and
// a sign over the gate at the front. The entire park is one selectable Place.
function buildPark(place) {
  const g = placeGroup(place, 0);
  const R = PARK_R, TOP = 0.34;
  const curb = matte(C.curb, { vary: 0.05, bump: 0.4, scale: 6 });
  const pavers = matte(C.pave, { pattern: 'pavers', vary: 0.08, bump: 0.6 });
  const wood = matte('#8a6446', { pattern: 'planks', vary: 0.12 });
  const iron = matte(C.iron, { rough: 0.6, vary: 0.03, bump: 0.1 });
  mesh(annulus(R - 0.2, R, TOP + 0.04), curb, [0, 0, 0], undefined, g);
  mesh(CYL, matte(C.lawn, { vary: 0.14, bump: 0.8, scale: 1.4 }), [0, TOP / 2, 0], [R - 0.2, TOP, R - 0.2], g);
  // Paths: from the gate to a paved circle round the fountain.
  mesh(CYL, pavers, [0, TOP, FOUNTAIN_Z], [2.1, 0.02, 2.1], g);
  slab(pavers, 0, (R - 0.2 + FOUNTAIN_Z + 2) / 2, 1.1, R - 0.2 - FOUNTAIN_Z - 2, TOP + 0.012, g, 0.03);

  // Two-tier light-blue fountain.
  const f = new THREE.Group();
  f.name = N.FOUNTAIN;
  f.position.set(0, TOP, FOUNTAIN_Z);
  const blue = matte('#a9cfe2', { vary: 0.05, bump: 0.3, scale: 5 });
  const water = waterMaterial();
  mesh(CYL, [blue, water, blue], [0, 0.2, 0], [1.45, 0.4, 1.45], f);
  mesh(CYL, water, [0, 0.37, 0], [1.3, 0.02, 1.3], f);
  mesh(CYL, blue, [0, 0.75, 0], [0.22, 1.0, 0.22], f);
  mesh(new THREE.CylinderGeometry(0.75, 0.35, 0.3, 24), [blue, water, blue], [0, 1.3, 0], undefined, f);
  mesh(CYL, water, [0, 1.44, 0], [0.65, 0.02, 0.65], f);
  mesh(CYL, blue, [0, 1.65, 0], [0.1, 0.45, 0.1], f);
  mesh(CONE8, new THREE.MeshStandardMaterial({ color: '#dcebee', roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false }), [0, 2.05, 0], [0.3, 0.6, 0.3], f);
  g.add(f);

  // Low white picket fence round the edge, open at the gate.
  const gap = 0.16, ring = R - 0.4, pickets = [];
  const n = Math.round((2 * Math.PI * ring) / 0.24);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < gap) continue; // +z: the gate
    pickets.push([Math.cos(a) * ring, TOP, Math.sin(a) * ring, 1, 1, 1, -a + Math.PI / 2]);
  }
  const white = fenceWhite();
  g.add(instanced(PICKET, white, pickets, 'park-fence'));
  for (const y of [0.14, 0.34]) {
    const rail = new THREE.TorusGeometry(ring - 0.03, 0.018, 4, 96, 2 * Math.PI - 2 * gap).rotateX(Math.PI / 2).rotateY(-(Math.PI / 2 + gap));
    mesh(rail, white, [0, TOP + y, 0], undefined, g);
  }

  // Bushes and flowers inside the fence, flowers round the fountain, two benches by the path.
  const bushes = [], flowers = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    if (Math.abs(a - Math.PI / 2) < 0.45) continue;
    const s = 0.55 + 0.2 * rnd(i + 90);
    bushes.push([Math.cos(a) * (R - 1.0), TOP, Math.sin(a) * (R - 1.0), s, s * 0.9, s, rnd(i) * 6.28, pick(BUSH_GREENS, i)]);
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.3) continue;
    flowers.push([Math.cos(a) * (R - 1.75), TOP + 0.05, Math.sin(a) * (R - 1.75), 1, 1, 1, 0, pick(FLOWERS, i)]);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    flowers.push([Math.cos(a) * 1.75, TOP + 0.08, FOUNTAIN_Z + Math.sin(a) * 1.75, 1, 1, 1, 0, pick(FLOWERS, i + 3)]);
  }
  g.add(instanced(BUSH, FOLIAGE(), bushes, 'park-bushes'));
  g.add(instanced(BLOSSOM, matte('#ffffff', { vary: 0.08, bump: 0.3, rough: 0.8 }), flowers, 'flowers'));
  g.add(instanced(BENCH, [wood, iron], [[-1.4, TOP, 2.3, 1, 1, 1, Math.PI / 2], [1.4, TOP, 2.3, 1, 1, 1, -Math.PI / 2]], 'benches'));

  // Small wooden sign over the gate.
  for (const x of [-0.95, 0.95]) mesh(BOX, wood, [x, TOP + 0.75, R - 0.4], [0.1, 1.5, 0.1], g);
  addSign(g, place, 3.4, TOP + 1.46, R - 0.4);
  return g;
}

// Flat ring (sidewalk, curb): from radius r0 to r1, h high, base at y=0.
const annulus = (r0, r1, h) => {
  const s = new THREE.Shape().absarc(0, 0, r1, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, Math.PI * 2, true));
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 64 }).rotateX(-Math.PI / 2);
};

// --- Scenery: plinth, plots, ring road and spokes, markings, planting, furniture, skyline
function buildScenery(root) {
  const W = MAP.width, D = MAP.depth;
  const grass = matte(C.grass, { vary: 0.14, bump: 0.8, scale: 1.4 });
  const pavers = matte(C.pave, { pattern: 'pavers', vary: 0.08, bump: 0.6 });
  const curb = matte(C.curb, { vary: 0.05, bump: 0.4, scale: 6 });
  const iron = matte(C.iron, { rough: 0.6, vary: 0.03, bump: 0.1 });
  const wood = matte('#8a6446', { pattern: 'planks', vary: 0.12 });
  const white = matte(C.paint, { vary: 0.06, bump: 0.3, scale: 8 });
  const buildingsOnly = PLACES.filter((p) => p.id !== 'park');

  // Exhibition plinth: walnut base on a darker foot, the model board on top.
  mesh(rbox(W + 0.6, 1.4, D + 0.6, 0.12), matte(C.plinth, { pattern: 'planks', vary: 0.12, bump: 0.4, scale: 3 }), [0, -0.72, 0], undefined, root);
  mesh(rbox(W + 1.6, 0.35, D + 1.6, 0.1), matte('#996f49', { vary: 0.06 }), [0, -1.55, 0], undefined, root);
  slab(grass, 0, 0, W, D, 0.02, root, 0.06);

  // Raised pavement plot under each building, a little deeper in front for the street furniture.
  const plot = (p) => { const s = STYLE[p.id]; return { x: p.pos.x, z: p.pos.z + 0.5, w: s.w + 3.2, d: s.d + 2.8 }; };
  for (const p of buildingsOnly) { const q = plot(p); mesh(rbox(q.w, PLOT, q.d, 0.05), pavers, [q.x, PLOT / 2, q.z], undefined, root); }

  // Ring road (top 0.05) with a sidewalk and curb round it; spokes (top 0.09) from the ring to each plot.
  const road = matte(C.asphalt, { vary: 0.1, bump: 0.5, scale: 6 });
  mesh(new THREE.CylinderGeometry(1, 1, 1, 128), road, [0, 0.025, 0], [RING.r1, 0.05, RING.r1], root).name = 'roundabout';
  mesh(annulus(RING.r1, RING.r1 + 1.2, 0.07), pavers, [0, 0, 0], undefined, root).name = 'sidewalks';
  mesh(annulus(RING.r1, RING.r1 + 0.14, 0.08), curb, [0, 0, 0], undefined, root).name = 'curbs';
  const marks = [];
  const SPOKE_W = 2.8;
  for (const p of buildingsOnly) {
    const len = Math.hypot(p.pos.x, p.pos.z), dx = p.pos.x / len, dz = p.pos.z / len, rot = Math.atan2(dx, dz);
    const r0 = RING.r1 - 0.6;
    mesh(BOX, road, [dx * (r0 + len) / 2, 0.045, dz * (r0 + len) / 2], [SPOKE_W, 0.09, len - r0], root).rotation.y = rot;
    // Zebra crossing where the ring sidewalk crosses the spoke: stripes along the spoke, spaced across it.
    const zc = RING.r1 + 0.6;
    for (let i = -2; i <= 2; i++) marks.push([dx * zc + dz * i * 0.5, 0.092, dz * zc - dx * i * 0.5, 0.28, 0.01, 1.0, rot]);
  }
  const DASHES = 28, mid = (RING.r0 + RING.r1) / 2;
  for (let i = 0; i < DASHES; i++) {
    const a = (i / DASHES) * Math.PI * 2;
    marks.push([Math.cos(a) * mid, 0.055, Math.sin(a) * mid, 0.12, 0.01, 0.7, -a]);
  }
  root.add(instanced(BOX, white, marks, 'markings'));

  // White picket fence along the front edge.
  const pickets = [];
  for (let x = -W / 2 + 0.2; x <= W / 2 - 0.2; x += 0.24) pickets.push([x, 0.02, D / 2 - 0.2, 1, 1, 1]);
  const fw = fenceWhite();
  root.add(instanced(PICKET, fw, pickets, 'front-fence'));
  for (const y of [0.16, 0.36]) mesh(BOX, fw, [0, y, D / 2 - 0.22], [W - 0.4, 0.035, 0.03], root);

  // Trees: many round trees round the outer edge, a few groves on the open lawns.
  const spots = [];
  for (let z = -14.5; z <= 14.5; z += 3.2) spots.push([-W / 2 + 1.2, z], [W / 2 - 1.2, z]);
  for (const x of [-6.8, 6.8, -18.5, 18.5]) spots.push([x, -16.6]);
  for (const x of [-18.6, -6.5, -3.3, 0, 3.3, 6.5, 18.6]) spots.push([x, D / 2 - 1.4]);
  spots.push([-6.7, -11.4], [6.7, -11.4], [-11.5, -3], [11.5, -3], [-15.5, -6.5], [15.5, -6.5], [-15.5, 2], [15.5, 2],
    [-12, 3.6], [12, 3.6], [-5.5, 11.5], [5.5, 11.5], [-4, 14.8], [4, 14.8]);
  const size = (i) => 0.8 + 0.3 * rnd(i);
  const trunks = instanced(TRUNK, matte(C.trunk, { vary: 0.1, bump: 1, scale: 8 }), spots.map(([x, z], i) => [x, 0.65 * size(i), z, 0.14, 1.3 * size(i), 0.14]));
  trunks.name = N.TREE_TRUNKS;
  root.add(trunks);
  root.add(instanced(CROWN, FOLIAGE(), spots.map(([x, z], i) => {
    const s = size(i);
    return [x, 1.75 * s, z, s, s * 1.05, s, rnd(i + 50) * 6.28, pick(GREENS, i + 7)];
  }), N.TREES));

  // Bushes with flowers at each building's front corners and under the groves.
  const bushes = [], flowers = [];
  const bush = (x, y0, z, s, i) => {
    bushes.push([x, y0, z, s, s * (0.8 + 0.3 * rnd(i)), s, rnd(i) * 6.28, pick(BUSH_GREENS, i)]);
    for (let k = 0; k < 4; k++) {
      const a = rnd(i * 7 + k) * 6.28, r = 0.45 * s + 0.15 * rnd(i + k);
      flowers.push([x + Math.cos(a) * r, y0 + 0.06, z + Math.sin(a) * r, 1, 1, 1, 0, pick(FLOWERS, i * 3 + k)]);
    }
  };
  let bi = 0;
  for (const p of buildingsOnly) {
    const s = STYLE[p.id];
    for (const side of [-1, 1]) bush(p.pos.x + side * (s.w / 2 + 0.6), PLOT, p.pos.z + s.d / 2 - 0.4, 0.7, bi++);
  }
  for (const [x, z] of [[-13.5, -4.5], [13.5, -4.5], [-13.8, 0.4], [13.8, 0.4], [-9.8, 5], [9.8, 5], [-16.5, -7.2], [16.5, -7.2]]) bush(x, 0.04, z, 0.8, bi++);
  root.add(instanced(BUSH, FOLIAGE(), bushes, 'bushes'));
  root.add(instanced(BLOSSOM, matte('#ffffff', { vary: 0.08, bump: 0.3, rough: 0.8 }), flowers, 'flowers'));

  // Street furniture: library bench, cafe terrace (parasol table, two chairs) and chalkboard.
  const lib = PLACES.find((p) => p.id === 'library'), cafe = PLACES.find((p) => p.id === 'cafe');
  const benches = [[lib.pos.x - 2, PLOT, lib.pos.z + STYLE.library.d / 2 + 0.8, 1, 1, 1, 0]];
  root.add(instanced(BENCH, [wood, iron], benches, 'benches'));
  const cf = STYLE.cafe, tx = cafe.pos.x - cf.w / 2 - 0.45, tz = cafe.pos.z + cf.d / 2 + 0.6;
  const cream = matte('#f3eee3', { vary: 0.03, bump: 0.1 });
  mesh(CYL, iron, [tx, PLOT + 0.35, tz], [0.04, 0.7, 0.04], root);
  mesh(CYL, cream, [tx, PLOT + 0.72, tz], [0.42, 0.04, 0.42], root);
  mesh(CYL, iron, [tx, PLOT + 1.2, tz], [0.03, 1.0, 0.03], root);
  mesh(CONE8, awningMaterial(cafe.color), [tx, PLOT + 1.85, tz], [0.95, 0.35, 0.95], root);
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
  root.add(board);

  // Street lamps: round the ring sidewalk between the spokes, and at each plot's front corners.
  const lamps = [];
  const spokeAngles = buildingsOnly.map((p) => Math.atan2(p.pos.z, p.pos.x));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1;
    if (spokeAngles.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < 0.28)) continue;
    lamps.push([Math.cos(a) * (RING.r1 + 1.05), 0.07, Math.sin(a) * (RING.r1 + 1.05), 1, 1, 1]);
  }
  for (const p of buildingsOnly) {
    const q = plot(p);
    for (const side of [-1, 1]) lamps.push([q.x + side * (q.w / 2 - 0.35), PLOT, q.z + q.d / 2 - 0.35, 1, 1, 1]);
  }
  const lantern = matte('#f6e3bd', { rough: 0.5, vary: 0, bump: 0, emissive: '#ffc36e', emissiveIntensity: 0.9 });
  root.add(instanced(LAMP, [iron, lantern], lamps, 'lamps'));
  root.add(lightHalos(lamps.flatMap(([x, y, z]) => [x, y + 2.45, z]), '#ffb450', 1.5, 0.52));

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
  root.add(instanced(BOX, matte('#e6ecef', { vary: 0.04, bump: 0.1 }), windows, 'skyline-windows'));
}
const SKY_BACK = ['#729bc9', '#98bad6', '#8eaac9', '#7299c0'];
const SKY_FRONT = ['#7f98b2', '#8e9aa6', '#6f8aa6', '#9aa7b3', '#86a0b8'];
const GREENS = ['#438f3a', '#559b3b', '#34783c', '#70a847', '#4b8536'];
const BUSH_GREENS = ['#387e39', '#4a9140', '#2e703c'];
const FLOWERS = ['#e76e85', '#fff0d2', '#af70c1', '#efb83f', '#f49363'];
const FOLIAGE = () => matte('#ffffff', { vary: 0.16, bump: 1.4, scale: 4, rough: 0.92 });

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
  const bg = document.createElement('canvas');
  bg.width = 2; bg.height = 256;
  const bgc = bg.getContext('2d');
  const grad = bgc.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ead9c8');
  grad.addColorStop(1, '#fff6e6');
  bgc.fillStyle = grad;
  bgc.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(bg);
  scene.background.colorSpace = THREE.SRGBColorSpace;

  // Daylight: a studio environment (a one-off bake, cheap on phones too) for soft fill and reflections
  // in glass and water, a sky/ground hemisphere, and a lower warm sun from the left so shadows fall
  // sideways across the streets where the camera sees them, with lit and shaded sides on every block.
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.42;
  room.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#e0efff', '#a6af9f', 0.32));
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

  buildScenery(scene);
  batchScenery(scene);
  addExhibition(scene, MAP.depth);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(350, 350), new THREE.MeshLambertMaterial({ color: '#e7c9a6' }));
  table.rotation.x = -Math.PI / 2;
  table.position.y = -1.73;
  table.name = 'tabletop';
  scene.add(table);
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
      o.castShadow = !['tabletop', 'sidewalks', 'curbs', 'flowers', 'markings', 'skyline-windows'].includes(o.name) && !o.material.transparent;
    });
  }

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

  // The menu covers the left column (or a bottom strip on phones) and the learning panel the right side
  // while open: shift the projection centre into the free area with a view offset, eased when the panel
  // comes and goes, so the overview, flights and picking all centre on what is visible.
  const inset = { left: 0, right: 0, bottom: 0 };
  let menuRect = null, panelOpen = false;
  const panel = document.getElementById('panel');
  const menu = document.getElementById('menu');
  let targetInset;
  function wanted() {
    const { clientWidth: w, clientHeight: h } = container;
    const out = { left: 0, right: 0, bottom: 0 };
    if (w > 700) {
      if (menuRect?.width) out.left = Math.min(w * 0.35, menuRect.right);
      if (panelOpen) out.right = Math.min(w * 0.45, panel.offsetWidth);
    } else if (menuRect?.height) out.bottom = Math.min(h * 0.4, h - menuRect.top);
    return out;
  }
  function applyOffset() {
    const { clientWidth: w, clientHeight: h } = container;
    const dx = inset.left - inset.right;
    const fullW = w + Math.abs(dx), fullH = h + inset.bottom;
    camera.aspect = fullW / fullH;
    camera.setViewOffset(fullW, fullH, dx < 0 ? -dx : 0, inset.bottom, w, h);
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
  function resize() {
    sizeBuffers();
    menuRect = menu.getBoundingClientRect();
    targetInset = wanted();
    Object.assign(inset, targetInset);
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
  corners.push(new THREE.Vector3(0, 14.5, -MAP.depth / 2), new THREE.Vector3(0, -1.5, MAP.depth / 2 + 2));
  const target = new THREE.Vector3(0, 3.15, 0);
  const dir = new THREE.Vector3(0, 0.45, 0.92).normalize();
  const free = { x0: -1 + (2 * inset.left) / container.clientWidth, y0: -1 + (2 * inset.bottom) / container.clientHeight };
  const dist = fitDistance(camera, target, dir, corners, free);
  controls.target.copy(target);
  controls.maxDistance = dist * 1.3;
  camera.position.copy(target).addScaledVector(dir, dist);
  controls.update();
  addEventListener('resize', resize);
  new ResizeObserver(() => {
    menuRect = menu.getBoundingClientRect();
    targetInset = wanted();
  }).observe(menu);

  // Reuse the high-quality sun map between updates. Vehicles still move at the display rate.
  let lastShadowUpdate = -Infinity, framesSinceShadow = 0;
  const ticks = [tickWater, easeOffset];
  const readingInterval = 1000 / 20;
  let lastFrame = null;
  document.addEventListener('visibilitychange', () => {
    lastFrame = null;
  });
  renderer.setAnimationLoop((now) => {
    if (document.hidden) return;
    const elapsed = lastFrame === null ? 0 : now - lastFrame;
    if (panelOpen && lastFrame !== null && elapsed < readingInterval - 0.5) return;
    lastFrame = now;
    const dt = Math.min(elapsed / 1000, 0.1);
    const density = renderer.getPixelRatio();
    slowFrames = !panelOpen && (density > 1 || aoOn) && elapsed > 40 ? slowFrames + 1 : 0;
    if (slowFrames >= 24) {
      // Step the pixel density down first, then give up contact shading.
      if (density > 1) {
        densityLimit = Math.max(1, density - 0.25);
        sizeBuffers();
      } else dropAo();
      slowFrames = 0;
    }
    if (quality === 'high' && ++framesSinceShadow >= 3 && now - lastShadowUpdate >= 90) {
      sun.shadow.needsUpdate = true;
      lastShadowUpdate = now;
      framesSinceShadow = 0;
    }
    controls.update();
    for (const fn of ticks) fn(dt);
    draw();
  });

  return {
    scene, camera, renderer, controls, buildings, quality,
    setPlaceGlow(id) {
      const sign = buildings.get(id)?.getObjectByName(N.SIGN) ?? null;
      if (sign === glowingSign) return;
      if (glowingSign) glowingSign.material[4].emissiveIntensity = 0;
      glowingSign = sign;
      signHalo.visible = !!sign;
      if (!sign) return;
      sign.material[4].emissiveIntensity = 0.38;
      sign.getWorldPosition(signHalo.position);
      signHalo.position.z += sign.scale.z;
      signHalo.material.size = sign.scale.x * 1.45;
    },
    setLearningOpen(open) {
      panelOpen = open;
      lastFrame = null;
      targetInset = wanted();
    },
    refreshShadows() { sun.shadow.needsUpdate = true; },
    onFrame: (fn) => ticks.push(fn),
  };
}
