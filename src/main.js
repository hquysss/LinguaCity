import { UNITS } from './units.js';
import { PLACES, placeFromSearch } from './places.js';
import { parseDialogueCsv, parseVocabCsv } from './learning.js';
import { setupMinigame } from './minigame.js';
import { setupLearnBar } from './learnbar.js';
import { setupDialogue } from './dialogue.js';
import { setupRadio } from './radio.js';
import { getProgress } from './progress.js';
import { $, esc, prefersReducedMotion } from './dom.js';

const vocabulary = loadCsv('vocab.csv', 'File từ vựng', parseVocabCsv);
const dialogues = loadCsv('dialogues.csv', 'File hội thoại', parseDialogueCsv);
const radio = setupRadio();

// Keep learning available while the 3D modules download, including on slow connections.
export let city = null, interaction = null, walk = null, starMarkers = null;
const panel = $('panel');
const map = $('map');
const isPanelOpen = () => panel.classList.contains('open');
let linkedPlace = placeFromSearch(location.search);

let currentWords = [];
let lastTrigger = null;
let currentPlaceId = null;

// --- Speech: only en-* voices; speaker buttons stay hidden without one.
// A second English voice (if any) reads the other role in a dialogue; else the same voice, a little higher.
let enVoice = null, otherVoice = null;
function pickVoice() {
  const voices = speechSynthesis.getVoices();
  enVoice = voices.find((v) => v.lang === 'en-US') ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
  otherVoice = voices.find((v) => v !== enVoice && v.lang === enVoice?.lang)
    ?? voices.find((v) => v !== enVoice && v.lang.startsWith('en')) ?? null;
  document.body.classList.toggle('has-voice', !!enVoice);
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
}
function utterance(text, role = 0) {
  const u = new SpeechSynthesisUtterance(text);
  u.voice = role && otherVoice ? otherVoice : enVoice;
  u.lang = u.voice.lang;
  if (role && !otherVoice) u.pitch = 1.25;
  return u;
}
function speak(text, role = 0, button) {
  speakAll([{ text, voice: role }], null, button);
}
// Read lines one after another; onLine(i) as line i starts, onLine(-1) when done or stopped.
let queueSeq = 0;
function speakAll(items, onLine, button) {
  const seq = ++queueSeq;
  speechSynthesis.cancel();
  panel.querySelector('.speak.active')?.classList.remove('active');
  button?.classList.add('active');
  radio.setSpeaking(true);
  items.forEach(({ text, voice }, i) => {
    const u = utterance(text, voice);
    u.onstart = () => seq === queueSeq && onLine?.(i);
    if (i === items.length - 1) u.onend = u.onerror = () => {
      if (seq !== queueSeq) return;
      button?.classList.remove('active');
      radio.setSpeaking(false);
      onLine?.(-1);
    };
    speechSynthesis.speak(u);
  });
}
function stopSpeaking() {
  queueSeq++;
  window.speechSynthesis?.cancel();
  panel.querySelector('.speak.active')?.classList.remove('active');
  radio.setSpeaking(false);
  dialogue.stop();
}

// --- Menu
const list = $('place-list');
for (const place of PLACES) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.place = place.id;
  btn.style.setProperty('--place-color', place.color);
  btn.setAttribute('aria-haspopup', 'dialog');
  const numbers = UNITS.filter(u => u.place === place.id).map(u => u.id);
  btn.innerHTML = `<span class="place-icon" aria-hidden="true">${place.icon}</span>
    <span class="place-label"><strong lang="en">${place.name}</strong><small>Unit ${numbers.join(' &amp; ')}<span> · ${place.topic}</span></small></span>`;
  btn.addEventListener('click', () => openPlace(place.id, btn));
  li.append(btn);
  list.append(li);
}
// Arrow keys move between Places; Tab/Enter work natively.
list.addEventListener('keydown', (e) => {
  const buttons = [...list.querySelectorAll('button')];
  const i = buttons.indexOf(document.activeElement);
  const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]; // left/right for the phone strip
  if (i < 0 || !step) return;
  e.preventDefault();
  buttons[(i + step + buttons.length) % buttons.length].focus();
});

// --- Learning panel
const minigame = setupMinigame({
  chime: radio.chime,
  say: (text) => enVoice && speak(text, 0, $('pane-game').querySelector('.speak')),
  stopSpeaking,
  isPanelOpen,
});
const dialogue = setupDialogue({
  say: (text, role, button) => enVoice && speak(text, role, button),
  sayAll: (items, onLine) => enVoice && speakAll(items, onLine),
  stopSpeaking,
});
const learnBar = setupLearnBar({ isPanelOpen });

