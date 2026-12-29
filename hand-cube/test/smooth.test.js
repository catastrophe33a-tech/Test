const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const g = vm.createContext({ console }); vm.runInContext(fs.readFileSync(path.join(__dirname, '../page/smooth.js'), 'utf8'), g); const Smooth = vm.runInContext('Smooth', g);

// A made-up phone camera: in weak light its own exposure takes longer, so it gives fewer pictures.
function phone({ light, manual = true, obeys = true, isoMax = 3200 }) {
  const cam = { light, set: null, asked: [],
    getCapabilities: () => manual ? { exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 2500 }, iso: { min: 50, max: isoMax } } : { exposureMode: ['continuous'] },
    getSettings: () => ({ exposureTime: 660 }),
    async applyConstraints(c) { const a = c.advanced[0]; cam.asked.push(a); if (obeys) cam.set = a.exposureMode === 'manual' ? a : null; },
    fps: () => cam.set ? Math.min(30, 10000 / cam.set.exposureTime) : cam.light > 1 ? 30 : 15,
    bright: () => Math.min(255, cam.set ? 110 * Math.pow(cam.light * cam.set.exposureTime / 660 * cam.set.iso / 1600, 1 / 2.2) : 110) };
  return cam;
}
async function run(cam, light, secs) { for (let i = 0; i < secs; i++) await light.check(cam.fps(), cam.bright()); }

test('weak light: the camera goes back to 30 pictures, and stays about as bright', async () => {
  const cam = phone({ light: 1 }), l = Smooth.createLight(cam); await run(cam, l, 15);
  assert.ok(cam.fps() >= 29, 'fps ' + cam.fps()); assert.ok(cam.bright() > 95 && cam.bright() < 130, 'bright ' + cam.bright()); assert.equal(l.on, true);
  const n = cam.asked.length; await run(cam, l, 20); assert.equal(cam.asked.length, n, 'leaves the camera alone once it is right');
});
test('good light: the camera is never touched', async () => { const cam = phone({ light: 3 }), l = Smooth.createLight(cam); await run(cam, l, 20); assert.equal(cam.asked.length, 0); });
test('a phone without the setting is left alone', async () => { const cam = phone({ light: 1, manual: false }), l = Smooth.createLight(cam); await run(cam, l, 10); assert.equal(cam.asked.length, 0); });
test('a phone that does not obey goes back to its own setting, once', async () => {
  const cam = phone({ light: 1, obeys: false }), l = Smooth.createLight(cam); await run(cam, l, 40);
  assert.equal(cam.asked.at(-1).exposureMode, 'continuous'); assert.equal(cam.asked.filter(a => a.exposureMode === 'continuous').length, 1); assert.equal(l.on, false);
});
test('too dark to see: back to the slower, brighter picture', async () => { const cam = phone({ light: 1, isoMax: 200 }), l = Smooth.createLight(cam); await run(cam, l, 30); assert.equal(cam.set, null); assert.equal(l.on, false); });
test('the lamp is switched on: the camera takes over again', async () => {
  const cam = phone({ light: 1 }), l = Smooth.createLight(cam); await run(cam, l, 12); cam.light = 60; await run(cam, l, 15);
  assert.equal(l.on, false); assert.equal(cam.set, null); assert.equal(cam.fps(), 30);
});
test('light on the edge does not flip back and forth', async () => {
  const cam = phone({ light: 1 }); cam.bright = () => 200; const c = Smooth.createLight(cam); await run(cam, c, 120);
  assert.ok(cam.asked.filter(a => a.exposureMode === 'continuous').length <= 1, JSON.stringify(cam.asked.map(a => a.iso || 'auto')));
});
test('a camera that refuses with an error does not stop the page', async () => { const cam = phone({ light: 1 }); cam.applyConstraints = async () => { throw new Error('no'); }; const l = Smooth.createLight(cam); await run(cam, l, 8); assert.equal(l.on, false); });

test('pulse counts the camera, the screen and the reading', () => {
  const p = Smooth.createPulse(); let n = 0;
  for (let t = 0; t <= 1000; t += 1000 / 60) { p.screen(t); if (Math.round(t * 60 / 1000) % 4 === 0) p.camera(t, ++n); if (Math.round(t * 60 / 1000) % 6 === 0) p.answer(40); }
  const r = p.take(1000); assert.ok(Math.abs(r.camera - 15) < 1.1, 'camera ' + r.camera); assert.ok(Math.abs(r.screen - 60) < 1.5, 'screen ' + r.screen); assert.equal(r.took, 40);
});
test('pictures the page missed still count for the camera', () => { const p = Smooth.createPulse(); for (let i = 0; i <= 10; i++) p.camera(i * 100, i * 3); assert.ok(Math.abs(p.take(1000).camera - 30) < 1); });

// The page swaps the reader only when the picture is rough, and keeps whichever is better.
function drive(first, other) {
  const asked = []; const pick = Smooth.createPick({ async swap(kind) { asked.push(kind); } }); let now = first;
  return { asked, async go(n) { for (let i = 0; i < n; i++) { await pick.check(now); now = asked.length % 2 ? other : first; } }, pick };
}
const GPU = { kind: 'GPU', screen: 24, camera: 14, took: 18 }, CPU = { kind: 'CPU', screen: 60, camera: 29, took: 42 };
test('rough with the graphics chip: the processor is tried and stays', async () => { const d = drive(GPU, CPU); await d.go(25); assert.deepEqual(d.asked, ['CPU']); assert.equal(d.pick.best, 'CPU'); });
test('the other reader is worse: back to the first, and no more tries', async () => { const d = drive(GPU, { kind: 'CPU', screen: 23, camera: 13, took: 150 }); await d.go(60); assert.deepEqual(d.asked, ['CPU', 'GPU']); assert.equal(d.pick.best, 'GPU'); });
test('smooth already: nothing is swapped', async () => { const d = drive({ kind: 'GPU', screen: 60, camera: 30, took: 15 }, CPU); await d.go(40); assert.deepEqual(d.asked, []); });
test('the camera slows down once the reader runs: the other one is tried', async () => { const d = drive({ kind: 'GPU', screen: 58, camera: 14, took: 15, base: 30 }, CPU); await d.go(25); assert.deepEqual(d.asked, ['CPU']); });
test('a slow camera alone (weak light) is not the reader\'s fault', async () => { const d = drive({ kind: 'GPU', screen: 60, camera: 15, took: 15 }, CPU); await d.go(40); assert.deepEqual(d.asked, []); });
