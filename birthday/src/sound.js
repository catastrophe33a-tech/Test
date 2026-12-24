// All sound is made here with Web Audio: a music box, the breath and a soft pop.
// "Happy Birthday to You" is in the public domain. Browsers allow sound only after a press.
const Sound = (() => {
  // [semitones above the first note, beats]
  const TUNE = [[0, .75], [0, .25], [2, 1], [0, 1], [5, 1], [4, 2], [0, .75], [0, .25], [2, 1], [0, 1], [7, 1], [5, 2],
    [0, .75], [0, .25], [12, 1], [9, 1], [5, 1], [4, 1], [2, 2], [10, .75], [10, .25], [9, 1], [5, 1], [7, 1], [5, 3]];
  // soft notes under the tune: [beat, semitones]
  const UNDER = [[1, -7], [2, -3], [3, 0], [4, -12], [5, -8], [6, -5], [7, -12], [8, -5], [9, -2], [10, -7], [11, -3], [12, 0], [13, -7], [14, -3], [15, 0],
    [16, -14], [17, -10], [18, -7], [20, -7], [21, -3], [22, -12], [23, -7], [24, -3], [25, 0]];
  const FIRST = 523.25, BEAT = 0.5;                                            // C5, seconds per beat
  let ctx, master, breath, muted = false, timers = [], playing = [];

  function wake() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      ctx = new Context();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
      const limit = ctx.createDynamicsCompressor(); master.connect(limit).connect(ctx.destination);
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(); breath = ctx.createGain();
      source.buffer = noise; source.loop = true; band.type = 'bandpass'; band.frequency.value = 620; band.Q.value = 0.7; breath.gain.value = 0;
      source.connect(band).connect(breath).connect(master); source.start();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }

  // One tooth of a music box: a clear tone with two short, bright overtones.
  function tone(semitones, at, loud = 1) {
    const f = FIRST * 2 ** (semitones / 12);
    for (const [ratio, level, fade] of [[1, 0.30, 1.7], [2, 0.09, 0.8], [5.4, 0.035, 0.16]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * ratio; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level * loud, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + fade);
      o.connect(g).connect(master); o.start(at); o.stop(at + fade); playing.push(o); o.onended = () => { playing = playing.filter((x) => x !== o); };
    }
  }

  function stop() { timers.forEach(clearTimeout); timers = []; for (const o of playing) try { o.stop(); } catch { /* already over */ } playing = []; }

  return {
    TUNE, wake, stop,
    get muted() { return muted; },
    mute(on) { muted = on; if (ctx) master.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.03); },
    note(i) { if (wake()) tone(TUNE[i][0], ctx.currentTime + 0.01); },
    // Plays the whole tune. each(i) runs as note i sounds, done() after the last one.
    tune(delay = 0, each = () => {}, done = () => {}) {
      stop(); if (!wake()) return;
      const start = ctx.currentTime + 0.05 + delay; let beat = 0;
      TUNE.forEach(([semitones, beats], i) => { tone(semitones, start + beat * BEAT); timers.push(setTimeout(each, (delay + beat * BEAT) * 1000 + 50, i)); beat += beats; });
      for (const [at, semitones] of UNDER) tone(semitones, start + at * BEAT, 0.42);
      timers.push(setTimeout(done, (delay + beat * BEAT) * 1000));
    },
    blow(on) { if (ctx || (on && wake())) breath.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, on ? 0.12 : 0.07); },
    pop() {
      if (!wake()) return; const at = ctx.currentTime + 0.01, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(420, at); o.frequency.exponentialRampToValueAtTime(90, at + 0.12); g.gain.setValueAtTime(0.35, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      o.connect(g).connect(master); o.start(at); o.stop(at + 0.17);
    }
  };
})();
