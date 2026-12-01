// The static 3D city (ticket 03), styled as a handcrafted architectural exhibition model.
// Each Place is one Object3D in `buildings`, tagged with userData.placeId; what is inside it (code
// blocks now, a GLB later, ADR-0001) is nobody's business.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PLACES, MAP } from './places.js';
import * as N from './names.js';
import { matte, muted, MatteMaterial, waterMaterial, tickWater } from './materials.js';
import { prefersReducedMotion } from './dom.js';

// Per-Place block shape. w/d/h = width, depth, height of the main body; it faces +z (the default camera).
// wall: plaster or bricks; roofColor: tiles of a gable roof.
const STYLE = {
  school: { w: 7, d: 4.5, h: 4.5, roof: 'gable', wall: 'bricks' },
  hospital: { w: 6, d: 4.5, h: 6, roof: 'flat', cross: true },
  pharmacy: { w: 5, d: 4, h: 3.5, roof: 'flat', awning: true },
  supermarket: { w: 7, d: 5, h: 4, roof: 'flat', awning: true },
  market: { w: 6, d: 4, h: 3, roof: 'gable', awning: true, roofColor: '#9c6b4e' },
  cafe: { w: 4.5, d: 4, h: 3.5, roof: 'gable', awning: true, roofColor: '#6f6a66' },
  restaurant: { w: 5.5, d: 4.5, h: 4, roof: 'gable', awning: true, wall: 'bricks' },
  bus: { w: 7, d: 3.5, h: 3, roof: 'canopy' },
  library: { w: 6, d: 4.5, h: 4.5, roof: 'gable', wall: 'bricks', roofColor: '#646d73' },
  park: { w: 3, d: 3, h: 2.6, roof: 'gazebo' },
  post: { w: 4.5, d: 4, h: 4, roof: 'flat', wall: 'bricks' },
  store: { w: 4.5, d: 4, h: 3.5, roof: 'flat', awning: true },
};

const ROAD_W = 4;
const LANE_W = 3.5;
const ROUNDABOUT = { x: 0, z: 0, r: 5.5 };
const POND = { x: -1, z: 12.5, rx: 4, rz: 2.5 };
const COURT = { x: -16, z: 13, w: 11, d: 7.5 };

// --- Palette: soft, paint-like model colours
const C = {
  trim: '#ece6d8', stone: '#cbc2b1', wood: '#6e4d36', glass: '#55686f', roofTile: '#a8634a',
  flatRoof: '#a9a59c', grass: '#93a57a', lawn: '#8ba270', pave: '#d6cebe', curb: '#e2ddd1',
  asphalt: '#5c5e61', paint: '#e4dfd1', iron: '#3e4441', plinth: '#5e4330', trunk: '#69503d',
};

// --- Graphics quality: low (no shadows/AO), medium, high. Saved per browser; ?quality= overrides.
export const QUALITY = {
  low: { shadows: 0, ao: false, pixelRatio: 1 },
  medium: { shadows: 2048, ao: true, pixelRatio: 1.25 },
  high: { shadows: 4096, ao: true, pixelRatio: 2 },
};
function pickQuality() {
  let q = new URLSearchParams(location.search).get('quality');
  try { q ??= localStorage.getItem('lc-quality'); } catch { /* storage blocked */ }
  if (QUALITY[q]) return q;
  const coarse = matchMedia('(pointer: coarse)').matches;
  return coarse || (navigator.hardwareConcurrency ?? 4) < 4 ? 'low' : 'high';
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
  if (!rboxes.has(key)) rboxes.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)));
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
// Deterministic pseudo-random in [0, 1).
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pick = (list, i) => list[Math.floor(rnd(i) * list.length)];

