// Walk mode (ticket 09): a small character walked with WASD/arrows or a touch joystick, a follow
// camera, collision with buildings, the Green Park island and the map edge, and a "Vào" button at a Place's door.
// Buildings are only read as bounding boxes (ADR-0001), so a GLB swap needs no change here.
import * as THREE from 'three';
import { PLACES, MAP } from './places.js';
import * as N from './names.js';
import { matte } from './materials.js';

/**
 * Move a circle of `radius` at `pos` by `delta` on the ground plane, one axis at a time so it slides
 * along walls. `boxes`/`bounds` are {minX,maxX,minZ,maxZ}; the circle stays inside `bounds`.
 */
export function step(pos, delta, boxes, bounds, radius) {
  const hits = (x, z) => boxes.some((b) => x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius);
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

function makePlayer(castShadow) {
  const g = new THREE.Group();
  g.name = N.PLAYER;
  const m = (c) => matte(c, { vary: 0.04, bump: 0.2, rough: 0.8 });
  const part = (geo, mat, y, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(0, y, z); o.castShadow = castShadow; g.add(o); };
  part(new THREE.CylinderGeometry(0.32, 0.38, 0.9, 12), m('#4f7d93'), 0.75);
  part(new THREE.SphereGeometry(0.3, 16, 12), m('#e8c6a0'), 1.5);
  part(new THREE.BoxGeometry(0.5, 0.35, 0.3), m('#b8605a'), 0.95, -0.3); // backpack: shows which way it faces
  for (const x of [-0.15, 0.15]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 8), m('#23303b')); leg.position.set(x, 0.17, 0); g.add(leg); }
  return g;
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
export function setupWalk(city, { open, isPaused }) {
  const { scene, camera, controls, buildings, onFrame } = city;
  const player = makePlayer(city.quality === 'high');
  player.position.set(-2.5, 0, 9.6); // ring sidewalk, in front of Green Park
  player.visible = false;
  scene.add(player);
  const bounds = { minX: -MAP.width / 2, maxX: MAP.width / 2, minZ: -MAP.depth / 2, maxZ: MAP.depth / 2 };

  const ui = document.createElement('div');
  ui.id = 'walk-ui';
  ui.innerHTML = `
    <button id="walk-toggle" type="button" aria-pressed="false">🚶 Đi bộ</button>
    <button id="walk-enter" type="button" hidden></button>
    <div id="joystick" hidden aria-hidden="true"><span></span></div>`;
  document.body.append(ui);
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

  function setWalking(on) {
    if (on === walking || isPaused() || !controls.enabled) return; // not mid-flight: that pose is no overview
    walking = on;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? '🗺️ Toàn cảnh' : '🚶 Đi bộ';
    player.visible = on;
    stick.hidden = !(on && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0));
    keys.clear();
    if (on) {
      overview = { pos: camera.position.clone(), target: controls.target.clone(), minDistance: controls.minDistance };
      controls.enableRotate = controls.enableZoom = false;
      controls.minDistance = 0;
      // Recomputed each time so a swapped-in GLB (ticket 08) is picked up.
      boxes = [...buildings.values()].map(box2d);
      // The park's door is its gate: the front of the island, like a building's front door.
      doors = PLACES.filter((p) => buildings.has(p.id)).map((p) => {
        const b = box2d(buildings.get(p.id));
        return { id: p.id, x: (b.minX + b.maxX) / 2, z: b.maxZ };
      });
      look.copy(player.position);
    } else {
      controls.enableRotate = controls.enableZoom = true;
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
  const ignored = (e) => e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable], #menu, #panel');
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
    if (len > 0.05) {
      const s = (SPEED * Math.min(dt, 0.1)) / Math.max(1, len);
      const next = step(player.position, { x: mx * s, z: mz * s }, boxes, bounds, RADIUS);
      player.position.x = next.x;
      player.position.z = next.z;
      player.rotation.y = Math.atan2(mx, mz);
    }
    showDoor(doorInRange(player.position, doors, DOOR_RANGE));
    look.lerp(player.position, 1 - Math.exp(-8 * dt));
    controls.target.copy(look).setY(1);
    camera.position.copy(look).add(FOLLOW);
    camera.lookAt(controls.target);
  });

  return { setWalking, get walking() { return walking; }, player };
}
