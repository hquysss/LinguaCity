import { getProgress } from './progress.js';
import { levelFor, XP_PER_LEVEL } from './learning.js';

const part = name => `<use class="${name}" href="${import.meta.env.BASE_URL}buddy.svg#${name}"/>`;

export function owl(mood = 'eyes') {
  return `<svg class="buddy ${mood}" viewBox="0 0 100 100" aria-hidden="true">${part('owl')}${part(mood)}</svg>`;
}

export function showLevel() {
  const { xp } = getProgress();
  const level = levelFor(xp);
  for (const badge of document.querySelectorAll('.player-level')) {
    badge.innerHTML = `${owl()}<span><strong>Cấp ${level}</strong>
      <small>${xp} XP</small>
      <progress value="${xp % XP_PER_LEVEL}" max="${XP_PER_LEVEL}" aria-label="Tiến độ lên cấp"></progress></span>`;
    badge.title = `Cú Bơ · Còn ${XP_PER_LEVEL - xp % XP_PER_LEVEL} XP để lên cấp ${level + 1}`;
  }
}

export function reward(before, after) {
  const gained = after - before;
  const level = levelFor(after);
  const up = level > levelFor(before);
  if (!gained) return `<div class="prize">${owl('oops')}Cùng Bơ ôn lại các từ bên dưới nhé!</div>`;
  return `<div class="prize${up ? ' level-up' : ''}" role="status">
    <svg viewBox="0 0 100 100" class="treasure" aria-hidden="true">
      ${part('lid')}${part('coin')}${part('chest')}
    </svg>
    <div><strong>+${gained} XP</strong>
      <span>${up ? `Lên cấp ${level}!` : `Còn ${XP_PER_LEVEL - after % XP_PER_LEVEL} XP để lên cấp ${level + 1}`}</span>
    </div>
  </div>`;
}
