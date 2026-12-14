// Hội thoại tab: one short conversation per Place, read line by line or played as a whole.
import { markWords } from './learning.js';
import { $, esc, icon } from './dom.js';

/**
 * `say(text, voice)` reads one line in speaker voice 0 or 1; `sayAll(items, onLine)` reads lines in turn
 * and calls onLine(i) as each starts, then onLine(-1) at the end; `stopSpeaking()` stops either.
 * Returns { open(lines, words) } to call when a Place's panel opens.
 */
export function setupDialogue({ say, sayAll, stopSpeaking }) {
  const pane = $('pane-talk');
  let lines = [];
  let voices = [];

  function playing(i) {
    for (const li of pane.querySelectorAll('.talk-line')) li.classList.toggle('speaking', Number(li.dataset.i) === i);
    pane.querySelector('.speaking')?.scrollIntoView({ block: 'nearest' });
    const play = pane.querySelector('[data-act="play-all"]');
    if (play) {
      play.dataset.playing = i >= 0;
      play.textContent = i >= 0 ? '■ Dừng' : '▶ Nghe cả đoạn';
    }
  }

  pane.addEventListener('click', (e) => {
    const term = e.target.closest('[data-meaning]');
    if (term) {
      const bubble = term.closest('.talk-bubble');
      const open = term.getAttribute('aria-expanded') !== 'true';
      for (const button of bubble.querySelectorAll('[data-meaning]')) {
        button.setAttribute('aria-expanded', button === term && open);
      }
      bubble.querySelector('.definition').textContent = open ? `${term.textContent} · ${term.dataset.meaning}` : '';
      return;
    }
    const one = e.target.closest('[data-line]');
    if (one) {
      const i = Number(one.dataset.line);
      playing(-1);
      say(lines[i].line, voices[i], one);
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act?.dataset.act === 'play-all') {
      if (act.dataset.playing === 'true') {
        stopSpeaking();
        playing(-1);
      } else sayAll(lines.map((l, i) => ({ text: l.line, voice: voices[i] })), playing);
    }
    if (act?.dataset.act === 'meanings') {
      const hide = pane.querySelector('.talk').classList.toggle('hide-meaning');
      act.setAttribute('aria-pressed', hide);
      act.textContent = hide ? 'Hiện nghĩa' : 'Ẩn nghĩa';
    }
  });

  return {
    open(placeLines, words) {
      lines = placeLines;
      const speakers = [...new Set(lines.map((l) => l.speaker))];
      voices = lines.map((l) => speakers.indexOf(l.speaker) % 2);
      if (!lines.length) {
        pane.innerHTML = '<p class="empty">Địa điểm này chưa có hội thoại.</p>';
        return;
      }
      const marked = (text) => markWords(text, words).map((p) => (p.word
        ? `<button type="button" data-meaning="${esc(p.word.meaning)}" aria-expanded="false">${esc(p.text)}</button>`
        : esc(p.text))).join('');
      pane.innerHTML = `
        <div class="talk-tools">
          <button type="button" class="primary needs-voice" data-act="play-all">▶ Nghe cả đoạn</button>
          <button type="button" class="game-secondary" data-act="meanings" aria-pressed="false">Ẩn nghĩa</button>
        </div>
        <p class="talk-intro">Đọc to theo từng vai. Chạm vào từ tô màu để xem nghĩa.</p>
        <ol class="talk">${lines.map((l, i) => `
          <li class="talk-line ${voices[i] ? 'side-b' : 'side-a'}" data-i="${i}">
            <span class="talk-speaker" lang="en">${esc(l.speaker)}</span>
            <div class="talk-bubble">
              <p class="talk-text"><span lang="en">${marked(l.line)}</span>
                <button type="button" class="speak" data-line="${i}" aria-label="Nghe câu này">${icon('sound')}</button></p>
              <p class="definition" role="status"></p>
              <p class="talk-meaning">${esc(l.meaning)}</p>
            </div>
          </li>`).join('')}
        </ol>`;
    },
    stop() {
      playing(-1);
    },
  };
}
