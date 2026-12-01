// The static 3D city (ticket 03). Each Place is one Object3D in `buildings`, tagged with
// userData.placeId; what is inside it (code blocks now, a GLB later, ADR-0001) is nobody's business.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PLACES, MAP } from './places.js';
import * as N from './names.js';

// Per-Place block shape. w/d/h = width, depth, height of the main body; it faces +z (the default camera).
const STYLE = {
  school: { w: 7, d: 4.5, h: 4.5, roof: 'gable' },
  hospital: { w: 6, d: 4.5, h: 6, roof: 'flat', cross: true },
  pharmacy: { w: 5, d: 4, h: 3.5, roof: 'flat', awning: true },
  supermarket: { w: 7, d: 5, h: 4, roof: 'flat', awning: true },
  market: { w: 6, d: 4, h: 3, roof: 'gable', awning: true },
  cafe: { w: 4.5, d: 4, h: 3.5, roof: 'gable', awning: true },
  restaurant: { w: 5.5, d: 4.5, h: 4, roof: 'gable', awning: true },
  bus: { w: 7, d: 3.5, h: 3, roof: 'canopy' },
  library: { w: 6, d: 4.5, h: 4.5, roof: 'gable' },
  park: { w: 3, d: 3, h: 2.6, roof: 'gazebo' },
  post: { w: 4.5, d: 4, h: 4, roof: 'flat' },
  store: { w: 4.5, d: 4, h: 3.5, roof: 'flat', awning: true },
};

const ROAD_W = 4;
const LANE_W = 3.5;
const ROUNDABOUT = { x: 0, z: 0, r: 5.5 };
const POND = { x: -1, z: 12.5, rx: 4, rz: 2.5 };
const COURT = { x: -16, z: 13, w: 11, d: 7.5 };

// --- Shared geometries and materials
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 24);
const CONE4 = new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4);
const CROWN = new THREE.IcosahedronGeometry(1, 0);
const PRISM = (() => {
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
})();

const mats = new Map();
const mat = (color, extra) => {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, ...extra }));
  return mats.get(key);
};

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signMaterial(place) {
  const map = canvasTexture(512, 128, (g) => {
    g.fillStyle = place.color;
    g.beginPath(); g.roundRect(0, 0, 512, 128, 28); g.fill();
    g.fillStyle = '#fffdf7';
    g.beginPath(); g.roundRect(10, 10, 492, 108, 20); g.fill();
    g.fillStyle = '#23303b';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 72;
    do g.font = `bold ${size--}px system-ui, 'Segoe UI', sans-serif`; while (g.measureText(place.name).width > 450);
    g.fillText(place.name, 256, 68);
  });
  map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map });
}

const awningMats = new Map();
function awningMaterial(color) {
  if (!awningMats.has(color)) {
    const map = canvasTexture(64, 4, (g) => {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : color; g.fillRect(i * 8, 0, 8, 4); }
    });
    map.magFilter = THREE.NearestFilter;
    awningMats.set(color, new THREE.MeshLambertMaterial({ map }));
  }
  return awningMats.get(color);
}

function mesh(geo, material, [x, y, z], [sx, sy, sz] = [1, 1, 1], parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent?.add(m);
  return m;
}
// A flat slab whose top sits at height `top`.
const slab = (material, x, z, w, d, top, parent, t = 0.04) => mesh(BOX, material, [x, top - t / 2, z], [w, t, d], parent);

