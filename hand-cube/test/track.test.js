const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
// track.js with made-up readers: MediaPipe finds the hands, the WebGPU one follows them.
async function eyes({ hands = 1, off = 0, breaks = 1e9, sure = () => 1 }) {
  const n = { pair: 0, web: 0, closed: 0 }, lm = h => Array.from({ length: 21 }, (_, i) => ({ x: 0.3 + h * 0.4 + (i % 5) * 0.02, y: 0.7 - i * 0.01, z: 0 }));
  const g = vm.createContext({ console: { warn() {} }, performance, OffscreenCanvas: class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { fillRect() {} }; } } }); g.self = g; g.exports = {};
  g.module = { exports: { HandLandmarker: { createFromOptions: async (_, o) => ({ close() {}, detectForVideo() { if (o.numHands === 2) n.pair++; const l = [...Array(typeof hands === 'function' ? hands() : hands).keys()]; return { landmarks: l.map(lm), worldLandmarks: l.map(lm), handedness: l.map(h => [{ categoryName: h ? 'Right' : 'Left' }]) }; } }) } } };
  g.HandChip = async () => ({ close() { n.closed++; }, async read(p, known) { if (++n.web > breaks) throw new Error('lost'); return known.map((k, i) => ({ sure: sure(n.web), right: k[0].x > 0.5 ? 1 : 0, world: k, lm: k.map(q => ({ ...q, x: q.x + off })) })); } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../page/track.js'), 'utf8'), g);
  const e = g.HandLook({ wasm: 0, model: new Uint8Array(1), chip: {} }, () => ({})); await e.start('WEB-CPU'); n.web = n.pair = 0;
  return { e, n, async go(k, ms = 33) { let r; for (let i = 0; i < k; i++) r = await e.look({ width: 360, height: 640 }, e.t = (e.t || 1000) + ms); return r; } };
}
test('one hand: WebGPU follows it, with a look for a second hand now and then', async () => { const { e, n, go } = await eyes({}); const r = await go(100); assert.equal(e.kind, 'WEB-CPU'); assert.equal(r.landmarks.length, 1); assert.equal(r.handedness[0][0].categoryName, 'Left'); assert.ok(n.pair < 14 && n.web > 85, JSON.stringify(n)); });
test('two hands: WebGPU follows both by itself', async () => { const { n, go } = await eyes({ hands: 2 }); const r = await go(60); assert.deepEqual([...r.handedness].map(h => h[0].categoryName), ['Left', 'Right']); assert.equal(n.pair, 3); });
test('it sees something else: MediaPipe goes on alone', async () => { const { e, n, go } = await eyes({ off: 0.3 }); const r = await go(20); assert.equal(e.kind, 'CPU'); assert.equal(n.closed, 1); assert.equal(r.landmarks.length, 1); });
test('the graphics chip is lost half way: no picture goes unanswered', async () => { const { e, go } = await eyes({ breaks: 20 }); for (let i = 0; i < 40; i++) assert.equal((await go(1)).landmarks.length, 1); assert.equal(e.kind, 'CPU'); });
test('the hand slips away: found again at once', async () => { const { n, go } = await eyes({ sure: k => k === 10 ? 0 : 1 }); for (let i = 0; i < 30; i++) assert.equal((await go(1)).landmarks.length, 1); assert.ok(n.pair >= 4); });
