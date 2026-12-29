const test = require('node:test'), ok = require('node:assert/strict');
require('../page/shape.js'); const S = globalThis.CubeShape;
const key = p => p.map(v => Math.round(v * 2e4)).join();
// Closed: every edge is walked exactly once each way.
function closed(tris) {
  const e = new Map(); let bad = 0;
  for (const t of tris) for (let i = 0; i < 3; i++) { const k = key(t[i]) + '|' + key(t[(i + 1) % 3]); e.set(k, (e.get(k) || 0) + 1); }
  for (const [k, n] of e) if (n !== 1 || e.get(k.split('|').reverse().join('|')) !== 1) bad++;
  return bad;
}
const D = o => { const d = S.none(); for (const k in o) d[k] = o[k]; return d; };
const near = (a, b, t) => ok.ok(Math.abs(a - b) <= t, `${a} is not ${b}`);
test('plain cube has the right volume and stands on the bed', () => {
  const t = S.triangles(0, S.none(), 50, 4); ok.equal(t.length, 12); near(S.volume(t), 125000, 1);
  ok.equal(Math.min(...t.flat().map(p => p[2])), 0); near(Math.max(...t.flat().map(p => p[2])), 50, 1e-9);
});
test('one pocket removes exactly its own box', () => { const w = S.mouth(0); near(S.volume(S.triangles(0, D({ 3: 1 }), 2, 4)), 8 - 4 * w * w, 1e-6); });
test('pulled right through makes a tunnel', () => { const w = S.mouth(0); near(S.volume(S.triangles(0, D({ 1: 2 }), 2, 4)), 8 - 8 * w * w, 1e-6); });
test('three tunnels leave only the frame', () => { const w = S.mouth(0); near(S.volume(S.triangles(0, D({ 1: 2, 2: 2, 3: 2 }), 2, 4)), 8 - 3 * 8 * w * w + 2 * 8 * w ** 3, 1e-6); });
test('a floating middle is removed', () => { const w = S.mouth(0), d = 1 - w + 0.05; near(S.volume(S.triangles(0, D({ 1: d, 2: d, 3: d, 4: d, 5: d, 6: d }), 2, 4)), 8 - 3 * 8 * w * w + 2 * 8 * w ** 3, 1e-6); });
test('600 random shapes are closed and solid', () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 600; n++) {
    const d = S.none(); for (let i = 1; i < 7; i++) d[i] = rnd() < 0.55 ? rnd() * (rnd() < 0.5 ? 0.5 : 2) : 0;
    const r = n % 3 ? rnd() * S.POCKET_ROUND : 0, t = S.triangles(r, d, 48.4, 1 + n % 6);
    ok.equal(closed(t), 0, JSON.stringify({ r, d })); ok.ok(S.volume(t) > 0);
  }
});
test('a full ball is closed', () => ok.equal(closed(S.triangles(1, S.none(), 48.4, 4)), 0));
test('the chosen face lies on the bed', () => { for (let i = 1; i < 7; i++) { const [a, s] = S.FACES[i], p = [0, 0, 0]; p[a] = s; ok.deepEqual(S.faceTurn(i)(p).map(v => v + 0), [0, 0, -1]); } });
test('STL file is the right size', () => { const t = S.triangles(0.2, D({ 1: 0.6 }), 48.4, 4), b = S.stl(t); ok.equal(b.byteLength, 84 + 50 * t.length); ok.equal(new DataView(b).getUint32(80, true), t.length); });
test('a pocket prints opening upward', () => { ok.equal(S.bestDown(0, D({ 1: 0.8 })), 6); ok.equal(S.bestDown(0, S.none()), 4); ok.equal(S.needsSupport(0, D({ 1: 0.8 }), 6), false); ok.equal(S.needsSupport(0, D({ 1: 0.8 }), 4), true); });
