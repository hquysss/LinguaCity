import clips from './voice-clips.json' with { type: 'json' };

// Match the actual text, so editing a CSV can never replay an obsolete line.
export function clipFor(text, role = 0) {
  const index = clips[role];
  if (index && Object.hasOwn(index, text)) return `speech/${index[text]}.mp3`;
}

export function englishVoices(voices) {
  const score = voice =>
    (/natural|premium|enhanced|neural/i.test(voice.name) ? 4 : 0) +
    (/^en[-_]gb/i.test(voice.lang) ? 2 : 0) +
    (voice.default ? 1 : 0);
  return voices.filter(v => /^en($|[-_])/i.test(v.lang)).sort((a, b) => score(b) - score(a));
}

export function setupSpeech(setSpeaking) {
  const player = new Audio();
  const synth = window.speechSynthesis;
  const mp3 = !!player.canPlayType('audio/mpeg');
  let voices = [];
  let current;

  function updateVoices() {
    voices = englishVoices(synth?.getVoices() ?? []);
    document.body.classList.toggle('has-voice', mp3 || voices.length > 0);
  }
  updateVoices();
  synth?.addEventListener('voiceschanged', updateVoices);

  function stopSpeaking() {
    const job = current;
    if (!job) return;
    current = null;
    clearTimeout(job.timeout);
    player.onended = player.onerror = null;
    player.pause();
    if (job.utterance) synth.cancel();
    job.button?.classList.remove('active');
    setSpeaking(false);
    job.onLine?.(-1);
  }

  // Reuse one audio element throughout the dialogue (including on mobile).
  // Ignore late media errors or cancelled promises from the previous question.
  function sayAll(items, onLine, button, rate = 1, onError) {
    stopSpeaking();
    if (!items.length) return;
    const job = { button, onLine };
    current = job;
    setSpeaking(true);
    button?.classList.add('active');

    function play(i) {
      if (current !== job) return;
      clearTimeout(job.timeout);
      if (i === items.length) return stopSpeaking();
      const { text, voice = 0 } = items[i];
      const path = clipFor(text, voice);
      onLine?.(i);
      job.index = i;
      const live = () => current === job && job.index === i;
      const next = () => { if (live()) play(i + 1); };
      function fail() {
        if (!live()) return;
        stopSpeaking();
        onError?.();
      }

      // System voices cover user-edited CSV entries and unavailable audio files.
      function fallback() {
        if (!live() || job.utterance) return;
        player.onended = player.onerror = null;
        player.pause();
        clearTimeout(job.timeout);
        const selected = voices[voice] ?? voices[0];
        if (!selected) return fail();
        const u = new SpeechSynthesisUtterance(text);
        job.utterance = u;
        u.voice = selected;
        u.lang = selected.lang;
        u.rate = rate * .94;
        u.onend = () => {
          if (!live()) return;
          job.utterance = null;
          next();
        };
        u.onerror = fail;
        job.timeout = setTimeout(fail, 20000);
        synth.speak(u);
      }
      if (!mp3 || !path) return fallback();
      player.onended = next;
      player.onerror = fallback;
      player.defaultPlaybackRate = rate;
      player.src = import.meta.env.BASE_URL + path;
      player.preservesPitch = true;
      player.playbackRate = rate;
      job.timeout = setTimeout(fallback, 8000);
      player.play().then(() => {
        if (!live() || job.utterance) return;
        clearTimeout(job.timeout);
        job.timeout = setTimeout(fail, 20000);
      }, fallback);
    }
    play(0);
  }

  const say = (text, voice, button, rate, onError) => sayAll([{ text, voice }], null, button, rate, onError);
  return { say, sayAll, stopSpeaking };
}
