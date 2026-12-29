// The helper thread: the page sends it small camera pictures, it answers with the hands in them.
// The picture on the screen never waits for it.
if (!self.EMBEDDED) {
  self.exports = {}; self.module = { exports: self.exports };
  importScripts('tracker/vision_wasm_internal.js', 'tracker/vision_bundle.js', 'track.js');
}
let eyes = null;
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.files) {
      eyes = self.HandLook(m.files, () => new OffscreenCanvas(1, 1)); if (m.files.chip) importScripts('tracker/chip-runner.js', 'chip.js');
      const ms = await eyes.start(m.only); return self.postMessage({ ready: true, kind: eyes.kind, ms });
    }
    const t = performance.now(), res = await eyes.look(m.picture, m.at); m.picture.close();
    self.postMessage({ res, at: m.at, took: performance.now() - t, kind: eyes.kind });
  } catch (err) { self.postMessage({ error: String(err && err.message || err) }); }
};