// --- One Place = one group at its map position
function buildPlace(place) {
  const s = STYLE[place.id];
  const g = new THREE.Group();
  g.name = `place:${place.id}`; // never a prop name; find buildings via city.buildings / userData.placeId
  g.userData.placeId = place.id;
  g.position.set(place.pos.x, 0, place.pos.z);

  const body = mat(place.color);
  const roof = mat(`#${new THREE.Color(place.color).offsetHSL(0, 0, -0.18).getHexString()}`);
  const trim = mat('#fffdf7');
  const glass = mat('#bfe3f5');
  const wood = mat('#7a5236');
  const front = s.d / 2;

  if (s.roof === 'gazebo') {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(CYL, trim, [x * (s.w / 2 - 0.2), s.h / 2, z * (s.d / 2 - 0.2)], [0.12, s.h, 0.12], g);
    slab(wood, 0, 0, s.w, s.d, 0.15, g, 0.15);
    mesh(CONE4, roof, [0, s.h + 0.7, 0], [s.w * 0.85, 1.4, s.d * 0.85], g);
    mesh(BOX, trim, [0, s.h - 0.15, 0], [s.w, 0.3, s.d], g);
  } else {
    mesh(BOX, body, [0, s.h / 2, 0], [s.w, s.h, s.d], g);
    // Door and windows on the front face
    mesh(BOX, wood, [0, 0.8, front + 0.03], [1.1, 1.6, 0.08], g);
    const cols = Math.max(2, Math.floor(s.w / 1.6));
    for (let y = 1.1; y < s.h - 1.6; y += 1.6) {
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * (s.w / cols);
        if (y < 2 && Math.abs(x) < 1) continue; // door
        mesh(BOX, glass, [x, y + 0.3, front + 0.03], [0.75, 0.75, 0.06], g);
      }
    }
    if (s.roof === 'gable') mesh(PRISM, roof, [0, s.h, 0], [s.w + 0.6, 1.6, s.d + 0.6], g);
    else mesh(BOX, trim, [0, s.h + 0.12, 0], [s.w + 0.3, 0.25, s.d + 0.3], g);
    if (s.roof === 'canopy') {
      mesh(BOX, roof, [0, s.h - 0.2, front + 1.4], [s.w + 0.4, 0.2, 2.8], g);
      for (const x of [-1, 1]) mesh(CYL, trim, [x * (s.w / 2 - 0.2), (s.h - 0.3) / 2, front + 2.6], [0.1, s.h - 0.3, 0.1], g);
    }
    if (s.awning) {
      const a = mesh(BOX, awningMaterial(place.color === '#ef8fb0' ? '#d1495b' : place.color), [0, Math.min(s.h - 1.3, 2.4), front + 0.55], [s.w * 0.9, 0.06, 1.2], g);
      a.rotation.x = 0.4;
      a.material = [trim, trim, a.material, trim, trim, trim];
    }
    if (s.cross) {
      const red = mat('#e63946');
      mesh(BOX, red, [0, s.h + 0.9, 0], [0.4, 1.3, 0.25], g);
      mesh(BOX, red, [0, s.h + 0.9, 0], [1.3, 0.4, 0.25], g);
    }
  }

  // Name sign: a thin box, readable from front and back.
  const sw = Math.min(s.w * 0.95, 5.2);
  const sm = signMaterial(place);
  // Park: a signboard on a post in front of the gazebo.
  if (s.roof === 'gazebo') mesh(CYL, wood, [0, 0.6, front + 1], [0.08, 1.2, 0.08], g);
  const signY = s.roof === 'gazebo' ? 1.3 : s.h - 0.7;
  const signZ = s.roof === 'gazebo' ? front + 1.1 : s.roof === 'canopy' ? front + 2.85 : front + 0.1;
  const sign = mesh(BOX, [trim, trim, trim, trim, sm, sm], [0, s.roof === 'canopy' ? s.h + 0.35 : signY, signZ], [sw, sw / 4, 0.1], g);
  sign.name = N.SIGN;
  return g;
}

// --- Scenery: base, roads, markings, roundabout, park, court, trees
function instanced(geo, material, items) {
  const im = new THREE.InstancedMesh(geo, material, items.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  items.forEach(([x, y, z, sx, sy, sz], i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))));
  return im;
}

