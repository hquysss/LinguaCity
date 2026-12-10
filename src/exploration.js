import { createCity } from './city.js';
import { setupInteraction } from './interaction.js';
import { setupWalk } from './walk.js';
import { setupStarMarkers } from './stars3d.js';

export function setupExploration(container, openPlace, isPanelOpen) {
  const city = createCity(container);
  if (!city) return null;
  const interaction = setupInteraction(city, openPlace);
  const walk = setupWalk(city, { open: openPlace, isPaused: isPanelOpen });
  const starMarkers = setupStarMarkers(city);

  import('./traffic.js').then((m) => m.addTraffic(city))
    .then(() => import('./models.js')).then((m) => m.loadModels(city))
    .then(() => starMarkers.update())
    .catch((err) => console.error('Không tải được xe cộ hoặc mô hình 3D:', err));
  return { city, interaction, walk, starMarkers };
}
