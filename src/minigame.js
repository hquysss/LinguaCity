// Panel tabs, Minigame and Star menu.
import { PLACES } from './places.js';
import { availableRoundModes, makeRound, scoreRound, recordRound, resetProgress, ROUND_SIZE, STAR_THRESHOLD } from './learning.js';
import { getProgress, setProgress } from './progress.js';
import { $, esc } from './dom.js';

const MODES = {
  mixed: { title: 'Lượt kết hợp', description: 'Nghe từ và điền từ vào câu.', icon: '✦' },
  listen: { title: 'Nghe và chọn nghĩa', description: 'Chọn nghĩa tiếng Việt của từ.', icon: '♪' },
  fill: { title: 'Điền từ vào câu', description: 'Chọn từ tiếng Anh hợp với ngữ cảnh.', icon: 'Aa' },
};

function renderStars() {
  const progress = getProgress();
  for (const btn of document.querySelectorAll('#place-list button[data-place]')) {
    btn.classList.toggle('has-star', progress.stars.includes(btn.dataset.place));
  }
  $('star-total').textContent = `⭐ ${progress.stars.length}/${PLACES.length} Sao`;
}

function revealAnswer(q) {
  const word = `<strong lang="en">${esc(q.word.word)}</strong>`;
  return q.type === 'listen'
    ? `${word} · ${esc(q.word.meaning)}`
    : `${word} · ${esc(q.word.meaning)}<span class="game-example" lang="en">${esc(q.word.example)}</span>`;
}

