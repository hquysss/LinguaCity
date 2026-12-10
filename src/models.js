// GLB swap-in (ticket 08, ADR-0001). On startup try public/models/<name>.glb for every Place and prop;
// a file that loads replaces the code block's visual children, fitted to the same box (centred, base on
// the ground). Missing or broken files keep the code block. Names: see modelNames / docs/tripo-prompts.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PLACES } from './places.js';
import * as N from './names.js';
import { gradeModel } from './materials.js';

// Cars: car.glb plus optional variants car-2..car-5, handed out to the cars in turn.
const CARS = ['car', 'car-2', 'car-3', 'car-4', 'car-5'];
const PROPS = ['bus-school', 'bus-city', ...CARS, 'person', 'tree', 'fountain'];

/** File base names to try: one per Place id, the shared props, and 'player' only when that object exists. */
export const modelNames = (placeIds, hasPlayer) => [...placeIds, ...PROPS, ...(hasPlayer ? ['player'] : [])];

/**
 * Uniform scale + offset that fit `box` (the model's bounds) inside a w x h x d target,
 * centred on x/z with its base at y=0. null for an empty or flat model.
 */
export function fitTransform(box, { w, h, d }) {
  const sx = box.max.x - box.min.x, sy = box.max.y - box.min.y, sz = box.max.z - box.min.z;
  if (!(sx > 0 && sy > 0 && sz > 0)) return null;
  const scale = Math.min(w / sx, h / sy, d / sz);
  return {
    scale,
    offset: { x: -((box.min.x + box.max.x) / 2) * scale, y: -box.min.y * scale, z: -((box.min.z + box.max.z) / 2) * scale },
  };
}

// Calibration knob: quarter turns around y for a GLB whose front does not face +z, e.g. { school: 1 }.
export const TURN = { school: 1, cafe: 3, library: 3 };

// Children that survive a swap: the canvas name sign, ticket 06's star marker, fountain droplets (userData.keep).
const keep = (c) => c.name === N.SIGN || c.name === N.STAR || c.userData.keep;

async function load(name) {
  const url = `${import.meta.env.BASE_URL}models/${name}.glb`;
  try {
    const res = await fetch(url);
    if (!res.ok || res.headers.get('content-type')?.includes('text/html')) return null; // not there
    // Tripo exports use EXT_meshopt_compression.
    return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await res.arrayBuffer(), '')).scene;
  } catch (err) {
    console.info(`${url} không dùng được, giữ khối code:`, err.message);
    return null;
  }
}

// Bounds of `parts` in `group`'s own space (movers are rotated, so measure with the transform reset).
function localBox(group, parts) {
  const saved = [group.position.clone(), group.quaternion.clone(), group.scale.clone()];
  group.position.set(0, 0, 0); group.quaternion.identity(); group.scale.set(1, 1, 1);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const c of parts) box.expandByObject(c);
  group.position.copy(saved[0]); group.quaternion.copy(saved[1]); group.scale.copy(saved[2]);
  group.updateMatrixWorld(true);
  return box;
}

// A clone of `src` (geometry/materials shared) fitted into `box`, or null if `src` has no volume.
function fitted(src, box, turn = 0) {
  const model = src.clone();
  model.rotation.y = (turn * Math.PI) / 2;
  model.updateMatrixWorld(true);
  const size = box.getSize(new THREE.Vector3());
  const fit = fitTransform(new THREE.Box3().setFromObject(model), { w: size.x, h: size.y, d: size.z });
  if (!fit) return null;
  const wrap = new THREE.Group();
  wrap.add(model);
  wrap.scale.setScalar(fit.scale);
  wrap.position.set(fit.offset.x + (box.min.x + box.max.x) / 2, fit.offset.y + box.min.y, fit.offset.z + (box.min.z + box.max.z) / 2);
  return wrap;
}

// Shadows plus the model-wide matte look (materials.js gradeModel): no metal, high roughness.
function shade(obj, on) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = on;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.isMeshStandardMaterial) gradeModel(m);
  });
}

function swap(group, src, shadows, turn) {
  const old = group.children.filter((c) => !keep(c));
  if (!old.length) return;
  const m = fitted(src, localBox(group, old), turn);
  if (!m) return;
  shade(m, shadows);
  group.remove(...old);
  group.add(m);
}

// Trees are instanced (crowns TREES, trunks TREE_TRUNKS): hide them and plant one clone per crown.
function plantTrees(scene, src, shadows, crowns, trunks) {
  const unit = fitted(src, new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2.8, 1)), TURN.tree); // crown s=1
  if (!unit || !crowns.length) return;
  shade(unit, shadows);
  const forest = new THREE.Group();
  forest.name = 'tree-models';
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (const im of crowns) {
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m);
      m.decompose(p, q, s);
      const t = new THREE.Group();
      t.add(unit.clone());
      t.position.set(p.x, 0, p.z);
      t.scale.setScalar(s.x);
      forest.add(t);
    }
  }
  for (const im of [...crowns, ...trunks]) im.visible = false;
  scene.add(forest);
}

/** Load whatever GLBs exist and swap them in. Call after addTraffic so vehicles and people exist. */
export async function loadModels(city) {
  const { scene, buildings, renderer } = city;
  const shadows = renderer.shadowMap.enabled;
  const movingShadows = city.quality === 'high';
  const named = (name) => { const out = []; scene.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
  // Collect targets before swapping: GLB nodes may carry any name.
  const targets = {
    buses: named(N.BUS),
    [N.CAR]: named(N.CAR), [N.PERSON]: named(N.PERSON), [N.FOUNTAIN]: named(N.FOUNTAIN), [N.PLAYER]: named(N.PLAYER),
    crowns: named(N.TREES), trunks: named(N.TREE_TRUNKS),
  };
  const names = modelNames(PLACES.map((p) => p.id), targets[N.PLAYER].length > 0);
  const glb = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(n)])));

  for (const [id, g] of buildings) if (glb[id]) swap(g, glb[id], shadows, TURN[id]);
  for (const g of targets.buses) {
    const src = glb[`bus-${g.userData.variant}`];
    if (src) swap(g, src, movingShadows, TURN[`bus-${g.userData.variant}`]);
  }
  const cars = CARS.filter((n) => glb[n]);
  if (cars.length) targets[N.CAR].forEach((g, i) => { const n = cars[i % cars.length]; swap(g, glb[n], movingShadows, TURN[n]); });
  for (const name of [N.PERSON, N.FOUNTAIN, N.PLAYER]) {
    if (glb[name]) for (const g of targets[name]) swap(g, glb[name], name === N.FOUNTAIN ? shadows : movingShadows, TURN[name]);
  }
  if (glb.tree) plantTrees(scene, glb.tree, shadows, targets.crowns, targets.trunks);
  city.refreshShadows();
}
