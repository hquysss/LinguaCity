import { $, esc, icon } from './dom.js';
import { celebrate, revealText } from './effects.js';
import { owl } from './buddy.js';
import { markWords } from './learning.js';

const illustrations = import.meta.glob('./vocab/*.webp', { eager: true, import: 'default', query: '?url' });

// Remembered words are self-assessments, separate from Stars earned in a Round.
const remembered = new Set();
const storageKey = 'lingua-city.words';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) saved.forEach(key => remembered.add(key));
} catch { /* In private mode, keep the marks for this session. */ }

export function renderWords(unit, words, { say, stopSpeaking, chime }) {
  const pane = $('pane-words');
  if (!words.length) {
    pane.onkeydown = null;
    pane.innerHTML = '<p class="empty">Bài này chưa có từ vựng.</p>';
    return;
  }

  const keys = words.map(w => `${unit.id}:${w.word}`);
  let index = 0;
  let hidden = false;
  pane.innerHTML = `
    <div class="word-card sheet">
      <div class="word-tools">
        <span>${icon('bookmark')} <span id="word-position"></span></span>
        <button type="button" id="toggle-meaning"></button>
      </div>
      <div class="word-detail" aria-live="polite" aria-atomic="true">
        <img id="word-image" width="144" height="144" alt="" hidden>
        <div class="word-line">
          <h3 lang="en" id="word"></h3>
          <button type="button" class="speak" data-what="word" aria-label="Nghe từ">${icon('sound')}</button>
        </div>
        <p class="ipa" id="ipa"></p>
        <p id="meaning"></p>
        <div class="example">
          <span aria-hidden="true">“</span>
          <p lang="en" id="example"></p>
          <button type="button" class="speak" data-what="example" aria-label="Nghe câu ví dụ">${icon('sound')}</button>
        </div>
      </div>
      <div class="word-controls">
        <button type="button" id="prev-word" class="game-secondary" aria-label="Từ trước" aria-keyshortcuts="ArrowLeft">
          ${icon('back')}<span>Từ trước</span>
        </button>
        <button type="button" id="remember">${icon('check')} Đã nhớ</button>
        <button type="button" id="next-word" class="primary" aria-label="Từ tiếp" aria-keyshortcuts="ArrowRight">
          <span>Từ tiếp</span>${icon('next')}
        </button>
      </div>
    </div>
    <div class="word-index sheet">
      <div class="index-title">
        <h3>${icon('list')} Từ trong bài</h3>
        <span id="word-count" role="status"></span>
      </div>
      <progress id="word-progress" max="${words.length}" aria-label="Số từ đã nhớ"></progress>
      <ol id="word-list">${words.map((w, i) => `
        <li><button type="button" data-i="${i}">
          <span class="word-number">${i + 1}</span>
          <span lang="en">${esc(w.word)}</span>
          <span class="known">${icon('check')}<span class="sr-only">Đã nhớ</span></span>
        </button></li>`).join('')}
      </ol>
    </div>`;

  const card = pane.querySelector('.word-card');
  const entries = [...$('word-list').querySelectorAll('button')];
  function updateMarks() {
    const count = keys.filter(key => remembered.has(key)).length;
    $('word-progress').value = count;
    $('word-count').textContent = `${count}/${words.length} đã nhớ`;
    $('remember').setAttribute('aria-pressed', remembered.has(keys[index]));
    entries.forEach((entry, i) => {
      entry.querySelector('.known').hidden = !remembered.has(keys[i]);
    });
    return count;
  }
  function updateMeaning() {
    $('toggle-meaning').innerHTML = hidden ? `${icon('eye')} Hiện nghĩa` : `${icon('eye-off')} Ẩn nghĩa`;
    $('meaning').textContent = hidden ? '••••••' : words[index].meaning;
    $('meaning').setAttribute('aria-hidden', hidden);
  }
  function show(i) {
    const direction = Math.sign(i - index);
    index = (i + words.length) % words.length;
    stopSpeaking();
    const w = words[index];
    $('word-position').textContent = `Từ ${index + 1} / ${words.length}`;
    $('word').textContent = w.word;
    const image = $('word-image');
    const key = w.word.toLowerCase().replace(/\s+/g, '-');
    const src = illustrations[`./vocab/${key}.webp`];
    image.hidden = !src;
    if (src) image.src = src;
    $('ipa').textContent = w.ipa;
    $('example').innerHTML = markWords(w.example, [w]).map(part =>
      part.word ? `<mark>${esc(part.text)}</mark>` : esc(part.text)).join('');
    for (const entry of entries) entry.removeAttribute('aria-current');
    entries[index].setAttribute('aria-current', 'true');
    updateMeaning();
    updateMarks();
    if (direction) revealText(card.querySelector('.word-detail'), direction);
  }

  $('remember').onclick = () => {
    const key = keys[index];
    if (remembered.has(key)) remembered.delete(key);
    else remembered.add(key);
    try { localStorage.setItem(storageKey, JSON.stringify([...remembered])); } catch {}
    const count = updateMarks();
    revealText($('word-count'));
    if (remembered.has(key)) {
      const complete = count === words.length;
      celebrate(complete ? card : $('remember'), complete);
      chime(complete ? 'finish' : 'remember');
    }
  };
  $('toggle-meaning').onclick = () => {
    hidden = !hidden;
    updateMeaning();
    revealText($('meaning'));
  };
  $('prev-word').onclick = () => show(index - 1);
  $('next-word').onclick = () => show(index + 1);
  entries.forEach((entry, i) => {
    entry.onclick = () => {
      show(i);
      if (card.getBoundingClientRect().bottom <= entry.getBoundingClientRect().top) {
        $('toggle-meaning').focus({ preventScroll: true });
        card.scrollIntoView({ block: 'start' });
      }
    };
  });
  pane.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    show(index + step);
    if (e.target.closest('#word-list')) entries[index].focus();
  };
  for (const button of pane.querySelectorAll('.speak')) {
    button.onclick = () => say(words[index][button.dataset.what], 0, button);
  }
  show(0);
}