function buildScenery(root) {
  const W = MAP.width, D = MAP.depth;
  const grass = mat('#8fcf6b');
  const side = mat('#e8dcc4');
  mesh(BOX, [side, side, grass, side, side, side], [0, -0.75, 0], [W, 1.5, D], root);
  slab(mat('#e2dccd'), 0, -D / 2 + 0.6, W, 1.2, 0.03, root); // back pavement edge

  // Pavement plots under each building
  const pave = mat('#ece6d8');
  for (const p of PLACES) if (p.id !== 'park') slab(pave, p.pos.x, p.pos.z, STYLE[p.id].w + 1.6, STYLE[p.id].d + (p.id === 'bus' ? 4.6 : 1.8), 0.03, root);

  // Roads (top at y=0.05)
  const road = mat('#4a4f57');
  slab(road, 0, -6, W, ROAD_W, 0.05, root);
  slab(road, 0, 6, W, ROAD_W, 0.05, root);
  slab(road, 0, 0, ROAD_W, 12, 0.05, root);
  slab(road, -7.5, 12.5, LANE_W, 13, 0.05, root);
  slab(road, 10, 12.5, LANE_W, 13, 0.05, root);
  const ring = mesh(CYL, road, [ROUNDABOUT.x, 0.03, ROUNDABOUT.z], [ROUNDABOUT.r, 0.06, ROUNDABOUT.r], root);
  ring.name = 'roundabout';

  // Markings: centre dashes and zebra crossings, one instanced mesh
  const white = mat('#f6f6f0');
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

  // Roundabout island with fountain
  const stone = mat('#d9d4c7');
  const water = mat('#5bb8e0');
  mesh(CYL, grass, [ROUNDABOUT.x, 0.2, ROUNDABOUT.z], [3, 0.4, 3], root);
  const fountain = new THREE.Group();
  fountain.name = N.FOUNTAIN;
  fountain.position.set(ROUNDABOUT.x, 0.4, ROUNDABOUT.z);
  mesh(CYL, stone, [0, 0.2, 0], [1.7, 0.4, 1.7], fountain);
  mesh(CYL, water, [0, 0.41, 0], [1.5, 0.02, 1.5], fountain);
  mesh(CYL, stone, [0, 0.9, 0], [0.22, 1.2, 0.22], fountain);
  mesh(CYL, stone, [0, 1.5, 0], [0.7, 0.15, 0.7], fountain);
  mesh(CONE4.clone(), mat('#a8dcf2', { transparent: true, opacity: 0.8 }), [0, 2.0, 0], [0.45, 0.9, 0.45], fountain);
  root.add(fountain);

  // Park: lawn, pond and arched bridge
  slab(mat('#7cc35a'), 1.25, 13.5, 13.5, 10, 0.02, root);
  mesh(CYL, water, [POND.x, 0.04, POND.z], [POND.rx, 0.04, POND.rz], root).name = N.POND;
  const bridge = new THREE.Group();
  bridge.name = 'bridge';
  const plank = mat('#a0673a');
  const R = 5, half = 0.62, n = 7;
  for (let i = 0; i < n; i++) {
    const th = -half + (2 * half * (i + 0.5)) / n;
    const seg = 2 * R * Math.sin(half / n) + 0.05;
    const z = POND.z + R * Math.sin(th), yy = 0.05 + R * (Math.cos(th) - Math.cos(half));
    for (const [x, sy, sx, dy] of [[0, 0.12, 1.4, 0], [-0.65, 0.08, 0.08, 0.45], [0.65, 0.08, 0.08, 0.45]]) {
      mesh(BOX, plank, [POND.x + x, yy + dy, z], [sx, sy, seg], bridge).rotation.x = th;
    }
  }
  root.add(bridge);

  // Basketball court with hoops and fence
  slab(mat('#d9704a'), COURT.x, COURT.z, COURT.w, COURT.d, 0.07, root);
  const lines = [
    [COURT.x, 0.08, COURT.z - COURT.d / 2 + 0.3, COURT.w - 0.6, 0.01, 0.1],
    [COURT.x, 0.08, COURT.z + COURT.d / 2 - 0.3, COURT.w - 0.6, 0.01, 0.1],
    [COURT.x - COURT.w / 2 + 0.3, 0.08, COURT.z, 0.1, 0.01, COURT.d - 0.6],
    [COURT.x + COURT.w / 2 - 0.3, 0.08, COURT.z, 0.1, 0.01, COURT.d - 0.6],
    [COURT.x, 0.08, COURT.z, 0.1, 0.01, COURT.d - 0.6],
  ];
  root.add(instanced(BOX, white, lines));
  const circle = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.2, 32).rotateX(-Math.PI / 2), white);
  circle.position.set(COURT.x, 0.085, COURT.z);
  root.add(circle);
  for (const dir of [-1, 1]) {
    const x = COURT.x + dir * (COURT.w / 2 - 0.1);
    mesh(CYL, mat('#555b63'), [x, 1.4, COURT.z], [0.1, 2.8, 0.1], root);
    mesh(BOX, white, [x - dir * 0.2, 2.8, COURT.z], [0.08, 1, 1.4], root);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 16).rotateX(Math.PI / 2), mat('#e85d04'));
    rim.position.set(x - dir * 0.55, 2.5, COURT.z);
    root.add(rim);
  }
  const fence = mat('#ffffff');
  for (const fy of [0.3, 0.7]) {
    mesh(BOX, fence, [COURT.x, fy, COURT.z + COURT.d / 2 + 0.5], [COURT.w + 1, 0.08, 0.08], root);
    mesh(BOX, fence, [COURT.x - COURT.w / 2 - 0.5, fy, COURT.z], [0.08, 0.08, COURT.d + 1], root);
  }

  // Trees: two instanced meshes (trunks, crowns)
  const spots = [
    [-13.5, 2], [13.5, 2], [-23.5, -1], [23.5, -1], [-23.5, -9], [23.5, -9], [-13.6, -9], [3.3, -9.5], [12.8, -9.5],
    [-5.5, 17.5], [-2, 17.8], [7.2, 17.5], [7.2, 9.6], [-5, 9.6], [2.5, 9.6], [17.5, 16.5], [-23.5, 17.8], [-9.6, 17.8],
    [-4.6, -2.5], [4.6, 2.5], [-23, 9.5],
  ];
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3.2) spots.push([x, -D / 2 + 1.6]);
  const rnd = (i) => 0.85 + ((i * 37) % 7) / 20;
  const trunks = instanced(CYL, mat('#8a5a3b'), spots.map(([x, z]) => [x, 0.5, z, 0.15, 1, 0.15]));
  trunks.name = N.TREE_TRUNKS; // hidden with the crowns when tree.glb replaces them (ticket 08)
  root.add(trunks);
  const crowns = instanced(CROWN, mat('#4f9d3a', { flatShading: true }), spots.map(([x, z], i) => [x, 1.6 * rnd(i), z, rnd(i), 1.2 * rnd(i), rnd(i)]));
  crowns.name = N.TREES;
  root.add(crowns);
}

