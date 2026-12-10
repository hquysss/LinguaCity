import { PLACES } from './places.js';
import { parseVocabCsv } from './learning.js';
import { createCity } from './city.js';
import { setupMinigame } from './minigame.js';
import { setupInteraction } from './interaction.js';
import { setupWalk } from './walk.js';
import { setupStarMarkers } from './stars3d.js';
import { setupLearnBar } from './learnbar.js';
import { getProgress } from './progress.js';
import { $, esc } from './dom.js';

// 3D city behind the menu; null without WebGL, then the menu alone still teaches.
export const city = createCity($('scene'));
if (city) {
  import('./traffic.js').then((m) => m.addTraffic(city)) // ticket 07: buses, cars, people, fountain
    .then(() => import('./models.js')).then((m) => m.loadModels(city)) // ticket 08: GLBs from public/models/
    .then(() => starMarkers.update()) // star height follows the swapped-in model
    .catch((err) => console.error('Xe cộ / model GLB không tải được, thành phố vẫn dùng được:', err));
}
// Graphics quality (city.js QUALITY): saved per browser, applied on reload.
const qualitySelect = $('quality');
if (city) {
  qualitySelect.value = city.quality;
  qualitySelect.addEventListener('change', () => {
    const url = new URL(location.href);
    try {
      localStorage.setItem('lc-quality', qualitySelect.value);
      url.searchParams.delete('quality');
    } catch {
      url.searchParams.set('quality', qualitySelect.value);
    }
    if (url.href === location.href) location.reload();
    else location.replace(url.href);
  });
} else qualitySelect.closest('label').hidden = true;
// Hover glow, click/tap on a building, camera flights.
export const interaction = city && setupInteraction(city, (id) => openPlace(id));
// ⭐ over starred buildings; call starMarkers.update() after swapping a building's model (ticket 08).
export const starMarkers = city && setupStarMarkers(city);
const panel = $('panel');
/** The one place that says whether the learning panel shows. */
const isPanelOpen = () => panel.classList.contains('open');
// Walk mode (toggle, character, follow camera, "Vào" at doors); the open panel pauses it.
export const walk = city && setupWalk(city, { open: (id) => openPlace(id), isPaused: isPanelOpen });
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
const minigame = setupMinigame({ say: (text) => enVoice && speak(text), isPanelOpen });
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
  renderPanelStar();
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
  if (!isPanelOpen()) return;
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  window.speechSynthesis?.cancel();
  // Back to the menu button that opened it; else (building click, "Vào", or walking, where keys inside
  // the menu are ignored and the walk toggle is still disabled) to the 3D scene, so WASD/E work at once.
  ((!walk?.walking && lastTrigger) || $('scene')).focus();
}

// Keep Tab inside the open panel (role="dialog").
panel.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const f = [...panel.querySelectorAll('button:not(:disabled)')].filter((b) => b.tabIndex >= 0 && b.offsetParent);
  const edge = e.shiftKey ? f[0] : f[f.length - 1];
  if (document.activeElement !== edge) return;
  e.preventDefault();
  (e.shiftKey ? f[f.length - 1] : f[0]).focus();
});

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
