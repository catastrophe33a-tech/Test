const test = require('node:test'), ok = require('node:assert/strict');
require('../page/shape.js'); require('../page/core.js'); const H = globalThis.HandCube, S = globalThis.CubeShape;
const W = 1280, HH = 720;
// A made-up hand: palm of real size, thumb and first finger together or apart.
function hand(x, y, near, pinch, name) {
  const w = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })), set = (i, a, b) => { w[i] = { x: a, y: b, z: 0 }; };
  set(0, 0, 0.09); set(5, -0.03, 0); set(9, -0.01, 0); set(13, 0.01, 0); set(17, 0.03, 0.01); set(4, -0.04, -0.03); set(8, pinch ? -0.036 : 0.03, pinch ? -0.034 : -0.09);
  return { lm: w.map(p => ({ x: x + p.x * near / W, y: y + p.y * near / HH, z: 0 })), w, name };
}
function play(cube, frames) { let t = cube.t || 1000; for (const f of frames) { t += 33; H.updateHands(cube, { landmarks: f.map(h => h.lm), worldLandmarks: f.map(h => h.w), handedness: f.map(h => [{ categoryName: h.name }]) }, W, HH, t); H.tick(cube, 0.033, t, W, HH); } cube.t = t; }
const path = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const RIGHT = 'Left', LEFT = 'Right'; // the tracker names a mirrored hand the other way round
test('right pinch carries the cube', () => { const c = H.createCube(), x = c.x; play(c, path(30, t => [hand(0.4 + 0.2 * t, 0.5, 1500, t > 0.1, RIGHT)])); ok.equal(c.mode, 'move'); ok.ok(c.x > x + 0.1); });
test('left pinch rounds the edges', () => { const c = H.createCube(); play(c, path(30, t => [hand(0.3, 0.7 - 0.3 * t, 1500, t > 0.1, LEFT)])); ok.ok(c.round > 0.4, c.round); });
test('left pinch pulls a face inward with the face tool', () => {
  const c = H.createCube(); c.face = 3; c.tool = 'face'; // the top face, pulled down
  play(c, path(40, t => [hand(0.2, 0.3 + 0.35 * t, 1500, t > 0.1, LEFT)]));
  ok.equal(c.mode, 'face'); ok.equal(c.face, 3); ok.ok(c.depth[3] > 0.5, c.depth); ok.equal(c.round, 0);
});
test('pushing at the camera pushes the front face in', () => { const c = H.createCube(); H.showFace(c, 1); c.tool = 'face'; play(c, path(40, t => [hand(0.2, 0.5, 1300 + 900 * t, t > 0.1, LEFT)])); ok.ok(c.depth[1] > 0.3, c.depth); });
test('two hands resize in either tool', () => { for (const tool of ['round', 'face']) { const c = H.createCube(); c.tool = tool; play(c, path(30, t => [hand(0.4 - 0.15 * t, 0.5, 1500, t > 0.1, LEFT), hand(0.6 + 0.15 * t, 0.5, 1500, t > 0.1, RIGHT)])); ok.ok(c.size > 1.3); } });
test('undo goes back to before the grip', () => { const c = H.createCube(), x = c.x; play(c, path(30, t => [hand(0.4 + 0.2 * t, 0.5, 1500, t > 0.1, RIGHT)])); ok.ok(H.undo(c)); ok.equal(c.x, x); ok.equal(H.undo(c), false); });
test('nothing moves while the printer sheet is open', () => { const c = H.createCube(), x = c.x; c.paused = true; play(c, path(30, t => [hand(0.4 + 0.2 * t, 0.5, 1500, true, RIGHT)])); ok.equal(c.x, x); });
test('every face can be shown and then found under its own middle', () => { for (let i = 1; i < 7; i++) { const c = H.createCube(); H.showFace(c, i); ok.equal(H.frontFace(c), i); ok.equal(H.faceAt(c, c.x * W, c.y * HH, W, HH), i); } });
test('a very round cube is flattened before a face goes in', () => { const c = H.createCube(); H.setRound(c, 1); H.setDepth(c, 1, 0.5); ok.equal(c.round, S.POCKET_ROUND); });
