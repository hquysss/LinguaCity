// Hover glow, click-vs-drag picking and camera flights (ticket 04). Works on any Object3D under a
// building Group: glow tints its materials, cloned per building on first use.
import * as THREE from 'three';
import { STAR } from './names.js';
import { prefersReducedMotion } from './dom.js';

const CLICK_PX = 6;
/** A press counts as a click (not a drag to rotate) when the pointer moved less than a few pixels. */
export const isClick = (down, up) => Math.hypot(up.x - down.x, up.y - down.y) < CLICK_PX;

/**
 * Where the camera goes to look at a building: in front (+z, where signs face) and above.
 * `narrow`: phone, whose learning panel is a bottom sheet, so aim lower to lift the building above it.
 */
export function flyPose(center, size, narrow) {
  // 14 = OrbitControls minDistance; a portrait phone sees less width, so stand further back.
  const dist = Math.max(14, Math.max(size.w, size.h, size.d) * 3.4 * (narrow ? 1.6 : 1));
  const target = [center.x, size.h / 2 - (narrow ? dist * 0.3 : 0), center.z];
  const dir = [0, 0.6, 1].map((v) => (v / Math.hypot(0.6, 1)) * dist);
  return { pos: target.map((v, i) => v + dir[i]), target };
}

const GLOW = new THREE.Color('#ffd166').multiplyScalar(0.45);
const FLY_SECONDS = 0.8;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * @param city what createCity returned (non-null)
 * @param onPick (placeId) => void, called on a click/tap on a building
 * @returns {{ flyTo(placeId): Promise<void>, flyBack(): Promise<void>, glow(placeId|null): void }}
 */
export function setupInteraction(city, onPick) {
  const { camera, controls, buildings, renderer } = city;
  const canvas = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ours = new WeakSet();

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

  let glowing = null;
  function glow(id) {
    if (id === glowing) return;
    for (const [pid, on] of [[glowing, false], [id, true]]) {
      buildings.get(pid)?.traverse((o) => {
        if (!o.isMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        const swapped = list.map((m) => {
          if (ours.has(m) || !m.emissive) return m;
          const c = m.clone();
          c.onBeforeCompile = m.onBeforeCompile;
          c.userData.baseEmissive = m.emissive.clone();
          ours.add(c);
          return c;
        });
        o.material = Array.isArray(o.material) ? swapped : swapped[0];
        for (const m of swapped) {
          if (!ours.has(m)) continue;
          m.emissive.copy(m.userData.baseEmissive);
          if (on) m.emissive.add(GLOW);
        }
      });
    }
    glowing = id;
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
    flight.t = Math.min(1, flight.t + dt / (prefersReducedMotion() ? 1e-9 : FLY_SECONDS));
    const k = ease(flight.t);
    camera.position.lerpVectors(flight.from.pos, flight.to.pos, k);
    controls.target.lerpVectors(flight.from.target, flight.to.target, k);
    camera.lookAt(controls.target);
    if (flight.t === 1) {
      const done = flight.resolve;
      flight = null;
      controls.enabled = true;
      done();
    }
  });

  function fly(pos, target) {
    flight?.resolve(); // a newer flight replaces the old one
    controls.enabled = false;
    return new Promise((resolve) => {
      flight = { t: 0, resolve, from: { pos: camera.position.clone(), target: controls.target.clone() }, to: { pos, target } };
    });
  }

  return {
    glow,
    flyTo(id) {
      const b = buildings.get(id);
      if (!b) return Promise.resolve();
      saved ??= { pos: camera.position.clone(), target: controls.target.clone() };
      const box = new THREE.Box3().setFromObject(b);
      const c = box.getCenter(new THREE.Vector3());
      const s = box.getSize(new THREE.Vector3());
      const { pos, target } = flyPose({ x: c.x, z: c.z }, { w: s.x, h: s.y, d: s.z }, matchMedia('(max-width: 700px)').matches);
      return fly(new THREE.Vector3(...pos), new THREE.Vector3(...target));
    },
    flyBack() {
      if (!saved) return Promise.resolve();
      const { pos, target } = saved;
      saved = null;
      return fly(pos, target);
    },
  };
}
