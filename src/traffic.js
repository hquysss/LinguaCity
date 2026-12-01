// Life in the city (ticket 07): buses and cars round the ring road, people on its sidewalk,
// fountain spray. Each vehicle/person is its own Object3D named 'bus' / 'car' /
// 'person' (userData.variant/color say which), so a GLB can later replace its children (ticket 08).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as N from './names.js';
import { RING } from './places.js';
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

// Counter-clockwise as seen from above (right-hand traffic roundabout).
const circle = (cx, cz, r, n = 48) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cz - r * Math.sin((2 * Math.PI * i) / n)]);

// The ring road round Green Park (RING.r0..r1) has two lanes; people walk the ring sidewalk both ways.
const LANES = {
  inner: makeLoop(circle(0, 0, RING.r0 + 0.8)),
  outer: makeLoop(circle(0, 0, RING.r1 - 0.8)),
};
const WALKS = [circle(0, 0, RING.r1 + 0.4), circle(0, 0, RING.r1 + 0.75).reverse()].map(makeLoop);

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
  // Same speed per lane, evenly spaced, so nobody catches up.
  const { inner, outer } = LANES;
  const vehicles = [
    spawn(agent(N.BUS, BUS, [mat('#d9b44a'), GLASS, TYRE, WHITE], { variant: 'school' }), outer, 0, 3),
    spawn(car('#5b7fa8'), outer, outer.length / 4, 3),
    spawn(agent(N.BUS, BUS, [mat('#4f6f9c'), GLASS, TYRE, WHITE], { variant: 'city' }), outer, outer.length / 2, 3),
    spawn(car('#e6e1d6'), outer, (outer.length * 3) / 4, 3),
    spawn(car('#a9524b'), inner, 0, 2.4),
    spawn(car('#7d9461'), inner, inner.length / 3, 2.4),
    spawn(car('#c98d4f'), inner, (inner.length * 2) / 3, 2.4),
  ];
  let n = 0;
  const people = WALKS.flatMap((loop) => [0, 0.5].map((f) => {
    const i = n++;
    const p = agent(N.PERSON, PERSON, [mat(SHIRTS[i % SHIRTS.length], { rough: 0.9 }), mat('#3e4752', { rough: 0.9 }), mat(SKINS[i % SKINS.length], { rough: 0.8 })], {});
    return spawn(p, loop, loop.length * (f + 0.13 * (i % 3)), 0.7 + 0.1 * (i % 3), true);
  }));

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
