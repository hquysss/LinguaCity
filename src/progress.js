// Star progress storage. localStorage may throw (private mode, blocked storage); the game still runs, just unsaved.
import { PLACES } from './places.js';
import { resetProgress } from './learning.js';

const KEY = 'lingua-city.progress';
function load() {
  try {
    const { stars, xp } = JSON.parse(localStorage.getItem(KEY)) ?? {};
    if (Array.isArray(stars)) return {
      stars: stars.filter((id) => PLACES.some((p) => p.id === id)),
      xp: Number.isSafeInteger(xp) && xp >= 0 ? xp : 0,
    };
  } catch {}
  return resetProgress();
}
let progress = load();

/** Current progress { stars: placeId[], xp: number }. Listen for `progresschange` on document for updates. */
export const getProgress = () => progress;

/** Save new progress and dispatch `progresschange`. */
export function setProgress(next) {
  progress = next;
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch {}
  document.dispatchEvent(new CustomEvent('progresschange', { detail: progress }));
}
