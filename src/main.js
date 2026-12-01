import { PLACES } from './places.js';
import { parseVocabCsv } from './learning.js';
import { createCity } from './city.js';
import { setupMinigame } from './minigame.js';
import { setupInteraction } from './interaction.js';
import { setupWalk } from './walk.js';
import { setupStarMarkers } from './stars3d.js';
import { setupLearnBar } from './learnbar.js';

const $ = (id) => document.getElementById(id);
// 3D city behind the menu; null without WebGL, then the menu alone still teaches.
export const city = createCity($('scene'));
if (city) {
  import('./traffic.js').then((m) => m.addTraffic(city)) // ticket 07: buses, cars, people, fountain
    .then(() => import('./models.js')).then((m) => m.loadModels(city)) // ticket 08: GLBs from public/models/
    .then(() => starMarkers.update()); // star height follows the swapped-in model
}
// Hover glow, click/tap on a building, camera flights. Exported for later tickets (06/08/09).
export const interaction = city && setupInteraction(city, (id) => openPlace(id));
// ⭐ over starred buildings; call starMarkers.update() after swapping a building's model (ticket 08).
export const starMarkers = city && setupStarMarkers(city);
const panel = $('panel');
// Walk mode (toggle, character, follow camera, "Vào" at doors); the open panel pauses it.
export const walk = city && setupWalk(city, { open: (id) => openPlace(id), isPaused: () => panel.classList.contains('open') });
let wordsByPlace = {};
let lastTrigger = null;
let currentPlaceId = null;

// --- Speech: only en-* voices; speaker buttons stay hidden without one.
let enVoice = null;
function pickVoice() {
  const voices = speechSynthesis.getVoices();
  enVoice = voices.find((v) => v.lang === 'en-US') ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
  document.body.classList.toggle('has-voice', !!enVoice);
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
}
function speak(text) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = enVoice;
  u.lang = enVoice.lang;
  speechSynthesis.speak(u);
}

// --- Menu
const list = $('place-list');
for (const place of PLACES) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.place = place.id;
  btn.style.setProperty('--place-color', place.color);
  btn.innerHTML = `<span aria-hidden="true">${place.icon}</span> ${place.name}`;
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
const minigame = setupMinigame({ say: (text) => enVoice && speak(text) });
const learnBar = setupLearnBar();
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Fly the camera to the building first (when there is a city), then open its panel.
let flightSeq = 0;
async function openPlace(id, trigger = null) {
  const seq = ++flightSeq;
  await interaction?.flyTo(id);
  if (seq === flightSeq) showPanel(id, trigger); // not cancelled by Esc or another pick mid-flight
}

function showPanel(id, trigger) {
  const place = PLACES.find((p) => p.id === id);
  currentPlaceId = id;
  lastTrigger = trigger;
  $('panel-icon').textContent = place.icon;
  $('panel-name').textContent = place.name;
  $('panel-topic').textContent = place.topic;
  panel.style.setProperty('--place-color', place.color);
  const words = wordsByPlace[id] ?? [];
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
  minigame.open(id, words);
  panel.classList.add('open');
  learnBar.open(id);
  panel.setAttribute('aria-hidden', 'false');
  $('panel-close').focus();
}

function closePanel() {
  flightSeq++;
  interaction?.flyBack();
  if (!panel.classList.contains('open')) return;
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  window.speechSynthesis?.cancel();
  lastTrigger?.focus();
}

$('panel-close').addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });
$('word-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.speak');
  if (!btn || !enVoice) return;
  const w = wordsByPlace[currentPlaceId][btn.dataset.i];
  speak(btn.dataset.what === 'word' ? w.word : w.example);
});

// --- Load vocabulary
function showErrors(errors) {
  const box = $('csv-errors');
  box.innerHTML = `<strong>File từ vựng (vocab.csv) có lỗi, hãy sửa rồi tải lại trang:</strong><ul>${
    errors.map((e) => `<li>${e.line ? `Dòng ${e.line}: ` : ''}${esc(e.message)}</li>`).join('')}</ul>`;
  box.hidden = false;
}

try {
  const res = await fetch(`${import.meta.env.BASE_URL}vocab.csv`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { places, errors } = parseVocabCsv(await res.text());
  wordsByPlace = places;
  if (errors.length) showErrors(errors);
} catch (err) {
  showErrors([{ message: `Không tải được vocab.csv (${err.message}).` }]);
}