// Header Sao of the open Place (story 20).
function renderPanelStar() {
  const has = getProgress().stars.includes(currentPlaceId);
  $('panel-star').textContent = has ? '⭐ Đã đạt Sao' : '☆ Chưa có Sao';
  $('panel-star').classList.toggle('has-star', has);
}
document.addEventListener('progresschange', renderPanelStar);

// Fly the camera to the building first (when there is a city), then open its panel.
let flightSeq = 0;
async function openPlace(id, trigger = null) {
  const seq = ++flightSeq;
  if (interaction) radio.chime('flight');
  const [places, talks] = await Promise.all([vocabulary, dialogues, interaction?.flyTo(id)]);
  if (seq === flightSeq) showPanel(id, trigger, places[id] ?? [], talks[id] ?? []); // not cancelled by Esc or another pick mid-flight
}

function showPanel(id, trigger, words, talk) {
  const place = PLACES.find((p) => p.id === id);
  currentPlaceId = id;
  lastTrigger = trigger;
  $('panel-icon').textContent = place.icon;
  $('panel-name').textContent = place.name;
  $('panel-topic').textContent = place.topic;
  renderPanelStar();
  panel.style.setProperty('--place-color', place.color);
  const units = UNITS.filter(u => u.place === id);
  const listUnits = $('unit-list');
  listUnits.innerHTML = units.map(u => {
    const title = `<span lang="en">Unit ${u.id} · ${esc(u.title)}</span>`;
    return units.length === 1 ? `<strong>${title}</strong>` : `<button type="button" data-unit="${u.id}">${title}</button>`;
  }).join('');
  function selectUnit(unit) {
    for (const button of listUnits.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', Number(button.dataset.unit) === unit.id);
    }
    const matches = row => row.unit === undefined || row.unit === unit.id;
    renderUnit(id, unit, words.filter(matches), talk.filter(matches));
  }
  listUnits.onclick = event => {
    const button = event.target.closest('button[aria-pressed="false"]');
    if (button) selectUnit(units.find(u => u.id === Number(button.dataset.unit)));
  };
  selectUnit(units[0]);
  radio.lesson(id);
  panel.classList.add('open');
  list.querySelector('[aria-current]')?.removeAttribute('aria-current');
  list.querySelector(`[data-place="${id}"]`).setAttribute('aria-current', 'location');
  panel.scrollTop = 0;
  city?.setLearningOpen(true);
  learnBar.open(id);
  panel.setAttribute('aria-hidden', 'false');
  $('panel-close').focus();
  map.inert = true;
}

function renderUnit(id, unit, words, talk) {
  const practice = $('practice');
  practice.innerHTML = `
    <strong>${esc(unit.grammar)}</strong>
    <p lang="en">${esc(unit.question)}</p>
    <div lang="en">${unit.choices.map((choice, i) =>
      `<button type="button" data-choice="${i}" aria-pressed="false">${esc(choice)}</button>`).join('')}</div>
    <p role="status"></p>
    <p><b>Luyện nói / viết</b> · ${esc(unit.task)}</p>`;
  practice.onclick = event => {
    const pick = event.target.closest('button');
    if (!pick) return;
    for (const button of practice.querySelectorAll('button')) button.setAttribute('aria-pressed', button === pick);
    const correct = Number(pick.dataset.choice) === unit.answer;
    practice.querySelector('[role="status"]').textContent =
      (correct ? 'Chính xác! ' : 'Đáp án đúng là “' + unit.choices[unit.answer] + '”. ') + unit.why;
  };
  currentWords = words;
  $('word-list').innerHTML = words.length
    ? words.map((w, i) => `
      <li>
        <div class="word-line">
          <strong lang="en">${esc(w.word)}</strong>
          <span class="ipa">${esc(w.ipa)}</span>
          <button type="button" class="speak" data-i="${i}" data-what="word" aria-label="Nghe từ ${esc(w.word)}">🔊</button>
        </div>
        <p class="meaning">${esc(w.meaning)}</p>
        <p class="example"><span lang="en">${esc(w.example)}</span>
          <button type="button" class="speak" data-i="${i}" data-what="example" aria-label="Nghe câu ví dụ">🔊</button></p>
      </li>`).join('')
    : '<li class="empty">Địa điểm này chưa có Từ.</li>';
  dialogue.open(talk, words);
  minigame.open(id, words);
}

