import { createCity } from './city.js';
import { setupInteraction } from './interaction.js';
import { setupWalk } from './walk.js';
import { setupStarMarkers } from './stars3d.js';

export function setupExploration(container, openPlace, isPanelOpen, chime) {
  const city = createCity(container);
  if (!city) return null;
  const interaction = setupInteraction(city, openPlace);
  const walk = setupWalk(city, { open: openPlace, isPaused: isPanelOpen, chime });
  const starMarkers = setupStarMarkers(city);

  import('./traffic.js').then((m) => m.addTraffic(city))
    .catch((err) => console.error('Không tải được xe cộ:', err));
  return { city, interaction, walk, starMarkers };
}
