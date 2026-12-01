// L.E.A.R.N bar in the learning panel (ticket 06). Locate/Explore/Apply live in memory for this
// session only; Resolve comes from the saved Stars, so it survives a reload and goes on reset.
import { markLearnStep, learnSteps } from './learning.js';
import { getProgress } from './progress.js';
import { $ } from './dom.js';

const EXPLORE_MS = 2000; // Từ vựng tab must stay on screen this long to count as explored

/** `isPanelOpen()` says whether the learning panel shows. Returns { open(placeId) } to call when a Place's panel opens. */
export function setupLearnBar({ isPanelOpen }) {
  const bar = $('learn-bar');
  let learn = {};
  let placeId = null;
  let timer = 0;

  function render() {
    if (!placeId) return;
    bar.innerHTML = learnSteps(learn, placeId, getProgress()).map((s) => `
      <li class="${s.done ? 'done' : ''}"><span aria-hidden="true">${s.done ? '✓' : '○'}</span>
        ${s.label}<span class="sr-only">${s.done ? ': đã xong' : ': chưa xong'}</span></li>`).join('');
  }
  function mark(id, step) {
    learn = markLearnStep(learn, id, step);
    render();
  }

  function watchExplore() {
    clearTimeout(timer);
    const id = placeId;
    timer = setTimeout(() => {
      if (id === placeId && isPanelOpen() && !$('pane-words').hidden) mark(id, 'explore');
    }, EXPLORE_MS);
  }
  $('tab-words').addEventListener('click', watchExplore);
  $('panel-tabs').addEventListener('keydown', () => setTimeout(watchExplore)); // arrow keys switch tabs
  document.addEventListener('roundend', (e) => mark(e.detail.placeId, 'apply'));
  document.addEventListener('progresschange', render);

  return {
    open(id) {
      placeId = id;
      mark(id, 'locate');
      watchExplore(); // the panel opens on the Từ vựng tab
    },
  };
}