/**
 * Mount the city in `container`. Returns null when WebGL is unavailable (the menu still works).
 * @returns {{ scene, camera, renderer, controls, buildings: Map<string, THREE.Object3D>, onFrame(fn: (dt:number)=>void): void } | null}
 */
export function createCity(container) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return null;
  }
  const coarse = matchMedia('(pointer: coarse)').matches;
  const strong = !coarse && (navigator.hardwareConcurrency ?? 4) >= 4;
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
  renderer.shadowMap.enabled = strong;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfe8f3');
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9a88a', 1.8));
  const sun = new THREE.DirectionalLight('#fff3dd', 2.2);
  sun.position.set(18, 35, 22);
  if (strong) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 100 });
    sun.shadow.bias = -0.0005;
  }
  scene.add(sun);

  buildScenery(scene);
  const buildings = new Map();
  for (const place of PLACES) {
    const b = buildPlace(place);
    buildings.set(place.id, b);
    scene.add(b);
  }
  if (strong) scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 400);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 1);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.25; // never below the horizon
  controls.minDistance = 14;

  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  // Fit the whole base on narrow (portrait) screens too.
  const dist = Math.max(60, MAP.width / camera.aspect);
  controls.maxDistance = Math.max(110, dist * 1.15);
  camera.position.copy(controls.target).add(new THREE.Vector3(0, 0.75, 0.66).normalize().multiplyScalar(dist));
  controls.update();
  addEventListener('resize', resize);

  const ticks = [];
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = clock.getDelta();
    controls.update();
    for (const fn of ticks) fn(dt);
    renderer.render(scene, camera);
  });

  return { scene, camera, renderer, controls, buildings, onFrame: (fn) => ticks.push(fn) };
}
