// Finds the hands in a picture. Used by the helper thread (worker.js), or by the page itself
// where the helper cannot run.
self.HandLook = function (files, makeCanvas) {
  const Factory = self.ModuleFactory, HandLandmarker = (self.module.exports.HandLandmarker ? self.module.exports : self.exports).HandLandmarker;
  let main = null, spare = null, busy = false, kind = '', wins = 0, since = 0, stamp = 0;
  async function make(delegate) {
    self.ModuleFactory = Factory; self.Module = { wasmBinary: files.wasm };
    return HandLandmarker.createFromOptions({ wasmBinaryPath: 'tracker/vision_wasm_internal.wasm' }, {
      baseOptions: { modelAssetBuffer: files.model.slice(), delegate }, canvas: makeCanvas(),
      runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5
    });
  }
  const plain = r => ({ landmarks: r.landmarks, worldLandmarks: r.worldLandmarks, handedness: r.handedness || r.handednesses });
  return {
    get kind() { return kind; },
    async start() {
      try { main = await make('GPU'); kind = 'GPU'; } catch (e) { console.warn(e); main = await make('CPU'); kind = 'CPU'; }
    },
    // The graphics chip is quicker, but on some devices it finds nothing. So if no hand shows up
    // for a while, the processor looks at the same picture, and whichever sees a hand stays.
    look(picture, now) {
      stamp = Math.max(stamp + 1, now); since = since || now;
      let res;
      try { res = main.detectForVideo(picture, stamp); } catch (e) { if (kind !== 'GPU') throw e; console.warn(e); res = { landmarks: [], worldLandmarks: [], handedness: [] }; }
      if (kind !== 'GPU') return plain(res);
      if (res.landmarks.length) { kind = 'GPU ok'; if (spare) { spare.close(); spare = null; } return plain(res); }
      if (!spare && !busy && now - since > 2500) {
        busy = true; make('CPU').then(t => { if (kind === 'GPU') spare = t; else t.close(); }).catch(console.warn);
      }
      if (spare) {
        const other = spare.detectForVideo(picture, stamp);
        if (other.landmarks.length && ++wins >= 3) { const old = main; main = spare; spare = null; kind = 'CPU'; try { old.close(); } catch (e) {} }
        if (other.landmarks.length) return plain(other);
      }
      return plain(res);
    }
  };
};
