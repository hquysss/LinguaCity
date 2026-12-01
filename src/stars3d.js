// A floating ⭐ above each starred building (ticket 06). The marker is a child Sprite named 'star' of
// the building Group, apart from its visual children, so a GLB swap (ticket 08) can leave it alone.
import * as THREE from 'three';
import { getProgress } from './minigame.js';

const LIFT = 1.6; // gap above the building's top

export function setupStarMarkers(city) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '100px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('⭐', 64, 70);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map });
  const box = new THREE.Box3();
  const starOf = (b) => b.children.find((o) => o.name === 'star');

  function update() {
    const stars = getProgress().stars;
    for (const [id, b] of city.buildings) {
      const old = starOf(b);
      if (old) b.remove(old);
      if (!stars.includes(id)) continue;
      box.setFromObject(b); // measured without the star, so it fits whatever model is inside
      const s = new THREE.Sprite(material);
      s.name = 'star';
      s.scale.setScalar(2.2);
      s.position.y = box.max.y - b.position.y + LIFT;
      s.userData.baseY = s.position.y;
      b.add(s);
    }
  }
  update();
  document.addEventListener('progresschange', update);

  let t = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  city.onFrame((dt) => {
    if (reduced.matches) return;
    t += dt;
    for (const b of city.buildings.values()) {
      const s = starOf(b);
      if (s) s.position.y = s.userData.baseY + Math.sin(t * 2) * 0.2;
    }
  });
  return { update };
}