/** Wire the learning tabs and return open(placeId, words) for the active Place. */
export function setupMinigame({ say, stopSpeaking, isPanelOpen }) {
  const tabs = [$('tab-words'), $('tab-game')];
  const panel = $('panel');
  const pane = $('pane-game');
  let placeId, words = [], modes = [], mode, round = [], picks = [], index = 0;

  function focusScreen() {
    pane.querySelector('h3').focus({ preventScroll: true });
    panel.scrollTop = 0;
  }

  function selectTab(tab) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    }
    stopSpeaking();
    if (tab === tabs[1] && !round.length) renderStart();
    panel.scrollTop = 0;
  }
  for (const t of tabs) t.addEventListener('click', () => selectTab(t));
  $('panel-tabs').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
    next.focus();
    selectTab(next);
  });

  function renderStart() {
    round = [];
    pane.innerHTML = `
      <h3 tabindex="-1">Chọn Lượt chơi</h3>
      ${modes.length ? `
        <p class="game-intro">${ROUND_SIZE} câu mỗi lượt · Đúng ${STAR_THRESHOLD}/${ROUND_SIZE} để nhận Sao</p>
        <ul class="game-modes">${modes.map((id) => `
          <li><button type="button" data-mode="${id}">
            <span class="game-mode-icon" aria-hidden="true">${MODES[id].icon}</span>
            <span><strong>${MODES[id].title}</strong><small>${MODES[id].description}</small></span>
            <span class="game-mode-arrow" aria-hidden="true">›</span>
          </button></li>`).join('')}
        </ul>
        <p class="game-hint">Dùng phím 1–4 để chọn đáp án.</p>`
      : '<p class="empty">Địa điểm này chưa đủ Từ để chơi.</p>'}`;
  }

  function renderQuestion() {
    const q = round[index];
    const prompt = q.type === 'listen'
      ? `<h3 tabindex="-1"><span class="listen-label">Nghe từ và chọn nghĩa</span><span class="read-label">Đọc từ và chọn nghĩa</span></h3>
         <div class="q-listen"><strong class="listen-text" lang="en">${esc(q.word.word)}</strong>
           <button type="button" class="speak" data-act="replay"><span aria-hidden="true">♪</span> Nghe từ</button></div>`
      : `<h3 tabindex="-1">Điền từ vào chỗ trống</h3>
         <p class="q-sentence" lang="en">${esc(q.sentence).replaceAll('____', '<span class="game-blank">____</span>')}</p>`;
    const segments = round.map((question, i) => {
      const state = i < index ? (picks[i] === question.answer ? 'correct' : 'incorrect') : i === index ? 'current' : '';
      return `<span class="${state}"></span>`;
    });
    pane.innerHTML = `
      <div class="game-meta"><span>${MODES[mode].title}</span><span>Câu ${index + 1}/${round.length}</span></div>
      <div class="game-track" aria-hidden="true">${segments.join('')}</div>
      <div class="game-prompt">${prompt}</div>
      <ol class="options">${q.options.map((o, k) => `
        <li><button type="button" data-pick="${k}" aria-keyshortcuts="${k + 1}" ${q.type === 'fill' ? 'lang="en"' : ''}>
          <kbd aria-hidden="true">${k + 1}</kbd><span>${esc(o)}</span></button></li>`).join('')}
      </ol>
      <p class="feedback" role="status"></p>`;
    focusScreen();
    if (q.type === 'listen') say(q.word.word);
  }

  function answer(k) {
    const q = round[index];
    if (!q || picks.length !== index) return;
    stopSpeaking();
    picks.push(k);
    const right = k === q.answer;
    pane.querySelector('.game-track .current').className = right ? 'correct' : 'incorrect';
    for (const [j, button] of pane.querySelectorAll('[data-pick]').entries()) {
      button.disabled = true;
      if (j === q.answer) button.classList.add('right');
      else if (j === k) button.classList.add('wrong');
    }
    const feedback = pane.querySelector('.feedback');
    feedback.classList.add(right ? 'ok' : 'bad');
    feedback.innerHTML = `<strong>${right ? '✓ Đúng rồi!' : '✕ Chưa đúng'}</strong><br>${revealAnswer(q)}`;
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'primary game-next';
    next.dataset.act = 'next';
    next.textContent = picks.length < round.length ? 'Câu tiếp' : 'Xem kết quả';
    pane.append(next);
    next.focus();
  }

  function renderEnd() {
    const result = scoreRound(round, picks);
    const progress = getProgress();
    const hadStar = progress.stars.includes(placeId);
    const earnedStar = result.star && !hadStar;
    setProgress(recordRound(progress, placeId, result));
    document.dispatchEvent(new CustomEvent('roundend', { detail: { placeId, result } }));
    let message = `Đúng ${STAR_THRESHOLD}/${ROUND_SIZE} câu để nhận Sao.`;
    if (hadStar) message = 'Bạn vẫn giữ Sao của Địa điểm này.';
    else if (result.star) message = 'Bạn đã nhận Sao cho Địa điểm này!';
    pane.innerHTML = `
      <div class="game-result${earnedStar ? ' earned-star' : ''}">
        ${earnedStar ? `<div class="game-star" aria-hidden="true">
          <span class="game-star-medal">★</span>
          <span class="game-star-burst"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
        </div>` : ''}
        <p>${MODES[mode].title}</p>
        <h3 tabindex="-1">Kết quả Lượt chơi</h3>
        <p class="score"><strong>${result.correct}/${round.length}</strong> câu đúng</p>
        <p>${hadStar ? '<span aria-hidden="true">⭐</span> ' : ''}${message}</p>
      </div>
      <div class="game-actions">
        <button type="button" class="primary" data-mode="${mode}">Chơi lượt mới</button>
        <button type="button" class="game-secondary" data-act="modes">Đổi kiểu chơi</button>
      </div>
      <h4 class="game-review-title">Xem lại đáp án</h4>
      <ol class="game-review">${round.map((q, i) => `
        <li>
          <div class="review-status ${picks[i] === q.answer ? 'ok' : 'bad'}">
            Câu ${i + 1} · ${picks[i] === q.answer ? 'Đúng' : 'Chưa đúng'}
          </div>
          <div>${revealAnswer(q)}</div>
          ${picks[i] !== q.answer ? `<small>Bạn chọn <span ${q.type === 'fill' ? 'lang="en"' : ''}>${esc(q.options[picks[i]])}</span></small>` : ''}
        </li>`).join('')}
      </ol>`;
    focusScreen();
  }

  pane.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) return answer(Number(pick.dataset.pick));

    const selectedMode = e.target.closest('[data-mode]')?.dataset.mode;
    if (modes.includes(selectedMode)) {
      mode = selectedMode;
      round = makeRound(words, Math.random, mode);
      picks = [];
      index = 0;
      renderQuestion();
      return;
    }

    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'replay') say(round[index].word.word);
    if (act === 'next') {
      stopSpeaking();
      index++;
      if (index < round.length) renderQuestion();
      else renderEnd();
    }
    if (act === 'modes') {
      renderStart();
      focusScreen();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (pane.hidden || !isPanelOpen() || !/^[1-4]$/.test(e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = Number(e.key) - 1;
    if (pane.querySelector(`[data-pick="${k}"]:not(:disabled)`)) {
      e.preventDefault();
      answer(k);
    }
  });

  $('reset-progress').addEventListener('click', () => {
    if (confirm('Xoá mọi Sao và chơi lại từ đầu?')) setProgress(resetProgress());
  });
  document.addEventListener('progresschange', renderStars);
  renderStars();

  return {
    open(id, placeWords) {
      placeId = id;
      words = placeWords;
      modes = availableRoundModes(words);
      round = [];
      pane.replaceChildren();
      selectTab(tabs[0]);
    },
  };
}
