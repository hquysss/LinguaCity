// Panel tabs, Minigame and Star menu.
import { owl, reward } from './buddy.js';
import { celebrate } from './effects.js';
import { PLACES } from './places.js';
import { levelFor, XP_PER_ANSWER, XP_PER_LEVEL, availableRoundModes, isCorrect, makeRound, scoreRound, recordRound, resetProgress, ROUND_SIZE, STAR_THRESHOLD } from './learning.js';
import { getProgress, setProgress } from './progress.js';
import { $, esc, icon } from './dom.js';

const MODES = {
  mixed: { title: 'Lượt kết hợp', description: 'Chọn nghĩa và điền từ vào câu.', icon: 'mix' },
  listen: { title: 'Nghe và chọn nghĩa', readTitle: 'Đọc và chọn nghĩa', description: 'Chọn nghĩa tiếng Việt của từ.', icon: 'sound' },
  fill: { title: 'Điền từ vào câu', description: 'Chọn từ tiếng Anh hợp với ngữ cảnh.', icon: 'pencil' },
  spell: { title: 'Nghe và gõ từ', readTitle: 'Gõ từ theo nghĩa', description: 'Viết đúng chính tả từ tiếng Anh.', icon: 'keyboard' },
};

function modeTitle(id) {
  const { title, readTitle } = MODES[id];
  return readTitle
    ? `<span class="listen-label">${title}</span><span class="read-label">${readTitle}</span>`
    : title;
}

// "9 chữ cái" or, for a multi-word Word, "2 từ · 9 chữ cái".
function letterHint(word) {
  const parts = word.split(/\s+/);
  const letters = word.replace(/[^\p{L}]/gu, '').length;
  return `${parts.length > 1 ? `${parts.length} từ · ` : ''}${letters} chữ cái`;
}

function renderStars() {
  const progress = getProgress();
  for (const btn of document.querySelectorAll('#place-list button[data-place]')) {
    btn.classList.toggle('has-star', progress.stars.includes(btn.dataset.place));
  }
  $('star-total').textContent = `⭐ ${progress.stars.length}/${PLACES.length} Sao`;
}

function revealAnswer(q) {
  const word = `<strong lang="en">${esc(q.word.word)}</strong>`;
  if (q.type === 'spell') return `${word} <span class="ipa">${esc(q.word.ipa)}</span> · ${esc(q.word.meaning)}`;
  return q.type === 'listen'
    ? `${word} · ${esc(q.word.meaning)}`
    : `${word} · ${esc(q.word.meaning)}<span class="game-example" lang="en">${esc(q.word.example)}</span>`;
}

