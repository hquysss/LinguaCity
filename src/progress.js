// Star progress storage. localStorage may throw (private mode, blocked storage); the game still runs, just unsaved.
import { PLACES } from './places.js';
import { resetProgress } from './learning.js';

const KEY = 'lingua-city.progress';
function load() {
  try {
    const stars = JSON.parse(localStorage.getItem(KEY))?.stars;
    if (Array.isArray(stars)) return { stars: stars.filter((id) => PLACES.some((p) => p.id === id)) };
  } catch {}
  return resetProgress();
}
let progress = load();

/** Current progress { stars: placeId[] }. Listen for `progresschange` on document for updates. */
export const getProgress = () => progress;

/** Save new progress and dispatch `progresschange`. */
export function setProgress(next) {
  progress = next;
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch {}
  document.dispatchEvent(new CustomEvent('progresschange', { detail: progress }));
}
