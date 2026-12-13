// Walk mode (ticket 09): a small character walked with WASD/arrows or a touch joystick, a follow
// camera, collision with buildings, the Green Park island and the map edge, and a "Vào" button at a Place's door.
import * as THREE from 'three';
import { groundHeight } from './streets.js';
import { PLACES, MAP, RING } from './places.js';
import { makeFigure } from './figures.js';
import { TREES, TREE_TRUNKS } from './names.js';
import { prefersReducedMotion } from './dom.js';

// Sweep each axis up to the wall, preserving motion along it even on slow frames.
export function step(pos, delta, boxes, bounds, radius) {
  const { x, z } = pos;
  let nx = THREE.MathUtils.clamp(x + delta.x, bounds.minX + radius, bounds.maxX - radius);
  for (const b of boxes) {
    if (b.radius !== undefined) continue;
    if (z <= b.minZ - radius || z >= b.maxZ + radius) continue;
    if (x <= b.minX - radius) nx = Math.min(nx, b.minX - radius);
    if (x >= b.maxX + radius) nx = Math.max(nx, b.maxX + radius);
  }
  let nz = THREE.MathUtils.clamp(z + delta.z, bounds.minZ + radius, bounds.maxZ - radius);
  for (const b of boxes) {
    if (b.radius !== undefined) continue;
    if (nx <= b.minX - radius || nx >= b.maxX + radius) continue;
    if (z <= b.minZ - radius) nz = Math.min(nz, b.minZ - radius);
    if (z >= b.maxZ + radius) nz = Math.max(nz, b.maxZ + radius);
  }
  // The park is circular and separated from every other obstacle by the road.
  for (const b of boxes) {
    if (b.radius === undefined) continue;
    const dx = nx - b.x, dz = nz - b.z;
    const distance = Math.hypot(dx, dz);
    if (distance < b.radius + radius) {
      if (!distance) return { x, z };
      const scale = (b.radius + radius) / distance;
      nx = b.x + dx * scale;
      nz = b.z + dz * scale;
    }
  }
  return { x: nx, z: nz };
}

/** The id of the closest door ({id,x,z}) within `range` of `pos`, or null. */
export function doorInRange(pos, doors, range) {
  let best = null, bestD = range;
  for (const d of doors) {
    const dist = Math.hypot(d.x - pos.x, d.z - pos.z);
    if (dist <= bestD) { best = d.id; bestD = dist; }
  }
  return best;
}

const SPEED = 4.5; // units per second
const RADIUS = 0.45;
const DOOR_RANGE = 2.2;
const FOLLOW = new THREE.Vector3(0, 3.8, 8.5);
const EYE = 1.85; // frame the player below centre, leaving room to see the road ahead
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

// Reuse a single mesh for the diamonds left by the last few footsteps.
function footTrail(scene) {
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial(), 12);
  sparks.frustumCulled = false;
  sparks.visible = false;
  scene.add(sparks);
  const particles = Array.from({ length: sparks.count }, () => new THREE.Object3D());
  const colors = ['#ffbc18', '#fff5a9', '#55edff'].map(c => new THREE.Color(c));
  particles.forEach((_, i) => sparks.setColorAt(i, colors[i % colors.length]));
  let next = 0;
  return (dt, contact, position) => {
    if (contact && !prefersReducedMotion()) {
      for (let i = 0; i < 3; i++) {
        const p = particles[next];
        p.position.copy(position);
        p.position.x += (i - 1) * .26;
        p.position.z += Math.random() * .44 - .22;
        p.position.y += 0.08;
        p.userData.life = .6;
        next = (next + 1) % particles.length;
      }
    }
    sparks.count = 0;
    for (const p of particles) {
      if (!p.userData.life) continue;
      p.userData.life = Math.max(0, p.userData.life - dt);
      const life = p.userData.life;
      if (!life) continue;
      p.rotation.y += dt * 5;
      p.position.y += life * dt * 2;
      p.scale.set(.13, .23, .13).multiplyScalar(life);
      p.updateMatrix();
      sparks.setMatrixAt(sparks.count++, p.matrix);
    }
    sparks.visible = sparks.count > 0;
    if (sparks.visible) {
      sparks.instanceMatrix.needsUpdate = true;
    }
  };
}