// --- Signs: all twelve names drawn on one canvas (texture atlas), one offset view per Place.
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
      g.fillStyle = muted(p.color, { sat: 0.55, light: 0.5 });
      g.beginPath(); g.roundRect(0, y, 512, rowH, 20); g.fill();
      g.fillStyle = '#f3eee3';
      g.beginPath(); g.roundRect(9, y + 9, 494, rowH - 18, 14); g.fill();
      g.fillStyle = '#2e3236';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let size = 66;
      do g.font = `600 ${size--}px Georgia, 'Times New Roman', serif`; while (g.measureText(p.name).width > 440);
      g.fillText(p.name, 256, y + rowH / 2 + 4);
    });
    signAtlas = new THREE.CanvasTexture(c);
    signAtlas.colorSpace = THREE.SRGBColorSpace;
    signAtlas.anisotropy = 4;
  }
  const map = signAtlas.clone(); // clones share the image: one upload for all signs
  const i = PLACES.indexOf(place);
  map.repeat.set(1, 1 / rows);
  map.offset.set(0, 1 - (i + 1) / rows);
  return new MatteMaterial({ map, roughness: 0.8, metalness: 0 }, [0.03, 0.15, 3, 0]);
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
function buildPlace(place) {
  const s = STYLE[place.id];
  const g = new THREE.Group();
  g.name = `place:${place.id}`; // never a prop name; find buildings via city.buildings / userData.placeId
  g.userData.placeId = place.id;
  g.position.set(place.pos.x, 0, place.pos.z);

  const paint = muted(place.color);
  const body = s.wall === 'bricks'
    ? matte(muted(place.color, { sat: 0.5, light: 0.58 }), { pattern: 'bricks', vary: 0.09, bump: 0.6 })
    : matte(paint, { vary: 0.05, bump: 0.3, scale: 4 });
  const trim = matte(C.trim, { vary: 0.03, bump: 0.2 });
  const stone = matte(C.stone, { vary: 0.08, bump: 0.7, scale: 5 });
  const wood = matte(C.wood, { pattern: 'planks', vary: 0.1 });
  const glass = matte(C.glass, { rough: 0.25, vary: 0.02, bump: 0 });
  const front = s.d / 2;

  if (s.roof === 'gazebo') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mesh(CYL, trim, [Math.cos(a) * (s.w / 2 - 0.2), s.h / 2, Math.sin(a) * (s.d / 2 - 0.2)], [0.09, s.h, 0.09], g);
    }
    mesh(CYL, stone, [0, 0.1, 0], [s.w / 2 + 0.15, 0.2, s.d / 2 + 0.15], g);
    mesh(CYL, matte('#8a6a4e', { pattern: 'planks' }), [0, 0.22, 0], [s.w / 2, 0.06, s.d / 2], g);
    mesh(new THREE.TorusGeometry(1, 0.04, 6, 24).rotateX(Math.PI / 2), trim, [0, 0.95, 0], [s.w / 2 - 0.2, 1, s.d / 2 - 0.2], g);
    mesh(CYL, trim, [0, s.h - 0.1, 0], [s.w / 2 + 0.05, 0.2, s.d / 2 + 0.05], g);
    mesh(CONE8, matte(C.roofTile, { pattern: 'tiles', vary: 0.1, bump: 0.8 }), [0, s.h + 0.7, 0], [s.w * 0.68, 1.4, s.d * 0.68], g);
  } else {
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
      const cloth = awningMaterial(muted(place.color === '#ef8fb0' ? '#d1495b' : place.color, { sat: 0.7, light: 0.55 }));
      mesh(BOX, [trim, trim, cloth, trim, trim, trim], [0, 0, 0.62], [s.w * 0.9, 0.04, 1.25], a);
      const valance = mesh(BOX, [trim, trim, trim, trim, cloth, trim], [0, -0.12, 1.24], [s.w * 0.9, 0.24, 0.03], a);
      valance.rotation.x = -0.42;
      g.add(a);
    }

    const roofMat = matte(s.roofColor ?? C.roofTile, { pattern: 'tiles', vary: 0.12, bump: 0.9, scale: 3 });
    if (s.roof === 'gable') {
      const rh = Math.min(1.8, s.d * 0.36);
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
    if (s.roof === 'canopy') {
      mesh(rbox(s.w + 0.4, 0.18, 2.8, 0.05), roofMat, [0, s.h - 0.2, front + 1.4], undefined, g);
      for (const x of [-1, 1]) mesh(CYL, trim, [x * (s.w / 2 - 0.2), (s.h - 0.3) / 2, front + 2.6], [0.08, s.h - 0.3, 0.08], g);
    }
    if (s.cross) {
      const red = matte('#a9473f', { vary: 0.04, bump: 0.2 });
      mesh(rbox(1.7, 1.7, 0.12, 0.05), trim, [0, s.h + 1.0, 0], undefined, g);
      mesh(rbox(0.45, 1.3, 0.2, 0.04), red, [0, s.h + 1.0, 0], undefined, g);
      mesh(rbox(1.3, 0.45, 0.2, 0.04), red, [0, s.h + 1.0, 0], undefined, g);
    }
  }

  // Name sign: a thin board, readable from front and back.
  const sw = Math.min(s.w * 0.95, 5.2);
  const sm = signMaterial(place);
  const trimM = matte(C.trim, { vary: 0.03, bump: 0.2 });
  if (s.roof === 'gazebo') mesh(CYL, wood, [0, 0.6, front + 1], [0.06, 1.2, 0.06], g);
  const signY = s.roof === 'gazebo' ? 1.3 : s.h - 0.7;
  const signZ = s.roof === 'gazebo' ? front + 1.1 : s.roof === 'canopy' ? front + 2.85 : front + 0.12;
  const sign = mesh(BOX, [trimM, trimM, trimM, trimM, sm, sm], [0, s.roof === 'canopy' ? s.h + 0.35 : signY, signZ], [sw, sw / 4, 0.08], g);
  sign.name = N.SIGN;
  return g;
}

