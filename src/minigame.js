// Panel tabs (Từ vựng / Minigame), the Minigame UI, and Star progress storage.
import { PLACES } from './places.js';
import { makeRound, scoreRound, recordRound, resetProgress, ROUND_SIZE } from './learning.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// --- Progress: localStorage may throw (private mode, blocked storage); the game still runs, just unsaved.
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

function setProgress(next) {
  progress = next;
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch {}
  renderStars();
  document.dispatchEvent(new CustomEvent('progresschange', { detail: progress }));
}

function renderStars() {
  for (const btn of document.querySelectorAll('#place-list button[data-place]')) {
    btn.classList.toggle('has-star', progress.stars.includes(btn.dataset.place));
  }
  $('star-total').textContent = `⭐ ${progress.stars.length}/${PLACES.length} Sao`;
}

/**
 * Wire tabs, Minigame and Star menu. `say(text)` speaks English or does nothing without an en voice.
 * Returns { open(placeId, words) } to call whenever a Place's panel opens.
 */
export function setupMinigame({ say }) {
  const tabs = [$('tab-words'), $('tab-game')];
  const pane = $('pane-game');
  let placeId = null, words = [], round = [], picks = [];

  function selectTab(tab) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (tab === tabs[1] && !round.length) renderStart();
  }
  for (const t of tabs) t.addEventListener('click', () => selectTab(t));
  $('panel-tabs').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
    next.focus();
    selectTab(next);
  });

  function renderStart() {
    round = [];
    pane.innerHTML = words.length >= ROUND_SIZE
      ? `<p>Một Lượt chơi có ${ROUND_SIZE} câu: nghe từ rồi chọn nghĩa, hoặc điền từ còn thiếu vào câu.
           Đúng từ 4/${ROUND_SIZE} câu là Địa điểm nhận Sao.</p>
         <p class="hint">Chọn đáp án bằng chuột hoặc phím 1–4.</p>
         <button type="button" class="primary" data-act="start">Bắt đầu</button>`
      : '<p class="empty">Địa điểm này chưa đủ Từ để chơi.</p>';
  }

  function renderQuestion() {
    const i = picks.length;
    const q = round[i];
    const prompt = q.type === 'listen'
      ? `<p class="q-kind">Nghe và chọn nghĩa đúng</p>
         <p class="q-listen"><span class="listen-text" lang="en">${esc(q.word.word)}</span>
           <button type="button" class="speak" data-act="replay" aria-label="Nghe lại">🔊 Nghe lại</button></p>`
      : `<p class="q-kind">Chọn từ điền vào chỗ trống</p>
         <p class="q-sentence" lang="en">${esc(q.sentence)}</p>`;
    pane.innerHTML = `
      <p class="q-count">Câu ${i + 1}/${round.length}</p>
      ${prompt}
      <ol class="options">${q.options.map((o, k) => `
        <li><button type="button" data-pick="${k}" ${q.type === 'fill' ? 'lang="en"' : ''}>
          <kbd>${k + 1}</kbd> ${esc(o)}</button></li>`).join('')}
      </ol>
      <p class="feedback" role="status"></p>`;
    if (q.type === 'listen') say(q.word.word);
    pane.querySelector('[data-pick]').focus();
  }

  function answer(k) {
    const q = round[picks.length];
    if (!q || pane.querySelector('[data-act="next"]')) return;
    picks.push(k);
    const buttons = pane.querySelectorAll('[data-pick]');
    buttons.forEach((b, j) => {
      b.disabled = true;
      if (j === q.answer) b.classList.add('right');
      else if (j === k) b.classList.add('wrong');
    });
    const right = k === q.answer;
    const reveal = q.type === 'listen'
      ? `<span lang="en">${esc(q.word.word)}</span> = ${esc(q.word.meaning)}`
      : `<span lang="en">${esc(q.word.example)}</span>`;
    const fb = pane.querySelector('.feedback');
    fb.classList.add(right ? 'ok' : 'bad');
    fb.innerHTML = `${right ? '✅ Đúng rồi!' : `❌ Chưa đúng. Đáp án: <strong>${esc(q.options[q.answer])}</strong>`}<br>${reveal}`;
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'primary';
    next.dataset.act = 'next';
    next.textContent = picks.length < round.length ? 'Câu tiếp' : 'Xem kết quả';
    pane.append(next);
    next.focus();
  }

  function renderEnd() {
    const result = scoreRound(round, picks);
    const hadStar = progress.stars.includes(placeId);
    setProgress(recordRound(progress, placeId, result));
    document.dispatchEvent(new CustomEvent('roundend', { detail: { placeId, result } }));
    const msg = result.star
      ? (hadStar ? '⭐ Bạn vẫn giữ Sao của Địa điểm này.' : '⭐ Chúc mừng! Địa điểm này nhận được Sao.')
      : (hadStar ? 'Sao đã nhận vẫn được giữ. Chơi lại để luyện tiếp nhé.' : `Cần đúng 4/${ROUND_SIZE} câu để nhận Sao. Thử lại nhé!`);
    pane.innerHTML = `
      <p class="score">Bạn đúng <strong>${result.correct}/${round.length}</strong> câu</p>
      <p>${msg}</p>
      <button type="button" class="primary" data-act="start">Chơi lượt mới</button>`;
    pane.querySelector('button').focus();
  }

  pane.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) return answer(Number(pick.dataset.pick));
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') { round = makeRound(words); picks = []; renderQuestion(); }
    else if (act === 'next') picks.length < round.length ? renderQuestion() : renderEnd();
    else if (act === 'replay') say(round[picks.length].word.word);
  });

  document.addEventListener('keydown', (e) => {
    const k = Number(e.key) - 1;
    if (pane.hidden || !$('panel').classList.contains('open') || !(k >= 0 && k < 4)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (pane.querySelector(`[data-pick="${k}"]:not(:disabled)`)) { e.preventDefault(); answer(k); }
  });

  $('reset-progress').addEventListener('click', () => {
    if (confirm('Xoá mọi Sao và chơi lại từ đầu?')) setProgress(resetProgress());
  });
  renderStars();

  return {
    open(id, placeWords) {
      placeId = id;
      words = placeWords;
      round = [];
      selectTab(tabs[0]);
    },
  };
}