// Raise the orbit over rooftops between the player and the camera. Only test
// the five static envelopes, never the individual windows, signs or star markers.
const ray = new THREE.Ray(), hit = new THREE.Vector3();
export function clearPolarAngle(position, yaw, distance, roofs, preferred) {
  ray.origin.copy(position).y = 1;
  ray.direction.set(Math.sin(yaw), 0, Math.cos(yaw));
  let angle = preferred;
  for (const roof of roofs) {
    if (!ray.intersectBox(roof, hit)) continue;
    const gap = ray.origin.distanceTo(hit);
    if (gap > distance * Math.sin(angle)) continue;
    angle = Math.min(angle, Math.atan2(Math.max(0, gap - 0.25), roof.max.y + 0.2));
  }
  return angle;
}

// Tree crowns and trunks share instance indices. Keep a copy of the original
// transforms so we can skip foreground trees without splitting the batches.
function treeVisibility(city) {
  const crowns = city.scene.getObjectByName(TREES);
  const trunks = city.scene.getObjectByName(TREE_TRUNKS);
  crowns.geometry.computeBoundingSphere();
  trunks.geometry.computeBoundingSphere();
  const trees = Array.from({ length: crowns.count }, (_, i) => {
    const crown = new THREE.Matrix4(), trunk = new THREE.Matrix4(), color = new THREE.Color();
    crowns.getMatrixAt(i, crown);
    trunks.getMatrixAt(i, trunk);
    crowns.getColorAt(i, color);
    const bounds = crowns.geometry.boundingSphere.clone().applyMatrix4(crown);
    bounds.union(trunks.geometry.boundingSphere.clone().applyMatrix4(trunk));
    return { crown, trunk, color, bounds, visible: true };
  });
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  const sight = new THREE.Ray();
  return (position) => {
    if (position) {
      const camera = city.camera;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      sight.origin.copy(position).y += 1;
      sight.direction.subVectors(camera.position, sight.origin).normalize();
    }
    let changed = false;
    for (const tree of trees) {
      // High quality updates the sun map and still needs off-screen shadow casters.
      const visible = !position || ((city.quality === 'high' || frustum.intersectsSphere(tree.bounds))
        && sight.distanceSqToPoint(tree.bounds.center) > (tree.bounds.radius * 0.78) ** 2);
      if (tree.visible !== visible) changed = true;
      tree.visible = visible;
    }
    if (!changed) return;
    let n = 0;
    for (const tree of trees) {
      if (!tree.visible) continue;
      trunks.setMatrixAt(n, tree.trunk);
      crowns.setMatrixAt(n, tree.crown);
      crowns.setColorAt(n++, tree.color);
    }
    trunks.count = crowns.count = n;
    trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = crowns.instanceColor.needsUpdate = true;
  };
}

/**
 * @param city what createCity returned (non-null)
 * @param open (placeId) => void, opens a Place the same way a click does
 * @param isPaused () => boolean, true while the learning panel is open (no walking, no follow camera)
 */
