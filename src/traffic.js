// Life in the city (ticket 07): buses and cars on looped lanes, people on the sidewalks,
// extra trees, fountain spray. Each vehicle/person is its own Object3D named 'bus' / 'car' /
// 'person' (userData.variant/color say which), so a GLB can later replace its children (ticket 08).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as N from './names.js';
import { matte } from './materials.js';

// --- Pure path logic: a closed loop of [x, z] waypoints, walked by distance.
export function makeLoop(points) {
  const cum = [0];
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[(i + 1) % points.length];
    cum.push(cum[i] + Math.hypot(bx - ax, bz - az));
  }
  return { points, cum, length: cum[points.length] };
}

/** Position on the loop `d` units from the first waypoint, and heading as rotation.y for a model facing +z. */
export function pointAt(loop, d) {
  const { points, cum, length } = loop;
  d = ((d % length) + length) % length;
  let i = 0;
  while (cum[i + 1] < d) i++;
  const [ax, az] = points[i];
  const [bx, bz] = points[(i + 1) % points.length];
  const t = (d - cum[i]) / (cum[i + 1] - cum[i] || 1);
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: Math.atan2(bx - ax, bz - az) };
}

// Out along A→B on the right-hand side, U-turn at B, back on the other side, U-turn at A.
function shuttle([ax, az], [bx, bz], off, n = 6) {
  const len = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / len, dz = (bz - az) / len;
  const rx = -dz, rz = dx; // right of travel (x right, z towards the camera)
  const pts = [];
  for (const [cx, cz, s] of [[bx, bz, 1], [ax, az, -1]]) {
    for (let k = 0; k <= n; k++) {
      const a = (Math.PI * k) / n;
      pts.push([cx + s * off * (rx * Math.cos(a) + dx * Math.sin(a)), cz + s * off * (rz * Math.cos(a) + dz * Math.sin(a))]);
    }
  }
  return pts;
}

// Counter-clockwise as seen from above (right-hand traffic roundabout).
const circle = (cx, cz, r, n = 40) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cz - r * Math.sin((2 * Math.PI * i) / n)]);

// Roads: z=±6 (4 wide, lanes 1 off centre), roundabout r 5.5 around a r 3 island, front lanes x=-7.5 / x=10.
const LANES = {
  back: makeLoop(shuttle([-23, -6], [23, -6], 1)),
  front: makeLoop(shuttle([23, 6], [-23, 6], 1)),
  ring: makeLoop(circle(0, 0, 4.3)),
  laneW: makeLoop(shuttle([-7.5, 8.5], [-7.5, 18], 0.85)),
  laneE: makeLoop(shuttle([10, 8.5], [10, 18], 0.85)),
};
// Sidewalks: verges between roads and building plots, plus a path round the pond.
const WALKS = [
  shuttle([-22, -8.5], [-3, -8.5], 0.2), shuttle([3, -8.5], [22, -8.5], 0.2),
  shuttle([-22, -3.5], [-6.5, -3.5], 0.2), shuttle([6.5, -3.5], [22, -3.5], 0.2),
  shuttle([-22, 3.6], [-6.5, 3.6], 0.2), shuttle([6.5, 3.6], [22, 3.6], 0.2),
  shuttle([-21, 8.6], [-9.8, 8.6], 0.2), shuttle([12, 8.6], [23, 8.6], 0.2),
  [[-5.5, 10.2], [-1, 9.1], [3.4, 10.2], [3.8, 12.3], [1.9, 14.6], [-1, 15.7], [-4.6, 14.6], [-5.7, 12.4]],
].map(makeLoop);
const EXTRA_TREES = [[13.6, -1.6], [23.8, 3], [-23.8, 3], [13.5, 17.8], [24, 17.5], [-23.8, 13], [6.8, 12], [-13.3, -15], [-4.75, -14], [3, -14], [13.2, -14]];

// --- Shared geometry: one per kind, material groups so colours differ per instance.
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const wheels = (r, x, y, zs) =>
  mergeGeometries(zs.flatMap((z) => [-x, x].map((wx) => new THREE.CylinderGeometry(r, r, 0.2, 10).rotateZ(Math.PI / 2).translate(wx, y, z))));
const flat = (g) => (g.index ? g.toNonIndexed() : g); // icosahedron is non-indexed; merging needs all alike
const parts = (...groups) => mergeGeometries(groups.map((g) => flat(Array.isArray(g) ? mergeGeometries(g) : g)), true);

const CAR = parts( // groups: body, glass, tyres
  [box(1.1, 0.45, 2.2, 0, 0.42, 0), box(0.97, 0.06, 1.0, 0, 1.08, -0.15)],
  box(0.95, 0.4, 1.0, 0, 0.85, -0.15),
  wheels(0.22, 0.5, 0.22, [-0.7, 0.7]),
);
const BUS = parts( // groups: body, glass, tyres, roof
  box(1.4, 1.3, 4.4, 0, 0.92, 0),
  [box(1.42, 0.42, 3.8, 0, 1.2, -0.15), box(1.2, 0.5, 0.02, 0, 1.15, 2.21)],
  wheels(0.3, 0.62, 0.3, [-1.4, 1.4]),
  box(1.3, 0.08, 4.2, 0, 1.6, 0),
);
const PERSON = parts( // groups: shirt, trousers, skin
  box(0.38, 0.42, 0.22, 0, 0.66, 0),
  box(0.28, 0.45, 0.16, 0, 0.225, 0),
  new THREE.IcosahedronGeometry(0.15, 0).translate(0, 1.02, 0),
);

