import { createAudio } from './audio.js';
import { $ } from './dom.js';

const songs = {
  sunny: 'Nắng đầu phố',
  cafe: 'Cà phê chiều',
  clouds: 'Mây lững lờ',
};
const playlist = Object.keys(songs);
const themes = {
  school: 'sunny', supermarket: 'sunny',
  cafe: 'cafe', park: 'cafe',
  hospital: 'clouds', library: 'clouds',
};

const KEY = 'lingua-city.radio';
function preferences() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  return {
    music: saved?.music !== false,
    effects: saved?.effects !== false,
    volume: Number.isFinite(saved?.volume) ? Math.min(100, Math.max(0, saved.volume)) : 40,
    song: playlist.includes(saved?.song) ? saved.song : null,
  };
}

export function setupRadio() {
  const radio = $('radio');
  const player = $('radio-player');
  const isOpen = () => !!player.showPopover && player.matches(':popover-open');
  const prefs = preferences();
  let theme = 'sunny';
  let speaking = false;
  let active = false;
  const audio = createAudio(() => {
    prefs.music = false;
    $('radio-error').textContent = 'Không phát được nhạc. Hãy thử lại.';
    render();
  });

  function render() {
    const song = prefs.song ?? theme;
    const playing = active && prefs.music;
    radio.classList.toggle('playing', playing);
    radio.dataset.song = song;
    $('song').textContent = songs[song];
    $('play').setAttribute('aria-label', playing ? 'Tạm dừng nhạc' : 'Phát nhạc');
    $('volume').value = prefs.volume;
    $('effects').checked = prefs.effects;
    $('auto-song').checked = !prefs.song;
    audio.update(song, playing, prefs.volume, prefs.effects, speaking);
  }

  function save() {
    render();
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
  }

  function chime(event, step) {
    if (prefs.effects && !speaking) audio.chime(event, step);
  }

  // The first interaction may be Start, the radio itself, or a lesson opened by QR.
  function activate() {
    if (radio.hidden) return;
    try {
      audio.unlock();
      if (!active) {
        active = true;
        render();
      }
    } catch {
      radio.hidden = true;
    }
  }

  function skip(direction) {
    const i = playlist.indexOf(prefs.song ?? theme);
    prefs.song = playlist[(i + direction + playlist.length) % playlist.length];
    prefs.music = true;
    $('radio-error').textContent = '';
    save();
  }

  $('next').addEventListener('click', () => skip(1));
  $('previous').addEventListener('click', () => skip(-1));
  $('play').addEventListener('click', () => {
    prefs.music = !prefs.music;
    $('radio-error').textContent = '';
    save();
  });
  $('volume').addEventListener('input', () => {
    prefs.volume = $('volume').valueAsNumber;
    save();
  });
  $('auto-song').addEventListener('change', () => {
    prefs.song = $('auto-song').checked ? null : theme;
    save();
  });
  $('effects').addEventListener('change', () => {
    prefs.effects = $('effects').checked;
    save();
    chime('correct');
  });

  function moveTo(parent, place) {
    if (isOpen()) player.hidePopover();
    parent.insertBefore(radio, place ? $('panel-close') : parent.firstChild);
    theme = themes[place] ?? 'sunny';
    render();
    if (place) chime(place);
  }

  radio.hidden = !window.AudioContext || !player.showPopover;
  document.addEventListener('click', (event) => {
    if (event.target.closest('button, #radio')) activate();
  }, { capture: true });
  $('start').addEventListener('click', () => chime('start'));
  render();

  return {
    chime,
    isOpen,
    map: () => moveTo($('map-tools')),
    lesson: (place) => moveTo(document.querySelector('#panel header'), place),
    setSpeaking(value) {
      speaking = value;
      audio.update(prefs.song ?? theme, active && prefs.music, prefs.volume, prefs.effects, speaking);
    },
  };
}