export function setupWalk(city, { open, isPaused, chime }) {
  const { scene, camera, controls, buildings, onFrame } = city;
  const { root: player, pose } = makeFigure({ player: true, shadows: city.quality === 'high' });
  let phase = 0, stride = 0;
  player.position.set(0, groundHeight(0, 9.95), 9.95); // On the median, facing Green Park.
  player.rotation.y = Math.PI;
  player.visible = false;
  scene.add(player);
  const trail = footTrail(scene);
  const updateTrees = treeVisibility(city);
  const bounds = { minX: -MAP.width / 2, maxX: MAP.width / 2, minZ: -MAP.depth / 2, maxZ: MAP.depth / 2 };

  const ui = document.getElementById('walk-ui');
  ui.innerHTML = `
    <button id="walk-toggle" type="button" aria-pressed="false">🚶 Đi bộ</button>
    <button id="walk-enter" type="button" hidden></button>
    <div id="joystick" hidden aria-hidden="true"><span></span></div>`;
  const toggle = ui.querySelector('#walk-toggle');
  const enterBtn = ui.querySelector('#walk-enter');
  const stick = ui.querySelector('#joystick');
  const knob = stick.firstElementChild;

  let walking = false;
  let overview = null; // camera pose + control settings to restore
  // Buildings are stationary. Capture their bounds before stars and traffic are added.
  const boxes = [], roofs = [], doors = [];
  for (const [id, building] of buildings) {
    if (id === 'park') {
      const { x, z } = building.position;
      boxes.push({ x, z, radius: RING.r0 });
      doors.push({ id, x, z: z + RING.r0 });
      continue;
    }
    const roof = new THREE.Box3().setFromObject(building);
    const { min, max } = roof;
    roofs.push(roof);
    boxes.push({ minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z });
    doors.push({ id, x: building.position.x, z: max.z });
  }
  let near = null;
  const keys = new Set();
  const joy = { x: 0, z: 0 };
  const offset = new THREE.Vector3();
  const orbit = new THREE.Spherical();
  let preferred, applied;

  function follow(dt) {
    orbit.setFromVector3(offset.subVectors(camera.position, controls.target));
    // Keep the user's pitch independent of temporary automatic lifts.
    preferred = THREE.MathUtils.clamp(preferred + orbit.phi - applied, controls.minPolarAngle, controls.maxPolarAngle);
    const clear = clearPolarAngle(player.position, orbit.theta, orbit.radius, roofs, preferred);
    // Lift quickly at a corner and ease back down after clearing it.
    applied = dt ? THREE.MathUtils.damp(applied, clear, clear < applied ? 24 : 6, dt) : clear;
    applied = Math.max(controls.minPolarAngle, applied);
    orbit.phi = applied;
    controls.target.x = player.position.x;
    controls.target.z = player.position.z;
    const height = player.position.y + EYE;
    controls.target.y = dt ? THREE.MathUtils.damp(controls.target.y, height, 12, dt) : height;
    camera.position.setFromSpherical(orbit).add(controls.target);
    camera.lookAt(controls.target);
    updateTrees(player.position);
  }

  function setWalking(on) {
    if (on === walking || isPaused() || !controls.enabled) return; // not mid-flight: that pose is no overview
    walking = on;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? '🗺️ Toàn cảnh' : '🚶 Đi bộ';
    player.visible = on;
    if (!on) { trail(1, false); updateTrees(null); }
    stride = 0;
    pose(phase, stride);
    stick.hidden = !(on && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0));
    resetInput();
    if (on) {
      overview = {
        pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov,
        minDistance: controls.minDistance, maxDistance: controls.maxDistance, minPolarAngle: controls.minPolarAngle,
      };
      controls.minPolarAngle = 0.05;
      controls.minDistance = 7;
      controls.maxDistance = 14;
      camera.fov = 50;
      preferred = applied = orbit.setFromVector3(FOLLOW).phi;
      camera.position.copy(controls.target).add(FOLLOW);
      follow(0);
    } else {
      controls.minPolarAngle = overview.minPolarAngle;
      controls.minDistance = overview.minDistance;
      controls.maxDistance = overview.maxDistance;
      camera.fov = overview.fov;
      camera.position.copy(overview.pos);
      controls.target.copy(overview.target);
      showDoor(null);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }
  toggle.addEventListener('click', () => setWalking(!walking));

  function showDoor(id) {
    if (id === near) return;
    near = id;
    enterBtn.hidden = !id;
    if (id) enterBtn.textContent = `Vào ${PLACES.find((p) => p.id === id).name} (E)`;
  }
  enterBtn.addEventListener('click', () => near && open(near));

  // Keyboard: never while typing or using the menu/panel (they own arrows, Enter, Esc).
  const ignored = (e) => e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable], #menu, #panel, #radio');
  addEventListener('keydown', (e) => {
    if (!walking || !controls.enabled || ignored(e) || isPaused()) return;
    if (e.code === 'KeyE' && near) { e.preventDefault(); open(near); return; }
    if (KEYS[e.code]) { e.preventDefault(); keys.add(e.code); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', resetInput);

  // Joystick: drag the knob, its offset (clamped to the ring) is the direction and speed.
  let finger = null;
  stick.addEventListener('pointerdown', (e) => {
    if (finger !== null || !controls.enabled) return;
    finger = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    moveKnob(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === finger) moveKnob(e); });
  function release(e) {
    if (finger === null || (e && e.pointerId !== finger)) return;
    finger = null;
    joy.x = joy.z = 0;
    knob.style.transform = '';
  }
  function resetInput() {
    keys.clear();
    release();
  }
  stick.addEventListener('lostpointercapture', release);
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);
  function moveKnob(e) {
    const r = stick.getBoundingClientRect();
    const max = r.width / 2;
    if (!max) return;
    const dx = e.clientX - (r.left + max), dz = e.clientY - (r.top + max);
    const len = Math.hypot(dx, dz);
    const speed = THREE.MathUtils.clamp((len / max - 0.14) / 0.68, 0, 1);
    const scale = speed / (len || 1);
    joy.x = dx * scale;
    joy.z = dz * scale;
    const travel = max - 26; // keep the knob inside the ring
    knob.style.transform = `translate(${joy.x * travel}px, ${joy.z * travel}px)`;
  }

  onFrame((dt) => {
    const paused = isPaused() || !controls.enabled;
    if (toggle.disabled !== paused) toggle.disabled = paused;
    if (!walking) return;
    // A camera flight (click on a building / Vào) or the open panel owns the camera meanwhile.
    if (paused) { resetInput(); showDoor(null); updateTrees(null); return; }
    let mx = joy.x, mz = joy.z;
    for (const k of keys) { mx += KEYS[k][0]; mz += KEYS[k][1]; }
    const len = Math.hypot(mx, mz);
    let traveled = 0;
    if (len > 0) {
      const s = (SPEED * Math.min(dt, 0.15)) / Math.max(1, len);
      const yaw = controls.getAzimuthalAngle();
      const dx = mx * Math.cos(yaw) + mz * Math.sin(yaw);
      const dz = mz * Math.cos(yaw) - mx * Math.sin(yaw);
      const next = step(player.position, { x: dx * s, z: dz * s }, boxes, bounds, RADIUS);
      traveled = Math.hypot(next.x - player.position.x, next.z - player.position.z);
      if (traveled > 0.0001) {
        const heading = Math.atan2(next.x - player.position.x, next.z - player.position.z);
        const turn = heading - player.rotation.y;
        player.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-20 * dt));
      }
      player.position.x = next.x;
      player.position.z = next.z;
      player.position.y = groundHeight(next.x, next.z);
    }
    const lastStep = Math.floor(phase / Math.PI + 0.5);
    phase += traveled * 2.8;
    const contact = Math.floor(phase / Math.PI + 0.5) !== lastStep;
    if (contact) chime('step');
    trail(dt, contact, player.position);
    stride = THREE.MathUtils.damp(stride, traveled > 0.0001 ? 1 : 0, 16, dt);
    pose(phase, stride);
    showDoor(doorInRange(player.position, doors, DOOR_RANGE));
    follow(dt);
  });

  return { setWalking, get walking() { return walking; }, player };
}