// --- Scenery: plinth, roads, sidewalks, markings, roundabout, park, court, planting, furniture
function buildScenery(root) {
  const W = MAP.width, D = MAP.depth;
  const grass = matte(C.grass, { vary: 0.14, bump: 0.8, scale: 1.4 });
  const stone = matte(C.stone, { vary: 0.08, bump: 0.7, scale: 5 });
  const pavers = matte(C.pave, { pattern: 'pavers', vary: 0.08, bump: 0.6 });
  const curb = matte(C.curb, { vary: 0.05, bump: 0.4, scale: 6 });
  const iron = matte(C.iron, { rough: 0.6, vary: 0.03, bump: 0.1 });
  const wood = matte('#8a6446', { pattern: 'planks', vary: 0.12 });

  // Exhibition plinth: walnut base on a darker foot, the model board on top.
  mesh(rbox(W + 0.6, 1.4, D + 0.6, 0.12), matte(C.plinth, { pattern: 'planks', vary: 0.12, bump: 0.4, scale: 3 }), [0, -0.72, 0], undefined, root);
  mesh(rbox(W + 1.6, 0.35, D + 1.6, 0.1), matte('#3b2c22', { vary: 0.06 }), [0, -1.55, 0], undefined, root);
  slab(grass, 0, 0, W, D, 0.02, root, 0.06);
  slab(pavers, 0, -D / 2 + 0.6, W, 1.2, 0.04, root); // back pavement edge

  // Paved plots under each building
  for (const p of PLACES) if (p.id !== 'park') slab(pavers, p.pos.x, p.pos.z, STYLE[p.id].w + 1.6, STYLE[p.id].d + (p.id === 'bus' ? 4.6 : 1.8), 0.04, root);

  // Roads (top at y=0.05)
  const road = matte(C.asphalt, { vary: 0.1, bump: 0.5, scale: 6 });
  slab(road, 0, -6, W, ROAD_W, 0.05, root);
  slab(road, 0, 6, W, ROAD_W, 0.05, root);
  slab(road, 0, 0, ROAD_W, 12, 0.05, root);
  slab(road, -7.5, 12.5, LANE_W, 13, 0.05, root);
  slab(road, 10, 12.5, LANE_W, 13, 0.05, root);
  const ring = mesh(CYL, road, [ROUNDABOUT.x, 0.03, ROUNDABOUT.z], [ROUNDABOUT.r, 0.06, ROUNDABOUT.r], root);
  ring.name = 'roundabout';

  // Sidewalks with raised curbs on the road side: [x0, x1, z0, z1, curb side ('n'|'s'|'e'|'w')]
  const walks = [
    [-W / 2, W / 2, -9, -8, 's'],
    [-W / 2, -6, -4, -3, 'n'], [6, W / 2, -4, -3, 'n'],
    [-W / 2, -6, 3, 4, 's'], [6, W / 2, 3, 4, 's'],
    [-W / 2, -9.25, 8, 9, 'n'], [-5.75, 8.25, 8, 9, 'n'], [11.75, W / 2, 8, 9, 'n'],
    [-10.25, -9.25, 9, D / 2, 'e'], [-5.75, -5.15, 9, D / 2, 'w'], [7.65, 8.25, 9, D / 2, 'e'], [11.75, 12.75, 9, D / 2, 'w'],
  ];
  const paving = [], curbs = [];
  for (const [x0, x1, z0, z1, side] of walks) {
    paving.push([(x0 + x1) / 2, 0.06, (z0 + z1) / 2, x1 - x0, 0.12, z1 - z0]);
    const cw = 0.14;
    if (side === 'n') curbs.push([(x0 + x1) / 2, 0.075, z0 + cw / 2, x1 - x0, 0.15, cw]);
    if (side === 's') curbs.push([(x0 + x1) / 2, 0.075, z1 - cw / 2, x1 - x0, 0.15, cw]);
    if (side === 'w') curbs.push([x0 + cw / 2, 0.075, (z0 + z1) / 2, cw, 0.15, z1 - z0]);
    if (side === 'e') curbs.push([x1 - cw / 2, 0.075, (z0 + z1) / 2, cw, 0.15, z1 - z0]);
  }
  root.add(instanced(BOX, pavers, paving, 'sidewalks'), instanced(BOX, curb, curbs, 'curbs'));

  // Markings: centre dashes and zebra crossings, one instanced mesh
  const white = matte(C.paint, { vary: 0.06, bump: 0.3, scale: 8 });
  const marks = [];
  const y = 0.06;
  for (const z of [-6, 6]) {
    for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 2.2) {
      const nearJunction = Math.abs(x) < 7 || (z === 6 && (Math.abs(x + 7.5) < 3 || Math.abs(x - 10) < 3));
      if (!nearJunction) marks.push([x, y, z, 1.1, 0.01, 0.15]);
    }
  }
  for (const x of [-7.5, 10]) for (let z = 11; z < D / 2 - 0.5; z += 2.2) marks.push([x, y, z, 0.15, 0.01, 1.1]);
  const zebraX = (cx, cz) => { for (let i = -2; i <= 2; i++) marks.push([cx + i * 0.7, y, cz, 0.38, 0.01, ROAD_W - 0.6]); };
  const zebraZ = (cx, cz, w) => { for (let i = -2; i <= 2; i++) marks.push([cx, y, cz + i * 0.7, w - 0.6, 0.01, 0.38]); };
  zebraX(-13.5, -6); zebraX(13, -6); zebraX(-3.5, 6); zebraX(4.5, 6); zebraX(-21, 6); zebraX(16, 6);
  zebraZ(-7.5, 9.6, LANE_W); zebraZ(10, 9.6, LANE_W);
  root.add(instanced(BOX, white, marks));

  // Roundabout island: stone curb ring, lawn, fountain
  const water = waterMaterial();
  mesh(CYL, curb, [ROUNDABOUT.x, 0.2, ROUNDABOUT.z], [3.15, 0.4, 3.15], root);
  mesh(CYL, matte(C.lawn, { vary: 0.14, bump: 0.8, scale: 1.4 }), [ROUNDABOUT.x, 0.2, ROUNDABOUT.z], [3, 0.42, 3], root);
  const fountain = new THREE.Group();
  fountain.name = N.FOUNTAIN;
  fountain.position.set(ROUNDABOUT.x, 0.4, ROUNDABOUT.z);
  mesh(CYL, stone, [0, 0.2, 0], [1.7, 0.4, 1.7], fountain);
  mesh(CYL, water, [0, 0.41, 0], [1.5, 0.02, 1.5], fountain);
  mesh(CYL, stone, [0, 0.9, 0], [0.2, 1.2, 0.2], fountain);
  mesh(CYL, stone, [0, 1.5, 0], [0.7, 0.15, 0.7], fountain);
  mesh(CONE8, new THREE.MeshStandardMaterial({ color: '#dcebee', roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false }), [0, 2.0, 0], [0.42, 0.9, 0.42], fountain);
  root.add(fountain);

  // Park: lawn, pond with stone rim and arched bridge
  slab(matte(C.lawn, { vary: 0.14, bump: 0.8, scale: 1.4 }), 1.25, 13.5, 13.5, 10, 0.035, root);
  mesh(CYL, water, [POND.x, 0.045, POND.z], [POND.rx, 0.03, POND.rz], root).name = N.POND;
  mesh(CYL, matte('#6f7f6a', { vary: 0.1 }), [POND.x, 0.03, POND.z], [POND.rx + 0.15, 0.02, POND.rz + 0.15], root);
  const rocks = [];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    const r = 0.14 + 0.1 * rnd(i);
    rocks.push([POND.x + Math.cos(a) * (POND.rx + 0.05), 0.04, POND.z + Math.sin(a) * (POND.rz + 0.05), r * 1.3, r * 0.7, r, a, pick(['#b3ab9c', '#a39b8d', '#c2baa9'], i)]);
  }
  root.add(instanced(ROCK, matte('#ffffff', { vary: 0.12, bump: 1, scale: 6 }), rocks, 'pond-rocks'));
  const bridge = new THREE.Group();
  bridge.name = 'bridge';
  const R = 5, half = 0.62, n = 7;
  for (let i = 0; i < n; i++) {
    const th = -half + (2 * half * (i + 0.5)) / n;
    const seg = 2 * R * Math.sin(half / n) + 0.05;
    const z = POND.z + R * Math.sin(th), yy = 0.05 + R * (Math.cos(th) - Math.cos(half));
    for (const [x, sy, sx, dy] of [[0, 0.12, 1.4, 0], [-0.65, 0.08, 0.08, 0.45], [0.65, 0.08, 0.08, 0.45]]) {
      mesh(BOX, wood, [POND.x + x, yy + dy, z], [sx, sy, seg], bridge).rotation.x = th;
    }
    for (const x of [-0.65, 0.65]) mesh(BOX, wood, [POND.x + x, yy + 0.22, z], [0.06, 0.45, 0.06], bridge);
  }
  root.add(bridge);

  // Basketball court with hoops
  slab(matte('#b07a5e', { vary: 0.06, bump: 0.3, scale: 6 }), COURT.x, COURT.z, COURT.w, COURT.d, 0.07, root);
  const lines = [
    [COURT.x, 0.075, COURT.z - COURT.d / 2 + 0.3, COURT.w - 0.6, 0.01, 0.1],
    [COURT.x, 0.075, COURT.z + COURT.d / 2 - 0.3, COURT.w - 0.6, 0.01, 0.1],
    [COURT.x - COURT.w / 2 + 0.3, 0.075, COURT.z, 0.1, 0.01, COURT.d - 0.6],
    [COURT.x + COURT.w / 2 - 0.3, 0.075, COURT.z, 0.1, 0.01, COURT.d - 0.6],
    [COURT.x, 0.075, COURT.z, 0.1, 0.01, COURT.d - 0.6],
  ];
  root.add(instanced(BOX, white, lines));
  const circle = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.2, 32).rotateX(-Math.PI / 2), white);
  circle.position.set(COURT.x, 0.076, COURT.z);
  root.add(circle);
  for (const dir of [-1, 1]) {
    const x = COURT.x + dir * (COURT.w / 2 - 0.1);
    mesh(CYL, iron, [x, 1.4, COURT.z], [0.08, 2.8, 0.08], root);
    mesh(rbox(0.08, 1, 1.4, 0.03), matte(C.trim), [x - dir * 0.2, 2.8, COURT.z], undefined, root);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 20).rotateX(Math.PI / 2), matte('#a5552f', { rough: 0.6 }));
    rim.position.set(x - dir * 0.55, 2.5, COURT.z);
    root.add(rim);
  }

  // Fences: iron posts and two rails, all in two instanced meshes.
  const posts = [], rails = [];
  const fence = ([x0, z0], [x1, z1]) => {
    const len = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0);
    const k = Math.max(1, Math.round(len / 0.6));
    for (let i = 0; i <= k; i++) posts.push([x0 + ((x1 - x0) * i) / k, 0.38, z0 + ((z1 - z0) * i) / k, 0.05, 0.7, 0.05]);
    for (const fy of [0.3, 0.62]) rails.push([(x0 + x1) / 2, fy, (z0 + z1) / 2, 0.035, 0.035, len, rot]);
  };
  fence([COURT.x - COURT.w / 2 - 0.5, COURT.z + COURT.d / 2 + 0.5], [COURT.x + COURT.w / 2 + 0.5, COURT.z + COURT.d / 2 + 0.5]);
  fence([COURT.x - COURT.w / 2 - 0.5, COURT.z - COURT.d / 2 - 0.3], [COURT.x - COURT.w / 2 - 0.5, COURT.z + COURT.d / 2 + 0.5]);
  fence([-4.9, 18.6], [7.6, 18.6]);
  root.add(instanced(BOX, iron, posts, 'fence-posts'), instanced(BOX, iron, rails, 'fence-rails'));

  // Trees: instanced trunks and layered foliage clusters (one crown instance per tree, models.js relies on it).
  const spots = [
    [-13.5, 2], [13.5, 2], [-23.5, -1], [23.5, -1], [-23.5, -9], [23.5, -9], [-13.6, -9], [3.3, -9.5], [12.8, -9.5],
    [-5.5, 17.5], [-2, 17.8], [7.2, 17.5], [7.2, 9.6], [-5, 9.6], [2.5, 9.6], [17.5, 16.5], [-23.5, 17.8], [-9.6, 17.8],
    [-4.6, -2.5], [4.6, 2.5], [-23, 9.5],
  ];
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3.2) spots.push([x, -D / 2 + 1.6]);
  const size = (i) => 0.85 + 0.3 * rnd(i);
  const trunks = instanced(TRUNK, matte(C.trunk, { vary: 0.1, bump: 1, scale: 8 }), spots.map(([x, z], i) => [x, 0.65 * size(i), z, 0.14, 1.3 * size(i), 0.14]));
  trunks.name = N.TREE_TRUNKS; // hidden with the crowns when tree.glb replaces them (ticket 08)
  root.add(trunks);
  root.add(instanced(CROWN, FOLIAGE(), spots.map(([x, z], i) => {
    const s = size(i);
    return [x, 1.75 * s, z, s, s * 1.05, s, rnd(i + 50) * 6.28, pick(GREENS, i + 7)];
  }), N.TREES));

  // Bushes and flower beds: beside each building, around the pond, the fountain and the park fence.
  const bushes = [], flowers = [];
  const bush = (x, z, s, i, y0 = 0.04) => {
    bushes.push([x, y0, z, s, s * (0.8 + 0.3 * rnd(i)), s, rnd(i) * 6.28, pick(BUSH_GREENS, i)]);
    for (let k = 0; k < 4; k++) {
      const a = rnd(i * 7 + k) * 6.28, r = 0.45 * s + 0.15 * rnd(i + k);
      flowers.push([x + Math.cos(a) * r, y0 + 0.06, z + Math.sin(a) * r, 1, 1, 1, 0, pick(FLOWERS, i * 3 + k)]);
    }
  };
  let bi = 0;
  for (const p of PLACES) {
    if (p.id === 'park') continue;
    const s = STYLE[p.id];
    for (const side of [-1, 1]) {
      const x = p.pos.x + side * (s.w / 2 + 0.45);
      if (Math.abs(x + 7.5) < 3 || Math.abs(x - 10) < 3) continue; // lanes beside the front row
      bush(x, p.pos.z + s.d / 2 - 0.3, 0.75, bi++);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    bush(Math.cos(a) * 2.45, Math.sin(a) * 2.45, 0.55, bi++, 0.42);
  }
  for (const [x, z] of [[-4.9, 15.3], [2.9, 10.8], [-3.4, 16.4], [6.0, 17.6], [0.8, 17.9], [-0.4, 9.3], [6.3, 10.2], [1.9, 16.8]]) bush(x, z, 0.8, bi++);
  for (let i = 0; i < 40; i++) { // a flower bed in the island lawn
    const a = (i / 40) * Math.PI * 2;
    flowers.push([Math.cos(a) * 1.95, 0.44, Math.sin(a) * 1.95, 1, 1, 1, 0, pick(FLOWERS, i)]);
  }
  const leafy = FOLIAGE();
  root.add(instanced(BUSH, leafy, bushes, 'bushes'));
  root.add(instanced(BLOSSOM, matte('#ffffff', { vary: 0.08, bump: 0.3, rough: 0.8 }), flowers, 'flowers'));

  // Benches in the park and beside the court; street lamps at the curbs.
  const benches = [[-2.6, 16.9, Math.PI], [0.6, 16.9, Math.PI], [6.9, 11, -Math.PI / 2], [-18, 17.95, Math.PI], [-14, 17.95, Math.PI]];
  root.add(instanced(BENCH, [wood, iron], benches.map(([x, z, r]) => [x, 0.04, z, 1, 1, 1, r]), 'benches'));
  const lamps = [
    ...[-21.5, -10, -4, 4.5, 11, 21.5].map((x) => [x, -8.07]),
    ...[-21, -10, 10, 21].map((x) => [x, -3.93]),
    ...[-21, -11, 11, 21].map((x) => [x, 3.93]),
    ...[-22, -12, 1, 14.5, 22].map((x) => [x, 8.07]),
  ];
  const lantern = matte('#f4e6c8', { rough: 0.5, vary: 0, bump: 0, emissive: '#ffcf8a', emissiveIntensity: 0.25 });
  root.add(instanced(LAMP, [iron, lantern], lamps.map(([x, z]) => [x, 0.12, z, 1, 1, 1]), 'lamps'));
}
const GREENS = ['#6d8a52', '#7a9559', '#5f7b4b', '#86a063', '#71864f'];
const BUSH_GREENS = ['#5d7748', '#68804f', '#557043'];
const FLOWERS = ['#d6a2a4', '#ece3cf', '#c7a3c2', '#dfc27e', '#e9b9a0'];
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
 * @returns {{ scene, camera, renderer, controls, buildings: Map<string, THREE.Object3D>, quality: string, onFrame(fn: (dt:number)=>void): void } | null}
 */