// Model-paint colours: muted, satin for vehicles, matte for people.
const mat = (color, extra) => matte(color, { vary: 0.04, bump: 0.15, rough: 0.6, ...extra });
const GLASS = mat('#5d6f77', { rough: 0.2 }), TYRE = mat('#2d2f31', { rough: 0.9 }), WHITE = mat('#ece6d8');
const SKINS = ['#e3bf94', '#cfa47a', '#a97c55', '#efd2b4'];
const SHIRTS = ['#b5524b', '#4f6d84', '#c99263', '#4f857a', '#7d6895', '#d0ad5a', '#b87485', '#6e9a7c'];

function agent(name, geo, materials, userData) {
  const g = new THREE.Group();
  g.name = name;
  g.userData = userData;
  g.add(new THREE.Mesh(geo, materials));
  return g;
}

/**
 * Populate the city. Returns the moving objects (positions update every frame), e.g. for walk-mode collisions.
 * @returns {{ vehicles: THREE.Object3D[], people: THREE.Object3D[] }}
 */
export function addTraffic(city) {
  const { scene, renderer } = city;
  const shadows = renderer.shadowMap.enabled;
  const movers = []; // { obj, loop, d, speed, walk }

  const spawn = (obj, loop, d, speed, walk = false) => {
    obj.traverse((o) => { if (o.isMesh) o.castShadow = shadows; });
    scene.add(obj);
    movers.push({ obj, loop, d, speed, walk });
    return obj;
  };
  const car = (color) => agent(N.CAR, CAR, [mat(color), GLASS, TYRE], { color });
  const vehicles = [
    spawn(agent(N.BUS, BUS, [mat('#d9b44a'), GLASS, TYRE, WHITE], { variant: 'school' }), LANES.back, 0, 3),
    spawn(car('#5b7fa8'), LANES.back, LANES.back.length / 2, 4),
    spawn(agent(N.BUS, BUS, [mat('#4f6f9c'), GLASS, TYRE, WHITE], { variant: 'city' }), LANES.front, 10, 3),
    spawn(car('#e6e1d6'), LANES.front, LANES.front.length / 2 + 10, 4.2),
    spawn(car('#a9524b'), LANES.ring, 0, 3),
    spawn(car('#7d9461'), LANES.ring, LANES.ring.length / 2, 3),
    spawn(car('#c98d4f'), LANES.laneW, 0, 2.5),
    spawn(car('#6f6283'), LANES.laneE, LANES.laneE.length / 2, 2.5),
  ];
  let n = 0;
  const people = WALKS.flatMap((loop) => [0, 0.5].map((f) => {
    const i = n++;
    const p = agent(N.PERSON, PERSON, [mat(SHIRTS[i % SHIRTS.length], { rough: 0.9 }), mat('#3e4752', { rough: 0.9 }), mat(SKINS[i % SKINS.length], { rough: 0.8 })], {});
    return spawn(p, loop, loop.length * (f + 0.13 * (i % 3)), 0.7 + 0.1 * (i % 3), true);
  }));

  // More trees, reusing the city's crown geometry/material.
  const crowns = scene.getObjectByName(N.TREES);
  const cityTrunks = scene.getObjectByName(N.TREE_TRUNKS);
  if (crowns && cityTrunks) {
    const trunks = new THREE.InstancedMesh(cityTrunks.geometry, cityTrunks.material, EXTRA_TREES.length);
    const col = new THREE.Color();
    const tops = new THREE.InstancedMesh(crowns.geometry, crowns.material, EXTRA_TREES.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    EXTRA_TREES.forEach(([x, z], i) => {
      const s = 0.85 + ((i * 13) % 5) / 12;
      trunks.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.65 * s, z), q, new THREE.Vector3(0.14, 1.3 * s, 0.14)));
      tops.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1.75 * s, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.3), new THREE.Vector3(s, 1.05 * s, s)));
      q.identity();
      if (crowns.instanceColor) tops.setColorAt(i, crowns.getColorAt((i * 5) % crowns.count, col));
    });
    trunks.castShadow = tops.castShadow = trunks.receiveShadow = tops.receiveShadow = shadows;
    trunks.name = N.TREE_TRUNKS;
    tops.name = N.TREES; // getObjectByName(TREES) still finds the city's crowns first
    scene.add(trunks, tops);
  }

  // Fountain: pulsing spray cone plus droplets arcing from the top into the basin.
  const fountain = scene.getObjectByName(N.FOUNTAIN);
  const spray = fountain?.children.find((c) => c.material?.transparent);
  const DROPS = 24;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: '#dcebee', roughness: 0.15, transparent: true, opacity: 0.7 }), DROPS);
  drops.frustumCulled = false; // matrices change every frame
  drops.userData.keep = true; // survives a fountain GLB swap (models.js)
  fountain?.add(drops);
  const dm = new THREE.Matrix4();

  let t = 0;
  city.onFrame((dt) => {
    dt = Math.min(dt, 0.1);
    t += dt;
    for (const m of movers) {
      m.d += m.speed * dt;
      const p = pointAt(m.loop, m.d);
      m.obj.position.set(p.x, m.walk ? 0.03 + Math.abs(Math.sin(m.d * 6)) * 0.05 : 0.05, p.z);
      m.obj.rotation.y = p.heading;
    }
    if (spray) {
      spray.scale.y = 0.9 * (1 + 0.12 * Math.sin(t * 5));
      spray.rotation.y += dt;
    }
    for (let i = 0; i < DROPS; i++) {
      const a = (2 * Math.PI * i) / 12 + (i >= 12 ? Math.PI / 12 : 0);
      const p = (t * 0.8 + i / DROPS) % 1;
      const r = 0.1 + 1.25 * p;
      dm.makeTranslation(r * Math.cos(a), 2.3 + p - 2.88 * p * p, r * Math.sin(a));
      drops.setMatrixAt(i, dm);
    }
    drops.instanceMatrix.needsUpdate = true;
  });

  return { vehicles, people };
}
