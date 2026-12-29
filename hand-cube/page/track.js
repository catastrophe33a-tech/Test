// Finds the hands in a picture. Used by the helper thread (worker.js), or by the page itself
// where the helper cannot run.
//
// A tracker set to two hands searches the whole picture for the second one every time, which more
// than doubles its work while one hand is up. So there are two: `pair` finds both hands, and
// `single` follows a hand that is alone, with a look by `pair` now and then for a second one.
self.HandLook = function (files, makeCanvas) {
  const Factory = self.ModuleFactory, HandLandmarker = (self.module.exports.HandLandmarker ? self.module.exports : self.exports).HandLandmarker;
  const SEARCH = 500;      // ms between looks for a second hand
  const SLOW = 20;         // ms: a graphics chip slower than this is compared with the processor
  let pair = null, single = null, spare = null, busy = false, kind = '', wins = 0, since = 0, stamp = 0, alone = 0, searched = 0;
  // The WebGPU reader (chip.js) follows the hands that `pair` found. It has to agree with `pair` first.
  let chip = null, known = [], agreed = 0, wrong = 0;
  const far = (a, b, W, H) => Math.hypot((a.x - b.x) * W, (a.y - b.y) * H);
  const answer = l => ({ landmarks: l.map(h => h.lm), worldLandmarks: l.map(h => h.world), handedness: l.map(h => [{ categoryName: h.right > 0.5 ? 'Right' : 'Left', score: Math.max(h.right, 1 - h.right) }]) });
  function dropChip(e) { if (e) console.warn(e); if (chip) chip.close(); chip = null; known = []; }
  async function withChip(picture, now) {
    const W = picture.width, H = picture.height;
    try {
      if (agreed >= 3 && known.length && (known.length === 2 || now - searched < SEARCH)) {
        const l = (await chip.read(picture, known)).filter(h => h.sure > 0.5), same = l.length === 2 && far(l[0].lm[9], l[1].lm[9], W, H) < far(l[0].lm[0], l[0].lm[9], W, H) * 0.5;
        if (l.length === known.length && !same) { known = l.map(h => h.lm); return answer(l); }
      }
    } catch (e) { dropChip(e); }
    searched = now; const r = plain(pair.detectForVideo(picture, stamp)); known = r.landmarks;
    if (chip && agreed < 3 && known.length) try {
      const l = await chip.read(picture, known);
      const ok = l.every((h, i) => h.sure > 0.5 && (h.right > 0.5 ? 'Right' : 'Left') === r.handedness[i][0].categoryName && h.lm.reduce((s, p, j) => s + far(p, known[i][j], W, H), 0) / 21 < far(known[i][0], known[i][9], W, H) * 0.15);
      if (ok) agreed++; else { agreed = 0; if (++wrong >= 4) dropChip(new Error('the WebGPU reader sees something else')); }
    } catch (e) { dropChip(e); }
    return r;
  }
  async function make(delegate, numHands) {
    self.ModuleFactory = Factory; self.Module = { wasmBinary: files.wasm };
    return HandLandmarker.createFromOptions({ wasmBinaryPath: 'tracker/vision_wasm_internal.wasm' }, {
      baseOptions: { modelAssetBuffer: files.model.slice(), delegate }, canvas: makeCanvas(),
      runningMode: 'VIDEO', numHands, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5
    });
  }
  const both = async delegate => { const a = await make(delegate, 2); try { return [a, await make(delegate, 1)]; } catch (e) { a.close(); throw e; } };
  const plain = r => ({ landmarks: r.landmarks, worldLandmarks: r.worldLandmarks, handedness: r.handedness || r.handednesses });
  const NONE = { landmarks: [], worldLandmarks: [], handedness: [] };
  const shut = (...l) => { for (const t of l) try { t && t.close(); } catch (e) {} };
  const middle = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
  function use(two, name) { shut(pair, single); [pair, single] = two; kind = name; alone = 0; }

  function find(picture, now) {
    if (alone >= 3 && now - searched < SEARCH) {
      const r = single.detectForVideo(picture, stamp); if (r.landmarks.length) return r;
    }
    searched = now;
    const r = pair.detectForVideo(picture, stamp); alone = r.landmarks.length === 1 ? alone + 1 : 0;
    return r;
  }
  // Time of one look at an empty picture. The first looks are slow, so this also warms the tracker up.
  function time(two) {
    const c = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(2, 2), l = [];
    c.width = 640; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 640, 360);
    const from = performance.now();
    for (let i = 0; i < 8 && !(i > 2 && performance.now() - from > 500); i++) for (const t of two) { stamp += 1; const a = performance.now(); t.detectForVideo(c, stamp); if (i > 1) l.push(performance.now() - a); }
    return middle(l);
  }
  return {
    get kind() { return (chip ? 'WEB-' : '') + kind; },
    // only: 'GPU' or 'CPU' when the page already knows which one it wants.
    async start(only) {
      const web = /^WEB-/.test(only || ''); if (web) only = only.slice(4);
      if (only) { use(await both(only), only); if (web) return this.addChip(); return; }
      let chip = null, ms = 0;
      try { chip = await both('GPU'); ms = time(chip); } catch (e) { console.warn(e); if (chip) shut(...chip); chip = null; }
      if (chip && ms < SLOW) return use(chip, 'GPU');
      // Which is quicker differs from device to device, so a slow chip is timed against the processor, before the camera shows.
      let cpu = null;
      try { cpu = await both('CPU'); } catch (e) { if (!chip) throw e; console.warn(e); return use(chip, 'GPU'); }
      if (chip && ms < time(cpu)) { shut(...cpu); return use(chip, 'GPU'); }
      if (chip) shut(...chip);
      use(cpu, 'CPU');
    },
    // Answers how long the WebGPU reader takes for one hand here, in ms.
    async addChip() {
      chip = await self.HandChip(files.chip);
      const c = new OffscreenCanvas(360, 640), hand = Array.from({ length: 21 }, (_, i) => ({ x: 0.5 + ((i % 5) - 2) * 0.06, y: 0.7 - (i >> 2) * 0.06, z: 0 })), l = []; c.getContext('2d').fillRect(0, 0, 360, 640);
      const from = performance.now(); for (let i = 0; i < 8 && !(i > 1 && performance.now() - from > 1000); i++) { const a = performance.now(); await chip.read(c, [hand]); if (i) l.push(performance.now() - a); }
      return middle(l);
    },
    // The graphics chip is usually quicker, but on some devices it finds nothing. So if no hand shows up
    // for a while, the processor looks at the same picture, and whichever sees a hand stays.
    async look(picture, now) {
      stamp = Math.max(stamp + 1, now); since = since || now;
      if (chip) return withChip(picture, now);
      let res;
      try { res = find(picture, now); } catch (e) { if (kind[0] !== 'G') throw e; console.warn(e); res = NONE; }
      if (kind === 'CPU') return plain(res);
      if (res.landmarks.length) {
        if (kind === 'GPU') { kind = 'GPU ok'; if (spare) { shut(...spare); spare = null; } }
        return plain(res);
      }
      if (kind === 'GPU ok') return plain(res);
      if (!spare && !busy && now - since > 2500) {
        busy = true; both('CPU').then(t => { if (kind === 'GPU') spare = t; else shut(...t); }).catch(console.warn).finally(() => { busy = false; });
      }
      if (spare) {
        const other = spare[0].detectForVideo(picture, stamp);
        if (other.landmarks.length) { const r = plain(other); if (++wins >= 3) { const s = spare; spare = null; use(s, 'CPU'); } return r; }
      }
      return plain(res);
    }
  };
};
