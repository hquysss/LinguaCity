// Walk mode (ticket 09): a small character walked with WASD/arrows or a touch joystick, a follow
// camera, collision with buildings, the Green Park island and the map edge, and a "Vào" button at a Place's door.
import * as THREE from 'three';
import { groundHeight } from './streets.js';
import { PLACES, MAP, RING } from './places.js';
import * as N from './names.js';
import { makeFigure } from './figures.js';
import { prefersReducedMotion } from './dom.js';

/**
 * Move a circle of `radius` at `pos` by `delta` on the ground plane, one axis at a time so it slides
 * along walls. Obstacles are boxes or circular islands, and the player stays in bounds.
 */
export function step(pos, delta, boxes, bounds, radius) {
  const hits = (x, z) => boxes.some((b) => b.radius !== undefined
    ? Math.hypot(x - b.x, z - b.z) < b.radius + radius
    : x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius);
  const clamp = (v, lo, hi) => Math.min(hi - radius, Math.max(lo + radius, v));
  let { x, z } = pos;
  const nx = clamp(x + delta.x, bounds.minX, bounds.maxX);
  if (!hits(nx, z)) x = nx;
  const nz = clamp(z + delta.z, bounds.minZ, bounds.maxZ);
  if (!hits(x, nz)) z = nz;
  return { x, z };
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

const SPEED = 6; // units per second
const RADIUS = 0.45;
const DOOR_RANGE = 2.2;
const FOLLOW = new THREE.Vector3(0, 7, 10); // camera offset from the player, behind on +z like the overview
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

// Footprint on the ground; the floating ⭐ (ticket 06, child named STAR) is not a wall.
const box2d = (obj) => {
  obj.updateWorldMatrix(true, false);
  const b = new THREE.Box3();
  for (const c of obj.isMesh ? [obj] : obj.children) if (c.name !== N.STAR) b.expandByObject(c);
  return { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }; };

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
  player.visible = false;
  scene.add(player);
  player.rotation.y = Math.PI;
  const trail = footTrail(scene);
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
  let boxes = [], doors = [], near = null;
  const keys = new Set();
  const joy = { x: 0, z: 0 };
  const look = new THREE.Vector3();
  const followDelta = new THREE.Vector3();

  function setWalking(on) {
    if (on === walking || isPaused() || !controls.enabled) return; // not mid-flight: that pose is no overview
    walking = on;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? '🗺️ Toàn cảnh' : '🚶 Đi bộ';
    player.visible = on;
    if (!on) trail(1, false);
    stride = 0;
    pose(phase, stride);
    stick.hidden = !(on && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0));
    keys.clear();
    if (on) {
      overview = { pos: camera.position.clone(), target: controls.target.clone(), minDistance: controls.minDistance };
      controls.enableZoom = false;
      controls.minDistance = 0;
      boxes = [...buildings].map(([id, building]) => id === 'park'
        ? { x: building.position.x, z: building.position.z, radius: RING.r0 }
        : box2d(building));
      // The park's door is its gate: the front of the island, like a building's front door.
      doors = PLACES.filter((p) => buildings.has(p.id)).map((p) => {
        const b = box2d(buildings.get(p.id));
        return { id: p.id, x: (b.minX + b.maxX) / 2, z: b.maxZ };
      });
      look.copy(player.position);
      controls.target.copy(look).setY(1);
      camera.position.copy(look).add(FOLLOW);
      controls.update();
    } else {
      controls.enableZoom = true;
      controls.minDistance = overview.minDistance;
      camera.position.copy(overview.pos);
      controls.target.copy(overview.target);
      controls.update();
      showDoor(null);
    }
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
    if (!walking || ignored(e) || isPaused()) return;
    if (e.code === 'KeyE' && near) { e.preventDefault(); open(near); return; }
    if (KEYS[e.code]) { e.preventDefault(); keys.add(e.code); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // Joystick: drag the knob, its offset (clamped to the ring) is the direction and speed.
  let finger = null;
  stick.addEventListener('pointerdown', (e) => {
    finger = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    moveKnob(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === finger) moveKnob(e); });
  const release = () => { finger = null; joy.x = joy.z = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);
  function moveKnob(e) {
    const r = stick.getBoundingClientRect();
    const max = r.width / 2;
    let dx = e.clientX - (r.left + max), dz = e.clientY - (r.top + max);
    const len = Math.hypot(dx, dz);
    if (len > max) { dx *= max / len; dz *= max / len; }
    joy.x = dx / max; joy.z = dz / max;
    knob.style.transform = `translate(${dx}px, ${dz}px)`;
  }

  onFrame((dt) => {
    toggle.disabled = isPaused() || !controls.enabled; // panel open or camera flight
    if (!walking) return;
    // A camera flight (click on a building / Vào) or the open panel owns the camera meanwhile.
    if (isPaused() || !controls.enabled) { showDoor(null); return; }
    let mx = joy.x, mz = joy.z;
    for (const k of keys) { mx += KEYS[k][0]; mz += KEYS[k][1]; }
    const len = Math.hypot(mx, mz);
    let traveled = 0;
    if (len > 0.05) {
      const s = (SPEED * Math.min(dt, 0.1)) / Math.max(1, len);
      const yaw = controls.getAzimuthalAngle();
      const dx = mx * Math.cos(yaw) + mz * Math.sin(yaw);
      const dz = mz * Math.cos(yaw) - mx * Math.sin(yaw);
      const next = step(player.position, { x: dx * s, z: dz * s }, boxes, bounds, RADIUS);
      traveled = Math.hypot(next.x - player.position.x, next.z - player.position.z);
      player.position.x = next.x;
      player.position.z = next.z;
      player.position.y = groundHeight(next.x, next.z);
      player.rotation.y = Math.atan2(dx, dz);
    }
    const lastStep = Math.floor(phase / Math.PI + 0.5);
    phase += Math.min(traveled * 7, dt * 13);
    const contact = Math.floor(phase / Math.PI + 0.5) !== lastStep;
    if (contact) chime('step');
    trail(dt, contact, player.position);
    stride = THREE.MathUtils.damp(stride, traveled > 0.0001 ? 1 : 0, 16, dt);
    pose(phase, stride);
    showDoor(doorInRange(player.position, doors, DOOR_RANGE));
    // Move the orbit centre and camera together, preserving the angle set by dragging.
    followDelta.subVectors(player.position, look).multiplyScalar(1 - Math.exp(-8 * dt));
    look.add(followDelta);
    controls.target.add(followDelta);
    camera.position.add(followDelta);
  });

  return { setWalking, get walking() { return walking; }, player };
}