export function renderGrammar(unit, chime) {
  const pane = $('pane-grammar');
  pane.innerHTML = `
    <div class="practice sheet">
      <h3>${esc(unit.grammar)}</h3>
      <p lang="en" class="q-sentence">${esc(unit.question).replace('___', '<span class="game-blank">___</span>')}</p>
      <ol lang="en" class="options">${unit.choices.map((choice, i) => `
        <li><button type="button" data-choice="${i}" aria-pressed="false">
          <kbd>${'ABC'[i]}</kbd> ${esc(choice)}
        </button></li>`).join('')}</ol>
      <p class="feedback" role="status"></p>
    </div>
    <div class="practice-task sheet">
      <h3>${icon('pencil')} Luyện nói và viết</h3>
      <p>${esc(unit.task)}</p>
    </div>`;
  pane.onclick = event => {
    const pick = event.target.closest('[data-choice]');
    if (!pick || pick.getAttribute('aria-pressed') === 'true') return;
    const correct = Number(pick.dataset.choice) === unit.answer;
    for (const button of pane.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button === pick);
      button.classList.toggle('right', Number(button.dataset.choice) === unit.answer);
      button.classList.toggle('wrong', button === pick && !correct);
    }
    chime(correct ? 'correct' : 'wrong');
    const answer = esc(unit.choices[unit.answer]);
    const feedback = pane.querySelector('.feedback');
    feedback.className = `feedback ${correct ? 'ok' : 'bad'}`;
    feedback.innerHTML = `${owl(correct ? 'happy' : 'oops')}<strong>${correct ? '✓ Chính xác!' : `Đáp án đúng là “${answer}”.`}</strong> ${esc(unit.why)}`;
    feedback.scrollIntoView({ block: 'nearest' });
    if (correct) celebrate(feedback);
  };
}
