// One audio clock for the looping music and short, pitched feedback sounds.
const chimes = {
  start: [60, 64, 67, 74],
  school: [76, 72, 79],
  supermarket: [72, 76, 81],
  hospital: [67, 72],
  park: [76, 79, 83, 81],
  library: [69, 64],
  cafe: [64, 67, 74],
  remember: [79, 84],
  wrong: [62, 57],
  finish: [64, 67, 72],
  star: [60, 64, 67, 72, 76, 79],
};

export function createAudio(onError) {
  let ctx, music, effects, noise;
  let track, source, buffer, loading;
  let playing = false;
  const offsets = new Map();
  let startedAt = 0;

  // Called synchronously from a user gesture, including when entering via a QR code.
  function unlock() {
    if (!ctx) {
      ctx = new AudioContext();
      music = ctx.createGain();
      effects = ctx.createGain();
      music.connect(ctx.destination);
      effects.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(onError);
  }

  function fadeOut() {
    if (!source) return;
    const now = ctx.currentTime;
    offsets.set(source.name, (now - startedAt) % source.node.buffer.duration);
    source.gain.gain.setTargetAtTime(0, now, .06);
    source.node.stop(now + .36);
    source = null;
  }

  function play() {
    if (!playing || !buffer || source) return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, .13);
    node.connect(gain).connect(music);
    const offset = offsets.get(track) ?? 0;
    startedAt = ctx.currentTime - offset;
    node.start(0, offset);
    source = { node, gain, name: track };
  }

  async function load(name) {
    const request = new AbortController();
    loading = request;
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}music/${name}.mp3`, { signal: request.signal });
      if (!response.ok) throw new Error(response.statusText);
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      if (request.signal.aborted) return;
      buffer = decoded;
      play();
    } catch (error) {
      if (!request.signal.aborted) onError(error);
    } finally {
      if (loading === request) loading = null;
    }
  }

  function update(name, enabled, volume, withEffects, speaking) {
    if (!ctx) return;
    const now = ctx.currentTime;
    // Keep the spoken word clear, including the gaps between dialogue lines.
    music.gain.setTargetAtTime((volume / 100) ** 2 * (speaking ? .075 : 1), now, speaking ? .015 : .1);
    effects.gain.setTargetAtTime(withEffects && !speaking ? 1 : 0, now, .012);
    playing = enabled;
    if (!playing || name !== track) fadeOut();
    if (name !== track) {
      loading?.abort();
      track = name;
      buffer = null;
    }
    if (!playing) return;
    if (buffer) play();
    else if (!loading || loading.signal.aborted) load(name);
  }

  // Filter one reusable noise sample into a breeze or a short shoe scuff.
  function rustle(flight) {
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const node = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    node.buffer = noise;
    const now = ctx.currentTime;
    const peak = now + (flight ? .38 : .009);
    const end = now + (flight ? .88 : .105);
    const pitch = flight ? 1100 : 320 + Math.random() * 110;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(flight ? 180 : pitch, now);
    filter.frequency.linearRampToValueAtTime(pitch, peak);
    filter.frequency.exponentialRampToValueAtTime(145, end);
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(flight ? .11 : .16, peak);
    env.gain.exponentialRampToValueAtTime(.0001, end);
    node.connect(filter).connect(env).connect(effects);
    node.start(now);
    node.stop(end);
  }

  function chime(event, step = 0) {
    if (!ctx || document.hidden) return;
    if (event === 'step' || event === 'flight') return rustle(event === 'flight');
    const scale = [60, 64, 67, 72, 76, 79];
    const notes = event === 'correct' ? scale.slice(step, step + 2) : chimes[event];
    const duration = event === 'star' ? .76 : .42;
    notes.forEach((midi, i) => {
      const time = ctx.currentTime + i * .09;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime(event === 'wrong' ? .04 : .065, time + .009);
      env.gain.exponentialRampToValueAtTime(.0001, time + duration);
      osc.connect(env).connect(effects);
      osc.start(time);
      osc.stop(time + duration);
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(onError);
    else ctx.resume().catch(onError);
  });

  return { unlock, update, chime };
}
