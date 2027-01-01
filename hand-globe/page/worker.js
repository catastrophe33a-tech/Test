// A helper thread that follows one hand: gets small camera pictures, answers with the hand in them. The screen never waits for it.
self.exports = {}; self.module = { exports: self.exports };
importScripts('tracker/vision_wasm_internal.js', 'tracker/vision_bundle.js');
const Factory = self.ModuleFactory, HandLandmarker = (self.module.exports.HandLandmarker ? self.module.exports : self.exports).HandLandmarker;
let files = null, eyes = null, stamp = 0;
async function make(delegate) {
  self.ModuleFactory = Factory; self.Module = { wasmBinary: files.wasm };
  const e = await HandLandmarker.createFromOptions({ wasmBinaryPath: 'tracker/vision_wasm_internal.wasm' }, {
    baseOptions: { modelAssetBuffer: files.model.slice(), delegate }, canvas: new OffscreenCanvas(1, 1),
    runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
  });
  // The first looks are slow, so have them before the camera shows.
  const c = new OffscreenCanvas(512, 384); c.getContext('2d').fillRect(0, 0, 512, 384);
  for (let i = 0; i < 3; i++) e.detectForVideo(c, ++stamp);
  if (eyes) eyes.close(); eyes = e;
}
self.onmessage = async ({ data: m }) => {
  try {
    if (m.files) files = m.files;
    if (m.use) { await make(m.use); return self.postMessage({ ready: m.use }); }
    const t = performance.now(); stamp = Math.max(stamp + 1, m.at);
    const h = eyes.detectForVideo(m.picture, stamp).landmarks[0]; m.picture.close();
    self.postMessage({ hand: h ? h.map(p => ({ x: p.x, y: p.y })) : null, at: m.at, took: performance.now() - t });
  } catch (e) { self.postMessage({ error: String(e && e.message || e) }); }
};
