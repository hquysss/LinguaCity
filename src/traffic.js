// Life in the city (ticket 07): buses and cars round the ring road, people on the shopfront pavements,
// fountain spray. Each vehicle/person is its own Object3D named 'bus' / 'car' /
// 'person' (userData.variant/color say which).
import * as THREE from 'three';
import { makeVehicle } from './vehicles.js';
import * as N from './names.js';
import { RING } from './places.js';
import { ROAD, PAVEMENT } from './streets.js';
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
const LANES = {
  inner: vehicleTrack(RING.r0, divider, 1.39, 2.64),
  outer: vehicleTrack(divider, RING.r1, 1.36, 3.82),
};

// A narrow oval gives each walker a smooth turn at either end of a shopfront.
function promenade(x, z, radius) {
  const points = Array.from({ length: 56 }, (_, i) => {
    const a = i * Math.PI / 28;
    return [x + Math.cos(a) * radius, z + Math.sin(a) * 0.243];
  });
  return makeLoop(points);
}
const WALKS = [
  promenade(-13, -8.94, 2.76), promenade(0, -10.09, 3.93), promenade(13, -8.94, 2.76),
  promenade(-12.5, 12, 3.48), promenade(12.5, 12, 3.48),
];

/**
 * Populate the city. Returns the moving objects (positions update every frame), e.g. for walk-mode collisions.
 * @returns {{ vehicles: THREE.Object3D[], people: THREE.Object3D[] }}
 */
export function addTraffic(city) {
  const { scene } = city;
  const shadows = city.quality === 'high';
  const movers = []; // { obj, loop, d, speed, pose }

  function placeMover({ obj, loop, d, pose }) {
    const p = pointAt(loop, d);
    obj.position.set(p.x, pose ? PAVEMENT : ROAD, p.z);
    obj.rotation.y = p.heading;
    pose?.(d * 5.4);
  }
  const spawn = (obj, loop, d, speed, pose) => {
    obj.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = shadows; });
    scene.add(obj);
    const mover = { obj, loop, d, speed, pose };
    placeMover(mover);
    movers.push(mover);
    return obj;
  };
  // Keep vehicles staggered so buses do not bunch up with the cars.
  const { inner, outer } = LANES;
  const angularSpeed = 0.338;
  const vehicles = [
    spawn(makeVehicle('#ffb811', 'school'), outer, outer.length * 0.37, outer.radius * angularSpeed),
    spawn(makeVehicle('#148bd9', 'city'), outer, outer.length * 0.87, outer.radius * angularSpeed),
    spawn(makeVehicle('#e73e33'), inner, inner.length * 0.47, inner.radius * angularSpeed),
    spawn(makeVehicle('#1455d5'), inner, inner.length * 0.76, inner.radius * angularSpeed),
    spawn(makeVehicle('#ffbf16'), inner, inner.length * 0.075, inner.radius * angularSpeed),
  ];
  const people = WALKS.map((loop, i) => {
    const { root, pose } = makeFigure({ index: i, shadows });
    return spawn(root, loop, loop.length * (0.1 + 0.17 * i), 0.82 + 0.09 * (i % 3), pose);
  });

  // At the park gate vehicles cross directly through the player's sightline.
  // Fade only the blocking vehicle, without touching the shared vehicle paint.
  const player = scene.getObjectByName(N.PLAYER);
  const sight = new THREE.Ray(), bounds = new THREE.Box3();
  const traffic = vehicles.map(vehicle => {
    const mesh = vehicle.children[0];
    const solid = mesh.material;
    const faded = Object.assign(solid.clone(), { transparent: true });
    return { mesh, solid, faded, opacity: 1 };
  });
  function clearView(dt) {
    const walking = player?.visible && city.controls.enabled;
    if (walking) {
      sight.origin.copy(player.position).y += 0.55;
      sight.direction.subVectors(city.camera.position, sight.origin).normalize();
    }
    for (const v of traffic) {
      if (!walking && v.opacity === 1) continue;
      const blocking = walking && sight.intersectsBox(bounds.setFromObject(v.mesh.parent).expandByScalar(0.2));
      v.opacity = blocking ? Math.max(0.18, v.opacity - dt * 9) : Math.min(1, v.opacity + dt * 6);
      v.mesh.material = v.opacity === 1 ? v.solid : v.faded;
      v.faded.opacity = v.opacity;
    }
  }

  // Droplets accelerate downwards as they fall from the top jet.
  const fountain = scene.getObjectByName(N.FOUNTAIN);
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
    clearView(dt);
    for (let i = 0; i < DROPS; i++) {
      const a = (2 * Math.PI * i) / 12 + (i >= 12 ? Math.PI / 12 : 0);
      const p = (t * 0.8 + i / DROPS) % 1;
      const r = 0.045 + 0.49 * p;
      dm.makeTranslation(r * Math.cos(a), 3.38 + 1.46 * p - 2.17 * p * p, r * Math.sin(a));
      drops.setMatrixAt(i, dm);
    }
    drops.instanceMatrix.needsUpdate = true;
  });

  return { vehicles, people };
}