export function createCity(container) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return null;
  }
  const quality = pickQuality();
  const Q = QUALITY[quality];
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixelRatio));
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = Q.shadows > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const bg = document.createElement('canvas');
  bg.width = 2; bg.height = 256;
  const bgc = bg.getContext('2d');
  const grad = bgc.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#efece6');
  grad.addColorStop(1, '#cfc7b9');
  bgc.fillStyle = grad;
  bgc.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(bg);
  scene.background.colorSpace = THREE.SRGBColorSpace;

  // Gallery lighting: soft studio environment, a sky/ground fill and a low warm sun for long soft shadows.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#eef2f5', '#8f846f', 0.45));
  const sun = new THREE.DirectionalLight('#ffd8a8', 3.3);
  sun.position.set(24, 28, 16);
  if (Q.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(Q.shadows, Q.shadows);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 1, far: 110 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
  }
  scene.add(sun);

  buildScenery(scene);
  const buildings = new Map();
  for (const place of PLACES) {
    const b = buildPlace(place);
    buildings.set(place.id, b);
    scene.add(b);
  }
  if (Q.shadows) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      o.castShadow = !['sidewalks', 'curbs', 'flowers'].includes(o.name) && !o.material.transparent;
    });
  }

  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.25; // never below the horizon
  controls.minDistance = 14;

  // Post-processing (medium/high): MSAA scene → ground-truth AO → tone mapping + sRGB.
  let composer = null, ao = null;
  if (Q.ao) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    ao = new GTAOPass(scene, camera, 1, 1);
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: quality === 'high' ? 16 : 8 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
    ao.blendIntensity = 0.95;
    composer.addPass(ao);
    composer.addPass(new OutputPass());
  }

  // The menu covers the left column (or a bottom strip on phones) and the learning panel the right side
  // while open: shift the projection centre into the free area with a view offset, eased when the panel
  // comes and goes, so the overview, flights and picking all centre on what is visible.
  const inset = { left: 0, right: 0, bottom: 0 };
  let menuRect = null, panelOpen = false;
  const panel = document.getElementById('panel');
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
  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setSize(w, h);
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(w, h);
    menuRect = document.getElementById('menu')?.getBoundingClientRect();
    Object.assign(inset, wanted());
    applyOffset();
  }
  function easeOffset(dt) {
    panelOpen = !!panel?.classList.contains('open');
    const want = wanted();
    let moved = false, k;
    for (const key in inset) {
      const d = want[key] - inset[key];
      if (Math.abs(d) < 0.5) { if (d) { inset[key] = want[key]; moved = true; } continue; }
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
  const target = new THREE.Vector3(0, 0, 0.5);
  const dir = new THREE.Vector3(0, 0.72, 0.7).normalize();
  const free = { x0: -1 + (2 * inset.left) / container.clientWidth, y0: -1 + (2 * inset.bottom) / container.clientHeight };
  const dist = fitDistance(camera, target, dir, corners, free);
  controls.target.copy(target);
  controls.maxDistance = dist * 1.3;
  camera.position.copy(target).addScaledVector(dir, dist);
  controls.update();
  addEventListener('resize', resize);

  const ticks = [tickWater, easeOffset];
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = clock.getDelta();
    controls.update();
    for (const fn of ticks) fn(dt);
    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
  });

  return { scene, camera, renderer, controls, buildings, quality, onFrame: (fn) => ticks.push(fn) };
}
