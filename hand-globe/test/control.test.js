// Made-up hands whose true place is known.
const test = require('node:test'), assert = require('node:assert'), path = require('node:path');
globalThis.self = globalThis; require(path.join(__dirname, '../page/control.js'));
function hand(x, y, { gap = 0.05, palm = 0.2, two = false, open = false } = {}) {
  const p = Array.from({ length: 21 }, () => ({ x, y: y + palm })), set = (i, a, b) => { p[i] = { x: x + a * palm, y: y + b * palm }; };
  set(0, 0, 1.4); set(5, -0.3, 0.5); set(9, 0, 0.4); set(13, 0.2, 0.45); set(17, 0.4, 0.55); set(6, -0.2, 0.1); set(10, 0, 0); set(14, 0.2, 0.1);
  set(4, -gap / 2, 0); set(8, gap / 2, 0); set(12, 0, 0.6); set(16, 0.2, 0.7);
  if (two || open) { set(4, 0.3, 0.6); set(8, -0.2, -0.5); set(12, 0.1, -0.6); }
  if (open) set(16, 0.3, -0.4);
  return p;
}
// Pictures at 30 a second, answered 60 ms later at most every 60 ms; screen at 60.
function play(g, from, secs, hands, each) {
  let next = from, pend = null;
  for (let t = from; t < from + secs * 1000; t += 1000 / 60) {
    if (pend && t >= pend.at + 60) { g.read(pend.h, pend.at); pend = null; }
    if (!pend && t >= next) { pend = { at: t, h: hands((t - from) / 1000) }; next = t + 1000 / 30; }
    g.step(t, 1 / 60); if (each) each((t - from) / 1000);
  }
  return from + secs * 1000;
}
const both = (gap, x = 0, o) => [hand(x - gap / 2, 0, o), hand(x + gap / 2, 0, o)];
function made() { const g = self.GlobeControl(); let t = play(g, 1000, 0.5, () => both(0.12)); t = play(g, t, 1.2, s => both(0.12 + Math.min(0.5, s * 0.8))); return [g, t]; }

test('pinches brought together then parted make the Earth between them', () => {
  const [g] = made(); assert(g.visible && g.holding); assert(Math.abs(g.d - 0.62 * 0.85) < 0.02, g.d); assert(Math.abs(g.x) < 0.01);
});
test('pinches that never met make nothing', () => { const g = self.GlobeControl(); play(g, 1000, 2, () => both(0.7)); assert(!g.visible); });
test('open hands make nothing', () => { const g = self.GlobeControl(); play(g, 1000, 2, s => both(0.12 + s * 0.4, 0, { gap: 0.9 })); assert(!g.visible); });
test('pinch holds under 0.35, lets go over 0.50, on one reading', () => {
  const g = self.GlobeControl(), s = g.slots, at = (gap, t) => { g.read([hand(0, 0, { gap })], t); return s.some(x => x.pinch); };
  assert(!at(0.42, 1000)); assert(at(0.33, 1033)); assert(at(0.46, 1066)); assert(!at(0.53, 1100));
});
test('hands labelled in any order, and one dropped for a moment, stay held', () => {
  const [g, t0] = made(); let n = 0, lost = 0;
  play(g, t0, 1.5, () => { n++; const b = both(0.62); return n % 5 === 0 ? [b[0]] : n % 2 ? b : b.reverse(); }, () => { if (!g.holding) lost++; });
  assert.equal(lost, 0); assert(Math.abs(g.d - 0.527) < 0.02);
});
test('two raised fingers turn it, and it slows down by itself', () => {
  let [g, t] = made(); const spin = s => [hand(-0.4, 0), hand(0.2 + Math.min(0.4, s * 1), 0, { two: true })];
  t = play(g, t, 0.8, spin); assert(g.spinning && g.spin > 2, g.spin); const fast = g.spin;
  t = play(g, t, 1, () => [hand(-0.4, 0), hand(0.6, 0, { two: true })]); assert(Math.abs(g.spin - fast) < 0.01, 'kept while the pose is held');
  t = play(g, t, 1, () => []); assert(g.spin > 0 && g.spin < fast * 0.75); play(g, t, 12, () => []); assert.equal(g.spin, 0);
});
test('an open hand does not turn it, and letting go leaves it in its place', () => {
  let [g, t] = made(); const x = g.x, d = g.d; play(g, t, 1, () => [hand(-0.3, 0), hand(0.3, 0, { open: true })]);
  assert.equal(g.spin, 0); assert(Math.abs(g.x - x) < 0.02 && Math.abs(g.d - d) < 0.03);
});
test('it trails the hands by less than the age of the reading, and does not shake', () => {
  let [g, t] = made(); const f = 0.7, log = [], X = s => 0.2 * Math.sin(2 * Math.PI * f * s); play(g, t, 5, s => both(0.62, X(s)), s => s > 1.5 && log.push([s, g.x]));
  let best = [9, 0]; for (let d = -50; d < 250; d += 2) { const e = Math.sqrt(log.reduce((a, [s, x]) => a + (x - X(s - d / 1000)) ** 2, 0) / log.length); if (e < best[0]) best = [e, d]; }
  console.log('trails by', best[1], 'ms, off by', best[0].toFixed(4)); assert(best[1] < 75 && best[0] < 0.02);
  // As much noise as the real tracker has: about 1.3 dots in a picture 720 high.
  let seed = 7; const n = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.006; [g, t] = made(); const y = [];
  play(g, t, 4, () => both(0.62).map(h => { const a = n(), b = n(); return h.map(p => ({ x: p.x + a, y: p.y + b })); }), s => s > 1 && y.push(g.x));
  const m = y.reduce((a, b) => a + b) / y.length, r = Math.sqrt(y.reduce((a, b) => a + (b - m) ** 2, 0) / y.length); console.log('shake', r.toFixed(5)); assert(r < 0.0016);
});