/** Wire the learning tabs and return open(placeId, words) for the active Place. */
export function setupMinigame({ say, stopSpeaking, isPanelOpen, chime }) {
  const tabs = [...$('panel-tabs').querySelectorAll('[role=tab]')];
  const panel = $('panel');
  const pane = $('pane-game');
  let placeId, words = [], modes = [], mode, round = [], picks = [], index = 0;

  function focusScreen(target = pane.querySelector('h3')) {
    target.focus({ preventScroll: true });
    // Let the banner scroll out of view when the answers need more room.
    $('panel-tabs').scrollIntoView({ block: 'start' });
  }

  function selectTab(tab) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    }
    stopSpeaking();
    if (tab === $('tab-game')) {
      if (!round.length) renderStart();
      else return $('panel-tabs').scrollIntoView({ block: 'start' });
    }
    panel.scrollTop = 0;
  }
  for (const t of tabs) t.addEventListener('click', () => selectTab(t));
  $('panel-tabs').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
    selectTab(next);
  });

  function renderStart() {
    round = [];
    pane.innerHTML = `
      <h3 tabindex="-1">Chọn kiểu chơi</h3>
      ${modes.length ? `
        <p class="game-intro">${ROUND_SIZE} câu mỗi lượt · Đúng ${STAR_THRESHOLD}/${ROUND_SIZE} để nhận Sao<br>+${XP_PER_ANSWER} XP mỗi câu đúng · ${XP_PER_LEVEL} XP lên một cấp</p>
        <ul class="game-modes">${modes.map((id) => `
          <li><button type="button" data-mode="${id}">
            <span class="game-mode-icon" aria-hidden="true">${icon(MODES[id].icon)}</span>
            <span><strong>${modeTitle(id)}</strong><small>${MODES[id].description}</small></span>
            <span class="game-mode-arrow" aria-hidden="true">›</span>
          </button></li>`).join('')}
        </ul>
        <p class="game-hint">Dùng phím 1–4 để chọn đáp án.</p>`
      : '<p class="empty">Địa điểm này chưa đủ Từ để chơi.</p>'}`;
  }

  function listenControls() {
    return `<button type="button" class="speak" data-act="replay">${icon('sound')} Nghe lại</button>
      <button type="button" class="speak" data-act="slow">Nghe chậm</button>
      <small role="status" class="audio-warning"></small>`;
  }

  function playWord(slow = false) {
    const prompt = pane.querySelector('.game-prompt');
    const button = prompt.querySelector(slow ? '[data-act="slow"]' : '[data-act="replay"]');
    const warning = prompt.querySelector('.audio-warning');
    warning.textContent = '';
    prompt.classList.remove('no-audio');
    say(round[index].word.word, 0, button, slow ? .8 : 1, () => {
      prompt.classList.add('no-audio');
      warning.textContent = 'Không phát được âm thanh. Bạn có thể đọc gợi ý hoặc thử nghe lại.';
    });
  }

  function renderQuestion() {
    const q = round[index];
    if (q.type === 'spell') return renderSpell(q);
    const prompt = q.type === 'listen'
      ? `<h3 tabindex="-1"><span class="listen-label">Nghe từ và chọn nghĩa</span><span class="read-label">Đọc từ và chọn nghĩa</span></h3>
         <div class="q-listen"><strong class="listen-text" lang="en">${esc(q.word.word)}</strong>
           ${listenControls()}</div>`
      : `<h3 tabindex="-1">Điền từ vào chỗ trống</h3>
         <p class="q-sentence" lang="en">${esc(q.sentence).replaceAll('____', '<span class="game-blank">____</span>')}</p>`;
    pane.innerHTML = `
      ${progressHead()}
      <div class="game-prompt">${prompt}</div>
      <ol class="options">${q.options.map((o, k) => `
        <li><button type="button" data-pick="${k}" aria-keyshortcuts="${k + 1}" ${q.type === 'fill' ? 'lang="en"' : ''}>
          <kbd aria-hidden="true">${k + 1}</kbd><span>${esc(o)}</span></button></li>`).join('')}
      </ol>
      <p class="feedback" role="status"></p>`;
    focusScreen();
    if (q.type === 'listen') playWord();
  }

  function progressHead() {
    const segments = round.map((question, i) => {
      const state = i < index ? (isCorrect(question, picks[i]) ? 'correct' : 'incorrect') : i === index ? 'current' : '';
      return `<span class="${state}"></span>`;
    });
    return `
      <div class="game-meta"><span>${modeTitle(mode)}</span><span>Câu ${index + 1}/${round.length}</span></div>
      <div class="game-track" aria-hidden="true">${segments.join('')}</div>`;
  }

  // Spelling: hear the Word (or, with no English voice, read its meaning and IPA) and type it.
  function renderSpell(q) {
    pane.innerHTML = `
      ${progressHead()}
      <div class="game-prompt">
        <h3 tabindex="-1"><span class="listen-label">Nghe và gõ lại từ</span><span class="read-label">Đọc nghĩa và gõ từ tiếng Anh</span></h3>
        <div class="q-listen">
          ${listenControls()}
          <span class="read-label q-ipa">${esc(q.word.ipa)}</span>
        </div>
        <p class="q-hint">Nghĩa: <strong>${esc(q.word.meaning)}</strong> · ${letterHint(q.word.word)}<span class="read-label"> · bắt đầu bằng chữ <strong lang="en">${esc(q.word.word[0])}</strong></span></p>
      </div>
      <form class="spell-form">
        <input id="spell-input" type="text" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off"
          spellcheck="false" enterkeyhint="done" aria-label="Gõ từ tiếng Anh" placeholder="Gõ từ tiếng Anh…">
        <button type="submit" class="primary">Kiểm tra</button>
      </form>
      <button type="button" class="game-skip" data-act="skip">Bỏ qua và xem đáp án</button>
      <p class="feedback" role="status"></p>`;
    focusScreen($('spell-input'));
    playWord();
  }

  function answer(pick) {
    const q = round[index];
    if (!q || picks.length !== index) return;
    stopSpeaking();
    picks.push(pick);
    const right = isCorrect(q, pick);
    chime(right ? 'correct' : 'wrong', index);
    pane.querySelector('.game-track .current').className = right ? 'correct' : 'incorrect';
    for (const [j, button] of pane.querySelectorAll('[data-pick]').entries()) {
      button.disabled = true;
      if (j === q.answer) button.classList.add('right');
      else if (j === pick) button.classList.add('wrong');
    }
    const input = pane.querySelector('#spell-input');
    if (input) {
      input.readOnly = true;
      input.classList.add(right ? 'right' : 'wrong');
      for (const b of pane.querySelectorAll('.spell-form button, .game-skip')) b.disabled = true;
      pane.querySelector('.game-skip').hidden = true;
    }
    const feedback = pane.querySelector('.feedback');
    feedback.classList.add(right ? 'ok' : 'bad');
    feedback.innerHTML = `${owl(right ? 'happy' : 'oops')}<strong>${right ? '✓ Đúng rồi!' : '✕ Chưa đúng'}</strong><br>${revealAnswer(q)}`;
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'primary game-next';
    next.dataset.act = 'next';
    next.textContent = picks.length < round.length ? 'Câu tiếp' : 'Xem kết quả';
    pane.append(next);
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
    if (right) celebrate(feedback);
  }

  function renderEnd() {
    const result = scoreRound(round, picks);
    const progress = getProgress();
    const hadStar = progress.stars.includes(placeId);
    const earnedStar = result.star && !hadStar;
    const next = recordRound(progress, placeId, result);
    const levelUp = levelFor(next.xp) > levelFor(progress.xp);
    chime(earnedStar || levelUp ? 'star' : 'finish');
    setProgress(next);
    document.dispatchEvent(new CustomEvent('roundend', { detail: { placeId, result } }));
    let message = `Đúng ${STAR_THRESHOLD}/${ROUND_SIZE} câu để nhận Sao.`;
    if (hadStar) message = 'Bạn vẫn giữ Sao của Địa điểm này.';
    else if (result.star) message = 'Bạn đã nhận Sao cho Địa điểm này!';
    pane.innerHTML = `
      <div class="game-result${earnedStar ? ' earned-star' : ''}">
        ${earnedStar ? `<div class="game-star" aria-hidden="true">
          <span class="game-star-medal">★</span>
        </div>` : ''}
        <p>${modeTitle(mode)}</p>
        <h3 tabindex="-1">Kết quả lượt chơi</h3>
        ${reward(progress.xp, next.xp)}
        <p class="score"><strong>${result.correct}/${round.length}</strong> câu đúng</p>
        <p>${hadStar ? '<span aria-hidden="true">⭐</span> ' : ''}${message}</p>
      </div>
      <div class="game-actions">
        <button type="button" class="primary" data-mode="${mode}">Chơi lượt mới</button>
        <button type="button" class="game-secondary" data-act="modes">Đổi kiểu chơi</button>
      </div>
      <h4 class="game-review-title">Xem lại đáp án</h4>
      <ol class="game-review">${round.map((q, i) => {
        const right = isCorrect(q, picks[i]);
        return `<li>
          <div class="review-status ${right ? 'ok' : 'bad'}">
            Câu ${i + 1} · ${right ? 'Đúng' : 'Chưa đúng'}
          </div>
          <div>${revealAnswer(q)}</div>
          ${right ? '' : yourPick(q, picks[i])}
        </li>`;
      }).join('')}
      </ol>`;
    focusScreen();
    if (levelUp || earnedStar) celebrate(pane.querySelector('.prize'), true);
  }

  function yourPick(q, pick) {
    if (q.type !== 'spell') return `<small>Bạn chọn <span ${q.type === 'fill' ? 'lang="en"' : ''}>${esc(q.options[pick])}</span></small>`;
    return pick.trim() ? `<small>Bạn gõ <span lang="en">${esc(pick.trim())}</span></small>` : '<small>Bạn bỏ qua câu này</small>';
  }

  pane.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = $('spell-input').value;
    if (typed.trim()) answer(typed);
    else $('spell-input').focus();
  });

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
    if (act === 'replay' || act === 'slow') playWord(act === 'slow');
    if (act === 'skip') answer('');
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
    if ($('room').open || pane.hidden || !isPanelOpen() || !/^[1-4]$/.test(e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest('#radio')) return;
    const k = Number(e.key) - 1;
    if (pane.querySelector(`[data-pick="${k}"]:not(:disabled)`)) {
      e.preventDefault();
      answer(k);
    }
  });

  $('reset-progress').addEventListener('click', () => {
    if (confirm('Xoá mọi Sao và XP, đưa cấp độ về 1? Các từ đã nhớ vẫn được giữ.')) setProgress(resetProgress());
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
