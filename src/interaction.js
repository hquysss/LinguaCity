// Hover glow, click-vs-drag picking and camera flights (ticket 04).
import * as THREE from 'three';
import { SIGN, STAR } from './names.js';
import { prefersReducedMotion } from './dom.js';

const CLICK_PX = 6;
/** A press counts as a click (not a drag to rotate) when the pointer moved less than a few pixels. */
export const isClick = (down, up) => Math.hypot(up.x - down.x, up.y - down.y) < CLICK_PX;

// The sign marks the front of each building, including the park gate.
// Approach the doorway below it, independent of the roof and floating star.
function flyPose(building) {
  const sign = building.getObjectByName(SIGN);
  const target = building.getWorldPosition(new THREE.Vector3());
  if (sign) sign.getWorldPosition(target);
  else target.z = new THREE.Box3().setFromObject(building).max.z;
  target.y = building.position.y + 1.5;
  const pos = target.clone().add(new THREE.Vector3(0, 1.1, 6));
  return { pos, target };
}

const FLY_SECONDS = 0.95;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * @param city what createCity returned (non-null)
 * @param onPick (placeId) => void, called on a click/tap on a building
 * @returns {{ flyTo(placeId): Promise<void>, flyBack(): Promise<void>, glow(placeId|null): void }}
 */
export function setupInteraction(city, onPick) {
  const { camera, controls, buildings, renderer, setPlaceGlow: glow } = city;
  const canvas = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // The stationary buildings occupy separate plots. Discard missed plots before
  // testing individual fence pickets, windows and other instanced geometry.
  const plots = [...buildings.values()].map(group => ({
    group, bounds: new THREE.Box3().setFromObject(group),
  }));
  const candidates = [];
  function placeAt(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    candidates.length = 0;
    for (const { group, bounds } of plots) {
      if (raycaster.ray.intersectsBox(bounds)) candidates.push(group);
      else {
        const marker = group.children.find(child => child.name === STAR);
        if (marker) candidates.push(marker);
      }
    }
    for (const hit of raycaster.intersectObjects(candidates, true)) {
      for (let o = hit.object; o; o = o.parent) if (o.userData.placeId) return o.userData.placeId;
    }
    return null;
  }

  // Mice can report several positions between frames. Pick only the newest one.
  let hoverEvent = null;
  canvas.addEventListener('pointermove', (e) => {
    hoverEvent = e.pointerType === 'mouse' && !e.buttons ? e : null;
  });
  city.onFrame(() => {
    if (!hoverEvent) return;
    const id = placeAt(hoverEvent);
    hoverEvent = null;
    glow(id);
    canvas.style.cursor = id ? 'pointer' : '';
  });
  canvas.addEventListener('pointerleave', () => {
    hoverEvent = null;
    glow(null);
    canvas.style.cursor = '';
  });

  // Click/tap: only if the pointer barely moved between down and up.
  const downs = new Map();
  canvas.addEventListener('pointerdown', (e) => downs.set(e.pointerId, { x: e.clientX, y: e.clientY }));
  canvas.addEventListener('pointerup', (e) => {
    const down = downs.get(e.pointerId);
    downs.delete(e.pointerId);
    if (!down || downs.size || !isClick(down, { x: e.clientX, y: e.clientY })) return;
    const id = placeAt(e);
    if (id) onPick(id);
  });
  canvas.addEventListener('pointercancel', (e) => downs.delete(e.pointerId));

  // Flights: interpolate camera position and controls.target; controls off meanwhile.
  let flight = null;
  let saved = null; // the view before the first flyTo, restored by flyBack
  city.onFrame((dt) => {
    if (!flight) return;
    flight.t = prefersReducedMotion() ? 1 : Math.min(1, flight.t + dt / FLY_SECONDS);
    const k = ease(flight.t);
    camera.position.lerpVectors(flight.from.pos, flight.to.pos, k);
    // A small arc clears rooftops when approaching from behind.
    camera.position.y += 4 * k * (1 - k) * flight.lift;
    controls.target.lerpVectors(flight.from.target, flight.to.target, k);
    camera.lookAt(controls.target);
    if (flight.t === 1) {
      const done = flight.resolve;
      if (flight.to === saved) {
        saved = null;
        controls.enabled = true;
      }
      flight = null;
      done();
    }
  });

  function fly(to) {
    flight?.resolve(); // a newer flight replaces the old one
    controls.enabled = false;
    return new Promise((resolve) => {
      const from = { pos: camera.position.clone(), target: controls.target.clone() };
      const lift = Math.min(10, from.pos.distanceTo(to.pos) * 0.18);
      flight = { t: 0, resolve, from, to, lift };
    });
  }

  return {
    glow,
    flyTo(id) {
      const b = buildings.get(id);
      if (!b) return Promise.resolve();
      saved ??= { pos: camera.position.clone(), target: controls.target.clone() };
      return fly(flyPose(b));
    },
    flyBack() {
      if (!saved || flight?.to === saved) return Promise.resolve();
      return fly(saved);
    },
  };
}