const rotated = (h, a, cx, cy) => h.map(p => ({ x: cx + (p.x - cx) * Math.cos(a) - (p.y - cy) * Math.sin(a), y: cy + (p.x - cx) * Math.sin(a) + (p.y - cy) * Math.cos(a) }));
const tree = () => { const g = self.GlobeControl(); g.solo = true; g.reset(); return g; };
test('the tree is there at once, and one pinch moves it without a jump', () => {
  const g = tree(); assert(g.visible); let t = play(g, 1000, 0.5, () => [hand(0.3, 0.1)]); assert(Math.abs(g.x) < 0.01);
  t = play(g, t, 1, s => [hand(0.3 - Math.min(0.4, s), 0.1)]); assert(Math.abs(g.x + 0.4) < 0.02, g.x);
  t = play(g, t, 1, () => [hand(-0.1, 0.1, { open: true })]); const x = g.x; play(g, t, 1, () => [hand(0.4, 0.1, { open: true })]); assert(Math.abs(g.x - x) < 0.01);
});
test('the wrist turns the tree, and two hands resize and turn it', () => {
  const g = tree(); let t = play(g, 1000, 0.4, () => [hand(0, 0)]); t = play(g, t, 1, s => [rotated(hand(0, 0), Math.min(0.6, s), 0, 0)]); assert(Math.abs(g.roll - 0.6) < 0.03, g.roll);
  t = play(g, t, 0.5, () => []); const d0 = g.d, r0 = g.roll; t = play(g, t, 0.5, () => both(0.3)); t = play(g, t, 1.2, s => both(0.3 + Math.min(0.4, s)).map(h => h.map(p => ({ x: p.x, y: p.y + (h[4].x > 0 ? 1 : -1) * Math.min(0.15, s * 0.2) })))); 
  assert(g.d > 0.95 && Math.abs(g.roll - r0 - Math.atan2(0.3, 0.7)) < 0.05, g.d + ' ' + (g.roll - r0));
});
test('two raised fingers spin the tree, and it slows down while still held', () => {
  const g = tree(); let t = play(g, 1000, 0.4, () => [hand(-0.4, 0)]); t = play(g, t, 0.8, s => [hand(-0.4, 0), hand(0.1 + Math.min(0.4, s), 0, { two: true })]); assert(g.spinning && g.spin > 1);
  const v = g.spin; play(g, t, 1, () => [hand(-0.4, 0)]); assert(g.spin > 0 && g.spin < v);
});
