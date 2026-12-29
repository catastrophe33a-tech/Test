// How far the cube trails the hand, with a made-up hand whose true place is known.
// node test/lag.js [core.js] : compares gestures and smoothing at a given reading time.
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
function load(core) { const g = vm.createContext({ console }); for (const f of [path.join(__dirname, '../page/shape.js'), core]) vm.runInContext(fs.readFileSync(f, 'utf8'), g); return vm.runInContext('HandCube', g); }
const W = 1280, H = 720;
function hand(x, y, gap, rnd, yaw, near) {
  const w = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })), set = (i, a, b) => { w[i] = { x: a * Math.cos(yaw), y: b, z: a * Math.sin(yaw) }; };
  set(0, 0, 0.09); set(5, -0.03, 0); set(9, -0.01, 0); set(13, 0.01, 0); set(17, 0.03, 0.01); set(4, -0.04, -0.03); set(8, -0.04 + gap * 0.09, -0.03);
  const n = s => (rnd() + rnd() + rnd() - 1.5) * 2 * s;
  return { lm: w.map(p => ({ x: x + (p.x * near + n(1.3)) / W, y: y + (p.y * near + n(1.3)) / H, z: 0 })), w: w.map(p => ({ x: p.x + n(0.0006), y: p.y + n(0.0006), z: p.z + n(0.0012) })) };
}
// took: ms from picture to answer; fps: the camera's. eager: a picture that came while the tracker was busy
// is read as soon as it is free; otherwise the tracker waits for the next one.
function play(HC, { took, fps, move, gap = () => 0.05, yaw = () => 0, near = () => 1500, secs = 6, eager = true, stale = 1 }) {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, c = HC.createCube(), log = []; c.nums = false;
  let free = 0, pend = null, camAt = -1, seen = -1;
  for (let t = 0; t < secs * 1000; t += 1000 / 60) {
    if (pend && t >= pend.done) { const h = pend.h; HC.updateHands(c, { landmarks: [h.lm], worldLandmarks: [h.w], handedness: [[{ categoryName: 'Left' }]] }, W, H, pend.at + 1000); pend = null; }
    const cam = Math.floor(t * fps / 1000); if (!eager && pend) seen = cam; if (!pend && cam !== camAt && cam !== seen && t - cam * 1000 / fps <= stale * 1000 / fps) { camAt = cam; const pt = cam / fps, [x, y] = move(pt); pend = { at: cam * 1000 / fps, done: t + took, h: hand(x, y, gap(pt), rnd, yaw(pt), near(pt)) }; }
    HC.tick(c, 1 / 60, t + 1000, W, H); const s = c.show; log.push({ t: t / 1000, x: s.x * W, y: s.y * H, q: s.q, mode: c.mode });
  }
  return log;
}
const rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length), mean = a => a.reduce((s, v) => s + v, 0) / a.length;
function delay(log, truth, val) { // the shift in time that fits best, in ms
  const l = log.filter(p => p.t > 1.5), m0 = mean(l.map(val)); let best = [1e9, 0];
  for (let d = -40; d < 400; d += 2) { const e = l.map(p => val(p) - m0 - truth(p.t - d / 1000)), k = mean(e), r = rms(e.map(v => v - k)); if (r < best[0]) best = [r, d]; } return delay.err = best[0], best[1];
}
function measure(core, took, fps = 30, eager = true) {
  const HC = load(core), run = (h, o) => play(h, { eager, ...o }), sx = t => 0.5 + 0.11 * Math.sin(2 * Math.PI * 0.9 * t), out = {};
  out.follow = delay(run(HC, { took, fps, move: t => [sx(t), 0.5] }), t => (sx(t) - 0.5) * W, p => p.x);
  const l = run(HC, { took, fps, move: t => [sx(t), 0.5] }).filter(p => p.t > 1.5), o = mean(l.map(p => p.x - sx(p.t) * W)); out.offPx = +rms(l.map(p => p.x - sx(p.t) * W - o)).toFixed(1);
  const d2 = l.slice(2).map((p, i) => p.x - 2 * l[i + 1].x + l[i].x); out.rough = +rms(d2).toFixed(2);
  out.shake = +(() => { const s = run(HC, { took, fps, move: () => [0.5, 0.5] }).filter(p => p.t > 1.5), m = mean(s.map(p => p.x)); return rms(s.map(p => p.x - m)); })().toFixed(2);
  const yaw = t => 0.5 * Math.sin(2 * Math.PI * 0.7 * t), q0 = HC.createCube().q, ang = p => { const r = HC.qMul(p.q, [-q0[0], -q0[1], -q0[2], q0[3]]); return 2 * Math.atan2(r[1], r[3]); };
  const r = run(HC, { took, fps, move: () => [0.5, 0.5], yaw }); out.turn = [1, -1].map(k => [delay(r, t => k * yaw(t), ang), delay.err]).sort((a, b) => a[1] - b[1])[0][0];
  const q = run(HC, { took, fps, move: () => [0.5, 0.5] }).filter(p => p.t > 1.5), qm = mean(q.map(ang)); out.turnShake = +(rms(q.map(p => ang(p) - qm)) * 57.3).toFixed(2);
  const step = (t0, a, b) => t => t < t0 ? a : t > t0 + 0.12 ? b : a + (b - a) * (t - t0) / 0.12, on = [], off = [];
  for (let i = 0; i < 20; i++) { // fingers meet (or part) in 120 ms; time from crossing the line to the cube knowing
    const t0 = 2 + i * 0.0071, close = step(t0, 1, 0.05), part = step(t0, 0.05, 1), at = (f, v, s) => { let t = t0; while ((f(t) - v) * s > 0) t += 0.001; return t; };
    on.push((run(HC, { took, fps, secs: 3, move: () => [0.5, 0.5], gap: close }).find(p => p.t > t0 && p.mode === 'move').t - at(close, 0.38, 1)) * 1000);
    off.push((run(HC, { took, fps, secs: 3, move: () => [0.5, 0.5], gap: part }).find(p => p.t > t0 && !p.mode).t - at(part, 0.56, -1)) * 1000);
  }
  out.pinch = Math.round(mean(on)); out.release = Math.round(mean(off)); return out;
}
module.exports = { measure };
if (require.main === module) { const core = path.resolve(process.argv[2] || path.join(__dirname, '../page/core.js')), eager = process.argv[3] !== 'wait'; for (const [took, fps] of [[85, 30], [36, 30], [20, 60]]) console.log(took + 'ms/' + fps, JSON.stringify(measure(core, took, fps, eager))); }
