// Life in the city (ticket 07): buses and cars round the ring road, people on its sidewalk,
// fountain spray. Each vehicle/person is its own Object3D named 'bus' / 'car' /
// 'person' (userData.variant/color say which).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as N from './names.js';
import { RING } from './places.js';
import { matte } from './materials.js';
import { makeFigure } from './figures.js';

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
  if (loop.radius !== undefined) {
    const angle = loop.direction * (d % loop.length) / loop.radius;
    return {
      x: loop.radius * Math.cos(angle),
      z: -loop.radius * Math.sin(angle),
      heading: angle + (loop.direction > 0 ? Math.PI : 0),
    };
  }
  const { points, cum, length } = loop;
  d = ((d % length) + length) % length;
  let i = 0;
  while (cum[i + 1] < d) i++;
  const [ax, az] = points[i];
  const [bx, bz] = points[(i + 1) % points.length];
  const t = (d - cum[i]) / (cum[i + 1] - cum[i] || 1);
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: Math.atan2(bx - ax, bz - az) };
}

// A circular lane has an exact tangent everywhere, including the join after one lap.
function ringTrack(radius, direction = 1) {
  return { radius, direction, length: 2 * Math.PI * radius };
}

// Centre the full footprint between concentric edges: the outside corners swing wider
// than the side at the middle of the vehicle. Both vehicles on a lane follow the same track.
function vehicleTrack(innerEdge, outerEdge, width, length) {
  const middle = (innerEdge + outerEdge) / 2;
  const inset = (length / 2) ** 2 / (4 * (middle + width / 2));
  return ringTrack(middle - inset);
}
const divider = (RING.r0 + RING.r1) / 2;
const busScale = [0.78, 0.86, 0.74];
const LANES = {
  inner: vehicleTrack(RING.r0, divider, 1.2, 2.2),
  outer: vehicleTrack(divider, RING.r1, 1.44 * busScale[0], 4.44 * busScale[2]),
};
const WALKS = [ringTrack(RING.r1 + 0.27), ringTrack(RING.r1 + 0.77, -1)];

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
const mat = (color, extra) => matte(color, { vary: 0.04, bump: 0.15, rough: 0.8, ...extra });
const GLASS = mat('#5d6f77', { rough: 0.45 }), TYRE = mat('#2d2f31', { rough: 0.9 }), WHITE = mat('#faf6ed');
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
  const { scene } = city;
  const shadows = city.quality === 'high';
  const movers = []; // { obj, loop, d, speed, walk }

  function placeMover({ obj, loop, d, pose }) {
    const p = pointAt(loop, d);
    obj.position.set(p.x, pose ? 0.07 : 0.05, p.z);
    obj.rotation.y = p.heading;
    pose?.(d * 7.5);
  }
  const spawn = (obj, loop, d, speed, pose) => {
    obj.traverse((o) => { if (o.isMesh) o.castShadow = shadows; });
    scene.add(obj);
    const mover = { obj, loop, d, speed, pose };
    placeMover(mover);
    movers.push(mover);
    return obj;
  };
  const car = (color) => agent(N.CAR, CAR, [mat(color), GLASS, TYRE], { color });
  const bus = (variant, color) => {
    const obj = agent(N.BUS, BUS, [mat(color), GLASS, TYRE, WHITE], { variant });
    obj.scale.set(...busScale);
    return obj;
  };
  // Same speed per lane, evenly spaced, so nobody catches up.
  const { inner, outer } = LANES;
  const vehicles = [
    spawn(bus('school', '#ecb52f'), outer, 0, 3),
    spawn(car('#4386bc'), outer, outer.length / 4, 3),
    spawn(bus('city', '#386fb2'), outer, outer.length / 2, 3),
    spawn(car('#f7f2e7'), outer, (outer.length * 3) / 4, 3),
    spawn(car('#c54c43'), inner, 0, 2.4),
    spawn(car('#6a9e4a'), inner, inner.length / 3, 2.4),
    spawn(car('#de8a3b'), inner, (inner.length * 2) / 3, 2.4),
  ];
  let n = 0;
  const people = WALKS.flatMap((loop) => [0, 0.5].map((f) => {
    const i = n++;
    const { root, pose } = makeFigure({ index: i, shadows });
    return spawn(root, loop, loop.length * (f + 0.13 * (i % 3)), 0.7 + 0.1 * (i % 3), pose);
  }));

  // Fountain: pulsing spray cone plus droplets arcing from the top into the basin.
  const fountain = scene.getObjectByName(N.FOUNTAIN);
  const spray = fountain?.children.find((c) => c.material?.transparent);
  const DROPS = 24;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: '#dcebee', roughness: 0.15, transparent: true, opacity: 0.7 }), DROPS);
  drops.frustumCulled = false; // matrices change every frame
  fountain?.add(drops);
  const dm = new THREE.Matrix4();

  let t = 0;
  city.onFrame((dt) => {
    dt = Math.min(dt, 0.1);
    t += dt;
    for (const m of movers) {
      m.d += m.speed * dt;
      placeMover(m);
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