function closePanel() {
  flightSeq++;
  interaction?.flyBack();
  if (!isPanelOpen()) return;
  panel.classList.remove('open');
  radio.map();
  list.querySelector('[aria-current]')?.removeAttribute('aria-current');
  map.inert = false;
  city?.setLearningOpen(false);
  if (linkedPlace) {
    linkedPlace = null;
    const url = new URL(location.href);
    url.searchParams.delete('place');
    history.replaceState(history.state, '', url);
    startMap();
  }
  panel.setAttribute('aria-hidden', 'true');
  stopSpeaking();
  // Back to the menu button that opened it; else (building click, "Vào", or walking, where keys inside
  // the menu are ignored and the walk toggle is still disabled) to the 3D scene, so WASD/E work at once.
  ((!walk?.walking && lastTrigger) || $('scene')).focus();
}

// Keep Tab inside the open panel (role="dialog").
panel.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const f = [...panel.querySelectorAll('button:enabled, input:enabled')].filter((b) => b.tabIndex >= 0 && b.getClientRects().length);
  const edge = e.shiftKey ? f[0] : f[f.length - 1];
  if (document.activeElement !== edge) return;
  e.preventDefault();
  (e.shiftKey ? f[f.length - 1] : f[0]).focus();
});

$('panel-close').addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !radio.isOpen()) closePanel();
});
$('word-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.speak');
  if (!btn || !enVoice) return;
  const w = currentWords[btn.dataset.i];
  speak(btn.dataset.what === 'word' ? w.word : w.example, 0, btn);
});

// --- Load vocabulary and dialogues (both CSV files the team edits)
function showErrors(label, file, errors) {
  const box = $('csv-errors');
  box.insertAdjacentHTML('beforeend', `<strong>${label} (${file}) có lỗi, hãy sửa rồi tải lại trang:</strong><ul>${
    errors.map((e) => `<li>${e.line ? `Dòng ${e.line}: ` : ''}${esc(e.message)}</li>`).join('')}</ul>`);
  box.hidden = false;
}

async function loadCsv(file, label, parse) {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}${file}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { places, errors } = parse(await res.text());
    if (errors.length) showErrors(label, file, errors);
    return places;
  } catch (err) {
    showErrors(label, file, [{ message: `Không tải được ${file} (${err.message}).` }]);
    return {};
  }
}

async function loadMap() {
  const { setupExploration } = await import('./exploration.js');
  const view = setupExploration($('scene'), openPlace, isPanelOpen, radio.chime);
  if (!view) return;
  ({ city, interaction, walk, starMarkers } = view);
  city.setLearningOpen(isPanelOpen());
  const quality = $('quality');
  quality.value = city.quality;
  quality.closest('label').hidden = false;
  quality.addEventListener('change', () => {
    const url = new URL(location.href);
    try {
      localStorage.setItem('lc-quality', quality.value);
      url.searchParams.delete('quality');
    } catch {
      url.searchParams.set('quality', quality.value);
    }
    if (url.href === location.href) location.reload();
    else location.replace(url.href);
  });
}

const start = $('start');

// A change to reduced motion can cancel an animation while we're waiting.
function animationsDone(element) {
  return Promise.allSettled(element.getAnimations().map(animation => animation.finished));
}

async function revealMap() {
  if (prefersReducedMotion()) return;
  const { top, height } = start.getBoundingClientRect();
  document.body.style.setProperty('--start-y', `${top + height / 2}px`);
  document.body.classList.add('entering');
  await animationsDone(map);
  document.body.classList.remove('entering');
  document.body.style.removeProperty('--start-y');
}

function startMap() {
  return loadMap().catch((err) => console.error('Không tải được bản đồ 3D:', err));
}

// A QR scan goes straight to the lesson. Only load WebGL if the learner goes back to the map.
async function openLinkedPlace(place) {
  start.disabled = true;
  start.textContent = `Đang mở ${place.name}…`;
  const [places, talks] = await Promise.all([vocabulary, dialogues]);
  $('welcome').hidden = true;
  showPanel(place.id, null, places[place.id] ?? [], talks[place.id] ?? []);
}

async function startCity() {
  start.disabled = true;
  start.textContent = 'Đang mở…';
  const feedback = animationsDone(start);
  const ready = startMap();
  const frame = ready.then(() => new Promise(requestAnimationFrame));
  // If the map misses the deadline, give access to the menu immediately.
  const timeout = new Promise(resolve => setTimeout(resolve, 1500));
  const loaded = await Promise.race([Promise.all([frame, feedback]), timeout]);
  if (loaded) await revealMap();
  radio.map();
  $('welcome').hidden = true;
  map.inert = false;
  $('scene').focus();
}

if (linkedPlace) openLinkedPlace(linkedPlace);
else start.addEventListener('click', startCity, { once: true });
